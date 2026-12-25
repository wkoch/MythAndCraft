package game

import "github.com/wkoch/MythAndCraft/internal/tilemap"

// Where things are kept, chests, fridges and stalls, has places like a bag:
// one for each kind of thing, up to MaxStack of it. Machines count every item
// instead, so that they stop when nobody comes for what they make.
const (
	ChestKinds = 24
	BigKinds   = 60 // a fridge and the chest of a mansion

	GranaryKinds = 90

	ChestCap = 64  // of a vertical garden
	BigCap   = 160 // of a factory, a robot and a hub
)

// chestCap is how much fits in a container; kinds, if that counts kinds of
// things and not every item.
func (w *World) chestCap(tx, ty int) (n int, kinds bool) {
	at := [2]int{tx, ty}
	switch {
	case w.factories[at] != nil, w.robots[at] != nil, w.hubs[at] != nil:
		return BigCap, false
	case w.growers[at] != nil:
		return ChestCap, false
	case w.posts[at] == tilemap.TileFridge:
		return BigKinds, true
	}
	if b := w.barnAt(tx, ty); b != nil && b.Kind == BarnGranary {
		return GranaryKinds, true
	}
	if w.venueAt(tx, ty) != nil {
		return BigKinds, true
	}
	for _, h := range w.homes {
		if cx, cy, ok := h.chest(); ok && cx == tx && cy == ty && h.Level >= levelMansion {
			return BigKinds, true
		}
	}
	return ChestKinds, true
}

// chestRoom is how many more of an item fit in a container. Coins always do.
func (w *World) chestRoom(tx, ty int, c *Container, item ItemID) int {
	n, kinds := w.chestCap(tx, ty)
	have := c.Inventory[item]
	switch {
	case item == ItemCoin:
		return 1 << 20
	case !kinds:
		return max(0, n-inventoryTotal(c.Inventory))
	case have <= 0 && kindsIn(c.Inventory) >= n:
		return 0
	}
	return max(0, MaxStack-have)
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
