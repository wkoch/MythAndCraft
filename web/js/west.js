// The look of the western side: its trees, homes and wild animals. The eastern
// side is in art.js, and what both share too.
window.West = (() => {
    'use strict';

    const { T, TAU, INK, rng, hash, noise, paint, ell, box, poly, smooth, line, limb, hoof, vgrad, shade, shadow, eye } = Art.kit;
    const { SNOW, SWAMP } = Art;

    const LEAVES = {
        oak: ['#2f5a34', '#417a3d', '#5f9e47', '#8cc25a'],
        lime: ['#46662c', '#5f8a34', '#86b144', '#b5d464'],
        swamp: ['#2f4640', '#42605a', '#5b7d6c', '#83a386'],
        dark: ['#2f5630', '#42743a', '#5b9444', '#83b552'],
        blossom: ['#8a4f6a', '#cf7f9d', '#eda9bd', '#fbd9e0'],
        orange: ['#7a3f25', '#a85a2c', '#d58338', '#f0b254'],
        red: ['#6d2f2a', '#9c4030', '#c65b3c', '#e58c57'],
        gold: ['#7d5a22', '#aa8230', '#d3ac40', '#efd272'],
        frost: ['#5d6f70', '#7d9290', '#a7bab6', '#f0f6f8'],
    };
    function foliage(c, blobs, pal, seed) {
        const r = rng(seed);
        for (const [x, y, s] of blobs) ell(c, x, y, s + 1.5, s + 1.2, pal[0]);
        // Leaf clumps along the rim break up the round outline.
        for (const [x, y, s] of blobs) for (let i = 0; i < 13; i++) {
            const a = r() * TAU;
            ell(c, x + Math.cos(a) * s, y + Math.sin(a) * s * 0.95, 3 + r() * 1.5, 2.4 + r(), pal[0], null, 0, a);
        }
        for (const [x, y, s] of blobs) ell(c, x, y, s, s * 0.96, pal[1]);
        for (const [x, y, s] of blobs) ell(c, x - s * 0.13, y - s * 0.2, s * 0.82, s * 0.76, pal[2]);
        for (const [x, y, s] of blobs) for (let i = 0; i < 16; i++) {
            const a = r() * TAU, d = Math.sqrt(r()) * s * 0.95;
            const lx = Math.cos(a) * d, ly = Math.sin(a) * d;
            const lit = (-lx * 0.5 - ly) / s + (r() - 0.5) * 0.5;
            ell(c, x + lx, y + ly, 2.5 + r() * 1.3, 1.6 + r() * 0.7, lit > 0.42 ? pal[3] : lit > -0.15 ? pal[2] : pal[1], null, 0, r() * TAU);
        }
    }
    function trunk(c, w, h, a, b) {
        c.beginPath();
        c.moveTo(-w * 1.9, 1); c.quadraticCurveTo(-w * 0.9, -3, -w * 0.8, -h);
        c.lineTo(w * 0.8, -h); c.quadraticCurveTo(w * 0.9, -3, w * 2, 0);
        c.quadraticCurveTo(w * 0.7, 0, w * 0.3, 3); c.quadraticCurveTo(-w * 0.6, 0.5, -w * 1.9, 1);
        c.closePath(); paint(c, a, INK, 1.4);
        line(c, [w * 0.25, -h, w * 0.35, -h * 0.5, w * 0.7, -1], b, w * 0.55);
        line(c, [-w * 0.3, -h * 0.8, -w * 0.35, -h * 0.3], b, 1);
    }
    function broadleaf(c, v, pal) {
        const r = rng(v * 31 + 5);
        shadow(c, 21, 7.5, 3, 0);
        trunk(c, 4.6, 26, '#8d6444', '#6d4a35');
        const j = () => (r() - 0.5) * 5;
        foliage(c, [[-15 + j(), -31 + j(), 12], [15 + j(), -32 + j(), 12.5], [0, -30, 12], [-10 + j(), -45 + j(), 13], [11 + j(), -46 + j(), 13], [j(), -57 + j(), 12.5]], pal, v * 17 + 3);
    }
    function pine(c, v, snowy) {
        const r = rng(v * 13 + 9);
        shadow(c, 17, 6, 2, 0);
        trunk(c, 3.4, 14, '#7d5840', '#5e4132');
        const tone = snowy ? ['#2c5254', '#3d6c66', '#558879'] : ['#274d3c', '#37694a', '#4f8a57'];
        for (let i = 0; i < 4; i++) {
            const w = 21 - i * 4.3, y = -9 - i * 13, h = 21;
            const pts = [0, y - h, w * 0.45, y - h * 0.4];
            for (let k = 0; k <= 6; k++) pts.push(w - k * w / 3, y + (k % 2 ? 2.5 : -1.2) - Math.abs(k - 3) * 0.9 + r());
            pts.push(-w * 0.45, y - h * 0.4);
            smooth(c, pts, tone[1], tone[0], 2);
            smooth(c, [0, y - h + 2, w * 0.1, y - h * 0.5, -w * 0.1, y - 4, -w * 0.72, y - 4, -w * 0.36, y - h * 0.45], tone[2]);
            if (snowy) smooth(c, [0, y - h - 0.5, w * 0.36, y - h * 0.48, w * 0.1, y - h * 0.36, -w * 0.14, y - h * 0.44, -w * 0.5, y - h * 0.26, -w * 0.4, y - h * 0.5], '#f6fafe');
        }
    }
    function swampTree(c, v) {
        const r = rng(v * 41 + 2);
        shadow(c, 19, 7, 2, 0);
        trunk(c, 4.4, 34, '#6e5d52', '#51433e');
        limb(c, -2, -28, -13, -39, 2.6, '#6e5d52'); limb(c, 2, -26, 14, -36, 2.4, '#6e5d52');
        foliage(c, [[-14, -42, 10.5], [14, -40, 10.5], [0, -48, 13]], LEAVES.swamp, v * 7 + 1);
        for (let i = 0; i < 9; i++) {
            const x = -21 + i * 5.2 + r() * 2, l = 8 + r() * 12;
            line(c, [x, -38, x + 1.5, -38 + l * 0.6, x, -38 + l], i % 2 ? '#6d8f79' : '#4c6b62', 1.7);
        }
    }
    const SEASON_LEAVES = [
        [LEAVES.oak, LEAVES.lime, LEAVES.blossom, LEAVES.oak],
        [LEAVES.oak, LEAVES.lime, LEAVES.dark, LEAVES.dark],
        [LEAVES.orange, LEAVES.gold, LEAVES.red, LEAVES.orange],
        [LEAVES.frost, LEAVES.frost, LEAVES.frost, LEAVES.frost],
    ];
    function tree(c, v, kind) {
        if (kind === SNOW) return pine(c, v, true);
        if (kind === SWAMP) return swampTree(c, v);
        if (v % 5 === 3) return pine(c, v, Art.season === 3);
        broadleaf(c, v, SEASON_LEAVES[Art.season][v % 5 === 4 ? 3 : v % 5]);
    }

    function wall(c, wood) {
        const f = wood ? ['#b98552', '#8a5d39', '#d3a26b'] : ['#b06a52', '#80473c', '#cb8a6c'];
        box(c, -16, -50, 32, 26, 2, f[2], INK, 1.4);
        box(c, -16, -25, 32, 25, 1.5, f[0], INK, 1.4);
        if (wood) {
            for (let i = 0; i < 4; i++) { line(c, [-8 + i * 8 - 8, -24, -16 + i * 8, -1], f[1], 1.1); line(c, [-16 + i * 8, -49, -16 + i * 8, -26], 'rgba(120,78,46,0.45)', 1); }
            for (const x of [-12, -4, 4, 12]) { ell(c, x, -21, 0.9, 0.9, f[1]); ell(c, x, -4, 0.9, 0.9, f[1]); }
        } else {
            for (let row = 0; row < 3; row++) for (let i = -1; i < 3; i++) {
                const x = Math.max(-15, -16 + i * 14 + (row % 2) * 7 + 1), x1 = Math.min(15, -16 + i * 14 + (row % 2) * 7 + 13);
                if (x1 - x > 2) box(c, x, -23.6 + row * 7.8, x1 - x, 6.4, 1.6, (row + i) % 3 ? '#c17a5f' : '#a86049');
            }
            line(c, [-13, -46, 13, -46], 'rgba(255,230,205,0.35)', 2);
        }
    }
    function door(c, open) {
        const wood = '#a8713f';
        if (open) {
            box(c, -15, -46, 5, 46, 1.5, '#8a5d39', INK, 1.3);
            box(c, 10, -46, 5, 46, 1.5, '#8a5d39', INK, 1.3);
            box(c, -16, -49, 32, 6, 2, '#9b6a42', INK, 1.3);
            poly(c, [-10, -43, -4, -39, -4, 3, -10, 0], wood, INK, 1.2);
            ell(c, -5.6, -18, 1.1, 1.4, '#f0c65a');
            return;
        }
        box(c, -16, -49, 32, 49, 3, '#8a5d39', INK, 1.4);
        c.beginPath(); c.moveTo(-11, 0); c.lineTo(-11, -32); c.quadraticCurveTo(-11, -44, 0, -44); c.quadraticCurveTo(11, -44, 11, -32); c.lineTo(11, 0); c.closePath();
        paint(c, wood, INK, 1.3);
        for (const x of [-4, 4]) line(c, [x, -42, x, -1], '#845530', 1.1);
        line(c, [-10, -31, 5, -31], '#5b4a4a', 2.4); line(c, [-10, -10, 5, -10], '#5b4a4a', 2.4);
        ell(c, 7, -20, 2, 2, '#f3cf6a', INK, 0.9);
    }
    function bed(c) {
        shadow(c, 16, 4, 1, 0);
        box(c, -14, -44, 28, 16, 4, '#a8713f', INK, 1.4);
        box(c, -13.5, -36, 27, 35, 3, '#f7f0e2', INK, 1.4);
        box(c, -10, -35, 20, 10, 4.5, '#ffffff', '#b9ab9d', 1);
        c.beginPath(); c.moveTo(-13.5, -21); c.quadraticCurveTo(0, -25, 13.5, -21); c.lineTo(13.5, -3); c.quadraticCurveTo(0, 1, -13.5, -3); c.closePath();
        paint(c, '#d6695f', INK, 1.4);
        c.beginPath(); c.moveTo(-13, -20.6); c.quadraticCurveTo(0, -24.6, 13, -20.6); c.lineTo(13, -16.5); c.quadraticCurveTo(0, -20.4, -13, -16.5); c.closePath(); paint(c, '#f3a08c');
        for (const [x, y] of [[-7, -10], [0, -7], [7, -10]]) ell(c, x, y, 1.6, 1.6, '#f6c6a8');
        box(c, -15, -5, 30, 5, 2, '#8d5c36', INK, 1.3);
    }
    function chest(c) {
        shadow(c, 15, 4.5, 1, -1);
        box(c, -13, -16, 26, 15, 2.5, '#a9713d', INK, 1.5);
        c.beginPath(); c.moveTo(-14, -15); c.lineTo(-14, -20); c.quadraticCurveTo(-13, -28, 0, -28); c.quadraticCurveTo(13, -28, 14, -20); c.lineTo(14, -15); c.closePath(); paint(c, '#c48a4c', INK, 1.5);
        line(c, [-10, -23.5, 0, -26, 9, -23.5], 'rgba(255,232,190,0.55)', 1.8);
        for (const x of [-9, 9]) { line(c, [x, -26 + 1, x, -2], '#e2b24e', 2.6); }
        line(c, [-13, -9, 13, -9], '#8a5930', 1);
        box(c, -3.4, -18.5, 6.8, 8, 1.8, '#f3cf6a', INK, 1.1); ell(c, 0, -15, 1.1, 1.4, INK);
    }
    function fence(c, links) {
        const rail = (a, b) => { line(c, a.concat(b), INK, 5); line(c, a.concat(b), '#c4915c', 2.8); };
        shadow(c, 5, 2, 1, -8);
        if (links & 4) { rail([0, -24], [0, -48]); }
        for (const y of [-14, -21]) { if (links & 1) rail([0, y], [-17, y]); if (links & 2) rail([0, y], [17, y]); }
        box(c, -3.5, -28, 7, 21, 2, '#b07c48', INK, 1.4); ell(c, -0.8, -26, 1.6, 1, '#d8ab74');
        if (links & 8) rail([0, -9], [0, -2]);
    }

    const HOUSES = [
        { roof: ['#c65b4e', '#9c4039', '#dd7a66'], wall: ['#fdf1da', '#ead3ae'], door: '#5f8f8c', paper: '#f1dcb8' },
        { roof: ['#5a7fa8', '#3f5d83', '#7b9dc0'], wall: ['#fbf4e6', '#e2d5c0'], door: '#b5683f', paper: '#d8e3e6' },
        { roof: ['#6b9a58', '#4b7541', '#8cb872'], wall: ['#fdeed0', '#e6cfa2'], door: '#a5533f', paper: '#e6e4bf' },
        { roof: ['#b9823f', '#8c5d2c', '#d5a05c'], wall: ['#f6e6d4', '#dcc3aa'], door: '#6f7fae', paper: '#f3d9c4' },
        { roof: ['#8a6aa6', '#664c80', '#a88bc0'], wall: ['#fbf3ea', '#e4d3c6'], door: '#c08a3e', paper: '#e6dcec' },
        { roof: ['#7d6a62', '#594a45', '#9b867b'], wall: ['#f7e3c0', '#dcc096'], door: '#7a9a52', paper: '#efe2cd' },
    ];
    function shingles(c, x0, x1, y0, y1, dark, size) {
        for (let row = 0, y = y0; y < y1; y += size * 1.05, row++) for (let x = x0 + (row % 2) * size * 0.75; x < x1; x += size * 1.5) {
            c.beginPath(); c.arc(x, y, size * 0.9, 0.15, Math.PI - 0.15); c.strokeStyle = dark; c.lineWidth = 1.1; c.stroke();
        }
    }
    function windowPane(c, x, y, w, h, flowers, lit) {
        box(c, x - w / 2, y - h, w, h, 3, lit ? '#ffdc84' : '#bfe3e6', INK, 1.4);
        poly(c, [x - w * 0.35, y - 2, x + w * 0.05, y - h + 2, x + w * 0.3, y - h + 2, x - w * 0.1, y - 2], 'rgba(255,255,255,0.55)');
        line(c, [x, y - h + 1, x, y - 1], '#8d5c36', 1.5); line(c, [x - w / 2 + 1, y - h / 2, x + w / 2 - 1, y - h / 2], '#8d5c36', 1.5);
        box(c, x - w / 2 - 2, y - 1, w + 4, 5, 1.5, '#a8713f', INK, 1.1);
        if (flowers) for (let i = 0; i * 4 < w; i++) { const a = x - w / 2 + 2 + i * 4; ell(c, a, y - 2, 2.7, 2.3, '#6b9a48'); ell(c, a, y - 3.6, 1.5, 1.4, (i + flowers) % 2 ? '#f3a6b4' : '#fff3df'); }
    }
    function archDoor(c, w, h, color) {
        c.beginPath(); c.moveTo(-w / 2, -1); c.lineTo(-w / 2, -h * 0.72); c.quadraticCurveTo(-w / 2, -h, 0, -h); c.quadraticCurveTo(w / 2, -h, w / 2, -h * 0.72); c.lineTo(w / 2, -1); c.closePath();
        paint(c, color, INK, 1.6);
        line(c, [-w / 6, -h + 3, -w / 6, -2], 'rgba(60,34,30,0.35)', 1.2); line(c, [w / 6, -h + 3, w / 6, -2], 'rgba(60,34,30,0.35)', 1.2);
        ell(c, w * 0.32, -h * 0.42, 1.7, 1.7, '#f3cf6a', INK, 0.8);
        box(c, -w / 2 - 4, -4, w + 8, 5, 1.5, '#cfc7bf', INK, 1.1);
    }
    function house(c, w, h, v, lit) {
        const s = HOUSES[v % HOUSES.length], X = w * 16, top = -h * T - 14, eave = -50;
        c.fillStyle = 'rgba(38,34,62,0.2)'; c.fillRect(-X + 4, -4, X * 2, 9);
        box(c, -X + 3, eave - 10, X * 2 - 6, -eave + 9, 3, vgrad(c, eave, 0, s.wall[0], s.wall[1]), INK, 1.6);
        for (let y = eave + 9; y < -10; y += 8) line(c, [-X + 6, y, X - 6, y], 'rgba(140,100,70,0.22)', 1);
        box(c, -X + 2, -9, X * 2 - 4, 9, 2, '#b3aaa3', INK, 1.4);
        for (let x = -X + 14; x < X - 6; x += 13) line(c, [x, -8, x, -1], '#938a86', 1);
        for (const x of [-X + 3, X - 9]) box(c, x, eave - 2, 6, -eave - 6, 1, '#a8713f', INK, 1.1);
        archDoor(c, 25, 41, s.door);
        for (let x = 46; x < X - 14; x += 38) { windowPane(c, x, -18, 20, 21, v + 1, lit); windowPane(c, -x, -18, 20, 21, v + 2, lit); }
        // Chimney, behind the ridge.
        const cx = v % 2 ? X * 0.55 : -X * 0.55;
        box(c, cx - 9, top - 14, 18, 34, 2, '#a96a58', INK, 1.5); box(c, cx - 11, top - 18, 22, 7, 2, '#c2826e', INK, 1.4);
        // Roof: the whole slope faces the viewer.
        c.beginPath(); c.moveTo(-X - 7, eave + 3); c.lineTo(-X + 6, top); c.lineTo(X - 6, top); c.lineTo(X + 7, eave + 3); c.closePath();
        paint(c, vgrad(c, top, eave, s.roof[2], s.roof[0]), INK, 1.8);
        c.save(); c.clip();
        shingles(c, -X - 6, X + 8, top + 8, eave + 4, s.roof[1], 9);
        if (Art.season === 3) {
            const pts = [-X - 12, top - 8, X + 12, top - 8, X + 12, top + 60];
            for (let x = X; x >= -X - 12; x -= 14) pts.push(x, top + 52 + noise(x / 20, v, 4) * 44);
            smooth(c, pts, 'rgba(246,250,254,0.94)', '#b9cbe0', 1);
        }
        c.fillStyle = 'rgba(40,20,40,0.16)'; c.fillRect(-X - 8, eave - 8, X * 2 + 16, 12);
        c.restore();
        box(c, -X + 1, top - 5, X * 2 - 2, 8, 3, s.roof[1], INK, 1.5);
        line(c, [-X - 6, eave + 3, X + 6, eave + 3], INK, 5.5); line(c, [-X - 5, eave + 3, X + 5, eave + 3], '#a8713f', 3);
        // Gable over the door.
        poly(c, [-27, eave + 2, 0, eave - 40, 27, eave + 2], s.wall[0], INK, 1.5);
        ell(c, 0, eave - 13, 7, 7, lit ? '#ffdc84' : '#bfe3e6', INK, 1.4); line(c, [0, eave - 20, 0, eave - 6], '#8d5c36', 1.2); line(c, [-7, eave - 13, 7, eave - 13], '#8d5c36', 1.2);
        for (const [col, lw] of [[INK, 8], [s.roof[0], 5]]) { line(c, [-31, eave + 5, 0, eave - 42], col, lw); line(c, [31, eave + 5, 0, eave - 42], col, lw); }
    }
    function room(c, w, h, v, front) {
        const s = HOUSES[v % HOUSES.length], X = w * 16, H = h * T, wood = '#7a5244', hi = '#96695a';
        const beam = (x, y, bw, bh) => { box(c, x, y, bw, bh, 2, wood, INK, 1.4); if (bw > bh) line(c, [x + 4, y + 3, x + bw - 4, y + 3], hi, 2); else line(c, [x + 3, y + 4, x + 3, y + bh - 4], hi, 2); };
        if (front) {
            beam(-X, -31, X - 16, 31); beam(16, -31, X - 16, 31);
            box(c, -13, -22, 26, 17, 3, s.roof[0], INK, 1.2); box(c, -9, -18.5, 18, 10, 2, s.roof[2]);
            return;
        }
        box(c, -X, -H - 24, X * 2, 56, 2, vgrad(c, -H - 20, -H + 32, s.paper, shade(s.paper, 0.86)), INK, 1.5);
        for (let x = -X + 40; x < X - 34; x += 16) line(c, [x, -H - 14, x, -H + 24], 'rgba(120,80,60,0.13)', 3);
        box(c, -X, -H + 24, X * 2, 8, 1, '#a8713f', INK, 1.1);
        windowPane(c, w > 7 ? 52 : 24, -H + 12, 26, 22);
        windowPane(c, -20, -H + 12, 26, 22);
        beam(-X, -H - 24, X * 2, 11);
        beam(-X, -H - 14, 32, H - 14); beam(X - 32, -H - 14, 32, H - 14);
    }

    function wolf(c, t, moving) {
        const s = moving ? Math.sin(t) : 0, f = '#8b8698', lo = '#666176', hi = '#d8d3da';
        shadow(c, 17, 4.6, 0, 0);
        for (const [x, k, col] of [[-8, -1, lo], [7, 1, lo], [-11, 1, f], [4, -1, f]]) { const u = hoof(t, moving, k); limb(c, x, -10, x + s * k * 5, -2.4 - u, 3.4, col); ell(c, x + s * k * 5 + 1, -1.6 - u, 2.7, 1.7, hi, INK, 0.9); }
        smooth(c, [-13, -17, -21, -21, -27, -16, -22, -12, -14, -11], f, INK, 1.4); ell(c, -24, -16.4, 2.4, 1.8, hi);
        smooth(c, [-15, -19, 0, -20, 10, -22, 12, -10, 2, -7, -13, -8], f, INK, 1.5); smooth(c, [4, -20, 12, -19, 11, -9, 5, -8], hi);
        poly(c, [5, -27, 7, -35, 12, -28], lo, INK, 1.3); poly(c, [11, -28, 15, -35, 17, -26], f, INK, 1.3);
        smooth(c, [4, -28, 14, -30, 19, -23, 26, -19, 24, -15, 14, -14, 5, -17], f, INK, 1.5); smooth(c, [13, -20, 25, -19, 23, -15.4, 14, -14.8], hi);
        ell(c, 25, -19.4, 1.8, 1.5, INK); poly(c, [18, -15.6, 19.4, -12.4, 20.6, -15.6], '#fff', INK, 0.6);
        ell(c, 15, -23, 1.9, 1.5, '#f3cf6a', INK, 0.9, 0.3); ell(c, 15.4, -23, 0.7, 1.1, '#33262b'); line(c, [12, -26, 17, -24.6], INK, 1.4);
    }
    function skeleton(c, t, moving) {
        const s = moving ? Math.sin(t) : 0, b = '#f2ead7';
        shadow(c, 10, 3.8, 0, 0);
        const u = hoof(t, moving, 1), v = hoof(t, moving, -1);
        limb(c, -1.6, -12, -1.6 - s * 5, -2 - v, 2.4, b); limb(c, 1.6, -12, 1.6 + s * 5, -2 - u, 2.4, b);
        limb(c, 0, -13, 0, -23, 2.2, b); smooth(c, [-6, -13, 0, -10.6, 6, -13, 3, -9.6, -3, -9.6], b, INK, 1.2);
        for (let i = 0; i < 3; i++) { const y = -22 + i * 3; line(c, [-6 + i * 0.7, y, 0, y + 2.6, 6 - i * 0.7, y], INK, 3.4); line(c, [-6 + i * 0.7, y, 0, y + 2.6, 6 - i * 0.7, y], b, 1.6); }
        limb(c, -7, -22, -9, -13, 2.2, b);
        c.beginPath(); c.arc(9, -17, 12, -1.25, 1.25); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); c.strokeStyle = '#a8713f'; c.lineWidth = 2; c.stroke(); line(c, [12.8, -28.4, 12.8, -5.6], '#e9e2d2', 0.8);
        limb(c, 7, -22, 18, -17, 2.2, b);
        smooth(c, [-9, -32, -5, -41, 5, -41, 9, -32, 6, -26, -6, -26], b, INK, 1.5); box(c, -4.4, -28.4, 8.8, 5, 1.6, b, INK, 1.2); for (const x of [-1.6, 1.4]) line(c, [x, -27.6, x, -24.2], INK, 0.8);
        for (const x of [-3.4, 4]) { ell(c, x, -32.4, 2.7, 3, '#3a2b34'); ell(c, x + 0.4, -32, 0.9, 1, '#ff9d5c'); } poly(c, [-0.6, -28.8, 0.4, -30.6, 1.4, -28.8], '#3a2b34');
        line(c, [-5, -38.6, -1, -40], '#fff', 1.4);
    }
    function ogre(c, t, moving) {
        const s = moving ? Math.sin(t * 0.7) : 0, br = Math.sin(t * 0.25) * 0.6, k = '#b9584f', lo = '#8a3d3d', hi = '#d98270';
        shadow(c, 24, 7.5, 0, 0);
        for (const d of [-1, 1]) { limb(c, d * 8, -14, d * 9, -4 - Math.max(0, d * s) * 4, 10, lo); ell(c, d * 9.6, -3 - Math.max(0, d * s) * 4, 7, 4, k, INK, 1.4); }
        c.translate(0, br);
        limb(c, -19, -36, -26, -17 + s * 2, 10, lo); ell(c, -26, -13 + s * 2, 7, 6.6, k, INK, 1.5);
        smooth(c, [-20, -44, 0, -50, 20, -44, 21, -24, 15, -10, -15, -10, -21, -24], k, INK, 1.8); smooth(c, [-11, -32, 0, -35, 11, -32, 10, -16, 0, -12, -10, -16], hi);
        smooth(c, [-17, -18, 0, -15, 17, -18, 14, -6, 6, -10, 0, -4, -7, -10, -14, -6], '#7a5539', INK, 1.5); line(c, [-16, -16.6, 0, -13, 16, -16.6], '#e2b24e', 2.2);
        // Club.
        c.save(); c.translate(27, -18 - s * 2); c.rotate(-0.2 + s * 0.12); smooth(c, [-3, 6, -6, -22, 0, -30, 7, -28, 8, -18, 3, 6], '#94643e', INK, 1.6); for (const [x, y] of [[-3, -20], [4, -24], [4, -14]]) poly(c, [x - 2, y + 2, x, y - 3, x + 2, y + 2], '#dfe0e2', INK, 0.9); c.restore();
        limb(c, 19, -36, 26, -19 - s * 2, 10, k); ell(c, 26.6, -15 - s * 2, 7, 6.4, k, INK, 1.5);
        for (const d of [-1, 1]) { ell(c, d * 13.5, -56, 5.4, 3, k, INK, 1.4, d * -0.4); smooth(c, [d * 7, -63, d * 13, -66, d * 14, -74, d * 9, -70, d * 3, -65], '#f0e2bf', INK, 1.4); }
        smooth(c, [-13, -58, -8, -67, 8, -67, 13, -58, 12, -48, 6, -43, -6, -43, -12, -48], k, INK, 1.7); smooth(c, [-9, -50, 0, -54, 9, -50, 7, -45, -7, -45], hi);
        line(c, [-9, -60, -1, -57], INK, 2.6); line(c, [9, -60, 1, -57], INK, 2.6);
        for (const x of [-4.6, 4.6]) { ell(c, x, -56, 2.2, 1.8, '#fbe08a', INK, 0.8); ell(c, x, -55.8, 0.9, 1.2, '#33262b'); } ell(c, 0, -52.4, 3.4, 2.4, lo, INK, 1);
        line(c, [-6, -47.6, 0, -46, 6, -47.6], INK, 1.5); for (const x of [-5, 5]) poly(c, [x - 1.6, -47, x, -52, x + 1.6, -47], '#fff8e4', INK, 0.9);
    }
    function yeti(c, t, moving) {
        const s = moving ? Math.sin(t * 0.8) : 0, w = '#f3f8fc', lo = '#c3d5e6', ink = '#4c5a78', skin = '#8db2d3';
        shadow(c, 22, 7, 0, 0);
        const fur = (pts) => { smooth(c, pts, w, ink, 1.7); };
        for (const d of [-1, 1]) { const l = Math.max(0, d * s) * 4; smooth(c, [d * 2, -18, d * 15, -18, d * 16, -4 - l, d * 3, -4 - l], lo, ink, 1.6); ell(c, d * 9.6, -3 - l, 7.4, 3.8, skin, ink, 1.4); }
        for (const d of [-1, 1]) { smooth(c, [d * 13, -44, d * 24, -36, d * 28, -18 + d * s * 2, d * 22, -10 + d * s * 2, d * 16, -18], d < 0 ? lo : w, ink, 1.6); ell(c, d * 24.4, -11 + d * s * 2, 5.6, 5, skin, ink, 1.4); }
        fur([-17, -46, 0, -52, 17, -46, 20, -26, 16, -10, 8, -13, 0, -8, -8, -13, -16, -10, -20, -26]);
        for (const [x, y] of [[-8, -26], [6, -30], [0, -20], [-3, -36], [10, -21]]) line(c, [x - 3, y, x, y + 4, x + 3, y], lo, 1.8);
        fur([-14, -58, -9, -70, -3, -67, 2, -73, 7, -67, 11, -68, 14, -56, 11, -45, 0, -42, -11, -45]);
        smooth(c, [-9, -58, 0, -62, 9, -58, 8, -49, 0, -46, -8, -49], skin, ink, 1.3); line(c, [-7.6, -59, -1.6, -57], ink, 2.2); line(c, [7.6, -59, 1.6, -57], ink, 2.2);
        for (const x of [-4, 4]) eye(c, x, -55, 1.6); line(c, [-4, -50.4, 0, -51.6, 4, -50.4], ink, 1.4); for (const x of [-3, 3]) poly(c, [x - 1.2, -50.6, x, -47.4, x + 1.2, -50.6], '#fff', ink, 0.7);
    }
    function vampire(c, t, moving) {
        const f = Math.sin(t * 0.5) * 1.3, sk = '#d9d3e2';
        shadow(c, 12, 4, 0, 0);
        c.translate(0, -2 + f * 0.6);
        smooth(c, [-8, -28, 8, -28, 14, -10, 16 + f, 0, 9, -3, 4, 1, -2, -3, -8, 1, -15 - f, 0, -14, -10], '#41304f', INK, 1.6);
        smooth(c, [-4, -26, 4, -26, 6, -4, 0, -1, -6, -4], '#b0394a'); poly(c, [-3, -26, 3, -26, 2, -8, -2, -8], '#f4ecec'); poly(c, [-3.4, -24, 0, -21.6, 3.4, -24, 3.4, -20.4, 0, -21.6, -3.4, -20.4], '#d9534a', INK, 0.9);
        for (const d of [-1, 1]) poly(c, [d * 3, -25, d * 13, -36, d * 9, -22], '#b0394a', INK, 1.4);
        for (const d of [-1, 1]) smooth(c, [d * 8, -36, d * 14, -40, d * 11, -32], sk, INK, 1.2);
        smooth(c, [-9, -38, -5, -44, 5, -44, 9, -38, 7, -29, 0, -25, -7, -29], sk, INK, 1.5);
        smooth(c, [-10, -34, -10, -44, 0, -49, 10, -44, 10, -34, 7, -40, 3, -40, 0, -36, -3, -40, -7, -40], '#2c2433', INK, 1.3); line(c, [-6, -44, -1, -46], '#6b5a80', 1.5);
        for (const x of [-3.4, 3.4]) { ell(c, x, -34.6, 1.7, 1.9, '#e2434a', INK, 0.8); ell(c, x, -34.4, 0.6, 1.2, '#33262b'); }
        line(c, [-2.8, -29.8, 0, -28.8, 2.8, -29.8], INK, 1.1); for (const x of [-1.8, 1.8]) poly(c, [x - 0.8, -29.5, x, -27, x + 0.8, -29.5], '#fff', INK, 0.4);
    }
    function ghost(c, t) {
        const f = Math.sin(t * 0.45) * 2.4;
        ell(c, 0, 0, 9, 3, 'rgba(38,34,62,0.14)');
        c.save(); c.translate(0, -7 + f); c.globalAlpha *= 0.86;
        const w = (k) => Math.sin(t * 0.7 + k) * 1.6;
        smooth(c, [-12, -20, -8, -35, 0, -39, 8, -35, 12, -20, 14, -4 + w(0), 9, 1 + w(1), 5, -5, 1, 2 + w(2), -4, -5, -8, 1 + w(3), -14, -4 + w(4)], '#dcecf6', '#7890b8', 1.6);
        smooth(c, [-8, -20, -5, -32, 1, -35, 3, -26, -2, -12, -7, -8], 'rgba(255,255,255,0.75)');
        for (const d of [-1, 1]) smooth(c, [d * 9, -20, d * 17, -20 + w(d), d * 18, -14 + w(d), d * 10, -13], '#dcecf6', '#7890b8', 1.4);
        for (const x of [-3.6, 4.4]) { ell(c, x, -24, 2.3, 3.4, '#46527c'); ell(c, x - 0.6, -25.4, 0.8, 1, '#fff'); } ell(c, 0.4, -17, 2.2, 2.8, '#46527c'); for (const x of [-7, 7.6]) ell(c, x, -19.6, 1.9, 1.1, 'rgba(240,150,190,0.45)');
        c.restore();
    }
    function boar(c, t, moving) {
        const s = moving ? Math.sin(t) : 0, f = '#7d5a48', lo = '#5c4038', hi = '#a07a5e';
        shadow(c, 18, 5, 0, 0);
        for (const [x, k, col] of [[-7, -1, lo], [8, 1, lo], [-11, 1, f], [4, -1, f]]) { const u = hoof(t, moving, k); limb(c, x, -8, x + s * k * 4, -2.4 - u, 3.6, col); ell(c, x + s * k * 4 + 0.6, -1.4 - u, 2.4, 1.5, '#3d2c2c', INK, 0.8); }
        line(c, [-17, -17, -22, -19, -21, -14], INK, 2.8); line(c, [-17, -17, -22, -19, -21, -14], f, 1.2);
        smooth(c, [-17, -20, -8, -26, 6, -27, 15, -20, 13, -8, 2, -5.5, -13, -7], f, INK, 1.5);
        smooth(c, [-12, -10, 0, -12, 11, -11, 8, -7, -2, -6.2], hi);
        // Bristles down the back.
        poly(c, [-13, -21, -13, -27, -8, -24.6, -7, -30, -2, -25.6, 0, -31.6, 4, -26, 8, -30, 10, -23, 3, -22, -6, -21.4], lo, INK, 1.2);
        poly(c, [9, -24, 9, -32, 15, -25], lo, INK, 1.2);
        smooth(c, [7, -24, 15, -25, 22, -19, 27, -16, 26, -9.6, 18, -8, 9, -9], f, INK, 1.5);
        ell(c, 26, -12.6, 2.8, 3.8, '#d99a8c', INK, 1.2); for (const y of [-13.8, -11.2]) ell(c, 26.6, y, 0.6, 0.8, INK);
        smooth(c, [18, -10, 19, -17, 22.4, -19, 21.4, -11], '#fdf6e4', INK, 1);
        ell(c, 15.4, -18.4, 1.7, 1.5, '#ffb25c', INK, 0.8); ell(c, 15.9, -18.4, 0.7, 1.1, '#33262b'); line(c, [12.4, -21.4, 17.6, -19.6], INK, 1.5);
    }
    function bear(c, t, moving) {
        const s = moving ? Math.sin(t * 0.8) : 0, f = '#6f4c39', lo = '#50362d', hi = '#94694c', br = Math.sin(t * 0.3) * 0.5;
        shadow(c, 28, 7, 0, 0);
        for (const [x, k, col] of [[-12, -1, lo], [11, 1, lo], [-18, 1, f], [5, -1, f]]) {
            const fx = x + s * k * 5, u = hoof(t * 0.8, moving, k); limb(c, x, -14, fx, -4 - u, 8.4, col); ell(c, fx + 1.6, -2.8 - u, 6, 3.4, col, INK, 1.3);
            for (const d of [3, 5, 7]) line(c, [fx + d, -3 - u, fx + d + 1, -1 - u], '#f3e6cc', 1);
        }
        c.translate(0, br);
        ell(c, -26, -27, 3.6, 3.4, f, INK, 1.4);
        smooth(c, [-26, -32, -12, -39, 2, -41, 15, -42, 22, -30, 18, -14, 4, -10, -16, -11, -27, -18], f, INK, 1.7);
        smooth(c, [-20, -16, -6, -19, 12, -20, 13, -14, 2, -11, -14, -12], lo); smooth(c, [-16, -34, -4, -37, 6, -36, -2, -32, -14, -30], hi);
        ell(c, 14, -52, 4.6, 4.6, lo, INK, 1.4); ell(c, 27, -52, 4.6, 4.6, f, INK, 1.4); ell(c, 27, -51.6, 2.2, 2.3, '#c08a72');
        smooth(c, [9, -48, 20, -53, 31, -48, 34, -37, 28, -27, 15, -27, 8, -36], f, INK, 1.7);
        smooth(c, [22, -40, 32, -41, 38, -35, 35, -28, 26, -27, 21, -32], hi, INK, 1.2); ell(c, 35.6, -36.6, 2.8, 2.2, '#33262b');
        smooth(c, [24, -31, 34, -31.6, 32, -26.6, 26, -26.4], '#8e3a3e', INK, 1); for (const x of [26, 32]) poly(c, [x - 1.2, -31, x, -28, x + 1.2, -31], '#fff');
        ell(c, 24, -42, 2, 1.8, '#ffb25c', INK, 0.9); ell(c, 24.6, -42, 0.8, 1.3, '#33262b'); line(c, [20, -46, 27, -43.6], INK, 1.9);
    }
    function jaguar(c, t, moving) {
        const s = moving ? Math.sin(t) : 0, f = '#e3a648', lo = '#bd7f34', hi = '#fbe9c2', sp = '#5b3426';
        shadow(c, 21, 5, 0, 0);
        for (const [x, k, col] of [[-9, -1, lo], [10, 1, lo], [-13, 1, f], [6, -1, f]]) { const u = hoof(t, moving, k); limb(c, x, -11, x + s * k * 6, -2.6 - u, 4, col); ell(c, x + s * k * 6 + 1.4, -1.8 - u, 3.4, 2, hi, INK, 1); }
        const w = Math.sin(t * 0.4) * 2.4;
        line(c, [-17, -17, -29, -14, -29, -27 + w], INK, 5); line(c, [-17, -17, -29, -14, -29, -27 + w], f, 2.8); ell(c, -29, -27 + w, 2.1, 2.6, sp);
        smooth(c, [-18, -20, -6, -21, 8, -23, 15, -20, 13, -9, 2, -8, -8, -7.4, -18, -10], f, INK, 1.5); smooth(c, [-10, -10, 2, -12, 11, -12, 8, -8.6, -4, -8], hi);
        for (const [x, y] of [[-14, -16], [-9, -18.4], [-8.6, -13], [-3.6, -17], [1, -19.6], [1.6, -14], [6.4, -18]]) { ell(c, x, y, 2, 1.6, null, sp, 1.3); }
        for (const x of [12, 21]) { ell(c, x, -32, 2.8, 2.8, f, INK, 1.2); ell(c, x, -31.8, 1.2, 1.3, sp); }
        smooth(c, [8, -28, 16, -33, 25, -28, 27, -20, 21, -14.6, 12, -15, 8, -21], f, INK, 1.5); smooth(c, [15, -20.6, 23, -22, 27, -18.6, 21, -15, 15, -15.6], hi);
        poly(c, [24, -22, 28, -21.6, 26, -19.4], '#c1655c', INK, 0.8); line(c, [25.6, -19.4, 24, -17.4, 20.6, -17.6], INK, 1.1); poly(c, [22, -17.6, 22.8, -14.6, 23.8, -17.8], '#fff', INK, 0.6);
        for (const [x, y] of [[13.6, -28.6], [17, -29.8], [11, -23.6]]) ell(c, x, y, 1, 0.8, sp);
        ell(c, 19, -24, 2, 1.8, '#d8ee7a', INK, 0.9, 0.2); ell(c, 19.5, -24, 0.7, 1.4, '#33262b'); line(c, [15.8, -27, 21.6, -25.6], INK, 1.4);
    }
    const MOBS = { 2: wolf, 3: skeleton, 4: ogre, 5: yeti, 6: vampire, 7: ghost, 8: boar, 9: bear, 10: jaguar };

    return { tree, wall, door, bed, chest, fence, house, room, windowPane, shingles, MOBS };
})();
