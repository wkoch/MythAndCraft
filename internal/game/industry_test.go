package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

func TestFactoryWorksAlone(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := away(w, a)
	b.X, b.Y = a.X, a.Y+30
	fx, at := tx+2, [2]int{tx + 2, ty}
	a.Inventory = map[ItemID]int{ItemFactory: 1, ItemClay: 30, ItemCoal: 5}
	w.tryPlace(a, fx, ty, ItemFactory)
	f := w.factories[at]
	if f == nil || f.Owner != "ana" {
		t.Fatal("no factory")
	}
	w.trySetFactory(a, fx, ty, 51)
	if f.Make != 0 {
		t.Fatal("makes what the owner can't")
	}
	a.Life.Known = []KnowID{KnowHouse, KnowCoin}
	w.trySetFactory(a, fx, ty, 88)
	w.trySetFactory(b, fx, ty, 51)
	if f.Make != 0 {
		t.Fatal("coins, or an order from a stranger")
	}
	w.trySetFactory(a, fx, ty, 51)
	w.tryChestTransfer(a, fx, ty, ItemClay, 30, true)
	w.tryChestTransfer(b, fx, ty, ItemClay, 30, false)
	run := func(batches int) {
		for i := 0; i <= batches*factoryBatch/factoryTicks; i++ {
			w.tickFactories()
		}
	}
	run(3)
	c := w.containers[ContainerKey{fx, ty}]
	if c.Inventory[ItemBrick] != 0 || c.Inventory[ItemClay] != 30 || b.Inventory[ItemClay] != 0 {
		t.Fatal("worked without coal, or was robbed", c.Inventory)
	}
	w.tryChestTransfer(a, fx, ty, ItemCoal, 5, true)
	w.tickFactories()
	if w.tmap.GetTile(fx, ty) != tilemap.TileFactoryOn {
		t.Fatal("it should be running")
	}
	x := a.X
	a.X += 5000 // nobody has to stay
	run(12)
	a.X = x
	if c.Inventory[ItemBrick] != 20 || c.Inventory[ItemClay] != 0 || c.Inventory[ItemCoal] != 2 {
		t.Fatal("made", c.Inventory)
	}
	if w.tmap.GetTile(fx, ty) != tilemap.TileFactory {
		t.Fatal("it should have stopped")
	}
	if w.canMine(b, fx, ty) || !w.canMine(a, fx, ty) {
		t.Fatal("only its owner can take it down")
	}
	c.Inventory[ItemClay], c.Inventory[ItemStone] = 3, BigCap-inventoryTotal(c.Inventory)-3
	if f.Fuel = 1; !f.canWork(c, findRecipe(51), false) {
		t.Fatal("three out and two in fit")
	}
	c.Inventory[ItemStone] += 2
	if f.canWork(c, findRecipe(51), false) {
		t.Fatal("there is no room")
	}
	w.breakTile(a, fx, ty, tilemap.TileFactory)
	if len(w.factories) != 0 || w.containers[ContainerKey{fx, ty}] != nil {
		t.Fatal("it is still there")
	}
}

// lay puts rails on a list of tiles.
func lay(w *World, spots ...[2]int) {
	for _, s := range spots {
		w.tmap.SetTile(s[0], s[1], tilemap.TileRail)
	}
}

func TestTrainFollowsTheRails(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := away(w, a)
	b.X, b.Y = a.X, a.Y+40
	// East, a bend to the south, and a branch to the north on the way.
	for i := 0; i <= 10; i++ {
		lay(w, [2]int{tx + i, ty}, [2]int{tx + 10, ty + i})
	}
	for i := 1; i <= 6; i++ {
		lay(w, [2]int{tx + 5, ty - i})
	}
	a.Inventory[ItemLocomotive], a.Inventory[ItemCoal] = 1, 5
	w.tryToggleMount(a, false)
	w.tryToggleMount(b, false)
	if a.Vehicle != VehicleTrain || b.Vehicle != VehicleGuest {
		t.Fatal("not on the train", a.Vehicle, b.Vehicle)
	}
	drive := func(in Input, ticks int) (int, int) {
		a.Input = in
		for range ticks {
			w.movePlayer(a, 0.05)
			w.tickGuests()
			if w.offRails(a.tile()) {
				t.Fatal("off the rails")
			}
		}
		return a.tile()
	}
	if x, y := drive(Input{Down: true}, 10); x != tx || y != ty {
		t.Fatal("there are no rails that way")
	}
	if x, y := drive(Input{Right: true}, 100); x != tx+10 || y != ty+10 || a.Train.Speed != 0 || b.X != a.X {
		t.Fatalf("stopped at %d,%d", x-tx, y-ty)
	}
	if x, y := drive(Input{Up: true}, 100); x != tx+5 || y != ty-6 {
		t.Fatalf("around the bend and up the branch, not %d,%d", x-tx, y-ty)
	}
	if x, y := drive(Input{Down: true}, 100); x != tx+5 || y != ty {
		t.Fatalf("a fork waits for the driver, not %d,%d", x-tx, y-ty)
	}
	if x, y := drive(Input{Left: true}, 100); x != tx || y != ty {
		t.Fatalf("home at %d,%d", x-tx, y-ty)
	}
	drive(Input{Right: true}, 6)
	if x, y := drive(Input{Right: true, Up: true}, 100); x != tx+5 || y != ty-6 {
		t.Fatalf("should have taken the branch, not %d,%d", x-tx, y-ty)
	}
	drive(Input{Down: true}, 8)
	x, y := drive(Input{}, 20)
	if a.Train.Speed != 0 || y >= ty || x != tx+5 {
		t.Fatal("it should brake")
	}
	before := a.Y
	if drive(Input{Up: true}, 3); a.Y >= before {
		t.Fatal("it should go back from between two tiles")
	}
	for i := 1; i <= 6; i++ {
		w.tmap.SetTile(tx+5, ty-i, tilemap.TileGrass)
	}
	w.movePlayer(a, 0.05)
	w.tickGuests()
	if a.Vehicle != VehicleNone || b.Vehicle != VehicleNone {
		t.Fatal("no rails, no train")
	}
}

func TestTrainScaresBeastsAndBurnsCoal(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	for i := 0; i <= 20; i++ {
		lay(w, [2]int{tx + i, ty})
	}
	clear(w.mobs)
	wolf := w.addMob(MobWolf, a.X+300, a.Y+40)
	a.Inventory[ItemLocomotive], a.Inventory[ItemCoal] = 1, 1
	w.tryToggleMount(a, false)
	a.Input = Input{Right: true}
	for range 20 {
		w.movePlayer(a, 0.05)
	}
	if !time.Now().Before(wolf.Spooked) {
		t.Fatal("not scared")
	}
	fast := a.EffectiveSpeed()
	for i := range 700 {
		a.Input = Input{Right: i%80 < 40, Left: i%80 >= 40}
		w.movePlayer(a, 0.05)
	}
	if a.Inventory[ItemCoal] != 0 || a.EffectiveSpeed() > fast/2 {
		t.Fatal("it runs on nothing")
	}
}

func TestRailsBridgeShallowWater(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	w.tmap.SetTile(tx+1, ty, tilemap.TileWater)
	w.tmap.SetTile(tx+2, ty, tilemap.TileDeep)
	a.Inventory[ItemRail] = 5
	w.tryPlace(a, tx+1, ty, ItemRail)
	w.tryPlace(a, tx+2, ty, ItemRail)
	w.tryPlace(a, tx, ty, ItemRail) // under one's own feet is fine
	w.tryPlace(a, tx, ty, ItemRail)
	if w.tmap.GetTile(tx+1, ty) != tilemap.TileRailBridge || w.tmap.GetTile(tx+2, ty) != tilemap.TileDeep || w.tmap.GetTile(tx, ty) != tilemap.TileRail || a.Inventory[ItemRail] != 3 {
		t.Fatal("rails:", a.Inventory[ItemRail])
	}
	if w.tmap.IsSolid(tx+1, ty) || w.tmap.Floats(false)(tx+1, ty) {
		t.Fatal("people go over it and boats go under it")
	}
}

func TestGasLampAndPump(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	a.Inventory = map[ItemID]int{ItemGasLamp: 1, ItemPump: 1}
	w.tryPlace(a, tx+1, ty, ItemGasLamp)
	w.tryPlace(a, tx, ty+1, ItemPump)
	if !w.lit(a.X, a.Y) || w.byFire(a.X, a.Y) || w.lit(a.X+400, a.Y) {
		t.Fatal("light without warmth, and only around")
	}
	near, far := CropKey{tx + pumpReach, ty + 1}, CropKey{tx + pumpReach + 1, ty + 1}
	w.crops[near], w.crops[far] = &Crop{}, &Crop{}
	w.weather = Sunny
	w.dryCrops()
	if !w.crops[near].Wet || w.crops[far].Wet {
		t.Fatal("the pump waters what is around it")
	}
	w.breakTile(a, tx+1, ty, tilemap.TileGasLamp)
	w.breakTile(a, tx, ty+1, tilemap.TilePump)
	if len(w.posts) != 0 || w.lit(a.X, a.Y) {
		t.Fatal("still there")
	}
}

func TestFertilizer(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	key := CropKey{tx + 1, ty}
	c := &Crop{Kind: CropWheat}
	w.crops[key] = c
	a.Inventory[ItemFertilizer] = 9
	w.tryPlace(a, tx+1, ty, ItemFertilizer)
	if c.Grown != 0 || a.Inventory[ItemFertilizer] != 9 {
		t.Fatal("wasted on dry soil")
	}
	c.Wet = true
	for range 9 {
		w.tryPlace(a, tx+1, ty, ItemFertilizer)
	}
	if !c.ripe() || a.Inventory[ItemFertilizer] != 9-feedPart {
		t.Fatal("grown", c.Grown, "left", a.Inventory[ItemFertilizer])
	}
}

func TestVaccine(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	away(w, a)
	b.X, b.Y = a.X+30, a.Y
	a.Inventory[ItemVaccine] = 5
	w.tryUse(a, ItemVaccine)
	if a.vaccinated || a.Inventory[ItemVaccine] != 5 {
		t.Fatal("it takes a doctor")
	}
	a.Life.Known = append(a.Life.Known, KnowVaccine)
	most := b.MaxHP()
	w.tryUse(a, ItemVaccine)
	w.tryUse(a, ItemVaccine)
	if b.MaxHP() != most+vaccineGives || a.Inventory[ItemVaccine] != 3 {
		t.Fatal("one dose each", b.MaxHP(), a.Inventory[ItemVaccine])
	}
	b.HP = b.MaxHP()
	w.clock += (vaccineDays - 1) * DayLengthTicks
	if w.tickVaccines(); !b.vaccinated {
		t.Fatal("too soon")
	}
	w.clock += DayLengthTicks
	if w.tickVaccines(); b.MaxHP() != most || b.HP != most {
		t.Fatal("it lasts seven days")
	}
}

func TestTelegraph(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	var gatherer *NPC
	for _, n := range w.npcs {
		if n.Here && n.Role.withClan() && n.Side == tilemap.East && len(w.swapsOf(n)) > 0 {
			gatherer = n
			break
		}
	}
	if w.npcNear(a, gatherer.ID) != nil {
		t.Fatal("the other side of the world is far")
	}
	a.Inventory[ItemTelegraph] = 1
	w.tryPlace(a, tx+1, ty, ItemTelegraph)
	said(a, "")
	w.tryInteract(a, tx+1, ty)
	wire := said(a, proto.TypeWire)
	if len(wire) != 1 || len(wire[0]["people"].([]any)) != 6 {
		t.Fatal("no one to talk to", wire)
	}
	if w.npcNear(a, gatherer.ID) == nil {
		t.Fatal("the wire doesn't work")
	}
}

func TestRifleAndRides(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	away(w, a)
	a.Inventory = map[ItemID]int{ItemMusket: 1, ItemRifle: 1, ItemCartridge: 3, ItemHorse: 1, ItemBicycle: 1, ItemCarriage: 1}
	if g := a.gun(); g == nil || g.Every >= time.Second {
		t.Fatal("the rifle comes first")
	}
	w.tryToggleMount(a, false)
	if a.Vehicle != VehicleBicycle {
		t.Fatal("the fastest first, not", a.Vehicle)
	}
	w.tryUse(a, ItemHorse)
	if a.Vehicle != VehicleHorse {
		t.Fatal("picked the horse")
	}
	w.tryToggleMount(a, false)
	w.tryToggleMount(a, false)
	if a.Vehicle != VehicleHorse {
		t.Fatal("it should remember")
	}
	// What is picked by hand wins even beside the rails; M alone takes the train.
	tx, ty := a.tile()
	lay(w, [2]int{tx, ty}, [2]int{tx + 1, ty})
	a.Inventory[ItemLocomotive] = 1
	w.tryUse(a, ItemBicycle)
	if a.Vehicle != VehicleBicycle {
		t.Fatal("picked the bicycle, got", a.Vehicle)
	}
	w.tryUse(a, ItemLocomotive)
	if a.Vehicle != VehicleTrain {
		t.Fatal("picked the train, got", a.Vehicle)
	}
	w.tryToggleMount(a, false)
	a.Inventory[ItemLocomotive] = 0
	w.tryUse(a, ItemHorse)
	w.tryToggleMount(a, false)
	a.Inventory[ItemHorse] = 0
	w.tryToggleMount(a, false)
	if a.Vehicle != VehicleBicycle {
		t.Fatal("no horse, no choice")
	}
}
