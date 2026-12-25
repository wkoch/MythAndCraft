package game

import (
	"encoding/json"
	"fmt"
	"log"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Things picked by hand, and how the wild grows back.

type gathering struct {
	Item     ItemID
	Min, Max int
	Days     int // until there is more
}

var gatherTable = map[tilemap.Tile]gathering{
	tilemap.TilePebbles:   {ItemStone, 2, 3, 2},
	tilemap.TileTwigs:     {ItemTwig, 2, 4, 1},
	tilemap.TileTallGrass: {ItemFiber, 2, 3, 1},
	tilemap.TileBush:      {ItemBerries, 3, 5, 1},
	tilemap.TileFlint:     {ItemFlint, 1, 2, 2},
	tilemap.TileClay:      {ItemClay, 2, 3, 2},
	tilemap.TileHerb:      {ItemHerb, 1, 2, 2},
	tilemap.TileMushroom:  {ItemMushroom, 1, 3, 1},
	tilemap.TileWildGrain: {ItemWheatSeed, 1, 3, 2},
	tilemap.TileOilSeep:   {ItemOil, 2, 3, 1},
}

// regrowDays is how long big things take to come back.
func regrowDays(t tilemap.Tile) int {
	switch {
	case t == tilemap.TileTree:
		return 5
	case t == tilemap.TileRock:
		return 6
	case t.IsOre():
		return 8
	case t == tilemap.TileMoonRock:
		return 4
	case t == tilemap.TileMoonCrystal:
		return 6
	}
	return 0
}

// tryGather picks what is on a tile. Reports whether there was anything.
func (w *World) tryGather(p *Player, tx, ty int, t tilemap.Tile) bool {
	g, ok := gatherTable[t]
	if !ok {
		return false
	}
	if !w.canEditTile(p, tx, ty) {
		w.sendSysMsg(p, "Isto fica no terreno de outra pessoa.")
		return true
	}
	if p.room(g.Item) == 0 {
		w.sendSysMsg(p, "Sua bolsa está cheia. Largue algo, guarde num baú ou faça uma bolsa maior.")
		return true
	}
	left := w.tmap.GroundAt(tx, ty)
	if t == tilemap.TileBush {
		left = tilemap.TileBushBare
	}
	w.put(tx, ty, left)
	w.growBack(tx, ty, t, g.Days)
	w.give(p, g.Item, g.Min+mobRNG.Intn(g.Max-g.Min+1))
	// Someone who plants recognizes other seeds in the grass.
	if t == tilemap.TileTallGrass && p.knows(KnowFarming) && mobRNG.Intn(6) == 0 {
		var fits []ItemID
		for _, c := range cropTypes {
			if c.growsIn(w.SeasonNow()) {
				fits = append(fits, c.Seed)
			}
		}
		w.give(p, fits[mobRNG.Intn(len(fits))], 1+mobRNG.Intn(2))
	}
	w.sendInventory(p)
	return true
}

// growth is something that will come back to its place.
type growth struct {
	Tile tilemap.Tile
	At   uint64 // clock tick
}

func spotKey(tx, ty int) string { return fmt.Sprint(tx, ",", ty) }

func (w *World) growBack(tx, ty int, t tilemap.Tile, days int) {
	g := growth{Tile: t, At: w.clock + uint64(days*DayLengthTicks) + uint64(mobRNG.Intn(DayLengthTicks/2))}
	w.regrow[[2]int{tx, ty}] = g
	w.save("grow", spotKey(tx, ty), g)
}

// tickRegrow brings back what is due, unless someone built or planted there.
func (w *World) tickRegrow() {
	for at, g := range w.regrow {
		if w.clock < g.At {
			continue
		}
		tx, ty := at[0], at[1]
		now := w.tmap.GetTile(tx, ty)
		free := now == w.tmap.GroundAt(tx, ty) || now == tilemap.TileBushBare
		if g.Tile.IsSolid() && now != tilemap.TileBushBare {
			free = free && !w.tileOccupied(tx, ty) && w.zoneAt(tx, ty) == nil
		}
		if !free {
			g.At = w.clock + DayLengthTicks
			if w.zoneAt(tx, ty) != nil { // it belongs to someone now
				delete(w.regrow, at)
				w.save("grow", spotKey(tx, ty), nil)
				continue
			}
			w.regrow[at] = g
			continue
		}
		delete(w.regrow, at)
		w.save("grow", spotKey(tx, ty), nil)
		w.put(tx, ty, g.Tile)
	}
}

// put changes a tile for everyone, and in the save.
func (w *World) put(tx, ty int, t tilemap.Tile) {
	w.tmap.SetTile(tx, ty, t)
	w.broadcastTileChange(tx, ty, t)
	if w.persister != nil {
		w.recordTile(tx, ty, t)
	}
}

// save keeps a small thing of the world as JSON; nil forgets it.
func (w *World) save(kind, id string, v any) {
	if w.persister == nil {
		return
	}
	if v == nil {
		w.persister.RecordThing(kind, id, "")
		return
	}
	data, err := json.Marshal(v)
	if err != nil {
		log.Printf("world: save %s %s: %v", kind, id, err)
		return
	}
	w.persister.RecordThing(kind, id, string(data))
}

// give adds items to a player's bag, as practice too. What doesn't fit falls
// to the ground. The caller sends the inventory.
func (w *World) give(p *Player, item ItemID, n int) {
	granted, over := w.grantItemsCapped(p, item, n)
	if over > 0 {
		w.dropOnGround(item, over, p.X, p.Y)
		w.sendSysMsg(p, "Sua bolsa está cheia. O que não coube ficou no chão.")
	}
	w.did(p, got(item), granted)
}
