// Drawings of the age of intelligence: androids, the hub, sentinels, the garden
// on shelves, the kitchen with arms, the passenger drone and the smart home.
// See art.js for the conventions.
(() => {
    'use strict';

    const { T, TAU, INK, hash, ell, box, poly, smooth, line, limb, vgrad, shade, shadow, heldTool, ICONS, WORN, snowOn } = Art.kit;
    const GLOW = '#7fe3e0', MINT = '#8ff0b8', WHITE = '#f6f5f0', PALE = '#dfe4ea', STEEL = '#aeb6c2', DARK = '#2f3444', GOLD = '#e8bd55';
    const ring = (c, x, y, rx, ry, color, w) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.strokeStyle = color; c.lineWidth = w; c.stroke(); };
    // shine draws a line of light.
    const shine = (c, p, color, w) => { c.save(); c.globalAlpha *= 0.35; line(c, p, color, w * 2.8); c.restore(); line(c, p, color, w); };
    // eyes of a machine, on a dark face. mood: 0 open, 1 closed, 2 angry.
    function eyes(c, xs, y, r, mood, color) {
        for (const x of xs) {
            if (mood === 1) { line(c, [x - r, y, x, y + r * 0.7, x + r, y], '#6f7a8a', 1.3); continue; }
            ell(c, x, y, r + 1.4, r * 1.2 + 1.4, 'rgba(127,227,224,0.25)'); ell(c, x, y, r, r * 1.2, color || GLOW); ell(c, x - r * 0.3, y - r * 0.4, r * 0.34, r * 0.34, '#ffffff');
            if (mood === 2) line(c, [x - r * 1.3, y - r * 1.5, x + r * 1.3, y - r * 1.5], DARK, 1.8);
        }
    }

    // =====================================================================
    // In hand, and what people wear
    // =====================================================================
    WORN.tools.smartrifle = (c) => {
        smooth(c, [-14, -1, -14, 5.4, -7, 5, -4, 1.6, -4, -2.4], DARK, INK, 1.3); box(c, -5, -4.4, 22, 7.6, 2.4, WHITE, INK, 1.4); shine(c, [-2, -0.6, 13, -0.6], GLOW, 1.5);
        line(c, [17, -1.2, 32, -1.2], INK, 4); line(c, [17, -1.2, 32, -1.2], STEEL, 1.8); box(c, 27, -3.2, 5, 4, 1, DARK, INK, 1);
        box(c, 0, -10, 11, 4.4, 2, DARK, INK, 1.2); ell(c, 11, -7.8, 1.7, 2, '#ff6a5a', INK, 0.8); line(c, [5, -5.6, 5, -4], INK, 2); line(c, [2, 3, 1, 8.4], INK, 3.4);
    };
    Object.assign(WORN.hats, {
        // The head of an android.
        android(c, look, side, back) {
            line(c, [side ? -2 : 0, -10, side ? -2 : 0, -15.6], INK, 3); ell(c, side ? -2 : 0, -16.6, 2.1, 2.1, look.accent, INK, 0.9);
            smooth(c, [-11.6, 0, -11, -8.4, -5, -12, 5, -12, 11, -8.4, 11.6, 0, 9.4, 7.8, 4, 10.6, -4, 10.6, -9.4, 7.8], vgrad(c, -12, 11, '#ffffff', '#c9d0da'), INK, 1.5);
            if (back) { line(c, [-7, -4, 0, -2.6, 7, -4], '#a9b2c0', 1.2); box(c, -3, 1.6, 6, 3, 1.2, look.accent, INK, 0.9); return; }
            if (side) { smooth(c, [1, -6.6, 9.6, -6, 11, 0, 9, 5.6, 1, 5.8, -1.6, 0], DARK, INK, 1.2); eyes(c, [6], -0.4, 1.9, look.mood); ell(c, -5.6, 0.4, 2.8, 3.2, look.accent, INK, 1); return; }
            box(c, -9, -6.8, 18, 12.8, 6, DARK, INK, 1.2); eyes(c, [-4, 4], -0.8, 2, look.mood); if (!look.mood) line(c, [-1.6, 3.2, 0, 4, 1.6, 3.2], GLOW, 1.1);
            for (const x of [-11.4, 11.4]) ell(c, x, 0.4, 2, 3.2, look.accent, INK, 1);
        },
        // A thin band of light around the head, and one with a lens over the eyes.
        band(c, look, side) { line(c, [-10.6, -5.6, 0, -3.6, 10.6, -5.6], INK, 4.2); line(c, [-10.6, -5.6, 0, -3.6, 10.6, -5.6], look.accent, 2.4); ell(c, side ? 4 : 7, -4.8, 1.7, 1.5, '#ffffff', INK, 0.6); },
        lens(c, look, side, back) { line(c, [-10.4, -1.6, -8, -3], INK, 3); if (back) { line(c, [-10.4, -1, 0, 0.6, 10.4, -1], INK, 3.6); line(c, [-10.4, -1, 0, 0.6, 10.4, -1], PALE, 1.8); return; } c.globalAlpha = 0.68; box(c, side ? 1 : -9.4, -2.4, side ? 9.6 : 18.8, 6.4, 3, look.accent); c.globalAlpha = 1; box(c, side ? 1 : -9.4, -2.4, side ? 9.6 : 18.8, 6.4, 3, null, INK, 1.2); line(c, side ? [3.4, -0.4, 6, -0.4] : [-6.4, -0.4, -1.6, -0.4], 'rgba(255,255,255,0.85)', 1.5); ell(c, side ? -1 : -10, 0.6, 1.8, 2.6, WHITE, INK, 0.9); },
        // A wide soft hat for the fields.
        sunhat(c, look, side) { smooth(c, [-9, -8, -8.6, -16.4, 0, -18.4, 8.6, -16.4, 9, -8], look.accent, INK, 1.4); ell(c, side ? 1 : 0, -6.4, 17, 4.4, look.accent, INK, 1.4); line(c, [-9, -9.4, 0, -7.6, 9, -9.4], WHITE, 2.2); },
    });
    const wear = (outfit, shirt, hat, accent, pants, more) => ({ outfit, western: outfit === 'shirt', modern: true, shirt, hat, accent, pants, armor: undefined, cape: undefined, apron: undefined, felt: undefined, glasses: false, ...more });
    const metal = (shirt, accent, pants, girl) => wear('shirt', shirt, 'android', accent, pants, { skin: '#d3dae3', hair: '#d3dae3', style: 'buzz', beard: undefined, girl, noface: true, boots: '#5b6476' });
    const LOOKS = [{
        0: wear('shirt', '#8fa8b8', 'band', '#e8bd55', '#4c5568', { glasses: true }), 1: wear('shirt', '#6f9a6a', 'lens', '#8ff0b8', '#4f5a50'), 2: wear('dress', '#5fb0a0', 'band', '#ffd98a'), 3: wear('overalls', '#f0e9d8', 'sunhat', '#dcc58a', '#5a86a8'), 4: wear('shirt', '#e89a5a', 'none', '#fbf6e6', '#46506a'),
        5: wear('overalls', '#dfe5ea', 'lens', '#ffb45a', '#46506a'), 6: wear('dress', '#9a78b8', 'band', '#7fe3e0', undefined, { glasses: true }), 7: wear('shirt', '#3f5f8a', 'lens', '#ff8a7a', '#2f3a52'), 8: wear('shirt', '#fbf8f0', 'chef', '#e0574c', '#4a5060', { apron: '#5fb0a0' }), 9: wear('shirt', '#3d4660', 'lens', '#7fe3e0', '#2b3145'),
        14: wear('shirt', '#a07a56', 'band', '#e8bd55', '#4c4a56'), 15: wear('shirt', '#f8faf8', 'band', '#5fc0a0', '#6aa8b0', { glasses: true }), 16: wear('overalls', '#e8dcb8', 'ballcap', '#f0b84a', '#56607a'), 17: wear('overalls', '#d8dde4', 'lens', '#ff9a5a', '#3f6090'), 18: wear('overalls', '#c8d2da', 'headset', '#f0b84a', '#465878'), 19: wear('shirt', '#5a7898', 'aviator', '#e8bd55', '#46506a'),
        20: wear('shirt', '#6fc0a8', 'headset', '#ff8a5a', '#46506a', { girl: true, hair: '#d9843c', glasses: true }), 21: wear('shirt', '#46588a', 'lens', '#ffd98a', '#4c4a56', { girl: false, hair: '#e6cf9a' }), 22: wear('overalls', '#fbf8f0', 'goggles', '#7fe3e0', '#c9705a', { girl: true, hair: '#8a4a34', style: 'bun', beard: undefined }), 23: metal('#5fb0a0', '#ffd98a', '#e8ecf0', true),
    }, {
        0: wear('shirt', '#94a894', 'band', '#c9a24a', '#4c4a46', { glasses: true }), 1: wear('shirt', '#a08e64', 'lens', '#8ff0b8', '#5a544c'), 2: wear('dress', '#f0a0b0', 'band', '#fbf6e6'), 3: wear('overalls', '#f6eedc', 'sunhat', '#d8c294', '#5a8494'), 4: wear('shirt', '#5a6ca8', 'none', '#ffd98a', '#3a3f56'),
        5: wear('overalls', '#e4dfd2', 'lens', '#ff7a6a', '#50525e'), 6: wear('dress', '#6fa8b0', 'band', '#fbf6e6', undefined, { glasses: true }), 7: wear('shirt', '#46507a', 'lens', '#ff7a6a', '#30344a'), 8: wear('shirt', '#fbf8f0', 'chef', '#46588a', '#4a5060', { apron: '#b0483e' }), 9: wear('shirt', '#383c56', 'lens', '#ff7a6a', '#2a2d3e'),
        14: wear('shirt', '#837c68', 'band', '#5fb08a', '#4c4a56'), 15: wear('shirt', '#f8faf8', 'band', '#8aa8e0', '#8aa8c0', { glasses: true }), 16: wear('overalls', '#e6dcbc', 'ballcap', '#e0574c', '#5a6270'), 17: wear('overalls', '#e2e2da', 'lens', '#5fb0a8', '#5a6678'), 18: wear('overalls', '#dcd6c8', 'headset', '#e0574c', '#4c7a6a'), 19: wear('shirt', '#96605c', 'aviator', '#e8bd55', '#4a5650'),
        20: wear('shirt', '#a084d8', 'headset', '#7fe3e0', '#3a3f56', { girl: true, beard: undefined, hair: '#2f2a36' }), 21: wear('shirt', '#3f5488', 'lens', '#fbf6e6', '#4c4a56', { girl: false, hair: '#3a3644' }), 22: wear('overalls', '#fbf8f0', 'goggles', '#ff9a5a', '#46588a', { girl: false, hair: '#2f2a36', style: 'short', beard: undefined }), 23: metal('#f0b0bc', '#e0574c', '#f2eee4', true),
    }];
    const olderLook = Art.folkLook, seen = new Map();
    function folkLook(sd, role, era) {
        if (role < 22 && (era < 9 || role > 9 && role < 14)) return olderLook(sd, role, era);
        const key = sd * 100 + role;
        if (!seen.has(key)) seen.set(key, { ...olderLook(sd, role < 22 ? role : 17, 8), ...LOOKS[sd][role] });
        return seen.get(key);
    }

    // =====================================================================
    // Androids
    // =====================================================================
    const COATS = ['#5f8fc0', '#d98a4a', '#6fa86a', '#a878c0', '#c9604f', '#4fa39a']; // by android
    const SUITS = COATS.map((color) => [0, 1, 2].map((mood) => ({ ...metal(WHITE, color, color), mood })));
    // android hovers a little, on its own feet's jets. how: { seed, dir, busy, off,
    // moving, fights }.
    function android(c, t, how) {
        const up = how.off ? 0 : how.moving ? 13 : 7 + Math.sin(t * 2.4) * 1.4, i = how.seed % COATS.length;
        ell(c, 0, 0, 11 - up * 0.15, 4 - up * 0.06, 'rgba(24,22,36,0.28)');
        c.save(); c.translate(0, -up);
        if (up) for (const x of [-3.6, 3.6]) { const l = 6 + Math.sin(t * 34 + x) * 1.6 + (how.moving ? 3 : 0); smooth(c, [x - 2.4, 0, x + 2.4, 0, x + 1, l * 0.6, x, l, x - 1, l * 0.6], 'rgba(127,227,224,0.75)'); smooth(c, [x - 1.1, 0, x + 1.1, 0, x, l * 0.6], '#ffffff'); }
        if (how.moving) c.rotate(/left$/.test(how.dir) ? -0.12 : /right$/.test(how.dir) ? 0.12 : 0);
        const pose = { dir: how.dir || 'down', asleep: true, idle: t };
        if (how.busy || how.fights) Object.assign(pose, { swing: how.fights ? 0.35 : (t * 2.2) % 1, tool: how.fights ? 'shockgun' : 'hand', tier: 'steel' });
        Art.human(c, SUITS[i][how.off ? 1 : how.fights ? 2 : 0], pose);
        c.restore();
    }
    function androidBase(c) {
        shadow(c, 21, 6, 1, -1);
        // The post it leans on, with the cable.
        box(c, -9, -50, 18, 46, 6, vgrad(c, -50, -4, '#eef1f4', '#b9c1cc'), INK, 1.7); box(c, -5.4, -46, 10.8, 32, 4, DARK, INK, 1.2); for (let i = 0; i < 4; i++) shine(c, [-2.6, -40 + i * 7, 2.6, -40 + i * 7], i ? GLOW : MINT, 1.6);
        smooth(c, [-20, -3, -15, -11, 15, -11, 20, -3, 14, 4, -14, 4], '#8d96a6', INK, 1.7); ell(c, 0, -4.6, 13, 5, DARK, INK, 1.3); ring(c, 0, -4.6, 9.4, 3.3, MINT, 1.5);
        line(c, [9, -34, 16, -30, 17, -16, 14, -9], INK, 3.6); line(c, [9, -34, 16, -30, 17, -16, 14, -9], '#f0a83c', 1.8);
    }

    // =====================================================================
    // Things that stand on a tile
    // =====================================================================
    function hub(c, sd, on) {
        shadow(c, 20, 6, 1, -1); const trim = sd ? '#c9604f' : '#3f7f9a';
        smooth(c, [-19, -4, -15, -12, 15, -12, 19, -4, 14, 3, -14, 3], '#8d96a6', INK, 1.7);
        smooth(c, [-13, -7, -15, -30, -9, -44, 9, -44, 15, -30, 13, -7, 0, -4], vgrad(c, -44, -6, '#ffffff', '#c3cad4'), INK, 1.8);
        smooth(c, [-9.4, -14, -10.4, -30, -6, -38, 6, -38, 10.4, -30, 9.4, -14, 0, -12], on ? vgrad(c, -38, -12, '#2f6f86', '#1f3f5c') : '#39404e', INK, 1.3);
        for (const d of [-1, 1]) { line(c, [d * 14, -26, d * 21, -30, d * 21, -39], INK, 3.6); line(c, [d * 14, -26, d * 21, -30, d * 21, -39], STEEL, 1.6); ell(c, d * 21, -41, 3, 3, trim, INK, 1.1); }
        box(c, -11, -9.4, 22, 3.4, 1.6, trim, INK, 1);
        if (!on) { ring(c, 0, -25, 4.6, 4.6, '#6f7a8a', 1.6); line(c, [0, -31, 0, -25], '#6f7a8a', 1.6); }
    }
    // A small world of dots that turns, and what it thinks of.
    function thinking(c, t) {
        const p = []; for (let i = 0; i < 9; i++) { const a = i * 2.4 + t * 0.8, y = (i / 8 - 0.5) * 15, r = Math.sqrt(Math.max(0, 64 - y * y)) * 0.92; p.push([Math.cos(a) * r, -25 + y, Math.sin(a)]); }
        for (let i = 0; i < 9; i++) { const q = p[(i + 3) % 9]; line(c, [p[i][0], p[i][1], q[0], q[1]], 'rgba(127,227,224,0.45)', 0.8); }
        for (const [x, y, z] of p) ell(c, x, y, 1.3 + z * 0.5, 1.3 + z * 0.5, z > 0 ? '#ffffff' : GLOW);
        for (const d of [-1, 1]) if (Math.sin(t * 3 + d) > 0) ell(c, d * 21, -41, 5, 5, 'rgba(255,214,130,0.5)');
        const k = (t * 0.4) % 1; c.globalAlpha = 1 - k; ring(c, 0, -46, 5 + k * 15, 2 + k * 5, GLOW, 1.6); c.globalAlpha = 1;
    }
    function sentinel(c, sd, on) {
        shadow(c, 18, 6, 1, -1); const trim = sd ? '#c9604f' : '#e0843c';
        for (const d of [-1, 1]) { limb(c, d * 5, -26, d * 14, -2, 4.4, STEEL); ell(c, d * 14.6, -1, 4, 2.4, DARK, INK, 1.1); } limb(c, 0, -26, 0, 1, 4.4, STEEL); ell(c, 0, 2, 4, 2.4, DARK, INK, 1.1);
        box(c, -5, -40, 10, 18, 2.4, DARK, INK, 1.5); line(c, [-4, -30, 4, -30], trim, 2.2);
        // The head: one eye, and the two prongs that throw the lightning.
        for (const d of [-1, 1]) { line(c, [d * 11, -56, d * 15, -66, d * 9, -73], INK, 4.2); line(c, [d * 11, -56, d * 15, -66, d * 9, -73], GOLD, 2); }
        smooth(c, [-15, -48, -13, -58, 0, -62, 13, -58, 15, -48, 10, -40, -10, -40], vgrad(c, -62, -40, '#ffffff', '#c3cad4'), INK, 1.8); box(c, -10.4, -55, 20.8, 10, 5, DARK, INK, 1.3); if (!on) line(c, [-5, -50, 5, -50], '#6f7a8a', 1.6);
        poly(c, [-12, -41, 12, -41, 9, -37.6, -9, -37.6], trim, INK, 1);
    }
    function watching(c, t) { const x = Math.sin(t * 0.9) * 5; ell(c, x, -50, 4.6, 4.6, 'rgba(255,120,90,0.35)'); ell(c, x, -50, 2.8, 2.8, '#ff7a5a'); ell(c, x - 0.8, -51, 0.9, 0.9, '#fff'); if (Math.sin(t * 7) > 0.6) shine(c, [-9, -73, -3, -75.6, 2, -71.6, 9, -73], GLOW, 1.1); }
    const LEAVES = ['#6fa05a', '#8cbf5a', '#5f9a6a'];
    function grower(c, sd, on) {
        shadow(c, 21, 6, 1, -1); const wood = sd ? '#7a5440' : '#b98a5a';
        box(c, -19, -68, 38, 68, 3, on ? vgrad(c, -68, 0, '#f3e6ff', '#d8c8f0') : '#aab0bb', INK, 1.8);
        for (let j = 0; j < 3; j++) {
            const y = -47 + j * 20; box(c, -16.6, y - 17, 33.2, 17, 1, on ? 'rgba(226,150,240,0.4)' : '#59606e', INK, 1); if (on) shine(c, [-14, y - 15.4, 14, y - 15.4], '#ffd6ff', 1.7);
            for (let i = 0; i < 4; i++) { const x = -12 + i * 8, h = 6 + hash(i, j, 81) * 4; line(c, [x, y - 1, x, y - h], '#4f7a44', 1.4); for (const d of [-1, 1]) ell(c, x + d * 2.4, y - h + 0.6, 2.9, 1.8, LEAVES[(i + j) % 3], INK, 0.7, d * 0.5); if ((i + j) % 2) ell(c, x + 1.4, y - h + 3.4, 1.7, 1.7, ['#e0574c', '#f0b84a', '#e0574c'][j], INK, 0.6); }
            box(c, -17.4, y - 2.4, 34.8, 4.4, 1, wood, INK, 1.1);
        }
        box(c, -20, -72, 40, 6, 2.4, sd ? '#c9604f' : '#3f7f6a', INK, 1.5); for (const x of [-17, 14]) box(c, x, -2, 4, 4, 1, DARK, INK, 1); ell(c, 14, -69, 1.4, 1.4, on ? '#9cf07a' : '#7a6a64');
    }
    function misting(c, t) { for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const k = (t * 0.8 + hash(i, j, 82)) % 1; c.globalAlpha = 1 - k; ell(c, -11 + i * 11 + Math.sin(t + i) * 2, -61 + j * 20 + k * 10, 1, 1.6, '#ffffff'); } c.globalAlpha = 1; }
    function kitchen(c, sd, on) {
        shadow(c, 21, 6, 1, -1); const front = sd ? '#a85a48' : '#4f8f94', top = sd ? '#e6dccb' : WHITE;
        box(c, -20, -20, 40, 20, 2, front, INK, 1.7); box(c, -17, -16, 15, 13, 1.4, on ? '#ffcf7a' : '#4a4f5c', INK, 1.2); line(c, [-15, -13.4, -4, -13.4], PALE, 1.6); for (const y of [-16, -9]) { box(c, 1, y, 16, 6, 1, shade(front, 1.2), INK, 1); line(c, [6, y + 3, 12, y + 3], PALE, 1.5); }
        box(c, -22, -25, 44, 6, 2, top, INK, 1.6); ell(c, -10, -23.4, 7, 2, DARK, INK, 1); if (on) ring(c, -10, -23.4, 4.6, 1.2, '#ff8a4a', 1.2);
        // The back wall, with a hood and the rail that holds the arms.
        box(c, -20, -60, 40, 36, 2, shade(top, 0.94), INK, 1.6); box(c, -20, -64, 40, 8, 2.4, DARK, INK, 1.5); if (on) shine(c, [-16, -57.6, 16, -57.6], '#fff0c0', 1.4); for (const [x, col] of [[8, '#e0574c'], [13, '#f0b84a']]) box(c, x - 2, -34, 4, 8, 1.2, col, INK, 0.9);
        smooth(c, [-16, -25, -17, -33, -3, -33, -4, -25], STEEL, INK, 1.4); if (!on) for (const d of [-1, 1]) { line(c, [d * 6, -57, d * 9, -48, d * 5, -42], INK, 4.4); line(c, [d * 6, -57, d * 9, -48, d * 5, -42], PALE, 2.2); }
    }
    function cooking(c, t) {
        const arm = (x, a, b, tool) => { line(c, [x, -57, a[0], a[1], b[0], b[1]], INK, 4.6); line(c, [x, -57, a[0], a[1], b[0], b[1]], WHITE, 2.4); ell(c, a[0], a[1], 1.9, 1.9, '#f0a83c', INK, 0.9); tool(b[0], b[1]); };
        const s = Math.sin(t * 4), u = Math.abs(Math.sin(t * 3));
        arm(-7, [-14, -48], [-9 + s * 3, -39], (x, y) => line(c, [x, y, x - s * 1.4, y + 7], '#b98a5a', 2.2)); arm(7, [15, -48], [9, -36 - u * 5], (x, y) => { poly(c, [x - 4, y, x + 4, y, x + 3, y + 4, x - 3, y + 4], '#e0843c', INK, 0.9); });
        for (let i = 0; i < 2; i++) { const k = (t * 0.6 + i / 2) % 1; c.globalAlpha = (1 - k) * 0.7; ell(c, -10 + Math.sin(k * 5 + i) * 3, -34 - k * 16, 2 + k * 3, 2 + k * 2.4, '#ffffff'); } c.globalAlpha = 1;
    }

    // =====================================================================
    // The passenger drone. people draw themselves sitting, facing right.
    // =====================================================================
    const FLIGHT = 62; // how high it is drawn over its place on the map
    function drone(c, t, moving, people) {
        ell(c, 0, 0, 34, 10, 'rgba(24,22,36,0.24)');
        c.save(); c.translate(0, -FLIGHT + Math.sin(t * 2.1) * 2); c.rotate(moving ? 0.07 : 0);
        const rotor = (x, y, k) => { line(c, [x, y + 7, x, y - 2], INK, 5); line(c, [x, y + 7, x, y - 2], STEEL, 2.6); ell(c, x, y - 3, 25 * k, 4.4 * k, 'rgba(236,242,248,0.5)', 'rgba(255,255,255,0.7)', 1); const a = Math.cos(t * 44 + x) * 23 * k; line(c, [x - a, y - 3, x + a, y - 3], 'rgba(43,39,48,0.55)', 2); ell(c, x, y - 4, 2.6, 2, '#f0a83c', INK, 1); };
        for (const x of [-30, 34]) { line(c, [0, -22, x, -40], INK, 6.4); line(c, [0, -22, x, -40], '#c3cad4', 3.4); rotor(x, -46, 0.8); } // the far ones
        for (const x of [-14, 14]) { line(c, [x, 4, x * 1.3, 13], INK, 4); } line(c, [-25, 13.6, 27, 13.6], INK, 5); line(c, [-25, 13.6, 27, 13.6], STEEL, 2.4);
        smooth(c, [-28, -12, -22, -37, 0, -45, 22, -38, 33, -12], '#33506a');
        people.slice(0, 3).forEach((_, i, all) => { const k = all.length - 1 - i; c.save(); c.beginPath(); c.rect(-32, -46, 68, 40); c.clip(); c.translate([9, -8, -20][k], [-3, -4, -5][k]); c.scale(0.68, 0.68); all[k](c); c.restore(); });
        smooth(c, [-28, -12, -22, -37, 0, -45, 22, -38, 33, -12], 'rgba(190,230,240,0.36)', INK, 1.8); line(c, [-16, -33, 0, -40, 9, -38], 'rgba(255,255,255,0.85)', 2.4);
        smooth(c, [-36, -8, -31, -15, 32, -15, 39, -7, 30, 4, 0, 8, -28, 4], vgrad(c, -15, 8, '#ffffff', '#bfc7d2'), INK, 1.9); smooth(c, [-34, -3, 0, 1, 36, -3, 29, 4.4, 0, 8, -28, 4.4], '#e0843c', INK, 1.2); shine(c, [-27, -10, 30, -10], GLOW, 1.8); ell(c, 36, -7, 2.4, 2.2, '#fff6cc', INK, 0.9); ell(c, -33.6, -8, 1.8, 1.8, '#ff5a4a', INK, 0.8);
        for (const x of [-46, 50]) { line(c, [x < 0 ? -26 : 28, -8, x, -20], INK, 7.4); line(c, [x < 0 ? -26 : 28, -8, x, -20], '#eef1f4', 4.2); rotor(x, -28, 1.05); }
        c.restore();
    }
    Art.RIDES[18] = drone;

    // =====================================================================
    // Homes
    // =====================================================================
    const ground = (c, X) => { c.fillStyle = 'rgba(24,22,36,0.22)'; c.fillRect(-X + 4, -4, X * 2, 10); };
    const green = () => ['#7fb068', '#6fa35a', '#c08f4e', '#b9ccd0'][Art.season];
    const tuft = (c, x, y, k) => { for (const [a, b, r] of [[-6, 0, 6], [5, 1, 6.6], [0, -5, 6.4]]) ell(c, x + a * k, y + b * k, r * k, r * 0.86 * k, green(), INK, 1); if (Art.season < 2) ell(c, x + 3 * k, y - 4 * k, 1.7, 1.7, '#ffe08a'); };
    // pill is a floor with round ends; glassIn the long window in it.
    const pill = (c, x0, x1, y0, y1, color) => box(c, x0, y0, x1 - x0, y1 - y0, (y1 - y0) / 2.2, vgrad(c, y0, y1, color, shade(color, 0.86)), INK, 1.9);
    const glassIn = (c, x0, x1, y0, y1, lit, n) => {
        box(c, x0, y0, x1 - x0, y1 - y0, (y1 - y0) / 2.4, lit ? vgrad(c, y0, y1, '#fff0c0', '#ffd587') : vgrad(c, y0, y1, '#bfe6ea', '#7fb0c4'), INK, 1.5);
        for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n; line(c, [x, y0 + 1, x, y1 - 1], 'rgba(60,72,90,0.6)', 1.6); poly(c, [x + 4, y1 - 3, x + 13, y0 + 3, x + 18, y0 + 3, x + 9, y1 - 3], 'rgba(255,255,255,0.35)'); }
    };
    const lawn = (c, x0, x1, y) => { smooth(c, [x0, y, x0 + 6, y - 7, (x0 + x1) / 2, y - 10, x1 - 6, y - 7, x1, y], green(), INK, 1.5); for (let x = x0 + 12; x < x1 - 8; x += 13) tuft(c, x, y - 8 - Math.sin((x - x0) / (x1 - x0) * Math.PI) * 2, 0.55 + hash(x, 3, 71) * 0.35); };
    // blossom: solar cells that open like a flower.
    const blossom = (c, x, y, k) => { limb(c, x, y, x, y - 20 * k, 3 * k, STEEL); for (const a of [-1.2, -0.6, 0, 0.6, 1.2]) { c.save(); c.translate(x, y - 20 * k); c.rotate(a); smooth(c, [0, 0, -6 * k, -13 * k, 0, -25 * k, 6 * k, -13 * k], '#4f76b8', INK, 1.3); line(c, [0, -3 * k, 0, -21 * k], 'rgba(214,230,250,0.7)', 1); c.restore(); } ell(c, x, y - 20 * k, 3.6 * k, 3.6 * k, GOLD, INK, 1); };
    const doorway = (c, x, w, h, lit, trim) => { box(c, x - w / 2 - 4, -h - 5, w + 8, h + 5, 8, trim, INK, 1.8); box(c, x - w / 2, -h, w, h, 5, lit ? '#ffe3a0' : '#a9d6de', INK, 1.4); line(c, [x, -h + 2, x, -2], trim, 2.2); shine(c, [x - w / 2 + 2, -h - 2, x + w / 2 - 2, -h - 2], GLOW, 2); };

    function pod(c, v, lit) { // the West: round, white and green
        const X = 72, wall = [WHITE, '#f0e8d8', '#e4eeea', '#f4e2d6'][v % 4], trim = ['#4a5668', '#5a7a6a', '#7a5a48', '#4a6a86'][v % 4]; ground(c, X);
        pill(c, -46, 58, -116, -64, wall); glassIn(c, -34, 30, -104, -76, lit, 4); lawn(c, -36, 50, -114); snowOn(c, -34, 48, -118, 6); blossom(c, 34, -118, 0.72);
        pill(c, -X, X, -66, 0, wall); lawn(c, -X + 6, -40, -62); line(c, [-X + 14, -57, X - 14, -57], shade(wall, 0.7), 1.4); if (lit) shine(c, [-X + 16, -57, X - 16, -57], '#fff3c4', 1.8);
        glassIn(c, -60, -2, -47, -12, lit, 3); doorway(c, 24, 24, 42, lit, trim); tuft(c, 58, -6, 1); tuft(c, -64, -4, 0.8); ell(c, 50, -36, 4, 4, DARK, INK, 1.1); ell(c, 50, -36, 1.8, 1.8, GLOW);
    }
    function lantern(c, v, lit) { // the East: wood in curves, and paper that glows
        const X = 72, wood = ['#a8704a', '#8a5a40', '#c08a5a'][v % 3], cloth = ['#46588a', '#b0483e', '#4c7a6a', '#7a5a96'][v % 4], paper = lit ? '#ffedb4' : '#f2ebdc'; ground(c, X);
        const eave = (x0, x1, y, h) => { smooth(c, [x0 - 8, y - 3, x0 + 6, y - h * 0.45, (x0 + x1) / 2, y - h, x1 - 6, y - h * 0.45, x1 + 8, y - 3, x1 - 4, y + 3, (x0 + x1) / 2, y - 2, x0 + 4, y + 3], '#4f5a72', INK, 1.8); for (let i = 1; i < 9; i++) { const x = x0 + (x1 - x0) * i / 9; line(c, [x, y - 3, (x0 + x1) / 2 + (x - (x0 + x1) / 2) * 0.55, y - h * 0.8], 'rgba(160,190,230,0.55)', 1.2); } snowOn(c, x0 + 14, x1 - 14, y - h * 0.8, 7); };
        const screens = (x0, x1, y0, y1, n) => { box(c, x0, y0, x1 - x0, y1 - y0, 4, vgrad(c, y0, y1, paper, shade(paper, 0.92)), INK, 1.5); for (let i = 1; i < n; i++) line(c, [x0 + (x1 - x0) * i / n, y0 + 1, x0 + (x1 - x0) * i / n, y1 - 1], wood, 1.8); line(c, [x0 + 1, (y0 + y1) / 2, x1 - 1, (y0 + y1) / 2], wood, 1.4); };
        box(c, -44, -108, 88, 48, 8, wood, INK, 1.8); screens(-36, 36, -100, -70, 7); eave(-54, 54, -106, 34); ell(c, 0, -141, 4, 4, GOLD, INK, 1.2);
        box(c, -X, -58, X * 2, 58, 8, shade(wood, 0.92), INK, 1.8); eave(-X, X, -56, 20); screens(-62, -4, -45, -9, 5); doorway(c, 24, 24, 40, lit, '#3f3a3c'); for (let i = 0; i < 3; i++) poly(c, [12 + i * 8, -40, 20 + i * 8, -40, 20 + i * 8, -30, 12 + i * 8, -30], cloth, INK, 1);
        ell(c, 55, -33, 8, 10, paper, INK, 1.5); line(c, [48, -36, 62, -36], cloth, 1.4); line(c, [48, -30, 62, -30], cloth, 1.4); if (lit) ell(c, 55, -33, 15, 17, 'rgba(255,232,170,0.35)'); tuft(c, 60, -4, 0.8); tuft(c, -66, -4, 0.8);
    }

    // smart: round floors, a garden on every roof, and a house that looks back.
    function smart(c, w, h, v, sd, lit) {
        const X = w * 16 - 4, wall = sd ? '#efe6d6' : [WHITE, '#f3ece0', '#eaf0ee'][v % 3], wood = sd ? '#8a5a40' : '#c0905c', trim = '#46526a'; ground(c, X);
        const slats = (x0, x1, y0, y1) => { box(c, x0, y0, x1 - x0, y1 - y0, 6, wood, INK, 1.6); for (let x = x0 + 7; x < x1 - 2; x += 7) line(c, [x, y0 + 3, x, y1 - 3], shade(wood, 0.72), 1.5); if (lit && sd) for (let x = x0 + 10; x < x1 - 4; x += 14) line(c, [x, y0 + 5, x, y1 - 5], 'rgba(255,224,150,0.85)', 1.8); };
        // The top: a dome where the house thinks, and the flowers that feed it.
        blossom(c, -66, -274, 1.5); blossom(c, 96, -258, 1.15);
        c.beginPath(); c.arc(16, -274, 46, Math.PI, 0); c.closePath(); c.fillStyle = lit ? vgrad(c, -320, -274, '#bff6f0', '#5fb8c4') : vgrad(c, -320, -274, '#e2f6f8', '#8cc4d4'); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
        for (const a of [0.8, 1.57, 2.34]) line(c, [16, -319, 16 - Math.cos(a) * 34, -296, 16 - Math.cos(a) * 45, -275], 'rgba(70,82,106,0.5)', 1.5); ell(c, 16, -294, 11, 11, lit ? '#ffffff' : '#f4fbfb', trim, 1.4); ell(c, 16, -294, 5.4, 5.4, GLOW, INK, 1); ell(c, 14.2, -296, 1.8, 1.8, '#fff'); line(c, [-10, -306, 0, -314], 'rgba(255,255,255,0.9)', 3);
        pill(c, -92, 118, -276, -204, wall); lawn(c, -86, -34, -270); lawn(c, 66, 112, -270); glassIn(c, -76, 60, -260, -218, lit, 6); slats(68, 102, -262, -216); shine(c, [-70, -208.6, 96, -208.6], lit ? '#fff3c4' : GLOW, 2);
        // The middle floor, with the drone's own balcony.
        pill(c, -150, 134, -206, -116, wall); lawn(c, -144, -96, -199); glassIn(c, -132, 6, -188, -134, lit, 5); slats(16, 56, -190, -132); glassIn(c, 66, 120, -188, -134, lit, 2); shine(c, [-128, -121.6, 112, -121.6], lit ? '#fff3c4' : GLOW, 2);
        box(c, 118, -126, 56, 8, 3, '#cfd4da', INK, 1.7); ring(c, 148, -128, 18, 3, '#f0a83c', 2); limb(c, 134, -118, 150, -100, 4, STEEL);
        // Below: living room, door, and the garden that waters itself.
        pill(c, -X, X, -118, 0, wall); lawn(c, -X + 14, -118, -110); lawn(c, 128, X - 12, -110); glassIn(c, -X + 22, -46, -92, -20, lit, 5); glassIn(c, 50, X - 22, -92, -34, lit, 4); shine(c, [-X + 34, -103, X - 34, -103], lit ? '#fff3c4' : GLOW, 2.4);
        slats(-40, 40, -96, 0); doorway(c, 0, 40, 66, lit, trim); ell(c, 0, -82, 8, 8, DARK, INK, 1.5); ell(c, 0, -82, 4.4, 4.4, GLOW); ell(c, -1.6, -83.6, 1.5, 1.5, '#fff');
        for (let i = 0; i < 2; i++) box(c, -28 - i * 6, -4 + i * 3.6, 56 + i * 12, 4.8, 2, '#dcdad4', INK, 1.1);
        box(c, 54, -28, X - 84, 20, 5, wood, INK, 1.5); for (let i = 0; i < 6; i++) { tuft(c, 66 + i * 16, -30, 0.62); if (i % 2) ell(c, 66 + i * 16, -34, 2.6, 2.6, ['#e0574c', '#f0b84a', '#c878c0'][i >> 1], INK, 0.8); }
        for (const x of [-X + 4, X - 6]) tuft(c, x, -5, 1.1); for (const x of [-56, 47]) { line(c, [x, 0, x, -16], INK, 3); ell(c, x, -18, 3.6, 3.6, lit ? '#fff3c4' : PALE, INK, 1.1); if (lit) ell(c, x, -18, 11, 11, 'rgba(255,240,190,0.3)'); }
        if (sd) { smooth(c, [-60, -98, -46, -112, 0, -122, 46, -112, 60, -98, 0, -106], '#4f5a72', INK, 1.8); box(c, -30, -64, 60, 12, 2, '#b0483e', INK, 1.3); for (let i = 1; i < 5; i++) line(c, [-30 + i * 12, -63, -30 + i * 12, -53], '#fbf6e6', 1.3); }
    }
    const olderHome = Art.home, olderClan = Art.clanHome, olderInside = Art.inside;
    const home = (c, level, w, h, v, sd, lit) => (level > 10 ? smart(c, w, h, v, sd, lit) : olderHome(c, level, w, h, v, sd, lit));
    const clanHome = (c, era, v, sd, lit) => (era < 9 ? olderClan(c, era, v, sd, lit) : sd ? lantern(c, v, lit) : pod(c, v, lit));
    function inside(c, level, w, h, v, sd, front) {
        olderInside(c, Math.min(level, 10), w, h, v, sd, front);
        if (level < 11) return;
        const X = w * 16, H = h * T;
        if (front) { for (const d of [-1, 1]) shine(c, [d * 22, -27, d * (X - 6), -27], GLOW, 2); return; }
        // Light in the floor, plants on the wall, and the voice of the house.
        for (const d of [-1, 1]) shine(c, [d * (X - 12), -H + 40, d * (X - 12), -38, d * (X - 24), -28], GLOW, 1.8);
        for (const d of [-1, 1]) { box(c, d * (X - 28) - 11, -H - 20, 22, 42, 4, '#5a4636', INK, 1.4); for (let i = 0; i < 6; i++) tuft(c, d * (X - 28) - 5 + (i % 2) * 10, -H - 12 + (i >> 1) * 13, 0.5); }
        ring(c, 0, -H + T * 4.5, 30, 20, 'rgba(255,255,255,0.75)', 1.6); ell(c, 0, -H - 28, 9, 9, WHITE, INK, 1.6); ell(c, 0, -H - 28, 4.8, 4.8, GLOW, INK, 1); ell(c, -1.8, -H - 29.8, 1.6, 1.6, '#fff');
    }

    // =====================================================================
    // Effects. k goes from 0 to 1.
    // =====================================================================
    // jag is lightning between two points.
    function jag(c, x0, y0, x1, y1, seed, w) {
        const n = Math.max(3, Math.hypot(x1 - x0, y1 - y0) / 18 | 0), dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, p = [x0, y0];
        for (let i = 1; i < n; i++) { const o = (hash(i, seed, 83) - 0.5) * 16; p.push(x0 + dx * i / n - dy / l * o, y0 + dy * i / n + dx / l * o); }
        p.push(x1, y1); line(c, p, 'rgba(127,227,224,0.55)', w * 3); line(c, p, '#ffffff', w);
    }
    function arc(c, k, n, e) { c.globalAlpha = Math.min(1, (1 - k) * 2); const s = k * 6 | 0; jag(c, 0, 0, e.dx, e.dy, s, 2.2); jag(c, 0, 0, e.dx, e.dy, s + 40, 1); ell(c, e.dx, e.dy, 9 * (1 - k) + 2, 9 * (1 - k) + 2, 'rgba(255,255,255,0.8)'); c.globalAlpha = 1; }
    function hum(c, k) { for (let i = 0; i < 3; i++) { const q = k * 1.4 - i * 0.2; if (q <= 0 || q >= 1) continue; c.globalAlpha = 1 - q; ring(c, 0, 6, 12 + q * 48, 4 + q * 16, '#ffffff', 2.4); } c.globalAlpha = 1; }
    function tidy(c, k) { c.globalAlpha = 1 - k; for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + k * 5, r = 15 * (1 - k * 0.7), x = Math.cos(a) * r, y = Math.sin(a) * r * 0.6 - k * 34, s = 3.4 * (1 - k * 0.5); poly(c, [x, y - s, x + s * 0.3, y - s * 0.3, x + s, y, x + s * 0.3, y + s * 0.3, x, y + s, x - s * 0.3, y + s * 0.3, x - s, y, x - s * 0.3, y - s * 0.3], i % 2 ? GLOW : '#fff6cc', INK, 0.7); } c.globalAlpha = 1; }
    // seeker is a bullet that looks where it goes.
    function seeker(c, t) { line(c, [-34, Math.sin(t * 30) * 2, -20, -Math.sin(t * 30), -5, 0], 'rgba(127,227,224,0.6)', 3); line(c, [-20, 0, -5, 0], '#ffffff', 1.4); smooth(c, [-6, -3, 3, -3, 8, 0, 3, 3, -6, 3], WHITE, INK, 1.2); ell(c, 3, 0, 1.6, 1.6, '#ff6a5a'); }
    // nanobots around someone, seen up close.
    function nano(c, t) { for (let i = 0; i < 10; i++) { const a = t * (0.9 + hash(i, 1, 84) * 0.7) + i * 1.9, y = -4 - hash(i, 2, 84) * 42, z = Math.sin(a); if (z < -0.5) continue; ell(c, Math.cos(a) * 15, y + Math.sin(t * 2 + i) * 2, 2.6, 2.6, 'rgba(143,240,184,0.3)'); ell(c, Math.cos(a) * 15, y + Math.sin(t * 2 + i) * 2, 1.1, 1.1, i % 3 ? MINT : '#ffffff'); } }

    // =====================================================================
    // Icons
    // =====================================================================
    const small = (dx, dy, k, fn) => (c) => { c.save(); c.translate(dx, dy); c.scale(k, k); fn(c); c.restore(); };
    Object.assign(ICONS, {
        226: (c) => { for (const k of [-6, 0, 6]) for (const d of [-1, 1]) { line(c, [k, d * 9, k, d * 14], INK, 3.2); line(c, [k, d * 9, k, d * 14], GOLD, 1.5); line(c, [d * 9, k, d * 14, k], INK, 3.2); line(c, [d * 9, k, d * 14, k], GOLD, 1.5); } box(c, -11, -11, 22, 22, 4, WHITE, INK, 1.7); ell(c, 0, 0, 8, 8, '#1f3f5c', INK, 1.3); for (const [a, b, x, y] of [[-4, -3, 3, -4], [3, -4, 4, 3], [4, 3, -2, 4.6], [-2, 4.6, -4, -3], [-4, -3, 4, 3], [0, 0, 3, -4], [0, 0, -2, 4.6]]) line(c, [a, b, x, y], 'rgba(127,227,224,0.8)', 1); for (const [x, y] of [[-4, -3], [3, -4], [4, 3], [-2, 4.6], [0, 0]]) ell(c, x, y, 1.5, 1.5, '#ffffff'); },
        227: small(0, 14.4, 0.62, (c) => android(c, 0.4, { seed: 0, dir: 'down', off: false })), 228: small(0, 13, 0.6, (c) => { hub(c, 0, true); thinking(c, 2); }), 229: small(0, 13.4, 0.38, (c) => { sentinel(c, 0, true); watching(c, 0); }),
        230: (c) => { c.save(); c.translate(-2, 3); c.scale(0.8, 0.8); heldTool('smartrifle')(c); c.restore(); },
        231: (c) => { c.save(); c.rotate(0.7); box(c, -5, -9, 10, 17, 2, 'rgba(214,242,236,0.95)', INK, 1.6); box(c, -4, -2, 8, 9, 1, MINT); for (const [x, y] of [[-2, 0], [2, 2], [-1, 4.6]]) ell(c, x, y, 1, 1, '#ffffff'); box(c, -7, -10.6, 14, 3, 1, STEEL, INK, 1.2); line(c, [0, -11, 0, -15], INK, 3); box(c, -4, -16.6, 8, 2.8, 1, PALE, INK, 1.1); line(c, [0, 8, 0, 16], INK, 1.8); c.restore(); },
        232: small(-0.6, 21, 0.3, (c) => drone(c, 0.35, false, [])), 233: small(0, 14, 0.4, (c) => grower(c, 0, true)), 234: small(0, 13.6, 0.44, (c) => { kitchen(c, 0, true); cooking(c, 0.3); }),
        235: (c) => { ell(c, 0, 3, 15, 9, '#fbf6e6', INK, 1.7); ring(c, 0, 3, 11, 6.2, '#d8d0c0', 1.2); smooth(c, [-8, 4, -7, -2, 0, -5, 6, -2, 7, 3, 0, 6], '#a8603c', INK, 1.4); line(c, [-4, 0, -2, 3], '#7a4028', 1.3); line(c, [0, -2, 2, 2], '#7a4028', 1.3); ell(c, 6.6, 0.6, 2.6, 2.4, '#e0574c', INK, 1); ell(c, -7, 0, 2.2, 2, '#f3cf6a', INK, 0.9); smooth(c, [-1, -5, 1, -11, 5, -8], '#6fa05a', INK, 1); for (const x of [-9, 9]) line(c, [x, -10, x + 1.6, -12.4, x, -14.8], 'rgba(120,110,130,0.7)', 1.4); },
        236: (c) => { poly(c, [-7, -7, 7, -7, 5, 14, -5, 14], '#f0a0b8', INK, 1.6); poly(c, [-6.4, -2, 6.4, -2, 5, 14, -5, 14], '#e87a98'); line(c, [-4.4, -3, -3.4, 11], 'rgba(255,255,255,0.7)', 1.8); ell(c, 0, -7, 7.6, 2.6, '#ffe6ee', INK, 1.3); line(c, [2, -8, 6, -16], INK, 3.4); line(c, [2, -8, 6, -16], '#5fb0a0', 1.8); ell(c, -5.6, -8.6, 3.4, 3.2, '#e0574c', INK, 1.1); smooth(c, [-8, -11, -5, -13, -3, -11], '#6fa05a', INK, 0.9); },
        911: small(0, 13, 0.081, (c) => smart(c, 11, 10, 0, 0, false)),
        912: (c) => { smooth(c, [-13, -3, -10, -12, 0, -14.6, 10, -12, 13, -3, 9, 5, 1, 7, -5, 13, -5, 6, -10, 4], WHITE, INK, 1.7); box(c, -8, -8.6, 16, 9.6, 4.6, DARK, INK, 1.2); eyes(c, [-3.4, 3.4], -4, 1.8, 0); },
    });
    const NEW = { 148: 226, 149: 912, 150: 227, 151: 228, 152: 229, 153: 230, 154: 231, 155: 232, 156: 233, 157: 234, 158: 911 };
    Object.assign(Art.KNOW_ICON, NEW);
    for (const k of Object.keys(NEW)) ICONS[500 + Number(k)] = (c) => Art.book(c, '#7a5a96', NEW[k]);

    Object.assign(Art, { folkLook, android, androidBase, hub, thinking, sentinel, watching, grower, misting, kitchen, cooking, home, clanHome, inside, arc, hum, tidy, seeker, nano });
})();
