package tilemap

// Grid constants. Tile size is in pixels; chunk size is in tiles.
const (
	ChunkSize = 32 // tiles per side
	TileSize  = 32 // pixels per tile
)

// ChunkTiles is the number of tiles in a chunk.
const ChunkTiles = ChunkSize * ChunkSize

// ChunkKey identifies a chunk by its chunk-space coordinates.
type ChunkKey struct{ CX, CY int }

// Chunk holds a ChunkSize×ChunkSize square of tiles in row-major order.
//
// Tiles is a fixed-size array (not a slice) so chunks have stable memory
// layout and zero per-access indirection.
type Chunk struct {
	CX, CY int
	Tiles  [ChunkTiles]Tile
}

func (c *Chunk) Get(lx, ly int) Tile     { return c.Tiles[ly*ChunkSize+lx] }
func (c *Chunk) Set(lx, ly int, t Tile)  { c.Tiles[ly*ChunkSize+lx] = t }

// TilesAsUint16 returns a fresh slice copy of Tiles as []uint16, suitable
// for JSON serialization. Allocates one slice per call — callers that
// send chunks frequently should cache the result.
func (c *Chunk) TilesAsUint16() []uint16 {
	out := make([]uint16, ChunkTiles)
	for i, t := range c.Tiles {
		out[i] = uint16(t)
	}
	return out
}
