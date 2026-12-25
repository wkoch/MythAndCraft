// Animals coming and going: how each one looks from the front and from behind.
// The drawings from the side are in art.js, west.js, wild.js and realm.js. Also
// the animals that live with people, and what they are fed with. Adds to Art.
(() => {
    'use strict';

    const { TAU, INK, ell, box, poly, smooth, line, limb, hoof, shade, shadow, eye, fit, ICONS } = Art.kit;

    // Every creature is drawn by (c, t, moving, dir). dir is 'down' when it comes,
    // 'up' when it goes, 'down-right' and 'up-right' halfway, and anything else for
    // its right side.
    const DIAGONAL = { 'down-right': 1, 'up-right': -1 };
    let turn = 0; // how much the face being drawn is turned to the right: 0 to 1

    // =====================================================================
    // On four legs. A kind is described by its colors (f: coat, lo: in the
    // shade, hi: the light parts), its size (w: half the width, top and belly:
    // heights, dx: between the legs, lw: how thick they are) and what is its own:
    // face and nape draw the head around (0, hy), tail hangs from (0, ty).
    // =====================================================================
    function legPair(c, S, t, moving, far) {
        for (const d of [-1, 1]) {
            const k = far ? -d : d, u = hoof(t, moving, k), y = (moving ? Math.sin(t) * k * 1.5 : 0) - (far ? 3.4 : 0), x = d * (S.dx - (far ? 1.6 : 0)), col = far ? S.lo : S.f;
            limb(c, x, S.belly - 3, x, -3 - u + y, S.lw, col);
            if (S.nail) box(c, x - S.lw * 0.62, -3.4 - u + y, S.lw * 1.24, 3.4, 1, S.nail, INK, 0.9);
            else ell(c, x, -1.8 - u + y, S.lw * 0.78, S.lw * 0.46, S.paw || col, INK, 1);
        }
    }
    function torso(c, S, back) {
        const { w, top, belly } = S, mid = (top + belly) / 2;
        const shape = [-w * 0.72, top + 1.5, 0, top - 1, w * 0.72, top + 1.5, w, mid - 1, w * 0.86, belly - 1, 0, belly + 1.6, -w * 0.86, belly - 1, -w, mid - 1];
        smooth(c, shape, S.f, INK, 1.6);
        if (back) { smooth(c, [-w * 0.55, top + 3.4, 0, top + 1, w * 0.55, top + 3.4, 0, top + 6.4], S.light || 'rgba(255,240,214,0.2)'); }
        else if (S.hi) smooth(c, [-w * 0.5, mid - 1, 0, mid - 4, w * 0.5, mid - 1, w * 0.44, belly - 2, 0, belly, -w * 0.44, belly - 2], S.hi);
        if (S.marks) S.marks(c, back, S);
    }
    // four draws one that comes or goes. rider, if any, sits on its back.
    function four(c, S, t, moving, dir, rider) {
        if (DIAGONAL[dir]) { quarter(c, S, t, moving, dir === 'up-right', rider); return; }
        const nod = moving ? Math.abs(Math.sin(t)) * -1.1 : Math.sin(t * 0.08) * 0.5;
        shadow(c, S.w * 1.25, S.w * 0.42, 0, 0);
        const head = (draw) => { c.save(); c.translate(0, S.hy + nod); draw(c, t, S); c.restore(); };
        if (dir === 'up') {
            head(S.nape);
            legPair(c, S, t, moving, true);
            if (S.neck) S.neck(c, true, S);
            torso(c, S, true); legPair(c, S, t, moving, false);
            if (S.over) S.over(c, true, S);
            if (rider) rider();
            if (S.tail) { c.save(); c.translate(0, S.ty === undefined ? S.top + 4 : S.ty); S.tail(c, t, S); c.restore(); }
            return;
        }
        legPair(c, S, t, moving, true);
        torso(c, S, false);
        if (S.over) S.over(c, false, S);
        if (rider) rider();
        legPair(c, S, t, moving, false);
        if (S.neck) S.neck(c, false, S);
        if (rider) c.translate(0, 7); // it lowers its head, so that whoever rides sees the way
        head(S.face);
    }
    // quarter draws one that comes or goes aside: its hindquarters, its chest and
    // what joins them, with the same head as from the front or from behind.
    function quarter(c, S, t, moving, away, rider) {
        const long = S.long || S.w * 1.15, hx = long * 0.52, hy = long * 0.3, nod = moving ? Math.abs(Math.sin(t)) * -1.1 : Math.sin(t * 0.08) * 0.5;
        const F = [hx, away ? -hy : 0], R = [-hx, away ? 0 : -hy], mid = (S.top + S.belly) / 2, ry = (S.belly - S.top) / 2, rx = S.w * 0.84, side = away ? 1 : -1;
        c.save(); c.translate(0, -hy * 0.5); c.rotate(away ? -0.32 : 0.32); shadow(c, S.w * 0.8 + hx, S.w * 0.5, 0, 0); c.restore();
        const leg = ([x, y], far, k) => {
            const u = hoof(t, moving, k), q = moving ? Math.sin(t) * k * 3.4 : 0, x0 = x + (far ? -side : side) * S.dx * 0.62, y0 = y + (far ? -1.8 : 1), fx = x0 + q, fy = y0 + q * (away ? -0.4 : 0.4) - u, col = far ? S.lo : S.f;
            limb(c, x0, y0 + S.belly - 3, fx, fy - 3, S.lw * 0.94, col);
            if (S.nail) box(c, fx - S.lw * 0.6, fy - 3.4, S.lw * 1.2, 3.4, 1, S.nail, INK, 0.9); else ell(c, fx + 0.6, fy - 1.6, S.lw * 0.8, S.lw * 0.46, S.paw || col, INK, 1);
        };
        // The parts of the body, from the tail (0) to the chest (1), and from the back (0) to the belly (1).
        const at = (u, v) => [R[0] + (F[0] - R[0]) * u, R[1] + (F[1] - R[1]) * u + S.top + (S.belly - S.top) * v];
        const body = () => {
            const hull = (g, col) => { for (const [x, y, k] of [[...R, 1], [...F, 0.98]]) ell(c, x, y + mid, rx * k + g, ry * k + g, col); poly(c, [R[0], R[1] + S.top - g, F[0], F[1] + S.top - g, F[0], F[1] + S.belly + g, R[0], R[1] + S.belly + g], col); };
            hull(1.4, INK); hull(0, S.f);
            if (S.hi && !away) ell(c, F[0] + rx * 0.2, F[1] + mid + ry * 0.3, rx * 0.56, ry * 0.58, S.hi);
            else if (away) ell(c, R[0] - rx * 0.1, R[1] + S.top + ry * 0.5, rx * 0.5, ry * 0.24, S.light || 'rgba(255,240,214,0.2)');
            if (S.coat) S.coat(c, at, away, S);
        };
        const tail = () => { if (!S.tail) return; c.save(); c.translate(R[0] - rx * (away ? 0.3 : 0.74), R[1] + (S.ty === undefined ? S.top + 4 : S.ty)); S.tail(c, t, S); c.restore(); };
        const head = () => {
            const reach = S.reach === undefined ? rx * 0.5 : S.reach; c.save();
            if (S.neck) { c.save(); c.translate(F[0] + reach * 0.4, F[1]); c.transform(0.94, 0, away ? -0.1 : -0.12, 1, 0, 0); S.neck(c, away, S); c.restore(); }
            c.translate(F[0] + reach, F[1] + S.hy + nod + (rider && !away ? 4 : 0));
            if (away) { c.transform(0.92, 0, 0.06, 1, 0, 0); if (S.snout) { const [x, y, a, b, col] = S.snout; ell(c, x, y, a, b, col || S.hi || S.f, INK, 1.2); } S.nape(c, t, S); }
            else { turn = 1; c.transform(0.92, 0, S.lean === undefined ? 0.2 : S.lean, 1, 0, 0); S.face(c, t, S); turn = 0; }
            c.restore();
        };
        const legs = (front, far) => leg(front ? F : R, far, front === far ? 1 : -1);
        if (away) { head(); legs(true, true); legs(true, false); legs(false, true); body(); legs(false, false); if (S.over) { c.save(); c.translate(0, -hy * 0.4); S.over(c, true, S, true); c.restore(); } if (rider) rider(); tail(); return; }
        tail(); legs(false, true); legs(false, false); legs(true, true); body(); if (S.over) { c.save(); c.translate(0, -hy * 0.6); S.over(c, false, S, true); c.restore(); } if (rider) rider(); legs(true, false); head();
    }
    const eyes = (c, x, y, r) => { for (const d of [-1, 1]) eye(c, d * x * (1 - turn * 0.12) + turn * 1.5, y, r); };
    // fierce eyes glow, with a brow over them.
    const fierce = (c, x0, y, col, slit) => { c.save(); c.translate(turn * 1.5, 0); const x = x0 * (1 - turn * 0.12); for (const d of [-1, 1]) { ell(c, d * x, y, 2, 1.6, col, INK, 0.9, d * -0.25); ell(c, d * x, y, slit ? 0.6 : 0.8, 1.3, '#33262b'); line(c, [d * (x + 2.4), y - 3.2, d * (x - 1.8), y - 1.7], INK, 1.5); } c.restore(); };
    const rope = (pts, w, col) => (c) => { line(c, pts, INK, w + 1.8); line(c, pts, col, w); };

    // --- Those that graze ---
    const cowMarks = (c, back, S) => { if (back) { smooth(c, [-9, S.top + 3, -2, S.top + 1, -1.6, S.top + 8, -7, S.top + 9], '#a9714c'); smooth(c, [3, S.top + 7, 9, S.top + 6, 8, S.belly - 2, 4, S.belly - 3], '#a9714c'); } else smooth(c, [4, S.top + 4, 9, S.top + 3, 10, S.top + 10, 5, S.top + 10], '#a9714c'); };
    const COW = {
        f: '#fdf8ee', lo: '#d9cfc2', hi: '#f6ece0', w: 11.5, top: -25, belly: -7, dx: 6.4, lw: 4.4, nail: '#6a5049', hy: -20, marks: cowMarks, long: 17, snout: [6, 2, 4, 3.4, '#f4b9b0'], coat(c, at) { for (const [u, v, a, b] of [[0.08, 0.26, 5, 4], [0.62, 0.3, 5, 4.4], [0.34, 0.74, 3.4, 2.6]]) ell(c, ...at(u, v), a, b, '#a9714c', null, 0, 0.2); }, light: 'rgba(255,255,255,0.5)',
        face(c) {
            for (const d of [-1, 1]) ell(c, d * 8.6, -3, 4.4, 2.3, d < 0 ? '#a9714c' : '#f3d9c4', INK, 1.1, d * -0.35);
            for (const k of [-1, 1]) { line(c, [k * 4, -7, k * 7, -9, k * 6.2, -12.6], INK, 3.6); line(c, [k * 4, -7, k * 7, -9, k * 6.2, -12.6], '#f0e2bf', 1.7); }
            smooth(c, [-7, -7.6, 0, -9.4, 7, -7.6, 6.8, 2, 4.4, 9, -4.4, 9, -6.8, 2], '#fdf8ee', INK, 1.4); smooth(c, [-6.6, -7, -1.4, -8.6, -1.8, -4.6, -3, -4.2, -6.4, -5], '#a9714c');
            ell(c, 0, 6, 6.6, 4.4, '#f4b9b0', INK, 1.2); for (const d of [-1, 1]) ell(c, d * 2.4, 5.4, 0.9, 1.2, '#a8605f'); line(c, [-2, 8.4, 2, 8.4], '#a8605f', 0.9);
            eyes(c, 3.8, -1.4, 1.5);
        },
        nape(c) {
            for (const d of [-1, 1]) ell(c, d * 8.4, -7, 4.2, 2.3, d < 0 ? '#a9714c' : '#f3d9c4', INK, 1.1, d * -0.35);
            for (const k of [-1, 1]) { line(c, [k * 4, -10, k * 7, -12, k * 6.2, -15.6], INK, 3.6); line(c, [k * 4, -10, k * 7, -12, k * 6.2, -15.6], '#f0e2bf', 1.7); }
            smooth(c, [-6.6, -9, 0, -12, 6.6, -9, 6, 3, -6, 3], '#fdf8ee', INK, 1.4); smooth(c, [-6, -8.4, 0, -11, 1, -4, -5, -2], '#a9714c');
        },
        tail(c, t) { const s = Math.sin(t * 0.3) * 2.4; rope([0, 0, s * 0.4, 7, s, 13], 1.4, '#fbf5ea')(c); ell(c, s, 14.6, 2, 3, '#8d5f45', INK, 0.9); },
    };

    // The aurochs has a broad forehead with a curl on it and the longest horns.
    const bullHorns = (c, y) => { for (const [col, w] of [[INK, 5.4], ['#efe4c8', 3.4]]) for (const d of [-1, 1]) line(c, [d * 5, y, d * 13, y - 3, d * 15.4, y - 9, d * 12.6, y - 14], col, w); for (const d of [-1, 1]) line(c, [d * 14.4, y - 10.4, d * 12.6, y - 14], '#5b4a42', 2.2); };
    const bullFace = (c) => {
        bullHorns(c, -8);
        for (const d of [-1, 1]) ell(c, d * 10.4, -4.4, 4.6, 2.3, '#432f2a', INK, 1.1, d * -0.3);
        smooth(c, [-8.4, -9, 0, -11.6, 8.4, -9, 8, 1, 5.4, 11, 0, 12.6, -5.4, 11, -8, 1], '#5b4238', INK, 1.6);
        smooth(c, [-6, -10, 0, -13, 6, -10, 4, -5.6, 1.6, -7, 0, -4.4, -1.6, -7, -4, -5.6], '#80604e', INK, 1);
        ell(c, 0, 8, 6.6, 4.6, '#c9b49c', INK, 1.2); for (const d of [-1, 1]) ell(c, d * 2.6, 7.4, 1, 1.2, INK); line(c, [-2.4, 10.6, 2.4, 10.6], '#6b4c42', 1);
        eyes(c, 4.8, -1, 1.5); for (const d of [-1, 1]) line(c, [d * 7, -4, d * 3, -3.4], '#33262b', 1.3);
    };
    const AUROCHS = {
        f: '#5b4238', lo: '#432f2a', hi: '#4e382f', w: 14, top: -34, belly: -10, dx: 8, lw: 5.4, nail: '#2e2424', hy: -27, long: 19, snout: [7, 3, 5, 4, '#c9b49c'], coat(c, at) { line(c, [...at(0.05, 0.1), ...at(0.9, 0.08)], '#80604e', 4); }, light: 'rgba(168,134,104,0.75)', face: bullFace,
        nape(c) { bullHorns(c, -12); for (const d of [-1, 1]) ell(c, d * 10, -8.6, 4.4, 2.3, '#432f2a', INK, 1.1, d * -0.3); smooth(c, [-8, -13, 0, -16, 8, -13, 7, 3, -7, 3], '#5b4238', INK, 1.5); smooth(c, [-4, -14, 0, -16, 4, -14, 2, -8, -2, -8], '#80604e'); },
        tail(c, t) { const s = Math.sin(t * 0.3) * 2.6; rope([0, 0, s * 0.4, 9, s, 17], 1.8, '#5b4238')(c); ell(c, s, 19, 2.3, 3.6, '#432f2a', INK, 0.9); },
    };
    // From the side its head is turned to whoever looks at it.
    function aurochsSide(c, t, moving) {
        const f = '#5b4238', lo = '#432f2a', hi = '#80604e';
        shadow(c, 24, 6, 0, 0);
        for (const [x, k, col] of [[-12, -1, lo], [11, 1, lo], [-16, 1, f], [7, -1, f]]) { const a = x + (moving ? Math.sin(t) : 0) * k * 5, u = hoof(t, moving, k); limb(c, x, -13, a, -2.6 - u, 5, col); box(c, a - 2.8, -3.2 - u, 5.8, 3.2, 1, '#2e2424', INK, 0.9); }
        line(c, [-20, -29, -26, -22, -24, -11], INK, 3); line(c, [-20, -29, -26, -22, -24, -11], f, 1.4); ell(c, -24, -10, 2, 3, lo, INK, 0.9);
        smooth(c, [-21, -29, -8, -32, 4, -36, 15, -34, 18, -20, 11, -11, -8, -10, -20, -14], f, INK, 1.7); smooth(c, [-15, -28, -4, -31, 8, -33, 0, -27], hi); line(c, [-17, -29.4, -4, -31.6, 8, -34.6], '#a98668', 1.6);
        c.save(); c.translate(19, -27 + Math.sin(t * 0.08) * 0.6); c.scale(0.94, 0.94); bullFace(c); c.restore();
    }

    // horses: k holds the colors of the coat, the mane and the blaze.
    const horseKind = (k) => ({
        f: k.body, lo: k.lo, hi: null, w: 9.6, top: -30, belly: -11, dx: 5.4, lw: 4.4, nail: k.mane, hy: -40, light: 'rgba(255,236,206,0.22)', long: 19, reach: 7, lean: 0.34, snout: [6.4, 1, 3.4, 4, k.nose],
        neck(c, back) { if (back) return; smooth(c, [-6.4, -22, -5.4, -36, 5.4, -36, 6.4, -22, 4, -15, -4, -15], k.body, INK, 1.4); for (const d of [-1, 1]) smooth(c, [d * 4, -40, d * 7.6, -34, d * 7, -24, d * 4.6, -28], k.mane, INK, 1); },
        face(c) {
            for (const d of [-1, 1]) poly(c, [d * 1.6, -8, d * 5.6, -14.6, d * 5.8, -6.4], k.body, INK, 1.2);
            smooth(c, [-5.6, -8, 0, -10, 5.6, -8, 5.4, 0, 3.8, 10, 0, 12, -3.8, 10, -5.4, 0], k.body, INK, 1.5);
            smooth(c, [-1.7, -5, 1.7, -5, 1.3, 6, -1.3, 6], k.blaze); smooth(c, [-3.7, 7.4, 0, 6, 3.7, 7.4, 3, 11, 0, 11.8, -3, 11], k.nose);
            for (const d of [-1, 1]) ell(c, d * 1.8, 9, 0.8, 1, k.mane);
            smooth(c, [-4, -9, 0, -12.4, 4, -9, 2, -4, 0.6, -2, -1, -4.6, -3, -4], k.mane, INK, 1); eyes(c, 4.1, -2.4, 1.35);
        },
        nape(c) {
            for (const d of [-1, 1]) poly(c, [d * 1.2, -7, d * 5.2, -13.6, d * 5.4, -5], k.body, INK, 1.2);
            smooth(c, [-5.2, -7, 0, -9.4, 5.2, -7, 6, 6, 6.6, 18, -6.6, 18, -6, 6], k.body, INK, 1.5);
            smooth(c, [-2.8, -9, 0, -11.4, 2.8, -9, 3.4, 4, 2.6, 15, 0, 17, -2.6, 15, -3.4, 4], k.mane, INK, 1.1);
        },
        ty: -25,
        tail(c, t) { const s = Math.sin(t * 0.4) * 1.8; smooth(c, [-2.6, 0, 2.6, 0, 4 + s, 10, 2 + s, 20, -2 + s, 20, -4 + s * 0.6, 9], k.mane, INK, 1.2); line(c, [0, 3, s, 16], 'rgba(255,240,220,0.18)', 1.2); },
    });
    const HORSE = horseKind({ body: '#a5673f', lo: '#7e4b30', mane: '#4d322b', blaze: '#f3e6d2', nose: '#7e4b30' }), WILD_HORSE = horseKind({ body: '#b8956a', lo: '#8f6f4c', mane: '#3f3230', blaze: '#d9c19a', nose: '#dcc6a2' });
    // What is on the back of a horse that is ridden.
    const saddle = (cloth, seat) => (c, back, S, aside) => { if (aside) { smooth(c, [-11, -30, -1, -34, 9, -30, 9.6, -16, 0, -12.6, -10.4, -15.4], cloth, INK, 1.3); if (seat) { line(c, [-10, -16.6, 0, -14, 9, -17.4], '#d9b04e', 1.6); smooth(c, [-9, -31, -3, -34.6, 6, -33, 7, -28.6, -1, -26.6, -8, -27.4], '#8a5a3a', INK, 1.3); } return; } smooth(c, [-10.4, -30, 0, -32, 10.4, -30, 10.6, -17, 0, -15.4, -10.6, -17], cloth, INK, 1.3); if (seat) { line(c, [-10, -18, 0, -16.4, 10, -18], '#d9b04e', 1.6); smooth(c, back ? [-5.4, -33, 0, -36, 5.4, -33, 5, -28, 0, -27, -5, -28] : [-5, -31, 0, -33, 5, -31, 4, -28, -4, -28], '#8a5a3a', INK, 1.3); } };
    const TAME = { ...HORSE, over: saddle('#c65b4e', false) };
    const steedOf = () => ({ ...HORSE, over: saddle(Art.side ? '#35466e' : '#7a4d8a', true), face(c, t, S) { HORSE.face(c, t, S); line(c, [-4.6, 3, 0, 4.4, 4.6, 3], '#5f4030', 1.5); line(c, [-5.4, -4, 0, -5.4, 5.4, -4], '#d9b04e', 1.4); } });

    const DEER = {
        f: '#b27a4c', lo: '#8c5c3a', hi: '#ecdcc2', w: 7.6, top: -28, belly: -13, dx: 4.6, lw: 3, nail: '#4a3630', hy: -38, long: 16, reach: 6, lean: 0.3, snout: [5.4, 0.6, 3, 2.6, '#ecdcc2'], coat(c, at, away) { for (const [u, v] of [[0.05, 0.2], [0.25, 0.34], [0.42, 0.18], [0.6, 0.36], [0.78, 0.2], [0.16, 0.54]]) ell(c, ...at(u, v), 1.2, 1, '#ecdcc2'); if (away) ell(c, ...at(-0.1, 0.55), 3.4, 4.4, '#ecdcc2'); },
        marks(c, back, S) { if (back) { ell(c, 0, S.top + 9, 5, 5.6, '#ecdcc2'); } for (const [x, y] of [[-5, -25], [5, -25], [-3, -22.4], [3, -22.4]]) if (back) ell(c, x, y, 1, 0.9, '#ecdcc2'); },
        antlers(c) { for (const [col, w] of [[INK, 3], ['#a98c68', 1.6]]) for (const d of [-1, 1]) { line(c, [d * 2, -6, d * 6, -13, d * 4.6, -22], col, w); line(c, [d * 5.4, -12, d * 10.4, -17], col, w * 0.86); line(c, [d * 5.6, -16, d * 9, -22.6], col, w * 0.86); } },
        neck(c, back) { if (!back) { smooth(c, [-4.6, -20, -3.6, -34, 3.6, -34, 4.6, -20, 0, -14], '#b27a4c', INK, 1.3); smooth(c, [-2.6, -21, 0, -31, 2.6, -21, 0, -17], '#ecdcc2'); } },
        face(c, t, S) { S.antlers(c); for (const d of [-1, 1]) { ell(c, d * 7, -4.4, 4, 1.9, '#8c5c3a', INK, 1, d * -0.45); ell(c, d * 7, -4.2, 2.2, 0.9, '#e0b494', null, 0, d * -0.45); } smooth(c, [-4.8, -6, 0, -8, 4.8, -6, 4, 1, 2.4, 6.6, 0, 7.6, -2.4, 6.6, -4, 1], '#b27a4c', INK, 1.4); smooth(c, [-2.4, 3.4, 0, 1.4, 2.4, 3.4, 1.8, 7, 0, 7.4, -1.8, 7], '#ecdcc2'); ell(c, 0, 4.8, 1.7, 1.3, INK); eyes(c, 3.4, -1.6, 1.3); },
        nape(c, t, S) { S.antlers(c); for (const d of [-1, 1]) ell(c, d * 6.6, -4.4, 4, 1.9, '#8c5c3a', INK, 1, d * -0.45); smooth(c, [-4.6, -5, 0, -8, 4.6, -5, 4.4, 6, 5, 16, -5, 16, -4.4, 6], '#b27a4c', INK, 1.4); },
        ty: -23, tail(c, t) { smooth(c, [-2.4, 0, 2.4, 0, 2.2, 5 + Math.sin(t * 0.5), 0, 7.6, -2.2, 5], '#f6ecd8', INK, 1); },
    };
    const rabbitEars = (c, t) => { for (const d of [-1, 1]) { c.save(); c.translate(d * 2.4, -4); c.rotate(d * (0.16 + Math.sin(t * 0.3) * 0.04)); ell(c, 0, -5.6, 2.1, 6, '#b39674', INK, 1.1); ell(c, 0, -5.4, 1, 4, '#dba79a'); c.restore(); } };
    function rabbitTo(c, t, moving, dir) {
        const hop = moving ? Math.abs(Math.sin(t)) * 5 : 0, f = '#b39674', hi = '#e6d8c0';
        shadow(c, 7.4, 2.8, 0, 0); c.save(); c.translate(0, -hop);
        for (const d of [-1, 1]) ell(c, d * 4, -1.6, 3, 1.7, f, INK, 0.9);
        if (DIAGONAL[dir]) {
            const away = dir === 'up-right', head = () => { c.save(); c.translate(4.6, away ? -13.4 : -10.6); rabbitEars(c, t); if (away) { ell(c, 3.6, 1.4, 2, 1.6, hi, INK, 1); ell(c, 0, 0, 5, 4.6, f, INK, 1.3); } else { ell(c, 0, 0, 5.4, 4.8, f, INK, 1.3); ell(c, 2.6, 2, 2.6, 1.7, hi); ell(c, 3, 0.9, 1.1, 0.8, '#c1746c'); for (const x of [-1, 4]) eye(c, x, -0.8, 1.15); } c.restore(); };
            if (away) head(); ell(c, -5.6, -5, 2.6, 2.4, '#f6f0e4', INK, 1); ell(c, 2, away ? -7.4 : -5.8, 4.6, 4.6, f, INK, 1.3); ell(c, -1.6, away ? -6 : -7, 6, 5.2, f, INK, 1.4); if (away) ell(c, -3.4, -3.8, 2.6, 2.4, '#f6f0e4', INK, 1); else { ell(c, 3, -4.6, 2.8, 2.8, hi); head(); }
            c.restore(); return;
        }
        if (dir === 'up') { c.save(); c.translate(0, -12); rabbitEars(c, t); ell(c, 0, 0, 5, 4.6, f, INK, 1.3); c.restore(); ell(c, 0, -6, 6.6, 5.8, f, INK, 1.4); ell(c, 0, -4, 2.8, 2.6, '#f6f0e4', INK, 1); }
        else { ell(c, 0, -6, 6.2, 5.6, f, INK, 1.4); ell(c, 0, -4.4, 3.6, 3.4, hi); c.save(); c.translate(0, -11); rabbitEars(c, t); ell(c, 0, 0, 5.4, 4.8, f, INK, 1.3); for (const d of [-1, 1]) ell(c, d * 1.7, 2.2, 2, 1.5, hi); ell(c, 0, 0.9, 1.1, 0.8, '#c1746c'); eyes(c, 3, -0.8, 1.15); c.restore(); }
        c.restore();
    }
    const MAMMOTH = {
        f: '#7c5a46', lo: '#5c4236', w: 24, top: -65, belly: -20, dx: 13.4, lw: 11.4, paw: '#5c4236', hy: -52, long: 30, reach: 11, lean: 0.12, coat(c, at) { for (let i = 0; i <= 9; i++) { const [x, y] = at(i / 9, 0.98); for (const [w, col] of [[3.8, INK], [2.6, i % 2 ? '#7c5a46' : '#5c4236']]) line(c, [x, y - 10, x - 0.8, y - 2, x + 0.8, y + 5], col, w); } ell(c, ...at(0.2, 0.2), 10, 4, '#a07a5e', null, 0, 0.2); }, light: 'rgba(190,150,116,0.5)',
        marks(c) { for (let i = -5; i <= 5; i++) { const x = i * 4, y = -20 + Math.abs(i) * 0.6; line(c, [x, y - 8, x - 0.6, y, x + 0.8, y + 7 - Math.abs(i) * 0.7], INK, 3.6); line(c, [x, y - 8, x - 0.6, y, x + 0.8, y + 7 - Math.abs(i) * 0.7], i % 2 ? '#7c5a46' : '#5c4236', 2.4); } },
        face(c, t) {
            const s = Math.sin(t * 0.4) * 2.4;
            for (const d of [-1, 1]) smooth(c, [d * 11, -10, d * 21, -11, d * 23, 2, d * 16, 9, d * 11, 5], '#5c4236', INK, 1.5);
            line(c, [0, 2, s * 0.4, 18, s, 32], INK, 11.4); line(c, [0, 2, s * 0.4, 18, s, 32], '#7c5a46', 8.8);
            smooth(c, [-14, -12, -6, -24, 6, -24, 14, -12, 13, 4, 6, 12, -6, 12, -13, 4], '#7c5a46', INK, 1.9);
            for (const y of [13, 19, 25]) line(c, [-3.4 + s * (y / 32), y, 3.4 + s * (y / 32), y], '#5c4236', 1.1);
            smooth(c, [-9, -19, -3, -31, 4, -30, 10, -19, 5, -15, 0, -18, -5, -15], '#5c4236', INK, 1.4); smooth(c, [-5, -13, 0, -16, 5, -13, 3, -6, -3, -6], '#a07a5e');
            for (const [col, w] of [[INK, 7], ['#f2e8d2', 4.6]]) for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 7, 8); c.bezierCurveTo(d * 12, 26, d * 24, 28, d * 20, 10); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
            eyes(c, 8, -5, 1.7); for (const d of [-1, 1]) line(c, [d * 11, -9.4, d * 5, -8.4], INK, 1.6);
        },
        nape(c) { for (const d of [-1, 1]) smooth(c, [d * 9, -10, d * 20, -12, d * 22, 0, d * 14, 6], '#5c4236', INK, 1.5); smooth(c, [-13, -8, -5, -20, 5, -20, 13, -8, 12, 10, -12, 10], '#7c5a46', INK, 1.8); smooth(c, [-8, -14, 0, -26, 8, -14, 0, -10], '#5c4236', INK, 1.3); },
        ty: -52, tail(c, t) { const s = Math.sin(t * 0.4) * 3; rope([0, 0, s * 0.4, 13, s, 24], 3, '#7c5a46')(c); ell(c, s, 27, 3, 4.4, '#5c4236', INK, 1); },
    };
    const BOAR = {
        f: '#7d5a48', lo: '#5c4038', hi: '#a07a5e', w: 11, top: -26, belly: -7, dx: 6, lw: 3.8, nail: '#3d2c2c', hy: -16, long: 15, snout: [6.4, 1, 3.4, 3, '#d99a8c'],
        over(c, back, S, aside) { if (aside) { const k = back ? -0.36 : 0.36, p = []; for (let i = 0; i <= 12; i++) { const x = -13 + i * 2.2; p.push(x, -24.6 + x * k - (i % 2) * 6); } poly(c, [...p, 11, -21 + 11 * k, -12, -21 - 12 * k], '#5c4038', INK, 1.2); return; } poly(c, [-6, -24, -5, -30, -2.4, -26.6, 0, -33, 2.4, -26.6, 5, -30, 6, -24, 0, -22], '#5c4038', INK, 1.2); },
        face(c) { for (const d of [-1, 1]) poly(c, [d * 3, -7, d * 8.6, -13.4, d * 8.4, -4], '#5c4038', INK, 1.2); smooth(c, [-7.6, -6, 0, -8.6, 7.6, -6, 7, 3, 0, 7, -7, 3], '#7d5a48', INK, 1.5); ell(c, 0, 3.4, 4.2, 3.2, '#d99a8c', INK, 1.2); for (const d of [-1, 1]) { ell(c, d * 1.5, 3.2, 0.7, 1, INK); smooth(c, [d * 4, 5, d * 6.4, 3.4, d * 7.6, -2, d * 5.2, 0.4], '#fdf6e4', INK, 1); } fierce(c, 4, -2.4, '#ffb25c'); },
        nape(c) { for (const d of [-1, 1]) poly(c, [d * 2.4, -10, d * 7.6, -17, d * 7.6, -8], '#5c4038', INK, 1.2); smooth(c, [-6.6, -9, 0, -12, 6.6, -9, 6, 2, -6, 2], '#7d5a48', INK, 1.4); },
        ty: -19, tail(c, t) { const s = Math.sin(t * 0.8); rope([0, 0, 2 + s, 3, -1 + s, 5, 1.4 + s, 8], 1.4, '#7d5a48')(c); },
    };

    // --- Those that hunt ---
    const pricked = (f, inner) => (c, y) => { for (const d of [-1, 1]) { poly(c, [d * 1.6, y + 1, d * 6.6, y - 8, d * 8, y + 2.6], f, INK, 1.3); poly(c, [d * 3.6, y, d * 6.2, y - 4.8, d * 6.8, y + 1.4], inner); } };
    const wolfKind = (f, lo, hi, eyeCol, paint) => {
        const ears = pricked(f, lo);
        return {
            f, lo, hi, w: 7.6, top: -21, belly: -8, dx: 4.6, lw: 3.5, hy: -23, light: lo, long: 15, reach: 5, lean: 0.3, snout: [6, 1.4, 3.6, 2.4, hi], coat(c, at) { if (paint) for (const u of [0.18, 0.42, 0.66]) line(c, [...at(u, 0.08), ...at(u + 0.08, 0.6)], paint, 1.6); },
            marks(c, back) { if (paint && back) for (const y of [-17, -13]) line(c, [-4, y, 0, y + 1.6, 4, y], paint, 1.5); },
            face(c) {
                ears(c, -5); smooth(c, [-8.6, -2, -6, -7, 0, -8.4, 6, -7, 8.6, -2, 5, 4, 0, 8, -5, 4], f, INK, 1.5);
                for (const d of [-1, 1]) smooth(c, [d * 8, -1, d * 3, -0.4, d * 1.8, 6, d * 5, 4], hi); smooth(c, [-3.2, 0, 0, -1.6, 3.2, 0, 2.4, 6, 0, 7.8, -2.4, 6], hi, INK, 0.8);
                ell(c, 0, 2.4, 1.9, 1.5, INK); line(c, [0, 3.6, 0, 5.4], INK, 1); for (const d of [-1, 1]) poly(c, [d * 1, 5.6, d * 1.7, 8, d * 2.4, 5.2], '#fff', INK, 0.5);
                fierce(c, 4, -2.4, eyeCol); if (paint) { line(c, [0, -7.6, 0, -4], paint, 1.8); for (const d of [-1, 1]) line(c, [d * 7.6, 0, d * 5, 1], paint, 1.3); }
            },
            nape(c) { ears(c, -6); smooth(c, [-7.6, -2, -5, -8, 0, -9.4, 5, -8, 7.6, -2, 6, 6, -6, 6], f, INK, 1.5); },
            ty: -18, tail(c, t) { const s = Math.sin(t * 0.5) * 2; smooth(c, [-2, 0, 2, 0, 4.4 + s, 8, 2 + s, 15, -2 + s, 15, -4 + s, 8], f, INK, 1.4); smooth(c, [-2 + s, 11, 2 + s, 11, 1.2 + s, 15, -1.2 + s, 15], hi); },
        };
    };
    const WOLF_E = wolfKind('#4c4a5a', '#34323f', '#d9d4cf', '#ffb23c', '#c23a30');
    const BEAR = (f, lo, hi, nose, bib) => ({
        f, lo, w: 18, top: -41, belly: -12, dx: 10, lw: 8.6, hy: -38, light: hi, long: 23, reach: 9, snout: [10, 1, 4.6, 4, hi],
        face(c) {
            for (const d of [-1, 1]) { ell(c, d * 9.4, -10, 4.6, 4.6, f, INK, 1.4); ell(c, d * 9.4, -9.4, 2.3, 2.3, nose); }
            if (bib) poly(c, [-11, 10, 0, 20, 11, 10, 8, 16, 0, 25, -8, 16], '#ece6d8', INK, 1);
            smooth(c, [-12, -4, -7, -11.6, 7, -11.6, 12, -4, 10.6, 7, 0, 12, -10.6, 7], f, INK, 1.7); smooth(c, [-5.6, 1, 0, -2, 5.6, 1, 5, 8, 0, 10.4, -5, 8], hi, INK, 1.2);
            ell(c, 0, 1.4, 2.8, 2, '#33262b'); smooth(c, [-3, 5.4, 0, 4.4, 3, 5.4, 2, 9, -2, 9], '#8e3a3e', INK, 0.9); for (const d of [-1, 1]) poly(c, [d * 2.4, 5, d * 1.6, 7.6, d * 0.9, 5], '#fff'); fierce(c, 5.4, -3.4, '#ffb25c');
        },
        nape(c) { for (const d of [-1, 1]) ell(c, d * 9, -12, 4.6, 4.6, lo, INK, 1.4); smooth(c, [-11, -6, -6, -14, 6, -14, 11, -6, 10, 6, -10, 6], f, INK, 1.6); },
        ty: -30, tail(c) { poly(c, [-3, 0, 3, 0, 4, 5, 1.6, 4.4, 0, 7.6, -1.6, 4.4, -4, 5], lo, INK, 1.2); },
    });
    // big cats. mark paints the coat and the face.
    const catKind = (k) => ({
        f: k.f, lo: k.lo, hi: k.hi, w: k.w, top: k.top, belly: k.belly, dx: k.w * 0.56, lw: k.lw, hy: k.hy, paw: k.paw, long: k.w * 1.75, reach: k.w * 0.6, snout: [k.r * 0.8, 2.4, 2.6, 2.4, k.hi], coat: k.coat, light: 'rgba(255,250,230,0.25)', marks: k.marks,
        face(c, t) {
            const r = k.r; for (const d of [-1, 1]) if (k.round) { ell(c, d * r * 0.74, -r * 0.74, r * 0.3, r * 0.3, k.earL && d < 0 ? k.earL : k.f, INK, 1.2); ell(c, d * r * 0.74, -r * 0.7, r * 0.14, r * 0.14, k.dark); } else poly(c, [d * r * 0.28, -r * 0.8, d * r * 0.86, -r * 1.42, d * r * 0.94, -r * 0.4], k.earL ? (d < 0 ? k.earL : k.earR) : k.f, INK, 1.2);
            smooth(c, [-r, -r * 0.1, -r * 0.66, -r * 0.82, 0, -r * 0.94, r * 0.66, -r * 0.82, r, -r * 0.1, r * 0.66, r * 0.64, 0, r * 0.86, -r * 0.66, r * 0.64], k.f, INK, 1.6);
            if (k.faceMarks) k.faceMarks(c, r);
            for (const d of [-1, 1]) ell(c, d * r * 0.26, r * 0.38, r * 0.32, r * 0.26, k.hi, INK, 0.8); smooth(c, [-r * 0.26, r * 0.54, r * 0.26, r * 0.54, r * 0.16, r * 0.84, -r * 0.16, r * 0.84], '#8e2a30', INK, 0.8);
            poly(c, [-r * 0.2, r * 0.02, r * 0.2, r * 0.02, 0, r * 0.26], '#c1655c', INK, 0.8);
            for (const d of [-1, 1]) poly(c, [d * r * 0.36, r * 0.5, d * r * 0.26, r * 0.5 + k.fang, d * r * 0.14, r * 0.54], '#fdf6e4', INK, 0.8);
            fierce(c, r * 0.44, -r * 0.24, k.eye, true); if (k.after) k.after(c, r, t);
        },
        nape(c) { const r = k.r; for (const d of [-1, 1]) if (k.round) ell(c, d * r * 0.7, -r * 0.8, r * 0.3, r * 0.3, k.lo, INK, 1.2); else poly(c, [d * r * 0.24, -r * 0.84, d * r * 0.8, -r * 1.44, d * r * 0.9, -r * 0.4], k.earL ? (d < 0 ? k.earL : k.earR) : k.lo, INK, 1.2); smooth(c, [-r * 0.94, -r * 0.1, -r * 0.6, -r * 0.84, 0, -r * 0.96, r * 0.6, -r * 0.84, r * 0.94, -r * 0.1, r * 0.8, r * 0.7, -r * 0.8, r * 0.7], k.f, INK, 1.5); if (k.napeMarks) k.napeMarks(c, r); },
        ty: k.top + 6, tail: k.tail,
    });
    const longTail = (f, mark) => (c, t) => {
        const s = Math.sin(t * 0.4) * 3, way = () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(1, 11, 14 + s, 10, 11 + s, -7); c.stroke(); };
        c.strokeStyle = INK; c.lineWidth = 5; way(); c.strokeStyle = f; c.lineWidth = 3; way();
        ell(c, 11 + s, -7, 2.1, 2.7, mark, INK, 0.7); line(c, [1.6, 6, 4.2, 3.6], mark, 1.5); line(c, [8 + s * 0.7, 6.6, 7 + s * 0.7, 3.4], mark, 1.5);
    };
    const dots = (col, hollow, list) => (c, at) => { for (const [u, v] of list) ell(c, ...at(u, v), 2.1, 1.6, hollow ? null : col, hollow ? col : null, 1.3); };
    const SABRE = catKind({ f: '#c49a62', lo: '#9c7648', hi: '#eedcba', dark: '#8f6a42', w: 11, top: -27, belly: -9, lw: 5.2, hy: -26, r: 11, fang: 8.6, eye: '#f2c94c',
        marks(c, back) { for (const [x, y] of back ? [[-6, -21], [0, -23], [6, -20], [-3, -16], [4, -15], [-8, -15]] : [[-8, -20], [8, -20]]) ell(c, x, y, 2.2, 1.6, '#8f6a42'); }, napeMarks(c, r) { for (const [x, y] of [[-3, -4], [3, -3], [0, 1]]) ell(c, x, y, 1.8, 1.4, '#8f6a42'); },
        coat: dots('#8f6a42', false, [[0.02, 0.2], [0.2, 0.5], [0.34, 0.16], [0.5, 0.46], [0.64, 0.2], [0.1, 0.7], [0.8, 0.5]]), tail(c, t) { const s = Math.sin(t * 0.5) * 1.6; rope([0, 0, s, 5, s * 1.4, 8], 3.6, '#c49a62')(c); } });
    const TIGER = catKind({ f: '#dd8d3e', lo: '#b56c2c', hi: '#f7ecd6', dark: '#3a2a2c', w: 10.6, top: -26, belly: -9, lw: 5, hy: -26, r: 11, fang: 3.4, eye: '#f2c94c',
        marks(c, back) { for (const y of back ? [-22, -18, -14] : [-20, -15]) for (const d of [-1, 1]) line(c, [d * 10, y, d * 5, y + 1.6, d * (back ? 1.6 : 6), y + 2.4], '#3a2a2c', 1.9); },
        faceMarks(c, r) { for (const d of [-1, 1]) { line(c, [d * 1.8, -r * 0.9, d * 1.6, -r * 0.56], '#3a2a2c', 1.5); line(c, [d * r * 0.94, -1.6, d * r * 0.62, -0.6], '#3a2a2c', 1.5); line(c, [d * r * 0.88, 2.6, d * r * 0.6, 2.4], '#3a2a2c', 1.5); } line(c, [0, -r * 0.92, 0, -r * 0.5], '#3a2a2c', 1.5); },
        napeMarks(c, r) { for (const y of [-6, -2, 2]) line(c, [-4, y, 0, y + 1.4, 4, y], '#3a2a2c', 1.6); }, coat(c, at) { for (const u of [-0.12, 0.08, 0.28, 0.48, 0.68, 0.88]) line(c, [...at(u, 0.02), ...at(u + 0.05, 0.34), ...at(u, 0.66)], '#3a2a2c', 2); }, tail: longTail('#dd8d3e', '#3a2a2c') });
    const spots = (list) => (c) => { for (const [x, y] of list) ell(c, x, y, 1.9, 1.5, null, '#5b3426', 1.3); };
    const JAGUAR_W = catKind({ f: '#e3a648', lo: '#bd7f34', hi: '#fbe9c2', dark: '#5b3426', w: 9.2, top: -22, belly: -8, lw: 4.2, hy: -22, r: 9.6, fang: 3, eye: '#d8ee7a', round: true, paw: '#fbe9c2',
        marks(c, back) { spots(back ? [[-5, -18], [0, -19.6], [5, -18], [-3, -14], [3, -13.6], [-7, -13], [7, -13]] : [[-7, -17], [7, -17], [-6, -12], [6, -12]])(c); }, faceMarks(c) { for (const [x, y] of [[-2.4, -6.4], [2.4, -6.4], [0, -4.6], [-6.4, 0.6], [6.4, 0.6]]) ell(c, x, y, 0.9, 0.8, '#5b3426'); }, napeMarks: spots([[-3, -3], [3, -3], [0, 1]]), coat: dots('#5b3426', true, [[0, 0.24], [0.16, 0.56], [0.28, 0.16], [0.42, 0.5], [0.56, 0.2], [0.7, 0.54], [0.82, 0.22], [0, 0.72]]), tail: longTail('#e3a648', '#5b3426') });
    const JAGUAR_E = catKind({ f: '#e4ddd0', lo: '#b9afa2', hi: '#f8f4ea', dark: '#3a3038', earL: '#3a3038', earR: '#c8702e', w: 9.2, top: -22, belly: -8, lw: 4.2, hy: -23, r: 9.8, fang: 3, eye: '#e8d84a', paw: '#f8f4ea',
        marks(c, back) { if (back) { smooth(c, [-8, -19, -2, -21, -2, -14, -7, -13], '#c8702e'); smooth(c, [2, -17, 7, -18, 7, -11, 3, -11], '#3a3038'); } }, faceMarks(c) { smooth(c, [-8, -4, -4, -8, -1, -6.6, -3, -2.6, -6.6, -1], '#3a3038'); smooth(c, [8, -4, 4, -8, 1, -6.6, 3, -2.6, 6.6, -1], '#c8702e'); },
        coat(c, at) { ell(c, ...at(0.1, 0.34), 5, 3.8, '#c8702e', null, 0, 0.3); ell(c, ...at(0.62, 0.26), 5, 3.4, '#3a3038', null, 0, 0.3); },
        after(c, r) { line(c, [-5, r * 0.94, 0, r * 1.06, 5, r * 0.94], '#b8382e', 2); ell(c, 0, r * 1.16, 1.8, 1.8, '#c9a24a', INK, 0.8); },
        tail(c, t) { const w = Math.sin(t * 0.4) * 2.4; for (const [d, col] of [[-1, '#3a3038'], [1, '#c8702e']]) { const ex = d * 10 + w, ey = -13 - d * w; line(c, [0, 0, d * 6, 3, ex, ey], INK, 5); line(c, [0, 0, d * 6, 3, ex, ey], '#e4ddd0', 2.8); smooth(c, [ex - 3, ey + 2, ex - 2.4, ey - 4, ex + w * 0.4, ey - 9, ex + 2.8, ey - 3, ex + 2.6, ey + 2], 'rgba(120,196,232,0.9)', col, 0.8); } } });

    // =====================================================================
    // Birds
    // =====================================================================
    const birdKind = (k) => (c, t, moving, dir) => {
        const s = moving ? Math.sin(t) : 0, peck = moving ? 0 : Math.max(0, Math.sin(t * 0.13) - 0.86) * 28;
        shadow(c, 8.4, 3, 0, 0);
        for (const d of [-1, 1]) { const y = Math.max(0, s * d) * 2; line(c, [d * 2.6, -5, d * 2.6, -1 - y], k.leg, 1.5); line(c, [d * 2.6 - 1.8, -0.4 - y, d * 2.6, -1.2 - y, d * 2.6 + 1.8, -0.4 - y], k.leg, 1.4); }
        const aside = DIAGONAL[dir];
        const head = () => {
            c.save(); c.translate(aside ? 4 : 0, aside < 0 ? -1.6 : aside ? 1 : 0); c.translate(0, -15.4 + (dir === 'up' ? 0 : peck * 0.7));
            for (const [x, y] of [[-1.8, -5], [0, -6.4], [1.8, -5]]) ell(c, x, y, 1.8, 2.2, '#d9534a', INK, 0.9);
            smooth(c, [-4.4, 4, -4.6, -2, 0, -5.4, 4.6, -2, 4.4, 4, 0, 6], k.head, INK, 1.3);
            if (aside > 0) { ell(c, 2.6, 4, 1.4, 2.1, '#d9534a', INK, 0.6); poly(c, [0.8, -0.4, 6.4, 1.6, 1.6, 3], '#f0ab3f', INK, 0.9); for (const x of [-1.2, 3.4]) eye(c, x, -1.4, 1.05); } else if (aside) poly(c, [4, -0.8, 7.4, 0.8, 4, 2], '#f0ab3f', INK, 0.9);
            else if (dir !== 'up') { for (const d of [-1, 1]) ell(c, d * 1.3, 3.8, 1.2, 1.9, '#d9534a', INK, 0.6); poly(c, [-1.8, 0, 1.8, 0, 0, 3.4], '#f0ab3f', INK, 0.9); eyes(c, 2.7, -1.2, 1.05); }
            c.restore();
        };
        if (aside) {
            const back = () => { c.save(); c.translate(-6.4, aside < 0 ? 1.4 : -1.6); c.rotate(-0.5); k.tail(c, aside > 0); c.restore(); };
            if (aside < 0) head(); else back();
            smooth(c, [-9, -12, -2, -14.6, 5, -14, 8, -9, 5, -3.6, -3, -3, -8.4, -6.4], k.body, INK, 1.4); smooth(c, [-6, -11, 0, -12, 2.4, -8.4, -1.4, -5.6, -5.4, -7], k.wing, INK, 0.9);
            if (aside < 0) back(); else head();
            return;
        }
        if (dir === 'up') { head(); smooth(c, [-8, -9, -5, -14, 5, -14, 8, -9, 5, -3.4, -5, -3.4], k.body, INK, 1.4); k.tail(c); return; }
        k.tail(c, true); smooth(c, [-8, -9, -5, -14, 5, -14, 8, -9, 5, -3.4, 0, -2.4, -5, -3.4], k.body, INK, 1.4); for (const d of [-1, 1]) smooth(c, [d * 8, -10, d * 5.4, -12, d * 5, -6, d * 7, -5], k.wing, INK, 0.9); head();
    };
    const chickenTo = birdKind({ body: '#fdf8ee', head: '#fdf8ee', wing: '#e6dac8', leg: '#d98a2f', tail(c, front) { const y = front ? -13 : -12; smooth(c, [-5, y + 3, -5.6, y - 4, -2, y - 6, 0, y - 4.4, 2, y - 6, 5.6, y - 4, 5, y + 3, 0, y + 5.6], '#f3eadb', INK, 1.2); for (const x of [-2, 2]) line(c, [x, y - 3, x * 0.7, y + 3], '#cbbba4', 0.9); } });
    const fowlTo = birdKind({ body: '#9b4a2c', head: '#dd9a3c', wing: '#c98a3a', leg: '#c98a3a', tail(c, front) { const y = front ? -12 : -9; for (const [a, col] of [[-0.8, '#24594f'], [0.8, '#24594f'], [-0.36, '#2f6f5f'], [0.36, '#2f6f5f'], [0, '#1f4a4a']]) { c.save(); c.translate(0, y); c.rotate(a); smooth(c, [-2, 2, -3, -7, 0, -13, 3, -7, 2, 2], col, INK, 1); c.restore(); } } });

    // =====================================================================
    // Dragons
    // =====================================================================
    function dragonTo(c, t, moving, dir) {
        const flap = Math.sin(t * 0.6) * 12, f = '#9c3b33', lo = '#6f2a2c', hi = '#e2b06a', S = { f, lo, dx: 17, lw: 11, belly: -22, paw: f }, sway = Math.sin(t * 0.5) * 5;
        if (DIAGONAL[dir]) {
            const away = dir === 'up-right', wing = (d, col) => { const k = d < 0 ? 1 : 0.8; smooth(c, [d * 4, -52, d * 14 * k, -92 - flap, d * 36 * k, -110 - flap, d * 62 * k, -92 - flap * 0.6, d * 52 * k, -80, d * 44 * k, -80, d * 38 * k, -64, d * 28 * k, -66, d * 20 * k, -52, d * 8, -44], col, INK, 1.9); for (const [x, y] of [[60, -92], [44, -78], [28, -66]]) line(c, [d * 7, -52, d * x * k, y - flap * 0.6], shade(col, 0.72), 1.8); };
            const horns2 = (y) => { for (const d of [-1, 1]) for (const [w, col] of [[6, INK], [3.4, '#f0e2c0']]) line(c, [d * 6, y, d * 10 - 5, y - 11, d * 14 - 12, y - 17], col, w); };
            quarter(c, {
                f, lo, hi: away ? null : hi, w: 23, top: -54, belly: -16, dx: 13, lw: 10, paw: f, long: 32, reach: 13, hy: -76, lean: 0.24, ty: -34, light: 'rgba(0,0,0,0)', snout: [12, 3, 7, 5, f],
                coat(k, at) { for (const u of [-0.1, 0.15, 0.4, 0.65, 0.9]) { const [x, y] = at(u, 0); poly(k, [x - 5, y + 3, x - 1, y - 8, x + 5, y + 3], lo, INK, 1.2); } },
                neck(k, back) { line(k, [-6, -38, 2, -58, 5, -76], INK, 21); line(k, [-6, -38, 2, -58, 5, -76], f, 17.8); if (!back) line(k, [1, -38, 7, -56, 9, -70], hi, 7); for (const [x, y] of [[-14, -48], [-8, -60], [-4, -72]]) poly(k, [x - 1, y + 5, x - 6, y - 5, x + 5, y - 1], lo, INK, 1.1); },
                over(k, back) { wing(1, back ? '#b54c3f' : lo); wing(-1, back ? '#b54c3f' : lo); },
                face(k) { horns2(-10); smooth(k, [-14, -8, -8, -17, 8, -17, 14, -8, 10, 4, 8, 14, 0, 18, -8, 14, -10, 4], f, INK, 1.9); smooth(k, [-7, 9, 0, 6, 7, 9, 5, 16, -5, 16], lo, INK, 1.2); for (const x of [-5, -1.6, 1.6, 5]) poly(k, [x - 1.6, 9.6, x, 14, x + 1.6, 9.6], '#fff', INK, 0.6); for (const d of [-1, 1]) { const x = d * 6.4 + 1.6; ell(k, d * 3 + 1, 4.4, 1.4, 1.2, INK); ell(k, x, -6, 3.4, 3, '#ffd34d', INK, 1.2); ell(k, x, -6, 1, 2.4, INK); line(k, [x + d * 5, -11.4, x - d * 3, -8], INK, 2.4); } },
                nape(k) { horns2(-8); smooth(k, [-12, -6, 0, -13, 12, -6, 11, 10, -11, 10], f, INK, 1.8); poly(k, [-5, 2, -1, -9, 5, 2], lo, INK, 1.1); },
                tail(k) { const way = away ? [0, 0, -12, 14, -28, 22 + sway, -44, 18 + sway] : [0, 0, -16, -8, -32, -10 + sway, -46, -20 + sway], e = way.slice(-2); line(k, way, INK, 13); line(k, way, f, 10); poly(k, [e[0] + 3, e[1] - 6, e[0] - 14, e[1] - 6, e[0] - 1, e[1] + 7], lo, INK, 1.4); },
            }, t, moving, away);
            return;
        }
        shadow(c, 50, 15, 0, 0);
        const wings = (col) => { for (const d of [-1, 1]) { smooth(c, [d * 10, -50, d * 24, -90 - flap, d * 48, -106 - flap, d * 76, -86 - flap * 0.6, d * 66, -76, d * 56, -76, d * 50, -62, d * 38, -64, d * 30, -50, d * 18, -42], col, INK, 1.9); for (const [x, y] of [[74, -86], [56, -74], [38, -62]]) line(c, [d * 14, -50, d * x, y - flap * 0.6], shade(col, 0.72), 1.8); } };
        const claws = () => { for (const d of [-1, 1]) for (const k of [-5, 0, 5]) ell(c, d * 17 + k, -1.2, 1.7, 1.4, '#f4ead2', INK, 0.7); };
        const horns = (y) => { for (const d of [-1, 1]) { line(c, [d * 7, y, d * 13, y - 10, d * 22, y - 15], INK, 6); line(c, [d * 7, y, d * 13, y - 10, d * 22, y - 15], '#f0e2c0', 3.4); } };
        if (dir === 'up') {
            c.save(); c.translate(sway * 0.4, -84); horns(-6); smooth(c, [-12, -6, 0, -13, 12, -6, 11, 10, -11, 10], f, INK, 1.8); c.restore();
            line(c, [0, -50, sway * 0.4, -76], INK, 20); line(c, [0, -50, sway * 0.4, -76], f, 16.6);
            legPair(c, S, t, moving, true); wings('#b54c3f');
            smooth(c, [-22, -46, 0, -58, 22, -46, 26, -30, 18, -16, 0, -13, -18, -16, -26, -30], f, INK, 2); legPair(c, S, t, moving, false); claws();
            const tail = [0, -30, sway * 0.4, -14, sway, 0]; line(c, tail, INK, 14); line(c, tail, f, 11); poly(c, [sway - 7, -1, sway, 10, sway + 7, -1], lo, INK, 1.4);
            for (const [y, k] of [[-74, 0.4], [-62, 0.3], [-50, 0], [-38, 0], [-26, 0.1], [-14, 0.4]]) poly(c, [sway * k - 5, y + 4, sway * k, y - 7, sway * k + 5, y + 4], lo, INK, 1.2);
            return;
        }
        const tail = [0, -40, 22 + sway, -62, 40 + sway, -56]; line(c, tail, INK, 12); line(c, tail, f, 9);
        wings(lo); legPair(c, S, t, moving, true);
        smooth(c, [-22, -46, 0, -58, 22, -46, 26, -30, 18, -16, 0, -13, -18, -16, -26, -30], f, INK, 2); smooth(c, [-11, -46, 0, -50, 11, -46, 13, -28, 8, -17, 0, -15, -8, -17, -13, -28], hi); for (const y of [-42, -35, -28, -21]) line(c, [-10, y, 0, y + 2.4, 10, y], shade(hi, 0.76), 1.4);
        legPair(c, S, t, moving, false); claws();
        c.save(); c.translate(sway * 0.3, -64 + Math.sin(t * 0.3) * 1.4);
        line(c, [0, 16, 0, 0], INK, 24); line(c, [0, 16, 0, 0], f, 20.6); line(c, [0, 18, 0, 4], hi, 9); horns(-10);
        smooth(c, [-14, -8, -8, -17, 8, -17, 14, -8, 10, 4, 8, 14, 0, 18, -8, 14, -10, 4], f, INK, 1.9); smooth(c, [-7, 9, 0, 6, 7, 9, 5, 16, -5, 16], lo, INK, 1.2); for (const x of [-5, -1.6, 1.6, 5]) poly(c, [x - 1.6, 9.6, x, 14, x + 1.6, 9.6], '#fff', INK, 0.6);
        for (const d of [-1, 1]) { ell(c, d * 3, 4.4, 1.4, 1.2, INK); ell(c, d * 7, -6, 3.4, 3, '#ffd34d', INK, 1.2); ell(c, d * 7, -6, 1, 2.4, INK); line(c, [d * 12, -11.4, d * 3.6, -8], INK, 2.4); } poly(c, [-3, -14, 0, -23, 3, -14], lo, INK, 1.1);
        c.restore();
    }
    // The ryu winds its way: its body follows the head up or down the screen.
    function ryuTo(c, t, moving, dir) {
        const f = '#3f8a7c', lo = '#2a5f5a', hi = '#e9dfae', n = 22, P = [], down = !dir.startsWith('up'), aside = DIAGONAL[dir] ? 1 : 0;
        shadow(c, 34 + aside * 12, 12, 0, 0);
        for (let i = 0; i <= n; i++) { const k = i / n; const wave = Math.sin(k * 8.4 - t * 0.9); P.push(aside ? [-46 + k * 86 + wave * 9 * (down ? -1 : 1), (down ? -66 + k * 34 : -18 - k * 44) + wave * (17 - k * 8),
            4 + Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.62) * 9.4] : [wave * (30 - k * 16), down ? -86 + k * 58 : -14 - k * 62, 4 + Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.62) * 9.4]); }
        const order = down ? P : [...P].reverse(), leg = (i) => { const [x, y] = P[i], k = Math.sin(t * 0.9 + i) * 3; for (const d of [-1, 1]) { limb(c, x + d * 8, y, x + d * 17, y + 8 + k * d, 5, f); for (const a of [-3, 1, 5]) line(c, [x + d * 17, y + 8 + k * d, x + d * (18 + a * 0.6), y + 14 + k * d], '#f4ead2', 1.8); } };
        const head = () => {
            const [hx, hy] = P[n]; c.save(); c.translate(hx + aside * 5, hy + (down ? 6 : -4)); if (aside) c.transform(0.94, 0, down ? 0.24 : -0.1, 1, 0, 0);
            smooth(c, [-10, -8, -24, -16, -20, -4, -28, 4, -16, 6, -12, 14, 12, 14, 16, 6, 28, 4, 20, -4, 24, -16, 10, -8], '#d9713c', INK, 1.5);
            for (const d of [-1, 1]) for (const [col, w] of [[INK, 5], ['#e9dfc4', 2.8]]) { line(c, [d * 5, -9, d * 10, -21, d * 18, -27], col, w); line(c, [d * 9, -19, d * 5, -29], col, w); }
            smooth(c, [-13, -5, -7, -13, 7, -13, 13, -5, 9, 6, 7, 15, 0, 18, -7, 15, -9, 6], f, INK, 1.9);
            if (down) { smooth(c, [-6, 10, 0, 8, 6, 10, 4, 16, -4, 16], lo, INK, 1.1); for (const x of [-4, 0, 4]) poly(c, [x - 1.5, 10.6, x, 14.4, x + 1.5, 10.6], '#fff', INK, 0.6); const k = Math.sin(t * 0.7) * 4; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 6, 8); c.quadraticCurveTo(d * 20, 4 + k, d * 24, 18 + k); c.strokeStyle = INK; c.lineWidth = 2.8; c.stroke(); c.strokeStyle = '#f0d9a0'; c.lineWidth = 1.4; c.stroke(); ell(c, d * 2.8, 5.4, 1.2, 1, INK); ell(c, d * 6.4, -4, 3.4, 3, '#ffd34d', INK, 1.2); ell(c, d * 6.4, -4, 1, 2.3, INK); line(c, [d * 11, -9, d * 3.4, -6.6], '#f4ead2', 2.4); } }
            else for (const y of [-8, 0, 8]) poly(c, [-4, y + 4, 0, y - 5, 4, y + 4], '#d9713c', INK, 1);
            c.restore();
        };
        if (!down) head();
        leg(7); leg(16);
        for (const [x, y, r] of order) { ell(c, x, y, r + 1.4, r + 1.4, INK); ell(c, x, y, r, r, f); if (down) ell(c, x, y + r * 0.44, r * 0.6, r * 0.42, hi); else poly(c, [x - 3.4, y + 2, x, y - r - 3, x + 3.4, y + 2], '#d9713c', INK, 0.9); }
        const [tx, ty] = P[0]; if (aside) smooth(c, [tx + 3, ty - 3, tx - 10, ty - 9, tx - 19, ty - 2, tx - 11, ty + 7, tx + 3, ty + 3], '#d9713c', INK, 1.3); else smooth(c, [tx - 3, ty, tx - 8, ty + (down ? -12 : 10), tx, ty + (down ? -20 : 17), tx + 8, ty + (down ? -12 : 10), tx + 3, ty], '#d9713c', INK, 1.3);
        if (down) head();
    }

    // =====================================================================
    // What rolls, coming and going. who(c, dir) draws someone sitting.
    // =====================================================================
    function carriageTo(c, t, moving, people, dir) {
        const color = Art.side ? '#3d4f7a' : '#8f2f3a', gold = '#d9b04e', hop = moving ? Math.sin(t * 2.1) * 0.7 : 0, up = dir === 'up';
        ell(c, 0, 0, 34, 12, 'rgba(24,22,36,0.26)');
        const horse = (y) => { c.save(); c.translate(0, y); Art.MOUNTS[1](c, t, moving, dir); c.restore(); };
        const driver = (y) => { c.save(); c.translate(0, y); people[0](c, dir); c.restore(); };
        const wheels = (y) => { for (const d of [-1, 1]) { box(c, d * 24 - 2.6, y - 23, 5.2, 24, 2.4, '#b98a5e', INK, 1.5); for (let i = 0; i < 4; i++) { const k = (i * 6 + t * 5) % 24; line(c, [d * 24 - 2.2, y - 22.4 + k, d * 24 + 2.2, y - 22.4 + k], '#8a5f40', 1.1); } ell(c, d * 27, y - 11, 1.6, 2.4, gold, INK, 0.8); } };
        const cabin = (y) => {
            c.save(); c.translate(0, y + hop); box(c, -21, -59, 42, 45, 7, color, INK, 1.8); box(c, -13, -53, 26, 20, 3, shade(color, 0.42), gold, 1.5);
            c.save(); c.beginPath(); c.rect(-12, -52, 24, 18); c.clip(); for (const [i, who] of people.slice(1, 3).entries()) { c.save(); c.translate(people.length > 2 ? i * 12 - 6 : 0, -16); c.scale(0.8, 0.8); who(c, dir); c.restore(); } c.restore();
            line(c, [-19, -29, 19, -29], gold, 1.8); box(c, -8, -26, 16, 9, 1.4, null, gold, 1.1);
            smooth(c, [-25, -57, -20, -65, 0, -69, 20, -65, 25, -57, 0, -55], shade(color, 0.72), INK, 1.7); for (const d of [-1, 1]) { ell(c, d * 20, -65, 2, 2.6, gold, INK, 0.8); box(c, d * 22 - 2.6, -47, 5.2, 7, 1.6, '#ffd98c', INK, 1); } c.restore();
        };
        if (up) { horse(-34); driver(-42); wheels(2); cabin(2); line(c, [-19, -9, 19, -9], INK, 4.4); line(c, [-19, -9, 19, -9], '#5d5964', 2.2); return; }
        wheels(-14); cabin(-14); box(c, -14, -44, 28, 7, 2, '#6b4031', INK, 1.4); driver(-40); box(c, -17, -36, 34, 12, 2.4, shade(color, 0.8), INK, 1.6); line(c, [-15, -30, 15, -30], gold, 1.3);
        for (const d of [-1, 1]) { line(c, [d * 13, -24, d * 10, -4], INK, 3.6); line(c, [d * 13, -24, d * 10, -4], '#6b4c3f', 2); } horse(10);
    }
    function bicycleTo(c, t, moving, dir, rider, look) {
        const a = moving ? t * 0.9 : 0.6, up = dir === 'up', lean = moving ? Math.sin(a) * 0.03 : 0, pants = look && (look.outfit === 'dress' ? look.skin : look.pants) || '#46547a', boots = look && look.boots || '#574338';
        ell(c, 0, 0, 11, 4, 'rgba(24,22,36,0.26)'); c.rotate(lean);
        const wheel = () => { box(c, -1.8, -20, 3.6, 20, 1.8, '#3a3640', INK, 1.2); line(c, [0, -18, 0, -2], '#76727e', 1); };
        const legs = () => { for (const d of [-1, 1]) { const y = -10 + Math.sin(a) * d * 4.6; limb(c, d * 3.4, -25, d * 6, -18 + (y + 10) * 0.5, 4.2, pants); limb(c, d * 6, -18 + (y + 10) * 0.5, d * 5, y, 3.8, pants); line(c, [0, y + 1.6, d * 6, y + 1.6], INK, 2.2); ell(c, d * 5, y + 0.6, 3, 2.3, boots, INK, 1.1); } };
        const bar = () => { line(c, [-11, -32, -8, -34, 8, -34, 11, -32], INK, 4); line(c, [-11, -32, -8, -34, 8, -34, 11, -32], '#dfe3ea', 2); line(c, [0, -20, 0, -33], INK, 4.2); line(c, [0, -20, 0, -33], '#b8443a', 2.2); };
        if (up) { bar(); wheel(); legs(); smooth(c, [-6, -26, 0, -30, 6, -26, 4, -23.6, -4, -23.6], '#6b4031', INK, 1.1); rider(); box(c, -2.4, -20, 4.8, 3.4, 1, '#c8433c', INK, 0.8); return; }
        rider(); legs(); wheel(); bar(); ell(c, 0, -26, 2.8, 2.8, '#ffe9a8', INK, 1);
    }

    // =====================================================================
    // Those that stand up show their backs when they go: the same drawing with
    // the face covered.
    // =====================================================================
    const covered = (side, cover) => (c, t, moving, dir) => { side(c, t, moving); if (dir === 'up') cover(c, t, moving); };
    const ogreBack = (k, lo, belt) => (c, t) => { c.save(); c.translate(0, 0); smooth(c, [-19, -43, 0, -49, 19, -43, 20, -24, 14, -17, 0, -15, -14, -17, -20, -24], k); line(c, [0, -42, 0, -22], lo, 1.8); for (const d of [-1, 1]) line(c, [d * 5, -40, d * 11, -36, d * 9, -29], lo, 1.5); line(c, [-16, -16.6, 0, -13, 16, -16.6], belt, 2.2); smooth(c, [-13, -58, -8, -67, 8, -67, 13, -58, 12, -48, 6, -43, -6, -43, -12, -48], k, INK, 1.7); smooth(c, [-9, -64, 0, -69, 9, -64, 6, -54, 2, -57, 0, -51, -3, -57, -7, -54], '#3a2c30', INK, 1.2); c.restore(); };
    const yetiBack = (c) => { const ink = '#4c5a78', lo = '#c3d5e6'; smooth(c, [-13, -58, -9, -67, 0, -70, 9, -67, 13, -57, 10, -46, 0, -43, -10, -46], '#f3f8fc'); for (const [x, y] of [[-6, -60], [5, -62], [0, -54], [-7, -50], [7, -50]]) line(c, [x - 3, y, x, y + 4, x + 3, y], lo, 1.8); line(c, [-11, -46, 0, -42, 11, -46], ink, 1.2); };
    const skullBack = (hat) => (c) => { const b = hat ? '#e9e2cf' : '#f2ead7'; smooth(c, hat ? [-8, -32, -5, -38, 5, -38, 8, -32, 6, -25, -6, -25] : [-9, -32, -5, -41, 5, -41, 9, -32, 6, -25, -6, -25], b, INK, 1.5); line(c, [-2, -30, 1, -33, 0, -36], '#b8ae98', 1); line(c, [0, -25, 0, -13], '#c9bfa8', 1.6); if (hat) { c.beginPath(); c.moveTo(-15, -34.6); c.quadraticCurveTo(-5, -39, 0, -45); c.quadraticCurveTo(5, -39, 15, -34.6); c.quadraticCurveTo(0, -30, -15, -34.6); c.closePath(); c.fillStyle = '#38343c'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke(); } };
    const ladyBack = (c, t) => { const f = Math.sin(t * 0.5) * 1.3; c.save(); smooth(c, [-10, -38, -6, -47, 6, -47, 10, -38, 11, -20, 8 + f, -7, 0, -4, -8 - f, -7, -11, -20], '#1d1922', INK, 1.4); for (const x of [-5, 0, 5]) line(c, [x, -42, x * 1.1, -10], '#3a3344', 1.1); c.restore(); };
    const countBack = (c, t) => { const f = Math.sin(t * 0.5) * 1.3; smooth(c, [-8, -28, 8, -28, 14, -10, 16 + f, 0, 9, -3, 4, 1, -2, -3, -8, 1, -15 - f, 0, -14, -10], '#41304f', INK, 1.6); for (const x of [-7, 0, 7]) line(c, [x * 0.6, -25, x * 1.3, -4], '#2c2136', 1.4); for (const d of [-1, 1]) poly(c, [d * 1, -26, d * 13, -36, d * 9, -22], '#5a4270', INK, 1.4); smooth(c, [-10, -34, -10, -44, 0, -49, 10, -44, 10, -34, 6, -27, 0, -25, -6, -27], '#2c2433', INK, 1.3); line(c, [-6, -44, -1, -46], '#6b5a80', 1.5); };
    const yureiBack = (c, t) => { const f = Math.sin(t * 0.45) * 2.4; c.save(); c.translate(0, -7 + f); smooth(c, [-9, -34, -5, -42, 5, -42, 9, -34, 10, -18, 5, -10, 0, -8, -5, -10, -10, -18], '#1f1c28', INK, 1.2); for (const x of [-4, 0, 4]) line(c, [x, -38, x * 1.2, -13], '#3a3546', 1); c.restore(); };
    const sheetBack = (c, t) => { const f = Math.sin(t * 0.45) * 2.4; c.save(); c.translate(0, -7 + f); smooth(c, [-9, -21, -6, -33, 0, -37, 6, -33, 9, -21, 7, -12, 0, -9, -7, -12], '#dcecf6'); for (const x of [-4, 3]) line(c, [x, -31, x * 1.4, -12], '#b4cbe0', 1.3); c.restore(); };
    const golemBack = (c) => { smooth(c, [-8, -40, -7, -48, 0, -51, 9, -48, 10, -40, 6, -35.6, -5, -35.6], '#8f8a94', INK, 1.7); smooth(c, [-5, -44, -1, -48.6, 6, -47, 1, -43], '#b9b4bb'); smooth(c, [-9, -47, -3, -53, 6, -52, 9, -46, 2, -44], '#7fa650', '#5a7f3d', 0.8); for (const pts of [[-8, -30, -2, -24, -5, -16], [6, -33, 9, -26]]) line(c, pts, '#5f5a66', 1.6); };
    const batBack = (c, t) => { const y = -20 + Math.sin(t * 1.6) * 2.4; c.save(); c.translate(0, y); smooth(c, [-6.4, -3, 0, -8.4, 6.4, -3, 6, 5, 0, 8, -6, 5], '#6d5a86'); line(c, [0, -5, 0, 6], '#493a62', 1.4); c.restore(); };
    const watcherBack = (c, t) => { const up = 8 + Math.sin(t * 0.7) * 2; c.save(); c.translate(0, -up); smooth(c, [-14, -32, -9, -44, 2, -47, 12, -43, 15, -32, 11, -20, 0, -17, -11, -20], '#9d94b2'); for (const d of [-1, 1]) line(c, [d * 9 + 1, -40, d * 11 + 1, -30, d * 9 + 1, -22], '#6d6585', 1.3); for (const y of [-36, -31, -26]) line(c, [-5, y, 1, y + 1, 7, y], '#4b4560', 1.7); c.restore(); };

    // =====================================================================
    // The ones that live with people
    // =====================================================================
    const HEADED = new Set(['down', 'up', 'down-right', 'up-right']);
    const DOGS = [['#c98a4b', '#a56c38', '#ecc999', '#a56c38'], ['#3a363e', '#28252c', '#c79a62', '#28252c'], ['#f2ead9', '#cfc3ad', '#ffffff', '#7a5138'], ['#7d8494', '#5e6474', '#eef0f3', '#5e6474'], ['#7a5138', '#5b3a29', '#b98a5e', '#5b3a29'], ['#e0b36a', '#b98c47', '#f8e6bf', '#c9974e']];
    const CATS = [['#e39a4a', '#bd7833', '#f9e3bf', '#b86f2c'], ['#38343d', '#27242b', '#5a5561', null], ['#8d929c', '#6d727c', '#d9dce1', '#646973'], ['#f7f2e8', '#d6cebf', '#ffffff', null], ['#eadcc2', '#7a5b48', '#f8f0df', null], ['#f2e9da', '#cfc3b0', '#ffffff', '#c8702e']];
    let loose = false; // the wild ones wear no collar
    const collar = (c, x, y, w, tilt) => { if (loose) return; line(c, [x - w, y, x, y + 1.6, x + w, y + (tilt || 0)], INK, 3.6); line(c, [x - w, y, x, y + 1.6, x + w, y + (tilt || 0)], '#c8433c', 2); ell(c, x, y + 3.2, 1.5, 1.6, '#e2b24e', INK, 0.7); };

    // dog: k is the coat, how is 'sit' for one that is waiting.
    function dog(c, t, moving, dir, k, how) {
        const [f, lo, hi, ear] = DOGS[k % DOGS.length], wag = Math.sin(t * (moving ? 1.4 : 0.9)) * 3, husky = k % DOGS.length === 3, s = moving ? Math.sin(t) : 0;
        if (HEADED.has(dir)) {
            const S = {
                long: 13, reach: 4.6, lean: 0.24, snout: [5, 1.6, 3, 2.2, hi], coat(c2, at) { if (k % 6 === 2) ell(c2, ...at(0.2, 0.3), 4, 3, '#7a5138', null, 0, 0.3); },
                f, lo, hi, w: 6.4, top: -17, belly: -6.4, dx: 3.9, lw: 3, hy: how === 'sit' ? -21 : -19, paw: hi,
                ears(c2) { for (const d of [-1, 1]) if (husky) poly(c2, [d * 1.4, -5, d * 5.6, -11.4, d * 6.6, -3], f, INK, 1.1); else smooth(c2, [d * 3.6, -6, d * 8.2, -5.4, d * 9, 2, d * 6.4, 3.6], ear, INK, 1.1); },
                neck(c2, back) { if (!back) collar(c2, 0, -12.6, 5.2); },
                face(c2, t2, A) { smooth(c2, [-6.8, -1, -4.6, -6.6, 0, -7.6, 4.6, -6.6, 6.8, -1, 4.4, 4, 0, 6.6, -4.4, 4], f, INK, 1.4); if (k % 6 === 2) smooth(c2, [1, -7, 5, -6, 6, -1, 2, 0], '#7a5138'); smooth(c2, [-3.2, 1, 0, -1.6, 3.2, 1, 2.6, 5, 0, 6.4, -2.6, 5], hi); A.ears(c2); ell(c2, 0, 1.4, 1.7, 1.3, INK); line(c2, [-1.8, 4, 0, 3, 1.8, 4], INK, 0.9); if (!moving || s > 0) smooth(c2, [-1.2, 4.2, 1.2, 4.2, 1, 7.4, -1, 7.4], '#e58a8a', INK, 0.6); eyes(c2, 3.1, -1.8, 1.2); },
                nape(c2, t2, A) { smooth(c2, [-6.2, -2, -4, -7, 0, -8, 4, -7, 6.2, -2, 5, 5, -5, 5], f, INK, 1.4); A.ears(c2); collar(c2, 0, 5.4, 4.8); },
                ty: -13, tail(c2) { rope([0, 0, wag * 0.5, -5, wag, -9], 2.6, husky ? hi : f)(c2); },
            };
            four(c, S, t, moving, dir); return;
        }
        shadow(c, 12, 3.6, 0, 0);
        const sit = how === 'sit' && !moving;
        rope(sit ? [-9, -4, -14, -5, -16 + wag * 0.4, -9 + wag * 0.5] : [-10, -14, -14, -18, -15 + wag * 0.4, -23 + wag * 0.4], 2.6, husky ? hi : f)(c);
        if (sit) {
            limb(c, 5, -10, 5.6, -2, 3, lo); ell(c, 6.6, -1.4, 2.6, 1.5, hi, INK, 0.9);
            smooth(c, [-10, -2, -10, -9, -4, -15, 3, -21, 9, -18, 8, -9, 4, -2], f, INK, 1.4); ell(c, -4, -4.6, 5.6, 4.6, f, INK, 1.2); ell(c, -1, -1.4, 4.4, 1.6, hi, INK, 0.9); smooth(c, [4, -16, 8, -17, 8, -9, 5, -8], hi);
        } else {
            for (const [x, q, col] of [[-6, -1, lo], [6, 1, lo], [-8, 1, f], [4, -1, f]]) { const u = hoof(t, moving, q), a = x + s * q * 4; limb(c, x, -8, a, -2.2 - u, 2.9, col); ell(c, a + 0.8, -1.4 - u, 2.3, 1.4, hi, INK, 0.9); }
            smooth(c, [-11, -13, -2, -15.4, 8, -17, 10, -9, 3, -6, -6, -5.6, -11, -8], f, INK, 1.5); if (k % 6 === 2) smooth(c, [-8, -13.6, -1, -14.8, -2, -9, -7, -9], '#7a5138'); smooth(c, [-5, -7, 3, -9, 8, -8, 2, -6.2], hi);
        }
        c.save(); c.translate(9, -20 + (sit ? -2 : 0)); collar(c, -1.4, 4, 4.2, -1);
        if (husky) for (const x of [-3, 1.4]) poly(c, [x - 2.4, -4, x - 0.4, -11, x + 2.6, -5], f, INK, 1.1);
        smooth(c, [-6.4, -2, -3, -7, 3, -7, 6, -3, 12, -0.6, 11.4, 2.6, 6, 4.4, -2, 5, -6, 3], f, INK, 1.4); smooth(c, [4.6, -1, 11.4, -0.4, 11, 2.4, 6, 4, 3, 2.6], hi); ell(c, 11.6, -0.6, 1.6, 1.4, INK); if (!moving) smooth(c, [7, 3, 9.4, 2.8, 9.2, 6.4, 7.6, 6.4], '#e58a8a', INK, 0.6);
        if (!husky) smooth(c, [-4.4, -5.4, 0, -6, -0.4, 2, -3.6, 4.4, -6, 0], ear, INK, 1.1); eye(c, 3.6, -2.4, 1.25); c.restore();
    }
    function cat(c, t, moving, dir, k, how) {
        const [f, lo, hi, mark] = CATS[k % CATS.length], q6 = k % CATS.length, sway = Math.sin(t * 0.35) * 2.6, iris = q6 === 4 ? '#7fc4e8' : q6 === 1 ? '#e8d84a' : '#8fc25a', s = moving ? Math.sin(t) : 0, dark = q6 === 4 ? lo : f;
        const look = (c2, x) => { for (const e0 of x) { const e = e0 + turn; ell(c2, e, -0.8, 1.5, 1.7, iris, INK, 0.8); ell(c2, e, -0.8, 0.55, 1.35, '#33262b'); } };
        const stripes = (c2, back) => { if (!mark) return; if (q6 === 5) { smooth(c2, [-5, -13, 0, -14, -1, -9, -4, -8], '#c8702e'); smooth(c2, [2, -10, 5, -11, 5, -6, 2, -6], '#3a3038'); } else if (back) for (const y of [-12, -9.4, -6.8]) line(c2, [-3.6, y, 0, y + 1, 3.6, y], mark, 1.3); };
        if (HEADED.has(dir)) {
            const S = {
                long: 11, reach: 3.6, lean: 0.16, snout: [4.2, 1.4, 1.8, 1.5, hi],
                coat(c2, at) { if (q6 === 5) { ell(c2, ...at(0.1, 0.3), 3.6, 2.8, '#c8702e', null, 0, 0.3); ell(c2, ...at(0.7, 0.3), 3, 2.4, '#3a3038', null, 0, 0.3); } else if (mark) for (const u of [0, 0.24, 0.48, 0.72]) line(c2, [...at(u, 0.04), ...at(u + 0.05, 0.56)], mark, 1.3); },
                f, lo, hi, w: 5.2, top: -13.4, belly: -5, dx: 3, lw: 2.5, hy: -15.4, paw: q6 === 4 ? lo : hi, marks: stripes,
                ears(c2, back) { for (const d of [-1, 1]) { poly(c2, [d * 1, -4.6, d * 5, -10, d * 6, -2.4], dark, INK, 1.1); if (!back) poly(c2, [d * 2.6, -5, d * 4.6, -7.8, d * 5, -3.6], '#e6a9a0'); } },
                neck(c2, back) { if (!back) collar(c2, 0, -9.8, 4); },
                face(c2, t2, A) { A.ears(c2); smooth(c2, [-6.2, 0, -4.2, -5.4, 0, -6.2, 4.2, -5.4, 6.2, 0, 3.8, 4, 0, 5.2, -3.8, 4], f, INK, 1.3); if (q6 === 4) smooth(c2, [-3, 0, 0, -3, 3, 0, 2.6, 4, 0, 5, -2.6, 4], lo); if (q6 === 5) { smooth(c2, [-5.6, -2, -3, -5.6, -0.6, -5, -2, -1], '#c8702e'); smooth(c2, [5.6, -2, 3, -5.6, 0.8, -5, 2, -1], '#3a3038'); } else if (mark) for (const x of [-1.8, 0, 1.8]) line(c2, [x, -5.6, x * 0.8, -3.2], mark, 1.1); for (const d of [-1, 1]) ell(c2, d * 1.3, 2.4, 1.7, 1.2, hi); poly(c2, [-0.9, 1, 0.9, 1, 0, 2], '#d8837b', INK, 0.5); for (const d of [-1, 1]) for (const y of [1.8, 3]) line(c2, [d * 2.8, y, d * 8, y - 0.6 + (y - 2) * 0.8], 'rgba(60,50,56,0.5)', 0.6); look(c2, [-2.9, 2.9]); },
                nape(c2, t2, A) { A.ears(c2, true); smooth(c2, [-5.6, -1, -3.6, -5.8, 0, -6.6, 3.6, -5.8, 5.6, -1, 4.4, 4, -4.4, 4], f, INK, 1.3); if (mark && q6 !== 5) for (const x of [-1.6, 0, 1.6]) line(c2, [x, -5.6, x, -2], mark, 1.1); collar(c2, 0, 4, 3.8); },
                ty: -9.6, tail(c2) { rope([0, 0, 2 + sway * 0.4, -6, sway, -13], 2.2, q6 === 4 ? lo : f)(c2); },
            };
            four(c, S, t, moving, dir); return;
        }
        shadow(c, 9.6, 3, 0, 0);
        const sit = how === 'sit' && !moving, tc = q6 === 4 ? lo : f;
        rope(sit ? [-6, -2, -11, -2.4, -12, -6 + sway * 0.4] : [-8, -10, -13, -12, -13 + sway * 0.4, -20 + sway * 0.4], 2.2, tc)(c);
        if (sit) {
            smooth(c, [-7, -1.4, -7.4, -7, -2, -12, 3, -15, 6.4, -12, 6, -5, 5, -1], f, INK, 1.3); if (mark && q6 !== 5) for (const y of [-9, -6.4]) line(c, [-6, y, -3, y + 1], mark, 1.2); if (q6 === 5) smooth(c, [-6, -8, -1, -11, -1, -5, -5, -4], '#c8702e'); limb(c, 4, -7, 4.6, -1.8, 2.4, f); ell(c, 5.4, -1.2, 2.1, 1.3, S1(q6, lo, hi), INK, 0.8); ell(c, -1, -1.3, 3.4, 1.4, S1(q6, lo, hi), INK, 0.8);
        } else {
            for (const [x, q, col] of [[-5, -1, lo], [5, 1, lo], [-6.6, 1, f], [3.4, -1, f]]) { const u = hoof(t, moving, q), a = x + s * q * 3.4; limb(c, x, -6, a, -1.8 - u, 2.3, col); ell(c, a + 0.6, -1.2 - u, 1.8, 1.1, S1(q6, lo, hi), INK, 0.8); }
            smooth(c, [-9, -10, -2, -12.4, 6, -12.8, 8, -7, 2, -4.6, -5, -4.4, -9, -6.4], f, INK, 1.4); if (q6 === 5) { smooth(c, [-7, -10, -2, -11.6, -2, -7, -6, -7], '#c8702e'); smooth(c, [1, -11.6, 5, -11.6, 4, -7, 1, -7.6], '#3a3038'); } else if (mark) for (const x of [-6, -3, 0, 3]) line(c, [x, -11.4, x + 0.8, -8], mark, 1.2);
        }
        c.save(); c.translate(7, -15.4 + (sit ? -1 : 0)); collar(c, -1.6, 4.2, 3.2, -1);
        for (const [x, back] of [[-1.6, true], [3, false]]) poly(c, [x - 2.2, -3.6, x - 0.4, -9, x + 2.4, -4], dark, INK, 1.1);
        smooth(c, [-5.4, 0, -3.4, -5, 1, -5.8, 5.4, -4, 7, 0.6, 5, 3.8, 0, 4.8, -4, 3.6], f, INK, 1.3); if (q6 === 4) smooth(c, [2, 0, 5, -2, 6.8, 0.6, 5, 3.6, 2, 3.4], lo); if (q6 === 5) smooth(c, [-4.6, -1, -2.6, -4.8, 0.4, -5, -1, -0.6], '#c8702e'); else if (mark) for (const x of [-1.4, 0.6]) line(c, [x, -5, x + 0.6, -2.6], mark, 1.1);
        ell(c, 5, 2, 2, 1.4, hi); poly(c, [5.6, 0.4, 7.4, 0.6, 6.4, 1.7], '#d8837b', INK, 0.5); for (const y of [1.6, 2.8]) line(c, [4, y, -0.6, y + 0.4], 'rgba(60,50,56,0.5)', 0.6); look(c, [2.8]); c.restore();
    }
    const S1 = (q6, lo, hi) => (q6 === 4 ? lo : hi);
    function rat(c, t, moving, dir) {
        const f = '#7a6a68', lo = '#5b4d4c', pink = '#d9a29a', s = moving ? Math.sin(t * 1.4) : 0, w = Math.sin(t * 0.7) * 2;
        shadow(c, 7, 2.2, 0, 0);
        if (dir === 'down' || dir === 'up') {
            const up = dir === 'up';
            if (!up) rope([0, -7, 3 + w, -11, 1 + w, -15], 1, pink)(c);
            for (const d of [-1, 1]) ell(c, d * 3, -1 - Math.max(0, s * d) * 1.2, 1.5, 1, pink, INK, 0.7);
            if (up) { for (const d of [-1, 1]) ell(c, d * 2.8, -9.6, 2, 2, f, INK, 0.9); ell(c, 0, -8, 3.2, 3, f, INK, 1.1); }
            ell(c, 0, -4.6, 4.2, 4, f, INK, 1.2);
            if (up) rope([0, -2.4, w, 1, w * 1.6, 5], 1, pink)(c);
            else { for (const d of [-1, 1]) { ell(c, d * 3, -8, 2.1, 2.1, f, INK, 0.9); ell(c, d * 3, -7.8, 1.1, 1.2, pink); } smooth(c, [-3.4, -5.4, 0, -8, 3.4, -5.4, 1.4, -1.6, -1.4, -1.6], f, INK, 1.1); ell(c, 0, -1.8, 0.9, 0.8, pink, INK, 0.5); eyes(c, 1.8, -4.8, 0.85); }
            return;
        }
        if (DIAGONAL[dir]) {
            const up = dir === 'up-right', head = () => { const y = up ? -8 : -4.6; for (const d of [-1, 1]) { ell(c, 3 + d * 2.4, y - 3, 1.9, 2, f, INK, 0.9); if (!up) ell(c, 3 + d * 2.4, y - 2.8, 1, 1.1, pink); } smooth(c, [0, y, 3, y - 2.6, 6, y - 1, 7.6, y + 1.8, 4, y + 2.6, 0.6, y + 2.2], f, INK, 1.1); if (!up) { ell(c, 7.4, y + 1.6, 0.9, 0.8, pink, INK, 0.5); for (const x of [2.6, 5.4]) eye(c, x, y - 0.2, 0.8); } };
            rope(up ? [-4, -2, -8, 0, -11 + w, 3] : [-4, -6, -9, -8 + w * 0.4, -13, -7 + w], 1, pink)(c); if (up) head(); for (const d of [-1, 1]) ell(c, d * 3, -1 - Math.max(0, s * d), 1.5, 1, pink, INK, 0.7);
            smooth(c, up ? [-6, -3, -4, -7, 2, -8.4, 4, -5, 1, -1.6, -4, -1] : [-6, -6, -2, -8.4, 4, -6, 5, -2, 0, -1, -5, -2.4], f, INK, 1.2); if (!up) head();
            return;
        }
        rope([-6, -3, -11, -2 + w * 0.4, -15, -4 + w], 1, pink)(c);
        for (const x of [-3, 3]) ell(c, x + s * 1.6, -1, 1.7, 1, pink, INK, 0.7);
        smooth(c, [-7, -3, -4, -8, 2, -8.4, 7, -5, 9.6, -2.6, 5, -1.2, -4, -1], f, INK, 1.3); smooth(c, [-4, -2, 1, -3, 5, -2.2, 0, -1.4], lo); ell(c, 3, -8, 2, 2.1, f, INK, 0.9); ell(c, 3.1, -7.8, 1, 1.2, pink); ell(c, 9.4, -2.8, 0.9, 0.8, pink, INK, 0.5); eye(c, 6, -5, 0.85); line(c, [8, -2.6, 5, -1], 'rgba(60,50,56,0.5)', 0.5);
    }
    // pet draws one that belongs to somebody. kind: 1 a dog, 2 a cat.
    const pet = (c, kind, t, moving, dir, coat, how) => (kind === 2 ? cat : dog)(c, t, moving, dir, coat, how);
    // The young ones that roam before they know anybody.
    const pup = (c, t, moving, dir, coat = 3) => { loose = true; c.save(); c.scale(0.92, 0.92); dog(c, t, moving, dir, coat); c.restore(); loose = false; };
    const stray = (c, t, moving, dir, coat = 2) => { loose = true; cat(c, t, moving, dir, coat); loose = false; };
    // What pets say: hearts when they are happy, and marks for a voice.
    const heart = (c, x, y, s, col) => { c.beginPath(); c.moveTo(x, y + s * 0.9); c.bezierCurveTo(x - s * 1.7, y - s * 0.3, x - s * 0.8, y - s * 1.3, x, y - s * 0.4); c.bezierCurveTo(x + s * 0.8, y - s * 1.3, x + s * 1.7, y - s * 0.3, x, y + s * 0.9); c.fillStyle = col; c.fill(); c.strokeStyle = INK; c.lineWidth = 0.9; c.stroke(); };
    function love(c, k) { for (let i = 0; i < 4; i++) { const u = Math.min(1, Math.max(0, k * 1.5 - i * 0.16)); if (u <= 0 || u >= 1) continue; c.globalAlpha = Math.min(1, (1 - u) * 2); heart(c, [-7, 6, -1, 10][i] + Math.sin(u * 7 + i) * 2.5, -12 - u * 26, 3.4 + (i % 2), i % 2 ? '#f0a0a8' : '#e0574c'); } c.globalAlpha = 1; }
    function voice(c, k) { c.globalAlpha = 1 - k; for (const [a, b] of [[-0.9, 1], [-0.45, 1.25], [0, 1]]) { const r = 15 + k * 8; line(c, [Math.cos(a) * r, -12 + Math.sin(a) * r, Math.cos(a) * r * (1 + 0.45 * b), -12 + Math.sin(a) * r * (1 + 0.45 * b)], '#fff6e4', 2); } c.globalAlpha = 1; }

    // =====================================================================
    // Everyone gets a front and a back
    // =====================================================================
    const facing = (side, S) => (c, t, moving, dir, rider) => { if (HEADED.has(dir)) four(c, typeof S === 'function' ? S() : S, t, moving, dir, rider); else side(c, t, moving); };
    const facingBy = (side, to) => (c, t, moving, dir) => { if (HEADED.has(dir)) to(c, t, moving, dir); else side(c, t, moving); };
    const M = Art.MOBS, WM = West.MOBS;
    M[18] = facing(aurochsSide, AUROCHS); M[19] = facing(M[19], WILD_HORSE); M[14] = facing(M[14], DEER); M[15] = facing(M[15], MAMMOTH); M[13] = facingBy(M[13], rabbitTo); M[20] = facingBy(M[20], fowlTo);
    M[16] = facing(M[16], SABRE); M[17] = facing(M[17], TIGER); M[21] = facingBy(M[21], dragonTo); M[22] = facingBy(M[22], ryuTo);
    M[2] = facing(M[2], WOLF_E); M[8] = facing(M[8], BOAR); M[9] = facing(M[9], BEAR('#38333b', '#26222a', '#5a5460', '#7a6a70', true)); M[10] = facing(M[10], JAGUAR_E);
    WM[2] = facing(WM[2], wolfKind('#8b8698', '#666176', '#d8d3da', '#f3cf6a')); WM[8] = facing(WM[8], BOAR); WM[9] = facing(WM[9], BEAR('#6f4c39', '#50362d', '#94694c', '#c08a72')); WM[10] = facing(WM[10], JAGUAR_W);
    M[3] = covered(M[3], skullBack(true)); M[4] = covered(M[4], ogreBack('#a5403a', '#742a2c', '#6b4c3f')); M[5] = covered(M[5], yetiBack); M[6] = covered(M[6], ladyBack); M[7] = covered(M[7], yureiBack); M[11] = covered(M[11], batBack); M[12] = covered(M[12], golemBack); M[23] = covered(M[23], watcherBack);
    WM[3] = covered(WM[3], skullBack(false)); WM[4] = covered(WM[4], ogreBack('#b9584f', '#8a3d3d', '#e2b24e')); WM[5] = covered(WM[5], yetiBack); WM[6] = covered(WM[6], countBack); WM[7] = covered(WM[7], sheetBack);
    M[24] = pup; M[25] = stray; M[26] = rat; Object.assign(Art.MOB_TOP, { 24: 30, 25: 26, 26: 14 });
    Art.ANIMALS[1] = facingBy(Art.ANIMALS[1], chickenTo); Art.ANIMALS[2] = facing(Art.ANIMALS[2], COW);
    Art.MOUNTS[1] = facing(Art.MOUNTS[1], TAME); Art.MOUNTS[7] = facing(Art.MOUNTS[7], steedOf);
    const coach = Art.RIDES[9], bike = Art.MOUNTS[11];
    Art.RIDES[9] = (c, t, moving, people, dir) => (dir ? carriageTo : coach)(c, t, moving, people, dir);
    Art.MOUNTS[11] = (c, t, moving, dir, rider, look) => { if (dir === 'down' || dir === 'up') bicycleTo(c, t, moving, dir, rider, look); else bike(c, t, moving, look); };
    // TURNS lists the mounts that can come and go, and not only pass by.
    Object.assign(Art, { pet, love, heart, voice, DOG_COATS: DOGS.length, CAT_COATS: CATS.length, TURNS: new Set([1, 7, 9, 11]), TURNS8: new Set([1, 7]) });
})();
