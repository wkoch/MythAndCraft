package game

import "time"

// Projectile is a fired shot owned by a mob or a player. Short-lived: despawns on hit,
// on a solid tile, past ExpiresAt, or out of world bounds.
type Projectile struct {
	ID          uint32
	OwnerMob    uint32  // mob that fired it, for attribution/debug
	OwnerPlayer string  // ID of the player who shot it, "" for mobs
	Type        MobType // 0 is an arrow from a player, ShotBall a musket ball
	X, Y        float64
	VX, VY      float64
	Damage      int16
	ExpiresAt   time.Time
	Target      uint32          // the creature a ShotSeek goes after
	through     map[uint32]bool // whom a ShotPlasma already hit
}

// ProjectileHitbox is the half-side of the projectile AABB used for
// player collision. Small so narrow corridors don't make arrows auto-hit.
const ProjectileHitbox = 4.0

// ProjectileTTL caps flight time as a safety net — ShootRange/Speed
// gives a shorter lifetime in practice, but this guards against
// pathological mob speeds or zero-range specs.
const ProjectileTTL = 3 * time.Second
