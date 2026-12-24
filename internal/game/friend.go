package game

import (
	"slices"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Friendship with the residents: it grows by talking to them every day, doing
// their jobs and bringing gifts they like, and never fades. It is saved in
// each player's Life.

const (
	HeartPoints = 100
	MaxHearts   = 10
	PerkHearts  = 5 // from here on each friend helps in their own way, see hasPerk

	pointsTalk    = 15 // first conversation of the day
	pointsJob     = 20 // brought what they had ordered
	pointsLove    = 60
	pointsLike    = 35
	pointsGift    = 15 // neither here nor there
	pointsDislike = -20
	birthdayTimes = 3

	giftReach = 160.0 // px; they wait while the player looks through the bag
)

// Friend is how close a player is to one resident.
type Friend struct {
	Points int      `json:"p,omitempty"`
	Talks  int      `json:"n,omitempty"`     // conversations in all
	Talked int      `json:"day,omitempty"`   // day of the last one
	Gave   int      `json:"gave,omitempty"`  // day of the last gift
	Known  []ItemID `json:"known,omitempty"` // gifts they turned out to like
	Marks  uint8    `json:"marks,omitempty"` // bit per milestone reached
}

func (l *Life) friend(npc int) *Friend {
	if l.Friends == nil {
		l.Friends = map[int]*Friend{}
	}
	f := l.Friends[npc]
	if f == nil {
		f = &Friend{}
		l.Friends[npc] = f
	}
	return f
}

// add changes the friendship and returns by how much.
func (f *Friend) add(points int) int {
	before := f.Points
	f.Points = min(max(f.Points+points, 0), MaxHearts*HeartPoints)
	return f.Points - before
}

func (f *Friend) hearts() int { return f.Points / HeartPoints }

// hasPerk reports whether p is close enough to a resident to get their help:
//
//	mayor: jobs pay 20% more       merchant: 10% off at the market
//	doctor: half the hospital bill carpenter: one more wood per tree
//	gardener: bigger harvests      fisher: fish bite sooner
//	smith: tools last 50% longer
func (p *Player) hasPerk(npc int) bool {
	f := p.Life.Friends[npc]
	return f != nil && f.hearts() >= PerkHearts
}

// hospitalBill is what running out of energy costs a player.
func (p *Player) hospitalBill() int {
	if p.hasPerk(npcDoctor) {
		return HospitalBill / 2
	}
	return HospitalBill
}

// priceFor is what a player pays for an item at the market. The client shows
// the same (main.js, priceFor).
func (p *Player) priceFor(price int) int {
	if p.hasPerk(npcMerchant) {
		return price - price/10
	}
	return price
}

// payFor is what a job pays a player.
func (w *World) payFor(p *Player, k JobKind) int {
	pay := w.jobPay(k)
	if p.hasPerk(npcMayor) {
		pay += pay / 5
	}
	return pay
}

type present struct {
	Item  ItemID
	Count int
	Line  string
}

// folk is what makes each resident who they are.
type folk struct {
	Season Season // birthday
	Day    int

	Loves, Likes, Dislikes []ItemID
	Loved, Liked, Meh, Bad string // what they say to a gift

	Birthday, Wet, Snow, Evening, Sunday string
	Low, Mid, High                       []string // small talk, by closeness

	Early, Late present // at 3 and 8 hearts
	Perk, Best  string  // at PerkHearts and at 10
}

// Birthday returns the season and the day of an NPC's birthday.
func Birthday(npc int) (season, day int) { return int(folks[npc].Season), folks[npc].Day }

func (w *World) isBirthday(npc int) bool {
	f := folks[npc]
	return f.Season == w.SeasonNow() && f.Day == (w.Day()-1)%SeasonDays+1
}

// smallTalk picks what to say: something about the moment, if there is
// anything to notice, and something that depends on how close they are.
func (w *World) smallTalk(n *NPC, f *Friend) []string {
	k := folks[n.ID]
	var lines []string
	switch h := w.hour(); {
	case w.isBirthday(n.ID):
		lines = append(lines, k.Birthday)
	case w.weather.wet():
		lines = append(lines, k.Wet)
	case w.weather == Snowfall:
		lines = append(lines, k.Snow)
	case h >= 18 || h < DawnHour:
		lines = append(lines, k.Evening)
	case w.isSunday():
		lines = append(lines, k.Sunday)
	}
	pool := append([]string{}, k.Low...)
	switch hearts := f.hearts(); {
	case hearts >= 7:
		pool = append(append([]string{}, k.High...), k.Mid...)
	case hearts >= 3:
		pool = append(append([]string{}, k.Mid...), k.Low[0])
	}
	// The first conversation of the day has something about the moment; the
	// next ones go on from there.
	if f.Talked == w.Day() {
		lines = nil
	}
	return append(lines, pool[f.Talks%len(pool)])
}

// milestone gives what a friendship has just earned, one thing per
// conversation. Returns "" if there is nothing new.
func (w *World) milestone(p *Player, n *NPC, f *Friend) (string, ItemID) {
	k := folks[n.ID]
	for i, m := range []struct {
		hearts int
		gift   present
	}{{3, k.Early}, {PerkHearts, present{Line: k.Perk}}, {8, k.Late}, {MaxHearts, present{Line: k.Best}}} {
		if f.hearts() < m.hearts || f.Marks&(1<<i) != 0 {
			continue
		}
		f.Marks |= 1 << i
		if m.gift.Count > 0 {
			w.grantOrDrop(p, m.gift.Item, m.gift.Count, time.Now())
		}
		return m.gift.Line, m.gift.Item
	}
	return "", ItemNone
}

// canGift reports whether an item makes sense as a gift: anything the market
// would buy. Tools, furniture and vehicles stay with the player.
func canGift(item ItemID) bool { return sellPrices[item] > 0 }

func (w *World) tryGift(p *Player, npc int, item ItemID) {
	n := w.npc(npc)
	if n == nil || p.Sleep != Awake || !canGift(item) || p.Inventory[item] <= 0 ||
		!near(p.X, p.Y, n.X, n.Y, giftReach) || n.Inside && w.asleep() {
		return
	}
	f := p.Life.friend(npc)
	if f.Gave == w.Day() {
		return
	}
	if p.Inventory[item]--; p.Inventory[item] <= 0 {
		delete(p.Inventory, item)
	}
	w.sendInventory(p)

	k, points, line := folks[npc], pointsGift, ""
	switch {
	case slices.Contains(k.Loves, item):
		points, line = pointsLove, k.Loved
	case slices.Contains(k.Likes, item):
		points, line = pointsLike, k.Liked
	case slices.Contains(k.Dislikes, item):
		points, line = pointsDislike, k.Bad
	default:
		line = k.Meh
	}
	if points > pointsGift && !slices.Contains(f.Known, item) {
		f.Known = append(f.Known, item)
	}
	lines := []string{line}
	if w.isBirthday(npc) && points > 0 {
		points *= birthdayTimes
		lines = append(lines, "E você lembrou do meu aniversário!")
	}
	f.Gave = w.Day()
	n.listen(w, p)
	w.sendDialogue(p, n, proto.NPCDialogue{Lines: lines, Up: f.add(points)})
	w.savePlayer(p)
}

type giftCmd struct {
	id   string
	npc  int
	item ItemID
}

func (c giftCmd) apply(w *World) {
	if p, ok := w.players[c.id]; ok {
		w.tryGift(p, c.npc, c.item)
	}
}

// Gift hands an item to a resident close by, once a day each.
func (w *World) Gift(id string, npc int, item uint16) {
	w.commands <- giftCmd{id, npc, ItemID(item)}
}

// extraWood is one more wood from a tree for the carpenter's friends.
func (p *Player) extraWood(t tilemap.Tile) int {
	if item, ok := DropFor(t); ok && item == ItemWood && p.hasPerk(npcCarpenter) {
		return 1
	}
	return 0
}
