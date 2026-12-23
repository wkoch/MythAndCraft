package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// TestM19_Livestock covers the animal loop:
//
//  1. Deploy: releasing a chicken on an owned farm consumes the item and
//     spawns an animal entity.
//  2. Gating: releasing off an owned plot (wild / unowned) fails.
//  3. Produce: an animal becomes ready after its produce interval.
//  4. Collect: interacting with a ready animal grants produce + resets the
//     timer; collecting again immediately yields nothing.
//  5. Economy: animals are buyable, produce is sellable.
//  6. Restore: AddAnimal rebuilds an animal with its produce timer intact.
func TestM19_Livestock(t *testing.T) {
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 16, MapCH: 16,
	})

	// Buy a farm so the player owns a plot to deploy onto. Put the player
	// inside the first farm zone and fund the purchase.
	f := firstFarm(w)
	inX := float64(f.MinTX+1)*tilemap.TileSize + tilemap.TileSize/2
	inY := float64(f.MinTY+1)*tilemap.TileSize + tilemap.TileSize/2

	respCh := make(chan *Player, 1)
	joinCmd{params: JoinParams{Name: "rancher"}, resp: respCh}.apply(w)
	p := <-respCh
	p.X, p.Y = inX, inY
	p.Money = FarmPrice
	w.tryBuyFarm(p)
	if f.Owner != "rancher" {
		t.Fatalf("setup: farm purchase failed")
	}

	tx, ty := f.MinTX+1, f.MinTY+1
	w.tmap.SetTile(tx, ty, tilemap.TileGrass)

	// 2. Gating first: deploying on a wild tile must fail.
	wildTX, wildTY := w.centerX+60, w.centerY+10
	p.Inventory[ItemChicken] = 1
	// Move player next to the wild tile so range passes but ownership fails.
	p.X = float64(wildTX)*tilemap.TileSize + tilemap.TileSize/2
	p.Y = float64(wildTY)*tilemap.TileSize + tilemap.TileSize/2
	w.tryPlace(p, wildTX, wildTY, ItemChicken)
	if len(w.animals) != 0 {
		t.Fatalf("animal should not deploy off an owned plot")
	}
	if p.Inventory[ItemChicken] != 1 {
		t.Fatalf("failed deploy must not consume the item")
	}

	// 1. Deploy on the owned farm.
	p.X, p.Y = inX, inY
	w.tryPlace(p, tx, ty, ItemChicken)
	if len(w.animals) != 1 {
		t.Fatalf("deploy on owned farm should spawn one animal, got %d", len(w.animals))
	}
	if p.Inventory[ItemChicken] != 0 {
		t.Fatalf("deploy should consume the chicken item")
	}
	var a *Animal
	for _, x := range w.animals {
		a = x
	}
	if a.Owner != "rancher" || a.Type != AnimalChicken {
		t.Fatalf("deployed animal wrong: owner=%q type=%d", a.Owner, a.Type)
	}

	// 3 + 4. Not ready yet → collecting yields nothing.
	atx, aty := a.tileOf()
	before := p.Inventory[ItemEgg]
	w.tryInteract(p, atx, aty) // player is on the farm, in range
	if p.Inventory[ItemEgg] != before {
		t.Fatalf("collecting an unripe animal should yield nothing")
	}

	// Backdate the produce timer so it's ready, then collect.
	spec := animalTypes[AnimalChicken]
	a.LastProduceAt = time.Now().Add(-spec.ProduceInterval - time.Second)
	if !a.ready(time.Now()) {
		t.Fatalf("animal should be ready after its interval")
	}
	// Re-place player onto the animal's current tile for the collect range check.
	p.X = float64(atx)*tilemap.TileSize + tilemap.TileSize/2
	p.Y = float64(aty)*tilemap.TileSize + tilemap.TileSize/2
	w.tryInteract(p, atx, aty)
	if got := p.Inventory[ItemEgg] - before; got != 1 {
		t.Fatalf("collecting a ready chicken should grant 1 egg, got %d", got)
	}
	if a.ready(time.Now()) {
		t.Fatalf("collect should reset the produce timer")
	}
	// Immediate second collect yields nothing.
	before = p.Inventory[ItemEgg]
	w.tryInteract(p, atx, aty)
	if p.Inventory[ItemEgg] != before {
		t.Fatalf("second immediate collect should yield nothing")
	}

	// 5. Economy.
	if _, ok := BuyPrice(ItemChicken); !ok {
		t.Fatalf("chicken should be buyable")
	}
	if _, ok := BuyPrice(ItemCow); !ok {
		t.Fatalf("cow should be buyable")
	}
	if _, ok := SellPrice(ItemEgg); !ok {
		t.Fatalf("egg should be sellable")
	}
	if _, ok := SellPrice(ItemMilk); !ok {
		t.Fatalf("milk should be sellable")
	}

	// 6. Restore: AddAnimal with a long-ago produce time comes back ready.
	w2 := NewWorld(Config{TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 16, MapCH: 16})
	w2.AddAnimal(7, AnimalCow, inX, inY, "rancher", time.Now().Add(-time.Hour))
	got, ok := w2.animals[7]
	if !ok {
		t.Fatalf("AddAnimal should restore the animal")
	}
	if !got.ready(time.Now()) {
		t.Fatalf("restored animal past its interval should be ready")
	}
	if w2.nextAnimalID <= 7 {
		t.Fatalf("nextAnimalID should advance past a restored id, got %d", w2.nextAnimalID)
	}

	t.Logf("M19 probe passed: deploy(gated)→produce→collect→sell + restore")
}
