package game

import (
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// inSeason moves the clock to the first morning of a season.
func inSeason(w *World, s Season) {
	w.clock = uint64(int(s)*SeasonDays*DayLengthTicks + (DawnHour+1)*HourTicks)
	w.weather = Sunny
}

func TestCropTable(t *testing.T) {
	if len(cropTypes) != tilemap.MaxCropKind+1 {
		t.Fatalf("%d crops, tiles for %d", len(cropTypes), tilemap.MaxCropKind+1)
	}
	seen := map[tilemap.Tile]bool{GhostChickenTile: true, GhostCowTile: true}
	for k, c := range cropTypes {
		if c.Name == "" || c.Again >= c.Grow || c.Yield < 1 {
			t.Errorf("crop %d is badly described: %+v", k, c)
		}
		if got, ok := CropForSeed(c.Seed); !ok || int(got) != k {
			t.Errorf("%s: seed gives %d", c.Name, got)
		}
		seed, _ := BuyPrice(c.Seed)
		price, _ := SellPrice(c.Item)
		if gain := price*c.Yield - seed; gain <= 0 && c.Again == 0 {
			t.Errorf("%s: a harvest loses money", c.Name)
		}
		// Income per tile in a watered season, planting again when needed.
		season := time.Duration(len(c.Seasons)*SeasonDays) * 20 * time.Minute
		if len(c.Seasons) == allSeasons {
			season = SeasonDays * 20 * time.Minute
		}
		var gain int
		if c.Again > 0 {
			gain = (1+int((season-c.Grow)/c.Again))*price*c.Yield - seed
		} else {
			gain = int(season/c.Grow) * (price*c.Yield - seed)
		}
		perDay := gain * int(20*time.Minute) / int(season)
		t.Logf("%-10s $ %d por dia", c.Name, perDay)
		if perDay < 14 || perDay > 40 {
			t.Errorf("%s: $ %d per tile and day is out of balance", c.Name, perDay)
		}
		stages := map[tilemap.Tile]bool{}
		for g := time.Duration(0); g <= c.Grow; g += time.Second {
			for _, wet := range []bool{false, true} {
				stages[(&Crop{Kind: CropKind(k), Grown: g, Wet: wet}).tile()] = true
			}
		}
		want := 7
		if k == 0 {
			want = 5
		}
		if len(stages) != want {
			t.Errorf("%s shows %d pictures, want %d", c.Name, len(stages), want)
		}
		for s := range stages {
			if seen[s] || !s.IsCrop() || s.IsSolid() {
				t.Errorf("%s: bad tile %d", c.Name, s)
			}
			seen[s] = true
		}
	}
	if tilemap.TileSoil.IsCrop() || tilemap.TileForge.IsCrop() || tilemap.Tile(99).IsCrop() || tilemap.Tile(188).IsCrop() {
		t.Error("these aren't crops")
	}
}

// Dishes must not lose money, or nobody would cook.
func TestDishes(t *testing.T) {
	for _, r := range recipes {
		if r.ID < 29 {
			continue
		}
		in := 0
		for _, i := range r.Inputs {
			p, ok := SellPrice(i.Item)
			if !ok {
				t.Errorf("recipe %d: %d has no price", r.ID, i.Item)
			}
			in += p * i.Count
		}
		out, _ := SellPrice(r.Outputs[0].Item)
		if _, eat := ConsumableFor(r.Outputs[0].Item); !eat || out <= in {
			t.Errorf("recipe %d: worth %d, made of %d, food: %v", r.ID, out, in, eat)
		}
	}
}

func TestCropSeasons(t *testing.T) {
	w := dayWorld()
	inSeason(w, Summer)
	resp := make(chan *Player, 1)
	joinCmd{params: JoinParams{Name: "farmer"}, resp: resp}.apply(w)
	p := <-resp
	tx, ty := w.centerX+60, w.centerY+10
	p.X, p.Y = float64(tx)*tilemap.TileSize+16, float64(ty)*tilemap.TileSize+16
	key := CropKey{TX: tx, TY: ty}
	w.tmap.SetTile(tx, ty, tilemap.TileSoil)

	// Only what grows in summer can be planted.
	p.Inventory[ItemPotatoSeed], p.Inventory[ItemTomatoSeed] = 1, 1
	w.tryPlace(p, tx, ty, ItemPotatoSeed)
	if w.crops[key] != nil || p.Inventory[ItemPotatoSeed] != 1 {
		t.Fatal("planted a potato in summer")
	}
	w.tryPlace(p, tx, ty, ItemTomatoSeed)
	c := w.crops[key]
	if c == nil || c.Kind != CropTomato {
		t.Fatal("tomato not planted")
	}

	// It bears again without being planted again.
	c.Wet = true
	w.tickCrops(c.kind().Grow)
	for i := 0; i < 2; i++ {
		had := p.Inventory[ItemTomato]
		w.tryHarvest(p, tx, ty)
		if p.Inventory[ItemTomato]-had != 3 || w.crops[key] != c || c.stage() != 2 {
			t.Fatalf("harvest %d: %d tomatoes, stage %d", i, p.Inventory[ItemTomato]-had, c.stage())
		}
		c.Wet = true
		w.tickCrops(c.kind().Again - time.Second)
		if c.ripe() {
			t.Fatal("ripe too soon")
		}
		w.tickCrops(time.Second)
		if !c.ripe() {
			t.Fatal("should be ripe again")
		}
	}

	// Out of season what is ripe can still be picked, then it stops.
	inSeason(w, Autumn)
	w.tryHarvest(p, tx, ty)
	if p.Inventory[ItemTomato] != 9 {
		t.Fatal("a ripe plant was lost with the season")
	}
	grown := c.Grown
	c.Wet = true
	w.tickCrops(time.Hour)
	if c.Grown != grown {
		t.Fatal("tomato grew in autumn")
	}
	w.tryInteract(p, tx, ty)
	if w.crops[key] != nil || p.Inventory[ItemTomatoSeed] != 1 || w.tmap.GetTile(tx, ty) != tilemap.TileSoil {
		t.Fatal("not uprooted")
	}

	// The market sells the season's seeds.
	p.Money = 500
	m := w.marketTiles[0]
	p.X, p.Y = float64(m[0])*tilemap.TileSize+16, float64(m[1]+1)*tilemap.TileSize+16
	w.tryBuy(p, ItemStrawberrySeed, 1)
	w.tryBuy(p, ItemPumpkinSeed, 2)
	if p.Inventory[ItemStrawberrySeed] != 0 || p.Inventory[ItemPumpkinSeed] != 2 || p.Money != 410 {
		t.Fatalf("bought %d strawberry and %d pumpkin seeds, $ %d left", p.Inventory[ItemStrawberrySeed], p.Inventory[ItemPumpkinSeed], p.Money)
	}
}

// The community garden follows the calendar.
func TestGardenSeasons(t *testing.T) {
	w := dayWorld()
	for s := Spring; s <= Winter; s++ {
		inSeason(w, s)
		w.clock -= 2 * HourTicks // 5h, the day before
		if s == Spring {
			w.clock += 4 * 7 * DayLengthTicks
		}
		for i := 0; i < 2*HourTicks; i++ {
			w.tickClock()
		}
		if w.SeasonNow() != s {
			t.Fatalf("season %d, want %d", w.SeasonNow(), s)
		}
		seen := map[tilemap.Tile]bool{}
		for _, g := range w.gardenTiles {
			seen[w.tmap.GetTile(g[0], g[1])] = true
		}
		for row, k := range gardenRows[s] {
			if !cropTypes[k].growsIn(s) || !seen[tilemap.CropTile(uint8(k), row+1, false)] {
				t.Errorf("season %d: %s missing from the garden", s, cropTypes[k].Name)
			}
		}
		if len(seen) != 3 {
			t.Errorf("season %d: %d kinds of tile", s, len(seen))
		}
	}
	if w.seasonNews() != "Chegou o inverno! No mercado há sementes de couve e alho. Plantas de outra estação param de crescer." {
		t.Error(w.seasonNews())
	}
}
