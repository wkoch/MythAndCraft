package transport

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"time"

	"github.com/gorilla/websocket"
	"github.com/wkoch/MythAndCraft/internal/auth"
	"github.com/wkoch/MythAndCraft/internal/game"
	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/store"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

const (
	writeWait  = 10 * time.Second
	pongWait   = 60 * time.Second
	pingPeriod = 30 * time.Second
	readLimit  = 1 << 14
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 4096,
	CheckOrigin:     func(r *http.Request) bool { return true },
}

type Server struct {
	World    *game.World
	Store    *store.Store   // optional; nil = no persistence
	Sessions *auth.Sessions // token → account name registry
}

func NewServer(w *game.World, st *store.Store, sess *auth.Sessions) *Server {
	return &Server{World: w, Store: st, Sessions: sess}
}

func (s *Server) HandleWS(w http.ResponseWriter, r *http.Request) {
	// Resolve identity from the session token. No/invalid token = an
	// anonymous, ephemeral session (no save). A valid token binds the
	// connection to its account name, loaded from the DB below.
	var name string
	if s.Sessions != nil {
		name, _ = s.Sessions.Resolve(r.URL.Query().Get("token"))
	}
	// Resolve persistent identity (if any) BEFORE upgrading so DB errors
	// surface as HTTP errors, not silent WS failures.
	params := s.resolveJoinParams(name)

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("ws: upgrade failed: %v", err)
		return
	}
	defer conn.Close()

	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()

	player := s.World.Join(params)
	savedLook := params.Look
	defer s.World.Leave(player.ID)
	log.Printf("ws: %s -> %s (name=%q)", conn.RemoteAddr(), player.ID, player.Name)

	welcome := s.buildWelcome(player)
	welcome.NewLook = !game.ValidLook(savedLook)
	if err := writeJSON(conn, welcome); err != nil {
		return
	}

	go s.writeLoop(ctx, cancel, conn, player)

	conn.SetReadLimit(readLimit)
	_ = conn.SetReadDeadline(time.Now().Add(pongWait))
	conn.SetPongHandler(func(string) error {
		return conn.SetReadDeadline(time.Now().Add(pongWait))
	})

	for {
		_, data, err := conn.ReadMessage()
		if err != nil {
			return
		}
		var env proto.Envelope
		if err := json.Unmarshal(data, &env); err != nil {
			continue
		}
		switch env.T {
		case proto.TypeInput:
			var in proto.Input
			if err := json.Unmarshal(data, &in); err != nil {
				continue
			}
			s.World.SendInput(player.ID, game.Input{
				Seq: in.Seq,
				Up:  in.Up, Down: in.Down, Left: in.Left, Right: in.Right,
				Mine:  in.Mine,
				MineX: in.MineX, MineY: in.MineY,
				AimX: in.AimX, AimY: in.AimY,
			})
		case proto.TypePlace:
			var pl proto.Place
			if err := json.Unmarshal(data, &pl); err != nil {
				continue
			}
			s.World.Place(player.ID, pl.TX, pl.TY, game.ItemID(pl.Item))
		case proto.TypeCraft:
			var cr proto.Craft
			if err := json.Unmarshal(data, &cr); err != nil {
				continue
			}
			s.World.Craft(player.ID, cr.RecipeID)
		case proto.TypeUse:
			var u proto.Use
			if err := json.Unmarshal(data, &u); err != nil {
				continue
			}
			s.World.Use(player.ID, game.ItemID(u.Item))
		case proto.TypeInteract:
			var it proto.Interact
			if err := json.Unmarshal(data, &it); err != nil {
				continue
			}
			s.World.Interact(player.ID, it.TX, it.TY)
		case proto.TypeChestXfer:
			var ct proto.ChestTransfer
			if err := json.Unmarshal(data, &ct); err != nil {
				continue
			}
			s.World.ChestTransfer(player.ID, ct.TX, ct.TY, game.ItemID(ct.Item), ct.Count, ct.ToChest)
		case proto.TypeReel:
			var r proto.Reel
			if err := json.Unmarshal(data, &r); err != nil {
				continue
			}
			s.World.Reel(player.ID, r.Hold)
		case proto.TypeSleep:
			s.World.Sleep(player.ID)
		case proto.TypeChat:
			var ch proto.Chat
			if err := json.Unmarshal(data, &ch); err != nil {
				continue
			}
			s.World.Chat(player.ID, ch.Text)
		case proto.TypeSetLook:
			var sl proto.SetLook
			if err := json.Unmarshal(data, &sl); err != nil || !game.ValidLook(sl.Look) || sl.Look == savedLook {
				continue
			}
			s.World.SetLook(player.ID, sl.Look)
			savedLook = sl.Look
			if name != "" && s.Store != nil {
				if err := s.Store.SetAccountLook(name, sl.Look); err != nil {
					log.Printf("ws: save look of %q: %v", name, err)
				}
			}
		default:
			s.World.Handle(player.ID, env.T, data)
		}
	}
}

// authRequest is the JSON body for register/login.
type authRequest struct {
	Name     string `json:"name"`
	Password string `json:"password"`
}

// authResponse is returned on successful register/login.
type authResponse struct {
	Token string `json:"token"`
	Name  string `json:"name"`
}

// HandleRegister creates a new account and returns a fresh session token.
// POST /api/register {name, password}.
func (s *Server) HandleRegister(w http.ResponseWriter, r *http.Request) {
	req, ok := s.decodeAuth(w, r)
	if !ok {
		return
	}
	name, err := auth.ValidateName(req.Name)
	if err != nil {
		writeAuthError(w, http.StatusBadRequest, "nome inválido (2–24 caracteres, sem / ? & #)")
		return
	}
	hash, err := auth.HashPassword(req.Password)
	if errors.Is(err, auth.ErrWeakPassword) {
		writeAuthError(w, http.StatusBadRequest, "senha muito curta (mínimo 6)")
		return
	}
	if err != nil {
		writeAuthError(w, http.StatusInternalServerError, "erro interno")
		return
	}
	if err := s.Store.CreateAccount(name, hash); err != nil {
		if errors.Is(err, store.ErrAccountExists) {
			writeAuthError(w, http.StatusConflict, "nome já registrado")
			return
		}
		log.Printf("auth: create account %q: %v", name, err)
		writeAuthError(w, http.StatusInternalServerError, "erro interno")
		return
	}
	s.issueToken(w, name)
	log.Printf("auth: registered %q", name)
}

// HandleLogin verifies credentials and returns a session token.
// POST /api/login {name, password}. Failures are deliberately generic so
// they don't reveal whether a name exists.
func (s *Server) HandleLogin(w http.ResponseWriter, r *http.Request) {
	req, ok := s.decodeAuth(w, r)
	if !ok {
		return
	}
	name, err := auth.ValidateName(req.Name)
	if err != nil {
		writeAuthError(w, http.StatusUnauthorized, "credenciais inválidas")
		return
	}
	hash, err := s.Store.GetAccountHash(name)
	if err != nil || !auth.CheckPassword(hash, req.Password) {
		writeAuthError(w, http.StatusUnauthorized, "credenciais inválidas")
		return
	}
	s.issueToken(w, name)
	log.Printf("auth: login %q", name)
}

// decodeAuth guards method/store/body and returns the parsed request.
// Writes the appropriate error and returns ok=false on any problem.
func (s *Server) decodeAuth(w http.ResponseWriter, r *http.Request) (authRequest, bool) {
	if r.Method != http.MethodPost {
		writeAuthError(w, http.StatusMethodNotAllowed, "use POST")
		return authRequest{}, false
	}
	if s.Store == nil || s.Sessions == nil {
		writeAuthError(w, http.StatusServiceUnavailable, "auth indisponível")
		return authRequest{}, false
	}
	var req authRequest
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&req); err != nil {
		writeAuthError(w, http.StatusBadRequest, "corpo inválido")
		return authRequest{}, false
	}
	return req, true
}

// issueToken mints a session token for name and writes the JSON response.
func (s *Server) issueToken(w http.ResponseWriter, name string) {
	token, err := s.Sessions.Create(name)
	if err != nil {
		writeAuthError(w, http.StatusInternalServerError, "erro interno")
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(authResponse{Token: token, Name: name})
}

func writeAuthError(w http.ResponseWriter, code int, msg string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": msg})
}

// resolveJoinParams looks up the persisted player record for the given
// name, if any. Empty name or missing store both yield an anonymous,
// spawn-at-center session.
func (s *Server) resolveJoinParams(name string) game.JoinParams {
	if name == "" || s.Store == nil {
		return game.JoinParams{}
	}
	look, err := s.Store.GetAccountLook(name)
	if err != nil {
		log.Printf("ws: load look of %q failed: %v", name, err)
	}
	rec, err := s.Store.GetPlayer(name)
	if errors.Is(err, store.ErrNotFound) {
		return game.JoinParams{Name: name, Look: look}
	}
	if err != nil {
		log.Printf("ws: load player %q failed: %v", name, err)
		return game.JoinParams{Name: name, Look: look}
	}
	return game.JoinParams{
		Name:      rec.Name,
		Look:      look,
		HasSaved:  true,
		X:         rec.X,
		Y:         rec.Y,
		Inventory: game.UnmarshalInventory(rec.Inventory),
		Energy:    rec.Energy,
		Day:       rec.Day,
		SleptDay:  rec.SleptDay,
		Life:      rec.Life,
	}
}

func (s *Server) buildWelcome(p *game.Player) proto.Welcome {
	m := s.World.Map()
	scene := s.World.SceneFor(p.ID)
	msg := proto.Welcome{
		T: proto.TypeWelcome, Version: game.Version, ID: p.ID, Name: p.Name, Look: p.Look,
		Began: scene.Life.Began, Side: uint8(scene.Life.Side), Seen: scene.Life.Seen,
		X: scene.X, Y: scene.Y, Speed: p.Speed,
		TickMS: int(s.World.Config().TickRate / time.Millisecond),
		WorldW: m.WidthPx(), WorldH: m.HeightPx(),
		ChunkSize: tilemap.ChunkSize, TileSize: tilemap.TileSize,
		MapCW: m.WidthChunks, MapCH: m.HeightChunks,
		PlayerW: p.W, PlayerH: p.H,
		SolidTiles: tilemap.SolidTileIDs(), Boulders: tilemap.BoulderTileIDs(),
		Eras: game.EraNames(), Books: uint16(game.ItemBooks), BookCost: wireItems(game.BookCost()),
		PrintCost: wireItems(game.PrintCost()), PrintCopies: game.PrintCopies(), Food: wireItems(game.Consumables()), Worths: game.Worths(), Personal: game.PersonalItems(),
		MineRange: game.MineRange, FireRadius: game.FireRadius,
		Builds: scene.Builds, NPCs: scene.NPCs, Heard: scene.Life.Heard,
		Overview: s.World.Overview(), MapCell: game.MapCellTiles,
	}
	for side := tilemap.West; side < tilemap.Sides; side++ {
		tx, ty := m.Camp(side)
		msg.Camps = append(msg.Camps, [2]int{tx, ty})
	}
	for _, pl := range s.World.Places() {
		msg.Places = append(msg.Places, proto.Landmark{Kind: uint8(pl.Kind), Side: uint8(pl.Side), TX: pl.TX, TY: pl.TY, Half: pl.Half()})
	}
	for _, t := range tilemap.MineableTileInfos() {
		kind, power := game.NeedOf(tilemap.Tile(t.ID))
		msg.MineableTiles = append(msg.MineableTiles, proto.MineableTile{ID: t.ID, HP: int(t.HP), Need: int(power), NeedKind: uint8(kind)})
	}
	for _, t := range game.ToolInfos() {
		msg.Tools = append(msg.Tools, proto.Tool{Item: uint16(t.Item), Kind: uint8(t.Category), Power: int(t.Power), Fuel: uint16(t.Fuel)})
	}
	for _, v := range game.VehicleSpecs() {
		msg.Vehicles = append(msg.Vehicles, proto.Vehicle{Type: uint8(v.Type), Item: uint16(v.Item), Mult: v.SpeedMult, Goes: v.Goes, Seats: v.Seats})
	}
	for _, t := range game.CropTypes() {
		c := proto.Crop{Seed: uint16(t.Seed), Item: uint16(t.Item), Grow: int(t.Grow.Minutes()), Again: int(t.Again.Minutes()), Yield: t.Yield}
		for _, s := range t.Seasons {
			c.Seasons = append(c.Seasons, int(s))
		}
		msg.Crops = append(msg.Crops, c)
	}
	for _, pi := range game.PlaceableItems() {
		msg.PlaceableItems = append(msg.PlaceableItems, proto.PlaceableItem{Item: uint16(pi.Item), Tile: uint16(pi.Tile)})
	}
	for _, r := range game.AllRecipes() {
		msg.Recipes = append(msg.Recipes, proto.Recipe{ID: r.ID, Know: uint8(r.Know), At: uint8(r.At), In: wireItems(r.In), Out: wireItems([]game.ItemCount{r.Out})[0], Factory: game.FactoryMakes(r.ID)})
	}
	for _, k := range game.AllKnowledge() {
		w := proto.Knowledge{ID: uint8(k.ID), Era: k.Era, Name: k.Name, Book: k.Book, From: uint8(game.TeacherOf(k.ID)), Text: k.Text, Practice: []proto.Practice{}}
		for _, n := range k.Needs {
			w.Needs = append(w.Needs, int(n))
		}
		for _, t := range k.Practice {
			w.Practice = append(w.Practice, proto.Practice{Key: t.Key, N: t.N, Text: t.Text})
		}
		msg.Knowledge = append(msg.Knowledge, w)
	}
	for _, t := range game.MobTypeSpecs() {
		msg.MobTypes = append(msg.MobTypes, proto.MobTypeInfo{ID: uint8(t.Type), MaxHP: t.MaxHP, Speed: t.Speed, Damage: t.Damage,
			MeleeRange: t.MeleeRange, AggroRange: t.AggroRange, Size: t.Size, Mood: uint8(t.Mood)})
	}
	for _, t := range game.AnimalTypeSpecs() {
		msg.AnimalTypes = append(msg.AnimalTypes, proto.AnimalTypeInfo{ID: uint8(t.Type), Size: t.Size, ProduceSeconds: t.ProduceInterval.Seconds()})
	}
	return msg
}

func wireItems(list []game.ItemCount) []proto.ItemCount {
	out := make([]proto.ItemCount, len(list))
	for i, c := range list {
		out[i] = proto.ItemCount{Item: uint16(c.Item), Count: c.Count}
	}
	return out
}

func (s *Server) writeLoop(ctx context.Context, cancel context.CancelFunc, conn *websocket.Conn, p *game.Player) {
	ping := time.NewTicker(pingPeriod)
	defer ping.Stop()
	defer cancel()

	for {
		select {
		case <-ctx.Done():
			return
		case msg, ok := <-p.Outbound:
			if !ok {
				return
			}
			_ = conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := conn.WriteMessage(websocket.TextMessage, msg); err != nil {
				return
			}
		case <-ping.C:
			_ = conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

func writeJSON(conn *websocket.Conn, v any) error {
	data, err := json.Marshal(v)
	if err != nil {
		return err
	}
	_ = conn.SetWriteDeadline(time.Now().Add(writeWait))
	return conn.WriteMessage(websocket.TextMessage, data)
}
