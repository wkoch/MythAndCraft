package game

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

func miner(w *World, name string) *Player {
	p := newcomer(w, name)
	for i := range knowledge {
		p.Life.Known = append(p.Life.Known, knowledge[i].ID)
	}
	p.Inventory = map[ItemID]int{ItemMine: 9, ItemTorch: 5, ItemDiamondPickaxe: 1}
	return p
}

// openMine puts one on the first spot that takes it, away from the camp.
func openMine(t *testing.T, w *World, p *Player) *Mine {
	t.Helper()
	tx, ty := away(w, p)
	for d := 0; d < 40; d++ {
		n := len(w.mines)
		w.tryOpenMine(p, tx+d%8, ty+2+d/8)
		if len(w.mines) > n {
			return w.mines[w.nextMine-1]
		}
	}
	t.Fatal("no place for a mine")
	return nil
}

// reach returns the free tiles one can walk to from a spot, and whatever is
// beside them.
func reach(w *World, f *floor, from [2]int) map[[2]int]bool {
	seen := map[[2]int]bool{from: true}
	for list := [][2]int{from}; len(list) > 0; {
		at := list[0]
		list = list[1:]
		if w.tmap.IsSolid(at[0], at[1]) && at != from {
			continue
		}
		for _, d := range [...][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}} {
			n := [2]int{at[0] + d[0], at[1] + d[1]}
			if !seen[n] && f.plan.Covers(n[0], n[1]) {
				seen[n] = true
				list = append(list, n)
			}
		}
	}
	return seen
}

func TestMineFloors(t *testing.T) {
	w := testWorld()
	id := 1
	for b := range biomeDanger {
		for range 3 {
			m := &Mine{ID: id, Slot: id - 1, Biome: b, TX: 10, TY: 10, Danger: biomeDanger[b]}
			id++
			w.addMine(m)
			for i, f := range m.floors {
				all := reach(w, f, [2]int{f.up[0], f.up[1] + 1})
				if !all[f.up] || i < mineLevels-1 && !all[f.down] {
					t.Fatalf("land %d, level %d: no way between the ladders", b, i+1)
				}
				ores := 0
				for ty := f.plan.MinTY; ty < f.plan.MinTY+f.plan.H; ty++ {
					for tx := f.plan.MinTX; tx < f.plan.MinTX+f.plan.W; tx++ {
						if w.tmap.GetTile(tx, ty).IsOre() {
							ores++
						}
					}
				}
				if ores < 12 {
					t.Errorf("land %d, level %d: only %d ores", b, i+1, ores)
				}
			}
		}
	}
	// No two floors share a chunk.
	used := map[[2]int]int{}
	for _, m := range w.mines {
		for l := range m.floors {
			x, y := w.floorCorner(m, l+1)
			for _, dx := range [...]int{0, tilemap.ChunkSize} {
				k := [2]int{x + dx, y}
				if used[k] != 0 {
					t.Fatalf("mines %d and %d share a floor", used[k], m.ID)
				}
				used[k] = m.ID
			}
		}
	}
}

func TestOpenAndCloseMine(t *testing.T) {
	w := testWorld()
	a, b := miner(w, "ana"), miner(w, "beto")
	b.Life.Known = []KnowID{1, 2}
	tx, ty := away(w, b)
	w.tryPlace(b, tx, ty+2, ItemMine)
	if len(w.mines) != 0 {
		t.Fatal("someone who can't mine opened a mine")
	}
	m := openMine(t, w, a)
	if a.Inventory[ItemMine] != 8 || w.tmap.GetTile(m.TX, m.TY) != tilemap.TileMineDoor {
		t.Fatal("the entrance isn't there")
	}
	a.X, a.Y = tileCenter(m.TX, m.TY+1)
	w.tryInteract(a, m.TX, m.TY)
	if got, level := w.mineAt(a.tile()); got != m || level != 1 {
		t.Fatalf("not on the first level: %v, %d", got, level)
	}
	for l := 1; l < mineLevels; l++ {
		f := m.floors[l-1]
		a.X, a.Y = tileCenter(f.down[0], f.down[1]+1)
		w.tryInteract(a, f.down[0], f.down[1])
		if _, level := w.mineAt(a.tile()); level != l+1 {
			t.Fatalf("on level %d instead of %d", level, l+1)
		}
	}
	if m.Deep != mineLevels {
		t.Error("the deepest level isn't remembered")
	}
	// Nobody rides, pitches a tent or opens a mine down there.
	a.Inventory[ItemHorse], a.Inventory[ItemTent] = 1, 1
	w.tryToggleMount(a, false)
	px, py := a.tile()
	w.tryPlace(a, px+1, py, ItemTent)
	w.tryPlace(a, px+1, py, ItemMine)
	if a.Vehicle != VehicleNone || a.Inventory[ItemTent] != 1 || len(w.mines) != 1 {
		t.Error("something of the land above was done below")
	}
	// It isn't closed on top of people, nor by others.
	if w.inUse(m) == "" {
		t.Error("the mine could be closed with someone inside")
	}
	for l := mineLevels; l > 0; l-- {
		f := m.floors[l-1]
		a.X, a.Y = tileCenter(f.up[0], f.up[1]+1)
		w.tryInteract(a, f.up[0], f.up[1])
	}
	if w.under(a.X, a.Y) {
		t.Fatal("still below")
	}
	if w.canMine(b, m.TX, m.TY) || !w.canMine(a, m.TX, m.TY) {
		t.Error("only the owner may close a mine")
	}
	f := m.floors[0]
	w.closeMine(m)
	if w.tmap.InBounds(f.up[0], f.up[1]) {
		t.Error("the floors are still there")
	}
	if n := openMine(t, w, a); n.Slot == m.Slot || n.ID == m.ID {
		t.Error("the place of a closed mine was used again")
	}
}

func TestMineIsKept(t *testing.T) {
	w := testWorld()
	a := miner(w, "ana")
	m := openMine(t, w, a)
	data, err := json.Marshal(m)
	if err != nil {
		t.Fatal(err)
	}
	w2 := testWorld()
	if err := w2.Restore("mine", spotKey(m.ID, 0), string(data)); err != nil {
		t.Fatal(err)
	}
	m2 := w2.mines[m.ID]
	for l, f := range m.floors {
		for ty := f.plan.MinTY; ty < f.plan.MinTY+f.plan.H; ty++ {
			for tx := f.plan.MinTX; tx < f.plan.MinTX+f.plan.W; tx++ {
				if w.tmap.GetTile(tx, ty) != w2.tmap.GetTile(tx, ty) {
					t.Fatalf("level %d came back different at %d,%d", l+1, tx, ty)
				}
			}
		}
	}
	if m2.floors[0].up != m.floors[0].up || w2.nextMine != m.ID+1 {
		t.Error("the mine came back different")
	}
}

func TestMineDangers(t *testing.T) {
	w := testWorld()
	a := miner(w, "ana")
	a.Inventory[ItemTorch] = 0
	count := func(m *Mine, level int) int {
		f := m.floors[level-1]
		a.X, a.Y = tileCenter(f.up[0], f.up[1]+1)
		w.mobs = map[uint32]*Mob{}
		for range 600 {
			w.tickMines()
		}
		for _, b := range w.mobs {
			if !f.plan.Covers(int(b.X)/tilemap.TileSize, int(b.Y)/tilemap.TileSize) {
				t.Fatal("a creature outside the floor")
			}
		}
		return len(w.mobs)
	}
	home := &Mine{ID: 1, Slot: 0, Owner: "ana", TX: 10, TY: 10, Biome: tilemap.BiomePlains, Home: true}
	swamp := &Mine{ID: 2, Slot: 1, Owner: "ana", TX: 10, TY: 10, Biome: tilemap.BiomeSwamp, Danger: 4}
	w.addMine(home)
	w.addMine(swamp)
	if n := count(home, 1); n != 0 {
		t.Errorf("%d creatures under a home", n)
	}
	if n, deep := count(swamp, 1), count(swamp, 6); n == 0 || deep <= n {
		t.Errorf("%d creatures on the first level of a swamp, %d on the last", n, deep)
	}
	// Only the owner digs under their home.
	b := miner(w, "beto")
	at := home.floors[0].up
	if w.canEditTile(b, at[0]+3, at[1]) || !w.canEditTile(a, at[0]+3, at[1]) {
		t.Error("who digs under a home")
	}
	// Daylight and the weather stay above.
	setHour(w, 12)
	w.setWeather(Storm, HourTicks)
	count(swamp, 6)
	n := len(w.mobs)
	w.trySpawnMobs()
	if len(w.mobs) < n {
		t.Error("the day drove away what lives below")
	}
	if w.chill(a) != 0 || !w.dark(a.X, a.Y) {
		t.Error("it should be dark and sheltered below")
	}
}

func TestLightningHurts(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	x, y := tileCenter(tx, ty)
	a.X, a.Y = x, y
	w.put(tx+1, ty, tilemap.TileTree)
	wolf := w.addMob(MobWolf, x-20, y)
	rabbit := w.addMob(MobRabbit, x, y+20)
	hp, whp := a.HP, wolf.HP
	w.boltLands(bolt{X: x, Y: y}, time.Now())
	if a.HP != hp-boltDamage {
		t.Errorf("energy went from %d to %d", hp, a.HP)
	}
	if wolf.HP >= whp {
		t.Error("the wolf wasn't hurt")
	}
	if w.mobs[rabbit.ID] != nil {
		t.Error("the rabbit survived")
	}
	if w.tmap.GetTile(tx+1, ty) == tilemap.TileTree {
		t.Error("the tree still stands")
	}
	w.zones = append(w.zones, &Zone{Type: ZoneHome, Owner: "ana", MinTX: tx - 5, MinTY: ty - 5, MaxTX: tx + 5, MaxTY: ty + 5})
	hp = a.HP
	a.Away = true
	w.boltLands(bolt{X: x, Y: y}, time.Now())
	if a.HP != hp {
		t.Error("it hurt someone who is in the menu")
	}
}

func TestTongues(t *testing.T) {
	text := "Bom dia, amigo! Traga 3 peixes."
	if inTongue(text, tilemap.East, fluent) != text {
		t.Error("someone fluent should understand it all")
	}
	none := inTongue(text, tilemap.East, 0)
	if strings.Contains(none, "amigo") || !strings.Contains(none, "3") || !strings.HasSuffix(none, ".") || none != inTongue(text, tilemap.East, 0) {
		t.Errorf("nobody should understand %q", none)
	}
	long := strings.Join(firstWords, " ")
	clear := func(k float64) (n int) {
		for i, s := range strings.Fields(inTongue(long, tilemap.West, k)) {
			if s == firstWords[i] {
				n++
			}
		}
		return
	}
	if a, b, c := clear(20), clear(60), clear(95); a >= b || b >= c || c == len(firstWords) {
		t.Errorf("words known: %d, %d, %d of %d", a, b, c, len(firstWords))
	}

	w := testWorld()
	a, b := newcomer(w, "ana"), newcomer(w, "beto")
	b.Life.Side = tilemap.East
	a.Life.Known, b.Life.Known = []KnowID{1, 2, 3}, []KnowID{1, 2}
	b.X, b.Y = a.X, a.Y
	w.say(a, "ana", "amigo")
	if m := said(b, "chat_msg"); len(m) != 1 || m[0]["text"] == "amigo" || m[0]["foreign"] != true {
		t.Errorf("beto heard %v", m)
	}
	if m := said(a, "chat_msg"); len(m) != 1 || m[0]["text"] != "amigo" {
		t.Errorf("ana heard %v", m)
	}
	w.tryTeach(a, b, 3)
	if b.knows(3) {
		t.Error("taught without a tongue in common")
	}
	b.Life.Tongue.Knows = 60
	w.tryTeach(a, b, 3)
	if !b.knows(3) {
		t.Error("half of it should be enough to teach")
	}

	// Living among them, a day at a time.
	a.Life.Tongue = Tongue{}
	n := npcOf(w, tilemap.East, RoleElder)
	a.X, a.Y = n.X, n.Y+40
	b.X, b.Y = 100, 100
	for range 1500 {
		w.tickTongues()
	}
	if k := a.Life.Tongue.Knows; k < perDay-0.1 || k > perDay+0.1 {
		t.Errorf("%.2f after a long day among them", k)
	}
	a.Inventory = map[ItemID]int{ItemBerries: 20, ItemEastPrimer: 1}
	before := a.Life.Tongue.Knows
	w.tryClass(a, n.ID)
	w.tryClass(a, n.ID)
	if k := a.Life.Tongue.Knows; k < before+perClass || k > before+perClass+perTalk+0.1 || a.Inventory[ItemBerries] != 14 {
		t.Errorf("a class took it from %.1f to %.1f", before, k)
	}
	before = a.Life.Tongue.Knows
	w.tryPrimer(a, ItemEastPrimer)
	if a.Life.Tongue.Knows != before {
		t.Error("studied without knowing how to read")
	}
	a.Life.Known = append(a.Life.Known, KnowReading)
	w.tryPrimer(a, ItemEastPrimer)
	w.tryPrimer(a, ItemEastPrimer)
	if a.Life.Tongue.Knows != before+perPrimer {
		t.Error("one lesson a day")
	}
}

func TestSurvey(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := a.tile()
	i := ty/tilemap.ChunkSize*w.tmap.WidthChunks + tx/tilemap.ChunkSize
	a.Life.Seen = make([]byte, (w.tmap.WidthChunks*w.tmap.HeightChunks+7)/8)
	w.trySurvey(a, []int{i, -1, 1 << 30})
	if m := said(a, "survey"); len(m) != 0 {
		t.Fatal("told about a place never seen")
	}
	a.Life.Seen[i/8] |= 1 << (i % 8)
	w.trySurvey(a, []int{i, i + 1, -5})
	m := said(a, "survey")
	if len(m) != 1 {
		t.Fatal("no answer")
	}
	c := m[0]["chunks"].([]any)
	if len(c) != 1 || len(c[0].(map[string]any)["cells"].(string)) != tilemap.ChunkTiles {
		t.Errorf("wrong answer: %v", c)
	}
}

func TestFaintingInAMine(t *testing.T) {
	w := testWorld()
	a := miner(w, "ana")
	m := openMine(t, w, a)
	a.X, a.Y = tileCenter(m.TX, m.TY+1)
	w.tryInteract(a, m.TX, m.TY)
	a.Inventory[ItemStone] = 20
	said(a, "mine")
	a.HP = 0
	w.wakeFainted()
	if w.under(a.X, a.Y) {
		t.Fatal("woke up in the mine")
	}
	if got := said(a, "mine"); len(got) == 0 || got[len(got)-1]["level"] != 0.0 {
		t.Errorf("wasn't told about being outside: %v", got)
	}
}

func TestLightningSparesHomes(t *testing.T) {
	w := testWorld()
	a := newcomer(w, "ana")
	tx, ty := away(w, a)
	a.Inventory = map[ItemID]int{ItemTent: 1}
	w.tryPlace(a, tx, ty+3, ItemTent)
	h := w.homeOf("ana")
	if h == nil {
		t.Fatal("no home")
	}
	a.X, a.Y = tileCenter(h.bed())
	hp := a.HP
	w.boltLands(bolt{X: a.X, Y: a.Y}, time.Now())
	if a.HP != hp {
		t.Error("lightning hurt someone at home")
	}
}
