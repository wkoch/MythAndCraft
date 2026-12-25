package game

// ZoneType classifies a region's rules. Stable on the wire.
type ZoneType uint8

const (
	ZoneSafe ZoneType = 1 // a clan's camp: no beasts, nobody edits
	ZoneHome ZoneType = 3 // land around someone's home: only they edit
)

// Zone is an inclusive rectangle of tiles.
type Zone struct {
	ID           int // the same as its home; 0 for camps
	Type         ZoneType
	MinTX, MinTY int
	MaxTX, MaxTY int
	Owner        string
}

func (z *Zone) contains(tx, ty int) bool {
	return tx >= z.MinTX && tx <= z.MaxTX && ty >= z.MinTY && ty <= z.MaxTY
}

func (z *Zone) touches(o *Zone) bool {
	return z.MinTX <= o.MaxTX && z.MaxTX >= o.MinTX && z.MinTY <= o.MaxTY && z.MaxTY >= o.MinTY
}

// zoneAt returns the zone of a tile, or nil in the wild.
func (w *World) zoneAt(tx, ty int) *Zone {
	for _, z := range w.zones {
		if z.contains(tx, ty) {
			return z
		}
	}
	return nil
}

// canEditTile reports whether a player may build, dig or pick things there.
func (w *World) canEditTile(p *Player, tx, ty int) bool {
	if k := w.realmAt(tx, ty); k != RealmEarth {
		return k == RealmMoon && w.zoneAt(tx, ty) == nil
	}
	if w.tmap.Under(ty) {
		m, _ := w.mineAt(tx, ty)
		return m != nil && (!m.Home || p.Name != "" && m.Owner == p.Name)
	}
	z := w.zoneAt(tx, ty)
	return z == nil || z.Type == ZoneHome && p.Name != "" && z.Owner == p.Name
}
