package game

import (
	"encoding/json"
	"fmt"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Jobs are how people who own nothing yet earn money: the board on the
// square offers each kind once a day, and a player does one at a time.

// JobKind is a stable identifier, on the wire and in saves.
type JobKind uint8

const (
	JobLitter JobKind = 1 // walk over every spot
	JobParcel JobKind = 2 // go to the spots in order
	JobGarden JobKind = 3 // press E on every spot
	JobWood   JobKind = 4 // bring wood to the carpenter
	JobStone  JobKind = 5 // bring stone to the carpenter
	JobHunt   JobKind = 6 // beat monsters
	JobFish   JobKind = 7 // bring fish to the market
	JobCoal   JobKind = 8 // bring coal to the blacksmith
)

type jobSpec struct {
	Need, Pay int
	Item      ItemID // deliveries: what to bring
	To        int    // and to which NPC
}

var jobSpecs = map[JobKind]jobSpec{
	JobLitter: {Need: 8, Pay: 20},
	JobParcel: {Need: 2, Pay: 18},
	JobGarden: {Need: 8, Pay: 24},
	JobWood:   {Need: 12, Pay: 35, Item: ItemWood, To: npcCarpenter},
	JobStone:  {Need: 12, Pay: 40, Item: ItemStone, To: npcCarpenter},
	JobHunt:   {Need: 5, Pay: 60},
	JobFish:   {Need: 4, Pay: 50, Item: ItemLambari, To: npcMerchant},
	JobCoal:   {Need: 8, Pay: 55, Item: ItemCoal, To: npcSmith},
}

const jobKinds = 8

// Job is the work a player has taken on.
type Job struct {
	Kind  JobKind  `json:"kind"`
	Have  int      `json:"have"`
	Need  int      `json:"need"`
	Pay   int      `json:"pay"`
	Spots [][2]int `json:"spots,omitempty"` // tiles still to visit
}

// Life is a player's progress through the game's story, saved as JSON.
type Life struct {
	Job     *Job   `json:"job,omitempty"`
	JobsDay int    `json:"jobs_day,omitempty"` // day JobsDone refers to
	Done    uint16 `json:"done,omitempty"`     // bit per JobKind finished that day
	Jobs    int    `json:"jobs,omitempty"`     // finished in all
	Goal    int    `json:"goal,omitempty"`     // index into the story, see goals
	Wheat   int    `json:"wheat,omitempty"`    // harvested in all, of any crop
	Talked  bool   `json:"talked,omitempty"`   // met the mayor
	Slept   bool   `json:"slept,omitempty"`    // slept in a bed
	Yeti    bool   `json:"yeti,omitempty"`     // beat one
	Vampire bool   `json:"vampire,omitempty"`  // beat one
	Fish    int    `json:"fish,omitempty"`     // caught in all
	Rod     bool   `json:"rod,omitempty"`      // got the free rod
	Deep    int    `json:"deep,omitempty"`     // deepest mine floor reached
	Story   int    `json:"story,omitempty"`    // storyVersion Goal refers to

	Friends map[int]*Friend `json:"friends,omitempty"` // by NPC ID

	Spirit Spirit `json:"spirit"` // calm, faith and amulets (mist.go)
}

// jobPay varies by up to 20% from day to day, the same for everyone.
func (w *World) jobPay(k JobKind) int {
	pay := jobSpecs[k].Pay
	return pay * (80 + scatter(w.Day(), int(k), 3)*41/100) / 100
}

func (w *World) jobDone(p *Player, k JobKind) bool {
	return p.Life.JobsDay == w.Day() && p.Life.Done&(1<<k) != 0
}

func (w *World) sendBoard(p *Player) {
	msg := proto.Board{T: proto.TypeBoard}
	for k := JobKind(1); k <= jobKinds; k++ {
		msg.Offers = append(msg.Offers, proto.JobOffer{Kind: uint8(k), Need: jobSpecs[k].Need,
			Pay: w.payFor(p, k), Done: w.jobDone(p, k)})
	}
	w.send(p, msg)
}

// tryTakeJob signs a player up for a job from the board. Kind 0 gives up the
// current one.
func (w *World) tryTakeJob(p *Player, k JobKind) {
	if k == 0 {
		p.Life.Job = nil
		return
	}
	spec, ok := jobSpecs[k]
	if !ok || p.Life.Job != nil || w.jobDone(p, k) || !w.nearTile(p, w.boardTiles) {
		return
	}
	j := &Job{Kind: k, Need: spec.Need, Pay: w.payFor(p, k)}
	switch k {
	case JobLitter:
		j.Spots = w.litterSpots(spec.Need)
	case JobParcel:
		house := w.buildingOf(1 + mobRNG.Intn(HouseCount))
		dx, dy := house.Door()
		j.Spots = [][2]int{{w.marketTiles[2][0], w.marketTiles[2][1] + 1}, {dx, dy + 1}}
	case JobGarden:
		for _, i := range mobRNG.Perm(len(w.gardenTiles))[:spec.Need] {
			j.Spots = append(j.Spots, w.gardenTiles[i])
		}
	}
	p.Life.Job = j
}

// litterSpots picks n different street tiles, all in the middle of town.
func (w *World) litterSpots(n int) [][2]int {
	seen := map[[2]int]bool{}
	var out [][2]int
	for len(out) < n {
		s := [2]int{w.centerX - 24 + mobRNG.Intn(48), w.centerY - 16 + mobRNG.Intn(37)}
		if !seen[s] && w.tmap.GetTile(s[0], s[1]) == tilemap.TilePath {
			seen[s] = true
			out = append(out, s)
		}
	}
	return out
}

// tickJob notices when a player reaches a spot of their job.
func (w *World) tickJob(p *Player) {
	j := p.Life.Job
	if j == nil || (j.Kind != JobLitter && j.Kind != JobParcel) {
		return
	}
	for i, s := range j.Spots {
		if x, y := tileCenter(s[0], s[1]); near(p.X, p.Y, x, y, 34) {
			w.jobSpotDone(p, i)
			return
		}
		if j.Kind == JobParcel {
			return // the first comes first
		}
	}
}

func (w *World) jobSpotDone(p *Player, i int) {
	j := p.Life.Job
	j.Spots = append(j.Spots[:i:i], j.Spots[i+1:]...)
	w.jobAdvance(p)
}

// jobAdvance counts one more step and pays when it was the last.
func (w *World) jobAdvance(p *Player) {
	j := p.Life.Job
	if j.Have++; j.Have >= j.Need {
		w.finishJob(p)
	}
}

func (w *World) finishJob(p *Player) {
	l := &p.Life
	if l.JobsDay != w.Day() {
		l.JobsDay, l.Done = w.Day(), 0
	}
	l.Done |= 1 << l.Job.Kind
	l.Jobs++
	pay := l.Job.Pay
	l.Job = nil
	toDebt := p.earn(pay)
	if toDebt > 0 {
		w.sendSysMsg(p, fmt.Sprintf("Trabalho feito! Você ganhou $ %d; $ %d foram para sua dívida.", pay, toDebt))
	} else {
		w.sendSysMsg(p, fmt.Sprintf("Trabalho feito! Você ganhou $ %d.", pay))
	}
	w.savePlayer(p)
}

// tryGardenJob waters a garden bed for someone hired to do it.
func (w *World) tryGardenJob(p *Player, tx, ty int) bool {
	j := p.Life.Job
	if j == nil || j.Kind != JobGarden {
		return false
	}
	for i, s := range j.Spots {
		if s == [2]int{tx, ty} {
			w.drain(p, EnergyFarm)
			w.jobSpotDone(p, i)
			return true
		}
	}
	return false
}

// tryDeliver hands an NPC what they ordered. Returns the reply, or "" if the
// player has no job for them, and whether that finished the job.
func (w *World) tryDeliver(p *Player, npc int) (reply string, done bool) {
	j := p.Life.Job
	if j == nil || jobSpecs[j.Kind].To != npc {
		return "", false
	}
	item := jobSpecs[j.Kind].Item
	if n := p.Inventory[item]; n < j.Need {
		return fmt.Sprintf("Você trouxe %d de %d. Volte quando tiver tudo.", n, j.Need), false
	}
	if p.Inventory[item] -= j.Need; p.Inventory[item] == 0 {
		delete(p.Inventory, item)
	}
	w.sendInventory(p)
	w.finishJob(p)
	return "Era disso que eu precisava. Aqui está seu pagamento!", true
}

// countKill updates hunting jobs and the story.
func (w *World) countKill(p *Player, t MobType) {
	switch t {
	case MobYeti:
		p.Life.Yeti = true
	case MobVampire:
		p.Life.Vampire = true
	}
	if j := p.Life.Job; j != nil && j.Kind == JobHunt {
		w.jobAdvance(p)
	}
}

// --- Story ---

// goal is one step of the story: how far along the player is. The texts live
// in the client, by index. Reordering them needs a new storyVersion.
type goal func(w *World, p *Player) (have, need int)

func flag(done bool) (int, int) {
	if done {
		return 1, 1
	}
	return 0, 1
}

var goals = []goal{
	func(w *World, p *Player) (int, int) { return flag(p.Life.Talked) },
	func(w *World, p *Player) (int, int) { return flag(p.Life.Jobs > 0) },
	func(w *World, p *Player) (int, int) { return flag(p.Life.Slept) },
	func(w *World, p *Player) (int, int) { return flag(p.Life.Fish > 0) },
	func(w *World, p *Player) (int, int) {
		if w.ownedZone(p.Name, ZoneFarm) != nil {
			return FarmPrice, FarmPrice
		}
		return p.Money, FarmPrice
	},
	func(w *World, p *Player) (int, int) { return flag(w.ownedZone(p.Name, ZoneFarm) != nil) },
	func(w *World, p *Player) (int, int) { return p.Life.Wheat, 30 },
	func(w *World, p *Player) (int, int) { return p.Life.Deep, 5 },
	func(w *World, p *Player) (int, int) {
		for _, a := range w.animals {
			if p.Name != "" && a.Owner == p.Name {
				return 1, 1
			}
		}
		return 0, 1
	},
	func(w *World, p *Player) (int, int) { return flag(p.Inventory[ItemColdCoat] > 0) },
	func(w *World, p *Player) (int, int) { return flag(p.Life.Yeti) },
	func(w *World, p *Player) (int, int) { return flag(p.Life.Vampire) },
	func(w *World, p *Player) (int, int) { return p.Life.Deep, MineFloors },
}

const storyVersion = 1

// upgradeStory moves a saved goal to its place in the current list. Version 1
// added fishing and the mine.
func (l *Life) upgradeStory() {
	if l.Story < 1 {
		l.Goal = []int{0, 1, 2, 4, 5, 6, 8, 9, 10, 11, 12}[min(max(l.Goal, 0), 10)]
	}
	l.Story = storyVersion
}

// tickLife runs twice a second: jobs, story and telling the client.
func (w *World) tickLife() {
	for _, p := range w.players {
		w.tickJob(p)
		if p.Sleep == SleepBed {
			p.Life.Slept = true
		}
		w.sendFriends(p)
		w.sendSpirit(p)
		have, need := 0, 0
		for ; p.Life.Goal < len(goals); p.Life.Goal++ {
			if have, need = goals[p.Life.Goal](w, p); have < need {
				break
			}
			have, need = 0, 0
		}
		msg, err := json.Marshal(proto.Progress{T: proto.TypeProgress, Goal: p.Life.Goal, Have: have, Need: need, Job: p.Life.Job.wire()})
		if err != nil || string(msg) == p.progressSent {
			continue
		}
		select {
		case p.Outbound <- msg:
			p.progressSent = string(msg)
		default:
		}
	}
}

func (j *Job) wire() *proto.Job {
	if j == nil {
		return nil
	}
	return &proto.Job{Kind: uint8(j.Kind), Have: j.Have, Need: j.Need, Pay: j.Pay, Spots: j.Spots}
}

// earn adds money, half of which goes to the hospital debt if there is one.
// Returns how much went to the debt.
func (p *Player) earn(n int) int {
	debt := p.payDebt((n + 1) / 2)
	p.Money += n - debt
	return debt
}

type takeJobCmd struct {
	id   string
	kind JobKind
}

func (c takeJobCmd) apply(w *World) {
	if p, ok := w.players[c.id]; ok {
		w.tryTakeJob(p, c.kind)
	}
}

// TakeJob accepts a job from the board; kind 0 gives up the current one.
func (w *World) TakeJob(id string, kind uint8) { w.commands <- takeJobCmd{id, JobKind(kind)} }
