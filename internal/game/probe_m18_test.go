package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// TestM18_Farming covers the farming loop end to end:
//
//  1. Till: interact on grass turns it into soil.
//  2. Plant: placing a seed on soil consumes it and creates a stage-0 crop.
//  3. Grow: tickCrops advances the crop tile as time elapses.
//  4. Harvest: interact on a ripe crop yields CropYield wheat, reverts the
//     tile to soil, and clears the crop.
//  5. Economy: seed is buyable, wheat is sellable.
//  6. Restore: AddCrop rebuilds a crop's stage from elapsed time.
func TestM18_Farming(t *testing.T) {
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 8, MapCH: 8,
	})

	respCh := make(chan *Player, 1)
	joinCmd{params: JoinParams{Name: "farmer"}, resp: respCh}.apply(w)
	p := <-respCh

	// Pick a wild grass tile well north of spawn (clear of the safe zone,
	// houses to the south, farms to the east) so edit gates pass.
	stx := int(w.tmap.SpawnX()) / tilemap.TileSize
	sty := int(w.tmap.SpawnY()) / tilemap.TileSize
	tx := stx
	ty := sty - SafeZoneRadiusTiles - 10
	w.tmap.SetTile(tx, ty, tilemap.TileGrass)
	p.X = float64(tx)*tilemap.TileSize + tilemap.TileSize/2
	p.Y = float64(ty)*tilemap.TileSize + tilemap.TileSize/2

	// 1. Till grass → soil.
	w.tryInteract(p, tx, ty)
	if got := w.tmap.GetTile(tx, ty); got != tilemap.TileSoil {
		t.Fatalf("till failed: tile = %d, want soil", got)
	}

	// 2. Plant a seed on the soil.
	p.Inventory[ItemWheatSeed] = 2
	w.tryPlace(p, tx, ty, ItemWheatSeed)
	if got := w.tmap.GetTile(tx, ty); got != tilemap.TileWheat1 {
		t.Fatalf("plant failed: tile = %d, want wheat1", got)
	}
	if p.Inventory[ItemWheatSeed] != 1 {
		t.Fatalf("plant should consume one seed, have %d", p.Inventory[ItemWheatSeed])
	}
	crop, ok := w.crops[CropKey{TX: tx, TY: ty}]
	if !ok {
		t.Fatalf("plant should register a crop")
	}

	// Planting on non-soil must fail: a fresh grass tile rejects the seed.
	gx := tx + 1
	w.tmap.SetTile(gx, ty, tilemap.TileGrass)
	w.tryPlace(p, gx, ty, ItemWheatSeed)
	if w.tmap.GetTile(gx, ty) == tilemap.TileWheat1 {
		t.Fatalf("seed should not plant on bare grass")
	}
	if p.Inventory[ItemWheatSeed] != 1 {
		t.Fatalf("failed plant must not consume the seed")
	}

	// 3. Grow: nothing happens on dry soil; watered, it reaches stage 1.
	w.tickCrops(GrowStageDuration)
	if crop.Grown != 0 {
		t.Fatalf("a dry crop should not grow")
	}
	w.tryHarvest(p, tx, ty) // no watering can yet
	if crop.Wet {
		t.Fatalf("watering should need a watering can")
	}
	p.Inventory[ItemWateringCan] = 1
	w.tryHarvest(p, tx, ty)
	w.tickCrops(GrowStageDuration)
	if got := w.tmap.GetTile(tx, ty); got != tilemap.TileWheat2Wet {
		t.Fatalf("growth to stage 1 failed: tile = %d, want wheat2", got)
	}

	w.tickCrops(GrowStageDuration)
	if got := w.tmap.GetTile(tx, ty); got != tilemap.TileWheat3 {
		t.Fatalf("growth to ripe failed: tile = %d, want wheat3", got)
	}

	// 4. Harvest the ripe crop.
	before := p.Inventory[ItemWheat]
	w.tryHarvest(p, tx, ty)
	if got := p.Inventory[ItemWheat] - before; got != CropYield {
		t.Fatalf("harvest yield = %d, want %d", got, CropYield)
	}
	if got := w.tmap.GetTile(tx, ty); got != tilemap.TileSoil {
		t.Fatalf("harvest should revert to soil, got %d", got)
	}
	if _, ok := w.crops[CropKey{TX: tx, TY: ty}]; ok {
		t.Fatalf("harvest should clear the crop")
	}

	// Harvesting bare soil (no crop) is a no-op.
	before = p.Inventory[ItemWheat]
	w.tryHarvest(p, tx, ty)
	if p.Inventory[ItemWheat] != before {
		t.Fatalf("harvesting empty soil should yield nothing")
	}

	// 5. Economy: seed buyable, wheat sellable.
	if _, ok := BuyPrice(ItemWheatSeed); !ok {
		t.Fatalf("wheat seed should be buyable")
	}
	if _, ok := SellPrice(ItemWheat); !ok {
		t.Fatalf("wheat should be sellable")
	}

	// 6. Restore: a fully grown crop comes back ripe.
	w2 := NewWorld(Config{TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 8, MapCH: 8})
	w2.tmap.SetTile(tx, ty, tilemap.TileSoil)
	w2.AddCrop(tx, ty, GrowStageDuration*CropStages, false)
	if got := w2.tmap.GetTile(tx, ty); got != tilemap.TileWheat3 {
		t.Fatalf("AddCrop should restore a ripe crop, tile = %d", got)
	}

	t.Logf("M18 probe passed: till→plant→grow→harvest→sell loop + restore")
}
