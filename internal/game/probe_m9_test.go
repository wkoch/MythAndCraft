package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// TestM9_LootXPProgression is the M9 probe: it drives the world by hand
// (no goroutines, no WS) so each phase can be asserted in isolation. It
// covers the full loot/XP/progression loop end-to-end:
//
//  1. Kill a slime → server awards XP and spawns a ground drop.
//  2. Drop auto-picks up when the player stands within
//     GroundItemPickupRadius.
//  3. Enough XP → level-up → MaxHP and AttackDamage scale.
//  4. Crafting a bandage consumes 3 gel and produces 1 bandage.
//  5. Using a bandage at reduced HP consumes the item and heals.
func TestM9_LootXPProgression(t *testing.T) {
	// Small deterministic world. No persister, no server — we call the
	// world's tick phases directly.
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond,
		Speed:    200,
		Seed:     1,
		MapCW:    4, MapCH: 4,
	})

	// Materialize chunks around spawn so tilemap.Move and mob injection
	// don't land on ungenerated tiles. The map's built-in spawn clearing
	// (radius 12 tiles) already guarantees grass around the centre.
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

	// Synchronously add a player (bypass the command channel).
	respCh := make(chan *Player, 1)
	joinCmd{params: JoinParams{}, resp: respCh}.apply(w)
	p := <-respCh

	// Sanity: fresh player starts at Lv1, full HP, no XP.
	if p.XP != 0 || p.Level() != 1 {
		t.Fatalf("expected fresh player XP=0 Lv=1, got xp=%d lv=%d", p.XP, p.Level())
	}
	if p.HP != PlayerMaxHP {
		t.Fatalf("expected HP=%d, got %d", PlayerMaxHP, p.HP)
	}

	startMaxHP := p.MaxHP()
	startAtk := p.AttackDamage()

	// Kill four slimes back to back. At LootXPSlime=5 per kill, four kills
	// = 20 XP exactly one level's worth. Each drop auto-picks up in the
	// same tick as the kill (slime dies at p.X+20, within 28-px pickup
	// radius), so we end up with 4 gels in inventory and Lv2.
	//
	// Note: we inject slimes with HP=1 so one swing kills them. The probe
	// drives ticks synchronously so the player's 400ms swing cooldown
	// never elapses between them — multi-swing kills would stall forever.
	for i := 0; i < 4; i++ {
		mob := injectSlimeAt(w, p.X+20, p.Y)
		mob.HP = 1
		p.NextAttackAt = time.Time{}
		mobTX := int(mob.X) / tilemap.TileSize
		mobTY := int(mob.Y) / tilemap.TileSize
		p.Input = Input{Seq: p.LastSeq + 1, Mine: true, MineX: mobTX, MineY: mobTY}
		p.LastSeq++
		killed := false
		for j := 0; j < 10; j++ {
			w.tick()
			if _, alive := w.mobs[mob.ID]; !alive {
				killed = true
				break
			}
		}
		if !killed {
			t.Fatalf("slime %d did not die within 10 ticks", i)
		}
	}

	// --- Assertion 1: XP + level scaling ---
	if p.XP != 4*LootXPSlime {
		t.Fatalf("expected XP=%d after 4 kills, got %d", 4*LootXPSlime, p.XP)
	}
	if p.Level() != 2 {
		t.Fatalf("expected level 2 after 4 kills, got %d", p.Level())
	}
	if p.MaxHP() != startMaxHP+HPPerLevel {
		t.Fatalf("expected MaxHP=%d at Lv2, got %d", startMaxHP+HPPerLevel, p.MaxHP())
	}
	if p.AttackDamage() != startAtk+DamagePerLevel {
		t.Fatalf("expected AttackDmg=%d at Lv2, got %d", startAtk+DamagePerLevel, p.AttackDamage())
	}

	// --- Assertion 2: loot picked up ---
	if p.Inventory[ItemSlimeGel] != 4 {
		t.Fatalf("expected 4 SlimeGel from 4 kills, got %d (ground=%d)",
			p.Inventory[ItemSlimeGel], len(w.ground))
	}
	if len(w.ground) != 0 {
		t.Fatalf("expected ground empty after auto-pickup, got %d items", len(w.ground))
	}

	// --- Assertion 3: craft bandage (3 gel → 1 bandage) ---
	craftCmd{id: p.ID, rid: 2}.apply(w)
	if p.Inventory[ItemBandage] != 1 {
		t.Fatalf("expected 1 bandage after craft, got %d", p.Inventory[ItemBandage])
	}
	if p.Inventory[ItemSlimeGel] != 1 {
		t.Fatalf("expected 1 gel remaining after craft, got %d", p.Inventory[ItemSlimeGel])
	}

	// --- Assertion 4: use bandage heals and is consumed ---
	p.HP = 10
	p.LastDamageAt = time.Now() // block regen so the heal is attributable
	useCmd{id: p.ID, item: ItemBandage}.apply(w)
	if p.Inventory[ItemBandage] != 0 {
		t.Fatalf("expected bandage consumed, still have %d", p.Inventory[ItemBandage])
	}
	effect, _ := ConsumableFor(ItemBandage)
	if p.HP != 10+effect.HealHP {
		t.Fatalf("expected HP=%d after bandage, got %d", 10+effect.HealHP, p.HP)
	}
	if p.HP > p.MaxHP() {
		t.Fatalf("HP %d exceeds MaxHP %d", p.HP, p.MaxHP())
	}

	// --- Assertion 5: overheal clamp ---
	// Fill inventory close to cap, craft to trigger overflow, verify the
	// excess output lands on the ground instead of silently disappearing.
	// Keep current items; top up SlimeGel to just under cap.
	current := inventoryTotal(p.Inventory)
	need := InventoryCap - current - 3 + 3 // fill to cap exactly
	if need > 0 {
		p.Inventory[ItemStone] = need
	}
	// Now force a craft that produces 1 bandage: inputs (3 gel) go out,
	// outputs (1 bandage) come in. Net change is 3→1 = -2 slots, so no
	// overflow — this path exercises the "craft with full bag" case.
	// We need 3 gel; we have 1. Top it up then re-tighten stone.
	p.Inventory[ItemSlimeGel] = 3
	p.Inventory[ItemStone] = InventoryCap - 3 // exactly at cap
	if inventoryTotal(p.Inventory) != InventoryCap {
		t.Fatalf("setup: expected inventory at cap, got %d", inventoryTotal(p.Inventory))
	}
	craftCmd{id: p.ID, rid: 2}.apply(w)
	if p.Inventory[ItemBandage] != 1 {
		t.Fatalf("expected 1 bandage from full-bag craft, got %d", p.Inventory[ItemBandage])
	}
	// Now force overflow: kill a slime while the bag is at cap.
	mobDrop := injectSlimeAt(w, p.X+20, p.Y)
	mobDrop.HP = 1
	p.NextAttackAt = time.Time{}
	mobTX := int(mobDrop.X) / tilemap.TileSize
	mobTY := int(mobDrop.Y) / tilemap.TileSize
	p.Input = Input{Seq: p.LastSeq + 1, Mine: true, MineX: mobTX, MineY: mobTY}
	p.LastSeq++
	// Fill to cap first so the upcoming drop must overflow.
	current = inventoryTotal(p.Inventory)
	if current < InventoryCap {
		p.Inventory[ItemStone] += InventoryCap - current
	}
	if inventoryTotal(p.Inventory) != InventoryCap {
		t.Fatalf("setup: inventory not exactly at cap before kill (got %d)", inventoryTotal(p.Inventory))
	}
	killed := false
	for j := 0; j < 10; j++ {
		w.tick()
		if _, alive := w.mobs[mobDrop.ID]; !alive {
			killed = true
			break
		}
	}
	if !killed {
		t.Fatalf("overflow-test slime did not die")
	}
	// Inventory was at cap, so the gel drop can't enter it. Since the kill
	// drops on-ground by design, it sits on the ground. Pickup also can't
	// grant because bag is full. Ground should have 1 item.
	if len(w.ground) != 1 {
		t.Fatalf("expected 1 ground item stuck due to full bag, got %d", len(w.ground))
	}
	if inventoryTotal(p.Inventory) != InventoryCap {
		t.Fatalf("expected inventory still at cap, got %d", inventoryTotal(p.Inventory))
	}

	t.Logf("M9 probe passed: xp=%d level=%d maxHP=%d atk=%d bag=%d/%d ground=%d",
		p.XP, p.Level(), p.MaxHP(), p.AttackDamage(),
		inventoryTotal(p.Inventory), InventoryCap, len(w.ground))
}

// injectSlimeAt spawns a MobSlime directly into the world, bypassing the
// organic spawn logic. Used so the probe doesn't have to wait on RNG.
func injectSlimeAt(w *World, x, y float64) *Mob {
	w.nextMobID++
	m := newMob(w.nextMobID, MobSlime, x, y)
	w.mobs[m.ID] = m
	return m
}
