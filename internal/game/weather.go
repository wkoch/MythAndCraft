package game

import (
	"math/rand"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/store"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Weather is a stable wire identifier. The whole map shares one weather; the
// client shows rain as snow where the ground is snow.
type Weather uint8

const (
	Sunny Weather = iota
	Cloudy
	Rain
	Storm
	Snowfall
	Fog
	weatherKinds
)

// seasonWeather holds the relative chance of each weather, in the order above.
var seasonWeather = [4][weatherKinds]int{
	Spring: {38, 20, 26, 8, 0, 8},
	Summer: {48, 14, 16, 20, 0, 2},
	Autumn: {28, 24, 22, 10, 2, 14},
	Winter: {26, 18, 4, 2, 42, 8},
}

var weatherNews = [weatherKinds]string{
	Sunny:    "O céu abriu.",
	Cloudy:   "O céu ficou nublado.",
	Rain:     "Começou a chover. A chuva rega as plantações.",
	Storm:    "Tempestade! Afaste-se de onde o chão brilhar: vai cair um raio.",
	Snowfall: "Está nevando. Sem roupa quente, o frio tira sua energia aos poucos.",
	Fog:      "A neblina baixou. Fica difícil ver longe.",
}

const (
	boltWarningTicks = 26  // 1.3 s to step away
	boltTicks        = 140 // average time between strikes near a player: 7 s
	boltRadius       = 58.0
	boltDamage       = 40 // armor is no help: it's metal
	boltMobDamage    = 70
	boltSpread       = 220.0
	boltAims         = 0.55 // how often it goes for something that stands out
	boltAimReach     = 300.0
	boltBurns        = 40.0 // trees this close catch fire
)

// bolt is a lightning strike about to land.
type bolt struct {
	X, Y float64
	At   uint64 // clock tick
}

func (w Weather) wet() bool { return w == Rain || w == Storm }

// pickWeather draws the next weather of a season, never repeating the last.
func pickWeather(s Season, last Weather, rng *rand.Rand) Weather {
	total := 0
	for k, n := range seasonWeather[s] {
		if Weather(k) != last {
			total += n
		}
	}
	r := rng.Intn(total)
	for k, n := range seasonWeather[s] {
		if Weather(k) == last {
			continue
		}
		if r < n {
			return Weather(k)
		}
		r -= n
	}
	return Sunny
}

// changeWeather starts a new spell of 3 to 7 hours.
func (w *World) changeWeather() {
	next := w.foresee(1)[0]
	later := w.coming[1:]
	w.setWeather(next.Kind, next.Ticks)
	w.coming = later
	w.tuneRadios()
}

// spell is a stretch of one weather.
type spell struct {
	Kind  Weather
	Ticks int
}

// foresee settles what the next n spells will be, and returns them. What the
// season no longer allows is drawn again.
func (w *World) foresee(n int) []spell {
	last := w.weather
	for i := 0; i < n; i++ {
		if i < len(w.coming) {
			if k := w.coming[i].Kind; k == last || seasonWeather[w.SeasonNow()][k] == 0 {
				w.coming = w.coming[:i]
			}
		}
		if i == len(w.coming) {
			w.coming = append(w.coming, spell{pickWeather(w.SeasonNow(), last, mobRNG), 3*HourTicks + mobRNG.Intn(4*HourTicks)})
		}
		last = w.coming[i].Kind
	}
	return w.coming[:n]
}

func (w *World) setWeather(k Weather, ticks int) {
	w.weather, w.coming, w.warned = k, nil, false
	w.weatherUntil = w.clock + uint64(ticks)
	if k.wet() {
		w.waterAllCrops()
	}
	w.broadcastSky()
	w.broadcastSys(weatherNews[k])
}

// boltSpot picks where lightning falls near a player: often on whatever stands
// out there, be it someone, an animal or a tree.
func (w *World) boltSpot(p *Player) (x, y float64) {
	if mobRNG.Float64() < boltAims {
		var spots [][2]float64
		add := func(x, y float64) {
			if near(p.X, p.Y, x, y, boltAimReach) && !w.inSafeZone(x, y) {
				spots = append(spots, [2]float64{x, y})
			}
		}
		for _, q := range w.players {
			if !q.Away && q.Sleep != SleepBed {
				add(q.X, q.Y)
			}
		}
		for _, m := range w.mobs {
			add(m.X, m.Y)
		}
		for _, a := range w.animals {
			add(a.X, a.Y)
		}
		tx, ty := p.tile()
		for range 12 {
			bx, by := tx+mobRNG.Intn(17)-8, ty+mobRNG.Intn(13)-6
			if w.tmap.InBounds(bx, by) && w.tmap.GetTile(bx, by) == tilemap.TileTree {
				add(tileCenter(bx, by))
				break
			}
		}
		if len(spots) > 0 {
			s := spots[mobRNG.Intn(len(spots))]
			return s[0], s[1]
		}
	}
	return p.X + (mobRNG.Float64()*2-1)*boltSpread, p.Y + (mobRNG.Float64()*2-1)*boltSpread
}

// tickStorm drops lightning near players in the open, outside the village.
// Each strike is announced first, so it can be dodged.
func (w *World) tickStorm() {
	if w.weather == Storm {
		for _, p := range w.players {
			if p.Away || p.Sleep == SleepBed || w.offMap(p.Y) || p.shines() || mobRNG.Intn(boltTicks) != 0 {
				continue
			}
			x, y := w.boltSpot(p)
			if w.inSafeZone(x, y) || w.boltNear(x, y) {
				continue
			}
			w.bolts = append(w.bolts, bolt{X: x, Y: y, At: w.after(boltWarningTicks)})
			msg := proto.Bolt{T: proto.TypeBolt, X: x, Y: y, R: boltRadius,
				MS: boltWarningTicks * int(w.cfg.TickRate.Milliseconds())}
			for _, q := range w.players {
				if near(q.X, q.Y, x, y, 1200) {
					w.send(q, msg)
				}
			}
		}
	}
	left := w.bolts[:0]
	for _, b := range w.bolts {
		if w.clock < b.At {
			left = append(left, b)
			continue
		}
		w.boltLands(b, time.Now())
		for _, p := range w.players {
			// That is how many first saw fire.
			if !p.Away && near(p.X, p.Y, b.X, b.Y, 420) && p.canLearn(KnowFire) {
				w.learn(p, KnowFire, proto.LearnedFromLightning, "")
			}
		}
	}
	w.bolts = left
}

// boltLands hurts every living thing around a strike and sets fire to trees.
func (w *World) boltLands(b bolt, now time.Time) {
	for _, p := range w.players {
		if !p.Away && p.Sleep != SleepBed && near(p.X, p.Y, b.X, b.Y, boltRadius) && !w.inSafeZone(p.X, p.Y) {
			w.drain(p, boltDamage)
			p.Sleep = Awake
			w.stopFishing(p)
			w.sendSysMsg(p, "Um raio atingiu você!")
		}
	}
	for _, m := range w.mobList() {
		r := boltRadius + mobTypes[m.Type].Size/2
		switch {
		case near(m.X, m.Y, b.X, b.Y, r):
			w.woundMob(m, boltMobDamage)
			fallthrough
		case near(m.X, m.Y, b.X, b.Y, 3*boltRadius) && !mobTypes[m.Type].Bold:
			m.Spooked, m.SpookX, m.SpookY = now.Add(4*time.Second), b.X, b.Y
		}
	}
	// Nobody loses a cow to the weather, but it takes a while to give milk again.
	for _, a := range w.animals {
		if !near(a.X, a.Y, b.X, b.Y, boltRadius) || w.inSafeZone(a.X, a.Y) {
			continue
		}
		a.LastProduceAt = now
		a.OriginX, a.OriginY = a.X, a.Y
		if w.persister != nil {
			w.persister.RecordAnimal(a.ID, uint8(a.Type), a.X, a.Y, a.Owner, now, false)
		}
		w.effect("zap", a.X, a.Y, effectReach, 0)
		for _, p := range w.players {
			if p.Name != "" && p.Name == a.Owner {
				w.sendSysMsg(p, "Um raio assustou e machucou um animal seu. Ele vai levar um tempo para voltar a produzir.")
			}
		}
	}
	tx, ty := int(b.X)/tilemap.TileSize, int(b.Y)/tilemap.TileSize
	for by := ty - 1; by <= ty+1; by++ {
		for bx := tx - 1; bx <= tx+1; bx++ {
			x, y := tileCenter(bx, by)
			if !w.tmap.InBounds(bx, by) || !near(x, y, b.X, b.Y, boltBurns) {
				continue
			}
			switch t := w.tmap.GetTile(bx, by); t {
			case tilemap.TileTree:
				if w.tmap.GeneratedAt(bx, by) == t {
					w.growBack(bx, by, t, regrowDays(t))
				}
				w.put(bx, by, w.tmap.GroundAt(bx, by))
				w.dropOnGround(ItemCoal, 2, x-8, y)
				w.dropOnGround(ItemWood, 1, x+8, y+4)
				w.effect("burn", x, y, effectReach, 0)
			case tilemap.TileTallGrass, tilemap.TileBush:
				if w.zoneAt(bx, by) == nil {
					w.growBack(bx, by, t, 1)
					w.put(bx, by, w.tmap.GroundAt(bx, by))
					w.effect("burn", x, y, effectReach, 0)
				}
			case tilemap.TileKeg:
				w.fuses[[2]int{bx, by}] = fuse{w.clock + 1, ""}
			}
		}
	}
}

// boltNear keeps strikes apart, so a crowd isn't carpeted with lightning.
func (w *World) boltNear(x, y float64) bool {
	for _, b := range w.bolts {
		if near(b.X, b.Y, x, y, 5*boltRadius) {
			return true
		}
	}
	return false
}

func near(ax, ay, bx, by, r float64) bool {
	dx, dy := ax-bx, ay-by
	return dx*dx+dy*dy <= r*r
}

// indoors reports whether a pixel position is inside someone's home or a
// building of a village.
func (w *World) indoors(x, y float64) bool {
	tx, ty := int(x)/tilemap.TileSize, int(y)/tilemap.TileSize
	for _, h := range w.homes {
		if h.contains(tx, ty) {
			return true
		}
	}
	v := w.venueAt(tx, ty)
	return v != nil && v.Built
}

// skyMsg tells a client the date and the weather.
func (w *World) skyMsg() proto.Sky {
	return proto.Sky{T: proto.TypeSky, Day: (w.Day()-1)%SeasonDays + 1,
		Season: uint8(w.SeasonNow()), Weather: uint8(w.weather)}
}

func (w *World) broadcastSky() {
	msg := w.skyMsg()
	for _, p := range w.players {
		w.send(p, msg)
	}
}

// RestoreClock continues from a saved date and weather. Call before Run.
func (w *World) RestoreClock(c store.Clock) {
	w.clock, w.weatherUntil = c.Ticks, c.WeatherUntil
	if c.Weather < uint8(weatherKinds) {
		w.weather = Weather(c.Weather)
	}
}
