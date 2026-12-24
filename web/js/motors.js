// The age of motors: oil wells, asphalt, electricity, cars, tractors and
// airplanes, apartment buildings, and what people wear. Adds to Art, from
// art.js; uses pieces of print.js and industry.js.
(() => {
    'use strict';

    const { T, TAU, INK, hash, ell, box, poly, smooth, line, limb, vgrad, shade, shadow, fit, heldTool, ICONS, WORN, pane, snowOn, cloud, garden, bricks, cog, plume, someone } = Art.kit;
    const GOLD = '#e2b24e', IRON = '#5d5964', STEEL = '#a4a9b5', LIGHT = '#fff2bd', CREAM = '#f3ead6', OIL = '#24212c', TIRE = '#33303c';

    function wheel(c, x, y, r, t, hub) {
        ell(c, x, y, r, r, TIRE, INK, 1.7); ell(c, x, y, r * 0.62, r * 0.62, hub || '#e8e4da', INK, 1);
        for (let i = 0; i < 5; i++) { const a = t + i * TAU / 5; line(c, [x, y, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55], 'rgba(43,39,48,0.55)', 1.2); }
        ell(c, x, y, r * 0.2, r * 0.2, GOLD, INK, 0.8);
    }
    const glass = (c, pts, lw) => poly(c, pts, 'rgba(196,226,232,0.38)', INK, lw || 1.4);
    function cannister(c, x, y, k, color) { // a fuel can
        c.save(); c.translate(x, y); c.scale(k, k);
        box(c, -9, -8, 18, 20, 2.4, color, INK, 1.7 / k); line(c, [-6, -5, 6, 9], shade(color, 0.7), 2); line(c, [6, -5, -6, 9], shade(color, 0.7), 2); line(c, [-6, -6, -6, 8], 'rgba(255,255,255,0.35)', 1.6);
        line(c, [-5, -8, -4, -13, 3, -13, 4, -8], INK, 4); line(c, [-5, -8, -4, -13, 3, -13, 4, -8], shade(color, 1.2), 1.7); box(c, 5, -13, 5, 6, 1, GOLD, INK, 1.2 / k); c.restore();
    }

    // =====================================================================
    // Tools in hand
    // =====================================================================
    WORN.tools = {
        chainsaw(c) {
            box(c, 8, -3, 22, 6.4, 3, '#dfe3ea', INK, 1.3); for (let x = 10; x < 30; x += 3.4) { line(c, [x, -3.4, x + 1.4, -5], INK, 1.2); line(c, [x, 3.8, x + 1.4, 5.2], INK, 1.2); } line(c, [11, 0.2, 27, 0.2], '#8d8b96', 1.4);
            box(c, -7, -6, 17, 12, 3, '#d9652f', INK, 1.4); box(c, -4, -3.4, 7, 5, 1, '#f0b04a', INK, 0.9); line(c, [-3, -6, -1, -11, 6, -11, 8, -6], INK, 3.6); line(c, [-3, -6, -1, -11, 6, -11, 8, -6], '#4a4650', 1.6); ell(c, 5.6, 1.6, 2, 2, '#33303c', INK, 0.8);
        },
        jackhammer(c) {
            line(c, [-9, -8, -9, 8], INK, 4.6); line(c, [-9, -8, -9, 8], '#8d8b96', 2.2); box(c, -8, -4, 18, 8, 2, '#e0a83a', INK, 1.4); line(c, [-4, -3.6, -4, 3.6], INK, 1); line(c, [4, -3.6, 4, 3.6], INK, 1); box(c, 9, -2.8, 6, 5.6, 1, IRON, INK, 1.1);
            poly(c, [15, -1.8, 26, -1.6, 31, 0, 26, 1.6, 15, 1.8], '#dfe3ea', INK, 1.1);
        },
        machinegun(c) {
            smooth(c, [-13, -1, -13, 5, -7, 5, -4, 2, -4, -2], '#6b4031', INK, 1.3); box(c, -5, -4, 14, 7.6, 1.4, '#57525e', INK, 1.3); line(c, [-3, -2, 7, -2], '#8d8b96', 1.2);
            box(c, 9, -3.2, 14, 5, 2, '#76727e', INK, 1.1); for (let x = 11; x < 22; x += 3) ell(c, x, -0.7, 0.8, 1.1, INK); line(c, [22, -0.8, 31, -0.8], INK, 3.6); line(c, [22, -0.8, 31, -0.8], '#a4a9b5', 1.6);
            ell(c, 3, 7, 5.4, 5.4, '#4a4650', INK, 1.3); ell(c, 3, 7, 2, 2, GOLD, INK, 0.8); line(c, [-3, 4, -4, 9], INK, 3);
        },
    };

    // =====================================================================
    // What people wear
    // =====================================================================
    Object.assign(WORN.hats, {
        fedora(c, look, side) { smooth(c, [-9.4, -8, -9.6, -17, -4, -20, 0, -17.6, 4, -20, 9.6, -17, 9.4, -8], look.felt || '#6b5a4a', INK, 1.4); box(c, -9.2, -11.6, 18.4, 3.4, 0.6, look.accent); ell(c, side ? 1.6 : 0, -7.4, 14, 3, look.felt || '#6b5a4a', INK, 1.4); line(c, [-5, -16, -4.6, -12.6], 'rgba(255,255,255,0.22)', 1.6); },
        cloche(c, look, side) { smooth(c, [-11, -4, -11.6, -13, -5, -18.6, 5, -18.6, 11.6, -13, 11, -4, 0, -7], look.accent, INK, 1.4); line(c, [-11, -7.6, 0, -9.6, 11, -7.6], shade(look.accent, 0.62), 2.6); ell(c, side ? 4 : 7, -9, 2.6, 2.4, '#fbf6e6', INK, 0.9); ell(c, side ? 4 : 7, -9, 0.9, 0.9, GOLD); },
        aviator(c, look, side, back) { smooth(c, [-10.8, 0, -11.8, -9, -8, -16, 0, -18, 8, -16, 11.8, -9, 10.8, 0, 8.4, -5, 0, -9.4, -8.4, -5], '#8a5638', INK, 1.5); line(c, [0, -17.4, 0, -10], '#6b4031', 1.1); if (!back) for (const x of side ? [5] : [-4.2, 4.2]) { ell(c, x, -11.4, 4, 3.4, '#c9a24a', INK, 1.1); ell(c, x, -11.4, 2.7, 2.2, '#9fd4d8'); ell(c, x - 0.8, -12.2, 0.8, 0.6, '#fff'); } },
        capp(c, look, side, back) { smooth(c, [-10.6, -5.6, -11, -13, -5, -17.4, 5, -17.4, 11, -13, 10.6, -5.6, 0, -7], look.accent, INK, 1.4); line(c, [0, -17, 0, -9], shade(look.accent, 0.7), 1); if (!back) smooth(c, side ? [6, -8.4, 17, -6.4, 17, -4, 6, -5] : [-8, -7.4, 0, -9.4, 8, -7.4, 7, -3, 0, -2, -7, -3], shade(look.accent, 0.72), INK, 1.1); },
        beret(c, look) { smooth(c, [-11, -7, -14, -12, -6, -18, 6, -17, 12, -11, 10, -7, 0, -8.6], look.accent, INK, 1.4); line(c, [0, -17.4, 1, -20], INK, 2); line(c, [-10, -7.6, 0, -8.8, 10, -7.6], shade(look.accent, 0.65), 1.8); },
    });
    const suit = (shirt, hat, accent, more) => ({ outfit: 'shirt', western: true, modern: true, shirt, hat, accent, pants: '#3f3c4a', armor: undefined, cape: undefined, apron: undefined, ...more });
    const gown = (shirt, hat, accent, more) => ({ outfit: 'dress', modern: true, shirt, hat, accent, apron: undefined, ...more });
    const work = (shirt, hat, accent, pants) => ({ outfit: 'overalls', modern: true, shirt, hat, accent, pants, apron: undefined, cape: undefined, armor: undefined });
    const LOOKS = [{
        0: suit('#5a4f63', 'fedora', '#8f2f3a', { felt: '#5a5060' }), 1: suit('#6f7f5a', 'capp', '#6b7a4a'), 2: gown('#c9704a', 'cloche', '#8f3a34'), 4: gown('#35717a', 'cloche', '#2f5560'), 5: work('#c9b48a', 'goggles', '#8a7048', '#5a5464'),
        6: gown('#7a4d6a', 'beret', '#4a3550', { glasses: true }), 9: suit('#4a4a5c', 'fedora', '#c9a24a', { felt: '#3f3c4a' }), 15: suit('#4f6f8a', 'none', '#b8443a', { glasses: true }), 17: work('#d9c49a', 'capp', '#a8433a', '#46547a'), 18: work('#b9c4cc', 'capp', '#35538a', '#35538a'), 19: suit('#8a6244', 'aviator', '#c43c30', { pants: '#6b5a44' }),
    }, {
        0: suit('#4a4640', 'fedora', '#7a3a34', { felt: '#57504a' }), 1: suit('#7a6a4c', 'capp', '#5c6a4a'), 2: gown('#d98a8a', 'cloche', '#a33d4a'), 4: suit('#5a5470', 'fedora', '#a33d33', { felt: '#6b5a4a' }), 5: work('#d8cfb8', 'goggles', '#8a7048', '#4f5966'),
        6: suit('#5f6b57', 'beret', '#3f4a3c', { glasses: true }), 9: suit('#3d3f52', 'fedora', '#c9a24a', { felt: '#34364a' }), 15: suit('#6a7f92', 'none', '#8f3a34', { glasses: true }), 17: work('#e6dcc4', 'capp', '#b8443a', '#4f5966'), 18: work('#c9c2b0', 'capp', '#3f6658', '#3f6658'), 19: suit('#7a5a44', 'aviator', '#e6b84a', { pants: '#4f5a4a' }),
    }];
    const olderLook = Art.folkLook, seen = new Map();
    function folkLook(sd, role, era) {
        if (era < 7 || role > 9 && role < 14) return olderLook(sd, role, era);
        const key = sd * 100 + role;
        if (!seen.has(key)) {
            // The two who come now are new: they borrow the shape of someone else.
            const base = role < 18 ? olderLook(sd, role, 6) : { ...olderLook(sd, role === 18 ? 17 : 16, 6), girl: role === 19, ...(role === 19 ? { hair: sd ? '#2f2a36' : '#c9843c' } : { hair: sd ? '#33303c' : '#8a5a3a' }) };
            seen.set(key, { ...base, ...LOOKS[sd][role] });
        }
        return seen.get(key);
    }

    // =====================================================================
    // Things that stand on a tile
    // =====================================================================
    function seep(c, v) {
        const k = 1 + (v % 3) * 0.08;
        smooth(c, [-13 * k, -8, -8, -15, 1, -13, 8, -17, 14 * k, -9, 11, -2, 3, 1, -5, -1, -11, 1], OIL, 'rgba(20,16,24,0.55)', 2.4); smooth(c, [-8, -9, -4, -12, 2, -11, 1, -8, -5, -6], '#4a4260'); smooth(c, [3, -10, 8, -13, 10, -9, 5, -6], '#3a5560'); line(c, [-6, -10.4, -1, -11], 'rgba(255,255,255,0.5)', 1.4); ell(c, -15, 0, 2.2, 1.5, OIL); ell(c, 14, 1, 1.7, 1.2, OIL);
    }
    function bubble(c, t) { for (let i = 0; i < 2; i++) { const k = (t * 0.4 + i * 0.5) % 1; ell(c, -4 + i * 9, -6 - i * 3, 1 + k * 3, 0.8 + k * 2.4, k < 0.88 ? '#3b3548' : null, k < 0.88 ? '#6a6280' : 'rgba(150,140,170,0.7)', 0.9); } }

    // A pump jack: the beam nods, and the oil comes up.
    function derrick(c) {
        shadow(c, 28, 7, 1, -1);
        box(c, -28, -6, 56, 7, 1.4, '#8d8790', INK, 1.5); smooth(c, [14, -6, 13, -12, 27, -12, 26, -6], OIL, INK, 1.4);
        for (const [a, b] of [[-15, -3], [9, -3]]) { line(c, [a, -6, b, -44], INK, 5.6); line(c, [a, -6, b, -44], '#b8443a', 3.2); } line(c, [-11, -18, 5, -18], INK, 4.4); line(c, [-11, -18, 5, -18], '#b8443a', 2.2); line(c, [-7.6, -30, 2, -30], INK, 4); line(c, [-7.6, -30, 2, -30], '#b8443a', 2);
        box(c, -28, -20, 13, 14, 2, '#3f6658', INK, 1.5); box(c, -26, -24, 4, 5, 1, IRON, INK, 1.1);
    }
    function derrickWorks(c, t) {
        const a = Math.sin(t * 2) * 0.22, x = Math.cos(a), y = Math.sin(a), beam = (k, d) => [-3 + x * k - y * d, -46 + y * k + x * d], [ex, ey] = beam(24, 0), [bx, by] = beam(-22, 0);
        line(c, [ex + 1, ey, 20.5, -11], INK, 2.6); line(c, [ex + 1, ey, 20.5, -11], '#dfe3ea', 1.1); line(c, [bx, by, -21 + Math.cos(t * 2) * 5, -13], INK, 3.6); line(c, [bx, by, -21 + Math.cos(t * 2) * 5, -13], STEEL, 1.6);
        line(c, [bx, by, ex, ey], INK, 7.4); line(c, [bx, by, ex, ey], '#e0a83a', 4.8); c.save(); c.translate(ex, ey); c.rotate(a); smooth(c, [-4, -8, 3, -10, 7, -2, 7, 5, 2, 11, -3, 5], '#e0a83a', INK, 1.5); c.restore(); box(c, bx - 5, by - 4, 9, 9, 1.4, IRON, INK, 1.4);
        ell(c, -3, -46, 3, 3, GOLD, INK, 1.1); cog(c, -21, -13, 5.4, t * 2, '#c9a24a'); plume(c, -24, -24, t, 2, 0.35);
    }

    // asphalt lies on the ground; joins as in rail.
    function asphalt(c, joins) {
        const L = joins & 1 ? 16.4 : 15, R = joins & 2 ? 16.4 : 15, U = joins & 4 ? 16.4 : 15, D = joins & 8 ? 16.4 : 15, r = (a, b) => (joins & a || joins & b ? 0 : 9);
        c.beginPath(); c.roundRect(-L, -U, L + R, U + D, [r(1, 4), r(2, 4), r(2, 8), r(1, 8)]); c.fillStyle = '#57555f'; c.fill();
        for (let i = 0; i < 16; i++) ell(c, -13 + hash(i, joins, 5) * 26, -13 + hash(i, joins, 6) * 26, 1.1, 0.8, i % 2 ? '#686670' : '#474550');
        const edge = (x1, y1, x2, y2) => { line(c, [x1, y1, x2, y2], '#b9b3a8', 2.6); };
        c.lineCap = 'butt'; if (!(joins & 1)) edge(-15, joins & 4 ? -16.4 : -8, -15, joins & 8 ? 16.4 : 8); if (!(joins & 2)) edge(15, joins & 4 ? -16.4 : -8, 15, joins & 8 ? 16.4 : 8); if (!(joins & 4)) edge(joins & 1 ? -16.4 : -8, -15, joins & 2 ? 16.4 : 8, -15); if (!(joins & 8)) edge(joins & 1 ? -16.4 : -8, 15, joins & 2 ? 16.4 : 8, 15);
        const flat = joins & 3 && !(joins & 12), tall = joins & 12 && !(joins & 3); if (flat) line(c, [-8, 0, 8, 0], '#f0c452', 2.4); if (tall) line(c, [0, -8, 0, 8], '#f0c452', 2.4); c.lineCap = 'round';
    }

    function generator(c, sd) {
        shadow(c, 25, 6, 1, -1); const color = sd ? '#3f7f80' : '#c98a2c';
        box(c, -24, -7, 48, 7, 1.4, '#8d8790', INK, 1.5); box(c, -22, -29, 24, 23, 3, vgrad(c, -29, -6, shade(color, 1.15), shade(color, 0.8)), INK, 1.7); for (let y = -24; y < -9; y += 4) line(c, [-18, y, -8, y], 'rgba(30,24,40,0.55)', 1.7); box(c, -5, -25, 5, 5, 1, '#fbf6e6', INK, 1); line(c, [-2.5, -22.4, -1, -24], '#c43c30', 1);
        limb(c, -16, -29, -16, -41, 3, IRON); box(c, 1, -22, 20, 15, 5, vgrad(c, -22, -7, '#c0744a', '#8a4a30'), INK, 1.6); for (const x of [6, 11, 16]) line(c, [x, -21, x, -8], '#e6a878', 1.6); box(c, 19, -19, 5, 9, 1, IRON, INK, 1.2);
        box(c, 5, -29, 11, 7, 1, '#4a4650', INK, 1.2); ell(c, 8, -25.6, 1.3, 1.3, '#c43c30', INK, 0.6); ell(c, 13, -25.6, 1.3, 1.3, '#4a5a4c', INK, 0.6);
    }
    function generating(c, t) { plume(c, -16, -42, t, 3, 0.5); ell(c, 13, -25.6, 1.8, 1.8, '#9cf07a', INK, 0.6); const a = t * 9; line(c, [21.5, -14.5, 21.5 + Math.cos(a) * 3, -14.5 + Math.sin(a) * 4], GOLD, 1.8); if (Math.sin(t * 11) > 0.72) poly(c, [10, -40, 6, -34, 9, -34, 7, -29, 13, -36, 10, -36, 12, -40], '#ffe36a', INK, 0.8); }

    function bulb(c, sd, on) {
        shadow(c, 8, 3.4, 0, 0); const iron = sd ? '#4a3a36' : '#3b4a55';
        poly(c, [-6, 0, -4, -6, 4, -6, 6, 0], iron, INK, 1.4); limb(c, 0, -6, 0, -64, 3.4, iron); line(c, [0, -60, 1, -74, 13, -72], INK, 5.4); line(c, [0, -60, 1, -74, 13, -72], iron, 3);
        smooth(c, [4, -64, 7, -71, 19, -71, 22, -64, 13, -65.4], shade(iron, 1.35), INK, 1.4); ell(c, 13, -62, 4.6, 4.8, on ? '#fffbe0' : '#d5e2e6', INK, 1.1); if (on) ell(c, 13, -62, 10, 10, 'rgba(255,248,206,0.4)');
        for (const y of [-20, -44]) line(c, [-2.4, y, 2.4, y], shade(iron, 1.6), 1.8);
    }
    function fridge(c, sd, on) {
        shadow(c, 17, 5, 1, -1); const color = sd ? '#cfe0d4' : '#f0e4d0';
        for (const x of [-11, 9]) box(c, x, -4, 4, 5, 1, IRON, INK, 1); c.beginPath(); c.roundRect(-15, -50, 30, 47, [10, 10, 3, 3]); c.fillStyle = vgrad(c, -50, -3, shade(color, 1.04), shade(color, 0.86)); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
        line(c, [-15, -33, 15, -33], INK, 1.4); for (const [y, h] of [[-42, 6], [-27, 11]]) { line(c, [10, y, 10, y + h], INK, 4); line(c, [10, y, 10, y + h], '#dfe3ea', 2); } line(c, [-10.6, -42, -10.6, -10], 'rgba(255,255,255,0.65)', 2.4); box(c, -8, -46, 9, 4, 1, '#b8443a', INK, 0.8); ell(c, -5, -28, 1.7, 1.7, on ? '#9cf07a' : '#7a6a64', INK, 0.8);
    }
    function radio(c, sd, on) {
        shadow(c, 15, 4.6, 1, -1); const wood = sd ? '#7a4a38' : '#94603a';
        for (const x of [-11, 8]) box(c, x, -13, 3.6, 13, 0.8, shade(wood, 0.8), INK, 1.2); box(c, -14, -17, 28, 5, 1.4, wood, INK, 1.4);
        c.beginPath(); c.moveTo(-12, -17); c.lineTo(-12, -32); c.quadraticCurveTo(-11, -47, 0, -47); c.quadraticCurveTo(11, -47, 12, -32); c.lineTo(12, -17); c.closePath(); c.fillStyle = vgrad(c, -47, -17, shade(wood, 1.3), wood); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.7; c.stroke();
        ell(c, 0, -35, 8, 8, on ? '#e9bd72' : '#c9a876', INK, 1.2); for (const x of [-4, 0, 4]) line(c, [x, -41, x, -29], '#6b4031', 1.5); box(c, -8, -25, 16, 4, 1, on ? '#ffe9a0' : '#d8cdb8', INK, 1); line(c, [2, -25, 2, -21], '#c43c30', 1); for (const x of [-5.6, 5.6]) ell(c, x, -18.9, 1.5, 1.5, GOLD, INK, 0.7);
    }

    // =====================================================================
    // Homes
    // =====================================================================
    const ground = (c, X) => { c.fillStyle = 'rgba(24,22,36,0.22)'; c.fillRect(-X + 4, -4, X * 2, 10); };
    // win is a wide window with a steel frame.
    function win(c, x, y, w, h, lit, n) {
        box(c, x - w / 2 - 1.6, y - h - 1.6, w + 3.2, h + 3.2, 1, '#4f5966', INK, 1.2); c.fillStyle = lit ? '#ffe3a0' : '#a9cdd6'; c.fillRect(x - w / 2, y - h, w, h);
        poly(c, [x - w / 2, y - h * 0.3, x - w / 2, y - h, x, y - h], lit ? 'rgba(255,255,240,0.5)' : 'rgba(255,255,255,0.4)'); for (let i = 1; i < (n || 2); i++) line(c, [x - w / 2 + w * i / (n || 2), y - h, x - w / 2 + w * i / (n || 2), y], '#4f5966', 1.5); line(c, [x - w / 2, y - h * 0.68, x + w / 2, y - h * 0.68], '#4f5966', 1.2);
    }
    // Clan homes, 5×4 tiles: rounded corners and long windows.
    function flat(c, v, lit) {
        const X = 70, wall = ['#efe2c8', '#e8c9a4', '#cfdcd4', '#eab9a0'][v % 4], trim = ['#2f6f7a', '#a8433a', '#c98a2c', '#35538a'][v % 4]; ground(c, X);
        for (const [x, h] of [[-44, 20], [40, 14]]) { line(c, [x, -150, x, -150 - h], INK, 3.4); line(c, [x, -150, x, -150 - h], STEEL, 1.4); } line(c, [-52, -168, -36, -168], INK, 2); line(c, [-49, -163, -39, -163], INK, 1.6); box(c, 14, -160, 18, 14, 1, '#b3aaa0', INK, 1.3);
        c.beginPath(); c.roundRect(-X, -150, X * 2, 150, [16, 16, 1, 1]); c.fillStyle = vgrad(c, -150, 0, wall, shade(wall, 0.87)); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.9; c.stroke(); snowOn(c, -X + 12, X - 12, -149, 10);
        for (const y of [-141, -96, -52]) { line(c, [-X, y, X, y], INK, 6); line(c, [-X, y, X, y], trim, 3.6); }
        for (const y of [-103, -59]) for (const x of [-43, 0, 43]) win(c, x, y, 30, 24, lit, 3);
        // A balcony, the shop below with its awning, and the door.
        box(c, -21, -101, 42, 12, 1.4, shade(wall, 0.94), INK, 1.3); for (let x = -17; x < 20; x += 6) line(c, [x, -100, x, -90], trim, 1.6); for (const x of [-15, 12]) { ell(c, x, -103, 5, 4, Art.season === 3 ? '#a9c0c4' : '#5f9150', INK, 0.9); if (Art.season < 2) ell(c, x + 1, -105, 1.6, 1.6, '#e0608a'); }
        win(c, -32, -9, 58, 28, lit, 4); poly(c, [-64, -50, 0, -50, 5, -38, -69, -38], CREAM, INK, 1.4); for (let i = 0; i < 6; i++) poly(c, [-64 + i * 11, -50, -58.5 + i * 11, -50, -62 + i * 12.4, -38, -68 + i * 12.4, -38], trim);
        box(c, 12, -44, 26, 44, 1, trim, INK, 1.6); c.beginPath(); c.arc(25, -24, 8, 0, TAU); c.fillStyle = lit ? '#ffe3a0' : '#a9cdd6'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.3; c.stroke(); ell(c, 34, -18, 1.6, 1.6, GOLD, INK, 0.7); box(c, 8, -3, 34, 5, 1, '#d5cdc0', INK, 1.2); box(c, 8, -49, 34, 4, 1, STEEL, INK, 1.1);
        win(c, 55, -14, 14, 24, lit); if (lit) ell(c, 25, -52, 14, 9, 'rgba(255,226,140,0.3)'); ell(c, 25, -52, 3, 2.6, lit ? LIGHT : '#d5e2e6', INK, 1);
    }
    function showa(c, v, lit) {
        const X = 70, tiles = [['#4a6f86', '#35535f', '#6f95a8'], ['#4f5966', '#353d49', '#76828f'], ['#8a4a3c', '#6a352c', '#ad6a58']][v % 3], wall = ['#efe6d2', '#dfd6c2', '#e6cfae'][v % 3], sign = ['#b8443a', '#35538a', '#3f7f60', '#c98a2c'][v % 4]; ground(c, X);
        limb(c, 58, 0, 58, -168, 3, '#7a5440'); line(c, [48, -160, 68, -160], INK, 4); line(c, [48, -160, 68, -160], '#8f6448', 2); for (const x of [50, 66]) ell(c, x, -163, 1.8, 2.4, '#d8f0ea', INK, 0.8);
        box(c, -X + 10, -118, X * 2 - 26, 62, 1, vgrad(c, -118, -56, wall, shade(wall, 0.9)), INK, 1.7); for (const x of [-34, 22]) { win(c, x, -72, 40, 26, lit, 4); box(c, x - 23, -72, 46, 9, 1, '#8f6448', INK, 1.2); for (let i = -18; i < 20; i += 6) line(c, [x + i, -71, x + i, -64], '#5f4030', 1.2); }
        c.save(); c.translate(-8, 0); Art.kawara(c, X + 2, X - 24, -152, -112, tiles); snowOn(c, -X + 26, X - 26, -151, 14); c.restore();
        box(c, -X, -60, X * 2, 60, 1, vgrad(c, -60, 0, '#a8a29a', '#8a857e'), INK, 1.7); for (let y = -50; y < -4; y += 10) line(c, [-X + 1, y, X - 1, y], 'rgba(50,44,54,0.18)', 1);
        // A tin roof over the shop, its sign, sliding glass doors and a red lamp.
        poly(c, [-X - 5, -52, -X + 2, -66, X - 2, -66, X + 5, -52], shade(tiles[0], 0.9), INK, 1.6); for (let x = -64; x < 68; x += 9) line(c, [x, -65, x * 1.05, -53], 'rgba(255,255,255,0.2)', 1.4);
        box(c, -56, -88, 62, 19, 2, sign, INK, 1.6); box(c, -53, -85, 56, 13, 1, null, '#fff6e4', 1.2); for (let i = 0; i < 4; i++) ell(c, -44 + i * 13, -78.6, 3.4, 3.4, '#fff6e4');
        win(c, -31, -5, 62, 40, lit, 4); box(c, -62, -5, 62, 5, 1, '#6b4031', INK, 1.1); box(c, 10, -46, 26, 46, 1, '#6b4637', INK, 1.5); for (const x of [17, 29]) { c.fillStyle = lit ? '#ffe3a0' : '#cfdfd8'; c.fillRect(x - 4.6, -42, 9.2, 28); c.strokeStyle = INK; c.lineWidth = 1; c.strokeRect(x - 4.6, -42, 9.2, 28); line(c, [x - 4.6, -28, x + 4.6, -28], '#6b4637', 1.2); }
        smooth(c, [42, -48, 54, -48, 56, -36, 53, -24, 43, -24, 40, -36], lit ? '#ff7a5a' : '#c4473a', INK, 1.4); for (const y of [-42, -36, -30]) line(c, [41, y, 55, y], 'rgba(60,20,20,0.4)', 1); box(c, 44, -51, 8, 3.4, 1, INK); box(c, 44, -25, 8, 3.4, 1, INK); for (const x of [46, 58]) { smooth(c, [x - 5, 0, x - 4, -9, x + 4, -9, x + 5, 0], '#a86444', INK, 1.1); ell(c, x, -13, 6, 5.4, Art.season === 3 ? '#a9c0c4' : '#5f9150', INK, 1); }
    }

    // tower: an apartment building with the family's floor on top.
    function tower(c, w, h, v, sd, lit) {
        const X = w * 16 - 4, wall = sd ? '#dcd2bd' : ['#ead9ba', '#d9c3a0', '#e3cfc0'][v % 3], trim = sd ? '#8f3a34' : '#2f6f7a', stone = '#b9b2a8', on = (x, y) => lit && hash(x, y, v + 3) > 0.28; ground(c, X);
        const block = (hw, y0, y1) => { box(c, -hw, y0, hw * 2, y1 - y0, 1, vgrad(c, y0, y1, wall, shade(wall, 0.88)), INK, 1.9); c.fillStyle = 'rgba(60,44,70,0.12)'; c.fillRect(hw * 0.55, y0 + 1, hw * 0.45 - 1, y1 - y0 - 2); box(c, -hw - 4, y0 - 4, hw * 2 + 8, 7, 1.4, stone, INK, 1.4); snowOn(c, -hw, hw, y0 - 4, 9); };
        // What is on the roof.
        line(c, [0, -372, 0, -416], INK, 4.4); line(c, [0, -372, 0, -416], STEEL, 2); for (const [y, k] of [[-406, 9], [-398, 13], [-390, 9]]) line(c, [-k, y, k, y], INK, 1.8); ell(c, 0, -418, 2.8, 2.8, lit ? '#ff6a5a' : '#c43c30', INK, 1);
        block(44, -352, -296);
        if (sd) Art.kawara(c, 62, 30, -378, -348, ['#4f5966', '#353d49', '#76828f']); else { poly(c, [-40, -355, -26, -368, 26, -368, 40, -355], trim, INK, 1.7); box(c, -16, -376, 32, 9, 1, stone, INK, 1.4); }
        win(c, 0, -308, 58, 26, on(0, 9), 5);
        for (const d of [-1, 1]) { const x = d * 78; for (const s of [-9, 9]) line(c, [x + s, -298, x + s, -282], INK, 2.6); if (d < 0) { box(c, x - 14, -324, 28, 26, 3, '#a06d43', INK, 1.6); for (const y of [-317, -306]) line(c, [x - 14, y, x + 14, y], IRON, 1.8); poly(c, [x - 17, -323, x, -337, x + 17, -323], '#6b4031', INK, 1.5); } else { box(c, x - 18, -302, 36, 6, 1, '#6b4031', INK, 1.2); for (let i = -12; i <= 12; i += 8) { ell(c, x + i, -307, 6, 6, Art.season === 3 ? '#a9c0c4' : i % 16 ? '#6fa05a' : '#5f9150', INK, 1); if (Art.season < 3) ell(c, x + i + 1, -309, 1.7, 1.7, ['#e0608a', '#f0c452'][Math.abs(i) % 3 ? 0 : 1]); } } }
        block(112, -288, -112);
        const piers = [-112, -67, -22.5, 22.5, 67, 112];
        for (let f = 0; f < 4; f++) { const y = -254 + f * 42; for (const x of [-89, -45, 0, 45, 89]) { win(c, x, y, x ? 28 : 30, 25, on(x, f), x ? 2 : 3); box(c, x - 17, y + 3, 34, 4, 1, stone, INK, 1); } for (const x of [-89, 89]) { box(c, x - 19, y - 3, 38, 10, 1.4, shade(wall, 0.95), INK, 1.3); for (let i = -14; i <= 14; i += 7) line(c, [x + i, y - 2, x + i, y + 5], trim, 1.5); } }
        for (const x of piers) { const e = Math.abs(x) > 100 ? Math.sign(x) * -4 : 0; box(c, x - 3.4 + e, -286, 6.8, 172, 0.6, shade(wall, 1.06), INK, 1); box(c, x - 3.4 + e, -286, 6.8, 9, 0.6, trim, INK, 0.9); }
        // The two floors at the bottom: shops, and the hall.
        block(X - 6, -108, 0); bricks(c, -X + 7, -101, X * 2 - 14, 92, sd ? '#a25346' : '#b56a50', v); line(c, [-X + 6, -58, X - 6, -58], INK, 6); line(c, [-X + 6, -58, X - 6, -58], stone, 3.8); box(c, -X + 4, -10, X * 2 - 8, 10, 1, '#c9c0b2', INK, 1.3);
        for (const d of [-1, 1]) { for (const x of [60, 100, 140]) win(c, d * x, -68, 28, 24, on(d * x, 7), 2); win(c, d * 102, -13, 92, 30, lit, 5); poly(c, [d * 102 - 50, -55, d * 102 + 50, -55, d * 102 + 55, -43, d * 102 - 55, -43], CREAM, INK, 1.4); for (let i = 0; i < 5; i++) { const x = d * 102 - 50 + i * 20; poly(c, [x, -55, x + 10, -55, x + 10 + (i - 2) * 1.6, -43, x - 1 + (i - 2.4) * 1.6, -43], trim); } }
        box(c, -34, -96, 68, 96, 1, stone, INK, 1.8); for (const d of [-1, 1]) for (const k of [30, 25]) line(c, [d * k, -94, d * k, -2], shade(stone, 0.8), 1.5);
        box(c, -21, -50, 42, 50, 1, trim, INK, 1.7); for (const d of [-1, 1]) { box(c, d * 10 - 8, -46, 16, 40, 1, lit ? '#ffe3a0' : '#a9cdd6', INK, 1.3); line(c, [d * 10 - 5, -10, d * 10 + 5, -42], 'rgba(255,255,255,0.5)', 2); line(c, [d * 3.6, -28, d * 3.6, -18], GOLD, 2.4); } line(c, [0, -49, 0, -1], INK, 1.8);
        box(c, -42, -62, 84, 9, 2, trim, INK, 1.7); line(c, [-38, -57.6, 38, -57.6], GOLD, 2); if (lit) for (let x = -34; x <= 34; x += 8.5) ell(c, x, -52, 1.8, 1.8, LIGHT);
        for (let i = -3; i <= 3; i++) poly(c, [i * 3, -66, i * 7 - 2.6, -88 + Math.abs(i) * 3, i * 7 + 2.6, -88 + Math.abs(i) * 3], i % 2 ? GOLD : '#fbf6e6', INK, 0.9); ell(c, 0, -67, 6, 4, GOLD, INK, 1);
        for (let i = 0; i < 2; i++) box(c, -28 - i * 5, -3 + i * 3.4, 56 + i * 10, 4.4, 1, '#d5cdc0', INK, 1.1);
        for (const d of [-1, 1]) { limb(c, d * 47, 0, d * 47, -30, 2.4, '#3b4a55'); ell(c, d * 47, -34, 4.6, 4.8, lit ? '#fffbe0' : '#d5e2e6', INK, 1.1); if (lit) ell(c, d * 47, -34, 13, 13, 'rgba(255,248,206,0.28)'); }
    }
    const olderHome = Art.home, olderClan = Art.clanHome, olderInside = Art.inside;
    const home = (c, level, w, h, v, sd, lit) => (level > 8 ? tower(c, w, h, v, sd, lit) : olderHome(c, level, w, h, v, sd, lit));
    const clanHome = (c, era, v, sd, lit) => (era < 7 ? olderClan(c, era, v, sd, lit) : sd ? showa(c, v, lit) : flat(c, v, lit));
    function inside(c, level, w, h, v, sd, front) {
        if (level < 9) { olderInside(c, level, w, h, v, sd, front); return; }
        olderInside(c, 4, w, h, v, sd, front);
        const X = w * 16, H = h * T, paper = sd ? '#dfd3b4' : '#e6dcc6', trim = sd ? '#8f3a34' : '#2f6f7a';
        const wall = (x0, y0, ww, hh) => { box(c, x0, y0, ww, hh, 1, vgrad(c, y0, y0 + hh, paper, shade(paper, 0.88)), INK, 1.7); box(c, x0, y0 + hh - 9, ww, 9, 0.6, '#8f6448', INK, 1.1); line(c, [x0 + 1, y0 + 7, x0 + ww - 1, y0 + 7], trim, 2.6); };
        if (front) { for (const d of [-1, 1]) wall(d > 0 ? 16 : -X, -31, X - 16, 31); return; }
        wall(-X, -H - 26, X * 2, 54);
        // Long windows with the sky behind, a lift, and a lamp that needs no fire.
        for (const x of [-0.72, 0.68]) { box(c, x * X - 31, -H - 15, 62, 28, 1, '#4f5966', INK, 1.4); c.fillStyle = vgrad(c, -H - 14, -H + 12, '#9fd0e0', '#dcecdf'); c.fillRect(x * X - 29, -H - 13, 58, 24); for (const [a, b] of [[-22, 9], [-9, 14], [4, 7], [15, 12]]) box(c, x * X + a, -H + 11 - b, 10, b, 0.4, '#8fa3b4'); for (const k of [-10, 10]) line(c, [x * X + k, -H - 13, x * X + k, -H + 11], '#4f5966', 1.6); }
        const lx = X * 0.24; box(c, lx - 20, -H - 17, 40, 45, 1, '#8d8790', INK, 1.6); for (const d of [-1, 1]) { box(c, lx + (d < 0 ? -16 : 1), -H - 9, 15, 37, 0.6, GOLD, INK, 1.3); line(c, [lx + d * 8.5, -H - 4, lx + d * 8.5, -H + 23], '#a87a2c', 1.4); } ell(c, lx, -H - 13, 8, 3.4, '#fbf6e6', INK, 1); line(c, [lx, -H - 12, lx + 4, -H - 14.4], '#c43c30', 1.2); ell(c, lx + 25, -H + 6, 1.8, 1.8, '#ffe36a', INK, 0.8);
        c.fillStyle = trim; c.fillRect(-24, -H + T + 2, 48, H - T - 32); for (let y = -H + T + 16; y < -40; y += 32) { poly(c, [0, y, 15, y + 12, 0, y + 24, -15, y + 12], null, GOLD, 2); ell(c, 0, y + 12, 3, 3, CREAM); }
        line(c, [0, -H - 26, 0, -H - 12], INK, 2); for (const [r, y] of [[13, -12], [9, -8], [5, -4]]) { box(c, -r, -H + y, r * 2, 4.4, 2, LIGHT, INK, 1.1); }
    }

    // =====================================================================
    // To travel. dir and the people are as in industry.js.
    // =====================================================================
    // car takes who drives and up to three friends.
    function car(c, color, dir, t, turn, moving, people) {
        const lo = shade(color, 0.68), hi = shade(color, 1.22), hop = moving ? Math.sin(turn * 2.2) * 0.6 : 0, dark = '#3a2f36';
        if (dir === 'left' || dir === 'right') {
            ell(c, 0, -2, 47, 7, 'rgba(24,22,36,0.28)'); if (moving) plume(c, -45, -6, t * 1.4, 26, 0.35);
            c.save(); c.translate(0, hop);
            smooth(c, [-27, -23, -23, -47, 11, -47, 21, -23], dark, null);
            people.slice(0, 4).forEach((_, i, all) => { const k = all.length - 1 - i, who = all[k]; someone(c, who, 'right', [6, -14, -4, -20][k], k > 1 ? -18 : -14, 0.74, [-28, -52, 52, 34]); });
            glass(c, [-25, -25, -21, -45, 10, -45, 20, -25], 1.2);
            smooth(c, [-30, -40, -24, -52, -6, -54, 12, -51, 19, -42, 8, -47, -18, -47], color, INK, 1.7); line(c, [-22, -49.6, -4, -51.4, 9, -49], hi, 2); for (const [a, b] of [[-26, -24], [-3, -3], [13, 21]]) { line(c, [a, -46, b, -24], INK, 4.6); line(c, [a, -46, b, -24], color, 2.4); }
            smooth(c, [-46, -12, -45, -22, -32, -27, 0, -27, 26, -27, 43, -24, 46, -12, 30, -8, -34, -8], vgrad(c, -27, -8, hi, lo), INK, 1.8); line(c, [-38, -22, 0, -23.4, 41, -21], CREAM, 1.8); line(c, [-4, -25, -4, -11], lo, 1.4); line(c, [22, -26, 22, -12], lo, 1.4); line(c, [-11, -19, -7, -19], '#dfe3ea', 1.8); for (const x of [28, 32, 36]) line(c, [x, -19, x + 1, -13], lo, 1.4);
            for (const x of [-28, 29]) smooth(c, [x - 15, -8, x - 13, -18, x, -23, x + 13, -18, x + 15, -8, x, -13], color, INK, 1.6); line(c, [-13, -8, 14, -8], INK, 4.6); line(c, [-13, -8, 14, -8], '#6b6672', 2.4);
            ell(c, 44, -20, 3.6, 4, LIGHT, INK, 1.2); ell(c, -46, -18, 2, 2.4, '#e0574c', INK, 0.9); box(c, 42, -12, 8, 4, 1.6, '#dfe3ea', INK, 1.2); box(c, -51, -12, 8, 4, 1.6, '#dfe3ea', INK, 1.2); c.restore();
            wheel(c, -28, -7.4, 8.4, turn); wheel(c, 29, -7.4, 8.4, turn); return;
        }
        ell(c, 0, -5, 25, 11, 'rgba(24,22,36,0.28)'); for (const d of [-1, 1]) box(c, d * 18 - 4, -15, 8, 16, 2.4, TIRE, INK, 1.4);
        c.save(); c.translate(0, hop); const up = dir === 'up';
        smooth(c, [-16, -30, -14, -54, 14, -54, 16, -30], dark, null); (up ? [2, 3, 0, 1] : [2, 3, 0, 1]).filter((i) => people[i]).forEach((i) => someone(c, people[i], dir, i % 2 ? (up ? 7 : -7) : up ? -7 : 7, i > 1 ? -24 : -20, 0.7, [-15, -58, 30, 34]));
        glass(c, [-17, -30, -13, -51, 13, -51, 17, -30], 1.2); smooth(c, [-18, -46, -14, -57, 0, -59, 14, -57, 18, -46, 0, -52], color, INK, 1.7); line(c, [-10, -55, 0, -56.4, 10, -55], hi, 2); for (const d of [-1, 1]) { line(c, [d * 14, -50, d * 18, -30], INK, 4.6); line(c, [d * 14, -50, d * 18, -30], color, 2.4); }
        smooth(c, [-22, -10, -23, -24, -16, -33, 0, -35, 16, -33, 23, -24, 22, -10, 0, -7], vgrad(c, -34, -8, hi, lo), INK, 1.8);
        if (up) { box(c, -12, -28, 24, 12, 3, null, lo, 1.4); ell(c, 0, -20, 2, 1.6, '#dfe3ea', INK, 0.8); for (const d of [-1, 1]) ell(c, d * 18, -18, 2.4, 3, '#e0574c', INK, 1); if (moving) { c.restore(); c.save(); plume(c, -12, 0, t, 0, 0.3); } } else { smooth(c, [-8, -12, -9, -26, 0, -31, 9, -26, 8, -12], '#dfe3ea', INK, 1.4); for (const x of [-4.6, -1.5, 1.5, 4.6]) line(c, [x, -26, x, -13], IRON, 1.2); for (const d of [-1, 1]) { ell(c, d * 16, -21, 4.6, 4.8, LIGHT, INK, 1.4); ell(c, d * 16 - 1.2, -22.4, 1.4, 1.4, '#fff'); } }
        box(c, -24, -11, 48, 5, 2.2, '#dfe3ea', INK, 1.4); box(c, -6, -12, 12, 6, 1, '#fbf6e6', INK, 1); c.restore();
    }

    // tractor pulls a sower three rows wide.
    function tractor(c, dir, t, turn, moving, driver) {
        const color = Art.side ? '#3f7a5a' : '#c04a34', lo = shade(color, 0.7), hi = shade(color, 1.2), hop = moving ? Math.sin(turn * 3) * 0.8 : Math.sin(t * 20) * 0.3;
        const tined = (x, y, n, gap) => { for (let i = 0; i < n; i++) { line(c, [x + i * gap, y, x + i * gap - 2, y + 9], INK, 3); line(c, [x + i * gap, y, x + i * gap - 2, y + 9], STEEL, 1.3); } };
        if (dir === 'left' || dir === 'right') {
            ell(c, -4, -2, 42, 7, 'rgba(24,22,36,0.28)'); line(c, [-20, -12, -40, -10], INK, 4.4); line(c, [-20, -12, -40, -10], IRON, 2.2); box(c, -46, -18, 16, 9, 1.4, '#e0a83a', INK, 1.4); tined(-44, -9, 3, 6);
            plume(c, 20, -48 + hop, t, moving ? 14 : 3, 0.5); c.save(); c.translate(0, hop); limb(c, 20, -28, 20, -46, 3, IRON);
            smooth(c, [0, -14, 0, -33, 10, -35, 32, -32, 35, -22, 33, -12], vgrad(c, -35, -12, hi, lo), INK, 1.7); for (const y of [-27, -22.6, -18]) line(c, [12, y, 26, y], lo, 1.6); ell(c, 34, -26, 2.8, 3, LIGHT, INK, 1); box(c, -24, -18, 28, 7, 1.4, lo, INK, 1.4);
            smooth(c, [-22, -20, -24, -32, -20, -32, -17, -23, -6, -22, -6, -19], '#4a3a38', INK, 1.4); someone(c, driver, 'right', -11, -17, 0.95); line(c, [0, -30, -3, -36], INK, 3); line(c, [-6, -37, 1, -35], INK, 2.6); c.restore();
            wheel(c, -15, -13, 14, turn * 0.7, '#e0a83a'); wheel(c, 27, -7.6, 8.4, turn * 1.2, '#e0a83a'); for (let i = 0; i < 9; i++) { const a = turn * 0.7 + i * TAU / 9; line(c, [-15 + Math.cos(a) * 11.6, -13 + Math.sin(a) * 11.6, -15 + Math.cos(a + 0.12) * 14, -13 + Math.sin(a + 0.12) * 14], '#57525e', 2.2); } return;
        }
        ell(c, 0, -5, 30, 11, 'rgba(24,22,36,0.28)'); const up = dir === 'up', imp = () => { box(c, -34, -12, 68, 7, 1.4, '#e0a83a', INK, 1.4); tined(-29, -6, 7, 10); };
        const big = (y) => { for (const d of [-1, 1]) { box(c, d * 20 - 5.4, y, 10.8, 30, 4, TIRE, INK, 1.6); for (let i = 0; i < 5; i++) { const k = (i / 5 + turn * 0.12) % 1; line(c, [d * 20 - 4, y + 3 + k * 24, d * 20 + 4, y + 3 + k * 24], '#57525e', 1.8); } } };
        if (!up) { c.save(); c.translate(0, -24); imp(); c.restore(); } big(up ? -30 : -36); c.save(); c.translate(0, hop);
        if (up) { smooth(c, [-10, -30, -9, -50, 9, -50, 10, -30], color, INK, 1.6); box(c, -14, -26, 28, 16, 2, lo, INK, 1.5); someone(c, driver, 'up', 0, -18, 0.95); plume(c, 7, -56, t, 0, 0.5); box(c, -11, -26, 22, 11, 3, '#4a3a38', INK, 1.4); } else { someone(c, driver, 'down', 0, -28, 0.95); smooth(c, [-12, -8, -13, -33, -7, -38, 7, -38, 13, -33, 12, -8, 0, -6], vgrad(c, -38, -8, hi, lo), INK, 1.7); box(c, -7, -27, 14, 17, 2, '#4a4650', INK, 1.3); for (const x of [-3.6, 0, 3.6]) line(c, [x, -25, x, -12], STEEL, 1.3); for (const d of [-1, 1]) ell(c, d * 9.6, -31, 3, 3.2, LIGHT, INK, 1); limb(c, 9, -36, 9, -48, 2.6, IRON); plume(c, 9, -50, t, 0, 0.5); }
        c.restore(); if (up) imp(); else for (const d of [-1, 1]) box(c, d * 11 - 3.4, -13, 6.8, 14, 2, TIRE, INK, 1.4);
    }

    const HEIGHT = 84; // how high a plane is drawn over its place on the map
    // plane is seen from above, nose to the right; angle turns it. bank, from -1
    // to 1, is how much it leans. looks: who flies it, and the friends behind.
    function plane(c, color, angle, bank, t, looks, high = 1) {
        const lo = shade(color, 0.7), hi = shade(color, 1.2), lean = 1 - Math.abs(bank) * 0.28;
        c.save(); c.translate(10, 0); c.scale(0.92, 0.6); c.rotate(angle); c.fillStyle = 'rgba(24,22,36,0.25)'; c.beginPath(); c.ellipse(-4, 0, 48, 8, 0, 0, TAU); c.ellipse(10, 0, 13, 62, 0, 0, TAU); c.ellipse(-42, 0, 7, 22, 0, 0, TAU); c.fill(); c.restore();
        c.save(); c.translate(0, -8 - (HEIGHT - 8) * high + Math.sin(t * (high < 0.1 ? 30 : 2.1)) * (high < 0.1 ? 0.4 : 1.6)); c.rotate(angle); c.scale(1, lean);
        const panel = (pts, a) => { smooth(c, pts, a, INK, 2); };
        // Tail, wings with their ribs, and the motors on them.
        panel([-34, -3, -40, -22, -50, -23, -52, -4, -52, 4, -50, 23, -40, 22, -34, 3], CREAM); for (const d of [-1, 1]) line(c, [-46, d * 6, -46, d * 20], lo, 1.8);
        panel([24, -6, 24, -52, 16, -64, 4, -64, -2, -52, -5, -6, -5, 6, -2, 52, 4, 64, 16, 64, 24, 52, 24, 6], CREAM);
        for (const d of [-1, 1]) { for (const y of [18, 30, 42]) line(c, [0, d * y, 23, d * y], 'rgba(120,90,60,0.35)', 1.2); c.beginPath(); c.moveTo(1, d * 50); c.lineTo(23, d * 50); c.lineTo(17, d * 63); c.lineTo(5, d * 63); c.closePath(); c.fillStyle = color; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.1; c.stroke(); line(c, [-1, d * 14, -1, d * 46], 'rgba(43,39,48,0.5)', 1.3); ell(c, 11, d * 37, 6.4, 6.4, '#fbf6e6', INK, 1); if (Art.side) ell(c, 11, d * 37, 3, 3, GOLD, INK, 0.8); else poly(c, [11 + 4, d * 37, 9, d * 37 - 4, 10, d * 37, 9, d * 37 + 4], GOLD, INK, 0.8); }
        for (const d of [-1, 1]) { box(c, 12, d * 22 - 6, 24, 12, 5, vgrad(c, d * 22 - 6, d * 22 + 6, '#8d8b96', '#57525e'), INK, 1.6); ell(c, 36, d * 22, 2.6, 3.4, GOLD, INK, 1); ell(c, 38, d * 22, 2.4, 15, 'rgba(230,236,244,0.4)', 'rgba(255,255,255,0.55)', 0.8); const y = Math.cos(t * 46 + d) * 14; line(c, [38, d * 22 - y, 38, d * 22 + y], 'rgba(43,39,48,0.6)', 2); }
        // The body, the glass over the people, the fin and a stripe.
        panel([48, 0, 44, -8, 26, -11, -8, -10, -38, -5, -55, -2, -55, 2, -38, 5, -8, 10, 26, 11, 44, 8], vgrad(c, -11, 11, hi, lo)); line(c, [-46, 0, -16, 0], CREAM, 3); smooth(c, [47, 0, 44, -5, 38, -6, 38, 6, 44, 5], CREAM, INK, 1.3);
        c.beginPath(); c.roundRect(-14, -7, 42, 14, 7); c.fillStyle = '#4a3a38'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke();
        looks.slice(0, 4).forEach((look, i) => { const x = 20 - i * 10; ell(c, x - 1, 0, 3.4, 5.6, look.coat || look.shirt || color, INK, 1); ell(c, x, 0, 4.2, 4.2, i ? look.hair || '#6b4031' : '#8a5638', INK, 1.1); ell(c, x + 2.8, 0, 1.6, 2.6, look.skin || '#e8b48c'); if (!i) line(c, [x + 1.8, -3, x + 1.8, 3], '#9fd4d8', 1.8); });
        c.beginPath(); c.roundRect(-14, -7, 42, 14, 7); c.fillStyle = 'rgba(196,232,240,0.28)'; c.fill(); line(c, [-8, -4.4, 20, -4.4], 'rgba(255,255,255,0.6)', 1.8); for (const x of [-4, 6, 16]) line(c, [x, -7, x, 7], 'rgba(43,39,48,0.55)', 1.1);
        smooth(c, [-37, 0, -44, -2.6, -56, -2.4, -56, 2.4, -44, 2.6], lo, INK, 1.3); c.restore();
    }

    // =====================================================================
    // Effects
    // =====================================================================
    function engine(c, k) { const p = []; for (let i = 0; i < 7; i++) { const a = i * 0.9; p.push([-24 - k * 26 + Math.cos(a) * 9, -4 - k * 14 + Math.sin(a) * 5, (4 + i % 3 * 2) * (1 - k)]); } cloud(c, p.filter((q) => q[2] > 0.5), '#8f8a98', '#c3bfca'); }

    // =====================================================================
    // Icons
    // =====================================================================
    const small = (dx, dy, k, fn) => (c) => { c.save(); c.translate(dx, dy); c.scale(k, k); fn(c); c.restore(); };
    const plain = { outfit: 'shirt', shirt: '#35538a', skin: '#e8b48c', hair: '#6b4031' };
    Object.assign(ICONS, {
        188: (c) => { smooth(c, [0, -15, 6, -6, 11, 3, 8, 12, 0, 14, -8, 12, -11, 3, -6, -6], OIL, INK, 1.7); smooth(c, [-6, 2, -3, -4, -2, 2, -4, 8], '#5a5272'); ell(c, 4, 7, 2.4, 1.6, '#3f6672'); },
        189: small(0, 14, 0.5, (c) => { derrick(c); derrickWorks(c, 0.3); }),
        190: (c) => cannister(c, 0, 1, 0.98, '#c43c30'),
        191: (c) => { box(c, -12, -4, 24, 14, 2, STEEL, INK, 1.7); for (const x of [-8, 0, 8]) { box(c, x - 3.4, -12, 6.8, 9, 1, '#c0744a', INK, 1.3); for (const y of [-10, -7]) line(c, [x - 3, y, x + 3, y], '#e6a878', 1); } cog(c, 11, 5, 6, 0.2, GOLD); box(c, -15, 0, 4, 7, 1, IRON, INK, 1.2); line(c, [-8, 1, 2, 1], '#dfe3ea', 1.6); },
        192: small(0, 12, 0.31, (c) => car(c, '#b8443a', 'right', 0.2, 0.3, false, [])),
        193: (c) => { c.save(); c.rotate(-0.35); c.scale(0.8, 0.8); asphalt(c, 3); c.restore(); },
        194: small(1, 12, 0.36, (c) => tractor(c, 'right', 0.2, 0.3, false, () => {})),
        195: (c) => { c.save(); c.translate(0, 21); c.scale(0.24, 0.24); plane(c, '#b8443a', -0.6, 0, 0.1, [plain]); c.restore(); },
        196: small(0, 13, 0.56, (c) => generator(c, 0)),
        197: (c) => { ell(c, 0, -3, 13, 13, 'rgba(255,240,170,0.5)'); smooth(c, [0, -14, 9, -10, 9, -1, 4, 5, -4, 5, -9, -1, -9, -10], '#fff3b8', INK, 1.7); line(c, [-3, 4, -4, -4, 0, -1, 4, -4, 3, 4], '#e09a2c', 1.4); box(c, -4.6, 4, 9.2, 8, 1.4, STEEL, INK, 1.4); for (const y of [6.6, 9.4]) line(c, [-4, y, 4, y], IRON, 1); ell(c, -4, -8, 2, 2.6, '#fff'); },
        198: small(0, 14, 0.56, (c) => fridge(c, 0, true)),
        199: (c) => { poly(c, [-7, 0, 7, 0, 0, 15], '#dca45c', INK, 1.6); line(c, [-4, 2, 2, 10], '#a8743a', 1); line(c, [4, 2, -2, 10], '#a8743a', 1); for (const [x, y, col] of [[-5, -3, '#f3a6b4'], [5, -3, '#fbf3e0'], [0, -9, '#c43c4e']]) { ell(c, x, y, 6, 5.6, col, INK, 1.4); ell(c, x - 2, y - 2, 1.7, 1.4, 'rgba(255,255,255,0.7)'); } },
        200: small(0, 14, 0.6, (c) => radio(c, 0, true)),
        201: heldTool('chainsaw'), 202: heldTool('jackhammer'), 203: heldTool('machinegun'),
        204: (c) => { box(c, -9, -7, 18, 20, 3, '#b5713a', INK, 1.7); box(c, -7, -13, 14, 7, 1.6, '#fbf8ef', INK, 1.4); box(c, -9, -1, 18, 9, 0.6, '#fbf6e6', INK, 1); box(c, -1.4, 0.4, 2.8, 6.4, 0.4, '#3f7f60'); box(c, -3.2, 2.2, 6.4, 2.8, 0.4, '#3f7f60'); line(c, [-6, -5, -6, -2], 'rgba(255,255,255,0.6)', 1.6); c.save(); c.translate(9, 11); c.rotate(-0.5); box(c, -5, -2.6, 10, 5.2, 2.6, '#fbf6e6', INK, 1.2); c.beginPath(); c.roundRect(0, -2.6, 5, 5.2, [0, 2.6, 2.6, 0]); c.fillStyle = '#c43c30'; c.fill(); c.restore(); },
        909: small(0, 14, 0.066, (c) => tower(c, 11, 10, 0, 0, false)),
    });
    const NEW = { 120: 188, 121: 190, 122: 191, 123: 192, 124: 193, 125: 194, 126: 195, 127: 197, 128: 198, 129: 200, 130: 201, 131: 203, 132: 204, 133: 909 };
    Object.assign(Art.KNOW_ICON, NEW);
    for (const k of Object.keys(NEW)) ICONS[500 + Number(k)] = (c) => Art.book(c, '#35538a', NEW[k]);

    Object.assign(Art, { folkLook, seep, bubble, derrick, derrickWorks, asphalt, generator, generating, bulb, fridge, radio, home, clanHome, inside, car, tractor, plane, PLANE_HEIGHT: HEIGHT, engine });
})();
