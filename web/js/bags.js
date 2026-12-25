// What people carry things in: the leather pouch and the packs, on people's
// backs and as icons. Adds to Art, from art.js.
(() => {
    'use strict';

    const { INK, ell, box, poly, smooth, line, shade, ICONS, WORN } = Art.kit;
    const BUCKLE = '#d9b04e', STEEL = '#c3ccd6';
    // By size, from 1: cloth, flap, half width, top and bottom from the waist.
    const PACKS = [null,
        { cloth: '#c49a62', flap: '#8f5f3c', w: 5.6, top: -22, end: -11 },
        { cloth: '#a8683f', flap: '#6f4630', w: 6.8, top: -23.4, end: -8.4 },
        { cloth: '#6f8052', flap: '#7a4f34', w: 8, top: -25, end: -7, roll: '#c98a4e' },
        { cloth: '#3f7280', flap: '#2f5562', w: 9, top: -26.5, end: -6, roll: '#d9713f', frame: true },
    ];

    // pack as seen from behind.
    function whole(c, n) {
        const p = PACKS[n], { w, top, end } = p, h = end - top, mid = top + h * 0.46;
        if (p.frame) for (const d of [-1, 1]) { line(c, [d * (w - 1.6), top - 3, d * (w - 1.6), end + 2], INK, 3.4); line(c, [d * (w - 1.6), top - 3, d * (w - 1.6), end + 2], STEEL, 1.8); }
        if (n > 1) for (const d of [-1, 1]) box(c, d * w - 2.2, mid + 0.6, 4.4, h * 0.4, 1.6, shade(p.cloth, 0.86), INK, 1.1);
        box(c, -w, top, w * 2, h, 3.2, p.cloth, INK, 1.4);
        box(c, -w * 0.56, mid + 1.4, w * 1.12, h * 0.4, 1.6, shade(p.cloth, 1.12), INK, 0.9);
        smooth(c, [-w, top + 1.4, 0, top - 1.4, w, top + 1.4, w - 0.4, mid, 0, mid + 1.6, -w + 0.4, mid], p.flap, INK, 1.2);
        for (const x of n > 1 ? [-w * 0.42, w * 0.42] : [0]) { line(c, [x, mid - 2.6, x, mid + 3], shade(p.flap, 0.7), 1.5); box(c, x - 1.1, mid + 0.2, 2.2, 2.2, 0.5, BUCKLE, INK, 0.6); }
        if (p.roll) { // the bedding, rolled up underneath
            box(c, -w - 0.8, end - 1.4, w * 2 + 1.6, 4.6, 2.2, p.roll, INK, 1.2);
            for (const x of [-w * 0.5, w * 0.5]) line(c, [x, end - 1.2, x, end + 3], shade(p.flap, 0.7), 1.3);
        }
    }
    // WORN.pack is called by human(): behind the body, or over it when seen from
    // the back; then WORN.straps, over the shirt.
    WORN.pack = (c, n, side, back) => {
        const p = PACKS[n];
        if (!p) return;
        if (back) { whole(c, n); return; }
        if (!side) { // only what is wider than the body shows
            box(c, -p.w - 1.6, p.top + 1, p.w * 2 + 3.2, p.end - p.top - 1, 3.2, p.cloth, INK, 1.3);
            if (p.roll) box(c, -p.w - 2.4, p.end - 1.4, p.w * 2 + 4.8, 4.4, 2.2, p.roll, INK, 1.2);
            return;
        }
        const d = 4.4 + n * 1.5, x = -3.6 - d, h = p.end - p.top;
        if (p.frame) { line(c, [-4.6, p.top - 2.4, -4.6, p.end + 2], INK, 3.2); line(c, [-4.6, p.top - 2.4, -4.6, p.end + 2], STEEL, 1.7); }
        box(c, x, p.top, d + 1, h, 2.8, p.cloth, INK, 1.4);
        smooth(c, [-3, p.top - 0.6, x + 1.4, p.top - 0.4, x - 0.6, p.top + 3, x - 0.2, p.top + h * 0.46, -3, p.top + h * 0.4], p.flap, INK, 1.1);
        box(c, x + 0.4, p.top + h * 0.46, 2, 2.2, 0.5, BUCKLE, INK, 0.6);
        if (p.roll) { ell(c, x + d * 0.5, p.end + 1, 3, 2.9, p.roll, INK, 1.2); ell(c, x + d * 0.5, p.end + 1, 1.2, 1.1, null, shade(p.roll, 0.6), 0.9); }
    };
    WORN.straps = (c, n, side) => {
        const color = PACKS[n].flap;
        for (const way of side ? [[-1, -24, 2.6, -19, -3, -12]] : [[-5, -24, -5.4, -17, -7, -12], [5, -24, 5.4, -17, 7, -12]]) { line(c, way, INK, 3.4); line(c, way, color, 2); }
    };

    // packed adds a pack to a look: 0 none, 1 to 4 by size.
    const closets = PACKS.map(() => new WeakMap());
    function packed(look, n) {
        if (!PACKS[n] || look.suit) return look; // a space suit has its own on the back
        const closet = closets[n];
        if (!closet.has(look)) closet.set(look, { ...look, pack: n });
        return closet.get(look);
    }

    const icon = (n) => (c) => {
        const { top, end, roll, flap } = PACKS[n], y0 = top - 5, y1 = end + (roll ? 4 : 1), k = 27 / (y1 - y0);
        c.save(); c.scale(k, k); c.translate(0, -(y0 + y1) / 2);
        for (const [col, w] of [[INK, 2.6], [flap, 1.3]]) { c.beginPath(); c.arc(0, top - 0.6, 3, Math.PI, 0); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
        whole(c, n); c.restore();
    };
    Object.assign(ICONS, {
        247: (c) => {
            for (const [col, w] of [[INK, 4], ['#8f5f3c', 2.2]]) { c.beginPath(); c.moveTo(-9, 0); c.quadraticCurveTo(-7, -15, 3, -14); c.quadraticCurveTo(12, -13, 10, 0); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
            smooth(c, [-12, -2, 0, -4, 12, -2, 12.6, 8, 7, 12.4, -7, 12.4, -12.6, 8], '#b07a4a', INK, 1.6);
            smooth(c, [-12, -3, 0, -5, 12, -3, 9, 4, 0, 7, -9, 4], '#8f5f3c', INK, 1.4); line(c, [-8.6, 2.6, 0, 5, 8.6, 2.6], '#c99a66', 0.9);
            ell(c, 0, 5.6, 2, 2, '#f3ead2', INK, 1);
            for (const x of [-5, 0, 5]) line(c, [x, 12, x * 1.1, 15], '#8f5f3c', 1.6);
        },
        248: icon(1), 249: icon(2), 250: icon(3), 251: icon(4),
    });

    Object.assign(Art, { packed });
})();
