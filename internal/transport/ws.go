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
		case proto.TypeSell:
			var sl proto.Sell
			if err := json.Unmarshal(data, &sl); err != nil {
				continue
			}
			s.World.Sell(player.ID, game.ItemID(sl.Item), sl.Count)
		case proto.TypeShopTx:
			var st proto.ShopTx
			if err := json.Unmarshal(data, &st); err != nil {
				continue
			}
			s.World.ShopTx(player.ID, game.ItemID(st.Item), st.Count, st.Buy)
		case proto.TypeBuyFarm:
			s.World.BuyFarm(player.ID)
		case proto.TypeTakeJob:
			var tj proto.TakeJob
			if err := json.Unmarshal(data, &tj); err != nil {
				continue
			}
			s.World.TakeJob(player.ID, tj.Kind)
		case proto.TypeReel:
			var r proto.Reel
			if err := json.Unmarshal(data, &r); err != nil {
				continue
			}
			s.World.Reel(player.ID, r.Hold)
		case proto.TypeMineGo:
			var mg proto.MineGo
			if err := json.Unmarshal(data, &mg); err != nil {
				continue
			}
			s.World.MineGo(player.ID, mg.Floor)
		case proto.TypeTalk:
			var tk proto.Talk
			if err := json.Unmarshal(data, &tk); err != nil {
				continue
			}
			s.World.Talk(player.ID, tk.NPC)
		case proto.TypeGift:
			var gf proto.Gift
			if err := json.Unmarshal(data, &gf); err != nil {
				continue
			}
			s.World.Gift(player.ID, gf.NPC, gf.Item)
		case proto.TypeShrine:
			var sh proto.Shrine
			if err := json.Unmarshal(data, &sh); err != nil {
				continue
			}
			s.World.Shrine(player.ID, sh)
		case proto.TypeSleep:
			s.World.Sleep(player.ID)
		case proto.TypeMount:
			s.World.ToggleMount(player.ID)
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
		XP:        rec.XP,
		Money:     rec.Money,
		HasSpawn:  rec.HasSpawn,
		SpawnX:    rec.SpawnX,
		SpawnY:    rec.SpawnY,
		Energy:    rec.Energy,
		Debt:      rec.Debt,
		Day:       rec.Day,
		SleptDay:  rec.SleptDay,
		Life:      rec.Life,
	}
}

func (s *Server) buildWelcome(p *game.Player) proto.Welcome {
	cfg := s.World.Config()
	m := s.World.Map()

	mineables := tilemap.MineableTileInfos()
	pmines := make([]proto.MineableTile, len(mineables))
	for i, mi := range mineables {
		pmines[i] = proto.MineableTile{ID: mi.ID, HP: int(mi.HP), Need: int(game.OreNeeds(tilemap.Tile(mi.ID)))}
	}

	var ptools []proto.Tool
	for _, t := range game.ToolInfos() {
		ptools = append(ptools, proto.Tool{Item: uint16(t.Item), Kind: uint8(t.Category), Power: int(t.Power)})
	}

	var pcrops []proto.Crop
	for _, t := range game.CropTypes() {
		c := proto.Crop{Seed: uint16(t.Seed), Item: uint16(t.Item), Grow: int(t.Grow.Minutes()), Again: int(t.Again.Minutes()), Yield: t.Yield}
		for _, s := range t.Seasons {
			c.Seasons = append(c.Seasons, int(s))
		}
		pcrops = append(pcrops, c)
	}

	placeables := game.PlaceableItemInfos()
	pplace := make([]proto.PlaceableItem, len(placeables))
	for i, pi := range placeables {
		pplace[i] = proto.PlaceableItem{Item: uint16(pi.Item), Tile: uint16(pi.Tile)}
	}

	recipes := game.AllRecipes()
	precipes := make([]proto.Recipe, len(recipes))
	for i, r := range recipes {
		inputs := make([]proto.RecipeItem, len(r.Inputs))
		for j, in := range r.Inputs {
			inputs[j] = proto.RecipeItem{Item: uint16(in.Item), Count: in.Count}
		}
		outputs := make([]proto.RecipeItem, len(r.Outputs))
		for j, out := range r.Outputs {
			outputs[j] = proto.RecipeItem{Item: uint16(out.Item), Count: out.Count}
		}
		precipes[i] = proto.Recipe{ID: r.ID, Inputs: inputs, Outputs: outputs, Forge: r.Forge}
	}

	mobSpecs := game.MobTypeSpecs()
	pmobs := make([]proto.MobTypeInfo, len(mobSpecs))
	for i, s := range mobSpecs {
		pmobs[i] = proto.MobTypeInfo{
			ID:         uint8(s.Type),
			MaxHP:      s.MaxHP,
			Speed:      s.Speed,
			Damage:     s.Damage,
			MeleeRange: s.MeleeRange,
			AggroRange: s.AggroRange,
			Size:       s.Size,
		}
	}

	animalSpecs := game.AnimalTypeSpecs()
	panimals := make([]proto.AnimalTypeInfo, len(animalSpecs))
	for i, s := range animalSpecs {
		panimals[i] = proto.AnimalTypeInfo{
			ID:             uint8(s.Type),
			Size:           s.Size,
			ProduceSeconds: s.ProduceInterval.Seconds(),
		}
	}

	npcs := s.World.NPCs()
	pnpcs := make([]proto.NPCInfo, len(npcs))
	for i, n := range npcs {
		x, y := s.World.HomeOf(n.ID)
		season, day := game.Birthday(n.ID)
		pnpcs[i] = proto.NPCInfo{ID: n.ID, Name: n.Name, HomeX: x, HomeY: y, Season: season, Day: day}
	}

	zones := s.World.Zones()
	pzones := make([]proto.Zone, len(zones))
	for i, z := range zones {
		pzones[i] = proto.Zone{
			ID:    z.ID,
			Type:  uint8(z.Type),
			MinTX: z.MinTX, MinTY: z.MinTY,
			MaxTX: z.MaxTX, MaxTY: z.MaxTY,
			Owner:  z.Owner,
			GateTX: z.GateTX, GateTY: z.GateTY,
		}
	}

	buildings := s.World.Buildings()
	pbuildings := make([]proto.Building, len(buildings))
	for i, b := range buildings {
		pbuildings[i] = proto.Building{Kind: uint8(b.Kind), Zone: b.ZoneID, TX: b.TX, TY: b.TY, W: b.W, H: b.H}
		if r := b.Room; r != nil {
			pbuildings[i].DoorTX, pbuildings[i].DoorTY = b.Door()
			pbuildings[i].Room = &proto.Room{TX: r.TX, TY: r.TY, W: r.W, H: r.H, DoorTX: r.Door[0]}
		}
	}

	mkPrices := func(entries []game.PriceEntry) []proto.PriceItem {
		out := make([]proto.PriceItem, len(entries))
		for i, e := range entries {
			out[i] = proto.PriceItem{Item: uint16(e.Item), Price: e.Price}
		}
		return out
	}

	return proto.Welcome{
		T:              proto.TypeWelcome,
		ID:             p.ID,
		Name:           p.Name,
		Look:           p.Look,
		X:              p.X,
		Y:              p.Y,
		Speed:          p.Speed,
		TickMS:         int(cfg.TickRate / time.Millisecond),
		WorldW:         m.WidthPx(),
		WorldH:         m.HeightPx(),
		ChunkSize:      tilemap.ChunkSize,
		TileSize:       tilemap.TileSize,
		MapCW:          m.WidthChunks,
		MapCH:          m.HeightChunks,
		DeepCH:         m.DeepChunks,
		FloorSide:      2 * tilemap.ChunkSize,
		PlayerW:        p.W,
		PlayerH:        p.H,
		SolidTiles:     tilemap.SolidTileIDs(),
		MineableTiles:  pmines,
		PlaceableItems: pplace,
		Recipes:        precipes,
		MineRange:      game.MineRange,
		Tools:          ptools,
		MobTypes:       pmobs,
		AnimalTypes:    panimals,
		PlayerMaxHP:    p.MaxHP(),
		AttackRange:    game.AttackRange,
		// Progression + inventory management.
		InventoryCap:    game.InventoryCap,
		PlayerXP:        p.XP,
		PlayerLevel:     p.Level(),
		PlayerAttackDmg: p.AttackDamage(),
		XPPerLevel:      game.XPPerLevel,
		PlayerMoney:     p.Money,
		Zones:           pzones,
		Buildings:       pbuildings,
		FarmPrice:       game.FarmPrice,
		Overview:        s.World.Overview(),
		MapCell:         game.MapCellTiles,
		NPCs:            pnpcs,
		ShopBuy:         mkPrices(game.BuyCatalog()),
		ShopSell:        mkPrices(game.SellCatalog()),
		Food:            mkPrices(game.ConsumableList()),
		Crops:           pcrops,
	}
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
