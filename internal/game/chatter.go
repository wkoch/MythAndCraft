package game

import (
	"strings"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// What people say to each other. Two who are close and not in a hurry stop,
// face each other and talk about the weather, the season, the village, what
// happened lately and what somebody did. Whoever is near hears it, in their
// tongue.

const (
	chatReach  = 62.0  // to begin talking
	chatApart  = 120.0 // and to give up
	earsOpen   = 620.0 // how far players hear it
	lineTicks  = 64    // 3.2 seconds for each line
	chatRests  = 500   // ticks, at least, between two talks of someone
	newsKept   = 8
	greetReach = 95.0
)

// chat is a talk between two people.
type chat struct {
	a, b  *NPC
	lines []string
	at    int
	next  uint64 // tick
}

// holds reports whether someone stops walking because of a talk.
func (c *chat) holds(n *NPC) bool { return n.aim.Do != DoPlay }

// tell adds to what people of a village have to talk about.
func (w *World) tell(s tilemap.Side, text string) {
	c := &w.clans[s]
	c.news = append(c.news, text)
	if len(c.news) > newsKept {
		c.news = c.news[1:]
	}
}

// utter shows a line over someone's head to the players around.
func (w *World) utter(n *NPC, text string) {
	for _, p := range w.players {
		if near(p.X, p.Y, n.X, n.Y, earsOpen) {
			w.send(p, proto.Said{T: proto.TypeSaid, NPC: n.ID, Text: inTongue(text, n.Side, p.understands(n.Side))})
		}
	}
}

func (n *NPC) free() bool {
	return n.Here && !n.Inside && n.chat == nil && n.aim.Do != DoPerform
}

// tickChats goes on with the talks and begins others. Runs twice a second.
func (w *World) tickChats() {
	for _, n := range w.npcs {
		c := n.chat
		if c == nil || c.a != n || w.tickCount < c.next {
			continue
		}
		if c.at >= len(c.lines) || c.a.Inside || c.b.Inside || !near(c.a.X, c.a.Y, c.b.X, c.b.Y, chatApart) {
			c.a.rested, c.b.rested = w.tickCount+chatRests+uint64(mobRNG.Intn(600)), w.tickCount+chatRests+uint64(mobRNG.Intn(600))
			for _, o := range [...]*NPC{c.a, c.b} {
				o.chat = nil
				if o.arrived && o.aim.Face >= 0 {
					o.Face = uint8(o.aim.Face)
				}
			}
			continue
		}
		who, to := c.a, c.b
		if c.at%2 == 1 {
			who, to = to, who
		}
		for _, o := range [...]*NPC{who, to} {
			if o.aim.Do != DoSit && o.aim.Do != DoEat && o.aim.Do != DoBathe {
				x := to
				if o == to {
					x = who
				}
				o.Face = faceTo(x.X-o.X, x.Y-o.Y)
			}
		}
		w.utter(who, c.lines[c.at])
		c.at++
		c.next = w.tickCount + lineTicks
	}
	if w.tickCount%20 != 0 {
		return
	}
	for i, a := range w.npcs {
		if !a.free() || w.tickCount < a.rested || a.walking && a.aim.Do != DoNothing {
			continue
		}
		heard := false
		for _, p := range w.players {
			heard = heard || near(p.X, p.Y, a.X, a.Y, earsOpen)
		}
		if !heard {
			continue
		}
		if w.greets(a) {
			continue
		}
		for _, b := range w.npcs[i+1:] {
			if b.free() && w.tickCount >= b.rested && b.around == a.around && near(a.X, a.Y, b.X, b.Y, chatReach) && !(a.walking && b.walking) && mobRNG.Intn(3) == 0 {
				c := &chat{a: a, b: b, next: w.tickCount}
				if mobRNG.Intn(2) == 0 {
					c.a, c.b = b, a
				}
				c.lines = w.conversation(c.a, c.b)
				a.chat, b.chat = c, c
				break
			}
		}
	}
}

// greets says hello to a player who comes close, once in a while.
func (w *World) greets(n *NPC) bool {
	if n.walking || w.tickCount < n.greeted {
		return false
	}
	for _, p := range w.players {
		if p.Away || p.Sleep != Awake || !near(p.X, p.Y, n.X, n.Y, greetReach) {
			continue
		}
		n.greeted = w.tickCount + 1800 + uint64(mobRNG.Intn(1200))
		n.rested = max(n.rested, w.tickCount+80)
		h := w.hour()
		text := "Boa noite"
		switch {
		case h >= 5 && h < 12:
			text = "Bom dia"
		case h >= 12 && h < 18:
			text = "Boa tarde"
		}
		if n.Role == RoleKid {
			text = [...]string{"Oi", "Ei, brinca com a gente", "Olha o que eu achei"}[mobRNG.Intn(3)]
		}
		if p.Name != "" {
			text += ", " + p.Name
		}
		if n.shop != nil && n.aim.Venue == n.shop.ID {
			text += "! Pode entrar"
		}
		w.utter(n, text+"!")
		return true
	}
	return false
}

// dialogue is a short talk; a nil when is always.
type dialogue struct {
	when  func(w *World, a, b *NPC) bool
	lines []string
}

func inEra(from, to int) func(*World, *NPC, *NPC) bool {
	return func(w *World, a, _ *NPC) bool {
		e := w.clans[a.Side].era
		return a.folk() == 0 && e >= from && (to == 0 || e <= to)
	}
}

func inWeather(k ...Weather) func(*World, *NPC, *NPC) bool {
	return func(w *World, _, _ *NPC) bool {
		for _, x := range k {
			if x == w.weather {
				return true
			}
		}
		return false
	}
}

func inSeason(s Season) func(*World, *NPC, *NPC) bool {
	return func(w *World, _, _ *NPC) bool { return w.SeasonNow() == s }
}

func atHours(from, to int) func(*World, *NPC, *NPC) bool {
	return func(w *World, _, _ *NPC) bool { h := w.hour(); return h >= from && h < to }
}

func inVenue(kind uint8) func(*World, *NPC, *NPC) bool {
	return func(w *World, a, b *NPC) bool {
		v := w.venues[a.aim.Venue]
		return v != nil && v.Kind == kind && a.aim.Venue == b.aim.Venue
	}
}

func between2(x, y Role) func(*World, *NPC, *NPC) bool {
	return func(_ *World, a, b *NPC) bool { return a.Role == x && (b.Role == y || y == roles) }
}

// {a} is who begins, {b} the other one.
var dialogues = []dialogue{
	{nil, []string{"Como vão as coisas, {b}?", "Vão indo. E você?", "Não posso reclamar.", "Pode, mas não adianta."}},
	{nil, []string{"Dormiu bem?", "Sonhei que eu voava.", "E aonde você ia?", "Não deu tempo de ver. Acordei com fome."}},
	{nil, []string{"Você viu a minha faca?", "Está na sua mão, {a}.", "…Eu sabia."}},
	{nil, []string{"Meus joelhos doem.", "Vai mudar o tempo.", "Ou eu estou ficando velho.", "Uma coisa não impede a outra."}},
	{nil, []string{"O que tem para comer hoje?", "O mesmo de ontem.", "Estava bom ontem."}},
	{nil, []string{"Quem é aquela pessoa que passa correndo o dia todo?", "Dizem que está aprendendo tudo.", "Tudo? Coragem!"}},
	{nil, []string{"Conta aquela história de novo.", "A do urso?", "A do urso.", "Ele era deste tamanho. Ontem era menor, eu sei."}},
	{nil, []string{"Você ronca, {b}.", "Eu? Nunca.", "O clã inteiro discorda."}},
	{nil, []string{"Ouvi um barulho esta noite.", "Era o vento.", "O vento não quebra galho.", "…Hoje eu durmo perto do fogo."}},
	{atHours(5, 9), []string{"Já de pé?", "O sol me chamou.", "Pois ele que me chame mais tarde."}},
	{atHours(18, 24), []string{"Olha quantas estrelas.", "Tem uma que não pisca.", "Será que tem alguém lá, olhando para cá?", "Se tiver, que traga comida."}},
	{atHours(19, 24), []string{"Fica perto do fogo, {b}.", "Tem alguma coisa ali no escuro?", "Sempre tem."}},
	{atHours(12, 14), []string{"Você vai comer isso?", "Vou.", "Tudo?", "Tudo, {a}."}},
	{inWeather(Rain), []string{"Choveu.", "Eu reparei, estou pingando.", "A horta agradece.", "A minha roupa, não."}},
	{inWeather(Storm), []string{"Esse foi perto!", "Conta quanto demora entre a luz e o barulho.", "Um… dois…", "Entra, {a}! Entra!"}},
	{inWeather(Snowfall), []string{"Está nevando!", "Pela quinta vez.", "Mas esta neve é nova."}},
	{inWeather(Fog), []string{"Não vejo um palmo.", "{a}? É você?", "Quem mais ia ser?", "Com essa neblina, não custa perguntar."}},
	{inWeather(Sunny), []string{"Que dia bonito.", "Bom para trabalhar.", "Eu ia dizer: bom para pescar."}},
	{inSeason(Spring), []string{"As flores voltaram.", "E os espirros também. Atchim!", "Saúde!"}},
	{inSeason(Summer), []string{"Que calor.", "No inverno você reclama do frio.", "Eu sou uma pessoa constante."}},
	{inSeason(Autumn), []string{"As folhas estão caindo.", "Hora de guardar comida.", "E de contar as cobertas."}},
	{inSeason(Winter), []string{"Que frio, {b}.", "Chega mais perto do fogo.", "Se eu chegar mais, viro assado."}},

	{inEra(EraStone, EraStone), []string{"Lasquei a pedra e saiu um bico.", "Para que serve?", "Ainda não sei. Mas é bonito."}},
	{inEra(EraStone, EraStone), []string{"Vi um mamute ontem.", "E o que você fez?", "Pedi licença e saí de costas."}},
	{inEra(EraStone, EraFields), []string{"E se a gente guardasse as sementes?", "Para comer depois?", "Para enterrar.", "Você anda dormindo pouco, {a}."}},
	{inEra(EraFields, EraMetal), []string{"Plantei, reguei, e não nasceu nada.", "Quando?", "Hoje de manhã.", "Dê um tempo para ela, {a}."}},
	{inEra(EraFields, EraKingdoms), []string{"As galinhas fugiram de novo.", "Você deixou a porteira aberta?", "Elas é que deixaram."}},
	{inEra(EraMetal, EraKingdoms), []string{"Já aprendeu a ler?", "Já. Li o meu nome.", "E o que dizia?", "Que falta um traço."}},
	{inEra(EraKingdoms, EraPrint), []string{"Quanto custa um castelo?", "Muitas moedas.", "Eu tenho três.", "Dá para uma bela porta."}},
	{inEra(EraKingdoms, EraPrint), []string{"Dizem que há um dragão na montanha.", "Dizem que ele dorme em cima de ouro.", "Deve ser ruim para as costas."}},
	{inEra(EraPrint, EraIndustry), []string{"Li um livro inteiro ontem.", "Sobre o quê?", "Não sei, ainda não aprendi todas as letras."}},
	{inEra(EraPrint, EraIndustry), []string{"Dizem que dá para voar num saco de ar quente.", "Então {b} já devia estar no céu.", "Isso foi maldade."}},
	{inEra(EraIndustry, EraMotors), []string{"O trem passou no horário.", "Como você sabe?", "Eu perdi ele. Como todo dia."}},
	{inEra(EraIndustry, EraMotors), []string{"A fábrica não para.", "E você?", "Eu paro. Olha só: parei."}},
	{inEra(EraMotors, EraInfo), []string{"Comprei um carro!", "E anda?", "Desce muito bem."}},
	{inEra(EraMotors, EraInfo), []string{"Ouviu o rádio hoje?", "Disse que ia chover.", "E choveu?", "No programa, sim."}},
	{inEra(EraInfo, 0), []string{"Perdi o sinal.", "Já tentou subir no telhado?", "Foi lá que eu perdi."}},
	{inEra(EraInfo, 0), []string{"Qual é a sua senha?", "Não posso dizer.", "Boa resposta. Era um teste."}},
	{inEra(EraMind, 0), []string{"O androide me deu bom dia.", "E você?", "Dei bom dia. Ele disse que já eram onze e quarenta."}},
	{inEra(EraMind, 0), []string{"A casa apagou a luz sozinha.", "Economia.", "Eu estava lendo."}},
	{inEra(EraSpace, 0), []string{"Você iria morar na Lua?", "Tem padaria lá?", "Ainda não.", "Então espero."}},

	{inVenue(VenueBakery), []string{"Sinta esse cheiro!", "Só mais um pãozinho.", "Você já disse isso três vezes."}},
	{inVenue(VenueBakery), []string{"Este bolo está olhando para mim.", "Então leve.", "Não posso deixar ele sozinho, não é?"}},
	{inVenue(VenueMarket), []string{"Está caro isto?", "Para você, faço um preço.", "Qual?", "O mesmo. Mas com um sorriso."}},
	{inVenue(VenueMarket), []string{"Eu só vim olhar.", "Todo mundo só vem olhar.", "…Embrulha dois."}},
	{inVenue(VenueTavern), []string{"À nossa!", "À nossa, {a}!", "Eu já contei a do urso?", "Hoje não. Conta!"}},
	{inVenue(VenueTavern), []string{"Mais uma e eu canto.", "Então chega, por favor.", "Lá, lá, láaa…"}},
	{inVenue(VenueTavern), []string{"Quem paga hoje?", "Quem perguntou.", "Eu e a minha boca."}},
	{inVenue(VenueBath), []string{"Ahhh…", "Ahhh…", "Vamos morar aqui?"}},
	{inVenue(VenueBath), []string{"A água está quente demais.", "Está perfeita.", "Os meus pés viraram sopa."}},
	{inVenue(VenueStage), []string{"Shhh! Vai começar!", "Você ocupou dois lugares.", "Um é do meu chapéu."}},
	{inVenue(VenueStage), []string{"Quem é o vilão?", "O de bigode.", "Todos têm bigode!"}},
	{inVenue(VenueSchool), []string{"Quanto é dois mais dois?", "Depende. De quê?", "De pãezinhos.", "Então é pouco."}},

	{between2(RoleKid, RoleKid), []string{"Te peguei!", "Não valeu, eu estava parado!", "Vale sim! Agora é você!"}},
	{between2(RoleKid, RoleKid), []string{"Quando eu crescer vou domar um lobo.", "Eu vou domar dois.", "Então eu vou domar três!"}},
	{between2(RoleKid, RoleElder), []string{"Conta uma história?", "Era uma vez um fogo que não apagava…", "Igual ao nosso?", "O nosso, {a}. É dele que eu estou falando."}},
	{between2(RoleKid, roles), []string{"Por que o céu é azul?", "Porque sim.", "Por que porque sim?", "Vai brincar, {a}, vai."}},
	{between2(RoleHunter, roles), []string{"Achei pegadas novas.", "De quê?", "Eram minhas. Mas quase me assustei."}},
	{between2(RoleGatherer, roles), []string{"Este cogumelo se come?", "Todos se comem.", "Todos?", "Alguns, uma vez só."}},
	{between2(RoleSmith, roles), []string{"Quebrou de novo?", "Ela caiu.", "Enxada não cai em cima de pedra sozinha, {b}."}},
	{between2(RoleGuard, roles), []string{"Tudo calmo por aqui.", "Você diz isso todo dia.", "E todo dia é verdade. De nada."}},
	{between2(RoleDoctor, roles), []string{"Mostre a língua.", "Aaah.", "Hum. Coma menos torta, {b}."}},
	{between2(RoleInventor, roles), []string{"Preciso de alguém para um teste.", "Dói?", "Quase nada. Quase sempre."}},
	{between2(RoleAndroid, roles), []string{"{b}, o seu coração bateu cem mil vezes hoje.", "Você contou?", "Gosto do som."}},
	{between2(RoleMiner, roles), []string{"Ouviu? A pedra cantou.", "Pedra não canta.", "Você nunca escutou direito."}},
	{between2(RoleHealer, roles), []string{"Esta árvore se lembra do meu avô.", "E o que ela diz dele?", "Que pisava pesado."}},
	{between2(RoleWeaver, roles), []string{"O fio de hoje está teimoso.", "O fio ou a mão?", "Não provoque quem faz a sua roupa."}},
}

// conversation is what two people talk about now.
func (w *World) conversation(a, b *NPC) []string {
	name := strings.NewReplacer("{a}", a.name(), "{b}", b.name())
	c := &w.clans[a.Side]
	// What is new goes round first.
	if n := len(c.news); n > 0 && a.folk() == 0 && a.Role != RoleKid && mobRNG.Intn(3) == 0 {
		answers := [...]string{"Não me diga!", "Eu já sabia.", "Quem te contou?", "Ora, ora…", "Esta aldeia não para!"}
		return []string{c.news[mobRNG.Intn(n)], answers[mobRNG.Intn(len(answers))]}
	}
	if v := w.dearest(a.Side); v != nil && a.folk() == 0 && a.Role != RoleKid && mobRNG.Intn(5) == 0 {
		return []string{"Você viu os preços d" + v.name(c.era) + "?", "Um roubo!", "Se alguém abrisse " + another(v.name(c.era)) + ", eu mudava na hora."}
	}
	var list, plain []*dialogue
	for i := range dialogues {
		d := &dialogues[i]
		switch {
		case d.when == nil:
			plain = append(plain, d)
		case d.when(w, a, b):
			list = append(list, d)
		}
	}
	if len(list) == 0 || mobRNG.Intn(3) == 0 {
		list = plain
	}
	var out []string
	for _, l := range list[mobRNG.Intn(len(list))].lines {
		out = append(out, name.Replace(l))
	}
	return out
}

// dearest is a building people complain about, or nil.
func (w *World) dearest(s tilemap.Side) *Venue {
	var out *Venue
	for _, v := range w.venuesOf(s, 0) {
		if v.Built && v.Price > dearPrice+10 && (out == nil || v.Price > out.Price) {
			out = v
		}
	}
	return out
}
