package game

import (
	"fmt"
	"hash/fnv"
	"math/rand"
	"slices"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// The notice board beside each clan's bonfire. Every day it has new requests,
// of things the clan needs in its era, and one that is harder. They are the
// same for everybody, and each person may do them all: nobody loses one to
// somebody faster. An accepted request has no deadline.

// Kinds of request. Stable on the wire and in the save.
const (
	RequestBring = 1 // N of Item, handed in at the board
	RequestBeat  = 2 // N of Mob, counted from when it is accepted
	RequestDo    = 3 // N times Key
)

// Request is saved in the Life of who accepted it.
type Request struct {
	ID   int // the day, the side and the place on the board
	Side uint8
	Who  Role
	Kind uint8
	Item ItemID  `json:",omitempty"`
	Mob  MobType `json:",omitempty"`
	Key  string  `json:",omitempty"`
	N    int
	Have int  `json:",omitempty"`
	Hard bool `json:",omitempty"`
	Pay  []ItemCount

	says string
}

const (
	maxRequests   = 3  // accepted at once
	requestBonus  = 10 // every so many, the pay is double
	requestPlaces = 5  // on the board
)

// boardAt is where the board stands, from the bonfire.
var boardAt = [2]int{4, 1}

// errand is what may be asked. Worth is in coins, for all of it.
type errand struct {
	Since, Until int // eras; 0 = to the last one
	Who          Role
	Kind         uint8
	Item         ItemID
	Mob          MobType
	Key          string
	N, Worth     int
	Hard         bool
	Says         string
}

func bring(since, until int, who Role, item ItemID, n, worth int, says string) errand {
	return errand{Since: since, Until: until, Who: who, Kind: RequestBring, Item: item, N: n, Worth: worth, Says: says}
}

func beat(since, until int, who Role, mob MobType, n, worth int, says string) errand {
	return errand{Since: since, Until: until, Who: who, Kind: RequestBeat, Mob: mob, N: n, Worth: worth, Says: says}
}

func hard(since, until int, who Role, mob MobType, n, worth int, says string) errand {
	e := beat(since, until, who, mob, n, worth, says)
	e.Hard = true
	return e
}

func deed(since, until int, who Role, key string, n, worth int, says string) errand {
	return errand{Since: since, Until: until, Who: who, Kind: RequestDo, Key: key, N: n, Worth: worth, Says: says}
}

// MobSabertooth stands for the big cat of the side (see mobFor).
var errands = []errand{
	bring(EraStone, EraMetal, RoleGatherer, ItemBerries, 14, 4, "As crianças acordaram com fome, e as moitas daqui já estão peladas."),
	bring(EraStone, EraMetal, RoleElder, ItemTwig, 16, 4, "A fogueira não pode apagar esta noite."),
	bring(EraStone, EraMetal, RoleGatherer, ItemHerb, 5, 5, "Tem gente tossindo. Preciso de ervas para o chá."),
	bring(EraStone, EraMetal, RoleGatherer, ItemMushroom, 6, 4, "Dos cogumelos que nascem na sombra. Eu sei separar os bons."),
	bring(EraStone, EraFields, RoleHunter, ItemFlint, 6, 5, "As pontas das lanças estão gastas."),
	bring(EraStone, EraKingdoms, RoleHunter, ItemHide, 5, 7, "O frio vem aí e as peles não bastam para todos."),
	bring(EraStone, EraKingdoms, RoleElder, ItemRoast, 4, 6, "Hoje é noite de histórias, e história pede carne assada."),
	bring(EraStone, EraFields, RoleElder, ItemStone, 14, 4, "Quero levantar um muro baixo contra o vento."),
	beat(EraStone, EraFields, RoleHunter, MobRabbit, 3, 4, "Coelho é pequeno, mas ensina a ter paciência."),
	beat(EraStone, EraFields, RoleHunter, MobFowl, 3, 4, "Uma sopa de galinha-do-mato cura quase tudo."),
	beat(EraStone, EraMetal, RoleHunter, MobDeer, 2, 6, "Vi pegadas de veado perto das árvores."),
	beat(EraStone, EraMetal, RoleHunter, MobBoar, 2, 8, "Os javalis reviraram a comida guardada."),
	beat(EraStone, EraKingdoms, RoleElder, MobWolf, 2, 8, "Os lobos uivaram perto demais esta noite."),
	deed(EraStone, EraFields, RoleElder, didFeed, 5, 4, "Ponha lenha numa fogueira. No escuro, fogo aceso é o que nos protege."),
	deed(EraStone, 0, RoleHunter, didPrey, 5, 9, "O clã cresceu e a caça tem que crescer junto. Qualquer animal serve."),
	deed(EraStone, 0, RoleHunter, didBeast, 3, 11, "A mata está inquieta. Quanto menos feras rondando, melhor. Qualquer uma serve."),
	hard(EraStone, EraMetal, RoleHunter, MobMammoth, 1, 24, "Um mamute alimenta o clã por uma lua inteira. Não vá sem um plano."),
	hard(EraStone, EraFields, RoleHunter, MobBear, 1, 20, "Um urso tomou a trilha das frutas. Alguém tem que tirar ele de lá."),
	hard(EraStone, EraMetal, RoleElder, MobSabertooth, 1, 20, "Ele caça de noite e não faz barulho. Eu vi os olhos."),

	bring(EraFields, EraKingdoms, RoleFarmer, ItemWheat, 14, 8, "O pão do clã depende da próxima fornada."),
	bring(EraFields, EraPrint, RoleTrader, ItemBread, 4, 9, "Vou viajar e pão é o que melhor aguenta a estrada."),
	bring(EraFields, EraPrint, RoleElder, ItemEgg, 5, 7, "Ovos para o café de todos. As nossas galinhas estão de greve."),
	bring(EraFields, EraPrint, RoleFarmer, ItemMilk, 3, 8, "Leite para os pequenos."),
	bring(EraFields, EraKingdoms, RoleTrader, ItemPot, 3, 7, "Os meus potes quebraram todos na viagem."),
	bring(EraFields, EraKingdoms, RoleTrader, ItemPlank, 12, 8, "Quero uma mesa em que caiba todo mundo."),
	bring(EraFields, EraKingdoms, RoleTrader, ItemRope, 6, 6, "Corda nunca é demais para quem carrega coisas."),
	bring(EraFields, EraPrint, RoleElder, ItemFriedFish, 4, 9, "Faz tempo que não como um peixe frito."),
	bring(EraFields, EraPrint, RoleFarmer, ItemSoup, 2, 9, "Uma sopa quente para quem passou a noite de guarda."),
	deed(EraFields, 0, RoleFarmer, didHarvest, 15, 10, "Colha da sua horta. Terra que trabalha não vira mato."),
	deed(EraFields, 0, RoleTrader, didFish, 5, 10, "O rio está cheio. Pesque enquanto dá."),
	deed(EraFields, 0, RoleFarmer, didTame, 1, 14, "Ganhe a confiança de um bicho. Eles também podem ser família."),
	hard(EraFields, EraMetal, RoleHunter, MobBear, 2, 32, "São dois agora, e estão ensinando um ao outro."),
	hard(EraFields, EraKingdoms, RoleHunter, MobMammoth, 2, 44, "Uma manada parou perto das plantações."),
	hard(EraFields, EraKingdoms, RoleFarmer, MobJaguar, 2, 30, "As onças descobriram onde dormem os nossos animais."),

	bring(EraMetal, EraKingdoms, RoleSmith, ItemCopperOre, 10, 10, "A fornalha está quente e eu sem minério."),
	bring(EraMetal, EraKingdoms, RoleSmith, ItemTinOre, 6, 10, "Sem estanho não há bronze."),
	bring(EraMetal, EraIndustry, RoleSmith, ItemCoal, 12, 10, "Carvão. Sempre carvão."),
	bring(EraMetal, EraPrint, RoleSmith, ItemIronOre, 8, 12, "Ferro: o povo pede enxada, faca, panela…"),
	bring(EraMetal, EraPrint, RoleSmith, ItemBronzeBar, 3, 12, "Um sino de bronze, para chamar todo mundo de longe."),
	bring(EraMetal, EraPrint, RoleTrader, ItemCloth, 4, 13, "Tecido para as velas do barco novo."),
	beat(EraMetal, EraIndustry, RoleSmith, MobSkeleton, 3, 15, "Na montanha e na pedreira, à noite, os ossos andam."),
	beat(EraMetal, EraIndustry, RoleSmith, MobBat, 4, 12, "Quero entrar na mina sem morcego no cabelo."),
	beat(EraMetal, EraIndustry, RoleHunter, MobJaguar, 2, 14, "Há onças demais na mata, à noite."),
	hard(EraMetal, EraPrint, RoleElder, MobOgre, 1, 40, "Nas matas e nas montanhas, à noite, a terra treme. É um ogro."),
	hard(EraMetal, EraPrint, RoleSmith, MobGolem, 1, 40, "No fundo da mina há uma pedra que levanta e bate."),

	bring(EraKingdoms, EraIndustry, RoleSmith, ItemSteelBar, 3, 32, "O portão da aldeia merece aço."),
	bring(EraKingdoms, EraIndustry, RoleGuard, ItemBlock, 20, 18, "A muralha tem um buraco do tamanho de um boi."),
	bring(EraKingdoms, EraIndustry, RoleCook, ItemCheese, 3, 15, "Queijo curado, para a festa."),
	bring(EraKingdoms, EraIndustry, RoleCook, ItemMeatPie, 2, 20, "Ninguém recusa uma torta de carne."),
	bring(EraKingdoms, EraIndustry, RoleGuard, ItemMedicine, 2, 20, "Remédio para a enfermaria dos guardas."),
	bring(EraKingdoms, EraPrint, RoleScout, ItemFeather, 12, 12, "Penas para as flechas."),
	beat(EraKingdoms, EraMotors, RoleScout, MobGhost, 3, 26, "No pântano, à noite, alguém chama pelo nome da gente. Não responda. Bata."),
	beat(EraKingdoms, EraMotors, RoleGuard, MobVampire, 2, 26, "Mora no pântano e só sai à noite. Leve luz."),
	beat(EraKingdoms, EraMotors, RoleGuard, MobSkeleton, 5, 24, "Cinco esqueletos com arco rondam a montanha."),
	hard(EraKingdoms, EraMotors, RoleGuard, MobOgre, 3, 75, "Três ogros desceram juntos. Isso nunca aconteceu."),
	hard(EraKingdoms, EraMotors, RoleScout, MobYeti, 2, 70, "Na neve, à noite, as pegadas são deste tamanho."),
	hard(EraKingdoms, EraMotors, RoleSmith, MobGolem, 3, 80, "A mina parou. São três, e um é enorme."),

	bring(EraPrint, EraMotors, RoleScribe, ItemInk, 5, 18, "Gastei a última gota no título."),
	bring(EraPrint, EraMotors, RoleScribe, ItemGlass, 8, 24, "Quero janelas na biblioteca."),
	bring(EraPrint, EraMotors, RoleGuard, ItemPowder, 6, 28, "Pólvora para abrir a estrada da montanha."),
	bring(EraPrint, EraMotors, RoleCook, ItemPasta, 3, 28, "Visita importante para o jantar."),
	bring(EraPrint, EraMotors, RoleCook, ItemCake, 2, 28, "Aniversário! Não conte a ninguém."),
	bring(EraPrint, EraMotors, RoleScout, ItemFirework, 3, 28, "Para a noite de festa. O céu é o papel mais bonito que há."),

	bring(EraIndustry, EraInfo, RoleForeman, ItemCanned, 4, 38, "Os operários não têm tempo de cozinhar."),
	bring(EraIndustry, EraInfo, RoleEngineer, ItemRail, 24, 34, "Mais um trecho e a linha chega ao rio."),
	bring(EraIndustry, EraInfo, RoleDoctor, ItemVaccine, 2, 42, "Antes que o inverno traga a febre."),
	bring(EraIndustry, EraInfo, RoleFarmer, ItemFertilizer, 8, 32, "A terra está cansada."),
	bring(EraIndustry, EraInfo, RoleForeman, ItemEngine, 1, 48, "A máquina velha parou de vez."),
	beat(EraIndustry, 0, RoleGuard, MobSkeleton, 8, 50, "A linha do trem passa pela montanha, e os maquinistas estão com medo."),
	beat(EraIndustry, 0, RoleForeman, MobBat, 10, 44, "Eles se enrolam nas correias. Limpe a mina."),
	beat(EraIndustry, 0, RoleScout, MobGhost, 5, 50, "Todos dizem que não acreditam em fantasmas. Ninguém quer ir ver."),
	beat(EraMotors, 0, RoleMechanic, MobBear, 4, 56, "Os ursos aprenderam a abrir porta de carro."),
	beat(EraMotors, 0, RoleHunter, MobWolf, 8, 52, "Uma matilha segue os faróis na estrada."),
	hard(EraIndustry, EraInfo, RoleForeman, MobGolem, 5, 130, "Eles acordaram com o barulho das máquinas."),

	bring(EraMotors, EraMind, RoleMechanic, ItemGasoline, 12, 48, "A oficina está seca."),
	bring(EraMotors, EraMind, RoleMechanic, ItemMotor, 1, 58, "Prometi um carro novo a um cliente."),
	bring(EraMotors, EraMind, RoleDoctor, ItemAntibiotic, 2, 52, "Uma infecção não espera."),
	bring(EraMotors, EraMind, RolePilot, ItemIceCream, 3, 46, "Lá em cima faz calor, acredite."),
	bring(EraMotors, EraMind, RoleForeman, ItemBulb, 4, 50, "Quero a praça acesa à noite."),
	hard(EraMotors, 0, RoleGuard, MobOgre, 6, 150, "Uma aldeia deles, atrás da serra."),
	hard(EraMotors, 0, RoleScout, MobYeti, 5, 150, "O posto da neve pediu socorro pelo rádio."),

	bring(EraInfo, 0, RoleProgrammer, ItemChip, 6, 68, "O servidor pede mais memória. Sempre pede."),
	bring(EraInfo, 0, RoleProgrammer, ItemPizza, 3, 58, "Código bom se escreve com pizza."),
	bring(EraInfo, 0, RoleAstronomer, ItemBattery, 5, 60, "O telescópio apaga no melhor da noite."),
	bring(EraInfo, 0, RoleAstronomer, ItemSolar, 2, 78, "Quero o observatório andando com o sol."),
	beat(EraInfo, 0, RoleProgrammer, MobVampire, 4, 64, "Alguém está saindo do pântano e mexendo nos cabos."),
	bring(EraMind, 0, RoleRobotist, ItemCore, 2, 100, "Tenho um corpo pronto e nenhuma cabeça."),
	bring(EraMind, 0, RoleAndroid, ItemMeal, 3, 80, "Não como, mas gosto de ver as pessoas comendo."),
	bring(EraMind, 0, RoleDoctor, ItemPatch, 2, 78, "Para quem tem medo de agulha."),
	hard(EraMind, 0, RoleRobotist, MobGolem, 8, 230, "Preciso saber como a pedra pensa. Traga paz à mina."),
	bring(EraSpace, 0, RoleAstronaut, ItemMoonRock, 12, 120, "Cada pedra conta uma parte da história do céu."),
	bring(EraSpace, 0, RoleAstronaut, ItemSpaceMeal, 3, 100, "Para a próxima viagem."),
	bring(EraSpace, 0, RoleAstronaut, ItemAirTank, 3, 100, "Ar nunca sobra."),
	hard(EraSpace, 0, RoleAstronaut, MobWatcher, 2, 300, "As máquinas que guardam as ruínas da Lua não deixam ninguém passar."),
}

// goods are what a clan without coins pays with, by era, and what each is
// worth, in tenths of a coin.
var goods = [...][]ItemCount{
	EraStone:  {{ItemRope, 10}, {ItemFlint, 8}, {ItemTorch, 10}, {ItemBandage, 20}, {ItemRoast, 12}, {ItemWheatSeed, 10}},
	EraFields: {{ItemRope, 10}, {ItemBread, 20}, {ItemPlank, 7}, {ItemHide, 12}, {ItemTea, 24}, {ItemPotatoSeed, 9}, {ItemCarrotSeed, 9}},
	EraMetal:  {{ItemCopperBar, 22}, {ItemCoal, 8}, {ItemCloth, 28}, {ItemBronzeBar, 34}, {ItemTea, 24}, {ItemArrow, 6}},
}

// prizes come with what is harder, one of them, besides the pay.
var prizes = [...][]ItemCount{
	EraStone:    {{ItemBasket, 1}, {ItemBandage, 4}, {ItemFurs, 1}},
	EraFields:   {{ItemPouch, 1}, {ItemCloth, 4}, {ItemCow, 1}},
	EraMetal:    {{ItemIronBar, 5}, {ItemHorse, 1}, {ItemMedicine, 3}},
	EraKingdoms: {{ItemSteelBar, 4}, {ItemElixir, 1}, {ItemAmethyst, 3}},
	EraPrint:    {{ItemElixir, 2}, {ItemMedKit, 1}, {ItemDiamond, 1}},
	EraIndustry: {{ItemEngine, 1}, {ItemMedKit, 2}, {ItemDiamond, 2}},
	EraMotors:   {{ItemMotor, 1}, {ItemAntibiotic, 3}, {ItemDiamond, 2}},
	EraInfo:     {{ItemChip, 6}, {ItemBattery, 6}, {ItemDiamond, 3}},
	EraMind:     {{ItemCore, 2}, {ItemPatch, 3}, {ItemNanobots, 1}},
	EraSpace:    {{ItemMoonCrystal, 2}, {ItemCore, 3}, {ItemAirTank, 6}},
}

// requestsOf lists what a clan asks for today.
func (w *World) requestsOf(s tilemap.Side) []Request {
	c := &w.clans[s]
	day := w.Day()
	h := fnv.New64a()
	fmt.Fprint(h, "board/", s, "/", day)
	r := rand.New(rand.NewSource(int64(h.Sum64())))
	used := map[int]bool{}
	// pick chooses among what fits, the newest more often. The first place is
	// always for something simple: whoever has just been born can do it, however
	// far the world has come.
	pick := func(simple bool, fits func(e *errand) bool) *errand {
		total := 0
		weight := func(i int) int {
			e := &errands[i]
			if used[i] || e.Since > c.era || !fits(e) {
				return 0
			}
			if simple {
				if e.Since == EraStone {
					return 1
				}
				return 0
			}
			if e.Until != 0 && e.Until < c.era {
				return 0
			}
			return max(1, 5-2*(c.era-e.Since))
		}
		for i := range errands {
			total += weight(i)
		}
		if total == 0 {
			return nil
		}
		n := r.Intn(total)
		for i := range errands {
			if n -= weight(i); n < 0 {
				used[i] = true
				return &errands[i]
			}
		}
		return nil
	}
	var out []Request
	for place := range requestPlaces {
		e := pick(place == 0, func(e *errand) bool {
			switch place {
			case 0, 1:
				return e.Kind == RequestBring
			case 2:
				return e.Kind == RequestBeat && !e.Hard
			case 3:
				return e.Kind == RequestDo
			}
			return e.Hard
		})
		if e == nil {
			continue
		}
		q := Request{ID: day*100 + int(s)*10 + place, Side: uint8(s), Who: e.Who, Kind: e.Kind, Item: e.Item, Mob: e.Mob, Key: e.Key, N: e.N, Hard: e.Hard, says: e.Says}
		if roleSpecs[q.Who].Since > c.era {
			q.Who = RoleElder
		}
		if q.Mob != MobNone {
			q.Mob = w.mobFor(q.Mob, c.cx)
		}
		worth := e.Worth * (4 + c.era - e.Since) / 4 // the same thing is worth more to who has more
		if c.knows(KnowCoin) {
			q.Pay = []ItemCount{coins(worth)}
		} else {
			list := goods[min(c.era, EraMetal)]
			kinds := 1 + min(worth/9, 2) // rather than a lot of the same
			for _, i := range r.Perm(len(list)) {
				g := list[i]
				if g.Item != q.Item && len(q.Pay) < kinds { // nobody pays with what they need
					q.Pay = append(q.Pay, ItemCount{g.Item, max(1, (worth*10/kinds+g.Count/2)/g.Count)})
				}
			}
		}
		if e.Hard {
			list := prizes[c.era]
			q.Pay = append(q.Pay, list[r.Intn(len(list))])
		}
		out = append(out, q)
	}
	return out
}

func (q *Request) ready(p *Player) bool {
	if q.Kind == RequestBring {
		return p.Inventory[q.Item] >= q.N
	}
	return q.Have >= q.N
}

// counts moves on the requests that match something just done.
func (w *World) counts(p *Player, kind uint8, key string, mob MobType, n int) {
	for _, q := range p.Life.Requests {
		if q.Kind == kind && q.Key == key && q.Mob == mob && q.Have < q.N {
			q.Have = min(q.N, q.Have+n)
			p.tasksDirty = true
		}
	}
}

// What is asked of the board. Stable on the wire.
const (
	BoardAskOpen   = 1
	BoardAskAccept = 2 // Count is the request
	BoardAskDone   = 3
	BoardAskDrop   = 4
)

func (w *World) askBoard(p *Player, what, side, id int) {
	if side < 0 || side >= int(tilemap.Sides) || p.Sleep != Awake || p.aboard() {
		return
	}
	mine := slices.IndexFunc(p.Life.Requests, func(q *Request) bool { return q.ID == id })
	if what == BoardAskDrop && mine >= 0 { // from anywhere
		p.Life.Requests = slices.Delete(p.Life.Requests, mine, mine+1)
		p.tasksDirty = true
	}
	c := &w.clans[side]
	x, y := tileCenter(c.cx+boardAt[0], c.cy+boardAt[1])
	if !near(p.X, p.Y, x, y, barnOpenReach) {
		return
	}
	switch what {
	case BoardAskAccept:
		i := slices.IndexFunc(w.requestsOf(tilemap.Side(side)), func(q Request) bool { return q.ID == id })
		switch {
		case i < 0 || mine >= 0 || slices.Contains(p.Life.Attended, id):
		case len(p.Life.Requests) >= maxRequests:
			w.sendSysMsg(p, fmt.Sprintf("Você já tem %d pedidos. Termine ou desista de um antes.", maxRequests))
		default:
			q := w.requestsOf(tilemap.Side(side))[i]
			if q.Kind == RequestBeat && p.Life.Light != nil {
				w.sendSysMsg(p, "A luz não fere ninguém. Escolha outro pedido.")
				break
			}
			p.Life.Requests = append(p.Life.Requests, &q)
			p.tasksDirty = true
		}
	case BoardAskDone:
		if mine < 0 || int(p.Life.Requests[mine].Side) != side || !p.Life.Requests[mine].ready(p) {
			break
		}
		w.attend(p, mine)
	}
	w.sendBoard(p, tilemap.Side(side))
}

// attend hands in what was asked and pays for it.
func (w *World) attend(p *Player, i int) {
	q := p.Life.Requests[i]
	p.Life.Requests = slices.Delete(p.Life.Requests, i, i+1)
	if q.Kind == RequestBring {
		p.take(q.Item, q.N)
	}
	// Only those of today can be asked for again.
	p.Life.Attended = append(slices.DeleteFunc(p.Life.Attended, func(id int) bool { return id/100 < w.Day() }), q.ID)
	p.Life.Helped++
	times := 1
	if p.Life.Helped%requestBonus == 0 {
		times = 2
		w.sendSysMsg(p, fmt.Sprintf("Já são %d pedidos atendidos! O clã paga em dobro.", p.Life.Helped))
	}
	pay := q.pay(times)
	for _, c := range pay {
		w.give(p, c.Item, c.Count)
	}
	w.did(p, didTrade, 1)
	w.send(p, proto.Attended{T: proto.TypeAttended, Pay: wirePay(pay), Who: roleSpecs[q.Who].Names[q.Side]})
	p.tasksDirty = true
	w.sendInventory(p)
	w.savePlayer(p)
}

// pay is what a request pays, times so many. The prize of a hard one, which
// comes last, is always one.
func (q *Request) pay(times int) []ItemCount {
	out := slices.Clone(q.Pay)
	for i := range out {
		if !q.Hard || i < len(out)-1 {
			out[i].Count *= times
		}
	}
	return out
}

func wirePay(pay []ItemCount) []proto.ItemCount {
	var out []proto.ItemCount
	for _, c := range pay {
		out = append(out, wireItem(c))
	}
	return out
}

func wireRequest(q *Request) proto.Request {
	return proto.Request{ID: q.ID, Side: q.Side, Who: roleSpecs[q.Who].Names[q.Side], Kind: q.Kind, Item: uint16(q.Item), Mob: uint8(q.Mob), Key: q.Key, N: q.N, Have: q.Have, Hard: q.Hard, Pay: wirePay(q.Pay)}
}

// sendTasks tells a player what they have accepted.
func (w *World) sendTasks(p *Player) {
	p.tasksDirty = false
	msg := proto.Tasks{T: proto.TypeTasks}
	for _, q := range p.Life.Requests {
		msg.List = append(msg.List, wireRequest(q))
	}
	w.send(p, msg)
}

func (w *World) sendBoard(p *Player, s tilemap.Side) {
	w.sendTasks(p)
	msg := proto.Board{T: proto.TypeBoard, Side: uint8(s), Most: maxRequests, Helped: p.Life.Helped, Bonus: requestBonus - p.Life.Helped%requestBonus}
	today := w.requestsOf(s)
	knows := p.understands(s)
	for _, q := range p.Life.Requests { // of other days first
		if q.Side == uint8(s) && !slices.ContainsFunc(today, func(t Request) bool { return t.ID == q.ID }) {
			r := wireRequest(q)
			r.State = proto.RequestMine
			msg.List = append(msg.List, r)
		}
	}
	for i := range today {
		q := &today[i]
		state := uint8(proto.RequestOpen)
		if k := slices.IndexFunc(p.Life.Requests, func(m *Request) bool { return m.ID == q.ID }); k >= 0 {
			says := q.says
			q, state = p.Life.Requests[k], proto.RequestMine
			q.says = says
		} else if slices.Contains(p.Life.Attended, q.ID) {
			state = proto.RequestDone
		}
		r := wireRequest(q)
		r.State, r.Says = state, inTongue(q.says, s, knows)
		msg.List = append(msg.List, r)
	}
	w.send(p, msg)
}
