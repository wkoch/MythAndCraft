package game

import (
	"time"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Trains. A train follows the rails by itself: whoever drives holds a
// direction to go, taps another to turn at the next crossing or to go back,
// and lets go to brake.

// train is where a player's train is: on a tile and part of the way to the
// next one.
type train struct {
	TX, TY int
	DX, DY int     // heading; both 0 at a stop in the middle of a tile
	Off    float64 // pixels from the middle of the tile
	Speed  float64 // pixels per second

	last   [2]int // the direction held in the last tick
	turn   [2]int // the one asked for at the next crossing
	scared time.Time
}

const (
	trainGains  = 420.0 // speed per second
	trainBrakes = 1100.0
	trainScares = 230.0
)

func (w *World) offRails(tx, ty int) bool { return !w.tmap.GetTile(tx, ty).IsRail() }

// heading reads the direction held. With two at once, the one that isn't
// where the train is already going.
func (t *train) heading(in Input) [2]int {
	var x, y int
	if in.Left != in.Right {
		x = 1
		if in.Left {
			x = -1
		}
	}
	if in.Up != in.Down {
		y = 1
		if in.Up {
			y = -1
		}
	}
	if x != 0 && y != 0 {
		if t.DX != 0 {
			x = 0
		} else {
			y = 0
		}
	}
	return [2]int{x, y}
}

// driveTrain moves a player's train for one tick.
func (w *World) driveTrain(p *Player, dt float64) {
	t := &p.Train
	if w.offRails(t.TX, t.TY) { // someone took them away
		p.Vehicle = VehicleNone
		p.X, p.Y = w.freeSpotNear(p.X, p.Y)
		return
	}
	want := t.heading(p.Input)
	stopped := t.Speed == 0
	if want != [2]int{} && want != t.last && [2]int{t.DX, t.DY} != [2]int{} {
		switch {
		case want == [2]int{-t.DX, -t.DY}: // back the way it came
			if t.Off > 0 {
				t.TX, t.TY, t.Off = t.TX+t.DX, t.TY+t.DY, tilemap.TileSize-t.Off
			}
			t.DX, t.DY, t.Speed, t.turn = want[0], want[1], 0, [2]int{}
		case want == [2]int{t.DX, t.DY}:
			t.turn = [2]int{}
		default:
			t.turn = want
		}
	}
	t.last = want
	most := p.EffectiveSpeed()
	if want == [2]int{} {
		t.Speed = max(0, t.Speed-trainBrakes*dt)
	} else {
		t.Speed = min(most, t.Speed+trainGains*dt)
		if t.Off == 0 && !w.pickWay(t, want) {
			t.Speed = 0
			return
		}
	}
	if t.Speed == 0 {
		return
	}
	if stopped {
		w.effect("whistle", p.X, p.Y, effectReach, 0)
	}
	left := t.Speed * dt
	gone := left
	for left > 0 {
		if w.offRails(t.TX+t.DX, t.TY+t.DY) { // taken away while it was coming
			t.Off, t.Speed = 0, 0
			break
		}
		if t.Off+left < tilemap.TileSize {
			t.Off += left
			break
		}
		left -= tilemap.TileSize - t.Off
		t.TX, t.TY, t.Off = t.TX+t.DX, t.TY+t.DY, 0
		if !w.pickWay(t, want) {
			t.Speed = 0
			break
		}
	}
	x, y := tileCenter(t.TX, t.TY)
	p.X, p.Y = x+float64(t.DX)*t.Off, y+float64(t.DY)*t.Off
	p.PlayUntil = 0
	w.travel(p, gone)
	if now := time.Now(); now.After(t.scared) && t.Speed > most/2 {
		t.scared = now.Add(500 * time.Millisecond)
		for _, m := range w.mobs {
			if !mobTypes[m.Type].Bold && near(m.X, m.Y, p.X, p.Y, trainScares) {
				m.Spooked, m.SpookX, m.SpookY = now.Add(2*time.Second), p.X, p.Y
			}
		}
	}
}

// pickWay decides where to go from the middle of a tile: where the driver
// tapped, where they are holding, straight on, or around a bend. Reports false at the end of the line
// and at a fork that nobody chose.
func (w *World) pickWay(t *train, want [2]int) bool {
	open := func(d [2]int) bool { return d != [2]int{} && !w.offRails(t.TX+d[0], t.TY+d[1]) }
	set := func(d [2]int) bool { t.DX, t.DY = d[0], d[1]; return true }
	ahead := [2]int{t.DX, t.DY}
	if ahead == [2]int{} { // from a stop
		if open(want) {
			return set(want)
		}
		return false
	}
	if t.turn != ahead && open(t.turn) {
		to := t.turn
		t.turn = [2]int{}
		return set(to)
	}
	if want != [2]int{-t.DX, -t.DY} && open(want) {
		return set(want)
	}
	if open(ahead) {
		return true
	}
	a, b := [2]int{t.DY, t.DX}, [2]int{-t.DY, -t.DX}
	switch oa, ob := open(a), open(b); {
	case oa && !ob:
		return set(a)
	case ob && !oa:
		return set(b)
	}
	t.DX, t.DY = 0, 0
	return false
}
