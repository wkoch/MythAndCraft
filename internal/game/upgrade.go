package game

import (
	"fmt"

	"github.com/wkoch/MythAndCraft/internal/store"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// UpgradeLayout moves a save from the old village (4×4 plots, 6×6 farms) to
// the city. What players had built on the land the city now covers can't stay,
// so the pieces and the contents of their chests are put in the chest of
// their new house. Ownership, items, money and everything built in the wild
// are kept. Call on a fresh world, before any restore.
func (w *World) UpgradeLayout(st *store.Store) error {
	houses, err := st.LoadHouses()
	if err != nil {
		return err
	}
	farms, err := st.LoadFarms()
	if err != nil {
		return err
	}
	// oldOwner answers with the previous layout: houses in rows of 5, south
	// of the center; farms in rows of 5, to the east.
	oldOwner := func(tx, ty int) string {
		if x, y := tx-(w.centerX-12), ty-(w.centerY+16); x >= 0 && y >= 0 && x < 25 && y < 20 {
			return houses[y/5*5+x/5+1]
		}
		if x, y := tx-(w.centerX+16), ty-(w.centerY-14); x >= 0 && y >= 0 && x < 35 && y < 28 {
			return farms[FarmIDBase+y/7*5+x/7+1]
		}
		return ""
	}
	chests := map[string]map[ItemID]int{} // by owner
	give := func(owner string, item ItemID, n int) {
		if owner == "" {
			return
		}
		if chests[owner] == nil {
			chests[owner] = map[ItemID]int{}
		}
		chests[owner][item] += n
	}

	move := store.LayoutMove{Version: LayoutVersion, Houses: houses}
	overrides, err := st.LoadTileOverrides()
	if err != nil {
		return err
	}
	for _, o := range overrides {
		tx, ty := o.CX*tilemap.ChunkSize+o.LX, o.CY*tilemap.ChunkSize+o.LY
		if !w.plan.Covers(tx, ty) {
			continue
		}
		move.Tiles = append(move.Tiles, o)
		if t := tilemap.Tile(o.Tile); t >= tilemap.TileWall && t <= tilemap.TileChest {
			if item, ok := DropFor(t); ok {
				give(oldOwner(tx, ty), item, 1)
			}
		}
	}
	containers, err := st.LoadContainers()
	if err != nil {
		return err
	}
	for _, c := range containers {
		if w.plan.Covers(c.TX, c.TY) {
			move.Chests = append(move.Chests, c)
			for item, n := range UnmarshalInventory(c.Inventory) {
				give(oldOwner(c.TX, c.TY), item, n)
			}
		}
	}
	crops, err := st.LoadCrops()
	if err != nil {
		return err
	}
	for _, c := range crops {
		if w.plan.Covers(c.TX, c.TY) {
			move.Crops = append(move.Crops, c)
			give(oldOwner(c.TX, c.TY), ItemWheatSeed, 1)
		}
	}
	animals, err := st.LoadAnimals()
	if err != nil {
		return err
	}
	for _, a := range animals {
		if w.plan.Covers(int(a.X)/tilemap.TileSize, int(a.Y)/tilemap.TileSize) {
			move.Animals = append(move.Animals, a)
			give(a.Owner, animalTypes[AnimalType(a.Type)].Item, 1)
		}
	}

	w.ApplyHouseOwners(houses)
	for owner, items := range chests {
		house := w.giveHouse(&Player{Name: owner})
		if house == nil {
			return fmt.Errorf("no house for %s", owner)
		}
		houses[house.ID] = owner
		raw, err := marshalInventory(items)
		if err != nil {
			return err
		}
		tx, ty := w.buildingOf(house.ID).chest()
		move.NewChest = append(move.NewChest, store.ContainerRecord{TX: tx, TY: ty, Inventory: raw})
	}
	return st.ApplyLayout(move)
}
