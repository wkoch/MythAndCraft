package game

import (
	"math"
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Input is the last movement + action state received from a client.
type Input struct {
	Seq                   uint32
	Up, Down, Left, Right bool

	Mine         bool
	MineX, MineY int

	AimX, AimY int // walks at any angle, 1000 at full speed; if 0, the keys count
}

const fullAim = 1000

// heading is where the input goes, as a part of the speed: never more than 1.
// The client works it out the same way, to the last digit.
func (in Input) heading() (dx, dy float64) {
	if in.AimX != 0 || in.AimY != 0 {
		dx, dy = float64(in.AimX), float64(in.AimY)
		long := max(fullAim, math.Sqrt(dx*dx+dy*dy))
		return dx / long, dy / long
	}
	if in.Left {
		dx--
	}
	if in.Right {
		dx++
	}
	if in.Up {
		dy--
	}
	if in.Down {
		dy++
	}
	if dx != 0 && dy != 0 {
		dx /= math.Sqrt2
		dy /= math.Sqrt2
	}
	return dx, dy
}

// Life is a player's story so far, saved as JSON.
type Life struct {
	Began bool         // chose a side and started
	Side  tilemap.Side // where they were born
	Known []KnowID     // in the order learned
	Did   map[string]int

	Heard []int `json:",omitempty"` // places someone told them about (folk.go)

	Seen []byte // a bit for each chunk already visited, row by row

	// Fire is the last campfire used: where they wake up without a home.
	Fire *[2]int `json:",omitempty"`

	Tongue Tongue // of the other side (tongue.go)

	Vaccine int  `json:",omitempty"` // last day it works
	Guard   bool `json:",omitempty"` // an antibiotic is keeping watch (motors.go)

	Charge float64 `json:",omitempty"` // tiles left in the battery of the electric car and the drone
	Nano   uint64  `json:",omitempty"` // clock tick when the nanobots stop (mind.go)

	// moon.go, ruins.go and light.go
	Moon  bool   `json:",omitempty"` // has been there
	Air   int    `json:",omitempty"` // ticks left in the suit
	Pod   int    `json:",omitempty"` // last day in a healing chamber
	Ruins *Ruins `json:",omitempty"`
	Light *Light `json:",omitempty"` // of someone enlightened

	// board.go
	Requests []*Request `json:",omitempty"` // accepted
	Attended []int      `json:",omitempty"` // those of today
	Helped   int        `json:",omitempty"` // how many ever

	// trade.go
	Treats  map[int]int `json:",omitempty"` // the last day of each thing done once a day
	SoldDay int         `json:",omitempty"`
	Sold    int         `json:",omitempty"` // coins made from the markets that day
	Full    int         `json:",omitempty"` // last day without hunger
	Cozy    int         `json:",omitempty"` // last day without cold
	Muse    int         `json:",omitempty"` // last day of practicing twice as fast
}

// Player is a connected, in-world entity.
//
// All fields here are only mutated by the world goroutine. Outbound is
// written to by the world and read by the per-connection writer goroutine.
type Player struct {
	ID       string
	Name     string // persistent identity; empty = anonymous session
	Look     string // character look code, always valid (see look.go)
	X, Y     float64
	W, H     float64
	Speed    float64
	Input    Input
	LastSeq  uint32
	Outbound chan []byte

	// Mining progress state. MineActive tracks whether the player is
	// currently breaking a tile; MineTX/MineTY is that tile's coords;
	// MineDamage is the accumulated damage this attempt.
	MineActive     bool
	MineTX, MineTY int
	MineDamage     int16

	Inventory map[ItemID]int

	// ToolWear is the accumulated use of each kind of tool. When it reaches
	// the tool's Durability, one is used up. Session-only.
	ToolWear map[ItemID]int16

	// HP is the player's energy, the only bar there is (see day.go). It tops
	// out at MaxHP. Persisted.
	HP           int16
	NextAttackAt time.Time // cooldown on the player's own attacks

	// Sleep. SleepTime is how long this nap has lasted and GroundRest how
	// much energy sleeping in the open gave this night. SleptDay is the last
	// day whose night was slept; only that one is persisted.
	Sleep      SleepState
	SleepTime  float64
	RestAccum  float64
	GroundRest int16
	SleptDay   int

	Life      Life
	charging  bool // the electric car's battery was low
	knowDirty bool // practice changed since the last Know message

	tasksDirty bool // what they accepted moved on since the last Tasks message
	metNPCs    bool // the client knows where the clans' people are

	// Drain is energy lost bit by bit, to hunger and cold; Chill is what the
	// cold takes per second right now.
	Drain, Chill float64
	TorchTicks   int  // left in the torch in hand
	lit          bool // it has been burning

	// Host is who steers what this player is a guest on.
	Host string

	BraveUntil uint64 // clock tick when the elixir wears off

	// Music (print.go): until when they play, and what listening gave today.
	PlayUntil uint64
	CheerDay  int
	Cheer     int16

	PatchUntil uint64 // clock tick when a medicine patch runs out
	Arm        ItemID // the gun picked from the bag, to be preferred

	FlyTo      *[2]float64 // where the drone is going by itself, or nil (mind.go)
	translated bool        // the assistant is translating the other tongue

	Away bool // has the pause menu open (away.go)

	// What they hit last, for their dogs to go after, and the last day they were
	// told of rats (pet.go).
	quarry      uint32
	quarryUntil time.Time
	ratDay      int

	Fishing *Fishing // the line in the water, or nil (fish.go)

	// Vehicle is what the player is riding. A boat's place is saved with the
	// player: they come back aboard.
	Vehicle VehicleType
	Sailed  float64 // pixels since it last counted
	Burned  float64 // pixels since the last piece of coal
	Ride    ItemID  // the vehicle picked from the bag, to be preferred
	Train   train   // where on the rails (rails.go)
	Plane   plane   // how it is flying (plane.go)

	vaccinated bool // Life.Vaccine still works today

	// Other worlds (moon.go) and the enlightened (light.go).
	realm      RealmKind // the last one the client was told
	mapped     [realmKinds]bool
	capsule    time.Time   // until then, using the rescue capsule again goes
	news       map[int]int // the last day each of the elves told something
	toldAt     time.Time
	blinkAt    time.Time
	powerAt    [secretsAll]time.Time
	asked      string // who invited them, and until when it stands
	askedUntil time.Time
	with       string // whose hand they are holding
	withUntil  time.Time

	// Sent tracks chunks already shipped so we don't re-send them.
	Sent map[tilemap.ChunkKey]struct{}
}

// MaxHP grows with what a person knows: experience makes everything lighter.
func (p *Player) MaxHP() int16 {
	n := PlayerMaxHP + EnergyPerKnow*int16(len(p.Life.Known))
	if p.vaccinated {
		n += vaccineGives
	}
	return n
}

// AttackDamage is the damage of a blow with the best weapon at hand.
func (p *Player) AttackDamage() int16 { return AttackDamage + bestTool(p, ToolSword).DamageBonus }

// EffectiveSpeed returns the player's movement speed including any mount.
func (p *Player) EffectiveSpeed() float64 {
	v := p.Speed * speedMultFor(p.Vehicle)
	if f, ok := fuels[p.Vehicle]; ok && p.Inventory[f.Item] == 0 {
		v *= driftSpeed
	}
	if (p.Vehicle == VehicleElectric || p.Vehicle == VehicleDrone) && p.Life.Charge <= 0 {
		v *= driftSpeed
	}
	return v
}

// take removes n of an item from the bag.
func (p *Player) take(item ItemID, n int) {
	if p.Inventory[item] -= n; p.Inventory[item] <= 0 {
		delete(p.Inventory, item)
	}
}

func (p *Player) has(list []ItemCount) bool {
	for _, c := range list {
		if p.Inventory[c.Item] < c.Count {
			return false
		}
	}
	return true
}

func (p *Player) tile() (int, int) { return int(p.X) / tilemap.TileSize, int(p.Y) / tilemap.TileSize }

// Clothes are drawn from what is in the bag. Stable on the wire.
const (
	WearHides = 0 // what everyone starts with
	WearFurs  = 1
	WearCloth = 2
	WearArmor = 3
	WearMoon  = 4
	WearCloak = 5
	WearSuit  = 6
)

func (w *World) wear(p *Player) uint8 {
	switch {
	case p.Inventory[ItemSuit] > 0 && w.realmOf(p) == RealmMoon && !p.shines():
		return WearSuit
	case p.Inventory[ItemCloak] > 0 && w.dark(p.X, p.Y):
		return WearCloak
	case p.Inventory[ItemMoonArmor] > 0:
		return WearMoon
	case p.Inventory[ItemArmor] > 0:
		return WearArmor
	case p.Inventory[ItemClothes] > 0:
		return WearCloth
	case p.Inventory[ItemFurs] > 0:
		return WearFurs
	}
	return WearHides
}

func (p *Player) warm() bool {
	return p.Inventory[ItemFurs]+p.Inventory[ItemClothes]+p.Inventory[ItemCloak] > 0
}

// armor is how much of each blow it stops, in percent.
func (p *Player) armor() int {
	switch {
	case p.Inventory[ItemMoonArmor] > 0:
		return 55
	case p.Inventory[ItemArmor] > 0:
		return 35
	}
	return 0
}

const braveTicks = 3 * HourTicks

// brave reports whether an elixir is at work.
func (w *World) brave(p *Player) bool { return w.clock < p.BraveUntil }

// shot is what someone shoots with.
type shot struct {
	Ammo   ItemID
	Type   MobType // of the projectile
	Damage int16
	Speed  float64
	Every  time.Duration
	Flight time.Duration
}

// ShotBall marks a musket ball among the projectiles. Stable on the wire.
const ShotBall MobType = 255

// ShotShock marks what a shock gun throws.
const ShotShock MobType = 254

// ShotSeek marks the bullet of a smart rifle, which goes after its target.
const ShotSeek MobType = 253

// ShotPlasma goes through everything alive in its way.
const ShotPlasma MobType = 252

// guns goes from the best to the simplest.
var guns = []struct {
	Item ItemID
	shot
}{
	{ItemPlasma, shot{ItemBattery, ShotPlasma, 160, 1100, 600 * ms, 640 * ms}},
	{ItemSmartRifle, shot{ItemCartridge, ShotSeek, 125, 820, 560 * ms, 1150 * ms}},
	{ItemMachineGun, shot{ItemCartridge, ShotBall, 42, 950, 140 * ms, 660 * ms}},
	{ItemShockGun, shot{ItemBattery, ShotShock, shockDamage, 1000, 800 * ms, 520 * ms}},
	{ItemRifle, shot{ItemCartridge, ShotBall, 90, 950, 700 * ms, 800 * ms}},
	{ItemMusket, shot{ItemCartridge, ShotBall, 115, 900, 2200 * ms, 760 * ms}},
	{ItemLongbow, shot{ItemArrow, MobNone, arrowDamage * 2, arrowSpeed * 1.35, 750 * ms, arrowFlight}},
	{ItemBow, shot{ItemArrow, MobNone, arrowDamage, arrowSpeed, 750 * ms, arrowFlight}},
}

// close reports whether it is used even against a beast that is right there.
// Bows are too long for that, and a musket takes too long to load.
func (g *shot) close() bool { return g != nil && g.Type != MobNone && g.Every <= 800*ms }

func isGun(item ItemID) bool {
	for i := range guns {
		if guns[i].Item == item {
			return true
		}
	}
	return false
}

// gun returns what a player shoots with: the one they picked, or the best in the
// bag. nil if there is none or nothing to load it with.
func (p *Player) gun() *shot {
	var best *shot
	for i := range guns {
		g := &guns[i]
		if p.Inventory[g.Item] == 0 || p.Inventory[g.Ammo] == 0 {
			continue
		}
		if g.Item == p.Arm {
			return &g.shot
		}
		if best == nil {
			best = &g.shot
		}
	}
	return best
}
