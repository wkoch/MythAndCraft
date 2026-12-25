package game

import (
	"fmt"
	"hash/fnv"
	"math"
	"math/rand"
	"slices"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Business. Whoever owns a building of a village decides how dear it is and
// keeps the profit, be it the clan, one of its people or a player. The
// villagers go where it is cheaper, and stay at home if it is too dear; then
// somebody may open another one close by.

const (
	minPrice   = 70 // percent
	maxPrice   = 200
	mostOwned  = 3   // buildings for each player
	dearPrice  = 115 // from here on someone may think of competing
	houseCosts = 0.6 // of what the house makes, out of its fair price
	profitDays = 7
	mostAsk    = 100000
)

// What is asked of a building. Stable on the wire.
const (
	TownAskOpen    = 1
	TownAskBuy     = 2 // Item and Count; TX is 1 for what the owner put there
	TownAskSell    = 3 // Item and Count
	TownAskServe   = 4
	TownAskTeach   = 5 // give a class
	TownAskPrice   = 6 // Count is the percent
	TownAskOffer   = 7 // Count is what the owner wants for it, 0 to keep it
	TownAskProp    = 8 // buy the building; Count is the price that was shown
	TownAskCollect = 9
	TownAskHelp    = 10 // Item and Count, for a site
	TownAskFound   = 11 // Count is the kind, NPC the side
	TownAskList    = 12 // NPC is the side
	TownAskRound   = 13
	TownAskRead    = 14 // Know
)

// --- What the villagers do ---

// appeal is how willing people are to go somewhere that asks so many percent.
func appeal(price int) float64 { return min(1, max(0.08, 1-float64(price-100)/110)) }

// pickVenue chooses where someone goes for something, or nil if nowhere.
func (w *World) pickVenue(n *NPC, kind uint8, day int, hour float64) *Venue {
	var list []*Venue
	var odds []float64
	best, total := maxPrice, 0.0
	for _, v := range w.venuesOf(n.Side, kind) {
		if !v.openAt(hour) || v == n.shop {
			continue
		}
		k := math.Exp(-float64(v.Price-100) / 30)
		list, odds = append(list, v), append(odds, k)
		best, total = min(best, v.Price), total+k
	}
	if len(list) == 0 || kind != VenueSchool && n.luck("dear", day*10+int(kind)) > appeal(best) {
		return nil
	}
	at := n.luck("where", day*10+int(kind)) * total
	for i, k := range odds {
		if at -= k; at < 0 {
			return list[i]
		}
	}
	return list[len(list)-1]
}

// wealth is how much more is spent in later eras.
func wealth(era int) float64 { return max(0.6, 1+0.3*float64(era-EraKingdoms)) }

// visit is a villager spending something in a building.
func (w *World) visit(v *Venue, n *NPC) {
	if !v.Built || v.last[n.ID] != 0 && w.clock-v.last[n.ID] < 2*HourTicks {
		return
	}
	if v.last == nil {
		v.last = map[int]uint64{}
	}
	v.last[n.ID] = w.clock
	v.came++
	if !w.clans[v.side].knows(KnowCoin) {
		return
	}
	budget := v.spec().Spends * wealth(w.eraOfVenue(v))
	if item := w.temptation(v, budget); item != ItemNone && mobRNG.Float64() < 0.8 {
		c := w.containers[v.key()]
		if c.Inventory[item]--; c.Inventory[item] <= 0 {
			delete(c.Inventory, item)
		}
		w.recordContainer(v.key())
		w.earn(v, Worth(item)*float64(v.Price)/100)
		return
	}
	w.earn(v, budget*(float64(v.Price)/100-houseCosts))
}

// temptation is something the owner put on the shelves that fits a purse.
func (w *World) temptation(v *Venue, budget float64) ItemID {
	var list []ItemID
	for _, item := range w.stockOf(v) {
		if Worth(item)*float64(v.Price)/100 <= budget*6 {
			list = append(list, item)
		}
	}
	if len(list) == 0 {
		return ItemNone
	}
	return list[mobRNG.Intn(len(list))]
}

// earn puts a profit where it belongs.
func (w *World) earn(v *Venue, n float64) {
	v.Today += n
	if v.Owner == "" {
		return
	}
	v.Part += n
	if whole := int(v.Part); whole > 0 {
		v.Till += whole
		v.Part -= float64(whole)
		w.saveVenue(v)
	}
}

// --- What there is to buy ---

// stockOf lists what the owner put in a building that people buy there.
func (w *World) stockOf(v *Venue) []ItemID {
	c := w.containers[v.key()]
	if c == nil {
		return nil
	}
	var out []ItemID
	for item, n := range c.Inventory {
		if n > 0 && sellsIn(v.Kind, item) {
			out = append(out, item)
		}
	}
	slices.Sort(out)
	return out
}

// sellsIn reports whether people look for a thing in a kind of building.
func sellsIn(kind uint8, item ItemID) bool {
	if Worth(item) == 0 {
		return false
	}
	food := consumables[item] > 0 && !medicine[item]
	switch kind {
	case VenueMarket:
		return true
	case VenueBakery, VenueTavern:
		return food
	case VenueSchool:
		return bookAbout(item) != nil || item == ItemSheet || item == ItemInk || item == ItemWestPrimer || item == ItemEastPrimer
	case VenueBath:
		return medicine[item] || item == ItemMedKit || item == ItemHerb || item == ItemClothes || item == ItemCloth || item == ItemSmoothie || item == ItemMilk
	case VenueStage:
		return food || item == ItemFiddle || item == ItemFirework || item == ItemRadio
	}
	return false
}

type offer struct {
	Item  ItemID
	Since int // the era
	Count int // a day
}

var houseGoods = [venueKinds][]offer{
	VenueBakery: {{ItemBread, EraFields, 24}, {ItemJam, EraFields, 6}, {ItemCornCake, EraFields, 5}, {ItemPumpkinPie, EraMetal, 4}, {ItemMeatPie, EraKingdoms, 6}, {ItemPasta, EraPrint, 5},
		{ItemCake, EraPrint, 4}, {ItemIceCream, EraMotors, 4}, {ItemPizza, EraInfo, 5}, {ItemSmoothie, EraMind, 5}},
	VenueSchool: {{ItemSheet, EraMetal, 12}, {ItemInk, EraMetal, 4}},
	VenueTavern: {{ItemRoast, EraFields, 12}, {ItemSoup, EraFields, 8}, {ItemStew, EraFields, 6}, {ItemCheese, EraKingdoms, 6}, {ItemFeast, EraKingdoms, 3}, {ItemPasta, EraPrint, 6},
		{ItemPizza, EraInfo, 6}, {ItemMeal, EraMind, 4}, {ItemSpaceMeal, EraSpace, 3}},
	VenueBath:  {{ItemHerb, EraFields, 8}, {ItemBandage, EraFields, 6}, {ItemTea, EraFields, 6}, {ItemMedicine, EraKingdoms, 3}, {ItemMedKit, EraPrint, 1}},
	VenueStage: {{ItemJam, EraPrint, 4}, {ItemFirework, EraPrint, 4}, {ItemPopcorn, EraMotors, 20}, {ItemIceCream, EraMotors, 6}},
}

// wares are what comes through a market, six kinds a day.
var wares = []offer{
	{ItemHide, EraStone, 6}, {ItemRope, EraStone, 10}, {ItemClay, EraStone, 24}, {ItemFeather, EraStone, 10}, {ItemBone, EraStone, 8}, {ItemMushroom, EraStone, 8}, {ItemFiber, EraStone, 30},
	{ItemPlank, EraFields, 20}, {ItemPot, EraFields, 4}, {ItemCloth, EraFields, 6}, {ItemEgg, EraFields, 6}, {ItemMilk, EraFields, 4}, {ItemChicken, EraFields, 2}, {ItemCow, EraFields, 1}, {ItemWheat, EraFields, 24},
	{ItemCopperOre, EraMetal, 14}, {ItemTinOre, EraMetal, 8}, {ItemIronOre, EraMetal, 14}, {ItemCoal, EraMetal, 20}, {ItemBronzeBar, EraMetal, 4}, {ItemInk, EraMetal, 3},
	{ItemBlock, EraKingdoms, 24}, {ItemBrick, EraKingdoms, 24}, {ItemIronBar, EraKingdoms, 6}, {ItemFlour, EraKingdoms, 16}, {ItemHorse, EraKingdoms, 1}, {ItemMedicine, EraKingdoms, 2}, {ItemClothes, EraKingdoms, 1},
	{ItemGlass, EraPrint, 10}, {ItemPowder, EraPrint, 6}, {ItemSulfur, EraPrint, 5}, {ItemSaltpeter, EraPrint, 5}, {ItemSteelBar, EraPrint, 4}, {ItemFiddle, EraPrint, 1},
	{ItemCanned, EraIndustry, 6}, {ItemFertilizer, EraIndustry, 10}, {ItemRail, EraIndustry, 30}, {ItemOil, EraMotors, 8}, {ItemGasoline, EraMotors, 12}, {ItemBulb, EraMotors, 2}, {ItemAsphalt, EraMotors, 30},
	{ItemBattery, EraInfo, 4}, {ItemChip, EraInfo, 2}, {ItemPopcorn, EraInfo, 12}, {ItemSmoothie, EraMind, 5}, {ItemCore, EraMind, 1}, {ItemAirTank, EraSpace, 3}, {ItemMoonRock, EraSpace, 8},
}

// offers is what the house has today.
func (w *World) offers(v *Venue) []offer {
	era := w.eraOfVenue(v)
	list := houseGoods[v.Kind]
	if v.Kind == VenueMarket {
		list = wares
	}
	var out []offer
	for _, o := range list {
		if o.Since <= era && !(v.Kind == VenueMarket && o.Since < era-4) {
			out = append(out, o)
		}
	}
	if v.Kind == VenueMarket {
		h := fnv.New64a()
		fmt.Fprint(h, "market", v.ID, "/", w.Day())
		rand.New(rand.NewSource(int64(h.Sum64()))).Shuffle(len(out), func(i, j int) { out[i], out[j] = out[j], out[i] })
		out = out[:min(6, len(out))]
		slices.SortFunc(out, func(a, b offer) int { return int(a.Item) - int(b.Item) })
	}
	if v.Day == w.Day() {
		for i := range out {
			out[i].Count = max(0, out[i].Count-v.Gone[out[i].Item])
		}
	}
	return out
}

// tender is how a clan is paid: in coins, or in wheat before it knows them.
func (w *World) tender(s tilemap.Side, value float64) ItemCount {
	if w.clans[s].knows(KnowCoin) {
		return coins(max(1, int(math.Ceil(value-0.001))))
	}
	return ItemCount{ItemWheat, max(1, int(math.Ceil(value/Worth(ItemWheat)-0.001)))}
}

func (w *World) tag(v *Venue, item ItemID, n int) ItemCount {
	return w.tender(v.side, Worth(item)*float64(n)*float64(v.Price)/100)
}

// each is the price of one before it is rounded, in whatever is paid with.
func (w *World) each(v *Venue, item ItemID) float64 {
	n := Worth(item) * float64(v.Price) / 100
	if !w.clans[v.side].knows(KnowCoin) {
		n /= Worth(ItemWheat)
	}
	return math.Round(n*1000) / 1000
}

// fee is the price of what a building serves.
func (w *World) fee(v *Venue) ItemCount {
	return w.tender(v.side, v.spec().Fee*wealth(w.eraOfVenue(v))*float64(v.Price)/100)
}

// sellCap is how much a player can make from the markets in a day.
func sellCap(era int) int { return 15 + 15*max(1, era-EraMetal) }

// --- Dealing with them ---

// venueNear is a building a player is in, or by whose site they are.
func (w *World) venueNear(p *Player, id int) *Venue {
	v := w.venues[id]
	if v == nil {
		return nil
	}
	tx, ty := p.tile()
	if x, y := tileCenter(v.TX, v.TY-3); v.contains(tx, ty) || !v.Built && near(p.X, p.Y, x, y, 300) {
		return v
	}
	return nil
}

// served reports whether there is someone to serve a player, telling them why
// not.
func (w *World) served(p *Player, v *Venue) bool {
	if _, hour := w.clockNow(); v.openAt(hour) {
		return true
	}
	w.sendSysMsg(p, w.closed(v))
	return false
}

func (w *World) closed(v *Venue) string {
	s := v.spec()
	return fmt.Sprintf("Fechado agora. Abre das %dh às %s.", int(s.Opens), clockText(s.Shuts))
}

func clockText(h float64) string {
	if m := int(h*60) % 60; m > 0 {
		return fmt.Sprintf("%dh%d", int(h), m)
	}
	return fmt.Sprintf("%dh", int(h))
}

// pays takes a price from a player, or tells them they can't.
func (w *World) pays(p *Player, price ItemCount) bool {
	if p.Inventory[price.Item] < price.Count {
		w.sendSysMsg(p, "Isso não basta para pagar.")
		return false
	}
	p.take(price.Item, price.Count)
	return true
}

func (w *World) askTown(p *Player, a proto.Ask) {
	if p.Sleep != Awake || p.aboard() {
		return
	}
	if a.N == TownAskList || a.N == TownAskFound {
		s := tilemap.Side(a.NPC)
		if s >= tilemap.Sides {
			return
		}
		if a.N == TownAskFound {
			w.tryFound(p, s, uint8(max(0, min(a.Count, int(venueKinds)))))
		}
		w.sendTown(p, s)
		return
	}
	v := w.venues[a.NPC]
	if v == nil {
		return
	}
	switch a.N { // from anywhere in the village
	case TownAskPrice, TownAskOffer, TownAskProp, TownAskCollect:
		if x, y := w.clans[v.side].fire[0], w.clans[v.side].fire[1]; !near(p.X, p.Y, x, y, (hamletReach+10)*tilemap.TileSize) {
			w.sendSysMsg(p, "Isso se resolve na aldeia.")
			return
		}
		w.askOwner(p, v, a.N, a.Count)
		if w.venueNear(p, v.ID) != nil && a.TX == 0 {
			w.sendShop(p, v, "")
		} else {
			w.sendTown(p, v.side)
		}
		return
	}
	if v = w.venueNear(p, a.NPC); v == nil {
		return
	}
	if !v.Built {
		if a.N == TownAskHelp {
			w.tryHelpSite(p, v, ItemID(a.Item), a.Count)
		} else {
			w.sendShop(p, v, "")
		}
		return
	}
	says := ""
	switch a.N {
	case TownAskBuy:
		says = w.tryBuy(p, v, ItemID(a.Item), a.Count, a.TX == 1)
	case TownAskSell:
		says = w.trySell(p, v, ItemID(a.Item), a.Count)
	case TownAskServe:
		says = w.tryServe(p, v)
	case TownAskTeach:
		says = w.tryTeachClass(p, v)
	case TownAskRound:
		says = w.tryRound(p, v)
	case TownAskRead:
		says = w.tryRead(p, v, KnowID(a.Know))
	}
	if v.Kind == VenueSchool && says == "" && a.N == TownAskServe {
		return
	}
	w.sendShop(p, v, says)
}

// tryBuy sells something of the house, or of the owner's, to a player.
func (w *World) tryBuy(p *Player, v *Venue, item ItemID, n int, stock bool) string {
	if !w.served(p, v) || n <= 0 {
		return ""
	}
	have := 0
	if stock {
		if c := w.containers[v.key()]; c != nil && sellsIn(v.Kind, item) {
			have = c.Inventory[item]
		}
	} else {
		for _, o := range w.offers(v) {
			if o.Item == item {
				have = o.Count
			}
		}
	}
	if n = min(n, have, p.room(item)); n <= 0 {
		return "Isso acabou, ou não cabe mais na sua bolsa."
	}
	price := w.tag(v, item, n)
	if stock && v.Owner == p.Name && p.Name != "" {
		price.Count = 0 // it is theirs
	} else if !w.pays(p, price) {
		return "Volte quando tiver com que pagar."
	}
	if stock {
		c := w.containers[v.key()]
		if c.Inventory[item] -= n; c.Inventory[item] <= 0 {
			delete(c.Inventory, item)
		}
		w.recordContainer(v.key())
		w.earn(v, float64(price.Count))
	} else {
		if v.Day != w.Day() {
			v.Day, v.Gone = w.Day(), map[ItemID]int{}
		}
		if v.Gone == nil {
			v.Gone = map[ItemID]int{}
		}
		v.Gone[item] += n
		if price.Item == ItemCoin && v.Owner != p.Name {
			w.earn(v, max(0, float64(price.Count)-houseCosts*Worth(item)*float64(n)))
		}
	}
	w.give(p, item, n)
	w.did(p, didTrade, 1)
	w.sendInventory(p)
	w.saveVenue(v)
	w.savePlayer(p)
	return "Obrigado, volte sempre!"
}

// trySell is a market buying from a player.
func (w *World) trySell(p *Player, v *Venue, item ItemID, n int) string {
	if v.Kind != VenueMarket || !w.served(p, v) || n <= 0 || item == ItemCoin {
		return ""
	}
	left := w.canStillSell(p, v)
	n = min(n, p.Inventory[item])
	for n > 0 && paysFor(item, n) > left {
		n--
	}
	pays := paysFor(item, n)
	if pays <= 0 {
		if left <= 0 {
			return "Por hoje eu já comprei bastante de você. Volte amanhã."
		}
		return "Assim não dá uma moeda. Junte mais um pouco."
	}
	for paysFor(item, n-1) == pays { // nothing is given away
		n--
	}
	p.take(item, n)
	p.Life.Sold += pays
	w.give(p, ItemCoin, pays)
	w.did(p, didTrade, 1)
	w.sendInventory(p)
	w.savePlayer(p)
	return "Negócio fechado!"
}

// canStillSell is how many coins the markets still have for a player today.
func (w *World) canStillSell(p *Player, v *Venue) int {
	if p.Life.SoldDay != w.Day() {
		p.Life.SoldDay, p.Life.Sold = w.Day(), 0
	}
	return max(0, sellCap(w.eraOfVenue(v))-p.Life.Sold)
}

// What was done today, besides each kind of venue.
const (
	treatRead  = 101
	treatTeach = 102
	treatPlay  = 103
)

func (w *World) treated(p *Player, what int) bool { return p.Life.Treats[what] == w.Day() }

func (w *World) treat(p *Player, what int) {
	if p.Life.Treats == nil {
		p.Life.Treats = map[int]int{}
	}
	p.Life.Treats[what] = w.Day()
}

// tryServe is a meal, a bath, a show or a class: once a day.
func (w *World) tryServe(p *Player, v *Venue) string {
	if v.spec().Fee == 0 || !w.served(p, v) {
		return ""
	}
	if w.treated(p, int(v.Kind)) {
		return "Por hoje chega. Volte amanhã!"
	}
	var topic *Knowledge
	if v.Kind == VenueSchool {
		if p.understands(v.side) < explains {
			return "Você ainda não entende a nossa língua o bastante para a aula."
		}
		if topic = w.topicFor(p, v); topic == nil {
			return "Hoje não tenho nada novo para você. Aprenda mais por aí, ou traga saberes novos ao clã."
		}
	}
	price := w.fee(v)
	if v.Owner == p.Name && p.Name != "" {
		price.Count = 0
	} else if !w.pays(p, price) {
		return "Volte quando tiver com que pagar."
	}
	w.treat(p, int(v.Kind))
	if price.Item == ItemCoin && price.Count > 0 {
		w.earn(v, float64(price.Count)*(1-houseCosts*100/float64(v.Price)))
	}
	says := ""
	switch v.Kind {
	case VenueTavern:
		p.HP = min(p.MaxHP(), p.HP+p.MaxHP()*6/10)
		p.Life.Full = w.Day()
		says = "Coma devagar! Depois desta, a fome só volta amanhã."
		if more := w.hearsay(p, v); more != "" {
			says += " " + more
		}
	case VenueBath:
		p.HP = p.MaxHP()
		p.Life.Cozy = w.Day()
		says = "Água quente cura quase tudo. Hoje o frio não pega mais você."
	case VenueStage:
		p.Life.Muse = w.Day() + 1
		says = "Gostou? Quem sai daqui sai com ideias: até amanhã à noite, tudo o que você praticar vale em dobro."
	case VenueSchool:
		for _, t := range topic.Practice {
			if lack := t.N - p.Life.Did[t.Key]; lack > 0 {
				if p.Life.Did == nil {
					p.Life.Did = map[string]int{}
				}
				p.Life.Did[t.Key] += min(lack, (t.N+1)/2)
			}
		}
		p.knowDirty = true
		says = "A aula de hoje foi sobre " + topic.Name + ". Você já andou meio caminho!"
		if p.practiced(topic) {
			says = "A aula de hoje foi sobre " + topic.Name + ", e você entendeu tudo!"
		}
		w.ideas(p)
	}
	w.sendInventory(p)
	w.savePlayer(p)
	return says
}

// topicFor is what a school would teach someone today: something simple that
// the clan knows and they are ready for. The rest takes a book.
func (w *World) topicFor(p *Player, v *Venue) *Knowledge {
	var list []*Knowledge
	for _, id := range w.clans[v.side].Known {
		if k := knowByID[id]; !k.Book && taughtBy[id] == 0 && len(k.Practice) > 0 && p.canLearn(id) {
			list = append(list, k)
		}
	}
	if len(list) == 0 {
		return nil
	}
	return list[w.Day()%len(list)]
}

// readable lists the books of the clan that a player could read at school.
func (w *World) readable(p *Player, v *Venue) []KnowID {
	if v.Kind != VenueSchool || !p.knows(KnowReading) {
		return nil
	}
	var out []KnowID
	for id, n := range w.clans[v.side].Shelf {
		if n > 0 && p.canLearn(id) {
			out = append(out, id)
		}
	}
	slices.Sort(out)
	return out
}

// tryRead studies one of the clan's books without taking it, one a day.
func (w *World) tryRead(p *Player, v *Venue, id KnowID) string {
	switch {
	case !slices.Contains(w.readable(p, v), id) || !w.served(p, v):
		return ""
	case w.treated(p, treatRead):
		return "Um livro por dia. Deixe a cabeça descansar."
	case !w.pays(p, w.fee(v)):
		return "Volte quando tiver com que pagar."
	}
	w.treat(p, treatRead)
	w.sendInventory(p)
	w.tryStudy(p, knowByID[id])
	return "Silêncio, por favor. E vire as páginas com cuidado."
}

// teachPay is what a school pays for a class.
func (w *World) teachPay(v *Venue) ItemCount {
	return w.tender(v.side, 3+2.5*float64(w.eraOfVenue(v)-EraFields))
}

// tryTeachClass: a player tells the children something they know.
func (w *World) tryTeachClass(p *Player, v *Venue) string {
	switch {
	case v.Kind != VenueSchool || !w.served(p, v):
		return ""
	case w.treated(p, treatTeach):
		return "As crianças ainda estão pensando na sua última aula. Volte amanhã."
	case !p.knows(KnowReading) || p.era() < EraMetal:
		return "Para dar aula aqui é preciso saber ler e ter vivido até a " + eraNames[EraMetal] + "."
	case p.understands(v.side) < explains:
		return "As crianças não iam entender a sua língua."
	}
	w.treat(p, treatTeach)
	w.drain(p, EnergyTeach)
	pay := w.teachPay(v)
	w.give(p, pay.Item, pay.Count)
	w.sendInventory(p)
	about := knowByID[p.Life.Known[mobRNG.Intn(len(p.Life.Known))]]
	w.tell(v.side, fmt.Sprintf("%s deu aula hoje, sobre %s.", who(p), about.Name))
	for _, n := range w.npcs {
		if n.Role == RoleKid && n.aim.Venue == v.ID && !n.walking {
			w.utter(n, [...]string{"Eu! Eu sei!", "Conta mais!", "Por quê?", "Quando eu crescer quero saber tudo isso!"}[mobRNG.Intn(4)])
		}
	}
	w.savePlayer(p)
	return "Que aula! As crianças não piscaram. Isto é por hoje."
}

// roundPrice is what it costs to buy everybody a drink.
func (w *World) roundPrice(v *Venue) ItemCount {
	n := 0
	for _, o := range w.npcs {
		if o.aim.Venue == v.ID && o.shop != v && !o.walking {
			n++
		}
	}
	for _, q := range w.players {
		if tx, ty := q.tile(); v.contains(tx, ty) {
			n++
		}
	}
	return w.tender(v.side, float64(max(2, n))*1.5*wealth(w.eraOfVenue(v)))
}

func (w *World) tryRound(p *Player, v *Venue) string {
	if v.Kind != VenueTavern || !w.served(p, v) {
		return ""
	}
	if price := w.roundPrice(v); !w.pays(p, price) {
		return "Uma rodada para todos custa mais do que isso."
	} else if price.Item == ItemCoin && v.Owner != p.Name {
		w.earn(v, float64(price.Count)*(1-houseCosts))
	}
	for _, q := range w.players {
		if tx, ty := q.tile(); v.contains(tx, ty) {
			q.HP = min(q.MaxHP(), q.HP+30)
			if q != p {
				w.sendSysMsg(q, who(p)+" pagou uma rodada para todos!")
			}
		}
	}
	for _, n := range w.npcs {
		if n.aim.Venue == v.ID && n.shop != v && !n.walking {
			w.utter(n, [...]string{"Saúde!", "Viva " + who(p) + "!", "Essa pessoa sabe viver!", "Mais uma história!", "Um brinde!"}[mobRNG.Intn(5)])
		}
	}
	w.tell(v.side, who(p)+" pagou uma rodada para todo mundo.")
	w.sendInventory(p)
	w.savePlayer(p)
	if more := w.hearsay(p, v); more != "" {
		return "Uma rodada para todos! " + more
	}
	return "Uma rodada para todos! Viva " + who(p) + "!"
}

// hearsay is something worth hearing: a place, or how the weather will be.
func (w *World) hearsay(p *Player, v *Venue) string {
	if p.understands(v.side) < explains {
		return ""
	}
	tx, ty := p.tile()
	if says := w.hear(p, v.side, tx, ty, PlaceMountain, PlaceForest, PlaceLair); says != "" {
		return says
	}
	next := w.foresee(1)[0].Kind
	return [weatherKinds]string{Sunny: "Dizem que o tempo vai abrir.", Cloudy: "Dizem que vem nuvem por aí.", Rain: "Os joelhos dos velhos dizem que vem chuva.",
		Storm: "Vem tempestade depois deste tempo. Ninguém devia dormir no mato.", Snowfall: "Está cheirando a neve.", Fog: "Amanhã não se enxerga um palmo, é o que dizem."}[next]
}

// tickTips: whoever plays in a tavern full of people gets something for it.
func (w *World) tickTips(p *Player) {
	tx, ty := p.tile()
	v := w.venueAt(tx, ty)
	if v == nil || v.Kind != VenueTavern || p.Name == "" || w.treated(p, treatPlay) {
		return
	}
	n := 0
	for _, o := range w.npcs {
		if o.aim.Venue == v.ID && o.shop != v && !o.walking {
			if n++; n < 4 {
				w.utter(o, [...]string{"Bravo!", "Toca mais uma!", "Que beleza!"}[n-1])
			}
		}
	}
	if n < 2 {
		return
	}
	w.treat(p, treatPlay)
	pay := w.tender(v.side, 2+2*float64(min(n, 8))*wealth(w.eraOfVenue(v)))
	w.give(p, pay.Item, pay.Count)
	w.sendInventory(p)
	w.sendSysMsg(p, "Passaram o chapéu: o povo da taverna gostou da sua música.")
}

// --- Owning ---

// landlord is who owns a building, by name.
func (w *World) landlord(v *Venue) string {
	switch {
	case v.Owner != "":
		return v.Owner
	case v.Folk != 0:
		return roleSpecs[Role(v.Folk-1)].Names[v.side]
	}
	return "o clã do " + sideNames[v.side]
}

func (v *Venue) profit() float64 {
	if len(v.Week) == 0 {
		return 0
	}
	sum := 0
	for _, n := range v.Week {
		sum += n
	}
	return float64(sum) / float64(len(v.Week))
}

// value is a fair price for a building.
func (w *World) value(v *Venue) int {
	return int(float64(v.spec().Worth)*wealth(w.eraOfVenue(v)) + 6*max(0, v.profit()))
}

// asking is what it sells for now, or 0.
func (w *World) asking(v *Venue) int {
	switch {
	case !v.Built || !w.clans[v.side].knows(KnowCoin):
		return 0
	case v.Owner != "":
		return v.Ask
	case v.Folk != 0:
		return w.value(v) * (110 + w.greed(v)/4) / 100
	case v.Kind == VenueSchool:
		return 0 // the clan's own school is everyone's
	}
	return w.value(v)
}

// greed is how dear a villager would like things to be, in percent.
func (w *World) greed(v *Venue) int {
	n := &NPC{ID: v.Folk + 50*int(v.side)}
	return 95 + int(n.luck("greed", 0)*85)
}

func (w *World) owned(name string) int {
	n := 0
	for _, v := range w.venues {
		if v.Owner == name && name != "" {
			n++
		}
	}
	return n
}

func (w *World) askOwner(p *Player, v *Venue, what, n int) {
	if p.Name == "" {
		w.sendSysMsg(p, "Entre com uma conta para ter um negócio.")
		return
	}
	if what == TownAskProp {
		w.tryBuyVenue(p, v, n)
		return
	}
	if v.Owner != p.Name {
		return
	}
	switch what {
	case TownAskPrice:
		v.Price = min(maxPrice, max(minPrice, n/5*5))
	case TownAskOffer:
		v.Ask = min(mostAsk, max(0, n))
	case TownAskCollect:
		if v.Till == 0 {
			return
		}
		w.give(p, ItemCoin, v.Till)
		v.Till = 0
		w.sendInventory(p)
		w.savePlayer(p)
	}
	w.saveVenue(v)
}

func (w *World) mayOwnMore(p *Player) bool {
	if w.owned(p.Name) >= mostOwned {
		w.sendSysMsg(p, fmt.Sprintf("Você já tem %d negócios. É o bastante para uma pessoa só: venda um antes.", mostOwned))
		return false
	}
	return true
}

func (w *World) tryBuyVenue(p *Player, v *Venue, shown int) {
	price := w.asking(v)
	switch {
	case price == 0 || v.Owner == p.Name:
		return
	case price > shown:
		w.sendSysMsg(p, "O preço mudou. Olhe de novo.")
		return
	case !w.mayOwnMore(p) || !w.pays(p, coins(price)):
		return
	}
	was := w.landlord(v)
	w.passOn(v, price)
	v.Owner = p.Name
	w.saveVenue(v)
	w.sendInventory(p)
	w.savePlayer(p)
	w.broadcastBuild(w.venueBuild(v))
	era := w.eraOfVenue(v)
	w.broadcastSys(fmt.Sprintf("%s comprou %s do %s de %s.", p.Name, v.name(era), sideNames[v.side], was))
	w.tell(v.side, fmt.Sprintf("%s agora tem um negócio: comprou %s.", p.Name, v.name(era)))
	w.sendSysMsg(p, "Agora é seu! Ponha mercadoria no estoque, escolha os preços e passe para recolher o lucro.")
}

// passOn takes a building from whoever has it, paying them.
func (w *World) passOn(v *Venue, price int) {
	if v.Owner != "" {
		if v.Owes == nil {
			v.Owes = map[string]int{}
		}
		v.Owes[v.Owner] += price + v.Till // the goods go with the shop
	}
	was := w.byName(v.Owner)
	v.Owner, v.Folk, v.Ask, v.Till, v.Part, v.Slow = "", 0, 0, 0, 0, 0
	if was != nil {
		w.settleDues(was)
	}
}

// foundPrice is what it costs to open a new building.
func (w *World) foundPrice(s tilemap.Side, kind uint8) int {
	return int(float64(venueSpecs[kind].Worth) * wealth(w.clans[s].era) * 1.1)
}

func (w *World) tryFound(p *Player, s tilemap.Side, kind uint8) {
	c := &w.clans[s]
	switch {
	case p.Name == "":
		w.sendSysMsg(p, "Entre com uma conta para ter um negócio.")
	case !near(p.X, p.Y, c.fire[0], c.fire[1], (hamletReach+10)*tilemap.TileSize):
		w.sendSysMsg(p, "Isso se resolve na aldeia.")
	case !c.knows(KnowCoin) || !w.canHave(s, kind):
		w.sendSysMsg(p, "Aqui não há lugar para mais um desses.")
	case w.site(s) != nil:
		w.sendSysMsg(p, "Todo mundo está ocupado com a obra. Espere ela ficar pronta, ou ajude a terminar.")
	case !w.mayOwnMore(p) || p.Inventory[ItemCoin] < w.foundPrice(s, kind):
		w.sendSysMsg(p, fmt.Sprintf("Abrir um negócio desses custa %d moedas.", w.foundPrice(s, kind)))
	default:
		v := w.breakGround(s, kind)
		if v == nil {
			w.sendSysMsg(p, "Não sobrou nenhum terreno bom perto da aldeia.")
			return
		}
		p.take(ItemCoin, w.foundPrice(s, kind))
		v.Owner = p.Name
		w.saveVenue(v)
		w.broadcastBuild(w.venueBuild(v))
		w.sendInventory(p)
		w.savePlayer(p)
		w.broadcastSys(fmt.Sprintf("%s vai abrir %s na aldeia do %s.", p.Name, unique(v.name(c.era)), sideNames[s]))
		w.sendSysMsg(p, "A obra começou. O povo da aldeia constrói em alguns dias; com material seu fica pronta antes.")
	}
}

// --- Day by day ---

// tradeDay closes the accounts of every building, at dawn, and lets the
// villagers buy, sell, change prices and compete.
func (w *World) tradeDay() {
	for s := range w.clans {
		s := tilemap.Side(s)
		c := &w.clans[s]
		for _, v := range w.venuesOf(s, 0) {
			if !v.Built {
				continue
			}
			v.Week = append(v.Week, int(math.Round(v.Today)))
			if len(v.Week) > profitDays {
				v.Week = v.Week[len(v.Week)-profitDays:]
			}
			if v.came == 0 {
				v.Slow++
			} else {
				v.Slow = 0
			}
			v.Today, v.came, v.last = 0, 0, nil
			w.saveVenue(v)
		}
		w.nextWork(s)
		if !c.knows(KnowCoin) {
			continue
		}
		for _, v := range w.venuesOf(s, 0) {
			if v.Built {
				w.dealOf(v)
			}
		}
		if w.site(s) == nil {
			w.rival(s)
		}
	}
}

// dealOf is what a villager decides about a building today.
func (w *World) dealOf(v *Venue) {
	era := w.eraOfVenue(v)
	cheapest := 0 // of the others
	for _, o := range w.venuesOf(v.side, v.Kind) {
		if o != v && o.Built && (cheapest == 0 || o.Price < cheapest) {
			cheapest = o.Price
		}
	}
	switch {
	case v.Folk != 0:
		if v.Slow >= 5 && cheapest > 0 { // nobody comes, and nobody misses it
			w.broadcastSys(fmt.Sprintf("%s fechou as portas de %s do %s. Ninguém mais ia lá.", w.landlord(v), v.name(era), sideNames[v.side]))
			w.razeVenue(v)
			return
		}
		want := w.greed(v)
		if cheapest > 0 {
			want = min(want, cheapest-5)
		}
		if v.Slow > 0 {
			want = min(want, v.Price-15)
		}
		switch {
		case v.Price < want:
			v.Price += 5
		case v.Price > want:
			v.Price = max(want/5*5, v.Price-15)
		}
		v.Price = min(maxPrice, max(minPrice+5, v.Price))
	case v.Owner == "":
		if v.Kind != VenueSchool && mobRNG.Float64() < 0.08 {
			w.folkBuys(v)
		}
	case v.Ask > 0:
		// Someone may want it, if the price is fair.
		if over := float64(v.Ask) / float64(max(1, w.value(v))); over <= 1.3 && mobRNG.Float64() < 0.35*min(1, (1.3-over)/0.3) {
			w.folkBuys(v)
		}
	}
	if w.venues[v.ID] == v {
		w.saveVenue(v)
	}
}

// folkBuys gives a building to one of the villagers.
func (w *World) folkBuys(v *Venue) {
	r := w.investor(v.side)
	if r < 0 {
		return
	}
	was := w.landlord(v)
	if v.Owner != "" {
		w.passOn(v, v.Ask)
	}
	v.Folk = r + 1
	era := w.eraOfVenue(v)
	w.broadcastBuild(w.venueBuild(v))
	w.broadcastSys(fmt.Sprintf("%s comprou %s do %s de %s.", w.landlord(v), v.name(era), sideNames[v.side], was))
	w.tell(v.side, fmt.Sprintf("%s comprou %s. Vamos ver os preços…", w.landlord(v), v.name(era)))
}

// investor is a villager with money to spare, or -1.
func (w *World) investor(s tilemap.Side) int {
	var list []int
	for _, n := range w.npcs {
		if n.Side != s || !n.Here || n.Role >= RoleBaker || n.Role == RoleElder || n.folk() != 0 {
			continue
		}
		busy := false
		for _, v := range w.venuesOf(s, 0) {
			busy = busy || v.Folk == int(n.Role)+1
		}
		if !busy {
			list = append(list, int(n.Role))
		}
	}
	if len(list) == 0 {
		return -1
	}
	return list[mobRNG.Intn(len(list))]
}

// rivalOdds is how likely it is, each day, that someone competes with a kind
// of building whose cheapest asks so many percent.
func rivalOdds(price int) float64 {
	return min(0.6, max(0, float64(price-dearPrice)/140))
}

// rival opens another building where people pay too much.
func (w *World) rival(s tilemap.Side) {
	for k := uint8(1); k < venueKinds; k++ {
		cheapest, whose := 0, (*Venue)(nil)
		for _, v := range w.venuesOf(s, k) {
			if cheapest == 0 || v.Price < cheapest {
				cheapest, whose = v.Price, v
			}
		}
		if cheapest <= dearPrice || !w.canHave(s, k) || mobRNG.Float64() >= rivalOdds(cheapest) {
			continue
		}
		r := w.investor(s)
		if r < 0 {
			continue
		}
		v := w.breakGround(s, k)
		if v == nil {
			return
		}
		v.Folk = r + 1
		v.Price = min(100, max(minPrice+5, cheapest*7/10/5*5))
		w.saveVenue(v)
		era := w.clans[s].era
		w.broadcastSys(fmt.Sprintf("%s acha que %s de %s cobra caro demais, e vai abrir %s mais em conta no %s.", w.landlord(v), whose.name(era), w.landlord(whose), another(v.name(era)), sideNames[s]))
		w.tell(s, fmt.Sprintf("%s vai abrir %s mais em conta. Já não era sem tempo!", w.landlord(v), another(v.name(era))))
		return
	}
}

// --- The windows ---

func (w *World) sendShop(p *Player, v *Venue, says string) {
	era := w.eraOfVenue(v)
	_, hour := w.clockNow()
	s := v.spec()
	mine := v.Owner == p.Name && p.Name != ""
	msg := proto.Shop{T: proto.TypeShop, ID: v.ID, Kind: v.Kind, Side: uint8(v.side), Era: era, TX: v.TX, TY: v.TY, Name: v.sign(era), What: v.name(era), Built: v.Built,
		Open: v.openAt(hour), Hours: fmt.Sprintf("das %dh às %s", int(s.Opens), clockText(s.Shuts)), Owner: w.landlord(v), Mine: mine, Price: v.Price, Helped: v.Helped}
	if !v.Built {
		for _, c := range s.Cost {
			msg.Needs = append(msg.Needs, proto.Need{Item: uint16(c.Item), Count: c.Count, Got: min(v.Got[c.Item], c.Count)})
		}
		w.send(p, msg)
		return
	}
	if v.folk != nil {
		msg.NPC = v.folk.ID
		lines := roleSpecs[v.folk.Role].Says[v.side]
		if says == "" && msg.Open {
			says = lines[(w.Day()+v.ID)%len(lines)]
		}
		if says == "" {
			says = w.closed(v)
		}
		msg.Says = inTongue(says, v.side, p.understands(v.side))
		w.chatted(p, v.folk)
	}
	for _, item := range w.stockOf(v) {
		msg.Goods = append(msg.Goods, proto.Good{Item: uint16(item), Left: w.containers[v.key()].Inventory[item], Price: wireItem(w.tag(v, item, 1)), Each: w.each(v, item), Stock: true})
	}
	for _, o := range w.offers(v) {
		msg.Goods = append(msg.Goods, proto.Good{Item: uint16(o.Item), Left: o.Count, Price: wireItem(w.tag(v, o.Item, 1)), Each: w.each(v, o.Item)})
	}
	if v.Kind == VenueMarket {
		msg.Left, msg.Cap = w.canStillSell(p, v), sellCap(era)
		msg.Resale = resale
	}
	if s.Fee > 0 {
		msg.Serve = &proto.Service{Price: wireItem(w.fee(v)), Done: w.treated(p, int(v.Kind))}
		switch v.Kind {
		case VenueSchool:
			if k := w.topicFor(p, v); k != nil {
				msg.Serve.Know = uint8(k.ID)
			}
			for _, id := range w.readable(p, v) {
				msg.Books = append(msg.Books, int(id))
			}
			msg.Read = w.treated(p, treatRead)
			if p.knows(KnowReading) && p.era() >= EraMetal {
				msg.Teach = &proto.Service{Price: wireItem(w.teachPay(v)), Done: w.treated(p, treatTeach)}
			}
		case VenueTavern:
			msg.Round = &proto.Service{Price: wireItem(w.roundPrice(v))}
		}
	}
	msg.Asks = w.asking(v)
	if mine {
		msg.Till, msg.Value, msg.Ask, msg.Week, msg.Today = v.Till, w.value(v), v.Ask, v.Week, int(v.Today)
	}
	w.send(p, msg)
	if mine {
		w.sendChestState(p, v.TX, v.TY)
	}
}

// sendTown opens the page of a village: its buildings and its people.
func (w *World) sendTown(p *Player, s tilemap.Side) {
	c := &w.clans[s]
	msg := proto.Town{T: proto.TypeTown, Side: uint8(s), Coin: c.knows(KnowCoin), Owned: w.owned(p.Name), Most: mostOwned}
	for _, v := range w.venuesOf(s, 0) {
		t := proto.TownShop{ID: v.ID, Kind: v.Kind, Name: v.sign(c.era), Owner: w.landlord(v), Mine: v.Owner == p.Name && p.Name != "", Price: v.Price, Asks: w.asking(v), Done: 100,
			Hours: fmt.Sprintf("%dh–%s", int(v.spec().Opens), clockText(v.spec().Shuts)), TX: v.TX, TY: v.TY}
		if !v.Built {
			t.Done = int(v.done() * 100)
		}
		if t.Mine {
			t.Till, t.Value, t.Ask, t.Week, t.Today = v.Till, w.value(v), v.Ask, v.Week, int(v.Today)
		}
		msg.Shops = append(msg.Shops, t)
	}
	if msg.Coin && w.site(s) == nil {
		for k := uint8(1); k < venueKinds; k++ {
			if w.canHave(s, k) {
				msg.Found = append(msg.Found, proto.TownPlan{Kind: k, Name: (&Venue{Kind: k, side: s}).name(c.era), Price: w.foundPrice(s, k)})
			}
		}
	}
	for _, n := range w.npcs {
		if n.Here && n.Side == s && n.folk() == 0 {
			msg.People = append(msg.People, proto.TownPerson{NPC: n.ID, Name: n.name(), Role: roleSpecs[n.Role].Name, Does: n.doing()})
		}
	}
	w.send(p, msg)
}
