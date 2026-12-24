(() => {
    'use strict';

    // --- DOM ---
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');
    const logEl = document.getElementById('log');

    // --- View: full-window canvas ---
    // The backing store matches physical pixels. The art is vector, so the
    // world scales to always show about the same height; the HUD has its own
    // scale. setLayer switches between them: VW/VH are always the
    // visible size in the current layer's units.
    const TARGET_TILES_HIGH = 17;
    let zoom = 1, uiScale = 1, layerScale = 1;
    let VW = 0, VH = 0;
    let camX = 0, camY = 0; // world position of the view's top-left corner

    function resizeView() {
        const dpr = window.devicePixelRatio || 1;
        const w = Math.max(1, Math.round(innerWidth * dpr));
        const h = Math.max(1, Math.round(innerHeight * dpr));
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
        // In eighths, so tiles start on whole device pixels.
        zoom = Math.max(0.75, Math.round(h / (TARGET_TILES_HIGH * 32) * 8) / 8);
        uiScale = Math.max(1, Math.round(h / 400) / 2);
        Art.clearStamps();
        setLayer(zoom);
    }
    function setLayer(scale) {
        layerScale = scale;
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        VW = canvas.width / scale;
        VH = canvas.height / scale;
    }
    // snap rounds a coordinate to a whole device pixel in the current layer.
    const snap = (v) => Math.round(v * layerScale) / layerScale;
    addEventListener('resize', resizeView);
    resizeView();

    function log(kind, msg) {
        const line = document.createElement('div');
        line.className = 'log-' + kind;
        line.textContent = msg;
        logEl.appendChild(line);
        while (logEl.childElementCount > 8) logEl.firstElementChild.remove();
        setTimeout(() => line.classList.add('fade'), kind === 'chat' ? 15000 : 7000);
    }

    // --- Audio (M24) ---
    // A tiny synthesized SFX engine. Zero-dep + no asset files: every sound
    // is generated on the fly from WebAudio oscillators + noise envelopes.
    // The context is lazily created on the first user input (browsers block
    // audio until a gesture) and reused thereafter.
    let audioCtx = null;
    let audioMuted = false;

    function ensureAudio() {
        if (!audioCtx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            try { audioCtx = new AC(); } catch (e) { return null; }
        }
        if (audioCtx.state === 'suspended') audioCtx.resume();
        return audioCtx;
    }

    // tone plays an oscillator with a quick attack + exponential decay,
    // optionally gliding the pitch to slideTo over the duration.
    function tone(freq, dur, type, gain, slideTo) {
        const ac = ensureAudio();
        if (!ac || audioMuted) return;
        const t = ac.currentTime;
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = type || 'square';
        o.frequency.setValueAtTime(freq, t);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(gain || 0.12, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(ac.destination);
        o.start(t);
        o.stop(t + dur + 0.02);
    }

    // noise plays a short decaying white-noise burst (impacts, digging).
    function noise(dur, gain) {
        const ac = ensureAudio();
        if (!ac || audioMuted) return;
        const n = Math.floor(ac.sampleRate * dur);
        const buf = ac.createBuffer(1, n, ac.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
        const src = ac.createBufferSource();
        src.buffer = buf;
        const g = ac.createGain();
        g.gain.value = gain || 0.2;
        src.connect(g).connect(ac.destination);
        src.start();
    }

    const SFX = {
        mine: () => tone(170, 0.05, 'square', 0.05),
        dig: () => noise(0.12, 0.16),
        hit: () => tone(320, 0.07, 'square', 0.11, 150),
        hurt: () => { tone(110, 0.18, 'sawtooth', 0.15, 70); noise(0.1, 0.09); },
        levelup: () => { tone(523, 0.1, 'square', 0.11); setTimeout(() => tone(659, 0.1, 'square', 0.11), 90); setTimeout(() => tone(784, 0.16, 'square', 0.11), 180); },
        pickup: () => tone(880, 0.08, 'triangle', 0.11, 1320),
        coin: () => { tone(988, 0.06, 'square', 0.09); setTimeout(() => tone(1319, 0.1, 'square', 0.09), 55); },
        breaktool: () => { noise(0.18, 0.2); tone(200, 0.15, 'sawtooth', 0.11, 80); },
        talk: () => tone(440, 0.05, 'triangle', 0.08, 560),
        friend: () => { tone(587, 0.09, 'triangle', 0.1); setTimeout(() => tone(880, 0.14, 'triangle', 0.1), 90); },
        splash: () => { noise(0.16, 0.12); tone(520, 0.12, 'sine', 0.09, 210); },
        bite: () => { tone(880, 0.07, 'square', 0.1); setTimeout(() => tone(1175, 0.12, 'square', 0.1), 80); },
        catch: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.12, 'triangle', 0.13), i * 85)),
        door: () => { tone(190, 0.09, 'triangle', 0.1, 130); setTimeout(() => noise(0.05, 0.08), 90); },
        // The temple bell: a low stroke with partials that ring out.
        bell: () => [[98, 5, 0.2], [196, 4, 0.09], [235, 3.4, 0.07], [294, 2.6, 0.05], [523, 1.4, 0.025]].forEach(([f, d, g]) => tone(f, d, 'sine', g, f * 0.985)),
        heart: () => { tone(58, 0.13, 'sine', 0.2, 42); setTimeout(() => tone(52, 0.15, 'sine', 0.15, 38), 190); },
        heard: () => { tone(62, 1.1, 'sawtooth', 0.09, 38); noise(0.5, 0.07); },
        touched: () => { noise(0.7, 0.2); tone(740, 0.8, 'sawtooth', 0.06, 90); tone(48, 1, 'sine', 0.22, 30); },
        salt: () => { noise(0.3, 0.09); tone(1568, 0.5, 'sine', 0.05, 2093); },
        pray: () => { noise(0.04, 0.1); setTimeout(() => noise(0.04, 0.1), 330); setTimeout(() => tone(1175, 1.6, 'sine', 0.06), 700); },
        rule: () => [294, 311, 220].forEach((f, i) => setTimeout(() => tone(f, 1.2, 'triangle', 0.07), i * 260)),
        stairs: () => [0, 1, 2, 3].forEach((i) => setTimeout(() => tone(210 - i * 22, 0.06, 'square', 0.07), i * 95)),
    };

    // The rain is a loop of noise whose volume follows the weather.
    let rainGain = null;
    function rainSound(level) {
        if (!audioCtx || (!rainGain && level < 0.01)) return;
        if (!rainGain) {
            const n = audioCtx.sampleRate * 2, buf = audioCtx.createBuffer(1, n, audioCtx.sampleRate), d = buf.getChannelData(0);
            for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
            const src = audioCtx.createBufferSource(), low = audioCtx.createBiquadFilter();
            rainGain = audioCtx.createGain();
            src.buffer = buf; src.loop = true;
            low.type = 'lowpass'; low.frequency.value = 1800;
            rainGain.gain.value = 0;
            src.connect(low).connect(rainGain).connect(audioCtx.destination);
            src.start();
        }
        rainGain.gain.setTargetAtTime(audioMuted ? 0 : level * 0.06, audioCtx.currentTime, 0.4);
    }
    Sky.onThunder = (close) => { noise(close ? 0.9 : 1.4, close ? 0.35 : 0.07); tone(70, 0.8, 'triangle', close ? 0.3 : 0.1, 32); };

    // A few plucked notes now and then, on a Japanese scale; low tones in the mist.
    const SCALE = [220, 233, 294, 330, 349, 440, 466, 587];
    let nextPhrase = 0;
    function ambience(now, misty) {
        if (!audioCtx || now < nextPhrase) return;
        const first = !nextPhrase;
        nextPhrase = now + (misty ? 7000 + Math.random() * 6000 : 11000 + Math.random() * 13000);
        if (first) return;
        if (misty) { tone(55 * (Math.random() < 0.5 ? 1 : 1.06), 5, 'sine', 0.07); if (Math.random() < 0.4) setTimeout(() => tone(233, 2.6, 'sine', 0.018, 220), 1400); return; }
        let i = Math.random() * SCALE.length | 0, at = 0;
        for (let n = 3 + (Math.random() * 3 | 0); n > 0; n--) {
            const f = SCALE[i];
            setTimeout(() => { tone(f, 1.1, 'triangle', 0.028); tone(f * 2, 0.4, 'sine', 0.01); }, at);
            at += [260, 390, 520, 780][Math.random() * 4 | 0];
            i = Math.max(0, Math.min(SCALE.length - 1, i + [-2, -1, 1, 1, 2][Math.random() * 5 | 0]));
        }
    }

    function sfx(name) {
        const f = SFX[name];
        if (f) { try { f(); } catch (e) { /* audio is best-effort */ } }
    }

    let mineSfxTick = 0; // throttle the mining tick sound

    // --- Keyboard ---
    const keys = { u: false, d: false, l: false, r: false };
    const keyMap = {
        'w': 'u', 'arrowup': 'u',
        's': 'd', 'arrowdown': 'd',
        'a': 'l', 'arrowleft': 'l',
        'd': 'r', 'arrowright': 'r',
    };
    addEventListener('keydown', (e) => {
        ensureAudio(); // first keypress unlocks/resumes the audio context
        // Chat (M25) captures input while open: Enter sends, Escape cancels,
        // every other key types into the box (so we don't preventDefault or
        // run game bindings). Enter also opens chat when it's closed.
        if (chatOpen) {
            if (e.key === 'Enter') { sendChat(); e.preventDefault(); }
            else if (e.key === 'Escape') { closeChat(); e.preventDefault(); }
            return;
        }
        // The character creator and the hospital notice own the keyboard.
        if (UI.creating) return;
        // With a window open, Enter and Tab belong to its buttons.
        const windowOpen = UI.menuOpen || UI.boardOpen || openChest || openShop || talking;
        if (windowOpen && (e.key === 'Enter' || (e.key === 'Tab' && !UI.menuOpen))) return;
        if (e.key === 'Enter') { openChat(); e.preventDefault(); return; }
        const tab = { '?': 'help', f1: 'help', i: 'bag', tab: 'bag', c: 'craft', n: 'map', v: 'folk', l: 'plants', r: 'rules' }[e.key.toLowerCase()];
        if (tab) {
            closePanels();
            UI.toggleMenu(tab);
            e.preventDefault();
            return;
        }
        // F3: network/debug readout.
        if (e.key === 'F3') { debugOpen = !debugOpen; e.preventDefault(); return; }
        const k = keyMap[e.key.toLowerCase()];
        if (k) { keys[k] = true; e.preventDefault(); return; }
        // Mute toggle: J silences all SFX.
        if (e.key.toLowerCase() === 'j') {
            audioMuted = !audioMuted;
            log('sys', audioMuted ? 'Som desligado' : 'Som ligado');
            e.preventDefault();
            return;
        }
        // Hotbar: 1..9 select slots 1-9, 0 selects slot 10.
        if (/^[0-9]$/.test(e.key)) {
            pickSlot(Math.floor(activeSlot / 10) * 10 + (parseInt(e.key, 10) + 9) % 10);
            e.preventDefault();
            return;
        }
        // H = eat whatever fits best.
        if (e.key.toLowerCase() === 'h') {
            const best = bestFood();
            if (best) tryUse(best); else log('sys', 'Você não tem comida nem bandagem.');
            e.preventDefault();
            return;
        }
        // G = throw blessed salt.
        if (e.key.toLowerCase() === 'g') {
            if (inventory.get(SALT)) tryUse(SALT); else log('sys', 'Você não tem sal bento. A Greta vende no mercado.');
            e.preventDefault();
            return;
        }
        // Z = lie down right here, or get up.
        if (e.key.toLowerCase() === 'z') {
            if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'sleep' }));
            e.preventDefault();
            return;
        }
        // Sell hotkey: K = sell the active hotbar slot's whole stack.
        if (e.key.toLowerCase() === 'k') {
            trySellActive();
            e.preventDefault();
            return;
        }
        // Buy hotkey: B = buy the (unowned) farm plot you're standing in.
        if (e.key.toLowerCase() === 'b') {
            if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'buy_farm' }));
            e.preventDefault();
            return;
        }
        // Mount hotkey: M = mount best owned vehicle / dismount (M21).
        if (e.key.toLowerCase() === 'm') {
            if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'mount' }));
            e.preventDefault();
            return;
        }
        if (e.key === 'Escape') {
            closePanels();
            UI.closeMenu();
            e.preventDefault();
            return;
        }
        // Interact hotkey: E = use the tile under the cursor (door/bed/chest/
        // market/NPC). With a panel open, E closes it (toggle).
        if (e.key.toLowerCase() === 'e') {
            e.preventDefault();
            if (fishing) { if (!e.repeat) reel(true); return; }
            if (e.repeat) return;
            if (openChest) closeChestPanel();
            else if (openShop) closeShopPanel();
            else if (talking) closeDialoguePanel();
            else if (UI.boardOpen) UI.closeBoard();
            else { startSweep(); tryInteract(); }
            return;
        }
    });
    addEventListener('keyup', (e) => {
        const k = keyMap[e.key.toLowerCase()];
        if (k) { keys[k] = false; e.preventDefault(); }
        if (e.key.toLowerCase() === 'e') { reel(false); sweep = null; }
    });
    addEventListener('blur', () => {
        keys.u = keys.d = keys.l = keys.r = false;
        mouseHeld = planting = false;
        sweep = null;
        reel(false);
    });

    // --- Mouse ---
    let mouseHeld = false;
    let mouseScreenX = 0, mouseScreenY = 0;

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('mousedown', (e) => {
        ensureAudio(); // unlock/resume audio on the first click too
        if (e.button === 0) {
            e.preventDefault();
            updateMouse(e);
            if (fishing) { reel(true); return; }
            const who = me && npcUnder();
            if (who && inTalkReach(who)) { talkTo(who); return; }
            const w = me && inventory.get(ROD) && mouseWorld();
            if (w && getTile(Math.floor(w.x / tileSize), Math.floor(w.y / tileSize)) === 5) { tryInteract(); return; }
            mouseHeld = true;
            return;
        }
        if (e.button === 2) { updateMouse(e); explainBlocked(); tryPlace(); planting = !!cropOfSeed(slotItem()); e.preventDefault(); }
    });
    addEventListener('mouseup', (e) => {
        if (e.button === 0) { mouseHeld = false; reel(false); }
        if (e.button === 2) planting = false;
    });
    // Wheel cycles the hotbar, so every slot is reachable without the keyboard.
    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const n = placeableSlots.length;
        if (n && e.deltaY) pickSlot((activeSlot + (e.deltaY > 0 ? 1 : -1) + n) % n);
    }, { passive: false });
    canvas.addEventListener('mousemove', updateMouse);
    canvas.addEventListener('mouseleave', () => { mouseHeld = planting = false; });

    function updateMouse(e) {
        const rect = canvas.getBoundingClientRect();
        mouseScreenX = (e.clientX - rect.left) * (canvas.width / rect.width);
        mouseScreenY = (e.clientY - rect.top) * (canvas.height / rect.height);
    }

    // --- Sim params (overridden by welcome) ---
    let tickMS = 50;
    let speed = 200;
    let worldW = 0, worldH = 0;
    let tileSize = 32;
    let chunkSize = 32;
    let mapCW = 0, mapCH = 0;
    let deepCH = 0;          // chunk rows of the mine, below the surface
    let floorSide = 64;      // tiles per side of a mine floor
    let playerW = 24, playerH = 24;
    let solidSet = new Set();
    let mineableHP = new Map(); // tile id -> HP
    let mineNeeds = new Map();  // tile id -> least pickaxe power that breaks it
    let tools = [];             // [{item, kind, power}]; kinds: 1 pickaxe, 2 axe, 3 sword
    let mineRange = 96, mineRangeSq = 96 * 96;

    // Hotbar: what the player carries that can be placed, in the order it was
    // picked up. activeSlot indexes it.
    let placeables = [];     // welcome.placeable_items: [{item, tile}, ...]
    let placeableSlots = []; // [{item, tile}, ...]
    let crops = [];          // welcome.crops, by kind
    let zones = [];          // [{id, type, min_tx, min_ty, max_tx, max_ty, owner}]
    let buildings = [];      // [{kind, zone, tx, ty, w, h}]; kinds 1 and 2 can be entered
    let farmPrice = 0;
    let job = null;          // current job: {kind, have, need, pay, spots}
    let goal = null;         // story progress: {goal, have, need}
    let landMap = null;      // what the map window draws
    let boardSpot = null;    // where the job board is, once seen
    let myName = '';         // this player's account name ('' = guest)
    let shopBuy = [];        // [{item, price}] market catalog
    let shopSell = new Map(); // item -> sell price
    let activeSlot = 0;

    // The mist (internal/game/mist.go).
    const SALT = 92;
    const shades = new Map(); // kind:id -> {k, x, y, h}
    let calm = 100;
    let spirit = { faith: 0, owned: [], worn: [], broke: 0, quiet: false, festival: false };
    let bell = null;          // {at, still, ends}: when it tolled, when to be still, until when
    let saltUntil = 0, nextBeat = 0;
    const shrineDo = (what, n) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'shrine', do: what, n: n || 0 })); };
    // isMisty: the hours when shades walk, on nights without a festival.
    function isMisty() { const h = timeOfDay * 24; return !spirit.quiet && !spirit.festival && (h >= 23 || h < 5); }
    // strangerNear is whoever waits under the red umbrella, within reach.
    function strangerNear() {
        const n = me && shades.get('2:0');
        if (!n || Math.hypot(n.x - me.x, n.y - me.y) > mineRange - 4) return null;
        const w = mouseWorld();
        return w && Math.abs(w.x - n.x) < 20 && w.y > n.y - 60 && w.y < n.y + 16 || !tileHint() ? n : null;
    }

    let recipes = [];        // [{id, inputs:[{item,count}], outputs:[{item,count}]}]

    // Combat state from welcome + tick.
    const mobTypes = new Map(); // type id -> {max_hp, size, speed, damage, melee_range, aggro_range}
    let playerMaxHP = 100;
    let attackRange = 96, attackRangeSq = 96 * 96;
    let playerHP = 100;
    const mobs = new Map();    // mob id -> {type, x, y, hp, prevHP, flashUntil}
    const animalTypes = new Map(); // type id -> {size, produce_seconds}
    const animals = new Map();  // animal id -> {type, x, y, ready}
    const projectiles = new Map(); // proj id -> {type, x, y}
    let playerHPPrev = 100;
    let playerHurtUntil = 0;
    let playerCold = false; // in snow without a coat (M20) → frost overlay
    let myVehicle = 0;      // own mount type (M21); 0 = on foot
    let timeOfDay = 0.5;    // 0..1 day cycle (M25); 0.5 = noon
    let sky = { day: 1, season: 0, weather: 0 };
    let playerDebt = 0;     // owed to the hospital
    let mySleep = 0;        // 1 in bed, 2 on the ground
    let food = new Map();   // item -> energy it gives
    let fishing = null;     // own line: the last 'fish' message, with prev and at
    let fadeUntil = 0;      // black screen after taking a ladder
    const canSleep = () => timeOfDay >= 18 / 24 || timeOfDay < 6 / 24;

    // Progression.
    let playerXP = 0;
    let playerLevel = 1;
    let playerMoney = 0;
    let playerAttackDmg = 10;
    let xpPerLevel = 20;
    let inventoryCap = 64;
    const ground = new Map(); // ground id -> {item, count, x, y}

    // --- Tilemap (client copy) ---
    const chunks = new Map();
    const chunkKey = (cx, cy) => cx + ',' + cy;

    function getTile(tx, ty) {
        if (tx < 0 || ty < 0 || tx >= mapCW * chunkSize || ty >= (mapCH + deepCH) * chunkSize) return 12;
        const cx = Math.floor(tx / chunkSize);
        const cy = Math.floor(ty / chunkSize);
        const c = chunks.get(chunkKey(cx, cy));
        if (!c) return -1;
        const lx = tx - cx * chunkSize;
        const ly = ty - cy * chunkSize;
        return c[ly * chunkSize + lx];
    }

    function isSolidTile(tx, ty) {
        const t = getTile(tx, ty);
        if (t === -1) return true;
        return solidSet.has(t);
    }

    // floorOf returns the mine floor of a world position, 0 on the surface.
    // Mirrors floorOfTile in internal/game/mine.go.
    function floorOf(x, y) {
        const ty = Math.floor(y / tileSize) - mapCH * chunkSize;
        if (ty < 0 || !deepCH) return 0;
        return Math.floor(ty / floorSide) * Math.floor(mapCW * chunkSize / floorSide) + Math.floor(x / tileSize / floorSide) + 1;
    }

    // --- Physics (mirrors server/tilemap.Move) ---
    const EPS = 0.001;

    function solidAt(x, y) {
        const x0 = x - playerW / 2;
        const y0 = y - playerH / 2;
        const x1 = x + playerW / 2 - EPS;
        const y1 = y + playerH / 2 - EPS;
        const tx0 = Math.floor(x0 / tileSize);
        const ty0 = Math.floor(y0 / tileSize);
        const tx1 = Math.floor(x1 / tileSize);
        const ty1 = Math.floor(y1 / tileSize);
        for (let ty = ty0; ty <= ty1; ty++) {
            for (let tx = tx0; tx <= tx1; tx++) {
                if (isSolidTile(tx, ty)) return true;
            }
        }
        return false;
    }

    function stepPhysics(state, input, dt) {
        let dx = 0, dy = 0;
        if (input.l) dx -= 1;
        if (input.r) dx += 1;
        if (input.u) dy -= 1;
        if (input.d) dy += 1;
        if (dx === 0 && dy === 0) return;
        if (dx !== 0 && dy !== 0) {
            const inv = 1 / Math.SQRT2;
            dx *= inv; dy *= inv;
        }
        dx *= speed * dt;
        dy *= speed * dt;

        // Lines up with a gap one tile wide, as tilemap.Move does.
        const middle = (v) => (Math.floor(v / tileSize) + 0.5) * tileSize;
        const towards = (d, step) => Math.max(-step, Math.min(step, d));
        if (dx === 0 && dy !== 0 && solidAt(state.x, state.y + dy)) {
            const mid = middle(state.x);
            if (!solidAt(mid, state.y + dy) && !solidAt(mid, state.y)) dx = towards(mid - state.x, Math.abs(dy));
        } else if (dy === 0 && dx !== 0 && solidAt(state.x + dx, state.y)) {
            const mid = middle(state.y);
            if (!solidAt(state.x + dx, mid) && !solidAt(state.x, mid)) state.y += towards(mid - state.y, Math.abs(dx));
        }

        let nx = state.x + dx;
        if (solidAt(nx, state.y)) {
            if (dx > 0) nx = Math.floor((nx + playerW / 2) / tileSize) * tileSize - playerW / 2 - EPS;
            else if (dx < 0) nx = Math.ceil((nx - playerW / 2) / tileSize) * tileSize + playerW / 2 + EPS;
        }
        let ny = state.y + dy;
        if (solidAt(nx, ny)) {
            if (dy > 0) ny = Math.floor((ny + playerH / 2) / tileSize) * tileSize - playerH / 2 - EPS;
            else if (dy < 0) ny = Math.ceil((ny - playerH / 2) / tileSize) * tileSize + playerH / 2 + EPS;
        }
        state.x = nx;
        state.y = ny;
    }

    // --- Smooth motion ---
    // Simulation runs at the server's 20 Hz; drawing runs at the display rate.
    // Each step glides from wherever the entity is currently drawn to its new
    // position, so motion never jumps, even with network jitter. rec.x/y stay
    // the true position: game logic must keep using those.
    const GLIDE = 1.15;     // slightly over one tick, to absorb late packets
    const SNAP_DIST = 96;   // farther than this is a teleport: don't glide

    function beginGlide(rec, now) {
        const v = viewPos(rec, now);
        rec.fx = v.x; rec.fy = v.y; rec.t0 = now;
    }
    function moveTo(rec, x, y, now) {
        if (rec.x !== undefined) beginGlide(rec, now);
        rec.x = x; rec.y = y;
    }
    function viewPos(rec, now) {
        if (rec.t0 === undefined ||
            Math.abs(rec.x - rec.fx) > SNAP_DIST || Math.abs(rec.y - rec.fy) > SNAP_DIST) {
            return { x: rec.x, y: rec.y };
        }
        const k = Math.min(1, (now - rec.t0) / (tickMS * GLIDE));
        return { x: rec.fx + (rec.x - rec.fx) * k, y: rec.fy + (rec.y - rec.fy) * k };
    }

    // --- Client state ---
    let me = null;
    let serverAck = 0;
    let seq = 0;
    const pending = [];
    const others = new Map();
    const inventory = new Map(); // itemID -> count
    let predictedMine = null;    // { tx, ty, damage, hp }

    // zoneAt returns the authored zone covering tile (tx,ty), or null.
    function zoneAt(tx, ty) {
        for (const z of zones) {
            if (tx >= z.min_tx && tx <= z.max_tx && ty >= z.min_ty && ty <= z.max_ty) return z;
        }
        return null;
    }

    // editBlocked mirrors the server's edit gate for client prediction.
    // Safe (1): nobody. Farm (2) / house (3): owner-only — blocked unless
    // this player's name matches the zone owner.
    function editBlocked(tx, ty) {
        const z = zoneAt(tx, ty);
        if (!z) return false;
        if (z.type === 1) return true;
        if (z.type === 2 || z.type === 3) return !(myName && z.owner === myName);
        return false;
    }

    // buildingAt returns the house or farmhouse around a world position, or null.
    const canEnter = (b) => b.kind <= 2;
    function buildingAt(x, y) {
        const tx = Math.floor(x / tileSize), ty = Math.floor(y / tileSize);
        return buildings.find((b) => canEnter(b) && tx >= b.tx && tx < b.tx + b.w && ty >= b.ty && ty < b.ty + b.h) || null;
    }
    // roomAt returns the public building whose room is around a world position.
    // Rooms are levels of their own, after the mine's floors.
    function roomAt(x, y) {
        const tx = Math.floor(x / tileSize), ty = Math.floor(y / tileSize);
        return buildings.find(({ room: r }) => r && tx >= r.tx && tx < r.tx + r.w && ty >= r.ty && ty < r.ty + r.h) || null;
    }
    const mineFloor = (x, y) => (roomAt(x, y) ? 0 : floorOf(x, y));
    // outdoors: a position as the map shows it; rooms are at their front door.
    function outdoors(x, y) {
        const b = roomAt(x, y);
        return b ? [(b.door_tx + 0.5) * tileSize, (b.door_ty + 0.9) * tileSize] : [x, y];
    }
    const myZone = (type) => zones.find((z) => z.type === type && myName && z.owner === myName);

    // --- Coord helpers ---
    function mouseWorld() {
        if (!me) return null;
        return { x: mouseScreenX / zoom + camX, y: mouseScreenY / zoom + camY };
    }

    // mobAtTile returns a mob whose AABB overlaps tile (tx, ty), or null.
    // Matches the server's mob-hit discovery in processCombat.
    function mobAtTile(tx, ty) {
        const tl = tx * tileSize, tt = ty * tileSize;
        const tr = tl + tileSize, tb = tt + tileSize;
        for (const m of mobs.values()) {
            const info = mobTypes.get(m.type);
            if (!info) continue;
            const s = info.size;
            if (m.x + s / 2 > tl && m.x - s / 2 < tr && m.y + s / 2 > tt && m.y - s / 2 < tb) {
                return m;
            }
        }
        return null;
    }

    // hoverTarget returns what the cursor is currently pointing at, in
    // priority order: mob > mineable tile. Returns null if neither is
    // in range or present. Used both to render the highlight and to
    // build Input (the server re-runs the same priority).
    function hoverTarget() {
        const w = mouseWorld();
        if (!w) return null;
        const tx = Math.floor(w.x / tileSize);
        const ty = Math.floor(w.y / tileSize);
        const cx = tx * tileSize + tileSize / 2;
        const cy = ty * tileSize + tileSize / 2;
        const dx = cx - me.x, dy = cy - me.y;
        const mob = mobAtTile(tx, ty);
        if (mob) {
            if (dx * dx + dy * dy > attackRangeSq) return null;
            return { kind: 'mob', tx, ty, mob };
        }
        const tile = getTile(tx, ty);
        if (tile === -1 || !mineableHP.has(tile)) return null;
        if (dx * dx + dy * dy > mineRangeSq) return null;
        if (editBlocked(tx, ty)) return null; // protected zone — no mining
        return { kind: 'tile', tx, ty, tile, hp: mineableHP.get(tile) };
    }

    const slotItem = () => (placeableSlots[activeSlot] || {}).item;
    // syncSlots follows the inventory. The chosen item stays when it runs out,
    // so the next click doesn't place something else.
    function syncSlots() {
        const chosen = slotItem(), has = (s) => inventory.get(s.item) > 0;
        const kept = placeableSlots.filter((s) => has(s) || s.item === chosen);
        placeableSlots = kept.concat(placeables.filter((s) => has(s) && !kept.some((k) => k.item === s.item)));
        activeSlot = Math.max(0, placeableSlots.findIndex((s) => s.item === chosen));
    }
    function pickSlot(i) {
        if (i >= placeableSlots.length) return;
        activeSlot = i;
        syncSlots();
    }

    // --- Plants ---
    // Kinds 1 and up take 8 tile IDs each from CROPS (tilemap.CropTile): four
    // stages dry, then the first three watered. Wheat, 0, has its own.
    const CROPS = 100, RIPE = 3;
    const WHEAT = { 21: [0, false], 22: [1, false], 23: [RIPE, false], 26: [0, true], 27: [1, true] };
    function cropAt(tx, ty) { return cropOf(getTile(tx, ty)); }
    function cropOf(t) {
        if (WHEAT[t]) return { kind: 0, stage: WHEAT[t][0], wet: WHEAT[t][1] };
        const n = t - CROPS;
        return n >= 0 && n < 88 ? { kind: 1 + (n >> 3), stage: n & 3, wet: (n & 4) > 0 } : null;
    }
    const cropOfSeed = (item) => crops.find((c) => c.seed === item);
    const inSeason = (crop) => crop.seasons.includes(sky.season);

    // Holding E goes on doing the same chore on every tile the cursor passes,
    // and holding the right button goes on planting.
    let sweep = null, planting = false; // sweep: {chore, last}
    function choreAt(tx, ty) {
        const c = cropAt(tx, ty), t = getTile(tx, ty);
        if (editBlocked(tx, ty) || floorOf(me.x, me.y)) return '';
        if (!c) return t === 1 || t === 2 ? 'till' : '';
        return c.stage === RIPE ? 'pick' : !c.wet && inventory.get(30) && crops[c.kind] && inSeason(crops[c.kind]) ? 'water' : '';
    }
    function tileInReach() {
        const w = me && mouseWorld();
        if (!w) return null;
        const tx = Math.floor(w.x / tileSize), ty = Math.floor(w.y / tileSize);
        const dx = (tx + 0.5) * tileSize - me.x, dy = (ty + 0.5) * tileSize - me.y;
        return dx * dx + dy * dy > mineRangeSq ? null : [tx, ty];
    }
    function startSweep() {
        const at = !talkTarget() && tileInReach(), chore = at && choreAt(at[0], at[1]);
        sweep = chore ? { chore, last: at.join() } : null;
    }
    function keepWorking() {
        const at = (sweep || planting) && tileInReach();
        if (!at || UI.menuOpen || UI.boardOpen || openChest || openShop || talking || chatOpen) return;
        if (planting && cropOfSeed(slotItem()) && getTile(at[0], at[1]) === 20) tryPlace();
        if (sweep && at.join() !== sweep.last && choreAt(at[0], at[1]) === sweep.chore) {
            sweep.last = at.join();
            ws.send(JSON.stringify({ t: 'interact', tx: at[0], ty: at[1] }));
        }
    }

    // Find a valid placement target: hovered tile that is non-solid,
    // within MineRange, not overlapping the player, and the active slot
    // has stock. Returns {tx, ty, item, tile} or null (with `reason`
    // when useful for debugging).
    function placeTarget() {
        if (!me || placeableSlots.length === 0 || floorOf(me.x, me.y)) return null;
        const slot = placeableSlots[activeSlot];
        if (!slot) return null;
        if ((inventory.get(slot.item) || 0) <= 0) return null;
        const w = mouseWorld();
        if (!w) return null;
        const tx = Math.floor(w.x / tileSize);
        const ty = Math.floor(w.y / tileSize);
        if (tx < 0 || ty < 0 || tx >= mapCW * chunkSize || ty >= mapCH * chunkSize) return null;
        if (isSolidTile(tx, ty)) return null;
        if (editBlocked(tx, ty)) return null; // protected zone — no building
        // Don't place on a mob — the server would reject via AABB check and
        // we'd waste the stock. Cheap local check.
        if (mobAtTile(tx, ty)) return null;
        const cx = tx * tileSize + tileSize / 2;
        const cy = ty * tileSize + tileSize / 2;
        const dx = cx - me.x, dy = cy - me.y;
        if (dx * dx + dy * dy > mineRangeSq) return null;
        const crop = cropOfSeed(slot.item);
        if (crop) return getTile(tx, ty) === 20 && inSeason(crop) ? { tx, ty, item: slot.item, tile: slot.tile } : null;
        if (cropAt(tx, ty)) return null; // don't build over a plant by accident
        // Player AABB vs tile AABB (self only; server checks all players).
        const tl = tx * tileSize, tt = ty * tileSize;
        const tr = tl + tileSize, tb = tt + tileSize;
        const pl = me.x - playerW / 2, pt = me.y - playerH / 2;
        const pr = me.x + playerW / 2, pb = me.y + playerH / 2;
        if (pr > tl && pl < tr && pb > tt && pt < tb) return null;
        return { tx, ty, item: slot.item, tile: slot.tile };
    }

    // explainBlocked tells why nothing can be placed there.
    function explainBlocked() {
        const slot = placeableSlots[activeSlot], w = me && mouseWorld();
        if (!w || !slot || !inventory.get(slot.item)) return;
        const tx = Math.floor(w.x / tileSize), ty = Math.floor(w.y / tileSize);
        if (!editBlocked(tx, ty)) {
            const crop = cropOfSeed(slot.item);
            if (crop && !inSeason(crop)) log('sys', UI.itemName(crop.item) + ' só cresce ' + UI.seasonsOf(crop) + '.');
            else if (crop && [1, 2].includes(getTile(tx, ty))) log('sys', 'Antes de plantar, are a terra: aponte para ela e aperte E.');
            return;
        }
        const z = zoneAt(tx, ty);
        log('sys', !z || z.type === 1 ? 'A cidade é de todos: aqui não dá para construir.'
            : z.owner ? 'Este terreno é de ' + z.owner + '.' : 'Este terreno está à venda. Compre antes de construir.');
    }

    function tryPlace() {
        const target = placeTarget();
        if (!target) return;
        if (ws.readyState !== WebSocket.OPEN) return;
        ws.send(JSON.stringify({
            t: 'place', tx: target.tx, ty: target.ty, item: target.item,
        }));
    }

    function tryCraft(rid) {
        if (ws.readyState !== WebSocket.OPEN) return;
        ws.send(JSON.stringify({ t: 'craft', rid }));
    }

    // bestFood picks the cheapest food for what it gives, out of those that
    // aren't partly wasted. If all are, the smallest.
    function bestFood() {
        const missing = playerMaxHP - playerHP;
        const have = [...food].filter(([id]) => inventory.get(id) > 0).sort((a, b) => a[1] - b[1]);
        const cost = ([id, gives]) => (shopSell.get(id) || 9) / gives;
        const fits = have.filter(([, gives]) => gives <= missing).sort((a, b) => cost(a) - cost(b));
        const pick = fits[0] || have[0];
        return pick && pick[0];
    }

    function tryUse(itemID) {
        if (ws.readyState !== WebSocket.OPEN) return;
        if ((inventory.get(itemID) || 0) <= 0) return;
        if (itemID !== SALT && playerHP >= playerMaxHP) return; // avoid wasting heals
        ws.send(JSON.stringify({ t: 'use', item: itemID }));
    }

    // trySellActive sells the whole stack of the active hotbar slot's item.
    // The server price-gates and clamps, so unsellable items just no-op.
    // Temporary "sell anywhere" primitive until the town market (M16).
    function trySellActive() {
        if (ws.readyState !== WebSocket.OPEN) return;
        const slot = placeableSlots[activeSlot];
        if (!slot) return;
        const count = inventory.get(slot.item) || 0;
        if (count <= 0) return;
        ws.send(JSON.stringify({ t: 'sell', item: slot.item, count }));
    }

    // aimedTile is the tile E acts on: the one under the cursor or, inside a
    // shop with the cursor on nothing useful, the counter the player leans on.
    function aimedTile() {
        const w = mouseWorld();
        const under = w && [Math.floor(w.x / tileSize), Math.floor(w.y / tileSize)];
        if (!me || !roomAt(me.x, me.y) || (w && (npcUnder() || hintAt(...under)))) return under;
        const x = Math.floor(me.x / tileSize), y = Math.floor(me.y / tileSize);
        return [[x, y - 1], [x - 1, y], [x + 1, y], [x, y + 1]].find(([tx, ty]) => [18, 19, 45, 49].includes(getTile(tx, ty)) &&
            Math.hypot((tx + 0.5) * tileSize - me.x, (ty + 0.5) * tileSize - me.y) < 46 && hintAt(tx, ty)) || under;
    }

    // tryInteract sends a "use this tile" action for the aimed tile
    // (toggle door, bind bed). The server validates range + tile
    // type, so we only do a cheap local range gate to avoid spam.
    function tryInteract() {
        if (!me || ws.readyState !== WebSocket.OPEN) return;
        const who = talkTarget();
        if (who) { talkTo(who); return; }
        const odd = strangerNear();
        if (odd) { ws.send(JSON.stringify({ t: 'interact', tx: Math.floor(odd.x / tileSize), ty: Math.floor(odd.y / tileSize) })); return; }
        const aim = aimedTile();
        if (!aim) return;
        const [tx, ty] = aim;
        const cx = tx * tileSize + tileSize / 2;
        const cy = ty * tileSize + tileSize / 2;
        const dx = cx - me.x, dy = cy - me.y;
        if (dx * dx + dy * dy > mineRangeSq) return;
        if (getTile(tx, ty) === FORGE) { UI.openMenu('craft'); return; }
        if (getTile(tx, ty) === 66) { UI.showShrine(); return; }
        if (getTile(tx, ty) === 67) { UI.openMenu('rules'); return; }
        ws.send(JSON.stringify({ t: 'interact', tx, ty }));
    }

    // --- Fishing and the mine ---
    const ROD = 33, FORGE = 45;
    let reeling = false;
    // reel tells the server the fishing button went down or up.
    function reel(hold) {
        if (hold === reeling || (hold && !fishing)) return;
        reeling = hold;
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'reel', hold }));
    }
    function onFish(msg) {
        const last = fishing;
        if (msg.state) {
            const { pos, bar, progress } = last && last.state === msg.state ? last : msg;
            fishing = Object.assign(msg, { prev: { pos, bar, progress }, at: performance.now() });
            if (!last) sfx('splash');
            else if (last.state !== msg.state) sfx(msg.state === 1 ? 'splash' : 'bite');
            return;
        }
        fishing = null;
        reeling = false;
        if (msg.item) { sfx('catch'); UI.caught(msg.item, shopSell.get(msg.item)); }
        else if (msg.lost) { sfx('splash'); log('sys', 'O peixe escapou!'); }
    }
    // nearForge mirrors the server: close to any tile of the furnace.
    function nearForge() {
        return !!me && buildings.some((b) => {
            if (b.kind !== 7 || b !== roomAt(me.x, me.y)) return false;
            for (let ty = b.room.ty; ty < b.room.ty + b.room.h; ty++) for (let tx = b.room.tx; tx < b.room.tx + b.room.w; tx++) {
                if (getTile(tx, ty) === FORGE && Math.hypot((tx + 0.5) * tileSize - me.x, (ty + 0.5) * tileSize - me.y) <= mineRange) return true;
            }
            return false;
        });
    }
    // bestTool returns the strongest tool of a kind in the backpack, or null.
    function bestTool(kind) {
        let best = null;
        for (const t of tools) if (t.kind === kind && inventory.get(t.item) > 0 && (!best || t.power > best.power)) best = t;
        return best;
    }
    const pickaxePower = () => (bestTool(1) || { power: 1 }).power;

    // --- Chest panel (M12.5) ---
    // Opening a chest (interact) makes the server push a 'chest' message;
    // we mirror its contents in a DOM overlay. Transfers are click-driven
    // and re-validated server-side, so the panel is pure presentation.
    let openChest = null;   // {tx, ty} of the chest whose panel is open
    let chestItems = [];    // last known [{id, count}] contents
    let chestCap = 64;
    let chestPanel = null;  // lazily-built DOM root
    let chestCapEl, chestListEl, invListEl;

    // el is a tiny DOM builder: tag + className + children (nodes or text).
    // Built with DOM APIs (no innerHTML) so there's no HTML-injection surface.
    const el = UI.el;

    function closePanels() {
        closeChestPanel();
        closeShopPanel();
        closeDialoguePanel();
        UI.closeBoard();
    }

    function ensureChestPanel() {
        if (chestPanel) return chestPanel;
        chestCapEl = el('span');
        chestListEl = el('div', 'clist');
        invListEl = el('div', 'clist');
        const closeBtn = el('button', null, ['Fechar']);
        closeBtn.onclick = closeChestPanel;
        const head = el('div', 'chead', [el('span', null, ['Baú ', chestCapEl]), closeBtn]);
        const cols = el('div', 'ccols', [
            el('div', 'ccol', [el('div', 'ctitle', ['Baú']), chestListEl]),
            el('div', 'ccol', [el('div', 'ctitle', ['Você']), invListEl]),
        ]);
        const hint = el('div', 'chint', ['Clique para mover a pilha. Com Shift, move só um.']);
        const root = el('div', null, [el('div', 'panel window cpanel', [head, cols, hint])]);
        root.className = 'overlay';
        document.body.appendChild(root);
        chestPanel = root;
        return root;
    }

    function itemButton(id, count, onClick) {
        return UI.button('citem', [UI.itemIcon(id), UI.itemName(id) + ' ×' + count], onClick);
    }

    function refreshChestPanel() {
        if (!openChest) return;
        const root = ensureChestPanel();
        root.classList.add('show');
        const total = chestItems.reduce((a, b) => a + b.count, 0);
        chestCapEl.textContent = '(' + total + '/' + chestCap + ')';
        chestListEl.replaceChildren();
        invListEl.replaceChildren();
        for (const it of chestItems) {
            chestListEl.appendChild(itemButton(it.id, it.count,
                (e) => chestXfer(it.id, e.shiftKey ? 1 : it.count, false)));
        }
        for (const [id, count] of inventory.entries()) {
            if (count > 0) {
                invListEl.appendChild(itemButton(id, count,
                    (e) => chestXfer(id, e.shiftKey ? 1 : count, true)));
            }
        }
    }

    function closeChestPanel() {
        openChest = null;
        if (chestPanel) chestPanel.classList.remove('show');
    }

    function chestXfer(item, count, toChest) {
        if (!openChest || ws.readyState !== WebSocket.OPEN || count <= 0) return;
        ws.send(JSON.stringify({
            t: 'chest_xfer', tx: openChest.tx, ty: openChest.ty,
            item, count, to_chest: toChest,
        }));
    }

    // --- Shop panel (M16) ---
    // Interacting with a market tile makes the server send a 'shop' open
    // signal; the catalog + prices came in welcome. Buy/sell are click-
    // driven ShopTx messages, re-gated by proximity server-side.
    let openShop = null;     // {tx, ty} of the market in use
    let shopPanel = null;
    let shopMoneyEl, shopBuyEl, shopSellEl;

    function ensureShopPanel() {
        if (shopPanel) return shopPanel;
        shopMoneyEl = el('span');
        shopBuyEl = el('div', 'clist');
        shopSellEl = el('div', 'clist');
        const closeBtn = el('button', null, ['Fechar']);
        closeBtn.onclick = closeShopPanel;
        const head = el('div', 'chead', [el('span', null, ['Mercado ', shopMoneyEl]), closeBtn]);
        const cols = el('div', 'ccols', [
            el('div', 'ccol', [el('div', 'ctitle', ['Comprar']), shopBuyEl]),
            el('div', 'ccol', [el('div', 'ctitle', ['Vender']), shopSellEl]),
        ]);
        const hint = el('div', 'chint', ['Clique para comprar um ou vender a pilha. Com Shift, vende só um.']);
        const root = el('div', null, [el('div', 'panel window cpanel', [head, cols, hint])]);
        root.className = 'overlay';
        document.body.appendChild(root);
        shopPanel = root;
        return root;
    }

    function priceButton(id, label, note, price, onClick) {
        return UI.button('citem', [UI.itemIcon(id), el('span', 'grow', [label, el('small', '', [note])]), el('b', 'cost', [price])], onClick);
    }

    function refreshShopPanel() {
        if (!openShop) return;
        const root = ensureShopPanel();
        root.classList.add('show');
        shopMoneyEl.textContent = '($' + playerMoney + ')';
        shopBuyEl.replaceChildren();
        shopSellEl.replaceChildren();
        // Seeds of the season first; the others aren't on the shelves.
        const shelf = [{ text: 'Sementes ' + (sky.season ? 'do ' : 'da ') + UI.seasonName(sky.season) },
            ...shopBuy.filter((s) => cropOfSeed(s.item) && inSeason(cropOfSeed(s.item))),
            { text: 'Ferramentas, animais e mais' }, ...shopBuy.filter((s) => !cropOfSeed(s.item))];
        for (const entry of shelf) {
            if (entry.text) { shopBuyEl.appendChild(el('b', 'sort', [entry.text])); continue; }
            const crop = cropOfSeed(entry.item);
            const name = UI.itemName(entry.item), price = priceFor(entry.price);
            const b = priceButton(entry.item, name, crop ? 'Cresce em ' + UI.growText(crop) : '', '$\u00a0' + price, () => shopTx(entry.item, 1, true));
            if (playerMoney < price) b.classList.add('dim');
            shopBuyEl.appendChild(b);
        }
        let anySellable = false;
        const goods = [...inventory].sort((a, b) => shopSell.has(b[0]) - shopSell.has(a[0]) || a[0] - b[0]);
        for (const [id, count] of goods) {
            if (count <= 0) continue;
            const name = UI.itemName(id);
            if (shopSell.has(id)) {
                anySellable = true;
                shopSellEl.appendChild(priceButton(id, name + ' ×' + count, '', '$\u00a0' + shopSell.get(id),
                    (e) => shopTx(id, e.shiftKey ? 1 : count, false)));
            } else {
                // Mostra o item mas desabilitado, p/ o jogador entender que
                // aquele material não é vendável (em vez de simplesmente sumir).
                const b = priceButton(id, name + ' ×' + count, '', 'não vende', () => {});
                b.classList.add('dim');
                b.disabled = true;
                shopSellEl.appendChild(b);
            }
        }
        if (!anySellable && inventory.size === 0) {
            shopSellEl.appendChild(el('div', 'chint', ['Você ainda não tem nada para vender.']));
        }
    }

    function closeShopPanel() {
        openShop = null;
        if (shopPanel) shopPanel.classList.remove('show');
    }

    function shopTx(item, count, buy) {
        if (!openShop || ws.readyState !== WebSocket.OPEN || count <= 0) return;
        ws.send(JSON.stringify({ t: 'shop_tx', item, count, buy }));
    }

    // --- NPC dialogue panel (M22) ---
    // From welcome: id, name, home and birthday. Position, facing, what they are
    // doing and whether they are inside come with the ticks.
    let npcs = [];
    let friends = new Map(); // by resident, from 'friends'
    let talking = 0;         // id of the resident in conversation
    let seeking = 0;         // id of the resident the arrow leads to

    function closeDialoguePanel() { talking = 0; UI.closeTalk(); }

    // Greta's friends pay less; the server does the same sum (friend.go).
    const priceFor = (price) => ((friends.get(2) || { points: 0 }).points >= 500 ? price - Math.floor(price / 10) : price);

    const npcSeen = (n) => n.x !== undefined && !n.inside;
    const inTalkReach = (n) => Math.hypot(n.x - me.x, n.y - me.y) <= mineRange;
    // npcUnder returns the resident under the cursor, head to feet.
    function npcUnder() {
        const w = mouseWorld(), now = performance.now();
        return (w && npcs.find((n) => {
            if (!npcSeen(n)) return false;
            const v = viewPos(n, now);
            return Math.abs(w.x - v.x) < 16 && w.y > v.y - 36 && w.y < v.y + 15;
        })) || null;
    }
    // talkTarget is who E would talk to: the resident under the cursor or, when
    // the cursor is on nothing useful, one right beside the player.
    function talkTarget() {
        if (!me || mineFloor(me.x, me.y)) return null;
        const n = npcUnder();
        if (n) return inTalkReach(n) ? n : null;
        if (tileHint()) return null;
        return npcs.find((x) => npcSeen(x) && Math.hypot(x.x - me.x, x.y - me.y) < 74) || null;
    }
    function talkTo(n) {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'talk', npc: n.id }));
    }
    // atDoor: is this the door of a resident who is at home, or the floor in
    // front of it? (See tryKnock in the server.)
    function atDoor(tx, ty) {
        const y = getTile(tx, ty) === 49 ? ty + 1 : ty;
        return npcs.some((n) => n.inside && Math.floor(n.x / tileSize) === tx && Math.floor(n.y / tileSize) === y);
    }

    // --- Chat (M25) ---
    let chatOpen = false;
    let chatInput = null;

    function ensureChatInput() {
        if (chatInput) return chatInput;
        chatInput = document.createElement('input');
        chatInput.id = 'chatbox';
        chatInput.type = 'text';
        chatInput.maxLength = 200;
        chatInput.placeholder = 'Diga algo para todos';
        chatInput.autocomplete = 'off';
        document.body.appendChild(chatInput);
        return chatInput;
    }

    function openChat() {
        ensureChatInput().style.display = 'block';
        chatOpen = true;
        chatInput.value = '';
        chatInput.focus();
    }

    function closeChat() {
        chatOpen = false;
        if (chatInput) { chatInput.style.display = 'none'; chatInput.blur(); }
    }

    function sendChat() {
        const text = (chatInput ? chatInput.value : '').trim();
        if (text && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ t: 'chat', text }));
        }
        closeChat();
    }

    let debugOpen = false; // F3

    const GUEST = 'Visitante';
    function updateOthers(list) {
        const seen = new Set();
        const now = performance.now();
        for (const o of list) {
            seen.add(o.id);
            if (!others.has(o.id)) others.set(o.id, {});
            const rec = others.get(o.id);
            rec.name = o.name || GUEST + ' ' + o.id.slice(1);
            rec.from = o.name || 'convidado-' + o.id; // how chat names them
            rec.look = o.look;
            rec.work = o.m ? { tx: o.mx || 0, ty: o.my || 0 } : null;
            moveTo(rec, o.x, o.y, now);
            rec.vehicle = o.vehicle || 0;
            rec.sleep = o.sleep || 0;
            rec.fish = o.f ? { state: o.f, tx: o.fx, ty: o.fy } : null;
        }
        for (const id of Array.from(others.keys())) {
            if (!seen.has(id)) {
                others.delete(id);
            }
        }
    }

    // --- WebSocket ---
    // The session token (set by the login overlay in index.html) binds the
    // socket to an account so the server loads its saved player. Guests
    // have no token and get an ephemeral, unsaved session.
    const wsProto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const mcToken = sessionStorage.getItem('mc_token') || '';
    const wsURL = wsProto + '//' + location.host + '/ws' +
        (mcToken ? '?token=' + encodeURIComponent(mcToken) : '');
    const ws = new WebSocket(wsURL);

    ws.addEventListener('close', () => {
        me = null;
        document.body.append(el('div', 'overlay show', [el('div', 'panel window', [
            el('h2', '', ['A conexão caiu']), el('p', '', ['O servidor parou de responder.']),
            UI.button('main', ['Entrar de novo'], () => location.reload()),
        ])]));
    });
    ws.addEventListener('error', () => log('err', 'Erro de conexão'));

    ws.addEventListener('message', (ev) => {
        let msg;
        try { msg = JSON.parse(ev.data); } catch { return; }

        switch (msg.t) {
            case 'welcome':
                tickMS = msg.tick_ms;
                speed = msg.speed;
                worldW = msg.world_w;
                worldH = msg.world_h;
                tileSize = msg.tile_size;
                chunkSize = msg.chunk_size;
                mapCW = msg.map_cw;
                mapCH = msg.map_ch;
                deepCH = msg.deep_ch || 0;
                floorSide = msg.floor_side || 64;
                playerW = msg.player_w;
                playerH = msg.player_h;
                solidSet = new Set(msg.solid_tiles);
                mineableHP = new Map(msg.mineable_tiles.map((m) => [m.id, m.hp]));
                mineNeeds = new Map(msg.mineable_tiles.map((m) => [m.id, m.need || 0]));
                tools = msg.tools || [];
                crops = msg.crops || [];
                // Seeds come first.
                placeables = (msg.placeable_items || []).map((p) => ({ item: p.item, tile: p.tile }))
                    .sort((a, b) => !cropOfSeed(a.item) - !cropOfSeed(b.item));
                placeableSlots = [];
                zones = msg.zones || [];
                npcs = msg.npcs || [];
                buildings = msg.buildings || [];
                farmPrice = msg.farm_price;
                landMap = { cells: msg.overview, cell: msg.map_cell, w: mapCW * chunkSize, h: mapCH * chunkSize, zones, buildings, npcs };
                shopBuy = msg.shop_buy || [];
                shopSell = new Map((msg.shop_sell || []).map((s) => [s.item, s.price]));
                recipes = msg.recipes || [];
                food = new Map((msg.food || []).map((f) => [f.item, f.price]));
                activeSlot = 0;
                mineRange = msg.mine_range;
                mineRangeSq = mineRange * mineRange;
                mobTypes.clear();
                for (const m of (msg.mob_types || [])) mobTypes.set(m.id, m);
                animalTypes.clear();
                for (const a of (msg.animal_types || [])) animalTypes.set(a.id, a);
                playerMaxHP = msg.player_max_hp || 100;
                playerHP = playerMaxHP;
                playerHPPrev = playerMaxHP;
                attackRange = msg.attack_range || mineRange;
                attackRangeSq = attackRange * attackRange;
                // Progression + cap.
                playerXP = msg.player_xp || 0;
                playerLevel = msg.player_level || 1;
                playerMoney = msg.player_money || 0;
                playerAttackDmg = msg.player_attack_dmg || 10;
                xpPerLevel = msg.xp_per_level || 20;
                inventoryCap = msg.inventory_cap || 64;
                ground.clear();
                projectiles.clear();
                myName = msg.name || '';
                me = { id: msg.id, x: msg.x, y: msg.y, look: msg.look, from: myName || 'convidado-' + msg.id };
                UI.start({
                    slot: pickSlot,
                    craft: tryCraft,
                    use: tryUse,
                    job: (kind) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'take_job', kind })); },
                    gift: (npc, item) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'gift', npc, item })); },
                    talkClosed: () => { talking = 0; },
                    find: (npc) => { seeking = npc; },
                    shrine: shrineDo,
                    mine: (floor) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'mine_go', floor })); },
                    look: (code) => {
                        me.look = code;
                        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'set_look', look: code }));
                    },
                });
                log('sys', 'Boas-vindas' + (myName ? ', ' + myName : '') + '! Aperte ? para ver os controles.');
                if (msg.new_look) UI.newCharacter(msg.look);
                startTick();
                break;

            case 'chunk':
                chunks.set(chunkKey(msg.cx, msg.cy), Uint16Array.from(msg.tiles));
                msg.tiles.forEach((t, i) => {
                    const x = (msg.cx * chunkSize + i % chunkSize) * tileSize + 16, y = (msg.cy * chunkSize + Math.floor(i / chunkSize)) * tileSize + 16;
                    if (t === 33) lamps.push([x, y - 20]);
                    else if (t === 32 && !boardSpot) boardSpot = [x + 16, y];
                });
                groundChanged(msg.cx * chunkSize, msg.cy * chunkSize,
                    (msg.cx + 1) * chunkSize - 1, (msg.cy + 1) * chunkSize - 1);
                break;

            case 'chunk_delta': {
                const c = chunks.get(chunkKey(msg.cx, msg.cy));
                if (c) {
                    c[msg.ly * chunkSize + msg.lx] = msg.tile;
                    const gx = msg.cx * chunkSize + msg.lx, gy = msg.cy * chunkSize + msg.ly;
                    groundChanged(gx, gy, gx, gy);
                }
                sfx('dig'); // a tile changed (broke or placed) near someone

                // If we were predicting a mine on this tile and it just
                // changed (broken), clear the prediction.
                if (predictedMine) {
                    const ptx = msg.cx * chunkSize + msg.lx;
                    const pty = msg.cy * chunkSize + msg.ly;
                    if (ptx === predictedMine.tx && pty === predictedMine.ty) {
                        predictedMine = null;
                    }
                }
                break;
            }

            case 'tick': {
                if (!me) return;
                // Detect respawn: a large sudden jump means server teleported
                // us. Clear pending so we don't re-apply old inputs past it.
                const jumpSq = (msg.x - me.x) * (msg.x - me.x) + (msg.y - me.y) * (msg.y - me.y);
                const respawned = jumpSq > (tileSize * 8) * (tileSize * 8);
                const was = floorOf(me.x, me.y), is = floorOf(msg.x, msg.y);
                if (was !== is) {
                    const room = roomAt(msg.x, msg.y) || roomAt(me.x, me.y);
                    fadeUntil = performance.now() + (room ? 300 : 420);
                    sfx(room ? 'door' : 'stairs');
                    UI.closeBoard();
                    if (is && !room) UI.toast('Mina', 'Andar ' + is);
                }
                me.x = msg.x;
                me.y = msg.y;
                serverAck = msg.seq;
                while (pending.length && pending[0].seq <= serverAck) pending.shift();
                if (respawned) pending.length = 0;
                const dt = tickMS / 1000;
                for (const inp of pending) stepPhysics(me, inp, dt);
                updateOthers(msg.others || []);
                // Energy, and a flash when it drops at once (work costs 1 or 2).
                if (typeof msg.hp === 'number') {
                    if (msg.hp <= playerHP - 3) { playerHurtUntil = performance.now() + 180; sfx('hurt'); }
                    playerHPPrev = playerHP;
                    playerHP = msg.hp;
                }
                if (typeof msg.max_hp === 'number') playerMaxHP = msg.max_hp;
                if (typeof msg.attack_dmg === 'number') playerAttackDmg = msg.attack_dmg;
                playerCold = !!msg.cold;
                playerDebt = msg.debt || 0;
                mySleep = msg.sleep || 0;
                // Mount (M21): the server ships our effective speed so client
                // prediction matches while mounted; vehicle drives the render.
                if (typeof msg.speed === 'number' && msg.speed > 0) speed = msg.speed;
                myVehicle = msg.vehicle || 0;
                if (typeof msg.tod === 'number') timeOfDay = msg.tod;
                calm = msg.calm;
                const about = new Set();
                for (const n of msg.shades || []) {
                    const key = n.k + ':' + (n.id || 0), rec = shades.get(key) || { born: performance.now() };
                    about.add(key);
                    rec.k = n.k; rec.h = !!n.h;
                    moveTo(rec, n.x, n.y, performance.now());
                    shades.set(key, rec);
                }
                for (const key of Array.from(shades.keys())) if (!about.has(key)) shades.delete(key);
                // Progression: detect level-up for a user-visible log line.
                if (typeof msg.level === 'number' && msg.level > playerLevel) {
                    log('sys', 'Você chegou ao nível ' + msg.level + '! Mais energia e mais força.');
                    sfx('levelup');
                }
                if (typeof msg.level === 'number') playerLevel = msg.level;
                if (typeof msg.xp === 'number') playerXP = msg.xp;
                if (typeof msg.money === 'number') {
                    playerMoney = msg.money;
                    if (openShop) refreshShopPanel();
                }
                // Ground items.
                const seenGround = new Set();
                for (const g of (msg.ground_items || [])) {
                    seenGround.add(g.id);
                    ground.set(g.id, { item: g.item, count: g.count, x: g.x, y: g.y });
                }
                for (const id of Array.from(ground.keys())) {
                    if (!seenGround.has(id)) ground.delete(id);
                }
                // Mob state update. Anything not in msg.mobs but within 2 chunks
                // of us is gone — drop it. Mobs that stay get prevHP refreshed
                // so the flash only fires on HP drops.
                const now = performance.now();
                const seenMobs = new Set();
                for (const mob of (msg.mobs || [])) {
                    seenMobs.add(mob.id);
                    const prev = mobs.get(mob.id);
                    const record = prev || { prevHP: mob.hp, flashUntil: 0 };
                    if (prev && mob.hp < prev.hp) { record.flashUntil = now + 140; sfx('hit'); }
                    record.type = mob.type;
                    moveTo(record, mob.x, mob.y, now);
                    record.prevHP = record.hp != null ? record.hp : mob.hp;
                    record.hp = mob.hp;
                    mobs.set(mob.id, record);
                }
                // Prune mobs we didn't see this tick (they died or walked out
                // of our vis radius — either way we shouldn't render them).
                for (const id of Array.from(mobs.keys())) {
                    if (!seenMobs.has(id)) mobs.delete(id);
                }
                // Animals (M19): replace the visible set each tick, prune the rest.
                const seenAnimals = new Set();
                for (const a of (msg.animals || [])) {
                    seenAnimals.add(a.id);
                    const rec = animals.get(a.id) || {};
                    moveTo(rec, a.x, a.y, now);
                    rec.type = a.type;
                    rec.ready = a.ready;
                    animals.set(a.id, rec);
                }
                for (const id of Array.from(animals.keys())) {
                    if (!seenAnimals.has(id)) animals.delete(id);
                }
                // Residents: only those that changed come, the others stay put.
                for (const s of (msg.npcs || [])) {
                    const n = npcs.find((x) => x.id === s.id);
                    if (!n) continue;
                    moveTo(n, s.x, s.y, now);
                    n.face = ['down', 'up', 'left', 'right'][s.d || 0];
                    n.doing = s.w || 0;
                    if (n.inside !== !!s.in) { n.inside = !!s.in; n.doorAt = now; }
                }
                // Projectiles: replace the live set each tick. Keep the
                // previous (x,y) so drawProjectiles can orient the dash
                // along movement direction.
                const seenProj = new Set();
                for (const pj of (msg.projectiles || [])) {
                    seenProj.add(pj.id);
                    const rec = projectiles.get(pj.id) || { x: pj.x, y: pj.y };
                    rec.type = pj.type;
                    rec.prevX = rec.x;
                    rec.prevY = rec.y;
                    moveTo(rec, pj.x, pj.y, now);
                    projectiles.set(pj.id, rec);
                }
                for (const id of Array.from(projectiles.keys())) {
                    if (!seenProj.has(id)) projectiles.delete(id);
                }
                break;
            }

            case 'inv': {
                // Compare totals so a net gain plays a pickup chime (loot,
                // craft, buy) without a sound on every spend.
                let prevTotal = 0;
                for (const c of inventory.values()) prevTotal += c;
                inventory.clear();
                let newTotal = 0;
                for (const it of msg.items) { inventory.set(it.id, it.count); newTotal += it.count; }
                syncSlots();
                if (newTotal > prevTotal) sfx(openShop ? 'coin' : 'pickup');
                if (openChest) refreshChestPanel();
                if (openShop) refreshShopPanel();
                UI.refresh();
                break;
            }

            case 'chest':
                // Only react to the chest we have open, or adopt the one the
                // server just told us about (the open we requested).
                if (!openChest || (openChest.tx === msg.tx && openChest.ty === msg.ty)) {
                    chestCap = msg.cap || 64;
                    chestItems = (msg.items || []).map((i) => ({ id: i.id, count: i.count }));
                    openChest = { tx: msg.tx, ty: msg.ty };
                    refreshChestPanel();
                }
                break;

            case 'shop':
                openShop = { tx: msg.tx, ty: msg.ty };
                refreshShopPanel();
                break;

            case 'board':
                sfx('talk');
                UI.showBoard(msg.offers, job);
                break;

            case 'progress':
                if (goal && msg.goal > goal.goal) { UI.goalDone(goal.goal); sfx('levelup'); }
                if (job && (!msg.job || msg.job.have > job.have)) sfx(msg.job ? 'pickup' : 'coin');
                goal = msg;
                job = msg.job || null;
                break;

            case 'npc_dialogue':
                sfx(msg.item ? 'levelup' : msg.up > 0 ? 'friend' : 'talk');
                talking = msg.npc;
                UI.showTalk(msg);
                break;

            case 'friends':
                friends = new Map(msg.list.map((f) => [f.npc, f]));
                UI.refreshFolk();
                if (openShop) refreshShopPanel();
                break;

            case 'sys_msg':
                log('sys', msg.text);
                sfx('breaktool');
                break;

            case 'sky':
                sky = msg;
                Sky.set(msg.weather, performance.now());
                if (Art.setSeason(msg.season)) {
                    blocks.clear();
                    if (openShop) refreshShopPanel();
                    UI.refresh();
                }
                break;

            case 'bolt':
                Sky.strike(msg.x, msg.y, msg.r, msg.ms, performance.now());
                break;

            case 'fainted':
                closePanels();
                UI.closeMenu();
                UI.hospital(msg);
                break;

            case 'spirit':
                spirit = msg;
                if (spirit.quiet) bell = null;
                UI.refreshSpirit(spirit);
                break;

            case 'omen': {
                const now = performance.now();
                switch (msg.k) {
                case 1: bell = { at: now, still: now + msg.wait, ends: now + msg.wait + msg.last }; sfx('bell'); break;
                case 2: sfx('heard'); UI.toast('Você se mexeu', 'Eles ouviram'); break;
                case 3: sfx('touched'); playerHurtUntil = now + 420; break;
                case 4: closePanels(); UI.closeMenu(); UI.showStranger(); sfx('talk'); break;
                case 5: UI.toast('Você aceitou', UI.itemName(msg.item) + (msg.count > 1 ? ' ×' + msg.count : ''), msg.item); break;
                case 6: sfx('rule'); UI.ruleBroken(msg.rule || 0); break;
                case 7: sfx('salt'); saltUntil = now + msg.last; break;
                }
                break;
            }

            case 'fish':
                onFish(msg);
                break;

            case 'mine':
                sfx('talk');
                UI.showMine(msg);
                break;

            case 'chat_msg':
                log('chat', msg.from.replace(/^convidado-p/, GUEST + ' ') + ': ' + msg.text);
                for (const p of [me, ...others.values()]) {
                    if (p && p.from === msg.from) p.said = { text: msg.text, until: performance.now() + 3500 + msg.text.length * 60 };
                }
                break;

            case 'zone_update': {
                const z = zones.find((zz) => zz.id === msg.id);
                if (z) z.owner = msg.owner;
                if (z && myName && msg.owner === myName) {
                    log('sys', z.type === 2 ? 'Esta fazenda agora é sua!' : 'A casa ' + z.id + ' da cidade é sua!');
                    sfx('levelup');
                }
                break;
            }
        }
    });

    // miningPower mirrors mineDamageFor and the ore check on the server.
    const FOR_PICKAXE = new Set([11, 12, 38, 39, 40, 41, 42, 43]), FOR_AXE = new Set([10, 13]);
    function miningPower(tile) {
        const tool = FOR_PICKAXE.has(tile) ? bestTool(1) : FOR_AXE.has(tile) ? bestTool(2) : null;
        const power = tool ? tool.power : 1;
        return power < (mineNeeds.get(tile) || 0) ? 0 : power;
    }

    // --- Tick loop ---
    let tickHandle = null;
    function startTick() {
        if (tickHandle !== null) return;
        tickHandle = setInterval(() => {
            if (!me || ws.readyState !== WebSocket.OPEN) return;
            seq += 1;

            keepWorking();
            const target = mouseHeld && !fishing ? hoverTarget() : null;
            // Nobody walks in the middle of a fight with a fish.
            const still = fishing && fishing.state === 3;

            const input = {
                t: 'input', seq,
                u: keys.u && !still, d: keys.d && !still, l: keys.l && !still, r: keys.r && !still,
                m: !!target,
                mx: target ? target.tx : 0,
                my: target ? target.ty : 0,
            };
            pending.push({ seq, u: input.u, d: input.d, l: input.l, r: input.r });
            beginGlide(me, performance.now());
            stepPhysics(me, input, tickMS / 1000);

            // Auto-close the chest panel if we walked out of reach or the
            // chest is gone (mined). Range mirrors the server's check.
            if (openChest) {
                const ccx = openChest.tx * tileSize + tileSize / 2;
                const ccy = openChest.ty * tileSize + tileSize / 2;
                const cdx = ccx - me.x, cdy = ccy - me.y;
                if (cdx * cdx + cdy * cdy > mineRangeSq ||
                    getTile(openChest.tx, openChest.ty) !== 17) {
                    closeChestPanel();
                }
            }
            if (UI.boardOpen && (keys.u || keys.d || keys.l || keys.r)) UI.closeBoard();
            if (openShop) {
                const scx = openShop.tx * tileSize + tileSize / 2;
                const scy = openShop.ty * tileSize + tileSize / 2;
                const sdx = scx - me.x, sdy = scy - me.y;
                if (sdx * sdx + sdy * sdy > mineRangeSq ||
                    getTile(openShop.tx, openShop.ty) !== 18) {
                    closeShopPanel();
                }
            }

            // Predict mining progress locally so the progress bar is
            // responsive. Server is still authoritative on breakage.
            // Only tile targets advance the bar; mobs use their own HP
            // bar (updated from server ticks).
            if (target && target.kind === 'tile') {
                if (!predictedMine ||
                    predictedMine.tx !== target.tx ||
                    predictedMine.ty !== target.ty) {
                    predictedMine = { tx: target.tx, ty: target.ty, damage: 0, hp: target.hp };
                }
                predictedMine.damage += miningPower(target.tile);
                if (++mineSfxTick % 4 === 0) sfx('mine'); // throttle the tick chip
            } else {
                predictedMine = null;
            }

            ws.send(JSON.stringify(input));
        }, tickMS);
    }

    // --- Render ---
    // Pictures come from art.js (window.Art); this part decides what goes
    // where. The ground is painted in blocks and cached; everything standing
    // on it is sorted by its feet, so things overlap in the right order.
    const FONT = '"Noto Serif", "Source Serif 4", Palatino, Georgia, serif';

    // Tile id -> ground kind. Tiles missing here (trees, walls...) stand on
    // whatever ground is around them.
    const GROUND_KIND = {
        1: Art.GRASS, 2: Art.DIRT, 3: Art.SAND, 4: Art.STONE, 5: Art.WATER,
        20: Art.GRASS, 21: Art.GRASS, 22: Art.GRASS, 23: Art.GRASS,
        24: Art.SNOW, 25: Art.SWAMP, 26: Art.GRASS, 27: Art.GRASS,
        28: Art.PATH, 29: Art.FLOOR, 65: Art.GRASS,
    };
    const GUESS_RADIUS = 4;

    function groundKind(tx, ty) {
        const tile = getTile(tx, ty), kind = GROUND_KIND[tile];
        if (me && ty >= mapCH * chunkSize) {
            const floor = floorOf(me.x, me.y);
            if (floor) return Art.CAVE + 2 * Math.min(2, Math.floor((floor - 1) / 5)) + (tile === 35 || tile < 0 || tile === 12 ? 1 : 0);
        }
        if (kind !== undefined) return kind;
        if (tile >= CROPS) return Art.GRASS;
        // The map only says "tree here": take the commonest land nearby. Trees
        // and rocks don't grow on what people built.
        const wild = tile === 10 || tile === 11;
        for (let r = 1; r <= GUESS_RADIUS; r++) {
            const votes = [];
            let best = -1;
            for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
                if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
                const k = GROUND_KIND[getTile(tx + dx, ty + dy)];
                if (k === undefined || k === Art.WATER || (wild && k >= Art.PATH) || (tile === 30 && k === Art.FLOOR)) continue;
                votes[k] = (votes[k] || 0) + 1;
                if (best < 0 || votes[k] > votes[best]) best = k;
            }
            if (best >= 0) return best;
        }
        return Art.GRASS;
    }
    // isSoil: 0 no, 1 dry, 2 watered.
    const isSoil = (tx, ty) => { const t = getTile(tx, ty); const c = cropOf(t); return c ? (c.wet ? 2 : 1) : t === 20 ? 1 : 0; };

    // --- Ground blocks ---
    const BLOCK = 8;             // tiles per side
    const BLOCK_REACH = GUESS_RADIUS + 2; // a tile affects blocks this far away
    const BLOCK_BUDGET = 4;      // blocks painted per frame, at most
    const blocks = new Map();    // "bx,by" -> {img, dirty, used}
    let blockZoom = 0, frameNo = 0;

    // groundChanged marks the blocks that show tiles x0..x1, y0..y1.
    function groundChanged(x0, y0, x1, y1) {
        const lo = (v) => Math.floor((v - BLOCK_REACH) / BLOCK);
        const hi = (v) => Math.floor((v + BLOCK_REACH) / BLOCK);
        for (let by = lo(y0); by <= hi(y1); by++) for (let bx = lo(x0); bx <= hi(x1); bx++) {
            const b = blocks.get(bx + ',' + by);
            if (b) b.dirty = true;
        }
    }

    function paintBlock(b, bx, by) {
        const px = BLOCK * tileSize;
        if (!b.img) {
            b.img = document.createElement('canvas');
            b.img.width = b.img.height = Math.round(px * zoom);
        }
        const c = b.img.getContext('2d');
        c.setTransform(zoom, 0, 0, zoom, -bx * px * zoom, -by * px * zoom);
        Art.ground(c, bx * BLOCK, by * BLOCK, BLOCK, groundKind, isSoil);
        b.dirty = false;
    }

    function drawTerrain() {
        if (blockZoom !== zoom) { blocks.clear(); blockZoom = zoom; }
        frameNo++;
        const px = BLOCK * tileSize;
        const x0 = Math.floor(camX / px), x1 = Math.floor((camX + VW) / px);
        const y0 = Math.floor(camY / px), y1 = Math.floor((camY + VH) / px);
        let budget = BLOCK_BUDGET;
        ctx.fillStyle = Art.GROUND[Art.GRASS].base;
        ctx.fillRect(0, 0, VW, VH);
        const visit = (bx, by, visible) => {
            const key = bx + ',' + by;
            let b = blocks.get(key);
            if ((!b || b.dirty) && budget > 0) {
                if (!b) { b = { img: null, dirty: true, used: 0 }; blocks.set(key, b); }
                paintBlock(b, bx, by);
                budget--;
            }
            if (!b) return;
            b.used = frameNo;
            if (visible) ctx.drawImage(b.img, bx * px - camX, by * px - camY, px, px);
        };
        for (let by = y0; by <= y1; by++) for (let bx = x0; bx <= x1; bx++) visit(bx, by, true);
        // Spare time goes to the blocks just out of view, one per frame.
        budget = Math.min(budget, 1);
        for (let by = y0 - 1; by <= y1 + 1; by++) for (let bx = x0 - 1; bx <= x1 + 1; bx++) {
            if (by < y0 || by > y1 || bx < x0 || bx > x1) visit(bx, by, false);
        }
        if (frameNo % 120 === 0) for (const [k, b] of blocks) if (frameNo - b.used > 240) blocks.delete(k);
    }

    // drawWaterGlints animates small highlights over the cached water.
    function drawWaterGlints(now) {
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.5;
        const x0 = Math.floor(camX / tileSize), x1 = Math.floor((camX + VW) / tileSize);
        const y0 = Math.floor(camY / tileSize), y1 = Math.floor((camY + VH) / tileSize);
        for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
            if (getTile(tx, ty) !== 5) continue;
            const h = Art.hash(tx, ty, 40);
            if (h > 0.4) continue;
            const p = (now / 2600 + h * 7) % 1;
            const x = tx * tileSize - camX + 10 + h * 30, y = ty * tileSize - camY + 8 + p * 12;
            const w = 3 + Math.sin(p * Math.PI) * 4;
            ctx.strokeStyle = 'rgba(214,244,248,' + (Math.sin(p * Math.PI) * 0.6).toFixed(2) + ')';
            ctx.beginPath();
            ctx.moveTo(x - w, y);
            ctx.quadraticCurveTo(x, y - 2.4, x + w, y);
            ctx.stroke();
        }
    }

    // at runs draw with the origin moved to a screen point (world units).
    function at(x, y, draw) {
        ctx.save();
        ctx.translate(snap(x), snap(y));
        ctx.lineCap = ctx.lineJoin = 'round';
        draw(ctx);
        ctx.restore();
    }

    // --- Things that occupy a tile ---
    // half/up: how far the picture reaches sideways and upwards.
    // z: depth of its feet, measured from the tile's top edge.
    // only: draw it from this tile alone, when a picture covers several.
    const OBJECTS = {
        10: { half: 34, up: 78, z: 27, foot: 27, wind: 0.02, draw: (c, v, k) => Art.tree(c, v, k), varied: true },
        11: { half: 20, up: 27, z: 27, foot: 27, draw: (c, v, k) => Art.rock(c, v, k), varied: true },
        12: { half: 17, up: 52, z: 32, draw: (c) => Art.wall(c, false) },
        13: { half: 17, up: 52, z: 32, draw: (c) => Art.wall(c, true) },
        14: { half: 18, up: 52, z: 32, draw: (c) => Art.door(c, false) },
        15: { half: 18, up: 52, z: 32, draw: (c) => Art.door(c, true) },
        16: { half: 18, up: 46, z: 1, draw: (c) => Art.bed(c) },
        17: { half: 18, up: 31, z: 30, foot: 30, draw: (c) => Art.chest(c) },
        31: { half: 20, up: 50, z: 24, draw: (c, v) => Art.fence(c, v) },
        32: { half: 40, up: 62, z: 28, dx: 16, only: (tx, ty) => getTile(tx + 1, ty) === 32, draw: (c) => Art.board(c) },
        33: { half: 17, up: 64, z: 24, foot: 24, draw: (c) => Art.lamp(c) },
        65: { half: 24, up: 34, z: 26, foot: 26, wind: 0.035, draw: (c, v) => Art.lily(c, v), varied: true },
        67: { half: 46, up: 82, z: 28, dx: 16, only: (tx, ty) => getTile(tx + 1, ty) === 67, draw: (c) => Art.rulesBoard(c) },
        // A torii is drawn once, from its left post; the other is 3 or 5 tiles away.
        68: { z: 24, only: (tx, ty) => getTile(tx + 3, ty) === 68 || getTile(tx + 5, ty) === 68 },
    };

    OBJECTS[36] = { half: 22, up: 64, z: 22, foot: 26, draw: (c) => Art.ladderUp(c) };
    OBJECTS[37] = { half: 22, up: 36, z: 6, foot: 30, draw: (c) => Art.ladderDown(c) };
    for (let t = 38; t <= 43; t++) OBJECTS[t] = { half: 20, up: 36, z: 27, foot: 27, draw: (c, v) => Art.ore(c, t, v), varied: true };

    // Furniture of the rooms. What stands side by side in `run` is drawn as one
    // piece, from its leftmost tile. How it looks depends on whose room it is.
    const roomKind = (tx, ty) => (roomAt(tx * tileSize, ty * tileSize) || {}).kind || 0;
    const furniture = (ids, up, draw, more) => { for (const t of ids) OBJECTS[t] = Object.assign({ half: 20, up, z: 30, run: ids, only: (tx, ty) => !ids.includes(getTile(tx - 1, ty)), draw }, more); };
    const single = (t, up, draw, more) => { OBJECTS[t] = Object.assign({ half: 24, up, z: 30, draw, look: (tx, ty) => Art.hash(tx, ty, 9) * 12 | 0, kind: true }, more); };
    furniture([18, 19, 50], 62, Art.counter);
    furniture([51], 78, Art.shelf);
    furniture([63], 62, Art.deskBig);
    furniture([64], 40, Art.benchSeat);
    furniture([59], 58, Art.workbench);
    furniture([60], 44, Art.lumber);
    furniture([62], 74, Art.toolRack);
    furniture([45], 122, Art.furnace, { moving: Art.furnaceFire });
    single(49, 60, Art.homeDoor, { z: 1 });
    single(52, 40, Art.tableTop);
    single(53, 44, Art.chair, { look: (tx, ty) => (getTile(tx - 1, ty) === 52 ? 1 : 0) });
    single(54, 60, Art.potted);
    single(55, 48, Art.crate);
    single(56, 46, Art.barrel);
    single(57, 74, Art.patientBed, { z: 62, foot: 64 });
    single(61, 42, Art.anvil);

    // Buildings that aren't houses, by kind.
    const PUBLIC = { 3: Art.hall, 4: Art.carpenter, 5: Art.fountain, 6: Art.mineEntrance, 7: Art.forge, 8: Art.market, 9: Art.hospital, 10: Art.shrine };
    const NAMES = { 3: 'Prefeitura', 4: 'Carpintaria', 7: 'Forja', 8: 'Mercado', 9: 'Clínica', 10: 'Altar da montanha' };
    const lamps = []; // [x, y] of street lamps in the chunks received

    for (const t of [...Object.keys(WHEAT).map(Number), ...Array.from({ length: 88 }, (_, i) => CROPS + i)]) {
        const p = cropOf(t);
        OBJECTS[t] = { half: 26, up: [5, 9].includes(p.kind) ? 62 : 46, z: 24, wind: 0.02 + p.stage * 0.012, crop: p, varied: true,
            draw: (c, v, dry) => Art.crop(c, p.kind, p.stage, v, dry) };
    }

    function stampObject(t, tx, ty, skew) {
        const o = OBJECTS[t];
        if (t === 68) {
            const n = getTile(tx + 3, ty) === 68 ? 3 : 5, k = n / 3;
            Art.stamp(ctx, zoom, '68.' + n, 74 * k, 124 * k, 10, (c) => { c.scale(k, k); Art.torii(c); }, (tx + (n + 1) / 2) * tileSize - camX, ty * tileSize + 26 - camY, 0);
            return;
        }
        const joins = (dx, dy, bit) => (getTile(tx + dx, ty + dy) === 31 ? bit : 0);
        if (o.run || o.kind) {
            let n = 1;
            while (o.run && o.run.includes(getTile(tx + n, ty))) n++;
            const kind = roomKind(tx, ty), look = o.run ? n : o.look(tx, ty), half = o.run ? n * 16 + 14 : o.half;
            Art.stamp(ctx, zoom, t + '.' + look + '.' + kind, half, o.up, 10, (c) => o.draw(c, look, kind),
                (tx + n / 2) * tileSize - camX, ty * tileSize + (o.foot || 32) - camY, skew);
            if (o.moving) at((tx + n / 2) * tileSize - camX, (ty + 1) * tileSize - camY, (c) => o.moving(c, performance.now() / 1000));
            return;
        }
        const v = o.varied ? Art.hash(tx, ty, 9) * 10 | 0
            : t === 31 ? joins(-1, 0, 1) + joins(1, 0, 2) + joins(0, -1, 4) + joins(0, 1, 8) : 0;
        // A plant that waits for its season looks withered.
        const k = t === 10 || t === 11 ? groundKind(tx, ty)
            : o.crop && o.crop.stage < RIPE && crops[o.crop.kind] && !inSeason(crops[o.crop.kind]) ? 1 : 0;
        Art.stamp(ctx, zoom, t + '.' + v + '.' + k, o.half, o.up, 10, (c) => o.draw(c, v, k),
            tx * tileSize + 16 + (o.dx || 0) - camX, ty * tileSize + (o.foot || 32) - camY, skew);
    }

    function drawObject(t, tx, ty, now, self) {
        const o = OBJECTS[t];
        let skew = 0;
        if (o.wind) skew = Math.sin(now / 900 + tx * 0.7 + ty * 0.4) * o.wind;
        // Shake while being mined.
        if (predictedMine && predictedMine.tx === tx && predictedMine.ty === ty) skew += Math.sin(now / 28) * 0.045;
        // Let the player be seen behind tall things.
        const base = ty * tileSize + o.z, feet = self.y + playerH / 2;
        const hides = o.up > 45 && t < 20 && t !== 16 && feet < base && feet > base - o.up + 6 &&
            Math.abs(self.x - tx * tileSize - 16) < o.half - 6;
        if (hides) ctx.globalAlpha = 0.5;
        stampObject(t, tx, ty, skew);
        ctx.globalAlpha = 1;
    }

    // --- Creatures ---
    // animate works out facing and stride from how the drawn position moves.
    function animate(rec, v, now) {
        if (rec.ax !== undefined) {
            const dx = v.x - rec.ax, dy = v.y - rec.ay, d = Math.hypot(dx, dy);
            if (d > 0.05 && d < 40) {
                rec.walk = (rec.walk || 0) + d * 0.085;
                rec.movedAt = now;
                if (Math.abs(dx) >= Math.abs(dy) * 0.8) rec.dir = dx < 0 ? 'left' : 'right';
                else rec.dir = dy < 0 ? 'up' : 'down';
                if (Math.abs(dx) > 0.1) rec.face = dx < 0 ? -1 : 1;
            }
        }
        rec.ax = v.x; rec.ay = v.y;
        return rec.movedAt !== undefined && now - rec.movedAt < 120;
    }

    function drawLabel(text, sx, sy) {
        ctx.font = '600 8.5px ' + FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        const w = ctx.measureText(text).width + 9;
        ctx.fillStyle = 'rgba(30,26,36,0.72)';
        ctx.beginPath();
        ctx.roundRect(sx - w / 2, sy - 9.5, w, 12.5, 5);
        ctx.fill();
        ctx.fillStyle = '#fff6e4';
        ctx.fillText(text, sx, sy);
    }

    function drawBar(sx, sy, w, pct, color) {
        ctx.fillStyle = 'rgba(30,26,36,0.8)';
        ctx.beginPath(); ctx.roundRect(sx - w / 2 - 1.2, sy - 1.2, w + 2.4, 5.4, 2.6); ctx.fill();
        if (pct <= 0) return;
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.roundRect(sx - w / 2, sy, Math.max(3, w * pct), 3, 1.5); ctx.fill();
    }

    // drawSleeper draws someone lying down, with floating Zs.
    function drawSleeper(rec, v, how, now) {
        const feet = v.y + playerH / 2 - camY + (how === 1 ? 4 : 0), x = v.x - camX;
        at(x, feet, (c) => Art.sleeper(c, Art.decodeLook(rec.look), how === 1, now / 1000));
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        for (let i = 0; i < 3; i++) {
            const k = (now / 2600 + i / 3) % 1;
            ctx.globalAlpha = Math.sin(k * Math.PI);
            ctx.font = '800 ' + (7 + k * 6).toFixed(1) + 'px ' + FONT;
            const zx = x + (how === 1 ? 10 : -18) + k * 12 + Math.sin(k * 6) * 3, zy = feet - (how === 1 ? 36 : 18) - k * 24;
            ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(30,26,36,0.8)'; ctx.strokeText('Z', zx, zy);
            ctx.fillStyle = '#fff6e4'; ctx.fillText('Z', zx, zy);
        }
        ctx.globalAlpha = 1;
    }

    // drawPerson draws a player, mounted or on foot. action: {dir, swing, tool, tier}.
    function drawPerson(rec, v, vehicle, now, action) {
        const moving = animate(rec, v, now), look = Art.decodeLook(rec.look), idle = now / 1000;
        at(v.x - camX, v.y + playerH / 2 - camY, (c) => {
            if (!vehicle || !Art.MOUNTS[vehicle]) {
                Art.human(c, look, Object.assign({ dir: rec.dir || 'down', t: rec.walk || 0, moving, idle }, action));
                return;
            }
            c.scale(rec.face || 1, 1);
            const rider = () => {
                c.save();
                c.translate(0, -Art.SEAT[vehicle]);
                Art.human(c, look, { dir: 'right', seated: true, idle });
                c.restore();
            };
            if (vehicle === 3) rider(); // the car hides the driver's legs
            Art.MOUNTS[vehicle](c, rec.walk || 0, moving);
            if (vehicle !== 3) rider();
        });
    }

    function drawMob(m, info, v, now) {
        const moving = animate(m, v, now), art = Art.MOBS[m.type];
        if (!art) return;
        const feet = v.y + info.size / 2 - camY, x = v.x - camX;
        const floats = m.type === 1 || m.type === 7 || m.type === 11;
        if (m.flashUntil > now) ctx.filter = 'brightness(1.7)';
        at(x, feet, (c) => {
            c.scale(m.face || 1, 1);
            art(c, floats ? now / 150 : moving ? m.walk * 1.4 : now / 250, moving);
        });
        ctx.filter = 'none';
        if (m.hp < info.max_hp) drawBar(x, feet - Art.MOB_TOP[m.type] - 7, Math.max(24, info.size), m.hp / info.max_hp, '#e0574c');
    }

    const PRODUCE = { 1: 20, 2: 21 }; // animal type -> item it gives
    function drawAnimal(a, info, v, now) {
        const moving = animate(a, v, now), art = Art.ANIMALS[a.type];
        if (!art) return;
        const feet = v.y + (info ? info.size : 20) / 2 - camY, x = v.x - camX;
        at(x, feet, (c) => { c.scale(a.face || 1, 1); art(c, moving ? a.walk * 2 : now / 60, moving); });
        if (!a.ready) return;
        // Speech bubble with the produce that is waiting.
        const y = feet - (a.type === 1 ? 40 : 54) + Math.sin(now / 260) * 1.5;
        ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#2b2730'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.roundRect(x - 10, y - 10, 20, 19, 7); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - 3, y + 8.5); ctx.lineTo(x, y + 13); ctx.lineTo(x + 3, y + 8.5); ctx.fill();
        drawIcon(PRODUCE[a.type], x, y - 0.5, 15, zoom);
    }

    // drawIcon draws an item centered on (x, y) in the current layer.
    function drawIcon(id, x, y, size, scale) {
        const half = size / 2 + 1;
        Art.stamp(ctx, scale, 'i' + id + '.' + size, half, half, half,
            (c) => { c.scale(size / 32, size / 32); Art.icon(c, id); }, x, y);
    }

    function drawDrop(id, g, now) {
        const x = g.x - camX, y = g.y - camY;
        ctx.fillStyle = 'rgba(38,34,62,0.24)';
        ctx.beginPath(); ctx.ellipse(x, y + 8, 8, 2.8, 0, 0, Math.PI * 2); ctx.fill();
        drawIcon(g.item, x, y - 2 + Math.sin(now / 330 + id) * 2, 20, zoom);
        if (g.count > 1) drawLabel('×' + g.count, x + 9, y + 9);
    }

    // drawProjectiles renders arrows. Velocity isn't on the wire, so the
    // direction comes from the movement between ticks.
    function drawProjectiles(now) {
        for (const p of projectiles.values()) {
            const v = viewPos(p, now);
            const dx = p.x - (p.prevX === undefined ? p.x : p.prevX), dy = p.y - (p.prevY === undefined ? p.y : p.prevY);
            at(v.x - camX, v.y - camY, (c) => {
                if (dx || dy) c.rotate(Math.atan2(dy, dx));
                const seg = (x0, y0, x1, y1, color, w) => {
                    c.strokeStyle = color; c.lineWidth = w;
                    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
                };
                seg(-9, 0, 7, 0, '#2b2730', 3.4); seg(-9, 0, 7, 0, '#d3a26b', 1.6);
                seg(-10, -3, -7, 0, '#fff6e4', 1.6); seg(-10, 3, -7, 0, '#fff6e4', 1.6);
                c.fillStyle = '#dfe6ee'; c.strokeStyle = '#2b2730'; c.lineWidth = 1;
                c.beginPath(); c.moveTo(11, 0); c.lineTo(5, -3); c.lineTo(5, 3); c.closePath(); c.fill(); c.stroke();
            });
        }
    }

    // swing: facing and arm motion of someone working on a tile.
    function swing(from, tx, ty, tool, tier, now) {
        const dx = tx * tileSize + 16 - from.x, dy = ty * tileSize + 16 - from.y;
        const dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
        return { dir, swing: (now % 420) / 420, tool: tier ? tool : 'hand', tier };
    }
    const toolFor = (tile) => (FOR_PICKAXE.has(tile) ? 'pickaxe' : 'axe');

    // swingAction: what this player does with their hands while the button is
    // held on something in reach.
    const TOOL_KIND = { pickaxe: 1, axe: 2, sword: 3 };
    const tierOf = (item) => (item < 27 ? 'wood' : item < 30 ? 'stone' : ['copper', 'iron', 'gold'][Math.floor((item - 52) / 3)]);
    function swingAction(target, self, now) {
        if (!mouseHeld || !target) return null;
        const tool = target.kind === 'mob' ? 'sword' : toolFor(target.tile);
        const best = bestTool(TOOL_KIND[tool]);
        return swing(self, target.tx, target.ty, tool, best && tierOf(best.item), now);
    }
    // fishAction holds the rod towards the water; the arm shakes in a fight.
    function fishAction(line, v, now) {
        const a = swing(v, line.tx, line.ty, 'rod', 'wood', now);
        if (line.tx * tileSize + 16 < v.x - 8) a.dir = 'left'; // so the line does not cross the body
        a.swing = 0.2 + (line.state === 3 ? Math.sin(now / 45) * 0.02 : line.state === 2 ? 0.04 : 0);
        return a;
    }
    // drawLine draws the line from the tip of the rod to the bobber. The tip
    // follows from the arm and rod in Art.human.
    function drawLine(line, v, now) {
        const dir = fishAction(line, v, 0).dir, side = dir === 'left' ? -1 : 1;
        const x = v.x - camX + side * (dir === 'left' || dir === 'right' ? 30.6 : 36.6), y = v.y + playerH / 2 - camY - 41;
        const busy = line.state === 3, wob = busy ? Math.sin(now / 130) * 5 : 0;
        const bx = line.tx * tileSize + 16 - camX + wob, by = line.ty * tileSize + 18 - camY;
        ctx.strokeStyle = 'rgba(255,250,235,0.9)'; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.quadraticCurveTo((x + bx) / 2, (y + by) / 2 + (line.state === 1 ? 16 : 0), bx, by - (busy ? 0 : 9)); ctx.stroke();
        at(bx, by, (c) => Art.bobber(c, now / 1000, line.state > 1));
        if (line.state !== 2) return;
        const top = v.y - 58 - camY - Math.abs(Math.sin(now / 90)) * 5;
        ctx.font = '900 26px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = '#2b2730'; ctx.strokeText('!', v.x - camX, top);
        ctx.fillStyle = '#ffcf4d'; ctx.fillText('!', v.x - camX, top);
    }
    // drawFight shows the bar the player moves, the fish and the progress.
    function drawFight(self, now) {
        const f = fishing;
        if (!f || f.state !== 3) return;
        const k = Math.min(1.2, (now - f.at) / tickMS), mix = (key) => f.prev[key] + (f[key] - f.prev[key]) * k;
        const H = 138, W = 28, right = f.tx * tileSize + 16 <= self.x; // away from the bobber
        const x = self.x - camX + (right ? 50 : -50 - W - 12), y = Math.max(70, Math.min(VH - H - 60, self.y - camY - H / 2 - 24));
        const pos = mix('pos'), bar = mix('bar'), done = Math.max(0, Math.min(1, mix('progress')));
        const box = (bx, by, w, h, r, fill, stroke, lw) => { ctx.beginPath(); ctx.roundRect(bx, by, w, h, r); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); } };
        box(x - 7, y - 7, W + 26, H + 14, 8, '#efe7d3', '#2b2730', 2);
        const water = ctx.createLinearGradient(0, y, 0, y + H); water.addColorStop(0, '#7ba3a6'); water.addColorStop(1, '#2f5563');
        box(x, y, W, H, 5, water, '#2b2730', 1.4);
        const inside = pos >= bar && pos <= bar + f.size, bh = f.size * H;
        box(x + 1.5, y + H - bar * H - bh, W - 3, bh, 4, inside ? 'rgba(140,214,92,0.92)' : 'rgba(170,190,120,0.75)', '#3f6b30', 1.3);
        drawIcon(35, x + W / 2, Math.max(y + 11, Math.min(y + H - 10, y + H - pos * H)) + (inside ? Math.sin(now / 40) * 0.8 : 0), 27, zoom);
        box(x + W + 5, y, 7, H, 3, '#6b4c42', '#2b2730', 1.2);
        box(x + W + 6, y + H - done * (H - 2) - 1, 5, Math.max(1, done * (H - 2)), 2, 'hsl(' + Math.round(done * 110) + ',62%,52%)');
    }
    // workAction: the same for other players, from the tile they report.
    function workAction(work, v, now) {
        if (!work) return null;
        if (mobAtTile(work.tx, work.ty)) return swing(v, work.tx, work.ty, 'sword', 'wood', now);
        const tile = getTile(work.tx, work.ty);
        return mineableHP.has(tile) ? swing(v, work.tx, work.ty, toolFor(tile), 'wood', now) : null;
    }

    // --- Residents ---
    const UMBRELLAS = ['#6a4f7c', '#56794c', '#3f6c80', '#a8622e', '#b5493c', '#c08a34', '#7c2f34'];
    const CHATTER = ['Pois é…', 'Ha, ha!', 'É mesmo?', 'Quem diria!', 'Conte mais!', 'Hum…', 'Imagine só!', 'Verdade!'];
    const poleOf = (n) => ({ state: 1, tx: Math.floor(n.x / tileSize) - 2, ty: Math.floor(n.y / tileSize) });
    // npcPose works out how a resident stands: walking, working, or looking at
    // whoever comes close. Neighbors at rest chat now and then.
    function npcPose(n, i, v, self, now) {
        const moving = animate(n, v, now), idle = now / 1000 + i * 1.3;
        if (moving) return { dir: n.dir, t: n.walk, moving, idle };
        const pose = { dir: n.face, idle };
        if (n.doing === 1 || n.doing === 4) return Object.assign(pose, { swing: ((now + i * 200) % 760) / 760, tool: 'hammer' });
        if (n.doing === 2) return Object.assign(pose, { swing: 0.62 + Math.sin(now / 500) * 0.03, tool: 'can' });
        if (n.doing === 3) return Object.assign(pose, fishAction(poleOf(n), v, now));
        const dx = self.x - v.x, dy = self.y - v.y;
        if (talking !== n.id && Math.hypot(dx, dy) < 80) pose.dir = Math.abs(dy) > Math.abs(dx) * 0.8 ? (dy < 0 ? 'up' : 'down') : dx < 0 ? 'left' : 'right';
        if (!(n.chatAt > now)) {
            if (n.chatAt && !n.inside && !talking && npcs.some((o) => o !== n && npcSeen(o) && !o.said && Math.hypot(o.x - n.x, o.y - n.y) < 90)) {
                n.said = { text: CHATTER[Math.floor(Math.random() * CHATTER.length)], until: now + 2200 };
            }
            n.chatAt = now + 5000 + Math.random() * 9000;
        }
        return pose;
    }
    // drawPour: water falling from a can onto the bed.
    function drawPour(x, y, dir, now) {
        const side = dir === 'up' ? 1 : dir === 'left' ? -1 : 1;
        ctx.fillStyle = '#7cc4ea';
        for (let k = 0; k < 7; k++) {
            const f = (now / 520 + k / 7) % 1;
            ctx.beginPath(); ctx.ellipse(x + side * (25 + k % 3 * 2.4 + f * 4), y - 15 + f * f * 17, 1, 1.9, 0, 0, 7); ctx.fill();
        }
    }

    // drawSpeech shows what someone just said, over their head.
    function drawSpeech(p, x, y, now) {
        if (!p.said) return;
        if (now > p.said.until) { p.said = null; return; }
        ctx.font = '600 9px ' + FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        if (!p.said.lines) {
            const lines = [''];
            for (const word of p.said.text.split(' ')) {
                const next = (lines[lines.length - 1] + ' ' + word).trim();
                if (ctx.measureText(next).width <= 130 || !lines[lines.length - 1]) lines[lines.length - 1] = next;
                else lines.push(word);
            }
            if (lines.length > 4) { lines.length = 4; lines[3] += '…'; }
            p.said.lines = lines;
        }
        const lines = p.said.lines, h = lines.length * 11 + 7;
        const w = Math.min(150, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 14);
        ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#2b2730'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.roundRect(x - w / 2, y - h - 5, w, h, 7); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - 4, y - 5.8); ctx.lineTo(x, y); ctx.lineTo(x + 4, y - 5.8); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - 4, y - 5); ctx.lineTo(x, y); ctx.lineTo(x + 4, y - 5); ctx.stroke();
        ctx.fillStyle = '#2b2730';
        lines.forEach((l, i) => ctx.fillText(l, x, y - h + 6 + i * 11, 140));
    }

    // drawStanding draws everything that stands on the ground, back to front.
    function drawStanding(self, target, now) {
        const list = [];
        const add = (z, draw) => list.push({ z, draw });
        const names = [], speech = []; // drawn last, over trees and buildings
        const onScreen = (x, y) => x > camX - 70 && x < camX + VW + 70 && y > camY - 40 && y < camY + VH + 110;

        const x0 = Math.floor(camX / tileSize) - 2, x1 = Math.floor((camX + VW) / tileSize) + 2;
        const y0 = Math.floor(camY / tileSize) - 1, y1 = Math.floor((camY + VH) / tileSize) + 3;
        for (let ty = Math.max(0, y0); ty <= Math.min(y1 + 5, (mapCH + deepCH) * chunkSize - 1); ty++) {
            for (let tx = Math.max(0, x0 - 5); tx <= Math.min(x1, mapCW * chunkSize - 1); tx++) {
                const t = getTile(tx, ty), o = OBJECTS[t];
                if (!o || (t !== 68 && (tx < x0 || ty > y1))) continue; // a torii reaches far
                if (o.only && !o.only(tx, ty)) continue;
                add(ty * tileSize + o.z, () => drawObject(t, tx, ty, now, self));
            }
        }
        const room = buildingAt(self.x, self.y); // seen from the inside
        for (const b of buildings) {
            const x = (b.tx + b.w / 2) * tileSize, y = (b.ty + b.h) * tileSize, half = b.w * 16 + 20;
            if (x + half < camX || x - half > camX + VW || y < camY - 20 || y - b.h * tileSize - 160 > camY + VH) continue;
            const stamp = (part, up, draw) => Art.stamp(ctx, zoom, 'b' + b.kind + '.' + b.zone % 6 + part, half, up, 24, draw, x - camX, y - camY);
            const up = b.h * tileSize + 44;
            if (b === room) {
                add(b.ty * tileSize + 33, () => stamp('r', up, (c) => Art.room(c, b.w, b.h, b.zone, false)));
                add(y, () => stamp('f', 40, (c) => Art.room(c, b.w, b.h, b.zone, true)));
            } else if (canEnter(b)) {
                const z = zones.find((zz) => zz.id === b.zone), lit = !!z && !!z.owner && Sky.darkness(timeOfDay) > 0.3;
                add(y, () => stamp(lit ? 'n' : '', up, (c) => Art.house(c, b.w, b.h, b.zone, lit)));
                if (z && Math.hypot(self.x - x, self.y - y) < 150) {
                    names.push(() => drawLabel(z.owner ? 'Casa de ' + z.owner : b.kind === 1 ? 'Casa ' + b.zone + ', vazia' : 'À venda', x - camX, y - 58 - camY));
                }
            } else {
                add(y, () => {
                    stamp('', 215, PUBLIC[b.kind]);
                    if (NAMES[b.kind] && Math.hypot(self.x - x, self.y - y) < 130) names.push(() => drawLabel(NAMES[b.kind], (b.door_tx ? (b.door_tx + 0.5) * tileSize : x) - camX, y - 47 - camY));
                    if (b.kind === 3) at(x - camX, y - camY, (c) => Art.clockHands(c, timeOfDay));
                    if (b.kind === 5) at(x - camX, y - camY, (c) => Art.fountainWater(c, now / 1000));
                    if (b.kind === 7) at(x - camX, y - camY, (c) => Art.forgeFire(c, now / 1000));
                });
            }
        }
        for (const z of zones) {
            if (z.type !== 2) continue;
            const x = (z.gate_tx + 0.5) * tileSize, y = (z.gate_ty + 1) * tileSize;
            if (!onScreen(x, y)) continue;
            if (!z.owner) add(y + 4, () => at(x + 68 - camX, y + 4 - camY, (c) => { c.scale(1.5, 1.5); Art.saleSign(c); }));
            names.push(() => drawLabel(z.owner ? 'Fazenda de ' + z.owner : 'Fazenda ' + (z.id - 100) + ' à venda: $ ' + farmPrice, x - camX, y - 44 - camY));
        }
        if (job) for (const [tx, ty] of job.kind === 2 ? job.spots.slice(0, 1) : job.spots || []) {
            const x = tx * tileSize + 16, y = ty * tileSize + 16;
            if (!onScreen(x, y)) continue;
            if (job.kind === 1) add(y + 6, () => at(x - camX, y + 6 - camY, (c) => Art.litter(c, tx + ty)));
            const top = y - (job.kind === 1 ? 10 : 22) - camY + Math.sin(now / 200 + tx) * 3;
            names.push(() => at(x - camX, top, Art.arrowDown));
        }
        for (const [id, g] of ground) if (onScreen(g.x, g.y)) add(g.y + 6, () => drawDrop(id, g, now));
        npcs.forEach((n, i) => {
            if (n.x === undefined) return;
            const fade = Math.min(1, (now - n.doorAt) / 300), alpha = n.inside ? 1 - fade : fade;
            const v = viewPos(n, now);
            if (alpha <= 0 || !onScreen(v.x, v.y)) return;
            const act = npcPose(n, i, v, self, now), indoors = roomAt(v.x, v.y), wet = !indoors && !act.tool && Sky.wetness(now) > 0.2;
            const x = v.x - camX, y = v.y + 12 - camY;
            add(v.y + 12, () => {
                ctx.globalAlpha = alpha;
                at(x, y, (c) => {
                    if (n.doing === 4 && !act.moving && !indoors) { c.save(); c.translate(30, 0); Art.trestle(c); c.restore(); }
                    Art.human(c, Art.NPC_LOOKS[i % Art.NPC_LOOKS.length], act);
                    if (wet) { if (act.dir === 'left') c.scale(-1, 1); Art.umbrella(c, UMBRELLAS[i % UMBRELLAS.length]); }
                });
                if (n.doing === 2 && !act.moving) drawPour(x, y, act.dir, now);
                ctx.globalAlpha = 1;
            });
            if (n.doing === 3 && !act.moving) names.push(() => drawLine(poleOf(n), v, now));
            if (n.inside) return;
            names.push(() => drawLabel(n.name, x, v.y - (wet ? 65 : 41) - camY));
            speech.push(() => drawSpeech(n, x, v.y - (wet ? 77 : 53) - camY, now));
        });
        for (const a of animals.values()) {
            const v = viewPos(a, now), info = animalTypes.get(a.type);
            if (onScreen(v.x, v.y)) add(v.y + (info ? info.size : 20) / 2, () => drawAnimal(a, info, v, now));
        }
        for (const m of mobs.values()) {
            const v = viewPos(m, now), info = mobTypes.get(m.type);
            if (info && onScreen(v.x, v.y)) add(v.y + info.size / 2, () => drawMob(m, info, v, now));
        }
        for (const n of shades.values()) {
            const v = viewPos(n, now);
            if (!onScreen(v.x, v.y)) continue;
            add(v.y + 12, () => {
                ctx.globalAlpha = Math.min(1, (now - n.born) / 900) * (n.k === 1 && now < saltUntil ? 0.45 : 1);
                at(v.x - camX, v.y + 12 - camY, (c) => {
                    if (n.k === 2) { Art.stranger(c, now / 1000, 'down'); return; }
                    animate(n, v, now);
                    c.scale(n.face || 1, 1);
                    Art.vulto(c, now / 1000 + v.x % 7 * 0.01, n.h);
                });
                ctx.globalAlpha = 1;
            });
        }
        for (const o of others.values()) {
            const v = viewPos(o, now);
            if (!onScreen(v.x, v.y)) continue;
            add(v.y + playerH / 2, () => (o.sleep ? drawSleeper(o, v, o.sleep, now) : drawPerson(o, v, o.vehicle, now, o.fish ? fishAction(o.fish, v, now) : workAction(o.work, v, now))));
            if (o.fish) names.push(() => drawLine(o.fish, v, now));
            const house = buildingAt(v.x, v.y);
            if (house && house !== room) continue; // under the roof
            const top = v.y - (o.vehicle ? 60 : 44) - camY;
            names.push(() => drawLabel(o.name, v.x - camX, top));
            speech.push(() => drawSpeech(o, v.x - camX, top - 12, now));
        }
        const action = fishing ? fishAction(fishing, self, now) : swingAction(target, self, now);
        if (fishing) names.push(() => drawLine(fishing, self, now));
        add(self.y + playerH / 2, () => {
            if (mySleep) { drawSleeper(me, self, mySleep, now); return; }
            drawPerson(me, self, myVehicle, now, action);
            if (action) me.dir = action.dir;
        });
        speech.push(() => drawSpeech(me, self.x - camX, self.y - (myVehicle ? 62 : 46) - camY, now));

        list.sort((a, b) => a.z - b.z);
        for (const e of list) e.draw();
        for (const draw of names.concat(speech)) draw();
    }

    // drawTarget shows what the cursor would act on: a frame around a mob or
    // mineable tile, or a ghost of what the active slot would place.
    function drawTarget(target, now) {
        const frame = (tx, ty, color) => {
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(tx * tileSize - camX + 1, ty * tileSize - camY + 1, tileSize - 2, tileSize - 2, 7);
            ctx.stroke();
        };
        if (target) {
            if (target.kind === 'mob') frame(target.tx, target.ty, mouseHeld ? '#ff7a66' : 'rgba(255,140,120,0.75)');
            else frame(target.tx, target.ty, mouseHeld ? '#ffd27a' : 'rgba(255,250,235,0.7)');
            return;
        }
        const pt = placeTarget();
        if (!pt) return;
        frame(pt.tx, pt.ty, 'rgba(255,250,235,0.85)');
        const x = pt.tx * tileSize + 16 - camX, y = pt.ty * tileSize + 16 - camY;
        ctx.globalAlpha = 0.6;
        if (OBJECTS[pt.tile]) stampObject(pt.tile, pt.tx, pt.ty, 0);
        else drawIcon(pt.item, x, y, 26, zoom);
        ctx.globalAlpha = 1;
    }

    function drawMineProgress() {
        if (!predictedMine) return;
        drawBar(predictedMine.tx * tileSize + 16 - camX, predictedMine.ty * tileSize + tileSize - camY, 26,
            Math.min(predictedMine.damage / predictedMine.hp, 1), '#ffc65c');
    }

    // guideTo says where to go now for the current job or goal: there or, when
    // it is in another room, the door that leads there.
    function guideTo() {
        const g = goalSpot();
        if (!g) return null;
        const from = roomAt(me.x, me.y);
        if (roomAt(g[0], g[1]) === from) return g;
        const door = from ? [(from.room.door_tx + 0.5) * tileSize, (from.room.ty + from.room.h - 0.5) * tileSize] : outdoors(g[0], g[1]);
        return [...door, true];
    }
    function goalSpot() {
        const npc = (id) => { const n = npcs.find((x) => x.id === id); return n && n.x !== undefined ? (n.inside ? [n.home_x, n.home_y] : [n.x, n.y]) : null; };
        const near = (list) => list.sort((a, b) => Math.hypot(a[0] - me.x, a[1] - me.y) - Math.hypot(b[0] - me.x, b[1] - me.y))[0];
        const center = ([tx, ty]) => [tx * tileSize + 16, ty * tileSize + 16];
        const lake = () => (inventory.get(ROD) ? [(worldW / 2) + 36 * tileSize, (worldH / 2) - 4.5 * tileSize] : npc(6));
        const mineDoor = () => { const b = buildings.find((x) => x.kind === 6); return b && [(b.tx + b.w / 2) * tileSize, (b.ty + b.h) * tileSize - 10]; };
        if (mineFloor(me.x, me.y)) return null;
        const sought = seeking && npc(seeking);
        if (sought) {
            if (Math.hypot(sought[0] - me.x, sought[1] - me.y) > 110) return sought;
            seeking = 0;
        }
        if (job) {
            if (job.kind === 2) return center(job.spots[0]);
            if (job.spots) return near(job.spots.map(center));
            const [item, to] = { 4: [1, 4], 5: [2, 4], 7: [34, 2], 8: [43, 7] }[job.kind] || [];
            if (item && inventory.get(item) >= job.need) return npc(to);
            return job.kind === 7 ? lake() : job.kind === 8 ? mineDoor() : null;
        }
        const house = buildings.find((b) => b.kind === 1 && b.zone === (myZone(3) || {}).id);
        switch (goal && goal.goal) {
            case 0: return npc(1);
            case 1: return boardSpot;
            case 2: return canSleep() && house ? [(house.tx + house.w / 2) * tileSize, (house.ty + house.h) * tileSize] : null;
            case 3: return lake();
            case 7: case 12: return mineDoor();
            case 5: return near(zones.filter((z) => z.type === 2 && !z.owner).map((z) => center([z.gate_tx, z.gate_ty])));
        }
        return null;
    }

    // drawGuide points at it: an arrow over it, or one at the screen's edge.
    function drawGuide(self, now) {
        const g = guideTo();
        if (!g) return;
        const x = g[0] - camX, y = g[1] - camY, m = 40, low = VH * 0.84; // the hotbar is below that
        if (x > m && x < VW - m && y > m && y < low) {
            if (!job || !job.spots || g[2]) at(x, y - 60 + Math.sin(now / 200) * 3, Art.arrowDown);
            return;
        }
        // Where the line from the player to it leaves the view.
        const px = self.x - camX, py = self.y - camY, dx = x - px, dy = y - py;
        const k = Math.min(dx > 0 ? (VW - m - px) / dx : dx < 0 ? (m - px) / dx : 1, dy > 0 ? (low - py) / dy : dy < 0 ? (m - py) / dy : 1);
        at(px + dx * k, py + dy * k, (c) => { c.rotate(Math.atan2(dy, dx) - Math.PI / 2); c.translate(0, 10 + Math.sin(now / 200) * 3); Art.arrowDown(c); });
    }

    // actionPrompt says what a key would do right now. The tile under the
    // cursor comes first, then the plot the player stands on.
    function actionPrompt() {
        if (mySleep) return mySleep === 1 ? 'Dormindo na cama… ande para levantar' : 'Dormindo no chão… ande para levantar';
        if (fishing) {
            return ['', 'Esperando um peixe… E recolhe a linha', 'Agora! E: fisgar', 'Segure E ou o botão do mouse para subir a barra'][fishing.state];
        }
        if (bell && performance.now() < bell.ends && calm < 101 && !roomAt(me.x, me.y)) return performance.now() < bell.still ? 'O sino! Pare de andar' : 'Não se mova até o som sumir…';
        const who = talkTarget();
        if (who) return 'E: falar com ' + who.name;
        if (strangerNear()) return 'E: aproximar-se de quem espera sob o guarda-chuva';
        const hint = tileHint();
        if (!hint && npcUnder()) return 'Chegue mais perto';
        if (hint) return hint;
        if (canSleep() && playerHP < playerMaxHP / 2) return 'Z: dormir no chão (uma cama descansa bem mais)';
        const z = zoneAt(Math.floor(me.x / tileSize), Math.floor(me.y / tileSize));
        if (!z || z.owner || z.type !== 2 || myZone(2)) return '';
        if (!myName) return 'Para comprar uma fazenda, entre com uma conta';
        return playerMoney >= farmPrice ? 'B: comprar esta fazenda ($ ' + farmPrice + ')'
            : 'Esta fazenda custa $ ' + farmPrice + '. Você tem $ ' + playerMoney;
    }

    // tileHint says what E would do; hintAt returns a call-to-action for one
    // tile (within reach), or null. Mirrors the server's interact gates:
    // grass/dirt → till (E); soil → plant the active seed (click); plants →
    // water, harvest or take out (E).
    function tileHint() {
        const aim = me && aimedTile();
        return aim ? hintAt(...aim) : null;
    }
    function hintAt(tx, ty) {
        const cx = tx * tileSize + tileSize / 2;
        const cy = ty * tileSize + tileSize / 2;
        const dx = cx - me.x, dy = cy - me.y;
        if (dx * dx + dy * dy > mineRangeSq) {
            const useful = [16, 18, 19, 32, 36, 37, 44, 45, 48, 66, 67].includes(getTile(tx, ty));
            return useful && dx * dx + dy * dy < mineRangeSq * 9 ? 'Chegue mais perto' : null;
        }
        if (atDoor(tx, ty)) return 'E: bater na porta';
        // A ready animal on the cursor tile → collect prompt (highest priority).
        for (const a of animals.values()) {
            if (Math.floor(a.x / tileSize) === tx && Math.floor(a.y / tileSize) === ty && a.ready) {
                return 'E: coletar';
            }
        }
        const t = getTile(tx, ty);
        if (t === 32) return 'E: ver os empregos';
        if (t === 65) return spirit.quiet ? 'Lírio vermelho' : 'E: colher a flor vermelha';
        if (t === 66) return 'E: ir ao altar';
        if (t === 67) return 'E: ler as regras da vila';
        if (t === 18) return 'E: comprar e vender';
        if (t === 48) return roomAt(me.x, me.y) ? 'E: sair' : 'E: entrar';
        if (t === 44) return 'E: entrar na mina';
        if (t === 36) return 'E: subir';
        if (t === 37) return 'E: descer para o próximo andar';
        if (t === FORGE) return 'E: usar a forja';
        if (t === 5) return inventory.get(ROD) ? 'E: pescar' : 'Para pescar é preciso uma vara';
        if (mineNeeds.get(t) > pickaxePower()) return 'Muito duro: precisa de uma picareta de ' + (mineNeeds.get(t) > 9 ? 'ferro' : mineNeeds.get(t) > 6 ? 'cobre' : 'pedra');
        if (job && job.kind === 3 && job.spots.some((s) => s[0] === tx && s[1] === ty)) return 'E: regar a horta';
        if (t === 16) return canSleep() ? 'E: dormir' : 'Dá para dormir das 18h às 6h';
        if (t === 19) {
            if (playerDebt) return 'E: pagar a dívida ($ ' + playerDebt + ')';
            return playerHP < playerMaxHP ? 'E: tratamento ($ 1 por ponto de energia)' : null;
        }
        const plant = cropOf(t), crop = plant && crops[plant.kind];
        if (crop) {
            const name = UI.itemName(crop.item);
            if (editBlocked(tx, ty)) return null;
            if (plant.stage === RIPE) return 'E: colher (' + name + ')';
            if (!inSeason(crop)) return name + ' só cresce ' + UI.seasonsOf(crop) + ' (E: arrancar)';
            if (plant.wet) return name + ': já regada, crescendo';
            return inventory.get(30) ? 'E: regar (' + name + ')' : name + ' está seca: precisa de um regador';
        }
        if (t === 20 && !editBlocked(tx, ty)) {
            const seed = cropOfSeed(slotItem());
            if (!seed || !inventory.get(seed.seed)) return 'Escolha uma semente na barra para plantar aqui';
            return inSeason(seed) ? 'Botão direito: plantar ' + UI.itemName(seed.item).toLowerCase() : UI.itemName(seed.item) + ' só cresce ' + UI.seasonsOf(seed);
        }
        if ((t === 1 || t === 2) && !editBlocked(tx, ty)) return 'E: arar a terra';
        return null;
    }

    // mineLights: a lantern for each person, daylight on the ladders and a glow
    // from what is worth digging.
    const GLOW = { 36: [150, 0.9], 37: [110, 0.75], 41: [40, 0.45], 42: [58, 0.6], 43: [66, 0.7] };
    function mineLights(self, light, now) {
        light(self.x, self.y - 8, (spirit.worn.includes(5) ? 330 : 250) + Math.sin(now / 160) * 4, 0.97);
        for (const o of others.values()) { const v = viewPos(o, now); light(v.x, v.y - 8, 220, 0.9); }
        for (let ty = Math.floor(camY / tileSize) - 2; ty <= (camY + VH) / tileSize + 2; ty++) for (let tx = Math.floor(camX / tileSize) - 2; tx <= (camX + VW) / tileSize + 2; tx++) {
            const g = GLOW[getTile(tx, ty)];
            if (g) light(tx * tileSize + 16, ty * tileSize + 6, g[0], g[1]);
        }
    }

    // drawRoom paints a room's floor and walls; its furniture comes with
    // everything else that stands.
    function drawRoom(b) {
        const { tx, ty, w, h } = b.room, night = Sky.darkness(timeOfDay) > 0.45;
        ctx.fillStyle = '#1b1218';
        ctx.fillRect(0, 0, VW, VH);
        Art.stamp(ctx, zoom, 'room' + b.kind + night, w * 16, h * tileSize + 64, 6, (c) => Art.roomInside(c, b.kind, w, h, night),
            (tx + w / 2) * tileSize - camX, (ty + h) * tileSize - camY);
    }
    // roomLights: lamps on the ceiling, and the fire in the forge.
    function roomLights(b, light, now) {
        const { tx, ty, w, h } = b.room, y = (ty + h / 2) * tileSize;
        for (const k of [0.27, 0.73]) light((tx + w * k) * tileSize, y, 240, 0.72);
        if (b.kind === 7) light((tx + 4) * tileSize, (ty + 2) * tileSize, 200 + Math.sin(now / 130) * 8, 0.9);
    }

    function render() {
        setLayer(zoom);
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, VW, VH);

        if (me) {
            // Camera: centered on the player, stopping at the map's edges.
            const now = performance.now();
            const self = viewPos(me, now);
            const follow = (p, view, from, size) => from + snap(view >= size ? (size - view) / 2
                : Math.max(0, Math.min(size - view, p - from - view / 2)));
            const room = roomAt(self.x, self.y), r = room && room.room;
            const floor = room ? 0 : floorOf(self.x, self.y), side = floorSide * tileSize;
            camX = floor ? follow(self.x, VW, Math.floor(self.x / side) * side, side) : r ? follow(self.x, VW, r.tx * tileSize, r.w * tileSize) : follow(self.x, VW, 0, worldW);
            camY = floor ? follow(self.y, VH, worldH + Math.floor((self.y - worldH) / side) * side, side) : r ? follow(self.y, VH, r.ty * tileSize - 64, r.h * tileSize + 84) : follow(self.y, VH, 0, worldH);

            const target = hoverTarget();
            if (room) drawRoom(room);
            else {
                drawTerrain();
                drawWaterGlints(now);
                Sky.drawWarnings(ctx, camX, camY, now);
            }
            drawTarget(target, now);
            drawStanding(self, target, now);
            drawProjectiles(now);
            if (!mySleep) drawMineProgress();

            const inView = (x, y) => x > camX - 260 && x < camX + VW + 260 && y > camY - 260 && y < camY + VH + 260;
            const lights = [];
            const light = (x, y, r, power) => { if (inView(x, y)) lights.push([x - camX, y - camY, r, power]); };
            if (floor) mineLights(self, light, now);
            else if (room) roomLights(room, light, now);
            else if (Sky.darkness(timeOfDay) > 0) {
                light(self.x, self.y - 8, spirit.worn.includes(5) ? 250 : 150, 0.8);
                for (const b of buildings) if (b.kind === 10) light((b.tx + b.w / 2) * tileSize, (b.ty + b.h) * tileSize - 40, 210, 0.9);
                for (const n of shades.values()) if (n.k === 2) light(n.x, n.y - 20, 90, 0.7);
                for (const o of others.values()) { const v = viewPos(o, now); light(v.x, v.y - 8, 120, 0.7); }
                // The city keeps its lamps on.
                for (const n of npcs) {
                    if (n.x !== undefined && !n.inside) { const v = viewPos(n, now); light(v.x, v.y - 8, 130, 0.8); }
                }
                for (const b of buildings) if (b.room) light((b.door_tx + 0.5) * tileSize, (b.door_ty + 1) * tileSize - 24, 190, 0.85); else if (b.kind === 6) light((b.tx + b.w / 2) * tileSize, (b.ty + b.h) * tileSize - 26, 170, 0.9);
                for (const [x, y] of lamps) light(x, y, 170, 0.9);
                const house = buildingAt(self.x, self.y);
                for (const b of buildings) {
                    const z = canEnter(b) && zones.find((zz) => zz.id === b.zone);
                    if (z && z.owner && b !== house) light((b.tx + b.w / 2) * tileSize, (b.ty + b.h) * tileSize - 24, b.w * 19, 0.8);
                }
                if (house) light((house.tx + house.w / 2) * tileSize, (house.ty + house.h / 2) * tileSize, 260, 0.9);
            }
            Sky.draw(ctx, {
                x: camX, y: camY, w: VW, h: VH, tod: timeOfDay, now, lights, cave: floor > 0, room: room && (room.kind === 7 ? 0.3 : 0.001),
                cold: groundKind(Math.floor(me.x / tileSize), Math.floor(me.y / tileSize)) === Art.SNOW,
                me: { x: self.x - camX, y: self.y - camY },
                misty: isMisty(), season: sky.season, festival: spirit.festival,
                calm: spirit.quiet ? 1 : calm / 100, salt: Math.max(0, saltUntil - now) / 20000,
                bell: bell && now < bell.ends ? (now - bell.at) / (bell.ends - bell.at) : -1,
            });
            if (!spirit.quiet && calm < 40 && now > nextBeat) { nextBeat = now + 620 + calm * 14; sfx('heart'); }
            ambience(now, isMisty() && !room && !floor);
            rainSound(floor ? 0 : Sky.wetness(now) * (room ? 0.35 : 1));
            drawFight(self, now);
            if (mySleep) { ctx.fillStyle = 'rgba(14,12,40,0.45)'; ctx.fillRect(0, 0, VW, VH); }

            // Full-screen red flash when hurt. Stays under the HUD.
            if (performance.now() < playerHurtUntil) {
                ctx.fillStyle = 'rgba(255,0,0,0.18)';
                ctx.fillRect(0, 0, VW, VH);
            }

            if (now < fadeUntil) { ctx.fillStyle = 'rgba(12,8,16,' + Math.min(1, (fadeUntil - now) / 260).toFixed(2) + ')'; ctx.fillRect(0, 0, VW, VH); }
            drawGuide(self, now);
            // Walking away ends a conversation.
            const partner = talking && npcs.find((n) => n.id === talking);
            if (partner && Math.hypot(partner.x - me.x, partner.y - me.y) > 160) closeDialoguePanel();

            setLayer(uiScale); // everything below is HUD

            UI.update({
                look: me.look, name: myName, level: playerLevel,
                hp: playerHP, maxHP: playerMaxHP,
                xp: ((playerXP % xpPerLevel) + xpPerLevel) % xpPerLevel, xpNeed: xpPerLevel,
                money: playerMoney, debt: playerDebt, sky, food, time: timeOfDay, cold: playerCold,
                goal, job, map: landMap, myName, me: self, others, guide: goalSpot(), outdoors, floor, forge: nearForge(),
                prompt: UI.menuOpen || UI.boardOpen || openChest || openShop || talking ? '' : actionPrompt(),
                slots: placeableSlots, active: activeSlot,
                calm, spirit, bag: inventory, cap: inventoryCap, sell: shopSell, recipes, friends, npcs, crops, prices: shopBuy,
            });

            if (debugOpen) {
                ctx.fillStyle = 'rgba(0,0,0,0.55)';
                ctx.fillRect(0, VH - 22, VW, 22);
                ctx.fillStyle = '#ccc';
                ctx.font = '11px ui-monospace, monospace';
                ctx.textAlign = 'left';
                ctx.textBaseline = 'alphabetic';
                ctx.fillText(
                    'id=' + me.id +
                    '  x=' + me.x.toFixed(1) + ' y=' + me.y.toFixed(1) +
                    '  chunks=' + chunks.size +
                    '  others=' + others.size +
                    '  seq=' + seq + ' ack=' + serverAck +
                    '  pending=' + pending.length,
                    8, VH - 7
                );
            }
        } else {
            ctx.fillStyle = '#666';
            ctx.font = '20px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.fillText('Conectando…', VW / 2, VH / 2);
        }

        requestAnimationFrame(render);
    }
    requestAnimationFrame(render);
})();
