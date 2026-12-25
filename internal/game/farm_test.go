package game

import (
	"testing"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// The night goes by twice as fast as the day, and skips nothing.
func TestNightIsShort(t *testing.T) {
	w := testWorld()
	count := func(from uint64, ticks int) uint64 {
		setHour(w, from)
		start := w.clock
		for range ticks {
			w.tickClock()
		}
		return w.clock - start
	}
	if day, night := count(10, HourTicks), count(22, HourTicks); day != HourTicks || night != NightPace*HourTicks {
		t.Fatalf("a day hour runs %d and a night hour %d", day, night)
	}
	setHour(w, 23)
	w.clock++ // an odd one, that could jump over the exact time of dawn
	before := w.Day()
	want := w.after(8 * HourTicks)
	for range 8 * HourTicks {
		w.tickClock()
	}
	if w.Day() != before+1 || w.clock != want {
		t.Fatalf("day %d after day %d, clock %d, want %d", w.Day(), before, w.clock, want)
	}
}

// Whatever people put in their home is still there when it grows, and comes
// back when it is taken down.
func TestFurnitureStays(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	tx, ty := away(w, p)
	p.X, p.Y = tileCenter(tx, ty+1)
	p.Inventory = map[ItemID]int{ItemTent: 1}
	w.tryPlace(p, tx, ty, ItemTent)
	for _, s := range homeSpecs {
		p.Life.Known = append(p.Life.Known, s.Know)
	}
	grow := func() {
		for _, c := range homeSpecs[w.homeOf("ana").Level+1].Cost {
			p.Inventory[c.Item] = c.Count
		}
		w.tryGrowHome(p)
	}
	grow()
	things := map[[2]int]ItemID{{tx - 1, ty - 1}: ItemChest, {tx + 1, ty - 1}: ItemScribeDesk, {tx, ty - 2}: ItemBookcase}
	p.X, p.Y = tileCenter(tx, ty)
	for at, item := range things {
		p.Inventory[item] = 1
		if w.tryPlace(p, at[0], at[1], item); w.tmap.GetTile(at[0], at[1]) != placeTable[item] {
			t.Fatal("could not furnish", item)
		}
	}
	chest := w.containers[ContainerKey{tx - 1, ty - 1}]
	chest.Inventory[ItemIronBar] = 9
	for l := 3; l < len(homeSpecs); l++ {
		if grow(); w.homeOf("ana").Level != l {
			t.Fatalf("level %d, want %d", w.homeOf("ana").Level, l)
		}
		for at, item := range things {
			if w.tmap.GetTile(at[0], at[1]) != placeTable[item] {
				t.Fatalf("level %d ate a %d", l, item)
			}
		}
		if w.containers[ContainerKey{tx - 1, ty - 1}] != chest || chest.Inventory[ItemIronBar] != 9 {
			t.Fatal("what was in the chest is gone")
		}
	}
	p.Inventory = map[ItemID]int{}
	p.X, p.Y = tileCenter(tx, ty)
	w.tryLeaveHome(p)
	for _, item := range things {
		if p.Inventory[item] != 1 {
			t.Fatalf("%d did not come back: %v", item, p.Inventory)
		}
	}
	bars := p.Inventory[ItemIronBar]
	for _, g := range w.ground {
		if g.Item == ItemIronBar {
			bars += g.Count
		}
	}
	if bars < 9 {
		t.Fatal("the chest was lost with what it had")
	}
}

// Chests that older versions erased come back with what they had.
func TestLostChestsAreFound(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	tx, ty := away(w, p)
	w.raise(&Home{ID: 500, Owner: "ana", TX: tx, TY: ty, Level: 4}, nil)
	in, out := [2]int{tx + 1, ty - 1}, [2]int{tx + 9, ty}
	w.containers[ContainerKey{in[0], in[1]}] = newContainer(nil)
	w.containers[ContainerKey{out[0], out[1]}] = newContainer(map[ItemID]int{ItemWood: 3})
	w.Open()
	for _, at := range [][2]int{in, out} {
		if w.tmap.GetTile(at[0], at[1]) != tilemap.TileChest {
			t.Fatal("still lost at", at)
		}
	}
}
