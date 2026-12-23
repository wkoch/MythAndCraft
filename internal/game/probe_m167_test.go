package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// houseZone returns the first ZoneHouse, for positioning the player.
func firstHouse(w *World) *Zone {
	for _, z := range w.zones {
		if z.Type == ZoneHouse {
			return z
		}
	}
	return nil
}

// TestM167_Houses covers claimable house ownership:
//
//  1. HouseCount house zones are authored, all unowned.
//  2. A named player standing in an unowned house can claim it.
//  3. After claiming, only the owner can edit inside; others can't.
//  4. One house per player: claiming a second is rejected.
//  5. Anonymous players can't claim.
//  6. ApplyHouseOwners restores ownership by ID.
func TestM167_Houses(t *testing.T) {
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 8, MapCH: 8,
	})

	houses := 0
	for _, z := range w.zones {
		if z.Type == ZoneHouse {
			houses++
			if z.Owner != "" {
				t.Fatalf("house %d should start unowned", z.ID)
			}
		}
	}
	if houses != HouseCount {
		t.Fatalf("expected %d houses, got %d", HouseCount, houses)
	}

	h := firstHouse(w)
	inHouseX := float64(h.MinTX)*tilemap.TileSize + tilemap.TileSize/2
	inHouseY := float64(h.MinTY)*tilemap.TileSize + tilemap.TileSize/2

	respCh := make(chan *Player, 1)
	joinCmd{params: JoinParams{Name: "owner"}, resp: respCh}.apply(w)
	p := <-respCh
	p.X, p.Y = inHouseX, inHouseY

	// Before claiming, the owner-only zone blocks edits.
	if w.canEditTile(p, h.MinTX, h.MinTY) {
		t.Fatalf("unowned house should block edits")
	}

	w.tryClaim(p)
	if h.Owner != "owner" {
		t.Fatalf("claim failed: owner = %q", h.Owner)
	}
	// Now the owner can edit inside, others cannot.
	if !w.canEditTile(p, h.MinTX, h.MinTY) {
		t.Fatalf("owner should edit own house")
	}
	other := &Player{Name: "intruder"}
	if w.canEditTile(other, h.MinTX, h.MinTY) {
		t.Fatalf("non-owner must not edit a claimed house")
	}

	// One house per player: move into a second unowned house, claim fails.
	var second *Zone
	for _, z := range w.zones {
		if z.Type == ZoneHouse && z.Owner == "" {
			second = z
			break
		}
	}
	p.X = float64(second.MinTX)*tilemap.TileSize + tilemap.TileSize/2
	p.Y = float64(second.MinTY)*tilemap.TileSize + tilemap.TileSize/2
	w.tryClaim(p)
	if second.Owner != "" {
		t.Fatalf("one house per player: second claim should fail, owner=%q", second.Owner)
	}

	// Anonymous can't claim.
	anon := &Player{Name: "", X: p.X, Y: p.Y}
	w.tryClaim(anon)
	if second.Owner != "" {
		t.Fatalf("anonymous claim should fail")
	}

	// ApplyHouseOwners restores by ID.
	w2 := NewWorld(Config{TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 8, MapCH: 8})
	w2.ApplyHouseOwners(map[int]string{h.ID: "restored"})
	for _, z := range w2.zones {
		if z.ID == h.ID && z.Type == ZoneHouse && z.Owner != "restored" {
			t.Fatalf("ApplyHouseOwners didn't restore house %d (owner=%q)", h.ID, z.Owner)
		}
	}

	t.Logf("M16.7 probe passed: %d houses, claim+owner-edit+one-per-player+restore", houses)
}
