package game

import (
	"fmt"
	"math"
	"math/rand"
	"slices"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// The Moon, and how to get there. Other worlds are deep plans, like the mines,
// but to the right of them; each one is a whole place with edges of its own.
// The ruins on the Moon are in ruins.go; who solves them, and the worlds hidden
// from everyone else, in light.go.

// RealmKind is a world. Stable on the wire.
type RealmKind uint8

const (
	RealmEarth  RealmKind = 0 // the mines too
	RealmMoon   RealmKind = 1
	RealmAbyss  RealmKind = 2 // under the sea; these three open only to the enlightened
	RealmHeart  RealmKind = 3 // of the Earth
	RealmGarden RealmKind = 4 // of the stars
	realmKinds            = 5
)

var realmNames = [realmKinds]string{"Terra", "Lua", "Abismo", "Coração da Terra", "Jardim das Estrelas"}

// Realm is a world other than the Earth.
type Realm struct {
	Kind RealmKind
	plan *tilemap.Plan
	land [2]int // the tile where people arrive
	door [2]int // of a hidden one: its portal, in the world it opens from
	cell string // for the map
}

const (
	realmGap       = 6 // chunks between two of them
	moonTW, moonTH = 6 * tilemap.ChunkSize, 4 * tilemap.ChunkSize
	hiddenTW       = 3 * tilemap.ChunkSize
	fieldHalf      = 9 // of the landing field
	berths         = 8
	portalSea      = 0.62 // how far down the map the portal of the Abyss is
	portalPeakGap  = 170
	moonLeap       = 1.25 // how much faster anyone walks where they weigh little
)

// realmAt returns the world of a tile.
func (w *World) realmAt(tx, ty int) RealmKind {
	if !w.tmap.Under(ty) || tx < w.tmap.WidthTiles() {
		return RealmEarth
	}
	for _, r := range w.realms {
		if r != nil && r.plan.Covers(tx, ty) {
			return r.Kind
		}
	}
	return RealmEarth
}

func (w *World) realmOf(p *Player) RealmKind { return w.realmAt(p.tile()) }

func (w *World) onMoon(x, y float64) bool {
	return w.realmAt(int(x)/tilemap.TileSize, int(y)/tilemap.TileSize) == RealmMoon
}

// setupRealms lays out the other worlds. Call before any chunk exists.
func (w *World) setupRealms() {
	cx := w.tmap.WidthChunks + realmGap
	ty := w.tmap.UnderRow() * tilemap.ChunkSize
	corner := func(chunks int) (int, int) {
		x := cx * tilemap.ChunkSize
		cx += chunks + realmGap
		return x, ty
	}
	add := func(r *Realm) {
		w.realms[r.Kind] = r
		w.tmap.AddDeep(r.plan)
		cells := make([]byte, 0, r.plan.W*r.plan.H)
		for y := r.plan.MinTY; y < r.plan.MinTY+r.plan.H; y++ {
			for x := r.plan.MinTX; x < r.plan.MinTX+r.plan.W; x++ {
				cells = append(cells, realmLetter(r.plan.At(x, y)))
			}
		}
		r.cell = string(cells)
	}
	x, y := corner(moonTW / tilemap.ChunkSize)
	add(w.makeMoon(x, y))
	for _, k := range [...]RealmKind{RealmAbyss, RealmHeart, RealmGarden} {
		x, y := corner(hiddenTW / tilemap.ChunkSize)
		add(w.makeHidden(k, x, y))
	}

	// Where the hidden ones open from.
	stand := func(tx, ty int, ground tilemap.Tile, half float64) [2]int {
		n := int(half) + 1
		plan := tilemap.NewPlan(tx-n, ty-n, 2*n+1, 2*n+1)
		for dy := -n; dy <= n; dy++ {
			for dx := -n; dx <= n; dx++ {
				if math.Hypot(float64(dx), float64(dy)) <= half {
					plan.SetGround(tx+dx, ty+dy, ground)
				}
			}
		}
		plan.Put(tx, ty, tilemap.TilePortal)
		w.tmap.AddPlan(plan)
		return [2]int{tx, ty}
	}
	w.realms[RealmAbyss].door = stand(w.tmap.WidthTiles()/2, int(float64(w.tmap.HeightTiles())*portalSea), tilemap.TileSand, 2.3)
	var taken [][2]int
	for _, pl := range w.places {
		taken = append(taken, [2]int{pl.TX, pl.TY})
	}
	mx, my := w.tmap.Find(tilemap.East, tilemap.BiomeMountain, portalPeakGap, taken)
	w.realms[RealmHeart].door = stand(mx, my, tilemap.TileStone, 2.8)
	w.realms[RealmGarden].door = [2]int{x + templeAt[0], y + templeAt[1] - 14}
}

func realmLetter(t tilemap.Tile) byte {
	switch t {
	case tilemap.TileVoid:
		return ' '
	case tilemap.TileMoonDust, tilemap.TileAbyssFloor, tilemap.TileHeartFloor, tilemap.TileGardenFloor, tilemap.TileStarFlower:
		return '.'
	case tilemap.TileMoonDark:
		return ','
	case tilemap.TileMoonRock, tilemap.TileMoonCliff, tilemap.TileAbyssPlant, tilemap.TileStarTree:
		return 'o'
	case tilemap.TileMagma:
		return 'm'
	case tilemap.TileAbyssWall, tilemap.TileHeartWall:
		return '#'
	case tilemap.TileMoonCrystal:
		return 'c'
	}
	return 'r' // made by someone, long ago
}

// Where things are on the Moon, from its corner.
var (
	fieldAt    = [2]int{96, 104}
	templeAt   = [2]int{96, 26}
	tabletSpot = [ruinTablets][2]int{{20, 70}, {62, 30}, {130, 74}, {172, 78}}
)

// makeMoon always comes out the same for a seed.
func (w *World) makeMoon(x0, y0 int) *Realm {
	rng := rand.New(rand.NewSource(w.cfg.Seed*7919 + 1969))
	r := &Realm{Kind: RealmMoon, plan: tilemap.NewPlan(x0, y0, moonTW, moonTH), land: [2]int{x0 + fieldAt[0], y0 + fieldAt[1] + 3}}
	edge := wobble(rng, 0.055)
	var kept [][3]float64 // circles where nothing else goes
	keep := func(x, y int, half float64) { kept = append(kept, [3]float64{float64(x), float64(y), half}) }
	keep(fieldAt[0], fieldAt[1], fieldHalf+3)
	for _, s := range ruinSites {
		keep(s.At[0], s.At[1], math.Hypot(float64(s.W), float64(s.H))/2+3)
	}
	keep(templeAt[0], templeAt[1]-14, 5)
	for _, t := range tabletSpot {
		keep(t[0], t[1], 4)
	}
	free := func(x, y int, gap float64) bool {
		for _, k := range kept {
			if math.Hypot(float64(x)-k[0], float64(y)-k[1]) < k[2]+gap {
				return false
			}
		}
		return true
	}
	// The dark plains, then the craters.
	type spot struct{ x, y, r float64 }
	var seas, craters []spot
	for range 9 {
		seas = append(seas, spot{rng.Float64() * moonTW, rng.Float64() * moonTH, 9 + rng.Float64()*14})
	}
	for tries := 0; len(craters) < 26 && tries < 900; tries++ {
		c := spot{10 + rng.Float64()*(moonTW-20), 10 + rng.Float64()*(moonTH-20), 3 + rng.Float64()*rng.Float64()*7}
		ok := free(int(c.x), int(c.y), c.r+2)
		for _, o := range craters {
			ok = ok && math.Hypot(o.x-c.x, o.y-c.y) > o.r+c.r+3
		}
		if ok {
			craters = append(craters, c)
		}
	}
	wob := wobble(rng, 0.16)
	out := func(x, y int) bool {
		dx, dy := (float64(x)-moonTW/2)/(moonTW/2-4), (float64(y)-moonTH/2)/(moonTH/2-4)
		return math.Hypot(dx, dy) > 1-0.055+edge(math.Atan2(dy, dx))
	}
	for y := range moonTH {
		for x := range moonTW {
			t := tilemap.TileMoonDust
			for _, s := range seas {
				a := math.Atan2(float64(y)-s.y, float64(x)-s.x)
				if math.Hypot(float64(x)-s.x, (float64(y)-s.y)*1.3) < s.r*(1+wob(a)) {
					t = tilemap.TileMoonDark
				}
			}
			r.plan.SetGround(x0+x, y0+y, t)
			if out(x, y) {
				r.plan.SetGround(x0+x, y0+y, tilemap.TileVoid)
				continue
			}
			for _, c := range craters {
				d := math.Hypot(float64(x)-c.x, float64(y)-c.y)
				a := math.Atan2(float64(y)-c.y, float64(x)-c.x)
				switch {
				case d < c.r-0.5:
					r.plan.SetGround(x0+x, y0+y, tilemap.TileMoonDark)
				case d < c.r+0.6 && math.Mod(a+c.x+4*math.Pi, 2.1) > 0.75: // the rim, broken here and there
					r.plan.Put(x0+x, y0+y, tilemap.TileMoonCliff)
				}
			}
			if t := r.plan.At(x0+x, y0+y); !t.IsSolid() && free(x, y, 0) && rng.Intn(46) == 0 {
				r.plan.Put(x0+x, y0+y, tilemap.TileMoonRock)
			}
		}
	}
	for _, c := range craters { // something shines at the bottom of most of them
		n := 1 + int(c.r/3)
		for range n {
			a, d := rng.Float64()*2*math.Pi, rng.Float64()*(c.r-1.6)
			if x, y := x0+int(c.x+math.Cos(a)*d), y0+int(c.y+math.Sin(a)*d); rng.Intn(4) > 0 && !r.plan.At(x, y).IsSolid() {
				r.plan.Put(x, y, tilemap.TileMoonCrystal)
			}
		}
	}

	// The landing field, with the rescue capsule in the middle.
	fx, fy := x0+fieldAt[0], y0+fieldAt[1]
	for y := -fieldHalf; y <= fieldHalf; y++ {
		for x := -fieldHalf; x <= fieldHalf; x++ {
			if math.Hypot(float64(x), float64(y)) <= fieldHalf+0.5 {
				r.plan.SetGround(fx+x, fy+y, tilemap.TileMoonDust)
			}
		}
	}
	r.plan.Put(fx, fy, tilemap.TileCapsule)
	w.zones = append(w.zones, &Zone{Type: ZoneSafe, Owner: moonOwner, MinTX: fx - fieldHalf, MinTY: fy - fieldHalf, MaxTX: fx + fieldHalf, MaxTY: fy + fieldHalf})
	w.layRuins(r)
	r.plan.Put(x0+templeAt[0], y0+templeAt[1]-14, tilemap.TilePortal)
	return r
}

// moonOwner marks the zones nobody may change on the Moon.
const moonOwner = "\x00moon"

// wobble is a smooth random line around a circle, from -most to most.
func wobble(rng *rand.Rand, most float64) func(angle float64) float64 {
	a, b, c := rng.Float64()*7, rng.Float64()*7, rng.Float64()*7
	return func(v float64) float64 {
		return most * (math.Sin(3*v+a)*0.5 + math.Sin(5*v+b)*0.3 + math.Sin(9*v+c)*0.2)
	}
}

// berth is where a ship stands on the landing field, from 1 on.
func (w *World) berth(n int) [2]int {
	a := (float64(n-1) + 0.5) / berths * 2 * math.Pi
	c := w.realms[RealmMoon].plan
	return [2]int{c.MinTX + fieldAt[0] + int(math.Round(math.Cos(a)*7)), c.MinTY + fieldAt[1] + int(math.Round(math.Sin(a)*6))}
}

// --- The spaceship ---

const (
	shipFuel  = 40    // of gasoline, there and back
	shipTakes = 125.0 // pixels: whoever is this close goes along
)

// seats is how far to the side of the door each one gets off.
var seats = [...]int{0, 1, -1, 2, -2}

// takeOff checks a spaceship and starts the countdown to the Moon.
func (w *World) shipCount(p *Player, d *Pad, tx, ty int) bool {
	x, y := tileCenter(tx, ty)
	switch {
	case !d.Ship || d.Fuel < w.padNeeds(d, tx, ty):
		return false
	case !p.knows(KnowSpaceflight):
		w.sendSysMsg(p, "Só quem estudou voo espacial sabe pilotar uma nave.")
		return false
	case !p.shines() && p.Inventory[ItemSuit] == 0:
		w.sendSysMsg(p, "Na Lua não há ar. Faça um traje espacial antes de ir.")
		return false
	case w.weather == Storm:
		w.sendSysMsg(p, "Com esta tempestade, nem pensar. Um raio acertaria a nave.")
		return false
	case w.freeBerth() == 0:
		w.sendSysMsg(p, "O campo de pouso da Lua está cheio. Espere alguém voltar.")
		return false
	}
	for _, q := range w.players {
		if near(q.X, q.Y, x, y, 3*shipTakes) {
			w.sendSysMsg(q, "Contagem regressiva para a Lua! Quem estiver de traje ao lado da nave vai junto.")
		}
	}
	d.At, d.Cargo = w.after(countTicks), proto.PadMoon
	w.effect("countdown", x, y, 2*effectReach, countTicks*int(w.cfg.TickRate/time.Millisecond))
	return true
}

func (w *World) freeBerth() int {
	var used [berths + 1]bool
	for _, d := range w.pads {
		used[min(d.Berth, berths)] = true
	}
	for n := 1; n <= berths; n++ {
		if !used[n] {
			return n
		}
	}
	return 0
}

// crewAt lists who goes along with a ship that leaves from a point.
func (w *World) crewAt(x, y float64) []*Player {
	var out []*Player
	for _, p := range w.players {
		if near(p.X, p.Y, x, y, shipTakes) && !p.Away && p.HP > 0 && !p.aboard() {
			out = append(out, p)
		}
	}
	return out
}

// leaveForMoon takes off from a pad, with whoever is beside it.
func (w *World) leaveForMoon(at [2]int, d *Pad) {
	x, y := tileCenter(at[0], at[1])
	d.Berth, d.Ship, d.Crew = w.freeBerth(), false, nil
	if d.Berth == 0 { // someone was faster
		d.Ship = true
		if o := w.byName(d.Owner); o != nil {
			w.sendSysMsg(o, "A nave desistiu: o campo de pouso da Lua ficou cheio.")
		}
		return
	}
	d.Fuel = 0
	b := w.berth(d.Berth)
	w.put(b[0], b[1], tilemap.TileShip)
	seat := 0
	for _, p := range w.crewAt(x, y) {
		if !p.shines() && p.Inventory[ItemSuit] == 0 {
			w.sendSysMsg(p, "Você não tem traje espacial, e a nave deixou você em terra.")
			continue
		}
		if p.Name != "" {
			d.Crew = append(d.Crew, p.Name)
		}
		p.Life.Air = airMax
		w.journey(p, RealmMoon, b[0]+seats[seat%len(seats)], b[1]+1)
		seat++
		if !p.Life.Moon {
			p.Life.Moon = true
			w.broadcastSys(who(p) + " pisou na Lua!")
			w.sendSysMsg(p, "Que silêncio. Ao longe, no meio da poeira, há paredes que ninguém daqui construiu.")
			w.savePlayer(p)
		}
	}
}

// journey takes someone to a tile of another world, through the stars.
func (w *World) journey(p *Player, to RealmKind, tx, ty int) {
	w.stopFishing(p)
	p.Vehicle, p.Host, p.FlyTo = VehicleNone, "", nil
	p.MineActive, p.MineDamage, p.PlayUntil = false, 0, 0
	p.Sleep = Awake
	p.X, p.Y = tileCenter(tx, ty)
	p.X, p.Y = w.freeSpotNear(p.X, p.Y)
	w.send(p, proto.Voyage{T: proto.TypeVoyage, To: uint8(to)})
	w.sendFloor(p)
	w.savePlayer(p)
}

// padOfShip finds the pad a landed ship came from.
func (w *World) padOfShip(tx, ty int) ([2]int, *Pad) {
	for at, d := range w.pads {
		if d.Berth > 0 && w.berth(d.Berth) == [2]int{tx, ty} {
			return at, d
		}
	}
	return [2]int{}, nil
}

// sendShip opens the window of a ship on the Moon.
func (w *World) sendShip(p *Player, tx, ty int) {
	_, d := w.padOfShip(tx, ty)
	if d == nil { // its pad is no more
		w.put(tx, ty, w.tmap.GroundAt(tx, ty))
		return
	}
	mine := p.Name != "" && (d.Owner == p.Name || slices.Contains(d.Crew, p.Name))
	w.send(p, proto.Ship{T: proto.TypeShip, TX: tx, TY: ty, Owner: d.Owner, Mine: mine, Count: d.At != 0})
}

// tryShip starts the way back.
func (w *World) tryShip(p *Player, tx, ty int) {
	_, d := w.padOfShip(tx, ty)
	x, y := tileCenter(tx, ty)
	if d == nil || d.At != 0 || !near(p.X, p.Y, x, y, MineRange+16) || p.Name == "" || d.Owner != p.Name && !slices.Contains(d.Crew, p.Name) {
		return
	}
	d.At, d.Cargo = w.after(countTicks), proto.PadHome
	w.effect("countdown", x, y, 2*effectReach, countTicks*int(w.cfg.TickRate/time.Millisecond))
	for _, q := range w.players {
		if near(q.X, q.Y, x, y, 3*shipTakes) {
			w.sendSysMsg(q, "A nave vai voltar para a Terra. Quem ficar ao lado dela vai junto.")
		}
	}
}

// shipBack brings a ship to its pad, with whoever is beside it.
func (w *World) shipBack(at [2]int, d *Pad) {
	b := w.berth(d.Berth)
	x, y := tileCenter(b[0], b[1])
	crew := w.crewAt(x, y)
	w.effect("liftoff", x, y, 2*effectReach, 1)
	w.put(b[0], b[1], w.tmap.GroundAt(b[0], b[1]))
	d.Berth, d.Ship, d.Crew, d.At, d.Cargo = 0, true, nil, 0, 0
	w.put(at[0], at[1], tilemap.TilePadShip)
	w.save("pad", spotKey(at[0], at[1]), d)
	for i, p := range crew {
		w.journey(p, RealmEarth, at[0]+seats[i%len(seats)], at[1]+1)
	}
}

// callShip sends for a ship from its pad, empty.
func (w *World) callShip(p *Player, at [2]int, d *Pad) {
	if d.Berth == 0 || d.At != 0 {
		return
	}
	b := w.berth(d.Berth)
	w.put(b[0], b[1], w.tmap.GroundAt(b[0], b[1]))
	d.Berth, d.Ship, d.Crew = 0, true, nil
	w.put(at[0], at[1], tilemap.TilePadShip)
	w.sendSysMsg(p, "A nave voltou sozinha da Lua. Quem tiver ficado lá pode usar a cápsula de resgate.")
}

// padNeeds is the fuel for what stands on a pad. A space base has its own.
func (w *World) padNeeds(d *Pad, tx, ty int) int {
	switch {
	case w.onBase(tx, ty):
		return 0
	case d.Ship || d.Berth > 0:
		return shipFuel
	}
	return rocketFuel
}

const capsuleWaits = 8 * time.Second

// useCapsule takes anyone home, once they say it twice.
func (w *World) useCapsule(p *Player, now time.Time) {
	if now.After(p.capsule) {
		p.capsule = now.Add(capsuleWaits)
		w.sendSysMsg(p, "Cápsula de resgate. Use de novo para voltar à Terra, sem gastar nada.")
		return
	}
	p.capsule = time.Time{}
	x, y := w.campSpot(p.Life.Side)
	if h := w.homeOf(p.Name); h != nil {
		x, y = tileCenter(h.TX, h.TY+1)
	}
	w.journey(p, RealmEarth, int(x)/tilemap.TileSize, int(y)/tilemap.TileSize)
}

// --- Air ---

const (
	airMax    = 8 * 60 * 20 // ticks: eight minutes
	airFills  = airMax / 8  // each second, where there is air
	airLow    = airMax / 4
	tankFills = airMax / 2
	moduleAir = 5.5 * tilemap.TileSize

	moduleReach = 7     // tiles it gives electricity to
	lightAir    = 300.0 // around someone enlightened
	choke       = 7     // percent of the bar each second
	watchEvery  = 20
)

// airAt reports whether there is something to breathe around a player.
func (w *World) airAt(p *Player) bool {
	if w.realmOf(p) != RealmMoon || p.shines() {
		return true
	}
	m := w.realms[RealmMoon].plan
	if fx, fy := tileCenter(m.MinTX+fieldAt[0], m.MinTY+fieldAt[1]); near(p.X, p.Y, fx, fy, fieldHalf*tilemap.TileSize) {
		return true
	}
	if w.byModule(p.X, p.Y) {
		return true
	}
	for _, q := range w.players {
		if q.shines() && !q.Away && near(q.X, q.Y, p.X, p.Y, lightAir) {
			return true
		}
	}
	return false
}

// byModule reports whether a point is inside the bubble of a lunar module.
func (w *World) byModule(x, y float64) bool {
	for at, t := range w.posts {
		if t == tilemap.TileModule {
			if mx, my := tileCenter(at[0], at[1]); near(x, y, mx, my, moduleAir) {
				return true
			}
		}
	}
	return false
}

// tickAir spends the air of whoever is on the Moon. Runs once a second.
func (w *World) tickAir() {
	for _, p := range w.players {
		if w.realmOf(p) != RealmMoon || p.shines() || p.Away || p.HP <= 0 {
			continue
		}
		suit := p.Inventory[ItemSuit] > 0
		if w.airAt(p) {
			if suit {
				p.Life.Air = min(airMax, p.Life.Air+airFills)
			}
			continue
		}
		before := p.Life.Air
		p.Life.Air = max(0, before-watchEvery)
		switch {
		case !suit:
			p.Life.Air = 0
			if w.tickCount%100 == 0 {
				w.sendSysMsg(p, "Não há ar aqui fora! Volte para perto da cápsula ou de um módulo.")
			}
			w.drain(p, max(1, p.MaxHP()*choke/100))
		case p.Life.Air == 0 && p.Inventory[ItemAirTank] > 0:
			p.take(ItemAirTank, 1)
			p.Life.Air = tankFills
			w.sendInventory(p)
			w.sendSysMsg(p, "Você trocou o cilindro de ar. Dá para mais alguns minutos.")
		case p.Life.Air == 0:
			if before > 0 {
				w.sendSysMsg(p, "O ar acabou! Corra para a cápsula, para um módulo ou para perto da nave.")
			}
			w.drain(p, max(1, p.MaxHP()*choke/100))
		case before > airLow && p.Life.Air <= airLow:
			w.sendSysMsg(p, "Pouco ar no traje. Volte, ou use um cilindro.")
		}
	}
}

// airLeft is what Tick.Air says: percent plus 1, or 0 where it doesn't matter.
func (w *World) airLeft(p *Player) int {
	if w.realmOf(p) != RealmMoon || p.shines() {
		return 0
	}
	return 1 + (p.Life.Air*100+airMax-1)/airMax
}

// useTank opens a cylinder before it is needed.
func (w *World) useTank(p *Player) bool {
	switch {
	case w.realmOf(p) != RealmMoon:
		w.sendSysMsg(p, "Aqui há ar de sobra. Guarde o cilindro para a Lua.")
	case p.Inventory[ItemSuit] == 0:
		w.sendSysMsg(p, "O cilindro se encaixa num traje espacial.")
	case p.Life.Air > airMax-tankFills:
		w.sendSysMsg(p, "O traje ainda tem bastante ar.")
	default:
		p.Life.Air += tankFills
		return true
	}
	return false
}

// --- Living there ---

// airless lists what doesn't work without air, or where nothing grows.
var airless = map[tilemap.Tile]bool{
	tilemap.TileCampfire: true, tilemap.TileKiln: true, tilemap.TileFurnace: true, tilemap.TileMill: true, tilemap.TilePump: true,
	tilemap.TileDerrick: true, tilemap.TileGenerator: true, tilemap.TileGasLamp: true, tilemap.TileLamp: true, tilemap.TileKeg: true,
	tilemap.TileRail: true, tilemap.TileAsphalt: true, tilemap.TilePad: true, tilemap.TileRobotBase: true, tilemap.TileAndroidBase: true,
	tilemap.TileTelegraph: true, tilemap.TileStall: true, tilemap.TileFactory: true,
}

// mayBuildAway says why something can't be put in another world, or "".
func (w *World) mayBuildAway(item ItemID, tx, ty int) string {
	k := w.realmAt(tx, ty)
	t, tile := placeTable[item]
	switch {
	case item == ItemModule && k != RealmMoon:
		return "O módulo foi feito para a Lua. Aqui já há ar de sobra."
	case k == RealmEarth:
		return ""
	case k != RealmMoon:
		return "Este lugar já é perfeito. Você não tem coragem de mudar nada."
	case w.zoneAt(tx, ty) != nil:
		return "Aqui não. Isto está de pé há mais tempo do que existe gente."
	case item == ItemTent:
		return "Uma tenda não segura o ar. Na Lua se mora num módulo."
	case !tile:
		return "Na Lua nada disso vive."
	case airless[t]:
		return "Sem ar, isto não funciona na Lua."
	}
	return ""
}

// useModule rests in a lunar module.
func (w *World) useModule(p *Player) {
	if p.Inventory[ItemSuit] > 0 {
		p.Life.Air = airMax
	}
	if p.Sleep == Awake && w.canSleepNow() {
		w.trySleep(p, SleepBed, p.X, p.Y)
		return
	}
	w.sendSysMsg(p, "Dentro do módulo dá para tirar o capacete. O ar do traje está cheio. Das 18h às 6h dá para dormir aqui.")
}

// --- The healing chamber ---

// usePod mends anyone at once, one time a day.
func (w *World) usePod(p *Player, tx, ty int) {
	if p.Life.Pod == w.Day() {
		w.sendSysMsg(p, "Uma vez por dia basta. O corpo ainda está aproveitando a luz.")
		return
	}
	p.Life.Pod = w.Day()
	p.HP = p.MaxHP()
	x, y := tileCenter(tx, ty)
	w.effect("solved", x, y, effectReach, 6)
	w.sendSysMsg(p, "Você está novo em folha. Até amanhã, nem a fome nem o frio gastam a sua energia.")
	w.savePlayer(p)
}

// --- The space base ---

const levelSpace = 12

// onBase reports whether a tile is on the land of a space base.
func (w *World) onBase(tx, ty int) bool {
	for _, h := range w.homes {
		if h.Level >= levelSpace && h.zone.contains(tx, ty) {
			return true
		}
	}
	return false
}

// inSeason reports whether a plant grows on a tile now: under the domes of a
// space base, always.
func (w *World) inSeason(c *CropType, tx, ty int) bool {
	return c.growsIn(w.SeasonNow()) || w.onBase(tx, ty)
}

// --- The watchers ---

const (
	watchersNear  = 2
	watcherChance = 0.12 // every 2 s for each person outside
)

// tickWatchers brings the old machines that still guard the ruins.
func (w *World) tickWatchers() {
	m := w.realms[RealmMoon].plan
	for _, p := range w.players {
		if p.Away || p.shines() || w.realmOf(p) != RealmMoon || w.inSafeZone(p.X, p.Y) || mobRNG.Float64() > watcherChance {
			continue
		}
		n := 0
		for _, b := range w.mobs {
			if near(b.X, b.Y, p.X, p.Y, 900) {
				n++
			}
		}
		if n >= watchersNear {
			continue
		}
		for range 8 {
			a, d := mobRNG.Float64()*2*math.Pi, MobPlayerKeepout+mobRNG.Float64()*220
			x, y := p.X+math.Cos(a)*d, p.Y+math.Sin(a)*d
			tx, ty := int(x)/tilemap.TileSize, int(y)/tilemap.TileSize
			if !m.Covers(tx, ty) || tilemap.SolidAt(w.tmap, x, y, 40, 40) || w.zoneAt(tx, ty) != nil || w.lit(x, y) {
				continue
			}
			w.addMob(MobWatcher, x, y)
			break
		}
	}
}

// --- Telling the client ---

// sendRealm tells a player which world they are in, with its map the first
// time.
func (w *World) sendRealm(p *Player, k RealmKind, show bool) {
	msg := proto.Realm{T: proto.TypeRealm, Kind: uint8(k), Name: realmNames[k], Show: show}
	r := w.realms[k]
	if r != nil {
		msg.X, msg.Y, msg.W, msg.H = r.plan.MinTX, r.plan.MinTY, r.plan.W, r.plan.H
		if !p.mapped[k] {
			p.mapped[k] = true
			msg.Cells = r.cell
		}
	}
	mark := func(kind uint8, x, y int, done bool) {
		msg.Marks = append(msg.Marks, proto.RealmMark{Kind: kind, TX: x, TY: y, Done: done})
	}
	switch k {
	case RealmMoon:
		x0, y0 := r.plan.MinTX, r.plan.MinTY
		mark(proto.MarkField, x0+fieldAt[0], y0+fieldAt[1], false)
		ru := p.ruins()
		for i, s := range ruinSites {
			if ru.Found&(1<<i) != 0 || p.shines() {
				mark(uint8(i+1), x0+s.At[0], y0+s.At[1], ru.Solved&(1<<i) != 0)
			}
		}
		for i, t := range tabletSpot {
			if ru.Tablets&(1<<i) != 0 {
				mark(proto.MarkTablet, x0+t[0], y0+t[1], true)
			}
		}
		if l := p.Life.Light; l != nil && l.Open&(1<<RealmGarden) != 0 {
			mark(proto.MarkPortal, r.plan.MinTX+templeAt[0], r.plan.MinTY+templeAt[1]-14, true)
		}
	case RealmAbyss, RealmHeart, RealmGarden:
		mark(proto.MarkPortal, r.land[0], r.land[1]-1, true)
	}
	w.send(p, msg)
}

// askRealm shows the map of a world someone isn't in.
func (w *World) askRealm(p *Player, n int) {
	l := p.Life.Light
	if n <= 0 || n >= realmKinds || n == int(RealmMoon) && !p.Life.Moon && l == nil || n > int(RealmMoon) && (l == nil || l.Open&(1<<n) == 0) {
		return
	}
	w.sendRealm(p, RealmKind(n), true)
}

// moonHint says where the closest ruin a player hasn't solved is.
func (w *World) moonHint(p *Player) string {
	ru := p.ruins()
	best, says := math.Inf(1), ""
	tx, ty := p.tile()
	from := "daqui"
	m := w.realms[RealmMoon].plan
	if w.realmOf(p) != RealmMoon {
		from = "do campo de pouso da Lua"
		tx, ty = m.MinTX+fieldAt[0], m.MinTY+fieldAt[1]
	}
	for i, s := range ruinSites {
		if ru.Solved&(1<<i) != 0 || i == ruinTemple-1 && ru.Solved&ruinSix != ruinSix {
			continue
		}
		dx, dy := m.MinTX+s.At[0]-tx, m.MinTY+s.At[1]-ty
		if d := math.Hypot(float64(dx), float64(dy)); d < best {
			best, says = d, fmt.Sprintf("%s fica %s %s.", s.Name, wayTo(dx, dy), from)
		}
	}
	return says
}
