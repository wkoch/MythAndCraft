package game

import (
	"math"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Fire: light, warmth, a place to cook, and the only thing the beasts fear.

const (
	FireRadius = 200.0 // pixels: warm, and beasts stay out
	fireMax    = 14 * HourTicks
	fireStart  = 5 * HourTicks
	twigBurns  = HourTicks
	woodBurns  = 3 * HourTicks
	torchBurns = 4 * HourTicks
)

// Campfire is a fire someone lit. Fuel is in ticks: by night, when time runs, a
// log lasts more hours.
type Campfire struct{ Fuel int }

func (w *World) lightFire(tx, ty, fuel int) {
	f := &Campfire{Fuel: fuel}
	w.fires[[2]int{tx, ty}] = f
	w.save("fire", spotKey(tx, ty), f)
}

func (w *World) forgetFire(tx, ty int) {
	delete(w.fires, [2]int{tx, ty})
	w.save("fire", spotKey(tx, ty), nil)
}

// tendFire puts wood on a fire, or lights it again.
func (w *World) tendFire(p *Player, tx, ty int, lit bool) {
	p.Life.Fire = &[2]int{tx, ty}
	f := w.fires[[2]int{tx, ty}]
	if lit && f != nil && f.Fuel > fireMax-twigBurns {
		w.sendSysMsg(p, "A fogueira já está bem alimentada. Aperte C para cozinhar.")
		return
	}
	item, burns := ItemTwig, twigBurns
	if p.Inventory[ItemTwig] == 0 {
		item, burns = ItemWood, woodBurns
	}
	if p.Inventory[item] == 0 {
		w.sendSysMsg(p, "Você precisa de galhos ou madeira para pôr no fogo.")
		return
	}
	if !lit && !p.knows(KnowFire) {
		w.sendSysMsg(p, "A fogueira apagou, e você ainda não sabe fazer fogo.")
		return
	}
	n := 1
	if item == ItemTwig {
		n = min(3, p.Inventory[item])
	}
	p.take(item, n)
	if f == nil || !lit {
		w.put(tx, ty, tilemap.TileCampfire)
		w.lightFire(tx, ty, n*burns)
	} else {
		f.Fuel = min(fireMax, f.Fuel+n*burns)
	}
	w.sendInventory(p)
	w.did(p, didFeed, 1)
}

// tickFires burns the wood, faster in the rain. Runs every 20 ticks.
func (w *World) tickFires() {
	burn := 20
	switch w.weather {
	case Rain, Snowfall:
		burn = 40
	case Storm:
		burn = 60
	}
	for at, f := range w.fires {
		if w.tmap.Under(at[1]) { // no rain down there
			f.Fuel += burn - 20
		}
		if f.Fuel -= burn; f.Fuel <= 0 {
			w.forgetFire(at[0], at[1])
			w.put(at[0], at[1], tilemap.TileCampfireOut)
		} else if w.tickCount%1200 == 0 {
			w.save("fire", spotKey(at[0], at[1]), f)
		}
	}
	for _, p := range w.players {
		if !w.dark(p.X, p.Y) || p.Away || p.Sleep != Awake || w.indoors(p.X, p.Y) || p.Inventory[ItemTorch] == 0 {
			continue
		}
		if p.TorchTicks -= 20; p.TorchTicks <= 0 {
			p.TorchTicks = torchBurns
			if p.lit { // the one in hand burned out
				p.take(ItemTorch, 1)
				w.sendInventory(p)
				if p.Inventory[ItemTorch] == 0 {
					w.sendSysMsg(p, "Sua última tocha apagou.")
				}
			}
			p.lit = p.Inventory[ItemTorch] > 0
		}
	}
}

// torch reports whether a player is holding a burning torch.
func (w *World) torch(p *Player) bool {
	return w.dark(p.X, p.Y) && p.Inventory[ItemTorch] > 0 && p.Sleep == Awake && p.Fishing == nil
}

// lit reports whether a point is where beasts don't go: by a fire or under a
// gas or electric lamp, by a lunar module or someone whose light keeps guard.
func (w *World) lit(x, y float64) bool {
	return w.byFire(x, y) || w.byGasLamp(x, y) || w.byBulb(x, y) || w.byModule(x, y) || w.guarding(x, y)
}

// byFire reports whether a point is in the light of a fire.
func (w *World) byFire(x, y float64) bool {
	for s := range w.clans {
		if b := w.clans[s].fire; near(x, y, b[0], b[1], FireRadius) {
			return true
		}
	}
	for _, pl := range w.places {
		if fx, fy := tileCenter(pl.TX, pl.TY); pl.Kind != PlaceLair && near(x, y, fx, fy, FireRadius) {
			return true
		}
	}
	for at := range w.fires {
		if fx, fy := tileCenter(at[0], at[1]); near(x, y, fx, fy, FireRadius) {
			return true
		}
	}
	return false
}

func tileCenter(tx, ty int) (x, y float64) {
	return (float64(tx) + 0.5) * tilemap.TileSize, (float64(ty) + 0.5) * tilemap.TileSize
}

// nearStation reports whether a player is close to where a recipe is made.
func (w *World) nearStation(p *Player, s Station) bool {
	return s == ByHand || w.nearTile(p, stationTiles[s]...)
}

// nearTile reports whether one of some tiles is within a player's reach.
func (w *World) nearTile(p *Player, tiles ...tilemap.Tile) bool {
	px, py := p.tile()
	reach := int(math.Ceil(MineRange / tilemap.TileSize))
	for ty := py - reach; ty <= py+reach; ty++ {
		for tx := px - reach; tx <= px+reach; tx++ {
			t := w.tmap.GetTile(tx, ty)
			for _, want := range tiles {
				if x, y := tileCenter(tx, ty); t == want && near(p.X, p.Y, x, y, MineRange+16) {
					return true
				}
			}
		}
	}
	return false
}

const (
	hungerPerSecond = 0.05 // 60 a day
	nightChill      = 0.06 // outdoors, with bare arms
	wetChill        = 0.05
	snowChill       = 1.5  // on snow or ice
	furChill        = 0.12 // the same ground at night, dressed for it
)

// chill is the energy per second the cold takes from a player right now.
func (w *World) chill(p *Player) float64 {
	if p.Sleep == SleepBed || w.indoors(p.X, p.Y) || w.offMap(p.Y) || w.byFire(p.X, p.Y) {
		return 0
	}
	tx, ty := p.tile()
	night := w.isNight()
	if t := w.tmap.GetTile(tx, ty); t == tilemap.TileSnow || t == tilemap.TileIce {
		switch {
		case !p.warm():
			return snowChill
		case night:
			return furChill
		}
		return 0
	}
	if p.warm() {
		return 0
	}
	c := 0.0
	if night {
		c += nightChill
	}
	if w.weather.wet() || w.weather == Snowfall {
		c += wetChill
	}
	if w.SeasonNow() == Winter {
		c += nightChill
	}
	return c
}

// tickNeeds takes the energy that hunger and cold cost.
func (w *World) tickNeeds(dt float64) {
	for _, p := range w.players {
		if !p.Life.Began || p.Away || p.shines() {
			continue
		}
		if w.brave(p) || p.Life.Pod == w.Day() {
			p.Chill = 0
			continue
		}
		p.Chill = w.chill(p)
		if p.Life.Cozy == w.Day() {
			p.Chill = 0
		}
		p.Drain += p.Chill * dt
		if p.Sleep == Awake && p.Life.Full != w.Day() {
			p.Drain += hungerPerSecond * dt
		}
		if n := int16(p.Drain); n > 0 {
			p.Drain -= float64(n)
			w.drain(p, n)
		}
	}
}
