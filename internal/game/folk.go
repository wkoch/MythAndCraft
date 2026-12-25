package game

import (
	"fmt"
	"math"
	"slices"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Other peoples. Each side has one in the mountains and one in the great
// forest, who trade with whoever finds them and sell books about things nobody
// else knows. The clan's elder tells where they live. A dragon guards the gold
// of each mountain.

// PlaceKind is what there is in a place worth finding. Stable on the wire.
type PlaceKind uint8

const (
	PlaceMountain PlaceKind = 1 // dwarves in the West, tengu in the East
	PlaceForest   PlaceKind = 2 // elves in the West, kitsune in the East
	PlaceLair     PlaceKind = 3 // the dragon's
)

// Place is somewhere worth finding. Its ID is its index in World.places.
type Place struct {
	Kind   PlaceKind
	Side   tilemap.Side
	TX, TY int // the middle
}

const (
	villageHalf = 10
	lairHalf    = 9
	villageGap  = 130 // tiles from the clan's camp, at least
)

// Who lives where, from the middle of the village.
var villageLots = [2][2]int{{-8, -7}, {3, -7}}

var folkNames = map[PlaceKind][tilemap.Sides]string{
	PlaceMountain: {"anões", "tengu"},
	PlaceForest:   {"elfos", "kitsune"},
}

// taughtBy lists what only another people knows. It can't be discovered by
// practice: it takes a book from them, or one copied from it.
var taughtBy = map[KnowID]PlaceKind{
	KnowDeepForge: PlaceMountain,
	KnowLongbow:   PlaceForest,
	KnowElixir:    PlaceForest,
}

// TeacherOf returns who teaches a thing, or 0 if anyone may find it out.
func TeacherOf(k KnowID) PlaceKind { return taughtBy[k] }

// setupPlaces finds where the other peoples live and lays out their villages.
// Call before any chunk exists.
func (w *World) setupPlaces() {
	for s := tilemap.West; s < tilemap.Sides; s++ {
		mx, my := w.tmap.Find(s, tilemap.BiomeMountain, villageGap, nil)
		w.addVillage(PlaceMountain, s, mx, my, tilemap.TileStone, [2]Role{RoleSmithMaster, RoleMiner})
		fx, fy := w.tmap.Find(s, tilemap.BiomeGreatForest, villageGap, [][2]int{{mx, my}})
		w.addVillage(PlaceForest, s, fx, fy, tilemap.TileGrass, [2]Role{RoleHealer, RoleWeaver})
		w.addLair(s, mx, my)
	}
}

func (w *World) addVillage(kind PlaceKind, s tilemap.Side, cx, cy int, ground tilemap.Tile, people [2]Role) {
	const half = villageHalf
	plan := tilemap.NewPlan(cx-half, cy-half, 2*half+1, 2*half+1)
	for y := -half; y <= half; y++ {
		for x := -half; x <= half; x++ {
			switch d := math.Hypot(float64(x), float64(y)); {
			case d <= 3.4:
				plan.SetGround(cx+x, cy+y, tilemap.TileDirt)
			case d <= half+0.5:
				plan.SetGround(cx+x, cy+y, ground)
			}
		}
	}
	plan.Put(cx, cy, tilemap.TileBonfire)
	for _, at := range [][2]int{{-5, 4}, {5, 4}, {-9, 0}, {9, 0}} {
		plan.Put(cx+at[0], cy+at[1], tilemap.TileLamp)
	}
	w.tmap.AddPlan(plan)
	w.zones = append(w.zones, &Zone{Type: ZoneSafe, Owner: folkNames[kind][s], MinTX: cx - half, MinTY: cy - half, MaxTX: cx + half, MaxTY: cy + half})
	w.places = append(w.places, Place{kind, s, cx, cy})
	x, y := tileCenter(cx, cy)
	for i, r := range people {
		lot := villageLots[i]
		w.addNPC(s, r, [2]int{cx + lot[0], cy + lot[1]}, [2]float64{x, y})
	}
}

// addLair digs the dragon's lair a walk away from the mountain people.
func (w *World) addLair(s tilemap.Side, mx, my int) {
	cx, cy := w.tmap.FindAround(tilemap.BiomeMountain, mx, my, 30, 70)
	plan := tilemap.NewPlan(cx-lairHalf, cy-lairHalf, 2*lairHalf+1, 2*lairHalf+1)
	for y := -lairHalf; y <= lairHalf; y++ {
		for x := -lairHalf; x <= lairHalf; x++ {
			if math.Hypot(float64(x), float64(y)) <= lairHalf-0.5 {
				plan.SetGround(cx+x, cy+y, tilemap.TileCave)
			}
		}
	}
	for i := 0; i < 11; i++ { // treasure all around, with a way in from the south
		a := (float64(i)/10*1.5 + 0.75) * math.Pi
		ore := tilemap.TileGoldOre
		if i%3 == 1 {
			ore = tilemap.TileAmethyst
		}
		plan.Put(cx+int(math.Round(math.Cos(a)*6.5)), cy+int(math.Round(math.Sin(a)*6.5)), ore)
	}
	w.tmap.AddPlan(plan)
	w.places = append(w.places, Place{PlaceLair, s, cx, cy})
}

// Places lists what there is to find. Read-only after NewWorld.
func (w *World) Places() []Place { return w.places }

// Half is how far a place reaches from its middle.
func (pl Place) Half() int {
	if pl.Kind == PlaceLair {
		return lairHalf
	}
	return villageHalf
}

// folk is the kind of village someone lives in, or 0 for the clans.
func (n *NPC) folk() PlaceKind {
	switch n.Role {
	case RoleSmithMaster, RoleMiner:
		return PlaceMountain
	case RoleHealer, RoleWeaver:
		return PlaceForest
	}
	return 0
}

// --- Hearing about them ---

var compass = [...]string{"a leste", "a sudeste", "ao sul", "a sudoeste", "a oeste", "a noroeste", "ao norte", "a nordeste"}

func wayTo(dx, dy int) string {
	i := int(math.Round(math.Atan2(float64(dy), float64(dx))/(math.Pi/4))) & 7
	return compass[i]
}

var rumors = map[PlaceKind][tilemap.Sides]string{
	PlaceMountain: {"Nas montanhas %s daqui vive um povo baixo e barbudo. Ninguém entende de forja como os anões.", "Nas montanhas %s daqui vivem os tengu, de nariz comprido e asas. O fogo da forja deles nunca apaga."},
	PlaceForest:   {"Na grande floresta %s daqui moram os elfos. Falam baixo e conhecem cada folha.", "Na grande floresta %s daqui moram as kitsune. Seja educado: elas sabem mais do que mostram."},
	PlaceLair:     {"O dragão dorme %s daqui, em cima do nosso ouro. Vá com boa armadura, e não vá sem amigos.", "O ryū dorme %s daqui, em cima do nosso ouro. Vá com boa armadura, e não vá sem amigos."},
}

// hear tells a player about a place of a side they didn't know. Returns "" when
// there is nothing new.
func (w *World) hear(p *Player, s tilemap.Side, fx, fy int, kinds ...PlaceKind) string {
	for id, pl := range w.places {
		if pl.Side != s || !slices.Contains(kinds, pl.Kind) || slices.Contains(p.Life.Heard, id) {
			continue
		}
		p.Life.Heard = append(p.Life.Heard, id)
		w.send(p, proto.Heard{T: proto.TypeHeard, Places: p.Life.Heard})
		w.savePlayer(p)
		return fmt.Sprintf(rumors[pl.Kind][s], wayTo(pl.TX-fx, pl.TY-fy)) + " Marquei no seu mapa."
	}
	return ""
}

// rumor is what someone has to tell about places a player hasn't heard of.
func (w *World) rumor(p *Player, n *NPC) string {
	var kinds []PlaceKind
	switch n.Role {
	case RoleElder:
		if p.era() >= EraMetal {
			kinds = []PlaceKind{PlaceMountain, PlaceForest}
		}
	case RoleScout:
		kinds = []PlaceKind{PlaceMountain, PlaceForest, PlaceLair}
	case RoleGuard, RoleSmithMaster, RoleMiner:
		kinds = []PlaceKind{PlaceLair}
	case RoleHealer, RoleWeaver:
		kinds = []PlaceKind{PlaceMountain}
	}
	tx, ty := p.tile()
	says := w.hear(p, n.Side, tx, ty, kinds...)
	if says == "" && (n.Role == RoleHealer || n.Role == RoleWeaver) && p.news[n.ID] != w.Day() {
		if p.news == nil {
			p.news = map[int]int{}
		}
		p.news[n.ID] = w.Day()
		return w.forestNews(n)
	}
	return says
}

// tickFinds marks the places players run into by themselves.
func (w *World) tickFinds() {
	for _, p := range w.players {
		w.findPlaces(p, 480)
	}
}

func (w *World) findPlaces(p *Player, reach float64) {
	for id, pl := range w.places {
		if x, y := tileCenter(pl.TX, pl.TY); !near(p.X, p.Y, x, y, reach) || slices.Contains(p.Life.Heard, id) {
			continue
		}
		p.Life.Heard = append(p.Life.Heard, id)
		w.send(p, proto.Heard{T: proto.TypeHeard, Places: p.Life.Heard})
		if pl.Kind == PlaceLair {
			w.sendSysMsg(p, "O chão treme. Você encontrou o covil de um dragão! Marquei no seu mapa.")
		} else {
			w.sendSysMsg(p, "Você encontrou a aldeia dos "+folkNames[pl.Kind][pl.Side]+"! Marquei no seu mapa.")
		}
	}
}

// --- The dragons ---

const lairRestDays = 3

// tickLairs brings each dragon back to its lair when someone comes close, some
// days after it was beaten. Runs every 40 ticks.
func (w *World) tickLairs() {
	for id, pl := range w.places {
		if pl.Kind != PlaceLair || w.clock < w.lairs[id] {
			continue
		}
		x, y := tileCenter(pl.TX, pl.TY)
		here, seen := false, false
		for _, p := range w.players {
			here = here || near(p.X, p.Y, x, y, 1500)
			seen = seen || near(p.X, p.Y, x, y, MobPlayerKeepout)
		}
		if !here || seen {
			continue
		}
		t := dragonOf(pl.Side)
		if !slices.ContainsFunc(w.mobList(), func(m *Mob) bool { return m.Type == t }) {
			w.addMob(t, x, y)
		}
	}
}

func dragonOf(s tilemap.Side) MobType {
	if s == tilemap.East {
		return MobRyu
	}
	return MobDragon
}

func (w *World) mobList() []*Mob {
	out := make([]*Mob, 0, len(w.mobs))
	for _, m := range w.mobs {
		out = append(out, m)
	}
	return out
}

// dragonBeaten empties the lair for a while and tells everyone.
func (w *World) dragonBeaten(p *Player, m *Mob) {
	for id, pl := range w.places {
		if pl.Kind == PlaceLair && dragonOf(pl.Side) == m.Type {
			w.lairs[id] = w.clock + lairRestDays*DayLengthTicks
			w.save("lair", spotKey(id, 0), w.lairs[id])
			w.broadcastSys(fmt.Sprintf("%s venceu o dragão do %s!", who(p), sideNames[pl.Side]))
		}
	}
}
