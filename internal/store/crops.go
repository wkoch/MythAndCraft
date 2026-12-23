package store

// CropRecord is a persisted crop: its world-tile position and the Unix
// timestamp it was planted. Growth stage is derived from elapsed time by
// the game package, so it isn't stored — a crop keeps maturing across
// restarts.
type CropRecord struct {
	TX, TY  int
	Planted int64
}

// LoadCrops returns every persisted crop. Called once at boot.
func (s *Store) LoadCrops() ([]CropRecord, error) {
	rows, err := s.db.Query(`SELECT tx, ty, planted FROM crops`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []CropRecord
	for rows.Next() {
		var c CropRecord
		if err := rows.Scan(&c.TX, &c.TY, &c.Planted); err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

// UpsertCrops writes a batch of crops in a single transaction.
func (s *Store) UpsertCrops(batch []CropRecord) error {
	if len(batch) == 0 {
		return nil
	}
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	stmt, err := tx.Prepare(`INSERT INTO crops(tx, ty, planted) VALUES(?,?,?)
		ON CONFLICT(tx, ty) DO UPDATE SET planted = excluded.planted`)
	if err != nil {
		return err
	}
	defer stmt.Close()
	for _, c := range batch {
		if _, err := stmt.Exec(c.TX, c.TY, c.Planted); err != nil {
			return err
		}
	}
	return tx.Commit()
}

// DeleteCrop removes the crop at (tx, ty). No-op if absent.
func (s *Store) DeleteCrop(tx, ty int) error {
	_, err := s.db.Exec(`DELETE FROM crops WHERE tx = ? AND ty = ?`, tx, ty)
	return err
}
