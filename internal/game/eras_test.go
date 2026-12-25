package game

import (
	"encoding/json"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

func testWorld() *World {
	w := NewWorld(Config{TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 96, MapCH: 48})
	w.Open()
	return w
}

// newcomer joins and begins in the West.
func newcomer(w *World, name string) *Player {
	resp := make(chan *Player, 1)
	joinCmd{JoinParams{Name: name}, resp}.apply(w)
	p := <-resp
	w.tryBegin(p, tilemap.West)
	return p
}

// away moves a player to open grass in the wild, clearing a square around.
func away(w *World, p *Player) (tx, ty int) {
	cx, cy := w.tmap.Camp(p.Life.Side)
	tx, ty = cx+70, cy+8
	for y := ty - 22; y <= ty+22; y++ {
		for x := tx - 22; x <= tx+22; x++ {
			w.tmap.SetTile(x, y, w.tmap.GroundAt(x, y))
		}
	}
	p.X, p.Y = tileCenter(tx, ty)
	return
}

// said returns the messages of a type waiting for a player, and empties the
// queue.
func said(p *Player, kind string) []map[string]any {
	var out []map[string]any
	for {
		select {
		case data := <-p.Outbound:
			var m map[string]any
			_ = json.Unmarshal(data, &m)
			if m["t"] == kind {
				out = append(out, m)
			}
		default:
			return out
		}
	}
}

func setHour(w *World, h uint64) { w.clock = w.clock/DayLengthTicks*DayLengthTicks + h*HourTicks }

// Starting with bare hands and alone, everything can be learned and made.
func TestEverythingCanBeLearnedAlone(t *testing.T) {
	have := map[ItemID]bool{}
	power := func(c ToolCategory) (best int16) {
		for id := range have {
			if s := toolSpecs[id]; s.Category == c {
				best = max(best, s.MineMul)
			}
		}
		return
	}
	known := map[KnowID]bool{}
	knows := func(k KnowID) bool { return known[k] }
	for more := true; more; {
		more = false
		get := func(id ItemID) {
			if !have[id] {
				have[id], more = true, true
			}
		}
		for _, g := range gatherTable {
			get(g.Item)
		}
		for tile, item := range dropTable {
			if n, ok := tileNeeds[tile]; ok && power(n.Category) >= n.Power {
				get(item)
			}
		}
		for _, loot := range mobLoot { // by hand if need be
			for _, l := range loot {
				get(l.Item)
			}
		}
		if known[KnowFarming] && have[ItemHoe] {
			for _, c := range cropTypes {
				get(c.Seed)
				get(c.Item)
			}
		}
		if have[ItemRod] {
			for _, f := range fishTable {
				get(f.Item)
			}
		}
		for _, a := range tamed {
			if known[a.Know] && have[a.Eats] {
				get(a.Becomes)
			}
		}
		if have[ItemChicken] && have[ItemCow] {
			get(ItemEgg)
			get(ItemMilk)
		}
		for _, r := range recipes {
			ok := known[r.Know]
			for _, in := range r.In {
				ok = ok && have[in.Item]
			}
			station := r.At == ByHand || r.At == AtFire && have[ItemCampfire] || r.At == AtKiln && have[ItemKiln] || r.At == AtFurnace && have[ItemFurnace] || r.At == AtDesk && have[ItemScribeDesk] || r.At == AtMill && have[ItemMill] || r.At == AtPress && have[ItemPress] || r.At == AtFridge && have[ItemFridge] && have[ItemGenerator] && have[ItemGasoline] || r.At == AtMicrowave && have[ItemMicrowave] && have[ItemGenerator] && have[ItemGasoline] || r.At == AtKitchen && have[ItemKitchen] && have[ItemGenerator] && have[ItemGasoline]
			if ok && station {
				get(r.Out.Item)
			}
			if FactoryMakes(r.ID) && (r.Out.Item == ItemCoin || r.Out.Item == ItemEngine) {
				t.Errorf("a factory shouldn't make %d", r.Out.Item)
			}
		}
		can := func(key string) bool {
			switch key {
			case didFeed:
				return true // the clan's fire counts too
			case didPrey, didBeast, didTrade:
				return true
			case didSleep:
				return have[ItemTent]
			case didHarvest:
				return have[ItemHoe]
			case didFish:
				return have[ItemRod]
			case didTame:
				return known[KnowTaming]
			case didSail:
				return have[ItemRaft]
			case didWrite:
				return known[KnowBooks] && have[ItemScribeDesk] && have[ItemInk]
			case didRide:
				return have[ItemHorse]
			case didLaunch:
				return have[ItemPad] && have[ItemRocket] && have[ItemGasoline]
			case didFly:
				return have[ItemBalloon]
			}
			for id := range have {
				if key == got(id) || key == made(id) {
					return true
				}
			}
			return false
		}
		for i := range knowledge {
			k := &knowledge[i]
			ok := !known[k.ID] && len(missing(k, knows)) == 0
			for _, p := range k.Practice {
				ok = ok && can(p.Key)
			}
			if ok {
				known[k.ID], more = true, true
			}
		}
	}
	for i := range knowledge {
		if !known[knowledge[i].ID] {
			t.Errorf("no way to learn %s", knowledge[i].Name)
		}
	}
	for _, r := range recipes {
		if !have[r.Out.Item] {
			t.Errorf("recipe %d can never be made", r.ID)
		}
	}
	for l := 2; l < len(homeSpecs); l++ {
		for _, c := range homeSpecs[l].Cost {
			if !have[c.Item] {
				t.Errorf("%s needs item %d", homeSpecs[l].Name, c.Item)
			}
		}
	}
}

func TestIDsAreUnique(t *testing.T) {
	ids := map[uint8]bool{}
	for _, r := range recipes {
		if ids[r.ID] || knowByID[r.Know] == nil {
			t.Errorf("recipe %d", r.ID)
		}
		ids[r.ID] = true
	}
	if len(knowByID) != len(knowledge) {
		t.Error("two things with the same ID")
	}
	for _, k := range knowledge {
		for _, n := range k.Needs {
			if knowByID[n] == nil || knowByID[n].Era > k.Era {
				t.Errorf("%s needs %d", k.Name, n)
			}
		}
	}
}

func TestLearningByPractice(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	tx, ty := away(w, p)
	for i := 0; i < 30 && !p.knows(KnowKnapping); i++ {
		tile := tilemap.TilePebbles
		if i%2 == 1 {
			tile = tilemap.TileFlint
		}
		w.tmap.SetTile(tx+1, ty, tile)
		w.tryInteract(p, tx+1, ty)
		if w.tmap.GetTile(tx+1, ty) == tile {
			t.Fatal("still there after being picked")
		}
	}
	if !p.knows(KnowKnapping) || len(said(p, proto.TypeLearned)) == 0 {
		t.Fatal("stones and flint should teach knapping")
	}
	if p.knows(KnowAxe) {
		t.Fatal("too soon for an axe")
	}
	w.tryCraft(p, 4) // the axe: not known yet
	if p.Inventory[ItemStoneAxe] != 0 {
		t.Fatal("made something without knowing how")
	}
	w.tryCraft(p, 1)
	if p.Inventory[ItemKnife] != 1 {
		t.Fatal("no knife")
	}
}

// Teaching follows the sequence, and complex things need a book.
func TestTeachingIsSequential(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	a.X, a.Y = b.X+20, b.Y
	for _, k := range knowledge {
		a.Life.Known = append(a.Life.Known, k.ID)
	}
	a.HP = a.MaxHP()
	w.tryTeach(a, b, KnowMedicine)
	w.tryTeach(a, b, KnowAxe)
	if len(b.Life.Known) != 0 {
		t.Fatalf("learned out of order: %v", b.Life.Known)
	}
	for _, k := range []KnowID{KnowKnapping, KnowRope, KnowAxe} {
		w.tryTeach(a, b, k)
	}
	if !b.knows(KnowAxe) {
		t.Fatal("should have learned the axe")
	}
	b.X += 1000
	w.tryTeach(a, b, KnowFire)
	if b.knows(KnowFire) {
		t.Fatal("too far away to hear")
	}
	b.X -= 1000

	// Everything bronze needs, except bronze itself.
	var need func(k KnowID)
	need = func(k KnowID) {
		for _, n := range knowByID[k].Needs {
			need(n)
			if !b.knows(n) {
				w.learn(b, n, proto.LearnedAlone, "")
			}
		}
	}
	need(KnowBronze)
	w.tryTeach(a, b, KnowBronze)
	if b.knows(KnowBronze) {
		t.Fatal("bronze is only learned from a book")
	}

	// a writes it; b can't read yet.
	tx, ty := away(w, a)
	b.X, b.Y = a.X+20, a.Y
	w.tmap.SetTile(tx, ty-1, tilemap.TileScribeDesk)
	for _, c := range bookCost {
		a.Inventory[c.Item] = c.Count
	}
	w.tryWrite(a, KnowBronze, false)
	book := bookOf(KnowBronze)
	w.tryGive(a, b, book, 1)
	if b.Inventory[book] != 1 {
		t.Fatal("no book")
	}
	w.tryUse(b, book)
	if b.knows(KnowBronze) {
		t.Fatal("read without knowing how to")
	}
	need(KnowReading)
	w.learn(b, KnowReading, proto.LearnedAlone, "")
	w.tryUse(b, book)
	if !b.knows(KnowBronze) || b.Inventory[book] != 1 {
		t.Fatal("the book should teach and remain")
	}
}

func TestToolsAreNeeded(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	tx, ty := away(w, p)
	w.tmap.SetTile(tx+1, ty, tilemap.TileTree)
	p.Input = Input{Mine: true, MineX: tx + 1, MineY: ty}
	for i := 0; i < 400; i++ {
		w.processMining(p)
	}
	if p.Inventory[ItemWood] != 0 {
		t.Fatal("felled a tree by hand")
	}
	p.Inventory[ItemStoneAxe] = 1
	p.MineActive = false
	for i := 0; i < 400 && p.Inventory[ItemWood] == 0; i++ {
		w.processMining(p)
	}
	if p.Inventory[ItemWood] == 0 || w.tmap.GetTile(tx+1, ty) == tilemap.TileTree {
		t.Fatal("the axe should fell it")
	}
}

func TestFire(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	tx, ty := away(w, p)
	setHour(w, 22)
	w.weather = Sunny
	if w.chill(p) == 0 {
		t.Fatal("nights are cold")
	}
	wolf := w.addMob(MobWolf, p.X+150, p.Y)
	spec := mobTypes[MobWolf]
	if w.targetOf(wolf, &spec, time.Now()) != p {
		t.Fatal("the wolf should come")
	}
	p.Life.Known = []KnowID{KnowFire}
	p.Inventory[ItemCampfire] = 1
	w.tryPlace(p, tx+1, ty, ItemCampfire)
	if w.tmap.GetTile(tx+1, ty) != tilemap.TileCampfire || w.chill(p) != 0 {
		t.Fatal("the fire should warm")
	}
	if w.targetOf(wolf, &spec, time.Now()) != nil {
		t.Fatal("the wolf should fear the fire")
	}
	x := wolf.X
	for i := 0; i < 100; i++ {
		w.tickMobs(0.05, time.Now())
	}
	if dist(wolf.X, wolf.Y, p.X, p.Y) <= 150 && x == wolf.X {
		t.Fatal("the wolf should have backed off")
	}
	p.Inventory[ItemTwig] = 3
	before := w.fires[[2]int{tx + 1, ty}].Fuel
	w.tryInteract(p, tx+1, ty)
	if w.fires[[2]int{tx + 1, ty}].Fuel <= before || p.Inventory[ItemTwig] != 0 {
		t.Fatal("twigs should feed it")
	}
	for i := 0; i < fireMax; i += 20 {
		w.tickFires()
	}
	if w.tmap.GetTile(tx+1, ty) != tilemap.TileCampfireOut {
		t.Fatal("the fire should be out by now")
	}
	p.Inventory[ItemWood] = 1
	w.tryInteract(p, tx+1, ty)
	if w.tmap.GetTile(tx+1, ty) != tilemap.TileCampfire {
		t.Fatal("it should light again")
	}
}

func TestFaintingLeavesPartBehind(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	tx, ty := away(w, p)
	p.Life.Known = []KnowID{KnowFire}
	p.Inventory[ItemCampfire] = 1
	w.tryPlace(p, tx+1, ty, ItemCampfire)
	p.X += 500
	p.Inventory[ItemStone], p.Inventory[ItemStoneAxe], p.Inventory[ItemFurs] = 11, 1, 1
	p.HP = 0
	fx, fy := p.tile()
	w.wakeFainted()
	if x, y := tileCenter(tx+1, ty); dist(p.X, p.Y, x, y) > 80 {
		t.Fatal("should wake by the fire")
	}
	if p.HP <= 0 || p.HP > p.MaxHP()/2 || p.Inventory[ItemStone] != 6 || p.Inventory[ItemStoneAxe] != 1 || p.Inventory[ItemFurs] != 1 {
		t.Fatalf("hp %d bag %v", p.HP, p.Inventory)
	}
	other := newcomer(w, "beto")
	if len(w.bundles) != 1 {
		t.Fatal("no bundle")
	}
	for at := range w.bundles {
		if max(at[0]-fx, fx-at[0]) > 2 || max(at[1]-fy, fy-at[1]) > 2 {
			t.Fatalf("bundle at %v, fell at %d,%d", at, fx, fy)
		}
		other.X, other.Y = tileCenter(at[0], at[1])
		w.tryInteract(other, at[0], at[1])
		if other.Inventory[ItemStone] != 0 {
			t.Fatal("took someone else's bundle")
		}
		p.X, p.Y = tileCenter(at[0], at[1])
		w.tryInteract(p, at[0], at[1])
	}
	if p.Inventory[ItemStone] != 11 || len(w.bundles) != 0 {
		t.Fatal("the bundle should come back whole")
	}
}

func TestHomeGrows(t *testing.T) {
	w := testWorld()
	p, q := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := away(w, p)
	p.X, p.Y = tileCenter(tx, ty+2)
	p.Inventory[ItemTent] = 2
	w.tryPlace(p, tx, ty, ItemTent)
	h := w.homeOf("ana")
	if h == nil || !w.canEditTile(p, tx+3, ty+1) || w.canEditTile(q, tx+3, ty+1) {
		t.Fatal("the land should be ana's")
	}
	x, y := p.X, p.Y
	setHour(w, 22)
	p.X, p.Y = tileCenter(tx, ty)
	if (sleepCmd{p.ID}).apply(w); p.Sleep != SleepBed {
		t.Fatal("at home people sleep in bed")
	}
	p.Sleep, p.X, p.Y = Awake, x, y
	p.Inventory[ItemBerries] = 5
	if w.tryDrop(p, ItemBerries, 9); p.Inventory[ItemBerries] != 0 || len(w.ground) != 1 {
		t.Fatal("dropped the berries")
	}
	if w.processPickups(); p.Inventory[ItemBerries] != 0 {
		t.Fatal("picked up at once what was dropped")
	}
	w.tryPlace(p, tx+1, ty+2, ItemTent)
	if len(w.homes) != 1 || p.Inventory[ItemTent] != 1 {
		t.Fatal("one home each")
	}
	w.tryGrowHome(p)
	if w.homeOf("ana").Level != 1 {
		t.Fatal("grew without knowing how")
	}
	p.Life.Known = []KnowID{KnowHut, KnowHouse, KnowBigHouse, KnowStoneHouse, KnowCastle, KnowPalace, KnowMansion, KnowTower, KnowModern, KnowSmartHome, KnowSpaceBase}
	for l := 2; l < len(homeSpecs); l++ {
		for _, c := range homeSpecs[l].Cost {
			p.Inventory[c.Item] = c.Count
		}
		// Everything about it must reach the client, not only the tiles.
		for cy := (ty - 40) / 32; cy <= (ty+40)/32; cy++ {
			for cx := (tx - 40) / 32; cx <= (tx+40)/32; cx++ {
				p.Sent[tilemap.ChunkKey{CX: cx, CY: cy}] = struct{}{}
			}
		}
		said(p, "")
		w.tryGrowHome(p)
		if n := len(p.Outbound); n == cap(p.Outbound) || len(said(p, proto.TypeHome)) != 1 {
			t.Fatalf("level %d: %d messages, and the last ones were lost", l, n)
		}
		h = w.homeOf("ana")
		if h.Level != l {
			t.Fatalf("level %d, want %d: %v", h.Level, l, said(p, proto.TypeSysMsg))
		}
		cx, cy, _ := h.chest()
		if w.tmap.GetTile(cx, cy) != tilemap.TileChest || w.containers[ContainerKey{cx, cy}] == nil {
			t.Fatal("no chest")
		}
		if l == 2 {
			w.containers[ContainerKey{cx, cy}].Inventory[ItemMeat] = 7
		} else if w.containers[ContainerKey{cx, cy}].Inventory[ItemMeat] != 7 {
			t.Fatal("the chest lost its things")
		}
	}
	p.X, p.Y = tileCenter(h.TX, h.TY) // the door is open and the bed can be reached
	setHour(w, 21)
	bx, by := h.bed()
	p.X, p.Y = tileCenter(bx+1, by)
	w.tryInteract(p, bx, by)
	if p.Sleep != SleepBed {
		t.Fatal("can't sleep in it")
	}
	p.Sleep = Awake
	p.X, p.Y = tileCenter(h.TX, h.TY+1)
	w.tryLeaveHome(p)
	if len(w.homes) != 0 || p.Inventory[ItemTent] != 2 || w.zoneAt(tx, ty) != nil || len(w.containers) != 0 {
		t.Fatal("should be all gone")
	}
}

// Someone living as close as possible, or the camp, doesn't keep a home from
// growing; the lands never overlap.
func TestNeighborsLeaveRoom(t *testing.T) {
	w := testWorld()
	p, q := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := away(w, p)
	for i, r := range []*Player{p, q} {
		r.X, r.Y = tileCenter(tx+11*i, ty+1)
		r.Life.Known = []KnowID{KnowHut, KnowHouse, KnowBigHouse, KnowStoneHouse, KnowCastle, KnowPalace, KnowMansion, KnowTower, KnowModern, KnowSmartHome, KnowSpaceBase}
		r.Inventory[ItemTent] = 1
		w.tryPlace(r, tx+11*i, ty, ItemTent)
	}
	if len(w.homes) != 2 {
		t.Fatal("eleven tiles apart is enough for two tents")
	}
	for l := 2; l < len(homeSpecs); l++ {
		for _, r := range []*Player{p, q} {
			for _, c := range homeSpecs[l].Cost {
				r.Inventory[c.Item] = c.Count
			}
			if w.tryGrowHome(r); w.homeOf(r.Name).Level != l {
				t.Fatalf("%s couldn't reach level %d", r.Name, l)
			}
		}
	}
	a, b := w.homeOf("ana"), w.homeOf("beto")
	if a.zone.touches(b.zone) || a.zone.MaxTX+1 != b.zone.MinTX || a.Land[0] != a.fullLand()[0] || b.Land[2] != b.fullLand()[2] {
		t.Fatal("bad lands", a.Land, b.Land)
	}
	for _, h := range []*Home{a, b} {
		x, y := h.corner()
		if x < h.Land[0] || y < h.Land[1] || x+h.spec().W-1 > h.Land[2] || h.TY >= h.Land[3] {
			t.Fatal("the house sticks out of its land")
		}
	}
}

func TestStall(t *testing.T) {
	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	tx, ty := away(w, a)
	b.X, b.Y = a.X, a.Y+20
	a.Inventory[ItemStall], a.Inventory[ItemBread] = 1, 3
	w.tryPlace(a, tx+1, ty, ItemStall)
	w.tryChestTransfer(b, tx+1, ty, ItemBread, 1, true)
	w.tryChestTransfer(a, tx+1, ty, ItemBread, 3, true)
	offer := []proto.StallOffer{{Give: proto.ItemCount{Item: uint16(ItemBread), Count: 2}, Want: proto.ItemCount{Item: uint16(ItemStone), Count: 5}}}
	w.trySetStall(b, tx+1, ty, offer)
	if len(w.stalls[[2]int{tx + 1, ty}].Offers) != 0 {
		t.Fatal("beto changed ana's stall")
	}
	w.trySetStall(a, tx+1, ty, offer)
	b.Inventory[ItemStone] = 12
	w.tryStallBuy(b, tx+1, ty, 0)
	w.tryStallBuy(b, tx+1, ty, 0) // only one loaf left
	if b.Inventory[ItemBread] != 2 || b.Inventory[ItemStone] != 7 {
		t.Fatalf("beto has %v", b.Inventory)
	}
	w.tryChestTransfer(b, tx+1, ty, ItemBread, 1, false)
	if b.Inventory[ItemBread] != 2 {
		t.Fatal("beto took from the stall")
	}
	if c := w.containers[ContainerKey{tx + 1, ty}]; c.Inventory[ItemStone] != 5 || c.Inventory[ItemBread] != 1 {
		t.Fatalf("stall has %v", c.Inventory)
	}
	if w.canMine(b, tx+1, ty) || !w.canMine(a, tx+1, ty) {
		t.Fatal("only its owner can take it down")
	}
}

func TestClanLearnsAndGrows(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	elder := w.npcs[RoleElder]
	p.X, p.Y = elder.X+20, elder.Y+20
	here := func() (n int) {
		for _, n2 := range w.npcs {
			if n2.Side == tilemap.West && n2.Here && n2.Role < RoleBaker {
				n++
			}
		}
		return
	}
	if here() != 3+4 { // the clan and two villages of other peoples
		t.Fatalf("%d people at the start", here())
	}
	w.tryLesson(p, elder.ID, KnowRope)
	if p.knows(KnowRope) {
		t.Fatal("lessons have a price")
	}
	p.Inventory[ItemBerries] = 6
	w.tryLesson(p, elder.ID, KnowRope)
	if !p.knows(KnowRope) {
		t.Fatal("no lesson")
	}
	p.Life.Known = nil
	for _, k := range knowledge {
		p.Life.Known = append(p.Life.Known, k.ID)
	}
	w.tryTell(p, elder.ID, KnowHut)
	if w.clans[0].knows(KnowHut) {
		t.Fatal("the clan skipped steps")
	}
	for _, k := range knowledge {
		clear(p.Inventory)
		if k.Book {
			w.tryTell(p, elder.ID, k.ID)
			if w.clans[0].knows(k.ID) {
				t.Fatal("a complex thing without a book")
			}
			p.Inventory[bookOf(k.ID)] = 1
		}
		w.tryTell(p, elder.ID, k.ID)
	}
	if w.clans[0].era != EraSpace || here() != int(RoleBaker) || w.clans[1].era != EraStone {
		t.Fatalf("era %d with %d people", w.clans[0].era, here())
	}
	if len(w.clans[0].Shelf) == 0 {
		t.Fatal("the books should be on the shelf")
	}
	scribe := w.npcs[RoleScribe]
	p.X, p.Y = scribe.X+20, scribe.Y+20
	clear(p.Inventory)
	p.Inventory[ItemBronzeBar] = 30
	for i, s := range w.swapsOf(scribe) {
		if bookAbout(s.Give.Item) != nil {
			w.trySwap(p, scribe.ID, i, s.Give.Item)
			if p.Inventory[s.Give.Item] != 1 {
				t.Fatal("no book bought")
			}
			w.trySellBook(p, scribe.ID, s.Give.Item)
			break
		}
	}
	if p.Inventory[ItemBronzeBar] != 30-bookSells+bookBuys {
		t.Fatalf("%d bars", p.Inventory[ItemBronzeBar])
	}
}

// Every home of a camp stands on open ground with room in front.
func TestCampsAreOpen(t *testing.T) {
	w := testWorld()
	for i := range w.clans {
		w.clans[i].Known = nil
		for _, k := range knowledge {
			w.clans[i].Known = append(w.clans[i].Known, k.ID)
		}
	}
	w.settleClans()
	for _, n := range w.npcs {
		if !n.Here && n.Role >= RoleBaker { // these come with the buildings
			continue
		}
		if !n.Here {
			t.Fatal("everybody should have come")
		}
		x, y := n.front()
		if tilemap.SolidAt(w.tmap, x, y, 26, 26) {
			t.Errorf("no room in front of %s's home", n.name())
		}
	}
	for _, s := range []tilemap.Side{tilemap.West, tilemap.East} {
		for i := 0; i < 50; i++ {
			if x, y := w.campSpot(s); tilemap.SolidAt(w.tmap, x, y, PlayerSize, PlayerSize) {
				t.Fatalf("side %d: newcomers appear inside something", s)
			}
		}
	}
	a, b := &w.clans[0], &w.clans[1]
	if a.cx >= b.cx || w.tmap.SideOf(a.cx) != tilemap.West || w.tmap.SideOf(b.cx) != tilemap.East {
		t.Fatal("camps on the wrong sides")
	}
}

func TestThingsGrowBack(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	tx, ty := away(w, p)
	w.tmap.SetTile(tx+1, ty, tilemap.TileBush)
	w.tryInteract(p, tx+1, ty)
	if p.Inventory[ItemBerries] < 3 || w.tmap.GetTile(tx+1, ty) != tilemap.TileBushBare {
		t.Fatal("no berries")
	}
	w.clock += 2 * DayLengthTicks
	w.tickRegrow()
	if w.tmap.GetTile(tx+1, ty) != tilemap.TileBush || len(w.regrow) != 0 {
		t.Fatal("the berries should be back")
	}
}

func TestBoats(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	tx, ty := away(w, p)
	for x := tx + 1; x < tx+8; x++ {
		for y := ty - 2; y <= ty+2; y++ {
			w.tmap.SetTile(x, y, tilemap.TileWater)
			if x > tx+4 {
				w.tmap.SetTile(x, y, tilemap.TileDeep)
			}
		}
	}
	p.Inventory[ItemRaft] = 1
	w.tryToggleMount(p, false)
	if p.Vehicle != VehicleRaft {
		t.Fatal("not aboard")
	}
	p.Input = Input{Right: true}
	for i := 0; i < 100; i++ {
		w.movePlayer(p, 0.05)
	}
	if x, _ := p.tile(); x != tx+4 {
		t.Fatalf("the raft should stop at the deep: %d, start %d", x, tx)
	}
	w.tryToggleMount(p, false)
	if !p.aboard() {
		t.Fatal("left the raft in the middle of the water")
	}
	p.Input = Input{Left: true}
	for i := 0; i < 100; i++ {
		w.movePlayer(p, 0.05)
	}
	w.tryToggleMount(p, false)
	if x, _ := p.tile(); p.aboard() || x > tx {
		t.Fatal("should be ashore")
	}
	p.Inventory[ItemBoat] = 1
	w.tryToggleMount(p, false)
	p.Input = Input{Right: true}
	for i := 0; i < 100; i++ {
		w.movePlayer(p, 0.05)
	}
	if x, _ := p.tile(); p.Vehicle != VehicleBoat || x != tx+7 {
		t.Fatalf("the boat should cross: %d of %d", x-tx, 7)
	}
}

func TestTamingAndBow(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	tx, ty := away(w, p)
	fowl := w.addMob(MobFowl, p.X+40, p.Y)
	p.Inventory[ItemWheatSeed] = 5
	mx, my := int(fowl.X)/32, int(fowl.Y)/32
	w.tryInteract(p, mx, my)
	if fowl.Fed != 0 {
		t.Fatal("fed without knowing how")
	}
	p.Life.Known = []KnowID{KnowTaming}
	for i := 0; i < 3; i++ {
		w.tryInteract(p, mx, my)
	}
	if p.Inventory[ItemChicken] != 1 || len(w.mobs) != 0 {
		t.Fatal("should have a chicken")
	}
	rabbit := w.addMob(MobRabbit, p.X+240, p.Y-8)
	p.Inventory[ItemBow], p.Inventory[ItemArrow] = 1, 2
	p.Input = Input{Mine: true, MineX: tx + 7, MineY: ty}
	w.processCombat(p, time.Now())
	for i := 0; i < 20; i++ {
		w.tickProjectiles(0.05, time.Now())
	}
	if rabbit.HP > 0 || p.Inventory[ItemArrow] != 1 || len(w.ground) == 0 {
		t.Fatalf("missed: hp %d arrows %d", rabbit.HP, p.Inventory[ItemArrow])
	}
}

// What the world saves comes back the same.
func TestRestore(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	tx, ty := away(w, p)
	p.Inventory[ItemTent] = 1
	w.tryPlace(p, tx, ty, ItemTent)
	h := w.homeOf("ana")
	w.clans[1].Known = append(w.clans[1].Known, KnowAxe)
	put := func(w2 *World, kind, id string, v any) {
		data, _ := json.Marshal(v)
		if err := w2.Restore(kind, id, string(data)); err != nil {
			t.Fatal(err)
		}
	}
	w2 := NewWorld(w.cfg)
	put(w2, "home", "100", h)
	put(w2, "clan", "1", &w.clans[1])
	put(w2, "fire", "7,8", Campfire{Fuel: 99})
	put(w2, "grow", "9,8", growth{tilemap.TileTree, 5})
	put(w2, "bundle", "1,8", Bundle{"ana", map[ItemID]int{ItemStone: 2}})
	put(w2, "stall", "2,8", Stall{Owner: "ana"})
	put(w2, "factory", "3,8", Factory{Owner: "ana", Make: 51, Fuel: 2, Left: 40})
	put(w2, "post", "4,8", tilemap.TilePump)
	put(w2, "generator", "5,8", Generator{Fuel: 77})
	w2.Open()
	h2 := w2.homeOf("ana")
	if h2 == nil || h2.TX != tx || h2.zone == nil || *h2.zone != *h.zone || w2.nextHome != 101 {
		t.Fatalf("%+v", h2)
	}
	if !slices.Contains(w2.clans[1].Known, KnowAxe) || w2.fires[[2]int{7, 8}].Fuel != 99 || w2.regrow[[2]int{9, 8}].Tile != tilemap.TileTree ||
		w2.bundles[[2]int{1, 8}].Items[ItemStone] != 2 || w2.stalls[[2]int{2, 8}].Owner != "ana" ||
		*w2.factories[[2]int{3, 8}] != (Factory{"ana", 51, 2, 40}) || w2.posts[[2]int{4, 8}] != tilemap.TilePump || w2.generators[[2]int{5, 8}].Fuel != 77 {
		t.Fatal("something is missing")
	}
	if err := w2.Restore("home", "1", `{"Level":99}`); err == nil {
		t.Fatal("bad data accepted")
	}

	// The player's own story too.
	p.Life.Known = []KnowID{KnowRope}
	life, _ := json.Marshal(p.Life)
	resp := make(chan *Player, 1)
	joinCmd{JoinParams{Name: "ana", HasSaved: true, X: p.X, Y: p.Y, Life: string(life), Energy: 50, Day: w2.Day()}, resp}.apply(w2)
	if q := <-resp; !q.Life.Began || !q.knows(KnowRope) || q.HP != 50 || dist(q.X, q.Y, p.X, p.Y) > 100 {
		t.Fatalf("%+v", q.Life)
	}
}

// What people built comes back after a restart, also on the land that the world
// already looked at while setting itself up.
func TestEditsSurviveARestart(t *testing.T) {
	w := NewWorld(Config{Seed: 1, MapCW: 96, MapCH: 48, TickRate: 50 * time.Millisecond, Speed: 200})
	for _, side := range []tilemap.Side{0, 1} {
		cx, cy := w.tmap.Camp(side)
		for d := -40; d <= 40; d += 5 {
			tx, ty := cx+d, cy+22
			w.tmap.AddOverride(tx/tilemap.ChunkSize, ty/tilemap.ChunkSize, tx%tilemap.ChunkSize, ty%tilemap.ChunkSize, tilemap.TileFactory)
			if got := w.tmap.GetTile(tx, ty); got != tilemap.TileFactory {
				t.Fatalf("lost what was at %d,%d: %d", tx, ty, got)
			}
		}
	}
}

// A long, busy run: nothing panics, day beasts and night beasts come and go.
func TestLongRun(t *testing.T) {
	w := testWorld()
	p := newcomer(w, "ana")
	q := newcomer(w, "beto")
	away(w, p)
	q.Life.Side = tilemap.East
	q.X, q.Y = w.campSpot(tilemap.East)
	q.X += 900
	q.X, q.Y = w.freeSpotNear(q.X, q.Y)
	kinds := map[MobType]bool{}
	for i := 0; i < DayLengthTicks+4000; i++ {
		p.HP, q.HP = 90, 90
		p.Input = Input{Right: i/200%2 == 0, Left: i/200%2 == 1, Down: i/90%4 == 0, Up: i/90%4 == 2}
		q.Input = p.Input
		w.tick()
		if i%50 == 0 {
			for _, m := range w.mobs {
				kinds[m.Type] = true
			}
			said(p, "")
			said(q, "")
		}
	}
	var names []string
	for k := range kinds {
		names = append(names, string(rune('0'+k)))
	}
	if len(kinds) < 6 || !kinds[MobRabbit] || !kinds[MobWolf] {
		t.Fatalf("few animals: %s", strings.Join(names, " "))
	}
	t.Log(kinds)
}
