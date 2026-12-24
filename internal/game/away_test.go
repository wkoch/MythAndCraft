package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
)

// With the menu open nothing sees or hurts a player, and they can't act.
func TestMenuKeepsPlayersSafe(t *testing.T) {
	w := testWorld()
	p, q := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := away(w, p)
	q.X, q.Y = p.X+500, p.Y
	setHour(w, 23)
	menu := func(n string) { askCmd{p.ID, proto.TypeAway, []byte(`{"n":` + n + `}`)}.apply(w) }

	menu("1")
	p.HP = 50
	hp, x, y := p.HP, p.X, p.Y
	wolf := w.addMob(MobWolf, p.X+40, p.Y)
	p.Inventory[ItemStone] = 2
	inputCmd{p.ID, Input{Seq: 9, Right: true, Mine: true, MineX: tx + 1, MineY: ty}}.apply(w)
	placeCmd{p.ID, tx + 2, ty, ItemCampfire}.apply(w)
	spec := mobTypes[MobWolf]
	if w.targetOf(wolf, &spec, time.Now()) != nil {
		t.Fatal("a wolf sees someone in the menu")
	}
	w.applyMobHit(p, 30)
	for i := 0; i < 100; i++ {
		w.tick()
	}
	w.newDay()
	if p.HP != hp || p.X != x || p.Y != y {
		t.Fatalf("in the menu: hp %d, at %v,%v; want %d at %v,%v", p.HP, p.X, p.Y, hp, x, y)
	}
	if p.LastSeq != 9 {
		t.Fatal("inputs must still be acknowledged")
	}
	if o := w.visibleOthers(q); len(o) != 1 || !o[0].Away {
		t.Fatalf("the others don't see it: %+v", o)
	}

	menu("0")
	wolf.X, wolf.Y = p.X+40, p.Y
	setHour(w, 23)
	if w.targetOf(wolf, &spec, time.Now()) != p {
		t.Fatal("back in the world, the wolf should see them")
	}
	w.applyMobHit(p, 7)
	inputCmd{p.ID, Input{Seq: 10, Right: true}}.apply(w)
	w.tick()
	if p.HP >= hp || p.X <= x {
		t.Fatal("back in the world, they should move and get hurt")
	}
}
