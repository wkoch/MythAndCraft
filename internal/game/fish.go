package game

import (
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Fishing. Using a rod on water casts the line; after a while a fish bites and
// the player has a moment to hook it. Then comes the fight: holding the button
// lifts a bar, letting go drops it, and keeping it over the fish reels it in.
// The server runs all of it, so everyone sees the same thing.

// FishState is a stable wire identifier.
type FishState uint8

const (
	FishNone    FishState = 0
	FishWaiting FishState = 1 // line in the water
	FishBite    FishState = 2 // hook it now!
	FishFight   FishState = 3
)

const (
	EnergyFish = 5 // spent on every fight, won or lost

	biteTicks    = 30 // 1.5 s to react
	fishGrace    = 24 // ticks before the fight can be lost ground on
	fishXP       = 2
	fishLift     = 3.4 // bar acceleration, in track lengths per second²
	fishFall     = 2.6
	fishGain     = 0.22 // progress per second with the bar over the fish
	fishLoss     = 0.15
	fishStart    = 0.30
	fishBarSpeed = 1.3
)

// Kinds of water, as a bit set.
const (
	waterFresh = 1 << iota
	waterCold  // snow lands
	waterSwamp
	waterAny = waterFresh | waterCold | waterSwamp
)

// Seasons as a bit set.
const (
	inSpring = 1 << Spring
	inSummer = 1 << Summer
	inAutumn = 1 << Autumn
	inWinter = 1 << Winter
	allYear  = inSpring | inSummer | inAutumn | inWinter
)

type fishWhen uint8

const (
	anyTime fishWhen = iota
	byDay
	byNight
	inRain
)

type fishSpec struct {
	Item    ItemID
	Weight  float64
	Hard    float64 // 0 calm to 1 wild
	Water   uint8
	Seasons uint8
	When    fishWhen
}

var fishTable = []fishSpec{
	{ItemLambari, 40, 0.10, waterAny, allYear, anyTime},
	{ItemTilapia, 26, 0.28, waterFresh, inSpring | inSummer | inAutumn, anyTime},
	{ItemTraira, 26, 0.45, waterFresh | waterSwamp, allYear, byNight},
	{ItemTrout, 40, 0.45, waterCold, allYear, anyTime},
	{ItemTrout, 16, 0.45, waterFresh, inAutumn | inWinter, anyTime},
	{ItemTucunare, 11, 0.60, waterFresh, inSpring | inSummer, byDay},
	{ItemPintado, 20, 0.65, waterFresh, allYear, inRain},
	{ItemEel, 26, 0.70, waterSwamp, allYear, anyTime},
	{ItemDourado, 1.5, 0.95, waterFresh | waterCold, allYear, anyTime},
}

// Fishing is a player's line in the water. Positions go from 0 at the bottom
// of the track to 1 at the top.
type Fishing struct {
	State  FishState
	TX, TY int
	Ticks  int // left in this state, or spent in the fight
	Fish   fishSpec

	Hold          bool
	Bar, BarSpeed float64
	Size          float64 // of the bar
	Pos, Target   float64 // of the fish
	NextMove      int
	Progress      float64
}

func (w *World) waterAt(tx, ty int) uint8 {
	if !w.plan.Covers(tx, ty) {
		switch w.tmap.BiomeAt(tx, ty) {
		case tilemap.BiomeSnow:
			return waterCold
		case tilemap.BiomeSwamp:
			return waterSwamp
		}
	}
	return waterFresh
}

// pickFish draws what bites at a tile right now.
func (w *World) pickFish(tx, ty int) fishSpec {
	water, season, total := w.waterAt(tx, ty), uint8(1)<<w.SeasonNow(), 0.0
	var list []fishSpec
	for _, f := range fishTable {
		if f.Water&water == 0 || f.Seasons&season == 0 ||
			(f.When == byDay && w.isNight()) || (f.When == byNight && !w.isNight()) || (f.When == inRain && !w.weather.wet()) {
			continue
		}
		list = append(list, f)
		total += f.Weight
	}
	r := mobRNG.Float64() * total
	for _, f := range list {
		if r -= f.Weight; r < 0 {
			return f
		}
	}
	return list[0]
}

// tryFish casts the line at a water tile.
func (w *World) tryFish(p *Player, tx, ty int) {
	if p.Inventory[ItemRod] <= 0 {
		w.sendSysMsg(p, "Para pescar você precisa de uma vara. O Seu Nico, no lago da cidade, tem uma para você.")
		return
	}
	p.Vehicle = VehicleNone
	p.MineActive, p.MineDamage = false, 0
	p.Fishing = &Fishing{State: FishWaiting, TX: tx, TY: ty, Ticks: w.biteWait(p)}
	w.sendFish(p)
}

// biteWait is 3 to 9 seconds, less in the rain or for a friend of Seu Nico.
func (w *World) biteWait(p *Player) int {
	n := 60 + mobRNG.Intn(120)
	if w.weather.wet() {
		n = n * 2 / 3
	}
	if p.hasPerk(npcFisher) {
		n = n * 2 / 3
	}
	return n
}

// tryReel handles the fishing button going down or up.
func (w *World) tryReel(p *Player, hold bool) {
	f := p.Fishing
	if f == nil {
		return
	}
	switch {
	case f.State == FishFight:
		f.Hold = hold
	case hold && f.State == FishWaiting:
		w.stopFishing(p)
	case hold && f.State == FishBite:
		w.drain(p, EnergyFish)
		*f = Fishing{State: FishFight, TX: f.TX, TY: f.TY, Fish: w.pickFish(f.TX, f.TY), Hold: true, Progress: fishStart}
		f.Size = 0.36 - 0.12*f.Fish.Hard
		f.Pos, f.Target = 0.2, 0.3
		w.sendFish(p)
	}
}

// stopFishing takes the line out of the water with nothing on it.
func (w *World) stopFishing(p *Player) {
	if p.Fishing != nil {
		p.Fishing = nil
		w.send(p, proto.Fish{T: proto.TypeFish})
	}
}

func (w *World) sendFish(p *Player) {
	f := p.Fishing
	w.send(p, proto.Fish{T: proto.TypeFish, State: uint8(f.State), TX: f.TX, TY: f.TY,
		Pos: f.Pos, Bar: f.Bar, Size: f.Size, Progress: f.Progress})
}

// tickFishing advances everyone's line by one tick.
func (w *World) tickFishing(dt float64) {
	for _, p := range w.players {
		f := p.Fishing
		if f == nil {
			continue
		}
		in := p.Input
		if f.State != FishFight && (in.Up || in.Down || in.Left || in.Right) {
			w.stopFishing(p)
			continue
		}
		switch f.State {
		case FishWaiting:
			if f.Ticks--; f.Ticks <= 0 {
				f.State, f.Ticks = FishBite, biteTicks
				w.sendFish(p)
			}
		case FishBite:
			if f.Ticks--; f.Ticks <= 0 { // it ate the bait and left; another may come
				f.State, f.Ticks = FishWaiting, w.biteWait(p)
				w.sendFish(p)
			}
		case FishFight:
			f.fight(dt)
			switch {
			case f.Progress >= 1:
				w.landFish(p, f.Fish)
			case f.Progress <= 0:
				p.Fishing = nil
				w.send(p, proto.Fish{T: proto.TypeFish, Lost: true})
			default:
				w.sendFish(p)
			}
		}
	}
}

// fight moves the bar and the fish by one tick.
func (f *Fishing) fight(dt float64) {
	f.Ticks++
	if f.Hold {
		f.BarSpeed = min(fishBarSpeed, f.BarSpeed+fishLift*dt)
	} else {
		f.BarSpeed = max(-fishBarSpeed, f.BarSpeed-fishFall*dt)
	}
	f.Bar += f.BarSpeed * dt
	if f.Bar <= 0 || f.Bar >= 1-f.Size {
		f.Bar, f.BarSpeed = min(max(f.Bar, 0), 1-f.Size), 0
	}
	if f.NextMove--; f.NextMove <= 0 {
		// Calm fish drift around where they are; wild ones cross the track.
		reach := 0.25 + 0.75*f.Fish.Hard
		f.Target = min(max(f.Pos+(mobRNG.Float64()*2-1)*reach, 0.04), 0.96)
		f.NextMove = int((0.5 + mobRNG.Float64()) * (32 - 18*f.Fish.Hard))
	}
	step := (0.22 + 0.62*f.Fish.Hard) * dt
	f.Pos += min(max(f.Target-f.Pos, -step), step)
	if f.Pos >= f.Bar && f.Pos <= f.Bar+f.Size {
		f.Progress += fishGain * dt
	} else if f.Ticks > fishGrace {
		f.Progress -= fishLoss * dt
	}
}

func (w *World) landFish(p *Player, fish fishSpec) {
	p.Fishing = nil
	p.Life.Fish++
	w.send(p, proto.Fish{T: proto.TypeFish, Item: uint16(fish.Item)})
	w.awardXP(p, fishXP+int(fish.Hard*10))
	w.grantOrDrop(p, fish.Item, 1, time.Now())
	w.savePlayer(p)
}

type reelCmd struct {
	id   string
	hold bool
}

func (c reelCmd) apply(w *World) {
	if p, ok := w.players[c.id]; ok {
		w.tryReel(p, c.hold)
	}
}

// Reel tells the world the fishing button went down (hold) or up.
func (w *World) Reel(id string, hold bool) { w.commands <- reelCmd{id, hold} }
