package game

import (
	"fmt"
	"slices"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Small cargo rockets. They leave from a pad, once there is a rocket on it and
// fuel in the rocket, and take either a satellite or something for the clouds.
// A satellite works for the whole world, whoever sent it.

const (
	rocketFuel = 20      // of gasoline
	countTicks = 10 * 20 // from the button to the fire
	padBurns   = 120.0   // stay away from it
	padHurts   = 45
	satDays    = 40
	cloudTicks = 5 * HourTicks

	forecastSpells = 4 // how far a satellite sees
)

// Pad is saved as JSON.
type Pad struct {
	Owner     string
	Rocket    bool
	Satellite bool
	Fuel      int

	// While counting down: when it leaves and what for.
	At    uint64 `json:"-"`
	Cargo int    `json:"-"`
}

// Satellite is saved as JSON, by its kind: PadSky, PadMap or PadTalk.
type Satellite struct {
	By    string
	Until int // last day it works
}

var satelliteNames = map[int]string{proto.PadSky: "satélite do tempo", proto.PadMap: "satélite de mapas", proto.PadTalk: "satélite de comunicação"}

var satelliteNews = map[int]string{
	proto.PadSky:  "Quem tem rádio, computador ou celular vai saber do tempo com antecedência.",
	proto.PadMap:  "Pela internet, qualquer pessoa pode baixar o mapa inteiro. No celular aparece onde cada um está.",
	proto.PadTalk: "Celulares e computadores têm sinal em qualquer lugar do mundo.",
}

// satellite reports whether one of a kind is at work.
func (w *World) satellite(kind int) bool {
	s := w.satellites[uint8(kind)]
	return s != nil && s.Until >= w.Day()
}

func (w *World) orbits() []proto.Orbit {
	out := []proto.Orbit{}
	for _, k := range [...]int{proto.PadSky, proto.PadMap, proto.PadTalk} {
		if w.satellite(k) {
			s := w.satellites[uint8(k)]
			out = append(out, proto.Orbit{Kind: uint8(k), By: s.By, Days: s.Until - w.Day() + 1})
		}
	}
	return out
}

// tickSatellites tells of the ones that came down. Runs at dawn.
func (w *World) tickSatellites() {
	for k, s := range w.satellites {
		if s.Until < w.Day() {
			delete(w.satellites, k)
			w.save("satellite", spotKey(int(k), 0), nil)
			w.broadcastSys(fmt.Sprintf("O %s de %s parou de funcionar e virou uma estrela cadente. É hora de lançar outro.", satelliteNames[int(k)], s.By))
		}
	}
}

func (w *World) sendPad(p *Player, tx, ty int) {
	d := w.pads[[2]int{tx, ty}]
	if d == nil {
		return
	}
	if d.Owner != p.Name || p.Name == "" {
		w.sendSysMsg(p, "Esta plataforma é de "+d.Owner+".")
		return
	}
	if d.At != 0 { // the window closes: it is time to run
		w.sendSysMsg(p, "Contagem regressiva! Afaste-se da plataforma.")
	}
	w.send(p, proto.Pad{T: proto.TypePad, TX: tx, TY: ty, Rocket: d.Rocket, Satellite: d.Satellite, Fuel: d.Fuel, Needs: rocketFuel, Count: d.At != 0, Sky: w.orbits()})
}

// trySetPad does one step of getting a rocket ready, or launches it.
func (w *World) trySetPad(p *Player, tx, ty, step int) {
	d := w.pads[[2]int{tx, ty}]
	x, y := tileCenter(tx, ty)
	if d == nil || d.Owner != p.Name || p.Name == "" || d.At != 0 || !near(p.X, p.Y, x, y, MineRange+16) {
		return
	}
	switch step {
	case proto.PadRocket:
		if d.Rocket || p.Inventory[ItemRocket] == 0 {
			return
		}
		p.take(ItemRocket, 1)
		d.Rocket = true
		w.put(tx, ty, tilemap.TilePadRocket)
	case proto.PadSatellite:
		if d.Satellite || !d.Rocket || p.Inventory[ItemSatellite] == 0 {
			return
		}
		p.take(ItemSatellite, 1)
		d.Satellite = true
	case proto.PadFuel:
		n := min(rocketFuel-d.Fuel, p.Inventory[ItemGasoline])
		if n <= 0 || !d.Rocket {
			return
		}
		p.take(ItemGasoline, n)
		d.Fuel += n
	default:
		if !w.countDown(p, d, tx, ty, step) {
			return
		}
	}
	w.sendInventory(p)
	w.savePlayer(p)
	w.save("pad", spotKey(tx, ty), d)
	w.sendPad(p, tx, ty)
}

// countDown starts it, if everything is ready.
func (w *World) countDown(p *Player, d *Pad, tx, ty, cargo int) bool {
	up := cargo == proto.PadSky || cargo == proto.PadMap || cargo == proto.PadTalk
	switch {
	case !up && cargo != proto.PadRain && cargo != proto.PadClear, !d.Rocket, d.Fuel < rocketFuel, up && !d.Satellite:
		return false
	case !p.knows(KnowRocket):
		w.sendSysMsg(p, "Só quem estudou foguetes sabe lançar um.")
		return false
	case w.weather == Storm:
		w.sendSysMsg(p, "Com esta tempestade, nem pensar. Um raio acertaria o foguete.")
		return false
	}
	d.At, d.Cargo = w.clock+countTicks, cargo
	x, y := tileCenter(tx, ty)
	w.effect("countdown", x, y, 2*effectReach, countTicks*int(w.cfg.TickRate/time.Millisecond))
	return true
}

// tickPads launches what has finished counting.
func (w *World) tickPads(now time.Time) {
	for at, d := range w.pads {
		if d.At == 0 || w.clock < d.At {
			continue
		}
		cargo := d.Cargo
		d.At, d.Cargo, d.Rocket, d.Fuel = 0, 0, false, 0
		if cargo <= proto.PadTalk {
			d.Satellite = false
		}
		w.save("pad", spotKey(at[0], at[1]), d)
		w.put(at[0], at[1], tilemap.TilePad)
		x, y := tileCenter(at[0], at[1])
		w.effect("liftoff", x, y, 2*effectReach, 0)
		for _, p := range w.players {
			if near(p.X, p.Y, x, y, padBurns) && !w.flying(p) {
				w.applyMobHit(p, padHurts)
			}
			if p.Name == d.Owner {
				w.did(p, didLaunch, 1)
			}
		}
		for _, m := range w.mobs {
			if !mobTypes[m.Type].Bold && near(m.X, m.Y, x, y, 2*fireworkScares) {
				m.Spooked, m.SpookX, m.SpookY = now.Add(fireworkTime), x, y
			}
		}
		w.deliver(d.Owner, cargo)
	}
}

// deliver does what a rocket went up for.
func (w *World) deliver(by string, cargo int) {
	switch cargo {
	case proto.PadRain:
		k := Rain
		if w.SeasonNow() == Winter {
			k = Snowfall
		}
		w.broadcastSys(by + " lançou um foguete nas nuvens.")
		w.setWeather(k, cloudTicks)
	case proto.PadClear:
		w.broadcastSys(by + " lançou um foguete que espalhou as nuvens.")
		w.setWeather(Sunny, cloudTicks)
	default:
		s := w.satellites[uint8(cargo)]
		if s == nil {
			s = &Satellite{Until: w.Day() - 1}
			w.satellites[uint8(cargo)] = s
		}
		s.By, s.Until = by, max(s.Until, w.Day()-1)+satDays
		w.save("satellite", spotKey(cargo, 0), s)
		w.broadcastSys(fmt.Sprintf("%s pôs um %s em órbita! %s", by, satelliteNames[cargo], satelliteNews[cargo]))
	}
}

// clearPad gives back what was on a pad that was taken apart.
func (w *World) clearPad(p *Player, tx, ty int) {
	at := [2]int{tx, ty}
	if d := w.pads[at]; d != nil {
		x, y := tileCenter(tx, ty)
		if d.Rocket {
			w.dropStored(ItemRocket, 1, x, y)
		}
		if d.Satellite {
			w.dropStored(ItemSatellite, 1, x, y)
		}
		w.dropStored(ItemGasoline, d.Fuel, x, y)
	}
	delete(w.pads, at)
	w.save("pad", spotKey(tx, ty), nil)
}

// --- What the satellites do ---

// warnStorm tells whoever has a phone, an hour before.
func (w *World) warnStorm() {
	if w.warned || w.weatherUntil <= w.clock || w.weatherUntil-w.clock > HourTicks || !w.satellite(proto.PadSky) || w.foresee(1)[0].Kind != Storm {
		return
	}
	w.warned = true
	for _, p := range w.players {
		if p.phone() && w.signal(p.tile()) {
			w.sendSysMsg(p, "Alerta no celular: uma tempestade chega em menos de uma hora. Procure abrigo.")
		}
	}
}

// sawAll reports whether a player's map has nothing left to clear.
func (w *World) sawAll(p *Player) bool {
	n := w.tmap.WidthChunks * w.tmap.HeightChunks
	for i := range n {
		if i/8 >= len(p.Life.Seen) || p.Life.Seen[i/8]&(1<<(i%8)) == 0 {
			return false
		}
	}
	return true
}

// downloadMap clears the whole map, with the villages and lairs on it.
func (w *World) downloadMap(p *Player) {
	if !w.satellite(proto.PadMap) || w.sawAll(p) {
		return
	}
	w.startMap(p)
	for i := range w.tmap.WidthChunks * w.tmap.HeightChunks {
		p.Life.Seen[i/8] |= 1 << (i % 8)
	}
	for id := range w.places {
		if !slices.Contains(p.Life.Heard, id) {
			p.Life.Heard = append(p.Life.Heard, id)
		}
	}
	w.send(p, proto.Heard{T: proto.TypeHeard, Places: p.Life.Heard})
	w.send(p, proto.Seen{T: proto.TypeSeen, Seen: p.Life.Seen})
	w.sendSysMsg(p, "O mapa inteiro do mundo está com você. Aperte N para ver.")
	w.savePlayer(p)
}

// tickPhones tells whoever has a phone where everyone is. Runs every 2 s.
func (w *World) tickPhones() {
	if !w.satellite(proto.PadMap) {
		return
	}
	for _, p := range w.players {
		if !p.phone() || p.Away || !w.signal(p.tile()) {
			continue
		}
		msg := proto.GPS{T: proto.TypeGPS, People: []proto.GPSDot{}}
		for _, q := range w.players {
			if q != p && q.Life.Began && !q.Away && !w.under(q.Y) {
				msg.People = append(msg.People, proto.GPSDot{Name: who(q), X: q.X, Y: q.Y})
			}
		}
		w.send(p, msg)
	}
}
