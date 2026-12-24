package tilemap

import "math"

// epsilon is a tiny subtraction to make right/bottom edges exclusive
// when computing which tiles an AABB overlaps, so an AABB sitting
// exactly on a tile boundary does not over-report into the next tile.
const epsilon = 0.001

// Blocks says whether a tile stops something that moves.
type Blocks func(tx, ty int) bool

// Floats blocks everything but water; without deep, the open sea too. Boats
// go under the bridges of a railway.
func (m *Map) Floats(deep bool) Blocks {
	return func(tx, ty int) bool {
		t := m.GetTile(tx, ty)
		return t != TileWater && t != TileRailBridge && !(deep && t == TileDeep)
	}
}

// SolidAt reports whether an AABB centered at (x, y) with size (w, h)
// overlaps any solid tile in m.
func SolidAt(m *Map, x, y, w, h float64) bool { return Hits(m.IsSolid, x, y, w, h) }

// Hits reports whether an AABB overlaps any tile that blocks it.
func Hits(solid Blocks, x, y, w, h float64) bool {
	x0 := x - w/2
	y0 := y - h/2
	x1 := x + w/2 - epsilon
	y1 := y + h/2 - epsilon
	tx0 := int(math.Floor(x0 / TileSize))
	ty0 := int(math.Floor(y0 / TileSize))
	tx1 := int(math.Floor(x1 / TileSize))
	ty1 := int(math.Floor(y1 / TileSize))
	for ty := ty0; ty <= ty1; ty++ {
		for tx := tx0; tx <= tx1; tx++ {
			if solid(tx, ty) {
				return true
			}
		}
	}
	return false
}

// Move applies (dx, dy) to an AABB centered at (x, y) with size (w, h),
// resolving collisions against m along each axis independently. The
// axis-separated approach gives automatic sliding against walls.
//
// Walking straight at a gap one tile wide lines the box up with it: a step
// is longer than the room to spare, so doors and tunnels were easy to miss.
//
// Returns the resolved (x, y).
func Move(m *Map, x, y, w, h, dx, dy float64) (float64, float64) {
	return MoveIn(m.IsSolid, x, y, w, h, dx, dy)
}

// MoveIn is Move with its own idea of what is solid.
func MoveIn(m Blocks, x, y, w, h, dx, dy float64) (float64, float64) {
	if dx == 0 && dy != 0 && Hits(m, x, y+dy, w, h) {
		if mid := tileMiddle(x); !Hits(m, mid, y+dy, w, h) && !Hits(m, mid, y, w, h) {
			dx = towards(mid-x, math.Abs(dy))
		}
	} else if dy == 0 && dx != 0 && Hits(m, x+dx, y, w, h) {
		if mid := tileMiddle(y); !Hits(m, x+dx, mid, w, h) && !Hits(m, x, mid, w, h) {
			y += towards(mid-y, math.Abs(dx)) // sideways first: x is resolved before y
		}
	}
	nx := x + dx
	if Hits(m, nx, y, w, h) {
		if dx > 0 {
			edge := math.Floor((nx+w/2)/TileSize) * TileSize
			nx = edge - w/2 - epsilon
		} else if dx < 0 {
			edge := math.Ceil((nx-w/2)/TileSize) * TileSize
			nx = edge + w/2 + epsilon
		}
	}
	ny := y + dy
	if Hits(m, nx, ny, w, h) {
		if dy > 0 {
			edge := math.Floor((ny+h/2)/TileSize) * TileSize
			ny = edge - h/2 - epsilon
		} else if dy < 0 {
			edge := math.Ceil((ny-h/2)/TileSize) * TileSize
			ny = edge + h/2 + epsilon
		}
	}
	return nx, ny
}

// tileMiddle returns the center of the tile that contains the coordinate.
func tileMiddle(v float64) float64 { return (math.Floor(v/TileSize) + 0.5) * TileSize }

// towards limits a displacement to at most step in either direction.
func towards(d, step float64) float64 { return math.Max(-step, math.Min(step, d)) }
