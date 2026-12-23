package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// TestM10_MobVariety drives the expanded mob registry end-to-end:
//
//  1. Wolf kill → WolfPelt + LootXPWolf.
//  2. Ogre kill → OgreHeart + LootXPOgre.
//  3. Skeleton fires a projectile at the player; when it lands, the
//     player takes damage equal to the skeleton's Damage.
//
// Each kill uses HP=1 so we don't have to wait on the 400ms player
// swing cooldown, same shortcut as the M9 probe.
func TestM10_MobVariety(t *testing.T) {
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond,
		Speed:    200,
		Seed:     1,
		MapCW:    4, MapCH: 4,
	})

	// Materialize chunks around spawn so collision + projectile terrain
	// checks don't land on ungenerated tiles.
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

	// Pre-M16 probe: clear authored town fixtures so the solid market tile
	// near spawn doesn't absorb the skeleton's projectile mid-flight.
	w.zones = nil
	for _, m := range w.marketTiles {
		w.tmap.SetTile(m[0], m[1], tilemap.TileGrass)
	}
	w.marketTiles = nil

	respCh := make(chan *Player, 1)
	joinCmd{params: JoinParams{}, resp: respCh}.apply(w)
	p := <-respCh

	// --- 1. Wolf kill ---
	wolf := injectMobAt(w, MobWolf, p.X+20, p.Y)
	wolf.HP = 1
	p.NextAttackAt = time.Time{}
	p.Input = Input{Seq: p.LastSeq + 1, Mine: true,
		MineX: int(wolf.X) / tilemap.TileSize,
		MineY: int(wolf.Y) / tilemap.TileSize,
	}
	p.LastSeq++
	killTicks(t, w, wolf.ID, "wolf")
	if p.Inventory[ItemWolfPelt] != 1 {
		t.Fatalf("expected 1 wolf pelt, got %d", p.Inventory[ItemWolfPelt])
	}
	if p.XP < LootXPWolf {
		t.Fatalf("expected XP ≥ %d after wolf, got %d", LootXPWolf, p.XP)
	}

	// --- 2. Ogre kill ---
	// Burn the accumulated XP into a known starting point for the ogre
	// delta check — XP at Level() boundary doesn't matter for the delta.
	xpBefore := p.XP
	ogre := injectMobAt(w, MobOgre, p.X+20, p.Y)
	ogre.HP = 1
	p.NextAttackAt = time.Time{}
	p.Input = Input{Seq: p.LastSeq + 1, Mine: true,
		MineX: int(ogre.X) / tilemap.TileSize,
		MineY: int(ogre.Y) / tilemap.TileSize,
	}
	p.LastSeq++
	killTicks(t, w, ogre.ID, "ogre")
	if p.Inventory[ItemOgreHeart] != 1 {
		t.Fatalf("expected 1 ogre heart, got %d", p.Inventory[ItemOgreHeart])
	}
	if p.XP-xpBefore != LootXPOgre {
		t.Fatalf("expected +%d XP from ogre kill, got +%d", LootXPOgre, p.XP-xpBefore)
	}

	// --- 3. Skeleton projectile hits player ---
	// Reset the player's swing cooldown and clear input so we don't
	// re-attack; we just want to stand there and let the skeleton shoot.
	p.Input = Input{}
	p.HP = p.MaxHP()
	hpBefore := p.HP
	sk := injectMobAt(w, MobSkeleton, p.X+150, p.Y)
	sk.NextAttackAt = time.Time{} // fire immediately

	// Run ticks until the player takes damage or we bail out. The
	// projectile travels at ProjectileSpeed=260 over ~150px, ≈0.58s ≈
	// 12 ticks of 50ms. Give extra headroom for movement.
	got := false
	for i := 0; i < 40; i++ {
		w.tick()
		if p.HP < hpBefore {
			got = true
			break
		}
	}
	if !got {
		t.Fatalf("skeleton projectile never hit player within budget (hp=%d)", p.HP)
	}
	spec, _ := MobSpec(MobSkeleton)
	if hpBefore-p.HP < spec.Damage {
		t.Fatalf("expected ≥%d damage from skeleton shot, got %d",
			spec.Damage, hpBefore-p.HP)
	}

	t.Logf("M10 probe passed: wolfPelt=%d boneDrop=%d heart=%d xp=%d level=%d hp=%d/%d",
		p.Inventory[ItemWolfPelt], p.Inventory[ItemBone], p.Inventory[ItemOgreHeart],
		p.XP, p.Level(), p.HP, p.MaxHP())
}

// injectMobAt spawns a mob of the given kind directly into the world.
// Mirrors injectSlimeAt but parameterized.
func injectMobAt(w *World, kind MobType, x, y float64) *Mob {
	w.nextMobID++
	m := newMob(w.nextMobID, kind, x, y)
	w.mobs[m.ID] = m
	return m
}

// killTicks spins ticks until `id` is no longer in w.mobs, or fails the
// test after 10 attempts. The player must already have a Mine input
// targeting the mob's tile and HP=1 set.
func killTicks(t *testing.T, w *World, id uint32, label string) {
	t.Helper()
	for j := 0; j < 10; j++ {
		w.tick()
		if _, alive := w.mobs[id]; !alive {
			return
		}
	}
	t.Fatalf("%s did not die within 10 ticks", label)
}
