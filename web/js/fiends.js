// The ones that stand on two legs or float, seen from the side and halfway. From
// the front and from behind they are in art.js, west.js and beasts.js.
(() => {
    'use strict';

    const { TAU, INK, ell, box, poly, smooth, line, limb, shade, shadow, eye } = Art.kit;

    // Each one is made of parts around the middle of its body: x to its left, z
    // ahead. Turned to the right by an angle, the parts are drawn from the
    // farthest to the closest.
    const TURNED = { 'down-right': [0.71, 0.71], 'up-right': [0.71, -0.71] };
    const spin = (dir) => {
        const [s, k] = TURNED[dir] || [1, 0];
        const V = {
            s, k,
            at: (x, z) => x * k + z * s, // where it goes on the screen
            near: (x, z) => z * k - x * s, // how close it is
            wide: Math.abs(k) + (1 - Math.abs(k)) * 0.74, // how wide a broad body looks
            parts: (list) => { for (const [x, z, draw] of list.map((p) => [...p, p[1] * k - p[0] * s]).sort((a, b) => a[3] - b[3])) draw(x * k + z * s, z * k - x * s); },
            // on draws something of a face, if it can be seen from here. w is how much of
            // its width is left.
            on: (x, z, draw) => { const n = z * k - x * s; if (n > -z * 0.35) draw(x * k + z * s, Math.max(0.45, Math.min(1, 0.55 + n / Math.hypot(x, z) * 0.55))); },
        };
        return V;
    };
    const stride = (t, moving, d, far) => (moving ? Math.sin(t) * d * far : 0);
    const rise = (t, moving, d, high) => (moving ? Math.max(0, Math.cos(t) * d) * high : 0);

    // --- Bones ---
    const skeleton = (east) => (c, t, moving, dir) => {
        const V = spin(dir), b = east ? '#e9e2cf' : '#f2ead7', W = V.wide * 0.86;
        shadow(c, 10, 3.8, 0, 0);
        const leg = (d) => [d * 2, 0, (x, n) => { const z = stride(t, moving, d, 5), fx = V.at(d * 2, z), y = -2 - rise(t, moving, d, 3) + V.near(d * 2, z) * 0.16; limb(c, x, -12, fx, y, 2.4, b); if (east) box(c, fx - 2.6, y - 6, 5.2, 5, 1, '#3b4058', INK, 0.9); line(c, [fx, y, fx + V.s * 3, y + V.k * 1.4], INK, 3); line(c, [fx, y, fx + V.s * 3, y + V.k * 1.4], b, 1.5); }];
        V.parts([leg(-1), leg(1)]);
        const sw = stride(t, moving, 1, 3), hand = V.at(4, 15), bow = () => {
            const flat = 0.45 + V.s * 0.55, r = east ? 15 : 12, y = east ? -18 : -17;
            c.save(); c.translate(hand - r * 0.62 * flat, y); c.scale(flat, 1); c.beginPath(); c.arc(0, 0, r, -1.3, 1.3); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); c.strokeStyle = east ? '#7a4a38' : '#a8713f'; c.lineWidth = 2; c.stroke(); line(c, [r * 0.27, -r * 0.96, r * 0.27, r * 0.96], '#e9e2d2', 0.9); c.restore();
        };
        const bowArm = [6.4, 1, (x) => { bow(); limb(c, x, -22, hand, -17, 2.2, b); }], freeArm = [-6.6, 0, (x) => { limb(c, x, -22, V.at(-7.6, sw), -13, 2.2, b); if (east) poly(c, [x - 3.6, -24, x + 3.6, -24, x + 3, -17, x - 3, -17], '#6e2c2a', INK, 1.1); }];
        V.parts([bowArm, freeArm, [0, 0, () => {
            limb(c, 0, -13, 0, -23, 2.2, b);
            if (!east) smooth(c, [-6 * W, -13, 0, -10.6, 6 * W, -13, 3 * W, -9.6, -3 * W, -9.6], b, INK, 1.2);
            for (let i = 0; i < (east ? 2 : 3); i++) { const y = -22 + i * 3, w = (6 - i * 0.7) * W, m = V.s * 2.4; for (const [k, col] of [[3.4, INK], [1.6, b]]) line(c, [-w, y, m, y + 2.4, w, y], col, k); }
            if (east) { poly(c, [-7 * W, -19, 7 * W, -19, 8.4 * W, -9, 3 * W, -8, 0, -11, -3 * W, -8, -8.4 * W, -9], '#6e2c2a', INK, 1.3); for (const y of [-16.4, -13.4]) line(c, [-7 * W, y, 7 * W, y], '#c9a24a', 0.9); }
        }]]);
        // The skull: a round back, and the jaw ahead.
        const top = east ? -39 : -41, m = V.s * 1.4;
        smooth(c, [-8.8 + m, -33, -6 + m, top + 1, 3 + m, top, 8 + m, -34, 6 + m, -27, -5 + m, -27], b, INK, 1.5);
        V.on(0, 5, (x) => { box(c, x - 3.6, -28.6, 7.2 - V.s * 1.4, 5, 1.6, b, INK, 1.2); for (const d of [-1, 1]) line(c, [x + d * 1.3 - 0.4, -27.6, x + d * 1.3 - 0.4, -24.6], INK, 0.8); });
        for (const d of [-1, 1]) V.on(d * 3.7, 6.4, (x, w) => { ell(c, x, -32.4, 2.7 * w, 3, '#2f2430'); ell(c, x + 0.4, -32, 0.9, 1, east ? '#ff8a4a' : '#ff9d5c'); });
        V.on(0, 8, (x) => poly(c, [x - 1, -28.8, x, -30.6, x + 1, -28.8], '#3a2b34'));
        if (!east) { line(c, [-4 + m, -38.6, 0 + m, -40], '#fff', 1.4); return; }
        c.beginPath(); c.moveTo(-15, -34.6); c.quadraticCurveTo(-5, -39, 0, -45); c.quadraticCurveTo(5, -39, 15, -34.6); c.quadraticCurveTo(0, -31.4, -15, -34.6); c.closePath(); c.fillStyle = '#38343c'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke();
        V.on(0, 7, (x, w) => ell(c, x, -38, 2 * w, 2, '#c9a24a')); V.on(-4, 6, (x) => line(c, [x, -34, x - 1, -25], '#c23a30', 1.2));
    };

    // --- The ones that drink ---
    function count(c, t, moving, dir) {
        const V = spin(dir), f = Math.sin(t * 0.5) * 1.3, sk = '#d9d3e2', back = V.k < 0;
        shadow(c, 12, 4, 0, 0); c.translate(0, -2 + f * 0.6);
        const collar = (d) => [d * 8, -3, (x) => { const e = V.at(d * 13, -5); poly(c, [x * 0.3, -24, e, -36, e * 0.8 + 2, -22], back ? '#5a4270' : '#b0394a', INK, 1.4); }];
        const cloak = [0, 0, () => {
            smooth(c, [-7, -28, 6, -28, 10, -12, 11 + f * 0.6, 0, 5, -3, 0, 1, -6, -3, -14 - f, 1, -12, -12], '#41304f', INK, 1.6);
            if (!back) { const x = V.at(0, 8); smooth(c, [x - 3.4 * V.k - 1, -26, x + 2, -26, x + 3.4, -5, x, -2, x - 4 * V.k - 2, -5], '#b0394a'); if (V.k) poly(c, [x - 2, -26, x + 2, -26, x + 1.4, -9, x - 1.4, -9], '#f4ecec'); }
            else for (const x of [-7, -2, 3]) line(c, [x * 0.7, -25, x * 1.2 - 1, -4], '#2c2136', 1.4);
        }];
        V.parts([collar(-1), collar(1), cloak]);
        const m = V.s * 1.4; // the head
        smooth(c, [-9 + m, -36, -6 + m, -44, 5 + m, -44, 9 + m, -37, 6.6 + m, -28.6, 0 + m, -26, -7 + m, -29], sk, INK, 1.5);
        smooth(c, back ? [-10 + m, -34, -10 + m, -44, 0 + m, -49, 8 + m, -45, 8 + m, -36, 5 + m, -28, -3 + m, -26, -8 + m, -29] : V.k ? [-10 + m, -31, -10.4 + m, -44, 0 + m, -49, 9.6 + m, -44, 9 + m, -38, 5.4 + m, -40.6, 3 + m, -36.6, -1 + m, -40, -5 + m, -38, -6 + m, -31] : [-10 + m, -30, -10.4 + m, -44, -1 + m, -49, 9 + m, -44, 8.4 + m, -40, 4 + m, -40.6, 2 + m, -36, -2 + m, -36, -4 + m, -29], '#2c2433', INK, 1.3);
        line(c, [-6 + m, -44, -1 + m, -46.4], '#6b5a80', 1.5);
        const e = V.at(-8.6, 0); smooth(c, [e + m, -36, e - 5 + m, -41, e + 2 + m, -32], sk, INK, 1.2);
        for (const d of [-1, 1]) V.on(d * 3.5, 6, (x, w) => { ell(c, x + m, -34.6, 1.7 * w, 1.9, '#e2434a', INK, 0.8); ell(c, x + m, -34.4, 0.6, 1.2, '#33262b'); });
        V.on(0, 7, (x) => { line(c, [x + m - 2.4, -29.8, x + m, -28.9, x + m + 1.6, -29.8], INK, 1.1); poly(c, [x + m - 1.6, -29.5, x + m - 0.8, -27, x + m, -29.4], '#fff', INK, 0.4); });
        if (!V.k) smooth(c, [8.6 + m, -35, 11 + m, -32.4, 8.4 + m, -31.6], sk, INK, 1);
    }
    // The lady of the marsh.
    function lady(c, t, moving, dir) {
        const V = spin(dir), f = Math.sin(t * 0.5) * 1.3, hair = '#1d1922', red = '#96293a', back = V.k < 0, m = V.s * 1.2;
        shadow(c, 12, 4, 0, 0); c.translate(0, -2 + f * 0.6);
        const sleeve = (d) => [d * 8, 1, (x) => { const e = V.at(d * 13, 3), g = V.at(d * 14, 3); smooth(c, [x * 0.7 - 3, -26, x * 0.7 + 3, -26, e + 4, -8 + f, e - 4, -7 + f], red, INK, 1.4); limb(c, g, -9 + f, g + 0.6, -4 + f, 1.7, '#ece6e4'); }];
        const long = [0, -4, () => smooth(c, [-9 + m, -40, -2 + m, -49, 7 + m, -41, 6, -20, 3 + f, -6, -3, -4, -9 - f, -6, -12, -20], hair, INK, 1.4)];
        const robe = [0, 0, () => {
            smooth(c, [-6, -28, 6, -28, 8.6, -14, 11, 0, 4, 1, 0, -1, -4, 1, -11, 0, -8.6, -14], red, INK, 1.6);
            for (const [x, y] of [[-5, -6], [5, -9], [6, -3], [-1, -4]]) for (let k = 0; k < 5; k++) ell(c, x + Math.cos(k * TAU / 5) * 1.7, y + Math.sin(k * TAU / 5) * 1.6, 1.2, 1.1, '#e9b7b4');
            if (!back) { const x = V.at(0, 5); line(c, [x - 4, -28, x + 1, -20], '#f4ede0', 2.4); if (V.k) line(c, [x + 3.4, -28, x - 0.6, -20], '#f4ede0', 2.4); }
            box(c, -7.6, -20, 15.2, 7, 1, '#2b2a3a', INK, 1.2); line(c, [-7, -16.5, 7, -16.5], '#c9a24a', 1.4);
        }];
        V.parts(back ? [sleeve(-1), sleeve(1), robe] : [sleeve(-1), sleeve(1), robe, long]);
        if (back) { smooth(c, [-9 + m, -40, -2 + m, -49, 8 + m, -42, 9 + m, -30, 8, -16, 5 + f, -7, -2, -5, -9 - f, -8, -11, -22], hair, INK, 1.4); for (const x of [-5, 0, 4]) line(c, [x + m, -43, x * 1.1, -10], '#3a3344', 1.1); smooth(c, [7.6 + m, -38, 9.6 + m, -34, 7.6 + m, -30], '#ece6e4', INK, 0.9); return; }
        smooth(c, [-7 + m, -36, -4 + m, -44, 5 + m, -44, 8.6 + m, -36, 6.6 + m, -29, 2 + m, -26, -5 + m, -29], '#ece6e4', INK, 1.4);
        if (!V.k) { smooth(c, [-9 + m, -27, -10 + m, -40, -4 + m, -48, 4 + m, -48, 9 + m, -41, 5 + m, -38, 3 + m, -30, 1 + m, -26], hair, INK, 1.2); line(c, [6 + m, -29.6, 8 + m, -30], '#b3202c', 1.6); } else {
            smooth(c, [-9 + m, -27, -10 + m, -40, -3 + m, -48, 4 + m, -48, 2 + m, -42, -1 + m, -36, -2 + m, -27], hair); smooth(c, [9.4 + m, -28, 10 + m, -39, 5 + m, -47, 2 + m, -47, 5.4 + m, -40, 7.4 + m, -34, 7.4 + m, -28], hair); line(c, [1.4 + m, -29.8, 3.6 + m, -29, 5.6 + m, -29.8], '#b3202c', 1.5);
        }
        line(c, [-6 + m, -43, -1 + m, -46], '#575066', 1.4);
    }

    // --- The ones without feet ---
    function sheet(c, t, moving, dir) {
        const V = spin(dir), f = Math.sin(t * 0.45) * 2.4, w = (k) => Math.sin(t * 0.7 + k) * 1.6, m = V.s * 2;
        ell(c, 0, 0, 9, 3, 'rgba(38,34,62,0.14)'); c.save(); c.translate(0, -7 + f); c.globalAlpha *= 0.86;
        const arm = (d) => [d * 9, 2, (x) => { const e = V.at(d * 14, 9); smooth(c, [x * 0.8, -21, e, -21 + w(d), e + V.s * 3, -15 + w(d), x * 0.8, -13], '#dcecf6', '#7890b8', 1.4); }];
        V.parts([arm(-1), arm(1), [0, 0, () => {
            smooth(c, [-11 + m, -21, -6 + m, -35, 2 + m, -39, 9 + m, -34, 11 + m * 0.6, -20, 11, -5 + w(0), 6, 1 + w(1), 2, -5, -3, 2 + w(2), -7, -5, -12, 1 + w(3), -17, -2 + w(4)], '#dcecf6', '#7890b8', 1.6);
            smooth(c, V.k < 0 ? [-8 + m, -21, -4 + m, -33, 1 + m, -36, 5 + m, -31, 5 + m, -18, 0 + m, -11] : [-8 + m, -20, -5 + m, -32, 0 + m, -35, 1 + m, -26, -3 + m, -12, -8 + m, -9], 'rgba(255,255,255,0.7)');
        }]]);
        for (const d of [-1, 1]) { V.on(d * 4, 8, (x, k) => { ell(c, x + 1, -24, 2.3 * k, 3.4, '#46527c'); ell(c, x + 0.4, -25.4, 0.8, 1, '#fff'); }); V.on(d * 7, 5.6, (x) => ell(c, x + 1, -19.6, 1.7, 1.1, 'rgba(240,150,190,0.45)')); } V.on(0, 9, (x, k) => ell(c, x + 1, -17, 2.2 * k, 2.8, '#46527c'));
        c.restore();
    }
    function yurei(c, t, moving, dir) {
        const V = spin(dir), f = Math.sin(t * 0.45) * 2.4, w = (k) => Math.sin(t * 0.7 + k) * 1.8, hair = '#1f1c28', robe = 'rgba(226,234,240,0.94)', ed = '#6d7f9c', m = V.s * 1.4, back = V.k < 0;
        ell(c, 0, 0, 9, 3, 'rgba(24,22,40,0.16)'); c.save(); c.translate(0, -7 + f); c.globalAlpha *= 0.9;
        const arm = (d) => [d * 6, 2, (x) => { const e = V.at(d * 9, 12); smooth(c, [x * 0.8 - 2, -26, e, -25 + w(d), e + 2, -16 + w(d), e - 3, -14 + w(d), x * 0.8 - 1, -18], robe, ed, 1.3); line(c, [e, -17 + w(d), e + 1.6, -11 + w(d)], '#cbd6de', 2.2); }];
        V.parts([arm(-1), arm(1), [0, 0, () => {
            smooth(c, [-8, -26, 0, -30, 8, -26, 9, -10, 4 + w(0), 0, -1 + w(1), 6, -6 + w(2), 4, -11 + w(3), 3, -10, -10], robe, ed, 1.5);
            if (!back) { const x = V.at(0, 5); line(c, [x - 4, -28, x + 1, -18], '#9fb0c6', 1.6); if (V.k) line(c, [x + 4, -28, x - 1, -18], '#9fb0c6', 1.6); } line(c, [-8, -13, 8, -13], '#9fb0c6', 2);
        }]]);
        if (back) { smooth(c, [-8 + m, -34, -4 + m, -42, 4 + m, -42, 7.6 + m, -34, 7 + m, -20, 3, -10, -3, -9, -9, -18], hair, INK, 1.2); for (const x of [-4, 0, 3]) line(c, [x + m, -38, x, -13], '#3a3546', 1); } else {
            smooth(c, [-9 + m, -34, -5 + m, -42, 4 + m, -42, 8 + m, -36, V.k ? 9 + m : 5 + m, -20, 6 + m, -24, -2 + m, -24, -4, -12 + w(1), -10, -17], hair, INK, 1.2);
            const p = V.s * 1.6; smooth(c, [-4.6 + m + p, -32, -2 + m + p, -38, 3 + m + p, -38, 5.4 + m + p, -32, 4 + m + p, -25, 1 + m + p, -23, -3 + m + p, -25], '#e3e6ea', ed, 1.1);
            V.on(0, 5, (x) => poly(c, [x + m - 3, -36, x + m, -42, x + m + 3, -36], '#fbfaf4', INK, 0.9)); line(c, [-7 + m, -36, 6 + m, -36], '#fbfaf4', 1.5);
            for (const d of [-1, 1]) V.on(d * 2.8, 4.4, (x, k) => ell(c, x + m, -31, 1.2 * k, 1.9, '#31405e')); V.on(0, 5, (x) => ell(c, x + m, -27, 0.9, 1.2, '#31405e'));
        }
        const a = t * 0.3, fx = Math.cos(a) * 19, fy = -30 + Math.sin(a * 1.7) * 5;
        smooth(c, [fx - 3, fy + 3, fx - 3.4, fy - 2, fx + w(4) * 0.6, fy - 11, fx + 3.4, fy - 2, fx + 3, fy + 3, fx, fy + 4.6], 'rgba(120,196,232,0.85)'); ell(c, fx, fy, 1.8, 2.8, '#eafaff'); c.restore();
    }

    // --- The big ones ---
    const ogre = (k, lo, hi, cloth, belt, club, spikes, tiger) => (c, t, moving, dir) => {
        const V = spin(dir), s = moving ? Math.sin(t * 0.7) : 0, br = Math.sin(t * 0.25) * 0.6, W = V.wide, back = V.k < 0;
        shadow(c, 23, 7.5, 0, 0);
        const leg = (d) => [d * 8, 0, (x) => { const z = s * d * 7, fx = V.at(d * 9, z + 2), y = -3 - (moving ? Math.max(0, Math.cos(t * 0.7) * d) * 4 : 0) + V.near(d * 9, z) * 0.14; limb(c, x, -14, fx, y - 1, 10, lo); ell(c, fx + V.s * 2, y, 7, 4, k, INK, 1.4); }];
        V.parts([leg(-1), leg(1)]); c.translate(0, br);
        const arm = (d) => [d * 19, 0, (x) => {
            const z = 5 - s * d * 6, hx = V.at(d * 24, z), hy = -16 + V.near(d * 24, z) * 0.08;
            if (d > 0) { c.save(); c.translate(hx + 1, hy - 3); c.rotate(0.24 + V.s * 0.2); smooth(c, [-3, 6, -6, -22, 0, -30, 7, -28, 8, -18, 3, 6], club, INK, 1.6); for (const [a, b] of [[-3, -20], [4, -24], [4, -14]]) poly(c, [a - 2, b + 2, a, b - 3, a + 2, b + 2], spikes, INK, 0.9); c.restore(); }
            limb(c, x * 0.94, -36, hx, hy - 3, 10, V.near(d * 19, 0) < -4 ? lo : k); ell(c, hx, hy, 7, 6.5, k, INK, 1.5);
        }];
        V.parts([arm(-1), arm(1), [0, 0, () => {
            const X = (x) => x * W, m = V.s * 2; smooth(c, [X(-20), -44, 0, -50, X(20), -44, X(21) + m, -24, X(15) + m, -10, X(-15), -10, X(-20), -24], k, INK, 1.8);
            if (!back) { const x = V.at(0, 9), w = V.k ? 9 : 6; smooth(c, [x - w, -32, x, -35, x + w, -32, x + w - 1, -16, x, -12, x - w + 1, -16], hi); } else { const x = V.at(0, -9); line(c, [x, -42, x, -22], lo, 1.8); for (const d of [-1, 1]) line(c, [x + d * 5, -40, x + d * 9, -36, x + d * 8, -29], lo, 1.5); }
            smooth(c, [X(-17), -18, 0, -15, X(17) + m, -18, X(14) + m, -6, X(6), -10, 0, -4, X(-7), -10, X(-14), -6], cloth, INK, 1.5); if (tiger) for (const [x, y] of [[-10, -12], [-4, -9], [2, -11], [8, -12], [12, -9]]) line(c, [X(x), y - 2, X(x) + 2, y + 2], INK, 1.8); line(c, [X(-16), -16.6, 0, -13, X(16) + m, -16.6], belt, 2.2);
        }]]);
        // The head leans ahead.
        const m = V.s * 4, horn = (d) => [d * 8, 0, (x) => { const e = V.at(d * 13, -2); smooth(c, [x + m - 2.4, -64, x + m + 3, -65, e + m + 1, -74, e + m - 2, -70], '#f0e2bf', INK, 1.4); }], ear = (d) => [d * 12.6, -1, (x) => ell(c, x + m - 1, -56, 3 + Math.abs(V.k) * 2, 3.2, k, INK, 1.4, d * -0.3)];
        const skull = [0, 0, () => { smooth(c, [-13 + m, -58, -8 + m, -67, 8 + m, -67, 13 + m, -58, 12 + m, -48, 6 + m, -43, -6 + m, -43, -12 + m, -48], k, INK, 1.7); if (back) smooth(c, [-10 + m, -64, -2 + m, -69, 7 + m, -65, 4 + m, -55, 0 + m, -57, -3 + m, -51, -6 + m, -57, -9 + m, -54], '#3a2c30', INK, 1.2); }];
        V.parts([horn(-1), horn(1), ear(-1), ear(1), skull]);
        if (back) { V.on(0, 12, (x) => ell(c, x + m, -48, 2.6, 3, k, INK, 1.2)); return; }
        const jx = V.at(0, 7) + m; smooth(c, [jx - 7, -50, jx, -54, jx + 6, -50, jx + 5, -45, jx - 6, -45], hi);
        for (const d of [-1, 1]) V.on(d * 4.8, 9.6, (x, w) => { ell(c, x + m, -56, 2.2 * w, 1.8, '#fbe08a', INK, 0.8); ell(c, x + m + 0.4, -55.8, 0.9, 1.2, '#33262b'); line(c, [x + m + d * 3.6 * w, -60, x + m - d * 2.6 * w, -57.6], INK, 2.5); });
        V.on(0, 12, (x, w) => ell(c, x + m, -52.4, 3.3 * Math.max(0.7, w), 2.5, lo, INK, 1)); line(c, [jx - 5, -47.6, jx, -46.2, jx + 4.6, -47.6], INK, 1.5);
        for (const d of [-1, 1]) V.on(d * 5, 9, (x) => poly(c, [x + m - 1.6, -47, x + m, -52, x + m + 1.6, -47], '#fff8e4', INK, 0.9));
    };
    function yeti(c, t, moving, dir) {
        const V = spin(dir), s = moving ? Math.sin(t * 0.8) : 0, w = '#f3f8fc', lo = '#c3d5e6', ink = '#4c5a78', skin = '#8db2d3', W = V.wide, back = V.k < 0;
        shadow(c, 21, 7, 0, 0);
        const leg = (d) => [d * 8, 0, (x) => { const fx = V.at(d * 9, s * d * 7 + 2), y = -3 - (moving ? Math.max(0, Math.cos(t * 0.8) * d) * 4 : 0) + V.near(d * 9, s * d * 7) * 0.14; smooth(c, [x - 7, -18, x + 7, -18, fx + 6.4, y, fx - 6.4, y], lo, ink, 1.6); ell(c, fx + V.s * 2, y, 7.2, 3.8, skin, ink, 1.4); }];
        V.parts([leg(-1), leg(1)]);
        const arm = (d) => [d * 17, 0, (x) => { const z = 5 - s * d * 7, hx = V.at(d * 22, z), hy = -11 + V.near(d * 22, z) * 0.08; smooth(c, [x * 0.9 - 5, -42, x * 0.9 + 5, -42, hx + 6, hy - 8, hx + 4, hy, hx - 5, hy, hx - 6, hy - 8], V.near(d * 17, 0) < -3 ? lo : w, ink, 1.6); ell(c, hx, hy, 5.6, 5, skin, ink, 1.4); }];
        V.parts([arm(-1), arm(1), [0, 0, () => {
            const X = (x) => x * W; smooth(c, [X(-17), -46, 0, -52, X(17), -46, X(20) + V.s, -26, X(16), -10, X(8), -13, 0, -8, X(-8), -13, X(-16), -10, X(-20), -26], w, ink, 1.7);
            for (const [x, y] of [[-8, -26], [6, -30], [0, -20], [-3, -36], [10, -21]]) line(c, [X(x) - 3, y, X(x), y + 4, X(x) + 3, y], lo, 1.8);
        }]]);
        const m = V.s * 3.4; smooth(c, [-14 + m, -58, -9 + m, -70, -3 + m, -67, 2 + m, -73, 7 + m, -67, 11 + m, -68, 14 + m, -56, 11 + m, -45, 0 + m, -42, -11 + m, -45], w, ink, 1.7);
        if (back) { for (const [x, y] of [[-6, -60], [4, -62], [0, -54], [-7, -50]]) line(c, [x + m - 3, y, x + m, y + 4, x + m + 3, y], lo, 1.8); return; }
        const x = V.at(0, 7) + m - V.s * 1.2, g = V.k ? 7.4 : 5.4; smooth(c, [x - g, -58, x, -62, x + g, -58, x + g - 1, -49, x, -46, x - g + 1, -49], skin, ink, 1.3);
        for (const d of [-1, 1]) V.on(d * 4, 8, (e, k) => { line(c, [e + m + d * 3 * k, -59, e + m - d * 2 * k, -57.2], ink, 2.2); eye(c, e + m, -55, 1.5); });
        V.on(0, 9, (e) => { const q = e + m - V.s * 1.6; line(c, [q - 3.4, -50.4, q, -51.6, q + 3.4, -50.4], ink, 1.4); for (const d of V.k ? [-1, 1] : [0]) poly(c, [q + d * 2.6 - 1.2, -50.6, q + d * 2.6, -47.4, q + d * 2.6 + 1.2, -50.6], '#fff', ink, 0.7); });
    }
    function golem(c, t, moving, dir) {
        const V = spin(dir), s = moving ? Math.sin(t * 0.8) : 0, a = '#8f8a94', lo = '#67626e', hi = '#b9b4bb', g = '#7fe0d0', back = V.k < 0;
        const stone = (x, y, w, h, col) => { smooth(c, [x - w, y + h * 0.5, x - w * 0.9, y - h * 0.6, x - w * 0.2, y - h, x + w * 0.8, y - h * 0.8, x + w, y + h * 0.3, x + w * 0.5, y + h, x - w * 0.6, y + h * 0.95], col, INK, 1.7); smooth(c, [x - w * 0.65, y - h * 0.1, x - w * 0.3, y - h * 0.68, x + w * 0.45, y - h * 0.5, x - w * 0.1, y - h * 0.1], hi); };
        shadow(c, 19, 6.4, 0, 0);
        const leg = (d) => [d * 7, 0, () => stone(V.at(d * 8, s * d * 6), -6 - (moving ? Math.max(0, Math.cos(t * 0.8) * d) * 4 : 0) + V.near(d * 8, 0) * 0.14, 6.6, 6, lo)], arm = (d) => [d * 18, 1, () => { const x = V.at(d * 18.4, 3 - s * d * 5), y = -21 + V.near(d * 18, 0) * 0.06; stone(x, y, 6.4, 10.4, d > 0 ? a : lo); stone(V.at(d * 19, 5 - s * d * 7), y + 11, 6, 5.4, lo); }];
        V.parts([leg(-1), leg(1)]);
        V.parts([arm(-1), arm(1), [0, 0, () => {
            const W = 15.5 * V.wide; stone(0, -25, W, 14, a); if (!back) { const x = V.at(0, 8); line(c, [x - 5, -27, x - 1, -22, x - 3, -17], g, 1.6); if (V.k) line(c, [x + 3, -32, x + 5, -26, x + 4, -20], g, 1.6); }
            for (const [w, col] of [[5, INK], [3, '#cdb27c']]) line(c, [-W + 1, -34, 0, -31, W - 1, -34], col, w); for (let x = -W + 3; x < W - 1; x += 3.4) line(c, [x, -34.4 + (1 - Math.abs(x) / W) * 2.6, x + 1.6, -31.8 + (1 - Math.abs(x) / W) * 2.6], '#8a6a3c', 1);
        }]]);
        const m = V.s * 3 + 0.5; stone(m, -43, 9.2, 7.8, a); smooth(c, [m - 9, -48, m - 4, -52, m + 4, -51, m + 2, back ? -45 : -48.4], '#7fa650', '#5a7f3d', 0.8);
        for (const d of [-1, 1]) V.on(d * 3.8, 6.4, (x, k) => { ell(c, x + m, -42.6, 2.2 * k, 1.8, '#1f2a30'); ell(c, x + m, -42.6, 1.4 * k, 1.2, g); });
    }

    // --- In the air ---
    function bat(c, t, moving, dir) {
        const V = spin(dir), f = Math.sin(t * 3.2), y = -20 + Math.sin(t * 1.6) * 2.4, col = '#6d5a86', lo = '#493a62', m = V.s * 1.4;
        shadow(c, 9, 3, 0, 0); c.save(); c.translate(0, y);
        const wing = (d) => [d * 6, -1, () => { const X = (x, z) => V.at(d * x, z); smooth(c, [X(3, 2), -2, X(9, 4), -9 - f * 7, X(20, -4), -7 - f * 10, X(18, -9), 1 - f * 5, X(13, -8), -1 - f * 3, X(9, -8), 4 - f * 2, X(4, -5), 3], lo, INK, 1.5); line(c, [X(4, 1), -2, X(10, 1), -6 - f * 5, X(18, -5), -6 - f * 8], '#8d7aa8', 1.2); }];
        const ear = (d) => [d * 4, 0, (x) => poly(c, [x + m - 2.6, -5, x * 1.4 + m, -14, x + m + 2.4, -6], col, INK, 1.4)];
        V.parts([wing(-1), wing(1), ear(-1), ear(1), [0, 0.1, () => { smooth(c, [-7, -2, -1 + m, -8.6, 7 + m, -3, 6 + m, 4, 0, 8.6, -6.6, 5], col, INK, 1.6); if (V.k >= 0) { const x = V.at(0, 4); smooth(c, [x - 3.4, 2, x, 0, x + 3, 2, x + 2, 6, x - 2.6, 6], '#a593bd'); } else line(c, [-1, -5, -2, 6], lo, 1.4); }]]);
        for (const d of [-1, 1]) V.on(d * 2.9, 5.4, (x, k) => { ell(c, x + m, -1.6, 1.8 * k, 2, '#ffe07a', INK, 0.8); ell(c, x + m + 0.4, -1.4, 0.7, 1.2, '#33262b'); }); V.on(0, 6, (x) => poly(c, [x + m - 1, 2.4, x + m - 0.2, 5, x + m + 0.8, 2.4], '#fff', INK, 0.5)); c.restore();
    }
    // The watcher of the ruins: an egg of stone with one eye.
    function watcher(c, t, moving, dir) {
        const V = spin(dir), gold = '#e2b24e', stone = '#8d85a6', dark = '#2f3444', up = 8 + Math.sin(t * 0.7) * 2, back = V.k < 0;
        shadow(c, 16, 5, 0, 0); const g = c.createRadialGradient(0, -up + 3, 1, 0, -up + 3, 17); g.addColorStop(0, 'rgba(255,150,90,0.5)'); g.addColorStop(1, 'rgba(255,150,90,0)'); c.fillStyle = g; c.fillRect(-17, -up - 14, 34, 34);
        c.save(); c.translate(0, -up); c.rotate(moving ? 0.1 * V.s : 0);
        const arm = (d) => [d * 16, 0, (x) => { const k = Math.sin(t + d) * 2, e = V.at(d * 23, 2), h = V.at(d * 20, 5); for (const [w, col] of [[8, INK], [5, stone]]) line(c, [x * 0.86, -30, e, -24 + k, h, -11 + k], col, w); ell(c, e, -24 + k, 4, 4, gold, INK, 1.2); smooth(c, [h - 4, -12 + k, h + 4, -12 + k, h + 5, -4 + k, h, -1 + k, h - 5, -4 + k], '#a9a1c2', INK, 1.4); }];
        const body = [0, 0, () => {
            const l = c.createLinearGradient(0, -50, 0, -7); l.addColorStop(0, '#cfc8de'); l.addColorStop(1, '#7a7294');
            smooth(c, [-15, -14, -17.4, -34, -11, -47, 0, -50, 11, -47, 17.4, -34, 15, -14, 6, -7, -6, -7], l, INK, 1.9); smooth(c, [-13, -36, -8, -45, 0, -47, 1, -43, -6, -37], 'rgba(255,255,255,0.45)'); line(c, [-16, -21, 0, -16.6, 16, -21], gold, 3);
            if (back) { const x = V.at(0, -9); for (const y of [-38, -33, -28]) line(c, [x - 5, y, x, y + 1, x + 5, y], '#4b4560', 1.7); return; }
            const x = V.at(0, 11.6), w = V.k ? 0.78 : 0.42; ell(c, x, -32, 10 * w, 10, dark, INK, 1.6); ell(c, x, -32, 10 * w, 10, null, gold, 1.8); const q = x + 2 * w; ell(c, q, -32, 6 * w, 6, 'rgba(255,138,90,0.4)'); ell(c, q, -32, 4 * w, 4.4, '#ff8a5a'); ell(c, q - 1 * w, -33.6, 1.3 * w, 1.4, '#ffffff');
        }];
        V.parts([arm(-1), arm(1), body]); c.restore();
    }

    // Straight ahead or away they keep their own drawing.
    const around = (table, id, turned) => { const front = table[id]; table[id] = (c, t, moving, dir) => { if (dir === 'down' || dir === 'up') front(c, t, moving, dir); else turned(c, t, moving, dir); }; };
    const E = Art.MOBS, O = West.MOBS;
    around(E, 3, skeleton(true)); around(O, 3, skeleton(false)); around(E, 6, lady); around(O, 6, count); around(E, 7, yurei); around(O, 7, sheet);
    around(E, 4, ogre('#a5403a', '#742a2c', '#c8685a', '#d9a23c', '#6b4c3f', '#4a4852', '#dfe0e2', true)); around(O, 4, ogre('#b9584f', '#8a3d3d', '#d98270', '#7a5539', '#e2b24e', '#94643e', '#dfe3ea', false));
    around(E, 5, yeti); around(O, 5, yeti); around(E, 11, bat); around(E, 12, golem); around(E, 23, watcher);
})();
