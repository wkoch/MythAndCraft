package game

import (
	"math"
	"testing"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// seepNear finds a puddle of oil with free ground on its left.
func seepNear(t *testing.T, w *World) (tx, ty int) {
	t.Helper()
	for y := 700; y < 1000; y++ {
		for x := 500; x < 1100; x++ {
			if w.onSeep(x, y) && !w.tmap.IsSolid(x-1, y) && w.zoneAt(x, y) == nil {
				return x, y
			}
		}
	}
	t.Fatal("no oil within reach of the camp")
	return
}

func TestOilWell(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := seepNear(t, w)
	a.X, a.Y = tileCenter(tx-1, ty)
	b.X, b.Y = a.X, a.Y
	w.tryInteract(a, tx, ty)
	if a.Inventory[ItemOil] == 0 || w.tmap.GetTile(tx, ty) == tilemap.TileOilSeep {
		t.Fatal("oil can be scooped by hand")
	}
	a.Inventory = map[ItemID]int{ItemDerrick: 1}
	w.tryPlace(a, tx-1, ty+1, ItemDerrick)
	if a.Inventory[ItemDerrick] != 1 {
		t.Fatal("a well where there is no oil")
	}
	w.tryPlace(a, tx, ty, ItemDerrick)
	if w.tmap.GetTile(tx, ty) != tilemap.TileDerrick || len(w.regrow) != 0 {
		t.Fatal("no well")
	}
	for range 100 * wellBatch / factoryTicks {
		w.tickFactories()
	}
	c := w.containers[ContainerKey{tx, ty}]
	if c.Inventory[ItemOil] != wellCap || a.Life.Did[got(ItemOil)] < wellCap {
		t.Fatal("oil:", c.Inventory)
	}
	w.tryInteract(b, tx, ty)
	w.tryChestTransfer(b, tx, ty, ItemOil, 10, false)
	if w.canMine(b, tx, ty) || b.Inventory[ItemOil] != 0 || len(said(b, proto.TypeFactory)) != 0 {
		t.Fatal("it isn't theirs")
	}
	said(a, "")
	w.tryInteract(a, tx, ty)
	if m := said(a, proto.TypeFactory); len(m) != 1 || m[0]["well"] != true {
		t.Fatal("window:", m)
	}
	w.breakTile(a, tx, ty, tilemap.TileDerrick)
	if w.tmap.GetTile(tx, ty) != tilemap.TileOilSeep || len(w.factories) != 0 || a.Inventory[ItemDerrick] != 1 {
		t.Fatal("the oil is still down there")
	}
}

func TestElectricity(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	a.Inventory = map[ItemID]int{ItemGenerator: 1, ItemBulb: 1, ItemFridge: 1, ItemRadio: 1, ItemFactory: 1, ItemClay: 30, ItemGasoline: 2}
	w.tryPlace(a, tx+1, ty, ItemGenerator)
	w.tryPlace(a, tx-1, ty, ItemBulb)
	w.tryPlace(a, tx, ty+1, ItemFridge)
	w.tryPlace(a, tx+1, ty+1, ItemRadio)
	w.tryPlace(a, tx-1, ty+1, ItemFactory)
	at := func(dx, dy int) tilemap.Tile { return w.tmap.GetTile(tx+dx, ty+dy) }
	w.tickPower()
	if at(-1, 0) != tilemap.TileBulb || w.lit(a.X, a.Y) || w.nearStation(a, AtFridge) {
		t.Fatal("it works without gasoline")
	}
	w.tryRadio(a, tx+1, ty+1)
	w.fillGenerator(a, tx+1, ty)
	w.tryRadio(a, tx+1, ty+1)
	if at(1, 0) != tilemap.TileGeneratorOn || at(-1, 0) != tilemap.TileBulbOn || at(0, 1) != tilemap.TileFridgeOn || at(1, 1) != tilemap.TileRadioOn || a.Inventory[ItemGasoline] != 0 {
		t.Fatal("everything should be on")
	}
	if !w.lit(a.X, a.Y) || !w.byRadio(a) || !w.nearStation(a, AtFridge) || w.chestRoom(tx, ty+1, newContainer(nil), ItemStone) != MaxStack {
		t.Fatal("and working")
	}
	a.HP = 50
	if w.tickMusic(); a.HP <= 50 {
		t.Fatal("the radio cheers up")
	}
	// No coal, twice as fast.
	a.Life.Known = []KnowID{KnowHouse}
	w.trySetFactory(a, tx-1, ty+1, 51)
	w.tryChestTransfer(a, tx-1, ty+1, ItemClay, 30, true)
	for range 5*factoryBatch/factoryTicks + 2 {
		w.tickFactories()
	}
	if c := w.containers[ContainerKey{tx - 1, ty + 1}]; c.Inventory[ItemBrick] != 20 {
		t.Fatal("made", c.Inventory)
	}
	// The radio is right about the weather.
	w.forecast()
	next := w.coming[0].Kind
	w.changeWeather()
	if w.weather != next {
		t.Fatal("the radio was wrong")
	}
	for range 2*gasolineRuns/factoryTicks + 1 {
		w.tickPower()
	}
	if at(1, 0) != tilemap.TileGenerator || at(-1, 0) != tilemap.TileBulb || at(0, 1) != tilemap.TileFridge || at(1, 1) != tilemap.TileRadio || w.lit(a.X, a.Y) {
		t.Fatal("everything should be off")
	}
	w.breakTile(a, tx+1, ty, tilemap.TileGenerator)
	w.breakTile(a, tx-1, ty, tilemap.TileBulb)
	w.breakTile(a, tx, ty+1, tilemap.TileFridge)
	w.breakTile(a, tx+1, ty+1, tilemap.TileRadio)
	if len(w.generators) != 0 || len(w.posts) != 0 || w.containers[ContainerKey{tx, ty + 1}] != nil {
		t.Fatal("something was left")
	}
}

func TestCarAndAsphalt(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	a.Inventory = map[ItemID]int{ItemCar: 1, ItemBicycle: 1}
	w.tryToggleMount(a, false)
	if a.Vehicle != VehicleBicycle {
		t.Fatal("a car without gasoline isn't the best")
	}
	w.tryToggleMount(a, false)
	a.Inventory[ItemGasoline] = 1
	w.tryToggleMount(a, false)
	if a.Vehicle != VehicleCar {
		t.Fatal("not the car, but", a.Vehicle)
	}
	plain := w.speedOf(a)
	w.tmap.SetTile(tx, ty, tilemap.TileAsphalt)
	if w.speedOf(a) != plain*roadHelpsCar {
		t.Fatal("asphalt helps")
	}
	// Even the fastest doesn't go through a wall one tile thick.
	for x := tx; x <= tx+12; x++ {
		w.tmap.SetTile(x, ty, tilemap.TileAsphalt)
	}
	for y := ty - 3; y <= ty+3; y++ {
		w.tmap.SetTile(tx+9, y, tilemap.TilePlankWall)
	}
	a.Input.Right = true
	for range 60 {
		w.movePlayer(a, 0.05)
	}
	if x, _ := a.tile(); x != tx+8 {
		t.Fatal("stopped at", x-tx)
	}
	w.travel(a, 161*tilemap.TileSize)
	if a.Inventory[ItemGasoline] != 0 || a.EffectiveSpeed() > plain/2 {
		t.Fatal("still running")
	}
}

func TestTractor(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := away(w, a)
	a.Life.Known = []KnowID{KnowFarming}
	w.setWeather(Sunny, DayLengthTicks)
	kind := CropWheat
	if !cropTypes[kind].growsIn(w.SeasonNow()) {
		t.Fatal("pick another plant")
	}
	for x := tx; x < tx+8; x++ {
		for y := ty - 2; y <= ty+2; y++ {
			w.tmap.SetTile(x, y, tilemap.TileSoil)
		}
	}
	ripe := &Crop{Kind: kind, Grown: cropTypes[kind].Grow}
	w.crops[CropKey{tx + 3, ty}] = ripe
	w.tmap.SetTile(tx+3, ty, tilemap.CropTile(uint8(kind), 3, false))
	a.Inventory = map[ItemID]int{ItemTractor: 1, ItemGasoline: 2, cropTypes[kind].Seed: 40}
	w.tryToggleMount(a, false)
	if a.Vehicle != VehicleTractor {
		t.Fatal("no tractor")
	}
	hp := a.HP
	a.Input.Right = true
	for range 20 {
		w.movePlayer(a, 0.05)
	}
	if len(w.crops) < 15 || w.crops[CropKey{tx + 3, ty}] == ripe || a.Inventory[ItemWheat] == 0 || a.HP != hp {
		t.Fatal(len(w.crops), "plants", a.Inventory)
	}
	for k, c := range w.crops {
		if !c.Wet || k.TY < ty-1 || k.TY > ty+1 {
			t.Fatal("dry, or out of the three rows", k)
		}
	}
	b.Name = "beto"
	w.crops[CropKey{tx, ty}].Grown = cropTypes[kind].Grow
	w.zones = append(w.zones, &Zone{Type: ZoneHome, Owner: "beto", MinTX: tx - 1, MaxTX: tx + 8, MinTY: ty - 2, MaxTY: ty + 2})
	a.X, a.Y = tileCenter(tx, ty)
	c := w.crops[CropKey{tx, ty}]
	if w.plow(a); w.crops[CropKey{tx, ty}] != c {
		t.Fatal("harvested someone else's garden")
	}
}

func TestPlane(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := away(w, a)
	for y := ty - 2; y <= ty+2; y++ {
		for x := tx - 2; x <= tx+12; x++ {
			w.tmap.SetTile(x, y, tilemap.TileGrass)
		}
	}
	a.Inventory = map[ItemID]int{ItemPlane: 1}
	w.tryToggleMount(a, true)
	if a.Vehicle != VehicleNone {
		t.Fatal("flew without gasoline")
	}
	a.Inventory[ItemGasoline] = 40
	w.weather = Sunny
	w.tryToggleMount(a, true)
	x := a.X
	if w.movePlayer(a, 0.05); a.X != x {
		t.Fatal("it doesn't wait for a passenger")
	}
	b.X, b.Y = a.X, a.Y
	w.tryToggleMount(b, false)
	if a.Vehicle != VehiclePlane || b.Host != a.ID {
		t.Fatal("not flying together:", a.Vehicle, b.Vehicle)
	}
	a.Input.Right = true
	start := w.clock
	for a.X < 2304*tilemap.TileSize {
		if w.movePlayer(a, 0.05); w.clock > start+20*90 {
			t.Fatal("more than a minute and a half to the other side: got to", a.X/32)
		}
		w.clock++
	}
	if a.Life.Did[didFly] < 1000 || a.Inventory[ItemGasoline] >= 30 || a.Inventory[ItemGasoline] == 0 {
		t.Fatal("flew", a.Life.Did[didFly], "with left", a.Inventory[ItemGasoline])
	}
	a.Away = true
	x = a.X
	if w.movePlayer(a, 0.05); a.X != x {
		t.Fatal("the menu stops it")
	}
	a.Away = false
	a.Input = Input{}
	if w.movePlayer(a, 0.05); a.X == x {
		t.Fatal("it never stops in the air")
	}
	// It turns around, and doesn't leave the world.
	a.Input.Up = true
	for range 20 * 60 {
		w.movePlayer(a, 0.05)
		if math.IsNaN(a.X) || a.Y < tilemap.TileSize {
			t.Fatal("left the world")
		}
	}
	a.Input = Input{}
	// Over the sea there is nowhere to land.
	for y := 200; y < 1300; y += 7 {
		if w.tmap.GetTile(1536, y) == tilemap.TileDeep {
			a.X, a.Y = tileCenter(1536, y)
			break
		}
	}
	if w.tryToggleMount(a, true); a.Vehicle != VehiclePlane {
		t.Fatal("landed on the sea")
	}
	a.X, a.Y = tileCenter(tx, ty)
	w.tryToggleMount(a, true)
	w.tickGuests()
	if a.Vehicle != VehicleNone || b.Vehicle != VehicleNone {
		t.Fatal("couldn't land")
	}
}

func TestPowerTools(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	a.Inventory = map[ItemID]int{ItemStoneAxe: 1, ItemChainsaw: 1, ItemGasoline: 1}
	if _, s := bestToolItem(a, ToolAxe); s.Fuel != ItemGasoline {
		t.Fatal("the chainsaw comes first")
	}
	// Three trees that were always there, side by side.
	for _, d := range []int{1, 2, 3} {
		w.tmap.SetTile(tx+d, ty, tilemap.TileTree)
	}
	a.Input.Mine, a.Input.MineX, a.Input.MineY = true, tx+2, ty
	for range 40 {
		w.processMining(a)
	}
	if w.tmap.GetTile(tx+1, ty) == tilemap.TileTree || w.tmap.GetTile(tx+3, ty) == tilemap.TileTree || a.Inventory[ItemWood] < 3 {
		t.Fatal("it takes what is around", a.Inventory)
	}
	for range 80 {
		w.wearTool(a, ItemChainsaw)
	}
	if a.Inventory[ItemChainsaw] != 1 || a.Inventory[ItemGasoline] != 0 {
		t.Fatal("it burns gasoline and doesn't break", a.Inventory)
	}
	if _, s := bestToolItem(a, ToolAxe); s.Fuel != ItemNone {
		t.Fatal("no gasoline, no chainsaw")
	}
}

func TestAntibiotic(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	away(w, a)
	a.Inventory[ItemAntibiotic] = 2
	a.HP = 30
	w.tryUse(a, ItemAntibiotic)
	w.tryUse(a, ItemAntibiotic)
	if a.HP != a.MaxHP() || a.Inventory[ItemAntibiotic] != 1 {
		t.Fatal("one is enough", a.HP, a.Inventory)
	}
	x := a.X
	a.HP = 0
	w.wakeFainted()
	if a.HP != a.MaxHP()/2 || a.X != x || a.Life.Guard {
		t.Fatal("should stand up right there")
	}
	a.HP = 0
	if w.wakeFainted(); a.X == x {
		t.Fatal("only once")
	}
}

func TestVisitorsSleepInATower(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := away(w, a)
	a.Inventory[ItemTent] = 1
	w.tryPlace(a, tx, ty+1, ItemTent)
	a.Life.Known = []KnowID{KnowHut, KnowHouse, KnowBigHouse, KnowStoneHouse, KnowCastle, KnowPalace, KnowMansion, KnowTower}
	setHour(w, 21)
	for l := 2; l < len(homeSpecs); l++ {
		for _, c := range homeSpecs[l].Cost {
			a.Inventory[c.Item] = c.Count
		}
		w.tryGrowHome(a)
		h := w.homeOf("ana")
		if h.Level < levelMansion {
			continue
		}
		bx, by := h.bed()
		b.X, b.Y = tileCenter(bx+1, by)
		b.Sleep = Awake
		w.tryInteract(b, bx, by)
		if (b.Sleep == SleepBed) != (h.Level >= levelTower) {
			t.Fatal("level", h.Level, "sleep", b.Sleep)
		}
	}
}

// TestPlaneGoesToAPoint: with the mouse, every point around is reached.
func TestPlaneGoesToAPoint(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	for _, to := range [][2]int{{10, 0}, {-10, 3}, {0, -7}, {4, 7}, {-12, 0}, {3, 2}, {0, 1}, {-25, 13}} {
		a.X, a.Y = 1000*32+16, 700*32+16
		a.Vehicle, a.Plane = VehiclePlane, plane{Speed: 600}
		a.Inventory[ItemGasoline] = 9
		a.Input = Input{MineX: 1000 + to[0], MineY: 700 + to[1]}
		best := math.Inf(1)
		for i := 0; i < 80 && best > 90; i++ {
			w.flyPlane(a, 0.05)
			best = min(best, math.Hypot(a.X-float64(1000+to[0])*32-16, a.Y-float64(700+to[1])*32-16))
		}
		if best > 90 {
			t.Errorf("to %v: never closer than %.0f", to, best)
		}
	}
}
