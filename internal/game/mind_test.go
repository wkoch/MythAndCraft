package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// androidFor puts a powered android's base two tiles from a player.
func androidFor(t *testing.T, w *World, p *Player, tx, ty int) (*Robot, *Container) {
	t.Helper()
	p.Inventory[ItemAndroid] = 1
	powerAt(w, tx-1, ty)
	w.tryPlace(p, tx+1, ty, ItemAndroid)
	r, c := w.robots[[2]int{tx + 1, ty}], w.containers[ContainerKey{tx + 1, ty}]
	if r == nil || c == nil || !r.Smart || r.Name == "" || r.Job != JobDecide {
		t.Fatal("no android:", r)
	}
	return r, c
}

func runRobots(w *World, now *time.Time, seconds int) {
	for range seconds * 20 {
		*now = now.Add(50 * ms)
		w.tickRobots(0.05, *now)
	}
}

func TestAndroidDecides(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	r, c := androidFor(t, w, a, tx, ty)
	now := time.Now()
	// It cuts some wood, but only as much as it is good to have.
	for x := tx - 10; x <= tx+10; x++ {
		w.put(x, ty+8, tilemap.TileTree)
		w.put(x, ty+10, tilemap.TileTree)
	}
	runRobots(w, &now, 90)
	if n := c.Inventory[ItemWood]; n < stock[ItemWood] || n > stock[ItemWood]+3 {
		t.Fatal("wood:", n, r.state)
	}
	// A beast near someone comes before anything.
	hides := c.Inventory[ItemHide]
	m := w.addMob(MobWolf, a.X+180, a.Y)
	runRobots(w, &now, 6)
	if w.mobs[m.ID] != nil || a.Life.Did[didBeast] != 1 {
		t.Fatal("the wolf is still there")
	}
	d := w.addMob(MobDragon, a.X+180, a.Y)
	runRobots(w, &now, 3)
	if r.prey != 0 || d.HP != mobTypes[MobDragon].MaxHP {
		t.Fatal("dragons are for people")
	}
	delete(w.mobs, d.ID)
	// What the wolf left is picked up; what someone put down in the wild isn't.
	w.dropStored(ItemBread, 1, a.X+200, a.Y+100)
	now = now.Add(looseAfter)
	runRobots(w, &now, 12)
	if c.Inventory[ItemHide] == hides || c.Inventory[ItemBread] != 0 {
		t.Fatal("loot:", c.Inventory)
	}
	// Nothing moves without power.
	delete(w.solars, [2]int{tx - 1, ty})
	w.addMob(MobWolf, a.X+180, a.Y)
	runRobots(w, &now, 3)
	if r.state != RobotNoPower || r.prey != 0 {
		t.Fatal("still going:", r.state)
	}
}

func TestAndroidFetches(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := away(w, a)
	b.X, b.Y = a.X, a.Y
	r, c := androidFor(t, w, a, tx, ty)
	now := time.Now()
	ask := proto.Ask{TX: tx + 1, TY: ty, N: JobFetch, Item: uint16(ItemCopperOre), Count: 5, Text: "  Nina  "}
	if w.trySetRobot(b, ask); r.Job != JobDecide {
		t.Fatal("it isn't theirs")
	}
	bad := ask
	bad.Item = uint16(ItemBread)
	if w.trySetRobot(a, bad); r.Job == JobFetch {
		t.Fatal("nobody finds bread in the woods")
	}
	w.put(tx+20, ty, tilemap.TileCopperOre)
	w.put(tx+20, ty+2, tilemap.TileCopperOre)
	w.put(tx+20, ty+4, tilemap.TileCopperOre)
	w.put(tx+20, ty+6, tilemap.TileCopperOre)
	w.put(tx+4, ty, tilemap.TileTree)
	said(a, "")
	w.trySetRobot(a, ask)
	runRobots(w, &now, 60)
	if c.Inventory[ItemCopperOre] != 6 || c.Inventory[ItemWood] != 0 || r.Name != "Nina" || r.state != RobotRests {
		t.Fatal("ore:", c.Inventory, r)
	}
	if n := len(said(a, proto.TypeSysMsg)); n != 1 {
		t.Fatal("should say it is done, once:", n)
	}
	// Meat has to be hunted.
	w.trySetRobot(a, proto.Ask{TX: tx + 1, TY: ty, N: JobFetch, Item: uint16(ItemMeat), Count: 3})
	w.addMob(MobDeer, a.X+500, a.Y)
	runRobots(w, &now, 10)
	now = now.Add(looseAfter)
	runRobots(w, &now, 15)
	if c.Inventory[ItemMeat] != 3 {
		t.Fatal("meat:", c.Inventory, r.state)
	}
}

func TestAndroidFollows(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	r, c := androidFor(t, w, a, tx, ty)
	now := time.Now()
	w.trySetRobot(a, proto.Ask{TX: tx + 1, TY: ty, N: JobFollow})
	a.X += 3000
	runRobots(w, &now, 1)
	if dist(r.X, r.Y, a.X, a.Y) > 70 || r.state != RobotFollows {
		t.Fatal("left behind:", r.state)
	}
	w.addMob(MobWolf, a.X+150, a.Y)
	runRobots(w, &now, 4)
	if len(w.mobs) != 0 {
		t.Fatal("it should defend")
	}
	// It does more of what its owner is doing, and the bag gets it.
	px, py := a.tile()
	w.ground = map[uint32]*GroundItem{}
	for y := py - 9; y <= py+9; y++ {
		for x := px - 9; x <= px+9; x++ {
			w.put(x, y, tilemap.TileGrass)
		}
	}
	w.put(px+1, py, tilemap.TileTree)
	w.put(px+4, py, tilemap.TileTree)
	a.MineActive, a.MineTX, a.MineTY = true, px+1, py
	runRobots(w, &now, 4)
	if a.Inventory[ItemWood] != 3 || w.tmap.GetTile(px+1, py) != tilemap.TileTree || len(c.Inventory) != 0 {
		t.Fatal("help:", a.Inventory)
	}
	delete(w.players, a.ID)
	runRobots(w, &now, 30)
	if x, y := tileCenter(tx+1, ty); r.state != RobotWaits || dist(r.X, r.Y, x, y) > 3 {
		t.Fatal("it should wait at its base:", r.state)
	}
}

func TestHub(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	w.raise(&Home{ID: 500, Owner: "ana", TX: tx, TY: ty - 3, Level: 2}, nil)
	a.Inventory = map[ItemID]int{ItemHub: 1, ItemChest: 1}
	a.Life.Known = []KnowID{KnowRope, KnowKnapping, KnowAxe}
	powerAt(w, tx-1, ty)
	w.tryPlace(a, tx+1, ty, ItemHub)
	w.tryPlace(a, tx+1, ty+2, ItemChest)
	at := [2]int{tx + 1, ty}
	h, c, chest := w.hubs[at], w.containers[ContainerKey{tx + 1, ty}], w.containers[ContainerKey{tx + 1, ty + 2}]
	if h == nil || c == nil || chest == nil {
		t.Fatal("no hub")
	}
	w.tickPower()
	order := func(item ItemID, n int) { w.trySetHub(a, proto.Ask{TX: tx + 1, TY: ty, Item: uint16(item), N: n}) }
	if order(ItemMusket, 1); len(h.Orders) != 0 {
		t.Fatal("she can't make one")
	}
	order(ItemStoneAxe, 2)
	// Rope first, then the axe: from fibers, all the way.
	chest.Inventory = map[ItemID]int{ItemFiber: 6, ItemTwig: 4, ItemStone: 3}
	for range 6 {
		w.tickHubs()
	}
	if c.Inventory[ItemStoneAxe] != 1 || c.Inventory[ItemRope] != 1 || h.Orders[0].state != OrderStuck || !h.needs[ItemStone] || len(h.needs) != 1 {
		t.Fatal("axes:", c.Inventory, h.Orders[0], h.needs)
	}
	// An android brings what is missing.
	r, _ := androidFor(t, w, a, tx, ty+1)
	w.put(tx+9, ty+9, tilemap.TileRock)
	w.put(tx+3, ty+9, tilemap.TileTree)
	w.tickHubs()
	if h.Orders[0].state != OrderWaiting {
		t.Fatal("state:", h.Orders[0])
	}
	now := time.Now()
	for range 30 {
		runRobots(w, &now, 1)
		w.tickHubs()
	}
	if c.Inventory[ItemStoneAxe] != 2 || h.Orders[0].state != OrderDone {
		t.Fatal("second axe:", c.Inventory, h.Orders[0], r.state)
	}
	// A station has to be close, and what is for sale isn't touched.
	a.Life.Known = append(a.Life.Known, KnowCooking)
	order(ItemRoast, 1)
	chest.Inventory[ItemMeat] = 1
	w.tickHubs()
	if o := h.Orders[1]; o.state != OrderStation || o.need != AtFire {
		t.Fatal("no fire here:", o)
	}
	w.put(tx+3, ty+2, tilemap.TileCampfire)
	w.tickHubs()
	if c.Inventory[ItemRoast] != 1 {
		t.Fatal("roast:", c.Inventory)
	}
	b := newcomer(w, "beto")
	b.X, b.Y = a.X, a.Y
	if w.mayStore(b, tx+1, ty) || w.canMine(b, tx+1, ty) {
		t.Error("it isn't beto's")
	}
	if order(ItemRoast, 0); len(h.Orders) != 1 {
		t.Error("should forget it")
	}
	w.breakTile(a, tx+1, ty, tilemap.TileHubOn)
	if len(w.hubs) != 0 || w.containers[ContainerKey{tx + 1, ty}] != nil || a.Inventory[ItemHub] != 1 {
		t.Error("should come back whole")
	}
}

func TestSentinel(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	a.Inventory[ItemSentinel] = 1
	w.tryPlace(a, tx+1, ty, ItemSentinel)
	w.mobs = map[uint32]*Mob{}
	m := w.addMob(MobWolf, a.X+200, a.Y)
	deer := w.addMob(MobDeer, a.X+100, a.Y)
	now := time.Now()
	if w.tickSentinels(now); m.HP != mobTypes[MobWolf].MaxHP {
		t.Fatal("without power")
	}
	powerAt(w, tx-1, ty)
	if w.tickSentinels(now); w.mobs[m.ID] != nil {
		t.Fatal("the wolf is still there")
	}
	bear := w.addMob(MobBear, a.X+100, a.Y)
	if w.tickSentinels(now); bear.HP != mobTypes[MobBear].MaxHP {
		t.Fatal("too soon")
	}
	if w.tickSentinels(now.Add(sentinelHits + ms)); bear.HP == mobTypes[MobBear].MaxHP || w.mobs[deer.ID] == nil {
		t.Fatal("bear:", bear.HP)
	}
}

func TestSmartRifle(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	a.Inventory = map[ItemID]int{ItemSmartRifle: 1, ItemMachineGun: 1, ItemCartridge: 5}
	w.mobs = map[uint32]*Mob{}
	now := time.Now()
	// Aimed two tiles off, it still gets there.
	m := w.addMob(MobWolf, a.X+400, a.Y+70)
	a.Input = Input{Mine: true, MineX: tx + 12, MineY: ty}
	if !w.processCombat(a, now) || len(w.projectiles) != 1 {
		t.Fatal("no shot")
	}
	a.Input = Input{}
	for range 24 {
		now = now.Add(50 * ms)
		w.tickProjectiles(0.05, now)
	}
	if w.mobs[m.ID] != nil || a.Inventory[ItemCartridge] != 4 {
		t.Fatal("missed")
	}
}

func TestDroneFliesByItself(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	a.Inventory = map[ItemID]int{ItemAirTaxi: 1}
	w.weather = Sunny
	gx, gy := tx-18, ty+6
	if w.flyTo(a, gx, gy); a.Vehicle != VehicleNone {
		t.Fatal("the battery is empty")
	}
	a.Life.Charge = 100
	if w.flyTo(a, tx+600, ty); a.Vehicle != VehicleNone {
		t.Fatal("it is too far")
	}
	w.flyTo(a, gx, gy)
	if a.Vehicle != VehicleDrone || a.FlyTo == nil {
		t.Fatal("on the ground")
	}
	for range 200 {
		w.movePlayer(a, 0.05)
	}
	if x, y := a.tile(); a.Vehicle != VehicleNone || abs(x-gx) > 1 || abs(y-gy) > 1 || a.Life.Charge > 95 || a.Life.Charge < 85 {
		t.Fatal("landed at", x, y, a.Vehicle, a.Life.Charge)
	}
	// The keys take over.
	w.flyTo(a, tx, ty)
	w.movePlayer(a, 0.05)
	a.Input.Up = true
	y := a.Y
	if w.movePlayer(a, 0.05); a.FlyTo != nil || a.Vehicle != VehicleDrone || a.Y >= y {
		t.Fatal("should obey")
	}
	a.Input.Up = false
	if w.tryToggleMount(a, false); a.Vehicle != VehicleNone {
		t.Fatal("should land")
	}
	w.weather = Storm
	if w.flyTo(a, tx, ty); a.Vehicle != VehicleNone {
		t.Fatal("not in a storm")
	}
}

func TestGrower(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	w.clock += 3 * SeasonDays * DayLengthTicks // winter
	a.Inventory = map[ItemID]int{ItemGrower: 1, ItemTomatoSeed: 2}
	w.tryPlace(a, tx+1, ty, ItemGrower)
	w.trySetGrower(a, tx+1, ty, int(CropMelon))
	g, c := w.growers[[2]int{tx + 1, ty}], w.containers[ContainerKey{tx + 1, ty}]
	if g == nil || g.Has {
		t.Fatal("she has no melon seeds")
	}
	w.trySetGrower(a, tx+1, ty, int(CropTomato))
	if !g.Has || a.Inventory[ItemTomatoSeed] != 1 {
		t.Fatal("not planted")
	}
	rounds := w.growerBatch(CropTomato)/factoryTicks + 1
	for range rounds {
		w.tickGrowers()
	}
	if len(c.Inventory) != 0 {
		t.Fatal("without power")
	}
	powerAt(w, tx-1, ty)
	for range rounds {
		w.tickGrowers()
	}
	if c.Inventory[ItemTomato] != growerTimes*cropTypes[CropTomato].Yield {
		t.Fatal("tomatoes:", c.Inventory)
	}
	for range 40 * rounds {
		w.tickGrowers()
	}
	if n := inventoryTotal(c.Inventory); n > ChestCap {
		t.Fatal("it doesn't fit:", n)
	}
}

func TestKitchenDoesItAll(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	a.Inventory = map[ItemID]int{ItemKitchen: 1}
	w.tryPlace(a, tx+1, ty, ItemKitchen)
	if w.nearStation(a, AtFire) {
		t.Fatal("without power")
	}
	powerAt(w, tx-1, ty)
	for _, s := range []Station{AtFire, AtFridge, AtMicrowave, AtKitchen} {
		if !w.nearStation(a, s) {
			t.Error("no", stationNames[s])
		}
	}
	if w.nearStation(a, AtFurnace) {
		t.Error("it melts no iron")
	}
}

func TestAssistant(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	b.Life.Side = tilemap.East
	tx, ty := away(w, a)
	b.X, b.Y = a.X, a.Y
	a.Inventory[ItemPhone] = 1
	w.satellites[proto.PadTalk] = &Satellite{By: "ana", Until: w.Day()}
	if w.tickCare(); between(a, b) >= explains {
		t.Fatal("she has no assistant")
	}
	a.Life.Known = append(a.Life.Known, KnowAssistant)
	if w.tickCare(); between(a, b) != fluent || a.speaks(tilemap.East) != 0 {
		t.Fatal("it should translate, without teaching")
	}
	w.startMap(a)
	for i := range a.Life.Seen {
		a.Life.Seen[i] = 0
	}
	ask := func(item ItemID) []any {
		said(a, "")
		w.find(a, item)
		m := said(a, proto.TypeFind)
		if len(m) != 1 {
			t.Fatal("no answer")
		}
		return m[0]["spots"].([]any)
	}
	w.put(tx+5, ty, tilemap.TileGoldOre)
	if s := ask(ItemGoldOre); len(s) != 0 {
		t.Fatal("she hasn't been there:", s)
	}
	const chunk = tilemap.ChunkSize
	i := ty/chunk*w.tmap.WidthChunks + (tx+5)/chunk
	a.Life.Seen[i/8] |= 1 << (i % 8)
	s := ask(ItemGoldOre)
	if x, _ := tileCenter(tx+5, ty); len(s) != 1 || s[0].(map[string]any)["x"] != x || s[0].(map[string]any)["kind"] != float64(proto.FindWild) {
		t.Fatal("gold:", s)
	}
}

func TestSmartHome(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	h := &Home{ID: 500, Owner: "ana", TX: tx, TY: ty - 1, Level: levelSmart}
	w.raise(h, nil)
	if !w.powered(tx, ty) || !w.signal(tx, ty+3) || w.signal(tx+200, ty) {
		t.Fatal("it has light and network of its own")
	}
	// Beasts stay out, prey doesn't care.
	x, y := tileCenter(h.Land[2]+1, ty)
	w.put(h.Land[2]+1, ty, tilemap.TileGrass)
	w.put(h.Land[2], ty, tilemap.TileGrass)
	wolf, deer := newMob(1, MobWolf, x-12, y), newMob(2, MobDeer, x-12, y)
	for range 10 {
		w.moveMob(wolf, mobTypes[MobWolf], -4, 0)
		w.moveMob(deer, mobTypes[MobDeer], -4, 0)
	}
	if w.smartHomeAt(wolf.X, wolf.Y) != nil || w.smartHomeAt(deer.X, deer.Y) == nil {
		t.Fatal("wolf in, or deer out:", wolf.X-x, deer.X-x)
	}
	key := CropKey{tx + 4, ty + 4}
	w.crops[key] = &Crop{Kind: CropWheat}
	if w.waterSmartHomes(); !w.crops[key].Wet {
		t.Error("dry")
	}
	w.dropStored(ItemBread, 2, a.X+200, a.Y)
	w.tickSmartHomes(time.Now())
	c := w.chestOf(h)
	if c.Inventory[ItemBread] != 0 {
		t.Error("someone may be about to take it")
	}
	if w.tickSmartHomes(time.Now().Add(looseAfter + time.Second)); c.Inventory[ItemBread] != 2 || len(w.ground) != 0 {
		t.Error("not tidy:", c.Inventory)
	}
	a.X, a.Y = tileCenter(h.bed())
	a.HP = 10
	if w.tickCare(); a.HP != 10+smartRest {
		t.Error("energy:", a.HP)
	}
}

func TestNanobots(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	away(w, a)
	a.Inventory[ItemNanobots] = 2
	a.HP = 50
	w.tryUse(a, ItemNanobots)
	if a.Inventory[ItemNanobots] != 1 || w.nanoHours(a) != 49 {
		t.Fatal(a.Inventory, w.nanoHours(a))
	}
	if w.tryUse(a, ItemNanobots); a.Inventory[ItemNanobots] != 1 {
		t.Fatal("wasted")
	}
	if w.tickCare(); a.HP != 50+nanoGives {
		t.Fatal("energy:", a.HP)
	}
	if w.applyMobHit(a, 20); a.HP != 50+nanoGives-15 {
		t.Fatal("blow:", a.HP)
	}
	w.clock += nanoTicks
	if w.nanoHours(a) != 0 {
		t.Fatal("still there")
	}
}

func TestMindThingsAreSaved(t *testing.T) {
	w := testWorld()
	for _, s := range [][2]string{
		{"robot", `{"Owner":"ana","Job":8,"Smart":true,"Name":"Nina","Want":44,"Count":9}`},
		{"hub", `{"Owner":"ana","Orders":[{"Item":100,"N":5}],"Knows":[2,250]}`},
		{"grower", `{"Owner":"ana","Has":true,"Kind":4,"Left":900}`},
	} {
		if err := w.Restore(s[0], "900,900", s[1]); err != nil {
			t.Fatal(s[0], err)
		}
	}
	at := [2]int{900, 900}
	if r := w.robots[at]; !r.Smart || r.Name != "Nina" || r.Want != ItemCopperOre || r.Count != 9 {
		t.Error(r)
	}
	if h := w.hubs[at]; len(h.Orders) != 1 || h.Orders[0].N != 5 || len(h.Knows) != 1 {
		t.Error(h)
	}
	if g := w.growers[at]; g.Kind != CropTomato || g.Left != 900 {
		t.Error(g)
	}
}
