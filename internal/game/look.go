package game

import (
	"hash/fnv"
	"math/rand"
)

// A player's look is a short code with one base-36 digit per field, in this
// order: body, skin, hair style, hair color, outfit, shirt color, second
// color, hat, accent color. The client owns the pictures (Art.LOOK in
// web/js/art.js); the server only checks that every digit names an option.
// Codes are saved: only append options, never reorder them.
var lookSizes = [...]int{2, 6, 9, 10, 4, 12, 8, 6, 12}

const lookDigits = "0123456789abcdefghijklmnopqrstuvwxyz"

// ValidLook reports whether code is a complete look with known options.
func ValidLook(code string) bool {
	if len(code) != len(lookSizes) {
		return false
	}
	for i, size := range lookSizes {
		c := code[i]
		var d int
		switch {
		case c >= '0' && c <= '9':
			d = int(c - '0')
		case c >= 'a' && c <= 'z':
			d = int(c-'a') + 10
		default:
			return false
		}
		if d >= size {
			return false
		}
	}
	return true
}

// DefaultLook picks a look for someone who hasn't chosen one. The same seed
// always gives the same look, so it doesn't change between logins.
func DefaultLook(seed string) string {
	h := fnv.New64a()
	h.Write([]byte(seed))
	r := rand.New(rand.NewSource(int64(h.Sum64())))
	d := make([]int, len(lookSizes))
	for i, size := range lookSizes {
		d[i] = r.Intn(size)
	}
	// Start from the usual styles; any combination can be chosen later.
	if d[0] == 1 {
		d[2] = 4 + r.Intn(5) // long, ponytail, braids, bun, bob
		d[4] = 1 + r.Intn(2) // overalls, dress
	} else {
		d[2] = r.Intn(4) // short, spiky, curly, buzz
		d[4] = r.Intn(2) // shirt, overalls
		d[7] = r.Intn(4) // none, straw hat, cap, beanie
	}
	code := make([]byte, len(d))
	for i, v := range d {
		code[i] = lookDigits[v]
	}
	return string(code)
}
