(() => {
    'use strict';

    // --- DOM ---
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');
    const logEl = document.getElementById('log');

    // --- View: full-window canvas ---
    // The backing store matches physical pixels. The world is drawn at a whole
    // number of device pixels per world pixel (crisp pixel art); the HUD has
    // its own scale. setLayer switches between them: VW/VH are always the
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
        zoom = Math.max(1, Math.round(h / (TARGET_TILES_HIGH * 32)));
        uiScale = Math.max(1, Math.round(h / 400) / 2);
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
        line.textContent = '[' + new Date().toLocaleTimeString() + '] ' + msg;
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
        if (e.key === 'Enter') { openChat(); e.preventDefault(); return; }
        // Help screen: ? or F1 toggles the controls guide.
        if (e.key === '?' || e.key === 'F1') {
            toggleHelp();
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
            log('sys', audioMuted ? 'som desligado (J)' : 'som ligado (J)');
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
        // Crafting hotkeys: position in craftKeys ('c','v',...) maps to
        // the same-indexed recipe from welcome.recipes.
        const ci = craftKeys.indexOf(e.key.toLowerCase());
        if (ci >= 0 && ci < recipes.length) {
            tryCraft(recipes[ci].id);
            e.preventDefault();
            return;
        }
        // Consumable hotkey: H = use bandage (item id 6).
        if (e.key.toLowerCase() === 'h') {
            tryUse(6);
            e.preventDefault();
            return;
        }
        // Sell hotkey: K = sell the active hotbar slot's whole stack.
        if (e.key.toLowerCase() === 'k') {
            trySellActive();
            e.preventDefault();
            return;
        }
        // Claim hotkey: P = claim the (unowned) house you're standing in.
        if (e.key.toLowerCase() === 'p') {
            if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'claim' }));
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
        // Esc closes any open panel (chest, shop, dialogue, help).
        if (e.key === 'Escape' && (openChest || openShop || openDialogue || helpOpen)) {
            closeChestPanel();
            closeShopPanel();
            closeDialoguePanel();
            closeHelp();
            e.preventDefault();
            return;
        }
        // Interact hotkey: E = use the tile under the cursor (door/bed/chest/
        // market/NPC). With a panel open, E closes it (toggle).
        if (e.key.toLowerCase() === 'e') {
            if (openChest) closeChestPanel();
            else if (openShop) closeShopPanel();
            else if (openDialogue) closeDialoguePanel();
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
        if (e.button === 2) { updateMouse(e); tryPlace(); e.preventDefault(); }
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
    let myName = '';         // this player's account name ('' = guest)
    let shopBuy = [];        // [{item, price}] market catalog
    let shopSell = new Map(); // item -> sell price
    let activeSlot = 0;

    // Crafting: welcome.recipes, mapped position-wise to craftKeys.
    let recipes = [];        // [{id, inputs:[{item,count}], outputs:[{item,count}]}]
    // C/V/B refine matérias-primas; N/M/Z craftam ferramentas (tier madeira).
    // Craft hotkeys. Avoid b/m/h/k/p/e — those are dedicated action keys
    // (buy-farm, mount, heal, sell, claim, interact) and the craft check
    // runs first, so reusing them would shadow the actions.
    const craftKeys = ['c', 'v', 'r', 'n', 't', 'z', 'x', 'f', 'g', 'q', 'i', 'o', 'u'];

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

    function tryPlace() {
        const target = placeTarget();
        if (!target) return;
        if (ws.readyState !== WebSocket.OPEN) return;
        ws.send(JSON.stringify({
            t: 'place', tx: target.tx, ty: target.ty, item: target.item,
        }));
    }

    function canCraft(recipe) {
        for (const inp of recipe.inputs) {
            if ((inventory.get(inp.item) || 0) < inp.count) return false;
        }
        return true;
    }

    function tryCraft(rid) {
        if (ws.readyState !== WebSocket.OPEN) return;
        ws.send(JSON.stringify({ t: 'craft', rid }));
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
    function el(tag, cls, kids) {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        for (const k of (kids || [])) {
            n.appendChild(typeof k === 'string' ? document.createTextNode(k) : k);
        }
        return n;
    }

    function ensureChestPanel() {
        if (chestPanel) return chestPanel;
        chestCapEl = el('span');
        chestListEl = el('div', 'clist');
        invListEl = el('div', 'clist');
        const closeBtn = el('button', null, ['fechar (Esc)']);
        closeBtn.onclick = closeChestPanel;
        const head = el('div', 'chead', [el('span', null, ['Baú ', chestCapEl]), closeBtn]);
        const cols = el('div', 'ccols', [
            el('div', 'ccol', [el('div', 'ctitle', ['Baú']), chestListEl]),
            el('div', 'ccol', [el('div', 'ctitle', ['Você']), invListEl]),
        ]);
        const hint = el('div', 'chint', ['clique = mover pilha · shift+clique = 1']);
        const root = el('div', null, [el('div', 'cpanel', [head, cols, hint])]);
        root.id = 'chest';
        document.body.appendChild(root);
        chestPanel = root;
        return root;
    }

    function itemButton(id, count, onClick) {
        const sw = el('span', 'csw');
        sw.style.background = ITEM_COLOR[id] || '#fff';
        const b = el('button', 'citem', [sw, (ITEM_NAME[id] || ('item' + id)) + ' ×' + count]);
        b.onclick = onClick;
        return b;
    }

    function refreshChestPanel() {
        if (!openChest) return;
        const root = ensureChestPanel();
        root.style.display = 'flex';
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
        if (chestPanel) chestPanel.style.display = 'none';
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
        const closeBtn = el('button', null, ['fechar (Esc)']);
        closeBtn.onclick = closeShopPanel;
        const head = el('div', 'chead', [el('span', null, ['Mercado ', shopMoneyEl]), closeBtn]);
        const cols = el('div', 'ccols', [
            el('div', 'ccol', [el('div', 'ctitle', ['Comprar']), shopBuyEl]),
            el('div', 'ccol', [el('div', 'ctitle', ['Vender']), shopSellEl]),
        ]);
        const hint = el('div', 'chint', ['comprar = 1 · vender: clique = pilha, shift = 1']);
        const root = el('div', null, [el('div', 'cpanel', [head, cols, hint])]);
        root.id = 'chest'; // reuse chest panel styling
        document.body.appendChild(root);
        shopPanel = root;
        return root;
    }

    function priceButton(id, label, onClick) {
        const sw = el('span', 'csw');
        sw.style.background = ITEM_COLOR[id] || '#fff';
        const b = el('button', 'citem', [sw, label]);
        b.onclick = onClick;
        return b;
    }

    function refreshShopPanel() {
        if (!openShop) return;
        const root = ensureShopPanel();
        root.style.display = 'flex';
        shopMoneyEl.textContent = '($' + playerMoney + ')';
        shopBuyEl.replaceChildren();
        shopSellEl.replaceChildren();
        for (const entry of shopBuy) {
            const name = ITEM_NAME[entry.item] || ('item' + entry.item);
            const b = priceButton(entry.item, name + ' — $' + entry.price, () => shopTx(entry.item, 1, true));
            if (playerMoney < entry.price) b.classList.add('dim');
            shopBuyEl.appendChild(b);
        }
        let anySellable = false;
        for (const [id, count] of inventory.entries()) {
            if (count <= 0) continue;
            const name = ITEM_NAME[id] || ('item' + id);
            if (shopSell.has(id)) {
                anySellable = true;
                shopSellEl.appendChild(priceButton(id, name + ' ×' + count + ' — $' + shopSell.get(id),
                    (e) => shopTx(id, e.shiftKey ? 1 : count, false)));
            } else {
                // Mostra o item mas desabilitado, p/ o jogador entender que
                // aquele material não é vendável (em vez de simplesmente sumir).
                const b = priceButton(id, name + ' ×' + count + ' — não vendável', () => {});
                b.classList.add('dim');
                b.disabled = true;
                shopSellEl.appendChild(b);
            }
        }
        if (!anySellable && inventory.size === 0) {
            shopSellEl.appendChild(el('div', 'chint', ['inventário vazio — minere madeira/pedra para vender']));
        }
    }

    function closeShopPanel() {
        openShop = null;
        if (shopPanel) shopPanel.style.display = 'none';
    }

    function shopTx(item, count, buy) {
        if (!openShop || ws.readyState !== WebSocket.OPEN || count <= 0) return;
        ws.send(JSON.stringify({ t: 'shop_tx', item, count, buy }));
    }

    // --- NPC dialogue panel (M22) ---
    let npcs = [];           // [{id, name, x, y}] from welcome
    let openDialogue = null; // {name} of the NPC being talked to
    let dlgPanel = null, dlgNameEl, dlgBodyEl;

    function ensureDialoguePanel() {
        if (dlgPanel) return dlgPanel;
        dlgNameEl = el('span');
        dlgBodyEl = el('div', 'dlgbody');
        const closeBtn = el('button', null, ['fechar (Esc)']);
        closeBtn.onclick = closeDialoguePanel;
        const head = el('div', 'chead', [dlgNameEl, closeBtn]);
        const root = el('div', null, [el('div', 'cpanel', [head, dlgBodyEl])]);
        root.id = 'chest'; // reuse chest panel styling (overlay + cpanel)
        document.body.appendChild(root);
        dlgPanel = root;
        return root;
    }

    function showDialogue(name, lines) {
        sfx('talk');
        openDialogue = { name };
        const root = ensureDialoguePanel();
        root.style.display = 'flex';
        dlgNameEl.textContent = name;
        dlgBodyEl.replaceChildren();
        for (const line of (lines || [])) {
            dlgBodyEl.appendChild(el('p', 'dlgline', [line]));
        }
    }

    function closeDialoguePanel() {
        openDialogue = null;
        if (dlgPanel) dlgPanel.style.display = 'none';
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
        chatInput.placeholder = 'mensagem… (Enter envia, Esc cancela)';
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

    // --- Help screen (? / F1) ---
    // Static guide of every control + system, built once into a scrollable
    // DOM panel. Pure DOM (no innerHTML) so there's no injection surface.
    let helpOpen = false;
    let debugOpen = false; // F3
    let helpPanel = null;

    // Sections: [title, [[keys, description], ...]]. Keep in sync with the
    // keydown handler + recipe table.
    const HELP_SECTIONS = [
        ['Movimento', [
            ['W A S D  /  setas', 'andar pelo mundo'],
            ['M', 'montar/desmontar veículo (compre cavalo/moto/carro no mercado)'],
        ]],
        ['Ações com o mouse', [
            ['Segurar botão esq.', 'minerar o tile / atacar o mob sob o cursor'],
            ['Botão direito', 'colocar o item do slot ativo da hotbar'],
            ['1 – 9, 0 / roda do mouse', 'escolher o slot da hotbar (itens colocáveis)'],
        ]],
        ['Interagir — tecla E (no cursor, perto)', [
            ['Porta', 'abre/fecha'],
            ['Cama', 'define seu ponto de renascimento'],
            ['Baú', 'abre o armazenamento (clique move pilha, shift+clique = 1)'],
            ['Mercado', 'abre a loja (comprar/vender)'],
            ['Hospital', 'cura paga (moeda → HP)'],
            ['Grama/terra', 'arar → solo de plantio'],
            ['Trigo maduro', 'colher'],
            ['Animal pronto (!)', 'coletar ovo/leite'],
            ['NPC', 'conversar'],
        ]],
        ['Fazendas e casas', [
            ['P', 'reivindicar a casa onde você está (grátis, uma por jogador)'],
            ['B', 'comprar a fazenda onde você está ($100, uma por jogador)'],
            ['—', 'só o dono edita/planta/solta animais no próprio lote'],
        ]],
        ['Itens & sobrevivência', [
            ['H', 'usar bandagem (cura)'],
            ['K', 'vender a pilha do slot ativo da hotbar'],
            ['—', 'na NEVE sem Casaco de Frio você toma dano contínuo — leve um!'],
        ]],
        ['Social & sistema', [
            ['Enter', 'abrir o chat / enviar mensagem (Esc cancela)'],
            ['J', 'ligar/desligar o som'],
            ['?  ou  F1', 'abrir/fechar esta ajuda'],
            ['F3', 'mostrar/ocultar dados de depuração'],
            ['Esc', 'fechar painéis abertos'],
        ]],
        ['Craft — teclas (recursos → resultado)', [
            ['C', '3 madeira → 1 prancha'],
            ['V', '4 pedra → 1 tijolo'],
            ['R', '3 gel → 1 bandagem'],
            ['N / T / Z', 'picareta / machado / espada de madeira (2 prancha + 1 madeira)'],
            ['X', '4 prancha → 1 porta'],
            ['F', '2 prancha + 2 pelagem → 1 cama'],
            ['G', '8 prancha → 1 baú'],
            ['Q', '3 pele de yeti → 1 casaco de frio'],
            ['I / O', 'picareta / machado de pedra (3 pedra + 1 prancha)'],
            ['U', '2 pedra + 2 prancha → 1 espada de pedra'],
        ]],
        ['Dicas', [
            ['Economia', 'plante trigo e crie galinhas/vacas, venda no mercado'],
            ['Tiers', 'ferramentas de pedra mineram mais rápido + duram mais'],
            ['Durabilidade', 'ferramentas quebram com o uso — tenha reservas'],
            ['Noite', 'o mundo escurece e os mobs ficam mais perigosos'],
        ]],
    ];

    function ensureHelpPanel() {
        if (helpPanel) return helpPanel;
        const cols = el('div', 'hcols');
        for (const [title, rows] of HELP_SECTIONS) {
            const sec = el('div', 'hsec', [el('div', 'htitle', [title])]);
            for (const [keys, desc] of rows) {
                sec.appendChild(el('div', 'hrow', [
                    el('span', 'hkey', [keys]),
                    el('span', 'hdesc', [desc]),
                ]));
            }
            cols.appendChild(sec);
        }
        const closeBtn = el('button', null, ['fechar (Esc)']);
        closeBtn.onclick = closeHelp;
        const head = el('div', 'chead', [el('span', null, ['Myth&Craft — Ajuda']), closeBtn]);
        const root = el('div', null, [el('div', 'hpanel', [head, cols])]);
        root.id = 'help';
        document.body.appendChild(root);
        helpPanel = root;
        return root;
    }

    function openHelp() { ensureHelpPanel().style.display = 'flex'; helpOpen = true; }
    function closeHelp() { helpOpen = false; if (helpPanel) helpPanel.style.display = 'none'; }
    function toggleHelp() { helpOpen ? closeHelp() : openHelp(); }

    function colorFor(id) {
        let h = 0;
        for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
        return 'hsl(' + (h % 360) + ', 65%, 55%)';
    }

    function updateOthers(list) {
        const seen = new Set();
        const now = performance.now();
        for (const o of list) {
            seen.add(o.id);
            if (!others.has(o.id)) { log('sys', 'entra: ' + o.id); others.set(o.id, {}); }
            const rec = others.get(o.id);
            moveTo(rec, o.x, o.y, now);
            rec.vehicle = o.vehicle || 0;
        }
        for (const id of Array.from(others.keys())) {
            if (!seen.has(id)) {
                others.delete(id);
                log('sys', 'sai: ' + id);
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

    ws.addEventListener('open', () => log('sys', 'connected'));
    ws.addEventListener('close', (e) => log('sys', 'disconnected (code=' + e.code + ')'));
    ws.addEventListener('error', () => log('err', 'websocket error'));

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
                shopBuy = msg.shop_buy || [];
                shopSell = new Map((msg.shop_sell || []).map((s) => [s.item, s.price]));
                recipes = msg.recipes || [];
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
                me = { id: msg.id, x: msg.x, y: msg.y };
                log('sys', 'welcome id=' + msg.id + (myName ? ' (' + myName + ')' : ' (convidado)'));
                startTick();
                break;

            case 'chunk':
                chunks.set(chunkKey(msg.cx, msg.cy), Uint16Array.from(msg.tiles));
                break;

            case 'chunk_delta': {
                const c = chunks.get(chunkKey(msg.cx, msg.cy));
                if (c) c[msg.ly * chunkSize + msg.lx] = msg.tile;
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
                // HP tracking + hit flash.
                if (typeof msg.hp === 'number') {
                    if (msg.hp < playerHP) { playerHurtUntil = performance.now() + 180; sfx('hurt'); }
                    playerHPPrev = playerHP;
                    playerHP = msg.hp;
                }
                if (typeof msg.max_hp === 'number') playerMaxHP = msg.max_hp;
                if (typeof msg.attack_dmg === 'number') playerAttackDmg = msg.attack_dmg;
                playerCold = !!msg.cold;
                // Mount (M21): the server ships our effective speed so client
                // prediction matches while mounted; vehicle drives the render.
                if (typeof msg.speed === 'number' && msg.speed > 0) speed = msg.speed;
                myVehicle = msg.vehicle || 0;
                if (typeof msg.tod === 'number') timeOfDay = msg.tod;
                // Progression: detect level-up for a user-visible log line.
                if (typeof msg.level === 'number' && msg.level > playerLevel) {
                    log('sys', 'subiu pro Lv ' + msg.level + ' — +' + ((msg.level - playerLevel) * 10) + ' HP máx, +' + (msg.level - playerLevel) + ' dano');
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

            case 'npc_dialogue':
                showDialogue(msg.name, msg.lines);
                break;

            case 'sys_msg':
                log('sys', msg.text);
                sfx('breaktool');
                break;

            case 'chat_msg':
                log('chat', msg.from + ': ' + msg.text);
                break;

            case 'zone_update': {
                const z = zones.find((zz) => zz.id === msg.id);
                if (z) z.owner = msg.owner;
                if (msg.owner === myName) log('sys', (z && z.type === 2 ? 'esta fazenda' : 'esta casa') + ' agora é sua');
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
    const TILE_COLOR = {
        0:  '#111',
        1:  '#3a5d2a',
        2:  '#5b3e24',
        3:  '#c9b072',
        4:  '#7a7a7a',
        5:  '#2a5e9a',
        10: '#1f3516',
        11: '#555',
        12: '#333',
        13: '#8b6a3a',
        14: '#7a4a1f', // door closed
        15: '#5a3a18', // door open (frame)
        16: '#b04a5a', // bed
        17: '#9c6b2f', // chest
        18: '#b5532e', // market stall
        19: '#e8e8ec', // hospital
        20: '#6b4423', // tilled soil
        21: '#7faa4a', // wheat sprout
        22: '#bcc24a', // wheat growing
        23: '#e3c34d', // wheat ripe
        24: '#dde7ef', // snow
        25: '#3a4632', // swamp
    };

    const ITEM_NAME = {
        1: 'madeira', 2: 'pedra', 3: 'tijolo', 4: 'prancha',
        5: 'gel', 6: 'bandagem',
        7: 'pelagem', 8: 'osso', 9: 'coração ogro',
        10: 'picareta', 11: 'machado', 12: 'espada',
        13: 'porta', 14: 'cama', 15: 'baú',
        16: 'semente trigo', 17: 'trigo',
        18: 'galinha', 19: 'vaca', 20: 'ovo', 21: 'leite',
        22: 'casaco de frio', 23: 'pele de yeti',
        24: 'cavalo', 25: 'moto', 26: 'carro',
        27: 'picareta de pedra', 28: 'machado de pedra', 29: 'espada de pedra',
    };
    // Cores simples pros itens que não têm tile equivalente (loot, consumíveis).
    const ITEM_COLOR = {
        1: '#8b6a3a', 2: '#8a8a8a', 3: '#c76a4c', 4: '#c4a066',
        5: '#6ecb6e', 6: '#e0e0e0',
        7: '#9c7a4a', 8: '#e8e4d2', 9: '#c0324a',
        10: '#b8b4a0', 11: '#a09060', 12: '#d0d4e0',
        13: '#7a4a1f', 14: '#b04a5a', 15: '#9c6b2f',
        16: '#caa84a', 17: '#e3c34d',
        18: '#e8e8e8', 19: '#c8a878', 20: '#f0e4c0', 21: '#f4f4f0',
        22: '#4a6a9a', 23: '#dde8f0',
        24: '#8a5a2a', 25: '#444a55', 26: '#b03030',
        27: '#9a9a9a', 28: '#8a8a7a', 29: '#aab0b8',
    };
    // Mob visuals — keyed by mob type id from welcome.mob_types. body is
    // the fill, trim the outline. Ogre is larger and darker to read as
    // a boss even at a glance.
    const MOB_STYLE = {
        1: { body: '#4ea84e', trim: '#223' }, // slime
        2: { body: '#b08060', trim: '#332015' }, // wolf
        3: { body: '#d8d4c0', trim: '#22201a' }, // skeleton
        4: { body: '#7a3a4a', trim: '#1a0a10' }, // ogre
        5: { body: '#dde8f0', trim: '#7a8a99' }, // yeti (snow)
        6: { body: '#5a2030', trim: '#1a0008' }, // vampire (swamp)
        7: { body: '#aab8c8', trim: '#5566aa' }, // ghost (swamp)
    };

    // Ground tiles that get a procedural speckle texture (M24): a few
    // darker dots placed deterministically from the world-tile coords, so
    // the texture is stable in world space (doesn't shimmer as the camera
    // pans). Gives the flat fills a tileset-like grain.
    const TEXTURED_TILE = new Set([1, 2, 3, 4, 5, 24, 25]);

    function tileSpeckle(t, sx, sy, tx, ty) {
        if (tx === undefined || !TEXTURED_TILE.has(t)) return;
        // Deterministic per-tile RNG (xorshift on a coord hash).
        let h = ((tx * 73856093) ^ (ty * 19349663) ^ (t * 83492791)) >>> 0;
        const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; };
        const dots = t === 5 ? 2 : 5; // water calmer, ground grainier
        ctx.fillStyle = 'rgba(0,0,0,0.10)';
        for (let i = 0; i < dots; i++) {
            const dx = Math.floor(rnd() * (tileSize - 3));
            const dy = Math.floor(rnd() * (tileSize - 3));
            ctx.fillRect(sx + dx, sy + dy, 2, 2);
        }
        // One lighter fleck for a bit of sparkle.
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.fillRect(sx + Math.floor(rnd() * (tileSize - 2)), sy + Math.floor(rnd() * (tileSize - 2)), 2, 2);
    }

    // --- Sprites (opcional, zero-dep) ---
    // Carrega PNGs de /assets/. Se um atlas existe, é usado; senão TODO draw
    // cai no desenho procedural (formas). Cada célula do atlas é SPRITE_CELL
    // px (32) numa grade de `cols` colunas — índice = linha*cols + coluna.
    // Os mapas ID→índice abaixo DEVEM bater com a grade dos prompts em
    // docs/sprite-prompts.md.
    const SPRITE_CELL = 32;
    const atlases = {}; // name -> { img, cols }

    function loadAtlas(name, src, cols) {
        const img = new Image();
        img.src = '/assets/' + src; // carga direta, sem build step
        atlases[name] = { img, cols };
    }
    // Descomente / mantenha conforme você for dropando os PNGs em web/assets/.
    loadAtlas('tiles', 'tiles.png', 6);
    loadAtlas('mobs', 'mobs.png', 7);
    loadAtlas('animals', 'animals.png', 2);
    loadAtlas('entities', 'entities.png', 4);
    loadAtlas('items', 'items.png', 6);

    // blitSprite desenha a célula `index` de um atlas na caixa (dx,dy,dw,dh).
    // Retorna true se desenhou; false se o atlas não carregou (→ fallback).
    function blitSprite(name, index, dx, dy, dw, dh) {
        const a = atlases[name];
        if (index === undefined || !a || !a.img.complete || a.img.naturalWidth === 0) return false;
        const col = index % a.cols;
        const row = (index / a.cols) | 0;
        ctx.imageSmoothingEnabled = false; // pixel art não borra
        ctx.drawImage(a.img, col * SPRITE_CELL, row * SPRITE_CELL, SPRITE_CELL, SPRITE_CELL,
            snap(dx), snap(dy), dw, dh);
        return true;
    }

    // blitActor desenha uma criatura em pelo menos uma célula inteira (32 px),
    // com os pés na base da hitbox. A hitbox pode ser menor que o desenho;
    // encolher o sprite até ela borraria a pixel art. `lit` clareia (dano).
    function blitActor(name, index, x, y, hitbox, lit) {
        const s = Math.max(SPRITE_CELL, hitbox);
        if (lit) ctx.filter = 'brightness(1.8)';
        const ok = blitSprite(name, index, x - s / 2, y + hitbox / 2 - s, s, s);
        if (lit) ctx.filter = 'none';
        return ok;
    }

    // ID estável → índice de célula no atlas. Mantenha em sync com os prompts.
    const TILE_SPRITE = {
        1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 24: 5,
        25: 6, 10: 7, 11: 8, 12: 9, 13: 10, 20: 11,
        21: 12, 22: 13, 23: 14, 14: 15, 15: 16, 16: 17,
        17: 18, 18: 19, 19: 20,
    };
    const MOB_SPRITE = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6 };
    const ANIMAL_SPRITE = { 1: 0, 2: 1 };
    const PLAYER_SPRITE = 0, NPC_SPRITE = 1; // atlas 'entities'
    // Itens: índice = ItemID - 1 (ordem contígua 1..29).
    function itemSpriteIndex(id) { return id >= 1 && id <= 29 ? id - 1 : undefined; }

    function drawTile(t, sx, sy, tx, ty) {
        if (t === -1) {
            ctx.fillStyle = '#000';
            ctx.fillRect(sx, sy, tileSize, tileSize);
            return;
        }
        // Sprite primeiro; se o atlas não carregou, cai no procedural abaixo.
        if (blitSprite('tiles', TILE_SPRITE[t], sx, sy, tileSize, tileSize)) return;
        if (t === 10 || t === 11) {
            ctx.fillStyle = TILE_COLOR[1];
            ctx.fillRect(sx, sy, tileSize, tileSize);
            ctx.fillStyle = TILE_COLOR[t];
            if (t === 10) {
                ctx.beginPath();
                ctx.arc(sx + tileSize / 2, sy + tileSize / 2, tileSize * 0.42, 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.fillRect(sx + 4, sy + 6, tileSize - 8, tileSize - 12);
            }
            return;
        }
        // Hospital (M16.5): white building + red cross.
        if (t === 19) {
            ctx.fillStyle = TILE_COLOR[1];
            ctx.fillRect(sx, sy, tileSize, tileSize);
            ctx.fillStyle = TILE_COLOR[19];
            ctx.fillRect(sx + 3, sy + 3, tileSize - 6, tileSize - 6);
            ctx.fillStyle = '#d23b3b';
            const m = tileSize / 2;
            ctx.fillRect(sx + m - 2, sy + 6, 4, tileSize - 12);   // vertical bar
            ctx.fillRect(sx + 6, sy + m - 2, tileSize - 12, 4);   // horizontal bar
            return;
        }
        // Market stall (M16): grass base + striped awning + counter.
        if (t === 18) {
            ctx.fillStyle = TILE_COLOR[1];
            ctx.fillRect(sx, sy, tileSize, tileSize);
            ctx.fillStyle = '#8a4020';
            ctx.fillRect(sx + 3, sy + tileSize - 12, tileSize - 6, 9); // counter
            ctx.fillStyle = TILE_COLOR[18];
            ctx.fillRect(sx + 2, sy + 3, tileSize - 4, 8); // awning
            ctx.fillStyle = '#e8d8c0';
            for (let i = 0; i < tileSize - 4; i += 8) ctx.fillRect(sx + 2 + i, sy + 3, 4, 8); // stripes
            return;
        }
        // Farming (M18): tilled soil + wheat stages. Soil is a brown plot
        // with furrow lines; crops draw stalks over soil that grow taller
        // and golden as they ripen.
        if (t === 20 || t === 21 || t === 22 || t === 23) {
            ctx.fillStyle = TILE_COLOR[20];
            ctx.fillRect(sx, sy, tileSize, tileSize);
            ctx.strokeStyle = 'rgba(0,0,0,0.25)';
            ctx.lineWidth = 1;
            for (let fy = 6; fy < tileSize; fy += 6) {
                ctx.beginPath();
                ctx.moveTo(sx + 2, sy + fy);
                ctx.lineTo(sx + tileSize - 2, sy + fy);
                ctx.stroke();
            }
            if (t !== 20) {
                // Stalk height + color scale with stage (21→23).
                const stage = t - 20; // 1..3
                const h = Math.round((tileSize - 8) * (0.35 + 0.22 * stage));
                ctx.strokeStyle = TILE_COLOR[t];
                ctx.lineWidth = 2;
                for (const ox of [-6, 0, 6]) {
                    const bx = sx + tileSize / 2 + ox;
                    const by = sy + tileSize - 3;
                    ctx.beginPath();
                    ctx.moveTo(bx, by);
                    ctx.lineTo(bx, by - h);
                    ctx.stroke();
                }
                if (t === 23) { // ripe: golden heads on top of stalks
                    ctx.fillStyle = '#f4d860';
                    for (const ox of [-6, 0, 6]) {
                        const bx = sx + tileSize / 2 + ox;
                        ctx.beginPath();
                        ctx.arc(bx, sy + tileSize - 3 - h, 2.5, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            }
            return;
        }
        // Animal ghost tiles (M19, render-only IDs 90/91): hotbar + placement
        // ghost icons for livestock items. Never appear as real map tiles.
        if (t === 90 || t === 91) {
            ctx.fillStyle = TILE_COLOR[1];
            ctx.fillRect(sx, sy, tileSize, tileSize);
            const cx = sx + tileSize / 2, cy = sy + tileSize / 2;
            ctx.fillStyle = t === 90 ? '#e8e8e8' : '#c8a878';
            ctx.beginPath();
            ctx.arc(cx, cy + 1, tileSize * 0.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = t === 90 ? '#e0a030' : '#5a4030'; // beak / snout
            ctx.fillRect(cx - 2, cy - tileSize * 0.32, 4, 4);
            return;
        }
        // Structures (M12/M12.5): grass base + a glyph so they read distinctly.
        if (t === 14 || t === 15 || t === 16 || t === 17) {
            ctx.fillStyle = TILE_COLOR[1];
            ctx.fillRect(sx, sy, tileSize, tileSize);
            if (t === 14) { // closed door: full leaf + handle
                ctx.fillStyle = TILE_COLOR[14];
                ctx.fillRect(sx + 5, sy + 2, tileSize - 10, tileSize - 4);
                ctx.fillStyle = '#e0c060';
                ctx.fillRect(sx + tileSize - 11, sy + tileSize / 2 - 2, 3, 4);
            } else if (t === 15) { // open door: thin frame on one side
                ctx.fillStyle = TILE_COLOR[15];
                ctx.fillRect(sx + 4, sy + 2, 4, tileSize - 4);
            } else if (t === 16) { // bed: frame + pillow
                ctx.fillStyle = TILE_COLOR[16];
                ctx.fillRect(sx + 4, sy + 5, tileSize - 8, tileSize - 10);
                ctx.fillStyle = '#f0f0f0';
                ctx.fillRect(sx + 6, sy + 7, tileSize - 12, 6);
            } else { // chest: box + lid band + latch
                ctx.fillStyle = TILE_COLOR[17];
                ctx.fillRect(sx + 4, sy + 6, tileSize - 8, tileSize - 11);
                ctx.fillStyle = '#6e4a1c';
                ctx.fillRect(sx + 4, sy + 6, tileSize - 8, 5);
                ctx.fillStyle = '#e0c060';
                ctx.fillRect(sx + tileSize / 2 - 2, sy + 9, 4, 4);
            }
            return;
        }
        ctx.fillStyle = TILE_COLOR[t] || '#111';
        ctx.fillRect(sx, sy, tileSize, tileSize);
        tileSpeckle(t, sx, sy, tx, ty);
    }

    function drawLabel(text, sx, sy) {
        const w = text.length * 6 + 8;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(Math.round(sx - w / 2), Math.round(sy - 14), w, 13);
        ctx.fillStyle = '#fff';
        ctx.font = '10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(text, sx, sy - 4);
    }

    // Vehicle colors keyed by type id (M21): horse, moto, car.
    const VEHICLE_COLOR = { 1: '#8a5a2a', 2: '#444a55', 3: '#b03030' };

    function drawPlayer(sx, sy, color, id, self, vehicle) {
        const px = Math.round(sx - playerW / 2);
        const py = Math.round(sy - playerH / 2);
        // Mount: a colored platform with two wheels under the rider, so a
        // mounted player reads as larger + faster at a glance.
        if (vehicle) {
            ctx.fillStyle = VEHICLE_COLOR[vehicle] || '#666';
            const vw = playerW + 10, vh = 8;
            const vx = Math.round(sx - vw / 2), vy = py + playerH - 2;
            ctx.fillRect(vx, vy, vw, vh);
            ctx.fillStyle = '#1a1a1a';
            ctx.beginPath();
            ctx.arc(vx + 4, vy + vh, 3, 0, Math.PI * 2);
            ctx.arc(vx + vw - 4, vy + vh, 3, 0, Math.PI * 2);
            ctx.fill();
        }
        // Sprite do player (caixa 32px centrada), senão retângulo procedural.
        if (!blitSprite('entities', PLAYER_SPRITE, sx - 16, sy - 16, 32, 32)) {
            ctx.fillStyle = color;
            ctx.fillRect(px, py, playerW, playerH);
            ctx.strokeStyle = self ? '#08a' : '#000';
            ctx.strokeRect(px + 0.5, py + 0.5, playerW - 1, playerH - 1);
        }
        drawLabel(id, sx, py);
    }

    // drawGround renders every visible ground item as a small coloured
    // diamond with a count badge. Gentle bounce gives them enough
    // motion to stand out against the tile grid.
    function drawGround() {
        const now = performance.now() / 1000;
        for (const [id, g] of ground) {
            const sx = g.x - camX;
            const sy = g.y - camY + Math.sin(now * 3 + id) * 2;
            const color = ITEM_COLOR[g.item] || '#fff';
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            ctx.beginPath();
            ctx.ellipse(sx, sy + 6, 8, 2.5, 0, 0, Math.PI * 2);
            ctx.fill();
            // Ícone do item (20px) do atlas, senão losango colorido.
            if (!blitSprite('items', itemSpriteIndex(g.item), sx - 10, sy - 10, 20, 20)) {
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.moveTo(sx, sy - 7);
                ctx.lineTo(sx + 6, sy);
                ctx.lineTo(sx, sy + 7);
                ctx.lineTo(sx - 6, sy);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#111';
                ctx.stroke();
            }
            if (g.count > 1) {
                ctx.fillStyle = '#fff';
                ctx.font = '10px ui-monospace, monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'alphabetic';
                ctx.fillText('×' + g.count, sx, sy - 10);
            }
        }
    }

    // drawAnimals renders passive livestock (M19): a rounded body with a
    // beak/snout, and a bobbing "!" bubble when produce is ready to collect.
    function drawAnimals() {
        const now = performance.now();
        for (const a of animals.values()) {
            const info = animalTypes.get(a.type);
            const size = info ? info.size : 20;
            const v = viewPos(a, now);
            const sx = v.x - camX;
            const sy = v.y - camY;
            const r = size / 2;
            if (!blitActor('animals', ANIMAL_SPRITE[a.type], sx, sy + 2, size, false)) {
                ctx.fillStyle = a.type === 1 ? '#ececec' : '#c8a878'; // chicken / cow
                ctx.beginPath();
                ctx.arc(sx, sy + 2, r, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#3a2c1c';
                ctx.stroke();
                ctx.fillStyle = a.type === 1 ? '#e0a030' : '#5a4030';
                ctx.fillRect(sx - 2, sy + 2 - r - 1, 4, 4); // beak/snout nub on top
            }
            if (a.ready) {
                const bob = Math.sin(now / 200) * 2;
                ctx.fillStyle = '#ffe14d';
                ctx.font = 'bold 14px ui-monospace, monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'alphabetic';
                ctx.fillText('!', sx, sy + r - SPRITE_CELL - 2 + bob);
            }
        }
    }

    // drawNPCs renders town inhabitants (M22): a robed figure with the name
    // always shown above. Static positions came in welcome.
    function drawNPCs() {
        for (const n of npcs) {
            const sx = n.x - camX, sy = n.y - camY;
            if (sx < -40 || sx > VW + 40 || sy < -40 || sy > VH + 40) continue;
            // Sprite, senão figura robada procedural.
            if (!blitSprite('entities', NPC_SPRITE, sx - 16, sy - 16, 32, 32)) {
                ctx.fillStyle = '#6a5acd';
                ctx.beginPath();
                ctx.moveTo(sx - 8, sy + 10);
                ctx.lineTo(sx + 8, sy + 10);
                ctx.lineTo(sx + 5, sy - 4);
                ctx.lineTo(sx - 5, sy - 4);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = '#e8c49a';
                ctx.beginPath();
                ctx.arc(sx, sy - 7, 4, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#2a2050';
                ctx.stroke();
            }
            drawLabel(n.name, sx, sy - 12);
        }
    }

    // drawMobs renders all visible mobs as coloured circles with a
    // floating HP bar + hit-flash overlay when they recently took damage.
    // Body + trim come from MOB_STYLE keyed by mob type.
    function drawMobs() {
        const now = performance.now();
        for (const m of mobs.values()) {
            const info = mobTypes.get(m.type);
            if (!info) continue;
            const style = MOB_STYLE[m.type] || { body: '#4ea84e', trim: '#223' };
            const v = viewPos(m, now);
            const sx = v.x - camX;
            const sy = v.y - camY;
            const r = info.size / 2;
            // Sprite (com flash de dano), senão círculo procedural.
            if (!blitActor('mobs', MOB_SPRITE[m.type], sx, sy + 2, info.size, m.flashUntil > now)) {
                ctx.fillStyle = m.flashUntil > now ? '#ffecec' : style.body;
                ctx.beginPath();
                ctx.arc(sx, sy + 2, r, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = style.trim;
                ctx.stroke();
            }
            // HP bar (only if damaged).
            if (m.hp < info.max_hp) {
                const bw = info.size;
                const bh = 3;
                const bx = sx - bw / 2;
                const by = sy + r - Math.max(SPRITE_CELL, info.size) - 4;
                ctx.fillStyle = 'rgba(0,0,0,0.6)';
                ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
                ctx.fillStyle = '#c44';
                ctx.fillRect(bx, by, bw * (m.hp / info.max_hp), bh);
            }
        }
    }

    // drawProjectiles renders arrows/bolts as short dashes aligned with
    // their last known velocity. Velocity isn't on the wire, so we
    // approximate direction from movement between ticks; falling back to
    // a dot when no history exists yet.
    function drawProjectiles() {
        const now = performance.now();
        for (const p of projectiles.values()) {
            const v = viewPos(p, now);
            const sx = v.x - camX;
            const sy = v.y - camY;
            let dx = 0, dy = 0;
            if (p.prevX !== undefined) { dx = p.x - p.prevX; dy = p.y - p.prevY; }
            const len = Math.hypot(dx, dy);
            if (len > 0.01) {
                const ux = dx / len, uy = dy / len;
                ctx.strokeStyle = '#eee';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(sx - ux * 5, sy - uy * 5);
                ctx.lineTo(sx + ux * 5, sy + uy * 5);
                ctx.stroke();
                ctx.lineWidth = 1;
            } else {
                ctx.fillStyle = '#eee';
                ctx.fillRect(sx - 2, sy - 2, 4, 4);
            }
        }
    }

    // drawHP renders the player's HP bar in the lower-left HUD. Pulses
    // red briefly when HP drops.
    function drawHP() {
        const hurt = performance.now() < playerHurtUntil;
        const w = 160, h = 14;
        const x = 8;
        const y = VH - 22 - 22 - 2 - 30 - 4 - 20 - 4 - h - 4;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
        const pct = Math.max(0, playerHP / playerMaxHP);
        ctx.fillStyle = hurt ? '#ff6060' : '#4cc24c';
        ctx.fillRect(x, y, w * pct, h);
        ctx.fillStyle = '#111';
        ctx.strokeStyle = '#111';
        ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
        ctx.fillStyle = '#fff';
        ctx.font = '10px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('HP ' + playerHP + '/' + playerMaxHP, x + 4, y + h - 3);
    }

    // drawXP renders a slim XP-progress bar just above the HP bar, with
    // the current level + atk damage as a side label. XP shown as
    // "progress into this level" (xp % xpPerLevel), since every level
    // costs the same XP in the current design.
    function drawXP() {
        const w = 160, h = 8;
        const x = 8;
        const y = VH - 22 - 22 - 2 - 30 - 4 - 20 - 4 - 14 - 4 - h - 4;
        const xpInto = ((playerXP % xpPerLevel) + xpPerLevel) % xpPerLevel;
        const pct = Math.max(0, Math.min(1, xpInto / xpPerLevel));
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
        ctx.fillStyle = '#d9b642';
        ctx.fillRect(x, y, w * pct, h);
        ctx.strokeStyle = '#111';
        ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
        ctx.fillStyle = '#fff';
        ctx.font = '10px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(
            'Lv ' + playerLevel + '  ' + xpInto + '/' + xpPerLevel + ' XP  atk ' + playerAttackDmg,
            x + w + 6, y + h - 1
        );
        // Money, in gold, right after the stats line.
        const statsW = ctx.measureText(
            'Lv ' + playerLevel + '  ' + xpInto + '/' + xpPerLevel + ' XP  atk ' + playerAttackDmg).width;
        ctx.fillStyle = '#f2c84b';
        ctx.fillText('$' + playerMoney, x + w + 6 + statsW + 12, y + h - 1);
    }

    // drawZones tints + outlines authored regions so players can see the
    // protected town (and later farm plots). Drawn over terrain, under
    // entities. Safe = green, farm = amber.
    function drawZones() {
        for (const z of zones) {
            const sx = z.min_tx * tileSize - camX;
            const sy = z.min_ty * tileSize - camY;
            const w = (z.max_tx - z.min_tx + 1) * tileSize;
            const h = (z.max_ty - z.min_ty + 1) * tileSize;
            if (sx > VW || sy > VH || sx + w < 0 || sy + h < 0) continue;
            // Color: safe = green, mine = green, someone else's = red,
            // unowned house/farm = amber.
            let rgb;
            if (z.type === 1) rgb = '120,220,150';
            else if (z.owner && z.owner === myName) rgb = '120,220,150';
            else if (z.owner) rgb = '230,90,90';
            else rgb = '240,200,75';
            ctx.fillStyle = 'rgba(' + rgb + ',0.07)';
            ctx.fillRect(sx, sy, w, h);
            ctx.strokeStyle = 'rgba(' + rgb + ',0.55)';
            ctx.lineWidth = 2;
            ctx.setLineDash([8, 6]);
            ctx.strokeRect(sx + 1, sy + 1, w - 2, h - 2);
            ctx.setLineDash([]);
            ctx.lineWidth = 1;
        }
    }

    // Farm purchase price, mirrors server FarmPrice (M17).
    const FARM_PRICE = 100;

    // drawZonePrompt shows a centered call-to-action. Farming hints (based
    // on the tile under the cursor) take priority — till/plant/harvest are
    // cursor actions; otherwise it falls back to the ownable-plot prompt
    // (claim house with P / buy farm with B) for the tile the player stands on.
    function drawZonePrompt() {
        if (!me) return;
        let msg = farmHint();
        if (!msg) {
            const tx = Math.floor(me.x / tileSize);
            const ty = Math.floor(me.y / tileSize);
            const z = zoneAt(tx, ty);
            if (!z || z.owner) return;
            if (z.type === 3) msg = 'Pressione P para reivindicar esta casa';
            else if (z.type === 2) msg = 'Pressione B para comprar esta fazenda ($' + FARM_PRICE + ')';
        }
        if (!msg) return;
        ctx.font = '13px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        const w = ctx.measureText(msg).width + 20;
        const x = VW / 2;
        const y = VH - 150; // clear of the craft bar, hotbar and HP/XP bars
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(x - w / 2, y - 16, w, 22);
        ctx.fillStyle = '#fd8';
        ctx.fillText(msg, x, y);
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
        if (dx * dx + dy * dy > mineRangeSq) return null;
        // An NPC on the cursor tile → talk prompt.
        for (const n of npcs) {
            if (Math.floor(n.x / tileSize) === tx && Math.floor(n.y / tileSize) === ty) {
                return 'Pressione E para falar com ' + n.name;
            }
        }
        // A ready animal on the cursor tile → collect prompt (highest priority).
        for (const a of animals.values()) {
            if (Math.floor(a.x / tileSize) === tx && Math.floor(a.y / tileSize) === ty && a.ready) {
                return 'Pressione E para coletar';
            }
        }
        const t = getTile(tx, ty);
        if (t === 23 && !editBlocked(tx, ty)) return 'Pressione E para colher';
        if (t === 20 && !editBlocked(tx, ty)) return 'Selecione semente e use o botão direito para plantar';
        if ((t === 1 || t === 2) && !editBlocked(tx, ty)) return 'Pressione E para arar';
        return null;
    }

    function drawMineOverlay() {
        // Mine/attack highlight takes priority — if the cursor is on a
        // mineable tile or an attackable mob, skip the place ghost.
        const target = hoverTarget();
        if (target) {
            const sx = target.tx * tileSize - camX;
            const sy = target.ty * tileSize - camY;
            // Red for mob, orange for mine, white otherwise.
            const active = mouseHeld;
            if (target.kind === 'mob') {
                ctx.strokeStyle = active ? '#f66' : 'rgba(255,120,120,0.7)';
            } else {
                ctx.strokeStyle = active ? '#fc8' : 'rgba(255,255,255,0.55)';
            }
            ctx.lineWidth = 2;
            ctx.strokeRect(sx + 1, sy + 1, tileSize - 2, tileSize - 2);
            ctx.lineWidth = 1;
        } else {
            // Ghost preview for placement on an empty non-solid tile.
            const pt = placeTarget();
            if (pt) {
                const sx = pt.tx * tileSize - camX;
                const sy = pt.ty * tileSize - camY;
                ctx.save();
                ctx.globalAlpha = 0.45;
                drawTile(pt.tile, sx, sy);
                ctx.restore();
                ctx.strokeStyle = 'rgba(180,230,255,0.8)';
                ctx.lineWidth = 2;
                ctx.strokeRect(sx + 1, sy + 1, tileSize - 2, tileSize - 2);
                ctx.lineWidth = 1;
            }
        }

        // Progress bar on the tile we're currently mining (predicted).
        if (predictedMine) {
            const sx = predictedMine.tx * tileSize - camX;
            const sy = predictedMine.ty * tileSize - camY;
            const pct = Math.min(predictedMine.damage / predictedMine.hp, 1);
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            ctx.fillRect(sx + 2, sy + tileSize - 7, tileSize - 4, 5);
            ctx.fillStyle = '#fc8';
            ctx.fillRect(sx + 3, sy + tileSize - 6, (tileSize - 6) * pct, 3);
        }
    }

    function drawCraftBar() {
        if (recipes.length === 0) return;
        const h = 20;
        // Above the hotbar (which sits at VH - 22 - 22 - 2 - 30 - 4).
        const y0 = VH - 22 - 22 - 2 - 30 - 4 - h - 4;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(0, y0, VW, h);
        ctx.font = '11px ui-monospace, monospace';
        ctx.textBaseline = 'alphabetic';
        ctx.textAlign = 'left';
        // Measure each label, then center the row.
        const labels = recipes.map((r, i) => {
            const key = (craftKeys[i] || '?').toUpperCase();
            const ins = r.inputs.map(x => x.count + ' ' + (ITEM_NAME[x.item] || 'item' + x.item)).join(' + ');
            const outs = r.outputs.map(x => x.count + ' ' + (ITEM_NAME[x.item] || 'item' + x.item)).join(' + ');
            return '[' + key + '] ' + ins + ' → ' + outs;
        });
        const widths = labels.map(l => ctx.measureText(l).width);
        const gap = 20;
        const total = widths.reduce((a, b) => a + b, 0) + gap * (labels.length - 1);
        let x = Math.max(8, Math.floor((VW - total) / 2));
        for (let i = 0; i < recipes.length; i++) {
            ctx.fillStyle = canCraft(recipes[i]) ? '#8dd58d' : '#666';
            ctx.fillText(labels[i], x, y0 + 14);
            x += widths[i] + gap;
        }
    }

    function drawHotbar() {
        if (placeableSlots.length === 0) return;
        const slotSize = 30;
        const gap = 4;
        const totalW = placeableSlots.length * slotSize + (placeableSlots.length - 1) * gap;
        const x0 = Math.floor((VW - totalW) / 2);
        const y0 = VH - 22 - 22 - 2 - slotSize - 4;
        for (let i = 0; i < placeableSlots.length; i++) {
            const slot = placeableSlots[i];
            const sx = x0 + i * (slotSize + gap);
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(sx, y0, slotSize, slotSize);
            // Tile icon.
            drawTile(slot.tile, sx, y0);
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            ctx.fillRect(sx, y0, slotSize, slotSize);
            ctx.globalAlpha = 0.9;
            drawTile(slot.tile, sx + 3, y0 + 3);
            ctx.globalAlpha = 1;
            // Count badge.
            const count = inventory.get(slot.item) || 0;
            ctx.fillStyle = count > 0 ? '#ddd' : '#666';
            ctx.font = '10px ui-monospace, monospace';
            ctx.textAlign = 'right';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText(String(count), sx + slotSize - 3, y0 + slotSize - 3);
            // Key label.
            ctx.fillStyle = '#aaa';
            ctx.textAlign = 'left';
            ctx.fillText(String((i + 1) % 10), sx + 3, y0 + 11);
            // Active frame.
            ctx.strokeStyle = (i === activeSlot) ? '#fc8' : '#444';
            ctx.lineWidth = (i === activeSlot) ? 2 : 1;
            ctx.strokeRect(sx + 0.5, y0 + 0.5, slotSize - 1, slotSize - 1);
            ctx.lineWidth = 1;
        }
    }

    function drawInventory() {
        const h = 22;
        const y = VH - 22 - h - 2;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(0, y, VW, h);
        ctx.font = '11px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        // Count header: total/cap with colour warning as the bag fills.
        // >=90% = red, >=75% = yellow, otherwise neutral. Drops go to the
        // ground once cap hits, so this is the one number the player
        // really needs to see.
        let total = 0;
        for (const c of inventory.values()) total += c;
        const pct = inventoryCap > 0 ? total / inventoryCap : 0;
        let headColor = '#ddd';
        if (pct >= 0.9) headColor = '#f66';
        else if (pct >= 0.75) headColor = '#fd8';
        const head = '[' + total + '/' + inventoryCap + ']';
        ctx.fillStyle = headColor;
        ctx.fillText(head, 8, y + 14);
        const headW = ctx.measureText(head).width + 12;
        ctx.fillStyle = '#ddd';
        let parts = [];
        for (const [id, count] of inventory) {
            parts.push((ITEM_NAME[id] || ('item' + id)) + ': ' + count);
        }
        ctx.fillText(parts.length ? parts.join('   ') : '(vazio)', 8 + headW, y + 14);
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

            const startTX = Math.floor(camX / tileSize) - 1;
            const startTY = Math.floor(camY / tileSize) - 1;
            const endTX = Math.ceil((camX + VW) / tileSize) + 1;
            const endTY = Math.ceil((camY + VH) / tileSize) + 1;

            for (let ty = startTY; ty <= endTY; ty++) {
                for (let tx = startTX; tx <= endTX; tx++) {
                    drawTile(getTile(tx, ty), tx * tileSize - camX, ty * tileSize - camY, tx, ty);
                }
            }

            drawZones();
            drawMineOverlay();
            drawGround();
            drawNPCs();
            drawAnimals();
            drawMobs();
            drawProjectiles();

            for (const [id, pos] of others) {
                const v = viewPos(pos, now);
                const sx = v.x - camX;
                const sy = v.y - camY;
                if (sx < -playerW || sx > VW + playerW ||
                    sy < -playerH || sy > VH + playerH) continue;
                drawPlayer(sx, sy, colorFor(id), id, false, pos.vehicle);
            }

            drawPlayer(self.x - camX, self.y - camY, '#6cf', me.id, true, myVehicle);

            // Day/night tint (M25): a deep-blue overlay scaled by darkness
            // (peaks at midnight, none at noon). Drawn over the world, under
            // the HUD, so UI stays readable.
            const dark = (Math.cos(2 * Math.PI * timeOfDay) + 1) / 2; // 1 midnight, 0 noon
            if (dark > 0.02) {
                ctx.fillStyle = 'rgba(8,12,40,' + (dark * 0.55).toFixed(3) + ')';
                ctx.fillRect(0, 0, VW, VH);
            }

            // Full-screen red flash when hurt. Stays under the HUD.
            if (performance.now() < playerHurtUntil) {
                ctx.fillStyle = 'rgba(255,0,0,0.18)';
                ctx.fillRect(0, 0, VW, VH);
            }

            setLayer(uiScale); // everything below is HUD

            // Cold overlay (M20): blue vignette + warning while freezing in
            // the snow without a coat.
            if (playerCold) {
                const pulse = 0.10 + 0.05 * Math.sin(performance.now() / 250);
                ctx.fillStyle = 'rgba(120,170,230,' + pulse.toFixed(3) + ')';
                ctx.fillRect(0, 0, VW, VH);
                ctx.fillStyle = '#bfe0ff';
                ctx.font = 'bold 16px ui-monospace, monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'alphabetic';
                ctx.fillText('❄ FRIO! compre um Casaco de Frio no mercado', VW / 2, 40);
            }

            drawZonePrompt();
            drawHP();
            drawXP();
            drawCraftBar();
            drawHotbar();
            drawInventory();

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
            // Persistent hint so players discover the help screen.
            ctx.fillStyle = '#9cf';
            ctx.textAlign = 'right';
            ctx.font = '11px ui-monospace, monospace';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText('? ajuda', VW - 8, VH - 7);
            ctx.textAlign = 'left';
        } else {
            ctx.fillStyle = '#666';
            ctx.font = '20px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.fillText('Conectando...', VW / 2, VH / 2);
        }

        requestAnimationFrame(render);
    }
    requestAnimationFrame(render);
})();
