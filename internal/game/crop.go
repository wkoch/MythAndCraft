package game

import (
	"fmt"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Farming crop state (M18). A crop occupies one soil tile and grows only
// while its soil is wet. Watering (or rain) lasts until the next dawn, so a
// field needs care every day. Growth follows the game's clock: nothing grows
// while the server is down.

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
	Kind  CropKind
	Grown time.Duration // time spent growing on wet soil
	Wet   bool
}

func (c *Crop) kind() *CropType { return &cropTypes[c.Kind] }

func (c *Crop) ripe() bool { return c.Grown >= c.kind().Grow }

// stage returns 0 (sprout) to tilemap.RipeStage. A plant that bears again
// spends the last one before ripe between harvests, so it doesn't shrink.
func (c *Crop) stage() int {
	t := c.kind()
	last := t.Again // length of stage 2
	if last == 0 {
		last = t.Grow / 3
	}
	switch full := t.Grow - last; {
	case c.ripe():
		return tilemap.RipeStage
	case c.Kind == CropWheat: // it has one stage less
		return int(2 * c.Grown / t.Grow)
	case c.Grown >= full:
		return 2
	default:
		return int(2 * c.Grown / full)
	}
}

// tile is how the crop shows on the map.
func (c *Crop) tile() tilemap.Tile { return tilemap.CropTile(uint8(c.Kind), c.stage(), c.Wet) }

// tickCrops grows the wet crops by dt. Out of season they wait for the next
// year. Wheat grows all year, at half speed in winter.
func (w *World) tickCrops(dt time.Duration) {
	if w.tickCount%factoryTicks == 0 {
		w.pumpWater()
		w.waterSmartHomes()
	}
	season := w.SeasonNow()
	for key, c := range w.crops {
		if !c.Wet || c.ripe() || !w.inSeason(c.kind(), key.TX, key.TY) {
			continue
		}
		if c.Kind == CropWheat && season == Winter && !w.onBase(key.TX, key.TY) {
			c.Grown += dt / 2
		} else {
			c.Grown += dt
		}
		w.showCrop(key, c)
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
	w.pumpWater()
	w.waterSmartHomes()
}

// tryWater waters one crop. It takes a watering can and a bit of energy.
func (w *World) tryWater(p *Player, key CropKey, c *Crop) {
	switch {
	case c.Wet:
		w.sendSysMsg(p, "Já está regada.")
	case p.Inventory[ItemWateringCan] <= 0:
		w.sendSysMsg(p, "Você precisa de uma moringa com água. Ela é feita de barro.")
	default:
		c.Wet = true
		w.showCrop(key, c)
		w.drain(p, EnergyFarm)
	}
}

// uproot takes out a plant that can't grow in this season. The seed comes
// back, to be used in the next year.
func (w *World) uproot(p *Player, key CropKey, c *Crop) {
	w.clearCrop(key)
	w.give(p, c.kind().Seed, 1)
	w.sendInventory(p)
	w.sendSysMsg(p, fmt.Sprintf("%s só cresce %s. Você arrancou a planta e guardou a semente.", c.kind().Name, c.kind().seasonsText()))
}

// clearCrop turns a planted tile back into bare soil.
func (w *World) clearCrop(key CropKey) {
	delete(w.crops, key)
	w.tmap.SetTile(key.TX, key.TY, tilemap.TileSoil)
	w.broadcastTileChange(key.TX, key.TY, tilemap.TileSoil)
	if w.persister != nil {
		w.persister.RecordCrop(key.TX, key.TY, Crop{}, true)
		w.recordTile(key.TX, key.TY, tilemap.TileSoil)
	}
}

// harvest gives the player what the plant bore. Some plants stay and bear
// again; the others leave bare soil.
func (w *World) harvest(p *Player, key CropKey, c *Crop) {
	t := c.kind()
	n := t.Yield
	if t.Again > 0 {
		c.Grown = t.Grow - t.Again
		w.showCrop(key, c)
	} else {
		w.clearCrop(key)
	}
	w.give(p, t.Item, n)
	if t.Item == ItemWheat { // some of the grain is for sowing again
		w.give(p, ItemWheatSeed, 1+mobRNG.Intn(2))
	} else if mobRNG.Intn(2) == 0 {
		w.give(p, t.Seed, 1)
	}
	w.did(p, didHarvest, 1)
	w.sendInventory(p)
}
