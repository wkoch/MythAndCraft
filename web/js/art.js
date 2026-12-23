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
    const INK = '#4a3230';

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
    function shadow(c, rx, ry, x, y) { ell(c, x || 0, y || 0, rx, ry, 'rgba(38,34,62,0.24)'); }

    // =====================================================================
    // Ground
    // =====================================================================
    // Kinds, bottom layer first. Each kind spills a little over the ones
    // before it, which turns tile borders into soft, irregular edges.
    const WATER = 0, SAND = 1, DIRT = 2, STONE = 3, SWAMP = 4, GRASS = 5, SNOW = 6;
    const GROUND = [
        { base: '#3f94bd' },
        { base: '#ecd6a0', rim: '#cfae74', hi: '#f6e5b8', lo: '#dfc288' },
        { base: '#b38659', rim: '#8a6342', hi: '#c49a6b', lo: '#a0754c' },
        { base: '#aeaaa3', rim: '#85807d', hi: '#c0bcb3', lo: '#9b9692' },
        { base: '#66754a', rim: '#475437', hi: '#768656', lo: '#566440' },
        null, // grass: see GRASSES
        { base: '#eff4fa', rim: '#b9cbe0', hi: '#ffffff', lo: '#dce7f3' },
    ];

    // Seasons change the grass and the leaves: 0 spring, 1 summer, 2 autumn, 3 winter.
    let season = 0;
    const GRASSES = [
        { base: '#86b655', rim: '#5d8a3f', hi: '#9cc765', lo: '#74a54a', tufts: ['#659645', '#aed476'], flowers: 0.13 },
        { base: '#8fb04a', rim: '#64843a', hi: '#a9c25a', lo: '#7b9c40', tufts: ['#6c8c3a', '#bccd6c'], flowers: 0.07 },
        { base: '#b9a653', rim: '#8b7238', hi: '#cdb965', lo: '#a58f45', tufts: ['#8d7a38', '#dcc678'], flowers: 0.015 },
        { base: '#b4c5ac', rim: '#8ba08c', hi: '#ccd9c6', lo: '#a0b49b', tufts: ['#84997f', '#dbe6d6'], flowers: 0 },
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
        } else if (kind === WATER) {
            for (let i = 0; i < 2; i++) if (r() < 0.55) { const a = px(), b = py(), w = 4 + r() * 5; line(c, [a - w, b, a, b - 2.6, a + w, b], 'rgba(150,212,226,0.42)', 1.4); }
        }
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
                g.addColorStop(0, v > 0.5 ? 'rgba(44,118,166,0.35)' : 'rgba(92,178,204,0.28)'); g.addColorStop(1, 'rgba(60,140,180,0)');
                c.fillStyle = g; c.fillRect(x * T - 18, y * T - 18, 68, 68);
                decorate(c, WATER, x, y);
            }
            blob(c, land.cells, land.notches, 12, '#5fb4cb');
            blob(c, land.cells, land.notches, 8, '#8fd0d8');
            blob(c, land.cells, land.notches, 6, '#dff3ee');
        }
        for (let k = SAND; k <= SNOW; k++) {
            const g = GROUND[k];
            const { cells, notches } = region((x, y) => at(x, y) === k);
            if (!cells.length) continue;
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
        oak: ['#2f5a34', '#417a3d', '#5f9e47', '#8cc25a'],
        lime: ['#46662c', '#5f8a34', '#86b144', '#b5d464'],
        swamp: ['#2f4640', '#42605a', '#5b7d6c', '#83a386'],
        dark: ['#2f5630', '#42743a', '#5b9444', '#83b552'],
        blossom: ['#8a4f6a', '#cf7f9d', '#eda9bd', '#fbd9e0'],
        orange: ['#7a3f25', '#a85a2c', '#d58338', '#f0b254'],
        red: ['#6d2f2a', '#9c4030', '#c65b3c', '#e58c57'],
        gold: ['#7d5a22', '#aa8230', '#d3ac40', '#efd272'],
        frost: ['#5d6f70', '#7d9290', '#a7bab6', '#f0f6f8'],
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
        trunk(c, 4.6, 26, '#8d6444', '#6d4a35');
        const j = () => (r() - 0.5) * 5;
        foliage(c, [[-15 + j(), -31 + j(), 12], [15 + j(), -32 + j(), 12.5], [0, -30, 12], [-10 + j(), -45 + j(), 13], [11 + j(), -46 + j(), 13], [j(), -57 + j(), 12.5]], pal, v * 17 + 3);
    }

    function pine(c, v, snowy) {
        const r = rng(v * 13 + 9);
        shadow(c, 17, 6, 2, 0);
        trunk(c, 3.4, 14, '#7d5840', '#5e4132');
        const tone = snowy ? ['#2c5254', '#3d6c66', '#558879'] : ['#274d3c', '#37694a', '#4f8a57'];
        for (let i = 0; i < 4; i++) {
            const w = 21 - i * 4.3, y = -9 - i * 13, h = 21;
            const pts = [0, y - h, w * 0.45, y - h * 0.4];
            for (let k = 0; k <= 6; k++) pts.push(w - k * w / 3, y + (k % 2 ? 2.5 : -1.2) - Math.abs(k - 3) * 0.9 + r());
            pts.push(-w * 0.45, y - h * 0.4);
            smooth(c, pts, tone[1], tone[0], 2);
            smooth(c, [0, y - h + 2, w * 0.1, y - h * 0.5, -w * 0.1, y - 4, -w * 0.72, y - 4, -w * 0.36, y - h * 0.45], tone[2]);
            if (snowy) smooth(c, [0, y - h - 0.5, w * 0.36, y - h * 0.48, w * 0.1, y - h * 0.36, -w * 0.14, y - h * 0.44, -w * 0.5, y - h * 0.26, -w * 0.4, y - h * 0.5], '#f6fafe');
        }
    }

    function swampTree(c, v) {
        const r = rng(v * 41 + 2);
        shadow(c, 19, 7, 2, 0);
        trunk(c, 4.4, 34, '#6e5d52', '#51433e');
        limb(c, -2, -28, -13, -39, 2.6, '#6e5d52'); limb(c, 2, -26, 14, -36, 2.4, '#6e5d52');
        foliage(c, [[-14, -42, 10.5], [14, -40, 10.5], [0, -48, 13]], LEAVES.swamp, v * 7 + 1);
        for (let i = 0; i < 9; i++) {
            const x = -21 + i * 5.2 + r() * 2, l = 8 + r() * 12;
            line(c, [x, -38, x + 1.5, -38 + l * 0.6, x, -38 + l], i % 2 ? '#6d8f79' : '#4c6b62', 1.7);
        }
    }

    // Broadleaf trees by season; one is picked per tree.
    const SEASON_LEAVES = [
        [LEAVES.oak, LEAVES.lime, LEAVES.blossom, LEAVES.oak],
        [LEAVES.oak, LEAVES.lime, LEAVES.dark, LEAVES.dark],
        [LEAVES.orange, LEAVES.gold, LEAVES.red, LEAVES.orange],
        [LEAVES.frost, LEAVES.frost, LEAVES.frost, LEAVES.frost],
    ];

    // tree picks a species from the ground it stands on.
    function tree(c, v, kind) {
        if (kind === SNOW) return pine(c, v, true);
        if (kind === SWAMP) return swampTree(c, v);
        if (v % 5 === 3) return pine(c, v, season === 3);
        broadleaf(c, v, SEASON_LEAVES[season][v % 5 === 4 ? 3 : v % 5]);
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
        else if (kind !== STONE && v % 3) smooth(c, [-11, -12, -6, top - 0.5, 1, top, 2, -15, -4, -14], '#7fa650', '#5a7f3d', 0.8);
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

    // =====================================================================
    // Structures (origin: middle of the tile's bottom edge)
    // =====================================================================
    function wall(c, wood) {
        const f = wood ? ['#b98552', '#8a5d39', '#d3a26b'] : ['#b06a52', '#80473c', '#cb8a6c'];
        box(c, -16, -50, 32, 26, 2, f[2], INK, 1.4);
        box(c, -16, -25, 32, 25, 1.5, f[0], INK, 1.4);
        if (wood) {
            for (let i = 0; i < 4; i++) { line(c, [-8 + i * 8 - 8, -24, -16 + i * 8, -1], f[1], 1.1); line(c, [-16 + i * 8, -49, -16 + i * 8, -26], 'rgba(120,78,46,0.45)', 1); }
            for (const x of [-12, -4, 4, 12]) { ell(c, x, -21, 0.9, 0.9, f[1]); ell(c, x, -4, 0.9, 0.9, f[1]); }
        } else {
            for (let row = 0; row < 3; row++) for (let i = -1; i < 3; i++) {
                const x = Math.max(-15, -16 + i * 14 + (row % 2) * 7 + 1), x1 = Math.min(15, -16 + i * 14 + (row % 2) * 7 + 13);
                if (x1 - x > 2) box(c, x, -23.6 + row * 7.8, x1 - x, 6.4, 1.6, (row + i) % 3 ? '#c17a5f' : '#a86049');
            }
            line(c, [-13, -46, 13, -46], 'rgba(255,230,205,0.35)', 2);
        }
    }

    function door(c, open) {
        const wood = '#a8713f';
        if (open) {
            box(c, -15, -46, 5, 46, 1.5, '#8a5d39', INK, 1.3);
            box(c, 10, -46, 5, 46, 1.5, '#8a5d39', INK, 1.3);
            box(c, -16, -49, 32, 6, 2, '#9b6a42', INK, 1.3);
            poly(c, [-10, -43, -4, -39, -4, 3, -10, 0], wood, INK, 1.2);
            ell(c, -5.6, -18, 1.1, 1.4, '#f0c65a');
            return;
        }
        box(c, -16, -49, 32, 49, 3, '#8a5d39', INK, 1.4);
        c.beginPath(); c.moveTo(-11, 0); c.lineTo(-11, -32); c.quadraticCurveTo(-11, -44, 0, -44); c.quadraticCurveTo(11, -44, 11, -32); c.lineTo(11, 0); c.closePath();
        paint(c, wood, INK, 1.3);
        for (const x of [-4, 4]) line(c, [x, -42, x, -1], '#845530', 1.1);
        line(c, [-10, -31, 5, -31], '#5b4a4a', 2.4); line(c, [-10, -10, 5, -10], '#5b4a4a', 2.4);
        ell(c, 7, -20, 2, 2, '#f3cf6a', INK, 0.9);
    }

    function bed(c) {
        shadow(c, 16, 4, 1, 0);
        box(c, -14, -44, 28, 16, 4, '#a8713f', INK, 1.4);
        box(c, -13.5, -36, 27, 35, 3, '#f7f0e2', INK, 1.4);
        box(c, -10, -35, 20, 10, 4.5, '#ffffff', '#b9ab9d', 1);
        c.beginPath(); c.moveTo(-13.5, -21); c.quadraticCurveTo(0, -25, 13.5, -21); c.lineTo(13.5, -3); c.quadraticCurveTo(0, 1, -13.5, -3); c.closePath();
        paint(c, '#d6695f', INK, 1.4);
        c.beginPath(); c.moveTo(-13, -20.6); c.quadraticCurveTo(0, -24.6, 13, -20.6); c.lineTo(13, -16.5); c.quadraticCurveTo(0, -20.4, -13, -16.5); c.closePath(); paint(c, '#f3a08c');
        for (const [x, y] of [[-7, -10], [0, -7], [7, -10]]) ell(c, x, y, 1.6, 1.6, '#f6c6a8');
        box(c, -15, -5, 30, 5, 2, '#8d5c36', INK, 1.3);
    }

    function chest(c) {
        shadow(c, 15, 4.5, 1, -1);
        box(c, -13, -16, 26, 15, 2.5, '#a9713d', INK, 1.5);
        c.beginPath(); c.moveTo(-14, -15); c.lineTo(-14, -20); c.quadraticCurveTo(-13, -28, 0, -28); c.quadraticCurveTo(13, -28, 14, -20); c.lineTo(14, -15); c.closePath(); paint(c, '#c48a4c', INK, 1.5);
        line(c, [-10, -23.5, 0, -26, 9, -23.5], 'rgba(255,232,190,0.55)', 1.8);
        for (const x of [-9, 9]) { line(c, [x, -26 + 1, x, -2], '#e2b24e', 2.6); }
        line(c, [-13, -9, 13, -9], '#8a5930', 1);
        box(c, -3.4, -18.5, 6.8, 8, 1.8, '#f3cf6a', INK, 1.1); ell(c, 0, -15, 1.1, 1.4, INK);
    }

    // Market stall, three tiles wide.
    function market(c) {
        shadow(c, 53, 8, 2, -1);
        for (const x of [-44, 44]) limb(c, x, -2, x, -58, 3.4, '#94643e');
        box(c, -48, -24, 96, 22, 3, '#a8713f', INK, 1.5);
        for (let i = 1; i < 8; i++) line(c, [-48 + i * 12, -22, -48 + i * 12, -4], '#855632', 1);
        box(c, -50, -29, 100, 7, 3, '#c99659', INK, 1.5);
        const crate = (x, color, hi) => {
            box(c, x - 13, -39, 26, 11, 2, '#d5a768', INK, 1.2); line(c, [x - 12, -33.5, x + 12, -33.5], '#a97a45', 1);
            for (let i = 0; i < 5; i++) { ell(c, x - 9 + i * 4.5, -40 - (i % 2) * 2.4, 3.5, 3.3, color, INK, 0.9); ell(c, x - 10 + i * 4.5, -41.2 - (i % 2) * 2.4, 1, 0.8, hi); }
        };
        crate(-30, '#d9534a', '#f7a596'); crate(0, '#e9a13b', '#fbdc92'); crate(30, '#7eac4c', '#c3e08d');
        // Striped awning with a scalloped edge.
        for (let i = 0; i < 9; i++) {
            const a = -54 + i * 12, t = -45 + i * 10;
            c.beginPath(); c.moveTo(t, -80); c.lineTo(t + 10, -80); c.lineTo(a + 12, -57);
            c.quadraticCurveTo(a + 6, -48, a, -57); c.closePath();
            paint(c, i % 2 ? '#fbf0dc' : '#d8604f', INK, 1.2);
        }
        line(c, [-44, -77.5, 44, -77.5], 'rgba(255,255,255,0.3)', 2);
        box(c, -47, -84, 94, 6, 3, '#94643e', INK, 1.4);
    }

    // Infirmary, three tiles wide and two deep.
    function hospital(c) {
        shadow(c, 56, 9, 2, -1);
        box(c, -47, -62, 94, 61, 3, vgrad(c, -62, 0, '#fdf6e8', '#e9dac4'), INK, 1.6);
        box(c, -48, -9, 96, 9, 2, '#b3aaa3', INK, 1.4);
        for (let i = 0; i < 8; i++) line(c, [-37 + i * 11, -8, -37 + i * 11, -1], '#938a86', 1);
        for (const x of [-46, 41]) box(c, x, -58, 5, 50, 1, '#a8713f', INK, 1.1);
        // Roof.
        c.beginPath(); c.moveTo(-56, -56); c.quadraticCurveTo(-46, -72, -38, -100); c.lineTo(38, -100); c.quadraticCurveTo(46, -72, 56, -56); c.closePath(); paint(c, '#c65b4e', INK, 1.7);
        c.save(); c.clip();
        for (let row = 0; row < 5; row++) for (let i = -8; i < 9; i++) {
            const x = i * 9 + (row % 2) * 4.5, y = -97 + row * 9.6;
            c.beginPath(); c.arc(x, y, 6, 0, Math.PI); c.strokeStyle = '#9c4039'; c.lineWidth = 1.1; c.stroke();
        }
        c.fillStyle = 'rgba(255,210,170,0.2)'; c.fillRect(-60, -101, 120, 14); c.restore();
        box(c, -41, -104, 82, 7, 3, '#a8473f', INK, 1.4);
        // Gable with the cross.
        poly(c, [-20, -58, 0, -88, 20, -58], '#fdf6e8', INK, 1.5);
        line(c, [-23, -56, 0, -90], INK, 6); line(c, [23, -56, 0, -90], INK, 6);
        line(c, [-23, -56, 0, -90], '#a8473f', 3.6); line(c, [23, -56, 0, -90], '#a8473f', 3.6);
        ell(c, 0, -69, 8, 8, '#fff', INK, 1.2); box(c, -1.8, -74.4, 3.6, 10.8, 0.8, '#d0473f'); box(c, -5.4, -70.8, 10.8, 3.6, 0.8, '#d0473f');
        // Door and windows.
        c.beginPath(); c.moveTo(-10, -1); c.lineTo(-10, -26); c.quadraticCurveTo(-10, -37, 0, -37); c.quadraticCurveTo(10, -37, 10, -26); c.lineTo(10, -1); c.closePath(); paint(c, '#7aa3a0', INK, 1.5);
        line(c, [0, -36, 0, -2], '#557c7b', 1.2); ell(c, 3, -17, 1.4, 1.4, '#f3cf6a', INK, 0.7);
        box(c, -13, -4, 26, 4, 1.5, '#cfc7bf', INK, 1.1);
        for (const x of [-29, 29]) {
            box(c, x - 8, -46, 16, 19, 3, '#bfe3e6', INK, 1.4); poly(c, [x - 6, -30, x + 1, -44, x + 5, -44, x - 2, -30], 'rgba(255,255,255,0.55)');
            line(c, [x, -45, x, -28], '#8d5c36', 1.4); line(c, [x - 7, -37, x + 7, -37], '#8d5c36', 1.4);
            box(c, x - 10, -27, 20, 5, 1.5, '#a8713f', INK, 1.1);
            for (let i = 0; i < 5; i++) { ell(c, x - 8 + i * 4, -28, 2.6, 2.2, '#6b9a48'); ell(c, x - 8 + i * 4, -29.5, 1.5, 1.4, i % 2 ? '#f3a6b4' : '#fff3df'); }
        }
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
    function stake(c, mine) {
        shadow(c, 4, 1.6, 1, 0);
        limb(c, 0, 0, 0, -10, 3, '#a8713f');
        ell(c, 0, -11, 2.6, 2.2, mine ? '#7fb857' : '#e9c25a', INK, 1);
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
        const boots = look.boots || '#6b4636', skirt = look.outfit === 'dress';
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
        const arm = (x, dx, dy) => { limb(c, x, -20.5, x + dx, -12.5 + dy, 3.8, sleeve); hand(x + dx * 1.15, -11 + dy); };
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
        const hem = look.dress ? -3 : skirt ? -6 : -8.4, hw = look.dress ? 10.5 : skirt ? (side ? 9 : 10.6) : side ? 6.6 : 8.2, sw = side ? 5 : 6.8;
        c.moveTo(-sw, -23); c.quadraticCurveTo(-hw * 0.95, -16, -hw, hem); c.quadraticCurveTo(0, hem + 2.4, hw, hem);
        c.quadraticCurveTo(hw * 0.95, -16, sw, -23); c.quadraticCurveTo(0, -25.5, -sw, -23); c.closePath();
        paint(c, shirt, INK, 1.4);
        c.save(); c.clip();
        c.fillStyle = 'rgba(60,34,60,0.17)'; c.fillRect(side ? 1.6 : 3.4, -26, 12, 26);
        const second = look.pants;
        if (look.outfit === 'overalls') {
            c.fillStyle = second; c.fillRect(-12, -14.6, 24, 12);
            if (side) { box(c, -0.5, -20, 9, 8, 1.5, second); line(c, [1.5, -19, -1, -26], second, 2.2); }
            else {
                if (!back) box(c, -5, -20.4, 10, 8, 1.8, second);
                for (const d of [-1, 1]) line(c, back ? [d * 4.4, -14, -d * 3.6, -26] : [d * 3.8, -19, d * 4.8, -26], second, 2.3);
                if (!back) { for (const x of [-3.7, 3.7]) ell(c, x, -18.8, 1, 1, '#f3cf6a'); box(c, -2.4, -16.4, 4.8, 3.2, 1, shade(second, 0.85)); }
            }
            c.fillStyle = 'rgba(60,34,60,0.14)'; c.fillRect(side ? 1.6 : 3.4, -26, 12, 26);
        } else if (skirt) {
            line(c, [-10, -14.4, 0, -13, 10, -14.4], second, 2.8);
            line(c, [-12, -7.4, 0, -5, 12, -7.4], 'rgba(255,255,255,0.6)', 1.6);
            for (const x of side ? [-3, 3] : [-5, 0, 5]) line(c, [x * 0.8, -11.6, x * 1.3, -7], 'rgba(60,34,60,0.2)', 1);
        } else if (look.outfit === 'vest') {
            if (back) { c.fillStyle = second; c.fillRect(-12, -26, 24, 24); }
            else if (side) box(c, -9, -26, 11, 24, 1, second);
            else for (const d of [-1, 1]) poly(c, [d * 2.4, -26, d * 12, -26, d * 12, -6, d * 3.4, -6], second);
        }
        if (look.apron && !back) { box(c, -5.2, -19, side ? 13 : 10.4, 18, 2.5, look.apron, 'rgba(74,50,48,0.5)', 0.9); }
        if (look.coat && !back) { poly(c, side ? [3, -25, 7, -25, 7, -2, 4, -2] : [-2.6, -25, 2.6, -25, 1.6, -2, -1.6, -2], look.shirt); if (!side) line(c, [0, -20, 0, -4], INK, 0.8); }
        c.restore();
        if (!look.dress && !look.coat && !skirt && look.outfit !== 'overalls') { line(c, [-hw + 1, -10, 0, -8.4, hw - 1, -10], '#7a4f34', 2); if (!back && !side) box(c, -1.7, -11, 3.4, 3, 0.8, '#f3cf6a', INK, 0.7); }
        if (look.scarf) { line(c, [-5, -23, 0, -20.6, 5, -23], INK, 5.2); line(c, [-5, -23, 0, -20.6, 5, -23], look.scarf, 3.2); }

        if (side) { swinging ? toolArm(1) : arm(0.5, s * 5.5 + 0.5, 0); }
        else {
            arm(-8, -1.4, -s * 2);
            if (!swinging) arm(8, 1.4, s * 2); else if (!back) toolArm(7);
        }

        // Head.
        c.translate(0, -32.4);
        const hair = look.hair, hat = look.hat, accent = look.accent || '#c65b4e';
        const covers = hat === 'straw' || hat === 'cap' || hat === 'beanie';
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
        if (!back) {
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
        if (hat === 'straw') {
            const straw = '#eecb7c';
            ell(c, 0, -5.6, 15.4, side || !back ? 4.8 : 5.4, straw, INK, 1.5);
            ell(c, -3, -6.8, 9, 1.5, 'rgba(255,248,214,0.55)');
            dome(-6.4, 11, 8.6, straw);
            line(c, [-7.8, -8.3, 0, -5.4, 7.8, -8.3], accent, 2.8);
            line(c, [-5, -13.4, -2, -15.6, 1.4, -15.6], 'rgba(255,248,214,0.7)', 1.5);
        } else if (hat === 'cap') {
            if (side) ell(c, 10.4, -4.6, 7, 2.4, shade(accent, 0.8), INK, 1.4);
            dome(-4.4, 11, 10.8, accent);
            if (!side && !back) ell(c, 0, -4.2, 9.6, 3.2, shade(accent, 0.8), INK, 1.4);
            if (!back && !side) ell(c, 0, -10.4, 3, 2.6, '#fff6e4');
            ell(c, 0, -15.6, 1.5, 1.1, shade(accent, 0.8), INK, 0.9);
        } else if (hat === 'beanie') {
            dome(-5, 12, 10.8, accent);
            for (const x of [-5, 0, 5]) line(c, [x * 0.9, -15, x * 1.2, -8], shade(accent, 0.82), 1.1);
            box(c, -11.6, -8.6, 23.2, 5.4, 2.6, shade(accent, 0.82), INK, 1.4);
            ell(c, 0, -17.6, 3.4, 3.2, '#fff6e4', INK, 1.3);
        } else if (hat === 'bow') {
            const x = side ? -3 : back ? 0 : 6, y = back ? -8 : -11;
            for (const d of [-1, 1]) smooth(c, [x, y, x + d * 4, y - 4.6, x + d * 8, y - 3.6, x + d * 7.6, y + 3.4, x + d * 4, y + 3.4], accent, INK, 1.3);
            ell(c, x, y, 2, 2.2, shade(accent, 0.8), INK, 1.1);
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

    const TIER = { wood: ['#c48a4c', '#8a5930'], stone: ['#b9b6b8', '#7c7983'], metal: ['#dfe6ee', '#8d99aa'] };
    // tool is held at the origin, pointing along +x.
    function tool(c, kind, tier) {
        const [a, b] = TIER[tier] || TIER.wood;
        if (kind === 'hand') return;
        if (kind === 'sword') {
            limb(c, -4, 0, 1, 0, 2.2, '#7a4f34');
            poly(c, [3, -2.3, 19, -1.9, 23, 0, 19, 1.9, 3, 2.3], a, INK, 1.2); line(c, [4, 0, 19, 0], b, 0.9);
            box(c, 1, -4.6, 2.8, 9.2, 1.2, '#e2b24e', INK, 1.1);
            return;
        }
        limb(c, -5, 0, 16, 0, 2.3, '#9b6a42');
        if (kind === 'axe') { smooth(c, [11, -1, 12, -9, 19, -10, 21, -3, 18.6, 1.5, 12, 1.5], a, INK, 1.3); line(c, [19.4, -9, 20.4, -4, 18.6, 0.8], '#fff', 1); }
        else if (kind === 'pickaxe') { smooth(c, [13, 0, 11, -8, 6, -13, 14, -10.5, 18.4, -3, 18.4, 3, 14, 10.5, 6, 13, 11, 8], a, INK, 1.3); line(c, [16, -5, 17, 0, 16, 5], b, 1.1); }
    }

    // A player's look travels as a short code: one base-36 digit per field, in
    // LOOK_FIELDS order. The server checks the sizes (internal/game/look.go):
    // only append options, and change both sides together.
    const CLOTHES = ['#5aa0c8', '#d56a5c', '#73a857', '#e9a53f', '#8f78c4', '#4fa79a', '#e58bb0', '#f4ead6', '#4d5a86', '#b0485e', '#8a6a4c', '#565060'];
    const LOOK = {
        body: ['boy', 'girl'],
        skin: ['#f9dfc6', '#f3c9a2', '#e2ab80', '#c98d63', '#a56c48', '#7c4e36'],
        style: ['short', 'spiky', 'curly', 'buzz', 'long', 'ponytail', 'braids', 'bun', 'bob'],
        hair: ['#3a2b2e', '#5a3a2a', '#8a5432', '#c98a3f', '#eec56a', '#b5472f', '#e8824a', '#cfc6c4', '#7d64ab', '#4f9aa8'],
        outfit: ['shirt', 'overalls', 'dress', 'vest'],
        shirt: CLOTHES,
        pants: ['#5d6c94', '#7b5f4a', '#5c7a6d', '#4a4552', '#a8694a', '#c65b4e', '#e9dcc0', '#8f78c4'],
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
        { skin: '#e8b890', hair: '#f4efe6', shirt: '#7d64ab', style: 'curly', dress: true, scarf: '#f0c65a' },
        { skin: '#f3c9a2', hair: '#b5532f', shirt: '#6f9f68', style: 'bun', dress: true, apron: '#fbf0dc' },
        { skin: '#c98d63', hair: '#6f625e', shirt: '#6fa5b0', coat: '#fbf8f1', style: 'short', glasses: true, beard: '#7d706b' },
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
    function slime(c, t) {
        const q = Math.sin(t * 1.1) * 0.09;
        shadow(c, 13, 4.2, 0, 0);
        c.save(); c.scale(1 + q, 1 - q);
        smooth(c, [-13, 0.5, -14, -9, -8, -19, 1, -22, 9, -18, 14, -8, 13, 0.5, 4, 1.8, -5, 1.4], 'rgba(116,190,92,0.94)', '#3f7040', 1.7);
        smooth(c, [-9, -3, -10, -10, -5, -16, 2, -18, 5, -12, 0, -5], 'rgba(186,232,130,0.65)');
        ell(c, -5.4, -14.4, 2.6, 1.7, 'rgba(255,255,255,0.85)', null, 0, -0.6); ell(c, 8, -5, 1.6, 1.6, 'rgba(220,250,180,0.7)');
        eye(c, -2.4, -8, 1.7); eye(c, 5.6, -8, 1.7); line(c, [0, -4.4, 1.6, -3.2, 3.2, -4.4], '#2f5a34', 1.3); c.restore();
    }
    function wolf(c, t, moving) {
        const s = moving ? Math.sin(t) : 0, f = '#8b8698', lo = '#666176', hi = '#d8d3da';
        shadow(c, 17, 4.6, 0, 0);
        for (const [x, k, col] of [[-8, -1, lo], [7, 1, lo], [-11, 1, f], [4, -1, f]]) { limb(c, x, -10, x + s * k * 5, -2.4, 3.4, col); ell(c, x + s * k * 5 + 1, -1.6, 2.7, 1.7, hi, INK, 0.9); }
        smooth(c, [-13, -17, -21, -21, -27, -16, -22, -12, -14, -11], f, INK, 1.4); ell(c, -24, -16.4, 2.4, 1.8, hi);
        smooth(c, [-15, -19, 0, -20, 10, -22, 12, -10, 2, -7, -13, -8], f, INK, 1.5); smooth(c, [4, -20, 12, -19, 11, -9, 5, -8], hi);
        poly(c, [5, -27, 7, -35, 12, -28], lo, INK, 1.3); poly(c, [11, -28, 15, -35, 17, -26], f, INK, 1.3);
        smooth(c, [4, -28, 14, -30, 19, -23, 26, -19, 24, -15, 14, -14, 5, -17], f, INK, 1.5); smooth(c, [13, -20, 25, -19, 23, -15.4, 14, -14.8], hi);
        ell(c, 25, -19.4, 1.8, 1.5, INK); poly(c, [18, -15.6, 19.4, -12.4, 20.6, -15.6], '#fff', INK, 0.6);
        ell(c, 15, -23, 1.9, 1.5, '#f3cf6a', INK, 0.9, 0.3); ell(c, 15.4, -23, 0.7, 1.1, '#33262b'); line(c, [12, -26, 17, -24.6], INK, 1.4);
    }
    function skeleton(c, t, moving) {
        const s = moving ? Math.sin(t) : 0, b = '#f2ead7';
        shadow(c, 10, 3.8, 0, 0);
        limb(c, -2.4, -12, -3 - s * 3.4, -2, 2.4, b); limb(c, 2.4, -12, 3 + s * 3.4, -2, 2.4, b);
        limb(c, 0, -13, 0, -23, 2.2, b); smooth(c, [-6, -13, 0, -10.6, 6, -13, 3, -9.6, -3, -9.6], b, INK, 1.2);
        for (let i = 0; i < 3; i++) { const y = -22 + i * 3; line(c, [-6 + i * 0.7, y, 0, y + 2.6, 6 - i * 0.7, y], INK, 3.4); line(c, [-6 + i * 0.7, y, 0, y + 2.6, 6 - i * 0.7, y], b, 1.6); }
        limb(c, -7, -22, -9, -13, 2.2, b);
        c.beginPath(); c.arc(9, -17, 12, -1.25, 1.25); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); c.strokeStyle = '#a8713f'; c.lineWidth = 2; c.stroke(); line(c, [12.8, -28.4, 12.8, -5.6], '#e9e2d2', 0.8);
        limb(c, 7, -22, 18, -17, 2.2, b);
        smooth(c, [-9, -32, -5, -41, 5, -41, 9, -32, 6, -26, -6, -26], b, INK, 1.5); box(c, -4.4, -28.4, 8.8, 5, 1.6, b, INK, 1.2); for (const x of [-1.6, 1.4]) line(c, [x, -27.6, x, -24.2], INK, 0.8);
        for (const x of [-3.4, 4]) { ell(c, x, -32.4, 2.7, 3, '#3a2b34'); ell(c, x + 0.4, -32, 0.9, 1, '#ff9d5c'); } poly(c, [-0.6, -28.8, 0.4, -30.6, 1.4, -28.8], '#3a2b34');
        line(c, [-5, -38.6, -1, -40], '#fff', 1.4);
    }
    function ogre(c, t, moving) {
        const s = moving ? Math.sin(t * 0.7) : 0, br = Math.sin(t * 0.25) * 0.6, k = '#b9584f', lo = '#8a3d3d', hi = '#d98270';
        shadow(c, 24, 7.5, 0, 0);
        for (const d of [-1, 1]) { limb(c, d * 8, -14, d * 9, -4 - Math.max(0, d * s) * 4, 10, lo); ell(c, d * 9.6, -3 - Math.max(0, d * s) * 4, 7, 4, k, INK, 1.4); }
        c.translate(0, br);
        limb(c, -19, -36, -26, -17 + s * 2, 10, lo); ell(c, -26, -13 + s * 2, 7, 6.6, k, INK, 1.5);
        smooth(c, [-20, -44, 0, -50, 20, -44, 21, -24, 15, -10, -15, -10, -21, -24], k, INK, 1.8); smooth(c, [-11, -32, 0, -35, 11, -32, 10, -16, 0, -12, -10, -16], hi);
        smooth(c, [-17, -18, 0, -15, 17, -18, 14, -6, 6, -10, 0, -4, -7, -10, -14, -6], '#7a5539', INK, 1.5); line(c, [-16, -16.6, 0, -13, 16, -16.6], '#e2b24e', 2.2);
        // Club.
        c.save(); c.translate(27, -18 - s * 2); c.rotate(-0.2 + s * 0.12); smooth(c, [-3, 6, -6, -22, 0, -30, 7, -28, 8, -18, 3, 6], '#94643e', INK, 1.6); for (const [x, y] of [[-3, -20], [4, -24], [4, -14]]) poly(c, [x - 2, y + 2, x, y - 3, x + 2, y + 2], '#dfe0e2', INK, 0.9); c.restore();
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
    function vampire(c, t, moving) {
        const f = Math.sin(t * 0.5) * 1.3, sk = '#d9d3e2';
        shadow(c, 12, 4, 0, 0);
        c.translate(0, -2 + f * 0.6);
        smooth(c, [-8, -28, 8, -28, 14, -10, 16 + f, 0, 9, -3, 4, 1, -2, -3, -8, 1, -15 - f, 0, -14, -10], '#41304f', INK, 1.6);
        smooth(c, [-4, -26, 4, -26, 6, -4, 0, -1, -6, -4], '#b0394a'); poly(c, [-3, -26, 3, -26, 2, -8, -2, -8], '#f4ecec'); poly(c, [-3.4, -24, 0, -21.6, 3.4, -24, 3.4, -20.4, 0, -21.6, -3.4, -20.4], '#d9534a', INK, 0.9);
        for (const d of [-1, 1]) poly(c, [d * 3, -25, d * 13, -36, d * 9, -22], '#b0394a', INK, 1.4);
        for (const d of [-1, 1]) smooth(c, [d * 8, -36, d * 14, -40, d * 11, -32], sk, INK, 1.2);
        smooth(c, [-9, -38, -5, -44, 5, -44, 9, -38, 7, -29, 0, -25, -7, -29], sk, INK, 1.5);
        smooth(c, [-10, -34, -10, -44, 0, -49, 10, -44, 10, -34, 7, -40, 3, -40, 0, -36, -3, -40, -7, -40], '#2c2433', INK, 1.3); line(c, [-6, -44, -1, -46], '#6b5a80', 1.5);
        for (const x of [-3.4, 3.4]) { ell(c, x, -34.6, 1.7, 1.9, '#e2434a', INK, 0.8); ell(c, x, -34.4, 0.6, 1.2, '#33262b'); }
        line(c, [-2.8, -29.8, 0, -28.8, 2.8, -29.8], INK, 1.1); for (const x of [-1.8, 1.8]) poly(c, [x - 0.8, -29.5, x, -27, x + 0.8, -29.5], '#fff', INK, 0.4);
    }
    function ghost(c, t) {
        const f = Math.sin(t * 0.45) * 2.4;
        ell(c, 0, 0, 9, 3, 'rgba(38,34,62,0.14)');
        c.save(); c.translate(0, -7 + f); c.globalAlpha *= 0.86;
        const w = (k) => Math.sin(t * 0.7 + k) * 1.6;
        smooth(c, [-12, -20, -8, -35, 0, -39, 8, -35, 12, -20, 14, -4 + w(0), 9, 1 + w(1), 5, -5, 1, 2 + w(2), -4, -5, -8, 1 + w(3), -14, -4 + w(4)], '#dcecf6', '#7890b8', 1.6);
        smooth(c, [-8, -20, -5, -32, 1, -35, 3, -26, -2, -12, -7, -8], 'rgba(255,255,255,0.75)');
        for (const d of [-1, 1]) smooth(c, [d * 9, -20, d * 17, -20 + w(d), d * 18, -14 + w(d), d * 10, -13], '#dcecf6', '#7890b8', 1.4);
        for (const x of [-3.6, 4.4]) { ell(c, x, -24, 2.3, 3.4, '#46527c'); ell(c, x - 0.6, -25.4, 0.8, 1, '#fff'); } ell(c, 0.4, -17, 2.2, 2.8, '#46527c'); for (const x of [-7, 7.6]) ell(c, x, -19.6, 1.9, 1.1, 'rgba(240,150,190,0.45)');
        c.restore();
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
        const s = moving ? Math.sin(t * 0.8) : 0, f = '#6f4c39', lo = '#50362d', hi = '#94694c', br = Math.sin(t * 0.3) * 0.5;
        shadow(c, 28, 7, 0, 0);
        for (const [x, k, col] of [[-12, -1, lo], [11, 1, lo], [-18, 1, f], [5, -1, f]]) {
            const fx = x + s * k * 5; limb(c, x, -14, fx, -4, 8.4, col); ell(c, fx + 1.6, -2.8, 6, 3.4, col, INK, 1.3);
            for (const d of [3, 5, 7]) line(c, [fx + d, -3, fx + d + 1, -1], '#f3e6cc', 1);
        }
        c.translate(0, br);
        ell(c, -26, -27, 3.6, 3.4, f, INK, 1.4);
        smooth(c, [-26, -32, -12, -39, 2, -41, 15, -42, 22, -30, 18, -14, 4, -10, -16, -11, -27, -18], f, INK, 1.7);
        smooth(c, [-20, -16, -6, -19, 12, -20, 13, -14, 2, -11, -14, -12], lo); smooth(c, [-16, -34, -4, -37, 6, -36, -2, -32, -14, -30], hi);
        ell(c, 14, -52, 4.6, 4.6, lo, INK, 1.4); ell(c, 27, -52, 4.6, 4.6, f, INK, 1.4); ell(c, 27, -51.6, 2.2, 2.3, '#c08a72');
        smooth(c, [9, -48, 20, -53, 31, -48, 34, -37, 28, -27, 15, -27, 8, -36], f, INK, 1.7);
        smooth(c, [22, -40, 32, -41, 38, -35, 35, -28, 26, -27, 21, -32], hi, INK, 1.2); ell(c, 35.6, -36.6, 2.8, 2.2, '#33262b');
        smooth(c, [24, -31, 34, -31.6, 32, -26.6, 26, -26.4], '#8e3a3e', INK, 1); for (const x of [26, 32]) poly(c, [x - 1.2, -31, x, -28, x + 1.2, -31], '#fff');
        ell(c, 24, -42, 2, 1.8, '#ffb25c', INK, 0.9); ell(c, 24.6, -42, 0.8, 1.3, '#33262b'); line(c, [20, -46, 27, -43.6], INK, 1.9);
    }
    function jaguar(c, t, moving) {
        const s = moving ? Math.sin(t) : 0, f = '#e3a648', lo = '#bd7f34', hi = '#fbe9c2', sp = '#5b3426';
        shadow(c, 21, 5, 0, 0);
        for (const [x, k, col] of [[-9, -1, lo], [10, 1, lo], [-13, 1, f], [6, -1, f]]) { limb(c, x, -11, x + s * k * 6, -2.6, 4, col); ell(c, x + s * k * 6 + 1.4, -1.8, 3.4, 2, hi, INK, 1); }
        const w = Math.sin(t * 0.4) * 2.4;
        line(c, [-17, -17, -29, -14, -29, -27 + w], INK, 5); line(c, [-17, -17, -29, -14, -29, -27 + w], f, 2.8); ell(c, -29, -27 + w, 2.1, 2.6, sp);
        smooth(c, [-18, -20, -6, -21, 8, -23, 15, -20, 13, -9, 2, -8, -8, -7.4, -18, -10], f, INK, 1.5); smooth(c, [-10, -10, 2, -12, 11, -12, 8, -8.6, -4, -8], hi);
        for (const [x, y] of [[-14, -16], [-9, -18.4], [-8.6, -13], [-3.6, -17], [1, -19.6], [1.6, -14], [6.4, -18]]) { ell(c, x, y, 2, 1.6, null, sp, 1.3); }
        for (const x of [12, 21]) { ell(c, x, -32, 2.8, 2.8, f, INK, 1.2); ell(c, x, -31.8, 1.2, 1.3, sp); }
        smooth(c, [8, -28, 16, -33, 25, -28, 27, -20, 21, -14.6, 12, -15, 8, -21], f, INK, 1.5); smooth(c, [15, -20.6, 23, -22, 27, -18.6, 21, -15, 15, -15.6], hi);
        poly(c, [24, -22, 28, -21.6, 26, -19.4], '#c1655c', INK, 0.8); line(c, [25.6, -19.4, 24, -17.4, 20.6, -17.6], INK, 1.1); poly(c, [22, -17.6, 22.8, -14.6, 23.8, -17.8], '#fff', INK, 0.6);
        for (const [x, y] of [[13.6, -28.6], [17, -29.8], [11, -23.6]]) ell(c, x, y, 1, 0.8, sp);
        ell(c, 19, -24, 2, 1.8, '#d8ee7a', INK, 0.9, 0.2); ell(c, 19.5, -24, 0.7, 1.4, '#33262b'); line(c, [15.8, -27, 21.6, -25.6], INK, 1.4);
    }
    const MOBS = { 8: boar, 9: bear, 10: jaguar, 1: slime, 2: wolf, 3: skeleton, 4: ogre, 5: yeti, 6: vampire, 7: ghost };
    const MOB_TOP = { 8: 32, 9: 57, 10: 35, 1: 24, 2: 37, 3: 43, 4: 76, 5: 74, 6: 50, 7: 48 };
    const ANIMALS = { 1: chicken, 2: cow };
    const MOUNTS = { 1: horse, 2: moto, 3: car };
    const SEAT = { 1: 19, 2: 11, 3: 9 };

    // =====================================================================
    // Item icons, in a 32×32 box centered on the origin
    // =====================================================================
    function fit(c, k, dy, fn) { c.save(); c.translate(0, dy); c.scale(k, k); fn(); c.restore(); }
    function heldTool(kind, tier) { return (c) => { c.save(); c.rotate(-0.8); c.translate(-8, 0); c.scale(1.12, 1.12); tool(c, kind, tier); c.restore(); }; }
    function bottle(c, fill) { smooth(c, [-4, -10, 4, -10, 4, -5, 8, 1, 8, 12, -8, 12, -8, 1, -4, -5], '#eef6f6', INK, 1.4); smooth(c, [-6.6, 1, 6.6, 1, 6.6, 10.6, -6.6, 10.6], fill); box(c, -4.6, -13, 9.2, 4.4, 1.6, '#7aa3c0', INK, 1.2); line(c, [-4.6, 0, -4.6, 7], '#fff', 1.6); }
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
    };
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

    return {
        WATER, SAND, DIRT, STONE, SWAMP, GRASS, SNOW, GROUND,
        hash, ground, stamp, clearStamps, iconURL, icon,
        tree, rock, wheat, wall, door, bed, chest, market, hospital, saleSign, stake,
        setSeason, sleeper, human, LOOK, LOOK_FIELDS, decodeLook, NPC_LOOKS, MOBS, MOB_TOP, ANIMALS, MOUNTS, SEAT,
    };
})();
