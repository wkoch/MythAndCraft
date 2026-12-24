package game

import (
	"encoding/json"
	"math"
	"testing"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/store"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Every stop of every routine can be walked to from every other, on tiles
// nobody shares, and each resident has something to say about everything.
func TestRoutinesAreWalkable(t *testing.T) {
	w := dayWorld()
	taken := map[[2]int]string{}
	at := map[string][2]int{}
	for name, pl := range places {
		if pl.Label == "" || len(pl.Spots) == 0 {
			t.Errorf("place %q is empty", name)
		}
		for _, s := range pl.Spots {
			x, y := w.tileOf(name, s)
			tile := [2]int{x, y}
			if other, dup := taken[tile]; dup && other != name {
				t.Errorf("%s and %s share %v", name, other, tile)
			}
			taken[tile] = name
			at[name] = tile
			if w.stepCost(tile[0], tile[1]) == 0 {
				t.Errorf("%s: nobody can stand on %d,%d", name, s.X, s.Y)
			}
			if w.walkway([2]int{w.centerX, w.centerY}, tile) == nil {
				t.Errorf("%s: no way to %d,%d", name, s.X, s.Y)
			}
		}
	}
	for _, n := range w.npcs {
		home := w.publicBuilding(homes[n.ID]).Room.Home
		if other, dup := taken[home]; dup {
			t.Errorf("%s blocks the door of %s", other, n.Name)
		}
		if w.walkway([2]int{w.centerX, w.centerY}, home) == nil {
			t.Errorf("%s can't get home", n.Name)
		}
		last := 0
		for _, s := range routines[n.ID] {
			if _, ok := places[s.Place]; !ok && s.Place != placeHome || s.Hour <= last {
				t.Errorf("%s: bad stop %+v", n.Name, s)
			}
			last = s.Hour
		}
		k := folks[n.ID]
		for _, line := range []string{k.Loved, k.Liked, k.Meh, k.Bad, k.Birthday, k.Wet, k.Snow, k.Evening, k.Sunday, k.Early.Line, k.Perk, k.Late.Line, k.Best} {
			if line == "" {
				t.Errorf("%s has a line missing", n.Name)
			}
		}
		if len(k.Low) == 0 || len(k.Mid) == 0 || len(k.High) == 0 || k.Day < 1 || k.Day > SeasonDays || k.Early.Count == 0 || k.Late.Count == 0 {
			t.Errorf("%s is incomplete", n.Name)
		}
		seen := map[ItemID]bool{}
		for _, list := range [][]ItemID{k.Loves, k.Likes, k.Dislikes} {
			for _, i := range list {
				if seen[i] || !canGift(i) {
					t.Errorf("%s: %v listed twice or not a gift", n.Name, i)
				}
				seen[i] = true
			}
		}
	}
}

// Through a whole week everyone walks without jumps or walls, is where the
// routine says soon after each change, and is home at night.
func TestResidentsFollowTheirDay(t *testing.T) {
	w := dayWorld()
	w.weatherUntil = math.MaxUint64
	kinds := []Weather{Sunny, Rain, Snowfall, Storm, Cloudy, Fog, Sunny}
	for i := 0; i < SeasonDays*DayLengthTicks; i++ {
		w.tickCount++
		w.clock++
		if i%DayLengthTicks == 5000 {
			w.weather = kinds[i/DayLengthTicks]
		}
		before := make([][2]float64, len(w.npcs))
		for j, n := range w.npcs {
			before[j] = [2]float64{n.X, n.Y}
		}
		w.tickNPCs(0.05)
		for j, n := range w.npcs {
			if d := math.Hypot(n.X-before[j][0], n.Y-before[j][1]); d > npcSpeed*0.05+0.01 &&
				w.doors[[2]int{int(before[j][0]) / tilemap.TileSize, int(before[j][1]) / tilemap.TileSize}] == [2]int{} {
				t.Fatalf("%s jumped at hour %d", n.Name, w.hour())
			}
			if w.tmap.IsSolid(n.TX, n.TY) {
				t.Fatalf("%s is inside a wall at %d,%d", n.Name, n.TX-w.centerX, n.TY-w.centerY)
			}
			h := w.hour()
			if (h >= 22 || h < 6) && !n.Inside {
				t.Fatalf("%s is out at %dh", n.Name, h)
			}
			if h == 9 && w.clock%HourTicks == 900 && w.weather == Sunny && n.Inside {
				t.Fatalf("%s is home on a sunny morning", n.Name)
			}
			if w.weather == Storm && w.clock%DayLengthTicks == 14*HourTicks && !n.Inside {
				t.Fatalf("%s is out in the storm", n.Name)
			}
		}
	}
	// The last day was a Sunday; it ends at 7h of the next, so look back.
	setHour(w, 15)
	w.clock -= DayLengthTicks
	w.weather = Sunny
	w.placeNPCs()
	for _, n := range w.npcs {
		if !w.isSunday() || n.place != placeSquare {
			t.Fatalf("%s spends Sunday (%v) at %q", n.Name, w.isSunday(), n.place)
		}
	}
}

func beside(p *Player, n *NPC) { p.X, p.Y = n.X, n.Y+tilemap.TileSize }

func lastDialogue(t *testing.T, p *Player) proto.NPCDialogue {
	t.Helper()
	var last proto.NPCDialogue
	for {
		select {
		case data := <-p.Outbound:
			var m proto.NPCDialogue
			if json.Unmarshal(data, &m) == nil && m.T == proto.TypeNPCDialogue {
				last = m
			}
		default:
			return last
		}
	}
}

func TestFriendshipGrows(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "ana")
	n := w.npc(npcMerchant)
	beside(p, n)
	for i := 0; i < 3; i++ {
		talkCmd{p.ID, n.ID}.apply(w)
	}
	f := p.Life.friend(n.ID)
	if f.Points != pointsTalk || f.Talks != 3 {
		t.Fatalf("after three talks in a day: %+v", f)
	}
	if m := lastDialogue(t, p); m.NPC != n.ID || len(m.Lines) == 0 || !m.CanGift {
		t.Fatalf("dialogue %+v", m)
	}

	// One gift a day; what they love counts most and is remembered.
	p.Inventory[ItemDiamond] = 2
	giftCmd{p.ID, n.ID, ItemDiamond}.apply(w)
	giftCmd{p.ID, n.ID, ItemDiamond}.apply(w)
	if p.Inventory[ItemDiamond] != 1 || f.Points != pointsTalk+pointsLove || len(f.Known) != 1 {
		t.Fatalf("after the gift: %d diamonds, %+v", p.Inventory[ItemDiamond], f)
	}
	w.clock += DayLengthTicks
	p.Inventory[ItemWoodAxe] = 1
	giftCmd{p.ID, n.ID, ItemWoodAxe}.apply(w)
	if p.Inventory[ItemWoodAxe] != 1 || f.Gave == w.Day() {
		t.Fatal("tools are not gifts")
	}
	p.Inventory[ItemBone] = 1
	giftCmd{p.ID, n.ID, ItemBone}.apply(w)
	if f.Points != pointsTalk+pointsLove+pointsDislike || len(f.Known) != 1 {
		t.Fatalf("after a bad gift: %+v", f)
	}
	// From across town nothing happens.
	w.clock += DayLengthTicks
	p.X += 400
	giftCmd{p.ID, n.ID, ItemDiamond}.apply(w)
	talkCmd{p.ID, n.ID}.apply(w)
	if p.Inventory[ItemDiamond] != 1 || f.Talks != 3 {
		t.Fatal("reached from too far")
	}
}

func TestBirthdayGift(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "bia")
	n := w.npc(npcMayor)
	w.clock = uint64(int(folks[n.ID].Season)*SeasonDays+folks[n.ID].Day-1)*DayLengthTicks + 8*HourTicks
	if !w.isBirthday(n.ID) {
		t.Fatalf("day %d of season %d is not the birthday", w.Day(), w.SeasonNow())
	}
	beside(p, n)
	p.Inventory[ItemBread] = 1
	w.tryGift(p, n.ID, ItemBread)
	if got := p.Life.friend(n.ID).Points; got != birthdayTimes*pointsLike {
		t.Fatalf("birthday gift gave %d", got)
	}
}

func TestMilestonesAndPerks(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "caio")
	n := w.npc(npcSmith)
	beside(p, n)
	f := p.Life.friend(n.ID)
	f.Points = MaxHearts * HeartPoints
	k := folks[n.ID]
	for i, want := range []string{k.Early.Line, k.Perk, k.Late.Line, k.Best} {
		w.talk(p, n)
		if m := lastDialogue(t, p); len(m.Lines) != 1 || m.Lines[0] != want {
			t.Fatalf("milestone %d: %+v", i, m)
		}
	}
	w.talk(p, n)
	if p.Inventory[ItemCopperBar] != k.Early.Count || p.Inventory[ItemGoldBar] != k.Late.Count || f.Marks != 15 {
		t.Fatalf("presents: %v, marks %b", p.Inventory, f.Marks)
	}

	if p.hospitalBill() != HospitalBill || p.priceFor(100) != 100 || w.payFor(p, JobWood) != w.jobPay(JobWood) {
		t.Fatal("perks of people who aren't friends yet")
	}
	for id := range folks {
		p.Life.friend(id).Points = PerkHearts * HeartPoints
	}
	if p.hospitalBill() != HospitalBill/2 || p.priceFor(100) != 90 || p.priceFor(5) != 5 ||
		w.payFor(p, JobWood) <= w.jobPay(JobWood) || p.extraWood(tilemap.TileTree) != 1 || p.extraWood(tilemap.TileRock) != 0 {
		t.Fatal("perks missing")
	}
	p.Inventory[ItemWoodPickaxe] = 1
	uses := toolSpecs[ItemWoodPickaxe].Durability
	for i := int16(0); i < uses+uses/2-1; i++ {
		w.wearTool(p, ItemWoodPickaxe)
	}
	if p.Inventory[ItemWoodPickaxe] != 1 {
		t.Fatal("the pickaxe broke too soon")
	}
	if w.wearTool(p, ItemWoodPickaxe); p.Inventory[ItemWoodPickaxe] != 0 {
		t.Fatal("the pickaxe never breaks")
	}

	// All of it survives the save.
	raw, err := json.Marshal(p.Life)
	if err != nil {
		t.Fatal(err)
	}
	var back Life
	if err := json.Unmarshal(raw, &back); err != nil || back.Friends[n.ID] == nil || back.Friends[n.ID].Marks != 15 {
		t.Fatalf("life %s: %v", raw, err)
	}
}

// At night people answer the door only for what can't wait.
func TestKnockingOnDoors(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "davi")
	w.RestoreClock(store.Clock{Ticks: 23 * HourTicks, WeatherUntil: 100 * DayLengthTicks})
	mayor, smith, fisher := w.npc(npcMayor), w.npc(npcSmith), w.npc(npcFisher)
	if !mayor.Inside || !smith.Inside {
		t.Fatal("nobody is home at 23h")
	}
	beside(p, mayor)
	if w.tryInteract(p, mayor.TX, mayor.TY-1); !p.Life.Talked {
		t.Fatal("the mayor should always welcome newcomers")
	}
	if w.tryInteract(p, mayor.TX, mayor.TY); p.Life.friend(npcMayor).Talks != 1 {
		t.Fatal("the mayor should be asleep")
	}
	beside(p, smith)
	if w.tryInteract(p, fisher.TX, fisher.TY); !p.Life.Rod || p.Life.friend(npcSmith).Talks != 0 {
		t.Fatal("the rod should be there at any hour")
	}
	p.Life.Job = &Job{Kind: JobCoal, Need: 2, Pay: 10}
	p.Inventory[ItemCoal] = 2
	if w.tryInteract(p, smith.TX, smith.TY); p.Life.Jobs != 1 || p.Life.friend(npcSmith).Points != pointsJob+pointsTalk {
		t.Fatalf("delivery at night: %+v", p.Life.friend(npcSmith))
	}
	p.Inventory[ItemMeat] = 1
	if w.tryGift(p, npcSmith, ItemMeat); p.Inventory[ItemMeat] != 1 {
		t.Fatal("gifts wait for the morning")
	}
}

// A conversation holds them, facing the player, and then they go on.
func TestTalkingHoldsThem(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "eva")
	n := w.npc(npcMayor)
	setHour(w, 10)
	w.clock += 100
	for i := 0; i < 40; i++ {
		w.tickCount++
		w.tickNPCs(0.05)
	}
	x, y := n.X, n.Y
	if len(n.path) == 0 {
		t.Fatal("the mayor should be on the way")
	}
	p.X, p.Y = x-40, y
	w.talk(p, n)
	for i := 0; i < talkTicks-1; i++ {
		w.tickCount++
		w.tickNPCs(0.05)
	}
	if n.X != x || n.Y != y || n.Face != FaceLeft {
		t.Fatalf("moved to %.0f,%.0f facing %d", n.X-x, n.Y-y, n.Face)
	}
	for i := 0; i < 10; i++ {
		w.tickCount++
		w.tickNPCs(0.05)
	}
	if n.X == x && n.Y == y {
		t.Fatal("still waiting")
	}
}
