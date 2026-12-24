// Mines and languages: the caves, their walls, ladders and entrances, what
// lightning leaves behind, and the new things to carry. Adds to Art, from
// art.js.
(() => {
    'use strict';

    const { TAU, INK, hash, ell, box, poly, smooth, line, shadow, heldTool, ORES, ICONS, WORN } = Art.kit;
    const WOOD = '#8a5a3c', DARK = '#5f3d2c', PIT = '#17131d';

    // wall is rock nobody digs through: its top, and the side facing us when
    // the tile below it is open.
    function wall(c, v) {
        const open = v < 8;
        box(c, -16.5, -52, 33, open ? 34 : 53, 0, '#2b2733');
        for (let i = 0; i < 4; i++) { const x = hash(v, i, 71) * 26 - 13, y = -48 + hash(v, i, 72) * 24; line(c, [x - 5, y, x, y - 2, x + 5, y + 1], '#383341', 1.6); }
        if (!open) return;
        box(c, -16.5, -20, 33, 21, 0, '#534c5a');
        for (let i = 0; i < 3; i++) { const x = -14 + i * 10, h = hash(v, i, 73) * 5; smooth(c, [x, -17 + h, x + 5, -19 + h, x + 9, -15 + h, x + 8, -4 + h, x + 2, -2 + h, x - 1, -8 + h], ['#6a6371', '#5f5866', '#736b79'][i]); }
        line(c, [-16.5, -20, 16.5, -20], '#7d7583', 1.8); line(c, [-16.5, 0.4, 16.5, 0.4], INK, 1.6);
    }
    // face is rock that can be dug, with ore of a kind showing or none.
    function face(c, v, kind) {
        const open = v < 8, left = !(v & 1), right = !(v & 2), top = !(v & 4), low = open ? -17 : 1;
        box(c, -16.5, -47, 33, low + 47, 0, '#7a707e');
        for (let i = 0; i < 4; i++) { const x = hash(v, i, 74) * 24 - 12, y = -42 + hash(v, i, 75) * 20, s = 4 + hash(v, i, 76) * 4; smooth(c, [x - s, y, x - s * 0.3, y - s * 0.6, x + s, y - s * 0.3, x + s * 0.8, y + s * 0.5, x - s * 0.4, y + s * 0.6], i % 2 ? '#8a808d' : '#6c6270'); }
        if (open) {
            box(c, -16.5, -17, 33, 18, 0, '#5b525f');
            for (let i = 0; i < 3; i++) { const x = -15 + i * 10.4, h = hash(v, i, 77) * 4; smooth(c, [x, -14 + h, x + 5, -16 + h, x + 10, -13 + h, x + 9, -3 + h * 0.5, x + 2, -1, x, -7 + h], ['#6f6573', '#665c6a', '#776d7b'][i]); }
            line(c, [-16.5, -17, 16.5, -17], '#a197a4', 1.8); line(c, [-16.5, 0.6, 16.5, 0.6], INK, 1.8);
        }
        if (top) { line(c, [-16.5, -46.4, 16.5, -46.4], INK, 1.8); line(c, [-16, -44.6, 16, -44.6], '#a197a4', 1.2); }
        if (left) line(c, [-16, -47, -16, 1], INK, 1.8);
        if (right) line(c, [16, -47, 16, 1], INK, 1.8);
        const col = ORES[kind];
        if (!col) return;
        for (const [x, y, s] of [[-7, -36, 4.6], [6, -30, 5.4], [-2, -24, 3.4], [9, -41, 3], ...(open ? [[-8, -8, 4.4], [4, -10, 5], [10, -4, 3]] : [])]) {
            poly(c, [x - s, y + s * 0.3, x - s * 0.5, y - s * 0.8, x + s * 0.6, y - s * 0.9, x + s, y + s * 0.2, x + s * 0.2, y + s * 0.9], col[1], INK, 1.3); poly(c, [x - s * 0.5, y - s * 0.6, x + s * 0.4, y - s * 0.7, x, y], col[2]); poly(c, [x + s * 0.8, y + s * 0.1, x + s * 0.2, y + s * 0.7, x, y], col[0]);
        }
    }
    function rungs(c, x, top, low) {
        for (const d of [-6, 6]) { line(c, [x + d, top, x + d, low], INK, 5); line(c, [x + d, top, x + d, low], WOOD, 2.6); }
        for (let y = top + 5; y < low - 1; y += 7) { line(c, [x - 6, y, x + 6, y], INK, 4.4); line(c, [x - 6, y, x + 6, y], '#a8744c', 2); }
    }
    function ladderUp(c) {
        const g = c.createLinearGradient(0, -78, 0, 0); g.addColorStop(0, 'rgba(255,240,190,0)'); g.addColorStop(1, 'rgba(255,240,190,0.3)');
        poly(c, [-9, -78, 9, -78, 20, 2, -20, 2], g); ell(c, 0, 0, 17, 5.4, 'rgba(255,240,190,0.35)'); rungs(c, 0, -62, 1);
    }
    function ladderDown(c) { ell(c, 0, -9, 17, 11, '#6d6672', INK, 1.8); ell(c, 0, -8, 13, 8, PIT); rungs(c, 0, -26, -4); ell(c, 0, -1.6, 12, 2, '#6d6672'); }
    // entrance is a hillock with a timbered mouth.
    function entrance(c) {
        shadow(c, 30, 8, 0, -1);
        smooth(c, [-31, 1, -30, -20, -19, -41, 1, -49, 20, -40, 30, -19, 31, 1, 0, 3], '#77717b', INK, 2);
        smooth(c, [-24, -20, -15, -38, 1, -45, 9, -41, -6, -34, -16, -18], '#a09aa2'); smooth(c, [-12, -43, 2, -51, 17, -43, 9, -41, 0, -43], '#7f9f58', '#577a3f', 1);
        poly(c, [-14, 1, -14, -27, 14, -27, 14, 1], PIT, INK, 1.4); poly(c, [-14, 1, -9, -6, 9, -6, 14, 1], '#2f2833');
        for (const x of [-15, 15]) { line(c, [x, 2, x, -29], INK, 7.6); line(c, [x, 1, x, -28], WOOD, 4.6); }
        line(c, [-21, -29, 21, -29], INK, 9); line(c, [-20, -29, 20, -29], WOOD, 6); line(c, [-19, -30.6, 19, -30.6], '#b9825a', 1.6);
        line(c, [9, -25, 9, -19], INK, 1.2); box(c, 6, -19, 6, 8, 1.6, '#ffd77a', INK, 1.2);
    }

    // --- Moments ---
    function burn(c, k) {
        const t = k * 2.2, size = Math.min(1, k * 6) * (1 - Math.max(0, k - 0.7) / 0.3);
        if (size > 0.03) for (const [x, y, s] of [[-11, 5, 1], [10, 7, 1.1], [0, -8, 1.7]]) { c.save(); c.translate(x, y); Art.flame(c, t + x, s * size); c.restore(); }
        Art.smoke(c, t * 2, -30, 2.4);
    }
    function zap(c, k) {
        c.globalAlpha = 1 - k;
        for (let i = 0; i < 7; i++) {
            const a = i * TAU / 7 + Math.floor(k * 9), r = 15 + hash(i, k * 9 | 0, 81) * 13, x = Math.cos(a), y = Math.sin(a) * 0.8, b = hash(i, k * 9 | 0, 82) * 8 - 4;
            const p = [x * 7, -14 + y * 7, x * r * 0.6 - y * b, -14 + y * r * 0.6 + x * b, x * r, -14 + y * r];
            line(c, p, 'rgba(150,180,255,0.7)', 5); line(c, p, '#fffbe2', 1.8);
        }
    }
    function fall(c, k) {
        for (let i = 0; i < 8; i++) {
            const x = hash(i, 1, 83) * 56 - 28, z = hash(i, 2, 83) * 24 - 10, d = Math.min(1, Math.max(0, k * 2.4 - hash(i, 3, 83) * 0.8)), s = 3 + hash(i, 4, 83) * 4;
            if (d <= 0 || k > 0.92) continue;
            const y = z - 120 * (1 - d * d); smooth(c, [x - s, y, x - s * 0.4, y - s, x + s, y - s * 0.6, x + s, y + s * 0.6, x, y + s], '#8f8b95', INK, 1.4);
        }
        if (k > 0.35) { c.globalAlpha = 0.5 * (1 - k); for (let i = 0; i < 5; i++) ell(c, i * 13 - 26, 4, 9 + k * 10, 5 + k * 6, '#b9b1a8'); }
    }

    // --- Things to carry ---
    WORN.tools.diamondpick = (c) => {
        line(c, [-13, 0, 17, 0], INK, 5.4); line(c, [-12, 0, 16, 0], WOOD, 3);
        smooth(c, [12, -15, 18, -8, 20, 0, 18, 8, 12, 15, 14, 7, 15, 0, 14, -7], '#a5eef4', INK, 1.6); line(c, [16, -7, 17.6, 0, 16, 7], '#ffffff', 1.4); box(c, 11, -3.6, 7, 7.2, 1.4, '#a4a9b5', INK, 1.2);
    };
    // primer is a book with a word of that tongue on it.
    const primer = (color, letter) => (c) => {
        Art.book(c, color);
        box(c, -5.4, -10.4, 13, 13, 2, '#fbf3dc', INK, 1.2); c.save(); c.translate(1, -3.6); c.rotate(-0.1);
        c.fillStyle = INK; c.font = '700 11px "Noto Serif", Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(letter, 0, 0.6); c.restore();
    };
    Object.assign(ICONS, {
        205: (c) => { c.save(); c.translate(0, 13); c.scale(0.5, 0.5); entrance(c); c.restore(); },
        206: ICONS[51], 207: heldTool('diamondpick'), 208: primer('#35538a', 'ᚱ'), 209: primer('#a33d33', 'あ'),
    });
    Art.KNOW_ICON[134] = 205;
    ICONS[634] = (c) => Art.book(c, '#7a5236', 205);

    Object.assign(Art, { caveWall: wall, caveFace: face, ladderUp, ladderDown, mineEntrance: entrance, burn, zap, rockfall: fall });
})();
