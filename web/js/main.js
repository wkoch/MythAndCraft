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
        const windowOpen = UI.menuOpen || UI.boardOpen || openChest || openShop || openDialogue;
        if (windowOpen && (e.key === 'Enter' || (e.key === 'Tab' && !UI.menuOpen))) return;
        if (e.key === 'Enter') { openChat(); e.preventDefault(); return; }
        const tab = { '?': 'help', f1: 'help', i: 'bag', tab: 'bag', c: 'craft', n: 'map' }[e.key.toLowerCase()];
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
            const n = (parseInt(e.key, 10) + 9) % 10;
            if (n < placeableSlots.length) {
                activeSlot = n;
                e.preventDefault();
            }
            return;
        }
        // H = eat whatever fits best.
        if (e.key.toLowerCase() === 'h') {
            const best = bestFood();
            if (best) tryUse(best); else log('sys', 'Você não tem comida nem bandagem.');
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
            if (openChest) closeChestPanel();
            else if (openShop) closeShopPanel();
            else if (openDialogue) closeDialoguePanel();
            else if (UI.boardOpen) UI.closeBoard();
            else tryInteract();
            e.preventDefault();
            return;
        }
    });
    addEventListener('keyup', (e) => {
        const k = keyMap[e.key.toLowerCase()];
        if (k) { keys[k] = false; e.preventDefault(); }
    });
    addEventListener('blur', () => {
        keys.u = keys.d = keys.l = keys.r = false;
        mouseHeld = false;
    });

    // --- Mouse ---
    let mouseHeld = false;
    let mouseScreenX = 0, mouseScreenY = 0;

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('mousedown', (e) => {
        ensureAudio(); // unlock/resume audio on the first click too
        if (e.button === 0) { mouseHeld = true; updateMouse(e); e.preventDefault(); return; }
        if (e.button === 2) { updateMouse(e); explainBlocked(); tryPlace(); e.preventDefault(); }
    });
    addEventListener('mouseup', (e) => {
        if (e.button === 0) mouseHeld = false;
    });
    // Wheel cycles the hotbar, so every slot is reachable without the keyboard.
    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const n = placeableSlots.length;
        if (n && e.deltaY) activeSlot = (activeSlot + (e.deltaY > 0 ? 1 : -1) + n) % n;
    }, { passive: false });
    canvas.addEventListener('mousemove', updateMouse);
    canvas.addEventListener('mouseleave', () => { mouseHeld = false; });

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
    let playerW = 24, playerH = 24;
    let solidSet = new Set();
    let mineableHP = new Map(); // tile id -> HP
    let mineRange = 96, mineRangeSq = 96 * 96;

    // Hotbar: welcome.placeable_items, in order. activeSlot indexes it.
    let placeableSlots = []; // [{item, tile}, ...]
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
        if (tx < 0 || ty < 0 || tx >= mapCW * chunkSize || ty >= mapCH * chunkSize) return 12;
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

    // Find a valid placement target: hovered tile that is non-solid,
    // within MineRange, not overlapping the player, and the active slot
    // has stock. Returns {tx, ty, item, tile} or null (with `reason`
    // when useful for debugging).
    function placeTarget() {
        if (!me || placeableSlots.length === 0) return null;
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
        // Player AABB vs tile AABB (self only; server checks all players).
        const tl = tx * tileSize, tt = ty * tileSize;
        const tr = tl + tileSize, tb = tt + tileSize;
        const pl = me.x - playerW / 2, pt = me.y - playerH / 2;
        const pr = me.x + playerW / 2, pb = me.y + playerH / 2;
        if (pr > tl && pl < tr && pb > tt && pt < tb) return null;
        return { tx, ty, item: slot.item, tile: slot.tile };
    }

    // explainBlocked tells why nothing can be placed on someone else's land.
    function explainBlocked() {
        const slot = placeableSlots[activeSlot], w = me && mouseWorld();
        if (!w || !slot || !inventory.get(slot.item)) return;
        const tx = Math.floor(w.x / tileSize), ty = Math.floor(w.y / tileSize);
        if (!editBlocked(tx, ty)) return;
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

    // bestFood picks the biggest food that isn't partly wasted, or the smallest.
    function bestFood() {
        const missing = playerMaxHP - playerHP;
        const have = [...food].filter(([id]) => inventory.get(id) > 0).sort((a, b) => b[1] - a[1]);
        const pick = have.find(([, gives]) => gives <= missing) || have[have.length - 1];
        return pick && pick[0];
    }

    function tryUse(itemID) {
        if (ws.readyState !== WebSocket.OPEN) return;
        if ((inventory.get(itemID) || 0) <= 0) return;
        if (playerHP >= playerMaxHP) return; // avoid wasting heals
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

    // tryInteract sends a "use this tile" action for the tile under the
    // cursor (toggle door, bind bed). The server validates range + tile
    // type, so we only do a cheap local range gate to avoid spam.
    function tryInteract() {
        if (!me || ws.readyState !== WebSocket.OPEN) return;
        const w = mouseWorld();
        if (!w) return;
        const tx = Math.floor(w.x / tileSize);
        const ty = Math.floor(w.y / tileSize);
        const cx = tx * tileSize + tileSize / 2;
        const cy = ty * tileSize + tileSize / 2;
        const dx = cx - me.x, dy = cy - me.y;
        if (dx * dx + dy * dy > mineRangeSq) return;
        ws.send(JSON.stringify({ t: 'interact', tx, ty }));
    }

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

    function priceButton(id, label, onClick) {
        return UI.button('citem', [UI.itemIcon(id), label], onClick);
    }

    function refreshShopPanel() {
        if (!openShop) return;
        const root = ensureShopPanel();
        root.classList.add('show');
        shopMoneyEl.textContent = '($' + playerMoney + ')';
        shopBuyEl.replaceChildren();
        shopSellEl.replaceChildren();
        for (const entry of shopBuy) {
            const name = UI.itemName(entry.item);
            const b = priceButton(entry.item, name + ' — $' + entry.price, () => shopTx(entry.item, 1, true));
            if (playerMoney < entry.price) b.classList.add('dim');
            shopBuyEl.appendChild(b);
        }
        let anySellable = false;
        for (const [id, count] of inventory.entries()) {
            if (count <= 0) continue;
            const name = UI.itemName(id);
            if (shopSell.has(id)) {
                anySellable = true;
                shopSellEl.appendChild(priceButton(id, name + ' ×' + count + ' — $' + shopSell.get(id),
                    (e) => shopTx(id, e.shiftKey ? 1 : count, false)));
            } else {
                // Mostra o item mas desabilitado, p/ o jogador entender que
                // aquele material não é vendável (em vez de simplesmente sumir).
                const b = priceButton(id, name + ' ×' + count + ' — não vende', () => {});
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
    let npcs = [];           // [{id, name, x, y}] from welcome
    let openDialogue = null; // {name} of the NPC being talked to
    let dlgPanel = null;

    function showDialogue(name, lines) {
        sfx('talk');
        openDialogue = { name };
        if (!dlgPanel) {
            dlgPanel = el('div', 'overlay talk');
            document.body.appendChild(dlgPanel);
        }
        const i = Math.max(0, npcs.findIndex((n) => n.name === name));
        dlgPanel.replaceChildren(el('div', 'panel window talkbox', [
            UI.person(Art.NPC_LOOKS[i % Art.NPC_LOOKS.length], 'head', 300),
            el('div', 'grow', [
                el('div', 'chead', [el('span', '', [name]), UI.button('', ['Fechar'], closeDialoguePanel)]),
                ...(lines || []).map((l) => el('p', 'dlgline', [l])),
            ]),
        ]));
        dlgPanel.classList.add('show');
    }

    function closeDialoguePanel() {
        openDialogue = null;
        if (dlgPanel) dlgPanel.classList.remove('show');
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
                playerW = msg.player_w;
                playerH = msg.player_h;
                solidSet = new Set(msg.solid_tiles);
                mineableHP = new Map(msg.mineable_tiles.map((m) => [m.id, m.hp]));
                placeableSlots = (msg.placeable_items || []).map((p) => ({ item: p.item, tile: p.tile }));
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
                    slot: (i) => { activeSlot = i; },
                    craft: tryCraft,
                    use: tryUse,
                    job: (kind) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'take_job', kind })); },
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
                showDialogue(msg.name, msg.lines);
                break;

            case 'sys_msg':
                log('sys', msg.text);
                sfx('breaktool');
                break;

            case 'sky':
                sky = msg;
                Sky.set(msg.weather, performance.now());
                if (Art.setSeason(msg.season)) blocks.clear();
                break;

            case 'bolt':
                Sky.strike(msg.x, msg.y, msg.r, msg.ms, performance.now());
                break;

            case 'fainted':
                closePanels();
                UI.closeMenu();
                UI.hospital(msg);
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

    // --- Tick loop ---
    let tickHandle = null;
    function startTick() {
        if (tickHandle !== null) return;
        tickHandle = setInterval(() => {
            if (!me || ws.readyState !== WebSocket.OPEN) return;
            seq += 1;

            const target = mouseHeld ? hoverTarget() : null;

            const input = {
                t: 'input', seq,
                u: keys.u, d: keys.d, l: keys.l, r: keys.r,
                m: !!target,
                mx: target ? target.tx : 0,
                my: target ? target.ty : 0,
            };
            pending.push({ seq, u: keys.u, d: keys.d, l: keys.l, r: keys.r });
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
                predictedMine.damage++;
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
    const FONT = 'system-ui, sans-serif';

    // Tile id -> ground kind. Tiles missing here (trees, walls...) stand on
    // whatever ground is around them.
    const GROUND_KIND = {
        1: Art.GRASS, 2: Art.DIRT, 3: Art.SAND, 4: Art.STONE, 5: Art.WATER,
        20: Art.GRASS, 21: Art.GRASS, 22: Art.GRASS, 23: Art.GRASS,
        24: Art.SNOW, 25: Art.SWAMP, 26: Art.GRASS, 27: Art.GRASS,
        28: Art.PATH, 29: Art.FLOOR,
    };
    const GUESS_RADIUS = 4;

    function groundKind(tx, ty) {
        const tile = getTile(tx, ty), kind = GROUND_KIND[tile];
        if (kind !== undefined) return kind;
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
    const isSoil = (tx, ty) => { const t = getTile(tx, ty); return t === 26 || t === 27 ? 2 : t >= 20 && t <= 23 ? 1 : 0; };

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
    const middle = (tx, ty) => { const t = getTile(tx, ty); return getTile(tx - 1, ty) === t && getTile(tx + 1, ty) === t; };
    const OBJECTS = {
        10: { half: 34, up: 78, z: 27, foot: 27, wind: 0.02, draw: (c, v, k) => Art.tree(c, v, k), varied: true },
        11: { half: 20, up: 27, z: 27, foot: 27, draw: (c, v, k) => Art.rock(c, v, k), varied: true },
        12: { half: 17, up: 52, z: 32, draw: (c) => Art.wall(c, false) },
        13: { half: 17, up: 52, z: 32, draw: (c) => Art.wall(c, true) },
        14: { half: 18, up: 52, z: 32, draw: (c) => Art.door(c, false) },
        15: { half: 18, up: 52, z: 32, draw: (c) => Art.door(c, true) },
        16: { half: 18, up: 46, z: 1, draw: (c) => Art.bed(c) },
        17: { half: 18, up: 31, z: 30, foot: 30, draw: (c) => Art.chest(c) },
        18: { half: 60, up: 86, z: 31, only: middle, draw: (c) => Art.market(c) },
        19: { half: 60, up: 107, z: 31, only: middle, draw: (c) => Art.hospital(c) },
        21: { half: 20, up: 38, z: 24, wind: 0.03, draw: (c, v) => Art.wheat(c, 1, v), varied: true },
        22: { half: 20, up: 38, z: 24, wind: 0.05, draw: (c, v) => Art.wheat(c, 2, v), varied: true },
        23: { half: 20, up: 42, z: 24, wind: 0.06, draw: (c, v) => Art.wheat(c, 3, v), varied: true },
        31: { half: 20, up: 50, z: 24, draw: (c, v) => Art.fence(c, v) },
        32: { half: 40, up: 62, z: 28, dx: 16, only: (tx, ty) => getTile(tx + 1, ty) === 32, draw: (c) => Art.board(c) },
        33: { half: 12, up: 70, z: 24, foot: 24, draw: (c) => Art.lamp(c) },
    };

    // Buildings nobody walks into, by kind.
    const PUBLIC = { 3: Art.hall, 4: Art.carpenter, 5: Art.fountain };
    const lamps = []; // [x, y] of street lamps in the chunks received

    OBJECTS[26] = OBJECTS[21];
    OBJECTS[27] = OBJECTS[22];

    function stampObject(t, tx, ty, skew) {
        const o = OBJECTS[t];
        const joins = (dx, dy, bit) => (getTile(tx + dx, ty + dy) === 31 ? bit : 0);
        const v = o.varied ? Art.hash(tx, ty, 9) * 10 | 0
            : t === 31 ? joins(-1, 0, 1) + joins(1, 0, 2) + joins(0, -1, 4) + joins(0, 1, 8) : 0;
        const k = t === 10 || t === 11 ? groundKind(tx, ty) : 0;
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
        ctx.fillStyle = 'rgba(52,34,40,0.72)';
        ctx.beginPath();
        ctx.roundRect(sx - w / 2, sy - 9.5, w, 12.5, 5);
        ctx.fill();
        ctx.fillStyle = '#fff6e4';
        ctx.fillText(text, sx, sy);
    }

    function drawBar(sx, sy, w, pct, color) {
        ctx.fillStyle = 'rgba(52,34,40,0.8)';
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
            ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(52,34,40,0.8)'; ctx.strokeText('Z', zx, zy);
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
        const floats = m.type === 1 || m.type === 7;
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
        ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#4a3230'; ctx.lineWidth = 1.2;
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
                seg(-9, 0, 7, 0, '#4a3230', 3.4); seg(-9, 0, 7, 0, '#d3a26b', 1.6);
                seg(-10, -3, -7, 0, '#fff6e4', 1.6); seg(-10, 3, -7, 0, '#fff6e4', 1.6);
                c.fillStyle = '#dfe6ee'; c.strokeStyle = '#4a3230'; c.lineWidth = 1;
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
    const toolFor = (tile) => (tile === 11 || tile === 12 ? 'pickaxe' : 'axe');

    // swingAction: what this player does with their hands while the button is
    // held on something in reach.
    const TOOL_ITEMS = { axe: [28, 11], pickaxe: [27, 10], sword: [29, 12] };
    function swingAction(target, self, now) {
        if (!mouseHeld || !target) return null;
        const tool = target.kind === 'mob' ? 'sword' : toolFor(target.tile);
        const [stone, wood] = TOOL_ITEMS[tool];
        const tier = inventory.get(stone) ? 'stone' : inventory.get(wood) ? 'wood' : null;
        return swing(self, target.tx, target.ty, tool, tier, now);
    }
    // workAction: the same for other players, from the tile they report.
    function workAction(work, v, now) {
        if (!work) return null;
        if (mobAtTile(work.tx, work.ty)) return swing(v, work.tx, work.ty, 'sword', 'wood', now);
        const tile = getTile(work.tx, work.ty);
        return mineableHP.has(tile) ? swing(v, work.tx, work.ty, toolFor(tile), 'wood', now) : null;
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
        ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#4a3230'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.roundRect(x - w / 2, y - h - 5, w, h, 7); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - 4, y - 5.8); ctx.lineTo(x, y); ctx.lineTo(x + 4, y - 5.8); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - 4, y - 5); ctx.lineTo(x, y); ctx.lineTo(x + 4, y - 5); ctx.stroke();
        ctx.fillStyle = '#4a3230';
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
        for (let ty = Math.max(0, y0); ty <= Math.min(y1, mapCH * chunkSize - 1); ty++) {
            for (let tx = Math.max(0, x0); tx <= Math.min(x1, mapCW * chunkSize - 1); tx++) {
                const t = getTile(tx, ty), o = OBJECTS[t];
                if (!o) continue;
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
                    if (b.kind === 3) at(x - camX, y - camY, (c) => Art.clockHands(c, timeOfDay));
                    if (b.kind === 5) at(x - camX, y - camY, (c) => Art.fountainWater(c, now / 1000));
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
            if (!onScreen(n.x, n.y)) return;
            // They turn to whoever comes close.
            const dx = self.x - n.x, dy = self.y - n.y;
            const dir = Math.hypot(dx, dy) > 90 || dy > Math.abs(dx) * 0.8 ? 'down' : dx < 0 ? 'left' : 'right';
            add(n.y + 12, () => {
                at(n.x - camX, n.y + 12 - camY, (c) => Art.human(c, Art.NPC_LOOKS[i % Art.NPC_LOOKS.length], { dir, idle: now / 1000 + i * 1.3 }));
            });
            names.push(() => drawLabel(n.name, n.x - camX, n.y - 41 - camY));
        });
        for (const a of animals.values()) {
            const v = viewPos(a, now), info = animalTypes.get(a.type);
            if (onScreen(v.x, v.y)) add(v.y + (info ? info.size : 20) / 2, () => drawAnimal(a, info, v, now));
        }
        for (const m of mobs.values()) {
            const v = viewPos(m, now), info = mobTypes.get(m.type);
            if (info && onScreen(v.x, v.y)) add(v.y + info.size / 2, () => drawMob(m, info, v, now));
        }
        for (const o of others.values()) {
            const v = viewPos(o, now);
            if (!onScreen(v.x, v.y)) continue;
            add(v.y + playerH / 2, () => (o.sleep ? drawSleeper(o, v, o.sleep, now) : drawPerson(o, v, o.vehicle, now, workAction(o.work, v, now))));
            const house = buildingAt(v.x, v.y);
            if (house && house !== room) continue; // under the roof
            const top = v.y - (o.vehicle ? 60 : 44) - camY;
            names.push(() => drawLabel(o.name, v.x - camX, top));
            speech.push(() => drawSpeech(o, v.x - camX, top - 12, now));
        }
        const action = swingAction(target, self, now);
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

    // guideTo says where the current job or goal wants the player to go.
    function guideTo() {
        const npc = (id) => { const n = npcs.find((x) => x.id === id); return n && [n.x, n.y]; };
        const near = (list) => list.sort((a, b) => Math.hypot(a[0] - me.x, a[1] - me.y) - Math.hypot(b[0] - me.x, b[1] - me.y))[0];
        const center = ([tx, ty]) => [tx * tileSize + 16, ty * tileSize + 16];
        if (job) {
            if (job.kind === 2) return center(job.spots[0]);
            if (job.spots) return near(job.spots.map(center));
            const item = { 4: 1, 5: 2 }[job.kind];
            return item && inventory.get(item) >= job.need ? npc(4) : null;
        }
        const house = buildings.find((b) => b.kind === 1 && b.zone === (myZone(3) || {}).id);
        switch (goal && goal.goal) {
            case 0: return npc(1);
            case 1: return boardSpot;
            case 2: return canSleep() && house ? [(house.tx + house.w / 2) * tileSize, (house.ty + house.h) * tileSize] : null;
            case 4: return near(zones.filter((z) => z.type === 2 && !z.owner).map((z) => center([z.gate_tx, z.gate_ty])));
        }
        return null;
    }

    // drawGuide points at it: an arrow over it, or one at the screen's edge.
    function drawGuide(self, now) {
        const g = guideTo();
        if (!g) return;
        const x = g[0] - camX, y = g[1] - camY, m = 40, low = VH * 0.84; // the hotbar is below that
        if (x > m && x < VW - m && y > m && y < low) {
            if (!job || !job.spots) at(x, y - 60 + Math.sin(now / 200) * 3, Art.arrowDown);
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
        const hint = farmHint();
        if (hint) return hint;
        if (canSleep() && playerHP < playerMaxHP / 2) return 'Z: dormir no chão (uma cama descansa bem mais)';
        const z = zoneAt(Math.floor(me.x / tileSize), Math.floor(me.y / tileSize));
        if (!z || z.owner || z.type !== 2 || myZone(2)) return '';
        if (!myName) return 'Para comprar uma fazenda, entre com uma conta';
        return playerMoney >= farmPrice ? 'B: comprar esta fazenda ($ ' + farmPrice + ')'
            : 'Esta fazenda custa $ ' + farmPrice + '. Você tem $ ' + playerMoney;
    }

    // farmHint returns a farming call-to-action for the tile under the
    // cursor (within reach), or null. Mirrors the server's interact gates:
    // grass/dirt → till (E); soil → plant the active seed (click); ripe
    // wheat → harvest (E).
    function farmHint() {
        if (!me) return null;
        const w = mouseWorld();
        if (!w) return null;
        const tx = Math.floor(w.x / tileSize);
        const ty = Math.floor(w.y / tileSize);
        const cx = tx * tileSize + tileSize / 2;
        const cy = ty * tileSize + tileSize / 2;
        const dx = cx - me.x, dy = cy - me.y;
        if (dx * dx + dy * dy > mineRangeSq) {
            const useful = [16, 18, 19, 32].includes(getTile(tx, ty)) || npcs.some((n) => Math.floor(n.x / tileSize) === tx && Math.floor(n.y / tileSize) === ty);
            return useful && dx * dx + dy * dy < mineRangeSq * 9 ? 'Chegue mais perto' : null;
        }
        // An NPC on the cursor tile → talk prompt.
        for (const n of npcs) {
            if (Math.floor(n.x / tileSize) === tx && Math.floor(n.y / tileSize) === ty) {
                return 'E: falar com ' + n.name;
            }
        }
        // A ready animal on the cursor tile → collect prompt (highest priority).
        for (const a of animals.values()) {
            if (Math.floor(a.x / tileSize) === tx && Math.floor(a.y / tileSize) === ty && a.ready) {
                return 'E: coletar';
            }
        }
        const t = getTile(tx, ty);
        if (t === 32) return 'E: ver os empregos';
        if (t === 18) return 'E: comprar e vender';
        if (job && job.kind === 3 && job.spots.some((s) => s[0] === tx && s[1] === ty)) return 'E: regar a horta';
        if (t === 16) return canSleep() ? 'E: dormir' : 'Dá para dormir das 18h às 6h';
        if (t === 19) {
            if (playerDebt) return 'E: pagar a dívida ($ ' + playerDebt + ')';
            return playerHP < playerMaxHP ? 'E: tratamento ($ 1 por ponto de energia)' : null;
        }
        if (t === 23 && !editBlocked(tx, ty)) return 'E: colher';
        if ((t === 21 || t === 22) && !editBlocked(tx, ty)) {
            return inventory.get(30) ? 'E: regar' : 'Está seca: precisa de um regador';
        }
        if (t === 20 && !editBlocked(tx, ty)) return 'Botão direito: plantar a semente escolhida';
        if ((t === 1 || t === 2) && !editBlocked(tx, ty)) return 'E: arar a terra';
        return null;
    }

    function render() {
        setLayer(zoom);
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, VW, VH);

        if (me) {
            // Camera: centered on the player, stopping at the map's edges.
            const now = performance.now();
            const self = viewPos(me, now);
            const follow = (p, view, world) => snap(view >= world ? (world - view) / 2
                : Math.max(0, Math.min(world - view, p - view / 2)));
            camX = follow(self.x, VW, worldW);
            camY = follow(self.y, VH, worldH);

            const target = hoverTarget();
            drawTerrain();
            drawWaterGlints(now);
            Sky.drawWarnings(ctx, camX, camY, now);
            drawTarget(target, now);
            drawStanding(self, target, now);
            drawProjectiles(now);
            if (!mySleep) drawMineProgress();

            const inView = (x, y) => x > camX - 260 && x < camX + VW + 260 && y > camY - 260 && y < camY + VH + 260;
            const lights = [];
            const light = (x, y, r, power) => { if (inView(x, y)) lights.push([x - camX, y - camY, r, power]); };
            if (Sky.darkness(timeOfDay) > 0) {
                light(self.x, self.y - 8, 150, 0.8);
                for (const o of others.values()) { const v = viewPos(o, now); light(v.x, v.y - 8, 120, 0.7); }
                // The city keeps its lamps on.
                for (const n of npcs) light(n.x, n.y - 24, 190, 0.85);
                for (const [x, y] of lamps) light(x, y, 170, 0.9);
                const room = buildingAt(self.x, self.y);
                for (const b of buildings) {
                    const z = canEnter(b) && zones.find((zz) => zz.id === b.zone);
                    if (z && z.owner && b !== room) light((b.tx + b.w / 2) * tileSize, (b.ty + b.h) * tileSize - 24, b.w * 19, 0.8);
                }
                if (room) light((room.tx + room.w / 2) * tileSize, (room.ty + room.h / 2) * tileSize, 260, 0.9);
            }
            Sky.draw(ctx, {
                x: camX, y: camY, w: VW, h: VH, tod: timeOfDay, now, lights,
                cold: groundKind(Math.floor(me.x / tileSize), Math.floor(me.y / tileSize)) === Art.SNOW,
                me: { x: self.x - camX, y: self.y - camY },
            });
            rainSound(Sky.wetness(now));
            if (mySleep) { ctx.fillStyle = 'rgba(14,12,40,0.45)'; ctx.fillRect(0, 0, VW, VH); }

            // Full-screen red flash when hurt. Stays under the HUD.
            if (performance.now() < playerHurtUntil) {
                ctx.fillStyle = 'rgba(255,0,0,0.18)';
                ctx.fillRect(0, 0, VW, VH);
            }

            drawGuide(self, now);

            setLayer(uiScale); // everything below is HUD

            UI.update({
                look: me.look, name: myName, level: playerLevel,
                hp: playerHP, maxHP: playerMaxHP,
                xp: ((playerXP % xpPerLevel) + xpPerLevel) % xpPerLevel, xpNeed: xpPerLevel,
                money: playerMoney, debt: playerDebt, sky, food, time: timeOfDay, cold: playerCold,
                goal, job, map: landMap, myName, me: self, others, guide: guideTo(),
                prompt: UI.menuOpen || UI.boardOpen || openChest || openShop || openDialogue ? '' : actionPrompt(),
                slots: placeableSlots, active: activeSlot,
                bag: inventory, cap: inventoryCap, sell: shopSell, recipes,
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
