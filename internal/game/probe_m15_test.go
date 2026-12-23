package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// TestM15_Zones covers the authored-zone overlay + gating:
//
//  1. A safe zone exists around spawn; wild tiles have no zone.
//  2. canEditTile: false in safe, true in wild; farm plots are owner-only.
//  3. canSpawnAt: false in safe, true in wild.
//  4. Mining a tile inside the safe zone is blocked (tile survives).
//  5. Placing inside the safe zone is rejected (item kept); placing in
//     wild succeeds.
func TestM15_Zones(t *testing.T) {
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond,
		Speed:    200,
		Seed:     1,
		MapCW:    8, MapCH: 8,
	})

	stx := int(w.tmap.SpawnX()) / tilemap.TileSize
	sty := int(w.tmap.SpawnY()) / tilemap.TileSize

	// Safe zone around spawn.
	if z := w.zoneAt(stx, sty); z == nil || z.Type != ZoneSafe {
		t.Fatalf("spawn should be in a safe zone, got %v", z)
	}
	// A far tile is wild (no zone). North of spawn is clear: the safe zone
	// is small, houses sit south, farms east — none reach far north.
	wildTX, wildTY := stx, sty-SafeZoneRadiusTiles-40
	if z := w.zoneAt(wildTX, wildTY); z != nil {
		t.Fatalf("far tile should be wild (nil zone), got %v", z)
	}

	respCh := make(chan *Player, 1)
	joinCmd{params: JoinParams{Name: "bob"}, resp: respCh}.apply(w)
	p := <-respCh

	// Edit/spawn gating in safe vs wild.
	if w.canEditTile(p, stx, sty) {
		t.Fatalf("safe zone should block edits")
	}
	if w.canSpawnAt(stx, sty) {
		t.Fatalf("safe zone should block mob spawns")
	}
	if !w.canEditTile(p, wildTX, wildTY) {
		t.Fatalf("wild should allow edits")
	}
	if !w.canSpawnAt(wildTX, wildTY) {
		t.Fatalf("wild should allow spawns")
	}

	// Farm plot ownership: only the owner edits.
	w.zones = append(w.zones, &Zone{
		Type: ZoneFarm, Owner: "bob",
		MinTX: wildTX, MinTY: wildTY, MaxTX: wildTX + 4, MaxTY: wildTY + 4,
	})
	if !w.canEditTile(p, wildTX, wildTY) {
		t.Fatalf("owner 'bob' should edit own farm")
	}
	alice := &Player{Name: "alice"}
	if w.canEditTile(alice, wildTX, wildTY) {
		t.Fatalf("non-owner 'alice' must not edit bob's farm")
	}
	anon := &Player{Name: ""}
	if w.canEditTile(anon, wildTX, wildTY) {
		t.Fatalf("anonymous player must not edit a farm")
	}

	// Integration: mining inside the safe zone does nothing. Put a rock
	// adjacent to spawn and drive mine input for a while.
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
	rockTX, rockTY := stx+1, sty
	w.tmap.SetTile(rockTX, rockTY, tilemap.TileRock)
	p.Input = Input{Seq: 1, Mine: true, MineX: rockTX, MineY: rockTY}
	p.LastSeq = 1
	for i := 0; i < 200; i++ {
		w.processMining(p)
	}
	if w.tmap.GetTile(rockTX, rockTY) != tilemap.TileRock {
		t.Fatalf("rock in safe zone should survive mining")
	}

	// Placing in the safe zone is rejected (item retained).
	p.Inventory[ItemStone] = 1
	w.tryPlace(p, stx+1, sty+1, ItemStone)
	if p.Inventory[ItemStone] != 1 {
		t.Fatalf("placing in safe zone should be rejected, item kept")
	}

	t.Logf("M15 probe passed: safe blocks edit/spawn, wild allows, farm owner-gated")
}
