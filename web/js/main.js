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
        sw.style.backgroundImage = 'url(' + Art.iconURL(id) + ')';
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
        sw.style.backgroundImage = 'url(' + Art.iconURL(id) + ')';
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
        24: Art.SNOW, 25: Art.SWAMP,
    };
    const GUESS_RADIUS = 4;

    function groundKind(tx, ty) {
        const kind = GROUND_KIND[getTile(tx, ty)];
        if (kind !== undefined) return kind;
        // The map only says "tree here": take the commonest land nearby.
        for (let r = 1; r <= GUESS_RADIUS; r++) {
            const votes = [];
            let best = -1;
            for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
                if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
                const k = GROUND_KIND[getTile(tx + dx, ty + dy)];
                if (k === undefined || k === Art.WATER) continue;
                votes[k] = (votes[k] || 0) + 1;
                if (best < 0 || votes[k] > votes[best]) best = k;
            }
            if (best >= 0) return best;
        }
        return Art.GRASS;
    }
    const isSoil = (tx, ty) => { const t = getTile(tx, ty); return t >= 20 && t <= 23; };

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
    const OBJECTS = {
        10: { half: 34, up: 78, z: 27, foot: 27, wind: 0.02, draw: (c, v, k) => Art.tree(c, v, k), varied: true },
        11: { half: 20, up: 27, z: 27, foot: 27, draw: (c, v, k) => Art.rock(c, v, k), varied: true },
        12: { half: 17, up: 52, z: 32, draw: (c) => Art.wall(c, false) },
        13: { half: 17, up: 52, z: 32, draw: (c) => Art.wall(c, true) },
        14: { half: 18, up: 52, z: 32, draw: (c) => Art.door(c, false) },
        15: { half: 18, up: 52, z: 32, draw: (c) => Art.door(c, true) },
        16: { half: 18, up: 46, z: 1, draw: (c) => Art.bed(c) },
        17: { half: 18, up: 31, z: 30, foot: 30, draw: (c) => Art.chest(c) },
        18: { half: 60, up: 86, z: 31, wide: true, draw: (c) => Art.market(c) },
        19: { half: 60, up: 107, z: 31, wide: true, draw: (c) => Art.hospital(c) },
        21: { half: 20, up: 38, z: 24, wind: 0.03, draw: (c, v) => Art.wheat(c, 1, v), varied: true },
        22: { half: 20, up: 38, z: 24, wind: 0.05, draw: (c, v) => Art.wheat(c, 2, v), varied: true },
        23: { half: 20, up: 42, z: 24, wind: 0.06, draw: (c, v) => Art.wheat(c, 3, v), varied: true },
    };

    function stampObject(t, tx, ty, skew) {
        const o = OBJECTS[t];
        const v = o.varied ? Art.hash(tx, ty, 9) * 10 | 0 : 0;
        const k = o.varied && t < 20 ? groundKind(tx, ty) : 0;
        Art.stamp(ctx, zoom, t + '.' + v + '.' + k, o.half, o.up, 10, (c) => o.draw(c, v, k),
            tx * tileSize + 16 - camX, ty * tileSize + (o.foot || 32) - camY, skew);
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

    const looks = new Map();
    function lookFor(id) {
        if (!looks.has(id)) looks.set(id, Art.playerLook(id));
        return looks.get(id);
    }

    // drawPerson draws a player, mounted or on foot. action: {dir, swing, tool, tier}.
    function drawPerson(rec, v, id, vehicle, now, action) {
        const moving = animate(rec, v, now), look = lookFor(id), idle = now / 1000;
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

    // swingAction: what the player does with their hands while the button is
    // held on something in reach.
    const TOOL_ITEMS = { axe: [28, 11], pickaxe: [27, 10], sword: [29, 12] };
    function swingAction(target, self, now) {
        if (!mouseHeld || !target) return null;
        const tool = target.kind === 'mob' ? 'sword' : target.tile === 11 || target.tile === 12 ? 'pickaxe' : 'axe';
        const [stone, wood] = TOOL_ITEMS[tool];
        const tier = inventory.get(stone) ? 'stone' : inventory.get(wood) ? 'wood' : null;
        const dx = target.tx * tileSize + 16 - self.x, dy = target.ty * tileSize + 16 - self.y;
        const dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
        return { dir, swing: (now % 420) / 420, tool: tier ? tool : 'hand', tier };
    }

    // drawStanding draws everything that stands on the ground, back to front.
    function drawStanding(self, target, now) {
        const list = [];
        const add = (z, draw) => list.push({ z, draw });
        const onScreen = (x, y) => x > camX - 70 && x < camX + VW + 70 && y > camY - 40 && y < camY + VH + 110;

        const x0 = Math.floor(camX / tileSize) - 2, x1 = Math.floor((camX + VW) / tileSize) + 2;
        const y0 = Math.floor(camY / tileSize) - 1, y1 = Math.floor((camY + VH) / tileSize) + 3;
        for (let ty = Math.max(0, y0); ty <= Math.min(y1, mapCH * chunkSize - 1); ty++) {
            for (let tx = Math.max(0, x0); tx <= Math.min(x1, mapCW * chunkSize - 1); tx++) {
                const t = getTile(tx, ty), o = OBJECTS[t];
                if (!o) continue;
                // Three-tile buildings are drawn once, from the middle tile.
                if (o.wide && !(getTile(tx - 1, ty) === t && getTile(tx + 1, ty) === t)) continue;
                add(ty * tileSize + o.z, () => drawObject(t, tx, ty, now, self));
            }
        }
        for (const z of zones) {
            if (z.type === 1) continue;
            const l = z.min_tx * tileSize, r = (z.max_tx + 1) * tileSize;
            const t = z.min_ty * tileSize, b = (z.max_ty + 1) * tileSize;
            const mine = !!z.owner && z.owner === myName;
            for (const [x, y] of [[l + 3, t + 5], [r - 3, t + 5], [l + 3, b], [r - 3, b]]) {
                if (onScreen(x, y)) add(y, () => at(x - camX, y - camY, (c) => Art.stake(c, mine)));
            }
            const mx = (l + r) / 2;
            if (!z.owner && onScreen(mx, b)) add(b, () => at(mx - camX, b - camY, (c) => Art.saleSign(c)));
        }
        for (const [id, g] of ground) if (onScreen(g.x, g.y)) add(g.y + 6, () => drawDrop(id, g, now));
        npcs.forEach((n, i) => {
            if (!onScreen(n.x, n.y)) return;
            // They turn to whoever comes close.
            const dx = self.x - n.x, dy = self.y - n.y;
            const dir = Math.hypot(dx, dy) > 90 || dy > Math.abs(dx) * 0.8 ? 'down' : dx < 0 ? 'left' : 'right';
            add(n.y + 12, () => {
                at(n.x - camX, n.y + 12 - camY, (c) => Art.human(c, Art.NPC_LOOKS[i % Art.NPC_LOOKS.length], { dir, idle: now / 1000 + i * 1.3 }));
                drawLabel(n.name, n.x - camX, n.y - 41 - camY);
            });
        });
        for (const a of animals.values()) {
            const v = viewPos(a, now), info = animalTypes.get(a.type);
            if (onScreen(v.x, v.y)) add(v.y + (info ? info.size : 20) / 2, () => drawAnimal(a, info, v, now));
        }
        for (const m of mobs.values()) {
            const v = viewPos(m, now), info = mobTypes.get(m.type);
            if (info && onScreen(v.x, v.y)) add(v.y + info.size / 2, () => drawMob(m, info, v, now));
        }
        for (const [id, o] of others) {
            const v = viewPos(o, now);
            if (!onScreen(v.x, v.y)) continue;
            add(v.y + playerH / 2, () => {
                drawPerson(o, v, id, o.vehicle, now, null);
                drawLabel(id, v.x - camX, v.y - (o.vehicle ? 60 : 44) - camY);
            });
        }
        const action = swingAction(target, self, now);
        add(self.y + playerH / 2, () => {
            drawPerson(me, self, me.id, myVehicle, now, action);
            if (action) me.dir = action.dir;
        });

        list.sort((a, b) => a.z - b.z);
        for (const e of list) e.draw();
    }

    // drawPlotOutline marks the plot the player is standing in.
    function drawPlotOutline() {
        const z = zoneAt(Math.floor(me.x / tileSize), Math.floor(me.y / tileSize));
        if (!z || z.type === 1) return;
        const rgb = !z.owner ? '255,236,170' : z.owner === myName ? '214,246,190' : '240,130,110';
        ctx.strokeStyle = 'rgba(' + rgb + ',0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(z.min_tx * tileSize - camX + 1, z.min_ty * tileSize - camY + 1,
            (z.max_tx - z.min_tx + 1) * tileSize - 2, (z.max_ty - z.min_ty + 1) * tileSize - 2, 9);
        ctx.stroke();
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
        // Dark backing: the text must read over snow and sand too.
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(x + w + 1, y - 1, 190, h + 2);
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
            const count = inventory.get(slot.item) || 0;
            const active = i === activeSlot;
            ctx.fillStyle = active ? '#fff3d3' : '#ecd9b0';
            ctx.strokeStyle = active ? '#e0862f' : '#7a5236';
            ctx.lineWidth = active ? 2.5 : 1.5;
            ctx.beginPath();
            ctx.roundRect(sx + 0.5, y0 + 0.5, slotSize - 1, slotSize - 1, 6);
            ctx.fill();
            ctx.stroke();
            ctx.lineWidth = 1;
            ctx.globalAlpha = count > 0 ? 1 : 0.3;
            drawIcon(slot.item, sx + slotSize / 2, y0 + slotSize / 2 + 1, 22, uiScale);
            ctx.globalAlpha = 1;
            // Key and count.
            ctx.font = '700 8px ' + FONT;
            ctx.textBaseline = 'alphabetic';
            ctx.fillStyle = '#8a6a48';
            ctx.textAlign = 'left';
            ctx.fillText(String((i + 1) % 10), sx + 3.5, y0 + 9.5);
            if (count > 0) {
                ctx.font = '700 10px ' + FONT;
                ctx.textAlign = 'right';
                ctx.lineWidth = 2.5;
                ctx.strokeStyle = '#fff6e0';
                ctx.strokeText(String(count), sx + slotSize - 3, y0 + slotSize - 3.5);
                ctx.fillStyle = '#4a3230';
                ctx.fillText(String(count), sx + slotSize - 3, y0 + slotSize - 3.5);
                ctx.lineWidth = 1;
            }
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

            const target = hoverTarget();
            drawTerrain();
            drawWaterGlints(now);
            drawPlotOutline();
            drawTarget(target, now);
            drawStanding(self, target, now);
            drawProjectiles(now);
            drawMineProgress();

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
