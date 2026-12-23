package store

// LoadHouses returns the owner of every claimed house, keyed by house ID.
// Called once at boot to restore ownership onto the authored zones.
func (s *Store) LoadHouses() (map[int]string, error) {
	rows, err := s.db.Query(`SELECT id, owner FROM houses`)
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

// SetHouseOwner upserts a house's owner.
func (s *Store) SetHouseOwner(id int, owner string) error {
	_, err := s.db.Exec(
		`INSERT INTO houses(id, owner) VALUES(?,?)
		 ON CONFLICT(id) DO UPDATE SET owner = excluded.owner`,
		id, owner,
	)
	return err
}
