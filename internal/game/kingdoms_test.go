package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Every world has the other peoples and the dragons somewhere sensible.
func TestOtherPeoplesLiveSomewhere(t *testing.T) {
	for seed := int64(1); seed <= 5; seed++ {
		w := NewWorld(Config{TickRate: 50 * time.Millisecond, Speed: 200, Seed: seed, MapCW: 96, MapCH: 48})
		w.Open()
		if len(w.places) != 6 {
			t.Fatalf("%d places", len(w.places))
		}
		for _, pl := range w.places {
			cx, cy := w.tmap.Camp(pl.Side)
			d := dist(float64(pl.TX), float64(pl.TY), float64(cx), float64(cy))
			t.Logf("seed %d side %d kind %d: %.0f tiles %s, biome %d", seed, pl.Side, pl.Kind, d, wayTo(pl.TX-cx, pl.TY-cy), w.tmap.BiomeAt(pl.TX, pl.TY))
			if pl.Kind != PlaceLair && d < villageGap || w.tmap.SideOf(pl.TX) != pl.Side {
				t.Errorf("seed %d: place %v is wrong", seed, pl)
			}
			x, y := tileCenter(pl.TX, pl.TY+2)
			if tilemap.SolidAt(w.tmap, x, y, PlayerSize, PlayerSize) || w.inSafeZone(x, y) == (pl.Kind == PlaceLair) {
				t.Errorf("seed %d: nobody can stand in %v", seed, pl)
			}
			want := tilemap.BiomeMountain
			if pl.Kind == PlaceForest {
				want = tilemap.BiomeGreatForest
			}
			if w.tmap.BiomeAt(pl.TX, pl.TY) != want {
				t.Errorf("seed %d: %v is not in its land", seed, pl)
			}
		}
		for i, a := range w.places {
			for _, b := range w.places[:i] {
				if dist(float64(a.TX), float64(a.TY), float64(b.TX), float64(b.TY)) < 24 {
					t.Errorf("seed %d: %v and %v overlap", seed, a, b)
				}
			}
		}
	}
}

func npcOf(w *World, s tilemap.Side, r Role) *NPC {
	for _, n := range w.npcs {
		if n.Side == s && n.Role == r {
			return n
		}
	}
	return nil
}

func TestFolkSellWhatOnlyTheyKnow(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	for _, k := range knowledge {
		if taughtBy[k.ID] == 0 {
			p.Life.Known = append(p.Life.Known, k.ID)
		}
	}
	for i := 0; i < 400; i++ {
		w.did(p, didBeast, 1)
	}
	if p.knows(KnowDeepForge) || p.knows(KnowLongbow) || p.knows(KnowElixir) {
		t.Fatal("found out alone what only another people knows")
	}
	n := npcOf(w, tilemap.West, RoleSmithMaster)
	p.X, p.Y = n.X+20, n.Y+20
	p.Inventory[ItemCoin] = 200
	w.trySwap(p, n.ID, 0, ItemBread)
	if p.Inventory[ItemCoin] != 200 {
		t.Fatal("paid for something other than what was on the screen")
	}
	w.trySwap(p, n.ID, 0, bookOf(KnowDeepForge))
	if p.Inventory[bookOf(KnowDeepForge)] != 1 || p.Inventory[ItemCoin] != 150 {
		t.Fatal("no book")
	}
	w.tryStudy(p, knowByID[KnowDeepForge])
	if !p.knows(KnowDeepForge) {
		t.Fatal("the book taught nothing")
	}
	said(p, "")
	w.sendTalk(p, n, "") // tells about the dragon
	if len(p.Life.Heard) != 1 || w.places[p.Life.Heard[0]].Kind != PlaceLair {
		t.Fatalf("heard %v", p.Life.Heard)
	}
	w.sendTalk(p, n, "")
	if m := said(p, proto.TypeTalk); len(p.Life.Heard) != 1 || len(m) != 2 || m[0]["says"] == m[1]["says"] {
		t.Fatal("the same story twice")
	}
}

// Selling and buying never makes coins out of nothing.
func TestNoFreeCoins(t *testing.T) {
	buys, sells := map[ItemID]float64{}, map[ItemID]float64{}
	for r := range swaps {
		for _, s := range swaps[r] {
			if s.Give.Item == ItemCoin {
				buys[s.Want.Item] = max(buys[s.Want.Item], float64(s.Give.Count)/float64(s.Want.Count))
			}
			if s.Want.Item == ItemCoin {
				v := float64(s.Want.Count) / float64(s.Give.Count)
				if old, ok := sells[s.Give.Item]; !ok || v < old {
					sells[s.Give.Item] = v
				}
			}
		}
	}
	// What things cost, following recipes and trades down to coins.
	for range 6 {
		for _, r := range recipes {
			cost, ok := 0.0, true
			for _, in := range r.In {
				v, has := sells[in.Item]
				ok = ok && has
				cost += v * float64(in.Count)
			}
			made := r.Out.Count
			if FactoryMakes(r.ID) {
				made *= factoryMultiply
				cost += sells[ItemCoal] / batchesPerCoal
			}
			if v := cost / float64(made); ok && (sells[r.Out.Item] == 0 || v < sells[r.Out.Item]) {
				sells[r.Out.Item] = v
			}
		}
		for i := range swaps {
			for _, s := range swaps[i] {
				if v, ok := sells[s.Want.Item]; ok && s.Give.Item != ItemCoin && s.Want.Item != ItemCoin {
					if v = v * float64(s.Want.Count) / float64(s.Give.Count); sells[s.Give.Item] == 0 || v < sells[s.Give.Item] {
						sells[s.Give.Item] = v
					}
				}
			}
		}
	}
	for item, v := range buys {
		if c, ok := sells[item]; ok && c <= v {
			t.Errorf("item %d costs %.2f and sells for %.2f", item, c, v)
		}
	}
}

func TestArmorCloakAndElixir(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	away(w, p)
	hit := func() int16 {
		before := p.HP
		w.applyMobHit(p, 20)
		return before - p.HP
	}
	if got := hit(); got != 20 {
		t.Fatalf("%d without armour", got)
	}
	p.Inventory[ItemArmor] = 1
	if got := hit(); got != 13 {
		t.Fatalf("%d with armour", got)
	}
	p.Inventory[ItemMoonArmor], p.Inventory[ItemElixir] = 1, 1
	w.tryUse(p, ItemElixir)
	if got := hit(); got != 4 || p.Inventory[ItemElixir] != 0 {
		t.Fatalf("%d with the best armour and an elixir", got)
	}
	setHour(w, 23)
	wolf := w.addMob(MobWolf, p.X+mobTypes[MobWolf].AggroRange, p.Y)
	spec := mobTypes[MobWolf]
	if w.targetOf(wolf, &spec, time.Now()) != p {
		t.Fatal("the wolf should notice")
	}
	p.Inventory[ItemCloak] = 1
	if w.targetOf(wolf, &spec, time.Now()) != nil {
		t.Fatal("the cloak doesn't hide")
	}
	if w.wear(p) != WearCloak {
		t.Fatal("not wearing the cloak")
	}
	// Coins weigh nothing.
	p.Inventory = map[ItemID]int{ItemStone: p.bagCap()}
	if w.give(p, ItemCoin, 500); p.Inventory[ItemCoin] != 500 {
		t.Fatalf("%d coins", p.Inventory[ItemCoin])
	}
}

func TestDragon(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	var id int
	for i, pl := range w.places {
		if pl.Kind == PlaceLair && pl.Side == tilemap.West {
			id = i
		}
	}
	x, y := tileCenter(w.places[id].TX, w.places[id].TY)
	p.X, p.Y = x+1200, y
	dragons := func() (out []*Mob) {
		for _, m := range w.mobs {
			if m.Type == MobDragon {
				out = append(out, m)
			}
		}
		return
	}
	w.tickLairs()
	w.tickLairs()
	if len(dragons()) != 1 {
		t.Fatalf("%d dragons", len(dragons()))
	}
	d := dragons()[0]
	p.X, p.Y = d.X+60, d.Y
	for i := 0; i < 2000 && d.HP > 0; i++ {
		w.hurtMob(p, d, 50, time.Now())
	}
	scales := 0
	for _, g := range w.ground {
		if g.Item == ItemScale {
			scales += g.Count
		}
	}
	if len(dragons()) != 0 || scales != 4 || w.lairs[id] <= w.clock {
		t.Fatalf("left %d dragons and %d scales", len(dragons()), scales)
	}
	p.X = x + 1200
	w.tickLairs()
	if len(dragons()) != 0 {
		t.Fatal("back too soon")
	}
	w.clock += lairRestDays*DayLengthTicks + 1
	w.tickLairs()
	if len(dragons()) != 1 {
		t.Fatal("should be back")
	}
}

func TestShipTakesFriends(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := away(w, a)
	for x := tx + 1; x < tx+9; x++ {
		for y := ty - 3; y <= ty+3; y++ {
			w.tmap.SetTile(x, y, tilemap.TileDeep)
		}
	}
	a.Inventory[ItemShip] = 1
	w.tryToggleMount(a, false)
	if a.Vehicle != VehicleShip {
		t.Fatal("not aboard")
	}
	b.X, b.Y = tileCenter(tx, ty)
	w.tryToggleMount(b, false)
	if b.Vehicle != VehicleGuest {
		t.Fatal("no room for a friend")
	}
	a.Input = Input{Right: true}
	for i := 0; i < 20; i++ {
		w.movePlayer(a, 0.05)
		w.movePlayer(b, 0.05)
		w.tickGuests()
	}
	if b.X != a.X || a.X < b.X-1 {
		t.Fatal("left behind")
	}
	a.Input = Input{Left: true}
	for i := 0; i < 40; i++ {
		w.movePlayer(a, 0.05)
		w.tickGuests()
	}
	w.tryToggleMount(a, false)
	w.tickGuests()
	if a.aboard() || b.aboard() || tilemap.SolidAt(w.tmap, b.X, b.Y, PlayerSize, PlayerSize) || w.tmap.GetTile(int(b.X)/32, int(b.Y)/32).IsWater() {
		t.Fatal("both should be ashore")
	}
}

func TestStealNoLandFromFolk(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	pl := w.places[0]
	p.Inventory[ItemBlock] = 1
	p.X, p.Y = tileCenter(pl.TX, pl.TY+3)
	w.tryPlace(p, pl.TX+1, pl.TY+4, ItemBlock)
	if p.Inventory[ItemBlock] != 1 {
		t.Fatal("built in someone else's village")
	}
	w.tickFinds()
	if len(p.Life.Heard) != 1 {
		t.Fatal("walked into a village without noticing")
	}
}
