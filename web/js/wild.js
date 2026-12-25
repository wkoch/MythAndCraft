// The first ages: what lies on the ground, fires, tents, creatures, boats and
// the icons of everything people learn to make. Adds to Art, from art.js.
(() => {
    'use strict';

    const { T, TAU, INK, rng, hash, ell, box, poly, smooth, line, limb, hoof, vgrad, shade, shadow, eye, leaf, fit, tool, heldTool, ingot, nugget, rock, ORES, ICONS, thatch, shoji, tatami } = Art.kit;

    // =====================================================================
    // Things to gather (origin: middle of the tile's bottom edge)
    // =====================================================================
    function pebbles(c, v) {
        const r = rng(v * 7 + 3);
        for (const [x, y, s] of [[-7, -8, 5], [5, -5, 6], [1, -14, 4.4], [9, -13, 3.4]]) {
            const a = x + r() * 3 - 1.5, b = y + r() * 2, w = s * (0.85 + r() * 0.3);
            ell(c, a + 1, b + w * 0.55, w, w * 0.4, 'rgba(24,22,36,0.25)');
            smooth(c, [a - w, b + w * 0.4, a - w * 0.8, b - w * 0.45, a, b - w * 0.75, a + w * 0.9, b - w * 0.4, a + w, b + w * 0.4, a, b + w * 0.65], ['#a29e9a', '#8f8b8c', '#b3aea6'][r() * 3 | 0], INK, 1.2);
            line(c, [a - w * 0.5, b - w * 0.25, a + w * 0.1, b - w * 0.45], 'rgba(255,255,255,0.5)', 1.2);
        }
    }
    function twigs(c, v) {
        const r = rng(v * 11 + 1);
        c.save(); c.scale(v % 2 ? -1 : 1, 1);
        for (const [x, y, a, l] of [[-1, -7, 0.25, 12], [1, -12, -0.5, 11], [2, -5, -0.12, 10]]) {
            c.save(); c.translate(x + r() * 2, y); c.rotate(a + r() * 0.2);
            limb(c, -l, 0, l, 0, 2, '#8d6a4a'); limb(c, l * 0.2, 0, l * 0.55, -4.6, 1.4, '#8d6a4a'); line(c, [-l + 2, -0.6, l - 3, -0.6], '#b08d66', 0.8);
            c.restore();
        }
        c.restore();
    }
    function blades(c, v, n, h, tones, seedy) {
        const r = rng(v * 13 + 5);
        ell(c, 0, -1, 13, 3.4, 'rgba(24,22,36,0.2)');
        for (let i = 0; i < n; i++) {
            const x = -12 + 24 * i / (n - 1) + r() * 2 - 1, lean = (x / 12) * 5 + r() * 4 - 2, H = h * (0.75 + r() * 0.4), y = -r() * 5;
            line(c, [x, y, x + lean * 0.3, y - H * 0.6, x + lean, y - H], INK, 2.6);
            line(c, [x, y, x + lean * 0.3, y - H * 0.6, x + lean, y - H], tones[i % tones.length], 1.6);
            if (seedy && i % 2 === 0) for (let k = 0; k < 4; k++) ell(c, x + lean + (k % 2 ? 1.3 : -1.3), y - H - 1 + k * 2.2, 1.5, 1.9, '#d6b257', '#8a6a2c', 0.6);
        }
    }
    function tallGrass(c, v) { blades(c, v, 13, 19, Art.season === 2 ? ['#b39a55', '#cdb56c', '#94803f'] : Art.season === 3 ? ['#a9ac96', '#c5c8b4', '#8c907c'] : ['#6f9a4a', '#8cb45e', '#567d3c'], false); }
    function wildGrain(c, v) { blades(c, v, 9, 18, ['#b9a04c', '#a08a3e', '#c9b464'], true); }
    function bush(c, v, bare) {
        const r = rng(v * 17 + 3), tone = Art.season === 3 ? ['#4d5f52', '#6b7d6c', '#8f9f8c'] : Art.season === 2 ? ['#6a5530', '#8f7440', '#b39a5a'] : ['#33522f', '#4a7340', '#6d9a55'];
        shadow(c, 14, 4.6, 1, -1);
        for (const [x, y, s] of [[-7, -8, 8], [7, -8, 8], [0, -14, 9]]) ell(c, x, y, s + 1.4, s + 1.2, INK);
        for (const [x, y, s] of [[-7, -8, 8], [7, -8, 8], [0, -14, 9]]) { ell(c, x, y, s, s * 0.95, tone[0]); ell(c, x - 1, y - 1.4, s * 0.8, s * 0.72, tone[1]); }
        for (let i = 0; i < 22; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 12; ell(c, Math.cos(a) * d, -11 + Math.sin(a) * d * 0.75, 2.4, 1.4, tone[1 + (r() * 2 | 0)], null, 0, r() * TAU); }
        if (!bare) for (const [x, y] of [[-9, -9], [-4, -15], [3, -11], [8, -12], [1, -18], [-3, -6], [9, -5], [5, -17]]) { ell(c, x, y, 2.1, 2.1, '#b5324a', INK, 0.8); ell(c, x - 0.6, y - 0.7, 0.6, 0.6, '#ffc9cf'); }
        if (Art.season === 3) smooth(c, [-9, -15, -4, -22, 5, -22, 10, -15, 3, -17], '#f2f5f5');
    }
    function flint(c, v) {
        c.save(); c.scale(v % 2 ? -1 : 1, 1);
        ell(c, 1, -3, 11, 3.4, 'rgba(24,22,36,0.28)');
        poly(c, [-10, -4, -7, -13, 1, -17, 8, -11, 10, -4, 2, -1.6], '#4c5560', INK, 1.5);
        poly(c, [-7, -12, 1, -16, 2, -8, -4, -6], '#7e8a96'); poly(c, [2, -15, 7.4, -10.6, 9, -5, 3, -8], '#626d79'); line(c, [-6, -11, 0.6, -15], '#c3ccd4', 1.2);
        poly(c, [5, -3, 9, -8, 13, -3, 9, -1], '#59636f', INK, 1.1);
        c.restore();
    }
    function clay(c, v) {
        smooth(c, [-13, -4, -9, -12, 0, -15, 10, -12, 13, -5, 6, -1, -6, -1], '#b4714c', INK, 1.5);
        smooth(c, [-9, -7, -5, -12, 3, -13, 8, -9, 1, -8], '#cf9068'); line(c, [-8, -4, -2, -5, 4, -3.4], '#8e5437', 1.2); ell(c, 7, -6, 2.4, 1.4, '#d9a07a');
    }
    function herb(c, v) {
        ell(c, 0, -1, 9, 2.6, 'rgba(24,22,36,0.2)');
        for (const [x, a, l] of [[-3, -0.7, 15], [3, 0.7, 15], [0, 0, 19], [-1, -1.15, 11], [1, 1.15, 11]]) leaf(c, x, -1, l, 3, a, a ? '#5f9a63' : '#79b277', '#cfe6b8');
        for (const [x, y] of [[-6, -15], [6, -15], [0, -21]]) { for (let k = 0; k < 5; k++) ell(c, x + Math.cos(k * TAU / 5) * 2, y + Math.sin(k * TAU / 5) * 1.8, 1.4, 1.3, '#e9e4ff', '#8d84b8', 0.5); ell(c, x, y, 1.2, 1.1, '#f1c64e'); }
    }
    function mushroom(c, x, y, k, col) {
        c.save(); c.translate(x, y); c.scale(k, k);
        smooth(c, [-2.4, 0, -2, -7, 2, -7, 2.6, 0, 0, 1], '#efe5cf', INK, 1.2);
        smooth(c, [-8, -6, -6, -12, 0, -15, 6, -12, 8, -6, 0, -4.6], col, INK, 1.3); for (const [a, b] of [[-3, -10], [2, -12], [4, -8]]) ell(c, a, b, 1.3, 1, '#f6ead2');
        c.restore();
    }
    function mushrooms(c, v) { ell(c, 0, -1, 11, 3, 'rgba(24,22,36,0.22)'); const col = v % 2 ? '#a9683f' : '#b5533f'; mushroom(c, -5, -3, 0.95, col); mushroom(c, 6, -1, 0.75, col); mushroom(c, 2, -7, 0.6, col); }

    // =====================================================================
    // Fire
    // =====================================================================
    function logs(c, dead) {
        const bark = dead ? '#4a4142' : '#80593c', end = dead ? '#7b7270' : '#d3a873';
        for (const [x, y, x1, y1] of [[-10, -6, 6, -13], [10, -6, -6, -13], [-9, -9, 9, -9]]) { limb(c, x, y, x1, y1, 4.2, bark); ell(c, x, y, 2.4, 2.5, end, INK, 1); }
    }
    function ringStones(c, R, n) {
        for (let i = 0; i < n; i++) {
            const a = i / n * TAU - Math.PI / 2, x = Math.cos(a) * R, y = -8 + Math.sin(a) * R * 0.55;
            smooth(c, [x - 3.6, y + 2, x - 3, y - 2, x, y - 3.2, x + 3, y - 2, x + 3.6, y + 2, x, y + 3], ['#8f8b8c', '#a5a09c', '#7d7a7d'][i % 3], INK, 1.1);
        }
    }
    function campfire(c, dead) {
        ell(c, 0, -7, 16, 8.4, dead ? 'rgba(60,54,56,0.55)' : 'rgba(40,24,22,0.6)');
        ringStones(c, 13.6, 10); if (dead) ell(c, 0, -7, 9, 4, '#8f8a88'); logs(c, dead);
    }
    // bonfire: the big fire in the middle of a camp, two tiles wide.
    function bonfire(c) {
        ell(c, 0, -10, 29, 14, 'rgba(40,24,22,0.6)');
        c.save(); c.translate(0, -4); ringStones(c, 25, 16); c.restore();
        c.save(); c.translate(0, -2); c.scale(1.7, 1.7); logs(c, false); c.restore();
    }
    // flame: k is its size, 1 for a campfire.
    function flame(c, t, k) {
        c.save(); c.scale(k, k); c.translate(0, -9);
        const w = (i, s) => Math.sin(t * 9 + i * 2.1) * s + Math.sin(t * 15.7 + i) * s * 0.5;
        const tongue = (x, h, r, col, i) => { c.beginPath(); c.moveTo(x - r, 0); c.quadraticCurveTo(x - r * 1.2, -h * 0.45, x + w(i, 2), -h - w(i + 3, 2)); c.quadraticCurveTo(x + r * 1.3, -h * 0.4, x + r, 0); c.quadraticCurveTo(x, 3.6, x - r, 0); c.closePath(); c.fillStyle = col; c.fill(); };
        c.globalAlpha = 0.95;
        tongue(-4.6, 13, 4.2, '#d9502a', 0); tongue(4.8, 15, 4.4, '#d9502a', 1); tongue(0, 24, 6.4, '#e2682c', 2);
        tongue(-3, 10, 3, '#f4a03a', 3); tongue(3.2, 11, 3.2, '#f4a03a', 4); tongue(0, 17, 4.4, '#f8b844', 5); tongue(0, 9.4, 2.8, '#fff0b0', 6);
        for (let i = 0; i < 4; i++) { const p = (t * 0.7 + i * 0.27) % 1; c.globalAlpha = 1 - p; ell(c, Math.sin(i * 3 + t * 2) * (4 + p * 8), -14 - p * 34, 1.1, 1.1, '#ffc45a'); }
        c.restore();
    }
    function smoke(c, t, y, k) {
        c.save();
        for (let i = 0; i < 4; i++) { const p = (t * 0.22 + i / 4) % 1; c.globalAlpha = (1 - p) * 0.22 * k; ell(c, Math.sin(p * 5 + i) * 6 + p * 12, y - p * 46, 4 + p * 9, 3.4 + p * 7, '#d9d6d6'); }
        c.restore();
    }
    // heldTorch: what a torch adds over the person holding it.
    function heldTorch(c, dir, t) {
        const x = { right: 6.5, left: -6.5, up: 10, down: -10, 'down-right': -7.6, 'up-right': 7.6, 'down-left': 7.6, 'up-left': -7.6 }[dir] || -10, lean = x > 0 ? 3 : -3;
        limb(c, x, -11, x + lean, -27, 2.4, '#7a5638'); smooth(c, [x + lean - 3, -25, x + lean - 3, -30, x + lean + 3, -30, x + lean + 3, -25], '#4a3a34', INK, 1);
        c.save(); c.translate(x + lean, -25); flame(c, t, 0.52); c.restore();
    }

    // =====================================================================
    // Things to work with
    // =====================================================================
    function kiln(c) {
        shadow(c, 16, 5, 1, 0);
        smooth(c, [-15, 1, -15, -14, -9, -27, 0, -31, 9, -27, 15, -14, 15, 1, 0, 2.4], '#b0765a', INK, 1.7);
        smooth(c, [-11, -12, -7, -24, 0, -28, 1, -21, -5, -12], '#cd9676'); for (const [x, y] of [[8, -20], [11, -9], [-11, -5], [5, -26]]) line(c, [x - 3, y, x + 2, y - 1.4], '#8a573f', 1.1);
        box(c, -4.4, -36, 8.8, 7, 2, '#97634a', INK, 1.4); ell(c, 0, -36, 4.4, 1.7, '#3a2a2a', INK, 1);
        c.beginPath(); c.moveTo(-6.6, 0); c.lineTo(-6.6, -7); c.quadraticCurveTo(-6, -13, 0, -13); c.quadraticCurveTo(6, -13, 6.6, -7); c.lineTo(6.6, 0); c.closePath(); c.fillStyle = '#2f2024'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke();
        ell(c, 0, -2.6, 5, 2.4, '#e8702c'); ell(c, 0, -2.2, 3, 1.4, '#ffc65a');
    }
    function furnace(c) {
        shadow(c, 16, 5, 1, 0);
        poly(c, [-15, 0, -13, -26, -8, -42, 8, -42, 13, -26, 15, 0], '#8b878b', INK, 1.7);
        for (const [x, y, w, h] of [[-11, -10, 9, 6], [2, -11, 10, 6], [-10, -22, 8, 7], [0, -23, 10, 7], [-7, -34, 7, 7], [1, -34, 6.4, 7]]) box(c, x, y, w, h, 2.4, (x + y) % 2 ? '#a5a1a2' : '#979397', 'rgba(43,39,48,0.55)', 0.9);
        box(c, -9, -45, 18, 5, 1.6, '#747076', INK, 1.4);
        c.beginPath(); c.moveTo(-6.4, 0); c.lineTo(-6.4, -7); c.quadraticCurveTo(0, -17, 6.4, -7); c.lineTo(6.4, 0); c.closePath(); c.fillStyle = '#2f2024'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke();
        ell(c, 0, -3, 5, 2.8, '#ee7a2c'); ell(c, 0, -2.6, 3, 1.7, '#ffe08a');
        limb(c, 12, -5, 20, -8, 4.4, '#7c5a44'); poly(c, [18, -13, 25, -14, 25, -3, 18, -4], '#9b6a42', INK, 1.2);
    }
    function scribeDesk(c) {
        shadow(c, 16, 5, 1, 0);
        for (const x of [-12, 12]) limb(c, x, -14, x, -1, 3, '#6b4a38');
        poly(c, [-16, -13, -12, -26, 12, -26, 16, -13], '#a4754c', INK, 1.6); box(c, -16, -14, 32, 4, 1, '#80573a', INK, 1.3);
        poly(c, [-8, -15, -6, -24, 5, -24, 6, -15], '#f3ead2', INK, 1); for (const y of [-22, -20, -18]) line(c, [-5, y, 3.6, y], '#7a7078', 0.8);
        box(c, 8.4, -20, 4.6, 4.4, 1.2, '#38343c', INK, 0.9); line(c, [10.8, -19, 14, -31], '#f4eedd', 2.2); line(c, [10.8, -19, 14, -31], INK, 0.6);
    }
    // stall: a small counter with an awning; sd: 0 West, 1 East.
    function stall(c, sd) {
        shadow(c, 17, 5, 1, 0);
        for (const x of [-14, 14]) limb(c, x, -44, x, -1, 2.4, '#7a573f');
        box(c, -16, -17, 32, 16, 1.4, '#a4754c', INK, 1.5); for (const x of [-8, 0, 8]) line(c, [x, -13, x, -2], '#80573a', 1.1); box(c, -17, -20, 34, 5, 1.4, '#c39561', INK, 1.3);
        for (const [x, col] of [[-9, '#c8593f'], [-5, '#d98a3a'], [1, '#8aa552'], [5, '#8aa552'], [10, '#cda85a']]) ell(c, x, -21.6, 3, 2.6, col, INK, 0.9);
        const a = sd ? '#33466e' : '#b5493c', b = '#f0e7d2';
        poly(c, [-17, -38, -13, -52, 13, -52, 17, -38], b, INK, 1.5);
        if (sd) { poly(c, [-17, -38, -13, -52, 13, -52, 17, -38], a, INK, 1.5); ell(c, 0, -45, 4, 4, null, b, 1.6); }
        else for (const i of [-3, -1, 1]) poly(c, [i * 5.6 + 1, -38, i * 4.3 + 1, -52, i * 4.3 + 5.6, -52, i * 5.6 + 6.4, -38], a);
        for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(-13.6 + i * 6.8, -38, 3.4, 0, Math.PI); c.fillStyle = i % 2 ? b : a; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.1; c.stroke(); }
    }
    // bundle: what someone dropped when their energy ran out.
    function bundle(c) {
        shadow(c, 13, 4.4, 1, -1);
        smooth(c, [-12, -2, -12, -11, -5, -17, 5, -17, 12, -11, 12, -2, 0, 0.6], '#a5825c', INK, 1.6); smooth(c, [-8, -6, -7, -12, -2, -14, -3, -7], '#c3a27a');
        smooth(c, [-6, -21, -2, -16, 2, -16, 6, -21, 2, -20, 0, -23, -2, -20], '#a5825c', INK, 1.3); line(c, [-4.6, -16, 0, -14.6, 4.6, -16], '#5f4030', 2.4);
    }

    // =====================================================================
    // Homes (origin: middle of the footprint's bottom edge). sd: 0 West, 1 East
    // =====================================================================
    // tent: poles and hides. w: width in tiles.
    function tent(c, w, h, v, sd, lit) {
        const X = w * 16 - 5, top = -h * T - 4, r = rng(v * 5 + sd * 71 + 9), hide = [['#b48d64', '#8e6a49', '#cfae86'], ['#a9835f', '#83603f', '#c8a67e'], ['#bf9c72', '#967350', '#dcc09a']][v % 3];
        c.fillStyle = 'rgba(24,22,36,0.24)'; c.beginPath(); c.ellipse(3, -6, X + 6, 14, 0, 0, TAU); c.fill();
        for (const [a, b] of [[-X * 0.5, 9], [X * 0.5, -9], [-X * 0.16, 3], [X * 0.2, -4]]) limb(c, a * 0.2, top + 26, b, top - 9, 2.6, '#7d5b40');
        smooth(c, [-X - 3, -3, -X * 0.72, -h * 14, -7, top + 6, 7, top + 6, X * 0.72, -h * 14, X + 3, -3, X * 0.5, 3, -X * 0.5, 3], vgrad(c, top, 0, hide[2], hide[0]), INK, 1.9);
        c.save(); c.beginPath(); c.moveTo(-X, 0); c.quadraticCurveTo(-X * 0.6, -h * 20, 0, top); c.quadraticCurveTo(X * 0.6, -h * 20, X, 0); c.closePath(); c.clip();
        // Seams between the hides.
        for (const k of [-0.62, 0.62]) { line(c, [0, top, k * X * 0.42, -h * 18, k * X, 0], hide[1], 1.6); for (let i = 1; i < 9; i++) { const y = top * (1 - i / 9), x = k * X * (i / 9); line(c, [x - 3, y, x + 3, y - 1], hide[1], 1.1); } }
        for (let i = 0; i < 9; i++) ell(c, (r() - 0.5) * X * 1.5, -r() * h * 24, 5 + r() * 8, 3 + r() * 4, i % 2 ? 'rgba(255,240,214,0.2)' : 'rgba(90,58,38,0.16)');
        // Painted signs: hands and animals in the West, waves and a sun in the East.
        if (sd) { for (let x = -X; x < X; x += 13) { c.beginPath(); c.arc(x, -14, 6.4, Math.PI, TAU); c.strokeStyle = '#8e3a30'; c.lineWidth = 1.8; c.stroke(); } ell(c, -X * 0.42, -36, 5.4, 5.4, '#a8402f'); }
        else { for (let x = -X; x < X; x += 11) poly(c, [x, -9, x + 5.5, -18, x + 11, -9], null, '#8e3a30', 1.8); line(c, [-X * 0.55, -30, -X * 0.36, -35, -X * 0.24, -30], '#8e3a30', 2); for (const x of [-X * 0.52, -X * 0.3]) line(c, [x, -30, x, -25], '#8e3a30', 1.6); }
        c.restore();
        // The way in.
        c.beginPath(); c.moveTo(-13, 1); c.quadraticCurveTo(-8, -24, 0, -46); c.quadraticCurveTo(8, -24, 13, 1); c.closePath(); c.fillStyle = lit ? '#e39a4a' : '#33262a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke();
        smooth(c, [1, -45, 9, -26, 15, 0, 20, -3, 14, -26, 5, -42], hide[2], INK, 1.3);
        for (const d of [-1, 1]) { line(c, [d * (X - 2), -8, d * (X + 9), 2], '#6b4e39', 1.4); limb(c, d * (X + 9), 3, d * (X + 8), -3, 1.6, '#7d5b40'); }
        if (Art.season === 3) smooth(c, [-X * 0.44, -h * 17, -8, top + 8, 7, top + 7, X * 0.4, -h * 18, X * 0.1, -h * 20, -X * 0.15, -h * 17], 'rgba(243,247,249,0.93)', '#b8c4cc', 0.9);
    }
    // hut: clay walls under thatch.
    function hut(c, w, h, v, sd, lit) {
        const X = w * 16 - 3, top = -h * T - 2, eave = -38, r = rng(v * 9 + 4);
        c.fillStyle = 'rgba(24,22,36,0.22)'; c.fillRect(-X + 4, -4, X * 2, 9);
        const wall = sd ? ['#dcccaa', '#b9a380'] : ['#d2ab7c', '#a97f58'];
        smooth(c, [-X + 5, 1, -X + 4, eave - 8, -X * 0.3, eave - 12, X * 0.3, eave - 12, X - 4, eave - 8, X - 5, 1, X * 0.3, 1, -X * 0.3, 1], vgrad(c, eave, 0, wall[0], wall[1]), INK, 1.6);
        for (let i = 0; i < 12; i++) { const x = (r() - 0.5) * X * 1.7, y = -4 - r() * 26; line(c, [x - 4, y, x + 3, y - 1], 'rgba(96,66,44,0.35)', 1.1); }
        for (const x of [-X + 7, -22, 22, X - 7]) limb(c, x, eave, x, -1, 3.8, '#7d5b40');
        for (const d of [-1, 1]) { const x = d * (X * 0.6 + 6); if (sd) shoji(c, x, -13, 22, 17, lit); else { box(c, x - 9, -29, 18, 15, 2, lit ? '#ffcf7a' : '#3a2c2c', INK, 1.4); for (const k of [-4, 0, 4]) line(c, [x + k, -28, x + k, -15], '#7d5b40', 1.8); } }
        c.beginPath(); c.moveTo(-12, 1); c.lineTo(-12, -30); c.quadraticCurveTo(0, -38, 12, -30); c.lineTo(12, 1); c.closePath(); c.fillStyle = lit ? '#e39a4a' : '#33262a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke();
        smooth(c, [-12, -31, 0, -36, 12, -31, 11, -17, 6, -20, 0, -16, -6, -20, -11, -17], sd ? '#8e3f36' : '#b48d64', INK, 1.3);
        thatch(c, X + 10, X * 0.4, top, eave, v);
    }
    const homeStyle = (level, sd) => (level > 3 ? (sd ? 1 : 0) : sd ? 0 : 3);
    // home draws the outside of a home by its level, 1 to 4.
    function home(c, level, w, h, v, sd, lit) {
        if (level <= 1) return tent(c, w, h, v, sd, lit);
        if (level === 2) return hut(c, w, h, v, sd, lit);
        const style = level > 3 ? homeStyle(4, sd) + (v % 2 ? 4 : 0) : homeStyle(3, sd);
        (sd ? Art : West).house(c, w, h, style, lit);
    }
    // inside is the same home with its roof off, in two parts: the back is
    // drawn behind whoever is there and the front before them.
    function inside(c, level, w, h, v, sd, front) {
        if (level > 2) return (sd ? Art : West).room(c, w, h, level > 3 ? homeStyle(4, sd) + (v % 2 ? 4 : 0) : homeStyle(3, sd), front);
        const X = w * 16, H = h * T;
        if (level <= 1) {
            if (front) { for (const d of [-1, 1]) smooth(c, [d * 15, 0, d * 20, -22, d * X * 0.86, -30, d * (X + 2), -4, d * X * 0.8, 3], '#a9835f', INK, 1.6); return; }
            smooth(c, [-X - 2, 0, -X, -H * 0.6, -X * 0.6, -H - 16, 0, -H - 30, X * 0.6, -H - 16, X, -H * 0.6, X + 2, 0], '#83603f', INK, 1.8);
            smooth(c, [-X + 7, -4, -X + 9, -H * 0.55, -X * 0.5, -H - 4, 0, -H - 16, X * 0.5, -H - 4, X - 9, -H * 0.55, X - 7, -4], '#b8946c');
            smooth(c, [-X + 14, -5, -X + 14, -H * 0.45, 0, -H * 0.72, X - 14, -H * 0.45, X - 14, -5], '#8c6d54', 'rgba(43,39,48,0.5)', 1);
            for (const x of [-X * 0.6, 0, X * 0.6]) limb(c, x, -H * 0.5, x * 0.3, -H - 22, 2.6, '#6b4c36');
            return;
        }
        const beam = (x, y, bw, bh) => box(c, x, y, bw, bh, 3, '#80583d', INK, 1.4), wall = sd ? '#d3c29f' : '#c39a6e';
        if (front) { for (const d of [-1, 1]) { box(c, d > 0 ? 16 : -X, -27, X - 16, 27, 3, wall, INK, 1.4); beam(d > 0 ? 14 : -20, -30, 6, 30); } return; }
        if (sd) tatami(c, -X + T, -H + T, X - T, -T);
        else { c.fillStyle = '#94755a'; c.fillRect(-X + T, -H + T, X * 2 - T * 2, H - T * 2); for (let i = 0; i < 40; i++) { const x = -X + T + hash(i, v, 5) * (X * 2 - T * 2 - 8), y = -H + T + hash(i, v, 6) * (H - T * 2); line(c, [x, y, x + 6, y + 1], i % 2 ? '#ab8b6c' : '#7d614a', 1.2); } }
        box(c, -X, -H - 20, X * 2, 52, 3, vgrad(c, -H - 18, -H + 32, wall, shade(wall, 0.84)), INK, 1.5);
        for (const x of [-X * 0.4, X * 0.36]) beam(x, -H - 18, 5, 48);
        for (let i = 0; i < 3; i++) { const x = -20 + i * 12; line(c, [x, -H - 8, x, -H + 6], '#6b4e39', 1); if (i % 2) smooth(c, [x - 4, -H + 4, x + 4, -H + 4, x + 3, -H + 14, x - 3, -H + 14], '#a65f42', INK, 1); else for (const a of [-0.3, 0, 0.3]) leaf(c, x, -H + 14, 10, 2, a, '#8a9a58'); }
        for (const d of [-1, 1]) box(c, d > 0 ? X - T : -X, -H - 14, T, H - 14, 3, wall, INK, 1.4);
        beam(-X, -H - 22, X * 2, 8);
    }
    // clanHome: where the people of a camp live, by the clan's era.
    function clanHome(c, era, v, sd, lit) {
        if (era <= 1) return tent(c, 5, 4, v, sd, lit);
        if (era === 2) return hut(c, 5, 4, v, sd, lit);
        (sd ? Art : West).house(c, 5, 4, v, lit);
    }

    // =====================================================================
    // Creatures (facing right). t is a running phase.
    // =====================================================================
    const legs = (c, list, t, moving, y, reach, w, dark, light, nail) => { const s = moving ? Math.sin(t) : 0; for (const [x, k, back] of list) { const col = back ? dark : light, f = x + s * k * reach, u = hoof(t, moving, k); limb(c, x, y, f, -2.6 - u, w, col); if (nail) box(c, f - w * 0.55, -3.2 - u, w * 1.15, 3.2, 1, nail, INK, 0.9); else ell(c, f + 0.8, -1.6 - u, w * 0.7, 1.7, col, INK, 0.9); } };
    function rabbit(c, t, moving) {
        const hop = moving ? Math.abs(Math.sin(t)) * 5 : 0, f = '#b39674', hi = '#e6d8c0';
        shadow(c, 8, 2.6, 0, 0); c.translate(0, -hop);
        ell(c, -7.6, -6, 2.6, 2.4, '#f6f0e4', INK, 1); ell(c, -3, -2, 4.6, 2, f, INK, 1); ell(c, 5, -1.6, 2.6, 1.5, f, INK, 0.9);
        smooth(c, [-8, -4, -6, -11, 0, -12, 6, -8, 5, -2, -3, -1.6], f, INK, 1.3); ell(c, 0, -4, 3.6, 1.8, hi);
        for (const [x, a] of [[4.6, -0.35], [7, 0.02]]) { c.save(); c.translate(x, -12); c.rotate(a - hop * 0.05); ell(c, 0, -5, 2, 5.6, f, INK, 1.1); ell(c, 0.2, -5, 0.9, 3.8, '#dba79a'); c.restore(); }
        smooth(c, [2.4, -9, 5, -14, 9.4, -13, 12, -9, 9, -6, 4, -6], f, INK, 1.3); ell(c, 11.4, -9.4, 1, 0.8, '#5b3b3c'); eye(c, 7.8, -10.6, 1.05); ell(c, 8.4, -7.6, 1.8, 1, hi);
    }
    function deer(c, t, moving) {
        const f = '#b27a4c', lo = '#8c5c3a', hi = '#ecdcc2';
        shadow(c, 18, 4.6, 0, 0);
        legs(c, [[-9, -1, 1], [8, 1, 1], [-12, 1, 0], [5, -1, 0]], t, moving, -15, 6, 3, lo, f, '#4a3630');
        poly(c, [-15, -26, -20, -27, -17, -20], hi, INK, 1.1);
        smooth(c, [-16, -24, -8, -28, 6, -28, 12, -23, 9, -14, -4, -13, -14, -16], f, INK, 1.5); smooth(c, [-10, -15, 0, -17, 8, -16, 2, -13.4], hi);
        for (const [x, y] of [[-10, -23], [-5, -25], [0, -23], [-8, -19.6], [4, -25]]) ell(c, x, y, 1.1, 1, hi);
        smooth(c, [6, -26, 11, -38, 17, -39, 14, -24, 10, -19], f, INK, 1.4); box(c, 5, -25, 7, 8, 3, f);
        for (const [d, col] of [[-3, '#8d7355'], [2, '#a98c68']]) { line(c, [13 + d, -42, 9 + d, -50, 13 + d, -58], INK, 3); line(c, [13 + d, -42, 9 + d, -50, 13 + d, -58], col, 1.6); for (const [a, b, e, g] of [[10.6, -48, 5, -52], [10.8, -52, 16, -55]]) { line(c, [a + d, b, e + d, g], INK, 2.6); line(c, [a + d, b, e + d, g], col, 1.3); } }
        ell(c, 9.6, -41, 3.8, 1.9, lo, INK, 1, -0.4);
        smooth(c, [11, -42, 17, -44, 25, -37, 24, -33.6, 15, -34, 11, -37], f, INK, 1.4); ell(c, 24, -36, 1.4, 1.2, INK); ell(c, 20, -34.6, 3, 1.2, hi); eye(c, 17, -39.4, 1.3);
    }
    function mammoth(c, t, moving) {
        const s = moving ? Math.sin(t * 0.7) : 0, f = '#7c5a46', lo = '#5c4236', hi = '#a07a5e', sway = Math.sin(t * 0.4) * 2;
        shadow(c, 40, 9, 0, 0);
        for (const [x, k, col] of [[-17, -1, lo], [15, 1, lo], [-25, 1, f], [7, -1, f]]) { const u = hoof(t * 0.7, moving, k); limb(c, x, -22, x + s * k * 5, -5 - u, 12, col); ell(c, x + s * k * 5, -3.4 - u, 8, 3.8, col, INK, 1.3); for (const d of [-3, 0, 3]) ell(c, x + s * k * 5 + d + 1, -1.8 - u, 1.2, 0.9, '#e6d8bc'); }
        line(c, [-36, -42, -44, -34, -41, -22], INK, 5); line(c, [-36, -42, -44, -34, -41, -22], f, 2.8);
        smooth(c, [-37, -44, -26, -62, -6, -66, 10, -62, 20, -46, 16, -22, -6, -17, -30, -20], f, INK, 1.9);
        smooth(c, [-28, -52, -14, -61, 4, -60, -4, -53, -20, -47], hi);
        for (let i = 0; i < 15; i++) { const x = -32 + i * 3.4; line(c, [x, -26, x - 1.5, -19, x + 0.5, -13 - (i % 3) * 2], INK, 3.6); line(c, [x, -26, x - 1.5, -19, x + 0.5, -13 - (i % 3) * 2], i % 2 ? f : lo, 2.4); }
        c.save(); c.translate(18, -52); c.rotate(sway * 0.02);
        line(c, [14, 0, 26, 14, 20 + sway, 34], INK, 11); line(c, [14, 0, 26, 14, 20 + sway, 34], f, 8.4); for (const [x, y] of [[21, 10], [23, 17], [22, 24]]) line(c, [x - 3, y, x + 3.6, y - 1], lo, 1.1);
        smooth(c, [-12, -12, -4, -26, 10, -26, 20, -12, 18, 6, 4, 12, -10, 6], f, INK, 1.9); smooth(c, [-4, -22, 0, -31, 9, -30, 12, -22, 4, -20], lo, INK, 1.4); smooth(c, [2, -16, 8, -20, 15, -12, 12, -4, 6, -8], hi);
        smooth(c, [-14, -8, -5, -13, 1, -5, -3, 8, -12, 7], lo, INK, 1.5);
        for (const [col, w] of [[INK, 7], ['#f2e8d2', 4.6]]) { c.beginPath(); c.moveTo(12, 6); c.bezierCurveTo(14, 26, 34, 30, 40, 10); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
        eye(c, 11.4, -8, 1.7); line(c, [8, -12.4, 14.6, -11.4], INK, 1.7);
        c.restore();
    }
    function cat(c, t, moving, f, lo, hi, mark, sabre) {
        const tail = Math.sin(t * 0.4) * 3;
        shadow(c, 23, 5.4, 0, 0);
        legs(c, [[-11, -1, 1], [11, 1, 1], [-15, 1, 0], [7, -1, 0]], t, moving, -12, 7, 5, lo, f);
        if (sabre) { line(c, [-19, -21, -25, -23, -27, -18], INK, 6); line(c, [-19, -21, -25, -23, -27, -18], f, 3.6); }
        else { line(c, [-19, -20, -32, -16, -33, -30 + tail], INK, 5.6); line(c, [-19, -20, -32, -16, -33, -30 + tail], f, 3.4); for (const [x, y] of [[-26, -18], [-31, -20], [-33, -26 + tail * 0.6]]) line(c, [x - 2, y, x + 2, y + 1], mark, 1.8); }
        smooth(c, [-21, -22, -8, -25, 8, -28, 17, -24, 15, -10, 2, -9, -8, -8, -20, -11], f, INK, 1.6); smooth(c, [-13, -11, 0, -13, 12, -12, 5, -9, -4, -8.6], hi);
        if (sabre) for (const [x, y] of [[-12, -20], [-5, -22], [1, -18], [-9, -15], [7, -23], [-15, -16]]) ell(c, x, y, 2.4, 1.6, mark);
        else for (const x of [-15, -10, -5, 0, 5]) line(c, [x, -24.6 - (x + 15) * 0.13, x + 2.6, -19, x + 0.6, -14], mark, 2);
        poly(c, [10, -34, 11, -41, 16, -37], f, INK, 1.2); poly(c, [19, -37, 23, -41, 25, -34], f, INK, 1.2);
        smooth(c, [8, -31, 15, -38, 25, -35, 31, -27, 29, -20, 17, -17, 8, -22], f, INK, 1.6); smooth(c, [19, -25, 27, -27.4, 31.4, -24, 28, -19.4, 20, -19], hi, INK, 0.9);
        poly(c, [27.4, -28, 31.8, -27.4, 29.8, -25], '#c1655c', INK, 0.8);
        if (!sabre) { for (const [a, b, d, e] of [[15, -36, 16, -32], [19, -37, 19, -32.4], [10, -28, 14, -27], [10, -24, 14, -24]]) line(c, [a, b, d, e], mark, 1.6); }
        smooth(c, [21, -21, 29, -22, 27, -16.6, 22, -16.4], '#8e2a30', INK, 0.9);
        const L = sabre ? 9 : 3.4; for (const x of [22.6, 27.4]) poly(c, [x - 1.3, -21.8, x + 0.2, -21.8 + L, x + 1.4, -21.8], '#fdf6e4', INK, 0.8);
        ell(c, 21, -30, 2.3, 1.9, '#f2c94c', INK, 0.9); ell(c, 21.6, -30, 0.7, 1.5, '#33262b'); line(c, [17.4, -33.4, 24, -32], INK, 1.6);
    }
    const sabertooth = (c, t, m) => cat(c, t, m, '#c49a62', '#9c7648', '#eedcba', '#8f6a42', true);
    const tiger = (c, t, m) => cat(c, t, m, '#dd8d3e', '#b56c2c', '#f7ecd6', '#3a2a2c', false);
    function aurochs(c, t, moving) {
        const f = '#5b4238', lo = '#432f2a', hi = '#80604e';
        shadow(c, 24, 6, 0, 0);
        legs(c, [[-12, -1, 1], [11, 1, 1], [-16, 1, 0], [7, -1, 0]], t, moving, -13, 5, 5, lo, f, '#2e2424');
        line(c, [-20, -29, -26, -22, -24, -11], INK, 3); line(c, [-20, -29, -26, -22, -24, -11], f, 1.4); ell(c, -24, -10, 2, 3, lo, INK, 0.9);
        smooth(c, [-21, -29, -8, -32, 4, -36, 15, -34, 18, -20, 11, -11, -8, -10, -20, -14], f, INK, 1.7); smooth(c, [-15, -28, -4, -31, 8, -33, 0, -27], hi); line(c, [-17, -29.4, -4, -31.6, 8, -34.6], '#a98668', 1.6);
        c.translate(19, -29); 
        for (const [col, w] of [[INK, 5], ['#efe4c8', 3]]) { line(c, [-2, -7, -8, -14, -1, -19], col, w); line(c, [7, -7, 15, -13, 9, -20], col, w); }
        ell(c, -7, -3, 4.6, 2.2, lo, INK, 1.1, 0.4);
        smooth(c, [-6, -8, 2, -10, 10, -7, 12, 2, 9, 9, 2, 9, -4, 2], f, INK, 1.6); smooth(c, [-3, -10, 2, -12, 8, -9, 3, -5], hi, INK, 0.9); ell(c, 7, 6.4, 5, 3.8, '#c9b49c', INK, 1.2); for (const x of [5.4, 9]) ell(c, x, 6, 0.8, 1, INK); eye(c, 5, -2, 1.4);
    }
    function wildHorse(c, t, moving) {
        const body = '#b8956a', lo = '#8f6f4c', mane = '#3f3230';
        shadow(c, 21, 5.6, 0, 0);
        legs(c, [[-11, -1, 1], [10, 1, 1], [-14, 1, 0], [7, -1, 0]], t, moving, -14, 6, 4.2, lo, body, mane);
        smooth(c, [-18, -27, -25, -22, -24, -8, -20, -11, -18, -20], mane, INK, 1.3);
        smooth(c, [-20, -28, -6, -28, 10, -29, 16, -22, 10, -11, -8, -11, -19, -14], body, INK, 1.5); smooth(c, [-10, -12, 0, -15, 9, -14, 3, -11.4], '#dcc6a2'); line(c, [-17, -28.4, -4, -28.6, 8, -29.4], mane, 2);
        smooth(c, [6, -28, 12, -41, 19, -44, 28, -35, 25, -31, 18, -32, 15, -18, 9, -18], body, INK, 1.5); box(c, 5, -27, 9, 10, 4, body); smooth(c, [21, -35, 28, -36, 26, -31, 21, -32], '#dcc6a2');
        poly(c, [4, -29, 5, -36, 9, -37, 9, -43, 14, -43, 17, -49, 19, -43, 13, -36, 9, -26], mane, INK, 1.2); poly(c, [16, -43, 18, -49, 21, -42], body, INK, 1.1); eye(c, 20, -38, 1.35); ell(c, 25.6, -33.6, 0.8, 0.8, mane);
    }
    function fowl(c, t, moving) {
        const s = moving ? Math.sin(t) : 0;
        shadow(c, 9, 3, 0, 0);
        for (const k of [-1, 1]) line(c, [k + s * 2 * k, -5, k + s * 2.6 * k, -0.6, k + 2.6 + s * 2.6 * k, -0.6], '#c98a3a', 1.5);
        for (const [a, col] of [[-1.5, '#24594f'], [-1.15, '#2f6f5f'], [-0.85, '#1f4a4a']]) { c.save(); c.translate(-8, -12); c.rotate(a); smooth(c, [0, 2, -3, -8, 2, -15, 5, -8, 3, 1], col, INK, 1.1); c.restore(); }
        smooth(c, [-12, -13, -6, -14, 3, -14, 8, -10, 6, -3, -5, -3, -11, -7], '#9b4a2c', INK, 1.4); smooth(c, [-6, -11, 1, -11.5, 2, -7, -4, -5.4, -8, -8], '#c98a3a', '#7a3a24', 0.9);
        smooth(c, [1, -8, 2, -18, 6, -21, 10, -18, 9, -8, 5, -6], '#dd9a3c', INK, 1.3);
        for (const [x, y] of [[4, -21.6], [6.6, -22.8], [9, -21]]) ell(c, x, y, 1.8, 2, '#d0402f', INK, 0.8);
        poly(c, [10, -18, 14.6, -16.6, 10, -15.2], '#e0c070', INK, 0.9); ell(c, 9.6, -13.6, 1.5, 2.2, '#d0402f'); eye(c, 7.6, -17.6, 1.05);
    }
    Object.assign(Art.MOBS, { 13: rabbit, 14: deer, 15: mammoth, 16: sabertooth, 17: tiger, 18: aurochs, 19: wildHorse, 20: fowl });
    Object.assign(Art.MOB_TOP, { 13: 26, 14: 62, 15: 88, 16: 45, 17: 45, 18: 52, 19: 52, 20: 28 });

    // =====================================================================
    // On the water
    // =====================================================================
    function raft(c, t) {
        const y = Math.sin(t * 0.8) * 1.1;
        ell(c, 0, 1, 27, 9, 'rgba(18,40,56,0.35)'); c.translate(0, y);
        for (let i = 0; i < 5; i++) { const b = -9 + i * 4; limb(c, -22, b, 22, b, 4, i % 2 ? '#9a734e' : '#ab845c'); ell(c, 22.6, b, 1.8, 2.2, '#dcb988', INK, 0.8); }
        for (const x of [-14, 13]) line(c, [x, -11, x, 9], '#d9c49a', 2.2);
        line(c, [-20, -2, -33, 8], INK, 3.4); line(c, [-20, -2, -33, 8], '#8a6242', 1.8);
    }
    function boat(c, t) {
        const y = Math.sin(t * 0.8) * 1.4, sail = Art.side ? ['#b5493c', '#8c342c'] : ['#efe5cc', '#b5493c'];
        ell(c, 0, 3, 40, 10, 'rgba(18,40,56,0.35)'); c.translate(0, y);
        limb(c, -6, -8, -6, -72, 3, '#7d5b40');
        smooth(c, [-6, -70, 16, -64, 23, -42, 18, -22, -6, -20, -1, -44], sail[0], INK, 1.6);
        if (Art.side) for (const k of [-58, -48, -38, -29]) line(c, [-4, k, 21, k + 3], sail[1], 1.6); else for (const k of [-59, -43, -28]) line(c, [-3, k, 9, k + 1, 20, k + 5], sail[1], 5);
        line(c, [-6, -70, 23, -62], INK, 3); line(c, [-6, -70, 23, -62], '#9a734e', 1.6);
        smooth(c, [-37, -20, -30, -10, -10, -7, 14, -7, 31, -11, 39, -24, 35, -4, 20, 7, -18, 7, -33, -2], '#8c6242', INK, 1.8);
        line(c, [-32, -7, -10, -2, 14, -2, 33, -8], '#b98a5e', 2); line(c, [-28, 0, -8, 3.4, 14, 3.4, 28, -1], '#6b4832', 1.3);
        if (!Art.side) { smooth(c, [36, -22, 40, -33, 46, -34, 47, -29, 42, -28, 40, -20], '#8c6242', INK, 1.4); ell(c, 43.6, -31.6, 0.9, 0.9, INK); }
    }
    Object.assign(Art.MOUNTS, { 4: raft, 5: boat }); Object.assign(Art.SEAT, { 4: 2, 5: 5 });
    delete Art.MOUNTS[2]; delete Art.MOUNTS[3];

    // arrow in flight, its tip at the origin and pointing along +x.
    function arrow(c) { line(c, [-20, 0, -2, 0], INK, 2.6); line(c, [-20, 0, -2, 0], '#b98a5e', 1.4); poly(c, [-5, -2.6, 2, 0, -5, 2.6], '#7e8a96', INK, 0.9); for (const d of [-1, 1]) poly(c, [-20, 0, -23, d * 3.4, -17, d * 3, -14, 0], '#f0e7d2', INK, 0.8); }

    // =====================================================================
    // Icons, in a 32×32 box centered on the origin
    // =====================================================================
    const at = (k, dy, fn) => (c) => fit(c, k, dy, () => fn(c));
    const ORE_TIN = ['#8e9aa8', '#c3ced8', '#f0f6fa'], BRONZE = ['#9a7030', '#d2a850', '#f6dd98'];
    ORES[88] = ORE_TIN; ORES[99] = BRONZE;
    function jar(c, col, hi) { smooth(c, [-6, -10, 6, -10, 11, -1, 8, 11, -8, 11, -11, -1], col, INK, 1.6); box(c, -6.6, -13, 13.2, 4.4, 1.8, hi, INK, 1.3); smooth(c, [-7, -3, -4, -7, -3, 4, -6, 5], hi); }
    function cup(c, fill) { smooth(c, [-9, -4, 9, -4, 7, 10, -7, 10], '#c98f66', INK, 1.5); ell(c, 0, -4, 9, 3.4, '#e0ad86', INK, 1.3); ell(c, 0, -3.8, 7, 2.3, fill); for (const x of [-3, 3]) line(c, [x, -9, x + 2.4, -12, x, -15], 'rgba(255,255,255,0.85)', 1.6); }
    function shirtIcon(c, col, trim) { smooth(c, [-6, -11, 6, -11, 14, -5, 12, 4, 8, 3, 8, 12, -8, 12, -8, 3, -12, 4, -14, -5], col, INK, 1.6); smooth(c, [-6, -12, 0, -9, 6, -12, 5, -6, 0, -4, -5, -6], trim, INK, 1.1); c.fillStyle = trim; c.fillRect(-8, 2, 16, 2.6); }
    // book: the cover's colour is the age of what it teaches.
    function book(c, color, sign) {
        poly(c, [-10, -12, 8, -14, 11, 9, -8, 13], shade(color, 0.7), INK, 1.6); poly(c, [-7, 9, 10, 6, 11, 9, -8, 13], '#f3ead2', INK, 1);
        poly(c, [-10, -13, 8, -15, 10.6, 6, -7.6, 9.6], color, INK, 1.5); line(c, [-6.6, -13, -4.4, 8.6], 'rgba(255,240,205,0.5)', 1.2);
        if (sign) { c.save(); c.translate(2, -3); c.rotate(-0.1); c.scale(0.42, 0.42); ell(c, 0, 0, 17, 17, '#f3ead2', INK, 1.6); ICONS[sign](c); c.restore(); }
    }
    Object.assign(ICONS, {
        7: (c) => { smooth(c, [-12, -9, -5, -6, 0, -13, 5, -6, 12, -9, 8, 1, 11, 10, 4, 7, 0, 13, -4, 7, -11, 10, -8, 1], '#a87e54', INK, 1.5); smooth(c, [-5, -2, 0, -6, 5, -2, 4, 5, 0, 7, -4, 5], '#cfa67a'); },
        93: at(1.05, 12, (c) => twigs(c, 1)), 94: (c) => { for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) leaf(c, 0, 11, 24, 2.4, a, a ? '#8cb45e' : '#a7c978'); line(c, [-4, 5, 0, 6.4, 4, 5], '#c9a86a', 3); },
        95: at(1.1, 12, (c) => flint(c, 0)), 96: (c) => { for (const [x, y] of [[-6, 3], [5, 4], [0, -4], [-1, 9], [8, -4], [-8, -5]]) { ell(c, x, y, 5, 5, '#b5324a', INK, 1.3); ell(c, x - 1.6, y - 1.8, 1.4, 1.4, '#ffc9cf'); } leaf(c, 0, -8, 8, 3, 0.6, '#5f9a50'); leaf(c, 0, -8, 8, 3, -0.7, '#5f9a50'); },
        97: (c) => { limb(c, 6, 6, 12, 12, 3.2, '#f7efdc'); ell(c, 13, 10.6, 2.2, 2.2, '#f7efdc', INK, 1); smooth(c, [-12, -7, -4, -13, 7, -9, 10, 3, 4, 9, -5, 7, -12, 1], '#8c4e2c', INK, 1.6); smooth(c, [-8, -6, -3, -10, 3, -7, 0, -4, -6, -3], '#c98a4e'); for (const x of [-5, 0, 5]) line(c, [x - 3, 3, x + 2, -4], '#5f3220', 1.4); },
        98: (c) => { c.save(); c.translate(-5, 11); c.rotate(-1.15); tool(c, 'torch'); c.restore(); c.save(); c.translate(3, -4); flame(c, 0.4, 0.55); c.restore(); },
        99: (c) => { c.save(); c.rotate(-0.8); c.translate(-9, 0); c.scale(0.78, 0.78); tool(c, 'spear', 'stone'); c.restore(); },
        100: (c) => { for (const [r, col] of [[12, '#c9a86a'], [8, '#d9bb82'], [4, '#c9a86a']]) { ell(c, 0, 1, r, r * 0.8, null, INK, 5); ell(c, 0, 1, r, r * 0.8, null, col, 3); } line(c, [9, 7, 13, 11, 10, 14], INK, 4.4); line(c, [9, 7, 13, 11, 10, 14], '#c9a86a', 2.6); },
        101: (c) => { c.save(); c.rotate(-0.8); c.translate(-7, 0); c.scale(1.4, 1.4); tool(c, 'knife', 'stone'); c.restore(); },
        102: (c) => shirtIcon(c, '#8a6a50', '#e6d8bc'), 103: at(0.95, 9, (c) => clay(c, 0)), 104: (c) => jar(c, '#b0653f', '#cf8a5c'),
        105: (c) => { c.save(); c.translate(-6, 5); c.rotate(-0.8); c.scale(0.95, 0.95); tool(c, 'bow'); c.restore(); },
        106: (c) => { for (const [x, y] of [[-3, -5], [3, 3]]) { c.save(); c.translate(x + 9, y - 6); c.rotate(-0.7); arrow(c); c.restore(); } },
        107: (c) => { c.beginPath(); c.ellipse(0, -3, 11, 11, 0, Math.PI, TAU); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); c.strokeStyle = '#b58a55'; c.lineWidth = 2.2; c.stroke(); smooth(c, [-13, -3, 13, -3, 10, 11, -10, 11], '#c79a5e', INK, 1.6); for (const y of [1, 5, 9]) line(c, [-11, y, 11, y], '#96703e', 1.2); for (const x of [-6, 0, 6]) line(c, [x, -2, x * 0.85, 10], '#96703e', 1.1); ell(c, 0, -3, 13, 3.4, '#deb67c', INK, 1.3); },
        108: at(1.12, 13, (c) => herb(c, 0)), 109: heldTool('hoe', 'stone'), 110: (c) => fit(c, 0.58, 2, () => raft(c, 0)), 111: (c) => fit(c, 0.36, 11, () => boat(c, 0)),
        112: (c) => { fit(c, 0.85, 12, () => { campfire(c, false); flame(c, 0.7, 0.95); }); }, 113: (c) => fit(c, 0.27, 12, () => tent(c, 3, 3, 0, 0, false)),
        114: at(0.78, 13, kiln), 115: at(0.64, 14, furnace), 116: (c) => fit(c, 0.56, 14, () => stall(c, 0)), 117: (c) => { mushroom(c, -3, 11, 1.4, '#b5533f'); mushroom(c, 8, 12, 0.8, '#b5533f'); },
        118: (c) => nugget(c, 88), 119: (c) => ingot(c, 99), 120: heldTool('pickaxe', 'bronze'), 121: heldTool('axe', 'bronze'), 122: heldTool('sword', 'bronze'),
        123: (c) => { smooth(c, [-9, -13, 10, -11, 8, 12, -11, 10], '#f0e4c4', INK, 1.5); for (const y of [-6, -1, 4]) line(c, [-6, y, 5, y + 1], 'rgba(120,96,70,0.45)', 1.2); line(c, [-10, 8, 7, 10], '#d6c49a', 1.6); },
        124: (c) => { smooth(c, [-8, -4, 8, -4, 11, 9, 6, 12, -6, 12, -11, 9], '#4b4650', INK, 1.6); box(c, -4, -11, 8, 7, 1.6, '#6a6470', INK, 1.3); ell(c, 0, -11, 4, 1.6, '#1d1a22', INK, 1); line(c, [-7, 0, -8, 7], '#8b8592', 1.8); },
        125: at(0.86, 14, scribeDesk), 126: (c) => { for (let i = 0; i < 3; i++) box(c, -12, 5 - i * 6, 24, 6.6, 3, ['#e4d8bd', '#c9785f', '#7c97ab'][i], INK, 1.4); ell(c, 12, -4, 2, 3, '#efe6d0', INK, 1); },
        127: (c) => shirtIcon(c, '#7c97ab', '#efe6d0'), 128: (c) => cup(c, '#8fae5a'), 129: (c) => { jar(c, '#6f8f76', '#a5c2a4'); leaf(c, 0, 8, 11, 3.4, 0, '#e3efcc', '#5f8a5a'); },
        130: (c) => { c.save(); c.rotate(0.6); leaf(c, 0, 13, 27, 6, 0, '#f0e7d6', '#8a7a6a'); for (const y of [2, -4]) line(c, [0, y, 4, y - 4], '#a5937c', 1); c.restore(); },
        131: (c) => { box(c, -13, -8, 22, 11, 1.6, '#a4754c', INK, 1.6); for (const x of [-7, -1, 5]) line(c, [x, -7, x, 2], '#7d5638', 1.1); limb(c, 8, 1, 15, -4, 2, '#7d5638'); ell(c, -3, 6, 7, 7, '#c79a63', INK, 1.7); ell(c, -3, 6, 2, 2, '#7d5638', INK, 1); for (let i = 0; i < 4; i++) line(c, [-3, 6, -3 + Math.cos(i * TAU / 4 + 0.4) * 6, 6 + Math.sin(i * TAU / 4 + 0.4) * 6], '#7d5638', 1.4); },
        132: (c) => { for (const x of [-9, 0, 9]) limb(c, x, -9, x, 11, 3.4, '#a4754c'); for (const y of [-4, 4]) limb(c, -13, y, 13, y, 2.4, '#c39561'); },
        133: (c) => { limb(c, -11, 11, 11, -11, 1.8, '#a4754c'); for (const [x, y] of [[-5, 5], [0.6, -0.6], [6, -6]]) { c.save(); c.translate(x, y); c.rotate(-0.8); smooth(c, [-5, 2, -4, -4, 0, -6, 4, -4, 5, 2, 0, 3.4], '#a9683f', INK, 1.2); ell(c, -1, -2.6, 1.6, 1, '#d99a6a'); c.restore(); } },
        // Not items: marks for what can be learned.
        901: (c) => fit(c, 0.18, 12, () => hut(c, 5, 5, 0, 0, false)), 902: (c) => fit(c, 0.13, 12, () => West.house(c, 7, 6, 3, false)), 903: (c) => fit(c, 0.1, 12, () => West.house(c, 9, 7, 0, false)),
    });
    // What stands for each piece of knowledge.
    const KNOW_ICON = { 1: 95, 2: 100, 3: 112, 4: 28, 5: 99, 6: 97, 7: 27, 8: 7, 9: 107, 10: 108, 11: 98, 12: 113, 13: 105, 14: 901, 20: 16, 21: 104, 22: 33, 23: 4, 24: 18, 25: 32, 26: 126, 27: 128, 28: 116, 29: 110, 30: 902, 40: 47, 41: 119, 42: 48, 43: 123, 44: 124, 45: 501, 46: 24, 47: 131, 48: 111, 49: 903, 50: 129 };
    const COVERS = ['#8a6a50', '#6f8a4e', '#4a6f96'];
    for (let k = 1; k <= 50; k++) // the next age is in realm.js
         if (KNOW_ICON[k]) ICONS[500 + k] = (c) => book(c, COVERS[k < 20 ? 0 : k < 40 ? 1 : 2], KNOW_ICON[k] > 500 && KNOW_ICON[k] < 900 ? 124 : KNOW_ICON[k]);

    Object.assign(Art, {
        pebbles, twigs, tallGrass, wildGrain, bush, flint, clay, herb, mushrooms, campfire, bonfire, flame, smoke, heldTorch,
        kiln, furnace, scribeDesk, stall, bundle, tent, hut, home, inside, clanHome, arrow, book, KNOW_ICON,
    });
})();
