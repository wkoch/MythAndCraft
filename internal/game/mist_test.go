package game

import (
	"encoding/json"
	"math"
	"testing"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

func countTiles(w *World, t tilemap.Tile) int {
	n := 0
	for y := cityMinY; y <= cityMaxY; y++ {
		for x := cityMinX; x <= cityMaxX; x++ {
			if w.tmap.GetTile(w.centerX+x, w.centerY+y) == t {
				n++
			}
		}
	}
	return n
}

// onSquare puts a player in the open, away from the lanterns.
func onSquare(w *World, p *Player) { p.X, p.Y = tileCenter(w.centerX, w.centerY+4) }

func runMist(w *World, seconds float64) {
	for i := 0.0; i < seconds; i += 0.05 {
		w.clock++
		w.tickMist(0.05)
	}
}

func TestMistComesAndGoes(t *testing.T) {
	w := dayWorld()
	grass := countTiles(w, tilemap.TileGrass)
	setHour(w, 22)
	w.tickMist(0.05)
	if w.mist.on || countTiles(w, tilemap.TileLily) != 0 {
		t.Fatal("no mist before its hour")
	}
	setHour(w, MistHour)
	w.tickMist(0.05)
	if !w.mist.on || len(w.mist.shades) != shadeCount || countTiles(w, tilemap.TileLily) != lilyCount {
		t.Fatalf("on %v, %d shades, %d flowers", w.mist.on, len(w.mist.shades), countTiles(w, tilemap.TileLily))
	}
	w.clock += 6 * HourTicks
	w.tickMist(0.05)
	if w.mist.on || len(w.mist.shades) != 0 || countTiles(w, tilemap.TileGrass) != grass {
		t.Fatal("the morning should leave nothing behind")
	}
	w.clock = (SeasonDays - 1) * DayLengthTicks
	setHour(w, MistHour)
	if w.tickMist(0.05); w.mist.on || !w.isFestival() {
		t.Fatal("the night of the lanterns has no mist")
	}
}

func TestCalm(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "a")
	s := &p.Life.Spirit
	setHour(w, MistHour)
	onSquare(w, p)
	w.tickMist(0.05)
	w.mist.shades, w.mist.nextBell = nil, math.MaxUint64
	runMist(w, 40)
	if s.Worry < 30 || s.Broke != 1<<RuleHome {
		t.Fatalf("40 s in the mist: worry %.0f, broke %b", s.Worry, s.Broke)
	}
	before := s.Worry
	p.X, p.Y = tileCenter(w.centerX-12, w.centerY-6) // under a lantern
	if runMist(w, 5); s.Worry > before {
		t.Fatal("a lantern keeps the fear away")
	}
	onSquare(w, p)
	s.Worry = worryMax
	hp := p.HP
	if runMist(w, 5); p.HP > hp-4 {
		t.Fatalf("panic drains energy: %d of %d", p.HP, hp)
	}
	p.HP = 0
	if w.sendFaintedToHospital(); s.Worry != worryAwaking || !w.indoors(p.X, p.Y) {
		t.Fatal("the hospital calms people down")
	}
	if runMist(w, 40); s.Worry != 0 {
		t.Fatalf("still worried indoors: %.0f", s.Worry)
	}
	// The peaceful mode has none of it.
	w.tryShrine(p, proto.Shrine{Do: proto.ShrineQuiet, N: 1})
	onSquare(w, p)
	w.addShade()
	w.mist.shades[0].X, w.mist.shades[0].Y = p.X, p.Y
	if runMist(w, 40); s.Worry != 0 || w.shadesFor(p) != nil || p.HP != p.MaxHP() {
		t.Fatal("the peaceful mode is not peaceful")
	}
}

func TestShades(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "a")
	setHour(w, MistHour)
	onSquare(w, p)
	w.tickMist(0.05)
	w.mist.nextBell = math.MaxUint64
	one := func(dx float64) *Shade {
		w.mist.shades, w.mist.comeback = nil, nil
		w.addShade()
		s := w.mist.shades[0]
		s.X, s.Y = p.X+dx, p.Y
		s.TX, s.TY = s.X, s.Y
		return s
	}
	hp := p.HP
	p.Input.Right = true
	one(120)
	if runMist(w, 2); p.HP != hp-shadeEnergy || p.Life.Spirit.Worry < 25 || len(w.mist.shades) != 0 {
		t.Fatalf("caught: energy %d, worry %.0f, shades %d", p.HP, p.Life.Spirit.Worry, len(w.mist.shades))
	}
	if runMist(w, 9); len(w.mist.shades) != 1 {
		t.Fatal("the shade should come back elsewhere")
	}
	p.Input.Right = false
	s := one(120)
	if w.tickShades(0.05); s.Prey != "" {
		t.Fatal("who stands still isn't seen from afar")
	}
	p.Inventory[ItemSalt] = 1
	w.tryUse(p, ItemSalt)
	if w.tickShades(0.05); len(w.mist.shades) != 0 || p.Inventory[ItemSalt] != 0 {
		t.Fatal("salt drives shades away")
	}
	p.SaltUntil = 0
	s = one(120)
	b := w.buildingOf(w.ownedZone("a", ZoneHouse).ID)
	p.X, p.Y = tileCenter(b.TX+3, b.TY+3)
	s.X, s.Y, s.Prey, s.Until = p.X, p.Y, p.ID, w.clock+1000
	hp = p.HP
	if runMist(w, 2); p.HP != hp || s.Prey != "" {
		t.Fatal("no shade hurts anyone at home")
	}
}

func TestBell(t *testing.T) {
	w := dayWorld()
	walker, still := joinAndGet(t, w, "a"), joinAndGet(t, w, "b")
	setHour(w, MistHour)
	onSquare(w, walker)
	onSquare(w, still)
	w.tickMist(0.05)
	walker.Input.Up = true
	w.mist.nextBell = w.clock + 1
	w.mist.shades = w.mist.shades[:1]
	w.mist.shades[0].X, w.mist.shades[0].Y = walker.X+800, walker.Y
	if runMist(w, 1); walker.Heard {
		t.Fatal("there is a moment to stop")
	}
	runMist(w, 1)
	if !walker.Heard || still.Heard || walker.Life.Spirit.Broke&(1<<RuleBell) == 0 || w.mist.shades[0].Prey != walker.ID {
		t.Fatal("the bell gives away who walks, and nobody else")
	}
}

func TestShrine(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "a")
	s := &p.Life.Spirit
	do := func(what string, n int) { w.tryShrine(p, proto.Shrine{Do: what, N: n}) }
	p.Inventory[ItemPumpkinPie], p.Inventory[ItemWoodAxe] = 5, 1
	do(proto.ShrineOffer, int(ItemPumpkinPie))
	if s.Faith != 0 {
		t.Fatal("offerings are made at the shrine")
	}
	p.X, p.Y = tileCenter(w.shrine[0], w.shrine[1]+1)
	s.Worry = 100
	do(proto.ShrineOffer, int(ItemPumpkinPie))
	do(proto.ShrineOffer, int(ItemWoodAxe))
	do(proto.ShrinePray, 0)
	do(proto.ShrinePray, 0)
	if s.Faith != 21 || s.Worry > 40 || p.Inventory[ItemPumpkinPie] != 4 || p.Inventory[ItemWoodAxe] != 1 {
		t.Fatalf("faith %d, worry %.0f, bag %v", s.Faith, s.Worry, p.Inventory)
	}
	if do(proto.ShrineBuy, int(CharmVigor)); len(s.Owned) != 0 {
		t.Fatal("amulets cost faith")
	}
	s.Faith = 200
	speed, hp := p.EffectiveSpeed(), p.MaxHP()
	do(proto.ShrineBuy, int(CharmVigor))
	do(proto.ShrineBuy, int(CharmWind))
	do(proto.ShrineBuy, int(CharmWind))
	do(proto.ShrineBuy, int(CharmCalm))
	if len(s.Owned) != 3 || len(s.Worn) != MaxWorn || s.Faith != 60 || p.EffectiveSpeed() <= speed || p.MaxHP() != hp+vigorBonus {
		t.Fatalf("%+v, speed %.0f, energy %d", s, p.EffectiveSpeed(), p.MaxHP())
	}
	p.HP = p.MaxHP()
	if do(proto.ShrineWear, int(CharmCalm)); !p.wears(CharmCalm) || p.wears(CharmVigor) || p.HP != hp {
		t.Fatalf("the oldest amulet gives its place: %+v", s.Worn)
	}
	money := p.Money
	do(proto.ShrineTake, 0)
	do(proto.ShrineTake, 0)
	if p.Money != money+coinsPlate || s.Broke != 1<<RulePlate || s.Worry < 20 {
		t.Fatal("robbing the altar pays once a day, and costs")
	}
	// All of it is kept.
	data, err := json.Marshal(p.Life)
	var back Life
	if err != nil || json.Unmarshal(data, &back) != nil || back.Spirit.Faith != s.Faith || len(back.Spirit.Worn) != 2 || back.Spirit.Broke != s.Broke {
		t.Fatalf("saved %s", data)
	}
}

func TestStrangerAndLilies(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "a")
	s := &p.Life.Spirit
	setHour(w, MistHour)
	w.tickMist(0.05)
	x, y, ok := w.strangerFor(p)
	if !ok {
		t.Fatal("someone should be out there")
	}
	w.tryShrine(p, proto.Shrine{Do: proto.StrangerTake})
	if s.Broke != 0 {
		t.Fatal("too far to take anything")
	}
	p.X, p.Y = x, y+tilemap.TileSize
	if !w.tryStranger(p, int(x)/tilemap.TileSize, int(y)/tilemap.TileSize) {
		t.Fatal("the stranger should offer something")
	}
	w.tryShrine(p, proto.Shrine{Do: proto.StrangerTake})
	got := inventoryTotal(p.Inventory)
	w.tryShrine(p, proto.Shrine{Do: proto.StrangerTake})
	if got == 0 || inventoryTotal(p.Inventory) != got || s.Worry < 40 || s.Broke&(1<<RuleFace) == 0 {
		t.Fatalf("one gift a night: %v, worry %.0f", p.Inventory, s.Worry)
	}
	lily := w.mist.lilies[0]
	p.X, p.Y = tileCenter(lily[0], lily[1])
	had := p.Inventory[ItemRedLily]
	w.tryInteract(p, lily[0], lily[1])
	if p.Inventory[ItemRedLily] != had+1 || w.tmap.GetTile(lily[0], lily[1]) != tilemap.TileGrass || s.Broke&(1<<RuleLily) == 0 {
		t.Fatal("the flower should be picked")
	}
}
