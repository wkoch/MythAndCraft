package game

import (
	"math"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Airplanes. A plane waits on the ground, for friends to get in, until its pilot
// holds a direction. Then it never stops: holding a direction turns it that
// way and speeds it up; letting go keeps it going straight, slowly. With the
// mouse, Input.MineX and MineY are the tile to fly to.

// plane is how someone's plane is flying.
type plane struct {
	Angle float64 // where it goes, in radians; 0 is east
	Speed float64 // pixels per second
	Round bool    // turning towards the point it was told to go to
}

const (
	planeTurns  = 4.2 // radians per second
	planeGains  = 700.0
	planeSlows  = 2000.0
	planeCruise = 0.45 // of the full speed, with nothing held
	runwayTiles = 8
)

// runway finds an open strip that starts by a tile, to take off or land.
// Returns its first tile and where it goes.
func (w *World) runway(tx, ty int) (at, dir [2]int, ok bool) {
	free := func(x, y int) bool {
		return w.tmap.InBounds(x, y) && !w.landable(x, y) && !w.tmap.GetTile(x, y).IsCrop()
	}
	for r := 0; r <= 2; r++ {
		for y := ty - r; y <= ty+r; y++ {
			for x := tx - r; x <= tx+r; x++ {
				if max(x-tx, tx-x, y-ty, ty-y) != r {
					continue
				}
				for _, d := range [...][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}} {
					n := 0
					for n < runwayTiles && free(x+d[0]*n, y+d[1]*n) {
						n++
					}
					if n == runwayTiles {
						return [2]int{x, y}, d, true
					}
				}
			}
		}
	}
	return at, dir, false
}

// takeOff puts a player on their plane.
func (w *World) takeOff(p *Player) {
	at, dir, ok := w.runway(p.tile())
	switch {
	case w.indoors(p.X, p.Y):
		w.sendSysMsg(p, "Aqui dentro não dá. Saia primeiro.")
	case p.Inventory[ItemGasoline] == 0:
		w.sendSysMsg(p, "Falta gasolina para o avião.")
	case w.weather == Storm:
		w.sendSysMsg(p, "Com esta tempestade, nem pensar.")
	case !ok:
		w.sendSysMsg(p, "O avião precisa de oito passos livres em linha reta para sair do chão.")
	default:
		p.X, p.Y = tileCenter(at[0], at[1])
		p.Vehicle = VehiclePlane
		p.Plane = plane{Angle: math.Atan2(float64(dir[1]), float64(dir[0]))}
		if p.Life.Did[didFly] < 1000 {
			w.sendSysMsg(p, "O motor está ligado. Quem estiver por perto pode embarcar com M. Segure uma direção para decolar.")
		}
		w.effect("engine", p.X, p.Y, effectReach, 0)
	}
}

// flyPlane moves a player's plane for one tick.
func (w *World) flyPlane(p *Player, dt float64) {
	if p.Away {
		return
	}
	f, most := &p.Plane, p.EffectiveSpeed()
	var dx, dy float64
	if p.Input.Left != p.Input.Right {
		dx = 1
		if p.Input.Left {
			dx = -1
		}
	}
	if p.Input.Up != p.Input.Down {
		dy = 1
		if p.Input.Up {
			dy = -1
		}
	}
	const margin = 12 * tilemap.TileSize
	right, bottom := float64(w.tmap.WidthTiles()*tilemap.TileSize), float64(w.tmap.HeightTiles()*tilemap.TileSize)
	switch { // at the edge of the world it turns by itself
	case p.X < margin:
		dx = 1
	case p.X > right-margin:
		dx = -1
	}
	switch {
	case p.Y < margin:
		dy = 1
	case p.Y > bottom-margin:
		dy = -1
	}
	toPoint := dx == 0 && dy == 0 && !p.Input.Mine && (p.Input.MineX != 0 || p.Input.MineY != 0)
	if toPoint {
		// Told where to go instead of which way. What is inside its turning
		// circle can't be reached by turning: it goes straight on first.
		x, y := (float64(p.Input.MineX)+0.5)*tilemap.TileSize-p.X, (float64(p.Input.MineY)+0.5)*tilemap.TileSize-p.Y
		sin, cos := math.Sincos(f.Angle)
		r := most * planeCruise / planeTurns
		if !f.Round { // some room to spare before it starts
			r *= 1.3
		}
		if f.Round = math.Hypot(x+sin*r, y-cos*r) > r && math.Hypot(x-sin*r, y+cos*r) > r; f.Round {
			dx, dy = x, y
		}
	}
	if f.Speed == 0 && dx == 0 && dy == 0 && !toPoint {
		return // still on the ground
	}
	want := most * planeCruise
	if dx != 0 || dy != 0 {
		turn := math.Remainder(math.Atan2(dy, dx)-f.Angle, 2*math.Pi)
		f.Angle += max(-planeTurns*dt, min(planeTurns*dt, turn))
		if !toPoint || math.Abs(turn) < 0.2 { // speeding up would widen the circle
			want = most * max(planeCruise, 1-math.Abs(turn)/2) // slower in a sharp turn
		}
	}
	f.Speed += max(-planeSlows*dt, min(planeGains*dt, want-f.Speed))
	step := f.Speed * dt
	p.X = max(tilemap.TileSize, min(right-tilemap.TileSize, p.X+math.Cos(f.Angle)*step))
	p.Y = max(tilemap.TileSize, min(bottom-tilemap.TileSize, p.Y+math.Sin(f.Angle)*step))
	w.travel(p, step)
}
