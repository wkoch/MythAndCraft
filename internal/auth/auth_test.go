package auth

import "testing"

func TestHashAndCheckPassword(t *testing.T) {
	if _, err := HashPassword("short"); err != ErrWeakPassword {
		t.Fatalf("expected ErrWeakPassword for short pw, got %v", err)
	}
	hash, err := HashPassword("correct horse")
	if err != nil {
		t.Fatalf("hash: %v", err)
	}
	if hash == "correct horse" {
		t.Fatalf("hash must not equal plaintext")
	}
	if !CheckPassword(hash, "correct horse") {
		t.Fatalf("correct password should verify")
	}
	if CheckPassword(hash, "wrong password") {
		t.Fatalf("wrong password must not verify")
	}
}

func TestValidateName(t *testing.T) {
	ok := []string{"bob", "Alice", "  trimmed  ", "joão", "x_9"}
	for _, n := range ok {
		if _, err := ValidateName(n); err != nil {
			t.Errorf("expected %q valid, got %v", n, err)
		}
	}
	bad := []string{"", "a", "has/slash", "q?uery", "amp&er", "hash#tag", "x\x00y"}
	for _, n := range bad {
		if _, err := ValidateName(n); err == nil {
			t.Errorf("expected %q invalid", n)
		}
	}
	// Trimming collapses surrounding space.
	got, _ := ValidateName("  bob  ")
	if got != "bob" {
		t.Fatalf("expected trimmed 'bob', got %q", got)
	}
}

func TestSessions(t *testing.T) {
	s := NewSessions()
	if _, ok := s.Resolve("nope"); ok {
		t.Fatalf("unknown token should not resolve")
	}
	if _, ok := s.Resolve(""); ok {
		t.Fatalf("empty token should not resolve")
	}
	tok, err := s.Create("bob")
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	if len(tok) != 64 {
		t.Fatalf("expected 64-hex-char token, got %d chars", len(tok))
	}
	name, ok := s.Resolve(tok)
	if !ok || name != "bob" {
		t.Fatalf("resolve: got (%q,%v), want (bob,true)", name, ok)
	}
	// Two tokens must differ.
	tok2, _ := s.Create("bob")
	if tok2 == tok {
		t.Fatalf("tokens must be unique")
	}
	s.Revoke(tok)
	if _, ok := s.Resolve(tok); ok {
		t.Fatalf("revoked token should not resolve")
	}
}
