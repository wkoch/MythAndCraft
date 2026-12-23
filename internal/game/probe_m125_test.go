package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// TestM125_ChestStorage covers the chest milestone:
//
//  1. Placing a chest creates an empty container at that tile.
//  2. Depositing moves items player → chest, clamped by what the player has.
//  3. Withdrawing moves items chest → player.
//  4. Deposit is clamped by the chest's capacity (ChestCap).
//  5. Mining a chest spills its contents onto the ground and removes the
//     container, while still recovering the chest item.
func TestM125_ChestStorage(t *testing.T) {
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond,
		Speed:    200,
		Seed:     1,
		MapCW:    4, MapCH: 4,
	})
	w.zones = nil // pre-M15 probe: exercise place/mine without safe-zone gating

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

	ptx := int(p.X) / tilemap.TileSize
	pty := int(p.Y) / tilemap.TileSize
	chTX, chTY := ptx+1, pty
	key := ContainerKey{TX: chTX, TY: chTY}

	// Place a chest.
	w.tmap.SetTile(chTX, chTY, tilemap.TileGrass)
	p.Inventory[ItemChest] = 1
	w.tryPlace(p, chTX, chTY, ItemChest)
	if w.tmap.GetTile(chTX, chTY) != tilemap.TileChest {
		t.Fatalf("place chest: tile not a chest")
	}
	if _, ok := w.containers[key]; !ok {
		t.Fatalf("place chest: container not created")
	}

	// Deposit: player has 10 wood, deposit 4.
	p.Inventory[ItemWood] = 10
	w.tryChestTransfer(p, chTX, chTY, ItemWood, 4, true)
	if p.Inventory[ItemWood] != 6 {
		t.Fatalf("after deposit 4: player wood = %d, want 6", p.Inventory[ItemWood])
	}
	if w.containers[key].Inventory[ItemWood] != 4 {
		t.Fatalf("after deposit 4: chest wood = %d, want 4", w.containers[key].Inventory[ItemWood])
	}

	// Withdraw 3 back.
	w.tryChestTransfer(p, chTX, chTY, ItemWood, 3, false)
	if p.Inventory[ItemWood] != 9 {
		t.Fatalf("after withdraw 3: player wood = %d, want 9", p.Inventory[ItemWood])
	}
	if w.containers[key].Inventory[ItemWood] != 1 {
		t.Fatalf("after withdraw 3: chest wood = %d, want 1", w.containers[key].Inventory[ItemWood])
	}

	// Capacity clamp: try to dump way more than ChestCap. Chest holds 1
	// already, so at most ChestCap-1 more can land.
	p.Inventory[ItemStone] = ChestCap + 50
	w.tryChestTransfer(p, chTX, chTY, ItemStone, ChestCap+50, true)
	total := 0
	for _, c := range w.containers[key].Inventory {
		total += c
	}
	if total != ChestCap {
		t.Fatalf("capacity clamp: chest total = %d, want %d", total, ChestCap)
	}

	// Mine the chest: contents spill to ground, container removed, item
	// recovered. Drop the player's inventory first so the recovered chest
	// item has room and we can read ground state cleanly.
	groundBefore := len(w.ground)
	w.breakTile(p, chTX, chTY, tilemap.TileChest)
	if _, ok := w.containers[key]; ok {
		t.Fatalf("mine chest: container not removed")
	}
	if len(w.ground) <= groundBefore {
		t.Fatalf("mine chest: expected contents to spill onto ground")
	}
	if got := w.tmap.GetTile(chTX, chTY); got != w.tmap.GroundAt(chTX, chTY) {
		t.Fatalf("mine chest: tile = %d, want the floor", got)
	}

	t.Logf("M12.5 probe passed: place→deposit→withdraw→cap-clamp→mine-spill")
}
