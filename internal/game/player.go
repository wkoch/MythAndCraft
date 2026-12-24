package game

import (
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Input is the last movement + action state received from a client.
type Input struct {
	Seq                   uint32
	Up, Down, Left, Right bool

	Mine         bool
	MineX, MineY int
}

// Player is a connected, in-world entity.
//
// All fields here are only mutated by the world goroutine. Outbound is
// written to by the world and read by the per-connection writer goroutine.
type Player struct {
	ID       string
	Name     string // persistent identity; empty = anonymous session
	Look     string // character look code, always valid (see look.go)
	X, Y     float64
	W, H     float64
	Speed    float64
	Input    Input
	LastSeq  uint32
	Outbound chan []byte

	// Mining progress state. MineActive tracks whether the player is
	// currently breaking a tile; MineTX/MineTY is that tile's coords;
	// MineDamage is the accumulated damage this attempt.
	MineActive     bool
	MineTX, MineTY int
	MineDamage     int16

	Inventory map[ItemID]int

	// ToolWear (M23) tracks accumulated uses on the active tool of each
	// type. When wear reaches the tool's Durability, one is consumed from
	// the stack and wear resets. Session-only — tools "repair" on relog.
	ToolWear map[ItemID]int16

	// HP is the player's energy, the only bar there is (see day.go). It tops
	// out at MaxHP, which grows with the level. Persisted.
	HP           int16
	NextAttackAt time.Time // cooldown on the player's own melee swing

	// Sleep. SleepTime is how long this nap has lasted and GroundRest how
	// much energy sleeping in the open gave this night. SleptDay is the last
	// day whose night was slept; only that one is persisted.
	Sleep      SleepState
	SleepTime  float64
	RestAccum  float64
	GroundRest int16
	SleptDay   int

	// Life is the story so far: jobs, goals and firsts (job.go). Persisted.
	Life         Life
	progressSent string // last Progress message sent
	friendsSent  string // last Friends message sent
	spiritSent   string // last Spirit message sent
	metNPCs      bool   // the client knows where the residents are

	// The mist (mist.go). Session-only.
	OutTicks   int     // how long they have been out in it
	PanicAccum float64 // energy still to lose to panic
	Heard      bool    // walked while the bell tolled
	SaltUntil  uint64  // no shade comes close until this tick
	Spared     uint64  // nor notices them until this one, right after a touch

	// Fishing is the line in the water, or nil (fish.go).
	Fishing *Fishing

	// Debt is what the player owes the hospital. Persisted.
	Debt int

	// Environmental cold (M20). ColdAccum is a fractional damage
	// accumulator for standing on snow without a coat; Cold mirrors the
	// last tick's state so the client can show a frost overlay. Session-only.
	ColdAccum float64
	Cold      bool

	// Vehicle (M21). The mount the player is currently riding (VehicleNone
	// = on foot). Session-only; the vehicle item persists in Inventory.
	Vehicle VehicleType

	// Progression — persisted. XP is the monotonic total; Level is
	// always derivable via levelFromXP.
	XP int

	// Money — persisted in-game currency (M14). Earned by selling loot;
	// spent at the town market (M16+).
	Money int

	// Home: the last bed slept in (M12). Persisted.
	HasSpawn       bool
	SpawnX, SpawnY float64

	// Sent tracks chunks already shipped so we don't re-send them.
	Sent map[tilemap.ChunkKey]struct{}
}

// XPPerLevel is the linear XP threshold for each level-up.
const XPPerLevel = 20

// HPPerLevel is the bonus MaxHP (and in-combat heal) granted on level-up.
const HPPerLevel int16 = 10

// DamagePerLevel is the bonus melee damage granted on level-up.
const DamagePerLevel int16 = 1

// levelFromXP is the canonical XP→level mapping. Level 1 is the
// starting level (0-19 XP); every additional XPPerLevel grants one level.
func levelFromXP(xp int) int {
	if xp < 0 {
		return 1
	}
	return 1 + xp/XPPerLevel
}

// Level returns the player's current level derived from XP.
func (p *Player) Level() int { return levelFromXP(p.XP) }

// MaxHP returns the player's effective cap, scaled by level.
func (p *Player) MaxHP() int16 {
	hp := int16(PlayerMaxHP) + HPPerLevel*int16(p.Level()-1)
	if p.wears(CharmVigor) {
		hp += vigorBonus
	}
	return hp
}

// AttackDamage returns the player's effective melee damage, scaled by level.
func (p *Player) AttackDamage() int16 {
	return AttackDamage + DamagePerLevel*int16(p.Level()-1)
}

// EffectiveSpeed returns the player's movement speed including any vehicle
// multiplier (M21). On foot this is just the base Speed.
func (p *Player) EffectiveSpeed() float64 {
	s := p.Speed * speedMultFor(p.Vehicle)
	if p.Vehicle == VehicleNone && p.wears(CharmWind) {
		s *= windSpeed
	}
	return s
}
