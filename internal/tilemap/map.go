package tilemap

// Map is the authoritative tilemap. It lazily generates chunks on first
// access using the supplied generator. All access is expected to happen
// from a single goroutine (the world loop).
type Map struct {
	WidthChunks  int
	HeightChunks int

	chunks map[ChunkKey]*Chunk
	gen    *Generator
	plans  []*Plan            // authored land on top of the generator
	deep   map[ChunkKey]*Plan // what is below the map: see AddDeep

	// overrides holds tiles that differ from the generator's output, keyed
	// by chunk. Populated once at startup from persisted storage; applied
	// in EnsureChunk right after procedural generation. Not updated at
	// runtime — live edits mutate the chunk directly and are re-loaded
	// from DB on next startup.
	overrides map[ChunkKey]map[int]Tile // chunk -> localIndex -> tile
}

// NewMap creates a map of the given dimensions (in chunks).
func NewMap(widthChunks, heightChunks int, seed int64) *Map {
	return &Map{
		WidthChunks:  widthChunks,
		HeightChunks: heightChunks,
		chunks:       make(map[ChunkKey]*Chunk),
		gen:          NewGenerator(seed, widthChunks*ChunkSize, heightChunks*ChunkSize),
		overrides:    make(map[ChunkKey]map[int]Tile),
		deep:         make(map[ChunkKey]*Plan),
	}
}

func (m *Map) WidthTiles() int   { return m.WidthChunks * ChunkSize }
func (m *Map) HeightTiles() int  { return m.HeightChunks * ChunkSize }
func (m *Map) WidthPx() float64  { return float64(m.WidthTiles() * TileSize) }
func (m *Map) HeightPx() float64 { return float64(m.HeightTiles() * TileSize) }

// underGap is how many rows of chunks with nothing there are between the land
// and what is under it: enough for neither to be seen from the other.
const underGap = 8

// UnderRow is the first row of chunks below the map.
func (m *Map) UnderRow() int { return m.HeightChunks + underGap }

// Under reports whether a row of tiles is below the map.
func (m *Map) Under(ty int) bool { return ty >= m.UnderRow()*ChunkSize }

// AddDeep adds a place below the map. It has to fill whole chunks.
func (m *Map) AddDeep(p *Plan) { m.eachDeep(p, func(k ChunkKey) { m.deep[k] = p }) }

// DropDeep forgets one, and whatever was changed there.
func (m *Map) DropDeep(p *Plan) {
	m.eachDeep(p, func(k ChunkKey) {
		delete(m.deep, k)
		delete(m.chunks, k)
		delete(m.overrides, k)
	})
}

func (m *Map) eachDeep(p *Plan, do func(ChunkKey)) {
	for cy := p.MinTY / ChunkSize; cy < (p.MinTY+p.H)/ChunkSize; cy++ {
		for cx := p.MinTX / ChunkSize; cx < (p.MinTX+p.W)/ChunkSize; cx++ {
			do(ChunkKey{cx, cy})
		}
	}
}

// HasChunk reports whether a chunk exists.
func (m *Map) HasChunk(cx, cy int) bool {
	if cy >= m.HeightChunks {
		return m.deep[ChunkKey{cx, cy}] != nil
	}
	return cx >= 0 && cy >= 0 && cx < m.WidthChunks
}

// InBounds reports whether a tile exists.
func (m *Map) InBounds(tx, ty int) bool {
	return tx >= 0 && ty >= 0 && m.HasChunk(tx/ChunkSize, ty/ChunkSize)
}

// AddPlan lays authored land over the generated terrain. Call before any
// chunk is generated.
func (m *Map) AddPlan(p *Plan) { m.plans = append(m.plans, p) }

// SideOf and Camp: see Generator.
func (m *Map) SideOf(tx int) Side       { return m.gen.SideOf(tx) }
func (m *Map) Camp(s Side) (tx, ty int) { return m.gen.Camp(s) }

// Find and FindAround look for land; see Generator.
func (m *Map) Find(s Side, b Biome, gap int, others [][2]int) (tx, ty int) {
	return m.gen.Find(s, b, gap, others)
}
func (m *Map) FindAround(b Biome, fx, fy, from, to int) (tx, ty int) {
	return m.gen.FindAround(b, fx, fy, from, to)
}

// Planned reports whether authored land covers a tile.
func (m *Map) Planned(tx, ty int) bool { return m.planAt(tx, ty) != nil }

func (m *Map) planAt(tx, ty int) *Plan {
	if ty >= m.HeightTiles() {
		return m.deep[ChunkKey{tx / ChunkSize, ty / ChunkSize}]
	}
	for _, p := range m.plans {
		if p.Covers(tx, ty) {
			return p
		}
	}
	return nil
}

// AddOverride records a persisted tile edit, also on a chunk that already
// exists: setting up the world looks at some of the land before the save is
// read.
func (m *Map) AddOverride(cx, cy, lx, ly int, t Tile) {
	if !m.HasChunk(cx, cy) || lx < 0 || ly < 0 || lx >= ChunkSize || ly >= ChunkSize {
		return
	}
	key := ChunkKey{CX: cx, CY: cy}
	bucket, ok := m.overrides[key]
	if !ok {
		bucket = make(map[int]Tile)
		m.overrides[key] = bucket
	}
	bucket[ly*ChunkSize+lx] = t
	if c := m.chunks[key]; c != nil {
		c.Set(lx, ly, t)
	}
}

// EnsureChunk returns the chunk at (cx, cy), generating it on first access.
// Returns nil if the coordinates are out of bounds.
func (m *Map) EnsureChunk(cx, cy int) *Chunk {
	if !m.HasChunk(cx, cy) {
		return nil
	}
	key := ChunkKey{cx, cy}
	if c, ok := m.chunks[key]; ok {
		return c
	}
	c := &Chunk{CX: cx, CY: cy}
	for i := range c.Tiles {
		c.Tiles[i] = m.GeneratedAt(cx*ChunkSize+i%ChunkSize, cy*ChunkSize+i/ChunkSize)
	}
	if bucket, ok := m.overrides[key]; ok {
		for idx, t := range bucket {
			c.Tiles[idx] = t
		}
	}
	m.chunks[key] = c
	return c
}

// GetTile returns the tile at world-tile coordinates (tx, ty).
// Out-of-bounds queries return TileWall so collision treats the world
// edge as impassable.
func (m *Map) GetTile(tx, ty int) Tile {
	if !m.InBounds(tx, ty) {
		return TileWall
	}
	cx, cy := tx/ChunkSize, ty/ChunkSize
	lx, ly := tx%ChunkSize, ty%ChunkSize
	c := m.EnsureChunk(cx, cy)
	return c.Get(lx, ly)
}

// SetTile writes a tile. Silently ignores out-of-bounds writes.
func (m *Map) SetTile(tx, ty int, t Tile) {
	if !m.InBounds(tx, ty) {
		return
	}
	cx, cy := tx/ChunkSize, ty/ChunkSize
	lx, ly := tx%ChunkSize, ty%ChunkSize
	c := m.EnsureChunk(cx, cy)
	c.Set(lx, ly, t)
}

func (m *Map) IsSolid(tx, ty int) bool { return m.GetTile(tx, ty).IsSolid() }

// BiomeAt returns the biome the generator would produce at world-tile
// (tx, ty). Pure function of seed + coords — does not materialize the
// containing chunk. Used by spawn logic to bias mob selection.
func (m *Map) BiomeAt(tx, ty int) Biome { return m.gen.BiomeAt(tx, ty) }

// GroundAt returns the bare floor at (tx, ty). Used when something standing
// on the tile is broken.
func (m *Map) GroundAt(tx, ty int) Tile {
	if p := m.planAt(tx, ty); p != nil {
		return p.GroundAt(tx, ty)
	}
	return m.gen.GroundAt(tx, ty)
}

// GeneratedAt returns the original tile at (tx, ty), ignoring edits.
func (m *Map) GeneratedAt(tx, ty int) Tile {
	if p := m.planAt(tx, ty); p != nil {
		return p.At(tx, ty)
	}
	return m.gen.TileAt(tx, ty)
}
