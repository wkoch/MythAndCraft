package store

import (
	"database/sql"
	"errors"
)

// PlayerRecord is the persisted state for a named player. Inventory is
// a JSON blob owned by the game package (store doesn't know item IDs).
type PlayerRecord struct {
	Name      string
	X, Y      float64
	Inventory string
	XP        int
	Money     int

	HasSpawn       bool
	SpawnX, SpawnY float64

	Energy   int // 0 = never saved
	Debt     int
	Day      int // calendar day of the save
	SleptDay int

	Life string // JSON owned by the game package
}

// ErrNotFound is returned by GetPlayer when the name isn't in the table.
var ErrNotFound = errors.New("player not found")

// GetPlayer looks up a persisted player by name.
func (s *Store) GetPlayer(name string) (PlayerRecord, error) {
	var p PlayerRecord
	err := s.db.QueryRow(`SELECT name, x, y, inventory, xp, money, has_spawn, spawn_x, spawn_y, energy, debt, day, slept_day, life FROM players WHERE name = ?`, name).
		Scan(&p.Name, &p.X, &p.Y, &p.Inventory, &p.XP, &p.Money, &p.HasSpawn, &p.SpawnX, &p.SpawnY,
			&p.Energy, &p.Debt, &p.Day, &p.SleptDay, &p.Life)
	if errors.Is(err, sql.ErrNoRows) {
		return p, ErrNotFound
	}
	return p, err
}

// UpsertPlayers writes a batch in a single transaction.
func (s *Store) UpsertPlayers(batch []PlayerRecord) error {
	if len(batch) == 0 {
		return nil
	}
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	stmt, err := tx.Prepare(`INSERT INTO players(name, x, y, inventory, xp, money, has_spawn, spawn_x, spawn_y,
			energy, debt, day, slept_day, life) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)
		ON CONFLICT(name) DO UPDATE SET
			x = excluded.x,
			y = excluded.y,
			inventory = excluded.inventory,
			xp = excluded.xp,
			money = excluded.money,
			has_spawn = excluded.has_spawn,
			spawn_x = excluded.spawn_x,
			spawn_y = excluded.spawn_y,
			energy = excluded.energy,
			debt = excluded.debt,
			day = excluded.day,
			slept_day = excluded.slept_day,
			life = excluded.life`)
	if err != nil {
		return err
	}
	defer stmt.Close()
	for _, p := range batch {
		if _, err := stmt.Exec(p.Name, p.X, p.Y, p.Inventory, p.XP, p.Money, p.HasSpawn, p.SpawnX, p.SpawnY,
			p.Energy, p.Debt, p.Day, p.SleptDay, p.Life); err != nil {
			return err
		}
	}
	return tx.Commit()
}
