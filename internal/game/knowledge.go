package game

import (
	"fmt"
	"slices"
	"strings"

	"github.com/wkoch/MythAndCraft/internal/proto"
)

// What people know. Each person has their own knowledge, and it is
// sequential: a thing can only be learned after the ones it builds on. There
// are three ways to learn: by practice, from someone close by who knows
// (only the simple things) or from a book.

// KnowID is a stable identifier, on the wire and in the save.
type KnowID uint8

const (
	KnowKnapping KnowID = 1
	KnowRope     KnowID = 2
	KnowFire     KnowID = 3
	KnowAxe      KnowID = 4
	KnowSpear    KnowID = 5
	KnowCooking  KnowID = 6
	KnowPickaxe  KnowID = 7
	KnowLeather  KnowID = 8
	KnowBasket   KnowID = 9
	KnowHerbs    KnowID = 10
	KnowTorch    KnowID = 11
	KnowTent     KnowID = 12
	KnowBow      KnowID = 13
	KnowHut      KnowID = 14

	KnowFarming   KnowID = 20
	KnowPottery   KnowID = 21
	KnowFishing   KnowID = 22
	KnowCarpentry KnowID = 23
	KnowTaming    KnowID = 24
	KnowBaking    KnowID = 25
	KnowWeaving   KnowID = 26
	KnowRemedies  KnowID = 27
	KnowTrade     KnowID = 28
	KnowRaft      KnowID = 29
	KnowHouse     KnowID = 30

	KnowCopper   KnowID = 40
	KnowBronze   KnowID = 41
	KnowIron     KnowID = 42
	KnowReading  KnowID = 43
	KnowWriting  KnowID = 44
	KnowBooks    KnowID = 45
	KnowRiding   KnowID = 46
	KnowCart     KnowID = 47
	KnowSailing  KnowID = 48
	KnowBigHouse KnowID = 49
	KnowMedicine KnowID = 50
)

// Eras. Stable on the wire.
const (
	EraStone  = 1
	EraFields = 2
	EraMetal  = 3
)

var eraNames = [...]string{"", "Idade da Pedra", "Idade dos Campos", "Idade dos Metais"}

// Things done, for practice. Items use got and made.
const (
	didFeed    = "feed"    // put wood on a fire
	didPrey    = "prey"    // hunted an animal
	didSleep   = "sleep"   // slept a night at home
	didHarvest = "harvest" // picked something planted
	didFish    = "fish"
	didTrade   = "trade"
	didTame    = "tame"
	didSail    = "sail" // tiles crossed by raft
)

func got(id ItemID) string  { return fmt.Sprint("g", id) }
func made(id ItemID) string { return fmt.Sprint("m", id) }

// Practice is something to do a number of times before the idea comes.
type Practice struct {
	Key  string
	N    int
	Text string
}

// Knowledge is one thing people can know.
type Knowledge struct {
	ID       KnowID
	Era      int
	Name     string
	Book     bool // too complex to explain by talking
	Text     string
	Needs    []KnowID
	Practice []Practice
}

var knowledge = []Knowledge{
	{KnowKnapping, EraStone, "Pedra lascada", false, "Bater uma pedra na outra faz um corte afiado. Permite fazer facas.", nil,
		[]Practice{{got(ItemStone), 4, "Juntar pedras"}, {got(ItemFlint), 2, "Juntar sílex"}}},
	{KnowRope, EraStone, "Corda", false, "Torcer fibras do capim alto faz uma corda firme.", nil,
		[]Practice{{got(ItemFiber), 6, "Juntar fibras de capim alto"}}},
	{KnowFire, EraStone, "Fogo", false, "Faíscas de sílex em galhos secos. O fogo ilumina, aquece e afasta as feras.", nil,
		[]Practice{{got(ItemTwig), 8, "Juntar galhos"}, {got(ItemFlint), 3, "Juntar sílex"}}},
	{KnowHerbs, EraStone, "Ervas que curam", false, "Algumas folhas fecham feridas. Permite fazer emplastros.", nil,
		[]Practice{{got(ItemHerb), 4, "Juntar ervas"}}},
	{KnowAxe, EraStone, "Machado", false, "Pedra amarrada num cabo derruba árvores.", []KnowID{KnowKnapping, KnowRope},
		[]Practice{{made(ItemKnife), 1, "Fazer uma faca"}, {made(ItemRope), 2, "Fazer cordas"}}},
	{KnowSpear, EraStone, "Lança", false, "Sílex na ponta de uma vara. A primeira arma de caça.", []KnowID{KnowKnapping, KnowRope},
		[]Practice{{made(ItemKnife), 1, "Fazer uma faca"}, {got(ItemTwig), 14, "Juntar galhos"}}},
	{KnowCooking, EraStone, "Cozinhar", false, "Comida assada dá muito mais energia do que crua.", []KnowID{KnowFire},
		[]Practice{{got(ItemMeat), 2, "Conseguir carne"}, {didFeed, 1, "Pôr lenha no fogo"}}},
	{KnowBasket, EraStone, "Cestos", false, "Fibras trançadas viram um cesto: dá para carregar mais coisas.", []KnowID{KnowRope},
		[]Practice{{made(ItemRope), 5, "Fazer cordas"}}},
	{KnowTorch, EraStone, "Tocha", false, "Levar o fogo na mão. Ilumina o caminho e deixa as feras receosas.", []KnowID{KnowFire, KnowRope},
		[]Practice{{didFeed, 4, "Pôr lenha no fogo"}}},
	{KnowPickaxe, EraStone, "Picareta", false, "Quebra rochas inteiras e chega ao minério.", []KnowID{KnowAxe},
		[]Practice{{got(ItemWood), 9, "Cortar madeira"}, {got(ItemStone), 12, "Juntar pedras"}}},
	{KnowLeather, EraStone, "Couro", false, "Raspar e secar peles. Permite fazer roupas quentes e uma cama.", []KnowID{KnowSpear},
		[]Practice{{got(ItemHide), 3, "Conseguir peles"}}},
	{KnowTent, EraStone, "Tenda", false, "Um abrigo só seu, com lugar para dormir.", []KnowID{KnowAxe},
		[]Practice{{got(ItemWood), 9, "Cortar madeira"}, {made(ItemRope), 6, "Fazer cordas"}}},
	{KnowBow, EraStone, "Arco e flecha", false, "Caçar de longe, sem espantar o bicho.", []KnowID{KnowSpear},
		[]Practice{{didPrey, 4, "Caçar animais"}, {got(ItemFeather), 2, "Conseguir penas"}}},
	{KnowHut, EraStone, "Cabana", false, "Paredes de madeira e teto de palha. A tenda pode crescer.", []KnowID{KnowTent, KnowPickaxe},
		[]Practice{{didSleep, 1, "Dormir uma noite em casa"}, {got(ItemWood), 30, "Cortar madeira"}}},

	{KnowFarming, EraFields, "Plantio", false, "Um grão na terra vira muitos. Permite fazer a enxada, abrir canteiros e plantar.", []KnowID{KnowAxe, KnowBasket},
		[]Practice{{got(ItemWheatSeed), 6, "Colher grãos selvagens"}}},
	{KnowPottery, EraFields, "Cerâmica", false, "Barro queimado guarda água e comida. Permite fazer o forno e potes.", []KnowID{KnowFire, KnowBasket},
		[]Practice{{got(ItemClay), 8, "Juntar barro na beira da água"}}},
	{KnowFishing, EraFields, "Pesca", false, "Vara, linha e um anzol de osso.", []KnowID{KnowSpear},
		[]Practice{{got(ItemBone), 2, "Conseguir ossos"}, {made(ItemRope), 8, "Fazer cordas"}}},
	{KnowCarpentry, EraFields, "Marcenaria", false, "Serrar tábuas para fazer portas, baús e cercas.", []KnowID{KnowPickaxe},
		[]Practice{{got(ItemWood), 45, "Cortar madeira"}}},
	{KnowTaming, EraFields, "Criação", false, "Com comida e paciência, galinhas-do-mato e auroques passam a viver com você.", []KnowID{KnowFarming},
		[]Practice{{didHarvest, 6, "Colher o que plantou"}, {didPrey, 6, "Caçar animais"}}},
	{KnowBaking, EraFields, "Pão e panelas", false, "Moer, misturar e assar: pão, sopas e tortas.", []KnowID{KnowFarming, KnowCooking, KnowPottery},
		[]Practice{{didHarvest, 10, "Colher o que plantou"}, {made(ItemPot), 2, "Fazer potes"}}},
	{KnowWeaving, EraFields, "Tecelagem", false, "Fios cruzados viram tecido, para roupas e velas.", []KnowID{KnowFarming, KnowRope},
		[]Practice{{got(ItemFiber), 70, "Juntar fibras"}}},
	{KnowRemedies, EraFields, "Remédios", false, "Ferver ervas dá um chá que devolve bastante energia.", []KnowID{KnowHerbs, KnowPottery},
		[]Practice{{made(ItemBandage), 3, "Fazer emplastros"}}},
	{KnowTrade, EraFields, "Trocas", false, "Uma barraca com o que você oferece e o que quer em troca, mesmo quando você não está.", []KnowID{KnowCarpentry, KnowPottery},
		[]Practice{{didTrade, 3, "Trocar com o clã ou com barracas"}}},
	{KnowRaft, EraFields, "Jangada", false, "Troncos amarrados flutuam. Serve para lagos e para a beira do mar.", []KnowID{KnowCarpentry, KnowFishing},
		[]Practice{{didFish, 3, "Pescar"}}},
	{KnowHouse, EraFields, "Casa", false, "Tábuas, pedra e barro. A cabana pode virar uma casa. Permite fazer tijolos.", []KnowID{KnowHut, KnowCarpentry, KnowPottery},
		[]Practice{{got(ItemStone), 60, "Juntar pedras"}, {made(ItemPlank), 12, "Serrar tábuas"}}},

	{KnowCopper, EraMetal, "Cobre", false, "Certas pedras choram metal no fogo forte. Permite fazer a fornalha e ferramentas de cobre.", []KnowID{KnowPottery, KnowCarpentry},
		[]Practice{{got(ItemCopperOre), 6, "Quebrar minério de cobre"}, {got(ItemCoal), 3, "Quebrar carvão"}}},
	{KnowBronze, EraMetal, "Bronze", true, "Cobre com um pouco de estanho fica muito mais duro.", []KnowID{KnowCopper},
		[]Practice{{made(ItemCopperBar), 6, "Fundir cobre"}, {got(ItemTinOre), 4, "Quebrar minério de estanho"}}},
	{KnowIron, EraMetal, "Ferro", true, "Pede mais calor, mas dá as melhores ferramentas da época.", []KnowID{KnowBronze},
		[]Practice{{made(ItemBronzeBar), 6, "Fundir bronze"}, {got(ItemIronOre), 6, "Quebrar minério de ferro"}}},
	{KnowReading, EraMetal, "Leitura", false, "As marcas de contar viram sinais, e os sinais viram palavras. Permite estudar livros.", []KnowID{KnowTrade},
		[]Practice{{didTrade, 8, "Trocar com o clã ou com barracas"}}},
	{KnowWriting, EraMetal, "Escrita", false, "Folhas, tinta e uma mesa para escrever.", []KnowID{KnowReading},
		[]Practice{{got(ItemFeather), 6, "Conseguir penas"}, {made(ItemPot), 5, "Fazer potes"}}},
	{KnowBooks, EraMetal, "Fazer livros", true, "Escrever o que você sabe para outra pessoa aprender, mesmo longe de você.", []KnowID{KnowWriting, KnowLeather},
		[]Practice{{made(ItemSheet), 10, "Fazer folhas"}, {made(ItemInk), 2, "Fazer tinta"}}},
	{KnowRiding, EraMetal, "Montaria", false, "Um cavalo selvagem pode aceitar você nas costas.", []KnowID{KnowTaming},
		[]Practice{{didTame, 2, "Amansar animais"}}},
	{KnowCart, EraMetal, "Roda e carroça", true, "Com rodas dá para levar muito mais coisas.", []KnowID{KnowRiding, KnowCopper},
		[]Practice{{made(ItemCopperBar), 8, "Fundir cobre"}, {made(ItemPlank), 30, "Serrar tábuas"}}},
	{KnowSailing, EraMetal, "Barco a vela", true, "O vento leva você pelo mar aberto, até o outro lado do mundo.", []KnowID{KnowRaft, KnowWeaving, KnowBronze},
		[]Practice{{didSail, 200, "Navegar de jangada"}, {made(ItemCloth), 6, "Tecer"}}},
	{KnowBigHouse, EraMetal, "Casa grande", true, "Vigas presas com ferro sustentam uma casa maior.", []KnowID{KnowHouse, KnowIron},
		[]Practice{{made(ItemBrick), 20, "Queimar tijolos"}, {made(ItemIronBar), 4, "Fundir ferro"}}},
	{KnowMedicine, EraMetal, "Medicina", true, "Anotar o que cura e o que não cura. Permite fazer um remédio que devolve toda a energia.", []KnowID{KnowRemedies, KnowWriting},
		[]Practice{{made(ItemTea), 5, "Fazer chá de ervas"}}},
}

var knowByID = func() map[KnowID]*Knowledge {
	m := make(map[KnowID]*Knowledge)
	for i := range knowledge {
		m[knowledge[i].ID] = &knowledge[i]
	}
	return m
}()

// AllKnowledge returns the tree, in the order the client shows. Read-only.
func AllKnowledge() []Knowledge { return knowledge }

func (p *Player) knows(k KnowID) bool { return slices.Contains(p.Life.Known, k) }

// missing returns what someone still has to learn before k.
func missing(k *Knowledge, knows func(KnowID) bool) []KnowID {
	var out []KnowID
	for _, n := range k.Needs {
		if !knows(n) {
			out = append(out, n)
		}
	}
	return out
}

func (p *Player) canLearn(k KnowID) bool {
	n := knowByID[k]
	return n != nil && !p.knows(k) && len(missing(n, p.knows)) == 0
}

func names(ids []KnowID) string {
	var out []string
	for _, k := range ids {
		out = append(out, knowByID[k].Name)
	}
	return strings.Join(out, ", ")
}

// era is the latest one of which a person knows enough: half of its
// knowledge, having been through the ones before.
func eraOf(knows func(KnowID) bool) int {
	era := EraStone
	for e := EraFields; e <= EraMetal; e++ {
		have, all := 0, 0
		for i := range knowledge {
			if knowledge[i].Era == e {
				all++
				if knows(knowledge[i].ID) {
					have++
				}
			}
		}
		if have*3 < all { // a third of what is new is enough to live differently
			break
		}
		era = e
	}
	return era
}

func (p *Player) era() int { return eraOf(p.knows) }

// did counts practice, which may give the player an idea.
func (w *World) did(p *Player, key string, n int) {
	if n <= 0 {
		return
	}
	if p.Life.Did == nil {
		p.Life.Did = map[string]int{}
	}
	p.Life.Did[key] += n
	p.knowDirty = true
	for more := true; more; {
		more = false
		for i := range knowledge {
			if k := &knowledge[i]; p.canLearn(k.ID) && p.practiced(k) {
				w.learn(p, k.ID, proto.LearnedAlone, "")
				more = true
			}
		}
	}
}

func (p *Player) practiced(k *Knowledge) bool {
	for _, t := range k.Practice {
		if p.Life.Did[t.Key] < t.N {
			return false
		}
	}
	return true
}

// learn adds to what a player knows. how is one of the proto.Learned kinds.
func (w *World) learn(p *Player, k KnowID, how uint8, from string) {
	before := p.era()
	p.Life.Known = append(p.Life.Known, k)
	p.HP += EnergyPerKnow
	p.knowDirty = true
	w.send(p, proto.Learned{T: proto.TypeLearned, Know: uint8(k), How: how, From: from})
	if e := p.era(); e > before && p.Name != "" {
		w.broadcastSys(fmt.Sprintf("%s chegou à %s!", p.Name, eraNames[e]))
	}
	w.savePlayer(p)
}

// sendKnow tells a player what they know and have practiced.
func (w *World) sendKnow(p *Player) {
	p.knowDirty = false
	msg := proto.Know{T: proto.TypeKnow, Era: p.era(), Did: p.Life.Did}
	for _, k := range p.Life.Known {
		msg.Known = append(msg.Known, int(k))
	}
	w.send(p, msg)
}

// --- Teaching ---

const (
	teachRange  = 120.0
	EnergyTeach = 8
)

// tryTeach passes knowledge from one player to another beside them.
func (w *World) tryTeach(p, q *Player, id KnowID) {
	k := knowByID[id]
	switch {
	case k == nil || p == q || !p.knows(id) || !near(p.X, p.Y, q.X, q.Y, teachRange):
		return
	case q.knows(id):
		w.sendSysMsg(p, who(q)+" já sabe isso.")
		return
	case k.Book:
		w.sendSysMsg(p, k.Name+" é complexo demais para explicar falando. Só com um livro.")
		return
	}
	if lack := missing(k, q.knows); len(lack) > 0 {
		w.sendSysMsg(p, fmt.Sprintf("%s ainda não consegue entender isso. Falta saber: %s.", who(q), names(lack)))
		return
	}
	w.drain(p, EnergyTeach)
	w.learn(q, id, proto.LearnedFromSomeone, who(p))
	w.sendSysMsg(p, fmt.Sprintf("Você ensinou %s para %s.", k.Name, who(q)))
	w.sendMeet(p, q)
}

func who(p *Player) string {
	if p.Name == "" {
		return "visitante"
	}
	return p.Name
}

// sendMeet opens the window about another player: what p could teach them.
func (w *World) sendMeet(p, q *Player) {
	msg := proto.Meet{T: proto.TypeMeet, ID: q.ID, Name: who(q), Era: q.era()}
	for _, k := range p.Life.Known {
		if !q.knows(k) {
			msg.Teach = append(msg.Teach, proto.TeachOffer{Know: uint8(k), Book: knowByID[k].Book, Ready: q.canLearn(k)})
		}
	}
	w.send(p, msg)
}

// tryGive hands items to a player close by.
func (w *World) tryGive(p, q *Player, item ItemID, count int) {
	n := min(count, p.Inventory[item], q.bagCap()-inventoryTotal(q.Inventory))
	if p == q || n <= 0 || !near(p.X, p.Y, q.X, q.Y, teachRange) {
		return
	}
	p.take(item, n)
	q.Inventory[item] += n
	w.sendInventory(p)
	w.sendInventory(q)
	w.send(q, proto.Gave{T: proto.TypeGave, From: who(p), Item: uint16(item), Count: n})
	w.savePlayer(p)
	w.savePlayer(q)
}

// --- Books ---

const EnergyStudy = 10

var bookCost = []ItemCount{{ItemSheet, 6}, {ItemInk, 1}, {ItemHide, 1}}

// BookCost and EraNames are read-only.
func BookCost() []ItemCount { return bookCost }
func EraNames() []string    { return eraNames[:] }

func bookOf(k KnowID) ItemID { return ItemBooks + ItemID(k) }

// bookAbout returns what a book teaches.
func bookAbout(item ItemID) *Knowledge {
	if item <= ItemBooks {
		return nil
	}
	return knowByID[KnowID(item-ItemBooks)]
}

// tryWrite makes a book about something the player knows.
func (w *World) tryWrite(p *Player, id KnowID) {
	k := knowByID[id]
	switch {
	case k == nil || !p.knows(id):
		return
	case !p.knows(KnowBooks):
		w.sendSysMsg(p, "Você ainda não sabe fazer livros.")
		return
	case !w.nearStation(p, AtDesk):
		w.sendSysMsg(p, "Fique perto "+stationNames[AtDesk]+".")
		return
	case !p.has(bookCost):
		w.sendSysMsg(p, "Falta material para o livro.")
		return
	}
	for _, c := range bookCost {
		p.take(c.Item, c.Count)
	}
	w.drain(p, EnergyStudy)
	w.give(p, bookOf(id), 1)
	w.sendInventory(p)
	w.sendSysMsg(p, "Você escreveu um livro: "+k.Name+".")
}

// tryStudy reads a book. The book stays with the reader.
func (w *World) tryStudy(p *Player, k *Knowledge) {
	switch lack := missing(k, p.knows); {
	case !p.knows(KnowReading):
		w.sendSysMsg(p, "São só riscos no papel para você. Primeiro é preciso aprender a ler.")
	case p.knows(k.ID):
		w.sendSysMsg(p, "Você já sabe o que está neste livro. Pode trocar por outra coisa.")
	case len(lack) > 0:
		w.sendSysMsg(p, "Você lê, mas não entende. Antes precisa saber: "+names(lack)+".")
	default:
		w.drain(p, EnergyStudy)
		w.learn(p, k.ID, proto.LearnedFromBook, "")
	}
}
