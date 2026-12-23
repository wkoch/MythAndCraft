package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// firstFarm returns the first ZoneFarm, for positioning the player.
func firstFarm(w *World) *Zone {
	for _, z := range w.zones {
		if z.Type == ZoneFarm {
			return z
		}
	}
	return nil
}

// TestM17_Farms covers purchasable farm ownership:
//
//  1. FarmCount farm zones are authored, all unowned.
//  2. A broke player standing in a farm can't buy it.
//  3. A funded named player buys it; money is deducted by FarmPrice.
//  4. After buying, only the owner edits inside; others can't.
//  5. One farm per player: buying a second is rejected (and not charged).
//  6. Anonymous players can't buy.
//  7. ApplyFarmOwners restores ownership by ID.
func TestM17_Farms(t *testing.T) {
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 16, MapCH: 16,
	})

	farms := 0
	for _, z := range w.zones {
		if z.Type == ZoneFarm {
			farms++
			if z.Owner != "" {
				t.Fatalf("farm %d should start unowned", z.ID)
			}
		}
	}
	if farms != FarmCount {
		t.Fatalf("expected %d farms, got %d", FarmCount, farms)
	}

	f := firstFarm(w)
	inFarmX := float64(f.MinTX)*tilemap.TileSize + tilemap.TileSize/2
	inFarmY := float64(f.MinTY)*tilemap.TileSize + tilemap.TileSize/2

	respCh := make(chan *Player, 1)
	joinCmd{params: JoinParams{Name: "owner"}, resp: respCh}.apply(w)
	p := <-respCh
	p.X, p.Y = inFarmX, inFarmY

	// Unowned farm blocks edits before purchase.
	if w.canEditTile(p, f.MinTX, f.MinTY) {
		t.Fatalf("unowned farm should block edits")
	}

	// Broke: no money, purchase must fail and not set an owner.
	p.Money = FarmPrice - 1
	w.tryBuyFarm(p)
	if f.Owner != "" {
		t.Fatalf("broke player should not buy farm, owner=%q", f.Owner)
	}
	if p.Money != FarmPrice-1 {
		t.Fatalf("failed purchase must not charge: money=%d", p.Money)
	}

	// Funded: purchase succeeds, money drops by exactly FarmPrice.
	p.Money = FarmPrice + 5
	w.tryBuyFarm(p)
	if f.Owner != "owner" {
		t.Fatalf("purchase failed: owner=%q", f.Owner)
	}
	if p.Money != 5 {
		t.Fatalf("expected money 5 after purchase, got %d", p.Money)
	}

	// Owner edits inside; others cannot.
	if !w.canEditTile(p, f.MinTX, f.MinTY) {
		t.Fatalf("owner should edit own farm")
	}
	other := &Player{Name: "intruder"}
	if w.canEditTile(other, f.MinTX, f.MinTY) {
		t.Fatalf("non-owner must not edit a bought farm")
	}

	// One farm per player: move into a second unowned farm, buy fails.
	var second *Zone
	for _, z := range w.zones {
		if z.Type == ZoneFarm && z.Owner == "" {
			second = z
			break
		}
	}
	p.X = float64(second.MinTX)*tilemap.TileSize + tilemap.TileSize/2
	p.Y = float64(second.MinTY)*tilemap.TileSize + tilemap.TileSize/2
	p.Money = FarmPrice + 100
	w.tryBuyFarm(p)
	if second.Owner != "" {
		t.Fatalf("one farm per player: second buy should fail, owner=%q", second.Owner)
	}
	if p.Money != FarmPrice+100 {
		t.Fatalf("rejected second buy must not charge: money=%d", p.Money)
	}

	// Anonymous can't buy.
	anon := &Player{Name: "", X: p.X, Y: p.Y, Money: FarmPrice}
	w.tryBuyFarm(anon)
	if second.Owner != "" {
		t.Fatalf("anonymous buy should fail")
	}

	// ApplyFarmOwners restores by ID.
	w2 := NewWorld(Config{TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 16, MapCH: 16})
	w2.ApplyFarmOwners(map[int]string{f.ID: "restored"})
	for _, z := range w2.zones {
		if z.ID == f.ID && z.Type == ZoneFarm && z.Owner != "restored" {
			t.Fatalf("ApplyFarmOwners didn't restore farm %d (owner=%q)", f.ID, z.Owner)
		}
	}

	t.Logf("M17 probe passed: %d farms, buy+charge+owner-edit+one-per-player+restore", farms)
}
