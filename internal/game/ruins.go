package game

import (
	"fmt"
	"hash/fnv"
	"math"
	"math/bits"
	"math/rand"
	"slices"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// The ruins on the Moon. Someone lived there long before there were people.
// They left six temples, each with something to be understood, and a seventh
// that opens to whoever understood the others. Everyone finds their own way:
// the answers depend on who asks, and what one person did changes nothing for
// the next.

// The temples, by number. Their bit in Ruins is that minus 1.
const (
	ruinMemory  = 1 // light the pillars in the order the wall tells
	ruinLight   = 2 // every lamp lit at once
	ruinWord    = 3 // four tablets, then a phrase
	ruinWeight  = 4 // something from each age
	ruinSilence = 5 // stand still for an hour
	ruinMercy   = 6 // a guardian that is hurt
	ruinTemple  = 7
	ruinKinds   = 7
	ruinSix     = 1<<6 - 1
	ruinTablets = 4
)

type ruinSite struct {
	Name string
	At   [2]int // the middle, from the corner of the Moon
	W, H int
}

var ruinSites = [ruinKinds]ruinSite{
	{"O Templo da Memória", [2]int{48, 92}, 15, 11},
	{"O Templo da Luz", [2]int{146, 98}, 11, 9},
	{"O Templo da Palavra", [2]int{34, 46}, 11, 9},
	{"O Templo do Peso", [2]int{162, 50}, 13, 9},
	{"O Círculo do Silêncio", [2]int{74, 60}, 13, 13},
	{"O Jardim do Guardião", [2]int{118, 48}, 13, 11},
	{"O Grande Templo", templeAt, 21, 15},
}

// Ruins is what a player found out so far, saved with their Life.
type Ruins struct {
	Found   int `json:",omitempty"` // a bit for each
	Solved  int `json:",omitempty"`
	Step    int `json:",omitempty"` // pillars lit
	Lamps   int `json:",omitempty"` // a bit for each of nine, once Lit
	Lit     bool
	Tablets int `json:",omitempty"`
	Tries   int `json:",omitempty"` // phrases read wrong
	Offers  int `json:",omitempty"` // a bit for each age
	Cared   int `json:",omitempty"` // what the guardian got
	Hurt    int `json:",omitempty"` // the last day it doesn't trust them

	still float64 // ticks without moving
	at    [2]float64
}

func (p *Player) ruins() *Ruins {
	if p.Life.Ruins == nil {
		p.Life.Ruins = &Ruins{}
	}
	return p.Life.Ruins
}

// layRuins puts the temples on the Moon.
func (w *World) layRuins(r *Realm) {
	x0, y0 := r.plan.MinTX, r.plan.MinTY
	for i, s := range ruinSites {
		cx, cy := x0+s.At[0], y0+s.At[1]
		hw, hh := s.W/2, s.H/2
		w.zones = append(w.zones, &Zone{Type: ZoneSafe, Owner: moonOwner, MinTX: cx - hw - 1, MinTY: cy - hh - 1, MaxTX: cx + hw + 1, MaxTY: cy + hh + 2})
		for y := -hh - 2; y <= hh+2; y++ { // a clean step around the walls
			for x := -hw - 2; x <= hw+2; x++ {
				r.plan.SetGround(cx+x, cy+y, tilemap.TileMoonDust)
			}
		}
		put := func(x, y int, t tilemap.Tile) { r.plan.Put(cx+x, cy+y, t) }
		round := i+1 == ruinSilence
		for y := -hh; y <= hh; y++ {
			for x := -hw; x <= hw; x++ {
				if round && math.Hypot(float64(x), float64(y)) > float64(hw)+0.3 {
					continue
				}
				r.plan.SetGround(cx+x, cy+y, tilemap.TileRuinFloor)
				edge := abs(x) == hw || abs(y) == hh
				if edge && !round && !(y == hh && abs(x) <= 1) {
					put(x, y, tilemap.TileRuinWall)
				}
			}
		}
		switch i + 1 {
		case ruinMemory:
			put(0, -hh+1, tilemap.TileRuinMural)
			for n, at := range [tilemap.RuinPillars][2]int{{-5, -1}, {-3, 2}, {0, 0}, {3, 2}, {5, -1}} {
				put(at[0], at[1], tilemap.TileRuinPillar+tilemap.Tile(n))
			}
		case ruinLight:
			put(0, -1, tilemap.TileRuinLights)
		case ruinWord:
			put(0, -hh+1, tilemap.TileRuinMural)
		case ruinWeight:
			put(0, -1, tilemap.TileRuinAltar)
			put(-4, -1, tilemap.TileRuinStone)
			put(4, -1, tilemap.TileRuinStone)
		case ruinSilence:
			put(0, 0, tilemap.TileRuinSeat)
			for n := range 10 {
				a := float64(n) / 10 * 2 * math.Pi
				put(int(math.Round(math.Cos(a)*5.2)), int(math.Round(math.Sin(a)*5.2)), tilemap.TileRuinStone)
			}
		case ruinMercy:
			put(0, -1, tilemap.TileGuardian)
			for _, at := range [][2]int{{-hw, -2}, {-hw, -1}, {hw, 2}, {3, -hh}, {4, -hh}} { // time took these
				r.plan.SetGround(cx+at[0], cy+at[1], tilemap.TileRuinFloor)
			}
		case ruinTemple:
			for x := -1; x <= 1; x++ {
				put(x, hh, tilemap.TileRuinWall)
			}
			put(0, hh, tilemap.TileRuinDoor)
			put(0, -2, tilemap.TileRuinHeart)
			for _, at := range [][2]int{{-6, -4}, {-6, 0}, {-6, 4}, {6, -4}, {6, 0}, {6, 4}} {
				put(at[0], at[1], tilemap.TileRuinStone)
			}
		}
	}
	for _, t := range tabletSpot {
		x, y := x0+t[0], y0+t[1]
		for dy := -1; dy <= 1; dy++ {
			for dx := -1; dx <= 1; dx++ {
				r.plan.SetGround(x+dx, y+dy, tilemap.TileRuinFloor)
			}
		}
		r.plan.Put(x, y, tilemap.TileRuinTablet)
		w.zones = append(w.zones, &Zone{Type: ZoneSafe, Owner: moonOwner, MinTX: x - 1, MinTY: y - 1, MaxTX: x + 1, MaxTY: y + 1})
	}
}

// ruinAt returns which temple a tile is part of, or 0.
func (w *World) ruinAt(tx, ty int) int {
	m := w.realms[RealmMoon].plan
	for i, s := range ruinSites {
		if abs(tx-m.MinTX-s.At[0]) <= s.W/2+1 && abs(ty-m.MinTY-s.At[1]) <= s.H/2+1 {
			return i + 1
		}
	}
	return 0
}

// luck is a random source that always gives the same to the same person.
func (p *Player) luck(what string, n int) *rand.Rand {
	h := fnv.New64a()
	fmt.Fprint(h, p.Name, "/", what, "/", n)
	return rand.New(rand.NewSource(int64(h.Sum64() >> 1)))
}

// --- Memory ---

// The signs on the pillars, from left to right.
var pillarSigns = [tilemap.RuinPillars]string{"o Sol", "a Lua", "a Estrela", "a Árvore", "a Onda"}

func (p *Player) pillarOrder() []int { return p.luck("pillars", 0).Perm(tilemap.RuinPillars) }

func cap1(s string) string {
	r := []rune(s)
	if r[0] >= 'a' && r[0] <= 'z' {
		r[0] -= 32
	}
	return string(r)
}

// pillarTale tells the order without saying it outright.
func (p *Player) pillarTale() []string {
	o := p.pillarOrder()
	n := func(i int) string { return pillarSigns[o[i]] }
	tale := []string{
		"No começo não havia nada além de uma coisa só: " + n(0) + ".",
		"Quando tudo já estava pronto, chegou " + n(4) + ".",
		cap1(n(2)) + " veio logo depois de encontrar " + n(1) + ".",
		"Ninguém ficou entre " + n(0) + " e " + n(1) + ".",
		cap1(n(3)) + " esperou " + n(2) + " passar.",
	}
	rng := p.luck("tale", 0)
	rng.Shuffle(len(tale), func(i, j int) { tale[i], tale[j] = tale[j], tale[i] })
	return tale
}

func (w *World) touchPillar(p *Player, tx, ty, sign int) {
	r := p.ruins()
	if r.Solved&(1<<(ruinMemory-1)) != 0 {
		return
	}
	x, y := tileCenter(tx, ty)
	if p.pillarOrder()[r.Step] != sign {
		r.Step = 0
		w.effect("chime", x, y, effectReach, -1)
		w.sendSysMsg(p, "A coluna fica escura, e as outras se apagam com ela. O mural deve dizer a ordem.")
		w.sendRuin(p, ruinMemory, true)
		return
	}
	r.Step++
	w.effect("chime", x, y, effectReach, r.Step)
	if r.Step == tilemap.RuinPillars {
		w.solve(p, ruinMemory)
	}
	w.sendRuin(p, ruinMemory, true)
}

// --- Light ---

const lampSide = 3

// lamps returns the nine lamps of a player, scrambled in a way that can always
// be undone.
func (p *Player) lamps() int {
	r := p.ruins()
	if !r.Lit {
		rng := p.luck("lamps", r.Tries)
		r.Lit, r.Lamps = true, 1<<(lampSide*lampSide)-1
		for bits.OnesCount(uint(r.Lamps)) > 4 {
			for _, i := range rng.Perm(lampSide * lampSide)[:4] {
				r.Lamps ^= lampCross(i)
			}
		}
	}
	return r.Lamps
}

// lampCross is what turning one lamp turns: itself and those beside it.
func lampCross(i int) int {
	x, y, out := i%lampSide, i/lampSide, 0
	for _, d := range [...][2]int{{0, 0}, {1, 0}, {-1, 0}, {0, 1}, {0, -1}} {
		if nx, ny := x+d[0], y+d[1]; nx >= 0 && ny >= 0 && nx < lampSide && ny < lampSide {
			out |= 1 << (ny*lampSide + nx)
		}
	}
	return out
}

// --- Word ---

type ancientNoun struct{ The, Name string }

var (
	ancientNouns = []ancientNoun{{"a", "luz"}, {"a", "água"}, {"a", "vida"}, {"a", "pedra"}, {"o", "silêncio"}, {"a", "estrela"}}
	ancientVerbs = []string{"guarda", "cria"}
	ancientSound = []string{"ama", "suri", "veth", "lon", "miri", "thal", "oru", "keshi"}
)

// glossary says how each word sounds to a player: the nouns, then the verbs.
func (p *Player) glossary() []string {
	out := slices.Clone(ancientSound)
	p.luck("words", 0).Shuffle(len(out), func(i, j int) { out[i], out[j] = out[j], out[i] })
	return out
}

func meaning(i int) string {
	if i < len(ancientNouns) {
		return ancientNouns[i].Name
	}
	return ancientVerbs[i-len(ancientNouns)]
}

// tabletWords lists the words on a tablet: two each.
func (p *Player) tabletWords(tablet int) []int {
	all := p.luck("tablets", 0).Perm(len(ancientSound))
	return all[2*tablet : 2*tablet+2]
}

// phrase is what the wall says, and four things it may mean. The first is
// right; the client gets them out of order.
func (p *Player) phrase() (says string, means [4]string, order []int) {
	rng := p.luck("phrase", p.ruins().Tries)
	n := rng.Perm(len(ancientNouns))
	v := rng.Intn(len(ancientVerbs))
	g := p.glossary()
	says = cap1(g[n[0]]) + " " + g[len(ancientNouns)+v] + " " + g[n[1]] + "."
	say := func(s, v, o int) string {
		a, b := ancientNouns[s], ancientNouns[o]
		return cap1(a.The) + " " + a.Name + " " + ancientVerbs[v] + " " + b.The + " " + b.Name + "."
	}
	means = [4]string{say(n[0], v, n[1]), say(n[1], v, n[0]), say(n[0], 1-v, n[1]), say(n[0], v, n[2])}
	return says, means, rng.Perm(4)
}

func (w *World) readTablet(p *Player, tx, ty int) {
	m := w.realms[RealmMoon].plan
	r := p.ruins()
	for i, t := range tabletSpot {
		if m.MinTX+t[0] != tx || m.MinTY+t[1] != ty {
			continue
		}
		if r.Tablets&(1<<i) == 0 {
			r.Tablets |= 1 << i
			x, y := tileCenter(tx, ty)
			w.effect("chime", x, y, effectReach, bits.OnesCount(uint(r.Tablets)))
			w.sendRealm(p, RealmMoon, false)
			w.savePlayer(p)
		}
		msg := proto.Ruin{T: proto.TypeRuin, Kind: ruinKinds + 1, Name: "Tábua de pedra", N: bits.OnesCount(uint(r.Tablets)), Of: ruinTablets}
		msg.Lines = append(msg.Lines, "Dois desenhos, e embaixo de cada um os mesmos riscos do mural:")
		g := p.glossary()
		for _, word := range p.tabletWords(i) {
			msg.Lines = append(msg.Lines, "“"+g[word]+"” quer dizer “"+meaning(word)+"”.")
		}
		w.send(p, msg)
		return
	}
}

// --- Weight ---

// ageOf says in which age an item was first made; 0 if nobody makes it.
var ageOf = func() map[ItemID]int {
	m := map[ItemID]int{}
	for _, r := range recipes {
		if e := knowByID[r.Know].Era; m[r.Out.Item] == 0 || e < m[r.Out.Item] {
			m[r.Out.Item] = e
		}
	}
	return m
}()

// offering picks something of an age a player has and would miss the least.
func (p *Player) offering(age int) ItemID {
	best, most := ItemNone, 0
	for item, n := range p.Inventory {
		if n <= 0 || ageOf[item] != age || item == ItemSuit || item == ItemAirTank {
			continue
		}
		v := n * 10
		if _, tool := toolSpecs[item]; tool || keepsake[item] || isGun(item) {
			v = 1
		}
		if v > most || v == most && item < best {
			best, most = item, v
		}
	}
	return best
}

const weighsAges = EraMind // the altar was made for these nine

// --- Mercy ---

const (
	careBattery = 0
	careWounds  = 1
	careCompany = 2
	careJewel   = 3 // takes it instead
	careAll     = 1<<3 - 1
	jewelGives  = 3
)

var careCost = [2]ItemCount{{ItemBattery, 4}, {ItemNanobots, 1}}

// --- What the client sees and does ---

// sendRuin shows a temple. Quiet: only if its window is already open.
func (w *World) sendRuin(p *Player, kind int, quiet bool) {
	r := p.ruins()
	bit := func(set, i int) int { return set >> i & 1 }
	msg := proto.Ruin{T: proto.TypeRuin, Kind: uint8(kind), Name: ruinSites[kind-1].Name, Done: bit(r.Solved, kind-1) == 1, Quiet: quiet}
	pick := func(text string, item ItemID, n int, off bool) {
		msg.Choices = append(msg.Choices, proto.RuinChoice{Text: text, Item: uint16(item), Count: n, Off: off})
	}
	switch kind {
	case ruinMemory:
		msg.Lines, msg.N, msg.Of = p.pillarTale(), r.Step, tilemap.RuinPillars
		for i, s := range p.pillarOrder() {
			if i < r.Step || msg.Done {
				msg.Marks = append(msg.Marks, s)
			}
		}
	case ruinLight:
		msg.Lines = []string{"Nove lamparinas numa mesa de pedra. Quem mexe numa mexe também nas que estão ao lado.", "Nos riscos em volta, uma figura segura as nove acesas."}
		for i := range lampSide * lampSide {
			msg.Marks = append(msg.Marks, bit(p.lamps(), i))
		}
	case ruinWord:
		says, means, order := p.phrase()
		msg.Lines = []string{says}
		msg.N, msg.Of = bits.OnesCount(uint(r.Tablets)), ruinTablets
		g := p.glossary()
		for i := range ruinTablets {
			if bit(r.Tablets, i) == 1 {
				for _, word := range p.tabletWords(i) {
					msg.Words = append(msg.Words, g[word]+" = "+meaning(word))
				}
			}
		}
		if msg.Done {
			msg.Lines = append(msg.Lines, "“"+means[0]+"”")
			break
		}
		for _, i := range order {
			pick(means[i], 0, 0, msg.N < ruinTablets)
		}
	case ruinWeight:
		msg.Lines = []string{"Uma balança enorme, com nove pratos. Em cada um, o desenho de um tempo: a pedra lascada, a espiga, o machado de metal…", "Os pratos só se equilibram quando todos têm alguma coisa feita por gente."}
		msg.N, msg.Of = bits.OnesCount(uint(r.Offers)), weighsAges
		for age := EraStone; age <= weighsAges; age++ {
			done := bit(r.Offers, age-1)
			msg.Marks = append(msg.Marks, done)
			if item := p.offering(age); done == 1 {
				pick(eraNames[age], 0, 0, true)
			} else {
				pick(eraNames[age], item, 1, item == ItemNone)
			}
		}
	case ruinSilence:
		msg.Lines = []string{"Um círculo de pedras em volta de um lugar vazio. O pó aqui dentro nunca foi pisado.", "Fique de pé no centro e não faça nada, por uma hora inteira. Escute."}
		msg.N, msg.Of = int(r.still*100/HourTicks), 100
	case ruinMercy:
		msg.Lines = []string{"Um dos guardiões, caído. O peito está aberto, e lá dentro uma joia pulsa devagar. Ele acompanha você com o único olho que ainda acende."}
		if r.Hurt >= w.Day() {
			msg.Lines = []string{"O guardião virou o rosto para a parede. Hoje ele não confia em você. Volte amanhã."}
			break
		}
		if msg.Done {
			msg.Lines = []string{"O guardião está sentado, olhando para a Terra no céu. Quando você chega, ele abre espaço ao lado."}
			break
		}
		for i := range 2 {
			if bit(r.Cared, i) == 1 {
				msg.Lines = append(msg.Lines, [...]string{"Com as baterias, a luz do peito dele parou de falhar.", "As feridas do braço se fecharam."}[i])
			}
			c := careCost[i]
			pick([...]string{"Dar energia para o coração dele", "Fechar as feridas"}[i], c.Item, c.Count, bit(r.Cared, i) == 1 || p.Inventory[c.Item] < c.Count)
		}
		pick("Sentar ao lado dele", 0, 0, r.Cared&3 != 3)
		pick("Arrancar a joia", ItemMoonCrystal, jewelGives, false)
	case ruinTemple:
		if p.shines() {
			msg.Lines = []string{"A luz conhece você."}
			msg.Done = true
			break
		}
		msg.Lines = []string{
			"No centro da sala há uma luz que não vem de lugar nenhum. Você entende o que ela diz, e ela só diz uma coisa: “Venha.”",
			"Quem aceita passa a saber tudo o que as pessoas já descobriram, viaja para onde quiser e conversa com tudo o que vive. Nada mais machuca essa pessoa.",
			"E ela nunca mais vai poder ferir ninguém: nem caçar, nem pescar, nem derrubar árvores. Isso não tem volta.",
		}
		pick("Aceitar a luz", 0, 0, false)
	}
	w.send(p, msg)
}

// ruinPick is a choice in the window of the temple a player is in.
func (w *World) ruinPick(p *Player, n int) {
	kind := w.ruinAt(p.tile())
	if w.realmOf(p) != RealmMoon || kind == 0 || n < 0 {
		return
	}
	r := p.ruins()
	if r.Solved&(1<<(kind-1)) != 0 && kind != ruinTemple {
		return
	}
	switch kind {
	case ruinLight:
		if n >= lampSide*lampSide || !w.nearTile(p, tilemap.TileRuinLights) {
			return
		}
		r.Lamps = p.lamps() ^ lampCross(n)
		w.effect("chime", p.X, p.Y, effectReach, 1+bits.OnesCount(uint(r.Lamps))/2)
		if r.Lamps == 1<<(lampSide*lampSide)-1 {
			w.solve(p, kind)
		}
	case ruinWord:
		if r.Tablets != 1<<ruinTablets-1 || n > 3 || !w.nearTile(p, tilemap.TileRuinMural) {
			return
		}
		if _, _, order := p.phrase(); order[n] == 0 {
			w.solve(p, kind)
			break
		}
		r.Tries++
		w.effect("chime", p.X, p.Y, effectReach, -1)
		w.sendSysMsg(p, "Os riscos se desmancham e formam outra frase. Não era isso.")
	case ruinWeight:
		age := n + 1
		item := ItemNone
		if age <= weighsAges && r.Offers&(1<<n) == 0 && w.nearTile(p, tilemap.TileRuinAltar) {
			item = p.offering(age)
		}
		if item == ItemNone {
			return
		}
		p.take(item, 1)
		w.sendInventory(p)
		r.Offers |= 1 << n
		w.effect("chime", p.X, p.Y, effectReach, bits.OnesCount(uint(r.Offers)))
		if r.Offers == 1<<weighsAges-1 {
			w.solve(p, kind)
		}
	case ruinMercy:
		if r.Hurt >= w.Day() || !w.nearTile(p, tilemap.TileGuardian) {
			return
		}
		switch {
		case n <= careWounds && r.Cared&(1<<n) == 0 && p.Inventory[careCost[n].Item] >= careCost[n].Count:
			p.take(careCost[n].Item, careCost[n].Count)
			w.sendInventory(p)
			r.Cared |= 1 << n
			w.effect("heal", p.X, p.Y, effectReach, 0)
		case n == careCompany && r.Cared&3 == 3:
			r.Cared = careAll
			w.sendSysMsg(p, "Vocês ficam em silêncio, olhando a Terra. Depois de um tempo, ele encosta a mão na sua.")
			w.solve(p, kind)
		case n == careJewel:
			r.Cared, r.Hurt = 0, w.Day()
			w.give(p, ItemMoonCrystal, jewelGives)
			w.sendInventory(p)
			w.effect("chime", p.X, p.Y, effectReach, -1)
			w.sendSysMsg(p, "A joia se partiu na sua mão. O guardião não reagiu: só fechou o olho. Você sente que perdeu alguma coisa.")
		default:
			return
		}
	case ruinTemple:
		if r.Solved&ruinSix != ruinSix || p.shines() || n != 0 || !w.nearTile(p, tilemap.TileRuinHeart) {
			return
		}
		r.Solved |= 1 << (ruinTemple - 1)
		w.enlighten(p)
		return
	default:
		return
	}
	w.savePlayer(p)
	w.sendRuin(p, kind, false)
}

// solve records that a player understood a temple.
func (w *World) solve(p *Player, kind int) {
	r := p.ruins()
	if r.Solved&(1<<(kind-1)) != 0 {
		return
	}
	r.Solved |= 1 << (kind - 1)
	w.effect("solved", p.X, p.Y, effectReach, kind)
	w.sendSysMsg(p, ruinSays[kind-1])
	if left := 6 - bits.OnesCount(uint(r.Solved&ruinSix)); left > 0 {
		if left == 1 {
			w.sendSysMsg(p, "Uma luz se acendeu ao norte. Só falta uma.")
		} else {
			w.sendSysMsg(p, fmt.Sprintf("Uma luz se acendeu ao norte. Faltam %d.", left))
		}
	} else {
		w.sendSysMsg(p, "As seis luzes estão acesas. No norte da Lua, a porta do Grande Templo se abriu para você.")
		w.broadcastSys(who(p) + " acendeu as seis luzes da Lua.")
	}
	w.sendRealm(p, RealmMoon, false)
	w.savePlayer(p)
}

var ruinSays = [6]string{
	"As cinco colunas cantam juntas. Você entende: lembrar também é um jeito de cuidar.",
	"As nove lamparinas ficam acesas. Você entende: tudo o que se toca toca outra coisa.",
	"O mural inteiro se ilumina. Você entende: uma palavra é uma ponte entre duas pessoas.",
	"A balança para. Você entende: nenhum tempo pesa mais do que o outro.",
	"E no silêncio você escutou. Você entende: não é preciso fazer nada para estar aqui.",
	"O guardião se levanta. Você entende: força é escolher não machucar.",
}

// useRuin is what happens when someone uses a tile of the ruins. Reports
// whether it was one.
func (w *World) useRuin(p *Player, tx, ty int, t tilemap.Tile) bool {
	kind := w.ruinAt(tx, ty)
	switch {
	case t >= tilemap.TileRuinPillar && t < tilemap.TileRuinPillar+tilemap.RuinPillars:
		w.touchPillar(p, tx, ty, int(t-tilemap.TileRuinPillar))
	case t == tilemap.TileRuinTablet:
		w.readTablet(p, tx, ty)
	case t == tilemap.TileRuinDoor:
		if r := p.ruins(); r.Solved&ruinSix != ruinSix && !p.shines() {
			w.sendSysMsg(p, fmt.Sprintf("Uma porta sem maçaneta, com seis pedras redondas. %d estão acesas.", bits.OnesCount(uint(r.Solved&ruinSix))))
			break
		}
		step := -1 // in, or out
		if _, py := p.tile(); py < ty {
			step = 1
		}
		p.X, p.Y = tileCenter(tx, ty+step)
		x, y := tileCenter(tx, ty)
		w.effect("chime", x, y, effectReach, 5)
	case t == tilemap.TileRuinMural, t == tilemap.TileRuinLights, t == tilemap.TileRuinAltar, t == tilemap.TileGuardian, t == tilemap.TileRuinHeart, t == tilemap.TileRuinSeat:
		if kind > 0 {
			w.sendRuin(p, kind, false)
		}
	default:
		return false
	}
	return true
}

const (
	ruinFinds = 330.0
	stillSlip = 3.0 // pixels
)

// tickRuins notices who comes close to a temple and who stands in silence.
// Runs once a second.
func (w *World) tickRuins() {
	m := w.realms[RealmMoon].plan
	for _, p := range w.players {
		if p.Away || w.realmOf(p) != RealmMoon {
			continue
		}
		r := p.ruins()
		for i, s := range ruinSites {
			x, y := tileCenter(m.MinTX+s.At[0], m.MinTY+s.At[1])
			if r.Found&(1<<i) == 0 && near(p.X, p.Y, x, y, ruinFinds) {
				r.Found |= 1 << i
				w.sendSysMsg(p, "Você encontrou uma ruína: "+s.Name+". Marquei no mapa da Lua.")
				w.sendRealm(p, RealmMoon, false)
				w.savePlayer(p)
			}
		}
		s := ruinSites[ruinSilence-1]
		x, y := tileCenter(m.MinTX+s.At[0], m.MinTY+s.At[1])
		if r.Solved&(1<<(ruinSilence-1)) != 0 || !near(p.X, p.Y, x, y, 1.4*tilemap.TileSize) {
			r.still = 0
			continue
		}
		in := p.Input
		if r.at != [2]float64{p.X, p.Y} && !near(r.at[0], r.at[1], p.X, p.Y, stillSlip) || in.Mine || in.Up || in.Down || in.Left || in.Right {
			if r.still > HourTicks/10 {
				w.sendSysMsg(p, "O silêncio se quebrou. Respire e comece de novo.")
			}
			r.still, r.at = 0, [2]float64{p.X, p.Y}
			w.sendRuin(p, ruinSilence, true)
			continue
		}
		if r.still == 0 {
			w.sendSysMsg(p, "Silêncio. Fique parado no centro do círculo.")
		}
		if r.still += watchEvery; r.still >= HourTicks {
			w.solve(p, ruinSilence)
		}
		w.sendRuin(p, ruinSilence, true)
	}
}
