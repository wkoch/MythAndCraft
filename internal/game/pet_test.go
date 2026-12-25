package game

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// clearing makes a player with a home on open ground.
func clearing(t *testing.T, w *World, name string) (*Player, *Home) {
	t.Helper()
	p := newcomer(w, name)
	tx, ty := away(w, p)
	for y := ty - 16; y <= ty+16; y++ {
		for x := tx - 16; x <= tx+16; x++ {
			w.tmap.SetTile(x, y, tilemap.TileGrass)
		}
	}
	p.X, p.Y = tileCenter(tx, ty+1)
	p.Inventory = map[ItemID]int{ItemTent: 1}
	w.tryPlace(p, tx, ty, ItemTent)
	h := w.homeOf(name)
	if h == nil {
		t.Fatal("no home")
	}
	p.X, p.Y = tileCenter(tx, ty+4)
	return p, h
}

// runPets lets creatures and pets live for a while.
func runPets(w *World, now *time.Time, seconds float64) {
	for range int(seconds * 20) {
		*now = now.Add(50 * ms)
		w.tickCount++
		w.tickMobs(0.05, *now)
		w.tickPets(0.05, *now)
	}
}

// Three meals make a friend, who looks the same as before and is there again
// after the world is closed.
func TestStrayBecomesPet(t *testing.T) {
	w := testWorld()
	p, _ := clearing(t, w, "ana")
	now := time.Now()
	m := w.addMob(MobPup, p.X+40, p.Y)
	id := m.ID
	feed := func() { w.tryInteract(p, int(m.X)/tilemap.TileSize, int(m.Y)/tilemap.TileSize) }
	if feed(); m.Fed != 0 {
		t.Fatal("ate nothing at all")
	}
	w.hurtMob(p, m, 50, now)
	p.Inventory[ItemMeat] = 5
	for range strayMeals {
		if w.mobs[id] == nil {
			t.Fatal("gone too soon")
		}
		feed()
	}
	own := w.petsOf("ana")
	if len(own) != 1 || w.mobs[id] != nil || p.Inventory[ItemMeat] != 5-strayMeals {
		t.Fatalf("pets %v, meat %d", own, p.Inventory[ItemMeat])
	}
	a := own[0]
	if a.Kind != PetDog || a.Coat != strayCoat(id) || a.Name == "" {
		t.Fatalf("got %+v", a)
	}
	a.Love, a.Stays = 55, true
	data, _ := json.Marshal(a)
	w2 := testWorld()
	if err := w2.Restore("pet", spotKey(a.ID, 0), string(data)); err != nil {
		t.Fatal(err)
	}
	if b := w2.pets[a.ID]; b == nil || b.Name != a.Name || b.Love != 55 || !b.Stays || w2.nextPet != a.ID {
		t.Fatalf("came back as %+v", b)
	}
}

// Caresses count once in a while, for anyone; the rest is up to the owner.
func TestCareForPet(t *testing.T) {
	w := testWorld()
	p, _ := clearing(t, w, "ana")
	other := newcomer(w, "bia")
	other.X, other.Y = p.X, p.Y
	a := w.adopt(p, PetDog, 1, p.X+20, p.Y)
	love := a.Love
	for range 5 {
		w.askPet(p, a.ID, PetAskPat, 0, "")
	}
	if a.Love != love+petPat {
		t.Fatalf("love went from %d to %d", love, a.Love)
	}
	w.askPet(other, a.ID, PetAskName, 0, "Roubado")
	w.askPet(other, a.ID, PetAskStay, 1, "")
	if a.Name == "Roubado" || a.Stays {
		t.Fatal("obeyed a stranger")
	}
	w.askPet(p, a.ID, PetAskName, 0, "Um nome comprido demais")
	if n := len([]rune(a.Name)); n != nameMax {
		t.Fatalf("name %q", a.Name)
	}
	weak := w.bite(a, p)
	a.Fed = w.Day() - 1
	if w.bite(a, p) >= weak {
		t.Fatal("bites as hard when hungry")
	}
	p.Inventory[ItemRoast] = 2
	w.askPet(p, a.ID, PetAskFeed, 0, "")
	w.askPet(p, a.ID, PetAskFeed, 0, "")
	if p.Inventory[ItemRoast] != 1 || a.Fed != w.Day() {
		t.Fatalf("roasts %d, fed on %d", p.Inventory[ItemRoast], a.Fed)
	}
}

// A dog goes along, and goes after beasts and what its owner hunts.
func TestDogHelps(t *testing.T) {
	w := testWorld()
	p, _ := clearing(t, w, "ana")
	now := time.Now()
	a := w.adopt(p, PetDog, 0, p.X, p.Y+20)
	p.X += 700
	runPets(w, &now, 1)
	if !near(a.X, a.Y, p.X, p.Y, 120) {
		t.Fatalf("left behind by %.0f", dist(a.X, a.Y, p.X, p.Y))
	}
	deer := w.addMob(MobDeer, p.X+90, p.Y)
	runPets(w, &now, 1)
	if deer.HP != mobTypes[MobDeer].MaxHP {
		t.Fatal("bit a deer nobody was hunting")
	}
	deer.X, deer.Y = p.X+60, p.Y
	w.hurtMob(p, deer, 1, now)
	before := p.Life.Did[didPrey]
	for range 60 {
		runPets(w, &now, 0.5)
	}
	if w.mobs[deer.ID] != nil || p.Life.Did[didPrey] != before+1 {
		t.Fatalf("the deer got away: %+v", w.mobs[deer.ID])
	}
	wolf := w.addMob(MobWolf, p.X+150, p.Y)
	runPets(w, &now, 12)
	if w.mobs[wolf.ID] != nil && wolf.HP == mobTypes[MobWolf].MaxHP {
		t.Fatal("ignored a beast")
	}
	p.Vehicle = VehicleCar
	runPets(w, &now, 0.2)
	if len(w.visiblePets(p)) != 0 {
		t.Fatal("runs after a car")
	}
	p.Vehicle = VehicleNone
	runPets(w, &now, 0.2)
	if len(w.visiblePets(p)) != 1 {
		t.Fatal("did not get out of the car")
	}
}

// Rats spoil a field that has no cat, a little; a cat catches them.
func TestCatKeepsRatsAway(t *testing.T) {
	field := func(w *World, h *Home) []*Crop {
		var out []*Crop
		for i := range 8 {
			c := &Crop{Kind: 0, Grown: cropTypes[0].Grow}
			w.crops[CropKey{h.TX - 4 + i, h.TY + 4}] = c
			out = append(out, c)
		}
		return out
	}
	spoiled := func(all []*Crop) (n int) {
		for _, c := range all {
			if c.Grown < cropTypes[0].Grow {
				n++
			}
		}
		return n
	}
	for _, cat := range []bool{false, true} {
		w := testWorld()
		p, h := clearing(t, w, "ana")
		plants := field(w, h)
		now := time.Now()
		if cat {
			x, y := tileCenter(h.TX, h.TY+2)
			w.adopt(p, PetCat, 0, x, y).Stays = true
		}
		p.X -= 900 // too far to scare them
		x, y := tileCenter(h.TX+9, h.TY+4)
		rat := w.addMob(MobRat, x, y)
		runPets(w, &now, 70)
		if w.mobs[rat.ID] != nil {
			t.Fatalf("cat %v: the rat never left", cat)
		}
		if n := spoiled(plants); cat && n > 0 || !cat && n != ratBites {
			t.Fatalf("cat %v: %d plants spoiled", cat, n)
		}
	}
}

// Someone comes by for whoever has no pet, and rats only where there is a field.
func TestStraysShowUp(t *testing.T) {
	w := testWorld()
	_, h := clearing(t, w, "ana")
	setHour(w, 10)
	count := func(kind MobType) (n int) {
		for _, m := range w.mobs {
			if m.Type == kind {
				n++
			}
		}
		return n
	}
	for range 2000 {
		w.tickStrays()
	}
	if n := count(MobPup) + count(MobStray); n != 1 {
		t.Fatalf("%d strays", n)
	}
	for range 3000 {
		w.tickRats()
	}
	if count(MobRat) != 0 {
		t.Fatal("rats with nothing to eat")
	}
	for i := range ratCrops {
		w.crops[CropKey{h.TX - 2 + i, h.TY + 3}] = &Crop{Grown: 1000}
	}
	for range 3000 {
		w.tickRats()
	}
	if n := count(MobRat); n == 0 || n > ratsMost {
		t.Fatalf("%d rats", n)
	}
}

// A pet that comes along is never held back by rocks and trees, nor ends up
// sitting in one, and nobody is held back by it.
func TestPetsGoThroughTheWoods(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	tx, ty := away(w, p)
	now := time.Now()
	for y := ty - 20; y <= ty+20; y++ {
		for i, wood := range []tilemap.Tile{tilemap.TileTree, tilemap.TileRock, tilemap.TileIronOre, tilemap.TileBush, tilemap.TileTree} {
			if y != ty { // only the owner has a way through
				w.tmap.SetTile(tx+3+i*2, y, wood)
				w.tmap.SetTile(tx+4+i*2, y, wood)
			}
		}
	}
	for _, kind := range []uint8{PetDog, PetCat} {
		p.X, p.Y = tileCenter(tx, ty)
		a := w.adopt(p, kind, 0, p.X, p.Y+20)
		runPets(w, &now, 1)
		for _, in := range []Input{{Right: true}, {Left: true}} {
			p.Input = in
			for range 60 {
				ox, oy := p.X, p.Y
				w.movePlayer(p, 0.05)
				if gone := dist(ox, oy, p.X, p.Y); gone < w.speedOf(p)*0.05-0.01 {
					t.Fatalf("kind %d: the owner was held back: %.2f", kind, gone)
				}
				ox, oy = a.X, a.Y
				runPets(w, &now, 0.05)
				if d := dist(ox, oy, a.X, a.Y); d > 30 {
					t.Fatalf("kind %d: was carried over %.0f", kind, d)
				}
				if d := dist(a.X, a.Y, p.X, p.Y); d > 160 {
					t.Fatalf("kind %d: left behind by %.0f", kind, d)
				}
			}
			p.Input = Input{}
			runPets(w, &now, 2)
			if tilemap.Hits(w.tmap.IsSolid, a.X, a.Y, petSize, petSize) {
				t.Fatalf("kind %d: sat down inside something", kind)
			}
		}
		if s := w.visiblePets(p); len(s) == 0 || !s[0].Along {
			t.Fatalf("not seen as coming along: %+v", s)
		}
		delete(w.pets, a.ID)
	}
	// Walls and water are still in the way.
	for _, tile := range []tilemap.Tile{tilemap.TileWall, tilemap.TileFence, tilemap.TileWater} {
		w.tmap.SetTile(tx, ty-3, tile)
		if !w.petStops(tx, ty-3) {
			t.Errorf("goes through %d", tile)
		}
	}
}
