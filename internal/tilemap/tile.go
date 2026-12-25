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
	TileMarket     Tile = 18 // solid, indestructible; interact → shop (M16); the counter in the market
	TileHospital   Tile = 19 // solid, indestructible; interact → paid heal (M16.5); the front desk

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
	TileLamp     Tile = 33 // lantern on a post; gives light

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
	TileMineDoor   Tile = 44 // entrance; interact → go down
	TileForge      Tile = 45 // the blacksmith's furnace; smelting happens next to it

	// Rooms of the public buildings (game/rooms.go).
	TileRoomWall   Tile = 46
	TileRoomFloor  Tile = 47
	TileDoorway    Tile = 48 // step on it to go in or out
	TileHomeDoor   Tile = 49 // the residents' own door; interact → knock
	TileCounter    Tile = 50
	TileShelf      Tile = 51
	TileTable      Tile = 52
	TileChair      Tile = 53
	TilePlant      Tile = 54
	TileCrate      Tile = 55
	TileBarrel     Tile = 56
	TilePatientBed Tile = 57 // upper half
	TileBedFoot    Tile = 58 // lower half
	TileWorkbench  Tile = 59
	TileLumber     Tile = 60
	TileAnvil      Tile = 61
	TileToolRack   Tile = 62
	TileDesk       Tile = 63
	TileBench      Tile = 64

	// The village and its mist (game/mist.go).
	TileLily   Tile = 65 // red flower, only on nights of mist
	TileShrine Tile = 66 // offering box of the shrine
	TileRules  Tile = 67 // board with the village's rules
	TileTorii  Tile = 68 // post of a gate

	// Wild things, picked by hand (game/gather.go).
	TilePebbles   Tile = 70
	TileTwigs     Tile = 71
	TileTallGrass Tile = 72
	TileBush      Tile = 73 // with berries
	TileBushBare  Tile = 74
	TileFlint     Tile = 75
	TileClay      Tile = 76
	TileHerb      Tile = 77
	TileMushroom  Tile = 78
	TileWildGrain Tile = 79

	// Made by people.
	TileCampfire    Tile = 80
	TileCampfireOut Tile = 81
	TileBonfire     Tile = 82 // in the middle of a camp; never goes out
	TileKiln        Tile = 83
	TileFurnace     Tile = 84
	TileScribeDesk  Tile = 85
	TileStall       Tile = 86
	TileBundle      Tile = 87 // what someone dropped when they passed out

	TileTinOre Tile = 88
	TileDeep   Tile = 89 // open sea
	TileIce    Tile = 92 // frozen sea

	// The kingdoms. 93 is the client's tent ghost.
	TileRampart Tile = 94 // wall of cut stone
	TileMill    Tile = 95

	// The age of print.
	TilePress    Tile = 96
	TileKeg      Tile = 97 // of powder; interact → light the fuse
	TileBookcase Tile = 98
	TileSulfur   Tile = 99
	// 100 to 187 are the crops.
	TileSaltpeter Tile = 190

	// The age of industry. 188 comes after the crops.
	TileFactory    Tile = 188 // interact → what it makes
	TileFactoryOn  Tile = 189 // the same one, at work
	TileRail       Tile = 191
	TileRailBridge Tile = 192 // over shallow water
	TileGasLamp    Tile = 193 // beasts stay out of its light
	TilePump       Tile = 194 // waters what is planted around it
	TileTelegraph  Tile = 195

	// The age of motors. 196 is a ghost of the client. Those that end in On are
	// the same thing with a running generator close by.
	TileOilSeep     Tile = 197 // a puddle of oil in the wild
	TileDerrick     Tile = 198 // stands on it; interact → take the oil
	TileAsphalt     Tile = 199 // everyone is faster on it, and cars even more
	TileGenerator   Tile = 200 // interact → pour gasoline
	TileGeneratorOn Tile = 201
	TileBulb        Tile = 202
	TileBulbOn      Tile = 203
	TileFridge      Tile = 204
	TileFridgeOn    Tile = 205
	TileRadio       Tile = 206
	TileRadioOn     Tile = 207

	// The age of information.
	TileSolar       Tile = 208 // a panel with its battery
	TileComputer    Tile = 209
	TileComputerOn  Tile = 210
	TileAntenna     Tile = 211
	TileAntennaOn   Tile = 212
	TileMicrowave   Tile = 213
	TileMicrowaveOn Tile = 214
	TileRobotBase   Tile = 215 // where a robot recharges and leaves what it brings
	TilePad         Tile = 216 // interact → get a rocket ready
	TilePadRocket   Tile = 217 // the same one, with a rocket on it

	// The age of intelligence.
	TileAndroidBase Tile = 218 // where an android recharges and leaves what it brings
	TileHub         Tile = 219 // keeps making what it was told should never run out
	TileHubOn       Tile = 220
	TileSentinel    Tile = 221 // a tower that keeps beasts away by itself
	TileSentinelOn  Tile = 222
	TileGrower      Tile = 223 // plants on shelves, all year round
	TileGrowerOn    Tile = 224
	TileKitchen     Tile = 225 // every kitchen in one
	TileKitchenOn   Tile = 226

	// The age of space. Those of the ruins and of the hidden realms are only
	// where the world put them (game/moon.go, game/light.go).
	TileMoonDust    Tile = 227
	TileMoonDark    Tile = 228 // old lava, just another ground
	TileMoonRock    Tile = 229
	TileMoonCrystal Tile = 230
	TileMoonCliff   Tile = 231
	TileVoid        Tile = 232 // nothing but stars
	TileRuinFloor   Tile = 233
	TileRuinWall    Tile = 234
	TileRuinPillar  Tile = 235 // five of them, each with its own sign
	RuinPillars          = 5
	TileRuinMural   Tile = 240
	TileRuinLights  Tile = 241
	TileRuinTablet  Tile = 242
	TileRuinAltar   Tile = 243
	TileRuinSeat    Tile = 244
	TileGuardian    Tile = 245
	TileRuinDoor    Tile = 246
	TileRuinHeart   Tile = 247
	TileCapsule     Tile = 248 // takes anyone back to Earth
	TileShip        Tile = 249 // a spaceship that landed
	TilePadShip     Tile = 250 // a launch pad with a spaceship on it
	TileModule      Tile = 251 // shelter with air
	TileHealPod     Tile = 252
	TileHealPodOn   Tile = 253
	TilePortal      Tile = 254
	TileSecret      Tile = 255
	TileSpirit      Tile = 256
	TileAbyssFloor  Tile = 257
	TileAbyssWall   Tile = 258
	TileAbyssPlant  Tile = 259
	TileHeartFloor  Tile = 260
	TileHeartWall   Tile = 261
	TileMagma       Tile = 262
	TileGardenFloor Tile = 263
	TileStarTree    Tile = 264
	TileStarFlower  Tile = 265
	TileRuinStone   Tile = 266
	TileNotices     Tile = 267 // where a clan pins its requests; 270 to 273 are the client's ghosts of farm buildings

	// Every crop but wheat (game/plants.go) takes 8 IDs from here on: four
	// stages dry, then the first three watered. 90 and 91 are taken by the
	// client's animal ghosts.
	TileCrops    Tile = 100
	tilesPerCrop      = 8
	MaxCropKind       = 11
	RipeStage         = 3
)

// CropTile returns how a crop looks. Stages go from 0 (sprout) to RipeStage.
// Wheat, kind 0, came first and has its own IDs: it skips stage 2.
func CropTile(kind uint8, stage int, wet bool) Tile {
	wet = wet && stage < RipeStage
	if kind == 0 {
		switch {
		case stage >= RipeStage:
			return TileWheat3
		case stage == 0 && wet:
			return TileWheat1Wet
		case stage == 0:
			return TileWheat1
		case wet:
			return TileWheat2Wet
		}
		return TileWheat2
	}
	t := TileCrops + Tile(kind-1)*tilesPerCrop + Tile(stage)
	if wet {
		t += 4
	}
	return t
}

// IsCrop reports whether something is planted there.
func (t Tile) IsCrop() bool {
	return (t >= TileWheat1 && t <= TileWheat3) || t == TileWheat1Wet || t == TileWheat2Wet ||
		(t >= TileCrops && t < TileCrops+MaxCropKind*tilesPerCrop)
}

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
	TileFence:    {Solid: true, HP: 40},
	TileBoard:    {Solid: true},
	TileLamp:     {Solid: true, HP: 40},
	TileRampart:  {Solid: true, HP: 600},
	TileMill:     {Solid: true, HP: 90},

	TilePress:     {Solid: true, HP: 90},
	TileKeg:       {Solid: true, HP: 20},
	TileBookcase:  {Solid: true, HP: 50},
	TileSulfur:    {Solid: true, HP: 150},
	TileSaltpeter: {Solid: true, HP: 110},

	TileFactory:    {Solid: true, HP: 160},
	TileFactoryOn:  {Solid: true, HP: 160},
	TileRail:       {HP: 20},
	TileRailBridge: {HP: 20},
	TileGasLamp:    {Solid: true, HP: 60},
	TilePump:       {Solid: true, HP: 90},
	TileTelegraph:  {Solid: true, HP: 50},

	TileOilSeep:     {},
	TileDerrick:     {Solid: true, HP: 160},
	TileAsphalt:     {HP: 20},
	TileGenerator:   {Solid: true, HP: 90},
	TileGeneratorOn: {Solid: true, HP: 90},
	TileBulb:        {Solid: true, HP: 50},
	TileBulbOn:      {Solid: true, HP: 50},
	TileFridge:      {Solid: true, HP: 60},
	TileFridgeOn:    {Solid: true, HP: 60},
	TileRadio:       {Solid: true, HP: 40},
	TileRadioOn:     {Solid: true, HP: 40},

	TileSolar:       {Solid: true, HP: 60},
	TileComputer:    {Solid: true, HP: 50},
	TileComputerOn:  {Solid: true, HP: 50},
	TileAntenna:     {Solid: true, HP: 90},
	TileAntennaOn:   {Solid: true, HP: 90},
	TileMicrowave:   {Solid: true, HP: 50},
	TileMicrowaveOn: {Solid: true, HP: 50},
	TileRobotBase:   {Solid: true, HP: 90},
	TilePad:         {Solid: true, HP: 240},
	TilePadRocket:   {Solid: true, HP: 240},
	TileAndroidBase: {Solid: true, HP: 90},
	TileHub:         {Solid: true, HP: 90},
	TileHubOn:       {Solid: true, HP: 90},
	TileSentinel:    {Solid: true, HP: 90},
	TileSentinelOn:  {Solid: true, HP: 90},
	TileGrower:      {Solid: true, HP: 90},
	TileGrowerOn:    {Solid: true, HP: 90},
	TileKitchen:     {Solid: true, HP: 60},
	TileKitchenOn:   {Solid: true, HP: 60},

	TileMoonDust:       {},
	TileMoonDark:       {},
	TileMoonRock:       {Solid: true, HP: 130},
	TileMoonCrystal:    {Solid: true, HP: 260},
	TileMoonCliff:      {Solid: true},
	TileVoid:           {Solid: true},
	TileRuinFloor:      {},
	TileRuinWall:       {Solid: true},
	TileRuinPillar:     {Solid: true},
	TileRuinPillar + 1: {Solid: true},
	TileRuinPillar + 2: {Solid: true},
	TileRuinPillar + 3: {Solid: true},
	TileRuinPillar + 4: {Solid: true},
	TileRuinMural:      {Solid: true},
	TileRuinLights:     {Solid: true},
	TileRuinTablet:     {Solid: true},
	TileRuinAltar:      {Solid: true},
	TileRuinSeat:       {},
	TileGuardian:       {Solid: true},
	TileRuinDoor:       {Solid: true},
	TileRuinHeart:      {Solid: true},
	TileCapsule:        {Solid: true},
	TileShip:           {Solid: true},
	TilePadShip:        {Solid: true, HP: 240},
	TileModule:         {Solid: true, HP: 120},
	TileHealPod:        {Solid: true, HP: 90},
	TileHealPodOn:      {Solid: true, HP: 90},
	TilePortal:         {Solid: true},
	TileSecret:         {Solid: true},
	TileSpirit:         {Solid: true},
	TileAbyssFloor:     {},
	TileAbyssWall:      {Solid: true},
	TileAbyssPlant:     {Solid: true},
	TileHeartFloor:     {},
	TileHeartWall:      {Solid: true},
	TileMagma:          {Solid: true},
	TileGardenFloor:    {},
	TileStarTree:       {Solid: true},
	TileStarFlower:     {},
	TileRuinStone:      {Solid: true},
	TileNotices:        {Solid: true},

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
	TileMineDoor:   {Solid: true, HP: 240},
	TileForge:      {Solid: true},

	TileRoomWall:   {Solid: true},
	TileRoomFloor:  {},
	TileDoorway:    {},
	TileHomeDoor:   {Solid: true},
	TileCounter:    {Solid: true},
	TileShelf:      {Solid: true},
	TileTable:      {Solid: true},
	TileChair:      {Solid: true},
	TilePlant:      {Solid: true},
	TileCrate:      {Solid: true},
	TileBarrel:     {Solid: true},
	TilePatientBed: {Solid: true},
	TileBedFoot:    {Solid: true},
	TileWorkbench:  {Solid: true},
	TileLumber:     {Solid: true},
	TileAnvil:      {Solid: true},
	TileToolRack:   {Solid: true},
	TileDesk:       {Solid: true},
	TileBench:      {Solid: true},

	TilePebbles:   {},
	TileTwigs:     {},
	TileTallGrass: {},
	TileBush:      {Solid: true},
	TileBushBare:  {Solid: true},
	TileFlint:     {},
	TileClay:      {},
	TileHerb:      {},
	TileMushroom:  {},
	TileWildGrain: {},

	TileCampfire:    {Solid: true, HP: 20},
	TileCampfireOut: {Solid: true, HP: 20},
	TileBonfire:     {Solid: true},
	TileKiln:        {Solid: true, HP: 60},
	TileFurnace:     {Solid: true, HP: 90},
	TileScribeDesk:  {Solid: true, HP: 40},
	TileStall:       {Solid: true, HP: 40},
	TileBundle:      {},

	TileTinOre: {Solid: true, HP: 90},
	TileDeep:   {Solid: true},
	TileIce:    {},

	TileLily:   {},
	TileShrine: {Solid: true},
	TileRules:  {Solid: true},
	TileTorii:  {Solid: true},
}

func (t Tile) IsSolid() bool { return table[t].Solid }
func (t Tile) HP() int16     { return table[t].HP }

// IsOre reports whether the tile is an ore or a gem.
func (t Tile) IsOre() bool {
	return (t >= TileCoal && t <= TileDiamond) || t == TileTinOre || t == TileSulfur || t == TileSaltpeter
}

// IsBoulder reports whether the tile is a loose rock, with ore in it or not:
// whoever rides goes over it.
func (t Tile) IsBoulder() bool { return t == TileRock || t == TileMoonRock || t.IsOre() }

// BoulderTileIDs returns the list of tile IDs that riders go over.
func BoulderTileIDs() []uint16 {
	var out []uint16
	for t := range table {
		if Tile(t).IsBoulder() {
			out = append(out, uint16(t))
		}
	}
	return out
}

// IsRail reports whether a train can go over it.
func (t Tile) IsRail() bool { return t == TileRail || t == TileRailBridge }

// IsWater reports whether only boats go there.
func (t Tile) IsWater() bool { return t == TileWater || t == TileDeep }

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
