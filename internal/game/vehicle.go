package game

import "github.com/wkoch/MythAndCraft/internal/tilemap"

// VehicleType is what a player rides. Stable on the wire; 0 is on foot.
type VehicleType uint8

const (
	VehicleNone  VehicleType = 0
	VehicleHorse VehicleType = 1
	VehicleRaft  VehicleType = 4 // lakes and the edge of the sea
	VehicleBoat  VehicleType = 5 // the open sea too
	VehicleShip  VehicleType = 6 // takes friends aboard
	VehicleSteed VehicleType = 7 // a saddled horse
	VehicleGuest VehicleType = 8 // on someone else's ship
)

// Where a vehicle goes. Stable on the wire.
const (
	OnLand    = 0
	OnShallow = 1
	OnSea     = 2
)

// VehicleSpec ties a vehicle to its item. Later ones are better.
type VehicleSpec struct {
	Type      VehicleType
	Item      ItemID
	SpeedMult float64
	Goes      uint8
}

var vehicleTypes = []VehicleSpec{
	{VehicleHorse, ItemHorse, 1.7, OnLand},
	{VehicleSteed, ItemSaddled, 2.3, OnLand},
	{VehicleRaft, ItemRaft, 0.8, OnShallow},
	{VehicleBoat, ItemBoat, 2.1, OnSea},
	{VehicleShip, ItemShip, 2.8, OnSea},
	{VehicleGuest, ItemNone, 0, OnSea},
}

// VehicleSpecs returns every vehicle. Read-only.
func VehicleSpecs() []VehicleSpec { return vehicleTypes }

func vehicleSpec(t VehicleType) VehicleSpec {
	for _, v := range vehicleTypes {
		if v.Type == t {
			return v
		}
	}
	return VehicleSpec{SpeedMult: 1}
}

func speedMultFor(t VehicleType) float64 { return vehicleSpec(t).SpeedMult }

// solidFor says what stops a player: land stops a boat.
func (w *World) solidFor(p *Player) tilemap.Blocks {
	switch vehicleSpec(p.Vehicle).Goes {
	case OnShallow:
		return w.tmap.Floats(false)
	case OnSea:
		return w.tmap.Floats(true)
	}
	return w.tmap.IsSolid
}

// aboard reports whether a player is on the water.
func (p *Player) aboard() bool { return vehicleSpec(p.Vehicle).Goes != OnLand }

// spotFor returns the closest tile where a player fits under a rule.
func (w *World) spotFor(p *Player, solid tilemap.Blocks, reach int) (x, y float64, ok bool) {
	tx, ty := p.tile()
	best := 1e18
	for dy := -reach; dy <= reach; dy++ {
		for dx := -reach; dx <= reach; dx++ {
			if solid(tx+dx, ty+dy) {
				continue
			}
			cx, cy := tileCenter(tx+dx, ty+dy)
			if d := (cx-p.X)*(cx-p.X) + (cy-p.Y)*(cy-p.Y); d < best {
				best, x, y, ok = d, cx, cy, true
			}
		}
	}
	return
}

const (
	shipGuests = 5
	boardRange = 130.0
)

// shipNear finds someone's ship with room for one more.
func (w *World) shipNear(p *Player) *Player {
	for _, q := range w.players {
		if q == p || q.Vehicle != VehicleShip || !near(p.X, p.Y, q.X, q.Y, boardRange) {
			continue
		}
		n := 0
		for _, g := range w.players {
			if g.Vehicle == VehicleGuest && g.Host == q.ID {
				n++
			}
		}
		if n < shipGuests {
			return q
		}
	}
	return nil
}

// tickGuests moves whoever travels on someone else's ship along with it, and
// puts them on land when the trip is over.
func (w *World) tickGuests() {
	for _, p := range w.players {
		if p.Vehicle != VehicleGuest {
			continue
		}
		if h := w.players[p.Host]; h != nil && h.Vehicle == VehicleShip {
			p.X, p.Y = h.X, h.Y
			continue
		}
		p.Vehicle = VehicleNone
		if x, y, ok := w.spotFor(p, w.tmap.IsSolid, 3); ok {
			p.X, p.Y = x, y
		} else {
			p.X, p.Y = w.freeSpotNear(p.X, p.Y)
		}
	}
}

// tryToggleMount gets on the best boat by the water, or on the horse, or off
// whatever the player is riding.
func (w *World) tryToggleMount(p *Player) {
	if p.Fishing != nil || p.Sleep != Awake {
		return
	}
	if p.aboard() {
		x, y, ok := w.spotFor(p, w.tmap.IsSolid, 2)
		if !ok {
			w.sendSysMsg(p, "Chegue mais perto da terra para desembarcar.")
			return
		}
		p.X, p.Y, p.Vehicle = x, y, VehicleNone
		return
	}
	if p.Vehicle != VehicleNone {
		p.Vehicle = VehicleNone
		return
	}
	var boat, mount VehicleSpec
	for _, v := range vehicleTypes {
		if p.Inventory[v.Item] > 0 {
			if v.Goes == OnLand {
				mount = v
			} else {
				boat = v
			}
		}
	}
	if boat.Type != VehicleNone {
		if x, y, ok := w.spotFor(p, w.tmap.Floats(boat.Goes == OnSea), 2); ok {
			p.X, p.Y, p.Vehicle = x, y, boat.Type
			return
		}
	} else if host := w.shipNear(p); host != nil {
		p.X, p.Y, p.Vehicle, p.Host = host.X, host.Y, VehicleGuest, host.ID
		return
	}
	switch {
	case mount.Type != VehicleNone && !w.indoors(p.X, p.Y):
		p.Vehicle = mount.Type
	case boat.Type != VehicleNone:
		w.sendSysMsg(p, "Chegue perto da água para embarcar.")
	default:
		w.sendSysMsg(p, "Você ainda não tem cavalo nem barco.")
	}
}
