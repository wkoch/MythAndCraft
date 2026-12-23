package game

import (
	"strings"
	"testing"
	"time"
)

// TestM25_ChatAndDayNight covers chat broadcast + the day/night cycle:
//
//  1. TimeOfDay advances with the tick counter and wraps over a day.
//  2. Night raises the spawn chance vs. noon (mobs bolder after dark).
//  3. A chat line is sanitized (control chars stripped, length clamped)
//     and broadcast to every connected player.
//  4. Empty/whitespace chat is dropped; guests get a fallback name.
func TestM25_ChatAndDayNight(t *testing.T) {
	w := NewWorld(Config{
		TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 16, MapCH: 16,
	})

	// 1. TimeOfDay: 0 at tick 0, ~0.5 at half a day, wraps at a full day.
	w.clock = 0
	if tod := w.TimeOfDay(); tod != 0 {
		t.Fatalf("tick 0 should be midnight (0), got %v", tod)
	}
	w.clock = DayLengthTicks / 2
	if tod := w.TimeOfDay(); tod < 0.49 || tod > 0.51 {
		t.Fatalf("half a day should be ~noon (0.5), got %v", tod)
	}
	w.clock = DayLengthTicks // full wrap → back to 0
	if tod := w.TimeOfDay(); tod != 0 {
		t.Fatalf("a full day should wrap to 0, got %v", tod)
	}

	// 2. Night (midnight) spawn chance beats noon.
	w.clock = 0 // midnight
	night := w.spawnChanceNow()
	w.clock = DayLengthTicks / 2 // noon
	day := w.spawnChanceNow()
	if night <= day {
		t.Fatalf("night spawn chance (%v) should exceed day (%v)", night, day)
	}
	if day < MobSpawnChance-1e-9 {
		t.Fatalf("daytime spawn chance should be at least the base, got %v", day)
	}

	// 3. Chat broadcast: two players, one talks, both receive it.
	a := joinAndGet(t, w, "alice")
	b := joinAndGet(t, w, "bob")
	drain(a) // houses given on arrival
	w.tryChat(a, "  olá  mundo  ")
	for _, p := range []*Player{a, b} {
		select {
		case data := <-p.Outbound:
			if !strings.Contains(string(data), "olá") || !strings.Contains(string(data), "alice") {
				t.Fatalf("chat broadcast missing content for %s: %s", p.Name, data)
			}
		default:
			t.Fatalf("player %s should have received the chat broadcast", p.Name)
		}
	}

	// Sanitize: control chars stripped, length clamped.
	clean := sanitizeChat("hi\nthere\t\x07!" + strings.Repeat("x", 500))
	if strings.ContainsAny(clean, "\n\t\x07") {
		t.Fatalf("sanitize should strip control chars, got %q", clean)
	}
	if len([]rune(clean)) > MaxChatLen {
		t.Fatalf("sanitize should clamp length to %d, got %d", MaxChatLen, len([]rune(clean)))
	}

	// 4. Empty chat is a no-op (no broadcast).
	drain(a)
	drain(b)
	w.tryChat(a, "   \n\t  ")
	if hasMsg(a) || hasMsg(b) {
		t.Fatalf("whitespace-only chat should not broadcast")
	}

	// Guest (no name) gets a fallback attribution.
	guest := joinAndGet(t, w, "")
	w.tryChat(guest, "oi")
	select {
	case data := <-guest.Outbound:
		if !strings.Contains(string(data), "convidado-") {
			t.Fatalf("guest chat should use a fallback name, got %s", data)
		}
	default:
		t.Fatalf("guest chat should broadcast")
	}

	t.Logf("M25 probe passed: day/night cycle + spawn boost + chat broadcast/sanitize")
}

func joinAndGet(t *testing.T, w *World, name string) *Player {
	t.Helper()
	respCh := make(chan *Player, 1)
	joinCmd{params: JoinParams{Name: name}, resp: respCh}.apply(w)
	p := <-respCh
	p.Outbound = make(chan []byte, 16)
	return p
}

func drain(p *Player) {
	for {
		select {
		case <-p.Outbound:
		default:
			return
		}
	}
}

func hasMsg(p *Player) bool {
	select {
	case <-p.Outbound:
		return true
	default:
		return false
	}
}
