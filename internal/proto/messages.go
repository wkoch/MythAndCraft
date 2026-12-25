// Package proto defines the JSON wire format between client and server.
//
// Every message has a string type tag in the "t" field. Decode by first
// unmarshalling into Envelope to read t, then into the concrete type.
package proto

const (
	TypeWelcome    = "welcome"
	TypeInput      = "input"
	TypeTick       = "tick"
	TypeChunk      = "chunk"
	TypeChunkDelta = "chunk_delta"
	TypeInventory  = "inv"
	TypePlace      = "place"
	TypeCraft      = "craft"
	TypeUse        = "use"
	TypeInteract   = "interact"
	TypeChestState = "chest"
	TypeChestXfer  = "chest_xfer"
	TypeMount      = "mount" // N is 1 for the balloon
	TypeSysMsg     = "sys_msg"
	TypeChat       = "chat"     // client → server: send a chat line
	TypeChatMsg    = "chat_msg" // server → clients: a broadcast chat line
	TypeSleep      = "sleep"    // client → server: lie down or get up
	TypeSky        = "sky"      // server → client: date and weather
	TypeBolt       = "bolt"     // server → client: lightning about to land
	TypeFainted    = "fainted"  // server → client: woke up after running out of energy
	TypeSetLook    = "set_look" // client → server: choose the character look
	TypeFish       = "fish"     // server → client: the player's fishing line
	TypeReel       = "reel"     // client → server: fishing button down or up

	// server → client
	TypeKnow    = "know"    // what the player knows and has practiced
	TypeLearned = "learned" // something new
	TypeGave    = "gave"    // another player handed something over
	TypeBuild   = "build"   // a home went up, changed or is gone
	TypeStall   = "stall"   // opens a stall
	TypeHome    = "home"    // opens the player's home window
	TypeHeard   = "heard"   // the places someone told the player about
	TypeEffect  = "effect"  // something that lasts a moment
	TypeSeen    = "seen"    // the map got clearer
	TypeShelf   = "shelf"   // opens a bookcase
	TypeFactory = "factory" // opens a factory
	TypeWire    = "wire"    // opens a telegraph
	TypeSurvey  = "survey"  // the map up close; asked with a List of chunks
	TypeMine    = "mine"    // which floor of a mine the player is on
	TypeMines   = "mines"   // where all the mines are
	TypeRobot   = "robot"   // opens the base of a robot
	TypePad     = "pad"     // opens a launch pad
	TypeHub     = "hub"     // opens an automation hub
	TypeGrower  = "grower"  // opens a garden on shelves
	TypeGPS     = "gps"     // where everyone is, for whoever has a phone
	TypeVoyage  = "voyage"  // off to another world
	TypeInvite  = "invite"  // someone enlightened offers to take the player along
	TypeLight   = "light"   // how someone enlightened is doing
	TypeSecret  = "secret"  // of the universe
	TypeSoul    = "soul"    // what an animal, a beast or a plant says
	TypeRuin    = "ruin"    // opens one of the ruins of the Moon

	// Asked by the client with an Ask; Meet and Talk are also the answers,
	// which open a window.
	TypeBegin      = "begin" // N is the side
	TypeMeet       = "meet"
	TypeClass      = "class" // words of their tongue, from NPC
	TypeTeach      = "teach"
	TypeGive       = "give"
	TypeWrite      = "write" // N is 1 to print several with a press
	TypeDrop       = "drop"  // leave N of Item on the ground
	TypeTalk       = "talk"
	TypeSwap       = "swap" // N is the index of the trade
	TypeSellBook   = "sell_book"
	TypeLesson     = "lesson" // the clan teaches the player
	TypeTell       = "tell"   // the player teaches the clan
	TypeGrowHome   = "grow_home"
	TypeLeaveHome  = "leave_home"
	TypeMindHome   = "mind_home" // opens the window to improve one's own home, or to take it down
	TypeStallSet   = "stall_set"
	TypeStallBuy   = "stall_buy" // N is the index of the offer
	TypeShelfPut   = "shelf_put"
	TypeShelfTake  = "shelf_take"
	TypeShelfStudy = "shelf_study"
	TypeFactorySet = "factory_set" // N is the recipe to make, 0 to stop
	TypeNet        = "net"         // the window of a computer or phone; also the answer
	TypeNetPut     = "net_put"     // copy a book to the network
	TypeNetStudy   = "net_study"   // study Know there
	TypeNetMail    = "net_mail"    // Text for the person called To
	TypeNetMap     = "net_map"     // the whole map, from a satellite
	TypeRobotSet   = "robot_set"   // N is the job
	TypePadSet     = "pad_set"     // N is a PadStep
	TypeHubSet     = "hub_set"     // always have N of Item, 0 to forget it
	TypeGrowerSet  = "grower_set"  // N is the kind of plant
	TypeFlyTo      = "fly_to"      // take the drone to a tile
	TypeFind       = "find"        // where to get Item; also the answer
	TypeShip       = "ship"        // the window of a spaceship on the Moon; asked, it goes home
	TypeRealm      = "realm"       // which world the player is in; asked, the map of world N
	TypeRuinPick   = "ruin_pick"   // choice N in the ruin they are in
	TypeSpeak      = "speak"       // with the creature NPC, or with what is on a tile
	TypeHelp       = "help"        // give it what it wished for
	TypeHeal       = "heal"        // another player
	TypeBlink      = "blink"       // go to a tile
	TypeForm       = "form"        // take shape N
	TypePower      = "power"       // use secret Know, in its way N
	TypeAccept     = "accept"      // the invitation of To
	TypeBoard      = "board"       // a clan's requests: NPC is the side, N what is asked (game.BoardAsk...) and Count of which
	TypeTasks      = "tasks"       // those a player accepted
	TypeAttended   = "attended"    // one was paid
	TypeTown       = "town"        // a village's page, of side NPC; or a building NPC of it: N is what is asked (game.TownAsk...)
	TypeShop       = "shop"        // the window of one of its buildings
	TypeKnock      = "knock"       // at the home of NPC
	TypeWhere      = "where"       // points at NPC
	TypeSaid       = "said"        // someone of a clan said something out loud
	TypeBarn       = "barn"        // of NPC: N is what is asked, Count and TX of what; also opens its window
	TypePet        = "pet"         // of NPC: N is what is asked; also opens its window
	TypeAway       = "away"        // N is 1 when the pause menu opens and 0 when it closes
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

	Need     int   `json:"need,omitempty"`      // least power that breaks it
	NeedKind uint8 `json:"need_kind,omitempty"` // of which kind of tool
}

// Tool is what an item does as a tool. Kind: 1 pickaxe, 2 axe, 3 sword.
type Tool struct {
	Item  uint16 `json:"item"`
	Kind  uint8  `json:"kind"`
	Power int    `json:"power"`
	Fuel  uint16 `json:"fuel,omitempty"` // it only works with this in the bag
}

// PlaceableItem maps an inventory item to the tile it produces when
// placed. Sent in Welcome so the client can build its hotbar and
// placement ghost without hardcoded tables.
type PlaceableItem struct {
	Item uint16 `json:"item"`
	Tile uint16 `json:"tile"`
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
	T       string `json:"t"`
	From    string `json:"from"`
	Text    string `json:"text"`
	Foreign bool   `json:"foreign,omitempty"` // the listener doesn't speak it well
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
	Mood       uint8   `json:"mood"` // 0 hunts people, 1 runs away, 2 minds its own business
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

// ProjectileState is something in flight. Type is the kind of creature that
// shot it, 0 for a player's arrow.
type ProjectileState struct {
	ID   uint32  `json:"id"`
	Type uint8   `json:"type"`
	X    float64 `json:"x"`
	Y    float64 `json:"y"`
	VX   float64 `json:"vx"`
	VY   float64 `json:"vy"`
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
	Kinds bool      `json:"kinds,omitempty"` // Cap counts kinds of things, not every item
	Items []InvItem `json:"items"`

	Update bool `json:"update,omitempty"` // only if its window is already open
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

// Input is the client's per-tick held-key + mining state.
// MineX, MineY are in world-tile coordinates and used when Mine is true; at the
// controls of a plane and without Mine, they are where to fly.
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

	// Which way to walk, at any angle: 1000 long at full speed, less to stop
	// right on a spot. Both 0 when only the four keys count.
	AimX int `json:"vx,omitempty"`
	AimY int `json:"vy,omitempty"`
}

// Tick is the server's per-tick message to a single client.
type Tick struct {
	T           string            `json:"t"`
	Seq         uint32            `json:"seq"`
	X           float64           `json:"x"`
	Y           float64           `json:"y"`
	HP          int16             `json:"hp"` // energy
	MaxHP       int16             `json:"max_hp"`
	Sleep       uint8             `json:"sleep,omitempty"` // 1 in bed, 2 on the ground
	AttackDmg   int16             `json:"attack_dmg"`
	Chill       float64           `json:"chill,omitempty"`   // energy the cold takes per second
	Wear        uint8             `json:"wear,omitempty"`    // 0 hides, 1 furs, 2 cloth, 3 armour, 4 moon armour, 5 cloak
	Pack        uint8             `json:"pack,omitempty"`    // on their back: 0 none, 1 to 4 by size
	Torch       bool              `json:"torch,omitempty"`   // in hand and lit
	Brave       bool              `json:"brave,omitempty"`   // an elixir is at work
	Plays       bool              `json:"plays,omitempty"`   // an instrument
	Bag         int               `json:"bag"`               // how much fits
	Speed       float64           `json:"speed,omitempty"`   // effective speed incl. mount (M21)
	Vehicle     uint8             `json:"vehicle,omitempty"` // own mount type (M21)
	TimeOfDay   float64           `json:"tod"`               // 0..1 day cycle, 0=midnight (M25)
	Others      []OtherState      `json:"others"`
	Mobs        []MobState        `json:"mobs"`
	Animals     []AnimalState     `json:"animals,omitempty"`
	NPCs        []NPCState        `json:"npcs,omitempty"` // those around
	GroundItems []GroundItemState `json:"ground_items"`
	Projectiles []ProjectileState `json:"projectiles,omitempty"`
	Robots      []RobotState      `json:"robots,omitempty"`
	Pets        []PetState        `json:"pets,omitempty"`
	Hands       []HandState       `json:"hands,omitempty"`
	Charge      int               `json:"charge,omitempty"` // of the electric car, in percent plus 1; 0 without one
	Patch       bool              `json:"patch,omitempty"`  // a medicine patch is at work
	Nano        int               `json:"nano,omitempty"`   // hours left of the nanobots
	Auto        bool              `json:"auto,omitempty"`   // the drone is flying by itself
	Translated  bool              `json:"tr,omitempty"`     // the assistant is translating
	Air         int               `json:"air,omitempty"`    // in the suit, in percent plus 1; 0 where there is air
}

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
	Side    uint8   `json:"side,omitempty"`
	Wear    uint8   `json:"wear,omitempty"`
	Pack    uint8   `json:"pack,omitempty"`
	Torch   bool    `json:"torch,omitempty"`
	Brave   bool    `json:"brave,omitempty"`
	Plays   bool    `json:"plays,omitempty"`
	Host    string  `json:"host,omitempty"` // whose ship they are on
	Away    bool    `json:"away,omitempty"` // has the pause menu open
	Light   bool    `json:"li,omitempty"`   // enlightened, whatever they look like
	Form    uint8   `json:"form,omitempty"`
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

// ItemCount is some of an item.
type ItemCount struct {
	Item  uint16 `json:"item"`
	Count int    `json:"count"`
}

// Recipe turns In into Out. IDs are stable. Know is what must be known and At
// the station that must be close (game.Station).
type Recipe struct {
	ID   uint8       `json:"id"`
	Know uint8       `json:"know"`
	At   uint8       `json:"at,omitempty"`
	In   []ItemCount `json:"in"`
	Out  ItemCount   `json:"out"`

	Factory bool `json:"factory,omitempty"` // a factory can make it
}

// Knowledge is one node of the tree of what can be learned.
type Knowledge struct {
	ID       uint8      `json:"id"`
	Era      int        `json:"era"`
	Name     string     `json:"name"`
	Book     bool       `json:"book,omitempty"` // only a book can teach it
	From     uint8      `json:"from,omitempty"` // only this kind of Landmark teaches it
	Text     string     `json:"text"`
	Needs    []int      `json:"needs"`
	Practice []Practice `json:"practice"`
}

// Practice is something to do N times.
type Practice struct {
	Key  string `json:"key"`
	N    int    `json:"n"`
	Text string `json:"text"`
}

// Vehicle: Goes is 0 on land, 1 on shallow water, 2 on any water, 3 in the air.
type Vehicle struct {
	Type  uint8   `json:"type"`
	Item  uint16  `json:"item"`
	Mult  float64 `json:"mult"`
	Goes  uint8   `json:"goes,omitempty"`
	Seats int     `json:"seats,omitempty"` // for friends
}

// Welcome is sent once on connect with everything that doesn't change while
// playing, and what the client needs for local prediction.
type Welcome struct {
	T       string  `json:"t"`
	ID      string  `json:"id"`
	Name    string  `json:"name"`
	Version string  `json:"version"`  // of the server
	Look    string  `json:"look"`     // character look code (game.ValidLook)
	NewLook bool    `json:"new_look"` // no look chosen yet: open the creator
	Began   bool    `json:"began"`    // false: still has to choose a side
	Side    uint8   `json:"side"`
	X       float64 `json:"x"`
	Y       float64 `json:"y"`
	Speed   float64 `json:"speed"`
	TickMS  int     `json:"tick_ms"`
	WorldW  float64 `json:"world_w"`
	WorldH  float64 `json:"world_h"`

	ChunkSize int     `json:"chunk_size"`
	TileSize  int     `json:"tile_size"`
	MapCW     int     `json:"map_cw"`
	MapCH     int     `json:"map_ch"`
	PlayerW   float64 `json:"player_w"`
	PlayerH   float64 `json:"player_h"`

	SolidTiles     []uint16        `json:"solid_tiles"`
	Boulders       []uint16        `json:"boulders"` // solid, but not for riders
	MineableTiles  []MineableTile  `json:"mineable_tiles"`
	PlaceableItems []PlaceableItem `json:"placeable_items"`
	Recipes        []Recipe        `json:"recipes"`
	Tools          []Tool          `json:"tools"`
	Vehicles       []Vehicle       `json:"vehicles"`
	Knowledge      []Knowledge     `json:"knowledge"`
	Eras           []string        `json:"eras"`  // 0 is empty
	Books          uint16          `json:"books"` // a book's item is this plus what it teaches
	BookCost       []ItemCount     `json:"book_cost"`
	PrintCost      []ItemCount     `json:"print_cost"` // for PrintCopies books
	PrintCopies    int             `json:"print_copies"`
	Food           []ItemCount     `json:"food"`     // Count is the energy it gives
	Worths         map[int]float64 `json:"worths"`   // of each thing, in coins
	Personal       []uint16        `json:"personal"` // items that take no place in the bag
	Crops          []Crop          `json:"crops"`

	MobTypes    []MobTypeInfo    `json:"mob_types"`
	AnimalTypes []AnimalTypeInfo `json:"animal_types"`
	MineRange   float64          `json:"mine_range"`
	FireRadius  float64          `json:"fire_radius"`

	Camps  [][2]int   `json:"camps"`  // each clan's bonfire, by side
	Builds []Build    `json:"builds"` // homes standing now
	NPCs   []NPCInfo  `json:"npcs"`
	Places []Landmark `json:"places"` // by ID
	Heard  []int      `json:"heard"`

	// Overview is the land for the map window: one letter per square of
	// MapCell tiles, row by row. Seen has a bit per chunk already visited.
	Overview string `json:"overview"`
	MapCell  int    `json:"map_cell"`
	Seen     []byte `json:"seen"` // base64
}

// Landmark is somewhere worth finding: 1 the mountain people's village, 2 the
// forest people's, 3 the dragon's lair. Half is how far it reaches.
type Landmark struct {
	Kind uint8 `json:"kind"`
	Side uint8 `json:"side"`
	TX   int   `json:"tx"`
	TY   int   `json:"ty"`
	Half int   `json:"half"`
}

// Survey is some chunks of the map up close.
type Survey struct {
	T      string        `json:"t"`
	Chunks []SurveyChunk `json:"chunks"`
}

// SurveyChunk is a chunk, counted row by row, with a letter for each tile.
type SurveyChunk struct {
	I     int    `json:"i"`
	Cells string `json:"cells"`
}

// Mine says which floor of which mine the player is on. Level 0 is outside.
type Mine struct {
	T      string `json:"t"`
	ID     int    `json:"id,omitempty"`
	Owner  string `json:"owner,omitempty"`
	Level  int    `json:"level"`
	Levels int    `json:"levels,omitempty"`
	Danger int    `json:"danger,omitempty"`
	Locked bool   `json:"locked,omitempty"` // someone else's land: nothing to dig
	Says   string `json:"says,omitempty"`   // how dangerous, in words
}

// Mines lists every mine. Row is the first row of chunks below the map.
type Mines struct {
	T     string     `json:"t"`
	Row   int        `json:"row"`
	Mines []MineSpot `json:"mines"`
}

// MineSpot is a mine's entrance, in tiles, and the rectangle below the map
// that holds its floors.
type MineSpot struct {
	ID    int    `json:"id"`
	Owner string `json:"owner"`
	TX    int    `json:"tx"`
	TY    int    `json:"ty"`
	X     int    `json:"x"`
	Y     int    `json:"y"`
	W     int    `json:"w"`
	H     int    `json:"h"`
}

// Heard lists the places a player knows about, by ID.
type Heard struct {
	T      string `json:"t"`
	Places []int  `json:"places"`
}

// Effect is something that lasts a moment: "fuse" (N is how long, in ms),
// "boom", "firework" (N picks its colours), "shot" or "heal".
type Effect struct {
	T    string  `json:"t"`
	Kind string  `json:"kind"`
	X    float64 `json:"x"`
	Y    float64 `json:"y"`
	N    int     `json:"n,omitempty"`
	X2   float64 `json:"x2,omitempty"` // of what goes from one place to another
	Y2   float64 `json:"y2,omitempty"`
}

// Seen is Welcome.Seen again, after a look through a spyglass.
type Seen struct {
	T    string `json:"t"`
	Seen []byte `json:"seen"`
}

// Shelf opens the window of a bookcase.
type Shelf struct {
	T     string      `json:"t"`
	TX    int         `json:"tx"`
	TY    int         `json:"ty"`
	Owner string      `json:"owner"`
	Mine  bool        `json:"mine,omitempty"`
	Books []ShelfBook `json:"books"`
}

// ShelfBook says how many copies there are and whether the reader already
// knows it or could learn it now.
type ShelfBook struct {
	Know  uint8 `json:"know"`
	N     int   `json:"n"`
	Known bool  `json:"known,omitempty"`
	Ready bool  `json:"ready,omitempty"`
}

// Zone is land with rules. Type: 1 a camp, 3 someone's. Bounds inclusive.
type Zone struct {
	Type  uint8  `json:"type"`
	MinTX int    `json:"min_tx"`
	MinTY int    `json:"min_ty"`
	MaxTX int    `json:"max_tx"`
	MaxTY int    `json:"max_ty"`
	Owner string `json:"owner,omitempty"`
}

const (
	BuildHome = 1 // a player's; Level is its size
	BuildClan = 2 // of the clan; Level is the clan's era
	BuildFolk = 3 // of another people; Level is the kind of their Landmark
	BuildFarm = 4 // on the land of a home; Level is its kind (game.Barn...)
	BuildTown = 5 // of a village; Level is its kind (game.Venue...)
)

// Build is a home on the map. Zone is the land around a player's.
type Build struct {
	T     string `json:"t"`
	ID    int    `json:"id"`
	Kind  uint8  `json:"kind"`
	Level int    `json:"level"`
	Owner string `json:"owner,omitempty"`
	TX    int    `json:"tx"`
	TY    int    `json:"ty"`
	W     int    `json:"w"`
	H     int    `json:"h"`
	Zone  *Zone  `json:"zone,omitempty"`
	Gone  bool   `json:"gone,omitempty"`

	// Those of a village.
	Name string `json:"name,omitempty"` // on the sign
	Era  int    `json:"era,omitempty"`
	Done int    `json:"done,omitempty"` // percent; it is a site until 100
}

// Know is all that a player knows and has practiced.
type Know struct {
	T      string         `json:"t"`
	Era    int            `json:"era"`
	Known  []int          `json:"known"`
	Did    map[string]int `json:"did"`
	Tongue int            `json:"tongue"` // of the other side, in percent
}

// How something was learned.
const (
	LearnedAlone         = 0
	LearnedFromSomeone   = 1
	LearnedFromBook      = 2
	LearnedFromLightning = 3
)

// Learned is news: the player knows one more thing.
type Learned struct {
	T    string `json:"t"`
	Know uint8  `json:"know"`
	How  uint8  `json:"how"`
	From string `json:"from,omitempty"`
}

// Meet opens the window about another player.
type Meet struct {
	T     string       `json:"t"`
	ID    string       `json:"id"`
	Name  string       `json:"name"`
	Era   int          `json:"era"`
	Teach []TeachOffer `json:"teach"`
	Apart bool         `json:"apart,omitempty"` // no tongue in common
}

// TeachOffer is something the other person doesn't know. Ready: they can
// understand it already.
type TeachOffer struct {
	Know  uint8 `json:"know"`
	Book  bool  `json:"book,omitempty"`
	Ready bool  `json:"ready,omitempty"`
}

// Gave tells who handed what to the player.
type Gave struct {
	T     string `json:"t"`
	From  string `json:"from"`
	Item  uint16 `json:"item"`
	Count int    `json:"count"`
}

// NPCInfo is what never changes about someone of a clan.
type NPCInfo struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
	Role uint8  `json:"role"`
	Side uint8  `json:"side"`
}

// NPCState is where someone of a clan is. Face: 0 down, 1 up, 2 left, 3 right.
type NPCState struct {
	ID     int     `json:"id"`
	X      float64 `json:"x"`
	Y      float64 `json:"y"`
	Face   uint8   `json:"d,omitempty"`
	Walks  bool    `json:"w,omitempty"`
	Inside bool    `json:"in,omitempty"`
	Do     uint8   `json:"do,omitempty"` // what they are at (game.Do...)
}

// Said is a line over someone's head.
type Said struct {
	T    string `json:"t"`
	NPC  int    `json:"npc"`
	Text string `json:"text"`
}

// Where points a player at someone they were looking for.
type Where struct {
	T   string `json:"t"`
	NPC int    `json:"npc"`
}

// Need is something a site still takes.
type Need struct {
	Item  uint16 `json:"item"`
	Count int    `json:"count"`
	Got   int    `json:"got"`
}

// Good is something a shop sells. Stock is for what its owner put there.
type Good struct {
	Item  uint16    `json:"item"`
	Left  int       `json:"left"`
	Price ItemCount `json:"price"` // of one
	Each  float64   `json:"each"`  // the same before rounding: of n, it is n times this, rounded up
	Stock bool      `json:"stock,omitempty"`
}

// Service is something done for a player once a day.
type Service struct {
	Price ItemCount `json:"price"`
	Done  bool      `json:"done,omitempty"` // today
	Know  uint8     `json:"know,omitempty"` // what the class is about
}

// Shop is the window of a building of a village, or of the site of one.
type Shop struct {
	T      string   `json:"t"`
	ID     int      `json:"id"`
	Gone   bool     `json:"gone,omitempty"` // close the window: it's ready
	Kind   uint8    `json:"kind"`
	Side   uint8    `json:"side"`
	Era    int      `json:"era"`
	TX     int      `json:"tx"`
	TY     int      `json:"ty"`
	Name   string   `json:"name"` // on the sign
	What   string   `json:"what"` // with the article
	Built  bool     `json:"built"`
	Needs  []Need   `json:"needs,omitempty"`
	Helped []string `json:"helped,omitempty"`

	NPC   int    `json:"npc,omitempty"` // who keeps it
	Says  string `json:"says,omitempty"`
	Open  bool   `json:"open"`
	Hours string `json:"hours"`
	Goods []Good `json:"goods,omitempty"`

	Left   int     `json:"left,omitempty"` // coins a market still has for the player today
	Cap    int     `json:"cap,omitempty"`
	Resale float64 `json:"resale,omitempty"` // the part of a thing's worth it pays

	Serve *Service `json:"serve,omitempty"`
	Teach *Service `json:"teach,omitempty"`
	Round *Service `json:"round,omitempty"`
	Books []int    `json:"books,omitempty"` // to be read there
	Read  bool     `json:"read,omitempty"`  // one today already

	Owner string `json:"owner"`
	Mine  bool   `json:"mine,omitempty"`
	Price int    `json:"price"`          // percent
	Asks  int    `json:"asks,omitempty"` // coins, if it can be bought
	Till  int    `json:"till,omitempty"`
	Value int    `json:"value,omitempty"`
	Ask   int    `json:"ask,omitempty"`
	Week  []int  `json:"week,omitempty"`
	Today int    `json:"today,omitempty"`
}

// TownShop is a building in the page of a village.
type TownShop struct {
	ID    int    `json:"id"`
	Kind  uint8  `json:"kind"`
	Name  string `json:"name"`
	Owner string `json:"owner"`
	Mine  bool   `json:"mine,omitempty"`
	Price int    `json:"price"`
	Asks  int    `json:"asks,omitempty"`
	Done  int    `json:"done"`
	Hours string `json:"hours"`
	TX    int    `json:"tx"`
	TY    int    `json:"ty"`
	Till  int    `json:"till,omitempty"`
	Value int    `json:"value,omitempty"`
	Ask   int    `json:"ask,omitempty"`
	Week  []int  `json:"week,omitempty"`
	Today int    `json:"today,omitempty"`
}

// TownPlan is a building someone could open.
type TownPlan struct {
	Kind  uint8  `json:"kind"`
	Name  string `json:"name"`
	Price int    `json:"price"`
}

// TownPerson is one of the villagers, and what they are doing.
type TownPerson struct {
	NPC  int    `json:"npc"`
	Name string `json:"name"`
	Role string `json:"role"`
	Does string `json:"does"`
}

// Town is the page of a village.
type Town struct {
	T      string       `json:"t"`
	Side   uint8        `json:"side"`
	Coin   bool         `json:"coin,omitempty"` // they know money: buildings can be bought
	Owned  int          `json:"owned"`
	Most   int          `json:"most"`
	Shops  []TownShop   `json:"shops,omitempty"`
	Found  []TownPlan   `json:"found,omitempty"`
	People []TownPerson `json:"people,omitempty"`
}

// Talk opens a conversation with someone of a clan.
type Talk struct {
	T     string   `json:"t"`
	NPC   int      `json:"npc"`
	Name  string   `json:"name"`
	Role  string   `json:"role"`
	Says  string   `json:"says"`
	Era   int      `json:"era"`            // of the clan
	Folk  uint8    `json:"folk,omitempty"` // the kind of their Landmark, outside the clans
	Swaps []Swap   `json:"swaps,omitempty"`
	Learn []Lesson `json:"learn,omitempty"` // what they can teach
	Tell  []Lesson `json:"tell,omitempty"`  // what the player can teach them

	Tongue *Tongue `json:"tongue,omitempty"` // when it isn't one the player speaks well
}

// Tongue is how much a player understands of what someone says.
type Tongue struct {
	Knows    int        `json:"knows"`    // percent
	Explains bool       `json:"explains"` // enough to teach and be taught
	Side     uint8      `json:"side"`
	Class    *ItemCount `json:"class,omitempty"` // the price of today's class
	Done     bool       `json:"done,omitempty"`  // already had it
}

// Swap: they give Give for Want.
type Swap struct {
	Give ItemCount `json:"give"`
	Want ItemCount `json:"want"`
}

// Lesson is something one side knows and the other doesn't.
type Lesson struct {
	Know  uint8     `json:"know"`
	Price ItemCount `json:"price"`
	Ready bool      `json:"ready,omitempty"`
	Book  bool      `json:"book,omitempty"`
}

// Home opens the window of the player's own home. Next is empty at the last
// level.
type Home struct {
	T     string      `json:"t"`
	Level int         `json:"level"`
	Name  string      `json:"name"`
	Next  string      `json:"next,omitempty"`
	Know  uint8       `json:"know,omitempty"`
	Cost  []ItemCount `json:"cost,omitempty"`
	Chest []ItemCount `json:"chest,omitempty"` // how much of Cost is in the chest at home
}

// Stall opens a stall. The owner also gets its ChestState.
type Stall struct {
	T      string       `json:"t"`
	TX     int          `json:"tx"`
	TY     int          `json:"ty"`
	Owner  string       `json:"owner"`
	Mine   bool         `json:"mine,omitempty"`
	Offers []StallOffer `json:"offers"`
}

// StallOffer: the stall gives Give for Want. Left is how many times there is
// stock for.
type StallOffer struct {
	Give ItemCount `json:"give"`
	Want ItemCount `json:"want"`
	Left int       `json:"left"`
}

// Factory opens a factory for its owner, who also gets its ChestState. Update:
// only if its window is already open.
type Factory struct {
	T      string `json:"t"`
	TX     int    `json:"tx"`
	TY     int    `json:"ty"`
	Make   uint8  `json:"make"` // recipe
	Fuel   int    `json:"fuel"` // batches left before the next coal
	On     bool   `json:"on"`
	Batch  int    `json:"batch"`           // seconds each takes
	Times  int    `json:"times"`           // how many times the recipe's yield it gives
	Power  bool   `json:"power,omitempty"` // has electricity, and needs no coal
	Well   bool   `json:"well,omitempty"`  // it is an oil well: nothing to choose
	Update bool   `json:"update,omitempty"`
}

// Wire opens a telegraph: who can be reached with it.
type Wire struct {
	T      string       `json:"t"`
	TX     int          `json:"tx"`
	TY     int          `json:"ty"`
	People []WirePerson `json:"people"`
}

type WirePerson struct {
	NPC  int    `json:"npc"`
	Name string `json:"name"`
	Role string `json:"role"`
	Side uint8  `json:"side"`
}

// Fainted says the player ran out of energy and where they woke up. Lost:
// part of what they carried stayed behind.
type Fainted struct {
	T     string `json:"t"`
	Where string `json:"where"`
	Lost  bool   `json:"lost,omitempty"`
}

// Ask is any of the client's requests that open or use a window. Only the
// fields that matter to the type are set.
type Ask struct {
	T      string       `json:"t"`
	NPC    int          `json:"npc"`
	To     string       `json:"to"` // ID of another player
	Know   uint8        `json:"know"`
	Item   uint16       `json:"item"`
	N      int          `json:"n"`
	Count  int          `json:"count"`
	TX     int          `json:"tx"`
	TY     int          `json:"ty"`
	Offers []StallOffer `json:"offers"`
	List   []int        `json:"list"`
	Text   string       `json:"text"`
}

// How a request stands for a player.
const (
	RequestOpen = 0
	RequestMine = 1
	RequestDone = 2 // today
)

// Request is something a clan asks for. Kind is one of the game.Request kinds.
// What to bring is counted by the client, from the bag.
type Request struct {
	ID    int         `json:"id"`
	Side  uint8       `json:"side"`
	Who   string      `json:"who"`
	Kind  uint8       `json:"kind"`
	Item  uint16      `json:"item,omitempty"`
	Mob   uint8       `json:"mob,omitempty"`
	Key   string      `json:"key,omitempty"`
	N     int         `json:"n"`
	Have  int         `json:"have,omitempty"`
	Hard  bool        `json:"hard,omitempty"`
	Pay   []ItemCount `json:"pay"`
	State uint8       `json:"state,omitempty"`
	Says  string      `json:"says,omitempty"`
}

type Board struct {
	T      string    `json:"t"`
	Side   uint8     `json:"side"`
	Most   int       `json:"most"` // at once
	Helped int       `json:"helped"`
	Bonus  int       `json:"bonus"` // how many until the pay is double
	List   []Request `json:"list"`
}

type Tasks struct {
	T    string    `json:"t"`
	List []Request `json:"list"`
}

type Attended struct {
	T   string      `json:"t"`
	Who string      `json:"who"`
	Pay []ItemCount `json:"pay"`
}

// HandState is someone who works on a farm nearby.
type HandState struct {
	ID    int     `json:"id"`
	Barn  int     `json:"barn"` // where they live
	Name  string  `json:"name"`
	Look  string  `json:"look"`
	X     float64 `json:"x"`
	Y     float64 `json:"y"`
	Job   uint8   `json:"job,omitempty"`
	Busy  bool    `json:"busy,omitempty"` // at TX, TY
	TX    int     `json:"tx,omitempty"`
	TY    int     `json:"ty,omitempty"`
	Waits bool    `json:"waits,omitempty"` // to be paid
	Mine  bool    `json:"mine,omitempty"`
}

// HandInfo is the same person in the window of a lodging.
type HandInfo struct {
	ID    int    `json:"id,omitempty"`
	Name  string `json:"name"`
	Look  string `json:"look"`
	Job   uint8  `json:"job,omitempty"`
	State uint8  `json:"state,omitempty"` // see game.RobotIdle and game.HandUnpaid
}

// Barn opens a farm building. What it holds comes in a chest message, unless it
// is Far.
type Barn struct {
	T    string `json:"t"`
	ID   int    `json:"id"`
	Kind uint8  `json:"kind"`
	TX   int    `json:"tx"`
	TY   int    `json:"ty"`
	Far  bool   `json:"far,omitempty"`

	Stock int  `json:"stock,omitempty"` // animals
	Room  int  `json:"room,omitempty"`
	Meal  int  `json:"meal,omitempty"` // grains a day for all
	Fed   bool `json:"fed,omitempty"`  // today
	Brood int  `json:"brood,omitempty"`

	Beds    int        `json:"beds,omitempty"`
	Coins   int        `json:"coins,omitempty"` // a day's pay
	Food    int        `json:"food,omitempty"`  // or this much energy
	Granary bool       `json:"granary,omitempty"`
	Crew    []HandInfo `json:"crew,omitempty"`
	Seekers []HandInfo `json:"seekers,omitempty"`
}

// PetState is someone's dog or cat nearby.
type PetState struct {
	ID   int     `json:"id"`
	Kind uint8   `json:"kind"` // 1 dog, 2 cat
	Coat uint8   `json:"coat,omitempty"`
	Name string  `json:"name"`
	X    float64 `json:"x"`
	Y    float64 `json:"y"`
	How  uint8   `json:"how,omitempty"` // 1 sits, 2 sleeps, 3 noticed something
	Mine bool    `json:"mine,omitempty"`

	Along bool `json:"along,omitempty"` // out with its owner: never in the way of a click
}

// Pet opens the window of the player's own pet.
type Pet struct {
	T     string   `json:"t"`
	ID    int      `json:"id"`
	Kind  uint8    `json:"kind"`
	Coat  uint8    `json:"coat"`
	Name  string   `json:"name"`
	Love  int      `json:"love"` // up to 100
	Stays bool     `json:"stays,omitempty"`
	Fed   bool     `json:"fed,omitempty"` // today
	Bite  int      `json:"bite,omitempty"`
	Eats  []uint16 `json:"eats"`
	Says  string   `json:"says,omitempty"`
}

// RobotState is a robot away from its base, or on it.
type RobotState struct {
	ID   int     `json:"id"` // its base's TY*100000+TX
	X    float64 `json:"x"`
	Y    float64 `json:"y"`
	Job  uint8   `json:"job,omitempty"`
	Busy bool    `json:"busy,omitempty"` // working on something right there
	Off  bool    `json:"off,omitempty"`  // without power
	Name string  `json:"name,omitempty"` // of an android
}

// Robot opens the base of a robot. Its goods come as a ChestState.
type Robot struct {
	T     string `json:"t"`
	TX    int    `json:"tx"`
	TY    int    `json:"ty"`
	Job   uint8  `json:"job"`
	State uint8  `json:"state"` // see game.Robot

	// Of an android.
	Name  string   `json:"name,omitempty"`
	Want  uint16   `json:"want,omitempty"`
	Count int      `json:"count,omitempty"`
	Can   []uint16 `json:"can,omitempty"` // what it knows how to fetch
}

// Hub opens an automation hub. Its goods come as a ChestState.
type Hub struct {
	T      string     `json:"t"`
	TX     int        `json:"tx"`
	TY     int        `json:"ty"`
	On     bool       `json:"on"`
	Max    int        `json:"max"`  // orders
	Most   int        `json:"most"` // of each thing
	Orders []HubOrder `json:"orders"`
	Can    []uint16   `json:"can"` // what androids can bring
	Update bool       `json:"update,omitempty"`
}

// HubOrder is something that should never run out.
type HubOrder struct {
	Item  uint16   `json:"item"`
	N     int      `json:"n"`
	Have  int      `json:"have"`
	State uint8    `json:"state"` // see game.Order
	Lack  []uint16 `json:"lack,omitempty"`
	Need  uint8    `json:"need,omitempty"` // a station
}

// Grower opens a garden on shelves. Its goods come as a ChestState.
type Grower struct {
	T      string `json:"t"`
	TX     int    `json:"tx"`
	TY     int    `json:"ty"`
	On     bool   `json:"on"`
	Kind   int    `json:"kind"` // of plant, plus 1; 0 for none
	Left   int    `json:"left"` // seconds
	Secs   []int  `json:"secs"` // that a harvest takes, by kind
	Times  int    `json:"times"`
	Update bool   `json:"update,omitempty"`
}

// Kinds of FindSpot.
const (
	FindOwn    = 1 // in the player's own containers
	FindWild   = 2
	FindBeast  = 3 // N is its type
	FindPerson = 4 // of a clan or a village, who trades it
	FindStall  = 5
)

// Find is where the assistant says an item is, the best first.
type Find struct {
	T     string     `json:"t"`
	Item  uint16     `json:"item"`
	Spots []FindSpot `json:"spots"`
}

type FindSpot struct {
	Kind uint8   `json:"kind"`
	X    float64 `json:"x"`
	Y    float64 `json:"y"`
	N    int     `json:"n,omitempty"`
	Who  string  `json:"who,omitempty"`
}

// Steps of PadSet. The ones from PadSky on launch the rocket, with a satellite
// of that kind or something for the clouds.
const (
	PadRocket    = 1
	PadFuel      = 2
	PadSatellite = 3
	PadSky       = 11 // a satellite that watches the weather
	PadMap       = 12 // one that watches the land
	PadTalk      = 13 // one that passes signals on
	PadRain      = 14
	PadClear     = 15

	PadShip = 4
	PadMoon = 21 // everyone beside the spaceship goes
	PadBack = 22 // call an empty one from the Moon
	PadHome = 23 // only inside the server: it is on its way back
)

// Pad opens a launch pad.
type Pad struct {
	T         string  `json:"t"`
	TX        int     `json:"tx"`
	TY        int     `json:"ty"`
	Rocket    bool    `json:"rocket,omitempty"`
	Satellite bool    `json:"satellite,omitempty"`
	Fuel      int     `json:"fuel"`
	Needs     int     `json:"needs"` // fuel to launch
	Count     bool    `json:"count,omitempty"`
	Sky       []Orbit `json:"sky"`
	Ship      bool    `json:"ship,omitempty"`
	Gone      bool    `json:"gone,omitempty"` // the ship is on the Moon
}

// Orbit is a satellite at work. Kind is a PadSet step.
type Orbit struct {
	Kind uint8  `json:"kind"`
	By   string `json:"by"`
	Days int    `json:"days"`
}

// Net is what the window of a computer or phone shows.
type Net struct {
	T       string       `json:"t"`
	Online  bool         `json:"online"`
	Phone   bool         `json:"phone,omitempty"`
	Things  []NetThing   `json:"things"`
	Library []NetBook    `json:"library"`
	Mail    []NetLetter  `json:"mail"`
	People  []string     `json:"people"` // who can get mail
	Clans   []WirePerson `json:"clans"`
	Market  []Stall      `json:"market"`
	Sky     []Orbit      `json:"sky"`
	Weather []NetSpell   `json:"weather,omitempty"` // now and next; needs a satellite
	Map     bool         `json:"map,omitempty"`     // there is still map to download
	Helper  bool         `json:"helper,omitempty"`  // there is an assistant to ask
	Can     []uint16     `json:"can,omitempty"`     // what androids know how to fetch
}

// Kinds of NetThing.
const (
	ThingFactory = 1
	ThingWell    = 2
	ThingRobot   = 3
	ThingStall   = 4
	ThingField   = 5
	ThingHub     = 6 // N orders in hand, of Of
	ThingGrower  = 7 // Make is the kind of plant plus 1
)

// NetThing is something of the player's, seen from afar.
type NetThing struct {
	Kind  uint8  `json:"kind"`
	TX    int    `json:"tx"`
	TY    int    `json:"ty"`
	On    bool   `json:"on,omitempty"`
	Make  uint8  `json:"make,omitempty"`  // recipe of a factory
	Job   uint8  `json:"job,omitempty"`   // of a robot
	State uint8  `json:"state,omitempty"` // of a robot
	N     int    `json:"n"`               // things inside, or ripe plants
	Of    int    `json:"of,omitempty"`    // how many fit, or plants in all
	Dry   int    `json:"dry,omitempty"`   // plants
	Name  string `json:"name,omitempty"`  // of an android
	Want  uint16 `json:"want,omitempty"`  // by an android
	Count int    `json:"count,omitempty"`
}

// NetBook is something anyone can study on the network.
type NetBook struct {
	Know  uint8  `json:"know"`
	By    string `json:"by"`
	Known bool   `json:"known,omitempty"`
	Ready bool   `json:"ready,omitempty"`
}

// NetLetter is a message left for the player.
type NetLetter struct {
	From    string `json:"from"`
	Text    string `json:"text"`
	Ago     int    `json:"ago"` // days
	Foreign bool   `json:"foreign,omitempty"`
}

// NetSpell is a stretch of weather that starts in In hours.
type NetSpell struct {
	Kind uint8 `json:"kind"`
	In   int   `json:"in"`
}

// GPS tells where people are.
type GPS struct {
	T      string   `json:"t"`
	People []GPSDot `json:"people"`
}

type GPSDot struct {
	Name string  `json:"name"`
	X    float64 `json:"x"`
	Y    float64 `json:"y"`
}

// Voyage takes the player to another world, through the stars.
type Voyage struct {
	T  string `json:"t"`
	To uint8  `json:"to"` // 0 the Earth, 1 the Moon, 2 the abyss, 3 the heart of the Earth, 4 the garden
}

// Ship opens a spaceship that is on the Moon.
type Ship struct {
	T     string `json:"t"`
	TX    int    `json:"tx"`
	TY    int    `json:"ty"`
	Owner string `json:"owner"`
	Mine  bool   `json:"mine,omitempty"` // they may take it home
	Count bool   `json:"count,omitempty"`
}

// Kinds of RealmMark. Those below MarkField are the temples, by number.
const (
	MarkField  = 20
	MarkTablet = 21
	MarkPortal = 22
)

// Realm says which world the player is in. Cells has a letter for each of its
// tiles, sent only once.
type Realm struct {
	T     string      `json:"t"`
	Kind  uint8       `json:"kind"`
	Name  string      `json:"name"`
	Show  bool        `json:"show,omitempty"` // only its map: they aren't there
	X     int         `json:"x,omitempty"`
	Y     int         `json:"y,omitempty"`
	W     int         `json:"w,omitempty"`
	H     int         `json:"h,omitempty"`
	Cells string      `json:"cells,omitempty"`
	Marks []RealmMark `json:"marks,omitempty"`
}

type RealmMark struct {
	Kind uint8 `json:"kind"`
	TX   int   `json:"tx"`
	TY   int   `json:"ty"`
	Done bool  `json:"done,omitempty"`
}

// Ruin is what a player sees in a temple: 1 memory, 2 light, 3 word, 4 weight,
// 5 silence, 6 mercy, 7 the great temple, 8 a tablet. Quiet ones only refresh
// a window that is open.
type Ruin struct {
	T       string       `json:"t"`
	Kind    uint8        `json:"kind"`
	Name    string       `json:"name"`
	Lines   []string     `json:"lines"`
	Marks   []int        `json:"marks,omitempty"`
	Words   []string     `json:"words,omitempty"`
	N       int          `json:"n"`
	Of      int          `json:"of,omitempty"`
	Choices []RuinChoice `json:"choices,omitempty"`
	Done    bool         `json:"done,omitempty"`
	Quiet   bool         `json:"quiet,omitempty"`
}

type RuinChoice struct {
	Text  string `json:"text"`
	Item  uint16 `json:"item,omitempty"`
	Count int    `json:"count,omitempty"`
	Off   bool   `json:"off,omitempty"`
}

// Soul is a conversation with something that isn't a person. Wish: 1 to be
// healed, 2 food, 3 company, 4 water, 5 fertilizer.
type Soul struct {
	T    string     `json:"t"`
	Mob  uint32     `json:"mob,omitempty"`
	TX   int        `json:"tx,omitempty"`
	TY   int        `json:"ty,omitempty"`
	Kind uint8      `json:"kind,omitempty"` // of creature; from 200 on, the voice of a world
	Form uint8      `json:"form,omitempty"`
	Name string     `json:"name"`
	Says string     `json:"says"`
	Tip  string     `json:"tip,omitempty"`
	Wish uint8      `json:"wish,omitempty"`
	Asks string     `json:"asks,omitempty"`
	Item *ItemCount `json:"item,omitempty"`
	HP   int16      `json:"hp,omitempty"`
	Max  int16      `json:"max,omitempty"`
	Done bool       `json:"done,omitempty"` // helped already
}

type Invite struct {
	T    string `json:"t"`
	From string `json:"from"`
	Name string `json:"name"`
}

// Light is how someone enlightened is doing. Next is how many are left to help
// before another hidden world opens, 0 if all did.
type Light struct {
	T       string       `json:"t"`
	New     bool         `json:"new,omitempty"`
	Form    uint8        `json:"form"`
	Helped  int          `json:"helped"`
	Next    int          `json:"next,omitempty"`
	Secrets int          `json:"secrets"` // a bit for each
	Sky     bool         `json:"sky,omitempty"`
	Portals []PortalSpot `json:"portals,omitempty"`
}

type PortalSpot struct {
	Realm uint8  `json:"realm"`
	Name  string `json:"name"`
	TX    int    `json:"tx"`
	TY    int    `json:"ty"`
}

type Secret struct {
	T    string `json:"t"`
	ID   int    `json:"id"`
	Says string `json:"says"`
	Have int    `json:"have"`
	Of   int    `json:"of"`
}
