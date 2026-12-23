package game

import (
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Farming crop state (M18). A crop occupies one soil tile and advances
// through growth stages purely as a function of elapsed wall-clock time
// since it was planted. Encoding growth as elapsed time (rather than a
// tick counter) means it survives restarts for free: persistence only
// stores PlantedAt, and the current stage is recomputed on load — a crop
// keeps maturing even while the server is down.

// GrowStageDuration is how long each growth stage lasts. Two stages of
// growth (sprout → stalk → ripe) means a crop ripens in 2× this.
const GrowStageDuration = 15 * time.Second

// CropStages is the number of growth advances from planting to ripe
// (TileWheat1 → TileWheat2 → TileWheat3 = 2 advances).
const CropStages = 2

// CropYield is how many produce items a ripe crop gives when harvested.
const CropYield = 3

// CropTickInterval is how many world ticks between crop growth checks. At
// 20Hz, 10 ticks = 0.5s — fine-grained enough for second-scale stages
// without scanning every crop 20× a second.
const CropTickInterval = 10

// CropKey identifies a planted crop by its world-tile position. One soil
// tile holds at most one crop.
type CropKey struct {
	TX, TY int
}

// Crop is a growing plant on a soil tile. Only the world goroutine mutates
// it, same discipline as Player/Container.
type Crop struct {
	PlantedAt time.Time
}

// stage returns the crop's growth stage at time now: 0 (sprout), 1
// (stalk), or CropStages (ripe), clamped. Derived from elapsed time so
// it's consistent across restarts.
func (c *Crop) stage(now time.Time) int {
	s := int(now.Sub(c.PlantedAt) / GrowStageDuration)
	if s < 0 {
		s = 0
	}
	if s > CropStages {
		s = CropStages
	}
	return s
}

// ripe reports whether the crop is ready to harvest.
func (c *Crop) ripe(now time.Time) bool { return c.stage(now) >= CropStages }

// cropTileForStage maps a growth stage to its tile.
func cropTileForStage(stage int) tilemap.Tile {
	switch stage {
	case 0:
		return tilemap.TileWheat1
	case 1:
		return tilemap.TileWheat2
	default:
		return tilemap.TileWheat3
	}
}
