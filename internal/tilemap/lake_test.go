package tilemap

import "testing"

// Lakes must exist, stay a minority of the map, and never reach the town.
func TestLakes(t *testing.T) {
	for _, seed := range []int64{1, 7, 42} {
		g := NewGenerator(seed, 256, 256, 12)
		water, sand, total := 0, 0, 0
		for ty := 0; ty < 512; ty++ {
			for tx := 0; tx < 512; tx++ {
				total++
				tile := g.TileAt(tx, ty)
				if tile == TileWater {
					water++
				}
				if tile == TileSand {
					sand++
				}
				dx, dy := tx-256, ty-256
				if (tile == TileWater || tile == TileSand) && dx*dx+dy*dy <= lakeTownKeepout*lakeTownKeepout {
					t.Fatalf("seed %d: lake tile inside town keepout at (%d,%d)", seed, tx, ty)
				}
				if g.GroundAt(tx, ty).IsSolid() {
					t.Fatalf("seed %d: solid ground at (%d,%d)", seed, tx, ty)
				}
			}
		}
		pct := float64(water) * 100 / float64(total)
		t.Logf("seed %d: water %.1f%% sand %.1f%%", seed, pct, float64(sand)*100/float64(total))
		if pct < 1 || pct > 15 {
			t.Errorf("seed %d: water covers %.1f%% of the map, want 1–15%%", seed, pct)
		}
		// Most open ground must stay reachable from spawn.
		seen := make([]bool, 512*512)
		q := []int{256*512 + 256}
		seen[q[0]] = true
		reach, open := 0, 0
		for len(q) > 0 {
			i := q[0]
			q = q[1:]
			reach++
			x, y := i%512, i/512
			for _, d := range [][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}} {
				nx, ny := x+d[0], y+d[1]
				if nx < 0 || ny < 0 || nx > 511 || ny > 511 || seen[ny*512+nx] || g.TileAt(nx, ny).IsSolid() {
					continue
				}
				seen[ny*512+nx] = true
				q = append(q, ny*512+nx)
			}
		}
		for i := range seen {
			if !g.TileAt(i%512, i/512).IsSolid() {
				open++
			}
		}
		if r := float64(reach) / float64(open); r < 0.97 {
			t.Errorf("seed %d: only %.1f%% of open ground reachable", seed, r*100)
		}
	}
}
