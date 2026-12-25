package game

import (
	"math"
	"math/rand"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// MobType is a stable wire identifier for a wild creature. Append-only.
type MobType uint8

const (
	MobNone     MobType = 0
	MobWolf     MobType = 2
	MobSkeleton MobType = 3
	MobOgre     MobType = 4
	MobYeti     MobType = 5
	MobVampire  MobType = 6
	MobGhost    MobType = 7
	MobBoar     MobType = 8
	MobBear     MobType = 9
	MobJaguar   MobType = 10

	MobBat   MobType = 11 // these two live in the mines (mine.go)
	MobGolem MobType = 12

	MobRabbit     MobType = 13
	MobDeer       MobType = 14
	MobMammoth    MobType = 15
	MobSabertooth MobType = 16 // West
	MobTiger      MobType = 17 // East
	MobAurochs    MobType = 18 // becomes a cow
	MobWildHorse  MobType = 19
	MobFowl       MobType = 20 // becomes a chicken
	MobDragon     MobType = 21 // West; see folk.go
	MobRyu        MobType = 22 // East
	MobWatcher    MobType = 23 // guards the ruins of the Moon
	MobPup        MobType = 24 // these two may become pets (pet.go)
	MobStray      MobType = 25
	MobRat        MobType = 26 // after the crops
)

// Mood is how a creature takes people.
type Mood uint8

const (
	Hunter Mood = iota // attacks on sight
	Prey               // runs away
	Calm               // minds its own business until it is hurt
)

// MobTypeSpec holds the stats of a kind. Those that shoot have a ShootRange,
// the IdealRange they keep from the target and a ProjectileSpeed.
type MobTypeSpec struct {
	Type       MobType
	Mood       Mood
	MaxHP      int16
	Speed      float64 // px/s while running; wandering uses half
	Damage     int16
	AttackCD   time.Duration
	MeleeRange float64 // center to center
	AggroRange float64 // notices people from here, to attack or to run
	Size       float64 // AABB side
	Night      bool    // sleeps by day
	Bold       bool    // doesn't fear fire

	ShootRange, IdealRange, ProjectileSpeed float64
}

const ms = time.Millisecond

var mobTypes = map[MobType]MobTypeSpec{
	MobRabbit:     {Type: MobRabbit, Mood: Prey, MaxHP: 8, Speed: 150, AggroRange: 120, Size: 14},
	MobFowl:       {Type: MobFowl, Mood: Prey, MaxHP: 8, Speed: 120, AggroRange: 90, Size: 16},
	MobDeer:       {Type: MobDeer, Mood: Prey, MaxHP: 24, Speed: 185, AggroRange: 170, Size: 24},
	MobWildHorse:  {Type: MobWildHorse, Mood: Prey, MaxHP: 60, Speed: 175, AggroRange: 90, Size: 28},
	MobAurochs:    {Type: MobAurochs, Mood: Calm, MaxHP: 70, Speed: 110, Damage: 11, AttackCD: 1200 * ms, MeleeRange: 36, AggroRange: 260, Size: 30},
	MobMammoth:    {Type: MobMammoth, Mood: Calm, MaxHP: 260, Speed: 95, Damage: 28, AttackCD: 1700 * ms, MeleeRange: 56, AggroRange: 320, Size: 52},
	MobBoar:       {Type: MobBoar, Mood: Calm, MaxHP: 40, Speed: 130, Damage: 7, AttackCD: 1000 * ms, MeleeRange: 32, AggroRange: 240, Size: 26},
	MobWolf:       {Type: MobWolf, MaxHP: 28, Speed: 125, Damage: 7, AttackCD: 900 * ms, MeleeRange: 30, AggroRange: 210, Size: 22},
	MobBear:       {Type: MobBear, MaxHP: 120, Speed: 105, Damage: 16, AttackCD: 1500 * ms, MeleeRange: 40, AggroRange: 200, Size: 36},
	MobJaguar:     {Type: MobJaguar, MaxHP: 55, Speed: 165, Damage: 9, AttackCD: 1000 * ms, MeleeRange: 32, AggroRange: 260, Size: 26, Night: true},
	MobSabertooth: {Type: MobSabertooth, MaxHP: 95, Speed: 150, Damage: 15, AttackCD: 1200 * ms, MeleeRange: 36, AggroRange: 280, Size: 30, Night: true},
	MobTiger:      {Type: MobTiger, MaxHP: 85, Speed: 162, Damage: 14, AttackCD: 1100 * ms, MeleeRange: 36, AggroRange: 280, Size: 30, Night: true},
	MobYeti:       {Type: MobYeti, MaxHP: 140, Speed: 85, Damage: 18, AttackCD: 1200 * ms, MeleeRange: 40, AggroRange: 260, Size: 38, Night: true},
	MobOgre:       {Type: MobOgre, MaxHP: 200, Speed: 80, Damage: 22, AttackCD: 1500 * ms, MeleeRange: 42, AggroRange: 240, Size: 40, Night: true},
	MobVampire:    {Type: MobVampire, MaxHP: 70, Speed: 135, Damage: 12, AttackCD: 900 * ms, MeleeRange: 30, AggroRange: 260, Size: 24, Night: true},
	MobSkeleton: {Type: MobSkeleton, MaxHP: 25, Speed: 60, Damage: 7, AttackCD: 1500 * ms, MeleeRange: 28, AggroRange: 300, Size: 22, Night: true,
		ShootRange: 320, IdealRange: 200, ProjectileSpeed: 260},
	MobGhost: {Type: MobGhost, MaxHP: 40, Speed: 80, Damage: 8, AttackCD: 1400 * ms, MeleeRange: 28, AggroRange: 300, Size: 24, Night: true,
		ShootRange: 300, IdealRange: 180, ProjectileSpeed: 220},
	MobBat:   {Type: MobBat, MaxHP: 14, Speed: 150, Damage: 5, AttackCD: 1000 * ms, MeleeRange: 26, AggroRange: 190, Size: 16},
	MobGolem: {Type: MobGolem, MaxHP: 190, Speed: 62, Damage: 24, AttackCD: 1700 * ms, MeleeRange: 42, AggroRange: 200, Size: 38, Bold: true},
	MobWatcher: {Type: MobWatcher, MaxHP: 240, Speed: 78, Damage: 21, AttackCD: 1500 * ms, MeleeRange: 34, AggroRange: 330, Size: 30,
		ShootRange: 330, IdealRange: 210, ProjectileSpeed: 300},
	MobPup:    {Type: MobPup, Mood: Calm, MaxHP: 20, Speed: 120, AggroRange: 1, Size: 16},
	MobStray:  {Type: MobStray, Mood: Calm, MaxHP: 20, Speed: 115, AggroRange: 1, Size: 14},
	MobRat:    {Type: MobRat, Mood: Prey, MaxHP: 4, Speed: 140, AggroRange: 62, Size: 10},
	MobDragon: dragon(MobDragon),
	MobRyu:    dragon(MobRyu),
}

func dragon(t MobType) MobTypeSpec {
	return MobTypeSpec{Type: t, MaxHP: 3600, Speed: 92, Damage: 34, AttackCD: 1200 * ms, MeleeRange: 74, AggroRange: 300, Size: 60, Bold: true,
		ShootRange: 340, IdealRange: 60, ProjectileSpeed: 230}
}

// MobTypeSpecs returns every kind, by ID.
func MobTypeSpecs() []MobTypeSpec {
	var out []MobTypeSpec
	for id := 1; id <= 255; id++ {
		if s, ok := mobTypes[MobType(id)]; ok {
			out = append(out, s)
		}
	}
	return out
}

// Mob is a wild creature. Only the world goroutine changes it.
type Mob struct {
	ID           uint32
	Type         MobType
	X, Y         float64
	OriginX      float64
	OriginY      float64
	HP           int16
	WanderTX     float64
	WanderTY     float64
	WanderUntil  time.Time
	NextAttackAt time.Time

	Angry  time.Time // until then, it fights back
	Scared time.Time // until then, it keeps running
	Calmed time.Time // until then, it isn't afraid
	Fed    int       // times someone fed it

	Spooked        time.Time // until then, it runs from this spot
	SpookX, SpookY float64

	Stunned time.Time // until then, it can't move

	Helped bool // by someone enlightened (light.go)

	// Of a rat.
	plant [2]int    // the one it is after
	last  [2]int    // the one before
	eatAt time.Time // when it will be done with it
	eaten int
}

const (
	PlayerMaxHP    int16   = 100
	AttackRange    float64 = MineRange
	attackRangeSq  float64 = MineRange * MineRange
	AttackDamage   int16   = 5
	AttackCooldown         = 400 * ms

	MobSpawnInterval         = 40   // ticks: 2 s
	MobSpawnChance   float64 = 0.22 // per chunk in view and below its limit
	MobPlayerKeepout float64 = 420  // out of sight
	mobForgetRange   float64 = 2600
)

// mobLoot is what each kind leaves.
var mobLoot = map[MobType][]ItemCount{
	MobRabbit:     {{ItemMeat, 1}, {ItemHide, 1}},
	MobFowl:       {{ItemMeat, 1}, {ItemFeather, 3}},
	MobDeer:       {{ItemMeat, 3}, {ItemHide, 2}, {ItemBone, 1}},
	MobWildHorse:  {{ItemMeat, 3}, {ItemHide, 2}},
	MobAurochs:    {{ItemMeat, 5}, {ItemHide, 3}, {ItemBone, 2}},
	MobMammoth:    {{ItemMeat, 12}, {ItemHide, 6}, {ItemBone, 5}},
	MobBoar:       {{ItemMeat, 3}, {ItemHide, 1}, {ItemBone, 1}},
	MobWolf:       {{ItemHide, 2}, {ItemBone, 1}},
	MobBear:       {{ItemMeat, 5}, {ItemHide, 4}, {ItemBone, 2}},
	MobJaguar:     {{ItemHide, 3}, {ItemBone, 1}},
	MobSabertooth: {{ItemHide, 4}, {ItemBone, 4}},
	MobTiger:      {{ItemHide, 4}, {ItemBone, 4}},
	MobYeti:       {{ItemHide, 5}, {ItemBone, 2}},
	MobOgre:       {{ItemBone, 5}, {ItemAmethyst, 1}},
	MobSkeleton:   {{ItemBone, 3}},
	MobVampire:    {{ItemBone, 2}, {ItemCloth, 1}},
	MobGhost:      {{ItemCloth, 1}},
	MobBat:        {{ItemHide, 1}},
	MobGolem:      {{ItemStone, 6}, {ItemIronOre, 3}, {ItemAmethyst, 1}},
	MobWatcher:    {{ItemMoonCrystal, 1}, {ItemChip, 2}, {ItemSteelBar, 1}},
	MobDragon:     {{ItemScale, 4}, {ItemGoldOre, 8}, {ItemAmethyst, 3}},
	MobRyu:        {{ItemScale, 4}, {ItemGoldOre, 8}, {ItemAmethyst, 3}},
}

type mobWeight struct {
	mob    MobType
	weight float64
}

// daySpawns and nightSpawns say what lives in each biome. MobSabertooth stands
// for the big cat of the side (see mobFor).
var daySpawns = map[tilemap.Biome][]mobWeight{
	tilemap.BiomePlains:      {{MobRabbit, 34}, {MobFowl, 22}, {MobDeer, 14}, {MobAurochs, 14}, {MobWildHorse, 9}, {MobMammoth, 3}, {MobBoar, 4}},
	tilemap.BiomeForest:      {{MobRabbit, 24}, {MobDeer, 30}, {MobFowl, 16}, {MobBoar, 20}, {MobWolf, 6}, {MobBear, 4}},
	tilemap.BiomeGreatForest: {{MobDeer, 34}, {MobFowl, 18}, {MobBoar, 22}, {MobWolf, 14}, {MobBear, 12}},
	tilemap.BiomeQuarry:      {{MobRabbit, 50}, {MobBoar, 25}, {MobWolf, 25}},
	tilemap.BiomeMountain:    {{MobWolf, 45}, {MobBear, 35}, {MobRabbit, 20}},
	tilemap.BiomeSnow:        {{MobRabbit, 26}, {MobDeer, 22}, {MobMammoth, 24}, {MobWolf, 28}},
	tilemap.BiomeIce:         {{MobWolf, 80}, {MobMammoth, 20}},
	tilemap.BiomeSwamp:       {{MobBoar, 50}, {MobFowl, 40}, {MobBear, 10}},
	tilemap.BiomeBeach:       {{MobFowl, 100}},
}

var nightSpawns = map[tilemap.Biome][]mobWeight{
	tilemap.BiomePlains:      {{MobWolf, 48}, {MobSabertooth, 16}, {MobJaguar, 14}, {MobBoar, 12}, {MobRabbit, 10}},
	tilemap.BiomeForest:      {{MobWolf, 40}, {MobSabertooth, 18}, {MobBear, 20}, {MobJaguar, 18}, {MobOgre, 4}},
	tilemap.BiomeGreatForest: {{MobWolf, 34}, {MobBear, 24}, {MobSabertooth, 20}, {MobOgre, 14}, {MobGhost, 8}},
	tilemap.BiomeQuarry:      {{MobWolf, 40}, {MobSkeleton, 32}, {MobSabertooth, 18}, {MobOgre, 10}},
	tilemap.BiomeMountain:    {{MobSkeleton, 45}, {MobBear, 30}, {MobOgre, 25}},
	tilemap.BiomeSnow:        {{MobWolf, 60}, {MobYeti, 40}},
	tilemap.BiomeIce:         {{MobWolf, 55}, {MobYeti, 45}},
	tilemap.BiomeSwamp:       {{MobVampire, 34}, {MobGhost, 36}, {MobJaguar, 30}},
	tilemap.BiomeBeach:       {{MobWolf, 100}},
}

func (w *World) mobFor(t MobType, tx int) MobType {
	if t == MobSabertooth && w.tmap.SideOf(tx) == tilemap.East {
		return MobTiger
	}
	return t
}

func pickMobType(list []mobWeight, rng *rand.Rand) MobType {
	total := 0.0
	for _, e := range list {
		total += e.weight
	}
	r := rng.Float64() * total
	for _, e := range list {
		if r < e.weight {
			return e.mob
		}
		r -= e.weight
	}
	return MobNone
}

// mobRNG is only used by the world goroutine.
var mobRNG = rand.New(rand.NewSource(time.Now().UnixNano()))

func newMob(id uint32, t MobType, x, y float64) *Mob {
	return &Mob{ID: id, Type: t, X: x, Y: y, OriginX: x, OriginY: y, HP: mobTypes[t].MaxHP}
}

func (w *World) addMob(t MobType, x, y float64) *Mob {
	w.nextMobID++
	m := newMob(w.nextMobID, t, x, y)
	w.mobs[m.ID] = m
	return m
}

func (m *Mob) pickWanderTarget(now time.Time) {
	angle := mobRNG.Float64() * 2 * math.Pi
	dist := 32 + mobRNG.Float64()*96
	m.WanderTX = m.OriginX + math.Cos(angle)*dist
	m.WanderTY = m.OriginY + math.Sin(angle)*dist
	m.WanderUntil = now.Add(time.Duration(1200+mobRNG.Intn(3000)) * ms)
}

// trySpawnMobs fills the chunks around the players, out of their sight.
func (w *World) trySpawnMobs() {
	const chunkPx = tilemap.ChunkSize * tilemap.TileSize
	active := map[tilemap.ChunkKey]bool{}
	for _, p := range w.players {
		if w.offMap(p.Y) {
			continue // see tickMines and tickWatchers
		}
		pcx, pcy := int(p.X)/chunkPx, int(p.Y)/chunkPx
		for cy := pcy - VisRadius; cy <= pcy+VisRadius; cy++ {
			for cx := pcx - VisRadius; cx <= pcx+VisRadius; cx++ {
				if w.tmap.HasChunk(cx, cy) {
					active[tilemap.ChunkKey{CX: cx, CY: cy}] = true
				}
			}
		}
	}
	night := w.isNight()
	per := map[tilemap.ChunkKey]int{}
	for id, m := range w.mobs {
		// Those far from everyone are forgotten, and by day the beasts of the
		// night go home when nobody is looking.
		gone, seen := true, false
		for _, p := range w.players {
			gone = gone && !near(p.X, p.Y, m.X, m.Y, mobForgetRange)
			seen = seen || near(p.X, p.Y, m.X, m.Y, 700)
		}
		if gone || !night && mobTypes[m.Type].Night && !seen && !w.offMap(m.Y) {
			delete(w.mobs, id)
			continue
		}
		per[tilemap.ChunkKey{CX: int(m.X) / chunkPx, CY: int(m.Y) / chunkPx}]++
	}
	table, limit, chance := daySpawns, 2, MobSpawnChance
	if night {
		table, limit, chance = nightSpawns, 3, MobSpawnChance*(1+1.4*w.nightFactor())
	}
	for key := range active {
		if per[key] >= limit || mobRNG.Float64() >= chance {
			continue
		}
		for tries := 0; tries < 8; tries++ {
			tx, ty := key.CX*tilemap.ChunkSize+mobRNG.Intn(tilemap.ChunkSize), key.CY*tilemap.ChunkSize+mobRNG.Intn(tilemap.ChunkSize)
			x, y := tileCenter(tx, ty)
			if tilemap.SolidAt(w.tmap, x, y, 40, 40) || w.zoneAt(tx, ty) != nil || w.lit(x, y) {
				continue
			}
			close := false
			for _, p := range w.players {
				close = close || near(p.X, p.Y, x, y, MobPlayerKeepout)
			}
			if t := pickMobType(table[w.tmap.BiomeAt(tx, ty)], mobRNG); !close && t != MobNone {
				w.addMob(w.mobFor(t, tx), x, y)
				break
			}
		}
	}
}

// targetOf returns the closest player a creature cares about: one to hunt or
// to run from, depending on its mood.
func (w *World) targetOf(m *Mob, spec *MobTypeSpec, now time.Time) *Player {
	reach := spec.AggroRange
	night := w.dark(m.X, m.Y)
	switch {
	case now.Before(m.Angry), now.Before(m.Scared):
		reach = 480
	case spec.Mood == Calm, spec.Night && !night, now.Before(m.Calmed):
		return nil
	case spec.Mood == Hunter && night:
		reach *= 1.4
	case spec.Mood == Hunter:
		reach *= 0.75
	}
	var found *Player
	for _, p := range w.players {
		if p.HP <= 0 || p.Away || p.Sleep == SleepBed || p.aboard() || p.shines() {
			continue
		}
		r := reach
		if spec.Mood == Hunter {
			if w.inSafeZone(p.X, p.Y) || !spec.Bold && w.lit(p.X, p.Y) {
				continue
			}
			if w.torch(p) {
				r *= 0.6
			}
		}
		if p.Inventory[ItemCloak] > 0 && !w.torch(p) && !now.Before(m.Angry) && (night || spec.Mood == Prey) {
			r *= 0.5
		}
		if best := dist(p.X, p.Y, m.X, m.Y); best < r {
			reach, found = best, p
			if spec.Mood == Hunter && w.torch(p) {
				reach = best / 0.6
			}
		}
	}
	return found
}

func dist(ax, ay, bx, by float64) float64 { return math.Hypot(ax-bx, ay-by) }

// tickMobs runs every creature for one tick.
func (w *World) tickMobs(dt float64, now time.Time) {
	night := w.isNight()
	for _, m := range w.mobs {
		spec := mobTypes[m.Type]
		if (night || w.under(m.X, m.Y)) && spec.Mood == Hunter {
			spec.Damage += spec.Damage / 5
		}
		if now.Before(m.Stunned) {
			continue
		}
		if m.Type == MobRat {
			w.tickRat(m, spec, dt, now)
			continue
		}
		if harmless(m.Type) && w.tickStray(m, spec, dt) {
			continue
		}
		if now.Before(m.Spooked) {
			d := math.Max(1, dist(m.X, m.Y, m.SpookX, m.SpookY))
			w.flee(m, spec, (m.X-m.SpookX)/d, (m.Y-m.SpookY)/d, dt)
			m.OriginX, m.OriginY = m.X, m.Y
			continue
		}
		if p := w.targetOf(m, &spec, now); p != nil {
			dx, dy := p.X-m.X, p.Y-m.Y
			d := math.Max(1, math.Hypot(dx, dy))
			switch {
			case spec.Mood == Prey:
				w.flee(m, spec, -dx/d, -dy/d, dt)
				m.OriginX, m.OriginY = m.X, m.Y
			case spec.ShootRange > 0:
				w.tickRangedMob(m, spec, p, dx, dy, d, dt, now)
			default:
				w.tickMeleeMob(m, spec, p, dx, dy, d, dt, now)
			}
			continue
		}
		if m.WanderUntil.IsZero() || now.After(m.WanderUntil) {
			m.pickWanderTarget(now)
		}
		dx, dy := m.WanderTX-m.X, m.WanderTY-m.Y
		if d := math.Hypot(dx, dy); d > 4 {
			step := math.Min(d, spec.Speed*dt*0.4)
			w.moveMob(m, spec, dx/d*step, dy/d*step)
		}
	}
}

// flee runs in a direction, turning if something is in the way.
func (w *World) flee(m *Mob, spec MobTypeSpec, ux, uy, dt float64) {
	step := spec.Speed * dt
	x, y := m.X, m.Y
	for _, a := range [...]float64{0, 0.9, -0.9, 1.7, -1.7} {
		c, s := math.Cos(a), math.Sin(a)
		w.moveMob(m, spec, (ux*c-uy*s)*step, (ux*s+uy*c)*step)
		if dist(m.X, m.Y, x, y) > step*0.6 {
			return
		}
	}
}

// moveMob moves a creature, keeping it out of camps, homes and firelight.
func (w *World) moveMob(m *Mob, spec MobTypeSpec, dx, dy float64) {
	x, y := tilemap.Move(w.tmap, m.X, m.Y, spec.Size, spec.Size, dx, dy)
	if w.inSafeZone(x, y) && !w.inSafeZone(m.X, m.Y) {
		return
	}
	if spec.Mood == Hunter && w.smartHomeAt(x, y) != nil && w.smartHomeAt(m.X, m.Y) == nil {
		return // the house keeps them out of its land
	}
	if spec.Mood == Hunter && !spec.Bold && w.lit(x, y) {
		if !w.lit(m.X, m.Y) {
			return
		}
		// Someone lit a fire next to it: away from the players.
		for _, p := range w.players {
			if near(p.X, p.Y, m.X, m.Y, 2*FireRadius) {
				d := math.Max(1, dist(p.X, p.Y, m.X, m.Y))
				step := spec.Speed * dt50
				x, y = tilemap.Move(w.tmap, m.X, m.Y, spec.Size, spec.Size, (m.X-p.X)/d*step, (m.Y-p.Y)/d*step)
				break
			}
		}
	}
	m.X, m.Y = x, y
}

const dt50 = 0.05

// woundMob takes energy from a creature. Reports whether that was its end.
func (w *World) woundMob(m *Mob, damage int16) bool {
	if m.HP -= damage; m.HP > 0 {
		return false
	}
	delete(w.mobs, m.ID)
	w.effect("fell", m.X, m.Y, blowReach, int(m.Type))
	for i, l := range mobLoot[m.Type] {
		w.dropOnGround(l.Item, l.Count, m.X+float64(i*14-10), m.Y+float64(i%2*8))
	}
	return true
}

// hurtMob applies a player's blow or arrow.
func (w *World) hurtMob(p *Player, m *Mob, damage int16, now time.Time) {
	if p.shines() || harmless(m.Type) {
		return
	}
	if mobTypes[m.Type].Mood == Prey {
		m.Scared = now.Add(5 * time.Second)
	} else {
		m.Angry = now.Add(12 * time.Second)
	}
	p.quarry, p.quarryUntil = m.ID, now.Add(9*time.Second) // for the dogs
	if w.woundMob(m, damage) {
		w.beaten(p, m)
	}
}

// beaten gives a player the credit for a creature.
func (w *World) beaten(p *Player, m *Mob) {
	w.counts(p, RequestBeat, "", m.Type, 1)
	switch {
	case m.Type == MobRat:
	case mobTypes[m.Type].Mood != Hunter:
		w.did(p, didPrey, 1)
	default:
		w.did(p, didBeast, 1)
	}
	if m.Type == MobDragon || m.Type == MobRyu {
		w.dragonBeaten(p, m)
	}
}

// --- Taming ---

// tamed is what a creature becomes, what it eats and how often it must be fed.
var tamed = map[MobType]struct {
	Becomes, Eats ItemID
	Times         int
	Know          KnowID
}{
	MobFowl:      {ItemChicken, ItemWheatSeed, 3, KnowTaming},
	MobAurochs:   {ItemCow, ItemWheat, 5, KnowTaming},
	MobWildHorse: {ItemHorse, ItemWheat, 6, KnowRiding},
}

// tryFeed offers food to a wild animal on a tile. Reports whether there was
// one.
func (w *World) tryFeed(p *Player, tx, ty int, now time.Time) bool {
	if w.feedStray(p, tx, ty, now) {
		return true
	}
	cx, cy := tileCenter(tx, ty)
	for id, m := range w.mobs {
		t, ok := tamed[m.Type]
		if !ok || !near(m.X, m.Y, cx, cy, 34) {
			continue
		}
		if !p.knows(t.Know) {
			w.sendSysMsg(p, "Ele olha desconfiado para você. Falta aprender: "+knowByID[t.Know].Name+".")
			return true
		}
		if p.Inventory[t.Eats] < 1 {
			w.sendSysMsg(p, "Para ganhar a confiança dele, ofereça "+tameFood[t.Eats]+".")
			return true
		}
		p.take(t.Eats, 1)
		m.Fed++
		m.Scared, m.Angry = time.Time{}, time.Time{}
		m.Calmed = now.Add(20 * time.Second)
		if m.Fed >= t.Times {
			delete(w.mobs, id)
			w.give(p, t.Becomes, 1)
			w.did(p, didTame, 1)
			w.sendSysMsg(p, tameNews[t.Becomes])
		} else {
			w.sendSysMsg(p, "Ele come da sua mão e chega mais perto.")
		}
		w.sendInventory(p)
		return true
	}
	return false
}

var tameFood = map[ItemID]string{ItemWheatSeed: "grãos", ItemWheat: "trigo"}
var tameNews = map[ItemID]string{
	ItemChicken: "A galinha agora confia em você. Solte no seu terreno para ter ovos.",
	ItemCow:     "O auroque agora confia em você. Solte no seu terreno para ter leite.",
	ItemHorse:   "O cavalo deixou você montar! Aperte M para subir e descer.",
}
