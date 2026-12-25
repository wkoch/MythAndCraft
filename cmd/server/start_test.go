package main

import (
	"net"
	"os"
	"path/filepath"
	"testing"
)

func TestGameOpensFromAnyFolder(t *testing.T) {
	dir := t.TempDir()
	if got := dirWithClient(dir); got != "." {
		t.Fatalf("no client beside the program: want the current folder, got %s", got)
	}
	if err := os.Mkdir(filepath.Join(dir, "web"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "web", "index.html"), nil, 0o644); err != nil {
		t.Fatal(err)
	}
	if got := dirWithClient(dir); got != dir {
		t.Fatalf("want the folder of the program, got %s", got)
	}
}

func TestBusyPortGivesTheNext(t *testing.T) {
	busy, err := net.Listen("tcp", ":0")
	if err != nil {
		t.Fatal(err)
	}
	defer busy.Close()
	port := busy.Addr().(*net.TCPAddr).Port
	ln, err := listenFrom(port)
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	if got := ln.Addr().(*net.TCPAddr).Port; got <= port {
		t.Fatalf("want a port after %d, got %d", port, got)
	}
	if ln, err := listen(busy.Addr().String()); err == nil {
		ln.Close()
		t.Fatal("a port that was asked for must not be changed")
	}
}
