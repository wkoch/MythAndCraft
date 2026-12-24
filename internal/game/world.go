package game

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"math"
	"strings"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/store"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// VisRadius — chunks around the player that are considered visible
// for both terrain shipping and other-player snapshots.
const VisRadius = 2

// PlayerSize — AABB side in pixels.
const PlayerSize = 24.0

// Mining reach from player center to tile center (pixels).
const (
	MineRange   = 96.0
	mineRangeSq = MineRange * MineRange
)

// Config holds tunable world parameters.
type Config struct {
	TickRate time.Duration
	Speed    float64
	Seed     int64
	MapCW    int
	MapCH    int
}

// PlayerPersistInterval — how many world ticks between snapshotting
// every named player to the persister. At 20Hz this is 10s.
const PlayerPersistInterval = 200

// World is the authoritative simulation.
type World struct {
	cfg       Config
	tmap      *tilemap.Map
	commands  chan command
	players   map[string]*Player
	nextID    int
	tickCount uint64

	// Calendar and weather (day.go, weather.go). clock counts ticks from the
	// midnight before day 1 and is saved, so the date survives restarts.
	clock        uint64
	weather      Weather
	weatherUntil uint64
	bolts        []bolt

	persister *Persister

	mobs      map[uint32]*Mob
	nextMobID uint32

	ground       map[uint32]*GroundItem
	nextGroundID uint32

	projectiles      map[uint32]*Projectile
	nextProjectileID uint32

	containers map[ContainerKey]*Container
	crops      map[CropKey]*Crop

	animals      map[uint32]*Animal
	nextAnimalID uint32

	zones         []*Zone
	marketTiles   [][2]int // authored market tile coords (tx, ty)
	hospitalTiles [][2]int // authored hospital tile coords (tx, ty)
	npcs          []*NPC   // authored town inhabitants (M22)

	// Authored land (town.go).
	plan             *tilemap.Plan
	centerX, centerY int // middle of the city square, in tiles
	buildings        []*Building
	boardTiles       [][2]int
	gardenTiles      [][2]int
	overview         string

	// The mine (mine.go), by floor from 1.
	mine       [MineFloors + 1]mineLevel
	mineDoor   [2]int
	forgeTiles [][2]int

	doors map[[2]int][2]int // the two sides of each doorway (rooms.go)

	mist   mist   // mist.go
	shrine [2]int // its offering box
}

func NewWorld(cfg Config) *World {
	w := &World{
		cfg:          cfg,
		clock:        (DawnHour + 1) * HourTicks,
		weatherUntil: 14 * HourTicks,
		tmap:         tilemap.NewMap(cfg.MapCW, cfg.MapCH, cfg.Seed),
		commands:     make(chan command, 256),
		players:      make(map[string]*Player),
		mobs:         make(map[uint32]*Mob),
		ground:       make(map[uint32]*GroundItem),
		projectiles:  make(map[uint32]*Projectile),
		containers:   make(map[ContainerKey]*Container),
		crops:        make(map[CropKey]*Crop),
		animals:      make(map[uint32]*Animal),
	}
	w.setupMine()
	w.setupTown()
	w.dressGarden()
	return w
}

// Zones returns a copy of the zones with their current owners. Safe to call
// from any goroutine while the world runs.
func (w *World) Zones() []Zone {
	resp := make(chan []Zone, 1)
	w.commands <- zonesCmd{resp}
	return <-resp
}

type zonesCmd struct{ resp chan []Zone }

func (c zonesCmd) apply(w *World) {
	out := make([]Zone, len(w.zones))
	for i, z := range w.zones {
		out[i] = *z
	}
	c.resp <- out
}

func (w *World) Config() Config    { return w.cfg }
func (w *World) Map() *tilemap.Map { return w.tmap }

// SetPersister wires a persister into the world. Must be called before
// Run. Safe to pass nil — world methods all tolerate a missing persister.
func (w *World) SetPersister(p *Persister) { w.persister = p }

// AddContainer restores a persisted chest's contents at (tx, ty). Called
// during boot before Run, after the tile overrides are applied so the
// chest tile already exists. Safe to call with an empty inventory.
func (w *World) AddContainer(tx, ty int, inv map[ItemID]int) {
	w.containers[ContainerKey{TX: tx, TY: ty}] = newContainer(inv)
}

// AddCrop restores a persisted crop. Called during boot before Run.
func (w *World) AddCrop(tx, ty int, kind CropKind, grown time.Duration, wet bool) {
	if int(kind) >= len(cropTypes) {
		kind = CropWheat
	}
	c := &Crop{Kind: kind, Grown: grown, Wet: wet}
	w.crops[CropKey{TX: tx, TY: ty}] = c
	w.tmap.SetTile(tx, ty, c.tile())
}

// AddAnimal restores a persisted animal at boot. id keeps the stored
// identity; nextAnimalID is advanced past it so new placements don't
// collide. lastProduce drives the produce timer (so an animal that became
// ready while offline comes back ready).
func (w *World) AddAnimal(id uint32, t AnimalType, x, y float64, owner string, lastProduce time.Time) {
	w.animals[id] = &Animal{
		ID: id, Type: t, X: x, Y: y, OriginX: x, OriginY: y,
		Owner: owner, LastProduceAt: lastProduce,
	}
	if id >= w.nextAnimalID {
		w.nextAnimalID = id + 1
	}
}

// JoinParams describes the identity and restored state for a new player.
// When HasSaved is false, the world uses spawn defaults.
type JoinParams struct {
	Name      string
	Look      string // "" = not chosen yet
	HasSaved  bool
	X, Y      float64
	Inventory map[ItemID]int
	XP        int
	Money     int
	Debt      int
	Life      string // JSON of Life
	Energy    int    // 0 = unknown, start full
	Day       int    // calendar day of the save
	SleptDay  int    // last day whose night was slept

	// Personal respawn point restored from persistence (M12).
	HasSpawn       bool
	SpawnX, SpawnY float64
}

// Join registers a new player using params. Safe for anonymous joins
// (Name == "" && !HasSaved).
func (w *World) Join(params JoinParams) *Player {
	resp := make(chan *Player, 1)
	w.commands <- joinCmd{params: params, resp: resp}
	return <-resp
}

func (w *World) Leave(id string) { w.commands <- leaveCmd{id: id} }

func (w *World) SendInput(id string, in Input) {
	w.commands <- inputCmd{id: id, in: in}
}

// Place requests the world to place `item` at tile (tx, ty) on behalf
// of the given player. Validation (range, vacancy, inventory, overlap)
// happens on the world goroutine.
func (w *World) Place(id string, tx, ty int, item ItemID) {
	w.commands <- placeCmd{id: id, tx: tx, ty: ty, item: item}
}

// Craft requests the world to run recipe `rid` once for the given
// player. Validation happens on the world goroutine.
func (w *World) Craft(id string, rid uint8) {
	w.commands <- craftCmd{id: id, rid: rid}
}

// Use asks the world to consume one unit of `item` from the player's
// inventory and apply its effect. Validation happens on the world goroutine.
func (w *World) Use(id string, item ItemID) {
	w.commands <- useCmd{id: id, item: item}
}

// Interact requests a "use this tile" action (toggle door, bind bed,
// open chest) for the given player. Validation happens on the world
// goroutine.
func (w *World) Interact(id string, tx, ty int) {
	w.commands <- interactCmd{id: id, tx: tx, ty: ty}
}

// ChestTransfer requests moving `count` of `item` between the player and
// the chest at (tx, ty). toChest deposits; otherwise withdraws.
func (w *World) ChestTransfer(id string, tx, ty int, item ItemID, count int, toChest bool) {
	w.commands <- chestTransferCmd{id: id, tx: tx, ty: ty, item: item, count: count, toChest: toChest}
}

// Sell requests selling `count` of `item` for money. Validation happens
// on the world goroutine.
func (w *World) Sell(id string, item ItemID, count int) {
	w.commands <- sellCmd{id: id, item: item, count: count}
}

// ShopTx requests a market transaction: buy=true purchases, false sells.
// Validation (proximity, money, stock) happens on the world goroutine.
func (w *World) ShopTx(id string, item ItemID, count int, buy bool) {
	w.commands <- shopTxCmd{id: id, item: item, count: count, buy: buy}
}

// BuyFarm requests purchasing the farm plot the player is standing in.
// Validation happens on the world goroutine.
func (w *World) BuyFarm(id string) {
	w.commands <- buyFarmCmd{id: id}
}

// ToggleMount mounts the player's best owned vehicle, or dismounts if
// already riding. Validation happens on the world goroutine.
func (w *World) ToggleMount(id string) {
	w.commands <- mountCmd{id: id}
}

// Chat queues a chat line from a player for broadcast (M25). Sanitized +
// validated on the world goroutine.
func (w *World) Chat(id, text string) {
	w.commands <- chatCmd{id: id, text: text}
}

// SetLook changes a player's character look. Unknown codes are ignored on
// the world goroutine.
func (w *World) SetLook(id, look string) {
	w.commands <- setLookCmd{id: id, look: look}
}

// Sleep lies the player down on the ground, or wakes them up.
func (w *World) Sleep(id string) { w.commands <- sleepCmd{id: id} }

func (w *World) Run(ctx context.Context) {
	ticker := time.NewTicker(w.cfg.TickRate)
	defer ticker.Stop()

	log.Printf("world: running at %v tick (map=%dx%d chunks, seed=%d)",
		w.cfg.TickRate, w.cfg.MapCW, w.cfg.MapCH, w.cfg.Seed)

	for {
		select {
		case <-ctx.Done():
			log.Printf("world: stopping")
			return
		case cmd := <-w.commands:
			cmd.apply(w)
		case <-ticker.C:
			w.tick()
		}
	}
}

// tick drives one simulation step. Phases are ordered so every client
// snapshot reflects the same logical instant:
//  0. clock, weather and sleepers
//  1. player movement
//  2. player combat (swing attacks) — if a swing connects, mining is
//     skipped this tick; mining resumes next tick when the swing ends
//  3. player mining
//  4. mob AI (chase/idle + melee swings, ranged shots against players)
//  5. projectile physics + player collisions
//  6. cold and lightning
//  7. hospital, for whoever ran out of energy
//  8. ground-item auto-pickup + TTL despawn
//  9. snapshot dispatch (tick + chunk shipping)
//  10. periodic spawning + persistence
func (w *World) tick() {
	w.tickCount++
	dt := w.cfg.TickRate.Seconds()
	now := time.Now()
	w.tickClock()
	w.tickSleep(dt)
	for _, p := range w.players {
		w.movePlayer(p, dt)
	}
	for _, p := range w.players {
		if w.processCombat(p, now) {
			// Swing landed (or tried) — pause mining this tick.
			continue
		}
		w.processMining(p)
	}
	w.tickMobs(dt, now)
	w.tickProjectiles(dt, now)
	if w.tickCount%CropTickInterval == 0 {
		w.tickCrops(CropTickInterval * w.cfg.TickRate)
	}
	w.tickAnimals(dt, now)
	w.tickNPCs(dt)
	w.applyEnvironment(dt)
	w.tickMist(dt)
	w.tickStorm()
	w.tickFishing(dt)
	if w.tickCount%10 == 0 {
		w.tickLife()
	}
	w.sendFaintedToHospital()
	w.processPickups()
	w.expireGroundItems(now)
	for _, p := range w.players {
		w.sendTick(p)
		w.shipChunks(p)
	}
	if w.tickCount%uint64(MobSpawnInterval) == 0 {
		w.trySpawnMobs()
		w.spawnMineMobs()
	}
	if w.persister != nil && w.tickCount%PlayerPersistInterval == 0 {
		w.snapshotNamedPlayers()
		w.saveCrops()
		w.persister.RecordClock(store.Clock{Ticks: w.clock, Weather: uint8(w.weather), WeatherUntil: w.weatherUntil})
	}
}

// savePlayer queues a snapshot of a named player's progress.
func (w *World) savePlayer(p *Player) {
	if w.persister != nil && p.Name != "" {
		w.persister.RecordPlayer(p, w.Day())
	}
}

// inventoryTotal sums every stack in the inventory map. Used by the cap
// enforcement in grantItemsCapped.
func inventoryTotal(inv map[ItemID]int) int {
	n := 0
	for _, c := range inv {
		if c > 0 {
			n += c
		}
	}
	return n
}

// grantItemsCapped adds as much of (item, count) as fits within
// InventoryCap, returning any overflow that must go to the ground.
// Always non-negative; never mutates on overflow of 0.
func (w *World) grantItemsCapped(p *Player, item ItemID, count int) (granted, overflow int) {
	if count <= 0 {
		return 0, 0
	}
	room := InventoryCap - inventoryTotal(p.Inventory)
	if room <= 0 {
		return 0, count
	}
	if count <= room {
		p.Inventory[item] += count
		return count, 0
	}
	p.Inventory[item] += room
	return room, count - room
}

// dropOnGround spawns a ground item at (x, y). Returns the new entity.
// Count must be positive — zero-count drops are silently ignored.
func (w *World) dropOnGround(item ItemID, count int, x, y float64, now time.Time) *GroundItem {
	if count <= 0 {
		return nil
	}
	w.nextGroundID++
	g := &GroundItem{
		ID:        w.nextGroundID,
		Item:      item,
		Count:     count,
		X:         x,
		Y:         y,
		SpawnedAt: now,
	}
	w.ground[g.ID] = g
	return g
}

// grantOrDrop tries to give the player `count` of `item`. Whatever does
// not fit lands on the ground at the player's position. Use this for
// every "player earns items" pathway — kills, mining, crafting.
func (w *World) grantOrDrop(p *Player, item ItemID, count int, now time.Time) {
	granted, overflow := w.grantItemsCapped(p, item, count)
	if granted > 0 {
		w.sendInventory(p)
	}
	if overflow > 0 {
		w.dropOnGround(item, overflow, p.X, p.Y, now)
	}
}

// awardXP grants `amount` of XP to the player and logs level-ups. Heals
// by HPPerLevel for each level gained, capped at the new MaxHP — a small
// in-combat reward that's not a full heal.
func (w *World) awardXP(p *Player, amount int) {
	if amount <= 0 {
		return
	}
	before := p.Level()
	p.XP += amount
	after := p.Level()
	if after > before {
		heal := HPPerLevel * int16(after-before)
		p.HP += heal
		if p.HP > p.MaxHP() {
			p.HP = p.MaxHP()
		}
		log.Printf("world: %s level-up %d → %d (xp=%d hp=%d/%d)",
			p.ID, before, after, p.XP, p.HP, p.MaxHP())
	}
}

// snapshotNamedPlayers pushes a (x, y, inventory, xp) snapshot to the
// persister for every named player currently online, so disconnects
// from crash/kill still preserve recent progress.
func (w *World) snapshotNamedPlayers() {
	for _, p := range w.players {
		w.savePlayer(p)
	}
}

func (w *World) movePlayer(p *Player, dt float64) {
	if p.Sleep != Awake || (p.Fishing != nil && p.Fishing.State == FishFight) {
		return
	}
	var dx, dy float64
	if p.Input.Left {
		dx -= 1
	}
	if p.Input.Right {
		dx += 1
	}
	if p.Input.Up {
		dy -= 1
	}
	if p.Input.Down {
		dy += 1
	}
	if dx == 0 && dy == 0 {
		return
	}
	if dx != 0 && dy != 0 {
		inv := 1.0 / math.Sqrt2
		dx *= inv
		dy *= inv
	}
	spd := p.EffectiveSpeed()
	p.X, p.Y = tilemap.Move(w.tmap, p.X, p.Y, p.W, p.H, dx*spd*dt, dy*spd*dt)
	w.tryDoor(p, int(p.X)/tilemap.TileSize, int(p.Y)/tilemap.TileSize)
}

// processMining advances or resets a player's mining attempt based on
// this tick's input. Invalid targets (out of range, non-mineable)
// silently cancel the attempt.
func (w *World) processMining(p *Player) {
	if !p.Input.Mine || p.Fishing != nil {
		p.MineActive = false
		p.MineDamage = 0
		return
	}
	tx, ty := p.Input.MineX, p.Input.MineY
	if !w.canMine(p, tx, ty) {
		p.MineActive = false
		p.MineDamage = 0
		return
	}
	if !p.MineActive || p.MineTX != tx || p.MineTY != ty {
		p.MineActive = true
		p.MineTX, p.MineTY = tx, ty
		p.MineDamage = 0
		if need := oreNeeds[w.tmap.GetTile(tx, ty)]; need.Power > pickaxePower(p) {
			w.sendSysMsg(p, "Duro demais! Para quebrar isto você precisa de uma picareta "+need.Tool+".")
		}
	}
	tile := w.tmap.GetTile(tx, ty)
	if OreNeeds(tile) > pickaxePower(p) {
		return
	}
	// mineDamageFor returns 1 without a matching tool and the tool's
	// MineMul when the category fits the tile (pickaxe↔rock/wall,
	// axe↔tree/plankwall). Server-side authority: the client still
	// predicts at 1/tick, so with a tool the tile simply breaks before
	// the predicted bar fills — reads as "fast mining", no visible hitch.
	p.MineDamage += mineDamageFor(p, tile)
	// Durability (M23): a matching tool wears one point per mining tick.
	w.wearMiningTool(p, tile)
	if p.MineDamage >= tile.HP() {
		w.breakTile(p, tx, ty, tile)
		w.drain(p, EnergyBreak)
		p.MineActive = false
		p.MineDamage = 0
	}
}

// wearMiningTool applies one point of durability wear to the matching tool
// (pickaxe on rock/wall, axe on tree/plankwall) if the player is using one.
func (w *World) wearMiningTool(p *Player, tile tilemap.Tile) {
	var cat ToolCategory
	switch {
	case toolMatchesTile(ToolPickaxe, tile):
		cat = ToolPickaxe
	case toolMatchesTile(ToolAxe, tile):
		cat = ToolAxe
	default:
		return
	}
	if item, spec := bestToolItem(p, cat); spec.MineMul > 0 {
		w.wearTool(p, item)
	}
}

// wearTool adds one use to a tool and breaks it (consumes one from the
// stack, resets wear, notifies the client) when it reaches its Durability.
// No-op for items with no durability. (M23)
func (w *World) wearTool(p *Player, item ItemID) {
	spec, ok := toolSpecs[item]
	if !ok || spec.Durability <= 0 {
		return
	}
	if p.ToolWear == nil {
		p.ToolWear = make(map[ItemID]int16)
	}
	p.ToolWear[item]++
	lasts := spec.Durability
	if p.hasPerk(npcSmith) {
		lasts += lasts / 2
	}
	if p.ToolWear[item] < lasts {
		return
	}
	// Tool breaks: consume one, reset wear, tell the player.
	p.ToolWear[item] = 0
	p.Inventory[item]--
	if p.Inventory[item] <= 0 {
		delete(p.Inventory, item)
	}
	w.sendInventory(p)
	w.sendSysMsg(p, "Sua ferramenta quebrou!")
}

func (w *World) canMine(p *Player, tx, ty int) bool {
	if !w.tmap.InBounds(tx, ty) {
		return false
	}
	// Protected/owned tiles can't be mined (M15 zones).
	if !w.canEditTile(p, tx, ty) {
		return false
	}
	cx := float64(tx)*tilemap.TileSize + tilemap.TileSize/2
	cy := float64(ty)*tilemap.TileSize + tilemap.TileSize/2
	dx := cx - p.X
	dy := cy - p.Y
	if dx*dx+dy*dy > mineRangeSq {
		return false
	}
	return w.tmap.GetTile(tx, ty).HP() > 0
}

func (w *World) breakTile(p *Player, tx, ty int, tile tilemap.Tile) {
	floor := w.floorAt(tx, ty)
	w.tmap.SetTile(tx, ty, floor)
	// Breaking a chest spills its contents onto the ground at the tile and
	// removes the container. Done before the item-recovery drop so a full
	// chest doesn't silently lose loot.
	if tile == tilemap.TileChest {
		w.spillContainer(tx, ty, time.Now())
	}
	if item, ok := DropFor(tile); ok {
		// Overflow lands on the ground at the player's position,
		// consistent with mob drops.
		w.grantOrDrop(p, item, 1+p.extraWood(tile), time.Now())
	}
	if tile.IsOre() {
		w.mineOre(p, tile)
	}
	w.broadcastTileChange(tx, ty, floor)
	if w.persister != nil && w.floorOfTile(tx, ty) == 0 {
		w.recordTile(tx, ty, floor)
	}
}

// floorAt returns the floor left behind when the tile at (tx, ty) breaks:
// the authored floor in the city and farms, else the biome's ground.
func (w *World) floorAt(tx, ty int) tilemap.Tile {
	return w.tmap.GroundAt(tx, ty)
}

// tryPlace validates and applies a placement request. Silent rejection
// on any failure — the client will simply not receive a delta or inv
// update, which is enough feedback given our 50ms round-trip.
//
// Invariants:
//   - item must be placeable (has a mapping in placeTable)
//   - target must be in-bounds and within MineRange of the player
//   - target tile must currently be non-solid (grass/dirt/sand)
//   - player must have at least 1 of the item in inventory
//   - if the result is solid, no player AABB may overlap the target tile
//     (non-solid placeables like beds skip this — they're walkable)
func (w *World) tryPlace(p *Player, tx, ty int, item ItemID) {
	if !w.tmap.InBounds(tx, ty) {
		return
	}
	// Protected/owned tiles can't be built on (M15 zones), nor the mine.
	if !w.canEditTile(p, tx, ty) || w.floorOfTile(tx, ty) > 0 {
		return
	}
	// Seeds take the planting path (gated to tilled soil), not the generic
	// structure-placement path below.
	if kind, ok := CropForSeed(item); ok {
		w.tryPlant(p, tx, ty, item, kind)
		return
	}
	// Animal items release a livestock entity (gated to an owned plot),
	// not a tile.
	if at, ok := AnimalForItem(item); ok {
		w.tryDeployAnimal(p, tx, ty, item, at)
		return
	}
	newTile, ok := PlaceFor(item)
	if !ok {
		return
	}
	if w.tmap.GetTile(tx, ty).IsSolid() {
		return
	}
	cx := float64(tx)*tilemap.TileSize + tilemap.TileSize/2
	cy := float64(ty)*tilemap.TileSize + tilemap.TileSize/2
	dx := cx - p.X
	dy := cy - p.Y
	if dx*dx+dy*dy > mineRangeSq {
		return
	}
	if p.Inventory[item] <= 0 {
		return
	}
	// Player-overlap rejection only matters for solid results — a solid
	// tile placed under a player would trap them. Non-solid placeables
	// (e.g. beds) are walkable, so placing one where someone stands is fine.
	if newTile.IsSolid() {
		tl := float64(tx) * tilemap.TileSize
		tt := float64(ty) * tilemap.TileSize
		tr := tl + tilemap.TileSize
		tb := tt + tilemap.TileSize
		for _, q := range w.players {
			qL := q.X - q.W/2
			qT := q.Y - q.H/2
			qR := q.X + q.W/2
			qB := q.Y + q.H/2
			if qR > tl && qL < tr && qB > tt && qT < tb {
				return
			}
		}
	}
	p.Inventory[item]--
	if p.Inventory[item] == 0 {
		delete(p.Inventory, item)
	}
	// Placing over a growing crop removes it, so tickCrops won't fight the
	// new tile (crops are non-solid, so placement isn't otherwise blocked).
	if ckey := (CropKey{TX: tx, TY: ty}); w.crops[ckey] != nil {
		delete(w.crops, ckey)
		if w.persister != nil {
			w.persister.RecordCrop(tx, ty, Crop{}, true)
		}
	}
	w.tmap.SetTile(tx, ty, newTile)
	// Placing a chest materializes an empty container at that tile.
	if newTile == tilemap.TileChest {
		key := ContainerKey{TX: tx, TY: ty}
		w.containers[key] = newContainer(nil)
		if w.persister != nil {
			w.persister.RecordContainer(tx, ty, nil, false)
		}
	}
	w.broadcastTileChange(tx, ty, newTile)
	w.sendInventory(p)
	if w.persister != nil {
		ccx, ccy := tx/tilemap.ChunkSize, ty/tilemap.ChunkSize
		lx, ly := tx%tilemap.ChunkSize, ty%tilemap.ChunkSize
		w.persister.RecordTile(ccx, ccy, lx, ly, uint16(newTile))
	}
}

// tryPlant plants a seed on tilled soil (M18). Bounds + zone-edit were
// already checked by tryPlace; here we re-check range, that the target is
// bare soil, and stock. On success the soil becomes a stage-0 crop, the
// seed is consumed, and the crop is registered + persisted.
func (w *World) tryPlant(p *Player, tx, ty int, item ItemID, kind CropKind) {
	cx := float64(tx)*tilemap.TileSize + tilemap.TileSize/2
	cy := float64(ty)*tilemap.TileSize + tilemap.TileSize/2
	dx := cx - p.X
	dy := cy - p.Y
	if dx*dx+dy*dy > mineRangeSq {
		return
	}
	if w.tmap.GetTile(tx, ty) != tilemap.TileSoil {
		return
	}
	if p.Inventory[item] <= 0 {
		return
	}
	if t := cropTypes[kind]; !t.growsIn(w.SeasonNow()) {
		w.sendSysMsg(p, t.Name+" só cresce "+t.seasonsText()+".")
		return
	}
	p.Inventory[item]--
	if p.Inventory[item] == 0 {
		delete(p.Inventory, item)
	}
	c := &Crop{Kind: kind, Wet: w.weather.wet()}
	w.crops[CropKey{TX: tx, TY: ty}] = c
	w.showCrop(CropKey{TX: tx, TY: ty}, c)
	w.sendInventory(p)
}

// recordTile persists a tile override at world-tile (tx, ty). Small helper
// around the chunk/local coordinate split the persister expects.
func (w *World) recordTile(tx, ty int, t tilemap.Tile) {
	cx, cy := tx/tilemap.ChunkSize, ty/tilemap.ChunkSize
	lx, ly := tx%tilemap.ChunkSize, ty%tilemap.ChunkSize
	w.persister.RecordTile(cx, cy, lx, ly, uint16(t))
}

// tryHarvest uses the plant at (tx, ty): picks it if ripe, waters it if it is
// growing, or takes it out if this isn't its season.
func (w *World) tryHarvest(p *Player, tx, ty int) {
	key := CropKey{TX: tx, TY: ty}
	c, ok := w.crops[key]
	switch {
	case !ok:
	// On an owned plot only the owner reaps; wild crops are anyone's.
	case !w.canEditTile(p, tx, ty):
		w.sendSysMsg(p, "Esta plantação não é sua.")
	case c.ripe():
		w.harvest(p, key, c)
	case !c.kind().growsIn(w.SeasonNow()):
		w.uproot(p, key, c)
	default:
		w.tryWater(p, key, c)
	}
}

// ownsPlotAt reports whether (tx, ty) lies in an owner-only zone (farm or
// house) owned by p. Gates where livestock may be released.
func (w *World) ownsPlotAt(p *Player, tx, ty int) bool {
	if p.Name == "" {
		return false
	}
	z := w.zoneAt(tx, ty)
	return z != nil && z.Type.ownerOnly() && z.Owner == p.Name
}

// tryDeployAnimal releases a bought animal onto an owned plot (M19). Bounds
// + edit-gate were checked by tryPlace; here we re-check range, ownership,
// that the tile is walkable, and stock. On success the item is consumed and
// a passive animal entity spawns + is persisted.
func (w *World) tryDeployAnimal(p *Player, tx, ty int, item ItemID, at AnimalType) {
	cx := float64(tx)*tilemap.TileSize + tilemap.TileSize/2
	cy := float64(ty)*tilemap.TileSize + tilemap.TileSize/2
	dx := cx - p.X
	dy := cy - p.Y
	if dx*dx+dy*dy > mineRangeSq {
		return
	}
	if !w.ownsPlotAt(p, tx, ty) {
		return
	}
	if w.tmap.GetTile(tx, ty).IsSolid() {
		return
	}
	if p.Inventory[item] <= 0 {
		return
	}
	p.Inventory[item]--
	if p.Inventory[item] == 0 {
		delete(p.Inventory, item)
	}
	now := time.Now()
	id := w.nextAnimalID
	w.nextAnimalID++
	a := newAnimal(id, at, cx, cy, p.Name, now)
	w.animals[id] = a
	w.sendInventory(p)
	if w.persister != nil {
		w.persister.RecordAnimal(id, uint8(at), a.X, a.Y, a.Owner, now, false)
	}
}

// tickAnimals runs passive livestock AI: idle wander near the placement
// origin. Produce readiness is time-derived (computed in visibleAnimals),
// so no per-tick produce bookkeeping is needed here.
func (w *World) tickAnimals(dt float64, now time.Time) {
	for _, a := range w.animals {
		spec := animalTypes[a.Type]
		if a.WanderUntil.IsZero() || now.After(a.WanderUntil) {
			a.pickWanderTarget(now)
		}
		dx := a.WanderTX - a.X
		dy := a.WanderTY - a.Y
		d := math.Sqrt(dx*dx + dy*dy)
		if d > 4 {
			step := spec.Speed * dt
			if step > d {
				step = d
			}
			a.X, a.Y = tilemap.Move(w.tmap, a.X, a.Y, spec.Size, spec.Size,
				dx/d*step, dy/d*step)
		}
	}
}

// tryCollectAnimal harvests produce from a ready animal standing on tile
// (tx, ty). Grants the produce item, resets the produce timer, and
// persists. Returns true if an animal was found at the tile (ready or not),
// so the caller knows the interact was consumed by livestock.
func (w *World) tryCollectAnimal(p *Player, tx, ty int) bool {
	now := time.Now()
	foreign := false
	for _, a := range w.animals {
		atx, aty := a.tileOf()
		if atx != tx || aty != ty {
			continue
		}
		if a.Owner != "" && a.Owner != p.Name {
			// Keep looking: one of the player's own may share the tile.
			foreign = true
			continue
		}
		if a.ready(now) {
			spec := animalTypes[a.Type]
			w.grantOrDrop(p, spec.Produce, 1, now)
			a.LastProduceAt = now
			w.sendInventory(p)
			if w.persister != nil {
				w.persister.RecordAnimal(a.ID, uint8(a.Type), a.X, a.Y, a.Owner, now, false)
			}
		}
		return true
	}
	if foreign {
		w.sendSysMsg(p, "Este animal não é seu.")
	}
	return foreign
}

// visibleAnimals returns the animals within VisRadius chunks of the player,
// with their current produce-ready flag.
func (w *World) visibleAnimals(p *Player) []proto.AnimalState {
	chunkPx := tilemap.ChunkSize * tilemap.TileSize
	pcx := int(p.X) / chunkPx
	pcy := int(p.Y) / chunkPx
	rr := VisRadius
	now := time.Now()
	out := make([]proto.AnimalState, 0, len(w.animals))
	for _, a := range w.animals {
		acx := int(a.X) / chunkPx
		acy := int(a.Y) / chunkPx
		if acx < pcx-rr || acx > pcx+rr || acy < pcy-rr || acy > pcy+rr {
			continue
		}
		out = append(out, proto.AnimalState{
			ID:    a.ID,
			Type:  uint8(a.Type),
			X:     a.X,
			Y:     a.Y,
			Ready: a.ready(now),
		})
	}
	return out
}

// tryCraft validates and applies one iteration of the recipe. Silent
// rejection on failure (unknown recipe, insufficient inputs); the
// client's can-craft indicator already mirrors the server check so
// invalid requests are rare.
//
// Outputs that exceed the player's inventory cap spill to the ground at
// the player's position — consistent with every other item-grant path.
func (w *World) tryCraft(p *Player, rid uint8) {
	recipe, ok := FindRecipe(rid)
	if !ok {
		return
	}
	if recipe.Forge && !w.nearTile(p, w.forgeTiles) {
		w.sendSysMsg(p, "Isto só se faz na forja da Rosa, na cidade.")
		return
	}
	for _, in := range recipe.Inputs {
		if p.Inventory[in.Item] < in.Count {
			return
		}
	}
	for _, in := range recipe.Inputs {
		p.Inventory[in.Item] -= in.Count
		if p.Inventory[in.Item] == 0 {
			delete(p.Inventory, in.Item)
		}
	}
	// Inputs already consumed — the net total is (inputs out, outputs in),
	// so even if outputs overflow the cap, the inventory total cannot
	// climb past cap + any saved room from the inputs.
	now := time.Now()
	anyGranted := false
	for _, out := range recipe.Outputs {
		granted, overflow := w.grantItemsCapped(p, out.Item, out.Count)
		if granted > 0 {
			anyGranted = true
		}
		if overflow > 0 {
			w.dropOnGround(out.Item, overflow, p.X, p.Y, now)
		}
	}
	// At minimum, the input removals changed the inventory — always send.
	_ = anyGranted
	w.sendInventory(p)
}

// broadcastTileChange sends a chunk_delta to every player that has the
// containing chunk loaded. Players who haven't seen the chunk yet will
// receive the current (post-delta) state when the chunk ships.
func (w *World) broadcastTileChange(tx, ty int, newTile tilemap.Tile) {
	cx, cy := tx/tilemap.ChunkSize, ty/tilemap.ChunkSize
	lx, ly := tx%tilemap.ChunkSize, ty%tilemap.ChunkSize
	msg := proto.ChunkDelta{
		T:    proto.TypeChunkDelta,
		CX:   cx,
		CY:   cy,
		LX:   lx,
		LY:   ly,
		Tile: uint16(newTile),
	}
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}
	key := tilemap.ChunkKey{CX: cx, CY: cy}
	for _, p := range w.players {
		if _, ok := p.Sent[key]; !ok {
			continue
		}
		select {
		case p.Outbound <- data:
		default:
		}
	}
}

func (w *World) sendInventory(p *Player) {
	items := make([]proto.InvItem, 0, len(p.Inventory))
	for id, count := range p.Inventory {
		if count == 0 {
			continue
		}
		items = append(items, proto.InvItem{ID: uint16(id), Count: count})
	}
	msg := proto.Inventory{T: proto.TypeInventory, Items: items}
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}
	select {
	case p.Outbound <- data:
	default:
	}
}

func (w *World) sendTick(p *Player) {
	msg := proto.Tick{
		T:           proto.TypeTick,
		Seq:         p.LastSeq,
		X:           p.X,
		Y:           p.Y,
		HP:          p.HP,
		MaxHP:       p.MaxHP(),
		XP:          p.XP,
		Level:       p.Level(),
		Money:       p.Money,
		Debt:        p.Debt,
		Sleep:       uint8(p.Sleep),
		AttackDmg:   p.AttackDamage(),
		Cold:        p.Cold,
		Speed:       p.EffectiveSpeed(),
		Vehicle:     uint8(p.Vehicle),
		TimeOfDay:   w.TimeOfDay(),
		Others:      w.visibleOthers(p),
		Mobs:        w.visibleMobs(p),
		Animals:     w.visibleAnimals(p),
		NPCs:        w.npcsFor(p),
		GroundItems: w.visibleGroundItems(p),
		Projectiles: w.visibleProjectiles(p),
		Calm:        worryMax - int(math.Ceil(p.Life.Spirit.Worry)),
		Shades:      w.shadesFor(p),
	}
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}
	select {
	case p.Outbound <- data:
		p.metNPCs = true
	default:
	}
}

// visibleMobs returns the mobs within VisRadius chunks of the player.
func (w *World) visibleMobs(p *Player) []proto.MobState {
	chunkPx := tilemap.ChunkSize * tilemap.TileSize
	pcx := int(p.X) / chunkPx
	pcy := int(p.Y) / chunkPx
	rr := VisRadius
	out := make([]proto.MobState, 0, len(w.mobs))
	for _, m := range w.mobs {
		mcx := int(m.X) / chunkPx
		mcy := int(m.Y) / chunkPx
		dcx := mcx - pcx
		dcy := mcy - pcy
		if dcx < -rr || dcx > rr || dcy < -rr || dcy > rr {
			continue
		}
		out = append(out, proto.MobState{
			ID:   m.ID,
			Type: uint8(m.Type),
			X:    m.X,
			Y:    m.Y,
			HP:   m.HP,
		})
	}
	return out
}

// processCombat checks if the player's current mine target tile overlaps
// any mob's AABB. If so, it consumes the input for this tick: attempts
// a melee swing if off-cooldown, otherwise does nothing. Returns true if
// a mob was in the target tile (blocks mining this tick either way — the
// alternative would be accidental terrain mining when attacker overshoots).
func (w *World) processCombat(p *Player, now time.Time) bool {
	if p.HP <= 0 || !p.Input.Mine || p.Fishing != nil {
		return false
	}
	tx, ty := p.Input.MineX, p.Input.MineY
	if !w.tmap.InBounds(tx, ty) {
		return false
	}
	tl := float64(tx) * tilemap.TileSize
	tt := float64(ty) * tilemap.TileSize
	tr := tl + tilemap.TileSize
	tb := tt + tilemap.TileSize
	var target *Mob
	for _, m := range w.mobs {
		spec := mobTypes[m.Type]
		mL := m.X - spec.Size/2
		mT := m.Y - spec.Size/2
		mR := m.X + spec.Size/2
		mB := m.Y + spec.Size/2
		if mR > tl && mL < tr && mB > tt && mT < tb {
			target = m
			break
		}
	}
	if target == nil {
		return false
	}
	// Range + cooldown checks. If either fails, we still "claim" the
	// input (return true) so the miner doesn't chip terrain instead.
	cx := float64(tx)*tilemap.TileSize + tilemap.TileSize/2
	cy := float64(ty)*tilemap.TileSize + tilemap.TileSize/2
	dx := cx - p.X
	dy := cy - p.Y
	if dx*dx+dy*dy > attackRangeSq {
		return true
	}
	if now.Before(p.NextAttackAt) {
		return true
	}
	// Base melee damage + sword bonus (0 if the player has no sword).
	// Sword stacks on top of level-scaled AttackDamage so higher-level
	// players still benefit proportionally.
	target.HP -= p.AttackDamage() + swordBonusFor(p)
	p.NextAttackAt = now.Add(AttackCooldown)
	// Durability (M23): a sword wears one point per connecting swing.
	if item, spec := bestToolItem(p, ToolSword); spec.DamageBonus > 0 {
		w.wearTool(p, item)
	}
	// Also reset the player's mining state so resuming mining after the
	// swing requires reacquiring the tile.
	p.MineActive = false
	p.MineDamage = 0
	if target.HP <= 0 {
		// Kill: award XP + drop loot at the mob's position. The drop is
		// always a ground item (even with inventory room) so multi-player
		// kill-steals don't silently transfer — whoever walks over it
		// first picks it up. XP scales per mob kind via mobXPTable —
		// ogres reward a lot, slimes token amounts.
		w.awardXP(p, mobXPTable[target.Type])
		w.countKill(p, target.Type)
		if drop, ok := mobLootTable[target.Type]; ok {
			w.dropOnGround(drop.Item, drop.Count, target.X, target.Y, now)
		}
		delete(w.mobs, target.ID)
	}
	return true
}

// tickMobs runs mob AI for one tick. Each mob picks the nearest player
// within aggro range as a target; behavior diverges by Kind:
//   - Melee: close to MeleeRange, swing on AttackCD.
//   - Ranged: hold IdealRange (back off if too close), fire projectiles
//     on AttackCD; still bites in melee if the player closes the gap.
//
// With no target, all kinds wander around their spawn origin.
func (w *World) tickMobs(dt float64, now time.Time) {
	for _, m := range w.mobs {
		spec := mobTypes[m.Type]
		if w.levelOf(m.X, m.Y) == 0 {
			spec = w.mobSpecNow(m.Type) // day and night only matter up there
		}
		// Aggro check: nearest player inside AggroRange who isn't safe in
		// the village or in bed.
		var nearest *Player
		best := spec.AggroRange * spec.AggroRange
		for _, p := range w.players {
			if p.HP <= 0 || p.Sleep == SleepBed || w.inSafeZone(p.X, p.Y) {
				continue
			}
			dx := p.X - m.X
			dy := p.Y - m.Y
			d2 := dx*dx + dy*dy
			if d2 < best {
				best = d2
				nearest = p
			}
		}
		if nearest != nil {
			m.State = MobChase
			dx := nearest.X - m.X
			dy := nearest.Y - m.Y
			d := math.Sqrt(dx*dx + dy*dy)
			if spec.Kind == MobKindRanged {
				w.tickRangedMob(m, spec, nearest, dx, dy, d, dt, now)
			} else {
				w.tickMeleeMob(m, spec, nearest, dx, dy, d, dt, now)
			}
			continue
		}
		// Idle wander.
		m.State = MobIdle
		if m.WanderUntil.IsZero() || now.After(m.WanderUntil) {
			m.pickWanderTarget(now)
		}
		dx := m.WanderTX - m.X
		dy := m.WanderTY - m.Y
		d := math.Sqrt(dx*dx + dy*dy)
		if d > 4 {
			step := spec.Speed * dt * 0.5
			if step > d {
				step = d
			}
			w.moveMob(m, spec, dx/d*step, dy/d*step)
		}
	}
}

// tickMeleeMob closes distance and swings. Movement respects tile
// collision; attacks land only when center-to-center ≤ MeleeRange.
func (w *World) tickMeleeMob(m *Mob, spec MobTypeSpec, target *Player, dx, dy, d, dt float64, now time.Time) {
	if d > spec.MeleeRange && d > 0 {
		step := spec.Speed * dt
		w.moveMob(m, spec, dx/d*step, dy/d*step)
		return
	}
	if now.After(m.NextAttackAt) {
		w.applyMobHit(target, spec.Damage)
		m.NextAttackAt = now.Add(spec.AttackCD)
	}
}

// tickRangedMob tries to keep IdealRange between itself and the target:
// closes in if too far (but not past IdealRange), backs off if too
// close. Fires projectiles on cooldown when within ShootRange. Still
// bites at melee range — ranged mobs aren't defenseless up close.
func (w *World) tickRangedMob(m *Mob, spec MobTypeSpec, target *Player, dx, dy, d, dt float64, now time.Time) {
	// Movement toward the "sweet spot".
	if d > 0 {
		var dir float64
		switch {
		case d > spec.IdealRange+8:
			dir = 1 // close in
		case d < spec.IdealRange-8:
			dir = -1 // back away
		}
		if dir != 0 {
			step := spec.Speed * dt * dir
			w.moveMob(m, spec, dx/d*step, dy/d*step)
		}
	}
	if now.Before(m.NextAttackAt) {
		return
	}
	// Melee bite when the player has closed the gap.
	if d > 0 && d <= spec.MeleeRange {
		w.applyMobHit(target, spec.Damage)
		m.NextAttackAt = now.Add(spec.AttackCD)
		return
	}
	// Fire a projectile toward the target's current position.
	if d > 0 && d <= spec.ShootRange {
		w.spawnProjectile(m, spec, dx/d, dy/d, now)
		m.NextAttackAt = now.Add(spec.AttackCD)
	}
}

// applyMobHit takes energy from the player and wakes them up. Factored out
// so melee, ranged and lightning hits share it.
func (w *World) applyMobHit(p *Player, damage int16) {
	w.drain(p, damage)
	p.Sleep = Awake
	w.stopFishing(p)
}

// moveMob moves a mob, keeping it out of the village.
func (w *World) moveMob(m *Mob, spec MobTypeSpec, dx, dy float64) {
	x, y := tilemap.Move(w.tmap, m.X, m.Y, spec.Size, spec.Size, dx, dy)
	if w.inSafeZone(x, y) && !w.inSafeZone(m.X, m.Y) {
		return
	}
	m.X, m.Y = x, y
}

// spawnProjectile creates a shot traveling at (dirX, dirY) unit-vector
// from the mob's position. Lifetime is the tighter of TTL and
// ShootRange/Speed so the projectile dies when it has traveled its
// intended range.
func (w *World) spawnProjectile(m *Mob, spec MobTypeSpec, dirX, dirY float64, now time.Time) {
	w.nextProjectileID++
	life := ProjectileTTL
	if spec.ProjectileSpeed > 0 && spec.ShootRange > 0 {
		d := time.Duration(spec.ShootRange/spec.ProjectileSpeed*float64(time.Second)) +
			100*time.Millisecond // small padding for mid-air hits at the edge
		if d < life {
			life = d
		}
	}
	w.projectiles[w.nextProjectileID] = &Projectile{
		ID:        w.nextProjectileID,
		OwnerMob:  m.ID,
		Type:      m.Type,
		X:         m.X,
		Y:         m.Y,
		VX:        dirX * spec.ProjectileSpeed,
		VY:        dirY * spec.ProjectileSpeed,
		Damage:    spec.Damage,
		ExpiresAt: now.Add(life),
	}
}

// tickProjectiles advances every projectile and resolves collisions.
// Despawns on: expiry, solid-tile hit, player hit, out of bounds.
func (w *World) tickProjectiles(dt float64, now time.Time) {
	if len(w.projectiles) == 0 {
		return
	}
	for id, pr := range w.projectiles {
		if now.After(pr.ExpiresAt) {
			delete(w.projectiles, id)
			continue
		}
		pr.X += pr.VX * dt
		pr.Y += pr.VY * dt
		// Terrain stop — walls etc. absorb arrows.
		tx := int(pr.X) / tilemap.TileSize
		ty := int(pr.Y) / tilemap.TileSize
		if w.tmap.IsSolid(tx, ty) || w.inSafeZone(pr.X, pr.Y) {
			delete(w.projectiles, id)
			continue
		}
		// Player hit: first overlap wins.
		for _, p := range w.players {
			if p.HP <= 0 || p.Sleep == SleepBed {
				continue
			}
			pl := p.X - p.W/2 - ProjectileHitbox
			pt := p.Y - p.H/2 - ProjectileHitbox
			pr2 := p.X + p.W/2 + ProjectileHitbox
			pb := p.Y + p.H/2 + ProjectileHitbox
			if pr.X >= pl && pr.X <= pr2 && pr.Y >= pt && pr.Y <= pb {
				w.applyMobHit(p, pr.Damage)
				delete(w.projectiles, id)
				break
			}
		}
	}
}

// visibleProjectiles returns projectiles within VisRadius chunks of p.
func (w *World) visibleProjectiles(p *Player) []proto.ProjectileState {
	if len(w.projectiles) == 0 {
		return nil
	}
	chunkPx := tilemap.ChunkSize * tilemap.TileSize
	pcx := int(p.X) / chunkPx
	pcy := int(p.Y) / chunkPx
	rr := VisRadius
	out := make([]proto.ProjectileState, 0, len(w.projectiles))
	for _, pr := range w.projectiles {
		prcx := int(pr.X) / chunkPx
		prcy := int(pr.Y) / chunkPx
		dcx := prcx - pcx
		dcy := prcy - pcy
		if dcx < -rr || dcx > rr || dcy < -rr || dcy > rr {
			continue
		}
		out = append(out, proto.ProjectileState{
			ID:   pr.ID,
			Type: uint8(pr.Type),
			X:    pr.X,
			Y:    pr.Y,
		})
	}
	return out
}

// applyEnvironment applies the cold: snow ground is harsh, falling snow is
// mild, and a coat (carried, not equipped) stops both. The accumulator lets
// the 20 Hz tick take fractions of energy. p.Cold drives the frost overlay.
func (w *World) applyEnvironment(dt float64) {
	for _, p := range w.players {
		rate := w.coldRate(p)
		p.Cold = rate >= ColdDamagePerSecond
		if rate == 0 {
			p.ColdAccum = 0
			continue
		}
		p.ColdAccum += dt * rate
		if n := int16(p.ColdAccum); n > 0 {
			p.ColdAccum -= float64(n)
			w.drain(p, n)
		}
	}
}

// processPickups scans every player against every ground item, granting
// as much as fits in the player's inventory when they overlap the
// pickup radius. The remainder stays on the ground with reduced count.
//
// O(players × ground). At expected scales (few dozen players, few dozen
// drops) this is trivial; revisit if either grows by an order of magnitude.
func (w *World) processPickups() {
	if len(w.ground) == 0 {
		return
	}
	prSq := GroundItemPickupRadius * GroundItemPickupRadius
	for _, g := range w.ground {
		// Find the nearest candidate player; kill-steal is still
		// "last-hit wins" at kill time, but simultaneous pickups are
		// resolved by distance to keep it deterministic.
		var best *Player
		bestSq := prSq
		for _, p := range w.players {
			if p.HP <= 0 {
				continue
			}
			dx := p.X - g.X
			dy := p.Y - g.Y
			d2 := dx*dx + dy*dy
			if d2 <= bestSq {
				bestSq = d2
				best = p
			}
		}
		if best == nil {
			continue
		}
		granted, _ := w.grantItemsCapped(best, g.Item, g.Count)
		if granted <= 0 {
			// Inventory full for everyone nearby — leave the drop.
			continue
		}
		g.Count -= granted
		w.sendInventory(best)
		if g.Count <= 0 {
			delete(w.ground, g.ID)
		}
	}
}

// expireGroundItems removes drops older than GroundItemTTL.
func (w *World) expireGroundItems(now time.Time) {
	for id, g := range w.ground {
		if now.Sub(g.SpawnedAt) >= GroundItemTTL {
			delete(w.ground, id)
		}
	}
}

// visibleGroundItems returns ground items within VisRadius chunks of p.
func (w *World) visibleGroundItems(p *Player) []proto.GroundItemState {
	chunkPx := tilemap.ChunkSize * tilemap.TileSize
	pcx := int(p.X) / chunkPx
	pcy := int(p.Y) / chunkPx
	rr := VisRadius
	out := make([]proto.GroundItemState, 0, len(w.ground))
	for _, g := range w.ground {
		gcx := int(g.X) / chunkPx
		gcy := int(g.Y) / chunkPx
		dcx := gcx - pcx
		dcy := gcy - pcy
		if dcx < -rr || dcx > rr || dcy < -rr || dcy > rr {
			continue
		}
		out = append(out, proto.GroundItemState{
			ID:    g.ID,
			Item:  uint16(g.Item),
			Count: g.Count,
			X:     g.X,
			Y:     g.Y,
		})
	}
	return out
}

// tryUse applies a consumable's effect. Silent rejection if the item
// isn't consumable, the player lacks one, or the effect is a no-op
// (e.g. healing at full HP).
func (w *World) tryUse(p *Player, item ItemID) {
	if item == ItemSalt {
		w.useSalt(p)
		return
	}
	effect, ok := ConsumableFor(item)
	if !ok {
		return
	}
	if p.Inventory[item] <= 0 {
		return
	}
	if effect.HealHP > 0 {
		max := p.MaxHP()
		if p.HP >= max {
			return
		}
		p.HP += effect.HealHP
		p.worry(-calmFood)
		if p.HP > max {
			p.HP = max
		}
	}
	p.Inventory[item]--
	if p.Inventory[item] == 0 {
		delete(p.Inventory, item)
	}
	w.sendInventory(p)
}

// tryToggleMount mounts the fastest vehicle the player owns, or dismounts
// if already riding. Mounting requires the vehicle item in the inventory
// (it isn't consumed). The speed change rides the next Tick to the client.
func (w *World) tryToggleMount(p *Player) {
	if p.Vehicle != VehicleNone {
		p.Vehicle = VehicleNone
		return
	}
	switch l := w.levelOf(p.X, p.Y); {
	case l > MineFloors:
		w.sendSysMsg(p, "Aqui dentro só dá para andar a pé.")
		return
	case l > 0:
		w.sendSysMsg(p, "Aqui embaixo só dá para andar a pé.")
		return
	}
	w.stopFishing(p)
	// Pick the fastest owned vehicle (registry is slow→fast; take the last
	// one the player has).
	best := VehicleNone
	for _, v := range vehicleTypes {
		if p.Inventory[v.Item] > 0 {
			best = v.Type
		}
	}
	if best != VehicleNone {
		p.Vehicle = best
	}
}

// tryInteract handles a player "use this tile" request (M12 structures).
// Silent rejection on out-of-range or non-interactive tiles. Door toggles
// and bed spawn-binding all validate on the world goroutine.
func (w *World) tryInteract(p *Player, tx, ty int) {
	if !w.tmap.InBounds(tx, ty) {
		return
	}
	cx := float64(tx)*tilemap.TileSize + tilemap.TileSize/2
	cy := float64(ty)*tilemap.TileSize + tilemap.TileSize/2
	dx := cx - p.X
	dy := cy - p.Y
	if dx*dx+dy*dy > mineRangeSq {
		return
	}
	if p.Sleep != Awake {
		p.Sleep = Awake
		return
	}
	if p.Fishing != nil {
		return
	}
	// Livestock collection takes priority: animals stand on ordinary
	// (non-interactive) ground, so check them before the tile switch.
	if w.tryCollectAnimal(p, tx, ty) {
		return
	}
	// NPCs also stand on ordinary ground — talk before the tile switch.
	if w.tryTalkNPC(p, tx, ty) {
		return
	}
	if w.tryStranger(p, tx, ty) {
		return
	}
	if w.tryGardenJob(p, tx, ty) {
		return
	}
	switch w.tmap.GetTile(tx, ty) {
	case tilemap.TileBoard:
		w.sendBoard(p)
	case tilemap.TileWater:
		w.tryFish(p, tx, ty)
	case tilemap.TileLily:
		w.tryLily(p, tx, ty)
	case tilemap.TileMineDoor, tilemap.TileLadderUp:
		w.sendMine(p)
	case tilemap.TileDoorway:
		w.tryDoor(p, tx, ty)
	case tilemap.TileLadderDown:
		w.enterFloor(p, w.levelOf(p.X, p.Y)+1)
	case tilemap.TileDoorClosed:
		w.setStructureTile(tx, ty, tilemap.TileDoorOpen)
	case tilemap.TileDoorOpen:
		// Don't close a door on top of any player — would overlap a solid
		// tile with an entity. Keep it open until the tile is clear.
		if w.tileOccupied(tx, ty) {
			return
		}
		w.setStructureTile(tx, ty, tilemap.TileDoorClosed)
	case tilemap.TileBed:
		// Sleep here. The last bed used is remembered as the player's home.
		p.HasSpawn, p.SpawnX, p.SpawnY = true, cx, cy
		w.trySleep(p, SleepBed, cx, cy)
		w.savePlayer(p)
	case tilemap.TileChest:
		// Opening a chest is stateless on the server: reply with the
		// current contents. The client shows a panel; transfers come as
		// separate ChestTransfer messages, each re-validated.
		if !w.canEditTile(p, tx, ty) {
			w.sendSysMsg(p, "Este baú não é seu.")
			return
		}
		w.sendChestState(p, tx, ty)
	case tilemap.TileMarket:
		// Signal the client to open the shop. Catalog + prices came in
		// Welcome; buy/sell come as ShopTx messages, re-gated by proximity.
		w.sendShopOpen(p, tx, ty)
	case tilemap.TileHospital:
		// Pay the debt first, then treatment.
		w.tryHeal(p)
	case tilemap.TileGrass, tilemap.TileDirt:
		// Till bare ground into farmland (M18). Gated to editable tiles so
		// you can only till where you're allowed to build.
		if w.canEditTile(p, tx, ty) {
			w.drain(p, EnergyFarm)
			w.tmap.SetTile(tx, ty, tilemap.TileSoil)
			w.broadcastTileChange(tx, ty, tilemap.TileSoil)
			if w.persister != nil {
				w.recordTile(tx, ty, tilemap.TileSoil)
			}
		}
	default:
		if w.tmap.GetTile(tx, ty).IsCrop() {
			w.tryHarvest(p, tx, ty)
		}
	}
}

// tryHeal restores HP at the hospital, charging HealCostPerHP per point.
// Heals as much as the player can afford, up to full. Silent no-op when
// not near a hospital, already at full HP, or out of money.
func (w *World) tryHeal(p *Player) {
	if !w.nearHospital(p) {
		return
	}
	if p.Debt > 0 {
		paid := p.payDebt(p.Money)
		p.Money -= paid
		switch {
		case paid == 0:
			w.sendSysMsg(p, fmt.Sprintf("Você deve $ %d ao hospital e está sem dinheiro.", p.Debt))
		case p.Debt > 0:
			w.sendSysMsg(p, fmt.Sprintf("Você pagou $ %d. Ainda deve $ %d ao hospital.", paid, p.Debt))
		default:
			w.sendSysMsg(p, fmt.Sprintf("Você pagou $ %d e quitou sua dívida!", paid))
		}
		w.savePlayer(p)
		return
	}
	missing := int(p.MaxHP() - p.HP)
	if missing <= 0 || p.Money <= 0 {
		return
	}
	heal := p.Money / HealCostPerHP
	if heal > missing {
		heal = missing
	}
	if heal <= 0 {
		return
	}
	p.HP += int16(heal)
	p.Money -= heal * HealCostPerHP
	// HP + money ride the next Tick to the client; persist money/HP isn't
	// needed for HP (session-only) but money change should be saved.
	w.savePlayer(p)
}

// spillContainer drops every stack in the chest at (tx, ty) onto the
// ground at the tile center, then removes the container. No-op if no
// container exists there.
func (w *World) spillContainer(tx, ty int, now time.Time) {
	key := ContainerKey{TX: tx, TY: ty}
	c, ok := w.containers[key]
	if !ok {
		return
	}
	cx := float64(tx)*tilemap.TileSize + tilemap.TileSize/2
	cy := float64(ty)*tilemap.TileSize + tilemap.TileSize/2
	for item, count := range c.Inventory {
		if count > 0 {
			w.dropOnGround(item, count, cx, cy, now)
		}
	}
	delete(w.containers, key)
	if w.persister != nil {
		w.persister.RecordContainer(tx, ty, nil, true)
	}
}

// tryChestTransfer moves up to `count` of `item` between the player and
// the chest at (tx, ty). toChest=true deposits, false withdraws. The move
// is clamped by source stock and destination capacity. Silent rejection
// on missing chest or out-of-range — the client mirrors the same checks.
func (w *World) tryChestTransfer(p *Player, tx, ty int, item ItemID, count int, toChest bool) {
	if count <= 0 {
		return
	}
	c, ok := w.containers[ContainerKey{TX: tx, TY: ty}]
	if !ok || !w.canEditTile(p, tx, ty) {
		return
	}
	cx := float64(tx)*tilemap.TileSize + tilemap.TileSize/2
	cy := float64(ty)*tilemap.TileSize + tilemap.TileSize/2
	dx := cx - p.X
	dy := cy - p.Y
	if dx*dx+dy*dy > mineRangeSq {
		return
	}
	moved := 0
	if toChest {
		have := p.Inventory[item]
		room := ChestCap - inventoryTotal(c.Inventory)
		moved = min3(count, have, room)
		if moved <= 0 {
			return
		}
		p.Inventory[item] -= moved
		if p.Inventory[item] <= 0 {
			delete(p.Inventory, item)
		}
		c.Inventory[item] += moved
	} else {
		have := c.Inventory[item]
		room := InventoryCap - inventoryTotal(p.Inventory)
		moved = min3(count, have, room)
		if moved <= 0 {
			return
		}
		c.Inventory[item] -= moved
		if c.Inventory[item] <= 0 {
			delete(c.Inventory, item)
		}
		p.Inventory[item] += moved
	}
	w.sendInventory(p)
	w.sendChestState(p, tx, ty)
	if w.persister != nil {
		w.persister.RecordContainer(tx, ty, c.Inventory, false)
	}
}

// min3 returns the smallest of three ints (used to clamp a transfer by
// requested amount, source stock, and destination room).
func min3(a, b, c int) int {
	m := a
	if b < m {
		m = b
	}
	if c < m {
		m = c
	}
	return m
}

// sendChestState ships the chest's current contents to one player.
func (w *World) sendChestState(p *Player, tx, ty int) {
	c, ok := w.containers[ContainerKey{TX: tx, TY: ty}]
	if !ok {
		return
	}
	items := make([]proto.InvItem, 0, len(c.Inventory))
	for id, count := range c.Inventory {
		if count > 0 {
			items = append(items, proto.InvItem{ID: uint16(id), Count: count})
		}
	}
	msg := proto.ChestState{T: proto.TypeChestState, TX: tx, TY: ty, Cap: ChestCap, Items: items}
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}
	select {
	case p.Outbound <- data:
	default:
	}
}

// setStructureTile swaps a tile, broadcasts the change, and persists it as
// a tile override — the same path breakTile/tryPlace use.
func (w *World) setStructureTile(tx, ty int, t tilemap.Tile) {
	w.tmap.SetTile(tx, ty, t)
	w.broadcastTileChange(tx, ty, t)
	if w.persister != nil {
		cx, cy := tx/tilemap.ChunkSize, ty/tilemap.ChunkSize
		lx, ly := tx%tilemap.ChunkSize, ty%tilemap.ChunkSize
		w.persister.RecordTile(cx, cy, lx, ly, uint16(t))
	}
}

// tileOccupied reports whether any player's AABB overlaps the given tile.
func (w *World) tileOccupied(tx, ty int) bool {
	tl := float64(tx) * tilemap.TileSize
	tt := float64(ty) * tilemap.TileSize
	tr := tl + tilemap.TileSize
	tb := tt + tilemap.TileSize
	for _, q := range w.players {
		if q.X+q.W/2 > tl && q.X-q.W/2 < tr && q.Y+q.H/2 > tt && q.Y-q.H/2 < tb {
			return true
		}
	}
	return false
}

// trySell converts up to `count` of a sellable item into money at the
// table price. Clamped to what the player owns. Silent no-op for
// unsellable items or empty stacks. Money rides the next Tick to the
// client; the inventory change is pushed immediately.
func (w *World) trySell(p *Player, item ItemID, count int) {
	if count <= 0 {
		return
	}
	price, ok := sellPrices[item]
	if !ok || price <= 0 {
		return
	}
	have := p.Inventory[item]
	if have <= 0 {
		return
	}
	n := count
	if n > have {
		n = have
	}
	p.Inventory[item] -= n
	if p.Inventory[item] <= 0 {
		delete(p.Inventory, item)
	}
	// Half of every sale goes to the hospital debt, if there is one.
	p.earn(n * price)
	w.sendInventory(p)
	w.savePlayer(p)
}

// tryBuy purchases up to `count` of a catalog item, gated to being near a
// market tile. Clamped by money (affordable) and inventory room. Silent
// no-op when not at a market, item not in catalog, or nothing affordable.
func (w *World) tryBuy(p *Player, item ItemID, count int) {
	if count <= 0 {
		return
	}
	price, ok := buyPrices[item]
	if !ok || price <= 0 {
		return
	}
	if !w.nearMarket(p) {
		return
	}
	// Only seeds of the season are on the shelves.
	if kind, ok := CropForSeed(item); ok && !cropTypes[kind].growsIn(w.SeasonNow()) {
		return
	}
	price = p.priceFor(price)
	affordable := p.Money / price
	room := InventoryCap - inventoryTotal(p.Inventory)
	n := min3(count, affordable, room)
	if n <= 0 {
		return
	}
	p.Money -= n * price
	p.Inventory[item] += n
	w.sendInventory(p)
	w.savePlayer(p)
}

// sendShopOpen tells the client to open the market panel. The catalog +
// prices already arrived in Welcome; this just signals "you're at a shop".
func (w *World) sendShopOpen(p *Player, tx, ty int) {
	msg := proto.ShopOpen{T: proto.TypeShopOpen, TX: tx, TY: ty}
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}
	select {
	case p.Outbound <- data:
	default:
	}
}

// sendSysMsg pushes a one-line system notice the client logs (e.g. a tool
// breaking). A lightweight, reusable server→client event (M23).
func (w *World) sendSysMsg(p *Player, text string) {
	msg := proto.SysMsg{T: proto.TypeSysMsg, Text: text}
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}
	select {
	case p.Outbound <- data:
	default:
	}
}

// tryBuyFarm sells the unowned farm plot the player is standing in to that
// player for FarmPrice. Named players only, one farm each. Charges money,
// broadcasts + persists ownership, and syncs the buyer's money on the next
// Tick. Silent no-op if not in an unowned plot, already owns one, or can't
// afford it.
func (w *World) tryBuyFarm(p *Player) {
	if p.Name == "" {
		return
	}
	ptx := int(p.X) / tilemap.TileSize
	pty := int(p.Y) / tilemap.TileSize
	z := w.zoneAt(ptx, pty)
	if z == nil || z.Type != ZoneFarm || z.Owner != "" {
		return
	}
	if w.ownedZone(p.Name, ZoneFarm) != nil {
		w.sendSysMsg(p, "Você já tem uma fazenda.")
		return
	}
	if p.Money < FarmPrice {
		w.sendSysMsg(p, fmt.Sprintf("Esta fazenda custa $ %d e você tem $ %d.", FarmPrice, p.Money))
		return
	}
	p.Money -= FarmPrice
	z.Owner = p.Name
	w.broadcastZoneOwner(z)
	if w.persister != nil {
		w.persister.RecordFarm(z.ID, z.Owner)
	}
	w.savePlayer(p)
	log.Printf("world: %s bought farm %d for %d", p.Name, z.ID, FarmPrice)
}

// MaxChatLen caps a chat line's length after sanitizing (M25).
const MaxChatLen = 200

// sanitizeChat trims, drops control characters (newlines, etc.), and
// clamps the length so a chat line is safe to broadcast + render.
func sanitizeChat(s string) string {
	s = strings.TrimSpace(s)
	var b strings.Builder
	n := 0
	for _, r := range s {
		if r < 0x20 || r == 0x7f {
			continue // strip control chars incl. newlines/tabs
		}
		b.WriteRune(r)
		if n++; n >= MaxChatLen {
			break
		}
	}
	return strings.TrimSpace(b.String())
}

// tryChat sanitizes a player's chat line and broadcasts it to everyone.
// Empty/whitespace-only lines are dropped.
func (w *World) tryChat(p *Player, text string) {
	text = sanitizeChat(text)
	if text == "" {
		return
	}
	from := p.Name
	if from == "" {
		from = "convidado-" + p.ID
	}
	w.broadcastChat(from, text)
}

// broadcastChat sends a chat line to every connected player (M25).
func (w *World) broadcastChat(from, text string) {
	msg := proto.ChatMsg{T: proto.TypeChatMsg, From: from, Text: text}
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}
	for _, p := range w.players {
		select {
		case p.Outbound <- data:
		default:
		}
	}
}

// broadcastZoneOwner notifies every player that a zone's owner changed, so
// clients update their overlay + edit prediction.
func (w *World) broadcastZoneOwner(z *Zone) {
	msg := proto.ZoneUpdate{T: proto.TypeZoneUpdate, ID: z.ID, Owner: z.Owner}
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}
	for _, p := range w.players {
		select {
		case p.Outbound <- data:
		default:
		}
	}
}

// spawnChanceNow scales the base spawn chance by night, up to 3x at midnight.
func (w *World) spawnChanceNow() float64 {
	return MobSpawnChance * (1 + 2*w.nightFactor())
}

// trySpawnMobs is called every MobSpawnInterval ticks. It enumerates
// chunks visible to at least one player, and for each under-cap active
// chunk rolls MobSpawnChance to spawn a new mob on a random non-solid
// tile at least MobPlayerKeepout pixels from every player.
func (w *World) trySpawnMobs() {
	if len(w.players) == 0 {
		return
	}
	chunkPx := tilemap.ChunkSize * tilemap.TileSize
	active := map[tilemap.ChunkKey]struct{}{}
	for _, p := range w.playerList(0) {
		pcx := int(p.X) / chunkPx
		pcy := int(p.Y) / chunkPx
		for cy := pcy - VisRadius; cy <= pcy+VisRadius; cy++ {
			for cx := pcx - VisRadius; cx <= pcx+VisRadius; cx++ {
				if cx < 0 || cy < 0 || cx >= w.tmap.WidthChunks || cy >= w.tmap.HeightChunks {
					continue
				}
				active[tilemap.ChunkKey{CX: cx, CY: cy}] = struct{}{}
			}
		}
	}
	per := map[tilemap.ChunkKey]int{}
	for _, m := range w.mobs {
		mcx := int(m.X) / chunkPx
		mcy := int(m.Y) / chunkPx
		per[tilemap.ChunkKey{CX: mcx, CY: mcy}]++
	}
	limit := MobChunkCap
	biomeTable := biomeSpawnTable
	if w.isNight() {
		limit = MobNightChunkCap
		biomeTable = nightSpawnTable
	} else {
		w.sendBeastsHome(per)
	}
	keepoutSq := MobPlayerKeepout * MobPlayerKeepout
	for key := range active {
		if per[key] >= limit {
			continue
		}
		if mobRNG.Float64() >= w.spawnChanceNow() {
			continue
		}
		for tries := 0; tries < 8; tries++ {
			lx := mobRNG.Intn(tilemap.ChunkSize)
			ly := mobRNG.Intn(tilemap.ChunkSize)
			tx := key.CX*tilemap.ChunkSize + lx
			ty := key.CY*tilemap.ChunkSize + ly
			if w.tmap.GetTile(tx, ty).IsSolid() {
				continue
			}
			// No mob spawns in safe/farm zones (M15).
			if !w.canSpawnAt(tx, ty) {
				continue
			}
			x := float64(tx)*tilemap.TileSize + tilemap.TileSize/2
			y := float64(ty)*tilemap.TileSize + tilemap.TileSize/2
			tooClose := false
			for _, p := range w.players {
				dx := p.X - x
				dy := p.Y - y
				if dx*dx+dy*dy < keepoutSq {
					tooClose = true
					break
				}
			}
			if tooClose {
				continue
			}
			// Mob kind is biome-biased so plains fill with slimes,
			// forests with wolves, quarries/caves with skeletons, and
			// ogres occasionally show up as a rare event everywhere.
			biome := w.tmap.BiomeAt(tx, ty)
			kind := pickMobType(biomeTable[biome], mobRNG)
			w.nextMobID++
			w.mobs[w.nextMobID] = newMob(w.nextMobID, kind, x, y)
			break
		}
	}
}

// sendBeastsHome removes, by day, the night animals and the mobs beyond the
// day limit of a chunk, as long as nobody is close enough to see them go.
func (w *World) sendBeastsHome(per map[tilemap.ChunkKey]int) {
	const chunkPx = tilemap.ChunkSize * tilemap.TileSize
	for id, m := range w.mobs {
		if w.levelOf(m.X, m.Y) > 0 {
			continue
		}
		key := tilemap.ChunkKey{CX: int(m.X) / chunkPx, CY: int(m.Y) / chunkPx}
		if !nightBeast[m.Type] && per[key] <= MobChunkCap {
			continue
		}
		seen := false
		for _, p := range w.players {
			seen = seen || near(p.X, p.Y, m.X, m.Y, 700)
		}
		if !seen {
			delete(w.mobs, id)
			per[key]--
		}
	}
}

func (w *World) visibleOthers(p *Player) []proto.OtherState {
	chunkPx := tilemap.ChunkSize * tilemap.TileSize
	pcx := int(p.X) / chunkPx
	pcy := int(p.Y) / chunkPx
	rr := VisRadius
	out := make([]proto.OtherState, 0, len(w.players))
	for _, q := range w.players {
		if q.ID == p.ID {
			continue
		}
		qcx := int(q.X) / chunkPx
		qcy := int(q.Y) / chunkPx
		dcx := qcx - pcx
		dcy := qcy - pcy
		if dcx < -rr || dcx > rr || dcy < -rr || dcy > rr {
			continue
		}
		o := proto.OtherState{ID: q.ID, Name: q.Name, Look: q.Look, X: q.X, Y: q.Y, Vehicle: uint8(q.Vehicle), Sleep: uint8(q.Sleep)}
		if q.Input.Mine {
			o.Mine, o.MineX, o.MineY = true, q.Input.MineX, q.Input.MineY
		}
		if f := q.Fishing; f != nil {
			o.Fish, o.FishX, o.FishY = uint8(f.State), f.TX, f.TY
		}
		out = append(out, o)
	}
	return out
}

func (w *World) shipChunks(p *Player) {
	level := w.levelOf(p.X, p.Y)
	pcx := int(p.X) / (tilemap.ChunkSize * tilemap.TileSize)
	pcy := int(p.Y) / (tilemap.ChunkSize * tilemap.TileSize)

	for cy := pcy - VisRadius; cy <= pcy+VisRadius; cy++ {
		for cx := pcx - VisRadius; cx <= pcx+VisRadius; cx++ {
			if !w.tmap.HasChunk(cx, cy) || w.floorOfTile(cx*tilemap.ChunkSize, cy*tilemap.ChunkSize) != level {
				continue
			}
			key := tilemap.ChunkKey{CX: cx, CY: cy}
			if _, ok := p.Sent[key]; ok {
				continue
			}
			c := w.tmap.EnsureChunk(cx, cy)
			if c == nil {
				continue
			}
			msg := proto.Chunk{T: proto.TypeChunk, CX: cx, CY: cy, Tiles: c.TilesAsUint16()}
			data, err := json.Marshal(msg)
			if err != nil {
				continue
			}
			select {
			case p.Outbound <- data:
				p.Sent[key] = struct{}{}
			default:
				return
			}
		}
	}
}

// freeSpotNear returns (x, y) if a player fits there, else the center of the
// closest free tile, else the map spawn. Saved positions can end up inside
// something solid (a wall built while away, terrain changed by an update).
func (w *World) freeSpotNear(x, y float64) (float64, float64) {
	if !tilemap.SolidAt(w.tmap, x, y, PlayerSize, PlayerSize) {
		return x, y
	}
	tx, ty := int(x)/tilemap.TileSize, int(y)/tilemap.TileSize
	for r := 1; r <= 32; r++ {
		for dy := -r; dy <= r; dy++ {
			for dx := -r; dx <= r; dx++ {
				if dx != -r && dx != r && dy != -r && dy != r {
					continue // interior: already checked at a smaller r
				}
				if !w.tmap.IsSolid(tx+dx, ty+dy) {
					return float64(tx+dx)*tilemap.TileSize + tilemap.TileSize/2,
						float64(ty+dy)*tilemap.TileSize + tilemap.TileSize/2
				}
			}
		}
	}
	return w.tmap.SpawnX(), w.tmap.SpawnY()
}

// --- commands ---

type command interface{ apply(*World) }

type joinCmd struct {
	params JoinParams
	resp   chan *Player
}

func (c joinCmd) apply(w *World) {
	w.nextID++
	id := fmt.Sprintf("p%d", w.nextID)
	p := &Player{
		ID:        id,
		Name:      c.params.Name,
		Look:      c.params.Look,
		W:         PlayerSize,
		H:         PlayerSize,
		Speed:     w.cfg.Speed,
		Outbound:  make(chan []byte, 64),
		Inventory: make(map[ItemID]int),
		ToolWear:  make(map[ItemID]int16),
		Sent:      make(map[tilemap.ChunkKey]struct{}),
	}
	if !ValidLook(p.Look) {
		seed := p.Name
		if seed == "" {
			seed = fmt.Sprint(id, time.Now().UnixNano())
		}
		p.Look = DefaultLook(seed)
	}
	if c.params.HasSaved {
		p.X, p.Y = c.params.X, c.params.Y
		if w.levelOf(p.X, p.Y) == 0 {
			p.X, p.Y = w.freeSpotNear(p.X, p.Y)
		}
		for k, v := range c.params.Inventory {
			if v != 0 {
				p.Inventory[k] = v
			}
		}
		if c.params.XP > 0 {
			p.XP = c.params.XP
		}
		if c.params.Money > 0 {
			p.Money = c.params.Money
		}
		p.Debt = max(0, c.params.Debt)
		if c.params.Life != "" {
			if err := json.Unmarshal([]byte(c.params.Life), &p.Life); err != nil {
				log.Printf("world: life of %q: %v", p.Name, err)
			}
		}
		p.SleptDay = c.params.SleptDay
		if c.params.HasSpawn {
			p.HasSpawn = true
			p.SpawnX = c.params.SpawnX
			p.SpawnY = c.params.SpawnY
		}
	} else {
		p.X = w.tmap.SpawnX()
		p.Y = w.tmap.SpawnY()
	}
	p.Life.upgradeStory()
	if w.leaveRoom(p) {
		// Whoever left the game in a shop comes back in front of it.
	} else if f := w.levelOf(p.X, p.Y); f > 0 {
		w.enterFloor(p, f) // the floor may have changed since
	}
	// Everyone has a house in the city, and newcomers wake up in it.
	if z := w.giveHouse(p); z != nil && !c.params.HasSaved {
		b := w.buildingOf(z.ID)
		p.X, p.Y = tileCenter(b.TX+b.W/2, b.TY+3)
		bx, by := b.bed()
		p.HasSpawn = true
		p.SpawnX, p.SpawnY = tileCenter(bx, by)
	}
	// Energy continues from the save, plus some rest for each night away.
	p.HP = p.MaxHP()
	away := w.Day() - c.params.Day
	if e := c.params.Energy; e > 0 {
		p.HP = int16(min(int(p.HP), e+max(0, away)*int(p.HP)*GroundRestPct/100))
	}
	if away > 0 && w.isNight() {
		p.SleptDay = w.Day() // arriving late doesn't count as staying up
	}
	w.players[id] = p
	log.Printf("world: join %s name=%q saved=%v pos=(%.0f,%.0f) inv=%d xp=%d lv=%d (total=%d)",
		id, c.params.Name, c.params.HasSaved, p.X, p.Y, len(p.Inventory),
		p.XP, p.Level(), len(w.players))
	// Seed the client with the restored inventory so the HUD is correct
	// before any mining happens this session.
	if len(p.Inventory) > 0 {
		w.sendInventory(p)
	}
	w.send(p, w.skyMsg())
	c.resp <- p
}

type leaveCmd struct{ id string }

func (c leaveCmd) apply(w *World) {
	if p, ok := w.players[c.id]; ok {
		w.savePlayer(p)
		close(p.Outbound)
		delete(w.players, c.id)
		log.Printf("world: leave %s name=%q (total=%d)", c.id, p.Name, len(w.players))
	}
}

type placeCmd struct {
	id     string
	tx, ty int
	item   ItemID
}

func (c placeCmd) apply(w *World) {
	p, ok := w.players[c.id]
	if !ok {
		return
	}
	w.tryPlace(p, c.tx, c.ty, c.item)
}

type craftCmd struct {
	id  string
	rid uint8
}

func (c craftCmd) apply(w *World) {
	p, ok := w.players[c.id]
	if !ok {
		return
	}
	w.tryCraft(p, c.rid)
}

type useCmd struct {
	id   string
	item ItemID
}

func (c useCmd) apply(w *World) {
	p, ok := w.players[c.id]
	if !ok {
		return
	}
	w.tryUse(p, c.item)
}

type interactCmd struct {
	id     string
	tx, ty int
}

func (c interactCmd) apply(w *World) {
	p, ok := w.players[c.id]
	if !ok {
		return
	}
	w.tryInteract(p, c.tx, c.ty)
}

type chestTransferCmd struct {
	id      string
	tx, ty  int
	item    ItemID
	count   int
	toChest bool
}

func (c chestTransferCmd) apply(w *World) {
	p, ok := w.players[c.id]
	if !ok {
		return
	}
	w.tryChestTransfer(p, c.tx, c.ty, c.item, c.count, c.toChest)
}

type sellCmd struct {
	id    string
	item  ItemID
	count int
}

func (c sellCmd) apply(w *World) {
	p, ok := w.players[c.id]
	if !ok {
		return
	}
	w.trySell(p, c.item, c.count)
}

type shopTxCmd struct {
	id    string
	item  ItemID
	count int
	buy   bool
}

func (c shopTxCmd) apply(w *World) {
	p, ok := w.players[c.id]
	if !ok {
		return
	}
	if c.buy {
		w.tryBuy(p, c.item, c.count)
	} else {
		w.trySell(p, c.item, c.count)
	}
}

type buyFarmCmd struct{ id string }

func (c buyFarmCmd) apply(w *World) {
	p, ok := w.players[c.id]
	if !ok {
		return
	}
	w.tryBuyFarm(p)
}

type mountCmd struct{ id string }

func (c mountCmd) apply(w *World) {
	p, ok := w.players[c.id]
	if !ok {
		return
	}
	w.tryToggleMount(p)
}

type setLookCmd struct{ id, look string }

func (c setLookCmd) apply(w *World) {
	if p, ok := w.players[c.id]; ok && ValidLook(c.look) {
		p.Look = c.look
	}
}

type chatCmd struct {
	id   string
	text string
}

func (c chatCmd) apply(w *World) {
	p, ok := w.players[c.id]
	if !ok {
		return
	}
	w.tryChat(p, c.text)
}

type inputCmd struct {
	id string
	in Input
}

func (c inputCmd) apply(w *World) {
	p, ok := w.players[c.id]
	if !ok {
		return
	}
	if c.in.Seq <= p.LastSeq {
		// Stale or reordered: keep the held-key/mine state but do not
		// rewind the ack.
		p.Input = Input{
			Seq: p.LastSeq,
			Up:  c.in.Up, Down: c.in.Down, Left: c.in.Left, Right: c.in.Right,
			Mine: c.in.Mine, MineX: c.in.MineX, MineY: c.in.MineY,
		}
		return
	}
	p.Input = c.in
	p.LastSeq = c.in.Seq
}
