package tilemap

import "testing"

const testW, testH = 96, 48 // chunks

func TestWorldIsTheSameEveryTime(t *testing.T) {
	a, b := NewMap(testW, testH, 5), NewMap(testW, testH, 5)
	for i := 0; i < 4000; i++ {
		x, y := i*37%a.WidthTiles(), i*91%a.HeightTiles()
		if a.GetTile(x, y) != b.GetTile(x, y) {
			t.Fatalf("tile %d,%d differs", x, y)
		}
	}
}

// walk visits squares of 4 tiles from a point, over land.
func walk(m *Map, sx, sy int, seen map[[2]int]bool, stop func(x, y int) bool) bool {
	todo := [][2]int{{sx / 4 * 4, sy / 4 * 4}}
	seen[todo[0]] = true
	for len(todo) > 0 {
		p := todo[len(todo)-1]
		todo = todo[:len(todo)-1]
		if stop(p[0], p[1]) {
			return true
		}
		for _, d := range [][2]int{{4, 0}, {-4, 0}, {0, 4}, {0, -4}} {
			q := [2]int{p[0] + d[0], p[1] + d[1]}
			if q[0] < 0 || q[1] < 0 || q[0] >= m.WidthTiles() || q[1] >= m.HeightTiles() || seen[q] || m.GroundAt(q[0], q[1]).IsWater() {
				continue
			}
			seen[q] = true
			todo = append(todo, q)
		}
	}
	return false
}

func TestEveryWorldCanBePlayed(t *testing.T) {
	for seed := int64(1); seed <= 6; seed++ {
		m := NewMap(testW, testH, seed)
		wx, wy := m.Camp(West)
		ex, ey := m.Camp(East)
		seen := map[[2]int]bool{}
		if !walk(m, wx, wy, seen, func(x, y int) bool { return x > ex-8 && x < ex+8 && y > ey-8 && y < ey+8 }) {
			t.Errorf("seed %d: no way on foot from West to East", seed)
		}
		// The sea between them has no other way across.
		for y := m.HeightTiles() / 4; y < m.HeightTiles(); y += 8 {
			if !m.GroundAt(m.WidthTiles()/2, y).IsWater() {
				t.Errorf("seed %d: land in the middle of the sea at row %d", seed, y)
				break
			}
		}
		for s := West; s < Sides; s++ {
			cx, cy := m.Camp(s)
			found := map[Tile]int{}
			for y := cy - 60; y < cy+60; y++ {
				for x := cx - 60; x < cx+60; x++ {
					found[m.GeneratedAt(x, y)]++
				}
			}
			for tile, least := range map[Tile]int{TilePebbles: 20, TileTwigs: 20, TileTallGrass: 40, TileFlint: 8, TileBush: 10, TileTree: 60,
				TileRock: 15, TileWater: 60, TileClay: 4, TileWildGrain: 5, TileHerb: 5, TileCopperOre: 1} {
				if found[tile] < least {
					t.Errorf("seed %d side %d: only %d of tile %d near the camp, want %d", seed, s, found[tile], tile, least)
				}
			}
			// Each side has every kind of land.
			biomes := map[Biome]int{}
			for y := 0; y < m.HeightTiles(); y += 8 {
				for x := int(s) * m.WidthTiles() / 2; x < int(s+1)*m.WidthTiles()/2; x += 8 {
					biomes[m.BiomeAt(x, y)]++
				}
			}
			for b := BiomePlains; b <= BiomeSea; b++ {
				if biomes[b] < 20 {
					t.Errorf("seed %d side %d: biome %d covers only %d squares", seed, s, b, biomes[b])
				}
			}
			if seed == 1 {
				t.Logf("side %d biomes: %v", s, biomes)
			}
		}
	}
}
