package game

import "github.com/wkoch/MythAndCraft/internal/tilemap"

// The rooms inside the city's public buildings. Each has a level of the map to
// itself, after the mine's floors, and people come and go by stepping on a
// doorway. They are part of the authored map: nothing in them is saved.

// Room is the inside of a building: a rectangle, walls included.
type Room struct {
	TX, TY, W, H int
	Door         [2]int // the doorway, in the bottom wall
	Home         [2]int // in front of the door to where the owners live
	Bedside      [2]int // hospital: where people wake up
}

func (r *Room) contains(tx, ty int) bool {
	return tx >= r.TX && tx < r.TX+r.W && ty >= r.TY && ty < r.TY+r.H
}

// roomTiles is what each letter of a room's plan stands for.
var roomTiles = map[byte]tilemap.Tile{
	'#': tilemap.TileRoomWall,
	'.': tilemap.TileRoomFloor,
	'!': tilemap.TileRoomFloor, // Bedside
	'=': tilemap.TileDoorway,
	'P': tilemap.TileHomeDoor,
	'M': tilemap.TileMarket,
	'H': tilemap.TileHospital,
	'F': tilemap.TileForge,
	'c': tilemap.TileCounter,
	'S': tilemap.TileShelf,
	'T': tilemap.TileTable,
	'h': tilemap.TileChair,
	'p': tilemap.TilePlant,
	'C': tilemap.TileCrate,
	'b': tilemap.TileBarrel,
	'B': tilemap.TilePatientBed,
	'q': tilemap.TileBedFoot,
	'W': tilemap.TileWorkbench,
	'L': tilemap.TileLumber,
	'A': tilemap.TileAnvil,
	'R': tilemap.TileToolRack,
	'D': tilemap.TileDesk,
	'n': tilemap.TileBench,
}

// roomPlans draws the rooms. P is the door to where the owners live.
var roomPlans = []struct {
	Kind BuildingKind
	Plan []string
}{
	{BuildingHall, []string{
		"########P####",
		"#SSS.......p#",
		"#...........#",
		"#....DDD....#",
		"#...........#",
		"#..nn...nn..#",
		"#...........#",
		"#p.........p#",
		"######=######",
	}},
	{BuildingMarket, []string{
		"###########P#",
		"#SSSSSS.....#",
		"#...........#",
		"#.......MMMc#",
		"#CC.........#",
		"#CC.CC...b..#",
		"#...CC..bb..#",
		"#p..........#",
		"######=######",
	}},
	{BuildingHospital, []string{
		"####P########",
		"#SS........p#",
		"#........B.B#",
		"#HHHc....q.q#",
		"#...........#",
		"#........B.B#",
		"#nn.....!q.q#",
		"#p..........#",
		"######=######",
	}},
	{BuildingCarpenter, []string{
		"########P####",
		"#LL.......RR#",
		"#LL.........#",
		"#....WW.....#",
		"#...........#",
		"#.......WW..#",
		"#hTh........#",
		"#b.........p#",
		"######=######",
	}},
	{BuildingForge, []string{
		"##P##########",
		"#..FF...RRRb#",
		"#...........#",
		"#....A......#",
		"#...........#",
		"#CC......cc.#",
		"#CC.........#",
		"#b.........C#",
		"######=######",
	}},
}

// setupRooms builds the rooms and joins each to its building's door.
func (w *World) setupRooms() {
	w.doors = map[[2]int][2]int{}
	for i, plan := range roomPlans {
		b := w.publicBuilding(plan.Kind)
		ox, oy := w.floorOrigin(MineFloors + 1 + i)
		// Inside one chunk, so that a single message brings the whole room.
		r := &Room{TX: ox + tilemap.ChunkSize + 9, TY: oy + tilemap.ChunkSize + 11, W: len(plan.Plan[0]), H: len(plan.Plan)}
		for y, row := range plan.Plan {
			for x := 0; x < len(row); x++ {
				at, t := [2]int{r.TX + x, r.TY + y}, roomTiles[row[x]]
				w.tmap.SetTile(at[0], at[1], t)
				switch t {
				case tilemap.TileDoorway:
					r.Door = at
				case tilemap.TileHomeDoor:
					r.Home = [2]int{at[0], at[1] + 1}
				case tilemap.TileMarket:
					w.marketTiles = append(w.marketTiles, at)
				case tilemap.TileHospital:
					w.hospitalTiles = append(w.hospitalTiles, at)
				case tilemap.TileForge:
					w.forgeTiles = append(w.forgeTiles, at)
				}
				if row[x] == '!' {
					r.Bedside = at
				}
			}
		}
		dx, dy := b.Door()
		w.put(dx-w.centerX, dy-w.centerY, tilemap.TileDoorway)
		w.doors[[2]int{dx, dy}], w.doors[r.Door] = r.Door, [2]int{dx, dy}
		b.Room = r
		w.zones = append(w.zones, &Zone{Type: ZoneSafe, MinTX: r.TX, MinTY: r.TY, MaxTX: r.TX + r.W - 1, MaxTY: r.TY + r.H - 1})
	}
}

// publicBuilding returns the city's only building of a kind.
func (w *World) publicBuilding(kind BuildingKind) *Building {
	for _, b := range w.buildings {
		if b.Kind == kind {
			return b
		}
	}
	return nil
}

// buildingAround returns the building whose room a tile is in, or nil.
func (w *World) buildingAround(tx, ty int) *Building {
	for _, b := range w.buildings {
		if b.Room != nil && b.Room.contains(tx, ty) {
			return b
		}
	}
	return nil
}

// tryDoor takes a player through the doorway at (tx, ty), if there is one.
func (w *World) tryDoor(p *Player, tx, ty int) {
	to, ok := w.doors[[2]int{tx, ty}]
	if !ok {
		return
	}
	p.Vehicle, p.Sleep = VehicleNone, Awake
	p.MineActive, p.MineDamage = false, 0
	w.stopFishing(p)
	step := 1 // out, to the street
	if w.floorOfTile(to[0], to[1]) > 0 {
		step = -1
	}
	p.X, p.Y = tileCenter(to[0], to[1]+step)
}

// leaveRoom puts whoever is on a room's level in front of its building.
// Returns false for the surface and the mine.
func (w *World) leaveRoom(p *Player) bool {
	i := w.levelOf(p.X, p.Y) - MineFloors - 1
	if i < 0 {
		return false
	}
	p.X, p.Y = w.tmap.SpawnX(), w.tmap.SpawnY()
	if i < len(roomPlans) {
		dx, dy := w.publicBuilding(roomPlans[i].Kind).Door()
		p.X, p.Y = tileCenter(dx, dy+1)
	}
	return true
}
