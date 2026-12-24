package game

import (
	"math/rand"
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

func dayWorld() *World {
	return NewWorld(Config{TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 16, MapCH: 16})
}

// setHour moves the clock to an hour of the current calendar day.
func setHour(w *World, h int) {
	w.clock = w.clock/DayLengthTicks*DayLengthTicks + uint64(h)*HourTicks
	w.weatherUntil = w.clock + 100*DayLengthTicks
}

func runSleep(w *World, seconds float64) {
	for i := 0.0; i < seconds; i += 0.05 {
		w.tickSleep(0.05)
	}
}

func TestCalendar(t *testing.T) {
	w := dayWorld()
	if w.Day() != 1 || w.SeasonNow() != Spring || w.isNight() {
		t.Fatalf("a new world starts on the first spring morning: day %d season %d", w.Day(), w.SeasonNow())
	}
	w.clock = DayLengthTicks + 5*HourTicks + 999
	if w.Day() != 1 || !w.isNight() {
		t.Fatalf("5:59 still belongs to the night of day 1, got day %d", w.Day())
	}
	w.clock++
	if w.Day() != 2 || w.isNight() {
		t.Fatalf("day 2 should start at 6:00, got day %d", w.Day())
	}
	w.clock = SeasonDays*DayLengthTicks + DawnHour*HourTicks
	if w.SeasonNow() != Summer {
		t.Fatalf("summer should follow after %d days", SeasonDays)
	}
	w.clock = 4*SeasonDays*DayLengthTicks + DawnHour*HourTicks
	if w.SeasonNow() != Spring {
		t.Fatalf("the year should wrap to spring")
	}
}

func TestSleepAndNightAwake(t *testing.T) {
	w := dayWorld()
	bed, ground, awake := joinAndGet(t, w, "cama"), joinAndGet(t, w, "chao"), joinAndGet(t, w, "acordado")
	for _, p := range []*Player{bed, ground, awake} {
		p.HP = 40
	}
	w.trySleep(bed, SleepBed, 500, 500)
	if bed.Sleep != Awake {
		t.Fatal("nobody should fall asleep in the morning")
	}
	setHour(w, 22)
	w.trySleep(bed, SleepBed, 500, 500)
	w.trySleep(ground, SleepGround, 0, 0)
	other := joinAndGet(t, w, "outro")
	w.trySleep(other, SleepBed, 500, 500)
	if other.Sleep != Awake {
		t.Fatal("a bed holds one person")
	}
	runSleep(w, 200)
	if bed.HP != 100 {
		t.Fatalf("a bed should restore everything, got %d", bed.HP)
	}
	if ground.HP != 40+GroundRestPct {
		t.Fatalf("the ground should restore only %d, got %d", GroundRestPct, ground.HP-40)
	}
	// Lying down again the same night gives nothing more.
	ground.Input.Up = true
	runSleep(w, 0.05)
	if ground.Sleep != Awake {
		t.Fatal("moving should wake the player")
	}
	ground.Input.Up = false
	w.trySleep(ground, SleepGround, 0, 0)
	runSleep(w, 200)
	if ground.HP != 40+GroundRestPct {
		t.Fatalf("a second nap in the open gave extra energy: %d", ground.HP)
	}

	w.clock = DayLengthTicks + DawnHour*HourTicks - 1
	w.tickClock()
	if awake.HP != 40-AwakePenaltyPct {
		t.Fatalf("staying up should cost %d, went 40 -> %d", AwakePenaltyPct, awake.HP)
	}
	if bed.HP != 100 || ground.HP != 40+GroundRestPct || bed.Sleep != Awake {
		t.Fatalf("sleepers should wake up without a penalty: %d %d", bed.HP, ground.HP)
	}
}

func TestHospitalBillAndDebt(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "ana")
	p.Money, p.X, p.Y = 15, 100, 100
	p.Inventory[ItemWood] = 10
	w.applyMobHit(p, 999)
	w.sendFaintedToHospital()
	if in := w.buildingAround(int(p.X)/tilemap.TileSize, int(p.Y)/tilemap.TileSize); in == nil || in.Kind != BuildingHospital || p.HP != p.MaxHP() {
		t.Fatalf("should wake up rested at the hospital, at (%.0f,%.0f) with %d", p.X, p.Y, p.HP)
	}
	if p.Money != 0 || p.Debt != HospitalBill-15 || p.Inventory[ItemWood] != 10 {
		t.Fatalf("money %d debt %d wood %d", p.Money, p.Debt, p.Inventory[ItemWood])
	}
	// A second bill adds up.
	p.HP = 0
	w.sendFaintedToHospital()
	if p.Debt != 2*HospitalBill-15 {
		t.Fatalf("debt should add up, got %d", p.Debt)
	}
	// Half of each sale pays the debt.
	debt := p.Debt
	w.trySell(p, ItemWood, 10)
	if p.Money != 5 || p.Debt != debt-5 {
		t.Fatalf("sale of 10 should split 5/5, got money %d debt %d", p.Money, debt-p.Debt)
	}
	// Paying at the hospital's desk.
	p.Money = 500
	p.X, p.Y = tileCenter(w.hospitalTiles[0][0], w.hospitalTiles[0][1]+1)
	w.tryHeal(p)
	if p.Debt != 0 || p.Money != 500-(debt-5) {
		t.Fatalf("paying off: money %d debt %d", p.Money, p.Debt)
	}
}

func TestReturningPlayerEnergy(t *testing.T) {
	w := dayWorld()
	w.clock = 5*DayLengthTicks + 10*HourTicks // day 6
	join := func(e, day int) *Player {
		c := make(chan *Player, 1)
		joinCmd{params: JoinParams{Name: "x", HasSaved: true, X: 100, Y: 100, Energy: e, Day: day, Debt: 7}, resp: c}.apply(w)
		return <-c
	}
	if p := join(30, 6); p.HP != 30 || p.Debt != 7 {
		t.Fatalf("logging out and in must not refill energy or clear debt: %d, %d", p.HP, p.Debt)
	}
	if p := join(30, 5); p.HP != 30+GroundRestPct {
		t.Fatalf("one night away should give some rest, got %d", p.HP)
	}
	if p := join(30, 1); p.HP != 100 {
		t.Fatalf("a long absence should give full rest, got %d", p.HP)
	}
}

func TestRainWatersAndDawnDries(t *testing.T) {
	w := dayWorld()
	w.tmap.SetTile(5, 5, tilemap.TileSoil)
	w.AddCrop(5, 5, CropWheat, 0, false)
	c := w.crops[CropKey{5, 5}]
	w.setWeather(Rain, 1000)
	if !c.Wet || w.tmap.GetTile(5, 5) != tilemap.TileWheat1Wet {
		t.Fatal("rain should water crops")
	}
	w.dryCrops()
	if !c.Wet {
		t.Fatal("crops stay wet while it rains")
	}
	w.setWeather(Sunny, 1000)
	w.dryCrops()
	if c.Wet || w.tmap.GetTile(5, 5) != tilemap.TileWheat1 {
		t.Fatal("soil should be dry at dawn")
	}
}

func TestWeatherFollowsSeason(t *testing.T) {
	rng := rand.New(rand.NewSource(1))
	count := map[Season][weatherKinds]int{}
	for s := Spring; s <= Winter; s++ {
		var n [weatherKinds]int
		last := Sunny
		for i := 0; i < 4000; i++ {
			k := pickWeather(s, last, rng)
			if k == last {
				t.Fatal("weather should change")
			}
			n[k]++
			last = k
		}
		count[s] = n
	}
	if count[Summer][Snowfall] != 0 || count[Spring][Snowfall] != 0 {
		t.Fatal("no snow in spring or summer")
	}
	if count[Winter][Snowfall] < 1000 || count[Summer][Storm] < 500 || count[Spring][Rain] < 800 {
		t.Fatalf("unexpected weather mix: %v", count)
	}
}

func TestStormCanBeDodged(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "a")
	p.X, p.Y = 300, 300
	w.bolts = []bolt{{X: 300, Y: 300, At: w.clock + 2}}
	w.tickStorm()
	if p.HP != 100 || len(w.bolts) != 1 {
		t.Fatal("lightning should wait for its warning")
	}
	w.clock += 2
	w.tickStorm()
	if p.HP != 100-boltDamage || len(w.bolts) != 0 {
		t.Fatalf("lightning should hit once, energy %d", p.HP)
	}
	w.bolts = []bolt{{X: 300 + boltRadius + 5, Y: 300, At: w.clock}}
	w.tickStorm()
	if p.HP != 100-boltDamage {
		t.Fatal("whoever stepped away should be safe")
	}
}

func TestSnowfallCold(t *testing.T) {
	w := dayWorld()
	bare, coat, home := joinAndGet(t, w, "a"), joinAndGet(t, w, "b"), joinAndGet(t, w, "c")
	bare.X, bare.Y = w.tmap.SpawnX(), w.tmap.SpawnY()
	coat.X, coat.Y = bare.X, bare.Y
	coat.Inventory[ItemColdCoat] = 1
	w.weather = Snowfall
	for i := 0; i < 20*60+2; i++ {
		w.applyEnvironment(0.05)
	}
	if home.HP != 100 {
		t.Fatal("it should be warm inside a house")
	}
	if bare.HP != 94 || coat.HP != 100 {
		t.Fatalf("a minute of snowfall should cost 6 without a coat, got %d and %d", 100-bare.HP, 100-coat.HP)
	}
}

func TestNightBeasts(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "a")
	p.X, p.Y = w.tmap.SpawnX()+40*tilemap.TileSize, w.tmap.SpawnY()
	spawn := func(rounds int) (beasts, all int) {
		for i := 0; i < rounds; i++ {
			w.trySpawnMobs()
		}
		for _, m := range w.mobs {
			if w.inSafeZone(m.X, m.Y) {
				t.Fatal("a mob spawned in the village")
			}
			if nightBeast[m.Type] {
				beasts++
			}
		}
		return beasts, len(w.mobs)
	}
	setHour(w, 12)
	b, day := spawn(60)
	if b != 0 || day == 0 {
		t.Fatalf("by day there are mobs but no night animals: %d of %d", b, day)
	}
	setHour(w, 23)
	b, night := spawn(60)
	if b == 0 || night < day*3/2 {
		t.Fatalf("nights should be more dangerous: %d mobs by day, %d by night (%d beasts)", day, night, b)
	}
	if w.mobSpecNow(MobWolf).Damage <= mobTypes[MobWolf].Damage {
		t.Fatal("mobs should hit harder at night")
	}
	setHour(w, 12)
	p.X = 100 // walk away so nobody is watching
	w.trySpawnMobs()
	for _, m := range w.mobs {
		if nightBeast[m.Type] && !near(p.X, p.Y, m.X, m.Y, 700) {
			t.Fatal("night animals should leave at dawn")
		}
	}
}

func TestVillageAndBedAreSafe(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "a")
	p.X, p.Y = w.tmap.SpawnX(), w.tmap.SpawnY()
	z := w.zoneAt(w.centerX, w.centerY)
	x, y := float64(z.MinTX-2)*tilemap.TileSize, p.Y
	for ty := z.MinTY - 2; ty <= z.MaxTY+2; ty++ {
		for tx := z.MinTX - 8; tx < z.MinTX+4; tx++ {
			w.tmap.SetTile(tx, ty, tilemap.TileGrass)
		}
	}
	m := newMob(1, MobBear, x, y)
	w.mobs[1] = m
	w.moveMob(m, mobTypes[MobBear], 200, 0)
	if w.inSafeZone(m.X, m.Y) {
		t.Fatal("mobs must not enter the village")
	}
	p.X, p.Y = m.X-10, m.Y
	p.Sleep = SleepBed
	w.tickMobs(0.05, time.Now())
	if p.HP != 100 {
		t.Fatal("a player in bed must not be attacked")
	}
	p.Sleep = SleepGround
	w.tickMobs(0.05, time.Now())
	if p.HP != 100 {
		t.Fatal("night animals must leave people alone by day")
	}
	setHour(w, 23)
	w.tickMobs(0.05, time.Now())
	if p.HP >= 100 || p.Sleep != Awake {
		t.Fatalf("sleeping outside is dangerous: energy %d sleep %d", p.HP, p.Sleep)
	}
}
