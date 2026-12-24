package game

import (
	"path/filepath"
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/store"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Everything in the city and every farmhouse can be reached on foot.
func TestCityIsWalkable(t *testing.T) {
	w := dayWorld()
	start := [2]int{w.centerX, w.centerY}
	seen := map[[2]int]bool{start: true}
	for queue := [][2]int{start}; len(queue) > 0; queue = queue[1:] {
		for _, d := range [][2]int{{0, 1}, {1, 0}, {0, -1}, {-1, 0}} {
			n := [2]int{queue[0][0] + d[0], queue[0][1] + d[1]}
			if to, ok := w.doors[n]; ok && !seen[n] {
				seen[n], seen[to] = true, true
				queue = append(queue, to)
			}
			if !seen[n] && !w.tmap.IsSolid(n[0], n[1]) {
				seen[n] = true
				queue = append(queue, n)
			}
		}
	}
	beside := func(x, y int) bool {
		return seen[[2]int{x - 1, y}] || seen[[2]int{x + 1, y}] || seen[[2]int{x, y - 1}] || seen[[2]int{x, y + 1}]
	}
	for _, b := range w.buildings {
		if b.enterable() {
			x, y := b.bed()
			cx, cy := b.chest()
			if !seen[[2]int{x, y}] || !beside(cx, cy) {
				t.Errorf("building of zone %d can't be entered", b.ZoneID)
			}
		}
	}
	for _, list := range [][][2]int{w.marketTiles, w.hospitalTiles, w.forgeTiles, w.boardTiles, w.gardenTiles, {w.shrine}} {
		for _, s := range list {
			if !beside(s[0], s[1]) {
				t.Errorf("can't reach %v", s)
			}
		}
	}
	for _, n := range w.npcs {
		if !seen[[2]int{n.TX, n.TY}] {
			t.Errorf("can't reach %s", n.Name)
		}
	}
}

func TestLayout(t *testing.T) {
	w := dayWorld()
	houses, farms := 0, 0
	for i, z := range w.zones {
		switch z.Type {
		case ZoneSafe:
			continue
		case ZoneHouse:
			houses++
		case ZoneFarm:
			farms++
			field := 0
			for ty := z.MinTY; ty <= z.MaxTY; ty++ {
				for tx := z.MinTX; tx <= z.MaxTX; tx++ {
					switch w.tmap.GetTile(tx, ty) {
					case tilemap.TileGrass, tilemap.TileDirt, tilemap.TileTree, tilemap.TileRock:
						field++
					}
				}
			}
			if field < 2000 {
				t.Errorf("farm %d has only %d tiles to work on", z.ID, field)
			}
			if w.tmap.IsSolid(z.GateTX, z.GateTY) {
				t.Errorf("farm %d has a closed gate", z.ID)
			}
		}
		for _, o := range w.zones[i+1:] {
			if o.Type != ZoneSafe && z.MinTX <= o.MaxTX && o.MinTX <= z.MaxTX && z.MinTY <= o.MaxTY && o.MinTY <= z.MaxTY {
				t.Errorf("zones %d and %d overlap", z.ID, o.ID)
			}
		}
	}
	if houses != HouseCount || farms != FarmCount {
		t.Fatalf("%d houses, %d farms", houses, farms)
	}
}

func TestHousesAreGivenAndPrivate(t *testing.T) {
	w := dayWorld()
	a, b, guest := joinAndGet(t, w, "a"), joinAndGet(t, w, "b"), joinAndGet(t, w, "")
	ha, hb := w.ownedZone("a", ZoneHouse), w.ownedZone("b", ZoneHouse)
	if ha == nil || hb == nil || ha == hb {
		t.Fatal("each player should get a house")
	}
	if !w.indoors(a.X, a.Y) || w.indoors(guest.X, guest.Y) {
		t.Fatal("newcomers wake up at home, guests on the square")
	}
	if w.giveHouse(a) != ha {
		t.Fatal("one house each")
	}
	x, y := w.buildingOf(ha.ID).chest()
	a.X, a.Y = tileCenter(x, y+1)
	b.X, b.Y = a.X, a.Y
	a.Inventory[ItemWood], b.Inventory[ItemWood] = 5, 5
	w.tryChestTransfer(a, x, y, ItemWood, 5, true)
	w.tryChestTransfer(b, x, y, ItemWood, 2, false)
	w.tryChestTransfer(b, x, y, ItemWood, 2, true)
	if got := w.containers[ContainerKey{x, y}].Inventory[ItemWood]; got != 5 || b.Inventory[ItemWood] != 5 {
		t.Fatalf("only the owner uses the chest: %d", got)
	}
	for i := 0; i < HouseCount; i++ {
		joinAndGet(t, w, string(rune('A'+i)))
	}
	if w.freeHouse() != nil {
		t.Fatal("the city should be full")
	}
}

// Every job can be finished, pays what the board says, once a day.
func TestJobs(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "a")
	bx, by := w.boardTiles[0][0], w.boardTiles[0][1]
	for k := JobKind(1); k <= jobKinds; k++ {
		p.X, p.Y = tileCenter(bx, by+1)
		before, pay := p.Money, w.jobPay(k)
		w.tryTakeJob(p, k)
		if p.Life.Job == nil {
			t.Fatalf("job %d not taken", k)
		}
		for steps := 0; p.Life.Job != nil && steps < 50; steps++ {
			switch j := p.Life.Job; k {
			case JobLitter, JobParcel:
				p.X, p.Y = tileCenter(j.Spots[0][0], j.Spots[0][1])
				w.tickJob(p)
			case JobGarden:
				p.X, p.Y = tileCenter(j.Spots[0][0], j.Spots[0][1]+1)
				w.tryInteract(p, j.Spots[0][0], j.Spots[0][1])
			case JobWood, JobStone, JobFish, JobCoal:
				if steps == 1 {
					p.Inventory[jobSpecs[k].Item] = j.Need + 1
				}
				if reply, _ := w.tryDeliver(p, npcDoctor); reply != "" {
					t.Fatal("the doctor ordered nothing")
				}
				w.tryDeliver(p, jobSpecs[k].To)
			case JobHunt:
				w.countKill(p, MobSlime)
			}
		}
		if p.Life.Job != nil || p.Money != before+pay {
			t.Fatalf("job %d: left %+v, earned %d of %d", k, p.Life.Job, p.Money-before, pay)
		}
		p.X, p.Y = tileCenter(bx, by+1)
		if w.tryTakeJob(p, k); p.Life.Job != nil {
			t.Fatalf("job %d offered twice in a day", k)
		}
	}
	if p.Inventory[ItemWood] != 1 || p.Inventory[ItemStone] != 1 {
		t.Fatal("the carpenter should keep only what was ordered")
	}
	w.clock += DayLengthTicks
	if w.tryTakeJob(p, JobLitter); p.Life.Job == nil {
		t.Fatal("new day, new jobs")
	}
	if w.tryTakeJob(p, JobWood); p.Life.Job.Kind != JobLitter {
		t.Fatal("one job at a time")
	}
	if w.tryTakeJob(p, 0); p.Life.Job != nil {
		t.Fatal("jobs can be given up")
	}
}

func TestStory(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "a")
	at := func(want int) {
		t.Helper()
		if w.tickLife(); p.Life.Goal != want {
			t.Fatalf("goal %d, want %d", p.Life.Goal, want)
		}
	}
	at(0)
	w.tryTalkNPC(p, w.npcs[0].TX, w.npcs[0].TY)
	at(1)
	p.Life.Jobs++
	at(2)
	p.Life.Slept = true
	at(3)
	p.Life.Fish = 1
	at(4)
	p.Money = FarmPrice
	at(5)
	farm := firstFarm(w)
	p.X, p.Y = tileCenter(farm.GateTX, farm.GateTY)
	w.tryBuyFarm(p)
	at(6)
	p.Life.Wheat = 30
	at(7)
	p.Life.Deep = 5
	at(8)
	w.animals[1] = newAnimal(1, AnimalCow, 0, 0, "a", time.Now())
	at(9)
}

// Moving an old village save keeps what its people had.
func TestUpgradeLayout(t *testing.T) {
	st, err := store.Open(filepath.Join(t.TempDir(), "old.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	tile := func(tx, ty int, tl tilemap.Tile) store.TileOverride {
		return store.TileOverride{CX: tx / 32, CY: ty / 32, LX: tx % 32, LY: ty % 32, Tile: uint16(tl)}
	}
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	must(st.SetHouseOwner(7, "ana"))  // old plot: tiles 249..252 × 277..280
	must(st.SetFarmOwner(101, "bia")) // old plot: tiles 272..277 × 242..247
	must(st.UpsertTileOverrides([]store.TileOverride{
		tile(249, 277, tilemap.TileWall), tile(250, 277, tilemap.TileDoorOpen), tile(251, 278, tilemap.TileChest),
		tile(273, 243, tilemap.TileBed), tile(20, 30, tilemap.TileWall)}))
	must(st.UpsertContainers([]store.ContainerRecord{{TX: 251, TY: 278, Inventory: `{"2":9}`}, {TX: 21, TY: 30, Inventory: `{"1":3}`}}))
	must(st.UpsertCrops([]store.CropRecord{{TX: 274, TY: 244}}))
	must(st.UpsertAnimals([]store.AnimalRecord{{ID: 3, Type: uint8(AnimalCow), X: 275 * 32, Y: 245 * 32, Owner: "bia"}}))

	w := dayWorld()
	must(w.UpgradeLayout(st))
	houses, err := st.LoadHouses()
	must(err)
	if houses[7] != "ana" || len(houses) != 2 {
		t.Fatalf("houses: %v", houses)
	}
	chests, err := st.LoadContainers()
	must(err)
	got := map[string]map[ItemID]int{}
	for _, c := range chests {
		owner := "wild"
		if z := w.zoneAt(c.TX, c.TY); z != nil {
			owner = houses[z.ID]
			if w.tmap.GetTile(c.TX, c.TY) != tilemap.TileChest {
				t.Fatal("no chest where the things were put")
			}
		}
		got[owner] = UnmarshalInventory(c.Inventory)
	}
	a, b := got["ana"], got["bia"]
	if a[ItemBrick] != 1 || a[ItemDoor] != 1 || a[ItemChest] != 1 || a[ItemStone] != 9 ||
		b[ItemBed] != 1 || b[ItemWheatSeed] != 1 || b[ItemCow] != 1 || got["wild"][ItemWood] != 3 {
		t.Fatalf("things lost: %v", got)
	}
	tiles, err := st.LoadTileOverrides()
	must(err)
	crops, _ := st.LoadCrops()
	animals, _ := st.LoadAnimals()
	if len(tiles) != 1 || len(crops)+len(animals) != 0 {
		t.Fatalf("left behind: %v %v %v", tiles, crops, animals)
	}
	if v, err := st.Layout(); err != nil || v != LayoutVersion {
		t.Fatalf("layout %d %v", v, err)
	}
}
