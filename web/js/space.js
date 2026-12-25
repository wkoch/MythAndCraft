// Drawings of the age of space: the Moon and what was left on it, the ship, the
// suit, life under domes, the hidden worlds and the light of whoever solved it
// all. See art.js for the conventions.
(() => {
    'use strict';

    const { T, TAU, INK, hash, ell, box, poly, smooth, line, limb, vgrad, shade, shadow, heldTool, ICONS, WORN } = Art.kit;
    const WHITE = '#f6f5f0', PALE = '#dfe4ea', STEEL = '#aeb6c2', DARK = '#2f3444', GOLD = '#e8bd55', GLOW = '#8fe6ff', OLD = '#ffe9a8', RED = '#c9483a';
    const ring = (c, x, y, rx, ry, color, w) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.strokeStyle = color; c.lineWidth = w; c.stroke(); };
    const shine = (c, p, color, w) => { c.save(); c.globalAlpha *= 0.35; line(c, p, color, w * 2.8); c.restore(); line(c, p, color, w); };
    // halo is a soft round light. rgb: '255,240,190'.
    const halo = (c, x, y, r, rgb, a) => { const g = c.createRadialGradient(x, y, r * 0.1, x, y, r); g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
    // twinkle is a star with four points.
    const twinkle = (c, x, y, s, color) => poly(c, [x, y - s, x + s * 0.24, y - s * 0.24, x + s, y, x + s * 0.24, y + s * 0.24, x, y + s, x - s * 0.24, y + s * 0.24, x - s, y, x - s * 0.24, y - s * 0.24], color);
    const half = (c, x, y, r, fill, w) => { c.beginPath(); c.arc(x, y, r, Math.PI, 0); c.closePath(); c.fillStyle = fill; c.fill(); if (w) { c.strokeStyle = INK; c.lineWidth = w; c.stroke(); } };

    // =====================================================================
    // Ground
    // =====================================================================
    const VOID = 12, DUST = 13, MARE = 14, RUIN = 15, LAVA = 16, ABYSS = 17, HEART = 18, GARDEN = 19;
    const pits = (lo, hi, much) => (c, { r, px, py }) => {
        for (let i = 0; i < 2; i++) ell(c, px(), py(), 1 + r() * 1.6, 0.8 + r(), r() < 0.5 ? lo : hi);
        if (r() < much) { const x = px(), y = py(), s = 2.6 + r() * 4; ell(c, x, y + 0.8, s, s * 0.62, hi); ell(c, x, y, s, s * 0.6, lo); ell(c, x + 0.6, y + 0.9, s * 0.72, s * 0.38, shade(lo, 0.86)); }
        if (r() < 0.12) { const x = px(), y = py(); line(c, [x - 6, y, x, y - 2, x + 6, y], hi, 1.2); }
    };
    Art.GROUND[VOID] = { base: '#0c0d20', rim: '#0c0d20', hi: '#2b2352', lo: '#06070f', deco(c, { r, px, py }) {
        for (let i = 0; i < 3; i++) if (r() < 0.75) { const s = 0.5 + r() * r() * 1.5; ell(c, px(), py(), s, s, ['#ffffff', '#cfe2ff', '#ffe6c4'][r() * 3 | 0]); }
        if (r() < 0.05) twinkle(c, px(), py(), 3 + r() * 2.4, '#eef4ff');
    } };
    Art.GROUND[DUST] = { base: '#b5b3c2', rim: '#77748a', hi: '#cdcbd8', lo: '#9c99ad', deco: pits('#9491a6', '#d3d1dd', 0.24) };
    Art.GROUND[MARE] = { base: '#85829a', rim: '#6a677f', hi: '#97949f', lo: '#716e86', deco: pits('#6d6a82', '#9f9cb0', 0.16) };
    Art.GROUND[RUIN] = { base: '#cfc8dc', rim: '#6d6683', hi: '#e4def0', lo: '#b5adc8', deco(c, { r, x, y, tx, ty }) { // slabs somebody cut, with a line of gold here and there
        const v = hash(tx, ty, 91);
        box(c, x + 1, y + 1, 30, 30, 3, ['#d6cfe2', '#cac3d8', '#ddd7e8'][v * 3 | 0], 'rgba(90,82,116,0.55)', 1);
        line(c, [x + 3, y + 3.2, x + 28, y + 3.2], 'rgba(255,255,255,0.5)', 1.2);
        if (v < 0.22) { ring(c, x + 16, y + 16, 7, 7, 'rgba(196,150,60,0.5)', 1.2); line(c, [x + 16, y + 5, x + 16, y + 27], 'rgba(196,150,60,0.4)', 1); }
        else if (v < 0.4) { const a = x + 4 + r() * 10; line(c, [a, y + 6, a + 7, y + 13, a + 5, y + 19, a + 12, y + 26], 'rgba(90,82,116,0.5)', 1); }
        if (r() < 0.25) ell(c, x + 5 + r() * 20, y + 6 + r() * 20, 5, 2.6, 'rgba(180,176,196,0.7)');
    } };
    Art.GROUND[LAVA] = { base: '#f0742c', rim: '#ffd27a', hi: '#ffc45a', lo: '#c23f22', deco(c, { r, px, py }) { for (let i = 0; i < 2; i++) { const x = px(), y = py(), s = 5 + r() * 6; smooth(c, [x - s, y, x - s * 0.2, y - s * 0.4, x + s, y - 1, x + s * 0.6, y + s * 0.4, x - s * 0.4, y + s * 0.4], '#7a2c22'); } line(c, [px(), py(), px(), py()], '#fff0a8', 1.4); } };
    Art.GROUND[ABYSS] = { base: '#2c5a70', rim: '#173647', hi: '#3c7489', lo: '#20465a', deco(c, { r, px, py }) {
        { const x = px(), y = py(); line(c, [x - 7, y, x, y - 2.6, x + 7, y], '#4a8a9c', 1.2); }
        if (r() < 0.25) { const x = px(), y = py(); for (let i = 0; i < 5; i++) ell(c, x + Math.cos(i * TAU / 5) * 2.6, y + Math.sin(i * TAU / 5) * 2.2, 1.6, 1.4, ['#e58aa8', '#f2c46a', '#9ae0d0'][tintOf(r)]); }
        if (r() < 0.3) ell(c, px(), py(), 1.2, 1.2, '#a8f0e4');
    } };
    const tintOf = (r) => r() * 3 | 0;
    Art.GROUND[HEART] = { base: '#5d3238', rim: '#2f171c', hi: '#74424a', lo: '#46242b', deco(c, { r, px, py }) {
        for (let i = 0; i < 2; i++) ell(c, px(), py(), 1.4 + r() * 1.6, 1 + r(), r() < 0.5 ? '#7d4a50' : '#3d1e25');
        if (r() < 0.4) { const x = px(), y = py(); const p = [x, y, x + 5, y + 2, x + 4, y + 6, x + 10, y + 8]; line(c, p, 'rgba(255,120,50,0.45)', 3); line(c, p, '#ffb45a', 1); }
    } };
    Art.GROUND[GARDEN] = { base: '#3f3a72', rim: '#8f86d8', hi: '#554e92', lo: '#302b5c', deco(c, { r, px, py }) {
        for (let i = 0; i < 2; i++) { const x = px(), y = py(); for (const d of [-1.6, 0, 1.6]) line(c, [x + d * 0.6, y, x + d, y - 3, x + d * 1.8, y - 5], r() < 0.5 ? '#6d66b4' : '#8c86d0', 1.1); }
        if (r() < 0.4) twinkle(c, px(), py(), 1.6 + r() * 1.6, r() < 0.5 ? '#fff4c0' : '#c8f0ff');
    } };
    // Which ground is under each tile. What isn't here stands on what is around.
    const FLOORS = { 227: DUST, 228: MARE, 232: VOID, 233: RUIN, 240: RUIN, 234: RUIN, 246: RUIN, 257: ABYSS, 258: ABYSS, 259: ABYSS, 260: HEART, 261: HEART, 262: LAVA, 263: GARDEN, 264: GARDEN, 265: GARDEN };
    // The Earth, seen from the Moon. r: its radius.
    function earth(c, x, y, r, t) {
        halo(c, x, y, r * 1.5, '130,190,255', 0.5);
        c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = vgrad(c, y - r, y + r, '#6fb4e0', '#2f6ca8'); c.fill(); c.clip();
        const turn = ((t || 0) * 0.01) % 1 * r * 4;
        for (const o of [0, -r * 4]) for (const [a, b, s, col] of [[0.6, -0.4, 0.6, '#7fb068'], [0.9, 0.3, 0.42, '#c9b878'], [2.2, -0.2, 0.7, '#6fa35a'], [2.7, 0.45, 0.4, '#8cb870'], [3.4, -0.6, 0.36, '#f0f4f6']]) {
            const X = x - r + a * r + turn + o, Y = y + b * r, k = s * r; smooth(c, [X - k, Y - k * 0.2, X - k * 0.3, Y - k * 0.7, X + k * 0.5, Y - k * 0.5, X + k * 0.9, Y + k * 0.1, X + k * 0.2, Y + k * 0.8, X - k * 0.5, Y + k * 0.4], col);
        }
        for (const [a, b, s] of [[-0.4, -0.75, 0.6], [0.3, 0.1, 0.5], [-0.5, 0.5, 0.55], [0.4, 0.8, 0.4]]) { const k = s * r; smooth(c, [x + a * r - k, y + b * r, x + a * r, y + b * r - k * 0.18, x + a * r + k, y + b * r - k * 0.04, x + a * r + k * 0.4, y + b * r + k * 0.14, x + a * r - k * 0.4, y + b * r + k * 0.12], 'rgba(255,255,255,0.8)'); }
        const g = c.createRadialGradient(x - r * 0.5, y - r * 0.5, r * 0.4, x - r * 0.2, y - r * 0.2, r * 1.35); g.addColorStop(0, 'rgba(8,12,36,0)'); g.addColorStop(1, 'rgba(8,12,36,0.82)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
        c.restore(); ring(c, x, y, r, r, 'rgba(190,225,255,0.7)', 1.4);
    }

    // =====================================================================
    // On the Moon
    // =====================================================================
    function moonRock(c, v) {
        const s = 0.86 + (v % 4) * 0.08; shadow(c, 16 * s, 5, 0, -1); c.save(); c.scale(v % 2 ? -s : s, s);
        smooth(c, [-15, 1, -16, -9, -9, -20, 2, -23, 13, -16, 16, -4, 12, 2, 0, 3], '#8a8799', INK, 1.7);
        smooth(c, [-13, -8, -8, -18, 1, -21, 7, -15, 0, -10, -8, -6], '#c4c1d0'); smooth(c, [4, -6, 12, -13, 14, -4, 9, 0], '#6f6c82');
        ell(c, -4, -5, 3.4, 2.2, '#716e84'); ell(c, 5, -13, 2.2, 1.6, '#9d9aad'); line(c, [-9, -12, -4, -17], '#ecebf3', 1.6); c.restore();
    }
    function crystal(c, v) {
        shadow(c, 14, 4.6, 0, -1); halo(c, 0, -12, 26, '150,220,255', 0.45);
        const spike = (x, y, w, h, lean, a, b) => { poly(c, [x - w, y, x - w * 0.8 + lean * 0.6, y - h * 0.72, x + lean, y - h, x + w * 0.9 + lean * 0.6, y - h * 0.68, x + w, y], a, INK, 1.4); poly(c, [x + w * 0.1, y, x + lean * 0.8, y - h * 0.7, x + lean, y - h, x + w * 0.9 + lean * 0.6, y - h * 0.68, x + w, y], b); line(c, [x - w * 0.5 + lean * 0.4, y - 3, x - w * 0.4 + lean * 0.6, y - h * 0.66], '#ffffff', 1.3); };
        const d = v % 2 ? 1 : -1; smooth(c, [-13, 1, -10, -5, 0, -7, 11, -5, 13, 1, 0, 3], '#7b788e', INK, 1.4);
        spike(-d * 7, -2, 3.6, 16, -d * 4, '#a8e4ff', '#6fb4e4'); spike(d * 7, -1, 3.4, 13, d * 5, '#c4d0ff', '#8c94e0'); spike(0, 0, 5, 26 + v % 4, d * 1.5, '#c9f4ff', '#86ccf0'); spike(-d * 3, 1, 2.6, 9, -d * 2, '#e2faff', '#a8e4ff');
    }
    function glint(c, t) { const k = (t * 0.5) % 1; if (k < 0.4) { c.globalAlpha = Math.sin(k / 0.4 * Math.PI); twinkle(c, 1, -22, 6, '#ffffff'); c.globalAlpha = 1; } }
    // The rim of a crater.
    function cliff(c, v) {
        c.save(); c.scale(v % 2 ? -1 : 1, 1); const h = 20 + (v % 5) * 2.4; shadow(c, 21, 7, 2, -1);
        smooth(c, [-20, 2, -21, -9, -13, -h, -2, -h - 4, 9, -h + 1, 20, -10, 21, 2, 0, 5], '#77748a', INK, 1.7);
        smooth(c, [-18, -9, -12, -h + 1, -2, -h - 2, 8, -h + 2, 15, -11, 4, -12, -6, -9], '#c9c6d6'); smooth(c, [-10, 1, -7, -8, 1, -9, 5, 1], '#65627a'); smooth(c, [9, 0, 11, -7, 17, -7, 17, 0], '#65627a');
        line(c, [-12, -h + 4, -3, -h + 0.6, 6, -h + 4], '#f0eff6', 1.7); c.restore();
    }

    // --- What someone left there ---
    const STONE = ['#a79fbd', '#7f7797', '#d6d0e4', '#5d5675'];
    // ruinWall. v says which neighbours are walls: 1 left, 2 right, 4 up, 8 down.
    function ruinWall(c, v) {
        const open = v < 8; box(c, -16.5, -52, 33, open ? 34 : 53, 0, STONE[1]); box(c, -14, -50, 28, open ? 30 : 50, 2, STONE[0]); line(c, [-12, -47.6, 12, -47.6], STONE[2], 1.6);
        if (open) {
            box(c, -16.5, -20, 33, 21, 0, STONE[1]); for (const [x, y, w] of [[-15.6, -18.6, 14], [0.6, -18.6, 15], [-15.6, -9, 22], [8.4, -9, 7.4]]) box(c, x, y, w, 8, 1.4, hash(x, v, 92) < 0.5 ? '#968daf' : '#8a82a4', 'rgba(60,54,80,0.6)', 0.9);
            line(c, [-16.5, -20, 16.5, -20], STONE[2], 2); line(c, [-16.5, 0.6, 16.5, 0.6], INK, 1.7);
        }
        if (!(v & 4)) line(c, [-16.5, -51.6, 16.5, -51.6], INK, 1.7); if (!(v & 1)) line(c, [-16, -52, -16, 1], INK, 1.7); if (!(v & 2)) line(c, [16, -52, 16, 1], INK, 1.7);
    }
    // sign draws one of the five signs, r wide: sun, moon, star, tree, wave.
    function sign(c, n, x, y, r, color, w) {
        c.save(); c.translate(x, y); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = color; c.lineWidth = w || 1.7; c.beginPath();
        if (n === 0) { c.arc(0, 0, r * 0.45, 0, TAU); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; c.moveTo(Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } }
        else if (n === 1) { c.arc(0, 0, r * 0.85, 0.9, TAU - 0.9); c.quadraticCurveTo(-r * 0.25, 0, Math.cos(0.9) * r * 0.85, Math.sin(0.9) * r * 0.85); }
        else if (n === 2) { for (let i = 0; i <= 10; i++) { const a = -TAU / 4 + i * TAU / 10, d = i % 2 ? r * 0.42 : r; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } }
        else if (n === 3) { c.moveTo(0, r); c.lineTo(0, -r * 0.4); c.moveTo(0, r * 0.3); c.lineTo(-r * 0.7, -r * 0.3); c.moveTo(0, r * 0.05); c.lineTo(r * 0.7, -r * 0.5); c.moveTo(-r * 0.9, -r * 0.3); c.arc(0, -r * 0.35, r * 0.62, Math.PI, 0); }
        else for (const d of [-0.5, 0.05, 0.6]) { c.moveTo(-r, r * d); c.quadraticCurveTo(-r * 0.5, r * (d - 0.5), 0, r * d); c.quadraticCurveTo(r * 0.5, r * (d + 0.5), r, r * d); }
        c.stroke(); c.restore();
    }
    const glyph = (c, n, x, y, r, a) => { c.save(); c.globalAlpha *= a * 0.4; sign(c, n, x, y, r, OLD, 5); c.restore(); c.save(); c.globalAlpha *= a; sign(c, n, x, y, r, '#fff6d8', 1.7); c.restore(); };
    function pillar(c, n) {
        shadow(c, 16, 5.4, 0, -1); box(c, -14, -8, 28, 9, 2, STONE[1], INK, 1.6); box(c, -11, -58, 22, 51, 2, vgrad(c, -58, -8, STONE[2], STONE[1]), INK, 1.7); for (const x of [-6.4, 6.4]) line(c, [x, -54, x, -12], 'rgba(93,86,117,0.5)', 1.2);
        box(c, -14, -64, 28, 8, 2, STONE[0], INK, 1.6); line(c, [-12, -62, 12, -62], '#f0ecf8', 1.4); ell(c, 0, -36, 9.4, 9.4, STONE[3], INK, 1.4); sign(c, n, 0, -36, 6, '#a9a1c2', 1.6);
    }
    function pillarLit(c, n, t) { halo(c, 0, -36, 34, '255,226,140', 0.6 + Math.sin(t * 3) * 0.1); glyph(c, n, 0, -36, 6, 1); shine(c, [-10, -60, 10, -60], OLD, 1.6); }
    function mural(c) {
        box(c, -16.5, -52, 33, 53, 0, STONE[1]); box(c, -14, -49, 28, 44, 2, STONE[3], INK, 1.5); line(c, [-16.5, 0.6, 16.5, 0.6], INK, 1.7); line(c, [-16.5, -51.6, 16.5, -51.6], INK, 1.7);
        for (let i = 0; i < 15; i++) { const x = -10 + (i % 5) * 5, y = -42 + (i / 5 | 0) * 13; line(c, hash(i, 1, 93) < 0.5 ? [x - 1.6, y - 3, x + 1.6, y, x - 1.6, y + 3] : [x, y - 3, x, y + 3, x + 2, y + 3], '#8f86ac', 1.2); }
    }
    function muralGlow(c, t) { for (let i = 0; i < 15; i++) { const a = Math.max(0, Math.sin(t * 1.4 - i * 0.55)); if (a < 0.05) continue; const x = -10 + (i % 5) * 5, y = -42 + (i / 5 | 0) * 13; c.globalAlpha = a; line(c, hash(i, 1, 93) < 0.5 ? [x - 1.6, y - 3, x + 1.6, y, x - 1.6, y + 3] : [x, y - 3, x, y + 3, x + 2, y + 3], OLD, 1.6); } c.globalAlpha = 1; }
    function lampTable(c) {
        shadow(c, 19, 6, 0, -1); smooth(c, [-12, 1, -9, -8, 9, -8, 12, 1, 0, 3], STONE[1], INK, 1.6); smooth(c, [-20, -14, -13, -23, 13, -23, 20, -14, 13, -6, -13, -6], STONE[0], INK, 1.7); smooth(c, [-16, -15, -11, -21, 11, -21, 16, -15, 11, -9, -11, -9], STONE[2]);
    }
    function lampsGlow(c, t, bits) { for (let i = 0; i < 9; i++) { const on = bits >> i & 1, x = (i % 3 - 1) * 9, y = -19 + (i / 3 | 0) * 4.4; ell(c, x, y, 2.6, 1.7, on ? OLD : STONE[3], INK, 0.8); if (on) { halo(c, x, y - 2, 8, '255,220,130', 0.55); smooth(c, [x - 1.4, y - 0.6, x, y - 6 - Math.sin(t * 8 + i) * 0.8, x + 1.4, y - 0.6], '#ffd77a'); } } }
    function tablet(c) {
        shadow(c, 13, 4.6, 0, -1); box(c, -13, -6, 26, 8, 2, STONE[1], INK, 1.5); smooth(c, [-10, -4, -11, -28, -6, -38, 6, -38, 11, -28, 10, -4, 0, -3], STONE[0], INK, 1.7); smooth(c, [-7, -10, -8, -27, -4, -34, 4, -34, 8, -27, 7, -10], STONE[2]);
        sign(c, 2, -3, -27, 3, STONE[3], 1.2); sign(c, 4, 3, -21, 3.4, STONE[3], 1.2); for (const y of [-16, -12]) line(c, [-4.4, y, 4.4, y], STONE[3], 1.2);
    }
    function altar(c) {
        shadow(c, 20, 6, 0, -1); box(c, -17, -8, 34, 10, 2, STONE[1], INK, 1.6); limb(c, 0, -8, 0, -50, 4.6, GOLD); ell(c, 0, -53, 4.4, 4.4, OLD, INK, 1.3);
        line(c, [-22, -42, 0, -48, 22, -42], INK, 5); line(c, [-22, -42, 0, -48, 22, -42], GOLD, 2.6);
        for (const d of [-1, 1]) { for (const o of [-7, 7]) line(c, [d * 21, -42, d * 21 + o, -25], '#8a7a50', 1.1); smooth(c, [d * 21 - 9, -26, d * 21 + 9, -26, d * 21 + 5, -20, d * 21 - 5, -20], GOLD, INK, 1.4); }
    }
    function seat(c, v) { ell(c, 0, -15, 15, 11, STONE[1], INK, 1.4); ell(c, 0, -16, 13, 9.4, STONE[2]); ring(c, 0, -16, 9, 6.4, '#b89a52', 1.3); ring(c, 0, -16, 4, 2.8, '#b89a52', 1.3); }
    function seatHum(c, t) { for (let i = 0; i < 2; i++) { const k = (t * 0.25 + i / 2) % 1; c.globalAlpha = (1 - k) * 0.6; ring(c, 0, -16, 6 + k * 22, 4 + k * 15, OLD, 1.4); } c.globalAlpha = 1; }
    function standing(c, v) {
        const h = 26 + (v % 5) * 5, d = v % 2 ? 1 : -1; shadow(c, 11, 4, 0, -1); smooth(c, [-9, 1, -9 + d, -h * 0.6, -5 + d * 3, -h, 4 + d * 3, -h - 2, 8 + d, -h * 0.6, 9, 1, 0, 3], STONE[1], INK, 1.7); smooth(c, [-7, -3, -7 + d, -h * 0.6, -4 + d * 3, -h + 2, 1 + d * 2, -h + 1, 0, -h * 0.5, -1, -2], STONE[0]);
        if (v % 3) sign(c, v % 5, d, -h * 0.55, 3.4, STONE[2], 1.2);
    }
    function ruinDoor(c) {
        box(c, -48.5, -62, 97, 12, 2, STONE[0], INK, 1.7); line(c, [-46, -60, 46, -60], '#f0ecf8', 1.6); box(c, -16.5, -52, 33, 53, 0, STONE[3], INK, 1.6);
        for (const d of [-1, 1]) box(c, d < 0 ? -14.6 : 0.6, -49, 14, 49, 1.4, vgrad(c, -49, 0, '#8a82a4', '#6d6588'), INK, 1.2); sign(c, 0, 0, -26, 9, '#b89a52', 1.6);
        for (let i = 0; i < 6; i++) ell(c, -37.5 + i * 15, -56, 3.6, 3.6, STONE[3], INK, 1.2);
    }
    function doorLights(c, t, bits) { for (let i = 0; i < 6; i++) if (bits >> i & 1) { halo(c, -37.5 + i * 15, -56, 13, '255,226,140', 0.7); ell(c, -37.5 + i * 15, -56, 3.2, 3.2, '#fff6d8', INK, 0.9); } if ((bits & 63) === 63) { halo(c, 0, -26, 40, '255,226,140', 0.45 + Math.sin(t * 2) * 0.12); glyph(c, 0, 0, -26, 9, 1); } }
    function heartBase(c) { shadow(c, 18, 6, 0, -1); smooth(c, [-18, -3, -11, -12, 11, -12, 18, -3, 11, 4, -11, 4], STONE[0], INK, 1.7); ell(c, 0, -8, 9, 3, STONE[3]); ring(c, 0, -8, 9, 3, GOLD, 1.4); }
    function heartLight(c, t) {
        halo(c, 0, -34, 92, '255,240,190', 0.55 + Math.sin(t * 1.7) * 0.08); poly(c, [-7, -8, 7, -8, 15, -84, -15, -84], 'rgba(255,246,214,0.24)');
        for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + t * 0.25, r = 19 + Math.sin(t * 2 + i * 2) * 5; line(c, [Math.cos(a) * 12, -34 + Math.sin(a) * 12, Math.cos(a) * r, -34 + Math.sin(a) * r], 'rgba(255,240,190,0.8)', 1.4); }
        ell(c, 0, -34, 10 + Math.sin(t * 2.3) * 0.8, 10 + Math.sin(t * 2.3) * 0.8, '#ffffff'); ring(c, 0, -34, 14, 14, 'rgba(255,255,255,0.7)', 1.2);
        for (let i = 0; i < 5; i++) { const k = (t * 0.22 + i / 5) % 1; c.globalAlpha = Math.sin(k * Math.PI); twinkle(c, Math.sin(i * 2.4 + t * 0.6) * 20, -10 - k * 70, 2.6, '#fff6d8'); } c.globalAlpha = 1;
    }

    // The watchers: machines of stone and brass, with a single eye. mood: 0 on
    // guard, 1 broken, 2 at peace.
    function machine(c, t, mood) {
        const eye = mood === 0 ? '#ff8a5a' : mood === 2 ? '#8ff0c8' : '#7fd0e8', stone = '#8d85a6';
        for (const d of [-1, 1]) { const k = Math.sin(t * 2 + d) * 2; line(c, [d * 14, -30, d * 23, -24 + k, d * 20, -11 + k], INK, 8); line(c, [d * 14, -30, d * 23, -24 + k, d * 20, -11 + k], stone, 5); ell(c, d * 23, -24 + k, 4, 4, GOLD, INK, 1.2); smooth(c, [d * 20 - 4, -12 + k, d * 20 + 4, -12 + k, d * 20 + 5, -4 + k, d * 20, -1 + k, d * 20 - 5, -4 + k], '#a9a1c2', INK, 1.4); }
        smooth(c, [-15, -14, -18, -34, -11, -47, 0, -50, 11, -47, 18, -34, 15, -14, 6, -7, -6, -7], vgrad(c, -50, -7, '#cfc8de', '#7a7294'), INK, 1.9);
        smooth(c, [-13, -36, -8, -45, 1, -47, 4, -42, -4, -36], 'rgba(255,255,255,0.45)'); line(c, [-16, -21, 0, -16.6, 16, -21], GOLD, 3); line(c, [-16, -21, 0, -16.6, 16, -21], 'rgba(255,250,220,0.5)', 1);
        ell(c, 0, -32, 10, 10, DARK, INK, 1.6); ring(c, 0, -32, 10, 10, GOLD, 1.8);
        return eye;
    }
    function watcher(c, t, moving) { // it hovers
        const up = 8 + Math.sin(t * 0.7) * 2; shadow(c, 16, 5, 0, 0); halo(c, 0, -up + 3, 17, '255,150,90', 0.5); c.save(); c.translate(0, -up); c.rotate(moving ? 0.1 : 0);
        const e = machine(c, t * 0.5, 0), x = 2.4; ell(c, x, -32, 6, 6, 'rgba(255,138,90,0.4)'); ell(c, x, -32, 4, 4.4, e); ell(c, x - 1.2, -33.6, 1.4, 1.4, '#ffffff'); for (const d of [-1, 1]) twinkle(c, d * 6, -5, 2.6, '#ffd2a0'); c.restore();
    }
    function guardian(c) { // sitting against nothing, its chest open
        shadow(c, 22, 7, 0, -1); c.save(); c.translate(0, 5); c.scale(1.2, 1.2); for (const d of [-1, 1]) { smooth(c, [d * 4, -8, d * 13, -11, d * 20, -5, d * 19, 0, d * 6, 0], '#7f7797', INK, 1.5); } machine(c, 0, 1); poly(c, [5, -48, 9, -40, 6, -36, 12, -30], 'rgba(47,52,68,0)', DARK, 1.4); smooth(c, [-6, -19, 0, -21, 6, -19, 5, -10, 0, -8, -5, -10], '#241f30', INK, 1.2); c.restore();
    }
    function guardianLife(c, t, well) {
        c.save(); c.translate(0, 5); c.scale(1.2, 1.2); const k = well ? 1 : 0.35 + Math.max(0, Math.sin(t * 1.6)) * 0.5, col = well ? '143,240,200' : '143,214,255';
        halo(c, 0, -14, 20, col, k * 0.8); poly(c, [0, -19, 4, -14.6, 0, -10, -4, -14.6], well ? '#c8ffe6' : '#c9f4ff', INK, 1); const blink = !well && Math.sin(t * 0.7) > 0.8;
        if (blink) line(c, [-4, -32, 4, -32], '#5f7f94', 1.6); else { ell(c, 0, -32, 6, 6, 'rgba(' + col + ',0.35)'); if (well) { c.beginPath(); c.arc(0, -30, 4.4, Math.PI * 1.15, Math.PI * 1.85); c.strokeStyle = '#8ff0c8'; c.lineWidth = 2.6; c.stroke(); } else { ell(c, 0, -31, 3.6, 3, '#7fd0e8'); line(c, [-6, -35.6, 6, -34], DARK, 3); } } c.restore();
    }

    // =====================================================================
    // What people bring
    // =====================================================================
    // shipBody stands on (0, 0), about 124 high.
    function shipBody(c, legs) {
        if (legs) for (const d of [-1, 1]) { line(c, [d * 9, -22, d * 25, -3], INK, 5.4); line(c, [d * 9, -22, d * 25, -3], STEEL, 2.8); line(c, [d * 14, -40, d * 24, -8], INK, 3.4); line(c, [d * 14, -40, d * 24, -8], PALE, 1.4); ell(c, d * 26, -1.6, 6, 2.6, DARK, INK, 1.3); }
        else for (const d of [-1, 1]) smooth(c, [d * 12, -40, d * 27, -14, d * 28, 3, d * 19, -4, d * 9, -10], RED, INK, 1.8);
        poly(c, [-9, -9, 9, -9, 13, 2, -13, 2], DARK, INK, 1.6); line(c, [-10, -3.4, 10, -3.4], '#6d7688', 1.4);
        smooth(c, [-15, -8, -18, -46, -14, -84, 0, -124, 14, -84, 18, -46, 15, -8, 0, -5], vgrad(c, -124, 0, '#ffffff', '#c6ceda'), INK, 2.1);
        smooth(c, [-13.4, -88, 0, -124, 13.4, -88, 0, -84], RED, INK, 1.6); line(c, [0, -124, 0, -132], INK, 3); ell(c, 0, -132, 2, 2, GOLD, INK, 0.9);
        smooth(c, [-11, -78, 0, -82, 11, -78, 11, -64, 0, -60, -11, -64], '#33506a', INK, 1.7); smooth(c, [-9, -77, 0, -80, 3, -79, -5, -64, -9, -66], 'rgba(200,236,246,0.75)');
        for (const y of [-54, -20]) line(c, [-17, y, 0, y + 3, 17, y], RED, 3.2); box(c, -6.6, -46, 13.2, 22, 6, '#dfe5ec', INK, 1.4); ell(c, 0, -39, 3.2, 3.2, GLOW, INK, 1.1); line(c, [4, -32, 4, -28], INK, 1.6);
        line(c, [-11.6, -50, -10, -84, -5, -102], 'rgba(255,255,255,0.9)', 2.6);
        if (!legs) smooth(c, [-3.4, -24, 0, -34, 3.4, -24, 3.4, 3, -3.4, 3], RED, INK, 1.4);
    }
    function ship(c) { shadow(c, 32, 9, 0, 0); c.save(); c.scale(0.92, 0.92); shipBody(c, true); c.restore(); for (let i = 0; i < 3; i++) line(c, [-7 - i, -9 + i * 4, 7 + i, -9 + i * 4], STEEL, 2); }
    function shipLights(c, t) { if (Math.sin(t * 3) > 0) halo(c, 0, -122, 12, '255,214,130', 0.9); halo(c, 0, -66, 17, '143,230,255', 0.3); }
    function padShip(c) { Art.launchPad(c, false); c.save(); c.translate(-3, -8); c.scale(0.9, 0.9); shipBody(c, false); c.restore(); for (const y of [-34, -66]) { line(c, [22, y, 13, y], INK, 4.4); line(c, [22, y, 13, y], STEEL, 2.2); } }
    function capsule(c) {
        shadow(c, 24, 8, 0, 0); for (const d of [-1, 1]) { line(c, [d * 14, -10, d * 22, 0], INK, 5); line(c, [d * 14, -10, d * 22, 0], STEEL, 2.6); }
        smooth(c, [-24, -6, -20, -14, -11, -42, 0, -46, 11, -42, 20, -14, 24, -6, 13, 1, -13, 1], vgrad(c, -46, 0, '#fff6e6', '#e0913c'), INK, 2); smooth(c, [-22, -6, 0, -2, 22, -6, 13, 1, -13, 1], '#5a4a4c', INK, 1.4);
        ell(c, 0, -26, 7.6, 7.6, '#33506a', INK, 1.7); ell(c, -2.4, -28.6, 2.6, 2.6, '#d2f0f8'); line(c, [-15, -14, 0, -11, 15, -14], RED, 3); box(c, -4, -50, 8, 6, 2, RED, INK, 1.3); line(c, [-9, -36, -13, -20], 'rgba(255,255,255,0.7)', 2.4);
    }
    function beacon(c, t) { const on = Math.sin(t * 2.4) > 0; ell(c, 0, -52, 2.8, 2.8, on ? '#8ff0a8' : '#4f7a5c', INK, 1); if (on) halo(c, 0, -52, 18, '143,240,168', 0.7); }
    // field marks the landing place on the ground.
    function module(c, sd) {
        shadow(c, 32, 9, 0, 0); const trim = sd ? '#c9604f' : '#e0913c'; for (const d of [-1, 1]) limb(c, d * 20, -8, d * 24, 1, 4, STEEL);
        half(c, 0, -10, 29, vgrad(c, -39, -10, '#ffffff', '#cdd4de'), 2); box(c, -30, -13, 60, 9, 4, trim, INK, 1.7); for (const a of [0.7, 1.57, 2.44]) line(c, [0, -39, -Math.cos(a) * 21, -29, -Math.cos(a) * 28, -13], 'rgba(70,82,106,0.28)', 1.4);
        box(c, -8, -27, 16, 24, 7, '#dfe5ec', INK, 1.6); box(c, -5, -23, 10, 9, 4, '#ffe3a0', INK, 1.2); for (const d of [-1, 1]) { ell(c, d * 17, -21, 4.6, 5, '#ffe3a0', INK, 1.4); ell(c, d * 17 - 1.4, -22.6, 1.5, 1.5, '#fff'); }
        line(c, [9, -38, 9, -52], INK, 3); ell(c, 9, -53, 2.2, 2.2, '#8ff0a8', INK, 0.9); poly(c, [-20, -41, -5, -46, -2, -39, -17, -34], '#4f76b8', INK, 1.3); line(c, [-18.6, -38, -3.6, -42.6], '#a8c4ee', 1); line(c, [-12, -44, -9.4, -36], '#a8c4ee', 1);
    }
    // airBubble is the air it holds, up to r away.
    function airBubble(c, t, r) { c.globalAlpha = 0.5 + Math.sin(t * 1.3) * 0.1; ring(c, 0, -8, r, r * 0.92, 'rgba(180,230,255,0.75)', 1.8); halo(c, 0, -8, r, '180,225,255', 0.16); c.globalAlpha = 1; c.beginPath(); c.arc(0, -8, r - 7, Math.PI * 1.1, Math.PI * 1.32); c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 3; c.stroke(); }
    function pod(c, sd, on) {
        shadow(c, 25, 7, 0, 0); box(c, -25, -13, 50, 14, 5, '#dfe4ea', INK, 1.8); box(c, -22, -7, 44, 4, 2, sd ? '#c9604f' : '#3f8f94', INK, 1);
        box(c, -21, -20, 42, 8, 3, '#f4e6ec', INK, 1.3); box(c, 9, -23, 11, 7, 3, '#ffffff', INK, 1.2); c.beginPath(); c.ellipse(0, -14, 24, 20, 0, Math.PI, 0); c.closePath(); c.fillStyle = on ? 'rgba(160,236,255,0.5)' : 'rgba(170,186,200,0.45)'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
        line(c, [-17, -24, -9, -30, 0, -32], 'rgba(255,255,255,0.9)', 2.6); limb(c, 24, -8, 28, -38, 4, STEEL); box(c, 20, -50, 16, 13, 3, DARK, INK, 1.5); line(c, on ? [22, -43, 26, -43, 28, -47, 30, -40, 32, -43, 34, -43] : [22, -43, 34, -43], on ? '#8ff0b8' : '#6f7a8a', 1.4);
    }
    function podGlow(c, t) { halo(c, 0, -20, 34, '160,236,255', 0.4 + Math.sin(t * 2) * 0.12); const x = Math.sin(t * 1.1) * 17; shine(c, [x, -14 - Math.sqrt(Math.max(0, 1 - x * x / 576)) * 18, x, -14], '#e8fbff', 1.6); }

    // The lunar car: no roof, four wheels of wire. people draw themselves.
    function rover(c, t, moving, people) {
        const b = moving ? Math.abs(Math.sin(t * 1.4)) * 2.4 : 0; ell(c, 0, 0, 36, 8, 'rgba(24,22,36,0.3)');
        const wheel = (x, far) => { c.save(); c.translate(x, far ? -11 : -8.4); if (far) c.scale(0.9, 0.9); ell(c, 0, 0, 9.4, 9.4, '#6d7688', INK, 1.8); ell(c, 0, 0, 6, 6, far ? '#8a93a4' : '#c3cad4', INK, 1); for (let i = 0; i < 4; i++) { const a = t * 1.1 + i * TAU / 4; line(c, [Math.cos(a) * 2, Math.sin(a) * 2, Math.cos(a) * 8, Math.sin(a) * 8], INK, 1.2); } ell(c, 0, 0, 2, 2, GOLD, INK, 0.8); c.restore(); };
        wheel(-19, true); wheel(27, true); c.save(); c.translate(0, -b);
        line(c, [-28, -30, -28, -58], INK, 3.2); line(c, [-28, -30, -28, -58], STEEL, 1.4); smooth(c, [-37, -60, -28, -56, -19, -62, -26, -66], '#ffffff', INK, 1.4); ell(c, -28, -65, 1.8, 1.8, RED, INK, 0.8);
        box(c, -31, -21, 62, 7, 2.4, '#e6eaf0', INK, 1.7); box(c, -32, -34, 14, 14, 2, GOLD, INK, 1.5); line(c, [-30, -29, -20, -29], '#9a7428', 1.2);
        people.slice(0, 2).forEach((sit, i, all) => { c.save(); c.translate([5, -10][all.length > 1 ? i : 0] , -12); c.scale(0.86, 0.86); sit(c); c.restore(); });
        limb(c, 17, -20, 13, -33, 2.4, STEEL); ell(c, 12.6, -34, 3, 3, DARK, INK, 1.1); box(c, 20, -28, 13, 8, 2, '#ffffff', INK, 1.4); ell(c, 33, -24, 2.6, 2.6, '#fff6cc', INK, 1); line(c, [-31, -16.6, 31, -16.6], '#e0913c', 2); c.restore();
        wheel(-22); wheel(24); if (moving) for (let i = 0; i < 4; i++) { const k = (t * 0.4 + i / 4) % 1; c.globalAlpha = 1 - k; ell(c, -30 - k * 22, -3 - k * 9, 2 + k * 4, 1.6 + k * 3, '#cdcbd8'); } c.globalAlpha = 1;
    }
    Art.RIDES[19] = rover;

    // --- The suit, and what is in fashion ---
    const olderBehind = WORN.behind, olderBody = WORN.body;
    WORN.behind = (c, look, side, back, t) => {
        if (look.suit) { box(c, side ? -13 : -8.4, -25, side ? 9 : 16.8, 17, 3, '#cfd6df', INK, 1.4); if (back) { box(c, -5.6, -22, 11.2, 7, 2, look.accent, INK, 1); for (const d of [-1, 1]) line(c, [d * 4, -13, d * 4, -9], DARK, 1.6); } }
        if (look.suit && back) return;
        olderBehind(c, look, side, back, t);
    };
    WORN.body = (c, look, side, back) => {
        olderBody(c, look, side, back);
        if (look.suit) {
            c.fillStyle = '#f4f6f8'; c.fillRect(-14, -27, 28, 28); c.fillStyle = 'rgba(70,84,110,0.16)'; c.fillRect(side ? 1.6 : 3.4, -26, 12, 26);
            if (!back) { box(c, side ? 0 : -5, -20, side ? 7 : 10, 6.4, 1.6, '#cfd6df', INK, 0.9); ell(c, side ? 2.4 : -2.4, -17, 1.2, 1.2, '#ff7a5a'); ell(c, side ? 5 : 0.8, -17, 1.2, 1.2, '#8ff0a8'); if (!side) line(c, [3, -18, 3, -15.6], DARK, 1); }
            c.fillStyle = look.accent; c.fillRect(-12, -12.4, 24, 2.6); line(c, [-12, -9, 12, -9], 'rgba(70,84,110,0.4)', 1); return;
        }
        if (look.seams && !back) { const p = side ? [1, -24, 4, -18, 4, -4] : [-5.6, -25, -3.4, -18, -3.4, -4]; line(c, p, look.seams, 1.4); if (!side) line(c, [5.6, -25, 3.4, -18, 3.4, -4], look.seams, 1.4); }
    };
    // A glass bubble over the head.
    WORN.hats.astro = (c, look, side, back) => {
        smooth(c, [-9.6, 9, 0, 6.4, 9.6, 9, 9, 13, 0, 14.6, -9, 13], '#cfd6df', INK, 1.5); line(c, [-7.6, 11, 0, 12.6, 7.6, 11], look.accent, 1.8);
        c.beginPath(); c.arc(0, -1.6, 14.6, 0, TAU); c.fillStyle = back ? '#eef1f4' : 'rgba(196,230,244,0.24)'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.7; c.stroke();
        if (back) { line(c, [-8, -8, 0, -11, 8, -8], 'rgba(120,134,156,0.5)', 1.4); box(c, -4, -2, 8, 5, 1.6, look.accent, INK, 1); } else { if (side) { c.beginPath(); c.arc(0, -1.6, 14, Math.PI * 0.62, Math.PI * 1.45); c.lineTo(-3, -15); c.quadraticCurveTo(-7, -2, -4, 12); c.closePath(); c.fillStyle = '#eef1f4'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke(); }
            c.beginPath(); c.arc(0, -1.6, 11.6, side ? Math.PI * 1.5 : Math.PI * 1.12, side ? Math.PI * 1.86 : Math.PI * 1.44); c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 2.6; c.stroke(); }
        ell(c, side ? -10 : 12.4, side ? 4 : 5, 2.2, 2.6, look.accent, INK, 1);
    };
    // suited is what someone wears outside.
    const suited = (base, helmet) => ({
        suit: true, western: true, modern: true, outfit: 'shirt', shirt: '#eef1f4', pants: '#e2e7ed', boots: '#7d8798', accent: base.shirt, hat: helmet ? 'astro' : 'none', dress: undefined, coat: undefined, apron: undefined, scarf: undefined, armor: undefined, cape: undefined,
        ...(helmet ? { style: ['long', 'ponytail', 'braids', 'bob', 'curly'].includes(base.style) ? 'bob' : base.style === 'spiky' ? 'short' : base.style } : {}),
    });
    const olderDressed = Art.dressed, closet = new Map();
    function dressed(code, wear, sd) {
        if (wear !== 6) return olderDressed(code, wear, sd);
        if (!closet.has(code)) { const base = Art.decodeLook(code); closet.set(code, { ...base, wear, ...suited(base, true) }); }
        return closet.get(code);
    }
    const olderLook = Art.folkLook, folks = new Map();
    const SEAMS = ['#8fe6ff', '#ffd98a', '#8ff0b8', '#ffb0c0'], JUMP = [['#f2efe6', '#dfe8ea', '#e8e0f0', '#f0e2d2'], ['#efe6d6', '#e2e6ea', '#f0dcd8', '#dfe6d4']];
    function folkLook(sd, role, era) {
        if (role === 24) { const k = 't' + sd; if (!folks.has(k)) folks.set(k, { ...olderLook(sd, 2, 8), skin: sd ? '#f0c49c' : '#f9dfc6', hair: sd ? '#241a1e' : '#e8cf8a', style: sd ? 'long' : 'ponytail', girl: true, beard: undefined, glasses: false, ...suited({ shirt: sd ? '#c9604f' : '#4f7fb8' }, false) }); return folks.get(k); }
        if (era < 10 || role > 9 && role < 14 || role > 19) return olderLook(sd, role, Math.min(era, 9));
        const k = sd * 100 + role;
        if (!folks.has(k)) { const o = olderLook(sd, role, 9), dark = [1, 7, 9, 19].includes(role); folks.set(k, { ...o, shirt: dark ? o.shirt : JUMP[sd][role % 4], pants: dark ? o.pants : shade(hexOf(o.shirt), 0.9), seams: SEAMS[(role + sd) % 4], boots: '#eef1f4', modern: true }); }
        return folks.get(k);
    }
    const hexOf = (s) => (/^#[0-9a-f]{6}$/i.test(s) ? s : '#8fa8b8');

    WORN.tools.plasma = (c) => {
        smooth(c, [-13, -1, -13, 6, -6, 5.6, -3, 2, -3, -3], DARK, INK, 1.3); box(c, -5, -5, 20, 9, 3.4, WHITE, INK, 1.5); for (const y of [-6.6, 5.4]) { line(c, [13, y, 31, y * 0.5], INK, 4); line(c, [13, y, 31, y * 0.5], GOLD, 1.9); }
        ell(c, 19, -0.6, 5.4, 4.4, '#a8e4ff', INK, 1.3); ell(c, 17.6, -2, 1.8, 1.4, '#ffffff'); shine(c, [24, -0.6, 31, -0.6], '#c9a8ff', 2); line(c, [2, 3, 1, 9], INK, 3.6);
    };
    // plasma is what it throws; ray, what a watcher does.
    function plasma(c, t) { halo(c, 0, 0, 24, '180,150,255', 0.7); line(c, [-44, 0, -10, 0], 'rgba(180,150,255,0.55)', 7); line(c, [-36, Math.sin(t * 40) * 2, -18, -Math.sin(t * 40) * 2, 0, 0], '#ffffff', 2.4); ell(c, 2, 0, 7, 4.6, '#d8c8ff'); ell(c, 3, 0, 4, 2.8, '#ffffff'); }
    function ray(c, t) { halo(c, 0, 0, 15, '255,150,90', 0.8); ell(c, 0, 0, 6, 4.4, '#ffb48a', INK, 1); ell(c, 1, 0, 3.2, 2.4, '#fff2dc'); ring(c, -7, 0, 2, 5, 'rgba(255,170,110,0.8)', 1.4); }

    // =====================================================================
    // Homes
    // =====================================================================
    const ground = (c, X) => { c.fillStyle = 'rgba(24,22,36,0.22)'; c.fillRect(-X + 4, -4, X * 2, 10); };
    const LEAF = ['#7fb068', '#8cbf5a', '#5f9a6a'];
    const plant = (c, x, y, k, i) => { line(c, [x, y, x, y - 8 * k], '#4f7a44', 1.8 * k); for (const [a, b] of [[-4, -8], [4, -9], [0, -13]]) ell(c, x + a * k, y + b * k, 4.6 * k, 3.6 * k, LEAF[i % 3], INK, 1); if (i % 2) ell(c, x + 2 * k, y - 10 * k, 2 * k, 2 * k, ['#e0574c', '#f0b84a', '#f0a0c0'][i % 3], INK, 0.7); };
    // dome is glass over whatever inside draws.
    function dome(c, x, y, r, lit, trim, inside) {
        half(c, x, y, r, lit ? vgrad(c, y - r, y, '#fff3cc', '#ffd587') : vgrad(c, y - r, y, '#d8f0f6', '#9cc8d8'), 2.1);
        if (inside) { c.save(); c.beginPath(); c.arc(x, y, r - 1.4, Math.PI, 0); c.closePath(); c.clip(); inside(); c.restore(); }
        for (const a of [0.62, 1.1, 1.57, 2.04, 2.52]) line(c, [x, y - r, x - Math.cos(a) * r * 0.76, y - r * 0.62, x - Math.cos(a) * r, y], 'rgba(70,82,106,0.4)', 1.4); ring(c, x, y - r * 0.02, 0.1, 0.1, trim, 0.1);
        c.beginPath(); c.arc(x, y, r * 0.86, Math.PI * 1.12, Math.PI * 1.36); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = Math.max(2.4, r * 0.05); c.stroke(); box(c, x - r - 3, y - 5, r * 2 + 6, 9, 4, trim, INK, 1.7);
    }
    const doorway = (c, w, h, lit, trim) => { box(c, -w / 2 - 6, -h - 7, w + 12, h + 7, 12, trim, INK, 1.9); box(c, -w / 2, -h, w, h, 8, lit ? '#ffe3a0' : '#a9d6de', INK, 1.4); line(c, [0, -h + 2, 0, -2], trim, 2.2); shine(c, [-w / 2 + 3, -h - 3, w / 2 - 3, -h - 3], GLOW, 2); };
    function habitat(c, v, sd, lit) { // of the clan
        const trim = (sd ? ['#c9604f', '#46588a', '#4c7a6a'] : ['#5f7f94', '#c98a4a', '#6f8f6a'])[v % 3], wall = sd ? '#f0e6d4' : WHITE; ground(c, 72);
        dome(c, 26, -56, 38, lit, trim, () => { for (let i = 0; i < 4; i++) plant(c, 2 + i * 15, -57, 1.1, v + i); });
        box(c, -72, -56, 144, 56, 16, vgrad(c, -56, 0, wall, shade(wall, 0.84)), INK, 2); box(c, -70, -58, 140, 8, 4, trim, INK, 1.6); half(c, -40, -56, 24, vgrad(c, -80, -56, '#ffffff', '#cdd4de'), 1.9); limb(c, -40, -80, -40, -98, 3, STEEL); smooth(c, [-52, -100, -40, -94, -28, -104, -36, -108], '#ffffff', INK, 1.5);
        if (sd) smooth(c, [-70, -78, -56, -86, -40, -94, -24, -86, -10, -78, -40, -82], '#4f5a72', INK, 1.6);
        for (const x of [-52, 50]) { ell(c, x, -28, 11, 12, lit ? '#ffe3a0' : '#a9d6de', INK, 1.7); ell(c, x - 3.4, -32, 3, 3, '#fff'); } c.save(); c.translate(0, 0); doorway(c, 26, 40, lit, trim); c.restore();
    }
    function base(c, w, h, v, sd, lit) {
        const X = w * 16 - 4, trim = sd ? '#c9604f' : ['#4f7fb8', '#e0913c', '#5f9a7a'][v % 3], wall = sd ? '#f2e8d8' : WHITE, tall = (x, y0, y1, W) => box(c, x - W / 2, y1, W, y0 - y1, 10, vgrad(c, y1, y0, wall, shade(wall, 0.84)), INK, 2); ground(c, X);
        // The garden under glass, on the left; the ship's own tower, on the right.
        dome(c, -104, -110, 66, lit, trim, () => { for (let i = 0; i < 7; i++) plant(c, -156 + i * 17, -110, 1.7, v + i); line(c, [-104, -112, -104, -146], '#7a5440', 5); for (const [a, b, r] of [[-12, -150, 13], [11, -152, 14], [0, -163, 13]]) ell(c, -104 + a, b, r, r * 0.86, LEAF[(a + 12) % 3], INK, 1.2); });
        tall(116, -80, -196, 74); dome(c, 116, -196, 37, lit, trim); c.save(); c.translate(116, -228); c.scale(0.5, 0.5); shipBody(c, true); c.restore();
        for (let i = 0; i < 3; i++) for (const x of [100, 132]) { ell(c, x, -172 + i * 30, 8, 9, lit ? '#ffe3a0' : '#a9d6de', INK, 1.6); ell(c, x - 2.4, -175 + i * 30, 2.2, 2.2, '#fff'); }
        // The middle: where everyone meets, under the stars.
        tall(6, -80, -206, 128); dome(c, 6, -206, 62, lit, trim, () => { ell(c, 6, -234, 15, 15, '#33506a', INK, 1.4); for (let i = 0; i < 5; i++) twinkle(c, -2 + hash(i, 1, 94) * 18, -243 + hash(i, 2, 94) * 18, 2, '#fff6d8'); ring(c, 6, -234, 23, 7, GOLD, 2); });
        for (const [x, y] of [[-34, -178], [6, -178], [46, -178], [-34, -138], [46, -138]]) { box(c, x - 14, y - 13, 28, 26, 9, lit ? '#ffe3a0' : '#a9d6de', INK, 1.7); line(c, [x - 8, y + 6, x + 1, y - 8], 'rgba(255,255,255,0.8)', 3); } shine(c, [-48, -200, 60, -200], GLOW, 2);
        // Below.
        box(c, -X, -112, X * 2, 112, 26, vgrad(c, -112, 0, wall, shade(wall, 0.84)), INK, 2.1); box(c, -X + 8, -114, X * 2 - 16, 10, 5, trim, INK, 1.8); shine(c, [-X + 26, -98, X - 26, -98], lit ? '#fff3c4' : GLOW, 2.2);
        for (const d of [-1, 1]) { box(c, d < 0 ? -X + 24 : 52, -82, X - 76, 48, 18, lit ? vgrad(c, -82, -34, '#fff0c0', '#ffd587') : vgrad(c, -82, -34, '#bfe6ea', '#7fb0c4'), INK, 1.8); const x = d * (X + 28) / 2; for (const o of [-18, 14]) poly(c, [x + o, -38, x + o + 16, -78, x + o + 24, -78, x + o + 8, -38], 'rgba(255,255,255,0.35)'); }
        doorway(c, 44, 66, lit, trim); ell(c, 0, -88, 9, 9, DARK, INK, 1.6); ell(c, 0, -88, 5, 5, GLOW); for (let i = 0; i < 2; i++) box(c, -30 - i * 6, -4 + i * 3.6, 60 + i * 12, 4.8, 2, '#dcdad4', INK, 1.1);
        for (const x of [-X + 16, X - 16]) { limb(c, x, -4, x, -20, 3, STEEL); ell(c, x, -23, 4.6, 4.6, lit ? '#fff3c4' : PALE, INK, 1.2); if (lit) halo(c, x, -23, 22, '255,240,190', 0.6); } for (let i = 0; i < 4; i++) plant(c, [-138, -122, 122, 138][i], -4, 0.9, i);
        if (sd) { smooth(c, [-72, -206, -40, -262, 6, -286, 52, -262, 84, -206, 60, -224, 6, -240, -48, -224], 'rgba(79,90,114,0.0)'); box(c, -34, -60, 68, 12, 2, '#b0483e', INK, 1.3); for (let i = 1; i < 5; i++) line(c, [-34 + i * 13.6, -59, -34 + i * 13.6, -49], '#fbf6e6', 1.3); for (const d of [-1, 1]) { line(c, [d * 40, -104, d * 40, -92], INK, 1.6); ell(c, d * 40, -84, 7, 9, lit ? '#ffb48a' : '#e0705c', INK, 1.5); } }
    }
    const olderHome = Art.home, olderClan = Art.clanHome, olderInside = Art.inside;
    const home = (c, level, w, h, v, sd, lit) => (level > 11 ? base(c, w, h, v, sd, lit) : olderHome(c, level, w, h, v, sd, lit));
    const clanHome = (c, era, v, sd, lit) => (era < 10 ? olderClan(c, era, v, sd, lit) : habitat(c, v, sd, lit));
    function inside(c, level, w, h, v, sd, front) {
        olderInside(c, Math.min(level, 11), w, h, v, sd, front); if (level < 12 || front) return;
        const X = w * 16, H = h * T; // a window to the stars, and a garden that never sees winter
        for (const d of [-1, 1]) { const x = d * X * 0.46; ell(c, x, -H - 14, 24, 19, '#14163a', INK, 2.2); ring(c, x, -H - 14, 24, 19, '#dfe4ea', 2.6); for (let i = 0; i < 7; i++) ell(c, x - 16 + hash(i, d, 95) * 32, -H - 26 + hash(i, d + 3, 95) * 24, 0.9, 0.9, '#fff'); if (d > 0) earth(c, x + 3, -H - 12, 9, 0); else ell(c, x - 3, -H - 15, 7, 7, '#d9d7e2'); }
        for (const d of [-1, 1]) for (let i = 0; i < 3; i++) plant(c, d * (X - 18), -H + 92 + i * 44, 1, i);
    }

    // =====================================================================
    // The hidden worlds
    // =====================================================================
    // mass is rock in one piece, with its own colours: [top, mark, face, light].
    const mass = (p, front) => (c, v) => {
        const open = v < 8; box(c, -16.5, -52, 33, open ? 34 : 53, 0, p[0]); for (let i = 0; i < 4; i++) { const x = hash(v, i, 96) * 26 - 13, y = -48 + hash(v, i, 97) * 24; line(c, [x - 5, y, x, y - 2.4, x + 5, y + 1], p[1], 1.6); }
        if (open) { box(c, -16.5, -20, 33, 21, 0, p[2]); front(c, v); line(c, [-16.5, -20, 16.5, -20], p[3], 1.8); line(c, [-16.5, 0.4, 16.5, 0.4], INK, 1.6); }
    };
    const abyssWall = mass(['#122a3a', '#1d3f52', '#1f4a5e', '#4fa0ac'], (c, v) => { for (let i = 0; i < 4; i++) { const x = -13 + i * 8.6, h = 6 + hash(v, i, 98) * 10; smooth(c, [x - 3.4, 0, x - 3, -h, x, -h - 3, x + 3, -h, x + 3.4, 0], ['#c4627f', '#e09a5a', '#4fa79a', '#8a6fc0'][(i + v) % 4], 'rgba(20,20,40,0.6)', 1); ell(c, x, -h, 1.2, 1.2, '#ffe6d0'); } });
    const heartWall = mass(['#26131a', '#3a1d25', '#4a2229', '#ff9a4a'], (c, v) => { for (let i = 0; i < 2; i++) { const x = -12 + i * 14 + hash(v, i, 99) * 5, p = [x, -19, x + 4, -13, x + 1, -8, x + 6, 0]; line(c, p, 'rgba(255,110,40,0.5)', 5); line(c, p, '#ffc46a', 1.6); } });
    function coral(c, v) {
        shadow(c, 15, 5, 0, -1); const col = ['#e07a94', '#f0a860', '#a48ae0', '#5fc0b0'][v % 4], w = (p, k) => { line(c, p, INK, k + 2.4); line(c, p, col, k); };
        w([0, 0, -1, -14, 1, -30], 6); w([0, -10, -9, -14, -13, -27], 4.6); w([0, -14, 9, -19, 12, -33], 4.6); w([-11, -21, -17, -26, -18, -33], 3.4); w([10, -24, 17, -27, 19, -35], 3.4);
        for (const [x, y] of [[1, -31], [-13, -28], [12, -34], [-18, -34], [19, -36]]) ell(c, x, y, 2.6, 2.6, '#fff0e0', INK, 0.9);
    }
    function starTree(c, v) {
        shadow(c, 22, 7, 0, -1); const w = (p, k) => { line(c, p, INK, k + 2.6); line(c, p, '#cfc6f0', k); }; w([0, 1, -3, -22, 1, -44], 8); w([-1, -26, -12, -34, -20, -50], 4.6); w([0, -32, 12, -38, 19, -54], 4.6);
        const col = ['#8f9cf0', '#c08af0', '#7fd0e8', '#f0a8d8'][v % 4]; for (const [x, y, r] of [[-21, -54, 13], [20, -57, 14], [0, -66, 17], [-9, -50, 10], [10, -47, 10]]) ell(c, x, y, r, r * 0.84, col, INK, 1.6); for (const [x, y, r] of [[-23, -57, 7], [17, -61, 8], [-4, -72, 9]]) ell(c, x, y, r, r * 0.7, 'rgba(255,255,255,0.3)');
        for (let i = 0; i < 9; i++) twinkle(c, -26 + hash(i, v, 88) * 52, -76 + hash(i, v, 89) * 32, 2 + hash(i, v, 90) * 2, '#fff8d8');
    }
    function starFlower(c, v) { for (let i = 0; i < 3; i++) { const x = -9 + i * 9 + hash(v, i, 87) * 4, y = -2 - hash(v, i, 86) * 12; line(c, [x, y, x + 1, y - 5, x, y - 10], '#8c86d0', 1.4); for (let k = 0; k < 5; k++) ell(c, x + Math.cos(k * TAU / 5) * 2.6, y - 11 + Math.sin(k * TAU / 5) * 2.4, 2, 1.8, ['#ffe9a8', '#c8f0ff', '#ffc8e8'][(i + v) % 3], 'rgba(43,39,48,0.5)', 0.6); ell(c, x, y - 11, 1.4, 1.4, '#ffffff'); } }
    const TINT = { 2: '120,230,240', 3: '255,150,80', 4: '200,190,255', 0: '255,236,180' };
    function portal(c) {
        shadow(c, 22, 7, 0, -1); box(c, -18, -7, 36, 9, 3, STONE[1], INK, 1.6); c.beginPath(); c.arc(0, -34, 25, 0, TAU); c.arc(0, -34, 14.6, 0, TAU, true); c.fillStyle = vgrad(c, -60, -8, STONE[2], STONE[1]); c.fill('evenodd'); ring(c, 0, -34, 25, 25, INK, 1.9); ring(c, 0, -34, 14.6, 14.6, INK, 1.7);
        for (let i = 0; i < 5; i++) { const a = -TAU / 4 + i * TAU / 5; sign(c, i, Math.cos(a) * 19.8, -34 + Math.sin(a) * 19.8, 3, STONE[3], 1.1); }
    }
    function portalOpen(c, t, realm) {
        const rgb = TINT[realm] || TINT[0]; halo(c, 0, -34, 46, rgb, 0.5); c.save(); c.beginPath(); c.arc(0, -34, 14, 0, TAU); c.clip(); c.fillStyle = 'rgba(' + rgb + ',0.75)'; c.fillRect(-16, -50, 32, 32);
        for (let i = 0; i < 4; i++) { const k = (t * 0.4 + i / 4) % 1; c.globalAlpha = 1 - k; ring(c, 0, -34, k * 15, k * 15, '#ffffff', 2); } c.globalAlpha = 1; halo(c, 0, -34, 12, '255,255,255', 0.9); c.restore();
        for (let i = 0; i < 5; i++) { const a = t * 0.5 + i * TAU / 5; twinkle(c, Math.cos(a) * 30, -34 + Math.sin(a) * 30, 2.6, 'rgba(255,255,255,0.9)'); }
    }
    function secretBase(c) { shadow(c, 13, 4.4, 0, -1); smooth(c, [-13, -2, -8, -9, 8, -9, 13, -2, 8, 3, -8, 3], STONE[0], INK, 1.5); ell(c, 0, -6, 6, 2, STONE[3]); }
    function secretLight(c, t, known) { const a = known ? 0.4 : 1, y = -28 + Math.sin(t * 1.4) * 2.4; halo(c, 0, y, 40, '255,240,180', 0.65 * a); c.globalAlpha = a; for (let i = 0; i < 3; i++) { c.save(); c.translate(0, y); c.rotate(t * 0.5 + i * TAU / 6); ring(c, 0, 0, 14, 5, '#ffe9a8', 1.4); c.restore(); } twinkle(c, 0, y, 9, '#ffffff'); c.globalAlpha = 1; }
    // The three who live there.
    function spirit(c, realm, t) {
        if (realm === 2) { // an old whale made of water and stars
            const u = Math.sin(t * 0.9) * 3; halo(c, 0, -34, 78, '120,220,240', 0.4); c.save(); c.translate(0, u); smooth(c, [36, -40, 50, -52, 58, -50, 52, -40, 60, -34, 50, -30, 36, -34], '#3f86a4', INK, 1.7);
            smooth(c, [-46, -28, -42, -48, -16, -58, 14, -52, 40, -38, 30, -28, 2, -16, -30, -15], vgrad(c, -58, -15, '#62b4cc', '#2a6484'), INK, 2); smooth(c, [-45, -28, -30, -22, 0, -22, 14, -24, 0, -16, -30, -15], '#d4f0f0'); for (let i = 0; i < 4; i++) line(c, [-38 + i * 8, -23 + i * 0.4, -34 + i * 8, -18], 'rgba(60,120,140,0.6)', 1.1);
            smooth(c, [-14, -22, -4, -10, 6, -8, 2, -20], '#3f86a4', INK, 1.5); ell(c, -28, -32, 2.4, 2.8, INK); ell(c, -28.8, -33, 0.9, 0.9, '#fff'); for (let i = 0; i < 8; i++) { const a = Math.sin(t * 1.4 + i); twinkle(c, -26 + i * 8, -44 + (i % 3) * 5, 1.4 + a * 0.8, '#eafcff'); }
            for (let i = 0; i < 4; i++) { const k = (t * 0.4 + i / 4) % 1; c.globalAlpha = 1 - k; ring(c, -20 + Math.sin(i * 3 + t) * 5, -58 - k * 30, 2 + k * 2, 2 + k * 2, '#d8fbff', 1.2); } c.globalAlpha = 1; c.restore();
        } else if (realm === 3) { // a heart of fire that beats three times and rests
            const p = t % 2.4, b = p < 1.2 ? Math.max(0, Math.sin(p * TAU / 0.4)) * 0.1 : 0; halo(c, 0, -32, 80, '255,130,60', 0.5 + b * 3); for (const [x, y, x1, y1] of [[-18, -22, -40, 0], [18, -22, 40, 0], [-10, -12, -20, 4], [10, -12, 20, 4]]) { line(c, [x, y, (x + x1) / 2, y, x1, y1], '#ff8a3c', 6); line(c, [x, y, (x + x1) / 2, y, x1, y1], '#ffe08a', 2); }
            c.save(); c.translate(0, -30); c.scale(1 + b, 1 + b); smooth(c, [0, 24, -25, 0, -24, -20, -10, -26, 0, -15, 10, -26, 24, -20, 25, 0], vgrad(c, -26, 24, '#ffb45a', '#d8432c'), INK, 2.1); smooth(c, [-18, -6, -17, -18, -8, -20, -7, -14, -13, -6], 'rgba(255,246,214,0.75)'); for (const q of [[2, -10, 6, -2, 1, 4, 5, 12], [-10, 0, -5, 5, -8, 11]]) line(c, q, '#fff0b0', 1.8);
            for (const x of [-6, 6]) line(c, [x - 2.4, -2, x, -0.4, x + 2.4, -2], INK, 1.6); line(c, [-2.4, 4, 0, 5.4, 2.4, 4], INK, 1.5); c.restore();
        } else { // the gardener: somebody made of night, with a watering can
            halo(c, 0, -34, 70, '210,200,255', 0.5); c.save(); c.translate(0, Math.sin(t * 1.2) * 1.6); smooth(c, [-9, -44, -20, -6, -12, 2, 0, -1, 12, 2, 20, -6, 9, -44, 0, -48], vgrad(c, -48, 2, '#6f66c0', '#2b2660'), INK, 1.9); for (let i = 0; i < 9; i++) twinkle(c, -12 + hash(i, 5, 85) * 24, -38 + hash(i, 6, 85) * 34, 1.6 + Math.sin(t * 2 + i) * 0.7, '#fff6d0');
            smooth(c, [-14, -48, -17, -62, 0, -74, 17, -62, 14, -48, 10, -40, -10, -40], '#cfc6f0', INK, 1.6); ell(c, 0, -54, 10, 10, '#e8e0ff', INK, 1.4); for (const x of [-4, 4]) line(c, [x - 1.8, -53, x, -51.8, x + 1.8, -53], INK, 1.3); line(c, [-1.8, -48.4, 0, -47.4, 1.8, -48.4], INK, 1.1); for (let i = 0; i < 5; i++) twinkle(c, -10 + i * 5, -66 - Math.sin(i / 4 * Math.PI) * 6, 3, ['#ffe9a8', '#c8f0ff', '#ffc8e8'][i % 3]);
            line(c, [10, -36, 20, -30, 24, -26], INK, 6); line(c, [10, -36, 20, -30, 24, -26], '#6f66c0', 3.6); smooth(c, [22, -30, 34, -30, 33, -18, 23, -18], GOLD, INK, 1.4); line(c, [33, -24, 41, -31], INK, 3.6); line(c, [33, -24, 41, -31], GOLD, 1.8); for (let i = 0; i < 4; i++) { const k = (t * 0.8 + i / 4) % 1; c.globalAlpha = 1 - k; twinkle(c, 42 + k * 7, -31 + k * 30, 2, '#c8f0ff'); } c.globalAlpha = 1; c.restore();
        }
    }
    // realmAir is what floats in front of everything in another world. v: the
    // view, in world units.
    const mod = (a, n) => ((a % n) + n) % n;
    function realmAir(c, realm, v, now) {
        const W = v.w + 60, H = v.h + 60, many = (n, f) => { for (let i = 0; i < n; i++) f(i, (sx, sy) => [mod(hash(i, 0, 84) * W + sx - v.x, W) - 30, mod(hash(i, 1, 84) * H + sy - v.y, H) - 30]); };
        if (realm === 2) {
            c.fillStyle = 'rgba(14,52,84,0.3)'; c.fillRect(0, 0, v.w, v.h); for (let i = 0; i < 6; i++) { const x = mod(i * 230 + Math.sin(now / 4000 + i) * 40 - v.x * 0.4, v.w + 300) - 150, g = c.createLinearGradient(0, 0, 0, v.h); g.addColorStop(0, 'rgba(170,240,250,0.17)'); g.addColorStop(1, 'rgba(170,240,250,0)'); poly(c, [x, 0, x + 50, 0, x - 30, v.h, x - 130, v.h], g); }
            many(26, (i, at) => { const [x, y] = at(Math.sin(now / 1500 + i) * 14, -now * (0.012 + hash(i, 2, 84) * 0.02)); ring(c, x, y, 1.6 + hash(i, 3, 84) * 3, 1.6 + hash(i, 3, 84) * 3, 'rgba(214,250,255,0.6)', 1); });
        } else if (realm === 3) {
            const p = (now / 1000) % 2.4, b = p < 1.2 ? Math.max(0, Math.sin(p * TAU / 0.4)) : 0, g = c.createRadialGradient(v.w / 2, v.h / 2, v.h * 0.3, v.w / 2, v.h / 2, v.w * 0.62); g.addColorStop(0, 'rgba(255,90,40,0)'); g.addColorStop(1, 'rgba(120,20,20,' + (0.34 + b * 0.12).toFixed(3) + ')'); c.fillStyle = g; c.fillRect(0, 0, v.w, v.h);
            many(40, (i, at) => { const [x, y] = at(Math.sin(now / 900 + i) * 16, -now * (0.02 + hash(i, 2, 84) * 0.03)), a = 0.4 + 0.6 * Math.abs(Math.sin(now / 400 + i)); ell(c, x, y, 1.5, 1.5, 'rgba(255,190,90,' + a.toFixed(2) + ')'); });
        } else if (realm === 4) many(46, (i, at) => { const [x, y] = at(now * 0.006 * (1 + hash(i, 2, 84)) + Math.sin(now / 1700 + i) * 18, Math.cos(now / 2100 + i * 1.7) * 16), a = Math.max(0, Math.sin(now / 800 + i * 2.1)); if (a > 0.05) { c.globalAlpha = a; twinkle(c, x, y, 2.2 + hash(i, 3, 84) * 2.4, ['#fff4c0', '#c8f0ff', '#ffd0ec'][i % 3]); c.globalAlpha = 1; } });
        else many(12, (i, at) => { const [x, y] = at(now * 0.004, 0), a = 0.25 + 0.25 * Math.sin(now / 1300 + i); ell(c, x, y, 1, 1, 'rgba(255,255,255,' + a.toFixed(2) + ')'); });
    }

    // =====================================================================
    // The enlightened
    // =====================================================================
    // aura goes behind whoever has the light; motes, in front. h: how tall they are.
    function aura(c, t, h) {
        const y = -h * 0.5, r = h * 0.95 + 12 + Math.sin(t * 1.6) * 2.4; c.save(); c.translate(0, y); c.scale(0.86, 1); halo(c, 0, 0, r, '255,240,190', 0.62); halo(c, 0, 0, r * 0.62, '255,255,240', 0.55); c.restore(); ell(c, 0, 0, 15 + h * 0.1, 5.4, 'rgba(255,240,190,0.35)');
    }
    function motes(c, t, h) { for (let i = 0; i < 4; i++) { const k = (t * 0.32 + i / 4) % 1; c.globalAlpha = Math.sin(k * Math.PI) * 0.9; twinkle(c, Math.sin(i * 2.3 + t * 0.7) * (h * 0.3 + 5), 2 - k * (h + 12), 2.3, i % 2 ? '#ffffff' : '#ffe9a8'); } c.globalAlpha = 1; }
    // The shapes they take: see validForm on the server.
    const KIN = { 111: [0, 12], 112: [1, 12], 113: [0, 10], 114: [1, 10] }, faces = new Map();
    const isPerson = (form) => !form || form > 110;
    // formLook is how a form that is a person looks, with the hair and the skin of
    // whoever takes it.
    function formLook(form, code) {
        const key = form + '|' + code; if (faces.has(key)) return faces.get(key); const own = Art.decodeLook(code); let look;
        if (KIN[form]) { const o = folkLook(...KIN[form], 4), fur = form === 112; look = { ...o, girl: own.girl, beard: own.girl ? undefined : o.beard, ...(form < 113 ? { hair: fur ? o.hair : own.hair, style: own.style, skin: fur ? o.skin : own.skin } : {}) }; }
        else { const era = (form - 120) >> 1, sd = (form - 120) & 1, o = folkLook(sd, own.girl ? 2 : 1, era); look = { ...o, skin: own.skin, hair: own.hair, style: own.style, girl: own.girl, beard: own.beard, glasses: own.glasses }; if (o.pants && era < 2) look.pants = own.skin; }
        faces.set(key, look); return look;
    }
    const formTop = (form) => (isPerson(form) ? 44 : form === 101 ? 24 : form === 102 ? 38 : Art.MOB_TOP[form] || 40);
    // creature draws a form that isn't a person, facing right, or as dir says.
    function creature(c, form, t, moving, sd, dir) {
        if (form > 100) { Art.ANIMALS[form - 100](c, t * (moving ? 1 : 0.6), moving, dir); return; }
        const art = (!sd && West.MOBS[form]) || Art.MOBS[form]; if (art) art(c, t, moving, dir);
    }

    // =====================================================================
    // Moments. k goes from 0 to 1.
    // =====================================================================
    const pulse = (c, k, rgb, r, n) => { for (let i = 0; i < n; i++) { const q = k * 1.4 - i * 0.18; if (q <= 0 || q >= 1) continue; c.globalAlpha = 1 - q; ring(c, 0, 6, 8 + q * r, (8 + q * r) * 0.4, 'rgb(' + rgb + ')', 3 * (1 - q) + 1); } c.globalAlpha = 1; };
    function chime(c, k, n) { if (n < 0) { c.globalAlpha = 1 - k; halo(c, 0, -20, 40 * (0.4 + k), '120,90,160', 0.6); c.globalAlpha = 1; return; } pulse(c, k, '255,226,140', 30 + n * 6, 2); c.globalAlpha = 1 - k; twinkle(c, 0, -42 - k * 22, 7, '#fff6d8'); c.globalAlpha = 1; }
    function solved(c, k, n) {
        const a = Math.min(1, (1 - k) * 2.4); c.globalAlpha = a; const g = c.createLinearGradient(0, -260, 0, 10); g.addColorStop(0, 'rgba(255,240,190,0)'); g.addColorStop(1, 'rgba(255,240,190,0.55)'); const w = 26 * Math.min(1, k * 5); poly(c, [-w, 8, w, 8, w * 1.3, -260, -w * 1.3, -260], g); c.globalAlpha = 1; pulse(c, k, '255,236,170', 150, 3);
        c.globalAlpha = a; for (let i = 0; i < 14; i++) { const an = i * TAU / 14 + k * 2, r = 20 + k * 90; twinkle(c, Math.cos(an) * r, -20 + Math.sin(an) * r * 0.5 - k * 50, 5 * (1 - k * 0.6), i % 2 ? '#ffffff' : OLD); } c.globalAlpha = 1;
    }
    function dawn(c, k) { // someone becomes light
        const a = Math.sin(Math.min(1, k * 1.05) * Math.PI); c.globalAlpha = a; halo(c, 0, -20, 520 * Math.min(1, 0.2 + k * 1.6), '255,244,206', 0.95); for (let i = 0; i < 18; i++) { const an = i * TAU / 18 + k * 1.2, r = 90 + 420 * k; poly(c, [Math.cos(an - 0.05) * 30, -20 + Math.sin(an - 0.05) * 30, Math.cos(an) * r, -20 + Math.sin(an) * r, Math.cos(an + 0.05) * 30, -20 + Math.sin(an + 0.05) * 30], 'rgba(255,250,226,0.4)'); }
        for (let i = 0; i < 30; i++) { const q = (k * 2 + i / 30) % 1, an = i * 2.4; twinkle(c, Math.cos(an) * (30 + q * 190), -20 + Math.sin(an) * (30 + q * 120) - q * 60, 6 * (1 - q), i % 3 ? '#ffffff' : OLD); } c.globalAlpha = 1;
    }
    function morph(c, k) { c.globalAlpha = Math.sin(k * Math.PI); halo(c, 0, -14, 52, '255,246,214', 1); for (let i = 0; i < 16; i++) { const a = i * TAU / 8 + k * 9, r = 8 + (i % 2) * 14 + k * 12; twinkle(c, Math.cos(a) * r, 10 - (i / 16) * 54 + Math.sin(a) * 5, 3.6, i % 3 ? '#ffffff' : OLD); } c.globalAlpha = 1; }
    function blink(c, k, n) { const q = n ? 1 - k : k, a = Math.sin(Math.min(1, k * 1.1) * Math.PI); c.globalAlpha = a; const w = 17 * (1 - q) + 1; poly(c, [-w, 12, w, 12, w * 0.4, -190, -w * 0.4, -190], 'rgba(255,248,220,0.75)'); halo(c, 0, -10, 46, '255,244,206', 0.9); for (let i = 0; i < 9; i++) twinkle(c, Math.sin(i * 2.6) * 20, 6 - ((q * 1.6 + i / 9) % 1) * 130, 4, '#ffffff'); c.globalAlpha = 1; }
    const POWER = ['150,210,255', '190,240,200', '255,170,90', '150,230,130', '255,190,220', '255,236,170', '255,246,214'];
    const power = (c, k, n) => { pulse(c, k, POWER[n] || POWER[6], 400, 4); c.globalAlpha = 1 - k; halo(c, 0, -14, 60 + k * 60, POWER[n] || POWER[6], 0.7); c.globalAlpha = 1; };
    // liftoff with a ship instead of a rocket.
    const smallLift = Art.liftoff;
    function liftoff(c, k, n) {
        if (!n) { smallLift(c, k); return; }
        const t = k * 6, y = -8 - 12 * t * t * t - 5 * t, puffs = []; for (let i = 0; i < 22; i++) { const a = i * TAU / 22 + hash(i, 1, 7), r = (24 + hash(i, 2, 7) * 120) * Math.pow(k, 0.4), s = (17 + hash(i, 3, 7) * 20) * Math.min(1, k * 7) * Math.min(1, (1 - k) * 1.8); if (s > 0.6) puffs.push([Math.cos(a) * r, Math.sin(a) * r * 0.42 + 2, s]); }
        for (const [x, py, s] of puffs) ell(c, x, py, s, s * 0.86, k < 0.1 ? '#ffb45a' : '#a8a2ae'); for (const [x, py, s] of puffs) ell(c, x - s * 0.16, py - s * 0.2, s * 0.84, s * 0.7, k < 0.1 ? '#ffe9a0' : '#e2dee8'); if (y < -1600) return;
        c.save(); c.translate(Math.sin(t * 40), y); smooth(c, [-12, 2, -15, 26, 0, 78 + Math.sin(t * 50) * 12, 15, 26, 12, 2], '#ff8a3c'); smooth(c, [-7, 2, -9, 20, 0, 50 + Math.sin(t * 43) * 8, 9, 20, 7, 2], '#fff0a0'); shipBody(c, false); c.restore();
    }

    // voyage fills the screen while someone goes to another world. w, h: the
    // screen; k: 0 to 1; from, to: the worlds.
    const GOING = { 0: 'De volta para casa', 1: 'A caminho da Lua', 2: 'Para o fundo de todas as águas', 3: 'Para onde a Terra guarda o calor', 4: 'Para onde as estrelas brotam' };
    function voyage(c, w, h, k, from, to) {
        const t = k * 6, hidden = from > 1 || to > 1, m = Math.min(w, h), fade = Math.min(1, k * 9, (1 - k) * 7); c.save(); c.globalAlpha = Math.min(1, k * 14, (1 - k) * 9); c.fillStyle = vgrad(c, 0, h, '#080a1c', hidden ? '#1d1840' : '#12183a'); c.fillRect(0, 0, w, h); c.lineCap = c.lineJoin = 'round';
        if (hidden) {
            const rgb = TINT[to > 1 ? to : from]; for (let i = 0; i < 12; i++) { const q = (t * 0.22 + i / 12) % 1, r = Math.pow(q, 2) * m * 1.1 + 4; c.globalAlpha = Math.sin(q * Math.PI) * fade; ring(c, w / 2, h / 2, r, r * 0.8, 'rgb(' + rgb + ')', 2 + q * 16); }
            for (let i = 0; i < 60; i++) { const a = hash(i, 1, 83) * TAU, q = (t * 0.3 + hash(i, 2, 83)) % 1, r = q * q * w * 0.6; c.globalAlpha = q * fade; twinkle(c, w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r * 0.7, 2 + q * m * 0.012, '#ffffff'); } c.globalAlpha = fade; halo(c, w / 2, h / 2, m * 0.3, rgb, 0.9); halo(c, w / 2, h / 2, m * 0.12, '255,255,255', 1);
        } else {
            for (let i = 0; i < 150; i++) { const s = 0.4 + hash(i, 3, 83) * 1.5, y = ((hash(i, 1, 83) + t * 0.05 * s) % 1) * h; c.fillStyle = i % 5 ? '#ffffff' : '#ffe2b0'; c.globalAlpha = (0.4 + hash(i, 4, 83) * 0.6) * fade; c.fillRect(hash(i, 2, 83) * w, y, s * m * 0.0022, s * m * 0.0022 * (3 + s * 4)); }
            c.globalAlpha = fade; const e = k * k * (3 - 2 * k), out = to === 1 ? e : 1 - e, r0 = m * (0.95 - out * 0.8), r1 = m * (0.06 + out * 0.62); earth(c, w * (0.5 - out * 0.24), h * (1.42 - out * 0.7), r0, t * 2); c.globalAlpha = fade;
            const mx = w * (0.62 + out * 0.1), my = h * (0.16 - out * 0.4); halo(c, mx, my, r1 * 1.3, '220,220,240', 0.35); ell(c, mx, my, r1, r1, '#c9c7d6', '#efeef6', 2); c.save(); c.beginPath(); c.arc(mx, my, r1, 0, TAU); c.clip(); for (let i = 0; i < 12; i++) { const a = hash(i, 5, 83) * TAU, d = Math.sqrt(hash(i, 6, 83)) * r1 * 0.9, s = r1 * (0.05 + hash(i, 7, 83) * 0.13); ell(c, mx + Math.cos(a) * d, my + Math.sin(a) * d, s, s * 0.8, '#a9a7ba'); } c.restore();
            c.save(); c.translate(w * (0.46 + Math.sin(t * 0.8) * 0.02), h * (0.62 + Math.sin(t * 1.3) * 0.012)); c.rotate(to === 1 ? 0.16 : -0.1); const s = m / 420; c.scale(s, s); smooth(c, [-11, 2, -13, 20, 0, 60 + Math.sin(t * 40) * 9, 13, 20, 11, 2], '#ff8a3c'); smooth(c, [-6, 2, -8, 16, 0, 38 + Math.sin(t * 33) * 7, 8, 16, 6, 2], '#fff0a0'); shipBody(c, false); c.restore();
        }
        c.globalAlpha = fade; c.font = '700 ' + Math.round(m * 0.042) + 'px "Noto Serif", Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = m * 0.008; c.strokeStyle = 'rgba(8,10,28,0.8)'; c.strokeText(GOING[to], w / 2, h * 0.9); c.fillStyle = '#fff6e4'; c.fillText(GOING[to], w / 2, h * 0.9); c.restore();
    }

    // =====================================================================
    // Icons
    // =====================================================================
    const small = (dx, dy, k, fn) => (c) => { c.save(); c.translate(dx, dy); c.scale(k, k); fn(c); c.restore(); };
    Object.assign(ICONS, {
        237: (c) => { c.save(); c.rotate(0.5); c.translate(0, 15); c.scale(0.25, 0.25); smooth(c, [-11, 2, -13, 16, 0, 34, 13, 16, 11, 2], '#ff8a3c', INK, 2); shipBody(c, false); c.restore(); },
        238: small(0, 13.4, 0.7, (c) => { c.save(); c.translate(0, -12); const look = { accent: '#4f7fb8' }; WORN.hats.astro(c, look, false, false); c.restore(); smooth(c, [-12, 3, -11, -1, 0, -3, 11, -1, 12, 3], '#eef1f4', INK, 1.6); ell(c, 0, -14, 9, 8, 'rgba(47,52,68,0.75)'); line(c, [-5, -17, 0, -19], '#fff', 2); }),
        239: (c) => { for (const d of [-1, 1]) { box(c, d * 6 - 5, -8, 10, 22, 5, d < 0 ? '#e6eaf0' : '#cfd6df', INK, 1.6); box(c, d * 6 - 5, 0, 10, 4, 0, '#4f9ac0', INK, 1); line(c, [d * 6 - 2.4, -4, d * 6 - 2.4, 9], '#fff', 1.4); box(c, d * 6 - 2, -12, 4, 5, 1, STEEL, INK, 1.1); } line(c, [-6, -12, 0, -17, 6, -12], INK, 3.4); line(c, [-6, -12, 0, -17, 6, -12], GOLD, 1.6); },
        240: small(-0.6, 13, 0.4, (c) => rover(c, 0.4, false, [])),
        241: (c) => { c.save(); c.translate(-2, 3); c.scale(0.82, 0.82); heldTool('plasma')(c); c.restore(); },
        242: (c) => { c.save(); c.rotate(-0.12); box(c, -12, -11, 24, 24, 3, '#dfe4ea', INK, 1.7); line(c, [-10, -8, 10, -8], STEEL, 1.4); line(c, [-10, 10, 10, 10], STEEL, 1.4); box(c, -9, -5, 18, 12, 2, '#33506a', INK, 1.2); ell(c, -3, 1, 4.4, 3, '#c9704a', INK, 1); ell(c, 4, 2, 2.6, 2.4, '#e0574c', INK, 0.9); twinkle(c, 5, -2.4, 2.4, '#fff6d8'); poly(c, [12, -11, 8, -11, 12, -7], '#ffffff', INK, 1); c.restore(); },
        243: small(-2, 11, 0.5, (c) => { pod(c, 0, true); halo(c, 0, -20, 30, '160,236,255', 0.4); }), 244: small(0, 13, 0.46, (c) => module(c, 0)),
        245: small(0, 12, 0.92, (c) => moonRock(c, 1)), 246: small(0, 13, 0.96, (c) => crystal(c, 1)), 913: small(0, 13, 0.081, (c) => base(c, 11, 10, 0, 0, false)),
        914: (c) => { halo(c, 0, 0, 16, '255,236,170', 0.9); twinkle(c, 0, 0, 13, '#fff6d8'); ell(c, 0, 0, 3.4, 3.4, '#ffffff', GOLD, 1.4); },
    });
    const NEW = { 159: 237, 160: 238, 161: 240, 162: 241, 163: 242, 164: 243, 165: 244, 166: 913 };
    Object.assign(Art.KNOW_ICON, NEW);
    for (const k of Object.keys(NEW)) ICONS[500 + Number(k)] = (c) => Art.book(c, '#2f3a6e', NEW[k]);
    Object.assign(Art.MOBS, { 23: watcher }); Object.assign(Art.MOB_TOP, { 23: 64 });

    Object.assign(Art, {
        VOID, FLOORS, LAVA, earth, moonRock, crystal, glint, cliff, ruinWall, sign, glyph, pillar, pillarLit, mural, muralGlow, lampTable, lampsGlow, tablet, altar, seat, seatHum, standing, ruinDoor, doorLights, heartBase, heartLight, guardian, guardianLife,
        ship, shipLights, padShip, capsule, beacon, module, airBubble, pod, podGlow, dressed, folkLook, plasma, ray, home, clanHome, inside, abyssWall, heartWall, coral, starTree, starFlower, portal, portalOpen, secretBase, secretLight, spirit, realmAir,
        aura, motes, isPerson, formLook, formTop, creature, chime, solved, dawn, form: morph, blink, power, liftoff, voyage,
    });
})();
