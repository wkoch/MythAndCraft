// Myth&Craft sky: weather, night and lightning, drawn over the world in world
// units. main.js says what the weather is and where the lights are.
window.Sky = (() => {
    'use strict';

    const SUNNY = 0, CLOUDY = 1, RAIN = 2, STORM = 3, SNOW = 4, FOG = 5;
    const FADE = 3000;       // ms to go from one weather to the next
    const LIGHT_SCALE = 0.25; // the darkness is painted small and stretched

    let weather = SUNNY, before = SUNNY, changedAt = -FADE;
    let flashUntil = 0, nextFlash = 0;
    const bolts = []; // {x, y, r, born, lands, path}
    let onThunder = () => {};

    function set(kind, now) {
        if (kind === weather) return;
        before = weather; weather = kind; changedAt = now;
    }
    // amount says how much of a kind of weather there is right now, 0 to 1.
    function amount(kind, now) {
        const k = Math.min(1, (now - changedAt) / FADE);
        return (weather === kind ? k : 0) + (before === kind ? 1 - k : 0);
    }

    // darkness goes from 0 by day to 1 in the dead of night.
    function darkness(tod) {
        const h = tod * 24;
        if (h < 4.5 || h >= 20.5) return 1;
        if (h < 6.8) return 1 - (h - 4.5) / 2.3;
        return h > 17.8 ? (h - 17.8) / 2.7 : 0;
    }

    // --- Lightning ---
    function strike(x, y, r, ms, now) {
        const path = [0, 0];
        for (let i = 1; i <= 9; i++) path.push((Math.random() - 0.5) * 46, -i * 42);
        bolts.push({ x, y, r, born: now, lands: now + ms, path });
    }
    // drawWarnings marks on the ground where lightning is about to land.
    function drawWarnings(c, camX, camY, now) {
        for (const b of bolts) {
            const k = (now - b.born) / (b.lands - b.born);
            if (k > 1) continue;
            const x = b.x - camX, y = b.y - camY, blink = 0.5 + 0.5 * Math.sin(now / 45);
            c.fillStyle = 'rgba(255,240,150,' + (0.25 + 0.3 * k * blink).toFixed(3) + ')';
            c.beginPath(); c.ellipse(x, y, b.r, b.r, 0, 0, Math.PI * 2); c.fill();
            c.strokeStyle = 'rgba(255,248,190,0.95)'; c.lineWidth = 2; c.stroke();
            c.beginPath(); c.ellipse(x, y, b.r * k, b.r * k, 0, 0, Math.PI * 2); c.stroke();
        }
    }
    function drawBolts(c, camX, camY, now) {
        for (let i = bolts.length - 1; i >= 0; i--) {
            const b = bolts[i];
            if (now < b.lands) continue;
            if (!b.done) { b.done = true; flashUntil = now + 160; onThunder(true); }
            const k = (now - b.lands) / 260;
            if (k >= 1) { bolts.splice(i, 1); continue; }
            c.save();
            c.translate(b.x - camX, b.y - camY);
            c.globalAlpha = 1 - k;
            c.lineJoin = 'round';
            c.beginPath();
            for (let p = 0; p < b.path.length; p += 2) c.lineTo(b.path[p], b.path[p + 1]);
            c.strokeStyle = 'rgba(190,205,255,0.55)'; c.lineWidth = 11; c.stroke();
            c.strokeStyle = '#fffbe2'; c.lineWidth = 3.6; c.stroke();
            c.fillStyle = 'rgba(255,250,215,0.75)';
            c.beginPath(); c.ellipse(0, 0, b.r * (0.5 + k * 0.6), b.r * (0.3 + k * 0.35), 0, 0, Math.PI * 2); c.fill();
            c.restore();
        }
    }

    // --- Falling things ---
    // Drops have no state: each one's place comes from its number and the time.
    // They are anchored to the world, so walking doesn't drag them along.
    const mod = (v, n) => ((v % n) + n) % n;
    function drawRain(c, v, k, now, storm) {
        const W = v.w + 80, H = v.h + 80, n = Math.round(W * H / (storm ? 2600 : 4200) * k);
        const slant = storm ? 0.42 : 0.16, len = storm ? 17 : 13, fall = storm ? 0.92 : 0.7;
        c.strokeStyle = 'rgba(214,232,248,0.5)'; c.lineWidth = 1.15; c.lineCap = 'round';
        c.beginPath();
        for (let i = 0; i < n; i++) {
            const speed = fall * (0.85 + Art.hash(i, 2, 5) * 0.3);
            const y = mod(Art.hash(i, 1, 5) * H + now * speed - v.y, H) - 40;
            const x = mod(Art.hash(i, 0, 5) * W - now * speed * slant - v.x, W) - 40;
            c.moveTo(x, y); c.lineTo(x + len * slant, y - len);
        }
        c.stroke();
        // Splashes on the ground.
        c.strokeStyle = 'rgba(226,240,250,0.5)'; c.lineWidth = 0.9;
        for (let i = 0; i < n * 0.4; i++) {
            const age = mod(now / 420 + Art.hash(i, 3, 5), 1), turn = Math.floor(now / 420 + Art.hash(i, 3, 5));
            const x = mod(Art.hash(i, turn, 6) * W - v.x, W) - 40, y = mod(Art.hash(i, turn, 7) * H - v.y, H) - 40;
            c.globalAlpha = 1 - age;
            c.beginPath(); c.ellipse(x, y, 1 + age * 4, 0.5 + age * 1.8, 0, 0, Math.PI * 2); c.stroke();
        }
        c.globalAlpha = 1;
    }
    function drawSnow(c, v, k, now) {
        const W = v.w + 80, H = v.h + 80, n = Math.round(W * H / 3400 * k);
        c.fillStyle = 'rgba(255,255,255,0.92)';
        c.beginPath();
        for (let i = 0; i < n; i++) {
            const size = 1.1 + Art.hash(i, 4, 5) * 1.9, t = now * (0.03 + size * 0.013);
            const y = mod(Art.hash(i, 1, 5) * H + t - v.y, H) - 40;
            const x = mod(Art.hash(i, 0, 5) * W - t * 0.35 + Math.sin(now / 900 + i) * 9 - v.x, W) - 40;
            c.moveTo(x + size, y); c.arc(x, y, size, 0, Math.PI * 2);
        }
        c.fill();
    }

    // --- Darkness and fog, with holes where there is light ---
    let veil = null;
    function drawVeil(c, v, color, alpha, lights) {
        if (alpha <= 0.01) return;
        if (!veil) veil = document.createElement('canvas');
        const w = Math.ceil(v.w * LIGHT_SCALE), h = Math.ceil(v.h * LIGHT_SCALE);
        if (veil.width !== w) veil.width = w;
        if (veil.height !== h) veil.height = h;
        const k = veil.getContext('2d');
        k.setTransform(1, 0, 0, 1, 0, 0);
        k.globalCompositeOperation = 'copy';
        k.fillStyle = 'rgba(' + color + ',' + alpha.toFixed(3) + ')';
        k.fillRect(0, 0, w, h);
        k.globalCompositeOperation = 'destination-out';
        k.setTransform(LIGHT_SCALE, 0, 0, LIGHT_SCALE, 0, 0);
        for (const [x, y, r, power] of lights) {
            const g = k.createRadialGradient(x, y, r * 0.15, x, y, r);
            g.addColorStop(0, 'rgba(0,0,0,' + power + ')'); g.addColorStop(0.55, 'rgba(0,0,0,' + power * 0.55 + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
            k.fillStyle = g; k.fillRect(x - r, y - r, r * 2, r * 2);
        }
        c.drawImage(veil, 0, 0, v.w, v.h);
    }

    // --- The mist and other things in the air ---
    let puff = null, misted = 0, mistAt = 0;
    function drawMist(c, v, k, now) {
        if (!puff) {
            puff = document.createElement('canvas'); puff.width = 256; puff.height = 128;
            const p = puff.getContext('2d'); p.scale(1, 0.5);
            const g = p.createRadialGradient(128, 128, 8, 128, 128, 126);
            g.addColorStop(0, 'rgba(206,210,220,0.85)'); g.addColorStop(0.5, 'rgba(190,196,210,0.4)'); g.addColorStop(1, 'rgba(180,186,204,0)');
            p.fillStyle = g; p.fillRect(0, 0, 256, 256);
        }
        const W = v.w + 640, H = v.h + 320, n = Math.round(W * H / 26000);
        for (let i = 0; i < n; i++) {
            const size = 0.9 + Art.hash(i, 1, 21) * 1.5;
            const x = mod(Art.hash(i, 2, 21) * W + now * (0.008 + Art.hash(i, 3, 21) * 0.016) - v.x, W) - 320, y = mod(Art.hash(i, 4, 21) * H + Math.sin(now / 5200 + i) * 16 - v.y, H) - 160;
            // Thinner around the player, who has to see where they step.
            const near = Math.min(1, Math.hypot(x - v.me.x, (y - v.me.y) * 1.4) / (170 * size));
            c.globalAlpha = k * (0.16 + 0.14 * Math.sin(now / 2600 + i * 1.9)) * (0.25 + 0.75 * near);
            c.drawImage(puff, x - 128 * size, y - 64 * size, 256 * size, 128 * size);
        }
        c.globalAlpha = 1;
    }
    // Petals in spring, maple leaves in autumn.
    function drawPetals(c, v, now, colors, per) {
        const W = v.w + 80, H = v.h + 80, n = Math.round(W * H / per);
        for (let i = 0; i < n; i++) {
            const fall = 0.018 + Art.hash(i, 1, 31) * 0.02, turn = now / 700 + i;
            const x = mod(Art.hash(i, 0, 31) * W - now * fall * 0.9 + Math.sin(turn) * 12 - v.x, W) - 40, y = mod(Art.hash(i, 2, 31) * H + now * fall - v.y, H) - 40;
            c.fillStyle = colors[i % colors.length];
            c.beginPath(); c.ellipse(x, y, 3, 1.1 + Math.abs(Math.sin(turn * 1.3)) * 1.3, turn, 0, Math.PI * 2); c.fill();
        }
    }
    function drawFireflies(c, v, k, now) {
        const W = v.w + 80, H = v.h + 80, n = Math.round(W * H / 15000);
        for (let i = 0; i < n; i++) {
            const glow = Math.max(0, Math.sin(now / 900 + i * 2.3)) * k;
            if (glow < 0.03) continue;
            const x = mod(Art.hash(i, 0, 41) * W + Math.sin(now / 1900 + i) * 34 - v.x, W) - 40, y = mod(Art.hash(i, 1, 41) * H + Math.cos(now / 2300 + i * 1.4) * 22 - v.y, H) - 40;
            c.fillStyle = 'rgba(206,240,130,' + (glow * 0.2).toFixed(3) + ')'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill();
            c.fillStyle = 'rgba(240,255,190,' + glow.toFixed(3) + ')'; c.beginPath(); c.arc(x, y, 1.5, 0, 7); c.fill();
        }
    }
    // Paper lanterns that rise on the night of the festival.
    function drawLanterns(c, v, k, now) {
        const W = v.w + 160, H = v.h + 200, n = Math.round(W * H / 24000);
        for (let i = 0; i < n; i++) {
            const size = 0.6 + Art.hash(i, 3, 51) * 0.8;
            const x = mod(Art.hash(i, 0, 51) * W + Math.sin(now / 3000 + i) * 20 - v.x * 0.8, W) - 80, y = mod(Art.hash(i, 1, 51) * H - now * 0.011 * (0.6 + size) - v.y * 0.8, H) - 100;
            const g = c.createRadialGradient(x, y, 1, x, y, 26 * size); g.addColorStop(0, 'rgba(255,190,96,0.55)'); g.addColorStop(1, 'rgba(255,150,60,0)');
            c.globalAlpha = k; c.fillStyle = g; c.fillRect(x - 28 * size, y - 28 * size, 56 * size, 56 * size);
            c.fillStyle = '#ffcf86'; c.strokeStyle = 'rgba(120,52,24,0.8)'; c.lineWidth = 0.8;
            c.beginPath(); c.roundRect(x - 5 * size, y - 7 * size, 10 * size, 13 * size, 2.4 * size); c.fill(); c.stroke();
            c.fillStyle = '#fff2c8'; c.beginPath(); c.arc(x, y + 2 * size, 2.2 * size, 0, 7); c.fill();
        }
        c.globalAlpha = 1;
    }
    // Fear, as red creeping in from the edges, with the flowers.
    let flower = null;
    function drawFear(c, v, calm, now) {
        const k = Math.max(0, 1 - calm / 0.45);
        if (k <= 0) return;
        const beat = 0.82 + 0.18 * Math.max(0, Math.sin(now / 210)), r = Math.hypot(v.w, v.h) / 2;
        const g = c.createRadialGradient(v.w / 2, v.h / 2, r * (0.72 - k * 0.38), v.w / 2, v.h / 2, r);
        g.addColorStop(0, 'rgba(70,4,14,0)'); g.addColorStop(1, 'rgba(110,8,20,' + (k * 0.86 * beat).toFixed(3) + ')');
        c.fillStyle = g; c.fillRect(0, 0, v.w, v.h);
        if (!flower) { flower = document.createElement('canvas'); flower.width = 240; flower.height = 210; const f = flower.getContext('2d'); f.lineCap = f.lineJoin = 'round'; f.translate(120, 196); f.scale(4.4, 4.4); Art.lily(f, 3); }
        for (let i = 0; i < 18; i++) {
            const up = Math.min(1, Math.max(0, k * 2.1 - Art.hash(i, 1, 61))), s = (0.45 + Art.hash(i, 2, 61) * 0.45) * (0.4 + 0.6 * up);
            if (up <= 0) continue;
            const side = i % 3, sway = Math.sin(now / 900 + i) * 3;
            const x = side === 0 ? (i + 0.5) / 18 * v.w + sway : side === 1 ? 12 + Art.hash(i, 3, 61) * 34 : v.w - 12 - Art.hash(i, 3, 61) * 34;
            const y = side === 0 ? v.h + 20 : v.h * (0.35 + Art.hash(i, 4, 61) * 0.7);
            c.globalAlpha = up * 0.9; c.drawImage(flower, x - 120 * s, y - 196 * s, 240 * s, 210 * s);
        }
        c.globalAlpha = 1;
    }
    // The bell, as rings that cross the village.
    function drawBell(c, v, k) {
        for (let i = 0; i < 3; i++) {
            const a = k * 1.5 - i * 0.16;
            if (a <= 0 || a >= 1) continue;
            c.strokeStyle = 'rgba(232,214,160,' + ((1 - a) * 0.5).toFixed(3) + ')'; c.lineWidth = 2 + 5 * (1 - a);
            c.beginPath(); c.ellipse(v.me.x, v.me.y, a * v.w * 0.75, a * v.w * 0.46, 0, 0, 7); c.stroke();
        }
    }

    // draw paints everything above the world. s: {x, y, w, h: the view;
    // tod; now; lights: [[x, y, radius, power]] on screen; cold: the player is
    // on snow, where rain falls as snow; cave: underground, always dark;
    // room: in a public building, the least darkness there; me: {x, y} on screen;
    // misty: the hours of the shades; season; festival; calm: 0 to 1; salt: how
    // much of its protection is left; bell: 0 to 1 while it tolls, or -1}
    function draw(c, s) {
        if (s.room) { drawVeil(c, s, '34,18,44', Math.max(s.room, darkness(s.tod) * 0.5), s.lights); drawFear(c, s, s.calm, s.now); return; }
        if (s.cave) { drawVeil(c, s, '14,8,18', 0.9, s.lights); return; }
        const now = s.now, rain = amount(RAIN, now), storm = amount(STORM, now), fog = amount(FOG, now);
        const gray = Math.min(1.4, amount(CLOUDY, now) * 0.5 + rain * 0.75 + storm * 1.4 + amount(SNOW, now) * 0.35);
        const dark = darkness(s.tod);
        if (gray > 0.01) { c.fillStyle = 'rgba(52,64,92,' + (gray * 0.3 * (1 - dark * 0.7)).toFixed(3) + ')'; c.fillRect(0, 0, s.w, s.h); }
        // Low sun, on both ends of the day.
        const glow = Math.max(0, 1 - Math.abs(dark - 0.4) / 0.4) * Math.max(0, 1 - gray);
        if (glow > 0.01) { c.fillStyle = 'rgba(255,138,64,' + (glow * 0.17).toFixed(3) + ')'; c.fillRect(0, 0, s.w, s.h); }
        if (fog > 0.01) {
            drawVeil(c, s, '226,232,236', fog * 0.8, [[s.me.x, s.me.y, 300, 0.95]]);
        }
        const flakes = Math.min(1, amount(SNOW, now) + (s.cold ? rain + storm : 0));
        if (flakes > 0.01) drawSnow(c, s, flakes, now);
        if (!s.cold && rain > 0.01) drawRain(c, s, rain, now, false);
        if (!s.cold && storm > 0.01) drawRain(c, s, storm, now, true);
        const calmAir = Math.max(0, 1 - rain - storm - amount(SNOW, now));
        if (s.season === 0 && !s.cold) drawPetals(c, s, now, ['rgba(247,205,214,0.9)', 'rgba(255,232,232,0.9)', 'rgba(226,150,170,0.85)'], 15000);
        if (s.season === 2 && !s.cold) drawPetals(c, s, now, ['rgba(196,84,44,0.9)', 'rgba(224,150,62,0.9)', 'rgba(150,46,40,0.85)'], 26000);
        misted = Math.max(0, Math.min(1, misted + (s.misty ? 1 : -1) * Math.min(100, now - mistAt) / 4000)); mistAt = now;
        // Even where the lamps reach, a night is blue; their light is amber.
        if (dark > 0.02) { c.globalCompositeOperation = 'multiply'; const n = (d, m) => Math.round(255 - (255 - d) * dark * (0.8 + misted * 0.2) - m * misted); c.fillStyle = 'rgb(' + n(150, 14) + ',' + n(152, 14) + ',' + n(196, 10) + ')'; c.fillRect(0, 0, s.w, s.h); c.globalCompositeOperation = 'source-over'; }
        drawVeil(c, s, misted > 0.5 ? '14,14,30' : '12,16,42', dark * 0.72, s.lights);
        if (misted > 0) {
            drawVeil(c, s, '112,118,138', misted * 0.55, [[s.me.x, s.me.y, 200, 0.95], ...s.lights.map(([x, y, r, p]) => [x, y, r * 0.95, Math.min(1, p + 0.1)])]);
            drawMist(c, s, misted, now);
        }
        if (dark > 0.02) {
            c.globalCompositeOperation = 'screen';
            for (const [x, y, r, power] of s.lights) {
                if (power < 0.85) continue;
                const g = c.createRadialGradient(x, y, 2, x, y, r * 0.8);
                g.addColorStop(0, 'rgba(255,168,84,' + (dark * 0.42).toFixed(3) + ')'); g.addColorStop(0.4, 'rgba(230,120,50,' + (dark * 0.17).toFixed(3) + ')'); g.addColorStop(1, 'rgba(200,90,40,0)');
                c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
            }
            c.globalCompositeOperation = 'source-over';
        }
        if (dark > 0.4 && s.festival) drawLanterns(c, s, (dark - 0.4) / 0.6, now);
        else if (dark > 0.4 && s.season === 1 && !misted) drawFireflies(c, s, (dark - 0.4) / 0.6 * calmAir, now);
        if (s.salt > 0) {
            c.strokeStyle = 'rgba(246,246,236,' + Math.min(0.75, s.salt * 3).toFixed(3) + ')'; c.lineWidth = 2; c.setLineDash([2, 5]);
            c.beginPath(); c.ellipse(s.me.x, s.me.y + 10, 40, 22, 0, 0, 7); c.stroke(); c.setLineDash([]);
        }
        if (s.bell >= 0) drawBell(c, s, s.bell);
        drawFear(c, s, s.calm, now);
        drawBolts(c, s.x, s.y, now);
        // Distant lightning.
        if (storm > 0.9 && now > nextFlash) {
            if (nextFlash) { flashUntil = now + 110; onThunder(false); }
            nextFlash = now + 7000 + Math.random() * 12000;
        }
        if (now < flashUntil) { c.fillStyle = 'rgba(236,240,255,' + ((flashUntil - now) / 160 * 0.5).toFixed(3) + ')'; c.fillRect(0, 0, s.w, s.h); }
    }

    return {
        set, strike, draw, drawWarnings, darkness,
        // wetness drives the sound of the rain.
        wetness: (now) => amount(RAIN, now) * 0.6 + amount(STORM, now),
        set onThunder(f) { onThunder = f; },
    };
})();
