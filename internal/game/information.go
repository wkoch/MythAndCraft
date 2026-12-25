package game

import (
	"encoding/json"
	"fmt"
	"math"
	"slices"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// What the age of information brought: solar panels, computers and phones, the
// network between them, the electric car, the shock gun and medicine patches.
// The robots are in robot.go; the rockets and satellites, in rocket.go.

const levelModern = 10

// mayInstall says why something of this age can't be put on a tile, or "".
func (w *World) mayInstall(p *Player, t tilemap.Tile, tx, ty int) string {
	x, y := tileCenter(tx, ty)
	switch t {
	case tilemap.TileSolar, tilemap.TileAntenna, tilemap.TilePad, tilemap.TileRobotBase, tilemap.TileAndroidBase, tilemap.TileHub, tilemap.TileGrower:
	default:
		return ""
	}
	switch {
	case p.Name == "" && t >= tilemap.TileAndroidBase:
		return "Entre com uma conta para ter máquinas que pensam."
	case t == tilemap.TileGrower:
		return ""
	case t == tilemap.TileHub && w.hubsOf(p.Name) >= hubsEach:
		return fmt.Sprintf("Você já tem %d centrais. Elas começariam a discutir.", hubsEach)
	case t == tilemap.TileHub:
		return ""
	case w.realmAt(tx, ty) == RealmMoon && t == tilemap.TileAntenna:
		return "Esta antena não alcança a Terra. Na Lua, o sinal vem do satélite de comunicação."
	case w.under(x, y) && t == tilemap.TileSolar:
		return "Aqui embaixo não há sol."
	case w.under(x, y):
		return "Aqui embaixo não chega sinal nenhum. Isto só funciona lá em cima."
	case w.indoors(x, y) && t != tilemap.TileRobotBase && t != tilemap.TileAndroidBase:
		return "Isto precisa ficar a céu aberto."
	case t == tilemap.TileSolar || t == tilemap.TileAntenna:
		return ""
	case p.Name == "":
		return "Entre com uma conta para ter robôs e foguetes."
	case t == tilemap.TileRobotBase && w.robotsOf(p.Name, false) >= robotsEach:
		return fmt.Sprintf("Você já tem %d robôs. Mais do que isso ninguém consegue cuidar.", robotsEach)
	case t == tilemap.TileAndroidBase && w.robotsOf(p.Name, true) >= androidsEach:
		return fmt.Sprintf("Você já tem %d androides. É uma família e tanto.", androidsEach)
	}
	return ""
}

// install sets up what was just put on a tile.
func (w *World) install(p *Player, t tilemap.Tile, tx, ty int) {
	at := [2]int{tx, ty}
	switch t {
	case tilemap.TileSolar:
		s := &Solar{}
		w.solars[at] = s
		w.save("solar", spotKey(tx, ty), s)
	case tilemap.TileRobotBase, tilemap.TileAndroidBase:
		key := ContainerKey{tx, ty}
		w.containers[key] = newContainer(nil)
		w.recordContainer(key)
		r := &Robot{Owner: p.Name}
		if t == tilemap.TileAndroidBase {
			r.Smart, r.Job = true, JobDecide
			r.Name = androidNames[mobRNG.Intn(len(androidNames))]
			w.androidGreets(p, r)
		}
		r.X, r.Y = tileCenter(tx, ty)
		w.robots[at] = r
		w.save("robot", spotKey(tx, ty), r)
	case tilemap.TileHub:
		key := ContainerKey{tx, ty}
		w.containers[key] = newContainer(nil)
		w.recordContainer(key)
		h := &Hub{Owner: p.Name, Knows: slices.Clone(p.Life.Known)}
		w.hubs[at] = h
		w.save("hub", spotKey(tx, ty), h)
	case tilemap.TileGrower:
		key := ContainerKey{tx, ty}
		w.containers[key] = newContainer(nil)
		w.recordContainer(key)
		g := &Grower{Owner: p.Name}
		w.growers[at] = g
		w.save("grower", spotKey(tx, ty), g)
	case tilemap.TilePad:
		d := &Pad{Owner: p.Name}
		w.pads[at] = d
		w.save("pad", spotKey(tx, ty), d)
	}
}

// --- Solar power ---

const (
	solarReach  = 9 // tiles around a panel
	solarMax    = 14 * HourTicks
	modernReach = 8 // tiles around a modern house
	sunSets     = 18
)

// Solar is a panel with its battery, saved as JSON. Charge is in clock ticks.
type Solar struct{ Charge int }

// sunshine is how many ticks of power a panel gets for each tick of day.
func (w *World) sunshine() float64 {
	switch h := w.hour(); {
	case h < DawnHour || h >= sunSets:
		return 0
	case w.weather == Sunny:
		return 2.4
	case w.weather == Cloudy || w.weather == Fog:
		return 1.3
	}
	return 0.7
}

// tickSolar charges the panels, which give what they have all the time. Runs
// every factoryTicks.
func (w *World) tickSolar() {
	gain := int(w.sunshine()*factoryTicks) - factoryTicks
	for at, s := range w.solars {
		gain := gain
		if w.realmAt(at[0], at[1]) == RealmMoon { // no night and no clouds there
			gain = factoryTicks
		}
		s.Charge = max(0, min(solarMax, s.Charge+gain))
		if w.tickCount%1200 == 0 {
			w.save("solar", spotKey(at[0], at[1]), s)
		}
	}
}

// sunPowered reports whether a tile gets electricity from the sun. The roof of
// a modern house has enough for day and night.
func (w *World) sunPowered(tx, ty int) bool {
	for at, s := range w.solars {
		if s.Charge > 0 && math.Hypot(float64(at[0]-tx), float64(at[1]-ty)) <= solarReach {
			return true
		}
	}
	for at, t := range w.posts { // it has a panel of its own
		if t == tilemap.TileModule && math.Hypot(float64(at[0]-tx), float64(at[1]-ty)) <= moduleReach {
			return true
		}
	}
	for _, h := range w.homes {
		x, y := h.corner()
		if h.Level >= levelModern && !w.tmap.Under(ty) && tx >= x-modernReach && tx < x+h.spec().W+modernReach && ty >= y-modernReach && ty <= h.TY+modernReach {
			return true
		}
	}
	return false
}

func (w *World) lookAtSolar(p *Player, tx, ty int) {
	s := w.solars[[2]int{tx, ty}]
	if s == nil {
		return
	}
	sun := "Está pegando sol."
	switch v := w.sunshine(); {
	case w.realmAt(tx, ty) == RealmMoon:
		sun = "Aqui o sol nunca se põe."
	case v == 0:
		sun = "De noite ele só gasta o que guardou."
	case v < 1:
		sun = "Com este tempo, quase não carrega."
	}
	w.sendSysMsg(p, fmt.Sprintf("Bateria do painel: %d%%. %s Ele alcança nove passos em volta.", (s.Charge*100+solarMax/2)/solarMax, sun))
}

// --- The electric car ---

const (
	chargeMax  = 700.0 // tiles
	chargeGets = 30.0  // for each second near electricity
)

// useCharge spends the battery for d pixels.
func (w *World) useCharge(p *Player, d float64) {
	if p.Life.Charge <= 0 {
		return
	}
	if p.Life.Charge -= d / tilemap.TileSize; p.Life.Charge <= 0 {
		p.Life.Charge = 0
		says := "A bateria acabou! O carro só vai empurrado. Ele recarrega perto de um gerador ou de um painel solar."
		if p.Vehicle == VehicleDrone {
			says = "A bateria acabou! O drone está só planando. Pouse: ele recarrega perto de um gerador ou de um painel solar."
		}
		w.sendSysMsg(p, says)
	}
}

// chargeCars fills the batteries of whoever is near electricity. Runs once a
// second.
func (w *World) chargeCars() {
	for _, p := range w.players {
		if !p.electric() || p.Life.Charge >= chargeMax || !w.powered(p.tile()) {
			continue
		}
		// a car going around at home is topped up all the time: only the end
		// of a long wait is news
		if p.Life.Charge < chargeMax-3*chargeGets {
			p.charging = true
		}
		if p.Life.Charge = min(chargeMax, p.Life.Charge+chargeGets); p.Life.Charge == chargeMax && p.charging {
			p.charging = false
			says := "A bateria do carro elétrico está cheia."
			if p.Inventory[ItemElectricCar] == 0 {
				says = "A bateria do drone está cheia."
			}
			w.sendSysMsg(p, says)
		}
	}
}

// electric reports whether a player has something that runs on the battery.
func (p *Player) electric() bool { return p.Inventory[ItemElectricCar]+p.Inventory[ItemAirTaxi] > 0 }

// charge is what Tick.Charge says.
func (p *Player) charge() int {
	if !p.electric() {
		return 0
	}
	return 1 + int(math.Ceil(p.Life.Charge*100/chargeMax))
}

// --- The shock gun ---

const (
	shockTime  = 3500 * ms
	shockBold  = 900 * ms // what the great ones feel
	shockJumps = 130.0

	shockDamage = 110
)

// shock stops a creature for a while, and jumps to the closest one beside it.
func (w *World) shock(p *Player, m *Mob, now time.Time) {
	stun := func(m *Mob) {
		d := time.Duration(shockTime)
		if mobTypes[m.Type].Bold {
			d = shockBold
		}
		m.Stunned = now.Add(d)
		w.effect("zapped", m.X, m.Y, effectReach, int(d/time.Millisecond))
	}
	stun(m)
	var next *Mob
	best := shockJumps
	for _, o := range w.mobs {
		if d := dist(m.X, m.Y, o.X, o.Y); o != m && d < best && mobTypes[o.Type].Mood == Hunter {
			best, next = d, o
		}
	}
	if next != nil {
		stun(next)
		w.hurtMob(p, next, shockDamage/2, now)
	}
}

// --- Medicine patches ---

const (
	patchTicks = 2 * HourTicks
	patchGives = 6 // each second
)

func (w *World) tickPatches() {
	for _, p := range w.players {
		if p.PatchUntil > w.clock && p.HP > 0 && !p.Away {
			p.HP = min(p.MaxHP(), p.HP+patchGives)
		}
	}
}

// --- The network ---

const (
	antennaReach = 60 // tiles from an antenna at work
	mailboxCap   = 20
	letterMax    = 160
)

var antennaSays = map[bool]string{
	true:  "A antena está no ar. Computadores e celulares a até sessenta passos têm sinal.",
	false: "A antena está sem energia. Ela precisa de um gerador ou de um painel solar por perto.",
}

// Web is what the network keeps. Saved as JSON.
type Web struct {
	Books map[KnowID]string   // who put each one there
	Mail  map[string][]Letter // by the name of who gets it
}

// Letter is a message for someone who may be away.
type Letter struct {
	From, Text string
	Side       tilemap.Side // of who wrote it
	Day        int
	Read       bool
}

func (w *World) saveWeb() { w.save("web", "0,0", w.web) }

func (w *World) restoreWeb(data string) error {
	err := json.Unmarshal([]byte(data), &w.web)
	if w.web.Books == nil {
		w.web.Books = map[KnowID]string{}
	}
	if w.web.Mail == nil {
		w.web.Mail = map[string][]Letter{}
	}
	for k := range w.web.Books {
		if knowByID[k] == nil {
			delete(w.web.Books, k)
		}
	}
	return err
}

// signal reports whether the network reaches a tile.
func (w *World) signal(tx, ty int) bool {
	if w.realmAt(tx, ty) == RealmMoon {
		return w.satellite(proto.PadTalk)
	}
	if w.tmap.Under(ty) {
		return false
	}
	if w.satellite(proto.PadTalk) || w.smartHomeAt(tileCenter(tx, ty)) != nil {
		return true
	}
	for at, t := range w.posts {
		if t == tilemap.TileAntenna && math.Hypot(float64(at[0]-tx), float64(at[1]-ty)) <= antennaReach && w.powered(at[0], at[1]) {
			return true
		}
	}
	return false
}

func (w *World) byComputer(p *Player) bool { return w.nearTile(p, tilemap.TileComputerOn) }

func (p *Player) phone() bool { return p.Inventory[ItemPhone] > 0 }

// online reports whether a player can use the network right now.
func (w *World) online(p *Player) bool {
	return (p.phone() || w.byComputer(p)) && w.signal(p.tile())
}

func (w *World) usePhone(p *Player) {
	if !w.signal(p.tile()) && !w.byComputer(p) {
		w.sendSysMsg(p, "Sem sinal. O celular precisa de uma antena ligada a até sessenta passos, ou de um satélite de comunicação.")
		return
	}
	w.sendNet(p)
}

// netAsk is what people do in the window of a computer.
func (w *World) netAsk(p *Player, kind string, a proto.Ask) {
	if !w.online(p) {
		if w.byComputer(p) { // what is his own still shows
			w.sendNet(p)
		} else {
			w.sendSysMsg(p, "O sinal caiu.")
		}
		return
	}
	k := knowByID[KnowID(a.Know)]
	switch kind {
	case proto.TypeNetPut:
		if k == nil || p.Inventory[bookOf(k.ID)] == 0 || w.web.Books[k.ID] != "" {
			break
		}
		if !p.knows(KnowInternet) {
			w.sendSysMsg(p, "Só quem estudou a internet sabe pôr um livro na rede.")
			break
		}
		p.take(bookOf(k.ID), 1)
		w.web.Books[k.ID] = who(p)
		w.saveWeb()
		w.sendInventory(p)
		w.savePlayer(p)
		w.broadcastSys(fmt.Sprintf("%s pôs um livro na internet: %s. Qualquer pessoa conectada pode estudar.", who(p), k.Name))
	case proto.TypeNetStudy:
		if k == nil || w.web.Books[k.ID] == "" {
			break
		}
		knew := p.knows(k.ID)
		if w.tryStudy(p, k); !knew && p.knows(k.ID) {
			for _, q := range w.players {
				if q != p && q.Name == w.web.Books[k.ID] {
					w.sendSysMsg(q, who(p)+" aprendeu "+k.Name+" com o livro que você pôs na internet.")
				}
			}
		}
	case proto.TypeNetMail:
		w.tryMail(p, a.To, a.Text)
	case proto.TypeNetMap:
		w.downloadMap(p)
	}
	w.sendNet(p)
}

// people lists who can get mail: whoever has a home or a stall, or is here.
func (w *World) people(but string) []string {
	out := []string{}
	add := func(name string) {
		if name != "" && name != but && !slices.Contains(out, name) {
			out = append(out, name)
		}
	}
	for _, h := range w.homes {
		add(h.Owner)
	}
	for _, s := range w.stalls {
		add(s.Owner)
	}
	for _, q := range w.players {
		add(q.Name)
	}
	for _, l := range w.web.Mail[but] {
		add(l.From)
	}
	slices.Sort(out)
	return out
}

// tryMail leaves a message for someone, here or not.
func (w *World) tryMail(p *Player, to, text string) {
	text = sanitizeChat(text)
	if r := []rune(text); len(r) > letterMax {
		text = string(r[:letterMax])
	}
	switch {
	case p.Name == "":
		w.sendSysMsg(p, "Entre com uma conta para mandar recados.")
		return
	case text == "" || !slices.Contains(w.people(p.Name), to):
		return
	}
	box := append(w.web.Mail[to], Letter{From: p.Name, Text: text, Side: p.Life.Side, Day: w.Day()})
	w.web.Mail[to] = box[max(0, len(box)-mailboxCap):]
	w.saveWeb()
	w.sendSysMsg(p, "Recado enviado para "+to+".")
	for _, q := range w.players {
		if q.Name == to {
			w.sendSysMsg(q, "Chegou um recado de "+p.Name+". Leia no computador ou no celular.")
		}
	}
}

// tellMail reminds someone who has just arrived of what they haven't read.
func (w *World) tellMail(p *Player) {
	n := 0
	for _, l := range w.web.Mail[p.Name] {
		if !l.Read {
			n++
		}
	}
	switch {
	case p.Name == "" || n == 0:
	case n == 1:
		w.sendSysMsg(p, "Há um recado para você. Leia num computador ou no celular.")
	default:
		w.sendSysMsg(p, fmt.Sprintf("Há %d recados para você. Leia num computador ou no celular.", n))
	}
}

// sendNet opens the window of a computer or phone.
func (w *World) sendNet(p *Player) {
	msg := proto.Net{T: proto.TypeNet, Online: w.online(p), Phone: !w.byComputer(p), Things: w.thingsOf(p),
		Library: []proto.NetBook{}, Mail: []proto.NetLetter{}, People: []string{}, Clans: []proto.WirePerson{}, Market: []proto.Stall{}, Sky: w.orbits()}
	if msg.Online {
		for i := range knowledge {
			k := &knowledge[i]
			if by := w.web.Books[k.ID]; by != "" {
				msg.Library = append(msg.Library, proto.NetBook{Know: uint8(k.ID), By: by, Known: p.knows(k.ID), Ready: p.knows(KnowReading) && p.canLearn(k.ID)})
			}
		}
		msg.People = w.people(p.Name)
		if msg.Helper = w.assisted(p); msg.Helper {
			msg.Can = fetchables
		}
		msg.Clans = w.wirePeople()
		msg.Market = w.market(p)
		if p.Name != "" {
			fresh := false
			box := w.web.Mail[p.Name]
			for i := len(box) - 1; i >= 0; i-- {
				l := &box[i]
				knows := p.understands(l.Side)
				msg.Mail = append(msg.Mail, proto.NetLetter{From: l.From, Text: inTongue(l.Text, l.Side, knows), Ago: max(0, w.Day()-l.Day), Foreign: knows < fluent})
				fresh, l.Read = fresh || !l.Read, true
			}
			if fresh {
				w.saveWeb()
			}
		}
		if w.satellite(proto.PadSky) {
			at := int(w.weatherUntil - min(w.clock, w.weatherUntil))
			msg.Weather = append(msg.Weather, proto.NetSpell{Kind: uint8(w.weather)})
			for _, s := range w.foresee(forecastSpells) {
				msg.Weather = append(msg.Weather, proto.NetSpell{Kind: uint8(s.Kind), In: (at + HourTicks/2) / HourTicks})
				at += s.Ticks
			}
		}
		msg.Map = w.satellite(proto.PadMap) && !w.sawAll(p)
	}
	w.send(p, msg)
}

// market lists the offers of every stall but the player's own.
func (w *World) market(p *Player) []proto.Stall {
	out := []proto.Stall{}
	for at, s := range w.stalls {
		c := w.containers[ContainerKey{at[0], at[1]}]
		if c == nil || len(s.Offers) == 0 || s.Owner == p.Name {
			continue
		}
		st := proto.Stall{TX: at[0], TY: at[1], Owner: s.Owner}
		for _, o := range s.Offers {
			st.Offers = append(st.Offers, proto.StallOffer{Give: wireItem(o.Give), Want: wireItem(o.Want), Left: c.Inventory[o.Give.Item] / o.Give.Count})
		}
		out = append(out, st)
	}
	slices.SortFunc(out, func(a, b proto.Stall) int { return (a.TY-b.TY)*100000 + a.TX - b.TX })
	return out
}

// thingsOf lists what a player has working for them, for a look from afar.
func (w *World) thingsOf(p *Player) []proto.NetThing {
	out := []proto.NetThing{}
	if p.Name == "" {
		return out
	}
	inside := func(at [2]int) (n int) {
		if c := w.containers[ContainerKey{at[0], at[1]}]; c != nil {
			n = inventoryTotal(c.Inventory)
		}
		return
	}
	kinds := func(at [2]int) (n int) {
		if c := w.containers[ContainerKey{at[0], at[1]}]; c != nil {
			n = kindsIn(c.Inventory)
		}
		return
	}
	for at, f := range w.factories {
		if f.Owner != p.Name {
			continue
		}
		t := proto.NetThing{Kind: proto.ThingFactory, TX: at[0], TY: at[1], Make: f.Make, N: inside(at), Of: BigCap}
		switch w.tmap.GetTile(at[0], at[1]) {
		case tilemap.TileDerrick:
			t.Kind, t.Of, t.On = proto.ThingWell, wellCap, t.N < wellCap
		case tilemap.TileFactoryOn:
			t.On = true
		}
		out = append(out, t)
	}
	for at, r := range w.robots {
		if r.Owner == p.Name {
			out = append(out, proto.NetThing{Kind: proto.ThingRobot, TX: at[0], TY: at[1], Job: r.Job, State: r.state, On: r.state == RobotWorks || r.state == RobotFights || r.state == RobotFollows,
				N: inside(at), Of: BigCap, Name: r.Name, Want: uint16(r.Want), Count: r.Count})
		}
	}
	for at, h := range w.hubs {
		if h.Owner == p.Name {
			t := proto.NetThing{Kind: proto.ThingHub, TX: at[0], TY: at[1], On: w.tmap.GetTile(at[0], at[1]) == tilemap.TileHubOn, Of: len(h.Orders)}
			for _, o := range h.Orders {
				if o.state == OrderDone {
					t.N++
				}
			}
			out = append(out, t)
		}
	}
	for at, g := range w.growers {
		if g.Owner == p.Name {
			t := proto.NetThing{Kind: proto.ThingGrower, TX: at[0], TY: at[1], On: g.Has && w.tmap.GetTile(at[0], at[1]) == tilemap.TileGrowerOn, N: inside(at), Of: ChestCap}
			if g.Has {
				t.Make = uint8(g.Kind) + 1
			}
			out = append(out, t)
		}
	}
	for at, s := range w.stalls {
		if s.Owner == p.Name {
			out = append(out, proto.NetThing{Kind: proto.ThingStall, TX: at[0], TY: at[1], On: len(s.Offers) > 0, N: kinds(at), Of: ChestKinds})
		}
	}
	if h := w.homeOf(p.Name); h != nil {
		f := proto.NetThing{Kind: proto.ThingField, TX: h.TX, TY: h.TY}
		for key, c := range w.crops {
			if !h.zone.contains(key.TX, key.TY) {
				continue
			}
			f.Of++
			switch {
			case c.ripe():
				f.N++
			case !c.Wet && w.inSeason(c.kind(), key.TX, key.TY):
				f.Dry++
			}
		}
		if f.Of > 0 {
			out = append(out, f)
		}
	}
	slices.SortFunc(out, func(a, b proto.NetThing) int {
		if a.Kind != b.Kind {
			return int(a.Kind) - int(b.Kind)
		}
		return (a.TY-b.TY)*100000 + a.TX - b.TX
	})
	return out
}
