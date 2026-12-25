package game

import (
	"fmt"
	"math"
	"slices"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Androids. Unlike the robots of robot.go, nobody tells them what to do step by
// step. Left to decide, one looks around its base for what is needed: beasts
// that threaten someone, what the hub is asking for (mind.go), the field, the
// animals, what was left on the ground. It can also go along with its owner, or
// be sent to get some of one thing. An android is a Robot with Smart set.

// Jobs of an android, after those of the robots. Stable on the wire.
const (
	JobDecide = 6
	JobFollow = 7
	JobFetch  = 8 // Count of Want
	smartJobs = 9
)

// How it is doing, besides what a robot says. Stable on the wire.
const (
	RobotFollows = 5
	RobotFights  = 6
	RobotWaits   = 7 // for its owner to come back
)

const (
	androidsEach  = 4
	androidReach  = 16 // tiles each way
	fetchReach    = 30
	androidSpeed  = 150.0
	androidWork   = 900 * ms
	androidLooks  = 800 * ms
	androidIdles  = 3 * time.Second // when the last look found nothing
	androidHits   = 800 * ms
	androidDamage = 48
	androidArm    = 120.0 // how close it gets to a beast
	guardRange    = 270.0 // beasts this close to someone are a threat
	followLoses   = 540.0 // farther than this, it rides along
	helpReach     = 6     // tiles around its owner
	nameMax       = 14
)

var androidNames = [...]string{"Íris", "Otto", "Luna", "Bento", "Cora", "Theo", "Nina", "Zeca", "Mel", "Raul", "Sofi", "Davi", "Lia", "Ravi", "Aya", "Kai"}

// stock is what an android left to decide keeps in its base, from the wild.
var stock = map[ItemID]int{ItemWood: 30, ItemStone: 30, ItemFiber: 16, ItemCoal: 20, ItemCopperOre: 16, ItemIronOre: 20, ItemHerb: 8, ItemSaltpeter: 8, ItemSulfur: 8}

// byName returns whoever is here with a name, or nil.
func (w *World) byName(name string) *Player {
	if name == "" {
		return nil
	}
	for _, p := range w.players {
		if p.Name == name {
			return p
		}
	}
	return nil
}

// fetchables lists everything an android knows how to go and get.
var fetchables = func() []uint16 {
	set := map[ItemID]bool{}
	for _, g := range gatherTable {
		set[g.Item] = true
	}
	for t, item := range dropTable {
		if wildTile(t) {
			set[item] = true
		}
	}
	for _, c := range cropTypes {
		set[c.Item] = true
	}
	for _, a := range animalTypes {
		set[a.Produce] = true
	}
	for m, loot := range mobLoot {
		if huntable(m) {
			for _, l := range loot {
				set[l.Item] = true
			}
		}
	}
	out := []uint16{}
	for id := range set {
		out = append(out, uint16(id))
	}
	slices.Sort(out)
	return out
}()

func canFetch(item ItemID) bool {
	_, ok := slices.BinarySearch(fetchables, uint16(item))
	return ok
}

// wildTile reports whether a tile is something the world made that gives
// something when it breaks.
func wildTile(t tilemap.Tile) bool {
	return t == tilemap.TileTree || t == tilemap.TileRock || t.IsOre() && t != tilemap.TileDiamond
}

// huntable leaves the dragons to people.
func huntable(t MobType) bool { return t != MobDragon && t != MobRyu }

// fly moves a robot towards a point. Reports whether it is there.
func (r *Robot) fly(x, y, speed, dt float64) bool {
	d := dist(r.X, r.Y, x, y)
	if d <= 1 {
		return true
	}
	step := math.Min(d, speed*dt)
	r.X += (x - r.X) / d * step
	r.Y += (y - r.Y) / d * step
	return false
}

func (r *Robot) drop() { r.has, r.prey, r.loot = false, 0, 0 }

// tickAndroid moves one android and does what it decided to do.
func (w *World) tickAndroid(at [2]int, r *Robot, c *Container, dt float64, now time.Time) {
	owner := w.byName(r.Owner)
	if owner != nil && owner.shines() {
		r.Gentle = true
	}
	if owner != nil && owner.Away {
		owner = nil
	}
	bx, by := tileCenter(at[0], at[1])
	follows := r.Job == JobFollow && owner != nil
	busy := r.has || r.prey != 0 || r.loot != 0
	switch {
	case now.Before(r.scanAt):
	case r.Job == JobNone:
		r.drop()
		r.state = RobotIdle
		r.scanAt = now.Add(androidLooks)
	case !w.powered(at[0], at[1]):
		r.drop()
		r.state, follows = RobotNoPower, false
		r.scanAt = now.Add(androidLooks)
	case r.Job == JobFollow && owner == nil:
		r.drop()
		r.state = RobotWaits
		r.scanAt = now.Add(androidLooks)
	default:
		r.scanAt = now.Add(300 * ms)
		if m := w.threat(at, r, owner); m != nil {
			r.drop()
			r.prey, r.state = m.ID, RobotFights
			break
		}
		if busy || now.Before(r.lookAt) {
			break
		}
		r.lookAt = now.Add(androidLooks)
		switch {
		case follows:
			r.state = RobotFollows
			w.helpOwner(at, r, owner, now)
		case BigCap-inventoryTotal(c.Inventory) < 8:
			r.state = RobotFull
		case r.Job == JobFetch && c.Inventory[r.Want] >= r.Count:
			r.state = RobotRests
			if !r.told && r.Count > 0 {
				r.told = true
				if owner != nil {
					w.sendSysMsg(owner, r.Name+" juntou tudo o que você pediu. Está na base.")
				}
			}
		case w.androidChore(at, r, c, now):
			r.state, r.told = RobotWorks, false
		default:
			r.state = RobotRests
			r.lookAt = now.Add(androidIdles)
		}
	}
	if follows && r.state == RobotNoPower {
		follows = false
	}

	if follows && dist(r.X, r.Y, owner.X, owner.Y) > followLoses {
		r.X, r.Y = owner.X-30, owner.Y
		r.drop()
	}
	speed := androidSpeed
	if follows {
		speed = max(speed, w.speedOf(owner)*1.15)
	}
	switch {
	case r.prey != 0:
		m := w.mobs[r.prey]
		if m == nil || !follows && !near(m.X, m.Y, bx, by, (fetchReach+8)*tilemap.TileSize) {
			r.prey, r.lookAt = 0, now
			return
		}
		if d := dist(r.X, r.Y, m.X, m.Y); d > androidArm {
			r.fly(m.X, m.Y, max(speed, 190), dt)
			return
		}
		if now.After(r.hitAt) {
			r.hitAt = now.Add(androidHits)
			w.zap(r.X, r.Y-20, r.Owner, m, androidDamage, 0, now)
		}
	case r.loot != 0:
		g := w.ground[r.loot]
		if g == nil {
			r.loot, r.lookAt = 0, now
			return
		}
		if !r.fly(g.X, g.Y, speed, dt) {
			return
		}
		r.loot, r.lookAt = 0, now
		if follows {
			w.handOver(owner, g.Item, g.Count, !g.Stored)
		} else {
			c.Inventory[g.Item] += g.Count
			if o := w.byName(r.Owner); o != nil && !g.Stored {
				w.did(o, got(g.Item), g.Count)
			}
			w.recordContainer(ContainerKey{at[0], at[1]})
			w.showRobot(at[0], at[1])
		}
		delete(w.ground, g.ID)
	case r.has:
		x, y := tileCenter(r.goal[0], r.goal[1])
		if !r.fly(x, y, speed, dt) {
			return
		}
		if r.doneAt.IsZero() {
			r.doneAt = now.Add(androidWork)
			return
		}
		if now.Before(r.doneAt) {
			return
		}
		r.has, r.lookAt = false, now
		if follows { // straight into the owner's bag
			hand := newContainer(nil)
			w.robotDoes(r, r.task, hand, r.goal[0], r.goal[1], now)
			for item, n := range hand.Inventory {
				w.handOver(owner, item, n, false)
			}
		} else if w.robotDoes(r, r.task, c, r.goal[0], r.goal[1], now) {
			w.recordContainer(ContainerKey{at[0], at[1]})
			w.showRobot(at[0], at[1])
		}
	case follows:
		if d := dist(r.X, r.Y, owner.X, owner.Y); d > 58 {
			r.fly(owner.X, owner.Y, speed, dt)
		}
	default:
		if !near(r.X, r.Y, bx, by, 2400) { // left behind far away, or in a mine
			r.X, r.Y = bx, by
		}
		r.fly(bx, by, androidSpeed, dt)
	}
}

// handOver puts something in a player's bag, or at their feet.
func (w *World) handOver(p *Player, item ItemID, n int, practice bool) {
	in, over := w.grantItemsCapped(p, item, n)
	w.dropStored(item, over, p.X, p.Y)
	if practice {
		w.did(p, got(item), in)
	}
	w.sendInventory(p)
}

// threat finds a beast to keep away: close to whoever the android is with, or
// around its base close to anyone or to the base itself.
func (w *World) threat(at [2]int, r *Robot, owner *Player) *Mob {
	if r.Gentle {
		return nil
	}
	if m := w.mobs[r.prey]; m != nil && mobTypes[m.Type].Mood == Hunter {
		return m // one at a time
	}
	var found *Mob
	best := math.Inf(1)
	bx, by := tileCenter(at[0], at[1])
	for _, m := range w.mobs {
		if mobTypes[m.Type].Mood != Hunter || !huntable(m.Type) {
			continue
		}
		d := dist(r.X, r.Y, m.X, m.Y)
		if d >= best || d > 640 {
			continue
		}
		if r.Job == JobFollow {
			if owner == nil || !near(owner.X, owner.Y, m.X, m.Y, guardRange) {
				continue
			}
		} else {
			if !near(bx, by, m.X, m.Y, (androidReach+4)*tilemap.TileSize) {
				continue
			}
			risk := near(bx, by, m.X, m.Y, guardRange)
			for _, p := range w.players {
				risk = risk || !p.Away && near(p.X, p.Y, m.X, m.Y, guardRange)
			}
			if !risk {
				continue
			}
		}
		best, found = d, m
	}
	return found
}

// zap strikes a creature with lightning from (x, y), for a machine of someone.
// It isn't angry at anyone for it.
func (w *World) zap(x, y float64, owner string, m *Mob, damage int16, stun time.Duration, now time.Time) {
	w.effectTo("arc", x, y, m.X, m.Y)
	kind, mx, my := m.Type, m.X, m.Y
	if stun > 0 {
		m.Stunned = now.Add(stun)
		w.effect("zapped", mx, my, effectReach, int(stun/time.Millisecond))
	}
	if !w.woundMob(m, damage) {
		return
	}
	if p := w.byName(owner); p != nil {
		key := didBeast
		if mobTypes[kind].Mood != Hunter {
			key = didPrey
		}
		w.did(p, key, 1)
	}
}

// yields says what would come from a tile and which job gets it.
func (w *World) yields(tx, ty int) (item ItemID, job uint8, ok bool) {
	t := w.tmap.GetTile(tx, ty)
	if g, found := gatherTable[t]; found {
		return g.Item, JobGather, true
	}
	switch {
	case t == tilemap.TileTree:
		return ItemWood, JobWood, true
	case wildTile(t):
		return dropTable[t], JobStone, true
	case t.IsCrop():
		if c := w.crops[CropKey{tx, ty}]; c != nil && c.ripe() {
			return c.kind().Item, JobField, true
		}
	}
	return 0, 0, false
}

// goalTaken reports whether another robot is already on its way to a tile.
func (w *World) goalTaken(r *Robot, tx, ty int) bool {
	for _, o := range w.robots {
		if o != r && o.has && o.goal == [2]int{tx, ty} {
			return true
		}
	}
	return false
}

func (w *World) lootTaken(r *Robot, id uint32) bool {
	for _, o := range w.robots {
		if o != r && o.loot == id {
			return true
		}
	}
	return false
}

// How much each kind of chore matters, in pixels of a detour.
const (
	firstWanted = 0
	thenCare    = 10000
	thenStock   = 20000
)

// androidChore picks the most useful thing to do around a base. Reports
// whether there is any.
func (w *World) androidChore(at [2]int, r *Robot, c *Container, now time.Time) bool {
	reach := androidReach
	wants := map[ItemID]bool{}
	if r.Job == JobFetch {
		reach = fetchReach
		wants[r.Want] = true
	} else {
		w.hubWants(at, r.Owner, wants)
	}
	best, found := math.Inf(1), false
	try := func(rank, x, y float64, set func()) {
		if d := rank + dist(r.X, r.Y, x, y); d < best {
			best, found = d, true
			set()
		}
	}
	do := func(tx, ty int, job uint8) func() {
		return func() {
			r.drop()
			r.goal, r.task, r.has, r.doneAt = [2]int{tx, ty}, job, true, time.Time{}
		}
	}
	for ty := at[1] - reach; ty <= at[1]+reach; ty++ {
		for tx := at[0] - reach; tx <= at[0]+reach; tx++ {
			item, job, ok := w.yields(tx, ty)
			x, y := tileCenter(tx, ty)
			switch {
			case ok && job != JobField && w.zoneAt(tx, ty) != nil: // the trees of a garden stay
			case ok && wants[item]:
				if w.robotCan(r, job, c, tx, ty, now) && !w.goalTaken(r, tx, ty) {
					try(firstWanted, x, y, do(tx, ty, job))
				}
			case r.Job == JobFetch:
			case ok && job != JobField:
				if c.Inventory[item] < stock[item] && w.robotCan(r, job, c, tx, ty, now) && !w.goalTaken(r, tx, ty) {
					try(thenStock, x, y, do(tx, ty, job))
				}
			default:
				if t := w.tmap.GetTile(tx, ty); (t == tilemap.TileSoil || t.IsCrop()) && w.robotCan(r, JobField, c, tx, ty, now) && !w.goalTaken(r, tx, ty) {
					try(thenCare, x, y, do(tx, ty, JobField))
				}
			}
		}
	}
	far := float64(reach * tilemap.TileSize)
	bx, by := tileCenter(at[0], at[1])
	for _, a := range w.animals {
		if a.Owner == r.Owner && a.ready(now) && near(a.X, a.Y, bx, by, far) && (r.Job != JobFetch || wants[animalTypes[a.Type].Produce]) {
			if tx, ty := a.tileOf(); !w.goalTaken(r, tx, ty) {
				try(thenCare, a.X, a.Y, do(tx, ty, JobAnimals))
			}
		}
	}
	for _, g := range w.ground {
		if near(g.X, g.Y, bx, by, far) && (r.Job != JobFetch || wants[g.Item]) && w.isLoose(g, r.Owner, now) && !w.lootTaken(r, g.ID) {
			rank := float64(thenCare)
			if wants[g.Item] {
				rank = firstWanted
			}
			try(rank, g.X, g.Y, func() { r.drop(); r.loot = g.ID })
		}
	}
	if len(wants) > 0 && !r.Gentle {
		for _, m := range w.mobs {
			if !huntable(m.Type) || !near(m.X, m.Y, bx, by, far) || w.zoneAt(int(m.X)/tilemap.TileSize, int(m.Y)/tilemap.TileSize) != nil {
				continue
			}
			for _, l := range mobLoot[m.Type] {
				if wants[l.Item] {
					try(firstWanted+400, m.X, m.Y, func() { r.drop(); r.prey = m.ID })
				}
			}
		}
	}
	return found
}

const looseAfter = 4 * time.Second

// isLoose reports whether something on the ground was left there and may be
// tidied up for someone: anything on their land, and in the wild what nobody
// had in their hands before.
func (w *World) isLoose(g *GroundItem, owner string, now time.Time) bool {
	if now.Sub(g.SpawnedAt) < looseAfter || w.offMap(g.Y) {
		return false
	}
	switch z := w.zoneAt(int(g.X)/tilemap.TileSize, int(g.Y)/tilemap.TileSize); {
	case z == nil && g.Stored:
		return false
	case z != nil && (z.Type != ZoneHome || z.Owner != owner):
		return false
	}
	for _, p := range w.players { // they are about to take it
		if !p.Away && near(p.X, p.Y, g.X, g.Y, 80) {
			return false
		}
	}
	return true
}

// helpOwner looks for something to do beside whoever the android goes with:
// pick up what is around, or more of what they are breaking.
func (w *World) helpOwner(at [2]int, r *Robot, p *Player, now time.Time) {
	if p.aboard() {
		return
	}
	room := p.bagCap() - inventoryTotal(p.Inventory)
	if room < 4 {
		return
	}
	best := math.Inf(1)
	for _, g := range w.ground {
		if d := dist(p.X, p.Y, g.X, g.Y); d < best && d < 230 && d > GroundItemPickupRadius && !g.Stored && !w.lootTaken(r, g.ID) &&
			w.canEditTile(p, int(g.X)/tilemap.TileSize, int(g.Y)/tilemap.TileSize) {
			best = d
			r.drop()
			r.loot = g.ID
		}
	}
	if r.loot != 0 || !p.MineActive {
		return
	}
	like := w.tmap.GetTile(p.MineTX, p.MineTY)
	if !wildTile(like) {
		return
	}
	px, py := p.tile()
	for ty := py - helpReach; ty <= py+helpReach; ty++ {
		for tx := px - helpReach; tx <= px+helpReach; tx++ {
			if w.tmap.GetTile(tx, ty) != like || tx == p.MineTX && ty == p.MineTY || w.goalTaken(r, tx, ty) || !w.canEditTile(p, tx, ty) {
				continue
			}
			x, y := tileCenter(tx, ty)
			if d := dist(r.X, r.Y, x, y); d < best {
				_, job, _ := w.yields(tx, ty)
				best = d
				r.goal, r.task, r.has, r.doneAt = [2]int{tx, ty}, job, true, time.Time{}
			}
		}
	}
}

// setAndroid changes what an android does, and maybe its name.
func (w *World) setAndroid(p *Player, r *Robot, a proto.Ask) bool {
	if name := []rune(sanitizeChat(a.Text)); len(name) > 0 {
		r.Name = string(name[:min(len(name), nameMax)])
	}
	job := a.N
	if job != JobNone && (job < JobDecide || job >= smartJobs) {
		return false
	}
	if job == JobFetch {
		if !canFetch(ItemID(a.Item)) {
			return false
		}
		r.Want, r.Count = ItemID(a.Item), max(1, min(a.Count, BigCap-10))
	}
	r.Job, r.told = uint8(job), false
	return true
}

func (w *World) androidGreets(p *Player, r *Robot) {
	w.sendSysMsg(p, fmt.Sprintf("Os olhos se acendem. “Olá! Pode me chamar de %s.”", r.Name))
}
