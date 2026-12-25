package game

import (
	"math"
	"slices"
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// grown is a world where the clans know everything up to an era.
func grown(era int) *World {
	w := NewWorld(Config{TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 96, MapCH: 48})
	for s := range w.clans {
		for i := range knowledge {
			if knowledge[i].Era <= era && !slices.Contains(w.clans[s].Known, knowledge[i].ID) {
				w.clans[s].Known = append(w.clans[s].Known, knowledge[i].ID)
			}
		}
	}
	w.Open()
	for s := range w.clans { // and everything is built
		for v := w.site(tilemap.Side(s)); v != nil; v = w.site(tilemap.Side(s)) {
			w.openVenue(v)
			w.nextWork(tilemap.Side(s))
		}
	}
	return w
}

// live lets the villages live for some hours, without anything else.
func live(w *World, hours float64, each func()) {
	until := w.clock + uint64(hours*HourTicks)
	for w.clock < until {
		w.tickCount++
		w.tickClock()
		w.tickNPCs(0.05)
		if each != nil && w.tickCount%20 == 0 {
			each()
		}
	}
}

// Everybody sleeps at night, wakes up in the morning, works and goes places.
func TestDaysOfTheClan(t *testing.T) {
	w := grown(EraSpace)
	w.setWeather(Sunny, 100*DayLengthTicks)
	setHour(w, 7)
	did := map[*NPC]map[string]bool{}
	venues := map[uint8]int{}
	slept := map[*NPC]bool{}
	stuck := map[*NPC]int{}
	live(w, 24, func() {
		w.weather = Sunny
		h := w.hour()
		for _, n := range w.npcs {
			if !n.Here {
				continue
			}
			if did[n] == nil {
				did[n] = map[string]bool{}
			}
			if !n.walking {
				did[n][n.aim.What] = true
				if v := w.venues[n.aim.Venue]; v != nil {
					venues[v.Kind]++
				}
			}
			if h >= 1 && h < 4 {
				slept[n] = n.Inside
			}
			tx, ty := int(n.X)/tilemap.TileSize, int(n.Y)/tilemap.TileSize
			if w.tmap.IsSolid(tx, ty) {
				stuck[n]++
			}
		}
	})
	for _, n := range w.npcs {
		if !n.Here {
			continue
		}
		night, _ := w.clockNow()
		if awake := n.watches(night - 1); awake == slept[n] {
			t.Errorf("%s: slept %v, on watch %v (%s)", n.name(), slept[n], awake, n.aim.What)
		}
		if len(did[n]) < 3 {
			t.Errorf("%s did only %v all day", n.name(), did[n])
		}
		if stuck[n] > 3 {
			t.Errorf("%s was inside something solid %d times", n.name(), stuck[n])
		}
	}
	for k := uint8(1); k < venueKinds; k++ {
		if venues[k] == 0 {
			t.Errorf("nobody went to %s", venueSpecs[k].Names[0])
		}
	}
}

// Nobody is asked to be where there is no way to, on either side, at any era.
func TestAgendaLeadsSomewhere(t *testing.T) {
	for _, era := range []int{EraStone, EraFields, EraKingdoms, EraSpace} {
		w := grown(era)
		for h := 0.5; h < 48; h += 0.5 {
			w.clock = 3*DayLengthTicks + uint64(h*HourTicks)
			for _, n := range w.npcs {
				if !n.Here {
					continue
				}
				w.survey(n.around)
				a := w.agenda(n)
				fx, fy := tileCenter(n.around.cx, n.around.cy+1)
				if way := w.way(n.around, fx, fy, a.X, a.Y); way == nil {
					t.Fatalf("era %d, %vh: no way for %s to %v (%s)", era, h, n.name(), [2]float64{a.X, a.Y}, a.What)
				}
			}
		}
	}
}

// In the rain, those outside look for a roof.
func TestRainSendsPeopleIn(t *testing.T) {
	w := grown(EraKingdoms)
	outside := func(k Weather) (n int) {
		w.setWeather(k, 100*DayLengthTicks)
		setHour(w, 10)
		for _, x := range w.npcs {
			if a := w.agenda(x); x.Here && !a.In && a.Venue == 0 {
				n++
			}
		}
		return
	}
	if sun, storm := outside(Sunny), outside(Storm); storm > 2 || sun < 10 {
		t.Errorf("%d outside in the sun, %d in a storm", sun, storm)
	}
}

// A clan builds what it learned about, alone in some days or with help in no
// time, and someone comes to keep it.
func TestVillageBuilds(t *testing.T) {
	w := testWorld()
	c := &w.clans[tilemap.West]
	if len(w.venues) != 0 {
		t.Fatal("cavemen have no shops")
	}
	for _, k := range knowledge {
		if k.Era <= EraFields && !c.knows(k.ID) {
			c.Known = append(c.Known, k.ID)
		}
	}
	w.settleClans()
	w.nextWork(tilemap.West)
	v := w.site(tilemap.West)
	if v == nil || v.Kind != VenueBakery {
		t.Fatalf("site: %+v", v)
	}
	p := newcomer(w, "ana")
	p.X, p.Y = tileCenter(v.TX, v.TY+1)
	if w.canEditTile(p, v.TX, v.TY-2) {
		t.Error("the site is for everyone to dig")
	}
	said(p, "")
	for _, n := range v.spec().Cost {
		p.Inventory[n.Item] = n.Count + 5
		w.askTown(p, proto.Ask{NPC: v.ID, N: TownAskHelp, Item: uint16(n.Item), Count: 999})
		if p.Inventory[n.Item] != 5 {
			t.Errorf("kept %d of %d", p.Inventory[n.Item], n.Item)
		}
	}
	if !v.Built || v.folk == nil || !v.folk.Here || v.folk.Role != RoleBaker {
		t.Fatalf("not open: %+v", v)
	}
	gift := clanGifts[EraFields]
	if p.Inventory[gift.Item] < gift.Count || len(v.Thanks) != 0 {
		t.Error("no thanks for the help")
	}
	if tx, ty := p.tile(); w.tmap.IsSolid(tx, ty) {
		t.Error("stuck in the wall")
	}
	x, y := v.corner()
	if !w.tmap.IsSolid(x, y) || w.tmap.IsSolid(v.TX, v.TY) || !w.indoors(tileCenter(v.TX, v.TY-1)) {
		t.Error("not a building one can walk into")
	}
	// The East, on its own.
	e := &w.clans[tilemap.East]
	e.Known = slices.Clone(c.Known)
	w.settleClans()
	w.nextWork(tilemap.East)
	o := w.site(tilemap.East)
	for day := 0; day < siteDays+1 && !o.Built; day++ {
		w.clock += DayLengthTicks
		for h := uint64(6); h < 13; h++ {
			setHour(w, h)
			w.weather = Sunny
			w.tickSites()
		}
	}
	if !o.Built {
		t.Errorf("the villagers never finish: %v", o.Got)
	}
}

// Villages that were already old have what they should, on lots that touch
// nothing.
func TestOldVillages(t *testing.T) {
	w := grown(EraSpace)
	for s := tilemap.West; s < tilemap.Sides; s++ {
		all := w.venuesOf(s, 0)
		if len(all) != int(venueKinds)-1 {
			t.Errorf("side %d has %d buildings", s, len(all))
		}
		for _, v := range all {
			for _, z := range w.zones {
				if z != v.zone && z.touches(v.zone) {
					t.Errorf("building %d touches a zone", v.ID)
				}
			}
			for i, row := range v.spec().Plan {
				if len(row) != venueW {
					t.Errorf("kind %d, row %d is %d wide", v.Kind, i, len(row))
				}
			}
			// Everyone can get to their place inside.
			w.survey(w.clans[s].land)
			fx, fy := tileCenter(v.TX, v.TY+1)
			for _, at := range append([]seat{{at: v.spec().keeper}}, v.spec().seats...) {
				if x, y := v.spot(at.at); w.way(w.clans[s].land, fx, fy, x, y) == nil {
					t.Errorf("no way to %v of kind %d", at.at, v.Kind)
				}
			}
		}
	}
}

// Saved and restored, a village is the same.
func TestVillageSurvivesRestart(t *testing.T) {
	w := grown(EraKingdoms)
	v := w.venuesOf(tilemap.East, VenueTavern)[0]
	v.Owner, v.Price, v.Till = "ana", 150, 12
	o := testWorld()
	for _, x := range w.venues {
		if err := o.restoreVenue(x.ID, &Venue{ID: x.ID, Kind: x.Kind, TX: x.TX, TY: x.TY, Built: x.Built, Owner: x.Owner, Price: x.Price, Till: x.Till}); err != nil {
			t.Fatal(err)
		}
	}
	o.clans[1].Known, o.clans[1].Settled = w.clans[1].Known, true
	o.Open()
	r := o.venues[v.ID]
	if r == nil || r.folk == nil || r.Owner != "ana" || r.Price != 150 || !o.tmap.IsSolid(r.TX-1, r.TY) || o.tmap.IsSolid(r.TX, r.TY) {
		t.Fatalf("came back as %+v", r)
	}
}

func rich(w *World, name string, v *Venue) *Player {
	p := newcomer(w, name)
	p.Life.Side = v.side
	p.Inventory = map[ItemID]int{ItemCoin: 5000}
	p.X, p.Y = tileCenter(v.TX, v.TY-1)
	return p
}

// Buying, selling, eating, bathing: once a day where it should.
func TestShops(t *testing.T) {
	w := grown(EraKingdoms)
	w.clock += 2 * DayLengthTicks
	setHour(w, 12)
	b := w.venuesOf(tilemap.West, VenueBakery)[0]
	p := rich(w, "ana", b)
	ask := func(v *Venue, a proto.Ask) map[string]any {
		said(p, "")
		p.X, p.Y = tileCenter(v.TX, v.TY-1)
		a.NPC = v.ID
		w.askTown(p, a)
		if m := said(p, proto.TypeShop); len(m) > 0 {
			return m[len(m)-1]
		}
		return nil
	}
	if m := ask(b, proto.Ask{N: TownAskOpen}); m == nil || m["open"] != true || len(m["goods"].([]any)) < 4 {
		t.Fatalf("bakery: %v", m)
	}
	ask(b, proto.Ask{N: TownAskBuy, Item: uint16(ItemBread), Count: 2})
	if paid := 5000 - p.Inventory[ItemCoin]; p.Inventory[ItemBread] != 2 || paid != asks(ItemBread, 2, 100) {
		t.Errorf("2 loaves for %d", paid)
	}
	ask(b, proto.Ask{N: TownAskBuy, Item: uint16(ItemBread), Count: 500})
	if p.Inventory[ItemBread] != 24 {
		t.Errorf("%d loaves: they bake 24 a day", p.Inventory[ItemBread])
	}
	tav := w.venuesOf(tilemap.West, VenueTavern)[0]
	p.HP = 10
	ask(tav, proto.Ask{N: TownAskServe})
	if p.HP < p.MaxHP()/2 || p.Life.Full != w.Day() {
		t.Error("still hungry")
	}
	had := p.Inventory[ItemCoin]
	ask(tav, proto.Ask{N: TownAskServe})
	if p.Inventory[ItemCoin] != had {
		t.Error("paid for a second meal")
	}
	m := w.venuesOf(tilemap.West, VenueMarket)[0]
	p.Inventory[ItemHide] = 500
	ask(m, proto.Ask{N: TownAskSell, Item: uint16(ItemHide), Count: 500})
	if got := p.Inventory[ItemCoin] - had; got != sellCap(EraKingdoms) {
		t.Errorf("made %d coins, of %d a day", got, sellCap(EraKingdoms))
	}
	ask(w.venuesOf(tilemap.West, VenueBath)[0], proto.Ask{N: TownAskServe})
	if p.HP != p.MaxHP() || p.Life.Cozy != w.Day() {
		t.Error("the bath did nothing")
	}
	sch := w.venuesOf(tilemap.West, VenueSchool)[0]
	p.Life.Known = []KnowID{KnowKnapping, KnowRope, KnowFire}
	k := w.topicFor(p, sch)
	ask(sch, proto.Ask{N: TownAskServe})
	if k == nil || p.Life.Did[k.Practice[0].Key] == 0 {
		t.Error("the class taught nothing")
	}
	setHour(w, 23)
	if m := ask(b, proto.Ask{N: TownAskBuy, Item: uint16(ItemJam), Count: 1}); p.Inventory[ItemJam] != 0 || m["open"] != false {
		t.Error("open at night")
	}
	// From outside nothing works.
	setHour(w, 12)
	p.X, p.Y = tileCenter(b.TX, b.TY+6)
	w.askTown(p, proto.Ask{NPC: b.ID, N: TownAskBuy, Item: uint16(ItemJam), Count: 1})
	if p.Inventory[ItemJam] != 0 {
		t.Error("bought through the wall")
	}
}

// A player buys a tavern, sets the price, sells their own goods, keeps the
// profit and sells it on.
func TestOwningAShop(t *testing.T) {
	w := grown(EraKingdoms)
	w.clock += 2 * DayLengthTicks
	setHour(w, 7)
	v := w.venuesOf(tilemap.West, VenueTavern)[0]
	p := rich(w, "ana", v)
	price := w.asking(v)
	do := func(q *Player, n, count int) { w.askTown(q, proto.Ask{NPC: v.ID, N: n, Count: count}) }
	do(p, TownAskProp, price-1)
	if v.Owner != "" {
		t.Fatal("bought for less than it costs")
	}
	do(p, TownAskProp, price)
	if v.Owner != "ana" || p.Inventory[ItemCoin] != 5000-price {
		t.Fatalf("owner %q, %d coins", v.Owner, p.Inventory[ItemCoin])
	}
	do(p, TownAskPrice, 999)
	if v.Price != maxPrice {
		t.Errorf("price %d", v.Price)
	}
	do(p, TownAskPrice, 100)
	q := rich(w, "bia", v)
	do(q, TownAskPrice, 70)
	do(q, TownAskCollect, 0)
	if v.Price != 100 {
		t.Error("someone else set the price")
	}
	if !w.mayStore(p, v.TX, v.TY) || w.mayStore(q, v.TX, v.TY) {
		t.Error("the stock isn't the owner's")
	}
	w.containers[v.key()].Inventory[ItemFeast] = 5
	w.containers[v.key()].Inventory[ItemStone] = 5
	live(w, 23, func() { w.weather = Sunny })
	if v.Till == 0 || w.containers[v.key()].Inventory[ItemFeast] == 5 || w.containers[v.key()].Inventory[ItemStone] != 5 {
		t.Fatalf("till %d, stock %v", v.Till, w.containers[v.key()].Inventory)
	}
	t.Logf("a day of the tavern: %d coins, price %d", v.Till, price)
	had, till := p.Inventory[ItemCoin], v.Till
	do(p, TownAskCollect, 0)
	if p.Inventory[ItemCoin] != had+till || v.Till != 0 {
		t.Error("the profit didn't come")
	}
	// Sold to someone while the owner is away.
	do(p, TownAskOffer, 300)
	leaveCmd{p.ID}.apply(w)
	do(q, TownAskProp, 300)
	if v.Owner != "bia" || v.Owes["ana"] != 300 {
		t.Fatalf("owner %q, owes %v", v.Owner, v.Owes)
	}
	p = newcomer(w, "ana")
	w.settleDues(p)
	if p.Inventory[ItemCoin] != 300 || len(v.Owes) != 0 {
		t.Errorf("ana got %d", p.Inventory[ItemCoin])
	}
}

// Dear shops lose customers and bring competition; fair ones don't.
func TestCompetition(t *testing.T) {
	if appeal(100) != 1 || appeal(200) > 0.12 || appeal(150) > 0.6 || rivalOdds(100) != 0 || rivalOdds(200) < 0.5 {
		t.Fatal("prices don't matter")
	}
	after := func(price int) (rivals, cheapest int) {
		w := grown(EraKingdoms)
		v := w.venuesOf(tilemap.West, VenueTavern)[0]
		v.Owner, v.Price = "ana", price
		for _, o := range w.venuesOf(tilemap.West, 0) {
			if o != v {
				o.Owner = "beto" // nothing else changes
			}
		}
		cheapest = price
		for range 25 {
			w.clock += DayLengthTicks
			for _, x := range w.venuesOf(tilemap.West, VenueTavern) {
				x.came = 1 // one without anybody closes
			}
			w.tradeDay()
			for _, x := range w.venuesOf(tilemap.West, 0) {
				if !x.Built {
					w.openVenue(x)
				}
			}
		}
		for _, x := range w.venuesOf(tilemap.West, VenueTavern) {
			if x != v {
				rivals++
				cheapest = min(cheapest, x.Price)
			}
		}
		return
	}
	if n, _ := after(100); n != 0 {
		t.Errorf("%d rivals to a fair tavern", n)
	}
	if n, low := after(200); n == 0 || low >= 200 {
		t.Errorf("%d rivals to a dear tavern, from %d%%", n, low)
	}
}

// With two taverns, the cheaper one has more people.
func TestCheaperIsFuller(t *testing.T) {
	w := grown(EraSpace)
	a := w.venuesOf(tilemap.West, VenueTavern)[0]
	b := w.breakGround(tilemap.West, VenueTavern)
	if b == nil {
		t.Fatal("no room")
	}
	w.openVenue(b)
	a.Price, b.Price = 160, 80
	count := map[*Venue]int{}
	for day := range 20 {
		for _, n := range w.npcs {
			if n.Here && n.Side == tilemap.West && n.folk() == 0 {
				count[w.pickVenue(n, VenueTavern, day, 12)]++
			}
		}
	}
	if count[b] < 5*count[a] || count[nil] > count[b]/4 {
		t.Errorf("%d in the dear one, %d in the cheap one, %d nowhere", count[a], count[b], count[nil])
	}
}

// Nobody gets rich by walking back and forth between shops and people.
func TestNoMoneyMachine(t *testing.T) {
	cheapest := map[ItemID]float64{} // to get one for coins
	see := func(item ItemID, each float64) {
		if n, ok := cheapest[item]; !ok || each < n {
			cheapest[item] = each
		}
	}
	paid := map[ItemID]float64{} // the most someone gives for one
	for r := range swaps {
		for _, s := range swaps[r] {
			if s.Want.Item == ItemCoin {
				see(s.Give.Item, float64(s.Want.Count)/float64(s.Give.Count))
			}
			if s.Give.Item == ItemCoin {
				paid[s.Want.Item] = max(paid[s.Want.Item], float64(s.Give.Count)/float64(s.Want.Count))
			}
		}
	}
	for _, list := range append(houseGoods[:], wares) {
		for _, o := range list {
			if Worth(o.Item) == 0 {
				t.Errorf("item %d is for sale and worth nothing", o.Item)
			}
			see(o.Item, Worth(o.Item)*minPrice/100)
		}
	}
	people := map[ItemID]float64{} // what the villagers already gave
	for item, n := range paid {
		people[item] = n
	}
	for item := range worths {
		paid[item] = max(paid[item], Worth(item)*resale)
	}
	for item, n := range cheapest {
		if paid[item] > n+0.001 {
			t.Errorf("item %d: costs %.2f, sells for %.2f (worth %.1f)", item, n, paid[item], Worth(item))
		}
	}
	// Making things out of what shops sell pays for the work, not more.
	for _, r := range recipes {
		in := 0.0
		for _, c := range r.In {
			n, ok := cheapest[c.Item]
			if !ok {
				n = math.Inf(1)
			}
			in += n * float64(c.Count)
		}
		if out := Worth(r.Out.Item) * resale * float64(r.Out.Count); out > in*1.15+1 && Worth(r.Out.Item)*resale > people[r.Out.Item]*1.05 {
			t.Errorf("recipe %d: %.1f of things bought sell for %.1f", r.ID, in, out)
		}
	}
}

// Two people close by talk, and players hear it in the tongue of the place.
func TestVillagersTalk(t *testing.T) {
	w := grown(EraFields)
	w.setWeather(Sunny, 100*DayLengthTicks)
	setHour(w, 19)
	p := newcomer(w, "ana")
	lines := 0
	who := map[any]bool{}
	live(w, 3, func() {
		w.weather = Sunny
		p.X, p.Y = w.clans[0].fire[0], w.clans[0].fire[1]+60
		for _, m := range said(p, proto.TypeSaid) {
			lines++
			who[m["npc"]] = true
			if m["text"] == "" {
				t.Error("an empty line")
			}
		}
	})
	if lines < 12 || len(who) < 4 {
		t.Errorf("%d lines by %d people in an evening", lines, len(who))
	}
	for i, d := range dialogues {
		for _, l := range d.lines {
			if len([]rune(l)) > 90 || l == "" {
				t.Errorf("dialogue %d has a bad line: %q", i, l)
			}
		}
	}
}

// Whoever is asleep doesn't answer, and one can ask where someone is.
func TestKnocking(t *testing.T) {
	w := grown(EraFields)
	p := newcomer(w, "ana")
	var h *NPC
	for _, n := range w.npcs {
		if n.Side == tilemap.West && n.Role == RoleHunter {
			h = n
		}
	}
	setHour(w, 2)
	live(w, 0.2, nil)
	p.X, p.Y = h.front()
	said(p, "")
	w.tryTalk(p, h.ID)
	w.knock(p, h.ID)
	if len(said(p, proto.TypeTalk)) != 0 || !h.Inside {
		t.Error("woke up the hunter")
	}
	setHour(w, 10)
	w.weather = Sunny
	live(w, 0.6, nil)
	said(p, "")
	w.knock(p, h.ID)
	if m := said(p, proto.TypeWhere); len(m) != 1 {
		t.Errorf("nobody knows where the hunter is (%s)", h.doing())
	}
}

func TestWorths(t *testing.T) {
	for id := ItemID(1); id < ItemBooks; id++ {
		if n := Worth(id); n < 0 || n > 20000 {
			t.Errorf("item %d is worth %v", id, n)
		}
	}
	for _, r := range recipes {
		if r.Out.Item != ItemCoin && Worth(r.Out.Item) == 0 {
			t.Errorf("recipe %d makes something worth nothing", r.ID)
		}
	}
}

func BenchmarkVillages(b *testing.B) {
	w := grown(EraSpace)
	for b.Loop() {
		w.tickCount++
		w.tickClock()
		w.tickNPCs(0.05)
	}
}
