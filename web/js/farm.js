// The farm: a coop, a stable, a granary and the lodging of whoever works
// there; and the board where the clan pins what it needs. Adds to Art, from
// art.js. Buildings have their origin in the middle of the bottom edge.
(() => {
    'use strict';

    const { T, TAU, INK, rng, ell, box, poly, smooth, line, limb, vgrad, shade, shadow, ICONS } = Art.kit;
    const DARK = '#33262a', LIT = '#ffcf7a', HAY = '#e2bf62', HAY_LO = '#b8923f';

    const ground = (c, X, d) => { c.fillStyle = 'rgba(24,22,36,0.22)'; c.beginPath(); c.ellipse(4, -3, X + 5, d, 0, 0, TAU); c.fill(); };
    // planks fills a wall with upright boards.
    function planks(c, x, y, w, h, col, step = 7) {
        box(c, x, y, w, h, 1.4, vgrad(c, y, y + h, shade(col, 1.08), shade(col, 0.86)), INK, 1.6);
        for (let i = x + step; i < x + w - 2; i += step) line(c, [i, y + 2, i, y + h - 2], shade(col, 0.7), 1);
        const r = rng(Math.round(x * 7 + w)); for (let i = 0; i < w * h / 260; i++) { const a = x + 4 + r() * (w - 8), b = y + 5 + r() * (h - 10); line(c, [a, b, a + 0.4, b + 3 + r() * 3], shade(col, 0.78), 0.8); }
    }
    // roof is a slope that faces us, from the ridge down to the eaves: shingles in
    // the West, curved tiles in the East, straw in both.
    function roof(c, X, eave, top, kind, col) {
        const up = X * (kind === 'tile' ? 0.8 : 0.86), lift = kind === 'tile' ? 7 : 0;
        const edge = () => { c.beginPath(); c.moveTo(-X, eave - lift); c.quadraticCurveTo(-X * 0.8, eave + (lift ? 2 : 0), -X * 0.5, eave + 1); c.lineTo(X * 0.5, eave + 1); c.quadraticCurveTo(X * 0.8, eave + (lift ? 2 : 0), X, eave - lift); c.quadraticCurveTo(up + 2, (eave + top) / 2 + 4, up, top); c.lineTo(-up, top); c.quadraticCurveTo(-up - 2, (eave + top) / 2 + 4, -X, eave - lift); c.closePath(); };
        edge(); c.fillStyle = vgrad(c, top, eave, shade(col, 1.14), shade(col, 0.84)); c.fill();
        c.save(); edge(); c.clip();
        if (kind === 'straw') { const r = rng(X | 0); for (let i = 0; i < X * 2.2; i++) { const x = (r() - 0.5) * X * 2, y = top + r() * (eave - top); line(c, [x, y, x * 1.04 + r() * 2 - 1, y + 8 + r() * 6], i % 3 ? shade(col, 0.78) : shade(col, 1.25), 1); } for (const k of [0.38, 0.72]) line(c, [-X, top + (eave - top) * k, X, top + (eave - top) * k], shade(col, 0.62), 1.4); }
        else if (kind === 'tile') { for (let i = -9; i <= 9; i++) line(c, [i * up / 9, top, i * X / 9, eave], shade(col, 0.68), 1.4); for (let y = top + 8; y < eave; y += 8) line(c, [-X, y, X, y], shade(col, 0.8), 1); }
        else for (let y = top + 9, n = 0; y < eave + 3; y += 9, n++) { line(c, [-X, y, X, y], shade(col, 0.66), 1.3); for (let x = -X + (n % 2 ? 0 : 6); x < X; x += 12) line(c, [x, y - 9, x, y], shade(col, 0.72), 0.9); }
        if (Art.season === 3) { c.fillStyle = 'rgba(244,248,250,0.94)'; c.beginPath(); c.moveTo(-X, top - 4); c.lineTo(X, top - 4); c.lineTo(X, top + (eave - top) * 0.5); for (let i = 6; i >= -6; i--) c.quadraticCurveTo((i + 0.5) * X / 6, top + (eave - top) * 0.72, i * X / 6, top + (eave - top) * 0.52); c.closePath(); c.fill(); }
        c.restore();
        edge(); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
        box(c, -up - 3, top - 4, up * 2 + 6, 7, 2.4, shade(col, 0.72), INK, 1.5);
        if (kind === 'tile') for (const d of [-1, 1]) smooth(c, [d * up, top - 4, d * (up + 7), top - 10, d * (up + 5), top + 2], shade(col, 0.72), INK, 1.3);
    }
    const hayTuft = (c, x, y, s) => { smooth(c, [x - 8 * s, y, x - 6 * s, y - 6 * s, x, y - 9 * s, x + 6 * s, y - 6 * s, x + 8 * s, y], HAY, INK, 1.2); for (const d of [-4, -1, 2, 5]) line(c, [x + d * s, y - 1, x + d * s * 1.2 + 1, y - 6 * s], HAY_LO, 1); };
    function pane(c, x, y, w, h, lit, sd) {
        box(c, x - w / 2, y - h, w, h, 1.4, lit ? LIT : sd ? '#efe6d0' : '#5c7d8c', INK, 1.4);
        for (let i = 1; i < (sd ? 4 : 2); i++) line(c, [x - w / 2 + i * w / (sd ? 4 : 2), y - h, x - w / 2 + i * w / (sd ? 4 : 2), y], sd ? '#6b4b38' : '#8a5f40', 1.3); line(c, [x - w / 2, y - h / 2, x + w / 2, y - h / 2], sd ? '#6b4b38' : '#8a5f40', 1.3);
    }

    // coop: a small house on stilts, with a ramp and nests at the side.
    function coop(c, sd, lit) {
        ground(c, 44, 11);
        for (const x of [-34, 34]) limb(c, x, -22, x, -2, 4, '#6b4a38'); box(c, -36, -20, 72, 16, 1, 'rgba(36,26,30,0.75)');
        const wall = sd ? '#a88863' : '#b0604a';
        planks(c, -38, -62, 76, 46, wall);
        for (const x of [-38, 34]) box(c, x, -63, 4, 48, 0.8, sd ? '#5f4636' : '#efe3cb', INK, 1); box(c, -40, -19, 80, 5, 1, sd ? '#5f4636' : '#8d5f43', INK, 1.3);
        // The hole they go in by, and the ramp.
        c.beginPath(); c.moveTo(-10, -17); c.lineTo(-10, -32); c.quadraticCurveTo(0, -43, 10, -32); c.lineTo(10, -17); c.closePath(); c.fillStyle = lit ? '#e39a4a' : DARK; c.fill(); c.strokeStyle = sd ? '#5f4636' : '#efe3cb'; c.lineWidth = 3.2; c.stroke(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke();
        poly(c, [-8, -17, 8, -17, 11, 3, -11, 3], '#a4754c', INK, 1.5); for (let i = 0; i < 4; i++) line(c, [-8.6 - i * 0.6, -12 + i * 4.4, 8.6 + i * 0.6, -12 + i * 4.4], '#6b4a38', 1.7);
        // Nests with straw and an egg.
        for (const x of [-25, 25]) { box(c, x - 9, -40, 18, 13, 1.6, DARK, INK, 1.3); hayTuft(c, x, -27, 1); ell(c, x + 1, -32, 2.7, 3.2, '#fbf1de', INK, 0.9); }
        roof(c, 50, -56, -100, sd ? 'tile' : 'shingle', sd ? '#5c6474' : '#8d6a4c');
        if (sd) { box(c, -8, -76, 16, 12, 1.2, '#efe6d0', INK, 1.3); ell(c, 0, -70, 3.4, 3.4, '#b5493c'); }
        else { limb(c, 0, -103, 0, -118, 1.8, '#4a4650'); smooth(c, [-9, -118, -5, -124, 1, -121, 5, -126, 6, -119, 3, -115, -5, -114], '#d8a53f', INK, 1.2); poly(c, [5, -125, 9, -123, 6, -121], '#c8503c'); line(c, [-8, -112, 8, -112], '#4a4650', 1.6); }
        hayTuft(c, -38, 1, 0.9); 
    }
    // stable: wide doors, and hay under the roof.
    function stable(c, sd, lit) {
        ground(c, 78, 13);
        const wall = sd ? '#8d6a4a' : '#a8483c', trim = sd ? '#4f3a30' : '#f0e4cc';
        planks(c, -72, -66, 144, 66, wall, 9);
        for (const x of [-72, 67]) box(c, x, -67, 5, 67, 0.8, trim, INK, 1.1);
        // The doors stand open: it is dark inside, and there is hay.
        box(c, -27, -52, 54, 52, 1.4, lit ? '#c9853f' : DARK, INK, 1.6); hayTuft(c, -12, -1, 1.4); hayTuft(c, 12, -1, 1.2);
        box(c, -27, -19, 54, 4, 1, '#8a5f40', INK, 1.1); box(c, -27, -10, 54, 4, 1, '#8a5f40', INK, 1.1);
        for (const d of [-1, 1]) { const x = d > 0 ? 27 : -45; planks(c, x, -52, 18, 51, shade(wall, 0.9), 6); line(c, [x + 2, -50, x + 16, -3], trim, 2.6); line(c, [x + 16, -50, x + 2, -3], trim, 2.6); }
        for (const d of [-1, 1]) pane(c, d * 57, -26, 15, 17, lit, sd);
        roof(c, 86, -60, -124, sd ? 'straw' : 'shingle', sd ? '#b89a62' : '#6d5a55');
        if (sd) { for (const x of [-34, 0, 34]) { limb(c, x - 5, -120, x + 4, -134, 2.6, '#6b4a38'); limb(c, x + 5, -120, x - 4, -134, 2.6, '#6b4a38'); } }
        else { poly(c, [-22, -76, -22, -96, 0, -114, 22, -96, 22, -76], wall, INK, 1.6); poly(c, [-28, -92, 0, -120, 28, -92, 23, -90, 0, -112, -23, -90], '#6d5a55', INK, 1.4); box(c, -11, -93, 22, 17, 1, DARK, INK, 1.3); hayTuft(c, 0, -76, 1.2); limb(c, 0, -112, 0, -101, 2, '#4a4650'); }
        // A trough by the wall.
        box(c, 44, -9, 26, 9, 1.6, '#80573a', INK, 1.4); ell(c, 57, -9, 11, 2.6, HAY, INK, 1);
    }
    // granary: a tall round one of boards in the West, a white one with thick walls
    // in the East.
    function granary(c, sd, lit) {
        ground(c, 44, 11);
        if (sd) {
            box(c, -41, -92, 82, 92, 1.4, vgrad(c, -92, 0, '#faf5ea', '#dcd3c2'), INK, 1.7);
            box(c, -41, -30, 82, 30, 1, '#4b4a55', INK, 1.4); c.save(); c.beginPath(); c.rect(-40, -29, 80, 28); c.clip(); for (let i = -5; i < 6; i++) { line(c, [i * 10 - 10, 0, i * 10 + 20, -30], '#efe8da', 1.7); line(c, [i * 10 + 10, 0, i * 10 - 20, -30], '#efe8da', 1.7); } c.restore();
            box(c, -15, -50, 30, 50, 1.2, '#5f4636', INK, 1.6); line(c, [0, -49, 0, -1], INK, 1.4); for (const d of [-1, 1]) { ell(c, d * 4, -24, 1.7, 1.7, '#d9b04e', INK, 0.8); for (const y of [-42, -9]) box(c, d > 0 ? 6 : -13, y, 7, 3, 0.6, '#3a3038'); }
            pane(c, 0, -65, 17, 14, lit, sd); ell(c, -28, -58, 6, 6, null, '#4b4a55', 1.8); ell(c, -28, -58, 2.4, 2.4, '#4b4a55');
            roof(c, 53, -84, -122, 'tile', '#4f5868');
        } else {
            for (const x of [-30, 0, 30]) { box(c, x - 5, -13, 10, 13, 1.6, '#a5a1a2', INK, 1.4); box(c, x - 8, -16, 16, 5, 2, '#bcb8b6', INK, 1.2); }
            smooth(c, [-40, -14, -41, -60, -38, -96, 38, -96, 41, -60, 40, -14, 0, -11], vgrad(c, -96, -12, '#d1a568', '#a87a48'), INK, 1.8);
            for (const x of [-32, -22, -11, 0, 11, 22, 32]) line(c, [x * 0.94, -95, x, -60, x, -13], '#80573a', 1.1);
            for (const y of [-26, -52, -80]) line(c, [-40, y, 0, y + 3, 40, y], '#5d5560', 3);
            box(c, -13, -50, 26, 38, 1.4, '#7a5236', INK, 1.6); for (const x of [-5, 4]) line(c, [x, -49, x, -13], '#5b3b28', 1.1); line(c, [-12, -40, 12, -22], '#5b3b28', 2); ell(c, 8, -30, 1.6, 1.6, '#d9b04e', INK, 0.8);
            for (let i = 0; i < 3; i++) box(c, -11 + i * 0.6, -11 + i * 4.4, 22 - i * 1.2, 4, 0.8, '#94704f', INK, 1); 
            pane(c, 0, -66, 14, 13, lit, sd);
            poly(c, [-49, -90, -8, -134, 8, -134, 49, -90, 0, -83], vgrad(c, -134, -84, '#a4674a', '#7c4836'), INK, 1.8); for (const x of [-26, -9, 9, 26]) line(c, [x * 0.24, -133, x * 1.2, -87], '#6a3c2e', 1.2); for (const k of [0.35, 0.68]) line(c, [-8 - 41 * k, -134 + 44 * k, 0, -131 + 47 * k, 8 + 41 * k, -134 + 44 * k], '#6a3c2e', 1.2);
            if (Art.season === 3) smooth(c, [-34, -107, -8, -135, 8, -135, 34, -107, 17, -112, 3, -106, -16, -112], '#f3f7f9');
            ell(c, 0, -135, 5, 4, '#d9b04e', INK, 1.3);
        }
        // Sacks of grain by the door.
        for (const [x, s] of [[27, 1], [36, 0.8]]) { smooth(c, [x - 8 * s, 2, x - 8 * s, -9 * s, x - 3 * s, -13 * s, x + 3 * s, -13 * s, x + 8 * s, -9 * s, x + 8 * s, 2], '#cdb58a', INK, 1.3); smooth(c, [x - 4 * s, -17 * s, x, -13 * s, x + 4 * s, -17 * s], HAY, INK, 1); line(c, [x - 4 * s, -12.6 * s, x + 4 * s, -12.6 * s], '#7a5236', 1.6); }
    }
    // lodging: a house of the place, with a bed on its sign and tools by the door.
    function lodging(c, sd, lit) {
        (sd ? Art : West).house(c, 5, 4, 2, lit);
        limb(c, -70, -58, -70, 2, 3.4, '#6b4a38'); box(c, -71, -57, 22, 2.6, 1, '#6b4a38', INK, 0.9); box(c, -68, -52, 19, 15, 1.6, '#efe3cb', INK, 1.3);
        line(c, [-65, -46, -65, -39.6], '#7a5236', 1.7); line(c, [-52.6, -43, -52.6, -39.6], '#7a5236', 1.7); box(c, -65, -43.6, 12.6, 2.6, 0.8, '#5f86a4'); ell(c, -62.4, -45, 2, 1.4, '#ffffff', INK, 0.6);
        for (const [x, y, k] of [[66, -44, 0], [73, -40, 1]]) { limb(c, x + 3, 1, x - 3, y, 2, '#a4754c'); if (k) for (const d of [-3, 0, 3]) line(c, [x - 3 + d, y, x - 4 + d, y - 9], '#8c93a0', 1.7); else poly(c, [x - 4, y + 1, x - 12, y + 4, x - 11, y + 7, x - 3, y + 5], '#8c93a0', INK, 1); }
        box(c, 48, -13, 13, 14, 2, '#8a5f40', INK, 1.3); for (const y of [-10, -3]) line(c, [48, y, 61, y], '#5d5560', 1.7);
    }
    const FARM = [null, coop, stable, granary, lodging];
    const farm = (c, kind, sd, lit) => FARM[kind](c, sd, lit);

    // board: where the clan pins what it needs. n: how many notes.
    function board(c, sd, n = 5) {
        shadow(c, 20, 5, 1, 0);
        for (const x of [-17, 17]) limb(c, x, -48, x, 0, 4, '#6b4a38');
        box(c, -21, -43, 42, 29, 1.6, '#a4754c', INK, 1.6); for (const y of [-34, -24]) line(c, [-19, y, 19, y], '#80573a', 1);
        if (sd) { poly(c, [-28, -44, -20, -56, 20, -56, 28, -44, 22, -42, -22, -42], '#4f5868', INK, 1.6); box(c, -22, -59, 44, 4, 1.4, '#3d4452', INK, 1.2); }
        else { poly(c, [-27, -43, 0, -59, 27, -43, 24, -40, 0, -53, -24, -40], '#8d5f43', INK, 1.5); ell(c, 0, -47.4, 3, 3, '#d9b04e', INK, 1); }
        const paper = ['#fbf4e2', '#f3e3bd', '#f7ead0', '#e9efdc', '#f6dccb'];
        for (let i = 0; i < Math.min(5, n); i++) { const x = [-12, 0.5, 12, -7, 7][i], y = [-34, -36, -33, -23, -22][i], a = [-0.1, 0.05, 0.12, 0.07, -0.08][i]; c.save(); c.translate(x, y); c.rotate(a); box(c, -4.8, -5, 9.6, 10.6, 0.6, paper[i], INK, 0.8); for (const k of [-1.4, 0.8, 3]) line(c, [-3, k, 3 - (k > 2 ? 2 : 0), k], '#8a7f86', 0.8); ell(c, 0, -3.8, 1.1, 1.1, '#c8503c', INK, 0.5); c.restore(); }
    }

    const mini = (draw, k, y) => (c) => { c.translate(0, y); c.scale(k, k); draw(c); };
    Object.assign(ICONS, { 252: mini((c) => coop(c, 0), 0.22, 11), 253: mini((c) => stable(c, 0), 0.165, 10), 254: mini((c) => granary(c, 0), 0.205, 13), 255: mini((c) => lodging(c, 0), 0.17, 10) });
    Object.assign(Art.KNOW_ICON, { 167: 252, 168: 255 });
    Object.assign(Art, { farm, board });
})();
