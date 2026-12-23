package game

import "github.com/wkoch/MythAndCraft/internal/tilemap"

// NPCs (M22). Fixed town inhabitants the player talks to (interact / key E).
// They don't move, fight, or persist — they're authored deterministically
// from the spawn point every boot, the same way town tile fixtures are.
// Dialogue is a static set of lines today; the struct is the hook for
// future quests (a line could later branch on quest state).

// NPC is a stationary, talkable town inhabitant. Only the world goroutine
// reads/writes these (it never mutates them after setup).
type NPC struct {
	ID       int
	Name     string
	TX, TY   int      // fixed tile position
	Dialogue []string // lines shown when talked to
}

// CenterX/CenterY return the NPC's pixel-center position for the wire format.
func (n *NPC) CenterX() float64 { return float64(n.TX)*tilemap.TileSize + tilemap.TileSize/2 }
func (n *NPC) CenterY() float64 { return float64(n.TY)*tilemap.TileSize + tilemap.TileSize/2 }

// setupNPCs places the town inhabitants near the spawn fixtures. Positions
// sit inside the safe zone but off the market/hospital tiles so a player
// can always reach them. Called from setupTown.
func (w *World) setupNPCs(stx, sty int) {
	w.npcs = []*NPC{
		{
			ID: 1, Name: "Prefeita Ovis", TX: stx, TY: sty - 3,
			Dialogue: []string{
				"Bem-vindo a Vila Pedregulho, viajante!",
				"Reivindique uma casa ao sul e uma fazenda a leste.",
				"Cuidado com a neve ao norte — leve um Casaco de Frio.",
			},
		},
		{
			ID: 2, Name: "Comerciante Greta", TX: stx + 3, TY: sty + 2,
			Dialogue: []string{
				"No mercado você compra sementes, animais e até veículos.",
				"Plante trigo, crie galinhas, venda o que colher.",
				"Um cavalo deixa as viagens bem mais rápidas.",
			},
		},
		{
			ID: 3, Name: "Doutor Alvin", TX: stx - 3, TY: sty + 2,
			Dialogue: []string{
				"Quem fica sem energia acorda aqui, e a conta é de $ 40.",
				"Durma numa cama toda noite. No chão se descansa bem pouco.",
				"Os pântanos a leste escondem vampiros e fantasmas...",
			},
		},
	}
}

// NPCs returns the authored inhabitants (read-only) for the transport layer
// to ship in Welcome.
func (w *World) NPCs() []*NPC { return w.npcs }

// tryTalkNPC opens dialogue if an NPC stands on tile (tx, ty). Returns true
// if an NPC was there (so the caller stops further interact handling).
func (w *World) tryTalkNPC(p *Player, tx, ty int) bool {
	for _, n := range w.npcs {
		if n.TX == tx && n.TY == ty {
			w.sendNPCDialogue(p, n)
			return true
		}
	}
	return false
}
