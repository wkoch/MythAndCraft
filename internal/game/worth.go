package game

import "math"

// What things are worth, in coins. The village's shops ask this much, more or
// less what the owner decides. What comes out of the ground has a price of its
// own; what is made is worth what it takes, plus the work.

var rawWorth = map[ItemID]float64{
	ItemWood: 0.5, ItemStone: 0.4, ItemTwig: 0.25, ItemFiber: 0.4, ItemFlint: 0.6, ItemBerries: 0.3, ItemMushroom: 0.8, ItemHerb: 0.9,
	ItemHide: 1.6, ItemBone: 1.2, ItemMeat: 1.2, ItemFeather: 0.9, ItemClay: 0.35, ItemSand: 0.3,
	ItemLambari: 0.6, ItemTilapia: 1.4, ItemTrout: 1.8, ItemTraira: 2.6, ItemTucunare: 4, ItemPintado: 5, ItemEel: 6, ItemDourado: 9,
	ItemWheat: 1, ItemCarrot: 1, ItemPotato: 1, ItemStrawberry: 2, ItemTomato: 1.6, ItemCorn: 1.8, ItemMelon: 6, ItemPumpkin: 6, ItemEggplant: 2, ItemSunflower: 2.5, ItemKale: 1, ItemGarlic: 2,
	ItemWheatSeed: 0.8, ItemCarrotSeed: 0.9, ItemPotatoSeed: 0.9, ItemStrawberrySeed: 1.6, ItemTomatoSeed: 1.4, ItemCornSeed: 1.4, ItemMelonSeed: 2.4, ItemPumpkinSeed: 2.4,
	ItemEggplantSeed: 1.5, ItemSunflowerSeed: 1.5, ItemKaleSeed: 0.9, ItemGarlicSeed: 1.4,
	ItemEgg: 1.4, ItemMilk: 2.2, ItemChicken: 9, ItemCow: 26, ItemHorse: 32,
	ItemCoal: 0.75, ItemCopperOre: 1, ItemTinOre: 1.4, ItemIronOre: 1.8, ItemGoldOre: 7.4, ItemAmethyst: 16, ItemDiamond: 60, ItemSulfur: 4.4, ItemSaltpeter: 3.5,
	ItemOil: 2.5, ItemScale: 40, ItemMoonRock: 3, ItemMoonCrystal: 50,
	ItemWestPrimer: 9, ItemEastPrimer: 9,
	// These would come out too cheap for what the clans pay.
	ItemCloth: 4.2, ItemBrick: 1.15, ItemPlank: 1.1, ItemSheet: 0.95, ItemCopperBar: 4, ItemIronBar: 5.6, ItemSteelBar: 9.5,
	ItemBread: 2.4, ItemFlour: 1.3, ItemCheese: 4.4, ItemTorch: 1.2, ItemGlass: 4.4, ItemRoast: 2, ItemTea: 4.1, ItemCanned: 7.6, ItemIceCream: 8.8, ItemPot: 2.3, ItemPopcorn: 2.6,
	// And these, too dear for what they sell.
	ItemPowder: 3.4, ItemCartridge: 3, ItemFertilizer: 1.5, ItemRail: 2.6, ItemBattery: 5, ItemAirTank: 10, ItemChip: 32, ItemGasoline: 2.8, ItemAsphalt: 1.9, ItemArrow: 0.6, ItemGasLamp: 30, ItemPhone: 170, ItemBicycle: 70, ItemCore: 170,
}

const bookWorth = 14.0 // and more for each era

var worths = func() map[ItemID]float64 {
	out := map[ItemID]float64{}
	for id, n := range rawWorth {
		out[id] = n
	}
	for again := true; again; { // what is made may be made of what is made
		again = false
		for _, r := range recipes {
			if _, known := rawWorth[r.Out.Item]; known || r.Out.Item == ItemCoin {
				continue
			}
			sum, ok := 0.0, true
			for _, in := range r.In {
				n := out[in.Item]
				ok = ok && n > 0
				sum += n * float64(in.Count)
			}
			if !ok {
				continue
			}
			n := math.Round((sum*1.15+0.4)/float64(r.Out.Count)*10) / 10
			if was := out[r.Out.Item]; was == 0 || n < was-0.05 {
				out[r.Out.Item], again = n, true
			}
		}
	}
	return out
}()

// Worth is the fair price of a thing in coins, or 0 for what nobody sells.
func Worth(id ItemID) float64 {
	if k := bookAbout(id); k != nil {
		return bookWorth + 7*float64(k.Era)
	}
	return worths[id]
}

// resale is what a market pays for something it will sell again.
const resale = 0.6

// A lot is the least of a thing that is worth whole coins.
func buyLot(id ItemID, per float64) ItemCount {
	each := Worth(id) * per
	if each <= 0 {
		return ItemCount{}
	}
	n := 1
	for each*float64(n) < 1 {
		n++
	}
	return ItemCount{id, n}
}

// paysFor is what the market gives for some of a thing, in coins.
func paysFor(id ItemID, n int) int { return int(Worth(id)*resale*float64(n) + 0.001) }

// asks is the price of some of a thing in a shop that charges so many percent.
func asks(id ItemID, n, percent int) int {
	return max(1, int(math.Ceil(Worth(id)*float64(n)*float64(percent)/100-0.001)))
}

// Worths lists what everything is worth, books too.
func Worths() map[int]float64 {
	out := map[int]float64{}
	for id, n := range worths {
		out[int(id)] = math.Round(n*1000) / 1000
	}
	for i := range knowledge {
		id := bookOf(knowledge[i].ID)
		out[int(id)] = Worth(id)
	}
	return out
}
