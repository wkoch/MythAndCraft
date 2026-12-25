package game

import (
	"context"
	"encoding/json"
	"log"
	"math"
	"strings"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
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

// savePlayer queues a snapshot of a named player's progress.
func (w *World) savePlayer(p *Player) {
	if w.persister != nil && p.Name != "" {
		w.persister.RecordPlayer(p, w.Day())
	}
}

// inventoryTotal counts every item but coins. Machines are limited by it.
func inventoryTotal(inv map[ItemID]int) int {
	n := 0
	for id, c := range inv {
		if c > 0 && id != ItemCoin { // coins take no room
			n += c
		}
	}
	return n
}

// snapshotNamedPlayers pushes a (x, y, inventory, xp) snapshot to the
// persister for every named player currently online, so disconnects
// from crash/kill still preserve recent progress.
func (w *World) snapshotNamedPlayers() {
	for _, p := range w.players {
		w.savePlayer(p)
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
	if p.ToolWear[item] < spec.Durability {
		return
	}
	p.ToolWear[item] = 0
	if spec.Fuel != ItemNone {
		p.take(spec.Fuel, 1)
		w.sendInventory(p)
		if p.Inventory[spec.Fuel] == 0 {
			w.sendSysMsg(p, "A gasolina acabou. A ferramenta parou.")
		}
		return
	}
	// Tool breaks: consume one, tell the player.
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
	if st := w.stalls[[2]int{tx, ty}]; st != nil && st.Owner != p.Name {
		return false
	}
	if s := w.shelves[[2]int{tx, ty}]; s != nil && s.Owner != p.Name {
		return false
	}
	if f := w.factories[[2]int{tx, ty}]; f != nil && f.Owner != p.Name {
		return false
	}
	if r := w.robots[[2]int{tx, ty}]; r != nil && r.Owner != p.Name {
		return false
	}
	if h := w.hubs[[2]int{tx, ty}]; h != nil && h.Owner != p.Name {
		return false
	}
	if g := w.growers[[2]int{tx, ty}]; g != nil && g.Owner != p.Name {
		return false
	}
	if d := w.pads[[2]int{tx, ty}]; d != nil && (d.Owner != p.Name || d.At != 0 || d.Berth > 0) {
		return false
	}
	if m := w.mineByDoor(tx, ty); m != nil && m.Owner != p.Name {
		return false
	}
	if _, lit := w.fuses[[2]int{tx, ty}]; lit {
		return false
	}
	for _, h := range w.homes { // the house itself changes only by its door
		if h.contains(tx, ty) {
			return false
		}
	}
	return w.tmap.GetTile(tx, ty).HP() > 0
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
	if t := &cropTypes[kind]; !w.inSeason(t, tx, ty) {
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
	case !w.inSeason(c.kind(), tx, ty):
		w.uproot(p, key, c)
	default:
		w.tryWater(p, key, c)
	}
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
	if z := w.zoneAt(tx, ty); z == nil {
		w.sendSysMsg(p, "Solte os animais no terreno da sua casa.")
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
	a := w.addAnimal(at, cx, cy, p.Name)
	w.sendInventory(p)
	for _, b := range w.barnsOf(p.Name, 0) {
		if w.settle(b, a) {
			w.saveBarn(b)
			break
		}
	}
}

// tickAnimals runs passive livestock AI: idle wander near the placement
// origin. Produce readiness is time-derived (computed in visibleAnimals),
// so no per-tick produce bookkeeping is needed here.
func (w *World) tickAnimals(dt float64, now time.Time) {
	for _, a := range w.animals {
		if a.barn != nil && w.tickHoused(a, dt, now) {
			continue
		}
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
		if atx != tx || aty != ty || a.in {
			continue
		}
		if a.Owner != "" && a.Owner != p.Name {
			// Keep looking: one of the player's own may share the tile.
			foreign = true
			continue
		}
		if a.ready(now) {
			spec := animalTypes[a.Type]
			w.give(p, spec.Produce, 1)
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
		if a.in {
			continue
		}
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
		w.push(p, data)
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
	w.push(p, data)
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

// tickMeleeMob closes distance and swings. Movement respects tile
// collision; attacks land only when center-to-center ≤ MeleeRange.
func (w *World) tickMeleeMob(m *Mob, spec MobTypeSpec, target *Player, dx, dy, d, dt float64, now time.Time) {
	if d > spec.MeleeRange {
		step := spec.Speed * dt
		w.moveMob(m, spec, dx/d*step, dy/d*step)
		return
	}
	if now.After(m.NextAttackAt) {
		w.applyMobHit(target, spec.Damage)
		w.effect("claw", m.X, m.Y, blowReach, int(m.Type))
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
		w.effect("claw", m.X, m.Y, blowReach, int(m.Type))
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
	keeps := 100 - p.armor()
	if w.brave(p) {
		keeps /= 2
	}
	if w.nano(p) {
		keeps = keeps * (100 - nanoStops) / 100
	}
	w.drain(p, max(1, int16(int(damage)*keeps/100)))
	p.Sleep = Awake
	w.stopFishing(p)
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
		// A fast one crosses more than a whole creature in one tick: it goes in
		// short steps, so it can't jump over what is in the way.
		n := int(math.Ceil(math.Hypot(pr.VX, pr.VY) * dt / projectileStep))
		for i := 0; i < n && w.projectiles[id] == pr; i++ {
			w.moveProjectile(id, pr, dt/float64(n), now)
		}
	}
}

// projectileStep is how far a projectile goes between two looks at what is there.
const projectileStep = 10.0

func (w *World) moveProjectile(id uint32, pr *Projectile, dt float64, now time.Time) {
	if pr.Type == ShotSeek {
		w.seek(pr, dt)
	}
	pr.X += pr.VX * dt
	pr.Y += pr.VY * dt
	// Terrain stop — walls etc. absorb arrows.
	tx := int(pr.X) / tilemap.TileSize
	ty := int(pr.Y) / tilemap.TileSize
	if by := w.players[pr.OwnerPlayer]; pr.Type == ShotBall && by != nil && w.tmap.GetTile(tx, ty) == tilemap.TileKeg && w.canEditTile(by, tx, ty) {
		delete(w.fuses, [2]int{tx, ty})
		delete(w.projectiles, id)
		w.explode(tx, ty, by, now)
		return
	}
	if w.tmap.IsSolid(tx, ty) || (pr.OwnerPlayer == "" && w.inSafeZone(pr.X, pr.Y)) {
		delete(w.projectiles, id)
		return
	}
	if pr.OwnerPlayer != "" {
		w.arrowHits(pr, now)
		return
	}
	// Player hit: first overlap wins.
	for _, p := range w.players {
		if p.HP <= 0 || p.Away || p.Sleep == SleepBed || w.flying(p) {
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
			VX:   pr.VX,
			VY:   pr.VY,
		})
	}
	return out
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
			if p.HP <= 0 || p.Away || w.flying(p) {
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
		if !g.Stored {
			w.did(best, got(g.Item), granted)
		}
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

// spillContainer drops every stack in the chest at (tx, ty) onto the
// ground at the tile center, then removes the container. No-op if no
// container exists there.
func (w *World) spillContainer(tx, ty int) {
	key := ContainerKey{TX: tx, TY: ty}
	c, ok := w.containers[key]
	if !ok {
		return
	}
	cx := float64(tx)*tilemap.TileSize + tilemap.TileSize/2
	cy := float64(ty)*tilemap.TileSize + tilemap.TileSize/2
	for item, count := range c.Inventory {
		if count > 0 {
			w.dropStored(item, count, cx, cy)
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
	if !ok || !w.mayStore(p, tx, ty) {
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
		room := w.chestRoom(tx, ty, c, item)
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
		room := p.room(item)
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

// mayStore reports whether a player may use the goods on a tile: a stall's and
// a factory's are their owner's, a chest is of whoever has the land.
func (w *World) mayStore(p *Player, tx, ty int) bool {
	at := [2]int{tx, ty}
	if st := w.stalls[at]; st != nil {
		return st.Owner == p.Name && p.Name != ""
	}
	if f := w.factories[at]; f != nil {
		return f.Owner == p.Name && p.Name != ""
	}
	if r := w.robots[at]; r != nil {
		return r.Owner == p.Name && p.Name != ""
	}
	if h := w.hubs[at]; h != nil {
		return h.Owner == p.Name && p.Name != ""
	}
	if g := w.growers[at]; g != nil {
		return g.Owner == p.Name && p.Name != ""
	}
	if b := w.barnAt(tx, ty); b != nil {
		return b.Owner == p.Name && p.Name != ""
	}
	if v := w.venueAt(tx, ty); v != nil {
		return v.Built && v.Owner == p.Name && p.Name != ""
	}
	return w.canEditTile(p, tx, ty)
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
func (w *World) sendChestState(p *Player, tx, ty int) { w.sendChestStateAs(p, tx, ty, false) }

func (w *World) sendChestStateAs(p *Player, tx, ty int, update bool) {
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
	most, kinds := w.chestCap(tx, ty)
	msg := proto.ChestState{T: proto.TypeChestState, TX: tx, TY: ty, Cap: most, Kinds: kinds, Items: items, Update: update}
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}
	w.push(p, data)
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
	w.say(p, from, text)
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
	return w.campSpot(w.tmap.SideOf(tx))
}

// --- commands ---

type command interface{ apply(*World) }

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
	p := w.actor(c.id)
	if p == nil {
		return
	}
	w.tryPlace(p, c.tx, c.ty, c.item)
}

type craftCmd struct {
	id  string
	rid uint8
}

func (c craftCmd) apply(w *World) {
	p := w.actor(c.id)
	if p == nil {
		return
	}
	w.tryCraft(p, c.rid)
}

type useCmd struct {
	id   string
	item ItemID
}

func (c useCmd) apply(w *World) {
	p := w.actor(c.id)
	if p == nil {
		return
	}
	w.tryUse(p, c.item)
}

type interactCmd struct {
	id     string
	tx, ty int
}

func (c interactCmd) apply(w *World) {
	p := w.actor(c.id)
	if p == nil {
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
	p := w.actor(c.id)
	if p == nil {
		return
	}
	w.tryChestTransfer(p, c.tx, c.ty, c.item, c.count, c.toChest)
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
	if p.Away { // only the ack goes on
		p.LastSeq = max(p.LastSeq, c.in.Seq)
		return
	}
	if c.in.Seq <= p.LastSeq {
		// Stale or reordered: keep the held-key/mine state but do not
		// rewind the ack.
		p.Input = Input{
			Seq: p.LastSeq,
			Up:  c.in.Up, Down: c.in.Down, Left: c.in.Left, Right: c.in.Right,
			Mine: c.in.Mine, MineX: c.in.MineX, MineY: c.in.MineY,
			AimX: c.in.AimX, AimY: c.in.AimY,
		}
		return
	}
	p.Input = c.in
	p.LastSeq = c.in.Seq
}
