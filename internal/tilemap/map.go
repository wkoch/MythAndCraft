package tilemap

// Map is the authoritative tilemap. It lazily generates chunks on first
// access using the supplied generator. All access is expected to happen
// from a single goroutine (the world loop).
type Map struct {
	WidthChunks  int
	HeightChunks int

	// DeepChunks are extra rows below the surface, solid rock until dug (the
	// mine). They don't count in the map's height.
	DeepChunks int

	chunks map[ChunkKey]*Chunk
	gen    *Generator
	plan   *Plan // authored land on top of the generator; may be nil

	// overrides holds tiles that differ from the generator's output, keyed
	// by chunk. Populated once at startup from persisted storage; applied
	// in EnsureChunk right after procedural generation. Not updated at
	// runtime — live edits mutate the chunk directly and are re-loaded
	// from DB on next startup.
	overrides map[ChunkKey]map[int]Tile // chunk -> localIndex -> tile
}

// NewMap creates a map of the given dimensions (in chunks). The spawn
// clearing is used by the generator to guarantee an obstacle-free spawn.
func NewMap(widthChunks, heightChunks int, seed int64) *Map {
	wt := widthChunks * ChunkSize
	ht := heightChunks * ChunkSize
	return &Map{
		WidthChunks:  widthChunks,
		HeightChunks: heightChunks,
		chunks:       make(map[ChunkKey]*Chunk),
		gen:          NewGenerator(seed, wt/2, ht/2, 12),
		overrides:    make(map[ChunkKey]map[int]Tile),
	}
}

func (m *Map) WidthTiles() int   { return m.WidthChunks * ChunkSize }
func (m *Map) HeightTiles() int  { return m.HeightChunks * ChunkSize }
func (m *Map) WidthPx() float64  { return float64(m.WidthTiles() * TileSize) }
func (m *Map) HeightPx() float64 { return float64(m.HeightTiles() * TileSize) }

// HasChunk reports whether a chunk exists, on the surface or below it.
func (m *Map) HasChunk(cx, cy int) bool {
	return cx >= 0 && cy >= 0 && cx < m.WidthChunks && cy < m.HeightChunks+m.DeepChunks
}

// InBounds reports whether a tile exists, on the surface or below it.
func (m *Map) InBounds(tx, ty int) bool {
	return tx >= 0 && ty >= 0 && m.HasChunk(tx/ChunkSize, ty/ChunkSize)
}

// SpawnX, SpawnY return the world-pixel center of the spawn clearing.
func (m *Map) SpawnX() float64 { return m.WidthPx() / 2 }
func (m *Map) SpawnY() float64 { return m.HeightPx() / 2 }

// SetPlan lays authored land over the generated terrain. Call before any
// chunk is generated.
func (m *Map) SetPlan(p *Plan) { m.plan = p }

// AddOverride records a persisted tile edit, also on a chunk that already
// exists: setting up the world touches some of the land before the save is
// read.
func (m *Map) AddOverride(cx, cy, lx, ly int, t Tile) {
	if !m.HasChunk(cx, cy) {
		return
	}
	if lx < 0 || ly < 0 || lx >= ChunkSize || ly >= ChunkSize {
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
	if ty >= m.HeightTiles() {
		return TileCave
	}
	if m.plan != nil && m.plan.Covers(tx, ty) {
		return m.plan.GroundAt(tx, ty)
	}
	return m.gen.GroundAt(tx, ty)
}

// GeneratedAt returns the original tile at (tx, ty), ignoring edits.
func (m *Map) GeneratedAt(tx, ty int) Tile {
	if ty >= m.HeightTiles() {
		return TileCaveWall
	}
	if m.plan != nil && m.plan.Covers(tx, ty) {
		return m.plan.At(tx, ty)
	}
	return m.gen.TileAt(tx, ty)
}
