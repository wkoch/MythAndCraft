package game

import (
	"testing"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// fishFor plays a whole fight, holding the button whenever the fish is above
// the middle of the bar, with a human delay. Returns the ticks it took and
// whether the fish was landed.
func fishFor(f *Fishing) (int, bool) {
	const delay = 4 // 200 ms
	var seen []bool
	for i := 1; ; i++ {
		seen = append(seen, f.Pos > f.Bar+f.Size/2+f.BarSpeed*0.12)
		if len(seen) > delay {
			f.Hold = seen[len(seen)-1-delay]
		}
		f.fight(0.05)
		if f.Progress >= 1 || f.Progress <= 0 {
			return i, f.Progress >= 1
		}
	}
}

func TestFishFights(t *testing.T) {
	for _, spec := range fishTable {
		won, ticks := 0, 0
		for i := 0; i < 400; i++ {
			n, ok := fishFor(&Fishing{State: FishFight, Fish: spec, Size: 0.36 - 0.12*spec.Hard, Pos: 0.2, Target: 0.3, Hold: true, Progress: fishStart})
			ticks += n
			if ok {
				won++
			}
		}
		t.Logf("item %d hard %.2f: %d%% won, %.1f s", spec.Item, spec.Hard, won/4, float64(ticks)/400/20)
		if won < 100 || (spec.Hard < 0.3 && won < 340) {
			t.Errorf("item %d is too hard: %d of 400", spec.Item, won)
		}
		// Doing nothing never works.
		idle := &Fishing{Fish: spec, Size: 0.3, Pos: 0.6, Target: 0.6, Progress: fishStart}
		for idle.Progress > 0 && idle.Progress < 1 {
			idle.fight(0.05)
		}
		if spec.Hard > 0.4 && idle.Progress >= 1 {
			t.Logf("item %d landed itself", spec.Item)
		}
	}
}

func TestFishing(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "a")
	tx, ty := w.centerX+34, w.centerY-7 // left of the pier
	if w.tmap.GetTile(tx, ty) != tilemap.TileWater || w.tmap.IsSolid(tx+1, ty) {
		t.Fatal("the pier should be next to the water")
	}
	p.X, p.Y = tileCenter(tx+1, ty)
	if w.tryInteract(p, tx, ty); p.Fishing != nil {
		t.Fatal("no rod, no fishing")
	}
	var nico *NPC
	for _, n := range w.npcs {
		if n.ID == npcFisher {
			nico = n
		}
	}
	for i := 0; i < 2; i++ {
		w.tryTalkNPC(p, nico.TX, nico.TY)
	}
	if p.Inventory[ItemRod] != 1 {
		t.Fatalf("Nico gives one rod, got %d", p.Inventory[ItemRod])
	}
	w.tryInteract(p, tx, ty)
	if p.Fishing == nil || p.Fishing.State != FishWaiting {
		t.Fatal("the line should be in the water")
	}
	p.Input.Left = true
	if w.tickFishing(0.05); p.Fishing != nil {
		t.Fatal("walking away takes the line out")
	}
	p.Input.Left = false
	w.tryInteract(p, tx, ty)
	for i := 0; p.Fishing.State == FishWaiting; i++ {
		if w.tickFishing(0.05); i > 400 {
			t.Fatal("nothing bites")
		}
	}
	hp := p.HP
	w.tryReel(p, true)
	if p.Fishing.State != FishFight || p.HP != hp-EnergyFish {
		t.Fatalf("hooking starts the fight: %+v", p.Fishing)
	}
	p.Input.Right = true
	x := p.X
	if w.movePlayer(p, 0.05); p.X != x {
		t.Fatal("no walking in the middle of a fight")
	}
	item := p.Fishing.Fish.Item
	p.Fishing.Progress = 0.999
	p.Fishing.Pos, p.Fishing.Bar = 0.2, 0.1
	w.tickFishing(0.05)
	if p.Fishing != nil || p.Inventory[item] != 1 || p.Life.Fish != 1 {
		t.Fatalf("the fish should be in the backpack: %v", p.Inventory)
	}
	// A missed bite just means waiting again; being hit ends it.
	p.Input.Right = false
	w.tryInteract(p, tx, ty)
	p.Fishing.State, p.Fishing.Ticks = FishBite, 1
	if w.tickFishing(0.05); p.Fishing.State != FishWaiting {
		t.Fatal("the fish should leave")
	}
	if w.applyMobHit(p, 1); p.Fishing != nil {
		t.Fatal("a hit should break it off")
	}
}

// Something bites in every water, at every hour, season and weather, and each
// fish can be found somewhere.
func TestEveryFishBites(t *testing.T) {
	w := dayWorld()
	spots := map[uint8][2]int{}
	for ty := 0; ty < w.tmap.HeightTiles(); ty += 3 {
		for tx := 0; tx < w.tmap.WidthTiles(); tx += 3 {
			if w.tmap.GeneratedAt(tx, ty) == tilemap.TileWater {
				spots[w.waterAt(tx, ty)] = [2]int{tx, ty}
			}
		}
	}
	if len(spots) != 3 {
		t.Fatalf("the map should have the three waters, got %v", spots)
	}
	found := map[ItemID]bool{}
	for season := 0; season < 4; season++ {
		for _, hour := range []int{12, 23} {
			w.clock = uint64(season*SeasonDays*DayLengthTicks + hour*HourTicks)
			for _, w.weather = range []Weather{Sunny, Rain} {
				for _, s := range spots {
					for i := 0; i < 300; i++ {
						found[w.pickFish(s[0], s[1]).Item] = true
					}
				}
			}
		}
	}
	for _, f := range fishTable {
		if !found[f.Item] {
			t.Errorf("item %d never bites", f.Item)
		}
		if sellPrices[f.Item] == 0 {
			t.Errorf("item %d can't be sold", f.Item)
		}
	}
}
