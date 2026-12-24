// Package proto defines the JSON wire format between client and server.
//
// Every message has a string type tag in the "t" field. Decode by first
// unmarshalling into Envelope to read t, then into the concrete type.
package proto

const (
	TypeWelcome     = "welcome"
	TypeInput       = "input"
	TypeTick        = "tick"
	TypeChunk       = "chunk"
	TypeChunkDelta  = "chunk_delta"
	TypeInventory   = "inv"
	TypePlace       = "place"
	TypeCraft       = "craft"
	TypeUse         = "use"
	TypeInteract    = "interact"
	TypeChestState  = "chest"
	TypeChestXfer   = "chest_xfer"
	TypeSell        = "sell"
	TypeShopOpen    = "shop"
	TypeShopTx      = "shop_tx"
	TypeBuyFarm     = "buy_farm"
	TypeMount       = "mount"
	TypeNPCDialogue = "npc_dialogue"
	TypeSysMsg      = "sys_msg"
	TypeChat        = "chat"     // client → server: send a chat line
	TypeChatMsg     = "chat_msg" // server → clients: a broadcast chat line
	TypeZoneUpdate  = "zone_update"
	TypeSleep       = "sleep"    // client → server: lie down or get up
	TypeSky         = "sky"      // server → client: date and weather
	TypeBolt        = "bolt"     // server → client: lightning about to land
	TypeFainted     = "fainted"  // server → client: woke up in the hospital
	TypeBoard       = "board"    // server → client: the job board
	TypeTakeJob     = "take_job" // client → server: accept a job, 0 gives up
	TypeProgress    = "progress" // server → client: story goal and current job
	TypeSetLook     = "set_look" // client → server: choose the character look
	TypeFish        = "fish"     // server → client: the player's fishing line
	TypeReel        = "reel"     // client → server: fishing button down or up
	TypeMine        = "mine"     // server → client: choose a mine floor
	TypeMineGo      = "mine_go"  // client → server: go to a mine floor
	TypeTalk        = "talk"     // client → server: talk to a resident
	TypeGift        = "gift"     // client → server: give a resident a present
	TypeFriends     = "friends"  // server → client: friendship with the residents
	TypeSpirit      = "spirit"   // server → client: faith, amulets and rules
	TypeOmen        = "omen"     // server → client: something in the mist
	TypeShrine      = "shrine"   // client → server: something at the shrine
)

// Envelope is used to peek the message type before full decoding.
type Envelope struct {
	T string `json:"t"`
}

// MineableTile tells the client the HP of a mineable tile type so it
// can render progress bars locally.
type MineableTile struct {
	ID uint16 `json:"id"`
	HP int    `json:"hp"`

	Need int `json:"need,omitempty"` // least pickaxe power that breaks it
}

// Tool is what an item does as a tool. Kind: 1 pickaxe, 2 axe, 3 sword.
type Tool struct {
	Item  uint16 `json:"item"`
	Kind  uint8  `json:"kind"`
	Power int    `json:"power"`
}

// PlaceableItem maps an inventory item to the tile it produces when
// placed. Sent in Welcome so the client can build its hotbar and
// placement ghost without hardcoded tables.
type PlaceableItem struct {
	Item uint16 `json:"item"`
	Tile uint16 `json:"tile"`
}

// RecipeItem is a (item, count) pair in a recipe.
type RecipeItem struct {
	Item  uint16 `json:"item"`
	Count int    `json:"count"`
}

// Recipe describes a crafting conversion. IDs are stable across
// versions; new recipes append.
type Recipe struct {
	ID      uint8        `json:"id"`
	Inputs  []RecipeItem `json:"inputs"`
	Outputs []RecipeItem `json:"outputs"`
	Forge   bool         `json:"forge,omitempty"` // only next to the forge
}

// Welcome is sent once on connect with all the sim parameters the
// client needs for local prediction.
type Welcome struct {
	T       string  `json:"t"`
	ID      string  `json:"id"`
	Name    string  `json:"name"`
	Look    string  `json:"look"`     // character look code (game.ValidLook)
	NewLook bool    `json:"new_look"` // no look chosen yet: open the creator
	X       float64 `json:"x"`
	Y       float64 `json:"y"`
	Speed   float64 `json:"speed"`
	TickMS  int     `json:"tick_ms"`
	WorldW  float64 `json:"world_w"`
	WorldH  float64 `json:"world_h"`

	ChunkSize int `json:"chunk_size"`
	TileSize  int `json:"tile_size"`
	MapCW     int `json:"map_cw"`
	MapCH     int `json:"map_ch"`
	DeepCH    int `json:"deep_ch"`    // chunk rows of the mine, below the surface
	FloorSide int `json:"floor_side"` // tiles per side of a mine floor

	PlayerW float64 `json:"player_w"`
	PlayerH float64 `json:"player_h"`

	SolidTiles     []uint16        `json:"solid_tiles"`
	MineableTiles  []MineableTile  `json:"mineable_tiles"`
	PlaceableItems []PlaceableItem `json:"placeable_items"`
	Recipes        []Recipe        `json:"recipes"`
	MineRange      float64         `json:"mine_range"`
	Tools          []Tool          `json:"tools"`

	// Combat parameters.
	MobTypes    []MobTypeInfo `json:"mob_types"`
	PlayerMaxHP int16         `json:"player_max_hp"`
	AttackRange float64       `json:"attack_range"`

	// Livestock (M19): stats so the client can render animals + readiness.
	AnimalTypes []AnimalTypeInfo `json:"animal_types"`

	// Progression + inventory management. PlayerXP/Level/MaxHP/AttackDamage
	// reflect the current player's state; they replace the static values
	// above for this session.
	InventoryCap    int   `json:"inventory_cap"`
	PlayerXP        int   `json:"player_xp"`
	PlayerLevel     int   `json:"player_level"`
	PlayerAttackDmg int16 `json:"player_attack_dmg"`
	XPPerLevel      int   `json:"xp_per_level"`
	PlayerMoney     int   `json:"player_money"`

	// Authored zones overlaid on the map (M15): safe town, farm plots.
	Zones     []Zone     `json:"zones"`
	Buildings []Building `json:"buildings"`
	FarmPrice int        `json:"farm_price"`

	// Overview is the land for the map window: one letter per square of
	// MapCell tiles, row by row (game.World.Overview).
	Overview string `json:"overview"`
	MapCell  int    `json:"map_cell"`

	// The residents of the city: who they are. Where they are is in Tick.
	NPCs []NPCInfo `json:"npcs"`

	// Market price tables (M16). Static; the client renders the shop from
	// these + the player's live inventory/money.
	ShopBuy  []PriceItem `json:"shop_buy"`
	ShopSell []PriceItem `json:"shop_sell"`

	// Food lists the usable items; Price is the energy each one gives.
	Food []PriceItem `json:"food"`

	Crops []Crop `json:"crops"` // by kind
}

// Crop is what the client needs to know about a plant. Kind k > 0 uses the
// tile IDs from tilemap.TileCrops + 8*(k-1).
type Crop struct {
	Seed    uint16 `json:"seed"`
	Item    uint16 `json:"item"`
	Seasons []int  `json:"seasons"`
	Grow    int    `json:"grow"`            // minutes on wet soil
	Again   int    `json:"again,omitempty"` // minutes between harvests
	Yield   int    `json:"yield"`
}

// PriceItem is an (item, price) pair for a shop catalog.
type PriceItem struct {
	Item  uint16 `json:"item"`
	Price int    `json:"price"`
}

// ShopOpen (server → client) tells the client to open the market panel,
// triggered by interacting with a market tile.
type ShopOpen struct {
	T  string `json:"t"`
	TX int    `json:"tx"`
	TY int    `json:"ty"`
}

// ShopTx (client → server) is a market transaction: buy=true purchases,
// false sells. The server re-checks proximity, money, and stock.
type ShopTx struct {
	T     string `json:"t"`
	Item  uint16 `json:"item"`
	Count int    `json:"count"`
	Buy   bool   `json:"buy"`
}

// NPCInfo is what never changes about a resident of the city. Where they are
// comes in Tick.
type NPCInfo struct {
	ID     int     `json:"id"`
	Name   string  `json:"name"`
	HomeX  float64 `json:"home_x"` // ground in front of their door
	HomeY  float64 `json:"home_y"`
	Season int     `json:"season"` // birthday
	Day    int     `json:"day"`
}

// NPCState is where a resident is and what they are doing. Face: 0 down,
// 1 up, 2 left, 3 right. Doing: game.Doing. Inside: at home, out of sight.
type NPCState struct {
	ID     int     `json:"id"`
	X      float64 `json:"x"`
	Y      float64 `json:"y"`
	Face   uint8   `json:"d,omitempty"`
	Doing  uint8   `json:"w,omitempty"`
	Inside bool    `json:"in,omitempty"`
}

// NPCDialogue (server → client) carries an NPC's lines in reply to talking
// to it (interact on its tile). The client shows a dialogue panel.
type NPCDialogue struct {
	T       string   `json:"t"`
	NPC     int      `json:"npc"`
	Name    string   `json:"name"`
	Lines   []string `json:"lines"`
	Points  int      `json:"points"`             // friendship, 100 per heart
	Up      int      `json:"up,omitempty"`       // how much of that is new
	CanGift bool     `json:"can_gift,omitempty"` // no gift from the player yet today
	Item    uint16   `json:"item,omitempty"`     // something they gave the player
}

// Talk (client → server) starts a conversation with a resident close by.
type Talk struct {
	T   string `json:"t"`
	NPC int    `json:"npc"`
}

// Gift (client → server) hands a resident one of an item.
type Gift struct {
	T    string `json:"t"`
	NPC  int    `json:"npc"`
	Item uint16 `json:"item"`
}

// Friend is how a player stands with one resident.
type Friend struct {
	NPC    int      `json:"npc"`
	Points int      `json:"points"`
	Met    bool     `json:"met,omitempty"`
	Talked bool     `json:"talked,omitempty"` // today
	Gave   bool     `json:"gave,omitempty"`   // today
	Likes  []uint16 `json:"likes,omitempty"`  // gifts found out so far
	At     string   `json:"at"`               // where they are, in words
}

// Friends (server → client) lists every resident. Sent when anything in it
// changes.
type Friends struct {
	T    string   `json:"t"`
	List []Friend `json:"list"`
}

// SysMsg (server → client) is a one-line system notice the client logs,
// e.g. "your tool broke" (M23). Lightweight + reusable for future events.
type SysMsg struct {
	T    string `json:"t"`
	Text string `json:"text"`
}

// Chat (client → server) is a player-typed chat line (M25). The server
// clamps length, strips control chars, and broadcasts a ChatMsg.
type Chat struct {
	T    string `json:"t"`
	Text string `json:"text"`
}

// ChatMsg (server → clients) is a broadcast chat line attributed to its
// sender (M25).
type ChatMsg struct {
	T    string `json:"t"`
	From string `json:"from"`
	Text string `json:"text"`
}

// Zone is an authored region the client renders + uses to gate edit
// prediction. Type: 0 wild, 1 safe, 2 farm, 3 house. Bounds inclusive tiles.
type Zone struct {
	ID    int    `json:"id"`
	Type  uint8  `json:"type"`
	MinTX int    `json:"min_tx"`
	MinTY int    `json:"min_ty"`
	MaxTX int    `json:"max_tx"`
	MaxTY int    `json:"max_ty"`
	Owner string `json:"owner,omitempty"`

	// Farms: middle of the entrance.
	GateTX int `json:"gate_tx,omitempty"`
	GateTY int `json:"gate_ty,omitempty"`
}

// Building is an authored construction for the client to draw. Zone is the
// house or farm it belongs to, 0 for public ones.
type Building struct {
	Kind uint8 `json:"kind"`
	Zone int   `json:"zone"`
	TX   int   `json:"tx"`
	TY   int   `json:"ty"`
	W    int   `json:"w"`
	H    int   `json:"h"`

	// Public ones people can go into: the door's tile and the room inside.
	DoorTX int   `json:"door_tx,omitempty"`
	DoorTY int   `json:"door_ty,omitempty"`
	Room   *Room `json:"room,omitempty"`
}

// Room is the inside of a building, elsewhere on the map; walls included.
type Room struct {
	TX     int `json:"tx"`
	TY     int `json:"ty"`
	W      int `json:"w"`
	H      int `json:"h"`
	DoorTX int `json:"door_tx"`
}

// JobOffer is one line of the job board. Done: already finished today.
type JobOffer struct {
	Kind uint8 `json:"kind"`
	Need int   `json:"need"`
	Pay  int   `json:"pay"`
	Done bool  `json:"done"`
}

// Board opens the job board window.
type Board struct {
	T      string     `json:"t"`
	Offers []JobOffer `json:"offers"`
}

// TakeJob accepts a job from the board; kind 0 gives up the current one.
type TakeJob struct {
	T    string `json:"t"`
	Kind uint8  `json:"kind"`
}

// Fish is the player's own fishing line. State: 0 out of the water, 1 waiting,
// 2 biting, 3 fighting. The other numbers go from 0 to 1 and only matter in a
// fight. When it ends, Item is the catch and Lost says it got away.
type Fish struct {
	T        string  `json:"t"`
	State    uint8   `json:"state"`
	TX       int     `json:"tx"`
	TY       int     `json:"ty"`
	Pos      float64 `json:"pos"`
	Bar      float64 `json:"bar"`
	Size     float64 `json:"size"`
	Progress float64 `json:"progress"`
	Item     uint16  `json:"item,omitempty"`
	Lost     bool    `json:"lost,omitempty"`
}

// Reel says whether the fishing button is held.
type Reel struct {
	T    string `json:"t"`
	Hold bool   `json:"hold"`
}

// Mine opens the window to pick a mine floor; 0 is the city.
type Mine struct {
	T       string `json:"t"`
	Here    int    `json:"here"`
	Deepest int    `json:"deepest"`
	Floors  []int  `json:"floors"`
}

// MineGo takes the ladder to a floor.
type MineGo struct {
	T     string `json:"t"`
	Floor int    `json:"floor"`
}

// Job is the work in progress. Spots are the tiles still to visit.
type Job struct {
	Kind  uint8    `json:"kind"`
	Have  int      `json:"have"`
	Need  int      `json:"need"`
	Pay   int      `json:"pay"`
	Spots [][2]int `json:"spots,omitempty"`
}

// Progress says where the player is in the story. Sent when it changes. Goal
// indexes the client's list of texts.
type Progress struct {
	T    string `json:"t"`
	Goal int    `json:"goal"`
	Have int    `json:"have"`
	Need int    `json:"need"`
	Job  *Job   `json:"job,omitempty"`
}

// ZoneUpdate (server → client) announces a zone's owner changed (e.g. a
// farm was bought), so clients refresh their overlay + edit prediction.
type ZoneUpdate struct {
	T     string `json:"t"`
	ID    int    `json:"id"`
	Owner string `json:"owner"`
}

// BuyFarm (client → server) requests purchasing the farm plot the player
// stands in. The server re-checks the plot is unowned and that the player
// can afford it.
type BuyFarm struct {
	T string `json:"t"`
}

// GroundItemState is a loot drop visible to the client.
type GroundItemState struct {
	ID    uint32  `json:"id"`
	Item  uint16  `json:"item"`
	Count int     `json:"count"`
	X     float64 `json:"x"`
	Y     float64 `json:"y"`
}

// MobTypeInfo tells the client a mob kind's stats so it can render HP
// bars, range indicators, and damage numbers without hardcoded tables.
type MobTypeInfo struct {
	ID         uint8   `json:"id"`
	MaxHP      int16   `json:"max_hp"`
	Speed      float64 `json:"speed"`
	Damage     int16   `json:"damage"`
	MeleeRange float64 `json:"melee_range"`
	AggroRange float64 `json:"aggro_range"`
	Size       float64 `json:"size"`
}

// MobState is a single mob's snapshot for a tick. Only mobs within the
// recipient's visibility radius are shipped.
type MobState struct {
	ID   uint32  `json:"id"`
	Type uint8   `json:"type"`
	X    float64 `json:"x"`
	Y    float64 `json:"y"`
	HP   int16   `json:"hp"`
}

// AnimalTypeInfo tells the client an animal kind's stats (size + produce
// cadence) so it can render the entity and its readiness without hardcoded
// tables.
type AnimalTypeInfo struct {
	ID             uint8   `json:"id"`
	Size           float64 `json:"size"`
	ProduceSeconds float64 `json:"produce_seconds"`
}

// AnimalState is a single livestock entity's snapshot for a tick. Ready
// signals harvestable produce so the client can show an indicator. Only
// animals within the recipient's visibility radius are shipped.
type AnimalState struct {
	ID    uint32  `json:"id"`
	Type  uint8   `json:"type"`
	X     float64 `json:"x"`
	Y     float64 `json:"y"`
	Ready bool    `json:"ready"`
}

// ProjectileState is a live in-flight projectile. Position only — the
// client interpolates locally between tick snapshots. Type identifies
// the visual style (e.g. arrow vs bolt) via mob-type lookup.
type ProjectileState struct {
	ID   uint32  `json:"id"`
	Type uint8   `json:"type"`
	X    float64 `json:"x"`
	Y    float64 `json:"y"`
}

// Place is a one-shot client → server action: "build item at (tx, ty)".
// The server validates range, target cell vacancy, inventory and
// player-overlap before applying.
type Place struct {
	T    string `json:"t"`
	TX   int    `json:"tx"`
	TY   int    `json:"ty"`
	Item uint16 `json:"item"`
}

// Craft is a one-shot client → server action: "run recipe rid once".
// The server validates recipe existence and input availability before
// consuming inputs and granting outputs.
type Craft struct {
	T        string `json:"t"`
	RecipeID uint8  `json:"rid"`
}

// Use is a one-shot client → server action: "consume one of item".
// The server validates the item is consumable and present before
// applying the effect (e.g. healing).
type Use struct {
	T    string `json:"t"`
	Item uint16 `json:"item"`
}

// Interact is a one-shot client → server action: "use the tile at
// (tx, ty)". The server decides what that means per tile (toggle a door,
// bind a bed as the player's respawn point) after a range check.
type Interact struct {
	T  string `json:"t"`
	TX int    `json:"tx"`
	TY int    `json:"ty"`
}

// ChestState (server → client) ships a chest's full contents in reply to
// opening it (via interact) or after a transfer. TX/TY identify which
// chest so the client can ignore stale states for a closed panel.
type ChestState struct {
	T     string    `json:"t"`
	TX    int       `json:"tx"`
	TY    int       `json:"ty"`
	Cap   int       `json:"cap"`
	Items []InvItem `json:"items"`
}

// ChestTransfer (client → server) moves `count` of `item` between the
// player and the chest at (tx, ty). ToChest deposits; otherwise withdraws.
// The server clamps by source stock and destination capacity.
type ChestTransfer struct {
	T       string `json:"t"`
	TX      int    `json:"tx"`
	TY      int    `json:"ty"`
	Item    uint16 `json:"item"`
	Count   int    `json:"count"`
	ToChest bool   `json:"to_chest"`
}

// Sell (client → server) sells `count` of `item` for money at the
// server's price table. The server clamps to the player's stock.
type Sell struct {
	T     string `json:"t"`
	Item  uint16 `json:"item"`
	Count int    `json:"count"`
}

// Input is the client's per-tick held-key + mining state.
// MineX, MineY are in world-tile coordinates and only used when Mine is true.
type Input struct {
	T     string `json:"t"`
	Seq   uint32 `json:"seq"`
	Up    bool   `json:"u"`
	Down  bool   `json:"d"`
	Left  bool   `json:"l"`
	Right bool   `json:"r"`
	Mine  bool   `json:"m"`
	MineX int    `json:"mx"`
	MineY int    `json:"my"`
}

// Tick is the server's per-tick message to a single client.
type Tick struct {
	T           string            `json:"t"`
	Seq         uint32            `json:"seq"`
	X           float64           `json:"x"`
	Y           float64           `json:"y"`
	HP          int16             `json:"hp"` // energy
	MaxHP       int16             `json:"max_hp"`
	XP          int               `json:"xp"`
	Level       int               `json:"level"`
	Money       int               `json:"money"`
	Debt        int               `json:"debt,omitempty"`  // owed to the hospital
	Sleep       uint8             `json:"sleep,omitempty"` // 1 in bed, 2 on the ground
	AttackDmg   int16             `json:"attack_dmg"`
	Cold        bool              `json:"cold,omitempty"`    // in snow without a coat (M20)
	Speed       float64           `json:"speed,omitempty"`   // effective speed incl. mount (M21)
	Vehicle     uint8             `json:"vehicle,omitempty"` // own mount type (M21)
	TimeOfDay   float64           `json:"tod"`               // 0..1 day cycle, 0=midnight (M25)
	Others      []OtherState      `json:"others"`
	Mobs        []MobState        `json:"mobs"`
	Animals     []AnimalState     `json:"animals,omitempty"`
	NPCs        []NPCState        `json:"npcs,omitempty"` // only what changed; those left out stay as they were
	GroundItems []GroundItemState `json:"ground_items"`
	Projectiles []ProjectileState `json:"projectiles,omitempty"`
	Calm        int               `json:"calm"` // 0 is panic, 100 is calm
	Shades      []ShadeState      `json:"shades,omitempty"`
}

// ShadeState is a spirit in the mist. Kind is one of the Shade constants.
type ShadeState struct {
	ID   uint32  `json:"id"`
	Kind uint8   `json:"k"`
	X    float64 `json:"x"`
	Y    float64 `json:"y"`
	Hunt bool    `json:"h,omitempty"`
}

const (
	ShadeWalker   = 1
	ShadeStranger = 2
)

// Spirit (server → client) is how a player stands with the shrine. Broke has
// a bit for each rule of the village ever broken.
type Spirit struct {
	T        string `json:"t"`
	Faith    int    `json:"faith"`
	Owned    []int  `json:"owned"`
	Worn     []int  `json:"worn"`
	Broke    uint8  `json:"broke"`
	Quiet    bool   `json:"quiet"`
	Prayed   bool   `json:"prayed"` // today
	Took     bool   `json:"took"`   // today
	Festival bool   `json:"festival"`
}

// Omen (server → client) is something that just happened in the mist.
type Omen struct {
	T     string `json:"t"`
	Kind  uint8  `json:"k"`
	Wait  int    `json:"wait,omitempty"` // ms until it starts
	Last  int    `json:"last,omitempty"` // ms it lasts
	Rule  uint8  `json:"rule,omitempty"`
	Item  uint16 `json:"item,omitempty"`
	Count int    `json:"count,omitempty"`
}

const (
	OmenBell     = 1 // the bell tolls: stand still
	OmenHeard    = 2 // walked anyway
	OmenTouch    = 3 // a shade got them
	OmenStranger = 4 // whoever has no face offers something
	OmenGift     = 5 // what it was
	OmenRule     = 6 // broke a rule for the first time
	OmenSalt     = 7 // threw salt
)

// Shrine (client → server). N is an item for ShrineOffer, an amulet for
// ShrineBuy and ShrineWear, and 0 or 1 for ShrineQuiet.
type Shrine struct {
	T  string `json:"t"`
	Do string `json:"do"`
	N  int    `json:"n"`
}

const (
	ShrineOffer   = "offer"
	ShrinePray    = "pray"
	ShrineTake    = "take"
	ShrineBuy     = "buy"
	ShrineWear    = "wear" // or take off
	ShrineQuiet   = "quiet"
	StrangerTake  = "accept"
	StrangerLeave = "refuse"
)

// Sky (server → client) carries the date and the weather. Sent on join and
// whenever either changes. Day counts from 1 within the season.
type Sky struct {
	T       string `json:"t"`
	Day     int    `json:"day"`
	Season  uint8  `json:"season"`
	Weather uint8  `json:"weather"`
}

// Bolt (server → client) warns that lightning lands at (x, y) in MS
// milliseconds, hitting whoever is within R pixels.
type Bolt struct {
	T  string  `json:"t"`
	X  float64 `json:"x"`
	Y  float64 `json:"y"`
	R  float64 `json:"r"`
	MS int     `json:"ms"`
}

// Fainted (server → client) says the player ran out of energy and was taken
// to the hospital. Debt is the total owed now.
type Fainted struct {
	T    string `json:"t"`
	Bill int    `json:"bill"`
	Paid int    `json:"paid"`
	Debt int    `json:"debt"`
}

// SetLook (client → server) changes the player's character look.
type SetLook struct {
	T    string `json:"t"`
	Look string `json:"look"`
}

// OtherState is a remote player's snapshot: where they are, how they look
// and what tile they are working on. Name is empty for guests.
type OtherState struct {
	ID      string  `json:"id"`
	Name    string  `json:"name,omitempty"`
	Look    string  `json:"look"`
	Mine    bool    `json:"m,omitempty"`
	MineX   int     `json:"mx,omitempty"`
	MineY   int     `json:"my,omitempty"`
	X       float64 `json:"x"`
	Y       float64 `json:"y"`
	Vehicle uint8   `json:"vehicle,omitempty"` // mount type (M21); 0 = on foot
	Sleep   uint8   `json:"sleep,omitempty"`   // 1 in bed, 2 on the ground
	Fish    uint8   `json:"f,omitempty"`       // fishing state, and where the line is
	FishX   int     `json:"fx,omitempty"`
	FishY   int     `json:"fy,omitempty"`
}

// Chunk ships a full chunk of tiles, row-major.
type Chunk struct {
	T     string   `json:"t"`
	CX    int      `json:"cx"`
	CY    int      `json:"cy"`
	Tiles []uint16 `json:"tiles"`
}

// ChunkDelta updates a single tile in a chunk the client already has.
type ChunkDelta struct {
	T    string `json:"t"`
	CX   int    `json:"cx"`
	CY   int    `json:"cy"`
	LX   int    `json:"lx"`
	LY   int    `json:"ly"`
	Tile uint16 `json:"tile"`
}

// InvItem is a (itemID, count) pair in an Inventory snapshot.
type InvItem struct {
	ID    uint16 `json:"id"`
	Count int    `json:"count"`
}

// Inventory is a full replacement of the player's item counts.
type Inventory struct {
	T     string    `json:"t"`
	Items []InvItem `json:"items"`
}
