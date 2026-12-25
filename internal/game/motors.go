package game

import (
	"fmt"
	"math"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// What the age of motors brought: oil wells, electricity, the radio, the
// tractor, power tools and antibiotics. The airplane is in plane.go; the car
// and the fuels, in vehicle.go.

const levelTower = 9

// --- Oil wells ---

const (
	wellBatch = 20 * 20 // ticks to bring up some oil
	wellCap   = 60
)

// onSeep reports whether there is oil under a tile, even if someone has just
// taken what was on the ground.
func (w *World) onSeep(tx, ty int) bool { return w.tmap.GeneratedAt(tx, ty) == tilemap.TileOilSeep }

// tickWell brings up oil. A well is a Factory that asks for nothing.
func (w *World) tickWell(tx, ty int, f *Factory) {
	c := w.containers[ContainerKey{tx, ty}]
	if c == nil || inventoryTotal(c.Inventory) >= wellCap {
		return
	}
	if f.Left -= factoryTicks; f.Left > 0 {
		return
	}
	f.Left = wellBatch
	c.Inventory[ItemOil]++
	w.recordContainer(ContainerKey{tx, ty})
	w.showFactory(tx, ty)
	for _, p := range w.players {
		if p.Name == f.Owner {
			w.did(p, got(ItemOil), 1)
		}
	}
}

// --- Electricity ---

const (
	powerReach   = 14 // tiles around a generator
	gasolineRuns = 6 * HourTicks
	generatorMax = 8 * gasolineRuns
	bulbRadius   = 300.0
)

// Generator is saved as JSON. Fuel is in clock ticks.
type Generator struct{ Fuel int }

// needsPower pairs what only works near a running generator with how it looks
// while it does.
var needsPower = map[tilemap.Tile]tilemap.Tile{
	tilemap.TileBulb:   tilemap.TileBulbOn,
	tilemap.TileFridge: tilemap.TileFridgeOn,
	tilemap.TileRadio:  tilemap.TileRadioOn,

	tilemap.TileComputer:  tilemap.TileComputerOn,
	tilemap.TileAntenna:   tilemap.TileAntennaOn,
	tilemap.TileMicrowave: tilemap.TileMicrowaveOn,

	tilemap.TileHub:      tilemap.TileHubOn,
	tilemap.TileSentinel: tilemap.TileSentinelOn,
	tilemap.TileGrower:   tilemap.TileGrowerOn,
	tilemap.TileKitchen:  tilemap.TileKitchenOn,

	tilemap.TileHealPod: tilemap.TileHealPodOn,
}

// powered reports whether a tile has electricity: from a running generator, a
// solar panel or a modern house.
func (w *World) powered(tx, ty int) bool {
	for at, g := range w.generators {
		if g.Fuel > 0 && math.Hypot(float64(at[0]-tx), float64(at[1]-ty)) <= powerReach {
			return true
		}
	}
	return w.sunPowered(tx, ty)
}

// tickPower burns the gasoline and turns things on and off. Runs every
// factoryTicks.
func (w *World) tickPower() {
	w.tickSolar()
	w.chargeCars()
	for at, g := range w.generators {
		if g.Fuel > 0 {
			g.Fuel = max(0, g.Fuel-factoryTicks)
			if g.Fuel == 0 || w.tickCount%1200 == 0 {
				w.save("generator", spotKey(at[0], at[1]), g)
			}
		}
		want := tilemap.TileGenerator
		if g.Fuel > 0 {
			want = tilemap.TileGeneratorOn
		}
		if w.tmap.GetTile(at[0], at[1]) != want {
			w.put(at[0], at[1], want)
		}
	}
	for at, t := range w.posts {
		off := t
		if t == tilemap.TileRadioOn { // left on by someone
			off = tilemap.TileRadio
		}
		on, ok := needsPower[off]
		if !ok {
			continue
		}
		want := off
		if (off != tilemap.TileRadio || t == tilemap.TileRadioOn) && w.powered(at[0], at[1]) {
			want = on
		}
		if w.tmap.GetTile(at[0], at[1]) != want {
			w.put(at[0], at[1], want)
		}
	}
}

// fillGenerator pours in as much gasoline as fits.
func (w *World) fillGenerator(p *Player, tx, ty int) {
	g := w.generators[[2]int{tx, ty}]
	if g == nil {
		return
	}
	n := min((generatorMax-g.Fuel)/gasolineRuns, p.Inventory[ItemGasoline])
	hours := func() string { return fmt.Sprintf("%d horas", (g.Fuel+HourTicks/2)/HourTicks) }
	switch {
	case n > 0:
		p.take(ItemGasoline, n)
		g.Fuel += n * gasolineRuns
		w.sendInventory(p)
		w.save("generator", spotKey(tx, ty), g)
		w.sendSysMsg(p, "O gerador tem gasolina para "+hours()+". Ele alcança quatorze passos em volta.")
		w.tickPower()
	case p.Inventory[ItemGasoline] > 0:
		w.sendSysMsg(p, "O tanque está quase cheio: ainda dura "+hours()+".")
	case g.Fuel > 0:
		w.sendSysMsg(p, "Funcionando. A gasolina ainda dura "+hours()+".")
	default:
		w.sendSysMsg(p, "Parado: falta gasolina.")
	}
}

// byBulb reports whether a point is in the light of an electric lamp.
func (w *World) byBulb(x, y float64) bool {
	for at, t := range w.posts {
		if t == tilemap.TileBulb && w.tmap.GetTile(at[0], at[1]) == tilemap.TileBulbOn {
			if lx, ly := tileCenter(at[0], at[1]); near(x, y, lx, ly, bulbRadius) {
				return true
			}
		}
	}
	return false
}

// --- The radio ---

// tryRadio turns a radio on or off.
func (w *World) tryRadio(p *Player, tx, ty int) {
	at := [2]int{tx, ty}
	if !w.powered(tx, ty) {
		w.sendSysMsg(p, "Sem energia. O rádio precisa de um gerador ligado a até quatorze passos.")
		return
	}
	if w.posts[at] == tilemap.TileRadioOn {
		w.posts[at] = tilemap.TileRadio
	} else {
		w.posts[at] = tilemap.TileRadioOn
		w.sendSysMsg(p, w.forecast())
	}
	w.save("post", spotKey(tx, ty), w.posts[at])
	w.tickPower()
}

var weatherSays = [weatherKinds]string{
	Sunny: "céu aberto", Cloudy: "céu nublado", Rain: "chuva", Storm: "tempestade", Snowfall: "neve", Fog: "neblina",
}

// forecast says how long this weather lasts and what comes next.
func (w *World) forecast() string {
	next := w.foresee(1)[0].Kind
	until := int(w.weatherUntil/HourTicks) % 24
	says := fmt.Sprintf("Rádio: %s até as %dh. Depois, %s.", weatherSays[w.weather], until, weatherSays[next])
	if w.satellite(proto.PadSky) {
		says += " E o satélite avisa: mais tarde, " + weatherSays[w.foresee(2)[1].Kind] + "."
	}
	return says
}

// tuneRadios tells the news of the weather to whoever is listening.
func (w *World) tuneRadios() {
	for _, p := range w.players {
		if !p.Away && w.byRadio(p) {
			w.sendSysMsg(p, w.forecast())
		}
	}
}

func (w *World) byRadio(p *Player) bool {
	for at, t := range w.posts {
		if t == tilemap.TileRadioOn && w.tmap.GetTile(at[0], at[1]) == t {
			if x, y := tileCenter(at[0], at[1]); near(p.X, p.Y, x, y, songReach) {
				return true
			}
		}
	}
	return false
}

// --- The tractor ---

// plow is what a tractor does to the plants it passes over, three rows at a
// time: picks what is ripe, sows bare soil with the seeds in the bag and waters.
func (w *World) plow(p *Player) {
	if p.Inventory[ItemGasoline] == 0 {
		return
	}
	px, py := p.tile()
	for ty := py - 1; ty <= py+1; ty++ {
		for tx := px - 1; tx <= px+1; tx++ {
			t := w.tmap.GetTile(tx, ty)
			if !t.IsCrop() && t != tilemap.TileSoil || !w.canEditTile(p, tx, ty) {
				continue
			}
			key := CropKey{TX: tx, TY: ty}
			if c := w.crops[key]; c != nil && c.ripe() {
				kind := c.Kind
				w.harvest(p, key, c)
				if w.crops[key] == nil && p.Inventory[cropTypes[kind].Seed] > 0 {
					w.tryPlant(p, tx, ty, cropTypes[kind].Seed, kind)
				}
			}
			if w.tmap.GetTile(tx, ty) == tilemap.TileSoil {
				if kind, ok := w.seedAtHand(p, tx, ty); ok {
					w.tryPlant(p, tx, ty, cropTypes[kind].Seed, kind)
				}
			}
			if c := w.crops[key]; c != nil && !c.Wet && !c.ripe() && w.inSeason(c.kind(), tx, ty) {
				c.Wet = true
				w.showCrop(key, c)
			}
		}
	}
}

// seedAtHand picks what to sow: the kind of which there are more seeds, among
// those that grow now.
func (w *World) seedAtHand(p *Player, tx, ty int) (CropKind, bool) {
	best, most := CropKind(0), 0
	for k := range cropTypes {
		t := &cropTypes[k]
		if n := p.Inventory[t.Seed]; n > most && w.inSeason(t, tx, ty) {
			best, most = CropKind(k), n
		}
	}
	return best, most > 0
}

// --- Power tools ---

// breakAround is what a power tool takes along: the wild things of the same
// kind of work that touch the one that broke.
func (w *World) breakAround(p *Player, tx, ty int, cat ToolCategory, power int16) {
	for y := ty - 1; y <= ty+1; y++ {
		for x := tx - 1; x <= tx+1; x++ {
			t := w.tmap.GetTile(x, y)
			if x == tx && y == ty || regrowDays(t) == 0 || !toolMatchesTile(cat, t) || tileNeeds[t].Power > power || w.zoneAt(x, y) != nil && !w.canEditTile(p, x, y) {
				continue
			}
			w.breakTile(p, x, y, t)
		}
	}
}

// --- Antibiotics ---

const antibioticHeals = 300

// takeAntibiotic heals and keeps watch: the next time the energy runs out, half
// of it comes back on the spot. Reports whether it was needed.
func (w *World) takeAntibiotic(p *Player) bool {
	if p.Life.Guard && p.HP >= p.MaxHP() {
		w.sendSysMsg(p, "O último comprimido ainda está fazendo efeito.")
		return false
	}
	p.HP = min(p.MaxHP(), p.HP+antibioticHeals)
	p.Life.Guard = true
	w.effect("heal", p.X, p.Y, effectReach, 0)
	w.sendSysMsg(p, "Na próxima vez que a sua energia acabar, metade dela volta na hora.")
	w.savePlayer(p)
	return true
}

const guardScares = 260.0

// guarded brings someone back who had taken an antibiotic, giving them a moment
// to get away.
func (w *World) guarded(p *Player) bool {
	if !p.Life.Guard {
		return false
	}
	p.Life.Guard = false
	p.HP = p.MaxHP() / 2
	p.Sleep = Awake
	now := time.Now()
	for _, m := range w.mobs {
		if !mobTypes[m.Type].Bold && near(m.X, m.Y, p.X, p.Y, guardScares) {
			m.Spooked, m.SpookX, m.SpookY = now.Add(4*time.Second), p.X, p.Y
		}
	}
	w.effect("heal", p.X, p.Y, effectReach, 0)
	w.sendSysMsg(p, "O antibiótico fez efeito: você se levantou com metade da energia!")
	w.savePlayer(p)
	return true
}

// wellMsg is sendFactory for a well.
func wellMsg(tx, ty int, update bool) proto.Factory {
	return proto.Factory{T: proto.TypeFactory, TX: tx, TY: ty, Well: true, On: true, Batch: wellBatch / 20, Times: 1, Update: update}
}
