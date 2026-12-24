package game

import (
	"container/heap"
	"math"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// The residents' routine: who is where at each hour, and how they walk there.

// Facing and Doing are stable wire identifiers.
type Facing uint8

const (
	FaceDown  Facing = 0
	FaceUp    Facing = 1
	FaceLeft  Facing = 2
	FaceRight Facing = 3
)

type Doing uint8

const (
	DoNothing Doing = 0
	DoSmith   Doing = 1
	DoWater   Doing = 2
	DoFish    Doing = 3
	DoSaw     Doing = 4
)

const (
	npcSpeed        = 78.0 // px/s, a calm walk
	npcRefreshTicks = 20
	talkTicks       = 300 // they stay this long after each word
	npcStagger      = 45  // ticks between one resident leaving and the next
)

// spot is a tile and what is done there. It is relative to the map center or,
// in a place that has one, to the corner of the room.
type spot struct {
	X, Y int
	Face Facing
	Do   Doing
}

// place is a stop of the routine. Whoever goes there moves between its spots,
// except on the square, where each resident has their own (by ID).
type place struct {
	Label   string // where someone is, as the client shows it
	Leisure bool   // nobody goes when it rains or snows
	In      BuildingKind
	Spots   []spot
}

const (
	placeHome   = "home"
	placeSquare = "square"
)

var places = map[string]place{
	"hall": {Label: "na prefeitura", In: BuildingHall, Spots: []spot{{6, 2, FaceDown, 0}, {6, 2, FaceDown, 0}, {2, 2, FaceUp, 0}}},
	"market": {Label: "no mercado", In: BuildingMarket, Spots: []spot{{9, 2, FaceDown, 0}, {9, 2, FaceDown, 0}, {9, 2, FaceDown, 0},
		{3, 2, FaceUp, 0}}},
	"hospital": {Label: "no hospital", In: BuildingHospital, Spots: []spot{{2, 2, FaceDown, 0}, {2, 2, FaceDown, 0}, {10, 3, FaceRight, 0},
		{2, 2, FaceUp, 0}, {10, 5, FaceLeft, 0}}},
	"carpentry": {Label: "na carpintaria", In: BuildingCarpenter, Spots: []spot{{4, 3, FaceRight, DoSaw}, {4, 3, FaceRight, DoSaw},
		{7, 5, FaceRight, DoSmith}}},
	"garden": {Label: "na horta", Leisure: true, Spots: []spot{{-37, -11, FaceUp, DoWater}, {-33, -11, FaceDown, DoWater},
		{-30, -9, FaceUp, DoWater}, {-38, -9, FaceUp, DoWater}, {-34, -7, FaceDown, 0}}},
	"pier":  {Label: "pescando no lago", Spots: []spot{{35, -7, FaceLeft, DoFish}}},
	"forge": {Label: "na forja", In: BuildingForge, Spots: []spot{{4, 3, FaceRight, DoSmith}, {4, 3, FaceRight, DoSmith}, {4, 2, FaceUp, 0}}},

	"streets": {Label: "passeando pela cidade", Leisure: true, Spots: []spot{{-15, 0, FaceDown, 0}, {-26, -2, FaceUp, 0},
		{-1, 10, FaceDown, 0}, {17, 1, FaceDown, 0}}},
	"visits":    {Label: "visitando pacientes", Spots: []spot{{-11, -16, FaceUp, 0}, {-21, -16, FaceUp, 0}, {9, -16, FaceUp, 0}}},
	"shopping1": {Label: "fazendo compras", In: BuildingMarket, Spots: []spot{{5, 2, FaceUp, 0}, {3, 5, FaceRight, 0}}},
	"shopping2": {Label: "vendendo peixe no mercado", In: BuildingMarket, Spots: []spot{{8, 4, FaceUp, 0}}},
	"lake1":     {Label: "na beira do lago", Leisure: true, Spots: []spot{{33, -5, FaceUp, 0}}},
	"lake2":     {Label: "na beira do lago", Leisure: true, Spots: []spot{{38, -5, FaceUp, 0}}},
	"lake3":     {Label: "na beira do lago", Leisure: true, Spots: []spot{{36, -6, FaceLeft, 0}}},

	placeSquare: {Label: "na praça", Leisure: true, Spots: []spot{{-4, -6, FaceRight, 0}, {3, -6, FaceLeft, 0}, {-4, -4, FaceLeft, 0},
		{0, -3, FaceRight, 0}, {-2, -4, FaceDown, 0}, {-6, -4, FaceRight, 0}, {2, -3, FaceLeft, 0}}},
}

// homes is where each resident lives: behind a door in the room where they
// work. Dona Flora lives with her son, the doctor; Seu Nico with his daughter
// Rosa.
var homes = map[int]BuildingKind{
	npcMayor: BuildingHall, npcMerchant: BuildingMarket, npcDoctor: BuildingHospital, npcCarpenter: BuildingCarpenter,
	npcGardener: BuildingHospital, npcFisher: BuildingForge, npcSmith: BuildingForge,
}

// HomeOf returns the pixel center of the floor in front of an NPC's door.
func (w *World) HomeOf(npc int) (x, y float64) {
	at := w.publicBuilding(homes[npc]).Room.Home
	return tileCenter(at[0], at[1])
}

// tileOf turns a spot of a place into a tile of the map.
func (w *World) tileOf(at string, s spot) (tx, ty int) {
	if in := places[at].In; in != 0 {
		r := w.publicBuilding(in).Room
		return r.TX + s.X, r.TY + s.Y
	}
	return w.centerX + s.X, w.centerY + s.Y
}

type stop struct {
	Hour  int
	Place string
}

// routines lists each resident's stops, by hour. Before the first they are at
// home.
var routines = map[int][]stop{
	npcMayor:     {{6, "hall"}, {10, "streets"}, {12, placeSquare}, {13, "hall"}, {16, "streets"}, {18, placeSquare}, {20, placeHome}},
	npcMerchant:  {{6, "market"}, {12, placeSquare}, {13, "market"}, {18, "lake1"}, {20, placeHome}},
	npcDoctor:    {{6, "hospital"}, {10, "visits"}, {12, placeSquare}, {13, "hospital"}, {18, placeSquare}, {20, placeHome}},
	npcCarpenter: {{6, "carpentry"}, {12, placeSquare}, {13, "carpentry"}, {17, "lake2"}, {20, placeHome}},
	npcGardener:  {{6, "garden"}, {12, placeSquare}, {13, "garden"}, {17, "shopping1"}, {18, placeSquare}, {20, placeHome}},
	npcFisher:    {{6, "pier"}, {16, "shopping2"}, {17, "pier"}, {18, placeSquare}, {20, placeHome}},
	npcSmith:     {{6, "forge"}, {12, "lake3"}, {13, "forge"}, {18, placeSquare}, {21, placeHome}},
}

// isSunday: the last day of each season's week is for the square.
func (w *World) isSunday() bool { return w.Day()%SeasonDays == 0 }

// routineOf returns the place where a resident should be now. They leave a
// few seconds apart.
func (w *World) routineOf(n *NPC) string {
	hour := int((w.clock + DayLengthTicks - uint64(n.ID*npcStagger)) % DayLengthTicks / HourTicks)
	at := placeHome
	for _, s := range routines[n.ID] {
		if hour >= s.Hour {
			at = s.Place
		}
	}
	// On the last day of the season it ends with the night of the lanterns.
	if w.isSunday() && (at != placeHome && hour >= 12 || hour >= 19) && hour < 21 {
		at = placeSquare
	}
	if w.weather == Storm || places[at].Leisure && (w.weather.wet() || w.weather == Snowfall) {
		at = placeHome
	}
	return at
}

// spotOf returns where in a place a resident stands now, as a tile of the map.
func (w *World) spotOf(n *NPC, at string) spot {
	if at == placeHome {
		home := w.publicBuilding(homes[n.ID]).Room.Home
		return spot{X: home[0], Y: home[1]}
	}
	spots := places[at].Spots
	i := int(w.clock/(HourTicks/2)) % len(spots)
	if at == placeSquare {
		i = n.ID - 1
	}
	s := spots[i]
	s.X, s.Y = w.tileOf(at, s)
	return s
}

// whereIs says where a resident is, for the players' list.
func (w *World) whereIs(n *NPC) string {
	switch {
	case n.Inside && w.asleep():
		return "dormindo"
	case n.Inside:
		return "em casa"
	case n.place == placeHome:
		return "indo para casa"
	}
	return places[n.place].Label
}

// placeNPCs puts everyone where the clock wants them, without walking.
func (w *World) placeNPCs() {
	for _, n := range w.npcs {
		n.place = w.routineOf(n)
		n.goal = w.spotOf(n, n.place)
		n.path = nil
		n.standAt(n.goal.X, n.goal.Y)
		n.arrive()
	}
}

func (n *NPC) arrive() {
	n.Face, n.Doing, n.Inside = n.goal.Face, n.goal.Do, n.place == placeHome
}

// tickNPCs moves the residents by one tick.
func (w *World) tickNPCs(dt float64) {
	for _, n := range w.npcs {
		w.tickNPC(n, dt)
		now := npcVisible{n.X, n.Y, n.Face, n.Doing, n.Inside}
		n.moved = now != n.sent
		n.warped = w.levelOf(now.x, now.y) != w.levelOf(n.sent.x, n.sent.y)
		n.sent = now
	}
}

func (w *World) tickNPC(n *NPC, dt float64) {
	if w.tickCount < n.busy {
		n.Doing = DoNothing
		return
	}
	if at := w.routineOf(n); at != n.place || w.spotOf(n, at) != n.goal {
		n.place, n.goal = at, w.spotOf(n, at)
		to := [2]int{n.goal.X, n.goal.Y}
		n.path = w.walkway([2]int{n.TX, n.TY}, to)
		n.Inside, n.Doing = false, DoNothing
		if n.path == nil {
			n.standAt(to[0], to[1]) // no way there: shouldn't happen in the city
		}
	}
	for step := npcSpeed * dt; step > 0 && len(n.path) > 0; {
		x, y := tileCenter(n.path[0][0], n.path[0][1])
		dx, dy := x-n.X, y-n.Y
		d := math.Hypot(dx, dy)
		if d > 2*tilemap.TileSize { // the other side of a doorway
			n.standAt(n.path[0][0], n.path[0][1])
			n.path = n.path[1:]
			continue
		}
		switch {
		case math.Abs(dx) > math.Abs(dy) && dx < 0:
			n.Face = FaceLeft
		case math.Abs(dx) > math.Abs(dy):
			n.Face = FaceRight
		case dy < 0:
			n.Face = FaceUp
		case dy > 0:
			n.Face = FaceDown
		}
		if d > step {
			n.X += dx / d * step
			n.Y += dy / d * step
			break
		}
		n.standAt(n.path[0][0], n.path[0][1])
		n.path = n.path[1:]
		step -= d
	}
	n.TX, n.TY = int(n.X)/tilemap.TileSize, int(n.Y)/tilemap.TileSize
	if len(n.path) == 0 {
		n.arrive()
	}
}

// --- Finding the way ---

// stepCost is how much residents avoid walking on a tile: they like the
// pavement, and never cut through walls or other people's houses. 0 = no way.
func (w *World) stepCost(tx, ty int) int {
	if w.tmap.IsSolid(tx, ty) {
		return 0
	}
	if _, ok := w.doors[[2]int{tx, ty}]; ok || w.buildingAround(tx, ty) != nil {
		return 5
	}
	x, y := tx-w.centerX, ty-w.centerY
	if x < cityMinX || x > cityMaxX || y < cityMinY || y > cityMaxY {
		return 0
	}
	for _, b := range w.buildings {
		if b.contains(tx, ty) {
			return 0
		}
	}
	switch w.tmap.GetTile(tx, ty) {
	case tilemap.TilePath:
		return 2
	case tilemap.TileSoil:
		return 9
	}
	return 5
}

type node struct {
	at   [2]int
	cost int
}

type nodeQueue []node

func (q nodeQueue) Len() int           { return len(q) }
func (q nodeQueue) Less(i, j int) bool { return q[i].cost < q[j].cost }
func (q nodeQueue) Swap(i, j int)      { q[i], q[j] = q[j], q[i] }
func (q *nodeQueue) Push(x any)        { *q = append(*q, x.(node)) }
func (q *nodeQueue) Pop() any {
	old := *q
	n := old[len(old)-1]
	*q = old[:len(old)-1]
	return n
}

var sides = [4][2]int{{0, 1}, {1, 0}, {0, -1}, {-1, 0}}

// nextTo lists the tiles one step away: the four sides, in order, and then the
// other side of a doorway.
func (w *World) nextTo(at [2]int) [][2]int {
	out := make([][2]int, 0, 5)
	for _, d := range sides {
		out = append(out, [2]int{at[0] + d[0], at[1] + d[1]})
	}
	if to, ok := w.doors[at]; ok {
		out = append(out, to)
	}
	return out
}

// walkway finds the easiest way between two tiles of the city, without the
// first one. Returns nil if there is none.
func (w *World) walkway(from, to [2]int) [][2]int {
	// Costs are measured from the destination, so the way can be read off
	// forwards.
	cost := map[[2]int]int{to: 0}
	done := map[[2]int]bool{}
	for q := (nodeQueue{{to, 0}}); len(q) > 0; {
		n := heap.Pop(&q).(node)
		if done[n.at] {
			continue
		}
		done[n.at] = true
		if n.at == from {
			break
		}
		step := max(1, w.stepCost(n.at[0], n.at[1]))
		for _, next := range w.nextTo(n.at) {
			if next != from && w.stepCost(next[0], next[1]) == 0 {
				continue
			}
			if c, ok := cost[next]; !ok || n.cost+step < c {
				cost[next] = n.cost + step
				heap.Push(&q, node{next, n.cost + step})
			}
		}
	}
	if !done[from] {
		return nil
	}
	path := [][2]int{}
	dir := 0
	for at := from; at != to; {
		// Keep going straight while that is as good as turning.
		best, around := -1, w.nextTo(at)
		for i := range around {
			k := i
			if i < 4 {
				k = (dir + i) % 4
			}
			next := around[k]
			if !done[next] || cost[next]+max(1, w.stepCost(next[0], next[1])) != cost[at] {
				continue
			}
			best = k
			break
		}
		if best < 0 {
			return nil
		}
		if at = around[best]; best < 4 {
			dir = best
		}
		path = append(path, at)
	}
	return path
}
