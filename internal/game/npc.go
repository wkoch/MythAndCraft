package game

import (
	"fmt"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// NPCs (M22). Town inhabitants the player talks to (interact / key E). They
// don't move, fight, or persist — they're authored on every boot.
type NPC struct {
	ID       int
	Name     string
	TX, TY   int      // fixed tile position
	Dialogue []string // lines shown when talked to
}

const (
	npcMayor     = 1
	npcMerchant  = 2
	npcDoctor    = 3
	npcCarpenter = 4
	npcGardener  = 5
)

// CenterX/CenterY return the NPC's pixel-center position for the wire format.
func (n *NPC) CenterX() float64 { return float64(n.TX)*tilemap.TileSize + tilemap.TileSize/2 }
func (n *NPC) CenterY() float64 { return float64(n.TY)*tilemap.TileSize + tilemap.TileSize/2 }

// setupNPCs places the inhabitants in front of where they work.
func (w *World) setupNPCs() {
	add := func(id int, name string, x, y int, lines ...string) {
		w.npcs = append(w.npcs, &NPC{ID: id, Name: name, TX: w.centerX + x, TY: w.centerY + y, Dialogue: lines})
	}
	add(npcMayor, "Prefeita Ovis", -5, -7)
	add(npcMerchant, "Comerciante Greta", 5, -7,
		"No mercado você compra sementes, animais e até veículos.",
		"E eu compro quase tudo: madeira, pedra, trigo, ovos, leite...",
		"Um cavalo deixa as viagens bem mais rápidas.")
	add(npcDoctor, "Doutor Alvin", -10, -7,
		"Quem fica sem energia acorda aqui, e a conta é de $ 40.",
		"Durma numa cama toda noite. No chão se descansa bem pouco.",
		"As feras não entram na cidade nem nas casas.")
	add(npcCarpenter, "Bento, o carpinteiro", 9, -7,
		"Estou sempre precisando de madeira e pedra.",
		"Quando houver encomenda, ela aparece no quadro da praça.")
	add(npcGardener, "Dona Flora", -37, -4,
		"Esta é a horta da cidade. Pagamos a quem ajuda a regar!",
		"Na sua fazenda é igual: planta que não é regada não cresce.",
		"No inverno tudo cresce bem mais devagar.")
}

// mayorLines tells each player the next step of the story.
func (w *World) mayorLines(p *Player) []string {
	house, farm := w.ownedZone(p.Name, ZoneHouse), w.ownedZone(p.Name, ZoneFarm)
	switch {
	case farm != nil:
		return []string{"Como vai a fazenda? A cidade inteira está comendo melhor!",
			"Quando quiser aventura, vá bem agasalhado para a neve. Dizem que há yetis por lá."}
	case p.Money >= FarmPrice:
		return []string{fmt.Sprintf("Você já juntou $ %d! Isso compra uma fazenda.", FarmPrice),
			"Siga pela avenida até as estradas ao norte ou ao sul. Entre numa que esteja à venda e aperte B."}
	case p.Life.Jobs > 0:
		return []string{"Já ouvi falar do seu trabalho. Continue assim!",
			fmt.Sprintf("Uma fazenda custa $ %d. Há serviço novo no quadro todo dia.", FarmPrice)}
	}
	lines := []string{"Boas-vindas a Vila Pedregulho!"}
	if house != nil {
		lines = append(lines, fmt.Sprintf("A casa número %d é sua, com cama e baú. Ela está marcada no mapa (tecla N).", house.ID))
	}
	return append(lines, "Aqui todo mundo começa trabalhando: veja o quadro de empregos na praça.",
		fmt.Sprintf("Junte $ %d e você poderá comprar a sua própria fazenda.", FarmPrice))
}

// NPCs returns the authored inhabitants (read-only) for the transport layer
// to ship in Welcome.
func (w *World) NPCs() []*NPC { return w.npcs }

// tryTalkNPC opens dialogue if an NPC stands on tile (tx, ty). Returns true
// if an NPC was there (so the caller stops further interact handling).
func (w *World) tryTalkNPC(p *Player, tx, ty int) bool {
	for _, n := range w.npcs {
		if n.TX != tx || n.TY != ty {
			continue
		}
		lines := n.Dialogue
		switch n.ID {
		case npcMayor:
			lines = w.mayorLines(p)
			p.Life.Talked = true
		case npcCarpenter:
			if reply := w.tryDeliver(p); reply != "" {
				lines = []string{reply}
			}
		}
		w.sendNPCDialogue(p, n, lines)
		return true
	}
	return false
}
