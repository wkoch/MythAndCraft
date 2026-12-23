package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// findBiomeTile scans the map for a tile of the given biome, returning its
// world coords. Fails the test if none exists within bounds.
func findBiomeTile(t *testing.T, w *World, b tilemap.Biome) (int, int) {
	t.Helper()
	wt := w.tmap.WidthTiles()
	ht := w.tmap.HeightTiles()
	for ty := 0; ty < ht; ty += 3 {
		for tx := 0; tx < wt; tx += 3 {
			if w.tmap.BiomeAt(tx, ty) == b {
				return tx, ty
			}
		}
	}
	t.Fatalf("no tile of biome %d found in %dx%d map", b, wt, ht)
	return 0, 0
}

// TestM20_AdventureBiomes covers the snow/swamp biomes + cold gating:
//
//  1. Both new biomes generate somewhere on the map.
//  2. New mobs are registered with specs + loot + XP.
//  3. Snow spawns favor yetis; swamp spawns favor vampires/ghosts.
//  4. A coatless player on snow takes cold damage; a coated one doesn't.
//  5. Economy: cold coat buyable, frost hide sellable, coat craftable.
func TestM20_AdventureBiomes(t *testing.T) {
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 8, MapCH: 8,
	})

	// 1. Biomes exist.
	snowTX, snowTY := findBiomeTile(t, w, tilemap.BiomeSnow)
	findBiomeTile(t, w, tilemap.BiomeSwamp)

	// 2. Mob specs registered.
	for _, mt := range []MobType{MobYeti, MobVampire, MobGhost} {
		if _, ok := MobSpec(mt); !ok {
			t.Fatalf("mob %d should have a spec", mt)
		}
		if mobXPTable[mt] <= 0 {
			t.Fatalf("mob %d should award XP", mt)
		}
		if _, ok := mobLootTable[mt]; !ok {
			t.Fatalf("mob %d should have loot", mt)
		}
	}

	// 3. Biome spawn bias. Roll many times; the themed mob should dominate.
	counts := map[MobType]int{}
	for i := 0; i < 400; i++ {
		counts[pickMobTypeForBiome(tilemap.BiomeSnow, mobRNG)]++
	}
	if counts[MobYeti] < counts[MobSlime] {
		t.Fatalf("snow should spawn mostly yetis, got yeti=%d slime=%d", counts[MobYeti], counts[MobSlime])
	}
	swampCounts := map[MobType]int{}
	for i := 0; i < 400; i++ {
		swampCounts[pickMobTypeForBiome(tilemap.BiomeSwamp, mobRNG)]++
	}
	if swampCounts[MobVampire]+swampCounts[MobGhost] < swampCounts[MobSlime] {
		t.Fatalf("swamp should spawn mostly vampires/ghosts")
	}

	// 4. Cold DoT. Place a player on a snow tile, no coat → takes damage.
	respCh := make(chan *Player, 1)
	joinCmd{params: JoinParams{Name: "explorer"}, resp: respCh}.apply(w)
	p := <-respCh
	// Cold gates on the actual snow tile (not the biome), so ensure the
	// tile under the player is snow ground (it could otherwise be a
	// scattered tree/rock in the snow biome).
	w.tmap.SetTile(snowTX, snowTY, tilemap.TileSnow)
	p.X = float64(snowTX)*tilemap.TileSize + tilemap.TileSize/2
	p.Y = float64(snowTY)*tilemap.TileSize + tilemap.TileSize/2
	p.HP = p.MaxHP()
	start := p.HP

	now := time.Now()
	// Simulate ~2s of standing in the snow (one call accumulates dt-worth;
	// drive enough ticks to cross the 1-HP accumulator threshold).
	for i := 0; i < 40; i++ {
		w.applyEnvironment(0.05, now)
	}
	if p.HP >= start {
		t.Fatalf("coatless player in snow should take cold damage: hp %d → %d", start, p.HP)
	}
	if !p.Cold {
		t.Fatalf("player in snow without coat should be flagged Cold")
	}

	// With a coat, no damage and not flagged cold.
	p.HP = p.MaxHP()
	p.ColdAccum = 0
	p.Inventory[ItemColdCoat] = 1
	healthy := p.HP
	for i := 0; i < 40; i++ {
		w.applyEnvironment(0.05, now)
	}
	if p.HP != healthy {
		t.Fatalf("coated player should not take cold damage: hp %d → %d", healthy, p.HP)
	}
	if p.Cold {
		t.Fatalf("coated player should not be flagged Cold")
	}

	// 5. Economy + craft.
	if _, ok := BuyPrice(ItemColdCoat); !ok {
		t.Fatalf("cold coat should be buyable")
	}
	if _, ok := SellPrice(ItemFrostHide); !ok {
		t.Fatalf("frost hide should be sellable")
	}
	foundCraft := false
	for _, r := range AllRecipes() {
		for _, out := range r.Outputs {
			if out.Item == ItemColdCoat {
				foundCraft = true
			}
		}
	}
	if !foundCraft {
		t.Fatalf("cold coat should have a craft recipe")
	}

	t.Logf("M20 probe passed: snow/swamp biomes + 3 mobs + cold DoT gating + coat econ/craft")
}
