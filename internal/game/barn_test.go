package game

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// farmer is someone with a house and all a farm asks for.
func farmer(t *testing.T, w *World) (*Player, *Home) {
	t.Helper()
	p, h := clearing(t, w, "ana")
	p.Life.Known = append(p.Life.Known, KnowHut, KnowHouse, KnowTaming, KnowRanch, KnowHiring, KnowFarming)
	for h.Level < 3 {
		for _, c := range homeSpecs[h.Level+1].Cost {
			p.Inventory[c.Item] = c.Count
		}
		p.X, p.Y = tileCenter(h.TX, h.TY+1)
		w.tryGrowHome(p)
		h = w.homeOf("ana")
	}
	setHour(w, 9)
	return p, h
}

func raised(t *testing.T, w *World, p *Player, tx, ty int, item ItemID) *Barn {
	t.Helper()
	p.X, p.Y = tileCenter(tx, ty+1)
	p.Inventory[item]++
	w.tryPlace(p, tx, ty, item)
	b := w.barnAt(tx, ty)
	if b == nil {
		t.Fatalf("no building: %v", said(p, proto.TypeSysMsg))
	}
	return b
}

func runFarm(w *World, now *time.Time, seconds float64) {
	for range int(seconds * 20) {
		*now = now.Add(50 * ms)
		if w.tickCount++; w.tickCount%20 == 0 {
			w.tickBarns()
		}
		w.tickAnimals(0.05, *now)
		w.tickHands(0.05, *now)
	}
}

// Buildings need room on one's own land, and the home respects them.
func TestBarnPlaces(t *testing.T) {
	w := testWorld()
	p, h := farmer(t, w)
	try := func(tx, ty int) bool {
		p.X, p.Y = tileCenter(tx, ty+1)
		p.Inventory[ItemCoop] = 1
		w.tryPlace(p, tx, ty, ItemCoop)
		b := w.barnAt(tx, ty)
		if b != nil {
			w.tryRazeBarn(p, b)
		}
		return b != nil
	}
	if try(h.TX+4, h.TY) || try(h.zone.MaxTX+1, h.TY) || try(h.TX, h.TY+3) {
		t.Fatal("fits where it should not")
	}
	w.crops[CropKey{h.TX + 9, h.TY}] = &Crop{}
	w.tmap.SetTile(h.TX+9, h.TY, tilemap.CropTile(0, 0, false))
	if try(h.TX+9, h.TY+1) {
		t.Fatal("over a plant")
	}
	if !try(h.TX+8, h.TY+6) {
		t.Fatal("does not fit where it should", said(p, proto.TypeSysMsg))
	}
	if p.Inventory[ItemCoop] != 1 || w.tmap.GetTile(h.TX+8, h.TY+6) == tilemap.TileBuilding {
		t.Fatal("did not come back whole")
	}
	b := raised(t, w, p, h.TX+6, h.TY-1, ItemCoop)
	next := *h
	next.Level = 6
	if _, ok := w.homeFits(&next, h); ok {
		t.Fatal("the home grows over the coop")
	}
	p.X, p.Y = tileCenter(h.TX, h.TY+1)
	if w.tryLeaveHome(p); w.homeOf("ana") == nil {
		t.Fatal("left the farm behind")
	}
	data, _ := json.Marshal(b)
	w2 := testWorld()
	if err := w2.Restore("barn", spotKey(b.ID, 0), string(data)); err != nil || w2.barns[b.ID] == nil || w2.nextBarn != b.ID {
		t.Fatal(err)
	}
}

// Nobody is left inside the walls, not even who only touches them.
func TestBuildingMakesWay(t *testing.T) {
	w := testWorld()
	p, h := farmer(t, w)
	x, y := tileCenter(h.TX+8, h.TY+8)
	for _, at := range [][2]float64{{0, 0}, {0, 20}, {0, 27}, {62, -40}, {-62, 0}} {
		p.X, p.Y = x+at[0], y+at[1]
		p.Inventory[ItemCoop] = 1
		w.tryPlace(p, h.TX+8, h.TY+8, ItemCoop)
		b := w.barnAt(h.TX+8, h.TY+8)
		if b == nil || tilemap.SolidAt(w.tmap, p.X, p.Y, PlayerSize, PlayerSize) {
			t.Fatalf("stuck from %v: %v", at, b)
		}
		w.tryRazeBarn(p, b)
	}
}

// Hens move into the coop, lay in its nest, sleep inside and multiply.
func TestCoop(t *testing.T) {
	w := testWorld()
	p, h := farmer(t, w)
	now := time.Now()
	x, y := tileCenter(h.TX+8, h.TY+8)
	for range 2 {
		w.addAnimal(AnimalChicken, x, y, "ana")
	}
	w.addAnimal(AnimalCow, x, y, "ana")
	b := raised(t, w, p, h.TX+8, h.TY+5, ItemCoop)
	if len(b.Stock) != 2 {
		t.Fatalf("%d hens in", len(b.Stock))
	}
	c := w.containers[b.key()]
	runFarm(w, &now, 130)
	if c.Inventory[ItemEgg] != 2 {
		t.Fatalf("eggs: %v", c.Inventory)
	}
	c.Inventory[ItemWheat] = 20
	runFarm(w, &now, 121)
	if c.Inventory[ItemEgg] < 6 || c.Inventory[ItemWheat] != 18 {
		t.Fatalf("well fed: %v", c.Inventory)
	}
	setHour(w, 22)
	if runFarm(w, &now, 30); len(w.visibleAnimals(p)) != 1 {
		t.Fatalf("%d animals out at night", len(w.visibleAnimals(p)))
	}
	for range broodDays {
		w.clock += DayLengthTicks
		runFarm(w, &now, 2)
	}
	if len(b.Stock) != 3 {
		t.Fatalf("%d hens after some days", len(b.Stock))
	}
	setHour(w, 32)
	if runFarm(w, &now, 5); len(w.visibleAnimals(p)) != 4 {
		t.Fatalf("%d animals out by day", len(w.visibleAnimals(p)))
	}
	p.X, p.Y = b.front()
	p.Inventory = map[ItemID]int{}
	w.askBarn(p, proto.Ask{NPC: b.ID, N: BarnAskTake})
	if p.Inventory[ItemChicken] != 1 || len(b.Stock) != 2 || len(w.animals) != 3 {
		t.Fatalf("took %v, %d left", p.Inventory, len(b.Stock))
	}
	w.askBarn(p, proto.Ask{NPC: b.ID, N: BarnAskPut})
	if p.Inventory[ItemChicken] != 0 || len(b.Stock) != 3 {
		t.Fatal("did not go back")
	}
}

// Someone hired works the field and minds the animals, for a pay, by day.
func TestHands(t *testing.T) {
	w := testWorld()
	p, h := farmer(t, w)
	now := time.Now()
	granary := raised(t, w, p, h.TX-9, h.TY+4, ItemGranary)
	coop := raised(t, w, p, h.TX-9, h.TY+8, ItemCoop)
	b := raised(t, w, p, h.TX+9, h.TY+6, ItemLodging)
	w.askBarn(p, proto.Ask{NPC: b.ID, N: BarnAskHire, Count: 0})
	w.askBarn(p, proto.Ask{NPC: b.ID, N: BarnAskHire, Count: 0})
	w.askBarn(p, proto.Ask{NPC: b.ID, N: BarnAskHire, Count: 0})
	if len(b.Crew) != barnBeds || b.Crew[0].Name == b.Crew[1].Name {
		t.Fatalf("crew of %d", len(b.Crew))
	}
	field, keeper := b.Crew[0], b.Crew[1]
	order := func(d *Hand, job int) { w.askBarn(p, proto.Ask{NPC: b.ID, N: BarnAskJob, Count: d.ID, TX: job}) }
	order(field, JobField)
	order(keeper, JobAnimals)
	for i := range 6 {
		w.tmap.SetTile(h.TX-2+i, h.TY+7, tilemap.TileSoil)
	}
	store := w.containers[granary.key()]
	store.Inventory[ItemWheatSeed] = 6
	store.Inventory[ItemWheat] = 30
	x, y := coop.front()
	for range 3 {
		w.settle(coop, w.addAnimal(AnimalChicken, x, y, "ana"))
	}
	pet := w.adopt(p, PetCat, 0, x+20, y+20)
	pet.Stays, pet.Fed = true, 0
	store.Inventory[ItemMeat] = 1
	// Nobody works for nothing.
	runFarm(w, &now, 20)
	if len(w.crops) != 0 || field.state != HandUnpaid {
		t.Fatalf("worked unpaid: %d plants, state %d", len(w.crops), field.state)
	}
	pay := w.containers[b.key()]
	pay.Inventory[ItemCoin] = handCoins
	pay.Inventory[ItemBread] = 3
	runFarm(w, &now, 90)
	if len(w.crops) != 6 {
		t.Fatalf("%d plants, %+v", len(w.crops), field)
	}
	if pay.Inventory[ItemCoin] != 0 || pay.Inventory[ItemBread] != 1 {
		t.Fatalf("paid with %v", pay.Inventory)
	}
	if coop.Fed != w.Day() || pet.Fed != w.Day() || w.containers[coop.key()].Inventory[ItemWheat] == 0 {
		t.Fatalf("animals: coop %d, cat %d, %v", coop.Fed, pet.Fed, w.containers[coop.key()].Inventory)
	}
	for _, c := range w.crops {
		c.Grown = cropTypes[c.Kind].Grow
	}
	runFarm(w, &now, 200)
	if store.Inventory[ItemWheat] < 6 || store.Inventory[ItemEgg] == 0 {
		t.Fatalf("store: %v", store.Inventory)
	}
	setHour(w, 19)
	if runFarm(w, &now, 40); len(w.visibleHands(p)) != 0 {
		t.Fatal("still out at night")
	}
	w.askBarn(p, proto.Ask{NPC: b.ID, N: BarnAskRaze})
	if w.barns[b.ID] == nil {
		t.Fatal("took the roof from over them")
	}
	data, _ := json.Marshal(b)
	w2 := testWorld()
	if err := w2.Restore("barn", spotKey(b.ID, 0), string(data)); err != nil {
		t.Fatal(err)
	}
	if d := w2.barns[b.ID].Crew[0]; d.Name != field.Name || d.Job != JobField || d.Owner != "ana" || d.Look != field.Look {
		t.Fatalf("came back as %+v", d)
	}
}

// They walk around what is in the way.
func TestFarmWay(t *testing.T) {
	w := testWorld()
	_, h := farmer(t, w)
	from, to := [2]int{h.TX, h.TY + 4}, [2]int{h.TX, h.TY + 8}
	for x := h.TX - 3; x <= h.TX+3; x++ {
		w.tmap.SetTile(x, h.TY+6, tilemap.TileFence)
	}
	way := w.farmWay(h, from, to)
	if len(way) < 6 {
		t.Fatalf("through the fence: %v", way)
	}
	for _, at := range way {
		if w.tmap.IsSolid(at[0], at[1]) {
			t.Fatal("over something solid")
		}
	}
	for y := h.TY + 2; y <= h.TY+6; y++ {
		w.tmap.SetTile(h.TX-3, y, tilemap.TileFence)
		w.tmap.SetTile(h.TX+3, y, tilemap.TileFence)
	}
	for x := h.TX - 3; x <= h.TX+3; x++ {
		w.tmap.SetTile(x, h.TY+2, tilemap.TileFence)
	}
	if w.farmWay(h, from, to) != nil {
		t.Fatal("out of a closed pen")
	}
}
