package game

import "github.com/wkoch/MythAndCraft/internal/tilemap"

// ItemID identifies a distinct item kind. uint16 matches the wire format.
type ItemID uint16

const (
	ItemNone      ItemID = 0
	ItemWood      ItemID = 1 // from Tree
	ItemStone     ItemID = 2 // from Rock
	ItemBrick     ItemID = 3 // from Wall (which only exists via crafting)
	ItemPlank     ItemID = 4 // crafted from Wood
	ItemSlimeGel  ItemID = 5 // dropped by slimes
	ItemBandage   ItemID = 6 // crafted from SlimeGel; consumable, heals
	ItemWolfPelt  ItemID = 7 // dropped by wolves
	ItemBone      ItemID = 8 // dropped by skeletons
	ItemOgreHeart ItemID = 9 // dropped by ogre (rare boss)

	// Wooden-tier tools. Auto-equip: having any in the inventory grants
	// the bonus (mining speed for pickaxe/axe, damage for sword). Future
	// tiers append new ItemIDs; stacking multiple tools in the bag uses
	// the strongest.
	ItemWoodPickaxe ItemID = 10
	ItemWoodAxe     ItemID = 11
	ItemWoodSword   ItemID = 12

	// Functional structures (M12). Placeable + craftable.
	ItemDoor ItemID = 13 // places a closed door; interact toggles
	ItemBed  ItemID = 14 // places a bed; interact sets personal spawn

	// Storage (M12.5). Placing creates an empty container; interacting
	// opens it; mining it drops its contents + recovers the item.
	ItemChest ItemID = 15

	// Farming (M18). Seeds are bought at the market and planted on tilled
	// soil; the grown crop is harvested into the produce item, sold back at
	// the market — closing the economic loop.
	ItemWheatSeed ItemID = 16 // plant on TileSoil → wheat crop
	ItemWheat     ItemID = 17 // harvested from a ripe crop; sellable produce

	// Livestock (M19). Animal items are bought at the market and released
	// (placed) on an owned farm, where they spawn a passive entity that
	// produces sellable goods over time. The produce items close another
	// economic loop alongside crops.
	ItemChicken ItemID = 18 // release on an owned farm → chicken entity
	ItemCow     ItemID = 19 // release on an owned farm → cow entity
	ItemEgg     ItemID = 20 // produced by chickens; sellable
	ItemMilk    ItemID = 21 // produced by cows; sellable

	// Adventure gear + loot (M20). The cold coat negates the snow biome's
	// damage-over-time while it's in the inventory; frost hide is yeti loot
	// (sellable + the coat's craft input).
	ItemColdCoat  ItemID = 22 // negates snow cold DoT while carried
	ItemFrostHide ItemID = 23 // yeti drop; sells, crafts into a cold coat

	// Vehicles (M21). Bought at the market; mounting (key M) multiplies
	// movement speed. Not consumed — the item stays in the bag.
	ItemHorse ItemID = 24 // ×1.6 speed
	ItemMoto  ItemID = 25 // ×2.2 speed
	ItemCar   ItemID = 26 // ×2.8 speed

	// Stone-tier tools (M23). Same categories as the wood tier, stronger
	// (higher MineMul / DamageBonus) + tougher (more durability). Crafted
	// from stone + planks — a clear upgrade once you've mined some rock.
	ItemStonePickaxe ItemID = 27
	ItemStoneAxe     ItemID = 28
	ItemStoneSword   ItemID = 29

	ItemWateringCan ItemID = 30 // waters crops while carried
	ItemMeat        ItemID = 31 // boar and bear drop; food
	ItemBread       ItemID = 32 // baked from wheat; food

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

	// Mining (mine.go). Ores become bars at the forge, and bars become tools.
	ItemCoal          ItemID = 43
	ItemCopperOre     ItemID = 44
	ItemIronOre       ItemID = 45
	ItemGoldOre       ItemID = 46
	ItemCopperBar     ItemID = 47
	ItemIronBar       ItemID = 48
	ItemGoldBar       ItemID = 49
	ItemAmethyst      ItemID = 50
	ItemDiamond       ItemID = 51
	ItemCopperPickaxe ItemID = 52
	ItemCopperAxe     ItemID = 53
	ItemCopperSword   ItemID = 54
	ItemIronPickaxe   ItemID = 55
	ItemIronAxe       ItemID = 56
	ItemIronSword     ItemID = 57
	ItemGoldPickaxe   ItemID = 58
	ItemGoldAxe       ItemID = 59
	ItemGoldSword     ItemID = 60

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

	// Dishes made from the harvest.
	ItemSoup            ItemID = 83
	ItemJam             ItemID = 84
	ItemPizza           ItemID = 85
	ItemCornCake        ItemID = 86
	ItemPumpkinPie      ItemID = 87
	ItemStuffedEggplant ItemID = 88
	ItemStew            ItemID = 89
	ItemGarlicBread     ItemID = 90

	// The mist (mist.go).
	ItemRedLily ItemID = 91
	ItemSalt    ItemID = 92
)

// InventoryCap limits the total number of items a player can carry
// (summed across all stacks). Hitting the cap causes overflow to drop on
// the ground — players must manage space, not hoard infinitely.
const InventoryCap = 100

// ConsumableEffect describes what happens when a player uses an item.
// HealHP > 0 restores the player's energy (up to MaxHP).
type ConsumableEffect struct {
	HealHP int16
}

// consumables is the registry of usable items. Items absent from this
// map cannot be used — the server silently rejects the Use command.
var consumables = map[ItemID]ConsumableEffect{
	ItemBandage: {HealHP: 30},
	ItemEgg:     {HealHP: 10},
	ItemMilk:    {HealHP: 20},
	ItemMeat:    {HealHP: 20},
	ItemBread:   {HealHP: 30},

	ItemFriedFish: {HealHP: 35},

	ItemCarrot:     {HealHP: 8},
	ItemStrawberry: {HealHP: 8},
	ItemTomato:     {HealHP: 8},
	ItemCorn:       {HealHP: 10},
	ItemKale:       {HealHP: 8},
	ItemMelon:      {HealHP: 50},

	ItemSoup:            {HealHP: 55},
	ItemJam:             {HealHP: 30},
	ItemPizza:           {HealHP: 75},
	ItemCornCake:        {HealHP: 65},
	ItemPumpkinPie:      {HealHP: 100},
	ItemStuffedEggplant: {HealHP: 60},
	ItemStew:            {HealHP: 70},
	ItemGarlicBread:     {HealHP: 50},
}

// ConsumableList returns every usable item and the energy it gives, by ID.
func ConsumableList() []PriceEntry {
	m := make(map[ItemID]int, len(consumables))
	for id, e := range consumables {
		m[id] = int(e.HealHP)
	}
	return priceList(m)
}

// ConsumableFor returns the effect of using an item, if any.
func ConsumableFor(id ItemID) (ConsumableEffect, bool) {
	e, ok := consumables[id]
	return e, ok
}

// dropTable maps broken tiles to the item granted to the miner.
// Tiles absent from the table break silently (no drop).
var dropTable = map[tilemap.Tile]ItemID{
	tilemap.TileTree:      ItemWood,
	tilemap.TileRock:      ItemStone,
	tilemap.TilePlankWall: ItemPlank,
	tilemap.TileWall:      ItemBrick,
	// Structures recover their item when mined, in either door state.
	tilemap.TileDoorClosed: ItemDoor,
	tilemap.TileDoorOpen:   ItemDoor,
	tilemap.TileBed:        ItemBed,
	tilemap.TileChest:      ItemChest,

	tilemap.TileCoal:      ItemCoal,
	tilemap.TileCopperOre: ItemCopperOre,
	tilemap.TileIronOre:   ItemIronOre,
	tilemap.TileGoldOre:   ItemGoldOre,
	tilemap.TileAmethyst:  ItemAmethyst,
	tilemap.TileDiamond:   ItemDiamond,
}

// DropFor returns the item dropped when tile t is broken, if any.
func DropFor(t tilemap.Tile) (ItemID, bool) {
	id, ok := dropTable[t]
	return id, ok
}

// placeTable is the symmetric inverse of dropTable: each item can be
// placed as the same tile it came from. This keeps the "break-then-build"
// loop intuitive — no magic transformations, no asymmetric recipes.
var placeTable = map[ItemID]tilemap.Tile{
	ItemWood:  tilemap.TileTree,
	ItemStone: tilemap.TileRock,
	ItemPlank: tilemap.TilePlankWall,
	ItemBrick: tilemap.TileWall,
	// Structures. Doors always place closed; beds place walkable.
	ItemDoor:  tilemap.TileDoorClosed,
	ItemBed:   tilemap.TileBed,
	ItemChest: tilemap.TileChest,
}

// PlaceFor returns the tile produced by placing item, if any.
func PlaceFor(item ItemID) (tilemap.Tile, bool) {
	t, ok := placeTable[item]
	return t, ok
}

// PlaceableItemInfos returns the placement table in a stable order.
// Used by the transport layer to build Welcome.PlaceableItems.
func PlaceableItemInfos() []PlaceableItem {
	out := []PlaceableItem{
		{ItemWood, tilemap.TileTree},
		{ItemStone, tilemap.TileRock},
		{ItemPlank, tilemap.TilePlankWall},
		{ItemBrick, tilemap.TileWall},
		{ItemDoor, tilemap.TileDoorClosed},
		{ItemBed, tilemap.TileBed},
		{ItemChest, tilemap.TileChest},
		// Livestock items (M19) aren't tiles — they spawn entities. The
		// ghost tile IDs below are render-only hints the client maps to an
		// animal icon; they're never written to the map.
		{ItemChicken, GhostChickenTile},
		{ItemCow, GhostCowTile},
	}
	// Seeds show their sprout; they only go on tilled soil.
	for k, t := range cropTypes {
		out = append(out, PlaceableItem{t.Seed, tilemap.CropTile(uint8(k), 0, false)})
	}
	return out
}

// PlaceableItem is an item and the tile it becomes.
type PlaceableItem struct {
	Item ItemID
	Tile tilemap.Tile
}

// Render-only ghost tile IDs for placeable animal items (M19). These are
// never set on the map — animals are entities — they only tell the client
// what icon to draw in the hotbar + placement ghost.
const (
	GhostChickenTile tilemap.Tile = 90
	GhostCowTile     tilemap.Tile = 91
)

// RecipeItem is a (item, count) pair in a recipe's input or output list.
type RecipeItem struct {
	Item  ItemID
	Count int
}

// Recipe converts a set of input items into a set of output items. The
// ID is the stable wire identifier — it must never be renumbered since
// clients reference recipes by ID in craft messages.
type Recipe struct {
	ID      uint8
	Inputs  []RecipeItem
	Outputs []RecipeItem
	Forge   bool // only next to the blacksmith's forge
}

// recipes is the canonical crafting table. Append-only; never change
// an existing ID.
var recipes = []Recipe{
	{
		ID:      0,
		Inputs:  []RecipeItem{{ItemWood, 3}},
		Outputs: []RecipeItem{{ItemPlank, 1}},
	},
	{
		ID:      1,
		Inputs:  []RecipeItem{{ItemStone, 4}},
		Outputs: []RecipeItem{{ItemBrick, 1}},
	},
	{
		ID:      2,
		Inputs:  []RecipeItem{{ItemSlimeGel, 3}},
		Outputs: []RecipeItem{{ItemBandage, 1}},
	},
	{
		ID:      3,
		Inputs:  []RecipeItem{{ItemPlank, 2}, {ItemWood, 1}},
		Outputs: []RecipeItem{{ItemWoodPickaxe, 1}},
	},
	{
		ID:      4,
		Inputs:  []RecipeItem{{ItemPlank, 2}, {ItemWood, 1}},
		Outputs: []RecipeItem{{ItemWoodAxe, 1}},
	},
	{
		ID:      5,
		Inputs:  []RecipeItem{{ItemPlank, 2}, {ItemWood, 1}},
		Outputs: []RecipeItem{{ItemWoodSword, 1}},
	},
	{
		ID:      6,
		Inputs:  []RecipeItem{{ItemPlank, 4}},
		Outputs: []RecipeItem{{ItemDoor, 1}},
	},
	{
		ID:      7,
		Inputs:  []RecipeItem{{ItemPlank, 2}, {ItemWolfPelt, 2}},
		Outputs: []RecipeItem{{ItemBed, 1}},
	},
	{
		ID:      8,
		Inputs:  []RecipeItem{{ItemPlank, 8}},
		Outputs: []RecipeItem{{ItemChest, 1}},
	},
	{
		// Cold coat (M20): craft from yeti frost hide, an alternative to
		// buying one at the market.
		ID:      9,
		Inputs:  []RecipeItem{{ItemFrostHide, 3}},
		Outputs: []RecipeItem{{ItemColdCoat, 1}},
	},
	// Stone-tier tools (M23): stone + planks. Stronger + more durable than
	// the wood tier crafted at M11.
	{
		ID:      10,
		Inputs:  []RecipeItem{{ItemStone, 3}, {ItemPlank, 1}},
		Outputs: []RecipeItem{{ItemStonePickaxe, 1}},
	},
	{
		ID:      11,
		Inputs:  []RecipeItem{{ItemStone, 3}, {ItemPlank, 1}},
		Outputs: []RecipeItem{{ItemStoneAxe, 1}},
	},
	{
		ID:      12,
		Inputs:  []RecipeItem{{ItemStone, 2}, {ItemPlank, 2}},
		Outputs: []RecipeItem{{ItemStoneSword, 1}},
	},
	{
		ID:      13,
		Inputs:  []RecipeItem{{ItemStone, 3}, {ItemPlank, 1}},
		Outputs: []RecipeItem{{ItemWateringCan, 1}},
	},
	{
		ID:      14,
		Inputs:  []RecipeItem{{ItemWheat, 3}},
		Outputs: []RecipeItem{{ItemBread, 1}},
	},
	forged(15, ItemCopperBar, RecipeItem{ItemCopperOre, 3}, RecipeItem{ItemCoal, 1}),
	forged(16, ItemIronBar, RecipeItem{ItemIronOre, 3}, RecipeItem{ItemCoal, 1}),
	forged(17, ItemGoldBar, RecipeItem{ItemGoldOre, 3}, RecipeItem{ItemCoal, 1}),
	forged(18, ItemCopperPickaxe, RecipeItem{ItemCopperBar, 3}, RecipeItem{ItemPlank, 1}),
	forged(19, ItemCopperAxe, RecipeItem{ItemCopperBar, 3}, RecipeItem{ItemPlank, 1}),
	forged(20, ItemCopperSword, RecipeItem{ItemCopperBar, 2}, RecipeItem{ItemPlank, 1}),
	forged(21, ItemIronPickaxe, RecipeItem{ItemIronBar, 3}, RecipeItem{ItemPlank, 1}),
	forged(22, ItemIronAxe, RecipeItem{ItemIronBar, 3}, RecipeItem{ItemPlank, 1}),
	forged(23, ItemIronSword, RecipeItem{ItemIronBar, 2}, RecipeItem{ItemPlank, 1}),
	forged(24, ItemGoldPickaxe, RecipeItem{ItemGoldBar, 3}, RecipeItem{ItemPlank, 1}),
	forged(25, ItemGoldAxe, RecipeItem{ItemGoldBar, 3}, RecipeItem{ItemPlank, 1}),
	forged(26, ItemGoldSword, RecipeItem{ItemGoldBar, 2}, RecipeItem{ItemPlank, 1}),
	{
		ID:      27,
		Inputs:  []RecipeItem{{ItemLambari, 3}, {ItemWood, 1}},
		Outputs: []RecipeItem{{ItemFriedFish, 1}},
	},
	{
		ID:      28,
		Inputs:  []RecipeItem{{ItemPlank, 3}, {ItemSlimeGel, 1}},
		Outputs: []RecipeItem{{ItemRod, 1}},
	},
	dish(29, ItemSoup, RecipeItem{ItemCarrot, 1}, RecipeItem{ItemPotato, 1}, RecipeItem{ItemKale, 1}),
	dish(30, ItemJam, RecipeItem{ItemStrawberry, 3}),
	dish(31, ItemPizza, RecipeItem{ItemWheat, 3}, RecipeItem{ItemTomato, 2}, RecipeItem{ItemMilk, 1}),
	dish(32, ItemCornCake, RecipeItem{ItemCorn, 2}, RecipeItem{ItemEgg, 1}, RecipeItem{ItemMilk, 1}),
	dish(33, ItemPumpkinPie, RecipeItem{ItemPumpkin, 1}, RecipeItem{ItemWheat, 2}, RecipeItem{ItemEgg, 1}),
	dish(34, ItemStuffedEggplant, RecipeItem{ItemEggplant, 1}, RecipeItem{ItemTomato, 1}, RecipeItem{ItemMeat, 1}),
	dish(35, ItemStew, RecipeItem{ItemPotato, 2}, RecipeItem{ItemCarrot, 1}, RecipeItem{ItemMeat, 1}),
	dish(36, ItemGarlicBread, RecipeItem{ItemBread, 1}, RecipeItem{ItemGarlic, 1}),
}

func dish(id uint8, out ItemID, in ...RecipeItem) Recipe {
	return Recipe{ID: id, Inputs: in, Outputs: []RecipeItem{{out, 1}}}
}

func forged(id uint8, out ItemID, in ...RecipeItem) Recipe {
	return Recipe{ID: id, Inputs: in, Outputs: []RecipeItem{{out, 1}}, Forge: true}
}

// AllRecipes returns the full recipe table. Shared reference — callers
// must treat as read-only.
func AllRecipes() []Recipe { return recipes }

// FindRecipe returns (recipe, true) if id is known, else (_, false).
func FindRecipe(id uint8) (Recipe, bool) {
	for _, r := range recipes {
		if r.ID == id {
			return r, true
		}
	}
	return Recipe{}, false
}
