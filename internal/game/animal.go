package game

import (
	"math"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Livestock (M19). Animals are passive entities the player buys and
// releases on an owned farm. Unlike mobs they never aggro or fight — they
// wander near where they were placed and, on a timer, become ready to
// harvest a produce item (egg/milk), collected by interacting with the
// animal's tile. Kept deliberately separate from Mob so the combat loop
// (aggro, projectiles, loot, XP) stays untouched.

// AnimalType is a stable wire identifier for an animal kind. Append-only.
type AnimalType uint8

const (
	AnimalNone    AnimalType = 0
	AnimalChicken AnimalType = 1
	AnimalCow     AnimalType = 2
)

// AnimalSpec holds the tunable stats for an animal kind. Mirrored to the
// client (size, produce cadence) so it can render + show readiness.
type AnimalSpec struct {
	Type            AnimalType
	Item            ItemID        // the inventory item that releases this animal
	Produce         ItemID        // item granted when harvested
	ProduceInterval time.Duration // time from placement/harvest to ready
	Speed           float64       // px/s wander speed
	Size            float64       // AABB side
}

// animalTypes is the canonical registry. Cows are bigger, slower, and
// produce less often than chickens but milk sells for more — a tradeoff
// between throughput and capital.
var animalTypes = map[AnimalType]AnimalSpec{
	AnimalChicken: {
		Type:            AnimalChicken,
		Item:            ItemChicken,
		Produce:         ItemEgg,
		ProduceInterval: 2 * time.Minute,
		Speed:           36,
		Size:            18,
	},
	AnimalCow: {
		Type:            AnimalCow,
		Item:            ItemCow,
		Produce:         ItemMilk,
		ProduceInterval: 4 * time.Minute,
		Speed:           28,
		Size:            26,
	},
}

// AnimalSpecByType looks up an animal's spec. Returns zero + false if
// unknown.
func AnimalSpecByType(t AnimalType) (AnimalSpec, bool) {
	s, ok := animalTypes[t]
	return s, ok
}

// AnimalTypeSpecs returns every registered animal type in stable ID order,
// for shipping to the client in Welcome.
func AnimalTypeSpecs() []AnimalSpec {
	out := make([]AnimalSpec, 0, len(animalTypes))
	for id := 1; id <= 255; id++ {
		if s, ok := animalTypes[AnimalType(id)]; ok {
			out = append(out, s)
		}
	}
	return out
}

// AnimalForItem maps a placeable animal item to its type, if the item
// releases an animal.
func AnimalForItem(item ItemID) (AnimalType, bool) {
	for _, s := range animalTypes {
		if s.Item == item {
			return s.Type, true
		}
	}
	return AnimalNone, false
}

// Animal is a passive livestock entity. Only the world goroutine mutates
// it, same discipline as Player/Mob.
type Animal struct {
	ID            uint32
	Type          AnimalType
	X, Y          float64
	OriginX       float64
	OriginY       float64
	Owner         string
	LastProduceAt time.Time
	WanderTX      float64
	WanderTY      float64
	WanderUntil   time.Time

	// Of one that lives in a building (farm.go).
	barn *Barn
	in   bool      // out of the night and of storms
	fed  bool      // today: gives twice as much
	late time.Time // when it goes in from wherever it is
}

// newAnimal constructs a freshly placed animal of the given kind at (x, y),
// owned by owner. The produce timer starts now.
func newAnimal(id uint32, t AnimalType, x, y float64, owner string, now time.Time) *Animal {
	return &Animal{
		ID:            id,
		Type:          t,
		X:             x,
		Y:             y,
		OriginX:       x,
		OriginY:       y,
		Owner:         owner,
		LastProduceAt: now,
	}
}

// ready reports whether the animal has produce waiting to be harvested.
func (a *Animal) ready(now time.Time) bool {
	every := animalTypes[a.Type].ProduceInterval
	if a.fed {
		every /= 2
	}
	return now.Sub(a.LastProduceAt) >= every
}

// pickWanderTarget chooses a new idle destination within 24-72 px of the
// animal's placement origin, keeping it loosely penned near where it was
// released.
func (a *Animal) pickWanderTarget(now time.Time) {
	angle := mobRNG.Float64() * 2 * math.Pi
	dist := 24 + mobRNG.Float64()*48
	a.WanderTX = a.OriginX + math.Cos(angle)*dist
	a.WanderTY = a.OriginY + math.Sin(angle)*dist
	a.WanderUntil = now.Add(time.Duration(1200+mobRNG.Intn(1800)) * time.Millisecond)
}

// tileOf returns the animal's current tile coords.
func (a *Animal) tileOf() (int, int) {
	return int(a.X) / tilemap.TileSize, int(a.Y) / tilemap.TileSize
}
