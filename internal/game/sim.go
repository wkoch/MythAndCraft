package game

import (
	"encoding/json"
	"fmt"
	"log"
	"math"
	"sync"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/store"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// World is the authoritative simulation. Only its own goroutine touches it.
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

	zones    []*Zone
	homes    map[int]*Home
	nextHome int
	clans    [tilemap.Sides]Clan
	npcs     []*NPC

	places []Place
	lairs  map[int]uint64 // place -> clock tick when its dragon is back

	fires   map[[2]int]*Campfire
	regrow  map[[2]int]growth
	bundles map[[2]int]*Bundle
	stalls  map[[2]int]*Stall
	shelves map[[2]int]*Shelf
	fuses   map[[2]int]fuse // kegs about to go off

	factories map[[2]int]*Factory
	posts     map[[2]int]tilemap.Tile // lamps, pumps, fridges and radios (industry.go, motors.go)

	generators map[[2]int]*Generator

	mines    map[int]*Mine
	nextMine int
	nextSlot [tilemap.Sides]int

	// What the weather will be next, as far as someone has looked.
	coming []spell
	warned bool // the phones have told about the storm to come

	// information.go
	solars     map[[2]int]*Solar
	robots     map[[2]int]*Robot
	pads       map[[2]int]*Pad
	satellites map[uint8]*Satellite

	// mind.go
	hubs      map[[2]int]*Hub
	growers   map[[2]int]*Grower
	sentinels map[[2]int]time.Time // when each one can strike again

	// moon.go and light.go
	realms   [realmKinds]*Realm // nil for the Earth
	secretAt [secretsAll][2]int

	web Web

	pets    map[int]*Pet // pet.go
	nextPet int

	barns    map[int]*Barn // farm.go
	nextBarn int
	nextHand int

	venues    map[int]*Venue // town.go
	nextVenue int

	overview func() string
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
		homes:        make(map[int]*Home),
		nextHome:     100, // the first ones are the clans'
		fires:        make(map[[2]int]*Campfire),
		regrow:       make(map[[2]int]growth),
		bundles:      make(map[[2]int]*Bundle),
		stalls:       make(map[[2]int]*Stall),
		lairs:        make(map[int]uint64),
		shelves:      make(map[[2]int]*Shelf),
		fuses:        make(map[[2]int]fuse),
		factories:    make(map[[2]int]*Factory),
		posts:        make(map[[2]int]tilemap.Tile),
		generators:   make(map[[2]int]*Generator),
		mines:        make(map[int]*Mine),
		solars:       make(map[[2]int]*Solar),
		robots:       make(map[[2]int]*Robot),
		pads:         make(map[[2]int]*Pad),
		satellites:   make(map[uint8]*Satellite),
		hubs:         make(map[[2]int]*Hub),
		growers:      make(map[[2]int]*Grower),
		sentinels:    make(map[[2]int]time.Time),
		web:          Web{Books: map[KnowID]string{}, Mail: map[string][]Letter{}},
		nextMine:     1,
		pets:         make(map[int]*Pet),
		barns:        make(map[int]*Barn),
		venues:       make(map[int]*Venue),
	}
	w.overview = sync.OnceValue(w.drawOverview)
	w.setupClans()
	w.setupPlaces()
	w.setupTown()
	w.setupRealms()
	w.settleClans()
	return w
}

// Restore puts back one of the small things saved by World.save. Call before
// Open, after the map's overrides. Only mines come before those, since what was
// changed inside them needs a place to be.
func (w *World) Restore(kind, id, data string) error {
	var at [2]int
	if _, err := fmt.Sscanf(id, "%d,%d", &at[0], &at[1]); err != nil && kind != "home" && kind != "clan" {
		return fmt.Errorf("bad place %q", id)
	}
	read := func(v any) error { return json.Unmarshal([]byte(data), v) }
	switch kind {
	case "fire":
		f := &Campfire{}
		w.fires[at] = f
		return read(f)
	case "grow":
		var g growth
		err := read(&g)
		w.regrow[at] = g
		return err
	case "bundle":
		b := &Bundle{}
		w.bundles[at] = b
		return read(b)
	case "stall":
		s := &Stall{}
		w.stalls[at] = s
		return read(s)
	case "shelf":
		s := &Shelf{}
		err := read(s)
		if s.Books == nil {
			s.Books = map[KnowID]int{}
		}
		w.shelves[at] = s
		return err
	case "factory":
		f := &Factory{}
		w.factories[at] = f
		return read(f)
	case "generator":
		g := &Generator{}
		w.generators[at] = g
		return read(g)
	case "solar":
		s := &Solar{}
		w.solars[at] = s
		return read(s)
	case "robot":
		r := &Robot{}
		err := read(r)
		r.X, r.Y = tileCenter(at[0], at[1])
		w.robots[at] = r
		return err
	case "hub":
		h := &Hub{}
		err := read(h)
		h.Knows = realOnes(h.Knows)
		w.hubs[at] = h
		return err
	case "grower":
		g := &Grower{}
		if err := read(g); err != nil {
			return err
		}
		if int(g.Kind) >= len(cropTypes) {
			g.Has, g.Kind = false, 0
		}
		w.growers[at] = g
	case "barn":
		b := &Barn{}
		if err := read(b); err != nil {
			return err
		}
		if b.ID != at[0] || int(b.Kind) >= len(barnSpecs) || b.Kind == 0 {
			return fmt.Errorf("bad barn %q", id)
		}
		w.barns[b.ID] = b
		w.nextBarn = max(w.nextBarn, b.ID)
	case "venue":
		v := &Venue{}
		if err := read(v); err != nil {
			return err
		}
		return w.restoreVenue(at[0], v)
	case "pet":
		a := &Pet{}
		if err := read(a); err != nil {
			return err
		}
		if a.ID != at[0] || int(a.Kind) >= len(petKinds) || a.Kind == 0 {
			return fmt.Errorf("bad pet %q", id)
		}
		a.Coat %= petCoats
		w.pets[a.ID] = a
		w.nextPet = max(w.nextPet, a.ID)
	case "pad":
		d := &Pad{}
		w.pads[at] = d
		return read(d)
	case "satellite":
		s := &Satellite{}
		w.satellites[uint8(at[0])] = s
		return read(s)
	case "web":
		return w.restoreWeb(data)
	case "mine":
		m := &Mine{}
		if err := read(m); err != nil {
			return err
		}
		if m.ID != at[0] || m.Slot < 0 {
			return fmt.Errorf("bad mine %q", id)
		}
		w.addMine(m)
	case "post":
		var t tilemap.Tile
		err := read(&t)
		w.posts[at] = t
		return err
	case "lair":
		var back uint64
		err := read(&back)
		w.lairs[at[0]] = back
		return err
	case "home":
		h := &Home{}
		if err := read(h); err != nil {
			return err
		}
		if h.Level < 1 || h.Level >= len(homeSpecs) {
			return fmt.Errorf("level %d", h.Level)
		}
		h.zone = h.zoneOf(h.Land)
		w.homes[h.ID] = h
		w.zones = append(w.zones, h.zone)
		w.nextHome = max(w.nextHome, h.ID+1)
	case "clan":
		var saved Clan
		var s int
		if err := read(&saved); err != nil {
			return err
		}
		if _, err := fmt.Sscan(id, &s); err != nil || s < 0 || s >= len(w.clans) {
			return fmt.Errorf("bad clan %q", id)
		}
		w.clans[s].Known, w.clans[s].Settled = realOnes(saved.Known), saved.Settled
		if saved.Shelf != nil {
			w.clans[s].Shelf = saved.Shelf
		}
	}
	return nil
}

// Open finishes the setup, once everything saved is back. Call before Run.
func (w *World) Open() {
	w.settleClans()
	w.findFurniture()
	w.openBarns()
	w.openTown()
}

// JoinParams describes the identity and restored state for a new player.
type JoinParams struct {
	Name      string
	Look      string // "" = not chosen yet
	HasSaved  bool
	X, Y      float64
	Inventory map[ItemID]int
	Life      string // JSON of Life
	Energy    int
	Day       int // calendar day of the save
	SleptDay  int // last day whose night was slept
}

type joinCmd struct {
	params JoinParams
	resp   chan *Player
}

func (c joinCmd) apply(w *World) {
	w.nextID++
	id := fmt.Sprintf("p%d", w.nextID)
	p := &Player{
		ID: id, Name: c.params.Name, Look: c.params.Look,
		W: PlayerSize, H: PlayerSize, Speed: w.cfg.Speed,
		Outbound:  make(chan []byte, outboundSize),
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
	if c.params.Life != "" {
		if err := json.Unmarshal([]byte(c.params.Life), &p.Life); err != nil {
			log.Printf("world: life of %q: %v", p.Name, err)
		}
		p.Life.Known = realOnes(p.Life.Known)
	}
	p.Life.Side = min(p.Life.Side, tilemap.East)
	if l := p.Life.Light; l != nil {
		w.beWhole(p)
		if !validForm(int(l.Form)) {
			l.Form = 0
		}
	}
	p.vaccinated = p.Life.Vaccine >= w.Day()
	p.X, p.Y = w.campSpot(p.Life.Side)
	p.HP = p.MaxHP()
	p.SleptDay = c.params.SleptDay
	if c.params.HasSaved && p.Life.Began {
		p.X, p.Y = c.params.X, c.params.Y
		for k, v := range c.params.Inventory {
			if v > 0 {
				p.Inventory[k] = v
			}
		}
		tx, ty := p.tile()
		if t := w.tmap.GetTile(tx, ty); t.IsWater() && w.tmap.InBounds(tx, ty) && !p.shines() { // left aboard
			for _, v := range vehicleTypes {
				if v.Goes == OnShallow && t == tilemap.TileWater || v.Goes == OnSea {
					if p.Inventory[v.Item] > 0 {
						p.Vehicle = v.Type
					}
				}
			}
			for _, v := range vehicleTypes {
				if p.Vehicle == VehicleNone && v.Goes == OnAir && p.Inventory[v.Item] > 0 {
					p.Vehicle = v.Type
				}
			}
		}
		if !p.aboard() {
			if !w.tmap.InBounds(p.tile()) { // of a mine that is no more
				p.X, p.Y = w.campSpot(p.Life.Side)
			}
			if !p.shines() || tilemap.Hits(w.treads, p.X, p.Y, p.W, p.H) {
				p.X, p.Y = w.freeSpotNear(p.X, p.Y)
			}
		}
		// Energy continues from the save, plus some rest for each night away.
		away := max(0, w.Day()-c.params.Day)
		p.HP = int16(min(int(p.HP), max(1, c.params.Energy)+away*int(p.HP)*GroundRestPct/100))
		if away > 0 && w.isNight() {
			p.SleptDay = w.Day() // arriving late doesn't count as staying up
		}
	}
	w.players[id] = p
	log.Printf("world: join %s saved=%v pos=(%.0f,%.0f) (total=%d)", id, c.params.HasSaved, p.X, p.Y, len(w.players))
	w.sendInventory(p)
	w.send(p, w.skyMsg())
	w.sendKnow(p)
	w.sendTasks(p)
	w.send(p, w.minesMsg())
	w.sendFloor(p)
	w.sendLight(p, false)
	w.tellMail(p)
	w.settleDues(p)
	c.resp <- p
}

// tryBegin starts the life of a newcomer on the side they chose.
func (w *World) tryBegin(p *Player, side tilemap.Side) {
	if p.Life.Began || side >= tilemap.Sides {
		return
	}
	p.Life.Began, p.Life.Side = true, side
	p.X, p.Y = w.campSpot(side)
	p.HP = p.MaxHP()
	p.SleptDay = w.Day()
	w.savePlayer(p)
}

// tick drives one simulation step.
func (w *World) tick() {
	w.tickCount++
	dt := w.cfg.TickRate.Seconds()
	now := time.Now()
	w.tickClock()
	w.tickSleep(dt)
	for _, p := range w.players {
		w.movePlayer(p, dt)
	}
	w.tickGuests()
	for _, p := range w.players {
		if !w.flying(p) && !w.processCombat(p, now) {
			w.processMining(p)
		}
	}
	w.tickMobs(dt, now)
	w.tickProjectiles(dt, now)
	w.tickFuses(now)
	if w.tickCount%40 == 0 {
		w.tickMusic()
	}
	if w.tickCount%CropTickInterval == 0 {
		// Plants follow the clock, so that a day of care is worth the same.
		w.tickCrops(CropTickInterval * w.cfg.TickRate * time.Duration(paceAt(w.clock)))
	}
	w.tickAnimals(dt, now)
	w.tickRobots(dt, now)
	w.tickPets(dt, now)
	w.tickHands(dt, now)
	w.tickPads(now)
	if w.tickCount%5 == 0 {
		w.tickSentinels(now)
	}
	if w.tickCount%hubTicks == 0 {
		w.tickHubs()
		w.tickSmartHomes(now)
	}
	w.tickNPCs(dt)
	if w.tickCount%20 == 0 {
		w.tickFires()
		w.tickBarns()
		w.tickPatches()
		w.tickCare()
		w.warnStorm()
		w.tickTongues()
		w.tickAir()
		w.tickRuins()
		w.tickLight()
	}
	w.tickNeeds(dt)
	if w.tickCount%factoryTicks == 0 {
		w.tickPower()
		w.tickFactories()
		w.tickGrowers()
		w.tickVaccines()
	}
	w.tickStorm()
	w.tickFishing(dt)
	w.wakeFainted()
	w.processPickups()
	w.expireGroundItems(now)
	if w.tickCount%100 == 0 {
		w.tickRegrow()
	}
	for _, p := range w.players {
		if p.knowDirty && w.tickCount%10 == 0 {
			w.sendKnow(p)
		}
		if p.tasksDirty {
			w.sendTasks(p)
		}
		w.sendTick(p)
		w.shipChunks(p)
	}
	if w.tickCount%MobSpawnInterval == 0 {
		w.tickLairs()
		w.tickFinds()
		w.trySpawnMobs()
		w.tickStrays()
		w.tickRats()
		w.tickMines()
		w.tickWatchers()
		w.tickPhones()
	}
	if w.persister != nil && w.tickCount%PlayerPersistInterval == 0 {
		w.snapshotNamedPlayers()
		w.saveCrops()
		w.persister.RecordClock(store.Clock{Ticks: w.clock, Weather: uint8(w.weather), WeatherUntil: w.weatherUntil})
	}
}

const longestStep = 16.0 // pixels

func (w *World) movePlayer(p *Player, dt float64) {
	if p.Sleep != Awake || (p.Fishing != nil && p.Fishing.State == FishFight) {
		return
	}
	switch p.Vehicle {
	case VehicleTrain:
		w.driveTrain(p, dt)
		return
	case VehiclePlane:
		w.flyPlane(p, dt)
		return
	case VehicleDrone:
		if w.autopilot(p, dt) {
			return
		}
	}
	var dx, dy float64
	if p.Input.Left {
		dx--
	}
	if p.Input.Right {
		dx++
	}
	if p.Input.Up {
		dy--
	}
	if p.Input.Down {
		dy++
	}
	if dx == 0 && dy == 0 {
		return
	}
	p.PlayUntil = 0
	if dx != 0 && dy != 0 {
		dx /= math.Sqrt2
		dy /= math.Sqrt2
	}
	step, x, y := w.speedOf(p)*dt, p.X, p.Y
	// The fast ones go in short steps, not to end up inside or beyond what is in
	// the way. The client does the same.
	n := math.Ceil(step / longestStep)
	for range int(n) {
		x, y = tilemap.MoveIn(w.solidFor(p), x, y, p.W, p.H, dx*step/n, dy*step/n)
	}
	gone := dist(x, y, p.X, p.Y)
	p.X, p.Y = x, y
	w.travel(p, gone)
	if p.Vehicle == VehicleTractor && gone > 0 {
		w.plow(p)
	}
}

// grantItemsCapped puts what fits of (item, count) in the bag and returns how
// many went in and how many were left over.
func (w *World) grantItemsCapped(p *Player, item ItemID, count int) (granted, overflow int) {
	granted = max(0, min(count, p.room(item)))
	if granted > 0 {
		p.Inventory[item] += granted
	}
	return granted, max(0, count) - granted
}

func (w *World) dropOnGround(item ItemID, count int, x, y float64) *GroundItem {
	if count <= 0 {
		return nil
	}
	w.nextGroundID++
	g := &GroundItem{ID: w.nextGroundID, Item: item, Count: count, X: x, Y: y, SpawnedAt: time.Now()}
	w.ground[g.ID] = g
	return g
}

// dropStored drops something that had already been gathered once.
func (w *World) dropStored(item ItemID, count int, x, y float64) {
	if g := w.dropOnGround(item, count, x, y); g != nil {
		g.Stored = true
	}
}

// tryDrop leaves some of an item on the ground, a step away so that it isn't
// picked up again at once.
func (w *World) tryDrop(p *Player, item ItemID, count int) {
	count = min(count, p.Inventory[item])
	if count <= 0 || p.aboard() {
		return
	}
	p.take(item, count)
	x, y := p.X, p.Y
	for _, d := range [...][2]float64{{0, 1}, {1, 0}, {-1, 0}, {0, -1}} {
		x, y = p.X+d[0]*dropDistance, p.Y+d[1]*dropDistance
		if !w.tmap.GetTile(int(x)/tilemap.TileSize, int(y)/tilemap.TileSize).IsSolid() {
			break
		}
	}
	w.dropStored(item, count, x, y)
	w.sendInventory(p)
	w.savePlayer(p)
}

const dropDistance = GroundItemPickupRadius + 14

// --- Digging and fighting ---

// processMining advances or resets a player's attempt to break a tile.
func (w *World) processMining(p *Player) {
	tx, ty := p.Input.MineX, p.Input.MineY
	if !p.Input.Mine || p.Fishing != nil || !w.canMine(p, tx, ty) {
		p.MineActive, p.MineDamage = false, 0
		return
	}
	tile := w.tmap.GetTile(tx, ty)
	if tile == tilemap.TileTree && w.gentle(p, "A árvore está viva e conversa com você. Você não consegue.") {
		return
	}
	need := tileNeeds[tile]
	weak := need.Power > 0 && bestTool(p, need.Category).MineMul < need.Power
	if !p.MineActive || p.MineTX != tx || p.MineTY != ty {
		p.MineActive, p.MineTX, p.MineTY, p.MineDamage = true, tx, ty, 0
		if weak {
			w.sendSysMsg(p, need.Says)
		}
	}
	if weak {
		return
	}
	p.MineDamage += mineDamageFor(p, tile)
	var wide ToolSpec // of a power tool
	for _, cat := range [...]ToolCategory{ToolPickaxe, ToolAxe} {
		if item, spec := bestToolItem(p, cat); toolMatchesTile(cat, tile) && spec.MineMul > 0 {
			if spec.Fuel != ItemNone {
				wide = spec
			}
			w.wearTool(p, item)
		}
	}
	if p.MineDamage >= tile.HP() {
		w.breakTile(p, tx, ty, tile)
		if wide.Fuel != ItemNone && regrowDays(tile) > 0 {
			w.breakAround(p, tx, ty, wide.Category, wide.MineMul)
		}
		w.drain(p, EnergyBreak)
		w.mayCollapse(p, tx, ty, time.Now())
		p.MineActive, p.MineDamage = false, 0
	}
}

func (w *World) breakTile(p *Player, tx, ty int, tile tilemap.Tile) {
	at := [2]int{tx, ty}
	if tile == tilemap.TileMineDoor {
		m := w.mineByDoor(tx, ty)
		if m == nil {
			return
		}
		if why := w.inUse(m); why != "" {
			w.sendSysMsg(p, why)
			return
		}
		w.closeMine(m)
	}
	switch tile {
	case tilemap.TileChest:
		w.spillContainer(tx, ty)
	case tilemap.TileStall:
		w.spillContainer(tx, ty)
		delete(w.stalls, at)
		w.save("stall", spotKey(tx, ty), nil)
	case tilemap.TileCampfire, tilemap.TileCampfireOut:
		w.forgetFire(tx, ty)
	case tilemap.TileFactory, tilemap.TileFactoryOn, tilemap.TileDerrick:
		w.spillContainer(tx, ty)
		delete(w.factories, at)
		w.save("factory", spotKey(tx, ty), nil)
	case tilemap.TileGenerator, tilemap.TileGeneratorOn:
		delete(w.generators, at)
		w.save("generator", spotKey(tx, ty), nil)
	case tilemap.TileSolar:
		delete(w.solars, at)
		w.save("solar", spotKey(tx, ty), nil)
	case tilemap.TileRobotBase, tilemap.TileAndroidBase:
		w.spillContainer(tx, ty)
		delete(w.robots, at)
		w.save("robot", spotKey(tx, ty), nil)
	case tilemap.TilePad, tilemap.TilePadRocket, tilemap.TilePadShip:
		w.clearPad(p, tx, ty)
	case tilemap.TileComputer, tilemap.TileComputerOn, tilemap.TileAntenna, tilemap.TileAntennaOn, tilemap.TileMicrowave, tilemap.TileMicrowaveOn,
		tilemap.TileGasLamp, tilemap.TilePump, tilemap.TileBulb, tilemap.TileBulbOn, tilemap.TileRadio, tilemap.TileRadioOn, tilemap.TileFridge, tilemap.TileFridgeOn,
		tilemap.TileHub, tilemap.TileHubOn, tilemap.TileSentinel, tilemap.TileSentinelOn, tilemap.TileGrower, tilemap.TileGrowerOn, tilemap.TileKitchen, tilemap.TileKitchenOn,
		tilemap.TileModule, tilemap.TileHealPod, tilemap.TileHealPodOn:
		w.spillContainer(tx, ty) // of those that have one
		if w.hubs[at] != nil {
			delete(w.hubs, at)
			w.save("hub", spotKey(tx, ty), nil)
		}
		if w.growers[at] != nil {
			delete(w.growers, at)
			w.save("grower", spotKey(tx, ty), nil)
		}
		delete(w.sentinels, at)
		delete(w.posts, at)
		w.save("post", spotKey(tx, ty), nil)
	case tilemap.TileBookcase:
		if s := w.shelves[at]; s != nil {
			x, y := tileCenter(tx, ty)
			for k, n := range s.Books {
				w.dropStored(bookOf(k), n, x, y)
			}
		}
		delete(w.shelves, at)
		w.save("shelf", spotKey(tx, ty), nil)
	}
	if days := regrowDays(tile); days > 0 && w.tmap.GeneratedAt(tx, ty) == tile {
		w.growBack(tx, ty, tile, days)
	}
	under := w.tmap.GroundAt(tx, ty)
	if tile == tilemap.TileDerrick {
		under = w.tmap.GeneratedAt(tx, ty)
	}
	if w.indoors(tileCenter(tx, ty)) {
		under = tilemap.TileFloor
	}
	w.put(tx, ty, under)
	if tile == tilemap.TileRailBridge { // nobody is left standing in the water
		for _, q := range w.players {
			if !q.aboard() {
				q.X, q.Y = w.freeSpotNear(q.X, q.Y)
			}
		}
	}
	if item, ok := dropTable[tile]; ok {
		if placed(tile) || tile == tilemap.TileCampfireOut { // it was theirs already
			_, over := w.grantItemsCapped(p, item, 1)
			w.dropStored(item, over, p.X, p.Y)
		} else {
			w.give(p, item, yieldOf(tile))
		}
		w.sendInventory(p)
	}
}

const (
	arrowSpeed  = 440.0
	arrowFlight = 980 * ms
	arrowDamage = 14
)

// processCombat hits what is on the tile the player points at, or shoots at
// it from afar with a bow. Reports whether the click was a blow, so it doesn't
// dig too.
func (w *World) processCombat(p *Player, now time.Time) bool {
	if p.HP <= 0 || !p.Input.Mine || p.Fishing != nil || p.Sleep != Awake || p.shines() {
		return false
	}
	tx, ty := p.Input.MineX, p.Input.MineY
	cx, cy := tileCenter(tx, ty)
	const half = tilemap.TileSize / 2
	var target *Mob
	for _, m := range w.mobs {
		r := mobTypes[m.Type].Size/2 + half
		if !harmless(m.Type) && math.Abs(m.X-cx) < r && math.Abs(m.Y-cy) < r {
			target = m
			break
		}
	}
	d := dist(cx, cy, p.X, p.Y)
	g := p.gun()
	if d > AttackRange || target != nil && g.close() {
		if target != nil {
			cx, cy = target.X, target.Y
		}
		d = max(1, dist(cx, cy, p.X, p.Y-8))
		if g != nil && now.After(p.NextAttackAt) {
			p.NextAttackAt = now.Add(g.Every)
			p.take(g.Ammo, 1)
			w.sendInventory(p)
			w.nextProjectileID++
			w.projectiles[w.nextProjectileID] = &Projectile{ID: w.nextProjectileID, OwnerPlayer: p.ID, Type: g.Type, X: p.X, Y: p.Y - 8,
				VX: (cx - p.X) / d * g.Speed, VY: (cy - p.Y + 8) / d * g.Speed, Damage: g.Damage,
				ExpiresAt: now.Add(g.Flight)}
			if g.Type == ShotSeek {
				w.projectiles[w.nextProjectileID].Target = w.seekFrom(cx, cy, seekSees)
				w.effect("shot", p.X, p.Y, effectReach, 1)
			}
			if g.Type == ShotPlasma {
				w.effect("shot", p.X, p.Y, effectReach, 2)
			}
			if g.Type == ShotShock {
				w.effect("shock", p.X, p.Y, effectReach, 0)
			}
			if g.Type == ShotBall {
				w.effect("shot", p.X, p.Y, effectReach, 0)
				w.noise(p.X, p.Y, now)
			}
		}
		return target != nil || g != nil
	}
	if target == nil {
		return false
	}
	if now.Before(p.NextAttackAt) {
		return true
	}
	p.NextAttackAt = now.Add(AttackCooldown)
	w.effect("blow", target.X, target.Y, blowReach, p.handles())
	w.hurtMob(p, target, p.AttackDamage(), now)
	if item, spec := bestToolItem(p, ToolSword); spec.DamageBonus > 0 {
		w.wearTool(p, item)
	}
	p.MineActive, p.MineDamage = false, 0
	return true
}

// arrowHits checks a player's arrow against the wild animals.
func (w *World) arrowHits(pr *Projectile, now time.Time) {
	for _, m := range w.mobs {
		r := mobTypes[m.Type].Size/2 + 6
		if pr.Type == ShotShock { // it jumps the last bit
			r += 8
		}
		if !harmless(m.Type) && math.Abs(m.X-pr.X) < r && math.Abs(m.Y-pr.Y) < r {
			if pr.Type == ShotPlasma {
				if p := w.players[pr.OwnerPlayer]; p != nil && !pr.through[m.ID] {
					if pr.through == nil {
						pr.through = map[uint32]bool{}
					}
					pr.through[m.ID] = true
					w.hurtMob(p, m, pr.Damage, now)
				}
				continue
			}
			delete(w.projectiles, pr.ID)
			if p := w.players[pr.OwnerPlayer]; p != nil {
				w.hurtMob(p, m, pr.Damage, now)
				if pr.Type == ShotShock {
					w.shock(p, m, now)
				}
			}
			return
		}
	}
}

// --- Building, crafting, using ---

func (w *World) recordContainer(key ContainerKey) {
	if c := w.containers[key]; w.persister != nil && c != nil {
		w.persister.RecordContainer(key.TX, key.TY, c.Inventory, false)
	}
}

// tryPlace puts an item on the map.
func (w *World) tryPlace(p *Player, tx, ty int, item ItemID) {
	cx, cy := tileCenter(tx, ty)
	if !w.tmap.InBounds(tx, ty) || !near(p.X, p.Y, cx, cy, MineRange) || p.Inventory[item] <= 0 || p.aboard() {
		return
	}
	if why := w.mayBuildAway(item, tx, ty); why != "" {
		w.sendSysMsg(p, why)
		return
	}
	if item == ItemTent {
		if w.tmap.Under(ty) {
			w.sendSysMsg(p, "Ninguém aguenta morar aqui embaixo. Monte a cabana lá em cima.")
			return
		}
		w.tryPitch(p, tx, ty)
		return
	}
	if z := w.zoneAt(tx, ty); !w.canEditTile(p, tx, ty) {
		if z == nil {
			w.sendSysMsg(p, "Esta mina é de outra pessoa.")
		} else if z.Type == ZoneSafe {
			if z.Owner != "" {
				w.sendSysMsg(p, "Aqui é a aldeia dos "+z.Owner+". Construa mais longe.")
			} else {
				w.sendSysMsg(p, "O chão do acampamento é de todos. Construa fora dele.")
			}
		} else {
			w.sendSysMsg(p, "Este terreno é de "+z.Owner+".")
		}
		return
	}
	for _, h := range w.homes { // the way in stays free
		if tx == h.TX && (ty == h.TY || ty == h.TY+1) {
			return
		}
	}
	if kind := barnKit(item); kind != 0 {
		w.tryRaiseBarn(p, tx, ty, kind)
		return
	}
	if kind, ok := CropForSeed(item); ok {
		if !p.knows(KnowFarming) {
			w.sendSysMsg(p, "Você ainda não sabe plantar.")
			return
		}
		w.tryPlant(p, tx, ty, item, kind)
		return
	}
	if item == ItemFertilizer {
		w.tryFertilize(p, tx, ty)
		return
	}
	if at, ok := AnimalForItem(item); ok {
		w.tryDeployAnimal(p, tx, ty, item, at)
		return
	}
	if item == ItemMine {
		w.tryOpenMine(p, tx, ty)
		return
	}
	t, ok := placeTable[item]
	now := w.tmap.GetTile(tx, ty)
	if t == tilemap.TileRail {
		if now.IsRail() || w.indoors(cx, cy) {
			return
		}
		if now == tilemap.TileWater {
			t, now = tilemap.TileRailBridge, tilemap.TileGrass
		}
	}
	if !ok || now.IsSolid() || now.IsCrop() || placed(now) || t.IsSolid() && w.tileOccupied(tx, ty) {
		return
	}
	if t == tilemap.TileStall && p.Name == "" {
		w.sendSysMsg(p, "Entre com uma conta para ter uma barraca.")
		return
	}
	if t == tilemap.TileBookcase && p.Name == "" {
		w.sendSysMsg(p, "Entre com uma conta para ter uma estante.")
		return
	}
	if (t == tilemap.TileFactory || t == tilemap.TileDerrick) && p.Name == "" {
		w.sendSysMsg(p, "Entre com uma conta para ter uma fábrica ou um poço.")
		return
	}
	if why := w.mayInstall(p, t, tx, ty); why != "" {
		w.sendSysMsg(p, why)
		return
	}
	if t == tilemap.TileDerrick && !w.onSeep(tx, ty) {
		w.sendSysMsg(p, "O poço precisa ficar em cima de uma poça de petróleo. Há poças no pântano, na neve e na praia.")
		return
	}
	if t == tilemap.TileAsphalt && w.indoors(cx, cy) {
		return
	}
	p.take(item, 1)
	w.sendInventory(p)
	w.put(tx, ty, t)
	switch t {
	case tilemap.TileFactory, tilemap.TileDerrick:
		key := ContainerKey{tx, ty}
		w.containers[key] = newContainer(nil)
		w.recordContainer(key)
		if t == tilemap.TileDerrick {
			delete(w.regrow, [2]int{tx, ty}) // the oil is taken by the well now
			w.save("grow", spotKey(tx, ty), nil)
		}
		f := &Factory{Owner: p.Name}
		w.factories[[2]int{tx, ty}] = f
		w.save("factory", spotKey(tx, ty), f)
	case tilemap.TileGenerator:
		g := &Generator{}
		w.generators[[2]int{tx, ty}] = g
		w.save("generator", spotKey(tx, ty), g)
	case tilemap.TileSolar, tilemap.TileRobotBase, tilemap.TilePad, tilemap.TileAndroidBase:
		w.install(p, t, tx, ty)
	case tilemap.TileGasLamp, tilemap.TilePump, tilemap.TileBulb, tilemap.TileRadio, tilemap.TileFridge, tilemap.TileComputer, tilemap.TileAntenna, tilemap.TileMicrowave,
		tilemap.TileHub, tilemap.TileSentinel, tilemap.TileGrower, tilemap.TileKitchen, tilemap.TileModule, tilemap.TileHealPod:
		w.install(p, t, tx, ty)
		if t == tilemap.TileFridge {
			key := ContainerKey{tx, ty}
			w.containers[key] = newContainer(nil)
			w.recordContainer(key)
		}
		w.posts[[2]int{tx, ty}] = t
		w.save("post", spotKey(tx, ty), t)
	case tilemap.TileChest, tilemap.TileStall:
		key := ContainerKey{tx, ty}
		w.containers[key] = newContainer(nil)
		w.recordContainer(key)
		if t == tilemap.TileStall {
			s := &Stall{Owner: p.Name}
			w.stalls[[2]int{tx, ty}] = s
			w.save("stall", spotKey(tx, ty), s)
		}
	case tilemap.TileBookcase:
		s := &Shelf{Owner: p.Name, Books: map[KnowID]int{}}
		w.shelves[[2]int{tx, ty}] = s
		w.save("shelf", spotKey(tx, ty), s)
	case tilemap.TileCampfire:
		w.lightFire(tx, ty, fireStart)
		p.Life.Fire = &[2]int{tx, ty}
	}
}

// tryCraft makes a recipe once.
func (w *World) tryCraft(p *Player, id uint8) {
	r := findRecipe(id)
	switch {
	case r == nil || !p.knows(r.Know) || !p.has(r.In):
		return
	case !w.nearStation(p, r.At):
		w.sendSysMsg(p, "Para isto você precisa estar perto "+stationNames[r.At]+".")
		return
	}
	if s, ok := primers[r.Out.Item]; ok && p.speaks(s) < fluent {
		w.sendSysMsg(p, "Só quem fala bem a "+tongueNames[s]+" consegue escrever este livro.")
		return
	}
	for _, in := range r.In {
		p.take(in.Item, in.Count)
	}
	_, over := w.grantItemsCapped(p, r.Out.Item, r.Out.Count)
	w.dropStored(r.Out.Item, over, p.X, p.Y)
	w.sendInventory(p)
	w.did(p, made(r.Out.Item), r.Out.Count)
}

// tryUse eats, heals or reads.
func (w *World) tryUse(p *Player, item ItemID) {
	if p.Inventory[item] <= 0 {
		return
	}
	if k := bookAbout(item); k != nil {
		w.tryStudy(p, k)
		return
	}
	if _, ok := primers[item]; ok {
		w.tryPrimer(p, item)
		return
	}
	if w.tryUseTool(p, item, time.Now()) {
		return
	}
	n := consumables[item]
	if n <= 0 || p.HP >= p.MaxHP() && item != ItemElixir {
		return
	}
	if item == ItemElixir {
		p.BraveUntil = w.after(braveTicks)
		w.sendSysMsg(p, "Uma coragem enorme toma conta de você. Vai durar algumas horas.")
	}
	p.HP = min(p.MaxHP(), p.HP+n)
	p.take(item, 1)
	w.sendInventory(p)
}

// tryInteract uses what is on a tile.
func (w *World) tryInteract(p *Player, tx, ty int) {
	cx, cy := tileCenter(tx, ty)
	if !w.tmap.InBounds(tx, ty) || !near(p.X, p.Y, cx, cy, MineRange+8) {
		return
	}
	if p.Sleep != Awake {
		p.Sleep = Awake
		return
	}
	if p.Fishing != nil || w.flying(p) {
		return
	}
	if w.tryCollectAnimal(p, tx, ty) || w.tryFeed(p, tx, ty, time.Now()) {
		return
	}
	if b := w.barnAt(tx, ty); b != nil {
		w.askBarn(p, proto.Ask{NPC: b.ID, N: BarnAskOpen})
		return
	}
	t := w.tmap.GetTile(tx, ty)
	if w.tryGather(p, tx, ty, t) || w.useRuin(p, tx, ty, t) {
		return
	}
	switch t {
	case tilemap.TileWater, tilemap.TileDeep:
		w.tryFish(p, tx, ty)
	case tilemap.TileCampfire:
		w.tendFire(p, tx, ty, true)
	case tilemap.TileCampfireOut:
		w.tendFire(p, tx, ty, false)
	case tilemap.TileBundle:
		w.takeBundle(p, tx, ty)
	case tilemap.TileStall:
		w.sendStall(p, tx, ty)
	case tilemap.TileBookcase:
		w.sendShelf(p, tx, ty)
	case tilemap.TileFactory, tilemap.TileFactoryOn, tilemap.TileDerrick:
		w.sendFactory(p, tx, ty)
	case tilemap.TileGenerator, tilemap.TileGeneratorOn:
		w.fillGenerator(p, tx, ty)
	case tilemap.TileRadio, tilemap.TileRadioOn:
		w.tryRadio(p, tx, ty)
	case tilemap.TileSolar:
		w.lookAtSolar(p, tx, ty)
	case tilemap.TileComputerOn:
		w.sendNet(p)
	case tilemap.TileComputer:
		w.sendSysMsg(p, "O computador está sem energia.")
	case tilemap.TileAntenna, tilemap.TileAntennaOn:
		w.sendSysMsg(p, antennaSays[t == tilemap.TileAntennaOn])
	case tilemap.TileMicrowave:
		w.sendSysMsg(p, "O micro-ondas está sem energia.")
	case tilemap.TileMicrowaveOn:
		w.sendSysMsg(p, "Ligado. Abra a janela Criar aqui perto para fazer pizza e pipoca.")
	case tilemap.TileRobotBase, tilemap.TileAndroidBase:
		w.sendRobot(p, tx, ty)
	case tilemap.TileHub, tilemap.TileHubOn:
		w.sendHub(p, tx, ty)
	case tilemap.TileGrower, tilemap.TileGrowerOn:
		w.sendGrower(p, tx, ty)
	case tilemap.TileSentinel:
		w.sendSysMsg(p, "A sentinela está sem energia. Ela precisa de um gerador ou de um painel solar por perto.")
	case tilemap.TileSentinelOn:
		w.sendSysMsg(p, "De olho em tudo. Nenhuma fera chega a nove passos daqui sem levar um choque.")
	case tilemap.TileKitchen:
		w.sendSysMsg(p, "A cozinha robótica está sem energia.")
	case tilemap.TileKitchenOn:
		w.sendSysMsg(p, "“O que vai ser hoje?” Abra a janela Criar aqui perto: ela faz tudo o que se faz no fogo, na geladeira e no micro-ondas, e mais.")
	case tilemap.TilePad, tilemap.TilePadRocket, tilemap.TilePadShip:
		w.sendPad(p, tx, ty)
	case tilemap.TileShip:
		w.sendShip(p, tx, ty)
	case tilemap.TileCapsule:
		w.useCapsule(p, time.Now())
	case tilemap.TileModule:
		w.useModule(p)
	case tilemap.TileHealPod:
		w.sendSysMsg(p, "A câmara de cura está sem energia.")
	case tilemap.TileHealPodOn:
		w.usePod(p, tx, ty)
	case tilemap.TilePortal:
		w.usePortal(p, tx, ty)
	case tilemap.TileSecret:
		w.useSecret(p, tx, ty)
	case tilemap.TileSpirit:
		w.askSpirit(p, tx, ty)
	case tilemap.TileTelegraph:
		w.sendWire(p, tx, ty)
	case tilemap.TileMineDoor:
		if m := w.mineByDoor(tx, ty); m != nil {
			w.takeLadder(p, m, 1, false)
		}
	case tilemap.TileLadderDown:
		if m, level := w.mineAt(tx, ty); m != nil && level < mineLevels {
			w.takeLadder(p, m, level+1, false)
		}
	case tilemap.TileLadderUp:
		if m, level := w.mineAt(tx, ty); m != nil {
			w.takeLadder(p, m, level-1, true)
		}
	case tilemap.TileKeg:
		w.lightKeg(p, tx, ty)
	case tilemap.TileBushBare:
		w.sendSysMsg(p, "Já colheram tudo. Amanhã tem mais.")
	case tilemap.TileDoorClosed:
		w.put(tx, ty, tilemap.TileDoorOpen)
	case tilemap.TileDoorOpen:
		if !w.tileOccupied(tx, ty) {
			w.put(tx, ty, tilemap.TileDoorClosed)
		}
	case tilemap.TileNotices:
		w.askBoard(p, BoardAskOpen, int(w.tmap.SideOf(tx)), 0)
	case tilemap.TileBed:
		if !w.canEditTile(p, tx, ty) && !w.openBed(tx, ty) {
			w.sendSysMsg(p, "Esta cama é de outra pessoa.")
			return
		}
		w.trySleep(p, SleepBed, cx, cy)
	case tilemap.TileChest, tilemap.TileFridge, tilemap.TileFridgeOn:
		if !w.canEditTile(p, tx, ty) {
			w.sendSysMsg(p, "Isto não é seu.")
			return
		}
		w.sendChestState(p, tx, ty)
	case tilemap.TileGrass, tilemap.TileDirt:
		switch {
		case p.Inventory[ItemHoe] == 0 || !p.knows(KnowFarming):
		case !w.canEditTile(p, tx, ty):
			w.sendSysMsg(p, "Aqui não dá para plantar.")
		default:
			w.drain(p, EnergyFarm)
			w.put(tx, ty, tilemap.TileSoil)
		}
	default:
		if t.IsCrop() {
			w.tryHarvest(p, tx, ty)
		}
	}
}

// --- What each client sees ---

func (w *World) sendTick(p *Player) {
	if len(p.Outbound) > outboundBusy {
		return // a newer one will do
	}
	msg := proto.Tick{
		T: proto.TypeTick, Seq: p.LastSeq, X: p.X, Y: p.Y,
		HP: p.HP, MaxHP: p.MaxHP(), Sleep: uint8(p.Sleep), AttackDmg: p.AttackDamage(),
		Chill: p.Chill, Speed: w.speedOf(p), Vehicle: uint8(p.Vehicle),
		Wear: w.wear(p), Brave: w.brave(p), Plays: w.playing(p), Torch: w.torch(p), Bag: p.bagCap(), Pack: p.pack(), TimeOfDay: w.TimeOfDay(),
		Others: w.visibleOthers(p), Mobs: w.visibleMobs(p), Animals: w.visibleAnimals(p),
		NPCs: w.npcsFor(p), GroundItems: w.visibleGroundItems(p), Projectiles: w.visibleProjectiles(p),
		Robots: w.visibleRobots(p), Charge: p.charge(), Patch: p.PatchUntil > w.clock,
		Nano: w.nanoHours(p), Auto: p.Vehicle == VehicleDrone && p.FlyTo != nil, Translated: p.translated,
		Air: w.airLeft(p), Pets: w.visiblePets(p), Hands: w.visibleHands(p),
	}
	w.send(p, msg)
}

func (w *World) visibleOthers(p *Player) []proto.OtherState {
	out := make([]proto.OtherState, 0, len(w.players))
	for _, q := range w.players {
		if q == p || !near(p.X, p.Y, q.X, q.Y, (VisRadius+1)*tilemap.ChunkSize*tilemap.TileSize) {
			continue
		}
		o := proto.OtherState{ID: q.ID, Name: q.Name, Look: q.Look, X: q.X, Y: q.Y, Vehicle: uint8(q.Vehicle), Sleep: uint8(q.Sleep),
			Side: uint8(q.Life.Side), Wear: w.wear(q), Pack: q.pack(), Brave: w.brave(q), Plays: w.playing(q), Host: q.Host, Torch: w.torch(q), Away: q.Away, Light: q.shines(), Form: q.form()}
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
	const chunkPx = tilemap.ChunkSize * tilemap.TileSize
	pcx, pcy := int(p.X)/chunkPx, int(p.Y)/chunkPx
	w.startMap(p)
	for cy := pcy - VisRadius; cy <= pcy+VisRadius; cy++ {
		for cx := pcx - VisRadius; cx <= pcx+VisRadius; cx++ {
			if !w.tmap.HasChunk(cx, cy) {
				continue
			}
			key := tilemap.ChunkKey{CX: cx, CY: cy}
			if _, ok := p.Sent[key]; ok {
				continue
			}
			data, err := json.Marshal(proto.Chunk{T: proto.TypeChunk, CX: cx, CY: cy, Tiles: w.tmap.EnsureChunk(cx, cy).TilesAsUint16()})
			if err != nil {
				continue
			}
			if len(p.Outbound) > outboundBusy {
				return // the rest goes once this has been read
			}
			w.push(p, data)
			p.Sent[key] = struct{}{}
			if i := cy*w.tmap.WidthChunks + cx; i/8 < len(p.Life.Seen) && p.Life.Began {
				p.Life.Seen[i/8] |= 1 << (i % 8)
			}
		}
	}
}

func (w *World) sendSysMsg(p *Player, text string) {
	w.send(p, proto.SysMsg{T: proto.TypeSysMsg, Text: text})
}

// MapCellTiles is the side of one square of the map window.
const MapCellTiles = 8

// Overview draws the whole land, one letter per square, row by row.
func (w *World) Overview() string { return w.overview() }

func (w *World) drawOverview() string {
	letters := map[tilemap.Biome]byte{tilemap.BiomePlains: 'p', tilemap.BiomeForest: 'f', tilemap.BiomeQuarry: 'q', tilemap.BiomeMountain: 'm',
		tilemap.BiomeSnow: 's', tilemap.BiomeSwamp: 'w', tilemap.BiomeGreatForest: 'g', tilemap.BiomeBeach: 'b', tilemap.BiomeIce: 'i', tilemap.BiomeSea: 'a'}
	out := make([]byte, 0, w.tmap.WidthTiles()*w.tmap.HeightTiles()/MapCellTiles/MapCellTiles)
	for ty := MapCellTiles / 2; ty < w.tmap.HeightTiles(); ty += MapCellTiles {
		for tx := MapCellTiles / 2; tx < w.tmap.WidthTiles(); tx += MapCellTiles {
			c := letters[w.tmap.BiomeAt(tx, ty)]
			switch w.tmap.GroundAt(tx, ty) {
			case tilemap.TileWater:
				c = 'a'
			case tilemap.TileDeep:
				c = 'd'
			}
			out = append(out, c)
		}
	}
	return string(out)
}

// Scene is what a client needs to know about the world when it arrives.
type Scene struct {
	Builds []proto.Build
	NPCs   []proto.NPCInfo
	Life   Life
	X, Y   float64
}

// SceneFor is safe to call from any goroutine while the world runs.
func (w *World) SceneFor(id string) Scene {
	resp := make(chan Scene, 1)
	w.commands <- sceneCmd{id, resp}
	return <-resp
}

type sceneCmd struct {
	id   string
	resp chan Scene
}

func (c sceneCmd) apply(w *World) {
	s := Scene{Builds: w.clanBuilds()}
	for _, h := range w.homes {
		s.Builds = append(s.Builds, w.homeBuild(h))
	}
	for _, b := range w.barns {
		s.Builds = append(s.Builds, w.barnBuild(b))
	}
	for _, v := range w.venues {
		s.Builds = append(s.Builds, w.venueBuild(v))
	}
	for _, n := range w.npcs {
		s.NPCs = append(s.NPCs, proto.NPCInfo{ID: n.ID, Name: n.name(), Role: uint8(n.Role), Side: uint8(n.Side)})
	}
	if p := w.players[c.id]; p != nil {
		s.Life, s.X, s.Y = p.Life, p.X, p.Y
		s.Life.Seen = append([]byte(nil), p.Life.Seen...)
	}
	c.resp <- s
}

// Handle runs one of the messages that only concern the game. data is the
// whole JSON message.
func (w *World) Handle(id, kind string, data []byte) { w.commands <- askCmd{id, kind, data} }

type askCmd struct {
	id, kind string
	data     []byte
}

func (c askCmd) apply(w *World) {
	p := w.players[c.id]
	var a proto.Ask
	if p == nil || json.Unmarshal(c.data, &a) != nil {
		return
	}
	if c.kind == proto.TypeAway {
		w.setAway(p, a.N == 1)
		return
	}
	if p.Away {
		return
	}
	switch c.kind {
	case proto.TypeSurvey:
		w.trySurvey(p, a.List)
	case proto.TypeBegin:
		if a.N == 0 || a.N == 1 {
			w.tryBegin(p, tilemap.Side(a.N))
		}
	case proto.TypeTalk:
		w.tryTalk(p, a.NPC)
	case proto.TypeKnock:
		w.knock(p, a.NPC)
	case proto.TypeTown:
		w.askTown(p, a)
	case proto.TypeSwap:
		w.trySwap(p, a.NPC, a.N, ItemID(a.Item))
	case proto.TypeSellBook:
		w.trySellBook(p, a.NPC, ItemID(a.Item))
	case proto.TypeLesson:
		w.tryLesson(p, a.NPC, KnowID(a.Know))
	case proto.TypeClass:
		w.tryClass(p, a.NPC)
	case proto.TypeTell:
		w.tryTell(p, a.NPC, KnowID(a.Know))
	case proto.TypeWrite:
		w.tryWrite(p, KnowID(a.Know), a.N == 1)
	case proto.TypeShelfPut, proto.TypeShelfTake, proto.TypeShelfStudy:
		w.shelfAsk(p, c.kind, a.TX, a.TY, KnowID(a.Know))
	case proto.TypeFactorySet:
		w.trySetFactory(p, a.TX, a.TY, a.N)
	case proto.TypeMount:
		w.tryToggleMount(p, a.N == 1)
	case proto.TypeDrop:
		w.tryDrop(p, ItemID(a.Item), a.N)
	case proto.TypeShip:
		w.tryShip(p, a.TX, a.TY)
	case proto.TypeRealm:
		w.askRealm(p, a.N)
	case proto.TypeRuinPick:
		w.ruinPick(p, a.N)
	case proto.TypeSpeak:
		w.speak(p, uint32(max(0, a.NPC)), a.TX, a.TY)
	case proto.TypeHelp:
		w.help(p, uint32(max(0, a.NPC)), a.TX, a.TY)
	case proto.TypeBlink:
		w.blink(p, a.TX, a.TY, time.Now())
	case proto.TypeForm:
		w.takeForm(p, a.N)
	case proto.TypePower:
		w.usePower(p, int(a.Know), a.N, time.Now())
	case proto.TypeAccept:
		w.accept(p, a.To, time.Now())
	case proto.TypeMeet, proto.TypeTeach, proto.TypeGive, proto.TypeHeal:
		q := w.players[a.To]
		if q == nil || q == p || !near(p.X, p.Y, q.X, q.Y, teachRange) {
			return
		}
		if q.Away {
			w.sendSysMsg(p, "Essa pessoa abriu o menu. Espere ela voltar.")
			return
		}
		switch c.kind {
		case proto.TypeMeet:
			w.sendMeet(p, q)
		case proto.TypeTeach:
			w.tryTeach(p, q, KnowID(a.Know))
		case proto.TypeHeal:
			w.healOther(p, q)
		default:
			w.tryGive(p, q, ItemID(a.Item), a.N)
		}
	case proto.TypeBarn:
		w.askBarn(p, a)
	case proto.TypeBoard:
		w.askBoard(p, a.N, a.NPC, a.Count)
	case proto.TypePet:
		w.askPet(p, a.NPC, a.N, a.Count, a.Text)
	case proto.TypeGrowHome:
		w.tryGrowHome(p)
	case proto.TypeMindHome:
		w.tryMindHome(p)
	case proto.TypeLeaveHome:
		w.tryLeaveHome(p)
	case proto.TypeStallSet:
		w.trySetStall(p, a.TX, a.TY, a.Offers)
	case proto.TypeNet, proto.TypeNetPut, proto.TypeNetStudy, proto.TypeNetMail, proto.TypeNetMap:
		w.netAsk(p, c.kind, a)
	case proto.TypeRobotSet:
		w.trySetRobot(p, a)
	case proto.TypeHubSet:
		w.trySetHub(p, a)
	case proto.TypeGrowerSet:
		w.trySetGrower(p, a.TX, a.TY, a.N)
	case proto.TypeFlyTo:
		w.flyTo(p, a.TX, a.TY)
	case proto.TypeFind:
		w.find(p, ItemID(a.Item))
	case proto.TypePadSet:
		w.trySetPad(p, a.TX, a.TY, a.N)
	case proto.TypeStallBuy:
		w.tryStallBuy(p, a.TX, a.TY, a.N)
	}
}
