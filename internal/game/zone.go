package game

// Zones (M15) are authored rectangular regions overlaid on the otherwise
// procedural map. They gate two things: whether mobs may spawn on a tile,
// and whether a player may edit (mine/place) it. Earlier zones win, so the
// houses come before the city around them (see town.go).

// ZoneType classifies a region's rules.
type ZoneType uint8

const (
	// ZoneWild is the implicit default: anywhere with no zone record.
	// Mobs spawn freely; anyone may edit.
	ZoneWild ZoneType = iota
	// ZoneSafe is the spawn town: no mob spawns, no terrain edits by
	// anyone (griefing protection for the shared hub).
	ZoneSafe
	// ZoneFarm is an ownable plot: no mob spawns; only the owner edits.
	ZoneFarm
	// ZoneHouse is a city house: like a farm (owner-only edit, no spawns)
	// but given for free, one per player.
	ZoneHouse
)

// ownerOnly reports whether a zone type restricts edits to its owner.
func (t ZoneType) ownerOnly() bool { return t == ZoneFarm || t == ZoneHouse }

// Zone is an inclusive tile-coordinate rectangle with a type and optional
// owner (only meaningful for ZoneFarm; "" = unowned).
type Zone struct {
	// ID is a stable identifier for persisted-ownership zones (houses).
	// 0 = not persisted (safe zone, etc).
	ID           int
	Type         ZoneType
	MinTX, MinTY int
	MaxTX, MaxTY int
	Owner        string

	GateTX, GateTY int // farms: middle of the entrance, for the map
}

func (z *Zone) contains(tx, ty int) bool {
	return tx >= z.MinTX && tx <= z.MaxTX && ty >= z.MinTY && ty <= z.MaxTY
}

// zoneAt returns the first zone containing (tx, ty), or nil for wild.
func (w *World) zoneAt(tx, ty int) *Zone {
	for _, z := range w.zones {
		if z.contains(tx, ty) {
			return z
		}
	}
	return nil
}

// canEditTile reports whether player p may mine or place at (tx, ty).
// Wild: yes. Safe: no one. Farm: owner only (named players).
func (w *World) canEditTile(p *Player, tx, ty int) bool {
	z := w.zoneAt(tx, ty)
	if z == nil {
		return true
	}
	if z.Type == ZoneSafe {
		return false
	}
	if z.Type.ownerOnly() {
		return p.Name != "" && z.Owner == p.Name
	}
	return true
}

// canSpawnAt reports whether a mob may spawn on (tx, ty). Only the wild
// allows spawns — the city, the farms and the roads stay peaceful, though
// mobs may wander onto the last two.
func (w *World) canSpawnAt(tx, ty int) bool {
	if w.plan.Covers(tx, ty) {
		return false
	}
	z := w.zoneAt(tx, ty)
	return z == nil || z.Type == ZoneWild
}
