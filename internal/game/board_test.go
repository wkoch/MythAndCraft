package game

import (
	"encoding/json"
	"testing"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Every day of every era has a full board, of things that can be had by then,
// with a pay.
func TestRequestsOfEveryEra(t *testing.T) {
	w := testWorld()
	knownBy := map[ItemID]int{}
	for _, r := range recipes {
		era := knowByID[r.Know].Era
		if had, ok := knownBy[r.Out.Item]; !ok || era < had {
			knownBy[r.Out.Item] = era
		}
	}
	for _, e := range errands {
		if e.Kind == RequestBring && knownBy[e.Item] > e.Since {
			t.Errorf("item %d is asked for in era %d, but made from %d on", e.Item, e.Since, knownBy[e.Item])
		}
		if e.N <= 0 || e.Worth <= 0 || e.Says == "" || e.Who.withClan() == false {
			t.Errorf("bad errand: %+v", e)
		}
	}
	for s := tilemap.West; s < tilemap.Sides; s++ {
		c := &w.clans[s]
		for era := EraStone; era <= EraSpace; era++ {
			c.era = era
			if era >= EraKingdoms {
				c.Known = append(c.Known, KnowCoin)
			}
			for range 40 {
				w.clock += DayLengthTicks
				list := w.requestsOf(s)
				if len(list) != requestPlaces {
					t.Fatalf("era %d: %d requests", era, len(list))
				}
				if first := list[0]; first.Kind != RequestBring || knownBy[first.Item] > EraStone {
					t.Fatalf("era %d: %+v is not simple", era, first)
				}
				seen := map[int]bool{}
				for _, q := range list {
					if seen[q.ID] || len(q.Pay) == 0 || len(q.Pay) > 4 || q.Pay[0].Count <= 0 || q.Pay[0].Item != ItemCoin && q.Pay[0].Count > 40 || q.Hard && len(q.Pay) < 2 || (q.Pay[0].Item == ItemCoin) != (era >= EraKingdoms) {
						t.Fatalf("era %d: %+v", era, q)
					}
					if q.Mob == MobSabertooth && s == tilemap.East || q.Mob == MobTiger && s == tilemap.West {
						t.Fatal("the wrong cat")
					}
					seen[q.ID] = true
				}
			}
		}
	}
}

func TestBoard(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	c := &w.clans[tilemap.West]
	stand := func() { p.X, p.Y = tileCenter(c.cx+boardAt[0], c.cy+boardAt[1]+1) }
	stand()
	if w.tmap.GetTile(c.cx+boardAt[0], c.cy+boardAt[1]) != tilemap.TileNotices {
		t.Fatal("no board")
	}
	w.tryInteract(p, c.cx+boardAt[0], c.cy+boardAt[1])
	if len(said(p, proto.TypeBoard)) != 1 {
		t.Fatal("it did not open")
	}
	list := w.requestsOf(tilemap.West)
	ask := func(what, id int) { w.askBoard(p, what, 0, id) }
	for _, q := range list {
		ask(BoardAskAccept, q.ID)
	}
	if len(p.Life.Requests) != maxRequests {
		t.Fatalf("accepted %d", len(p.Life.Requests))
	}
	bring := p.Life.Requests[0]
	ask(BoardAskDone, bring.ID)
	if len(p.Life.Requests) != maxRequests {
		t.Fatal("paid for nothing")
	}
	p.Inventory = map[ItemID]int{bring.Item: bring.N + 1}
	p.X += 2000
	ask(BoardAskDone, bring.ID)
	if len(p.Life.Requests) != maxRequests {
		t.Fatal("paid from afar")
	}
	stand()
	ask(BoardAskDone, bring.ID)
	pay := bring.Pay[0]
	if len(p.Life.Requests) != maxRequests-1 || p.Inventory[bring.Item] != 1 || p.Inventory[pay.Item] != pay.Count || p.Life.Helped != 1 {
		t.Fatalf("handed in: %v, %+v", p.Inventory, p.Life.Requests)
	}
	ask(BoardAskAccept, bring.ID)
	if len(p.Life.Requests) != maxRequests-1 {
		t.Fatal("the same one twice in a day")
	}
	// What is beaten and done counts from when it is accepted.
	p.Life.Requests = nil
	ask(BoardAskAccept, list[2].ID)
	ask(BoardAskAccept, list[3].ID)
	beat, do := p.Life.Requests[0], p.Life.Requests[1]
	w.beaten(p, &Mob{Type: MobRat})
	w.beaten(p, &Mob{Type: beat.Mob})
	if beat.Have != 1 {
		t.Fatalf("beat %d", beat.Have)
	}
	w.did(p, do.Key, 1000)
	if do.Have != do.N || !do.ready(p) {
		t.Fatalf("did %d", do.Have)
	}
	data, _ := json.Marshal(p.Life)
	var back Life
	if err := json.Unmarshal(data, &back); err != nil || len(back.Requests) != 2 || back.Requests[0].Have != 1 || back.Helped != 1 {
		t.Fatal(err, string(data))
	}
	// The tenth pays double, and requests of other days are still good.
	p.Life.Helped = requestBonus - 1
	w.clock += 3 * DayLengthTicks
	p.Inventory = map[ItemID]int{}
	ask(BoardAskDone, do.ID)
	if pay := do.Pay[0]; p.Inventory[pay.Item] != 2*pay.Count || len(p.Life.Attended) != 1 {
		t.Fatalf("the tenth paid %v of %v", p.Inventory, do.Pay)
	}
	ask(BoardAskDrop, beat.ID)
	if len(p.Life.Requests) != 0 {
		t.Fatal("still there")
	}
}
