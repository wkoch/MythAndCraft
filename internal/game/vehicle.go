package game

// Vehicles (M21). A player buys a vehicle item at the market and toggles
// "mounted" on it (key M). While mounted, the player's movement speed is
// multiplied by the vehicle's factor. Mount state is session-only — the
// item persists in the inventory, but you start each session on foot.

// VehicleType is a stable wire identifier for a mount. 0 = on foot.
type VehicleType uint8

const (
	VehicleNone  VehicleType = 0
	VehicleHorse VehicleType = 1
	VehicleMoto  VehicleType = 2
	VehicleCar   VehicleType = 3
)

// VehicleSpec ties a vehicle type to its inventory item and speed factor.
type VehicleSpec struct {
	Type      VehicleType
	Item      ItemID
	SpeedMult float64
}

// vehicleTypes is the canonical registry, ordered slowest → fastest. The
// order matters: bestOwnedVehicle picks the fastest the player owns.
var vehicleTypes = []VehicleSpec{
	{VehicleHorse, ItemHorse, 1.6},
	{VehicleMoto, ItemMoto, 2.2},
	{VehicleCar, ItemCar, 2.8},
}

// VehicleForItem maps a vehicle item to its type, if the item is a vehicle.
func VehicleForItem(item ItemID) (VehicleType, bool) {
	for _, v := range vehicleTypes {
		if v.Item == item {
			return v.Type, true
		}
	}
	return VehicleNone, false
}

// vehicleSpecByType looks up a vehicle's spec.
func vehicleSpecByType(t VehicleType) (VehicleSpec, bool) {
	for _, v := range vehicleTypes {
		if v.Type == t {
			return v, true
		}
	}
	return VehicleSpec{}, false
}

// VehicleSpecs returns the registry in stable (slow→fast) order, for
// shipping to the client in Welcome.
func VehicleSpecs() []VehicleSpec { return vehicleTypes }

// speedMultFor returns the speed multiplier of a vehicle type (1.0 on foot).
func speedMultFor(t VehicleType) float64 {
	if s, ok := vehicleSpecByType(t); ok {
		return s.SpeedMult
	}
	return 1.0
}
