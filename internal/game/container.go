package game

// ChestCap is the max total items a single chest holds (summed across
// stacks), mirroring the player InventoryCap model.
const ChestCap = 64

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
