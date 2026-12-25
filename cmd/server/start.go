package main

import (
	"errors"
	"net"
	"os"
	"path/filepath"
	"strconv"
)

const (
	defaultPort = 8080
	portTries   = 20 // ports to look at when the usual one is taken
)

// gameDir is the folder that holds the client and, unless told otherwise, the
// saved world. It is where the program is, so that it opens the same way from a
// file manager or from any folder of a terminal. With "go run" the program is in
// a temporary place, and the current folder is used.
func gameDir() string {
	exe, err := os.Executable()
	if err != nil {
		return "."
	}
	if real, err := filepath.EvalSymlinks(exe); err == nil {
		exe = real
	}
	return dirWithClient(filepath.Dir(exe))
}

func dirWithClient(dir string) string {
	if hasClient(filepath.Join(dir, "web")) {
		return dir
	}
	return "."
}

func hasClient(web string) bool {
	_, err := os.Stat(filepath.Join(web, "index.html"))
	return err == nil
}

// listen takes the address that was asked for or, without one, the first free
// port from the usual one on.
func listen(addr string) (net.Listener, error) {
	if addr != "" {
		return net.Listen("tcp", addr)
	}
	return listenFrom(defaultPort)
}

func listenFrom(port int) (net.Listener, error) {
	var errs []error
	for p := port; p < port+portTries; p++ {
		ln, err := net.Listen("tcp", ":"+strconv.Itoa(p))
		if err == nil {
			return ln, nil
		}
		errs = append(errs, err)
	}
	return nil, errors.Join(errs...)
}

// address is what a person types in the browser on this computer.
func address(ln net.Listener) string {
	a, ok := ln.Addr().(*net.TCPAddr)
	if !ok {
		return "http://" + ln.Addr().String()
	}
	host := "localhost"
	if !a.IP.IsUnspecified() && !a.IP.IsLoopback() {
		host = a.IP.String()
	}
	return "http://" + net.JoinHostPort(host, strconv.Itoa(a.Port))
}
