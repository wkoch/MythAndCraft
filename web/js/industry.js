// The age of industry: factories, rails and trains, steamers, bicycles, gas
// light, pumps, the telegraph, brick houses and mansions, and what people wear.
// Adds to Art, from art.js; uses pieces of realm.js and print.js.
(() => {
    'use strict';

    const { T, TAU, INK, hash, ell, box, poly, smooth, line, limb, vgrad, shade, shadow, fit, heldTool, ingot, ICONS, shoji, WORN, pane, snowOn, cloud, garden, BOOKS } = Art.kit;
    const GOLD = '#e2b24e', IRON = '#5d5964', LIGHT = '#fff2bd';
    const BRICK = ['#a8584a', '#8f4a42', '#b56a50'], STONE = '#eadfcb';

    // bricks lays a wall of them over a box that is already there.
    function bricks(c, x, y, w, h, color, seed) {
        c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
        const lo = shade(color, 0.8), hi = shade(color, 1.18);
        for (let j = 0; j * 6 < h; j++) {
            line(c, [x, y + j * 6, x + w, y + j * 6], 'rgba(60,28,30,0.2)', 0.9);
            for (let i = 0; i * 12 < w + 12; i++) { const k = hash(i, j, seed); if (k > 0.8 || k < 0.14) box(c, x + i * 12 - (j % 2) * 6 + 0.8, y + j * 6 + 1, 10.4, 4.4, 0.8, k > 0.8 ? hi : lo); }
        }
        c.restore();
    }
    function cog(c, x, y, r, t, color) {
        const p = []; for (let i = 0; i < 20; i++) { const a = t + i * TAU / 20, q = i % 4 < 2 ? r : r * 0.78; p.push(x + Math.cos(a) * q, y + Math.sin(a) * q); }
        poly(c, p, color, INK, 1.1); ell(c, x, y, r * 0.34, r * 0.34, '#3b3844', INK, 0.8);
    }
    function spoked(c, x, y, r, t, color, n) {
        ell(c, x, y, r, r, 'rgba(43,39,48,0.35)', INK, 3.4); ell(c, x, y, r, r, null, color, 1.8);
        for (let i = 0; i < n; i++) { const a = t + i * TAU / n; line(c, [x, y, x + Math.cos(a) * r, y + Math.sin(a) * r], color, 1.4); }
        ell(c, x, y, r * 0.26, r * 0.26, GOLD, INK, 0.9);
    }
    // plume is the smoke of an engine: (x, y) is the mouth of the chimney. blown
    // pulls it back.
    function plume(c, x, y, t, blown, size) {
        const puffs = [];
        for (let i = 0; i < 6; i++) { const k = (t * 0.7 + i / 6) % 1; puffs.push([x - blown * k * k + Math.sin(k * 5 + i) * 2, y - 4 - k * 30 * size, size * (3 + k * 6) * Math.min(1, (1 - k) * 2.2)]); }
        cloud(c, puffs.filter((p) => p[2] > 0.6), '#a9a5b2', '#d8d5de');
    }

    // =====================================================================
    // What people wear
    // =====================================================================
    const brim = (c, y, w, h, color) => ell(c, 0, y, w, h, color, INK, 1.4);
    const HATS = {
        top(c, look) { box(c, -7.6, -25, 15.2, 18, 1.4, '#33303c', INK, 1.4); box(c, -7.4, -11.4, 14.8, 3.4, 0.4, look.accent); brim(c, -7, 13, 2.8, '#33303c'); line(c, [-4.6, -23, -4.6, -13], 'rgba(255,255,255,0.25)', 1.6); },
        bowler(c, look) { c.beginPath(); c.moveTo(-9.6, -7); c.quadraticCurveTo(-10, -19, 0, -19); c.quadraticCurveTo(10, -19, 9.6, -7); c.closePath(); c.fillStyle = '#4a3a38'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke(); line(c, [-9.4, -9, 9.4, -9], look.accent, 2.6); brim(c, -6.8, 13, 2.6, '#4a3a38'); line(c, [-5, -15.6, -1, -17], 'rgba(255,255,255,0.3)', 1.5); },
        flat(c, look, side, back) { smooth(c, side ? [-11.4, -4, -11, -11, -2, -14.6, 9, -11, 12, -6, 0, -5] : [-12, -5, -11, -12, 0, -15, 11, -12, 12, -5, 0, back ? -3 : -6], look.accent, INK, 1.4); if (!back) smooth(c, side ? [7, -7.6, 15, -5.4, 14, -3.6, 6, -5] : [-8.6, -6.6, 0, -8.4, 8.6, -6.6, 6, -3.4, 0, -4.2, -6, -3.4], shade(look.accent, 0.72), INK, 1.1); ell(c, 0, -14, 1.3, 1, shade(look.accent, 0.72)); },
        conductor(c, look, side, back) { smooth(c, [-10.4, -7, -12.4, -14.6, 0, -17, 12.4, -14.6, 10.4, -7, 0, -5], look.accent, INK, 1.4); line(c, [-10.6, -8, 0, -6, 10.6, -8], GOLD, 2.8); if (!back) { smooth(c, side ? [5, -6.6, 14.6, -4.4, 13, -2.8, 4, -4.4] : [-8.6, -6, 0, -4, 8.6, -6, 6.4, -2.6, 0, -1.6, -6.4, -2.6], '#2b2730', INK, 1); ell(c, side ? 7 : 0, -11.4, 2, 2, GOLD, INK, 0.7); } },
        police(c, look, side, back) { c.beginPath(); c.moveTo(-10.6, -5.4); c.quadraticCurveTo(-10, -20.6, 0, -21.4); c.quadraticCurveTo(10, -20.6, 10.6, -5.4); c.quadraticCurveTo(0, -2.4, -10.6, -5.4); c.closePath(); c.fillStyle = '#2f3a5a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); ell(c, 0, -22, 1.9, 1.9, GOLD, INK, 0.8); line(c, [-10.6, -6.4, 0, -3.6, 10.6, -6.4], '#1f2740', 2); if (!back) { const x = side ? 6 : 0; poly(c, [x, -15.6, x + 1.4, -12.4, x + 4, -12, x + 2, -9.8, x + 2.4, -7, x, -8.4, x - 2.4, -7, x - 2, -9.8, x - 4, -12, x - 1.4, -12.4], '#dfe3ea', INK, 0.7); } },
        boater(c, look, side) { brim(c, -7.4, 14, 3.4, '#e6cf96'); box(c, -8.4, -14.6, 16.8, 7.6, 1.6, '#eedba8', INK, 1.3); box(c, -8.2, -10.6, 16.4, 3, 0.4, look.accent); for (let i = 0; i < 3; i++) ell(c, (side ? -2 : 5) + i * 2.6, -11 - (i % 2) * 1.8, 2, 1.9, ['#e0608a', '#fff6e4', '#e0608a'][i], INK, 0.7); },
        chef(c) { for (const [x, y, r] of [[-6, -16, 5.4], [6, -16, 5.4], [0, -19, 6.4]]) ell(c, x, y, r, r, '#fbf8ef', INK, 1.3); box(c, -8.6, -14.6, 17.2, 8.6, 1.4, '#fbf8ef', INK, 1.3); for (const x of [-4, 0, 4]) line(c, [x, -13, x, -8], '#d3cfca', 1); },
        goggles(c, look, side, back) { line(c, [-10.6, -6.6, 0, -4.6, 10.6, -6.6], INK, 4); line(c, [-10.6, -6.6, 0, -4.6, 10.6, -6.6], '#6b4031', 2.2); if (!back) for (const x of side ? [6] : [-4.2, 4.2]) { ell(c, x, -7.4, 3.8, 3.6, '#c9a24a', INK, 1.1); ell(c, x, -7.4, 2.4, 2.2, '#9fd4d8'); ell(c, x - 0.8, -8.2, 0.7, 0.7, '#fff'); } },
        nurse(c, look, side, back) { smooth(c, [-8.6, -7.4, -9.6, -15, 0, -16.6, 9.6, -15, 8.6, -7.4, 0, -9], '#fbf8ef', INK, 1.3); if (!back) { box(c, (side ? 3 : 0) - 1, -14.6, 2, 5.6, 0.3, '#c43c30'); box(c, (side ? 3 : 0) - 2.8, -12.8, 5.6, 2, 0.3, '#c43c30'); } },
    };
    WORN.hats = HATS;
    const olderBody = WORN.body;
    WORN.body = (c, look, side, back) => {
        olderBody(c, look, side, back);
        if (!look.modern) return;
        const lo = shade(look.shirt, 0.66), x = side ? 4 : 0;
        if (!look.apron && look.outfit !== 'overalls') { c.fillStyle = look.shirt; c.fillRect(-12, -14.6, 24, 4); }
        c.fillStyle = 'rgba(60,34,60,0.17)'; c.fillRect(side ? 1.6 : 3.4, -14.6, 12, 4);
        if (back) { line(c, [0, -13, 0, -3], lo, 1); return; }
        if (look.girl) { // a blouse closed up to the chin, with a brooch
            for (let i = -2; i <= 2; i++) ell(c, x + i * 2.1, -21.6, 1.6, 2.2, '#fbf8ef', 'rgba(90,84,100,0.6)', 0.6);
            line(c, [x - 3, -19, x - 2, -8], '#fbf8ef', 1.2); line(c, [x + 3, -19, x + 2, -8], '#fbf8ef', 1.2); ell(c, x, -18.4, 1.4, 1.4, GOLD, INK, 0.7);
            line(c, [-12, -10.4, 12, -10.4], lo, 2.2);
        } else { // a coat over a shirt with a tie
            poly(c, [x - 3.8, -26, x + 3.8, -26, x, -15], '#fbf8ef'); poly(c, [x - 1.2, -23.4, x + 1.2, -23.4, x + 1.7, -17.4, x, -15.4, x - 1.7, -17.4], look.accent, INK, 0.7);
            for (const d of side ? [1] : [-1, 1]) line(c, [x + d * 4.6, -26, x + d * 3.4, -19, x, -14.6], lo, 1.9);
            line(c, [x, -14.6, x, -3], lo, 1); for (const y of [-12.4, -8.6]) ell(c, x + 1.7, y, 0.8, 0.8, GOLD);
        }
    };
    // By role: what changes from the age before, for each side.
    const suit = (shirt, hat, accent, more) => ({ outfit: 'shirt', western: true, modern: true, shirt, hat, accent, pants: '#3b3742', armor: undefined, cape: undefined, apron: undefined, ...more });
    const gown = (shirt, hat, accent, more) => ({ outfit: 'dress', modern: true, shirt, hat, accent, apron: undefined, ...more });
    const MODERN = [{
        0: suit('#4a4358', 'top', '#8f2f3a'), 1: suit('#7a6a4a', 'flat', '#8a7048'), 2: gown('#7f9f6a', 'boater', '#a8433a'), 3: { hat: 'straw', modern: true, girl: false }, 4: gown('#a8433a', 'boater', '#35538a'),
        5: { hat: 'goggles', modern: true }, 6: gown('#4a6f96', 'none', '#e2b24e', { glasses: true }), 7: gown('#2f3a5a', 'police', '#dfe3ea', { outfit: 'shirt', pants: '#232b44', armor: undefined }), 8: { hat: 'chef', modern: true, apron: '#fbf8ef' },
        9: gown('#5a5470', 'bowler', '#a8433a', { cape: undefined, outfit: 'shirt', pants: '#3b3742' }), 14: gown('#3f7f80', 'nurse', '#fbf6e6', { apron: '#fbf6e6' }), 15: suit('#6d4a78', 'goggles', '#e2b24e'), 16: suit('#35466e', 'conductor', '#35466e'), 17: gown('#8a5a3a', 'flat', '#5d6c94', { outfit: 'overalls', pants: '#46547a' }),
    }, {
        0: { hat: 'none' }, 1: { hat: 'flat', accent: '#6b5a44' }, 2: { hat: 'bow', accent: '#a33d33' }, 4: suit('#5a4638', 'bowler', '#a33d33'), 5: { hat: 'goggles' }, 6: { hat: 'bowler', accent: '#8f3a34', glasses: true },
        7: suit('#2b3454', 'conductor', '#2b3454', { girl: false }), 8: { hat: 'chef' }, 9: { hat: 'flat', accent: '#5a5470', cape: undefined }, 14: { hat: 'nurse' }, 15: { hat: 'goggles' }, 16: suit('#343a4e', 'conductor', '#343a4e'), 17: { hat: 'cap', accent: '#b8443a' },
    }];
    const olderLook = Art.folkLook, modern = new Map();
    function folkLook(sd, role, era) {
        if (era < 6 || role > 9 && role < 14) return olderLook(sd, role, era);
        const key = sd * 100 + role;
        if (!modern.has(key)) modern.set(key, { ...olderLook(sd, role, 5), ruff: false, ...MODERN[sd][role] });
        return modern.get(key);
    }

    // =====================================================================
    // Things that stand on a tile
    // =====================================================================
    const CHIMNEY = [19, -88];
    function factory(c, sd, on) {
        shadow(c, 32, 7, 2, -1);
        const wall = sd ? '#8f4a42' : '#a8584a';
        smooth(c, [11, -30, 14, -88, 25, -88, 28, -30], vgrad(c, -88, -30, '#7d4038', '#9a5146'), INK, 1.6); for (const y of [-84, -72]) box(c, 12.4 + (y + 88) * -0.02, y - 3, 13.6, 4, 1, STONE, INK, 1.1);
        box(c, -31, -42, 62, 42, 1, vgrad(c, -42, 0, wall, shade(wall, 0.84)), INK, 1.8); bricks(c, -30, -41, 60, 40, wall, 4);
        if (sd) Art.kawara(c, 36, 24, -60, -38, ['#4f5966', '#353d49', '#76828f']);
        else for (let i = 0; i < 3; i++) { const x = -32 + i * 21.4; poly(c, [x, -41, x, -58, x + 21.4, -41], '#7f9bb0', INK, 1.6); line(c, [x + 5, -45, x + 5, -53], on ? '#ffdc84' : '#cfe0e4', 2.2); line(c, [x + 11, -43.4, x + 11, -48.6], on ? '#ffdc84' : '#cfe0e4', 2.2); line(c, [x, -58, x + 21.4, -41], '#4f5966', 3); }
        box(c, -31, -8, 62, 8, 1, '#8d8790', INK, 1.3);
        // The door, a round window for the big wheel, and the window of the furnace.
        box(c, -27, -27, 15, 27, 1.4, '#4f4038', INK, 1.5); line(c, [-19.5, -26, -19.5, -1], '#2f2622', 1.2); for (const y of [-19, -10]) line(c, [-26, y, -13, y], IRON, 1.6);
        ell(c, 1, -20, 11.6, 11.6, '#2f2a36', INK, 1.8); ell(c, 1, -20, 11.6, 11.6, null, STONE, 1.6); if (!on) cog(c, 1, -20, 8.4, 0.2, '#8d8b96');
        box(c, 17, -24, 10, 13, 1.4, on ? '#ff9a3c' : '#3a3340', INK, 1.5); if (on) box(c, 19, -20, 6, 7, 1, '#ffe08a'); for (const x of [20.4, 23.6]) line(c, [x, -23, x, -12], INK, 1);
    }
    function factoryTurns(c, t) {
        plume(c, CHIMNEY[0], CHIMNEY[1], t, 5, 1);
        cog(c, 1, -20, 8.4, t * 2.4, '#c9a24a');
    }

    // rail lies on the ground; the origin is the middle of the tile. joins: 1
    // left, 2 right, 4 up, 8 down.
    const ENDS = { 1: [-16, 0], 2: [16, 0], 4: [0, -16], 8: [0, 16] };
    function rail(c, joins, bridge) {
        const all = [1, 2, 4, 8].filter((b) => joins & b);
        let ways = [];
        if (joins & 1 && joins & 2) ways.push([1, 2]);
        if (joins & 4 && joins & 8) ways.push([4, 8]);
        if (all.length === 2 && !ways.length) ways.push(all);
        else if (all.length > 2 && ways.length < 2) for (const b of all) if (!ways[0].includes(b)) ways.push([ways[0][0], b], [ways[0][1], b]);
        if (all.length < 2) ways = [joins & 12 ? [4, 8] : [1, 2]];
        // point: where a way passes at k, from 0 to 1, and its direction.
        const point = ([a, b], k) => {
            const [ax, ay] = ENDS[a], [bx, by] = ENDS[b];
            if (ax + bx === 0 && ay + by === 0) return [ax + (bx - ax) * k, ay + (by - ay) * k, Math.atan2(by - ay, bx - ax)];
            const q = 1 - k; return [ax * q * q + bx * k * k, ay * q * q + by * k * k, Math.atan2(-2 * q * ay + 2 * k * by, -2 * q * ax + 2 * k * bx)];
        };
        const along = (way, off, color, w) => { const p = []; for (let i = 0; i <= 10; i++) { const [x, y, a] = point(way, i / 10); p.push(x - Math.sin(a) * off, y + Math.cos(a) * off); } c.lineCap = 'butt'; line(c, p, color, w); };
        if (bridge) for (const way of ways) { const flat = way[0] === 1 && way[1] === 2; for (const k of [0.2, 0.8]) { const [x, y] = point(way, k); for (const d of [-1, 1]) box(c, x + (flat ? 0 : d * 11) - 2.4, y + (flat ? d * 10 : 0) - 1, 4.8, 9, 1, '#6b4a38', INK, 1); } }
        for (const way of ways) along(way, 0, bridge ? '#8a6248' : 'rgba(118,108,104,0.55)', bridge ? 25 : 24);
        for (const way of ways) for (let i = 0; i < 4; i++) { const [x, y, a] = point(way, (i + 0.5) / 4); c.save(); c.translate(x, y); c.rotate(a); box(c, -2.4, -11.4, 4.8, 22.8, 0.8, i % 2 ? '#7a5440' : '#6b4a38', 'rgba(43,32,36,0.8)', 1); c.restore(); }
        for (const [w, color] of [[4, INK], [2.3, '#a9adb8'], [0.8, '#eef1f5']]) for (const way of ways) for (const d of [-7, 7]) along(way, d, color, w);
        c.lineCap = 'round';
    }

    const LAMP = 62; // height of its flame
    function gasLamp(c, sd) {
        shadow(c, 8, 3.4, 0, 0);
        const iron = sd ? '#5a3a34' : '#3f4a48';
        poly(c, [-6, 0, -4, -7, 4, -7, 6, 0], iron, INK, 1.4); limb(c, 0, -6, 0, -50, 3.2, iron); for (const y of [-14, -30, -46]) box(c, -3.4, y - 1.4, 6.8, 3, 1, shade(iron, 1.3), INK, 0.9); line(c, [-8, -42, 8, -42], INK, 3.4); line(c, [-8, -42, 8, -42], shade(iron, 1.3), 1.6);
        poly(c, [-5, -52, -8, -68, 8, -68, 5, -52], 'rgba(255,236,170,0.75)', INK, 1.4); line(c, [0, -52, 0, -68], iron, 1.2);
        if (sd) { smooth(c, [-13, -66, -7, -74, 7, -74, 13, -66, 0, -69], '#4f5966', INK, 1.4); ell(c, 0, -76, 1.8, 2.2, GOLD, INK, 0.8); } else { poly(c, [-10, -67, -4, -76, 4, -76, 10, -67], iron, INK, 1.4); ell(c, 0, -78, 1.8, 2.4, GOLD, INK, 0.8); }
        box(c, -6, -53, 12, 3, 1, iron, INK, 1);
    }
    function gasFlame(c, t) { const f = Math.sin(t * 9) * 0.5; ell(c, 0, -LAMP + 2, 5.4 + f, 6.4 + f, 'rgba(255,240,180,0.45)'); smooth(c, [-2.6, -55, -2, -61, 0, -66 - f, 2, -61, 2.6, -55], LIGHT); ell(c, 0, -57, 1.3, 2, '#8fd0ff'); }

    function pump(c, sd) {
        shadow(c, 17, 5, 1, -1);
        box(c, -17, -9, 34, 9, 1.6, '#9c958f', INK, 1.5); for (const x of [-9, 1, 10]) line(c, [x, -8, x, -1], 'rgba(60,54,60,0.4)', 1.2);
        smooth(c, [-15, -9, -16, -30, -9, -35, -2, -30, -3, -9], vgrad(c, -34, -9, sd ? '#a34a3c' : '#5c8a7a', sd ? '#7a352e' : '#3f6658'), INK, 1.6); for (const y of [-14, -26]) line(c, [-15.4, y, -2.6, y], GOLD, 1.8); limb(c, -9, -34, -9, -46, 3, IRON); ell(c, -9, -20, 2.8, 2.8, '#fbf6e6', INK, 1); line(c, [-9, -20, -7.6, -21.4], '#b8443a', 0.9);
        limb(c, 11, -9, 11, -20, 4.6, '#a4a9b5'); limb(c, 11, -12, 19, -12, 3.6, '#a4a9b5'); box(c, 17.4, -15, 3.6, 7, 1, '#7f8592', INK, 1.1);
    }
    function pumpWorks(c, t) {
        const s = Math.sin(t * 4); plume(c, -9, -46, t, 2, 0.5);
        line(c, [11, -20, 11, -27 - s * 3], INK, 4); line(c, [11, -20, 11, -27 - s * 3], '#dfe3ea', 1.8); line(c, [-7, -29 + s * 2, 11, -28 - s * 3], INK, 5); line(c, [-7, -29 + s * 2, 11, -28 - s * 3], '#c9a24a', 2.8); ell(c, 1, -28.4, 2, 2, IRON, INK, 0.9);
        for (let i = 0; i < 4; i++) { const k = (t * 1.6 + i / 4) % 1; ell(c, 20 + k * 6, -9 + k * k * 9, 1.8 * (1 - k * 0.4), 2.2, '#8fd0e4', 'rgba(60,110,140,0.7)', 0.7); }
    }

    function telegraph(c, sd) {
        shadow(c, 17, 5, 0, -1);
        limb(c, 11, 0, 11, -78, 4, '#7a5440'); for (const y of [-74, -65]) { box(c, 1, y - 2, 20, 4, 1, '#8f6448', INK, 1.1); for (const x of [3, 19]) ell(c, x, y - 4, 2, 2.6, '#d8f0ea', INK, 0.9); }
        line(c, [3, -69, -2, -40, -8, -24], INK, 1.2);
        const wood = sd ? '#7a4a38' : '#94603a'; box(c, -18, -20, 27, 5, 1.4, shade(wood, 1.15), INK, 1.5); for (const x of [-15, 5]) box(c, x - 1.6, -15, 4, 15, 0.8, wood, INK, 1.2); box(c, -13, -14, 17, 5, 0.8, shade(wood, 0.85), INK, 1);
        box(c, -15, -30, 12, 10, 1, '#c9a24a', INK, 1.3); ell(c, -9, -25, 3.2, 3.2, '#fbf6e6', INK, 0.9); line(c, [-9, -25, -7.4, -26.6], '#b8443a', 0.9);
        line(c, [-1, -21.4, 7, -23], INK, 3); line(c, [-1, -21.4, 7, -23], GOLD, 1.4); ell(c, 7, -24, 1.8, 1.4, '#33303c', INK, 0.8);
        smooth(c, [-4, -20, 2, -18, 1, -12, 5, -9, 1, -8, -2, -13], '#fbf6e6', INK, 0.9);
    }
    // ticking: the needle and a spark that runs up the wire.
    function ticking(c, t) { const on = Math.sin(t * 13) > 0.2 && Math.sin(t * 1.7) > -0.2; if (on) { ell(c, -13, -32, 1.8, 1.8, '#ffe08a', INK, 0.7); const k = t * 1.4 % 1; ell(c, -8 + k * 11, -24 - k * 45, 1.6, 1.6, '#fff6c4'); } }

    // =====================================================================
    // Homes
    // =====================================================================
    const ground = (c, X) => { c.fillStyle = 'rgba(24,22,36,0.22)'; c.fillRect(-X + 4, -4, X * 2, 10); };
    const lamp = (c, x, y, lit) => { limb(c, x, y - 8, x, y - 12, 1.4, '#3f4a48'); poly(c, [x - 3, y, x - 4.4, y - 8, x + 4.4, y - 8, x + 3, y], lit ? '#ffe9a0' : '#cfe0e4', INK, 1.1); if (lit) ell(c, x, y - 4, 9, 9, 'rgba(255,226,140,0.25)'); };
    // Clan homes, 5×4 tiles.
    function terrace(c, v, lit) {
        const X = 70, wall = BRICK[v % 3], door = ['#2f5d4c', '#35466e', '#8f2f3a', '#3b3742'][v % 4]; ground(c, X);
        for (const x of [-46, 30]) { box(c, x, -166, 18, 36, 1, shade(wall, 0.85), INK, 1.5); box(c, x - 3, -168, 24, 5, 1, STONE, INK, 1.2); for (const d of [3, 9, 15]) box(c, x + d - 2, -175, 5, 8, 1, '#c4704e', INK, 1); }
        poly(c, [-X - 4, -112, -X + 12, -148, X - 12, -148, X + 4, -112], vgrad(c, -148, -112, '#6b7684', '#4a5563'), INK, 1.8); for (let y = -141; y < -114; y += 7) line(c, [-X + 14 - (y + 148) * 0.45, y, X - 14 + (y + 148) * 0.45, y], 'rgba(30,34,44,0.4)', 1); snowOn(c, -X + 14, X - 14, -147, 20);
        box(c, -X, -112, X * 2, 112, 1, vgrad(c, -112, 0, wall, shade(wall, 0.86)), INK, 1.8); bricks(c, -X + 1, -111, X * 2 - 2, 104, wall, v);
        box(c, -X - 4, -115, X * 2 + 8, 7, 1.4, STONE, INK, 1.4); box(c, -X - 2, -60, X * 2 + 4, 5, 1, STONE, INK, 1.2); box(c, -X - 1, -8, X * 2 + 2, 8, 1, '#c9c0b2', INK, 1.3);
        for (const x of [-46, 0, 46]) { box(c, x - 13, -99, 26, 4, 1, STONE, INK, 1); pane(c, x, -68, 17, 25, lit); box(c, x - 13, -66, 26, 4, 1, STONE, INK, 1); }
        // A bay window, the door with its fanlight, and a shop window.
        poly(c, [-62, -10, -62, -50, -54, -54, -28, -54, -20, -50, -20, -10], STONE, INK, 1.6); for (const [x, w] of [[-55, 8], [-41, 14], [-27, 8]]) pane(c, x, -18, w, 26, lit); box(c, -65, -57, 48, 5, 1, shade(wall, 0.7), INK, 1.2);
        box(c, -12, -50, 28, 50, 1, STONE, INK, 1.5); box(c, -7, -36, 18, 36, 1, door, INK, 1.4); pane(c, 2, -39, 14, 4, lit, true); for (const [x, y] of [[-4, -32], [4, -32], [-4, -15], [4, -15]]) box(c, x, y, 5, 12, 0.6, shade(door, 1.3), null); ell(c, 8.4, -17, 1.5, 1.5, GOLD, INK, 0.7); box(c, -14, -3, 32, 5, 1, '#d5cdc0', INK, 1.2);
        pane(c, 44, -16, 32, 28, lit); poly(c, [22, -48, 66, -48, 70, -38, 18, -38], '#fbf6e6', INK, 1.3); for (let i = 0; i < 4; i++) poly(c, [24 + i * 11, -48, 29.5 + i * 11, -48, 30 + i * 13 - 5, -38, 24 + i * 13 - 5, -38], BOOKS[v % 7]);
        lamp(c, -16, -40, lit);
    }
    function brickMachiya(c, v, lit) {
        const X = 70, wall = BRICK[(v + 1) % 3], tiles = ['#4f5966', '#353d49', '#76828f'], cloth = ['#35466e', '#8f3a34', '#4e6b4a', '#6d4f7d'][v % 4]; ground(c, X);
        box(c, -X + 6, -120, X * 2 - 12, 64, 1, '#efe6d2', INK, 1.6); for (const x of [-48, -16, 16, 48]) { box(c, x - 12, -103, 24, 4, 1, '#6b4637', INK, 1); pane(c, x, -72, 15, 25, lit, true); }
        Art.kawara(c, X + 8, X - 16, -154, -115, tiles);
        box(c, -X, -62, X * 2, 62, 1, vgrad(c, -62, 0, wall, shade(wall, 0.86)), INK, 1.8); bricks(c, -X + 1, -61, X * 2 - 2, 54, wall, v); box(c, -X - 3, -66, X * 2 + 6, 7, 1.2, STONE, INK, 1.4); box(c, -X - 1, -7, X * 2 + 2, 7, 1, '#b3aaa0', INK, 1.3);
        for (const x of [-X + 4, -22, 22, X - 4]) box(c, x - 3.4, -58, 6.8, 52, 1, STONE, INK, 1.1);
        for (const d of [-1, 1]) { pane(c, d * 44, -14, 26, 26, lit, true); }
        box(c, -14, -47, 28, 47, 0.8, lit ? '#e39a4a' : '#33262a', INK, 1.5); for (let i = 0; i < 4; i++) box(c, -14 + i * 7, -48, 6.6, 17 + (i % 2) * 1.5, 0.6, cloth, INK, 1); ell(c, 0, -39, 3.4, 3.4, null, '#f1ead8', 1.4);
        poly(c, [-24, -62, 0, -76, 24, -62], STONE, INK, 1.5); ell(c, 0, -67, 3.4, 3.4, '#b8443a', INK, 1); for (const d of [-1, 1]) lamp(c, d * 23, -36, lit);
        for (let i = 0; i < 3; i++) { const x = 46 + i * 7; smooth(c, [x - 4, 0, x - 3, -8, x + 3, -8, x + 4, 0], '#8a5f40', INK, 1); ell(c, x, -11, 4.4, 4, Art.season === 3 ? '#a9c0c4' : '#5f9150', INK, 0.9); }
    }

    function mansion(c, w, h, v, sd, lit) {
        const X = w * 16 - 2, H = h * T, wall = sd ? '#a25346' : BRICK[v % 3], tiles = ['#4f5966', '#353d49', '#76828f'], slate = ['#5b6672', '#434d59', '#7d8a98'], top = -H * 0.66; ground(c, X);
        const wing = (x0, x1, y0, seed) => { box(c, x0, y0, x1 - x0, -y0, 1, vgrad(c, y0, 0, wall, shade(wall, 0.85)), INK, 1.9); bricks(c, x0 + 1, y0 + 1, x1 - x0 - 2, -y0 - 10, wall, seed); for (const x of [x0, x1 - 7]) for (let y = y0 + 6; y < -14; y += 13) box(c, x, y, y % 2 ? 9 : 7, 7, 0.6, STONE, 'rgba(43,39,48,0.5)', 0.9); box(c, x0 - 4, y0 - 3, x1 - x0 + 8, 7, 1.4, STONE, INK, 1.4); box(c, x0 - 2, y0 * 0.5 - 3, x1 - x0 + 4, 5, 1, STONE, INK, 1.1); box(c, x0 - 2, -9, x1 - x0 + 4, 9, 1, '#c9c0b2', INK, 1.3); };
        const window2 = (x, y, ww, hh, arch) => { box(c, x - ww / 2 - 4, y - hh - (arch ? ww * 0.5 : 0) - 6, ww + 8, 4, 1, STONE, INK, 1); pane(c, x, y, ww, hh, lit, arch); box(c, x - ww / 2 - 4, y + 2, ww + 8, 4, 1, STONE, INK, 1); };
        const stack = (x, y) => { box(c, x - 9, y - 34, 18, 40, 1, shade(wall, 0.85), INK, 1.6); box(c, x - 12, y - 37, 24, 5, 1, STONE, INK, 1.2); for (const d of [-6, 0, 6]) box(c, x + d - 2.4, y - 46, 4.8, 9, 1, '#c4704e', INK, 1); };
        if (sd) { // brick below, tiled roofs above, and a porch with a curved gable
            wing(-X + 8, X - 8, top + 34, v); Art.kawara(c, X + 10, X * 0.62, top - 16, top + 38, tiles); for (const x of [-X * 0.74, -X * 0.47, X * 0.47, X * 0.74]) { window2(x, top * 0.5 + 6, 20, 30, true); window2(x, -18, 20, 40); }
            box(c, -X * 0.36, top - 22, X * 0.72, 62, 1, '#f1e7d2', INK, 1.7); for (const x of [-0.24, 0, 0.24]) shoji(c, x * X, top + 32, 30, 34, lit, 5, 3); Art.kawara(c, X * 0.48, X * 0.18, top - 66, top - 16, tiles); line(c, [0, top - 70, 0, top - 82], INK, 4.4); ell(c, 0, top - 84, 4, 4, GOLD, INK, 1.2);
            wing(-44, 44, -86, v + 3); smooth(c, [-62, -80, -44, -88, -22, -106, 0, -114, 22, -106, 44, -88, 62, -80, 40, -80, 0, -98, -40, -80], tiles[0], INK, 1.8); smooth(c, [-36, -84, 0, -100, 36, -84, 0, -82], '#f1e7d2', INK, 1.2); ell(c, 0, -89, 5, 5, '#b8443a', INK, 1.1);
        } else { // gables, chimneys, a tower and a glass house for the plants
            stack(-X * 0.42, top - 46); stack(X * 0.3, top - 46);
            poly(c, [-X + 6, top, -X + 26, top - 50, X - 26, top - 50, X - 6, top], vgrad(c, top - 50, top, slate[2], slate[0]), INK, 1.9); for (let y = top - 41; y < top - 2; y += 9) line(c, [-X + 22 - (y - top + 50) * 0.36, y, X - 22 + (y - top + 50) * 0.36, y], slate[1], 1.1); snowOn(c, -X + 28, X - 28, top - 49, 22); line(c, [-X + 27, top - 50, X - 27, top - 50], INK, 4.4); line(c, [-X + 27, top - 50, X - 27, top - 50], '#8f9aa6', 2);
            wing(-X + 10, X - 10, top, v);
            for (const x of [-X * 0.47, X * 0.4]) { window2(x, top * 0.5 - 14, 20, 34, true); window2(x, -18, 22, 40); }
            for (const d of [-1, 1]) { const x = d < 0 ? -X * 0.72 : X * 0.68; poly(c, [x - 34, top + 3, x, top - 60, x + 34, top + 3], wall, INK, 1.8); bricks(c, x - 14, top - 24, 28, 24, wall, d + 2); for (const s of [-1, 1]) { line(c, [x + s * 37, top + 4, x, top - 64], INK, 8); line(c, [x + s * 37, top + 4, x, top - 64], STONE, 5); } pane(c, x, top - 8, 13, 17, lit, true); if (d < 0) { window2(x, top * 0.5 - 14, 28, 36); window2(x, -18, 30, 42); } }
            // The glass house.
            const gx = X * 0.72; box(c, gx - 32, -48, 64, 48, 1, lit ? '#ffe3a0' : '#bfe0dc', INK, 1.7); for (const [x, y, r] of [[-18, -14, 9], [-2, -18, 11], [16, -13, 9]]) { ell(c, gx + x, y, r, r * 1.1, '#6fa05a', 'rgba(40,70,40,0.5)', 1); ell(c, gx + x - 2, y - 3, r * 0.5, r * 0.5, '#8fbf6a'); } ell(c, gx - 4, -24, 2.4, 2.4, '#e0608a'); ell(c, gx + 14, -18, 2.2, 2.2, '#f0c452');
            smooth(c, [gx - 34, -47, gx - 26, -66, gx, -76, gx + 26, -66, gx + 34, -47, gx, -48], lit ? '#ffeec0' : '#d3ece8', INK, 1.7); for (const x of [-22, -11, 0, 11, 22]) { line(c, [gx + x, 0, gx + x, -48, gx + x * 0.55, -70], '#fbf8ef', 1.8); } line(c, [gx - 32, -24, gx + 32, -24], '#fbf8ef', 1.8); line(c, [gx - 33, -48, gx + 33, -48], '#fbf8ef', 3);
            // The tower over the door.
            wing(-36, 36, top - 34, v + 5); window2(0, top * 0.5 - 16, 30, 46, true); ell(c, 0, top - 10, 12, 12, '#fbf6e6', INK, 1.7); line(c, [0, top - 10, 0, top - 18], INK, 1.6); line(c, [0, top - 10, 6, top - 7], INK, 1.6); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; ell(c, Math.cos(a) * 9.6, top - 10 + Math.sin(a) * 9.6, 0.8, 0.8, INK); }
            poly(c, [-42, top - 34, 0, top - 104, 42, top - 34], vgrad(c, top - 104, top - 34, slate[2], slate[0]), INK, 1.9); for (let i = 1; i < 6; i++) line(c, [-42 * i / 6, top - 104 + i * 11.6, 42 * i / 6, top - 104 + i * 11.6], slate[1], 1.1); line(c, [0, top - 102, 0, top - 122], INK, 3.6); line(c, [-8, top - 116, 8, top - 116], GOLD, 2.2); ell(c, 0, top - 124, 2.6, 2.6, GOLD, INK, 1);
        }
        // A porch, the door and its lamps.
        for (const d of [-1, 1]) { box(c, d * 25 - 4, -56, 8, 56, 1.4, STONE, INK, 1.4); lamp(c, d * 39, -36, lit); }
        box(c, -34, -64, 68, 9, 1.4, STONE, INK, 1.5); box(c, -17, -52, 34, 52, 1, sd ? '#5b3b30' : '#2f5d4c', INK, 1.7); line(c, [0, -51, 0, -1], INK, 1.5); for (const d of [-1, 1]) { pane(c, d * 8.6, -30, 9, 15, lit); box(c, d * 8.6 - 5, -24, 10, 18, 1, null, GOLD, 1.2); ell(c, d * 2.8, -26, 1.6, 1.6, GOLD, INK, 0.7); }
        for (let i = 0; i < 3; i++) box(c, -26 - i * 5, -6 + i * 3.2, 52 + i * 10, 4.4, 1, '#d5cdc0', INK, 1.1);
        c.save(); if (!sd) { c.beginPath(); c.rect(-X - 20, -90, X * 1.6, 110); c.clip(); } garden(c, X, sd); c.restore();
    }
    const olderHome = Art.home, olderClan = Art.clanHome, olderInside = Art.inside;
    const home = (c, level, w, h, v, sd, lit) => (level > 7 ? mansion(c, w, h, v, sd, lit) : olderHome(c, level, w, h, v, sd, lit));
    const clanHome = (c, era, v, sd, lit) => (era < 6 ? olderClan(c, era, v, sd, lit) : sd ? brickMachiya(c, v, lit) : terrace(c, v, lit));
    function inside(c, level, w, h, v, sd, front) {
        if (level < 8) { olderInside(c, level, w, h, v, sd, front); return; }
        olderInside(c, 4, w, h, v, sd, front);
        const X = w * 16, H = h * T, paper = sd ? '#d9c79c' : '#5f7f74', wood = '#6b4031';
        const wall = (x0, y0, ww, hh) => { box(c, x0, y0, ww, hh, 1, vgrad(c, y0, y0 + hh, paper, shade(paper, 0.86)), INK, 1.7); c.save(); c.beginPath(); c.rect(x0, y0, ww, hh); c.clip(); for (let x = x0 + 7; x < x0 + ww; x += 14) { line(c, [x, y0, x, y0 + hh], 'rgba(255,246,220,0.2)', 3); for (let y = y0 + 8; y < y0 + hh; y += 13) ell(c, x + 7, y, 1.5, 1.9, 'rgba(255,240,200,0.4)'); } box(c, x0, y0 + hh * 0.64, ww, hh * 0.36, 0.6, wood, INK, 1.1); for (let x = x0 + 4; x < x0 + ww - 10; x += 18) box(c, x, y0 + hh * 0.64 + 4, 14, hh * 0.36 - 8, 0.8, shade(wood, 1.22), 'rgba(43,30,30,0.6)', 0.9); c.restore(); };
        if (front) { for (const d of [-1, 1]) wall(d > 0 ? 16 : -X, -31, X - 16, 31); return; }
        wall(-X, -H - 26, X * 2, 54);
        for (const x of [-0.74, -0.4, 0.74]) { pane(c, x * X, -H + 6, 20, 22, false); for (const d of [-1, 1]) smooth(c, [x * X + d * 16, -H - 20, x * X + d * 5, -H - 20, x * X + d * 10, -H - 4, x * X + d * 17, -H + 9], '#8f2f3a', INK, 1.1); }
        // A marble fireplace, always warm, under a mirror.
        const fx = X * 0.4; box(c, fx - 21, -H - 1, 42, 30, 1, '#e9e4dc', INK, 1.6); box(c, fx - 13, -H + 7, 26, 22, 1, '#2f2a30', INK, 1.4); smooth(c, [fx - 8, -H + 28, fx - 5, -H + 17, fx, -H + 11, fx + 6, -H + 18, fx + 8, -H + 28], '#ff9a3c'); smooth(c, [fx - 4, -H + 28, fx, -H + 18, fx + 4, -H + 28], '#ffe08a'); box(c, fx - 24, -H - 4, 48, 5, 1, '#fbf8ef', INK, 1.2); ell(c, fx, -H - 14, 12, 8.6, '#cfe6ea', INK, 3.4); ell(c, fx, -H - 14, 12, 8.6, null, GOLD, 1.8);
        c.fillStyle = sd ? '#35466e' : '#2f5d4c'; c.fillRect(-20, -H + T + 2, 40, H - T - 32); for (const d of [-1, 1]) line(c, [d * 16, -H + T + 2, d * 16, -30], GOLD, 2.2);
        line(c, [0, -H - 26, 0, -H - 6], INK, 2); for (const d of [-1, 1]) { line(c, [0, -H - 4, d * 14, -H - 2, d * 16, -H - 9], INK, 3.4); line(c, [0, -H - 4, d * 14, -H - 2, d * 16, -H - 9], GOLD, 1.8); ell(c, d * 16, -H - 13, 4.4, 4.6, LIGHT, INK, 1.1); } ell(c, 0, -H - 4, 3, 3, GOLD, INK, 1);
    }

    // =====================================================================
    // To travel. dir is where the train goes; the picture always faces right
    // when it goes sideways. Each of people draws someone sitting, facing dir.
    // =====================================================================
    const PAINT = () => (Art.side ? ['#5a2f34', '#34333f'] : ['#2f5d4c', '#3b3a44']);
    const someone = (c, who, dir, x, y, k, clip) => { c.save(); if (clip) { c.beginPath(); c.rect(...clip); c.clip(); } c.translate(x, y); c.scale(k, k); who(c, dir); c.restore(); };
    function locomotive(c, dir, t, turn, moving, driver) {
        const [body, dark] = PAINT(), hop = moving ? Math.sin(turn * 2.4) * 0.6 : 0, blown = moving ? 46 : 4;
        if (dir === 'left' || dir === 'right') {
            ell(c, 2, -3, 44, 8, 'rgba(24,22,36,0.28)');
            plume(c, 25, -58 + hop, t, blown, moving ? 1 : 0.6);
            c.save(); c.translate(0, hop);
            box(c, -34, -57, 26, 40, 2, shade(body, 0.5), INK, 1.6); someone(c, driver, 'right', -21, -19, 0.86, [-31, -62, 22, 34]);
            c.beginPath(); c.roundRect(-35, -57, 28, 41, 2); c.roundRect(-30, -52, 18, 17, 2); c.fillStyle = body; c.fill('evenodd'); c.strokeStyle = INK; c.lineWidth = 1.7; c.beginPath(); c.roundRect(-35, -57, 28, 41, 2); c.stroke(); box(c, -30, -52, 18, 17, 2, null, GOLD, 1.6); box(c, -30, -31, 18, 11, 1, null, GOLD, 1.1);
            smooth(c, [-39, -55, -34, -61, -20, -63, -7, -61, -3, -55, -20, -57], dark, INK, 1.5);
            box(c, -8, -40, 36, 22, 4, vgrad(c, -40, -18, shade(body, 1.45), shade(body, 0.72)), INK, 1.7); for (const x of [1, 11, 20]) line(c, [x, -39, x, -19], GOLD, 1.9);
            box(c, 24, -41, 12, 24, 3, dark, INK, 1.6); ell(c, 36, -29, 2.4, 9, '#57525e', INK, 1.2);
            smooth(c, [21, -40, 22, -50, 19, -58, 32, -58, 29, -50, 30, -40], dark, INK, 1.5); line(c, [19, -57.6, 32, -57.6], GOLD, 2.2); smooth(c, [0, -39, 1, -46, 6, -48, 11, -46, 12, -39], GOLD, INK, 1.3); line(c, [14.6, -40, 14.6, -45], INK, 3); line(c, [14.6, -40, 14.6, -45], GOLD, 1.4);
            ell(c, 38, -40, 4, 4, LIGHT, INK, 1.3); box(c, -36, -19, 74, 5, 1, '#a8433a', INK, 1.4);
            poly(c, [36, -15, 49, -4, 34, -4], '#a8433a', INK, 1.4); for (const x of [38, 42]) line(c, [x - 1, -13 + (x - 38) * 0.9, x - 1, -5], INK, 1);
            c.restore();
            spoked(c, -22, -12.4, 8.4, turn, '#c04a3c', 8); spoked(c, -2, -12.4, 8.4, turn, '#c04a3c', 8); spoked(c, 24, -9.6, 5.6, turn * 1.5, '#c04a3c', 6);
            const a = turn, rx = Math.cos(a) * 4.6, ry = Math.sin(a) * 4.6; line(c, [-22 + rx, -12.4 + ry, -2 + rx, -12.4 + ry, 18, -14], INK, 4); line(c, [-22 + rx, -12.4 + ry, -2 + rx, -12.4 + ry, 18, -14], '#dfe3ea', 2); box(c, 14, -18, 12, 7, 1.4, '#8d8b96', INK, 1.2);
            return;
        }
        ell(c, 0, -6, 21, 12, 'rgba(24,22,36,0.28)');
        c.save(); c.translate(0, hop);
        if (dir === 'down') {
            box(c, -16, -72, 32, 44, 2, body, INK, 1.7); smooth(c, [-20, -70, -14, -78, 0, -80, 14, -78, 20, -70, 0, -72], dark, INK, 1.5); for (const d of [-1, 1]) { box(c, d * 9 - 4.4, -66, 8.8, 12, 1.4, '#ffe3a0', INK, 1.2); }
            box(c, -12, -54, 24, 32, 8, vgrad(c, -54, -22, shade(body, 1.3), shade(body, 0.8)), INK, 1.6); for (const y of [-46, -37]) line(c, [-11.6, y, 0, y + 1.6, 11.6, y], GOLD, 1.8);
            for (const d of [-1, 1]) box(c, d * 14 - 3, -24, 6, 17, 1.4, '#8d8b96', INK, 1.2);
            ell(c, 0, -22, 13, 13, dark, INK, 1.8); ell(c, 0, -22, 9.6, 9.6, '#57525e', INK, 1.1); ell(c, 0, -22, 13, 13, null, GOLD, 1.4); line(c, [-7, -22, 7, -22], '#8d8b96', 1.8); ell(c, 0, -22, 2, 2, GOLD, INK, 0.8);
            plume(c, 0, -62, t, 0, moving ? 1.1 : 0.6); smooth(c, [-5, -32, -4.4, -52, -7.4, -61, 7.4, -61, 4.4, -52, 5, -32], dark, INK, 1.6); line(c, [-7.4, -60.6, 7.4, -60.6], GOLD, 2.4);
            ell(c, 0, -37, 4.8, 4.8, LIGHT, INK, 1.4); ell(c, -1.2, -38.4, 1.4, 1.4, '#fff');
            box(c, -18, -12, 36, 6, 1.4, '#a8433a', INK, 1.5); for (const d of [-1, 1]) ell(c, d * 13, -9, 2.6, 2.6, '#8d8b96', INK, 1); poly(c, [-15, -6, 15, -6, 9, 3, -9, 3], '#a8433a', INK, 1.4); for (const x of [-7, -2.4, 2.4, 7]) line(c, [x, -5, x * 0.7, 2], INK, 1);
        } else {
            plume(c, 0, -88, t, 0, moving ? 1.1 : 0.6); smooth(c, [-5, -66, -4.4, -78, -7.4, -87, 7.4, -87, 4.4, -78, 5, -66], dark, INK, 1.6); line(c, [-7.4, -86.6, 7.4, -86.6], GOLD, 2.4);
            box(c, -17, -60, 34, 50, 2, shade(body, 0.5), INK, 1.7); someone(c, driver, 'up', 0, -20, 0.9, [-13, -58, 26, 36]);
            for (const d of [-1, 1]) box(c, d * 15 - 2.6, -60, 5.2, 50, 1, body, INK, 1.3); box(c, -17, -26, 34, 16, 1.4, body, INK, 1.6); box(c, -12, -23, 24, 10, 1, null, GOLD, 1.3);
            smooth(c, [-21, -56, -18, -68, 0, -73, 18, -68, 21, -56, 0, -60], dark, INK, 1.6); line(c, [-15, -66, 0, -70, 15, -66], 'rgba(255,255,255,0.22)', 1.6);
            box(c, -18, -11, 36, 6, 1.4, '#a8433a', INK, 1.5); for (const d of [-1, 1]) ell(c, d * 13, -8, 2.6, 2.6, '#8d8b96', INK, 1); box(c, -2.4, -9, 4.8, 9, 1, IRON, INK, 1.1);
        }
        c.restore();
    }
    function wagon(c, dir, turn, moving, people) {
        const color = Art.side ? '#35466e' : '#8f2f3a', cream = '#efe2c2', hop = moving ? Math.sin(turn * 2.4 + 1) * 0.6 : 0, inside = '#4a3230';
        if (dir === 'left' || dir === 'right') {
            ell(c, 0, -3, 34, 7, 'rgba(24,22,36,0.28)'); line(c, [26, -15, 38, -15], INK, 4.4); line(c, [26, -15, 38, -15], IRON, 2.2);
            c.save(); c.translate(0, hop); box(c, -30, -54, 60, 40, 3, inside, INK, 1.6);
            people.forEach((who, i) => someone(c, who, 'right', -20 + (i % 3) * 20 + (i > 2 ? 8 : 0), -21 - (i > 2 ? 3 : 0), 0.8, [-29, -56, 58, 28]));
            c.beginPath(); c.roundRect(-31, -55, 62, 41, 3); for (const x of [-27, -8, 11]) c.roundRect(x, -50, 16, 18, 2); c.fillStyle = color; c.fill('evenodd'); c.beginPath(); c.roundRect(-31, -55, 62, 41, 3); c.strokeStyle = INK; c.lineWidth = 1.7; c.stroke(); for (const x of [-27, -8, 11]) box(c, x, -50, 16, 18, 2, null, cream, 1.6);
            line(c, [-30, -28, 30, -28], cream, 2.2); line(c, [-30, -17.6, 30, -17.6], GOLD, 1.5); smooth(c, [-35, -53, -30, -60, 0, -62, 30, -60, 35, -53, 0, -56], '#57525e', INK, 1.6); for (const x of [-14, 14]) box(c, x - 3, -64, 6, 5, 1, GOLD, INK, 1); box(c, -30, -16, 60, 4, 1, '#3b3844', INK, 1.2); c.restore();
            for (const x of [-19, 19]) spoked(c, x, -10, 6, turn * 1.4, '#a4a9b5', 6);
            return;
        }
        ell(c, 0, -6, 20, 12, 'rgba(24,22,36,0.28)'); c.save(); c.translate(0, hop);
        box(c, -17, -46, 34, 36, 2, inside, INK, 1.6); people.slice(0, 2).forEach((who, i) => someone(c, who, dir, people.length > 1 ? -8 + i * 16 : 0, -17, 0.78, [-16, -46, 32, 27]));
        c.beginPath(); c.roundRect(-18, -46, 36, 36, 2); for (const x of [-14, 2]) c.roundRect(x, -41, 12, 16, 2); c.fillStyle = color; c.fill('evenodd'); c.beginPath(); c.roundRect(-18, -46, 36, 36, 2); c.strokeStyle = INK; c.lineWidth = 1.7; c.stroke(); for (const x of [-14, 2]) box(c, x, -41, 12, 16, 2, null, cream, 1.5); line(c, [-17, -21, 17, -21], cream, 2);
        smooth(c, [-22, -44, -20, -78, -10, -84, 10, -84, 20, -78, 22, -44, 0, -49], '#57525e', INK, 1.7); for (const x of [-11, 0, 11]) line(c, [x, -80, x * 1.1, -51], 'rgba(255,255,255,0.14)', 1.6); for (const y of [-60, -74]) box(c, -3.4, y - 4, 6.8, 7, 1, GOLD, INK, 1);
        box(c, -18, -12, 36, 6, 1.4, '#3b3844', INK, 1.4); for (const d of [-1, 1]) ell(c, d * 13, -9, 2.4, 2.4, '#8d8b96', INK, 1); if (dir === 'up') box(c, -2.4, -9, 4.8, 9, 1, IRON, INK, 1.1); c.restore();
    }

    function bicycle(c, t, moving, look) {
        const a = moving ? t * 0.9 : 0.6, pants = look && (look.outfit === 'dress' ? look.skin : look.pants) || '#46547a', boots = look && look.boots || '#574338';
        ell(c, 0, 0, 24, 4.4, 'rgba(24,22,36,0.26)');
        const foot = (k) => [1 + Math.cos(a + k) * 4.6, -11 + Math.sin(a + k) * 4.6];
        const leg = (k, dark) => { const [x, y] = foot(k), col = dark ? shade(pants, 0.78) : pants; limb(c, -4, -27, 4 + (x - 1) * 0.5, -19 + (y + 11) * 0.5, 4.2, col); limb(c, 4 + (x - 1) * 0.5, -19 + (y + 11) * 0.5, x, y - 1, 3.8, col); ell(c, x + 1.4, y, 3.8, 2.2, boots, INK, 1.1); };
        leg(Math.PI, true);
        for (const x of [-16, 17]) { ell(c, x, -10.4, 10, 10, null, INK, 3.6); ell(c, x, -10.4, 10, 10, null, '#76727e', 1.3); for (let i = 0; i < 8; i++) { const b = t * 0.7 + i * TAU / 8; line(c, [x, -10.4, x + Math.cos(b) * 9, -10.4 + Math.sin(b) * 9], 'rgba(220,224,232,0.85)', 0.7); } ell(c, x, -10.4, 1.7, 1.7, GOLD, INK, 0.8); }
        for (const [w, col] of [[4.4, INK], [2.4, '#b8443a']]) { line(c, [-16, -10.4, -5, -24, 11, -25, 1, -11, -16, -10.4], col, w); line(c, [-5, -24, 1, -11], col, w); line(c, [17, -10.4, 11, -25, 10, -31], col, w); }
        line(c, [8, -31.6, 14, -32.4], INK, 3.4); line(c, [8, -31.6, 14, -32.4], '#dfe3ea', 1.6); smooth(c, [-10, -26.6, -9, -29, -1, -28, 0, -26.4], '#6b4031', INK, 1.1); ell(c, 14.4, -26, 2.4, 2.4, LIGHT, INK, 0.9);
        const [x1, y1] = foot(0), [x2, y2] = foot(Math.PI); line(c, [x1, y1, x2, y2], INK, 2.8); ell(c, 1, -11, 3.6, 3.6, GOLD, INK, 1.1);
        leg(0, false);
    }

    function steamer(c, t, moving) {
        const y = Math.sin(t * 0.8) * 1.2, east = Art.side, hull = east ? '#33303c' : '#2f3f5a'; ell(c, 0, 6, 88, 14, 'rgba(18,40,56,0.35)'); c.translate(0, y);
        plume(c, 2, -104, t * 0.8, moving ? 54 : 6, 1.5);
        limb(c, 52, -20, 52, -92, 3, '#6b4c3f'); limb(c, -56, -20, -56, -84, 3, '#6b4c3f'); line(c, [82, -34, 52, -90, 2, -92, -56, -82, -82, -32], 'rgba(60,54,60,0.8)', 1.1);
        smooth(c, [52, -92, 62, -94, 72, -90, 71, -82, 62, -86, 52, -84], east ? '#efe5cc' : '#a8433a', INK, 1.2); if (east) ell(c, 62, -88, 2.4, 2.4, '#b8443a');
        box(c, -44, -44, 82, 26, 2, '#f3ead6', INK, 1.7); for (let x = -38; x < 34; x += 12) { if (Math.abs(x + 2) > 12) { ell(c, x + 3, -32, 3.8, 3.8, '#9fc4d0', INK, 1.2); ell(c, x + 2, -33, 1.2, 1.2, '#fff'); } } box(c, -48, -48, 90, 5, 1.4, east ? '#8f3a34' : '#8a5f40', INK, 1.4);
        box(c, 16, -64, 22, 17, 1.6, '#f3ead6', INK, 1.5); for (const x of [19, 28]) box(c, x, -60, 7, 7, 1, '#9fc4d0', INK, 1); box(c, 13, -67, 28, 4, 1, '#8a5f40', INK, 1.2);
        smooth(c, [-9, -48, -8, -104, 12, -104, 13, -48], '#33303c', INK, 1.8); poly(c, [-8.4, -92, 12.4, -92, 12.6, -78, -8.6, -78], '#c04a3c', INK, 1.2); line(c, [-8, -103, 12, -103], '#76727e', 2.4); line(c, [-4, -100, -4.6, -52], 'rgba(255,255,255,0.2)', 2.4);
        smooth(c, [-86, -34, -78, -20, 70, -20, 88, -40, 82, -4, 66, 9, -62, 10, -80, 0], hull, INK, 2); line(c, [-82, -22, 72, -22, 85, -34], '#efe2c2', 2.6); line(c, [-78, 3, 74, 2], '#a8433a', 4);
        for (let x = -76; x < 74; x += 14) line(c, [x, -21, x, -30], '#efe2c2', 1.4); line(c, [-80, -30, 74, -30], '#efe2c2', 1.5); for (const x of [-62, 46, 62]) ell(c, x, -11, 3, 3, '#9fc4d0', INK, 1.1);
        // The paddle wheel, in its box.
        const px = -20; ell(c, px, -6, 20, 19, '#4a3a38', INK, 2); for (let i = 0; i < 8; i++) { const a = (moving ? t * 2.6 : 0) + i * TAU / 8, x = px + Math.cos(a) * 15, yy = -6 + Math.sin(a) * 14; line(c, [px, -6, x, yy], '#c04a3c', 2); c.save(); c.translate(x, yy); c.rotate(a); box(c, -1.6, -4.6, 3.2, 9.2, 0.6, '#d9a24a', INK, 0.9); c.restore(); } ell(c, px, -6, 3, 3, GOLD, INK, 1);
        c.beginPath(); c.arc(px, -8, 22, Math.PI, 0); c.lineTo(px + 17, -8); c.arc(px, -8, 17, 0, Math.PI, true); c.closePath(); c.fillStyle = '#efe2c2'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke(); ell(c, px, -26, 2.4, 2.4, GOLD, INK, 0.8);
        if (moving) for (let i = 0; i < 6; i++) { const k = (t * 1.3 + i / 6) % 1; ell(c, px - 14 - k * 34, 8 + Math.sin(i * 2) * 3, 7 * (1 - k), 3 * (1 - k), 'rgba(236,248,250,0.8)'); }
        smooth(c, [-88, 11, -50, 7, 0, 10, 50, 7, 90, 10, 60, 14, -60, 14], 'rgba(190,226,232,0.5)');
    }
    Object.assign(Art.MOUNTS, { 11: bicycle, 13: steamer }); Object.assign(Art.SEAT, { 11: 18, 13: 40 });

    // =====================================================================
    // Effects
    // =====================================================================
    function whistle(c, k) { const p = []; for (let i = 0; i < 5; i++) p.push([14 + i * 6 * k, -56 - k * 26 - i * 5 * k, (4 + i) * (1 - k)]); cloud(c, p, '#cfcbd6', '#ffffff'); }
    function feed(c, k) { for (let i = 0; i < 10; i++) { const a = i * TAU / 10, r = 6 + (i % 3) * 5, x = Math.cos(a) * r, y = Math.sin(a) * r * 0.6; c.globalAlpha = 1 - k; if (i % 2) ell(c, x, y + 8 - Math.sin(k * Math.PI) * 14, 1.7, 1.5, '#efe9dd', INK, 0.6); else { const yy = y - k * 26; line(c, [x, yy + 4, x, yy - 4], '#8fe07a', 1.8); line(c, [x - 3, yy - 1, x, yy - 4, x + 3, yy - 1], '#8fe07a', 1.8); } c.globalAlpha = 1; } }

    // =====================================================================
    // Icons
    // =====================================================================
    Object.assign(ICONS, {
        175: (c) => { box(c, -14, 6, 28, 6, 1.4, '#8a5638', INK, 1.5); box(c, -13, -9, 14, 15, 2.4, '#3f6658', INK, 1.6); line(c, [-12, -3, 0, -3], GOLD, 1.6); box(c, -8, -15, 5, 7, 1, IRON, INK, 1.3); spoked(c, 7, -2, 7.6, 0.3, '#c04a3c', 6); line(c, [-4, 2, 5, -4], INK, 3.6); line(c, [-4, 2, 5, -4], '#dfe3ea', 1.6); },
        176: (c) => fit(c, 0.31, 13, () => factory(c, 0, false)),
        177: (c) => { c.save(); c.rotate(-0.5); c.scale(0.86, 0.86); rail(c, 3, false); c.restore(); },
        178: (c) => { c.save(); c.translate(-1, 13); c.scale(0.36, 0.36); locomotive(c, 'right', 0.2, 0.4, false, () => {}); c.restore(); },
        179: (c) => { c.save(); c.translate(0, 10); c.scale(0.175, 0.175); steamer(c, 0, false); c.restore(); },
        180: heldTool('rifle', 'steel'),
        181: (c) => { box(c, -9, -10, 18, 21, 2, '#b9bec9', INK, 1.7); ell(c, 0, -10, 9, 3, '#dfe3ea', INK, 1.4); box(c, -9, -5, 18, 11, 0.6, '#b8443a', INK, 1.1); ell(c, 0, 0.6, 4.6, 4, '#efc37a', INK, 1); line(c, [-5, -11, 3, -10.4], '#8d8b96', 1.2); },
        182: (c) => { c.save(); c.rotate(-0.75); box(c, -7, -4, 15, 8, 1.4, 'rgba(214,238,246,0.95)', INK, 1.5); box(c, -5, -2.6, 8, 5.2, 0.8, '#8fd08a'); line(c, [8, 0, 17, 0], INK, 2.8); line(c, [8, 0, 17, 0], '#dfe3ea', 1.2); line(c, [-7, 0, -13, 0], INK, 3.6); line(c, [-7, 0, -13, 0], '#a4a9b5', 1.8); line(c, [-13, -4, -13, 4], INK, 3.4); c.restore(); },
        183: (c) => { smooth(c, [-10, 12, -12, -2, -7, -9, 7, -9, 12, -2, 10, 12, 0, 13], '#cdb185', INK, 1.7); smooth(c, [-7, -8, -9, -13, 0, -11, 9, -13, 7, -8], '#b8996a', INK, 1.4); line(c, [-7, -8, 7, -8], '#8a5f40', 2); limb(c, 0, 8, 0, 1, 1.4, '#5f9150'); for (const d of [-1, 1]) smooth(c, [0, 2, d * 6, -3, d * 7, 1, d * 2, 4], '#7fb35c', INK, 1); },
        184: (c) => { c.save(); c.translate(0, 12); c.scale(0.52, 0.62); for (const x of [-16, 17]) { ell(c, x, -10.4, 10, 10, null, INK, 4); ell(c, x, -10.4, 10, 10, null, '#a4a9b5', 1.6); } for (const [w, col] of [[5, INK], [2.8, '#b8443a']]) { line(c, [-16, -10.4, -5, -24, 11, -25, 1, -11, -16, -10.4], col, w); line(c, [-5, -26, 1, -11], col, w); line(c, [17, -10.4, 11, -25, 10, -32, 15, -33], col, w); } smooth(c, [-11, -27, -9, -30, 0, -29, 1, -26.4], '#6b4031', INK, 1.4); ell(c, 1, -11, 3.6, 3.6, GOLD, INK, 1.2); c.restore(); },
        185: (c) => { c.save(); c.translate(0, 14); c.scale(0.36, 0.36); gasLamp(c, 0); gasFlame(c, 0); c.restore(); },
        186: (c) => { c.save(); c.translate(-1, 12); c.scale(0.58, 0.58); pump(c, 0); pumpWorks(c, 0.3); c.restore(); },
        187: (c) => { c.save(); c.translate(0, 14); c.scale(0.35, 0.35); telegraph(c, 0); c.restore(); },
        907: (c) => { c.save(); c.translate(0, 13); c.scale(0.075, 0.075); mansion(c, 11, 10, 0, 0, false); c.restore(); },
        908: (c) => { smooth(c, [-9, 12, -8, -6, -5, -13, 5, -13, 8, -6, 9, 12], BRICK[0], INK, 1.7); bricks(c, -7, -6, 14, 14, BRICK[0], 3); box(c, -5, 1, 10, 9, 1, '#ff9a3c', INK, 1.3); box(c, -2.6, 4, 5.2, 6, 0.8, '#ffe08a'); smooth(c, [-4, -13, -5, -16, 5, -16, 4, -13], '#ffb35c'); line(c, [9, 11, 15, 12], '#ff9a3c', 3); },
    });
    const NEW = { 100: 175, 101: 908, 102: 176, 103: 178, 104: 179, 105: 180, 106: 181, 107: 182, 108: 183, 109: 184, 110: 185, 111: 187, 112: 907, 113: 186 };
    Object.assign(Art.KNOW_ICON, NEW);
    for (const k of Object.keys(NEW)) ICONS[500 + Number(k)] = (c) => Art.book(c, '#7a3b34', NEW[k]);

    Object.assign(Art.kit, { bricks, cog, plume, someone }); // for motors.js
    Object.assign(Art, { folkLook, factory, factoryTurns, rail, gasLamp, gasFlame, pump, pumpWorks, telegraph, ticking, home, clanHome, inside, locomotive, wagon, whistle, feed });
})();
