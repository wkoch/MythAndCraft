package game

import (
	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// The map up close: every tile of the chunks a player has been to, one letter
// each. The letters of the land are the same as Overview's.

const surveyMost = 24 // chunks in one answer

var surveyLetters = map[tilemap.Tile]byte{
	tilemap.TileGrass: 'p', tilemap.TileDirt: 'r', tilemap.TileSand: 'b', tilemap.TileStone: 'q', tilemap.TileWater: 'a', tilemap.TileDeep: 'd',
	tilemap.TileSnow: 's', tilemap.TileSwamp: 'w', tilemap.TileIce: 'i', tilemap.TilePath: 'r', tilemap.TileAsphalt: 'y',
	tilemap.TileTree: 't', tilemap.TileRock: 'o', tilemap.TileTallGrass: 'u', tilemap.TileBush: 'u', tilemap.TileBushBare: 'u', tilemap.TileWildGrain: 'u',
	tilemap.TileBuilding: 'h', tilemap.TileFloor: 'h', tilemap.TileMineDoor: 'n', tilemap.TileOilSeep: 'l',
	tilemap.TileCampfire: 'f', tilemap.TileBonfire: 'f', tilemap.TileRail: 'x', tilemap.TileRailBridge: 'x', tilemap.TileSoil: 'c',
}

func surveyLetter(t, ground tilemap.Tile) byte {
	if c, ok := surveyLetters[t]; ok {
		return c
	}
	switch {
	case t.IsCrop():
		return 'c'
	case t.IsOre():
		return 'e'
	case t.IsSolid() && t.HP() > 0, placed(t):
		return 'k' // built by someone
	}
	if c, ok := surveyLetters[ground]; ok {
		return c
	}
	return 'p'
}

// trySurvey answers with the chunks asked for, those the player has seen.
func (w *World) trySurvey(p *Player, list []int) {
	msg := proto.Survey{T: proto.TypeSurvey}
	for _, i := range list[:min(len(list), surveyMost)] {
		cx, cy := i%w.tmap.WidthChunks, i/w.tmap.WidthChunks
		if i < 0 || cy >= w.tmap.HeightChunks || i/8 >= len(p.Life.Seen) || p.Life.Seen[i/8]&(1<<(i%8)) == 0 {
			continue
		}
		cells := make([]byte, 0, tilemap.ChunkTiles)
		c := w.tmap.EnsureChunk(cx, cy)
		for n, t := range c.Tiles {
			ground := t
			if _, ok := surveyLetters[t]; !ok {
				ground = w.tmap.GroundAt(cx*tilemap.ChunkSize+n%tilemap.ChunkSize, cy*tilemap.ChunkSize+n/tilemap.ChunkSize)
			}
			cells = append(cells, surveyLetter(t, ground))
		}
		msg.Chunks = append(msg.Chunks, proto.SurveyChunk{I: i, Cells: string(cells)})
	}
	if len(msg.Chunks) > 0 {
		w.send(p, msg)
	}
}
