package transport

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/wkoch/MythAndCraft/internal/auth"
	"github.com/wkoch/MythAndCraft/internal/game"
	"github.com/wkoch/MythAndCraft/internal/store"
)

func newTestServer(t *testing.T) *Server {
	t.Helper()
	st, err := store.Open(filepath.Join(t.TempDir(), "auth_test.db"))
	if err != nil {
		t.Fatalf("store open: %v", err)
	}
	t.Cleanup(func() { st.Close() })
	world := game.NewWorld(game.Config{
		TickRate: 50 * time.Millisecond, Speed: 200, Seed: 1, MapCW: 96, MapCH: 48,
	})
	return NewServer(world, st, auth.NewSessions())
}

func postJSON(t *testing.T, h http.HandlerFunc, body string) (int, map[string]string) {
	t.Helper()
	req := httptest.NewRequest(http.MethodPost, "/", strings.NewReader(body))
	rec := httptest.NewRecorder()
	h(rec, req)
	var out map[string]string
	_ = json.NewDecoder(rec.Body).Decode(&out)
	return rec.Code, out
}

func TestAuthRegisterLoginFlow(t *testing.T) {
	s := newTestServer(t)

	// Register succeeds and returns a token bound to the name.
	code, resp := postJSON(t, s.HandleRegister, `{"name":"alice","password":"hunter2"}`)
	if code != http.StatusOK {
		t.Fatalf("register: expected 200, got %d (%v)", code, resp)
	}
	token := resp["token"]
	if token == "" || resp["name"] != "alice" {
		t.Fatalf("register: bad response %v", resp)
	}
	if name, ok := s.Sessions.Resolve(token); !ok || name != "alice" {
		t.Fatalf("token should resolve to alice, got (%q,%v)", name, ok)
	}

	// Duplicate registration is a conflict.
	if code, _ := postJSON(t, s.HandleRegister, `{"name":"alice","password":"another"}`); code != http.StatusConflict {
		t.Fatalf("duplicate register: expected 409, got %d", code)
	}

	// Weak password rejected.
	if code, _ := postJSON(t, s.HandleRegister, `{"name":"bob","password":"x"}`); code != http.StatusBadRequest {
		t.Fatalf("weak password: expected 400, got %d", code)
	}

	// Login with correct credentials returns a (new) token.
	code, resp = postJSON(t, s.HandleLogin, `{"name":"alice","password":"hunter2"}`)
	if code != http.StatusOK || resp["token"] == "" {
		t.Fatalf("login: expected 200+token, got %d (%v)", code, resp)
	}
	if resp["token"] == token {
		t.Fatalf("login should mint a fresh token")
	}

	// Wrong password and unknown user both yield generic 401.
	if code, _ := postJSON(t, s.HandleLogin, `{"name":"alice","password":"wrong"}`); code != http.StatusUnauthorized {
		t.Fatalf("wrong password: expected 401, got %d", code)
	}
	if code, _ := postJSON(t, s.HandleLogin, `{"name":"ghost","password":"hunter2"}`); code != http.StatusUnauthorized {
		t.Fatalf("unknown user: expected 401, got %d", code)
	}

	// GET is rejected.
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	rec := httptest.NewRecorder()
	s.HandleLogin(rec, req)
	if rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("GET login: expected 405, got %d", rec.Code)
	}
}
