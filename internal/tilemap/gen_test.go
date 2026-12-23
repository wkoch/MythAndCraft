package tilemap

import "testing"

// TestBiomeDiversity confirms the generator produces all four biomes
// across a reasonable sample. Guards against tuning changes that
// accidentally collapse the biome map to one region.
func TestBiomeDiversity(t *testing.T) {
	g := NewGenerator(1, 256, 256, 12)
	seen := map[Biome]int{}
	// 512×512 tiles ≈ 16×16 chunks; large enough for multiple biome
	// cells at freq 1/96 without being slow.
	for ty := 0; ty < 512; ty += 4 {
		for tx := 0; tx < 512; tx += 4 {
			seen[g.BiomeAt(tx, ty)]++
		}
	}
	for _, b := range []Biome{BiomePlains, BiomeForest, BiomeQuarry, BiomeCave} {
		if seen[b] == 0 {
			t.Errorf("biome %d never appeared in 128×128 sample: %+v", b, seen)
		}
	}
}

// TestSpawnClearingIsGrass confirms the spawn clearing radius overrides
// biome output — a player dropped at spawn never lands in a cave wall.
func TestSpawnClearingIsGrass(t *testing.T) {
	const r = 8
	g := NewGenerator(42, 64, 64, r)
	// Materialize the chunk containing spawn.
	ck := &Chunk{CX: 64 / ChunkSize, CY: 64 / ChunkSize}
	g.Generate(ck)
	// Every tile within r of (64, 64) inside this chunk must be grass.
	for ly := 0; ly < ChunkSize; ly++ {
		for lx := 0; lx < ChunkSize; lx++ {
			tx := ck.CX*ChunkSize + lx
			ty := ck.CY*ChunkSize + ly
			dx := tx - 64
			dy := ty - 64
			if dx*dx+dy*dy > r*r {
				continue
			}
			if got := ck.Get(lx, ly); got != TileGrass {
				t.Fatalf("spawn clearing tile at (%d,%d) = %d, want grass", tx, ty, got)
			}
		}
	}
}

// TestBiomeDeterminism confirms that the same seed + coord always
// returns the same biome — important because persisted tile overrides
// assume the surrounding terrain will regenerate identically.
func TestBiomeDeterminism(t *testing.T) {
	g1 := NewGenerator(7, 0, 0, 0)
	g2 := NewGenerator(7, 0, 0, 0)
	for i := 0; i < 100; i++ {
		tx, ty := i*13, i*17
		if g1.BiomeAt(tx, ty) != g2.BiomeAt(tx, ty) {
			t.Fatalf("biome mismatch at (%d,%d)", tx, ty)
		}
	}
}
