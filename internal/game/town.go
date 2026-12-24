package game

import "github.com/wkoch/MythAndCraft/internal/tilemap"

// The authored part of the map: the city where everyone starts out living,
// the 20 farms for sale around it and the roads in between. Everything is
// placed relative to the map's center and rebuilt on every boot; only
// ownership and player edits are saved.
//
//	farms 11-15
//	------------ road
//	farms 1-5
//	------------ road
//	    city         (wilderness to the west and east)
//	------------ road
//	farms 6-10
//	------------ road
//	farms 16-20

// LayoutVersion changes when the authored map moves things around. Older
// saves are converted at boot (see upgrade.go).
const LayoutVersion = 2

// City bounds, relative to the map center.
const (
	cityMinX, cityMaxX = -48, 47
	cityMinY, cityMaxY = -26, 33
)

const (
	HouseCount = 20
	houseW     = 7
	houseH     = 6

	FarmCount  = 20
	FarmIDBase = 100
	FarmW      = 60
	FarmH      = 44
	farmPitch  = FarmW + 4 // farm plus road
	farmhouseW = 9
	farmhouseH = 7
)

// MarketReach is how close (px, center-to-center) a player must be to a
// town station to use it. Reuses the mining reach for UX parity.
const MarketReach = MineRange

// HealCostPerHP is the money charged per HP restored at the hospital.
const HealCostPerHP = 1

// BuildingKind is a stable wire identifier: which picture to draw.
type BuildingKind uint8

const (
	BuildingHouse     BuildingKind = 1
	BuildingFarmhouse BuildingKind = 2
	BuildingHall      BuildingKind = 3
	BuildingCarpenter BuildingKind = 4
	BuildingFountain  BuildingKind = 5
	BuildingMine      BuildingKind = 6
	BuildingForge     BuildingKind = 7
	BuildingMarket    BuildingKind = 8
	BuildingHospital  BuildingKind = 9
	BuildingShrine    BuildingKind = 10
)

// Building is an authored construction covering W×H tiles. Houses can be
// entered: walls all around, a doorway in the bottom row, a bed and a chest.
// The inside of the public ones is somewhere else (rooms.go).
type Building struct {
	Kind   BuildingKind
	ZoneID int // the house or farm it belongs to; 0 = public
	TX, TY int
	W, H   int
	Room   *Room // public ones people can go into; else nil
}

func (b *Building) enterable() bool {
	return b.Kind == BuildingHouse || b.Kind == BuildingFarmhouse
}
func (b *Building) contains(tx, ty int) bool {
	return tx >= b.TX && tx < b.TX+b.W && ty >= b.TY && ty < b.TY+b.H
}

// Door is the doorway tile; bed and chest are the furniture houses come with.
func (b *Building) Door() (int, int)  { return b.TX + (b.W-1)/2, b.TY + b.H - 1 }
func (b *Building) bed() (int, int)   { return b.TX + 1, b.TY + 2 }
func (b *Building) chest() (int, int) { return b.TX + b.W - 2, b.TY + 1 }

func (w *World) Buildings() []*Building { return w.buildings }

// setupTown draws the authored map. Called from NewWorld.
func (w *World) setupTown() {
	cx, cy := int(w.tmap.SpawnX())/tilemap.TileSize, int(w.tmap.SpawnY())/tilemap.TileSize
	w.centerX, w.centerY = cx, cy
	w.plan = tilemap.NewPlan(cx-162, cy-122, 324, 252)
	w.tmap.SetPlan(w.plan)
	w.setupRoads()
	w.setupFarms()
	w.setupCity()
	w.setupNPCs()
	w.overview = w.drawOverview()
}

// fill lays a floor over a rectangle given relative to the map center,
// bounds included.
func (w *World) fill(x0, y0, x1, y1 int, t tilemap.Tile) {
	for y := y0; y <= y1; y++ {
		for x := x0; x <= x1; x++ {
			w.plan.SetGround(w.centerX+x, w.centerY+y, t)
		}
	}
}

func (w *World) put(x, y int, t tilemap.Tile) { w.plan.Put(w.centerX+x, w.centerY+y, t) }

// scatter is a deterministic roll of 0..99 for a tile.
func scatter(x, y, salt int) int {
	h := uint32(x)*2654435761 ^ uint32(y)*40503*65537 ^ uint32(salt)*0x9e3779b1
	h ^= h >> 13
	h *= 0x5bd1e995
	h ^= h >> 15
	return int(h % 100)
}

func (w *World) setupRoads() {
	const path = tilemap.TilePath
	for _, y := range []int{-78, -30, 34, 82} {
		w.fill(-162, y, 161, y+3, path)
	}
	for x := -162; x <= 161; x += farmPitch {
		w.fill(x, -122, x+3, -27, path)
		w.fill(x, 34, x+3, 129, path)
	}
	// The avenues that leave the city.
	w.fill(-2, -30, 1, 37, path)
	w.fill(-80, -2, 79, 1, path)
}

func (w *World) setupCity() {
	const path, grass = tilemap.TilePath, tilemap.TileGrass
	for y := cityMinY; y <= cityMaxY; y++ {
		for x := cityMinX; x <= cityMaxX; x++ {
			w.fill(x, y, x, y, grass)
			if scatter(x, y, 1) < 4 {
				w.put(x, y, tilemap.TileTree)
			}
		}
	}
	w.fill(-2, cityMinY, 1, cityMaxY, path)
	w.fill(cityMinX, -2, cityMaxX, 1, path)
	w.fill(-12, -8, 11, 8, path) // the square
	for _, x := range []int{-10, 4} {
		w.fill(x, 3, x+5, 6, grass)
		w.put(x+1, 4, tilemap.TileTree)
		w.put(x+4, 5, tilemap.TileTree)
	}
	// Shops keep the ground around them clear.
	w.fill(-13, -13, 12, -9, grass)
	w.fill(-2, -13, 1, -9, path)

	// Three rows of houses, each one above its street.
	house := 0
	for _, row := range []struct {
		y  int
		xs []int
	}{
		{-22, []int{-44, -34, -24, -14, 6, 16, 26, 36}},
		{12, []int{-44, -34, -24, -14, 6, 16, 26, 36}},
		{23, []int{-24, -14, 6, 16}},
	} {
		first, last := row.xs[0], row.xs[len(row.xs)-1]+houseW-1
		w.fill(first-1, row.y-2, last+1, row.y+houseH-1, grass) // no trees over the roofs
		w.fill(-2, row.y-2, 1, row.y+houseH-1, path)
		w.fill(first-1, row.y+houseH, last+1, row.y+houseH+2, path)
		for _, x := range row.xs {
			house++
			b := w.addBuilding(BuildingHouse, house, x, row.y, houseW, houseH)
			w.zones = append(w.zones, &Zone{ID: house, Type: ZoneHouse,
				MinTX: b.TX, MinTY: b.TY, MaxTX: b.TX + b.W - 1, MaxTY: b.TY + b.H - 1})
		}
	}

	// Around the square.
	w.addBuilding(BuildingHospital, 0, -11, -10, 3, 2)
	w.addBuilding(BuildingMarket, 0, 4, -10, 3, 2)
	w.addBuilding(BuildingHall, 0, -7, -10, 5, 2)
	w.addBuilding(BuildingCarpenter, 0, 8, -10, 4, 2)
	w.addBuilding(BuildingFountain, 0, -2, -6, 4, 2)
	for _, x := range []int{4, 5} {
		w.put(x, -3, tilemap.TileBoard)
		w.boardTiles = append(w.boardTiles, [2]int{w.centerX + x, w.centerY - 3})
	}
	// East of the square: the mine, in its hill, and the blacksmith.
	w.fill(13, -13, 26, -3, grass)
	w.fill(16, -4, 18, -3, path)
	w.fill(21, -5, 25, -3, path)
	w.addBuilding(BuildingMine, 0, 14, -7, 7, 3)
	w.mineDoor = [2]int{w.centerX + 17, w.centerY - 5}
	w.put(17, -5, tilemap.TileMineDoor)
	w.addBuilding(BuildingForge, 0, 22, -7, 4, 2)
	for _, x := range []int{-42, -30, -18, 20, 29, 41} {
		w.put(x, -3, tilemap.TileLamp)
		w.put(x, 2, tilemap.TileLamp)
	}
	for _, c := range [][2]int{{-12, -7}, {11, -7}, {-12, 8}, {11, 8}, {-3, -14}, {2, -14}, {-3, 11}, {2, 11}, {-3, 22}, {2, 22}, {-3, -26}, {2, -26}} {
		w.put(c[0], c[1], tilemap.TileLamp)
	}

	// Community garden, where the town pays for help with the watering.
	w.fill(-41, -13, -28, -4, grass)
	w.fill(-36, -7, -33, -3, tilemap.TileDirt)
	w.fence(-41, -13, -28, -6, -36, -33)
	for y := -12; y <= -7; y += 2 {
		for x := -40; x <= -29; x++ {
			w.put(x, y, tilemap.TileSoil) // see dressGarden
			w.gardenTiles = append(w.gardenTiles, [2]int{w.centerX + x, w.centerY + y})
		}
	}
	w.pond(35, -9, 7, 3)

	// The shrine, in its grove between the garden and the square.
	w.fill(-26, -13, -15, -4, grass)
	for _, c := range [][2]int{{-26, -12}, {-25, -9}, {-26, -6}, {-15, -12}, {-16, -9}, {-15, -6}, {-23, -13}, {-18, -13}} {
		w.put(c[0], c[1], tilemap.TileTree)
	}
	w.fill(-21, -8, -20, -3, path)
	w.fill(-22, -8, -19, -7, path)
	w.addBuilding(BuildingShrine, 0, -22, -10, 4, 2)
	for _, x := range []int{-21, -20} {
		w.put(x, -9, tilemap.TileShrine)
	}
	w.shrine = [2]int{w.centerX - 21, w.centerY - 9}
	w.put(-23, -7, tilemap.TileLamp)
	w.put(-18, -7, tilemap.TileLamp)
	// Gates: the shrine's, and one at each end of the avenue.
	for _, g := range [][3]int{{-22, -19, -4}, {-3, 2, -24}, {-3, 2, 32}} {
		w.put(g[0], g[2], tilemap.TileTorii)
		w.put(g[1], g[2], tilemap.TileTorii)
	}
	for _, x := range []int{-11, -10} {
		w.put(x, -3, tilemap.TileRules)
	}
	w.fill(35, -8, 36, -5, tilemap.TileFloor) // pier
	w.fill(33, -4, 36, -3, path)

	w.zones = append(w.zones, &Zone{Type: ZoneSafe,
		MinTX: w.centerX + cityMinX, MinTY: w.centerY + cityMinY,
		MaxTX: w.centerX + cityMaxX, MaxTY: w.centerY + cityMaxY})
	w.setupRooms()
}

// addBuilding raises a building; x and y are relative to the map center.
func (w *World) addBuilding(kind BuildingKind, zone, x, y, bw, bh int) *Building {
	b := &Building{Kind: kind, ZoneID: zone, TX: w.centerX + x, TY: w.centerY + y, W: bw, H: bh}
	w.buildings = append(w.buildings, b)
	w.fill(x, y, x+bw-1, y+bh-1, tilemap.TileFloor)
	for ty := b.TY; ty < b.TY+bh; ty++ {
		for tx := b.TX; tx < b.TX+bw; tx++ {
			if !b.enterable() || ty == b.TY || ty == b.TY+bh-1 || tx == b.TX || tx == b.TX+bw-1 {
				w.plan.Put(tx, ty, tilemap.TileBuilding)
			}
		}
	}
	if b.enterable() {
		dx, dy := b.Door()
		w.plan.Put(dx, dy, tilemap.TileFloor)
		bx, by := b.bed()
		w.plan.Put(bx, by, tilemap.TileBed)
		kx, ky := b.chest()
		w.plan.Put(kx, ky, tilemap.TileChest)
		w.containers[ContainerKey{TX: kx, TY: ky}] = newContainer(nil)
	}
	return b
}

// fence closes a rectangle, leaving the bottom row open from gate0 to gate1.
func (w *World) fence(x0, y0, x1, y1, gate0, gate1 int) {
	for x := x0; x <= x1; x++ {
		w.put(x, y0, tilemap.TileFence)
		if x < gate0 || x > gate1 {
			w.put(x, y1, tilemap.TileFence)
		}
	}
	for y := y0; y <= y1; y++ {
		w.put(x0, y, tilemap.TileFence)
		w.put(x1, y, tilemap.TileFence)
	}
}

// pond digs an oval of water with a sandy shore.
func (w *World) pond(cx, cy, rx, ry int) {
	for y := -ry - 1; y <= ry+1; y++ {
		for x := -rx - 1; x <= rx+1; x++ {
			in := func(a, b int) bool { return x*x*b*b+y*y*a*a <= a*a*b*b }
			if in(rx, ry) {
				w.fill(cx+x, cy+y, cx+x, cy+y, tilemap.TileWater)
			} else if in(rx+1, ry+1) {
				w.fill(cx+x, cy+y, cx+x, cy+y, tilemap.TileSand)
			}
		}
	}
}

// setupFarms lays out the farms for sale. A small map (tests) only gets the
// ones that fit.
func (w *World) setupFarms() {
	for i := 0; i < FarmCount; i++ {
		x := -158 + i%5*farmPitch
		y := []int{-74, 38, -122, 86}[i/5]
		minTX, minTY := w.centerX+x, w.centerY+y
		if minTX < 0 || minTY < 0 || minTX+FarmW > w.tmap.WidthTiles() || minTY+FarmH > w.tmap.HeightTiles() {
			continue
		}
		w.setupFarm(FarmIDBase+i+1, x, y, y < 0)
	}
}

// setupFarm draws one farm: a fenced field gone wild, with a pond and a
// house near the gate. gateSouth says which side the road is on.
func (w *World) setupFarm(id, x0, y0 int, gateSouth bool) {
	x1, y1 := x0+FarmW-1, y0+FarmH-1
	// The clearing by the house, ready to be farmed.
	house, clear0, clear1, gateX := y0+24, y0+20, y1, x0+29
	if !gateSouth {
		house, clear0, clear1, gateX = y0+4, y0, y0+24, x0+21
	}
	for y := y0; y <= y1; y++ {
		for x := x0; x <= x1; x++ {
			w.fill(x, y, x, y, tilemap.TileGrass)
			if x >= x0+14 && x <= x0+45 && y >= clear0 && y <= clear1 {
				continue
			}
			trees, rocks := 7, 3
			if min(x-x0, x1-x) < 9 || min(y-y0, y1-y) < 7 {
				trees = 17
			}
			switch r := scatter(x, y, id); {
			case r < trees:
				w.put(x, y, tilemap.TileTree)
			case r < trees+rocks:
				w.put(x, y, tilemap.TileRock)
			case r > 96:
				w.fill(x, y, x, y, tilemap.TileDirt)
			}
		}
	}
	pondX, pondY := x0+10+scatter(id, 1, 7)%6, y0+10
	if scatter(id, 2, 7) < 50 {
		pondX = x1 - (pondX - x0)
	}
	if !gateSouth {
		pondY = y1 - 10
	}
	w.pond(pondX, pondY, 5, 3)

	if gateSouth {
		w.fence(x0, y0, x1, y1, gateX, gateX+2)
		w.fill(gateX, house+farmhouseH, gateX+2, y1, tilemap.TilePath)
	} else {
		w.fence(x0, y0, x1, y1, 1, 0) // no gate at the bottom
		w.fill(gateX, y0, gateX+2, house+farmhouseH+1, tilemap.TilePath)
		w.fill(gateX, house+farmhouseH, x0+31, house+farmhouseH+1, tilemap.TilePath)
	}
	w.addBuilding(BuildingFarmhouse, id, x0+26, house, farmhouseW, farmhouseH)
	gateY := y1
	if !gateSouth {
		gateY = y0
	}
	w.zones = append(w.zones, &Zone{ID: id, Type: ZoneFarm,
		MinTX: w.centerX + x0, MinTY: w.centerY + y0, MaxTX: w.centerX + x1, MaxTY: w.centerY + y1,
		GateTX: w.centerX + gateX + 1, GateTY: w.centerY + gateY})
}

// ApplyHouseOwners and ApplyFarmOwners restore ownership at boot.
func (w *World) ApplyHouseOwners(owners map[int]string) { w.applyOwners(ZoneHouse, owners) }
func (w *World) ApplyFarmOwners(owners map[int]string)  { w.applyOwners(ZoneFarm, owners) }

func (w *World) applyOwners(t ZoneType, owners map[int]string) {
	for _, z := range w.zones {
		if z.Type == t {
			z.Owner = owners[z.ID]
		}
	}
}

// ownedZone returns the house or farm of a named player, or nil.
func (w *World) ownedZone(name string, t ZoneType) *Zone {
	for _, z := range w.zones {
		if name != "" && z.Type == t && z.Owner == name {
			return z
		}
	}
	return nil
}

// giveHouse makes sure a named player has a house in the city, handing out
// the first free one. Returns nil for guests and when the city is full.
func (w *World) giveHouse(p *Player) *Zone {
	if p.Name == "" {
		return nil
	}
	if z := w.ownedZone(p.Name, ZoneHouse); z != nil {
		return z
	}
	z := w.freeHouse()
	if z == nil {
		return nil
	}
	z.Owner = p.Name
	w.broadcastZoneOwner(z)
	if w.persister != nil {
		w.persister.RecordHouse(z.ID, z.Owner)
	}
	return z
}

func (w *World) freeHouse() *Zone {
	for _, z := range w.zones {
		if z.Type == ZoneHouse && z.Owner == "" {
			return z
		}
	}
	return nil
}

func (w *World) buildingOf(zoneID int) *Building {
	for _, b := range w.buildings {
		if zoneID != 0 && b.ZoneID == zoneID {
			return b
		}
	}
	return nil
}

func tileCenter(tx, ty int) (float64, float64) {
	return float64(tx)*tilemap.TileSize + tilemap.TileSize/2, float64(ty)*tilemap.TileSize + tilemap.TileSize/2
}

// nearTile reports whether the player is within MarketReach of any tile
// in the list (center-to-center).
func (w *World) nearTile(p *Player, tiles [][2]int) bool {
	for _, t := range tiles {
		if x, y := tileCenter(t[0], t[1]); near(p.X, p.Y, x, y, MarketReach) {
			return true
		}
	}
	return false
}

func (w *World) nearMarket(p *Player) bool   { return w.nearTile(p, w.marketTiles) }
func (w *World) nearHospital(p *Player) bool { return w.nearTile(p, w.hospitalTiles) }

// MapCellTiles is how many tiles one letter of Overview covers per side.
const MapCellTiles = 4

// Overview returns the land for the map window.
func (w *World) Overview() string { return w.overview }

// drawOverview makes a small picture of the land, one letter per
// cell, row by row: p plains, f forest, q quarry, c cave, s snow, m swamp,
// w water, r road, g grass of the city and farms.
func (w *World) drawOverview() string {
	var out []byte
	for ty := MapCellTiles / 2; ty < w.tmap.HeightTiles(); ty += MapCellTiles {
		for tx := MapCellTiles / 2; tx < w.tmap.WidthTiles(); tx += MapCellTiles {
			c := "pfqcsm"[w.tmap.BiomeAt(tx, ty)]
			if w.plan.Covers(tx, ty) {
				c = 'g'
			}
			switch {
			case w.tmap.GeneratedAt(tx, ty) == tilemap.TileWater:
				c = 'w'
			case w.plan.GroundAt(tx, ty) == tilemap.TilePath:
				c = 'r'
			}
			out = append(out, c)
		}
	}
	return string(out)
}
