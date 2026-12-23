package store

import (
	"database/sql"
	"errors"
	"time"
)

// ErrAccountExists is returned by CreateAccount when the name is taken.
var ErrAccountExists = errors.New("account already exists")

// CreateAccount inserts a new account with a pre-hashed password. Returns
// ErrAccountExists if the name is already registered. created_at is a unix
// timestamp (seconds).
func (s *Store) CreateAccount(name, passwordHash string) error {
	_, err := s.db.Exec(
		`INSERT INTO accounts(name, password_hash, created_at) VALUES(?,?,?)`,
		name, passwordHash, time.Now().Unix(),
	)
	if err == nil {
		return nil
	}
	// Driver-agnostic duplicate detection: if the row now exists, the
	// failure was a unique-name conflict (vs. a real DB error).
	if exists, qerr := s.accountExists(name); qerr == nil && exists {
		return ErrAccountExists
	}
	return err
}

// GetAccountHash returns the stored bcrypt hash for name, or ErrNotFound.
func (s *Store) GetAccountHash(name string) (string, error) {
	var hash string
	err := s.db.QueryRow(`SELECT password_hash FROM accounts WHERE name = ?`, name).Scan(&hash)
	if errors.Is(err, sql.ErrNoRows) {
		return "", ErrNotFound
	}
	return hash, err
}

// GetAccountLook returns the saved character look, "" if never chosen.
func (s *Store) GetAccountLook(name string) (string, error) {
	var look string
	err := s.db.QueryRow(`SELECT look FROM accounts WHERE name = ?`, name).Scan(&look)
	if errors.Is(err, sql.ErrNoRows) {
		return "", ErrNotFound
	}
	return look, err
}

// SetAccountLook saves the character look of an account.
func (s *Store) SetAccountLook(name, look string) error {
	_, err := s.db.Exec(`UPDATE accounts SET look = ? WHERE name = ?`, look, name)
	return err
}

func (s *Store) accountExists(name string) (bool, error) {
	var one int
	err := s.db.QueryRow(`SELECT 1 FROM accounts WHERE name = ?`, name).Scan(&one)
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	return err == nil, err
}
