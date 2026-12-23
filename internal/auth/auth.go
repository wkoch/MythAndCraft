// Package auth handles player identity: password hashing (bcrypt) and
// in-memory session tokens. Tokens are deliberately not persisted — a
// server restart invalidates them and clients re-login, which is an
// acceptable trade for not storing long-lived credentials on disk.
package auth

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"strings"
	"sync"

	"golang.org/x/crypto/bcrypt"
)

// BcryptCost is the work factor for password hashing. 12 is a sensible
// 2020s default: noticeably slower than the bcrypt default (10) to brute
// force, still well under ~100ms per hash on commodity hardware.
const BcryptCost = 12

// MinPasswordLen is the shortest password we accept at registration.
const MinPasswordLen = 6

// MaxNameLen / MinNameLen bound account names.
const (
	MinNameLen = 2
	MaxNameLen = 24
)

var (
	// ErrWeakPassword is returned by HashPassword for too-short inputs.
	ErrWeakPassword = errors.New("password too short")
	// ErrInvalidName is returned by ValidateName for malformed names.
	ErrInvalidName = errors.New("invalid name")
)

// HashPassword bcrypt-hashes a plaintext password. Rejects passwords
// shorter than MinPasswordLen before hashing.
func HashPassword(plain string) (string, error) {
	if len(plain) < MinPasswordLen {
		return "", ErrWeakPassword
	}
	h, err := bcrypt.GenerateFromPassword([]byte(plain), BcryptCost)
	if err != nil {
		return "", err
	}
	return string(h), nil
}

// CheckPassword reports whether plain matches the stored bcrypt hash.
// Constant-time within bcrypt; safe against timing oracles on the compare.
func CheckPassword(hash, plain string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(plain)) == nil
}

// ValidateName trims and checks an account name. Returns the cleaned name
// or ErrInvalidName. Names are case-sensitive but surrounding space is
// stripped so " bob " and "bob" can't both register.
func ValidateName(name string) (string, error) {
	n := strings.TrimSpace(name)
	if len(n) < MinNameLen || len(n) > MaxNameLen {
		return "", ErrInvalidName
	}
	for _, r := range n {
		// Disallow control chars and the few delimiters that would break
		// URL/query handling. Everything else (unicode letters, digits) ok.
		if r < 0x20 || r == '/' || r == '?' || r == '&' || r == '#' {
			return "", ErrInvalidName
		}
	}
	return n, nil
}

// Sessions is a concurrency-safe token → account-name registry.
type Sessions struct {
	mu      sync.RWMutex
	byToken map[string]string
}

// NewSessions builds an empty session store.
func NewSessions() *Sessions {
	return &Sessions{byToken: make(map[string]string)}
}

// Create mints a fresh random token bound to name and returns it.
func (s *Sessions) Create(name string) (string, error) {
	var b [32]byte
	if _, err := rand.Read(b[:]); err != nil {
		return "", err
	}
	tok := hex.EncodeToString(b[:])
	s.mu.Lock()
	s.byToken[tok] = name
	s.mu.Unlock()
	return tok, nil
}

// Resolve returns the account name for a token, or ("", false) if unknown.
func (s *Sessions) Resolve(token string) (string, bool) {
	if token == "" {
		return "", false
	}
	s.mu.RLock()
	name, ok := s.byToken[token]
	s.mu.RUnlock()
	return name, ok
}

// Revoke drops a token (e.g. on explicit logout). No-op if unknown.
func (s *Sessions) Revoke(token string) {
	s.mu.Lock()
	delete(s.byToken, token)
	s.mu.Unlock()
}
