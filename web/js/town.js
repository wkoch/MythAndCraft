// The buildings of a village: a bakery, a school, a market, a tavern, a bath
// house and a stage, as each era and side would build them; their insides, the
// site while they go up, and who keeps them. Adds to Art, from art.js.
// Buildings have their origin in the middle of the bottom edge.
(() => {
    'use strict';

    const { T, TAU, INK, rng, hash, ell, box, poly, smooth, line, limb, vgrad, shade, shadow, thatch, tatami, WORN } = Art.kit;
    // The insides and hours mirror venueSpecs in internal/game/town.go: a test
    // compares them.
    const PLANS = [null,
        ['#########', '#ooossss#', '#...k...#', '#ccccc..#', '#!.!.!..#', '#....>t<#', '####d####'],
        ['#########', '#llbbbll#', '#...k...#', '#.t.t.t.#', '#.^.^.^.#', '#!.....!#', '####d####'],
        ['#########', '#sssssss#', '#...k...#', '#.ccccc.#', '#!.!.!.!#', '#oo...oo#', '####d####'],
        ['#########', '#bbbbbhh#', '#..k....#', '#ccc.>t<#', '#!......#', '#>t<.>t<#', '####d####'],
        ['#########', '#ccooooo#', '#.k.~v~v#', '#...~~~~#', '#...~^~^#', '#!......#', '####d####'],
        ['#########', '#ppppppp#', '#...k...#', '#ffffff.#', '#.^.^.^.#', '#^.^.^.^#', '####d####'],
    ];
    const HOURS = [null, [6, 17], [8, 15], [8, 18], [11, 23], [10, 21], [18, 22.5]];
    const BAKERY = 1, SCHOOL = 2, MARKET = 3, TAVERN = 4, BATH = 5, STAGE = 6;
    const COLOR = [null, '#cf8f3a', '#4a6f96', '#64865a', '#a8433a', '#3f8286', '#77559c'];
    const X = 144, H = 7 * T, EAVE = -62, TOP = -H - 18;
    const GOLD = '#d9b04e', DARK = '#33262a', LIT = '#ffcf7a', PAPER = '#f6eeda', GLASS = '#5c7d8c';

    const S = (how, wall, trim, roof, top, floor) => ({ how, wall, trim, roof, top, floor });
    const STYLES = [[null, null,
        S('clay', '#d2ab7c', '#7d5b40', 'thatch', '', '#94755a'), S('plank', '#b98a58', '#6b4a38', 'thatch', '', '#94755a'), S('plank', '#9a6c48', '#5b3b28', 'shingle', '#7a5a48', '#9a7352'),
        S('beam', '#efe3cb', '#6b4a38', 'shingle', '#9a5a44', '#a4754c'), S('brick', '#a8584a', '#efe3cb', 'slate', '#59616f', '#8f6446'), S('deco', '#ecd9b0', '#3f7f80', 'flat', '#b9ad97', '#b98a5e'),
        S('glass', '#d5dbe0', '#46607e', 'flat', '#a9b0b6', '#cfc8ba'), S('white', '#eef3f1', '#4fa583', 'flat', '#c3cfc8', '#dcd8cc'), S('white', '#f6f5f2', '#58bfe4', 'flat', '#cdd6de', '#e4e6e8'),
    ], [null, null,
        S('clay', '#dcccaa', '#7d5b40', 'thatch', '', '#a88a68'), S('plank', '#a07a54', '#5f4636', 'thatch', '', '#a88a68'), S('plank', '#8d6a4a', '#4f3a30', 'tile', '#4f5868', '#a98457'),
        S('plaster', '#f4eee0', '#4f3a30', 'tile', '#3f4858', '#b08c5e'), S('brick', '#8f4a42', '#f0e4cc', 'tile', '#4f5966', '#8f6446'), S('deco', '#dfe0cc', '#a33d33', 'flat', '#aeb0a0', '#b98a5e'),
        S('glass', '#dcdcd8', '#5a4a78', 'flat', '#acaab4', '#cfc8ba'), S('white', '#f3f0ea', '#d8708c', 'flat', '#d0c8c8', '#dcd8cc'), S('white', '#f7f3ee', '#f09a4a', 'flat', '#d8d2cc', '#e8e4de'),
    ]];
    const styleOf = (era, sd) => STYLES[sd][Math.max(2, Math.min(10, era || 2))];
    const glow = (c, x, y, r, rgb, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
    const flower = (c, x, y, col) => { for (let i = 0; i < 5; i++) ell(c, x + Math.cos(i * TAU / 5) * 1.8, y + Math.sin(i * TAU / 5) * 1.8, 1.4, 1.4, col); ell(c, x, y, 1, 1, '#ffd55c'); };

    // =====================================================================
    // Outside
    // =====================================================================
    // wall fills a piece of wall in the manner of an era.
    function wall(c, s, x, y, w, h) {
        box(c, x, y, w, h, s.how === 'white' ? 7 : 1.6, vgrad(c, y, y + h, shade(s.wall, 1.04), shade(s.wall, 0.86)), INK, 1.8);
        c.save(); c.beginPath(); c.rect(x + 1, y + 1, w - 2, h - 2); c.clip();
        const r = rng(Math.round(w + h * 3));
        if (s.how === 'clay') for (let i = 0; i < w * h / 200; i++) { const a = x + r() * w, b = y + r() * h; line(c, [a - 4, b, a + 3, b - 1], 'rgba(96,66,44,0.3)', 1); }
        if (s.how === 'plank') for (let i = 9; i < w; i += 9) line(c, [x + i, y, x + i, y + h], shade(s.wall, 0.74), 1.1);
        if (s.how === 'beam') { for (let i = 0; i <= w; i += w / Math.max(1, Math.round(w / 48))) line(c, [x + i, y, x + i, y + h], s.trim, 4); for (const k of [0.04, 0.96]) line(c, [x, y + h * k, x + w, y + h * k], s.trim, 4); }
        if (s.how === 'plaster') { c.fillStyle = '#6b5344'; c.fillRect(x, y + h - 19, w, 19); for (let i = 5; i < w; i += 6) line(c, [x + i, y + h - 19, x + i, y + h], '#4f3a30', 1.2); line(c, [x, y + h - 19, x + w, y + h - 19], INK, 1.4); }
        if (s.how === 'brick') for (let j = 0, k = y + 6; k < y + h; k += 6, j++) { line(c, [x, k, x + w, k], shade(s.wall, 0.78), 0.8); for (let i = j % 2 ? 6 : 0; i < w; i += 12) line(c, [x + i, k - 6, x + i, k], shade(s.wall, 0.78), 0.8); }
        if (s.how === 'deco') { for (const k of [0.1, 0.16, 0.9]) line(c, [x, y + h * k, x + w, y + h * k], s.trim, 1.8); }
        if (s.how === 'glass') { for (let i = 36; i < w; i += 36) line(c, [x + i, y, x + i, y + h], shade(s.wall, 0.8), 1.4); line(c, [x, y + h * 0.5, x + w, y + h * 0.5], shade(s.wall, 0.84), 1.2); }
        if (s.how === 'white') { line(c, [x, y + h - 6, x + w, y + h - 6], s.trim, 2.2); for (let i = 72; i < w; i += 72) line(c, [x + i, y, x + i, y + h], 'rgba(90,100,110,0.3)', 1); }
        c.restore();
    }
    // slope is a roof that faces us, from the ridge down to the eaves.
    function slope(c, s, half, eave, top) {
        const tile = s.roof === 'tile', up = half * (tile ? 0.84 : 0.9), lift = tile ? 9 : 0, col = s.top;
        const edge = () => { c.beginPath(); c.moveTo(-half, eave - lift); c.quadraticCurveTo(-half * 0.86, eave + (tile ? 2 : 0), -half * 0.6, eave + 1); c.lineTo(half * 0.6, eave + 1); c.quadraticCurveTo(half * 0.86, eave + (tile ? 2 : 0), half, eave - lift); c.quadraticCurveTo(up + (tile ? 5 : 0), (eave + top) / 2, up, top); c.lineTo(-up, top); c.quadraticCurveTo(-up - (tile ? 5 : 0), (eave + top) / 2, -half, eave - lift); c.closePath(); };
        edge(); c.fillStyle = vgrad(c, top, eave, shade(col, 1.16), shade(col, 0.82)); c.fill();
        c.save(); edge(); c.clip();
        if (tile) { for (let i = -15; i <= 15; i++) line(c, [i * up / 15, top, i * half / 15, eave], shade(col, 0.66), 1.5); for (let y = top + 9; y < eave; y += 9) line(c, [-half, y, half, y], shade(col, 0.78), 1); }
        else for (let y = top + 10, n = 0; y < eave + 4; y += 10, n++) { line(c, [-half, y, half, y], shade(col, 0.66), 1.3); for (let x = -half + (n % 2 ? 0 : 7); x < half; x += 14) { line(c, [x, y - 10, x, y], shade(col, 0.74), 0.9); if (hash(x | 0, n, 3) > 0.84) { c.fillStyle = 'rgba(255,240,214,0.12)'; c.fillRect(x, y - 10, 14, 10); } } }
        if (Art.season === 3) { c.fillStyle = 'rgba(244,248,250,0.93)'; c.beginPath(); c.moveTo(-half, top - 4); c.lineTo(half, top - 4); c.lineTo(half, top + (eave - top) * 0.42); for (let i = 8; i >= -8; i--) c.quadraticCurveTo((i + 0.5) * half / 8, top + (eave - top) * (0.5 + 0.08 * Math.sin(i * 2)), i * half / 8, top + (eave - top) * 0.42); c.fill(); }
        c.restore();
        edge(); c.strokeStyle = INK; c.lineWidth = 1.9; c.stroke();
        box(c, -up - 4, top - 5, up * 2 + 8, 9, 3, shade(col, 0.7), INK, 1.6);
        if (tile) for (const d of [-1, 1]) smooth(c, [d * up, top - 5, d * (up + 9), top - 13, d * (up + 6), top + 4], shade(col, 0.7), INK, 1.4);
    }
    // gable is a smaller roof across the big one, over the door.
    function gable(c, s, half, eave, top) {
        const col = s.top || '#b08a55', bend = s.roof === 'tile' ? 6 : 0;
        poly(c, [-half + 9, eave + 2, 0, top + 11, half - 9, eave + 2], vgrad(c, top, eave, shade(s.wall, 1.02), shade(s.wall, 0.88)), INK, 1.5);
        if (s.how === 'beam') for (const k of [-0.5, 0, 0.5]) line(c, [k * half * 0.9, eave, k * half * 0.9, eave + (top - eave) * (0.85 - Math.abs(k))], s.trim, 3);
        for (const d of [-1, 1]) { c.beginPath(); c.moveTo(0, top - 5); c.quadraticCurveTo(d * half * 0.55, (eave + top) / 2 + bend, d * (half + 6), eave - bend); c.lineTo(d * (half + 2), eave + 6 - bend * 0.6); c.quadraticCurveTo(d * half * 0.5, (eave + top) / 2 + 9 + bend, 0, top + 8); c.closePath(); c.fillStyle = shade(col, d < 0 ? 0.95 : 0.8); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke(); }
        if (Art.season === 3) smooth(c, [-half * 0.4, (eave + top) / 2 - 8, 0, top - 10, half * 0.4, (eave + top) / 2 - 8, 0, top - 1], '#f3f7f9', '#b8c4cc', 0.8);
    }
    // flat is a roof one can walk on, with what the era leaves up there.
    function flat(c, s, era, sd, seed) {
        const hi = shade(s.top, 1.12), edge = s.how === 'white' ? 14 : 2;
        box(c, -X - 3, TOP, X * 2 + 6, H - 60, edge, vgrad(c, TOP, EAVE - 20, hi, s.top), INK, 1.9);
        box(c, -X + 5, TOP + 8, X * 2 - 10, H - 76, edge, shade(s.top, 0.9), 'rgba(43,39,48,0.35)', 1);
        for (let y = TOP + 34; y < EAVE - 34; y += 26) line(c, [-X + 6, y, X - 6, y], 'rgba(43,39,48,0.12)', 1);
        const unit = (x, y) => { box(c, x - 14, y - 18, 28, 18, 2, '#c9cdd0', INK, 1.4); ell(c, x - 4, y - 9, 6, 6, '#8f979d', INK, 1.1); for (let i = 0; i < 3; i++) line(c, [x - 4, y - 9, x - 4 + Math.cos(i * 2.1) * 5, y - 9 + Math.sin(i * 2.1) * 5], '#dfe3e6', 1.4); for (let i = 0; i < 3; i++) line(c, [x + 5, y - 14 + i * 4, x + 11, y - 14 + i * 4], '#8f979d', 1.2); };
        const glassTop = (x, y) => { poly(c, [x - 22, y, x - 16, y - 20, x + 16, y - 20, x + 22, y], '#8fb8c8', INK, 1.5); for (const k of [-0.33, 0.33]) line(c, [x + k * 34, y - 20, x + k * 44, y], '#e8eef0', 1.3); poly(c, [x - 17, y - 3, x - 13, y - 17, x - 7, y - 17, x - 10, y - 3], 'rgba(255,255,255,0.35)'); };
        if (era === 7) { unit(94, -196); glassTop(-78, -178); limb(c, 24, -178, 24, -206, 3, '#6b7078'); limb(c, 24, -205, 32, -208, 3, '#6b7078'); }
        else if (era === 8) { unit(100, -196); unit(66, -196); for (const x of [-104, -66]) for (const y of [-196, -160]) poly(c, [x - 16, y, x - 12, y - 18, x + 18, y - 18, x + 14, y], '#3f5f94', INK, 1.4); limb(c, 28, -186, 28, -210, 2, '#6b7078'); ell(c, 28, -212, 8, 5, '#f0f0ee', INK, 1.3, -0.5); }
        else { // gardens and panels
            for (const x of [-86, 86]) { box(c, x - 40, -206, 80, 58, 9, '#7fa86a', INK, 1.5); const r = rng(seed + x + 200); for (let i = 0; i < 9; i++) ell(c, x - 32 + r() * 64, -200 + r() * 44, 6 + r() * 4, 5 + r() * 3, ['#5f9450', '#8fbf6a', '#74a85c'][i % 3], 'rgba(43,39,48,0.4)', 0.8); for (let i = 0; i < 5; i++) flower(c, x - 30 + r() * 60, -196 + r() * 38, ['#ffd0dc', '#fff', s.trim][i % 3]); }
            ell(c, 0, -178, 30, 20, era > 9 ? '#a8dcf0' : '#9fc8d0', INK, 1.6); ell(c, -8, -185, 12, 6, 'rgba(255,255,255,0.5)'); if (era > 9) ell(c, 0, -178, 34, 23, null, s.trim, 1.6);
        }
        if (Art.season === 3) { const r = rng(seed + 3); for (let i = 0; i < 7; i++) ell(c, -110 + i * 36, TOP + 22 + r() * 90, 20 + r() * 14, 8 + r() * 6, 'rgba(244,248,250,0.85)'); }
        // The top of the front wall.
        if (s.how === 'deco') { wall(c, s, -X, EAVE - 26, X * 2, 28); poly(c, [-66, EAVE - 24, -66, EAVE - 42, -44, EAVE - 42, -44, EAVE - 54, 44, EAVE - 54, 44, EAVE - 42, 66, EAVE - 42, 66, EAVE - 24], vgrad(c, EAVE - 54, EAVE - 24, shade(s.wall, 1.06), s.wall), INK, 1.8); for (const k of [-1, 1]) for (const x of [52, 57, 62]) line(c, [k * x, EAVE - 40, k * x, EAVE - 25], s.trim, 1.6); }
        else { box(c, -X - 4, EAVE - 24, X * 2 + 8, 26, s.how === 'white' ? 11 : 2, vgrad(c, EAVE - 24, EAVE + 2, shade(s.wall, 1.05), shade(s.wall, 0.92)), INK, 1.8); if (s.how === 'white') line(c, [-X + 6, EAVE - 3, X - 6, EAVE - 3], s.trim, 2.6); }
    }
    // pane is a window: planks and holes at first, then paper or glass.
    function pane(c, s, sd, x, y, w, h, lit) {
        const early = s.how === 'clay' || s.how === 'plank' && s.roof === 'thatch', paper = sd && (s.roof === 'tile');
        box(c, x - w / 2 - 2.6, y - h - 2.6, w + 5.2, h + 5.2, s.how === 'white' ? 6 : 1.6, s.how === 'glass' ? '#5f6b78' : s.trim === '#efe3cb' || s.trim === '#f0e4cc' ? s.trim : shade(s.trim, 1.1), INK, 1.4);
        box(c, x - w / 2, y - h, w, h, s.how === 'white' ? 4.4 : 1, lit ? LIT : early ? '#3a2c2c' : paper ? PAPER : vgrad(c, y - h, y, '#87a8b6', GLASS), INK, 1);
        if (early) for (let i = 1; i < 4; i++) line(c, [x - w / 2 + i * w / 4, y - h, x - w / 2 + i * w / 4, y], s.trim, 1.8);
        else if (paper) { for (let i = 1; i < Math.round(w / 7); i++) line(c, [x - w / 2 + i * 7, y - h, x - w / 2 + i * 7, y], '#6b4b38', 1); for (let i = 1; i < 4; i++) line(c, [x - w / 2, y - h * i / 4, x + w / 2, y - h * i / 4], '#6b4b38', 1); }
        else if (s.how === 'beam' || s.how === 'brick') { line(c, [x, y - h, x, y], s.trim, 1.6); line(c, [x - w / 2, y - h * 0.5, x + w / 2, y - h * 0.5], s.trim, 1.6); }
        if (!lit && !early && !paper) poly(c, [x - w * 0.36, y - 2, x - w * 0.16, y - h + 2, x + w * 0.02, y - h + 2, x - w * 0.18, y - 2], 'rgba(255,255,255,0.24)');
    }
    // awning, striped, over a window or a stall.
    function awning(c, x, y, w, col, sd) {
        const n = Math.max(3, Math.round(w / 13)), k = w / n;
        poly(c, [x - w / 2 + 5, y - 15, x + w / 2 - 5, y - 15, x + w / 2 + 2, y, x - w / 2 - 2, y], PAPER, INK, 1.4);
        for (let i = 0; i < n; i++) {
            const a = x - w / 2 + i * k, on = sd || i % 2 === 0, x0 = x - w / 2 + 5 + i * (w - 10) / n;
            if (on) poly(c, [x0, y - 14.4, x0 + (w - 10) / n, y - 14.4, a + k, y, a, y], col);
            c.beginPath(); c.arc(a + k / 2, y, k / 2, 0, Math.PI); c.fillStyle = on ? shade(col, 0.92) : PAPER; c.fill(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke();
        }
    }
    const loaf = (c, x, y, k = 1, col = '#c98a42') => { ell(c, x, y, 6 * k, 3.6 * k, col, INK, 1); for (const d of [-2.4, 0, 2.4]) line(c, [x + d * k - 0.8, y - 2 * k, x + d * k + 0.8, y + 0.4 * k], '#f3d59a', 1 * k); };
    const crate = (c, x, y, cols) => { box(c, x - 12, y - 11, 24, 11, 1, '#a4754c', INK, 1.3); line(c, [x - 11, y - 5.6, x + 11, y - 5.6], '#80573a', 1.2); for (let i = 0; i < 7; i++) ell(c, x - 9 + (i % 4) * 6, y - 11 - (i > 3 ? 4 : 0) + (i > 3 ? 0 : 0), 3.4, 3.2, cols[i % cols.length], INK, 0.9); };
    const barrel = (c, x, y) => { smooth(c, [x - 8, y, x - 10, y - 9, x - 8, y - 19, x + 8, y - 19, x + 10, y - 9, x + 8, y], vgrad(c, y - 19, y, '#b07c4c', '#855a38'), INK, 1.4); for (const k of [-4, -15]) line(c, [x - 9, y + k, x + 9, y + k], '#4a4650', 1.7); ell(c, x, y - 19, 8, 2.6, '#c89a66', INK, 1.1); };
    const lantern = (c, x, y, col = '#c8453a', k = 1) => { line(c, [x, y - 13 * k, x, y - 9 * k], INK, 1); smooth(c, [x - 5 * k, y - 8 * k, x - 6.6 * k, y, x - 5 * k, y + 8 * k, x + 5 * k, y + 8 * k, x + 6.6 * k, y, x + 5 * k, y - 8 * k], col, INK, 1.2); for (const d of [-4, 0, 4]) line(c, [x - 6 * k, y + d * k, x + 6 * k, y + d * k], shade(col, 0.76), 0.8); for (const d of [-9, 8]) box(c, x - 3.4 * k, y + d * k, 6.8 * k, 2 * k, 0.6, '#3a3038', INK, 0.7); };
    // noren is the split curtain over a door in the East.
    const noren = (c, x, y, w, col, mark) => { line(c, [x - w / 2 - 3, y, x + w / 2 + 3, y], '#5f4636', 2.4); for (let i = 0; i < 3; i++) { const a = x - w / 2 + i * w / 3; box(c, a + 0.5, y, w / 3 - 1, 15, 0.8, col, INK, 1); } mark(x, y + 7.6); };
    const steamMark = (c, x, y, k, col) => { c.beginPath(); c.arc(x, y + 1.6 * k, 5 * k, 0.1, Math.PI - 0.1); c.strokeStyle = col; c.lineWidth = 1.7 * k; c.stroke(); for (const d of [-2.6, 0, 2.6]) { c.beginPath(); c.moveTo(x + d * k, y + 2 * k); c.quadraticCurveTo(x + (d + 1.6) * k, y - 0.6 * k, x + d * k, y - 2.4 * k); c.quadraticCurveTo(x + (d - 1.6) * k, y - 4 * k, x + d * k, y - 5.6 * k); c.stroke(); } };
    // emblem is the picture on the sign of each kind, about 18 pixels wide.
    function emblem(c, kind, sd, x, y, k = 1) {
        c.save(); c.translate(x, y); c.scale(k, k);
        if (kind === BAKERY) loaf(c, 0, 0, 1.5);
        else if (kind === SCHOOL) { smooth(c, [-9, -4, -4, -6, 0, -4, 4, -6, 9, -4, 9, 5, 4, 3.4, 0, 5, -4, 3.4, -9, 5], PAPER, INK, 1.2); line(c, [0, -4, 0, 5], INK, 1); for (const d of [-1, 1]) for (const e of [-2, 0.6]) line(c, [d * 2, e, d * 7, e - 0.6], '#8a7a6a', 0.8); }
        else if (kind === MARKET) { smooth(c, [-9, -2, -7, 6, 7, 6, 9, -2], '#b98a55', INK, 1.2); line(c, [-8, 2, 8, 2], '#80573a', 1); for (const [a, b] of [[-5, '#c8503c'], [0, '#8aa552'], [5, '#d99a3a']]) ell(c, a, -3, 3.4, 3.2, b, INK, 0.9); }
        else if (kind === TAVERN) { if (sd) { smooth(c, [-4, 7, -5, 0, -2, -3, -2, -7, 2, -7, 2, -3, 5, 0, 4, 7], PAPER, INK, 1.2); line(c, [-4, 2, 4, 2], '#35466e', 1.4); ell(c, 9, 5, 3, 2.4, PAPER, INK, 1); } else { box(c, -6, -5, 11, 12, 1.6, '#d9a441', INK, 1.3); c.beginPath(); c.arc(6, 1, 3.6, -1.4, 1.4); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); for (const d of [-4, 0, 3.4]) ell(c, d, -6, 3, 2.6, '#fffaf0', INK, 0.8); } }
        else if (kind === BATH) steamMark(c, 0, 1, 1.35, '#fffaf0');
        else { for (const [d, a, col] of [[-5, -0.15, '#f6eeda'], [5, 0.15, '#e3b04a']]) { c.save(); c.translate(d, d > 0 ? 1.6 : -1); c.rotate(a); smooth(c, [-5, -5, 0, -6, 5, -5, 4, 2, 0, 7, -4, 2], col, INK, 1.2); for (const e of [-2, 2]) line(c, [e - 1.2, -1.4, e + 1.2, -1.4], INK, 1.2); c.beginPath(); c.arc(0, d > 0 ? 4.6 : 1.4, 2.2, d > 0 ? Math.PI + 0.3 : 0.3, d > 0 ? TAU - 0.3 : Math.PI - 0.3); c.strokeStyle = INK; c.lineWidth = 1.1; c.stroke(); c.restore(); } }
        c.restore();
    }
    // sign is the board with its name, over the door.
    function sign(c, s, kind, sd, name, y, lit) {
        const modern = s.roof === 'flat', w = 118, col = COLOR[kind], ink = modern && lit ? '#fff6d8' : '#fffaf0';
        if (modern) { box(c, -w / 2, y - 21, w, 21, s.how === 'white' ? 9 : 3, lit ? shade(col, 1.1) : shade(col, 0.85), INK, 1.7); box(c, -w / 2 + 2.4, y - 18.6, w - 4.8, 16.2, s.how === 'white' ? 7 : 2, null, lit ? 'rgba(255,246,216,0.95)' : 'rgba(255,250,240,0.5)', 1.3); }
        else { box(c, -w / 2, y - 21, w, 21, 3, vgrad(c, y - 21, y, shade(col, 1.05), shade(col, 0.8)), INK, 1.7); box(c, -w / 2 + 2.6, y - 18.4, w - 5.2, 15.8, 2, null, 'rgba(255,240,206,0.65)', 1); }
        emblem(c, kind, sd, -w / 2 + 15, y - 10.5, 0.82);
        c.font = '700 11px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink;
        c.fillText(name, 9, y - 10, w - 38);
    }
    // door: open while there is someone to serve, shut the rest of the time.
    function door(c, s, sd, kind, open, lit) {
        const w = 34, h = 45, slide = sd && s.roof !== 'flat', x = -w / 2;
        box(c, x - 4, -h - 4, w + 8, h + 5, s.how === 'white' ? 8 : 1.6, s.how === 'glass' || s.how === 'white' ? s.trim : shade(s.trim, 0.94), INK, 1.6);
        box(c, x, -h, w, h, s.how === 'white' ? 5 : 1, open ? (lit ? '#e8a955' : '#4a3832') : '#5b4636', INK, 1.2);
        if (open) {
            if (lit) glow(c, 0, -18, 24, '255,214,130', 0.6);
            for (const d of [-1, 1]) { const a = d > 0 ? w / 2 - 5 : -w / 2; if (s.roof === 'flat') box(c, a, -h + 1, 5, h - 2, 0.6, 'rgba(190,220,230,0.75)', INK, 1); else box(c, a, -h + 1, 5, h - 1, 0.6, slide ? PAPER : '#8a5f40', INK, 1); }
        } else for (const d of [-1, 1]) {
            const a = d > 0 ? 0 : x;
            if (s.roof === 'flat') { box(c, a + 0.6, -h + 1, w / 2 - 1.2, h - 1, 1, '#7f9daa', INK, 1); line(c, [d * 3, -26, d * 3, -16], '#e8ecee', 1.8); }
            else if (slide) { box(c, a, -h, w / 2, h, 0.6, PAPER, INK, 1.1); for (const e of [5.6, 11.2]) line(c, [a + e, -h, a + e, -8], '#6b4b38', 1); for (let y = -h + 9; y < -8; y += 9) line(c, [a, y, a + w / 2, y], '#6b4b38', 1); box(c, a, -9, w / 2, 9, 0.6, '#7a5a42', INK, 1); }
            else { box(c, a, -h, w / 2, h, 0.6, '#8a5f40', INK, 1.1); for (const e of [5.6, 11.2]) line(c, [a + e, -h, a + e, 0], '#6b4530', 1); ell(c, d * 3.6, -21, 1.4, 1.4, GOLD, INK, 0.7); }
        }
        if (!open) { box(c, -9, -h + 13, 18, 9, 1.4, PAPER, INK, 1); line(c, [-5.6, -h + 17.5, 5.6, -h + 17.5], '#a8433a', 2); }
        box(c, -21, -1.5, 42, 5, 1.4, '#a9a29c', INK, 1.2);
    }
    // front draws what tells one kind from another, at both sides of the door.
    function front(c, s, kind, era, sd, lit) {
        const col = COLOR[kind], modern = s.roof === 'flat';
        if (kind === BAKERY) {
            for (const d of [-1, 1]) {
                pane(c, s, sd && 0, d * 78, -14, 82, 28, lit);
                box(c, d * 78 - 40, -17, 80, 4, 0.8, '#a4754c', INK, 1); for (let i = 0; i < 5; i++) loaf(c, d * 78 - 31 + i * 15.6, -20, 0.95, ['#c98a42', '#b8742f', '#dda55a'][i % 3]);
                if (d > 0) for (let i = 0; i < 3; i++) { ell(c, 60 + i * 18, -29, 6, 4, ['#f6d8c8', '#e8b2a0', '#f6ecc8'][i], INK, 1); ell(c, 60 + i * 18, -33, 1.8, 1.8, '#c8453a', INK, 0.7); } else for (const x of [-104, -86, -68]) { limb(c, x, -27, x + 9, -37, 3.6, '#d09a50'); }
                awning(c, d * 78, -45, 96, col, sd);
            }
        } else if (kind === SCHOOL) {
            for (const x of [-116, -82, -48, 48, 82, 116]) { pane(c, s, sd, x, -14, 22, 32, lit); if (!modern) box(c, x - 14, -13, 28, 3.4, 0.8, s.trim, INK, 1); }
            for (const d of [-1, 1]) for (const x of [116, 82, 48]) { flower(c, d * x - 5, -3, '#f0a0b4'); flower(c, d * x + 5, -4, '#fff'); ell(c, d * x, -1, 11, 3, '#6f9a56', INK, 0.9); }
        } else if (kind === MARKET) {
            for (const d of [-1, 1]) {
                box(c, d * 80 - 50, -40, 100, 40, 1.6, lit ? '#a8703c' : '#4a3832', INK, 1.5); if (lit) glow(c, d * 80, -22, 40, '255,214,130', 0.5);
                line(c, [d * 80 - 48, -27, d * 80 + 48, -27], '#80573a', 2.4); for (let i = 0; i < 7; i++) { const x = d * 80 - 41 + i * 13.6; if (i % 2) smooth(c, [x - 3.6, -28, x - 4.6, -33, x - 2, -36, x + 2, -36, x + 4.6, -33, x + 3.6, -28], ['#a65f42', '#6a8a92', '#d8c8a0'][i % 3], INK, 0.9); else box(c, x - 4.4, -35, 8.8, 7.4, 0.8, ['#b98a55', '#c8593f', '#7f9f6a'][(i / 2) % 3], INK, 0.9); }
                crate(c, d * 54 - 4 * d, 2, ['#c8503c', '#d8683f']); crate(c, d * 80, 3, ['#e2a03a', '#d98a2e']); crate(c, d * 108, 2, ['#8aa552', '#a8bf62']);
                awning(c, d * 80, -45, 112, d > 0 ? col : '#b5533c', sd);
            }
        } else if (kind === TAVERN) {
            for (const d of [-1, 1]) for (const x of [58, 104]) { pane(c, s, sd, d * x, -16, 30, 24, lit); if (!sd && !modern) for (const e of [-1, 1]) line(c, [d * x - 15, -28 + e * 8, d * x + 15, -28 - e * 8], '#6b4a38', 0.9); }
            if (sd && !modern) { for (const x of [-126, -34, 34, 126]) lantern(c, x, -42, '#c8453a', 0.9); noren(c, 0, -46, 36, '#35466e', (x, y) => { ell(c, x, y, 4, 4, null, '#f6eeda', 1.5); }); for (const [x, y] of [[-112, 2], [-94, 2], [-103, -12]]) { barrel(c, x, y); ell(c, x, y - 9, 4.6, 4.2, PAPER, '#a8433a', 1.1); } }
            else { barrel(c, -128, 2); barrel(c, -108, 3); if (!modern) { limb(c, 32, -56, 50, -56, 2.4, '#4a4650'); for (const x of [36, 48]) line(c, [x, -55, x, -50], INK, 1); box(c, 31, -50, 22, 19, 2, '#8a5f40', INK, 1.4); emblem(c, TAVERN, 0, 42, -40, 0.78); } else { box(c, 116, -52, 24, 34, 5, '#2f2a3a', INK, 1.4); emblem(c, TAVERN, sd, 128, -35, 0.95); } }
        } else if (kind === BATH) {
            for (const d of [-1, 1]) { for (const x of [50, 84, 118]) { const a = d * x; if (sd && !modern) pane(c, s, sd, a, -22, 24, 18, lit); else { c.beginPath(); c.moveTo(a - 11, -12); c.lineTo(a - 11, -30); c.arc(a, -30, 11, Math.PI, 0); c.lineTo(a + 11, -12); c.closePath(); c.fillStyle = lit ? LIT : '#7fb0b8'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); line(c, [a, -40, a, -12], s.trim, 1.3); } }
                for (const [x, r] of [[134, 8], [122, 6], [70, 6]]) ell(c, d * x, 0, r, r * 0.7, '#a8a4a0', INK, 1.2); }
            if (sd) noren(c, 0, -46, 36, '#3f5f9c', (x, y) => steamMark(c, x, y, 0.95, '#f6eeda')); else for (const d of [-1, 1]) { box(c, d * 28 - 4, -56, 8, 56, 2, '#d8d2c6', INK, 1.4); for (const y of [-56, -4]) box(c, d * 28 - 6, y, 12, 5, 1, '#e8e2d6', INK, 1.1); }
        } else {
            for (const d of [-1, 1]) {
                for (const [x, col2] of [[62, '#a33d4a'], [106, '#35538a']]) { box(c, d * x - 15, -44, 30, 38, 1.4, PAPER, INK, 1.5); box(c, d * x - 12, -41, 24, 25, 0.8, col2); emblem(c, STAGE, sd, d * x, -28, 0.85); for (const y of [-13, -10]) line(c, [d * x - 9, y, d * x + 9, y], '#8a7a6a', 1); }
                if (sd && !modern) { for (const [x, b] of [[40, '#c8453a'], [84, '#e2b24e'], [134, '#4f7a9a']]) { limb(c, d * x, 2, d * x, -78, 2, '#7a5a42'); box(c, d * x + (d > 0 ? 1 : -13), -76, 12, 46, 0.8, b, INK, 1.1); for (const y of [-68, -58, -48, -38]) ell(c, d * x + (d > 0 ? 7 : -7), y, 2.6, 2.6, '#fffaf0'); } }
                else smooth(c, [d * 17, -48, d * 34, -48, d * 33, -26, d * 25, -18, d * 30, 0, d * 21, 0, d * 20, -20], '#a33d4a', INK, 1.4);
            }
        }
    }
    // above is what each kind has on its roof.
    function above(c, s, kind, sd) {
        const chimney = (x, y, h) => { box(c, x - 11, y - h, 22, h, 1.4, s.how === 'white' ? '#dfe4e2' : '#9a5a48', INK, 1.6); if (s.how !== 'white') for (let i = 6, j = 0; i < h; i += 6, j++) { line(c, [x - 10, y - i, x + 10, y - i], '#7a4236', 0.8); line(c, [x + (j % 2 ? -4 : 4), y - i, x + (j % 2 ? -4 : 4), y - i + 6], '#7a4236', 0.8); } box(c, x - 13, y - h - 5, 26, 6, 1.4, '#a9a29c', INK, 1.4); ell(c, x, y - h - 4, 7, 2, DARK); };
        if (kind === BAKERY) chimney(98, -160, 58);
        else if (kind === BATH) { chimney(-98, -160, 62); chimney(-70, -160, 48); }
        else if (kind === SCHOOL && s.roof !== 'flat') { // the bell
            const y = TOP + 6; box(c, -17, y - 32, 34, 34, 1.4, s.wall, INK, 1.6); box(c, -11, y - 28, 22, 22, 1, DARK, INK, 1.1); smooth(c, [-6, y - 9, -4, y - 21, 4, y - 21, 6, y - 9, 0, y - 7], GOLD, INK, 1.3); ell(c, 0, y - 7, 1.8, 1.8, '#8a6a2e', INK, 0.8);
            if (s.roof === 'tile') { poly(c, [-27, y - 30, -14, y - 48, 14, y - 48, 27, y - 30, 20, y - 28, -20, y - 28], s.top, INK, 1.6); } else { poly(c, [-23, y - 30, 0, y - 60, 23, y - 30], s.top || '#b08a55', INK, 1.6); ell(c, 0, y - 60, 2.4, 2.4, GOLD, INK, 0.9); }
        } else if (kind === SCHOOL) { ell(c, 0, EAVE - 46, 13, 13, '#fffaf0', INK, 1.8); line(c, [0, EAVE - 46, 0, EAVE - 54], INK, 1.7); line(c, [0, EAVE - 46, 6, EAVE - 43], INK, 1.7); }
        else if (kind === MARKET || kind === STAGE) { const y = s.roof === 'flat' ? TOP + 6 : TOP; for (let i = 0; i < 5; i++) { const x = -104 + i * 52; limb(c, x, y, x, y - 26, 1.8, '#6b4a38'); smooth(c, [x + 1, y - 26, x + 9, y - 24, x + 17, y - 26, x + 13, y - 20, x + 17, y - 14, x + 9, y - 15, x + 1, y - 13], ['#c8503c', '#e2b24e', '#4f7a9a', '#64865a', '#a878c0'][i], INK, 1.1); } }
    }
    // town draws a building from outside.
    function town(c, kind, era, sd, name, lit, open) {
        const s = styleOf(era, sd), modern = s.roof === 'flat';
        c.fillStyle = 'rgba(24,22,36,0.22)'; c.fillRect(-X + 5, -4, X * 2, 11);
        if (modern) flat(c, s, era, sd, kind * 7);
        wall(c, s, -X + (modern ? 0 : 5), EAVE - (modern ? 0 : 6), X * 2 - (modern ? 0 : 10), -EAVE + (modern ? 0 : 6));
        front(c, s, kind, era, sd, lit);
        door(c, s, sd, kind, open, lit);
        if (kind === TAVERN && sd && !modern) noren(c, 0, -46, 36, '#35466e', (x, y) => ell(c, x, y, 4, 4, null, PAPER, 1.5));
        if (kind === BATH && sd) noren(c, 0, -46, 36, '#3f5f9c', (x, y) => steamMark(c, x, y, 0.95, PAPER));
        if (s.roof === 'thatch') { thatch(c, X + 9, X * 0.62, TOP, EAVE + 4, kind); above(c, s, kind, sd); for (const d of [-1, 1]) limb(c, d * 52, -40, d * 52, -68, 2.6, '#6b4a38'); sign(c, s, kind, sd, name, -50, lit); }
        else if (!modern) { slope(c, s, X + 11, EAVE + 2, TOP); above(c, s, kind, sd); gable(c, s, 78, EAVE - 2, -152); sign(c, s, kind, sd, name, -70, lit); }
        else { above(c, s, kind, sd); sign(c, s, kind, sd, name, EAVE + 2, lit); }
    }
    // townLife is what moves outside: smoke, steam, lanterns and lights.
    function townLife(c, kind, era, sd, t, lit, open) {
        const s = styleOf(era, sd), modern = s.roof === 'flat';
        const puff = (x, y, col, n, k) => { for (let i = 0; i < n; i++) { const p = (t * 0.16 + i / n) % 1; c.globalAlpha = Math.sin(p * Math.PI) * 0.5; ell(c, x + Math.sin(p * 5 + i) * 6 + p * 16, y - p * 46, (5 + p * 11) * k, (4 + p * 9) * k, col); } c.globalAlpha = 1; };
        if (kind === BAKERY && open) puff(98, -224, '#e6e2dc', 5, 1);
        if (kind === BATH && open) { puff(-98, -228, '#f4f7f8', 5, 1); puff(-70, -214, '#f4f7f8', 4, 0.8); }
        if (!lit) return;
        if (kind === TAVERN && sd && !modern) for (const x of [-126, -34, 34, 126]) glow(c, x, -42, 26 + Math.sin(t * 5 + x) * 1.5, '255,120,80', 0.42);
        if (kind === STAGE && open) for (let i = 0; i < 17; i++) { const on = (i + Math.floor(t * 5)) % 3 !== 0; if (modern) { const x = -64 + i * 8; for (const y of [EAVE - 21, EAVE + 4]) { ell(c, x, y, 2, 2, on ? '#fff3b0' : '#b98a3a'); } if (on && i % 3 === 0) glow(c, x, EAVE - 8, 18, '255,226,130', 0.25); } }
        if (modern && open) glow(c, 0, EAVE - 8, 74, kind === TAVERN ? '255,110,120' : '255,226,170', 0.16 + (kind === TAVERN && Math.sin(t * 17) > 0.96 ? -0.1 : 0));
    }

    // =====================================================================
    // Inside
    // =====================================================================
    // townRoom is the floor and the walls at the back; origin as outside.
    function townRoom(c, kind, era, sd, lit) {
        const s = styleOf(era, sd), W2 = X - T, col = COLOR[kind], early = s.roof === 'thatch';
        const inner = kind === BATH ? (sd ? '#c9b48e' : '#b9c4c2') : kind === STAGE ? '#6a4450' : s.how === 'brick' ? '#d9c4a0' : s.wall;
        c.save(); c.beginPath(); c.rect(-W2 - 2, -H + 20, W2 * 2 + 4, H - 20); c.clip();
        if (kind === BATH) { c.fillStyle = '#a9a7a2'; c.fillRect(-X, -H, X * 2, H); for (let j = 0; j < 14; j++) for (let i = 0; i < 18; i++) { const x = -X + i * 17 + (j % 2) * 8, y = -H + j * 17; box(c, x, y, 16, 16, 2.4, ['#b7b4ae', '#aeaba6', '#bfbcb6'][hash(i, j, kind) * 3 | 0]); } }
        else if (sd && kind !== MARKET && kind !== BAKERY && !early && s.roof === 'tile' && kind !== STAGE) tatami(c, -X + T, -H + T, X - T, -T + 6);
        else if (s.roof === 'flat' && kind !== STAGE) { for (let j = 0; j < 8; j++) for (let i = 0; i < 9; i++) { c.fillStyle = (i + j) % 2 ? s.floor : shade(s.floor, era === 7 && kind !== SCHOOL ? 0.72 : 0.94); c.fillRect(-X + i * T, -H + j * T, T, T); } }
        else { const f = kind === STAGE ? '#7a4a4a' : s.floor; c.fillStyle = f; c.fillRect(-X, -H, X * 2, H); for (let y = -H + 10, n = 0; y < 0; y += 10, n++) { line(c, [-X, y, X, y], shade(f, 0.82), 1); for (let x = -X + (n % 3) * 24; x < X; x += 66) line(c, [x, y - 10, x, y], shade(f, 0.82), 1); } }
        c.restore();
        // A rug, or whatever leads to the counter.
        if (kind === TAVERN || kind === SCHOOL && !sd) { box(c, -22, -50, 44, 34, 3, shade(col, 0.9), 'rgba(43,39,48,0.6)', 1.1); box(c, -18, -46, 36, 26, 2, null, 'rgba(255,236,196,0.7)', 1.2); }
        if (kind === STAGE) { box(c, -15, -100, 30, 92, 2, '#a33d4a', 'rgba(43,39,48,0.5)', 1); for (const d of [-11, 11]) line(c, [d, -99, d, -9], GOLD, 1.4); box(c, -W2, -H + 30, W2 * 2, 66, 1.4, vgrad(c, -H + 30, -H + 96, '#a87a4e', '#c0925f'), INK, 1.4); for (let x = -W2 + 14; x < W2; x += 14) line(c, [x, -H + 32, x, -H + 94], '#8d6440', 1); }
        // The pool, sunk in the floor.
        if (kind === BATH) { box(c, -8, -H + 60, 120, 104, 13, '#8f8c88', INK, 1.7); box(c, -2, -H + 67, 108, 90, 10, vgrad(c, -H + 67, -H + 157, '#4f9aa4', '#7fc4c4'), INK, 1.3); for (let i = 0; i < 9; i++) { const x = 8 + hash(i, 1, 7) * 84, y = -H + 80 + hash(i, 2, 7) * 66; line(c, [x - 7, y, x, y - 2, x + 7, y], 'rgba(240,252,250,0.55)', 1.3); } }
        // Walls.
        box(c, -X, -H - 22, X * 2, 54, 3, vgrad(c, -H - 20, -H + 32, inner, shade(inner, 0.84)), INK, 1.6);
        if (s.how === 'beam' || s.how === 'plaster' || early) for (let x = -96; x <= 96; x += 48) box(c, x - 2.4, -H - 20, 4.8, 51, 0.6, s.trim, INK, 0.9);
        line(c, [-X + 2, -H + 27, X - 2, -H + 27], shade(inner, 0.66), 3);
        for (const d of [-1, 1]) { box(c, d > 0 ? X - T : -X, -H - 16, T, H - 10, 3, vgrad(c, -H, 0, shade(inner, 0.96), shade(inner, 0.8)), INK, 1.5); box(c, d > 0 ? X - 11 : -X, -H - 24, 11, H, 2.4, s.trim, INK, 1.4); }
        box(c, -X, -H - 27, X * 2, 10, 2.4, s.trim, INK, 1.5);
        // Light comes in by the sides.
        for (const d of [-1, 1]) for (const y of [-120, -60]) { box(c, d * (X - 22) - 7, y - 24, 14, 26, 1.4, lit ? '#3d4a6a' : '#cfe4ea', INK, 1.3); line(c, [d * (X - 22), y - 24, d * (X - 22), y + 2], s.trim, 1.4); }
        if (kind === BATH && sd) { const m = -H + 4; c.save(); c.beginPath(); c.rect(-34, -H - 16, 146, 42); c.clip(); c.fillStyle = '#8fc4d8'; c.fillRect(-34, -H - 16, 146, 42); poly(c, [-6, m + 24, 38, m - 18, 50, m - 18, 96, m + 24], '#5f86b0', INK, 1.2); poly(c, [28, m - 8, 38, m - 18, 50, m - 18, 61, m - 7, 54, m - 9, 48, m - 4, 42, m - 9, 35, m - 5], '#fffaf0'); for (const x of [-20, 104]) ell(c, x, m + 22, 24, 9, '#5f8f56', INK, 1); ell(c, 88, m - 9, 5, 5, '#e2604a'); c.restore(); box(c, -34, -H - 16, 146, 42, 1, null, INK, 1.6); }
    }
    // SHELF: what stands on the shelves of each kind.
    function shelf(c, w, kind, era, sd, seed) {
        const s = styleOf(era, sd), wood = s.roof === 'flat' ? '#b8bcc0' : '#8a5f40', r = rng(seed * 9 + kind);
        box(c, -w / 2 + 1, -56, w - 2, 56, 1.6, shade(wood, 0.6), INK, 1.6);
        for (const y of [-38, -20, -3]) box(c, -w / 2 + 1, y, w - 2, 4, 0.6, wood, INK, 1);
        for (const y of [-38, -20, -3]) for (let x = -w / 2 + 9; x < w / 2 - 5; x += 13) {
            const p = r() * 4 | 0;
            if (kind === BAKERY) { if (y === -3) { smooth(c, [x - 5, y, x - 5, y - 8, x - 2, y - 11, x + 3, y - 11, x + 5, y - 7, x + 5, y], '#d8c39a', INK, 1); } else loaf(c, x, y - 3.4, 0.94, ['#c98a42', '#b8742f', '#dda55a', '#a86a34'][p]); }
            else if (kind === TAVERN) { if (y === -3) { ell(c, x, y - 5.4, 5.6, 5.4, '#a87246', INK, 1.1); ell(c, x, y - 5.4, 1.2, 1.2, INK); } else if (sd) smooth(c, [x - 3.4, y, x - 3.8, y - 6, x - 1.4, y - 9, x - 1.2, y - 13, x + 1.2, y - 13, x + 1.4, y - 9, x + 3.8, y - 6, x + 3.4, y], ['#f6eeda', '#4a6f96', '#7a4d3a', '#8fa87a'][p], INK, 0.9); else smooth(c, [x - 3, y, x - 3, y - 8, x - 1.2, y - 10, x - 1.2, y - 14, x + 1.2, y - 14, x + 1.2, y - 10, x + 3, y - 8, x + 3, y], ['#5f8a5a', '#a8593a', '#c9a24a', '#6a4a7a'][p], INK, 0.9); }
            else if (kind === BATH) { box(c, x - 5, y - 9, 10, 3.6, 1.4, '#fffaf0', INK, 0.9); box(c, x - 5, y - 5, 10, 4.4, 1.4, ['#8fc4c8', '#f0c8b0', '#cfe0b0', '#fffaf0'][p], INK, 0.9); }
            else if (p === 0) smooth(c, [x - 4, y, x - 5, y - 6, x - 2.4, y - 10, x + 2.4, y - 10, x + 5, y - 6, x + 4, y], '#a65f42', INK, 1);
            else if (p === 1) { box(c, x - 5, y - 5, 10, 5, 1, '#b5533c', INK, 0.9); box(c, x - 4.4, y - 9.6, 9, 4.6, 1, '#4a6f96', INK, 0.9); }
            else if (p === 2) { box(c, x - 4.6, y - 9, 9.2, 9, 0.8, era > 6 ? '#d0564a' : '#b98a55', INK, 0.9); if (era > 6) box(c, x - 4.4, y - 6.4, 8.8, 3.4, 0, PAPER); }
            else { ell(c, x - 2, y - 3, 3, 3, '#c8503c', INK, 0.8); ell(c, x + 3, y - 3, 3, 3, '#8aa552', INK, 0.8); ell(c, x + 0.5, y - 7, 3, 3, '#e2a03a', INK, 0.8); }
        }
    }
    // PIECES draws the furniture, by its letter in the plan: a run of w pixels
    // with its origin in the middle of the bottom of its row.
    const PIECES = {
        s: (c, w, k, e, sd) => shelf(c, w, k, e, sd, 1),
        l: (c, w, k, e, sd) => { box(c, -w / 2 + 1, -58, w - 2, 58, 1.6, '#5b3b28', INK, 1.6); const r = rng(w + 5); for (const y of [-40, -21, -3]) { for (let x = -w / 2 + 4; x < w / 2 - 6;) { const b = 3 + r() * 3, h = 10 + r() * 5; box(c, x, y - h, b, h, 0.4, ['#a8433a', '#4a6f96', '#64865a', '#cf9540', '#77659c', '#e6dcc4'][r() * 6 | 0], INK, 0.7); x += b + 0.3; } box(c, -w / 2 + 1, y, w - 2, 3.6, 0.6, '#8a5f40', INK, 0.9); } },
        o: (c, w, k, e, sd) => {
            const s = styleOf(e, sd);
            if (k === MARKET) { for (const d of [-1, 1]) crate(c, d * 16, -2, d > 0 ? ['#e2a03a', '#d98a2e'] : ['#8aa552', '#c8503c']); return; }
            if (k === BATH) { if (sd) return; for (let i = 0; i < 4; i++) { const x = -w / 2 + 22 + i * 38; smooth(c, [x - 5, -34, x, -41, x + 5, -34, x + 3, -28, x - 3, -28], GOLD, INK, 1.2); line(c, [x, -28, x, 0], 'rgba(200,238,240,0.8)', 3.4); } return; }
            if (s.roof === 'flat') { box(c, -w / 2 + 2, -52, w - 4, 52, 3, vgrad(c, -52, 0, '#d6dadc', '#a8aeb2'), INK, 1.7); for (const y of [-46, -23]) { box(c, -w / 2 + 10, y, w - 34, 18, 2, '#3a2c2c', INK, 1.3); box(c, -w / 2 + 12, y + 2, w - 38, 14, 1.4, '#d9803a'); for (let i = 0; i < 4; i++) loaf(c, -w / 2 + 20 + i * 13, y + 12, 0.7); } for (let i = 0; i < 4; i++) ell(c, w / 2 - 12, -42 + i * 10, 2.6, 2.6, i ? '#5f6b78' : '#e2604a', INK, 0.9); return; }
            smooth(c, [-w / 2 + 3, 0, -w / 2 + 3, -30, -w * 0.3, -56, w * 0.3, -56, w / 2 - 3, -30, w / 2 - 3, 0], vgrad(c, -56, 0, e < 4 ? '#c08a62' : '#b0644e', e < 4 ? '#94664a' : '#8a4a3c'), INK, 1.8);
            if (e > 3) for (let y = -48, n = 0; y < 0; y += 8, n++) for (let x = -w / 2 + 12 + (n % 2) * 8; x < w / 2 - 12; x += 17) line(c, [x, y, x + 9, y], 'rgba(70,34,30,0.4)', 1);
            c.beginPath(); c.moveTo(-19, -9); c.lineTo(-19, -20); c.arc(0, -20, 19, Math.PI, 0); c.lineTo(19, -9); c.closePath(); c.fillStyle = '#2c1c1c'; c.fill(); c.strokeStyle = shade('#a9a29c', 0.9); c.lineWidth = 3.4; c.stroke(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke();
            glow(c, 0, -14, 20, '255,150,60', 0.9); box(c, -24, -9, 48, 5, 1, '#a9a29c', INK, 1.2); for (let i = 0; i < 4; i++) limb(c, -w / 2 + 9 + i * 5, -2 - (i % 2) * 4, -w / 2 + 19 + i * 5, -2 - (i % 2) * 4, 3.4, '#8a5f40');
        },
        c: (c, w, k, e, sd) => {
            if (k === BATH) { shelf(c, w, BATH, e, sd, 3); return; }
            const s = styleOf(e, sd), flat2 = s.roof === 'flat', col = COLOR[k];
            box(c, -w / 2, -21, w, 21, flat2 ? 4 : 1.4, vgrad(c, -21, 0, flat2 ? '#f0ece4' : '#a4754c', flat2 ? '#cfc8bc' : '#80573a'), INK, 1.6);
            if (flat2) box(c, -w / 2 + 3, -13, w - 6, 5, 1, col); else for (let x = -w / 2 + 11; x < w / 2; x += 11) line(c, [x, -17, x, -2], '#6b4530', 1);
            box(c, -w / 2 - 2, -26, w + 4, 7, 2, flat2 ? '#fffaf0' : '#c39561', INK, 1.4);
            for (let x = -w / 2 + 12, i = 0; x < w / 2 - 6; x += 18, i++) {
                if (k === BAKERY) { if (i % 3 === 1) { ell(c, x, -26, 7, 2.4, '#fffaf0', INK, 0.9); smooth(c, [x - 5, -27, x - 5, -33, x + 5, -33, x + 5, -27], '#8a5a3a', INK, 1); ell(c, x, -33.4, 5, 2, '#fff4e4', INK, 0.9); ell(c, x, -35.4, 1.7, 1.7, '#c8453a', INK, 0.7); } else { ell(c, x, -25.4, 8, 2.8, '#b98a55', INK, 0.9); loaf(c, x - 2.6, -28.4, 0.8); loaf(c, x + 3, -29, 0.8, '#dda55a'); } }
                else if (k === TAVERN) { if (i % 2) emblem(c, TAVERN, sd, x, -31, 0.7); else { ell(c, x, -26, 6.4, 2.2, '#fffaf0', INK, 0.9); loaf(c, x, -28.4, 0.7); } }
                else if (i === 2) { limb(c, x, -26, x, -40, 1.8, GOLD); line(c, [x - 9, -38, x + 9, -38], INK, 2.6); line(c, [x - 9, -38, x + 9, -38], GOLD, 1.3); for (const d of [-8, 8]) { line(c, [x + d, -38, x + d, -31], INK, 0.8); ell(c, x + d, -30.4, 4, 1.6, GOLD, INK, 0.9); } }
                else crate(c, x, -25, [['#c8503c'], ['#8aa552'], [], ['#e2a03a'], ['#9a6aa8']][i] || ['#c8503c']);
            }
        },
        t: (c, w, k, e, sd) => {
            const low = sd && styleOf(e, sd).roof === 'tile' && k !== BAKERY, h = low ? 12 : 17, white = styleOf(e, sd).roof === 'flat';
            shadow(c, 15, 4, 0, 0); for (const x of [-11, 11]) limb(c, x, -h, x, -1, 2.8, white ? '#8f979d' : '#6b4a38');
            box(c, -15.5, -h - 5, 31, 8, 2.4, white ? '#f4f0e8' : '#b98a5a', INK, 1.4);
            if (k === SCHOOL) { smooth(c, [-9, -h - 4, -4, -h - 6, 0, -h - 4.4, 4, -h - 6, 9, -h - 4, 9, -h - 0.4, 0, -h, -9, -h - 0.4], '#fffaf0', INK, 0.9); line(c, [0, -h - 4.4, 0, -h], INK, 0.8); if (e > 7) box(c, 7, -h - 12, 9, 8, 1, '#3a4048', INK, 0.9); }
            else { ell(c, 0, -h - 3, 6, 2.4, '#fffaf0', INK, 0.9); loaf(c, 0, -h - 5, 0.7); emblem(c, k === BAKERY ? TAVERN : k, sd, -10, -h - 6, 0.42); emblem(c, k === BAKERY ? TAVERN : k, sd, 10, -h - 6, 0.42); }
        },
        b: (c, w, k, e, sd) => {
            if (k === TAVERN) { shelf(c, w, TAVERN, e, sd, 2); return; }
            const s = styleOf(e, sd), screen = s.roof === 'flat' && e > 7;
            box(c, -w / 2 + 3, -60, w - 6, 40, 2, s.trim === '#efe3cb' ? '#80573a' : '#8a5f40', INK, 1.6); box(c, -w / 2 + 7, -56, w - 14, 32, 1, screen ? '#cfeaf0' : e < 5 ? '#d8c39a' : '#35544a', INK, 1);
            c.font = '700 11px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = screen || e < 5 ? '#4a3a34' : '#f4f0e0'; c.fillText(sd ? '一 二 三' : 'A B C', -16, -46); c.fillText('1 + 1 = 2', 12, -32);
            box(c, -w / 2 + 6, -21, w - 12, 3, 0.6, '#a4754c', INK, 0.9); for (const x of [-14, 4]) box(c, x, -23, 6, 2, 0.6, '#fffaf0');
        },
        h: (c, w, k, e, sd) => {
            const s = styleOf(e, sd);
            if (sd || s.roof === 'flat') { box(c, -w / 2 + 2, -26, w - 4, 26, 2, s.roof === 'flat' ? '#c6ccd0' : '#8d8a88', INK, 1.6); box(c, -w / 2 + 7, -30, w - 14, 7, 2, '#3a3438', INK, 1.2); for (let i = 0; i < 4; i++) { const x = -w / 2 + 14 + i * 12; line(c, [x - 5, -35, x + 5, -27], '#d8b98a', 1.3); for (const q of [-2.6, 0.2, 3]) ell(c, x + q, -31 + q * 0.8, 1.9, 1.7, '#b0683a', INK, 0.7); } glow(c, 0, -27, 18, '255,140,60', 0.5); return; }
            box(c, -w / 2 + 1, -58, w - 2, 58, 2, '#a9a29c', INK, 1.7); for (let y = -50, n = 0; y < 0; y += 9, n++) for (let x = -w / 2 + 6 + (n % 2) * 7; x < w / 2 - 6; x += 15) line(c, [x, y, x + 8, y], '#8a837e', 1);
            c.beginPath(); c.moveTo(-17, 0); c.lineTo(-17, -20); c.arc(0, -20, 17, Math.PI, 0); c.lineTo(17, 0); c.closePath(); c.fillStyle = '#2c1c1c'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); glow(c, 0, -8, 18, '255,150,60', 0.9); box(c, -w / 2 - 1, -42, w + 2, 6, 1.4, '#80573a', INK, 1.3); for (const [x, q] of [[-18, 1], [16, 0]]) if (q) emblem(c, TAVERN, 0, x, -48, 0.7); else smooth(c, [x - 5, -42, x - 6, -48, x, -52, x + 6, -48, x + 5, -42], '#a65f42', INK, 1);
        },
        p: (c, w, k, e, sd) => {
            if (e > 6) { box(c, -w / 2 + 14, -62, w - 28, 60, 2, '#2c2430', INK, 1.7); box(c, -w / 2 + 20, -57, w - 40, 50, 1, '#e8ecec', INK, 1); }
            else if (sd) { box(c, -w / 2 + 2, -62, w - 4, 62, 1.4, '#d9b46a', INK, 1.6); for (let x = -w / 2 + 38; x < w / 2; x += 36) line(c, [x, -61, x, -1], 'rgba(90,60,30,0.5)', 1); limb(c, 8, -2, -4, -28, 7, '#6b4a38'); limb(c, -4, -28, 14, -44, 5, '#6b4a38'); for (const [x, y, r] of [[-26, -30, 17], [2, -46, 20], [34, -38, 18], [56, -24, 13]]) { ell(c, x, y, r, r * 0.55, '#4f7a4a', INK, 1.2); ell(c, x - 3, y - 3, r * 0.6, r * 0.24, '#74a060'); } }
            else { box(c, -w / 2 + 2, -62, w - 4, 62, 1.4, vgrad(c, -62, 0, '#7fb4d0', '#d8ecd0'), INK, 1.6); ell(c, 60, -46, 9, 9, '#ffe08a', INK, 1); smooth(c, [-w / 2 + 4, -2, -70, -26, -30, -12, 10, -30, 60, -10, w / 2 - 4, -22, w / 2 - 4, -2], '#7fa85c', INK, 1.2); box(c, -52, -40, 34, 36, 1, '#b7b0a9', INK, 1.3); for (const x of [-52, -40, -28]) box(c, x, -47, 8, 8, 0.6, '#b7b0a9', INK, 1.1); box(c, -41, -20, 12, 16, 4, '#5b3b28', INK, 1); }
            for (const d of [-1, 1]) smooth(c, [d * w / 2, -66, d * (w / 2 - 34), -66, d * (w / 2 - 30), -38, d * (w / 2 - 18), -22, d * (w / 2 - 22), 0, d * w / 2, 0], '#a33d4a', INK, 1.5);
            for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(-w / 2 + (i + 0.5) * w / 7, -66, w / 14, 0, Math.PI); c.fillStyle = i % 2 ? '#a33d4a' : '#8a2f3c'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke(); }
        },
        f: (c, w) => { box(c, -w / 2, -13, w, 13, 1, vgrad(c, -13, 0, '#8a5f40', '#6b4530'), INK, 1.5); for (let x = -w / 2 + 12; x < w / 2; x += 24) { smooth(c, [x - 6, -13, x - 5, -19, x + 5, -19, x + 6, -13], GOLD, INK, 1.1); ell(c, x, -19, 4, 1.5, '#fff0b0'); } },
    };
    const chair = (c, face, k, e, sd) => {
        const s = styleOf(e, sd), pad = sd && s.roof === 'tile' && k !== BAKERY, col = COLOR[k], wood = s.roof === 'flat' ? '#8f979d' : '#8a5f40';
        if (pad) { box(c, -10, -7, 20, 8, 3.4, shade(col, 0.95), INK, 1.2); return; }
        if (face === '^') { for (const x of [-9, 9]) limb(c, x, -9, x, 0, 2.6, wood); box(c, -11, -19, 22, 12, 2.4, k === STAGE ? '#a33d4a' : wood, INK, 1.4); if (k !== STAGE) line(c, [-8, -13, 8, -13], shade(wood, 0.74), 1.2); return; }
        const d = face === '>' ? -1 : 1; for (const x of [-7, 7]) limb(c, x, -9, x, 0, 2.4, wood); box(c, -9, -12, 18, 5, 1.6, k === TAVERN ? wood : col, INK, 1.2);
        if (face !== 'v') { limb(c, d * 9, -10, d * 10, -25, 2.8, wood); limb(c, d * 9, -24, d * 10, -24, 4, wood); }
    };
    // townRow draws the furniture of one row of the plan: back is for what goes
    // behind who is there, like the chair they sit on.
    function townRow(c, kind, row, era, sd, back) {
        const plan = PLANS[kind][row];
        for (let i = 1; i < 8;) {
            const ch = plan[i]; let n = 1;
            while ('solcbhpf'.includes(ch) && plan[i + n] === ch) n++;
            const x = (i + n / 2 - 4.5) * T;
            c.save(); c.translate(x, 0);
            if (PIECES[ch]) { if (!back) PIECES[ch](c, n * T, kind, era, sd); }
            else if ('^v<>'.includes(ch) && kind !== BATH && back === (ch !== '^')) { c.translate(0, -4); chair(c, ch, kind, era, sd); }
            c.restore();
            i += n;
        }
    }
    const rowHas = (kind, row, back) => (back ? kind !== BATH && /[<>v]/.test(PLANS[kind][row]) : /[a-jl-z]/.test(PLANS[kind][row].replace('d', '')) || kind !== BATH && PLANS[kind][row].includes('^'));
    // townFront is the low wall before whoever is inside, with the way out.
    function townFront(c, kind, era, sd) {
        const s = styleOf(era, sd);
        for (const d of [-1, 1]) { wall(c, s, d > 0 ? 17 : -X, -27, X - 17, 27); box(c, d > 0 ? 15 : -X - 2, -31, X - 13, 6, 1.6, s.trim, INK, 1.4); }
        for (const d of [-1, 1]) box(c, d > 0 ? 15 : -21, -38, 6, 38, 1.4, s.trim, INK, 1.4);
        box(c, -15, -8, 30, 8, 1.4, '#b98a5a', 'rgba(43,39,48,0.6)', 1);
    }
    // townStir is what moves inside: fire, steam and the picture on the screen.
    function townStir(c, kind, era, sd, t, open) {
        const s = styleOf(era, sd), flick = 0.5 + Math.sin(t * 9) * 0.12 + Math.sin(t * 23) * 0.08, top = -H + 2 * T;
        const flames = (x, y, k) => { glow(c, x, y - 4, 34 * k, '255,160,70', flick * 0.7); for (const [d, h] of [[-6, 9], [0, 14], [6, 8]]) { const q = h * (0.8 + 0.3 * Math.sin(t * 11 + d)); smooth(c, [x + (d - 3.4) * k, y, x + d * k, y - q * k, x + (d + 3.4) * k, y], '#ff9a3c'); smooth(c, [x + (d - 1.6) * k, y, x + d * k, y - q * 0.6 * k, x + (d + 1.6) * k, y], '#ffe08a'); } };
        if (kind === BAKERY && s.roof !== 'flat') flames(-64, top - 9, 1);
        if (kind === TAVERN && !sd && s.roof !== 'flat') flames(80, top - 1, 1);
        if (kind === BATH) for (let i = 0; i < 9; i++) { const p = (t * 0.13 + i / 9) % 1; c.globalAlpha = Math.sin(p * Math.PI) * 0.34; ell(c, 8 + (i * 37) % 96 + Math.sin(t + i) * 4, -H + 140 - ((i * 23) % 60) - p * 40, 11 + p * 9, 7 + p * 6, '#ffffff'); c.globalAlpha = 1; }
        if (kind === STAGE && open) {
            if (era > 6) { // a film: someone runs, something chases
                c.save(); c.beginPath(); c.rect(-92, top - 57, 184, 50); c.clip(); c.fillStyle = era > 8 ? '#28405e' : '#d8d6cc'; c.fillRect(-92, top - 57, 184, 50); const k = era > 8 ? 1 : 0; for (let i = 0; i < 7; i++) { const x = ((i * 40 - t * 34) % 280 + 280) % 280 - 130; poly(c, [x - 16, top - 7, x, top - 32 - (i % 3) * 8, x + 16, top - 7], k ? '#3f6f7a' : '#a8a69c'); } const bob = Math.abs(Math.sin(t * 8)) * 3; c.save(); c.translate(26, top - 8 - bob); c.scale(0.72, 0.72); Art.human(c, HERO, { dir: 'right', t: t * 11, moving: true }); c.restore(); ell(c, -34, top - 18 - bob * 0.8, 15, 11, k ? '#c86a5a' : '#6a6862', INK, 1.4); ell(c, -26, top - 21 - bob * 0.8, 3, 3.4, '#fff'); ell(c, -25, top - 21 - bob * 0.8, 1.2, 1.6, INK); line(c, [-28, top - 13 - bob * 0.8, -20, top - 14 - bob * 0.8], '#fff', 2); if (!k) { c.fillStyle = 'rgba(120,110,90,0.16)'; c.fillRect(-92, top - 57, 184, 50); line(c, [(t * 97 % 184) - 92, top - 57, (t * 97 % 184) - 92, top - 7], 'rgba(40,40,40,0.2)', 0.8); } c.restore();
                glow(c, 0, top - 30, 110, '220,235,255', 0.12 + 0.04 * Math.sin(t * 13));
            } else for (let i = 0; i < 6; i++) glow(c, -100 + i * 24 + 12, -H + 4 * T - 20, 20, '255,226,140', 0.3 + 0.05 * Math.sin(t * 7 + i));
        }
    }
    const HERO = { ...Art.decodeLook('0'), shirt: '#b5493c', pants: '#46547a', girl: false, wear: 2, western: true, outfit: 'shirt' };

    // =====================================================================
    // While it goes up
    // =====================================================================
    // townSite draws a site: the ground, what stands at the back, or in front.
    function townSite(c, kind, era, sd, done, part, name) {
        const s = styleOf(era, sd), wood = '#a4754c', post = (x, y, h) => limb(c, x, y, x, y - h, 5, wood);
        if (part === 0) {
            box(c, -X, -H + 6, X * 2, H - 10, 6, 'rgba(150,112,76,0.55)', 'rgba(80,56,40,0.5)', 1.4);
            const r = rng(kind * 13); for (let i = 0; i < 36; i++) ell(c, (r() - 0.5) * X * 1.9, -10 - r() * (H - 26), 2 + r() * 3, 1.4 + r() * 1.6, 'rgba(96,68,46,0.45)');
            if (done >= 15) { box(c, -X + 8, -H + 14, X * 2 - 16, H - 24, 2, '#a9a29c', INK, 1.5); for (let y = -H + 30, n = 0; y < -14; y += 16, n++) for (let x = -X + 14 + (n % 2) * 12; x < X - 20; x += 24) box(c, x, y - 12, Math.min(22, X - 12 - x), 14, 3, ['#b7b1ab', '#aea8a2', '#c0bab4'][hash(x | 0, y | 0, 2) * 3 | 0]); }
            if (done >= 45) { box(c, -X + 12, -H + 18, X * 2 - 24, H - 32, 1, s.floor, INK, 1.2); for (let y = -H + 28; y < -16; y += 10) line(c, [-X + 13, y, X - 13, y], shade(s.floor, 0.82), 1); }
            return;
        }
        if (part === 1) { // the back
            if (done >= 30) for (const x of [-X + 10, -72, 0, 72, X - 10]) post(x, 20, done >= 60 ? 74 : 44);
            if (done >= 45) wall(c, s, -X + 6, -Math.min(50, done * 0.62) + 18, X * 2 - 12, Math.min(50, done * 0.62));
            if (done >= 60) { limb(c, -X + 4, -54, X - 4, -54, 5, wood); if (done >= 80) for (const x of [-108, -36, 36, 108]) limb(c, x, -54, x * 0.9, -82, 4, wood); if (done >= 80) limb(c, -104, -82, 104, -82, 5, wood); }
            return;
        }
        if (done >= 30) for (const x of [-X + 10, -30, 30, X - 10]) post(x, -2, done >= 60 ? 62 : 36);
        else { for (const x of [-X + 6, -48, 48, X - 6]) limb(c, x, 0, x, -16, 3.4, '#c39561'); for (const [a, b] of [[-X + 6, -48], [48, X - 6]]) { c.beginPath(); c.moveTo(a, -13); c.quadraticCurveTo((a + b) / 2, -7, b, -13); c.strokeStyle = '#e8dcc0'; c.lineWidth = 1.6; c.stroke(); } }
        if (done >= 45) for (const d of [-1, 1]) wall(c, s, d > 0 ? 32 : -X + 6, -Math.min(40, (done - 30) * 0.8), X - 38, Math.min(40, (done - 30) * 0.8));
        if (done >= 60) { limb(c, -X + 4, -62, X - 4, -62, 5, wood); limb(c, -X - 8, 0, -X - 8, -64, 3.4, '#c39561'); limb(c, X + 8, 0, X + 8, -64, 3.4, '#c39561'); for (const d of [-1, 1]) box(c, d > 0 ? X - 40 : -X - 12, -36, 52, 4, 1, '#c39561', INK, 1.2); }
        // What is there to build with, and the board that says what it will be.
        for (let i = 0; i < 5; i++) limb(c, 74 + (i % 2) * 3, -3 - i * 3.6, 124 - (i % 2) * 3, -3 - i * 3.6, 3.8, i % 2 ? '#b98a5a' : wood);
        for (const [x, y] of [[-118, 0], [-102, 1], [-110, -9]]) box(c, x - 8, y - 9, 16, 9, 1.4, '#b7b1ab', INK, 1.2);
        for (const x of [-40, -8]) limb(c, x - 24 + 24, 6, x, -20, 3, '#6b4a38'); box(c, -56, -40, 66, 24, 2, PAPER, INK, 1.6); emblem(c, kind, sd, -43, -28, 0.78);
        c.font = '700 9px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#4a3a34'; c.fillText(name, -13, -32, 38); box(c, -30, -26, 34, 5, 1.6, '#d8c8a8', INK, 0.8); if (done > 2) box(c, -29.4, -25.4, 32.8 * done / 100, 3.8, 1.4, '#7fa85c');
    }

    // =====================================================================
    // Who works there, and the children
    // =====================================================================
    const K = (girl, skin, hair, style, shirt, more) => ({ girl, skin, hair, style, shirt, beard: undefined, ...more });
    const LIKE = { 25: 8, 26: 6, 27: 4, 28: 8, 29: 14, 30: 2, 31: 2 }; // whose clothes they wear
    const KEEPERS = { // the names are in keeperNames, in internal/game/town.go
        25: [[K(true, '#f3c9a2', '#e0b04a', 'bun', '#d9a45a'), K(false, '#e2ab80', '#8a5432', 'short', '#c98a4a', { beard: '#8a5432' }), K(true, '#f9dfc6', '#b5472f', 'braids', '#e0b87a')], [K(true, '#f3c9a2', '#3b2526', 'bob', '#e8a8b0'), K(false, '#e2ab80', '#241a1e', 'buzz', '#d9a45a'), K(true, '#fbe6d2', '#5a3a2a', 'ponytail', '#f0b8c0')]],
        26: [[K(false, '#e8b890', '#bdb5ac', 'short', '#4a6f96', { beard: '#bdb5ac', glasses: true }), K(true, '#c98d63', '#5a3a2a', 'bun', '#5f86a4', { glasses: true }), K(false, '#f3c9a2', '#6b4a34', 'curly', '#5a6a8a')], [K(false, '#e2ab80', '#5d5450', 'ponytail', '#4a5a86', { glasses: true }), K(true, '#f0c49c', '#3a2b2e', 'bun', '#6a7f9a'), K(false, '#c68f66', '#241a1e', 'spiky', '#4a6f96')]],
        27: [[K(false, '#c98d63', '#3a2b2e', 'short', '#6f8f52', { beard: '#3a2b2e' }), K(true, '#f3c9a2', '#c98a3f', 'long', '#8a6fa0'), K(false, '#e2ab80', '#b5472f', 'curly', '#4b8683', { beard: '#b5472f' })], [K(false, '#c68f66', '#241a1e', 'short', '#5a7f5a', { beard: '#241a1e' }), K(true, '#f0c49c', '#241a1e', 'long', '#a86a8a'), K(false, '#e8b890', '#8f8a90', 'buzz', '#5f7f86')]],
        28: [[K(true, '#e8b890', '#a8482e', 'braids', '#a8433a'), K(false, '#c98d63', '#5a3a2a', 'buzz', '#8f5a42', { beard: '#5a3a2a' }), K(true, '#f9dfc6', '#3a2b2e', 'ponytail', '#77559c')], [K(true, '#f3c9a2', '#3b2526', 'bun', '#a33d4a'), K(false, '#e2ab80', '#3a2b2e', 'short', '#35466e'), K(true, '#f0c49c', '#6b3a34', 'bob', '#8a4a6a')]],
        29: [[K(true, '#f9dfc6', '#eec56a', 'bun', '#6fb0b4'), K(false, '#e2ab80', '#c98a3f', 'buzz', '#5f9aa8'), K(true, '#c98d63', '#5a3a2a', 'braids', '#8fc0b8')], [K(true, '#f3c9a2', '#241a1e', 'ponytail', '#6f9fc8'), K(false, '#c68f66', '#bdb5ac', 'short', '#5f86a4', { beard: '#bdb5ac' }), K(true, '#fbe6d2', '#3b2526', 'long', '#8fb8d0')]],
        30: [[K(false, '#f3c9a2', '#c8743a', 'curly', '#8a5aa8'), K(true, '#c98d63', '#3a2b2e', 'long', '#c84a5a'), K(false, '#e8b890', '#3a2b2e', 'spiky', '#d9a43a')], [K(false, '#f0c49c', '#241a1e', 'long', '#7a4d9a'), K(true, '#fbe6d2', '#241a1e', 'bun', '#c8453a'), K(false, '#e2ab80', '#5a3a2a', 'spiky', '#3f7f9a')]],
        31: [[K(false, '#f3c9a2', '#eec56a', 'spiky', '#5f8fc0', { small: 0.7 }), K(true, '#f9dfc6', '#b5472f', 'braids', '#e0a83a', { small: 0.67 })], [K(false, '#e2ab80', '#241a1e', 'spiky', '#c8553a', { small: 0.7 }), K(true, '#f3c9a2', '#3b2526', 'ponytail', '#d980a0', { small: 0.67 })]],
    };
    const HATS = { 25: ['beanie', 'chef'], 26: ['none', 'none'], 27: ['straw', 'boater'], 28: ['none', 'none'], 29: ['none', 'band'], 30: ['flowers', 'beret'], 31: ['none', 'none'] };
    const olderLook = Art.folkLook, seen = new Map();
    function folkLook(sd, role, era, nth = 0) {
        if (role < 25) return olderLook(sd, role, era);
        const key = [sd, role, era, nth].join('.');
        if (!seen.has(key)) {
            const like = olderLook(sd, LIKE[role], era), who = (KEEPERS[role] || KEEPERS[31])[sd][nth] || KEEPERS[31][sd][0], rough = like.wear < 2;
            const look = { ...like, ...who, hat: role === 27 && !sd && era < 6 ? 'capp' : HATS[role][era > 5 ? 1 : 0], accent: COLOR[role - 24] || '#e2b24e', glasses: !!who.glasses && era > 3, cape: undefined, beard: who.beard };
            if (rough) { look.shirt = like.shirt; look.sash = who.shirt; look.pants = like.pants === like.skin ? who.skin : like.pants; }
            else { if (look.outfit === 'overalls' || role > 28) look.outfit = who.girl ? 'dress' : 'vest'; else if (who.girl !== !!like.girl) look.outfit = who.girl ? 'dress' : 'vest'; if (!who.girl && look.pants === like.skin) look.pants = '#5a4638'; look.apron = [25, 28].includes(role) ? '#fbf6e6' : role === 27 ? shade(COLOR[3], 1.1) : undefined; }
            if (role === 31 && !rough) { look.outfit = who.girl ? 'dress' : 'overalls'; look.ruff = look.fur = undefined; }
            seen.set(key, look);
        }
        return seen.get(key);
    }

    // sitter is someone on a seat: the legs bend. log puts one under them, for
    // whoever sits outside.
    function sitter(c, look, pose, log) {
        const dir = pose.dir || 'down', side = dir.endsWith('left') || dir.endsWith('right') ? (dir.endsWith('left') ? -1 : 1) : 0, back = dir.startsWith('up'), k = look.small || 1;
        const pants = look.outfit === 'dress' ? shade(look.shirt, 0.86) : look.pants || '#5d6c94', boots = look.boots || '#574338';
        if (log) { shadow(c, 14, 4.4, 0, 0); if (side) { ell(c, 0, -4, 8, 5.4, '#8a5f40', INK, 1.3); ell(c, 0, -4, 4, 2.6, null, '#c39561', 1.1); } else { box(c, -14, -9, 28, 9, 4, '#8a5f40', INK, 1.3); ell(c, 14, -4.6, 3, 4.4, '#c39561', INK, 1.1); } }
        c.save(); c.scale(k, k);
        const leg = (x) => { if (side) { line(c, [x * 0.4, -9.6, side * 9, -9, side * 9.4, -2.6], INK, 7); line(c, [x * 0.4, -9.6, side * 9, -9, side * 9.4, -2.6], pants, 4.6); ell(c, side * 10.6, -1.8, 4, 2.4, boots, INK, 1.1); } else if (!back) { limb(c, x, -9, x * 1.1, -3, 5, pants); ell(c, x * 1.1, -1.4, 3.4, 2.4, boots, INK, 1.1); } };
        c.restore();
        const legs = () => { c.save(); c.scale(k, k); if (side) leg(1); else { leg(-4); leg(4); } c.restore(); };
        if (back) legs();
        Art.human(c, look, { ...pose, seated: true });
        if (!back) legs();
    }
    // bather is someone in the water, up to the chest.
    function bather(c, look, pose, t) {
        c.save(); c.beginPath(); c.rect(-30, -70, 60, 58); c.clip(); c.translate(0, 6); Art.human(c, { ...look, hat: 'none', apron: undefined, cape: undefined }, { ...pose, seated: true }); c.restore();
        ell(c, 0, -12, 12, 3.6, 'rgba(127,196,196,0.9)'); for (const k of [0, 0.5]) { const p = (t * 0.35 + k) % 1; ell(c, 0, -11.6, 11 + p * 9, 3.4 + p * 2.6, null, 'rgba(240,252,250,' + (0.7 * (1 - p)).toFixed(2) + ')', 1.1); }
        box(c, -5, -47.4, 10, 4.6, 1.6, '#fffaf0', INK, 1); // a folded towel on the head
    }

    WORN.tools.broom = (c) => { limb(c, -14, 0, 14, 0, 2.2, '#a4754c'); smooth(c, [13, -2.6, 17, -4, 27, -6.4, 28, 0, 27, 6.4, 17, 4, 13, 2.6], '#d8b45c', INK, 1.2); for (const d of [-3.4, 0, 3.4]) line(c, [17, d * 0.6, 26, d * 1.3], '#a8853c', 0.9); line(c, [16, -3.6, 16, 3.6], '#a8433a', 1.8); };

    Object.assign(Art, { town, townLife, townRoom, townRow, townFront, townStir, townSite, emblem, folkLook, sitter, bather, venue: { PLANS, HOURS, rowHas, COLOR } });
})();
