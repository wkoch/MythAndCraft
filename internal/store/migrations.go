package store

import (
	"database/sql"
	"errors"
	"fmt"
)

// migrations is an append-only list of schema changes. The index (1-based)
// is stored in PRAGMA user_version — the migrator applies everything from
// user_version to len(migrations). Never renumber, never edit in place;
// only append.
var migrations = []string{
	// v1: initial schema
	`CREATE TABLE world (
		key   TEXT PRIMARY KEY,
		value TEXT NOT NULL
	);
	CREATE TABLE tile_overrides (
		cx   INTEGER NOT NULL,
		cy   INTEGER NOT NULL,
		lx   INTEGER NOT NULL,
		ly   INTEGER NOT NULL,
		tile INTEGER NOT NULL,
		PRIMARY KEY (cx, cy, lx, ly)
	);
	CREATE TABLE players (
		name      TEXT PRIMARY KEY,
		x         REAL NOT NULL,
		y         REAL NOT NULL,
		inventory TEXT NOT NULL
	);`,

	// v2: progression — player XP (level is derived at runtime).
	`ALTER TABLE players ADD COLUMN xp INTEGER NOT NULL DEFAULT 0;`,

	// v3: personal respawn point (M12 beds). has_spawn gates whether
	// (spawn_x, spawn_y) override the map's central spawn on death.
	`ALTER TABLE players ADD COLUMN has_spawn INTEGER NOT NULL DEFAULT 0;
	 ALTER TABLE players ADD COLUMN spawn_x   REAL    NOT NULL DEFAULT 0;
	 ALTER TABLE players ADD COLUMN spawn_y   REAL    NOT NULL DEFAULT 0;`,

	// v4: accounts (M13 auth). Password is a bcrypt hash; the account name
	// is the same key the players table uses, tying identity to a login.
	// Pre-existing player rows have no account and stay inaccessible until
	// someone registers that name — acceptable for dev data.
	`CREATE TABLE accounts (
		name          TEXT    PRIMARY KEY,
		password_hash TEXT    NOT NULL,
		created_at    INTEGER NOT NULL
	);`,

	// v5: chest storage (M12.5). One row per placed chest, keyed by world
	// tile coords. inventory is the same JSON blob format players use.
	`CREATE TABLE containers (
		tx        INTEGER NOT NULL,
		ty        INTEGER NOT NULL,
		inventory TEXT    NOT NULL,
		PRIMARY KEY (tx, ty)
	);`,

	// v6: in-game currency (M14). Earned by selling loot.
	`ALTER TABLE players ADD COLUMN money INTEGER NOT NULL DEFAULT 0;`,

	// v7: house ownership (M16.7). id matches the authored house zone ID;
	// only claimed houses get a row.
	`CREATE TABLE houses (
		id    INTEGER PRIMARY KEY,
		owner TEXT NOT NULL
	);`,

	// v8: farm ownership (M17). id matches the authored farm zone ID
	// (offset from house IDs to keep the ZoneUpdate ID space disjoint);
	// only purchased farms get a row.
	`CREATE TABLE farms (
		id    INTEGER PRIMARY KEY,
		owner TEXT NOT NULL
	);`,

	// v9: crops (M18). One row per planted soil tile, keyed by world
	// coords. planted is a Unix timestamp; growth stage is derived from
	// elapsed time at load, so crops keep maturing across restarts.
	`CREATE TABLE crops (
		tx      INTEGER NOT NULL,
		ty      INTEGER NOT NULL,
		planted INTEGER NOT NULL,
		PRIMARY KEY (tx, ty)
	);`,

	// v10: livestock (M19). One row per placed animal. last_produce is a
	// Unix timestamp; readiness is derived from elapsed time at load, so an
	// animal's produce timer survives restarts.
	`CREATE TABLE animals (
		id           INTEGER PRIMARY KEY,
		type         INTEGER NOT NULL,
		x            REAL    NOT NULL,
		y            REAL    NOT NULL,
		owner        TEXT    NOT NULL,
		last_produce INTEGER NOT NULL
	);`,

	// v11: character look. A short code owned by the game package; empty
	// until the player creates their character.
	`ALTER TABLE accounts ADD COLUMN look TEXT NOT NULL DEFAULT '';`,

	// v12: energy, hospital debt and sleep. Crops now store how long they
	// have grown (seconds) instead of when they were planted; stages went
	// from 2 to 5 minutes, so old progress is scaled by 5/2.
	`ALTER TABLE players ADD COLUMN energy INTEGER NOT NULL DEFAULT 0;
	ALTER TABLE players ADD COLUMN debt INTEGER NOT NULL DEFAULT 0;
	ALTER TABLE players ADD COLUMN day INTEGER NOT NULL DEFAULT 0;
	ALTER TABLE players ADD COLUMN slept_day INTEGER NOT NULL DEFAULT 0;
	ALTER TABLE crops ADD COLUMN grown INTEGER NOT NULL DEFAULT 0;
	ALTER TABLE crops ADD COLUMN wet INTEGER NOT NULL DEFAULT 0;
	UPDATE crops SET grown = MAX(0, CAST(strftime('%s','now') AS INTEGER) - planted) * 5 / 2;
	ALTER TABLE crops DROP COLUMN planted;`,

	// v13: jobs and story progress, as JSON owned by the game package.
	`ALTER TABLE players ADD COLUMN life TEXT NOT NULL DEFAULT '';`,

	// v14: what each crop is (game.CropKind). Everything so far is wheat, 0.
	`ALTER TABLE crops ADD COLUMN kind INTEGER NOT NULL DEFAULT 0;`,

	// v15: the world of the eras. It has another map and other rules, so older
	// saves aren't converted (see migrate); this only runs on new files.
	`DROP TABLE houses;
	DROP TABLE farms;
	ALTER TABLE players DROP COLUMN xp;
	ALTER TABLE players DROP COLUMN money;
	ALTER TABLE players DROP COLUMN debt;
	ALTER TABLE players DROP COLUMN has_spawn;
	ALTER TABLE players DROP COLUMN spawn_x;
	ALTER TABLE players DROP COLUMN spawn_y;
	CREATE TABLE things (
		kind TEXT NOT NULL,
		id   TEXT NOT NULL,
		data TEXT NOT NULL,
		PRIMARY KEY (kind, id)
	);`,
}

const firstEras = 15 // schema of the first save with this world

// ErrOldSave means the file belongs to the game before the eras.
var ErrOldSave = errors.New("este arquivo é de um mundo de antes das eras; use outro com -db")

func migrate(db *sql.DB) error {
	var version int
	if err := db.QueryRow("PRAGMA user_version").Scan(&version); err != nil {
		return fmt.Errorf("read user_version: %w", err)
	}
	if version > 0 && version < firstEras {
		return ErrOldSave // and leave it untouched
	}
	for i := version; i < len(migrations); i++ {
		tx, err := db.Begin()
		if err != nil {
			return fmt.Errorf("begin migration %d: %w", i+1, err)
		}
		if _, err := tx.Exec(migrations[i]); err != nil {
			tx.Rollback()
			return fmt.Errorf("apply migration %d: %w", i+1, err)
		}
		// user_version cannot be parameterized; i+1 is always a safe int.
		if _, err := tx.Exec(fmt.Sprintf("PRAGMA user_version = %d", i+1)); err != nil {
			tx.Rollback()
			return fmt.Errorf("set user_version %d: %w", i+1, err)
		}
		if err := tx.Commit(); err != nil {
			return fmt.Errorf("commit migration %d: %w", i+1, err)
		}
	}
	return nil
}
