package game

import (
	"testing"
	"time"
)

// TestSell_ShopTxPath drives the exact server path a sell click takes:
// shopTxCmd{buy:false} → trySell. Confirms money up + inventory down.
func TestSell_ShopTxPath(t *testing.T) {
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 16, MapCH: 16,
	})
	respCh := make(chan *Player, 1)
	joinCmd{params: JoinParams{Name: "seller"}, resp: respCh}.apply(w)
	p := <-respCh
	p.Outbound = make(chan []byte, 16)

	p.Inventory[ItemWood] = 5
	p.Money = 0

	// Exact path of a sell button: shop_tx with buy=false.
	shopTxCmd{id: p.ID, item: ItemWood, count: 5, buy: false}.apply(w)

	price := sellPrices[ItemWood]
	if p.Money != 5*price {
		t.Fatalf("sell should credit %d, got money=%d", 5*price, p.Money)
	}
	if p.Inventory[ItemWood] != 0 {
		t.Fatalf("sell should consume the stack, left=%d", p.Inventory[ItemWood])
	}

	// Selling something not in sellPrices is a no-op (e.g. a tool).
	p.Inventory[ItemWoodPickaxe] = 1
	before := p.Money
	shopTxCmd{id: p.ID, item: ItemWoodPickaxe, count: 1, buy: false}.apply(w)
	if p.Money != before || p.Inventory[ItemWoodPickaxe] != 1 {
		t.Fatalf("unsellable item should not sell")
	}

	t.Logf("sell path ok: wood sold for %d", 5*price)
}
