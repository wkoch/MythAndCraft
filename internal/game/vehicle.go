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
	VehicleGuest VehicleType = 8 // carried by someone else

	VehicleCarriage VehicleType = 9  // takes friends too
	VehicleBalloon  VehicleType = 10 // over everything
)

// Where a vehicle goes. Stable on the wire.
const (
	OnLand    = 0
	OnShallow = 1
	OnSea     = 2
	OnAir     = 3
)

// VehicleSpec ties a vehicle to its item. Later ones are better.
type VehicleSpec struct {
	Type      VehicleType
	Item      ItemID
	SpeedMult float64
	Goes      uint8
	Seats     int // for friends
}

var vehicleTypes = []VehicleSpec{
	{VehicleHorse, ItemHorse, 1.7, OnLand, 0},
	{VehicleSteed, ItemSaddled, 2.3, OnLand, 0},
	{VehicleCarriage, ItemCarriage, 2.5, OnLand, 3},
	{VehicleRaft, ItemRaft, 0.8, OnShallow, 0},
	{VehicleBoat, ItemBoat, 2.1, OnSea, 0},
	{VehicleShip, ItemShip, 2.8, OnSea, 5},
	{VehicleBalloon, ItemBalloon, 1.6, OnAir, 2},
	{VehicleGuest, ItemNone, 0, OnSea, 0},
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
	case OnAir:
		return func(tx, ty int) bool { return !w.tmap.InBounds(tx, ty) }
	}
	return w.tmap.IsSolid
}

// aboard reports whether a player is on a boat or in the air, or is carried by
// someone: out of reach of the beasts, and of the ground.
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

const boardRange = 130.0

// flying reports whether a player is in the air, steering or not.
func (w *World) flying(p *Player) bool {
	if h := w.players[p.Host]; p.Vehicle == VehicleGuest && h != nil {
		p = h
	}
	return vehicleSpec(p.Vehicle).Goes == OnAir
}

// tilesPerCoal is how far a balloon goes on one piece of coal. Without any, it
// only drifts.
const (
	tilesPerCoal = 40
	driftSpeed   = 0.3
)

// travel counts the way someone made on a vehicle.
func (w *World) travel(p *Player, d float64) {
	v := vehicleSpec(p.Vehicle)
	if v.Type == VehicleNone {
		return
	}
	p.Sailed += d
	if v.Goes == OnAir {
		if p.Sailed > tilemap.TileSize*tilesPerCoal {
			p.Sailed = 0
			if p.Inventory[ItemCoal] > 0 {
				p.take(ItemCoal, 1)
				w.sendInventory(p)
				if p.Inventory[ItemCoal] == 0 {
					w.sendSysMsg(p, "O carvão acabou! O balão só anda com o vento. Procure onde pousar.")
				}
			}
		}
		return
	}
	if p.Sailed > tilemap.TileSize*10 {
		p.Sailed = 0
		if v.Goes == OnLand {
			w.did(p, didRide, 10)
		} else {
			w.did(p, didSail, 10)
		}
	}
}

// hostNear finds someone whose vehicle has room for one more.
func (w *World) hostNear(p *Player) *Player {
	for _, q := range w.players {
		seats := vehicleSpec(q.Vehicle).Seats
		if q == p || seats == 0 || !near(p.X, p.Y, q.X, q.Y, boardRange) {
			continue
		}
		n := 0
		for _, g := range w.players {
			if g.Vehicle == VehicleGuest && g.Host == q.ID {
				n++
			}
		}
		if n < seats {
			return q
		}
	}
	return nil
}

// tickGuests moves whoever someone else is taking along with them, and
// puts them on land when the trip is over.
func (w *World) tickGuests() {
	for _, p := range w.players {
		if p.Vehicle != VehicleGuest {
			continue
		}
		if h := w.players[p.Host]; h != nil && vehicleSpec(h.Vehicle).Seats > 0 {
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

// landable blocks where a balloon can't come down: on anything solid or
// through a roof.
func (w *World) landable(tx, ty int) bool {
	return w.tmap.IsSolid(tx, ty) || w.indoors(tileCenter(tx, ty))
}

// tryToggleMount gets on the best boat by the water, or on the horse, or off
// whatever the player is riding. With air, it takes the balloon.
func (w *World) tryToggleMount(p *Player, air bool) {
	if p.Fishing != nil || p.Sleep != Awake {
		return
	}
	p.PlayUntil = 0
	if p.aboard() {
		x, y, ok := w.spotFor(p, w.landable, 2)
		if !ok && w.flying(p) {
			w.sendSysMsg(p, "Aqui não dá para pousar. Procure um lugar aberto.")
			return
		}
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
	p.Sailed = 0
	if air {
		switch {
		case p.Inventory[ItemBalloon] == 0:
		case w.indoors(p.X, p.Y):
			w.sendSysMsg(p, "O balão não passa pelo teto. Saia primeiro.")
		case p.Inventory[ItemCoal] == 0:
			w.sendSysMsg(p, "Falta carvão para esquentar o ar do balão.")
		case w.weather == Storm:
			w.sendSysMsg(p, "Com esta tempestade, nem pensar.")
		default:
			p.Vehicle = VehicleBalloon
		}
		return
	}
	var boat, mount VehicleSpec
	for _, v := range vehicleTypes {
		if p.Inventory[v.Item] > 0 && v.Goes != OnAir {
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
	}
	if host := w.hostNear(p); host != nil {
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
