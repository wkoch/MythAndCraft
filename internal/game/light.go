package game

import (
	"fmt"
	"hash/fnv"
	"math"
	"math/bits"
	"math/rand"
	"slices"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// The enlightened: whoever solved the ruins of the Moon and accepted the light.
// They know everything, go anywhere on the map, talk to all that lives and take
// any shape. Nothing hurts them and they can hurt nobody. What is left for them
// is to help others, and to find out what the universe hides in three worlds
// nobody else can enter.

// Light is saved with a player's Life; nil for everyone else.
type Light struct {
	Day     int
	Form    uint8 `json:",omitempty"`
	Helped  int
	Open    int `json:",omitempty"` // portals known, a bit for each RealmKind
	Secrets int `json:",omitempty"` // a bit for each

	Today  int      `json:",omitempty"`
	Did    []string `json:",omitempty"` // who they helped today
	Called int      `json:",omitempty"` // the last day they changed the weather
}

// shines reports whether a player is enlightened.
func (p *Player) shines() bool { return p.Life.Light != nil }

// enlighten changes a player for good.
func (w *World) enlighten(p *Player) {
	p.Life.Light = &Light{Day: w.Day()}
	w.beWhole(p)
	w.effect("dawn", p.X, p.Y, 3*effectReach, 0)
	w.broadcastSys(who(p) + " aceitou a luz da Lua e se tornou um ser iluminado!")
	w.sendKnow(p)
	w.sendLight(p, true)
	w.savePlayer(p)
}

// beWhole gives someone enlightened all there is to know, also what was added
// to the game after they became so.
func (w *World) beWhole(p *Player) {
	for i := range knowledge {
		if id := knowledge[i].ID; !slices.Contains(p.Life.Known, id) {
			p.Life.Known = append(p.Life.Known, id)
		}
	}
	p.Life.Tongue.Knows = fluent
	p.HP = p.MaxHP()
}

// --- Shapes ---

// Shapes are the kinds of creature, and from formTame on what isn't one.
// Stable on the wire.
const (
	formTame   = 101 // chicken and cow
	formFolk   = 111 // elf, kitsune, dwarf, tengu
	formPeople = 120 // plus twice the age and the side
)

func validForm(n int) bool {
	switch {
	case n == 0 || n == formTame || n == formTame+1 || n >= formFolk && n < formFolk+4:
		return true
	case n >= formPeople+2*EraStone && n < formPeople+2*len(eraNames):
		return true
	}
	return n > 0 && n < formTame && mobTypes[MobType(n)].Type != MobNone
}

func (w *World) takeForm(p *Player, n int) {
	if !p.shines() || !validForm(n) || p.Life.Light.Form == uint8(n) {
		return
	}
	p.Life.Light.Form = uint8(n)
	w.effect("form", p.X, p.Y, effectReach, 0)
	w.sendLight(p, false)
	w.savePlayer(p)
}

func (p *Player) form() uint8 {
	if p.Life.Light == nil {
		return 0
	}
	return p.Life.Light.Form
}

// --- Going anywhere ---

const (
	blinkEvery  = 1500 * ms
	inviteLasts = 60 * time.Second
	inviteReach = 320.0
)

// blink takes someone enlightened to any tile of the map, with the friends who
// said yes.
func (w *World) blink(p *Player, tx, ty int, now time.Time) {
	if !p.shines() || now.Before(p.blinkAt) || !w.tmap.InBounds(tx, ty) {
		return
	}
	k := w.realmAt(tx, ty)
	if k >= RealmAbyss && p.Life.Light.Open&(1<<k) == 0 {
		w.sendSysMsg(p, "Você sente que há um lugar ali, mas ainda não conhece o caminho.")
		return
	}
	if m, level := w.mineAt(tx, ty); m != nil { // beside a ladder, never inside the rock
		tx, ty = m.floors[level-1].up[0], m.floors[level-1].up[1]+1
	}
	if k == RealmMoon && w.ruinAt(tx, ty) == ruinTemple {
		ty = w.realms[k].plan.MinTY + templeAt[1] + ruinSites[ruinTemple-1].H/2 + 2 // the door is the way in
	}
	p.blinkAt = now.Add(blinkEvery)
	with := []*Player{p}
	for _, q := range w.players {
		if q != p && q.with == p.ID && now.Before(q.withUntil) && !q.Away && near(p.X, p.Y, q.X, q.Y, inviteReach) && (k <= RealmMoon || q.shines()) {
			with = append(with, q)
		}
	}
	for i, q := range with { // side by side
		w.effect("blink", q.X, q.Y, effectReach, 0)
		w.arrive(q, tx+seats[i%len(seats)], ty)
		q.with = ""
	}
}

// arrive puts someone on a tile, or the closest one where they fit.
func (w *World) arrive(p *Player, tx, ty int) {
	w.stopFishing(p)
	p.Vehicle, p.Host, p.FlyTo = VehicleNone, "", nil
	p.MineActive, p.MineDamage, p.PlayUntil = false, 0, 0
	p.Sleep = Awake
	p.X, p.Y = tileCenter(tx, ty)
	if tilemap.Hits(w.solidFor(p), p.X, p.Y, p.W, p.H) {
		if x, y, ok := w.spotFor(p, w.solidFor(p), 14); ok {
			p.X, p.Y = x, y
		} else {
			p.X, p.Y = w.freeSpotNear(p.X, p.Y)
		}
	}
	if !p.shines() && w.realmOf(p) == RealmMoon {
		p.Life.Air = max(p.Life.Air, airLow)
		p.Life.Moon = true
	}
	w.effect("blink", p.X, p.Y, effectReach, 1)
	w.sendFloor(p)
	w.savePlayer(p)
}

// invite asks the people around whether they want to come along.
func (w *World) invite(p *Player, now time.Time) bool {
	any := false
	for _, q := range w.players {
		if q == p || q.Away || q.Sleep != Awake || !near(p.X, p.Y, q.X, q.Y, inviteReach) {
			continue
		}
		any = true
		q.asked, q.askedUntil = p.ID, now.Add(inviteLasts)
		w.send(q, proto.Invite{T: proto.TypeInvite, From: p.ID, Name: who(p)})
	}
	return any
}

func (w *World) accept(q *Player, from string, now time.Time) {
	p := w.players[from]
	if p == nil || q.asked != from || now.After(q.askedUntil) {
		return
	}
	q.asked, q.with, q.withUntil = "", from, now.Add(inviteLasts)
	w.sendSysMsg(p, who(q)+" segura a sua mão. Escolha um lugar no mapa.")
	w.sendSysMsg(q, "Fique perto de "+who(p)+". Vocês vão juntos.")
}

// --- Talking to all that lives ---

const (
	soulReach  = 150.0
	helpsEach  = 3 // help this many for each portal
	portalsAll = 3
)

// What a creature may need. Stable on the wire.
const (
	wishNone = 0
	wishHeal = 1
	wishFood = 2
	wishSong = 3 // company
	wishRain = 4 // a plant: water
	wishFeed = 5 // a plant: something for its roots
)

// soulNames and soulSays are how each kind of creature sounds to those who
// understand it.
var soulNames = map[MobType]string{
	MobRabbit: "Coelho", MobFowl: "Galinha-do-mato", MobDeer: "Veado", MobWildHorse: "Cavalo selvagem", MobAurochs: "Auroque", MobMammoth: "Mamute", MobBoar: "Javali",
	MobWolf: "Lobo", MobBear: "Urso", MobJaguar: "Onça", MobSabertooth: "Dentes-de-sabre", MobTiger: "Tigre", MobYeti: "Yeti", MobOgre: "Ogro", MobVampire: "Vampiro",
	MobSkeleton: "Esqueleto", MobGhost: "Fantasma", MobBat: "Morcego", MobGolem: "Golem", MobDragon: "Dragão", MobRyu: "Ryū", MobWatcher: "Vigia",
	MobPup: "Filhote", MobStray: "Gato sem dono", MobRat: "Rato",
}

var soulSays = map[MobType][]string{
	MobRabbit:     {"Você não corre atrás de mim? Que estranho. Que bom.", "Ouço tudo. Tudo mesmo. É cansativo.", "Minha toca tem três saídas. Eu só conto isso para você."},
	MobFowl:       {"Ovo primeiro, claro. Todo mundo sabe.", "O chão está cheio de coisas pequenas e gostosas. Vocês nunca olham.", "De madrugada sou eu que acordo o sol."},
	MobDeer:       {"Eu parei de correr quando vi a sua luz.", "O capim mais doce cresce onde caiu um raio.", "À noite eu durmo de pé. Um olho de cada vez."},
	MobWildHorse:  {"Correr é a única coisa que eu sei rezar.", "Quem me oferece trigo eu levo longe.", "O vento tem um cheiro diferente do outro lado das montanhas."},
	MobAurochs:    {"Eu não tenho medo. Eu tenho chifres.", "Mastigar é pensar devagar.", "Vocês têm pressa. O pasto não tem."},
	MobMammoth:    {"Eu me lembro da sua avó. E da avó dela.", "O gelo já foi muito maior.", "Meus passos fazem o chão contar histórias."},
	MobBoar:       {"Que foi? Eu não estava fazendo nada.", "Embaixo da terra tem cogumelo. Muito cogumelo.", "Meu focinho sabe mais do que os seus livros."},
	MobWolf:       {"Eu uivo para saber quantos somos.", "O fogo morde. Por isso ficamos longe.", "Não odeio as suas pessoas. Só tenho filhotes."},
	MobBear:       {"Acordei cedo demais este ano. Por isso o mau humor.", "Mel. Era só isso que eu ia dizer.", "Quando eu fico em pé, é para ver melhor. Todos gritam."},
	MobJaguar:     {"Você me viu? Ninguém me vê.", "A noite é uma toca bem grande.", "Eu ando sozinha. Mas conversar uma vez faz bem."},
	MobSabertooth: {"Estes dentes? São pesados, isso sim.", "Somos poucos agora. Conte de nós para alguém.", "Rosnar é o meu jeito de dizer olá."},
	MobTiger:      {"Cada listra minha é uma noite sem lua.", "Eu nunca ataco pelas costas. Quase nunca.", "O bambu estala quando mente."},
	MobYeti:       {"Uma visita! Ninguém sobe até aqui sem gritar.", "Faço bolas de neve muito boas. Quer ver?", "Dizem que eu não existo. Dói um pouco."},
	MobOgre:       {"Ogro com fome. Ogro também com saudade.", "Pedra bonita. Ogro guarda pedra bonita.", "Você fala língua de ogro! Ninguém fala."},
	MobVampire:    {"Boa noite. Faz trezentos anos que ninguém me deseja boa noite.", "O sol me faz mal. A sua luz, não. Curioso.", "Eu escrevia poemas. Ainda sei alguns."},
	MobSkeleton:   {"Eu procurava alguma coisa. Esqueci o quê. Sigo procurando.", "Você não teria visto a minha outra mão?", "Dormi demais e perdi a carne. Acontece."},
	MobGhost:      {"Você… consegue me ouvir?", "Eu assusto porque ninguém fica para conversar.", "Esta floresta era a minha casa."},
	MobBat:        {"Fale mais baixo! Eu vejo com as orelhas.", "De cabeça para baixo o mundo faz mais sentido.", "Aqui embaixo é sempre hora de acordar."},
	MobGolem:      {"PEDRA. CONTENTE.", "ALGUÉM. ME. FEZ. NÃO. LEMBRO. QUEM.", "PENSO. DEVAGAR. MAS. PENSO."},
	MobDragon:     {"Pequena luz. Você cheira ao lugar de onde eu vim.", "O ouro não me interessa. Só é quentinho para dormir.", "Já vi três luas. Só esta ficou."},
	MobRyu:        {"Eu sou o rio que resolveu subir.", "Seu povo faz pipas parecidas comigo. Acho gentil.", "Chove quando eu sonho."},
	MobWatcher:    {"IDENTIDADE RECONHECIDA. BEM-VINDO DE VOLTA.", "TURNO DE GUARDA: 41.208 ANOS. NENHUMA FOLGA.", "ELES DISSERAM QUE VOLTAVAM LOGO."},
	MobPup:        {"Oi! Oi! Você tem cheiro de comida! Oi!", "Eu sei correr, latir e gostar de você.", "Você me leva? Eu ocupo pouco lugar."},
	MobStray:      {"Estou só passando. Não que eu esteja com fome.", "Você pode olhar. Tocar é outra conversa.", "Ouvi um rato. Dois. Você deveria se preocupar."},
	MobRat:        {"Só um grãozinho. Ninguém vai notar.", "Tem gato? Diga que não tem gato.", "Minha família é grande. Grande mesmo."},
}

var treeSays = []string{
	"…sim. Eu ouço você. Dê-me um momento. Ou um ano.", "Embaixo da terra estamos todas de mãos dadas.", "Um passarinho nasceu no meu terceiro galho. Contei para todas.",
	"Eu bebi a chuva em que a sua aldeia nasceu.", "O vento de hoje já passou por você ontem.", "Quem planta uma de nós planta a sombra de outra pessoa.",
}

var plantSays = []string{
	"Sol! Sol! Sol!", "Estou crescendo. Olhe. Agora! Viu?", "Minhas raízes fazem cócegas nas da vizinha.", "Quando eu estiver madura, pode me colher. É para isso que vim.",
}

// wishOf is what a creature needs: to be healed, if it is hurt, or what it
// always wanted.
func (w *World) wishOf(m *Mob) int {
	switch {
	case m.Helped:
		return wishNone
	case m.HP < mobTypes[m.Type].MaxHP:
		return wishHeal
	}
	switch m.ID % 3 {
	case 0:
		return wishFood
	case 1:
		return wishSong
	}
	return wishNone
}

// soulEats is what each kind likes.
func soulEats(t MobType) ItemCount {
	switch t {
	case MobRabbit, MobDeer:
		return ItemCount{ItemCarrot, 1}
	case MobFowl, MobWildHorse, MobAurochs, MobMammoth:
		return ItemCount{ItemWheat, 2}
	case MobBear, MobBoar, MobYeti, MobOgre:
		return ItemCount{ItemBerries, 4}
	case MobGolem, MobSkeleton:
		return ItemCount{ItemStone, 3}
	case MobWatcher:
		return ItemCount{ItemBattery, 1}
	case MobGhost, MobVampire:
		return ItemCount{ItemTea, 1}
	}
	return ItemCount{ItemMeat, 2}
}

var wishSays = map[int]string{
	wishHeal: "Dói. Você pode fazer parar?", wishFood: "Faz dias que eu não encontro nada para comer.", wishSong: "Você pode ficar aqui um pouco comigo? Só um pouco.",
	wishRain: "Que sede. A última chuva foi há tanto tempo.", wishFeed: "A terra aqui ficou magra. Minhas raízes não acham mais nada.",
}

// plantWish is what a tree or a crop needs today.
func (w *World) plantWish(tx, ty int, t tilemap.Tile) int {
	if t.IsCrop() {
		if c := w.crops[CropKey{tx, ty}]; c != nil && !c.Wet && !c.ripe() {
			return wishRain
		}
		return wishNone
	}
	h := fnv.New32a()
	fmt.Fprint(h, tx, ",", ty, ",", w.Day())
	switch h.Sum32() % 5 {
	case 0:
		return wishRain
	case 1:
		return wishFeed
	}
	return wishNone
}

// helpedToday reports whether a player already helped someone today.
func (w *World) helpedToday(p *Player, whom string) bool {
	l := p.Life.Light
	if l.Today != w.Day() {
		l.Today, l.Did = w.Day(), nil
	}
	return slices.Contains(l.Did, whom)
}

// helped counts a good deed. Every few, the world shows one of its hidden
// doors.
func (w *World) helped(p *Player, whom string) {
	l := p.Life.Light
	if w.helpedToday(p, whom) {
		return
	}
	l.Did = append(l.Did, whom)
	l.Helped++
	if n := l.Helped / helpsEach; l.Helped%helpsEach == 0 {
		for _, k := range [...]RealmKind{RealmAbyss, RealmHeart, RealmGarden} {
			if l.Open&(1<<k) == 0 && n > 0 {
				w.openPortal(p, k)
				break
			}
		}
	}
	w.sendLight(p, false)
	w.savePlayer(p)
}

var portalSays = map[RealmKind]string{
	RealmAbyss:  "Uma gota de chuva conta a você: no meio do mar há uma pedra que respira. O Abismo está no seu mapa.",
	RealmHeart:  "As pedras contam a você: nas montanhas do Leste há uma porta quente. O Coração da Terra está no seu mapa.",
	RealmGarden: "Uma estrela conta a você: atrás do Grande Templo da Lua há um caminho. O Jardim das Estrelas está no seu mapa.",
}

func (w *World) openPortal(p *Player, k RealmKind) {
	p.Life.Light.Open |= 1 << k
	w.sendSysMsg(p, portalSays[k])
}

// speak opens the conversation with a creature, or with what stands on a tile.
func (w *World) speak(p *Player, mob uint32, tx, ty int) {
	if !p.shines() {
		return
	}
	msg := proto.Soul{T: proto.TypeSoul}
	if m := w.mobs[mob]; m != nil {
		if !near(p.X, p.Y, m.X, m.Y, soulReach) {
			return
		}
		lines := soulSays[m.Type]
		msg.Mob, msg.Kind, msg.Form, msg.Name = m.ID, uint8(m.Type), uint8(m.Type), soulNames[m.Type]
		msg.HP, msg.Max = m.HP, mobTypes[m.Type].MaxHP
		msg.Says = lines[(w.Day()+int(m.ID))%len(lines)]
		m.Calmed = time.Now().Add(20 * time.Second)
		msg.Wish = uint8(w.wishOf(m))
		if msg.Wish == wishFood {
			e := wireItem(soulEats(m.Type))
			msg.Item = &e
		}
		if msg.Wish == wishNone {
			msg.Tip = w.gossip(p, m.X, m.Y)
		}
		msg.Done = m.Helped
	} else {
		x, y := tileCenter(tx, ty)
		t := w.tmap.GetTile(tx, ty)
		for _, a := range w.animals {
			if ax, ay := a.tileOf(); near(p.X, p.Y, a.X, a.Y, soulReach) && abs(ax-tx) <= 1 && abs(ay-ty) <= 1 {
				msg.Form, msg.Name = formTame+uint8(a.Type)-1, tameNames[a.Type]
				msg.Says = tameSays[a.Type][(w.Day()+int(a.ID))%3]
				msg.TX, msg.TY = tx, ty
				msg.Tip = w.gossip(p, a.X, a.Y)
				w.send(p, msg)
				return
			}
		}
		if !near(p.X, p.Y, x, y, soulReach) || t != tilemap.TileTree && t != tilemap.TileStarTree && !t.IsCrop() {
			return
		}
		msg.TX, msg.TY = tx, ty
		list := treeSays
		msg.Name = "Árvore"
		if t.IsCrop() {
			list, msg.Name = plantSays, "Planta"
			if c := w.crops[CropKey{tx, ty}]; c != nil {
				msg.Name = c.kind().Name
			}
		}
		msg.Says = list[(w.Day()+tx*3+ty*7)%len(list)]
		if key := "t" + spotKey(tx, ty); w.helpedToday(p, key) {
			msg.Done = true
		} else {
			msg.Wish = uint8(w.plantWish(tx, ty, t))
		}
		if msg.Wish == wishFeed {
			msg.Item = &proto.ItemCount{Item: uint16(ItemFertilizer), Count: 1}
		}
		if msg.Wish == wishNone {
			msg.Tip = w.gossip(p, x, y)
		}
	}
	msg.Asks = wishSays[int(msg.Wish)]
	w.send(p, msg)
}

var tameNames = map[AnimalType]string{AnimalChicken: "Galinha", AnimalCow: "Vaca"}
var tameSays = map[AnimalType][3]string{
	AnimalChicken: {"Aqui tem milho e não tem raposa. Estou bem, obrigada.", "Botei um ovo. Olhe que ovo!", "Você brilha. É de comer?"},
	AnimalCow:     {"Muuuito prazer.", "O dono daqui me coça atrás da orelha. Conte para ele que eu gosto.", "Já reparou como o capim é verde?"},
}

// help gives a creature or a plant what it asked for.
func (w *World) help(p *Player, mob uint32, tx, ty int) {
	if !p.shines() {
		return
	}
	pay := func(c ItemCount) bool {
		if p.Inventory[c.Item] < c.Count {
			w.sendSysMsg(p, "Você não tem isso com você agora.")
			return false
		}
		p.take(c.Item, c.Count)
		w.sendInventory(p)
		return true
	}
	if m := w.mobs[mob]; m != nil {
		if !near(p.X, p.Y, m.X, m.Y, soulReach+60) || m.Helped {
			return
		}
		switch w.wishOf(m) {
		case wishNone:
			return
		case wishFood:
			if !pay(soulEats(m.Type)) {
				return
			}
		}
		m.HP, m.Helped = mobTypes[m.Type].MaxHP, true
		m.Angry, m.Scared, m.Calmed = time.Time{}, time.Time{}, time.Now().Add(5*time.Minute)
		w.effect("heal", m.X, m.Y, effectReach, 0)
		w.helped(p, fmt.Sprint("m", m.ID))
		w.speak(p, mob, 0, 0)
		return
	}
	x, y := tileCenter(tx, ty)
	t := w.tmap.GetTile(tx, ty)
	key := "t" + spotKey(tx, ty)
	if !near(p.X, p.Y, x, y, soulReach) || t != tilemap.TileTree && !t.IsCrop() || w.helpedToday(p, key) {
		return
	}
	switch w.plantWish(tx, ty, t) {
	case wishNone:
		return
	case wishFeed:
		if !pay(ItemCount{ItemFertilizer, 1}) {
			return
		}
	case wishRain:
		if c := w.crops[CropKey{tx, ty}]; c != nil {
			c.Wet = true
			w.showCrop(CropKey{tx, ty}, c)
		}
	}
	w.effect("heal", x, y, effectReach, 0)
	w.helped(p, key)
	w.speak(p, 0, tx, ty)
}

// healOther mends a person with a touch.
func (w *World) healOther(p, q *Player) {
	if !p.shines() || !near(p.X, p.Y, q.X, q.Y, soulReach) {
		return
	}
	if q.HP >= q.MaxHP() {
		w.sendSysMsg(p, who(q)+" está muito bem.")
		return
	}
	needed := q.HP < q.MaxHP()*3/4
	q.HP = q.MaxHP()
	w.effect("heal", q.X, q.Y, effectReach, 0)
	w.sendSysMsg(q, who(p)+" tocou o seu ombro. Toda a sua energia voltou.")
	w.sendSysMsg(p, "Você curou "+who(q)+".")
	if needed {
		w.helped(p, "p"+who(q))
	}
}

// gossip is something nature knows: about what is around, or about to happen.
func (w *World) gossip(p *Player, x, y float64) string {
	tx, ty := int(x)/tilemap.TileSize, int(y)/tilemap.TileSize
	if k := w.realmAt(tx, ty); k != RealmEarth {
		return "Daqui, a Terra parece uma bolinha azul. Todos os que você conhece moram nela."
	}
	switch (w.hour() + tx + ty) % 4 {
	case 0:
		return w.skyGossip()
	case 1:
		best, says := 2400.0, ""
		for _, m := range w.mobs {
			if d := dist(x, y, m.X, m.Y); d > 260 && d < best && soulNames[m.Type] != "" {
				best = d
				says = fmt.Sprintf("Há alguém %s daqui: %s.", wayTo(int(m.X-x), int(m.Y-y)), lower(soulNames[m.Type]))
				if m.HP < mobTypes[m.Type].MaxHP {
					says += " Parece que está ferido."
				}
			}
		}
		if says != "" {
			return says
		}
	case 2:
		for _, q := range w.players {
			if q != p && !q.Away && q.HP > 0 && q.HP < q.MaxHP()/3 && !w.offMap(q.Y) {
				return fmt.Sprintf("%s está sem forças, %s daqui.", who(q), wayTo(int(q.X-x), int(q.Y-y)))
			}
		}
	}
	return w.oreGossip(tx, ty)
}

func lower(s string) string {
	r := []rune(s)
	if r[0] >= 'A' && r[0] <= 'Z' {
		r[0] += 32
	}
	return string(r)
}

func (w *World) skyGossip() string {
	next := w.foresee(1)[0].Kind
	hours := 0
	if w.weatherUntil > w.clock {
		hours = int((w.weatherUntil - w.clock) / HourTicks)
	}
	if hours < 1 {
		return "O ar está mudando agora mesmo. Vem aí " + weatherSays[next] + "."
	}
	if days := (hours + 12) / 24; hours > 30 {
		return fmt.Sprintf("O vento contou: daqui a uns %d dias vem %s.", max(2, days), weatherSays[next])
	}
	return fmt.Sprintf("O vento contou: daqui a umas %d horas vem %s.", hours, weatherSays[next])
}

// oreGossip is what the roots feel around them.
func (w *World) oreGossip(tx, ty int) string {
	best, says := 1e9, ""
	for y := max(0, ty-40); y <= ty+40; y++ {
		for x := max(0, tx-40); x <= tx+40; x++ {
			if t := w.tmap.GeneratedAt(x, y); lodeNames[t] != "" {
				if d := math.Hypot(float64(x-tx), float64(y-ty)); d < best {
					best, says = d, fmt.Sprintf("As raízes sentem %s na terra, %s daqui, a uns %d passos.", lodeNames[t], wayTo(x-tx, y-ty), int(d)+1)
				}
			}
		}
	}
	if says == "" {
		return "Tudo calmo por aqui. É o melhor tipo de dia."
	}
	return says
}

// forestNews is what elves and kitsune heard from the animals and the trees.
func (w *World) forestNews(n *NPC) string {
	x, y := n.Home[0], n.Home[1]
	switch w.Day() % 3 {
	case 0:
		return "As árvores me contaram. " + w.skyGossip()
	case 1:
		for id, pl := range w.places {
			if pl.Kind == PlaceLair && pl.Side == n.Side && w.clock >= w.lairs[id] {
				return "Os pássaros não voam mais " + wayTo(pl.TX-x, pl.TY-y) + " daqui. O dragão está acordado."
			}
		}
	}
	return "Perguntei a um carvalho por você. " + w.oreGossip(x, y)
}

// --- The hidden worlds ---

const (
	secretsAll = 7
	allSecrets = 1<<secretsAll - 1
)

// Where each secret is: the first two in the Abyss, two in the Heart and three
// in the Garden.
var secretRealm = [secretsAll]RealmKind{RealmAbyss, RealmAbyss, RealmHeart, RealmHeart, RealmGarden, RealmGarden, RealmGarden}

// The secrets, which are also powers. Stable on the wire.
const (
	powerSky    = 0 // bring rain, or the sun
	powerCalm   = 1
	powerFire   = 2
	powerGrow   = 3
	powerHeal   = 4
	powerInvite = 5
	powerDawn   = 6 // always at work: beasts keep away from the light
)

var secretSays = [secretsAll]string{
	"A água é uma só. A do mar, a da nuvem e a que você chora. Agora você pode chamar a chuva, e também o sol.",
	"Toda fúria é um medo que não achou onde dormir. Agora você pode acalmar as feras à sua volta.",
	"O fogo é uma estrela que veio visitar. Agora você pode reacender e encher as fogueiras por perto.",
	"Uma semente já é a floresta, só que com paciência. Agora você pode apressar as plantas à sua volta.",
	"Ninguém se cura só. Agora você pode curar todos à sua volta de uma vez.",
	"Longe é um lugar onde ainda não há ninguém seu. Agora você pode levar amigos quando viajar pelo mapa.",
	"Você procurou o segredo do universo, e ele é este: o universo queria ver a si mesmo, e por isso fez você. Sua luz agora protege quem estiver por perto.",
}

var spiritSays = map[RealmKind][]string{
	RealmAbyss:  {"Eu canto desde antes de haver quem ouvisse. Entre, pequena luz.", "Guardo dois segredos aqui embaixo."},
	RealmHeart:  {"Tum. Tum. Tum. Isso que você ouve sou eu.", "Guardo dois segredos, entre um rio de fogo e outro."},
	RealmGarden: {"Cada flor daqui é uma estrela que ainda vai nascer.", "Guardo três segredos, um em cada canto do jardim."},
}

// makeHidden lays out one of the worlds only the enlightened enter: nine
// clearings joined by paths.
func (w *World) makeHidden(k RealmKind, x0, y0 int) *Realm {
	const side, edge = hiddenTW, 6
	floor, wall, thing := tilemap.TileAbyssFloor, tilemap.TileAbyssWall, tilemap.TileAbyssPlant
	switch k {
	case RealmHeart:
		floor, wall, thing = tilemap.TileHeartFloor, tilemap.TileHeartWall, tilemap.TileMagma
	case RealmGarden:
		floor, wall, thing = tilemap.TileGardenFloor, tilemap.TileVoid, tilemap.TileStarTree
	}
	rng := rand.New(rand.NewSource(w.cfg.Seed*104729 + int64(k)))
	r := &Realm{Kind: k, plan: tilemap.NewPlan(x0, y0, side, side)}
	var open [side][side]bool
	dig := func(cx, cy, rad float64) {
		for y := int(cy - rad); y <= int(cy+rad); y++ {
			for x := int(cx - rad); x <= int(cx+rad); x++ {
				if x >= edge && y >= edge && x < side-edge && y < side-edge && math.Hypot(float64(x)-cx, float64(y)-cy) <= rad {
					open[x][y] = true
				}
			}
		}
	}
	var room [9][2]float64
	for i := range room {
		room[i] = [2]float64{16 + float64(i%3)*32 + rng.Float64()*8 - 4, 16 + float64(i/3)*32 + rng.Float64()*8 - 4}
		for range 5 {
			dig(room[i][0]+rng.Float64()*8-4, room[i][1]+rng.Float64()*8-4, 3.5+rng.Float64()*3)
		}
	}
	path := func(a, b int) {
		bend := rng.Float64()*10 - 5
		for t := 0.0; t <= 1; t += 0.02 {
			s := math.Sin(t*math.Pi) * bend
			dx, dy := room[b][0]-room[a][0], room[b][1]-room[a][1]
			dig(room[a][0]+dx*t-dy/32*s, room[a][1]+dy*t+dx/32*s, 1.6)
		}
	}
	for _, e := range [][2]int{{0, 1}, {1, 2}, {0, 3}, {3, 4}, {4, 5}, {4, 7}, {5, 8}, {6, 7}} {
		path(e[0], e[1])
	}
	for y := range side {
		for x := range side {
			r.plan.SetGround(x0+x, y0+y, floor)
			if !open[x][y] {
				if k == RealmGarden { // you can fall off no edge: there is nothing there
					r.plan.SetGround(x0+x, y0+y, wall)
				} else {
					r.plan.Put(x0+x, y0+y, wall)
				}
			}
		}
	}
	center := func(i int) (int, int) { return x0 + int(room[i][0]), y0 + int(room[i][1]) }
	clear := func(tx, ty, n int) {
		for y := ty - n; y <= ty+n; y++ {
			for x := tx - n; x <= tx+n; x++ {
				r.plan.SetGround(x, y, floor)
			}
		}
	}
	// What grows there never closes a path: only far from the edges of a
	// clearing, and alone.
	for i := range room {
		for range 9 {
			x, y := x0+int(room[i][0]+rng.Float64()*14-7), y0+int(room[i][1]+rng.Float64()*14-7)
			alone := true
			for dy := -1; dy <= 1; dy++ {
				for dx := -1; dx <= 1; dx++ {
					alone = alone && r.plan.At(x+dx, y+dy) == floor
				}
			}
			switch {
			case alone:
				r.plan.Put(x, y, thing)
			case k == RealmGarden && r.plan.At(x, y) == floor:
				r.plan.Put(x, y, tilemap.TileStarFlower)
			}
		}
	}
	x, y := center(4) // in the middle: who lives there, and the way back
	clear(x, y, 2)
	r.plan.Put(x, y-2, tilemap.TileSpirit)
	x, y = center(1)
	clear(x, y, 1)
	r.plan.Put(x, y-1, tilemap.TilePortal)
	r.land = [2]int{x, y}
	for n, i := range w.secretRooms(k) {
		x, y := center(i)
		clear(x, y, 1)
		r.plan.Put(x, y, tilemap.TileSecret)
		w.secretAt[n+firstSecret(k)] = [2]int{x, y}
	}
	return r
}

func firstSecret(k RealmKind) int { return slices.Index(secretRealm[:], k) }

// secretRooms says in which of the nine clearings the secrets of a world are.
func (w *World) secretRooms(k RealmKind) []int {
	if k == RealmGarden {
		return []int{2, 6, 8}
	}
	if k == RealmHeart {
		return []int{6, 2}
	}
	return []int{8, 6}
}

// usePortal goes through, for whoever can.
func (w *World) usePortal(p *Player, tx, ty int) {
	here := w.realmOf(p)
	if here >= RealmAbyss {
		d := w.realms[here].door
		to := RealmEarth
		if here == RealmGarden {
			to = RealmMoon
		}
		w.journey(p, to, d[0], d[1]+1)
		return
	}
	for _, k := range [...]RealmKind{RealmAbyss, RealmHeart, RealmGarden} {
		if w.realms[k].door != [2]int{tx, ty} {
			continue
		}
		if !p.shines() {
			w.sendSysMsg(p, "Uma pedra muito antiga, morna, com um furo no meio. Ela parece dormir. Você sente que ela espera por outra pessoa.")
			return
		}
		l := p.Life.Light
		if l.Open&(1<<k) == 0 {
			l.Open |= 1 << k
			w.sendLight(p, false)
		}
		w.journey(p, k, w.realms[k].land[0], w.realms[k].land[1])
		w.sendSysMsg(p, "Você chegou ao "+realmNames[k]+".")
	}
}

// useSecret learns one of the secrets of the universe.
func (w *World) useSecret(p *Player, tx, ty int) {
	if !p.shines() {
		return
	}
	l := p.Life.Light
	for i, at := range w.secretAt {
		if at != [2]int{tx, ty} {
			continue
		}
		if l.Secrets&(1<<i) != 0 {
			w.sendSysMsg(p, secretSays[i])
			return
		}
		l.Secrets |= 1 << i
		w.effect("solved", p.X, p.Y, effectReach, i)
		w.send(p, proto.Secret{T: proto.TypeSecret, ID: i, Says: secretSays[i], Have: bits.OnesCount(uint(l.Secrets)), Of: secretsAll})
		if l.Secrets == allSecrets {
			w.broadcastSys(who(p) + " descobriu os sete segredos do universo!")
		}
		w.sendLight(p, false)
		w.savePlayer(p)
	}
}

// askSpirit is the voice of a hidden world: it says where to look.
func (w *World) askSpirit(p *Player, tx, ty int) {
	k := w.realmOf(p)
	says := spiritSays[k]
	if len(says) == 0 || !p.shines() {
		return
	}
	text := says[0] + " " + says[1]
	for i, at := range w.secretAt {
		if secretRealm[i] == k && p.Life.Light.Secrets&(1<<i) == 0 {
			text += fmt.Sprintf(" Um deles brilha %s daqui.", wayTo(at[0]-tx, at[1]-ty))
			w.send(p, proto.Soul{T: proto.TypeSoul, Kind: 200 + uint8(k), Name: spiritNames[k], Says: text, TX: tx, TY: ty, Done: true})
			return
		}
	}
	w.send(p, proto.Soul{T: proto.TypeSoul, Kind: 200 + uint8(k), Name: spiritNames[k], Says: says[0] + " Você já sabe tudo o que eu guardava. Volte quando quiser companhia.", TX: tx, TY: ty, Done: true})
}

var spiritNames = map[RealmKind]string{RealmAbyss: "A Baleia Antiga", RealmHeart: "O Coração", RealmGarden: "A Jardineira"}

// --- Powers ---

const (
	lightReach = 460.0
	growReach  = 7 // tiles
	calmLasts  = 3 * time.Minute
)

var powerWaits = [secretsAll]time.Duration{0, 20 * time.Second, 10 * time.Second, 60 * time.Second, 10 * time.Second, 5 * time.Second, 0}

// usePower does what one of the secrets taught. n picks among its ways.
func (w *World) usePower(p *Player, power, n int, now time.Time) {
	if !p.shines() || power < 0 || power >= powerDawn || p.Life.Light.Secrets&(1<<power) == 0 {
		return
	}
	if now.Before(p.powerAt[power]) {
		w.sendSysMsg(p, "Respire. Isso precisa de mais alguns segundos.")
		return
	}
	l := p.Life.Light
	switch power {
	case powerSky:
		if l.Called == w.Day() {
			w.sendSysMsg(p, "Você já falou com o céu hoje. Amanhã ele escuta de novo.")
			return
		}
		l.Called = w.Day()
		k, says := Sunny, " pediu, e as nuvens se abriram."
		if n == 1 {
			k, says = Rain, " pediu, e a chuva veio."
			if w.SeasonNow() == Winter {
				k, says = Snowfall, " pediu, e a neve veio."
			}
		}
		w.broadcastSys(who(p) + says)
		w.setWeather(k, cloudTicks)
	case powerCalm:
		for _, m := range w.mobs {
			if near(m.X, m.Y, p.X, p.Y, lightReach) {
				m.Calmed, m.Angry, m.Scared, m.Spooked = now.Add(calmLasts), time.Time{}, time.Time{}, time.Time{}
			}
		}
		w.sendSysMsg(p, "As feras em volta respiram fundo. Por três minutos nenhuma vai atacar ninguém.")
	case powerFire:
		lit := 0
		tx, ty := p.tile()
		for y := ty - 14; y <= ty+14; y++ {
			for x := tx - 14; x <= tx+14; x++ {
				switch w.tmap.GetTile(x, y) {
				case tilemap.TileCampfireOut:
					w.put(x, y, tilemap.TileCampfire)
					w.lightFire(x, y, fireMax)
				case tilemap.TileCampfire:
					if f := w.fires[[2]int{x, y}]; f != nil {
						f.Fuel = fireMax
					}
				default:
					continue
				}
				lit++
			}
		}
		if lit == 0 {
			w.sendSysMsg(p, "Não há nenhuma fogueira por perto.")
			return
		}
		w.sendSysMsg(p, "As fogueiras em volta queimam alto, sem gastar lenha por um bom tempo.")
	case powerGrow:
		tx, ty := p.tile()
		grew := 0
		for y := ty - growReach; y <= ty+growReach; y++ {
			for x := tx - growReach; x <= tx+growReach; x++ {
				if c := w.crops[CropKey{x, y}]; c != nil && !c.ripe() {
					c.Grown = c.kind().Grow
					w.showCrop(CropKey{x, y}, c)
					grew++
				}
				if g, ok := w.regrow[[2]int{x, y}]; ok {
					g.At = w.clock
					w.regrow[[2]int{x, y}] = g
					grew++
				}
			}
		}
		if grew == 0 {
			w.sendSysMsg(p, "Não há nada querendo crescer por aqui.")
			return
		}
	case powerHeal:
		for _, q := range w.players {
			if q != p && !q.Away && q.HP > 0 && q.HP < q.MaxHP() && near(p.X, p.Y, q.X, q.Y, lightReach) {
				w.healOther(p, q)
				q.HP = q.MaxHP()
			}
		}
		for _, m := range w.mobs {
			if s := mobTypes[m.Type]; m.HP < s.MaxHP && near(m.X, m.Y, p.X, p.Y, lightReach) {
				m.HP = s.MaxHP
				w.effect("heal", m.X, m.Y, effectReach, 0)
				if !m.Helped {
					m.Helped = true
					w.helped(p, fmt.Sprint("m", m.ID))
				}
			}
		}
	case powerInvite:
		if !w.invite(p, now) {
			w.sendSysMsg(p, "Não há ninguém por perto para levar.")
			return
		}
		w.sendSysMsg(p, "Você estendeu a mão. Espere alguém aceitar e escolha um lugar no mapa.")
	}
	p.powerAt[power] = now.Add(powerWaits[power])
	w.effect("power", p.X, p.Y, effectReach, power)
	w.sendLight(p, false)
	w.savePlayer(p)
}

// guarding reports whether a point is in the light of someone who knows the
// last secret.
func (w *World) guarding(x, y float64) bool {
	for _, p := range w.players {
		if l := p.Life.Light; l != nil && l.Secrets&(1<<powerDawn) != 0 && !p.Away && near(p.X, p.Y, x, y, FireRadius) {
			return true
		}
	}
	return false
}

// tickLight keeps them whole. Runs once a second.
func (w *World) tickLight() {
	for _, p := range w.players {
		if p.shines() {
			p.HP, p.Drain, p.Chill = p.MaxHP(), 0, 0
		}
	}
}

// gentle refuses, in the name of someone enlightened, what would hurt others.
func (w *World) gentle(p *Player, says string) bool {
	if !p.shines() {
		return false
	}
	if now := time.Now(); now.After(p.toldAt) {
		p.toldAt = now.Add(4 * time.Second)
		w.sendSysMsg(p, says)
	}
	return true
}

// sendLight tells someone enlightened how they are doing.
func (w *World) sendLight(p *Player, dawned bool) {
	l := p.Life.Light
	if l == nil {
		return
	}
	msg := proto.Light{T: proto.TypeLight, New: dawned, Form: l.Form, Helped: l.Helped, Secrets: l.Secrets, Sky: l.Called != w.Day()}
	if bits.OnesCount(uint(l.Open)) < portalsAll {
		msg.Next = helpsEach - l.Helped%helpsEach
	}
	for _, k := range [...]RealmKind{RealmAbyss, RealmHeart, RealmGarden} {
		if l.Open&(1<<k) != 0 {
			d := w.realms[k].door
			msg.Portals = append(msg.Portals, proto.PortalSpot{Realm: uint8(k), Name: realmNames[k], TX: d[0], TY: d[1]})
		}
	}
	w.send(p, msg)
}
