package game

import (
	"encoding/json"
	"fmt"
	"math"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// The day cycle: calendar and sleep. Time never waits for anyone. A player has
// a single bar, energy (Player.HP): work, hunger, cold and attacks spend it,
// food and sleep give it back. Nobody dies: whoever runs out wakes up weak by
// their fire or at home, and part of what they carried stays behind.

const (
	// HourTicks is one in-game hour. By day it takes 50 s at 20 Hz, so the
	// light lasts almost 12 min; at night time runs NightPace times as fast, and
	// the dark is over in some 4 min.
	HourTicks      = 1000
	DayLengthTicks = 24 * HourTicks
	NightPace      = 2

	DawnHour  = 6  // the date changes here
	DuskHour  = 19 // warning that the night is coming
	NightHour = 20 // beasts are out from here to dawn
	SleepHour = 18 // earliest hour to fall asleep

	SeasonDays = 7

	// realDay is how many seconds go by from one dawn to the next.
	realDay = (NightHour - DawnHour + (24.0-NightHour+DawnHour)/NightPace) * HourTicks / 20
)

// Season is a stable wire identifier.
type Season uint8

const (
	Spring Season = iota
	Summer
	Autumn
	Winter
)

var seasonNews = [...]string{
	"Chegou a primavera! É tempo de cenoura, batata e morango.",
	"Chegou o verão! É tempo de tomate, milho, melancia e girassol.",
	"Chegou o outono! É tempo de cenoura, milho, abóbora, berinjela e girassol.",
	"Chegou o inverno! O frio pede fogo e roupa quente. É tempo de couve e alho.",
}

var seasonNames = [...]string{"primavera", "verão", "outono", "inverno"}

// Energy tuning.
const (
	EnergyBreak = 2 // breaking a tile (tree, rock, wall...)
	EnergyFarm  = 1 // tilling or watering one tile

	AwakePenaltyPct = 20 // share of the bar lost by staying up all night
	GroundRestPct   = 25 // most that a night in the open gives back
	FireRestPct     = 55 // the same, by a fire

	EnergyPerKnow int16 = 4  // added to the bar by each thing known
	WakePct             = 40 // share of the bar after passing out

	bedSecondsToFull    = 25.0
	groundSecondsToFull = 100.0
	minSleepSeconds     = 10.0 // shorter naps don't count as a night's sleep
)

// SleepState says how a player is sleeping. Stable on the wire.
type SleepState uint8

const (
	Awake       SleepState = 0
	SleepBed    SleepState = 1
	SleepGround SleepState = 2
)

// TimeOfDay returns the point in the day as 0..1: 0 = midnight, 0.5 = noon.
func (w *World) TimeOfDay() float64 {
	return float64(w.clock%DayLengthTicks) / DayLengthTicks
}

func (w *World) hour() int { return int(w.clock % DayLengthTicks / HourTicks) }

// Day is the calendar day, from 1. A night belongs to the day it began in.
func (w *World) Day() int {
	return int((w.clock + DayLengthTicks - DawnHour*HourTicks) / DayLengthTicks)
}

// SeasonNow returns the current season.
func (w *World) SeasonNow() Season { return Season((w.Day() - 1) / SeasonDays % 4) }

// isNight reports whether the beasts are out.
func (w *World) isNight() bool { return paceAt(w.clock) > 1 }

// paceAt is how much the clock advances in a tick at some point of time.
func paceAt(clock uint64) uint64 {
	if h := clock % DayLengthTicks / HourTicks; h >= NightHour || h < DawnHour {
		return NightPace
	}
	return 1
}

// after is what the clock will show some ticks from now. What people watch
// happen, like a fuse or a countdown, takes as long by night as by day.
func (w *World) after(ticks int) uint64 {
	at := w.clock
	for range ticks {
		at += paceAt(at)
	}
	return at
}

func (w *World) canSleepNow() bool { h := w.hour(); return h >= SleepHour || h < DawnHour }

// nightFactor goes smoothly from 0 at noon to 1 at midnight.
func (w *World) nightFactor() float64 {
	return (math.Cos(2*math.Pi*w.TimeOfDay()) + 1) / 2
}

// tickClock advances time, faster at night, and runs what happens at given hours.
func (w *World) tickClock() {
	for range paceAt(w.clock) {
		w.passTime()
	}
}

// passTime moves the clock by one. No hour is ever skipped.
func (w *World) passTime() {
	w.clock++
	switch w.clock % DayLengthTicks {
	case DuskHour * HourTicks:
		w.broadcastSys("Está anoitecendo. As feras saem à noite e têm medo do fogo: fique perto de uma fogueira ou em casa.")
	case DawnHour * HourTicks:
		w.newDay()
	}
	if w.clock%HourTicks == 0 {
		w.tickSites()
	}
	if w.clock >= w.weatherUntil {
		w.changeWeather()
	}
}

// newDay settles the night for everyone and starts the next day.
func (w *World) newDay() {
	night := w.Day() - 1
	today := fmt.Sprintf("Dia %d de %s.", (w.Day()-1)%SeasonDays+1, seasonNames[w.SeasonNow()])
	for _, p := range w.players {
		if p.SleptDay == night {
			w.sendSysMsg(p, "Bom dia! "+today)
		} else if p.Away {
			w.sendSysMsg(p, today)
		} else {
			w.drain(p, p.MaxHP()*AwakePenaltyPct/100)
			w.sendSysMsg(p, today+" Você passou a noite sem dormir e perdeu energia.")
		}
		if p.SleptDay == night && w.atHome(p) {
			w.did(p, didSleep, 1)
		}
		p.Sleep, p.SleepTime, p.RestAccum, p.GroundRest = Awake, 0, 0, 0
	}
	if (w.Day()-1)%SeasonDays == 0 {
		w.broadcastSys(seasonNews[w.SeasonNow()])
	}
	w.dryCrops()
	w.tickSatellites()
	w.petMorning()
	w.tradeDay()
	w.broadcastSky()
}

// drain spends energy. Reaching zero is settled by wakeFainted.
func (w *World) drain(p *Player, n int16) {
	if p.Away || p.shines() {
		return
	}
	low := p.MaxHP() / 5
	before := p.HP
	p.HP = max(0, p.HP-n)
	if before > low && p.HP <= low && p.HP > 0 {
		w.sendSysMsg(p, "Você está com pouca energia. Coma algo ou durma.")
	}
}

// trySleep puts a player to sleep in the bed centered at (x, y), or on the
// ground where they are.
func (w *World) trySleep(p *Player, how SleepState, x, y float64) {
	if p.Sleep != Awake {
		p.Sleep = Awake
		return
	}
	if w.flying(p) {
		w.sendSysMsg(p, "Pouse antes de dormir.")
		return
	}
	if !w.canSleepNow() {
		w.sendSysMsg(p, "Ainda é cedo. Dá para dormir das 18h às 6h.")
		return
	}
	if how == SleepBed {
		for _, q := range w.players {
			if q != p && q.Sleep == SleepBed && q.X == x && q.Y == y {
				w.sendSysMsg(p, "Já tem alguém dormindo nesta cama.")
				return
			}
		}
		p.X, p.Y = x, y
	} else if p.Vehicle != VehicleNone && !p.aboard() {
		w.stepOff(p)
	}
	w.stopFishing(p)
	p.Sleep, p.SleepTime, p.RestAccum = how, 0, 0
	p.Vehicle = VehicleNone
	p.MineActive, p.MineDamage = false, 0
	p.Input = Input{Seq: p.Input.Seq} // keys held before lying down don't wake
}

// tickSleep gives energy back to sleepers. Moving or acting wakes them up.
func (w *World) tickSleep(dt float64) {
	for _, p := range w.players {
		if p.Sleep == Awake {
			continue
		}
		in := p.Input
		if in.Up || in.Down || in.Left || in.Right || in.Mine {
			p.Sleep = Awake
			continue
		}
		p.SleepTime += dt
		if p.SleepTime >= minSleepSeconds {
			p.SleptDay = w.Day()
		}
		full := p.MaxHP()
		secs := bedSecondsToFull
		if p.Sleep == SleepGround {
			secs = groundSecondsToFull
		}
		p.RestAccum += float64(full) / secs * dt
		add := int16(p.RestAccum)
		p.RestAccum -= float64(add)
		if p.Sleep == SleepGround {
			most := full * GroundRestPct / 100
			if w.byFire(p.X, p.Y) {
				most = full * FireRestPct / 100
			}
			add = max(0, min(add, most-p.GroundRest))
			p.GroundRest += add
		}
		p.HP = min(full, p.HP+add)
	}
}

// wakeFainted settles what happens to everyone who ran out of energy: they
// wake up later at home, by their last fire or with the clan.
func (w *World) wakeFainted() {
	for _, p := range w.players {
		if p.HP > 0 || w.guarded(p) {
			continue
		}
		lost := w.leaveBundle(p)
		msg := proto.Fainted{T: proto.TypeFainted, Lost: lost}
		if h := w.homeOf(p.Name); h != nil {
			msg.Where = "em casa"
			p.X, p.Y = tileCenter(h.bed())
		} else if f := p.Life.Fire; f != nil && isFire(w.tmap.GetTile(f[0], f[1])) {
			msg.Where = "ao lado da sua última fogueira"
			x, y := tileCenter(f[0], f[1]+1)
			p.X, p.Y = w.freeSpotNear(x, y)
		} else {
			msg.Where = "no acampamento do clã"
			p.X, p.Y = w.campSpot(p.Life.Side)
		}
		p.HP = p.MaxHP() * WakePct / 100
		p.Sleep, p.Vehicle = Awake, VehicleNone
		p.MineActive, p.MineDamage = false, 0
		p.Drain = 0
		w.stopFishing(p)
		p.SleptDay = w.Day()
		w.sendFloor(p) // it may have been in a mine
		w.send(p, msg)
		w.sendInventory(p)
		w.savePlayer(p)
	}
}

func isFire(t tilemap.Tile) bool { return t == tilemap.TileCampfire || t == tilemap.TileCampfireOut }

// Bundle is what someone dropped when they passed out. Only they can take it.
type Bundle struct {
	Owner string
	Items map[ItemID]int
}

// leaveBundle drops half of what a player carries, keeping tools and clothes,
// where they fell. It reports whether anything was left.
func (w *World) leaveBundle(p *Player) bool {
	left := map[ItemID]int{}
	for id, n := range p.Inventory {
		if !personal(id) && n > 1 {
			left[id] = n / 2
		}
	}
	tx, ty := p.tile()
	at, ok := w.bundleSpot(tx, ty)
	if len(left) == 0 || !ok || p.Name == "" {
		return false
	}
	for id, n := range left {
		p.take(id, n)
	}
	b := &Bundle{Owner: p.Name, Items: left}
	w.bundles[at] = b
	w.save("bundle", spotKey(at[0], at[1]), b)
	w.put(at[0], at[1], tilemap.TileBundle)
	return true
}

// keepsake items never stay behind.
var keepsake = map[ItemID]bool{ItemFurs: true, ItemClothes: true, ItemBasket: true, ItemCart: true, ItemRod: true,
	ItemPouch: true, ItemSmallPack: true, ItemPack: true, ItemBigPack: true, ItemExpeditionBag: true,
	ItemHoe: true, ItemWateringCan: true, ItemBow: true, ItemHorse: true, ItemRaft: true, ItemBoat: true,
	ItemSaddled: true, ItemCloak: true, ItemArmor: true, ItemMoonArmor: true, ItemShip: true, ItemCarriage: true, ItemBalloon: true,
	ItemSpyglass: true, ItemFiddle: true, ItemLocomotive: true, ItemSteamer: true, ItemBicycle: true,
	ItemCar: true, ItemTractor: true, ItemPlane: true, ItemElectricCar: true, ItemPhone: true, ItemAirTaxi: true,
	ItemSuit: true, ItemRover: true}

// bundleSpot finds bare ground around a tile.
func (w *World) bundleSpot(tx, ty int) ([2]int, bool) {
	for r := 0; r <= 12; r++ {
		for y := ty - r; y <= ty+r; y++ {
			for x := tx - r; x <= tx+r; x++ {
				if max(x-tx, tx-x, y-ty, ty-y) == r && w.zoneAt(x, y) == nil && w.tmap.InBounds(x, y) {
					if t := w.tmap.GetTile(x, y); t == w.tmap.GroundAt(x, y) && !t.IsSolid() {
						return [2]int{x, y}, true
					}
				}
			}
		}
	}
	return [2]int{}, false
}

func (w *World) takeBundle(p *Player, tx, ty int) {
	at := [2]int{tx, ty}
	b := w.bundles[at]
	if b != nil && b.Owner != p.Name {
		w.sendSysMsg(p, "Esta trouxa é de "+b.Owner+".")
		return
	}
	if b != nil {
		for id, n := range b.Items {
			_, over := w.grantItemsCapped(p, id, n)
			w.dropStored(id, over, p.X, p.Y)
		}
		delete(w.bundles, at)
		w.save("bundle", spotKey(tx, ty), nil)
		w.sendInventory(p)
	}
	w.put(tx, ty, w.tmap.GroundAt(tx, ty))
}

// inSafeZone reports whether a pixel position is in a clan's camp or inside
// someone's home.
func (w *World) inSafeZone(x, y float64) bool {
	z := w.zoneAt(int(x)/tilemap.TileSize, int(y)/tilemap.TileSize)
	return z != nil && z.Type == ZoneSafe || w.indoors(x, y)
}

// Each player has a queue of messages to be written to the network. It has to
// hold all that one action can cause: a castle alone changes some 200 tiles.
// What will be sent again anyway (ticks, chunks) waits when many are pending.
const (
	outboundSize = 2048
	outboundBusy = 256
)

// push queues bytes for a player. A full queue means the connection is dead,
// and the network side is about to close it.
func (w *World) push(p *Player, data []byte) {
	select {
	case p.Outbound <- data:
	default:
	}
}

// send queues one message for a player.
func (w *World) send(p *Player, msg any) {
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}
	w.push(p, data)
}

func (w *World) broadcastSys(text string) {
	for _, p := range w.players {
		w.sendSysMsg(p, text)
	}
}

type sleepCmd struct{ id string }

func (c sleepCmd) apply(w *World) {
	if p := w.actor(c.id); p != nil {
		if p.aboard() {
			w.sendSysMsg(p, "Aqui balança demais para dormir.")
			return
		}
		if w.atHome(p) {
			bx, by := w.homeOf(p.Name).bed()
			x, y := tileCenter(bx, by)
			w.trySleep(p, SleepBed, x, y)
			return
		}
		w.trySleep(p, SleepGround, 0, 0)
	}
}
