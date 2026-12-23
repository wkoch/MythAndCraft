package store

import (
	"database/sql"
	"errors"
	"fmt"
	"os"
)

// Layout returns the version of the authored map this save was made for.
// Saves from before versions existed return 1.
func (s *Store) Layout() (int, error) {
	var v int
	err := s.db.QueryRow(`SELECT value FROM world WHERE key = 'layout'`).Scan(&v)
	if errors.Is(err, sql.ErrNoRows) {
		return 1, nil
	}
	return v, err
}

// Backup writes a copy of the whole database to path. An existing file is
// left alone: it is an earlier copy.
func (s *Store) Backup(path string) error {
	if _, err := os.Stat(path); err == nil {
		return nil
	}
	_, err := s.db.Exec(`VACUUM INTO ?`, path)
	return err
}

// LayoutMove is what changes in a save when the authored map moves.
type LayoutMove struct {
	Version  int
	Tiles    []TileOverride    // edits to forget
	Chests   []ContainerRecord // chests to forget
	Crops    []CropRecord      // crops to forget
	Animals  []AnimalRecord    // animals to forget
	NewChest []ContainerRecord
	Houses   map[int]string
}

// ApplyLayout runs a LayoutMove, all or nothing.
func (s *Store) ApplyLayout(m LayoutMove) error {
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	run := func(query string, args ...any) {
		if err == nil {
			_, err = tx.Exec(query, args...)
		}
	}
	for _, t := range m.Tiles {
		run(`DELETE FROM tile_overrides WHERE cx = ? AND cy = ? AND lx = ? AND ly = ?`, t.CX, t.CY, t.LX, t.LY)
	}
	for _, c := range m.Chests {
		run(`DELETE FROM containers WHERE tx = ? AND ty = ?`, c.TX, c.TY)
	}
	for _, c := range m.Crops {
		run(`DELETE FROM crops WHERE tx = ? AND ty = ?`, c.TX, c.TY)
	}
	for _, a := range m.Animals {
		run(`DELETE FROM animals WHERE id = ?`, a.ID)
	}
	for _, c := range m.NewChest {
		run(`INSERT OR REPLACE INTO containers(tx, ty, inventory) VALUES(?, ?, ?)`, c.TX, c.TY, c.Inventory)
	}
	for id, owner := range m.Houses {
		run(`INSERT OR REPLACE INTO houses(id, owner) VALUES(?, ?)`, id, owner)
	}
	run(`INSERT OR REPLACE INTO world(key, value) VALUES('layout', ?)`, fmt.Sprint(m.Version))
	if err != nil {
		return err
	}
	return tx.Commit()
}
