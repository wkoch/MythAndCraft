package game

import (
	"testing"

	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Every room is a closed box with one way out, that leads where people came
// from, and holds what its owners need.
func TestRooms(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "ana")
	p.Inventory[ItemHorse] = 1
	for _, plan := range roomPlans {
		b := w.publicBuilding(plan.Kind)
		r := b.Room
		if r.Door == [2]int{} || r.Home == [2]int{} || w.tmap.IsSolid(r.Home[0], r.Home[1]) {
			t.Fatalf("building %d: door %v, home %v", plan.Kind, r.Door, r.Home)
		}
		for y, row := range plan.Plan {
			if len(row) != r.W {
				t.Fatalf("building %d: row %d has %d tiles", plan.Kind, y, len(row))
			}
			for x := 0; x < r.W; x++ {
				if _, ok := roomTiles[row[x]]; !ok {
					t.Fatalf("building %d: %q means nothing", plan.Kind, row[x])
				}
				edge := y == 0 || y == r.H-1 || x == 0 || x == r.W-1
				if at := [2]int{r.TX + x, r.TY + y}; edge && at != r.Door && !w.tmap.IsSolid(at[0], at[1]) {
					t.Fatalf("building %d is open at %d,%d", plan.Kind, x, y)
				}
			}
		}
		if r.TX/tilemap.ChunkSize != (r.TX+r.W-1)/tilemap.ChunkSize || r.TY/tilemap.ChunkSize != (r.TY+r.H-1)/tilemap.ChunkSize {
			t.Fatalf("building %d is in more than one chunk", plan.Kind)
		}

		// Ride up to the door and walk in, look around, and walk out.
		dx, dy := b.Door()
		p.X, p.Y = tileCenter(dx, dy+1)
		w.tryToggleMount(p)
		p.Input = Input{Up: true}
		for i := 0; i < 60 && w.levelOf(p.X, p.Y) == 0; i++ {
			w.movePlayer(p, 0.05)
		}
		if w.buildingAround(int(p.X)/tilemap.TileSize, int(p.Y)/tilemap.TileSize) != b || p.Vehicle != VehicleNone {
			t.Fatalf("building %d: at %.0f,%.0f, vehicle %v", plan.Kind, p.X, p.Y, p.Vehicle)
		}
		if w.tryToggleMount(p); p.Vehicle != VehicleNone {
			t.Fatal("no riding indoors")
		}
		if !w.indoors(p.X, p.Y) || !w.inSafeZone(p.X, p.Y) || w.canEditTile(p, r.Door[0], r.Door[1]-1) {
			t.Fatal("rooms are dry, safe and can't be changed")
		}
		if w.tryMineGo(p, 1); w.levelOf(p.X, p.Y) <= MineFloors {
			t.Fatal("there is no ladder here")
		}
		for len(p.Outbound) > 0 {
			<-p.Outbound
		}
		w.shipChunks(p)
		if _, ok := p.Sent[tilemap.ChunkKey{CX: r.TX / tilemap.ChunkSize, CY: r.TY / tilemap.ChunkSize}]; !ok {
			t.Fatalf("building %d: the room was not sent", plan.Kind)
		}
		p.Input = Input{Down: true}
		for i := 0; i < 60 && w.levelOf(p.X, p.Y) > 0; i++ {
			w.movePlayer(p, 0.05)
		}
		if tx, ty := int(p.X)/tilemap.TileSize, int(p.Y)/tilemap.TileSize; tx != dx || ty != dy+1 {
			t.Fatalf("building %d: came out at %d,%d", plan.Kind, tx-dx, ty-dy)
		}
		if w.tryInteract(p, dx, dy); w.levelOf(p.X, p.Y) == 0 {
			t.Fatal("E should open the door too")
		}
		// Leaving the game inside and coming back.
		resp := make(chan *Player, 1)
		joinCmd{params: JoinParams{HasSaved: true, X: p.X, Y: p.Y}, resp: resp}.apply(w)
		if q := <-resp; q.X != float64(dx*tilemap.TileSize+16) || q.Y != float64((dy+1)*tilemap.TileSize+16) {
			t.Fatalf("building %d: back at %.0f,%.0f", plan.Kind, q.X, q.Y)
		}
	}
}

// At night the owners are behind their door, and answer it before bedtime.
func TestKnockingInside(t *testing.T) {
	w := dayWorld()
	p := joinAndGet(t, w, "ana")
	setHour(w, 21)
	w.placeNPCs()
	r := w.publicBuilding(BuildingCarpenter).Room
	p.X, p.Y = tileCenter(r.Home[0], r.Home[1]+1)
	w.tryInteract(p, r.Home[0], r.Home[1]-1)
	if m := lastDialogue(t, p); m.NPC != npcCarpenter {
		t.Fatalf("nobody answered: %+v", m)
	}
}
