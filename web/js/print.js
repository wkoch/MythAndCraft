// The age of print: presses, powder, libraries, town houses and palaces,
// carriages, balloons, and the effects of shots, blasts and fireworks. Adds to
// Art, from art.js; uses pieces of realm.js.
(() => {
    'use strict';

    const { T, TAU, INK, hash, ell, box, poly, smooth, line, limb, vgrad, shade, shadow, fit, heldTool, tool, ORES, ICONS, shoji, WORN } = Art.kit;
    const GOLD = '#e2b24e', SNOW = '#f3f7f9';
    const BOOKS = ['#a8433a', '#35538a', '#4f7a45', '#c08a34', '#7a4d8a', '#8a5f40', '#3f7f80'];

    // --- What people of the clans wear now ---
    const olderBody = WORN.body;
    WORN.body = (c, look, side, back) => {
        olderBody(c, look, side, back);
        if (!look.ruff) return;
        for (let i = -4; i <= 4; i++) ell(c, i * 1.7 + (side ? 1 : 0), -19.6 - Math.abs(i) * 0.3, 1.7, 2.4, '#fbf8ef', 'rgba(90,84,100,0.7)', 0.7);
        if (!back) for (const y of [-15.4, -11.6]) ell(c, side ? 4 : 0, y, 0.9, 0.9, GOLD);
    };

    // =====================================================================
    // Things that stand on a tile
    // =====================================================================
    function press(c, sd) {
        shadow(c, 16, 5, 1, -1);
        const wood = sd ? '#7a4a38' : '#9b6a42', dark = shade(wood, 0.72);
        for (const x of [-12, 12]) { box(c, x - 3, -46, 6, 46, 1.4, wood, INK, 1.5); line(c, [x - 1, -43, x - 1, -4], 'rgba(255,232,190,0.35)', 1.2); }
        box(c, -17, -50, 34, 8, 2, wood, INK, 1.6); box(c, -16, -15, 32, 6, 1.4, dark, INK, 1.5); box(c, -14, -4, 28, 4, 1, dark, INK, 1.2);
        // The screw, its lever and the plate that comes down on the paper.
        box(c, -2.6, -43, 5.2, 17, 1, '#b9b6bd', INK, 1.2); for (let y = -40; y < -27; y += 3.4) line(c, [-2.4, y + 1.2, 2.4, y - 0.6], '#6b6870', 1.1);
        limb(c, -1, -33, 19, -37, 2.4, '#c48a4c'); ell(c, 19.6, -37, 2.4, 2.4, '#5f4030', INK, 1);
        box(c, -9, -27, 18, 5, 1, '#57525e', INK, 1.3); box(c, -11, -20, 22, 5, 0.8, '#fbf6e6', INK, 1.2); for (const x of [-8, -3, 2, 7]) line(c, [x, -17.4, x + 3, -17.4], '#4a4650', 1.1);
        if (sd) box(c, -17, -53, 34, 4, 1.4, '#a8433a', INK, 1.2); else ell(c, 0, -46, 2.2, 2.2, GOLD, INK, 0.9);
        poly(c, [-14, -9, -7, -10, -6, -5, -14, -4], '#fbf6e6', INK, 1);
    }
    function keg(c) {
        shadow(c, 12, 4.4, 1, 0);
        smooth(c, [-9, 0, -12, -7, -12, -18, -9, -25, 9, -25, 12, -18, 12, -7, 9, 0], vgrad(c, -25, 0, '#a86c42', '#7a4a30'), INK, 1.7);
        for (const x of [-5, 0, 5]) line(c, [x, -24, x * 1.3, -12.5, x, -1], 'rgba(50,28,24,0.45)', 1);
        for (const y of [-20, -5.4]) { line(c, [-11.4, y, 0, y + 2.4, 11.4, y], INK, 4.4); line(c, [-11.4, y, 0, y + 2.4, 11.4, y], '#76727e', 2.4); }
        ell(c, 0, -25, 8.8, 3, '#8a5638', INK, 1.4); poly(c, [0, -18, 4.6, -10, -4.6, -10], '#f0c452', INK, 1.1); line(c, [0, -15.6, 0, -12.8], INK, 1.3); ell(c, 0, -11.4, 0.6, 0.6, INK);
        line(c, [1, -25, 5, -33, 9, -29], INK, 3); line(c, [1, -25, 5, -33, 9, -29], '#d9c69a', 1.4);
    }
    function bookcase(c, v, sd) {
        shadow(c, 16, 5, 1, -1);
        const wood = sd ? '#6b4637' : '#94603a'; box(c, -15, -52, 30, 52, 1.6, wood, INK, 1.7); box(c, -12, -48, 24, 43, 0.8, shade(wood, 0.5), INK, 1);
        for (let j = 0; j < 3; j++) {
            const y = -35 + j * 14.4;
            for (let i = 0, x = -11; x < 9.4; i++) { const w = 2.8 + hash(i, j, v + 3) * 2, h = 8.6 + hash(i, j, v + 9) * 3; if (hash(i, j, v + 5) < 0.88) { box(c, x, y - h, w, h, 0.5, BOOKS[hash(i, j, v) * 7 | 0], INK, 0.8); line(c, [x + 0.6, y - h + 2.4, x + w - 0.6, y - h + 2.4], GOLD, 0.7); } x += w + 0.4; }
            box(c, -13, y, 26, 2.8, 0.6, shade(wood, 1.12), INK, 0.9);
        }
        if (sd) box(c, -17, -56, 34, 5, 1.6, shade(wood, 1.15), INK, 1.4); else { smooth(c, [-17, -51, -14, -56, 0, -61, 14, -56, 17, -51, 0, -50], shade(wood, 1.15), INK, 1.5); ell(c, 0, -55, 2.2, 2.2, GOLD, INK, 0.9); }
        line(c, [-10, -47, -10, -7], 'rgba(214,238,246,0.28)', 3);
    }
    ORES[99] = ['#d8b52a', '#f4dc4c', '#fffab8']; ORES[190] = ['#d6d2c8', '#f3f0e8', '#ffffff'];

    // =====================================================================
    // Homes
    // =====================================================================
    const ground = (c, X) => { c.fillStyle = 'rgba(24,22,36,0.22)'; c.fillRect(-X + 4, -4, X * 2, 10); };
    const glow = (lit) => (lit ? '#ffdc84' : '#7f9bb0');
    // pane: a tall window with small panes; (x, y) is the middle of its sill.
    function pane(c, x, y, w, h, lit, arch) {
        const shape = (g) => { c.beginPath(); c.moveTo(x - w / 2 - g, y + g); c.lineTo(x - w / 2 - g, y - h); if (arch) c.quadraticCurveTo(x, y - h - w * 0.9 - g * 2, x + w / 2 + g, y - h); else { c.lineTo(x - w / 2 - g, y - h - g); c.lineTo(x + w / 2 + g, y - h - g); } c.lineTo(x + w / 2 + g, y + g); c.closePath(); };
        shape(2); c.fillStyle = '#f4ecda'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke(); shape(0); c.fillStyle = glow(lit); c.fill();
        if (!lit) poly(c, [x - w / 2, y - h * 0.4, x - w / 2, y - h, x + w * 0.3, y - h], 'rgba(255,255,255,0.28)');
        line(c, [x, y - h - (arch ? w * 0.42 : 0), x, y], '#f4ecda', 1.5); for (let k = 1; k < 3; k++) line(c, [x - w / 2, y - h * k / 3, x + w / 2, y - h * k / 3], '#f4ecda', 1.1);
    }
    function snowOn(c, x0, x1, y, h) { if (Art.season !== 3) return; const p = [x0, y - 3, x1, y - 3]; for (let x = x1; x >= x0; x -= 12) p.push(x, y + h * (0.6 + hash(x, y, 2) * 0.5)); smooth(c, p, SNOW, '#b8c4cc', 1); }

    // Clan homes, 5×4 tiles: town houses with a floor hanging over the street.
    function townHouse(c, v, lit) {
        const X = 70, wall = ['#f1e4c6', '#e9c9a0', '#dfe0d0', '#e7b9a0'][v % 4], roof = ['#a8503c', '#5c6675', '#8c4a3c'][v % 3], beam = '#5b3b2e'; ground(c, X);
        box(c, -X + 6, -54, X * 2 - 12, 54, 1, '#b3aaa0', INK, 1.7); for (let j = 0; j < 5; j++) for (let i = 0; i < 9; i++) if (hash(i, j, v) > 0.45) box(c, -X + 9 + i * 14 + (j % 2) * 5, -51 + j * 10, 11, 7, 1.6, hash(i, j, v + 1) > 0.5 ? '#c4bbb0' : '#9f968d');
        box(c, -X, -104, X * 2, 52, 1, vgrad(c, -104, -52, wall, shade(wall, 0.88)), INK, 1.7);
        for (const x of [-X + 2, -36, 0, 36, X - 2]) line(c, [x, -103, x, -53], beam, 4.4); line(c, [-X, -53, X, -53], INK, 7); line(c, [-X, -53, X, -53], beam, 4.8); line(c, [-X, -78, X, -78], beam, 3);
        for (const d of [-1, 1]) { line(c, [d * 66, -79, d * 40, -102], beam, 3.4); line(c, [d * 4, -56, d * 32, -76], beam, 3); }
        for (const x of [-52, -18, 18, 52]) pane(c, x, -60 + (Math.abs(x) < 20 ? -22 : 0), 14, 13, lit);
        poly(c, [-X - 9, -100, -X + 26, -146, X - 26, -146, X + 9, -100], vgrad(c, -146, -100, shade(roof, 1.2), shade(roof, 0.86)), INK, 1.8);
        for (let y = -139, j = 0; y < -102; y += 8, j++) { const w = X - 26 + (y + 146) / 46 * 35; line(c, [-w, y, w, y], 'rgba(40,24,30,0.32)', 1.1); for (let x = -w + (j % 2) * 6; x < w; x += 12) line(c, [x, y, x, y + 7], 'rgba(40,24,30,0.22)', 1); }
        snowOn(c, -X + 24, X - 24, -144, 26);
        poly(c, [-22, -102, 0, -142, 22, -102], wall, INK, 1.6); for (const d of [-1, 1]) { line(c, [d * 27, -99, 0, -148], INK, 7); line(c, [d * 27, -99, 0, -148], shade(roof, 0.8), 4.4); } pane(c, 0, -107, 11, 13, lit, true);
        box(c, X - 44, -168, 13, 32, 1, '#a0584a', INK, 1.5); box(c, X - 47, -171, 19, 5, 1, '#7d463c', INK, 1.3);
        box(c, -13, -38, 26, 38, 2, '#7a4632', INK, 1.7); for (const x of [-6, 0, 6]) line(c, [x, -36, x, -2], '#573022', 1.1); ell(c, 8, -18, 1.8, 1.8, GOLD, INK, 0.8); box(c, -17, -43, 34, 6, 1.4, '#d8cfc3', INK, 1.3);
        for (const d of [-1, 1]) { pane(c, d * 42, -16, 22, 20, lit); box(c, d * 42 - 14, -14, 28, 5, 1, beam, INK, 1); for (let i = -2; i < 3; i++) { ell(c, d * 42 + i * 5.4, -17, 3.2, 2.8, '#5f9150', INK, 0.7); if (Art.season < 3) ell(c, d * 42 + i * 5.4, -19, 1.7, 1.6, ['#e0608a', '#f0c452', '#fff6e4'][(i + v + 5) % 3]); } }
        limb(c, 20, -48, 36, -48, 1.6, '#4a464f'); box(c, 25, -46, 12, 12, 2, BOOKS[v % 7], INK, 1.2); ell(c, 31, -40, 2.6, 2.6, GOLD);
    }
    function machiya(c, v, lit) {
        const X = 70, wood = ['#6b4637', '#7a4f3c', '#5b4038'][v % 3], tiles = ['#4f5966', '#353d49', '#76828f'], cloth = ['#35466e', '#8f3a34', '#4e6b4a', '#6d4f7d'][v % 4]; ground(c, X);
        box(c, -X + 8, -122, X * 2 - 16, 60, 1, '#efe6d2', INK, 1.6); box(c, -X + 8, -84, X * 2 - 16, 18, 0.6, wood, INK, 1.1);
        for (const x of [-46, 0, 46]) { shoji(c, x, -88, 32, 21, lit, 8, 2); }
        for (const x of [-X + 10, -23, 23, X - 10]) box(c, x - 2.4, -122, 4.8, 58, 0.8, wood, INK, 0.9);
        Art.kawara(c, X + 8, X - 18, -152, -116, tiles);
        box(c, -X + 2, -58, X * 2 - 4, 58, 1, vgrad(c, -58, 0, '#e8dcc2', '#cbbb9a'), INK, 1.6);
        for (const d of [-1, 1]) { box(c, d * 44 - 20, -38, 40, 33, 0.8, lit ? '#ffcf7a' : '#3a2c2c', INK, 1.3); for (let i = 0; i < 9; i++) box(c, d * 44 - 19 + i * 4.6, -38, 2.4, 33, 0.3, wood); box(c, d * 44 - 22, -6, 44, 5, 0.8, wood, INK, 1); }
        box(c, -14, -44, 28, 44, 0.8, lit ? '#e39a4a' : '#33262a', INK, 1.4); for (let i = 0; i < 4; i++) box(c, -14 + i * 7, -46, 6.6, 17 + (i % 2) * 1.5, 0.6, cloth, INK, 1); ell(c, 0, -37, 3.6, 3.6, null, '#f1ead8', 1.4);
        Art.kawara(c, X + 14, X - 2, -76, -54, tiles);
        box(c, 24, -106, 13, 30, 1, '#f1ead8', INK, 1.3); for (const y of [-99, -92, -85]) { line(c, [27.6, y, 33.6, y], INK, 1.7); line(c, [30.6, y - 2, 30.6, y + 2.6], INK, 1.3); }
        for (const d of [-1, 1]) Art.chochin(c, d * 24, -46, 1.05, d > 0 ? '#e9dcc0' : '#b8382e', lit);
        smooth(c, [-X + 2, 0, -X - 1, -12, -X + 6, -17, -X + 14, -14, -X + 15, 0], '#6a5148', INK, 1.3);
    }

    function garden(c, X, sd) {
        const green = ['#7fae5c', '#5f9150', '#b98a3c', '#dfe8ea'][Art.season], lo = ['#4f7f45', '#467c48', '#8a5f2c', '#a9c0c4'][Art.season];
        for (const d of [-1, 1]) for (let i = 0; i < 3; i++) {
            const x = d * (52 + i * 40); if (Math.abs(x) > X - 6) continue;
            if (sd) { smooth(c, [x - 15, 2, x - 13, -9, x - 3, -15, x + 8, -12, x + 15, 2], i % 2 ? '#8d8a86' : lo, INK, 1.4); if (i % 2 === 0) ell(c, x - 3, -9, 6, 3, green); }
            else { poly(c, [x - 9, 2, x, -31, x + 9, 2], lo, INK, 1.5); poly(c, [x - 6, 0, x - 1, -27, x + 1, 0], green); }
        }
    }
    function palace(c, w, h, v, sd, lit) {
        const X = w * 16 - 2, H = h * T; ground(c, X);
        if (sd) { // a golden pavilion over the garden's water
            const tiles = ['#5b5148', '#3f3832', '#857a6c'], tier = (W, top, bottom, n, gold) => { box(c, -W, top, W * 2, bottom - top, 1, vgrad(c, top, bottom, gold ? '#f8dc84' : '#f7f1e4', gold ? '#d39f3a' : '#d9ceb9'), INK, 1.8); for (let i = 0; i <= n; i++) { const x = -W + 3 + i * (W * 2 - 6) / n; box(c, x - 2.6, top, 5.2, bottom - top, 0.6, gold ? '#b07c24' : '#6b4637', INK, 0.9); if (i < n && !(bottom === 0 && Math.abs(x + W / n) < 26)) shoji(c, x + (W - 3) / n, bottom - 15, W * 1.45 / n, Math.min(30, bottom - top - 30), lit, 4, 3); } for (const y of [bottom - 11]) { line(c, [-W - 5, y, W + 5, y], INK, 4.4); line(c, [-W - 5, y, W + 5, y], gold ? '#8f3a34' : '#7a4f3c', 2.6); for (let x = -W; x <= W; x += 9) line(c, [x, y, x, bottom - 2], gold ? '#8f3a34' : '#7a4f3c', 1.6); } };
            tier(X * 0.4, -H - 6, -H + 50, 4, true); Art.kawara(c, X * 0.58, X * 0.12, -H - 58, -H - 2, tiles);
            line(c, [0, -H - 62, 0, -H - 76], INK, 5); smooth(c, [-11, -H - 86, -3, -H - 78, 0, -H - 90, 5, -H - 97, 6, -H - 88, 14, -H - 92, 6, -H - 76, 0, -H - 72], GOLD, INK, 1.5);
            tier(X * 0.66, -H + 74, -H * 0.42, 6, true); Art.kawara(c, X * 0.86, X * 0.44, -H + 38, -H + 80, tiles);
            tier(X - 16, -H * 0.42 + 34, 0, 8, false); Art.kawara(c, X + 12, X * 0.7, -H * 0.42 - 12, -H * 0.42 + 40, tiles);
            box(c, -22, -60, 44, 60, 1, lit ? '#e39a4a' : '#4a3230', INK, 1.7); line(c, [0, -58, 0, -1], INK, 1.6); for (const d of [-1, 1]) { box(c, d * 11 - 8, -54, 16, 50, 1, '#a8433a', INK, 1.2); ell(c, d * 4.6, -28, 2, 2, GOLD, INK, 0.8); Art.chochin(c, d * 34, -60, 1.3, '#b8382e', lit); }
            for (let i = 0; i < 3; i++) box(c, -26 - i * 4, -7 + i * 3.4, 52 + i * 8, 4.4, 1, '#a29b95', INK, 1.1);
            garden(c, X + 6, 1); return;
        }
        const wall = ['#f0dfb4', '#eccfc0', '#d7e2e6', '#e6dfd2'][v % 4], stone = '#fbf5e6', slate = ['#5f6d80', '#46525f', '#8493a4'];
        const mansard = (x0, x1, top, eave) => { poly(c, [x0 - 5, eave, x0 + 14, top, x1 - 14, top, x1 + 5, eave], vgrad(c, top, eave, slate[2], slate[0]), INK, 1.8); for (let y = top + 9; y < eave; y += 9) line(c, [x0 + 12 - (y - top) / (eave - top) * 15, y, x1 - 12 + (y - top) / (eave - top) * 15, y], slate[1], 1.1); snowOn(c, x0 + 14, x1 - 14, top + 1, 20); box(c, x0 + 9, top - 5, x1 - x0 - 18, 6, 1.4, GOLD, INK, 1.2); box(c, x0 - 8, eave - 2, x1 - x0 + 16, 8, 1.6, stone, INK, 1.4); };
        const block = (x0, x1, top, n) => { box(c, x0, top, x1 - x0, -top, 1, vgrad(c, top, 0, wall, shade(wall, 0.87)), INK, 1.8); const step = (x1 - x0) / n; for (let i = 0; i <= n; i++) { const x = x0 + i * step; box(c, x - 3, top + 4, 6, -top - 10, 1, stone, 'rgba(43,39,48,0.55)', 1); } box(c, x0 - 3, top * 0.52, x1 - x0 + 6, 6, 1, stone, INK, 1.1); box(c, x0 - 3, -9, x1 - x0 + 6, 9, 1, '#c9c0b2', INK, 1.2); };
        const top = -H * 0.6;
        block(-X + 6, X - 6, top, 10); mansard(-X + 6, X - 6, top - 52, top);
        const step = (X * 2 - 12) / 10; for (let i = 0; i < 10; i++) { const x = -X + 6 + (i + 0.5) * step; if (Math.abs(x) < 46) continue; pane(c, x, top * 0.52 - 12, step * 0.44, 44, lit, true); pane(c, x, -20, step * 0.44, 48, lit); if (i % 2) { box(c, x - 9, top - 40, 18, 28, 1, stone, INK, 1.2); pane(c, x, top - 17, 9, 14, lit, true); } }
        // The middle, taller, with a round roof and steps.
        block(-58, 58, top - 34, 4); for (const x of [-43, 43]) { pane(c, x, top * 0.52 - 12, 15, 52, lit, true); pane(c, x, -20, 15, 48, lit); } pane(c, 0, top * 0.52 - 12, 34, 50, lit, true);
        poly(c, [-66, top - 32, 0, top - 70, 66, top - 32], stone, INK, 1.8); poly(c, [-50, top - 36, 0, top - 63, 50, top - 36], wall, INK, 1.1); ell(c, 0, top - 46, 7.6, 7.6, GOLD, INK, 1.3); for (let i = 0; i < 8; i++) line(c, [0, top - 46, Math.cos(i * TAU / 8) * 13, top - 46 + Math.sin(i * TAU / 8) * 9], GOLD, 1.5);
        smooth(c, [-38, top - 54, -38, top - 96, -14, top - 122, 14, top - 122, 38, top - 96, 38, top - 54, 0, top - 76], vgrad(c, top - 122, top - 60, slate[2], slate[0]), INK, 1.8); for (const x of [-20, 0, 20]) line(c, [x * 0.5, top - 117, x * 1.2, top - 90, x * 1.3, top - 68], GOLD, 1.8);
        box(c, -9, top - 137, 18, 18, 1.4, stone, INK, 1.4); pane(c, 0, top - 121, 7, 9, lit); smooth(c, [-11, top - 136, 0, top - 152, 11, top - 136, 0, top - 134], GOLD, INK, 1.3); line(c, [0, top - 146, 0, top - 164], INK, 3.4); smooth(c, [1, top - 164, 11, top - 166, 20, top - 162, 19, top - 154, 10, top - 157, 1, top - 155], BOOKS[v % 7], INK, 1.2);
        c.beginPath(); c.moveTo(-20, 0); c.lineTo(-20, -44); c.quadraticCurveTo(0, -72, 20, -44); c.lineTo(20, 0); c.closePath(); c.fillStyle = '#35538a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); c.strokeStyle = GOLD; c.lineWidth = 4; c.stroke(); line(c, [0, -56, 0, 0], INK, 1.6); for (const d of [-1, 1]) { box(c, d * 10 - 5.6, -41, 11.2, 16, 1.4, null, GOLD, 1.3); box(c, d * 10 - 5.6, -21, 11.2, 15, 1.4, null, GOLD, 1.3); ell(c, d * 3.6, -23, 1.7, 1.7, GOLD, INK, 0.7); limb(c, d * 32, -56, d * 32, -62, 1.6, '#4a464f'); box(c, d * 32 - 4, -55, 8, 11, 2, lit ? '#ffd98c' : '#cfe0e4', INK, 1.1); }
        for (let i = 0; i < 3; i++) box(c, -28 - i * 6, -6 + i * 3.2, 56 + i * 12, 4.4, 1, '#d5cdc0', INK, 1.1);
        garden(c, X, 0);
    }
    const olderHome = Art.home, olderClan = Art.clanHome, olderInside = Art.inside;
    const home = (c, level, w, h, v, sd, lit) => (level > 6 ? palace(c, w, h, v, sd, lit) : olderHome(c, level, w, h, v, sd, lit));
    const clanHome = (c, era, v, sd, lit) => (era < 5 ? olderClan(c, era, v, sd, lit) : sd ? machiya(c, v, lit) : townHouse(c, v, lit));
    function inside(c, level, w, h, v, sd, front) {
        olderInside(c, level > 6 ? 4 : level, w, h, v, sd, front);
        if (level < 7) return;
        const X = w * 16, H = h * T, wall = sd ? '#efd58c' : '#e7eef0', trim = sd ? '#8f3a34' : GOLD;
        if (front) { for (const d of [-1, 1]) { box(c, d > 0 ? 16 : -X, -31, X - 16, 31, 1, vgrad(c, -31, 0, wall, shade(wall, 0.85)), INK, 1.7); line(c, [d * 18, -26, d * (X - 2), -26], trim, 2.4); line(c, [d * 18, -6, d * (X - 2), -6], trim, 2.4); } return; }
        box(c, -X, -H - 26, X * 2, 54, 1, vgrad(c, -H - 26, -H + 28, wall, shade(wall, 0.88)), INK, 1.7); line(c, [-X + 2, -H - 20, X - 2, -H - 20], trim, 3); line(c, [-X + 2, -H + 22, X - 2, -H + 22], trim, 3);
        for (const x of [-0.72, -0.36, 0.36, 0.72]) { if (sd) shoji(c, x * X, -H + 14, 34, 28, false, 6, 3); else { pane(c, x * X, -H + 16, 20, 24, false, true); for (const d of [-1, 1]) smooth(c, [x * X + d * 16, -H - 18, x * X + d * 5, -H - 18, x * X + d * 11, -H, x * X + d * 17, -H + 17], '#a8433a', INK, 1.1); } }
        c.fillStyle = sd ? '#6b4a52' : '#a8433a'; c.fillRect(-20, -H + T + 2, 40, H - T - 32); for (const d of [-1, 1]) line(c, [d * 16, -H + T + 2, d * 16, -30], GOLD, 2.2);
        // Something to hang over the hall.
        if (sd) for (const d of [-1, 1]) Art.chochin(c, d * X * 0.2, -H - 14, 1.7, '#b8382e', true);
        else { line(c, [0, -H - 26, 0, -H - 4], INK, 2); for (const d of [-1, 1]) { line(c, [0, -H + 2, d * 12, -H + 8, d * 17, -H - 4], GOLD, 2.4); line(c, [0, -H, d * 6, -H + 7, d * 9, -H - 3], GOLD, 2.2); for (const x of [9, 17]) ell(c, d * x, -H - 8, 2.1, 3.4, '#fff0b0', '#e0913f', 0.9); } ell(c, 0, -H + 2, 3, 3.4, GOLD, INK, 1); }
    }

    // =====================================================================
    // To travel. people is a list of functions that draw someone sitting, the
    // driver first.
    // =====================================================================
    function wheel(c, x, y, r, t) { ell(c, x, y, r, r, null, INK, 4.6); ell(c, x, y, r, r, null, '#b98a5e', 2.4); for (let i = 0; i < 8; i++) { const a = t + i * TAU / 8; line(c, [x, y, x + Math.cos(a) * r, y + Math.sin(a) * r], '#8a5f40', 1.5); } ell(c, x, y, 2.6, 2.6, GOLD, INK, 1); }
    function carriage(c, t, moving, people) {
        const color = Art.side ? '#3d4f7a' : '#8f2f3a', hop = moving ? Math.sin(t * 2.1) * 0.7 : 0, trim = GOLD;
        ell(c, 4, 2, 66, 8, 'rgba(24,22,36,0.26)');
        c.save(); c.translate(46, 0); Art.MOUNTS[1](c, t, moving); c.restore();
        line(c, [8, -13, 34, -18, 58, -22], INK, 4); line(c, [8, -13, 34, -18, 58, -22], '#6b4c3f', 2.2);
        wheel(c, -40, -11, 11.6, t * 0.55); wheel(c, 8, -9, 9.4, t * 0.65);
        c.save(); c.translate(0, hop);
        line(c, [-50, -17, -38, -13, 10, -13, 20, -20], INK, 4.4); line(c, [-50, -17, -38, -13, 10, -13, 20, -20], '#5d5964', 2.2);
        // Friends look out of the window; the driver sits up front.
        box(c, -47, -59, 46, 43, 6, shade(color, 0.42), INK, 1.8);
        for (const [i, who] of people.slice(1).entries()) { c.save(); c.beginPath(); c.rect(-45, -57, 42, 27); c.clip(); c.translate([-34, -14, -24][i] || 0, -17 + (i > 1 ? -3 : 0)); c.scale(0.86, 0.86); who(c); c.restore(); }
        c.beginPath(); c.roundRect(-48, -60, 48, 45, 7); c.roundRect(-42, -54, 15.6, 21, 3); c.roundRect(-21.6, -54, 15.6, 21, 3); c.fillStyle = color; c.fill('evenodd'); c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.roundRect(-48, -60, 48, 45, 7); c.stroke();
        for (const x of [-42, -21.6]) box(c, x, -54, 15.6, 21, 3, null, trim, 1.5); line(c, [-46, -29, -2, -29], trim, 1.8); box(c, -30, -27, 14, 11, 1.4, null, trim, 1.1); ell(c, -23, -21.6, 2, 2, trim, INK, 0.7);
        smooth(c, [-52, -58, -46, -66, -24, -69, -2, -66, 4, -58, -24, -56], shade(color, 0.72), INK, 1.7); for (const x of [-46, -2]) ell(c, x, -66, 2, 2.6, trim, INK, 0.8);
        box(c, 1, -30, 19, 6, 2, '#6b4031', INK, 1.4); line(c, [18, -25, 26, -17], INK, 3.6);
        c.save(); c.translate(9, -28); people[0](c); c.restore();
        line(c, [18, -41, 40, -44, 64, -38], '#5f4030', 1.4); box(c, -3, -48, 6, 8, 1.6, '#ffd98c', INK, 1);
        c.restore();
    }
    const FLIGHT = 58; // how high a balloon is drawn over its place on the map
    function balloon(c, t, moving, people) {
        ell(c, 0, 0, 25, 8, 'rgba(24,22,36,0.24)');
        c.save(); c.translate(Math.sin(t * 0.9) * 1.6, -FLIGHT + Math.sin(t * 1.3) * 2.6); c.rotate(Math.sin(t * 0.7) * 0.02);
        const col = Art.side ? ['#f3ead6', '#b8443a', '#35466e'] : ['#35538a', '#f0c452', '#a8433a'];
        for (const x of [-15, 15]) line(c, [x, -18, x * 1.5, -74], '#8a6a4c', 1.5);
        for (const [i, who] of people.slice(1).entries()) { c.save(); c.translate([-9, 9][i] || 0, -7); who(c); c.restore(); }
        c.save(); c.translate(0, -4); people[0](c); c.restore();
        // The basket hides their legs.
        smooth(c, [-20, -21, 20, -21, 18, 2, 13, 6, -13, 6, -18, 2], '#c08a4e', INK, 1.8);
        c.save(); c.beginPath(); c.rect(-18, -18, 36, 22); c.clip(); for (let j = 0; j < 4; j++) for (let x = -20 + (j % 2) * 4; x < 20; x += 8) line(c, [x, -14 + j * 5, x + 5, -14 + j * 5], '#8a5a30', 1.7); c.restore();
        line(c, [-20, -20, 0, -18, 20, -20], INK, 6); line(c, [-20, -20, 0, -18, 20, -20], '#e0b070', 3.4); for (const x of [-17, 17]) ell(c, x, -8, 3.8, 5.6, '#d9c69a', INK, 1.1);
        for (const x of [-12, 12]) line(c, [x, -19, x * 1.4, -74], '#a98a64', 1.5);
        // Fire in the mouth of the bag, and the bag.
        smooth(c, [-5, -66, -2, -76 - Math.sin(t * 17) * 2, 1, -84, 4, -74, 5, -66], '#ff9a3c'); smooth(c, [-2.4, -66, 0, -75, 2.4, -66], '#fff0b0'); box(c, -7, -68, 14, 5, 1.4, '#76727e', INK, 1.2);
        const bag = () => { c.beginPath(); c.moveTo(-14, -78); c.bezierCurveTo(-26, -96, -52, -110, -52, -140); c.bezierCurveTo(-52, -176, -28, -194, 0, -194); c.bezierCurveTo(28, -194, 52, -176, 52, -140); c.bezierCurveTo(52, -110, 26, -96, 14, -78); c.closePath(); };
        bag(); c.fillStyle = col[0]; c.fill(); c.save(); bag(); c.clip();
        for (const [x, k] of [[0, 1], [-40, 0], [40, 0]]) { c.beginPath(); c.moveTo(x * 0.24 - 3, -76); c.quadraticCurveTo(x - 12, -120, x - 9, -142); c.quadraticCurveTo(x * 0.7 - 8, -180, 0, -195); c.quadraticCurveTo(x * 0.7 + 8, -180, x + 9, -142); c.quadraticCurveTo(x + 12, -120, x * 0.24 + 3, -76); c.closePath(); c.fillStyle = col[1]; c.fill(); }
        c.fillStyle = col[2]; c.fillRect(-60, -142, 120, 13); line(c, [-60, -142, 60, -142], GOLD, 1.8); line(c, [-60, -129, 60, -129], GOLD, 1.8); for (let x = -44; x < 50; x += 11) ell(c, x, -135.6, 2.2, 2.2, GOLD);
        const g = c.createRadialGradient(-18, -164, 6, 0, -140, 66); g.addColorStop(0, 'rgba(255,255,255,0.4)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(30,24,50,0.34)'); c.fillStyle = g; c.fillRect(-60, -200, 120, 130); c.restore();
        bag(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); ell(c, 0, -78, 14, 3.4, '#5b3b2e', INK, 1.4);
        c.restore();
    }
    const RIDES = { 9: carriage, 10: balloon };

    // =====================================================================
    // Effects. k goes from 0 to 1; the origin is where it happened.
    // =====================================================================
    const fade = (a) => Math.max(0, Math.min(1, a)).toFixed(3);
    function spark(c, t) { for (let i = 0; i < 7; i++) { const a = t * 31 + i * 0.9, r = 3 + hash(i, t * 24 | 0, 4) * 8; line(c, [9, -13, 9 + Math.cos(a) * r, -13 + Math.sin(a) * r], i % 2 ? '#fff6c4' : '#ff9a3c', 1.6); } ell(c, 9, -13, 2.6, 2.6, '#fffbe0'); }
    // cloud draws round puffs as one shape: outlines first, then the inside.
    // They shrink away instead of fading, so nothing shows through.
    function cloud(c, puffs, lo, hi) {
        for (const [x, y, s] of puffs) ell(c, x, y, s + 1.6, s * 0.9 + 1.6, INK);
        for (const [x, y, s] of puffs) ell(c, x, y, s, s * 0.9, lo);
        for (const [x, y, s] of puffs) ell(c, x - s * 0.18, y - s * 0.24, s * 0.62, s * 0.5, hi);
    }
    function boom(c, k) {
        if (k < 0.25) ell(c, 0, -10, 60 + k * 260, 44 + k * 190, 'rgba(255,244,200,' + fade(1 - k * 4) + ')');
        const puffs = [];
        for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + hash(i, 1, 6), r = (34 + hash(i, 2, 6) * 74) * Math.pow(k, 0.45), s = (22 + hash(i, 3, 6) * 18) * Math.min(1, 0.6 + k * 2) * Math.min(1, (1 - k) * 1.7); puffs.push([Math.cos(a) * r, Math.sin(a) * r * 0.7 - 12 - k * 46, s]); }
        cloud(c, puffs, k < 0.16 ? '#ff9a3c' : k < 0.3 ? '#a8705a' : '#6f6876', k < 0.16 ? '#ffe08a' : k < 0.3 ? '#d99a6a' : '#96909e');
        for (let i = 0; i < 14; i++) { const a = i * 2.4, r = k * (70 + hash(i, 7, 6) * 90), y = Math.sin(a) * r * 0.6 - Math.sin(Math.min(1, k * 1.5) * Math.PI) * 60; if (k < 0.7) box(c, Math.cos(a) * r - 3, y - 3, 6, 5, 1, i % 2 ? '#8f8b95' : '#6b5344', INK, 1); }
    }
    const BURST = [['#ff6a5a', '#ffd27a'], ['#6ac7ff', '#e8f6ff'], ['#ffd34d', '#fff6d0'], ['#8fe07a', '#f2ffd8'], ['#e08aff', '#ffe6ff'], ['#ff9ac4', '#fff0f6']];
    function firework(c, k, n) {
        const up = 190; if (k < 0.2) { const y = -up * Math.sin(k / 0.2 * Math.PI / 2); line(c, [0, y, Math.sin(k * 90) * 2, y + 24], 'rgba(255,214,130,0.9)', 2.6); ell(c, 0, y, 2.6, 2.6, '#fffbe0'); return; }
        for (let b = 0; b < 3; b++) {
            const q = (k - 0.2 - b * 0.13) / 0.5; if (q <= 0 || q >= 1) continue;
            const [col, hi] = BURST[(n + b * 2) % 6], x = [0, -76, 70][b] + (n % 17) - 8, y = -up + [0, 36, 22][b], r = (62 + b * 7) * Math.pow(q, 0.4); c.globalAlpha = 1 - q * q;
            for (let i = 0; i < 26; i++) { const a = i * TAU / 26 + b, z = i % 2 ? 1 : 0.62, dx = Math.cos(a) * r * z, dy = Math.sin(a) * r * z + q * q * 24; line(c, [x + dx * 0.72, y + dy * 0.72, x + dx, y + dy], i % 2 ? col : hi, 2.2); ell(c, x + dx, y + dy, 1.9, 1.9, hi); }
            if (q < 0.2) ell(c, x, y, 26, 26, 'rgba(255,255,240,' + fade(0.7 - q * 3.5) + ')'); c.globalAlpha = 1;
        }
    }
    function gunSmoke(c, k) { const puffs = []; for (let i = 0; i < 6; i++) { const a = i * 1.1, r = 6 + k * 22; puffs.push([Math.cos(a) * r, -16 + Math.sin(a) * r * 0.6 - k * 16, (6 + hash(i, 1, 2) * 4) * (1 - k)]); } cloud(c, puffs, '#cfcbd6', '#f4f2f7'); }
    function healing(c, k) { for (let i = 0; i < 9; i++) { const a = i * TAU / 9, r = 26 + (i % 3) * 32, x = Math.cos(a) * r, y = Math.sin(a) * r * 0.55 - 14 - k * 38; c.globalAlpha = 1 - k; box(c, x - 1.7, y - 5, 3.4, 10, 0.8, '#9ff0a0', INK, 0.8); box(c, x - 5, y - 1.7, 10, 3.4, 0.8, '#9ff0a0'); c.globalAlpha = 1; } }
    function notes(c, t) { for (let i = 0; i < 3; i++) { const k = (t * 0.55 + i / 3) % 1, x = -12 + i * 12 + Math.sin(k * 7 + i) * 4, y = -46 - k * 26; c.globalAlpha = Math.sin(k * Math.PI); for (const [col, w] of [['#fffaf0', 4], [INK, 1.6]]) { line(c, [x + 2.4, y, x + 2.4, y - 9], col, w); line(c, [x + 2.4, y - 9, x + 7, y - 7], col, w); } ell(c, x, y, 3, 2.4, INK, '#fffaf0', 0.9, -0.3); c.globalAlpha = 1; } }
    function ball(c) { line(c, [-26, 0, -4, 0], 'rgba(255,240,200,0.6)', 2); ell(c, 0, 0, 3.2, 3.2, '#4a4650', INK, 1.2); ell(c, -0.9, -1, 0.9, 0.9, '#d8d6de'); }

    // =====================================================================
    // Icons
    // =====================================================================
    const heap = (c, a, b, hi) => { smooth(c, [-14, 10, -9, 0, -3, -7, 3, -8, 9, 0, 14, 10, 0, 13], a, INK, 1.6); smooth(c, [-9, 5, -4, -3, 1, -5, 3, 0, -3, 5], b); for (const [x, y] of [[-6, 7], [2, 3], [7, 7], [0, 9], [-2, -2]]) ell(c, x, y, 1.1, 1, hi); };
    const lump = (kind) => (c) => { const [lo, mid, hi] = ORES[kind]; for (const [x, y, k] of [[-6, 4, 1], [6, 5, 0.9], [0, -5, 1]]) { poly(c, [x - 7 * k, y + 5 * k, x - 6 * k, y - 3 * k, x, y - 7 * k, x + 6 * k, y - 3 * k, x + 7 * k, y + 4 * k, x, y + 7 * k], mid, INK, 1.5); poly(c, [x, y - 7 * k, x + 6 * k, y - 3 * k, x + 7 * k, y + 4 * k, x + 1, y + 1], lo); line(c, [x - 4 * k, y - 2 * k, x - 1, y - 4 * k], hi, 1.6); } };
    Object.assign(ICONS, {
        157: (c) => fit(c, 0.52, 13, () => press(c, 0)), 158: (c) => heap(c, '#d9c392', '#eddcb2', '#b39a68'),
        159: (c) => { poly(c, [-11, -11, 9, -13, 12, 9, -9, 12], 'rgba(178,224,234,0.92)', INK, 1.7); poly(c, [-8, -8, -1, -9, -6, 8, -7, 8], 'rgba(255,255,255,0.75)'); line(c, [4, -9, 0, 8], 'rgba(255,255,255,0.8)', 1.6); },
        160: lump(99), 161: lump(190), 162: (c) => heap(c, '#3b3844', '#5a5664', '#8f8b9c'),
        163: heldTool('musket', 'steel'),
        164: (c) => { for (const [x, y, a] of [[-6, 3, -0.3], [2, -2, 0.1], [9, 4, 0.4]]) { c.save(); c.translate(x, y); c.rotate(a); box(c, -3.6, -7, 7.2, 15, 1.4, '#efe2c2', INK, 1.4); line(c, [-3, 4.6, 3, 4.6], '#b8443a', 1.8); ell(c, 0, -7, 3.6, 3.8, '#8d8b96', INK, 1.3); ell(c, -1, -8.4, 1, 1, '#fff'); c.restore(); } },
        165: (c) => fit(c, 0.84, 13, () => keg(c)),
        166: (c) => { for (const [x, col] of [[-6, '#b8443a'], [5, '#35538a']]) { c.save(); c.translate(x, 0); c.rotate(x * 0.03); line(c, [2.6, 0, 2.6, 15], INK, 3); line(c, [2.6, 0, 2.6, 15], '#c9a06a', 1.4); box(c, -3.6, -7, 7.2, 14, 1, col, INK, 1.4); line(c, [-3, -2, 3, -2], GOLD, 1.8); line(c, [-3, 3, 3, 3], GOLD, 1.8); poly(c, [-4.6, -6.6, 0, -14, 4.6, -6.6], '#f0c452', INK, 1.3); c.restore(); } },
        167: (c) => { c.save(); c.rotate(-0.6); box(c, -14, -3, 10, 6, 1, '#6b4031', INK, 1.4); box(c, -5, -4, 10, 8, 1, GOLD, INK, 1.4); box(c, 4, -5.2, 10, 10.4, 1, '#6b4031', INK, 1.4); box(c, 12, -6, 3.4, 12, 1, GOLD, INK, 1.2); ell(c, 15.4, 0, 1.8, 5, '#cfeef4', INK, 1); line(c, [-12, -1.4, 10, -2.6], 'rgba(255,255,255,0.35)', 1.4); c.restore(); },
        168: (c) => { box(c, -13, -7, 26, 18, 3, '#8a5638', INK, 1.7); line(c, [-5, -7, -4, -12, 4, -12, 5, -7], INK, 4); line(c, [-5, -7, -4, -12, 4, -12, 5, -7], '#c48a4c', 1.8); ell(c, 0, 2, 6.8, 6.8, '#fbf6e6', INK, 1.2); box(c, -1.6, -2.8, 3.2, 9.6, 0.6, '#c43c30'); box(c, -4.8, 0.4, 9.6, 3.2, 0.6, '#c43c30'); },
        169: (c) => fit(c, 0.46, 14, () => bookcase(c, 2, 0)),
        170: (c) => { c.save(); c.translate(-3, 11); c.scale(0.3, 0.3); carriage(c, 0, false, [() => {}]); c.restore(); },
        171: (c) => { c.save(); c.translate(0, 23); c.scale(0.15, 0.15); balloon(c, 0.3, false, [() => {}]); c.restore(); },
        172: (c) => { smooth(c, [-13, 0, 13, 0, 9, 11, -9, 11], '#e8e2d4', INK, 1.6); for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-7 + i * 2.8, -1, 4 + (i % 2) * 1.6, Math.PI, TAU); c.strokeStyle = i % 2 ? '#f4d77c' : '#dcae48'; c.lineWidth = 2; c.stroke(); } ell(c, 0, -5, 5.4, 3, '#c8453a', INK, 1); ell(c, 1, -7, 2, 1.1, '#fff0b0'); line(c, [-13, 1, 13, 1], '#35538a', 2); },
        173: (c) => { ell(c, 0, 10, 15, 4, '#d8d3da', INK, 1.4); box(c, -11, -2, 22, 11, 3, '#e8b87a', INK, 1.6); smooth(c, [-12, -2, -8, -7, 0, -9, 8, -7, 12, -2, 9, 2, 5, 0, 1, 3, -4, 0, -8, 2], '#fff3e6', INK, 1.4); for (const x of [-6, 0, 6]) ell(c, x, -9 + Math.abs(x) * 0.2, 2.2, 2.2, '#c43c4e', INK, 0.9); line(c, [-11, 5, 11, 5], '#c43c4e', 1.6); },
        174: (c) => { c.save(); c.translate(-1, 1); c.scale(1.1, 1.1); c.rotate(-0.7); c.translate(-8, 0); tool(c, 'fiddle'); c.restore(); },
        906: (c) => fit(c, 0.068, 13, () => palace(c, 11, 10, 0, 0, false)),
    });
    Object.assign(Art.KNOW_ICON, { 80: 157, 81: 159, 82: 162, 83: 163, 84: 166, 85: 167, 86: 168, 87: 169, 88: 170, 89: 171, 90: 173, 91: 174, 92: 906 });
    for (let k = 80; k <= 92; k++) ICONS[500 + k] = (c) => Art.book(c, '#2f5f62', Art.KNOW_ICON[k]);

    Object.assign(Art.kit, { pane, snowOn, cloud, garden, BOOKS }); // for industry.js
    Object.assign(Art, { press, keg, bookcase, home, clanHome, inside, RIDES, FLIGHT, spark, boom, firework, gunSmoke, healing, notes, ball });
})();
