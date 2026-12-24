package tilemap

// Tile is a tile-type identifier. uint16 leaves plenty of room for
// future tile variants without enlarging the per-tile storage beyond
// 2 bytes (2 KiB per chunk).
type Tile uint16

const (
	TileAir   Tile = 0
	TileGrass Tile = 1
	TileDirt  Tile = 2
	TileSand  Tile = 3
	TileStone Tile = 4
	TileWater Tile = 5

	TileTree      Tile = 10
	TileRock      Tile = 11
	TileWall      Tile = 12 // stone brick wall, crafted
	TilePlankWall Tile = 13 // wood plank wall, crafted

	// Functional structures (M12). Doors toggle between a solid (closed)
	// and a non-solid (open) variant; beds are walkable furniture that set
	// a personal respawn point. All three are mineable to recover the item.
	TileDoorClosed Tile = 14 // solid; interact → open
	TileDoorOpen   Tile = 15 // non-solid; interact → closed
	TileBed        Tile = 16 // non-solid; interact → set personal spawn
	TileChest      Tile = 17 // solid; interact → open storage panel
	TileMarket     Tile = 18 // solid, indestructible; interact → shop (M16)
	TileHospital   Tile = 19 // solid, indestructible; interact → paid heal (M16.5)

	// Farming (M18). Soil is tilled ground (interact on grass/dirt); a seed
	// placed on it becomes a crop that advances through growth stages over
	// time. All non-solid + non-mineable (HP 0): you don't pickaxe a crop,
	// you interact to harvest the ripe stage, which reverts the tile to soil.
	TileSoil   Tile = 20 // tilled farmland; plant a seed here
	TileWheat1 Tile = 21 // just planted (sprout)
	TileWheat2 Tile = 22 // growing (stalk)
	TileWheat3 Tile = 23 // ripe; interact → harvest, reverts to soil

	// Adventure biome ground (M20). Walkable bases for the snow + swamp
	// regions. Snow applies cold damage-over-time to coatless players.
	TileSnow  Tile = 24 // snow biome floor
	TileSwamp Tile = 25 // swamp biome floor

	// Watered crops. They grow until the soil dries at dawn.
	TileWheat1Wet Tile = 26
	TileWheat2Wet Tile = 27

	// The city and the farms (see plan.go). None can be broken.
	TilePath     Tile = 28 // paved road
	TileFloor    Tile = 29 // wooden floor of a house
	TileBuilding Tile = 30 // wall of a building; the client draws the building
	TileFence    Tile = 31
	TileBoard    Tile = 32 // job board; interact → offers
	TileLamp     Tile = 33 // street lamp

	// The mine (game/mine.go).
	TileCave       Tile = 34 // cave floor
	TileCaveWall   Tile = 35 // unbreakable
	TileLadderUp   Tile = 36
	TileLadderDown Tile = 37
	TileCoal       Tile = 38
	TileCopperOre  Tile = 39
	TileIronOre    Tile = 40
	TileGoldOre    Tile = 41
	TileAmethyst   Tile = 42
	TileDiamond    Tile = 43
	TileMineDoor   Tile = 44 // entrance, in the city
	TileForge      Tile = 45 // the blacksmith's; smelting happens next to it
)

type props struct {
	Solid bool
	HP    int16 // 0 = indestructible / not mineable
}

// table is the canonical property registry. HP values are tuned for a
// 20Hz tick with 1 damage per tick per miner:
//
//	40 → 2.0s  (tree, natural)
//	60 → 3.0s  (rock, natural)
//	80 → 4.0s  (plank wall, crafted wood — beats a rock)
//	200 → 10s  (stone wall, crafted — hard gate, late-game material)
var table = map[Tile]props{
	TileAir:   {Solid: false},
	TileGrass: {Solid: false},
	TileDirt:  {Solid: false},
	TileSand:  {Solid: false},
	TileStone: {Solid: false},
	TileWater: {Solid: true},

	TileTree:      {Solid: true, HP: 40},
	TileRock:      {Solid: true, HP: 60},
	TilePlankWall: {Solid: true, HP: 80},
	TileWall:      {Solid: true, HP: 200},

	// Structures: mineable (HP > 0) so the item can be recovered. Open
	// doors and beds are non-solid but still mineable.
	TileDoorClosed: {Solid: true, HP: 40},
	TileDoorOpen:   {Solid: false, HP: 40},
	TileBed:        {Solid: false, HP: 40},
	TileChest:      {Solid: true, HP: 40},
	// Town fixtures: solid + indestructible (HP 0). The safe zone already
	// blocks edits; HP 0 is belt-and-suspenders so they never break.
	TileMarket:   {Solid: true, HP: 0},
	TileHospital: {Solid: true, HP: 0},

	// Farming tiles (M18): walkable, not mineable. Soil/crops are managed
	// by the farming system (till/plant/harvest), not the mining loop.
	TileSoil:      {Solid: false, HP: 0},
	TileWheat1:    {Solid: false, HP: 0},
	TileWheat2:    {Solid: false, HP: 0},
	TileWheat3:    {Solid: false, HP: 0},
	TileWheat1Wet: {Solid: false, HP: 0},
	TileWheat2Wet: {Solid: false, HP: 0},

	// Adventure biome floors (M20): walkable, not mineable.
	TileSnow:  {Solid: false, HP: 0},
	TileSwamp: {Solid: false, HP: 0},

	TilePath:     {},
	TileFloor:    {},
	TileBuilding: {Solid: true},
	TileFence:    {Solid: true},
	TileBoard:    {Solid: true},
	TileLamp:     {Solid: true},

	TileCave:       {},
	TileCaveWall:   {Solid: true},
	TileLadderUp:   {Solid: true},
	TileLadderDown: {Solid: true},
	TileCoal:       {Solid: true, HP: 70},
	TileCopperOre:  {Solid: true, HP: 90},
	TileIronOre:    {Solid: true, HP: 170},
	TileGoldOre:    {Solid: true, HP: 280},
	TileAmethyst:   {Solid: true, HP: 150},
	TileDiamond:    {Solid: true, HP: 360},
	TileMineDoor:   {Solid: true},
	TileForge:      {Solid: true},
}

func (t Tile) IsSolid() bool { return table[t].Solid }
func (t Tile) HP() int16     { return table[t].HP }

// IsOre reports whether the tile is an ore or gem of the mine.
func (t Tile) IsOre() bool { return t >= TileCoal && t <= TileDiamond }

// SolidTileIDs returns the list of tile IDs flagged as solid.
func SolidTileIDs() []uint16 {
	out := make([]uint16, 0, len(table))
	for t, p := range table {
		if p.Solid {
			out = append(out, uint16(t))
		}
	}
	return out
}

// MineableTileInfo is an ID+HP pair for tiles that can be damaged/broken.
type MineableTileInfo struct {
	ID uint16
	HP int16
}

// MineableTileInfos returns each mineable tile's ID and HP so the
// server can ship the table to clients at connect time.
func MineableTileInfos() []MineableTileInfo {
	out := make([]MineableTileInfo, 0, len(table))
	for t, p := range table {
		if p.HP > 0 {
			out = append(out, MineableTileInfo{ID: uint16(t), HP: p.HP})
		}
	}
	return out
}
