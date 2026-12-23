package game

import "github.com/wkoch/MythAndCraft/internal/tilemap"

// Zones (M15) are authored rectangular regions overlaid on the otherwise
// procedural map. They gate two things: whether mobs may spawn on a tile,
// and whether a player may edit (mine/place) it. The spawn town is the
// only zone created today; the town buildings (M16) and ownable farm
// plots (M17) reuse this same layer.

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
	// ZoneHouse is a claimable town house: like a farm (owner-only edit,
	// no spawns) but free to claim, one per player.
	ZoneHouse
)

// ownerOnly reports whether a zone type restricts edits to its owner.
func (t ZoneType) ownerOnly() bool { return t == ZoneFarm || t == ZoneHouse }

// SafeZoneRadiusTiles is the half-extent (in tiles) of the spawn safe
// zone, centered on the map's spawn point. Matches the terrain spawn
// clearing so the protected area lines up with the open ground.
const SafeZoneRadiusTiles = 12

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
}

func (z *Zone) contains(tx, ty int) bool {
	return tx >= z.MinTX && tx <= z.MaxTX && ty >= z.MinTY && ty <= z.MaxTY
}

// spawnSafeZone builds the protected square centered on the map spawn.
func spawnSafeZone(m *tilemap.Map) *Zone {
	stx := int(m.SpawnX()) / tilemap.TileSize
	sty := int(m.SpawnY()) / tilemap.TileSize
	r := SafeZoneRadiusTiles
	return &Zone{
		Type:  ZoneSafe,
		MinTX: stx - r, MinTY: sty - r,
		MaxTX: stx + r, MaxTY: sty + r,
	}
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

// canSpawnAt reports whether a mob may spawn on (tx, ty). Only wild tiles
// allow spawns — town, houses, and farms stay peaceful.
func (w *World) canSpawnAt(tx, ty int) bool {
	z := w.zoneAt(tx, ty)
	return z == nil || z.Type == ZoneWild
}
