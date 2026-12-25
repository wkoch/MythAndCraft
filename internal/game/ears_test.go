package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
)

// Blows, bites and falls are told to everyone who could hear them, and to nobody
// else.
func TestBlowsAreHeardAround(t *testing.T) {
	w := testWorld()
	near, far := newcomer(w, "perto"), newcomer(w, "longe")
	near.X, near.Y = tileCenter(700, 700)
	far.X, far.Y = near.X+blowReach+200, near.Y
	heard := func(p *Player) map[string]int {
		out := map[string]int{}
		for _, m := range said(p, proto.TypeEffect) {
			n, _ := m["n"].(float64)
			out[m["kind"].(string)] = int(n) + 1
		}
		return out
	}
	heard(near)
	heard(far)
	now := time.Now()
	wolf := w.addMob(MobWolf, near.X+20, near.Y)
	wolf.HP = 5
	w.tickMeleeMob(wolf, mobTypes[MobWolf], near, -20, 0, 20, 0.05, now)
	if got := heard(near); got["claw"] != int(MobWolf)+1 {
		t.Errorf("who is bitten hears %v", got)
	}
	near.Inventory[ItemSteelSword] = 1
	near.Input.Mine = true
	near.Input.MineX, near.Input.MineY = int(wolf.X)/32, int(wolf.Y)/32
	if !w.processCombat(near, now) {
		t.Fatal("the blow didn't land")
	}
	if got := heard(near); got["blow"] != 3 || got["fell"] != int(MobWolf)+1 {
		t.Errorf("who strikes hears %v", got)
	}
	if got := heard(far); len(got) != 0 {
		t.Errorf("from very far one hears %v", got)
	}
}
