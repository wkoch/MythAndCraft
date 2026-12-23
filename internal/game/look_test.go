package game

import (
	"testing"
	"time"
)

func TestLookValidation(t *testing.T) {
	for _, ok := range []string{"000000000", "15893b75b"} {
		if !ValidLook(ok) {
			t.Errorf("%q should be valid", ok)
		}
	}
	for _, bad := range []string{"", "00000000", "0000000000", "200000000", "060000000", "00000c000", "0000000 0", "<script>x", "00000B000"} {
		if ValidLook(bad) {
			t.Errorf("%q should be rejected", bad)
		}
	}
	bodies := map[byte]int{}
	for _, seed := range []string{"a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l"} {
		l := DefaultLook(seed)
		if !ValidLook(l) || l != DefaultLook(seed) {
			t.Errorf("default look for %q must be valid and stable, got %q", seed, l)
		}
		bodies[l[0]]++
	}
	if len(bodies) != 2 {
		t.Errorf("defaults should give both boys and girls, got %v", bodies)
	}
}

// Everyone nearby must see a player's name, look and work.
func TestLookReachesOthers(t *testing.T) {
	w := NewWorld(Config{TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 16, MapCH: 16})
	a := joinAndGet(t, w, "alice")
	b := joinAndGet(t, w, "bob")
	setLookCmd{id: a.ID, look: "15893b75b"}.apply(w)
	setLookCmd{id: a.ID, look: "zzzzzzzzz"}.apply(w) // ignored
	a.Input = Input{Mine: true, MineX: 3, MineY: 4}
	seen := w.visibleOthers(b)
	if len(seen) != 1 {
		t.Fatalf("bob should see alice, got %d", len(seen))
	}
	o := seen[0]
	if o.Name != "alice" || o.Look != "15893b75b" || !o.Mine || o.MineX != 3 || o.MineY != 4 {
		t.Fatalf("wrong snapshot: %+v", o)
	}
	if got := w.visibleOthers(a)[0].Look; !ValidLook(got) {
		t.Fatalf("a player without a choice needs a default look, got %q", got)
	}
}
