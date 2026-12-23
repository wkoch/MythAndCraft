package game

// Economy (M14). For now only the sell half of the loop exists: loot
// converts to money. Buying is gated behind the town market (M16), where
// it belongs spatially — selling anywhere is a temporary primitive until
// then.
//
// sellPrices is the money granted per unit sold. Items absent from the
// table can't be sold (crafted tools/structures have no resale value yet).
var sellPrices = map[ItemID]int{
	ItemWood:      1,
	ItemStone:     2,
	ItemSlimeGel:  3,
	ItemBone:      4,
	ItemWolfPelt:  5,
	ItemPlank:     3,
	ItemBrick:     6,
	ItemOgreHeart: 50,
	// Farming produce (M18): a ripe wheat crop yields CropYield wheat, so
	// at 4 each a harvest (3) returns 12 against a 5-coin seed. A full 6×6
	// plot nets ~250 per 4-minute cycle: steady income, but a vehicle still
	// takes a few harvests.
	ItemWheat: 4,
	// Livestock produce (M19): passive income from animals on a farm.
	// Eggs are frequent + cheap, milk slower + pricier — the chicken pays
	// back its 30 in ~5 eggs, the cow its 80 in ~6 milk.
	ItemEgg:  6,
	ItemMilk: 14,
	// Adventure loot (M20): frost hide from yetis.
	ItemFrostHide: 20,
}

// FarmPrice is the one-time money cost to purchase a farm plot (M17).
// Priced as a meaningful sink: well above casual loot income so owning a
// farm is an investment, but reachable within a session of selling.
const FarmPrice = 100

// SellPrice returns the per-unit sell price of an item, if it's sellable.
func SellPrice(id ItemID) (int, bool) {
	p, ok := sellPrices[id]
	return p, ok
}

// buyPrices is the market catalog: money cost per unit to buy. Buying is
// gated to being near a market tile (M16). Prices sit above sell prices
// so buy-low/sell-high arbitrage isn't profitable.
var buyPrices = map[ItemID]int{
	ItemWood:        3,
	ItemStone:       4,
	ItemBandage:     12,
	ItemWoodPickaxe: 25,
	ItemWoodAxe:     25,
	ItemWoodSword:   25,
	ItemDoor:        20,
	ItemBed:         40,
	ItemChest:       45,
	// Seeds (M18): cheap input to the farming loop, gated to the market.
	ItemWheatSeed: 5,
	// Livestock (M19): capital purchases that generate passive produce.
	ItemChicken: 30,
	ItemCow:     80,
	// Cold coat (M20): the gate item for the snow biome. Buyable so players
	// can prepare before braving the cold (also craftable from frost hide).
	ItemColdCoat: 40,
	// Vehicles (M21): escalating capital sinks for movement speed.
	ItemHorse: 120,
	ItemMoto:  300,
	ItemCar:   600,
}

// BuyPrice returns the per-unit buy price of an item, if it's in the
// market catalog.
func BuyPrice(id ItemID) (int, bool) {
	p, ok := buyPrices[id]
	return p, ok
}

// PriceEntry is an (item, price) pair for shipping a price table to the
// client in a stable order.
type PriceEntry struct {
	Item  ItemID
	Price int
}

// priceList flattens a price map into a slice ordered by ItemID, so the
// client always renders the catalog the same way.
func priceList(m map[ItemID]int) []PriceEntry {
	out := make([]PriceEntry, 0, len(m))
	for id := ItemID(0); id < 256; id++ {
		if p, ok := m[id]; ok {
			out = append(out, PriceEntry{Item: id, Price: p})
		}
	}
	return out
}

// BuyCatalog / SellCatalog return the price tables in stable order for
// the Welcome message.
func BuyCatalog() []PriceEntry  { return priceList(buyPrices) }
func SellCatalog() []PriceEntry { return priceList(sellPrices) }
