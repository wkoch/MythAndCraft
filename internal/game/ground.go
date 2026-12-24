package game

import "time"

// GroundItem is a loot drop lying in the world awaiting pickup. Lives
// only in memory; sessions-only, like mobs. Persistence would complicate
// crash recovery without meaningful gameplay value at this scope.
type GroundItem struct {
	ID        uint32
	Item      ItemID
	Count     int
	X, Y      float64
	SpawnedAt time.Time
	Stored    bool // it came out of a chest: picking it up isn't practice
}

// GroundItemTTL — how long a drop stays on the ground before despawning.
// 5 minutes is long enough for normal combat-and-loot cycles but short
// enough to keep server memory bounded if players ignore drops.
const GroundItemTTL = 5 * time.Minute

// GroundItemPickupRadius — player must be within this many pixels of a
// drop (center-to-center) to trigger auto-pickup.
const GroundItemPickupRadius = 28.0
