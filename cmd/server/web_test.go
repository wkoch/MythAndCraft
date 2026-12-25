package main

import (
	"os"
	"regexp"
	"strconv"
	"strings"
	"testing"

	"github.com/wkoch/MythAndCraft/internal/game"
)

// Each age adds its drawings to the same place, in this order. A name used twice
// by accident takes the older drawing away: it once stopped the whole game when
// an oil seep came into view.
func TestDrawingsKeepTheirNames(t *testing.T) {
	page, err := os.ReadFile("../../web/index.html")
	if err != nil {
		t.Fatal(err)
	}
	replaced := map[string]bool{"furnace": true, "home": true, "inside": true, "clanHome": true} // on purpose
	exports := regexp.MustCompile(`(?s)Object\.assign\(Art, \{(.*?)\n?\s*\}\);`)
	name := regexp.MustCompile(`^\s*([A-Za-z_]\w*)`)
	owner := map[string]string{}
	for _, m := range regexp.MustCompile(`src="/js/(\w+\.js)"`).FindAllSubmatch(page, -1) {
		file := string(m[1])
		src, err := os.ReadFile("../../web/js/" + file)
		if err != nil {
			t.Fatal(err)
		}
		for _, block := range exports.FindAllSubmatch(src, -1) {
			for _, part := range strings.Split(string(block[1]), ",") {
				n := name.FindStringSubmatch(part)
				if n == nil {
					continue
				}
				// Building on the older one ("const older = Art.x") is fine.
				builds := regexp.MustCompile(`= Art\.` + n[1] + `\b`).Match(src)
				if old := owner[n[1]]; old != "" && !builds && !replaced[n[1]] {
					t.Errorf("%s takes Art.%s away from %s", file, n[1], old)
				}
				owner[n[1]] = file
			}
		}
	}
	if len(owner) < 100 {
		t.Fatalf("found only %d drawings: did the files change shape?", len(owner))
	}
}

// Long lists can show one class of things at a time. A new item has to be put in
// one of them, or it would only turn up under "Outros".
func TestEveryItemHasAClass(t *testing.T) {
	src, err := os.ReadFile("../../web/js/ui.js")
	if err != nil {
		t.Fatal(err)
	}
	part := func(from, to string) string {
		_, rest, ok := strings.Cut(string(src), from)
		body, _, end := strings.Cut(rest, to)
		if !ok || !end {
			t.Fatalf("%q is not in ui.js any more", from)
		}
		return body
	}
	names := map[string]bool{}
	for _, m := range regexp.MustCompile(`(\d+): '`).FindAllStringSubmatch(part("const ITEM_NAME = {", "\n    };"), -1) {
		names[m[1]] = true
	}
	class := map[string]string{}
	for _, m := range regexp.MustCompile(`\['([^']+)', \w+, \[([^\]]*)\]\]`).FindAllStringSubmatch(part("const CLASSES = [", "\n    ];"), -1) {
		for _, id := range strings.Split(m[2], ", ") {
			if id == "COIN" {
				id = "142"
			}
			if class[id] != "" {
				t.Errorf("item %s is in %s and in %s", id, class[id], m[1])
			}
			if !names[id] {
				t.Errorf("%s has item %s, which has no name", m[1], id)
			}
			class[id] = m[1]
		}
	}
	if len(names) < 200 {
		t.Fatalf("found only %d items: did the file change shape?", len(names))
	}
	for id := range names {
		if class[id] == "" {
			t.Errorf("item %s has no class", id)
		}
	}
}

// The client draws each building of a village by its plan and lights it by its
// hours. They have to be the ones of the server.
func TestVillageBuildingsMatch(t *testing.T) {
	src, err := os.ReadFile("../../web/js/town.js")
	if err != nil {
		t.Fatal(err)
	}
	block := regexp.MustCompile(`(?s)const PLANS = \[null,(.*?)\n    \];`).FindSubmatch(src)
	hours := regexp.MustCompile(`const HOURS = \[null, (.*)\];`).FindSubmatch(src)
	if block == nil || hours == nil {
		t.Fatal("no plans or hours in town.js")
	}
	plans := regexp.MustCompile(`\[(.*?)\]`).FindAllSubmatch(block[1], -1)
	times := regexp.MustCompile(`\[([\d.]+), ([\d.]+)\]`).FindAllSubmatch(hours[1], -1)
	if len(plans) != 6 || len(times) != 6 {
		t.Fatalf("%d plans and %d hours", len(plans), len(times))
	}
	for i := range plans {
		kind := uint8(i + 1)
		var rows []string
		for _, row := range regexp.MustCompile(`'([^']*)'`).FindAllSubmatch(plans[i][1], -1) {
			rows = append(rows, string(row[1]))
		}
		plan := game.VenuePlan(kind)
		if strings.Join(rows, "\n") != strings.Join(plan[:], "\n") {
			t.Errorf("building %d: the client has\n%s\nand the server\n%s", kind, strings.Join(rows, "\n"), strings.Join(plan[:], "\n"))
		}
		opens, shuts := game.VenueHours(kind)
		from, _ := strconv.ParseFloat(string(times[i][1]), 64)
		to, _ := strconv.ParseFloat(string(times[i][2]), 64)
		if from != opens || to != shuts {
			t.Errorf("building %d opens %v-%v in the client, %v-%v in the server", kind, from, to, opens, shuts)
		}
	}
}

// The page and the server are the same version, and the changelog knows it.
func TestVersionIsTheSame(t *testing.T) {
	ui, err := os.ReadFile("../../web/js/ui.js")
	if err != nil {
		t.Fatal(err)
	}
	m := regexp.MustCompile(`const VERSION = '([^']+)'`).FindSubmatch(ui)
	if m == nil || string(m[1]) != game.Version {
		t.Fatalf("the page says %q and the server %q", m, game.Version)
	}
	log, err := os.ReadFile("../../docs/CHANGELOG.md")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(log), "(eras-v"+game.Version+")") {
		t.Fatalf("nothing in the changelog about eras-v%s", game.Version)
	}
}
