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

	VehicleBicycle VehicleType = 11
	VehicleTrain   VehicleType = 12 // only on rails
	VehicleSteamer VehicleType = 13

	VehicleCar     VehicleType = 14 // takes friends too
	VehicleTractor VehicleType = 15 // works the plants it passes over
	VehiclePlane   VehicleType = 16

	VehicleElectric VehicleType = 17 // a car that needs no gasoline (information.go)
	VehicleDrone    VehicleType = 18 // flies by itself to where it is told (mind.go)
	VehicleRover    VehicleType = 19 // only on the Moon
)

// Where a vehicle goes. Stable on the wire.
const (
	OnLand    = 0
	OnShallow = 1
	OnSea     = 2
	OnAir     = 3
	OnRails   = 4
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
	{VehicleTractor, ItemTractor, 1.4, OnLand, 0},
	{VehicleHorse, ItemHorse, 1.7, OnLand, 0},
	{VehicleSteed, ItemSaddled, 2.3, OnLand, 0},
	{VehicleCarriage, ItemCarriage, 2.5, OnLand, 3},
	{VehicleBicycle, ItemBicycle, 2.7, OnLand, 0},
	{VehicleCar, ItemCar, 3.2, OnLand, 3},
	{VehicleElectric, ItemElectricCar, 3.7, OnLand, 3},
	{VehicleRover, ItemRover, 3.4, OnLand, 0},
	{VehicleTrain, ItemLocomotive, 3.8, OnRails, 6},
	{VehicleRaft, ItemRaft, 0.8, OnShallow, 0},
	{VehicleBoat, ItemBoat, 2.1, OnSea, 0},
	{VehicleShip, ItemShip, 2.8, OnSea, 5},
	{VehicleSteamer, ItemSteamer, 3.7, OnSea, 8},
	{VehicleBalloon, ItemBalloon, 1.6, OnAir, 2},
	{VehiclePlane, ItemPlane, 6.5, OnAir, 3},
	{VehicleDrone, ItemAirTaxi, 5.6, OnAir, 3},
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

func (t VehicleType) isCar() bool { return t == VehicleCar || t == VehicleElectric }

func speedMultFor(t VehicleType) float64 { return vehicleSpec(t).SpeedMult }

// solidFor says what stops a player: land stops a boat, and rocks only stop
// whoever is on foot.
func (w *World) solidFor(p *Player) tilemap.Blocks {
	switch vehicleSpec(p.Vehicle).Goes {
	case OnLand:
		walks := w.tmap.IsSolid
		if p.shines() { // the water holds them
			walks = w.treads
		}
		if p.Vehicle != VehicleNone {
			return func(tx, ty int) bool { return walks(tx, ty) && !w.rideOver(tx, ty) }
		}
		return walks
	case OnShallow:
		return w.tmap.Floats(false)
	case OnSea:
		return w.tmap.Floats(true)
	case OnRails:
		return w.offRails
	case OnAir:
		return func(tx, ty int) bool { return !w.tmap.InBounds(tx, ty) }
	}
	return w.tmap.IsSolid
}

// rideOver reports whether a tile is a rock that a horse or a car goes over. In
// the mines the rocks are the walls, and stop everyone.
func (w *World) rideOver(tx, ty int) bool {
	t := w.tmap.GetTile(tx, ty)
	return t.IsBoulder() && (!w.tmap.Under(ty) || t == tilemap.TileMoonRock)
}

// stepOff puts someone who was riding on land on their feet, beside the rock
// they may have been going over.
func (w *World) stepOff(p *Player) {
	p.Vehicle = VehicleNone
	solid := w.solidFor(p)
	if !tilemap.Hits(solid, p.X, p.Y, p.W, p.H) {
		return
	}
	outside := func(tx, ty int) bool { return solid(tx, ty) || w.indoors(tileCenter(tx, ty)) }
	if x, y, ok := w.spotFor(p, outside, 4); ok {
		p.X, p.Y = x, y
	} else {
		p.X, p.Y = w.freeSpotNear(p.X, p.Y)
	}
}

func (w *World) treads(tx, ty int) bool {
	t := w.tmap.GetTile(tx, ty)
	return t.IsSolid() && !t.IsWater()
}

// aboard reports whether a player is on a boat, a train or in the air, or is carried by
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

// fuel is what a vehicle burns.
type fuel struct {
	Item  ItemID
	Tiles float64 // how far it goes on one
	Empty string  // what is said when there is none left
}

// Without fuel these hardly move.
var fuels = map[VehicleType]fuel{
	VehicleBalloon: {ItemCoal, 40, "O carvão acabou! O balão só anda com o vento. Procure onde pousar."},
	VehicleTrain:   {ItemCoal, 140, "O carvão acabou! O trem quase não sai do lugar."},
	VehicleSteamer: {ItemCoal, 90, "O carvão acabou! O navio só anda com a correnteza."},
	VehicleCar:     {ItemGasoline, 160, "A gasolina acabou! O carro só vai empurrado."},
	VehicleTractor: {ItemGasoline, 120, "A gasolina acabou! O trator só vai empurrado e não trabalha."},
	VehiclePlane:   {ItemGasoline, 90, "A gasolina acabou! O avião está planando. Procure onde pousar."},
}

const driftSpeed = 0.3

const (
	roadHelps    = 1.25 // how much faster asphalt is
	roadHelpsCar = 1.5
)

// speedOf is how fast a player goes right where they are.
func (w *World) speedOf(p *Player) float64 {
	v := p.EffectiveSpeed()
	if p.Vehicle == VehicleNone && w.realmOf(p) == RealmMoon {
		return v * moonLeap
	}
	if !p.aboard() && w.tmap.GetTile(p.tile()) == tilemap.TileAsphalt {
		if p.Vehicle.isCar() {
			return v * roadHelpsCar
		}
		return v * roadHelps
	}
	return v
}

// travel counts the way someone made on a vehicle.
func (w *World) travel(p *Player, d float64) {
	v := vehicleSpec(p.Vehicle)
	if v.Type == VehicleNone {
		return
	}
	if f, ok := fuels[v.Type]; ok {
		if p.Burned += d; p.Burned > tilemap.TileSize*f.Tiles {
			p.Burned = 0
			if p.Inventory[f.Item] > 0 {
				p.take(f.Item, 1)
				w.sendInventory(p)
				if p.Inventory[f.Item] == 0 {
					w.sendSysMsg(p, f.Empty)
				}
			}
		}
	}
	switch v.Type {
	case VehicleElectric:
		w.useCharge(p, d)
	case VehicleDrone:
		w.useCharge(p, d*droneUses)
	}
	if p.Sailed += d; p.Sailed > tilemap.TileSize*10 {
		p.Sailed = 0
		switch v.Goes {
		case OnLand, OnRails:
			w.did(p, didRide, 10)
		case OnAir:
			w.did(p, didFly, 10)
		default:
			w.did(p, didSail, 10)
		}
	}
}

// hostNear finds someone whose vehicle has room for one more.
func (w *World) hostNear(p *Player) *Player {
	for _, q := range w.players {
		seats := vehicleSpec(q.Vehicle).Seats
		if q == p || seats == 0 || !near(p.X, p.Y, q.X, q.Y, boardRange) || q.Vehicle == VehiclePlane && q.Plane.Speed > 0 {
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

// tryToggleMount gets on the train by the rails, on the best boat by the water,
// or on the best mount, or off whatever the player is riding. What was picked
// from the bag (Ride) comes before the best. With air, it takes the plane or
// the balloon.
func (w *World) tryToggleMount(p *Player, air bool) {
	if p.Fishing != nil || p.Sleep != Awake {
		return
	}
	p.PlayUntil = 0
	if w.offMap(p.Y) {
		switch {
		case p.Vehicle != VehicleNone:
			w.stepOff(p)
		case w.realmOf(p) == RealmMoon && p.Inventory[ItemRover] > 0:
			p.Vehicle, p.Sailed = VehicleRover, 0
			w.effect("hum", p.X, p.Y, effectReach, 0)
		default:
			w.sendSysMsg(p, w.onFoot(p))
		}
		return
	}
	if p.aboard() {
		x, y, ok := w.spotFor(p, w.landable, 2)
		if p.Vehicle == VehiclePlane {
			at, _, open := w.runway(p.tile())
			if !open {
				w.sendSysMsg(p, "Aqui não dá para pousar. O avião precisa de oito passos livres em linha reta.")
				return
			}
			x, y = tileCenter(at[0], at[1])
			ok = true
		}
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
		w.stepOff(p)
		return
	}
	p.Sailed = 0
	if air {
		has := func(item ItemID) bool { return p.Inventory[item] > 0 }
		picked := has(p.Ride) && (p.Ride == ItemPlane || p.Ride == ItemBalloon)
		switch {
		case has(ItemAirTaxi) && !(picked && p.Ride != ItemAirTaxi) && (p.Life.Charge > 0 || p.Ride == ItemAirTaxi || !has(ItemPlane) && !has(ItemBalloon)):
			w.boardDrone(p)
		case p.Inventory[ItemPlane] > 0 && (p.Inventory[ItemBalloon] == 0 || p.Ride != ItemBalloon):
			w.takeOff(p)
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
	host := w.hostNear(p)
	if host != nil && (host.Vehicle == VehicleTrain || host.Vehicle.isCar()) {
		p.X, p.Y, p.Vehicle, p.Host = host.X, host.Y, VehicleGuest, host.ID
		return
	}
	if p.Inventory[ItemLocomotive] > 0 && w.board(p, vehicleSpec(VehicleTrain)) {
		return
	}
	var boat, mount VehicleSpec
	for _, v := range vehicleTypes {
		if v.Item == ItemNone || v.Type == VehicleRover || p.Inventory[v.Item] == 0 {
			continue
		}
		if f, ok := fuels[v.Type]; ok && p.Inventory[f.Item] == 0 {
			continue // picked by hand it still goes, slowly (ride)
		}
		if v.Type == VehicleElectric && p.Life.Charge <= 0 {
			continue
		}
		best := &boat
		switch v.Goes {
		case OnAir, OnRails:
			continue
		case OnLand:
			best = &mount
		}
		if best.Item != p.Ride || best.Item == ItemNone {
			*best = v
		}
	}
	if boat.Type != VehicleNone && w.board(p, boat) {
		return
	}
	if host != nil {
		p.X, p.Y, p.Vehicle, p.Host = host.X, host.Y, VehicleGuest, host.ID
		return
	}
	switch {
	case mount.Type != VehicleNone && w.board(p, mount):
	case boat.Type != VehicleNone:
		w.sendSysMsg(p, "Chegue perto da água para embarcar.")
	case p.Inventory[ItemLocomotive] > 0:
		w.sendSysMsg(p, "Chegue perto dos trilhos para subir no trem.")
	case p.Inventory[ItemCar]+p.Inventory[ItemTractor] > 0:
		w.sendSysMsg(p, "Falta gasolina.")
	case p.Inventory[ItemElectricCar] > 0:
		w.sendSysMsg(p, "A bateria do carro acabou. Ele recarrega sozinho perto de um gerador ou de um painel solar.")
	case p.Inventory[ItemSteamer] > 0:
		w.sendSysMsg(p, "Falta carvão para o navio a vapor.")
	default:
		w.sendSysMsg(p, "Você ainda não tem cavalo nem barco.")
	}
}

// board puts a player on a vehicle of their own, if this is a place for it.
func (w *World) board(p *Player, v VehicleSpec) bool {
	blocked := w.offRails
	switch v.Goes {
	case OnLand:
		if w.indoors(p.X, p.Y) {
			return false
		}
		p.Vehicle = v.Type
		if fuels[v.Type].Item == ItemGasoline {
			w.effect("engine", p.X, p.Y, effectReach, 0)
		}
		return true
	case OnAir:
		return false // see tryToggleMount
	case OnShallow, OnSea:
		blocked = w.tmap.Floats(v.Goes == OnSea)
	}
	x, y, ok := w.spotFor(p, blocked, 2)
	if !ok {
		return false
	}
	p.X, p.Y, p.Vehicle = x, y, v.Type
	if v.Type == VehicleTrain {
		tx, ty := p.tile()
		p.Train = train{TX: tx, TY: ty}
	}
	return true
}

// vehicleOf returns what an item is ridden as.
func vehicleOf(item ItemID) (VehicleSpec, bool) {
	for _, v := range vehicleTypes {
		if v.Item == item && item != ItemNone {
			return v, true
		}
	}
	return VehicleSpec{}, false
}

// onFoot says why nothing can be ridden off the map.
func (w *World) onFoot(p *Player) string {
	switch w.realmOf(p) {
	case RealmEarth:
		return "Aqui embaixo só dá para andar a pé."
	case RealmMoon:
		return "Na Lua não há ar para asas nem para motores. Só o jipe lunar anda aqui."
	}
	return "Aqui se anda devagar, a pé."
}

// ride gets on a vehicle picked from the bag, now and from then on.
func (w *World) ride(p *Player, v VehicleSpec) {
	p.Ride = v.Item
	if w.offMap(p.Y) {
		if v.Type == VehicleRover && w.realmOf(p) == RealmMoon {
			if p.Vehicle == VehicleNone && p.Sleep == Awake {
				w.tryToggleMount(p, false)
			}
			return
		}
		w.sendSysMsg(p, w.onFoot(p))
		return
	}
	if v.Type == VehicleRover {
		w.sendSysMsg(p, "O jipe lunar foi feito para a poeira da Lua. Aqui ele só atola.")
		return
	}
	if p.Vehicle != VehicleNone {
		if p.Vehicle == v.Type {
			return
		}
		if w.tryToggleMount(p, false); p.Vehicle != VehicleNone {
			return // no place to get off here
		}
	}
	switch {
	case v.Goes == OnAir:
		w.tryToggleMount(p, true)
	case p.Fishing != nil || p.Sleep != Awake:
	case w.board(p, v):
		p.PlayUntil, p.Sailed = 0, 0
	case v.Goes == OnRails:
		w.sendSysMsg(p, "Chegue perto dos trilhos para subir no trem.")
	case v.Goes == OnLand:
		w.sendSysMsg(p, "Aqui dentro não dá. Saia primeiro.")
	default:
		w.sendSysMsg(p, "Chegue perto da água para embarcar.")
	}
}
