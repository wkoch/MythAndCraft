package game

import (
	"encoding/json"
	"fmt"
	"math"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// The day cycle: calendar, sleep and the hospital. Time never waits for
// anyone. A player has a single bar, energy (Player.HP): work, cold and
// attacks spend it, food and sleep give it back, and running out of it means
// waking up in the hospital with a bill. Nobody dies.

const (
	// HourTicks is one in-game hour: 50 s at 20 Hz, so a day takes 20 min.
	HourTicks      = 1000
	DayLengthTicks = 24 * HourTicks

	DawnHour  = 6  // the date changes here
	DuskHour  = 19 // warning that the night is coming
	NightHour = 20 // beasts are out from here to dawn
	SleepHour = 18 // earliest hour to fall asleep

	SeasonDays = 7
)

// Season is a stable wire identifier.
type Season uint8

const (
	Spring Season = iota
	Summer
	Autumn
	Winter
)

var seasonNames = [...]string{"primavera", "verão", "outono", "inverno"}

// Energy tuning.
const (
	EnergyBreak = 2 // breaking a tile (tree, rock, wall...)
	EnergyFarm  = 1 // tilling or watering one tile

	AwakePenaltyPct = 20 // share of the bar lost by staying up all night
	GroundRestPct   = 25 // most that a night in the open gives back

	bedSecondsToFull    = 25.0
	groundSecondsToFull = 100.0
	minSleepSeconds     = 10.0 // shorter naps don't count as a night's sleep
)

// HospitalBill is charged each time a player runs out of energy. What they
// can't pay becomes debt.
const HospitalBill = 40

// SleepState says how a player is sleeping. Stable on the wire.
type SleepState uint8

const (
	Awake       SleepState = 0
	SleepBed    SleepState = 1
	SleepGround SleepState = 2
)

// TimeOfDay returns the point in the day as 0..1: 0 = midnight, 0.5 = noon.
func (w *World) TimeOfDay() float64 {
	return float64(w.clock%DayLengthTicks) / DayLengthTicks
}

func (w *World) hour() int { return int(w.clock % DayLengthTicks / HourTicks) }

// Day is the calendar day, from 1. A night belongs to the day it began in.
func (w *World) Day() int {
	return int((w.clock + DayLengthTicks - DawnHour*HourTicks) / DayLengthTicks)
}

// SeasonNow returns the current season.
func (w *World) SeasonNow() Season { return Season((w.Day() - 1) / SeasonDays % 4) }

// isNight reports whether the beasts are out.
func (w *World) isNight() bool { h := w.hour(); return h >= NightHour || h < DawnHour }

func (w *World) canSleepNow() bool { h := w.hour(); return h >= SleepHour || h < DawnHour }

// nightFactor goes smoothly from 0 at noon to 1 at midnight.
func (w *World) nightFactor() float64 {
	return (math.Cos(2*math.Pi*w.TimeOfDay()) + 1) / 2
}

// tickClock advances time by one tick and runs what happens at given hours.
func (w *World) tickClock() {
	w.clock++
	switch w.clock % DayLengthTicks {
	case DuskHour * HourTicks:
		if w.isFestival() {
			w.broadcastSys("Hoje é a Noite das Lanternas: a névoa não desce, e os moradores ficam na praça até as 21h.")
			break
		}
		w.broadcastSys("Está anoitecendo. As feras saem à noite: procure uma cama ou volte para a cidade.")
	case (MistHour - 1) * HourTicks:
		if !w.isFestival() {
			w.broadcastSys("Às 23h a névoa desce sobre a vila. É hora de voltar para casa.")
		}
	case DawnHour * HourTicks:
		w.newDay()
	}
	if w.clock >= w.weatherUntil {
		w.changeWeather()
	}
}

// newDay settles the night for everyone and starts the next day.
func (w *World) newDay() {
	night := w.Day() - 1
	today := fmt.Sprintf("Dia %d de %s.", (w.Day()-1)%SeasonDays+1, seasonNames[w.SeasonNow()])
	for _, p := range w.players {
		if p.SleptDay == night {
			w.sendSysMsg(p, "Bom dia! "+today)
		} else {
			w.drain(p, p.MaxHP()*AwakePenaltyPct/100)
			w.sendSysMsg(p, today+" Você passou a noite sem dormir e perdeu energia.")
		}
		p.Sleep, p.SleepTime, p.RestAccum, p.GroundRest = Awake, 0, 0, 0
	}
	if (w.Day()-1)%SeasonDays == 0 {
		w.broadcastSys(w.seasonNews())
		w.dressGarden()
	} else if (w.Day()-1)%SeasonDays == SeasonDays-1 {
		w.broadcastSys("Último dia da estação: amanhã, as plantas que são só dela param de crescer.")
	}
	w.dryCrops()
	w.broadcastSky()
}

// drain spends energy. Reaching zero is settled by sendFaintedToHospital.
func (w *World) drain(p *Player, n int16) {
	low := p.MaxHP() / 5
	before := p.HP
	p.HP = max(0, p.HP-n)
	if before > low && p.HP <= low && p.HP > 0 {
		w.sendSysMsg(p, "Você está com pouca energia. Coma algo ou durma.")
	}
}

// trySleep puts a player to sleep in the bed centered at (x, y), or on the
// ground where they are.
func (w *World) trySleep(p *Player, how SleepState, x, y float64) {
	if p.Sleep != Awake {
		p.Sleep = Awake
		return
	}
	if !w.canSleepNow() {
		w.sendSysMsg(p, "Ainda é cedo. Dá para dormir das 18h às 6h.")
		return
	}
	if how == SleepBed {
		for _, q := range w.players {
			if q != p && q.Sleep == SleepBed && q.X == x && q.Y == y {
				w.sendSysMsg(p, "Já tem alguém dormindo nesta cama.")
				return
			}
		}
		p.X, p.Y = x, y
	}
	w.stopFishing(p)
	p.Sleep, p.SleepTime, p.RestAccum = how, 0, 0
	p.Vehicle = VehicleNone
	p.MineActive, p.MineDamage = false, 0
	p.Input = Input{Seq: p.Input.Seq} // keys held before lying down don't wake
}

// tickSleep gives energy back to sleepers. Moving or acting wakes them up.
func (w *World) tickSleep(dt float64) {
	for _, p := range w.players {
		if p.Sleep == Awake {
			continue
		}
		in := p.Input
		if in.Up || in.Down || in.Left || in.Right || in.Mine {
			p.Sleep = Awake
			continue
		}
		p.SleepTime += dt
		if p.SleepTime >= minSleepSeconds {
			p.SleptDay = w.Day()
		}
		full := p.MaxHP()
		secs := bedSecondsToFull
		if p.Sleep == SleepGround {
			secs = groundSecondsToFull
		}
		p.RestAccum += float64(full) / secs * dt
		add := int16(p.RestAccum)
		p.RestAccum -= float64(add)
		if p.Sleep == SleepGround {
			add = min(add, full*GroundRestPct/100-p.GroundRest)
			p.GroundRest += add
		}
		p.HP = min(full, p.HP+add)
	}
}

// sendFaintedToHospital moves everyone who ran out of energy to the hospital
// door, rested and billed. They keep their items and XP.
func (w *World) sendFaintedToHospital() {
	for _, p := range w.players {
		if p.HP > 0 {
			continue
		}
		bed := w.publicBuilding(BuildingHospital).Room.Bedside
		p.X, p.Y = tileCenter(bed[0], bed[1])
		p.HP = p.MaxHP()
		p.Sleep, p.Vehicle = Awake, VehicleNone
		p.MineActive, p.MineDamage = false, 0
		p.ColdAccum = 0
		p.Life.Spirit.Worry = min(p.Life.Spirit.Worry, worryAwaking)
		w.stopFishing(p)
		p.SleptDay = w.Day() // the hospital stay counts as rest
		bill := p.hospitalBill()
		paid := min(p.Money, bill)
		p.Money -= paid
		p.Debt += bill - paid
		w.send(p, proto.Fainted{T: proto.TypeFainted, Bill: bill, Paid: paid, Debt: p.Debt})
		w.savePlayer(p)
	}
}

// payDebt takes up to `amount` from the player's debt and returns how much
// was used.
func (p *Player) payDebt(amount int) int {
	n := min(amount, p.Debt)
	p.Debt -= n
	return n
}

// inSafeZone reports whether a pixel position is in the city or in one of its
// houses.
func (w *World) inSafeZone(x, y float64) bool {
	z := w.zoneAt(int(x)/tilemap.TileSize, int(y)/tilemap.TileSize)
	return z != nil && (z.Type == ZoneSafe || z.Type == ZoneHouse)
}

// send queues one message for a player, dropping it if their queue is full.
func (w *World) send(p *Player, msg any) {
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}
	select {
	case p.Outbound <- data:
	default:
	}
}

func (w *World) broadcastSys(text string) {
	for _, p := range w.players {
		w.sendSysMsg(p, text)
	}
}

type sleepCmd struct{ id string }

func (c sleepCmd) apply(w *World) {
	if p, ok := w.players[c.id]; ok {
		w.trySleep(p, SleepGround, 0, 0)
	}
}
