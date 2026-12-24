package store

import (
	"database/sql"
	"fmt"
	"path/filepath"
	"testing"
	"time"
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
	p := PlayerRecord{Name: "ana", Inventory: "{}", Money: 3, Energy: 42, Debt: 80, Day: 9, SleptDay: 8}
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

// A save from before v12 keeps its crops, with their progress rescaled.
func TestMigrateOldCrops(t *testing.T) {
	path := filepath.Join(t.TempDir(), "old.db")
	db, err := sql.Open("sqlite", path)
	if err != nil {
		t.Fatal(err)
	}
	for i, m := range migrations[:11] {
		if _, err := db.Exec(m); err != nil {
			t.Fatalf("v%d: %v", i+1, err)
		}
	}
	planted := time.Now().Unix() - 120 // one old stage
	if _, err := db.Exec(fmt.Sprintf(`PRAGMA user_version = 11; INSERT INTO crops(tx, ty, planted) VALUES(4, 5, %d)`, planted)); err != nil {
		t.Fatal(err)
	}
	db.Close()
	s, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	c, err := s.LoadCrops()
	if err != nil || len(c) != 1 || c[0].Grown < 299 || c[0].Grown > 310 {
		t.Fatalf("120 s of old growth should become about 300, got %+v %v", c, err)
	}
}
