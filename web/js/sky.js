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
            if (!b.done) { b.done = true; flashUntil = now + 160; onThunder(true, b.x, b.y); }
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

    // --- Things in the air ---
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
    // drawNight darkens all but what the lights reach.
    function drawNight(c, s, dark) {
        // Even by the fire, a night is blue; its light is amber.
        if (dark > 0.02) {
            const n = (d) => Math.round(255 - (255 - d) * dark * 0.8);
            c.globalCompositeOperation = 'multiply'; c.fillStyle = 'rgb(' + n(142) + ',' + n(148) + ',' + n(200) + ')'; c.fillRect(0, 0, s.w, s.h); c.globalCompositeOperation = 'source-over';
        }
        drawVeil(c, s, '8,11,34', dark * 0.86, s.lights);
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
    }
    // draw paints everything above the world. s: {x, y, w, h: the view;
    // tod; now; under: in a mine, where there is no sky; lights: [[x, y, radius,
    // power]] on screen; cold: the player is
    // on snow, where rain falls as snow; me: {x, y} on screen; season}
    function draw(c, s) {
        if (s.under) { drawNight(c, s, 1); return; }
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
        drawNight(c, s, dark);
        if (dark > 0.4 && s.season === 1) drawFireflies(c, s, (dark - 0.4) / 0.6 * calmAir, now);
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
