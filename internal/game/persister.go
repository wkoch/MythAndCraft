package game

import (
	"context"
	"encoding/json"
	"log"
	"strconv"
	"time"

	"github.com/wkoch/MythAndCraft/internal/store"
)

// PersistFlushInterval is how often the persister batches buffered
// changes into SQLite. 1s keeps "player progress lost on crash" under a
// second of wall time without hammering the disk.
const PersistFlushInterval = time.Second

// Persister batches tile edits and player snapshots in memory and
// flushes them to SQLite on a ticker. It runs in its own goroutine;
// inbound channels are non-blocking from the world side — if the queue
// is full we drop and log, since the world goroutine must never stall
// on disk.
type Persister struct {
	store      *store.Store
	tiles      chan store.TileOverride
	players    chan playerSnapshot
	containers chan containerSnapshot
	houses     chan houseSnapshot
	farms      chan houseSnapshot
	crops      chan cropSnapshot
	animals    chan animalSnapshot
	clock      chan store.Clock
	done       chan struct{}
}

// animalSnapshot is a livestock placement/update/removal queued for
// persistence. Deleted=true removes the animal's row.
type animalSnapshot struct {
	ID          uint32
	Type        uint8
	X, Y        float64
	Owner       string
	LastProduce time.Time
	Deleted     bool
}

// cropSnapshot is a crop plant/harvest queued for persistence. Deleted=true
// means "remove this crop's row" (harvested or overwritten).
type cropSnapshot struct {
	TX, TY  int
	Crop    Crop
	Deleted bool
}

// houseSnapshot is a zone-ownership change queued for persistence. Reused
// for both house claims (M16.7) and farm purchases (M17) — both are an
// (id, owner) pair routed to their own table.
type houseSnapshot struct {
	ID    int
	Owner string
}

// containerSnapshot is a chest's contents (or a delete marker) queued for
// persistence. Deleted=true means "remove this chest's row".
type containerSnapshot struct {
	TX, TY    int
	Inventory map[ItemID]int
	Deleted   bool
}

type playerSnapshot struct {
	store.PlayerRecord // Inventory is filled in at flush time
	Items              map[ItemID]int
}

// NewPersister builds a persister attached to the given store. Call Run
// to start the flush goroutine.
func NewPersister(st *store.Store) *Persister {
	return &Persister{
		store:      st,
		tiles:      make(chan store.TileOverride, 1024),
		players:    make(chan playerSnapshot, 256),
		containers: make(chan containerSnapshot, 256),
		houses:     make(chan houseSnapshot, 64),
		farms:      make(chan houseSnapshot, 64),
		crops:      make(chan cropSnapshot, 256),
		animals:    make(chan animalSnapshot, 256),
		clock:      make(chan store.Clock, 4),
		done:       make(chan struct{}),
	}
}

// RecordAnimal enqueues an animal placement/update (deleted=false) or
// removal (deleted=true). Non-blocking.
func (p *Persister) RecordAnimal(id uint32, typ uint8, x, y float64, owner string, lastProduce time.Time, deleted bool) {
	if p == nil {
		return
	}
	select {
	case p.animals <- animalSnapshot{ID: id, Type: typ, X: x, Y: y, Owner: owner, LastProduce: lastProduce, Deleted: deleted}:
	default:
		log.Printf("persister: animal queue full, dropping id=%d", id)
	}
}

// RecordCrop enqueues a crop plant (deleted=false) or harvest/removal
// (deleted=true). Non-blocking.
func (p *Persister) RecordCrop(tx, ty int, c Crop, deleted bool) {
	if p == nil {
		return
	}
	select {
	case p.crops <- cropSnapshot{TX: tx, TY: ty, Crop: c, Deleted: deleted}:
	default:
		log.Printf("persister: crop queue full, dropping (%d,%d)", tx, ty)
	}
}

// RecordHouse enqueues a house-ownership change. Non-blocking.
func (p *Persister) RecordHouse(id int, owner string) {
	if p == nil {
		return
	}
	select {
	case p.houses <- houseSnapshot{ID: id, Owner: owner}:
	default:
		log.Printf("persister: house queue full, dropping id=%d", id)
	}
}

// RecordFarm enqueues a farm-ownership change. Non-blocking.
func (p *Persister) RecordFarm(id int, owner string) {
	if p == nil {
		return
	}
	select {
	case p.farms <- houseSnapshot{ID: id, Owner: owner}:
	default:
		log.Printf("persister: farm queue full, dropping id=%d", id)
	}
}

// RecordContainer enqueues a chest's contents (deleted=false) or a delete
// marker (deleted=true). Copies the inventory so the world goroutine can
// keep mutating the original. Non-blocking.
func (p *Persister) RecordContainer(tx, ty int, inv map[ItemID]int, deleted bool) {
	if p == nil {
		return
	}
	var cp map[ItemID]int
	if !deleted {
		cp = make(map[ItemID]int, len(inv))
		for k, v := range inv {
			if v != 0 {
				cp[k] = v
			}
		}
	}
	select {
	case p.containers <- containerSnapshot{TX: tx, TY: ty, Inventory: cp, Deleted: deleted}:
	default:
		log.Printf("persister: container queue full, dropping (tx=%d ty=%d)", tx, ty)
	}
}

// RecordTile enqueues a tile override. Safe to call from the world
// goroutine — non-blocking.
func (p *Persister) RecordTile(cx, cy, lx, ly int, tile uint16) {
	if p == nil {
		return
	}
	select {
	case p.tiles <- store.TileOverride{CX: cx, CY: cy, LX: lx, LY: ly, Tile: tile}:
	default:
		log.Printf("persister: tile queue full, dropping (cx=%d cy=%d lx=%d ly=%d)", cx, cy, lx, ly)
	}
}

// RecordClock enqueues the date and weather. Non-blocking.
func (p *Persister) RecordClock(c store.Clock) {
	if p == nil {
		return
	}
	select {
	case p.clock <- c:
	default: // the next one will do
	}
}

// RecordPlayer enqueues a player snapshot. Copies the inventory so the
// world goroutine can keep mutating the original map.
func (p *Persister) RecordPlayer(pl *Player, day int) {
	if p == nil || pl.Name == "" {
		return
	}
	cp := make(map[ItemID]int, len(pl.Inventory))
	for k, v := range pl.Inventory {
		if v != 0 {
			cp[k] = v
		}
	}
	life, err := json.Marshal(pl.Life)
	if err != nil {
		log.Printf("persister: life of %s: %v", pl.Name, err)
	}
	rec := store.PlayerRecord{
		Life: string(life),
		Name: pl.Name, X: pl.X, Y: pl.Y, XP: pl.XP, Money: pl.Money,
		HasSpawn: pl.HasSpawn, SpawnX: pl.SpawnX, SpawnY: pl.SpawnY,
		Energy: int(pl.HP), Debt: pl.Debt, Day: day, SleptDay: pl.SleptDay,
	}
	select {
	case p.players <- playerSnapshot{PlayerRecord: rec, Items: cp}:
	default:
		log.Printf("persister: player queue full, dropping name=%s", pl.Name)
	}
}

// Run drives the flush loop until ctx is cancelled, then drains and
// flushes one last time before closing done.
func (p *Persister) Run(ctx context.Context) {
	defer close(p.done)

	ticker := time.NewTicker(PersistFlushInterval)
	defer ticker.Stop()

	// Dedup keys so multiple edits to the same (tile|player) between
	// flushes collapse to last-wins.
	tileBuf := make(map[[4]int]store.TileOverride)
	playerBuf := make(map[string]playerSnapshot)
	containerBuf := make(map[[2]int]containerSnapshot)
	houseBuf := make(map[int]string)
	farmBuf := make(map[int]string)
	cropBuf := make(map[[2]int]cropSnapshot)
	animalBuf := make(map[uint32]animalSnapshot)
	var clock *store.Clock

	flush := func() {
		if clock != nil {
			if err := p.store.SetClock(*clock); err != nil {
				log.Printf("persister: clock flush failed: %v", err)
			} else {
				clock = nil
			}
		}
		if len(tileBuf) > 0 {
			batch := make([]store.TileOverride, 0, len(tileBuf))
			for _, v := range tileBuf {
				batch = append(batch, v)
			}
			if err := p.store.UpsertTileOverrides(batch); err != nil {
				log.Printf("persister: tile flush failed (%d rows): %v", len(batch), err)
			} else {
				tileBuf = make(map[[4]int]store.TileOverride)
			}
		}
		if len(playerBuf) > 0 {
			batch := make([]store.PlayerRecord, 0, len(playerBuf))
			for _, v := range playerBuf {
				raw, err := marshalInventory(v.Items)
				if err != nil {
					log.Printf("persister: marshal inv for %s: %v", v.Name, err)
					continue
				}
				v.PlayerRecord.Inventory = raw
				batch = append(batch, v.PlayerRecord)
			}
			if err := p.store.UpsertPlayers(batch); err != nil {
				log.Printf("persister: player flush failed (%d rows): %v", len(batch), err)
			} else {
				playerBuf = make(map[string]playerSnapshot)
			}
		}
		if len(containerBuf) > 0 {
			ups := make([]store.ContainerRecord, 0, len(containerBuf))
			dels := make([][2]int, 0)
			for k, v := range containerBuf {
				if v.Deleted {
					dels = append(dels, k)
					continue
				}
				raw, err := marshalInventory(v.Inventory)
				if err != nil {
					log.Printf("persister: marshal container (%d,%d): %v", v.TX, v.TY, err)
					continue
				}
				ups = append(ups, store.ContainerRecord{TX: v.TX, TY: v.TY, Inventory: raw})
			}
			err := p.store.UpsertContainers(ups)
			if err == nil {
				for _, d := range dels {
					if derr := p.store.DeleteContainer(d[0], d[1]); derr != nil {
						err = derr
						break
					}
				}
			}
			if err != nil {
				log.Printf("persister: container flush failed: %v", err)
			} else {
				containerBuf = make(map[[2]int]containerSnapshot)
			}
		}
		if len(houseBuf) > 0 {
			var ferr error
			for id, owner := range houseBuf {
				if err := p.store.SetHouseOwner(id, owner); err != nil {
					ferr = err
					break
				}
			}
			if ferr != nil {
				log.Printf("persister: house flush failed: %v", ferr)
			} else {
				houseBuf = make(map[int]string)
			}
		}
		if len(farmBuf) > 0 {
			var ferr error
			for id, owner := range farmBuf {
				if err := p.store.SetFarmOwner(id, owner); err != nil {
					ferr = err
					break
				}
			}
			if ferr != nil {
				log.Printf("persister: farm flush failed: %v", ferr)
			} else {
				farmBuf = make(map[int]string)
			}
		}
		if len(cropBuf) > 0 {
			ups := make([]store.CropRecord, 0, len(cropBuf))
			dels := make([][2]int, 0)
			for k, v := range cropBuf {
				if v.Deleted {
					dels = append(dels, k)
					continue
				}
				ups = append(ups, store.CropRecord{TX: v.TX, TY: v.TY, Kind: uint8(v.Crop.Kind), Grown: int64(v.Crop.Grown / time.Second), Wet: v.Crop.Wet})
			}
			err := p.store.UpsertCrops(ups)
			if err == nil {
				for _, d := range dels {
					if derr := p.store.DeleteCrop(d[0], d[1]); derr != nil {
						err = derr
						break
					}
				}
			}
			if err != nil {
				log.Printf("persister: crop flush failed: %v", err)
			} else {
				cropBuf = make(map[[2]int]cropSnapshot)
			}
		}
		if len(animalBuf) > 0 {
			ups := make([]store.AnimalRecord, 0, len(animalBuf))
			dels := make([]uint32, 0)
			for id, v := range animalBuf {
				if v.Deleted {
					dels = append(dels, id)
					continue
				}
				ups = append(ups, store.AnimalRecord{
					ID: v.ID, Type: v.Type, X: v.X, Y: v.Y,
					Owner: v.Owner, LastProduce: v.LastProduce.Unix(),
				})
			}
			err := p.store.UpsertAnimals(ups)
			if err == nil {
				for _, d := range dels {
					if derr := p.store.DeleteAnimal(d); derr != nil {
						err = derr
						break
					}
				}
			}
			if err != nil {
				log.Printf("persister: animal flush failed: %v", err)
			} else {
				animalBuf = make(map[uint32]animalSnapshot)
			}
		}
	}

	drain := func() {
		for {
			select {
			case t := <-p.tiles:
				tileBuf[[4]int{t.CX, t.CY, t.LX, t.LY}] = t
			case pl := <-p.players:
				playerBuf[pl.Name] = pl
			case c := <-p.containers:
				containerBuf[[2]int{c.TX, c.TY}] = c
			case h := <-p.houses:
				houseBuf[h.ID] = h.Owner
			case f := <-p.farms:
				farmBuf[f.ID] = f.Owner
			case cr := <-p.crops:
				cropBuf[[2]int{cr.TX, cr.TY}] = cr
			case an := <-p.animals:
				animalBuf[an.ID] = an
			case c := <-p.clock:
				clock = &c
			default:
				return
			}
		}
	}

	for {
		select {
		case <-ctx.Done():
			drain()
			flush()
			return
		case t := <-p.tiles:
			tileBuf[[4]int{t.CX, t.CY, t.LX, t.LY}] = t
		case pl := <-p.players:
			playerBuf[pl.Name] = pl
		case c := <-p.containers:
			containerBuf[[2]int{c.TX, c.TY}] = c
		case h := <-p.houses:
			houseBuf[h.ID] = h.Owner
		case f := <-p.farms:
			farmBuf[f.ID] = f.Owner
		case cr := <-p.crops:
			cropBuf[[2]int{cr.TX, cr.TY}] = cr
		case an := <-p.animals:
			animalBuf[an.ID] = an
		case c := <-p.clock:
			clock = &c
		case <-ticker.C:
			flush()
		}
	}
}

// Wait blocks until Run returns (i.e. after the final flush). Callers
// use this during graceful shutdown.
func (p *Persister) Wait() {
	if p == nil {
		return
	}
	<-p.done
}

// marshalInventory converts the item-id -> count map to a compact JSON
// object keyed by the numeric ItemID as a decimal string.
func marshalInventory(inv map[ItemID]int) (string, error) {
	m := make(map[string]int, len(inv))
	for k, v := range inv {
		if v == 0 {
			continue
		}
		m[strconv.Itoa(int(k))] = v
	}
	b, err := json.Marshal(m)
	if err != nil {
		return "", err
	}
	return string(b), nil
}

// UnmarshalInventory parses a JSON blob produced by marshalInventory.
// Unknown keys or non-integer values are silently skipped.
func UnmarshalInventory(raw string) map[ItemID]int {
	out := make(map[ItemID]int)
	if raw == "" {
		return out
	}
	var m map[string]int
	if err := json.Unmarshal([]byte(raw), &m); err != nil {
		return out
	}
	for k, v := range m {
		id, err := strconv.Atoi(k)
		if err != nil || v == 0 {
			continue
		}
		out[ItemID(id)] = v
	}
	return out
}
