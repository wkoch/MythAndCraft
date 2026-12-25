package game

import (
	"encoding/json"
	"math/bits"
	"strings"
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// walkable lists the tiles someone can walk to.
func walkable(w *World, from [2]int) map[[2]int]bool {
	seen := map[[2]int]bool{from: true}
	for list := [][2]int{from}; len(list) > 0; list = list[1:] {
		for _, d := range [...][2]int{{0, 1}, {1, 0}, {0, -1}, {-1, 0}} {
			at := [2]int{list[0][0] + d[0], list[0][1] + d[1]}
			if !seen[at] && !w.tmap.IsSolid(at[0], at[1]) {
				seen[at] = true
				list = append(list, at)
			}
		}
	}
	return seen
}

func beside(seen map[[2]int]bool, tx, ty int) bool {
	return seen[[2]int{tx, ty + 1}] || seen[[2]int{tx + 1, ty}] || seen[[2]int{tx - 1, ty}] || seen[[2]int{tx, ty - 1}]
}

func TestOtherWorldsAreWhole(t *testing.T) {
	for seed := int64(1); seed <= 6; seed++ {
		w := NewWorld(Config{TickRate: 50 * time.Millisecond, Speed: 200, Seed: seed, MapCW: 96, MapCH: 48})
		w.Open()
		m := w.realms[RealmMoon]
		seen := walkable(w, m.land)
		if len(seen) < 8000 {
			t.Fatalf("seed %d: only %d tiles of the Moon can be walked", seed, len(seen))
		}
		for i, s := range ruinSites {
			tx, ty := m.plan.MinTX+s.At[0], m.plan.MinTY+s.At[1]+s.H/2+1
			if !seen[[2]int{tx, ty}] {
				t.Errorf("seed %d: can't get to %s", seed, s.Name)
			}
			if inside := seen[[2]int{tx, ty - s.H/2 + 1}]; inside != (i+1 != ruinTemple) {
				t.Errorf("seed %d: the way into %s: %v", seed, s.Name, inside)
			}
		}
		for _, at := range tabletSpot {
			if !beside(seen, m.plan.MinTX+at[0], m.plan.MinTY+at[1]) {
				t.Errorf("seed %d: a tablet out of reach", seed)
			}
		}
		if d := w.realms[RealmGarden].door; !beside(seen, d[0], d[1]) {
			t.Errorf("seed %d: the way to the garden is closed", seed)
		}
		for n := 1; n <= berths; n++ {
			if b := w.berth(n); w.tmap.GetTile(b[0], b[1]).IsSolid() || w.zoneAt(b[0], b[1]) == nil {
				t.Errorf("seed %d: berth %d", seed, n)
			}
		}
		crystals := 0
		for y := range m.plan.H {
			for x := range m.plan.W {
				if tx, ty := m.plan.MinTX+x, m.plan.MinTY+y; w.tmap.GetTile(tx, ty) == tilemap.TileMoonCrystal && beside(seen, tx, ty) {
					crystals++
				}
			}
		}
		if crystals < 14 {
			t.Errorf("seed %d: %d crystals", seed, crystals)
		}
		for i, at := range w.secretAt {
			r := w.realms[secretRealm[i]]
			if w.tmap.GetTile(at[0], at[1]) != tilemap.TileSecret || !beside(walkable(w, r.land), at[0], at[1]) {
				t.Errorf("seed %d: secret %d can't be reached", seed, i)
			}
		}
		for _, k := range [...]RealmKind{RealmAbyss, RealmHeart, RealmGarden} {
			if d := w.realms[k].door; w.tmap.GetTile(d[0], d[1]) != tilemap.TilePortal || w.tmap.IsSolid(d[0], d[1]+1) {
				t.Errorf("seed %d: bad door to world %d", seed, k)
			}
			if r := w.realms[k]; w.realmAt(r.land[0], r.land[1]) != k {
				t.Errorf("world %d isn't where it should", k)
			}
		}
	}
}

// onTheMoon takes a player there, in a suit.
func onTheMoon(w *World, p *Player) *tilemap.Plan {
	r := w.realms[RealmMoon]
	p.Inventory[ItemSuit] = 1
	p.Life.Air = airMax
	w.journey(p, RealmMoon, r.land[0], r.land[1])
	return r.plan
}

func TestToTheMoonAndBack(t *testing.T) {
	w := testWorld()
	a, b, c := newcomer(w, "ana"), newcomer(w, "beto"), newcomer(w, "caio")
	tx, ty := away(w, a)
	b.X, b.Y = a.X, a.Y+40
	c.X, c.Y = a.X-30, a.Y
	w.weather, w.weatherUntil = Sunny, w.clock+DayLengthTicks
	a.Life.Known = []KnowID{KnowRocket}
	a.Inventory[ItemPad], a.Inventory[ItemSpaceship], a.Inventory[ItemGasoline] = 1, 1, 60
	w.tryPlace(a, tx+1, ty, ItemPad)
	at := [2]int{tx + 1, ty}
	d := w.pads[at]
	set := func(step int) { w.trySetPad(a, at[0], at[1], step) }
	set(proto.PadShip)
	set(proto.PadRocket)
	set(proto.PadFuel)
	if !d.Ship || d.Rocket || d.Fuel != shipFuel || w.tmap.GetTile(at[0], at[1]) != tilemap.TilePadShip {
		t.Fatal("not ready:", *d)
	}
	if set(proto.PadMoon); d.At != 0 {
		t.Fatal("took off without knowing how")
	}
	a.Life.Known = append(a.Life.Known, KnowSpaceflight)
	if set(proto.PadMoon); d.At != 0 {
		t.Fatal("took off without a suit")
	}
	a.Inventory[ItemSuit], b.Inventory[ItemSuit] = 1, 1
	if set(proto.PadMoon); d.At == 0 {
		t.Fatal("didn't count")
	}
	hp := c.HP
	w.clock = d.At
	w.tickPads(time.Now())
	if w.realmOf(a) != RealmMoon || w.realmOf(b) != RealmMoon || w.realmOf(c) != RealmEarth || c.HP != hp {
		t.Fatal("wrong people on the Moon")
	}
	if w.wear(a) != WearSuit || w.under(a.X, a.Y) || w.dark(a.X, a.Y) || w.chill(a) != 0 {
		t.Fatal("the Moon isn't a mine")
	}
	berth := w.berth(d.Berth)
	if w.tmap.GetTile(berth[0], berth[1]) != tilemap.TileShip || w.tmap.GetTile(at[0], at[1]) != tilemap.TilePad || a.Life.Did[didLaunch] != 1 {
		t.Fatal("no ship there")
	}
	if c.X, c.Y = tileCenter(tx, ty); w.canMine(c, at[0], at[1]) {
		t.Fatal("a pad waits for its ship")
	}
	// It is remembered.
	saved, _ := json.Marshal(d)
	delete(w.pads, at)
	if err := w.Restore("pad", spotKey(at[0], at[1]), string(saved)); err != nil {
		t.Fatal(err)
	}
	d = w.pads[at]
	if d.Berth == 0 || len(d.Crew) != 2 {
		t.Fatal("forgot the ship", *d)
	}
	// b went along and may bring it back; whoever is far stays.
	a.X += 600
	b.X, b.Y = tileCenter(berth[0], berth[1]+1)
	w.tryInteract(b, berth[0], berth[1])
	if m := said(b, proto.TypeShip); len(m) != 1 || m[0]["mine"] != true {
		t.Fatal("no window of the ship")
	}
	w.tryShip(b, berth[0], berth[1])
	w.clock = d.At
	w.tickPads(time.Now())
	if w.realmOf(b) != RealmEarth || !near(b.X, b.Y, a.X, a.Y, 1e9) || w.realmOf(a) != RealmMoon || !d.Ship || d.Berth != 0 || d.Fuel != 0 {
		t.Fatal("bad trip home")
	}
	if w.tmap.GetTile(berth[0], berth[1]).IsSolid() || w.tmap.GetTile(at[0], at[1]) != tilemap.TilePadShip {
		t.Fatal("the ship is in two places")
	}
	// The capsule is for everyone, but asks first.
	fx, fy := w.realms[RealmMoon].plan.MinTX+fieldAt[0], w.realms[RealmMoon].plan.MinTY+fieldAt[1]
	a.X, a.Y = tileCenter(fx, fy+1)
	w.tryInteract(a, fx, fy)
	if w.realmOf(a) != RealmMoon {
		t.Fatal("left without asking")
	}
	if w.tryInteract(a, fx, fy); w.realmOf(a) != RealmEarth {
		t.Fatal("the capsule failed")
	}
}

func TestAirOnTheMoon(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	if w.airLeft(a) != 0 {
		t.Fatal("there is air on Earth")
	}
	m := onTheMoon(w, a)
	w.tickAir()
	if w.airLeft(a) != 101 {
		t.Fatal("there is air by the capsule:", w.airLeft(a))
	}
	out := func() { a.X, a.Y = tileCenter(m.MinTX+fieldAt[0]+16, m.MinTY+fieldAt[1]) }
	out()
	for range airMax/watchEvery - 1 {
		w.tickAir()
	}
	if a.HP != a.MaxHP() || a.Life.Air != watchEvery {
		t.Fatal("eight minutes of air", a.Life.Air)
	}
	a.Inventory[ItemAirTank] = 1
	if w.tickAir(); a.Life.Air != tankFills || a.Inventory[ItemAirTank] != 0 {
		t.Fatal("the cylinder")
	}
	a.Life.Air = 0
	if w.tickAir(); a.HP >= a.MaxHP() {
		t.Fatal("no air should hurt")
	}
	for range 20 {
		w.tickAir()
	}
	w.wakeFainted()
	if w.realmOf(a) != RealmEarth || a.HP <= 0 {
		t.Fatal("nobody dies there")
	}
	// A module has air, light, power and a bed.
	onTheMoon(w, a)
	out()
	tx, ty := a.tile()
	for dy := -2; dy <= 2; dy++ {
		for dx := -2; dx <= 3; dx++ {
			w.put(tx+dx, ty+dy, tilemap.TileMoonDust)
		}
	}
	a.Inventory[ItemModule], a.Inventory[ItemHealPod], a.Inventory[ItemCampfire], a.Inventory[ItemTent] = 1, 1, 1, 1
	w.tryPlace(a, tx+2, ty, ItemCampfire)
	w.tryPlace(a, tx+2, ty, ItemTent)
	if a.Inventory[ItemCampfire] != 1 || a.Inventory[ItemTent] != 1 {
		t.Fatal("a fire without air")
	}
	w.tryPlace(a, tx+1, ty, ItemModule)
	w.tryPlace(a, tx, ty+1, ItemHealPod)
	a.Life.Air = 100
	w.tickPower()
	w.tickAir()
	if w.tmap.GetTile(tx+1, ty) != tilemap.TileModule || a.Life.Air != 100+airFills || !w.lit(a.X, a.Y) || w.tmap.GetTile(tx, ty+1) != tilemap.TileHealPodOn {
		t.Fatal("the module doesn't work")
	}
	a.HP = 5
	w.tryInteract(a, tx, ty+1)
	if a.HP != a.MaxHP() {
		t.Fatal("not healed")
	}
	a.HP = 5
	if w.tryInteract(a, tx, ty+1); a.HP != 5 {
		t.Fatal("only once a day")
	}
	setHour(w, 22)
	if w.tryInteract(a, tx+1, ty); a.Sleep != SleepBed {
		t.Fatal("no bed in the module")
	}
	a.Sleep = Awake
	// Nothing is ridden there but the rover, and only there.
	a.Inventory[ItemHorse], a.Inventory[ItemRover] = 1, 1
	walk := w.speedOf(a)
	if w.tryToggleMount(a, false); a.Vehicle != VehicleRover || w.speedOf(a) <= 2*walk || walk <= a.Speed {
		t.Fatal("the rover")
	}
	w.journey(a, RealmEarth, 768+60, 844)
	if w.ride(a, vehicleSpec(VehicleRover)); a.Vehicle != VehicleNone {
		t.Fatal("a rover on Earth")
	}
	if w.tryPlace(a, 768+61, 844, ItemModule); w.tmap.GetTile(768+61, 844) == tilemap.TileModule {
		t.Fatal("a module on Earth")
	}
}

func TestWatchers(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	m := onTheMoon(w, a)
	for range 200 {
		w.tickWatchers()
	}
	if len(w.mobs) != 0 {
		t.Fatal("the field is safe")
	}
	a.X, a.Y = tileCenter(m.MinTX+100, m.MinTY+78)
	a.X, a.Y = w.freeSpotNear(a.X, a.Y)
	for range 400 {
		w.tickWatchers()
	}
	if n := len(w.mobs); n != watchersNear {
		t.Fatal("watchers:", n)
	}
	for _, b := range w.mobs {
		if b.Type != MobWatcher || w.zoneAt(int(b.X)/32, int(b.Y)/32) != nil {
			t.Fatal("bad watcher")
		}
	}
	// The plasma goes through both.
	clear(w.mobs)
	b1, b2 := w.addMob(MobWatcher, a.X+120, a.Y), w.addMob(MobWatcher, a.X+200, a.Y)
	pr := &Projectile{ID: 1, OwnerPlayer: a.ID, Type: ShotPlasma, X: b1.X, Y: b1.Y, Damage: 160}
	w.projectiles[1] = pr
	w.arrowHits(pr, time.Now())
	w.arrowHits(pr, time.Now())
	pr.X = b2.X
	w.arrowHits(pr, time.Now())
	if full := mobTypes[MobWatcher].MaxHP; b1.HP != full-160 || b2.HP != full-160 {
		t.Fatal("plasma:", b1.HP, b2.HP)
	}
}

func lines(p *Player) string {
	var out []string
	for _, m := range said(p, proto.TypeSysMsg) {
		out = append(out, m["text"].(string))
	}
	return strings.Join(out, "\n")
}

func TestRuins(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	m := onTheMoon(w, a)
	r := a.ruins()
	at := func(kind, dx, dy int) (int, int) {
		s := ruinSites[kind-1].At
		return m.MinTX + s[0] + dx, m.MinTY + s[1] + dy
	}
	stand := func(kind, dx, dy int) (int, int) {
		tx, ty := at(kind, dx, dy)
		a.X, a.Y = tileCenter(tx, ty+1)
		return tx, ty
	}
	solved := func(kind int) bool { return r.Solved&(1<<(kind-1)) != 0 }

	// The tale really tells one single order.
	for _, name := range []string{"ana", "beto", "caio", "davi", "eva"} {
		p := &Player{Name: name}
		tale := strings.Join(p.pillarTale(), " ")
		o := p.pillarOrder()
		if !strings.Contains(tale, "uma coisa só: "+pillarSigns[o[0]]) || !strings.Contains(tale, "chegou "+pillarSigns[o[4]]) {
			t.Fatal(tale)
		}
	}
	spots := [][2]int{{-5, -1}, {-3, 2}, {0, 0}, {3, 2}, {5, -1}}
	touch := func(sign int) {
		tx, ty := stand(ruinMemory, spots[sign][0], spots[sign][1])
		w.tryInteract(a, tx, ty)
	}
	o := a.pillarOrder()
	touch(o[0])
	touch(o[2])
	if r.Step != 0 {
		t.Fatal("a wrong pillar should put them all out")
	}
	for _, sign := range o {
		touch(sign)
	}
	if !solved(ruinMemory) {
		t.Fatal("memory")
	}

	// Every scramble can be solved: try all the ways of touching nine lamps.
	stand(ruinLight, 0, -1)
	start := a.lamps()
	if start == 511 {
		t.Fatal("already lit")
	}
	for ways := range 512 {
		got := start
		for i := range 9 {
			if ways&(1<<i) != 0 {
				got ^= lampCross(i)
			}
		}
		if got == 511 {
			for i := range 9 {
				if ways&(1<<i) != 0 {
					w.ruinPick(a, i)
				}
			}
			break
		}
	}
	if !solved(ruinLight) {
		t.Fatal("light")
	}

	stand(ruinWord, 0, -3)
	if w.ruinPick(a, 0); r.Tries != 0 || solved(ruinWord) {
		t.Fatal("can't read it yet")
	}
	for _, s := range tabletSpot {
		a.X, a.Y = tileCenter(m.MinTX+s[0], m.MinTY+s[1]+1)
		w.tryInteract(a, m.MinTX+s[0], m.MinTY+s[1])
	}
	words := map[int]bool{}
	for i := range ruinTablets {
		for _, word := range a.tabletWords(i) {
			words[word] = true
		}
	}
	if r.Tablets != 15 || len(words) != len(ancientSound) {
		t.Fatal("tablets")
	}
	stand(ruinWord, 0, -3)
	for range 5 {
		_, means, order := a.phrase()
		if means[0] == means[1] || means[0] == means[2] || means[0] == means[3] {
			t.Fatal("two right answers", means)
		}
		for i, v := range order {
			if v == 3 {
				w.ruinPick(a, i)
				break
			}
		}
	}
	if r.Tries != 5 || solved(ruinWord) {
		t.Fatal("wrong answers", r.Tries)
	}
	_, _, order := a.phrase()
	for i, v := range order {
		if v == 0 {
			w.ruinPick(a, i)
			break
		}
	}
	if !solved(ruinWord) {
		t.Fatal("word")
	}

	stand(ruinWeight, 0, -1)
	if w.ruinPick(a, 0); r.Offers != 0 {
		t.Fatal("offered nothing")
	}
	given := map[int]ItemID{}
	for item, age := range ageOf {
		if age <= weighsAges && given[age] == 0 && item != ItemSuit {
			given[age] = item
		}
	}
	for age := 1; age <= weighsAges; age++ {
		if given[age] == 0 {
			t.Fatal("nothing of age", age)
		}
		a.Inventory[given[age]]++
		w.ruinPick(a, age-1)
	}
	if !solved(ruinWeight) {
		t.Fatalf("weight %b", r.Offers)
	}

	a.X, a.Y = tileCenter(at(ruinSilence, 0, 0))
	a.Input = Input{}
	for i := 0; i < 30; i++ {
		w.tickRuins()
	}
	a.Input.Left = true
	w.tickRuins()
	a.Input.Left = false
	if r.still != 0 || solved(ruinSilence) {
		t.Fatal("moving breaks it")
	}
	for i := 0; i < HourTicks/watchEvery+1; i++ {
		w.tickRuins()
	}
	if !solved(ruinSilence) || r.Found&(1<<(ruinSilence-1)) == 0 {
		t.Fatal("silence", r.still)
	}

	stand(ruinMercy, 0, -1)
	if w.ruinPick(a, careJewel); a.Inventory[ItemMoonCrystal] != jewelGives {
		t.Fatal("no jewel")
	}
	a.Inventory[ItemBattery], a.Inventory[ItemNanobots] = 4, 1
	if w.ruinPick(a, careBattery); r.Cared != 0 {
		t.Fatal("it doesn't trust them today")
	}
	w.clock += DayLengthTicks
	w.ruinPick(a, careCompany)
	w.ruinPick(a, careBattery)
	w.ruinPick(a, careWounds)
	if r.Cared != 3 || a.Inventory[ItemBattery] != 0 {
		t.Fatal("care", r.Cared)
	}
	tx, ty := stand(ruinTemple, 0, 7)
	w.tryInteract(a, tx, ty)
	if a.Y < float64(ty*32) {
		t.Fatal("the temple is still closed")
	}
	stand(ruinMercy, 0, -1)
	if w.ruinPick(a, careCompany); r.Solved != ruinSix {
		t.Fatal("mercy")
	}

	stand(ruinTemple, 0, 7)
	w.tryInteract(a, tx, ty)
	if a.Y > float64(ty*32) {
		t.Fatal("the door should open")
	}
	stand(ruinTemple, 0, -2)
	w.ruinPick(a, 1)
	if a.shines() {
		t.Fatal("by accident")
	}
	if w.ruinPick(a, 0); !a.shines() || len(a.Life.Known) != len(knowledge) {
		t.Fatal("not enlightened")
	}
	// It all fits in the save.
	data, _ := json.Marshal(a.Life)
	resp := make(chan *Player, 1)
	joinCmd{JoinParams{Name: "ana", HasSaved: true, X: a.X, Y: a.Y, Life: string(data), Energy: 100}, resp}.apply(w)
	if b := <-resp; !b.shines() || w.realmOf(b) != RealmMoon || b.ruins().Solved != 127 {
		t.Fatal("forgot it")
	}
}

func TestEnlightened(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := away(w, a)
	b.X, b.Y = a.X+40, a.Y
	a.Inventory[ItemSmartRifle], a.Inventory[ItemCartridge] = 1, 50
	w.enlighten(a)
	now := time.Now()

	// Nothing hurts them, nobody hunts them, and they hurt nobody.
	setHour(w, 23)
	m := w.addMob(MobWolf, a.X, a.Y+40)
	spec := mobTypes[MobWolf]
	b.Away = true
	if w.targetOf(m, &spec, now) != nil {
		t.Fatal("the wolf shouldn't mind")
	}
	b.Away = false
	if w.targetOf(m, &spec, now) != b {
		t.Fatal("but b is another matter")
	}
	w.applyMobHit(a, 90)
	w.drain(a, 500)
	if a.HP != a.MaxHP() {
		t.Fatal("hurt")
	}
	a.Input = Input{Mine: true, MineX: tx, MineY: ty + 1}
	w.processCombat(a, now)
	w.hurtMob(a, m, 10, now)
	if m.HP != spec.MaxHP || len(w.projectiles) != 0 {
		t.Fatal("they hurt the wolf")
	}
	w.put(tx+1, ty+1, tilemap.TileTree)
	a.Input = Input{Mine: true, MineX: tx + 1, MineY: ty + 1}
	for range 200 {
		w.processMining(a)
	}
	if w.tmap.GetTile(tx+1, ty+1) != tilemap.TileTree {
		t.Fatal("cut a tree")
	}
	a.Input = Input{}

	// Talking and helping opens the hidden worlds, one by one.
	m.HP = 5
	said(a, "")
	w.speak(a, m.ID, 0, 0)
	if s := said(a, proto.TypeSoul); len(s) != 1 || s[0]["wish"].(float64) != wishHeal || s[0]["says"] == "" {
		t.Fatal("the wolf didn't talk", s)
	}
	w.speak(b, m.ID, 0, 0)
	if len(said(b, proto.TypeSoul)) != 0 {
		t.Fatal("b understands wolves")
	}
	w.help(a, m.ID, 0, 0)
	if m.HP != spec.MaxHP || a.Life.Light.Helped != 1 {
		t.Fatal("no help")
	}
	w.help(a, m.ID, 0, 0)
	b.HP = 10
	w.healOther(a, b)
	b.HP = 10
	w.healOther(a, b)
	if b.HP != b.MaxHP() || a.Life.Light.Helped != 2 {
		t.Fatal("someone counts once a day", a.Life.Light.Helped)
	}
	d := w.realms[RealmAbyss].door
	w.blink(a, w.realms[RealmAbyss].land[0], w.realms[RealmAbyss].land[1], now)
	if w.realmOf(a) != RealmEarth {
		t.Fatal("too soon for the abyss")
	}
	w.clock += DayLengthTicks
	b.HP = 10
	w.healOther(a, b)
	if a.Life.Light.Open != 1<<RealmAbyss {
		t.Fatal("no portal")
	}

	// They go anywhere, on the water too.
	w.blink(a, d[0], d[1]+4, now)
	if !near(a.X, a.Y, float64(d[0]*32), float64((d[1]+4)*32), 100) || !w.tmap.GetTile(a.tile()).IsWater() {
		t.Fatal("not at sea")
	}
	a.Input = Input{Down: true}
	y := a.Y
	w.movePlayer(a, 0.05)
	a.Input = Input{}
	if a.Y <= y {
		t.Fatal("they walk on water")
	}
	a.X, a.Y = tileCenter(d[0], d[1]+1)
	w.tryInteract(a, d[0], d[1])
	if w.realmOf(a) != RealmAbyss || w.canEditTile(a, 0, 0) != true {
		t.Fatal("the portal")
	}
	ax, ay := a.tile()
	if w.canEditTile(a, ax, ay) {
		t.Fatal("nobody changes the abyss")
	}
	b.X, b.Y = tileCenter(d[0], d[1]+1)
	if w.tryInteract(b, d[0], d[1]); w.realmOf(b) != RealmEarth {
		t.Fatal("b went in")
	}

	// Seven secrets, seven powers.
	for i, at := range w.secretAt {
		a.X, a.Y = tileCenter(at[0], at[1]+1)
		w.tryInteract(a, at[0], at[1])
		if bits.OnesCount(uint(a.Life.Light.Secrets)) != i+1 {
			t.Fatal("secret", i)
		}
	}
	w.journey(a, RealmEarth, tx, ty)
	b.X, b.Y = a.X+40, a.Y
	w.usePower(a, powerSky, 1, now)
	if w.weather != Rain && w.weather != Snowfall {
		t.Fatal("no rain")
	}
	if w.usePower(a, powerSky, 0, now); w.weather == Sunny {
		t.Fatal("once a day")
	}
	w.put(tx, ty+2, tilemap.TileSoil)
	w.crops[CropKey{tx, ty + 2}] = &Crop{Kind: CropWheat}
	if w.usePower(a, powerGrow, 0, now); !w.crops[CropKey{tx, ty + 2}].ripe() {
		t.Fatal("it should be ripe")
	}
	bear := w.addMob(MobBear, b.X+90, b.Y)
	bs := mobTypes[MobBear]
	w.usePower(a, powerCalm, 0, now)
	if w.targetOf(bear, &bs, now) != nil {
		t.Fatal("still furious")
	}
	if !w.lit(a.X, a.Y) {
		t.Fatal("their light keeps beasts away")
	}
	// Friends come along if they want to.
	cx, cy := w.tmap.Camp(tilemap.East)
	w.usePower(a, powerInvite, 0, now)
	w.accept(b, a.ID, now)
	w.blink(a, cx+3, cy+4, now.Add(time.Minute-time.Second))
	if !near(a.X, a.Y, b.X, b.Y, 200) || w.tmap.SideOf(int(b.X)/32) != tilemap.East {
		t.Fatal("b stayed behind")
	}
	w.blink(a, tx, ty, now.Add(2*time.Minute))
	if near(a.X, a.Y, b.X, b.Y, 2000) {
		t.Fatal("one trip each time")
	}

	// Any shape, and always the light.
	for _, n := range []int{int(MobRabbit), int(MobDragon), formTame, formFolk + 3, formPeople + 2*EraSpace + 1, 0} {
		w.takeForm(a, n)
		if int(a.form()) != n {
			t.Fatal("shape", n)
		}
	}
	w.takeForm(a, int(MobDragon))
	w.takeForm(a, formPeople+2*len(eraNames))
	w.takeForm(b, int(MobRabbit))
	if a.form() != uint8(MobDragon) || b.form() != 0 {
		t.Fatal("bad shapes")
	}
	b.X, b.Y = a.X, a.Y
	if o := w.visibleOthers(b); len(o) != 1 || !o[0].Light || o[0].Form != uint8(MobDragon) {
		t.Fatal("b should see the light")
	}
}

func TestEveryCreatureTalks(t *testing.T) {
	for id, s := range mobTypes {
		if len(soulSays[id]) < 3 || soulNames[id] == "" || s.Mood == Hunter && soulEats(id).Count == 0 {
			t.Error("creature", id)
		}
	}
	w := testWorld()
	a := newcomer(w, "ana")
	w.enlighten(a)
	for k := range RealmKind(realmKinds) {
		if k > RealmMoon {
			a.X, a.Y = tileCenter(w.realms[k].land[0], w.realms[k].land[1])
			tx, ty := a.tile()
			said(a, "")
			if w.askSpirit(a, tx, ty); len(said(a, proto.TypeSoul)) != 1 {
				t.Error("the voice of", realmNames[k])
			}
		}
	}
}

func TestSpaceBase(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	h := &Home{ID: 500, Owner: "ana", TX: tx, TY: ty - 1, Level: levelSpace}
	h.Land = h.fullLand()
	h.zone = h.zoneOf(h.Land)
	w.homes[500] = h
	w.zones = append(w.zones, h.zone)
	w.clock = 3 * SeasonDays * DayLengthTicks
	w.clock += 12 * HourTicks
	if w.SeasonNow() != Winter {
		t.Fatal("not winter")
	}
	tomato := &cropTypes[CropWheat]
	for k := range cropTypes {
		if !cropTypes[k].growsIn(Winter) {
			tomato = &cropTypes[k]
		}
	}
	if !w.inSeason(tomato, tx, ty+2) || w.inSeason(tomato, tx+200, ty) {
		t.Fatal("only under the domes")
	}
	if w.padNeeds(&Pad{Ship: true}, tx, ty+3) != 0 || w.padNeeds(&Pad{Ship: true}, tx+200, ty) != shipFuel {
		t.Fatal("fuel")
	}
}
