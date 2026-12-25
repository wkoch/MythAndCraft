package main

import (
	"context"
	"errors"
	"flag"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"

	"github.com/wkoch/MythAndCraft/internal/auth"
	"github.com/wkoch/MythAndCraft/internal/game"
	"github.com/wkoch/MythAndCraft/internal/store"
	"github.com/wkoch/MythAndCraft/internal/transport"
)

func main() {
	addr := flag.String("addr", "", "HTTP listen address (default :8080, or the next free port)")
	webDir := flag.String("web", "", "directory of static web assets (default: web, beside the program)")
	tickMS := flag.Int("tick", 50, "world tick interval in milliseconds")
	seed := flag.Int64("seed", 1, "world generation seed (only applied on first run)")
	mapW := flag.Int("map-w", 96, "map width in chunks (only applied on first run)")
	mapH := flag.Int("map-h", 48, "map height in chunks (only applied on first run)")
	dbPath := flag.String("db", "", "SQLite database path (default: eras.db, beside the program)")
	flag.Parse()

	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()

	log.Printf("MythAndCraft Eras v%s", game.Version)
	dir := gameDir()
	if *webDir == "" {
		*webDir = filepath.Join(dir, "web")
	}
	if *dbPath == "" {
		*dbPath = filepath.Join(dir, "eras.db")
	}
	if !hasClient(*webDir) {
		log.Fatalf("Não achei os arquivos do jogo em %q. A pasta web precisa ficar ao lado do programa.", *webDir)
	}
	unlock, err := store.Lock(*dbPath)
	if errors.Is(err, store.ErrInUse) {
		log.Fatalf("O jogo já está aberto com este mundo (%s). Feche o outro antes de abrir de novo.", *dbPath)
	} else if err != nil {
		log.Fatalf("store: lock %s: %v", *dbPath, err)
	}
	defer unlock()
	// Before the world, so that a taken port leaves nothing behind.
	ln, err := listen(*addr)
	if err != nil {
		log.Fatalf("Não consegui abrir a porta: %v. Escolha outra, por exemplo: -addr :9000", err)
	}

	st, err := store.Open(*dbPath)
	if err != nil {
		log.Fatalf("store: %s: %v", *dbPath, err)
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

	persister := wake(ctx, st, world)
	go world.Run(ctx)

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
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}

	go func() {
		log.Printf("Jogo aberto! No navegador, entre em %s (para fechar: Ctrl+C aqui)", address(ln))
		if err := srv.Serve(ln); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("serve: %v", err)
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
