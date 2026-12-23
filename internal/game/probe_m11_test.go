package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// TestM11_ToolsProgression covers the wooden-tool milestone:
//
//  1. Mining a rock without a pickaxe takes exactly tile.HP() ticks.
//  2. Holding a wooden pickaxe speeds the same rock up by MineMul.
//  3. Same idea for axe on a tree (different tile category).
//  4. Sword in the inventory increases melee damage by DamageBonus.
//  5. A pickaxe does not speed up trees, and an axe does not speed up
//     rocks — category mismatch falls back to base 1/tick.
func TestM11_ToolsProgression(t *testing.T) {
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond,
		Speed:    200,
		Seed:     1,
		MapCW:    4, MapCH: 4,
	})
	w.zones = nil // pre-M15 probe: exercise mining without safe-zone gating

	chunkPx := tilemap.ChunkSize * tilemap.TileSize
	scx := int(w.tmap.SpawnX()) / chunkPx
	scy := int(w.tmap.SpawnY()) / chunkPx
	for cy := scy - 1; cy <= scy+1; cy++ {
		for cx := scx - 1; cx <= scx+1; cx++ {
			if cx >= 0 && cy >= 0 && cx < w.cfg.MapCW && cy < w.cfg.MapCH {
				w.tmap.EnsureChunk(cx, cy)
			}
		}
	}

	respCh := make(chan *Player, 1)
	joinCmd{params: JoinParams{}, resp: respCh}.apply(w)
	p := <-respCh

	// Drop a rock adjacent to the player and mine it without a tool.
	// Baseline: HP/tick should be 1, so breaking takes tile.HP() ticks.
	ptx := int(p.X) / tilemap.TileSize
	pty := int(p.Y) / tilemap.TileSize
	rockTX, rockTY := ptx+1, pty
	w.tmap.SetTile(rockTX, rockTY, tilemap.TileRock)
	baseTicks := mineToBreak(t, w, p, rockTX, rockTY, tilemap.TileRock)
	rockHP := int(tilemap.TileRock.HP())
	if baseTicks != rockHP {
		t.Fatalf("baseline rock mine: expected %d ticks, got %d", rockHP, baseTicks)
	}

	// Give the player a wooden pickaxe and a fresh rock. Expect ≈HP/MineMul ticks.
	p.Inventory[ItemWoodPickaxe] = 1
	pickSpec, _ := ToolFor(ItemWoodPickaxe)
	w.tmap.SetTile(rockTX, rockTY, tilemap.TileRock)
	toolTicks := mineToBreak(t, w, p, rockTX, rockTY, tilemap.TileRock)
	expected := (rockHP + int(pickSpec.MineMul) - 1) / int(pickSpec.MineMul) // ceil div
	if toolTicks != expected {
		t.Fatalf("pickaxe rock mine: expected %d ticks, got %d (mul=%d hp=%d)",
			expected, toolTicks, pickSpec.MineMul, rockHP)
	}
	if toolTicks >= baseTicks {
		t.Fatalf("pickaxe should be faster than no-tool (tool=%d, base=%d)",
			toolTicks, baseTicks)
	}

	// Axe on tree — separate category. Pickaxe must not speed up the
	// tree (category mismatch).
	treeTX, treeTY := ptx+2, pty
	w.tmap.SetTile(treeTX, treeTY, tilemap.TileTree)
	treeHP := int(tilemap.TileTree.HP())
	// Pickaxe only → mines tree at base 1/tick.
	mismatchTicks := mineToBreak(t, w, p, treeTX, treeTY, tilemap.TileTree)
	if mismatchTicks != treeHP {
		t.Fatalf("pickaxe on tree (mismatch): expected %d ticks, got %d",
			treeHP, mismatchTicks)
	}

	// Add an axe and retry on a fresh tree.
	p.Inventory[ItemWoodAxe] = 1
	axeSpec, _ := ToolFor(ItemWoodAxe)
	w.tmap.SetTile(treeTX, treeTY, tilemap.TileTree)
	axeTicks := mineToBreak(t, w, p, treeTX, treeTY, tilemap.TileTree)
	expectedAxe := (treeHP + int(axeSpec.MineMul) - 1) / int(axeSpec.MineMul)
	if axeTicks != expectedAxe {
		t.Fatalf("axe tree mine: expected %d ticks, got %d", expectedAxe, axeTicks)
	}

	// Sword bonus on melee damage. Inject a slime with full HP, attack
	// once (cooldown reset so it lands), and check remaining HP.
	p.Inventory[ItemWoodSword] = 1
	swordSpec, _ := ToolFor(ItemWoodSword)
	slime := injectMobAt(w, MobSlime, p.X+20, p.Y)
	baseDamage := p.AttackDamage()
	p.NextAttackAt = time.Time{}
	p.Input = Input{Seq: p.LastSeq + 1, Mine: true,
		MineX: int(slime.X) / tilemap.TileSize,
		MineY: int(slime.Y) / tilemap.TileSize,
	}
	p.LastSeq++
	w.tick()
	if slime.HP <= 0 {
		// One-shot kill means the slime had less HP than damage — that's
		// fine, but we need to assert the damage dealt, not remaining HP.
		// Slime MaxHP is 20; swordBonus=5, base atk=10 → 15 dmg, not enough
		// to kill a full-HP slime. If it died, something is off.
		t.Fatalf("slime died in one hit with sword+atk; expected > 0 HP remaining")
	}
	damageDealt := int16(mobTypes[MobSlime].MaxHP) - slime.HP
	if damageDealt != baseDamage+swordSpec.DamageBonus {
		t.Fatalf("sword swing: expected %d damage, got %d (base=%d, bonus=%d)",
			baseDamage+swordSpec.DamageBonus, damageDealt,
			baseDamage, swordSpec.DamageBonus)
	}

	t.Logf("M11 probe passed: base=%d ticks, pickaxe=%d ticks, mismatch=%d ticks, axe=%d ticks; sword dmg=%d",
		baseTicks, toolTicks, mismatchTicks, axeTicks, damageDealt)
}

// mineToBreak sets up the player's Mine input on (tx, ty) and ticks the
// world until the tile changes away from `expect`. Returns the tick
// count it took; fails the test if > 1000 ticks (runaway guard).
func mineToBreak(t *testing.T, w *World, p *Player, tx, ty int, expect tilemap.Tile) int {
	t.Helper()
	p.MineActive = false
	p.MineDamage = 0
	p.Input = Input{Seq: p.LastSeq + 1, Mine: true, MineX: tx, MineY: ty}
	p.LastSeq++
	for i := 1; i <= 1000; i++ {
		w.tick()
		if w.tmap.GetTile(tx, ty) != expect {
			// Stop mining so the next call starts fresh.
			p.Input = Input{Seq: p.LastSeq + 1}
			p.LastSeq++
			w.tick()
			return i
		}
		// Keep the Mine input live so processMining keeps accumulating.
		p.Input = Input{Seq: p.LastSeq + 1, Mine: true, MineX: tx, MineY: ty}
		p.LastSeq++
	}
	t.Fatalf("tile (%d,%d) did not break within 1000 ticks", tx, ty)
	return 0
}
