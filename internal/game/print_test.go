package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

func TestPressPrintsSeveral(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	tx, ty := away(w, p)
	p.Life.Known = []KnowID{KnowFire, KnowReading, KnowBooks}
	p.Inventory = map[ItemID]int{ItemSheet: 12, ItemInk: 2, ItemHide: 2}
	w.tmap.SetTile(tx+1, ty, tilemap.TilePress)
	w.tryWrite(p, KnowFire, true)
	if p.Inventory[bookOf(KnowFire)] != 0 {
		t.Fatal("printed without knowing how")
	}
	p.Life.Known = append(p.Life.Known, KnowPress)
	w.tryWrite(p, KnowFire, true)
	if p.Inventory[bookOf(KnowFire)] != printCopies || p.Inventory[ItemSheet] != 0 || p.Life.Did[didWrite] != 1 {
		t.Fatalf("bag %v, did %v", p.Inventory, p.Life.Did)
	}
}

func TestLibrary(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := away(w, a)
	b.X, b.Y = a.X, a.Y+40
	a.Inventory = map[ItemID]int{ItemBookcase: 1, bookOf(KnowBronze): 2}
	w.tryPlace(a, tx+1, ty, ItemBookcase)
	s := w.shelves[[2]int{tx + 1, ty}]
	if s == nil || s.Owner != "ana" {
		t.Fatal("no bookcase")
	}
	w.shelfAsk(a, proto.TypeShelfPut, tx+1, ty, KnowBronze)
	if s.Books[KnowBronze] != 1 || a.Inventory[bookOf(KnowBronze)] != 1 {
		t.Fatal("the book isn't there")
	}
	w.shelfAsk(b, proto.TypeShelfStudy, tx+1, ty, KnowBronze)
	if b.knows(KnowBronze) {
		t.Fatal("a caveman read a book")
	}
	var needs func(id KnowID)
	needs = func(id KnowID) {
		for _, n := range knowByID[id].Needs {
			needs(n)
			if !b.knows(n) {
				b.Life.Known = append(b.Life.Known, n)
			}
		}
	}
	needs(KnowBronze)
	needs(KnowReading)
	b.Life.Known = append(b.Life.Known, KnowReading)
	w.shelfAsk(b, proto.TypeShelfStudy, tx+1, ty, KnowBronze)
	if !b.knows(KnowBronze) || s.Books[KnowBronze] != 1 {
		t.Fatal("should have learned, and left the book there")
	}
	w.shelfAsk(b, proto.TypeShelfTake, tx+1, ty, KnowBronze)
	if b.Inventory[bookOf(KnowBronze)] != 0 {
		t.Fatal("took someone else's book")
	}
	w.shelfAsk(a, proto.TypeShelfTake, tx+1, ty, KnowBronze)
	if a.Inventory[bookOf(KnowBronze)] != 2 || len(s.Books) != 0 {
		t.Fatal("the owner can't take it back")
	}
	b.X += 2000
	b.Inventory[bookOf(KnowBronze)] = 1
	w.shelfAsk(b, proto.TypeShelfPut, tx+1, ty, KnowBronze)
	if len(s.Books) != 0 {
		t.Fatal("from too far away")
	}
}

func TestKegOpensTheMountain(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := away(w, a)
	b.X, b.Y = tileCenter(tx+4, ty+3)
	a.X, a.Y = tileCenter(tx, ty)
	kx, ky := tx+2, ty
	// Something of the wild, and something someone built.
	ox, oy := 0, 0
	for y := ky - 200; y < ky+200 && ox == 0; y++ {
		for x := kx - 200; x < kx+200; x++ {
			if w.tmap.GeneratedAt(x, y) == tilemap.TileIronOre && w.tmap.GetTile(x-1, y) == w.tmap.GroundAt(x-1, y) && w.tmap.GetTile(x-2, y) == w.tmap.GroundAt(x-2, y) {
				ox, oy = x, y
				break
			}
		}
	}
	if ox == 0 {
		t.Skip("no iron around in this world")
	}
	kx, ky = ox-1, oy
	a.X, a.Y = tileCenter(kx-1, ky)
	a.Inventory[ItemKeg] = 1
	w.tryPlace(a, kx, ky, ItemKeg)
	if w.tmap.GetTile(kx, ky) != tilemap.TileKeg {
		t.Fatal("no keg")
	}
	w.tmap.SetTile(kx, ky+1, tilemap.TilePlankWall)
	w.tryInteract(a, kx, ky)
	if len(w.fuses) != 1 {
		t.Fatal("no fuse")
	}
	w.tickFuses(time.Now())
	if w.tmap.GetTile(kx, ky) != tilemap.TileKeg {
		t.Fatal("too soon")
	}
	before := a.HP
	w.clock += fuseTicks
	w.tickFuses(time.Now())
	if w.tmap.GetTile(ox, oy) == tilemap.TileIronOre || w.tmap.GetTile(kx, ky) == tilemap.TileKeg {
		t.Fatal("nothing broke")
	}
	if w.tmap.GetTile(kx, ky+1) != tilemap.TilePlankWall {
		t.Fatal("broke someone's wall")
	}
	if a.HP != before-blastHurts {
		t.Fatalf("energy went from %d to %d", before, a.HP)
	}
	iron := 0
	for _, g := range w.ground {
		if g.Item == ItemIronOre {
			iron++
		}
	}
	if iron == 0 || len(w.fuses) != 0 {
		t.Fatal("no iron on the ground")
	}
}

func TestMusket(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	away(w, p)
	setHour(w, 12)
	p.Inventory = map[ItemID]int{ItemMusket: 1, ItemCartridge: 2, ItemBow: 1, ItemArrow: 5}
	deer := w.addMob(MobDeer, p.X+400, p.Y+20)
	p.Input = Input{Mine: true, MineX: int(p.X)/32 + 9, MineY: int(p.Y) / 32}
	now := time.Now()
	w.processCombat(p, now)
	w.processCombat(p, now.Add(time.Second)) // still loading
	if p.Inventory[ItemCartridge] != 1 || len(w.projectiles) != 1 {
		t.Fatalf("%d cartridges, %d balls", p.Inventory[ItemCartridge], len(w.projectiles))
	}
	for _, pr := range w.projectiles {
		if pr.Type != ShotBall || pr.Damage < 100 {
			t.Fatal("not a musket ball")
		}
	}
	if !deer.Scared.After(now) {
		t.Fatal("the deer didn't hear it")
	}
	p.Inventory[ItemCartridge] = 0
	if g := p.gun(); g == nil || g.Ammo != ItemArrow {
		t.Fatal("should go back to the bow")
	}
}

func TestFireworkScaresBeasts(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	away(w, p)
	setHour(w, 23)
	wolf := w.addMob(MobWolf, p.X+100, p.Y)
	p.Inventory[ItemFirework] = 1
	w.tryUse(p, ItemFirework)
	hp := p.HP
	for i := 0; i < 80; i++ {
		w.tickMobs(0.05, time.Now())
	}
	if d := dist(p.X, p.Y, wolf.X, wolf.Y); d < 250 || p.HP != hp || p.Inventory[ItemFirework] != 0 {
		t.Fatalf("the wolf is at %.0f", d)
	}
}

func TestDoctorCakeAndMusic(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	away(w, a)
	b.X, b.Y = a.X+60, a.Y
	a.HP, b.HP = 50, 10
	a.Inventory[ItemMedKit], a.Inventory[ItemCake] = 1, 1
	w.tryUse(a, ItemMedKit)
	if a.Inventory[ItemMedKit] != 1 {
		t.Fatal("used without knowing surgery")
	}
	a.Life.Known = append(a.Life.Known, KnowSurgery)
	w.tryUse(a, ItemMedKit)
	if a.Inventory[ItemMedKit] != 0 || b.HP != b.MaxHP() && b.HP != 10+kitHeals {
		t.Fatalf("beto has %d", b.HP)
	}
	a.HP, b.HP = 5, 5
	w.tryUse(a, ItemCake)
	if a.HP <= 5 || b.HP <= 5 {
		t.Fatal("nobody ate")
	}
	b.HP, a.Inventory[ItemFiddle] = 5, 1
	w.tryUse(a, ItemFiddle)
	if !w.playing(a) {
		t.Fatal("no music")
	}
	for i := 0; i < 100; i++ {
		a.PlayUntil = w.clock + 5
		w.tickMusic()
	}
	if b.HP != 5+songPerDay {
		t.Fatalf("music gave %d", b.HP-5)
	}
	w.tryUse(a, ItemFiddle)
	if w.playing(a) {
		t.Fatal("still playing")
	}
}

func TestBalloon(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := away(w, a)
	b.X, b.Y = a.X+20, a.Y
	for x := tx + 2; x < tx+20; x++ {
		for y := ty - 5; y < ty+5; y++ {
			w.tmap.SetTile(x, y, tilemap.TileRock)
		}
	}
	a.Inventory[ItemBalloon] = 1
	w.weather = Sunny
	w.tryToggleMount(a, true)
	if w.flying(a) {
		t.Fatal("flew without coal")
	}
	a.Inventory[ItemCoal] = 3
	w.tryToggleMount(a, true)
	w.tryToggleMount(b, false)
	if !w.flying(a) || !w.flying(b) {
		t.Fatal("not in the air")
	}
	a.Input = Input{Right: true}
	for i := 0; i < 20; i++ {
		w.movePlayer(a, 0.05)
		w.tickGuests()
	}
	if x, _ := a.tile(); x < tx+6 || b.X != a.X {
		t.Fatal("rocks stop a balloon")
	}
	w.tryToggleMount(a, true)
	if !w.flying(a) {
		t.Fatal("landed on rocks")
	}
	coal := a.Inventory[ItemCoal]
	for i := 0; i < 150; i++ {
		w.movePlayer(a, 0.05)
	}
	if a.Inventory[ItemCoal] >= coal {
		t.Fatal("burned no coal")
	}
	w.tickGuests()
	for y := -3; y <= 3; y++ {
		for x := -3; x <= 3; x++ {
			ax, ay := a.tile()
			w.tmap.SetTile(ax+x, ay+y, tilemap.TileGrass)
		}
	}
	w.tryToggleMount(a, true)
	w.tickGuests()
	if a.Vehicle != VehicleNone || b.Vehicle != VehicleNone || tilemap.SolidAt(w.tmap, b.X, b.Y, PlayerSize, PlayerSize) {
		t.Fatal("should be on the ground")
	}
}

func TestSpyglassClearsTheMap(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	setHour(w, 12)
	bits := func() (n int) {
		for _, b := range p.Life.Seen {
			for ; b != 0; b &= b - 1 {
				n++
			}
		}
		return
	}
	before := bits()
	p.Inventory[ItemSpyglass] = 1
	w.tryUse(p, ItemSpyglass)
	if bits() < before+60 || p.Inventory[ItemSpyglass] != 1 || len(said(p, proto.TypeSeen)) != 1 {
		t.Fatalf("saw %d chunks", bits()-before)
	}
}

// The materials of a castle or a palace don't fit in a bag.
func TestHomeGrowsFromItsChest(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	tx, ty := away(w, p)
	p.X, p.Y = tileCenter(tx, ty+2)
	p.Inventory = map[ItemID]int{ItemTent: 1}
	w.tryPlace(p, tx, ty, ItemTent)
	p.Life.Known = []KnowID{KnowHut, KnowHouse}
	grow := func(l int, split bool) {
		h := w.homeOf("ana")
		for i, c := range homeSpecs[l].Cost {
			if split && i == 0 {
				w.chestOf(h).Inventory[c.Item] = c.Count - 1
				p.Inventory[c.Item] = 1
				continue
			}
			p.Inventory[c.Item] = c.Count
		}
		w.tryGrowHome(p)
	}
	grow(2, false)
	grow(3, true)
	h := w.homeOf("ana")
	if h.Level != 3 || len(w.chestOf(h).Inventory) != 0 || inventoryTotal(p.Inventory) != 0 {
		t.Fatalf("level %d, chest %v, bag %v", h.Level, w.chestOf(h).Inventory, p.Inventory)
	}
}
