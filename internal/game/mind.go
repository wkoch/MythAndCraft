package game

import (
	"math"
	"slices"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// What the age of intelligence brought: the hub that never lets things run
// out, sentinels, the garden on shelves, the assistant in the phone, the drone
// that takes people where they say, nanobots and the house that looks after
// itself. The androids are in android.go.

const levelSmart = 11

// --- Automation ---

const (
	hubReach   = 14 // tiles around a hub: chests, stations and robots
	hubTicks   = 40 // how often it makes something
	hubsEach   = 2
	ordersEach = 8
	orderMax   = 120
	hubDepth   = 8 // how many recipes deep it thinks
)

// How an order is going. Stable on the wire.
const (
	OrderDone    = 0
	OrderMaking  = 1
	OrderWaiting = 2 // for the androids to bring something
	OrderStuck   = 3 // nobody here can get what is missing, or make it
	OrderStation = 4 // a station is missing
	OrderFull    = 5 // no room for it in the hub
)

// Hub keeps some of each thing at hand. Saved as JSON.
type Hub struct {
	Owner  string
	Orders []Order
	Knows  []KnowID // what its owner knew when last seen

	needs map[ItemID]bool // what the androids should bring
}

// Order asks for N of an item, always.
type Order struct {
	Item ItemID
	N    int

	have  int
	state uint8
	lack  []ItemID // what is missing for it
	need  Station  // the station that is missing
}

func (w *World) hubsOf(name string) (n int) {
	for _, h := range w.hubs {
		if h.Owner == name {
			n++
		}
	}
	return
}

// hubStores lists the containers a hub takes things from, its own first.
func (w *World) hubStores(at [2]int, h *Hub) []ContainerKey {
	own := ContainerKey{at[0], at[1]}
	out := []ContainerKey{own}
	for key := range w.containers {
		if key != own && math.Hypot(float64(key.TX-at[0]), float64(key.TY-at[1])) <= hubReach && w.belongs(key, h.Owner) {
			out = append(out, key)
		}
	}
	slices.SortFunc(out[1:], func(a, b ContainerKey) int { return (a.TY-b.TY)*100000 + a.TX - b.TX })
	return out
}

// belongs reports whether what is in a container is someone's to use up: not
// what is for sale in a stall, nor chests in the wild, which are everyone's.
func (w *World) belongs(key ContainerKey, name string) bool {
	at := [2]int{key.TX, key.TY}
	if w.stalls[at] != nil {
		return false
	}
	if f := w.factories[at]; f != nil {
		return f.Owner == name
	}
	if r := w.robots[at]; r != nil {
		return r.Owner == name
	}
	if h := w.hubs[at]; h != nil {
		return h.Owner == name
	}
	if g := w.growers[at]; g != nil {
		return g.Owner == name
	}
	z := w.zoneAt(key.TX, key.TY)
	return z != nil && z.Type == ZoneHome && z.Owner == name
}

// inStore is how many of an item can be taken from a container. A factory only
// gives what it makes: the rest is its material.
func (w *World) inStore(key ContainerKey, item ItemID) int {
	if f := w.factories[[2]int{key.TX, key.TY}]; f != nil && w.tmap.GetTile(key.TX, key.TY) != tilemap.TileDerrick {
		if r := findRecipe(f.Make); r == nil || r.Out.Item != item {
			return 0
		}
	}
	return w.containers[key].Inventory[item]
}

// hubThinks is a hub working out one order: what there is and what is missing.
type hubThinks struct {
	w      *World
	h      *Hub
	stores []ContainerKey
	near   func(Station) bool
	lack   []ItemID
	need   Station
	dry    bool // only thinking: it has made something already this time
	full   bool
}

func (t *hubThinks) total(item ItemID) (n int) {
	for _, key := range t.stores {
		n += t.w.inStore(key, item)
	}
	return
}

// make makes a recipe for an item once, or one of those that lead to it.
// Reports whether it made anything; if not, lack and need say why.
func (t *hubThinks) make(item ItemID, depth int, path []ItemID) (*Recipe, bool) {
	raw := true
	for i := range recipes {
		r := &recipes[i]
		if r.Out.Item != item || !slices.Contains(t.h.Knows, r.Know) || slices.Contains(path, item) || depth > hubDepth {
			continue
		}
		raw = false
		if !t.near(r.At) {
			t.need = r.At
			continue
		}
		t.need = ByHand
		ready := true
		for _, in := range r.In {
			if t.total(in.Item) >= in.Count {
				continue
			}
			ready = false
			if done, ok := t.make(in.Item, depth+1, append(path[:len(path):len(path)], item)); ok {
				return done, true
			}
		}
		if ready {
			return r, t.craft(r)
		}
		return nil, false // the first way it knows is the one it follows
	}
	if raw && !slices.Contains(t.lack, item) {
		t.lack = append(t.lack, item)
	}
	return nil, false
}

// craft turns what is in the stores into something, which goes to the hub.
func (t *hubThinks) craft(r *Recipe) bool {
	own := t.w.containers[t.stores[0]]
	if inventoryTotal(own.Inventory)+r.Out.Count > BigCap {
		t.full = true
		return false
	}
	if t.dry {
		return true
	}
	for _, in := range r.In {
		left := in.Count
		for _, key := range t.stores {
			n := min(left, t.w.inStore(key, in.Item))
			if n <= 0 {
				continue
			}
			c := t.w.containers[key]
			if c.Inventory[in.Item] -= n; c.Inventory[in.Item] <= 0 {
				delete(c.Inventory, in.Item)
			}
			left -= n
			t.w.recordContainer(key)
		}
	}
	own.Inventory[r.Out.Item] += r.Out.Count
	t.w.recordContainer(t.stores[0])
	return true
}

// hubNear returns what says whether a station is within a hub's reach. Fires
// have to be lit and machines on.
func (w *World) hubNear(at [2]int) func(Station) bool {
	found := map[tilemap.Tile]bool{}
	for ty := at[1] - hubReach; ty <= at[1]+hubReach; ty++ {
		for tx := at[0] - hubReach; tx <= at[0]+hubReach; tx++ {
			if math.Hypot(float64(tx-at[0]), float64(ty-at[1])) <= hubReach {
				found[w.tmap.GetTile(tx, ty)] = true
			}
		}
	}
	return func(s Station) bool {
		for _, t := range stationTiles[s] {
			if found[t] {
				return true
			}
		}
		return s == ByHand
	}
}

// tickHubs lets every hub check its orders and make one thing. Runs every
// hubTicks.
func (w *World) tickHubs() {
	for at, h := range w.hubs {
		if p := w.byName(h.Owner); p != nil && len(p.Life.Known) != len(h.Knows) {
			h.Knows = slices.Clone(p.Life.Known)
			w.save("hub", spotKey(at[0], at[1]), h)
		}
		if w.tmap.GetTile(at[0], at[1]) != tilemap.TileHubOn || w.containers[ContainerKey{at[0], at[1]}] == nil {
			h.needs = nil
			continue
		}
		w.hubWorks(at, h)
	}
}

func (w *World) hubWorks(at [2]int, h *Hub) {
	t := &hubThinks{w: w, h: h, stores: w.hubStores(at, h), near: w.hubNear(at)}
	h.needs = map[ItemID]bool{}
	helped := false // by androids
	for rat, r := range w.robots {
		helped = helped || r.Smart && r.Owner == h.Owner && r.Job == JobDecide && nearHub(rat, at)
	}
	for i := range h.Orders {
		o := &h.Orders[i]
		o.have, o.lack, o.need = t.total(o.Item), nil, ByHand
		if o.have >= o.N {
			o.state = OrderDone
			continue
		}
		t.lack, t.need, t.full = nil, ByHand, false
		if r, ok := t.make(o.Item, 0, nil); ok {
			o.state = OrderMaking
			if t.dry {
				continue // its turn will come
			}
			t.dry = true
			o.have = t.total(o.Item)
			if p := w.byName(h.Owner); p != nil {
				w.did(p, made(r.Out.Item), r.Out.Count)
			}
			continue
		}
		o.lack, o.need, o.state = t.lack, t.need, OrderStuck
		switch {
		case t.full:
			o.state = OrderFull
		case o.need != ByHand:
			o.state = OrderStation
		}
		for _, item := range o.lack {
			if canFetch(item) {
				h.needs[item] = true
				if helped && o.state == OrderStuck {
					o.state = OrderWaiting
				}
			}
		}
	}
	w.showHub(at, h)
}

// nearHub reports whether an android's base is close enough to serve a hub.
func nearHub(base, hub [2]int) bool {
	return math.Hypot(float64(base[0]-hub[0]), float64(base[1]-hub[1])) <= hubReach
}

// hubWants adds what the hubs of an owner around a base are waiting for.
func (w *World) hubWants(at [2]int, owner string, wants map[ItemID]bool) {
	for hat, h := range w.hubs {
		if h.Owner == owner && nearHub(at, hat) {
			for item := range h.needs {
				wants[item] = true
			}
		}
	}
}

func (w *World) hubMsg(at [2]int, h *Hub, update bool) proto.Hub {
	msg := proto.Hub{T: proto.TypeHub, TX: at[0], TY: at[1], On: w.tmap.GetTile(at[0], at[1]) == tilemap.TileHubOn, Max: ordersEach, Most: orderMax,
		Orders: []proto.HubOrder{}, Can: fetchables, Update: update}
	for _, o := range h.Orders {
		line := proto.HubOrder{Item: uint16(o.Item), N: o.N, Have: o.have, State: o.state, Need: uint8(o.need)}
		for _, item := range o.lack {
			line.Lack = append(line.Lack, uint16(item))
		}
		msg.Orders = append(msg.Orders, line)
	}
	return msg
}

func (w *World) sendHub(p *Player, tx, ty int) {
	h := w.hubs[[2]int{tx, ty}]
	if h == nil {
		return
	}
	if h.Owner != p.Name || p.Name == "" {
		w.sendSysMsg(p, "Esta central é de "+h.Owner+".")
		return
	}
	w.send(p, w.hubMsg([2]int{tx, ty}, h, false))
	w.sendChestState(p, tx, ty)
}

// showHub updates the window of an owner who is standing by it.
func (w *World) showHub(at [2]int, h *Hub) {
	x, y := tileCenter(at[0], at[1])
	if p := w.byName(h.Owner); p != nil && !p.Away && near(p.X, p.Y, x, y, MineRange+24) {
		w.send(p, w.hubMsg(at, h, true))
		w.sendChestStateAs(p, at[0], at[1], true)
	}
}

// trySetHub changes one order: N of Item from now on, or none.
func (w *World) trySetHub(p *Player, a proto.Ask) {
	at := [2]int{a.TX, a.TY}
	h := w.hubs[at]
	x, y := tileCenter(a.TX, a.TY)
	item := ItemID(a.Item)
	if h == nil || h.Owner != p.Name || p.Name == "" || !near(p.X, p.Y, x, y, MineRange+16) {
		return
	}
	i := slices.IndexFunc(h.Orders, func(o Order) bool { return o.Item == item })
	n := max(0, min(a.N, orderMax))
	switch {
	case i >= 0 && n == 0:
		h.Orders = slices.Delete(h.Orders, i, i+1)
	case i >= 0:
		h.Orders[i].N = n
	case n == 0 || !p.canOrder(item):
		return
	case len(h.Orders) >= ordersEach:
		w.sendSysMsg(p, "A central cuida de oito coisas de cada vez. Tire uma antes.")
		return
	default:
		h.Orders = append(h.Orders, Order{Item: item, N: n, state: OrderWaiting})
	}
	h.Knows = slices.Clone(p.Life.Known)
	w.save("hub", spotKey(a.TX, a.TY), h)
	w.sendHub(p, a.TX, a.TY)
}

// canOrder reports whether something can be asked of a hub: what androids can
// bring, and what its owner knows how to make.
func (p *Player) canOrder(item ItemID) bool {
	if canFetch(item) {
		return true
	}
	for i := range recipes {
		if recipes[i].Out.Item == item && p.knows(recipes[i].Know) {
			return true
		}
	}
	return false
}

// --- Sentinels ---

const (
	sentinelRange  = 290.0
	sentinelHits   = 900 * ms
	sentinelDamage = 60
	sentinelStuns  = 500 * ms
)

// tickSentinels strikes the closest beast around each tower. It doesn't mind
// people or tame animals, and leaves the dragons to people.
func (w *World) tickSentinels(now time.Time) {
	for at, t := range w.posts {
		if t != tilemap.TileSentinel || w.tmap.GetTile(at[0], at[1]) != tilemap.TileSentinelOn || now.Before(w.sentinels[at]) {
			continue
		}
		x, y := tileCenter(at[0], at[1])
		var m *Mob
		best := sentinelRange
		for _, o := range w.mobs {
			if d := dist(x, y, o.X, o.Y); d < best && mobTypes[o.Type].Mood == Hunter && huntable(o.Type) {
				best, m = d, o
			}
		}
		if m != nil {
			w.sentinels[at] = now.Add(sentinelHits)
			owner := ""
			if z := w.zoneAt(at[0], at[1]); z != nil {
				owner = z.Owner
			}
			if o := w.byName(owner); o != nil && o.shines() {
				continue
			}
			w.zap(x, y-46, owner, m, sentinelDamage, sentinelStuns, now)
		}
	}
}

// --- The smart rifle ---

const (
	seekTurns = 11.0  // radians per second
	seekSees  = 170.0 // from where it was aimed at
	seekAgain = 240.0 // from the bullet, when its target is gone
)

// seekFrom picks the creature closest to a point that a smart bullet would go
// after, the beasts first.
func (w *World) seekFrom(x, y, reach float64) uint32 {
	best, id := reach, uint32(0)
	for _, m := range w.mobs {
		d := dist(x, y, m.X, m.Y)
		if mobTypes[m.Type].Mood != Hunter {
			d = d*2 + 20
		}
		if d < best {
			best, id = d, m.ID
		}
	}
	return id
}

// seek turns a smart bullet towards its target.
func (w *World) seek(pr *Projectile, dt float64) {
	m := w.mobs[pr.Target]
	if m == nil {
		if pr.Target = w.seekFrom(pr.X, pr.Y, seekAgain); pr.Target == 0 {
			return
		}
		m = w.mobs[pr.Target]
	}
	v, a := math.Hypot(pr.VX, pr.VY), math.Atan2(pr.VY, pr.VX)
	turn := math.Remainder(math.Atan2(m.Y-pr.Y, m.X-pr.X)-a, 2*math.Pi)
	a += max(-seekTurns*dt, min(seekTurns*dt, turn))
	pr.VX, pr.VY = math.Cos(a)*v, math.Sin(a)*v
}

// --- The garden on shelves ---

const (
	growerTimes = 4 // plants of one kind on its shelves
	growerFast  = 2 // how much quicker they grow under its lamps
)

// Grower grows one kind of plant in any season. Saved as JSON.
type Grower struct {
	Owner string
	Has   bool // something is planted
	Kind  CropKind
	Left  int // ticks to the next harvest
}

// growerBatch is how many ticks a harvest takes.
func (w *World) growerBatch(k CropKind) int {
	t := &cropTypes[k]
	d := t.Grow
	if t.Again > 0 {
		d = t.Again
	}
	return int(d/w.cfg.TickRate) / growerFast
}

// tickGrowers runs every factoryTicks.
func (w *World) tickGrowers() {
	for at, g := range w.growers {
		key := ContainerKey{at[0], at[1]}
		c := w.containers[key]
		if !g.Has || c == nil || w.tmap.GetTile(at[0], at[1]) != tilemap.TileGrowerOn {
			continue
		}
		t := &cropTypes[g.Kind]
		if inventoryTotal(c.Inventory)+t.Yield*growerTimes > ChestCap {
			continue
		}
		if g.Left -= factoryTicks; g.Left > 0 {
			if w.tickCount%1200 == 0 {
				w.save("grower", spotKey(at[0], at[1]), g)
			}
			continue
		}
		g.Left = w.growerBatch(g.Kind)
		c.Inventory[t.Item] += t.Yield * growerTimes
		w.recordContainer(key)
		w.save("grower", spotKey(at[0], at[1]), g)
		if p := w.byName(g.Owner); p != nil {
			w.did(p, got(t.Item), t.Yield*growerTimes)
			w.did(p, didHarvest, growerTimes)
			if x, y := tileCenter(at[0], at[1]); !p.Away && near(p.X, p.Y, x, y, MineRange+24) {
				w.send(p, w.growerMsg(at, g, true))
				w.sendChestStateAs(p, at[0], at[1], true)
			}
		}
	}
}

func (w *World) growerMsg(at [2]int, g *Grower, update bool) proto.Grower {
	msg := proto.Grower{T: proto.TypeGrower, TX: at[0], TY: at[1], On: w.tmap.GetTile(at[0], at[1]) == tilemap.TileGrowerOn, Update: update, Times: growerTimes}
	for k := range cropTypes {
		msg.Secs = append(msg.Secs, w.growerBatch(CropKind(k))/20)
	}
	if g.Has {
		msg.Kind, msg.Left = int(g.Kind)+1, g.Left/20
	}
	return msg
}

func (w *World) sendGrower(p *Player, tx, ty int) {
	at := [2]int{tx, ty}
	g := w.growers[at]
	if g == nil {
		return
	}
	if g.Owner != p.Name || p.Name == "" {
		w.sendSysMsg(p, "Esta horta é de "+g.Owner+".")
		return
	}
	w.send(p, w.growerMsg(at, g, false))
	w.sendChestState(p, tx, ty)
}

// trySetGrower plants a kind on the shelves, for one of its seeds.
func (w *World) trySetGrower(p *Player, tx, ty, kind int) {
	g := w.growers[[2]int{tx, ty}]
	x, y := tileCenter(tx, ty)
	if g == nil || g.Owner != p.Name || p.Name == "" || !near(p.X, p.Y, x, y, MineRange+16) || kind < 0 || kind >= len(cropTypes) || g.Has && int(g.Kind) == kind {
		return
	}
	t := &cropTypes[kind]
	if p.Inventory[t.Seed] == 0 {
		w.sendSysMsg(p, "Para plantar aqui é preciso ter uma semente na bolsa: "+t.Name+".")
		return
	}
	p.take(t.Seed, 1)
	w.sendInventory(p)
	g.Has, g.Kind, g.Left = true, CropKind(kind), w.growerBatch(CropKind(kind))
	w.save("grower", spotKey(tx, ty), g)
	w.sendGrower(p, tx, ty)
}

// --- The drone ---

const (
	droneUses  = 0.4 // of the battery, for the same way in the electric car
	droneLands = 7   // tiles around where it was told to go
)

// flyTo makes a player's drone take them to a tile by itself, from the ground
// or already in the air.
func (w *World) flyTo(p *Player, tx, ty int) {
	x, y := tileCenter(tx, ty)
	far := dist(p.X, p.Y, x, y) / tilemap.TileSize
	switch {
	case p.Inventory[ItemAirTaxi] == 0 || p.Sleep != Awake || p.Fishing != nil:
		return
	case !w.tmap.InBounds(tx, ty) || w.tmap.Under(ty):
		return
	case p.Vehicle != VehicleDrone && p.aboard():
		w.sendSysMsg(p, "Desembarque antes de chamar o drone.")
		return
	case far*droneUses > p.Life.Charge:
		w.sendSysMsg(p, "A bateria do drone não chega até lá. Ela recarrega perto de um gerador ou de um painel solar.")
		return
	}
	if p.Vehicle != VehicleDrone && !w.boardDrone(p) {
		return
	}
	p.FlyTo = &[2]float64{x, y}
}

// boardDrone takes off, if this is a place for it.
func (w *World) boardDrone(p *Player) bool {
	switch {
	case w.offMap(p.Y):
		w.sendSysMsg(p, w.onFoot(p))
	case w.indoors(p.X, p.Y):
		w.sendSysMsg(p, "O drone não passa pelo teto. Saia primeiro.")
	case p.Life.Charge <= 0:
		w.sendSysMsg(p, "A bateria do drone está vazia. Ela recarrega sozinha perto de um gerador ou de um painel solar.")
	case w.weather == Storm:
		w.sendSysMsg(p, "Com esta tempestade, o drone se recusa a sair do chão. Ele tem juízo.")
	default:
		p.Vehicle, p.FlyTo, p.PlayUntil, p.Sailed = VehicleDrone, nil, 0, 0
		w.effect("hum", p.X, p.Y, effectReach, 0)
		return true
	}
	return false
}

// autopilot moves a drone that was told where to go. Reports whether it did:
// holding a direction gives the controls back.
func (w *World) autopilot(p *Player, dt float64) bool {
	if p.FlyTo == nil {
		return false
	}
	if in := p.Input; in.Up || in.Down || in.Left || in.Right {
		p.FlyTo = nil
		w.sendSysMsg(p, "Você assumiu o comando do drone.")
		return false
	}
	x, y := p.FlyTo[0], p.FlyTo[1]
	d, step := dist(p.X, p.Y, x, y), w.speedOf(p)*dt
	// it slows down to arrive
	step = min(step, max(3, d*0.12), d)
	if d > 0 {
		p.X += (x - p.X) / d * step
		p.Y += (y - p.Y) / d * step
	}
	w.travel(p, step)
	if d-step > 1 {
		return true
	}
	p.FlyTo = nil
	if lx, ly, ok := w.spotFor(p, w.landable, droneLands); ok {
		p.X, p.Y, p.Vehicle = lx, ly, VehicleNone
		w.sendSysMsg(p, "Chegamos. Cuidado com o degrau.")
	} else {
		w.sendSysMsg(p, "Chegamos, mas aqui não há onde pousar. Leve o drone até um lugar aberto.")
	}
	return true
}

// --- The assistant ---

const (
	findChunks = 9 // how far around it looks, in chunks
	findMost   = 6
)

// assisted reports whether a player has an assistant to ask right now.
func (w *World) assisted(p *Player) bool { return p.knows(KnowAssistant) && w.online(p) }

// understands is how much of the tongue of a side reaches a player: what they
// know, or everything when the assistant is translating.
func (p *Player) understands(s tilemap.Side) float64 {
	if p.translated {
		return fluent
	}
	return p.speaks(s)
}

// find tells where to get an item: in the player's own things, from someone, or
// in the land they have already seen.
func (w *World) find(p *Player, item ItemID) {
	if !w.assisted(p) {
		w.sendSysMsg(p, "O assistente precisa de sinal.")
		return
	}
	msg := proto.Find{T: proto.TypeFind, Item: uint16(item), Spots: []proto.FindSpot{}}
	add := func(kind uint8, x, y float64, n int, who string) {
		msg.Spots = append(msg.Spots, proto.FindSpot{Kind: kind, X: x, Y: y, N: n, Who: who})
	}
	for key, c := range w.containers {
		if n := c.Inventory[item]; n > 0 && w.belongs(key, p.Name) {
			x, y := tileCenter(key.TX, key.TY)
			add(proto.FindOwn, x, y, n, "")
		}
	}
	for at, s := range w.stalls {
		c := w.containers[ContainerKey{at[0], at[1]}]
		for _, o := range s.Offers {
			if o.Give.Item == item && c != nil && c.Inventory[item] >= o.Give.Count && s.Owner != p.Name {
				x, y := tileCenter(at[0], at[1])
				add(proto.FindStall, x, y, o.Give.Count, s.Owner)
				break
			}
		}
	}
	for _, n := range w.npcs {
		if !n.Here || !w.sawAt(p, n.X, n.Y) {
			continue
		}
		for _, s := range swaps[n.Role] {
			if s.Give.Item == item && w.clans[n.Side].era >= s.Since {
				add(proto.FindPerson, n.X, n.Y, s.Give.Count, n.name())
				break
			}
		}
	}
	if x, y, ok := w.findWild(p, item); ok {
		add(proto.FindWild, x, y, 0, "")
	}
	for _, m := range w.mobs {
		for _, l := range mobLoot[m.Type] {
			if l.Item == item && near(p.X, p.Y, m.X, m.Y, 1600) {
				add(proto.FindBeast, m.X, m.Y, int(m.Type), "")
			}
		}
	}
	slices.SortFunc(msg.Spots, func(a, b proto.FindSpot) int {
		if a.Kind != b.Kind {
			return int(a.Kind) - int(b.Kind)
		}
		return int(dist(a.X, a.Y, p.X, p.Y) - dist(b.X, b.Y, p.X, p.Y))
	})
	// The closest of each kind tells more than ten of the same.
	kept, last, n := msg.Spots[:0], uint8(0), 0
	for _, s := range msg.Spots {
		if s.Kind != last {
			last, n = s.Kind, 0
		}
		if n++; n <= 2 && len(kept) < findMost {
			kept = append(kept, s)
		}
	}
	msg.Spots = kept
	w.send(p, msg)
}

// sawAt reports whether a player has been around a point.
func (w *World) sawAt(p *Player, x, y float64) bool {
	const chunkPx = tilemap.ChunkSize * tilemap.TileSize
	i := int(y)/chunkPx*w.tmap.WidthChunks + int(x)/chunkPx
	return i >= 0 && i/8 < len(p.Life.Seen) && p.Life.Seen[i/8]&(1<<(i%8)) != 0
}

// findWild looks for an item in the nature a player has seen, from close to
// far.
func (w *World) findWild(p *Player, item ItemID) (x, y float64, ok bool) {
	if w.offMap(p.Y) {
		return 0, 0, false
	}
	const chunkPx = tilemap.ChunkSize * tilemap.TileSize
	pcx, pcy := int(p.X)/chunkPx, int(p.Y)/chunkPx
	best := math.Inf(1)
	for r := 0; r <= findChunks && !ok; r++ {
		for cy := pcy - r; cy <= pcy+r; cy++ {
			for cx := pcx - r; cx <= pcx+r; cx++ {
				if max(abs(cx-pcx), abs(cy-pcy)) != r || !w.tmap.HasChunk(cx, cy) || !w.sawAt(p, float64(cx*chunkPx), float64(cy*chunkPx)) {
					continue
				}
				for ty := cy * tilemap.ChunkSize; ty < (cy+1)*tilemap.ChunkSize; ty++ {
					for tx := cx * tilemap.ChunkSize; tx < (cx+1)*tilemap.ChunkSize; tx++ {
						got, job, has := w.yields(tx, ty)
						if !has || got != item || job == JobField || w.zoneAt(tx, ty) != nil {
							continue
						}
						if gx, gy := tileCenter(tx, ty); dist(gx, gy, p.X, p.Y) < best {
							best, x, y, ok = dist(gx, gy, p.X, p.Y), gx, gy, true
						}
					}
				}
			}
		}
	}
	return
}

// --- Nanobots and the smart house ---

const (
	nanoTicks = 2 * DayLengthTicks
	nanoAgain = nanoTicks / 4 // with less than this left, another dose is worth it
	nanoGives = 3             // each second
	nanoStops = 25            // percent of each blow
	smartRest = 6             // each second, for whoever is inside
	smartTidy = 40            // ticks between looks at the ground
)

func (w *World) nano(p *Player) bool { return p.Life.Nano > w.clock }

// nanoHours is what Tick.Nano says.
func (w *World) nanoHours(p *Player) int {
	if !w.nano(p) {
		return 0
	}
	return 1 + int((p.Life.Nano-w.clock)/HourTicks)
}

// takeNanobots reports whether they were needed.
func (w *World) takeNanobots(p *Player) bool {
	if w.nano(p) && p.Life.Nano-w.clock > nanoAgain {
		w.sendSysMsg(p, "Os outros nanorrobôs ainda estão trabalhando.")
		return false
	}
	p.Life.Nano = w.clock + nanoTicks
	w.effect("heal", p.X, p.Y, effectReach, 0)
	w.sendSysMsg(p, "Milhões de ajudantes invisíveis se espalham pelo seu corpo. Por dois dias você se recupera sozinho e sente menos os golpes.")
	w.savePlayer(p)
	return true
}

// tickCare gives energy to whoever has nanobots or is in a smart house, and
// tells the assistants whether there is a signal. Runs once a second.
func (w *World) tickCare() {
	for _, p := range w.players {
		p.translated = p.phone() && w.assisted(p)
		if p.HP <= 0 || p.Away {
			continue
		}
		n := int16(0)
		if w.nano(p) {
			n += nanoGives
		}
		if h := w.smartHomeAt(p.X, p.Y); h != nil && h.contains(p.tile()) {
			n += smartRest
		}
		if n > 0 {
			p.HP = min(p.MaxHP(), p.HP+n)
		}
	}
}

// smartHomeAt returns the smart house on whose land a point is, or nil.
func (w *World) smartHomeAt(x, y float64) *Home {
	for _, h := range w.homes {
		if h.Level >= levelSmart && h.zone.contains(int(x)/tilemap.TileSize, int(y)/tilemap.TileSize) {
			return h
		}
	}
	return nil
}

// tickSmartHomes puts away what was left on the ground. Runs every smartTidy.
func (w *World) tickSmartHomes(now time.Time) {
	for _, h := range w.homes {
		c := w.chestOf(h)
		if h.Level < levelSmart || c == nil {
			continue
		}
		moved := false
		for id, g := range w.ground {
			if !h.zone.contains(int(g.X)/tilemap.TileSize, int(g.Y)/tilemap.TileSize) || !w.isLoose(g, h.Owner, now) {
				continue
			}
			cx, cy, _ := h.chest()
			n := min(g.Count, w.chestRoom(cx, cy, c, g.Item))
			if n <= 0 {
				continue
			}
			c.Inventory[g.Item] += n
			moved = true
			w.effect("tidy", g.X, g.Y, effectReach, 0)
			if g.Count -= n; g.Count == 0 {
				delete(w.ground, id)
			}
		}
		if cx, cy, _ := h.chest(); moved {
			w.recordContainer(ContainerKey{cx, cy})
		}
	}
}

// waterSmartHomes keeps wet everything planted on the land of smart houses.
func (w *World) waterSmartHomes() {
	for _, h := range w.homes {
		if h.Level < levelSmart {
			continue
		}
		for key, c := range w.crops {
			if !c.Wet && h.zone.contains(key.TX, key.TY) {
				c.Wet = true
				w.showCrop(key, c)
			}
		}
	}
}
