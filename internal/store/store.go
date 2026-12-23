// Package store handles SQLite persistence for the world state.
//
// Access is serialized — we rely on SQLite's internal locking and keep
// MaxOpenConns at 1 to avoid "database is locked" errors. All write
// traffic funnels through the persister goroutine; reads happen only at
// startup and on WS connect (player lookup).
package store

import (
	"database/sql"

	_ "modernc.org/sqlite"
)

// Store wraps a *sql.DB with schema migrations applied.
type Store struct {
	db *sql.DB
}

// Open opens (or creates) a SQLite database at path and runs pending
// migrations.
func Open(path string) (*Store, error) {
	db, err := sql.Open("sqlite", path+"?_pragma=journal_mode(WAL)&_pragma=synchronous(NORMAL)&_pragma=foreign_keys(ON)")
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1)
	if err := migrate(db); err != nil {
		db.Close()
		return nil, err
	}
	return &Store{db: db}, nil
}

func (s *Store) Close() error { return s.db.Close() }
