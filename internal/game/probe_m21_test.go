package game

import (
	"testing"
	"time"
)

// TestM21_Vehicles covers mounting + speed multipliers:
//
//  1. EffectiveSpeed is the base on foot, base×mult while mounted.
//  2. tryToggleMount mounts an owned vehicle and dismounts on a second call.
//  3. With no vehicle owned, mounting is a no-op.
//  4. Mounting picks the fastest owned vehicle.
//  5. Economy: all vehicles are buyable.
func TestM21_Vehicles(t *testing.T) {
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 16, MapCH: 16,
	})

	respCh := make(chan *Player, 1)
	joinCmd{params: JoinParams{Name: "rider"}, resp: respCh}.apply(w)
	p := <-respCh
	base := p.Speed

	// 1 + 3. On foot, EffectiveSpeed == base; mounting with nothing owned
	// stays on foot.
	if p.EffectiveSpeed() != base {
		t.Fatalf("on foot EffectiveSpeed should be base %v, got %v", base, p.EffectiveSpeed())
	}
	w.tryToggleMount(p)
	if p.Vehicle != VehicleNone {
		t.Fatalf("mounting with no vehicle owned should be a no-op")
	}

	// 2. Own a horse → mount → speed scales; toggle → dismount.
	p.Inventory[ItemHorse] = 1
	w.tryToggleMount(p)
	if p.Vehicle != VehicleHorse {
		t.Fatalf("should mount the owned horse, got vehicle %d", p.Vehicle)
	}
	horseMult := speedMultFor(VehicleHorse)
	if p.EffectiveSpeed() != base*horseMult {
		t.Fatalf("mounted speed should be base×%v=%v, got %v", horseMult, base*horseMult, p.EffectiveSpeed())
	}
	if p.EffectiveSpeed() <= base {
		t.Fatalf("a mount must be faster than on foot")
	}
	w.tryToggleMount(p)
	if p.Vehicle != VehicleNone {
		t.Fatalf("second toggle should dismount, got vehicle %d", p.Vehicle)
	}
	if p.EffectiveSpeed() != base {
		t.Fatalf("dismounted speed should revert to base")
	}

	// 4. Own horse + car → mounting picks the fastest (car).
	p.Inventory[ItemCar] = 1
	w.tryToggleMount(p)
	if p.Vehicle != VehicleCar {
		t.Fatalf("should mount the fastest owned vehicle (car), got %d", p.Vehicle)
	}
	if speedMultFor(VehicleCar) <= speedMultFor(VehicleHorse) {
		t.Fatalf("car should be faster than horse")
	}

	// 5. Economy.
	for _, it := range []ItemID{ItemHorse, ItemMoto, ItemCar} {
		if _, ok := BuyPrice(it); !ok {
			t.Fatalf("vehicle item %d should be buyable", it)
		}
	}
	// Vehicle prices escalate with speed.
	hp, _ := BuyPrice(ItemHorse)
	mp, _ := BuyPrice(ItemMoto)
	cp, _ := BuyPrice(ItemCar)
	if !(hp < mp && mp < cp) {
		t.Fatalf("vehicle prices should escalate: horse=%d moto=%d car=%d", hp, mp, cp)
	}

	t.Logf("M21 probe passed: mount/dismount + speed mult + best-vehicle + econ")
}
