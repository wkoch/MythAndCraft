package tilemap

// Plan is an authored rectangle laid over the generated terrain: the city,
// the farms and the roads. It records both what stands on each tile and the
// bare ground under it, so breaking a tree or a chest uncovers the right
// floor. Player edits still win: they are applied on top.
type Plan struct {
	MinTX, MinTY, W, H int

	tiles, ground []Tile // TileAir = not planned, use the generator
}

func NewPlan(minTX, minTY, w, h int) *Plan {
	return &Plan{MinTX: minTX, MinTY: minTY, W: w, H: h, tiles: make([]Tile, w*h), ground: make([]Tile, w*h)}
}

func (p *Plan) index(tx, ty int) int {
	x, y := tx-p.MinTX, ty-p.MinTY
	if x < 0 || y < 0 || x >= p.W || y >= p.H {
		return -1
	}
	return y*p.W + x
}

// SetGround lays a floor, clearing whatever stood there.
func (p *Plan) SetGround(tx, ty int, t Tile) {
	if i := p.index(tx, ty); i >= 0 {
		p.tiles[i], p.ground[i] = t, t
	}
}

// Put stands something on the ground already laid.
func (p *Plan) Put(tx, ty int, t Tile) {
	if i := p.index(tx, ty); i >= 0 {
		p.tiles[i] = t
	}
}

// At returns the planned tile, or TileAir.
func (p *Plan) At(tx, ty int) Tile {
	if i := p.index(tx, ty); i >= 0 {
		return p.tiles[i]
	}
	return TileAir
}

// GroundAt returns the planned floor, or TileAir.
func (p *Plan) GroundAt(tx, ty int) Tile {
	if i := p.index(tx, ty); i >= 0 {
		return p.ground[i]
	}
	return TileAir
}

// Covers reports whether the plan decides this tile.
func (p *Plan) Covers(tx, ty int) bool { return p.At(tx, ty) != TileAir }
