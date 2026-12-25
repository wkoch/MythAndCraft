package game

import (
	"fmt"
	"math"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Everyday life. Everyone in a clan or in a village wakes up, eats, works,
// runs errands, meets the others and sleeps, each at their own hours. What
// someone should be doing (their agenda) only depends on the clock, the weather
// and what there is in the village, so nothing here has to be saved.

// What someone is at, for the client to draw. Stable on the wire.
const (
	DoNothing uint8 = iota
	DoWork          // with the tool of their trade
	DoBuild
	DoFish
	DoSit
	DoRead
	DoEat
	DoSweep
	DoPlay
	DoServe // behind a counter
	DoBathe
	DoPerform
	DoWatch // at night, with a torch
	DoGather
)

const (
	npcSpeed  = 46.0
	npcHurry  = 72.0 // when it rains, and children
	npcLooks  = 10   // ticks between two looks at the agenda
	talkReach = 150.0

	hamletReach = 44  // tiles around the fire where people of a clan go
	hamletStale = 200 // ticks a look at the land is good for
)

// aim is what someone should be doing right now, and where.
type aim struct {
	X, Y  float64
	Do    uint8
	Face  int8 // as faceTo tells, or -1
	In    bool // in their own home
	Venue int  // inside which building of the village
	What  string
}

// --- The land around a fire ---

// hamlet is the land around a fire, as people walk it.
type hamlet struct {
	cx, cy, half int

	at   uint64 // tick when it was last looked at
	grid []uint8
	free [][2]int // where one could go for a walk
	fish [][2]int // beside the water
	from []int32
}

// What one can do on a tile.
const (
	landBlocked uint8 = iota
	landPass          // go through, but not hang around
	landFree
)

func (g *hamlet) side() int { return 2*g.half + 1 }

func (g *hamlet) index(tx, ty int) int {
	x, y := tx-g.cx+g.half, ty-g.cy+g.half
	if x < 0 || y < 0 || x >= g.side() || y >= g.side() {
		return -1
	}
	return y*g.side() + x
}

func (g *hamlet) tile(i int) (int, int) {
	return i%g.side() + g.cx - g.half, i/g.side() + g.cy - g.half
}

func (g *hamlet) open(tx, ty int) bool {
	i := g.index(tx, ty)
	return i >= 0 && g.grid[i] != landBlocked
}

// survey looks at the land again when what is known of it is old.
func (w *World) survey(g *hamlet) {
	if g.grid != nil && w.tickCount-g.at < hamletStale {
		return
	}
	n := g.side()
	if g.grid == nil {
		g.grid, g.from = make([]uint8, n*n), make([]int32, n*n)
	}
	g.at = w.tickCount
	for i := range g.grid {
		tx, ty := g.tile(i)
		g.grid[i] = landBlocked
		if tx < 0 || ty < 0 || tx >= w.tmap.WidthTiles() || ty >= w.tmap.HeightTiles() {
			continue
		}
		if t := w.tmap.GetTile(tx, ty); !t.IsSolid() && !t.IsWater() && !t.IsCrop() && t != tilemap.TileSoil {
			g.grid[i] = landFree
		}
	}
	paint := func(minX, minY, maxX, maxY int, how uint8) {
		for ty := max(minY, g.cy-g.half); ty <= min(maxY, g.cy+g.half); ty++ {
			for tx := max(minX, g.cx-g.half); tx <= min(maxX, g.cx+g.half); tx++ {
				if i := g.index(tx, ty); g.grid[i] > how {
					g.grid[i] = how
				}
			}
		}
	}
	for _, h := range w.homes { // nobody walks into someone's home
		paint(h.zone.MinTX, h.zone.MinTY, h.zone.MaxTX, h.zone.MaxTY, landPass)
		x, y := h.corner()
		paint(x, y, x+h.spec().W-1, h.TY, landBlocked)
	}
	for _, v := range w.venues {
		x, y := v.corner()
		paint(x, y, x+venueW-1, v.TY+1, landPass)
	}
	// Only what can be reached from the fire counts.
	g.flood(g.cx, g.cy+1)
	g.free, g.fish = g.free[:0], g.fish[:0]
	for i, k := range g.grid {
		if k != landFree || g.from[i] < 0 {
			continue
		}
		tx, ty := g.tile(i)
		g.free = append(g.free, [2]int{tx, ty})
		if w.tmap.GroundAt(tx, ty+1).IsWater() || w.tmap.GroundAt(tx-1, ty).IsWater() || w.tmap.GroundAt(tx+1, ty).IsWater() {
			g.fish = append(g.fish, [2]int{tx, ty})
		}
	}
}

var eightWays = [...][2]int{{0, 1}, {1, 0}, {0, -1}, {-1, 0}, {1, 1}, {-1, 1}, {1, -1}, {-1, -1}}

// flood leaves in g.from, for each tile, the one it is reached from: itself at
// the start, and -1 where there is no way to.
func (g *hamlet) flood(tx, ty int) {
	for i := range g.from {
		g.from[i] = -1
	}
	start := g.index(tx, ty)
	if start < 0 {
		return
	}
	g.from[start] = int32(start)
	queue := make([]int32, 1, 1024)
	queue[0] = int32(start)
	for k := 0; k < len(queue); k++ {
		x, y := g.tile(int(queue[k]))
		for _, d := range eightWays {
			if !g.open(x+d[0], y+d[1]) || d[0] != 0 && d[1] != 0 && !(g.open(x+d[0], y) && g.open(x, y+d[1])) {
				continue
			}
			if i := g.index(x+d[0], y+d[1]); g.from[i] < 0 {
				g.from[i] = queue[k]
				queue = append(queue, int32(i))
			}
		}
	}
}

// openWays cuts down the trees that keep someone's home apart from the rest of
// the camp, as few as it takes. Nothing that people made is touched.
func (w *World) openWays(g *hamlet) {
	g.grid = nil
	w.survey(g)
	g.flood(g.cx, g.cy+1)
	for _, n := range w.npcs {
		if !n.Here || n.around != g {
			continue
		}
		fx, fy := n.front()
		start := g.index(int(fx)/tilemap.TileSize, int(fy)/tilemap.TileSize)
		if start < 0 || g.from[start] >= 0 {
			continue
		}
		// From the door out, first through what is open and then through trees.
		cost, back := map[int]int{start: 0}, map[int]int{}
		now, later := []int{start}, []int(nil)
		goal := -1
		for goal < 0 && len(now)+len(later) > 0 {
			if len(now) == 0 {
				now, later = later, nil
			}
			at := now[0]
			now = now[1:]
			if g.from[at] >= 0 {
				goal = at
				break
			}
			x, y := g.tile(at)
			for _, d := range eightWays[:4] {
				i := g.index(x+d[0], y+d[1])
				if i < 0 {
					continue
				}
				open, t := g.grid[i] != landBlocked, w.tmap.GetTile(x+d[0], y+d[1])
				if !open && t != tilemap.TileTree && t != tilemap.TileRock {
					continue
				}
				c := cost[at]
				if !open {
					c++
				}
				if was, seen := cost[i]; seen && was <= c {
					continue
				}
				cost[i], back[i] = c, at
				if open {
					now = append(now, i)
				} else {
					later = append(later, i)
				}
			}
		}
		if goal < 0 {
			continue
		}
		for at := goal; at != start; at = back[at] {
			if tx, ty := g.tile(at); g.grid[at] == landBlocked {
				t := w.tmap.GroundAt(tx, ty)
				w.tmap.SetTile(tx, ty, t) // again at every boot
				w.broadcastTileChange(tx, ty, t)
				g.grid[at] = landFree
			}
		}
		g.flood(g.cx, g.cy+1)
	}
	g.grid = nil
}

// clear reports whether one can walk in a straight line between two points.
func (g *hamlet) clear(ax, ay, bx, by float64) bool {
	const half = 9.0
	n := math.Ceil(dist(ax, ay, bx, by) / 8)
	for i := 0.0; i <= n; i++ {
		x, y := ax+(bx-ax)*i/max(n, 1), ay+(by-ay)*i/max(n, 1)
		for _, c := range [...][2]float64{{-half, -half}, {half, -half}, {-half, half}, {half, half}} {
			if !g.open(int(x+c[0])/tilemap.TileSize, int(y+c[1])/tilemap.TileSize) {
				return false
			}
		}
	}
	return true
}

// way finds the points to walk through to get from one place to another. Nil if
// there is no way.
func (w *World) way(g *hamlet, ax, ay, bx, by float64) [][2]float64 {
	w.survey(g)
	if g.clear(ax, ay, bx, by) {
		return [][2]float64{{bx, by}}
	}
	from, to := [2]int{int(ax) / tilemap.TileSize, int(ay) / tilemap.TileSize}, [2]int{int(bx) / tilemap.TileSize, int(by) / tilemap.TileSize}
	if !g.open(to[0], to[1]) || g.index(from[0], from[1]) < 0 {
		return nil
	}
	g.flood(to[0], to[1]) // backwards, so that following it leads there
	at := g.index(from[0], from[1])
	if g.from[at] < 0 {
		return nil
	}
	var steps [][2]float64
	for goal := g.index(to[0], to[1]); at != goal; {
		at = int(g.from[at])
		x, y := tileCenter(g.tile(at))
		steps = append(steps, [2]float64{x, y})
	}
	steps = append(steps, [2]float64{bx, by})
	// Cut the corners where nothing is in the way.
	var out [][2]float64
	x, y := ax, ay
	for i := 0; i < len(steps); {
		far := i
		for j := i + 1; j < len(steps) && j < i+24 && g.clear(x, y, steps[j][0], steps[j][1]); j++ {
			far = j
		}
		x, y = steps[far][0], steps[far][1]
		out = append(out, steps[far])
		i = far + 1
	}
	return out
}

// spot picks a place to go between so many tiles from the fire. The same luck
// gives the same place, while the land doesn't change.
func (g *hamlet) spot(near, far, luck float64) (x, y float64, ok bool) {
	n := len(g.free)
	if n == 0 {
		return 0, 0, false
	}
	for i := range 60 {
		at := g.free[(int(luck*float64(n))+i*7919)%n]
		if d := math.Hypot(float64(at[0]-g.cx), float64(at[1]-g.cy)); d >= near && d <= far {
			x, y = tileCenter(at[0], at[1])
			return x, y, true
		}
	}
	return 0, 0, false
}

// --- Who they are ---

// luck is a number from 0 to 1 that is always the same for someone and
// something, like a day.
func (n *NPC) luck(what string, day int) float64 {
	h := uint64(14695981039346656037)
	mix := func(b byte) { h = (h ^ uint64(b)) * 1099511628211 }
	for i := 0; i < len(what); i++ {
		mix(what[i])
	}
	for _, k := range [...]int{n.ID, day} {
		for i := 0; i < 4; i++ {
			mix(byte(k >> (8 * i)))
		}
	}
	h ^= h >> 29
	h *= 0xbf58476d1ce4e5b9
	h ^= h >> 32
	return float64(h>>11) / (1 << 53)
}

// clockNow is the day, counted from midnight, and the hour with its fraction.
func (w *World) clockNow() (day int, hour float64) {
	return int(w.clock / DayLengthTicks), float64(w.clock%DayLengthTicks) / HourTicks
}

// watches reports whether someone stays up in the night that begins on a day.
func (n *NPC) watches(day int) bool {
	return n.Role == RoleAndroid || n.Role == RoleGuard && (day+int(n.Side))%2 == 0
}

// sleeps is when someone goes to bed and wakes up on a day.
func (w *World) sleeps(n *NPC, day int) (wake, bed float64) {
	wake, bed = 5.3+1.3*n.luck("wake", day), 21+1.7*n.luck("bed", day)
	switch n.Role {
	case RoleKid:
		wake, bed = 6.4+0.5*n.luck("wake", day), 20.2
	case RoleElder:
		wake = 5.2
	case RoleBaker:
		wake, bed = 4.6, 20.6
	case RoleHost:
		wake, bed = 9, 23.8
	case RoleArtist:
		wake, bed = 8.5, 23.4
	}
	return
}

// --- The agenda ---

func (n *NPC) at(what string, x, y float64, do uint8) aim {
	return aim{X: x, Y: y, Do: do, Face: -1, What: what}
}

// byFire is their place around the fire.
func (n *NPC) byFire(what string, do uint8) aim {
	seat, rx, ry := float64(n.Role), 78.0, 62.0
	switch {
	case n.Role == RoleKid:
		seat, rx, ry = 1.5+float64(n.Nth), 52, 42
	case n.Role >= RoleBaker: // in the second row
		seat, rx, ry = float64(n.Role-RoleBaker)*1.7+float64(n.Nth)*0.6+0.4, 112, 90
	case n.Role >= RoleDoctor:
		seat = [...]float64{2.5, 7.5, 0.5, 5.5, 4.5, 8.5, 1.5, 6.5, 3.5, 9.5, 0.25}[n.Role-RoleDoctor] // between the others
	}
	a := math.Pi*0.15 + seat*2*math.Pi/float64(clanRoles)
	x, y := n.Fire[0]+math.Cos(a)*rx, n.Fire[1]+math.Sin(a)*ry
	return aim{X: x, Y: y, Do: do, Face: int8(faceTo(n.Fire[0]-x, n.Fire[1]-y)), What: what}
}

func (n *NPC) home(what string) aim {
	x, y := n.front()
	return aim{X: x, Y: y, In: true, Face: 1, What: what}
}

// byHome is in front of their own home.
func (n *NPC) byHome(what string, do uint8, day int, hour float64) aim {
	x, y := n.front()
	step := int(hour * 2) // moves a little every half an hour
	return aim{X: x + 70*n.luck("dx", day*100+step) - 35, Y: y + 4 + 20*n.luck("dy", day*100+step), Do: do, Face: -1, What: what}
}

// agenda is what someone should be doing now, where there is room for it.
func (w *World) agenda(n *NPC) aim {
	g := n.around
	w.survey(g)
	a := w.plan(n)
	if a.Venue == 0 && !g.open(int(a.X)/tilemap.TileSize, int(a.Y)/tilemap.TileSize) {
		tx, ty := int(a.X)/tilemap.TileSize, int(a.Y)/tilemap.TileSize
		best := math.Inf(1)
		for dy := -4; dy <= 4; dy++ {
			for dx := -4; dx <= 4; dx++ {
				if d := math.Hypot(float64(dx), float64(dy)); d < best && g.open(tx+dx, ty+dy) {
					best = d
					a.X, a.Y = tileCenter(tx+dx, ty+dy)
				}
			}
		}
	}
	return a
}

func (w *World) plan(n *NPC) aim {
	day, hour := w.clockNow()
	wake, bed := w.sleeps(n, day)
	night := day // the one that is going on, or comes next
	if hour < DawnHour {
		night--
	}
	if v := n.shop; v != nil && v.Built {
		if v.openAt(hour) {
			return w.behindCounter(n, v)
		}
	}
	if n.watches(night) && (hour >= 20.5 || hour < DawnHour) {
		return w.watch(n, day, hour)
	}
	if n.Role == RoleGuard && n.watches(day-1) && hour >= DawnHour && hour < 11 {
		return n.home("dormindo depois da vigia")
	}
	if n.Role != RoleAndroid && (hour < wake || hour >= bed) {
		return n.home("dormindo")
	}
	a := w.daily(n, day, hour, wake)
	if a.In || a.Venue != 0 {
		return a
	}
	// Nobody works in a storm, and few like the rain.
	if w.weather == Storm || w.weather == Rain && n.Role != RoleAndroid && n.luck("rain", day*4+int(hour/3)) < 0.62 || w.weather == Snowfall && n.Role == RoleKid && hour < 9 {
		for _, k := range [...]uint8{VenueTavern, VenueBakery, VenueMarket} {
			if n.folk() == 0 && n.luck("shelter", day*24+int(hour)) < 0.5 {
				if v := w.pickVenue(n, k, day, hour); v != nil {
					return w.goIn(n, v, "esperando a chuva passar")
				}
			}
		}
		return n.home("em casa, fugindo da chuva")
	}
	return a
}

// daily is an ordinary day, without what the weather does to it.
func (w *World) daily(n *NPC, day int, hour, wake float64) aim {
	if n.Role == RoleKid {
		return w.childhood(n, day, hour)
	}
	visit := func(what string, chance float64, kinds ...uint8) (aim, bool) {
		if n.folk() == 0 && n.luck(what, day) < chance {
			for _, k := range kinds {
				if v := w.pickVenue(n, k, day, hour); v != nil {
					return w.goIn(n, v, ""), true
				}
			}
		}
		return aim{}, false
	}
	evening := 18.3 + 0.7*n.luck("evening", day)
	switch {
	case hour < wake+0.9 && hour < 9:
		if a, ok := visit("breakfast", 0.6, VenueBakery); ok {
			return a
		}
		return n.byFire("tomando o café da manhã perto do fogo", DoEat)
	case hour >= evening:
		if n.Role != RoleElder || day%5 == 0 {
			if hour < 21.4 {
				if a, ok := visit("show", 0.4, VenueStage); ok {
					return a
				}
			}
			if a, ok := visit("night out", 0.55, VenueTavern); ok {
				return a
			}
		}
		return n.byFire("perto do fogo, conversando", DoSit)
	case hour >= 12 && hour < 13.3:
		if a, ok := visit("lunch", 0.65, VenueTavern, VenueBakery); ok {
			return a
		}
		if n.luck("lunch at", day) < 0.5 {
			return n.byFire("almoçando perto do fogo", DoEat)
		}
		return n.byHome("almoçando em casa", DoEat, day, 12)
	case (day+n.ID)%7 == 6 && n.shop == nil: // a day off
		return w.leisure(n, day, hour)
	case hour >= 16.3:
		return w.leisure(n, day, hour)
	case n.shop != nil: // out of hours
		return w.leisure(n, day, hour)
	}
	return w.workplace(n, day, hour)
}

// leisure is what someone does with a free hour or two.
func (w *World) leisure(n *NPC, day int, hour float64) aim {
	g := n.around
	slot := day*12 + int(hour/2)
	pick := n.luck("leisure", slot)
	if n.folk() == 0 {
		kinds := [...]uint8{VenueMarket, VenueBath, VenueTavern, VenueBakery}
		if i := int(n.luck("which", slot) * 4); pick < 0.42 {
			if v := w.pickVenue(n, kinds[i], day, hour); v != nil {
				return w.goIn(n, v, "")
			}
		}
	}
	switch {
	case pick < 0.55 && len(g.fish) > 0 && n.Role != RoleElder && n.Role != RoleAndroid && w.clans[n.Side].knows(KnowFishing) || n.Role == RoleGatherer && pick < 0.1 && len(g.fish) > 0:
		at := g.fish[int(n.luck("fish", slot)*float64(len(g.fish)))]
		x, y := tileCenter(at[0], at[1])
		face := int8(0)
		switch {
		case w.tmap.GroundAt(at[0], at[1]+1).IsWater():
		case w.tmap.GroundAt(at[0]-1, at[1]).IsWater():
			face = 2
		default:
			face = 3
		}
		return aim{X: x, Y: y, Do: DoFish, Face: face, What: "pescando"}
	case pick < 0.75: // to see someone
		if o := w.neighbor(n, slot); o != nil {
			x, y := o.front()
			return n.at("visitando "+o.name(), x+30, y+6, DoNothing)
		}
	}
	far := float64(g.half) * 0.45
	if n.Role == RoleElder {
		far = 12
	}
	if x, y, ok := g.spot(5, far, n.luck("stroll", day*96+int(hour*4))); ok {
		return n.at("dando um passeio", x, y, DoNothing)
	}
	return n.byHome("descansando em casa", DoSit, day, hour)
}

// neighbor picks someone else of the same place.
func (w *World) neighbor(n *NPC, slot int) *NPC {
	var all []*NPC
	for _, o := range w.npcs {
		if o != n && o.Here && o.around == n.around && o.Role != RoleKid && o.shop == nil {
			all = append(all, o)
		}
	}
	if len(all) == 0 {
		return nil
	}
	return all[int(n.luck("neighbor", slot)*float64(len(all)))]
}

// trades says what each one does for a living.
var trades = [roles]string{
	RoleElder: "contando histórias perto do fogo", RoleHunter: "caçando no mato", RoleGatherer: "colhendo plantas", RoleFarmer: "cuidando da horta",
	RoleTrader: "arrumando a mercadoria", RoleSmith: "batendo o ferro", RoleScribe: "copiando livros", RoleGuard: "fazendo a ronda", RoleCook: "cozinhando perto do fogo",
	RoleScout: "andando pelos arredores", RoleSmithMaster: "na forja", RoleMiner: "quebrando pedra", RoleHealer: "colhendo ervas", RoleWeaver: "tecendo",
	RoleDoctor: "visitando os doentes", RoleInventor: "testando uma invenção", RoleEngineer: "consertando trilhos", RoleForeman: "cuidando das máquinas",
	RoleMechanic: "consertando um motor", RolePilot: "revisando o avião", RoleProgrammer: "programando", RoleAstronomer: "estudando os mapas do céu",
	RoleRobotist: "ajustando um robô", RoleAndroid: "varrendo a aldeia", RoleAstronaut: "treinando",
}

// workplace is where someone works, and at what.
func (w *World) workplace(n *NPC, day int, hour float64) aim {
	g, what := n.around, trades[n.Role]
	half := day*48 + int(hour*2)
	out := func(near, far float64, slot int, do uint8) aim {
		if x, y, ok := g.spot(near, far, n.luck("work", slot)); ok {
			return n.at(what, x, y, do)
		}
		return n.byHome(what, do, day, hour)
	}
	// Whoever is good with their hands helps with what the village is building.
	if v := w.siteOf(n); v != nil && hour < 12 && n.luck("build", day) < 0.7 {
		switch n.Role {
		case RoleHunter, RoleFarmer, RoleSmith, RoleTrader, RoleGuard, RoleEngineer, RoleForeman, RoleMechanic, RoleRobotist, RoleAndroid, RoleInventor:
			x, _ := v.corner()
			px, py := tileCenter(x+int(n.luck("side", day)*venueW), v.TY+1)
			return aim{X: px, Y: py + 4, Do: DoBuild, Face: 1, What: "ajudando na obra"}
		}
	}
	switch n.Role {
	case RoleElder:
		a := n.byFire(what, DoSit)
		return a
	case RoleCook:
		return n.byFire(what, DoWork)
	case RoleHunter:
		if hour < 12 {
			return out(17, float64(g.half)*0.75, half/3, DoWork)
		}
		return n.byHome("limpando a caça", DoSit, day, hour)
	case RoleGatherer, RoleHealer:
		return out(6, float64(g.half)*0.6, half, DoGather)
	case RoleMiner:
		return out(float64(g.half)*0.55, float64(g.half), half/4, DoWork)
	case RoleScout, RoleAstronaut:
		return out(9, float64(g.half)*0.7, half/2, DoNothing)
	case RoleGuard:
		return w.patrol(n, hour, what)
	case RoleDoctor:
		if o := w.neighbor(n, half/2); o != nil {
			x, y := o.front()
			return n.at("visitando "+o.name(), x-26, y+8, DoNothing)
		}
	case RoleAndroid:
		return out(3, 13, half, DoSweep)
	case RoleScribe, RoleProgrammer, RoleAstronomer:
		return n.byHome(what, DoRead, day, hour)
	case RoleTrader, RolePilot, RoleWeaver:
		return n.byHome(what, DoNothing, day, hour)
	}
	return n.byHome(what, DoWork, day, hour)
}

// patrol goes round the edge of the camp, a quarter of an hour at each corner.
func (w *World) patrol(n *NPC, hour float64, what string) aim {
	g := n.around
	i := int(hour * 3)
	a := float64(i) * math.Pi / 4
	x, y, best := n.Fire[0], n.Fire[1]+90, math.Inf(1)
	gx, gy := float64(g.cx)+math.Cos(a)*14, float64(g.cy)+math.Sin(a)*14
	for _, at := range g.free {
		if d := math.Hypot(float64(at[0])-gx, float64(at[1])-gy); d < best {
			best = d
			x, y = tileCenter(at[0], at[1])
		}
	}
	return n.at(what, x, y, DoNothing)
}

// watch is a night awake.
func (w *World) watch(n *NPC, day int, hour float64) aim {
	if n.Role == RoleAndroid {
		slot := day*24 + int(hour)
		if x, y, ok := n.around.spot(4, 14, n.luck("stars", slot)); ok && n.luck("night", slot) < 0.6 {
			return n.at("olhando as estrelas", x, y, DoNothing)
		}
		return n.byHome("pensando na vida", DoRead, day, hour)
	}
	a := w.patrol(n, hour, "de vigia")
	a.Do = DoWatch
	return a
}

// childhood: school in the morning, once there is one, and then play.
func (w *World) childhood(n *NPC, day int, hour float64) aim {
	switch {
	case hour < 8:
		return n.byFire("tomando o café da manhã perto do fogo", DoEat)
	case hour < 12:
		if v := w.pickVenue(n, VenueSchool, day, hour); v != nil && day%7 != 6 {
			return w.goIn(n, v, "na escola")
		}
	case hour < 13:
		return n.byHome("almoçando em casa", DoEat, day, 12)
	case hour >= 18:
		return n.byFire("ouvindo histórias perto do fogo", DoSit)
	}
	if hour >= 15 && hour < 15.8 {
		if v := w.pickVenue(n, VenueBakery, day, hour); v != nil && n.luck("sweet", day) < 0.6 {
			return w.goIn(n, v, "comprando um doce")
		}
	}
	// They run after each other: both go to the same places, one after the other.
	g := n.around
	minute := int(w.clock / 130)
	lead := &NPC{ID: 9000 + int(n.Side)}
	x, y, ok := g.spot(4, 13, lead.luck("tag", minute-n.Nth))
	if !ok {
		return n.byHome("brincando", DoPlay, day, hour)
	}
	return n.at("brincando de pega-pega", x+float64(n.Nth*12), y, DoPlay)
}

// --- In the buildings of the village ---

// behindCounter is the place of whoever keeps a shop.
func (w *World) behindCounter(n *NPC, v *Venue) aim {
	x, y := v.spot(v.spec().keeper)
	do := DoServe
	if v.Kind == VenueStage {
		do = DoPerform
	}
	return aim{X: x, Y: y, Do: do, Venue: v.ID, What: "trabalhando " + v.at(w.eraOfVenue(v))}
}

// goIn takes one of the places of a building, if there is any left.
func (w *World) goIn(n *NPC, v *Venue, what string) aim {
	seat, sits := v.seatFor(n.ID)
	x, y := v.spot(seat.at)
	a := aim{X: x, Y: y, Do: DoNothing, Face: seat.face, Venue: v.ID, What: what}
	if what == "" {
		a.What = v.at(w.eraOfVenue(v))
	}
	if sits {
		a.Do = seat.do
	}
	return a
}

// --- Living it ---

func (w *World) tickNPCs(dt float64) {
	for _, n := range w.npcs {
		if !n.Here {
			continue
		}
		if (w.tickCount+uint64(n.ID))%npcLooks == 0 || n.aim == (aim{}) {
			if a := w.agenda(n); a != n.aim {
				w.setAim(n, a)
			}
		}
		if n.chat != nil && n.chat.holds(n) {
			n.walking = false
			continue
		}
		n.walking = len(n.way) > 0
		if !n.walking {
			if !n.arrived {
				n.arrived = true
				w.getThere(n)
			}
			continue
		}
		n.Inside = false
		speed := npcSpeed
		if n.aim.Do == DoPlay || w.weather.wet() || w.weather == Snowfall {
			speed = npcHurry
		}
		x, y := n.way[0][0], n.way[0][1]
		n.Face = faceTo(x-n.X, y-n.Y)
		if stepTo(&n.X, &n.Y, x, y, speed*dt) {
			n.way = n.way[1:]
		}
	}
	if w.tickCount%npcLooks == 0 {
		w.tickChats()
	}
}

// setAim sends someone to do something else.
func (w *World) setAim(n *NPC, a aim) {
	if n.aim.Venue != 0 && n.aim.Venue != a.Venue {
		if v := w.venues[n.aim.Venue]; v != nil {
			v.leave(n.ID)
		}
	}
	first := n.aim == (aim{})
	n.aim, n.arrived = a, false
	if n.way = w.way(n.around, n.X, n.Y, a.X, a.Y); n.way == nil || first && !w.watched(n.X, n.Y) {
		// The world has just begun, or the way was closed: they are simply there.
		n.way = [][2]float64{{a.X, a.Y}}
		if first || !w.watched(n.X, n.Y) {
			n.X, n.Y = a.X, a.Y
		}
	}
}

// watched reports whether some player could be seeing a point.
func (w *World) watched(x, y float64) bool {
	for _, p := range w.players {
		if near(p.X, p.Y, x, y, 1200) {
			return true
		}
	}
	return false
}

// getThere is when someone gets where they were going.
func (w *World) getThere(n *NPC) {
	n.Inside = n.aim.In
	if n.aim.Face >= 0 {
		n.Face = uint8(n.aim.Face)
	}
	if v := w.venues[n.aim.Venue]; v != nil && v != n.shop {
		w.visit(v, n)
	}
}

// faceTo: 0 down, 1 up, 2 left, 3 right.
func faceTo(dx, dy float64) uint8 {
	if math.Abs(dx) > math.Abs(dy) {
		if dx < 0 {
			return 2
		}
		return 3
	}
	if dy < 0 {
		return 1
	}
	return 0
}

// npcsFor lists the people around a player, when they matter.
func (w *World) npcsFor(p *Player) []proto.NPCState {
	var out []proto.NPCState
	for _, n := range w.npcs {
		if !n.Here || !near(n.X, n.Y, p.X, p.Y, 1800) {
			continue
		}
		s := proto.NPCState{ID: n.ID, X: math.Round(n.X*10) / 10, Y: math.Round(n.Y*10) / 10, Face: n.Face, Inside: n.Inside, Walks: n.walking}
		if !n.walking && (n.chat == nil || n.aim.Do == DoSit || n.aim.Do == DoBathe) {
			s.Do = n.aim.Do
		} else if n.aim.Do == DoPlay || n.aim.Do == DoWatch {
			s.Do = n.aim.Do
		}
		out = append(out, s)
	}
	return out
}

// doing tells where someone is, for whoever is looking for them.
func (n *NPC) doing() string {
	if n.walking && n.aim.Do != DoPlay {
		if n.aim.In {
			return "indo para casa"
		}
		return "a caminho: " + n.aim.What
	}
	return n.aim.What
}

// knock is when a player looks for someone at their home.
func (w *World) knock(p *Player, id int) {
	if id < 1 || id > len(w.npcs) {
		return
	}
	n := w.npcs[id-1]
	x, y := n.front()
	if !n.Here || !near(p.X, p.Y, x, y, talkReach) && !near(p.X, p.Y, n.X, n.Y, 1800) {
		return
	}
	if n.Inside && n.aim.What == "dormindo" {
		w.sendSysMsg(p, fmt.Sprintf("Ninguém atende. %s está dormindo. Volte de manhã.", n.name()))
		return
	}
	if n.Inside && w.weather.wet() { // comes to the door
		w.sendTalk(p, n, "")
		return
	}
	w.sendSysMsg(p, fmt.Sprintf("%s não está em casa: está %s.", n.name(), n.doing()))
	w.send(p, proto.Where{T: proto.TypeWhere, NPC: n.ID})
}

// tryTalk begins a conversation, or tells why nobody answers.
func (w *World) tryTalk(p *Player, id int) {
	n := w.npcNear(p, id)
	if n == nil {
		return
	}
	if n.Inside && n.aim.What == "dormindo" {
		w.sendSysMsg(p, n.name()+" está dormindo. Tente de manhã.")
		return
	}
	if v := n.shop; v != nil && v.Built && n.aim.Venue == v.ID && w.venueNear(p, v.ID) != nil {
		w.sendShop(p, v, "")
		return
	}
	w.sendTalk(p, n, "")
}
