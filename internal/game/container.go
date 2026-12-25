package game

import "github.com/wkoch/MythAndCraft/internal/tilemap"

// ChestCap is the max total items a single chest holds (summed across
// stacks), mirroring the player InventoryCap model.
const ChestCap = 64

// BigCap is the same for a factory, a fridge and the chest of a mansion.
const BigCap = 160

func (w *World) chestCap(tx, ty int) int {
	if w.factories[[2]int{tx, ty}] != nil {
		return BigCap
	}
	if w.robots[[2]int{tx, ty}] != nil || w.hubs[[2]int{tx, ty}] != nil {
		return BigCap
	}
	if w.posts[[2]int{tx, ty}] == tilemap.TileFridge {
		return BigCap
	}
	for _, h := range w.homes {
		if cx, cy, ok := h.chest(); ok && cx == tx && cy == ty && h.Level >= levelMansion {
			return BigCap
		}
	}
	return ChestCap
}

// ContainerKey identifies a placed storage container by its world-tile
// position. One chest tile = one container.
type ContainerKey struct {
	TX, TY int
}

// Container is the storage backing a chest tile. Only the world goroutine
// mutates Inventory, same discipline as Player.
type Container struct {
	Inventory map[ItemID]int
}

// newContainer builds an empty container. Optionally seeds it from a
// restored inventory (nil for a freshly placed chest).
func newContainer(seed map[ItemID]int) *Container {
	inv := make(map[ItemID]int, len(seed))
	for k, v := range seed {
		if v > 0 {
			inv[k] = v
		}
	}
	return &Container{Inventory: inv}
}
