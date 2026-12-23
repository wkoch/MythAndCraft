package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// TestM12_Structures covers the functional-structures milestone:
//
//  1. Placing a door from inventory yields a closed (solid) door and
//     consumes the item.
//  2. Interacting toggles the door: closed → open (non-solid) → closed.
//  3. A door cannot be closed while a player stands in its tile.
//  4. Placing a bed (a non-solid placeable) succeeds.
//  5. Interacting with a bed sets the player's personal spawn point, and
//     respawning after death teleports them to the bed, not the map center.
func TestM12_Structures(t *testing.T) {
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond,
		Speed:    200,
		Seed:     1,
		MapCW:    4, MapCH: 4,
	})
	w.zones = nil // pre-M15 probe: exercise place/interact without safe-zone gating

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

	// --- Doors ---
	doorTX, doorTY := ptx+1, pty
	w.tmap.SetTile(doorTX, doorTY, tilemap.TileGrass)
	p.Inventory[ItemDoor] = 1
	w.tryPlace(p, doorTX, doorTY, ItemDoor)
	if got := w.tmap.GetTile(doorTX, doorTY); got != tilemap.TileDoorClosed {
		t.Fatalf("place door: expected TileDoorClosed, got %v", got)
	}
	if !w.tmap.GetTile(doorTX, doorTY).IsSolid() {
		t.Fatalf("closed door should be solid")
	}
	if p.Inventory[ItemDoor] != 0 {
		t.Fatalf("place door: item not consumed (have %d)", p.Inventory[ItemDoor])
	}

	// Open.
	w.tryInteract(p, doorTX, doorTY)
	if got := w.tmap.GetTile(doorTX, doorTY); got != tilemap.TileDoorOpen {
		t.Fatalf("interact open: expected TileDoorOpen, got %v", got)
	}
	if w.tmap.GetTile(doorTX, doorTY).IsSolid() {
		t.Fatalf("open door should be non-solid")
	}

	// Close.
	w.tryInteract(p, doorTX, doorTY)
	if got := w.tmap.GetTile(doorTX, doorTY); got != tilemap.TileDoorClosed {
		t.Fatalf("interact close: expected TileDoorClosed, got %v", got)
	}

	// Cannot close a door while a player stands in its tile: open it, move
	// the player onto the door tile, try to close — should stay open.
	w.tryInteract(p, doorTX, doorTY) // open again
	savedX, savedY := p.X, p.Y
	p.X = float64(doorTX)*tilemap.TileSize + tilemap.TileSize/2
	p.Y = float64(doorTY)*tilemap.TileSize + tilemap.TileSize/2
	w.tryInteract(p, doorTX, doorTY)
	if got := w.tmap.GetTile(doorTX, doorTY); got != tilemap.TileDoorOpen {
		t.Fatalf("close-on-player: door should stay open, got %v", got)
	}
	p.X, p.Y = savedX, savedY
	w.tryInteract(p, doorTX, doorTY) // now closes fine
	if got := w.tmap.GetTile(doorTX, doorTY); got != tilemap.TileDoorClosed {
		t.Fatalf("close after stepping off: expected closed, got %v", got)
	}

	// --- Bed + personal spawn ---
	bedTX, bedTY := ptx, pty+1
	w.tmap.SetTile(bedTX, bedTY, tilemap.TileGrass)
	p.Inventory[ItemBed] = 1
	w.tryPlace(p, bedTX, bedTY, ItemBed)
	if got := w.tmap.GetTile(bedTX, bedTY); got != tilemap.TileBed {
		t.Fatalf("place bed: expected TileBed, got %v", got)
	}
	if w.tmap.GetTile(bedTX, bedTY).IsSolid() {
		t.Fatalf("bed should be non-solid (walkable)")
	}

	w.tryInteract(p, bedTX, bedTY)
	if !p.HasSpawn {
		t.Fatalf("interact bed: HasSpawn should be true")
	}
	wantX := float64(bedTX)*tilemap.TileSize + tilemap.TileSize/2
	wantY := float64(bedTY)*tilemap.TileSize + tilemap.TileSize/2
	if p.SpawnX != wantX || p.SpawnY != wantY {
		t.Fatalf("bed spawn: expected (%.0f,%.0f), got (%.0f,%.0f)", wantX, wantY, p.SpawnX, p.SpawnY)
	}

	// Kill and respawn — should land on the bed, not map center.
	p.HP = 0
	w.respawnDead()
	if p.X != wantX || p.Y != wantY {
		t.Fatalf("respawn at bed: expected (%.0f,%.0f), got (%.0f,%.0f)", wantX, wantY, p.X, p.Y)
	}
	if p.HP != p.MaxHP() {
		t.Fatalf("respawn HP: expected %d, got %d", p.MaxHP(), p.HP)
	}

	t.Logf("M12 probe passed: door toggle + bed personal spawn at (%.0f,%.0f)", wantX, wantY)
}
