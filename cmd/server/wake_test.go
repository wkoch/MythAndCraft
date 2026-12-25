package main

import (
	"context"
	"encoding/json"
	"path/filepath"
	"testing"

	"github.com/wkoch/MythAndCraft/internal/game"
	"github.com/wkoch/MythAndCraft/internal/store"
)

// A village that already knows a lot raises its buildings when the world opens
// for the first time. They have to be the same ones the next time.
func TestVillagesAreKeptWhenTheServerRestarts(t *testing.T) {
	path := filepath.Join(t.TempDir(), "w.db")
	run := func(change func(*store.Store)) map[string]string {
		st, err := store.Open(path)
		if err != nil {
			t.Fatal(err)
		}
		defer st.Close()
		change(st)
		ctx, stop := context.WithCancel(context.Background())
		p := wake(ctx, st, game.NewWorld(game.Config{Seed: 1, MapCW: 96, MapCH: 48}))
		stop()
		p.Wait()
		things, err := st.LoadThings()
		if err != nil {
			t.Fatal(err)
		}
		out := map[string]string{}
		for _, x := range things {
			if x.Kind == "venue" {
				out[x.ID] = x.Data
			}
		}
		return out
	}
	first := run(func(st *store.Store) {
		var known []game.KnowID
		for _, k := range game.AllKnowledge() {
			if k.Era <= 6 {
				known = append(known, k.ID)
			}
		}
		data, _ := json.Marshal(map[string]any{"Known": known})
		if err := st.SaveThings(map[[2]string]string{{"clan", "0"}: string(data)}); err != nil {
			t.Fatal(err)
		}
	})
	if len(first) < 5 {
		t.Fatalf("a clan of the age of factories has %d buildings", len(first))
	}
	again := run(func(*store.Store) {})
	if len(again) != len(first) {
		t.Fatalf("%d buildings became %d", len(first), len(again))
	}
	for id, was := range first {
		if again[id] != was {
			t.Errorf("building %s changed:\n%s\n%s", id, was, again[id])
		}
	}
}
