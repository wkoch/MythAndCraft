// Everything there is to hear. No files: every sound is made on the spot, out of
// oscillators and noise.
//
// A sound has a place. Sound.at plays one there and it reaches whoever listens
// fainter, duller and more to one side the farther it is, up to its own reach;
// past that there is nothing at all. Sound.play is for what isn't in the world:
// windows, and what happens to the player. Around both go the wind, the water,
// the fire, the insects (see scene).
window.Sound = (() => {
    'use strict';

    let ac = null, muted = false, rooms = null;
    let bus = null;          // {fx, air, echo}: where sounds go before the ears
    let out = null, lag = 0; // of the sound being made: where to, and in how long
    let busy = 0;
    const vol = Object.assign({ fx: 1, air: 1 }, (() => { try { return JSON.parse(localStorage.getItem('mc_vol')) || {}; } catch (e) { return {}; } })());
    const ear = { x: 0, y: 0, roof: false, cave: false };
    const rnd = (a, b) => a + Math.random() * (b - a), pick = (list) => list[Math.random() * list.length | 0];

    // start is called on the first key or click: browsers block sound until then.
    function start() {
        if (!ac) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            try { use(new AC()); } catch (e) { return null; }
        }
        if (ac.state === 'suspended') ac.resume();
        return ac;
    }
    // use sets up the way to the speakers.
    function use(context) {
        ac = context; loops.clear(); busy = 0;
        const last = ac.createDynamicsCompressor(), gain = () => ac.createGain();
        last.threshold.value = -10; last.knee.value = 8; last.ratio.value = 10; last.attack.value = 0.002; last.release.value = 0.18;
        rooms = { master: gain(), fx: gain(), air: gain(), wet: gain(), echo: ac.createConvolver() };
        rooms.echo.buffer = hall(1.7);
        rooms.wet.gain.value = 0.05;
        rooms.fx.connect(rooms.master); rooms.air.connect(rooms.master);
        rooms.fx.connect(rooms.wet); rooms.air.connect(rooms.wet);
        rooms.wet.connect(rooms.echo).connect(rooms.master);
        rooms.master.connect(last).connect(ac.destination);
        bus = rooms.fx; out = bus;
        levels();
    }
    function levels() {
        if (!ac) return;
        rooms.master.gain.value = muted ? 0 : 1;
        rooms.fx.gain.value = vol.fx; rooms.air.gain.value = vol.air;
    }
    function hall(secs) {
        const n = ac.sampleRate * secs | 0, b = ac.createBuffer(2, n, ac.sampleRate);
        for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0, low = 0; i < n; i++) { low += ((Math.random() * 2 - 1) - low) * 0.35; d[i] = low * Math.pow(1 - i / n, 3.2); } }
        return b;
    }
    // hush is two seconds of noise: 'white', or 'brown', which is deeper.
    const hushes = new Map();
    function hush(kind) {
        const key = kind + ac.sampleRate;
        if (!hushes.has(key)) {
            const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
            for (let i = 0, last = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (kind === 'white') d[i] = w; else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.4; } }
            for (let i = 0, m = 2000; i < m; i++) { const k = i / m; d[n - m + i] = d[n - m + i] * (1 - k) + d[i] * k; } // the ends meet
            hushes.set(key, b);
        }
        return hushes.get(key);
    }

    // --- The voices sounds are made of ---
    const later = (f, ms) => { lag += ms / 1000; try { f(); } finally { lag -= ms / 1000; } };
    const each = (list, ms, f) => list.forEach((v, i) => later(() => f(v, i), i * ms));
    function envelope(t, dur, gain, attack) {
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + Math.min(attack || 0.008, dur * 0.7));
        g.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain * 0.012), t + dur * 0.96);
        g.gain.linearRampToValueAtTime(0, t + dur);
        return g;
    }
    function run(node, t, dur) {
        busy++;
        node.onended = () => { busy--; };
        node.start(t); node.stop(t + dur + 0.02);
    }
    // tone is a note, that may slide to another.
    function tone(freq, dur, type, gain, slideTo, attack) {
        if (!ac) return;
        const t = ac.currentTime + lag, o = ac.createOscillator();
        o.type = type || 'square';
        o.frequency.setValueAtTime(freq, t);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
        o.connect(envelope(t, dur, gain || 0.12, attack)).connect(out);
        run(o, t, dur);
    }
    // noise is a puff of noise through a filter: f its pitch, to where it goes.
    function noise(dur, gain, o = {}) {
        if (!ac) return;
        const t = ac.currentTime + lag, src = ac.createBufferSource(), flt = ac.createBiquadFilter();
        src.buffer = hush(o.deep ? 'brown' : 'white'); src.loop = true;
        flt.type = o.pass || 'lowpass'; flt.frequency.setValueAtTime(o.f || 6000, t); flt.Q.value = o.q || 0.7;
        if (o.to) flt.frequency.exponentialRampToValueAtTime(o.to, t + dur);
        src.connect(flt).connect(envelope(t, dur, gain || 0.2, o.attack || 0.004)).connect(out);
        busy++; src.onended = () => { busy--; };
        src.start(t, Math.random() * 1.9); src.stop(t + dur + 0.02);
    }
    // throat is what beasts and people have: a buzz, shaped by a mouth. notes are
    // the pitches it goes through; mouth the two bands it lets out; rough how
    // many times a second it shakes; vib a trembling of the pitch.
    function throat(notes, dur, gain, o = {}) {
        if (!ac) return;
        const t = ac.currentTime + lag, src = ac.createOscillator(), env = envelope(t, dur, gain, o.attack || 0.05), [a, b] = o.mouth || [500, 1100];
        src.type = o.type || 'sawtooth';
        src.frequency.setValueAtTime(notes[0], t);
        notes.slice(1).forEach((f, i) => src.frequency.linearRampToValueAtTime(f, t + dur * (i + 1) / (notes.length - 1)));
        for (const [f, k, q] of [[a, 1, 2.2], [b, 0.45, 4], [a * 0.5, 0.5, 0.8]]) {
            const flt = ac.createBiquadFilter(), g = ac.createGain();
            flt.type = 'bandpass'; flt.frequency.value = f; flt.Q.value = q; g.gain.value = k * 2.2;
            src.connect(flt).connect(g).connect(env);
        }
        let last = env;
        const wobble = (rate, depth, param, type) => { const l = ac.createOscillator(), g = ac.createGain(); l.type = type; l.frequency.value = rate; g.gain.value = depth; l.connect(g).connect(param); run(l, t, dur); };
        if (o.rough) { const g = ac.createGain(); g.gain.value = 0.55; wobble(o.rough, 0.45, g.gain, 'sine'); env.connect(g); last = g; }
        if (o.vib) wobble(o.vib, notes[0] * 0.035, src.frequency, 'sine');
        last.connect(out);
        run(src, t, dur);
        if (o.breath) noise(dur, gain * o.breath, { pass: 'bandpass', f: b * 1.3, q: 0.8, attack: o.attack || 0.05 });
    }
    const thud = (gain, f = 95) => { tone(f, 0.16, 'sine', gain, f * 0.45); noise(0.07, gain * 0.6, { f: 700 }); };
    const ring = (f, dur, gain) => { for (const [k, v] of [[1, 1], [2.76, 0.5], [5.4, 0.25]]) tone(f * k, dur / Math.sqrt(k), 'sine', gain * v); };
    const knock = (f, gain) => { tone(f, 0.07, 'triangle', gain, f * 0.6); noise(0.03, gain * 0.7, { f: 1600 }); };

    // =====================================================================
    // The sounds
    // =====================================================================
    // Each one: how many pixels it carries, and how it is made. A tile is 32. How
    // loud each is beside the others is in LOUD. Those were measured: let the context
    // run for half a second first, or the compressor is still shut and short sounds
    // seem faint.
    const BOOK = {
        // Work, by what is worked on.
        chop: [640, () => { knock(rnd(170, 200), 0.17); noise(0.05, 0.1, { pass: 'bandpass', f: 1500, q: 1.2 }); }],
        pick: [680, () => { const f = rnd(1750, 2100); tone(f, 0.07, 'sine', 0.05); tone(f * 1.52, 0.05, 'sine', 0.03); noise(0.05, 0.12, { pass: 'highpass', f: 2200 }); thud(0.06, 130); }],
        clang: [860, () => { ring(rnd(1180, 1260), 0.55, 0.05); noise(0.03, 0.1, { pass: 'highpass', f: 3000 }); }],
        hammer: [600, () => { knock(rnd(230, 270), 0.13); }],
        dig: [420, () => { noise(0.14, 0.2, { f: 1100, to: 380 }); noise(0.09, 0.05, { pass: 'bandpass', f: 2600 }); }],
        rustle: [320, () => { noise(0.12, 0.06, { pass: 'bandpass', f: 3200, q: 0.9, attack: 0.03 }); later(() => noise(0.13, 0.05, { pass: 'bandpass', f: 2500, q: 0.9, attack: 0.03 }), 90); }],
        sweep: [260, () => noise(0.34, 0.04, { pass: 'bandpass', f: 2300, to: 3400, q: 0.8, attack: 0.14 })],
        page: [180, () => noise(0.16, 0.04, { pass: 'highpass', f: 2600, attack: 0.07 })],
        munch: [180, () => each([0, 1], 130, () => noise(0.05, 0.05, { pass: 'bandpass', f: rnd(900, 1600), q: 1.4 }))],
        timber: [900, () => { throat([190, 120, 160], 0.35, 0.05, { rough: 34, mouth: [700, 1500] }); later(() => { thud(0.3, 80); noise(0.6, 0.16, { f: 2400, to: 500 }); }, 300); }],
        crumble: [700, () => { each([0, 1, 2, 3], 45, () => noise(0.09, 0.14, { f: rnd(700, 2000) })); thud(0.12); }],
        place: [360, () => { knock(rnd(200, 240), 0.1); later(() => noise(0.06, 0.06, { f: 900 }), 40); }],
        door: [420, () => { throat([210, 260, 230], 0.26, 0.022, { rough: 46, mouth: [800, 1700] }); later(() => knock(150, 0.1), 210); }],
        slide: [420, () => { noise(0.3, 0.06, { pass: 'bandpass', f: 900, to: 1500, q: 1, attack: 0.05 }); later(() => knock(210, 0.09), 270); }],
        bell: [420, () => each([2093, 2637], 110, (f) => ring(f, 0.7, 0.035))],
        schoolbell: [1300, () => each([0, 1, 2, 3, 4, 5], 340, (i) => ring(i % 2 ? 784 : 880, 1.1, 0.07))],
        clank: [620, () => { thud(0.14, 75); later(() => ring(620, 0.25, 0.03), 130); later(() => noise(0.28, 0.05, { pass: 'highpass', f: 3000, attack: 0.05 }), 260); }],
        putter: [380, () => { tone(62, 0.09, 'sawtooth', 0.05, 48); noise(0.05, 0.05, { f: 500 }); }],

        // Steps, by the ground.
        grass: [210, () => noise(0.07, 0.035, { pass: 'bandpass', f: rnd(900, 1500), q: 0.7, attack: 0.012 })],
        stone: [260, () => { noise(0.035, 0.06, { pass: 'bandpass', f: rnd(1500, 2100), q: 1.2 }); tone(150, 0.04, 'sine', 0.04, 90); }],
        wood: [260, () => { tone(rnd(125, 155), 0.06, 'triangle', 0.075, 80); noise(0.03, 0.03, { f: 900 }); }],
        sand: [190, () => noise(0.1, 0.035, { f: 1500, to: 500, attack: 0.02 })],
        snow: [230, () => { noise(0.1, 0.05, { pass: 'bandpass', f: rnd(1700, 2300), q: 1.6, attack: 0.02 }); later(() => noise(0.05, 0.03, { pass: 'bandpass', f: 1200, q: 2 }), 50); }],
        mud: [230, () => { noise(0.1, 0.06, { f: 700, to: 260, attack: 0.02 }); tone(180, 0.09, 'sine', 0.03, 320); }],
        hoof: [520, () => { knock(rnd(300, 360), 0.09); later(() => knock(rnd(240, 280), 0.07), 95); }],
        wheel: [420, () => { noise(0.2, 0.05, { f: 420, attack: 0.05 }); throat([310, 270], 0.12, 0.008, { rough: 50, mouth: [900, 1900] }); }],
        chain: [220, () => noise(0.02, 0.025, { pass: 'highpass', f: 4200 })],
        motor: [720, () => { tone(rnd(56, 62), 0.24, 'sawtooth', 0.045, 60, 0.06); noise(0.2, 0.03, { f: 300, attack: 0.06 }); }],
        volt: [360, () => tone(rnd(208, 216), 0.26, 'sine', 0.022, 220, 0.08)],
        steam: [1100, () => { noise(0.17, 0.13, { pass: 'bandpass', f: 520, q: 0.7, attack: 0.02 }); tone(70, 0.1, 'triangle', 0.07, 50); }],
        prop: [1400, () => { tone(rnd(82, 88), 0.24, 'sawtooth', 0.07, 84, 0.06); noise(0.22, 0.06, { f: 420, attack: 0.06 }); }],
        whir: [420, () => { tone(rnd(410, 440), 0.22, 'triangle', 0.018, 430, 0.06); noise(0.2, 0.02, { pass: 'highpass', f: 3200, attack: 0.06 }); }],
        row: [420, () => { noise(0.3, 0.07, { f: 1100, to: 420, attack: 0.08 }); tone(340, 0.16, 'sine', 0.03, 190); }],

        // Fights.
        swing: [340, () => noise(0.15, 0.07, { pass: 'bandpass', f: 700, to: 2300, q: 1.3, attack: 0.05 })],
        fist: [460, () => { thud(0.2, 120); noise(0.04, 0.12, { pass: 'bandpass', f: 1300 }); }],
        club: [520, () => { thud(0.26, 105); knock(240, 0.1); }],
        blade: [620, () => { noise(0.09, 0.14, { pass: 'highpass', f: 2600, attack: 0.012 }); ring(rnd(2300, 2700), 0.22, 0.018); later(() => thud(0.17, 110), 35); }],
        hurt: [520, () => { throat([210, 150], 0.18, 0.12, { mouth: [650, 1300] }); thud(0.14); }],
        shoot: [560, () => { throat([190, 130], 0.12, 0.05, { type: 'triangle', mouth: [400, 900] }); noise(0.14, 0.07, { pass: 'bandpass', f: 2200, to: 900, attack: 0.02 }); }],
        thud: [520, () => { thud(0.28, 80); noise(0.16, 0.06, { f: 900, to: 300 }); }],
        thunk: [420, () => { knock(320, 0.12); tone(150, 0.12, 'triangle', 0.04, 140); }],
        burst: [1700, () => { noise(0.09, 0.3, { f: 3800, to: 700 }); tone(130, 0.07, 'square', 0.09, 55); }],
        shot: [1700, () => { noise(0.05, 0.4, { f: 9000 }); noise(0.42, 0.26, { f: 2600, to: 240 }); tone(150, 0.2, 'sawtooth', 0.13, 48); }],
        boom: [1700, () => { noise(0.08, 0.5, { f: 8000 }); noise(1.6, 0.6, { deep: true, f: 900, to: 90 }); tone(88, 1, 'triangle', 0.36, 26); each([0, 1, 2, 3], 190, () => noise(0.1, 0.06, { f: 1700 })); }],
        fuse: [420, () => { for (let i = 0; i < 24; i++) later(() => noise(0.1, 0.045, { pass: 'highpass', f: rnd(3000, 5200) }), i * 130); }],
        zap: [760, () => { tone(980, 0.16, 'sawtooth', 0.07, 180); noise(0.09, 0.12, { pass: 'highpass', f: 1500 }); }],
        shock: [820, () => { tone(1500, 0.12, 'sawtooth', 0.05, 240); noise(0.07, 0.08, { pass: 'highpass', f: 2000 }); }],
        zapped: [520, () => { for (let i = 0; i < 4; i++) later(() => tone(700 + i * 120, 0.05, 'square', 0.03, 300), i * 60); }],
        arc: [900, () => { tone(1700, 0.09, 'sawtooth', 0.05, 320); noise(0.06, 0.1, { pass: 'highpass', f: 1800 }); }],
        seek: [900, () => { tone(980, 0.16, 'sine', 0.09, 1900); noise(0.04, 0.05); }],
        plasma: [1100, () => { tone(1400, 0.22, 'sawtooth', 0.05, 160); tone(700, 0.3, 'sine', 0.1, 90); noise(0.08, 0.06); }],

        // Machines and lights.
        engine: [900, () => { for (let i = 0; i < 9; i++) later(() => { tone(52 + i * 5, 0.09, 'sawtooth', 0.07, 44); noise(0.05, 0.05, { f: 900 }); }, i < 3 ? i * 190 : 480 + i * 45); }],
        whistle: [1700, () => { for (const [f, at] of [[620, 0], [784, 20], [620, 420], [784, 440]]) later(() => tone(f, at > 400 ? 0.7 : 0.26, 'triangle', 0.08), at); noise(0.9, 0.05, { pass: 'bandpass', f: 1400 }); }],
        rocket: [1700, () => { tone(420, 0.9, 'sine', 0.05, 1500); for (const t of [1000, 1500, 2000]) later(() => { noise(0.5, 0.2, { f: 5000, to: 600 }); tone(190, 0.3, 'triangle', 0.09, 60); each([0, 1, 2, 3, 4], 70, () => noise(0.04, 0.04, { pass: 'highpass', f: 5000 })); }, t); }],
        countdown: [1700, () => { for (let i = 0; i < 10; i++) later(() => tone(i === 9 ? 1175 : 784, i === 9 ? 0.5 : 0.12, 'square', 0.05), i * 1000); }],
        liftoff: [2600, () => { noise(4.8, 0.7, { deep: true, f: 1200, to: 200, attack: 0.4 }); noise(3.4, 0.16, { f: 3000, to: 500, attack: 0.3 }); tone(46, 4, 'sawtooth', 0.16, 110); tone(90, 2.6, 'triangle', 0.2, 34); }],
        fall: [900, () => { noise(0.5, 0.3, { f: 1800, to: 200 }); tone(80, 0.4, 'triangle', 0.2, 38); each([0, 1, 2], 120, () => noise(0.08, 0.1, { f: 1500 })); }],
        burn: [560, () => { noise(1.1, 0.13, { pass: 'bandpass', f: 700, q: 0.6, attack: 0.1 }); for (let i = 0; i < 7; i++) later(() => noise(0.02, 0.1, { pass: 'highpass', f: 2600 }), rnd(0, 900)); }],
        feed: [420, () => { noise(0.14, 0.09, { f: 2400 }); tone(523, 0.12, 'triangle', 0.07, 784); }],
        splash: [420, () => { noise(0.3, 0.14, { f: 2600, to: 500 }); tone(520, 0.12, 'sine', 0.07, 210); later(() => tone(700, 0.07, 'sine', 0.03, 420), 120); }],
        heal: [520, () => each([523, 659, 880], 90, (f) => tone(f, 0.3, 'sine', 0.09))],
        hum: [620, () => { tone(98, 0.9, 'triangle', 0.12, 220); tone(196, 0.9, 'sine', 0.06, 440); }],
        tidy: [360, () => { tone(988, 0.07, 'sine', 0.04); later(() => tone(1319, 0.09, 'sine', 0.04), 70); }],
        chime: [900, (n) => each(n < 0 ? [330, 311, 294] : [[0, 523, 587, 659, 784, 880, 1047, 1175, 1319, 1568][Math.min(9, n)] || 1568], 150, (f) => { tone(f, 1.4, 'sine', 0.09); tone(f * 2.01, 0.9, 'sine', 0.03); })],
        solved: [1300, () => each([392, 494, 587, 784, 988, 1175], 140, (f) => { tone(f, 1.6, 'sine', 0.08); tone(f * 1.5, 1, 'triangle', 0.02); })],
        dawn: [1700, () => { each([131, 196, 262, 330, 392, 523, 659, 784, 1047], 330, (f, i) => { tone(f, 3.4 - i * 0.2, 'sine', 0.08); tone(f * 2, 1.6, 'triangle', 0.02); }); noise(3, 0.03, { f: 1500, attack: 1 }); }],
        form: [620, () => each([784, 988, 1175, 1568], 60, (f) => tone(f, 0.35, 'sine', 0.06))],
        blink: [620, () => { tone(330, 0.5, 'sine', 0.09, 1760); later(() => tone(1568, 0.5, 'sine', 0.05), 260); }],
        power: [820, () => { tone(196, 1.4, 'sine', 0.1, 392); later(() => each([587, 784, 1175], 130, (f) => tone(f, 0.9, 'sine', 0.05)), 120); }],
        love: [320, () => { tone(784, 0.12, 'sine', 0.05); later(() => tone(1047, 0.18, 'sine', 0.05), 90); }],

        bark: [760, () => CRIES[100][1]()],
        meow: [360, () => meow(0.07)],
        purr: [200, () => { for (let i = 0; i < 14; i++) later(() => tone(58, 0.045, 'sawtooth', 0.05, 46), i * 55); }],

        // What only the player hears: news, windows, a catch.
        learn: [0, () => each([392, 523, 659, 784], 120, (f) => { tone(f, 0.5, 'triangle', 0.12); tone(f * 2, 0.3, 'sine', 0.03); })],
        pickup: [0, () => tone(880, 0.08, 'triangle', 0.11, 1320)],
        warn: [0, () => tone(262, 0.12, 'triangle', 0.1, 220)],
        talk: [0, () => tone(440, 0.05, 'triangle', 0.08, 560)],
        gift: [0, () => { tone(587, 0.09, 'triangle', 0.1); later(() => tone(880, 0.14, 'triangle', 0.1), 90); }],
        coins: [0, () => each([2350, 2794, 2489], 70, (f) => ring(f, 0.22, 0.028))],
        bite: [0, () => { tone(880, 0.07, 'square', 0.1); later(() => tone(1175, 0.12, 'square', 0.1), 80); }],
        catch: [0, () => each([523, 659, 784, 1047], 85, (f) => tone(f, 0.12, 'triangle', 0.13))],
        soul: [0, () => each([659, 880, 784], 110, (f) => tone(f, 0.4, 'sine', 0.05))],
        voyage: [0, () => { noise(3.6, 0.16, { f: 1200, attack: 0.6 }); tone(60, 3.4, 'triangle', 0.18, 150); later(() => each([392, 523, 659, 784, 1047], 420, (f) => tone(f, 1.8, 'sine', 0.05)), 900); }],

        // The land's own voices, for scene.
        owl: [1100, () => { for (const [at, d] of [[0, 0.28], [420, 0.14], [600, 0.14], [820, 0.5]]) later(() => { tone(370, d, 'sine', 0.07, 330, 0.06); tone(740, d, 'sine', 0.008, 660, 0.06); }, at); }],
        howl: [1700, () => { const k = rnd(0.88, 1.12); throat([240 * k, 400 * k, 430 * k, 420 * k, 260 * k], 2.4, 0.07, { type: 'triangle', mouth: [600, 1150], vib: 5, attack: 0.3 }); }],
        frog: [620, () => { const f = rnd(150, 210), n = 2 + Math.random() * 3 | 0; for (let i = 0; i < n; i++) later(() => throat([f, f * 1.25], 0.16, 0.05, { rough: 38, mouth: [700, 1500], attack: 0.02 }), i * 240); }],
        cricket: [420, () => { const f = rnd(3900, 4700); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) later(() => tone(f, 0.022, 'sine', 0.016), i * 260 + j * 34); }],
        bellcricket: [420, () => { const f = rnd(4100, 4400); for (let i = 0; i < 16; i++) later(() => tone(f, 0.05, 'sine', 0.004 + Math.sin(i / 15 * Math.PI) * 0.014), i * 58); }],
        cicada: [700, () => { for (let i = 0; i < 6; i++) later(() => noise(0.42, 0.028, { pass: 'bandpass', f: 4300 + i * 60, to: 4900, q: 9, attack: 0.24 }), i * 380); }],
        gull: [900, () => { for (let i = 0, n = 2 + Math.random() * 3 | 0; i < n; i++) later(() => throat([900, 1250, 820], 0.28, 0.03, { mouth: [1400, 2600], type: 'triangle' }), i * 330); }],
        crow: [900, () => { for (let i = 0, n = 2 + Math.random() * 2 | 0; i < n; i++) later(() => throat([470, 520, 430], 0.24, 0.05, { rough: 62, mouth: [1100, 1900] }), i * 420); }],
        drip: [520, () => { const f = rnd(900, 1700); tone(f, 0.05, 'sine', 0.05, f * 1.7); later(() => tone(f * 1.1, 0.04, 'sine', 0.02, f * 1.9), 90); }],
        bubble: [420, () => { for (let i = 0, n = 2 + Math.random() * 4 | 0; i < n; i++) later(() => { const f = rnd(260, 620); tone(f, 0.08, 'sine', 0.03, f * 1.9); }, i * rnd(60, 130)); }],
        crackle: [360, () => { for (let i = 0, n = 1 + Math.random() * 3 | 0; i < n; i++) later(() => noise(rnd(0.012, 0.035), rnd(0.03, 0.12), { pass: 'bandpass', f: rnd(1200, 3800), q: 0.8 }), i * rnd(20, 110)); }],
        drum: [0, () => { for (const t of [0, 420, 1300, 1720]) later(() => tone(70, 0.4, 'sine', 0.07, 48), t); }],
    };

    // Birds, two for each side: phrases of short whistles, [pitch, to, ms, ms after].
    const BIRDS = [
        [[[3100, 2700, 90, 120], [2500, 2900, 110, 150], [3400, 3000, 70, 90], [3300, 2500, 190, 0]], [[4200, 4200, 60, 140], [3500, 3500, 60, 140], [4200, 4200, 60, 140], [3500, 3500, 60, 0]]],
        [[[1500, 1520, 620, 640], [2300, 3100, 90, 110], [3300, 2400, 180, 0]], [[3800, 3300, 70, 110], [3900, 3400, 70, 110], [4100, 3200, 160, 0]]], // the first is an uguisu
    ];
    function bird(side) {
        const k = rnd(0.94, 1.08);
        let at = 0;
        for (const [f, to, ms, gap] of pick(BIRDS[side ? 1 : 0])) { later(() => tone(f * k, ms / 1000, 'sine', 0.034, to * k, Math.min(0.03, ms / 3000)), at); at += gap; }
    }

    // --- Creatures ---
    // By type (see MobType): how far they carry, what they say for nothing, when
    // they strike and when they are struck. Those who don't speak up have null.
    const growl = (f, dur, gain, mouth, rough = 28) => throat([f, f * 1.15, f * 0.8], dur, gain, { rough, mouth, breath: 0.35 });
    const yelp = (f, gain) => throat([f, f * 1.5, f * 0.9], 0.2, gain, { type: 'triangle', mouth: [f * 1.2, f * 2.2], attack: 0.015 });
    const snap = (gain) => { noise(0.03, gain, { pass: 'highpass', f: 2400 }); knock(420, gain * 0.7); };
    const bones = (n, gain) => { for (let i = 0; i < n; i++) later(() => tone(rnd(900, 1500), 0.035, 'triangle', gain, 700), i * rnd(50, 80)); };
    const cat = (f, dur, gain) => throat([f, f * 1.3, f * 0.72], dur, gain, { rough: 42, mouth: [760, 1900], breath: 0.6 });
    const moo = (f, dur, gain) => throat([f, f * 1.12, f * 0.86], dur, gain, { mouth: [420, 900], attack: 0.16 });
    const cluck = (n, gain) => { for (let i = 0; i < n; i++) later(() => throat([560, 760, 420], 0.07, gain, { mouth: [1000, 2100], attack: 0.01 }), i * rnd(130, 210)); };
    const bark = (f, gain) => { throat([f, f * 1.5, f * 0.8], 0.12, gain, { mouth: [720, 1500], attack: 0.012, breath: 0.6 }); };
    const squeak = (f, n, gain) => { for (let i = 0; i < n; i++) later(() => tone(f * rnd(0.94, 1.06), 0.05, 'triangle', gain, f * 0.72), i * 75); };
    const neigh = (gain) => throat([620, 980, 860, 700, 420], 0.95, gain, { rough: 13, mouth: [1200, 2500], breath: 0.4 });
    const CRIES = {
        2: [1100, () => growl(92, 0.7, 0.07, [480, 1100]), () => { growl(105, 0.42, 0.2, [620, 1500], 34); later(() => snap(0.2), 170); }, () => yelp(620, 0.12)],
        3: [620, () => bones(5, 0.035), () => { noise(0.14, 0.07, { pass: 'bandpass', f: 800, to: 2300 }); later(() => bones(4, 0.1), 80); }, () => bones(6, 0.09)],
        4: [1200, () => growl(66, 0.6, 0.09, [330, 760], 19), () => { growl(72, 0.75, 0.26, [420, 900], 23); later(() => thud(0.3, 70), 260); }, () => growl(88, 0.3, 0.18, [420, 900], 23)],
        5: [1300, () => growl(82, 0.9, 0.09, [420, 980], 16), () => { growl(108, 0.9, 0.27, [520, 1150], 25); later(() => thud(0.24, 80), 300); }, () => growl(128, 0.35, 0.18, [520, 1150], 25)],
        6: [760, () => noise(0.7, 0.03, { pass: 'highpass', f: 3800, attack: 0.3 }), () => { noise(0.36, 0.13, { pass: 'highpass', f: 3000, attack: 0.06 }); tone(700, 0.32, 'sine', 0.05, 280); }, () => throat([880, 1240, 700], 0.4, 0.09, { mouth: [1500, 2800], breath: 0.8 })],
        7: [820, () => { tone(330, 1.5, 'sine', 0.04, 247, 0.4); tone(333, 1.5, 'sine', 0.03, 250, 0.4); }, () => { tone(560, 0.7, 'sine', 0.1, 165); noise(0.5, 0.06, { pass: 'bandpass', f: 1500, to: 500, attack: 0.1 }); }, () => tone(440, 0.8, 'sine', 0.08, 880, 0.1)],
        8: [760, () => { each([0, 1], 190, () => throat([120, 95], 0.13, 0.08, { rough: 40, mouth: [420, 900], breath: 0.7 })); }, () => { throat([150, 240, 130], 0.34, 0.2, { rough: 38, mouth: [620, 1500], breath: 0.5 }); later(() => thud(0.24), 170); }, () => throat([640, 1050, 780], 0.34, 0.12, { rough: 24, mouth: [1100, 2400] })],
        9: [1300, () => throat([80, 62], 0.55, 0.09, { rough: 21, mouth: [360, 800], breath: 0.7 }), () => { throat([84, 104, 58], 1, 0.3, { rough: 24, mouth: [480, 1050], breath: 0.5 }); later(() => { noise(0.1, 0.14, { pass: 'bandpass', f: 1500, to: 700 }); thud(0.22); }, 280); }, () => growl(108, 0.4, 0.2, [520, 1200], 27)],
        10: [1000, () => each([0, 1, 2], 330, () => cat(74, 0.2, 0.08)), () => { cat(165, 0.5, 0.2); later(() => snap(0.16), 210); }, () => cat(260, 0.26, 0.13)],
        11: [460, () => squeak(5200, 3, 0.014), () => { squeak(4600, 4, 0.04); noise(0.12, 0.06, { f: 900 }); }, () => squeak(5600, 2, 0.04)],
        12: [1000, () => noise(0.9, 0.12, { deep: true, f: 420, attack: 0.3 }), () => { noise(0.5, 0.3, { deep: true, f: 700, attack: 0.08 }); later(() => { thud(0.42, 58); each([0, 1, 2], 60, () => noise(0.08, 0.1, { f: 1500 })); }, 240); }, () => { ring(520, 0.2, 0.04); noise(0.12, 0.16, { f: 1500 }); }],
        13: [260, null, null, () => squeak(2900, 2, 0.05)],
        14: [620, () => { if (Math.random() < 0.3) throat([330, 390, 300], 0.5, 0.05, { rough: 15, mouth: [700, 1500] }); }, null, () => throat([480, 560, 380], 0.32, 0.09, { rough: 17, mouth: [900, 1900] })],
        15: [1700, () => tone(44, 1.3, 'sawtooth', 0.05, 38, 0.4), () => { throat([330, 540, 500, 380], 1, 0.2, { mouth: [900, 1900], rough: 31, breath: 0.4 }); later(() => thud(0.45, 52), 330); }, () => throat([420, 620, 360], 0.6, 0.16, { mouth: [900, 1900], rough: 31 })],
        16: [1200, () => cat(68, 0.7, 0.08), () => { cat(112, 0.85, 0.27); later(() => snap(0.2), 260); }, () => cat(190, 0.3, 0.17)],
        17: [1300, () => cat(62, 0.8, 0.08), () => { cat(98, 1, 0.28); later(() => snap(0.2), 280); }, () => cat(170, 0.34, 0.17)],
        18: [900, () => moo(112, 1.1, 0.09), () => { throat([95, 75], 0.3, 0.2, { rough: 30, mouth: [400, 900], breath: 0.9 }); later(() => thud(0.32), 210); }, () => moo(150, 0.5, 0.14)],
        19: [900, () => { if (Math.random() < 0.4) neigh(0.07); else noise(0.4, 0.06, { pass: 'bandpass', f: 650, q: 1.2, attack: 0.05 }); }, null, () => neigh(0.12)],
        20: [420, () => cluck(2 + Math.random() * 2 | 0, 0.04), null, () => cluck(4, 0.1)],
        21: [1700, () => growl(48, 1.4, 0.12, [260, 620], 14), () => { throat([62, 84, 40], 1.8, 0.4, { rough: 19, mouth: [420, 950], breath: 0.7 }); later(() => noise(1, 0.2, { pass: 'bandpass', f: 900, to: 400, attack: 0.2 }), 500); }, () => growl(78, 0.7, 0.26, [420, 950], 22)],
        23: [900, () => { tone(220, 0.5, 'square', 0.014); later(() => tone(277, 0.4, 'square', 0.012), 520); }, () => { tone(1250, 0.3, 'sawtooth', 0.08, 140); noise(0.12, 0.1, { pass: 'highpass', f: 1800 }); }, () => each([880, 660, 440], 70, (f) => tone(f, 0.09, 'square', 0.05))],
        24: [420, () => bark(520, 0.05), null, () => yelp(900, 0.08)],
        25: [360, () => meow(0.045), null, () => meow(0.09)],
        26: [260, () => squeak(3300, 2, 0.02), () => squeak(3000, 3, 0.05), () => squeak(3700, 2, 0.06)],
        // Those people keep: 100 a dog, 101 a cat, 102 a chicken, 103 a cow.
        100: [760, () => bark(rnd(270, 330), 0.07), () => { growl(120, 0.3, 0.14, [620, 1400], 36); later(() => bark(320, 0.17), 150); later(() => snap(0.12), 260); }, null],
        101: [360, () => meow(0.05), null, null],
        102: [360, () => cluck(1 + Math.random() * 3 | 0, 0.035), null, null],
        103: [820, () => moo(rnd(118, 138), 1.2, 0.08), null, null],
    };
    CRIES[22] = CRIES[21];
    function meow(gain) { const k = rnd(0.92, 1.1); throat([420 * k, 720 * k, 640 * k, 380 * k], 0.55, gain, { mouth: [1000, 2300], attack: 0.07 }); }
    const LOUD = {
        chop: 1.19, pick: 1.32, clang: 1.62, hammer: 1.4, dig: 1.35, rustle: 1.47, sweep: 1.12, page: 0.59, munch: 2.78, timber: 0.65, crumble: 1.18,
        place: 1.4, door: 1.32, slide: 1.22, bell: 1.02, schoolbell: 1.26, clank: 0.74, putter: 1.47, grass: 2.5, stone: 1.41, wood: 1.03, sand: 2.31,
        snow: 2.62, mud: 1.45, hoof: 1.42, wheel: 2.8, chain: 2.9, motor: 1.81, volt: 1.22, steam: 1.87, prop: 2.05, whir: 1.39, row: 1.77,
        fist: 0.84, club: 0.79, blade: 1.21, hurt: 1.24, shoot: 2.13, thud: 0.52, thunk: 1.46, burst: 4.28, shot: 4.12, boom: 1.05, fuse: 0.76,
        shock: 2.72, zapped: 2.83, arc: 2.25, seek: 1.46, plasma: 1.67, engine: 1.95, whistle: 1.39, rocket: 1.38, countdown: 1.8, liftoff: 1.05,
        burn: 1.51, feed: 1.06, splash: 0.99, heal: 0.8, hum: 0.53, tidy: 1.06, chime: 0.67, solved: 0.73, dawn: 0.85, form: 0.94, blink: 0.68,
        power: 0.72, love: 0.98, bark: 1.92, meow: 0.67, purr: 1.3, owl: 0.6, howl: 0.83, frog: 1.47, cricket: 1.91, bellcricket: 1.77, cicada: 2.74,
        gull: 1.12, crow: 1.54, drip: 1.28, bubble: 1.48, crackle: 2.04, learn: 0.68, pickup: 0.89, warn: 0.92, talk: 1.11, gift: 0.95, coins: 1.31,
        catch: 0.87, soul: 0.81, voyage: 0.58, drum: 0.51, idle2: 1.05, idle3: 2.46, idle4: 0.99, idle5: 0.95, idle6: 1.59, idle7: 0.56, idle9: 1.02,
        idle10: 1.25, idle11: 4.61, idle12: 1.27, idle14: 1.15, idle15: 1.7, idle16: 1.25, idle17: 1.48, idle18: 0.55, idle19: 1.2, idle20: 1.53,
        idle21: 1.09, idle22: 1.09, idle23: 2.56, idle24: 0.8, idle25: 0.53, idle26: 2.99, idle100: 0.86, idle101: 0.53, idle102: 1.72, idle103: 0.47,
        strike2: 1.51, strike3: 2.92, strike4: 0.76, strike5: 0.93, strike6: 1.28, strike7: 1.1, strike8: 0.76, strike9: 0.95, strike11: 4.27,
        strike12: 0.51, strike15: 0.63, strike16: 1.12, strike17: 1.33, strike18: 0.64, strike21: 1.36, strike22: 1.33, strike23: 1.93,
        strike26: 4.22, strike100: 1.1, hurt2: 0.54, hurt3: 2.34, hurt4: 1.34, hurt5: 1.25, hurt6: 1.05, hurt7: 1.01, hurt8: 1.36, hurt9: 1.34,
        hurt10: 1.28, hurt11: 4.11, hurt12: 2.46, hurt13: 3.85, hurt14: 1.84, hurt15: 1.45, hurt16: 1.33, hurt17: 1.48, hurt18: 0.88, hurt19: 1.1,
        hurt20: 1.14, hurt21: 2.22, hurt22: 2.25, hurt23: 3.16, hurt24: 0.59, hurt25: 0.68, hurt26: 2.54, swing: 3.49, zap: 1.66, fall: 0.89,
        bite: 0.74, idle8: 1.28, strike10: 1.04,
    };
    const MOODS = { idle: 1, strike: 2, hurt: 3 };

    // =====================================================================
    // Where they come from
    // =====================================================================
    // heard is how loud something is, from 0 to 1, at a distance of what carries
    // so far: whole up close, a quarter at half the way, almost nothing near the
    // end and nothing at all beyond.
    const NEAR = 70;
    const heard = (d, reach) => (d >= reach ? 0 : d <= NEAR ? 1 : Math.pow(1 - (d - NEAR) / (reach - NEAR), 2));
    // from makes a sound at a place. o: {n, gain, inside: under a roof other than
    // the listener's, air: part of the surroundings}.
    function from(x, y, reach, make, o = {}) {
        if (!ac || muted) return false;
        const dx = x - ear.x, dy = y - ear.y, d = Math.hypot(dx, dy), v = heard(d, reach) * (o.gain === undefined ? 1 : o.gain) * (o.inside ? 0.45 : 1);
        if (v < 0.003 || busy > 90 && v < 0.2) return false;
        const g = ac.createGain(), dull = ac.createBiquadFilter();
        g.gain.value = v * (o.loud || 1);
        dull.type = 'lowpass'; dull.frequency.value = Math.min(19000, 700 + 18000 * Math.pow(1 - d / reach, 1.7)) * (o.inside ? 0.12 : 1);
        g.connect(dull);
        if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-0.85, Math.min(0.85, dx / 520)); dull.connect(p).connect(o.air ? rooms.air : rooms.fx); } else dull.connect(o.air ? rooms.air : rooms.fx);
        const was = [out, lag];
        out = g; lag += reach > 1000 ? d / 5000 : 0; // from afar, it is seen before it is heard
        try { make(o.n); } catch (e) { /* sound is best-effort */ } finally { [out, lag] = was; }
        return true;
    }
    function at(name, x, y, o) { const s = BOOK[name]; return !!s && from(x, y, s[0] || 420, s[1], { ...o, loud: LOUD[name] }); }
    function play(name, n) {
        const s = BOOK[name];
        if (!s || !ac || muted) return;
        const was = out;
        try { if (LOUD[name]) { out = ac.createGain(); out.gain.value = LOUD[name]; out.connect(was); } s[1](n); } catch (e) { /* sound is best-effort */ } finally { out = was; }
    }
    function cry(type, mood, x, y, o) {
        const c = CRIES[type], make = c && c[MOODS[mood]];
        return !!make && from(x, y, c[0] * (mood === 'idle' ? 0.75 : 1), make, { ...o, loud: LOUD[mood + type] });
    }

    // speak is what talk sounds like: no words, only a voice. who gives it its
    // pitch; text how long it goes on, and whether it goes up at the end.
    const VOWELS = [[800, 1200], [450, 2000], [320, 2350], [480, 900], [340, 760]];
    function speak(x, y, text, who, o = {}) {
        const n = Math.max(2, Math.min(11, Math.round(text.length / 4.5))), base = (who.small ? 330 : who.girl ? 225 : 128) * (0.9 + (who.id * 37 % 21) / 100), asks = /\?\s*$/.test(text), loud = /!\s*$/.test(text);
        from(x, y, loud ? 480 : 360, () => {
            let at = 0;
            for (let i = 0; i < n; i++) {
                const c = text.charCodeAt(i * 4 % text.length) || 97, f = base * (1 + ((c * 7 + i * 13) % 9 - 4) * 0.028 + (asks && i > n - 3 ? 0.16 : 0) - i / n * 0.08);
                later(() => throat([f, f * (asks && i === n - 1 ? 1.25 : 0.95)], 0.1, 0.06, { mouth: VOWELS[(c + i) % 5].map((v) => v * (who.small ? 1.25 : who.girl ? 1.12 : 1)), attack: 0.02 }), at);
                at += 92 + (c % 5) * 11 + (c % 11 === 0 ? 90 : 0);
            }
        }, o);
    }
    const giggle = (x, y) => from(x, y, 420, () => { const f = rnd(420, 520); for (let i = 0; i < 5; i++) later(() => throat([f * (1 - i * 0.05), f * (0.9 - i * 0.05)], 0.08, 0.05, { mouth: [900, 1900], attack: 0.012 }), i * 105); });

    // =====================================================================
    // Around the player
    // =====================================================================
    // A loop goes on forever and only gets louder or fainter.
    const loops = new Map();
    function loop(name, level, pan, o) {
        if (!ac) return;
        let l = loops.get(name);
        if (!l) {
            if (level < 0.002) return;
            const src = ac.createBufferSource(), flt = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : null;
            src.buffer = hush(o.deep ? 'brown' : 'white'); src.loop = true; src.playbackRate.value = o.rate || 1;
            flt.type = o.pass || 'lowpass'; flt.frequency.value = o.f; flt.Q.value = o.q || 0.6; g.gain.value = 0;
            src.connect(flt).connect(g);
            if (p) g.connect(p).connect(rooms.air); else g.connect(rooms.air);
            src.start(0, Math.random() * 1.5);
            loops.set(name, l = { g, flt, p });
        }
        const t = ac.currentTime;
        l.g.gain.setTargetAtTime(level, t, o.ease || 0.6);
        if (o.f) l.flt.frequency.setTargetAtTime(o.f, t, 0.8);
        if (l.p) l.p.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, pan || 0)), t, 0.5);
    }

    // scene is called at every frame with what is around: x, y, roof, cave, world
    // (another realm), side, hour, season (0 spring), cold (on snow), wet (0 to 1),
    // storm, trees (how many are near), water {n, x, y, sea}, swamp, fire {x, y, d}.
    let nextLook = 0, gust = 0.5, gustTo = 0.5, nextEvent = 0, nextPhrase = 0, nextFar = 0;
    function scene(now, s) {
        Object.assign(ear, { x: s.x, y: s.y, roof: !!s.roof, cave: !!s.cave });
        if (!ac || now < nextLook) return;
        nextLook = now + 200;
        const night = s.hour >= 19.5 || s.hour < 5.5, open = !s.cave && !s.world, thin = s.roof ? 0.3 : 1, dusk = s.hour >= 17.5 && s.hour < 20 || s.hour >= 5 && s.hour < 7;
        rooms.wet.gain.setTargetAtTime(s.cave ? 0.5 : s.world ? 0.4 : s.roof ? 0.1 : night ? 0.1 : 0.05, ac.currentTime, 0.5);
        // The wind comes and goes; storms, winter and open heights have more.
        if (Math.random() < 0.06) gustTo = Math.random();
        gust += (gustTo - gust) * 0.07;
        const blow = open ? (0.1 + (s.season === 3 ? 0.18 : 0) + (s.cold ? 0.22 : 0) + (s.high ? 0.14 : 0) + s.storm * 0.6) * (0.35 + gust * 0.9) : 0;
        loop('wind', blow * 0.5 * thin, Math.sin(now / 7000) * 0.4, { deep: true, f: (260 + gust * 420 + s.storm * 260) * (s.roof ? 0.6 : 1) });
        loop('leaves', open ? Math.min(1, s.trees / 14) * blow * 0.045 * thin * (s.season === 3 ? 0.3 : 1) : 0, Math.sin(now / 5000) * 0.5, { pass: 'highpass', f: 2600 });
        loop('rain', open ? s.wet * (s.roof ? 0.028 : 0.05) : 0, 0, { f: s.roof ? 900 : 2300, ease: 0.4 });
        loop('roof', open && s.roof ? s.wet * 0.05 : 0, 0, { pass: 'bandpass', f: 420, q: 1.1, ease: 0.4 });
        // Water: a stream runs on, the sea breathes.
        const w = s.water, near = w && open ? heard(Math.hypot(w.x - s.x, w.y - s.y), 420) * Math.min(1, w.n / 14) * thin : 0, swell = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(now / 1500), 2), pan = w ? (w.x - s.x) / 420 : 0;
        loop('stream', w && !w.sea ? near * 0.032 : 0, pan, { pass: 'bandpass', f: 820 + gust * 260, q: 0.8 });
        loop('sea', w && w.sea ? near * swell * 0.075 : 0, pan * 0.6, { f: 480 + swell * 700, ease: 0.35 });
        const f = s.fire;
        loop('fire', f ? heard(f.d, 340) * 0.09 : 0, f ? (f.x - s.x) / 420 : 0, { deep: true, f: 520, ease: 0.3 });
        loop('cave', s.cave ? 0.16 : 0, 0, { deep: true, f: 130 });
        loop('deep', s.world === 2 ? 0.2 : 0, 0, { deep: true, f: 240 });
        loop('hell', s.world === 3 ? 0.24 : 0, 0, { deep: true, f: 320 });

        if (muted) return;
        if (f && Math.random() < 0.3) at('crackle', f.x, f.y, { air: true });
        if (now > nextEvent) {
            nextEvent = now + rnd(350, 1100);
            // Something somewhere around, to one side or the other.
            const a = Math.random() * 6.283, d = rnd(170, 430), x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d, o = { air: true, inside: s.roof }, chance = (p) => Math.random() < p;
            const wet = s.wet > 0.25, warm = s.season < 3 && !s.cold, summer = s.season === 1;
            if (s.cave) { if (chance(0.3)) at('drip', x, y, o); }
            else if (s.world === 2) { if (chance(0.4)) at('bubble', x, y, o); }
            else if (s.world === 3) { if (chance(0.6)) at('crackle', x, y, o); }
            else if (open && !wet) {
                if (night && warm) { if (s.side && s.season === 2 && chance(0.4)) at('bellcricket', x, y, o); else if (chance(summer ? 0.75 : 0.45)) at('cricket', x, y, o); }
                if (night && s.trees > 3 && chance(0.035)) at('owl', x, y, o);
                if (!night && warm && s.trees > 1 && chance((dusk ? 0.45 : 0.2) * Math.min(1, s.trees / 9))) from(x, y, 720, () => bird(s.side), o);
                if (!night && summer && s.hour > 10 && s.trees > 3 && chance(s.side ? 0.22 : 0.08)) at('cicada', x, y, o);
                if (!night && s.season === 3 && chance(0.03)) at('crow', x, y, o);
                if (!night && w && w.sea && chance(0.09)) at('gull', x, y, o);
            }
            if (open && warm && (s.swamp || night && w && !w.sea && w.n > 8) && chance(s.swamp ? 0.45 : 0.2)) at('frog', x, y, o);
        }
        if (now > nextFar) { // a wolf nobody sees
            nextFar = now + rnd(40000, 95000);
            if (open && night && now > 60000) { const a = Math.random() * 6.283; at('howl', s.x + Math.cos(a) * 900, s.y + Math.sin(a) * 900, { air: true, inside: s.roof }); }
        }
        music(now, s, night);
    }

    // A few plucked notes now and then, on a scale for each side of the world; at
    // night a slow drum. The other worlds have their own, slower: the Moon, the
    // sea, the fire, the stars.
    const SCALES = [[196, 220, 262, 294, 330, 392, 440, 523], [220, 233, 294, 330, 349, 440, 466, 587]];
    const FAR_SCALES = [null, [131, 196, 247, 294, 370, 392, 494, 587], [147, 165, 220, 247, 294, 330, 440, 494], [98, 110, 131, 147, 165, 196, 220, 262], [330, 370, 415, 494, 554, 659, 740, 831]];
    function music(now, s, night) {
        if (now < nextPhrase) return;
        const first = !nextPhrase;
        nextPhrase = now + rnd(16000, 38000);
        if (first || s.playing) return;
        const was = out;
        out = rooms.air;
        if (night && !s.world && !s.cave) { if (Math.random() < 0.6) BOOK.drum[1](); out = was; return; }
        const scale = FAR_SCALES[s.world] || SCALES[s.side], slow = s.world || s.cave ? 2 : 1;
        let i = Math.random() * scale.length | 0, t = 0;
        for (let n = 3 + (Math.random() * 3 | 0); n > 0; n--) {
            const f = scale[i];
            later(() => { tone(f, 1.1 * slow, s.world ? 'sine' : 'triangle', s.world ? 0.045 : 0.028); tone(f * 2, 0.4 * slow, 'sine', 0.01); }, t);
            t += pick([260, 390, 520, 780]) * slow;
            i = Math.max(0, Math.min(scale.length - 1, i + pick([-2, -1, 1, 1, 2])));
        }
        out = was;
    }

    // tune plays whoever has an instrument in hand, a radio or a house with music.
    // Called at every frame with {x, y, kind: 'fiddle', 'band' or 'lute', inside},
    // or nothing.
    const TUNES = [[4, 5, 7, 5, 4, 2, 4, 1, 2, 4, 5, 4, 2, 0, 1, 0], [0, 1, 2, 5, 4, 2, 1, 2, 4, 5, 7, 5, 4, 2, 1, 0]];
    const DANCES = [[0, 2, 4, 5, 4, 2, 5, 7, 5, 4, 2, 4, 1, 2, 0, 0], [0, 3, 4, 3, 5, 4, 3, 1, 0, 1, 3, 4, 7, 5, 4, 3]];
    let nextNote = 0, noteNo = 0;
    function tune(now, side, p) {
        if (!p) { noteNo = 0; return; }
        if (!ac || now < nextNote) return;
        const s = SCALES[side], n = noteNo++, o = { inside: p.inside };
        if (p.kind === 'band') { // a bass, and a tune over it
            from(p.x, p.y, 460, () => { tone(s[[0, 2, 4, 2, 3, 5, 4, 1][(n >> 1) % 8]] / 2, 0.24, 'triangle', 0.05); if (n % 8 !== 7 && n % 3 !== 1) tone(s[TUNES[side][(n * 3 + (n >> 4)) % 16]] * 2, 0.2, 'square', 0.014); }, o);
            nextNote = now + (n % 2 ? 150 : 260);
        } else if (p.kind === 'lute') { // plucked, and a hand on the drum
            const f = s[DANCES[side][(n + (n >> 5) * 3) % 16]] * (n % 32 > 23 ? 2 : 1);
            from(p.x, p.y, 640, () => { if (n % 16 !== 15) { tone(f, 0.5, 'triangle', 0.065, 0, 0.004); tone(f * 2, 0.2, 'sine', 0.02, 0, 0.004); noise(0.012, 0.03, { pass: 'highpass', f: 3000 }); } if (n % 4 === 0) tone(s[0] / 2, 0.5, 'triangle', 0.04); if (n % 4 === 2) noise(0.05, 0.035, { f: 700 }); }, o);
            nextNote = now + [240, 240, 240, 240, 240, 120, 120, 240][n % 8] * (side ? 1.35 : 1);
        } else {
            const f = s[TUNES[side][n % 16]] * 2, long = n % 4 === 3;
            from(p.x, p.y, 640, () => { if (side) tone(f, long ? 0.62 : 0.34, 'triangle', 0.09); else throat([f, f], long ? 0.62 : 0.34, 0.06, { vib: 5.5, mouth: [1100, 2300], attack: 0.04 }); tone(f / 2, 0.4, 'sine', 0.03); }, o);
            nextNote = now + (long ? 560 : 280);
        }
    }

    // thunder: where the lightning falls, or from somewhere beyond the hills.
    function thunder(close, x = ear.x, y = ear.y) {
        const was = out;
        if (!ac || muted) return;
        out = rooms.air;
        if (close) from(x, y, 3000, () => { noise(0.12, 0.5, { f: 9000 }); noise(2.2, 0.8, { deep: true, f: 1300, to: 90 }); tone(70, 0.9, 'triangle', 0.26, 30); }, { air: true, inside: ear.roof });
        else later(() => { noise(3.2, 0.34, { deep: true, f: 420, to: 80, attack: 0.5 }); later(() => noise(1.6, 0.18, { deep: true, f: 300, attack: 0.3 }), 700); }, rnd(300, 1600));
        out = was;
    }

    function setMuted(on) { muted = on; levels(); }
    function setVolume(which, v) { vol[which] = v; levels(); try { localStorage.setItem('mc_vol', JSON.stringify(vol)); } catch (e) { /* it lasts until the page closes */ } }

    return { start, use, play, at, cry, speak, giggle, scene, tune, thunder, heard, ear, LOUD, vol, setVolume, setMuted, BOOK, CRIES, get muted() { return muted; } };
})();
