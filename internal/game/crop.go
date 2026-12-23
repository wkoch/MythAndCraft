package game

import (
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Farming crop state (M18). A crop occupies one soil tile and grows only
// while its soil is wet. Watering (or rain) lasts until the next dawn, so a
// field needs care every day. Growth follows the game's clock: nothing grows
// while the server is down.

// GrowStageDuration is how long each growth stage takes on wet soil. A crop
// ripens in 2x this: half a day, if watered.
const GrowStageDuration = 5 * time.Minute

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
	Grown time.Duration // time spent growing on wet soil
	Wet   bool
}

// stage returns 0 (sprout), 1 (stalk) or CropStages (ripe).
func (c *Crop) stage() int { return min(int(c.Grown/GrowStageDuration), CropStages) }

func (c *Crop) ripe() bool { return c.stage() >= CropStages }

// tile is how the crop shows on the map.
func (c *Crop) tile() tilemap.Tile {
	t := cropTileForStage(c.stage())
	if c.Wet {
		switch t {
		case tilemap.TileWheat1:
			return tilemap.TileWheat1Wet
		case tilemap.TileWheat2:
			return tilemap.TileWheat2Wet
		}
	}
	return t
}

// tickCrops grows the wet crops by dt; in winter, at half speed.
func (w *World) tickCrops(dt time.Duration) {
	if w.SeasonNow() == Winter {
		dt /= 2
	}
	for key, c := range w.crops {
		if c.Wet && !c.ripe() {
			c.Grown += dt
			w.showCrop(key, c)
		}
	}
}

// showCrop updates the map (and the save) if the crop now looks different.
func (w *World) showCrop(key CropKey, c *Crop) {
	want := c.tile()
	if w.tmap.GetTile(key.TX, key.TY) == want {
		return
	}
	w.tmap.SetTile(key.TX, key.TY, want)
	w.broadcastTileChange(key.TX, key.TY, want)
	if w.persister != nil {
		w.persister.RecordCrop(key.TX, key.TY, *c, false)
		w.recordTile(key.TX, key.TY, want)
	}
}

// saveCrops records the progress of the crops that are growing.
func (w *World) saveCrops() {
	for key, c := range w.crops {
		if c.Wet && !c.ripe() {
			w.persister.RecordCrop(key.TX, key.TY, *c, false)
		}
	}
}

func (w *World) waterAllCrops() {
	for key, c := range w.crops {
		c.Wet = true
		w.showCrop(key, c)
	}
}

// dryCrops ends the effect of yesterday's watering, unless it is raining.
func (w *World) dryCrops() {
	if w.weather.wet() {
		return
	}
	for key, c := range w.crops {
		c.Wet = false
		w.showCrop(key, c)
	}
}

// tryWater waters one crop. It takes a watering can and a bit of energy.
func (w *World) tryWater(p *Player, key CropKey, c *Crop) {
	switch {
	case !w.canEditTile(p, key.TX, key.TY):
		w.sendSysMsg(p, "Esta plantação não é sua.")
	case c.Wet:
		w.sendSysMsg(p, "Já está regada.")
	case p.Inventory[ItemWateringCan] <= 0:
		w.sendSysMsg(p, "Você precisa de um regador.")
	default:
		c.Wet = true
		w.showCrop(key, c)
		w.drain(p, EnergyFarm)
	}
}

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
