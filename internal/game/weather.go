package game

import (
	"math/rand"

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
	Snowfall: "Está nevando. Sem um casaco de frio, você perde energia aos poucos.",
	Fog:      "A neblina baixou. Fica difícil ver longe.",
}

const (
	SnowfallColdPerSecond = 0.1 // energy lost in falling snow without a coat

	boltWarningTicks = 26  // 1.3 s to step away
	boltTicks        = 140 // average time between strikes near a player: 7 s
	boltRadius       = 52.0
	boltDamage       = 25
	boltSpread       = 220.0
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
	w.setWeather(pickWeather(w.SeasonNow(), w.weather, mobRNG), 3*HourTicks+mobRNG.Intn(4*HourTicks))
}

func (w *World) setWeather(k Weather, ticks int) {
	w.weather = k
	w.weatherUntil = w.clock + uint64(ticks)
	if k.wet() {
		w.waterAllCrops()
	}
	w.broadcastSky()
	w.broadcastSys(weatherNews[k])
}

// tickStorm drops lightning near players in the open, outside the village.
// Each strike is announced first, so it can be dodged.
func (w *World) tickStorm() {
	if w.weather == Storm {
		for _, p := range w.players {
			if p.Sleep == SleepBed || mobRNG.Intn(boltTicks) != 0 {
				continue
			}
			x := p.X + (mobRNG.Float64()*2-1)*boltSpread
			y := p.Y + (mobRNG.Float64()*2-1)*boltSpread
			if w.inSafeZone(x, y) || w.indoors(x, y) || w.boltNear(x, y) {
				continue
			}
			w.bolts = append(w.bolts, bolt{X: x, Y: y, At: w.clock + boltWarningTicks})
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
		for _, p := range w.players {
			if p.Sleep != SleepBed && near(p.X, p.Y, b.X, b.Y, boltRadius) {
				w.applyMobHit(p, boltDamage)
			}
		}
	}
	w.bolts = left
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

// coldRate is the energy per second a player loses to the cold right now.
func (w *World) coldRate(p *Player) float64 {
	if p.Inventory[ItemColdCoat] > 0 || p.Sleep == SleepBed || w.indoors(p.X, p.Y) {
		return 0
	}
	// Gate on the actual snow tile, not the biome region: clearings and town
	// tiles inside a snow biome must not freeze the player.
	if w.tmap.GetTile(int(p.X)/tilemap.TileSize, int(p.Y)/tilemap.TileSize) == tilemap.TileSnow {
		return ColdDamagePerSecond
	}
	if w.weather == Snowfall {
		return SnowfallColdPerSecond
	}
	return 0
}

// indoors reports whether a pixel position is inside a house or underground.
func (w *World) indoors(x, y float64) bool {
	if w.levelOf(x, y) > 0 {
		return true
	}
	for _, b := range w.buildings {
		if b.contains(int(x)/tilemap.TileSize, int(y)/tilemap.TileSize) {
			return true
		}
	}
	return false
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
	w.placeNPCs()
	w.dressGarden()
}
