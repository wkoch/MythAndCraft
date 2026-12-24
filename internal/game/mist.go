package game

import (
	"encoding/json"
	"math"
	"math/rand"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// The mist. From MistHour to MistEnd a fog comes down on the village and
// shades walk its streets. The village has rules about it; breaking one is
// dangerous, but it pays, and it tells a piece of the story.
//
// What suffers is a player's calm, kept as Life.Worry (0 is calm, 100 is
// panic). Panic drains energy, so the worst that happens is the hospital.

const (
	MistHour = 23
	MistEnd  = 5

	worryMax = 100

	worryMist    = 0.8 // per second out in the mist, away from any lantern
	worryShade   = 2.0 // more, next to a shade
	calmDay      = 0.4 // back per second, outdoors
	calmIndoors  = 1.5
	calmBed      = 5.0
	calmFood     = 10
	panicDrain   = 1  // energy per second
	worryAwaking = 40 // most that is left after the hospital

	shadeCount    = 6
	shadeSpeed    = 45.0
	shadeChase    = 150.0
	shadeReach    = 26.0
	shadeSees     = 150.0 // someone walking
	shadeSensesAt = 60.0  // someone standing still
	shadeEnergy   = 8
	huntTicks     = 12 * 20
	lampReach     = 3 // tiles

	bellEvery  = 30 * 20
	bellGrace  = 24 // ticks to stop walking
	bellLasts  = 84
	saltReach  = 170.0
	saltTicks  = 20 * 20
	sparedFor  = 5 * 20 // ticks to get away after a touch
	lilyCount  = 14
	coinsPlate = 30

	// Out this long, on a night of mist, nobody can say they forgot the hour.
	outTicks = 30 * 20
)

// Rule is one of the village's rules, as a bit index of Life.Broke. The
// client has their texts, in this order.
type Rule uint8

const (
	RuleHome    Rule = 0 // stay in after MistHour
	RuleLily    Rule = 1 // don't pick the red flowers
	RuleFace    Rule = 2 // take nothing from who has no face
	RulePlate   Rule = 3 // what is on the altar belongs to the altar
	RuleBell    Rule = 4 // when the bell tolls, don't move
	VillageLaws      = 5
)

// Charm is an amulet from the shrine, bought with faith. Stable on the wire.
type Charm uint8

const (
	CharmWind    Charm = 1 // walks faster
	CharmCalm    Charm = 2 // worries half as much
	CharmHarvest Charm = 3 // now and then one more from the harvest
	CharmVigor   Charm = 4 // more energy
	CharmLantern Charm = 5 // sees farther in the dark (client)

	MaxWorn = 2
)

var charmPrices = map[Charm]int{CharmWind: 40, CharmCalm: 40, CharmHarvest: 60, CharmVigor: 60, CharmLantern: 25}

const (
	windSpeed  = 1.08
	vigorBonus = 20
)

// Spirit is what the mist and the shrine made of a player. Part of Life.
type Spirit struct {
	Worry float64 `json:"worry,omitempty"`
	Faith int     `json:"faith,omitempty"`
	Owned []Charm `json:"charms,omitempty"`
	Worn  []Charm `json:"worn,omitempty"`
	Broke uint8   `json:"broke,omitempty"` // bit per Rule ever broken
	Quiet bool    `json:"quiet,omitempty"` // plays without the mist

	Prayed int `json:"prayed,omitempty"` // last day of each
	Took   int `json:"took,omitempty"`
	Faced  int `json:"faced,omitempty"`
}

func has(list []Charm, c Charm) bool {
	for _, x := range list {
		if x == c {
			return true
		}
	}
	return false
}

func (p *Player) wears(c Charm) bool { return has(p.Life.Spirit.Worn, c) }

func (p *Player) worry(n float64) {
	s := &p.Life.Spirit
	if n > 0 && (s.Quiet || p.HP <= 0) {
		return
	}
	if n > 0 && p.wears(CharmCalm) {
		n /= 2
	}
	s.Worry = max(0, min(worryMax, s.Worry+n))
}

// Shade is a spirit in the mist. It can't be fought and goes through walls,
// but never into a house.
type Shade struct {
	ID     uint32
	X, Y   float64
	TX, TY float64 // where it is heading
	Prey   string  // player it is after
	Until  uint64  // and for how long
}

type mist struct {
	on       bool
	shades   []*Shade
	nextID   uint32
	comeback []uint64 // ticks at which a shade that got someone returns
	stranger [2]float64
	lilies   [][2]int
	bell     uint64 // last toll
	nextBell uint64
}

// isFestival: the last night of each season is for lanterns, not for mist.
func (w *World) isFestival() bool { return w.isSunday() }

func (w *World) isMist() bool {
	h := w.hour()
	return (h >= MistHour || h < MistEnd) && !w.isFestival()
}

// onStreets reports whether a player is somewhere the shades can reach.
func (w *World) onStreets(p *Player) bool {
	return p.HP > 0 && p.Sleep != SleepBed && !p.Life.Spirit.Quiet && !w.indoors(p.X, p.Y) && w.inSafeZone(p.X, p.Y)
}

func (p *Player) moving() bool {
	return p.Input.Up || p.Input.Down || p.Input.Left || p.Input.Right
}

func (w *World) nearLamp(x, y float64) bool {
	tx, ty := int(x)/tilemap.TileSize, int(y)/tilemap.TileSize
	for dy := -lampReach; dy <= lampReach; dy++ {
		for dx := -lampReach; dx <= lampReach; dx++ {
			if w.tmap.InBounds(tx+dx, ty+dy) && w.tmap.GetTile(tx+dx, ty+dy) == tilemap.TileLamp {
				return true
			}
		}
	}
	return false
}

// tickMist runs the night. dt in seconds.
func (w *World) tickMist(dt float64) {
	if on := w.isMist(); on != w.mist.on {
		w.mist.on = on
		if on {
			w.mistFalls()
		} else {
			w.mistLifts()
		}
	}
	if w.mist.on {
		w.tickBell()
		w.tickShades(dt)
	}
	for _, p := range w.players {
		w.tickCalm(p, dt)
	}
}

// streetSpot picks somewhere on the pavement away from everyone.
func (w *World) streetSpot(away float64) (float64, float64) {
	var x, y float64
	for try := 0; try < 60; try++ {
		tx := w.centerX + cityMinX + rand.Intn(cityMaxX-cityMinX+1)
		ty := w.centerY + cityMinY + rand.Intn(cityMaxY-cityMinY+1)
		if w.tmap.GetTile(tx, ty) != tilemap.TilePath {
			continue
		}
		x, y = tileCenter(tx, ty)
		free := true
		for _, p := range w.players {
			free = free && math.Hypot(p.X-x, p.Y-y) > away
		}
		if free {
			break
		}
	}
	return x, y
}

func (w *World) addShade() {
	w.mist.nextID++
	s := &Shade{ID: w.mist.nextID}
	s.X, s.Y = w.streetSpot(420)
	s.TX, s.TY = s.X, s.Y
	w.mist.shades = append(w.mist.shades, s)
}

func (w *World) mistFalls() {
	for i := 0; i < shadeCount; i++ {
		w.addShade()
	}
	w.mist.stranger[0], w.mist.stranger[1] = w.streetSpot(300)
	w.mist.nextBell = w.clock + bellEvery
	for try := 0; try < 400 && len(w.mist.lilies) < lilyCount; try++ {
		tx := w.centerX + cityMinX + 1 + rand.Intn(cityMaxX-cityMinX-1)
		ty := w.centerY + cityMinY + 1 + rand.Intn(cityMaxY-cityMinY-1)
		if w.tmap.GetTile(tx, ty) == tilemap.TileGrass {
			w.showTile(tx, ty, tilemap.TileLily)
			w.mist.lilies = append(w.mist.lilies, [2]int{tx, ty})
		}
	}
	for _, p := range w.players {
		p.OutTicks = 0
		if !p.Life.Spirit.Quiet {
			w.sendSysMsg(p, "A névoa desceu sobre a vila. Fique em casa, ou perto das lanternas.")
		}
	}
}

func (w *World) mistLifts() {
	for _, l := range w.mist.lilies {
		if w.tmap.GetTile(l[0], l[1]) == tilemap.TileLily {
			w.showTile(l[0], l[1], tilemap.TileGrass)
		}
	}
	w.mist = mist{nextID: w.mist.nextID}
}

// showTile changes a tile for as long as the server runs; nothing is saved.
func (w *World) showTile(tx, ty int, t tilemap.Tile) {
	w.tmap.SetTile(tx, ty, t)
	w.broadcastTileChange(tx, ty, t)
}

// tickBell tolls now and then. While it sounds, whoever walks is heard, and
// whoever stands still is forgotten.
func (w *World) tickBell() {
	m := &w.mist
	if w.clock >= m.nextBell {
		m.bell = w.clock
		m.nextBell = w.clock + bellEvery + uint64(rand.Intn(bellEvery/2))
		for _, p := range w.players {
			p.Heard = false
			if w.onStreets(p) {
				w.send(p, proto.Omen{T: proto.TypeOmen, Kind: proto.OmenBell, Wait: bellGrace * 50, Last: (bellLasts - bellGrace) * 50})
			}
		}
	}
	if m.bell == 0 || w.clock < m.bell+bellGrace || w.clock > m.bell+bellLasts {
		return
	}
	for _, p := range w.players {
		if !w.onStreets(p) {
			continue
		}
		if p.moving() && !p.Heard {
			p.Heard = true
			w.breakRule(p, RuleBell)
			p.worry(12)
			w.callShades(p, 900)
			w.send(p, proto.Omen{T: proto.TypeOmen, Kind: proto.OmenHeard})
		} else if w.clock == m.bell+bellLasts && !p.Heard {
			p.worry(-8)
			for _, s := range m.shades {
				if s.Prey == p.ID {
					s.Prey = ""
				}
			}
		}
	}
}

// callShades sets every shade within reach after a player.
func (w *World) callShades(p *Player, reach float64) {
	for _, s := range w.mist.shades {
		if math.Hypot(s.X-p.X, s.Y-p.Y) < reach {
			s.Prey, s.Until = p.ID, w.clock+huntTicks
		}
	}
}

func (w *World) tickShades(dt float64) {
	m := &w.mist
	for len(m.comeback) > 0 && w.clock >= m.comeback[0] {
		m.comeback = m.comeback[1:]
		w.addShade()
	}
	kept := m.shades[:0]
	for _, s := range m.shades {
		if w.moveShade(s, dt) {
			kept = append(kept, s)
		} else {
			m.comeback = append(m.comeback, w.clock+8*20)
		}
	}
	m.shades = kept
}

// moveShade returns false if the shade is gone: it got someone, or met salt.
func (w *World) moveShade(s *Shade, dt float64) bool {
	near := math.Inf(1)
	for _, p := range w.players {
		if !w.onStreets(p) {
			continue
		}
		d := math.Hypot(p.X-s.X, p.Y-s.Y)
		if w.clock < p.SaltUntil {
			if d < saltReach {
				return false
			}
			continue
		}
		if w.clock < p.Spared {
			continue
		}
		sees := shadeSensesAt
		if p.moving() {
			sees = shadeSees
			if p.Vehicle != VehicleNone {
				sees *= 1.6
			}
		}
		if d < sees && d < near {
			near = d
			if s.Prey != p.ID {
				s.Prey = p.ID
			}
			s.Until = w.clock + huntTicks/3
		}
	}
	speed := shadeSpeed
	if p := w.players[s.Prey]; p != nil && w.clock < s.Until && w.onStreets(p) && w.clock >= max(p.SaltUntil, p.Spared) {
		s.TX, s.TY, speed = p.X, p.Y, shadeChase
		if math.Hypot(p.X-s.X, p.Y-s.Y) < shadeReach {
			w.touched(p)
			return false
		}
	} else {
		s.Prey = ""
		if math.Hypot(s.TX-s.X, s.TY-s.Y) < 8 || rand.Intn(400) == 0 {
			s.TX, s.TY = w.streetSpot(0)
		}
	}
	dx, dy := s.TX-s.X, s.TY-s.Y
	if d := math.Hypot(dx, dy); d > 1 {
		step := min(speed*dt, d)
		s.X, s.Y = s.X+dx/d*step, s.Y+dy/d*step
	}
	return true
}

func (w *World) touched(p *Player) {
	p.Sleep = Awake
	p.Spared = w.clock + sparedFor
	p.worry(25)
	w.drain(p, shadeEnergy)
	w.send(p, proto.Omen{T: proto.TypeOmen, Kind: proto.OmenTouch})
}

// tickCalm moves one player's calm towards what their surroundings deserve.
func (w *World) tickCalm(p *Player, dt float64) {
	indoors := w.indoors(p.X, p.Y)
	switch {
	case p.Sleep == SleepBed:
		p.worry(-calmBed * dt)
	case indoors && w.levelOf(p.X, p.Y) > 0 && w.levelOf(p.X, p.Y) <= MineFloors:
		// The mine is neither home nor mist.
	case indoors:
		p.worry(-calmIndoors * dt)
	case !w.mist.on:
		p.worry(-calmDay * dt)
	case !p.Life.Spirit.Quiet:
		if !w.nearLamp(p.X, p.Y) {
			p.worry(worryMist * dt)
		}
		for _, s := range w.mist.shades {
			if math.Hypot(p.X-s.X, p.Y-s.Y) < shadeSees {
				p.worry(worryShade * dt)
				break
			}
		}
		if w.onStreets(p) {
			if p.OutTicks++; p.OutTicks == outTicks {
				w.breakRule(p, RuleHome)
			}
		}
	}
	if p.Life.Spirit.Worry < worryMax {
		p.PanicAccum = 0
	} else if p.PanicAccum += panicDrain * dt; p.PanicAccum >= 1 {
		p.PanicAccum--
		w.drain(p, 1)
	}
}

// breakRule remembers the first time a rule is broken: that is how the
// player learns why it exists.
func (w *World) breakRule(p *Player, r Rule) {
	if s := &p.Life.Spirit; s.Broke&(1<<r) == 0 {
		s.Broke |= 1 << r
		w.send(p, proto.Omen{T: proto.TypeOmen, Kind: proto.OmenRule, Rule: uint8(r)})
		w.savePlayer(p)
	}
}

// tryLily picks a red flower.
func (w *World) tryLily(p *Player, tx, ty int) {
	if p.Life.Spirit.Quiet {
		w.sendSysMsg(p, "No modo tranquilo, as flores vermelhas são só enfeite.")
		return
	}
	w.showTile(tx, ty, tilemap.TileGrass)
	w.grantItemsCapped(p, ItemRedLily, 1)
	w.sendInventory(p)
	p.worry(15)
	w.callShades(p, 520)
	w.breakRule(p, RuleLily)
}

// useSalt drives away the shades around and keeps the others off for a while.
func (w *World) useSalt(p *Player) {
	if p.Inventory[ItemSalt] <= 0 {
		return
	}
	if p.Inventory[ItemSalt]--; p.Inventory[ItemSalt] == 0 {
		delete(p.Inventory, ItemSalt)
	}
	p.SaltUntil = w.clock + saltTicks
	w.sendInventory(p)
	w.send(p, proto.Omen{T: proto.TypeOmen, Kind: proto.OmenSalt, Last: saltTicks * 50})
}

// strangerGifts is what whoever has no face carries.
var strangerGifts = []struct {
	Item  ItemID
	Count int
}{{ItemGoldBar, 1}, {ItemAmethyst, 2}, {ItemDiamond, 1}, {ItemIronBar, 3}, {ItemRedLily, 5}, {ItemPumpkinPie, 1}}

// strangerFor is where a player sees the stranger, if they still can.
func (w *World) strangerFor(p *Player) (float64, float64, bool) {
	return w.mist.stranger[0], w.mist.stranger[1], w.mist.on && !p.Life.Spirit.Quiet && p.Life.Spirit.Faced != w.Day()
}

func (w *World) facing(p *Player) bool {
	x, y, ok := w.strangerFor(p)
	return ok && math.Hypot(p.X-x, p.Y-y) < MineRange
}

func (w *World) tryStranger(p *Player, tx, ty int) bool {
	x, y, ok := w.strangerFor(p)
	cx, cy := tileCenter(tx, ty)
	if !ok || math.Abs(cx-x) > 24 || cy-y > 24 || y-cy > 56 || !w.facing(p) {
		return false
	}
	w.send(p, proto.Omen{T: proto.TypeOmen, Kind: proto.OmenStranger})
	return true
}

// tryShrine does one thing at the shrine; see proto.Shrine.
func (w *World) tryShrine(p *Player, m proto.Shrine) {
	s, day := &p.Life.Spirit, w.Day()
	if m.Do == proto.ShrineQuiet {
		s.Quiet = m.N != 0
		if s.Quiet {
			s.Worry = 0
		}
		w.savePlayer(p)
		return
	}
	if m.Do == proto.StrangerTake || m.Do == proto.StrangerLeave {
		if !w.facing(p) {
			return
		}
		s.Faced = day
		if m.Do == proto.StrangerLeave {
			s.Faith += 3
			p.worry(-10)
		} else {
			g := strangerGifts[rand.Intn(len(strangerGifts))]
			w.grantItemsCapped(p, g.Item, g.Count)
			w.sendInventory(p)
			p.worry(45)
			w.callShades(p, 900)
			w.breakRule(p, RuleFace)
			w.send(p, proto.Omen{T: proto.TypeOmen, Kind: proto.OmenGift, Item: uint16(g.Item), Count: g.Count})
		}
		w.savePlayer(p)
		return
	}
	x, y := tileCenter(w.shrine[0], w.shrine[1])
	if m.Do != proto.ShrineWear && math.Hypot(p.X-x, p.Y-y) > MineRange+tilemap.TileSize {
		return
	}
	switch c := Charm(m.N); m.Do {
	case proto.ShrineOffer:
		item := ItemID(m.N)
		if p.Inventory[item] <= 0 || !canGift(item) {
			return
		}
		if p.Inventory[item]--; p.Inventory[item] == 0 {
			delete(p.Inventory, item)
		}
		faith := OfferingFaith(item)
		if w.isFestival() {
			faith *= 2
		}
		s.Faith += faith
		p.worry(-float64(5 + 2*faith))
		w.sendInventory(p)
	case proto.ShrinePray:
		if s.Prayed == day {
			return
		}
		s.Prayed = day
		s.Faith++
		p.worry(-25)
	case proto.ShrineTake:
		if s.Took == day || s.Quiet {
			return
		}
		s.Took = day
		s.Faith = max(0, s.Faith-5)
		p.earn(coinsPlate)
		p.worry(40)
		w.callShades(p, 900)
		w.breakRule(p, RulePlate)
	case proto.ShrineBuy:
		price, ok := charmPrices[c]
		if !ok || has(s.Owned, c) || s.Faith < price {
			return
		}
		s.Faith -= price
		s.Owned = append(s.Owned, c)
		if len(s.Worn) < MaxWorn {
			s.Worn = append(s.Worn, c)
		}
	case proto.ShrineWear:
		if !has(s.Owned, c) {
			return
		}
		worn := make([]Charm, 0, MaxWorn)
		for _, x := range s.Worn {
			if x != c {
				worn = append(worn, x)
			}
		}
		if len(worn) == len(s.Worn) {
			if len(worn) == MaxWorn {
				worn = worn[1:] // the oldest one gives its place
			}
			worn = append(worn, c)
		}
		s.Worn = worn
		p.HP = min(p.HP, p.MaxHP())
	}
	w.savePlayer(p)
}

// OfferingFaith is how much faith an item is worth on the altar.
func OfferingFaith(item ItemID) int {
	if item == ItemRedLily {
		return 15
	}
	return max(1, min(20, sellPrices[item]/6))
}

// sendSpirit tells a client about faith, amulets and rules when they change.
func (w *World) sendSpirit(p *Player) {
	s, day := &p.Life.Spirit, w.Day()
	msg := proto.Spirit{T: proto.TypeSpirit, Faith: s.Faith, Broke: s.Broke, Quiet: s.Quiet,
		Prayed: s.Prayed == day, Took: s.Took == day, Festival: w.isFestival(), Owned: []int{}, Worn: []int{}}
	for _, c := range s.Owned {
		msg.Owned = append(msg.Owned, int(c))
	}
	for _, c := range s.Worn {
		msg.Worn = append(msg.Worn, int(c))
	}
	data, err := json.Marshal(msg)
	if err != nil || string(data) == p.spiritSent {
		return
	}
	select {
	case p.Outbound <- data:
		p.spiritSent = string(data)
	default:
	}
}

// shadesFor lists the spirits a player can see.
func (w *World) shadesFor(p *Player) []proto.ShadeState {
	if !w.mist.on || p.Life.Spirit.Quiet || w.levelOf(p.X, p.Y) > 0 {
		return nil
	}
	const far = 900
	var out []proto.ShadeState
	for _, s := range w.mist.shades {
		if math.Abs(s.X-p.X) < far && math.Abs(s.Y-p.Y) < far {
			out = append(out, proto.ShadeState{ID: s.ID, Kind: proto.ShadeWalker, X: math.Round(s.X*10) / 10, Y: math.Round(s.Y*10) / 10, Hunt: s.Prey != ""})
		}
	}
	if x, y, ok := w.strangerFor(p); ok && math.Abs(x-p.X) < far && math.Abs(y-p.Y) < far {
		out = append(out, proto.ShadeState{Kind: proto.ShadeStranger, X: x, Y: y})
	}
	return out
}

type shrineCmd struct {
	id string
	m  proto.Shrine
}

func (c shrineCmd) apply(w *World) {
	if p, ok := w.players[c.id]; ok && p.Sleep == Awake {
		w.tryShrine(p, c.m)
	}
}

// Shrine asks for something at the shrine, or answers the stranger.
func (w *World) Shrine(id string, m proto.Shrine) { w.commands <- shrineCmd{id, m} }
