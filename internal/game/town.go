package game

import "github.com/wkoch/MythAndCraft/internal/tilemap"

// Town fixtures (M16). Authored deterministically from the map spawn —
// not persisted, re-applied every boot via tilemap overrides (which must
// be set before the containing chunk is generated). The market is the
// only fixture today; hospital + houses (M16.5/M16.7) append here.

// MarketReach is how close (px, center-to-center) a player must be to a
// town station to use it. Reuses the mining reach for UX parity.
const MarketReach = MineRange

// HealCostPerHP is the money charged per HP restored at the hospital.
const HealCostPerHP = 1

// setupTown places the town fixtures onto the map and records their
// positions for proximity checks. Called from NewWorld.
func (w *World) setupTown() {
	stx := int(w.tmap.SpawnX()) / tilemap.TileSize
	sty := int(w.tmap.SpawnY()) / tilemap.TileSize
	// Market east of spawn, hospital west — both inside the safe zone.
	// Each is three tiles wide, listed middle first.
	for _, dx := range []int{0, -1, 1} {
		w.authorTile(stx+3+dx, sty, tilemap.TileMarket)
		w.marketTiles = append(w.marketTiles, [2]int{stx + 3 + dx, sty})
		w.authorTile(stx-3+dx, sty, tilemap.TileHospital)
		w.hospitalTiles = append(w.hospitalTiles, [2]int{stx - 3 + dx, sty})
	}
	w.setupHouses(stx, sty)
	w.setupFarms(stx, sty)
	w.setupNPCs(stx, sty)
}

// House layout constants. 20 houses in a 5×4 grid south of the safe zone
// (so they don't overlap it — zoneAt would otherwise let Safe shadow a
// house and lock its owner out).
const (
	HouseCount = 20
	houseCols  = 5
	houseSize  = 4 // tiles per side
	housePitch = 5 // size + 1-tile gap
)

// setupHouses appends the 20 claimable house zones. IDs are 1..HouseCount,
// stable across boots so persisted ownership maps back correctly.
func (w *World) setupHouses(stx, sty int) {
	startTX := stx - 12                      // align grid roughly under the town
	startTY := sty + SafeZoneRadiusTiles + 4 // clear of the safe zone
	for i := 0; i < HouseCount; i++ {
		c := i % houseCols
		r := i / houseCols
		minTX := startTX + c*housePitch
		minTY := startTY + r*housePitch
		w.zones = append(w.zones, &Zone{
			ID:    i + 1,
			Type:  ZoneHouse,
			MinTX: minTX, MinTY: minTY,
			MaxTX: minTX + houseSize - 1, MaxTY: minTY + houseSize - 1,
		})
		w.authorPlotGround(minTX, minTY, houseSize)
	}
}

// ApplyHouseOwners sets ownership on house zones from persisted records.
// Called at boot, after setupTown.
func (w *World) ApplyHouseOwners(owners map[int]string) {
	for _, z := range w.zones {
		if z.Type == ZoneHouse {
			if owner, ok := owners[z.ID]; ok {
				z.Owner = owner
			}
		}
	}
}

// Farm layout constants (M17). 20 plots in a 5×4 grid east of the safe
// zone (houses sit to the south). Plots are larger than houses to leave
// room for crops (M18). IDs are FarmIDBase+1 .. FarmIDBase+FarmCount,
// offset from house IDs (1..HouseCount) so the shared ZoneUpdate ID space
// stays unambiguous on the client.
const (
	FarmCount  = 20
	FarmIDBase = 100
	farmCols   = 5
	farmSize   = 6 // tiles per side
	farmPitch  = 7 // size + 1-tile gap
)

// setupFarms appends the 20 purchasable farm zones (ZoneFarm). Owner stays
// "" until a player buys the plot.
func (w *World) setupFarms(stx, sty int) {
	startTX := stx + SafeZoneRadiusTiles + 4 // east, clear of the safe zone
	// Center the grid's vertical extent roughly on the spawn row.
	rows := (FarmCount + farmCols - 1) / farmCols
	startTY := sty - (rows*farmPitch)/2
	for i := 0; i < FarmCount; i++ {
		c := i % farmCols
		r := i / farmCols
		minTX := startTX + c*farmPitch
		minTY := startTY + r*farmPitch
		w.zones = append(w.zones, &Zone{
			ID:    FarmIDBase + i + 1,
			Type:  ZoneFarm,
			MinTX: minTX, MinTY: minTY,
			MaxTX: minTX + farmSize - 1, MaxTY: minTY + farmSize - 1,
		})
		w.authorPlotGround(minTX, minTY, farmSize)
	}
}

// ApplyFarmOwners sets ownership on farm zones from persisted records.
// Called at boot, after setupTown.
func (w *World) ApplyFarmOwners(owners map[int]string) {
	for _, z := range w.zones {
		if z.Type == ZoneFarm {
			if owner, ok := owners[z.ID]; ok {
				z.Owner = owner
			}
		}
	}
}

// authorPlotGround turns a plot's untillable floor (stone, sand, snow…) into
// grass, so every plot for sale can be farmed whatever biome it landed on.
// Trees and rocks stay for the owner to clear. Saved edits still win: they
// are applied after this, at boot.
func (w *World) authorPlotGround(minTX, minTY, size int) {
	for ty := minTY; ty < minTY+size; ty++ {
		for tx := minTX; tx < minTX+size; tx++ {
			switch w.tmap.GeneratedAt(tx, ty) {
			case tilemap.TileGrass, tilemap.TileDirt, tilemap.TileTree, tilemap.TileRock:
			default:
				w.authorTile(tx, ty, tilemap.TileGrass)
			}
		}
	}
}

// authorTile writes a fixed town tile via a pre-generation override.
func (w *World) authorTile(tx, ty int, t tilemap.Tile) {
	cx, cy := tx/tilemap.ChunkSize, ty/tilemap.ChunkSize
	lx, ly := tx%tilemap.ChunkSize, ty%tilemap.ChunkSize
	w.tmap.AddOverride(cx, cy, lx, ly, t)
}

// nearTile reports whether the player is within MarketReach of any tile
// in the list (center-to-center).
func (w *World) nearTile(p *Player, tiles [][2]int) bool {
	reachSq := float64(MarketReach * MarketReach)
	for _, t := range tiles {
		cx := float64(t[0])*tilemap.TileSize + tilemap.TileSize/2
		cy := float64(t[1])*tilemap.TileSize + tilemap.TileSize/2
		dx := cx - p.X
		dy := cy - p.Y
		if dx*dx+dy*dy <= reachSq {
			return true
		}
	}
	return false
}

func (w *World) nearMarket(p *Player) bool   { return w.nearTile(p, w.marketTiles) }
func (w *World) nearHospital(p *Player) bool { return w.nearTile(p, w.hospitalTiles) }
