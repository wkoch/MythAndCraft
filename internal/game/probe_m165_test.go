package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// TestM165_Hospital covers the paid-heal station:
//
//  1. A hospital tile is authored in town.
//  2. Healing near it restores HP and debits HealCostPerHP per point.
//  3. Healing is clamped by money (partial heal when broke).
//  4. Full HP, zero money, and being far away are all no-ops.
func TestM165_Hospital(t *testing.T) {
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond,
		Speed:    200,
		Seed:     1,
		MapCW:    8, MapCH: 8,
	})

	if len(w.hospitalTiles) == 0 {
		t.Fatalf("expected an authored hospital tile")
	}
	ht := w.hospitalTiles[0]
	if w.tmap.GetTile(ht[0], ht[1]) != tilemap.TileHospital {
		t.Fatalf("hospital tile not present at (%d,%d)", ht[0], ht[1])
	}

	respCh := make(chan *Player, 1)
	joinCmd{params: JoinParams{Name: "patient"}, resp: respCh}.apply(w)
	p := <-respCh
	p.X = float64(ht[0])*tilemap.TileSize + tilemap.TileSize/2
	p.Y = float64(ht[1])*tilemap.TileSize + tilemap.TileSize/2

	maxHP := p.MaxHP()

	// Full heal: 50 missing, 100 money → heal 50, cost 50.
	p.HP = maxHP - 50
	p.Money = 100
	w.tryHeal(p)
	if p.HP != maxHP {
		t.Fatalf("full heal: HP = %d, want %d", p.HP, maxHP)
	}
	if p.Money != 100-50*HealCostPerHP {
		t.Fatalf("full heal: money = %d, want %d", p.Money, 100-50*HealCostPerHP)
	}

	// Money clamp: 40 missing but only 20 money → heal 20.
	p.HP = maxHP - 40
	p.Money = 20
	w.tryHeal(p)
	if p.HP != maxHP-20 {
		t.Fatalf("partial heal: HP = %d, want %d", p.HP, maxHP-20)
	}
	if p.Money != 0 {
		t.Fatalf("partial heal: money = %d, want 0", p.Money)
	}

	// No money → no-op.
	p.HP = maxHP - 10
	p.Money = 0
	w.tryHeal(p)
	if p.HP != maxHP-10 {
		t.Fatalf("broke heal should be a no-op, HP = %d", p.HP)
	}

	// Full HP → no-op (money untouched).
	p.HP = maxHP
	p.Money = 50
	w.tryHeal(p)
	if p.Money != 50 {
		t.Fatalf("full-HP heal should not charge, money = %d", p.Money)
	}

	// Proximity gate: far away → no-op.
	p.HP = maxHP - 30
	p.Money = 100
	p.X += MarketReach * 4
	w.tryHeal(p)
	if p.HP != maxHP-30 || p.Money != 100 {
		t.Fatalf("healing away from hospital should be a no-op (HP=%d money=%d)", p.HP, p.Money)
	}

	t.Logf("M16.5 probe passed: heal debits+clamps, gated by proximity/HP/money")
}
