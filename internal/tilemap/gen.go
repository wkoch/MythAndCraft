package tilemap

// Generator produces chunk contents deterministically from a seed.
// Biome-driven generation:
//   - A coarse fBm noise field picks one of four biomes per tile:
//     planície (plains), floresta (forest), pedreira (quarry), caverna (cave).
//   - Each biome carries its own base tile + resource-spawn rates, so
//     crossing a biome border visibly changes what you mine and walk on.
//   - A small spawn clearing is still forced to grass so the player
//     never lands inside a rock field regardless of local biome.
type Generator struct {
	seed       int64
	clearingTX int
	clearingTY int
	clearingR2 int
}

// NewGenerator builds a generator. The clearing is a radius (in tiles)
// around (clearingTX, clearingTY) that is forced to be grass so the
// player never spawns inside an obstacle.
func NewGenerator(seed int64, clearingTX, clearingTY, clearingRadius int) *Generator {
	return &Generator{
		seed:       seed,
		clearingTX: clearingTX,
		clearingTY: clearingTY,
		clearingR2: clearingRadius * clearingRadius,
	}
}

// hash mixes the seed with global tile coordinates. Same shape as
// cellHash in noise.go, kept as a separate uint32 hot path for the
// per-tile scatter probabilities (no float conversion needed).
func (g *Generator) hash(x, y int) uint32 {
	h := uint32(g.seed)
	h ^= uint32(x) * 2654435761
	h ^= uint32(y) * 40503
	h ^= h >> 13
	h *= 0x5bd1e995
	h ^= h >> 15
	return h
}

// Biome identifies a region with distinct base tile + resource rates.
type Biome uint8

const (
	BiomePlains Biome = iota
	BiomeForest
	BiomeQuarry
	BiomeCave
	// Adventure biomes (M20). Snow sits at the cold (high-noise) end and
	// applies a cold DoT to coatless players; swamp at the low end.
	BiomeSnow
	BiomeSwamp
)

// biomeSpec defines how a biome populates a tile. trees/rocks/dirt are
// 1-in-N rates — 0 disables that feature entirely. The generator tests
// rates in order (trees > rocks > dirt), so the first match wins and
// everything else becomes base.
type biomeSpec struct {
	base  Tile
	trees uint32
	rocks uint32
	dirt  uint32
}

// Tuned so plains and forests feel open-to-lush, quarries feel rocky
// without being impassable, and caves feel dense but still crossable
// (solid density well under the 2-D percolation threshold).
var biomeSpecs = [...]biomeSpec{
	BiomePlains: {base: TileGrass, trees: 100, rocks: 200, dirt: 40},
	BiomeForest: {base: TileGrass, trees: 6, rocks: 90, dirt: 25},
	BiomeQuarry: {base: TileStone, trees: 250, rocks: 7, dirt: 60},
	BiomeCave:   {base: TileDirt, trees: 0, rocks: 5, dirt: 0},
	// Snow: scattered pines (trees) + ice boulders (rocks) on snow floor.
	BiomeSnow: {base: TileSnow, trees: 40, rocks: 80, dirt: 0},
	// Swamp: dense dead trees + occasional rocks on murky floor.
	BiomeSwamp: {base: TileSwamp, trees: 18, rocks: 140, dirt: 0},
}

// biomeNoiseFreq sets how large biome blobs are, in tiles per noise
// cell. 1/96 ≈ one biome cell per 3 chunks — big enough to feel like
// a region, small enough that a short walk crosses a boundary.
const biomeNoiseFreq = 1.0 / 96.0

// biomeOctaves controls how much small-scale wobble the biome borders
// have. 3 is enough to avoid perfectly circular blobs without making
// the transitions noisy.
const biomeOctaves = 3

// BiomeAt returns the biome that would be generated at world-tile
// coordinates (tx, ty). Exposed for future UI/debug uses (minimap
// colouring, biome labels). Pure function of seed + coords.
func (g *Generator) BiomeAt(tx, ty int) Biome {
	// fBm here lands in ~[0.33, 0.83] (empirically), so thresholds are
	// tuned to that band rather than a full [0,1]: swamp at the low end,
	// snow at the high end, the four original biomes in between.
	n := fbm(g.seed, float64(tx)*biomeNoiseFreq, float64(ty)*biomeNoiseFreq, biomeOctaves)
	switch {
	case n < 0.43:
		return BiomeSwamp
	case n < 0.49:
		return BiomeCave
	case n < 0.55:
		return BiomeQuarry
	case n < 0.62:
		return BiomePlains
	case n < 0.70:
		return BiomeForest
	default:
		return BiomeSnow
	}
}

// Lake tuning. Lakes come from their own noise field, so they cut across
// biome borders instead of following them. Tiles above lakeWaterLevel are
// water; the band just below it is a sandy shore.
const (
	lakeNoiseFreq   = 1.0 / 28.0
	lakeOctaves     = 2
	lakeSeedOffset  = 77003
	lakeWaterLevel  = 0.74
	lakeShoreLevel  = 0.70
	lakeTownKeepout = 60 // tiles around spawn kept dry (town, houses, farms)
)

// lakeAt returns TileWater or TileSand when (tx, ty) belongs to a lake or
// its shore, else (0, false). Rocky biomes stay dry, and in the snow the shore
// is snow too.
func (g *Generator) lakeAt(tx, ty int, b Biome) (Tile, bool) {
	if b != BiomePlains && b != BiomeForest && b != BiomeSwamp && b != BiomeSnow {
		return 0, false
	}
	dx, dy := tx-g.clearingTX, ty-g.clearingTY
	if dx*dx+dy*dy <= lakeTownKeepout*lakeTownKeepout {
		return 0, false
	}
	n := fbm(g.seed+lakeSeedOffset, float64(tx)*lakeNoiseFreq, float64(ty)*lakeNoiseFreq, lakeOctaves)
	switch {
	case n >= lakeWaterLevel:
		return TileWater, true
	case n >= lakeShoreLevel && b != BiomeSnow:
		return TileSand, true
	}
	return 0, false
}

func (g *Generator) inClearing(tx, ty int) bool {
	dx, dy := tx-g.clearingTX, ty-g.clearingTY
	return dx*dx+dy*dy <= g.clearingR2
}

// GroundAt returns the bare walkable floor at (tx, ty): what is left once a
// tree, rock or structure on that tile is removed. Never solid.
func (g *Generator) GroundAt(tx, ty int) Tile {
	if g.inClearing(tx, ty) {
		return TileGrass
	}
	b := g.BiomeAt(tx, ty)
	if _, ok := g.lakeAt(tx, ty, b); ok {
		return TileSand
	}
	return biomeSpecs[b].base
}

// TileAt returns the generated tile at world-tile (tx, ty). Pure function
// of seed + coords.
func (g *Generator) TileAt(tx, ty int) Tile {
	if g.inClearing(tx, ty) {
		return TileGrass
	}
	b := g.BiomeAt(tx, ty)
	if t, ok := g.lakeAt(tx, ty, b); ok {
		return t
	}
	spec := biomeSpecs[b]
	// One 32-bit hash shared across three scatter channels via disjoint
	// bit-shifts. Cheap and keeps the rolls independent enough for scatter
	// purposes.
	h := g.hash(tx, ty)
	switch {
	case spec.trees > 0 && h%spec.trees == 0:
		return TileTree
	case spec.rocks > 0 && (h>>11)%spec.rocks == 0:
		return TileRock
	case spec.dirt > 0 && (h>>21)%spec.dirt == 0:
		return TileDirt
	}
	return spec.base
}

func (g *Generator) Generate(c *Chunk) {
	for ly := 0; ly < ChunkSize; ly++ {
		for lx := 0; lx < ChunkSize; lx++ {
			c.Set(lx, ly, g.TileAt(c.CX*ChunkSize+lx, c.CY*ChunkSize+ly))
		}
	}
}
