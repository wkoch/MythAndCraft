package game

import (
	"github.com/wkoch/MythAndCraft/internal/proto"
)

// Stalls. A stall is a chest with offers on it: the owner leaves goods in it
// and says what they want for them, and anyone can trade at any hour. What
// they pay goes into the same chest.

const maxOffers = 4

// Stall is saved as JSON; its goods are in the container of its tile.
type Stall struct {
	Owner  string
	Offers []swapOffer
}

type swapOffer struct{ Give, Want ItemCount }

func (w *World) sendStall(p *Player, tx, ty int) {
	s, c := w.stalls[[2]int{tx, ty}], w.containers[ContainerKey{tx, ty}]
	if s == nil || c == nil {
		return
	}
	msg := proto.Stall{T: proto.TypeStall, TX: tx, TY: ty, Owner: s.Owner, Mine: s.Owner == p.Name && p.Name != ""}
	for _, o := range s.Offers {
		msg.Offers = append(msg.Offers, proto.StallOffer{Give: wireItem(o.Give), Want: wireItem(o.Want), Left: c.Inventory[o.Give.Item] / o.Give.Count})
	}
	w.send(p, msg)
	if msg.Mine {
		w.sendChestState(p, tx, ty)
	}
}

// trySetStall changes what a stall offers.
func (w *World) trySetStall(p *Player, tx, ty int, offers []proto.StallOffer) {
	s := w.stalls[[2]int{tx, ty}]
	if s == nil || s.Owner != p.Name || p.Name == "" || len(offers) > maxOffers {
		return
	}
	s.Offers = nil
	for _, o := range offers {
		give, want := ItemCount{ItemID(o.Give.Item), o.Give.Count}, ItemCount{ItemID(o.Want.Item), o.Want.Count}
		if give.Item == ItemNone || want.Item == ItemNone || give.Item == want.Item || give.Count < 1 || want.Count < 1 || give.Count > 99 || want.Count > 99 {
			continue
		}
		s.Offers = append(s.Offers, swapOffer{give, want})
	}
	w.save("stall", spotKey(tx, ty), s)
	w.sendStall(p, tx, ty)
}

// tryStallBuy takes an offer once.
func (w *World) tryStallBuy(p *Player, tx, ty, i int) {
	s, c := w.stalls[[2]int{tx, ty}], w.containers[ContainerKey{tx, ty}]
	x, y := tileCenter(tx, ty)
	if s == nil || c == nil || i < 0 || i >= len(s.Offers) || s.Owner == p.Name {
		return
	}
	far := !near(p.X, p.Y, x, y, MineRange+16)
	if far && !w.online(p) {
		return
	}
	o := s.Offers[i]
	switch {
	case c.Inventory[o.Give.Item] < o.Give.Count:
		w.sendSysMsg(p, "Esta oferta acabou.")
	case p.Inventory[o.Want.Item] < o.Want.Count:
		w.sendSysMsg(p, "Você não tem o que esta pessoa quer em troca.")
	case w.chestRoom(tx, ty, c, o.Want.Item) < o.Want.Count && !(c.Inventory[o.Want.Item] == 0 && c.Inventory[o.Give.Item] == o.Give.Count): // what leaves makes room
		w.sendSysMsg(p, "A barraca está cheia. "+s.Owner+" precisa esvaziar.")
	default:
		p.take(o.Want.Item, o.Want.Count)
		if c.Inventory[o.Give.Item] -= o.Give.Count; c.Inventory[o.Give.Item] <= 0 {
			delete(c.Inventory, o.Give.Item)
		}
		c.Inventory[o.Want.Item] += o.Want.Count
		w.give(p, o.Give.Item, o.Give.Count)
		w.did(p, didTrade, 1)
		w.sendInventory(p)
		w.recordContainer(ContainerKey{tx, ty})
		w.savePlayer(p)
		for _, q := range w.players {
			if q.Name == s.Owner {
				w.did(q, didTrade, 1)
				w.sendSysMsg(q, who(p)+" fez uma troca na sua barraca.")
			}
		}
	}
	if far {
		w.sendNet(p)
		return
	}
	w.sendStall(p, tx, ty)
}
