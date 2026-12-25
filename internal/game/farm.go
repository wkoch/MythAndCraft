package game

import (
	"fmt"
	"math"
	"slices"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// The buildings of a farm. They come ready to be put on the land of one's home:
// a coop and a stable, where animals live and multiply; a granary; and a
// lodging, for the people who work there (hands.go).

// Kinds of farm buildings. Stable on the wire and in the save.
const (
	BarnCoop    = 1
	BarnStable  = 2
	BarnGranary = 3
	BarnLodging = 4
)

type barnSpec struct {
	Name  string // with its article
	W, H  int
	Item  ItemID
	Ghost tilemap.Tile
	Most  int // for each person

	Holds AnimalType // what lives there
	Room  int
	Meal  int // grains a day for each
}

var barnSpecs = [...]barnSpec{
	{},
	{Name: "o galinheiro", W: 3, H: 3, Item: ItemCoop, Ghost: 270, Most: 3, Holds: AnimalChicken, Room: 8, Meal: 1},
	{Name: "o estábulo", W: 5, H: 4, Item: ItemStable, Ghost: 271, Most: 3, Holds: AnimalCow, Room: 6, Meal: 2},
	{Name: "o celeiro", W: 3, H: 4, Item: ItemGranary, Ghost: 272, Most: 2},
	{Name: "o alojamento", W: 5, H: 4, Item: ItemLodging, Ghost: 273, Most: 3},
}

const broodDays = 3 // with a full belly, between births

// grains are what animals eat, the cheapest first.
var grains = []ItemID{ItemWheat, ItemCorn, ItemCarrot, ItemWheatSeed}

// Barn is saved as JSON.
type Barn struct {
	ID     int
	Owner  string
	Kind   uint8
	TX, TY int      // the door, in the middle of the bottom row
	Stock  []uint32 `json:",omitempty"` // the animals that live there
	Fed    int      `json:",omitempty"` // last day they ate
	Brood  int      `json:",omitempty"` // days since the last birth
	Crew   []*Hand  `json:",omitempty"`
}

func (b *Barn) spec() *barnSpec { return &barnSpecs[b.Kind] }

func (b *Barn) corner() (int, int) { return b.TX - b.spec().W/2, b.TY - b.spec().H + 1 }

func (b *Barn) contains(tx, ty int) bool {
	x, y := b.corner()
	return tx >= x && ty >= y && tx < x+b.spec().W && ty <= b.TY
}

func (b *Barn) key() ContainerKey { return ContainerKey{b.TX, b.TY} }

// front is where people and animals stand before going in.
func (b *Barn) front() (x, y float64) {
	x, y = tileCenter(b.TX, b.TY+1)
	return x, y - 4
}

func barnKit(item ItemID) uint8 {
	for k := range barnSpecs {
		if k > 0 && barnSpecs[k].Item == item {
			return uint8(k)
		}
	}
	return 0
}

func (w *World) barnAt(tx, ty int) *Barn {
	for _, b := range w.barns {
		if b.contains(tx, ty) {
			return b
		}
	}
	return nil
}

func (w *World) barnsOf(owner string, kind uint8) []*Barn {
	var out []*Barn
	for _, b := range w.barns {
		if b.Owner == owner && (kind == 0 || b.Kind == kind) {
			out = append(out, b)
		}
	}
	slices.SortFunc(out, func(a, b *Barn) int { return a.ID - b.ID })
	return out
}

func (w *World) saveBarn(b *Barn) { w.save("barn", spotKey(b.ID, 0), b) }

func (w *World) barnBuild(b *Barn) proto.Build {
	x, y := b.corner()
	return proto.Build{T: proto.TypeBuild, ID: b.ID, Kind: proto.BuildFarm, Level: int(b.Kind), Owner: b.Owner, TX: x, TY: y, W: b.spec().W, H: b.spec().H}
}

// --- Putting up and taking down ---

// barnFits says what is in the way of a building, or "".
func (w *World) barnFits(b *Barn) string {
	h := w.homeOf(b.Owner)
	if h == nil {
		return "Primeiro monte a sua casa. As construções da fazenda ficam no terreno dela."
	}
	x, y := b.corner()
	hx, hy := h.corner()
	for ty := y; ty <= b.TY+1; ty++ {
		for tx := x; tx < x+b.spec().W; tx++ {
			t := w.tmap.GetTile(tx, ty)
			switch {
			case !h.zone.contains(tx, ty):
				return "Precisa caber inteiro no terreno da sua casa. Uma casa maior tem mais terreno."
			case tx >= hx-1 && tx <= hx+h.spec().W && ty >= hy-1 && ty <= h.TY+2:
				return "Fica perto demais da casa. Deixe espaço para passar."
			case w.tmap.GroundAt(tx, ty).IsWater():
				return "Não dá para construir em cima da água."
			case t.IsCrop() || t == tilemap.TileSoil && ty <= b.TY || placed(t) || w.barnAt(tx, ty) != nil:
				return "Tem algo construído ou plantado neste espaço. É preciso tirar antes."
			}
		}
	}
	return ""
}

func (w *World) tryRaiseBarn(p *Player, tx, ty int, kind uint8) {
	s := &barnSpecs[kind]
	b := &Barn{ID: w.nextBarn + 1, Owner: p.Name, Kind: kind, TX: tx, TY: ty}
	if len(w.barnsOf(p.Name, kind)) >= s.Most {
		w.sendSysMsg(p, fmt.Sprintf("Você já tem %d. É o bastante para uma fazenda.", s.Most))
		return
	}
	if why := w.barnFits(b); why != "" {
		w.sendSysMsg(p, why)
		return
	}
	w.nextBarn++
	p.take(s.Item, 1)
	x, y := b.corner()
	for ty := y; ty <= b.TY; ty++ {
		for tx := x; tx < x+s.W; tx++ {
			delete(w.regrow, [2]int{tx, ty})
			w.save("grow", spotKey(tx, ty), nil)
			w.put(tx, ty, tilemap.TileBuilding)
		}
	}
	if w.tmap.GetTile(b.TX, b.TY+1).IsSolid() {
		w.put(b.TX, b.TY+1, w.tmap.GroundAt(b.TX, b.TY+1))
	}
	w.barns[b.ID] = b
	w.containers[b.key()] = newContainer(nil)
	w.recordContainer(b.key())
	fx, fy := b.front()
	w.makeWay(x, y, s.W, s.H, fx, fy)
	for _, a := range w.animals {
		if tx, ty := a.tileOf(); b.contains(tx, ty) {
			a.X, a.Y, a.OriginX, a.OriginY = fx, fy, fx, fy
		}
	}
	w.broadcastBuild(w.barnBuild(b))
	w.sendInventory(p)
	switch kind {
	case BarnLodging:
		w.sendSysMsg(p, "O alojamento está pronto. Abra para ver quem procura trabalho.")
	case BarnGranary:
		w.sendSysMsg(p, "O celeiro está pronto. Quem trabalhar na fazenda guarda tudo nele.")
	default:
		n := 0
		h := w.homeOf(p.Name)
		for _, a := range w.animals { // those that were loose move in
			if tx, ty := a.tileOf(); a.Owner == p.Name && a.barn == nil && h.zone.contains(tx, ty) && w.settle(b, a) {
				n++
			}
		}
		if n > 0 {
			w.sendSysMsg(p, fmt.Sprintf("Está pronto, e %d %s já foram morar lá.", n, [...]string{"", "das suas galinhas", "das suas vacas"}[kind]))
		} else {
			w.sendSysMsg(p, "Está pronto. Falta pôr os bichos.")
		}
	}
	w.saveBarn(b)
}

// tryRazeBarn takes a building down. The animals stay loose, whoever worked
// there goes home and what was inside is left on the ground.
func (w *World) tryRazeBarn(p *Player, b *Barn) {
	for _, id := range b.Stock {
		if a := w.animals[id]; a != nil {
			a.barn, a.in, a.fed = nil, false, false
		}
	}
	w.spillContainer(b.TX, b.TY)
	x, y := b.corner()
	for ty := y; ty <= b.TY; ty++ {
		for tx := x; tx < x+b.spec().W; tx++ {
			w.put(tx, ty, w.tmap.GroundAt(tx, ty))
		}
	}
	gone := w.barnBuild(b)
	gone.Gone = true
	delete(w.barns, b.ID)
	w.save("barn", spotKey(b.ID, 0), nil)
	w.broadcastBuild(gone)
	if _, over := w.grantItemsCapped(p, b.spec().Item, 1); over > 0 {
		w.dropStored(b.spec().Item, 1, p.X, p.Y)
	}
	w.sendInventory(p)
	w.sendSysMsg(p, "Desmontado. Dá para montar em outro lugar. O que estava dentro ficou no chão.")
	w.savePlayer(p)
}

// openBarns links buildings and animals after a restore.
func (w *World) openBarns() {
	for _, b := range w.barns {
		b.Stock = slices.DeleteFunc(b.Stock, func(id uint32) bool { return w.animals[id] == nil })
		for _, id := range b.Stock {
			w.house(b, w.animals[id])
		}
		if w.containers[b.key()] == nil {
			w.containers[b.key()] = newContainer(nil)
		}
		for _, d := range b.Crew {
			d.X, d.Y = b.front()
			w.nextHand = max(w.nextHand, d.ID)
		}
	}
}

// --- The animals ---

// house gives an animal its yard, in front of the building.
func (w *World) house(b *Barn, a *Animal) {
	a.barn = b
	x, y := b.front()
	a.OriginX, a.OriginY = x, y+52
	a.WanderUntil = time.Time{}
}

// settle makes an animal live in a building, if it is of the kind and there is
// room. The caller saves the building.
func (w *World) settle(b *Barn, a *Animal) bool {
	if a.Type != b.spec().Holds || len(b.Stock) >= b.spec().Room {
		return false
	}
	b.Stock = append(b.Stock, a.ID)
	w.house(b, a)
	return true
}

// tickHoused sends an animal in at night and in storms, and leaves what it
// gives in the nest. Reports whether it is inside.
func (w *World) tickHoused(a *Animal, dt float64, now time.Time) bool {
	b := a.barn
	if a.ready(now) {
		c, item := w.containers[b.key()], animalTypes[a.Type].Produce
		if c != nil && w.chestRoom(b.TX, b.TY, c, item) > 0 && c.Inventory[item] < 60 {
			c.Inventory[item]++
			a.LastProduceAt = now
			w.recordContainer(b.key())
			w.recordAnimal(a)
			if p := w.byName(b.Owner); p != nil {
				w.did(p, got(item), 1)
			}
		}
	}
	x, y := b.front()
	if !w.isNight() && w.weather != Storm {
		if a.in {
			a.in, a.X, a.Y, a.WanderUntil = false, x, y, time.Time{}
		}
		a.late = time.Time{}
		return false
	}
	if a.in {
		return true
	}
	if a.late.IsZero() {
		a.late = now.Add(time.Duration(8+mobRNG.Intn(12)) * time.Second)
	}
	if near(a.X, a.Y, x, y, 14) || now.After(a.late) {
		a.in, a.X, a.Y = true, x, y
		return true
	}
	a.WanderTX, a.WanderTY, a.WanderUntil = x, y, now.Add(time.Second)
	return false
}

func (w *World) recordAnimal(a *Animal) {
	if w.persister != nil {
		w.persister.RecordAnimal(a.ID, uint8(a.Type), a.X, a.Y, a.Owner, a.LastProduceAt, false)
	}
}

// eatIn takes a day's grain out of a container. All or nothing.
func eatIn(c *Container, n int) bool {
	have := 0
	for _, g := range grains {
		have += c.Inventory[g]
	}
	if n == 0 || have < n {
		return false
	}
	for _, g := range grains {
		k := min(n, c.Inventory[g])
		if n -= k; k > 0 {
			if c.Inventory[g] -= k; c.Inventory[g] == 0 {
				delete(c.Inventory, g)
			}
		}
	}
	return true
}

// tickBarns feeds the animals that live in buildings, once a day, as soon as
// there is grain for all. Those that ate give twice as much, and multiply. Runs
// every second.
func (w *World) tickBarns() {
	day := w.Day()
	for _, b := range w.barns {
		s := b.spec()
		if s.Room == 0 {
			continue
		}
		if c := w.containers[b.key()]; b.Fed != day && c != nil && eatIn(c, s.Meal*len(b.Stock)) {
			b.Fed = day
			w.recordContainer(b.key())
			if len(b.Stock) > 1 && len(b.Stock) < s.Room {
				if b.Brood++; b.Brood >= broodDays {
					b.Brood = 0
					w.born(b)
				}
			}
			w.saveBarn(b)
		}
		for _, id := range b.Stock {
			if a := w.animals[id]; a != nil {
				a.fed = b.Fed == day
			}
		}
	}
}

func (w *World) born(b *Barn) {
	x, y := b.front()
	a := w.addAnimal(b.spec().Holds, x, y, b.Owner)
	w.settle(b, a)
	if p := w.byName(b.Owner); p != nil {
		w.sendSysMsg(p, [...]string{"", "Nasceu um pintinho no galinheiro, e ele já cresceu!", "Nasceu um bezerro no estábulo, e ele já cresceu!"}[b.Kind])
	}
}

func (w *World) addAnimal(t AnimalType, x, y float64, owner string) *Animal {
	a := newAnimal(w.nextAnimalID, t, x, y, owner, time.Now())
	w.nextAnimalID++
	w.animals[a.ID] = a
	w.recordAnimal(a)
	return a
}

// --- The window ---

// What is asked of a building. Stable on the wire.
const (
	BarnAskOpen   = 1
	BarnAskPut    = 2 // an animal, from the bag
	BarnAskTake   = 3
	BarnAskHire   = 4 // Count is which one
	BarnAskFire   = 5 // Count is who
	BarnAskJob    = 6 // Count is who, TX the job
	BarnAskRaze   = 7
	barnSeekers   = 3
	barnAskFar    = 150.0
	barnBeds      = 2
	barnOpenReach = MineRange + 24
)

func (w *World) askBarn(p *Player, a proto.Ask) {
	b := w.barns[a.NPC]
	if b == nil || p.Name == "" || p.Sleep != Awake || p.aboard() {
		return
	}
	if b.Owner != p.Name {
		w.sendSysMsg(p, "Isto é da fazenda de "+b.Owner+".")
		return
	}
	x, y := tileCenter(b.TX, b.TY)
	close := near(p.X, p.Y, x, y, barnOpenReach)
	if !close { // from someone who works there
		beside := false
		for _, d := range b.Crew {
			beside = beside || near(p.X, p.Y, d.X, d.Y, barnAskFar)
		}
		if !beside || a.N == BarnAskRaze || a.N == BarnAskHire {
			return
		}
	}
	s := b.spec()
	switch a.N {
	case BarnAskPut:
		if item := animalTypes[s.Holds].Item; close && s.Room > len(b.Stock) && p.Inventory[item] > 0 {
			p.take(item, 1)
			w.sendInventory(p)
			fx, fy := b.front()
			w.settle(b, w.addAnimal(s.Holds, fx, fy, p.Name))
			w.saveBarn(b)
		}
	case BarnAskTake:
		if n := len(b.Stock); close && n > 0 {
			item := animalTypes[s.Holds].Item
			if p.room(item) == 0 {
				w.sendSysMsg(p, "Não cabe na sua bolsa.")
				break
			}
			id := b.Stock[n-1]
			b.Stock = b.Stock[:n-1]
			w.forgetAnimal(id)
			p.Inventory[item]++
			w.sendInventory(p)
			w.saveBarn(b)
		}
	case BarnAskHire:
		w.tryHire(p, b, a.Count)
	case BarnAskFire, BarnAskJob:
		w.orderHand(p, b, a.N, a.Count, a.TX)
	case BarnAskRaze:
		if len(b.Crew) > 0 {
			w.sendSysMsg(p, "Há gente morando aqui. Dispense quem trabalha para você antes de desmontar.")
			break
		}
		w.tryRazeBarn(p, b)
		return
	}
	w.sendBarn(p, b, close)
}

func (w *World) forgetAnimal(id uint32) {
	a := w.animals[id]
	if a == nil {
		return
	}
	delete(w.animals, id)
	if w.persister != nil {
		w.persister.RecordAnimal(id, uint8(a.Type), a.X, a.Y, a.Owner, a.LastProduceAt, true)
	}
}

func (w *World) sendBarn(p *Player, b *Barn, close bool) {
	s := b.spec()
	msg := proto.Barn{T: proto.TypeBarn, ID: b.ID, Kind: b.Kind, TX: b.TX, TY: b.TY, Far: !close,
		Stock: len(b.Stock), Room: s.Room, Meal: s.Meal * len(b.Stock), Fed: b.Fed == w.Day(), Brood: broodDays - b.Brood}
	if b.Kind == BarnLodging {
		msg.Beds, msg.Coins, msg.Food, msg.Granary = barnBeds, handCoins, handFood, len(w.barnsOf(b.Owner, BarnGranary)) > 0
		for _, d := range b.Crew {
			msg.Crew = append(msg.Crew, proto.HandInfo{ID: d.ID, Name: d.Name, Look: d.Look, Job: d.Job, State: d.state})
		}
		if close {
			for _, d := range w.seekers(b) {
				msg.Seekers = append(msg.Seekers, proto.HandInfo{Name: d.Name, Look: d.Look})
			}
		}
	}
	w.send(p, msg)
	if close {
		w.sendChestState(p, b.TX, b.TY)
	}
}

// showBarn updates what an owner standing by it sees.
func (w *World) showBarn(b *Barn) {
	x, y := tileCenter(b.TX, b.TY)
	if p := w.byName(b.Owner); p != nil && !p.Away && near(p.X, p.Y, x, y, barnOpenReach) {
		w.sendChestStateAs(p, b.TX, b.TY, true)
	}
}

// onLand reports whether a tile is on the land of a home and out of doors.
func (h *Home) onLand(tx, ty int) bool { return h.zone.contains(tx, ty) && !h.contains(tx, ty) }

// farmWay finds the steps between two tiles of a home's land, to end beside the
// second. Nil if there is no way.
func (w *World) farmWay(h *Home, from, to [2]int) [][2]int {
	beside := func(at [2]int) bool { return max(abs(at[0]-to[0]), abs(at[1]-to[1])) <= 1 }
	if beside(from) {
		return [][2]int{from}
	}
	free := func(tx, ty int) bool { return h.onLand(tx, ty) && !w.tmap.IsSolid(tx, ty) }
	came := map[[2]int][2]int{from: from}
	for queue := [][2]int{from}; len(queue) > 0; queue = queue[1:] {
		at := queue[0]
		if beside(at) && at != from {
			var way [][2]int
			for ; at != from; at = came[at] {
				way = append(way, at)
			}
			slices.Reverse(way)
			return way
		}
		for _, d := range [...][2]int{{0, 1}, {1, 0}, {0, -1}, {-1, 0}, {1, 1}, {-1, 1}, {1, -1}, {-1, -1}} {
			to := [2]int{at[0] + d[0], at[1] + d[1]}
			if _, seen := came[to]; seen || !free(to[0], to[1]) || d[0] != 0 && d[1] != 0 && !(free(at[0]+d[0], at[1]) && free(at[0], at[1]+d[1])) {
				continue
			}
			came[to] = at
			queue = append(queue, to)
		}
	}
	return nil
}

// step moves someone towards a point. Reports whether they are there.
func stepTo(x, y *float64, gx, gy, by float64) bool {
	d := dist(*x, *y, gx, gy)
	if d <= by {
		*x, *y = gx, gy
		return true
	}
	*x += (gx - *x) / d * by
	*y += (gy - *y) / d * by
	return math.Abs(d-by) < 0.01
}
