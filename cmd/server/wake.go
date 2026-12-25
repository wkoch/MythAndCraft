package main

import (
	"context"
	"log"
	"time"

	"github.com/wkoch/MythAndCraft/internal/game"
	"github.com/wkoch/MythAndCraft/internal/store"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// wake gives the world back everything that was saved, and starts saving what
// happens from now on.
func wake(ctx context.Context, st *store.Store, world *game.World) *game.Persister {
	// Homes, campfires, what the clans know, what will grow back. The mines come
	// first: the tile edits inside them need them.
	things, err := st.LoadThings()
	if err != nil {
		log.Fatalf("store: load things: %v", err)
	}
	restore := func(mines bool) {
		for _, t := range things {
			if (t.Kind == "mine") != mines {
				continue
			}
			if err := world.Restore(t.Kind, t.ID, t.Data); err != nil {
				log.Printf("server: skipping %s %s: %v", t.Kind, t.ID, err)
			}
		}
	}
	restore(true)

	// Apply persisted tile edits before anything that depends on them.
	overrides, err := st.LoadTileOverrides()
	if err != nil {
		log.Fatalf("store: load tile overrides: %v", err)
	}
	for _, o := range overrides {
		world.Map().AddOverride(o.CX, o.CY, o.LX, o.LY, tilemap.Tile(o.Tile))
	}
	if len(overrides) > 0 {
		log.Printf("server: loaded %d tile overrides", len(overrides))
	}

	// Restore chest contents AFTER overrides so the chest tiles exist.
	containers, err := st.LoadContainers()
	if err != nil {
		log.Fatalf("store: load containers: %v", err)
	}
	for _, c := range containers {
		world.AddContainer(c.TX, c.TY, game.UnmarshalInventory(c.Inventory))
	}
	if len(containers) > 0 {
		log.Printf("server: loaded %d containers", len(containers))
	}

	// Restore placed livestock; AddAnimal rebuilds each animal's produce
	// timer from its last-produce time so they keep producing across boots.
	animals, err := st.LoadAnimals()
	if err != nil {
		log.Fatalf("store: load animals: %v", err)
	}
	for _, a := range animals {
		world.AddAnimal(a.ID, game.AnimalType(a.Type), a.X, a.Y, a.Owner, time.Unix(a.LastProduce, 0))
	}
	if len(animals) > 0 {
		log.Printf("server: loaded %d animals", len(animals))
	}

	restore(false)

	// The date and weather continue where they stopped.
	if clock, ok, err := st.GetClock(); err != nil {
		log.Fatalf("store: load clock: %v", err)
	} else if ok {
		world.RestoreClock(clock)
	}

	// Restore planted crops at the stage they had reached.
	crops, err := st.LoadCrops()
	if err != nil {
		log.Fatalf("store: load crops: %v", err)
	}
	for _, c := range crops {
		world.AddCrop(c.TX, c.TY, game.CropKind(c.Kind), time.Duration(c.Grown)*time.Second, c.Wet)
	}
	if len(crops) > 0 {
		log.Printf("server: loaded %d crops", len(crops))
	}

	// From here on what changes is kept. The world opens last of all, knowing
	// everything that is there: the villages may raise buildings right away.
	persister := game.NewPersister(st)
	world.SetPersister(persister)
	go persister.Run(ctx)
	world.Open()
	return persister
}
