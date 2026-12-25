package game

import (
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// powerAt puts a full solar panel on a tile.
func powerAt(w *World, tx, ty int) {
	w.solars[[2]int{tx, ty}] = &Solar{Charge: solarMax}
	w.put(tx, ty, tilemap.TileSolar)
	w.tickPower()
}

func TestSolarPower(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	a.Inventory = map[ItemID]int{ItemSolar: 1, ItemBulb: 1}
	setHour(w, 10)
	w.weather = Sunny
	w.tryPlace(a, tx+1, ty, ItemSolar)
	w.tryPlace(a, tx-1, ty, ItemBulb)
	s := w.solars[[2]int{tx + 1, ty}]
	if s == nil || w.powered(tx, ty) {
		t.Fatal("it starts empty")
	}
	for range 60 {
		w.tickPower()
	}
	if !w.powered(tx, ty) || w.powered(tx+solarReach+3, ty) || w.tmap.GetTile(tx-1, ty) != tilemap.TileBulbOn {
		t.Fatal("no power in the sun")
	}
	// A sunny day is enough for the night after it.
	s.Charge = 0
	for h := uint64(DawnHour); h < sunSets; h++ {
		setHour(w, h)
		for range HourTicks / factoryTicks {
			w.tickPower()
		}
	}
	for range 11 * HourTicks / factoryTicks {
		setHour(w, 23)
		w.tickPower()
	}
	if s.Charge == 0 {
		t.Error("out before dawn")
	}
	for range 14 * HourTicks / factoryTicks {
		w.tickPower()
	}
	if s.Charge != 0 || w.powered(tx, ty) {
		t.Error("it can't last forever in the dark")
	}
	w.breakTile(a, tx+1, ty, tilemap.TileSolar)
	if len(w.solars) != 0 || a.Inventory[ItemSolar] != 1 {
		t.Error("should come back whole")
	}
}

func TestModernHouseHasPower(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	h := &Home{ID: 500, Owner: "ana", TX: tx, TY: ty - 1, Level: levelModern}
	w.raise(h, nil)
	if !w.powered(tx, ty) || !w.powered(tx, ty+5) || w.powered(tx, ty+modernReach+4) || !w.openBed(h.bed()) {
		t.Error("the roof should feed the house")
	}
}

func TestNetwork(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	b.Life.Side = tilemap.East
	tx, ty := away(w, a)
	a.Inventory = map[ItemID]int{ItemComputer: 1, ItemAntenna: 1, bookOf(KnowBronze): 1}
	w.tryPlace(a, tx+1, ty, ItemComputer)
	w.tryPlace(a, tx+1, ty+1, ItemAntenna)
	w.tryInteract(a, tx+1, ty)
	if len(said(a, proto.TypeNet)) != 0 {
		t.Fatal("without power")
	}
	powerAt(w, tx-1, ty)
	w.tryInteract(a, tx+1, ty)
	if m := said(a, proto.TypeNet); len(m) != 1 || m[0]["online"] != true || m[0]["phone"] == true {
		t.Fatal("window:", m)
	}
	// Only who knows how puts a book there, and whoever is ready studies it.
	put := func() { w.netAsk(a, proto.TypeNetPut, proto.Ask{Know: uint8(KnowBronze)}) }
	if put(); w.web.Books[KnowBronze] != "" {
		t.Fatal("knows nothing of it")
	}
	a.Life.Known = append(a.Life.Known, KnowInternet)
	if put(); w.web.Books[KnowBronze] != "ana" || a.Inventory[bookOf(KnowBronze)] != 0 {
		t.Fatal("not published")
	}
	study := func() { w.netAsk(b, proto.TypeNetStudy, proto.Ask{Know: uint8(KnowBronze)}) }
	b.X, b.Y = a.X, a.Y+400
	b.Life.Known = []KnowID{KnowReading, KnowCopper}
	if study(); b.knows(KnowBronze) {
		t.Fatal("with no device")
	}
	b.Inventory[ItemPhone] = 1
	if study(); !b.knows(KnowBronze) {
		t.Fatal("should have learned")
	}
	// Mail crosses the sea, but not the languages.
	delete(w.players, b.ID)
	b.Name = "beto"
	w.homes[7] = &Home{ID: 7, Owner: "beto", Level: 1, zone: &Zone{}}
	w.netAsk(a, proto.TypeNetMail, proto.Ask{To: "beto", Text: "  venha colher tomate amanhã cedo "})
	w.netAsk(a, proto.TypeNetMail, proto.Ask{To: "ninguém", Text: "oi"})
	if len(w.web.Mail) != 1 || w.web.Mail["beto"][0].Text != "venha colher tomate amanhã cedo" {
		t.Fatal(w.web.Mail)
	}
	w.players[b.ID] = b
	said(b, "")
	w.tellMail(b)
	if m := said(b, proto.TypeSysMsg); len(m) != 1 {
		t.Fatal(m)
	}
	w.sendNet(b)
	m := said(b, proto.TypeNet)
	mail := m[0]["mail"].([]any)[0].(map[string]any)
	if mail["foreign"] != true || strings.Contains(mail["text"].(string), "tomate") {
		t.Fatal("letter:", mail)
	}
	if w.tellMail(b); len(said(b, proto.TypeSysMsg)) != 0 {
		t.Fatal("already read")
	}
	// Buying from afar, and far from any signal.
	w.stalls[[2]int{40, 40}] = &Stall{Owner: "carla", Offers: []swapOffer{{ItemCount{ItemBread, 2}, coins(3)}}}
	w.containers[ContainerKey{40, 40}] = newContainer(map[ItemID]int{ItemBread: 5})
	b.Inventory[ItemCoin] = 10
	w.tryStallBuy(b, 40, 40, 0)
	if b.Inventory[ItemBread] != 2 || b.Inventory[ItemCoin] != 7 || w.containers[ContainerKey{40, 40}].Inventory[ItemCoin] != 3 {
		t.Fatal("no delivery:", b.Inventory)
	}
	b.X += (antennaReach + 5) * tilemap.TileSize
	w.tryStallBuy(b, 40, 40, 0)
	if b.Inventory[ItemBread] != 2 || w.online(b) || w.npcNear(b, 1) != nil {
		t.Fatal("no signal here")
	}
	w.satellites[proto.PadTalk] = &Satellite{By: "ana", Until: w.Day()}
	if !w.online(b) || w.npcNear(b, 1) == nil {
		t.Fatal("a satellite reaches everywhere")
	}
}

func TestRobots(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := away(w, a)
	a.Inventory = map[ItemID]int{ItemRobot: 1}
	for y := ty - robotReach; y <= ty+robotReach; y++ {
		for x := tx - robotReach; x <= tx+robotReach; x++ {
			w.put(x, y, tilemap.TileGrass)
		}
	}
	w.tryPlace(a, tx+1, ty, ItemRobot)
	base := [2]int{tx + 1, ty}
	r, c := w.robots[base], w.containers[ContainerKey{tx + 1, ty}]
	if r == nil || c == nil {
		t.Fatal("no robot")
	}
	now := time.Now()
	run := func(seconds int) {
		for range seconds * 20 {
			now = now.Add(50 * ms)
			w.tickRobots(0.05, now)
		}
	}
	w.put(tx+5, ty, tilemap.TileTree)
	w.put(tx+5, ty+2, tilemap.TileTree)
	b.X, b.Y = a.X, a.Y
	if w.trySetRobot(b, proto.Ask{TX: tx + 1, TY: ty, N: JobWood}); r.Job != JobNone || w.canMine(b, tx+1, ty) {
		t.Fatal("it isn't theirs")
	}
	w.trySetRobot(a, proto.Ask{TX: tx + 1, TY: ty, N: JobWood})
	if run(20); c.Inventory[ItemWood] != 0 || r.state != RobotNoPower {
		t.Fatal("without power")
	}
	powerAt(w, tx-1, ty)
	run(30)
	if c.Inventory[ItemWood] != 6 || w.tmap.GetTile(tx+5, ty) == tilemap.TileTree || r.state != RobotRests || a.Life.Did[got(ItemWood)] != 6 {
		t.Fatal("wood:", c.Inventory, r.state)
	}
	if x, y := tileCenter(tx+1, ty); dist(r.X, r.Y, x, y) > 2 {
		t.Error("it should be back at its base")
	}
	// A field: sows, waters and picks.
	setSeason := w.SeasonNow()
	kind := CropWheat
	c.Inventory = map[ItemID]int{cropTypes[kind].Seed: 1}
	w.put(tx+3, ty+1, tilemap.TileSoil)
	w.trySetRobot(a, proto.Ask{TX: tx + 1, TY: ty, N: JobField})
	run(12)
	key := CropKey{tx + 3, ty + 1}
	crop := w.crops[key]
	if crop == nil || !crop.Wet || crop.Kind != kind || w.SeasonNow() != setSeason {
		t.Fatal("not sown:", crop)
	}
	crop.Wet = false
	run(12)
	if !crop.Wet {
		t.Fatal("not watered")
	}
	crop.Grown = cropTypes[kind].Grow
	run(12)
	if c.Inventory[ItemWheat] == 0 || w.crops[key] == nil || w.crops[key] == crop {
		t.Fatal("picked and sown again:", c.Inventory)
	}
	// Someone else's land is out of bounds, and a full base stops it.
	z := &Zone{Type: ZoneHome, Owner: "beto", MinTX: tx + 4, MinTY: ty - 5, MaxTX: tx + 8, MaxTY: ty + 5}
	w.zones = append(w.zones, z)
	w.put(tx+5, ty, tilemap.TileRock)
	w.trySetRobot(a, proto.Ask{TX: tx + 1, TY: ty, N: JobStone})
	if run(20); c.Inventory[ItemStone] != 0 {
		t.Fatal("that rock belongs to someone")
	}
	z.Owner = "ana"
	c.Inventory = map[ItemID]int{ItemClay: BigCap - 2}
	if run(20); c.Inventory[ItemStone] != 0 || r.state != RobotFull {
		t.Fatal("there is no room")
	}
	delete(c.Inventory, ItemClay)
	if run(20); c.Inventory[ItemStone] != 3 {
		t.Fatal("now it should:", c.Inventory)
	}
	// Its owner's animals.
	ax, ay := tileCenter(tx, ty+2)
	w.animals[1] = newAnimal(1, AnimalChicken, ax, ay, "ana", now.Add(-time.Hour))
	w.trySetRobot(a, proto.Ask{TX: tx + 1, TY: ty, N: JobAnimals})
	if run(10); c.Inventory[ItemEgg] != 1 {
		t.Fatal("no egg:", c.Inventory)
	}
	if v := w.visibleRobots(a); len(v) != 1 {
		t.Fatal(v)
	}
	a.Inventory = map[ItemID]int{}
	w.breakTile(a, tx+1, ty, tilemap.TileRobotBase)
	if len(w.robots) != 0 || a.Inventory[ItemRobot] != 1 || len(w.ground) == 0 {
		t.Fatal("everything comes back")
	}
}

func TestRocket(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	a.Inventory = map[ItemID]int{ItemPad: 1, ItemRocket: 2, ItemSatellite: 1, ItemGasoline: 50}
	w.weather = Cloudy
	w.weatherUntil = w.clock + 100*HourTicks
	w.tryPlace(a, tx+1, ty, ItemPad)
	d := w.pads[[2]int{tx + 1, ty}]
	if d == nil {
		t.Fatal("no pad")
	}
	step := func(n int) { w.trySetPad(a, tx+1, ty, n) }
	step(proto.PadFuel)
	step(proto.PadSatellite)
	if d.Fuel != 0 || d.Satellite {
		t.Fatal("first the rocket")
	}
	step(proto.PadRocket)
	step(proto.PadRain)
	if w.tmap.GetTile(tx+1, ty) != tilemap.TilePadRocket || d.At != 0 {
		t.Fatal("no fuel yet")
	}
	step(proto.PadFuel)
	if d.Fuel != rocketFuel || a.Inventory[ItemGasoline] != 50-rocketFuel {
		t.Fatal("fuel:", d.Fuel)
	}
	if step(proto.PadRain); d.At != 0 {
		t.Fatal("nobody here knows how")
	}
	a.Life.Known = append(a.Life.Known, KnowRocket)
	step(proto.PadSky)
	if d.At != 0 {
		t.Fatal("there is no satellite in it")
	}
	fly := func() {
		w.clock += countTicks
		w.tickPads(time.Now())
	}
	step(proto.PadRain)
	if d.At == 0 || w.canMine(a, tx+1, ty) {
		t.Fatal("should be counting")
	}
	hp := a.HP
	fly()
	if a.HP >= hp || !w.weather.wet() && w.weather != Snowfall || w.tmap.GetTile(tx+1, ty) != tilemap.TilePad || a.Life.Did[didLaunch] != 1 || d.Rocket || d.Fuel != 0 {
		t.Fatal("rain, and a burn for who stayed so close")
	}
	step(proto.PadRocket)
	step(proto.PadFuel)
	step(proto.PadSatellite)
	w.setWeather(Storm, 5*HourTicks)
	if step(proto.PadSky); d.At != 0 {
		t.Fatal("not in a storm")
	}
	w.setWeather(Sunny, 5*HourTicks)
	step(proto.PadSky)
	fly()
	if !w.satellite(proto.PadSky) || w.satellite(proto.PadMap) || d.Satellite || len(w.orbits()) != 1 {
		t.Fatal("not up there")
	}
	// What was foreseen comes true.
	next := slices.Clone(w.foresee(forecastSpells))
	for i, s := range next {
		if w.changeWeather(); w.weather != s.Kind {
			t.Fatal("spell", i, "was", s.Kind, "and came", w.weather)
		}
	}
	w.coming = []spell{{Storm, HourTicks}}
	if w.weather == Storm {
		w.weather = Sunny
	}
	if seasonWeather[w.SeasonNow()][Storm] > 0 {
		a.Inventory[ItemPhone] = 1
		w.satellites[proto.PadTalk] = &Satellite{Until: w.Day()}
		w.weatherUntil = w.clock + HourTicks/2
		said(a, "")
		w.warnStorm()
		w.warnStorm()
		if len(said(a, proto.TypeSysMsg)) != 1 {
			t.Error("one warning")
		}
	}
	w.clock += (satDays + 1) * DayLengthTicks
	w.tickSatellites()
	if w.satellite(proto.PadSky) || len(w.satellites) != 0 {
		t.Error("they come down some day")
	}
}

func TestMapFromAbove(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	a.Inventory[ItemPhone] = 1
	w.satellites[proto.PadTalk] = &Satellite{Until: w.Day()}
	w.netAsk(a, proto.TypeNetMap, proto.Ask{})
	if w.sawAll(a) {
		t.Fatal("no satellite for that")
	}
	w.satellites[proto.PadMap] = &Satellite{Until: w.Day()}
	w.netAsk(a, proto.TypeNetMap, proto.Ask{})
	if !w.sawAll(a) || len(a.Life.Heard) != len(w.places) {
		t.Fatal("should show everything")
	}
	said(a, "")
	w.tickPhones()
	if m := said(a, proto.TypeGPS); len(m) != 1 || len(m[0]["people"].([]any)) != 1 || len(said(b, proto.TypeGPS)) != 0 {
		t.Fatal("dots:", m)
	}
}

func TestElectricCar(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	a.Inventory = map[ItemID]int{ItemElectricCar: 1}
	w.tryToggleMount(a, false)
	if a.Vehicle != VehicleNone || a.charge() != 1 {
		t.Fatal("it comes without charge")
	}
	powerAt(w, tx-1, ty)
	for range 40 {
		w.chargeCars()
	}
	if a.Life.Charge != chargeMax || a.charge() != 101 {
		t.Fatal("charge:", a.Life.Charge)
	}
	w.tryToggleMount(a, false)
	if a.Vehicle != VehicleElectric || a.EffectiveSpeed() <= a.Speed*vehicleSpec(VehicleCar).SpeedMult {
		t.Fatal("not driving")
	}
	fast := a.EffectiveSpeed()
	w.travel(a, (chargeMax+1)*tilemap.TileSize)
	if a.Life.Charge != 0 || a.EffectiveSpeed() > fast/2 {
		t.Fatal("it ran out")
	}
}

func TestShockGun(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	away(w, a)
	a.Inventory = map[ItemID]int{ItemRifle: 1, ItemCartridge: 5, ItemShockGun: 1}
	if a.gun().Type != ShotBall {
		t.Fatal("no batteries")
	}
	a.Inventory[ItemBattery] = 3
	if a.gun().Type != ShotShock {
		t.Fatal("should prefer it")
	}
	if w.tryUse(a, ItemRifle); a.gun().Type != ShotBall {
		t.Fatal("they picked the rifle")
	}
	w.tryUse(a, ItemShockGun)
	m := w.addMob(MobWolf, a.X+100, a.Y)
	o := w.addMob(MobWolf, a.X+180, a.Y)
	m.HP, o.HP = 1000, 1000
	now := time.Now()
	w.nextProjectileID++
	w.arrowHits(&Projectile{ID: 1, OwnerPlayer: a.ID, Type: ShotShock, X: m.X, Y: m.Y, Damage: shockDamage}, now)
	if m.HP != 1000-shockDamage || o.HP != 1000-shockDamage/2 || !now.Before(m.Stunned) || !now.Before(o.Stunned) {
		t.Fatal("hit:", m.HP, o.HP)
	}
	x := m.X
	for range 20 {
		w.tickMobs(0.05, now)
	}
	if m.X != x {
		t.Error("it can't move")
	}
}

// A fast shot can't jump over a creature between two ticks, near or far, and a
// beast that is already on top of someone is shot too.
func TestShotsDontSkip(t *testing.T) {
	for _, gun := range []ItemID{ItemShockGun, ItemRifle, ItemMachineGun} {
		for d := 20.0; d < 330; d += 7 {
			w := testWorld()
			a := newcomer(w, "ana")
			away(w, a)
			a.Inventory = map[ItemID]int{gun: 1, ItemCartridge: 5, ItemBattery: 5}
			for x := -1; x < 13; x++ {
				tx, ty := a.tile()
				w.tmap.SetTile(tx+x, ty, tilemap.TileGrass)
			}
			clear(w.mobs)
			m := w.addMob(MobWolf, a.X+d, a.Y)
			m.HP = 1000
			a.Input.Mine, a.Input.MineX, a.Input.MineY = true, int(m.X)/tilemap.TileSize, int(m.Y)/tilemap.TileSize
			now := time.Now()
			w.processCombat(a, now)
			for range 10 {
				w.tickProjectiles(0.05, now)
			}
			if m.HP == 1000 || a.Inventory[ItemCartridge]+a.Inventory[ItemBattery] != 9 {
				t.Fatal("missed", gun, d)
			}
		}
	}
}

func TestPatch(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	a.HP = 10
	a.Inventory[ItemPatch] = 2
	w.tryUse(a, ItemPatch)
	w.tryUse(a, ItemPatch)
	if a.Inventory[ItemPatch] != 1 {
		t.Fatal("one at a time")
	}
	w.tickPatches()
	if a.HP != 10+patchGives {
		t.Fatal("energy:", a.HP)
	}
	w.clock += patchTicks
	if w.tickPatches(); a.HP != 10+patchGives {
		t.Fatal("it should be over")
	}
}

func TestRestoreInformation(t *testing.T) {
	w := testWorld()
	put := func(kind, id, data string) {
		t.Helper()
		if err := w.Restore(kind, id, data); err != nil {
			t.Fatal(kind, err)
		}
	}
	put("solar", "5,6", `{"Charge":77}`)
	put("robot", "6,6", `{"Owner":"ana","Job":3}`)
	put("pad", "7,6", `{"Owner":"ana","Rocket":true,"Fuel":9}`)
	put("satellite", "11,0", `{"By":"ana","Until":9}`)
	put("web", "0,0", `{"Books":{"42":"ana","250":"ana"},"Mail":{"beto":[{"From":"ana","Text":"oi"}]}}`)
	if x, _ := tileCenter(6, 6); w.solars[[2]int{5, 6}].Charge != 77 || w.robots[[2]int{6, 6}].Job != 3 || w.robots[[2]int{6, 6}].X != x || w.pads[[2]int{7, 6}].Fuel != 9 ||
		!w.satellite(proto.PadSky) || w.web.Books[250] != "" || len(w.web.Mail["beto"]) != 1 {
		t.Error("something was lost")
	}
}
