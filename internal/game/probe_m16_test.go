package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// TestM16_Market covers the town market:
//
//  1. A market tile is authored near spawn.
//  2. Buying near the market debits money and grants the item.
//  3. Buying is clamped by affordability (money / price).
//  4. Buying far from any market is a no-op (proximity gate).
//  5. Selling through the shop path credits money (reuses M14 prices).
func TestM16_Market(t *testing.T) {
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond,
		Speed:    200,
		Seed:     1,
		MapCW:    8, MapCH: 8,
	})

	if len(w.marketTiles) == 0 {
		t.Fatalf("expected an authored market tile")
	}
	mt := w.marketTiles[0]
	if w.tmap.GetTile(mt[0], mt[1]) != tilemap.TileMarket {
		t.Fatalf("market tile not present at (%d,%d)", mt[0], mt[1])
	}

	respCh := make(chan *Player, 1)
	joinCmd{params: JoinParams{Name: "buyer"}, resp: respCh}.apply(w)
	p := <-respCh

	// Stand on the market tile's center so proximity passes.
	p.X = float64(mt[0])*tilemap.TileSize + tilemap.TileSize/2
	p.Y = float64(mt[1])*tilemap.TileSize + tilemap.TileSize/2

	bandPrice, ok := BuyPrice(ItemBandage)
	if !ok {
		t.Fatalf("bandage should be in the buy catalog")
	}

	// Buy 2 bandages.
	p.Money = bandPrice * 5
	w.tryBuy(p, ItemBandage, 2)
	if p.Inventory[ItemBandage] != 2 {
		t.Fatalf("after buy 2: bandages = %d, want 2", p.Inventory[ItemBandage])
	}
	if p.Money != bandPrice*3 {
		t.Fatalf("after buy 2: money = %d, want %d", p.Money, bandPrice*3)
	}

	// Affordability clamp: only 3 left → buying 10 grants 3.
	w.tryBuy(p, ItemBandage, 10)
	if p.Inventory[ItemBandage] != 5 {
		t.Fatalf("affordability clamp: bandages = %d, want 5", p.Inventory[ItemBandage])
	}
	if p.Money != 0 {
		t.Fatalf("affordability clamp: money = %d, want 0", p.Money)
	}

	// Proximity gate: move far away, buying is a no-op.
	p.Money = bandPrice * 5
	p.X += MarketReach * 4
	w.tryBuy(p, ItemBandage, 1)
	if p.Inventory[ItemBandage] != 5 || p.Money != bandPrice*5 {
		t.Fatalf("buying away from market should be a no-op (bandages=%d money=%d)",
			p.Inventory[ItemBandage], p.Money)
	}

	// Shop sell path credits money (reuses M14 sell prices).
	woodSell, _ := SellPrice(ItemWood)
	p.Inventory[ItemWood] = 4
	moneyBefore := p.Money
	w.trySell(p, ItemWood, 4)
	if p.Money != moneyBefore+4*woodSell {
		t.Fatalf("shop sell: money = %d, want %d", p.Money, moneyBefore+4*woodSell)
	}

	t.Logf("M16 probe passed: buy debits+clamps, proximity-gated, sell credits")
}
