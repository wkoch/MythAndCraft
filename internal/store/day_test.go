package store

import (
	"database/sql"
	"errors"
	"path/filepath"
	"testing"
)

func TestClockAndPlayerDayFields(t *testing.T) {
	path := filepath.Join(t.TempDir(), "day.db")
	s, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	if _, ok, err := s.GetClock(); ok || err != nil {
		t.Fatalf("a new world has no clock: %v %v", ok, err)
	}
	want := Clock{Ticks: 123456789, Weather: 3, WeatherUntil: 123460000}
	p := PlayerRecord{Name: "ana", Inventory: "{}", Life: "{}", Energy: 42, Day: 9, SleptDay: 8}
	if err := s.SetClock(want); err != nil {
		t.Fatal(err)
	}
	if err := s.UpsertPlayers([]PlayerRecord{p}); err != nil {
		t.Fatal(err)
	}
	if err := s.UpsertCrops([]CropRecord{{TX: 1, TY: 2, Kind: 7, Grown: 77, Wet: true}}); err != nil {
		t.Fatal(err)
	}
	s.Close()
	if s, err = Open(path); err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	if c, ok, err := s.GetClock(); !ok || err != nil || c != want {
		t.Fatalf("clock: %+v %v %v", c, ok, err)
	}
	if got, err := s.GetPlayer("ana"); err != nil || got != p {
		t.Fatalf("player: %+v %v", got, err)
	}
	if c, err := s.LoadCrops(); err != nil || len(c) != 1 || c[0].Kind != 7 || c[0].Grown != 77 || !c[0].Wet {
		t.Fatalf("crops: %+v %v", c, err)
	}
}

// A save from before the eras is refused and stays as it was.
func TestOldSaveIsRefused(t *testing.T) {
	path := filepath.Join(t.TempDir(), "old.db")
	db, err := sql.Open("sqlite", path)
	if err != nil {
		t.Fatal(err)
	}
	for i, m := range migrations[:14] {
		if _, err := db.Exec(m); err != nil {
			t.Fatalf("v%d: %v", i+1, err)
		}
	}
	if _, err := db.Exec(`PRAGMA user_version = 14`); err != nil {
		t.Fatal(err)
	}
	if s, err := Open(path); !errors.Is(err, ErrOldSave) {
		t.Fatalf("got %v %v", s, err)
	}
	var v int
	if err := db.QueryRow(`PRAGMA user_version`).Scan(&v); err != nil || v != 14 {
		t.Fatalf("version %d %v", v, err)
	}
	db.Close()
}

func TestThings(t *testing.T) {
	s, err := Open(filepath.Join(t.TempDir(), "t.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	for _, batch := range []map[[2]string]string{
		{{"fire", "1,2"}: "a", {"home", "100"}: "b"},
		{{"fire", "1,2"}: "", {"home", "100"}: "c"},
	} {
		if err := s.SaveThings(batch); err != nil {
			t.Fatal(err)
		}
	}
	if got, err := s.LoadThings(); err != nil || len(got) != 1 || got[0] != (Thing{"home", "100", "c"}) {
		t.Fatalf("%v %v", got, err)
	}
}
