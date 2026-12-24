package game

import (
	"encoding/json"
	"fmt"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// NPC is a resident of the city. They follow a daily routine (routine.go) and
// become friends with the players who talk to them and bring gifts
// (friend.go). Where they are follows from the clock, so nothing is saved.
type NPC struct {
	ID       int
	Name     string
	Dialogue []string // said when first met

	X, Y   float64 // pixel center
	TX, TY int     // tile they are on
	Face   Facing
	Doing  Doing
	Inside bool // at home: out of sight, but answers the door

	place string     // routine stop they are at or going to
	goal  spot       // where in it
	path  [][2]int   // tiles still to walk
	busy  uint64     // talking until this tick
	sent  npcVisible // last state every client nearby got
	moved bool       // changed since then
	// Went through a door: whoever saw them leave may be far away by now.
	warped bool
}

const (
	npcMayor     = 1
	npcMerchant  = 2
	npcDoctor    = 3
	npcCarpenter = 4
	npcGardener  = 5
	npcFisher    = 6
	npcSmith     = 7
)

// CenterX/CenterY return the NPC's pixel-center position.
func (n *NPC) CenterX() float64 { return n.X }
func (n *NPC) CenterY() float64 { return n.Y }

// standAt puts the NPC on the center of a tile.
func (n *NPC) standAt(tx, ty int) {
	n.TX, n.TY = tx, ty
	n.X, n.Y = tileCenter(tx, ty)
}

func (w *World) npc(id int) *NPC {
	for _, n := range w.npcs {
		if n.ID == id {
			return n
		}
	}
	return nil
}

// setupNPCs brings the residents to where the clock says they should be.
func (w *World) setupNPCs() {
	add := func(id int, name string, lines ...string) {
		w.npcs = append(w.npcs, &NPC{ID: id, Name: name, Dialogue: lines})
	}
	add(npcMayor, "Prefeita Ovis")
	add(npcMerchant, "Comerciante Greta",
		"No mercado você compra sementes, animais e até veículos.",
		"E eu compro quase tudo: madeira, pedra, colheitas, ovos, leite...",
		"Um cavalo deixa as viagens bem mais rápidas.")
	add(npcDoctor, "Doutor Alvin",
		"Quem fica sem energia acorda aqui no hospital, e a conta é de $ 40.",
		"Durma numa cama toda noite. No chão se descansa bem pouco.",
		"As feras não entram na cidade nem nas casas.")
	add(npcCarpenter, "Bento, o carpinteiro",
		"Estou sempre precisando de madeira e pedra.",
		"Quando houver encomenda, ela aparece no quadro da praça.")
	add(npcGardener, "Dona Flora",
		"Eu cuido da horta da cidade. Pagamos a quem ajuda a regar!",
		"Na sua fazenda é igual: planta que não é regada não cresce.",
		"No inverno tudo cresce bem mais devagar.")
	add(npcFisher, "Seu Nico",
		"Chegue perto da água e aperte E. Quando o peixe morder, aperte E de novo, na hora!",
		"Depois segure para subir a barra e solte para descer. O peixe tem que ficar dentro dela.",
		"Cada água tem seus peixes, e alguns só aparecem à noite, na chuva ou em certa estação.",
		"Dizem que existe um dourado por aí. Eu nunca consegui tirar da água.")
	add(npcSmith, "Rosa, a ferreira",
		"Com 3 minérios e 1 carvão eu faço uma barra. Com barras saem ferramentas de primeira.",
		"Cobre quebra ferro, e ferro quebra ouro e diamante. Vá melhorando a picareta!",
		"A cada cinco andares da mina há uma parada: na volta você desce direto até ela.")
	w.placeNPCs()
}

// mayorLines tells each player the next step of the story.
func (w *World) mayorLines(p *Player) []string {
	house, farm := w.ownedZone(p.Name, ZoneHouse), w.ownedZone(p.Name, ZoneFarm)
	switch {
	case farm != nil:
		return []string{"Como vai a fazenda? A cidade inteira está comendo melhor!",
			"Quando quiser aventura, vá bem agasalhado para a neve. Dizem que um homem das neves mora por lá."}
	case p.Money >= FarmPrice:
		return []string{fmt.Sprintf("Você já juntou $ %d! Isso compra uma fazenda.", FarmPrice),
			"Siga pela avenida até as estradas ao norte ou ao sul. Entre numa que esteja à venda e aperte B."}
	case p.Life.Jobs > 0:
		return []string{"Já ouvi falar do seu trabalho. Continue assim!",
			fmt.Sprintf("Uma fazenda custa $ %d. Há serviço novo no quadro todo dia.", FarmPrice)}
	}
	lines := []string{"Boas-vindas a Kirimori!"}
	if house != nil {
		lines = append(lines, fmt.Sprintf("A casa número %d é sua, com cama e baú. Ela está marcada no mapa (tecla N).", house.ID))
	}
	return append(lines, "Aqui todo mundo começa trabalhando: veja o quadro de empregos na praça.",
		fmt.Sprintf("Junte $ %d e você poderá comprar a sua própria fazenda.", FarmPrice))
}

// NPCs returns the residents. Only what never changes (ID, Name) may be read
// outside the world's goroutine.
func (w *World) NPCs() []*NPC { return w.npcs }

// tryTalkNPC talks to whoever stands on tile (tx, ty), or knocks if it is the
// door of someone at home. Returns true if there was anyone, so the caller
// stops further interact handling.
func (w *World) tryTalkNPC(p *Player, tx, ty int) bool {
	for _, n := range w.npcs {
		if !n.Inside && n.TX == tx && n.TY == ty {
			w.talk(p, n)
			return true
		}
	}
	return w.tryKnock(p, tx, ty)
}

// tryKnock calls whoever is at home behind the door at (tx, ty), or behind the
// one that opens to that tile.
func (w *World) tryKnock(p *Player, tx, ty int) bool {
	if w.tmap.InBounds(tx, ty) && w.tmap.GetTile(tx, ty) == tilemap.TileHomeDoor {
		ty++
	}
	var home []*NPC
	for _, n := range w.npcs {
		if n.Inside && n.TX == tx && n.TY == ty {
			home = append(home, n)
		}
	}
	if len(home) == 0 {
		return false
	}
	// Whoever the player has business with comes first, then who hasn't
	// talked to them today.
	for _, n := range home {
		if w.hasBusiness(p, n) {
			w.talk(p, n)
			return true
		}
	}
	if w.asleep() {
		w.sendSysMsg(p, "Ninguém atende. Devem estar dormindo: volte depois das 6h.")
		return true
	}
	for _, n := range home {
		if p.Life.friend(n.ID).Talked != w.Day() {
			w.talk(p, n)
			return true
		}
	}
	w.talk(p, home[mobRNG.Intn(len(home))])
	return true
}

// asleep reports whether residents at home are in bed.
func (w *World) asleep() bool { h := w.hour(); return h >= 22 || h < DawnHour }

// hasBusiness reports whether p needs n for something that shouldn't have to
// wait for the morning.
func (w *World) hasBusiness(p *Player, n *NPC) bool {
	if j := p.Life.Job; j != nil && jobSpecs[j.Kind].To == n.ID && p.Inventory[jobSpecs[j.Kind].Item] >= j.Need {
		return true
	}
	return n.ID == npcMayor && !p.Life.Talked || n.ID == npcFisher && !p.Life.Rod
}

// talk is one conversation: business first, then small talk.
func (w *World) talk(p *Player, n *NPC) {
	n.listen(w, p)
	f := p.Life.friend(n.ID)
	firstToday := f.Talked != w.Day()
	var msg proto.NPCDialogue
	switch {
	case n.ID == npcMayor && (firstToday || !p.Life.Talked):
		msg.Lines = w.mayorLines(p)
	case f.Talks == 0:
		msg.Lines = n.Dialogue
	default:
		msg.Lines = w.smallTalk(n, f)
	}
	switch n.ID {
	case npcMayor:
		p.Life.Talked = true
	case npcFisher:
		if !p.Life.Rod && p.Inventory[ItemRod] == 0 {
			w.grantOrDrop(p, ItemRod, 1, time.Now())
			msg.Item = uint16(ItemRod)
			msg.Lines = append([]string{"Uma pessoa nova no lago! Tome, fique com esta vara velha. Ainda pesca muito bem."}, msg.Lines...)
		}
		p.Life.Rod = true
	}
	if reply, done := w.tryDeliver(p, n.ID); reply != "" {
		msg.Lines = []string{reply}
		if done {
			msg.Up += f.add(pointsJob)
		}
	}
	if firstToday {
		msg.Up += f.add(pointsTalk)
		f.Talked = w.Day()
	}
	f.Talks++
	if line, item := w.milestone(p, n, f); line != "" {
		msg.Lines = []string{line}
		msg.Item = uint16(item)
	}
	w.sendDialogue(p, n, msg)
	w.savePlayer(p)
}

// listen stops the NPC for a while and turns them to the player.
func (n *NPC) listen(w *World, p *Player) {
	n.busy = w.tickCount + talkTicks
	dx, dy := p.X-n.X, p.Y-n.Y
	switch {
	case dx*dx > dy*dy && dx < 0:
		n.Face = FaceLeft
	case dx*dx > dy*dy:
		n.Face = FaceRight
	case dy < 0:
		n.Face = FaceUp
	default:
		n.Face = FaceDown
	}
}

// sendDialogue fills in what every conversation carries and sends it.
func (w *World) sendDialogue(p *Player, n *NPC, msg proto.NPCDialogue) {
	f := p.Life.friend(n.ID)
	msg.T, msg.NPC, msg.Name, msg.Points = proto.TypeNPCDialogue, n.ID, n.Name, f.Points
	msg.CanGift = f.Gave != w.Day()
	w.send(p, msg)
}

type talkCmd struct {
	id  string
	npc int
}

func (c talkCmd) apply(w *World) {
	p, n := w.players[c.id], w.npc(c.npc)
	if p == nil || n == nil || n.Inside || p.Sleep != Awake || p.Fishing != nil || !near(p.X, p.Y, n.X, n.Y, MineRange+tilemap.TileSize/2) {
		return
	}
	w.talk(p, n)
}

// Talk starts a conversation with a resident within reach.
func (w *World) Talk(id string, npc int) { w.commands <- talkCmd{id, npc} }

// npcVisible is what clients see of an NPC.
type npcVisible struct {
	x, y   float64
	face   Facing
	doing  Doing
	inside bool
}

func (n *NPC) wire() proto.NPCState {
	return proto.NPCState{ID: n.ID, X: n.X, Y: n.Y, Face: uint8(n.Face), Doing: uint8(n.Doing), Inside: n.Inside}
}

// npcsFor lists what changed among the residents near a player. Now and then,
// and to begin with, it lists all of them: the map and the guide arrow need
// the far ones too.
func (w *World) npcsFor(p *Player) []proto.NPCState {
	all := !p.metNPCs || w.tickCount%npcRefreshTicks == 0
	var out []proto.NPCState
	for _, n := range w.npcs {
		if all || n.warped || n.moved && near(p.X, p.Y, n.X, n.Y, VisRadius*tilemap.ChunkSize*tilemap.TileSize) {
			out = append(out, n.wire())
		}
	}
	return out
}

// sendFriends tells a player how their friendships stand, when that changes.
func (w *World) sendFriends(p *Player) {
	msg := proto.Friends{T: proto.TypeFriends}
	for _, n := range w.npcs {
		f := p.Life.Friends[n.ID]
		if f == nil {
			f = &Friend{}
		}
		s := proto.Friend{NPC: n.ID, Points: f.Points, Met: f.Talks > 0, Talked: f.Talked == w.Day(), Gave: f.Gave == w.Day(), At: w.whereIs(n)}
		for _, i := range f.Known {
			s.Likes = append(s.Likes, uint16(i))
		}
		msg.List = append(msg.List, s)
	}
	data, err := json.Marshal(msg)
	if err != nil || string(data) == p.friendsSent {
		return
	}
	select {
	case p.Outbound <- data:
		p.friendsSent = string(data)
	default:
	}
}
