package game

import (
	"fmt"
	"math"
	"slices"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Clans. Each side of the world has one, living around a fire that never goes
// out. It has its own knowledge: it teaches what it knows and learns from the
// players. As it learns, its tents become huts and then houses, and more
// people come to live there.

// Role is what someone in the clan does. Stable on the wire.
type Role uint8

const (
	RoleElder Role = iota
	RoleHunter
	RoleGatherer
	RoleFarmer
	RoleTrader
	RoleSmith
	RoleScribe
	roles
)

type roleSpec struct {
	Name  string // what they do
	Since int    // the era in which they arrive
	Lot   [2]int // top-left tile of their home, from the bonfire
	Names [tilemap.Sides]string
	Says  [tilemap.Sides][]string // one per day; index 0 on the first talk
}

const lotW, lotH = 5, 4

// Where the ground in front of a home is, from its corner.
const lotFrontX, lotFrontY = 2, 4

var roleSpecs = [roles]roleSpec{
	{"Quem conta as histórias", EraStone, [2]int{-2, -9}, [2]string{"Orma", "Saya"}, [2][]string{
		{"Sente perto do fogo. Ele nunca apaga aqui, e nenhuma fera chega perto.", "Meu avô dizia que existe outra gente do outro lado do mar.", "No norte o mar é de gelo. Dá para atravessar a pé, mas só com roupa de pele."},
		{"Sente perto do fogo. Ele nunca apaga aqui, e nenhuma fera chega perto.", "Dizem que o sol nasce no mar, e que do outro lado ele dorme.", "No norte o mar endurece. Quem atravessa sem peles não volta igual."}}},
	{"Caça para o clã", EraStone, [2]int{-11, -6}, [2]string{"Bron", "Taro"}, [2][]string{
		{"Coelho e veado correm. Chegue devagar, ou jogue de longe.", "Não mexa com o mamute sem ajuda. Ele não ataca, mas também não perdoa.", "À noite tem um gato grande de dentes compridos. Fique no claro."},
		{"Coelho e veado correm. Chegue devagar, ou jogue de longe.", "Não mexa com o mamute sem ajuda. Ele não ataca, mas também não perdoa.", "À noite o tigre anda sem barulho. Fique no claro."}}},
	{"Conhece as plantas", EraStone, [2]int{6, -6}, [2]string{"Ilva", "Hana"}, [2][]string{
		{"O capim alto dá fibra. Torça três e você tem uma corda.", "Os arbustos dão frutinhas de novo no dia seguinte.", "Perto da água tem barro. Um dia vai servir para alguma coisa."},
		{"O capim alto dá fibra. Torça três e você tem uma corda.", "Os arbustos dão frutinhas de novo no dia seguinte.", "Perto da água tem barro. Um dia vai servir para alguma coisa."}}},
	{"Cuida das plantações", EraFields, [2]int{-13, 1}, [2]string{"Edda", "Kiku"}, [2][]string{
		{"Vim quando soube que aqui se planta. Cada estação tem as suas sementes.", "Terra seca não cresce. Uma moringa de barro resolve."},
		{"Vim quando soube que aqui se planta. Cada estação tem as suas sementes.", "Terra seca não cresce. Uma moringa de barro resolve."}}},
	{"Troca coisas de longe", EraFields, [2]int{8, 1}, [2]string{"Falk", "Jiro"}, [2][]string{
		{"Ando de aldeia em aldeia. O que sobra em uma, falta na outra.", "Com uma barraca, você troca até dormindo."},
		{"Ando de aldeia em aldeia. O que sobra em uma, falta na outra.", "Com uma barraca, você troca até dormindo."}}},
	{"Trabalha o metal", EraMetal, [2]int{-10, -13}, [2]string{"Greta", "Tetsu"}, [2][]string{
		{"O fogo da fornalha tem que cantar. Se chia, está frio.", "Cobre com estanho. Parece erro, mas é bronze."},
		{"O fogo da fornalha tem que cantar. Se chia, está frio.", "Cobre com estanho. Parece erro, mas é bronze."}}},
	{"Copia e guarda livros", EraMetal, [2]int{5, -13}, [2]string{"Alwin", "Fumi"}, [2][]string{
		{"Traga um livro e eu troco por bronze. Outra pessoa vai querer ler.", "Um livro lembra do que a gente esquece."},
		{"Traga um livro e eu troco por bronze. Outra pessoa vai querer ler.", "Um livro lembra do que a gente esquece."}}},
}

// swap is a trade the clan always accepts.
type swap struct {
	Give, Want ItemCount
	Since      int
}

var swaps = [roles][]swap{
	RoleHunter: {
		{ItemCount{ItemHide, 1}, ItemCount{ItemBerries, 8}, EraStone},
		{ItemCount{ItemMeat, 2}, ItemCount{ItemStone, 5}, EraStone},
		{ItemCount{ItemBone, 1}, ItemCount{ItemRoast, 1}, EraStone},
		{ItemCount{ItemSpear, 1}, ItemCount{ItemHide, 2}, EraStone},
		{ItemCount{ItemFeather, 2}, ItemCount{ItemRope, 2}, EraStone},
	},
	RoleGatherer: {
		{ItemCount{ItemFiber, 4}, ItemCount{ItemMushroom, 2}, EraStone},
		{ItemCount{ItemTwig, 6}, ItemCount{ItemStone, 3}, EraStone},
		{ItemCount{ItemHerb, 2}, ItemCount{ItemMeat, 1}, EraStone},
		{ItemCount{ItemFlint, 2}, ItemCount{ItemTwig, 6}, EraStone},
		{ItemCount{ItemWheatSeed, 2}, ItemCount{ItemBerries, 6}, EraStone},
	},
	RoleTrader: {
		{ItemCount{ItemClay, 6}, ItemCount{ItemRoast, 2}, EraFields},
		{ItemCount{ItemPlank, 3}, ItemCount{ItemBread, 1}, EraFields},
		{ItemCount{ItemCloth, 1}, ItemCount{ItemHide, 3}, EraFields},
		{ItemCount{ItemPot, 1}, ItemCount{ItemClay, 5}, EraFields},
		{ItemCount{ItemCoal, 3}, ItemCount{ItemFriedFish, 1}, EraFields},
		{ItemCount{ItemInk, 1}, ItemCount{ItemCopperBar, 1}, EraMetal},
	},
	RoleSmith: {
		{ItemCount{ItemCopperBar, 1}, ItemCount{ItemCopperOre, 5}, EraMetal},
		{ItemCount{ItemTinOre, 2}, ItemCount{ItemCopperBar, 1}, EraMetal},
		{ItemCount{ItemIronBar, 1}, ItemCount{ItemBronzeBar, 2}, EraMetal},
		{ItemCount{ItemBronzeSword, 1}, ItemCount{ItemBronzeBar, 3}, EraMetal},
	},
}

// Clan is saved as JSON.
type Clan struct {
	Known []KnowID
	Shelf map[KnowID]int // books for sale

	side     tilemap.Side
	era      int
	cx, cy   int        // the bonfire's tile
	fire     [2]float64 // and its middle, in pixels
	taughtBy map[string]int
}

func (c *Clan) knows(k KnowID) bool { return slices.Contains(c.Known, k) }

// What a clan knows when the world begins.
var clanStart = []KnowID{KnowKnapping, KnowRope, KnowFire, KnowHerbs}

const campHalf = 15 // tiles from the bonfire to the edge of the camp

// NPC is someone of a clan. IDs are side*roles + role + 1.
type NPC struct {
	ID     int
	Side   tilemap.Side
	Role   Role
	X, Y   float64
	Face   uint8
	Inside bool
	Here   bool // has arrived

	pause   int
	tx, ty  float64
	walking bool
	sent    proto.NPCState
}

func (n *NPC) name() string { return roleSpecs[n.Role].Names[n.Side] }

// setupClans lays out both camps. Call before any chunk exists.
func (w *World) setupClans() {
	for s := tilemap.West; s < tilemap.Sides; s++ {
		cx, cy := w.tmap.Camp(s)
		c := &w.clans[s]
		*c = Clan{Known: slices.Clone(clanStart), Shelf: map[KnowID]int{}, side: s, era: EraStone, cx: cx, cy: cy}
		c.fire[0], c.fire[1] = tileCenter(cx, cy)
		plan := tilemap.NewPlan(cx-campHalf, cy-campHalf, 2*campHalf+1, 2*campHalf+1)
		for y := -campHalf; y <= campHalf; y++ {
			for x := -campHalf; x <= campHalf; x++ {
				d := math.Hypot(float64(x), float64(y))
				switch {
				case d <= 3.6:
					plan.SetGround(cx+x, cy+y, tilemap.TileDirt)
				case d <= campHalf+0.5:
					plan.SetGround(cx+x, cy+y, tilemap.TileGrass)
				}
			}
		}
		plan.Put(cx, cy, tilemap.TileBonfire)
		w.tmap.AddPlan(plan)
		w.zones = append(w.zones, &Zone{Type: ZoneSafe, MinTX: cx - campHalf, MinTY: cy - campHalf, MaxTX: cx + campHalf, MaxTY: cy + campHalf})
		for r := Role(0); r < roles; r++ {
			n := &NPC{ID: int(s)*int(roles) + int(r) + 1, Side: s, Role: r}
			n.X, n.Y = w.lotFront(n)
			w.npcs = append(w.npcs, n)
		}
	}
	w.settleClans()
}

// settleClans puts up the homes of whoever has arrived. Runs at boot and when
// a clan enters a new era.
func (w *World) settleClans() {
	for i := range w.clans {
		c := &w.clans[i]
		c.era = max(EraStone, eraOf(c.knows))
	}
	for _, n := range w.npcs {
		c := &w.clans[n.Side]
		if n.Here || roleSpecs[n.Role].Since > c.era {
			continue
		}
		n.Here = true
		x, y := c.cx+roleSpecs[n.Role].Lot[0], c.cy+roleSpecs[n.Role].Lot[1]
		for ty := y; ty < y+lotH; ty++ {
			for tx := x; tx < x+lotW; tx++ {
				w.tmap.SetTile(tx, ty, tilemap.TileBuilding) // rebuilt from the clan at every boot
				w.broadcastTileChange(tx, ty, tilemap.TileBuilding)
			}
		}
		for _, p := range w.players {
			p.X, p.Y = w.freeSpotNear(p.X, p.Y)
		}
	}
}

func (w *World) lotFront(n *NPC) (float64, float64) {
	c, lot := &w.clans[n.Side], roleSpecs[n.Role].Lot
	return tileCenter(c.cx+lot[0]+lotFrontX, c.cy+lot[1]+lotFrontY)
}

// campSpot is where newcomers appear.
func (w *World) campSpot(s tilemap.Side) (float64, float64) {
	c := &w.clans[s]
	x, y := tileCenter(c.cx, c.cy)
	return x + float64(mobRNG.Intn(120)-60), y + 90
}

func (w *World) clanBuilds() []proto.Build {
	var out []proto.Build
	for _, n := range w.npcs {
		if n.Here {
			out = append(out, w.clanBuild(n))
		}
	}
	return out
}

func (w *World) clanBuild(n *NPC) proto.Build {
	c, lot := &w.clans[n.Side], roleSpecs[n.Role].Lot
	return proto.Build{T: proto.TypeBuild, ID: n.ID, Kind: proto.BuildClan, Level: c.era, TX: c.cx + lot[0], TY: c.cy + lot[1], W: lotW, H: lotH}
}

// --- Everyday life ---

const npcSpeed = 46.0

// npcGoal is where someone should be: by their home in the day, by the fire
// in the evening, inside late at night.
func (w *World) npcGoal(n *NPC) (x, y float64, inside bool) {
	fx, fy := w.lotFront(n)
	switch h := w.hour(); {
	case h >= 23 || h < DawnHour:
		return fx, fy, true
	case h >= 18:
		a := math.Pi*0.15 + float64(n.Role)*2*math.Pi/float64(roles)
		c := &w.clans[n.Side]
		return c.fire[0] + math.Cos(a)*78, c.fire[1] + math.Sin(a)*62, false
	}
	return fx, fy, false
}

func (w *World) tickNPCs(dt float64) {
	for _, n := range w.npcs {
		if !n.Here {
			continue
		}
		gx, gy, inside := w.npcGoal(n)
		atWork := !near(n.X, n.Y, gx, gy, 60)
		switch {
		case atWork || inside:
			n.tx, n.ty = gx, gy
		case w.hour() >= 18:
			n.tx, n.ty = gx, gy
		case n.pause > 0:
			n.pause--
		case near(n.X, n.Y, n.tx, n.ty, 2) || n.tx == 0:
			n.pause = 60 + mobRNG.Intn(200)
			n.tx, n.ty = gx+float64(mobRNG.Intn(90)-45), gy+float64(mobRNG.Intn(34))
		}
		dx, dy := n.tx-n.X, n.ty-n.Y
		d := math.Hypot(dx, dy)
		n.walking = d > 2 && (n.pause == 0 || atWork)
		n.Inside = inside && d <= 2
		if !n.walking {
			if w.hour() >= 18 && !inside { // facing the fire
				c := &w.clans[n.Side]
				n.Face = faceTo(c.fire[0]-n.X, c.fire[1]-n.Y)
			}
			continue
		}
		step := math.Min(npcSpeed*dt, d)
		n.X += dx / d * step
		n.Y += dy / d * step
		n.Face = faceTo(dx, dy)
	}
}

// faceTo: 0 down, 1 up, 2 left, 3 right.
func faceTo(dx, dy float64) uint8 {
	if math.Abs(dx) > math.Abs(dy) {
		if dx < 0 {
			return 2
		}
		return 3
	}
	if dy < 0 {
		return 1
	}
	return 0
}

// npcsFor lists the clan people around a player, when they matter.
func (w *World) npcsFor(p *Player) []proto.NPCState {
	var out []proto.NPCState
	for _, n := range w.npcs {
		if n.Here && near(n.X, n.Y, p.X, p.Y, 1800) {
			out = append(out, proto.NPCState{ID: n.ID, X: math.Round(n.X*10) / 10, Y: math.Round(n.Y*10) / 10, Face: n.Face, Inside: n.Inside, Walks: n.walking})
		}
	}
	return out
}

func (w *World) npcNear(p *Player, id int) *NPC {
	if id < 1 || id > len(w.npcs) {
		return nil
	}
	n := w.npcs[id-1]
	if !n.Here || !near(p.X, p.Y, n.X, n.Y, 150) {
		return nil
	}
	return n
}

// --- Talking, trading, teaching ---

// price is what the clan asks to teach something.
func price(k *Knowledge) ItemCount {
	switch k.Era {
	case EraStone:
		return ItemCount{ItemBerries, 6}
	case EraFields:
		return ItemCount{ItemRoast, 4}
	}
	return ItemCount{ItemBread, 6}
}

// Books are worth metal.
const bookSells, bookBuys = 3, 2 // bronze bars

func (w *World) sendTalk(p *Player, n *NPC, says string) {
	c := &w.clans[n.Side]
	r := &roleSpecs[n.Role]
	if says == "" {
		lines := r.Says[n.Side]
		says = lines[(w.Day()+int(n.Role))%len(lines)]
	}
	msg := proto.Talk{T: proto.TypeTalk, NPC: n.ID, Name: n.name(), Role: r.Name, Says: says, Era: c.era}
	for _, s := range w.swapsOf(n) {
		msg.Swaps = append(msg.Swaps, proto.Swap{Give: wireItem(s.Give), Want: wireItem(s.Want)})
	}
	if n.Role == RoleElder {
		for _, id := range c.Known {
			if k := knowByID[id]; !p.knows(id) {
				msg.Learn = append(msg.Learn, proto.Lesson{Know: uint8(id), Price: wireItem(price(k)), Ready: p.canLearn(id), Book: k.Book})
			}
		}
		for _, id := range p.Life.Known {
			if !c.knows(id) {
				msg.Tell = append(msg.Tell, proto.Lesson{Know: uint8(id), Ready: len(missing(knowByID[id], c.knows)) == 0, Book: knowByID[id].Book})
			}
		}
	}
	w.send(p, msg)
}

func wireItem(c ItemCount) proto.ItemCount {
	return proto.ItemCount{Item: uint16(c.Item), Count: c.Count}
}

// swapsOf lists what someone trades today.
func (w *World) swapsOf(n *NPC) []swap {
	c := &w.clans[n.Side]
	var out []swap
	for _, s := range swaps[n.Role] {
		if s.Since <= c.era {
			out = append(out, s)
		}
	}
	switch n.Role {
	case RoleFarmer:
		for _, t := range cropTypes {
			if t.growsIn(w.SeasonNow()) && t.Seed != ItemWheatSeed {
				out = append(out, swap{Give: ItemCount{t.Seed, 2}, Want: ItemCount{ItemWheat, 3}})
			}
		}
		out = append(out, swap{Give: ItemCount{ItemChicken, 1}, Want: ItemCount{ItemWheat, 14}})
	case RoleScribe:
		for i := range knowledge {
			id := knowledge[i].ID
			if c.Shelf[id] > 0 {
				out = append(out, swap{Give: ItemCount{bookOf(id), 1}, Want: ItemCount{ItemBronzeBar, bookSells}})
			}
		}
	}
	return out
}

// trySwap makes the i-th trade of someone's list once.
func (w *World) trySwap(p *Player, npc, i int) {
	n := w.npcNear(p, npc)
	if n == nil {
		return
	}
	list := w.swapsOf(n)
	if i < 0 || i >= len(list) {
		return
	}
	s := list[i]
	if p.Inventory[s.Want.Item] < s.Want.Count {
		w.sendTalk(p, n, "Isso não paga. Volte quando tiver o que eu pedi.")
		return
	}
	p.take(s.Want.Item, s.Want.Count)
	w.give(p, s.Give.Item, s.Give.Count)
	if k := bookAbout(s.Give.Item); k != nil {
		c := &w.clans[n.Side]
		c.Shelf[k.ID]--
		w.saveClan(c)
	}
	w.did(p, didTrade, 1)
	w.sendInventory(p)
	w.sendTalk(p, n, "Boa troca!")
	w.savePlayer(p)
}

// trySellBook leaves a book with the scribe, who will trade it on.
func (w *World) trySellBook(p *Player, npc int, item ItemID) {
	n, k := w.npcNear(p, npc), bookAbout(item)
	if n == nil || k == nil || n.Role != RoleScribe || p.Inventory[item] == 0 {
		return
	}
	c := &w.clans[n.Side]
	p.take(item, 1)
	c.Shelf[k.ID]++
	w.give(p, ItemBronzeBar, bookBuys)
	w.did(p, didTrade, 1)
	w.saveClan(c)
	w.sendInventory(p)
	w.sendTalk(p, n, "Este vai para a estante. Obrigado!")
	w.savePlayer(p)
}

// tryLesson: the clan teaches a player.
func (w *World) tryLesson(p *Player, npc int, id KnowID) {
	n, k := w.npcNear(p, npc), knowByID[id]
	if n == nil || k == nil || n.Role != RoleElder || !w.clans[n.Side].knows(id) || p.knows(id) {
		return
	}
	cost := price(k)
	switch lack := missing(k, p.knows); {
	case k.Book:
		w.sendTalk(p, n, "Isso não se explica falando. Só com um livro.")
	case len(lack) > 0:
		w.sendTalk(p, n, "Calma. Antes você precisa saber: "+names(lack)+".")
	case p.Inventory[cost.Item] < cost.Count:
		w.sendTalk(p, n, "Eu ensino, mas o clã também precisa comer.")
	default:
		p.take(cost.Item, cost.Count)
		w.sendInventory(p)
		w.learn(p, id, proto.LearnedFromSomeone, n.name())
		w.sendTalk(p, n, "Agora você sabe. Pratique e ensine alguém.")
	}
}

// tryTell: a player teaches the clan, with a book if the thing is complex.
func (w *World) tryTell(p *Player, npc int, id KnowID) {
	n, k := w.npcNear(p, npc), knowByID[id]
	if n == nil || k == nil || n.Role != RoleElder || !p.knows(id) || w.clans[n.Side].knows(id) {
		return
	}
	c := &w.clans[n.Side]
	if lack := missing(k, c.knows); len(lack) > 0 {
		w.sendTalk(p, n, "Não entendemos. Primeiro alguém teria que nos ensinar: "+names(lack)+".")
		return
	}
	if k.Book {
		if p.Inventory[bookOf(id)] == 0 {
			w.sendTalk(p, n, "Isso é complicado demais para guardar de cabeça. Traga um livro.")
			return
		}
		p.take(bookOf(id), 1)
		c.Shelf[id]++
	}
	c.Known = append(c.Known, id)
	gift := clanGifts[k.Era]
	w.give(p, gift.Item, gift.Count)
	w.sendInventory(p)
	before := c.era
	w.settleClans()
	w.saveClan(c)
	w.broadcastSys(fmt.Sprintf("%s ensinou %s ao clã do %s.", who(p), k.Name, sideNames[n.Side]))
	if c.era > before {
		w.broadcastSys(fmt.Sprintf("O clã do %s chegou à %s! A aldeia mudou, e gente nova veio morar nela.", sideNames[n.Side], eraNames[c.era]))
		for _, b := range w.clanBuilds() {
			w.broadcastBuild(b)
		}
	}
	w.sendTalk(p, n, "O clã inteiro vai se lembrar de quem ensinou isso. Leve um presente.")
	w.savePlayer(p)
}

var clanGifts = map[int]ItemCount{EraStone: {ItemHide, 2}, EraFields: {ItemCloth, 2}, EraMetal: {ItemBronzeBar, 3}}

var sideNames = [...]string{"Oeste", "Leste"}

func (w *World) saveClan(c *Clan) { w.save("clan", fmt.Sprint(c.side), c) }
