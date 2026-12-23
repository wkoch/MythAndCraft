package store

import (
	"strconv"
)

// WorldConfig is the persisted world identity. It's written once on
// first start and read on every subsequent start — flags are only used
// for the initial creation.
type WorldConfig struct {
	Seed  int64
	MapCW int
	MapCH int
}

// GetWorldConfig returns (cfg, true, nil) if all three keys exist and
// are sensible, otherwise (_, false, nil).
func (s *Store) GetWorldConfig() (WorldConfig, bool, error) {
	rows, err := s.db.Query("SELECT key, value FROM world")
	if err != nil {
		return WorldConfig{}, false, err
	}
	defer rows.Close()
	cfg := WorldConfig{}
	seen := map[string]bool{}
	for rows.Next() {
		var k, v string
		if err := rows.Scan(&k, &v); err != nil {
			return WorldConfig{}, false, err
		}
		seen[k] = true
		n, err := strconv.ParseInt(v, 10, 64)
		if err != nil {
			continue
		}
		switch k {
		case "seed":
			cfg.Seed = n
		case "map_cw":
			cfg.MapCW = int(n)
		case "map_ch":
			cfg.MapCH = int(n)
		}
	}
	if err := rows.Err(); err != nil {
		return WorldConfig{}, false, err
	}
	ok := seen["seed"] && seen["map_cw"] && seen["map_ch"] && cfg.MapCW > 0 && cfg.MapCH > 0
	return cfg, ok, nil
}

// SetWorldConfig writes seed/map dimensions, overwriting any previous
// values (first-run only in practice).
func (s *Store) SetWorldConfig(cfg WorldConfig) error {
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	stmt, err := tx.Prepare(`INSERT INTO world(key, value) VALUES(?, ?)
		ON CONFLICT(key) DO UPDATE SET value = excluded.value`)
	if err != nil {
		return err
	}
	defer stmt.Close()
	kv := [][2]string{
		{"seed", strconv.FormatInt(cfg.Seed, 10)},
		{"map_cw", strconv.Itoa(cfg.MapCW)},
		{"map_ch", strconv.Itoa(cfg.MapCH)},
	}
	for _, p := range kv {
		if _, err := stmt.Exec(p[0], p[1]); err != nil {
			return err
		}
	}
	return tx.Commit()
}
