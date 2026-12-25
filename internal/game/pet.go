package game

import (
	"fmt"
	"math"
	"time"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Pets. A pup or a stray cat shows up now and then; whoever feeds it wins a
// friend. A dog goes along, warns of beasts, and helps to hunt and to fight. A
// cat keeps the rats off the field. Either can be told to stay at home. Nothing
// hurts them, and they never leave.

// Pet kinds. Stable on the wire and in the save.
const (
	PetDog = 1
	PetCat = 2
)

const (
	petsEach = 4
	petCoats = 6 // see Art.DOG_COATS
	petLoves = 100
	petSize  = 12.0

	petPatHours = 3 // between caresses that count
	petPat      = 4
	petFeed     = 6
	petFond     = 40 // from here on they bring presents
	petLoses    = 520.0
	petWaits    = 110.0 // it stops for something only while its owner is this close

	dogGuards = 270.0 // beasts this close to its owner
	dogWarns  = 540.0
	dogRuns   = 235.0
	dogBites  = 800 * ms
	catRuns   = 225.0
	catReach  = 26 * tilemap.TileSize // rats this close to a cat
)

// How a pet is. Stable on the wire.
const (
	PetStands = 0
	PetSits   = 1
	PetSleeps = 2
	PetAlert  = 3
)

// What is asked of a pet. Stable on the wire.
const (
	PetAskPat  = 1
	PetAskOpen = 2
	PetAskFeed = 3
	PetAskStay = 4 // Count is 1 to stay at home and 0 to come along
	PetAskName = 5
)

// Pet is saved as JSON.
type Pet struct {
	ID    int
	Owner string
	Kind  uint8
	Coat  uint8
	Name  string
	Love  int  // up to petLoves
	Stays bool `json:",omitempty"`
	X, Y  float64
	Fed   int    `json:",omitempty"` // last day it ate
	Pat   uint64 `json:",omitempty"` // clock tick from which a caress counts again

	how     uint8
	hidden  bool
	along   bool // out with its owner, and not at home
	side    int  // which of the eight places around its owner it has
	prey    uint32
	scanAt  time.Time
	hitAt   time.Time
	barkAt  time.Time
	still   time.Time // since when it hasn't had where to go
	stuck   int
	tx, ty  float64 // where it is strolling to
	pauseTo time.Time

	caughtDay int // last day its owner heard of a rat
}

type petKind struct {
	Names [2][]string // by side
	Eats  []ItemID    // what it likes, the simplest first
	Food  string
	Finds []ItemCount
	Says  []string // to those who understand animals
}

var petKinds = [...]petKind{
	{},
	{[2][]string{{"Rex", "Bidu", "Thor", "Pipoca", "Farofa", "Mel", "Lobo", "Paçoca"}, {"Hachi", "Taro", "Yuki", "Momo", "Kuro", "Sora", "Mochi", "Riku"}},
		[]ItemID{ItemBone, ItemMeat, ItemRoast}, "carne ou um osso",
		[]ItemCount{{ItemBone, 2}, {ItemFlint, 2}, {ItemTwig, 5}, {ItemHide, 1}, {ItemCoal, 2}, {ItemCopperOre, 2}, {ItemTinOre, 1}},
		[]string{"Você voltou! Eu sabia. Eu disse para todo mundo.", "Eu cuido de você enquanto você cuida do resto.", "Aquele cheiro ali? História longa. Depois eu conto.", "Se vier uma fera, fique atrás de mim. Eu sou enorme."}},
	{[2][]string{{"Mimi", "Bigode", "Frida", "Fumaça", "Nina", "Tigre", "Amora", "Café"}, {"Tama", "Neko", "Hana", "Kiki", "Sakura", "Azuki", "Shiro", "Tora"}},
		[]ItemID{ItemLambari, ItemTilapia, ItemMeat, ItemTrout, ItemTraira, ItemMilk, ItemFriedFish, ItemRoast}, "peixe, leite ou carne",
		[]ItemCount{{ItemFeather, 3}, {ItemLambari, 1}, {ItemHerb, 2}, {ItemMushroom, 2}, {ItemFiber, 4}, {ItemWheatSeed, 3}},
		[]string{"A casa é minha. Você pode ficar.", "Contei os ratos desta noite. Não sobrou nenhum para contar.", "Aí. Um pouco mais para a esquerda. Isso.", "Eu não estava esperando você. Eu só estava virado para a porta."}},
}

func (k *petKind) treat(p *Player) ItemID {
	for _, id := range k.Eats {
		if p.Inventory[id] > 0 {
			return id
		}
	}
	return ItemNone
}

// strays are the wild ones that become pets.
var strays = map[MobType]uint8{MobPup: PetDog, MobStray: PetCat}

const strayMeals = 3

// harmless creatures can't be hit by anyone.
func harmless(t MobType) bool { return strays[t] != 0 }

// strayCoat is the coat of a stray. The client works it out too.
func strayCoat(id uint32) uint8 { return uint8(id % petCoats) }

func (w *World) petsOf(name string) []*Pet {
	var out []*Pet
	for _, a := range w.pets {
		if a.Owner == name && name != "" {
			out = append(out, a)
		}
	}
	return out
}

func (w *World) hasPet(name string, kind uint8) bool {
	for _, a := range w.petsOf(name) {
		if a.Kind == kind {
			return true
		}
	}
	return false
}

func (w *World) savePet(a *Pet) { w.save("pet", spotKey(a.ID, 0), a) }

// --- Strays ---

// tickStrays brings one near whoever has no dog, or has a home and no cat.
// Runs every MobSpawnInterval.
func (w *World) tickStrays() {
	if w.isNight() {
		return
	}
	for _, p := range w.players {
		if p.Name == "" || p.Away || w.offMap(p.Y) || p.aboard() || len(w.petsOf(p.Name)) >= petsEach || mobRNG.Float64() >= 0.022 {
			continue
		}
		h := w.homeOf(p.Name)
		kind := MobPup
		if h != nil && (w.hasPet(p.Name, PetDog) || mobRNG.Intn(2) == 0) {
			kind = MobStray
		}
		if w.hasPet(p.Name, strays[kind]) && mobRNG.Intn(12) > 0 { // a second one is a rarer sight
			continue
		}
		x, y := p.X, p.Y
		if kind == MobStray {
			if hx, hy := tileCenter(h.TX, h.TY); near(p.X, p.Y, hx, hy, 1200) {
				x, y = hx, hy
			} else {
				continue
			}
		}
		crowd := false
		for _, m := range w.mobs {
			crowd = crowd || harmless(m.Type) && near(m.X, m.Y, p.X, p.Y, 1700)
		}
		if crowd {
			continue
		}
		for tries := 0; tries < 12; tries++ {
			a, d := mobRNG.Float64()*2*math.Pi, 440+mobRNG.Float64()*140
			sx, sy := x+math.Cos(a)*d, y+math.Sin(a)*d*0.8
			if !near(sx, sy, p.X, p.Y, 380) && !tilemap.SolidAt(w.tmap, sx, sy, 26, 26) && !w.inSafeZone(sx, sy) && !w.offMap(sy) && w.tmap.InBounds(int(sx)/tilemap.TileSize, int(sy)/tilemap.TileSize) {
				w.addMob(kind, sx, sy)
				break
			}
		}
	}
}

// tickStray moves one: it follows the smell of what it likes, but not too close.
func (w *World) tickStray(m *Mob, spec MobTypeSpec, dt float64) bool {
	k := &petKinds[strays[m.Type]]
	var who *Player
	best := 560.0
	for _, p := range w.players {
		if d := dist(p.X, p.Y, m.X, m.Y); d < best && !p.Away && !p.aboard() && p.Name != "" && (k.treat(p) != ItemNone || m.Fed > 0) {
			best, who = d, p
		}
	}
	if who == nil {
		return false
	}
	if stop := 104.0 - 24*float64(m.Fed); best > stop {
		step := math.Min(spec.Speed*dt*0.75, best-stop)
		w.moveMob(m, spec, (who.X-m.X)/best*step, (who.Y-m.Y)/best*step)
	}
	m.OriginX, m.OriginY = m.X, m.Y
	return true
}

// feedStray offers food to a stray. Reports whether there was one on the tile.
func (w *World) feedStray(p *Player, tx, ty int, now time.Time) bool {
	cx, cy := tileCenter(tx, ty)
	for id, m := range w.mobs {
		if !harmless(m.Type) || !near(m.X, m.Y, cx, cy, 34) {
			continue
		}
		kind := strays[m.Type]
		k := &petKinds[kind]
		if p.Name == "" {
			w.sendSysMsg(p, "Entre com uma conta para ter um bichinho.")
			return true
		}
		if len(w.petsOf(p.Name)) >= petsEach {
			w.sendSysMsg(p, "Sua turma já está grande. Este vai encontrar outra pessoa.")
			return true
		}
		eats := k.treat(p)
		if eats == ItemNone {
			w.sendSysMsg(p, [...]string{"", "O filhote olha para você e abana o rabo. Ele aceitaria ", "O gato olha para você de longe. Ele aceitaria "}[kind]+k.Food+".")
			return true
		}
		p.take(eats, 1)
		w.sendInventory(p)
		w.effect("love", m.X, m.Y, effectReach, 0)
		if m.Fed++; m.Fed < strayMeals {
			w.sendSysMsg(p, [...]string{"", "Ele come e lambe a sua mão. Quer mais!", "Ele come devagar, sem tirar os olhos de você. Quer mais!"}[kind])
			return true
		}
		delete(w.mobs, id)
		w.adopt(p, kind, strayCoat(id), m.X, m.Y)
		w.did(p, didTame, 1)
		return true
	}
	return false
}

// adopt gives a player a new friend.
func (w *World) adopt(p *Player, kind, coat uint8, x, y float64) *Pet {
	names := petKinds[kind].Names[p.Life.Side]
	name := names[mobRNG.Intn(len(names))]
	for tries := 0; tries < 20; tries++ { // two with the same name would be confusing
		taken := false
		for _, a := range w.petsOf(p.Name) {
			taken = taken || a.Name == name
		}
		if !taken {
			break
		}
		name = names[mobRNG.Intn(len(names))]
	}
	w.nextPet++
	a := &Pet{ID: w.nextPet, Owner: p.Name, Kind: kind, Coat: coat, Name: name, Love: 12, X: x, Y: y, Fed: w.Day()}
	w.pets[a.ID] = a
	w.savePet(a)
	if kind == PetDog {
		w.effect("bark", x, y, effectReach, 0)
		w.sendSysMsg(p, name+" agora é seu cachorro! Ele vai com você, avisa quando há feras por perto e ajuda a caçar.")
	} else {
		w.effect("meow", x, y, effectReach, 0)
		w.sendSysMsg(p, name+" agora é seu gato! Deixe-o em casa e nenhum rato chega perto da sua plantação.")
	}
	return a
}

// --- What people do with them ---

func (w *World) askPet(p *Player, id, what, count int, text string) {
	a := w.pets[id]
	if a == nil || a.hidden || !near(p.X, p.Y, a.X, a.Y, 130) || p.Sleep != Awake || p.aboard() {
		return
	}
	mine := a.Owner == p.Name && p.Name != ""
	if what == PetAskPat {
		w.effect("love", a.X, a.Y, effectReach, 0)
		w.effect([...]string{"", "bark", "purr"}[a.Kind], a.X, a.Y, 500, 1)
		a.how, a.pauseTo = PetSits, time.Now().Add(2500*ms)
		if w.clock >= a.Pat {
			a.Pat = w.after(petPatHours * HourTicks)
			a.Love = min(petLoves, a.Love+petPat)
			p.HP = min(p.MaxHP(), p.HP+3) // it does people good too
			w.savePet(a)
		}
		return
	}
	if !mine {
		return
	}
	switch what {
	case PetAskFeed:
		eats := petKinds[a.Kind].treat(p)
		switch {
		case a.Fed >= w.Day():
			w.sendSysMsg(p, a.Name+" já comeu hoje.")
		case eats == ItemNone:
			w.sendSysMsg(p, a.Name+" gosta de "+petKinds[a.Kind].Food+".")
		default:
			p.take(eats, 1)
			w.sendInventory(p)
			w.feedPet(a)
		}
	case PetAskStay:
		if count == 1 && w.homeOf(p.Name) == nil {
			w.sendSysMsg(p, "Vocês ainda não têm uma casa.")
			break
		}
		a.Stays, a.prey, a.tx = count == 1, 0, 0
		w.savePet(a)
	case PetAskName:
		if name := []rune(sanitizeChat(text)); len(name) > 0 {
			a.Name = string(name[:min(len(name), nameMax)])
			w.savePet(a)
		}
	}
	w.sendPet(p, a)
}

func (w *World) feedPet(a *Pet) {
	a.Fed = w.Day()
	a.Love = min(petLoves, a.Love+petFeed)
	w.effect("love", a.X, a.Y, effectReach, 0)
	w.savePet(a)
}

func (w *World) sendPet(p *Player, a *Pet) {
	msg := proto.Pet{T: proto.TypePet, ID: a.ID, Kind: a.Kind, Coat: a.Coat, Name: a.Name, Love: a.Love, Stays: a.Stays, Fed: a.Fed >= w.Day(), Bite: int(w.bite(a, p))}
	if says := petKinds[a.Kind].Says; p.shines() {
		msg.Says = says[(a.ID+w.Day())%len(says)]
	}
	for _, id := range petKinds[a.Kind].Eats {
		msg.Eats = append(msg.Eats, uint16(id))
	}
	w.send(p, msg)
}

// dogBite is the N of the effect of a dog that bites. Creatures send their type.
const dogBite = 100

// bite is what a dog's takes from a beast: more with trust, with a full belly and
// with what its owner knows.
func (w *World) bite(a *Pet, owner *Player) int16 {
	if a.Kind != PetDog {
		return 0
	}
	n := 4 + a.Love/8 + 2*owner.era()
	if a.Fed < w.Day() {
		n = n * 2 / 3
	}
	return int16(n)
}

// --- Their life ---

func (w *World) tickPets(dt float64, now time.Time) {
	for _, a := range w.pets {
		w.tickPet(a, dt, now)
	}
}

// inside reports whether someone travels in something a pet rides too.
func (p *Player) inside() bool {
	switch p.Vehicle {
	case VehicleNone, VehicleHorse, VehicleSteed, VehicleBicycle:
		return false
	}
	return true
}

func (w *World) tickPet(a *Pet, dt float64, now time.Time) {
	owner, h := w.byName(a.Owner), w.homeOf(a.Owner)
	comes := owner != nil && !a.Stays && w.realmOf(owner) == RealmEarth
	was := a.hidden
	a.hidden, a.along = false, comes
	switch {
	case comes && owner.inside():
		a.hidden, a.prey, a.X, a.Y = true, 0, owner.X, owner.Y
		return
	case comes && was:
		a.X, a.Y = w.freeSpotNear(owner.X, owner.Y)
	case !comes && h == nil:
		a.hidden = true // waiting for its owner somewhere
		return
	}
	hx, hy := 0.0, 0.0
	if h != nil {
		hx, hy = tileCenter(h.TX, h.TY+2)
	}
	if !comes && !near(a.X, a.Y, hx, hy, 1600) {
		a.X, a.Y = w.freeSpotNear(hx, hy)
	}
	if now.After(a.scanAt) {
		a.scanAt = now.Add(300 * ms)
		w.petLooks(a, owner, h, comes, now)
	}
	if m := w.mobs[a.prey]; m != nil {
		w.petHunts(a, m, owner, dt, now)
		return
	}
	a.prey = 0
	if now.Before(a.pauseTo) && !(comes && !near(a.X, a.Y, owner.X, owner.Y, petWaits)) {
		return
	}
	// Each keeps its own place around its owner, or strolls around home.
	x, y, speed := hx, hy, 70.0
	if comes {
		x, y = w.petPlace(a, owner)
		speed = math.Max(120, w.speedOf(owner)*1.12)
		if d := dist(a.X, a.Y, owner.X, owner.Y); d > petLoses || a.stuck > 24 {
			a.X, a.Y = w.freeSpotNear(owner.X, owner.Y)
			a.stuck = 0
		} else if d < 88 && a.how != PetStands && !tilemap.Hits(w.tmap.IsSolid, a.X, a.Y, petSize, petSize) { // close enough: only gets up when they leave
			return
		}
	} else {
		if a.tx == 0 || near(a.X, a.Y, a.tx, a.ty, 6) || a.stuck > 16 {
			r := 56.0
			if a.Kind == PetCat {
				r = 150
			}
			for range 8 { // not to lie down inside a tree
				a.tx, a.ty = hx+(mobRNG.Float64()*2-1)*r, hy+mobRNG.Float64()*r*0.7
				if !tilemap.Hits(w.tmap.IsSolid, a.tx, a.ty, petSize, petSize) {
					break
				}
			}
			a.stuck = 0
			a.how, a.pauseTo = PetSits, now.Add(time.Duration(3+mobRNG.Intn(9))*time.Second)
			if w.isNight() && a.Kind == PetDog {
				a.how, a.pauseTo = PetSleeps, now.Add(20*time.Second)
			}
			return
		}
		x, y = a.tx, a.ty
	}
	if w.petGoes(a, x, y, speed, dt) {
		if a.how == PetStands && a.still.IsZero() {
			a.still = now
		}
		if comes && now.Sub(a.still) > 1500*ms {
			a.how = PetSits
			if owner.Sleep != Awake {
				a.how = PetSleeps
			}
		}
		return
	}
	a.how, a.still = PetStands, time.Time{}
}

// petStops says what is in a pet's way: walls, fences and water. Rocks, trees and
// bushes aren't, or it would be left behind at every wood.
func (w *World) petStops(tx, ty int) bool {
	t := w.tmap.GetTile(tx, ty)
	return t.IsSolid() && !t.IsBoulder() && t != tilemap.TileTree && t != tilemap.TileBush && t != tilemap.TileBushBare
}

// petPlace is where a pet stays around its owner. Each has its own side, and goes
// to the next one when there is something there or a wall in between.
func (w *World) petPlace(a *Pet, owner *Player) (x, y float64) {
	for turn := range 8 {
		side := (a.side + turn) % 8 // the one it has, while it can
		s, c := math.Sincos(float64(a.ID)*2.4 + float64(side)*math.Pi/4)
		dx, dy := c*46, s*30+8
		free := !tilemap.Hits(w.tmap.IsSolid, owner.X+dx, owner.Y+dy, petSize, petSize)
		for i := 1; i <= 4 && free; i++ {
			k := float64(i) / 5
			free = !tilemap.Hits(w.petStops, owner.X+dx*k, owner.Y+dy*k, 1, 1)
		}
		if free {
			a.side = side
			return owner.X + dx, owner.Y + dy
		}
	}
	return owner.X, owner.Y
}

// petGoes takes a step. Reports whether it is there.
func (w *World) petGoes(a *Pet, x, y, speed, dt float64) bool {
	d := dist(a.X, a.Y, x, y)
	if d < 5 {
		return true
	}
	step := math.Min(d, speed*dt)
	ox, oy := a.X, a.Y
	a.X, a.Y = tilemap.MoveIn(w.petStops, a.X, a.Y, petSize, petSize, (x-a.X)/d*step, (y-a.Y)/d*step)
	if dist(ox, oy, a.X, a.Y) < step*0.35 {
		a.stuck++
	} else if a.stuck > 0 {
		a.stuck--
	}
	return false
}

// petLooks finds what a pet should go after.
func (w *World) petLooks(a *Pet, owner *Player, h *Home, comes bool, now time.Time) {
	if a.Kind == PetCat {
		if m := w.mobs[a.prey]; m != nil {
			return
		}
		best := float64(catReach)
		for _, m := range w.mobs {
			if d := dist(a.X, a.Y, m.X, m.Y); m.Type == MobRat && d < best {
				best, a.prey = d, m.ID
			}
		}
		return
	}
	if owner != nil && (owner.shines() || owner.Away) {
		a.prey = 0
		return
	}
	cx, cy, reach := a.X, a.Y, dogGuards
	if comes {
		cx, cy = owner.X, owner.Y
		if m := w.mobs[owner.quarry]; m != nil && now.Before(owner.quarryUntil) && near(m.X, m.Y, cx, cy, 460) {
			w.dogChases(a, m, now)
			return
		}
	} else if owner == nil {
		return
	}
	if m := w.mobs[a.prey]; m != nil && near(m.X, m.Y, cx, cy, reach+160) {
		return
	}
	a.prey = 0
	var found, far *Mob
	best, away := reach, dogWarns
	for _, m := range w.mobs {
		if mobTypes[m.Type].Mood != Hunter && !now.Before(m.Angry) || !huntable(m.Type) || w.offMap(m.Y) != w.offMap(a.Y) {
			continue
		}
		d := dist(m.X, m.Y, cx, cy)
		if !comes && h.zone.contains(int(m.X)/tilemap.TileSize, int(m.Y)/tilemap.TileSize) {
			d = 0 // on its land
		}
		if d < best {
			best, found = d, m
		}
		if d < away {
			away, far = d, m
		}
	}
	switch {
	case found != nil:
		w.dogChases(a, found, now)
	case far != nil && comes && now.After(a.barkAt):
		a.barkAt = now.Add(14 * time.Second)
		a.how, a.pauseTo = PetAlert, now.Add(1800*ms)
		w.effect("bark", a.X, a.Y, 900, 0)
	}
}

func (w *World) dogChases(a *Pet, m *Mob, now time.Time) {
	if a.prey == m.ID {
		return
	}
	a.prey, a.how, a.pauseTo = m.ID, PetStands, time.Time{}
	if now.After(a.barkAt) {
		a.barkAt = now.Add(5 * time.Second)
		w.effect("bark", a.X, a.Y, 900, 0)
	}
}

// petHunts runs after a creature and bites it.
func (w *World) petHunts(a *Pet, m *Mob, owner *Player, dt float64, now time.Time) {
	a.how = PetStands
	speed := dogRuns
	if a.Kind == PetCat {
		speed = catRuns
	}
	if d := dist(a.X, a.Y, m.X, m.Y); d > mobTypes[m.Type].Size/2+16 {
		w.petGoes(a, m.X, m.Y, speed, dt)
		if a.stuck > 30 {
			a.prey, a.stuck = 0, 0
		}
		return
	}
	if a.Kind == PetCat {
		delete(w.mobs, m.ID)
		a.prey, a.pauseTo, a.how = 0, now.Add(3*time.Second), PetSits
		w.effect("meow", a.X, a.Y, 700, 0)
		if owner != nil && a.caughtDay != w.Day() {
			a.caughtDay = w.Day()
			w.sendSysMsg(owner, a.Name+" pegou um rato que ia roer a plantação.")
		}
		return
	}
	if now.Before(a.hitAt) || owner == nil {
		return
	}
	a.hitAt = now.Add(dogBites)
	m.Stunned = now.Add(260 * ms) // it holds on for a moment
	if mobTypes[m.Type].Mood == Prey {
		m.Stunned = now.Add(520 * ms)
	}
	w.effect("claw", a.X, a.Y, blowReach, dogBite)
	if w.woundMob(m, w.bite(a, owner)) {
		w.beaten(owner, m)
	}
}

// petMorning runs at each dawn: those who are fond of someone bring presents.
func (w *World) petMorning() {
	for _, a := range w.pets {
		p := w.byName(a.Owner)
		if p == nil || p.Away || a.hidden || a.Love < petFond || mobRNG.Intn(100) >= 30+a.Love/4 || !near(p.X, p.Y, a.X, a.Y, 1400) {
			continue
		}
		finds := petKinds[a.Kind].Finds
		n := len(finds)
		if a.Kind == PetDog && !p.knows(KnowCopper) { // ores mean nothing yet
			n -= 3
		}
		f := finds[mobRNG.Intn(n)]
		w.dropOnGround(f.Item, f.Count, a.X, a.Y+10)
		w.sendSysMsg(p, fmt.Sprintf("%s trouxe um presente para você!", a.Name))
	}
}

func (w *World) visiblePets(p *Player) []proto.PetState {
	var out []proto.PetState
	for _, a := range w.pets {
		if a.hidden || !near(a.X, a.Y, p.X, p.Y, 1500) {
			continue
		}
		out = append(out, proto.PetState{ID: a.ID, Kind: a.Kind, Coat: a.Coat, Name: a.Name, X: math.Round(a.X*10) / 10, Y: math.Round(a.Y*10) / 10,
			How: a.how, Mine: a.Owner == p.Name && p.Name != "", Along: a.along})
	}
	return out
}

// --- Rats ---

const (
	ratsMost    = 3 // around one home
	ratCrops    = 5 // a smaller field doesn't draw them
	ratNibbles  = 14 * time.Second
	ratBites    = 2 // plants each one spoils before leaving
	ratsAtNight = 0.05
	ratsByDay   = 0.012
)

// tickRats lets them into fields that no cat minds, and only while the owner is
// around: nobody comes back to a field that was eaten. Runs every
// MobSpawnInterval.
func (w *World) tickRats() {
	chance := ratsByDay
	if w.isNight() {
		chance = ratsAtNight
	}
	for _, p := range w.players {
		h := w.homeOf(p.Name)
		if h == nil || p.Away || h.Level >= levelSmart || w.weather.wet() || !near(p.X, p.Y, float64(h.TX*tilemap.TileSize), float64(h.TY*tilemap.TileSize), 1100) || mobRNG.Float64() >= chance {
			continue
		}
		var plants [][2]int
		for at := range w.crops {
			if h.zone.contains(at.TX, at.TY) {
				plants = append(plants, [2]int{at.TX, at.TY})
			}
		}
		if len(plants) < ratCrops || w.catMinds(h) && mobRNG.Intn(4) > 0 {
			continue
		}
		rats := 0
		for _, m := range w.mobs {
			if m.Type == MobRat && near(m.X, m.Y, float64(h.TX*tilemap.TileSize), float64(h.TY*tilemap.TileSize), 1100) {
				rats++
			}
		}
		if rats >= ratsMost {
			continue
		}
		at := plants[mobRNG.Intn(len(plants))]
		cx, cy := tileCenter(at[0], at[1])
		for tries := 0; tries < 10; tries++ {
			a := mobRNG.Float64() * 2 * math.Pi
			x, y := cx+math.Cos(a)*230, cy+math.Sin(a)*200
			if !near(x, y, p.X, p.Y, 150) && !tilemap.SolidAt(w.tmap, x, y, 20, 20) && !w.offMap(y) {
				w.addMob(MobRat, x, y)
				break
			}
		}
	}
}

// catMinds reports whether a cat looks after a home's land.
func (w *World) catMinds(h *Home) bool {
	for _, a := range w.petsOf(h.Owner) {
		if a.Kind == PetCat && !a.hidden && h.zone.contains(int(a.X)/tilemap.TileSize, int(a.Y)/tilemap.TileSize) {
			return true
		}
	}
	return false
}

// tickRat goes from plant to plant. One that is nibbled falls behind, but lives.
func (w *World) tickRat(m *Mob, spec MobTypeSpec, dt float64, now time.Time) {
	for _, p := range w.players {
		if d := dist(p.X, p.Y, m.X, m.Y); d < spec.AggroRange && !p.Away && !p.shines() {
			d = math.Max(1, d)
			w.flee(m, spec, (m.X-p.X)/d, (m.Y-p.Y)/d, dt)
			m.eatAt = time.Time{}
			return
		}
	}
	c := w.crops[CropKey{m.plant[0], m.plant[1]}]
	if c == nil || c.Grown == 0 {
		m.eatAt = time.Time{}
		best, found := 900.0, false
		for at, q := range w.crops {
			x, y := tileCenter(at.TX, at.TY)
			if d := dist(m.X, m.Y, x, y); q.Grown > 0 && d < best && m.last != [2]int{at.TX, at.TY} && w.zoneAt(at.TX, at.TY) != nil {
				best, found, m.plant = d, true, [2]int{at.TX, at.TY}
			}
		}
		if !found {
			delete(w.mobs, m.ID)
		}
		return
	}
	x, y := tileCenter(m.plant[0], m.plant[1])
	if d := dist(m.X, m.Y, x, y); d > 9 {
		step := math.Min(d, spec.Speed*dt*0.6)
		ox, oy := m.X, m.Y
		w.moveMob(m, spec, (x-m.X)/d*step, (y-m.Y)/d*step)
		if dist(ox, oy, m.X, m.Y) < step*0.2 {
			if m.Fed++; m.Fed > 60 { // walled off: it gives up
				delete(w.mobs, m.ID)
			}
		}
		return
	}
	if m.eatAt.IsZero() {
		m.eatAt = now.Add(ratNibbles)
		if z := w.zoneAt(m.plant[0], m.plant[1]); z != nil {
			if p := w.byName(z.Owner); p != nil && p.ratDay != w.Day() {
				p.ratDay = w.Day()
				says := "Ratos na plantação! Chegue perto para espantar."
				if !w.hasPet(p.Name, PetCat) {
					says += " Um gato daria conta deles."
				}
				w.sendSysMsg(p, says)
			}
		}
		return
	}
	if now.Before(m.eatAt) {
		return
	}
	c.Grown = max(0, c.Grown-c.kind().Grow/3)
	w.showCrop(CropKey{m.plant[0], m.plant[1]}, c)
	m.last, m.plant, m.eatAt = m.plant, [2]int{}, time.Time{}
	if m.eaten++; m.eaten >= ratBites {
		delete(w.mobs, m.ID)
	}
}
