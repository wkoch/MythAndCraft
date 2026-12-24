package game

import (
	"slices"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// The mine: MineFloors caves, one below the other, entered from the city.
// They live in extra rows of the map under the surface, side by side with
// thick rock in between, and people move between them by ladder. A floor is
// dug again, with new ores and monsters, when someone enters it a while after
// the last time and nobody else is there. Nothing underground is saved.

const (
	MineFloors = 15

	floorSide  = 2 * tilemap.ChunkSize // tiles
	floorRock  = 10                    // solid border of each floor
	floorTicks = 6 * HourTicks         // before a floor can be dug again
)

// mineLevel is one floor. Up is the ladder people arrive by; Down leads to
// the next floor and is unused on the last one.
type mineLevel struct {
	Dug      bool
	At       uint64 // clock
	Up, Down [2]int
}

type tileWeight struct {
	tile   tilemap.Tile
	weight int
}

// mineTiers says what each five floors hold.
var mineTiers = [3]struct {
	ores []tileWeight
	mobs []mobWeight
}{
	{[]tileWeight{{tilemap.TileCopperOre, 60}, {tilemap.TileCoal, 36}, {tilemap.TileAmethyst, 4}},
		[]mobWeight{{MobSlime, 0.5}, {MobBat, 0.5}}},
	{[]tileWeight{{tilemap.TileIronOre, 52}, {tilemap.TileCoal, 26}, {tilemap.TileCopperOre, 16}, {tilemap.TileAmethyst, 6}},
		[]mobWeight{{MobBat, 0.35}, {MobSkeleton, 0.35}, {MobGolem, 0.2}, {MobSlime, 0.1}}},
	{[]tileWeight{{tilemap.TileGoldOre, 50}, {tilemap.TileIronOre, 20}, {tilemap.TileCoal, 22}, {tilemap.TileAmethyst, 6}, {tilemap.TileDiamond, 2}},
		[]mobWeight{{MobGolem, 0.35}, {MobSkeleton, 0.3}, {MobGhost, 0.25}, {MobBat, 0.1}}},
}

var oreXPTable = map[tilemap.Tile]int{
	tilemap.TileCoal:      1,
	tilemap.TileCopperOre: 2,
	tilemap.TileIronOre:   3,
	tilemap.TileGoldOre:   5,
	tilemap.TileAmethyst:  6,
	tilemap.TileDiamond:   20,
}

func mineTier(floor int) int { return min((floor-1)/5, len(mineTiers)-1) }

// mineColumns is how many floors fit side by side.
func (w *World) mineColumns() int { return max(1, w.tmap.WidthTiles()/floorSide) }

// setupMine makes room under the surface, for the floors and the rooms.
func (w *World) setupMine() {
	cols := w.mineColumns()
	levels := MineFloors + len(roomPlans)
	w.tmap.DeepChunks = (levels + cols - 1) / cols * floorSide / tilemap.ChunkSize
}

// floorOfTile returns the mine floor a tile belongs to; 0 is the surface. Past
// MineFloors come the rooms of the city (rooms.go).
func (w *World) floorOfTile(tx, ty int) int {
	if ty < w.tmap.HeightTiles() {
		return 0
	}
	return (ty-w.tmap.HeightTiles())/floorSide*w.mineColumns() + tx/floorSide + 1
}

// levelOf is floorOfTile for a pixel position.
func (w *World) levelOf(x, y float64) int {
	return w.floorOfTile(int(x)/tilemap.TileSize, int(y)/tilemap.TileSize)
}

func (w *World) floorOrigin(floor int) (int, int) {
	cols := w.mineColumns()
	return (floor - 1) % cols * floorSide, w.tmap.HeightTiles() + (floor-1)/cols*floorSide
}

// digFloor carves a floor: round chambers joined by tunnels.
func (w *World) digFloor(floor int) {
	ox, oy := w.floorOrigin(floor)
	var open [floorSide][floorSide]bool // [y][x]
	carve := func(cx, cy, rx, ry float64) {
		for y := floorRock; y < floorSide-floorRock; y++ {
			for x := floorRock; x < floorSide-floorRock; x++ {
				dx, dy := (float64(x)-cx)/rx, (float64(y)-cy)/ry
				if dx*dx+dy*dy <= 1 {
					open[y][x] = true
				}
			}
		}
	}
	type spot struct{ x, y int }
	rooms := make([]spot, 6+mobRNG.Intn(3))
	for i := range rooms {
		// The best of a few tries keeps chambers apart.
		best := -1
		for try := 0; try < 12; try++ {
			c := spot{floorRock + 5 + mobRNG.Intn(floorSide-2*floorRock-10), floorRock + 5 + mobRNG.Intn(floorSide-2*floorRock-10)}
			d := 1 << 20
			for _, r := range rooms[:i] {
				d = min(d, (r.x-c.x)*(r.x-c.x)+(r.y-c.y)*(r.y-c.y))
			}
			if d > best {
				best, rooms[i] = d, c
			}
		}
		carve(float64(rooms[i].x), float64(rooms[i].y), 4+mobRNG.Float64()*3, 3.5+mobRNG.Float64()*2.5)
		if i > 0 {
			// Tunnel from the closest chamber, first along one axis.
			from := rooms[0]
			for _, r := range rooms[1:i] {
				if (r.x-rooms[i].x)*(r.x-rooms[i].x)+(r.y-rooms[i].y)*(r.y-rooms[i].y) <
					(from.x-rooms[i].x)*(from.x-rooms[i].x)+(from.y-rooms[i].y)*(from.y-rooms[i].y) {
					from = r
				}
			}
			for from != rooms[i] {
				carve(float64(from.x), float64(from.y), 1.7, 1.7)
				dx, dy := rooms[i].x-from.x, rooms[i].y-from.y
				if dx != 0 && (dy == 0 || mobRNG.Intn(abs(dx)+abs(dy)) < abs(dx)) {
					from.x += dx / abs(dx)
				} else {
					from.y += dy / abs(dy)
				}
			}
		}
	}
	// The ladder up leans on the wall above the first chamber. The way down is
	// in the chamber farthest from it.
	up, down := rooms[0], rooms[0]
	for open[up.y-1][up.x] {
		up.y--
	}
	for _, r := range rooms {
		if (r.x-up.x)*(r.x-up.x)+(r.y-up.y)*(r.y-up.y) > (down.x-up.x)*(down.x-up.x)+(down.y-up.y)*(down.y-up.y) {
			down = r
		}
	}
	tier := mineTiers[mineTier(floor)]
	for y := 0; y < floorSide; y++ {
		for x := 0; x < floorSide; x++ {
			t := tilemap.TileCaveWall
			if open[y][x] {
				t = tilemap.TileCave
				clear := max(abs(x-up.x), abs(y-up.y)) <= 2 || max(abs(x-down.x), abs(y-down.y)) <= 1
				if r := mobRNG.Intn(100); !clear && r < 5 {
					t = pickTile(tier.ores)
				} else if !clear && r < 17 {
					t = tilemap.TileRock
				}
			}
			w.tmap.SetTile(ox+x, oy+y, t)
		}
	}
	l := &w.mine[floor]
	l.Dug, l.At = true, w.clock
	l.Up, l.Down = [2]int{ox + up.x, oy + up.y}, [2]int{ox + down.x, oy + down.y}
	w.tmap.SetTile(l.Up[0], l.Up[1], tilemap.TileLadderUp)
	if floor < MineFloors {
		w.tmap.SetTile(l.Down[0], l.Down[1], tilemap.TileLadderDown)
	}

	// Forget the old floor: its monsters, drops and the copies people have.
	for id, m := range w.mobs {
		if w.levelOf(m.X, m.Y) == floor {
			delete(w.mobs, id)
		}
	}
	for id, g := range w.ground {
		if w.levelOf(g.X, g.Y) == floor {
			delete(w.ground, id)
		}
	}
	for _, p := range w.players {
		for key := range p.Sent {
			if w.floorOfTile(key.CX*tilemap.ChunkSize, key.CY*tilemap.ChunkSize) == floor {
				delete(p.Sent, key)
			}
		}
	}
	for i := 0; i < 4+mineTier(floor); i++ {
		w.spawnMineMob(floor)
	}
}

func pickTile(list []tileWeight) tilemap.Tile {
	total := 0
	for _, e := range list {
		total += e.weight
	}
	r := mobRNG.Intn(total)
	for _, e := range list {
		if r -= e.weight; r < 0 {
			return e.tile
		}
	}
	return list[0].tile
}

func abs(n int) int { return max(n, -n) }

// spawnMineMob puts a monster on a free tile away from people and from where
// they arrive.
func (w *World) spawnMineMob(floor int) {
	ox, oy := w.floorOrigin(floor)
	ux, uy := tileCenter(w.mine[floor].Up[0], w.mine[floor].Up[1])
	for try := 0; try < 40; try++ {
		tx, ty := ox+mobRNG.Intn(floorSide), oy+mobRNG.Intn(floorSide)
		x, y := tileCenter(tx, ty)
		if w.tmap.IsSolid(tx, ty) || near(x, y, ux, uy, 260) {
			continue
		}
		kind := pickMobType(mineTiers[mineTier(floor)].mobs, mobRNG)
		if size := mobTypes[kind].Size; tilemap.SolidAt(w.tmap, x, y, size, size) {
			continue
		}
		if slices.ContainsFunc(w.playerList(floor), func(p *Player) bool { return near(p.X, p.Y, x, y, 300) }) {
			continue
		}
		w.nextMobID++
		w.mobs[w.nextMobID] = newMob(w.nextMobID, kind, x, y)
		return
	}
}

// playerList returns everyone on a floor; 0 is the surface.
func (w *World) playerList(floor int) []*Player {
	var out []*Player
	for _, p := range w.players {
		if w.levelOf(p.X, p.Y) == floor {
			out = append(out, p)
		}
	}
	return out
}

// spawnMineMobs keeps the floors with people on them dangerous.
func (w *World) spawnMineMobs() {
	people, mobs := map[int]int{}, map[int]int{}
	for _, p := range w.players {
		people[w.levelOf(p.X, p.Y)]++
	}
	for _, m := range w.mobs {
		mobs[w.levelOf(m.X, m.Y)]++
	}
	for f := 1; f <= MineFloors; f++ {
		if n := people[f]; n > 0 && mobs[f] < 3+mineTier(f)+n && mobRNG.Float64() < 0.12 {
			w.spawnMineMob(f)
		}
	}
}

// enterFloor moves a player to a floor, by its ladder; 0 is the city.
func (w *World) enterFloor(p *Player, floor int) {
	p.Vehicle, p.Sleep = VehicleNone, Awake
	p.MineActive, p.MineDamage = false, 0
	w.stopFishing(p)
	if floor == 0 {
		p.X, p.Y = tileCenter(w.mineDoor[0], w.mineDoor[1]+1)
		return
	}
	if l := &w.mine[floor]; !l.Dug || (w.clock-l.At >= floorTicks && len(w.playerList(floor)) == 0) {
		w.digFloor(floor)
	}
	p.X, p.Y = tileCenter(w.mine[floor].Up[0], w.mine[floor].Up[1]+1)
	p.Life.Deep = max(p.Life.Deep, floor)
}

// floorChoices lists where the ladder in front of a player leads: the surface,
// the floor above, and every fifth floor they have already reached.
func (w *World) floorChoices(p *Player) []int {
	here := w.levelOf(p.X, p.Y)
	out := []int{}
	for f := 0; f <= MineFloors; f++ {
		stop := f <= 1 || (f%5 == 0 && f <= p.Life.Deep)
		if f != here && (stop || f == here-1) {
			out = append(out, f)
		}
	}
	return out
}

func (w *World) sendMine(p *Player) {
	w.send(p, proto.Mine{T: proto.TypeMine, Here: w.levelOf(p.X, p.Y), Deepest: p.Life.Deep, Floors: w.floorChoices(p)})
}

// tryMineGo takes the ladder up, or the mine's entrance, to a floor.
func (w *World) tryMineGo(p *Player, floor int) {
	ladder := w.mineDoor
	if here := w.levelOf(p.X, p.Y); here > MineFloors {
		return
	} else if here > 0 {
		ladder = w.mine[here].Up
	}
	if w.nearTile(p, [][2]int{ladder}) && slices.Contains(w.floorChoices(p), floor) {
		w.enterFloor(p, floor)
	}
}

// mineOre pays for a broken ore; what it drops comes on top.
func (w *World) mineOre(p *Player, t tilemap.Tile) {
	w.awardXP(p, oreXPTable[t])
	gem := t == tilemap.TileAmethyst || t == tilemap.TileDiamond
	if !gem && mobRNG.Intn(100) < 35 {
		w.grantOrDrop(p, dropTable[t], 1, time.Now())
	}
}

type mineGoCmd struct {
	id    string
	floor int
}

func (c mineGoCmd) apply(w *World) {
	if p, ok := w.players[c.id]; ok {
		w.tryMineGo(p, c.floor)
	}
}

// MineGo takes the ladder in front of the player to a floor; 0 is the city.
func (w *World) MineGo(id string, floor int) { w.commands <- mineGoCmd{id, floor} }
