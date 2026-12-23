package tilemap

import "math"

// Deterministic scalar noise used by the generator to carve biomes.
// Value noise + fBm is cheap, has no external deps, and is plenty
// smooth for biome-scale regions (dozens of tiles wide).

// noiseNorm scales a full uint32 into [0, 1).
const noiseNorm = 1.0 / 4294967296.0

// cellHash returns a deterministic value in [0, 1) for integer lattice
// point (x, y) under the given seed. Same structure as Generator.hash
// but returned as a float.
func cellHash(seed int64, x, y int) float64 {
	h := uint32(seed)
	h ^= uint32(x) * 2654435761
	h ^= uint32(y) * 40503
	h ^= h >> 13
	h *= 0x5bd1e995
	h ^= h >> 15
	return float64(h) * noiseNorm
}

// valueNoise samples smoothly-interpolated noise at a real-valued point.
// Uses smoothstep at cell boundaries so the output has continuous first
// derivative — enough to avoid visible seams at biome edges.
func valueNoise(seed int64, x, y float64) float64 {
	ix := int(math.Floor(x))
	iy := int(math.Floor(y))
	fx := x - float64(ix)
	fy := y - float64(iy)
	a := cellHash(seed, ix, iy)
	b := cellHash(seed, ix+1, iy)
	c := cellHash(seed, ix, iy+1)
	d := cellHash(seed, ix+1, iy+1)
	sx := fx * fx * (3 - 2*fx)
	sy := fy * fy * (3 - 2*fy)
	ab := a + (b-a)*sx
	cd := c + (d-c)*sx
	return ab + (cd-ab)*sy
}

// fbm returns fractal Brownian motion: the sum of `octaves` value-noise
// samples at doubling frequency and halving amplitude, normalized into
// [0, 1]. Higher octave counts add finer-grained wobble to the biome
// boundaries without changing their large-scale layout.
func fbm(seed int64, x, y float64, octaves int) float64 {
	var sum, norm float64
	amp := 1.0
	freq := 1.0
	for i := 0; i < octaves; i++ {
		// Per-octave seed offset keeps octaves uncorrelated.
		sum += amp * valueNoise(seed+int64(i)*9311, x*freq, y*freq)
		norm += amp
		freq *= 2
		amp *= 0.5
	}
	return sum / norm
}
