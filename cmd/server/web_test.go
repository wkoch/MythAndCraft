package main

import (
	"os"
	"regexp"
	"strings"
	"testing"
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
