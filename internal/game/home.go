package game

import (
	"fmt"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Homes. Each person can have one: a tent that grows into a hut, a house and a
// big house in the same place. It is anchored at the door, in the middle of
// the bottom row, and the land around it belongs to the owner.

// Home is saved as JSON.
type Home struct {
	ID     int
	Owner  string
	TX, TY int // the door
	Level  int // from 1

	// Land is the zone's corners: min x and y, max x and y.
	Land [4]int

	zone *Zone
}

type homeSpec struct {
	Name   string
	W, H   int
	Margin int // tiles of land around it
	Know   KnowID
	Cost   []ItemCount // to grow into it
}

var homeSpecs = [...]homeSpec{
	{},
	{"tenda", 3, 3, 4, KnowTent, nil},
	{"cabana", 5, 5, 7, KnowHut, []ItemCount{{ItemWood, 20}, {ItemFiber, 20}, {ItemRope, 6}}},
	{"casa", 7, 6, 10, KnowHouse, []ItemCount{{ItemPlank, 24}, {ItemStone, 20}, {ItemClay, 12}}},
	{"casa grande", 9, 7, 14, KnowBigHouse, []ItemCount{{ItemPlank, 40}, {ItemBrick, 20}, {ItemIronBar, 4}}},
	{"casa de pedra", 9, 8, 18, KnowStoneHouse, []ItemCount{{ItemBlock, 60}, {ItemPlank, 40}, {ItemIronBar, 6}}},
	{"castelo", 11, 10, 24, KnowCastle, []ItemCount{{ItemBlock, 160}, {ItemPlank, 60}, {ItemSteelBar, 10}, {ItemCloth, 20}}},
	{"palácio", 11, 10, 28, KnowPalace, []ItemCount{{ItemBlock, 120}, {ItemGlass, 40}, {ItemBrick, 40}, {ItemSteelBar, 10}, {ItemCloth, 20}}},
	{"mansão", 11, 10, 30, KnowMansion, []ItemCount{{ItemBrick, 160}, {ItemGlass, 40}, {ItemPlank, 60}, {ItemSteelBar, 20}, {ItemEngine, 1}}},
	{"prédio", 11, 10, 30, KnowTower, []ItemCount{{ItemBlock, 120}, {ItemBrick, 80}, {ItemSteelBar, 40}, {ItemGlass, 60}, {ItemCopperBar, 20}, {ItemMotor, 1}}},
	{"casa moderna", 11, 10, 30, KnowModern, []ItemCount{{ItemBlock, 80}, {ItemGlass, 80}, {ItemSteelBar, 40}, {ItemChip, 12}, {ItemSolar, 4}, {ItemBattery, 12}}},
	{"casa inteligente", 11, 10, 30, KnowSmartHome, []ItemCount{{ItemBlock, 60}, {ItemGlass, 60}, {ItemSteelBar, 40}, {ItemCore, 6}, {ItemSolar, 4}, {ItemBattery, 20}}},
	{"base espacial", 11, 10, 30, KnowSpaceBase, []ItemCount{{ItemMoonRock, 60}, {ItemMoonCrystal, 8}, {ItemGlass, 60}, {ItemSteelBar, 40}, {ItemCore, 8}, {ItemSolar, 6}}},
}

func (h *Home) spec() *homeSpec { return &homeSpecs[h.Level] }

// corner is the top-left tile.
func (h *Home) corner() (int, int) { return h.TX - h.spec().W/2, h.TY - h.spec().H + 1 }

func (h *Home) contains(tx, ty int) bool {
	x, y := h.corner()
	return tx >= x && ty >= y && tx < x+h.spec().W && ty < y+h.spec().H
}

func (h *Home) bed() (int, int) {
	x, y := h.corner()
	if h.Level == 1 {
		return h.TX, y + 1
	}
	return x + 1, y + 1
}

// chest is where the home's own chest is; a tent has none.
func (h *Home) chest() (int, int, bool) {
	x, y := h.corner()
	return x + h.spec().W - 2, y + 1, h.Level > 1
}

// fullLand is all the land a home of this level may have, in the order of Land.
func (h *Home) fullLand() [4]int {
	x, y := h.corner()
	m := h.spec().Margin
	return [4]int{x - m, y - m, x + h.spec().W - 1 + m, h.TY + m}
}

func (h *Home) zoneOf(l [4]int) *Zone {
	return &Zone{ID: h.ID, Type: ZoneHome, Owner: h.Owner, MinTX: l[0], MinTY: l[1], MaxTX: l[2], MaxTY: l[3]}
}

// claim gives a home its land. A tent's is fixed, and has room for the biggest
// house; from there each side grows up to where someone else's land begins, so
// having neighbors never keeps a home from growing.
func (w *World) claim(h *Home) {
	full := h.fullLand()
	if h.Land == [4]int{} {
		h.Land = full
	}
	for grew := true; grew; {
		grew = false
		for side, step := range [4]int{-1, -1, 1, 1} {
			l := h.Land
			if l[side] += step; (full[side]-l[side])*step >= 0 && w.inTheWay(h.zoneOf(l)) == nil {
				h.Land, grew = l, true
			}
		}
	}
	h.zone = h.zoneOf(h.Land)
	w.zones = append(w.zones, h.zone)
}

var outside = &Zone{} // stands for what is beyond the map

// inTheWay returns what is in the way of a new zone, or nil.
func (w *World) inTheWay(land *Zone) *Zone {
	if land.MinTX < 0 || land.MinTY < 0 || land.MaxTX >= w.tmap.WidthTiles() || land.MaxTY >= w.tmap.HeightTiles() {
		return outside
	}
	for _, z := range w.zones {
		if z.touches(land) {
			return z
		}
	}
	return nil
}

// openBed reports whether a bed is one where visitors may sleep too.
func (w *World) openBed(tx, ty int) bool {
	for _, h := range w.homes {
		if h.Level >= levelTower && h.contains(tx, ty) {
			return true
		}
	}
	return false
}

func (w *World) homeOf(owner string) *Home {
	if owner == "" {
		return nil
	}
	for _, h := range w.homes {
		if h.Owner == owner {
			return h
		}
	}
	return nil
}

// atHome reports whether a player is inside their own home.
func (w *World) atHome(p *Player) bool {
	h := w.homeOf(p.Name)
	return h != nil && h.contains(p.tile())
}

// homeFits reports whether h can stand where it is; old is what it replaces.
func (w *World) homeFits(h, old *Home) (string, bool) {
	if old == nil {
		switch z := w.inTheWay(h.zoneOf(h.fullLand())); {
		case z == nil:
		case z == outside:
			return "Não dá para construir na beira do mundo.", false
		case z.Type == ZoneSafe:
			if z.Owner != "" {
				return "Aqui é perto demais da aldeia dos " + z.Owner + ".", false
			}
			return "Aqui é perto demais do acampamento do clã.", false
		default:
			return "Aqui é perto demais do terreno de " + z.Owner + ".", false
		}
	}
	x, y := h.corner()
	for _, b := range w.barnsOf(h.Owner, 0) {
		bx, by := b.corner()
		if bx < x+h.spec().W && bx+b.spec().W > x && by <= h.TY+1 && b.TY >= y {
			return "A casa maior não cabe: " + b.spec().Name + " está no caminho. Desmonte e monte mais longe.", false
		}
	}
	for ty := y; ty <= h.TY+1; ty++ { // and the tile in front of the door
		for tx := x; tx < x+h.spec().W; tx++ {
			if old != nil && old.contains(tx, ty) {
				continue
			}
			t := w.tmap.GetTile(tx, ty)
			if w.tmap.GroundAt(tx, ty).IsWater() {
				return "Não dá para construir em cima da água.", false
			}
			if ty <= h.TY && (t.IsCrop() || placed(t)) {
				return "Tem algo construído ou plantado no espaço da casa. É preciso tirar antes.", false
			}
		}
	}
	return "", true
}

// placed reports whether a tile is something people put there.
func placed(t tilemap.Tile) bool {
	for _, v := range placeTable {
		if v == t {
			return true
		}
	}
	for _, on := range needsPower {
		if on == t {
			return true
		}
	}
	return t == tilemap.TileGeneratorOn || t == tilemap.TilePadRocket || t == tilemap.TilePadShip || t == tilemap.TileFactoryOn || t == tilemap.TileRailBridge || t == tilemap.TileDoorOpen || t == tilemap.TileCampfireOut || t == tilemap.TileBundle
}

// tryPitch puts up a tent with its door at a tile.
func (w *World) tryPitch(p *Player, tx, ty int) {
	switch {
	case p.Name == "":
		w.sendSysMsg(p, "Entre com uma conta para ter uma casa.")
		return
	case w.homeOf(p.Name) != nil:
		w.sendSysMsg(p, "Você já tem uma casa. Para mudar de lugar, desmonte a outra pela porta dela.")
		return
	}
	h := &Home{ID: w.nextHome, Owner: p.Name, TX: tx, TY: ty, Level: 1}
	if why, ok := w.homeFits(h, nil); !ok {
		w.sendSysMsg(p, why)
		return
	}
	w.nextHome++
	p.take(ItemTent, 1)
	w.sendInventory(p)
	w.raise(h, nil)
	w.sendSysMsg(p, "Sua tenda está de pé. O terreno em volta agora é seu.")
}

// furniture lists what people put inside a home: everything but the door, the
// bed and the chest that come with it.
func (w *World) furniture(h *Home) map[[2]int]tilemap.Tile {
	out := map[[2]int]tilemap.Tile{}
	x, y := h.corner()
	bx, by := h.bed()
	cx, cy, chest := h.chest()
	for ty := y + 1; ty < h.TY; ty++ {
		for tx := x + 1; tx < x+h.spec().W-1; tx++ {
			t := w.tmap.GetTile(tx, ty)
			if placed(t) && !(tx == bx && ty == by) && !(chest && tx == cx && ty == cy) {
				out[[2]int{tx, ty}] = t
			}
		}
	}
	return out
}

// raise builds a home on the map and tells everyone. What is in keep stays
// where it was: a home grows around its furniture.
func (w *World) raise(h *Home, keep map[[2]int]tilemap.Tile) {
	w.homes[h.ID] = h
	w.claim(h)
	x, y := h.corner()
	s := h.spec()
	for ty := y; ty <= h.TY; ty++ {
		for tx := x; tx < x+s.W; tx++ {
			t := tilemap.TileFloor
			if edge := tx == x || tx == x+s.W-1 || ty == y || ty == h.TY; edge && !(ty == h.TY && tx == h.TX) {
				t = tilemap.TileBuilding
			} else if k, ok := keep[[2]int{tx, ty}]; ok {
				t = k
			}
			delete(w.regrow, [2]int{tx, ty})
			w.put(tx, ty, t)
		}
	}
	if w.tmap.GetTile(h.TX, h.TY+1).IsSolid() {
		w.put(h.TX, h.TY+1, w.tmap.GroundAt(h.TX, h.TY+1))
	}
	bx, by := h.bed()
	w.put(bx, by, tilemap.TileBed)
	if cx, cy, ok := h.chest(); ok {
		w.put(cx, cy, tilemap.TileChest)
		key := ContainerKey{cx, cy}
		if w.containers[key] == nil {
			w.containers[key] = newContainer(nil)
		}
		w.recordContainer(key)
	}
	w.save("home", fmt.Sprint(h.ID), h)
	w.broadcastBuild(w.homeBuild(h))
	inX, inY := tileCenter(h.TX, h.TY)
	w.makeWay(x, y, s.W, s.H, inX, inY)
}

// makeWay moves whoever is where something was just built to a free spot, even
// those who only touched the edge: they would be stuck in the wall.
func (w *World) makeWay(tx, ty, width, height int, x, y float64) {
	const ts, r = tilemap.TileSize, PlayerSize / 2
	for _, q := range w.players {
		if q.X+r > float64(tx*ts) && q.X-r < float64((tx+width)*ts) && q.Y+r > float64(ty*ts) && q.Y-r < float64((ty+height)*ts) {
			q.X, q.Y = x, y
		}
	}
}

// raze takes a home off the map. Its chest comes back to be put elsewhere.
func (w *World) raze(h *Home) map[ItemID]int {
	var kept map[ItemID]int
	if cx, cy, ok := h.chest(); ok {
		key := ContainerKey{cx, cy}
		if c := w.containers[key]; c != nil {
			kept = c.Inventory
		}
		delete(w.containers, key)
		if w.persister != nil {
			w.persister.RecordContainer(cx, cy, nil, true)
		}
	}
	x, y := h.corner()
	for ty := y; ty <= h.TY; ty++ {
		for tx := x; tx < x+h.spec().W; tx++ {
			w.put(tx, ty, w.tmap.GroundAt(tx, ty))
		}
	}
	for i, z := range w.zones {
		if z == h.zone {
			w.zones = append(w.zones[:i], w.zones[i+1:]...)
			break
		}
	}
	delete(w.homes, h.ID)
	return kept
}

// findFurniture puts back what homes lost when they used to grow over their
// furniture: the things were still kept, but not on the map any more.
func (w *World) findFurniture() {
	back := func(tx, ty int, t tilemap.Tile) {
		if w.tmap.GetTile(tx, ty) != tilemap.TileFloor || !w.indoors(tileCenter(tx, ty)) {
			return
		}
		for _, h := range w.homes {
			if ty == h.TY && tx == h.TX {
				return
			}
		}
		w.put(tx, ty, t)
	}
	for at, t := range w.posts {
		back(at[0], at[1], t)
	}
	for at := range w.shelves {
		back(at[0], at[1], tilemap.TileBookcase)
	}
	for at := range w.stalls {
		back(at[0], at[1], tilemap.TileStall)
	}
	for at := range w.factories {
		back(at[0], at[1], tilemap.TileFactory)
	}
	for at := range w.robots {
		back(at[0], at[1], tilemap.TileRobotBase)
	}
	for at, c := range w.containers {
		back(at.TX, at.TY, tilemap.TileChest)
		// Out of doors, only what had something inside.
		if t := w.tmap.GetTile(at.TX, at.TY); len(c.Inventory) > 0 && t == w.tmap.GroundAt(at.TX, at.TY) && !t.IsSolid() {
			w.put(at.TX, at.TY, tilemap.TileChest)
		}
	}
}

// tryMindHome opens the window of someone's own home. It has a command of its
// own, so that nobody who only wants to go in finds it in the way.
func (w *World) tryMindHome(p *Player) {
	if h := w.homeOf(p.Name); h != nil && w.byDoor(p, h) {
		w.sendHome(p, h)
	}
}

func (w *World) sendHome(p *Player, h *Home) {
	msg := proto.Home{T: proto.TypeHome, Level: h.Level, Name: h.spec().Name}
	if h.Level+1 < len(homeSpecs) {
		next := homeSpecs[h.Level+1]
		msg.Next, msg.Know, msg.Cost = next.Name, uint8(next.Know), wireItems(next.Cost)
		if chest := w.chestOf(h); chest != nil {
			for _, c := range next.Cost {
				msg.Chest = append(msg.Chest, proto.ItemCount{Item: uint16(c.Item), Count: chest.Inventory[c.Item]})
			}
		}
	}
	w.send(p, msg)
}

// chestOf returns the chest that comes with a home, or nil.
func (w *World) chestOf(h *Home) *Container {
	if cx, cy, ok := h.chest(); ok {
		return w.containers[ContainerKey{cx, cy}]
	}
	return nil
}

// tryGrowHome builds the next level, with what is in the bag and in the home's
// own chest: a castle takes more than anyone can carry.
func (w *World) tryGrowHome(p *Player) {
	h := w.homeOf(p.Name)
	if h == nil || h.Level+1 >= len(homeSpecs) || !w.byDoor(p, h) {
		return
	}
	next := *h
	next.Level++
	s := next.spec()
	if !p.knows(s.Know) {
		w.sendSysMsg(p, "Antes você precisa aprender: "+knowByID[s.Know].Name+".")
		return
	}
	stored := map[ItemID]int{}
	if chest := w.chestOf(h); chest != nil {
		stored = chest.Inventory
	}
	for _, c := range s.Cost {
		if p.Inventory[c.Item]+stored[c.Item] < c.Count {
			w.sendSysMsg(p, "Ainda falta material.")
			return
		}
	}
	if why, ok := w.homeFits(&next, h); !ok {
		w.sendSysMsg(p, why)
		return
	}
	for _, c := range s.Cost {
		n := min(c.Count, p.Inventory[c.Item])
		if n > 0 {
			p.take(c.Item, n)
		}
		if stored[c.Item] -= c.Count - n; stored[c.Item] <= 0 {
			delete(stored, c.Item)
		}
	}
	keep := w.furniture(h)
	kept := w.raze(h)
	w.raise(&next, keep)
	if cx, cy, ok := next.chest(); ok && kept != nil {
		key := ContainerKey{cx, cy}
		w.containers[key] = newContainer(kept)
		w.recordContainer(key)
	}
	w.sendInventory(p)
	w.sendSysMsg(p, "Pronto! Sua casa agora é: "+s.Name+".")
	w.sendHome(p, &next)
	w.savePlayer(p)
}

// tryLeaveHome takes the home down, giving back the furniture, the tent and half
// of the material.
func (w *World) tryLeaveHome(p *Player) {
	h := w.homeOf(p.Name)
	if h == nil || !w.byDoor(p, h) {
		return
	}
	if list := w.barnsOf(p.Name, 0); len(list) > 0 {
		w.sendSysMsg(p, "Antes de mudar de lugar, desmonte as construções da fazenda. A primeira é "+list[0].spec().Name+".")
		return
	}
	for at, t := range w.furniture(h) {
		w.breakTile(p, at[0], at[1], t)
	}
	x, y := tileCenter(h.TX, h.TY)
	gone := w.homeBuild(h) // the client has to know which one, and where
	gone.Gone = true
	for id, n := range w.raze(h) {
		w.dropStored(id, n, x, y)
	}
	if _, over := w.grantItemsCapped(p, ItemTent, 1); over > 0 {
		w.dropStored(ItemTent, 1, x, y)
	}
	for l := 2; l <= h.Level; l++ {
		for _, c := range homeSpecs[l].Cost {
			if n := c.Count / 2; n > 0 {
				w.dropStored(c.Item, n, x, y)
			}
		}
	}
	w.save("home", fmt.Sprint(h.ID), nil)
	w.broadcastBuild(gone)
	w.sendInventory(p)
	w.sendSysMsg(p, "Você desmontou a casa. A tenda e os móveis voltaram para a bolsa, e o resto está no chão.")
	w.savePlayer(p)
}

// byDoor reports whether a player is at the door of a home, or inside.
func (w *World) byDoor(p *Player, h *Home) bool {
	x, y := tileCenter(h.TX, h.TY)
	return h.contains(p.tile()) || near(p.X, p.Y, x, y, MineRange+32)
}

func (w *World) homeBuild(h *Home) proto.Build {
	x, y := h.corner()
	z := h.zone
	return proto.Build{T: proto.TypeBuild, ID: h.ID, Kind: proto.BuildHome, Level: h.Level, Owner: h.Owner,
		TX: x, TY: y, W: h.spec().W, H: h.spec().H, Zone: &proto.Zone{Type: uint8(z.Type), MinTX: z.MinTX, MinTY: z.MinTY, MaxTX: z.MaxTX, MaxTY: z.MaxTY, Owner: z.Owner}}
}

func (w *World) broadcastBuild(b proto.Build) {
	for _, p := range w.players {
		w.send(p, b)
	}
}

func wireItems(list []ItemCount) []proto.ItemCount {
	out := make([]proto.ItemCount, len(list))
	for i, c := range list {
		out[i] = proto.ItemCount{Item: uint16(c.Item), Count: c.Count}
	}
	return out
}
