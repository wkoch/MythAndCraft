package game

import (
	"math"
	"math/rand"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// MobType is a stable wire identifier for a mob kind. Append-only.
type MobType uint8

const (
	MobNone     MobType = 0
	MobSlime    MobType = 1
	MobWolf     MobType = 2
	MobSkeleton MobType = 3
	MobOgre     MobType = 4

	// Adventure-biome mobs (M20).
	MobYeti    MobType = 5 // snow: slow melee tank
	MobVampire MobType = 6 // swamp: fast melee bruiser
	MobGhost   MobType = 7 // swamp: ranged drifter

	// Night animals: out from NightHour to dawn.
	MobBoar   MobType = 8  // quick charger
	MobBear   MobType = 9  // slow, very strong
	MobJaguar MobType = 10 // fastest hunter

	// The mine.
	MobBat   MobType = 11 // quick and weak
	MobGolem MobType = 12 // slow and hard as rock
)

// MobKind distinguishes melee attackers (close to MeleeRange and swing)
// from ranged attackers (hold distance and shoot projectiles). A single
// flag is enough today; richer behaviors can subclass later.
type MobKind uint8

const (
	MobKindMelee  MobKind = 0
	MobKindRanged MobKind = 1
)

// MobTypeSpec holds the tunable stats for a mob kind. All authoritative
// values live here — the wire format mirrors these so the client can
// draw HUD bars and run range checks without hardcoded constants.
//
// Ranged-only fields are zero for melee mobs: ShootRange sets the
// projectile's max travel distance, IdealRange the distance the mob
// tries to keep from its target, and ProjectileSpeed its velocity.
type MobTypeSpec struct {
	Type       MobType
	Kind       MobKind
	MaxHP      int16
	Speed      float64 // px/s while chasing; idle wander uses half this
	Damage     int16
	AttackCD   time.Duration
	MeleeRange float64 // center-to-center distance for a hit to land
	AggroRange float64 // max center-to-center distance to acquire a target
	Size       float64 // AABB side

	ShootRange      float64
	IdealRange      float64
	ProjectileSpeed float64
}

// mobTypes is the canonical registry. Keep MobNone excluded. Tuned so
// each kind has a distinct combat feel:
//
//   - Slime: the tutorial mob — slow, squishy, low damage.
//   - Wolf:  fast melee — outpaces walking players, punishes bad
//     positioning, rewards kiting to terrain.
//   - Skeleton: ranged — holds IdealRange and shoots; dangerous in the
//     open, trivial if the player closes the gap.
//   - Ogre:  rare boss — slow, huge HP + damage. Tanky encounter that
//     favors hit-and-run with consumables.
var mobTypes = map[MobType]MobTypeSpec{
	MobSlime: {
		Type:       MobSlime,
		Kind:       MobKindMelee,
		MaxHP:      20,
		Speed:      40,
		Damage:     5,
		AttackCD:   800 * time.Millisecond,
		MeleeRange: 32,
		AggroRange: 160,
		Size:       20,
	},
	MobWolf: {
		Type:       MobWolf,
		Kind:       MobKindMelee,
		MaxHP:      30,
		Speed:      120,
		Damage:     8,
		AttackCD:   600 * time.Millisecond,
		MeleeRange: 30,
		AggroRange: 220,
		Size:       22,
	},
	MobSkeleton: {
		Type:            MobSkeleton,
		Kind:            MobKindRanged,
		MaxHP:           25,
		Speed:           60,
		Damage:          7,
		AttackCD:        1500 * time.Millisecond,
		MeleeRange:      28, // still bites at point-blank
		AggroRange:      300,
		Size:            22,
		ShootRange:      320,
		IdealRange:      200,
		ProjectileSpeed: 260,
	},
	MobOgre: {
		Type:       MobOgre,
		Kind:       MobKindMelee,
		MaxHP:      200,
		Speed:      50,
		Damage:     25,
		AttackCD:   1500 * time.Millisecond,
		MeleeRange: 42,
		AggroRange: 240,
		Size:       40,
	},
	MobYeti: {
		Type:       MobYeti,
		Kind:       MobKindMelee,
		MaxHP:      140,
		Speed:      55,
		Damage:     20,
		AttackCD:   1200 * time.Millisecond,
		MeleeRange: 40,
		AggroRange: 260,
		Size:       38,
	},
	MobVampire: {
		Type:       MobVampire,
		Kind:       MobKindMelee,
		MaxHP:      70,
		Speed:      135,
		Damage:     14,
		AttackCD:   700 * time.Millisecond,
		MeleeRange: 30,
		AggroRange: 280,
		Size:       24,
	},
	MobGhost: {
		Type:            MobGhost,
		Kind:            MobKindRanged,
		MaxHP:           40,
		Speed:           80,
		Damage:          9,
		AttackCD:        1300 * time.Millisecond,
		MeleeRange:      28,
		AggroRange:      320,
		Size:            24,
		ShootRange:      300,
		IdealRange:      180,
		ProjectileSpeed: 220,
	},
	MobBoar: {
		Type:       MobBoar,
		Kind:       MobKindMelee,
		MaxHP:      45,
		Speed:      130,
		Damage:     7,
		AttackCD:   1000 * time.Millisecond,
		MeleeRange: 32,
		AggroRange: 200,
		Size:       26,
	},
	MobBear: {
		Type:       MobBear,
		Kind:       MobKindMelee,
		MaxHP:      130,
		Speed:      105,
		Damage:     16,
		AttackCD:   1500 * time.Millisecond,
		MeleeRange: 40,
		AggroRange: 240,
		Size:       36,
	},
	MobJaguar: {
		Type:       MobJaguar,
		Kind:       MobKindMelee,
		MaxHP:      60,
		Speed:      165,
		Damage:     9,
		AttackCD:   1000 * time.Millisecond,
		MeleeRange: 32,
		AggroRange: 280,
		Size:       26,
	},
	MobBat: {
		Type:       MobBat,
		Kind:       MobKindMelee,
		MaxHP:      16,
		Speed:      125,
		Damage:     4,
		AttackCD:   900 * time.Millisecond,
		MeleeRange: 28,
		AggroRange: 230,
		Size:       18,
	},
	MobGolem: {
		Type:       MobGolem,
		Kind:       MobKindMelee,
		MaxHP:      110,
		Speed:      48,
		Damage:     15,
		AttackCD:   1500 * time.Millisecond,
		MeleeRange: 38,
		AggroRange: 200,
		Size:       30,
	},
}

// nightBeast marks the animals that go back to their dens at dawn.
var nightBeast = map[MobType]bool{MobBoar: true, MobBear: true, MobJaguar: true}

// mobSpecNow returns a mob's stats at this hour: at night they notice players
// from farther away and hit harder. By day the night animals leave people
// alone, so nobody wakes up to an attack.
func (w *World) mobSpecNow(t MobType) MobTypeSpec {
	s := mobTypes[t]
	if w.isNight() {
		s.AggroRange *= 1.4
		s.Damage += s.Damage * 3 / 10
	} else if nightBeast[t] {
		s.AggroRange = 0
	}
	return s
}

// MobTypeSpecs returns every registered mob type in stable ID order.
// The transport layer uses this to populate Welcome.MobTypes so clients
// can render mobs without hardcoding stats.
func MobTypeSpecs() []MobTypeSpec {
	out := make([]MobTypeSpec, 0, len(mobTypes))
	// Stable order by numeric ID. 255 is a conservative upper bound that
	// will never be exceeded since MobType is uint8 and we stay append-only.
	for id := 1; id <= 255; id++ {
		if s, ok := mobTypes[MobType(id)]; ok {
			out = append(out, s)
		}
	}
	return out
}

// MobSpec looks up a mob's spec. Returns zero value + false if unknown.
func MobSpec(t MobType) (MobTypeSpec, bool) {
	s, ok := mobTypes[t]
	return s, ok
}

// AggroState is the mob's current high-level AI phase.
type AggroState uint8

const (
	MobIdle  AggroState = 0
	MobChase AggroState = 1
)

// Mob is a hostile entity tracked by the world. Like players, only the
// world goroutine mutates these.
type Mob struct {
	ID           uint32
	Type         MobType
	X, Y         float64
	OriginX      float64
	OriginY      float64
	HP           int16
	State        AggroState
	WanderTX     float64
	WanderTY     float64
	WanderUntil  time.Time
	NextAttackAt time.Time
}

// Player combat tuning lives on the game package because it gates both
// attack processing and the wire format advertised in Welcome.
const (
	PlayerMaxHP    int16         = 100
	AttackRange    float64       = MineRange // reuse mine reach for UX parity
	attackRangeSq  float64       = MineRange * MineRange
	AttackDamage   int16         = 10
	AttackCooldown time.Duration = 400 * time.Millisecond

	// ColdDamagePerSecond is the snow-biome damage-over-time applied to a
	// coatless player (M20). At 3/s, a full-HP player has ~30s in the snow
	// before dying — enough to dash through, not to settle in.
	ColdDamagePerSecond float64 = 3.0
)

// Mob spawning knobs. The spawn tick runs every MobSpawnInterval world
// ticks. For each chunk currently visible to at least one player that
// has fewer than MobChunkCap mobs in it, a mob is spawned with
// MobSpawnChance probability on a random non-solid tile at least
// MobPlayerKeepout pixels from every connected player.
const (
	MobSpawnInterval int     = 40   // 40 × 50ms = 2s
	MobSpawnChance   float64 = 0.30 // per active, under-cap chunk per interval
	MobChunkCap      int     = 2
	MobNightChunkCap int     = 3
	MobPlayerKeepout float64 = 128.0
)

// Loot + XP tuning.
const (
	LootXPSlime    = 5
	LootXPWolf     = 10
	LootXPSkeleton = 12
	LootXPOgre     = 75
	LootXPYeti     = 60
	LootXPVampire  = 40
	LootXPGhost    = 25
	LootXPBoar     = 15
	LootXPBear     = 45
	LootXPJaguar   = 35
	LootXPBat      = 6
	LootXPGolem    = 35
)

// mobXPTable maps mob type → XP awarded on kill. Mobs absent yield 0.
var mobXPTable = map[MobType]int{
	MobSlime:    LootXPSlime,
	MobWolf:     LootXPWolf,
	MobSkeleton: LootXPSkeleton,
	MobOgre:     LootXPOgre,
	MobYeti:     LootXPYeti,
	MobVampire:  LootXPVampire,
	MobGhost:    LootXPGhost,
	MobBoar:     LootXPBoar,
	MobBear:     LootXPBear,
	MobJaguar:   LootXPJaguar,
	MobBat:      LootXPBat,
	MobGolem:    LootXPGolem,
}

// MobDrop is the (item, count) a mob yields when killed.
type MobDrop struct {
	Item  ItemID
	Count int
}

// mobLootTable maps a mob type to its drop. Mobs absent from the table
// yield no loot. 100% drop rate is a deliberate choice — keeps the
// kill→loot feedback loop tight without RNG variance frustrating players.
var mobLootTable = map[MobType]MobDrop{
	MobSlime:    {Item: ItemSlimeGel, Count: 1},
	MobWolf:     {Item: ItemWolfPelt, Count: 1},
	MobSkeleton: {Item: ItemBone, Count: 2},
	MobOgre:     {Item: ItemOgreHeart, Count: 1},
	// Yeti drops frost hide (sellable + the cold-coat craft input);
	// vampire + ghost reuse existing loot for now.
	MobYeti:    {Item: ItemFrostHide, Count: 2},
	MobVampire: {Item: ItemBone, Count: 3},
	MobGhost:   {Item: ItemSlimeGel, Count: 2},
	MobBoar:    {Item: ItemMeat, Count: 1},
	MobBear:    {Item: ItemMeat, Count: 3},
	MobJaguar:  {Item: ItemWolfPelt, Count: 2},
	MobBat:     {Item: ItemCoal, Count: 1},
	MobGolem:   {Item: ItemStone, Count: 5},
}

// mobWeight is one entry in a biome's spawn distribution: a mob kind and
// its relative weight. Weights need not sum to 1 — pickMobType
// normalizes by the total.
type mobWeight struct {
	mob    MobType
	weight float64
}

// biomeSpawnTable maps each biome to its weighted spawn list. Original
// biomes keep their slime/wolf/skeleton/ogre mix; the M20 adventure
// biomes spawn their own themed mobs (yeti in snow, vampire + ghost in
// swamp), with a few slimes mixed in as filler.
var biomeSpawnTable = map[tilemap.Biome][]mobWeight{
	tilemap.BiomePlains: {{MobSlime, 0.70}, {MobWolf, 0.22}, {MobSkeleton, 0.07}, {MobOgre, 0.01}},
	tilemap.BiomeForest: {{MobSlime, 0.18}, {MobWolf, 0.70}, {MobSkeleton, 0.10}, {MobOgre, 0.02}},
	tilemap.BiomeQuarry: {{MobSlime, 0.25}, {MobWolf, 0.05}, {MobSkeleton, 0.65}, {MobOgre, 0.05}},
	tilemap.BiomeCave:   {{MobSlime, 0.20}, {MobWolf, 0.10}, {MobSkeleton, 0.60}, {MobOgre, 0.10}},
	tilemap.BiomeSnow:   {{MobSlime, 0.15}, {MobYeti, 0.85}},
	tilemap.BiomeSwamp:  {{MobSlime, 0.15}, {MobVampire, 0.50}, {MobGhost, 0.35}},
}

// nightSpawnTable replaces biomeSpawnTable from NightHour to dawn.
var nightSpawnTable = map[tilemap.Biome][]mobWeight{
	tilemap.BiomePlains: {{MobWolf, 0.40}, {MobBoar, 0.30}, {MobJaguar, 0.12}, {MobSkeleton, 0.10}, {MobBear, 0.08}},
	tilemap.BiomeForest: {{MobWolf, 0.35}, {MobJaguar, 0.25}, {MobBear, 0.22}, {MobBoar, 0.13}, {MobOgre, 0.05}},
	tilemap.BiomeQuarry: {{MobSkeleton, 0.50}, {MobJaguar, 0.20}, {MobBear, 0.15}, {MobOgre, 0.15}},
	tilemap.BiomeCave:   {{MobSkeleton, 0.50}, {MobOgre, 0.25}, {MobBear, 0.25}},
	tilemap.BiomeSnow:   {{MobYeti, 0.60}, {MobWolf, 0.40}},
	tilemap.BiomeSwamp:  {{MobVampire, 0.45}, {MobJaguar, 0.30}, {MobGhost, 0.25}},
}

// pickMobType rolls a mob type from a weighted list. An empty list (unknown
// biome) falls back to Slime for safety.
func pickMobType(list []mobWeight, rng *rand.Rand) MobType {
	total := 0.0
	for _, e := range list {
		total += e.weight
	}
	if total <= 0 {
		return MobSlime
	}
	r := rng.Float64() * total
	for _, e := range list {
		if r < e.weight {
			return e.mob
		}
		r -= e.weight
	}
	return list[len(list)-1].mob
}

// mobRNG is only read by the world goroutine, so it does not need to be
// concurrent-safe. Keeping it at package scope lets tests swap its seed.
var mobRNG = rand.New(rand.NewSource(time.Now().UnixNano()))

// newMob constructs a freshly spawned mob of the given kind at (x, y).
func newMob(id uint32, t MobType, x, y float64) *Mob {
	spec := mobTypes[t]
	return &Mob{
		ID:      id,
		Type:    t,
		X:       x,
		Y:       y,
		OriginX: x,
		OriginY: y,
		HP:      spec.MaxHP,
		State:   MobIdle,
	}
}

// pickWanderTarget chooses a new idle destination within 32-96 px of the
// mob's spawn point. Staying anchored to OriginX/Y keeps wandering
// reasonable even after getting pushed around by collisions.
func (m *Mob) pickWanderTarget(now time.Time) {
	angle := mobRNG.Float64() * 2 * math.Pi
	dist := 32 + mobRNG.Float64()*64
	m.WanderTX = m.OriginX + math.Cos(angle)*dist
	m.WanderTY = m.OriginY + math.Sin(angle)*dist
	m.WanderUntil = now.Add(time.Duration(800+mobRNG.Intn(1200)) * time.Millisecond)
}
