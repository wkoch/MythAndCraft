package game

import (
	"testing"
	"time"
)

// TestM14_SellEconomy covers the money + sell primitive:
//
//  1. Selling items removes them and credits money at the table price.
//  2. Selling more than owned is clamped to the stock.
//  3. Unsellable items (no price) are a silent no-op.
//  4. Money starts at zero and accumulates across sales.
func TestM14_SellEconomy(t *testing.T) {
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond,
		Speed:    200,
		Seed:     1,
		MapCW:    4, MapCH: 4,
	})

	respCh := make(chan *Player, 1)
	joinCmd{params: JoinParams{}, resp: respCh}.apply(w)
	p := <-respCh

	if p.Money != 0 {
		t.Fatalf("new player should start with 0 money, got %d", p.Money)
	}

	woodPrice, ok := SellPrice(ItemWood)
	if !ok || woodPrice <= 0 {
		t.Fatalf("wood should be sellable with positive price")
	}

	// Sell 4 of 10 wood.
	p.Inventory[ItemWood] = 10
	w.trySell(p, ItemWood, 4)
	if p.Inventory[ItemWood] != 6 {
		t.Fatalf("after sell 4: wood = %d, want 6", p.Inventory[ItemWood])
	}
	if p.Money != 4*woodPrice {
		t.Fatalf("after sell 4: money = %d, want %d", p.Money, 4*woodPrice)
	}

	// Sell more than owned → clamp to 6 remaining.
	w.trySell(p, ItemWood, 100)
	if _, still := p.Inventory[ItemWood]; still {
		t.Fatalf("after overselling: wood stack should be gone")
	}
	if p.Money != 10*woodPrice {
		t.Fatalf("after overselling: money = %d, want %d", p.Money, 10*woodPrice)
	}

	// Unsellable item (a crafted door) is a no-op.
	if _, sellable := SellPrice(ItemDoor); sellable {
		t.Fatalf("door should not be sellable in M14")
	}
	moneyBefore := p.Money
	p.Inventory[ItemDoor] = 2
	w.trySell(p, ItemDoor, 2)
	if p.Money != moneyBefore || p.Inventory[ItemDoor] != 2 {
		t.Fatalf("selling unsellable item changed state: money=%d door=%d", p.Money, p.Inventory[ItemDoor])
	}

	t.Logf("M14 probe passed: money=%d after selling 10 wood @ %d", p.Money, woodPrice)
}
