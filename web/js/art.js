// Myth&Craft art. Every picture in the game is drawn here as vector shapes:
// no image files, sharp at any zoom, and animated by parameters.
//
// Conventions: 1 unit = 1 world pixel (a tile is 32). Things that stand on the
// ground are drawn with the origin at their feet, y pointing down. Light comes
// from the upper left.
window.Art = (() => {
    'use strict';

    const T = 32;
    const TAU = Math.PI * 2;
    const INK = '#2b2730'; // sumi

    // --- Deterministic randomness (same picture every time for a given seed) ---
    function hash(x, y, s) {
        let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 11, 1274126177);
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        h = Math.imul(h ^ (h >>> 15), 2246822519);
        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }
    function rng(seed) { let i = 0; return () => hash(i++, seed, 97); }
    function noise(x, y, s) {
        const ix = Math.floor(x), iy = Math.floor(y);
        let fx = x - ix, fy = y - iy;
        fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
        return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    }

    // --- Drawing helpers ---
    function paint(c, fill, stroke, lw) {
        if (fill) { c.fillStyle = fill; c.fill(); }
        if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1.3; c.stroke(); }
    }
    function ell(c, x, y, rx, ry, fill, stroke, lw, rot) {
        c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU); paint(c, fill, stroke, lw);
    }
    function box(c, x, y, w, h, r, fill, stroke, lw) {
        c.beginPath(); c.roundRect(x, y, w, h, r); paint(c, fill, stroke, lw);
    }
    function poly(c, pts, fill, stroke, lw) {
        c.beginPath();
        for (let i = 0; i < pts.length; i += 2) i ? c.lineTo(pts[i], pts[i + 1]) : c.moveTo(pts[0], pts[1]);
        c.closePath(); paint(c, fill, stroke, lw);
    }
    // smooth: closed curve through the midpoints of pts.
    function smooth(c, pts, fill, stroke, lw) {
        const n = pts.length;
        c.beginPath();
        c.moveTo((pts[n - 2] + pts[0]) / 2, (pts[n - 1] + pts[1]) / 2);
        for (let i = 0; i < n; i += 2) {
            const j = (i + 2) % n;
            c.quadraticCurveTo(pts[i], pts[i + 1], (pts[i] + pts[j]) / 2, (pts[i + 1] + pts[j + 1]) / 2);
        }
        c.closePath(); paint(c, fill, stroke, lw);
    }
    function line(c, pts, color, lw) {
        c.beginPath(); c.moveTo(pts[0], pts[1]);
        if (pts.length === 6) c.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
        else for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
        c.strokeStyle = color; c.lineWidth = lw; c.stroke();
    }
    // limb: an outlined capsule.
    function limb(c, x1, y1, x2, y2, w, color) {
        line(c, [x1, y1, x2, y2], INK, w + 2.4);
        line(c, [x1, y1, x2, y2], color, w);
    }
    function vgrad(c, y0, y1, a, b) {
        const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g;
    }
    // shade darkens a #rrggbb color; k is 0 (black) to 1 (unchanged).
    function shade(hex, k) {
        const n = parseInt(hex.slice(1), 16);
        return 'rgb(' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k)).join(',') + ')';
    }
    function shadow(c, rx, ry, x, y) { ell(c, x || 0, y || 0, rx, ry, 'rgba(24,22,36,0.28)'); }

    // =====================================================================
    // Ground
    // =====================================================================
    // Kinds, bottom layer first. Each kind spills a little over the ones
    // before it, which turns tile borders into soft, irregular edges.
    const WATER = 0, SAND = 1, DIRT = 2, STONE = 3, SWAMP = 4, GRASS = 5, SNOW = 6, PATH = 7, FLOOR = 8;
    // The mine: cave floor and solid rock, two kinds for each tier of floors.
    const CAVE = 9;
    const isRoof = (kind) => kind >= CAVE && (kind - CAVE) % 2 === 1;
    const GROUND = [
        { base: '#3b6672' },
        { base: '#d3c4a2', rim: '#a8946f', hi: '#e0d4b6', lo: '#bfae89' },
        { base: '#8d7359', rim: '#5f4c3e', hi: '#a0866a', lo: '#7a6250' },
        { base: '#95938c', rim: '#66645f', hi: '#a9a79f', lo: '#817f79' },
        { base: '#535f47', rim: '#38432f', hi: '#647153', lo: '#465139' },
        null, // grass: see GRASSES
        { base: '#eff4fa', rim: '#b9cbe0', hi: '#ffffff', lo: '#dce7f3' },
        { base: '#7d7a72', rim: '#54524e', hi: '#8e8b82', lo: '#6b6963' },
        { base: '#c08a58' },
        { base: '#8d6c55', rim: '#6f523f', hi: '#a07d63', lo: '#7a5b47' },
        { base: '#46332f', rim: '#2c1f22', hi: '#543e38', lo: '#3a2a28', face: ['#8a644c', '#5d4238', '#a57c5f'] },
        { base: '#75879a', rim: '#586a80', hi: '#8a9cae', lo: '#63758a' },
        { base: '#333f55', rim: '#20293b', hi: '#3f4d66', lo: '#293448', face: ['#6e86a3', '#465a78', '#a3bdd2'] },
        { base: '#8a5a55', rim: '#6c423f', hi: '#9f6b62', lo: '#754a47' },
        { base: '#42262f', rim: '#28151d', hi: '#52303a', lo: '#351d26', face: ['#94504a', '#5f3036', '#c27a5a'] },
    ];

    // Seasons change the grass and the leaves: 0 spring, 1 summer, 2 autumn, 3 winter.
    let season = 0;
    const GRASSES = [
        { base: '#819a60', rim: '#566b43', hi: '#95ad70', lo: '#6d8852', tufts: ['#5f7a48', '#aabf82'], flowers: 0.1 },
        { base: '#6f8c50', rim: '#486037', hi: '#839f60', lo: '#5d7944', tufts: ['#4f6c3c', '#9bb474'], flowers: 0.06 },
        { base: '#a08c56', rim: '#6d5b38', hi: '#b5a068', lo: '#8b7749', tufts: ['#74623a', '#c4ae74'], flowers: 0.012 },
        { base: '#b3bbb2', rim: '#7f8a84', hi: '#cbd2ca', lo: '#9ca69e', tufts: ['#7f8c80', '#dde2dc'], flowers: 0 },
    ];
    GROUND[GRASS] = GRASSES[0];
    // setSeason returns true if anything has to be repainted.
    function setSeason(n) {
        if (n === season) return false;
        season = n;
        GROUND[GRASS] = GRASSES[n];
        cache.clear();
        return true;
    }

    // cellBlob adds one tile, inflated by e plus a wobble, to the current path.
    function cellBlob(c, tx, ty, e) {
        const x = tx * T, y = ty * T, r = 11, L = T + 2 * e;
        const pts = [];
        const put = (px, py, nx, ny) => {
            const w = noise(px / 13, py / 13, 5) * 4.2;
            pts.push(px + nx * w, py + ny * w);
        };
        const side = (ax, ay, dx, dy, nx, ny) => {
            for (const k of [r, L * 0.5, L - r]) put(ax + dx * k, ay + dy * k, nx, ny);
        };
        const x0 = x - e, y0 = y - e, x1 = x + T + e, y1 = y + T + e, q = r * 0.3;
        side(x0, y0, 1, 0, 0, -1); put(x1 - q, y0 + q, 0.7, -0.7);
        side(x1, y0, 0, 1, 1, 0); put(x1 - q, y1 - q, 0.7, 0.7);
        side(x1, y1, -1, 0, 0, 1); put(x0 + q, y1 - q, -0.7, 0.7);
        side(x0, y1, 0, -1, -1, 0); put(x0 + q, y0 + q, -0.7, -0.7);
        c.moveTo(pts[0], pts[1]);
        for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
        c.closePath();
    }

    function blob(c, cells, notches, e, color) {
        c.fillStyle = color;
        c.beginPath();
        for (const [x, y] of cells) cellBlob(c, x, y, e);
        c.fill();
        // Fillets round off inner corners, so a lone hole reads as a patch.
        for (const [cx, cy, sx, sy] of notches) {
            const k = 15 + e, i = e * 0.8;
            c.beginPath();
            c.moveTo(cx - sx, cy - sy);
            c.lineTo(cx + sx * k, cy - sy);
            c.lineTo(cx + sx * k, cy + sy * i);
            c.quadraticCurveTo(cx + sx * (i + 2), cy + sy * (i + 2), cx + sx * i, cy + sy * k);
            c.lineTo(cx - sx, cy + sy * k);
            c.closePath(); c.fill();
        }
    }

    function tuft(c, x, y, s, color, n) {
        c.strokeStyle = color; c.lineWidth = 1.1 * s;
        for (let i = 0; i < n; i++) {
            const k = i - (n - 1) / 2;
            c.beginPath(); c.moveTo(x + k * 1.5 * s, y);
            c.quadraticCurveTo(x + k * 1.8 * s, y - 3 * s, x + k * 3.1 * s, y - (5.4 - Math.abs(k)) * s);
            c.stroke();
        }
    }

    const FLOWERS = [['#fff7ea', '#f1bf45'], ['#f3a6b4', '#fbe3a0'], ['#9db4ee', '#f8f0c4'], ['#f6d25e', '#c98a2c']];

    // decorate scatters the small marks that give each ground its texture.
    function decorate(c, kind, tx, ty) {
        const r = rng((tx * 7919) ^ (ty * 104729)), g = GROUND[kind];
        const x = tx * T, y = ty * T;
        const px = () => x + 4 + r() * 24, py = () => y + 5 + r() * 23;
        if (kind === GRASS) {
            const n = 1 + (r() * 3 | 0);
            for (let i = 0; i < n; i++) tuft(c, px(), py(), 0.7 + r() * 0.4, g.tufts[r() < 0.65 ? 0 : 1], 3);
            if (season === 2 && r() < 0.5) for (let i = 0; i < 3; i++) ell(c, px(), py(), 2, 1.1, ['#c8642f', '#dd9338', '#a5502e'][i], null, 0, r() * TAU);
            if (season === 3 && r() < 0.6) {
                const a = px(), b = py(), w = 5 + r() * 8;
                smooth(c, [a - w, b, a - w * 0.3, b - w * 0.5, a + w * 0.8, b - w * 0.3, a + w, b + w * 0.2, a, b + w * 0.4], '#eef4f7');
            }
            if (r() < g.flowers) {
                const [petal, eye] = FLOWERS[Math.min(3, noise(tx / 9, ty / 9, 3) * 4 | 0)];
                const k = 2 + (r() * 3 | 0);
                for (let i = 0; i < k; i++) {
                    const fx = px(), fy = py();
                    line(c, [fx, fy + 4, fx, fy], '#5f8f42', 1);
                    for (let a = 0; a < 5; a++) ell(c, fx + Math.cos(a * TAU / 5) * 1.7, fy + Math.sin(a * TAU / 5) * 1.6, 1.35, 1.2, petal);
                    ell(c, fx, fy, 1.05, 1, eye);
                }
            }
        } else if (kind === DIRT) {
            for (let i = 0; i < 3; i++) ell(c, px(), py(), 1 + r() * 1.6, 0.8 + r(), r() < 0.5 ? '#94694a' : '#cba57a');
            if (r() < 0.4) line(c, [px(), py(), px(), py(), px(), py()].map((v, i) => i % 2 ? y + 6 + (v - y) * 0.7 : v), 'rgba(120,82,52,0.28)', 1.4);
        } else if (kind === SAND) {
            for (let i = 0; i < 2; i++) { const a = px(), b = py(); line(c, [a - 6, b, a, b - 3, a + 6, b], g.lo, 1.2); }
            if (r() < 0.07) { const a = px(), b = py(); ell(c, a, b, 2.4, 2, '#f7e9e0', '#c99a86', 0.8); line(c, [a, b + 1.6, a, b - 1.4], '#d9ab97', 0.7); }
        } else if (kind === STONE) {
            for (let i = 0; i < 2; i++) {
                const a = px(), b = py(), w = 5 + r() * 6, h = 3.5 + r() * 3.5;
                smooth(c, [a - w, b - h * 0.4, a - w * 0.2, b - h, a + w, b - h * 0.5, a + w * 0.9, b + h * 0.7, a, b + h, a - w * 0.9, b + h * 0.6], r() < 0.55 ? g.hi : '#a39f98');
            }
            if (r() < 0.45) { const a = px(), b = py(); line(c, [a, b, a + 4, b + 3, a + 3, b + 6, a + 8, b + 9], '#8f8a86', 1); }
            if (r() < 0.12) tuft(c, px(), py(), 0.7, '#87a05c', 3);
        } else if (kind === SWAMP) {
            if (r() < 0.35) { const a = px(), b = py(), w = 6 + r() * 5; ell(c, a, b, w + 1.2, w * 0.5 + 1, '#4d5b3b'); ell(c, a, b, w, w * 0.45, '#4e6e69'); ell(c, a - w * 0.3, b - 1, w * 0.35, 1, 'rgba(190,220,205,0.4)'); }
            tuft(c, px(), py(), 0.9, '#48573a', 3);
            if (r() < 0.16) { const a = px(), b = py(); line(c, [a, b, a, b - 9], '#7b8a4e', 1.1); line(c, [a, b - 9, a, b - 12], '#7a5236', 2.4); }
            if (r() < 0.05) { const a = px(), b = py(); box(c, a - 1, b - 3, 2, 3.4, 0.8, '#efe3cc'); ell(c, a, b - 3.4, 3, 2, '#b65a4e', '#6d3431', 0.8); }
        } else if (kind === SNOW) {
            const a = px(), b = py();
            line(c, [a - 7, b, a, b - 3.4, a + 7, b], '#cfddec', 1.5);
            if (r() < 0.5) ell(c, px(), py(), 0.9, 0.9, '#c2d6ec');
            if (r() < 0.05) tuft(c, px(), py(), 0.8, '#9fb39a', 3);
        } else if (kind === PATH) {
            // Worn paving stones, two irregular rows per tile.
            for (let row = 0; row < 2; row++) for (let i = 0; i < 2; i++) {
                if (r() < 0.16) continue;
                const w = 11 + r() * 3, h = 10 + r() * 3, a = x + 1.6 + i * 16 + r() * 1.6, b = y + 1.6 + row * 16 + r() * 1.6;
                box(c, a, b + 1, w, h, 4, '#5d5b56'); box(c, a, b, w, h, 4, ['#a19e95', '#97948b', '#8d8b84', '#aaa79c'][r() * 4 | 0]);
                if (r() < 0.3) line(c, [a + 3, b + 3, a + w - 4, b + 2.6], 'rgba(255,255,245,0.28)', 1.2);
            }
            if (r() < 0.3) { const a = px(), b = py(); ell(c, a, b, 3 + r() * 3, 1.8 + r() * 1.4, 'rgba(98,122,72,0.5)'); }
            if (r() < 0.07) tuft(c, px(), py(), 0.6, GROUND[GRASS].tufts[0], 3);
        } else if (isRoof(kind)) {
            if (r() < 0.5) { const a = px(), b = py(), w = 5 + r() * 7; smooth(c, [a - w, b, a - w * 0.3, b - w * 0.5, a + w * 0.8, b - w * 0.35, a + w, b + w * 0.3, a, b + w * 0.45], r() < 0.5 ? g.hi : g.lo); }
        } else if (kind >= CAVE) {
            for (let i = 0; i < 2; i++) { const a = px(), b = py(), w = 3 + r() * 5; smooth(c, [a - w, b, a - w * 0.2, b - w * 0.55, a + w, b - w * 0.3, a + w * 0.8, b + w * 0.4, a - w * 0.5, b + w * 0.45], r() < 0.5 ? g.hi : g.lo); }
            if (r() < 0.3) { const a = px(), b = py(); line(c, [a, b, a + 5, b + 2, a + 4, b + 6, a + 9, b + 8], g.rim, 1); }
            if (r() < 0.16) { const a = px(), b = py(); ell(c, a, b + 0.8, 2.6, 1.6, g.rim); ell(c, a, b, 2.4, 1.5, g.hi); }
        } else if (kind === WATER) {
            for (let i = 0; i < 2; i++) if (r() < 0.55) { const a = px(), b = py(), w = 4 + r() * 5; line(c, [a - w, b, a, b - 2.6, a + w, b], 'rgba(168,204,204,0.36)', 1.4); }
        }
    }

    // planks covers one tile with floorboards; walls hide its edges.
    function planks(c, tx, ty) {
        for (let i = 0; i < 4; i++) {
            const y = ty * T + i * 8, seam = tx * T + ((ty * 4 + i) * 13) % 32;
            c.fillStyle = ['#86664f', '#7d5d47', '#8e6e56', '#775742'][hash(tx >> 1, ty * 4 + i, 6) * 4 | 0];
            c.fillRect(tx * T, y, T, 8);
            c.fillStyle = 'rgba(36,20,18,0.5)'; c.fillRect(tx * T, y + 7, T, 1); c.fillRect(seam, y, 1, 7);
        }
    }

    // cliff draws the rock face on the lower part of a solid tile that has
    // open floor below it.
    function cliff(c, g, tx, ty, left, right) {
        const x = tx * T, y = ty * T, [a, b, hi] = g.face;
        const top = (px) => y + 9 + noise(px / 9, ty, 12) * 5, low = (px) => y + T + 3 + noise(px / 7, ty, 14) * 3;
        const x0 = x - (left ? 4 : 0), x1 = x + T + (right ? 4 : 0);
        c.beginPath(); c.moveTo(x0, top(x0));
        for (let px = x0 + 4; px <= x1; px += 4) c.lineTo(px, top(px));
        for (let px = x1; px >= x0; px -= 4) c.lineTo(px, low(px));
        c.closePath(); paint(c, vgrad(c, y + 8, y + T + 5, a, b));
        c.save(); c.clip();
        for (let i = 0; i < 4; i++) {
            const px = x + hash(tx * 4 + i, ty, 15) * T, w = 5 + hash(tx * 4 + i, ty, 16) * 6, py = y + 14 + hash(tx * 4 + i, ty, 17) * 16;
            smooth(c, [px - w, py + 3, px - w * 0.4, py - 4, px + w * 0.7, py - 3.4, px + w, py + 3, px, py + 6], i % 2 ? hi : b, null); c.globalAlpha = 0.5;
        }
        c.globalAlpha = 1; c.restore();
        c.beginPath(); c.moveTo(x0, low(x0)); for (let px = x0 + 4; px <= x1; px += 4) c.lineTo(px, low(px)); c.strokeStyle = 'rgba(24,14,22,0.55)'; c.lineWidth = 2.4; c.stroke();
        c.beginPath(); c.moveTo(x0, top(x0)); for (let px = x0 + 4; px <= x1; px += 4) c.lineTo(px, top(px)); c.strokeStyle = hi; c.lineWidth = 1.6; c.stroke();
    }

    // ground paints an n×n block of tiles whose first tile is (bx, by).
    // kindAt(tx, ty) gives the ground kind; soilAt(tx, ty) marks tilled land.
    function ground(c, bx, by, n, kindAt, soilAt) {
        c.lineCap = c.lineJoin = 'round';
        const kinds = new Map(), key = (x, y) => (x - bx + 4) * 64 + (y - by + 4);
        for (let y = by - 2; y <= by + n + 1; y++) for (let x = bx - 2; x <= bx + n + 1; x++) kinds.set(key(x, y), kindAt(x, y));
        const at = (x, y) => kinds.get(key(x, y));

        // cells/notches of the region where test(kind) holds.
        const region = (test) => {
            const cells = [], notches = [];
            for (let y = by - 1; y <= by + n; y++) for (let x = bx - 1; x <= bx + n; x++) {
                if (test(x, y)) { cells.push([x, y]); continue; }
                for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
                    // The hole's corner is filled when both sides next to it are.
                    if (test(x + sx, y) && test(x, y + sy)) notches.push([x * T + (sx > 0 ? T : 0), y * T + (sy > 0 ? T : 0), -sx, -sy]);
                }
            }
            return { cells, notches };
        };

        c.fillStyle = GROUND[WATER].base;
        c.fillRect(bx * T, by * T, n * T, n * T);
        const land = region((x, y) => at(x, y) !== WATER);
        if (land.cells.length < (n + 2) * (n + 2)) {
            for (let y = by - 1; y <= by + n; y++) for (let x = bx - 1; x <= bx + n; x++) {
                if (at(x, y) !== WATER) continue;
                const v = noise(x / 5, y / 5, 21);
                const g = c.createRadialGradient(x * T + 16, y * T + 16, 0, x * T + 16, y * T + 16, 34);
                g.addColorStop(0, v > 0.5 ? 'rgba(32,70,96,0.4)' : 'rgba(96,148,150,0.26)'); g.addColorStop(1, 'rgba(60,110,130,0)');
                c.fillStyle = g; c.fillRect(x * T - 18, y * T - 18, 68, 68);
                decorate(c, WATER, x, y);
            }
            blob(c, land.cells, land.notches, 12, '#5b8a90');
            blob(c, land.cells, land.notches, 8, '#86aeac');
            blob(c, land.cells, land.notches, 6, '#d5dfd2');
        }
        for (let k = SAND; k < GROUND.length; k++) {
            const g = GROUND[k];
            const { cells, notches } = region((x, y) => at(x, y) === k);
            if (!cells.length) continue;
            if (k === FLOOR) { for (const [x, y] of cells) planks(c, x, y); continue; }
            blob(c, cells, notches, 5.2, g.rim);
            blob(c, cells, notches, 3.6, g.base);
            // Broad light and dark washes, clipped to this ground.
            c.save();
            c.beginPath();
            for (const [x, y] of cells) c.rect(x * T - 2, y * T - 2, T + 4, T + 4);
            c.clip();
            for (const [x, y] of cells) {
                const v = noise(x / 3.7, y / 3.7, 31 + k) - 0.5;
                if (Math.abs(v) < 0.08) continue;
                const cx = x * T + 16 + (hash(x, y, 1) - 0.5) * 16, cy = y * T + 16 + (hash(x, y, 2) - 0.5) * 16;
                const w = c.createRadialGradient(cx, cy, 2, cx, cy, 30);
                w.addColorStop(0, v > 0 ? g.hi : g.lo); w.addColorStop(1, (v > 0 ? g.hi : g.lo) + '00');
                c.globalAlpha = Math.min(0.75, Math.abs(v) * 2.2);
                c.fillStyle = w; c.fillRect(cx - 30, cy - 30, 60, 60);
            }
            c.restore();
            for (const [x, y] of cells) if (!soilAt(x, y)) decorate(c, k, x, y);
            if (isRoof(k)) for (const [x, y] of cells) if (at(x, y + 1) !== undefined && !isRoof(at(x, y + 1))) cliff(c, g, x, y, !isRoof(at(x - 1, y)), !isRoof(at(x + 1, y)));
        }
        const soil = region(soilAt);
        if (soil.cells.length) {
            blob(c, soil.cells, soil.notches, 1.5, '#5c3d2a');
            blob(c, soil.cells, soil.notches, -0.6, '#805638');
            for (const [x, y] of soil.cells) {
                for (let i = 0; i < 4; i++) {
                    const yy = y * T + 5 + i * 7.6, w = noise(x, y * 4 + i, 8) * 2;
                    line(c, [x * T + 1, yy + 2.4, x * T + 16, yy + 1.4 + w, x * T + 31, yy + 2.4], '#66432c', 2.6);
                    line(c, [x * T + 1, yy, x * T + 16, yy - 1 + w, x * T + 31, yy], '#9a6c48', 1.5);
                }
                if (soilAt(x, y) === 2) { box(c, x * T + 0.5, y * T + 0.5, T - 1, T - 1, 7, 'rgba(38,22,34,0.6)'); ell(c, x * T + 9, y * T + 8, 4, 1.2, 'rgba(170,200,230,0.4)'); ell(c, x * T + 22, y * T + 24, 5, 1.3, 'rgba(170,200,230,0.35)'); }
            }
        }
    }

    // =====================================================================
    // Nature
    // =====================================================================
    const LEAVES = {
        oak: ['#2c4a35', '#3d6641', '#5b854d', '#86a866'],
        lime: ['#41552f', '#587339', '#7c954c', '#a5b86e'],
        swamp: ['#26373a', '#384e4c', '#506a5f', '#768f7c'],
        blossom: ['#8a5568', '#cf8ba0', '#eab6c2', '#fbe4e6'],
        blush: ['#8f6170', '#dba3b0', '#f3cdd3', '#fff3f0'],
        orange: ['#6d3522', '#99491f', '#c9702e', '#e8a14e'],
        red: ['#5c1f22', '#8c2b28', '#bb3d2e', '#e0704a'],
    };

    function foliage(c, blobs, pal, seed) {
        const r = rng(seed);
        for (const [x, y, s] of blobs) ell(c, x, y, s + 1.5, s + 1.2, pal[0]);
        // Leaf clumps along the rim break up the round outline.
        for (const [x, y, s] of blobs) for (let i = 0; i < 13; i++) {
            const a = r() * TAU;
            ell(c, x + Math.cos(a) * s, y + Math.sin(a) * s * 0.95, 3 + r() * 1.5, 2.4 + r(), pal[0], null, 0, a);
        }
        for (const [x, y, s] of blobs) ell(c, x, y, s, s * 0.96, pal[1]);
        for (const [x, y, s] of blobs) ell(c, x - s * 0.13, y - s * 0.2, s * 0.82, s * 0.76, pal[2]);
        for (const [x, y, s] of blobs) for (let i = 0; i < 16; i++) {
            const a = r() * TAU, d = Math.sqrt(r()) * s * 0.95;
            const lx = Math.cos(a) * d, ly = Math.sin(a) * d;
            const lit = (-lx * 0.5 - ly) / s + (r() - 0.5) * 0.5;
            ell(c, x + lx, y + ly, 2.5 + r() * 1.3, 1.6 + r() * 0.7, lit > 0.42 ? pal[3] : lit > -0.15 ? pal[2] : pal[1], null, 0, r() * TAU);
        }
    }

    function trunk(c, w, h, a, b) {
        c.beginPath();
        c.moveTo(-w * 1.9, 1); c.quadraticCurveTo(-w * 0.9, -3, -w * 0.8, -h);
        c.lineTo(w * 0.8, -h); c.quadraticCurveTo(w * 0.9, -3, w * 2, 0);
        c.quadraticCurveTo(w * 0.7, 0, w * 0.3, 3); c.quadraticCurveTo(-w * 0.6, 0.5, -w * 1.9, 1);
        c.closePath(); paint(c, a, INK, 1.4);
        line(c, [w * 0.25, -h, w * 0.35, -h * 0.5, w * 0.7, -1], b, w * 0.55);
        line(c, [-w * 0.3, -h * 0.8, -w * 0.35, -h * 0.3], b, 1);
    }

    function broadleaf(c, v, pal) {
        const r = rng(v * 31 + 5);
        shadow(c, 21, 7.5, 3, 0);
        trunk(c, 4.6, 26, '#5d4742', '#40302f');
        const j = () => (r() - 0.5) * 5;
        foliage(c, [[-15 + j(), -31 + j(), 12], [15 + j(), -32 + j(), 12.5], [0, -30, 12], [-10 + j(), -45 + j(), 13], [11 + j(), -46 + j(), 13], [j(), -57 + j(), 12.5]], pal, v * 17 + 3);
    }



    // Sakura and maple by season.
    const SEASON_LEAVES = [
        [LEAVES.blossom, LEAVES.blush],
        [LEAVES.oak, LEAVES.lime],
        [LEAVES.orange, LEAVES.red],
        [LEAVES.oak, LEAVES.oak], // bare: see tree
    ];

    function pine(c, v, snowy) { // sugi, the tall cedar of the mountains
        const r = rng(v * 13 + 9);
        shadow(c, 14, 5, 2, 0);
        trunk(c, 3.2, 22, '#6a4a3e', '#4c342f');
        const tone = snowy ? ['#2b4446', '#3c5b57', '#56786c'] : ['#21392f', '#2f5040', '#477050'];
        for (let i = 0; i < 6; i++) {
            const w = 16 - i * 2.2, y = -13 - i * 9.4, h = 16;
            const pts = [0, y - h, w * 0.5, y - h * 0.45];
            for (let k = 0; k <= 6; k++) pts.push(w - k * w / 3, y + (k % 2 ? 3 : -1.4) - Math.abs(k - 3) * 0.8 + r() * 1.6);
            pts.push(-w * 0.5, y - h * 0.45);
            smooth(c, pts, tone[1], tone[0], 1.8);
            smooth(c, [0, y - h + 2, w * 0.06, y - h * 0.5, -w * 0.16, y - 3, -w * 0.74, y - 3, -w * 0.38, y - h * 0.45], tone[2]);
            if (snowy) smooth(c, [0, y - h - 0.5, w * 0.36, y - h * 0.48, 0, y - h * 0.36, -w * 0.5, y - h * 0.26, -w * 0.4, y - h * 0.5], '#f2f5f5');
        }
    }

    // matsu, the garden pine: a bent trunk that carries flat clouds of needles.
    function matsu(c, v) {
        const f = v % 2 ? -1 : 1, r = rng(v * 19 + 4), snowy = season === 3;
        const tone = snowy ? ['#2b4446', '#3f5f58', '#5d7e6e', '#f0f4f3'] : ['#1f3a30', '#2f5742', '#4b7a51', '#7a9f62'];
        shadow(c, 21, 7, 3, 0);
        c.save(); c.scale(f, 1);
        const bark = (pts, w) => { line(c, pts, INK, w + 2.6); line(c, pts, '#6d4f42', w); };
        bark([0, 0, -9, -18, 3, -34], 6.4); bark([3, -33, 10, -44, 2, -58], 4.4); bark([0, -26, 10, -28, 19, -34], 3.4); bark([-3, -20, -12, -28, -19, -30], 3);
        smooth(c, [-9, 1, -5, -5, 4, -5, 9, 1, 2, 2.6], '#6d4f42', INK, 1.3);
        for (const [x, y] of [[-3, -10], [-2, -20], [4, -40]]) line(c, [x - 1.6, y, x + 1.4, y - 2.6], '#8c6a58', 1.3);
        const pad = (x, y, w) => {
            const h = w * 0.5;
            smooth(c, [x - w, y, x - w * 0.8, y - h * 0.8, x - w * 0.2, y - h * 1.25, x + w * 0.5, y - h * 1.05, x + w, y - h * 0.2, x + w * 0.7, y + h * 0.35, x, y + h * 0.2, x - w * 0.7, y + h * 0.4], tone[1], tone[0], 1.9);
            smooth(c, [x - w * 0.8, y - h * 0.15, x - w * 0.5, y - h * 0.9, x + w * 0.35, y - h * 0.95, x + w * 0.5, y - h * 0.35, x - w * 0.1, y - h * 0.3], tone[2]);
            for (let i = 0; i < 7; i++) { const a = x - w * 0.8 + r() * w * 1.6, b = y - h * (0.1 + r() * 0.8); line(c, [a - 2, b, a, b - 3], tone[3], 0.9); line(c, [a + 2, b, a, b - 3], tone[3], 0.9); }
            if (snowy) smooth(c, [x - w * 0.8, y - h * 0.7, x - w * 0.2, y - h * 1.35, x + w * 0.5, y - h * 1.15, x + w * 0.85, y - h * 0.55, x, y - h * 0.7], '#f2f5f5');
        };
        pad(-17, -31, 14); pad(20, -37, 13); pad(-4, -46, 15); pad(5, -61, 15);
        c.restore();
    }

    function bamboo(c, v) {
        const r = rng(v * 29 + 6), old = season === 3;
        shadow(c, 18, 6, 2, 0);
        const cane = old ? ['#8c9a62', '#66733f', '#b9c48a'] : ['#6f9a4e', '#46683a', '#a9c874'], leafs = old ? ['#7d8a58', '#a3ae78'] : ['#4c7a42', '#7fa858'];
        const canes = [[-12, 58, -4], [10, 62, 5], [-4, 70, -2], [3, 66, 3], [-8, 48, -6], [13, 46, 6]];
        for (const [x, h, lean] of canes) {
            const bx = x + (r() - 0.5) * 3;
            line(c, [bx, 0, bx + lean * 0.3, -h * 0.5, bx + lean, -h], INK, 5); line(c, [bx, 0, bx + lean * 0.3, -h * 0.5, bx + lean, -h], cane[0], 3);
            line(c, [bx - 0.8, -2, bx + lean * 0.3 - 0.8, -h * 0.5, bx + lean - 0.8, -h + 2], cane[2], 0.8);
            for (let y = 9; y < h - 4; y += 10) { const t = y / h, X = bx + lean * (0.6 * t * (1 - t) + t * t); line(c, [X - 2, -y, X + 2, -y], cane[1], 1.3); }
        }
        for (const [x, h, lean] of canes) for (let i = 0; i < 9; i++) {
            const y = -h * (0.42 + r() * 0.6), a = (r() < 0.5 ? -1 : 1) * (1.1 + r() * 0.8), X = x + lean * (-y / h);
            leaf(c, X, y, 9 + r() * 5, 1.9, a, leafs[r() * 2 | 0]);
        }
        if (old) for (const [x, h, lean] of canes) ell(c, x + lean, -h, 4.4, 1.8, '#f2f5f5');
    }

    function swampTree(c, v) {
        const r = rng(v * 41 + 2);
        shadow(c, 19, 7, 2, 0);
        trunk(c, 4.4, 34, '#574a48', '#3d3336');
        limb(c, -2, -28, -14, -41, 2.6, '#574a48'); limb(c, 2, -26, 15, -38, 2.4, '#574a48'); limb(c, -1, -33, 5, -52, 2.6, '#574a48');
        if (v % 3) foliage(c, [[-14, -42, 9], [14, -40, 9], [3, -50, 11]], LEAVES.swamp, v * 7 + 1);
        else { limb(c, -13, -40, -18, -50, 1.6, '#574a48'); limb(c, 14, -37, 20, -48, 1.6, '#574a48'); limb(c, 5, -50, -1, -61, 1.6, '#574a48'); }
        // Strips of paper that somebody tied to the branches.
        for (const [x, y] of [[-15, -38], [12, -36], [4, -44]]) { const a = x + r() * 3; line(c, [a, y, a, y + 4], '#8c7a66', 0.8); poly(c, [a - 1.8, y + 4, a + 1.8, y + 4, a + 2.6, y + 8, a + 0.6, y + 8, a + 2, y + 13, a - 2, y + 9, a - 0.4, y + 9], '#ece6d6', INK, 0.7); }
        for (let i = 0; i < 8; i++) { const x = -20 + i * 5.6 + r() * 2, l = 7 + r() * 11; line(c, [x, -37, x + 1.5, -37 + l * 0.6, x, -37 + l], i % 2 ? '#66806f' : '#43594f', 1.5); }
    }

    // tree picks a species from the ground it stands on: sakura, garden pine,
    // maple, cedar or bamboo.
    function tree(c, v, kind) {
        if (kind === SNOW) return v % 3 ? pine(c, v, true) : matsu(c, v);
        if (kind === SWAMP) return swampTree(c, v);
        switch (v % 5) {
        case 1: return matsu(c, v);
        case 3: return pine(c, v, season === 3);
        case 4: return bamboo(c, v);
        }
        const bare = season === 3, pal = SEASON_LEAVES[season][v % 5 ? 1 : 0];
        if (!bare) return broadleaf(c, v, pal);
        shadow(c, 17, 6, 3, 0);
        trunk(c, 4.4, 26, '#5d4742', '#40302f');
        for (const [x, y, x1, y1, w] of [[-1, -24, -16, -40, 3], [1, -25, 16, -42, 3], [0, -26, -3, -55, 3.2], [-10, -34, -21, -37, 1.6], [10, -36, 21, -36, 1.6], [-2, -42, 9, -56, 1.8], [-2, -40, -13, -54, 1.8], [13, -39, 16, -52, 1.4]]) limb(c, x, y, x1, y1, w, '#5d4742');
        for (const [x, y] of [[-16, -41], [16, -43], [-3, -56], [9, -57], [-13, -55], [21, -37], [-21, -38]]) ell(c, x, y, 4, 1.6, '#f2f5f5');
    }

    function lilyStem(c) {
        ell(c, 0, 0.4, 3.4, 1.4, 'rgba(24,16,24,0.35)');
        line(c, [0, 0, 1, -8, 0, -15], '#3e5a37', 1.7);
        for (let i = 0; i < 9; i++) { // long stamens
            const a = -Math.PI * i / 8, ex = Math.cos(a) * 11, ey = -17 + Math.sin(a) * 10;
            line(c, [0, -15, ex * 0.7, -15 + Math.sin(a) * 2, ex, ey - 2], '#e0574a', 0.7); ell(c, ex, ey - 2, 0.7, 0.7, '#f4c9a0');
        }
        for (let i = 0; i < 7; i++) { const a = -Math.PI * (i + 0.5) / 7, dx = Math.cos(a), dy = Math.sin(a); line(c, [0, -15, dx * 7, -16 + dy * 5, dx * 8.4, -12.6 + dy * 5.4], '#7a1620', 3); line(c, [0, -15, dx * 7, -16 + dy * 5, dx * 8.2, -12.8 + dy * 5.4], i % 2 ? '#c8242e' : '#e23b38', 1.8); }
    }
    // lily: higanbana, the red flower of the other shore.
    function lily(c, v) {
        const r = rng(v * 43 + 1);
        for (const [x, y, k] of [[-8, -4, 0.8], [8, -2, 0.86], [0, -11, 1], [-1, 1, 0.92]]) {
            c.save(); c.translate(x + r() * 2, y); c.scale(k, k);
            lilyStem(c);
            c.restore();
        }
    }

    function rock(c, v, kind) {
        const r = rng(v * 23 + 7), f = v % 2 ? -1 : 1;
        shadow(c, 15.5, 5.5, 2, -1);
        c.save(); c.scale(f, 1);
        const j = () => (r() - 0.5) * 3;
        const top = -20 + j();
        poly(c, [-14, -3, -13 + j(), -11, -5, top, 5 + j(), top + 1, 13, -11 + j(), 14.5, -3, 8, 1.5, -8, 1.5], '#8f8b90', INK, 2.2);
        poly(c, [-13 + 1, -10.5, -5, top + 0.6, 4, top + 1.6, 1, -11, -6, -8], '#c6c2bf');
        poly(c, [4, top + 1.6, 12, -10.5, 7, -7, 1, -11], '#aeaaab');
        poly(c, [12, -10.5, 13.4, -3, 7.6, 0.6, 7, -7], '#78747d');
        line(c, [-9, -6, -5, -4, -6, -1], '#77737a', 1);
        ell(c, 15 * 0.86, 0.4, 3.4, 2.4, '#a19da0', INK, 1.1);
        c.restore();
        if (kind === SNOW) smooth(c, [-13, -11, -6, top - 2, 5, top - 2, 13, -12, 8, -11, 3, -14, -3, -11.5, -8, -12], '#f7fbff', '#b9cbe0', 0.9);
        else if (kind !== STONE && kind < CAVE && v % 3) smooth(c, [-11, -12, -6, top - 0.5, 1, top, 2, -15, -4, -14], '#7fa650', '#5a7f3d', 0.8);
    }

    // Crops: stage 1..3. Drawn from the bottom edge of the tile, as separate
    // plants in two staggered rows.
    function wheat(c, stage, v) {
        const r = rng(v * 5 + stage);
        for (let row = 0; row < 2; row++) for (let i = 0; i < 3; i++) {
            const x = -11 + i * 10.6 + (row ? 1.5 : -1.5) + (r() - 0.5) * 2.4, y = -17 + row * 14 + (r() - 0.5) * 2;
            ell(c, x, y + 0.6, 4.2, 1.7, 'rgba(50,28,20,0.35)');
            if (stage === 1) {
                line(c, [x, y, x - 1, y - 3.5, x - 4, y - 5.5], '#4f8a3c', 2); line(c, [x, y, x + 1, y - 3.5, x + 4, y - 6.5], '#86c257', 2);
            } else if (stage === 2) {
                for (const [dx, h, col] of [[-4.6, 9, '#4f8a3c'], [4.6, 10, '#5c9440'], [-2, 14, '#6fab48'], [2, 15, '#8cc25a']]) line(c, [x, y, x + dx * 0.3, y - h * 0.6, x + dx, y - h], col, 2);
            } else {
                for (const dx of [-4, 4, 0]) {
                    const h = dx ? 13 : 16, tx = x + dx * 1.15;
                    line(c, [x + dx * 0.25, y, x + dx * 0.5, y - h * 0.6, tx, y - h], '#b98a36', 1.5);
                    c.save(); c.translate(tx, y - h - 2.5); c.rotate(dx * 0.07);
                    smooth(c, [0, -7, 2.7, -2, 2.1, 4.4, 0, 5.6, -2.1, 4.4, -2.7, -2], '#f0c452', '#96642a', 1);
                    line(c, [0, -5, 0, 4], '#cf9733', 0.9); line(c, [-1.9, -1, 0, 1, 1.9, -1], '#cf9733', 0.8);
                    c.restore();
                }
            }
        }
    }

    // leaf: a pointed leaf from (x, y), len long, turned by a (0 = up).
    function leaf(c, x, y, len, wide, a, fill, vein) {
        c.save(); c.translate(x, y); c.rotate(a);
        c.beginPath(); c.moveTo(0, 0);
        c.bezierCurveTo(-wide, -len * 0.3, -wide * 0.8, -len * 0.75, 0, -len);
        c.bezierCurveTo(wide * 0.8, -len * 0.75, wide, -len * 0.3, 0, 0);
        paint(c, fill, '#33602f', 0.8);
        if (vein) line(c, [0, -1, 0, -len * 0.8], vein, 0.7);
        c.restore();
    }

    // What each plant bears, centered on the origin in a 24×24 box. Used on
    // the plants (scaled down), in the icons and on the seed bags. By kind,
    // the order of internal/game/plants.go.
    const PRODUCE = [
        null,
        (c) => { // carrot
            for (const [a, l] of [[-0.55, 8], [0.55, 8], [-0.15, 10], [0.2, 10]]) leaf(c, 3.4, -5, l, 2.4, a + 0.6, '#5f9b41');
            smooth(c, [1, -8, 6.6, -4, 4, 2, -4, 8.4, -11, 12, -8, 4, -3, -4], '#ee8434', INK, 1.4);
            smooth(c, [1, -6, 3, -4, -1, 1, -5, 5, -3, -1], '#f9b067');
            for (const [x, y] of [[1.4, 0], [-3.4, 4.4]]) line(c, [x, y, x + 2.4, y + 1.6], '#b9581f', 1);
        },
        (c) => { // potato
            smooth(c, [-10, -1, -7, -7, 1, -9, 8, -7, 11, 0, 8, 7, 0, 9, -8, 7], '#c99a5f', INK, 1.4);
            smooth(c, [-7, -2, -4, -6, 2, -7, 4, -4, -1, -2], '#e2bd88');
            for (const [x, y] of [[-3, 2], [4, -1], [2, 5], [7, 3], [-6, 3.6]]) line(c, [x - 1, y, x + 1, y + 0.6], '#8f6335', 1.2);
        },
        (c) => { // strawberry
            smooth(c, [0, -6, 8, -7, 10, 0, 4, 8, 0, 12, -4, 8, -10, 0, -8, -7], '#dc3b41', INK, 1.4);
            smooth(c, [-6, -4, -2, -5, -3, 1, -6, 2], '#f2827c');
            for (const [x, y] of [[-3, -1], [2, -2], [6, -1], [-5, 3], [0, 3], [4, 3], [-1, 7], [2, 7]]) ell(c, x, y, 0.7, 1.1, '#f9dc8c');
            for (const a of [-1.5, -0.8, 0, 0.8, 1.5]) leaf(c, 0, -5.4, 6.4, 2, a, '#5f9b41');
        },
        (c) => { // tomato
            ell(c, 0, 1.4, 10.4, 9, '#dd4a36', INK, 1.4);
            ell(c, -4, -2, 3, 2.2, '#f39a7c', null, 0, -0.5);
            for (let i = 0; i < 5; i++) leaf(c, 0, -6, 6, 1.7, i * 1.25 - 2.5, '#5f9b41');
            line(c, [0, -6, 0.6, -10.6], '#47752f', 2);
        },
        (c) => { // corn
            smooth(c, [0, -13, 5, -8, 5.4, 3, 2, 10, -2, 10, -5.4, 3, -5, -8], '#f5cf4e', INK, 1.4);
            for (let y = -8; y < 6; y += 3) for (let x = -3; x <= 3; x += 3) ell(c, x, y, 1.2, 1.2, (x + y) % 2 ? '#e0a62f' : '#fce58d');
            smooth(c, [-1, 12, -8, 8, -8.6, -2, -5, 0, -2, 6], '#7db14e', INK, 1.2);
            smooth(c, [1, 12, 8, 8, 8.6, -3, 5, 0, 2, 6], '#5f9b41', INK, 1.2);
        },
        (c) => { // watermelon
            ell(c, 0, 1, 12.4, 10, '#4c9a4a', INK, 1.5);
            for (const x of [-7, -2.4, 2.4, 7]) { line(c, [x * 0.7, -7.4, x * 1.5, 1, x * 0.7, 9.2], '#2b6638', 2); }
            ell(c, -4.6, -4, 2.6, 1.5, 'rgba(230,255,210,0.55)', null, 0, -0.5);
            line(c, [0, -9, 1, -12, 4, -12.6], '#47752f', 1.8);
        },
        (c) => { // pumpkin
            ell(c, -6.6, 2, 5.8, 8, '#d9702a', INK, 1.4); ell(c, 6.6, 2, 5.8, 8, '#d9702a', INK, 1.4);
            ell(c, 0, 2, 6.2, 9, '#ee8c3a', INK, 1.4); ell(c, -1.8, -2.4, 1.7, 3.4, '#f9b973');
            line(c, [-8.8, -2, -9.6, 2, -8.4, 6], '#f0a05a', 1.2);
            line(c, [0, -6.6, 0.4, -10, 3.6, -12], INK, 4.4); line(c, [0, -6.6, 0.4, -10, 3.4, -11.8], '#6d9a48', 2.4);
        },
        (c) => { // eggplant
            smooth(c, [3, -7, 7.4, -2, 5, 5, -1, 11.4, -8, 10, -9.4, 3, -4, -3, 0, -8], '#6d3f86', INK, 1.4);
            smooth(c, [-6.4, 3, -3, -1, -2.4, 2, -5.8, 7], '#a577bd');
            for (const a of [-1.6, -0.9, 2.2, 3]) leaf(c, 3.4, -6.4, 5.4, 1.9, a + 0.4, '#5f9b41');
            line(c, [3.4, -6.4, 6, -12], '#47752f', 2.4);
        },
        (c) => { // sunflower
            for (let i = 0; i < 14; i++) { c.save(); c.rotate(i * TAU / 14); smooth(c, [-2.2, -5, 0, -13.4, 2.2, -5, 0, -4], i % 2 ? '#f0ae2c' : '#fbd04c', '#96642a', 0.8); c.restore(); }
            ell(c, 0, 0, 5.8, 5.8, '#7b4a2b', INK, 1.2);
            for (let i = 0; i < 9; i++) ell(c, Math.cos(i * 2.4) * i * 0.46, Math.sin(i * 2.4) * i * 0.46, 0.7, 0.7, '#b9834f');
        },
        (c) => { // kale
            for (const [a, l, w, col] of [[-0.75, 17, 7, '#3f7d42'], [0.75, 17, 7, '#4a8b48'], [-0.28, 21, 7.4, '#5a9d52'], [0.3, 20, 7, '#6db05c']]) {
                c.save(); c.translate(0, 10); c.rotate(a);
                smooth(c, [0, 0, -w * 0.7, -l * 0.3, -w, -l * 0.55, -w * 0.75, -l * 0.8, -w * 0.3, -l * 1.02, w * 0.3, -l * 1.02, w * 0.75, -l * 0.8, w, -l * 0.55, w * 0.7, -l * 0.3], col, '#2b5a33', 1.1);
                line(c, [0, 1, 0, -l * 0.8], '#d6edc0', 1.3);
                for (const k of [0.35, 0.58]) { line(c, [0, -l * k, w * 0.55, -l * (k + 0.16)], '#b9dca2', 0.7); line(c, [0, -l * k, -w * 0.55, -l * (k + 0.16)], '#b9dca2', 0.7); }
                c.restore();
            }
        },
        (c) => { // garlic
            smooth(c, [-1.6, -12, 1.6, -12, 2.4, -6, 8.6, -1, 9, 6, 4, 10, -4, 10, -9, 6, -8.6, -1, -2.4, -6], '#f7f0e6', INK, 1.4);
            line(c, [-1, -6, -5.4, 0, -4, 9], '#cbb9ca', 1.1); line(c, [1, -6, 5.4, 0, 4, 9], '#cbb9ca', 1.1); line(c, [0, -6, 0, 9], '#dccfda', 1);
            for (const x of [-2, 0, 2]) line(c, [x, 10, x * 1.3, 12], '#a98f6c', 1);
        },
    ];

    // produce draws one of those at (x, y), k times its size.
    function produce(c, kind, x, y, k, rot) { c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(k, k); PRODUCE[kind](c); c.restore(); }

    const GREEN = ['#4f8a3c', '#6fab48', '#8cc25a'];
    const mound = (c, x, y, w) => ell(c, x, y + 0.6, w || 5, (w || 5) * 0.4, 'rgba(50,28,20,0.35)');
    function sprout(c, x, y) {
        mound(c, x, y, 4.2);
        line(c, [x, y, x, y - 4], GREEN[0], 1.6);
        leaf(c, x, y - 3.4, 5.6, 1.9, -0.95, GREEN[1]); leaf(c, x, y - 3.4, 6, 1.9, 0.85, GREEN[2]);
    }
    const PAIR = [[-7.4, -9], [7.4, -7]], FOUR = [[-8, -16], [6.6, -17.4], [-6.6, -4], [8, -5]];

    // Plants of kinds 1 and up at stage 0 to 3 (ripe), from the bottom edge
    // of the tile like wheat. r is a random source for small variations.
    const PLANTS = [
        null,
        (c, s, r) => { // carrot
            for (const [x, y] of FOUR) {
                mound(c, x, y, 4.6);
                if (s === 3) { smooth(c, [x - 3, y - 2.6, x + 3, y - 2.6, x + 2.4, y + 1.4, x - 2.4, y + 1.4], '#ee8434', INK, 1); line(c, [x - 1.4, y - 0.6, x + 1, y - 0.4], '#b9581f', 0.8); }
                const l = [0, 8, 11, 13][s];
                for (const a of [-0.75, 0.75, -0.35, 0.4, 0]) { leaf(c, x, y - (s === 3 ? 2 : 0), l * (1 - Math.abs(a) * 0.15), 1.7, a + (r() - 0.5) * 0.2, a ? GREEN[a < 0 ? 0 : 1] : GREEN[2]); }
            }
        },
        (c, s, r) => { // potato
            for (const [x, y] of FOUR) {
                const k = [0, 0.7, 1, 1][s];
                mound(c, x, y, 6);
                for (const [a, l] of [[-1.15, 9], [1.15, 9], [-0.6, 11], [0.6, 11], [0, 11]]) leaf(c, x, y, l * k, 3.2 * k, a + (r() - 0.5) * 0.2, s === 3 && a < 0 ? '#a5a34a' : GREEN[Math.abs(a) > 1 ? 0 : a ? 1 : 2], 'rgba(230,250,190,0.6)');
                if (s === 2) for (const [dx, dy] of [[-2, -10], [2.6, -9]]) { ell(c, x + dx, y + dy, 2.1, 1.9, '#f6eefb', '#9a83ad', 0.7); ell(c, x + dx, y + dy, 0.7, 0.7, '#f0b93a'); }
                if (s === 3) { produce(c, 2, x - 3, y + 0.4, 0.3, 0.3); produce(c, 2, x + 3.4, y + 1, 0.34, -0.3); }
            }
        },
        (c, s, r) => { // strawberry
            for (const [x, y] of FOUR) {
                const k = [0, 0.7, 1, 1][s];
                mound(c, x, y, 6);
                for (const a of [-1.35, 1.35, -0.7, 0.7, 0]) leaf(c, x, y, 9 * k, 3.4 * k, a + (r() - 0.5) * 0.2, GREEN[Math.abs(a) > 1 ? 0 : a ? 1 : 2], 'rgba(230,250,190,0.6)');
                if (s === 2) for (const [dx, dy] of [[-4, -5], [3.6, -7]]) { for (let i = 0; i < 5; i++) ell(c, x + dx + Math.cos(i * 1.26) * 1.5, y + dy + Math.sin(i * 1.26) * 1.5, 1.2, 1.2, '#fff'); ell(c, x + dx, y + dy, 1, 1, '#f0b93a'); }
                if (s === 3) { produce(c, 3, x - 5, y - 1, 0.32, 0.2); produce(c, 3, x + 4.8, y - 0.4, 0.34, -0.2); produce(c, 3, x + 0.4, y - 5.6, 0.3); }
            }
        },
        (c, s, r) => { // tomato, on stakes
            for (const [x, y] of PAIR) {
                const h = [0, 15, 26, 28][s];
                mound(c, x, y, 5.4);
                line(c, [x, y, x, y - h - 3], INK, 3.2); line(c, [x, y, x, y - h - 3], '#b98552', 1.7);
                for (let i = 0, n = s === 1 ? 3 : 5; i < n; i++) {
                    const yy = y - 3 - i * (h - 4) / n, l = 9 - i * 0.7;
                    leaf(c, x, yy, l, 2.8, -1.2 + (r() - 0.5) * 0.3, GREEN[0]); leaf(c, x, yy - 1.4, l, 2.8, 1.2 + (r() - 0.5) * 0.3, GREEN[1]);
                }
                leaf(c, x, y - h + 2, 6, 2.4, -0.4, GREEN[2]); leaf(c, x, y - h + 2, 6, 2.4, 0.5, GREEN[2]);
                if (s === 2) for (const [dx, dy] of [[-4, -9], [4, -15], [-3, -20]]) { ell(c, x + dx, y + dy, 1.6, 1.6, '#f7d44c', '#b98a2a', 0.6); }
                if (s === 3) for (const [dx, dy, k] of [[-4.4, -7, 0.31], [4.2, -11, 0.33], [-3.8, -16, 0.31], [3.4, -21, 0.27]]) produce(c, 4, x + dx, y + dy, k);
            }
        },
        (c, s, r) => { // corn
            for (const [x, y] of [[-9, -13], [2, -15], [10, -11], [-4, -3], [7, -2]].slice(0, s ? 5 : 3)) {
                const h = [0, 15, 29, 33][s];
                mound(c, x, y, 4.4);
                line(c, [x, y, x, y - h], '#3c6b30', 3.2); line(c, [x, y, x, y - h], '#7db14e', 1.9);
                for (let i = 0, n = s === 1 ? 2 : 4; i < n; i++) {
                    const yy = y - h * (0.15 + i * 0.2), d = i % 2 ? 1 : -1, l = 10 - i;
                    c.beginPath(); c.moveTo(x, yy); c.quadraticCurveTo(x + d * l * 0.5, yy - l * 0.9, x + d * l, yy - l * 0.15 + r()); c.quadraticCurveTo(x + d * l * 0.5, yy - l * 0.45, x, yy + 2.4); paint(c, GREEN[i % 3], '#33602f', 0.7);
                }
                if (s >= 2) for (const a of [-0.5, 0, 0.5]) line(c, [x, y - h + 1, x + Math.sin(a) * 6.4, y - h - Math.cos(a) * 6.4], '#d9b45c', 1.4);
                if (s === 3) produce(c, 5, x + (x < 0 ? 2.6 : -2.6), y - 17, 0.44, x < 0 ? 0.25 : -0.25);
                else leaf(c, x, y - h + 2, 7, 1.8, 0.2, GREEN[2]);
            }
        },
        (c, s, r) => vine(c, s, r, 6),
        (c, s, r) => vine(c, s, r, 7),
        (c, s, r) => { // eggplant
            for (const [x, y] of PAIR) {
                const k = [0, 0.65, 1, 1][s];
                mound(c, x, y, 6);
                line(c, [x, y, x, y - 15 * k], '#5b4a6d', 2);
                for (const [a, l, yy] of [[-1.5, 11, 5], [1.5, 11, 6], [-1.1, 11, 10], [1.1, 11, 11], [-0.5, 10, 14], [0.55, 10, 14], [0, 9, 14]]) leaf(c, x, y - yy * k, l * k, 3.8 * k, a + (r() - 0.5) * 0.2, GREEN[Math.abs(a) > 1.2 ? 0 : a ? 1 : 2], '#a98ac0');
                if (s === 2) for (const [dx, dy] of [[-5, -9], [5, -13]]) { for (let i = 0; i < 5; i++) ell(c, x + dx + Math.cos(i * 1.26) * 1.6, y + dy + Math.sin(i * 1.26) * 1.6, 1.3, 1.3, '#b48fd0'); ell(c, x + dx, y + dy, 1, 1, '#f3cf4a'); }
                if (s === 3) { produce(c, 8, x - 4.6, y - 6, 0.46, -0.45); produce(c, 8, x + 5, y - 8.6, 0.46, -0.8); }
            }
        },
        (c, s, r) => { // sunflower
            for (const [x, y, big] of [[-6.6, -12, 1], [7.4, -5, 0.88]]) {
                const h = [0, 14, 29, 33][s] * big;
                mound(c, x, y, 5);
                line(c, [x, y, x, y - h], '#3c6b30', 3.4); line(c, [x, y, x, y - h], '#6fab48', 2);
                for (let i = 0, n = s === 1 ? 2 : 4; i < n; i++) leaf(c, x, y - h * (0.18 + i * 0.18), 9 - i * 0.6, 3.4, (i % 2 ? 1 : -1) * (1.05 + r() * 0.25), GREEN[i % 3], 'rgba(230,250,190,0.6)');
                if (s === 1) { leaf(c, x, y - h + 2, 6, 2.4, -0.5, GREEN[2]); leaf(c, x, y - h + 2, 6, 2.4, 0.5, GREEN[2]); }
                if (s === 2) { ell(c, x, y - h - 1, 4.4, 4.6, '#7db14e', '#33602f', 1); for (const a of [-0.6, 0, 0.6]) leaf(c, x, y - h + 1, 7, 1.6, a, '#a6c94f'); }
                if (s === 3) produce(c, 9, x, y - h - 2, 0.72 * big, r() * 0.4);
            }
        },
        (c, s, r) => { // kale
            for (const [x, y] of FOUR) {
                const k = [0, 0.32, 0.46, 0.6][s];
                mound(c, x, y, 5 + s);
                if (s > 1) for (const a of [-1.3, 1.3]) leaf(c, x, y, 16 * k, 6 * k, a, '#3f7d42', '#b9dca2');
                produce(c, 10, x, y - 9 * k, k, (r() - 0.5) * 0.2);
            }
        },
        (c, s, r) => { // garlic
            for (const [x, y] of FOUR) {
                mound(c, x, y, 4.6);
                if (s === 3) produce(c, 11, x, y - 2.4, 0.42);
                const l = [0, 9, 14, 13][s], y0 = y - (s === 3 ? 6 : 0);
                for (const [i, a] of [-0.6, 0.6, -0.22, 0.25].entries()) {
                    const tx = x + Math.sin(a) * l * 1.15, ty = y0 - Math.cos(a) * l * (s === 3 ? 0.7 : 1);
                    line(c, [x, y0, x + Math.sin(a) * l * 0.3, y0 - l * 0.6, tx, ty + (r() - 0.5) * 1.5], s === 3 ? ['#a5a34a', '#b9b35a', '#8aa04a', '#c4bd6a'][i] : GREEN[i % 3], 2);
                }
            }
        },
    ];

    // vine: melons and pumpkins, a creeper with one big fruit.
    function vine(c, s, r, kind) {
        const k = s === 1 ? 0.7 : 1;
        mound(c, 0, -9, s === 1 ? 7 : 12);
        line(c, [-12 * k, -6, -4, -14, 0, -9], '#47752f', 1.8); line(c, [12 * k, -13, 5, -4, 0, -9], '#47752f', 1.8);
        for (const [x, y, a] of [[-11, -7, -1.3], [11, -13, 1], [-7, -15, -0.6], [7, -17, 0.4], [9, -4, 1.7], [-6, -3, -2]]) {
            const w = (r() * 1 + 5.6) * k;
            c.save(); c.translate(x * k, -9 + (y + 9) * k); c.rotate(a);
            smooth(c, [0, 1, -w, 0, -w * 1.1, -w * 0.9, -w * 0.4, -w * 1.1, 0, -w * 1.7, w * 0.4, -w * 1.1, w * 1.1, -w * 0.9, w, 0], GREEN[r() * 3 | 0], '#33602f', 0.9);
            line(c, [0, 0, 0, -w * 1.1], 'rgba(230,250,190,0.6)', 0.8); c.restore();
        }
        if (s === 2) { for (const [x, y] of [[-5, -9], [7, -12]]) { for (let i = 0; i < 5; i++) ell(c, x + Math.cos(i * 1.26) * 2.1, y + Math.sin(i * 1.26) * 2.1, 1.7, 1.7, '#f9c93c', '#b98a2a', 0.5); ell(c, x, y, 1.1, 1.1, '#d98e24'); } produce(c, kind, 1, -5, 0.34); }
        if (s === 3) produce(c, kind, 0.6, -10.5, 0.98);
    }

    // crop draws any plant. Out of season (dry) it looks withered.
    function crop(c, kind, stage, v, dry) {
        if (!kind) wheat(c, stage === 3 ? 3 : stage + 1, v);
        else if (!stage) for (const [x, y] of kind === 6 || kind === 7 ? [[0, -9]] : kind === 4 || kind === 8 || kind === 9 ? PAIR : FOUR) sprout(c, x, y);
        else PLANTS[kind](c, stage, rng(v * 7 + kind * 31 + stage));
        if (dry) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(150,112,62,0.62)'; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.restore(); }
    }

    // =====================================================================
    // Structures (origin: middle of the tile's bottom edge)
    // =====================================================================




    // --- Village carpentry -----------------------------------------------------
    // Signs carry real characters, drawn as strokes in a box of 2×2 so that no
    // font is needed.
    const KANJI = {
        mountain: [[0, -1, 0, 0.9], [-0.8, -0.2, -0.8, 0.9], [0.8, -0.2, 0.8, 0.9], [-0.8, 0.9, 0.8, 0.9]],
        wood: [[-0.9, -0.35, 0.9, -0.35], [0, -1, 0, 1], [0, -0.3, -0.8, 0.6], [0, -0.3, 0.8, 0.6]],
        fire: [[0, -1, -0.1, 0], [-0.1, 0, -0.8, 0.95], [0, -0.1, 0.8, 0.95], [-0.75, -0.5, -0.5, -0.05], [0.75, -0.55, 0.45, -0.1]],
        market: [[0, -1, 0, -0.65], [-0.9, -0.6, 0.9, -0.6], [-0.6, -0.25, -0.6, 0.6], [-0.6, -0.25, 0.6, -0.25], [0.6, -0.25, 0.6, 0.6], [0, -0.6, 0, 1]],
        medicine: [[-0.85, -0.85, 0.85, -0.85], [-0.85, -0.85, -0.85, 0.85], [-0.85, 0.85, 0.9, 0.85], [-0.2, -0.7, -0.45, -0.25], [-0.3, -0.45, 0.55, -0.45], [-0.55, 0, 0.7, 0], [0.05, -0.45, 0.05, 0], [0.05, 0, -0.45, 0.6], [0.05, 0, 0.6, 0.6]],
        village: [[-0.95, -0.4, -0.15, -0.4], [-0.55, -1, -0.55, 1], [-0.55, -0.3, -0.95, 0.4], [-0.5, -0.3, -0.2, 0.1], [0, -0.4, 0.95, -0.4], [0.65, -1, 0.65, 0.85], [0.65, 0.85, 0.4, 0.7], [0.2, -0.05, 0.38, 0.25]],
    };
    function kanji(c, what, x, y, k, color, lw) { for (const s of KANJI[what]) line(c, [x + s[0] * k, y + s[1] * k, x + s[2] * k, y + s[3] * k], color, lw || k * 0.24); }

    const TIMBER = '#4b3934', TIMBER_HI = '#6b534a', PAPER_LIT = '#ffd98c', PLASTER = ['#ece5d5', '#cfc4ae'];
    const TILES = { slate: ['#59636e', '#3c444e', '#7d8893'], indigo: ['#46566f', '#2e3b50', '#6b7d98'], moss: ['#566253', '#3b453a', '#7d8a72'], rust: ['#7a4a40', '#56322d', '#9c6a5a'] };

    // roofLine traces a tiled roof: a straight ridge and eaves that curl up.
    function roofLine(c, W, R, top, eave) {
        c.beginPath(); c.moveTo(-R, top); c.lineTo(R, top);
        c.quadraticCurveTo(W * 0.74 + R * 0.1, eave - 12, W, eave - 7);
        c.quadraticCurveTo(W - 2, eave - 1, W - 12, eave + 1);
        c.quadraticCurveTo(0, eave + 7, -W + 12, eave + 1);
        c.quadraticCurveTo(-W + 2, eave - 1, -W, eave - 7);
        c.quadraticCurveTo(-W * 0.74 - R * 0.1, eave - 12, -R, top); c.closePath();
    }
    // kawara is that roof with its tiles. W: half the eaves; R: half the ridge.
    function kawara(c, W, R, top, eave, [mid, lo, hi]) {
        roofLine(c, W, R, top, eave); paint(c, vgrad(c, top, eave, hi, mid), INK, 1.8);
        c.save(); c.clip();
        const n = Math.round(W / 5.4);
        for (let i = -n; i <= n; i++) {
            const a = i / n * R, b = i / n * W, g = [a, top, (a + b) / 2 * 0.94, (top + eave) / 2, b, eave + 8];
            line(c, g, lo, 2.2); line(c, [g[0] + 1.3, g[1], g[2] + 1.3, g[3], g[4] + 1.3, g[5]], 'rgba(235,240,240,0.17)', 1);
        }
        for (let y = top + 7; y < eave; y += 7) line(c, [-W, y - 2, 0, y + 3, W, y - 2], 'rgba(20,20,30,0.2)', 1);
        c.fillStyle = 'rgba(20,18,30,0.2)'; c.fillRect(-W - 4, eave - 9, W * 2 + 8, 16);
        if (season === 3) {
            const pts = [-W - 8, top - 9, W + 8, top - 9, W + 6, eave - 16], deep = (eave - top) * 0.62;
            for (let x = W; x >= -W - 6; x -= 12) pts.push(x, top + deep + noise(x / 18, W, 4) * (eave - top) * 0.3 - (1 - Math.abs(x) / W) * 4);
            smooth(c, pts, 'rgba(243,246,247,0.95)', '#b8c4cc', 1);
        }
        c.restore();
        for (let i = -n + 1; i < n; i++) { const x = i / n * (W - 8); ell(c, x, eave + 2.6 + (1 - (x / W) * (x / W)) * 1.6, 1.9, 1.9, lo, INK, 0.6); }
        // Ridge, with a demon-face tile at each end.
        box(c, -R - 3, top - 7, R * 2 + 6, 9, 2, lo, INK, 1.5); line(c, [-R, top - 4.4, R, top - 4.4], hi, 1.4);
        for (const d of [-1, 1]) smooth(c, [d * (R - 1), top + 3, d * (R - 1), top - 9, d * (R + 5), top - 13, d * (R + 8), top - 4, d * (R + 6), top + 3], lo, INK, 1.4);
        if (season === 3) box(c, -R - 2, top - 10, R * 2 + 4, 5, 2.4, '#f3f6f7', '#b8c4cc', 0.8);
    }
    // thatch: a thick roof of straw, tied along the ridge.
    function thatch(c, W, R, top, eave, v) {
        const col = ['#8d7a5a', '#64553f', '#a99672'];
        c.beginPath(); c.moveTo(-R, top); c.quadraticCurveTo(0, top - 5, R, top); c.quadraticCurveTo(W * 0.8, top + (eave - top) * 0.6, W, eave - 3); c.quadraticCurveTo(W, eave + 5, W - 8, eave + 5); c.quadraticCurveTo(0, eave + 9, -W + 8, eave + 5); c.quadraticCurveTo(-W, eave + 5, -W, eave - 3); c.quadraticCurveTo(-W * 0.8, top + (eave - top) * 0.6, -R, top); c.closePath();
        paint(c, vgrad(c, top, eave, col[2], col[0]), INK, 1.8);
        c.save(); c.clip();
        for (let i = 0; i < 150; i++) {
            const t = hash(i, v, 51), u = hash(i, v, 52) * 2 - 1, y = top + t * (eave - top + 4), w = R + (W - R) * t * t * 0.7 + (W - R) * t * 0.3, x = u * w;
            line(c, [x, y, x + u * 3, y + 8 + hash(i, v, 53) * 9], i % 3 ? 'rgba(72,58,42,0.4)' : 'rgba(214,196,152,0.5)', 1.2);
        }
        c.fillStyle = 'rgba(30,20,24,0.28)'; c.fillRect(-W - 4, eave - 3, W * 2 + 8, 14);
        for (const [x, y, s] of [[-W * 0.55, top + (eave - top) * 0.7, 16], [W * 0.35, top + (eave - top) * 0.45, 12], [W * 0.66, top + (eave - top) * 0.82, 11]]) smooth(c, [x - s, y, x - s * 0.3, y - s * 0.4, x + s, y - s * 0.2, x + s * 0.7, y + s * 0.3, x - s * 0.4, y + s * 0.35], 'rgba(96,122,76,0.62)');
        if (season === 3) {
            const pts = [-W - 8, top - 12, W + 8, top - 12, W + 6, eave - 24];
            for (let x = W; x >= -W - 6; x -= 14) pts.push(x, top + (eave - top) * 0.66 + noise(x / 18, v, 4) * 26);
            smooth(c, pts, 'rgba(243,246,247,0.95)', '#b8c4cc', 1);
        }
        c.restore();
        smooth(c, [-R - 6, top + 4, -R - 3, top - 7, 0, top - 10, R + 3, top - 7, R + 6, top + 4, 0, top + 6], season === 3 ? '#eef2f3' : col[1], INK, 1.5);
        for (let x = -R + 4; x <= R - 3; x += 17) { line(c, [x - 5, top + 5, x + 4, top - 11], INK, 4); line(c, [x - 5, top + 5, x + 4, top - 11], '#b09a72', 2); line(c, [x + 5, top + 5, x - 4, top - 11], INK, 4); line(c, [x + 5, top + 5, x - 4, top - 11], '#b09a72', 2); }
    }

    // shoji: a paper screen, bottom middle at (x, y).
    function shoji(c, x, y, w, h, lit, cols, rows) {
        box(c, x - w / 2 - 2, y - h - 2, w + 4, h + 4, 1, TIMBER, INK, 1.2);
        c.fillStyle = lit ? PAPER_LIT : '#f1ead8'; c.fillRect(x - w / 2, y - h, w, h);
        if (lit) { const g = c.createRadialGradient(x, y - h * 0.5, 1, x, y - h * 0.5, w * 0.7); g.addColorStop(0, 'rgba(255,246,206,0.9)'); g.addColorStop(1, 'rgba(255,190,90,0)'); c.fillStyle = g; c.fillRect(x - w / 2, y - h, w, h); }
        else { c.fillStyle = 'rgba(90,90,110,0.12)'; c.fillRect(x - w / 2, y - h, w, h * 0.3); }
        for (let i = 1; i < (cols || 4); i++) line(c, [x - w / 2 + i * w / (cols || 4), y - h, x - w / 2 + i * w / (cols || 4), y], TIMBER, i * 2 === (cols || 4) ? 1.8 : 0.9);
        for (let i = 1; i < (rows || 3); i++) line(c, [x - w / 2, y - h + i * h / (rows || 3), x + w / 2, y - h + i * h / (rows || 3)], TIMBER, 0.9);
    }
    // noren: the split curtain over a doorway; (x, y) is the middle of its rod.
    function noren(c, x, y, w, h, color, sign) {
        const n = 4, k = w / n;
        for (let i = 0; i < n; i++) { const a = x - w / 2 + i * k; poly(c, [a + 0.4, y, a + k - 0.4, y, a + k + (i - 1) * 0.5, y + h + (i % 2) * 1.4, a + 0.6 + (i - 2) * 0.5, y + h - (i % 2)], color, INK, 1); }
        line(c, [x - w / 2 - 4, y, x + w / 2 + 4, y], INK, 3.4); line(c, [x - w / 2 - 4, y, x + w / 2 + 4, y], '#b48a5a', 1.6);
        if (sign) kanji(c, sign, x, y + h * 0.54, h * 0.32, '#f1ead8');
    }
    // chochin: a hanging paper lantern.
    function chochin(c, x, y, k, color, lit) {
        c.save(); c.translate(x, y); c.scale(k, k);
        line(c, [0, -5, 0, 0], INK, 1);
        smooth(c, [-4, 1, 4, 1, 7, 7, 4, 13, -4, 13, -7, 7], lit ? '#ffb35c' : color || '#b8382e', INK, 1.2);
        for (const yy of [4, 7, 10]) line(c, [-6 + Math.abs(7 - yy) * 0.3, yy, 0, yy + 0.8, 6 - Math.abs(7 - yy) * 0.3, yy], 'rgba(30,14,16,0.35)', 0.8);
        ell(c, -2.4, 5.6, 1.3, 2.4, 'rgba(255,240,210,0.5)'); box(c, -3, -0.6, 6, 2.4, 0.8, INK); box(c, -3, 12, 6, 2.2, 0.8, INK); line(c, [0, 14, 0, 18], '#b8382e', 1.4);
        c.restore();
    }
    // rope: shimenawa, with paper streamers. It marks what is sacred.
    function rope(c, x0, x1, y, sag, thick) {
        const mid = (x0 + x1) / 2, at = (t) => [x0 + (x1 - x0) * t, y + 4 * sag * t * (1 - t)];
        line(c, [x0, y, mid, y + sag * 2, x1, y], INK, thick + 2.4); line(c, [x0, y, mid, y + sag * 2, x1, y], '#cdb887', thick);
        for (let t = 0.05; t < 1; t += 0.075) { const [a, b] = at(t); line(c, [a - 1.4, b + thick * 0.4, a + 1.6, b - thick * 0.4], '#94804f', 1); }
        for (const t of [0.2, 0.5, 0.8]) { const [a, b] = at(t); poly(c, [a - 2, b + 1, a + 2, b + 1, a + 4, b + 6, a + 1, b + 6, a + 3.6, b + 11, a - 0.4, b + 11, a + 1, b + 15, a - 3.4, b + 9, a, b + 8.6, a - 2.6, b + 4.6, a, b + 4.4], '#f6f3ea', INK, 0.8); }
    }
    // walls of plaster between dark timbers, from (-X, y) down to the ground.
    function facade(c, X, y, posts, lit) {
        box(c, -X, y, X * 2, -y - 1, 1, vgrad(c, y, 0, lit ? '#d8cdb8' : PLASTER[0], PLASTER[1]), INK, 1.6);
        c.fillStyle = TIMBER; c.fillRect(-X, -17, X * 2, 16);
        for (let x = -X + 7; x < X; x += 7) line(c, [x, -16, x, -2], 'rgba(20,12,14,0.45)', 1);
        line(c, [-X, -17, X, -17], INK, 1.4); line(c, [-X, y + 12, X, y + 12], TIMBER, 3);
        for (const x of posts) { box(c, x - 2.5, y, 5, -y - 1, 0.6, TIMBER, INK, 1); line(c, [x - 0.8, y + 3, x - 0.8, -4], TIMBER_HI, 0.9); }
        box(c, -X - 3, -5, X * 2 + 6, 6, 1.5, '#8d8a86', INK, 1.3);
        for (let x = -X + 12; x < X; x += 15) line(c, [x, -4, x, 0], '#66635f', 1);
    }
    // slide: a sliding door of thin slats, bottom middle at (x, 0).
    function slide(c, x, w, h, lit) {
        box(c, x - w / 2 - 3, -h - 3, w + 6, h + 3, 1, '#2f2426', INK, 1.4);
        for (const d of [-1, 1]) {
            box(c, x + (d < 0 ? -w / 2 : 0.5), -h, w / 2 - 0.5, h - 1, 0.6, lit ? '#f0bd6c' : '#d9cdb4', INK, 1);
            for (let i = 1; i < 4; i++) { const a = x + (d < 0 ? -w / 2 : 0.5) + i * w / 8; line(c, [a, -h + 1, a, -2], '#6b4c3f', 1.2); }
            c.fillStyle = '#6b4c3f'; c.fillRect(x + (d < 0 ? -w / 2 : 0.5) + 0.6, -10, w / 2 - 1.7, 9);
        }
        box(c, x - w / 2 - 6, -3.4, w + 12, 5, 1.4, '#a5a29c', INK, 1.1);
    }

    // General store, three tiles wide and two deep.
    function market(c) {
        shadow(c, 56, 9, 2, -1);
        box(c, -38, -104, 76, 44, 1, vgrad(c, -104, -60, ...PLASTER), INK, 1.6);
        for (const x of [-36, 0, 36]) box(c, x - 2, -102, 4, 40, 0.6, TIMBER, INK, 0.9);
        shoji(c, -18, -73, 24, 17, false); shoji(c, 18, -73, 24, 17, false);
        kawara(c, 54, 34, -130, -98, TILES.indigo);
        facade(c, 47, -62, [-45, -15, 15, 45]);
        for (const x of [-30, 30]) shoji(c, x, -20, 22, 24, false);
        slide(c, 0, 23, 40);
        kawara(c, 60, 44, -76, -55, TILES.indigo);
        noren(c, 0, -47, 26, 15, '#2f4468', 'market');
        const heap = (x, color, hi) => {
            box(c, x - 13, -14, 26, 13, 1, '#9a7550', INK, 1.3); line(c, [x - 12, -8, x + 12, -8], '#6b4c3f', 1);
            for (let i = 0; i < 5; i++) { ell(c, x - 9 + i * 4.5, -15 - (i % 2) * 2.4, 3.5, 3.3, color, INK, 0.9); ell(c, x - 10 + i * 4.5, -16.2 - (i % 2) * 2.4, 1, 0.8, hi); }
        };
        heap(-31, '#c8742f', '#eeb56e'); heap(31, '#f0e8d6', '#ffffff');
        for (const x of [-49, 49]) chochin(c, x, -50, 1, '#b8382e');
    }

    // Clinic, three tiles wide and two deep.
    function hospital(c) {
        shadow(c, 56, 9, 2, -1);
        facade(c, 47, -62, [-45, -17, 17, 45]);
        for (const x of [-31, 31]) shoji(c, x, -20, 22, 26, false);
        slide(c, 0, 25, 40);
        kawara(c, 63, 40, -98, -56, TILES.moss);
        // Gable over the way in.
        poly(c, [-24, -56, 0, -84, 24, -56], PLASTER[0], INK, 1.4);
        ell(c, 0, -65, 8, 8, '#f6f1e4', INK, 1.3); kanji(c, 'medicine', 0, -65, 4.4, '#a8332c', 1.2);
        for (const d of [-1, 1]) { const g = [d * 32, -52, d * 13, -62, 0, -88]; line(c, g, INK, 8.4); line(c, g, TILES.moss[0], 5.6); line(c, [g[0], g[1] - 1.4, g[2], g[3] - 1.4, g[4], g[5] - 1.4], TILES.moss[2], 1.3); }
        ell(c, 0, -88, 3.6, 3.6, TILES.moss[1], INK, 1.3);
        noren(c, 0, -42, 27, 12, '#e9e3d3');
        chochin(c, -20, -50, 0.9, '#efe6cf'); chochin(c, 20, -50, 0.9, '#efe6cf');
        for (const x of [-38, 38]) { box(c, x - 6, -9, 12, 9, 2, '#6d7f8c', INK, 1.2); for (const a of [-1, -0.35, 0.35, 1]) leaf(c, x, -8, 14, 3.2, a, '#56794c'); }
    }


    // =====================================================================
    // City and farm buildings (origin: middle of the footprint's bottom edge)
    // =====================================================================


    const HOUSES = [
        { straw: true, noren: '#7c2f2c', paper: '#e3d8c0' },
        { tiles: 'slate', noren: '#2f4468', paper: '#dcdccf' },
        { tiles: 'moss', noren: '#4e6b4a', paper: '#e0dcc4' },
        { straw: true, noren: '#8a6a34', paper: '#e6dac4' },
        { tiles: 'indigo', noren: '#5a4468', paper: '#dfd6d2' },
        { tiles: 'rust', noren: '#3d5f63', paper: '#e2d6be' },
    ];

    // house seen from outside; w and h are its size in tiles. lit: someone lives
    // there and it is dark.
    function house(c, w, h, v, lit) {
        const s = HOUSES[v % HOUSES.length], X = w * 16, top = -h * T - 6, eave = -54;
        c.fillStyle = 'rgba(24,22,36,0.22)'; c.fillRect(-X + 4, -4, X * 2, 9);
        facade(c, X - 6, eave - 12, [-X + 9, -X + 44, -21, 21, X - 44, X - 9], lit);
        for (let x = 45; x < X - 14; x += 38) { shoji(c, x, -19, 26, 27, lit); shoji(c, -x, -19, 26, 27, lit); }
        // Engawa, the wooden step all along the front.
        for (const d of [-1, 1]) { box(c, d > 0 ? 20 : -X + 6, -9, X - 26, 6, 1, '#8a6a52', INK, 1.2); for (let x = 32; x < X - 8; x += 13) line(c, [d * x, -8, d * x, -4], '#5f463a', 1); }
        slide(c, 0, 27, 43, lit);
        if (s.straw) thatch(c, X + 14, X * 0.62, top, eave, v);
        else { // an upper floor, set back
            const U = X - 20, mid = eave - 40, up = mid - 30;
            box(c, -U, up - 10, U * 2, 44, 1, vgrad(c, up, mid, ...PLASTER), INK, 1.6);
            for (const x of [-U + 3, -U / 3, U / 3, U - 3]) box(c, x - 2, up - 8, 4, 40, 0.6, TIMBER, INK, 0.9);
            for (const x of [-U * 0.66, 0, U * 0.66]) shoji(c, x, mid - 4, Math.min(38, U * 0.5), 19, lit, 6, 3);
            kawara(c, U + 15, U * 0.7, top, up, TILES[s.tiles]); kawara(c, X + 14, X - 10, mid, eave, TILES[s.tiles]);
        }
        noren(c, 0, -46, 30, 14, s.noren);
        ell(c, 0, -38, 3.4, 3.4, null, '#efe6cf', 1.2);
        chochin(c, 25, -48, 1.05, '#e9dcc0', lit);
        // Firewood and a water jar against the wall.
        if (v % 2) for (const [x, y] of [[-X + 14, -13], [-X + 22, -13], [-X + 18, -20]]) { ell(c, x, y, 4.2, 4, '#7a5a48', INK, 1.2); ell(c, x, y, 2.4, 2.2, '#c4a27c'); }
        else { smooth(c, [X - 26, -8, X - 28, -20, X - 24, -25, X - 14, -25, X - 10, -20, X - 12, -8], '#6a5148', INK, 1.4); ell(c, X - 19, -25, 5.6, 2, '#3a4a55', INK, 1); }
    }

    // room is the same house with the roof off: the back part is drawn behind
    // whoever is inside, the front part before them.
    function room(c, w, h, v, front) {
        const s = HOUSES[v % HOUSES.length], X = w * 16, H = h * T;
        const beam = (x, y, bw, bh) => { box(c, x, y, bw, bh, 1.5, TIMBER, INK, 1.4); if (bw > bh) line(c, [x + 4, y + 3, x + bw - 4, y + 3], TIMBER_HI, 2); else line(c, [x + 3, y + 4, x + 3, y + bh - 4], TIMBER_HI, 2); };
        if (front) { beam(-X, -31, X - 16, 31); beam(16, -31, X - 16, 31); return; }
        tatami(c, -X + T, -H + T, X - T, -T);
        box(c, -X, -H - 24, X * 2, 56, 2, vgrad(c, -H - 20, -H + 32, s.paper, shade(s.paper, 0.86)), INK, 1.5);
        // Sliding panels painted with hills, a window and a scroll.
        const base = -H + 29;
        for (let i = 0; i < 2; i++) {
            const x = -44 + i * 26; box(c, x, base - 42, 26, 42, 0.8, '#e9e1cb', TIMBER, 2);
            c.save(); c.beginPath(); c.rect(x + 1, base - 41, 24, 40); c.clip();
            smooth(c, [x - 6, base - 8, x + 4, base - 22 + i * 5, x + 12, base - 14, x + 20, base - 24 + i * 9, x + 32, base - 8, x + 12, base + 6], 'rgba(86,104,112,0.42)');
            if (i) ell(c, x + 17, base - 32, 4, 4, '#b8443a'); c.restore();
            ell(c, x + (i ? 4 : 22), base - 18, 1.5, 1.5, INK);
        }
        shoji(c, w > 7 ? 52 : 26, base - 10, 28, 24, false);
        beam(-X, -H - 24, X * 2, 9);
        beam(-X, -H - 16, 32, H - 12); beam(X - 32, -H - 16, 32, H - 12);
    }

    // tatami mats, laid like bricks.
    function tatami(c, x0, y0, x1, y1) {
        c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip();
        for (let y = y0, j = 0; y < y1; y += T, j++) for (let x = x0 - (j % 2) * T, i = 0; x < x1; x += T * 2, i++) {
            c.fillStyle = ['#c3bd86', '#bab47c', '#c9c28f'][hash(i, j, 61) * 3 | 0]; c.fillRect(x, y, T * 2, T);
            for (let k = 2; k < T * 2; k += 2.5) line(c, [x + k, y + 3, x + k, y + T - 3], 'rgba(104,100,58,0.14)', 0.8);
            c.fillStyle = '#3f4f42'; c.fillRect(x, y, T * 2, 2.6); c.fillRect(x, y + T - 2.6, T * 2, 2.6);
            line(c, [x, y, x, y + T], 'rgba(50,48,30,0.6)', 1);
        }
        c.restore();
    }

    function hall(c) {
        shadow(c, 88, 10, 2, -2);
        // Upper floor, with the village clock.
        box(c, -40, -150, 80, 70, 1, vgrad(c, -150, -80, ...PLASTER), INK, 1.6);
        for (const x of [-38, 38]) box(c, x - 2.5, -148, 5, 64, 0.6, TIMBER, INK, 1);
        for (const x of [-26, 26]) shoji(c, x, -114, 15, 20, false, 3);
        box(c, -42, -108, 84, 6, 1, TIMBER, INK, 1.2); for (let x = -36; x <= 36; x += 8) line(c, [x, -108, x, -96], TIMBER, 2);
        kawara(c, 62, 36, -182, -144, TILES.slate);
        ell(c, 0, -128, 13, 13, '#f3ecd9', INK, 1.8);
        for (let i = 0; i < 12; i++) { const a = i * TAU / 12; line(c, [Math.cos(a) * 9.4, -128 + Math.sin(a) * 9.4, Math.cos(a) * 11, -128 + Math.sin(a) * 11], INK, 1); }
        // Ground floor.
        facade(c, 76, -66, [-74, -46, -22, 22, 46, 74]);
        for (const x of [-60, -34, 34, 60]) shoji(c, x, -20, 20, 28, false);
        slide(c, 0, 25, 41);
        kawara(c, 94, 66, -98, -58, TILES.slate);
        // Porch.
        poly(c, [-26, -58, 0, -82, 26, -58], '#d9cfb9', INK, 1.4); ell(c, 0, -66, 6.6, 6.6, '#c9a24a', INK, 1.2); kanji(c, 'village', 0, -66, 3.8, INK, 1);
        for (const d of [-1, 1]) { const g = [d * 36, -53, d * 16, -62, 0, -86]; line(c, g, INK, 9); line(c, g, TILES.slate[0], 6); line(c, [g[0], g[1] - 1.6, g[2], g[3] - 1.6, g[4], g[5] - 1.6], TILES.slate[2], 1.4); }
        ell(c, 0, -86, 4, 4, TILES.slate[1], INK, 1.3);
        for (const x of [-24, 24]) box(c, x - 2.6, -52, 5.2, 49, 0.8, '#6b4c3f', INK, 1.2);
        for (const x of [-31, 31]) chochin(c, x, -50, 1.05, '#b8382e');
    }

    // clockHands go over the cached hall; tod is 0..1 from midnight.
    function clockHands(c, tod) {
        const hand = (turn, len, w) => line(c, [0, -128, Math.sin(turn * TAU) * len, -128 - Math.cos(turn * TAU) * len], INK, w);
        hand(tod * 2, 6, 2.2); hand(tod * 24, 9, 1.5);
    }

    function carpenter(c) {
        shadow(c, 70, 9, 2, -2);
        box(c, -58, -64, 116, 62, 1, vgrad(c, -64, 0, '#8d6a50', '#66493a'), INK, 1.6);
        for (let x = -50; x < 58; x += 8) line(c, [x, -62, x, -4], 'rgba(30,18,18,0.4)', 1.1);
        for (const x of [-56, -36, 10, 56]) box(c, x - 2.5, -62, 5, 60, 0.6, TIMBER, INK, 1);
        slide(c, -16, 27, 42); noren(c, -16, -46, 30, 13, '#5a6b46', 'wood');
        // Planks and logs waiting their turn.
        for (let i = 0; i < 4; i++) { const x = -53 + i * 4.4; box(c, x, -48 + i * 3, 4, 46 - i * 3, 0.6, ['#c49a6c', '#b3865a', '#cfa97c', '#a87c52'][i], INK, 1); }
        for (const [x, y] of [[22, -7], [35, -7], [48, -7], [28, -18], [41, -18], [35, -29]]) { ell(c, x, y, 6.6, 6.3, '#6d4f42', INK, 1.4); ell(c, x, y, 4.4, 4.2, '#cfaa7c'); ell(c, x, y, 2, 1.9, null, '#9b7450', 0.9); }
        kawara(c, 74, 52, -102, -58, TILES.rust);
        chochin(c, 6, -52, 0.95, '#e9dcc0');
    }

    // The pond in the middle of the square: rocks, water lilies and a stone
    // lantern. Its fish are in fountainWater.
    function fountain(c) {
        shadow(c, 66, 24, 2, -24);
        ell(c, 0, -28, 60, 25, '#5d5a58', INK, 1.8); ell(c, 0, -29, 53, 20.5, '#33565c', INK, 1.4); ell(c, 0, -27, 46, 15.5, '#3f6c70'); ell(c, -8, -30, 28, 8, '#548387');
        for (let i = 0; i < 17; i++) {
            const a = i * TAU / 17 + 0.1, x = Math.cos(a) * 57, y = -28 + Math.sin(a) * 23, s = 7.6 + hash(i, 3, 7) * 4.4;
            smooth(c, [x - s, y + s * 0.35, x - s * 0.8, y - s * 0.4, x - s * 0.1, y - s * 0.72, x + s * 0.8, y - s * 0.4, x + s, y + s * 0.3, x, y + s * 0.6], ['#8b8983', '#9b9992', '#7d7c78'][i % 3], INK, 1.4);
            smooth(c, [x - s * 0.6, y - s * 0.2, x - s * 0.1, y - s * 0.56, x + s * 0.5, y - s * 0.3, x, y - s * 0.1], i % 3 ? '#b4b2a9' : '#7f9560');
        }
        for (const [x, y, s] of [[-30, -24, 6], [-22, -19, 4.4], [31, -33, 5.4]]) { ell(c, x, y, s, s * 0.44, '#5f8352', '#38502f', 0.9); poly(c, [x, y, x + s, y - 1.4, x + s, y + 1], '#3f6c70'); }
        ell(c, -31, -26, 2.4, 1.6, '#e9b3bd', INK, 0.7);
        c.save(); c.translate(4, -28); c.scale(1.12, 1.12); lamp(c); c.restore();
    }
    // fountainWater is the moving part, drawn over the cached pond: koi, rings
    // and the bamboo that fills, tips and knocks.
    function fountainWater(c, t) {
        const koi = [['#d8562f', '#f4efe4', 0], ['#f4efe4', '#c8342c', 2.2], ['#e0a03a', '#f8e2a8', 4.1]];
        for (const [a, b, p] of koi) {
            const w = t * 0.35 + p, x = Math.cos(w) * 35, y = -27 + Math.sin(w) * 10.5;
            if (y < -26 && Math.abs(x - 4) < 11) continue; // behind the lantern
            c.save(); c.translate(x, y); c.scale(1, 0.62); c.rotate(Math.atan2(Math.cos(w) * 10.5, -Math.sin(w) * 35));
            const s = Math.sin(t * 5 + p) * 1.6;
            smooth(c, [-6, s * 0.5, -11, -3 + s, -10, 3 + s], a); smooth(c, [7, 0, 3, -3, -3, -2.4, -7, s * 0.5, -3, 2.6, 3, 3], a, 'rgba(24,30,40,0.55)', 0.9); smooth(c, [2, -2, 5, 0, 1, 2, -2, 0], b);
            c.restore();
        }
        for (let i = 0; i < 3; i++) { const k = (t * 0.32 + i / 3) % 1; c.globalAlpha = (1 - k) * 0.7; ell(c, 40, -22, 2 + k * 12, 0.8 + k * 4, null, '#d9e8e4', 1); }
        c.globalAlpha = 1;
        const p = t % 6, tip = p > 5.2 ? Math.sin((p - 5.2) / 0.8 * Math.PI) * 0.6 : 0;
        limb(c, 57, -22, 57, -47, 2.8, '#7c8a4e'); line(c, [57, -44, 48, -42], INK, 4.4); line(c, [57, -44, 48, -42], '#93a05c', 2.4);
        c.save(); c.translate(52, -30); c.rotate(-0.42 + tip); line(c, [-13, 0, 11, 0], INK, 6.4); line(c, [-13, 0, 11, 0], '#93a05c', 4); line(c, [-3, -2, -3, 2], '#5f6b38', 1.2); c.restore();
        line(c, [48, -41, 46.6, -36, 46, -31], 'rgba(222,238,238,0.8)', 1.5);
    }

    // board covers two tiles.
    function board(c) {
        shadow(c, 32, 5, 1, -1);
        for (const x of [-26, 26]) limb(c, x, -1, x, -44, 4, TIMBER);
        box(c, -30, -42, 60, 30, 1.5, '#6b4c3f', INK, 1.6); box(c, -27, -39, 54, 24, 1, '#b3926a', INK, 1);
        const paper = (x, y, a, col) => { c.save(); c.translate(x, y); c.rotate(a); box(c, -5, -8, 10, 16, 0.5, col, INK, 0.9); for (let i = 0; i < 3; i++) line(c, [3 - i * 3, -6, 3 - i * 3, 4 - i], '#6d6560', 0.9); box(c, -4, 3.4, 3, 3, 0.4, '#b8382e'); c.restore(); };
        paper(-17, -27, -0.05, '#f4eedd'); paper(-3, -26, 0.04, '#eee0bc'); paper(13, -27.5, -0.03, '#e8e8e0');
        kawara(c, 38, 26, -56, -44, TILES.slate);
    }
    // rulesBoard, two tiles as well: the village's rules, for all to see.
    function rulesBoard(c) {
        shadow(c, 32, 5, 1, -1);
        for (const x of [-27, 27]) limb(c, x, -1, x, -54, 4.4, '#8a3a30');
        box(c, -28, -52, 56, 39, 1, '#d8c49c', INK, 1.7); box(c, -28, -52, 56, 39, 1, null, '#8a3a30', 2.4);
        for (let i = 0; i < 5; i++) { // five lines of brush writing, top to bottom
            const x = 20 - i * 9.6; ell(c, x, -47, 1.8, 1.8, '#a8332c');
            for (let k = 0; k < 6; k++) { const y = -42.6 + k * 4, w = 2.6 - hash(i, k, 91) * 1.2; line(c, [x - w, y, x + w, y - 0.6], '#2b2730', 1.1); if (hash(i, k, 92) > 0.4) line(c, [x, y - 1.6, x - 0.6, y + 1.8], '#2b2730', 1); }
        }
        kawara(c, 41, 28, -72, -56, TILES.rust);
        rope(c, -25, 25, -54, 2, 2.4);
    }

    // torii: four tiles from post to post. The origin is midway between them.
    function torii(c) {
        const red = '#b5402f', lo = '#84291f', hi = '#d56a4e', P = 48;
        for (const d of [-1, 1]) {
            shadow(c, 9, 3.4, d * P + 2, 0);
            poly(c, [d * P - 5.4, -2, d * P + 5.4, -2, d * (P - 5) + 4.4, -98, d * (P - 5) - 4.4, -98], red, INK, 1.8);
            line(c, [d * P - 2.8, -8, d * (P - 5) - 2, -94], hi, 1.7); line(c, [d * P + 3, -8, d * (P - 5) + 2.6, -94], lo, 1.7);
            box(c, d * P - 7.4, -11, 14.8, 12, 1.5, '#38343c', INK, 1.4);
        }
        box(c, -P - 5, -77, P * 2 + 10, 9, 1, red, INK, 1.7); line(c, [-P - 2, -74.4, P + 2, -74.4], hi, 1.4);
        box(c, -6.5, -92, 13, 17, 1, '#2f3a52', INK, 1.5); box(c, -4.4, -90, 8.8, 13, 0.6, '#c9a24a'); kanji(c, 'mountain', 0, -83.6, 2.8, INK, 1);
        // The two lintels, curling up at the ends.
        const beam = (y, X, h, col, dy) => { c.beginPath(); c.moveTo(-X, y - dy); c.quadraticCurveTo(0, y + dy * 0.7, X, y - dy); c.lineTo(X - 3, y - dy + h); c.quadraticCurveTo(0, y + dy * 0.7 + h, -X + 3, y - dy + h); c.closePath(); paint(c, col, INK, 1.7); };
        beam(-102, P + 15, 9, red, 5); beam(-109, P + 20, 8, season === 3 ? '#eef2f3' : '#38343c', 6);
        rope(c, -P + 9, P - 9, -66, 5, 3.4);
    }

    // The shrine: a small old building on a stone base, with an offering box.
    function shrine(c) {
        const red = '#8c382d', dark = '#5e2a26';
        shadow(c, 78, 10, 2, -1);
        box(c, -62, -16, 124, 17, 2, '#8d8a86', INK, 1.6); for (let i = 0; i < 9; i++) line(c, [-55 + i * 14, -15, -55 + i * 14, -9], '#66635f', 1); line(c, [-61, -8.6, 61, -8.6], '#66635f', 1.2);
        for (const [x, y, s] of [[-50, -14, 7], [46, -13, 8], [-30, -3, 6]]) smooth(c, [x - s, y, x - s * 0.3, y - 3, x + s, y - 1.6, x + s * 0.5, y + 1.6], '#73875a');
        box(c, -46, -62, 92, 47, 1, vgrad(c, -62, -15, '#7c5444', '#553a33'), INK, 1.6);
        for (const x of [-44, -20, 20, 44]) box(c, x - 3, -60, 6, 45, 0.8, red, INK, 1.2);
        for (const x of [-32, 32]) { box(c, x - 8, -50, 16, 27, 0.6, '#2c2228', INK, 1.2); for (let i = 1; i < 4; i++) line(c, [x - 8 + i * 4, -50, x - 8 + i * 4, -23], '#8d6a50', 1); for (let i = 1; i < 5; i++) line(c, [x - 8, -50 + i * 5.4, x + 8, -50 + i * 5.4], '#8d6a50', 1); }
        // The dark inside, and the mirror nobody looks into.
        box(c, -16, -56, 32, 41, 0.6, '#1c161d', INK, 1.4); ell(c, 0, -37, 7, 7, '#7e8c94', '#c9a24a', 1.8); ell(c, -2, -39, 2.4, 1.8, '#d6e0e2');
        for (const d of [-1, 1]) { poly(c, [d * 16, -56, d * 8, -56, d * 10.5, -30, d * 16, -26], '#e8e0ca', INK, 1); }
        rope(c, -42, 42, -58, 5, 5);
        // Bell rope and offering box.
        line(c, [0, -60, 0, -28], INK, 4.6); for (let y = -58; y < -28; y += 6) line(c, [0, y, 0, y + 3], y % 12 ? '#b8382e' : '#f1ead8', 3);
        ell(c, 0, -62, 5, 4.6, '#c9a24a', INK, 1.3); line(c, [-3, -60.4, 3, -60.4], INK, 1);
        for (let i = 0; i < 3; i++) box(c, -33 + i * 1.4, -9 + i * 3, 66 - i * 2.8, 5, 1, '#a19e98', INK, 1.1);
        box(c, -25, -23, 50, 22, 1.2, '#7a5240', INK, 1.6); box(c, -28, -26, 56, 6, 1, '#94664e', INK, 1.4); for (let x = -20; x <= 20; x += 5) line(c, [x, -25, x, -21], '#2c2228', 1.8);
        kanji(c, 'mountain', 0, -11, 4.4, '#d9c08a', 1.5);
        kawara(c, 82, 40, -112, -58, ['#4e5a55', '#343d3b', '#76827a']);
        for (const d of [-1, 1]) { limb(c, d * 34, -112, d * 46, -132, 3, dark); limb(c, d * 40, -112, d * 30, -130, 3, dark); }
        for (const x of [-18, 0, 18]) box(c, x - 6, -125, 12, 7, 3, dark, INK, 1.3);
        chochin(c, -30, -52, 1.1, '#e9dcc0'); chochin(c, 30, -52, 1.1, '#e9dcc0');
    }

    // lamp: a stone lantern.
    function lamp(c) {
        const s = '#9a978f', lo = '#75726c', hi = '#bcb9af';
        shadow(c, 10, 3.6, 1, 0);
        smooth(c, [-9, 1, -8, -5, 0, -7, 8, -5, 9, 1, 0, 2.6], s, INK, 1.3);
        poly(c, [-3.6, -5, 3.6, -5, 3, -24, -3, -24], s, INK, 1.4); line(c, [-1.4, -7, -1.2, -22], hi, 1.3); box(c, -4.4, -17, 8.8, 3, 1, lo, INK, 0.9);
        smooth(c, [-9, -24, -6, -29, 6, -29, 9, -24, 0, -22], s, INK, 1.3);
        box(c, -6, -40, 12, 12, 1, s, INK, 1.4); box(c, -3.6, -38, 7.2, 8, 1, '#ffcf7a', INK, 1); line(c, [0, -38, 0, -30], '#8a5a30', 0.9); ell(c, 0, -34, 1.6, 2.6, '#fff4d0');
        c.beginPath(); c.moveTo(-13, -40); c.quadraticCurveTo(-7, -43, -4, -50); c.lineTo(4, -50); c.quadraticCurveTo(7, -43, 13, -40); c.quadraticCurveTo(0, -36.6, -13, -40); c.closePath(); paint(c, season === 3 ? '#e9eeee' : s, INK, 1.4);
        if (season !== 3) smooth(c, [-9, -41.6, -4, -47, 1, -46, -2, -42], '#7f9560');
        smooth(c, [-3, -50, -3.4, -54, 0, -58, 3.4, -54, 3, -50], s, INK, 1.3);
    }

    // fence: links is a bit set of the neighbours it joins: 1 left, 2 right,
    // 4 up, 8 down. Bamboo, tied with black cord.
    function fence(c, links) {
        const rail = (a, b) => { line(c, a.concat(b), INK, 4.6); line(c, a.concat(b), '#a3a066', 2.6); };
        shadow(c, 5, 2, 1, -8);
        if (links & 4) rail([0, -22], [0, -46]);
        for (const y of [-13, -21]) { if (links & 1) rail([0, y], [-17, y]); if (links & 2) rail([0, y], [17, y]); }
        for (const [bit, xs] of [[1, [-13, -7]], [2, [7, 13]]]) if (links & bit) for (const x of xs) { line(c, [x, -7, x, -29], INK, 4.4); line(c, [x, -7, x, -29], '#b6b176', 2.4); line(c, [x - 1.2, -17, x + 1.2, -17], '#7d7a48', 1); }
        line(c, [0, -5, 0, -31], INK, 6.4); line(c, [0, -5, 0, -31], '#8f8d56', 4); line(c, [-1.6, -15, 1.6, -15], '#66642f', 1.1);
        for (const y of [-13, -21]) line(c, [-2.4, y - 1.4, 2.4, y + 1.4], INK, 1.5);
        if (links & 8) rail([0, -9], [0, -2]);
    }
    // umbrella over someone's head: a wagasa of oiled paper. The hand is at
    // (8, -12) when facing down.
    function umbrella(c, color) {
        line(c, [9, -11, 5, -54], INK, 3); line(c, [9, -11, 5, -54], '#8a6a52', 1.4);
        c.beginPath(); c.moveTo(-24, -47); c.quadraticCurveTo(-8, -57, 4, -66); c.quadraticCurveTo(16, -57, 32, -47); c.quadraticCurveTo(4, -39, -24, -47); c.closePath(); paint(c, color, INK, 1.6);
        c.save(); c.clip(); for (let i = -5; i <= 5; i++) line(c, [4, -66, 4 + i * 6, -40], shade(color, 0.72), 0.9);
        line(c, [-24, -50.5, 4, -43, 32, -50.5], '#efe6cf', 2.4); c.restore();
        box(c, 1.6, -69, 4.8, 5, 1.4, '#38343c', INK, 1);
    }

    function wall(c, wood) {
        box(c, -16, -50, 32, 26, 1, wood ? '#8a6a52' : '#5c6670', INK, 1.4);
        if (wood) for (let i = 1; i < 4; i++) line(c, [-16 + i * 8, -49, -16 + i * 8, -26], '#66493a', 1.1);
        else for (let i = 0; i < 4; i++) { line(c, [-12 + i * 8, -49, -12 + i * 8, -26], '#3c444e', 2); ell(c, -12 + i * 8, -25.4, 1.9, 1.9, '#3c444e', INK, 0.6); }
        box(c, -16, -25, 32, 25, 1, wood ? '#7a5a48' : PLASTER[0], INK, 1.4);
        if (wood) { for (let y = -20; y < -2; y += 5) line(c, [-15, y, 15, y], '#513a31', 1.2); box(c, -2, -25, 4, 24, 0.6, TIMBER, INK, 0.8); }
        else { c.fillStyle = TIMBER; c.fillRect(-15.4, -10, 30.8, 9.4); for (let x = -11; x < 15; x += 5) line(c, [x, -9, x, -1], 'rgba(20,12,14,0.5)', 1); }
    }
    function door(c, open) {
        box(c, -16, -49, 32, 49, 1, TIMBER, INK, 1.4);
        if (open) { c.fillStyle = '#1f181d'; c.fillRect(-12, -43, 24, 43); shoji(c, 9, -2, 8, 40, false, 2, 6); return; }
        shoji(c, -6.2, -2, 11, 40, false, 2, 6); shoji(c, 6.2, -2, 11, 40, false, 2, 6);
        ell(c, 2.6, -18, 1, 1.5, INK);
    }
    // bed: a futon.
    function bed(c) {
        shadow(c, 16, 4, 1, 0);
        box(c, -15, -42, 30, 42, 3, '#efe9da', INK, 1.4);
        box(c, -9, -39, 18, 9, 4, '#f8f5ea', '#8f8a86', 1);
        c.beginPath(); c.moveTo(-14.5, -26); c.quadraticCurveTo(0, -30, 14.5, -26); c.lineTo(14.5, -3); c.quadraticCurveTo(0, 1, -14.5, -3); c.closePath(); paint(c, '#3f5578', INK, 1.4);
        c.beginPath(); c.moveTo(-14, -25.6); c.quadraticCurveTo(0, -29.6, 14, -25.6); c.lineTo(14, -20.5); c.quadraticCurveTo(0, -24.4, -14, -20.5); c.closePath(); paint(c, '#efe9da');
        for (const [x, y] of [[-8, -14], [1, -11], [9, -15], [-4, -6], [7, -6]]) for (let k = 0; k < 5; k++) ell(c, x + Math.cos(k * TAU / 5) * 1.6, y + Math.sin(k * TAU / 5) * 1.5, 1.1, 1, '#d8dbe2');
    }
    // chest: a tansu, the chest of drawers with iron fittings.
    function chest(c) {
        shadow(c, 15, 4.5, 1, -1);
        box(c, -14, -29, 28, 28, 1.5, '#7a4a38', INK, 1.6); box(c, -14, -31, 28, 5, 1.2, '#94604a', INK, 1.4);
        for (const y of [-25, -14]) { box(c, -12, y, 24, 10, 0.8, '#8a5742', INK, 1); line(c, [-3.6, y + 5, 0, y + 7.6, 3.6, y + 5], '#2b2730', 1.5); }
        for (const x of [-12.6, 9.6]) for (const y of [-26, -5]) box(c, x, y, 3, 4, 0.4, '#38343c');
        ell(c, 0, -20, 2.4, 2.4, '#38343c'); ell(c, 0, -20, 1, 1, '#c9a24a');
    }
    function homeDoor(c) {
        box(c, -15, -50, 30, 50, 1, TIMBER, INK, 1.5);
        shoji(c, 0, -2, 24, 43, false, 4, 6); c.fillStyle = '#6b4c3f'; c.fillRect(-12, -13, 24, 11); line(c, [0, -45, 0, -2], INK, 1.4);
        box(c, -7, -42, 14, 7, 0.8, '#d8c49c', INK, 0.9); heartShape(c, 0, -38.4, 0.4);
    }
    function roomWindow(c, x, y, w, h, night) {
        shoji(c, x, y, w, h, false, 4, 3);
        c.fillStyle = night ? 'rgba(38,46,86,0.55)' : 'rgba(255,240,190,0.32)'; c.fillRect(x - w / 2, y - h, w, h);
        line(c, [x, y - h, x, y], TIMBER, 1.8);
    }









    function litter(c, v) {
        shadow(c, 9, 3, 0, 1);
        smooth(c, [-8, -1, -6, -8, 1, -9, 5, -4, 2, 1], '#f4efe2', INK, 1.2); line(c, [-4, -5, 0, -4, 1, -7], '#c9bfae', 1);
        smooth(c, [1, 0, 3, -6, 9, -5, 10, 1], v % 2 ? '#8fb7c9' : '#e2a45c', INK, 1.1); line(c, [-9, 1, -5, 2.4, 0, 1.6], '#7fa650', 1.6);
    }
    // trestle: a board being worked on. Feet at the origin.
    function trestle(c) {
        shadow(c, 17, 4.5, 0, 0);
        for (const x of [-10, 10]) { limb(c, x, -13, x - 4, -1, 2, '#9b6a42'); limb(c, x, -13, x + 4, -1, 2, '#9b6a42'); }
        box(c, -19, -17, 38, 5, 1.4, '#e0b27c', INK, 1.4); line(c, [-16, -14.6, 15, -14.6], '#c08e58', 1);
        for (const [x, y] of [[-4, -1], [3, 0.6], [-13, 1], [8, -0.4]]) ell(c, x, y, 1.6, 0.8, '#f0cf9c');
    }
    // heart is 20 wide, centered; full or just the outline.
    function heart(c, full) {
        c.beginPath(); c.moveTo(0, 8.5); c.bezierCurveTo(-15, -2, -8.5, -13, 0, -5.5); c.bezierCurveTo(8.5, -13, 15, -2, 0, 8.5); c.closePath();
        paint(c, full ? '#e4574d' : '#e2cfa8', full ? INK : '#b79c74', 1.7);
        if (full) ell(c, -4.4, -4, 2.2, 1.6, 'rgba(255,255,255,0.75)', null, 0, -0.6);
    }

    // arrowDown points at something; bounce it from outside.
    function arrowDown(c) { poly(c, [0, 0, -9, -11, -3.6, -11, -3.6, -21, 3.6, -21, 3.6, -11, 9, -11], '#ffcf4d', INK, 1.8); }

    // --- The mine ---
    const ORES = {
        38: ['#3a3440', '#5c5563', '#8d8797'], 39: ['#c8703c', '#e8965a', '#ffd0a0'], 40: ['#8fa9bd', '#bdd3e2', '#f2fbff'],
        41: ['#dda32c', '#f8cd55', '#fff3b8'], 42: ['#8a57c0', '#b389e4', '#ecd8ff'], 43: ['#58c4d8', '#a5eef4', '#ffffff'],
    };
    function crystal(c, x, y, h, w, lean, [lo, mid, hi]) {
        c.save(); c.translate(x, y); c.rotate(lean);
        poly(c, [-w, 0, -w, -h * 0.65, 0, -h, w, -h * 0.65, w, 0], mid, INK, 1.4);
        poly(c, [0, -h, w, -h * 0.65, w, 0, w * 0.25, 0, w * 0.2, -h * 0.6], lo); poly(c, [-w * 0.75, -h * 0.1, -w * 0.75, -h * 0.6, -w * 0.25, -h * 0.75, -w * 0.3, -h * 0.1], hi);
        c.restore();
    }
    // ore is a rock with something in it; kind is the tile.
    function ore(c, kind, v) {
        const r = rng(v * 37 + kind), col = ORES[kind];
        shadow(c, 15, 5, 2, -1);
        if (kind >= 42) {
            smooth(c, [-14, -1, -12, -7, 0, -10, 12, -7, 14, -1, 4, 2, -6, 2], '#77737d', INK, 1.8);
            for (const [x, h, w, lean] of [[-8, 15, 3.4, -0.4], [8, 16, 3.6, 0.38], [0, 24, 4.6, 0.02], [4, 11, 3, 0.7]]) crystal(c, x, -5, h + r() * 3, w, lean, col);
            smooth(c, [-12, 0, -8, -5, 0, -4, 7, -6, 12, -1, 4, 2, -5, 2], '#8f8b95', INK, 1.3);
            return;
        }
        const top = -21 + r() * 3;
        poly(c, [-14, -3, -13, -12, -5, top, 5, top + 1, 13, -11, 14.5, -3, 8, 1.5, -8, 1.5], '#7d7983', INK, 2.2);
        poly(c, [-12, -11, -5, top + 1, 4, top + 2, 1, -11, -6, -8], '#a5a1aa'); poly(c, [12, -10.5, 13.4, -3, 7.6, 0.6, 7, -7], '#66626d');
        for (const [x, y, s] of [[-6, -13, 3.6], [3, -15.4, 3], [-8, -5.4, 2.8], [2, -7, 4], [9, -7.6, 2.8]]) {
            const a = x + r() * 2 - 1, b = y + r() * 2 - 1;
            smooth(c, [a - s, b, a - s * 0.4, b - s * 0.9, a + s * 0.8, b - s * 0.7, a + s, b + s * 0.3, a, b + s * 0.8, a - s * 0.8, b + s * 0.6], col[1], INK, 1.1);
            smooth(c, [a, b + s * 0.7, a + s * 0.9, b + s * 0.2, a + s * 0.7, b - s * 0.5, a + s * 0.2, b], col[0]); ell(c, a - s * 0.3, b - s * 0.3, s * 0.28, s * 0.22, col[2]);
        }
    }
    function ladderUp(c) {
        c.fillStyle = 'rgba(255,240,190,0.16)'; c.beginPath(); c.moveTo(-13, -56); c.lineTo(13, -56); c.lineTo(20, 4); c.lineTo(-20, 4); c.closePath(); c.fill();
        shadow(c, 13, 4, 0, 0);
        for (let y = -5; y > -54; y -= 8) { line(c, [-8, y, 8, y], INK, 5); line(c, [-8, y, 8, y], '#c4915c', 2.8); }
        for (const x of [-8.5, 8.5]) { limb(c, x, 0, x * 0.94, -56, 3.4, '#a8713f'); line(c, [x - 0.8, -3, x * 0.94 - 0.8, -54], '#d3a26b', 1); }
    }
    function ladderDown(c) {
        ell(c, 0, -14, 17, 13, '#6b5a52', INK, 1.8); ell(c, 0, -13, 14, 10, '#1d1520', INK, 1.3);
        for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.2; ell(c, Math.cos(a) * 15.6, -14 + Math.sin(a) * 11.8, 3.6, 2.8, i % 2 ? '#a39da3' : '#8c868e', INK, 1.1); }
        for (const x of [-5, 5]) limb(c, x, -9, x, -29, 2.6, '#a8713f');
        for (const y of [-26, -19.5, -13]) { line(c, [-5, y, 5, y], INK, 4); line(c, [-5, y, 5, y], '#d3a26b', 2.2); }
    }
    // mineEntrance, seven tiles wide: a rocky hill with a timbered way in.
    function mineEntrance(c) {
        shadow(c, 112, 12, 0, -4);
        const rockFace = (pts, a, b) => smooth(c, pts, vgrad(c, -130, 0, a, b), INK, 2);
        rockFace([-112, 0, -114, -40, -92, -84, -58, -112, -20, -122, 26, -132, 62, -112, 96, -78, 114, -38, 112, 0, 40, 3, -40, 3], '#a39c9a', '#7a7278');
        smooth(c, [-96, -70, -60, -104, -20, -114, 26, -124, 60, -104, 88, -76, 56, -88, 24, -100, -16, -94, -56, -84], season === 3 ? '#eef4f7' : GRASSES[season].base, season === 3 ? '#b9cbe0' : GRASSES[season].rim, 1.6);
        for (const [x, y, s] of [[-82, -34, 15], [-58, -60, 13], [-88, -10, 12], [76, -44, 15], [54, -70, 12], [90, -14, 12], [-50, -22, 11], [54, -24, 12]]) {
            smooth(c, [x - s, y + s * 0.5, x - s * 0.8, y - s * 0.4, x, y - s * 0.8, x + s, y - s * 0.3, x + s * 0.9, y + s * 0.6, x, y + s * 0.8], '#8d8589', '#625a62', 1.3);
            smooth(c, [x - s * 0.7, y - s * 0.1, x - s * 0.2, y - s * 0.6, x + s * 0.6, y - s * 0.4, x, y], '#bab2ae');
        }
        c.beginPath(); c.moveTo(-27, 0); c.lineTo(-27, -40); c.quadraticCurveTo(-24, -58, 0, -59); c.quadraticCurveTo(24, -58, 27, -40); c.lineTo(27, 0); c.closePath(); paint(c, '#1f1622', INK, 1.6);
        c.fillStyle = vgrad(c, -50, 0, 'rgba(255,190,90,0)', 'rgba(255,176,84,0.35)'); c.fillRect(-26, -44, 52, 44);
        for (const x of [-7, 7]) line(c, [x * 0.55, -30, x, 0], '#8d99aa', 2.2);
        for (const y of [-24, -15, -5]) line(c, [-9 - y * -0.12 + 3, y, 9 + y * -0.12 - 3, y], '#7a5236', 3);
        for (const x of [-29, 29]) { box(c, x - 5, -58, 10, 58, 2, '#a8713f', INK, 1.6); line(c, [x - 1.6, -52, x - 1.6, -6], '#7a5236', 1.2); }
        box(c, -41, -68, 82, 13, 3, '#b98552', INK, 1.7); line(c, [-36, -64, 34, -64], '#d9ab72', 1.8);
        // Sign: crossed pickaxes.
        box(c, -15, -90, 30, 21, 3, '#d3a26b', INK, 1.5);
        for (const d of [-1, 1]) { c.save(); c.translate(0, -79); c.scale(d * 0.62, 0.62); c.rotate(-0.8); c.translate(-7, 0); tool(c, 'pickaxe', 'stone'); c.restore(); }
        for (const x of [-20, 20]) { line(c, [x, -55, x, -49], INK, 1.4); box(c, x - 3.6, -49, 7.2, 9, 2, '#ffdc84', INK, 1.2); }
        // Cart full of ore.
        c.save(); c.translate(62, -2);
        for (const [x, y, k] of [[-9, -25, 39], [1, -28, 41], [10, -25, 40], [-3, -23, 38]]) ell(c, x, y, 6, 5, ORES[k][1], INK, 1.3);
        poly(c, [-18, -23, 18, -23, 14, -5, -14, -5], '#7f8594', INK, 1.7); line(c, [-15, -18, 15, -18], '#a7adbb', 2);
        for (const x of [-9, 9]) { ell(c, x, -3, 4.6, 4.6, '#5a5662', INK, 1.4); ell(c, x, -3, 1.4, 1.4, '#cfd6dc'); }
        c.restore();
    }
    // forge, four tiles wide: the smith's workshop with the furnace in front.
    function forge(c) {
        shadow(c, 70, 9, 2, -2);
        box(c, 30, -124, 20, 62, 1.5, '#5d5a5e', INK, 1.6); box(c, 27, -128, 26, 7, 1.5, '#75726f', INK, 1.4);
        for (const y of [-112, -101]) line(c, [32, y, 48, y], '#454248', 1.2);
        box(c, -58, -62, 116, 60, 1, vgrad(c, -62, 0, '#5c4a44', '#433631'), INK, 1.6);
        for (let x = -51; x < 58; x += 7) line(c, [x, -60, x, -4], 'rgba(20,12,14,0.45)', 1.1);
        for (const x of [-56, -33, 12, 56]) box(c, x - 2.5, -60, 5, 58, 0.6, '#2f2527', INK, 1);
        // Furnace of clay and river stones.
        c.beginPath(); c.moveTo(18, -2); c.lineTo(20, -32); c.quadraticCurveTo(24, -50, 39, -51); c.quadraticCurveTo(54, -50, 58, -32); c.lineTo(60, -2); c.closePath(); paint(c, '#8b7c6c', INK, 1.7);
        for (const [x, y, s] of [[24, -10, 4], [55, -12, 4.4], [25, -24, 3.6], [54, -26, 3.8], [30, -42, 3.6], [47, -43, 4]]) ell(c, x, y, s, s * 0.8, '#a39d92', '#5f574f', 1);
        c.beginPath(); c.moveTo(28, -7); c.lineTo(28, -24); c.quadraticCurveTo(30, -35, 39, -35); c.quadraticCurveTo(48, -35, 50, -24); c.lineTo(50, -7); c.closePath(); paint(c, '#2a1518', INK, 1.5);
        smooth(c, [30, -7, 32, -19, 35, -13, 39, -29, 43, -14, 46, -21, 48, -7], '#e8702e'); smooth(c, [34, -7, 36, -14, 39, -21, 42, -12, 44, -7], '#ffd75e');
        box(c, 24, -8, 30, 7, 1.5, '#5f5a58', INK, 1.4);
        for (const [x, k, t] of [[-45, 'pickaxe', 'copper'], [5, 'axe', 'iron']]) { c.save(); c.translate(x, -36); c.rotate(Math.PI / 2 - 0.12); c.scale(0.82, 0.82); tool(c, k, t); c.restore(); }
        slide(c, -16, 27, 42, true); noren(c, -16, -46, 30, 14, '#7c2f2c', 'fire');
        kawara(c, 74, 54, -98, -56, TILES.slate);
        chochin(c, -46, -52, 0.95, '#b8382e', true);
    }
    // forgeFire is the moving part: smoke and sparks.
    function forgeFire(c, t) {
        for (let i = 0; i < 4; i++) { const k = (t * 0.22 + i / 4) % 1; c.globalAlpha = (1 - k) * 0.42; ell(c, 41 + Math.sin(t * 0.7 + i * 2) * 5 + k * 16, -130 - k * 46, 6 + k * 11, 5 + k * 9, '#e4e0e4'); }
        for (let i = 0; i < 5; i++) { const k = (t * 0.8 + i * 0.2) % 1; c.globalAlpha = 1 - k; ell(c, 39 + Math.sin(i * 9 + t) * 9 * k, -16 - k * 22, 1.3, 1.3, i % 2 ? '#ffe28a' : '#ff9d4a'); }
        c.globalAlpha = 1;
    }

    // --- Fishing ---
    // Each fish: body, back and fin colors, half length, half height, marks.
    const FISH = {
        34: { body: '#dfe7ec', back: '#8fa7b5', fin: '#e0705a', len: 10, h: 4.6 },
        35: { body: '#d9b8b4', back: '#8f7f8c', fin: '#b07f86', len: 11, h: 7, marks: 'bars' },
        36: { body: '#b59a68', back: '#6e5836', fin: '#8a6f45', len: 13, h: 5, marks: 'spots' },
        37: { body: '#e9d3b4', back: '#6f8f63', fin: '#c98a5a', len: 12.5, h: 5.2, marks: 'trout' },
        38: { body: '#f0cf56', back: '#8aa040', fin: '#e0623a', len: 12.5, h: 6.6, marks: 'bars' },
        39: { body: '#dfe0dc', back: '#8a8f98', fin: '#777d88', len: 14, h: 4.8, marks: 'spots', whiskers: true },
        41: { body: '#ffd34e', back: '#d9932a', fin: '#ee7a2c', len: 14, h: 6.4, marks: 'scales' },
    };
    function fish(c, id) {
        if (id === 40) { // eel
            c.beginPath(); c.moveTo(-13, 6); c.bezierCurveTo(-8, -12, -2, -6, 0, 1); c.bezierCurveTo(2, 9, 8, 9, 11, -5);
            c.strokeStyle = INK; c.lineWidth = 8.6; c.stroke(); c.strokeStyle = '#5d6b52'; c.lineWidth = 6; c.stroke();
            c.save(); c.translate(-0.8, -1.4); c.strokeStyle = '#94a37a'; c.lineWidth = 1.6; c.stroke(); c.restore();
            ell(c, 11.4, -7, 4.6, 4.2, '#5d6b52', INK, 1.3); ell(c, 12.8, -8, 1.2, 1.3, '#f3cf6a', INK, 0.7); return;
        }
        const f = FISH[id], L = f.len, H = f.h;
        smooth(c, [-L + 3, 0, -L - 3, -H * 1.1, -L - 2, 0, -L - 3, H * 1.1], f.fin, INK, 1.3); poly(c, [-L + 4, -1.5, -L - 2.4, -H, -L - 0.5, 0, -L - 2.4, H, -L + 4, 1.5], f.fin);
        smooth(c, [-L * 0.3, -H * 0.8, -L * 0.2, -H * 1.7, L * 0.35, -H * 1.35, L * 0.4, -H * 0.7], f.fin, INK, 1.3);
        c.beginPath(); c.moveTo(-L + 2, 0); c.quadraticCurveTo(-L * 0.2, -H * 1.75, L, -0.6); c.quadraticCurveTo(L * 0.7, H * 1.2, 0, H); c.quadraticCurveTo(-L * 0.5, H * 0.9, -L + 2, 0); c.closePath(); paint(c, f.body, INK, 1.5);
        c.save(); c.clip();
        c.beginPath(); c.moveTo(-L - 2, -H * 2); c.lineTo(L + 2, -H * 2); c.lineTo(L + 2, -H * 0.4); c.quadraticCurveTo(0, -H * 0.05, -L - 2, -H * 0.1); c.closePath(); c.fillStyle = f.back; c.fill();
        if (f.marks === 'bars') for (const x of [-5, 0, 5]) line(c, [x, -H * 1.2, x - 0.6, H * 0.3], 'rgba(50,34,40,0.55)', 2);
        if (f.marks === 'spots') for (let i = 0; i < 14; i++) ell(c, -L + 4 + hash(i, id, 1) * (L * 1.5), -H * 0.7 + hash(i, id, 2) * H * 1.4, 1.1, 1, '#4b3b34');
        if (f.marks === 'trout') { line(c, [-L, 0.4, L * 0.5, 0], '#e58a86', 1.8); for (let i = 0; i < 9; i++) ell(c, -L + 4 + i * 2, -H * 0.5 - (i % 2), 0.8, 0.8, '#3d4a35'); }
        if (f.marks === 'scales') for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(-7 + i % 4 * 4, -2 + (i / 4 | 0) * 3 - i % 4 % 2, 2, -1, 1.3); c.strokeStyle = '#c9811f'; c.lineWidth = 0.9; c.stroke(); }
        c.restore();
        line(c, [L * 0.42, -H * 0.5, L * 0.3, 0, L * 0.42, H * 0.5], 'rgba(60,34,40,0.55)', 1.1);
        smooth(c, [L * 0.2, H * 0.1, -L * 0.15, H * 0.1, -L * 0.2, H * 0.6], f.fin, INK, 0.9);
        ell(c, L * 0.66, -H * 0.28, 1.7, 1.7, '#fff', INK, 0.8); ell(c, L * 0.7, -H * 0.26, 0.9, 1, '#33262b');
        if (f.whiskers) { line(c, [L - 1, 0.6, L + 2, 2, L + 1, 6], INK, 1); line(c, [L - 2, 1.4, L - 1, 4, L - 4, 7], INK, 1); }
    }
    // bobber floats at the end of a line; dip pulls it under.
    function bobber(c, t, dip) {
        const k = (t * (dip ? 2.2 : 0.55)) % 1;
        c.globalAlpha = 1 - k; ell(c, 0, 0, 4 + k * (dip ? 15 : 9), 1.8 + k * (dip ? 6 : 3.6), null, 'rgba(240,250,255,0.95)', 1.4); c.globalAlpha = 1;
        const y = dip ? 2.4 : Math.sin(t * 3) * 0.7;
        c.save(); c.beginPath(); c.rect(-9, -16, 18, 17); c.clip(); c.translate(0, y);
        ell(c, 0, -2.6, 3.4, 3.8, '#fff6e4', INK, 1.1); c.beginPath(); c.ellipse(0, -2.8, 3.4, 3.7, 0, Math.PI, 0); c.closePath(); paint(c, '#d8473f', INK, 1.1); line(c, [0, -6.4, 0, -9], INK, 1.4);
        c.restore();
    }

    // Wooden sign for a plot on sale.
    function saleSign(c) {
        shadow(c, 9, 3, 1, 0);
        limb(c, 0, 0, 0, -17, 2.6, '#8d5c36');
        c.save(); c.translate(0, -19); c.rotate(-0.05);
        box(c, -12, -8, 24, 14, 2.5, '#d3a26b', INK, 1.4); line(c, [-9, -1, 9, -1], '#b3834f', 0.8);
        ell(c, 0, -1, 4.6, 4.6, '#f3cf6a', INK, 1.1); line(c, [0, -3.6, 0, 1.6], '#a8702a', 1.5);
        c.restore();
    }

    // =====================================================================
    // People
    // =====================================================================
    // look: { skin, hair, style, shirt, pants, boots, girl, outfit, hat, accent,
    //         dress, coat, apron, glasses, beard, scarf }
    // pose: { dir: 'down'|'up'|'left'|'right', t: walk phase, moving, idle: seconds, swing: 0..1, tool, seated }
    function human(c, look, pose) {
        const dir = pose.dir || 'down', side = dir === 'left' || dir === 'right', back = dir === 'up';
        const s = pose.moving ? Math.sin(pose.t) : 0, co = pose.moving ? Math.cos(pose.t) : 0;
        const bob = pose.moving ? -Math.abs(co) * 1.5 : Math.sin((pose.idle || 0) * 2.2) * 0.45;
        c.save(); c.lineCap = c.lineJoin = 'round';
        if (!pose.seated && !pose.asleep) shadow(c, 11, 4, 0, 0);
        if (dir === 'left') c.scale(-1, 1);
        const skirt = look.outfit === 'dress', boots = look.boots || (skirt || look.dress ? '#e6dfcf' : '#574338');
        const pants = skirt ? look.skin : look.pants || '#5d6c94';

        const leg = (x, fx, lift, dark) => {
            limb(c, x, -11, x + fx, -3.4 - lift, 4.6, dark ? shade(pants, 0.8) : pants);
            ell(c, x + fx + (side ? 1.1 : 0), -1.9 - lift, side ? 4 : 3.4, 2.5, boots, INK, 1.2);
        };
        if (!pose.seated) {
            if (side) { leg(-0.6, -s * 5, Math.max(0, co) * 2.4, true); leg(0.6, s * 5, Math.max(0, -co) * 2.4); }
            else { leg(-3.9, 0, Math.max(0, s) * 3.2); leg(3.9, 0, Math.max(0, -s) * 3.2); }
        }
        c.translate(0, bob);
        const shirt = look.coat || look.shirt, sleeve = look.coat || look.shirt;
        const hand = (x, y) => ell(c, x, y, 2.5, 2.4, look.skin, INK, 1.1);
        const arm = (x, dx, dy) => { hand(x + dx * 1.15, -11 + dy); limb(c, x, -20.5, x + dx, -13.4 + dy, 4.2, sleeve); smooth(c, [x - 2.4, -19, x + 2.4, -19, x + dx + 3.8, -13 + dy, x + dx + 3.4, -10.4 + dy, x + dx - 3.4, -10.4 + dy, x + dx - 3.8, -13 + dy], sleeve, INK, 1.1); line(c, [x + dx - 3, -11.4 + dy, x + dx + 3, -11.4 + dy], 'rgba(255,248,230,0.4)', 1); };
        // The tool swings from over the shoulder down in front.
        const swinging = pose.swing !== undefined;
        const toolArm = (x) => {
            const e = pose.swing < 0.35 ? pose.swing / 0.35 : 1 - (pose.swing - 0.35) / 0.65;
            const a = -2.5 + e * 2.6;
            c.save(); c.translate(x, -20); c.rotate(a);
            limb(c, 0, 0, 8.5, 0, 3.8, sleeve);
            c.translate(10, 0); c.rotate(0.5); tool(c, pose.tool || 'hand', pose.tier); hand(0, 0);
            c.restore();
        };
        if (side) { if (!swinging) arm(-0.5, -s * 5.5 - 0.5, 0); }
        else if (back && swinging) toolArm(7);

        // Body.
        c.beginPath();
        const long = look.dress || skirt, hem = long ? -3 : -8, hw = long ? (side ? 7.6 : 9.2) : side ? 6.6 : 8.2, sw = side ? 5 : 6.8;
        c.moveTo(-sw, -23); c.quadraticCurveTo(-hw * 0.95, -16, -hw, hem); c.quadraticCurveTo(0, hem + 2.4, hw, hem);
        c.quadraticCurveTo(hw * 0.95, -16, sw, -23); c.quadraticCurveTo(0, -25.5, -sw, -23); c.closePath();
        paint(c, shirt, INK, 1.4);
        c.save(); c.clip();
        c.fillStyle = 'rgba(60,34,60,0.17)'; c.fillRect(side ? 1.6 : 3.4, -26, 12, 26);
        const second = look.pants;
        // The collar crosses left over right; a sash holds it together.
        const collar = (color) => { if (back) line(c, [-4, -24.6, 0, -23, 4, -24.6], color, 2.4); else if (side) line(c, [2, -26, 6.4, -17], color, 2.2); else { line(c, [4.8, -26, -2.4, -15.4], color, 2.3); line(c, [-4.8, -26, 3.4, -14], shade('#efe6cf', 0.72), 3.1); line(c, [-4.8, -26, 3.4, -14], color, 2.3); } };
        const obi = (y, h, color) => { c.fillStyle = color; c.fillRect(-12, y, 24, h); line(c, [-12, y, 12, y], 'rgba(20,14,22,0.5)', 0.8); line(c, [-12, y + h, 12, y + h], 'rgba(20,14,22,0.5)', 0.8); };
        if (look.outfit === 'overalls') { // work clothes under an apron
            collar('#efe6cf'); c.fillStyle = second || '#46547a';
            if (!back) c.fillRect(side ? -1 : -6.4, -13.6, side ? 10 : 12.8, 12);
            obi(-15.6, 3, shade(second || '#46547a', 0.72)); if (!back) line(c, [side ? 0 : -5.4, -7, 5.4, -7], '#efe6cf', 1.5);
        } else if (long) {
            for (const [x, y] of [[-6, -6.4], [5.6, -8], [1, -5], [-2, -9]]) for (let k = 0; k < 5; k++) ell(c, x + Math.cos(k * TAU / 5) * 1.3, y + Math.sin(k * TAU / 5) * 1.2, 0.9, 0.8, 'rgba(255,246,228,0.6)');
            collar('#efe6cf'); obi(-17.4, 5.4, second || look.scarf || '#c9a24a'); line(c, [-12, -14.7, 12, -14.7], 'rgba(255,246,228,0.75)', 1.1);
        } else if (look.outfit === 'vest') { // haori, worn open
            collar('#efe6cf'); obi(-14.6, 3, INK);
            if (back) { c.fillStyle = second; c.fillRect(-12, -26, 24, 24); ell(c, 0, -20, 2, 2, '#efe6cf'); }
            else if (side) box(c, -9, -26, 11, 24, 1, second);
            else { for (const d of [-1, 1]) { poly(c, [d * 2.8, -26, d * 12, -26, d * 12, -4, d * 4, -4], second); line(c, [d * 2.8, -26, d * 4, -4], 'rgba(20,14,22,0.45)', 0.9); } line(c, [-3.4, -17, 0, -15.6, 3.4, -17], '#efe6cf', 1.1); }
        } else { collar('#efe6cf'); obi(-13, 3.2, second || '#46547a'); }
        if (look.apron && !back) { box(c, -5.2, -19, side ? 13 : 10.4, 18, 2.5, look.apron, 'rgba(74,50,48,0.5)', 0.9); }
        if (look.coat && !back) { poly(c, side ? [3, -25, 7, -25, 7, -2, 4, -2] : [-2.6, -25, 2.6, -25, 1.6, -2, -1.6, -2], look.shirt); if (!side) line(c, [0, -20, 0, -4], INK, 0.8); }
        c.restore();
        // The bow of the sash, seen from behind.
        if (long && back) { const o = second || look.scarf || '#c9a24a'; box(c, -5, -19.6, 10, 8.6, 1.6, o, INK, 1.2); line(c, [-5, -15.4, 5, -15.4], 'rgba(255,246,228,0.75)', 1.3); for (const d of [-1, 1]) poly(c, [d * 1, -11.4, d * 4.6, -11.4, d * 5.4, -5.6, d * 2, -6.4], o, INK, 1); }
        if (look.scarf) { line(c, [-5, -23, 0, -20.6, 5, -23], INK, 5.2); line(c, [-5, -23, 0, -20.6, 5, -23], look.scarf, 3.2); }

        if (side) { swinging ? toolArm(1) : arm(0.5, s * 5.5 + 0.5, 0); }
        else {
            arm(-8, -1.4, -s * 2);
            if (!swinging) arm(8, 1.4, s * 2); else if (!back) toolArm(7);
        }

        // Head.
        c.translate(0, -32.4);
        const hair = look.hair, hat = look.hat, accent = look.accent || '#c65b4e';
        const covers = hat === 'straw' || hat === 'beanie';
        const st = covers && look.style === 'spiky' ? 'short' : look.style || 'short';
        const down = st === 'long' ? 14 : st === 'bob' ? 11 : st === 'buzz' ? 5 : 8; // nape, from behind
        if (!back) {
            if (st === 'bob') smooth(c, side ? [-11, -7, -2, -11.6, 3, 0, -1, 8.6, -8, 10, -13, 7] : [-12, -7, 0, -12, 12, -7, 13.4, 6, 8, 10, -8, 10, -13.4, 6], hair, INK, 1.4);
            if (st === 'ponytail') {
                smooth(c, side ? [-6, -8, -13, -10, -19, -3, -18, 9, -14, 12, -13, 3, -9, 0] : [6, -9, 13, -10, 18, -3, 16.6, 9, 12.6, 12, 12, 3, 8, 0], hair, INK, 1.4);
                ell(c, side ? -11 : 10.8, -7.4, 2.3, 2.3, accent, INK, 1);
            }
            if (st === 'braids') for (const d of side ? [-1] : [-1, 1]) {
                const x = side ? -8 : d * 11.4;
                for (const [dy, r] of [[4, 3.7], [8.6, 3.4], [12.8, 3]]) ell(c, x + d * dy * 0.12, dy, r, r * 0.9, hair, INK, 1.3);
                ell(c, x + d * 1.9, 16, 2, 1.8, accent, INK, 1);
            }
        }
        if (st === 'long' && !back) smooth(c, side ? [-10, -7, 0, -11, 3, 0, -3, 12, -10, 13, -12, 4] : [-12, -6, 0, -12, 12, -6, 12.5, 6, 9, 13, 5, 9, -5, 9, -9, 13, -12.5, 6], hair, INK, 1.4);
        if (st === 'curly' && !back) for (const [x, y, r] of side ? [[-7, -5, 6], [-9, 2, 5], [-5, 6, 4]] : [[-10, -3, 5.5], [10, -3, 5.5], [-9.5, 4, 4.5], [9.5, 4, 4.5]]) ell(c, x, y, r, r, hair, INK, 1.4);
        if (!side) for (const x of [-9.8, 9.8]) ell(c, x, 1, 2.2, 2.7, look.skin, INK, 1.2);
        ell(c, 0, 0, side ? 9.6 : 10.2, 9.7, look.skin, INK, 1.4);
        if (!back && !look.noface) {
            const ex = side ? [4.4] : [-4, 4];
            const blink = pose.asleep || ((pose.idle || 0) % 3.7) < 0.12;
            for (const x of ex) {
                if (blink) line(c, [x - 1.6, 1.4, x + 1.6, 1.4], INK, 1.2);
                else { ell(c, x, 1.2, 1.6, 2.3, '#3b2a2e'); ell(c, x - 0.5, 0.3, 0.6, 0.75, '#fff'); }
                // Girls have lashes, boys have brows.
                const o = side || x > 0 ? 1 : -1;
                if (look.girl) { line(c, [x + o * 1.2, 0, x + o * 3.1, -0.5], INK, 0.95); line(c, [x + o * 1.5, 1.2, x + o * 3.3, 1.2], INK, 0.85); }
                else if (look.girl === false) line(c, [x - 1.9, -3 - o * 0.25, x + 1.9, -3 + o * 0.25], shade(hair, 0.75), 1.3);
            }
            for (const x of side ? [3] : [-6.4, 6.4]) ell(c, x, 4.6, 2, 1.2, 'rgba(232,112,96,0.36)');
            if (side) { ell(c, 9.4, 2.4, 1.5, 1.3, look.skin, INK, 1); ell(c, 8.2, 2.4, 1.6, 1.4, look.skin); line(c, [5.4, 6, 7.2, 5.6], INK, 1); }
            else line(c, [-1.8, 5.6, 0, 6.9, 1.8, 5.6], INK, 1.1);
            if (look.glasses) { for (const x of ex) ell(c, x, 1.2, 3.2, 3.2, 'rgba(255,255,255,0.25)', '#6b5a50', 1); if (!side) line(c, [-0.9, 1, 0.9, 1], '#6b5a50', 1); }
            if (look.beard) smooth(c, side ? [1, 4, 9, 4.4, 8, 10, 1, 12, -4, 8] : [-8, 3.6, 0, 4.4, 8, 3.6, 6, 11, 0, 13.6, -6, 11], look.beard, INK, 1.1);
        }
        // Hair on top.
        if (back) {
            if (st === 'curly') { for (const [x, y, r] of [[-7, 2, 6], [7, 2, 6], [0, 4, 7], [-6, -6, 6], [6, -6, 6], [0, -8, 6]]) ell(c, x, y, r, r, hair, INK, 1.2); ell(c, 0, -1, 9, 8, hair); }
            else if (st === 'spiky') poly(c, [-10.8, 4, -12.8, -5, -9.4, -7, -10.4, -13, -4.6, -10.6, -1, -15.6, 3, -11, 8, -14, 8.8, -8, 12.8, -5, 10.8, 4, 6, 8, 2, 6.4, -2, 8, -6, 7], hair, INK, 1.4);
            else smooth(c, [-10.8, -4, -7, -11.6, 7, -11.6, 10.8, -4, 10.8, down - 3, 5, down, -5, down, -10.8, down - 3], hair, INK, 1.4);
            if (st === 'ponytail') { smooth(c, [-3, -7, 3, -7, 5, 4, 2.4, 15, -2.4, 15, -5, 4], hair, INK, 1.4); ell(c, 0, -6, 3, 2.2, accent, INK, 1); }
            if (st === 'braids') for (const d of [-1, 1]) { for (const [dy, r] of [[5, 3.8], [9.6, 3.5], [13.6, 3]]) ell(c, d * (7 + dy * 0.1), dy, r, r * 0.9, hair, INK, 1.3); ell(c, d * 8.8, 16.8, 2, 1.8, accent, INK, 1); }
        } else if (st === 'curly') {
            for (const [x, y, r] of side ? [[-5, -8, 5], [2, -9, 5], [6, -6, 3.4]] : [[-7, -7, 5], [0, -9.4, 5.4], [7, -7, 5]]) ell(c, x, y, r, r, hair, INK, 1.2);
            smooth(c, [-7, -9, 0, -11, 7, -9, 5, -5, 0, -6, -5, -5], hair);
        } else if (st === 'spiky') {
            poly(c, side ? [-9.6, 5, -13, 0, -10.6, -3, -13.4, -9, -7.4, -8.8, -6, -14.8, -1, -11.2, 4, -14.6, 6, -10.2, 11.6, -9.6, 9.6, -4, 4.6, -5, 1, -2.6, -3.2, 1.2, -5, 5.6]
                : [-11, 1, -12.6, -6, -9.2, -7.4, -10.2, -13, -4.6, -10.8, -1, -15.6, 3, -11.2, 8, -14, 8.8, -8.2, 12.6, -6.4, 11, 1, 8.6, -3, 5, -5, 1, -2.8, -3, -5, -6, -3, -8.8, -2], hair, INK, 1.4);
        } else if (st === 'buzz') {
            smooth(c, side ? [-10.2, 3, -10.8, -5, -5, -11, 3, -11.2, 9.4, -6.4, 5, -6, 0, -5.2, -4, -1, -6, 3] : [-10.8, -1, -9.4, -9, 0, -11.6, 9.4, -9, 10.8, -1, 8.4, -5, 0, -6.8, -8.4, -5], hair, INK, 1.3);
        } else if (side) {
            smooth(c, [-10.4, 5, -11, -5, -6, -11.4, 3, -11.6, 10, -7, 9, -3.4, 4, -4.6, 0, -2.6, -3.4, 1.4, -5, 6], hair, INK, 1.4);
        } else {
            smooth(c, [-11, 2, -11, -6, -6, -11.6, 4, -12, 11, -6, 11, 2, 9, -1.8, 7, -5, 1, -4, -4, -3, -8, -3.4, -9.4, 0], hair, INK, 1.4);
            line(c, [-6, -8.6, -1, -10, 3, -8.8], 'rgba(255,255,255,0.25)', 1.6);
        }
        if (st === 'bun' && !covers) ell(c, side ? -7 : 0, -12.6, 5, 4.4, hair, INK, 1.4);
        if (st === 'bun' && covers && !(side ? false : !back)) ell(c, side ? -10.6 : 0, 5, 4.6, 4.2, hair, INK, 1.4);
        const dome = (y, h, w, color) => {
            c.beginPath(); c.moveTo(-w, y); c.quadraticCurveTo(-w, y - h, 0, y - h); c.quadraticCurveTo(w, y - h, w, y); c.quadraticCurveTo(0, y + 3, -w, y); c.closePath(); paint(c, color, INK, 1.5);
        };
        if (hat === 'straw') { // kasa, the wide cone of woven straw
            c.beginPath(); c.moveTo(-18, -2.6); c.quadraticCurveTo(-7, -9, -1.4, -17.4); c.lineTo(1.4, -17.4); c.quadraticCurveTo(7, -9, 18, -2.6); c.quadraticCurveTo(0, back ? 3.4 : 0.8, -18, -2.6); c.closePath(); paint(c, '#cdb581', INK, 1.5);
            for (const y of [-13, -9, -5.4]) { const w = (y + 18) * 1.18; line(c, [-w, y + 1, 0, y + 3, w, y + 1], 'rgba(112,88,48,0.55)', 1); }
            line(c, [-10, -6.4, -2, -14.6], 'rgba(255,246,214,0.6)', 1.6); line(c, [-9, -1, 0, 1, 9, -1], accent, 1.8);
        } else if (hat === 'cap') { // hachimaki, a twisted headband
            line(c, [-10.6, -5.4, 0, -3.2, 10.6, -5.4], INK, 5.4); line(c, [-10.6, -5.4, 0, -3.2, 10.6, -5.4], '#f4eedd', 3.4);
            for (const x of [-7, -2.6, 2.6, 7]) line(c, [x - 1, -3.4 - Math.abs(x) * 0.14, x + 1, -5.6 - Math.abs(x) * 0.14], accent, 1.5);
            const kx = side ? -10.6 : back ? 0 : 9.6, ky = back ? -4 : -6; for (const d of [-1, 1]) smooth(c, [kx, ky, kx + 3 * d - 1.4, ky - 5, kx + 5 * d - 1, ky - 1], '#f4eedd', INK, 1);
        } else if (hat === 'beanie') { // a cotton cloth tied over the hair
            dome(-4.4, 11, 11, accent);
            for (const [x, y] of [[-6, -9], [0, -12], [6, -9], [-1.6, -7]]) ell(c, x, y, 1.1, 1, '#f4eedd');
            line(c, [-10.8, -5, 0, -2.4, 10.8, -5], shade(accent, 0.75), 2.2);
            if (back || side) for (const d of [-1, 1]) smooth(c, [side ? -10 : 0, -3, (side ? -13 : 0) + d * 3, 3, (side ? -12 : 0) + d * 5.4, 1], accent, INK, 1);
        } else if (hat === 'bow') { // kanzashi: a ribbon with hanging petals
            const x = side ? -3 : back ? 0 : 7, y = back ? -8 : -10.6;
            for (const d of [-1, 1]) smooth(c, [x, y, x + d * 3.6, y - 4.4, x + d * 7, y - 3, x + d * 6.6, y + 2.6, x + d * 3.4, y + 2.6], accent, INK, 1.2);
            ell(c, x, y, 1.9, 2, '#e2b24e', INK, 1); for (const d of [0, 2.6]) { line(c, [x + 3 + d, y + 1, x + 3.4 + d, y + 9], '#e2b24e', 0.8); ell(c, x + 3.4 + d, y + 9.6, 1.3, 1.5, '#f6dfe2', INK, 0.6); }
        } else if (hat === 'flowers') {
            const n = 5;
            for (let i = 0; i < n; i++) {
                const a = (i / (n - 1) - 0.5) * 2, x = a * 9.4, y = -10.4 + a * a * 4.4;
                ell(c, x + 2.4, y + 0.6, 2, 1.2, '#6fa04a', null, 0, 0.6);
                for (let k = 0; k < 5; k++) ell(c, x + Math.cos(k * TAU / 5) * 1.9, y + Math.sin(k * TAU / 5) * 1.8, 1.6, 1.5, i % 2 ? '#fff6e4' : accent);
                ell(c, x, y, 1.2, 1.1, '#f1bf45');
            }
        }
        c.restore();
    }

    const TIER = { wood: ['#c48a4c', '#8a5930'], stone: ['#b9b6b8', '#7c7983'], copper: ['#e2935c', '#a65a30'], iron: ['#dfe9f1', '#8d9fb2'], gold: ['#f8d05a', '#c08a26'] };
    // tool is held at the origin, pointing along +x.
    function tool(c, kind, tier) {
        const [a, b] = TIER[tier] || TIER.wood;
        if (kind === 'hand') return;
        if (kind === 'rod') { limb(c, -5, 0, 5, 0, 2.6, '#7a4f34'); line(c, [4, 0, 28, -1], INK, 2.8); line(c, [4, 0, 28, -1], '#d3a26b', 1.3); ell(c, 6, 2.4, 2.4, 2.4, '#8d99aa', INK, 1); return; }
        if (kind === 'sword') {
            limb(c, -4, 0, 1, 0, 2.2, '#7a4f34');
            poly(c, [3, -2.3, 19, -1.9, 23, 0, 19, 1.9, 3, 2.3], a, INK, 1.2); line(c, [4, 0, 19, 0], b, 0.9);
            box(c, 1, -4.6, 2.8, 9.2, 1.2, '#e2b24e', INK, 1.1);
            return;
        }
        if (kind === 'can') { // held out by the handle, spout down
            c.rotate(0.5); c.translate(5, 5);
            line(c, [-5, -2, -2, -9, 5, -8, 6, -2], INK, 3.4); line(c, [-5, -2, -2, -9, 5, -8, 6, -2], '#8fb0bd', 1.5);
            line(c, [5, 3, 14, -2], INK, 4.4); line(c, [5, 3, 14, -2], '#8fb0bd', 2.4); ell(c, 14.6, -2.4, 1.6, 3.2, '#6f97a8', INK, 1.1, -0.5);
            box(c, -7, -3, 13, 11, 2.5, '#6f97a8', INK, 1.4); box(c, -5, -1, 3, 7, 1, '#a9c8d2');
            return;
        }
        limb(c, -5, 0, 16, 0, 2.3, '#9b6a42');
        if (kind === 'hammer') { box(c, 11, -5.5, 6.5, 11, 1.5, '#8d93a3', INK, 1.3); line(c, [12.8, -4, 12.8, 4], '#c9ced8', 1); }
        else if (kind === 'axe') { smooth(c, [11, -1, 12, -9, 19, -10, 21, -3, 18.6, 1.5, 12, 1.5], a, INK, 1.3); line(c, [19.4, -9, 20.4, -4, 18.6, 0.8], '#fff', 1); }
        else if (kind === 'pickaxe') { smooth(c, [13, 0, 11, -8, 6, -13, 14, -10.5, 18.4, -3, 18.4, 3, 14, 10.5, 6, 13, 11, 8], a, INK, 1.3); line(c, [16, -5, 17, 0, 16, 5], b, 1.1); }
    }

    // A player's look travels as a short code: one base-36 digit per field, in
    // LOOK_FIELDS order. The server checks the sizes (internal/game/look.go):
    // only append options, and change both sides together.
    const CLOTHES = ['#4a6f96', '#b5493c', '#64865a', '#cf9540', '#77659c', '#4b8683', '#cf8a9c', '#e9e0ca', '#343f63', '#8c3347', '#7a5d46', '#4a464f'];
    const LOOK = {
        body: ['boy', 'girl'],
        skin: ['#f9dfc6', '#f3c9a2', '#e2ab80', '#c98d63', '#a56c48', '#7c4e36'],
        style: ['short', 'spiky', 'curly', 'buzz', 'long', 'ponytail', 'braids', 'bun', 'bob'],
        hair: ['#3a2b2e', '#5a3a2a', '#8a5432', '#c98a3f', '#eec56a', '#b5472f', '#e8824a', '#cfc6c4', '#7d64ab', '#4f9aa8'],
        outfit: ['shirt', 'overalls', 'dress', 'vest'],
        shirt: CLOTHES,
        pants: ['#46547a', '#6b5344', '#50695e', '#3b3742', '#8f5a42', '#a33d33', '#ddd0b4', '#77659c'],
        hat: ['none', 'straw', 'cap', 'beanie', 'bow', 'flowers'],
        accent: CLOTHES,
    };
    const LOOK_FIELDS = Object.keys(LOOK);
    const lookCache = new Map();
    // decodeLook turns a code into the look that human() draws.
    function decodeLook(code) {
        code = String(code || '');
        let look = lookCache.get(code);
        if (!look) {
            look = {};
            LOOK_FIELDS.forEach((f, i) => { look[f] = LOOK[f][parseInt(code[i], 36)] || LOOK[f][0]; });
            look.girl = look.body === 'girl';
            lookCache.set(code, look);
        }
        return look;
    }
    const NPC_LOOKS = [
        { skin: '#e8b890', hair: '#e6dfd4', shirt: '#4d3f66', style: 'bun', dress: true, scarf: '#c9a24a', girl: true, hat: 'bow', accent: '#a33d33' },
        { skin: '#f3c9a2', hair: '#3b2526', shirt: '#4e6b4a', style: 'bun', dress: true, apron: '#efe6cf', girl: true },
        { skin: '#d9a67c', hair: '#5d5450', shirt: '#46606e', coat: '#f1ecdf', style: 'short', glasses: true, beard: '#6d625c' },
        { skin: '#c98d63', hair: '#2b2224', shirt: '#8f5a2e', pants: '#3b3742', style: 'short', beard: '#2b2224', outfit: 'overalls', hat: 'cap', accent: '#46547a' },
        { skin: '#f0c49c', hair: '#bdb5ac', shirt: '#a05a6c', style: 'bun', dress: true, apron: '#93ab74', scarf: '#64865a', girl: true, hat: 'beanie', accent: '#64865a' },
        { skin: '#c68f66', hair: '#e9e3d8', shirt: '#5d6c7c', pants: '#46547a', outfit: 'vest', style: 'short', beard: '#e9e3d8', hat: 'straw', accent: '#46547a' },
        { skin: '#a56c48', hair: '#241a1e', shirt: '#7c2f34', pants: '#3b3742', style: 'ponytail', outfit: 'overalls', accent: '#cf9540', girl: true, hat: 'cap' },
    ];

    // =====================================================================
    // Animals and mounts (facing right)
    // =====================================================================
    function eye(c, x, y, r) { ell(c, x, y, r, r * 1.25, '#33262b'); ell(c, x - r * 0.3, y - r * 0.45, r * 0.38, r * 0.45, '#fff'); }

    function chicken(c, t, moving) {
        const s = moving ? Math.sin(t) : 0, peck = moving ? 0 : Math.max(0, Math.sin(t * 0.13) - 0.86) * 28;
        shadow(c, 9, 3, 0, 0);
        line(c, [-1 + s * 2, -5, -1 + s * 2.6, -0.6, 1.6 + s * 2.6, -0.6], '#d98a2f', 1.5); line(c, [2 - s * 2, -5, 2 - s * 2.6, -0.6, 4.6 - s * 2.6, -0.6], '#d98a2f', 1.5);
        smooth(c, [-13, -19, -8, -13, 3, -14, 9, -10, 6, -3, -5, -3, -11, -8, -15, -14], '#fdf8ee', INK, 1.4);
        smooth(c, [-6, -12, 1, -11.5, 2, -7, -4, -5.4, -8, -8.6], '#e6dac8', '#b9a894', 0.9);
        c.save(); c.translate(6, -13); c.rotate(peck * 0.12); c.translate(0, peck * 0.7);
        smooth(c, [-4, 4, -4, -5, 1, -8, 6, -5, 5, 4], '#fdf8ee', INK, 1.4); box(c, -3.6, 1, 8, 4, 2, '#fdf8ee');
        for (const [x, y] of [[-1.4, -7.4], [1.4, -8.4], [4, -7.2]]) ell(c, x, y, 1.9, 2.1, '#d9534a', INK, 0.9);
        poly(c, [5, -3.4, 10.4, -1.8, 5, -0.4], '#f0ab3f', INK, 1); ell(c, 5.4, 1.2, 1.4, 2, '#d9534a');
        eye(c, 2.8, -2.8, 1.15); c.restore();
    }

    function cow(c, t, moving) {
        const s = moving ? Math.sin(t) : 0;
        shadow(c, 18, 5, 0, 0);
        for (const [x, k, col] of [[-9, -1, '#d9cfc2'], [8, 1, '#d9cfc2'], [-12, 1, '#fbf5ea'], [5, -1, '#fbf5ea']]) { limb(c, x, -9, x + s * k * 3, -3, 4, col); box(c, x + s * k * 3 - 2.6, -3.4, 5.2, 3.4, 1, '#6a5049', INK, 0.9); }
        line(c, [-15, -21, -20, -16, -18, -9], INK, 2.6); line(c, [-15, -21, -20, -16, -18, -9], '#fbf5ea', 1); ell(c, -18, -8.4, 1.8, 2.6, '#8d5f45', INK, 0.9);
        smooth(c, [-17, -23, -4, -25, 10, -24, 14, -15, 10, -7, -6, -6.4, -16, -9], '#fdf8ee', INK, 1.5);
        smooth(c, [-13, -22, -5, -24, -4, -17, -9, -13, -15, -16], '#a9714c'); smooth(c, [2, -23.5, 9, -23, 9, -17, 3, -16], '#a9714c');
        ell(c, -3, -6.6, 4, 2.4, '#f0a9a2', INK, 0.9);
        c.save(); c.translate(13, -23 + Math.sin(t * 0.08) * 0.8);
        ell(c, -7, -2, 4, 2.2, '#a9714c', INK, 1.1, 0.4); ell(c, 7, -2, 4, 2.2, '#f3d9c4', INK, 1.1, -0.4);
        for (const k of [-1, 1]) line(c, [k * 4, -6, k * 6.5, -8, k * 5.6, -11], INK, 3.4); for (const k of [-1, 1]) line(c, [k * 4, -6, k * 6.5, -8, k * 5.6, -11], '#f0e2bf', 1.6);
        smooth(c, [-7, -7, 0, -9, 7, -7, 6.6, 3, 4, 9, -4, 9, -6.6, 3], '#fdf8ee', INK, 1.4); smooth(c, [-7, -6, -1, -8, -1.4, 0, -6, 1], '#a9714c');
        ell(c, 0, 6, 6.2, 4.4, '#f4b9b0', INK, 1.2); ell(c, -2.2, 5.4, 0.9, 1.2, '#a8605f'); ell(c, 2.2, 5.4, 0.9, 1.2, '#a8605f');
        eye(c, -3.4, -1.6, 1.4); eye(c, 3.4, -1.6, 1.4); c.restore();
    }

    function horse(c, t, moving) {
        const s = moving ? Math.sin(t) : 0, body = '#a5673f', lo = '#7e4b30', mane = '#4d322b';
        shadow(c, 23, 6, 0, 0);
        for (const [x, k, col] of [[-11, -1, lo], [10, 1, lo], [-14, 1, body], [7, -1, body]]) { limb(c, x, -14, x + s * k * 6, -3, 4.4, col); box(c, x + s * k * 6 - 2.6, -3.6, 5.4, 3.6, 1, mane, INK, 0.9); }
        smooth(c, [-18, -27, -25, -22, -25, -9, -21, -11, -19, -20], mane, INK, 1.3);
        smooth(c, [-20, -29, -6, -29, 10, -30, 16, -22, 10, -11, -8, -11, -19, -14], body, INK, 1.5);
        smooth(c, [6, -28, 13, -43, 20, -46, 30, -36, 27, -32, 19, -34, 16, -18, 9, -18], body, INK, 1.5); box(c, 5, -27, 9, 10, 4, body);
        smooth(c, [5, -29, 9, -44, 17, -50, 17, -44, 12, -34, 9, -25], mane, INK, 1.2); poly(c, [17, -45, 19, -51, 22, -44], body, INK, 1.2);
        eye(c, 21.4, -40, 1.4); ell(c, 27, -35, 0.8, 0.8, mane);
        smooth(c, [-7, -31, 4, -31, 5, -24, -1, -20, -8, -24], '#c65b4e', INK, 1.3);
    }
    function wheel(c, x, r, t) {
        ell(c, x, -r, r, r, '#4b434c', INK, 1.4); ell(c, x, -r, r * 0.55, r * 0.55, '#d9d5d0', INK, 1);
        line(c, [x - Math.cos(t) * r * 0.5, -r - Math.sin(t) * r * 0.5, x + Math.cos(t) * r * 0.5, -r + Math.sin(t) * r * 0.5], '#8b8589', 1);
    }
    function moto(c, t) {
        shadow(c, 20, 5, 0, 0);
        limb(c, 9, -20, 15, -7, 2.4, '#b9b6b8');
        smooth(c, [-14, -17, -5, -19, 6, -20, 11, -14, 4, -7, -8, -7], '#5f8fa8', INK, 1.5); smooth(c, [-15, -20, -4, -20, -2, -16, -13, -15], '#6b4636', INK, 1.3);
        wheel(c, -14, 7, t); wheel(c, 15, 7, t); limb(c, 9, -21, 6, -26, 2, '#4b434c'); ell(c, 12.6, -19, 2.6, 2.6, '#fbe9a8', INK, 1.1); line(c, [-6, -5, -18, -4], '#b9b6b8', 2.2);
    }
    function car(c, t) {
        shadow(c, 28, 6, 0, 0);
        smooth(c, [-27, -17, -14, -20, 12, -20, 27, -16, 28, -6, -27, -6], '#c65b4e', INK, 1.6);
        line(c, [-22, -15, 22, -15], 'rgba(255,220,200,0.5)', 2); line(c, [-3, -18, -3, -7], '#99423b', 1.1);
        wheel(c, -16, 6.4, t); wheel(c, 17, 6.4, t); ell(c, 26, -13, 2, 2.6, '#fbe9a8', INK, 1); poly(c, [9, -20, 14, -29, 16, -29, 13, -20], 'rgba(200,232,236,0.8)', INK, 1.1);
    }

    // sleeper draws someone lying down. In bed the origin is the bed's; the
    // blanket hides everything below the shoulders.
    function sleeper(c, look, inBed, idle) {
        const pose = { dir: 'down', asleep: true, idle };
        c.save();
        if (inBed) {
            c.beginPath(); c.rect(-30, -70, 60, 48.5); c.clip();
            c.translate(0, 1.5);
        } else {
            shadow(c, 24, 6, -6, 1);
            c.translate(17, -8); c.rotate(-Math.PI / 2);
        }
        human(c, look, pose);
        c.restore();
    }

    // =====================================================================
    // Creatures (facing right). t is a running phase.
    // =====================================================================
    // karakasa: an old umbrella that came to life, hopping on its one leg.
    function slime(c, t) {
        const q = Math.sin(t * 1.1), hop = Math.max(0, q) * 5;
        shadow(c, 10 - hop * 0.6, 3.6, 0, 0);
        c.save(); c.translate(0, -hop); c.rotate(Math.cos(t * 1.1) * 0.06);
        limb(c, 0, -10, 0.6, -2.4, 3, '#d9a882'); ell(c, 2, -1, 4.6, 1.6, '#6b4c3f', INK, 1); line(c, [1, -2.2, 4, -2.2], '#b8382e', 1.1);
        c.beginPath(); c.moveTo(0, -36); c.quadraticCurveTo(9, -22, 13, -8); c.quadraticCurveTo(9, -11, 6.4, -7); c.quadraticCurveTo(3, -10.4, 0, -6.6); c.quadraticCurveTo(-3, -10.4, -6.4, -7); c.quadraticCurveTo(-9, -11, -13, -8); c.quadraticCurveTo(-9, -22, 0, -36); c.closePath(); paint(c, '#8f4a5a', INK, 1.6);
        for (const x of [-7, -3.4, 3.4, 7]) line(c, [0, -35, x * 0.7, -20, x, -9], '#61303f', 1); line(c, [-10.4, -13.4, 0, -10.6, 10.4, -13.4], '#e9dcc0', 1.8);
        line(c, [0, -36, 0, -40], INK, 2.4);
        ell(c, 1.4, -22, 5.2, 4.6, '#f8f2e2', INK, 1.3); ell(c, 2.8, -21.6, 2, 2.6, '#2b2028'); ell(c, 2, -22.8, 0.8, 0.9, '#fff');
        smooth(c, [-1.6, -15.4, 5, -15.4, 5.4, -10, 4.4, -5 + q, 2, -4 + q, 0.6, -9], '#d8504a', INK, 1.1);
        c.restore();
    }
    // okuri-okami, the wolf that walks behind you.
    function wolf(c, t, moving) {
        const s = moving ? Math.sin(t) : 0, f = '#4c4a5a', lo = '#34323f', hi = '#d9d4cf', red = '#c23a30';
        shadow(c, 17, 4.6, 0, 0);
        for (const [x, k, col] of [[-8, -1, lo], [7, 1, lo], [-11, 1, f], [4, -1, f]]) { limb(c, x, -10, x + s * k * 5, -2.4, 3.4, col); ell(c, x + s * k * 5 + 1, -1.6, 2.7, 1.7, hi, INK, 0.9); }
        smooth(c, [-13, -17, -21, -23, -30, -20, -34, -26, -29, -13, -14, -11], f, INK, 1.4); smooth(c, [-27, -18, -33, -25, -29, -14], hi);
        smooth(c, [-15, -19, 0, -21, 10, -23, 12, -10, 2, -7, -13, -8], f, INK, 1.5); smooth(c, [4, -20, 12, -19, 11, -9, 5, -8], hi);
        for (const x of [-9, -4, 1]) line(c, [x, -19.4, x + 2.4, -14], red, 1.6);
        poly(c, [5, -27, 7, -36, 12, -28], lo, INK, 1.3); poly(c, [11, -28, 15, -36, 17, -26], f, INK, 1.3);
        smooth(c, [4, -28, 14, -30, 19, -23, 27, -18.6, 24, -15, 14, -14, 5, -17], f, INK, 1.5); smooth(c, [13, -20, 25, -18.6, 23, -15.4, 14, -14.8], hi);
        ell(c, 25.6, -18.8, 1.8, 1.5, INK); poly(c, [18, -15.6, 19.4, -12.4, 20.6, -15.6], '#fff', INK, 0.6);
        ell(c, 15, -23, 2, 1.5, '#ffb23c', INK, 0.9, 0.3); ell(c, 15.4, -23, 0.7, 1.1, '#33262b'); line(c, [11, -26.6, 18, -25], red, 1.5); line(c, [16, -20, 20, -18.4], red, 1.3);
    }
    // A fallen archer: bones, a foot soldier's hat and an old bow.
    function skeleton(c, t, moving) {
        const s = moving ? Math.sin(t) : 0, b = '#e9e2cf';
        shadow(c, 10, 3.8, 0, 0);
        limb(c, -2.4, -12, -3 - s * 3.4, -2, 2.4, b); limb(c, 2.4, -12, 3 + s * 3.4, -2, 2.4, b);
        for (const x of [-3 - s * 3.4, 3 + s * 3.4]) box(c, x - 2.6, -8, 5.2, 5, 1, '#3b4058', INK, 0.9);
        limb(c, 0, -13, 0, -23, 2.2, b);
        for (let i = 0; i < 2; i++) { const y = -22 + i * 3; line(c, [-6 + i * 0.7, y, 0, y + 2.6, 6 - i * 0.7, y], INK, 3.4); line(c, [-6 + i * 0.7, y, 0, y + 2.6, 6 - i * 0.7, y], b, 1.6); }
        poly(c, [-7, -19, 7, -19, 8.4, -9, 3, -8, 2.6, -11, -2.6, -11, -3, -8, -8.4, -9], '#6e2c2a', INK, 1.3); for (const y of [-16.4, -13.4]) line(c, [-7, y, 7, y], '#c9a24a', 0.9);
        limb(c, -7, -22, -9, -13, 2.2, b); poly(c, [-11, -24, -4, -24, -5, -17, -11, -18], '#6e2c2a', INK, 1.1);
        c.beginPath(); c.arc(8, -18, 15, -1.3, 1.3); c.strokeStyle = INK; c.lineWidth = 3.8; c.stroke(); c.strokeStyle = '#7a4a38'; c.lineWidth = 1.9; c.stroke(); line(c, [12, -32.4, 12, -3.6], '#e9e2d2', 0.8);
        limb(c, 7, -22, 18, -17, 2.2, b);
        smooth(c, [-8.6, -32, -5, -39, 5, -39, 8.6, -32, 6, -26, -6, -26], b, INK, 1.5); box(c, -4.4, -28.4, 8.8, 5, 1.6, b, INK, 1.2); for (const x of [-1.6, 1.4]) line(c, [x, -27.6, x, -24.2], INK, 0.8);
        for (const x of [-3.4, 4]) { ell(c, x, -32, 2.6, 2.8, '#2a2028'); ell(c, x + 0.4, -31.6, 0.9, 1, '#ff8a4a'); }
        c.beginPath(); c.moveTo(-15, -34.6); c.quadraticCurveTo(-5, -39, 0, -45); c.quadraticCurveTo(5, -39, 15, -34.6); c.quadraticCurveTo(0, -31.6, -15, -34.6); c.closePath(); paint(c, '#38343c', INK, 1.4); ell(c, 0, -38.4, 2, 2, '#c9a24a'); line(c, [-7, -34, -4, -25], '#c23a30', 1); line(c, [7, -34, 4, -25], '#c23a30', 1);
    }
    // The lady of the marsh, whose hair hides that she has no face.
    function vampire(c, t, moving) {
        const f = Math.sin(t * 0.5) * 1.3, sk = '#ece6e4', hair = '#1d1922';
        shadow(c, 12, 4, 0, 0);
        c.translate(0, -2 + f * 0.6);
        smooth(c, [-10, -40, 0, -49, 10, -40, 12, -20, 11 + f, -6, 7, -10, 0, -4, -7, -10, -11 - f, -6, -12, -20], hair, INK, 1.4);
        smooth(c, [-7, -28, 7, -28, 10, -14, 12, 0, 4, 1, 0, -1, -4, 1, -12, 0, -10, -14], '#96293a', INK, 1.6);
        for (const [x, y] of [[-6, -6], [5, -9], [7, -3], [-2, -4]]) for (let k = 0; k < 5; k++) ell(c, x + Math.cos(k * TAU / 5) * 1.7, y + Math.sin(k * TAU / 5) * 1.6, 1.2, 1.1, '#e9b7b4');
        line(c, [-4.6, -28, 1.4, -20], '#f4ede0', 2.4); line(c, [4.6, -28, -1.4, -20], '#f4ede0', 2.4);
        box(c, -8.4, -20, 16.8, 7, 1, '#2b2a3a', INK, 1.2); line(c, [-8, -16.5, 8, -16.5], '#c9a24a', 1.4);
        for (const d of [-1, 1]) { smooth(c, [d * 6, -26, d * 14, -20 + f, d * 16, -7 + f, d * 10, -8 + f, d * 7, -18], '#96293a', INK, 1.4); limb(c, d * 12.6, -9 + f, d * 13.4, -4 + f, 1.7, sk); }
        smooth(c, [-7.6, -36, -4.6, -44, 4.6, -44, 7.6, -36, 5.6, -29, 0, -26, -5.6, -29], sk, INK, 1.4);
        ell(c, 1.6, -35, 3, 4.6, 'rgba(160,140,160,0.25)');
        smooth(c, [-9, -28, -10, -40, -3, -48, 3, -48, 1, -42, -4, -36, -5, -27], hair); smooth(c, [9, -28, 10, -40, 3, -48, -1, -47, 4, -40, 6.4, -34, 6, -27], hair);
        line(c, [-6, -43, -1, -46], '#575066', 1.4); line(c, [-2.6, -29.8, 0, -29, 2.6, -29.8], '#b3202c', 1.5);
    }
    // yurei: a ghost in a burial robe, with no feet and a cold flame beside it.
    function ghost(c, t) {
        const f = Math.sin(t * 0.45) * 2.4, w = (k) => Math.sin(t * 0.7 + k) * 1.8, hair = '#1f1c28';
        ell(c, 0, 0, 9, 3, 'rgba(24,22,40,0.16)');
        c.save(); c.translate(0, -7 + f); c.globalAlpha *= 0.9;
        smooth(c, [-9, -26, 0, -30, 9, -26, 11, -10, 7 + w(0), 0, 3 + w(1), 6, -2 + w(2), 3, -7 + w(3), 2, -11, -10], 'rgba(226,234,240,0.94)', '#6d7f9c', 1.5);
        smooth(c, [-4 + w(1), 0, 4 + w(2), 0, 3 + w(0), 8, 0, 6], 'rgba(190,208,226,0.5)');
        line(c, [-5, -28, 1.6, -18], '#9fb0c6', 1.6); line(c, [5, -28, -1.6, -18], '#9fb0c6', 1.6); line(c, [-9, -13, 9, -13], '#9fb0c6', 2);
        for (const d of [-1, 1]) { smooth(c, [d * 6, -26, d * 14, -24 + w(d), d * 17, -15 + w(d), d * 11, -14 + w(d), d * 7, -18], 'rgba(226,234,240,0.96)', '#6d7f9c', 1.3); line(c, [d * 14, -17 + w(d), d * 15.6, -11 + w(d)], '#cbd6de', 2.2); }
        smooth(c, [-9, -34, -5, -42, 5, -42, 9, -34, 10, -18, 6, -12 + w(2), 5, -24, -5, -24, -6, -12 + w(1), -10, -18], hair, INK, 1.2);
        smooth(c, [-6, -32, -3, -38, 3, -38, 6, -32, 4, -25, 0, -23, -4, -25], '#e3e6ea', '#6d7f9c', 1.1);
        poly(c, [-3.4, -36, 0, -42, 3.4, -36], '#fbfaf4', INK, 0.9); line(c, [-7, -36, 7, -36], '#fbfaf4', 1.5);
        for (const x of [-2.6, 3]) ell(c, x, -31, 1.2, 1.9, '#31405e'); ell(c, 0.4, -27, 1, 1.2, '#31405e');
        const a = t * 0.3, fx = Math.cos(a) * 19, fy = -30 + Math.sin(a * 1.7) * 5;
        smooth(c, [fx - 3, fy + 3, fx - 3.4, fy - 2, fx + w(4) * 0.6, fy - 11, fx + 3.4, fy - 2, fx + 3, fy + 3, fx, fy + 4.6], 'rgba(120,196,232,0.85)'); ell(c, fx, fy, 1.8, 2.8, '#eafaff');
        c.restore();
    }
    // bakeneko: a cat so old that its tail split in two.
    function jaguar(c, t, moving) {
        const s = moving ? Math.sin(t) : 0, f = '#e4ddd0', lo = '#b9afa2', hi = '#f8f4ea', sp = '#c8702e', dk = '#3a3038';
        shadow(c, 21, 5, 0, 0);
        for (const [x, k, col] of [[-9, -1, lo], [10, 1, lo], [-13, 1, f], [6, -1, f]]) { limb(c, x, -11, x + s * k * 6, -2.6, 4, col); ell(c, x + s * k * 6 + 1.4, -1.8, 3.4, 2, hi, INK, 1); }
        const w = Math.sin(t * 0.4) * 2.4;
        for (const [ex, ey, col] of [[-31, -30 + w, dk], [-22, -36 - w, sp]]) { line(c, [-17, -17, -30, -14, ex, ey], INK, 5); line(c, [-17, -17, -30, -14, ex, ey], f, 2.8); smooth(c, [ex - 3, ey + 2, ex - 2.4, ey - 4, ex + w * 0.4, ey - 9, ex + 2.8, ey - 3, ex + 2.6, ey + 2], 'rgba(120,196,232,0.9)', col, 0.8); }
        smooth(c, [-18, -20, -6, -21, 8, -23, 15, -20, 13, -9, 2, -8, -8, -7.4, -18, -10], f, INK, 1.5);
        smooth(c, [-15, -19, -8, -20, -5, -15, -10, -12, -15, -14], sp); smooth(c, [2, -21, 9, -22, 10, -16, 5, -14], dk);
        poly(c, [9, -29, 10, -39, 16, -31], dk, INK, 1.2); poly(c, [18, -31, 23, -38.6, 25, -29], sp, INK, 1.2);
        smooth(c, [8, -28, 16, -33, 25, -28, 27, -20, 21, -14.6, 12, -15, 8, -21], f, INK, 1.5); smooth(c, [9, -27, 14, -31, 15, -25, 11, -22], dk); smooth(c, [20, -31, 25, -27, 24, -24, 20, -26], sp);
        smooth(c, [15, -20.6, 23, -22, 27, -18.6, 21, -15, 15, -15.6], hi);
        poly(c, [24, -22, 28, -21.6, 26, -19.4], '#c1655c', INK, 0.8); smooth(c, [18, -17.6, 26, -18.8, 24.4, -14, 20, -13.6], '#8e2a30', INK, 0.9); poly(c, [22, -17.8, 22.8, -15, 23.8, -18], '#fff', INK, 0.5);
        for (const y of [-19, -17.4]) line(c, [20, y, 12, y + (y < -18 ? -1 : 1)], 'rgba(60,50,56,0.5)', 0.7);
        ell(c, 19, -24, 2.3, 2, '#e8d84a', INK, 0.9, 0.2); ell(c, 19.5, -24, 0.6, 1.7, '#33262b'); line(c, [12, -14.6, 20, -13.8], '#b8382e', 2); ell(c, 16, -13, 1.8, 1.8, '#c9a24a', INK, 0.8);
    }

    // --- The mist ---
    // vulto: a shade. Ink that took the shape of someone, with nothing where a
    // face should be. It has no outline: it is made of fog.
    function vulto(c, t, hunt) {
        const f = Math.sin(t * 1.3) * 2, w = (k) => Math.sin(t * 1.9 + k * 1.7) * 2.2;
        ell(c, 0, 0, 16, 5, 'rgba(12,8,18,0.4)');
        c.save(); c.translate(0, f - 3); if (hunt) c.transform(1, 0, -0.14, 1, 0, 0);
        for (let i = 0; i < 6; i++) { const k = (t * 0.32 + i / 6) % 1; ell(c, Math.sin(i * 2.4 + t * 0.5) * (9 + k * 10), -8 - k * 52, 7 - k * 4, 6 - k * 4, 'rgba(24,18,32,' + (0.26 * (1 - k)).toFixed(3) + ')'); }
        smooth(c, [-8, -44, 0, -50, 8, -44, 13, -28, 15 + w(1), -8, 11 + w(2), 3, 5 + w(3), -3, 0 + w(4), 4, -6 + w(5), -3, -11 + w(6), 3, -15 + w(7), -8, -13, -28], vgrad(c, -52, 4, '#17121d', 'rgba(23,18,30,0.28)'));
        for (const d of [-1, 1]) { const y = hunt ? -34 : -18, x = d * (hunt ? 15 : 13); line(c, [d * 8, -36, d * 14, -30, x + (hunt ? 6 : 0), y + w(d)], '#17121d', 4.4); for (let i = -1; i < 2; i++) line(c, [x + (hunt ? 6 : 0), y + w(d), x + (hunt ? 11 : i * 2.4), y + w(d) + (hunt ? i * 3.4 : 6)], '#17121d', 1.4); }
        smooth(c, [-8.6, -52, -5, -62, 5, -62, 8.6, -52, 5, -43, 0, -40.6, -5, -43], '#17121d');
        smooth(c, [-5.6, -51.6, -3, -58, 3, -58, 5.6, -51.6, 3.4, -45.4, 0, -43.4, -3.4, -45.4], hunt ? '#d8cfc8' : '#a39ca2');
        line(c, [-1.6, -57, 0.6, -52, -1.2, -47], hunt ? '#8e1c28' : '#6d6470', hunt ? 1.6 : 0.9); if (hunt) line(c, [0.6, -52, 3, -49.6], '#8e1c28', 1.2);
        smooth(c, [-9.4, -44, -9.6, -55, -4, -63, 4, -63, 9.6, -55, 9.4, -44, 6.8, -51, 4.4, -57.6, 0, -60, -4.4, -57.6, -6.8, -51], '#120d17');
        // The flower grows out of whoever forgot.
        for (const [x, y, k] of [[-7, -40, 0.36], [6, -31, 0.42], [-3, -24, 0.3]]) { c.save(); c.translate(x, y); c.scale(k, k); for (let i = 0; i < 7; i++) { const a = i * TAU / 7; line(c, [0, 0, Math.cos(a) * 8, Math.sin(a) * 6 - 4, Math.cos(a) * 11, Math.sin(a) * 9 + 1], '#d02a32', 3); } c.restore(); }
        c.restore();
    }
    const NOBODY = { skin: '#ece7e0', hair: '#1d1922', style: 'long', shirt: '#2c2a38', pants: '#7c2f2c', outfit: 'dress', dress: true, noface: true, girl: null };
    // stranger: someone waiting under an umbrella on a night without rain.
    function stranger(c, t, dir) {
        human(c, NOBODY, { dir: dir || 'down', idle: t });
        c.save(); if (dir === 'left') c.scale(-1, 1); umbrella(c, '#a8262e');
        box(c, -13, -17, 10, 8, 1.5, '#5a4468', INK, 1.1); line(c, [-13, -13, -3, -13], '#c9a24a', 1.1); smooth(c, [-8, -17, -11, -21, -8, -19, -5, -21], '#c9a24a', INK, 0.8);
        c.restore();
    }
    // omamori: an amulet in its brocade bag, in a 32×32 box.
    const CHARMS = { 1: ['#4b8683', '#8cc0ba'], 2: ['#4a6f96', '#93b3cf'], 3: ['#64865a', '#a5c194'], 4: ['#b5493c', '#e59a80'], 5: ['#cf9540', '#f3cf8a'] };
    function charm(c, id) {
        const [a, b] = CHARMS[id];
        line(c, [-4, -8, 0, -15, 4, -8], INK, 3); line(c, [-4, -8, 0, -15, 4, -8], '#f1ead8', 1.4);
        poly(c, [-6, -9, 6, -9, 10, -4, 10, 14, -10, 14, -10, -4], a, INK, 1.6);
        for (let y = -2; y < 13; y += 5) for (let x = -6; x < 9; x += 6) ell(c, x + (y % 2 ? 1.6 : 0), y, 1.7, 1.3, b);
        box(c, -4, -3, 8, 14, 0.8, '#f6f0df', INK, 1); kanji(c, 'mountain', 0, 4, 2.6, '#a8332c', 1);
        ell(c, 0, -9, 3, 2, '#f1ead8', INK, 1); line(c, [-1, -8, -3, -3], '#f1ead8', 1.4); line(c, [1, -8, 3, -3], '#f1ead8', 1.4);
    }
    function ogre(c, t, moving) {
        const s = moving ? Math.sin(t * 0.7) : 0, br = Math.sin(t * 0.25) * 0.6, k = '#a5403a', lo = '#742a2c', hi = '#c8685a';
        shadow(c, 24, 7.5, 0, 0);
        for (const d of [-1, 1]) { limb(c, d * 8, -14, d * 9, -4 - Math.max(0, d * s) * 4, 10, lo); ell(c, d * 9.6, -3 - Math.max(0, d * s) * 4, 7, 4, k, INK, 1.4); }
        c.translate(0, br);
        limb(c, -19, -36, -26, -17 + s * 2, 10, lo); ell(c, -26, -13 + s * 2, 7, 6.6, k, INK, 1.5);
        smooth(c, [-20, -44, 0, -50, 20, -44, 21, -24, 15, -10, -15, -10, -21, -24], k, INK, 1.8); smooth(c, [-11, -32, 0, -35, 11, -32, 10, -16, 0, -12, -10, -16], hi);
        smooth(c, [-17, -18, 0, -15, 17, -18, 14, -6, 6, -10, 0, -4, -7, -10, -14, -6], '#d9a23c', INK, 1.5); for (const [x, y] of [[-10, -12], [-4, -9], [2, -11], [8, -12], [12, -9]]) line(c, [x, y - 2, x + 2, y + 2], INK, 1.8); line(c, [-16, -16.6, 0, -13, 16, -16.6], '#6b4c3f', 2.2);
        // Club.
        c.save(); c.translate(27, -18 - s * 2); c.rotate(-0.2 + s * 0.12); smooth(c, [-3, 6, -6, -22, 0, -30, 7, -28, 8, -18, 3, 6], '#4a4852', INK, 1.6); for (const [x, y] of [[-3, -20], [4, -24], [4, -14]]) poly(c, [x - 2, y + 2, x, y - 3, x + 2, y + 2], '#dfe0e2', INK, 0.9); c.restore();
        limb(c, 19, -36, 26, -19 - s * 2, 10, k); ell(c, 26.6, -15 - s * 2, 7, 6.4, k, INK, 1.5);
        for (const d of [-1, 1]) { ell(c, d * 13.5, -56, 5.4, 3, k, INK, 1.4, d * -0.4); smooth(c, [d * 7, -63, d * 13, -66, d * 14, -74, d * 9, -70, d * 3, -65], '#f0e2bf', INK, 1.4); }
        smooth(c, [-13, -58, -8, -67, 8, -67, 13, -58, 12, -48, 6, -43, -6, -43, -12, -48], k, INK, 1.7); smooth(c, [-9, -50, 0, -54, 9, -50, 7, -45, -7, -45], hi);
        line(c, [-9, -60, -1, -57], INK, 2.6); line(c, [9, -60, 1, -57], INK, 2.6);
        for (const x of [-4.6, 4.6]) { ell(c, x, -56, 2.2, 1.8, '#fbe08a', INK, 0.8); ell(c, x, -55.8, 0.9, 1.2, '#33262b'); } ell(c, 0, -52.4, 3.4, 2.4, lo, INK, 1);
        line(c, [-6, -47.6, 0, -46, 6, -47.6], INK, 1.5); for (const x of [-5, 5]) poly(c, [x - 1.6, -47, x, -52, x + 1.6, -47], '#fff8e4', INK, 0.9);
    }
    function yeti(c, t, moving) {
        const s = moving ? Math.sin(t * 0.8) : 0, w = '#f3f8fc', lo = '#c3d5e6', ink = '#4c5a78', skin = '#8db2d3';
        shadow(c, 22, 7, 0, 0);
        const fur = (pts) => { smooth(c, pts, w, ink, 1.7); };
        for (const d of [-1, 1]) { const l = Math.max(0, d * s) * 4; smooth(c, [d * 2, -18, d * 15, -18, d * 16, -4 - l, d * 3, -4 - l], lo, ink, 1.6); ell(c, d * 9.6, -3 - l, 7.4, 3.8, skin, ink, 1.4); }
        for (const d of [-1, 1]) { smooth(c, [d * 13, -44, d * 24, -36, d * 28, -18 + d * s * 2, d * 22, -10 + d * s * 2, d * 16, -18], d < 0 ? lo : w, ink, 1.6); ell(c, d * 24.4, -11 + d * s * 2, 5.6, 5, skin, ink, 1.4); }
        fur([-17, -46, 0, -52, 17, -46, 20, -26, 16, -10, 8, -13, 0, -8, -8, -13, -16, -10, -20, -26]);
        for (const [x, y] of [[-8, -26], [6, -30], [0, -20], [-3, -36], [10, -21]]) line(c, [x - 3, y, x, y + 4, x + 3, y], lo, 1.8);
        fur([-14, -58, -9, -70, -3, -67, 2, -73, 7, -67, 11, -68, 14, -56, 11, -45, 0, -42, -11, -45]);
        smooth(c, [-9, -58, 0, -62, 9, -58, 8, -49, 0, -46, -8, -49], skin, ink, 1.3); line(c, [-7.6, -59, -1.6, -57], ink, 2.2); line(c, [7.6, -59, 1.6, -57], ink, 2.2);
        for (const x of [-4, 4]) eye(c, x, -55, 1.6); line(c, [-4, -50.4, 0, -51.6, 4, -50.4], ink, 1.4); for (const x of [-3, 3]) poly(c, [x - 1.2, -50.6, x, -47.4, x + 1.2, -50.6], '#fff', ink, 0.7);
    }
    // Night animals.
    function boar(c, t, moving) {
        const s = moving ? Math.sin(t) : 0, f = '#7d5a48', lo = '#5c4038', hi = '#a07a5e';
        shadow(c, 18, 5, 0, 0);
        for (const [x, k, col] of [[-7, -1, lo], [8, 1, lo], [-11, 1, f], [4, -1, f]]) { limb(c, x, -8, x + s * k * 4, -2.4, 3.6, col); ell(c, x + s * k * 4 + 0.6, -1.4, 2.4, 1.5, '#3d2c2c', INK, 0.8); }
        line(c, [-17, -17, -22, -19, -21, -14], INK, 2.8); line(c, [-17, -17, -22, -19, -21, -14], f, 1.2);
        smooth(c, [-17, -20, -8, -26, 6, -27, 15, -20, 13, -8, 2, -5.5, -13, -7], f, INK, 1.5);
        smooth(c, [-12, -10, 0, -12, 11, -11, 8, -7, -2, -6.2], hi);
        // Bristles down the back.
        poly(c, [-13, -21, -13, -27, -8, -24.6, -7, -30, -2, -25.6, 0, -31.6, 4, -26, 8, -30, 10, -23, 3, -22, -6, -21.4], lo, INK, 1.2);
        poly(c, [9, -24, 9, -32, 15, -25], lo, INK, 1.2);
        smooth(c, [7, -24, 15, -25, 22, -19, 27, -16, 26, -9.6, 18, -8, 9, -9], f, INK, 1.5);
        ell(c, 26, -12.6, 2.8, 3.8, '#d99a8c', INK, 1.2); for (const y of [-13.8, -11.2]) ell(c, 26.6, y, 0.6, 0.8, INK);
        smooth(c, [18, -10, 19, -17, 22.4, -19, 21.4, -11], '#fdf6e4', INK, 1);
        ell(c, 15.4, -18.4, 1.7, 1.5, '#ffb25c', INK, 0.8); ell(c, 15.9, -18.4, 0.7, 1.1, '#33262b'); line(c, [12.4, -21.4, 17.6, -19.6], INK, 1.5);
    }
    function bear(c, t, moving) {
        const s = moving ? Math.sin(t * 0.8) : 0, f = '#38333b', lo = '#26222a', hi = '#5a5460', br = Math.sin(t * 0.3) * 0.5;
        shadow(c, 28, 7, 0, 0);
        for (const [x, k, col] of [[-12, -1, lo], [11, 1, lo], [-18, 1, f], [5, -1, f]]) {
            const fx = x + s * k * 5; limb(c, x, -14, fx, -4, 8.4, col); ell(c, fx + 1.6, -2.8, 6, 3.4, col, INK, 1.3);
            for (const d of [3, 5, 7]) line(c, [fx + d, -3, fx + d + 1, -1], '#f3e6cc', 1);
        }
        c.translate(0, br);
        ell(c, -26, -27, 3.6, 3.4, f, INK, 1.4);
        smooth(c, [-26, -32, -12, -39, 2, -41, 15, -42, 22, -30, 18, -14, 4, -10, -16, -11, -27, -18], f, INK, 1.7);
        smooth(c, [-20, -16, -6, -19, 12, -20, 13, -14, 2, -11, -14, -12], lo); smooth(c, [-16, -34, -4, -37, 6, -36, -2, -32, -14, -30], hi);
        ell(c, 14, -52, 4.6, 4.6, lo, INK, 1.4); ell(c, 27, -52, 4.6, 4.6, f, INK, 1.4); ell(c, 27, -51.6, 2.2, 2.3, '#7a6a70'); poly(c, [6, -34, 14, -24, 24, -28, 22, -23, 13, -18, 6, -26], '#ece6d8', INK, 1);
        smooth(c, [9, -48, 20, -53, 31, -48, 34, -37, 28, -27, 15, -27, 8, -36], f, INK, 1.7);
        smooth(c, [22, -40, 32, -41, 38, -35, 35, -28, 26, -27, 21, -32], hi, INK, 1.2); ell(c, 35.6, -36.6, 2.8, 2.2, '#33262b');
        smooth(c, [24, -31, 34, -31.6, 32, -26.6, 26, -26.4], '#8e3a3e', INK, 1); for (const x of [26, 32]) poly(c, [x - 1.2, -31, x, -28, x + 1.2, -31], '#fff');
        ell(c, 24, -42, 2, 1.8, '#ffb25c', INK, 0.9); ell(c, 24.6, -42, 0.8, 1.3, '#33262b'); line(c, [20, -46, 27, -43.6], INK, 1.9);
    }
    function bat(c, t) {
        const f = Math.sin(t * 3.2), y = -20 + Math.sin(t * 1.6) * 2.4, col = '#6d5a86', lo = '#493a62';
        shadow(c, 9, 3, 0, 0);
        c.save(); c.translate(0, y);
        for (const d of [-1, 1]) smooth(c, [d * 3, -2, d * 9, -9 - f * 6, d * 20, -7 - f * 9, d * 18, 1 - f * 5, d * 13, -1 - f * 3, d * 9, 4 - f * 2, d * 4, 3], lo, INK, 1.5);
        for (const d of [-1, 1]) line(c, [d * 4, -2, d * 10, -6 - f * 5, d * 18, -6 - f * 8], '#8d7aa8', 1.2);
        poly(c, [-6, -5, -7, -14, -1.4, -8], col, INK, 1.4); poly(c, [6, -5, 7, -14, 1.4, -8], col, INK, 1.4);
        smooth(c, [-7, -3, 0, -9, 7, -3, 6.4, 5, 0, 8.6, -6.4, 5], col, INK, 1.6); smooth(c, [-3.6, 2, 0, 0, 3.6, 2, 2.4, 6, -2.4, 6], '#a593bd');
        for (const x of [-2.8, 2.8]) { ell(c, x, -1.6, 1.8, 2, '#ffe07a', INK, 0.8); ell(c, x + 0.4, -1.4, 0.7, 1.2, '#33262b'); }
        for (const x of [-1.5, 1.5]) poly(c, [x - 0.9, 2.6, x, 5, x + 0.9, 2.6], '#fff', INK, 0.5);
        c.restore();
    }
    function golem(c, t, moving) {
        const s = moving ? Math.sin(t * 0.8) : 0, a = '#8f8a94', lo = '#67626e', hi = '#b9b4bb', g = '#7fe0d0';
        const stone = (x, y, w, h, col) => { smooth(c, [x - w, y + h * 0.5, x - w * 0.9, y - h * 0.6, x - w * 0.2, y - h, x + w * 0.8, y - h * 0.8, x + w, y + h * 0.3, x + w * 0.5, y + h, x - w * 0.6, y + h * 0.95], col, INK, 1.7); smooth(c, [x - w * 0.65, y - h * 0.1, x - w * 0.3, y - h * 0.68, x + w * 0.45, y - h * 0.5, x - w * 0.1, y - h * 0.1], hi); };
        shadow(c, 20, 6.4, 0, 0);
        for (const d of [-1, 1]) stone(d * 8, -6 - Math.max(0, d * s) * 4, 6.6, 6, lo);
        stone(-19, -22 + s * 3, 6, 10, lo);
        stone(0, -25, 15.5, 14, a);
        line(c, [-6, -27, -1, -22, -3, -17], g, 1.6); line(c, [4, -32, 7, -26, 5, -20], g, 1.6);
        stone(19, -21 - s * 3, 6.6, 10.6, a); stone(20, -10 - s * 3, 6, 5.4, lo);
        rope(c, -14, 15, -33, 3, 3);
        stone(1, -43, 9.4, 7.8, a);
        for (const x of [-2.4, 5]) { ell(c, x, -42.6, 2.2, 1.8, '#1f2a30'); ell(c, x, -42.6, 1.4, 1.2, g); }
        smooth(c, [-8, -48, -3, -52, 5, -51, 3, -48.4], '#7fa650', '#5a7f3d', 0.8);
    }
    const MOBS = { 11: bat, 12: golem, 8: boar, 9: bear, 10: jaguar, 1: slime, 2: wolf, 3: skeleton, 4: ogre, 5: yeti, 6: vampire, 7: ghost };
    const MOB_TOP = { 11: 36, 12: 53, 8: 32, 9: 57, 10: 42, 1: 42, 2: 37, 3: 43, 4: 76, 5: 74, 6: 50, 7: 48 };
    const ANIMALS = { 1: chicken, 2: cow };
    const MOUNTS = { 1: horse, 2: moto, 3: car };
    const SEAT = { 1: 19, 2: 11, 3: 9 };

    // =====================================================================
    // Item icons, in a 32×32 box centered on the origin
    // =====================================================================
    function fit(c, k, dy, fn) { c.save(); c.translate(0, dy); c.scale(k, k); fn(); c.restore(); }
    function heldTool(kind, tier) { return (c) => { c.save(); c.rotate(-0.8); c.translate(-8, 0); c.scale(1.12, 1.12); tool(c, kind, tier); c.restore(); }; }
    function bottle(c, fill) { smooth(c, [-4, -10, 4, -10, 4, -5, 8, 1, 8, 12, -8, 12, -8, 1, -4, -5], '#eef6f6', INK, 1.4); smooth(c, [-6.6, 1, 6.6, 1, 6.6, 10.6, -6.6, 10.6], fill); box(c, -4.6, -13, 9.2, 4.4, 1.6, '#7aa3c0', INK, 1.2); line(c, [-4.6, 0, -4.6, 7], '#fff', 1.6); }
    function nugget(c, kind) { fit(c, 0.92, 9, () => { const [lo, mid, hi] = ORES[kind]; smooth(c, [-13, 0, -13, -10, -5, -19, 5, -18, 13, -9, 12, 0, 3, 3, -7, 3], '#8f8b95', INK, 1.7); smooth(c, [-10, -8, -4, -16, 5, -15, 2, -9, -5, -5], mid, INK, 1.2); smooth(c, [1, -3, 5, -9, 11, -7, 9, -1, 4, 0], mid, INK, 1.2); smooth(c, [-9, -2, -5, -4, -2, -1, -6, 1], lo, INK, 1); ell(c, -3, -13, 2.2, 1.3, hi, null, 0, -0.5); ell(c, 6, -6.6, 1.5, 0.9, hi); }); }
    function ingot(c, kind) { const [lo, mid, hi] = ORES[kind]; poly(c, [-14, 6, -9, -3, 9, -7, 14, 1, 10, 7, -9, 11], lo, INK, 1.7); poly(c, [-9, -3, 9, -7, 12, 0, -6, 4.4], mid); poly(c, [-14, 6, -9, -3, -6, 4.4, -9, 11], lo); line(c, [-7, -2, 8, -5.2], hi, 2); line(c, [-6, 4.4, 12, 0], INK, 1); line(c, [-9, -3, -6, 4.4, -9, 10], 'rgba(74,50,48,0.6)', 1); }
    const ICONS = {
        1: (c) => { for (const [x, y] of [[-3, 5], [3, -4]]) { limb(c, x - 7, y + 3, x + 6, y - 3, 7.4, '#a06d43'); ell(c, x - 8, y + 3.4, 3.2, 4, '#e2bd88', INK, 1.2, -0.3); ell(c, x - 8, y + 3.4, 1.5, 2, null, '#a9794a', 0.9, -0.3); } },
        2: (c) => fit(c, 0.86, 9, () => rock(c, 1, STONE)),
        3: (c) => { for (const [x, y] of [[-6, 6], [6, 6], [0, -3]]) { box(c, x - 6.4, y - 4, 12.8, 8.4, 1.8, '#c17a5f', INK, 1.4); line(c, [x - 4, y - 2, x + 3, y - 2], '#e2a68c', 1.4); } },
        4: (c) => { for (let i = 0; i < 3; i++) { c.save(); c.translate(0, -6 + i * 6); c.rotate(-0.14); box(c, -12, -3, 24, 6, 1.4, ['#d9ab72', '#c99659', '#b98552'][i], INK, 1.3); line(c, [-9, 0, 6, 0], '#9b6a42', 0.8); c.restore(); } },
        5: (c) => fit(c, 0.92, 10, () => slime(c, 0)),
        6: (c) => { box(c, -9, -8, 18, 17, 4, '#fbf3e6', INK, 1.4); ell(c, 0, -8, 9, 3.4, '#fff', INK, 1.3); ell(c, 0, -8, 3.6, 1.4, '#cdbfae', INK, 0.9); box(c, -1.7, -2, 3.4, 9, 0.6, '#d0473f'); box(c, -4.5, 0.8, 9, 3.4, 0.6, '#d0473f'); },
        7: (c) => { smooth(c, [-12, -8, -5, -5, 0, -12, 5, -5, 12, -8, 8, 1, 11, 10, 4, 7, 0, 13, -4, 7, -11, 10, -8, 1], '#9a8f9c', INK, 1.5); smooth(c, [-5, -2, 0, -5, 5, -2, 4, 5, 0, 7, -4, 5], '#cfc6cd'); },
        8: (c) => { limb(c, -5, 5, 5, -5, 4, '#f5eeda'); for (const [x, y] of [[-8, 4.6], [-4.6, 8], [8, -4.6], [4.6, -8]]) ell(c, x, y, 3.4, 3.4, '#f5eeda', INK, 1.3); limb(c, -4, 4, 4, -4, 2.6, '#f5eeda'); line(c, [-5, 5, 5, -5], '#f5eeda', 4); },
        9: (c) => { smooth(c, [0, -6, 6, -12, 13, -6, 11, 3, 0, 13, -11, 3, -13, -6, -6, -12], '#c83e4d', INK, 1.6); smooth(c, [-8, -7, -4, -9, -2, -4, -7, 0], '#f08a86'); line(c, [3, -9, 5, -14], '#7a2c3a', 3); },
        10: heldTool('pickaxe', 'wood'), 11: heldTool('axe', 'wood'), 12: heldTool('sword', 'wood'),
        13: (c) => fit(c, 0.56, 14, () => door(c, false)), 14: (c) => fit(c, 0.62, 14, () => bed(c)), 15: (c) => fit(c, 0.88, 13, () => chest(c)),
        16: (c) => { smooth(c, [-9, -7, 0, -9, 9, -7, 11, 6, 7, 12, -7, 12, -11, 6], '#d9b07a', INK, 1.5); smooth(c, [-7, -8, 0, -12, 7, -8, 0, -6], '#8a5d39', INK, 1.2); for (const [x, y] of [[-3, -9], [0, -8], [3, -9.4]]) ell(c, x, y, 1.6, 1.2, '#f0c452'); ell(c, 0, 3, 2, 4.4, '#e0a83c', INK, 0.9); line(c, [0, 7, 0, 9], '#8a5d39', 1.2); },
        17: (c) => { for (const a of [-0.42, -0.2, 0, 0.2, 0.42]) { c.save(); c.translate(0, 9); c.rotate(a); line(c, [0, 3, 0, -10], '#c0913c', 1.8); ell(c, 0, -14, 2.7, 5.4, '#f0c452', '#96642a', 1); line(c, [0, -18, 0, -10], '#c98f30', 0.9); c.restore(); } line(c, [-3.6, 5, 0, 6.4, 3.6, 5], '#c65b4e', 3); },
        18: (c) => fit(c, 0.98, 10, () => chicken(c, 0, false)), 19: (c) => fit(c, 0.72, 11, () => cow(c, 0, false)),
        20: (c) => { smooth(c, [0, -13, 7, -8, 9.6, 3, 5, 11, -5, 11, -9.6, 3, -7, -8], '#fbeeda', INK, 1.5); ell(c, -3, -3, 2.4, 3.8, '#fffaf0', null, 0, 0.4); },
        21: (c) => bottle(c, '#ffffff'),
        22: (c) => { smooth(c, [-6, -11, 6, -11, 13, -5, 12, 5, 8, 4, 8, 12, -8, 12, -8, 4, -12, 5, -13, -5], '#5c86b0', INK, 1.6); line(c, [0, -8, 0, 11], INK, 1.1); smooth(c, [-7, -12, 0, -9, 7, -12, 6, -6, 0, -5, -6, -6], '#f7f2ea', INK, 1.2); line(c, [-8, 11, 8, 11], '#f7f2ea', 3); for (const y of [-1, 4]) ell(c, 2.6, y, 1.2, 1.2, '#f3cf6a'); },
        23: (c) => { smooth(c, [-12, -8, -5, -6, 0, -12, 5, -6, 12, -8, 9, 1, 11, 10, 4, 7, 0, 13, -4, 7, -11, 10, -9, 1], '#eef5fb', '#5b6b8c', 1.5); for (const [x, y] of [[-3, -1], [3, 2], [-1, 6]]) line(c, [x - 2, y, x, y + 2.4, x + 2, y], '#b4c9de', 1.4); },
        24: (c) => fit(c, 0.54, 13, () => horse(c, 0, false)), 25: (c) => fit(c, 0.68, 10, () => moto(c, 0)), 26: (c) => fit(c, 0.52, 7, () => car(c, 0)),
        27: heldTool('pickaxe', 'stone'), 28: heldTool('axe', 'stone'), 29: heldTool('sword', 'stone'),
        30: (c) => { line(c, [-5, -7, 2, -15, 9, -5], INK, 4.4); line(c, [-5, -7, 2, -15, 9, -5], '#8fb0bd', 2); poly(c, [-6, -1, -13, -8, -15, -5, -6, 6], '#6f97a8', INK, 1.4); poly(c, [-16, -10, -11, -10.6, -15.6, -2.6], '#8fb0bd', INK, 1.3); smooth(c, [-7, -7, 9, -7, 11, 11, 2, 13, -8, 11], '#6f97a8', INK, 1.6); smooth(c, [-4, -4, 0, -4, 0, 8, -4, 8], '#a9c8d2'); ell(c, 1.4, -6.4, 8, 2.2, '#4e7484', INK, 1.2); for (const [x, y] of [[-15, 2], [-12, 7], [-16, 10]]) ell(c, x, y, 1.2, 1.8, '#5fb4e0'); },
        31: (c) => { limb(c, 5, 5, 11, 11, 3.4, '#f7efdc'); ell(c, 12.4, 9.6, 2.4, 2.4, '#f7efdc', INK, 1.1); ell(c, 9.6, 12.4, 2.4, 2.4, '#f7efdc', INK, 1.1); smooth(c, [-12, -8, -4, -14, 7, -9, 9, 2, 4, 9, -5, 7, -12, 1], '#b9583f', INK, 1.6); smooth(c, [-8, -7, -3, -10, 3, -7, 0, -4, -6, -3], '#de8a66'); line(c, [-6, 1, 0, 3, 4, 0], '#8f3f30', 1.4); },
        32: (c) => { smooth(c, [-14, 2, -11, -8, 0, -11, 11, -8, 14, 2, 10, 9, -10, 9], '#d8974a', INK, 1.6); smooth(c, [-10, -3, -5, -8, 5, -8, 9, -4, 2, -5], '#f0c07a'); for (const x of [-6, 0, 6]) line(c, [x - 2, -7, x + 1, -3, x + 1.6, 1], '#9b5f2c', 1.8); },
        33: (c) => { c.save(); c.translate(-9, 10); c.rotate(-0.85); tool(c, 'rod'); c.restore(); line(c, [9.6, -11.6, 13, -2, 10.6, 5], '#fff6e4', 1.2); ell(c, 10.6, 7, 2.8, 3, '#d8473f', INK, 1.1); },
        42: (c) => { ell(c, 0, 5, 14.5, 8, '#cfd9de', INK, 1.5); ell(c, 0, 4, 11.4, 5.6, '#f4f8f8'); c.save(); c.translate(0.5, 0.5); c.scale(0.86, 0.86); smooth(c, [-8, 0, -14, -5, -12, 0, -14, 5], '#a4602a', INK, 1.4); smooth(c, [-10, 0, -2, -7, 9, -5, 13, 0, 8, 5, -2, 6], '#cf8437', INK, 1.5); for (const x of [-4, 0, 4]) line(c, [x - 1, -4, x + 1.4, 3], '#7d4520', 1.7); ell(c, 9, -1.4, 1, 1, INK); c.restore(); smooth(c, [4, 9, 9, 5, 13, 7, 9, 10], '#7fa650', INK, 0.9); },
        43: (c) => { for (const [x, y, s] of [[-5, 4, 8], [6, 5, 7], [1, -5, 8]]) { poly(c, [x - s, y + s * 0.4, x - s * 0.7, y - s * 0.5, x, y - s * 0.8, x + s * 0.8, y - s * 0.4, x + s * 0.9, y + s * 0.4, x + s * 0.2, y + s * 0.75], '#4a4452', INK, 1.5); poly(c, [x - s * 0.5, y - s * 0.3, x, y - s * 0.6, x + s * 0.4, y - s * 0.3, x - s * 0.1, y], '#86808f'); } },
        44: (c) => nugget(c, 39), 45: (c) => nugget(c, 40), 46: (c) => nugget(c, 41),
        47: (c) => ingot(c, 39), 48: (c) => ingot(c, 40), 49: (c) => ingot(c, 41),
        50: (c) => { crystal(c, -5, 11, 17, 4, -0.35, ORES[42]); crystal(c, 6, 11, 15, 3.6, 0.4, ORES[42]); crystal(c, 0, 12, 25, 5, 0.02, ORES[42]); },
        51: (c) => { poly(c, [-12, -4, -6.5, -11, 6.5, -11, 12, -4, 0, 12], ORES[43][1], INK, 1.7); poly(c, [-12, -4, -6.5, -11, -4.4, -4], '#d9fafc'); poly(c, [4.4, -4, 12, -4, 0, 12], ORES[43][0]); poly(c, [-4.4, -4, 0, -11, 4.4, -4], '#fff'); poly(c, [-12, -4, -4.4, -4, 0, 12], '#8fe4ec'); line(c, [-12, -4, 12, -4], 'rgba(74,50,48,0.5)', 1); },
        52: heldTool('pickaxe', 'copper'), 53: heldTool('axe', 'copper'), 54: heldTool('sword', 'copper'),
        55: heldTool('pickaxe', 'iron'), 56: heldTool('axe', 'iron'), 57: heldTool('sword', 'iron'),
        58: heldTool('pickaxe', 'gold'), 59: heldTool('axe', 'gold'), 60: heldTool('sword', 'gold'),
    };
    for (const id of [34, 35, 36, 37, 38, 39, 40, 41]) ICONS[id] = (c) => fish(c, id);
    // Harvests are items 72 to 82 and their seeds 61 to 71, by crop kind.
    for (let k = 1; k <= 11; k++) {
        ICONS[71 + k] = (c) => produce(c, k, 0, 0, 1.14);
        ICONS[60 + k] = (c) => {
            smooth(c, [-9, -7, 0, -9, 9, -7, 11, 6, 7, 12, -7, 12, -11, 6], '#d9b07a', INK, 1.5);
            smooth(c, [-7, -8, 0, -12, 7, -8, 0, -6], '#8a5d39', INK, 1.2);
            ell(c, 0, 3.4, 7.8, 7.4, '#fbf0d6', '#a87a48', 0.9);
            produce(c, k, 0, 3.4, 0.52);
        };
    }
    function plate(c) { ell(c, 0, 6, 14.6, 7.6, '#cfd9de', INK, 1.5); ell(c, 0, 5, 11.6, 5.4, '#f4f8f8'); }
    function steam(c, y) { for (const x of [-4, 3]) line(c, [x, y, x + 3, y - 3, x, y - 6], 'rgba(255,255,255,0.85)', 1.6); }
    function bowl(c, fill, broth) {
        smooth(c, [-14, -2, 14, -2, 12, 7, 6, 12, -6, 12, -12, 7], fill, INK, 1.6);
        ell(c, 0, -2, 13.4, 5, '#f4ead6', INK, 1.4); ell(c, 0, -1.6, 11, 3.6, broth);
        line(c, [-9, 4, -6, 9], 'rgba(255,255,255,0.45)', 2);
    }
    Object.assign(ICONS, {
        83: (c) => { bowl(c, '#5f97b8', '#e8a24a'); for (const [x, y, col] of [[-6, -2, '#ee6f2c'], [5, -2.6, '#ee6f2c'], [0, -0.6, '#f6e2a4'], [-1.6, -3.4, '#5a9d52'], [7, -0.6, '#5a9d52']]) ell(c, x, y, 1.9, 1.2, col); steam(c, -7); },
        84: (c) => { box(c, -9, -6, 18, 18, 4, '#d8404a', INK, 1.5); box(c, -7, -4, 3, 13, 1.5, 'rgba(255,255,255,0.4)'); box(c, -5, 0, 11, 8, 1.4, '#fbf0d6', INK, 0.9); produce(c, 3, 0.5, 4, 0.32); smooth(c, [-10, -12, 10, -12, 11, -6, 7, -4.6, 3, -6, -3, -4.6, -7, -6, -11, -6], '#f0c9a0', INK, 1.4); line(c, [-8, -8, 8, -8], '#c65b4e', 1.4); },
        85: (c) => { poly(c, [-12, -7, 12, -9, 1, 13], '#f5cb58', INK, 1.6); smooth(c, [-14, -6, -11, -11, 0, -12.6, 12, -12, 14, -8, 0, -7], '#cf8f4a', INK, 1.5); for (const [x, y] of [[-3, -2], [5, -3], [1.6, 4.6]]) { ell(c, x, y, 2.9, 2.6, '#d8473a', '#96302a', 0.8); } for (const [x, y, a] of [[1, -4, 0.6], [-1, 3, -0.8]]) leaf(c, x, y, 4, 1.4, a, '#5f9b41'); line(c, [-9, -9.4, 8, -10], '#e8b776', 1.4); },
        86: (c) => { plate(c); smooth(c, [-11, 3, -11, -5, 0, -9, 11, -5, 11, 3, 0, 8], '#eebb48', INK, 1.5); ell(c, 0, -4.6, 9.6, 4, '#f9dc7e', '#b98a2a', 0.8); for (const [x, y] of [[-4, -5], [1, -6], [4, -3.6], [-1, -3]]) ell(c, x, y, 1, 0.8, '#d99a2a'); line(c, [2, 6.4, 2, -1], '#c98f30', 1); line(c, [2, -1, 10, 2], '#c98f30', 1); },
        87: (c) => { smooth(c, [-14, 0, 14, 0, 11, 9, 0, 12, -11, 9], '#b9b4c0', INK, 1.5); ell(c, 0, 0, 14, 7, '#d8974a', INK, 1.5); ell(c, 0, -0.4, 10.6, 4.8, '#e8762c', '#a5502e', 0.8); for (let i = 0; i < 12; i++) ell(c, Math.cos(i * TAU / 12) * 12.4, Math.sin(i * TAU / 12) * 6, 1.7, 1.3, '#f0c07a', '#9b5f2c', 0.6); smooth(c, [-4, -1, -2, -5, 0, -8, 3, -5, 4, -1, 0, 1], '#fffaf0', '#cdbfae', 1); },
        88: (c) => { plate(c); smooth(c, [-13, 3, -9, -4, 3, -6, 12, -2, 11, 4, 0, 8, -9, 7], '#6d3f86', INK, 1.5); smooth(c, [-9, 2, -6, -2, 3, -4, 9, -1, 7, 2.4, 0, 5], '#f1ddb0'); for (const [x, y, col] of [[-5, 1, '#a4563a'], [-1, -1, '#d8473a'], [3, 1, '#a4563a'], [6, -0.6, '#d8473a'], [0, 2.4, '#a4563a']]) ell(c, x, y, 2, 1.5, col); leaf(c, 2, -1, 4.6, 1.5, 0.7, '#5f9b41'); line(c, [11, -1, 14.6, -5], '#47752f', 2.4); },
        89: (c) => { box(c, -15.4, -1, 5, 4.6, 2, '#59616e', INK, 1.3); box(c, 10.4, -1, 5, 4.6, 2, '#59616e', INK, 1.3); bowl(c, '#6b7482', '#a5602f'); for (const [x, y, col] of [[-6, -2, '#f1d79a'], [4, -3, '#f1d79a'], [0, -0.6, '#7a3c24'], [7, -1, '#ee6f2c'], [-2, -3.6, '#ee6f2c']]) ell(c, x, y, 2.2, 1.4, col); steam(c, -7); },
        90: (c) => { for (const [x, y] of [[-5, 3], [3, -2]]) { smooth(c, [x - 8, y + 1, x - 5, y - 6, x + 5, y - 7, x + 9, y - 1, x + 6, y + 6, x - 5, y + 7], '#d8974a', INK, 1.5); smooth(c, [x - 5.4, y + 0.6, x - 3, y - 4, x + 4, y - 4.6, x + 6.4, y - 0.8, x + 3.8, y + 3.6, x - 3.4, y + 4.4], '#f9dfa0'); for (const [a, b] of [[-2, -1], [2, 1], [3, -2], [-1, 2]]) line(c, [x + a, y + b, x + a + 1.4, y + b - 0.8], '#5f9b41', 1.3); } produce(c, 11, 9, 8, 0.44); },
        91: (c) => { c.beginPath(); c.rect(-16, -16, 32, 32); c.clip(); c.translate(0, 23); c.scale(1.7, 1.7); lilyStem(c); },
        92: (c) => { smooth(c, [-9, -6, 9, -6, 12, 6, 8, 12, -8, 12, -12, 6], '#efe8d6', INK, 1.6); smooth(c, [-8, -6, 0, -14, 8, -6, 0, -3], '#fdfcf7', INK, 1.3); line(c, [-9, -5, 0, -3, 9, -5], '#b8382e', 2.4); kanji(c, 'mountain', 0, 4.4, 4, '#a8332c', 1.4); for (const [x, y] of [[-3, -9], [2, -10], [4, -7.6]]) ell(c, x, y, 0.8, 0.8, '#c9d2d6'); },
    });
    function icon(c, id) { c.lineCap = c.lineJoin = 'round'; if (ICONS[id]) ICONS[id](c); else ell(c, 0, 0, 9, 9, '#ccc', INK); }

    // =====================================================================
    // Cache: static pictures are rendered once per scale
    // =====================================================================
    const cache = new Map();
    // stamp draws a cached picture with its origin at (x, y). half/up/down are
    // the extents around the origin; skew leans the top (wind, being hit).
    function stamp(ctx, scale, name, half, up, down, draw, x, y, skew) {
        const key = scale + '|' + name;
        let img = cache.get(key);
        if (!img) {
            img = document.createElement('canvas');
            img.width = Math.ceil(half * 2 * scale); img.height = Math.ceil((up + down) * scale);
            const c = img.getContext('2d');
            c.scale(scale, scale); c.translate(half, up); c.lineCap = c.lineJoin = 'round';
            draw(c); cache.set(key, img);
        }
        const w = img.width / scale, h = img.height / scale;
        if (!skew) {
            const snap = (v) => Math.round(v * scale) / scale;
            ctx.drawImage(img, snap(x - half), snap(y - up), w, h);
            return;
        }
        ctx.save(); ctx.translate(x, y); ctx.transform(1, 0, -skew, 1, 0, 0);
        ctx.drawImage(img, -half, -up, w, h); ctx.restore();
    }
    function clearStamps() { cache.clear(); }

    const urls = new Map();
    function iconURL(id) {
        if (!urls.has(id)) {
            const k = document.createElement('canvas'); k.width = k.height = 96;
            const c = k.getContext('2d'); c.scale(3, 3); c.translate(16, 16); icon(c, id);
            urls.set(id, k.toDataURL());
        }
        return urls.get(id);
    }

    // =====================================================================
    // Rooms of the public buildings (by building kind: 3 hall, 4 carpenter,
    // 7 forge, 8 market, 9 hospital)
    // =====================================================================
    const ROOMS = {
        3: { wall: ['#e9dfc8', '#d2c4a4'], low: ['#4b3934', '#6b534a'], floor: 'tatami' },
        4: { wall: ['#a88363', '#8c6a50'], low: ['#4b3934', '#6b534a'], floor: 'planks' },
        7: { wall: ['#a59c9b', '#8b8385'], low: ['#6f6870', '#7d7680'], floor: 'slabs' },
        8: { wall: ['#e6d9b8', '#cdbc92'], low: ['#4b3934', '#6b534a'], floor: 'planks' },
        9: { wall: ['#ebe6d6', '#d3ccb8'], low: ['#5b6b5a', '#74866f'], floor: 'planks' },
    };

    function roomFloor(c, style, x0, y0, x1, y1) {
        if (style === 'tatami') { tatami(c, x0, y0, x1, y1); return; }
        if (style === 'planks') {
            c.save(); c.translate(x0, y0);
            for (let ty = 0; ty < (y1 - y0) / T; ty++) for (let tx = 0; tx < (x1 - x0) / T; tx++) planks(c, tx, ty);
            c.restore();
            return;
        }
        const s = style === 'parquet' ? 16 : style === 'tiles' ? 16 : 32;
        for (let y = y0, j = 0; y < y1; y += s, j++) for (let x = x0, i = 0; x < x1; x += s, i++) {
            const h = hash(i, j, 61);
            if (style === 'tiles') {
                c.fillStyle = (i + j) % 2 ? '#f4f8f5' : '#cfe3de'; c.fillRect(x, y, s, s);
                c.strokeStyle = 'rgba(90,130,130,0.22)'; c.lineWidth = 0.8; c.strokeRect(x, y, s, s);
            } else if (style === 'parquet') {
                c.fillStyle = ['#a86b45', '#b2744c', '#9f633f'][h * 3 | 0]; c.fillRect(x, y, s, s);
                for (let k = 1; k < 4; k++) (i + j) % 2 ? line(c, [x + k * 4, y, x + k * 4, y + s], 'rgba(74,38,26,0.3)', 0.9) : line(c, [x, y + k * 4, x + s, y + k * 4], 'rgba(74,38,26,0.3)', 0.9);
                c.strokeStyle = 'rgba(74,38,26,0.42)'; c.lineWidth = 1; c.strokeRect(x, y, s, s);
            } else {
                c.fillStyle = '#6a636b'; c.fillRect(x, y, s, s);
                box(c, x + 1, y + 1, s - 2, s - 2, 5, ['#928a8f', '#9b9397', '#8a8288'][h * 3 | 0]);
                line(c, [x + 5, y + 4, x + s - 9, y + 4], 'rgba(255,255,255,0.14)', 1.6);
                if (h > 0.7) line(c, [x + 9, y + 11, x + 16, y + 17, x + 14, y + 24], 'rgba(50,42,52,0.3)', 1);
            }
        }
    }
    function rug(c, x, y, w, h, a, b, round) {
        box(c, x, y, w, h, round || 5, a, INK, 1.3); box(c, x + 4, y + 4, w - 8, h - 8, round || 3, null, b, 2);
        if (!round) for (let i = 3; i < h - 2; i += 5) { line(c, [x - 4, y + i, x, y + i], b, 1.6); line(c, [x + w, y + i, x + w + 4, y + i], b, 1.6); }
    }
    // scroll: a hanging painting of mountains in the mist.
    function scroll(c, x, y) {
        box(c, x - 13, y - 52, 26, 52, 0.6, '#5b6b5a', INK, 1.2); box(c, x - 9.6, y - 44, 19.2, 37, 0.4, '#efe8d4', INK, 0.8);
        smooth(c, [x - 9, y - 12, x - 3, y - 27, x + 2, y - 20, x + 6, y - 31, x + 9, y - 22, x + 9, y - 9, x - 9, y - 9], 'rgba(60,72,84,0.5)'); ell(c, x - 3, y - 36, 3, 3, '#b8443a');
        for (const b of [-52, 0]) { line(c, [x - 16, y + b, x + 16, y + b], INK, 4); line(c, [x - 15, y + b, x + 15, y + b], '#6b4c3f', 2); }
    }
    function frame(c, x, y, w, h, draw) {
        box(c, x - w / 2, y - h, w, h, 2, '#c99659', INK, 1.3);
        c.save(); c.beginPath(); c.rect(x - w / 2 + 3, y - h + 3, w - 6, h - 6); c.clip(); c.translate(x, y - h / 2); draw(c); c.restore();
    }

    // roomInside: floor, walls and what hangs on them. The origin is the middle
    // of the bottom edge; w and h are in tiles, walls included.
    function roomInside(c, kind, w, h, night) {
        const s = ROOMS[kind], X = w * 16, H = h * T, L = -X + T, R = X - T, top = -H + T, sky = -H - 46;
        const at = (tx) => -X + tx * T + 16; // middle of a column
        roomFloor(c, s.floor, L, top, R, -T);
        // The doorway, with daylight on the mat.
        c.fillStyle = '#3a2826'; c.fillRect(-16, -T, 32, 26);
        c.fillStyle = vgrad(c, -T, -6, night ? 'rgba(80,90,150,0.2)' : 'rgba(255,236,180,0.35)', night ? 'rgba(80,90,150,0.6)' : 'rgba(255,240,196,0.95)'); c.fillRect(-16, -T, 32, 26);
        // Floor coverings.
        if (kind === 3) {
            c.fillStyle = '#9c3f45'; c.fillRect(-22, top + 4 * T - 8, 44, 4 * T + 8 - T); line(c, [-17, top + 4 * T - 8, -17, -T], '#e2b24e', 2); line(c, [17, top + 4 * T - 8, 17, -T], '#e2b24e', 2);
            rug(c, -84, top + T - 6, 168, 92, '#9c3f45', '#e2b24e');
        } else if (kind === 8) rug(c, at(8) - 14, top + 3 * T + 4, 124, 40, '#4f86a8', '#f2dfae');
        else if (kind === 4) for (let i = 0; i < 90; i++) { const a = at(3) + hash(i, 1, 71) * 150, b = top + 2.2 * T + hash(i, 2, 71) * 90; ell(c, a, b, 1 + hash(i, 3, 71) * 1.8, 0.8, i % 3 ? '#ecc98f' : '#d8ab6c'); }
        else if (kind === 7) for (const [x, y, r] of [[at(3) + 16, top + 40, 44], [at(5), top + 86, 30], [at(1), top + 190, 26]]) ell(c, x, y, r, r * 0.45, 'rgba(38,28,34,0.22)');
        // Light falling from the windows.
        const wins = { 3: [2, 120], 4: [-64, 28], 7: [-32, 150], 8: [36, 124], 9: [-10, 58] }[kind];
        if (!night) for (const x of wins) poly(c, [x - 15, top, x + 15, top, x + 34, top + 62, x - 4, top + 62], 'rgba(255,248,206,0.17)');
        else { c.fillStyle = 'rgba(40,24,52,0.16)'; c.fillRect(L, top, R - L, H - 2 * T); }

        // Back wall.
        const base = top + 2;
        c.fillStyle = vgrad(c, sky, base, s.wall[0], s.wall[1]); c.fillRect(L, sky, R - L, base - sky);
        if (kind === 4) for (let x = L + 16; x < R; x += 16) line(c, [x, sky, x, base], 'rgba(92,54,34,0.4)', 1.1);
        else if (kind === 7) for (let y = sky + 1, j = 0; y < base - 4; y += 10, j++) for (let x = L - (j % 2) * 9, i = 0; x < R; x += 18, i++) { const a = Math.max(L, x + 1), b = Math.min(R, x + 17); if (b > a) box(c, a, y, b - a, 8.4, 2, ['#9c9395', '#aea5a4', '#928a8e'][hash(i, j, 63) * 3 | 0]); }
        else for (let x = L + 12; x < R; x += 24) kind === 9 ? line(c, [x, sky, x, base - 22], 'rgba(110,160,155,0.2)', 6) : line(c, [x, sky, x, base - 22], 'rgba(150,100,50,0.14)', 7);
        if (kind !== 7) {
            c.fillStyle = s.low[0]; c.fillRect(L, base - 22, R - L, 22); line(c, [L, base - 22, R, base - 22], INK, 1.3); line(c, [L, base - 20, R, base - 20], s.low[1], 2.4);
            for (let x = L + 16; x < R; x += 32) box(c, x - 12, base - 16, 24, 11, 2, s.low[1]);
        }
        line(c, [L, base, R, base], INK, 2.2);
        c.fillStyle = 'rgba(40,24,40,0.18)'; c.fillRect(L, base + 1, R - L, 6);

        // What hangs on it.
        const drapes = { 3: '#9c3f45', 8: '#d8604f', 9: '#ffffff' }[kind], y = top - 26;
        for (const x of wins) roomWindow(c, x, y + 2, 26, 27, night, drapes);
        if (kind === 3) {
            frame(c, -50, y + 5, 50, 36, (k) => { // the town's map
                k.fillStyle = '#a8d072'; k.fillRect(-30, -20, 60, 40); k.fillStyle = '#d9c39d'; k.fillRect(-30, -2, 60, 4); k.fillRect(-2, -20, 4, 40);
                for (const [a, b] of [[-15, -9], [-8, -9], [9, -9], [15, -9], [-13, 8], [9, 8]]) box(k, a - 2.5, b - 2, 5, 4, 1, '#b5563f', INK, 0.7);
                ell(k, 17, 9, 5, 3, '#4d9fc4');
            });
            for (const x of [36, 90]) { poly(c, [x - 8, sky + 10, x + 8, sky + 10, x + 8, sky + 44, x, sky + 38, x - 8, sky + 44], '#5a7fa8', INK, 1.3); ell(c, x, sky + 23, 4.6, 4.6, '#f3cf6a', INK, 1); }
            scroll(c, 159, y + 12);
        } else if (kind === 8) {
            box(c, 60, sky + 8, 42, 34, 2, '#3f5148', INK, 1.4); box(c, 57, sky + 5, 48, 5, 1.5, '#a8713f', INK, 1);
            for (let i = 0; i < 3; i++) { produce(c, [1, 4, 9][i], 68, sky + 18 + i * 9, 0.3); line(c, [76, sky + 18 + i * 9, 88 + i * 2, sky + 18 + i * 9], '#f4f0e0', 1.3); line(c, [92, sky + 18 + i * 9, 97, sky + 18 + i * 9], '#f3cf6a', 1.5); }
            for (let i = 0; i < 6; i++) { const a = at(1) - 8 + i * 27; line(c, [a, sky + 1, a, sky + 9], '#8d6444', 1.4); i % 2 ? [0, 5, 10].forEach((d) => ell(c, a + (d % 2 ? 2.4 : -1.6), sky + 10 + d * 0.8, 3.2, 2.9, '#f4ead6', INK, 0.9)) : [0, 4, 8].forEach((d) => limb(c, a - 2 + d * 0.4, sky + 10, a - 3.4 + d * 0.9, sky + 19, 1.6, '#d8404a')); }
        } else if (kind === 9) {
            box(c, 92, sky + 10, 22, 22, 4, '#fff', INK, 1.4); box(c, 100.6, sky + 13.5, 4.8, 15, 1, '#d0473f'); box(c, 95.5, sky + 18.6, 15, 4.8, 1, '#d0473f');
            box(c, 128, sky + 6, 30, 40, 2, '#fffaf0', INK, 1.3); // eye chart
            for (let j = 0; j < 4; j++) for (let i = 0; i <= j; i++) { const q = 4.4 - j * 0.8; c.fillStyle = '#4a3a44'; c.fillRect(143 + (i - j / 2) * (q + 2.4) - q / 2, sky + 11 + j * 8, q, q); }
        } else if (kind === 4) {
            const saw = (x, k) => { c.save(); c.translate(x, y - 14); c.scale(k, k); poly(c, [-16, -3, 12, -6, 12, 4, -16, 2], '#cfd6dc', INK, 1.2); for (let i = 0; i < 9; i++) line(c, [-14 + i * 3, 2.4, -12.6 + i * 3, 5], INK, 1); box(c, 11, -7, 10, 12, 3, '#b5472f', INK, 1.2); c.restore(); };
            saw(118, 1); saw(116, 0.7);
            frame(c, -18, y + 3, 38, 30, (k) => { k.fillStyle = '#5b8fc0'; k.fillRect(-20, -20, 40, 40); k.strokeStyle = '#eaf4ff'; k.lineWidth = 1.1; k.strokeRect(-10, -3, 20, 11); k.beginPath(); k.moveTo(-13, -3); k.lineTo(0, -10); k.lineTo(13, -3); k.stroke(); k.strokeRect(-3, 1, 6, 7); });
        } else if (kind === 7) {
            for (const [x, k, t] of [[0, 'pickaxe', 'gold'], [21, 'axe', 'copper'], [38, 'sword', 'iron']]) { ell(c, x, y - 24, 1.8, 1.8, INK); c.save(); c.translate(x, y - 20); c.rotate(Math.PI / 2 - 0.1); tool(c, k, t); c.restore(); }
            smooth(c, [86, y - 24, 100, y - 24, 101, y - 10, 93, y, 85, y - 10], '#5a7fa8', INK, 1.6); line(c, [93, y - 22, 93, y - 3], '#e2b24e', 2.4); line(c, [87, y - 14, 99, y - 14], '#e2b24e', 2.4);
        }

        // Side walls, the beams on top and the low wall in front.
        const wood = kind === 7 ? '#47434c' : TIMBER, hi = kind === 7 ? '#66616b' : TIMBER_HI;
        const beam = (x, by, bw, bh) => { box(c, x, by, bw, bh, 2, wood, INK, 1.4); if (bw > bh) line(c, [x + 4, by + 3, x + bw - 4, by + 3], hi, 2); else line(c, [x + 3, by + 4, x + 3, by + bh - 4], hi, 2); };
        beam(L - 14, sky - 4, 14, -sky - 2); beam(R, sky - 4, 14, -sky - 2);
        beam(L - 14, sky - 10, R - L + 28, 12);
        beam(L - 14, -T, -16 - L + 14, 27); beam(16, -T, R + 14 - 16, 27);
    }

    function heartShape(c, x, y, k) {
        c.save(); c.translate(x, y); c.scale(k, k); c.beginPath(); c.moveTo(0, 5); c.bezierCurveTo(-9, -1, -6, -8, 0, -3); c.bezierCurveTo(6, -8, 9, -1, 0, 5); paint(c, '#d8604f', INK, 1.4); c.restore();
    }

    const COUNTERS = { 7: ['#6d5a55', '#87716a', '#a08a80'], 8: ['#a8713f', '#855632', '#dcae6e'], 9: ['#f2f6f2', '#b9d2cc', '#8fc0ba'] };
    // counter, n tiles wide.
    function counter(c, n, kind) {
        const X = n * 16, [front, dark, top] = COUNTERS[kind] || COUNTERS[8];
        shadow(c, X, 5, 0, 0);
        box(c, -X + 1, -22, X * 2 - 2, 21, 2, front, INK, 1.5);
        for (let i = 0; i < n * 2; i++) box(c, -X + 4 + i * 16, -17, 10, 13, 1.5, null, dark, 1.4);
        box(c, -X - 1, -35, X * 2 + 2, 14, 3, top, INK, 1.5); line(c, [-X + 3, -32.5, X - 3, -32.5], 'rgba(255,255,255,0.4)', 1.8);
        const at = (i) => -X + 16 + i * 32;
        if (kind === 8) {
            // Cash register, scales and jars of candy.
            box(c, at(0) - 11, -45, 22, 14, 3, '#b5472f', INK, 1.4); poly(c, [at(0) - 9, -45, at(0) + 9, -45, at(0) + 7, -54, at(0) - 7, -54], '#d8604f', INK, 1.3); box(c, at(0) - 5, -52, 10, 5, 1, '#fff6d8', INK, 0.9);
            for (let i = 0; i < 6; i++) ell(c, at(0) - 6 + (i % 3) * 6, -41 + (i > 2 ? 4.5 : 0), 1.4, 1.3, '#f3e4c4');
            limb(c, at(2) + 4, -31, at(2) + 4, -47, 1.6, '#e2b24e'); limb(c, at(2) - 8, -45, at(2) + 16, -47, 1.4, '#e2b24e');
            for (const [x, y] of [[at(2) - 8, -38], [at(2) + 16, -40]]) { line(c, [x - 5, y, x, y - 7, x + 5, y], '#8d6444', 0.9); c.beginPath(); c.arc(x, y, 6, 0, Math.PI); c.closePath(); paint(c, '#f3cf6a', INK, 1.1); }
            produce(c, 1, at(2) - 8, -40, 0.3);
            for (const [x, col] of [[at(3) - 6, '#f0a7b8'], [at(3) + 7, '#8cc25a']]) { box(c, x - 5.5, -45, 11, 14, 3, 'rgba(225,242,244,0.9)', INK, 1.2); for (let i = 0; i < 6; i++) ell(c, x - 3 + (i % 3) * 3, -34 - (i / 3 | 0) * 3.4, 1.7, 1.6, col); box(c, x - 4.5, -48, 9, 4, 1.4, '#a8713f', INK, 1); }
        } else if (kind === 9) {
            ell(c, at(1), -10.5, 7, 7, '#fff', INK, 1.1); box(c, at(1) - 1.6, -15.5, 3.2, 10, 0.6, '#d0473f'); box(c, at(1) - 5, -12.1, 10, 3.2, 0.6, '#d0473f');
            poly(c, [at(0) - 11, -31, at(0) + 5, -31, at(0) + 8, -24, at(0) - 9, -24], '#fffdf4', INK, 1); for (let i = 0; i < 3; i++) line(c, [at(0) - 6, -29 + i * 1.9, at(0) + 4, -29 + i * 1.9], '#a9b6bb', 0.8);
            ell(c, at(1) + 6, -30, 5, 2.4, '#8d6444', INK, 1); c.beginPath(); c.arc(at(1) + 6, -31, 4.4, Math.PI, 0); c.closePath(); paint(c, '#f3cf6a', INK, 1.1); ell(c, at(1) + 6, -36, 1.2, 1.2, INK);
            box(c, at(3) - 5, -42, 10, 13, 2.5, '#7fb4d0', INK, 1.2); for (const [a, b, col] of [[-5, -49, '#f3a6b4'], [1, -52, '#fff3df'], [6, -48, '#f3cf6a']]) { line(c, [at(3) + a * 0.4, -41, at(3) + a, b], '#5f9b41', 1.4); for (let i = 0; i < 5; i++) ell(c, at(3) + a + Math.cos(i * 1.26) * 2.3, b + Math.sin(i * 1.26) * 2.3, 1.7, 1.7, col, INK, 0.5); ell(c, at(3) + a, b, 1.4, 1.4, '#e9a13b'); }
        } else {
            for (let i = 0; i < 3; i++) poly(c, [-X + 6 + i * 9, -26, -X + 9 + i * 9, -31, -X + 17 + i * 9, -31, -X + 15 + i * 9, -26], ['#d98a52', '#b8c0cc', '#f3cf6a'][i], INK, 1.1);
            c.save(); c.translate(X - 26, -28); tool(c, 'sword', 'gold'); c.restore();
        }
    }

    const SPINES = ['#b5472f', '#3f6f9a', '#5f8a4a', '#c99a3a', '#7a4f8a', '#4f8a88', '#a86a4a'];
    // shelf against the wall, n tiles wide.
    function shelf(c, n, kind) {
        const X = n * 16, med = kind === 9, body = med ? '#eef5f1' : kind === 3 ? '#7a4a34' : '#a8713f', back = med ? '#cfe3de' : kind === 3 ? '#54301f' : '#7d5230';
        shadow(c, X, 5, 0, 0);
        box(c, -X + 1, -68, X * 2 - 2, 67, 3, body, INK, 1.6);
        for (let i = 0; i < n; i++) {
            const x0 = -X + 5 + i * 32;
            for (let r = 0; r < 3; r++) {
                const y = -45 + r * 19;
                box(c, x0, y - 17, 22, 17, 1, back, INK, 1);
                const h = (k) => hash(i * 7 + k, r, 83);
                if (kind === 3) for (let k = 0, x = x0 + 1.5; k < 5; k++) { const w = 3 + h(k) * 1.8, t = 10 + h(k + 9) * 5; if (x + w > x0 + 21) break; box(c, x, y - t, w, t, 0.6, SPINES[h(k + 3) * 7 | 0], INK, 0.8); line(c, [x + 1, y - t + 3, x + w - 1, y - t + 3], '#f3cf6a', 1); x += w; }
                else if (med) for (let k = 0; k < 3; k++) { const x = x0 + 4 + k * 7, t = 7 + h(k) * 4; box(c, x - 2.6, y - t, 5.2, t, 1.4, ['#8fc7d8', '#d98f5a', '#a6cf8c', '#e9a0ac'][h(k + 5) * 4 | 0], INK, 0.9); box(c, x - 1.6, y - t - 2.6, 3.2, 2.8, 0.6, '#fff', INK, 0.8); line(c, [x - 1.6, y - t * 0.45, x + 1.6, y - t * 0.45], '#fff', 1.8); }
                else {
                    const what = (i + r * 2) % 5;
                    if (what === 0) for (let k = 0; k < 3; k++) { box(c, x0 + 2 + k * 6.6, y - 10, 5.4, 10, 1.6, ['#e98a4a', '#d8404a', '#8a5a9a'][k], INK, 0.9); box(c, x0 + 2.4 + k * 6.6, y - 12.4, 4.6, 3, 0.8, '#fbf0d6', INK, 0.8); }
                    else if (what === 1) for (let k = 0; k < 4; k++) produce(c, [2, 4, 8, 5][(k + i) % 4], x0 + 4 + k * 5, y - 5, 0.38);
                    else if (what === 2) for (const [a, b] of [[6, 4], [15, 4], [10.5, 9.6]]) { smooth(c, [x0 + a - 5, y - b + 4, x0 + a + 5, y - b + 4, x0 + a + 4, y - b - 3, x0 + a, y - b - 5, x0 + a - 4, y - b - 3], '#ead9b4', INK, 0.9); line(c, [x0 + a - 2, y - b - 2.6, x0 + a + 2, y - b - 2.6], '#b5472f', 1.1); }
                    else if (what === 3) for (let k = 0; k < 3; k++) box(c, x0 + 2 + (k === 2 ? 4 : 0) + (k % 2) * 9, y - (k === 2 ? 13 : 7), 9, 6.4, 1, ['#6fa0c8', '#e8b04a', '#c86a5a'][k], INK, 0.9);
                    else for (let k = 0; k < 2; k++) { ell(c, x0 + 6 + k * 10, y - 5, 4.6, 4.8, k ? '#5f97b8' : '#d3a26b', INK, 1); box(c, x0 + 3.6 + k * 10, y - 12, 4.8, 3.4, 1, k ? '#5f97b8' : '#d3a26b', INK, 0.9); }
                }
            }
        }
        box(c, -X - 1, -72, X * 2 + 2, 7, 2.5, med ? '#8fc0ba' : kind === 3 ? '#8f5b46' : '#c99659', INK, 1.4);
    }

    function deskBig(c, n) {
        const X = n * 16;
        shadow(c, X, 6, 0, 0);
        box(c, -X + 4, -24, X * 2 - 8, 23, 2, '#7a4a34', INK, 1.6);
        box(c, -X + 26, -20, X * 2 - 52, 17, 2, '#8f5b46', INK, 1.1); ell(c, 0, -11.5, 6, 6, '#f3cf6a', INK, 1.1); heartShape(c, 0, -11.2, 0.55);
        for (const s of [-1, 1]) for (const y of [-21, -13]) { box(c, s * (X - 15) - 8, y, 16, 7, 1.2, '#8f5b46', INK, 1); ell(c, s * (X - 15), y + 3.5, 1.3, 1.3, '#f3cf6a'); }
        box(c, -X, -37, X * 2, 14, 3, '#a8674a', INK, 1.6); box(c, -X + 16, -35.5, X * 2 - 32, 10, 2, '#4f7a5a');
        poly(c, [-14, -34, 6, -34, 8, -27, -13, -27], '#fffdf4', INK, 1); for (let i = 0; i < 3; i++) line(c, [-10, -32 + i * 1.9, 4, -32 + i * 1.9], '#9aa3ad', 0.8);
        ell(c, 17, -30, 3.4, 2.2, '#33405c', INK, 1); line(c, [17, -31, 23, -44], '#fbf8f1', 2.2); line(c, [17, -31, 23, -44], INK, 0.6);
        limb(c, -X + 14, -32, -X + 14, -46, 1.8, '#e2b24e'); poly(c, [-X + 5, -44, -X + 8, -54, -X + 20, -54, -X + 23, -44], '#6fae7c', INK, 1.3);
        for (let i = 0; i < 3; i++) box(c, X - 22, -35 - i * 3.6, 16, 4, 1, SPINES[i], INK, 0.9);
    }
    function benchSeat(c, n, kind) {
        const X = n * 16 - 3, col = kind === 9 ? ['#78aaa6', '#9accc4'] : ['#9c3f45', '#bd5a5c'];
        shadow(c, X, 4.5, 0, 0);
        for (const x of [-X + 5, X - 5]) limb(c, x, -10, x, -1, 3, '#7a5244');
        box(c, -X, -30, X * 2, 12, 3, '#a8713f', INK, 1.4); for (let x = -X + 8; x < X - 4; x += 9) line(c, [x, -28, x, -20], '#855632', 1.2);
        box(c, -X, -18, X * 2, 10, 4, col[0], INK, 1.4); line(c, [-X + 5, -15.5, X - 5, -15.5], col[1], 2.6);
    }
    function workbench(c, n) {
        const X = n * 16;
        shadow(c, X, 5, 0, 0);
        for (const x of [-X + 6, X - 6]) limb(c, x, -22, x, -2, 4, '#7a5236');
        box(c, -X + 6, -11, X * 2 - 12, 4, 1, '#94643e', INK, 1.1); box(c, -X + 14, -18, 17, 8, 1.5, '#b5472f', INK, 1.1);
        box(c, -X, -32, X * 2, 13, 2.5, '#d3a26b', INK, 1.5); for (const y of [-28.5, -25]) line(c, [-X + 3, y, X - 3, y], '#b98a58', 0.9);
        // A plank being cut, a saw, shavings and a vise.
        poly(c, [-X - 8, -34, 8, -37, 10, -32, -X - 6, -29], '#f0cf9c', INK, 1.2);
        c.save(); c.translate(-X + 16, -40); c.rotate(-0.5); poly(c, [-13, -2, 9, -4, 9, 3, -13, 1], '#cfd6dc', INK, 1.1); box(c, 8, -5, 8, 9, 2.5, '#b5472f', INK, 1.1); c.restore();
        box(c, X - 15, -39, 10, 9, 1.5, '#6d7382', INK, 1.2); limb(c, X - 18, -34, X - 2, -34, 1.2, '#a7adbb');
        for (const [x, y] of [[14, -28], [19, -25], [11, -24]]) { c.beginPath(); c.arc(x, y, 2.2, 0, 4.4); c.strokeStyle = '#f8e2b8'; c.lineWidth = 1.5; c.stroke(); }
    }
    function lumber(c, n) {
        const X = n * 16;
        shadow(c, X - 2, 5, 0, 0);
        for (let r = 0; r < 4; r++) for (let i = 0; i < 2; i++) {
            const x = -X + 3 + i * (X - 2) + (r % 2) * 1.5, y = -8 - r * 7;
            box(c, x, y, X - 5, 7, 1, ['#dcae72', '#cf9d60', '#e4bb84'][(r + i) % 3], INK, 1.2); line(c, [x + 4, y + 3.4, x + X - 12, y + 3], 'rgba(130,80,40,0.45)', 0.9);
        }
        box(c, -X + 1, -33, X * 2 - 4, 4, 1, '#94643e', INK, 1);
    }
    function anvil(c) {
        shadow(c, 15, 5, 0, 0);
        box(c, -11, -14, 22, 13, 2.5, '#a5764d', INK, 1.5); line(c, [-10, -9, 10, -9], '#6d7382', 2.4);
        smooth(c, [-20, -29, -9, -32, 15, -32, 16, -26, 8, -23, 8, -15, -8, -15, -8, -23, -15, -25], '#6d7382', INK, 1.7); line(c, [-9, -29.6, 12, -29.6], '#b4bac8', 2);
        box(c, 0, -34, 11, 3.6, 1, '#ff9d4a', INK, 0.9); // hot iron
    }
    function toolRack(c, n, kind) {
        const X = n * 16;
        shadow(c, X, 4, 0, 0);
        for (const x of [-X + 5, X - 5]) limb(c, x, -60, x, -2, 3.4, '#7a5236');
        for (const y of [-54, -30, -9]) box(c, -X + 2, y, X * 2 - 4, 5, 1.5, '#a8713f', INK, 1.2);
        const set = kind === 7 ? [['sword', 'iron'], ['axe', 'gold'], ['pickaxe', 'copper'], ['sword', 'gold'], ['pickaxe', 'iron'], ['axe', 'iron']] : [['axe', 'iron'], ['axe', 'copper'], ['pickaxe', 'stone'], ['axe', 'stone']];
        const m = n * 2;
        for (let i = 0; i < m; i++) { c.save(); c.translate(-X + (i + 0.5) * (X * 2 / m), -12); c.rotate(-Math.PI / 2); c.scale(1.25, 1.1); tool(c, ...set[i % set.length]); c.restore(); }
    }
    function furnace(c, n) {
        const X = n * 16;
        shadow(c, X, 6, 0, 0);
        box(c, -15, -116, 30, 60, 2, '#847c84', INK, 1.6); for (let j = 0; j < 5; j++) line(c, [-14, -108 + j * 10, 14, -108 + j * 10], '#6a636b', 1.2);
        c.beginPath(); c.moveTo(-X + 1, -1); c.lineTo(-X + 1, -44); c.quadraticCurveTo(-X + 4, -70, 0, -71); c.quadraticCurveTo(X - 4, -70, X - 1, -44); c.lineTo(X - 1, -1); c.closePath(); paint(c, vgrad(c, -70, 0, '#968e94', '#746c76'), INK, 1.8);
        c.save(); c.clip();
        for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) box(c, -X + 2 + i * 15 - (j % 2) * 7, -70 + j * 10, 13, 8.4, 2, ['#8a828a', '#a0979b', '#7f777f'][(i * 5 + j * 3) % 3]);
        c.restore();
        c.beginPath(); c.moveTo(-20, -9); c.lineTo(-20, -34); c.quadraticCurveTo(-18, -51, 0, -52); c.quadraticCurveTo(18, -51, 20, -34); c.lineTo(20, -9); c.closePath(); paint(c, '#33181a', INK, 1.8);
        ell(c, 0, -11, 17, 4, '#ff7a2a'); for (let i = 0; i < 7; i++) ell(c, -13 + i * 4.4, -10 - (i % 2) * 2, 3, 2.2, i % 3 ? '#4a2a2a' : '#ffb347', INK, 0.7);
        box(c, -X, -9, X * 2, 8, 2, '#5f5964', INK, 1.5); line(c, [-X + 4, -6.6, X - 4, -6.6], '#7d7680', 1.6);
    }
    // furnaceFire is the moving part.
    function furnaceFire(c, t) {
        for (let i = 0; i < 5; i++) {
            const x = -11 + i * 5.5, h = 17 + Math.sin(t * 7 + i * 2.1) * 5 + Math.sin(t * 11 + i) * 3, s = Math.sin(t * 5 + i) * 2.4;
            smooth(c, [x - 5, -11, x - 3 + s * 0.4, -11 - h * 0.5, x + s, -13 - h, x + 3 + s * 0.4, -11 - h * 0.5, x + 5, -11], '#f08a3a');
            smooth(c, [x - 2.6, -11, x + s * 0.6, -11 - h * 0.62, x + 2.6, -11], '#ffdf6e');
        }
        for (let i = 0; i < 6; i++) { const k = (t * 0.7 + i / 6) % 1; c.globalAlpha = 1 - k; ell(c, Math.sin(i * 9 + t) * 15 * k, -24 - k * 34, 1.3, 1.3, i % 2 ? '#ffe28a' : '#ff9d4a'); }
        c.globalAlpha = 1;
    }
    function tableTop(c) {
        shadow(c, 15, 5, 0, 0);
        for (const x of [-11, 11]) limb(c, x, -16, x, -2, 3, '#94643e');
        box(c, -16, -26, 32, 13, 3, '#dcae72', INK, 1.5); line(c, [-12, -23, 11, -23], 'rgba(255,255,255,0.45)', 1.8);
        ell(c, 0, -21, 7, 3, '#f4f8f8', INK, 1); produce(c, 1, 0, -25, 0.45);
    }
    function chair(c, v) {
        c.save(); if (v) c.scale(-1, 1);
        shadow(c, 9, 4, 0, 0);
        for (const x of [-7, 7]) limb(c, x, -10, x, -1, 2.2, '#94643e');
        limb(c, -8, -12, -9, -34, 3, '#c08e58'); box(c, -11, -34, 5, 18, 2, '#dcae72', INK, 1.2);
        box(c, -10, -16, 20, 7, 2.5, '#e4bb84', INK, 1.3); c.restore();
    }
    function potted(c, v) {
        shadow(c, 10, 4, 0, 0);
        const big = v % 2;
        for (const [a, l, w, col] of [[-1.1, 24, 6, GREEN[0]], [1.1, 24, 6, GREEN[0]], [-0.55, 31, 7, GREEN[1]], [0.55, 31, 7, GREEN[1]], [0, 36, 7.5, GREEN[2]]]) {
            c.save(); c.translate(0, -15); c.rotate(a * (big ? 0.8 : 1.05)); smooth(c, [0, 0, -w * 0.7, -l * 0.55, 0, -l, w * 0.7, -l * 0.55], col, INK, 1.2); line(c, [0, -3, 0, -l * 0.8], 'rgba(255,255,255,0.3)', 1); c.restore();
        }
        poly(c, [-10, -17, 10, -17, 7.5, -1, -7.5, -1], big ? '#c86a4a' : '#5f8fae', INK, 1.5); box(c, -11.5, -20, 23, 6, 2, big ? '#dd8562' : '#7fb0cc', INK, 1.4);
    }
    function crate(c, v, kind) {
        shadow(c, 15, 5, 0, 0);
        const y = -24;
        if (kind === 7) for (let i = 0; i < 9; i++) ell(c, -10 + (i % 5) * 5, y - 1 - (i > 4 ? 4 : 0), 4, 3.6, i % 4 === 1 ? '#d98a52' : ['#4a4650', '#5b5662'][i % 2], INK, 0.9);
        else { const k = [1, 2, 4, 6, 9, 11][v % 6]; for (let i = 0; i < 9; i++) produce(c, k, -9 + (i % 5) * 4.6 + (i > 4 ? 2.3 : 0), y - (i > 4 ? 6 : 1), 0.52, (hash(i, v, 5) - 0.5) * 0.8); }
        box(c, -15, y, 30, 23, 2, '#c99659', INK, 1.5);
        for (const a of [y + 7, y + 15]) line(c, [-14, a, 14, a], '#8d5f38', 1.2);
        for (const x of [-12, 12]) box(c, x - 3, y, 6, 23, 1, '#a8713f', INK, 1.1);
    }
    function barrel(c, v, kind) {
        shadow(c, 13, 5, 0, 0);
        smooth(c, [-11, -31, 11, -31, 15, -17, 11, -1, -11, -1, -15, -17], '#a8713f', INK, 1.6);
        for (const x of [-6, 0, 6]) line(c, [x, -29, x * 1.25, -16, x, -3], 'rgba(90,54,34,0.5)', 1.1);
        for (const y of [-25, -8]) line(c, [-13, y, 0, y + 2.4, 13, y], '#6d7382', 3);
        ell(c, 0, -31, 11.4, 4.6, '#7a5236', INK, 1.5);
        if (kind === 7) ell(c, 0, -31, 8.8, 3, '#4f86a8');
        else if (v % 2 && kind !== 4) for (let i = 0; i < 5; i++) ell(c, -6 + i * 3, -32 - (i % 2) * 2, 3, 2.8, '#d9534a', INK, 0.8);
        else ell(c, 0, -31, 8.6, 3, '#e8cf9a');
    }
    // patientBed covers two tiles; the origin is the bottom of the lower one.
    function patientBed(c) {
        shadow(c, 16, 5, 0, 0);
        for (const x of [-14, 14]) limb(c, x, -62, x, -50, 2.4, '#d8dfe2');
        box(c, -15, -64, 30, 10, 4, '#e8eef0', INK, 1.4);
        box(c, -14, -56, 28, 50, 4, '#fbfcfa', INK, 1.5); box(c, -10, -54, 20, 12, 5, '#ffffff', '#a9bcc0', 1.2);
        box(c, -14, -36, 28, 30, 3, '#8fc7bf', INK, 1.4); box(c, -14, -38, 28, 7, 3, '#dff1ed', INK, 1.1);
        for (const y of [-24, -15]) line(c, [-11, y, 11, y], '#a9dbd3', 2);
        for (const x of [-14, 14]) limb(c, x, -14, x, -1, 2.4, '#d8dfe2');
        box(c, -15, -12, 30, 7, 3, '#e8eef0', INK, 1.4);
    }

    return {
        WATER, SAND, DIRT, STONE, SWAMP, GRASS, SNOW, PATH, FLOOR, CAVE, GROUND,
        hash, ground, stamp, clearStamps, iconURL, icon,
        tree, rock, wheat, crop, wall, door, bed, chest, market, hospital, saleSign, lily, torii, shrine, rulesBoard, chochin, vulto, stranger, charm, kanji, kawara,
        roomInside, homeDoor, counter, shelf, deskBig, benchSeat, workbench, lumber, anvil, toolRack, furnace, furnaceFire, tableTop, chair, potted, crate, barrel, patientBed,
        house, room, hall, clockHands, carpenter, fountain, fountainWater, board, lamp, fence, litter, arrowDown, trestle, umbrella, heart,
        ore, ladderUp, ladderDown, mineEntrance, forge, forgeFire, bobber,
        setSeason, sleeper, human, LOOK, LOOK_FIELDS, decodeLook, NPC_LOOKS, MOBS, MOB_TOP, ANIMALS, MOUNTS, SEAT,
    };
})();
