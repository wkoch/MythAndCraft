package tilemap

import "math"

// Generator draws the world from a seed: two continents, West and East, with
// sea between them and a frozen pass joining them in the far north. The north
// is cold and the south is warm. Every function here is pure, so any tile can
// be asked for in any order.
type Generator struct {
	seed int64
	w, h int // tiles
}

func NewGenerator(seed int64, w, h int) *Generator { return &Generator{seed: seed, w: w, h: h} }

// Side is one of the two halves of the world. Stable on the wire.
type Side uint8

const (
	West Side = iota
	East
	Sides
)

// SideOf returns the half of the world a column belongs to.
func (g *Generator) SideOf(tx int) Side {
	if tx < g.w/2 {
		return West
	}
	return East
}

// Camp returns the middle of the clan's camp of a side.
func (g *Generator) Camp(s Side) (tx, ty int) { return g.w/4 + int(s)*g.w/2, g.h * 11 / 20 }

// Biome identifies a region with its own ground and resources.
type Biome uint8

const (
	BiomePlains Biome = iota
	BiomeForest
	BiomeQuarry   // rocky hills: flint, copper, tin
	BiomeMountain // iron, coal
	BiomeSnow
	BiomeSwamp
	BiomeGreatForest // home of the forest people
	BiomeBeach
	BiomeIce // the pass
	BiomeSea
)

// scatter is something that stands on one in every N tiles of a biome.
type scatter struct {
	tile Tile
	n    uint32
}

type biomeSpec struct {
	base Tile
	on   []scatter // tried in order
}

var biomeSpecs = [...]biomeSpec{
	BiomePlains: {TileGrass, []scatter{{TileTree, 60}, {TileTallGrass, 15}, {TilePebbles, 75}, {TileTwigs, 60}, {TileBush, 110},
		{TileWildGrain, 100}, {TileHerb, 170}, {TileFlint, 220}, {TileRock, 220}, {TileOilSeep, 3000}}},
	BiomeForest: {TileGrass, []scatter{{TileTree, 8}, {TileTwigs, 28}, {TileTallGrass, 40}, {TileBush, 60}, {TileMushroom, 90},
		{TileHerb, 80}, {TilePebbles, 110}, {TileRock, 120}}},
	BiomeQuarry: {TileStone, []scatter{{TileRock, 11}, {TileCopperOre, 70}, {TileTinOre, 140}, {TileCoal, 120}, {TilePebbles, 20},
		{TileFlint, 40}, {TileTree, 200}, {TileTallGrass, 60}, {TileSaltpeter, 90}}},
	BiomeMountain: {TileCave, []scatter{{TileRock, 7}, {TileIronOre, 60}, {TileCoal, 60}, {TileTinOre, 90}, {TileCopperOre, 140},
		{TileGoldOre, 420}, {TileAmethyst, 700}, {TilePebbles, 25}, {TileFlint, 60}, {TileSulfur, 80}, {TileSaltpeter, 160}}},
	BiomeSnow:        {TileSnow, []scatter{{TileTree, 18}, {TileTwigs, 60}, {TileRock, 80}, {TilePebbles, 110}, {TileBush, 260}, {TileOilSeep, 450}}},
	BiomeSwamp:       {TileSwamp, []scatter{{TileTree, 16}, {TileClay, 40}, {TileTallGrass, 24}, {TileHerb, 55}, {TileMushroom, 80}, {TileTwigs, 70}, {TileRock, 160}, {TileOilSeep, 180}}},
	BiomeGreatForest: {TileGrass, []scatter{{TileTree, 5}, {TileMushroom, 45}, {TileHerb, 45}, {TileTwigs, 24}, {TileBush, 70}, {TileTallGrass, 40}}},
	BiomeBeach:       {TileSand, []scatter{{TileClay, 16}, {TilePebbles, 45}, {TileTwigs, 70}, {TileRock, 200}, {TileOilSeep, 400}}},
	BiomeIce:         {TileIce, []scatter{{TileRock, 45}, {TileSnow, 5}}},
	BiomeSea:         {TileWater, nil},
}

// hash mixes the seed with tile coordinates and a salt.
func (g *Generator) hash(x, y int, salt uint32) uint32 {
	h := uint32(g.seed) ^ salt*0x9e3779b9
	h ^= uint32(x) * 2654435761
	h ^= h >> 15
	h += uint32(y) * 0x85ebca6b
	h ^= h >> 13
	h *= 0x5bd1e995
	h ^= h >> 15
	return h
}

func (g *Generator) noise(salt int64, tx, ty int, size float64, octaves int) float64 {
	return fbm(g.seed+salt, float64(tx)/size, float64(ty)/size, octaves) - 0.5
}

// Shape of the land, as fractions of the map.
const (
	landY, landRX, landRY = 0.53, 0.205, 0.43
	passY, passH          = 0.082, 0.036
	passFrom, passTo      = 0.19, 0.81
	shallowDepth          = 0.05
	beachWidth            = 0.012
)

// height says how far inside the land a tile is: above 0 is land, below is
// sea. pass is true where the only land is the frozen pass.
func (g *Generator) height(tx, ty int) (v float64, pass bool) {
	u, w := float64(tx)/float64(g.w), float64(ty)/float64(g.h)
	coast := g.noise(1, tx, ty, 90, 5)
	cx := 0.25 + 0.5*float64(g.SideOf(tx))
	land := 1 - math.Hypot((u-cx)/landRX, (w-landY)/landRY) + coast*0.75
	land -= math.Max(0, 1-math.Abs(u-0.5)/0.05) * 0.6 // always sea in the middle
	bend := g.noise(7, tx, 0, 260, 3) * 0.16
	ice := 1 - math.Abs(w-passY-bend)/passH + coast*1.6
	ice = math.Min(ice, math.Min(u-passFrom, passTo-u)*14) + coast*0.5
	if ice > land && land < 0.03 {
		return ice * 0.3, ice > 0
	}
	return land, false
}

// campGap returns how far a tile is from its side's camp.
func (g *Generator) campGap(tx, ty int) (dx, dy int, d float64) {
	cx, cy := g.Camp(g.SideOf(tx))
	dx, dy = tx-cx, ty-cy
	return dx, dy, math.Hypot(float64(dx), float64(dy))
}

// Near every camp there are always a pond, a rocky field and a wood, whatever
// the seed: nobody starts without what they need.
func near(dx, dy, x, y, r int) bool { dx, dy = dx-x, dy-y; return dx*dx+dy*dy <= r*r }

const campClear = 15 // tiles around a camp with nothing on them

// BiomeAt returns the biome of a tile.
func (g *Generator) BiomeAt(tx, ty int) Biome {
	v, pass := g.height(tx, ty)
	switch {
	case pass:
		return BiomeIce
	case v <= 0:
		return BiomeSea
	}
	dx, dy, d := g.campGap(tx, ty)
	if d < 80 {
		switch {
		case near(dx, dy, -36, -8, 9+int(g.hash(tx, ty, 9)%2)):
			return BiomeQuarry
		case near(dx, dy, 6, -38, 15+int(g.hash(tx, ty, 9)%2)):
			return BiomeForest
		case d < 45:
			return BiomePlains
		}
	}
	lat := float64(ty)/float64(g.h) + g.noise(2, tx, ty, 80, 3)*0.22
	if v < beachWidth && lat > 0.2 {
		return BiomeBeach
	}
	rise := g.noise(3, tx, ty, 100, 4)
	wet := g.noise(4, tx, ty, 120, 4)
	switch {
	case rise > 0.16 && d > 110:
		return BiomeMountain
	case lat < 0.23:
		return BiomeSnow
	case rise > 0.09:
		return BiomeQuarry
	case lat > 0.72 && wet > 0.06:
		return BiomeSwamp
	case wet > 0.15 && d > 110:
		return BiomeGreatForest
	case wet > 0.01:
		return BiomeForest
	}
	return BiomePlains
}

// share is how much of a circle a biome covers, from 0 to 1.
func (g *Generator) share(b Biome, tx, ty, r int) float64 {
	hits, all := 0, 0
	for _, ring := range [...]int{0, r / 2, r} {
		for i := 0; i < 8; i++ {
			a := float64(i) * math.Pi / 4
			x, y := tx+int(math.Cos(a)*float64(ring)), ty+int(math.Sin(a)*float64(ring))
			all++
			if g.BiomeAt(x, y) == b {
				hits++
			}
		}
	}
	return float64(hits) / float64(all)
}

// Find returns the closest place to a side's camp, at least gap tiles from it
// and from the others given, that is well inside a biome.
func (g *Generator) Find(s Side, b Biome, gap int, others [][2]int) (tx, ty int) {
	cx, cy := g.Camp(s)
	for _, want := range [...]float64{0.99, 0.85, 0.7, 0.5, 0.3, 0} {
		best := math.Inf(1)
		for y := 40; y < g.h-40; y += 8 {
			for x := int(s)*g.w/2 + 40; x < int(s+1)*g.w/2-40; x += 8 {
				d := math.Hypot(float64(x-cx), float64(y-cy))
				if d < float64(gap) || d >= best || g.BiomeAt(x, y) != b || g.share(b, x, y, 14) < want {
					continue
				}
				far := true
				for _, o := range others {
					far = far && math.Hypot(float64(x-o[0]), float64(y-o[1])) >= 60
				}
				if far {
					best, tx, ty = d, x, y
				}
			}
		}
		if !math.IsInf(best, 1) {
			return tx, ty
		}
	}
	return cx, cy + gap // no such land on this side
}

// FindAround is the same between two distances from a point.
func (g *Generator) FindAround(b Biome, fx, fy, from, to int) (tx, ty int) {
	best := -1.0
	tx, ty = fx+from, fy
	for y := fy - to; y <= fy+to; y += 4 {
		for x := fx - to; x <= fx+to; x += 4 {
			d := math.Hypot(float64(x-fx), float64(y-fy))
			if d < float64(from) || d > float64(to) || x < 20 || y < 20 || x >= g.w-20 || y >= g.h-20 {
				continue
			}
			if v := g.share(b, x, y, 10) - d/1000; v > best {
				best, tx, ty = v, x, y
			}
		}
	}
	return tx, ty
}

// lake returns the water or shore of a lake.
func (g *Generator) lake(tx, ty int, b Biome) (Tile, bool) {
	dx, dy, d := g.campGap(tx, ty)
	if d < 45 {
		wob := g.noise(6, tx, ty, 7, 2) * 5
		switch r := math.Hypot(float64(dx-31), float64(dy-9)*1.25) + wob; {
		case r < 8:
			return TileWater, true
		case r < 10.5:
			return TileSand, true
		}
		return 0, false
	}
	if b == BiomeQuarry || b == BiomeMountain || b == BiomeIce || b == BiomeBeach {
		return 0, false
	}
	switch n := g.noise(5, tx, ty, 30, 2); {
	case n > 0.25:
		return TileWater, true
	case n > 0.215 && b != BiomeSnow:
		return TileSand, true
	}
	return 0, false
}

// GroundAt returns the bare floor of a tile: what is left once whatever stands
// on it is taken. It is water only in the sea and in lakes.
func (g *Generator) GroundAt(tx, ty int) Tile {
	b := g.BiomeAt(tx, ty)
	if b == BiomeSea {
		if v, _ := g.height(tx, ty); v < -shallowDepth || tx < 3 || ty < 3 || tx >= g.w-3 || ty >= g.h-3 {
			return TileDeep
		}
		return TileWater
	}
	if t, ok := g.lake(tx, ty, b); ok {
		return t
	}
	return biomeSpecs[b].base
}

// TileAt returns the original tile at (tx, ty).
func (g *Generator) TileAt(tx, ty int) Tile {
	ground := g.GroundAt(tx, ty)
	if ground == TileWater || ground == TileDeep {
		return ground
	}
	if _, _, d := g.campGap(tx, ty); d <= campClear {
		return TileGrass
	}
	on := biomeSpecs[g.BiomeAt(tx, ty)].on
	if ground == TileSand {
		on = biomeSpecs[BiomeBeach].on
	}
	for i, s := range on {
		if g.hash(tx, ty, uint32(i+1))%s.n == 0 {
			return s.tile
		}
	}
	return ground
}
