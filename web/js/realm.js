// The age of kingdoms: armour, other peoples, stone houses and castles, mills,
// ships, dragons and the icons that go with them. Adds to Art, from art.js.
(() => {
    'use strict';

    const { T, TAU, INK, rng, hash, ell, box, poly, smooth, line, limb, hoof, vgrad, shade, shadow, eye, leaf, fit, heldTool, ingot, ORES, ICONS, thatch, shoji, WORN } = Art.kit;
    const GOLD = '#e2b24e', SNOW = '#f3f7f9';

    // =====================================================================
    // What people wear. WORN is called by human() with the person's look.
    // =====================================================================
    // behind is drawn before the body (after it, when seen from the back).
    WORN.behind = (c, look, side, back, t) => {
        if (look.kin === 'tengu') for (const d of side ? [-1] : [-1, 1]) {
            const x = side ? -4 : d * 4, k = Math.sin(t * 2.2) * 2;
            smooth(c, [x, -22, x + d * 9, -32 + k, x + d * 20, -28 + k, x + d * 17, -18 + k * 0.5, x + d * 14, -10, x + d * 9, -13, x + d * 5, -9], '#33303c', INK, 1.4);
            for (const [a, b] of [[17, -25], [14, -18], [10, -14]]) line(c, [x + d * 3, -21, x + d * a, b + k * 0.6], '#5a5568', 1.1);
        }
        if (look.kin === 'fox') {
            const x = side ? -6 : 7, k = Math.sin(t * 2.6) * 2.4;
            smooth(c, [x * 0.6, -8, x + (side ? -9 : 8), -8, x + (side ? -17 : 14) + k, -17, x + (side ? -14 : 11) + k, -29, x + (side ? -7 : 5) + k, -21, x * 0.8, -14], look.hair, INK, 1.4);
            smooth(c, [x + (side ? -16 : 13) + k, -21, x + (side ? -14 : 11) + k, -29, x + (side ? -9 : 7) + k, -23, x + (side ? -12 : 10) + k, -20], '#fff6e6', INK, 0.9);
        }
        if (look.cape) {
            const w = side ? 6 : 10.6, k = Math.sin(t * 2) * 0.8;
            smooth(c, side ? [1, -24, -5, -24, -11 + k, -4, -2, -3] : [-6, -24, 6, -24, w + k, -4, 0, -2.4, -w + k, -4], look.cape, INK, 1.4);
            if (back) for (const x of [-4, 0, 4]) line(c, [x * 0.7, -20, x * 1.5 + k, -5], 'rgba(0,0,0,0.25)', 1.1);
        }
    };
    // body is drawn over the shirt, clipped to it.
    WORN.body = (c, look, side, back) => {
        const m = look.metal;
        if (look.armor === 'mail') {
            c.fillStyle = m[0]; c.fillRect(-14, -27, 28, 28);
            for (let y = -25, i = 0; y < -2; y += 2.7, i++) for (let x = -12 + (i % 2) * 1.6; x < 12; x += 3.2) { c.beginPath(); c.arc(x, y, 1.5, 0.2, Math.PI - 0.2); c.strokeStyle = m[1]; c.lineWidth = 0.8; c.stroke(); }
            c.fillStyle = 'rgba(40,34,60,0.2)'; c.fillRect(side ? 1.6 : 3.4, -26, 12, 26);
            if (!back) { box(c, side ? -2 : -5.4, -24, side ? 9 : 10.8, 8.6, 2.4, m[2], INK, 1); line(c, [side ? 2 : 0, -23, side ? 2 : 0, -16], look.accent, 1.7); }
            line(c, [-8, -26, 8, -8], '#6b4a38', 2.2); c.fillStyle = '#5f4030'; c.fillRect(-12, -13, 24, 2.8); if (!back) box(c, -2, -13.8, 4, 4.4, 1, GOLD, INK, 0.7);
        } else if (look.armor === 'plates') { // small lacquered plates laced in rows
            c.fillStyle = m[1]; c.fillRect(-14, -27, 28, 28);
            for (let y = -25, i = 0; y < 0; y += 4.2, i++) {
                box(c, -12, y, 24, 3.4, 0.6, m[0], 'rgba(20,16,26,0.7)', 0.8); line(c, [-11, y + 0.9, 11, y + 0.9], m[2], 0.8);
                for (let x = -9; x < 11; x += 3.6) line(c, [x, y + 0.4, x, y + 3], look.accent, 1.1);
            }
            c.fillStyle = 'rgba(30,24,40,0.22)'; c.fillRect(side ? 1.6 : 3.4, -26, 12, 26);
            c.fillStyle = look.accent; c.fillRect(-12, -14, 24, 2.6); if (!back) ell(c, side ? 3 : 0, -19.6, 2.1, 2.1, GOLD, INK, 0.7);
        }
        if (look.fur) for (let i = -3; i <= 3; i++) ell(c, i * 2.7, -22.8 - Math.abs(i) * 0.3, 2.5, 2.4, look.fur, 'rgba(60,40,36,0.5)', 0.7);
        if (look.wear === 5) { line(c, [-7, -24, 7, -8], '#191922', 1.6); c.fillStyle = look.accent; c.fillRect(-12, -13.4, 24, 2.2); }
    };
    // shoulders go over the arms.
    WORN.shoulders = (c, look, side) => {
        if (!look.armor) return;
        for (const d of side ? [0] : [-1, 1]) {
            const x = d * 8.6, m = look.metal;
            if (look.armor === 'mail') { ell(c, x, -20.6, 3.8, 3.2, m[2], INK, 1.1); ell(c, x - 0.8, -21.6, 1.3, 0.8, '#fff'); }
            else { box(c, x - 3.4, -23, 6.8, 9.4, 1, m[0], INK, 1.1); for (const y of [-20, -16.8]) line(c, [x - 3, y, x + 3, y], look.accent, 1.2); }
        }
    };
    // head: ears, noses and helmets, with the origin in the middle of the head.
    WORN.head = (c, look, side, back) => {
        const { hat, metal: m } = look, accent = look.accent || GOLD;
        if (look.kin === 'elf') for (const d of side ? [0] : [-1, 1]) {
            if (side) poly(c, [-3.4, 3, -9.4, -4.4, -1, -1.4], look.skin, INK, 1.1); else poly(c, [d * 8.8, 3, d * 16.4, -3.8, d * 9.4, -1.8], look.skin, INK, 1.1);
        }
        if (look.kin === 'fox') for (const d of [-1, 1]) {
            const x = side ? d * 4 - 1 : d * 6.6; poly(c, [x - 3.6, -8, x + d * 1.6, -18.4, x + 3.8, -7.4], look.hair, INK, 1.3); if (!back) poly(c, [x - 1.7, -8.8, x + d * 1.1, -14.8, x + 1.9, -8.4], '#f6dfd0');
        }
        if (look.kin === 'fox' && !back) for (const d of side ? [1] : [-1, 1]) line(c, [side ? 4 : d * 6, 4, side ? 8 : d * 9.4, 3.4], '#b8443a', 1.1);
        if (look.kin === 'tengu' && !back) { if (side) { limb(c, 7, 2.4, 17, 0.6, 2.6, look.skin); } else { ell(c, 0, 3, 2, 3.4, look.skin, INK, 1.1); ell(c, 0, 4.4, 1.4, 1.4, '#ffb7a0'); } }
        const brow = -4.4;
        if (hat === 'helm') { // a rounded helmet with a nose guard
            c.beginPath(); c.moveTo(-11.2, brow + 1); c.quadraticCurveTo(-11.6, -15.6, 0, -16.6); c.quadraticCurveTo(11.6, -15.6, 11.2, brow + 1); c.quadraticCurveTo(0, brow + 4, -11.2, brow + 1); c.closePath();
            c.fillStyle = vgrad(c, -16, brow, m[2], m[0]); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke();
            line(c, [0, -16, 0, brow + 2], m[1], 2); line(c, [-11, brow + 0.6, 0, brow + 3.4, 11, brow + 0.6], INK, 4.6); line(c, [-11, brow + 0.6, 0, brow + 3.4, 11, brow + 0.6], GOLD, 2.6);
            if (!back) box(c, side ? 7.4 : -1.4, brow + 1.4, 2.8, 6.4, 1, m[2], INK, 1);
            for (const x of side ? [-5] : [-10, 10]) box(c, x - 1.6, brow + 1, 3.4, 8, 1.4, m[0], INK, 1);
            smooth(c, [-1.6, -16, -3, -22, 0.4, -24, 3.4, -21, 1.6, -16], accent, INK, 1.1);
        } else if (hat === 'kabuto') { // wide neck guard and a gilded crest
            for (const [y, w] of [[2.4, 14.6], [-0.6, 13.4], [-3.4, 12.4]]) { if (back) smooth(c, [-w, y + 2.4, -w + 3, y - 3, w - 3, y - 3, w, y + 2.4, 0, y + 4], m[0], INK, 1.1); else for (const d of side ? [-1] : [-1, 1]) poly(c, side ? [-w, y + 2.4, -3, y + 1, -3, y - 3, -w + 2, y - 3] : [d * w, y + 2.4, d * 8.6, y + 1.4, d * 8.6, y - 2.6, d * (w - 2.4), y - 3], m[0], INK, 1); if (back) line(c, [-w + 3, y + 1, w - 3, y + 1], accent, 1.1); }
            c.beginPath(); c.moveTo(-11.4, brow); c.quadraticCurveTo(-11, -15.6, 0, -16.2); c.quadraticCurveTo(11, -15.6, 11.4, brow); c.quadraticCurveTo(0, brow + 3, -11.4, brow); c.closePath();
            c.fillStyle = vgrad(c, -16, brow, m[2], m[0]); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke();
            for (const x of [-6.4, -2.2, 2.2, 6.4]) line(c, [x * 0.35, -15.6, x, brow], m[1], 1); ell(c, 0, -16.4, 2, 1.4, GOLD, INK, 0.8);
            if (!back) { if (side) smooth(c, [7, brow - 1, 12, -10, 13, -19, 10, -12, 6, -6], GOLD, INK, 1.1); else for (const d of [-1, 1]) smooth(c, [d * 1, brow - 1.4, d * 7.6, -11, d * 10.6, -21, d * 5, -13, d * 1, -8], GOLD, INK, 1.1); line(c, [side ? 2 : -10, brow + 0.6, side ? 11 : 0, brow + (side ? 0.6 : 3), side ? 11 : 10, brow + 0.6], m[1], 2.6); }
        } else if (hat === 'hood') {
            const f = look.shirt, hi = shade(f, 1.35);
            if (back) smooth(c, [-12, 8, -12.4, -5, -7, -13, 0, -15, 7, -13, 12.4, -5, 12, 8, 0, 11], f, INK, 1.5);
            else {
                smooth(c, side ? [5, -11, -2, -14.6, -10, -10.4, -13, 0, -9.6, 10, -2, 10, -3.4, 0, 0, -6, 7, -6.4] : [-9, 9.4, -13, 0, -11.4, -9, 0, -15.4, 11.4, -9, 13, 0, 9, 9.4, 9.6, -1, 6, -6.4, 0, -7.8, -6, -6.4, -9.6, -1], f, INK, 1.5);
                if (side) smooth(c, [1, 3.6, 9.8, 3.4, 8.6, 9.6, 0, 10.4], f, INK, 1.2); else smooth(c, [-9.6, 3.6, 0, 4.6, 9.6, 3.6, 7.6, 10, 0, 12, -7.6, 10], f, INK, 1.2);
                line(c, side ? [-8, -8, -2, -12] : [-7, -9.4, 0, -12.6], hi, 1.4);
            }
        }
    };

    // =====================================================================
    // Stone work (origin: middle of the tile's or footprint's bottom edge)
    // =====================================================================
    // blocks fills a rectangle with cut stone.
    function blocks(c, x, y, w, h, tone, v, bh) {
        const lo = shade(tone, 0.8), hi = shade(tone, 1.12), k = bh || 9;
        box(c, x, y, w, h, 1.5, vgrad(c, y, y + h, hi, lo), INK, 1.6);
        c.save(); c.beginPath(); c.rect(x + 1, y + 1, w - 2, h - 2); c.clip();
        for (let j = 0, b = y; b < y + h; b += k, j++) for (let a = x - (j % 2) * k, i = 0; a < x + w; a += k * 2, i++) {
            const r = hash(i + v, j, 71); box(c, a + 0.7, b + 0.7, k * 2 - 1.4, k - 1.4, 1.6, r > 0.7 ? hi : r < 0.25 ? lo : tone);
            line(c, [a + 2, b + 1.8, a + k * 1.3, b + 1.8], 'rgba(255,255,255,0.22)', 1);
        }
        c.restore(); c.strokeStyle = INK; c.lineWidth = 1.6; c.strokeRect(x, y, w, h);
    }
    // merlons: the teeth on top of a wall.
    function merlons(c, x0, x1, y, w, h, tone) { const n = Math.max(2, Math.round((x1 - x0 + w * 0.8) / (w * 1.8))), step = (x1 - x0 - w) / (n - 1); for (let i = 0; i < n; i++) box(c, x0 + i * step, y - h, w, h + 1, 1, shade(tone, 1.08), INK, 1.4); }
    function rampart(c, sd, v) {
        if (sd) { // stones fitted by hand, white plaster and a little roof
            box(c, -16, -44, 32, 26, 1, '#ece5d5', INK, 1.4); line(c, [-15, -24, 15, -24], 'rgba(120,104,84,0.3)', 2); poly(c, [0, -38, 5, -29, -5, -29], '#33303a', INK, 0.8);
            box(c, -16, -20, 32, 20, 1, '#85807d', INK, 1.4); for (const [x, y, w, h] of [[-15, -19, 12, 8], [-2, -19, 9, 9], [8, -19, 7, 7], [-15, -10, 8, 9], [-6, -9, 12, 8], [7, -11, 8, 10]]) box(c, x, y, w, h, 2.6, (x + y + v) % 2 ? '#a09a95' : '#928c88', 'rgba(43,39,48,0.6)', 0.8);
            box(c, -16.6, -52, 33.2, 9, 1.4, '#46566f', INK, 1.4); for (let x = -13; x < 16; x += 5) line(c, [x, -51, x, -44], '#2e3b50', 1.5); line(c, [-16, -50, 16, -50], '#7d8da6', 1.2);
            return;
        }
        blocks(c, -16, -50, 32, 24, '#bbb4ac', v, 8); blocks(c, -16, -26, 32, 26, '#a39d98', v + 3, 8.6);
    }
    function lantern(c, sd) {
        shadow(c, 9, 3.4, 1, 0);
        if (sd) { // toro
            box(c, -8, -5, 16, 5, 1.4, '#8d8a86', INK, 1.3); box(c, -3.4, -24, 6.8, 20, 1, '#a19d98', INK, 1.3); box(c, -8, -28, 16, 5, 1.4, '#8d8a86', INK, 1.3);
            box(c, -6, -39, 12, 11, 1, '#a19d98', INK, 1.3); box(c, -3.4, -37.6, 6.8, 8, 0.6, '#ffd98c', INK, 0.9);
            smooth(c, [-12, -39, -4, -46, 4, -46, 12, -39, 0, -37.6], '#77736f', INK, 1.4); ell(c, 0, -48, 2.4, 3, '#8d8a86', INK, 1.1); return;
        }
        blocks(c, -6, -8, 12, 8, '#a39d98', 1, 4); limb(c, 0, -8, 0, -36, 2.6, '#4a464f'); line(c, [0, -34, 0, -50, 8, -50], INK, 4); line(c, [0, -34, 0, -50, 8, -50], '#5d5964', 2);
        box(c, 3, -46, 10, 13, 2, '#ffd98c', INK, 1.4); poly(c, [2, -45, 8, -51, 14, -45], '#4a464f', INK, 1.2); for (const x of [6, 10]) line(c, [x, -45, x, -34], '#4a464f', 1);
    }
    function mill(c, sd) {
        shadow(c, 22, 6, 1, 0);
        if (sd) { // a wooden house with a water wheel, turned by hand or by the brook
            box(c, -8, -46, 30, 46, 1, '#d9cdb4', INK, 1.6); for (const x of [-6, 7, 20]) box(c, x - 1.6, -46, 3.4, 46, 0.6, '#4b3934', INK, 0.9); box(c, -8, -20, 30, 4, 0.6, '#4b3934', INK, 0.9);
            box(c, 9, -17, 9, 17, 0.8, '#6b4c3f', INK, 1.1); thatch(c, 24, 10, -78, -44, 2); return;
        }
        poly(c, [-16, 0, -11, -74, 11, -74, 16, 0], '#b1aaa3', INK, 1.7);
        for (let j = 0; j < 8; j++) for (let i = -1; i <= 1; i++) { const y = -8 - j * 9, w = 14.6 - j * 0.6, x = i * w * 0.62 + (j % 2 ? 2 : -2); box(c, x - 3.6, y, 7.6, 6, 1.6, (i + j) % 2 ? '#c4bdb5' : '#a19a95', 'rgba(43,39,48,0.35)', 0.7); }
        box(c, -5, -18, 10, 18, 3, '#7a5244', INK, 1.4); box(c, -3.4, -48, 6.8, 8, 2, '#ffd98c', INK, 1.2); poly(c, [-15, -72, 0, -96, 15, -72], '#8c4a3c', INK, 1.7); line(c, [-11, -73, 11, -73], '#b86a56', 2);
    }
    // millTurns is the part that moves.
    function millTurns(c, t, sd) {
        c.save(); c.translate(sd ? -11 : 0, sd ? -17 : -74); c.rotate(t * 0.7);
        if (sd) {
            ell(c, 0, 0, 17, 17, null, INK, 5.4); ell(c, 0, 0, 17, 17, null, '#8a6a52', 3); ell(c, 0, 0, 10, 10, null, '#6b4c3f', 1.6);
            for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * TAU / 8); line(c, [0, 0, 17, 0], '#8a6a52', 2.2); box(c, 14.6, -3.6, 5, 7.2, 1, '#a4826a', INK, 1); c.restore(); }
        } else for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * TAU / 4); line(c, [0, 0, 38, 0], INK, 4); line(c, [0, 0, 38, 0], '#8d5c36', 2.2); poly(c, [9, 1, 37, 1, 37, 11, 9, 9], '#f0e7d2', INK, 1.3); for (const x of [16, 23, 30]) line(c, [x, 1, x, 10], '#b98a5e', 1); c.restore(); }
        ell(c, 0, 0, 3.6, 3.6, '#5b4a4a', INK, 1.2); c.restore();
    }

    // =====================================================================
    // Homes. w and h are the size in tiles; sd: 0 West, 1 East.
    // =====================================================================
    const ground = (c, X) => { c.fillStyle = 'rgba(24,22,36,0.22)'; c.fillRect(-X + 4, -4, X * 2, 10); };
    const lamp = (lit) => (lit ? '#ffdc84' : '#3f4a5c');
    function arrowSlit(c, x, y, lit, k) { c.beginPath(); c.moveTo(x - 5 * k, y); c.lineTo(x - 5 * k, y - 11 * k); c.quadraticCurveTo(x, y - 20 * k, x + 5 * k, y - 11 * k); c.lineTo(x + 5 * k, y); c.closePath(); c.fillStyle = lamp(lit); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); line(c, [x, y, x, y - 14 * k], '#4a464f', 1.2); }
    function gate(c, w, h, sd, lit) {
        c.beginPath(); c.moveTo(-w, 0); c.lineTo(-w, -h * 0.6); c.quadraticCurveTo(-w, -h, 0, -h); c.quadraticCurveTo(w, -h, w, -h * 0.6); c.lineTo(w, 0); c.closePath(); c.fillStyle = '#6b4637'; c.fill(); c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); c.strokeStyle = '#8f8883'; c.lineWidth = 2.6; c.stroke();
        for (const x of [-w * 0.5, 0, w * 0.5]) line(c, [x, -h * 0.9, x, -1], '#4d3128', x ? 1.2 : 2); for (const y of [-h * 0.62, -h * 0.24]) line(c, [-w + 2, y, w - 2, y], '#3c3840', 2.8);
        ell(c, 4, -h * 0.42, 1.8, 1.8, GOLD, INK, 0.8); if (lit) { c.fillStyle = 'rgba(255,196,104,0.18)'; c.fillRect(-w, -h, w * 2, h); }
    }
    const slate = ['#5c6675', '#434b58', '#7f8a99'];
    // gableRoof: a slate slope facing the viewer.
    function gableRoof(c, W, R, top, eave, [mid, lo, hi]) {
        poly(c, [-W, eave, -R, top, R, top, W, eave], vgrad(c, top, eave, hi, mid), INK, 1.8);
        c.save(); c.beginPath(); c.moveTo(-W, eave); c.lineTo(-R, top); c.lineTo(R, top); c.lineTo(W, eave); c.closePath(); c.clip();
        for (let y = top + 7, j = 0; y < eave; y += 8, j++) { line(c, [-W, y, W, y], lo, 1.2); for (let x = -W + (j % 2) * 7; x < W; x += 14) line(c, [x, y, x, y + 8], lo, 1); }
        if (Art.season === 3) { const pts = [-W - 8, top - 8, W + 8, top - 8, W + 6, eave - 22]; for (let x = W; x >= -W - 8; x -= 14) pts.push(x, eave - 20 - hash(x, W | 0, 3) * 14); smooth(c, pts, 'rgba(243,247,249,0.94)', '#b8c4cc', 1); }
        c.restore(); box(c, -R - 2, top - 5, R * 2 + 4, 7, 2, lo, INK, 1.4); line(c, [-W, eave + 1, W, eave + 1], INK, 5); line(c, [-W, eave + 1, W, eave + 1], '#6b4c3f', 2.6);
    }
    function stoneHouse(c, w, h, v, sd, lit) {
        const X = w * 16 - 4, top = -h * T - 4; ground(c, X);
        if (sd) { // kura: plaster walls over a chequered base
            const eave = -88, mid = -h * T * 0.62;
            box(c, -X + 24, mid - 34, X * 2 - 48, 60, 1, vgrad(c, mid - 34, mid, '#f4eee0', '#d8cdb8'), INK, 1.6); for (const x of [-0.45, 0, 0.45]) shoji(c, x * X, mid - 8, 30, 17, lit, 5, 2);
            Art.kawara(c, X - 4, X * 0.52, top - 8, mid - 28, ['#59636e', '#3c444e', '#7d8893']);
            box(c, -X, eave - 14, X * 2, 14 - eave, 1, vgrad(c, eave, 0, '#f7f1e4', '#dccfb9'), INK, 1.7);
            c.save(); c.beginPath(); c.rect(-X + 1, -36, X * 2 - 2, 30); c.clip(); c.fillStyle = '#3f434e'; c.fillRect(-X, -36, X * 2, 32); for (let x = -X - 32; x < X + 32; x += 12) { line(c, [x, -4, x + 32, -36], '#e9e2d2', 1.8); line(c, [x + 32, -4, x, -36], '#e9e2d2', 1.8); } c.restore(); line(c, [-X, -36, X, -36], INK, 1.4);
            blocks(c, -X - 2, -7, X * 2 + 4, 7, '#9a948f', v, 7);
            for (let x = 52; x < X - 14; x += 40) for (const d of [-1, 1]) shoji(c, d * x, -44, 24, 22, lit);
            gate(c, 15, 52, 1, lit); Art.kawara(c, X + 14, X - 18, mid, eave, ['#59636e', '#3c444e', '#7d8893']);
            for (const d of [-1, 1]) Art.chochin(c, d * 25, -58, 1.1, '#b8382e', lit);
            return;
        }
        const eave = -84, tone = ['#b9b1a7', '#aba6a8', '#bfae98'][v % 3];
        for (const d of [-1, 1]) { blocks(c, d * X * 0.62 - 10, top - 22, 20, 44, '#a39d98', v, 7); box(c, d * X * 0.62 - 12, top - 26, 24, 7, 1.6, '#8d8782', INK, 1.4); }
        blocks(c, -X, eave - 8, X * 2, 8 - eave, tone, v);
        for (const x of [-X, X - 11]) blocks(c, x, eave - 8, 11, 8 - eave, '#8f8883', v + 2, 7);
        for (let x = 50; x < X - 18; x += 40) for (const d of [-1, 1]) { arrowSlit(c, d * x, -28, lit, 1.6); box(c, d * x - 12, -28, 24, 5, 1.4, '#8f8883', INK, 1.1); }
        gableRoof(c, X + 9, X - 10, top, eave, v % 2 ? ['#7d4a40', '#5a322c', '#a1695a'] : slate);
        // The gable over the door.
        const g = eave - 50; poly(c, [-36, eave + 2, 0, g, 36, eave + 2], tone, INK, 1.6); arrowSlit(c, 0, eave - 8, lit, 1.2);
        for (const [col, lw] of [[INK, 9], [v % 2 ? '#7d4a40' : slate[0], 6]]) { line(c, [-40, eave + 6, 1, g - 4], col, lw); line(c, [40, eave + 6, -1, g - 4], col, lw); }
        gate(c, 16, 54, 0, lit);
    }
    function banner(c, x, y, h, color, sign) { limb(c, x, y, x, y - h, 1.6, '#6b4c3f'); smooth(c, [x + 1, y - h + 1, x + 12, y - h + 3, x + 24, y - h, x + 22, y - h + 7, x + 24, y - h + 14, x + 12, y - h + 14, x + 1, y - h + 13], color, INK, 1.3); if (sign) ell(c, x + 11, y - h + 8, 2.8, 2.8, GOLD); }
    function castle(c, w, h, v, sd, lit) {
        const X = w * 16 - 2, H = h * T, color = ['#a8433a', '#35538a', '#4f7a45', '#7a4d8a'][v % 4]; ground(c, X);
        if (sd) { // tenshu: tiers over a curved stone base
            const tiles = ['#46566f', '#2e3b50', '#6b7d98'], base = -66;
            const tier = (W, wallTop, eave, top, R, n) => { box(c, -W, wallTop, W * 2, eave - wallTop + 30, 1, vgrad(c, wallTop, eave + 30, '#f7f1e4', '#d9ceb9'), INK, 1.7); for (let i = 0; i < n; i++) shoji(c, (i - (n - 1) / 2) * W * 1.7 / n, eave + 26, Math.min(30, W * 1.1 / n), 16, lit, 4, 2); box(c, -W, eave + 27, W * 2, 4, 0.6, '#4b3934'); };
            // From the top down, each roof over the walls below it.
            tier(X * 0.4, -H + 6, -H + 14, 0, 0, 2); Art.kawara(c, X * 0.56, X * 0.26, -H - 34, -H + 10, tiles);
            tier(X * 0.62, -H * 0.8, -H * 0.8 + 20, 0, 0, 4); Art.kawara(c, X * 0.8, X * 0.44, -H + 44, -H * 0.8 + 20, tiles);
            tier(X - 14, -H * 0.54, -H * 0.54 + 12, 0, 0, 6); Art.kawara(c, X + 6, X * 0.66, -H * 0.8 + 50, -H * 0.54 + 10, tiles);
            box(c, -X + 6, -H * 0.54 + 44, X * 2 - 12, 40, 1, vgrad(c, -130, base, '#f7f1e4', '#d9ceb9'), INK, 1.6);
            Art.kawara(c, X + 12, X - 26, -H * 0.54 + 40, base - 34, tiles);
            box(c, -X + 4, base - 34, X * 2 - 8, 36, 1, vgrad(c, base - 34, base, '#efe7d6', '#d2c5ac'), INK, 1.6); for (let x = 46; x < X - 16; x += 34) for (const d of [-1, 1]) shoji(c, d * x, base - 5, 24, 19, lit);
            smooth(c, [-X - 6, 1, -X - 1, -30, -X + 4, base, X - 4, base, X + 1, -30, X + 6, 1, 0, 2], '#8b8580', INK, 1.8);
            c.save(); c.beginPath(); c.rect(-X, base + 2, X * 2, -base - 3); c.clip(); for (let j = 0; j < 5; j++) for (let i = 0; i < 18; i++) { const a = -X + i * 21 + (j % 2) * 9 + hash(i, j, 8) * 5; box(c, a, base + 3 + j * 13, 17 + hash(i, j, 9) * 5, 11.4, 4, ['#a29b95', '#948d88', '#aea69e'][hash(i, j, 7) * 3 | 0], 'rgba(43,39,48,0.6)', 0.9); } c.restore();
            for (const d of [-1, 1]) { smooth(c, [d * X * 0.26, -H - 38, d * (X * 0.26 + 9), -H - 44, d * (X * 0.26 + 8), -H - 58, d * (X * 0.26 + 2), -H - 48], GOLD, INK, 1.3); }
            // The gate, with its own small roof.
            box(c, -30, -58, 60, 58, 1, '#4b3934', INK, 1.6); gate(c, 19, 50, 1, lit); Art.kawara(c, 46, 30, -86, -58, tiles); ell(c, 0, -50, 4.6, 4.6, GOLD, INK, 1);
            for (const d of [-1, 1]) Art.chochin(c, d * 38, -54, 1.2, '#b8382e', lit);
            return;
        }
        const tone = '#b7b0a9', roof = (x, W, y, up) => { poly(c, [x - W, y, x, y - up, x + W, y], vgrad(c, y - up, y, shade(color, 1.25), shade(color, 0.85)), INK, 1.7); for (const k of [-0.5, 0, 0.5]) line(c, [x, y - up, x + W * k, y - 1], 'rgba(0,0,0,0.22)', 1.2); if (Art.season === 3) smooth(c, [x - W * 0.5, y - up * 0.5, x, y - up - 2, x + W * 0.5, y - up * 0.5, x, y - up * 0.42], SNOW, '#b8c4cc', 1); };
        // The keep, behind everything.
        const K = X * 0.5; blocks(c, -K, -H + 12, K * 2, H * 0.62, '#aba49e', v, 11); merlons(c, -K - 4, K + 4, -H + 12, 14, 12, '#aba49e');
        for (const x of [-0.55, 0, 0.55]) arrowSlit(c, x * K, -H + 62, lit, 1.9); for (const x of [-0.7, 0.7]) arrowSlit(c, x * K, -H + 118, lit, 1.6);
        blocks(c, -17, -H - 18, 34, 34, tone, v, 8); arrowSlit(c, 0, -H + 8, lit, 1.1); roof(0, 23, -H - 16, 34); banner(c, 0, -H - 46, 22, color, true);
        // Halls between the keep and the towers.
        gableRoofAt(c, -X + 26, -K + 16, -H * 0.72, -H * 0.42, v); gableRoofAt(c, K - 16, X - 26, -H * 0.72, -H * 0.42, v);
        blocks(c, -X + 20, -H * 0.43, X * 2 - 40, H * 0.43, tone, v + 4, 10); merlons(c, -X + 38, X - 38, -H * 0.43, 13, 11, tone);
        line(c, [-X + 40, -H * 0.43 + 14, X - 40, -H * 0.43 + 14], '#8a837e', 3);
        for (const d of [-1, 1]) {
            const x = d * (X - 21); blocks(c, x - 22, -H * 0.78, 44, H * 0.78, '#c0b9b1', v + d + 2, 10); box(c, x - 26, -H * 0.78 - 6, 52, 9, 1.4, '#9d9690', INK, 1.4); roof(x, 31, -H * 0.78 - 5, 56); banner(c, x, -H * 0.78 - 58, 20, color, true);
            arrowSlit(c, x, -H * 0.6, lit, 1.4); arrowSlit(c, x, -H * 0.36, lit, 1.4); arrowSlit(c, x, -30, lit, 1.4);
            const hx = d * 72; smooth(c, [hx - 13, -112, hx + 13, -112, hx + 13, -60, hx, -48, hx - 13, -60], color, INK, 1.5); ell(c, hx, -86, 6.4, 6.4, GOLD, INK, 1.1); poly(c, [hx - 3, -83, hx, -91, hx + 3, -83], color); limb(c, hx - 16, -112, hx + 16, -112, 1.8, '#6b4c3f');
        }
        blocks(c, -38, -112, 76, 112, '#c6bfb7', v + 9, 10); merlons(c, -42, 42, -112, 13, 11, '#c6bfb7'); gate(c, 22, 68, 0, lit);
        for (const d of [-1, 1]) { limb(c, d * 30, -48, d * 30, -60, 2, '#5d5964'); smooth(c, [d * 30 - 3, -60, d * 30, -70, d * 30 + 3, -60], lit ? '#ffb33c' : '#8a5a3a', INK, 1); }
    }
    function gableRoofAt(c, x0, x1, top, eave, v) { c.save(); c.translate((x0 + x1) / 2, 0); gableRoof(c, (x1 - x0) / 2 + 2, (x1 - x0) / 2 - 8, top, eave + 10, slate); c.restore(); }

    // --- Homes of the clans at this age, and of the other peoples: 5×4 tiles ---
    function longhouse(c, v, lit) { // West: boats turned upside down
        const X = 76, top = -138, eave = -44, color = ['#a8433a', '#35538a', '#c08a34', '#4f7a45'][v % 4]; ground(c, X);
        blocks(c, -X, -16, X * 2, 16, '#a39d98', v, 8); box(c, -X + 2, eave - 10, X * 2 - 4, 40, 1, '#8a5f40', INK, 1.6); for (let x = -X + 8; x < X; x += 8) line(c, [x, eave - 6, x, -17], '#6b4632', 1.2);
        thatch(c, X + 10, X * 0.78, top, eave, v);
        for (const d of [-1, 1]) { // carved dragons where the beams cross
            line(c, [d * X * 0.6, top + 14, d * X * 0.8, top - 6, d * X * 0.86, top - 20, d * (X * 0.86 + 9), top - 23], INK, 7); line(c, [d * X * 0.6, top + 14, d * X * 0.8, top - 6, d * X * 0.86, top - 20, d * (X * 0.86 + 9), top - 23], '#9b6a42', 4); ell(c, d * (X * 0.86 + 3), top - 23, 1.1, 1.1, INK);
            for (const x of [34, 56]) { ell(c, d * x, -30, 9.4, 9.4, x === 34 ? color : '#efe5cc', INK, 1.6); c.beginPath(); c.moveTo(d * x, -30); c.arc(d * x, -30, 9, 0, Math.PI / 2); c.closePath(); c.moveTo(d * x, -30); c.arc(d * x, -30, 9, Math.PI, Math.PI * 1.5); c.closePath(); c.fillStyle = x === 34 ? '#efe5cc' : color; c.fill(); ell(c, d * x, -30, 2.8, 2.8, '#c9ced8', INK, 1.1); }
        }
        poly(c, [-24, eave + 8, 0, eave - 34, 24, eave + 8], '#8a5f40', INK, 1.5); for (const [col, lw] of [[INK, 8], ['#b98a5e', 5]]) line(c, [-29, eave + 14, 5, eave - 44], col, lw); for (const [col, lw] of [[INK, 8], ['#b98a5e', 5]]) line(c, [29, eave + 14, -5, eave - 44], col, lw);
        gate(c, 13, 42, 0, lit);
    }
    function yashiki(c, v, lit) { Art.house(c, 5, 4, [1, 2, 4, 5][v % 4], lit); for (const d of [-1, 1]) { limb(c, d * 86, 2, d * 86, -74, 1.8, '#4b3934'); box(c, d * 86 + (d > 0 ? 1 : -13), -72, 12, 46, 0.6, ['#7c2f2c', '#2f4468', '#4e6b4a'][v % 3], INK, 1.2); ell(c, d * 86 + (d > 0 ? 7 : -7), -60, 3.4, 3.4, '#f1ead8'); } }
    function dwarfHall(c, v, lit) { // carved into a rock
        const X = 78, r = rng(v * 3 + 5); ground(c, X);
        smooth(c, [-X - 4, 2, -X, -52, -X * 0.72, -98, -X * 0.3, -132, X * 0.14, -140, X * 0.62, -116, X * 0.95, -66, X + 5, 2, 0, 5], '#837d84', INK, 2);
        smooth(c, [-X * 0.8, -60, -X * 0.5, -104, -X * 0.1, -126, X * 0.1, -118, -X * 0.3, -88, -X * 0.6, -52], '#a29ca2'); for (let i = 0; i < 9; i++) { const x = (r() - 0.5) * X * 1.6, y = -70 - r() * 46; line(c, [x, y, x + 7, y + 5, x + 5, y + 13], 'rgba(43,39,48,0.4)', 1.3); }
        for (const [x, y] of [[-46, -112], [40, -120]]) for (const a of [-0.4, 0, 0.4]) leaf(c, x, y, 13, 3, a, Art.season === 3 ? SNOW : '#64865a');
        blocks(c, -52, -78, 104, 78, '#a8a1a3', v, 9); box(c, -58, -86, 116, 11, 1.6, '#8c868c', INK, 1.5); for (let x = -50; x < 52; x += 10) line(c, [x, -84, x + 3, -78, x + 6, -84], GOLD, 1.5);
        for (const d of [-1, 1]) { box(c, d * 44 - 7, -76, 14, 76, 1, '#bcb5b6', INK, 1.5); for (const y of [-64, -46, -28]) poly(c, [d * 44, y - 6, d * 44 + 4, y, d * 44, y + 6, d * 44 - 4, y], '#6e87a8', INK, 0.9); box(c, d * 30 - 4, -50, 8, 11, 2, '#ffd98c', INK, 1.3); line(c, [d * 30, -50, d * 30, -58], INK, 1.4); }
        ell(c, 0, -24, 22, 24, '#6d6870', INK, 1.8); ell(c, 0, -23, 17.4, 20, lit ? '#e0913f' : '#8a5236', INK, 1.5); for (const x of [-8, 0, 8]) line(c, [x, -41 + Math.abs(x) * 0.6, x, -5], '#5a3324', 1.4); line(c, [-16, -23, 16, -23], GOLD, 2.8); ell(c, 0, -23, 3.4, 3.4, GOLD, INK, 1.1);
        blocks(c, -24, -5, 48, 6, '#8f8a8d', 2, 6);
    }
    function tenguLodge(c, v, lit) { // a red hall on stilts
        const X = 72; ground(c, X);
        for (let x = -X + 6; x <= X; x += 22) limb(c, x, -20, x, 0, 4, '#7c2f2a'); box(c, -X - 4, -24, X * 2 + 8, 7, 1, '#6b4c3f', INK, 1.5);
        box(c, -X + 4, -70, X * 2 - 8, 47, 1, vgrad(c, -70, -24, '#f1e9d8', '#d2c5ac'), INK, 1.6); for (let x = -X + 6; x <= X; x += (X * 2 - 12) / 4) box(c, x - 3, -70, 6, 47, 0.8, '#b8443a', INK, 1.1);
        for (const d of [-1, 1]) shoji(c, d * 49, -30, 22, 28, lit, 4, 4); box(c, -14, -62, 28, 39, 1, lit ? '#e39a4a' : '#3a2c2c', INK, 1.4);
        Art.kawara(c, X + 20, X * 0.5, -140, -66, ['#4c4650', '#302c36', '#746d7a']); for (const d of [-1, 1]) smooth(c, [d * X * 0.5, -142, d * (X * 0.5 + 12), -160, d * (X * 0.5 + 5), -140], GOLD, INK, 1.3);
        for (let i = 0; i < 3; i++) box(c, -17 - i * 2, -18 + i * 6.6, 34 + i * 4, 7, 1, '#8f8a86', INK, 1.2);
        ell(c, 0, -76, 9, 9.6, '#c43c30', INK, 1.5); limb(c, 0, -74, 0, -66, 2.4, '#d8564a'); for (const d of [-1, 1]) { ell(c, d * 3.6, -78, 1.6, 1.5, '#fff3d0', INK, 0.7); line(c, [d * 1.6, -81.6, d * 6.4, -83], '#f3efe6', 1.8); Art.chochin(c, d * 30, -56, 1, '#b8382e', lit); }
    }
    function elfHouse(c, v, lit) { // grown, not built
        const X = 74, r = rng(v * 7 + 1), leaves = [['#8fbf6a', '#5f9150', '#b8dc8e'], ['#6fae63', '#467c48', '#9fd487'], ['#e0a94c', '#b8783a', '#f3cf7c'], ['#d9e6e4', '#a9c0c4', '#ffffff']][Art.season]; ground(c, X * 0.9);
        smooth(c, [-58, 2, -46, -40, -42, -84, 42, -84, 46, -40, 60, 2, 30, -4, 0, 3, -30, -4], '#c9b394', INK, 1.9); for (let i = 0; i < 9; i++) { const x = -38 + i * 9.4; line(c, [x * 1.16, -2, x, -40, x * 0.94, -78], 'rgba(112,84,60,0.42)', 1.4); }
        for (const [x, y, a, b] of [[-46, -84, 36, 26], [46, -86, 37, 26], [-22, -112, 38, 28], [24, -114, 38, 28], [0, -92, 46, 24]]) { ell(c, x, y, a, b, leaves[1], INK, 1.8); ell(c, x - 2, y - 4, a * 0.86, b * 0.76, leaves[0]); ell(c, x - 7, y - 9, a * 0.5, b * 0.38, leaves[2]); }
        for (let i = 0; i < 34; i++) leaf(c, (r() - 0.5) * 150, -76 - r() * 58, 9, 2.6, r() * 6, leaves[i % 3]);
        c.beginPath(); c.moveTo(-14, 0); c.lineTo(-14, -28); c.quadraticCurveTo(-12, -46, 0, -58); c.quadraticCurveTo(12, -46, 14, -28); c.lineTo(14, 0); c.closePath(); c.fillStyle = '#6f8f76'; c.fill(); c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); c.strokeStyle = '#efe5cc'; c.lineWidth = 2.6; c.stroke(); line(c, [0, -54, 0, -2], '#48644f', 1.3); smooth(c, [-6, -10, -4, -24, 0, -34, 4, -24, 6, -10], null, '#dfe9c8', 1.4); ell(c, 5, -22, 1.7, 1.7, GOLD, INK, 0.8);
        for (const d of [-1, 1]) { const x = d * 31; ell(c, x, -46, 8, 11, lit ? '#ffe6a0' : '#bfe3e6', INK, 1.6); line(c, [x, -57, x, -35], '#efe5cc', 1.3); line(c, [d * 48, -76, d * 52, -50], '#7a5b43', 1); ell(c, d * 52, -45, 4.4, 5.6, lit ? '#fff0b0' : '#dfe9c8', INK, 1.2); }
        for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { ell(c, d * (22 + i * 9), -3 - (i % 2) * 2, 3, 2.6, '#6fa04a'); ell(c, d * (22 + i * 9), -6 - (i % 2) * 2, 1.9, 1.8, i % 2 ? '#cfa6e0' : '#fff6e4'); }
    }
    function kitsuneHouse(c, v, lit) { // a shrine with its gate in front
        const X = 70; ground(c, X);
        box(c, -X, -58, X * 2, 58, 1, vgrad(c, -58, 0, '#f7f0e0', '#dccdb0'), INK, 1.6); for (const x of [-X + 3, -30, 30, X - 3]) box(c, x - 3, -58, 6, 58, 0.8, '#c8453a', INK, 1.1); box(c, -X - 3, -7, X * 2 + 6, 7, 1.4, '#9a948f', INK, 1.3);
        for (const d of [-1, 1]) shoji(c, d * 49, -14, 24, 30, lit, 4, 4); box(c, -13, -44, 26, 44, 1, lit ? '#f0bd6c' : '#4a3634', INK, 1.4);
        thatch(c, X + 16, X * 0.6, -138, -56, v + 3);
        // Torii.
        for (const d of [-1, 1]) { limb(c, d * 25, -62, d * 27, 2, 6, '#c8453a'); box(c, d * 27 - 5, -4, 10, 7, 1.4, '#3a3036', INK, 1.2); }
        box(c, -31, -56, 62, 6, 1, '#c8453a', INK, 1.4); smooth(c, [-40, -72, 0, -67, 40, -72, 38, -63, 0, -59, -38, -63], '#c8453a', INK, 1.6); smooth(c, [-42, -77, 0, -71.4, 42, -77, 40, -71, 0, -66, -40, -71], '#3a3036', INK, 1.4); box(c, -5, -66, 10, 13, 1, '#3a3036', GOLD, 1.3);
        // Two foxes of white stone.
        for (const d of [-1, 1]) { const x = d * 45; box(c, x - 8, -9, 16, 9, 1.4, '#8f8a86', INK, 1.3); smooth(c, [x - 6, -9, x - 6, -18, x - 1, -24, x + 5, -18, x + 6, -9], '#f6f1e6', INK, 1.3); ell(c, x - d * 1.6, -27, 5, 4.6, '#f6f1e6', INK, 1.2); for (const k of [-3.4, 2.6]) poly(c, [x - d * 1.6 + k - 1.6, -30, x - d * 1.6 + k, -36, x - d * 1.6 + k + 2, -30], '#f6f1e6', INK, 1.1); line(c, [x - 4, -21, x + 4, -20.4], '#c8453a', 2.4); }
    }
    const FOLK_HOME = { 1: [dwarfHall, tenguLodge], 2: [elfHouse, kitsuneHouse] };
    // folkHome: kind is 1 for the mountain people and 2 for those of the forest.
    const folkHome = (c, kind, v, sd, lit) => FOLK_HOME[kind][sd](c, v, lit);

    const olderHome = Art.home, olderClan = Art.clanHome, olderInside = Art.inside;
    const home = (c, level, w, h, v, sd, lit) => (level === 5 ? stoneHouse(c, w, h, v, sd, lit) : level > 5 ? castle(c, w, h, v, sd, lit) : olderHome(c, level, w, h, v, sd, lit));
    const clanHome = (c, era, v, sd, lit) => (era < 4 ? olderClan(c, era, v, sd, lit) : sd ? yashiki(c, v, lit) : longhouse(c, v, lit));
    function inside(c, level, w, h, v, sd, front) {
        olderInside(c, Math.min(level, 4), w, h, v, sd, front);
        if (level < 5) return;
        const X = w * 16, H = h * T, tone = level > 5 ? '#b7b0a9' : '#a8a19b';
        if (front) { for (const d of [-1, 1]) blocks(c, d > 0 ? 16 : -X, -31, X - 16, 31, tone, v, 9); return; }
        for (const d of [-1, 1]) blocks(c, d > 0 ? X - 31 : -X, -H - 14, 31, H - 14, tone, v, 9);
        blocks(c, -X, -H - 26, X * 2, 16, tone, v + 5, 8);
        if (level < 6) return;
        const color = ['#a8433a', '#35538a', '#4f7a45', '#7a4d8a'][v % 4];
        for (const x of [-X * 0.55, X * 0.55]) { smooth(c, [x - 11, -H - 8, x + 11, -H - 8, x + 11, -H + 18, x, -H + 27, x - 11, -H + 18], color, INK, 1.4); ell(c, x, -H + 5, 5, 5, GOLD, INK, 1); }
        c.fillStyle = color; c.fillRect(-17, -H + T + 2, 34, H - T - 32); for (const d of [-1, 1]) line(c, [d * 14, -H + T + 2, d * 14, -30], GOLD, 2);
    }

    // =====================================================================
    // Dragons (facing right). t is a running phase.
    // =====================================================================
    function dragon(c, t, moving) {
        const s = moving ? Math.sin(t) : 0, flap = Math.sin(t * 0.6) * 14, f = '#9c3b33', lo = '#6f2a2c', hi = '#e2b06a';
        shadow(c, 62, 14, 0, 0);
        const wing = (dx, col, k) => { c.save(); c.translate(dx, 0); smooth(c, [-4, -52, -16, -92 - flap * k, -40, -112 - flap * k, -66, -96 - flap * 0.6 * k, -58, -84, -46, -82, -44, -68, -30, -70, -24, -54, -12, -46], col, INK, 1.9); for (const [x, y] of [[-66, -96], [-52, -80], [-32, -66]]) line(c, [-8, -52, x, y - flap * 0.6 * k], shade(col, 0.72), 1.8); c.restore(); };
        wing(16, lo, 0.8);
        // Tail.
        line(c, [-34, -28, -62, -20, -84, -24, -98, -40 + Math.sin(t * 0.5) * 5], INK, 15); line(c, [-34, -28, -62, -20, -84, -24, -98, -40 + Math.sin(t * 0.5) * 5], f, 12); poly(c, [-94, -36, -112, -56 + Math.sin(t * 0.5) * 5, -90, -52], lo, INK, 1.5);
        for (const [x, k, col] of [[-22, -1, lo], [28, 1, lo], [-32, 1, f], [18, -1, f]]) { const u = hoof(t, moving, k); limb(c, x, -26, x + s * k * 8, -6 - u, 11, col); smooth(c, [x + s * k * 8 - 7, -u, x + s * k * 8 - 6, -8 - u, x + s * k * 8 + 6, -8 - u, x + s * k * 8 + 12, -u], col, INK, 1.4); for (const d of [2, 6, 10]) ell(c, x + s * k * 8 + d, -1.4 - u, 1.7, 1.3, '#f4ead2', INK, 0.7); }
        smooth(c, [-46, -34, -28, -54, 6, -58, 34, -50, 40, -30, 20, -16, -20, -15, -40, -22], f, INK, 2); smooth(c, [-28, -20, 0, -26, 32, -32, 34, -24, 14, -16, -16, -15], hi); for (const x of [-18, -6, 6, 18]) line(c, [x, -17, x + 3, -26], shade(hi, 0.76), 1.4);
        for (let x = -40, i = 0; x < 28; x += 11, i++) poly(c, [x, -46 - Math.sin((x + 46) / 26) * 9, x + 5, -60 - Math.sin((x + 46) / 26) * 9, x + 11, -48 - Math.sin((x + 52) / 26) * 9], lo, INK, 1.2);
        // Neck and head.
        line(c, [30, -40, 48, -60, 50, -82, 62, -94], INK, 22); line(c, [30, -40, 48, -60, 50, -82, 62, -94], f, 18.6); line(c, [38, -38, 55, -58, 57, -80], hi, 6);
        wing(0, '#b54c3f', 1);
        for (const [x, y] of [[36, -58], [40, -72], [42, -86]]) poly(c, [x + 2, y + 6, x - 7, y - 4, x + 5, y - 5], lo, INK, 1.1);
        for (const d of [0, 7]) { line(c, [54 + d, -100, 44 + d, -112, 32 + d, -114], INK, 6); line(c, [54 + d, -100, 44 + d, -112, 32 + d, -114], '#f0e2c0', 3.4); }
        smooth(c, [48, -100, 60, -108, 74, -104, 90, -96, 98, -88, 92, -82, 72, -82, 56, -80, 47, -88], f, INK, 1.9); smooth(c, [70, -83, 92, -83, 88, -76, 72, -75], lo, INK, 1.4); for (const x of [75, 81, 87]) poly(c, [x, -84, x + 2, -78.6, x + 4, -84], '#fff', INK, 0.7);
        ell(c, 93, -91, 1.7, 1.4, INK); ell(c, 71, -96, 4, 3.4, '#ffd34d', INK, 1.3); ell(c, 72, -96, 1.2, 2.8, INK); line(c, [64, -102, 77, -99], INK, 2.4);
    }
    function ryu(c, t, moving) {
        const f = '#3f8a7c', lo = '#2a5f5a', hi = '#e9dfae', n = 26, P = [];
        shadow(c, 66, 11, 0, 0);
        for (let i = 0; i <= n; i++) { const k = i / n; P.push([-86 + k * 138, -34 - k * 26 + Math.sin(k * 9.4 - t * 0.9) * (17 - k * 7), 4 + Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.62) * 9.4]); }
        const flat = P.flatMap(([x, y]) => [x, y]);
        const leg = (i, col) => { const [x, y] = P[i], k = Math.sin(t * 0.9 + i) * 4; limb(c, x, y + 4, x - 5 + k, y + 19, 6, col); limb(c, x - 5 + k, y + 19, x + 5 + k, y + 28, 4.6, col); for (const d of [-3, 1, 5]) line(c, [x + 5 + k, y + 28, x + 6 + k + d, y + 34], '#f4ead2', 2); };
        leg(9, lo); leg(19, lo);
        for (let i = 1; i <= n; i++) { const [x, y, r] = P[i - 1], [x1, y1] = P[i]; if (i % 2) { const a = Math.atan2(y1 - y, x1 - x); c.save(); c.translate(x, y); c.rotate(a); poly(c, [-4, -r + 1, -8, -r - 9, 5, -r + 1], '#d9713c', INK, 1.1); c.restore(); } }
        for (const [x, y, r] of P) ell(c, x, y, r + 1.4, r + 1.4, INK); for (const [x, y, r] of P) ell(c, x, y, r, r, f);
        P.forEach(([x, y, r], i) => { ell(c, x + 1, y + r * 0.46, r * 0.72, r * 0.5, hi); if (i % 2) line(c, [x - r * 0.4, y - r * 0.6, x, y - r * 0.15, x + r * 0.5, y - r * 0.5], lo, 1.2); });
        smooth(c, [flat[0] + 4, flat[1] - 3, flat[0] - 14, flat[1] - 12, flat[0] - 22, flat[1] - 2, flat[0] - 13, flat[1] + 8, flat[0] + 4, flat[1] + 3], '#d9713c', INK, 1.4); leg(7, f); leg(17, f);
        c.translate(P[n][0] + 2, P[n][1] - 4);
        smooth(c, [-8, -14, -26, -22, -20, -8, -32, -2, -18, 4, -20, 16, -4, 12], '#d9713c', INK, 1.5);
        for (const d of [0, 7]) { for (const [col, w] of [[INK, 5], ['#e9dfc4', 2.8]]) { line(c, [d - 2, -12, d - 10, -26, d - 20, -33], col, w); line(c, [d - 8, -22, d - 4, -33], col, w); } }
        smooth(c, [-12, -8, 0, -16, 14, -13, 30, -7, 36, 1, 30, 8, 10, 9, -8, 11, -13, 3], f, INK, 1.9); smooth(c, [8, 8, 30, 8, 25, 15, 8, 15, 0, 11], lo, INK, 1.4); for (const x of [13, 19, 25]) poly(c, [x, 7, x + 2, 12, x + 4, 7], '#fff', INK, 0.7);
        const k = Math.sin(t * 0.7) * 5; for (const [a, b, d, e] of [[30, 1, 48, -12 + k], [28, 5, 44, 18 - k]]) { c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(a + 14, b + (e > 0 ? 12 : 4), d, e); c.strokeStyle = INK; c.lineWidth = 2.8; c.stroke(); c.strokeStyle = '#f0d9a0'; c.lineWidth = 1.4; c.stroke(); }
        ell(c, 31, -1, 1.7, 1.4, INK); ell(c, 11, -6, 4.2, 3.5, '#ffd34d', INK, 1.3); ell(c, 12, -6, 1.2, 2.8, INK); line(c, [4, -13, 18, -9], '#f4ead2', 2.6);
    }
    function fireball(c, t) { const k = Math.sin(t * 30) * 1.6; smooth(c, [-22 + k, 0, -10, -6, 4, -8, 10, 0, 4, 8, -10, 6], 'rgba(226,90,40,0.9)'); smooth(c, [-14, 0 + k * 0.5, -4, -4.6, 5, -5, 8, 0, 5, 5, -4, 4.6], '#f8b844'); ell(c, 3, 0, 3.6, 3.2, '#fff0b0'); }
    Object.assign(Art.MOBS, { 21: dragon, 22: ryu }); Object.assign(Art.MOB_TOP, { 21: 122, 22: 108 });

    // =====================================================================
    // To travel
    // =====================================================================
    function steed(c, t, moving) {
        Art.MOUNTS[1](c, t, moving);
        const cloth = Art.side ? '#35466e' : '#7a4d8a'; smooth(c, [-12, -30, 8, -30, 11, -14, 5, -10, -4, -13, -13, -11], cloth, INK, 1.3); line(c, [-12, -14, -4, -15, 4, -12, 10, -16], GOLD, 1.8);
        smooth(c, [-8, -31, -6, -36, -1, -32, 5, -36, 7, -30, 0, -28], '#8a5a3a', INK, 1.4); line(c, [0, -28, 1, -16], '#5f4030', 1.6); ell(c, 1, -14.6, 2.6, 2, null, '#dfe3ea', 1.4); line(c, [22, -35, 14, -31, 5, -31], '#5f4030', 1.6); line(c, [25, -44, 23, -33], GOLD, 1.8);
    }
    function ship(c, t) {
        const y = Math.sin(t * 0.8) * 1.5, east = Art.side; ell(c, 0, 5, 74, 14, 'rgba(18,40,56,0.35)'); c.translate(0, y);
        limb(c, 0, -10, 0, -112, 4, '#6b4c3f');
        if (east) { box(c, -34, -106, 68, 62, 1, '#efe5cc', INK, 1.8); for (const x of [-20, -7, 7, 20]) line(c, [x, -105, x, -45], 'rgba(120,96,70,0.4)', 1.4); ell(c, 0, -76, 14, 14, '#a8433a', INK, 1.4); poly(c, [0, -86, 8, -71, -8, -71], '#efe5cc'); }
        else { smooth(c, [-36, -106, 0, -103, 36, -106, 41, -74, 34, -44, 0, -50, -34, -44, -40, -74], '#efe5cc', INK, 1.8); for (const x of [-25, -3, 19]) smooth(c, [x, -104, x + 11, -104, x + 13, -74, x + 9, -47, x, -48, x + 1, -74], '#b5493c'); }
        limb(c, -40, -106, 40, -106, 2.6, '#8d5c36'); banner(c, 0, -110, 14, east ? '#35466e' : '#b5493c');
        if (east) { box(c, -62, -36, 28, 24, 1, '#a4826a', INK, 1.6); c.save(); c.translate(-48, 0); Art.kawara(c, 21, 12, -56, -38, ['#46566f', '#2e3b50', '#6b7d98']); c.restore(); }
        smooth(c, east ? [-72, -36, -62, -13, 40, -13, 66, -34, 72, -32, 56, 8, -52, 10, -68, -6] : [-74, -40, -58, -14, -20, -8, 30, -8, 58, -15, 74, -40, 64, -4, 40, 9, -36, 10, -64, -4], '#8c6242', INK, 2);
        line(c, [-62, -7, -20, -1, 30, -1, 62, -9], '#b98a5e', 2.4); line(c, [-56, 1, -20, 5, 32, 5, 54, 0], '#6b4832', 1.6);
        if (!east) {
            line(c, [70, -34, 78, -52, 76, -64, 86, -68], INK, 8); line(c, [70, -34, 78, -52, 76, -64, 86, -68], '#8c6242', 5); ell(c, 80, -66, 1.2, 1.2, INK); poly(c, [74, -64, 70, -74, 80, -69], '#8c6242', INK, 1.2); line(c, [-70, -34, -78, -50, -72, -60, -66, -54], INK, 7); line(c, [-70, -34, -78, -50, -72, -60, -66, -54], '#8c6242', 4);
            for (let i = 0; i < 6; i++) { const x = -45 + i * 18; ell(c, x, -9, 7, 7, ['#a8433a', '#efe5cc', '#35538a'][i % 3], INK, 1.4); ell(c, x, -9, 2.2, 2.2, '#c9ced8', INK, 0.9); }
        } else for (let i = 0; i < 6; i++) box(c, -42 + i * 16, -11, 9, 7, 1, '#4b3934', INK, 1);
    }
    Object.assign(Art.MOUNTS, { 6: ship, 7: steed }); Object.assign(Art.SEAT, { 6: 8, 7: Art.SEAT[1] + 2 });

    // =====================================================================
    // Icons, in a 32×32 box centered on the origin
    // =====================================================================
    ORES[135] = ['#66768a', '#b2c0d0', '#f4f9ff']; ORES[150] = ['#7d78b8', '#c0c0f0', '#ffffff'];
    const METAL = { mail: ['#97a4b2', '#6b7886', '#dbe4ec'], moon: ['#a9a8dc', '#726fae', '#eeedff'], plates: ['#3a3f52', '#23263a', '#5f6784'], moonPlates: ['#6d6bb0', '#4a4886', '#a9a7e6'] };
    function vest(c, m, accent) { smooth(c, [-6, -11, 6, -11, 13, -8, 12, 0, 8, 0, 9, 12, -9, 12, -8, 0, -12, 0, -13, -8], m[0], INK, 1.7); for (let y = -5; y < 11; y += 4) { line(c, [-8, y, 8, y], m[1], 1.2); for (let x = -6; x <= 6; x += 4) line(c, [x, y, x, y + 2.6], accent, 1.2); } for (const d of [-1, 1]) ell(c, d * 10, -8, 4, 3.4, m[2], INK, 1.2); }
    const cheese = (c) => { poly(c, [-13, 3, 8, -10, 13, 2, 13, 10, -13, 11], '#f0c65a', INK, 1.6); poly(c, [-13, 3, 8, -10, 13, 2], '#fbe08c', INK, 1.2); for (const [x, y, r] of [[-6, 7, 2.2], [3, 6, 2.6], [9, 8, 1.6]]) ell(c, x, y, r, r * 0.9, '#cf9c38'); };
    const coin = (c, x, y, r) => { ell(c, x, y + 1.6, r, r * 0.92, '#b07c24', INK, 1.3); ell(c, x, y, r, r * 0.92, '#f3cf6a', INK, 1.3); ell(c, x, y, r * 0.62, r * 0.56, null, '#c08a26', 1.2); };
    Object.assign(ICONS, {
        134: (c) => { for (const [x, y] of [[-13, 1], [0, 1], [-7, -10]]) { box(c, x, y, 13, 10.6, 2, '#b7b0a9', INK, 1.5); line(c, [x + 2.6, y + 2.8, x + 9, y + 2.8], '#e2ddd6', 1.6); } },
        135: (c) => ingot(c, 135), 136: heldTool('pickaxe', 'steel'), 137: heldTool('axe', 'steel'), 138: heldTool('blade', 'steel'),
        139: (c) => vest(c, METAL.mail, '#a8433a'), 140: (c) => fit(c, 0.27, 13, () => { mill(c, 0); millTurns(c, 0.5, 0); }),
        141: (c) => { smooth(c, [-9, -8, 9, -8, 12, 6, 8, 13, -8, 13, -12, 6], '#e9dfc8', INK, 1.6); smooth(c, [-9, -8, -4, -13, 0, -10, 5, -13, 9, -8, 0, -5], '#fffaf0', INK, 1.4); leaf(c, 0, 9, 11, 3, 0, '#d9a94c', '#a87c30'); for (const d of [-1, 1]) leaf(c, 0, 8, 8, 2.6, d * 0.7, '#d9a94c', '#a87c30'); },
        142: (c) => { coin(c, -5, 6, 7.6); coin(c, 6, 7, 7); coin(c, 0, -4, 8); }, 143: cheese,
        144: (c) => { ell(c, 0, 8, 15, 5.4, '#d8d3da', INK, 1.5); smooth(c, [-9, 6, -8, -3, 0, -8, 8, -4, 10, 5, 0, 8], '#b8692f', INK, 1.5); smooth(c, [-5, 0, 0, -5, 5, -3, 1, 0], '#e2a05a'); limb(c, 8, 1, 14, -5, 2.6, '#f7efdc'); ell(c, -10, 6, 3.4, 3.2, '#c8453a', INK, 1.1); ell(c, 4, 7.6, 3, 2.4, '#8cb45e', INK, 1); line(c, [-4, -11, -2, -14, -4, -16.4], '#fff', 1.6); line(c, [3, -11, 5, -14, 3, -16.4], '#fff', 1.6); },
        145: (c) => fit(c, 0.2, 11, () => ship(c, 0)), 146: (c) => fit(c, 0.52, 13, () => steed(c, 0, false)),
        147: (c) => { smooth(c, [-5, -9, 0, -14, 5, -9, 11, 10, 4, 13, 0, 11, -4, 13, -11, 10], '#34364a', INK, 1.6); ell(c, 0, -7, 4, 4.4, '#191922', INK, 1.1); line(c, [-3, -1, -5, 10], '#565a78', 1.5); line(c, [3, -1, 5, 10], '#565a78', 1.5); ell(c, 0, -1, 1.8, 1.8, GOLD, INK, 0.8); },
        148: (c) => { c.save(); c.translate(-6, 5); c.rotate(-0.8); c.scale(0.72, 0.72); Art.kit.tool(c, 'longbow'); c.restore(); },
        149: (c) => { smooth(c, [-3, -7, 3, -7, 10, 5, 7, 13, -7, 13, -10, 5], 'rgba(230,244,250,0.85)', INK, 1.6); smooth(c, [-7, 2, 0, 0, 7, 2, 8.6, 6, 6, 11.4, -6, 11.4, -8.6, 6], '#e0608a'); box(c, -3.2, -13, 6.4, 6.4, 1, '#cfe4ea', INK, 1.3); box(c, -2.4, -16, 4.8, 4, 1, '#a4754c', INK, 1.1); for (const [x, y] of [[-3, 6], [2, 8], [3, 4]]) ell(c, x, y, 1.2, 1.2, '#ffd3e2'); line(c, [-6, 3, -7, 7], '#fff', 1.6); },
        150: (c) => { ingot(c, 150); for (const [x, y] of [[-10, -9], [10, -6]]) { line(c, [x - 3, y, x + 3, y], '#fff', 1.4); line(c, [x, y - 3, x, y + 3], '#fff', 1.4); } }, 151: heldTool('blade', 'moon'), 152: heldTool('pickaxe', 'moon'), 153: (c) => vest(c, METAL.moon, GOLD),
        154: (c) => { for (const [x, y, k] of [[-5, 3, 1], [6, 5, 0.8], [1, -6, 0.9]]) { smooth(c, [x - 7 * k, y - 5 * k, x, y - 8 * k, x + 7 * k, y - 5 * k, x + 4 * k, y + 5 * k, x, y + 9 * k, x - 4 * k, y + 5 * k], '#a8433a', INK, 1.5); line(c, [x, y - 6 * k, x, y + 6 * k], '#d9785e', 1.4); } },
        155: (c) => fit(c, 0.56, 13, () => lantern(c, 0)),
        156: (c) => { ell(c, 0, 7, 14, 5.6, '#a86c3a', INK, 1.5); smooth(c, [-13, 5, -10, -3, 0, -7, 10, -3, 13, 5, 0, 9], '#e0a45a', INK, 1.5); for (const x of [-6, 0, 6]) line(c, [x - 1.6, 0, x + 1.6, -3], '#8a5226', 1.7); line(c, [-1, -11, 1, -14, -1, -16.4], '#fff', 1.6); },
        904: (c) => fit(c, 0.1, 12, () => stoneHouse(c, 9, 8, 0, 0, false)), 905: (c) => fit(c, 0.077, 13, () => castle(c, 11, 10, 0, 0, false)),
    });
    Object.assign(Art.KNOW_ICON, { 60: 134, 61: 135, 62: 139, 63: 140, 64: 142, 65: 143, 66: 145, 67: 904, 68: 905, 69: 146, 70: 147, 71: 148, 72: 149, 73: 150 });
    for (let k = 60; k <= 73; k++) ICONS[500 + k] = (c) => Art.book(c, '#7a3f4a', Art.KNOW_ICON[k]);

    Object.assign(Art, { rampart, lantern, mill, millTurns, stoneHouse, castle, home, clanHome, inside, folkHome, fireball, METAL });
})();
