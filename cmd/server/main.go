package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/wkoch/MythAndCraft/internal/auth"
	"github.com/wkoch/MythAndCraft/internal/game"
	"github.com/wkoch/MythAndCraft/internal/store"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
	"github.com/wkoch/MythAndCraft/internal/transport"
)

func main() {
	addr := flag.String("addr", ":8080", "HTTP listen address")
	webDir := flag.String("web", "./web", "directory of static web assets")
	tickMS := flag.Int("tick", 50, "world tick interval in milliseconds")
	seed := flag.Int64("seed", 1, "world generation seed (only applied on first run)")
	mapW := flag.Int("map-w", 16, "map width in chunks (only applied on first run)")
	mapH := flag.Int("map-h", 16, "map height in chunks (only applied on first run)")
	dbPath := flag.String("db", "mythandcraft.db", "SQLite database path")
	flag.Parse()

	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()

	st, err := store.Open(*dbPath)
	if err != nil {
		log.Fatalf("store: %v", err)
	}
	defer st.Close()

	// First-run: flags define the world. Subsequent runs: DB wins so
	// seed/map dims never silently drift while overrides accumulate.
	wcfg, ok, err := st.GetWorldConfig()
	if err != nil {
		log.Fatalf("store: load world config: %v", err)
	}
	if !ok {
		wcfg = store.WorldConfig{Seed: *seed, MapCW: *mapW, MapCH: *mapH}
		if err := st.SetWorldConfig(wcfg); err != nil {
			log.Fatalf("store: save world config: %v", err)
		}
		log.Printf("server: initialized new world: seed=%d map=%dx%d db=%s",
			wcfg.Seed, wcfg.MapCW, wcfg.MapCH, *dbPath)
	} else {
		log.Printf("server: loaded world from db: seed=%d map=%dx%d db=%s",
			wcfg.Seed, wcfg.MapCW, wcfg.MapCH, *dbPath)
	}

	world := game.NewWorld(game.Config{
		TickRate: time.Duration(*tickMS) * time.Millisecond,
		Speed:    200,
		Seed:     wcfg.Seed,
		MapCW:    wcfg.MapCW,
		MapCH:    wcfg.MapCH,
	})

	// Saves from before the city existed are moved to the new map once.
	if v, err := st.Layout(); err != nil {
		log.Fatalf("store: load layout: %v", err)
	} else if v < game.LayoutVersion {
		if ok {
			backup := fmt.Sprintf("%s.antes-do-mapa-%d", *dbPath, game.LayoutVersion)
			if err := st.Backup(backup); err != nil {
				log.Fatalf("store: backup: %v", err)
			}
			log.Printf("server: moving the save to the new map; the old one is kept in %s", backup)
		}
		if err := world.UpgradeLayout(st); err != nil {
			log.Fatalf("store: new map: %v", err)
		}
	}

	// Apply persisted tile edits BEFORE any chunk is generated. AddOverride
	// only takes effect on chunks not yet materialized.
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

	// Restore house ownership onto the authored house zones.
	houses, err := st.LoadHouses()
	if err != nil {
		log.Fatalf("store: load houses: %v", err)
	}
	world.ApplyHouseOwners(houses)
	if len(houses) > 0 {
		log.Printf("server: loaded %d house claims", len(houses))
	}

	// Restore farm ownership onto the authored farm zones.
	farms, err := st.LoadFarms()
	if err != nil {
		log.Fatalf("store: load farms: %v", err)
	}
	world.ApplyFarmOwners(farms)
	if len(farms) > 0 {
		log.Printf("server: loaded %d farm purchases", len(farms))
	}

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

	persister := game.NewPersister(st)
	world.SetPersister(persister)

	go world.Run(ctx)
	go persister.Run(ctx)

	sessions := auth.NewSessions()
	wsSrv := transport.NewServer(world, st, sessions)

	mux := http.NewServeMux()
	// Serve static assets with no-cache so returning players always run the
	// latest client (no stale main.js/css after an update). "no-cache" still
	// allows 304 revalidation, so it's cheap — it just forbids using a cached
	// copy without checking with the server first.
	mux.Handle("/", noCache(http.FileServer(http.Dir(*webDir))))
	mux.HandleFunc("/ws", wsSrv.HandleWS)
	mux.HandleFunc("/api/register", wsSrv.HandleRegister)
	mux.HandleFunc("/api/login", wsSrv.HandleLogin)

	srv := &http.Server{
		Addr:              *addr,
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}

	go func() {
		log.Printf("MythAndCraft server listening on %s (web=%s, tick=%dms)",
			*addr, *webDir, *tickMS)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("listen: %v", err)
		}
	}()

	<-ctx.Done()
	log.Println("shutting down...")

	shutCtx, cancelShut := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancelShut()
	if err := srv.Shutdown(shutCtx); err != nil {
		log.Printf("shutdown http: %v", err)
	}
	// Persister sees the same ctx cancel and drains+flushes before returning.
	persister.Wait()
	log.Println("stopped")
}

// noCache wraps a handler so static responses are always revalidated by the
// browser, preventing stale client code (e.g. an old cached main.js) after
// an update. Revalidation still uses 304s, so it stays cheap.
func noCache(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-cache, must-revalidate")
		h.ServeHTTP(w, r)
	})
}
