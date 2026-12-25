package game

import (
	"testing"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Rocks stop whoever walks, and not who rides.
func TestRidersGoOverRocks(t *testing.T) {
	for _, rock := range []tilemap.Tile{tilemap.TileRock, tilemap.TileCoal, tilemap.TileIronOre} {
		w := testWorld()
		p := newcomer(w, "ana")
		tx, ty := away(w, p)
		for y := ty - 12; y <= ty+12; y++ {
			w.tmap.SetTile(tx+3, y, rock)
			w.tmap.SetTile(tx+4, y, rock)
			w.tmap.SetTile(tx+8, y, tilemap.TileWall)
		}
		right := func(ticks int) int {
			p.Input = Input{Right: true}
			for range ticks {
				w.movePlayer(p, 0.05)
			}
			x, _ := p.tile()
			return x
		}
		if x := right(60); x != tx+2 {
			t.Fatalf("on foot, a rock should be in the way: at %d, rock at %d", x, tx+3)
		}
		p.Vehicle = VehicleHorse
		if x := right(60); x != tx+7 {
			t.Fatalf("riding, only the wall should be in the way: at %d, wall at %d", x, tx+8)
		}
		// Getting off on top of the rocks: beside them, and free to go.
		p.X, p.Y = tileCenter(tx+3, ty)
		w.tryToggleMount(p, false)
		if p.Vehicle != VehicleNone || tilemap.Hits(w.solidFor(p), p.X, p.Y, p.W, p.H) {
			t.Fatalf("stuck in a rock after getting off, at %.0f,%.0f", p.X, p.Y)
		}
		if x, _ := p.tile(); x != tx+2 && x != tx+5 {
			t.Fatalf("got off too far away: %d", x)
		}
	}
}

// In a mine the rocks are the walls.
func TestMineWallsStopRiders(t *testing.T) {
	w := testWorld()
	under := w.tmap.UnderRow() * tilemap.ChunkSize
	for _, rock := range tilemap.BoulderTileIDs() {
		if !tilemap.Tile(rock).IsSolid() {
			t.Fatalf("%d is a boulder and isn't solid", rock)
		}
	}
	w.tmap.SetTile(700, 700, tilemap.TileRock)
	if !w.rideOver(700, 700) {
		t.Fatal("a rock outside should let riders pass")
	}
	if w.tmap.InBounds(5, under+5) {
		w.tmap.SetTile(5, under+5, tilemap.TileRock)
	}
	if w.rideOver(5, under+5) {
		t.Fatal("the wall of a mine let a rider through")
	}
}

// Any angle, never faster than with the keys.
func TestWalkingAtAnyAngle(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "bia")
	away(w, p)
	step := w.speedOf(p) * 0.05
	for _, c := range []struct {
		in    Input
		x, y  float64
		about string
	}{
		{Input{AimX: 866, AimY: 500}, 0.866, 0.5, "30 degrees"},
		{Input{AimX: -300, AimY: 400}, -0.3, 0.4, "half the speed, to stop on a spot"},
		{Input{AimX: 60000, AimY: 80000}, 0.6, 0.8, "too long to be true"},
		{Input{AimX: 1 << 62, AimY: -(1 << 62)}, 0.7071, -0.7071, "absurd"},
		{Input{Right: true, Down: true}, 0.7071, 0.7071, "with the keys"},
		{Input{Right: true, Down: true, AimX: 1000}, 1, 0, "the angle comes before the keys"},
	} {
		x, y := p.X, p.Y
		p.Input = c.in
		w.movePlayer(p, 0.05)
		if dx, dy := (p.X-x)/step, (p.Y-y)/step; dist(dx, dy, c.x, c.y) > 0.002 {
			t.Errorf("%s: went %.3f,%.3f instead of %.3f,%.3f", c.about, dx, dy, c.x, c.y)
		}
		p.X, p.Y = x, y
	}
}
