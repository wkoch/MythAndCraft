// The age of information: solar panels, computers, phones, robots, rockets and
// satellites, the electric car, the modern house, and what people wear. Adds to
// Art, from art.js; uses pieces of print.js, industry.js and motors.js.
(() => {
    'use strict';

    const { T, TAU, INK, hash, ell, box, poly, smooth, line, limb, vgrad, shade, shadow, heldTool, ICONS, WORN, snowOn, cloud, plume, someone } = Art.kit;
    const GOLD = '#e2b24e', IRON = '#5d5964', STEEL = '#a4a9b5', WHITE = '#f2f1ec', PALE = '#dfe3ea', DARK = '#2f3140', GLOW = '#7fe3e0', CELL = '#2c4a7c', TIRE = '#33303c';

    // =====================================================================
    // Tool in hand
    // =====================================================================
    WORN.tools.shockgun = (c) => {
        smooth(c, [-10, -2, -9, 7, -3, 7, -1, 1], '#3f3c4a', INK, 1.3); box(c, -6, -5, 20, 7.6, 2.6, WHITE, INK, 1.4); box(c, -3, -3.2, 9, 3.4, 1.2, '#f0a83c', INK, 0.9);
        for (const y of [-4, 1]) { line(c, [13, y, 25, y], INK, 3.4); line(c, [13, y, 25, y], STEEL, 1.5); ell(c, 26, y, 2, 2, GOLD, INK, 0.9); }
        for (const x of [16, 20]) line(c, [x, -5, x, 2], '#c0744a', 1.6); line(c, [26, -3, 23.6, -1.8, 28, -1, 26, 0.6], GLOW, 1.4);
    };

    // =====================================================================
    // What people wear
    // =====================================================================
    Object.assign(WORN.hats, {
        ballcap(c, look, side, back) { smooth(c, [-11, -5.6, -11.2, -13, -5, -18, 5, -18, 11.2, -13, 11, -5.6, 0, -8], look.accent, INK, 1.4); line(c, [0, -17.6, 0, -9], shade(look.accent, 0.72), 1); ell(c, 0, -18, 1.4, 1.2, shade(look.accent, 0.7)); if (!back) { smooth(c, side ? [5, -9, 18, -7, 18.6, -4.4, 5, -5.4] : [-9, -8, 0, -10, 9, -8, 8, -3.4, 0, -2, -8, -3.4], shade(look.accent, 0.76), INK, 1.2); if (!side) ell(c, 0, -13, 3, 2.6, '#fbf6e6', INK, 0.8); } },
        headset(c, look, side, back) { c.beginPath(); c.arc(0, -6, 12, Math.PI * 1.06, Math.PI * 1.94); c.strokeStyle = INK; c.lineWidth = 4.6; c.stroke(); c.strokeStyle = look.accent; c.lineWidth = 2.4; c.stroke(); for (const x of side ? [0] : [-11.6, 11.6]) { box(c, x - 3.2, -8, 6.4, 9.6, 2.6, look.accent, INK, 1.3); box(c, x - 1.2, -5.6, 2.4, 4.6, 1, GLOW); } if (!back) { const m = side ? [2, 0, 8, 5, 10, 4] : [11, 0, 8, 6, 4, 6]; line(c, m, INK, 2.4); ell(c, m[4], m[5], 1.7, 1.5, DARK, INK, 0.7); } },
        knit(c, look) { smooth(c, [-11.4, -5, -11.6, -13, -5, -19, 5, -19, 11.6, -13, 11.4, -5, 0, -7], look.accent, INK, 1.4); for (const x of [-6, -2, 2, 6]) line(c, [x, -17, x * 1.3, -9], shade(look.accent, 0.8), 1); smooth(c, [-12, -4, -11.6, -9.6, 0, -11, 11.6, -9.6, 12, -4, 0, -6], shade(look.accent, 1.18), INK, 1.2); ell(c, 0, -20, 3.4, 3.2, '#fbf6e6', INK, 1.1); },
        bucket(c, look, side) { smooth(c, [-8.6, -9, -8, -17, 0, -18.6, 8, -17, 8.6, -9], look.accent, INK, 1.4); smooth(c, [-9, -10, 9, -10, 14, -3.6, side ? 4 : 0, -2.4, -14, -3.6], shade(look.accent, 0.86), INK, 1.4); line(c, [-8.4, -10, 8.4, -10], shade(look.accent, 0.62), 1.6); },
    });
    const wear = (outfit, shirt, hat, accent, pants, more) => ({ outfit, western: outfit === 'shirt', modern: true, shirt, hat, accent, pants, armor: undefined, cape: undefined, apron: undefined, felt: undefined, glasses: false, ...more });
    const LOOKS = [{
        0: wear('shirt', '#6f8fa8', 'knit', '#a8433a', '#4a4a5c', { glasses: true }), 1: wear('shirt', '#5f7f56', 'bucket', '#8a8a5a', '#5a5048'), 2: wear('dress', '#4f9a86', 'none', '#e8c25a'), 3: wear('overalls', '#e8dcc2', 'ballcap', '#5f8f4a', '#46648a'), 4: wear('shirt', '#d98a4a', 'none', '#fbf6e6', '#3f4a5e'),
        5: wear('overalls', '#cfd6dc', 'goggles', '#3f7f80', '#3f4356'), 6: wear('dress', '#8a5fa0', 'none', '#f0c452', undefined, { glasses: true }), 7: wear('shirt', '#2f4a6e', 'ballcap', '#26344f', '#2b3145'), 8: wear('shirt', '#f6f3ea', 'chef', '#c43c30', '#4a4650', { apron: '#3f6f66' }), 9: wear('shirt', '#33364a', 'none', '#7fe3e0', '#262838'),
        14: wear('shirt', '#8a6a4a', 'ballcap', '#c98a2c', '#4a4650'), 15: wear('shirt', '#f4f6f4', 'none', '#3fa08a', '#4f8f9a', { glasses: true }), 16: wear('overalls', '#d8c8a0', 'ballcap', '#e0a83a', '#4a5268'), 17: wear('overalls', '#c9ced6', 'ballcap', '#e0702f', '#35538a'), 18: wear('overalls', '#b9c4cc', 'headset', '#e0a83a', '#3a4a66'), 19: wear('shirt', '#46648a', 'aviator', '#e6b84a', '#3a3f52'),
        20: wear('shirt', '#57a08c', 'headset', '#e0702f', '#3f4a66', { girl: true, hair: '#d9843c', glasses: true }), 21: wear('shirt', '#3a4a7c', 'none', '#f0c452', '#4a4650', { girl: false, hair: '#e6cf9a' }),
    }, {
        0: wear('shirt', '#7a8f7a', 'knit', '#5a4a7c', '#4a4640', { glasses: true }), 1: wear('shirt', '#8a7a56', 'bucket', '#5f7050', '#4f4a44'), 2: wear('dress', '#e08a9a', 'none', '#fbf6e6'), 3: wear('overalls', '#f0e6d0', 'bucket', '#c9b27a', '#4a6a7a'), 4: wear('shirt', '#4a5a8a', 'none', '#f0c452', '#33364a'),
        5: wear('overalls', '#d8d2c4', 'goggles', '#a8433a', '#4a4a52'), 6: wear('dress', '#5f8f9a', 'none', '#fbf6e6', undefined, { glasses: true }), 7: wear('shirt', '#3a3f5a', 'ballcap', '#8f2f3a', '#2b2d3c'), 8: wear('shirt', '#f6f3ea', 'chef', '#35466e', '#4a4650', { apron: '#8f3a34' }), 9: wear('shirt', '#2f3042', 'none', '#e0574c', '#24252f'),
        14: wear('shirt', '#6f6a5a', 'ballcap', '#3f7f60', '#4a4650'), 15: wear('shirt', '#f4f6f4', 'none', '#6f8fc0', '#7a9ab0', { glasses: true }), 16: wear('overalls', '#dcd2b0', 'ballcap', '#c43c30', '#4f5560'), 17: wear('overalls', '#d8d8d0', 'ballcap', '#3f7f80', '#4f5966'), 18: wear('overalls', '#d0cabc', 'headset', '#c43c30', '#3f6658'), 19: wear('shirt', '#7a4a4a', 'aviator', '#e6b84a', '#3f4a44'),
        20: wear('shirt', '#8a6ac0', 'headset', '#7fe3e0', '#33364a', { girl: true, beard: undefined, hair: '#2f2a36' }), 21: wear('shirt', '#2f3f6a', 'none', '#fbf6e6', '#4a4640', { girl: false, hair: '#3a3644', glasses: true }),
    }];
    const olderLook = Art.folkLook, seen = new Map();
    function folkLook(sd, role, era) {
        if (era < 8 || role > 9 && role < 14) return olderLook(sd, role, era);
        const key = sd * 100 + role;
        if (!seen.has(key)) seen.set(key, { ...olderLook(sd, role < 20 ? role : role === 20 ? 6 : 17, 7), ...LOOKS[sd][role] });
        return seen.get(key);
    }

    // =====================================================================
    // Things that stand on a tile
    // =====================================================================
    // cells is a tilted panel: the four corners, and how many cells it has.
    function cells(c, x0, y0, w, h, lean, nx, ny) {
        const at = (u, v) => [x0 + w * u + lean * (1 - v), y0 + h * v];
        poly(c, [...at(0, 0), ...at(1, 0), ...at(1, 1), ...at(0, 1)], vgrad(c, y0, y0 + h, '#5f86c0', CELL), INK, 1.7);
        for (let i = 1; i < nx; i++) line(c, [...at(i / nx, 0), ...at(i / nx, 1)], 'rgba(214,230,250,0.65)', 1); for (let i = 1; i < ny; i++) line(c, [...at(0, i / ny), ...at(1, i / ny)], 'rgba(214,230,250,0.65)', 1);
        poly(c, [...at(0.08, 0.08), ...at(0.34, 0.08), ...at(0.16, 0.92), ...at(0.04, 0.92)], 'rgba(255,255,255,0.2)');
    }
    function solar(c) {
        shadow(c, 24, 6, 1, -1);
        box(c, -12, -12, 24, 12, 2.4, WHITE, INK, 1.6); box(c, -8, -8.6, 9, 5, 1, DARK, INK, 1); for (let i = 0; i < 3; i++) line(c, [-6.4 + i * 2.8, -7.4, -6.4 + i * 2.8, -4.8], '#9cf07a', 1.6); ell(c, 7, -6, 2, 2, GOLD, INK, 0.9);
        limb(c, 0, -11, 0, -26, 4, STEEL); cells(c, -25, -46, 47, 26, 4, 4, 3); line(c, [-25, -19.4, 22, -19.4], PALE, 2);
    }
    // screen shows something moving on a computer.
    function screen(c, x, y, w, h, on) { box(c, x, y, w, h, 1, on ? vgrad(c, y, y + h, '#2f6f86', '#1f3f5c') : '#39404e', INK, 1); if (!on) poly(c, [x + 2, y + h - 2, x + w * 0.4, y + 2, x + w * 0.55, y + 2, x + w * 0.2, y + h - 2], 'rgba(255,255,255,0.13)'); }
    function computer(c, sd, on) {
        shadow(c, 19, 5, 1, -1); const wood = sd ? '#7a5440' : '#a8794e';
        for (const x of [-15, 12]) box(c, x, -14, 3.4, 14, 0.8, shade(wood, 0.75), INK, 1.2); box(c, 3, -13, 8, 12, 1.4, DARK, INK, 1.3); ell(c, 7, -10, 1.2, 1.2, on ? '#9cf07a' : '#7a6a64'); for (const y of [-7, -4.6]) line(c, [5, y, 9, y], IRON, 1);
        box(c, -18, -18, 36, 5.4, 1.4, wood, INK, 1.5); line(c, [-16, -16.6, 16, -16.6], shade(wood, 1.3), 1.2);
        box(c, -3, -23, 6, 6, 0.8, STEEL, INK, 1.1); box(c, -7, -19.4, 14, 2.6, 1, STEEL, INK, 1); box(c, -15, -43, 30, 21, 2.2, sd ? '#e8e2d2' : WHITE, INK, 1.7); screen(c, -12.4, -40.6, 24.8, 15.6, on);
        poly(c, [-11, -16.6, 5, -16.6, 6.6, -13.6, -12.6, -13.6], PALE, INK, 1); line(c, [-9.6, -15.2, 4, -15.2], '#8d8b96', 0.9); ell(c, 11, -15.4, 2.2, 1.5, PALE, INK, 0.9);
    }
    function computing(c, t) {
        for (let i = 0; i < 4; i++) { const w = 4 + hash(i, t * 1.2 | 0, 31) * 11; line(c, [-10, -37.6 + i * 3.2, -10 + w, -37.6 + i * 3.2], ['#9cf07a', GLOW, '#ffe36a', '#fbf6e6'][i], 1.4); }
        const p = []; for (let i = 0; i < 5; i++) p.push(3 + i * 1.9, -29.6 - (Math.sin(t * 1.6 + i * 1.3) + 1) * 2.6); line(c, p, '#ff9a6a', 1.3); if (Math.sin(t * 5) > 0) box(c, -10, -27.6, 2.4, 1.4, 0, '#fff');
    }
    function antenna(c, sd, on) {
        shadow(c, 18, 5, 1, -1); const paint = sd ? '#c43c30' : '#e0702f';
        box(c, -15, -6, 30, 6, 1.4, '#a39d98', INK, 1.5); box(c, 5, -15, 10, 10, 1.4, WHITE, INK, 1.3); ell(c, 8, -11, 1.2, 1.2, on ? '#9cf07a' : '#7a6a64'); line(c, [10.6, -8, 13, -8], IRON, 1);
        const at = (k) => 9 - k * 7; for (let i = 0; i < 6; i++) { const y0 = -6 - i * 14, y1 = y0 - 14, a = at(i / 6), b = at((i + 1) / 6), col = i % 2 ? WHITE : paint; line(c, [-a, y0, b, y1], INK, 2.4); line(c, [a, y0, -b, y1], INK, 2.4); for (const d of [-1, 1]) { line(c, [d * a, y0, d * b, y1], INK, 4.4); line(c, [d * a, y0, d * b, y1], col, 2.4); } line(c, [-b, y1, b, y1], INK, 2.2); }
        line(c, [0, -90, 0, -108], INK, 3.6); line(c, [0, -90, 0, -108], STEEL, 1.6); ell(c, 0, -109, 2.6, 2.6, on ? '#ff5a4a' : '#8a4a44', INK, 1);
        for (const [x, y, k] of [[-10, -70, 1], [10, -54, 0.9]]) { ell(c, x, y, 7.6 * k, 8.4 * k, WHITE, INK, 1.5); ell(c, x - 1.4, y - 1, 4.6 * k, 5.4 * k, shade(PALE, 0.88)); line(c, [x, y, x + (x < 0 ? -7 : 7), y - 3], INK, 2); ell(c, x + (x < 0 ? -7 : 7), y - 3, 1.6, 1.6, GOLD, INK, 0.7); }
    }
    function waves(c, t) { for (let i = 0; i < 3; i++) { const k = (t * 0.5 + i / 3) % 1; c.globalAlpha = (1 - k) * 0.7; for (const d of [0, Math.PI]) { c.beginPath(); c.arc(0, -109, 6 + k * 20, d - 0.7, d + 0.7); c.strokeStyle = '#fffaf0'; c.lineWidth = 2; c.stroke(); } } c.globalAlpha = 1; if (Math.sin(t * 4) > 0) ell(c, 0, -109, 5, 5, 'rgba(255,110,90,0.5)'); }
    function microwave(c, sd, on) {
        shadow(c, 17, 5, 1, -1); const wood = sd ? '#7a5440' : '#a8794e', body = sd ? '#d9d3c4' : WHITE;
        box(c, -15, -18, 30, 18, 1.4, wood, INK, 1.5); line(c, [0, -16, 0, -2], INK, 1.2); for (const x of [-4, 4]) line(c, [x, -11, x, -7], GOLD, 1.8); box(c, -17, -21, 34, 4, 1, shade(wood, 1.25), INK, 1.3);
        box(c, -16, -40, 32, 19, 2.4, body, INK, 1.7); box(c, -13.6, -37.6, 19, 14, 1.4, on ? '#ffd98a' : '#4a4f5c', INK, 1.2); box(c, 7.4, -37.6, 6.4, 4, 0.8, on ? '#1f3f3c' : '#4a4f5c', INK, 0.8); for (let i = 0; i < 6; i++) ell(c, 8.6 + (i % 2) * 3.4, -31 + (i >> 1) * 3, 1, 1, '#8d8b96'); line(c, [4, -36, 4, -25], INK, 2.6); line(c, [4, -36, 4, -25], STEEL, 1.2);
        if (on) line(c, [8.4, -35.6, 12.6, -35.6], '#9cf07a', 1.3);
    }
    function spinning(c, t) { const a = t * 1.6; ell(c, -4.5, -27, 7, 2.2, 'rgba(255,255,255,0.5)', '#c98a4e', 0.8); ell(c, -4.5 + Math.cos(a) * 2, -28.6 + Math.sin(a) * 0.6, 4, 2, '#e0894a', INK, 0.8); ell(c, -4.5 + Math.cos(a) * 4, -29 + Math.sin(a), 1, 0.8, '#c43c30'); }

    function robotBase(c) {
        shadow(c, 21, 6, 1, -1);
        smooth(c, [-20, -4, -15, -13, 15, -13, 20, -4, 14, 3, -14, 3], '#8d96a6', INK, 1.7); ell(c, 0, -7, 13, 5, DARK, INK, 1.3); c.beginPath(); c.ellipse(0, -7, 9, 3.2, 0, 0, TAU); c.strokeStyle = GLOW; c.lineWidth = 1.5; c.stroke();
        for (const x of [-16, 16]) { box(c, x - 2, -20, 4, 13, 1.4, '#f0a83c', INK, 1.2); ell(c, x, -21, 2, 2, '#9cf07a', INK, 0.8); }
    }
    const JOB = ['#9aa3b0', '#7fbf5a', '#c98a4e', '#a59fae', '#e0b84a', '#f3d6c0']; // by job
    // robot hovers over its place with a small propeller. Its face turns to where it goes.
    const FACING = { down: [0, 1], 'down-right': [3.4, 0.8], 'up-right': [9.4, 0.3], '': [6.6, 0.5] };
    function robot(c, t, job, busy, off, moving, way = 'down') {
        const y = off ? -11 : -24 + Math.sin(t * 3) * 1.6, dip = busy ? Math.sin(t * 13) * 2.4 : 0;
        ell(c, 0, 0, off ? 13 : 10, off ? 4.6 : 3.6, 'rgba(24,22,36,0.26)');
        c.save(); c.translate(0, y + Math.max(0, dip)); if (moving) c.rotate(way === 'up' || way === 'down' ? 0 : 0.12);
        const arm = (d) => { const k = busy ? 10 + dip : 6; line(c, [d * 10, 0, d * 14, 4, d * 9, k], INK, 4); line(c, [d * 10, 0, d * 14, 4, d * 9, k], STEEL, 2); ell(c, d * 9, k + 1, 2.6, 2.2, '#f0a83c', INK, 1); };
        line(c, [0, -13, 0, -20], INK, 3.6); line(c, [0, -13, 0, -20], STEEL, 1.6);
        if (off) line(c, [-13, -20.6, 13, -20.6], INK, 2.6); else { ell(c, 0, -20.6, 16, 3, 'rgba(236,242,248,0.5)', 'rgba(255,255,255,0.6)', 0.8); const a = Math.cos(t * 40) * 15; line(c, [-a, -20.6, a, -20.6], 'rgba(43,39,48,0.6)', 1.8); }
        c.beginPath(); c.roundRect(-12, -13, 24, 22, 9); c.fillStyle = vgrad(c, -13, 9, '#ffffff', '#cdd3dc'); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
        const face = FACING[way]; c.save(); c.beginPath(); c.roundRect(-12, -13, 24, 22, 9); c.clip(); c.translate(face ? face[0] : 0, 0); c.scale(face ? face[1] : 1, 1);
        if (!face) for (const y of [-7, -4.4, -1.8]) line(c, [-5, y, 5, y], '#8a94a4', 1.3); else { box(c, -9, -8.6, 18, 9, 4.4, DARK, INK, 1.2); for (const x of [-4, 4]) if (off) line(c, [x - 1.8, -4, x + 1.8, -4], '#6f7a8a', 1.5); else if (Math.sin(t * 0.9 + 1) > 0.985) line(c, [x - 2, -4, x + 2, -4], GLOW, 1.5); else { ell(c, x, -4.2, 2, 2.5, GLOW); ell(c, x - 0.6, -5, 0.7, 0.7, '#fff'); } } c.restore();
        box(c, -9, 2.4, 18, 3.6, 1.6, JOB[job] || JOB[0], INK, 0.9); arm(-1); arm(1); c.restore();
    }

    // rocketBody stands on (0, 0), 92 high.
    function rocketBody(c, sat) {
        for (const d of [-1, 1]) smooth(c, [d * 9, -30, d * 20, -12, d * 20, 2, d * 14, -4, d * 8, -8], '#c43c30', INK, 1.7);
        poly(c, [-6, -4, 6, -4, 8, 3, -8, 3], IRON, INK, 1.5);
        smooth(c, [-10, -4, -12, -40, -9, -66, 0, -92, 9, -66, 12, -40, 10, -4], vgrad(c, -92, 0, '#ffffff', '#ccd2dc'), INK, 1.9); smooth(c, [-9, -66, 0, -92, 9, -66, 0, -63], sat ? '#e2b24e' : '#c43c30', INK, 1.5);
        for (const y of [-52, -14]) line(c, [-11.6, y, 11.6, y], '#c43c30', 3); ell(c, 0, -40, 5.6, 5.6, '#8fd0e0', INK, 1.6); ell(c, -1.6, -41.8, 1.7, 1.7, '#fff'); smooth(c, [-2.6, -22, 0, -28, 2.6, -22, 2.6, 0, -2.6, 0], '#c43c30', INK, 1.2); line(c, [-7, -60, -8.4, -20], 'rgba(255,255,255,0.8)', 2);
    }
    function pad(c, ready) {
        shadow(c, 34, 10, 1, -1);
        smooth(c, [-34, -8, -24, -18, 24, -18, 34, -8, 24, 5, -24, 5], '#aaa6a4', INK, 1.8); c.beginPath(); c.ellipse(0, -7, 20, 7.4, 0, 0, TAU); c.fillStyle = '#5c5a64'; c.fill(); c.strokeStyle = '#f0c452'; c.lineWidth = 2.4; c.stroke();
        for (const [x, y] of [[-27, -8], [27, -8], [-20, 0], [20, 0]]) ell(c, x, y, 1.8, 1.5, ready ? '#ff6a4a' : '#8a5a50', INK, 0.7);
        // The tower that holds it.
        for (const x of [22, 30]) { line(c, [x, -6, x, -86], INK, 4.2); line(c, [x, -6, x, -86], '#e0702f', 2.2); } for (let y = -14; y > -84; y -= 12) { line(c, [22, y, 30, y - 10], INK, 1.8); line(c, [30, y, 22, y - 10], INK, 1.8); }
        for (const y of [-34, -66]) { line(c, [22, y, ready ? 11 : 15, y], INK, 4.4); line(c, [22, y, ready ? 11 : 15, y], STEEL, 2.2); }
        if (ready) { c.save(); c.translate(0, -8); rocketBody(c); c.restore(); }
    }
    function venting(c, t) { plume(c, -10, -14, t, 10, 0.3); if (Math.sin(t * 5) > 0) ell(c, 26, -88, 3, 3, '#ff6a4a', INK, 0.8); }

    // =====================================================================
    // Homes
    // =====================================================================
    const ground = (c, X) => { c.fillStyle = 'rgba(24,22,36,0.22)'; c.fillRect(-X + 4, -4, X * 2, 10); };
    // glazing is a wall of glass, w wide, in n panes.
    function glazing(c, x, y, w, h, lit, n, frame) {
        box(c, x, y, w, h, 0.8, lit ? vgrad(c, y, y + h, '#ffe9b0', '#ffd587') : vgrad(c, y, y + h, '#bfe0e6', '#86b4c4'), INK, 1.5);
        for (let i = 0; i < n; i++) { const a = x + w * i / n, p = w / n; poly(c, [a + p * 0.12, y + h * 0.9, a + p * 0.5, y + 2, a + p * 0.72, y + 2, a + p * 0.34, y + h * 0.9], lit ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.32)'); if (i) line(c, [a, y, a, y + h], frame, 2.2); }
    }
    const bush = (c, x, y, k) => { for (const [a, b, r] of [[-6, 0, 6], [5, 1, 6.6], [0, -5, 6.4]]) ell(c, x + a * k, y + b * k, r * k, r * 0.86 * k, Art.season === 3 ? '#a9c0c4' : ['#6fa05a', '#5f9150', '#b98a48'][Art.season], INK, 1); if (Art.season < 2) ell(c, x + 3 * k, y - 4 * k, 1.7, 1.7, '#f0a0b8'); };
    const slats = (c, x, y, w, h, wood, gap) => { box(c, x, y, w, h, 0.8, wood, INK, 1.5); for (let a = x + gap; a < x + w - 1; a += gap) line(c, [a, y + 1, a, y + h - 1], shade(wood, 0.72), 1.3); };
    // A flat roof, seen a little from above, with what lies on it.
    const roof = (c, x0, x1, y, deep, color) => { poly(c, [x0 + deep * 0.3, y - deep, x1 - deep * 0.3, y - deep, x1, y, x0, y], color, INK, 1.6); };

    // Clan homes, 5×4 tiles.
    function condo(c, v, lit) {
        const X = 70, wall = [WHITE, '#ece4d4', '#dfe6e4', '#f0ddd0'][v % 4], wood = ['#b07a4a', '#8a6248', '#c08a52', '#7a5a48'][v % 4], trim = '#4a5260'; ground(c, X);
        roof(c, -X + 14, X, -122, 26, '#a7a5a6'); cells(c, -44, -145, 46, 19, 3, 5, 2); cells(c, 8, -145, 46, 19, -3, 5, 2); snowOn(c, -X + 20, X - 6, -122, 8);
        box(c, -X + 14, -122, X * 2 - 14, 60, 0.8, vgrad(c, -122, -62, wall, shade(wall, 0.9)), INK, 1.8); glazing(c, -44, -112, 62, 40, lit, 3, trim); slats(c, 26, -114, 38, 46, wood, 5); box(c, 33, -106, 24, 20, 0.8, lit ? '#ffe3a0' : '#a9cdd6', INK, 1.2);
        for (let x = -48; x <= 22; x += 10) line(c, [x, -76, x, -64], '#dfe8ea', 1.6); line(c, [-50, -77, 24, -77], INK, 2.6); line(c, [-50, -77, 24, -77], STEEL, 1.2);
        poly(c, [-X, -62, X, -62, X + 2, -54, -X - 2, -54], '#c9c5c0', INK, 1.5);
        box(c, -X, -54, X * 2 - 8, 54, 0.8, vgrad(c, -54, 0, shade(wall, 0.97), shade(wall, 0.86)), INK, 1.8); glazing(c, -62, -46, 62, 40, lit, 4, trim);
        box(c, 12, -44, 26, 44, 0.8, wood, INK, 1.7); box(c, 17, -38, 6, 32, 0.6, lit ? '#ffe3a0' : '#a9cdd6', INK, 1); line(c, [33, -24, 33, -14], PALE, 2.2); box(c, 43, -34, 7, 10, 1, DARK, INK, 1); ell(c, 46.5, -30.6, 1.5, 1.5, GLOW); box(c, 8, -3, 34, 5, 1, '#d5cdc0', INK, 1.2);
        bush(c, 58, -6, 1); if (lit) ell(c, 25, -50, 17, 8, 'rgba(255,226,140,0.35)'); line(c, [14, -51, 36, -51], lit ? '#fff3c4' : PALE, 2.4);
    }
    function machiya(c, v, lit) {
        const X = 70, wall = ['#e6e0d4', '#d6d2cc', '#e8dcc6'][v % 3], wood = ['#6b4637', '#8a5a40', '#4f4a48'][v % 3], cloth = ['#35466e', '#8f2f3a', '#3f6658', '#6a4a7c'][v % 4]; ground(c, X);
        c.save(); c.translate(-4, 0); Art.kawara(c, X, X - 26, -156, -126, ['#5a6270', '#3f4552', '#828c9c']); cells(c, -40, -153, 72, 18, 0, 8, 2); snowOn(c, -X + 24, X - 24, -156, 10); c.restore();
        box(c, -X + 10, -126, X * 2 - 26, 64, 0.8, vgrad(c, -126, -62, wall, shade(wall, 0.9)), INK, 1.8); glazing(c, -48, -114, 50, 36, lit, 3, wood); slats(c, 8, -116, 38, 42, wood, 4.4); if (lit) for (let x = 12; x < 44; x += 4.4) line(c, [x + 2, -114, x + 2, -76], 'rgba(255,220,140,0.75)', 1.5);
        line(c, [-54, -70, 4, -70], INK, 3); line(c, [-54, -70, 4, -70], wood, 1.4); for (const x of [-46, -8]) bush(c, x, -72, 0.6);
        poly(c, [-X - 4, -52, -X + 4, -64, X - 4, -64, X + 4, -52], '#4f5563', INK, 1.7); line(c, [-X, -55, X, -55], '#828c9c', 1.6);
        box(c, -X, -52, X * 2, 52, 0.8, vgrad(c, -52, 0, '#bdb7b0', '#9c968f'), INK, 1.8); slats(c, -64, -46, 26, 42, wood, 4.4); glazing(c, -34, -44, 38, 38, lit, 2, wood);
        box(c, 11, -45, 28, 45, 0.8, '#3f3a3c', INK, 1.7); for (const x of [18, 32]) { box(c, x - 5.4, -36, 10.8, 34, 0.6, lit ? '#ffe3a0' : '#cfe0dc', INK, 1.1); line(c, [x, -35, x, -3], wood, 1.4); } for (let i = 0; i < 3; i++) poly(c, [12 + i * 9, -44, 20 + i * 9, -44, 20 + i * 9, -31, 12 + i * 9, -31], cloth, INK, 1);
        box(c, 46, -46, 16, 26, 2.4, lit ? '#fff0c0' : '#efe7d6', INK, 1.5); c.fillStyle = cloth; c.beginPath(); c.arc(54, -34, 4.6, 0, TAU); c.fill(); bush(c, 55, -6, 0.9); if (lit) ell(c, 54, -33, 15, 18, 'rgba(255,232,170,0.3)');
    }

    // villa: three floors of glass and wood, each to one side of the other.
    function villa(c, w, h, v, sd, lit) {
        const X = w * 16 - 4, wall = sd ? '#e2dccf' : ['#f4f2ec', '#ece8e0', '#e6ecec'][v % 3], wood = sd ? '#6b4637' : '#b07a4a', trim = '#454d5c', edge = '#cfcbc6', on = (x) => lit && hash(x, v, 5) > 0.22; ground(c, X);
        const floor = (x0, x1, y0, y1) => { box(c, x0, y0, x1 - x0, y1 - y0, 0.8, vgrad(c, y0, y1, wall, shade(wall, 0.88)), INK, 1.9); };
        const slab = (x0, x1, y) => { box(c, x0, y - 8, x1 - x0, 9, 1.2, edge, INK, 1.6); snowOn(c, x0 + 2, x1 - 2, y - 8, 9); if (lit) line(c, [x0 + 8, y + 3, x1 - 8, y + 3], 'rgba(255,240,190,0.9)', 2); };
        const rail = (x0, x1, y) => { box(c, x0, y - 16, x1 - x0, 16, 0.8, 'rgba(214,236,242,0.5)', INK, 1.2); for (let x = x0 + 24; x < x1 - 4; x += 24) line(c, [x, y - 16, x, y], 'rgba(43,39,48,0.6)', 1.2); line(c, [x0, y - 17, x1, y - 17], PALE, 2.4); };
        // The top: panels, a dish, and a room of glass.
        roof(c, -34, 120, -282, 40, '#a5a3a6'); for (const x of [-22, 24, 70]) cells(c, x, -318, 40, 32, 0, 4, 3); line(c, [108, -290, 108, -340], INK, 4.4); line(c, [108, -290, 108, -340], STEEL, 2); ell(c, 100, -336, 9, 10, WHITE, INK, 1.7); ell(c, 98, -337, 5.4, 6.4, shade(PALE, 0.88)); line(c, [100, -336, 90, -341], INK, 2.2); ell(c, 89, -341, 2, 2, lit ? '#ff6a5a' : GOLD, INK, 0.8);
        floor(-34, 120, -276, -196); slab(-46, 132, -276); glazing(c, -22, -264, 88, 62, on(1), 4, trim); slats(c, 74, -266, 40, 70, wood, 5.6);
        // A garden on the terrace of the middle floor.
        roof(c, -150, -34, -190, 24, sd ? '#b9ad94' : '#c9a878'); for (const [x, k] of [[-132, 1.5], [-104, 1.1], [-58, 1.35]]) { box(c, x - 13 * k, -206, 26 * k, 11, 1.4, trim, INK, 1.3); bush(c, x, -212, 1.25 * k); }
        if (sd) { limb(c, -82, -196, -80, -226, 3, '#6b4637'); for (const [a, b, r] of [[-92, -228, 11], [-74, -234, 13], [-66, -222, 9]]) ell(c, a, b, r, r * 0.62, Art.season === 3 ? '#c9dce0' : Art.season === 0 ? '#f0b8c8' : Art.season === 2 ? '#d0603c' : '#5f8a52', INK, 1.4); } else { poly(c, [-94, -220, -80, -234, -64, -220], '#e0702f', INK, 1.5); line(c, [-79, -220, -79, -198], INK, 3); }
        floor(-150, 100, -184, -104); slab(-164, 112, -184); rail(-160, -38, -192); glazing(c, -138, -172, 128, 62, on(2), 6, trim); slats(c, 0, -174, 30, 70, wood, 5.6); glazing(c, 40, -166, 48, 44, on(3), 2, trim);
        slab(-X - 2, X + 2, -100); rail(100, X - 4, -108); bush(c, 128, -112, 1); bush(c, 152, -112, 1.2);
        // Below: the living room, the door, and where the car sleeps.
        floor(-X + 6, X - 6, -99, 0); glazing(c, -X + 16, -90, 112, 82, on(4), 5, trim); box(c, -X + 8, -8, 128, 8, 0.8, edge, INK, 1.3);
        slats(c, -34, -92, 68, 92, wood, 6.8); box(c, -18, -58, 36, 58, 0.8, trim, INK, 1.8); box(c, -14, -54, 28, 50, 0.6, lit ? '#ffe3a0' : '#a9cdd6', INK, 1.4); line(c, [0, -54, 0, -4], trim, 2.4); for (const d of [-1, 1]) line(c, [d * 4, -34, d * 4, -20], PALE, 2.2); box(c, -40, -70, 80, 7, 1.4, edge, INK, 1.6); if (lit) for (const x of [-26, 0, 26]) ell(c, x, -61, 2.4, 1.6, '#fff6cc');
        box(c, 23, -44, 7, 11, 1.2, DARK, INK, 1); ell(c, 26.5, -40, 1.6, 1.6, GLOW); box(c, 48, -80, 108, 76, 1, '#8f939c', INK, 1.8); for (let y = -70; y < -8; y += 12) line(c, [49, y, 155, y], 'rgba(43,39,48,0.4)', 1.5); for (let i = 0; i < 4; i++) box(c, 56 + i * 25, -78, 18, 7, 0.8, lit ? '#ffe3a0' : '#bfe0e6', INK, 1);
        box(c, 38, -50, 7, 18, 1.6, WHITE, INK, 1.2); line(c, [41, -34, 37, -22, 46, -16], INK, 1.8); ell(c, 41.5, -45, 1.7, 1.7, '#9cf07a'); for (const x of [-X + 2, -44, 168]) bush(c, x, -5, 1);
        for (let i = 0; i < 2; i++) box(c, -26 - i * 5, -3 + i * 3.4, 52 + i * 10, 4.4, 1, '#d5d1cb', INK, 1.1);
        if (sd) { box(c, -34, -96, 68, 24, 1.4, '#35466e', INK, 1.4); c.fillStyle = '#fbf6e6'; c.beginPath(); c.arc(0, -84, 7, 0, TAU); c.fill(); c.fillStyle = '#c43c30'; c.beginPath(); c.arc(0, -84, 4, 0, TAU); c.fill(); }
    }
    const olderHome = Art.home, olderClan = Art.clanHome, olderInside = Art.inside;
    const home = (c, level, w, h, v, sd, lit) => (level > 9 ? villa(c, w, h, v, sd, lit) : olderHome(c, level, w, h, v, sd, lit));
    const clanHome = (c, era, v, sd, lit) => (era < 8 ? olderClan(c, era, v, sd, lit) : sd ? machiya(c, v, lit) : condo(c, v, lit));
    function inside(c, level, w, h, v, sd, front) {
        if (level < 10) { olderInside(c, level, w, h, v, sd, front); return; }
        olderInside(c, 4, w, h, v, sd, front);
        const X = w * 16, H = h * T, paper = sd ? '#e6e0d0' : '#f0eee8', wood = sd ? '#6b4637' : '#b07a4a';
        const wall = (x0, y0, ww, hh) => { box(c, x0, y0, ww, hh, 1, vgrad(c, y0, y0 + hh, paper, shade(paper, 0.9)), INK, 1.7); line(c, [x0 + 1, y0 + hh - 3, x0 + ww - 1, y0 + hh - 3], '#fff3c4', 2); };
        if (front) { for (const d of [-1, 1]) wall(d > 0 ? 16 : -X, -31, X - 16, 31); return; }
        // A pale floor, a big rug, a wall of glass with the garden behind.
        for (let y = -H + T; y < -T; y += T) { c.fillStyle = (y / T) % 2 ? '#d9c4a0' : '#d2bb95'; c.fillRect(-X + 2, y, X * 2 - 4, T); line(c, [-X + 2, y, X - 2, y], 'rgba(90,70,50,0.18)', 1); }
        wall(-X, -H - 26, X * 2, 54);
        for (const [x, ww] of [[-X + 12, 108], [X - 120, 108]]) { box(c, x, -H - 19, ww, 38, 1, '#454d5c', INK, 1.5); c.fillStyle = vgrad(c, -H - 17, -H + 17, '#a8dcea', '#dff0e2'); c.fillRect(x + 2, -H - 17, ww - 4, 34); for (let i = 0; i < 4; i++) bush(c, x + 14 + i * 27, -H + 12, 0.8); for (const k of [1, 2]) line(c, [x + ww * k / 3, -H - 18, x + ww * k / 3, -H + 18], '#454d5c', 2.2); }
        slats(c, -44, -H - 22, 88, 46, wood, 6); box(c, -30, -H - 18, 60, 32, 2, DARK, INK, 1.7); box(c, -27, -H - 15, 54, 26, 1, vgrad(c, -H - 15, -H + 11, '#3f8fa8', '#24507a')); smooth(c, [-27, -H + 11, -14, -H, -4, -H + 5, 10, -H - 5, 27, -H + 6, 27, -H + 11], '#5fa070'); ell(c, 15, -H - 9, 3.4, 3.4, '#ffe9a0');
        c.beginPath(); c.roundRect(-52, -H + T * 3, 104, T * 3, 12); c.fillStyle = sd ? '#46587c' : '#5f9a96'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke(); c.beginPath(); c.roundRect(-45, -H + T * 3 + 7, 90, T * 3 - 14, 8); c.strokeStyle = 'rgba(255,250,235,0.7)'; c.lineWidth = 2; c.stroke();
        for (const d of [-1, 1]) { line(c, [d * 70, -H - 26, d * 70, -H - 8], INK, 1.6); ell(c, d * 70, -H - 6, 7, 5, '#fff6d0', INK, 1.2); }
    }

    // =====================================================================
    // The electric car. dir and the people are as in motors.js.
    // =====================================================================
    function rim(c, x, y, r, t) { ell(c, x, y, r, r, TIRE, INK, 1.7); ell(c, x, y, r * 0.66, r * 0.66, PALE, INK, 1); for (let i = 0; i < 3; i++) { const a = t + i * TAU / 3; line(c, [x, y, x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6], '#6b7280', 2.2); } ell(c, x, y, 1.6, 1.6, GLOW, INK, 0.7); }
    function electric(c, color, dir, t, turn, moving, people) {
        const lo = shade(color, 0.7), hi = shade(color, 1.26), hop = moving ? Math.sin(turn * 1.6) * 0.4 : 0;
        if (dir === 'left' || dir === 'right') {
            ell(c, 0, -2, 48, 7, 'rgba(24,22,36,0.28)'); if (moving) for (let i = 0; i < 3; i++) { const k = (t * 2.4 + i / 3) % 1; line(c, [-50 - k * 16, -10 - i * 8, -58 - k * 24, -10 - i * 8], 'rgba(255,255,255,' + (0.6 * (1 - k)).toFixed(2) + ')', 2); }
            c.save(); c.translate(0, hop); smooth(c, [-32, -24, -22, -43, 0, -48, 18, -42, 31, -24], '#2f3a48', null);
            people.slice(0, 4).forEach((_, i, all) => { const k = all.length - 1 - i; someone(c, all[k], 'right', [7, -14, -3, -20][k], k > 1 ? -17 : -13, 0.7, [-34, -46, 68, 28]); });
            smooth(c, [-30, -25, -21, -42, 0, -46.6, 17, -41, 29, -25], 'rgba(190,228,238,0.4)', INK, 1.4); poly(c, [2, -44, 9, -43, 0, -26, -8, -26], 'rgba(255,255,255,0.34)');
            smooth(c, [-46, -11, -47, -20, -40, -28, -26, -31, -24, -26, 26, -26, 40, -23, 48, -15, 46, -8, 30, -6, -36, -6], vgrad(c, -31, -6, hi, lo), INK, 1.8); smooth(c, [-34, -31, -22, -45, 0, -50, 18, -45, 32, -27, 26, -28, 16, -40, 0, -45.6, -20, -41, -29, -28], color, INK, 1.6); line(c, [-3, -46, -4, -27], color, 3); line(c, [-3, -45, -4, -27, -4, -9], 'rgba(43,39,48,0.65)', 1.2);
            line(c, [-40, -22, 42, -20], 'rgba(255,255,255,0.6)', 1.6); line(c, [-13, -20, -8, -20], PALE, 2); line(c, [-20, -8.4, 20, -8.4], GLOW, 1.8); smooth(c, [36, -21, 45, -17, 46, -14, 38, -16], '#f4fdff', INK, 1.1); line(c, [-46, -21, -42, -24], '#ff5a4a', 3); c.restore();
            rim(c, -28, -8, 8.6, turn); rim(c, 29, -8, 8.6, turn); return;
        }
        ell(c, 0, -5, 26, 11, 'rgba(24,22,36,0.28)'); for (const d of [-1, 1]) box(c, d * 18 - 4, -14, 8, 15, 2.6, TIRE, INK, 1.4);
        c.save(); c.translate(0, hop); const up = dir === 'up';
        smooth(c, [-18, -26, -13, -51, 13, -51, 18, -26], '#2f3a48', null); [2, 3, 0, 1].filter((i) => people[i]).forEach((i) => someone(c, people[i], dir, i % 2 ? (up ? 7 : -7) : up ? -7 : 7, i > 1 ? -22 : -18, 0.68, [-15, -54, 30, 32]));
        smooth(c, [-18, -27, -13, -50, 13, -50, 18, -27], 'rgba(190,228,238,0.4)', INK, 1.3); smooth(c, [-18, -42, -13, -54, 0, -56, 13, -54, 18, -42, 0, -49], color, INK, 1.7); line(c, [-9, -52.6, 0, -53.6, 9, -52.6], hi, 2); for (const d of [-1, 1]) { line(c, [d * 14, -48, d * 19, -27], INK, 4.4); line(c, [d * 14, -48, d * 19, -27], color, 2.3); }
        smooth(c, [-24, -9, -24, -22, -16, -30, 0, -32, 16, -30, 24, -22, 24, -9, 0, -5], vgrad(c, -32, -6, hi, lo), INK, 1.8);
        if (up) { box(c, -19, -20, 38, 4, 2, '#ff5a4a', INK, 1.2); box(c, -7, -14, 14, 6, 1, '#fbf6e6', INK, 1); } else { smooth(c, [-21, -21, -10, -18, -11, -14.6, -21, -16], '#f4fdff', INK, 1.2); smooth(c, [21, -21, 10, -18, 11, -14.6, 21, -16], '#f4fdff', INK, 1.2); line(c, [-9, -16.4, 9, -16.4], GLOW, 1.8); line(c, [-12, -28, 0, -29.6, 12, -28], 'rgba(255,255,255,0.6)', 1.8); box(c, -8, -12.4, 16, 4.4, 1.4, lo, INK, 1); }
        c.restore();
    }

    // =====================================================================
    // Effects. k goes from 0 to 1.
    // =====================================================================
    const label = (c, text, y, size) => { c.font = '900 ' + size + 'px "Noto Serif", Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = size / 5; c.strokeStyle = INK; c.strokeText(text, 0, y); c.fillStyle = '#ffd34d'; c.fillText(text, 0, y); };
    function countdown(c, k, n) {
        const left = (1 - k) * n / 1000, beat = left % 1; label(c, String(Math.ceil(left)), -128, 26 + beat * 12);
        const puffs = []; for (let i = 0; i < 8; i++) { const a = i * TAU / 8, p = (k * 6 + i * 0.37) % 1; puffs.push([Math.cos(a) * (12 + p * 26 * k), 4 + Math.sin(a) * (4 + p * 10 * k), (3 + 9 * k) * (1 - p)]); } cloud(c, puffs.filter((p) => p[2] > 0.6), '#c9c5cf', '#f4f2f7');
    }
    function liftoff(c, k) {
        const t = k * 6, y = -8 - 14 * t * t * t - 6 * t;
        const puffs = []; for (let i = 0; i < 18; i++) { const a = i * TAU / 18 + hash(i, 1, 7), r = (20 + hash(i, 2, 7) * 90) * Math.pow(k, 0.4), s = (14 + hash(i, 3, 7) * 16) * Math.min(1, k * 7) * Math.min(1, (1 - k) * 1.8); puffs.push([Math.cos(a) * r, Math.sin(a) * r * 0.42 + 2, s]); }
        cloud(c, puffs.filter((p) => p[2] > 0.6), k < 0.1 ? '#ffb45a' : '#a8a2ae', k < 0.1 ? '#ffe9a0' : '#dcd8e0');
        for (let i = 0; i < 12; i++) { const back = i / 12, py = y + 30 + (8 - y) * back; if (t < 4.6 && py < 0) { c.globalAlpha = (1 - back * 0.7) * Math.min(1, (1 - k) * 2); ell(c, Math.sin(i * 2 + t * 4) * 3, py, 7 + back * 12, 7 + back * 10, '#e8e4ec'); } } c.globalAlpha = 1;
        if (y < -1500) return;
        c.save(); c.translate(Math.sin(t * 40) * 0.8, y); smooth(c, [-7, 2, -9, 20, 0, 52 + Math.sin(t * 50) * 9, 9, 20, 7, 2], '#ff8a3c'); smooth(c, [-4, 2, -5, 16, 0, 34 + Math.sin(t * 43) * 6, 5, 16, 4, 2], '#fff0a0'); rocketBody(c); c.restore();
    }
    const spark = (c, x, y, r, seed) => { const p = [x, y]; for (let i = 1; i < 4; i++) { const a = hash(seed, i, 61) * TAU; p.push(x + Math.cos(a) * r * i / 3, y + Math.sin(a) * r * i / 3); } line(c, p, 'rgba(127,227,224,0.7)', 4); line(c, p, '#ffffff', 1.5); };
    function shock(c, k) { c.globalAlpha = 1 - k; for (let i = 0; i < 4; i++) spark(c, 0, -14, 20, i + (k * 6 | 0) * 9); c.globalAlpha = 1; }
    function zapped(c, k, n) { // for as long as the creature can't move
        const t = k * n / 90 | 0; for (let i = 0; i < 4; i++) spark(c, hash(i, t, 62) * 30 - 15, -6 - hash(i, t, 63) * 26, 12, i * 7 + t);
        for (let i = 0; i < 3; i++) { const a = k * n / 260 + i * TAU / 3; poly(c, [Math.cos(a) * 15, -46 + Math.sin(a) * 4 - 4, Math.cos(a) * 15 + 3, -46 + Math.sin(a) * 4, Math.cos(a) * 15, -46 + Math.sin(a) * 4 + 4, Math.cos(a) * 15 - 3, -46 + Math.sin(a) * 4], '#ffe36a', INK, 0.9); }
    }
    function bolt(c, t) { const p = [-16, 0]; for (let i = 1; i < 6; i++) p.push(-16 + i * 6, (hash(i, t * 24 | 0, 64) - 0.5) * 11); line(c, p, 'rgba(127,227,224,0.75)', 6); line(c, p, '#ffffff', 2); ell(c, 12, 0, 4, 4, '#ffffff', GLOW, 1.6); }
    function cured(c, t) { for (let i = 0; i < 3; i++) { const k = (t * 0.5 + i / 3) % 1; c.globalAlpha = Math.sin(k * Math.PI) * 0.9; const x = [-13, 12, 2][i], y = -14 - k * 30; box(c, x - 1.3, y - 4, 2.6, 8, 0.7, '#9ff0a0', INK, 0.7); box(c, x - 4, y - 1.3, 8, 2.6, 0.7, '#9ff0a0'); } c.globalAlpha = 1; }

    // =====================================================================
    // Icons
    // =====================================================================
    const small = (dx, dy, k, fn) => (c) => { c.save(); c.translate(dx, dy); c.scale(k, k); fn(c); c.restore(); };
    function satellite(c) {
        for (const d of [-1, 1]) { line(c, [d * 6, 0, d * 10, 0], INK, 3); c.save(); c.translate(d * 22, 0); cells(c, -12, -8, 24, 16, 0, 4, 2); c.restore(); }
        box(c, -7, -10, 14, 20, 2, GOLD, INK, 1.7); for (const y of [-5, 0, 5]) line(c, [-6, y, 6, y], '#b98a2c', 1); smooth(c, [-9, 10, 9, 10, 5, 17, -5, 17], WHITE, INK, 1.6); line(c, [0, 16, 0, 22], INK, 2); ell(c, 0, 22.6, 1.8, 1.8, '#c43c30', INK, 0.8); line(c, [3, -10, 6, -18], INK, 1.6);
    }
    Object.assign(ICONS, {
        210: (c) => { for (const k of [-7, 0, 7]) for (const d of [-1, 1]) { line(c, [k, d * 9, k, d * 14], INK, 3.4); line(c, [k, d * 9, k, d * 14], GOLD, 1.6); line(c, [d * 9, k, d * 14, k], INK, 3.4); line(c, [d * 9, k, d * 14, k], GOLD, 1.6); } box(c, -10.5, -10.5, 21, 21, 2, '#3a4152', INK, 1.7); box(c, -5.4, -5.4, 10.8, 10.8, 1, '#57708a', INK, 1); line(c, [-3, 2.6, 0, -2.4, 3, 2.6], GLOW, 1.6); ell(c, -7.6, -7.6, 1.2, 1.2, PALE); },
        211: (c) => { c.save(); c.rotate(0.28); box(c, -3.4, -15, 6.8, 5, 1, STEEL, INK, 1.5); box(c, -8, -11, 16, 25, 2.6, '#3f7f60', INK, 1.7); box(c, -8, -11, 16, 7, 1.4, GOLD, INK, 1.2); poly(c, [2, -2, -4, 5, 0, 5, -2, 11, 5, 3, 1, 3], '#ffe36a', INK, 0.9); line(c, [-5.4, -2, -5.4, 11], 'rgba(255,255,255,0.4)', 1.8); c.restore(); },
        212: small(1, 14, 0.58, solar), 213: small(0, 13, 0.62, (c) => { computer(c, 0, true); computing(c, 2); }), 214: small(0, 14, 0.27, (c) => antenna(c, 0, true)),
        215: (c) => { c.save(); c.rotate(0.16); box(c, -8, -14, 16, 28, 3, DARK, INK, 1.7); box(c, -6, -11, 12, 21, 1, vgrad(c, -11, 10, '#5fc0c8', '#2f6f96')); for (let i = 0; i < 6; i++) box(c, -4.6 + (i % 3) * 3.4, -5 + (i >> 1 >> 0 & 1) * 0 + Math.floor(i / 3) * 4, 2.4, 2.4, 0.6, ['#ffe36a', '#9cf07a', '#ff9a6a', '#fbf6e6', '#e08aff', '#ff6a5a'][i]); line(c, [-3, 7, 3, 7], '#fff', 1.4); line(c, [-2, -12.6, 2, -12.6], '#6b7280', 1.2); line(c, [-4.4, -9.4, 0, -9.4], '#fff', 1.2); c.restore(); },
        216: small(0, 15, 0.72, (c) => robot(c, 0.4, 1, false, false, false)), 217: small(-1, 11, 0.4, (c) => pad(c, false)), 218: (c) => { c.save(); c.rotate(0.5); c.translate(0, 14); c.scale(0.33, 0.33); rocketBody(c); c.restore(); },
        219: (c) => { c.save(); c.rotate(-0.4); c.scale(0.44, 0.52); satellite(c); c.restore(); }, 220: small(0, 11, 0.31, (c) => electric(c, '#3f9a9a', 'right', 0, 0.3, false, [])), 221: (c) => { c.save(); c.translate(-2, 2); c.scale(0.84, 0.84); heldTool('shockgun')(c); c.restore(); },
        222: small(0, 26, 0.86, (c) => { c.beginPath(); c.rect(-20, -44, 40, 23.9); c.clip(); microwave(c, 0, true); }),
        223: (c) => { poly(c, [-13, -9, 13, -9, 1, 14], '#f3c65a', INK, 1.6); smooth(c, [-15, -8, -12, -14, 0, -15.6, 12, -14, 15, -8, 0, -7], '#c98a4a', INK, 1.6); for (const [x, y] of [[-5, -3], [5, -3.4], [0, 4]]) { ell(c, x, y, 3, 2.7, '#c43c30', INK, 1); ell(c, x - 0.8, y - 0.8, 0.9, 0.7, '#ef8a72'); } for (const [x, y] of [[0, -4.4], [-2, 8.6], [4, 1.6]]) ell(c, x, y, 1.6, 0.9, '#5f9150', null, 0, 0.6); },
        224: (c) => { poly(c, [-10, -3, 10, -3, 7, 14, -7, 14], '#fbf6e6', INK, 1.6); for (const x of [-6.6, 0, 6.6]) poly(c, [x - 1.8, -3, x + 1.8, -3, x * 0.76 + 1.4, 14, x * 0.76 - 1.4, 14], '#c43c30'); for (const [x, y] of [[-8, -5], [-3, -7], [3, -6], [8, -5], [-5, -10], [1, -12], [6, -10]]) { ell(c, x, y, 3.6, 3.3, '#fff6d8', INK, 1.1); ell(c, x + 1, y + 0.8, 1.3, 1.1, '#f0c86a'); } },
        225: (c) => { c.save(); c.rotate(-0.6); box(c, -14, -6, 28, 12, 5.4, '#f0c8a0', INK, 1.7); box(c, -5.6, -5, 11.2, 10, 1, '#fbf6e6', INK, 1); box(c, -1.4, -3.4, 2.8, 6.8, 0.5, '#3f9f70'); box(c, -3.4, -1.4, 6.8, 2.8, 0.5, '#3f9f70'); for (const x of [-10.4, 10.4]) for (const y of [-2, 2]) ell(c, x, y, 0.8, 0.8, '#b98a62'); c.restore(); },
        910: small(0, 12, 0.079, (c) => villa(c, 11, 10, 0, 0, false)),
    });
    const NEW = { 135: 210, 136: 212, 137: 213, 138: 214, 139: 215, 140: 216, 141: 218, 142: 219, 143: 220, 144: 910, 145: 221, 146: 222, 147: 225 };
    Object.assign(Art.KNOW_ICON, NEW);
    for (const k of Object.keys(NEW)) ICONS[500 + Number(k)] = (c) => Art.book(c, '#3f7f80', NEW[k]);

    Object.assign(Art, { folkLook, solar, computer, computing, antenna, waves, microwave, spinning, robotBase, robot, launchPad: pad, venting, home, clanHome, inside, electric, countdown, liftoff, shock, zapped, bolt, cured, satellite });
})();
