package store

import (
	"errors"
	"path/filepath"
	"testing"
)

func TestOneServerPerWorld(t *testing.T) {
	path := filepath.Join(t.TempDir(), "w.db")
	unlock, err := Lock(path)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := Lock(path); !errors.Is(err, ErrInUse) {
		t.Fatalf("second server: want ErrInUse, got %v", err)
	}
	st, err := Open(path)
	if err != nil {
		t.Fatalf("the lock must not get in the way of the world: %v", err)
	}
	st.Close()
	unlock()
	again, err := Lock(path)
	if err != nil {
		t.Fatalf("after closing: %v", err)
	}
	again()
}
