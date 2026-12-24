package game

import (
	"math"
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

func fixWorld() *World {
	return NewWorld(Config{TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 16, MapCH: 16})
}

func fixJoin(w *World, jp JoinParams) *Player {
	ch := make(chan *Player, 1)
	joinCmd{params: jp, resp: ch}.apply(w)
	return <-ch
}

func standOn(p *Player, tx, ty int) {
	p.X = float64(tx)*tilemap.TileSize + tilemap.TileSize/2
	p.Y = float64(ty)*tilemap.TileSize + tilemap.TileSize/2
}

func TestOnlyOwnerHarvests(t *testing.T) {
	w := fixWorld()
	owner, thief := fixJoin(w, JoinParams{Name: "dona"}), fixJoin(w, JoinParams{Name: "ladrao"})
	f := firstFarm(w)
	f.Owner = "dona"
	tx, ty := f.MinTX, f.MinTY
	w.tmap.SetTile(tx, ty, tilemap.TileSoil)
	w.AddCrop(tx, ty, CropWheat, time.Hour, false)
	w.AddAnimal(1, AnimalChicken, 0, 0, "dona", time.Now().Add(-time.Hour))
	standOn(thief, tx, ty)
	standOn(owner, tx, ty)
	w.animals[1].X, w.animals[1].Y = float64((tx+1)*tilemap.TileSize+16), float64(ty*tilemap.TileSize+16)

	w.tryInteract(thief, tx, ty)
	w.tryInteract(thief, tx+1, ty)
	if n := inventoryTotal(thief.Inventory); n != 0 {
		t.Fatalf("a stranger took %d items from someone's farm", n)
	}
	w.tryInteract(owner, tx, ty)
	w.tryInteract(owner, tx+1, ty)
	if owner.Inventory[ItemWheat] != cropTypes[CropWheat].Yield || owner.Inventory[ItemEgg] != 1 {
		t.Fatalf("owner should harvest wheat and egg, got %v", owner.Inventory)
	}
}

func TestBreakingLeavesBiomeFloor(t *testing.T) {
	w := fixWorld()
	p := fixJoin(w, JoinParams{Name: "m"})
	checked := map[tilemap.Biome]bool{}
	for ty := 0; ty < w.tmap.HeightTiles(); ty++ {
		for tx := 0; tx < w.tmap.WidthTiles(); tx++ {
			b := w.tmap.BiomeAt(tx, ty)
			if checked[b] || w.zoneAt(tx, ty) != nil || w.tmap.GetTile(tx, ty) != tilemap.TileRock {
				continue
			}
			checked[b] = true
			want := w.tmap.GroundAt(tx, ty)
			w.breakTile(p, tx, ty, tilemap.TileRock)
			if got := w.tmap.GetTile(tx, ty); got != want {
				t.Fatalf("biome %d: floor = %d, want %d", b, got, want)
			}
			if b == tilemap.BiomeSnow && want != tilemap.TileSnow {
				t.Fatalf("snow rock should leave snow, got %d", want)
			}
		}
	}
	if !checked[tilemap.BiomeSnow] {
		t.Fatal("no snow rock sampled")
	}
}

// A mining tool must bring in clearly more than the 7 wood it costs.
func TestToolsPayOff(t *testing.T) {
	for _, c := range []struct {
		item ItemID
		tile tilemap.Tile
		min  float64
	}{
		{ItemWoodAxe, tilemap.TileTree, 14}, {ItemWoodPickaxe, tilemap.TileRock, 14},
		{ItemStoneAxe, tilemap.TileTree, 40}, {ItemStonePickaxe, tilemap.TileRock, 40},
	} {
		s := toolSpecs[c.item]
		perTile := math.Ceil(float64(c.tile.HP()) / float64(s.MineMul))
		if n := float64(s.Durability) / perTile; n < c.min {
			t.Errorf("tool %d lasts %.1f tiles, want ≥ %.0f", c.item, n, c.min)
		}
	}
}

func TestJoinUnsticksFromSolid(t *testing.T) {
	w := fixWorld()
	w.tmap.SetTile(100, 100, tilemap.TileWall)
	p := fixJoin(w, JoinParams{Name: "x", HasSaved: true, X: 100*32 + 16, Y: 100*32 + 16})
	if tilemap.SolidAt(w.tmap, p.X, p.Y, p.W, p.H) {
		t.Fatal("player joined inside a solid tile")
	}
	if math.Hypot(p.X-(100*32+16), p.Y-(100*32+16)) > 32*8 {
		t.Fatalf("player moved too far: %.0f,%.0f", p.X, p.Y)
	}
}

// What people built comes back after a restart, also on the land that the world
// already looked at while setting itself up.
func TestEditsSurviveARestart(t *testing.T) {
	w := NewWorld(Config{Seed: 1, MapCW: 16, MapCH: 16, TickRate: 50 * time.Millisecond, Speed: 200})
	for cy := range 16 {
		for cx := range 16 {
			w.tmap.AddOverride(cx, cy, 5, 5, tilemap.TileWall)
			if w.tmap.GetTile(cx*tilemap.ChunkSize+5, cy*tilemap.ChunkSize+5) != tilemap.TileWall {
				t.Errorf("chunk %d,%d lost its edits", cx, cy)
			}
		}
	}
}
