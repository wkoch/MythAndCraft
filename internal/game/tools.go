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
}

// toolSpecs registers every craftable tool. New tiers append items and
// reuse the same Category with higher numbers — bestTool always picks
// the strongest owned tool of that category. Stone (M23) beats wood on
// both power and durability.
//
// Mining tools wear one point per tick of use, so Durability / ticks-per-tile
// is how many tiles a tool lasts: wood ≈ 20 trees or rocks, stone ≈ 60. A
// wooden tool costs 7 wood, so it must clear well over 7 trees to pay off.
var toolSpecs = map[ItemID]ToolSpec{
	ItemWoodPickaxe: {Category: ToolPickaxe, MineMul: 3, Durability: 400},
	ItemWoodAxe:     {Category: ToolAxe, MineMul: 3, Durability: 280},
	ItemWoodSword:   {Category: ToolSword, DamageBonus: 5, Durability: 50},

	ItemStonePickaxe: {Category: ToolPickaxe, MineMul: 6, Durability: 600},
	ItemStoneAxe:     {Category: ToolAxe, MineMul: 6, Durability: 420},
	ItemStoneSword:   {Category: ToolSword, DamageBonus: 10, Durability: 120},

	ItemCopperPickaxe: {Category: ToolPickaxe, MineMul: 9, Durability: 900},
	ItemCopperAxe:     {Category: ToolAxe, MineMul: 9, Durability: 700},
	ItemCopperSword:   {Category: ToolSword, DamageBonus: 16, Durability: 220},
	ItemIronPickaxe:   {Category: ToolPickaxe, MineMul: 13, Durability: 1500},
	ItemIronAxe:       {Category: ToolAxe, MineMul: 13, Durability: 1200},
	ItemIronSword:     {Category: ToolSword, DamageBonus: 23, Durability: 380},
	ItemGoldPickaxe:   {Category: ToolPickaxe, MineMul: 20, Durability: 2600},
	ItemGoldAxe:       {Category: ToolAxe, MineMul: 20, Durability: 2000},
	ItemGoldSword:     {Category: ToolSword, DamageBonus: 32, Durability: 650},
}

// ToolInfo ships a tool to the client: what it does and how well.
type ToolInfo struct {
	Item     ItemID
	Category ToolCategory
	Power    int16 // mining damage per tick, or extra damage of a sword
}

// ToolInfos lists every tool by item ID.
func ToolInfos() []ToolInfo {
	var out []ToolInfo
	for id := ItemID(0); id < 256; id++ {
		if s, ok := toolSpecs[id]; ok {
			out = append(out, ToolInfo{Item: id, Category: s.Category, Power: max(s.MineMul, s.DamageBonus)})
		}
	}
	return out
}

// oreNeeds is the pickaxe power without which an ore doesn't even chip.
var oreNeeds = map[tilemap.Tile]struct {
	Power int16
	Tool  string
}{
	tilemap.TileIronOre:  {9, "de cobre"},
	tilemap.TileGoldOre:  {13, "de ferro"},
	tilemap.TileAmethyst: {6, "de pedra"},
	tilemap.TileDiamond:  {13, "de ferro"},
}

func pickaxePower(p *Player) int16 {
	_, spec := bestToolItem(p, ToolPickaxe)
	return spec.MineMul
}

// OreNeeds returns the pickaxe power needed to break a tile; 0 = any.
func OreNeeds(t tilemap.Tile) int16 { return oreNeeds[t].Power }

// ToolFor returns the spec of a tool item, if any.
func ToolFor(item ItemID) (ToolSpec, bool) {
	s, ok := toolSpecs[item]
	return s, ok
}

// toolMatchesTile reports whether the tool category is the "right"
// category for speeding up this tile. Mismatched categories fall
// through to base mining speed — no penalty, just no bonus.
func toolMatchesTile(cat ToolCategory, t tilemap.Tile) bool {
	switch cat {
	case ToolPickaxe:
		return t == tilemap.TileRock || t == tilemap.TileWall || t.IsOre()
	case ToolAxe:
		return t == tilemap.TileTree || t == tilemap.TilePlankWall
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
		if !ok || spec.Category != cat {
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

// swordBonusFor returns the extra melee damage the player deals this
// swing given their inventory. Zero if they hold no sword.
func swordBonusFor(p *Player) int16 {
	if t := bestTool(p, ToolSword); t.DamageBonus > 0 {
		return t.DamageBonus
	}
	return 0
}
