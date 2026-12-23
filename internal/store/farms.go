package store

// LoadFarms returns the owner of every purchased farm, keyed by farm ID.
// Called once at boot to restore ownership onto the authored zones.
func (s *Store) LoadFarms() (map[int]string, error) {
	rows, err := s.db.Query(`SELECT id, owner FROM farms`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make(map[int]string)
	for rows.Next() {
		var id int
		var owner string
		if err := rows.Scan(&id, &owner); err != nil {
			return nil, err
		}
		out[id] = owner
	}
	return out, rows.Err()
}

// SetFarmOwner upserts a farm's owner.
func (s *Store) SetFarmOwner(id int, owner string) error {
	_, err := s.db.Exec(
		`INSERT INTO farms(id, owner) VALUES(?,?)
		 ON CONFLICT(id) DO UPDATE SET owner = excluded.owner`,
		id, owner,
	)
	return err
}
