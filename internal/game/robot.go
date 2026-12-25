package game

import (
	"math"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Simple robots. Each has a base, where it recharges and leaves what it brings,
// and does the one job it was given around it, over and over, even while its
// owner is away. It flies from one place to the next with a small propeller, so
// nothing is in its way.

// Jobs of a robot. Stable on the wire.
const (
	JobNone    = 0
	JobField   = 1 // picks, sows and waters
	JobWood    = 2
	JobStone   = 3 // ores too
	JobGather  = 4 // what people pick by hand
	JobAnimals = 5 // eggs and milk
	robotJobs  = 6
)

// How a robot is doing. Stable on the wire.
const (
	RobotIdle    = 0 // without a job
	RobotWorks   = 1
	RobotRests   = 2 // nothing to do around there now
	RobotFull    = 3
	RobotNoPower = 4
)

const (
	robotsEach = 6
	robotReach = 9 // tiles each way
	robotSpeed = 95.0
	robotWork  = 1500 * ms // on each thing
	robotLooks = 1200 * ms // between looks around with nothing to do
)

// Robot is saved as JSON, by its base.
type Robot struct {
	Owner  string
	Job    uint8
	Gentle bool `json:",omitempty"` // its owner is enlightened: it hurts nobody

	// Of an android (android.go).
	Smart bool   `json:",omitempty"`
	Name  string `json:",omitempty"`
	Want  ItemID `json:",omitempty"`
	Count int    `json:",omitempty"`

	X, Y   float64 `json:"-"`
	state  uint8
	goal   [2]int // the tile it is going to
	has    bool   // has a goal
	doneAt time.Time
	lookAt time.Time

	task   uint8  // the job done at the goal
	prey   uint32 // the creature it is after
	loot   uint32 // what it is going to pick up from the ground
	scanAt time.Time
	hitAt  time.Time
	told   bool // that it got everything it was asked for

	toldDay int // last day its owner heard a complaint (hands.go)
}

func (w *World) robotsOf(name string, smart bool) int {
	n := 0
	for _, r := range w.robots {
		if r.Owner == name && r.Smart == smart {
			n++
		}
	}
	return n
}

// mayWork reports whether a robot may touch a tile: in the wild, or on the land
// of its owner.
func (w *World) mayWork(r *Robot, tx, ty int) bool {
	if w.tmap.Under(ty) { // an android goes along into the mines
		p := w.byName(r.Owner)
		return r.Job == JobFollow && p != nil && w.canEditTile(p, tx, ty)
	}
	z := w.zoneAt(tx, ty)
	return w.tmap.InBounds(tx, ty) && (z == nil || z.Type == ZoneHome && z.Owner == r.Owner)
}

// tickRobots moves every robot and does its work.
func (w *World) tickRobots(dt float64, now time.Time) {
	for at, r := range w.robots {
		c := w.containers[ContainerKey{at[0], at[1]}]
		if c == nil {
			continue
		}
		if r.Smart {
			w.tickAndroid(at, r, c, dt, now)
			continue
		}
		bx, by := tileCenter(at[0], at[1])
		if !r.has && now.After(r.lookAt) {
			r.lookAt = now.Add(robotLooks)
			switch room := BigCap - inventoryTotal(c.Inventory); {
			case r.Job == JobNone:
				r.state = RobotIdle
			case !w.powered(at[0], at[1]):
				r.state = RobotNoPower
			case room < 8:
				r.state = RobotFull
			default:
				if r.goal, r.has = w.robotGoal(at, r, c, now); r.has {
					r.state, r.doneAt = RobotWorks, time.Time{}
				} else {
					r.state = RobotRests
				}
			}
		}
		x, y := bx, by
		if r.has {
			x, y = tileCenter(r.goal[0], r.goal[1])
		}
		if d := dist(r.X, r.Y, x, y); d > 1 {
			step := math.Min(d, robotSpeed*dt)
			r.X += (x - r.X) / d * step
			r.Y += (y - r.Y) / d * step
			continue
		}
		switch {
		case !r.has:
		case r.doneAt.IsZero():
			r.doneAt = now.Add(robotWork)
		case now.After(r.doneAt):
			r.has, r.lookAt = false, now
			if w.robotDoes(r, r.Job, c, r.goal[0], r.goal[1], now) {
				w.recordContainer(ContainerKey{at[0], at[1]})
				w.showRobot(at[0], at[1])
			}
		}
	}
}

// robotGoal finds the closest thing to do, from where the robot is. What
// another one is already going to is left to it.
func (w *World) robotGoal(at [2]int, r *Robot, c *Container, now time.Time) (goal [2]int, ok bool) {
	best := math.Inf(1)
	try := func(tx, ty int) {
		x, y := tileCenter(tx, ty)
		if d := dist(r.X, r.Y, x, y); d < best && w.robotCan(r, r.Job, c, tx, ty, now) && !w.goalTaken(r, tx, ty) {
			best, goal, ok = d, [2]int{tx, ty}, true
		}
	}
	if r.Job == JobAnimals {
		for _, a := range w.animals {
			if tx, ty := a.tileOf(); max(abs(tx-at[0]), abs(ty-at[1])) <= robotReach {
				try(tx, ty)
			}
		}
		return
	}
	for ty := at[1] - robotReach; ty <= at[1]+robotReach; ty++ {
		for tx := at[0] - robotReach; tx <= at[0]+robotReach; tx++ {
			try(tx, ty)
		}
	}
	return
}

// seedIn picks what to sow from a container, as seedAtHand does.
func (w *World) seedIn(c *Container, tx, ty int) (CropKind, bool) {
	best, most := CropKind(0), 0
	for k := range cropTypes {
		if n := c.Inventory[cropTypes[k].Seed]; n > most && w.inSeason(&cropTypes[k], tx, ty) {
			best, most = CropKind(k), n
		}
	}
	return best, most > 0
}

// robotCan reports whether there is something of a job to do on a tile.
func (w *World) robotCan(r *Robot, job uint8, c *Container, tx, ty int, now time.Time) bool {
	t := w.tmap.GetTile(tx, ty)
	switch job {
	case JobField:
		if t == tilemap.TileSoil {
			_, ok := w.seedIn(c, tx, ty)
			return ok && w.mayWork(r, tx, ty)
		}
		crop := w.crops[CropKey{tx, ty}]
		return crop != nil && (crop.ripe() || !crop.Wet && w.inSeason(crop.kind(), tx, ty)) && w.mayWork(r, tx, ty)
	case JobWood:
		return t == tilemap.TileTree && w.mayWork(r, tx, ty)
	case JobStone:
		return (t == tilemap.TileRock || t.IsOre() && t != tilemap.TileDiamond) && w.mayWork(r, tx, ty)
	case JobGather:
		_, ok := gatherTable[t]
		return ok && w.mayWork(r, tx, ty)
	case JobAnimals:
		return w.readyAnimal(r.Owner, tx, ty, now) != nil
	}
	return false
}

func (w *World) readyAnimal(owner string, tx, ty int, now time.Time) *Animal {
	for _, a := range w.animals {
		if x, y := a.tileOf(); x == tx && y == ty && a.Owner == owner && !a.in && a.ready(now) {
			return a
		}
	}
	return nil
}

// robotDoes does the job on a tile. Reports whether anything went into the
// container, or came out of it.
func (w *World) robotDoes(r *Robot, job uint8, c *Container, tx, ty int, now time.Time) bool {
	if job != JobAnimals && !w.robotCan(r, job, c, tx, ty, now) {
		return false // someone got there first
	}
	owner := w.byName(r.Owner)
	did := func(key string, n int) {
		if owner != nil {
			w.did(owner, key, n)
		}
	}
	store := func(item ItemID, n int) {
		c.Inventory[item] += n
		did(got(item), n)
	}
	t := w.tmap.GetTile(tx, ty)
	switch job {
	case JobField:
		key := CropKey{tx, ty}
		crop := w.crops[key]
		if crop == nil {
			kind, _ := w.seedIn(c, tx, ty)
			seed := cropTypes[kind].Seed
			if c.Inventory[seed]--; c.Inventory[seed] <= 0 {
				delete(c.Inventory, seed)
			}
			crop = &Crop{Kind: kind, Wet: true}
			w.crops[key] = crop
			w.showCrop(key, crop)
			return true
		}
		if !crop.ripe() {
			crop.Wet = true
			w.showCrop(key, crop)
			return false
		}
		k := crop.kind()
		if k.Again > 0 {
			crop.Grown = k.Grow - k.Again
			w.showCrop(key, crop)
		} else {
			w.clearCrop(key)
		}
		store(k.Item, k.Yield)
		if k.Item == ItemWheat {
			store(ItemWheatSeed, 1+mobRNG.Intn(2))
		} else if k.Again == 0 { // enough to sow again
			store(k.Seed, 1)
		}
		did(didHarvest, 1)
	case JobWood, JobStone:
		if days := regrowDays(t); days > 0 && w.tmap.GeneratedAt(tx, ty) == t {
			w.growBack(tx, ty, t, days)
		}
		w.put(tx, ty, w.tmap.GroundAt(tx, ty))
		store(dropTable[t], yieldOf(t))
	case JobGather:
		g := gatherTable[t]
		left := w.tmap.GroundAt(tx, ty)
		if t == tilemap.TileBush {
			left = tilemap.TileBushBare
		}
		w.put(tx, ty, left)
		w.growBack(tx, ty, t, g.Days)
		store(g.Item, g.Min+mobRNG.Intn(g.Max-g.Min+1))
	case JobAnimals:
		a := w.readyAnimal(r.Owner, tx, ty, now)
		if a == nil { // it walked on: look for it close by
			for dy := -2; dy <= 2 && a == nil; dy++ {
				for dx := -2; dx <= 2 && a == nil; dx++ {
					a = w.readyAnimal(r.Owner, tx+dx, ty+dy, now)
				}
			}
		}
		if a == nil {
			return false
		}
		a.LastProduceAt = now
		if w.persister != nil {
			w.persister.RecordAnimal(a.ID, uint8(a.Type), a.X, a.Y, a.Owner, now, false)
		}
		store(animalTypes[a.Type].Produce, 1)
	}
	return true
}

func (w *World) robotMsg(tx, ty int, r *Robot) proto.Robot {
	msg := proto.Robot{T: proto.TypeRobot, TX: tx, TY: ty, Job: r.Job, State: r.state}
	if r.Smart {
		msg.Name, msg.Want, msg.Count, msg.Can = r.Name, uint16(r.Want), r.Count, fetchables
	}
	return msg
}

// sendRobot opens a base for its owner.
func (w *World) sendRobot(p *Player, tx, ty int) {
	r := w.robots[[2]int{tx, ty}]
	if r == nil {
		return
	}
	if r.Owner != p.Name || p.Name == "" {
		w.sendSysMsg(p, "Este robô é de "+r.Owner+".")
		return
	}
	w.send(p, w.robotMsg(tx, ty, r))
	w.sendChestState(p, tx, ty)
}

// showRobot updates the window of an owner who is standing by the base.
func (w *World) showRobot(tx, ty int) {
	r := w.robots[[2]int{tx, ty}]
	x, y := tileCenter(tx, ty)
	for _, p := range w.players {
		if p.Name == r.Owner && !p.Away && near(p.X, p.Y, x, y, MineRange+24) {
			w.sendChestStateAs(p, tx, ty, true)
		}
	}
}

// trySetRobot gives a robot its job, from its base or through the network.
func (w *World) trySetRobot(p *Player, a proto.Ask) {
	tx, ty, job := a.TX, a.TY, a.N
	r := w.robots[[2]int{tx, ty}]
	if r == nil || r.Owner != p.Name || p.Name == "" || !r.Smart && (job < 0 || job >= robotJobs) {
		return
	}
	x, y := tileCenter(tx, ty)
	close := near(p.X, p.Y, x, y, MineRange+16)
	if !close && !w.online(p) {
		return
	}
	if r.Smart {
		if !w.setAndroid(p, r, a) {
			return
		}
	} else {
		r.Job = uint8(job)
	}
	r.drop()
	r.lookAt, r.scanAt = time.Time{}, time.Time{}
	switch {
	case job == JobNone:
		r.state = RobotIdle
	case !w.powered(tx, ty):
		r.state = RobotNoPower
	default:
		r.state = RobotWorks
	}
	w.save("robot", spotKey(tx, ty), r)
	if close {
		w.sendRobot(p, tx, ty)
	} else {
		w.sendNet(p)
	}
}

func (w *World) visibleRobots(p *Player) []proto.RobotState {
	var out []proto.RobotState
	for at, r := range w.robots {
		if !near(r.X, r.Y, p.X, p.Y, 1500) {
			continue
		}
		if o := w.byName(r.Owner); r.state == RobotFollows && o != nil && w.flying(o) {
			continue // sitting beside its owner
		}
		out = append(out, proto.RobotState{ID: at[1]*100000 + at[0], X: math.Round(r.X*10) / 10, Y: math.Round(r.Y*10) / 10, Job: r.Job, Name: r.Name,
			Busy: r.has && !r.doneAt.IsZero(), Off: r.state == RobotNoPower || r.Job == JobNone})
	}
	return out
}
