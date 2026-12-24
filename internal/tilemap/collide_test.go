package tilemap

import "testing"

// TestGapOneTileWide walks straight at a wall with one open tile, from every
// place in front of that tile.
func TestGapOneTileWide(t *testing.T) {
	const size, step = 24.0, 10.0
	field := func(solid func(tx, ty int) bool) *Map {
		m := NewMap(1, 1, 1)
		for i := 0; i < ChunkSize*ChunkSize; i++ {
			tile := TileGrass
			if solid(i%ChunkSize, i/ChunkSize) {
				tile = TileWall
			}
			m.SetTile(i%ChunkSize, i/ChunkSize, tile)
		}
		return m
	}
	walk := func(m *Map, x, y, dx, dy float64) (float64, float64) {
		for i := 0; i < 20; i++ {
			x, y = Move(m, x, y, size, size, dx, dy)
		}
		return x, y
	}
	row := field(func(tx, ty int) bool { return ty == 10 && tx != 8 })
	col := field(func(tx, ty int) bool { return tx == 10 && ty != 8 })
	for off := -15.0; off <= 15; off++ {
		across := 8.5*TileSize + off
		for _, d := range []float64{-1, 1} {
			from := 10.5*TileSize - d*3*TileSize
			if x, y := walk(row, across, from, 0, d*step); (y-10.5*TileSize)*d < TileSize {
				t.Errorf("up/down %v from offset %v stopped at %v,%v", d, off, x, y)
			}
			if x, y := walk(col, from, across, d*step, 0); (x-10.5*TileSize)*d < TileSize {
				t.Errorf("left/right %v from offset %v stopped at %v,%v", d, off, x, y)
			}
		}
	}
	// A closed wall stops the walk, without sliding along it.
	if x, y := walk(row, 5*TileSize+20, 13*TileSize, 0, -step); x != 5*TileSize+20 || y < 11*TileSize {
		t.Errorf("a closed wall let %v,%v", x, y)
	}
}
