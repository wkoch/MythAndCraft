package game

import (
	"fmt"
	"math/rand"
	"strings"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Mines. Whoever knows how may open one almost anywhere, and what is down
// there depends on the land above: its rocks and also its beasts. Under
// someone's own land it is quiet. The floors are chunks below the map (see
// Map.Under), with nothing between them, so that nobody sees or hears from one
// what goes on in another.

const (
	mineLevels = 6
	floorTW    = 2 * tilemap.ChunkSize
	floorTH    = tilemap.ChunkSize
	floorEvery = 3 // chunks from a floor to the next one beside it
	minesEach  = 5 // how many one person may have
	mineGap    = 8 // tiles between two entrances
)

// Mine is saved as JSON.
type Mine struct {
	ID     int
	Owner  string
	TX, TY int // the entrance
	Slot   int // its place among the mines of its side
	Biome  tilemap.Biome
	Danger int
	Home   bool `json:",omitempty"` // under the owner's land: only they dig
	Deep   int  // the deepest floor someone has been to
	Gone   bool `json:",omitempty"` // closed; its floors aren't used again

	floors [mineLevels]*floor
}

// floor is one level of a mine.
type floor struct {
	plan     *tilemap.Plan
	up, down [2]int // ladders; down is of no use on the last one
}

// under reports whether a height on the map, in pixels, is that of the mines.
func (w *World) under(x, y float64) bool {
	return w.offMap(y) && w.realmAt(int(x)/tilemap.TileSize, int(y)/tilemap.TileSize) == RealmEarth
}

// offMap reports whether a point is in a mine or in another world.
func (w *World) offMap(y float64) bool { return w.tmap.Under(int(y) / tilemap.TileSize) }

// dark reports whether it is as dark as night there.
func (w *World) dark(x, y float64) bool {
	if w.offMap(y) {
		return w.under(x, y)
	}
	return w.isNight()
}

// --- What is down there ---

// biomeDanger is how bad the mines of each land are, from 1.
var biomeDanger = map[tilemap.Biome]int{
	tilemap.BiomePlains: 1, tilemap.BiomeBeach: 1, tilemap.BiomeForest: 2, tilemap.BiomeQuarry: 2,
	tilemap.BiomeGreatForest: 3, tilemap.BiomeSwamp: 4, tilemap.BiomeSnow: 3, tilemap.BiomeMountain: 4, tilemap.BiomeIce: 4,
}

var biomeNames = map[tilemap.Biome]string{
	tilemap.BiomePlains: "campo", tilemap.BiomeBeach: "praia", tilemap.BiomeForest: "floresta", tilemap.BiomeQuarry: "terra pedregosa",
	tilemap.BiomeGreatForest: "grande floresta", tilemap.BiomeSwamp: "pântano", tilemap.BiomeSnow: "neve", tilemap.BiomeMountain: "montanha", tilemap.BiomeIce: "gelo",
}

// lode is something in the rock, from a level on.
type lode struct {
	Tile   tilemap.Tile
	Weight int
	From   int
}

var lodes = map[tilemap.Biome][]lode{
	tilemap.BiomePlains:      {{tilemap.TileCoal, 6, 1}, {tilemap.TileCopperOre, 5, 1}, {tilemap.TileTinOre, 3, 2}, {tilemap.TileIronOre, 4, 2}, {tilemap.TileGoldOre, 2, 5}, {tilemap.TileDiamond, 1, 6}},
	tilemap.BiomeBeach:       {{tilemap.TileSaltpeter, 5, 1}, {tilemap.TileCopperOre, 5, 1}, {tilemap.TileTinOre, 4, 1}, {tilemap.TileAmethyst, 3, 3}, {tilemap.TileGoldOre, 2, 4}, {tilemap.TileDiamond, 1, 6}},
	tilemap.BiomeForest:      {{tilemap.TileCoal, 9, 1}, {tilemap.TileCopperOre, 4, 1}, {tilemap.TileIronOre, 4, 2}, {tilemap.TileSaltpeter, 2, 2}, {tilemap.TileAmethyst, 2, 4}, {tilemap.TileDiamond, 1, 6}},
	tilemap.BiomeQuarry:      {{tilemap.TileCopperOre, 6, 1}, {tilemap.TileTinOre, 6, 1}, {tilemap.TileCoal, 4, 1}, {tilemap.TileIronOre, 6, 2}, {tilemap.TileGoldOre, 3, 4}, {tilemap.TileDiamond, 1, 5}},
	tilemap.BiomeGreatForest: {{tilemap.TileCoal, 5, 1}, {tilemap.TileIronOre, 4, 1}, {tilemap.TileAmethyst, 5, 2}, {tilemap.TileSaltpeter, 2, 2}, {tilemap.TileGoldOre, 2, 4}, {tilemap.TileDiamond, 1, 5}},
	tilemap.BiomeSwamp:       {{tilemap.TileSulfur, 6, 1}, {tilemap.TileSaltpeter, 6, 1}, {tilemap.TileCoal, 3, 1}, {tilemap.TileIronOre, 2, 2}, {tilemap.TileAmethyst, 2, 4}, {tilemap.TileDiamond, 1, 5}},
	tilemap.BiomeSnow:        {{tilemap.TileIronOre, 6, 1}, {tilemap.TileCoal, 5, 1}, {tilemap.TileAmethyst, 3, 2}, {tilemap.TileGoldOre, 3, 3}, {tilemap.TileDiamond, 2, 4}},
	tilemap.BiomeMountain:    {{tilemap.TileIronOre, 7, 1}, {tilemap.TileCoal, 4, 1}, {tilemap.TileGoldOre, 4, 2}, {tilemap.TileSulfur, 3, 2}, {tilemap.TileAmethyst, 2, 2}, {tilemap.TileDiamond, 2, 4}},
	tilemap.BiomeIce:         {{tilemap.TileIronOre, 5, 1}, {tilemap.TileGoldOre, 4, 2}, {tilemap.TileAmethyst, 3, 2}, {tilemap.TileDiamond, 3, 3}},
}

// caveFinds is what lies on the ground, to be picked by hand.
var caveFinds = map[tilemap.Biome][]tilemap.Tile{
	tilemap.BiomePlains: {tilemap.TileClay, tilemap.TileFlint}, tilemap.BiomeBeach: {tilemap.TileClay, tilemap.TilePebbles},
	tilemap.BiomeForest: {tilemap.TileMushroom, tilemap.TileFlint}, tilemap.BiomeGreatForest: {tilemap.TileMushroom},
	tilemap.BiomeSwamp: {tilemap.TileOilSeep, tilemap.TileMushroom, tilemap.TileClay}, tilemap.BiomeSnow: {tilemap.TileFlint, tilemap.TileOilSeep},
	tilemap.BiomeQuarry: {tilemap.TileFlint, tilemap.TilePebbles}, tilemap.BiomeMountain: {tilemap.TileFlint, tilemap.TilePebbles}, tilemap.BiomeIce: {tilemap.TileFlint},
}

// dweller is a creature of the dark, and how dangerous a floor has to be for
// it to live there.
type dweller struct {
	Mob      MobType
	Weight   float64
	From, To int
	In       []tilemap.Biome // nil = anywhere
}

var dwellers = []dweller{
	{MobBat, 40, 1, 9, nil},
	{MobWolf, 20, 1, 4, []tilemap.Biome{tilemap.BiomePlains, tilemap.BiomeForest, tilemap.BiomeSnow, tilemap.BiomeGreatForest}},
	{MobSkeleton, 28, 2, 9, nil},
	{MobBear, 16, 2, 6, []tilemap.Biome{tilemap.BiomeForest, tilemap.BiomeGreatForest, tilemap.BiomeMountain}},
	{MobGhost, 22, 3, 9, []tilemap.Biome{tilemap.BiomeSwamp, tilemap.BiomeGreatForest, tilemap.BiomeQuarry}},
	{MobYeti, 30, 3, 9, []tilemap.Biome{tilemap.BiomeSnow, tilemap.BiomeIce}},
	{MobVampire, 22, 4, 9, []tilemap.Biome{tilemap.BiomeSwamp, tilemap.BiomeBeach}},
	{MobGolem, 24, 4, 9, nil},
	{MobOgre, 20, 5, 9, nil},
}

// dangerOf is how bad a mine opened there would be, on its first floor.
func (w *World) dangerOf(tx, ty int) (danger int, home bool) {
	if z := w.zoneAt(tx, ty); z != nil && z.Type == ZoneHome {
		return 0, true
	}
	danger = biomeDanger[w.tmap.BiomeAt(tx, ty)]
	x, y := tileCenter(tx, ty)
	for _, pl := range w.places {
		if px, py := tileCenter(pl.TX, pl.TY); pl.Kind == PlaceLair && near(x, y, px, py, 60*tilemap.TileSize) {
			danger += 2
		}
	}
	return max(1, danger), false
}

// dangerAt is how bad a floor is: 0 is safe.
func (m *Mine) dangerAt(level int) int {
	if m.Home {
		return max(0, (level-3)/2)
	}
	return min(9, m.Danger+level/2)
}

func dangerName(d int) string {
	switch {
	case d == 0:
		return "tranquilo"
	case d <= 2:
		return "pouco perigoso"
	case d <= 4:
		return "perigoso"
	}
	return "muito perigoso"
}

// --- Digging the floors ---

// corner returns the top-left tile of a floor.
func (w *World) floorCorner(m *Mine, level int) (tx, ty int) {
	half := w.tmap.WidthChunks / 2
	each := max(1, half/floorEvery)
	col := m.Slot%each*floorEvery + int(w.tmap.SideOf(m.TX))*half
	row := w.tmap.UnderRow() + 2*(m.Slot/each*mineLevels+level-1)
	return col * tilemap.ChunkSize, row * tilemap.ChunkSize
}

// digFloor makes a level: a row of caves with rock around them. The same mine
// always comes out the same.
func (w *World) digFloor(m *Mine, level int) *floor {
	const edge = 4
	rng := rand.New(rand.NewSource(w.cfg.Seed*1_000_003 + int64(m.ID)*131 + int64(level)))
	x0, y0 := w.floorCorner(m, level)
	var open [floorTW][floorTH]bool
	inside := func(x, y int) bool { return x >= edge && y >= edge && x < floorTW-edge && y < floorTH-edge }
	dig := func(cx, cy, rx, ry int) {
		for y := cy - ry; y <= cy+ry; y++ {
			for x := cx - rx; x <= cx+rx; x++ {
				dx, dy := float64(x-cx)/(float64(rx)+0.4), float64(y-cy)/(float64(ry)+0.4)
				if inside(x, y) && dx*dx+dy*dy <= 1 {
					open[x][y] = true
				}
			}
		}
	}
	tunnel := func(a, b [2]int) {
		x, y := a[0], a[1]
		for x != b[0] || y != b[1] {
			switch across := rng.Intn(5) < 3; {
			case x != b[0] && (across || y == b[1]):
				x += sign(b[0] - x)
			default:
				y += sign(b[1] - y)
			}
			dig(x, y, 1, 1)
		}
	}
	const rooms = 7
	var room [rooms][2]int
	for i := range room {
		room[i] = [2]int{edge + 5 + i*(floorTW-2*edge-10)/(rooms-1) + rng.Intn(5) - 2, edge + 4 + rng.Intn(floorTH-2*edge-8)}
		dig(room[i][0], room[i][1], 3+rng.Intn(4), 2+rng.Intn(3))
		dig(room[i][0]+rng.Intn(7)-3, room[i][1]+rng.Intn(5)-2, 2+rng.Intn(3), 2+rng.Intn(2))
		if i > 0 {
			tunnel(room[i-1], room[i])
		}
	}
	for range 2 {
		tunnel(room[rng.Intn(rooms)], room[rng.Intn(rooms)])
	}

	// Rock that can be dug around the caves, and beyond it only the mountain.
	const thick = 3
	f := &floor{plan: tilemap.NewPlan(x0, y0, floorTW, floorTH)}
	var soft [][2]int
	for y := range floorTH {
		for x := range floorTW {
			f.plan.SetGround(x0+x, y0+y, tilemap.TileCave)
			if open[x][y] {
				continue
			}
			t := tilemap.TileCaveWall
			for by := y - thick; by <= y+thick && t != tilemap.TileRock; by++ {
				for bx := x - thick; bx <= x+thick; bx++ {
					if inside(x, y) && inside(bx, by) && open[bx][by] {
						t = tilemap.TileRock
						break
					}
				}
			}
			if t == tilemap.TileRock {
				soft = append(soft, [2]int{x, y})
			}
			f.plan.Put(x0+x, y0+y, t)
		}
	}
	first, last := room[0], room[rooms-1]
	if level%2 == 0 { // the way down is at the other end each time
		first, last = last, first
	}
	put := func(x, y int, t tilemap.Tile) { f.plan.Put(x0+x, y0+y, t) }
	at := func(x, y int) tilemap.Tile { return f.plan.At(x0+x, y0+y) }

	// Veins.
	var kinds []lode
	total := 0
	for _, l := range lodes[m.Biome] {
		if l.From <= level {
			kinds = append(kinds, l)
			total += l.Weight
		}
	}
	for range 9 + 2*level {
		n := rng.Intn(max(1, total))
		var kind tilemap.Tile
		for _, l := range kinds {
			if n -= l.Weight; n < 0 {
				kind = l.Tile
				break
			}
		}
		if kind == tilemap.TileAir || len(soft) == 0 {
			break
		}
		s := soft[rng.Intn(len(soft))]
		size := 2 + rng.Intn(4)
		if kind == tilemap.TileDiamond {
			size = 1
		}
		for range size {
			if at(s[0], s[1]) == tilemap.TileRock {
				put(s[0], s[1], kind)
			}
			s[0] += rng.Intn(3) - 1
			s[1] += rng.Intn(3) - 1
		}
	}

	// The ladders, with free ground around them.
	place := func(r [2]int, t tilemap.Tile) [2]int {
		put(r[0], r[1]-1, t)
		return [2]int{x0 + r[0], y0 + r[1] - 1}
	}
	f.up = place(first, tilemap.TileLadderUp)
	if level < mineLevels {
		f.down = place(last, tilemap.TileLadderDown)
	}

	// Loose rocks and small finds. The tunnels stay free.
	finds := caveFinds[m.Biome]
	for i := range room {
		for range 5 {
			x, y := room[i][0]+rng.Intn(9)-4, room[i][1]+rng.Intn(7)-3
			clear := inside(x, y) && at(x, y) == tilemap.TileCave
			for _, r := range [...][2]int{first, last} {
				clear = clear && (abs(x-r[0]) > 2 || abs(y-r[1]) > 2)
			}
			if clear && len(finds) > 0 {
				put(x, y, finds[rng.Intn(len(finds))])
			}
		}
	}
	return f
}

func sign(n int) int {
	switch {
	case n < 0:
		return -1
	case n > 0:
		return 1
	}
	return 0
}

func abs(n int) int { return max(n, -n) }

// addMine makes the floors of a mine part of the map.
func (w *World) addMine(m *Mine) {
	w.mines[m.ID] = m
	w.nextMine = max(w.nextMine, m.ID+1)
	side := w.tmap.SideOf(m.TX)
	w.nextSlot[side] = max(w.nextSlot[side], m.Slot+1)
	if m.Gone {
		return
	}
	for i := range m.floors {
		m.floors[i] = w.digFloor(m, i+1)
		w.tmap.AddDeep(m.floors[i].plan)
	}
}

func (w *World) saveMine(m *Mine) { w.save("mine", spotKey(m.ID, 0), m) }

// mineAt returns the mine and the level a tile below the map belongs to.
func (w *World) mineAt(tx, ty int) (*Mine, int) {
	if !w.tmap.Under(ty) {
		return nil, 0
	}
	for _, m := range w.mines {
		for i, f := range m.floors {
			if f != nil && f.plan.Covers(tx, ty) {
				return m, i + 1
			}
		}
	}
	return nil, 0
}

func (w *World) mineByDoor(tx, ty int) *Mine {
	for _, m := range w.mines {
		if !m.Gone && m.TX == tx && m.TY == ty {
			return m
		}
	}
	return nil
}

// --- Opening and closing ---

// tryOpenMine puts the entrance of a new mine on the land.
func (w *World) tryOpenMine(p *Player, tx, ty int) {
	cx, cy := tileCenter(tx, ty)
	say := func(s string) { w.sendSysMsg(p, s) }
	free := func(tx, ty int) bool {
		t := w.tmap.GetTile(tx, ty)
		return !t.IsSolid() && !t.IsWater() && !t.IsCrop() && !placed(t) && t != tilemap.TileBundle
	}
	mine := 0
	for _, m := range w.mines {
		if m.Gone {
			continue
		}
		if m.Owner == p.Name {
			mine++
		}
		if abs(m.TX-tx) < mineGap && abs(m.TY-ty) < mineGap {
			say("Já existe uma mina aqui perto. Abra a sua mais longe.")
			return
		}
	}
	switch {
	case p.Name == "":
		say("Entre com uma conta para ter uma mina.")
		return
	case w.tmap.Under(ty):
		say("Você já está debaixo da terra. Desça pelas escadas.")
		return
	case !p.knows(KnowMining) || p.era() < EraMetal:
		say("Você ainda não sabe escavar uma mina sem ela desabar.")
		return
	case mine >= minesEach:
		say(fmt.Sprintf("Você já tem %d minas. Feche uma delas para abrir outra.", minesEach))
		return
	case w.indoors(cx, cy) || !free(tx, ty) || !free(tx, ty+1) || !w.canEditTile(p, tx, ty+1) || w.tileOccupied(tx, ty):
		say("A entrada precisa de chão livre, com um passo livre na frente.")
		return
	}
	danger, home := w.dangerOf(tx, ty)
	m := &Mine{ID: w.nextMine, Owner: p.Name, TX: tx, TY: ty, Slot: w.nextSlot[w.tmap.SideOf(tx)], Biome: w.tmap.BiomeAt(tx, ty), Danger: danger, Home: home}
	p.take(ItemMine, 1)
	w.sendInventory(p)
	w.addMine(m)
	w.saveMine(m)
	w.put(tx, ty, tilemap.TileMineDoor)
	w.broadcastMines()
	if home {
		say("Mina aberta debaixo do seu terreno. Os primeiros níveis são seguros, e só você pode cavar nela.")
	} else {
		say(fmt.Sprintf("Mina aberta em %s. Lá embaixo é %s. Dá para achar: %s.", biomeNames[m.Biome], dangerName(m.dangerAt(1)), m.riches()))
	}
	w.savePlayer(p)
}

// riches lists what a mine has, from the first level to the last.
func (m *Mine) riches() string {
	var out []string
	for _, l := range lodes[m.Biome] {
		out = append(out, lodeNames[l.Tile])
	}
	return strings.Join(out, ", ")
}

var lodeNames = map[tilemap.Tile]string{
	tilemap.TileCoal: "carvão", tilemap.TileCopperOre: "cobre", tilemap.TileTinOre: "estanho", tilemap.TileIronOre: "ferro", tilemap.TileGoldOre: "ouro",
	tilemap.TileAmethyst: "ametista", tilemap.TileSulfur: "enxofre", tilemap.TileSaltpeter: "salitre", tilemap.TileDiamond: "diamante",
}

// inFloors reports whether a point is somewhere inside a mine.
func (m *Mine) has(x, y float64) bool {
	for _, f := range m.floors {
		if f != nil && f.plan.Covers(int(x)/tilemap.TileSize, int(y)/tilemap.TileSize) {
			return true
		}
	}
	return false
}

// inUse says why a mine can't be closed yet, or "".
func (w *World) inUse(m *Mine) string {
	for _, p := range w.players {
		if m.has(p.X, p.Y) {
			return "Ainda há gente lá embaixo."
		}
	}
	for _, f := range m.floors {
		for ty := f.plan.MinTY; ty < f.plan.MinTY+f.plan.H; ty++ {
			for tx := f.plan.MinTX; tx < f.plan.MinTX+f.plan.W; tx++ {
				if t := w.tmap.GetTile(tx, ty); t != w.tmap.GeneratedAt(tx, ty) && (placed(t) || isFire(t) || t == tilemap.TileBundle) {
					return "Ainda há coisas de alguém lá embaixo."
				}
			}
		}
	}
	return ""
}

// closeMine fills a mine in. The entrance can be used again elsewhere.
func (w *World) closeMine(m *Mine) {
	for id, b := range w.mobs {
		if m.has(b.X, b.Y) {
			delete(w.mobs, id)
		}
	}
	for id, g := range w.ground {
		if m.has(g.X, g.Y) {
			delete(w.ground, id)
		}
	}
	for at := range w.regrow {
		if x, y := tileCenter(at[0], at[1]); m.has(x, y) {
			delete(w.regrow, at)
			w.save("grow", spotKey(at[0], at[1]), nil)
		}
	}
	for i, f := range m.floors {
		w.tmap.DropDeep(f.plan)
		m.floors[i] = nil
	}
	m.Gone = true
	w.saveMine(m)
	w.broadcastMines()
}

// --- Going down and up ---

// takeLadder brings a player to a level of a mine; 0 is the land above.
// upward says which way they are going.
func (w *World) takeLadder(p *Player, m *Mine, level int, upward bool) {
	at := [2]int{m.TX, m.TY}
	switch {
	case level > 0 && upward:
		at = m.floors[level-1].down
	case level > 0:
		at = m.floors[level-1].up
	}
	w.stopFishing(p)
	p.Vehicle, p.Host = VehicleNone, ""
	p.MineActive, p.MineDamage = false, 0
	p.PlayUntil = 0
	p.X, p.Y = tileCenter(at[0], at[1]+1)
	p.X, p.Y = w.freeSpotNear(p.X, p.Y)
	if level > m.Deep {
		m.Deep = level
		w.saveMine(m)
	}
	w.sendFloor(p)
	w.savePlayer(p)
}

// sendFloor tells a player which level of which mine they are in, or that they
// are out in the open.
func (w *World) sendFloor(p *Player) {
	msg := proto.Mine{T: proto.TypeMine}
	if m, level := w.mineAt(p.tile()); m != nil {
		d := m.dangerAt(level)
		msg.Locked = m.Home && (p.Name == "" || m.Owner != p.Name)
		msg.ID, msg.Owner, msg.Level, msg.Levels, msg.Danger, msg.Says = m.ID, m.Owner, level, mineLevels, d, dangerName(d)
	}
	w.send(p, msg)
	if k := w.realmOf(p); k != p.realm {
		p.realm = k
		w.sendRealm(p, k, false)
	}
}

func (w *World) minesMsg() proto.Mines {
	msg := proto.Mines{T: proto.TypeMines, Row: w.tmap.UnderRow(), Mines: []proto.MineSpot{}}
	for _, m := range w.mines {
		if m.Gone {
			continue
		}
		s := proto.MineSpot{ID: m.ID, Owner: m.Owner, TX: m.TX, TY: m.TY}
		s.X, s.Y = w.floorCorner(m, 1)
		s.W, s.H = floorTW, 2*mineLevels*floorTH
		msg.Mines = append(msg.Mines, s)
	}
	return msg
}

func (w *World) broadcastMines() {
	msg := w.minesMsg()
	for _, p := range w.players {
		w.send(p, msg)
	}
}

// --- What lives there ---

const (
	mineKeepout = 330.0
	mineSpawn   = 0.10 // chance for each floor with people, every 2 s, per danger
)

// tickMines brings creatures to the floors where there are people.
func (w *World) tickMines() {
	type key struct{ id, level int }
	here := map[key][]*Player{}
	for _, p := range w.players {
		if m, level := w.mineAt(p.tile()); m != nil && !p.Away {
			here[key{m.ID, level}] = append(here[key{m.ID, level}], p)
		}
	}
	for k, people := range here {
		m := w.mines[k.id]
		d := m.dangerAt(k.level)
		if d == 0 || mobRNG.Float64() > 0.06+mineSpawn*float64(d)/2 {
			continue
		}
		f := m.floors[k.level-1]
		count := 0
		for _, b := range w.mobs {
			if f.plan.Covers(int(b.X)/tilemap.TileSize, int(b.Y)/tilemap.TileSize) {
				count++
			}
		}
		if count >= 1+d+d/2 {
			continue
		}
		var list []mobWeight
		for _, v := range dwellers {
			fits := v.In == nil
			for _, b := range v.In {
				fits = fits || b == m.Biome
			}
			if fits && d >= v.From && d <= v.To {
				list = append(list, mobWeight{v.Mob, v.Weight})
			}
		}
		for range 10 {
			x, y := tileCenter(f.plan.MinTX+mobRNG.Intn(floorTW), f.plan.MinTY+mobRNG.Intn(floorTH))
			if tilemap.SolidAt(w.tmap, x, y, 40, 40) || w.lit(x, y) {
				continue
			}
			close := false
			for _, p := range people {
				close = close || near(p.X, p.Y, x, y, mineKeepout)
			}
			if t := pickMobType(list, mobRNG); !close && t != MobNone {
				w.addMob(t, x, y)
				break
			}
		}
	}
}

// Falling stones: digging in a dangerous place now and then brings some down.
const (
	fallChance = 0.02 // per danger, for each rock broken
	fallHurts  = 9
)

func (w *World) mayCollapse(p *Player, tx, ty int, now time.Time) {
	m, level := w.mineAt(tx, ty)
	if m == nil {
		return
	}
	if d := m.dangerAt(level); d > 1 && mobRNG.Float64() < fallChance*float64(d) {
		w.applyMobHit(p, fallHurts)
		w.effect("fall", p.X, p.Y, effectReach, 0)
		w.noise(p.X, p.Y, now)
		w.sendSysMsg(p, "Cuidado! Caíram pedras do teto.")
	}
}
