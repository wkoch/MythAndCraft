package game

import "github.com/wkoch/MythAndCraft/internal/tilemap"

// ToolCategory groups tools by what they accelerate. Each category has
// its own best-item selector in bestTool; categories do not stack with
// each other (a pickaxe cannot also speed up trees).
type ToolCategory uint8

const (
	ToolNone    ToolCategory = 0
	ToolPickaxe ToolCategory = 1
	ToolAxe     ToolCategory = 2
	ToolSword   ToolCategory = 3
)

// ToolSpec describes a tool's effect. MineMul is the mining damage per
// tick when used against a matching tile (1 = base, no tool). DamageBonus
// is the extra melee damage added to the player's AttackDamage when the
// tool is a sword. Durability is how many uses (mine ticks against a
// matching tile, or sword swings) the tool lasts before breaking (M23).
type ToolSpec struct {
	Category    ToolCategory
	MineMul     int16
	DamageBonus int16
	Durability  int16

	// Fuel makes it a power tool: instead of breaking, it uses up one of these.
	// Without any it doesn't work. It takes along what is around.
	Fuel ItemID
}

// toolSpecs registers every tool. The best one in the bag is used.
//
// Mining tools wear one point per tick of use: a stone axe fells about 30
// trees and a stone pickaxe breaks about 20 rocks.
var toolSpecs = map[ItemID]ToolSpec{
	ItemKnife: {Category: ToolSword, DamageBonus: 4, Durability: 60},
	ItemSpear: {Category: ToolSword, DamageBonus: 10, Durability: 80},

	ItemStonePickaxe:  {Category: ToolPickaxe, MineMul: 3, Durability: 420},
	ItemStoneAxe:      {Category: ToolAxe, MineMul: 3, Durability: 420},
	ItemCopperPickaxe: {Category: ToolPickaxe, MineMul: 6, Durability: 800},
	ItemCopperAxe:     {Category: ToolAxe, MineMul: 6, Durability: 700},
	ItemCopperSword:   {Category: ToolSword, DamageBonus: 16, Durability: 200},
	ItemBronzePickaxe: {Category: ToolPickaxe, MineMul: 9, Durability: 1300},
	ItemBronzeAxe:     {Category: ToolAxe, MineMul: 9, Durability: 1100},
	ItemBronzeSword:   {Category: ToolSword, DamageBonus: 22, Durability: 320},
	ItemIronPickaxe:   {Category: ToolPickaxe, MineMul: 14, Durability: 2200},
	ItemIronAxe:       {Category: ToolAxe, MineMul: 14, Durability: 1800},
	ItemIronSword:     {Category: ToolSword, DamageBonus: 30, Durability: 500},

	ItemSteelPickaxe:   {Category: ToolPickaxe, MineMul: 20, Durability: 3600},
	ItemSteelAxe:       {Category: ToolAxe, MineMul: 20, Durability: 3000},
	ItemSteelSword:     {Category: ToolSword, DamageBonus: 42, Durability: 900},
	ItemDiamondPickaxe: {Category: ToolPickaxe, MineMul: 26, Durability: 7000},
	ItemMoonPickaxe:    {Category: ToolPickaxe, MineMul: 32, Durability: 9000},
	ItemMoonSword:      {Category: ToolSword, DamageBonus: 60, Durability: 2400},

	ItemChainsaw:   {Category: ToolAxe, MineMul: 40, Durability: 40, Fuel: ItemGasoline},
	ItemJackhammer: {Category: ToolPickaxe, MineMul: 40, Durability: 60, Fuel: ItemGasoline},
}

// ToolInfo ships a tool to the client: what it does and how well.
type ToolInfo struct {
	Item     ItemID
	Category ToolCategory
	Power    int16 // mining damage per tick, or extra damage of a sword
	Fuel     ItemID
}

// ToolInfos lists every tool by item ID.
func ToolInfos() []ToolInfo {
	var out []ToolInfo
	for id := ItemID(0); id < ItemBooks; id++ {
		if s, ok := toolSpecs[id]; ok {
			out = append(out, ToolInfo{Item: id, Category: s.Category, Power: max(s.MineMul, s.DamageBonus), Fuel: s.Fuel})
		}
	}
	return out
}

// tileNeed is the tool without which something doesn't even chip.
type tileNeed struct {
	Category ToolCategory
	Power    int16
	Says     string
}

var tileNeeds = map[tilemap.Tile]tileNeed{
	tilemap.TileTree:        {ToolAxe, 1, "Sem um machado você só arranha a casca."},
	tilemap.TileRock:        {ToolPickaxe, 1, "Para quebrar uma rocha destas você precisa de uma picareta."},
	tilemap.TileCoal:        {ToolPickaxe, 1, "Para quebrar isto você precisa de uma picareta."},
	tilemap.TileCopperOre:   {ToolPickaxe, 1, "Para quebrar isto você precisa de uma picareta."},
	tilemap.TileTinOre:      {ToolPickaxe, 6, "Duro demais! Precisa de uma picareta de cobre."},
	tilemap.TileIronOre:     {ToolPickaxe, 9, "Duro demais! Precisa de uma picareta de bronze."},
	tilemap.TileGoldOre:     {ToolPickaxe, 9, "Duro demais! Precisa de uma picareta de bronze."},
	tilemap.TileSaltpeter:   {ToolPickaxe, 6, "Duro demais! Precisa de uma picareta de cobre."},
	tilemap.TileSulfur:      {ToolPickaxe, 9, "Duro demais! Precisa de uma picareta de bronze."},
	tilemap.TileDiamond:     {ToolPickaxe, 14, "Duro demais! Precisa de uma picareta de ferro."},
	tilemap.TileMoonRock:    {ToolPickaxe, 9, "Esta rocha viu a Terra nascer. Precisa de uma picareta de bronze."},
	tilemap.TileMoonCrystal: {ToolPickaxe, 14, "O cristal nem risca. Precisa de uma picareta de ferro."},
	tilemap.TileAmethyst:    {ToolPickaxe, 6, "Duro demais! Precisa de uma picareta de cobre."},
}

// NeedOf returns the kind of tool and the power a tile asks for; 0 = none.
func NeedOf(t tilemap.Tile) (ToolCategory, int16) { n := tileNeeds[t]; return n.Category, n.Power }

// toolMatchesTile reports whether the tool category is the "right"
// category for speeding up this tile. Mismatched categories fall
// through to base mining speed — no penalty, just no bonus.
func toolMatchesTile(cat ToolCategory, t tilemap.Tile) bool {
	switch cat {
	case ToolPickaxe:
		return t == tilemap.TileRock || t == tilemap.TileWall || t == tilemap.TileRampart || t == tilemap.TileLamp || t == tilemap.TileFurnace || t == tilemap.TileKiln ||
			t == tilemap.TileFactory || t == tilemap.TileFactoryOn || t == tilemap.TileMineDoor || t.IsRail() || t == tilemap.TileGasLamp || t == tilemap.TilePump || t == tilemap.TileDerrick || t == tilemap.TileAsphalt || t == tilemap.TileGenerator || t == tilemap.TileGeneratorOn ||
			t == tilemap.TileBulb || t == tilemap.TileBulbOn || t == tilemap.TileFridge || t == tilemap.TileFridgeOn || t.IsOre() || t >= tilemap.TileSolar && t <= tilemap.TileKitchenOn ||
			t == tilemap.TileMoonRock || t == tilemap.TileMoonCrystal || t >= tilemap.TilePadShip && t <= tilemap.TileHealPodOn
	case ToolAxe:
		return t == tilemap.TileTree || t == tilemap.TilePlankWall || t == tilemap.TileFence || t == tilemap.TileMill || t == tilemap.TilePress || t == tilemap.TileKeg || t == tilemap.TileBookcase || t == tilemap.TileTelegraph || t == tilemap.TileRadio || t == tilemap.TileRadioOn
	}
	return false
}

// bestTool returns the strongest tool of `cat` currently held by the
// player (by MineMul for mining tools, by DamageBonus for swords). If
// the player holds nothing of that category, returns zero ToolSpec —
// callers check MineMul/DamageBonus > 0 before applying bonuses.
func bestTool(p *Player, cat ToolCategory) ToolSpec {
	_, spec := bestToolItem(p, cat)
	return spec
}

// bestToolItem is bestTool but also returns the item ID of the chosen tool
// (ItemNone if none), so callers can apply durability wear to it (M23).
func bestToolItem(p *Player, cat ToolCategory) (ItemID, ToolSpec) {
	bestItem := ItemNone
	var best ToolSpec
	for item, count := range p.Inventory {
		if count <= 0 {
			continue
		}
		spec, ok := toolSpecs[item]
		if !ok || spec.Category != cat || spec.Fuel != ItemNone && p.Inventory[spec.Fuel] == 0 {
			continue
		}
		switch cat {
		case ToolSword:
			if spec.DamageBonus > best.DamageBonus {
				best, bestItem = spec, item
			}
		default:
			if spec.MineMul > best.MineMul {
				best, bestItem = spec, item
			}
		}
	}
	return bestItem, best
}

// mineDamageFor returns the mining damage the player deals this tick to
// `tile`. Default 1 per tick; if the player holds a matching tool, its
// MineMul replaces the default. Damage is capped at the tile's HP by
// the caller so we don't need to clamp here.
func mineDamageFor(p *Player, tile tilemap.Tile) int16 {
	if toolMatchesTile(ToolPickaxe, tile) {
		if t := bestTool(p, ToolPickaxe); t.MineMul > 0 {
			return t.MineMul
		}
	}
	if toolMatchesTile(ToolAxe, tile) {
		if t := bestTool(p, ToolAxe); t.MineMul > 0 {
			return t.MineMul
		}
	}
	return 1
}
