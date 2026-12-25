package game

import "github.com/wkoch/MythAndCraft/internal/tilemap"

// ItemID identifies a distinct item kind. uint16 matches the wire format.
// Numbers are saved and drawn by the client: only append.
type ItemID uint16

const (
	ItemNone    ItemID = 0
	ItemWood    ItemID = 1
	ItemStone   ItemID = 2
	ItemBrick   ItemID = 3
	ItemPlank   ItemID = 4
	ItemBandage ItemID = 6 // herb plaster
	ItemHide    ItemID = 7
	ItemBone    ItemID = 8

	ItemDoor  ItemID = 13
	ItemBed   ItemID = 14
	ItemChest ItemID = 15

	ItemWheatSeed ItemID = 16
	ItemWheat     ItemID = 17
	ItemChicken   ItemID = 18
	ItemCow       ItemID = 19
	ItemEgg       ItemID = 20
	ItemMilk      ItemID = 21
	ItemHorse     ItemID = 24

	ItemStonePickaxe ItemID = 27
	ItemStoneAxe     ItemID = 28
	ItemWateringCan  ItemID = 30
	ItemMeat         ItemID = 31 // raw
	ItemBread        ItemID = 32

	// Fishing (fish.go).
	ItemRod       ItemID = 33
	ItemLambari   ItemID = 34
	ItemTilapia   ItemID = 35
	ItemTraira    ItemID = 36
	ItemTrout     ItemID = 37
	ItemTucunare  ItemID = 38
	ItemPintado   ItemID = 39
	ItemEel       ItemID = 40
	ItemDourado   ItemID = 41
	ItemFriedFish ItemID = 42

	ItemCoal          ItemID = 43
	ItemCopperOre     ItemID = 44
	ItemIronOre       ItemID = 45
	ItemGoldOre       ItemID = 46
	ItemCopperBar     ItemID = 47
	ItemIronBar       ItemID = 48
	ItemAmethyst      ItemID = 50
	ItemCopperPickaxe ItemID = 52
	ItemCopperAxe     ItemID = 53
	ItemCopperSword   ItemID = 54
	ItemIronPickaxe   ItemID = 55
	ItemIronAxe       ItemID = 56
	ItemIronSword     ItemID = 57

	// Seeds and what they grow into (plants.go).
	ItemCarrotSeed     ItemID = 61
	ItemPotatoSeed     ItemID = 62
	ItemStrawberrySeed ItemID = 63
	ItemTomatoSeed     ItemID = 64
	ItemCornSeed       ItemID = 65
	ItemMelonSeed      ItemID = 66
	ItemPumpkinSeed    ItemID = 67
	ItemEggplantSeed   ItemID = 68
	ItemSunflowerSeed  ItemID = 69
	ItemKaleSeed       ItemID = 70
	ItemGarlicSeed     ItemID = 71
	ItemCarrot         ItemID = 72
	ItemPotato         ItemID = 73
	ItemStrawberry     ItemID = 74
	ItemTomato         ItemID = 75
	ItemCorn           ItemID = 76
	ItemMelon          ItemID = 77
	ItemPumpkin        ItemID = 78
	ItemEggplant       ItemID = 79
	ItemSunflower      ItemID = 80
	ItemKale           ItemID = 81
	ItemGarlic         ItemID = 82

	ItemSoup            ItemID = 83
	ItemJam             ItemID = 84
	ItemCornCake        ItemID = 86
	ItemPumpkinPie      ItemID = 87
	ItemStuffedEggplant ItemID = 88
	ItemStew            ItemID = 89

	// The ages.
	ItemTwig          ItemID = 93
	ItemFiber         ItemID = 94
	ItemFlint         ItemID = 95
	ItemBerries       ItemID = 96
	ItemRoast         ItemID = 97
	ItemTorch         ItemID = 98
	ItemSpear         ItemID = 99
	ItemRope          ItemID = 100
	ItemKnife         ItemID = 101
	ItemFurs          ItemID = 102 // warm clothes
	ItemClay          ItemID = 103
	ItemPot           ItemID = 104
	ItemBow           ItemID = 105
	ItemArrow         ItemID = 106
	ItemBasket        ItemID = 107
	ItemHerb          ItemID = 108
	ItemHoe           ItemID = 109
	ItemRaft          ItemID = 110
	ItemBoat          ItemID = 111
	ItemCampfire      ItemID = 112
	ItemTent          ItemID = 113
	ItemKiln          ItemID = 114
	ItemFurnace       ItemID = 115
	ItemStall         ItemID = 116
	ItemMushroom      ItemID = 117
	ItemTinOre        ItemID = 118
	ItemBronzeBar     ItemID = 119
	ItemBronzePickaxe ItemID = 120
	ItemBronzeAxe     ItemID = 121
	ItemBronzeSword   ItemID = 122
	ItemSheet         ItemID = 123
	ItemInk           ItemID = 124
	ItemScribeDesk    ItemID = 125
	ItemCloth         ItemID = 126
	ItemClothes       ItemID = 127
	ItemTea           ItemID = 128
	ItemMedicine      ItemID = 129
	ItemFeather       ItemID = 130
	ItemCart          ItemID = 131
	ItemFence         ItemID = 132
	ItemSkewer        ItemID = 133 // mushrooms on a stick

	// The kingdoms.
	ItemBlock        ItemID = 134
	ItemSteelBar     ItemID = 135
	ItemSteelPickaxe ItemID = 136
	ItemSteelAxe     ItemID = 137
	ItemSteelSword   ItemID = 138
	ItemArmor        ItemID = 139
	ItemMill         ItemID = 140
	ItemFlour        ItemID = 141
	ItemCoin         ItemID = 142 // weighs nothing
	ItemCheese       ItemID = 143
	ItemFeast        ItemID = 144
	ItemShip         ItemID = 145
	ItemSaddled      ItemID = 146 // a horse with saddle and shoes
	ItemCloak        ItemID = 147
	ItemLongbow      ItemID = 148
	ItemElixir       ItemID = 149
	ItemMoonBar      ItemID = 150
	ItemMoonSword    ItemID = 151
	ItemMoonPickaxe  ItemID = 152
	ItemMoonArmor    ItemID = 153
	ItemScale        ItemID = 154 // from a dragon
	ItemLamp         ItemID = 155
	ItemMeatPie      ItemID = 156

	// The age of print.
	ItemPress     ItemID = 157
	ItemSand      ItemID = 158
	ItemGlass     ItemID = 159
	ItemSulfur    ItemID = 160
	ItemSaltpeter ItemID = 161
	ItemPowder    ItemID = 162
	ItemMusket    ItemID = 163
	ItemCartridge ItemID = 164
	ItemKeg       ItemID = 165
	ItemFirework  ItemID = 166
	ItemSpyglass  ItemID = 167
	ItemMedKit    ItemID = 168
	ItemBookcase  ItemID = 169
	ItemCarriage  ItemID = 170
	ItemBalloon   ItemID = 171
	ItemPasta     ItemID = 172
	ItemCake      ItemID = 173 // shared with whoever is close
	ItemFiddle    ItemID = 174

	// The age of industry.
	ItemEngine     ItemID = 175
	ItemFactory    ItemID = 176
	ItemRail       ItemID = 177
	ItemLocomotive ItemID = 178
	ItemSteamer    ItemID = 179
	ItemRifle      ItemID = 180
	ItemCanned     ItemID = 181
	ItemVaccine    ItemID = 182
	ItemFertilizer ItemID = 183
	ItemBicycle    ItemID = 184
	ItemGasLamp    ItemID = 185
	ItemPump       ItemID = 186
	ItemTelegraph  ItemID = 187

	// The age of motors.
	ItemOil        ItemID = 188
	ItemDerrick    ItemID = 189
	ItemGasoline   ItemID = 190
	ItemMotor      ItemID = 191
	ItemCar        ItemID = 192
	ItemAsphalt    ItemID = 193
	ItemTractor    ItemID = 194
	ItemPlane      ItemID = 195
	ItemGenerator  ItemID = 196
	ItemBulb       ItemID = 197
	ItemFridge     ItemID = 198
	ItemIceCream   ItemID = 199
	ItemRadio      ItemID = 200
	ItemChainsaw   ItemID = 201
	ItemJackhammer ItemID = 202
	ItemMachineGun ItemID = 203
	ItemAntibiotic ItemID = 204

	ItemMine           ItemID = 205 // the entrance of one
	ItemDiamond        ItemID = 206
	ItemDiamondPickaxe ItemID = 207
	ItemWestPrimer     ItemID = 208 // teaches the tongue of the West (tongue.go)
	ItemEastPrimer     ItemID = 209

	// The age of information.
	ItemChip        ItemID = 210
	ItemBattery     ItemID = 211
	ItemSolar       ItemID = 212
	ItemComputer    ItemID = 213
	ItemAntenna     ItemID = 214
	ItemPhone       ItemID = 215
	ItemRobot       ItemID = 216
	ItemPad         ItemID = 217 // where rockets leave from
	ItemRocket      ItemID = 218
	ItemSatellite   ItemID = 219
	ItemElectricCar ItemID = 220
	ItemShockGun    ItemID = 221
	ItemMicrowave   ItemID = 222
	ItemPizza       ItemID = 223
	ItemPopcorn     ItemID = 224
	ItemPatch       ItemID = 225

	// The age of intelligence.
	ItemCore       ItemID = 226 // a machine that learns
	ItemAndroid    ItemID = 227
	ItemHub        ItemID = 228
	ItemSentinel   ItemID = 229
	ItemSmartRifle ItemID = 230
	ItemNanobots   ItemID = 231
	ItemAirTaxi    ItemID = 232
	ItemGrower     ItemID = 233
	ItemKitchen    ItemID = 234
	ItemMeal       ItemID = 235
	ItemSmoothie   ItemID = 236

	// The age of space.
	ItemSpaceship   ItemID = 237
	ItemSuit        ItemID = 238
	ItemAirTank     ItemID = 239
	ItemRover       ItemID = 240
	ItemPlasma      ItemID = 241
	ItemSpaceMeal   ItemID = 242
	ItemHealPod     ItemID = 243
	ItemModule      ItemID = 244
	ItemMoonRock    ItemID = 245
	ItemMoonCrystal ItemID = 246

	// What people carry things in, besides the basket (bag.go).
	ItemPouch         ItemID = 247
	ItemSmallPack     ItemID = 248
	ItemPack          ItemID = 249
	ItemBigPack       ItemID = 250
	ItemExpeditionBag ItemID = 251

	// Farm buildings, ready to be put up (farm.go).
	ItemCoop    ItemID = 252
	ItemStable  ItemID = 253
	ItemGranary ItemID = 254
	ItemLodging ItemID = 255

	// A book teaches one thing: its ID is this plus the KnowID.
	ItemBooks ItemID = 500
)

// consumables is the energy each food or medicine gives.
var consumables = map[ItemID]int16{
	ItemBerries: 4, ItemMushroom: 2, ItemSkewer: 14, ItemMeat: 5, ItemRoast: 30, ItemFriedFish: 35,
	ItemBandage: 20, ItemTea: 45, ItemMedicine: 100,
	ItemEgg: 10, ItemMilk: 20, ItemBread: 35,
	ItemCarrot: 8, ItemStrawberry: 8, ItemTomato: 8, ItemCorn: 10, ItemKale: 8, ItemMelon: 50,
	ItemSoup: 55, ItemJam: 30, ItemCornCake: 65, ItemPumpkinPie: 100, ItemStuffedEggplant: 60, ItemStew: 70,
	ItemCheese: 40, ItemMeatPie: 110, ItemFeast: 160, ItemElixir: 200,
	ItemPasta: 130, ItemCake: 110, ItemCanned: 120, ItemIceCream: 170, ItemPizza: 240, ItemPopcorn: 45,
	ItemMeal: 330, ItemSmoothie: 150, ItemSpaceMeal: 450,
}

// ItemCount is some of an item.
type ItemCount struct {
	Item  ItemID
	Count int
}

// Consumables returns every usable item and the energy it gives, by ID.
func Consumables() []ItemCount {
	var out []ItemCount
	for id := ItemID(0); id < ItemBooks; id++ {
		if n := consumables[id]; n > 0 {
			out = append(out, ItemCount{id, int(n)})
		}
	}
	return out
}

// dropTable maps broken tiles to the item they give.
var dropTable = map[tilemap.Tile]ItemID{
	tilemap.TileTree: ItemWood, tilemap.TileRock: ItemStone,
	tilemap.TilePlankWall: ItemPlank, tilemap.TileWall: ItemBrick,
	tilemap.TileDoorClosed: ItemDoor, tilemap.TileDoorOpen: ItemDoor,
	tilemap.TileBed: ItemBed, tilemap.TileChest: ItemChest, tilemap.TileFence: ItemFence,
	tilemap.TileCampfire: ItemStone, tilemap.TileCampfireOut: ItemStone,
	tilemap.TileKiln: ItemKiln, tilemap.TileFurnace: ItemFurnace,
	tilemap.TileScribeDesk: ItemScribeDesk, tilemap.TileStall: ItemStall,
	tilemap.TileRampart: ItemBlock, tilemap.TileMill: ItemMill, tilemap.TileLamp: ItemLamp,
	tilemap.TileCoal: ItemCoal, tilemap.TileCopperOre: ItemCopperOre, tilemap.TileIronOre: ItemIronOre,
	tilemap.TilePress: ItemPress, tilemap.TileKeg: ItemKeg, tilemap.TileBookcase: ItemBookcase,
	tilemap.TileSulfur: ItemSulfur, tilemap.TileSaltpeter: ItemSaltpeter,
	tilemap.TileFactory: ItemFactory, tilemap.TileFactoryOn: ItemFactory, tilemap.TileRail: ItemRail, tilemap.TileRailBridge: ItemRail,
	tilemap.TileGasLamp: ItemGasLamp, tilemap.TilePump: ItemPump, tilemap.TileTelegraph: ItemTelegraph,
	tilemap.TileDerrick: ItemDerrick, tilemap.TileAsphalt: ItemAsphalt, tilemap.TileGenerator: ItemGenerator, tilemap.TileGeneratorOn: ItemGenerator,
	tilemap.TileBulb: ItemBulb, tilemap.TileBulbOn: ItemBulb, tilemap.TileFridge: ItemFridge, tilemap.TileFridgeOn: ItemFridge,
	tilemap.TileRadio: ItemRadio, tilemap.TileRadioOn: ItemRadio,
	tilemap.TileSolar: ItemSolar, tilemap.TileComputer: ItemComputer, tilemap.TileComputerOn: ItemComputer, tilemap.TileAntenna: ItemAntenna, tilemap.TileAntennaOn: ItemAntenna,
	tilemap.TileMicrowave: ItemMicrowave, tilemap.TileMicrowaveOn: ItemMicrowave, tilemap.TileRobotBase: ItemRobot, tilemap.TilePad: ItemPad, tilemap.TilePadRocket: ItemPad,
	tilemap.TileAndroidBase: ItemAndroid, tilemap.TileHub: ItemHub, tilemap.TileHubOn: ItemHub, tilemap.TileSentinel: ItemSentinel, tilemap.TileSentinelOn: ItemSentinel,
	tilemap.TileGrower: ItemGrower, tilemap.TileGrowerOn: ItemGrower, tilemap.TileKitchen: ItemKitchen, tilemap.TileKitchenOn: ItemKitchen,
	tilemap.TileGoldOre: ItemGoldOre, tilemap.TileTinOre: ItemTinOre, tilemap.TileAmethyst: ItemAmethyst,
	tilemap.TileMineDoor: ItemMine, tilemap.TileDiamond: ItemDiamond,
	tilemap.TileMoonRock: ItemMoonRock, tilemap.TileMoonCrystal: ItemMoonCrystal, tilemap.TilePadShip: ItemPad,
	tilemap.TileModule: ItemModule, tilemap.TileHealPod: ItemHealPod, tilemap.TileHealPodOn: ItemHealPod,
}

// yieldOf is how many of them come out.
func yieldOf(t tilemap.Tile) int {
	switch {
	case t == tilemap.TileTree, t == tilemap.TileRock, t == tilemap.TileMoonRock:
		return 3
	case t.IsOre() && t != tilemap.TileDiamond:
		return 2
	}
	return 1
}

// placeTable is what each item becomes on the map.
var placeTable = map[ItemID]tilemap.Tile{
	ItemPlank: tilemap.TilePlankWall, ItemBrick: tilemap.TileWall, ItemFence: tilemap.TileFence,
	ItemDoor: tilemap.TileDoorClosed, ItemBed: tilemap.TileBed, ItemChest: tilemap.TileChest,
	ItemCampfire: tilemap.TileCampfire, ItemKiln: tilemap.TileKiln, ItemFurnace: tilemap.TileFurnace,
	ItemScribeDesk: tilemap.TileScribeDesk, ItemStall: tilemap.TileStall,
	ItemBlock: tilemap.TileRampart, ItemMill: tilemap.TileMill, ItemLamp: tilemap.TileLamp,
	ItemPress: tilemap.TilePress, ItemKeg: tilemap.TileKeg, ItemBookcase: tilemap.TileBookcase,
	ItemFactory: tilemap.TileFactory, ItemRail: tilemap.TileRail, ItemGasLamp: tilemap.TileGasLamp,
	ItemPump: tilemap.TilePump, ItemTelegraph: tilemap.TileTelegraph,
	ItemDerrick: tilemap.TileDerrick, ItemAsphalt: tilemap.TileAsphalt, ItemGenerator: tilemap.TileGenerator,
	ItemBulb: tilemap.TileBulb, ItemFridge: tilemap.TileFridge, ItemRadio: tilemap.TileRadio,
	ItemMine:  tilemap.TileMineDoor,
	ItemSolar: tilemap.TileSolar, ItemComputer: tilemap.TileComputer, ItemAntenna: tilemap.TileAntenna, ItemMicrowave: tilemap.TileMicrowave,
	ItemRobot: tilemap.TileRobotBase, ItemPad: tilemap.TilePad,
	ItemAndroid: tilemap.TileAndroidBase, ItemHub: tilemap.TileHub, ItemSentinel: tilemap.TileSentinel, ItemGrower: tilemap.TileGrower, ItemKitchen: tilemap.TileKitchen,
	ItemModule: tilemap.TileModule, ItemHealPod: tilemap.TileHealPod,
}

// PlaceableItem is an item and the tile it becomes.
type PlaceableItem struct {
	Item ItemID
	Tile tilemap.Tile
}

// Render-only tiles for things that aren't tiles: animals, the tent and what
// is spread on plants. They are never on the map.
const (
	GhostChickenTile tilemap.Tile = 90
	GhostCowTile     tilemap.Tile = 91
	GhostTentTile    tilemap.Tile = 93
	GhostFeedTile    tilemap.Tile = 196
)

// PlaceableItems returns what can be put on the map, by item.
func PlaceableItems() []PlaceableItem {
	out := []PlaceableItem{{ItemChicken, GhostChickenTile}, {ItemCow, GhostCowTile}, {ItemTent, GhostTentTile}, {ItemFertilizer, GhostFeedTile}}
	for _, b := range barnSpecs[1:] {
		out = append(out, PlaceableItem{b.Item, b.Ghost})
	}
	for id := ItemID(0); id < ItemBooks; id++ {
		if t, ok := placeTable[id]; ok {
			out = append(out, PlaceableItem{id, t})
		}
	}
	for k, t := range cropTypes { // only on tilled soil
		out = append(out, PlaceableItem{t.Seed, tilemap.CropTile(uint8(k), 0, false)})
	}
	return out
}

// Station is what a recipe needs close by. Stable on the wire.
type Station uint8

const (
	ByHand Station = iota
	AtFire
	AtKiln
	AtFurnace
	AtDesk
	AtMill
	AtPress
	AtFridge // a running one
	AtMicrowave
	AtKitchen // it also does what a fire, a fridge and a microwave do
)

var stationTiles = map[Station][]tilemap.Tile{
	AtFire:    {tilemap.TileCampfire, tilemap.TileBonfire, tilemap.TileKitchenOn},
	AtKiln:    {tilemap.TileKiln},
	AtFurnace: {tilemap.TileFurnace},
	AtDesk:    {tilemap.TileScribeDesk},
	AtMill:    {tilemap.TileMill},
	AtPress:   {tilemap.TilePress},
	AtFridge:  {tilemap.TileFridgeOn, tilemap.TileKitchenOn},

	AtMicrowave: {tilemap.TileMicrowaveOn, tilemap.TileKitchenOn},
	AtKitchen:   {tilemap.TileKitchenOn},
}

var stationNames = [...]string{"", "de uma fogueira acesa", "de um forno de barro", "de uma fornalha", "de uma mesa de escrita", "de um moinho", "de uma prensa", "de uma geladeira ligada na energia", "de um micro-ondas ligado na energia", "de uma cozinha robótica ligada na energia"}

// Recipe turns items into others, for whoever knows how.
type Recipe struct {
	ID   uint8 // stable on the wire
	Know KnowID
	At   Station
	Out  ItemCount
	In   []ItemCount
}

func mk(id uint8, k KnowID, at Station, out ItemID, n int, in ...ItemCount) Recipe {
	return Recipe{id, k, at, ItemCount{out, n}, in}
}

// recipes is in the order the client shows.
var recipes = []Recipe{
	mk(1, KnowKnapping, ByHand, ItemKnife, 1, ItemCount{ItemFlint, 1}, ItemCount{ItemStone, 1}),
	mk(2, KnowRope, ByHand, ItemRope, 1, ItemCount{ItemFiber, 3}),
	mk(3, KnowFire, ByHand, ItemCampfire, 1, ItemCount{ItemTwig, 6}, ItemCount{ItemStone, 4}),
	mk(4, KnowAxe, ByHand, ItemStoneAxe, 1, ItemCount{ItemTwig, 2}, ItemCount{ItemStone, 2}, ItemCount{ItemRope, 1}),
	mk(5, KnowSpear, ByHand, ItemSpear, 1, ItemCount{ItemTwig, 3}, ItemCount{ItemFlint, 1}, ItemCount{ItemRope, 1}),
	mk(6, KnowCooking, AtFire, ItemRoast, 1, ItemCount{ItemMeat, 1}),
	mk(7, KnowCooking, AtFire, ItemSkewer, 1, ItemCount{ItemMushroom, 2}, ItemCount{ItemTwig, 1}),
	mk(8, KnowCooking, AtFire, ItemFriedFish, 1, ItemCount{ItemLambari, 2}),
	mk(9, KnowCooking, AtFire, ItemFriedFish, 1, ItemCount{ItemTilapia, 1}),
	mk(10, KnowCooking, AtFire, ItemFriedFish, 1, ItemCount{ItemTrout, 1}),
	mk(11, KnowCooking, AtFire, ItemFriedFish, 2, ItemCount{ItemTraira, 1}),
	mk(12, KnowPickaxe, ByHand, ItemStonePickaxe, 1, ItemCount{ItemTwig, 2}, ItemCount{ItemStone, 3}, ItemCount{ItemRope, 1}),
	mk(13, KnowLeather, ByHand, ItemFurs, 1, ItemCount{ItemHide, 4}, ItemCount{ItemRope, 2}),
	mk(14, KnowLeather, ByHand, ItemBed, 1, ItemCount{ItemHide, 3}, ItemCount{ItemTwig, 6}),
	mk(15, KnowBasket, ByHand, ItemBasket, 1, ItemCount{ItemFiber, 10}, ItemCount{ItemRope, 2}),
	mk(205, KnowLeather, ByHand, ItemPouch, 1, ItemCount{ItemHide, 4}, ItemCount{ItemRope, 3}),
	mk(16, KnowHerbs, ByHand, ItemBandage, 1, ItemCount{ItemHerb, 2}, ItemCount{ItemFiber, 1}),
	mk(17, KnowTorch, ByHand, ItemTorch, 2, ItemCount{ItemTwig, 2}, ItemCount{ItemFiber, 3}),
	mk(18, KnowTent, ByHand, ItemTent, 1, ItemCount{ItemWood, 6}, ItemCount{ItemTwig, 6}, ItemCount{ItemRope, 4}),
	mk(19, KnowBow, ByHand, ItemBow, 1, ItemCount{ItemTwig, 4}, ItemCount{ItemRope, 2}),
	mk(20, KnowBow, ByHand, ItemArrow, 6, ItemCount{ItemTwig, 2}, ItemCount{ItemFlint, 1}, ItemCount{ItemFeather, 1}),

	mk(30, KnowFarming, ByHand, ItemHoe, 1, ItemCount{ItemWood, 2}, ItemCount{ItemStone, 2}, ItemCount{ItemRope, 1}),
	mk(31, KnowPottery, ByHand, ItemKiln, 1, ItemCount{ItemClay, 8}, ItemCount{ItemStone, 6}),
	mk(32, KnowPottery, AtKiln, ItemPot, 1, ItemCount{ItemClay, 3}, ItemCount{ItemTwig, 1}),
	mk(33, KnowPottery, AtKiln, ItemWateringCan, 1, ItemCount{ItemClay, 4}, ItemCount{ItemTwig, 1}),
	mk(34, KnowFishing, ByHand, ItemRod, 1, ItemCount{ItemTwig, 3}, ItemCount{ItemRope, 2}, ItemCount{ItemBone, 1}),
	mk(35, KnowCarpentry, ByHand, ItemPlank, 1, ItemCount{ItemWood, 2}),
	mk(36, KnowCarpentry, ByHand, ItemDoor, 1, ItemCount{ItemPlank, 4}),
	mk(37, KnowCarpentry, ByHand, ItemChest, 1, ItemCount{ItemPlank, 8}),
	mk(38, KnowCarpentry, ByHand, ItemFence, 4, ItemCount{ItemWood, 2}),
	mk(39, KnowBaking, AtFire, ItemBread, 1, ItemCount{ItemWheat, 3}),
	mk(40, KnowBaking, AtFire, ItemSoup, 1, ItemCount{ItemCarrot, 1}, ItemCount{ItemPotato, 1}, ItemCount{ItemKale, 1}),
	mk(41, KnowBaking, AtFire, ItemStew, 1, ItemCount{ItemPotato, 2}, ItemCount{ItemMeat, 1}),
	mk(42, KnowBaking, AtFire, ItemJam, 1, ItemCount{ItemBerries, 8}),
	mk(43, KnowBaking, AtFire, ItemCornCake, 1, ItemCount{ItemCorn, 2}, ItemCount{ItemEgg, 1}, ItemCount{ItemMilk, 1}),
	mk(44, KnowBaking, AtFire, ItemPumpkinPie, 1, ItemCount{ItemPumpkin, 1}, ItemCount{ItemWheat, 2}, ItemCount{ItemEgg, 1}),
	mk(45, KnowBaking, AtFire, ItemStuffedEggplant, 1, ItemCount{ItemEggplant, 1}, ItemCount{ItemTomato, 1}, ItemCount{ItemMeat, 1}),
	mk(46, KnowWeaving, ByHand, ItemCloth, 1, ItemCount{ItemFiber, 8}),
	mk(47, KnowWeaving, ByHand, ItemClothes, 1, ItemCount{ItemCloth, 4}),
	mk(206, KnowWeaving, ByHand, ItemSmallPack, 1, ItemCount{ItemCloth, 4}, ItemCount{ItemHide, 2}, ItemCount{ItemRope, 3}),
	mk(48, KnowRemedies, AtFire, ItemTea, 1, ItemCount{ItemHerb, 3}, ItemCount{ItemPot, 1}),
	mk(210, KnowRanch, ByHand, ItemCoop, 1, ItemCount{ItemPlank, 12}, ItemCount{ItemWood, 8}, ItemCount{ItemFiber, 16}),
	mk(211, KnowRanch, ByHand, ItemStable, 1, ItemCount{ItemPlank, 24}, ItemCount{ItemStone, 12}, ItemCount{ItemFiber, 24}),
	mk(212, KnowRanch, ByHand, ItemGranary, 1, ItemCount{ItemPlank, 24}, ItemCount{ItemStone, 20}, ItemCount{ItemRope, 4}),
	mk(49, KnowTrade, ByHand, ItemStall, 1, ItemCount{ItemPlank, 8}, ItemCount{ItemRope, 2}),
	mk(50, KnowRaft, ByHand, ItemRaft, 1, ItemCount{ItemWood, 12}, ItemCount{ItemRope, 6}),
	mk(51, KnowHouse, AtKiln, ItemBrick, 1, ItemCount{ItemClay, 3}),

	mk(60, KnowCopper, ByHand, ItemFurnace, 1, ItemCount{ItemStone, 12}, ItemCount{ItemClay, 8}),
	mk(61, KnowCopper, AtFurnace, ItemCopperBar, 1, ItemCount{ItemCopperOre, 3}, ItemCount{ItemCoal, 1}),
	mk(62, KnowCopper, AtFurnace, ItemCopperPickaxe, 1, ItemCount{ItemCopperBar, 3}, ItemCount{ItemWood, 1}),
	mk(63, KnowCopper, AtFurnace, ItemCopperAxe, 1, ItemCount{ItemCopperBar, 3}, ItemCount{ItemWood, 1}),
	mk(64, KnowCopper, AtFurnace, ItemCopperSword, 1, ItemCount{ItemCopperBar, 2}, ItemCount{ItemHide, 1}),
	mk(65, KnowBronze, AtFurnace, ItemBronzeBar, 2, ItemCount{ItemCopperBar, 2}, ItemCount{ItemTinOre, 1}, ItemCount{ItemCoal, 1}),
	mk(66, KnowBronze, AtFurnace, ItemBronzePickaxe, 1, ItemCount{ItemBronzeBar, 3}, ItemCount{ItemWood, 1}),
	mk(67, KnowBronze, AtFurnace, ItemBronzeAxe, 1, ItemCount{ItemBronzeBar, 3}, ItemCount{ItemWood, 1}),
	mk(68, KnowBronze, AtFurnace, ItemBronzeSword, 1, ItemCount{ItemBronzeBar, 2}, ItemCount{ItemHide, 1}),
	mk(207, KnowBronze, ByHand, ItemPack, 1, ItemCount{ItemSmallPack, 1}, ItemCount{ItemCloth, 6}, ItemCount{ItemHide, 4}, ItemCount{ItemBronzeBar, 2}),
	mk(69, KnowIron, AtFurnace, ItemIronBar, 1, ItemCount{ItemIronOre, 3}, ItemCount{ItemCoal, 2}),
	mk(70, KnowIron, AtFurnace, ItemIronPickaxe, 1, ItemCount{ItemIronBar, 3}, ItemCount{ItemWood, 1}),
	mk(71, KnowIron, AtFurnace, ItemIronAxe, 1, ItemCount{ItemIronBar, 3}, ItemCount{ItemWood, 1}),
	mk(72, KnowIron, AtFurnace, ItemIronSword, 1, ItemCount{ItemIronBar, 2}, ItemCount{ItemHide, 1}),
	mk(73, KnowWriting, ByHand, ItemSheet, 2, ItemCount{ItemFiber, 6}),
	mk(74, KnowWriting, ByHand, ItemInk, 1, ItemCount{ItemCoal, 1}, ItemCount{ItemBerries, 2}, ItemCount{ItemPot, 1}),
	mk(75, KnowWriting, ByHand, ItemScribeDesk, 1, ItemCount{ItemPlank, 6}),
	mk(76, KnowCart, ByHand, ItemCart, 1, ItemCount{ItemPlank, 12}, ItemCount{ItemCopperBar, 4}, ItemCount{ItemRope, 4}),
	mk(77, KnowSailing, ByHand, ItemBoat, 1, ItemCount{ItemPlank, 20}, ItemCount{ItemCloth, 8}, ItemCount{ItemBronzeBar, 2}, ItemCount{ItemRope, 8}),
	mk(78, KnowMedicine, AtFire, ItemMedicine, 1, ItemCount{ItemHerb, 4}, ItemCount{ItemMushroom, 2}, ItemCount{ItemPot, 1}),

	mk(80, KnowMasonry, ByHand, ItemBlock, 2, ItemCount{ItemStone, 3}),
	mk(81, KnowMasonry, ByHand, ItemLamp, 1, ItemCount{ItemBlock, 2}, ItemCount{ItemTorch, 1}, ItemCount{ItemCopperBar, 1}),
	mk(82, KnowMill, ByHand, ItemMill, 1, ItemCount{ItemPlank, 16}, ItemCount{ItemStone, 20}, ItemCount{ItemCloth, 4}, ItemCount{ItemRope, 4}),
	mk(83, KnowMill, AtMill, ItemFlour, 4, ItemCount{ItemWheat, 4}),
	mk(84, KnowMill, AtFire, ItemBread, 1, ItemCount{ItemFlour, 1}),
	mk(85, KnowMill, AtFire, ItemMeatPie, 1, ItemCount{ItemFlour, 2}, ItemCount{ItemMeat, 1}, ItemCount{ItemEgg, 1}),
	mk(86, KnowPreserves, ByHand, ItemCheese, 2, ItemCount{ItemMilk, 3}),
	mk(87, KnowPreserves, AtFire, ItemFeast, 1, ItemCount{ItemRoast, 2}, ItemCount{ItemBread, 1}, ItemCount{ItemCheese, 1}),
	mk(213, KnowHiring, ByHand, ItemLodging, 1, ItemCount{ItemPlank, 30}, ItemCount{ItemBrick, 12}, ItemCount{ItemCloth, 4}, ItemCount{ItemRope, 4}),
	mk(88, KnowCoin, AtFurnace, ItemCoin, 12, ItemCount{ItemGoldOre, 2}, ItemCount{ItemCoal, 1}),
	mk(89, KnowSaddle, ByHand, ItemSaddled, 1, ItemCount{ItemHorse, 1}, ItemCount{ItemHide, 4}, ItemCount{ItemIronBar, 3}),
	mk(208, KnowSaddle, ByHand, ItemBigPack, 1, ItemCount{ItemPack, 1}, ItemCount{ItemCloth, 8}, ItemCount{ItemHide, 8}, ItemCount{ItemIronBar, 3}),
	mk(90, KnowStealth, ByHand, ItemCloak, 1, ItemCount{ItemCloth, 5}, ItemCount{ItemHide, 2}, ItemCount{ItemInk, 1}),
	mk(91, KnowArmor, AtFurnace, ItemArmor, 1, ItemCount{ItemIronBar, 6}, ItemCount{ItemHide, 4}, ItemCount{ItemCloth, 2}),
	mk(92, KnowSteel, AtFurnace, ItemSteelBar, 1, ItemCount{ItemIronBar, 2}, ItemCount{ItemCoal, 3}),
	mk(93, KnowSteel, AtFurnace, ItemSteelPickaxe, 1, ItemCount{ItemSteelBar, 3}, ItemCount{ItemWood, 1}),
	mk(94, KnowSteel, AtFurnace, ItemSteelAxe, 1, ItemCount{ItemSteelBar, 3}, ItemCount{ItemWood, 1}),
	mk(95, KnowSteel, AtFurnace, ItemSteelSword, 1, ItemCount{ItemSteelBar, 2}, ItemCount{ItemHide, 1}),
	mk(96, KnowShip, ByHand, ItemShip, 1, ItemCount{ItemPlank, 40}, ItemCount{ItemCloth, 16}, ItemCount{ItemIronBar, 6}, ItemCount{ItemRope, 12}),
	mk(97, KnowLongbow, ByHand, ItemLongbow, 1, ItemCount{ItemWood, 4}, ItemCount{ItemRope, 3}, ItemCount{ItemBone, 2}),
	mk(98, KnowElixir, AtFire, ItemElixir, 1, ItemCount{ItemMedicine, 1}, ItemCount{ItemHerb, 4}, ItemCount{ItemAmethyst, 1}),
	mk(99, KnowDeepForge, AtFurnace, ItemMoonBar, 1, ItemCount{ItemSteelBar, 2}, ItemCount{ItemAmethyst, 1}, ItemCount{ItemCoal, 2}),
	mk(100, KnowDeepForge, AtFurnace, ItemMoonSword, 1, ItemCount{ItemMoonBar, 3}, ItemCount{ItemHide, 1}),
	mk(101, KnowDeepForge, AtFurnace, ItemMoonPickaxe, 1, ItemCount{ItemMoonBar, 3}, ItemCount{ItemWood, 1}),
	mk(102, KnowDeepForge, AtFurnace, ItemMoonArmor, 1, ItemCount{ItemMoonBar, 4}, ItemCount{ItemScale, 4}, ItemCount{ItemCloth, 2}),

	mk(110, KnowPress, ByHand, ItemPress, 1, ItemCount{ItemPlank, 20}, ItemCount{ItemIronBar, 6}, ItemCount{ItemRope, 4}),
	mk(111, KnowGlass, AtMill, ItemSand, 3, ItemCount{ItemStone, 2}),
	mk(112, KnowGlass, AtFurnace, ItemGlass, 1, ItemCount{ItemSand, 2}, ItemCount{ItemCoal, 1}),
	mk(113, KnowGunpowder, ByHand, ItemPowder, 4, ItemCount{ItemSaltpeter, 1}, ItemCount{ItemSulfur, 1}, ItemCount{ItemCoal, 2}),
	mk(114, KnowMusket, AtFurnace, ItemMusket, 1, ItemCount{ItemSteelBar, 4}, ItemCount{ItemPlank, 2}, ItemCount{ItemFlint, 1}),
	mk(115, KnowMusket, ByHand, ItemCartridge, 6, ItemCount{ItemPowder, 2}, ItemCount{ItemIronBar, 1}, ItemCount{ItemSheet, 1}),
	mk(116, KnowFireworks, ByHand, ItemKeg, 1, ItemCount{ItemPlank, 3}, ItemCount{ItemPowder, 8}, ItemCount{ItemRope, 1}),
	mk(117, KnowFireworks, ByHand, ItemFirework, 3, ItemCount{ItemPowder, 2}, ItemCount{ItemSheet, 2}, ItemCount{ItemTwig, 3}),
	mk(118, KnowLenses, ByHand, ItemSpyglass, 1, ItemCount{ItemGlass, 3}, ItemCount{ItemBronzeBar, 2}, ItemCount{ItemHide, 1}),
	mk(119, KnowSurgery, ByHand, ItemMedKit, 2, ItemCount{ItemSteelBar, 1}, ItemCount{ItemMedicine, 2}, ItemCount{ItemCloth, 2}, ItemCount{ItemGlass, 1}),
	mk(120, KnowLibrary, ByHand, ItemBookcase, 1, ItemCount{ItemPlank, 14}, ItemCount{ItemGlass, 2}),
	mk(121, KnowCarriage, ByHand, ItemCarriage, 1, ItemCount{ItemCart, 1}, ItemCount{ItemSaddled, 1}, ItemCount{ItemPlank, 24}, ItemCount{ItemSteelBar, 4}, ItemCount{ItemHide, 6}),
	mk(122, KnowBalloon, ByHand, ItemBalloon, 1, ItemCount{ItemCloth, 30}, ItemCount{ItemRope, 16}, ItemCount{ItemBasket, 1}, ItemCount{ItemCopperBar, 2}),
	mk(123, KnowPastry, AtFire, ItemPasta, 2, ItemCount{ItemFlour, 3}, ItemCount{ItemEgg, 1}, ItemCount{ItemTomato, 1}, ItemCount{ItemCheese, 1}),
	mk(124, KnowPastry, AtFire, ItemCake, 1, ItemCount{ItemFlour, 3}, ItemCount{ItemEgg, 2}, ItemCount{ItemMilk, 1}, ItemCount{ItemBerries, 6}),
	mk(125, KnowMusic, ByHand, ItemFiddle, 1, ItemCount{ItemPlank, 3}, ItemCount{ItemRope, 2}, ItemCount{ItemHide, 1}),

	mk(130, KnowSteam, AtFurnace, ItemEngine, 1, ItemCount{ItemSteelBar, 4}, ItemCount{ItemCopperBar, 4}, ItemCount{ItemGlass, 1}),
	mk(131, KnowFoundry, AtFurnace, ItemSteelBar, 4, ItemCount{ItemIronOre, 12}, ItemCount{ItemCoal, 8}),
	mk(209, KnowFoundry, ByHand, ItemExpeditionBag, 1, ItemCount{ItemBigPack, 1}, ItemCount{ItemCloth, 12}, ItemCount{ItemHide, 8}, ItemCount{ItemSteelBar, 4}),
	mk(132, KnowFactory, ByHand, ItemFactory, 1, ItemCount{ItemEngine, 2}, ItemCount{ItemBrick, 30}, ItemCount{ItemSteelBar, 6}, ItemCount{ItemPlank, 10}),
	mk(133, KnowRailway, AtFurnace, ItemRail, 8, ItemCount{ItemSteelBar, 1}, ItemCount{ItemWood, 2}),
	mk(134, KnowRailway, ByHand, ItemLocomotive, 1, ItemCount{ItemEngine, 2}, ItemCount{ItemSteelBar, 12}, ItemCount{ItemPlank, 16}, ItemCount{ItemGlass, 4}),
	mk(135, KnowSteamer, ByHand, ItemSteamer, 1, ItemCount{ItemShip, 1}, ItemCount{ItemEngine, 2}, ItemCount{ItemSteelBar, 10}),
	mk(136, KnowRifle, AtFurnace, ItemRifle, 1, ItemCount{ItemMusket, 1}, ItemCount{ItemSteelBar, 4}, ItemCount{ItemCopperBar, 2}),
	mk(137, KnowCanning, AtFire, ItemCanned, 3, ItemCount{ItemStew, 2}, ItemCount{ItemTinOre, 2}),
	mk(138, KnowCanning, AtFire, ItemCanned, 1, ItemCount{ItemFriedFish, 2}, ItemCount{ItemTinOre, 1}),
	mk(139, KnowVaccine, ByHand, ItemVaccine, 4, ItemCount{ItemMedKit, 1}, ItemCount{ItemMilk, 2}, ItemCount{ItemGlass, 1}),
	mk(140, KnowFertilizer, ByHand, ItemFertilizer, 6, ItemCount{ItemBone, 2}, ItemCount{ItemSaltpeter, 1}),
	mk(141, KnowBicycle, AtFurnace, ItemBicycle, 1, ItemCount{ItemSteelBar, 5}, ItemCount{ItemHide, 3}, ItemCount{ItemRope, 1}),
	mk(142, KnowGaslight, ByHand, ItemGasLamp, 2, ItemCount{ItemSteelBar, 1}, ItemCount{ItemCopperBar, 1}, ItemCount{ItemGlass, 2}, ItemCount{ItemCoal, 6}),
	mk(143, KnowTelegraph, ByHand, ItemTelegraph, 1, ItemCount{ItemCopperBar, 10}, ItemCount{ItemPlank, 6}, ItemCount{ItemIronBar, 2}),
	mk(144, KnowIrrigation, ByHand, ItemPump, 1, ItemCount{ItemEngine, 1}, ItemCount{ItemCopperBar, 6}, ItemCount{ItemBlock, 6}),

	mk(150, KnowOil, ByHand, ItemDerrick, 1, ItemCount{ItemEngine, 1}, ItemCount{ItemSteelBar, 8}, ItemCount{ItemPlank, 12}, ItemCount{ItemRope, 4}),
	mk(151, KnowRefining, AtFurnace, ItemGasoline, 3, ItemCount{ItemOil, 2}, ItemCount{ItemCoal, 1}),
	mk(152, KnowCombustion, AtFurnace, ItemMotor, 1, ItemCount{ItemSteelBar, 5}, ItemCount{ItemCopperBar, 3}, ItemCount{ItemOil, 1}),
	mk(153, KnowCar, ByHand, ItemCar, 1, ItemCount{ItemMotor, 1}, ItemCount{ItemSteelBar, 14}, ItemCount{ItemGlass, 4}, ItemCount{ItemHide, 6}, ItemCount{ItemOil, 4}),
	mk(154, KnowAsphalt, AtFurnace, ItemAsphalt, 10, ItemCount{ItemOil, 1}, ItemCount{ItemStone, 5}),
	mk(155, KnowTractor, ByHand, ItemTractor, 1, ItemCount{ItemMotor, 1}, ItemCount{ItemSteelBar, 12}, ItemCount{ItemIronBar, 6}, ItemCount{ItemOil, 4}),
	mk(156, KnowPlane, ByHand, ItemPlane, 1, ItemCount{ItemMotor, 2}, ItemCount{ItemSteelBar, 10}, ItemCount{ItemPlank, 24}, ItemCount{ItemCloth, 16}, ItemCount{ItemGlass, 3}),
	mk(157, KnowElectricity, ByHand, ItemGenerator, 1, ItemCount{ItemMotor, 1}, ItemCount{ItemCopperBar, 12}, ItemCount{ItemSteelBar, 4}),
	mk(158, KnowElectricity, ByHand, ItemBulb, 2, ItemCount{ItemGlass, 2}, ItemCount{ItemCopperBar, 2}, ItemCount{ItemSteelBar, 1}),
	mk(159, KnowFridge, ByHand, ItemFridge, 1, ItemCount{ItemSteelBar, 8}, ItemCount{ItemCopperBar, 6}, ItemCount{ItemGlass, 1}),
	mk(160, KnowFridge, AtFridge, ItemIceCream, 2, ItemCount{ItemMilk, 2}, ItemCount{ItemBerries, 6}, ItemCount{ItemEgg, 1}),
	mk(161, KnowRadio, ByHand, ItemRadio, 1, ItemCount{ItemCopperBar, 6}, ItemCount{ItemGlass, 3}, ItemCount{ItemPlank, 4}),
	mk(162, KnowPowerTools, ByHand, ItemChainsaw, 1, ItemCount{ItemMotor, 1}, ItemCount{ItemSteelBar, 5}),
	mk(163, KnowPowerTools, ByHand, ItemJackhammer, 1, ItemCount{ItemMotor, 1}, ItemCount{ItemSteelBar, 8}),
	mk(164, KnowMachineGun, AtFurnace, ItemMachineGun, 1, ItemCount{ItemRifle, 1}, ItemCount{ItemSteelBar, 8}, ItemCount{ItemOil, 1}),
	mk(165, KnowAntibiotic, ByHand, ItemAntibiotic, 2, ItemCount{ItemMushroom, 8}, ItemCount{ItemMedicine, 1}, ItemCount{ItemGlass, 1}),
	mk(170, KnowChip, AtFurnace, ItemChip, 2, ItemCount{ItemSand, 4}, ItemCount{ItemCopperBar, 1}, ItemCount{ItemGoldOre, 1}, ItemCount{ItemCoal, 1}),
	mk(171, KnowSolar, ByHand, ItemBattery, 4, ItemCount{ItemCopperBar, 2}, ItemCount{ItemTinOre, 2}, ItemCount{ItemSulfur, 1}),
	mk(172, KnowSolar, ByHand, ItemSolar, 1, ItemCount{ItemGlass, 8}, ItemCount{ItemCopperBar, 4}, ItemCount{ItemSteelBar, 2}, ItemCount{ItemChip, 2}, ItemCount{ItemBattery, 2}),
	mk(173, KnowComputer, ByHand, ItemComputer, 1, ItemCount{ItemChip, 8}, ItemCount{ItemGlass, 4}, ItemCount{ItemSteelBar, 4}, ItemCount{ItemCopperBar, 4}),
	mk(174, KnowInternet, ByHand, ItemAntenna, 1, ItemCount{ItemSteelBar, 10}, ItemCount{ItemCopperBar, 10}, ItemCount{ItemChip, 4}),
	mk(175, KnowPhone, ByHand, ItemPhone, 1, ItemCount{ItemChip, 4}, ItemCount{ItemBattery, 2}, ItemCount{ItemGlass, 1}),
	mk(176, KnowRobot, ByHand, ItemRobot, 1, ItemCount{ItemSteelBar, 8}, ItemCount{ItemCopperBar, 8}, ItemCount{ItemChip, 8}, ItemCount{ItemBattery, 4}),
	mk(177, KnowRocket, ByHand, ItemPad, 1, ItemCount{ItemBlock, 30}, ItemCount{ItemSteelBar, 12}, ItemCount{ItemAsphalt, 10}),
	mk(178, KnowRocket, ByHand, ItemRocket, 1, ItemCount{ItemSteelBar, 20}, ItemCount{ItemCopperBar, 8}, ItemCount{ItemChip, 6}, ItemCount{ItemPowder, 10}),
	mk(179, KnowSatellite, ByHand, ItemSatellite, 1, ItemCount{ItemChip, 12}, ItemCount{ItemBattery, 6}, ItemCount{ItemSolar, 2}, ItemCount{ItemGoldOre, 4}),
	mk(180, KnowElectricCar, ByHand, ItemElectricCar, 1, ItemCount{ItemBattery, 12}, ItemCount{ItemSteelBar, 12}, ItemCount{ItemChip, 4}, ItemCount{ItemGlass, 4}, ItemCount{ItemCopperBar, 6}),
	mk(181, KnowShock, AtFurnace, ItemShockGun, 1, ItemCount{ItemSteelBar, 4}, ItemCount{ItemCopperBar, 4}, ItemCount{ItemChip, 2}, ItemCount{ItemBattery, 4}),
	mk(182, KnowMicrowave, ByHand, ItemMicrowave, 1, ItemCount{ItemSteelBar, 6}, ItemCount{ItemCopperBar, 4}, ItemCount{ItemChip, 2}, ItemCount{ItemGlass, 1}),
	mk(183, KnowMicrowave, AtMicrowave, ItemPizza, 1, ItemCount{ItemFlour, 3}, ItemCount{ItemTomato, 2}, ItemCount{ItemCheese, 1}),
	mk(184, KnowMicrowave, AtMicrowave, ItemPopcorn, 3, ItemCount{ItemCorn, 2}),
	mk(185, KnowPatch, ByHand, ItemPatch, 2, ItemCount{ItemAntibiotic, 1}, ItemCount{ItemChip, 1}, ItemCount{ItemCloth, 1}),

	mk(186, KnowAI, AtFurnace, ItemCore, 1, ItemCount{ItemChip, 6}, ItemCount{ItemGoldOre, 2}, ItemCount{ItemGlass, 2}, ItemCount{ItemAmethyst, 1}),
	mk(187, KnowAndroid, ByHand, ItemAndroid, 1, ItemCount{ItemCore, 2}, ItemCount{ItemRobot, 1}, ItemCount{ItemSteelBar, 8}, ItemCount{ItemBattery, 8}, ItemCount{ItemCloth, 4}),
	mk(188, KnowAutomation, ByHand, ItemHub, 1, ItemCount{ItemCore, 2}, ItemCount{ItemComputer, 1}, ItemCount{ItemSteelBar, 8}, ItemCount{ItemMotor, 1}),
	mk(189, KnowSentinel, ByHand, ItemSentinel, 1, ItemCount{ItemCore, 1}, ItemCount{ItemShockGun, 1}, ItemCount{ItemSteelBar, 6}, ItemCount{ItemBlock, 8}),
	mk(190, KnowSmartRifle, AtFurnace, ItemSmartRifle, 1, ItemCount{ItemCore, 1}, ItemCount{ItemRifle, 1}, ItemCount{ItemSteelBar, 4}, ItemCount{ItemBattery, 4}),
	mk(191, KnowNanobots, ByHand, ItemNanobots, 1, ItemCount{ItemCore, 1}, ItemCount{ItemPatch, 2}, ItemCount{ItemHerb, 4}),
	mk(192, KnowAirTaxi, ByHand, ItemAirTaxi, 1, ItemCount{ItemCore, 3}, ItemCount{ItemMotor, 2}, ItemCount{ItemBattery, 20}, ItemCount{ItemSteelBar, 14}, ItemCount{ItemGlass, 8}),
	mk(193, KnowGrower, ByHand, ItemGrower, 1, ItemCount{ItemCore, 1}, ItemCount{ItemGlass, 10}, ItemCount{ItemSteelBar, 6}, ItemCount{ItemBulb, 4}, ItemCount{ItemFertilizer, 4}),
	mk(194, KnowKitchen, ByHand, ItemKitchen, 1, ItemCount{ItemCore, 1}, ItemCount{ItemMicrowave, 1}, ItemCount{ItemFridge, 1}, ItemCount{ItemSteelBar, 6}),
	mk(195, KnowKitchen, AtKitchen, ItemMeal, 1, ItemCount{ItemMeat, 2}, ItemCount{ItemPotato, 1}, ItemCount{ItemTomato, 1}, ItemCount{ItemCheese, 1}),
	mk(196, KnowKitchen, AtKitchen, ItemSmoothie, 2, ItemCount{ItemStrawberry, 2}, ItemCount{ItemMilk, 1}, ItemCount{ItemKale, 1}),

	mk(197, KnowSpaceflight, ByHand, ItemSpaceship, 1, ItemCount{ItemRocket, 2}, ItemCount{ItemCore, 4}, ItemCount{ItemSteelBar, 30}, ItemCount{ItemGlass, 10}, ItemCount{ItemBattery, 20}),
	mk(198, KnowSuit, ByHand, ItemSuit, 1, ItemCount{ItemCloth, 12}, ItemCount{ItemGlass, 2}, ItemCount{ItemSteelBar, 2}, ItemCount{ItemChip, 4}, ItemCount{ItemBattery, 4}),
	mk(199, KnowSuit, ByHand, ItemAirTank, 2, ItemCount{ItemSteelBar, 1}, ItemCount{ItemBattery, 1}),
	mk(200, KnowRover, ByHand, ItemRover, 1, ItemCount{ItemMoonRock, 10}, ItemCount{ItemSteelBar, 12}, ItemCount{ItemBattery, 12}, ItemCount{ItemChip, 4}),
	mk(201, KnowPlasma, AtFurnace, ItemPlasma, 1, ItemCount{ItemMoonCrystal, 4}, ItemCount{ItemSmartRifle, 1}, ItemCount{ItemCore, 1}, ItemCount{ItemBattery, 6}),
	mk(202, KnowSpaceFood, AtKitchen, ItemSpaceMeal, 2, ItemCount{ItemMeal, 1}, ItemCount{ItemCanned, 1}, ItemCount{ItemStrawberry, 2}),
	mk(203, KnowHealPod, ByHand, ItemHealPod, 1, ItemCount{ItemMoonCrystal, 4}, ItemCount{ItemCore, 2}, ItemCount{ItemNanobots, 1}, ItemCount{ItemGlass, 10}, ItemCount{ItemSteelBar, 8}),
	mk(204, KnowModule, ByHand, ItemModule, 1, ItemCount{ItemMoonRock, 20}, ItemCount{ItemSteelBar, 10}, ItemCount{ItemGlass, 8}, ItemCount{ItemSolar, 1}, ItemCount{ItemBattery, 8}),

	mk(166, KnowMining, ByHand, ItemMine, 1, ItemCount{ItemPlank, 16}, ItemCount{ItemStone, 30}, ItemCount{ItemRope, 4}, ItemCount{ItemCopperBar, 3}, ItemCount{ItemTorch, 2}),
	mk(167, KnowSteel, AtFurnace, ItemDiamondPickaxe, 1, ItemCount{ItemDiamond, 3}, ItemCount{ItemSteelBar, 4}, ItemCount{ItemPlank, 2}),
	mk(168, KnowBooks, AtDesk, ItemWestPrimer, 1, ItemCount{ItemSheet, 6}, ItemCount{ItemInk, 1}, ItemCount{ItemHide, 1}),
	mk(169, KnowBooks, AtDesk, ItemEastPrimer, 1, ItemCount{ItemSheet, 6}, ItemCount{ItemInk, 1}, ItemCount{ItemHide, 1}),
}

// AllRecipes returns the full recipe table. Read-only.
func AllRecipes() []Recipe { return recipes }

func findRecipe(id uint8) *Recipe {
	for i := range recipes {
		if recipes[i].ID == id {
			return &recipes[i]
		}
	}
	return nil
}
