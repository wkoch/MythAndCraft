package game

import (
	"math"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// What the age of print brought: powder, music, a look from afar, doctors and
// public libraries. The balloon and the carriage are in vehicle.go.

// effect shows something that lasts a moment to whoever is around.
func (w *World) effect(kind string, x, y, reach float64, n int) {
	msg := proto.Effect{T: proto.TypeEffect, Kind: kind, X: x, Y: y, N: n}
	for _, p := range w.players {
		if near(p.X, p.Y, x, y, reach) {
			w.send(p, msg)
		}
	}
}

// effectTo is an effect that goes from one point to another.
func (w *World) effectTo(kind string, x, y, x2, y2 float64) {
	msg := proto.Effect{T: proto.TypeEffect, Kind: kind, X: x, Y: y, X2: x2, Y2: y2}
	for _, p := range w.players {
		if near(p.X, p.Y, x, y, effectReach) {
			w.send(p, msg)
		}
	}
}

const effectReach = 1700.0

// How far blows and cries are told about. The client makes them fainter with
// distance (see sound.js).
const blowReach = 1500.0

// handles is what a player strikes with, for the ears: 0 fists, 1 something
// blunt or of stone, 2 a blade.
func (p *Player) handles() int {
	switch bonus := bestTool(p, ToolSword).DamageBonus; {
	case bonus <= 0:
		return 0
	case bonus < 16: // before metal
		return 1
	}
	return 2
}

// --- Powder ---

const (
	fuseTicks   = 70 // 3.5 s to run
	blastTiles  = 3.2
	blastRange  = 140.0
	blastDamage = 260
	blastHurts  = 60 // people
)

type fuse struct {
	At uint64 // clock tick
	By string // player ID
}

// lightKeg sets fire to the fuse of a powder keg.
func (w *World) lightKeg(p *Player, tx, ty int) {
	if !w.canEditTile(p, tx, ty) {
		w.sendSysMsg(p, "Este terreno é de outra pessoa.")
		return
	}
	if w.gentle(p, "Isso machucaria alguém. Você não faz mais essas coisas.") {
		return
	}
	at := [2]int{tx, ty}
	if _, lit := w.fuses[at]; lit {
		return
	}
	w.fuses[at] = fuse{w.after(fuseTicks), p.ID}
	x, y := tileCenter(tx, ty)
	w.effect("fuse", x, y, effectReach, fuseTicks*int(w.cfg.TickRate/time.Millisecond))
	w.sendSysMsg(p, "O pavio está queimando. Corra!")
}

func (w *World) tickFuses(now time.Time) {
	for at, f := range w.fuses {
		if w.clock >= f.At {
			delete(w.fuses, at)
			if w.tmap.GetTile(at[0], at[1]) == tilemap.TileKeg {
				w.explode(at[0], at[1], w.players[f.By], now)
			}
		}
	}
}

// explode breaks the wild things around a keg, whatever tool they ask for,
// and hurts everyone. Nothing that people made is harmed, but other kegs go
// off too. by is who lit it, or nil if they are gone.
func (w *World) explode(tx, ty int, by *Player, now time.Time) {
	w.put(tx, ty, w.tmap.GroundAt(tx, ty))
	x, y := tileCenter(tx, ty)
	w.effect("boom", x, y, effectReach, 0)
	r := int(math.Ceil(blastTiles))
	for by2 := ty - r; by2 <= ty+r; by2++ {
		for bx := tx - r; bx <= tx+r; bx++ {
			if math.Hypot(float64(bx-tx), float64(by2-ty)) > blastTiles || !w.tmap.InBounds(bx, by2) {
				continue
			}
			t := w.tmap.GetTile(bx, by2)
			if t == tilemap.TileKeg {
				at := [2]int{bx, by2}
				if f, lit := w.fuses[at]; !lit || f.At > w.clock+4 {
					id := ""
					if by != nil {
						id = by.ID
					}
					w.fuses[at] = fuse{w.clock + 4, id}
				}
				continue
			}
			days := regrowDays(t)
			if days == 0 || w.tmap.GeneratedAt(bx, by2) != t || (w.zoneAt(bx, by2) != nil || w.tmap.Under(by2)) && (by == nil || !w.canEditTile(by, bx, by2)) {
				continue
			}
			w.growBack(bx, by2, t, days)
			w.put(bx, by2, w.tmap.GroundAt(bx, by2))
			cx, cy := tileCenter(bx, by2)
			w.dropOnGround(dropTable[t], yieldOf(t), cx, cy)
		}
	}
	for _, m := range w.mobList() {
		if d := dist(m.X, m.Y, x, y) - mobTypes[m.Type].Size/2; by != nil && d < blastRange {
			hurt := blastDamage
			if d > blastRange/2 {
				hurt /= 2
			}
			w.hurtMob(by, m, int16(hurt), now)
		}
	}
	for _, p := range w.players {
		if near(p.X, p.Y, x, y, blastRange) && !w.inSafeZone(p.X, p.Y) && !w.flying(p) {
			w.applyMobHit(p, blastHurts)
		}
	}
	w.noise(x, y, now)
}

const noiseReach = 520.0

// noise is what powder makes: prey runs, and at night the beasts come to see.
func (w *World) noise(x, y float64, now time.Time) {
	night := w.dark(x, y)
	for _, m := range w.mobs {
		if !near(m.X, m.Y, x, y, noiseReach) {
			continue
		}
		switch mobTypes[m.Type].Mood {
		case Prey:
			m.Scared = now.Add(6 * time.Second)
		case Hunter:
			if night {
				m.Angry = now.Add(8 * time.Second)
			}
		}
	}
}

const (
	fireworkScares = 460.0
	fireworkTime   = 9 * time.Second
)

// launch sends up a firework. The beasts, but not the dragons, run from it.
func (w *World) launch(p *Player, now time.Time) {
	w.effect("firework", p.X, p.Y, 2*effectReach, mobRNG.Intn(1000))
	for _, m := range w.mobs {
		if s := mobTypes[m.Type]; !s.Bold && near(m.X, m.Y, p.X, p.Y, fireworkScares) {
			m.Spooked, m.SpookX, m.SpookY = now.Add(fireworkTime), p.X, p.Y
			m.Angry = time.Time{}
		}
	}
}

// --- Using the new things ---

const (
	doctorReach = 170.0
	kitHeals    = 250
	spyChunks   = 6
	spyNight    = 3
	spyFlying   = 10
)

// tryUseTool uses something that isn't food. Reports whether it was one.
func (w *World) tryUseTool(p *Player, item ItemID, now time.Time) bool {
	switch item {
	case ItemFirework:
		w.launch(p, now)
		p.take(item, 1)
	case ItemMedKit:
		if !p.knows(KnowSurgery) {
			w.sendSysMsg(p, "Só quem estudou cirurgia sabe usar este estojo.")
			return true
		}
		if !w.feedAround(p, kitHeals, "cuidou de você.") {
			w.sendSysMsg(p, "Ninguém aqui precisa de cuidados.")
			return true
		}
		w.effect("heal", p.X, p.Y, effectReach, 0)
		p.take(item, 1)
	case ItemCake:
		if !w.feedAround(p, consumables[item], "dividiu um bolo com você.") {
			w.sendSysMsg(p, "Ninguém aqui está com fome.")
			return true
		}
		p.take(item, 1)
	case ItemSpyglass:
		w.spy(p)
		return true
	case ItemFiddle:
		if p.PlayUntil > w.clock {
			p.PlayUntil = 0
		} else if !p.aboard() && p.Fishing == nil && p.Sleep == Awake {
			p.PlayUntil = w.after(songTicks)
		}
		return true
	case ItemAntibiotic:
		if !w.takeAntibiotic(p) {
			return true
		}
		p.take(item, 1)
	case ItemPatch:
		if p.PatchUntil > w.clock {
			w.sendSysMsg(p, "O outro adesivo ainda está fazendo efeito.")
			return true
		}
		p.PatchUntil = w.after(patchTicks)
		w.effect("heal", p.X, p.Y, effectReach, 0)
		w.sendSysMsg(p, "O adesivo vai soltando o remédio. A sua energia volta aos poucos por duas horas.")
		p.take(item, 1)
	case ItemNanobots:
		if !w.takeNanobots(p) {
			return true
		}
		p.take(item, 1)
	case ItemPhone:
		w.usePhone(p)
		return true
	case ItemAirTank:
		if !w.useTank(p) {
			return true
		}
		p.take(item, 1)
	case ItemSuit:
		says := "O traje se veste sozinho quando você pisa na Lua. Leve também uns cilindros de ar."
		if w.realmOf(p) == RealmMoon {
			says = "O traje está bem fechado."
			if hint := w.moonHint(p); hint != "" {
				says += " O visor marca um ponto: " + hint
			}
		}
		w.sendSysMsg(p, says)
		return true
	case ItemVaccine:
		if !w.vaccinate(p) {
			return true
		}
	default:
		if v, ok := vehicleOf(item); ok {
			w.ride(p, v)
			return true
		}
		if isGun(item) {
			if w.gentle(p, "Você não precisa mais de armas.") {
				return true
			}
			p.Arm = item
			return true
		}
		return false
	}
	w.sendInventory(p)
	return true
}

// feedAround gives energy to a player and everyone beside them. Reports
// whether anyone needed it.
func (w *World) feedAround(p *Player, n int16, did string) bool {
	any := false
	for _, q := range w.players {
		if q.Away || q.HP <= 0 || q.HP >= q.MaxHP() || !near(p.X, p.Y, q.X, q.Y, doctorReach) {
			continue
		}
		any = true
		q.HP = min(q.MaxHP(), q.HP+n)
		if q != p {
			w.sendSysMsg(q, who(p)+" "+did)
		}
	}
	return any
}

// startMap makes room for what a player will see of the world.
func (w *World) startMap(p *Player) {
	if p.Life.Seen == nil {
		p.Life.Seen = make([]byte, (w.tmap.WidthChunks*w.tmap.HeightChunks+7)/8)
	}
}

// spy looks far away: the map clears, and what is worth finding is found.
func (w *World) spy(p *Player) {
	if k := w.realmOf(p); k != RealmEarth {
		says := "Tudo aqui brilha um pouco. Não é preciso luneta."
		if k == RealmMoon {
			says = "A Terra inteira cabe atrás do seu polegar."
			if hint := w.moonHint(p); hint != "" {
				says += " " + hint
			}
		}
		w.sendSysMsg(p, says)
		return
	}
	if w.offMap(p.Y) {
		w.sendSysMsg(p, "Daqui só se vê pedra.")
		return
	}
	w.startMap(p)
	r := spyChunks
	switch {
	case w.flying(p):
		r = spyFlying
	case w.isNight():
		r = spyNight
	}
	const chunkPx = tilemap.ChunkSize * tilemap.TileSize
	pcx, pcy := int(p.X)/chunkPx, int(p.Y)/chunkPx
	fresh := 0
	for cy := pcy - r; cy <= pcy+r; cy++ {
		for cx := pcx - r; cx <= pcx+r; cx++ {
			i := cy*w.tmap.WidthChunks + cx
			if (cx-pcx)*(cx-pcx)+(cy-pcy)*(cy-pcy) > r*r+1 || !w.tmap.HasChunk(cx, cy) || i/8 >= len(p.Life.Seen) {
				continue
			}
			if p.Life.Seen[i/8]&(1<<(i%8)) == 0 {
				p.Life.Seen[i/8] |= 1 << (i % 8)
				fresh++
			}
		}
	}
	w.findPlaces(p, float64(r*chunkPx))
	if fresh == 0 {
		w.sendSysMsg(p, "Daqui você já conhece tudo o que a luneta alcança.")
		return
	}
	w.drain(p, 1)
	w.send(p, proto.Seen{T: proto.TypeSeen, Seen: p.Life.Seen})
	w.sendSysMsg(p, "A luneta mostrou terras novas. Aperte N para ver o mapa.")
}

// --- Music ---

const (
	songTicks  = 12 * 20
	songReach  = 240.0
	songGives  = 3
	songPerDay = 45 // energy a person gets from music in one day
)

// tickMusic cheers up whoever is around someone playing or a radio. Runs every
// 40 ticks.
func (w *World) tickMusic() {
	for _, q := range w.players {
		if w.playing(q) {
			w.tickTips(q)
		}
		if q.HP <= 0 || q.Away {
			continue
		}
		hears := w.byRadio(q)
		for _, p := range w.players {
			hears = hears || p.PlayUntil > w.clock && near(p.X, p.Y, q.X, q.Y, songReach)
		}
		if !hears {
			continue
		}
		if q.CheerDay != w.Day() {
			q.CheerDay, q.Cheer = w.Day(), 0
		}
		if q.Cheer < songPerDay && q.HP < q.MaxHP() {
			q.Cheer += songGives
			q.HP = min(q.MaxHP(), q.HP+songGives)
		}
	}
}

func (w *World) playing(p *Player) bool { return p.PlayUntil > w.clock }

// --- Libraries ---

const shelfCap = 40

// Shelf is a bookcase anyone can study from. Saved as JSON.
type Shelf struct {
	Owner string
	Books map[KnowID]int
}

func (s *Shelf) total() int {
	n := 0
	for _, c := range s.Books {
		n += c
	}
	return n
}

// shelfNear returns the bookcase on a tile, if a player is by it.
func (w *World) shelfNear(p *Player, tx, ty int) *Shelf {
	if x, y := tileCenter(tx, ty); !near(p.X, p.Y, x, y, MineRange+16) {
		return nil
	}
	return w.shelves[[2]int{tx, ty}]
}

func (w *World) sendShelf(p *Player, tx, ty int) {
	s := w.shelves[[2]int{tx, ty}]
	if s == nil {
		return
	}
	msg := proto.Shelf{T: proto.TypeShelf, TX: tx, TY: ty, Owner: s.Owner, Mine: s.Owner == p.Name && p.Name != "", Books: []proto.ShelfBook{}}
	for i := range knowledge {
		k := &knowledge[i]
		if n := s.Books[k.ID]; n > 0 {
			msg.Books = append(msg.Books, proto.ShelfBook{Know: uint8(k.ID), N: n, Known: p.knows(k.ID), Ready: p.knows(KnowReading) && p.canLearn(k.ID)})
		}
	}
	w.send(p, msg)
}

// shelfAsk puts a book in a bookcase, takes it back or studies it right there.
func (w *World) shelfAsk(p *Player, kind string, tx, ty int, id KnowID) {
	s, k := w.shelfNear(p, tx, ty), knowByID[id]
	if s == nil || k == nil {
		return
	}
	switch kind {
	case proto.TypeShelfPut:
		if p.Inventory[bookOf(id)] == 0 {
			return
		}
		if s.total() >= shelfCap {
			w.sendSysMsg(p, "Esta estante está cheia.")
			return
		}
		p.take(bookOf(id), 1)
		s.Books[id]++
		if s.Owner != p.Name {
			w.tellOwner(s, who(p)+" deixou um livro na sua estante: "+k.Name+".")
		}
	case proto.TypeShelfTake:
		if s.Owner != p.Name || p.Name == "" || s.Books[id] == 0 {
			return
		}
		if p.room(bookOf(id)) == 0 {
			w.sendSysMsg(p, "Sua bolsa está cheia.")
			return
		}
		if s.Books[id]--; s.Books[id] <= 0 {
			delete(s.Books, id)
		}
		p.Inventory[bookOf(id)]++
	case proto.TypeShelfStudy:
		if s.Books[id] == 0 {
			return
		}
		knew := p.knows(id)
		if w.tryStudy(p, k); !knew && p.knows(id) && s.Owner != p.Name {
			w.tellOwner(s, who(p)+" aprendeu "+k.Name+" na sua estante.")
		}
		w.sendShelf(p, tx, ty)
		return
	}
	w.save("shelf", spotKey(tx, ty), s)
	w.sendInventory(p)
	w.sendShelf(p, tx, ty)
	w.savePlayer(p)
}

func (w *World) tellOwner(s *Shelf, text string) {
	for _, q := range w.players {
		if q.Name == s.Owner {
			w.sendSysMsg(q, text)
		}
	}
}
