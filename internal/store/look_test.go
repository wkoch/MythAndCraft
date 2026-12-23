package store

import (
	"path/filepath"
	"testing"
)

func TestAccountLookSurvivesReopen(t *testing.T) {
	path := filepath.Join(t.TempDir(), "look.db")
	s, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	if err := s.CreateAccount("ana", "hash"); err != nil {
		t.Fatal(err)
	}
	if l, err := s.GetAccountLook("ana"); err != nil || l != "" {
		t.Fatalf("a new account has no look yet, got %q, %v", l, err)
	}
	if err := s.SetAccountLook("ana", "15893b75b"); err != nil {
		t.Fatal(err)
	}
	s.Close()
	if s, err = Open(path); err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	if l, err := s.GetAccountLook("ana"); err != nil || l != "15893b75b" {
		t.Fatalf("look lost after reopening: %q, %v", l, err)
	}
}
