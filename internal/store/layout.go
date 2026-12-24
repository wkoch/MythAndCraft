package store

import "fmt"

// Thing is a small part of the world kept as JSON owned by the game package:
// a home, a campfire, what a clan knows, something that will grow back.
type Thing struct{ Kind, ID, Data string }

// LoadThings returns all of them. Called once at boot.
func (s *Store) LoadThings() ([]Thing, error) {
	rows, err := s.db.Query(`SELECT kind, id, data FROM things`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Thing
	for rows.Next() {
		var t Thing
		if err := rows.Scan(&t.Kind, &t.ID, &t.Data); err != nil {
			return nil, err
		}
		out = append(out, t)
	}
	return out, rows.Err()
}

// SaveThings writes a batch keyed by kind and ID. Empty data deletes.
func (s *Store) SaveThings(batch map[[2]string]string) error {
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	for k, data := range batch {
		if data == "" {
			_, err = tx.Exec(`DELETE FROM things WHERE kind = ? AND id = ?`, k[0], k[1])
		} else {
			_, err = tx.Exec(`INSERT INTO things(kind, id, data) VALUES(?, ?, ?)
				ON CONFLICT(kind, id) DO UPDATE SET data = excluded.data`, k[0], k[1], data)
		}
		if err != nil {
			return fmt.Errorf("%s %s: %w", k[0], k[1], err)
		}
	}
	return tx.Commit()
}
