package game

import (
	"testing"
	"time"
)

// TestM22_NPCs covers town inhabitants + dialogue:
//
//  1. NPCs are authored at boot, each with a name + dialogue lines.
//  2. NPCs sit on distinct tiles (no two share a cell).
//  3. Interacting with an NPC's tile sends a dialogue message in range.
//  4. tryTalkNPC is a no-op (false) on a tile with no NPC.
func TestM22_NPCs(t *testing.T) {
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 16, MapCH: 16,
	})

	npcs := w.NPCs()
	if len(npcs) == 0 {
		t.Fatalf("town should have authored NPCs")
	}
	seen := map[[2]int]bool{}
	for _, n := range npcs {
		if n.Name == "" || len(n.Dialogue) == 0 && n.ID != npcMayor {
			t.Fatalf("NPC %d needs a name + dialogue", n.ID)
		}
		key := [2]int{n.TX, n.TY}
		if seen[key] {
			t.Fatalf("two NPCs share tile %v", key)
		}
		seen[key] = true
	}

	// Join a player and stand them on an NPC's tile.
	respCh := make(chan *Player, 1)
	joinCmd{params: JoinParams{Name: "talker"}, resp: respCh}.apply(w)
	p := <-respCh
	p.Outbound = make(chan []byte, 8)

	target := npcs[0]
	p.X = target.CenterX()
	p.Y = target.CenterY()

	// 3. Talking on the NPC's tile queues a dialogue message.
	if !w.tryTalkNPC(p, target.TX, target.TY) {
		t.Fatalf("tryTalkNPC should find the NPC on its tile")
	}
	select {
	case data := <-p.Outbound:
		if len(data) == 0 {
			t.Fatalf("dialogue message should not be empty")
		}
	default:
		t.Fatalf("talking should have queued a dialogue message")
	}

	// 4. A bare tile (far from any NPC) yields no dialogue.
	emptyTX := target.TX + 50
	emptyTY := target.TY + 50
	if w.tryTalkNPC(p, emptyTX, emptyTY) {
		t.Fatalf("tryTalkNPC should be a no-op on an NPC-free tile")
	}

	// Full interact path: standing on the NPC, interact talks (no panic, in range).
	p.X = target.CenterX()
	p.Y = target.CenterY()
	// Drain any pending message first.
	select {
	case <-p.Outbound:
	default:
	}
	w.tryInteract(p, target.TX, target.TY)
	select {
	case <-p.Outbound:
		// dialogue delivered via interact
	default:
		t.Fatalf("interact on an NPC tile should deliver dialogue")
	}

	t.Logf("M22 probe passed: %d NPCs authored, talk via interact, no-op off-tile", len(npcs))
}
