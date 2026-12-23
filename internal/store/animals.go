package store

// AnimalRecord is a persisted livestock entity: identity, kind, position,
// owner, and the Unix timestamp of its last produce (used to derive
// readiness at load, so an animal keeps its timer across restarts).
type AnimalRecord struct {
	ID          uint32
	Type        uint8
	X, Y        float64
	Owner       string
	LastProduce int64
}

// LoadAnimals returns every persisted animal. Called once at boot.
func (s *Store) LoadAnimals() ([]AnimalRecord, error) {
	rows, err := s.db.Query(`SELECT id, type, x, y, owner, last_produce FROM animals`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []AnimalRecord
	for rows.Next() {
		var a AnimalRecord
		if err := rows.Scan(&a.ID, &a.Type, &a.X, &a.Y, &a.Owner, &a.LastProduce); err != nil {
			return nil, err
		}
		out = append(out, a)
	}
	return out, rows.Err()
}

// UpsertAnimals writes a batch of animals in a single transaction.
func (s *Store) UpsertAnimals(batch []AnimalRecord) error {
	if len(batch) == 0 {
		return nil
	}
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	stmt, err := tx.Prepare(`INSERT INTO animals(id, type, x, y, owner, last_produce) VALUES(?,?,?,?,?,?)
		ON CONFLICT(id) DO UPDATE SET
			type = excluded.type, x = excluded.x, y = excluded.y,
			owner = excluded.owner, last_produce = excluded.last_produce`)
	if err != nil {
		return err
	}
	defer stmt.Close()
	for _, a := range batch {
		if _, err := stmt.Exec(a.ID, a.Type, a.X, a.Y, a.Owner, a.LastProduce); err != nil {
			return err
		}
	}
	return tx.Commit()
}

// DeleteAnimal removes the animal with the given id. No-op if absent.
func (s *Store) DeleteAnimal(id uint32) error {
	_, err := s.db.Exec(`DELETE FROM animals WHERE id = ?`, id)
	return err
}
