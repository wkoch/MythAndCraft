package game

// While someone has the pause menu open they are out of the world: creatures
// don't notice them, nothing hurts them and they can't do anything. Time goes
// on for everyone else.

// setAway opens or closes a player's pause menu.
func (w *World) setAway(p *Player, away bool) {
	if p.Away == away {
		return
	}
	p.Away = away
	if !away {
		return
	}
	p.Input = Input{Seq: p.LastSeq}
	p.MineActive, p.MineDamage = false, 0
	p.Chill = 0
	w.stopFishing(p)
	if p.Sleep == SleepGround { // resting without any danger would be too easy
		p.Sleep = Awake
	}
}

// actor returns a player who can act right now, or nil.
func (w *World) actor(id string) *Player {
	if p := w.players[id]; p != nil && !p.Away {
		return p
	}
	return nil
}
