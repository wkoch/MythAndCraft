package store

// CropRecord is a persisted crop: its world-tile position, how many seconds
// it has grown and whether its soil is wet.
type CropRecord struct {
	TX, TY int
	Kind   uint8
	Grown  int64
	Wet    bool
}

// LoadCrops returns every persisted crop. Called once at boot.
func (s *Store) LoadCrops() ([]CropRecord, error) {
	rows, err := s.db.Query(`SELECT tx, ty, kind, grown, wet FROM crops`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []CropRecord
	for rows.Next() {
		var c CropRecord
		if err := rows.Scan(&c.TX, &c.TY, &c.Kind, &c.Grown, &c.Wet); err != nil {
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
	stmt, err := tx.Prepare(`INSERT INTO crops(tx, ty, kind, grown, wet) VALUES(?,?,?,?,?)
		ON CONFLICT(tx, ty) DO UPDATE SET kind = excluded.kind, grown = excluded.grown, wet = excluded.wet`)
	if err != nil {
		return err
	}
	defer stmt.Close()
	for _, c := range batch {
		if _, err := stmt.Exec(c.TX, c.TY, c.Kind, c.Grown, c.Wet); err != nil {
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
