package game

import (
	"fmt"
	"math"
	"slices"
	"strings"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// The buildings of a village. A clan that learns the right thing decides to
// build: a bakery, a school, a market, a tavern, a bath house and a stage. It
// goes up a little every day, and faster if someone brings what it takes. Then
// somebody comes to keep it. What goes on in them is in trade.go.

// Kinds of venues. Stable on the wire and in the save.
const (
	VenueBakery uint8 = 1
	VenueSchool uint8 = 2
	VenueMarket uint8 = 3
	VenueTavern uint8 = 4
	VenueBath   uint8 = 5
	VenueStage  uint8 = 6
	venueKinds  uint8 = 7
)

const (
	venueW, venueH = 9, 7
	mostRivals     = 3  // venues of each kind on a side
	mostVenues     = 12 // of all kinds
	siteDays       = 4  // to build without help
)

type venueSpec struct {
	Names  [tilemap.Sides]string // with the article
	Later  string                // from the era of motors on, if it changes
	Know   KnowID                // what the clan has to know
	Keeper Role
	Opens  float64
	Shuts  float64
	Worth  int     // of the building, in coins
	Fee    float64 // for what is served, in coins of the era of kingdoms
	Spends float64 // a villager, each time
	Cost   []ItemCount
	Plan   [venueH]string
	Does   uint8 // those who take a seat

	keeper [2]int
	seats  []seat
}

type seat struct {
	at    [2]int
	face  int8
	do    uint8
	stand bool
}

// In a plan, # is wall, d the door, k the keeper, letters are furniture, and
// ^ v < > a seat that faces that way. ! is where customers stand, ~ is water.
var venueSpecs = [venueKinds]venueSpec{
	{},
	{Names: [2]string{"a padaria", "a padaria"}, Know: KnowBaking, Keeper: RoleBaker, Opens: 6, Shuts: 17, Worth: 90, Spends: 2.5, Does: DoEat,
		Cost: []ItemCount{{ItemPlank, 24}, {ItemClay, 24}, {ItemStone, 20}},
		Plan: [venueH]string{"#########", "#ooossss#", "#...k...#", "#ccccc..#", "#!.!.!..#", "#....>t<#", "####d####"}},
	{Names: [2]string{"a escola", "a escola"}, Know: KnowWriting, Keeper: RoleTeacher, Opens: 8, Shuts: 15, Worth: 120, Fee: 3, Spends: 1.5, Does: DoRead,
		Cost: []ItemCount{{ItemPlank, 36}, {ItemStone, 30}, {ItemSheet, 8}},
		Plan: [venueH]string{"#########", "#llbbbll#", "#...k...#", "#.t.t.t.#", "#.^.^.^.#", "#!.....!#", "####d####"}},
	{Names: [2]string{"o mercado", "o mercado"}, Know: KnowCoin, Keeper: RoleMerchant, Opens: 8, Shuts: 18, Worth: 160, Spends: 4,
		Cost: []ItemCount{{ItemPlank, 40}, {ItemBrick, 24}, {ItemCloth, 8}},
		Plan: [venueH]string{"#########", "#sssssss#", "#...k...#", "#.ccccc.#", "#!.!.!.!#", "#oo...oo#", "####d####"}},
	{Names: [2]string{"a taverna", "a izakaya"}, Later: "o bar", Know: KnowPreserves, Keeper: RoleHost, Opens: 11, Shuts: 23, Worth: 140, Fee: 5, Spends: 4.5, Does: DoEat,
		Cost: []ItemCount{{ItemPlank, 40}, {ItemBlock, 20}, {ItemPot, 6}},
		Plan: [venueH]string{"#########", "#bbbbbhh#", "#..k....#", "#ccc.>t<#", "#!......#", "#>t<.>t<#", "####d####"}},
	{Names: [2]string{"a casa de banhos", "a casa de banhos"}, Know: KnowMasonry, Keeper: RoleBather, Opens: 10, Shuts: 21, Worth: 170, Fee: 4, Spends: 4, Does: DoBathe,
		Cost: []ItemCount{{ItemBlock, 50}, {ItemPlank, 24}, {ItemCopperBar, 4}},
		Plan: [venueH]string{"#########", "#ccooooo#", "#.k.~v~v#", "#...~~~~#", "#...~^~^#", "#!......#", "####d####"}},
	{Names: [2]string{"o teatro", "o teatro"}, Later: "o cinema", Know: KnowMusic, Keeper: RoleArtist, Opens: 18, Shuts: 22.5, Worth: 220, Fee: 5, Spends: 5, Does: DoSit,
		Cost: []ItemCount{{ItemPlank, 50}, {ItemCloth, 16}, {ItemGlass, 8}},
		Plan: [venueH]string{"#########", "#ppppppp#", "#...k...#", "#ffffff.#", "#.^.^.^.#", "#^.^.^.^#", "####d####"}},
}

func init() {
	for k := range venueSpecs {
		s := &venueSpecs[k]
		for y, row := range s.Plan {
			for x, c := range row {
				at := [2]int{x, y}
				switch c {
				case 'k':
					s.keeper = at
				case '!':
					s.seats = append(s.seats, seat{at, 1, DoNothing, true})
				case 'v', '^', '<', '>':
					s.seats = append(s.seats, seat{at, int8(strings.IndexRune("v^<>", c)), s.Does, false})
				}
			}
		}
	}
}

// VenuePlan is the inside of a kind of building, row by row. Read-only.
func VenuePlan(kind uint8) [venueH]string { return venueSpecs[kind].Plan }

// Venue is a building of a village, or the site of one. Saved as JSON.
type Venue struct {
	ID     int
	Kind   uint8
	TX, TY int // the door, in the middle of the bottom row
	Built  bool

	Got    map[ItemID]int `json:",omitempty"` // of what it takes, while it goes up
	Helped []string       `json:",omitempty"` // who brought some of it
	Thanks []string       `json:",omitempty"` // those who are still to be thanked

	Owner string `json:",omitempty"` // a player
	Folk  int    `json:",omitempty"` // or one more than the role of a villager; or else the clan
	Price int    // in percent of what things are worth
	Ask   int    `json:",omitempty"` // what a player wants for it
	Till  int    `json:",omitempty"` // coins for the owner to collect
	Part  float64
	Week  []int          `json:",omitempty"` // profits, the last days
	Today float64        `json:",omitempty"`
	Slow  int            `json:",omitempty"` // days in a row with nobody
	Day   int            `json:",omitempty"` // of Gone
	Gone  map[ItemID]int `json:",omitempty"` // sold today
	Owes  map[string]int `json:",omitempty"` // to whom sold it while away

	side   tilemap.Side
	zone   *Zone
	folk   *NPC // who keeps it
	came   int  // people today
	places map[int]int
	last   map[int]uint64
}

func (v *Venue) spec() *venueSpec { return &venueSpecs[v.Kind] }

func (v *Venue) corner() (int, int) { return v.TX - venueW/2, v.TY - venueH + 1 }

func (v *Venue) contains(tx, ty int) bool {
	x, y := v.corner()
	return tx >= x && ty >= y && tx < x+venueW && ty <= v.TY
}

func (v *Venue) key() ContainerKey { return ContainerKey{v.TX, v.TY} }

// spot is the middle of one of its tiles.
func (v *Venue) spot(at [2]int) (float64, float64) {
	x, y := v.corner()
	return tileCenter(x+at[0], y+at[1])
}

func (v *Venue) openAt(hour float64) bool {
	return v.Built && hour >= v.spec().Opens && hour < v.spec().Shuts
}

// name is what it is called, with the article.
func (v *Venue) name(era int) string {
	if s := v.spec(); s.Later != "" && era >= EraMotors {
		return s.Later
	}
	return v.spec().Names[v.side]
}

// at is where someone in it is.
func (v *Venue) at(era int) string { return "n" + v.name(era) }

// sign is what is written over the door.
func (v *Venue) sign(era int) string {
	what := []rune(v.name(era)[2:])
	out := strings.ToUpper(string(what[:1])) + string(what[1:])
	if v.folk != nil {
		out += " " + v.folk.name()
	}
	return out
}

func (w *World) eraOfVenue(v *Venue) int { return w.clans[v.side].era }

// seatFor gives someone one of the places. When there are none left they stand
// by the door.
func (v *Venue) seatFor(id int) (seat, bool) {
	s := v.spec()
	if i, ok := v.places[id]; ok {
		return s.seats[i], !s.seats[i].stand
	}
	taken := map[int]bool{}
	for _, i := range v.places {
		taken[i] = true
	}
	for k := range s.seats {
		if i := (id*3 + k) % len(s.seats); !taken[i] {
			if v.places == nil {
				v.places = map[int]int{}
			}
			v.places[id] = i
			return s.seats[i], !s.seats[i].stand
		}
	}
	return seat{at: [2]int{4, 5}, face: 1, stand: true}, false
}

func (v *Venue) leave(id int) { delete(v.places, id) }

func (w *World) venueAt(tx, ty int) *Venue {
	for _, v := range w.venues {
		if v.contains(tx, ty) {
			return v
		}
	}
	return nil
}

// venuesOf lists those of a side, of a kind or of all, the oldest first.
func (w *World) venuesOf(s tilemap.Side, kind uint8) []*Venue {
	var out []*Venue
	for _, v := range w.venues {
		if v.side == s && (kind == 0 || v.Kind == kind) {
			out = append(out, v)
		}
	}
	slices.SortFunc(out, func(a, b *Venue) int { return a.ID - b.ID })
	return out
}

func (w *World) saveVenue(v *Venue) { w.save("venue", spotKey(v.ID, 0), v) }

func (w *World) venueBuild(v *Venue) proto.Build {
	x, y := v.corner()
	z := v.zone
	b := proto.Build{T: proto.TypeBuild, ID: v.ID, Kind: proto.BuildTown, Level: int(v.Kind), TX: x, TY: y, W: venueW, H: venueH,
		Era: w.eraOfVenue(v), Done: 100, Name: v.sign(w.eraOfVenue(v)), Owner: v.Owner,
		Zone: &proto.Zone{Type: uint8(z.Type), MinTX: z.MinTX, MinTY: z.MinTY, MaxTX: z.MaxTX, MaxTY: z.MaxTY}}
	if !v.Built {
		b.Done = min(99, int(v.done()*100))
	}
	return b
}

// --- Who lives there ---

var keeperNames = map[Role][tilemap.Sides][3]string{
	RoleBaker:    {{"Berta", "Knut", "Signe"}, {"Momo", "Kazu", "Sakura"}},
	RoleTeacher:  {{"Halvar", "Thora", "Ulf"}, {"Haruki", "Shizue", "Ryota"}},
	RoleMerchant: {{"Torsten", "Helga", "Erik"}, {"Daigo", "Naomi", "Ichiro"}},
	RoleHost:     {{"Gudrun", "Rolf", "Yrsa"}, {"Nana", "Masato", "Reiko"}},
	RoleBather:   {{"Ebba", "Sten", "Maren"}, {"Umi", "Tatsuo", "Izumi"}},
	RoleArtist:   {{"Leif", "Disa", "Viggo"}, {"Ren", "Kotone", "Makoto"}},
	RoleKid:      {{"Pim", "Tove", ""}, {"Kota", "Mei", ""}},
}

// setupTown adds the children of the clans and whoever may come to keep the
// buildings. Call after everyone else has a place in World.npcs.
func (w *World) setupTown() {
	for s := range w.clans {
		c := &w.clans[s]
		for i, parent := range [...]Role{RoleHunter, RoleFarmer} {
			lot := roleSpecs[parent].Lot
			w.addNPC(c.side, RoleKid, [2]int{c.cx + lot[0], c.cy + lot[1]}, c.fire)
			w.npcs[len(w.npcs)-1].Nth = i
		}
		for r := RoleBaker; r <= RoleArtist; r++ {
			for i := range mostRivals {
				w.addNPC(c.side, r, [2]int{c.cx - lotFrontX, c.cy}, c.fire)
				w.npcs[len(w.npcs)-1].Nth = i
			}
		}
	}
	places := map[[2]float64]*hamlet{}
	for _, n := range w.npcs {
		if places[n.Fire] == nil {
			g := &hamlet{cx: int(n.Fire[0]) / tilemap.TileSize, cy: int(n.Fire[1]) / tilemap.TileSize, half: hamletReach}
			if n.folk() != 0 {
				g.half = villageHalf + 8
			}
			places[n.Fire] = g
		}
		n.around = places[n.Fire]
		if n.folk() == 0 {
			w.clans[n.Side].land = n.around
		}
	}
}

// moveIn brings the keeper of a building that is ready.
func (w *World) moveIn(v *Venue) {
	if v.folk != nil {
		return
	}
	for _, n := range w.npcs {
		if n.Side == v.side && n.Role == v.spec().Keeper && n.shop == nil {
			n.shop, v.folk = v, n
			n.Home = [2]int{v.TX - lotFrontX, v.TY + 1 - lotFrontY}
			n.X, n.Y = n.front()
			n.Here, n.aim, n.way = true, aim{}, nil
			return
		}
	}
}

// --- Finding room ---

// lot is the land a building takes: itself, a way around and one to the door.
func (v *Venue) lot() *Zone {
	x, y := v.corner()
	return &Zone{Type: ZoneSafe, MinTX: x - 1, MinTY: y - 1, MaxTX: x + venueW, MaxTY: v.TY + 2}
}

// buildable reports whether a tile is as nature left it, or almost.
func (w *World) buildable(tx, ty int) bool {
	t := w.tmap.GetTile(tx, ty)
	return !w.tmap.GroundAt(tx, ty).IsWater() && !t.IsWater() && !placed(t) && !t.IsCrop() && t != tilemap.TileSoil && !w.onSeep(tx, ty) &&
		(!t.IsSolid() || t == tilemap.TileTree || t == tilemap.TileRock)
}

// findLot looks for the best place for a new building: close to the fire, with
// a way to it and away from people's homes.
func (w *World) findLot(s tilemap.Side) (tx, ty int, ok bool) {
	g := w.clans[s].land
	g.at, g.grid = 0, nil // as it is now
	w.survey(g)
	g.flood(g.cx, g.cy+1)
	best := math.Inf(1)
	for y := g.cy - g.half + venueH + 1; y <= g.cy+g.half-3; y++ {
	next:
		for x := g.cx - g.half + venueW; x <= g.cx+g.half-venueW; x++ {
			if g.from[g.index(x, y+1)] < 0 {
				continue
			}
			score := math.Hypot(float64(x-g.cx), float64(y-3-g.cy))
			for _, h := range w.homes {
				if h.Owner != "" {
					score += max(0, 28-math.Hypot(float64(h.TX-x), float64(h.TY-y)))
				}
			}
			if score >= best {
				continue
			}
			z := (&Venue{TX: x, TY: y}).lot()
			if w.inTheWay(z) != nil {
				continue
			}
			for ty := z.MinTY; ty <= z.MaxTY; ty++ {
				for tx := z.MinTX; tx <= z.MaxTX; tx++ {
					if !w.buildable(tx, ty) {
						continue next
					}
					if w.tmap.GetTile(tx, ty).IsSolid() {
						score += 0.15
					}
				}
			}
			if score < best {
				best, tx, ty, ok = score, x, y, true
			}
		}
	}
	return
}

// --- Going up ---

// canHave reports whether a village could have one more of a kind.
func (w *World) canHave(s tilemap.Side, kind uint8) bool {
	return kind > 0 && kind < venueKinds && w.clans[s].knows(venueSpecs[kind].Know) &&
		len(w.venuesOf(s, kind)) < mostRivals && len(w.venuesOf(s, 0)) < mostVenues
}

// site is what a side is building, or nil. One thing at a time.
func (w *World) site(s tilemap.Side) *Venue {
	for _, v := range w.venuesOf(s, 0) {
		if !v.Built {
			return v
		}
	}
	return nil
}

func (w *World) siteOf(n *NPC) *Venue {
	if n.folk() != 0 {
		return nil
	}
	return w.site(n.Side)
}

// breakGround marks the land of a new building. Nil if there is no room.
func (w *World) breakGround(s tilemap.Side, kind uint8) *Venue {
	tx, ty, ok := w.findLot(s)
	if !ok {
		return nil
	}
	w.nextVenue++
	v := &Venue{ID: w.nextVenue, Kind: kind, TX: tx, TY: ty, Price: 100, Got: map[ItemID]int{}, side: s}
	v.zone = v.lot()
	w.zones = append(w.zones, v.zone)
	w.venues[v.ID] = v
	for ty := v.zone.MinTY; ty <= v.zone.MaxTY; ty++ {
		for tx := v.zone.MinTX; tx <= v.zone.MaxTX; tx++ {
			if _, grows := w.regrow[[2]int{tx, ty}]; grows {
				delete(w.regrow, [2]int{tx, ty})
				w.save("grow", spotKey(tx, ty), nil)
			}
			if t := w.tmap.GetTile(tx, ty); t.IsSolid() || gatherTable[t].Item != ItemNone {
				w.put(tx, ty, w.tmap.GroundAt(tx, ty))
			}
		}
	}
	w.clans[s].land.grid = nil
	w.saveVenue(v)
	w.broadcastBuild(w.venueBuild(v))
	return v
}

// done is how much of a building is up, from 0 to 1.
func (v *Venue) done() float64 {
	if v.Built {
		return 1
	}
	got, all := 0.0, 0.0
	for _, c := range v.spec().Cost {
		n := Worth(c.Item)
		all += n * float64(c.Count)
		got += n * float64(min(v.Got[c.Item], c.Count))
	}
	return got / all
}

// add puts materials into a site. Reports whether that was all it took.
func (w *World) add(v *Venue, item ItemID, n int) bool {
	v.Got[item] += n
	for _, c := range v.spec().Cost {
		if v.Got[c.Item] < c.Count {
			w.saveVenue(v)
			w.broadcastBuild(w.venueBuild(v))
			return false
		}
	}
	w.openVenue(v)
	return true
}

// layVenue puts a building on the map, as its plan says.
func (w *World) layVenue(v *Venue) {
	x, y := v.corner()
	for j, row := range v.spec().Plan {
		for i, c := range row {
			t := tilemap.TileBuilding
			if strings.ContainsRune(".dk!~^v<>", c) {
				t = tilemap.TileFloor
			}
			if w.tmap.GetTile(x+i, y+j) != t {
				w.put(x+i, y+j, t)
			}
		}
	}
	w.clans[v.side].land.grid = nil
}

// openVenue finishes a building, brings who will keep it and thanks those who
// helped.
func (w *World) openVenue(v *Venue) {
	v.Built, v.Got = true, nil
	w.layVenue(v)
	x, y := v.corner()
	fx, fy := tileCenter(v.TX, v.TY+1)
	w.makeWay(x, y, venueW, venueH, fx, fy)
	if w.containers[v.key()] == nil {
		w.containers[v.key()] = newContainer(nil)
	}
	w.moveIn(v)
	v.Thanks = slices.Clone(v.Helped)
	w.saveVenue(v)
	w.broadcastBuild(w.venueBuild(v))
	era := w.eraOfVenue(v)
	text := fmt.Sprintf("Abriu %s da aldeia do %s! Quem cuida é %s.", v.name(era), sideNames[v.side], v.folk.name())
	if v.Owner != "" {
		text = fmt.Sprintf("%s abriu %s na aldeia do %s!", v.Owner, unique(v.name(era)), sideNames[v.side])
	} else if v.Folk != 0 {
		text = fmt.Sprintf("%s abriu %s na aldeia do %s!", w.landlord(v), unique(v.name(era)), sideNames[v.side])
	}
	w.broadcastSys(text)
	w.tell(v.side, "Abriram "+unique(v.name(era))+"! Você já foi?")
	for _, p := range w.players {
		w.settleDues(p)
	}
}

// unique turns "a padaria" into "uma padaria".
func unique(name string) string {
	if name[0] == 'a' {
		return "uma" + name[1:]
	}
	return "um" + name[1:]
}

// another turns "a padaria" into "outra padaria".
func another(name string) string {
	if name[0] == 'a' {
		return "outra" + name[1:]
	}
	return "outro" + name[1:]
}

// razeVenue closes a building for good.
func (w *World) razeVenue(v *Venue) {
	x, y := v.corner()
	for ty := y; ty <= v.TY; ty++ {
		for tx := x; tx < x+venueW; tx++ {
			w.put(tx, ty, w.tmap.GroundAt(tx, ty))
		}
	}
	w.spillContainer(v.TX, v.TY)
	if n := v.folk; n != nil {
		n.shop, n.Here, n.aim = nil, false, aim{}
	}
	w.zones = slices.DeleteFunc(w.zones, func(z *Zone) bool { return z == v.zone })
	gone := w.venueBuild(v)
	gone.Gone = true
	delete(w.venues, v.ID)
	w.save("venue", spotKey(v.ID, 0), nil)
	w.broadcastBuild(gone)
	w.clans[v.side].land.grid = nil
}

// restoreVenue is part of World.Restore.
func (w *World) restoreVenue(id int, v *Venue) error {
	if v.ID != id || v.Kind == 0 || v.Kind >= venueKinds {
		return fmt.Errorf("bad venue %d", id)
	}
	if v.Got == nil {
		v.Got = map[ItemID]int{}
	}
	v.Price = min(maxPrice, max(minPrice, v.Price))
	v.side = w.tmap.SideOf(v.TX)
	v.zone = v.lot()
	w.zones = append(w.zones, v.zone)
	w.venues[v.ID] = v
	w.nextVenue = max(w.nextVenue, v.ID)
	return nil
}

// openTown finishes the setup of the villages after a restore. A clan that was
// already past the age of a building has it from the start.
func (w *World) openTown() {
	for s := range w.clans {
		s, c := tilemap.Side(s), &w.clans[s]
		for _, v := range w.venuesOf(s, 0) {
			if v.Built {
				w.layVenue(v)
				if w.containers[v.key()] == nil {
					w.containers[v.key()] = newContainer(nil)
				}
				w.moveIn(v)
			}
		}
		if !c.Settled {
			c.Settled = true
			for k := uint8(1); k < venueKinds; k++ {
				know := knowByID[venueSpecs[k].Know]
				if know.Era < c.era && w.canHave(s, k) && len(w.venuesOf(s, k)) == 0 {
					if v := w.breakGround(s, k); v != nil {
						v.Built, v.Got = true, nil
						w.layVenue(v)
						w.containers[v.key()] = newContainer(nil)
						w.moveIn(v)
						w.saveVenue(v)
					}
				}
			}
			w.saveClan(c)
		}
		w.openWays(c.land)
		w.nextWork(s)
	}
}

// nextWork starts the next building a clan wants, if it isn't at one already.
func (w *World) nextWork(s tilemap.Side) {
	if w.site(s) != nil {
		return
	}
	for k := uint8(1); k < venueKinds; k++ {
		if len(w.venuesOf(s, k)) > 0 || !w.canHave(s, k) {
			continue
		}
		if v := w.breakGround(s, k); v != nil {
			w.broadcastSys(fmt.Sprintf("O clã do %s começou uma obra: vai ter %s! Quem trouxer material ajuda a terminar antes.", sideNames[s], unique(v.name(w.clans[s].era))))
			w.tell(s, "Você viu a obra? Vamos ter "+unique(v.name(w.clans[s].era))+"!")
			return
		}
	}
}

// tickSites is the work of the villagers themselves, once an hour of the
// morning.
func (w *World) tickSites() {
	const hours = 5 // from 7 to 12
	if h := w.hour(); h < 7 || h >= 12 {
		return
	}
	for s := range w.clans {
		v := w.site(tilemap.Side(s))
		if v == nil || w.weather == Storm {
			continue
		}
		for _, c := range v.spec().Cost {
			if n := min(c.Count-v.Got[c.Item], (c.Count+siteDays*hours-1)/(siteDays*hours)); n > 0 && w.add(v, c.Item, n) {
				break
			}
		}
	}
}

// tryHelpSite takes materials for a building from a player.
func (w *World) tryHelpSite(p *Player, v *Venue, item ItemID, n int) {
	need := 0
	for _, c := range v.spec().Cost {
		if c.Item == item {
			need = c.Count - v.Got[item]
		}
	}
	if n = min(n, need, p.Inventory[item]); v.Built || n <= 0 {
		return
	}
	p.take(item, n)
	w.sendInventory(p)
	if p.Name != "" && !slices.Contains(v.Helped, p.Name) {
		v.Helped = append(v.Helped, p.Name)
	}
	if !w.add(v, item, n) {
		w.sendShop(p, v, "")
	} else {
		w.send(p, proto.Shop{T: proto.TypeShop, ID: v.ID, Gone: true})
	}
	w.savePlayer(p)
}

// settleDues gives a player what the villages have for them: thanks for a
// building they helped with, and money from one that was sold meanwhile.
func (w *World) settleDues(p *Player) {
	if p.Name == "" || !p.Life.Began {
		return
	}
	for _, v := range w.venues {
		if i := slices.Index(v.Thanks, p.Name); i >= 0 {
			v.Thanks = slices.Delete(v.Thanks, i, i+1)
			gift := clanGifts[w.eraOfVenue(v)]
			if v.Owner != p.Name {
				w.give(p, gift.Item, gift.Count)
				w.sendInventory(p)
				w.sendSysMsg(p, fmt.Sprintf("O seu nome está na placa: %s do %s abriu com a sua ajuda. A aldeia agradece com um presente.", v.name(w.eraOfVenue(v)), sideNames[v.side]))
			}
			w.saveVenue(v)
		}
		if n := v.Owes[p.Name]; n > 0 {
			delete(v.Owes, p.Name)
			w.give(p, ItemCoin, n)
			w.sendInventory(p)
			w.sendSysMsg(p, fmt.Sprintf("Compraram o seu negócio (%s do %s) por %d moedas.", v.name(w.eraOfVenue(v)), sideNames[v.side], n))
			w.saveVenue(v)
		}
	}
}

// VenueHours tells when a kind of building opens and shuts, for the client's
// drawings.
func VenueHours(kind uint8) (opens, shuts float64) {
	return venueSpecs[kind].Opens, venueSpecs[kind].Shuts
}
