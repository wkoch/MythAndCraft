package game

import (
	"slices"
	"testing"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// mineReach counts the tiles of a floor someone with a pickaxe can get to.
func mineReach(w *World, floor int, blocked func(tilemap.Tile) bool) map[[2]int]bool {
	up := w.mine[floor].Up
	start := [2]int{up[0], up[1] + 1}
	seen, queue := map[[2]int]bool{start: true}, [][2]int{start}
	for len(queue) > 0 {
		c := queue[0]
		queue = queue[1:]
		for _, d := range [][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}} {
			n := [2]int{c[0] + d[0], c[1] + d[1]}
			if !seen[n] {
				seen[n] = true
				if !blocked(w.tmap.GetTile(n[0], n[1])) {
					queue = append(queue, n)
				}
			}
		}
	}
	return seen
}

func TestMineFloors(t *testing.T) {
	w := dayWorld()
	ores := map[tilemap.Tile]int{}
	for round := 0; round < 12; round++ {
		for f := 1; f <= MineFloors; f++ {
			w.digFloor(f)
			l := w.mine[f]
			ox, oy := w.floorOrigin(f)
			if w.floorOfTile(ox, oy) != f || w.floorOfTile(ox+floorSide-1, oy+floorSide-1) != f {
				t.Fatalf("floor %d is not where it should be", f)
			}
			if w.tmap.GetTile(l.Up[0], l.Up[1]) != tilemap.TileLadderUp || w.tmap.IsSolid(l.Up[0], l.Up[1]+1) {
				t.Fatalf("floor %d: nowhere to arrive", f)
			}
			reach := mineReach(w, f, func(t tilemap.Tile) bool { return t.IsSolid() && t.HP() == 0 })
			if f < MineFloors && !reach[l.Down] {
				t.Fatalf("floor %d: the way down can't be reached", f)
			}
			open := 0
			for y := 0; y < floorSide; y++ {
				for x := 0; x < floorSide; x++ {
					tl := w.tmap.GetTile(ox+x, oy+y)
					if tl == tilemap.TileCaveWall {
						continue
					}
					open++
					if min(x, y, floorSide-1-x, floorSide-1-y) < floorRock {
						t.Fatalf("floor %d is open at its border", f)
					}
					if !reach[[2]int{ox + x, oy + y}] {
						t.Fatalf("floor %d: %d,%d is cut off", f, x, y)
					}
					if tl.IsOre() {
						ores[tl]++
						if tl == tilemap.TileGoldOre && f <= 10 {
							t.Fatalf("gold on floor %d", f)
						}
					}
				}
			}
			if open < 250 {
				t.Fatalf("floor %d has only %d tiles", f, open)
			}
		}
	}
	for tl := tilemap.TileCoal; tl <= tilemap.TileDiamond; tl++ {
		if ores[tl] == 0 {
			t.Errorf("no tile %d in any floor", tl)
		}
	}
	t.Logf("ores per floor: %v / 180", ores)
	for _, m := range w.mobs {
		if w.levelOf(m.X, m.Y) == 0 {
			t.Fatal("a mine monster on the surface")
		}
	}
}

func TestMineTrip(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "a")
	door := w.mineDoor
	if w.tryMineGo(p, 1); w.levelOf(p.X, p.Y) != 0 {
		t.Fatal("the mine is entered by its door")
	}
	p.X, p.Y = tileCenter(door[0], door[1]+1)
	if tilemap.SolidAt(w.tmap, p.X, p.Y, p.W, p.H) {
		t.Fatal("no room in front of the mine")
	}
	if got := w.floorChoices(p); !slices.Equal(got, []int{1}) {
		t.Fatalf("a first visit starts at floor 1, got %v", got)
	}
	if w.tryMineGo(p, 5); w.levelOf(p.X, p.Y) != 0 {
		t.Fatal("no shortcut before getting there")
	}
	p.Vehicle = VehicleHorse
	w.tryMineGo(p, 1)
	if w.levelOf(p.X, p.Y) != 1 || p.Vehicle != VehicleNone {
		t.Fatal("should be on floor 1, on foot")
	}
	for f := 2; f <= 6; f++ {
		d := w.mine[f-1].Down
		p.X, p.Y = tileCenter(d[0], d[1]+1)
		if w.tryInteract(p, d[0], d[1]); w.levelOf(p.X, p.Y) != f {
			t.Fatalf("the ladder should lead to floor %d", f)
		}
	}
	if got := w.floorChoices(p); !slices.Equal(got, []int{0, 1, 5}) {
		t.Fatalf("choices on floor 6: %v", got)
	}

	// Someone who comes along finds the same floor; an empty one is dug again.
	q := joinAndGet(t, w, "b")
	at := w.mine[6].At
	w.clock += 2 * floorTicks
	if w.enterFloor(q, 6); w.mine[6].At != at {
		t.Fatal("a floor with people on it must stay")
	}
	w.enterFloor(p, 0)
	w.enterFloor(q, 0)
	w.shipChunks(q)
	if w.enterFloor(q, 6); w.mine[6].At == at {
		t.Fatal("an empty floor should be dug again")
	}
	for key := range q.Sent {
		if key.CY >= w.tmap.HeightChunks {
			t.Fatal("the old floor's chunks should be sent again")
		}
	}

	// Coming back underground after a break starts at the ladder.
	w2 := dayWorld()
	resp := make(chan *Player, 1)
	joinCmd{JoinParams{Name: "b", HasSaved: true, X: q.X + 300, Y: q.Y, Life: `{"goal":3}`}, resp}.apply(w2)
	r := <-resp
	if w2.levelOf(r.X, r.Y) != 6 || tilemap.SolidAt(w2.tmap, r.X, r.Y, r.W, r.H) {
		t.Fatalf("should be on floor 6, is on %d", w2.levelOf(r.X, r.Y))
	}
	if r.Life.Goal != 4 || r.Life.Story != storyVersion {
		t.Fatalf("an old goal should move: %+v", r.Life)
	}
}

func TestMining(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "a")
	w.enterFloor(p, 6)
	clear(w.mobs)
	tx, ty := int(p.X)/32, int(p.Y)/32+1
	mine := func(tl tilemap.Tile, ticks int) bool {
		w.tmap.SetTile(tx, ty, tl)
		p.Input = Input{Mine: true, MineX: tx, MineY: ty}
		for i := 0; i < ticks; i++ {
			w.processMining(p)
		}
		p.Input = Input{}
		w.processMining(p)
		return w.tmap.GetTile(tx, ty) == tilemap.TileCave
	}
	if mine(tilemap.TileCaveWall, 500) {
		t.Fatal("the cave wall must hold")
	}
	p.Inventory[ItemStonePickaxe] = 1
	if !mine(tilemap.TileCoal, 100) || p.Inventory[ItemCoal] < 1 || p.XP == 0 {
		t.Fatalf("coal: %v", p.Inventory)
	}
	if mine(tilemap.TileIronOre, 500) {
		t.Fatal("iron needs a copper pickaxe")
	}
	p.Inventory[ItemCopperPickaxe] = 1
	if !mine(tilemap.TileIronOre, 100) || mine(tilemap.TileGoldOre, 500) {
		t.Fatal("copper breaks iron but not gold")
	}
	p.Inventory[ItemWood] = 1
	if w.tryPlace(p, tx, ty+1, ItemWood); p.Inventory[ItemWood] != 1 {
		t.Fatal("nothing can be built underground")
	}

	// Bars and tools are made at the forge only.
	p.Inventory[ItemCopperOre], p.Inventory[ItemCoal] = 3, 1
	if w.tryCraft(p, 15); p.Inventory[ItemCopperBar] != 0 {
		t.Fatal("no smelting without a forge")
	}
	p.X, p.Y = tileCenter(w.forgeTiles[1][0], w.forgeTiles[1][1]+1)
	if w.tryCraft(p, 15); p.Inventory[ItemCopperBar] != 1 {
		t.Fatal("the forge should make a bar")
	}
}

// The world keeps running with people above and below at the same time.
func TestSurfaceAndMineTogether(t *testing.T) {
	w := dayWorld()
	a, b := joinAndGet(t, w, "a"), joinAndGet(t, w, "b")
	w.enterFloor(a, 3)
	b.X, b.Y = tileCenter(80, w.tmap.HeightTiles()-10) // bottom edge of the land
	setHour(w, 23)
	w.weather = Storm
	for i := 0; i < 1200; i++ {
		a.HP, b.HP = 100, 100
		w.tick()
		for _, p := range []*Player{a, b} {
			for len(p.Outbound) > 0 {
				<-p.Outbound
			}
		}
	}
	for key := range b.Sent {
		if key.CY >= w.tmap.HeightChunks {
			t.Fatal("the surface must not see the mine")
		}
	}
	for key := range a.Sent {
		if key.CY < w.tmap.HeightChunks && w.levelOf(a.X, a.Y) == 3 {
			// Chunks around the bed where the player woke up are fine; none
			// may come from the bottom edge.
			if key.CY >= w.tmap.HeightChunks-VisRadius {
				t.Fatal("the mine must not see the surface")
			}
		}
	}
	for _, bo := range w.bolts {
		if w.levelOf(bo.X, bo.Y) > 0 {
			t.Fatal("lightning underground")
		}
	}
	for _, m := range w.mobs {
		if l := w.levelOf(m.X, m.Y); l > 0 && nightBeast[m.Type] {
			t.Fatal("night animals underground")
		}
	}
	if len(w.playerList(3)) != 1 {
		t.Fatal("player a should still be on floor 3")
	}
}
