package store

// TileOverride is a single-tile edit to the procedurally generated map.
// The tile_overrides table only needs rows for tiles that differ from
// the generator's output — i.e. anything a player has mined or placed.
type TileOverride struct {
	CX, CY, LX, LY int
	Tile           uint16
}

// LoadTileOverrides returns every override. Called once at startup.
func (s *Store) LoadTileOverrides() ([]TileOverride, error) {
	rows, err := s.db.Query("SELECT cx, cy, lx, ly, tile FROM tile_overrides")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []TileOverride
	for rows.Next() {
		var o TileOverride
		if err := rows.Scan(&o.CX, &o.CY, &o.LX, &o.LY, &o.Tile); err != nil {
			return nil, err
		}
		out = append(out, o)
	}
	return out, rows.Err()
}

// UpsertTileOverrides writes a batch in a single transaction. Called by
// the persister on each flush.
func (s *Store) UpsertTileOverrides(batch []TileOverride) error {
	if len(batch) == 0 {
		return nil
	}
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	stmt, err := tx.Prepare(`INSERT INTO tile_overrides(cx, cy, lx, ly, tile) VALUES(?,?,?,?,?)
		ON CONFLICT(cx, cy, lx, ly) DO UPDATE SET tile = excluded.tile`)
	if err != nil {
		return err
	}
	defer stmt.Close()
	for _, o := range batch {
		if _, err := stmt.Exec(o.CX, o.CY, o.LX, o.LY, o.Tile); err != nil {
			return err
		}
	}
	return tx.Commit()
}
