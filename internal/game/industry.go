package game

import (
	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// What the age of industry brought: factories, gas light, pumps, fertilizer,
// vaccines and the telegraph. The trains are in rails.go; the bicycle and the
// steamer, in vehicle.go.

const levelMansion = 8

// --- Factories ---

const (
	factoryTicks    = 20      // how often they are looked at
	factoryBatch    = 15 * 20 // ticks to make a recipe once
	batchesPerCoal  = 4
	factoryMultiply = 2 // it gives this many times what hands do
)

// Factory makes one recipe over and over from what is in the container of its
// tile, where the products go too. Saved as JSON.
type Factory struct {
	Owner string
	Make  uint8 // recipe ID, 0 for none
	Fuel  int   // batches left in the coal that is burning
	Left  int   // ticks until the next one is done
}

// factoryMakes lists the recipes a factory can take over: things of which
// people need many. Any of them can be made without the station.
var factoryMakes = map[uint8]bool{
	35: true, 46: true, 51: true, 73: true, 74: true, 80: true, 83: true, // planks, cloth, brick, sheets, ink, blocks, flour
	61: true, 65: true, 69: true, 92: true, 131: true, // metals
	111: true, 112: true, 113: true, 115: true, // sand, glass, powder, cartridges
	133: true, 137: true, 138: true, 140: true, // rails, cans, fertilizer
	151: true, 154: true, 158: true, // gasoline, asphalt, electric lights
	170: true, 171: true, 186: true, // chips, batteries, cores
}

// FactoryMakes reports whether a factory can make a recipe.
func FactoryMakes(id uint8) bool { return factoryMakes[id] }

// tickFactories runs every factoryTicks.
func (w *World) tickFactories() {
	for at, f := range w.factories {
		tx, ty := at[0], at[1]
		if w.tmap.GetTile(tx, ty) == tilemap.TileDerrick {
			w.tickWell(tx, ty, f)
			continue
		}
		c, r := w.containers[ContainerKey{tx, ty}], findRecipe(f.Make)
		// Electricity does without coal, and works twice as fast.
		power := w.powered(tx, ty)
		on := c != nil && r != nil && f.canWork(c, r, power)
		if want := factoryTile(on); w.tmap.GetTile(tx, ty) != want {
			w.put(tx, ty, want)
			f.Left = factoryBatch
			w.save("factory", spotKey(tx, ty), f)
			w.showFactory(tx, ty)
		}
		if !on {
			continue
		}
		f.Left -= factoryTicks
		if power {
			f.Left -= factoryTicks
		}
		if f.Left > 0 {
			continue
		}
		f.Left += factoryBatch
		f.work(c, r, power)
		w.recordContainer(ContainerKey{tx, ty})
		w.save("factory", spotKey(tx, ty), f)
		w.showFactory(tx, ty)
		for _, p := range w.players {
			if p.Name == f.Owner {
				w.did(p, made(r.Out.Item), r.Out.Count*factoryMultiply)
			}
		}
	}
}

func factoryTile(on bool) tilemap.Tile {
	if on {
		return tilemap.TileFactoryOn
	}
	return tilemap.TileFactory
}

// canWork reports whether there is fuel, material and room for one more batch.
func (f *Factory) canWork(c *Container, r *Recipe, power bool) bool {
	need := map[ItemID]int{}
	if f.Fuel <= 0 && !power {
		need[ItemCoal] = 1
	}
	used := need[ItemCoal]
	for _, in := range r.In {
		need[in.Item] += in.Count
		used += in.Count
	}
	for id, n := range need {
		if c.Inventory[id] < n {
			return false
		}
	}
	return inventoryTotal(c.Inventory)-used+r.Out.Count*factoryMultiply <= BigCap
}

// work makes the recipe once.
func (f *Factory) work(c *Container, r *Recipe, power bool) {
	use := func(id ItemID, n int) {
		if c.Inventory[id] -= n; c.Inventory[id] <= 0 {
			delete(c.Inventory, id)
		}
	}
	if !power {
		if f.Fuel <= 0 {
			use(ItemCoal, 1)
			f.Fuel = batchesPerCoal
		}
		f.Fuel--
	}
	for _, in := range r.In {
		use(in.Item, in.Count)
	}
	c.Inventory[r.Out.Item] += r.Out.Count * factoryMultiply
}

// sendFactory opens a factory for its owner.
func (w *World) sendFactory(p *Player, tx, ty int) {
	f := w.factories[[2]int{tx, ty}]
	if f == nil {
		return
	}
	mine := f.Owner == p.Name && p.Name != ""
	if !mine {
		if w.tmap.GetTile(tx, ty) == tilemap.TileDerrick {
			w.sendSysMsg(p, "Este poço é de "+f.Owner+".")
			return
		}
		w.sendSysMsg(p, "Esta fábrica é de "+f.Owner+".")
		return
	}
	w.send(p, w.factoryMsg(tx, ty, f, false))
	w.sendChestState(p, tx, ty)
}

func (w *World) factoryMsg(tx, ty int, f *Factory, update bool) proto.Factory {
	t := w.tmap.GetTile(tx, ty)
	if t == tilemap.TileDerrick {
		return wellMsg(tx, ty, update)
	}
	msg := proto.Factory{T: proto.TypeFactory, TX: tx, TY: ty, Make: f.Make, Fuel: f.Fuel, On: t == tilemap.TileFactoryOn, Power: w.powered(tx, ty),
		Batch: factoryBatch / 20, Times: factoryMultiply, Update: update}
	if msg.Power {
		msg.Batch = (msg.Batch + 1) / 2
	}
	return msg
}

// showFactory updates the window of an owner who is standing by it. Clients
// that don't have it open ignore this.
func (w *World) showFactory(tx, ty int) {
	f := w.factories[[2]int{tx, ty}]
	x, y := tileCenter(tx, ty)
	for _, p := range w.players {
		if p.Name == f.Owner && !p.Away && near(p.X, p.Y, x, y, MineRange+24) {
			w.send(p, w.factoryMsg(tx, ty, f, true))
			w.sendChestStateAs(p, tx, ty, true)
		}
	}
}

// trySetFactory changes what a factory makes.
func (w *World) trySetFactory(p *Player, tx, ty, id int) {
	f := w.factories[[2]int{tx, ty}]
	if x, y := tileCenter(tx, ty); f == nil || f.Owner != p.Name || p.Name == "" || !near(p.X, p.Y, x, y, MineRange+16) || id < 0 || id > 255 {
		return
	}
	if r := findRecipe(uint8(id)); id != 0 && (r == nil || !factoryMakes[r.ID] || !p.knows(r.Know)) {
		return
	}
	f.Make, f.Left = uint8(id), factoryBatch
	w.save("factory", spotKey(tx, ty), f)
	w.sendFactory(p, tx, ty)
}

// --- Gas light and pumps ---

const pumpReach = 5 // tiles each way

func (w *World) byGasLamp(x, y float64) bool {
	for at, t := range w.posts {
		if t == tilemap.TileGasLamp {
			if lx, ly := tileCenter(at[0], at[1]); near(x, y, lx, ly, FireRadius) {
				return true
			}
		}
	}
	return false
}

// pumpWater keeps wet what is planted around the pumps.
func (w *World) pumpWater() {
	for at, t := range w.posts {
		if t != tilemap.TilePump {
			continue
		}
		for ty := at[1] - pumpReach; ty <= at[1]+pumpReach; ty++ {
			for tx := at[0] - pumpReach; tx <= at[0]+pumpReach; tx++ {
				key := CropKey{TX: tx, TY: ty}
				if c := w.crops[key]; c != nil && !c.Wet {
					c.Wet = true
					w.showCrop(key, c)
				}
			}
		}
	}
}

// --- Fertilizer ---

const feedPart = 4 // each handful is worth this part of the plant's growth

// tryFertilize makes a wet plant grow at once by a quarter.
func (w *World) tryFertilize(p *Player, tx, ty int) {
	key := CropKey{TX: tx, TY: ty}
	c := w.crops[key]
	switch {
	case c == nil:
	case c.ripe():
		w.sendSysMsg(p, "Esta já pode ser colhida.")
	case !w.inSeason(c.kind(), tx, ty):
		w.sendSysMsg(p, c.kind().Name+" só cresce "+c.kind().seasonsText()+".")
	case !c.Wet:
		w.sendSysMsg(p, "Regue antes: na terra seca o adubo se perde.")
	default:
		c.Grown = min(c.kind().Grow, c.Grown+c.kind().Grow/feedPart)
		w.showCrop(key, c)
		if w.persister != nil {
			w.persister.RecordCrop(tx, ty, *c, false)
		}
		p.take(ItemFertilizer, 1)
		w.sendInventory(p)
		w.drain(p, EnergyFarm)
		x, y := tileCenter(tx, ty)
		w.effect("feed", x, y, effectReach, 0)
	}
}

// --- Vaccines ---

const (
	vaccineDays  = 7
	vaccineGives = 40
)

// vaccinate gives a dose to everyone around who needs one, while there are
// doses. Reports whether any was used.
func (w *World) vaccinate(p *Player) bool {
	if !p.knows(KnowVaccine) {
		w.sendSysMsg(p, "Só quem estudou a vacina sabe aplicar.")
		return false
	}
	any := false
	last := w.Day() + vaccineDays - 1
	dose := func(q *Player) {
		if q.HP <= 0 || q.Away || q.Life.Vaccine >= last-1 || p.Inventory[ItemVaccine] == 0 || !near(p.X, p.Y, q.X, q.Y, doctorReach) {
			return
		}
		any = true
		p.take(ItemVaccine, 1)
		q.Life.Vaccine, q.vaccinated = last, true
		q.HP = min(q.MaxHP(), q.HP+vaccineGives)
		w.sendSysMsg(q, "Uma picadinha e pronto! Por sete dias a sua energia máxima fica maior.")
		w.savePlayer(q)
	}
	dose(p)
	for _, q := range w.players {
		if q != p {
			dose(q)
		}
	}
	if !any {
		w.sendSysMsg(p, "Todo mundo aqui já está protegido.")
		return false
	}
	w.effect("heal", p.X, p.Y, effectReach, 0)
	return true
}

func (w *World) tickVaccines() {
	for _, p := range w.players {
		if p.vaccinated && p.Life.Vaccine < w.Day() {
			p.vaccinated = false
			p.HP = min(p.HP, p.MaxHP())
			w.sendSysMsg(p, "O efeito da vacina passou.")
		}
	}
}

// --- The telegraph ---

func (w *World) byTelegraph(p *Player) bool {
	return w.nearTile(p, tilemap.TileTelegraph) || w.online(p)
}

// sendWire lists who can be reached: everyone who lives with a clan.
func (w *World) sendWire(p *Player, tx, ty int) {
	w.send(p, proto.Wire{T: proto.TypeWire, TX: tx, TY: ty, People: w.wirePeople()})
}

func (w *World) wirePeople() []proto.WirePerson {
	var out []proto.WirePerson
	for _, n := range w.npcs {
		if n.Here && n.Role.withClan() && n.Role != RoleKid {
			out = append(out, proto.WirePerson{NPC: n.ID, Name: n.name(), Role: roleSpecs[n.Role].Name, Side: uint8(n.Side)})
		}
	}
	return out
}
