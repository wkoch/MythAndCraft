package store

// ContainerRecord is a persisted chest: its world-tile position and a
// JSON inventory blob (same format as players, owned by the game package).
type ContainerRecord struct {
	TX, TY    int
	Inventory string
}

// LoadContainers returns every persisted chest. Called once at boot.
func (s *Store) LoadContainers() ([]ContainerRecord, error) {
	rows, err := s.db.Query(`SELECT tx, ty, inventory FROM containers`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []ContainerRecord
	for rows.Next() {
		var c ContainerRecord
		if err := rows.Scan(&c.TX, &c.TY, &c.Inventory); err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

// UpsertContainers writes a batch of chests in a single transaction.
func (s *Store) UpsertContainers(batch []ContainerRecord) error {
	if len(batch) == 0 {
		return nil
	}
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	stmt, err := tx.Prepare(`INSERT INTO containers(tx, ty, inventory) VALUES(?,?,?)
		ON CONFLICT(tx, ty) DO UPDATE SET inventory = excluded.inventory`)
	if err != nil {
		return err
	}
	defer stmt.Close()
	for _, c := range batch {
		if _, err := stmt.Exec(c.TX, c.TY, c.Inventory); err != nil {
			return err
		}
	}
	return tx.Commit()
}

// DeleteContainer removes the chest at (tx, ty). No-op if absent.
func (s *Store) DeleteContainer(tx, ty int) error {
	_, err := s.db.Exec(`DELETE FROM containers WHERE tx = ? AND ty = ?`, tx, ty)
	return err
}
