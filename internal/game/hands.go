package game

import (
	"fmt"
	"hash/fnv"
	"math"
	"math/rand"
	"slices"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// People who work on someone's farm. They live in a lodging, work from dawn to
// dusk on the land of the home, on foot, and are paid by the day out of the
// lodging's chest: in coins or in food. Unpaid, they wait; nobody leaves.

const (
	handCoins = 3
	handFood  = 40 // of energy, if there are no coins
	handSpeed = 74.0
	handWork  = 1700 * ms
	handLooks = 1300 * ms
	handLoad  = 20 // grains carried at once
	dayStarts = DawnHour
	dayEnds   = 18
)

// How someone is doing. The first ones are the same as a robot's.
const (
	HandUnpaid = 4
	HandAsleep = 5
)

// Jobs that are only part of another.
const (
	taskGrain = 20 // take it to a coop or a stable
	taskEmpty = 21 // bring eggs and milk to the granary
	taskPets  = 22
)

// Hand is saved with the lodging.
type Hand struct {
	Robot // whom they work for, at what, and where they are going
	ID    int
	Look  string
	Paid  int `json:",omitempty"` // last day

	way  [][2]int
	skip map[[2]int]time.Time // what there was no way to
	in   bool
}

var handNames = [2][]string{
	{"Tomás", "Rosa", "Bento", "Inês", "Gaspar", "Lúcia", "Martim", "Dália", "Olavo", "Clara", "Simão", "Vera", "Anselmo", "Júlia", "Lourenço", "Nora"},
	{"Kenta", "Hanako", "Goro", "Yumi", "Nobu", "Midori", "Takeo", "Emi", "Shiro", "Ayame", "Daichi", "Natsu", "Haru", "Rin", "Minoru", "Suzu"},
}

// seekers are those looking for work today at a lodging, without the ones who
// already have it.
func (w *World) seekers(b *Barn) []*Hand {
	h := fnv.New64a()
	fmt.Fprint(h, b.ID, "/", w.Day())
	r := rand.New(rand.NewSource(int64(h.Sum64())))
	names := handNames[w.tmap.SideOf(b.TX)]
	var out []*Hand
	for _, i := range r.Perm(len(names)) {
		if len(out) == barnSeekers {
			break
		}
		if !w.employed(b.Owner, names[i]) {
			out = append(out, &Hand{Robot: Robot{Name: names[i]}, Look: DefaultLook(fmt.Sprint("hand ", b.ID, names[i]))})
		}
	}
	return out
}

func (w *World) employed(owner, name string) bool {
	for _, b := range w.barnsOf(owner, BarnLodging) {
		for _, d := range b.Crew {
			if d.Name == name {
				return true
			}
		}
	}
	return false
}

func (w *World) tryHire(p *Player, b *Barn, which int) {
	list := w.seekers(b)
	switch {
	case b.Kind != BarnLodging || which < 0 || which >= len(list):
	case !p.knows(KnowHiring):
		w.sendSysMsg(p, "Antes você precisa aprender: "+knowByID[KnowHiring].Name+".")
	case len(b.Crew) >= barnBeds:
		w.sendSysMsg(p, "Não há mais camas aqui. Monte outro alojamento.")
	default:
		d := list[which]
		w.nextHand++
		d.ID, d.Owner, d.toldDay = w.nextHand, b.Owner, w.Day()
		d.X, d.Y = b.front()
		b.Crew = append(b.Crew, d)
		w.saveBarn(b)
		w.sendSysMsg(p, d.Name+" veio morar e trabalhar na sua fazenda. Escolha o trabalho e deixe o pagamento no baú do alojamento.")
	}
}

func (w *World) orderHand(p *Player, b *Barn, what, id, job int) {
	i := slices.IndexFunc(b.Crew, func(d *Hand) bool { return d.ID == id })
	if i < 0 {
		return
	}
	d := b.Crew[i]
	if what == BarnAskFire {
		b.Crew = slices.Delete(b.Crew, i, i+1)
		w.sendSysMsg(p, d.Name+" agradece e segue viagem.")
	} else if job >= 0 && job < robotJobs {
		d.Job = uint8(job)
		d.rest()
		d.lookAt, d.skip = time.Time{}, nil
		d.state = RobotWorks
		if job == JobNone {
			d.state = RobotIdle
		}
	}
	w.saveBarn(b)
}

// rest makes someone forget what they were going to do.
func (d *Hand) rest() { d.has, d.way, d.doneAt = false, nil, time.Time{} }

// payHand takes a day's pay from the lodging's chest: coins, or food.
func (w *World) payHand(b *Barn, d *Hand) bool {
	c := w.containers[b.key()]
	if c == nil {
		return false
	}
	take := func(item ItemID, n int) {
		if c.Inventory[item] -= n; c.Inventory[item] <= 0 {
			delete(c.Inventory, item)
		}
	}
	if c.Inventory[ItemCoin] >= handCoins {
		take(ItemCoin, handCoins)
	} else {
		var menu []ItemID // the simplest first
		have := 0
		for item, n := range c.Inventory {
			if gives := consumables[item]; gives > 0 && !medicine[item] {
				menu = append(menu, item)
				have += n * int(gives)
			}
		}
		if have < handFood {
			return false
		}
		slices.SortFunc(menu, func(a, b ItemID) int {
			return int(consumables[a])*1000 + int(a) - int(consumables[b])*1000 - int(b)
		})
		for need := handFood; need > 0; {
			item := menu[0]
			gives := int(consumables[item])
			n := min(c.Inventory[item], (need+gives-1)/gives)
			take(item, n)
			need -= n * gives
			menu = menu[1:]
		}
	}
	w.recordContainer(b.key())
	d.Paid = w.Day()
	w.saveBarn(b)
	return true
}

// medicine isn't lunch.
var medicine = map[ItemID]bool{ItemBandage: true, ItemTea: true, ItemMedicine: true, ItemElixir: true}

// storeOf is where the people of a lodging take their seeds from and leave what
// they bring: the granary, if there is one.
func (w *World) storeOf(b *Barn) *Barn {
	best, found := math.Inf(1), b
	for _, g := range w.barnsOf(b.Owner, BarnGranary) {
		if d := math.Hypot(float64(g.TX-b.TX), float64(g.TY-b.TY)); d < best {
			best, found = d, g
		}
	}
	return found
}

func (w *World) tickHands(dt float64, now time.Time) {
	for _, b := range w.barns {
		if len(b.Crew) == 0 {
			continue
		}
		if h := w.homeOf(b.Owner); h != nil {
			for _, d := range b.Crew {
				w.tickHand(b, h, d, dt, now)
			}
		}
	}
}

func (w *World) tickHand(b *Barn, h *Home, d *Hand, dt float64, now time.Time) {
	fx, fy := b.front()
	hour := w.hour()
	if hour < dayStarts || hour >= dayEnds {
		if d.in {
			return
		}
		if d.has {
			d.rest()
		}
		d.state = HandAsleep
		if d.Job == JobNone {
			d.state = RobotIdle
		}
		d.in = w.walkHome(h, d, [2]int{b.TX, b.TY + 1}, fx, fy, dt, now)
		return
	}
	if d.in {
		d.in, d.X, d.Y, d.lookAt = false, fx, fy, now.Add(time.Duration(mobRNG.Intn(3000))*ms)
		d.state = RobotRests
	}
	store := w.storeOf(b)
	c := w.containers[store.key()]
	if !d.has && now.After(d.lookAt) && c != nil {
		d.lookAt = now.Add(handLooks)
		was := d.state
		switch {
		case d.Job == JobNone:
			d.state = RobotIdle
		case d.Paid < w.Day() && !w.payHand(b, d):
			d.state = HandUnpaid
		default:
			if n, kinds := w.chestCap(store.TX, store.TY); kinds && kindsIn(c.Inventory) >= n {
				d.state = RobotFull
				break
			}
			d.state = RobotRests
			for range 3 { // some may be out of reach
				goal, task, ok := w.handGoal(h, store, d, c, now)
				if !ok {
					break
				}
				tx, ty := int(d.X)/tilemap.TileSize, int(d.Y)/tilemap.TileSize
				if d.way = w.farmWay(h, [2]int{tx, ty}, goal); d.way == nil {
					if d.skip == nil {
						d.skip = map[[2]int]time.Time{}
					}
					d.skip[goal] = now.Add(2 * time.Minute)
					continue
				}
				d.goal, d.task, d.has, d.doneAt, d.state = goal, task, true, time.Time{}, RobotWorks
				break
			}
		}
		if p := w.byName(b.Owner); p != nil && was != d.state && (d.state == HandUnpaid || d.state == RobotFull) && d.toldDay != w.Day() {
			d.toldDay = w.Day()
			if d.state == HandUnpaid {
				w.sendSysMsg(p, d.Name+" está esperando o pagamento: moedas ou comida, no baú do alojamento.")
			} else {
				w.sendSysMsg(p, d.Name+" não tem mais onde guardar o que colhe.")
			}
		}
	}
	if !d.has {
		w.walkHome(h, d, [2]int{b.TX, b.TY + 1}, fx+float64(d.ID%3-1)*22, fy+10, dt, now)
		return
	}
	if len(d.way) > 0 {
		x, y := tileCenter(d.way[0][0], d.way[0][1])
		if w.tmap.IsSolid(d.way[0][0], d.way[0][1]) { // built since
			d.rest()
		} else if stepTo(&d.X, &d.Y, x, y, handSpeed*dt) {
			d.way = d.way[1:]
		}
		return
	}
	if d.doneAt.IsZero() {
		d.doneAt = now.Add(handWork)
		return
	}
	if now.Before(d.doneAt) {
		return
	}
	d.rest()
	d.lookAt = now
	if w.handDoes(h, store, d, c, now) {
		w.recordContainer(store.key())
		w.showBarn(store)
	}
}

// walkHome takes someone back to the lodging. Reports whether they are there.
func (w *World) walkHome(h *Home, d *Hand, door [2]int, x, y, dt float64, now time.Time) bool {
	if near(d.X, d.Y, x, y, 3) {
		return true
	}
	if len(d.way) == 0 && !near(d.X, d.Y, x, y, 70) {
		at := [2]int{int(d.X) / tilemap.TileSize, int(d.Y) / tilemap.TileSize}
		if d.way = w.farmWay(h, at, door); d.way == nil { // walled in: nobody is left out at night
			d.X, d.Y = x, y
			return true
		}
	}
	if len(d.way) > 0 {
		gx, gy := tileCenter(d.way[0][0], d.way[0][1])
		if stepTo(&d.X, &d.Y, gx, gy, handSpeed*dt) {
			d.way = d.way[1:]
		}
		return false
	}
	return stepTo(&d.X, &d.Y, x, y, handSpeed*dt)
}

// handGoal finds the closest thing to do on the land.
func (w *World) handGoal(h *Home, store *Barn, d *Hand, c *Container, now time.Time) (goal [2]int, task uint8, ok bool) {
	best := math.Inf(1)
	try := func(tx, ty int, t uint8, far float64) {
		at := [2]int{tx, ty}
		x, y := tileCenter(tx, ty)
		if k := dist(d.X, d.Y, x, y) + far; k < best && now.After(d.skip[at]) && !w.handTaken(d, at) {
			best, goal, task, ok = k, at, t, true
		}
	}
	if d.Job != JobAnimals {
		z := h.zone
		for ty := z.MinTY; ty <= z.MaxTY; ty++ {
			for tx := z.MinTX; tx <= z.MaxTX; tx++ {
				if w.robotCan(&d.Robot, d.Job, c, tx, ty, now) && !h.contains(tx, ty) {
					try(tx, ty, d.Job, 0)
				}
			}
		}
		return
	}
	for _, a := range w.animals {
		if tx, ty := a.tileOf(); a.Owner == d.Owner && !a.in && a.ready(now) && h.onLand(tx, ty) {
			try(tx, ty, JobAnimals, 0)
		}
	}
	grain := 0
	for _, g := range grains {
		grain += c.Inventory[g]
	}
	for _, b := range w.barnsOf(d.Owner, 0) {
		in := w.containers[b.key()]
		if b.spec().Room == 0 || in == nil {
			continue
		}
		has := 0
		for _, g := range grains {
			has += in.Inventory[g]
		}
		if need := b.spec().Meal * len(b.Stock); has < need && grain > 0 {
			try(b.TX, b.TY+1, taskGrain, 0)
		}
		if store.Kind == BarnGranary && in.Inventory[animalTypes[b.spec().Holds].Produce] >= 6 {
			try(b.TX, b.TY+1, taskEmpty, 60)
		}
	}
	for _, a := range w.petsOf(d.Owner) {
		if tx, ty := int(a.X)/tilemap.TileSize, int(a.Y)/tilemap.TileSize; a.Stays && !a.hidden && a.Fed < w.Day() && h.onLand(tx, ty) && petMeal(a, c) != ItemNone {
			try(tx, ty, taskPets, 0)
		}
	}
	return
}

func petMeal(a *Pet, c *Container) ItemID {
	for _, id := range petKinds[a.Kind].Eats {
		if c.Inventory[id] > 0 {
			return id
		}
	}
	return ItemNone
}

// handTaken reports whether someone else is already going to a tile.
func (w *World) handTaken(d *Hand, at [2]int) bool {
	for _, b := range w.barnsOf(d.Owner, BarnLodging) {
		for _, o := range b.Crew {
			if o != d && o.has && o.goal == at {
				return true
			}
		}
	}
	return w.goalTaken(&d.Robot, at[0], at[1])
}

// handDoes does what someone came for. Reports whether the store changed.
func (w *World) handDoes(h *Home, store *Barn, d *Hand, c *Container, now time.Time) bool {
	move := func(from, to *Container, item ItemID, n int) {
		n = min(n, from.Inventory[item])
		if n <= 0 {
			return
		}
		to.Inventory[item] += n
		if from.Inventory[item] -= n; from.Inventory[item] == 0 {
			delete(from.Inventory, item)
		}
	}
	switch d.task {
	case taskPets:
		for _, a := range w.petsOf(d.Owner) {
			if eats := petMeal(a, c); a.Fed < w.Day() && eats != ItemNone && near(a.X, a.Y, d.X, d.Y, 200) {
				move(c, newContainer(nil), eats, 1)
				w.feedPet(a)
				return true
			}
		}
		return false
	case taskGrain, taskEmpty:
		b := w.barnAt(d.goal[0], d.goal[1]-1)
		if b == nil || w.containers[b.key()] == nil {
			return false
		}
		in := w.containers[b.key()]
		if d.task == taskEmpty {
			item := animalTypes[b.spec().Holds].Produce
			move(in, c, item, in.Inventory[item])
		} else {
			for left, i := handLoad, 0; i < len(grains) && left > 0; i++ {
				n := min(left, c.Inventory[grains[i]])
				if grains[i] == ItemWheatSeed { // some have to be left to sow
					n = min(left, max(0, c.Inventory[grains[i]]-10))
				}
				move(c, in, grains[i], n)
				left -= n
			}
		}
		w.recordContainer(b.key())
		w.showBarn(b)
		return true
	}
	return w.robotDoes(&d.Robot, d.task, c, d.goal[0], d.goal[1], now)
}

func (w *World) visibleHands(p *Player) []proto.HandState {
	var out []proto.HandState
	for _, b := range w.barns {
		for _, d := range b.Crew {
			if d.in || !near(d.X, d.Y, p.X, p.Y, 1500) {
				continue
			}
			busy := d.has && len(d.way) == 0 && !d.doneAt.IsZero()
			s := proto.HandState{ID: d.ID, Barn: b.ID, X: math.Round(d.X*10) / 10, Y: math.Round(d.Y*10) / 10, Name: d.Name, Look: d.Look, Job: d.Job, Mine: b.Owner == p.Name && p.Name != "", Waits: d.state == HandUnpaid}
			if busy {
				s.Busy, s.TX, s.TY = true, d.goal[0], d.goal[1]
			}
			out = append(out, s)
		}
	}
	return out
}
