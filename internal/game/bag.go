package game

import "slices"

// A bag has places, and each kind of thing takes one, however many there are of
// it up to MaxStack. What someone wears, rides or works with is at hand and
// takes none, and neither do coins. Bags, carts and the like add places.

const (
	MaxStack = 999 // of one kind

	BagBase       = 18
	BagBasket     = 6
	BagPouch      = 6
	BagSmallPack  = 12 // only the biggest pack counts
	BagPack       = 24
	BagBigPack    = 36
	BagExpedition = 54
	BagCart       = 12 // only the biggest of these too
	BagCoach      = 18
	BagCar        = 24
	BagTrain      = 36
)

// packs go from the smallest to the biggest; its place here, from 1, is what
// the client draws on people's backs.
var packs = []struct {
	Item   ItemID
	Places int
}{{ItemSmallPack, BagSmallPack}, {ItemPack, BagPack}, {ItemBigPack, BagBigPack}, {ItemExpeditionBag, BagExpedition}}

// pack is the biggest one a player has, or 0.
func (p *Player) pack() uint8 {
	for i, k := range slices.Backward(packs) {
		if p.Inventory[k.Item] > 0 {
			return uint8(i + 1)
		}
	}
	return 0
}

// bagCap is how many kinds of things a player can carry.
func (p *Player) bagCap() int {
	n := BagBase
	if p.Inventory[ItemBasket] > 0 {
		n += BagBasket
	}
	if p.Inventory[ItemPouch] > 0 {
		n += BagPouch
	}
	if i := p.pack(); i > 0 {
		n += packs[i-1].Places
	}
	switch {
	case p.Inventory[ItemLocomotive] > 0:
		n += BagTrain
	case p.Inventory[ItemCar]+p.Inventory[ItemElectricCar] > 0:
		n += BagCar
	case p.Inventory[ItemCarriage] > 0:
		n += BagCoach
	case p.Inventory[ItemCart] > 0:
		n += BagCart
	}
	return n
}

// personal things are at hand: they take no place in the bag, and stay with
// whoever passes out.
func personal(item ItemID) bool {
	_, tool := toolSpecs[item]
	return tool || keepsake[item] || isGun(item)
}

// PersonalItems lists them for the client.
func PersonalItems() []uint16 {
	var out []uint16
	for id := ItemID(1); id < ItemBooks; id++ {
		if personal(id) {
			out = append(out, uint16(id))
		}
	}
	return out
}

// bagUsed is how many places are taken.
func (p *Player) bagUsed() int {
	n := 0
	for id, c := range p.Inventory {
		if c > 0 && id != ItemCoin && !personal(id) {
			n++
		}
	}
	return n
}

// room is how many more of an item fit in the bag. Coins always do.
func (p *Player) room(item ItemID) int {
	have := p.Inventory[item]
	switch {
	case item == ItemCoin:
		return 1 << 20
	case have <= 0 && !personal(item) && p.bagUsed() >= p.bagCap():
		return 0
	}
	return max(0, MaxStack-have)
}

// kindsIn is how many kinds of things there are in a chest, besides coins.
func kindsIn(inv map[ItemID]int) int {
	n := 0
	for id, c := range inv {
		if c > 0 && id != ItemCoin {
			n++
		}
	}
	return n
}
