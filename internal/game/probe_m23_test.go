package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// TestM23_ToolTiersDurability covers stone-tier tools + durability:
//
//  1. Stone tools are registered, stronger than wood, and craftable.
//  2. bestTool picks the stronger stone tool over wood.
//  3. mineDamageFor returns the stone pickaxe's higher MineMul on rock.
//  4. Mining wears the tool; at its Durability it breaks (consumed +
//     wear reset), and a second one in the stack takes over.
//  5. A connecting sword swing wears the sword.
func TestM23_ToolTiersDurability(t *testing.T) {
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 16, MapCH: 16,
	})

	// 1. Stone specs exist and beat wood.
	woodPick := toolSpecs[ItemWoodPickaxe]
	stonePick := toolSpecs[ItemStonePickaxe]
	if stonePick.MineMul <= woodPick.MineMul {
		t.Fatalf("stone pickaxe should out-mine wood (%d vs %d)", stonePick.MineMul, woodPick.MineMul)
	}
	if stonePick.Durability <= woodPick.Durability {
		t.Fatalf("stone pickaxe should be more durable than wood")
	}
	craft := false
	for _, r := range AllRecipes() {
		for _, o := range r.Outputs {
			if o.Item == ItemStonePickaxe {
				craft = true
			}
		}
	}
	if !craft {
		t.Fatalf("stone pickaxe should be craftable")
	}

	respCh := make(chan *Player, 1)
	joinCmd{params: JoinParams{Name: "miner"}, resp: respCh}.apply(w)
	p := <-respCh
	p.Outbound = make(chan []byte, 16)

	// 2 + 3. Holding both tiers, bestTool + mineDamageFor use stone.
	p.Inventory[ItemWoodPickaxe] = 1
	p.Inventory[ItemStonePickaxe] = 1
	if got := bestTool(p, ToolPickaxe); got.MineMul != stonePick.MineMul {
		t.Fatalf("bestTool should pick stone, got mul %d", got.MineMul)
	}
	if dmg := mineDamageFor(p, tilemap.TileRock); dmg != stonePick.MineMul {
		t.Fatalf("mineDamageFor on rock should be stone mul %d, got %d", stonePick.MineMul, dmg)
	}

	// 4. Durability: pre-wear the stone pickaxe to one shy of breaking,
	// hold two, and wear once → one breaks, the spare remains, wear resets.
	p.Inventory[ItemStonePickaxe] = 2
	p.ToolWear[ItemStonePickaxe] = stonePick.Durability - 1
	w.wearTool(p, ItemStonePickaxe)
	if p.Inventory[ItemStonePickaxe] != 1 {
		t.Fatalf("breaking should consume one stone pickaxe, have %d", p.Inventory[ItemStonePickaxe])
	}
	if p.ToolWear[ItemStonePickaxe] != 0 {
		t.Fatalf("wear should reset after a break, got %d", p.ToolWear[ItemStonePickaxe])
	}
	// A break notifies the client.
	select {
	case <-p.Outbound:
	default:
		t.Fatalf("breaking a tool should send a sys message")
	}

	// Wearing the last one to break removes it entirely.
	p.Inventory[ItemStonePickaxe] = 1
	p.ToolWear[ItemStonePickaxe] = stonePick.Durability - 1
	w.wearTool(p, ItemStonePickaxe)
	if _, ok := p.Inventory[ItemStonePickaxe]; ok {
		t.Fatalf("the last broken tool should be removed from inventory")
	}

	// 5. Sword wear: a connecting swing wears the sword.
	sword := toolSpecs[ItemStoneSword]
	p.Inventory[ItemStoneSword] = 1
	p.ToolWear[ItemStoneSword] = 0
	if item, spec := bestToolItem(p, ToolSword); spec.DamageBonus > 0 {
		w.wearTool(p, item)
	}
	if p.ToolWear[ItemStoneSword] != 1 {
		t.Fatalf("a sword swing should wear the sword once, got %d", p.ToolWear[ItemStoneSword])
	}
	_ = sword

	t.Logf("M23 probe passed: stone tier + durability (wear, break, stack handoff)")
}
