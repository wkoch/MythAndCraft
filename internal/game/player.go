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

	// Combat state — session-only, never persisted. HP tops out at
	// the player's effective MaxHP (level-scaled) and regenerates at
	// PlayerHPRegenPerSecond after PlayerRegenDelay without damage.
	HP           int16
	LastDamageAt time.Time
	NextAttackAt time.Time // cooldown on the player's own melee swing
	HPRegenAccum float64   // fractional HP accumulator, resets as HP increments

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

	// Personal respawn point (M12). Set by interacting with a bed and
	// persisted; when HasSpawn is true, respawn uses (SpawnX, SpawnY)
	// instead of the map's central spawn.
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
	return PlayerMaxHP + HPPerLevel*int16(p.Level()-1)
}

// AttackDamage returns the player's effective melee damage, scaled by level.
func (p *Player) AttackDamage() int16 {
	return AttackDamage + DamagePerLevel*int16(p.Level()-1)
}

// EffectiveSpeed returns the player's movement speed including any vehicle
// multiplier (M21). On foot this is just the base Speed.
func (p *Player) EffectiveSpeed() float64 {
	return p.Speed * speedMultFor(p.Vehicle)
}
