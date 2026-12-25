package game

import (
	"testing"

	"github.com/wkoch/MythAndCraft/internal/proto"
)

// Each kind of thing takes a place, however many there are of it; tools,
// clothes, rides, bags and coins take none.
func TestBagCountsKinds(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	p.Inventory = map[ItemID]int{ItemKnife: 1, ItemFurs: 1, ItemRaft: 1, ItemBow: 1, ItemCoin: 40}
	if p.bagUsed() != 0 {
		t.Fatalf("%d places taken by what is at hand", p.bagUsed())
	}
	for i := range BagBase {
		if in, over := w.grantItemsCapped(p, ItemBooks+ItemID(i), 200); in != 200 || over != 0 {
			t.Fatalf("kind %d: %d in, %d over", i, in, over)
		}
	}
	if in, _ := w.grantItemsCapped(p, ItemStone, 1); in != 0 {
		t.Fatal("one kind too many")
	}
	if in, over := w.grantItemsCapped(p, ItemBooks, 900); in != MaxStack-200 || over != 101 {
		t.Fatalf("%d in and %d over in a place already taken", in, over)
	}
	if in, _ := w.grantItemsCapped(p, ItemStonePickaxe, 1); in != 1 {
		t.Fatal("a tool needs no place")
	}
	if w.grantItemsCapped(p, ItemBasket, 1); p.bagCap() != BagBase+BagBasket {
		t.Fatalf("%d places with a basket", p.bagCap())
	}
	if in, _ := w.grantItemsCapped(p, ItemStone, 500); in != 500 {
		t.Fatal("the basket gives room")
	}
}

// Every bag that can be made carries more than what it is made from.
func TestEachBagIsBigger(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	p.Inventory = map[ItemID]int{}
	most := p.bagCap()
	for _, id := range []ItemID{ItemBasket, ItemPouch, ItemSmallPack, ItemPack, ItemBigPack, ItemExpeditionBag} {
		var r *Recipe
		for i := range recipes {
			if recipes[i].Out.Item == id {
				r = &recipes[i]
			}
		}
		if r == nil {
			t.Fatalf("nobody can make %d", id)
		}
		for _, c := range r.In {
			if c.Item != ItemSmallPack && c.Item != ItemPack && c.Item != ItemBigPack {
				p.Inventory[c.Item] = c.Count
			}
		}
		p.Life.Known = append(p.Life.Known, r.Know)
		w.tryCraft(p, r.ID)
		if p.Inventory[id] != 1 || p.bagCap() <= most || !personal(id) {
			t.Fatalf("%d: have %d, %d places, had %d", id, p.Inventory[id], p.bagCap(), most)
		}
		most = p.bagCap()
	}
	if p.pack() != 4 {
		t.Fatalf("pack %d on the back", p.pack())
	}
}

// Someone from before, with more kinds than places, loses nothing.
func TestTooManyKindsStay(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	p.Inventory = map[ItemID]int{ItemStone: 1}
	for i := range 2 * BagBase {
		p.Inventory[ItemBooks+ItemID(i)] = 1
	}
	if p.room(ItemStone) != MaxStack-1 || p.room(ItemTwig) != 0 {
		t.Fatalf("room for %d stones and %d twigs", p.room(ItemStone), p.room(ItemTwig))
	}
}

func TestChestCountsKinds(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	tx, ty := away(w, p)
	key := ContainerKey{tx + 1, ty}
	w.containers[key] = newContainer(nil)
	p.Inventory = map[ItemID]int{ItemStone: 700}
	w.tryChestTransfer(p, tx+1, ty, ItemStone, 700, true)
	if w.containers[key].Inventory[ItemStone] != 700 || p.Inventory[ItemStone] != 0 {
		t.Fatal("a pile should fit whole")
	}
	for i := range ChestKinds {
		p.Inventory[ItemBooks+ItemID(i)] = 1
		w.tryChestTransfer(p, tx+1, ty, ItemBooks+ItemID(i), 1, true)
	}
	if n := kindsIn(w.containers[key].Inventory); n != ChestKinds {
		t.Fatalf("%d kinds", n)
	}
}

// Everyone's screen is told which home came down, and where.
func TestLeavingAHomeTellsWhich(t *testing.T) {
	w := testWorld()
	p, q := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := away(w, p)
	p.Inventory[ItemTent] = 1
	w.tryPitch(p, tx, ty)
	up := said(q, proto.TypeBuild)
	p.X, p.Y = tileCenter(tx, ty+1)
	said(p, "")
	w.tryLeaveHome(p)
	for _, who := range []*Player{p, q} {
		down := said(who, proto.TypeBuild)
		if len(up) != 1 || len(down) != 1 || down[0]["gone"] != true {
			t.Fatalf("%v, then %v", up, down)
		}
		for _, k := range []string{"id", "kind", "tx", "ty", "w", "h"} {
			if up[0][k] != down[0][k] {
				t.Fatalf("%s: %v went up and %v came down", k, up[0][k], down[0][k])
			}
		}
	}
}

// Using the door does nothing: improving a home or taking it down is a command
// of its own, for its owner, from inside or by the door.
func TestTheDoorIsOnlyAWayIn(t *testing.T) {
	w := testWorld()
	p, q := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := away(w, p)
	p.Inventory[ItemTent] = 1
	w.tryPitch(p, tx, ty)
	asks := func(who *Player, dy int) int {
		who.X, who.Y = tileCenter(tx, ty+dy)
		said(who, "")
		w.tryMindHome(who)
		return len(said(who, proto.TypeHome))
	}
	p.X, p.Y = tileCenter(tx, ty+1)
	said(p, "")
	if w.tryInteract(p, tx, ty); len(said(p, proto.TypeHome)) != 0 {
		t.Fatal("the door opened the window")
	}
	if asks(p, 1) != 1 || asks(p, -1) != 1 || asks(p, 12) != 0 || asks(q, 1) != 0 {
		t.Fatal("only the owner, and only there")
	}
}

// Two people who know the same have nothing to teach, but can still give.
func TestMeetingAnEqual(t *testing.T) {
	w := testWorld()
	p, q := newcomer(w, "ana"), newcomer(w, "beto")
	said(p, "")
	w.sendMeet(p, q)
	if m := said(p, proto.TypeMeet); len(m) != 1 || m[0]["teach"] == nil {
		t.Fatalf("%v", m)
	}
}
