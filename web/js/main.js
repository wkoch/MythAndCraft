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

    let lastLine = null, repeats = 1; // the same message twice only counts up
    function log(kind, msg) {
        if (lastLine && lastLine.isConnected && lastLine.said === kind + msg && !lastLine.classList.contains('fade')) {
            lastLine.textContent = msg + ' (×' + ++repeats + ')';
            return;
        }
        repeats = 1;
        const line = document.createElement('div');
        line.className = 'log-' + kind;
        line.textContent = msg;
        line.said = kind + msg;
        lastLine = line;
        logEl.appendChild(line);
        while (logEl.childElementCount > 8) logEl.firstElementChild.remove();
        setTimeout(() => line.classList.add('fade'), kind === 'chat' ? 15000 : 7000);
    }

    // --- Sounds (see sound.js) ---
    const sfx = Sound.play;
    Sky.onThunder = Sound.thunder;

    // ask sends one message to the server.
    function ask(t, more) {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(Object.assign({ t }, more)));
    }

    // --- Keyboard and mouse ---
    // Everything can be done with either one alone. The keyboard acts on what is
    // in front of the player; a click acts on what is under the cursor, walking
    // there first (see "Aiming" and "Jobs").
    const keys = { u: false, d: false, l: false, r: false };
    const keyMap = {
        'w': 'u', 'arrowup': 'u',
        's': 'd', 'arrowdown': 'd',
        'a': 'l', 'arrowleft': 'l',
        'd': 'r', 'arrowright': 'r',
    };
    const STEPS = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
    const TAB_KEYS = { '?': 'help', f1: 'help', i: 'bag', tab: 'bag', c: 'craft', k: 'know', n: 'map', l: 'plants' };
    let usingMouse = false;  // what was touched last decides what is pointed out
    let using = null;        // E is down: {chore, last}
    let hitting = false;     // the space bar is down
    let pulse = 0;           // ticks left of a blow given by a quick tap
    let press = null;        // a mouse button is down: {button, chore, at, wait, last}
    let mouseScreenX = 0, mouseScreenY = 0;
    // On a touch screen the finger works like the mouse while it is down. After
    // that nothing is pointed at: what is in front of the player shows up on a
    // button, which does what E does.
    let byTouch = false;
    function setTouch(on) { if (byTouch !== on) { byTouch = on; document.body.classList.toggle('touch', on); } }
    setTouch(matchMedia('(pointer: coarse)').matches);
    addEventListener('pointerdown', (e) => setTouch(e.pointerType === 'touch'), true);

    // letGo forgets every key and button that was held.
    function letGo() {
        keys.u = keys.d = keys.l = keys.r = false;
        using = press = null;
        hitting = false;
        pulse = 0;
        reel(false);
    }
    const windowOpen = () => paused || UI.menuOpen || !!UI.popup || UI.creating;

    addEventListener('keydown', (e) => {
        Sound.start(); // the first key unlocks the sound
        // The chat box gets every key while it is open.
        if (chatOpen) {
            if (e.key === 'Enter') { sendChat(); e.preventDefault(); }
            else if (e.key === 'Escape') { closeChat(); e.preventDefault(); }
            return;
        }
        const key = e.key.toLowerCase(), way = keyMap[key], field = /^(INPUT|SELECT)$/.test(e.target.tagName);
        if (key === 'escape' && UI.mapKey(key)) { e.preventDefault(); return; }
        if (key === 'escape' && !UI.creating) { escape(); e.preventDefault(); return; }
        if (field || e.ctrlKey || e.metaKey || e.altKey) return;
        if (key === 'f3') { debugOpen = !debugOpen; e.preventDefault(); return; }
        if (windowOpen()) {
            // The keys belong to the window: arrows choose a button, Enter or
            // space press it.
            if (UI.mapKey(key, way && STEPS[way])) { e.preventDefault(); return; }
            if (way) { UI.move(...STEPS[way]); e.preventDefault(); return; }
            if (UI.creating || paused || key === 'enter' || key === ' ' || (key === 'tab' && !UI.menuOpen)) return;
            if (key === 'e') { if (!e.repeat) { UI.closePopup(); UI.closeMenu(); } e.preventDefault(); return; }
        }
        if (way) {
            keys[way] = true;
            if (!e.repeat) usingMouse = false;
            e.preventDefault();
            return;
        }
        const tab = TAB_KEYS[key];
        let used = true;
        if (tab) { UI.closePopup(); UI.toggleMenu(tab); }
        else if (key === 'enter') openChat();
        else if (key === 'j') toggleSound();
        else if (/^[0-9]$/.test(key)) { usingMouse = false; pickSlot(Math.floor(activeSlot / 10) * 10 + (parseInt(key, 10) + 9) % 10); }
        else if (key === 'h' || key === 'z' || key === 'm' || key === 'b' || key === 'f' || key === 'g' || key === 'r' || key === 't' || key === 'p') quickAction(key);
        else if (key === 'e' || key === ' ') {
            if (fishing) { if (!e.repeat) reel(true); }
            else if (!e.repeat) pressKey(key === ' ');
        } else used = false;
        if (used) e.preventDefault();
    });
    addEventListener('keyup', (e) => {
        const key = e.key.toLowerCase(), k = keyMap[key];
        if (k) { keys[k] = false; e.preventDefault(); }
        if (key === 'e' || key === ' ') { reel(false); using = null; hitting = false; }
    });
    addEventListener('blur', letGo);

    function toggleSound() {
        Sound.setMuted(!Sound.muted);
        log('sys', Sound.muted ? 'Som desligado' : 'Som ligado');
    }
    // quickAction does what the B, F, G, H, M, P, R, T and Z keys and their buttons do.
    function quickAction(key) {
        if (key === 'z') ask('sleep');
        else if (key === 'r') ask('mind_home');
        else if (key === 't') { const d = openDoor(); if (d) ask('interact', { tx: d[0], ty: d[1] }); }
        else if (key === 'm') ask('mount');
        else if (key === 'p') { const id = myPet(); if (id) ask('pet', { npc: id, n: 2 }); }
        else if (key === 'b') {
            const wings = inventory.get(BALLOON_ITEM) || inventory.get(PLANE_ITEM) || inventory.get(DRONE_ITEM);
            if (inAir(myVehicle)) ask('mount');
            else if (wings && !myVehicle) ask('mount', { n: 1 });
            else if (!wings) log('sys', 'Você não tem um balão, um avião nem um drone.');
        } else if (key === 'f') { const g = gadget(); if (g) tryUse(g); }
        else if (key === 'g') { if (shine) { UI.closeMenu(); popSpot = null; UI.showLight(shine); } }
        else {
            const best = bestFood();
            if (best) tryUse(best); else log('sys', 'Você não tem nada para comer.');
        }
    }

    // --- The pause menu ---
    // While it is open the server keeps the player out of the world.
    let paused = false;
    function setPaused(on) {
        if (paused === on || !me) return;
        paused = on;
        letGo();
        job = null;
        ask('away', { n: on ? 1 : 0 });
        if (on) { popSpot = null; UI.closeMenu(); UI.showPause(); }
    }
    function escape() {
        if (paused) { if (!UI.pauseBack()) UI.closePopup(); }
        else if (UI.menuOpen || UI.popup) { UI.closePopup(); UI.closeMenu(); }
        else setPaused(true);
    }

    // --- Mouse ---
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('mousedown', (e) => { e.preventDefault(); if (!echo()) pressAt(e); });
    // Only the first finger counts. Some browsers send a mouse click after each
    // tap, whatever they are told: echo() tells it from a real one.
    let finger = null, touchedAt = -9999;
    const echo = () => finger !== null || performance.now() - touchedAt < 900;
    const fingerIn = (list) => [...list].find((t) => t.identifier === finger);
    canvas.addEventListener('touchstart', (e) => {
        e.preventDefault(); // no mouse events after it
        setTouch(true);
        if (chatOpen) closeChat();
        if (finger !== null && fingerIn(e.touches)) return;
        const t = e.changedTouches[0];
        finger = t.identifier;
        pressAt({ clientX: t.clientX, clientY: t.clientY, button: 0 });
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => { e.preventDefault(); const t = fingerIn(e.changedTouches); if (t) updateMouse(t); }, { passive: false });
    const fingerUp = (e) => {
        if (e.cancelable) e.preventDefault();
        if (!fingerIn(e.changedTouches)) return;
        finger = null;
        touchedAt = performance.now();
        if (e.type === 'touchend') Sound.start();
        release(0);
        usingMouse = false;
    };
    canvas.addEventListener('touchend', fingerUp, { passive: false });
    canvas.addEventListener('touchcancel', fingerUp);
    // actButton is the button with what is in front of the player: like E or,
    // for what only the space bar does, like it.
    function actButton(down) {
        if (!down) { reel(false); using = null; hitting = false; return; }
        Sound.start();
        if (fishing) { reel(true); return; }
        const t = keyTarget(false);
        if (t) pressKey(!!t.space);
    }
    function pressAt(e) {
        Sound.start();
        updateMouse(e);
        if (!me || (e.button !== 0 && e.button !== 2)) return;
        usingMouse = true;
        if (fishing) { reel(true); return; }
        if (e.button === 2) {
            const w = mouseWorld(), tx = Math.floor(w.x / tileSize), ty = Math.floor(w.y / tileSize), t = placeAt(tx, ty);
            if (!t) { explainBlocked(tx, ty); return; }
            press = { button: 2, chore: t.chore, last: '' };
            startJob(t);
            return;
        }
        const t = pointTarget();
        press = { button: 0, chore: t.act ? t.chore : 'go', at: performance.now(), last: '', x: mouseScreenX, y: mouseScreenY };
        // What can be both used and taken apart waits to see if this is a
        // click or a long press.
        if ((t.act === 'use' || t.act === 'station' || t.act === 'go' && (isRoad(getTile(t.tx, t.ty)) || getTile(t.tx, t.ty) === DOOR_OPEN || t.text && riding() && rideOver(getTile(t.tx, t.ty), t.ty)) && myVehicle !== TRAIN) && !t.mob && inReach(t) && describeHit(t.tx, t.ty)) press.wait = t;
        else startJob(t.act ? t : goTo(mouseWorld()));
    }
    addEventListener('mouseup', (e) => { if (!echo()) release(e.button); });
    function release(button) {
        reel(false);
        if (!press || press.button !== button) return;
        if (press.wait) startJob(press.wait);
        // Trees and creatures go on being hit; what someone built doesn't.
        else if (job && job.t.act === 'hit' && !job.t.mob && !job.t.natural) job = null;
        press = null;
    }
    // The wheel goes through the hotbar, so every slot can be reached.
    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const n = slots.length;
        if (n && e.deltaY) { holding = false; pickSlot((activeSlot + (e.deltaY > 0 ? 1 : -1) + n) % n); }
    }, { passive: false });
    canvas.addEventListener('mousemove', (e) => {
        if (echo()) return;
        const x = mouseScreenX, y = mouseScreenY;
        updateMouse(e);
        if (Math.hypot(mouseScreenX - x, mouseScreenY - y) > 3) usingMouse = true;
    });

    function updateMouse(e) {
        const rect = canvas.getBoundingClientRect();
        mouseScreenX = (e.clientX - rect.left) * (canvas.width / rect.width);
        mouseScreenY = (e.clientY - rect.top) * (canvas.height / rect.height);
    }

    // --- What the server says when we arrive ---
    let tickMS = 50, speed = 200;
    let worldW = 0, worldH = 0, tileSize = 32, chunkSize = 32, mapCW = 0, mapCH = 0;
    let playerW = 24, playerH = 24;
    let solidSet = new Set(), boulders = new Set(); // boulders: solid too, but riders go over them
    let mineable = new Map();   // tile -> {hp, need, need_kind}
    let tools = [];             // [{item, kind, power}]; kinds: 1 pickaxe, 2 axe, 3 weapon
    let mineRange = 96, fireRadius = 200;
    let vehicles = new Map();   // type -> {item, mult, goes}
    let recipes = [], tree = [], eras = [], bookBase = 500, bookCost = [];
    let placeables = [];        // [{item, tile}]
    let crops = [];             // by kind
    let food = new Map();       // item -> energy it gives
    const mobTypes = new Map(), animalTypes = new Map();
    let camps = [];             // each clan's bonfire, by side
    let tasks = [];             // requests accepted from the clans' boards
    const NOTICES = 267, BOARD_AT = [4, 1]; // a board, and where it is from the bonfire (game.boardAt)
    let places = [];            // the other peoples' villages and the dragons' lairs, by ID
    const builds = new Map();   // kind:id -> home
    let npcs = [];
    let landMap = null;         // what the map window draws
    let myName = '';            // '' = guest

    // --- What changes ---
    let know = { era: 1, known: new Set(), did: {}, tongue: 0 };
    let slots = [], activeSlot = 0; // the hotbar: what is carried and can be placed
    let holding = false;            // is the chosen one in hand?
    const mobs = new Map(), animals = new Map(), projectiles = new Map(), ground = new Map();
    let hp = 100, maxHP = 100, hurtUntil = 0, chill = 0, bagCap = 40;
    let myVehicle = 0, timeOfDay = 0.5, mySleep = 0;
    let seeking = null;         // [x, y] picked on the map
    let pointed = null;         // someone a player asked for: {npc, until}
    let sky = { day: 1, season: 0, weather: 0 };
    let fishing = null;         // own line: the last 'fish' message, with prev and at
    let jump = null;            // where we were before the server moved us far away
    const robots = new Map();
    const pets = new Map(); // people's dogs and cats
    const hands = new Map(); // people who work on farms
    let nano = 0, auto = false; // hours left of the nanobots; is the drone flying by itself?
    let charge = 0, patched = false; // battery of the electric car, as in proto.Tick; a patch at work
    let airLeft = 0;            // in the suit, in percent plus 1; 0 where it doesn't matter
    let arm = 0;                // the gun picked from the bag
    let gps = { at: 0, people: [] };
    let bundleAt = null;        // [x, y] of what was left behind when passing out
    const canSleep = () => timeOfDay >= 18 / 24 || timeOfDay < 6 / 24;
    const isNight = () => timeOfDay >= 20 / 24 || timeOfDay < 6 / 24;
    const knows = (id) => know.known.has(id);

    // Names for a few of the tiles and items used below.
    const ROD = 33, HOE = 109, CAN = 30, BOW = 105, LONGBOW = 148, ARROW = 106, TORCH = 98;
    const MUSKET = 163, CARTRIDGE = 164, BALLOON_ITEM = 171;
    const SHIP = 6, GUEST_ABOARD = 8, CARRIAGE = 9, BALLOON = 10, KEG = 97, DOOR_OPEN = 15, COIN = 142;
    const BICYCLE = 11, TRAIN = 12, STEAMER = 13, LOCOMOTIVE_ITEM = 178, RIFLE = 180, FERTILIZER = 183;
    const FACTORY = 188, FACTORY_ON = 189, RAIL = 191, RAIL_BRIDGE = 192, GAS_LAMP = 193, PUMP = 194, TELEGRAPH = 195, FEED = 196;
    const CAR = 14, TRACTOR = 15, PLANE = 16, GASOLINE = 190, CAR_ITEM = 192, TRACTOR_ITEM = 194, PLANE_ITEM = 195, MACHINE_GUN = 203;
    const OIL_SEEP = 197, DERRICK = 198, ASPHALT = 199, GENERATOR = 200, GENERATOR_ON = 201, BULB = 202, BULB_ON = 203, FRIDGE = 204, FRIDGE_ON = 205, RADIO = 206, RADIO_ON = 207;
    const SOLAR = 208, COMPUTER = 209, COMPUTER_ON = 210, ANTENNA = 211, ANTENNA_ON = 212, MICROWAVE = 213, MICROWAVE_ON = 214, ROBOT_BASE = 215, PAD = 216, PAD_READY = 217;
    const ELECTRIC = 17, ELECTRIC_ITEM = 220, SHOCK_GUN = 221, BATTERY = 211, PHONE = 215, PATCH = 225;
    const ANDROID_BASE = 218, HUB = 219, HUB_ON = 220, SENTINEL = 221, SENTINEL_ON = 222, GROWER = 223, GROWER_ON = 224, KITCHEN = 225, KITCHEN_ON = 226;
    const DRONE = 18, DRONE_ITEM = 232, SMART_RIFLE = 230, NANOBOTS = 231;
    const PAD_SHIP = 250, MODULE = 251, HEAL_POD = 252, HEAL_POD_ON = 253, ROVER = 19, ROVER_ITEM = 240, PLASMA_RIFLE = 241;
    const MOON_ROCK = 229, MOON_CRYSTAL = 230, PILLAR = 235, RUIN_LIGHTS = 241, RUIN_DOOR = 246, GUARDIAN = 245, PORTAL = 254, SECRET = 255, SPIRIT = 256, STAR_TREE = 264; // see tilemap/tile.go
    const MODERN = [SOLAR, COMPUTER, COMPUTER_ON, ANTENNA, ANTENNA_ON, MICROWAVE, MICROWAVE_ON, ROBOT_BASE, PAD, PAD_READY, ANDROID_BASE, HUB, HUB_ON, SENTINEL, SENTINEL_ON, GROWER, GROWER_ON, KITCHEN, KITCHEN_ON, PAD_SHIP, MODULE, HEAL_POD, HEAL_POD_ON];
    const inAir = (vehicle) => vehicle === BALLOON || vehicle === PLANE || vehicle === DRONE;
    const isRoad = (t) => isRail(t) || t === ASPHALT; // what one walks on, and nobody takes apart by accident
    const isCar = (vehicle) => vehicle === CAR || vehicle === ELECTRIC;
    const isRail = (t) => t === RAIL || t === RAIL_BRIDGE;
    const MINE_DOOR = 44, LADDER_UP = 36, LADDER_DOWN = 37;
    const BUNDLE = 87, CAMPFIRE = 80, FIRE_OUT = 81, BONFIRE = 82;
    const KNOW_FARMING = 20, KNOW_TAMING = 24, KNOW_RIDING = 46;
    const GATHER = new Map([[70, 'as pedras'], [71, 'os galhos'], [72, 'as fibras do capim'], [73, 'as frutinhas'], [75, 'o sílex'], [76, 'o barro'], [77, 'as ervas'], [78, 'os cogumelos'], [79, 'os grãos'], [OIL_SEEP, 'o petróleo']]);
    const isWater = (t) => t === 5 || t === 89;
    const sideOf = (x) => (x >= worldW && me ? me.side : x < worldW / 2 ? 0 : 1); // other worlds are to the right: what is built there is ours

    // --- Tilemap (client copy) ---
    const chunks = new Map();
    const chunkKey = (cx, cy) => cx + ',' + cy;

    // --- Mines ---
    // Their floors are below the map, from row underRow of chunks on: see
    // game/mine.go. mine says where we are; mines are all of them.
    let mine = { level: 0 }, mines = [], underRow = 1e9;
    const isUnder = (y) => y >= underRow * chunkSize * tileSize;
    const mineOf = (x, y) => mines.find((m) => { const tx = x / tileSize, ty = y / tileSize; return tx >= m.x && tx < m.x + m.w && ty >= m.y && ty < m.y + m.h; });
    // --- Other worlds ---
    // They are to the right of the mines: see game/moon.go. realm is the one we
    // are in, 0 for the Earth; realms are those we know about.
    let realm = 0, voyage = null; // voyage: {from, to, at}, on the way
    const realms = new Map();     // kind -> {kind, name, x, y, w, h, cells, marks}
    const VOYAGE_MS = 5200;
    let shine = null;             // the last 'light' message, for who is enlightened
    let ruinBits = { lamps: 0, step: [] }; // what we did in the ruins, to draw them
    function realmAt(x, y) {
        if (x < worldW || !isUnder(y)) return 0;
        const tx = x / tileSize, ty = y / tileSize;
        for (const r of realms.values()) if (r.w && tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h) return r.kind;
        return realm;
    }
    const markOf = (world, kind) => ((realms.get(world) || {}).marks || []).find((m) => m.kind === kind);
    const solvedRuin = (n) => !!(markOf(1, n) || {}).done;
    // What a portal leads to: a world, or null while it sleeps.
    function portalTo(tx, ty) {
        if (realm > 1) return realm === 4 ? 1 : 0;
        const p = shine && (shine.portals || []).find((q) => q.tx === tx && q.ty === ty);
        return p ? p.realm : null;
    }
    const levelAt = (m, y) => Math.floor((y / tileSize - m.y) / (2 * chunkSize)) + 1;
    // floorBox is the part of the world the camera may show, in pixels.
    function floorBox(x, y) {
        const r = realms.get(realmAt(x, y));
        if (r && r.w) return [r.x * tileSize, r.y * tileSize, r.w * tileSize, r.h * tileSize];
        const m = isUnder(y) && mineOf(x, y);
        if (!m) return [0, 0, worldW, worldH];
        return [m.x * tileSize, (m.y + (levelAt(m, y) - 1) * 2 * chunkSize) * tileSize, m.w * tileSize, chunkSize * tileSize];
    }
    // above is where a place would be on the map: of a mine, its entrance.
    function above([x, y]) {
        const m = isUnder(y) && mineOf(x, y);
        return m ? [(m.tx + 0.5) * tileSize, (m.ty + 1.5) * tileSize] : [x, y];
    }
    // ladder finds one on the floor we are on.
    function ladder(kind) {
        const [bx, by, bw, bh] = floorBox(me.x, me.y);
        for (let ty = by / tileSize; ty < (by + bh) / tileSize; ty++) for (let tx = bx / tileSize; tx < (bx + bw) / tileSize; tx++) if (getTile(tx, ty) === kind) return [(tx + 0.5) * tileSize, (ty + 0.5) * tileSize];
        return null;
    }
    // wayTo is the next place to walk to on the way to another.
    function wayTo(g) {
        const from = realmAt(me.x, me.y), to = realmAt(g[0], g[1]);
        if (from !== to) { const out = from > 1 && markOf(from, 22); return out ? [(out.tx + 0.5) * tileSize, (out.ty + 0.5) * tileSize] : null; }
        if (from) return g;
        if (!isUnder(me.y)) return above(g);
        const here = mineOf(me.x, me.y), there = isUnder(g[1]) && mineOf(g[0], g[1]);
        if (here && here === there) { const d = levelAt(here, g[1]) - levelAt(here, me.y); return d === 0 ? g : ladder(d > 0 ? LADDER_DOWN : LADDER_UP) || g; }
        return ladder(LADDER_UP);
    }

    function getTile(tx, ty) {
        if (tx < 0 || ty < 0 || ty < underRow * chunkSize && (tx >= mapCW * chunkSize || ty >= mapCH * chunkSize)) return 12;
        const cx = Math.floor(tx / chunkSize), cy = Math.floor(ty / chunkSize);
        const c = chunks.get(chunkKey(cx, cy));
        return c ? c[(ty - cy * chunkSize) * chunkSize + tx - cx * chunkSize] : -1;
    }
    // rideOver: a rock that a horse or a car goes over. In the mines they are the walls.
    const rideOver = (t, ty) => boulders.has(t) && (t === MOON_ROCK || ty < underRow * chunkSize);
    const riding = () => { const v = vehicles.get(myVehicle); return !!v && !v.goes; }; // on land
    // taken: is there something standing there?
    const taken = (tx, ty) => stops(tx, ty) || solidSet.has(getTile(tx, ty));
    // stops: what stops us. On land, solid things; on a boat, the land.
    function stops(tx, ty) {
        const t = getTile(tx, ty), v = vehicles.get(myVehicle);
        if (v && v.goes === 3) return tx < 0 || ty < 0 || tx >= mapCW * chunkSize || ty >= mapCH * chunkSize;
        if (t === -1) return true;
        if (v && v.goes === 4) return !isRail(t);
        if (v && v.goes) return t !== 5 && t !== RAIL_BRIDGE && !(v.goes > 1 && t === 89);
        return solidSet.has(t) && !(shine && isWater(t)) && !(v && rideOver(t, ty)); // the water holds the enlightened
    }

    // --- Physics (mirrors server/tilemap.Move) ---
    const EPS = 0.001;

    function solidAt(x, y, slack = 0) {
        const x0 = x - playerW / 2 - slack;
        const y0 = y - playerH / 2 - slack;
        const x1 = x + playerW / 2 - EPS + slack;
        const y1 = y + playerH / 2 - EPS + slack;
        const tx0 = Math.floor(x0 / tileSize);
        const ty0 = Math.floor(y0 / tileSize);
        const tx1 = Math.floor(x1 / tileSize);
        const ty1 = Math.floor(y1 / tileSize);
        for (let ty = ty0; ty <= ty1; ty++) {
            for (let tx = tx0; tx <= tx1; tx++) {
                if (stops(tx, ty)) return true;
            }
        }
        return false;
    }

    // carried: the server alone moves whoever is on a train or a plane, on a drone
    // that knows the way, or someone's guest.
    const carried = () => myVehicle === TRAIN || myVehicle === PLANE || myVehicle === GUEST_ABOARD || (myVehicle === DRONE && auto);

    // headingFor mirrors Input.heading: any angle on the way to a click, and one
    // of eight with the keys. In parts of the speed, never more than 1.
    const FULL_AIM = 1000;
    function headingFor(input) {
        let dx = input.vx || 0, dy = input.vy || 0;
        if (dx || dy) {
            const long = Math.max(FULL_AIM, Math.sqrt(dx * dx + dy * dy));
            return [dx / long, dy / long];
        }
        dx = !!input.r - !!input.l; dy = !!input.d - !!input.u;
        return dx && dy ? [dx / Math.SQRT2, dy / Math.SQRT2] : [dx, dy];
    }

    function stepPhysics(state, input, dt) {
        if (carried()) return;
        const [dx, dy] = headingFor(input);
        if (dx === 0 && dy === 0) return;
        // The fast ones go in short steps, like on the server.
        const n = Math.ceil(speed * dt / LONGEST_STEP);
        for (let i = 0; i < n; i++) moveIn(state, dx * speed * dt / n, dy * speed * dt / n);
    }
    const LONGEST_STEP = 16;
    function moveIn(state, dx, dy) {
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

    // --- Land and homes ---
    const CAMP = 15; // tiles from the bonfire to the edge of a camp
    // zoneAt returns whose land a tile is: type 1 is a camp, 3 someone's.
    function zoneAt(tx, ty) {
        if (camps.some(([cx, cy]) => Math.abs(tx - cx) <= CAMP && Math.abs(ty - cy) <= CAMP)) return { type: 1 };
        for (const p of places) if (p.kind < 3 && Math.abs(tx - p.tx) <= p.half && Math.abs(ty - p.ty) <= p.half) return { type: 1, folk: UI.folkName(p) };
        for (const b of builds.values()) {
            const z = b.zone;
            if (z && tx >= z.min_tx && tx <= z.max_tx && ty >= z.min_ty && ty <= z.max_ty) return z;
        }
        return null;
    }
    // editBlocked mirrors the server: a camp is nobody's to change, and a home's
    // land is its owner's.
    function editBlocked(tx, ty) {
        if (realm === 1) { const f = markOf(1, 20); return getTile(tx, ty) === 233 || !!f && Math.abs(tx - f.tx) <= 9 && Math.abs(ty - f.ty) <= 9; }
        if (realm) return true;
        if (ty >= underRow * chunkSize) return !!mine.locked;
        const z = zoneAt(tx, ty);
        return !!z && (z.type === 1 || !(myName && z.owner === myName));
    }
    // homeAt returns the home someone is inside of at a world position, or null.
    function homeAt(x, y) {
        const tx = Math.floor(x / tileSize), ty = Math.floor(y / tileSize);
        for (const b of builds.values()) if ((b.kind === 1 || b.kind === 5 && b.done > 99) && tx >= b.tx && tx < b.tx + b.w && ty >= b.ty && ty < b.ty + b.h) return b;
        return null;
    }
    // The buildings of a village, and the homes of the people of the clans.
    const inBuild = (kind, tx, ty) => { for (const b of builds.values()) if (b.kind === kind && tx >= b.tx && tx < b.tx + b.w && ty >= b.ty && ty < b.ty + b.h) return b; return null; };
    const venueNames = [null, 'a padaria', 'a escola', 'o mercado', 'a taverna', 'a casa de banhos', 'o teatro'];
    // venueIs is what one is called, with the article.
    const venueIs = (b) => (b.level === 4 && b.era > 6 ? 'o bar' : b.level === 4 && sideOf(b.tx * tileSize) ? 'a izakaya' : b.level === 6 && b.era > 6 ? 'o cinema' : venueNames[b.level]);
    const doorOf = (b) => [b.tx + Math.floor(b.w / 2), b.ty + b.h - 1];
    // The buildings of a farm, by the tile their item shows as. Sizes mirror game.barnSpecs.
    const KITS = { 270: [1, 3, 3, 'o galinheiro'], 271: [2, 5, 4, 'o estábulo'], 272: [3, 3, 4, 'o celeiro'], 273: [4, 5, 4, 'o alojamento'] };
    const farmAt = (tx, ty) => { for (const b of builds.values()) if (b.kind === 4 && tx >= b.tx && tx < b.tx + b.w && ty >= b.ty && ty < b.ty + b.h) return b; return null; };
    const farmTarget = (b) => { const d = doorOf(b); return { act: 'use', tx: d[0], ty: d[1], text: 'abrir ' + KITS[269 + b.level][3] + (b.owner === myName ? '' : ' de ' + b.owner), chore: '' }; };
    // kitFits: is there room for one with its door there? The server has the last word.
    function kitFits(kit, tx, ty) {
        const [, w, h] = kit, home = myHome(), x0 = tx - Math.floor(w / 2), z = home && home.zone;
        if (!z) return false;
        for (let y = ty - h + 1; y <= ty + 1; y++) for (let x = x0; x < x0 + w; x++) {
            const t = getTile(x, y);
            if (x < z.min_tx || x > z.max_tx || y < z.min_ty || y > z.max_ty || x >= home.tx - 1 && x <= home.tx + home.w && y >= home.ty - 1 && y <= home.ty + home.h + 1) return false;
            if (isWater(t) || cropOf(t) || t === 20 && y <= ty || farmAt(x, y) || !NATURAL.has(t) && !GATHER.has(t) && t !== 74 && !(GROUND_KIND[t] !== undefined && !isRoad(t))) return false;
        }
        return true;
    }
    const homeDoorAt = (tx, ty) => { for (const b of builds.values()) if (b.kind === 1) { const d = doorOf(b); if (d[0] === tx && d[1] === ty) return b; } return null; };
    const myHome = () => { for (const b of builds.values()) if (b.kind === 1 && myName && b.owner === myName) return b; return null; };
    const clanEra = (side) => { let era = 1; for (const b of builds.values()) if (b.kind === 2 && sideOf(b.tx * tileSize) === side) era = Math.max(era, b.level); return era; };

    // tilesAround calls f for the tiles whose middle is within reach.
    function tilesAround(reach, f) {
        const px = Math.floor(me.x / tileSize), py = Math.floor(me.y / tileSize), n = Math.ceil(reach / tileSize);
        for (let ty = py - n; ty <= py + n; ty++) for (let tx = px - n; tx <= px + n; tx++) {
            if (Math.hypot((tx + 0.5) * tileSize - me.x, (ty + 0.5) * tileSize - me.y) <= reach) f(getTile(tx, ty), tx, ty);
        }
    }
    // stationsNear: what there is to work with here (see game.Station).
    const STATION = { 80: 1, 82: 1, 83: 2, 84: 3, 85: 4, 95: 5, 96: 6, [FRIDGE_ON]: 7, [MICROWAVE_ON]: 8, [KITCHEN_ON]: 9 };
    function stationsNear() {
        const near = new Set([0]);
        if (me) tilesAround(mineRange + 16, (t) => { if (STATION[t]) near.add(STATION[t]); });
        if (near.has(9)) for (const s of [1, 7, 8]) near.add(s); // that kitchen does it all
        return near;
    }
    function byFire() {
        let near = false;
        tilesAround(fireRadius, (t) => { near = near || t === CAMPFIRE || t === BONFIRE; });
        return near;
    }

    // --- Coord helpers ---
    function mouseWorld() {
        if (!me) return null;
        return { x: mouseScreenX / zoom + camX, y: mouseScreenY / zoom + camY };
    }

    // mobAtTile returns a creature that touches tile (tx, ty), or null, like the
    // server does to find what was hit.
    function mobAtTile(tx, ty) {
        const tl = tx * tileSize, tt = ty * tileSize, tr = tl + tileSize, tb = tt + tileSize;
        for (const m of mobs.values()) {
            const info = mobTypes.get(m.type), s = info && info.size / 2;
            if (info && m.x + s > tl && m.x - s < tr && m.y + s > tt && m.y - s < tb) return m;
        }
        return null;
    }
    // mobUnder is the creature under the cursor, where it is drawn: they are
    // taller than the ground they stand on.
    function mobUnder(w) {
        const now = performance.now();
        for (const m of mobs.values()) {
            const info = mobTypes.get(m.type);
            if (!info) continue;
            const v = viewPos(m, now), half = Math.max(info.size / 2, 14);
            if (Math.abs(w.x - v.x) < half && w.y < v.y + info.size / 2 + 4 && w.y > v.y + info.size / 2 - (Art.MOB_TOP[m.type] || 40)) return m;
        }
        return null;
    }

    const slotItem = () => (slots[activeSlot] || {}).item;
    // syncSlots follows the inventory. The chosen item stays when it runs out,
    // so the next click doesn't place something else.
    function syncSlots() {
        const chosen = slotItem(), has = (s) => inventory.get(s.item) > 0;
        const kept = slots.filter((s) => has(s) || s.item === chosen);
        slots = kept.concat(placeables.filter((s) => has(s) && !kept.some((k) => k.item === s.item)));
        activeSlot = Math.max(0, slots.findIndex((s) => s.item === chosen));
        if (!(inventory.get(slotItem()) > 0)) holding = false;
    }
    // pickSlot takes an item in hand, to be placed. Picking it again puts it away.
    function pickSlot(i) {
        if (i >= slots.length) return;
        holding = !(holding && i === activeSlot);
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

    // placeAt says what putting the item in hand on a tile would do, or null if it
    // can't go there.
    function placeAt(tx, ty) {
        const slot = slots[activeSlot];
        if (!me || !slot || !(inventory.get(slot.item) > 0) || afloat()) return null;
        const t = { act: 'place', tx, ty, item: slot.item, tile: slot.tile, chore: '', text: 'colocar no chão (' + UI.itemName(slot.item) + ')' };
        if (editBlocked(tx, ty)) return null;
        if (slot.item === HOE) return knows(KNOW_FARMING) && [1, 2].includes(getTile(tx, ty)) ? Object.assign(t, { act: 'use', chore: 'till', text: 'abrir um canteiro' }) : null;
        // A tent flattens the wild plants under it; the server says what else is in the way.
        if (slot.tile === 93) return Object.assign(t, { text: 'armar a tenda aqui' });
        if (KITS[slot.tile]) return kitFits(KITS[slot.tile], tx, ty) ? Object.assign(t, { text: 'montar ' + KITS[slot.tile][3] + ' aqui' }) : Object.assign(t, { act: 'place', bad: true, text: KITS[slot.tile][3] + ' não cabe aqui' });
        if (slot.tile === FEED) {
            const plant = cropAt(tx, ty);
            return plant && plant.stage < RIPE && plant.wet && crops[plant.kind] && inSeason(crops[plant.kind]) ? Object.assign(t, { chore: 'feed', text: 'adubar (' + UI.itemName(crops[plant.kind].item) + ')' }) : null;
        }
        if (slot.tile === RAIL) { // it goes over shallow water too
            const now = getTile(tx, ty);
            return isRail(now) || now !== 5 && taken(tx, ty) || cropAt(tx, ty) || homeAt((tx + 0.5) * tileSize, (ty + 0.5) * tileSize) ? null : Object.assign(t, { chore: 'build', text: now === 5 ? 'fazer uma ponte de trilhos' : 'colocar trilhos' });
        }
        if (slot.tile === MINE_DOOR) return mine.level || taken(tx, ty) || taken(tx, ty + 1) || isRoad(getTile(tx, ty)) || cropAt(tx, ty) || Math.floor(me.x / tileSize) === tx && Math.floor((me.y + playerH / 2 - 1) / tileSize) === ty ? null : Object.assign(t, { text: 'abrir uma mina aqui' });
        if (slot.tile === DERRICK) return getTile(tx, ty) === OIL_SEEP ? Object.assign(t, { text: 'montar o poço aqui' }) : null;
        if (taken(tx, ty) || mobAtTile(tx, ty) || isRoad(getTile(tx, ty))) return null;
        const crop = cropOfSeed(slot.item);
        if (crop) return getTile(tx, ty) === 20 && inSeason(crop) ? Object.assign(t, { chore: 'plant', text: 'plantar ' + UI.itemName(crop.item).toLowerCase() }) : null;
        if (cropAt(tx, ty)) return null; // don't build over a plant by accident
        // Not on top of ourselves, if we couldn't stand there after.
        const x = tx * tileSize, y = ty * tileSize;
        if (solidSet.has(slot.tile) && me.x + playerW / 2 > x && me.x - playerW / 2 < x + tileSize && me.y + playerH / 2 > y && me.y - playerH / 2 < y + tileSize) return null;
        if ([12, 13, 31, 94, ASPHALT].includes(slot.tile)) t.chore = 'build'; // walls, fences and roads come in rows
        return t;
    }

    // explainBlocked tells why nothing can be placed there.
    function explainBlocked(tx, ty) {
        const slot = slots[activeSlot];
        if (!slot || !inventory.get(slot.item)) return;
        const z = zoneAt(tx, ty), crop = cropOfSeed(slot.item), tile = getTile(tx, ty);
        if (editBlocked(tx, ty)) log('sys', !z ? (realm === 1 ? 'Aqui não. Monte as suas coisas mais longe, na poeira.' : realm ? 'Este lugar já é perfeito. Você não tem coragem de mudar nada.' : 'Esta mina é de outra pessoa.') : z.folk ? 'Aqui é a aldeia dos ' + z.folk + '. Construa mais longe.' : z.type === 1 ? 'O acampamento é de todos. Construa um pouco mais longe da fogueira do clã.' : 'Este terreno é de ' + z.owner + '.');
        else if ((crop || slot.item === HOE) && !knows(KNOW_FARMING)) log('sys', 'Você ainda não sabe plantar.' + (crop ? ' Guarde estes grãos.' : ''));
        else if (slot.tile === MINE_DOOR) log('sys', mine.level ? 'Você já está debaixo da terra. Desça pelas escadas.' : 'A entrada precisa de chão livre, com um passo livre na frente.');
        else if (slot.item === FERTILIZER) log('sys', cropAt(tx, ty) ? (cropAt(tx, ty).stage === RIPE ? 'Esta já pode ser colhida.' : cropAt(tx, ty).wet ? 'Ela não cresce nesta estação.' : 'Regue antes: na terra seca o adubo se perde.') : 'O adubo vai em cima de uma planta regada.');
        else if (slot.tile === RAIL && getTile(tx, ty) === 89) log('sys', 'O mar é fundo demais para uma ponte. Trilhos só atravessam água rasa.');
        else if (slot.tile === DERRICK) log('sys', 'O poço precisa ficar em cima de uma poça de petróleo. Há poças no pântano, na neve e na praia.');
        else if (slot.item === HOE) log('sys', 'A enxada abre canteiros na terra ou no capim baixo.');
        else if (crop && !inSeason(crop)) log('sys', UI.itemName(crop.item) + ' só cresce ' + UI.seasonsOf(crop) + '.');
        else if (crop && [1, 2].includes(tile)) log('sys', 'Antes de plantar, abra um canteiro: escolha a enxada na barra.');
        else if (!crop && slot.tile !== 93 && taken(tx, ty)) log('sys', 'Já tem algo neste lugar.');
    }

    // bestFood picks the food that wastes the least. Medicine is the last choice.
    function bestFood() {
        const missing = maxHP - hp;
        const have = [...food].filter(([id]) => inventory.get(id) > 0).sort((a, b) => a[1] - b[1]);
        const fits = have.filter(([, gives]) => gives <= missing);
        const pick = fits[fits.length - 1] || have[0];
        return pick && pick[0];
    }
    // gadget is what F uses: the last one used, or the first in the bag.
    let lastGadget = 0;
    const handy = (id) => inventory.get(id) > 0 && !(id === PATCH && patched) && !(id === NANOBOTS && nano > 1); // one patch at a time
    const gadget = () => (me && me.plays ? 174 : handy(lastGadget) ? lastGadget : Object.keys(UI.GADGETS).map(Number).find(handy) || 0);
    function tryUse(item) {
        if (!(inventory.get(item) > 0)) return;
        if (UI.GADGETS[item]) lastGadget = item;
        if (food.has(item) && item !== 149 && item !== 173 && hp >= maxHP) { log('sys', 'Sua energia já está cheia.'); return; }
        if (GUNS.some((g) => g.item === item)) { arm = item; log('sys', 'Daqui em diante você atira com ' + GUNS.find((g) => g.item === item).name + ', enquanto houver munição.'); }
        ask('use', { item });
    }

    // --- Aiming ---
    // A target is something that can be done to something:
    //   act: 'use', 'station', 'hit', 'place', 'talk', 'meet', 'go', or '' when
    //        there is only something to say about it
    //   tx, ty: the tile; mob, npc, id: who, when it is someone
    //   text: what it does, in words; chore: the kind of work, to go on with it
    //   space: only the space bar does it, never E, so it isn't done by accident
    // gun is what we would shoot with, like Player.gun on the server. reach is
    // how far it goes.
    const GUNS = [
        { item: PLASMA_RIFLE, ammo: BATTERY, tool: 'plasma', tier: 'steel', reach: 700, close: true, name: 'o rifle de plasma' },
        { item: SMART_RIFLE, ammo: CARTRIDGE, tool: 'smartrifle', tier: 'steel', reach: 940, close: true, name: 'o rifle inteligente' },
        { item: MACHINE_GUN, ammo: CARTRIDGE, tool: 'machinegun', tier: 'steel', reach: 615, close: true, name: 'a metralhadora' },
        { item: SHOCK_GUN, ammo: BATTERY, tool: 'shockgun', tier: 'steel', reach: 510, close: true, name: 'a arma de choque' },
        { item: RIFLE, ammo: CARTRIDGE, tool: 'rifle', tier: 'steel', reach: 745, close: true, name: 'o rifle' },
        { item: MUSKET, ammo: CARTRIDGE, tool: 'musket', tier: 'steel', reach: 670, name: 'o mosquete' },
        { item: LONGBOW, ammo: ARROW, tool: 'longbow', tier: 'wood', reach: 560, name: 'o arco longo' },
        { item: BOW, ammo: ARROW, tool: 'bow', tier: 'wood', reach: 430, name: 'o arco' },
    ];
    function gun() {
        if (shine) return null; // they hurt nobody
        const have = GUNS.filter((g) => inventory.get(g.item) > 0 && inventory.get(g.ammo) > 0);
        return have.find((g) => g.item === arm) || have[0] || null;
    }
    // What each tile gives when it breaks. These grow back or are dug out; the
    // others were built by someone.
    const NATURAL = new Map([[10, 'cortar a árvore'], [11, 'quebrar a rocha'], [38, 'tirar carvão'], [39, 'tirar cobre'], [40, 'tirar ferro'], [41, 'tirar ouro'], [42, 'tirar ametista'], [43, 'tirar diamante'], [88, 'tirar estanho'], [99, 'tirar enxofre'], [190, 'tirar salitre'], [MOON_ROCK, 'quebrar a rocha lunar'], [MOON_CRYSTAL, 'tirar o cristal lunar']]);
    // canShoot: is there something to shoot with, and nothing solid between us and that point?
    function canShoot(x, y) {
        const d = Math.hypot(x - me.x, y - me.y), g = gun();
        if (!g || d > g.reach - 30) return false;
        for (let k = 12; k < d - 20; k += 12) if (solidSet.has(getTile(Math.floor((me.x + (x - me.x) * k / d) / tileSize), Math.floor((me.y - 8 + (y - me.y + 8) * k / d) / tileSize)))) return false;
        return true;
    }
    const afloat = () => !!(vehicles.get(myVehicle) || {}).goes;
    const flying = () => inAir(myVehicle) || (myVehicle === GUEST_ABOARD && inAir((hostOf(me) || {}).vehicle));
    const TAME = { 18: [17, KNOW_TAMING], 19: [17, KNOW_RIDING], 20: [16, KNOW_TAMING] }; // creature -> [food, what to know]
    const STRAY = { 24: [[8, 31, 97], 'filhote'], 25: [[34, 35, 31, 37, 36, 21, 42, 97], 'gato'] }; // who may become a pet, and what it likes
    const SIGNS = ['do Sol', 'da Lua', 'da Estrela', 'da Árvore', 'da Onda'];
    const TOOL_NAME = (power, axe) => (axe ? 'um machado' : 'uma picareta' + (power > 6 ? ' de bronze' : power > 1 ? ' de cobre' : ''));

    // describe says what can be done with a tile, or null. Mirrors tryInteract
    // on the server.
    function describe(tx, ty) {
        const t = getTile(tx, ty), mine = !editBlocked(tx, ty);
        const use = (text, chore) => ({ act: 'use', tx, ty, text, chore: chore || '' }), say = (text) => ({ act: '', tx, ty, text });
        const station = (text) => ({ act: 'station', tx, ty, text, chore: '', station: STATION[t] }), speak = (text) => ({ act: 'speak', tx, ty, text, chore: '' });
        for (const a of animals.values()) if ((a.ready || shine) && Math.floor(a.x / tileSize) === tx && Math.floor(a.y / tileSize) === ty) return a.ready ? use('coletar', 'collect') : speak('conversar com a ' + (a.type === 1 ? 'galinha' : 'vaca'));
        if (homeDoorAt(tx, ty)) return null; // the way in and out: see pointTarget
        const folk = t === 23 || solidSet.has(t) ? inBuild(2, tx, ty) || inBuild(3, tx, ty) : null;
        if (folk) return knockTarget(folk);
        const venue = inBuild(5, tx, ty);
        if (venue) return venue.done < 100 ? siteTarget(venue) : solidSet.has(t) && homeAt(me.x, me.y) === venue && 'cbh'.includes(Art.venue.PLANS[venue.level][ty - venue.ty][tx - venue.tx]) ? { act: 'town', tx, ty, venue: venue.id, text: 'ver o que há n' + venueIs(venue), chore: '' } : null;
        const farm = farmAt(tx, ty);
        if (farm) return farmTarget(farm);
        if (t === OIL_SEEP && holding && placeAt(tx, ty)) return placeAt(tx, ty);
        if (GATHER.has(t)) return mine ? use('juntar ' + GATHER.get(t), 'gather') : null;
        switch (t) {
            case 5: case 89: return inventory.get(ROD) ? use('pescar') : null;
            case 74: return say('Já colheram tudo. Amanhã tem mais');
            case CAMPFIRE: return use('pôr lenha no fogo');
            case FIRE_OUT: return use('acender de novo');
            case BONFIRE: return station('usar a fogueira do clã');
            case NOTICES: return use('ver os pedidos do clã');
            case 83: return station('usar o forno de barro');
            case 84: return station('usar a fornalha');
            case 85: return station('usar a mesa de escrita');
            case 95: return station('usar o moinho');
            case 96: return station('usar a prensa');
            case 98: return use('ver os livros da estante');
            case FACTORY: case FACTORY_ON: return use('cuidar da fábrica');
            case TELEGRAPH: return use('falar com os clãs pelo telégrafo');
            case PUMP: return say('Bomba d\'água: rega sozinha as plantas em volta');
            case DERRICK: return use('cuidar do poço');
            case GENERATOR: case GENERATOR_ON: return use(inventory.get(GASOLINE) ? 'pôr gasolina no gerador' : 'olhar o tanque do gerador');
            case RADIO: return use('ligar o rádio');
            case RADIO_ON: return use('desligar o rádio');
            case FRIDGE: case FRIDGE_ON: return mine ? use('abrir a geladeira') : null;
            case SOLAR: return use('ver a bateria do painel');
            case COMPUTER_ON: return use('usar o computador');
            case COMPUTER: return say('Computador sem energia. Precisa de um gerador ou de um painel solar por perto');
            case ANTENNA_ON: return use('ver a antena');
            case ANTENNA: return say('Antena sem energia. Precisa de um gerador ou de um painel solar por perto');
            case MICROWAVE_ON: return station('usar o micro-ondas');
            case MICROWAVE: return say('Micro-ondas sem energia. Precisa de um gerador ou de um painel solar por perto');
            case ROBOT_BASE: return use('cuidar do robô');
            case ANDROID_BASE: return use('cuidar do androide');
            case HUB: case HUB_ON: return use('cuidar da central');
            case SENTINEL: case SENTINEL_ON: return use('ver a sentinela');
            case GROWER: case GROWER_ON: return use('cuidar da horta vertical');
            case KITCHEN_ON: return station('usar a cozinha robótica');
            case KITCHEN: return say('Cozinha sem energia. Precisa de um gerador ou de um painel solar por perto');
            case PAD: return use('preparar um foguete');
            case PAD_READY: return use('cuidar do foguete');
            case RAIL: case RAIL_BRIDGE: case ASPHALT: return null;
            case PAD_SHIP: return use('cuidar da nave');
            case 249: return use('entrar na nave');
            case 248: return use('usar a cápsula de resgate');
            case MODULE: return use(canSleep() ? 'dormir no módulo' : 'entrar no módulo');
            case HEAL_POD: return say('Câmara de cura sem energia. Precisa de um gerador ou de um painel solar por perto');
            case HEAL_POD_ON: return use('deitar na câmara de cura');
            case 235: case 236: case 237: case 238: case 239: return solvedRuin(1) ? say('A coluna ' + SIGNS[t - PILLAR] + ', acesa') : use('tocar a coluna ' + SIGNS[t - PILLAR]);
            case 240: return use('ler o mural');
            case RUIN_LIGHTS: return use('mexer nas lamparinas');
            case 242: return use('ler a tábua de pedra');
            case 243: return use('olhar a balança');
            case 244: return use('ficar no centro do círculo');
            case GUARDIAN: return use(solvedRuin(6) ? 'visitar o guardião' : 'chegar perto do guardião');
            case RUIN_DOOR: return use([1, 2, 3, 4, 5, 6].every(solvedRuin) || shine ? 'passar pela porta' : 'olhar a porta');
            case 247: return use('chegar perto da luz');
            case PORTAL: { const to = portalTo(tx, ty); return use(to === null ? 'tocar a pedra antiga' : to === 0 ? 'voltar para a Terra' : to === 1 ? 'voltar para a Lua' : 'entrar em: ' + ((shine.portals.find((p) => p.realm === to) || {}).name || 'outro mundo')); }
            case SECRET: return use('tocar a luz');
            case SPIRIT: return use('conversar com ' + ['', '', 'a Baleia Antiga', 'o Coração', 'a Jardineira'][realm]);
            case STAR_TREE: return shine ? speak('conversar com a árvore') : null;
            case 10: if (shine) return speak('conversar com a árvore'); break;
            case KEG: return mine ? use('acender o pavio e correr') : null;
            case 86: return use('ver a barraca');
            case BUNDLE: return use('pegar a trouxa');
            case MINE_DOOR: { const m = mines.find((q) => q.tx === tx && q.ty === ty); return use(m && myName && m.owner === myName ? 'descer à sua mina' : 'descer à mina' + (m ? ' de ' + m.owner : '')); }
            case LADDER_DOWN: return use('descer mais um nível');
            case LADDER_UP: return use(mine.level > 1 ? 'subir um nível' : 'sair da mina');
            case 14: return use('abrir a porta');
            case 15: return use('fechar a porta');
            case 16: return !mine ? null : canSleep() ? use('dormir') : say('Dá para dormir das 18h às 6h');
            case 17: return mine ? use('abrir o baú') : null;
        }
        const plant = cropOf(t), crop = plant && crops[plant.kind];
        if (crop) {
            const name = UI.itemName(crop.item);
            if (!mine) return null;
            if (plant.stage === RIPE) return use('colher (' + name + ')', 'pick');
            if (!inSeason(crop)) return use('arrancar (' + name + ' só cresce ' + UI.seasonsOf(crop) + ')');
            if (shine && (plant.wet || !inventory.get(CAN))) return speak('conversar com a planta (' + name + ')');
            if (plant.wet) return say(name + ': já regada, crescendo');
            return inventory.get(CAN) ? use('regar (' + name + ')', 'water') : say(name + ' está seca: precisa de uma moringa com água');
        }
        if (t === 20 && mine) return say(holding && cropOfSeed(slotItem()) ? UI.itemName(cropOfSeed(slotItem()).item) + ' só cresce ' + UI.seasonsOf(cropOfSeed(slotItem())) : 'Escolha uma semente na barra para plantar aqui');
        return describeHit(tx, ty);
    }
    // describeHit is the same for breaking it.
    function describeHit(tx, ty) {
        const t = getTile(tx, ty), info = mineable.get(t);
        if (!info || editBlocked(tx, ty) || shine && t === 10) return null;
        if (t === MINE_DOOR && !mines.some((m) => m.tx === tx && m.ty === ty && myName && m.owner === myName)) return null;
        if (info.need && !miningPower(t)) return { act: '', tx, ty, text: 'Aqui precisa de ' + TOOL_NAME(info.need, info.need_kind === 2) };
        return { act: 'hit', tx, ty, tile: t, hp: info.hp, natural: NATURAL.has(t), space: !NATURAL.has(t), text: NATURAL.get(t) || 'desmontar', chore: 'hit' };
    }
    function describeMob(m, hitOnly) {
        const at = { mob: m, tx: Math.floor(m.x / tileSize), ty: Math.floor(m.y / tileSize) };
        const stray = STRAY[m.type], treat = stray && stray[0].find((id) => inventory.get(id) > 0);
        if (stray && (treat || !shine)) return Object.assign(at, { act: 'use', chore: '', text: treat ? 'dar ' + UI.itemName(treat).toLowerCase() + ' ao ' + stray[1] : 'chamar o ' + stray[1] });
        if (shine) return Object.assign(at, { act: 'speak', chore: '', text: 'conversar (' + UI.beastName(m.type) + ')' });
        const tame = TAME[m.type], eats = tame && knows(tame[1]) && (tame[0] === 16 ? 'grãos' : 'trigo');
        if (eats && !hitOnly && inventory.get(tame[0])) return Object.assign(at, { act: 'use', text: 'oferecer ' + eats, chore: '' });
        return Object.assign(at, { act: 'hit', chore: 'hunt', text: ((mobTypes.get(m.type) || {}).mood === 0 ? 'atacar' : 'caçar') + (eats ? ' (com ' + eats + ', daria para amansar)' : '') });
    }
    // Of a village: knocking at a home, and what is going up.
    const knockTarget = (b) => { const n = npcs.find((x) => x.id === b.id), d = doorOf(b); return n ? { act: 'knock', tx: d[0], ty: d[1], folk: b.id, text: 'bater à porta de ' + n.name, chore: '' } : null; };
    const siteTarget = (b) => { const d = doorOf(b); return { act: 'town', tx: d[0], ty: d[1], venue: b.id, text: 'ver a obra d' + venueIs(b), chore: '' }; };
    const goTo = (w) => ({ act: 'go', x: w.x, y: w.y, tx: Math.floor(w.x / tileSize), ty: Math.floor(w.y / tileSize), text: '', chore: 'go' });

    // spotOf is where a target is now, or null when it's gone.
    function spotOf(t) {
        if (t.act === 'go') return [t.x, t.y];
        if (t.npc) return npcSeen(t.npc) ? [t.npc.x, t.npc.y] : null;
        if (t.hand) { const d = hands.get(t.hand); return d ? [d.x, d.y] : null; }
        if (t.pet) { const a = pets.get(t.pet); return a ? [a.x, a.y] : null; }
        if (t.id) { const o = others.get(t.id); return o ? [o.x, o.y] : null; }
        if (t.mob) {
            if (![...mobs.values()].includes(t.mob)) return null;
            t.tx = Math.floor(t.mob.x / tileSize); t.ty = Math.floor(t.mob.y / tileSize);
        } else if (t.act === 'hit' && getTile(t.tx, t.ty) !== t.tile) return null;
        return [(t.tx + 0.5) * tileSize, (t.ty + 0.5) * tileSize];
    }
    const reachOf = (t) => (t.act === 'talk' ? TALK_REACH - 10 : t.act === 'meet' ? MEET_REACH - 10 : t.act === 'pet' || t.act === 'hand' ? 74 : mineRange - 2);
    function inReach(t) {
        const s = spotOf(t);
        return !!s && Math.hypot(s[0] - me.x, s[1] - me.y) <= reachOf(t);
    }
    const spotName = (t) => (t.mob || t.npc || t.id || t.pet || t.hand ? '' : t.tx + ',' + t.ty);

    // pointTarget is what a click would do: never null.
    function pointTarget() {
        const w = mouseWorld(), tx = Math.floor(w.x / tileSize), ty = Math.floor(w.y / tileSize);
        if (flying() || myVehicle === TRAIN) return goTo(w);
        const n = npcs.find((x) => npcSeen(x) && under(x));
        if (n) return { act: 'talk', npc: n, text: 'falar com ' + n.name, chore: '' };
        for (const [id, o] of others) if (under(o)) return { act: 'meet', id, text: 'ensinar ou dar algo a ' + o.name, chore: '' };
        const mob = mobUnder(w) || mobAtTile(tx, ty);
        if (mob) return describeMob(mob);
        for (const [id, d] of hands) if (under(d)) return handTarget(id, d);
        if (holding) {
            const p = placeAt(tx, ty);
            if (p && (p.tile === 93 || p.tile === DERRICK || !GATHER.has(getTile(tx, ty)))) return p;
        }
        if (afloat() && isWater(getTile(tx, ty))) return goTo(w);
        // A home seen from outside is only a way in, wherever it is clicked, and
        // from inside its door is the way out. Improving it or taking it down is
        // another command: R, or its button.
        const home = homeAt(w.x, w.y), door = home && doorOf(home), whose = home && (home.owner === myName ? 'casa' : 'casa de ' + home.owner);
        if (home && home.kind === 5) {
            if (home !== homeAt(me.x, me.y)) return Object.assign(goTo({ x: (door[0] + 0.5) * tileSize, y: (door[1] - 0.5) * tileSize }), { text: 'entrar n' + venueIs(home) });
            if (door[0] === tx && door[1] === ty) return Object.assign(goTo({ x: (door[0] + 0.5) * tileSize, y: (door[1] + 1.5) * tileSize }), { text: 'sair d' + venueIs(home) });
            return describe(tx, ty) || goTo(w);
        }
        if (home && home !== homeAt(me.x, me.y)) return Object.assign(goTo({ x: (door[0] + 0.5) * tileSize, y: (door[1] - 0.5) * tileSize }), { text: home.owner === myName ? 'entrar em casa' : 'entrar na ' + whose });
        if (home && door[0] === tx && door[1] === ty) return Object.assign(goTo({ x: (door[0] + 0.5) * tileSize, y: (door[1] + 1.5) * tileSize }), { text: home.owner === myName ? 'sair de casa' : 'sair da ' + whose });
        // An open door is to go through. T or its button closes it.
        if (getTile(tx, ty) === DOOR_OPEN) return through(tx, ty);
        // Riding, a rock is just more ground. One close by still breaks, by holding
        // the button on it.
        if (riding() && (rideOver(getTile(tx, ty), ty) || !describe(tx, ty) && rideOver(getTile(tx, ty + 1), ty + 1))) {
            const t = goTo(w), hit = describeHit(tx, ty);
            return hit && hit.act && inReach(hit) ? Object.assign(t, { text: 'passar por cima (segure para quebrar)' }) : t;
        }
        const at = describe(tx, ty);
        if (at) return at;
        // Farm buildings are taller than their land too.
        for (let up = 1; up <= 2; up++) { const f = farmAt(tx, ty + up); if (f && f.ty === ty + up) return farmTarget(f); }
        // Trees and rocks are drawn taller than the tile they stand on.
        for (let up = 1; up <= 2; up++) {
            const t = getTile(tx, ty + up);
            if (t === 10 || t === 247 || t === 249 || t === SPIRIT || t === STAR_TREE || t === PORTAL || t === SECRET || up === 1 && (NATURAL.has(t) || t === 73 || t === 83 || t === 84 || t === 86 || t > 94 && t < 99 || TALL.has(t))) { const d = describe(tx, ty + up); if (d) return d; }
        }
        // A finger isn't as sharp as a cursor: something right beside it will do.
        if (byTouch) {
            let near = null, nearD = 10;
            for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) {
                const d = Math.hypot(Math.max(x * tileSize - w.x, 0, w.x - (x + 1) * tileSize), Math.max(y * tileSize - w.y, 0, w.y - (y + 1) * tileSize));
                const t = d < nearD && getTile(x, y) !== DOOR_OPEN && !isWater(getTile(x, y)) && describe(x, y);
                if (t && t.act && !t.space) { near = t; nearD = d; }
            }
            if (near) return near;
        }
        // Pets come last: one that sits in front of a chest isn't in the way. Those
        // out with their owner are always underfoot, so a click goes through them:
        // E or P is for them.
        for (const [id, a] of pets) if (!a.along && petUnder(a, w)) return petTarget(id, a);
        return goTo(w);
    }
    const handTarget = (id, d) => ({ act: 'hand', hand: id, text: 'falar com ' + d.name, chore: '' });
    const petTarget = (id, a) => ({ act: 'pet', pet: id, text: 'fazer carinho em ' + a.name, chore: '' });
    function petUnder(a, w) {
        const v = viewPos(a, performance.now()), more = byTouch ? 7 : 0;
        return Math.abs(w.x - v.x) < 13 + more && w.y > v.y - 22 - more && w.y < v.y + 12 + more;
    }
    // myPet is the player's own that is closest, to look after.
    function myPet() {
        let best = null, bestD = 96;
        for (const [id, a] of pets) { const d = Math.hypot(a.x - me.x, a.y - me.y); if (a.mine && d < bestD) { best = id; bestD = d; } }
        return best;
    }
    // through is the way to the other side of an open door.
    function through(tx, ty) {
        const free = (x, y) => { const t = getTile(x, y); return t !== -1 && !solidSet.has(t); };
        const wide = free(tx - 1, ty) && free(tx + 1, ty) && !(free(tx, ty - 1) && free(tx, ty + 1));
        const dx = wide ? (me.x / tileSize < tx + 0.5 ? 1 : -1) : 0, dy = wide ? 0 : me.y / tileSize < ty + 0.5 ? 1 : -1;
        const one = free(tx + dx, ty + dy), far = one && free(tx + 2 * dx, ty + 2 * dy) ? 2 : one ? 1 : 0, to = [tx + far * dx, ty + far * dy]; // two steps: clear of it, to close it
        return Object.assign(goTo({ x: (to[0] + 0.5) * tileSize, y: (to[1] + 0.5) * tileSize }), { tx, ty, text: 'passar pela porta' });
    }
    // openDoor finds one close by that could be closed.
    function openDoor() {
        let best = null, bestD = 70;
        tilesAround(70, (t, tx, ty) => {
            const d = Math.hypot((tx + 0.5) * tileSize - me.x, (ty + 0.5) * tileSize - me.y);
            if (t === DOOR_OPEN && d < bestD && d > 28) { best = [tx, ty]; bestD = d; }
        });
        return best;
    }

    const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
    // frontTile is the tile the player is facing.
    function frontTile() {
        const [dx, dy] = DIRS[me.dir || 'down'];
        return [Math.floor(me.x / tileSize) + dx, Math.floor(me.y / tileSize) + dy];
    }
    // keyTarget is what E would do or, with hitOnly, the space bar: the best
    // thing in front of the player or close by. Null when there is nothing.
    function keyTarget(hitOnly) {
        if (flying()) return null;
        const [fx, fy] = DIRS[me.dir || 'down'], px = me.x + fx * 30, py = me.y + fy * 30;
        let best = null, bestScore = Infinity;
        const offer = (t, score) => { if (t && score < bestScore) { best = t; bestScore = score; } };
        const front = (x, y) => Math.hypot(x - px, y - py), g = gun();
        if (!hitOnly && holding) {
            const at = frontTile(), p = placeAt(...at);
            if (p && (p.tile === 93 || p.tile === DERRICK || !GATHER.has(getTile(...at)))) return p;
        }
        if (!(shine && hitOnly)) for (const m of mobs.values()) {
            if (STRAY[m.type] && (hitOnly || Math.hypot(m.x - me.x, m.y - me.y) > mineRange - 4)) continue;
            const t = describeMob(m, hitOnly), mood = (mobTypes.get(m.type) || {}).mood;
            if (!inReach(t)) {
                // Far away, but in front and with something to shoot.
                const dx = m.x - me.x, dy = m.y - me.y, d = Math.hypot(dx, dy);
                if (g && d < g.reach && (dx * fx + dy * fy) / d > 0.6 && canShoot(m.x, m.y)) offer(describeMob(m, true), 200 + d);
                continue;
            }
            // A beast comes before anything else. Those that mind their own
            // business are only hit on purpose.
            if (t.act === 'hit' && mood === 2 && !hitOnly) { t.space = true; offer(t, 150 + front(m.x, m.y)); }
            else offer(t, front(m.x, m.y) - (mood === 0 && !shine ? 120 : 30));
        }
        if (!hitOnly && !afloat()) {
            for (const n of npcs) if (npcSeen(n) && Math.hypot(n.x - me.x, n.y - me.y) < 74) offer({ act: 'talk', npc: n, text: 'falar com ' + n.name, chore: '' }, front(n.x, n.y) - 24);
            for (const [id, o] of others) if (Math.hypot(o.x - me.x, o.y - me.y) < 64) offer({ act: 'meet', id, text: 'ensinar ou dar algo a ' + o.name, chore: '' }, front(o.x, o.y) + 16);
            for (const [id, d] of hands) if (Math.hypot(d.x - me.x, d.y - me.y) < 60) offer(handTarget(id, d), front(d.x, d.y) + 20);
            for (const [id, a] of pets) if (Math.hypot(a.x - me.x, a.y - me.y) < 66) offer(petTarget(id, a), 90 + front(a.x, a.y)); // anything else goes first
        }
        tilesAround(70, (tile, tx, ty) => {
            const t = hitOnly ? describeHit(tx, ty) : describe(tx, ty), score = front((tx + 0.5) * tileSize, (ty + 0.5) * tileSize);
            if (!t || score > 63) return;
            offer(t, score + (!t.act ? 260 : isWater(tile) ? 60 : t.space ? (hitOnly ? 12 : 140) : 0));
        });
        // The space bar shoots only when there is nothing to hit by hand.
        if (best && best.mob && !inReach(best)) best.far = best.space = true;
        return best && hitOnly && best.act !== 'hit' ? null : best;
    }

    // perform does what a target says, except for hitting: that takes a while.
    function perform(t) {
        if (t.act === 'talk') ask('talk', { npc: t.npc.id });
        else if (t.act === 'meet') ask('meet', { to: t.id });
        else if (t.act === 'pet') ask('pet', { npc: t.pet, n: 1 });
        else if (t.act === 'hand') talkToHand(hands.get(t.hand));
        else if (t.act === 'knock') ask('knock', { npc: t.folk });
        else if (t.act === 'town') ask('town', { npc: t.venue, n: 1 });
        else if (t.act === 'station') UI.openMenu('craft', t.station);
        else if (t.act === 'place') ask('place', { tx: t.tx, ty: t.ty, item: t.item });
        else if (t.act === 'speak') ask('speak', t.mob ? { npc: [...mobs].find(([, m]) => m === t.mob)[0] } : { tx: t.tx, ty: t.ty });
        else if (t.act === 'use') ask('interact', { tx: t.tx, ty: t.ty });
    }

    // talkToHand: whoever they work for gives them orders; others get a word.
    const HAND_SAYS = [['A terra está boa este ano.', 'Aqui se come bem!', 'Bom dia! Muito trabalho hoje.', 'Os bichos já me conhecem.', 'Gosto deste lugar.'], ['Estou de folga. Quer alguma coisa?'], ['Hoje ainda não recebi…']];
    function talkToHand(d) {
        if (!d) return;
        const says = HAND_SAYS[d.waits ? 2 : d.job ? 0 : 1];
        d.said = { text: says[Math.floor(Math.random() * says.length)], until: performance.now() + 3000 };
        if (d.mine) ask('barn', { npc: d.barn, n: 1 }); else sfx('talk');
    }

    // pressKey starts what E does or, with hit, the space bar.
    function pressKey(hit) {
        usingMouse = false;
        job = null;
        if (hit) { hitting = true; pulse = 2; return; }
        using = { chore: '', last: '' };
        const t = keyTarget(false);
        if (!t || t.space || !t.act) { if (holding) explainBlocked(...frontTile()); return; }
        using.chore = t.act === 'hit' ? 'hit' : t.chore;
        if (t.act === 'hit') { pulse = 2; return; }
        using.last = spotName(t);
        perform(t);
    }
    // keyWork goes on while a key is held: the same chore on the next tile, or
    // more blows. Returns what is being hit.
    function keyWork() {
        if (hitting || (pulse > 0 && !using)) return keyTarget(true);
        if (!using && !pulse) return null;
        const t = keyTarget(false);
        if (!t || t.space) return null;
        if (t.act === 'hit') return !using || using.chore === 'hit' ? t : null;
        if (using && using.chore && t.chore === using.chore && spotName(t) !== using.last) {
            using.last = spotName(t);
            perform(t);
        }
        return null;
    }

    // --- Jobs ---
    // A click gives the player a job: walk up to something and do it. Moving
    // with the keys, or another click, gives it up.
    let job = null; // {t, path, ticks, walked, still, x, y, tile}
    function startJob(t) { job = { t, path: null, ticks: 0, tries: 0, still: 0 }; }
    function endJob() {
        if (press && job) press.last = spotName(job.t);
        job = null;
    }
    // runJob takes one step. Returns {move} or {hit}.
    function runJob(walking) {
        const t = job.t;
        // The button is held: follow the cursor. On the way through a door it has to
        // move first, or a slow click would forget where it was going.
        if (t.act === 'go' && press && press.chore === 'go' && job.ticks % 4 === 3 && !(t.text && Math.hypot(mouseScreenX - press.x, mouseScreenY - press.y) < 24)) {
            const w = mouseWorld(), old = t.tx + ',' + t.ty;
            Object.assign(t, goTo(w));
            job.held = true;
            if (job.direct || old !== t.tx + ',' + t.ty) job.path = null;
        }
        const s = spotOf(t);
        if (!s || ++job.ticks > 1200) { endJob(); return {}; }
        const d = Math.hypot(s[0] - me.x, s[1] - me.y), arrived = job.path && !job.path.length;
        if (t.act !== 'go') {
            // Come closer before shooting: creatures don't stand still.
            t.far = !!t.mob && t.act === 'hit' && d > reachOf(t) && d < ((gun() || {}).reach > 600 ? (t.far ? 460 : 390) : t.far ? 300 : 230) && canShoot(t.mob.x, t.mob.y);
            // Close enough at first is close enough; once on the way, go right up to it.
            if (t.far || d <= (job.path && !arrived ? 58 : reachOf(t))) {
                job.path = null;
                if (t.act === 'hit') return { hit: t };
                perform(t);
                endJob();
                return {};
            }
        }
        if (walking) { job = null; return {}; }
        if (myVehicle === TRAIN) return driveTo(s);
        if (myVehicle === PLANE) return flyTo(s);
        const tile = Math.floor(s[0] / tileSize) + ',' + Math.floor(s[1] / tileSize);
        if (!job.path || (job.tile !== tile && job.ticks % 6 === 0)) {
            const direct = t.act === 'go' && straightTo(s[0], s[1], job.held);
            job.direct = !!direct;
            job.path = direct ? [direct] : route((Math.floor(s[0] / tileSize) + 0.5) * tileSize, (Math.floor(s[1] / tileSize) + 0.5) * tileSize, t.act === 'go' ? 8 : 58);
            job.tile = tile;
        }
        const move = follow(job.path);
        if (move) {
            // Something in the way that wasn't there: look for another way.
            if (Math.hypot(me.x - job.x, me.y - job.y) < 0.5) { if (++job.still > 8) { job.still = 0; job.path = null; if (++job.tries > 3) endJob(); } }
            else job.still = 0;
            if (job) { job.x = me.x; job.y = me.y; }
            return { move };
        }
        if (t.act === 'go') { if (!press || press.chore !== 'go') endJob(); }
        else if (t.mob || t.npc || t.id || t.pet || t.hand) { if (++job.tries > 60) endJob(); else job.path = null; }
        else if (!inReach(t)) {
            // The middle of a lake: the closest water will do.
            let near = null, nearD = Infinity;
            if (isWater(getTile(t.tx, t.ty))) tilesAround(mineRange - 4, (w, tx, ty) => { const k = Math.hypot(tx - t.tx, ty - t.ty); if (isWater(w) && k < nearD) { near = [tx, ty]; nearD = k; } });
            if (near) [t.tx, t.ty] = near;
            else { log('sys', 'Não dá para chegar lá.'); endJob(); }
        }
        return {};
    }
    // driveTo steers a train to the rails closest to a point. The server follows
    // the bends; here it's only which way to take at the next crossing, and when
    // to brake.
    function driveTo(s) {
        const tx = Math.floor(me.x / tileSize), ty = Math.floor(me.y / tileSize), at = (p) => [Math.floor(p[0] / tileSize), Math.floor(p[1] / tileSize)];
        const path = [[tx, ty], ...route(s[0], s[1], 8).map(at)];
        const pace = me.pace || 0, brake = (path.length - 1.5) * tileSize < pace ** 2 / 2200;
        if (path.length < 2) { // there, or as close as the rails go
            if (pace < 5 && (!press || press.chore !== 'go')) endJob();
            return {};
        }
        const way = (i) => [path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]], first = way(0);
        const hold = (d) => ({ move: { l: d[0] < 0, r: d[0] > 0, u: d[1] < 0, d: d[1] > 0 } });
        const ahead = DIRS[me.dir || 'right'];
        for (let i = 1; pace > 60 && i < Math.min(8, path.length - 1); i++) { // standing still, first of all get going
            const [x, y] = path[i], was = way(i - 1), turn = way(i);
            if (was[0] !== ahead[0] || was[1] !== ahead[1]) break; // the way bends before that
            if ([[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => isRail(getTile(x + a, y + b))).length < 3) continue;
            return brake && (i > 1 || turn[0] === was[0] && turn[1] === was[1]) ? {} : hold(turn);
        }
        return brake ? {} : hold(first);
    }
    // flyTo sends a plane to a point, and lets go once over it. The server steers.
    function flyTo(s) {
        if (Math.hypot(s[0] - me.x, s[1] - me.y) < 90 && !(press && press.chore === 'go')) { endJob(); return {}; }
        return { move: { to: [Math.floor(s[0] / tileSize), Math.floor(s[1] / tileSize)] } };
    }
    // follow goes straight, at any angle, to the farthest point of a path that is
    // in plain sight, and lands right on the last one. Null at the end.
    function follow(path) {
        const step = speed * tickMS / 1000;
        for (let i = 0; i < 30 && path.length > 1 && freeTowards(path[1][0], path[1][1]) === Infinity; i++) path.shift();
        while (path.length) {
            const dx = path[0][0] - me.x, dy = path[0][1] - me.y, d = Math.hypot(dx, dy);
            if (d > (path.length > 1 ? Math.max(5, step * 0.55) : 2)) {
                // Tight against something: get in line with the gap first.
                const tight = freeTowards(path[0][0], path[0][1], 0) !== Infinity;
                const ax = tight ? Math.max(-step, Math.min(step, dx)) : dx, ay = tight ? Math.max(-step, Math.min(step, dy)) : dy;
                const k = FULL_AIM * (path.length > 1 ? 1 : Math.min(1, d / step)) / Math.hypot(ax, ay), vx = Math.round(ax * k), vy = Math.round(ay * k);
                // The keys go along, for whatever only understands those.
                return { vx, vy, l: vx < -380, r: vx > 380, u: vy < -380, d: vy > 380, settling: path.length === 1 && d < 16 };
            }
            path.shift();
        }
        return null;
    }
    // freeTowards is how far the body can go in a straight line towards a point
    // before something stops it, Infinity if nothing does. slack is how much
    // room to leave around it.
    function freeTowards(x, y, slack = 1) {
        const dx = x - me.x, dy = y - me.y, d = Math.hypot(dx, dy), n = Math.ceil(d / 3);
        for (let i = 1; i <= n; i++) {
            if (solidAt(me.x + dx * i / n, me.y + dy * i / n, slack)) return d * (i - 1) / n;
        }
        return Infinity;
    }
    // straightTo is where to walk without looking for a way: the very point, if
    // nothing is before it. With the button held it's enough that the next few
    // steps are free, or the way would change with every tree under the cursor.
    function straightTo(x, y, held) {
        const free = freeTowards(x, y);
        if (free === Infinity) return [x, y];
        if (!held || free < Math.max(96, speed * 0.4)) return null;
        const d = Math.hypot(x - me.x, y - me.y);
        return [me.x + (x - me.x) * free / d, me.y + (y - me.y) * free / d];
    }
    // route finds a way (A*) to within reach of a point, or to the closest place
    // to it. Returns the middles of the tiles to go through.
    function route(gx, gy, reach) {
        const W = 1 << 16, mid = (v) => (v + 0.5) * tileSize;
        const far = (x, y) => Math.max(0, Math.hypot(mid(x) - gx, mid(y) - gy) - reach) / tileSize;
        const sx = Math.floor(me.x / tileSize), sy = Math.floor(me.y / tileSize), start = sy * W + sx;
        const from = new Map([[start, -1]]), cost = new Map([[start, 0]]), closed = new Set(), heap = [[far(sx, sy), start]];
        const push = (n) => {
            let i = heap.push(n) - 1;
            while (i > 0 && heap[(i - 1) >> 1][0] > heap[i][0]) { const p = (i - 1) >> 1; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
        };
        const pop = () => {
            const top = heap[0], last = heap.pop();
            if (heap.length) {
                heap[0] = last;
                for (let i = 0; ;) {
                    let c = 2 * i + 1;
                    if (c >= heap.length) break;
                    if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
                    if (heap[c][0] >= heap[i][0]) break;
                    [heap[c], heap[i]] = [heap[i], heap[c]]; i = c;
                }
            }
            return top[1];
        };
        let best = start, bestFar = far(sx, sy);
        while (heap.length && closed.size < 5000) {
            const k = pop();
            if (closed.has(k)) continue;
            closed.add(k);
            const x = k % W, y = (k - x) / W, f = far(x, y);
            if (f < bestFar) { best = k; bestFar = f; }
            if (f <= 0) break;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                if ((!dx && !dy) || stops(x + dx, y + dy) || (dx && dy && (myVehicle === TRAIN || stops(x + dx, y) || stops(x, y + dy)))) continue;
                const n = (y + dy) * W + x + dx, c = cost.get(k) + (dx && dy ? 1.42 : 1);
                if (cost.has(n) && cost.get(n) <= c) continue;
                cost.set(n, c); from.set(n, k);
                push([c + far(x + dx, y + dy), n]);
            }
        }
        const path = [];
        for (let k = best; k !== start && k >= 0; k = from.get(k)) path.unshift([mid(k % W), mid(Math.floor(k / W))]);
        return path;
    }

    // mouseWork gives the next job while the button is held: the same chore on
    // whatever the cursor passes over.
    function mouseWork() {
        if (press.wait && press.wait.act === 'go') { // rails and roads: moving on means walking, not taking them apart
            const w = mouseWorld();
            if (Math.floor(w.x / tileSize) !== press.wait.tx || Math.floor(w.y / tileSize) !== press.wait.ty) { startJob(goTo(w)); press.wait = null; return; }
        }
        if (press.wait && performance.now() - press.at > 350) {
            const t = describeHit(press.wait.tx, press.wait.ty);
            press.wait = null;
            if (t && t.act) startJob(t); else if (t) log('sys', t.text + '.');
            return;
        }
        if (job || press.wait || !press.chore || press.chore === 'go') return;
        const w = mouseWorld(), t = press.button === 2 ? placeAt(Math.floor(w.x / tileSize), Math.floor(w.y / tileSize)) : pointTarget();
        if (t && t.act && t.chore === press.chore && (t.mob || spotName(t) !== press.last)) startJob(t);
    }

    // --- Fishing ---
    let reeling = false;
    // reel tells the server the fishing button went down or up.
    function reel(hold) {
        if (hold === reeling || (hold && !fishing)) return;
        reeling = hold;
        ask('reel', { hold });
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
        if (msg.item) { sfx('catch'); UI.toast('Você pescou', UI.itemName(msg.item), msg.item); }
        else if (msg.lost) { sfx('splash'); log('sys', 'O peixe escapou!'); }
    }
    // bestTool returns the strongest tool of a kind in the backpack, or null.
    function bestTool(kind) {
        let best = null;
        for (const t of tools) if (t.kind === kind && inventory.get(t.item) > 0 && (!t.fuel || inventory.get(t.fuel) > 0) && (!best || t.power > best.power)) best = t;
        return best;
    }

    const el = UI.el;

    // --- The clans and other players ---
    const TALK_REACH = 150, MEET_REACH = 120;
    const npcSeen = (n) => n.x !== undefined && !n.inside && performance.now() - n.seenAt < 1000;
    // under: is the cursor on someone drawn at this position, head to feet?
    function under(rec) {
        const w = mouseWorld(), v = viewPos(rec, performance.now());
        const more = byTouch ? 8 : 0; // around a finger
        return w && Math.abs(w.x - v.x) < 16 + more && w.y > v.y - 36 - more && w.y < v.y + 15 + more;
    }

    // --- Windows the server opens ---
    let popSpot = null; // () => [x, y, reach]: walking away closes the window
    const tileSpot = (tx, ty) => () => [(tx + 0.5) * tileSize, (ty + 0.5) * tileSize, mineRange + 24];
    function openPopup(spot) { popSpot = spot; UI.closeMenu(); job = null; }

    // --- Chat ---
    let chatOpen = false;
    let chatInput = null;

    function openChat() {
        if (!chatInput) {
            chatInput = el('input');
            Object.assign(chatInput, { id: 'chatbox', type: 'text', maxLength: 200, placeholder: 'Diga algo para todos', autocomplete: 'off' });
            document.body.appendChild(chatInput);
        }
        chatInput.style.display = 'block';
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
        if (text) ask('chat', { text });
        closeChat();
    }

    let debugOpen = false; // F3

    const GUEST = 'Visitante';
    // sync makes a map hold what came in a list, and nothing else.
    function sync(map, list, set) {
        const seen = new Set();
        for (const s of list || []) {
            seen.add(s.id);
            let rec = map.get(s.id);
            if (!rec) map.set(s.id, rec = {});
            set(rec, s);
        }
        for (const id of Array.from(map.keys())) if (!seen.has(id)) map.delete(id);
    }
    function setOther(rec, o) {
        rec.name = o.name || GUEST + ' ' + o.id.slice(1);
        rec.from = o.name || 'convidado-' + o.id; // how chat names them
        rec.look = o.look;
        rec.plays = !!o.plays;
        rec.side = o.side || 0; rec.wear = o.wear || 0; rec.pack = o.pack || 0; rec.torch = !!o.torch; rec.brave = !!o.brave; rec.host = o.host || '';
        rec.work = o.m ? { tx: o.mx || 0, ty: o.my || 0 } : null;
        rec.vehicle = o.vehicle || 0;
        rec.sleep = o.sleep || 0;
        rec.away = !!o.away; rec.light = !!o.li; rec.form = o.form || 0;
        rec.fish = o.f ? { state: o.f, tx: o.fx, ty: o.fy } : null;
        moveTo(rec, o.x, o.y, performance.now());
    }

    // --- WebSocket ---
    // The session token (set by the login overlay in index.html) binds the
    // socket to an account so the server loads its saved player. Guests
    // have no token and get an ephemeral, unsaved session.
    const wsProto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const mcToken = sessionStorage.getItem('mc_token') || '';
    const ws = new WebSocket(wsProto + '//' + location.host + '/ws' + (mcToken ? '?token=' + encodeURIComponent(mcToken) : ''));

    ws.addEventListener('close', () => {
        me = null;
        document.body.append(el('div', 'overlay show', [el('div', 'panel window', [
            el('h2', '', ['A conexão caiu']), el('p', '', ['O servidor parou de responder.']),
            UI.button('main', ['Entrar de novo'], () => location.reload()),
        ])]));
    });
    ws.addEventListener('error', () => log('err', 'Erro de conexão'));

    const buildKey = (b) => b.kind + ':' + b.id;
    const byID = (list) => new Map((list || []).map((x) => [x.id, x]));

    const ON = {
        welcome(msg) {
            tickMS = msg.tick_ms; speed = msg.speed;
            worldW = msg.world_w; worldH = msg.world_h;
            tileSize = msg.tile_size; chunkSize = msg.chunk_size;
            mapCW = msg.map_cw; mapCH = msg.map_ch;
            playerW = msg.player_w; playerH = msg.player_h;
            solidSet = new Set(msg.solid_tiles); boulders = new Set(msg.boulders);
            mineable = byID(msg.mineable_tiles);
            tools = msg.tools || [];
            crops = msg.crops || [];
            // Seeds come first. The hoe goes with them: it is used on the ground.
            placeables = (msg.placeable_items || []).concat({ item: HOE, tile: 20 }).slice().sort((a, b) => !cropOfSeed(a.item) - !cropOfSeed(b.item));
            recipes = msg.recipes || [];
            tree = (msg.knowledge || []).map((k) => Object.assign(k, { needs: k.needs || [], practice: k.practice || [] }));
            eras = msg.eras || [];
            bookBase = msg.books; bookCost = msg.book_cost || [];
            const printCost = msg.print_cost || [], printCopies = msg.print_copies;
            food = new Map((msg.food || []).map((f) => [f.item, f.count]));
            const worth = new Map(Object.entries(msg.worths || {}).map(([id, n]) => [Number(id), n]));
            vehicles = new Map((msg.vehicles || []).map((v) => [v.type, v]));
            for (const m of msg.mob_types || []) mobTypes.set(m.id, m);
            for (const a of msg.animal_types || []) animalTypes.set(a.id, a);
            mineRange = msg.mine_range;
            fireRadius = msg.fire_radius;
            camps = msg.camps || [];
            npcs = msg.npcs || [];
            for (const n of npcs) n.nth = npcs.filter((o) => o.side === n.side && o.role === n.role && o.id < n.id).length;
            places = msg.places || [];
            builds.clear();
            for (const b of msg.builds || []) builds.set(buildKey(b), b);
            const seen = new Uint8Array(Math.ceil(mapCW * mapCH / 8));
            if (msg.seen) seen.set(Uint8Array.from(atob(msg.seen), (c) => c.charCodeAt(0)).subarray(0, seen.length));
            landMap = { cells: msg.overview, cell: msg.map_cell, w: mapCW * chunkSize, h: mapCH * chunkSize, cw: mapCW, chunk: chunkSize, seen, version: 0, camps, builds, places, mines: [], heard: msg.heard || [] };
            myName = msg.name || '';
            me = { id: msg.id, x: msg.x, y: msg.y, look: msg.look, from: myName || 'convidado-' + msg.id, side: msg.side || 0, wear: 0 };
            try { bundleAt = JSON.parse(sessionStorage.getItem('mc_bundle_' + myName)); } catch (e) { bundleAt = null; }
            UI.start({
                ask,
                slot: (i, take) => { if (take) holding = false; pickSlot(i); },
                action: (key) => quickAction(key.toLowerCase()),
                pause: () => setPaused(true),
                act: actButton,
                chat: openChat,
                sound: () => { toggleSound(); return !Sound.muted; },
                soundOn: () => !Sound.muted,
                leave: () => { sessionStorage.removeItem('mc_token'); location.reload(); },
                use: tryUse,
                goTo: (spot) => { seeking = spot; },
                npc: (id) => npcs.find((n) => n.id === id), era: clanEra,
                toBoard: (side) => { const c = camps[side]; seeking = [(c[0] + BOARD_AT[0] + 0.5) * tileSize, (c[1] + BOARD_AT[1] + 1.5) * tileSize]; },
                blink: (tx, ty) => { UI.closeMenu(); UI.closePopup(); job = null; ask('blink', { tx, ty }); },
                realm: (n) => ask('realm', { n }),
                fly: (spot) => { const [x, y] = above(spot); ask('fly_to', { tx: Math.floor(x / tileSize), ty: Math.floor(y / tileSize) }); },
                closed: () => { popSpot = null; if (paused) setPaused(false); },
                look: (code) => { me.look = code; ask('set_look', { look: code }); },
                begin: (side) => { me.side = side; ask('begin', { n: side }); sfx('learn'); },
            }, { version: msg.version, recipes, tree, eras, bookBase, bookCost, printCost, printCopies, food, worth, crops, personal: new Set(msg.personal || []), itemsPlaced: new Set(placeables.map((p) => p.item)) });
            log('sys', 'Boas-vindas' + (myName ? ', ' + myName : '') + '! ' + (byTouch ? 'Os controles estão em Bolsa, na aba Ajuda.' : 'Aperte ? para ver os controles.'));
            if (msg.new_look || !msg.began) UI.begin(msg.look, !!msg.new_look, !msg.began);
            startTick();
        },

        chunk(msg) {
            chunks.set(chunkKey(msg.cx, msg.cy), Uint16Array.from(msg.tiles));
            const i = msg.cy * mapCW + msg.cx;
            if (msg.cy < mapCH && !(landMap.seen[i >> 3] & (1 << (i & 7)))) { landMap.seen[i >> 3] |= 1 << (i & 7); landMap.version++; }
            groundChanged(msg.cx * chunkSize, msg.cy * chunkSize, (msg.cx + 1) * chunkSize - 1, (msg.cy + 1) * chunkSize - 1);
        },

        chunk_delta(msg) {
            const c = chunks.get(chunkKey(msg.cx, msg.cy)), gx = msg.cx * chunkSize + msg.lx, gy = msg.cy * chunkSize + msg.ly;
            if (c) {
                if (me) soundOfChange(c[msg.ly * chunkSize + msg.lx], msg.tile, gx, gy);
                c[msg.ly * chunkSize + msg.lx] = msg.tile;
                groundChanged(gx, gy, gx, gy);
            }
            if (predictedMine && gx === predictedMine.tx && gy === predictedMine.ty) predictedMine = null;
        },

        tick(msg) {
            if (!me) return;
            const now = performance.now();
            // A big jump: the server moved us, and old inputs don't count.
            const far = Math.hypot(msg.x - me.x, msg.y - me.y) > tileSize * 8;
            if (far) jump = { x: me.x, y: me.y, at: now };
            auto = !!msg.auto; nano = msg.nano || 0;
            if (carried()) beginGlide(me, now);
            me.pace = Math.hypot(msg.x - me.x, msg.y - me.y) * 1000 / tickMS;
            me.x = msg.x; me.y = msg.y;
            serverAck = msg.seq;
            while (pending.length && pending[0].seq <= serverAck) pending.shift();
            if (far) pending.length = 0;
            myVehicle = msg.vehicle || 0;
            speed = msg.speed || (myVehicle === GUEST_ABOARD ? 0 : speed);
            for (const inp of pending) stepPhysics(me, inp, tickMS / 1000);
            // Energy, and a flash when it drops at once (work costs 1 or 2).
            if (msg.hp <= hp - 3) { hurtUntil = now + 180; sfx('hurt'); }
            hp = msg.hp; maxHP = msg.max_hp;
            chill = msg.chill || 0; bagCap = msg.bag;
            me.wear = msg.wear || 0; me.pack = msg.pack || 0; me.torch = !!msg.torch; me.brave = !!msg.brave; me.plays = !!msg.plays; me.away = paused;
            mySleep = msg.sleep || 0;
            if (typeof msg.tod === 'number') timeOfDay = msg.tod;
            sync(others, msg.others, setOther);
            sync(ground, msg.ground_items, (rec, g) => Object.assign(rec, g));
            sync(mobs, msg.mobs, (rec, m) => {
                if (rec.hp !== undefined && m.hp < rec.hp) { rec.flashUntil = now + 140; Sound.cry(m.type, 'hurt', m.x, m.y); if (!(struck && now - struck.at < 200)) Sound.at('thunk', m.x, m.y); }
                rec.type = m.type; rec.hp = m.hp; rec.coat = m.id % 6;
                moveTo(rec, m.x, m.y, now);
            });
            sync(robots, msg.robots, (rec, r) => { rec.job = r.job || 0; rec.busy = !!r.busy; rec.off = !!r.off; rec.name = r.name || ''; moveTo(rec, r.x, r.y, now); });
            sync(pets, msg.pets, (rec, a) => { rec.kind = a.kind; rec.coat = a.coat || 0; rec.name = a.name; rec.how = a.how || 0; rec.mine = !!a.mine; rec.along = !!a.along; moveTo(rec, a.x, a.y, now); });
            sync(hands, msg.hands, (rec, d) => { rec.barn = d.barn; rec.name = d.name; rec.look = d.look; rec.job = d.job || 0; rec.waits = !!d.waits; rec.mine = !!d.mine; rec.work = d.busy ? [d.tx, d.ty] : null; moveTo(rec, d.x, d.y, now); });
            airLeft = msg.air || 0;
            charge = msg.charge || 0; patched = !!msg.patch;
            sync(animals, msg.animals, (rec, a) => { rec.type = a.type; rec.ready = a.ready; moveTo(rec, a.x, a.y, now); });
            sync(projectiles, msg.projectiles, (rec, p) => {
                if (rec.x === undefined && p.type !== BALL && p.type !== BOLT && p.type !== SEEKER && p.type !== PLASMA) Sound.at('shoot', p.x, p.y);
                rec.vx = p.vx; rec.vy = p.vy; rec.type = p.type;
                moveTo(rec, p.x, p.y, now);
            });
            // Only the people nearby come.
            for (const s of msg.npcs || []) {
                const n = npcs.find((x) => x.id === s.id);
                if (!n) continue;
                if (!(now - n.seenAt < 1000)) { delete n.t0; n.doorAt = now - 1000; }
                n.seenAt = now;
                moveTo(n, s.x, s.y, now);
                n.face = ['down', 'up', 'left', 'right'][s.d || 0]; n.do = s.do || 0;
                if (n.inside !== !!s.in) { if (n.inside !== undefined) { n.doorAt = now; Sound.at(n.side ? 'slide' : 'door', s.x, s.y, { gain: 0.7, inside: !!homeAt(me.x, me.y) }); } n.inside = !!s.in; }
            }
        },

        inv(msg) {
            const total = () => { let n = 0; for (const c of inventory.values()) n += c; return n; }; // to hear what comes in
            const before = total(), had = inventory.get(COIN);
            inventory.clear();
            for (const it of msg.items) inventory.set(it.id, it.count);
            syncSlots();
            if ((UI.popup === 'shop' || UI.popup === 'town') && had !== inventory.get(COIN)) sfx('coins'); else if (total() > before) sfx('pickup');
            UI.refresh();
        },

        know(msg) {
            know = { era: msg.era, known: new Set(msg.known || []), did: msg.did || {}, tongue: msg.tongue || 0 };
            UI.refresh();
        },
        learned(msg) { sfx('learn'); UI.learned(msg); },
        gave(msg) { sfx('gift'); UI.toast(msg.from + ' deu para você', UI.itemName(msg.item) + (msg.count > 1 ? ' ×' + msg.count : ''), msg.item); },
        meet(msg) { sfx('talk'); openPopup(() => { const o = others.get(msg.id); return o ? [o.x, o.y, MEET_REACH + 20] : null; }); UI.showMeet(msg, (others.get(msg.id) || {})); },
        talk(msg) {
            const n = npcs.find((x) => x.id === msg.npc), by = n && npcSeen(n) && Math.hypot(n.x - me.x, n.y - me.y) < TALK_REACH + 20, x = me.x, y = me.y;
            sfx('talk');
            openPopup(() => (by ? [n.x, n.y, TALK_REACH + 20] : [x, y, 60])); // or by telegraph
            UI.showTalk(msg, n);
        },
        home(msg) {
            const b = myHome(), d = b ? doorOf(b) : [Math.floor(me.x / tileSize), Math.floor(me.y / tileSize)];
            sfx('talk');
            const at = tileSpot(d[0], d[1]);
            openPopup(() => (b && homeAt(me.x, me.y) === b ? [me.x, me.y, 1] : at()));
            UI.showHome(msg, me.side);
        },
        stall(msg) { openPopup(tileSpot(msg.tx, msg.ty)); UI.showStall(msg); },
        shelf(msg) { if (!UI.showShelf(msg)) openPopup(tileSpot(msg.tx, msg.ty)); },
        factory(msg) { if (!UI.showFactory(msg) && !msg.update) openPopup(tileSpot(msg.tx, msg.ty)); },
        wire(msg) { sfx('talk'); openPopup(tileSpot(msg.tx, msg.ty)); UI.showWire(msg); },
        barn(msg) {
            const who = msg.far && [...hands.values()].find((d) => d.barn === msg.id && Math.hypot(d.x - me.x, d.y - me.y) < 150);
            if (!UI.showBarn(msg, sideOf(msg.tx * tileSize))) openPopup(who ? () => (hands.size ? [who.x, who.y, 170] : null) : tileSpot(msg.tx, msg.ty));
        },
        board(msg) { if (!UI.showBoard(msg)) { sfx('talk'); const c = camps[msg.side]; openPopup(tileSpot(c[0] + BOARD_AT[0], c[1] + BOARD_AT[1])); } },
        tasks(msg) { tasks = msg.list || []; UI.refresh(); },
        attended(msg) { sfx('learn'); UI.toast('Pedido atendido! ' + msg.who + ' agradece', msg.pay.map((p) => p.count + ' × ' + UI.itemName(p.item)).join(' e '), msg.pay[0].item); },
        // The villages: what someone says, who was looked for, and the buildings.
        said(msg) { const n = npcs.find((x) => x.id === msg.npc); for (const o of npcs) if (n && o !== n && o.said && Math.hypot(o.x - n.x, o.y - n.y) < 150) o.said = null; if (n) { n.said = { text: msg.text, until: performance.now() + Math.min(3150, 1500 + msg.text.length * 55) }; voice(n, Art.folkLook(n.side, n.role, clanEra(n.side), n.nth), n.id, msg.text); } },
        where(msg) { const n = npcs.find((x) => x.id === msg.npc); if (n && n.x !== undefined) { pointed = { npc: n, until: performance.now() + 25000 }; seeking = [n.x, n.y]; } },
        shop(msg) {
            const spot = () => { const b = builds.get('5:' + msg.id), x = me.x / tileSize, y = me.y / tileSize; return b && x > b.tx - 3 && x < b.tx + b.w + 3 && y > b.ty - 3 && y < b.ty + b.h + 3 ? [me.x, me.y, 1] : null; };
            if (!UI.showShop(msg) && !msg.gone) { sfx('talk'); openPopup(spot); }
        },
        town(msg) { const x = me.x, y = me.y; if (!UI.showTown(msg)) { sfx('talk'); openPopup(() => [x, y, 150]); } },
        pet(msg) { openPopup(() => { const a = pets.get(msg.id); return a ? [a.x, a.y, 150] : null; }); UI.showPet(msg); },
        robot(msg) { if (!UI.showRobot(msg)) openPopup(tileSpot(msg.tx, msg.ty)); },
        hub(msg) { if (!UI.showHub(msg) && !msg.update) openPopup(tileSpot(msg.tx, msg.ty)); },
        grower(msg) { if (!UI.showGrower(msg) && !msg.update) openPopup(tileSpot(msg.tx, msg.ty)); },
        find(msg) { UI.found(msg); },
        // Other worlds.
        voyage(msg) {
            voyage = { from: realm, to: msg.to, at: performance.now() };
            letGo(); job = null; effects = [];
            UI.closePopup(); UI.closeMenu(); sfx('voyage');
        },
        realm(msg) {
            const old = realms.get(msg.kind) || {};
            if (msg.kind) realms.set(msg.kind, { kind: msg.kind, name: msg.name, x: msg.x, y: msg.y, w: msg.w, h: msg.h, cells: msg.cells || old.cells, marks: msg.marks || [] });
            if (msg.show) UI.showRealm(msg.kind);
            else if (realm !== msg.kind) { realm = msg.kind; job = null; seeking = null; }
            UI.refresh();
        },
        ship(msg) { sfx('talk'); openPopup(tileSpot(msg.tx, msg.ty)); UI.showShip(msg); },
        ruin(msg) {
            if (msg.kind === 1) ruinBits.step = msg.marks || [];
            if (msg.kind === 2) ruinBits.lamps = (msg.marks || []).reduce((s, on, i) => s | (on ? 1 << i : 0), 0);
            const x = me.x, y = me.y;
            if (!UI.showRuin(msg) && !msg.quiet) { openPopup(() => [x, y, 110]); UI.showRuin(msg, true); }
        },
        // The enlightened.
        light(msg) {
            shine = msg; me.light = true; me.form = msg.form || 0;
            if (msg.new) { popSpot = null; UI.closeMenu(); setTimeout(() => { if (!paused) UI.dawned(); }, 4200); } else UI.lightChanged();
            UI.refresh();
        },
        secret(msg) { popSpot = null; job = null; UI.closeMenu(); setTimeout(() => { if (!paused) UI.showSecret(msg); }, 1300); },
        soul(msg) {
            const m = msg.mob && mobs.get(msg.mob);
            if (UI.popup !== 'soul') sfx('soul');
            openPopup(m ? () => (mobs.has(msg.mob) ? [m.x, m.y, 230] : null) : tileSpot(msg.tx || 0, msg.ty || 0));
            const t = getTile(msg.tx || 0, msg.ty || 0), o = OBJECTS[t], form = msg.form || 0;
            if (msg.kind >= 200) UI.showSoul(msg, (c) => Art.spirit(c, realm, 1), 70);
            else if (form) UI.showSoul(msg, (c) => Art.creature(c, form, 1, false, sideOf(me.x)), Art.formTop(form));
            else UI.showSoul(msg, (c) => { if (o) o.draw(c, o.varied ? Art.hash(msg.tx, msg.ty, 9) * 10 | 0 : 1, o.crop ? 0 : groundKind(msg.tx, msg.ty), sideOf(msg.tx * tileSize)); }, o ? Math.min(o.up, 76) : 40);
        },
        invite(msg) { sfx('gift'); popSpot = null; job = null; UI.closeMenu(); UI.showInvite(msg); },
        pad(msg) { if (!UI.showPad(msg)) openPopup(tileSpot(msg.tx, msg.ty)); },
        net(msg) {
            const x = me.x, y = me.y;
            if (!UI.showNet(msg)) { sfx('talk'); openPopup(msg.phone ? () => [me.x, me.y, 1] : () => [x, y, 130]); }
        },
        gps(msg) { gps = { at: performance.now(), people: msg.people || [] }; },
        effect(msg) {
            const far = me ? Math.hypot(msg.x - me.x, msg.y - me.y) : 0, life = EFFECTS[msg.kind], hear = (name) => Sound.at(name, msg.x, msg.y, { n: msg.n, inside: muffled(msg.x, msg.y) });
            // Blows are only heard: who strikes, with what, and who falls.
            if (msg.kind === 'claw') { Sound.cry(msg.n, 'strike', msg.x, msg.y, { inside: muffled(msg.x, msg.y) }); return; }
            if (msg.kind === 'blow') { hear(['fist', 'club', 'blade'][msg.n || 0]); struck = { x: msg.x, y: msg.y, at: performance.now() }; return; }
            if (msg.kind === 'fell') { Sound.cry(msg.n, 'hurt', msg.x, msg.y); hear('thud'); return; }
            if (!life) return;
            if (msg.kind === 'shot' && msg.n) { hear(msg.n === 2 ? 'plasma' : 'seek'); return; } // a smart rifle makes no smoke
            // A machine gun would hide who holds it in its own smoke.
            if (msg.kind === 'shot' && effects.some((e) => e.kind === 'shot' && performance.now() - e.at < 450 && Math.hypot(e.x - msg.x, e.y - msg.y) < 80)) { hear('burst'); return; }
            // Lightning leaves from the head of a sentinel, or from an android's hand.
            const from = msg.kind === 'arc' ? ([SENTINEL, SENTINEL_ON].includes(getTile(Math.floor(msg.x / tileSize), Math.floor(msg.y / tileSize))) ? 62 : 14) : 0;
            effects.push({ kind: msg.kind, x: msg.x, y: msg.y - from, dx: (msg.x2 || 0) - msg.x, dy: (msg.y2 || 0) - msg.y + from, n: msg.n || 0, at: performance.now(), ms: ['fuse', 'countdown', 'zapped'].includes(msg.kind) ? msg.n : life });
            if (msg.kind === 'boom') { // it takes the fuse with it
                effects = effects.filter((e) => e.kind !== 'fuse' || Math.hypot(e.x - msg.x, e.y - msg.y) > 8);
                shake = Math.max(0, 1 - far / 900);
            }
            if (msg.kind === 'liftoff') { effects = effects.filter((e) => e.kind !== 'countdown'); shake = Math.max(0, 1.6 - far / 900); hear('liftoff'); return; }
            hear({ firework: 'rocket' }[msg.kind] || msg.kind);
        },
        seen(msg) {
            landMap.seen.set(Uint8Array.from(atob(msg.seen), (c) => c.charCodeAt(0)).subarray(0, landMap.seen.length));
            landMap.version++;
            sfx('learn');
        },
        chest(msg) {
            msg.cold = [FRIDGE, FRIDGE_ON].includes(getTile(msg.tx, msg.ty));
            if (!UI.showChest(msg) && !msg.update) openPopup(tileSpot(msg.tx, msg.ty)); // false: it's a new window
        },
        build(msg) {
            if (msg.kind === 5) msg.done = msg.done || 0;
            const key = buildKey(msg), old = builds.get(key);
            if (old) groundChanged(old.tx - 1, old.ty - 1, old.tx + (old.w || 9) + 1, old.ty + (old.h || 9) + 1);
            if (msg.gone) builds.delete(key); else builds.set(key, msg);
            groundChanged(msg.tx - 1, msg.ty - 1, msg.tx + (msg.w || 9) + 1, msg.ty + (msg.h || 9) + 1);
            landMap.version++;
        },

        sys_msg(msg) { log('sys', msg.text); sfx('warn'); },
        sky(msg) {
            sky = msg;
            Sky.set(msg.weather, performance.now());
            UI.refresh();
        },
        bolt(msg) { Sky.strike(msg.x, msg.y, msg.r, msg.ms, performance.now()); },
        fainted(msg) {
            UI.closeMenu();
            if (msg.lost) {
                const from = jump && performance.now() - jump.at < 1500 ? jump : me;
                keepBundle([from.x, from.y]);
            }
            UI.fainted(msg);
        },
        heard(msg) { landMap.heard = msg.places || []; sfx('learn'); UI.refresh(); },
        fish: onFish,
        mines(msg) { underRow = msg.row; mines = msg.mines || []; landMap.mines = mines; UI.refresh(); },
        mine(msg) {
            const moved = mine.level !== msg.level || mine.id !== msg.id;
            mine = msg;
            if (!moved) return;
            job = null;
            sfx('dig');
        },
        survey(msg) { UI.survey(msg); },
        chat_msg(msg) {
            log('chat', msg.from.replace(/^convidado-p/, GUEST + ' ') + (msg.foreign ? ' (em outra língua)' : '') + ': ' + msg.text);
            for (const p of [me, ...others.values()]) {
                if (p && p.from === msg.from) { p.said = { text: msg.text, until: performance.now() + 3500 + msg.text.length * 60 }; voice(p, Art.dressed(p.look || '000000000', 0, p.side || 0), msg.from.length * 7 + msg.from.charCodeAt(0), msg.text); }
            }
        },
    };
    ws.addEventListener('message', (ev) => {
        let msg;
        try { msg = JSON.parse(ev.data); } catch { return; }
        // A window that was asked for just before the pause menu opened.
        if (paused && ['meet', 'talk', 'home', 'stall', 'shelf', 'chest', 'factory', 'wire', 'robot', 'pet', 'barn', 'board', 'shop', 'town', 'pad', 'net', 'hub', 'grower', 'ship', 'soul', 'invite'].includes(msg.t) || paused && msg.t === 'ruin' && !msg.quiet) return;
        if (Object.hasOwn(ON, msg.t)) ON[msg.t](msg);
    });

    // keepBundle remembers where things were left, for as long as the page.
    function keepBundle(at) {
        bundleAt = at;
        try { sessionStorage.setItem('mc_bundle_' + myName, JSON.stringify(at)); } catch (e) { /* it's only a reminder */ }
    }

    // miningPower mirrors mineDamageFor and tileNeeds on the server.
    const FOR_PICKAXE = new Set([MOON_ROCK, MOON_CRYSTAL, 11, 12, 38, 39, 40, 41, 42, 43, 83, 84, 88, 33, 94, 99, 190, MINE_DOOR, FACTORY, FACTORY_ON, RAIL, RAIL_BRIDGE, GAS_LAMP, PUMP, DERRICK, ASPHALT, GENERATOR, GENERATOR_ON, BULB, BULB_ON, FRIDGE, FRIDGE_ON, ...MODERN]), FOR_AXE = new Set([10, 13, 31, 95, 96, 97, 98, TELEGRAPH, RADIO, RADIO_ON]);
    function miningPower(tile) {
        const tool = FOR_PICKAXE.has(tile) ? bestTool(1) : FOR_AXE.has(tile) ? bestTool(2) : null;
        const need = (mineable.get(tile) || {}).need || 0;
        return (tool ? tool.power : 0) < need ? 0 : tool ? tool.power : 1;
    }

    // --- Tick loop ---
    let tickHandle = null;
    let working = null; // what is being hit right now
    function startTick() {
        if (tickHandle !== null) return;
        tickHandle = setInterval(() => {
            if (!me || ws.readyState !== WebSocket.OPEN) return;
            seq += 1;

            if (windowOpen() || mySleep) { using = press = null; hitting = false; pulse = 0; if (windowOpen()) { keys.u = keys.d = keys.l = keys.r = false; job = null; } }
            // Nobody walks in the middle of a fight with a fish.
            const still = paused || voyage || (fishing && fishing.state === 3);
            let move = still ? {} : keys;
            const walking = !!(move.u || move.d || move.l || move.r);
            // Facing follows the keys even against a tree.
            if (walking) me.dir = move.l !== move.r ? (move.l ? 'left' : 'right') : move.u !== move.d ? (move.u ? 'up' : 'down') : me.dir;
            let target = null;
            if (!fishing && !paused && !voyage) {
                if (press) mouseWork();
                if (job) {
                    const r = runJob(walking);
                    target = r.hit || null;
                    if (r.move) move = r.move;
                } else if (!press) target = keyWork();
            }
            if (pulse > 0) pulse--;
            working = target;
            const input = {
                t: 'input', seq,
                u: !!move.u, d: !!move.d, l: !!move.l, r: !!move.r,
                m: !!target,
                mx: target ? target.tx : move.to ? move.to[0] : 0, // where to fly, when not hitting
                my: target ? target.ty : move.to ? move.to[1] : 0,
            };
            if (move.vx || move.vy) { input.vx = move.vx; input.vy = move.vy; }
            // Our own turns follow what is asked, and not what comes out of it.
            const [hx, hy] = headingFor(input);
            me.lead = (hx || hy) && !carried() ? { x: hx, y: hy, keys: walking, settling: !!move.settling } : null;
            pending.push({ seq, u: input.u, d: input.d, l: input.l, r: input.r, vx: input.vx, vy: input.vy });
            if (!carried()) beginGlide(me, performance.now());
            stepPhysics(me, input, tickMS / 1000);

            // Walking away closes what was open.
            if (popSpot) {
                const s = popSpot();
                if (!s || Math.hypot(s[0] - me.x, s[1] - me.y) > s[2]) UI.closePopup();
            }

            // The server decides when it breaks; this only moves the bar.
            if (target && !target.mob) {
                if (!predictedMine || predictedMine.tx !== target.tx || predictedMine.ty !== target.ty) {
                    predictedMine = { tx: target.tx, ty: target.ty, damage: 0, hp: target.hp };
                }
                predictedMine.damage += miningPower(target.tile);
            } else predictedMine = null;

            ws.send(JSON.stringify(input));
        }, tickMS);
    }

    // --- Render ---
    // Pictures come from art.js and the files that add to it; this part decides what
    // goes where. The ground is painted in blocks and cached; everything
    // standing on it is sorted by its feet, so things overlap in the right order.
    const FONT = '"Noto Serif", "Source Serif 4", Palatino, Georgia, serif';

    // Tile id -> ground kind. Tiles missing here (trees, walls...) stand on
    // whatever ground is around them.
    const GROUND_KIND = {
        1: Art.GRASS, 2: Art.DIRT, 3: Art.SAND, 4: Art.STONE, 5: Art.WATER, 89: Art.DEEP, 92: Art.ICE,
        20: Art.GRASS, 21: Art.GRASS, 22: Art.GRASS, 23: Art.GRASS,
        24: Art.SNOW, 25: Art.SWAMP, 26: Art.GRASS, 27: Art.GRASS,
        28: Art.PATH, 29: Art.FLOOR, 34: Art.CAVE, 35: Art.CAVE, 36: Art.CAVE, 37: Art.CAVE, 192: Art.WATER,
        ...Art.FLOORS,
    };
    const REALM_GROUND = [0, Art.VOID, Art.FLOORS[258], Art.FLOORS[261], Art.VOID]; // where nothing is known yet
    const GUESS_RADIUS = 4;

    function groundKind(tx, ty) {
        // A home paints its own floor, and seen from outside its roofs don't
        // cover all of it: there the land around goes on. The doorway is floor.
        const tile = getTile(tx, ty), home = (tile === 29 || tile === 16 || tile === 17) && homeAt((tx + 0.5) * tileSize, (ty + 0.5) * tileSize), kind = GROUND_KIND[tile];
        if (kind !== undefined && !(home && ty < doorOf(home)[1])) return kind;
        if (cropOf(tile)) return Art.GRASS;
        if (ty >= underRow * chunkSize && !realm) return Art.CAVE;
        if (realm && tile === -1) return REALM_GROUND[realm];
        // The map only says "tree here": take the commonest land nearby. Only
        // what is inside a house stands on its floor.
        const indoors = !home && (tile === 16 || tile === 17);
        for (let r = 1; r <= GUESS_RADIUS; r++) {
            const votes = [];
            let best = -1;
            for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
                if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
                const k = GROUND_KIND[getTile(tx + dx, ty + dy)];
                if (k === undefined || k === Art.WATER || k === Art.DEEP || k === Art.VOID || k === Art.LAVA || (k === Art.FLOOR && !indoors) || (k === Art.PATH && tile !== 30)) continue;
                votes[k] = (votes[k] || 0) + 1;
                if (best < 0 || votes[k] > votes[best]) best = k;
            }
            if (best >= 0) return best;
        }
        return realm ? REALM_GROUND[realm] : Art.GRASS;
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
        ctx.fillStyle = Art.GROUND[realm ? REALM_GROUND[realm] : Art.GRASS].base;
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
            if (!isWater(getTile(tx, ty))) continue;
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
    // Each side of the world builds and grows its own way.
    const SIDES = [West, Art];
    // half/up: how far the picture reaches sideways and upwards.
    // z: depth of its feet, measured from the tile's top edge.
    // draw(c, variant, kind, side)
    const OBJECTS = {
        10: { half: 34, up: 78, z: 27, foot: 27, wind: 0.02, draw: (c, v, k, s) => SIDES[s].tree(c, v, k), varied: true },
        11: { half: 20, up: 27, z: 27, foot: 27, draw: (c, v, k) => Art.rock(c, v, k), varied: true },
        12: { half: 17, up: 52, z: 32, draw: (c, v, k, s) => SIDES[s].wall(c, false) },
        13: { half: 17, up: 52, z: 32, draw: (c, v, k, s) => SIDES[s].wall(c, true) },
        14: { half: 18, up: 52, z: 32, draw: (c, v, k, s) => SIDES[s].door(c, false) },
        15: { half: 18, up: 52, z: 32, draw: (c, v, k, s) => SIDES[s].door(c, true) },
        16: { half: 18, up: 46, z: 1, draw: (c, v, k, s) => SIDES[s].bed(c) },
        17: { half: 18, up: 31, z: 30, foot: 30, draw: (c, v, k, s) => SIDES[s].chest(c) },
        31: { half: 20, up: 50, z: 24, draw: (c, v, k, s) => SIDES[s].fence(c, v) },
        70: { half: 18, up: 20, z: 10, foot: 26, draw: Art.pebbles, varied: true },
        71: { half: 20, up: 20, z: 10, foot: 26, draw: Art.twigs, varied: true },
        72: { half: 20, up: 34, z: 26, foot: 28, wind: 0.06, draw: Art.tallGrass, varied: true },
        73: { half: 22, up: 36, z: 27, foot: 28, wind: 0.015, draw: (c, v) => Art.bush(c, v, false), varied: true },
        74: { half: 22, up: 36, z: 27, foot: 28, wind: 0.015, draw: (c, v) => Art.bush(c, v, true), varied: true },
        75: { half: 18, up: 20, z: 10, foot: 26, draw: Art.flint, varied: true },
        76: { half: 20, up: 20, z: 10, foot: 26, draw: Art.clay, varied: true },
        77: { half: 18, up: 28, z: 24, foot: 27, wind: 0.04, draw: Art.herb, varied: true },
        78: { half: 18, up: 24, z: 22, foot: 26, draw: Art.mushrooms, varied: true },
        79: { half: 20, up: 38, z: 26, foot: 28, wind: 0.06, draw: Art.wildGrain, varied: true },
        80: { half: 20, up: 24, z: 24, foot: 28, draw: (c) => Art.campfire(c), moving: (c, t) => { Art.flame(c, t, 1); Art.smoke(c, t, -34, 1); } },
        81: { half: 20, up: 24, z: 20, foot: 28, draw: (c) => Art.campfire(c, true) },
        82: { half: 34, up: 40, z: 28, foot: 30, draw: (c) => Art.bonfire(c), moving: (c, t) => { Art.flame(c, t, 2); Art.smoke(c, t, -66, 1.2); } },
        83: { half: 22, up: 48, z: 28, foot: 30, draw: (c) => Art.kiln(c), moving: (c, t) => Art.smoke(c, t, -42, 0.8) },
        84: { half: 30, up: 54, z: 28, foot: 30, draw: (c) => Art.furnace(c), moving: (c, t) => Art.smoke(c, t, -50, 1.1) },
        85: { half: 22, up: 40, z: 28, foot: 30, draw: (c) => Art.scribeDesk(c) },
        86: { half: 24, up: 60, z: 28, foot: 30, draw: (c, v, k, s) => Art.stall(c, s) },
        33: { half: 18, up: 54, z: 28, foot: 30, draw: (c, v, k, s) => Art.lantern(c, s) },
        94: { half: 18, up: 56, z: 32, draw: (c, v, k, s) => Art.rampart(c, s, v), varied: true },
        95: { half: 42, up: 100, z: 30, foot: 31, draw: (c, v, k, s) => Art.mill(c, s), moving: (c, t, s) => Art.millTurns(c, t, s) },
        96: { half: 24, up: 56, z: 28, foot: 30, draw: (c, v, k, s) => Art.press(c, s) },
        97: { half: 18, up: 38, z: 27, foot: 28, draw: (c) => Art.keg(c) },
        98: { half: 20, up: 64, z: 28, foot: 30, draw: (c, v, k, s) => Art.bookcase(c, v, s), varied: true },
        35: { half: 17, up: 53, z: 32, foot: 32, joins: (t) => rocky(t), draw: (c, v) => Art.caveWall(c, v) },
        36: { half: 22, up: 80, z: 24, foot: 28, draw: (c) => Art.ladderUp(c) },
        37: { half: 20, up: 32, z: 24, foot: 30, draw: (c) => Art.ladderDown(c) },
        44: { half: 34, up: 54, z: 29, foot: 30, draw: (c) => Art.mineEntrance(c) },
        87: { half: 18, up: 30, z: 24, foot: 27, draw: (c) => Art.bundle(c) },
        188: { half: 42, up: 96, z: 29, foot: 31, draw: (c, v, k, s) => Art.factory(c, s, false) },
        189: { half: 42, up: 96, z: 29, foot: 31, draw: (c, v, k, s) => Art.factory(c, s, true), moving: (c, t) => Art.factoryTurns(c, t) },
        191: { half: 18, up: 18, down: 18, z: 0, foot: 16, joins: isRail, draw: (c, v) => Art.rail(c, v, false) },
        192: { half: 18, up: 18, down: 22, z: 0, foot: 16, joins: isRail, draw: (c, v) => Art.rail(c, v, true) },
        193: { half: 16, up: 84, z: 27, foot: 28, draw: (c, v, k, s) => Art.gasLamp(c, s), moving: (c, t) => Art.gasFlame(c, t) },
        194: { half: 24, up: 54, z: 28, foot: 30, draw: (c, v, k, s) => Art.pump(c, s), moving: (c, t) => Art.pumpWorks(c, t) },
        195: { half: 24, up: 84, z: 28, foot: 30, draw: (c, v, k, s) => Art.telegraph(c, s), moving: (c, t) => Art.ticking(c, t) },
        197: { half: 22, up: 22, z: 8, foot: 26, draw: (c, v) => Art.seep(c, v), varied: true, moving: (c, t) => Art.bubble(c, t) },
        198: { half: 36, up: 66, z: 28, foot: 30, draw: (c) => Art.derrick(c), moving: (c, t) => Art.derrickWorks(c, t) },
        199: { half: 18, up: 18, down: 18, z: 0, foot: 16, joins: (t) => t === ASPHALT, draw: (c, v) => Art.asphalt(c, v) },
        200: { half: 28, up: 46, z: 28, foot: 30, draw: (c, v, k, s) => Art.generator(c, s) },
        201: { half: 28, up: 46, z: 28, foot: 30, draw: (c, v, k, s) => Art.generator(c, s), moving: (c, t) => Art.generating(c, t) },
        202: { half: 26, up: 80, z: 27, foot: 28, draw: (c, v, k, s) => Art.bulb(c, s, false) },
        203: { half: 26, up: 80, z: 27, foot: 28, draw: (c, v, k, s) => Art.bulb(c, s, true) },
        204: { half: 20, up: 54, z: 28, foot: 30, draw: (c, v, k, s) => Art.fridge(c, s, false) },
        205: { half: 20, up: 54, z: 28, foot: 30, draw: (c, v, k, s) => Art.fridge(c, s, true) },
        206: { half: 18, up: 52, z: 28, foot: 30, draw: (c, v, k, s) => Art.radio(c, s, false) },
        208: { half: 32, up: 52, z: 28, foot: 30, draw: (c) => Art.solar(c) },
        209: { half: 24, up: 48, z: 28, foot: 30, draw: (c, v, k, s) => Art.computer(c, s, false) },
        210: { half: 24, up: 48, z: 28, foot: 30, draw: (c, v, k, s) => Art.computer(c, s, true), moving: (c, t) => Art.computing(c, t) },
        211: { half: 24, up: 116, z: 28, foot: 30, draw: (c, v, k, s) => Art.antenna(c, s, false) },
        212: { half: 24, up: 116, z: 28, foot: 30, draw: (c, v, k, s) => Art.antenna(c, s, true), moving: (c, t) => Art.waves(c, t) },
        213: { half: 22, up: 46, z: 28, foot: 30, draw: (c, v, k, s) => Art.microwave(c, s, false) },
        214: { half: 22, up: 46, z: 28, foot: 30, draw: (c, v, k, s) => Art.microwave(c, s, true), moving: (c, t) => Art.spinning(c, t) },
        215: { half: 26, up: 28, z: 20, foot: 24, draw: (c) => Art.robotBase(c) },
        218: { half: 24, up: 56, z: 20, foot: 24, draw: (c) => Art.androidBase(c) },
        219: { half: 28, up: 50, z: 28, foot: 28, draw: (c, v, k, s) => Art.hub(c, s, false) },
        220: { half: 28, up: 50, z: 28, foot: 28, draw: (c, v, k, s) => Art.hub(c, s, true), moving: (c, t) => Art.thinking(c, t) },
        221: { half: 24, up: 80, z: 28, foot: 28, draw: (c, v, k, s) => Art.sentinel(c, s, false) },
        222: { half: 24, up: 80, z: 28, foot: 28, draw: (c, v, k, s) => Art.sentinel(c, s, true), moving: (c, t) => Art.watching(c, t) },
        223: { half: 26, up: 78, z: 28, foot: 30, draw: (c, v, k, s) => Art.grower(c, s, false) },
        224: { half: 26, up: 78, z: 28, foot: 30, draw: (c, v, k, s) => Art.grower(c, s, true), moving: (c, t) => Art.misting(c, t) },
        225: { half: 28, up: 70, z: 28, foot: 30, draw: (c, v, k, s) => Art.kitchen(c, s, false) },
        226: { half: 28, up: 70, z: 28, foot: 30, draw: (c, v, k, s) => Art.kitchen(c, s, true), moving: (c, t) => Art.cooking(c, t) },
        216: { half: 42, up: 106, z: 28, foot: 28, draw: (c) => Art.launchPad(c, false) },
        217: { half: 42, up: 106, z: 28, foot: 28, draw: (c) => Art.launchPad(c, true), moving: (c, t) => Art.venting(c, t) },
        207: { half: 18, up: 52, z: 28, foot: 30, draw: (c, v, k, s) => Art.radio(c, s, true), moving: (c, t) => Art.notes(c, t) },
    };
    // Of the other worlds. What a drawing needs to know about us comes from ruinBits.
    const mass = (t) => (n) => n === t || n === -1;
    const walls = (t) => t === 234 || t === RUIN_DOOR || t === 240;
    const spot = (half, up, draw, moving, more) => Object.assign({ half, up, z: 28, foot: 29, draw, moving }, more);
    Object.assign(OBJECTS, {
        229: spot(22, 32, (c, v) => Art.moonRock(c, v), null, { varied: true }),
        230: spot(30, 42, (c, v) => Art.crystal(c, v), (c, t) => Art.glint(c, t), { varied: true }),
        231: spot(24, 40, (c, v) => Art.cliff(c, v), null, { varied: true }),
        234: { half: 17, up: 54, z: 32, foot: 32, joins: walls, draw: (c, v) => Art.ruinWall(c, v) },
        240: { half: 17, up: 54, z: 32, foot: 32, draw: (c) => Art.mural(c), moving: (c, t, s, tx) => { const m = markOf(1, 1), first = m && Math.abs(tx - m.tx) < 12; if (first || solvedRuin(3)) Art.muralGlow(c, t); } },
        241: spot(24, 30, (c) => Art.lampTable(c), (c, t) => Art.lampsGlow(c, t, solvedRuin(2) ? 511 : ruinBits.lamps)),
        242: spot(18, 44, (c) => Art.tablet(c)),
        243: spot(34, 62, (c) => Art.altar(c)),
        244: { half: 18, up: 32, z: 0, foot: 32, draw: (c) => Art.seat(c), moving: (c, t) => Art.seatHum(c, t) },
        245: spot(34, 62, (c) => Art.guardian(c), (c, t) => Art.guardianLife(c, t, solvedRuin(6))),
        246: { half: 50, up: 66, z: 33, foot: 32, draw: (c) => Art.ruinDoor(c), moving: (c, t) => Art.doorLights(c, t, [1, 2, 3, 4, 5, 6].reduce((s, n) => s | (solvedRuin(n) || shine ? 1 << n - 1 : 0), 0)) },
        247: spot(24, 24, (c) => Art.heartBase(c), (c, t) => Art.heartLight(c, t)),
        248: spot(30, 56, (c) => Art.capsule(c), (c, t) => Art.beacon(c, t)),
        249: spot(38, 130, (c) => Art.ship(c), (c, t) => Art.shipLights(c, t)),
        250: spot(46, 134, (c) => Art.padShip(c), (c, t) => Art.venting(c, t)),
        251: spot(36, 62, (c, v, k, s) => Art.module(c, s), (c, t) => { if (realm === 1) Art.airBubble(c, t, 5.5 * tileSize); }),
        252: spot(40, 56, (c, v, k, s) => Art.pod(c, s, false)),
        253: spot(40, 56, (c, v, k, s) => Art.pod(c, s, true), (c, t) => Art.podGlow(c, t)),
        254: spot(30, 64, (c) => Art.portal(c)),
        255: spot(16, 14, (c) => Art.secretBase(c)),
        256: spot(1, 1, () => {}, (c, t) => Art.spirit(c, realm, t)),
        258: { half: 17, up: 54, z: 32, foot: 32, joins: mass(258), draw: (c, v) => Art.abyssWall(c, v) },
        261: { half: 17, up: 54, z: 32, foot: 32, joins: mass(261), draw: (c, v) => Art.heartWall(c, v) },
        259: spot(26, 44, (c, v) => Art.coral(c, v), null, { varied: true, wind: 0.02 }),
        264: spot(40, 90, (c, v) => Art.starTree(c, v), null, { varied: true, wind: 0.015 }),
        265: spot(18, 32, (c, v) => Art.starFlower(c, v), null, { varied: true, wind: 0.05, z: 20 }),
        266: spot(18, 54, (c, v) => Art.standing(c, v), null, { varied: true }),
        267: spot(34, 66, (c, v, k, s) => Art.board(c, s), (c, t, s) => { if (tasks.some((q) => q.side === s && UI.taskDone(q))) { c.translate(0, -64 + Math.sin(t * 4) * 3); Art.arrowDown(c); } }),
    });
    for (let n = 0; n < 5; n++) OBJECTS[PILLAR + n] = spot(18, 68, (c) => Art.pillar(c, n), (c, t) => { if (solvedRuin(1) || ruinBits.step.includes(n)) Art.pillarLit(c, n, t); });
    const TALL = new Set([PILLAR, PILLAR + 1, PILLAR + 2, PILLAR + 3, PILLAR + 4, 234, 240, 242, 243, GUARDIAN, RUIN_DOOR, 248, 249, 254, 264, FACTORY, FACTORY_ON, GAS_LAMP, PUMP, TELEGRAPH, DERRICK, BULB, BULB_ON, FRIDGE, FRIDGE_ON, RADIO, RADIO_ON, ...MODERN]); // drawn higher than their tile
    for (const t of [38, 39, 40, 41, 42, 43, 88, 99, 190]) OBJECTS[t] = { half: 20, up: 36, z: 27, foot: 27, draw: (c, v) => Art.ore(c, t, v), varied: true };
    // Down in a mine the rocks and ores are one mass, not boulders.
    const IN_ROCK = 1000, rocky = (t) => t === 35 || t === -1 || !!OBJECTS[IN_ROCK + t];
    for (const t of [11, 38, 39, 40, 41, 42, 43, 88, 99, 190]) OBJECTS[IN_ROCK + t] = { half: 17, up: 48, z: 32, foot: 32, joins: rocky, draw: (c, v) => Art.caveFace(c, v, t) };
    for (const t of [...Object.keys(WHEAT).map(Number), ...Array.from({ length: 88 }, (_, i) => CROPS + i)]) {
        const p = cropOf(t);
        OBJECTS[t] = { half: 26, up: [5, 9].includes(p.kind) ? 62 : 46, z: 24, wind: 0.02 + p.stage * 0.012, crop: p, varied: true,
            draw: (c, v, dry) => Art.crop(c, p.kind, p.stage, v, dry) };
    }

    function stampObject(t, tx, ty, skew, now) {
        const o = OBJECTS[t], side = sideOf(tx * tileSize);
        const same = o.joins || ((n) => n === 31), joins = (dx, dy, bit) => (same(getTile(tx + dx, ty + dy)) ? bit : 0);
        const v = o.varied ? Art.hash(tx, ty, 9) * 10 | 0
            : t === 31 || o.joins ? joins(-1, 0, 1) + joins(1, 0, 2) + joins(0, -1, 4) + joins(0, 1, 8) : 0;
        // A plant that waits for its season looks withered.
        const k = t === 10 || t === 11 ? groundKind(tx, ty)
            : o.crop && o.crop.stage < RIPE && crops[o.crop.kind] && !inSeason(crops[o.crop.kind]) ? 1 : 0;
        const x = tx * tileSize + 16 - camX, y = ty * tileSize + (o.foot || 32) - camY;
        Art.stamp(ctx, zoom, t + '.' + v + '.' + k + '.' + side, o.half, o.up, o.down || 10, (c) => o.draw(c, v, k, side), x, y, skew);
        if (o.moving && now) at(x, y, (c) => o.moving(c, now / 1000 + tx % 60, side, tx, ty));
        if (t === PORTAL && now) { const to = portalTo(tx, ty); if (to !== null) at(x, y, (c) => Art.portalOpen(c, now / 1000, to)); }
        if (t === SECRET && now) at(x, y, (c) => Art.secretLight(c, now / 1000, false));
    }

    function drawObject(t, tx, ty, now, self) {
        const o = OBJECTS[t];
        let skew = 0;
        if (o.wind) skew = Math.sin(now / 900 + tx * 0.7 + ty * 0.4) * o.wind;
        // Shake while being mined.
        if (predictedMine && predictedMine.tx === tx && predictedMine.ty === ty) skew += Math.sin(now / 28) * 0.045;
        // Let the player be seen behind tall things.
        const base = ty * tileSize + o.z, feet = self.y + playerH / 2;
        const hides = o.up > 45 && (t < 20 && t !== 16 || t > 93 && t < 99 || TALL.has(t)) && feet < base && feet > base - o.up + 6 &&
            Math.abs(self.x - tx * tileSize - 16) < o.half - 6;
        if (hides) ctx.globalAlpha = 0.5;
        stampObject(t, tx, ty, skew, now);
        ctx.globalAlpha = 1;
    }

    // drawHome draws a home, or a home of the clan: from outside, or without the
    // roof when the player is inside. Calls add(z, draw) for each part.
    function drawHome(b, inside, add) {
        const x = (b.tx + b.w / 2) * tileSize - camX, y = (b.ty + b.h) * tileSize - camY, half = b.w * 16 + 32, up = b.h * tileSize + (b.level > 4 && b.kind === 1 ? 110 : 60);
        if (x + half < 0 || x - half > VW || y < -24 || y - up > VH) return;
        if (b.kind === 5) { drawVenue(b, inside, add, x, y); return; }
        const side = sideOf(b.tx * tileSize), lit = Sky.darkness(timeOfDay) > 0.35, z = (b.ty + b.h) * tileSize;
        // It shows what is behind it while the player is there.
        const feet = me.y + playerH / 2, behind = !inside && !flying() && feet < b.ty * tileSize + 4 && feet > z - up + 40 && Math.abs(me.x - camX - x) < b.w * 16 + 6;
        const stamp = (part, draw) => {
            if (behind) ctx.globalAlpha = 0.5;
            Art.stamp(ctx, zoom, ['b', b.kind, b.level, side, b.id % 6, part].join('.'), half, up, 24, draw, x, y);
            ctx.globalAlpha = 1;
        };
        if (inside) {
            add(b.ty * tileSize + 1, () => stamp('in', (c) => Art.inside(c, b.level, b.w, b.h, b.id, side, false)));
            add(z, () => stamp('front', (c) => Art.inside(c, b.level, b.w, b.h, b.id, side, true)));
        } else if (b.kind === 1) add(z, () => stamp(lit ? 'lit' : '', (c) => Art.home(c, b.level, b.w, b.h, b.id, side, lit)));
        else if (b.kind === 4) add(z, () => stamp(lit ? 'lit' : '', (c) => Art.farm(c, b.level, side, lit)));
        else if (b.kind === 3) add(z, () => stamp(lit ? 'lit' : '', (c) => Art.folkHome(c, b.level, b.id, side, lit)));
        else add(z, () => stamp(lit ? 'lit' : '', (c) => Art.clanHome(c, b.level, b.id, side, lit)));
    }

    // drawVenue is the same for a building of a village, or the site of one. The
    // furniture goes row by row, among whoever is in there.
    function drawVenue(b, inside, add, x, y) {
        const side = sideOf(b.tx * tileSize), z = (b.ty + b.h) * tileSize, t = performance.now() / 1000 + b.id * 3, hour = timeOfDay * 24, [from, to] = Art.venue.HOURS[b.level];
        const open = hour >= from && hour < to, lit = Sky.darkness(timeOfDay) > 0.35 && hour < to + 0.6 && hour > from - 1, look = [b.level, b.era, side];
        const stamp = (part, up, draw, base = y) => Art.stamp(ctx, zoom, ['v', ...look, part].join('.'), 162, up, 14, draw, x, base);
        if (b.done < 100) {
            const step = [0, 5, 10, 15, 25, 30, 40, 45, 55, 60, 70, 80, 90].filter((n) => n <= b.done).pop(), site = (part) => (c) => Art.townSite(c, b.level, b.era, side, step, part, b.name);
            add(b.ty * tileSize - 40, () => stamp('g' + step, 224, site(0)));
            add((b.ty + 1) * tileSize, () => stamp('h' + step, 104, site(1), y - (b.h - 1) * tileSize));
            add(z, () => stamp('i' + step + b.name, 90, site(2)));
            return;
        }
        if (!inside) {
            const feet = me.y + playerH / 2, behind = !flying() && feet < b.ty * tileSize + 4 && feet > z - 300 && Math.abs(me.x - camX - x) < b.w * 16 + 6;
            add(z, () => {
                if (behind) ctx.globalAlpha = 0.5;
                stamp('o' + b.name + (lit ? 1 : 0) + (open ? 1 : 0), 316, (c) => Art.town(c, b.level, b.era, side, b.name, lit, open));
                if (!behind) at(x, y, (c) => Art.townLife(c, b.level, b.era, side, t, lit, open));
                ctx.globalAlpha = 1;
            });
            return;
        }
        const row = (r) => y - (b.h - 1 - r) * tileSize, bottom = (r) => (b.ty + r + 1) * tileSize;
        add(b.ty * tileSize + 1, () => stamp('in' + (lit ? 1 : 0), 254, (c) => Art.townRoom(c, b.level, b.era, side, lit)));
        for (let r = 1; r < b.h - 1; r++) for (const back of [true, false]) {
            if (Art.venue.rowHas(b.level, r, back)) add(bottom(r) - (back ? 14 : 0), () => stamp('r' + r + back, 78, (c) => Art.townRow(c, b.level, r, b.era, side, back), row(r)));
        }
        add(b.level === 5 ? bottom(4) + 1 : bottom(1) + 1, () => at(x, y, (c) => Art.townStir(c, b.level, b.era, side, t, open)));
        add(z, () => stamp('front', 44, (c) => Art.townFront(c, b.level, b.era, side)));
    }

    // --- Creatures ---
    const WAYS = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'];
    // wayOf is which of the eight ways a step goes. The last one holds a little
    // longer, so that nobody trembles between two of them.
    function wayOf(dx, dy, last) {
        const a = Math.atan2(dy, dx) * 4 / Math.PI, i = WAYS.indexOf(last), off = Math.abs(((a - i) % 8 + 12) % 8 - 4);
        return i >= 0 && off < 0.7 ? last : WAYS[(Math.round(a) + 8) % 8];
    }
    // turnTo turns someone towards where they are going, without trembling. What
    // counts is the average of the last steps, and a small turn has to last a
    // little before it shows. Whoever was still, or really turns, does it at once.
    const TURN_AVERAGE = 90, TURN_WAIT = 60, TURN_KEYS = 45; // ms
    function turnTo(rec, dx, dy, now, keys) {
        const d = Math.hypot(dx, dy), x = dx / d, y = dy / d, since = now - (rec.turnedAt || -1e9), fresh = since > 250 || !rec.way;
        rec.turnedAt = now;
        const sharp = !fresh && x * rec.leanX + y * rec.leanY < 0.2 * Math.hypot(rec.leanX, rec.leanY);
        const k = fresh || sharp || keys ? 1 : 1 - Math.exp(-since / TURN_AVERAGE);
        rec.leanX = (rec.leanX || 0) * (1 - k) + x * k; rec.leanY = (rec.leanY || 0) * (1 - k) + y * k;
        const way = wayOf(rec.leanX, rec.leanY, fresh ? '' : rec.way);
        if (way === rec.way) rec.wish = '';
        else if (!fresh && !sharp && rec.wish !== way) { rec.wish = way; rec.wishAt = now; }
        else if (fresh || sharp || now - rec.wishAt >= (keys ? TURN_KEYS : TURN_WAIT)) { rec.way = way; rec.wish = ''; }
        if (rec.way.endsWith('left')) rec.face = -1; else if (rec.way.endsWith('right')) rec.face = 1;
    }
    // animate works out facing and stride from how the drawn position moves. dir
    // is one of four, for what people do and steer; way is one of eight, to draw.
    function animate(rec, v, now) {
        const dx = v.x - rec.ax, dy = v.y - rec.ay, d = Math.hypot(dx, dy), moved = d > 0.05 && d < 40, lead = rec.lead;
        if (moved) {
            rec.walk = (rec.walk || 0) + d * 0.085;
            rec.movedAt = now;
        }
        // Nobody turns for the last few pixels, only to stand right on the spot.
        if (lead && lead.settling && now - (rec.turnedAt || 0) < 250) { /* as they came */ }
        else if (lead) turnTo(rec, lead.x, lead.y, now, lead.keys);
        else if (moved) turnTo(rec, dx, dy, now);
        if (rec.vehicle === TRAIN || rec === me && myVehicle === TRAIN) { // on rails there are only four
            if (moved) rec.dir = Math.abs(dx) >= Math.abs(dy) * 0.8 ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
        } else if ((moved || lead) && !(lead && lead.keys)) rec.dir = rec.way.replace(/^.*-/, '');
        rec.ax = v.x; rec.ay = v.y;
        return rec.movedAt !== undefined && now - rec.movedAt < 120;
    }

    // headingOf is how to draw something that is mirrored by its face: 'down' if it
    // comes, 'up' if it goes, 'down-right' and 'up-right' in between, '' sideways.
    const HEADINGS = { up: 'up', down: 'down', 'down-right': 'down-right', 'down-left': 'down-right', 'up-right': 'up-right', 'up-left': 'up-right' };
    const headingOf = (rec) => HEADINGS[rec.way || rec.dir] || '';
    const mirror = (c, rec, way) => { if (way !== 'up' && way !== 'down') c.scale(rec.face || 1, 1); };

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

    // lookOf is what someone looks like: the enlightened choose.
    const lookOf = (p) => (p.light && p.form && Art.isPerson(p.form) ? Art.formLook(p.form, p.look) : Art.packed(Art.dressed(p.look, p.wear || 0, p.side || 0), p.pack || 0));
    const topOf = (p) => (p.light ? Art.formTop(p.form || 0) : 44); // how high they reach
    // drawSleeper draws someone lying down, with floating Zs.
    function drawSleeper(rec, v, how, now) {
        if (how === 1 && realm) { // inside a module: only its Zs come out
            const tx = Math.floor(v.x / tileSize), ty = Math.floor(v.y / tileSize);
            for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
                if (getTile(tx + x, ty + y) !== 251) continue;
                at((tx + x + 0.5) * tileSize - camX, (ty + y + 1) * tileSize - camY, (c) => {
                    for (let i = 0; i < 3; i++) {
                        const k = (now / 2600 + i / 3) % 1;
                        c.globalAlpha = Math.sin(k * Math.PI); c.font = '700 ' + (8 + k * 7) + 'px Georgia, serif'; c.lineWidth = 3; c.strokeStyle = Art.INK; c.fillStyle = '#fff6e4';
                        c.strokeText('Z', 14 + k * 13, -40 - k * 24); c.fillText('Z', 14 + k * 13, -40 - k * 24);
                    }
                });
                return;
            }
        }
        const feet = v.y + playerH / 2 - camY + (how === 1 ? 4 : 0), x = v.x - camX;
        at(x, feet, (c) => Art.sleeper(c, lookOf(rec), how === 1, now / 1000));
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

    // ghostAt is like at, for someone who is out of the world: the picture is made
    // apart and laid down half transparent, all at once.
    let ghostImg = null;
    function ghostAt(x, y, draw) {
        const half = 100, w = Math.ceil(half * 2 * zoom);
        if (!ghostImg) ghostImg = document.createElement('canvas');
        if (ghostImg.width !== w || ghostImg.height !== w) ghostImg.width = ghostImg.height = w; else ghostImg.getContext('2d').clearRect(0, 0, w, w);
        const c = ghostImg.getContext('2d');
        c.save();
        c.scale(zoom, zoom); c.translate(half, half * 1.6);
        c.lineCap = c.lineJoin = 'round';
        draw(c);
        c.restore();
        ctx.globalAlpha = 0.45;
        ctx.drawImage(ghostImg, snap(x) - half, snap(y) - half * 1.6, w / zoom, w / zoom);
        ctx.globalAlpha = 1;
    }

    const guestsOf = (rec) => [me, ...others.values()].filter((g) => g !== rec && (g === me ? myVehicle : g.vehicle) === GUEST_ABOARD && hostOf(g) === rec);
    const seatsOf = (rec) => (vehicles.get(rec.vehicle) || {}).seats || 0;
    // hostOf is whoever steers what someone is on. The server doesn't tell us
    // our own: it's the one in the same place.
    function hostOf(g) {
        if (g !== me) return g.host === me.id ? me : others.get(g.host);
        for (const o of others.values()) if (seatsOf(o) && Math.hypot(o.x - me.x, o.y - me.y) < 60) return o;
        return null;
    }
    // overRocks is how high someone riding is, going over the rocks: up before
    // each one and down after it. Also the depth to draw them at, before them.
    function overRocks(v, vehicle) {
        const how = vehicle && vehicles.get(vehicle);
        return how && !how.goes ? hopAt(v, v.y + playerH / 2, Art.MOUNTS[vehicle] ? 24 : 15) : { up: 0, z: v.y + playerH / 2 };
    }
    // hopAt is the same for anything: the depth of its feet, how high it jumps, and
    // how many tiles from the middle of the rock it starts.
    function hopAt(v, feet, high, from = 1.35) {
        const out = { up: 0, z: feet };
        const tx = Math.floor(v.x / tileSize), ty = Math.floor(v.y / tileSize);
        for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) {
            if (!rideOver(getTile(x, y), y)) continue;
            const d = Math.hypot(v.x - (x + 0.5) * tileSize, (v.y - (y + 0.5) * tileSize) * 1.25) / (tileSize * from);
            if (d >= 1) continue;
            out.up = Math.max(out.up, (1 - d * d) ** 2 * high);
            out.z = Math.max(out.z, (y + 1) * tileSize + 1);
        }
        return out;
    }
    // drawPerson draws a player, on foot, riding or on the water.
    // action: {dir, swing, tool, tier}.
    function drawPerson(rec, v, vehicle, now, action) {
        const moving = animate(rec, v, now), look = lookOf(rec), idle = now / 1000;
        if (rec.brave) { // an elixir at work
            const x = v.x - camX, y = v.y - 6 - camY, r = 34 + Math.sin(now / 260) * 3, g = ctx.createRadialGradient(x, y, 6, x, y, r);
            g.addColorStop(0, 'rgba(255,170,205,0.55)'); g.addColorStop(1, 'rgba(255,170,205,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
        const px = v.x - camX, py = v.y + playerH / 2 - camY - overRocks(v, vehicle).up;
        // On the Moon every step is a leap.
        const hop = realm === 1 && !vehicle && moving && !action ? Math.abs(Math.sin((rec.walk || 0) * 0.45)) * 8 : 0;
        if (rec.light) at(px, py, (c) => Art.aura(c, idle, vehicle ? 60 : topOf(rec)));
        if (hop > 0.5) { ctx.fillStyle = 'rgba(24,22,36,0.28)'; ctx.beginPath(); ctx.ellipse(px, py, 9, 3, 0, 0, Math.PI * 2); ctx.fill(); }
        (rec.away ? ghostAt : at)(px, py - hop, (c) => {
            if (!vehicle && rec.light && !Art.isPerson(rec.form)) { // in the shape of some creature
                const way = headingOf(rec);
                mirror(c, rec, way);
                Art.creature(c, rec.form, moving ? (rec.walk || 0) * 1.4 : now / 250, moving, rec.side || 0, way);
                return;
            }
            if (!vehicle || !(isCar(vehicle) || vehicle === TRACTOR || Art.MOUNTS[vehicle] || Art.RIDES[vehicle])) {
                const dir = action ? action.way || action.dir : rec.way || rec.dir || 'down';
                Art.human(c, look, Object.assign({ dir, t: rec.walk || 0, moving, idle }, action));
                if (rec.torch && !action) Art.heldTorch(c, dir, idle);
                if (rec.plays) Art.notes(c, idle);
                return;
            }
            if (isCar(vehicle) || vehicle === TRACTOR) {
                const dir = rec.dir || 'right', turn = rec.walk || 0, ride = (p, i) => (k, to) => Art.human(k, lookOf(p), { dir: to, seated: true, idle: idle + i });
                if (dir === 'left') c.scale(-1, 1);
                if (isCar(vehicle)) (vehicle === CAR ? Art.car : Art.electric)(c, paintOf(rec), dir, idle, turn, moving, [rec, ...guestsOf(rec)].map(ride));
                else Art.tractor(c, dir, idle, turn, moving, ride(rec, 0));
                return;
            }
            let way = Art.TURNS.has(vehicle) ? headingOf(rec) : '';
            if (way.includes('-') && !Art.TURNS8.has(vehicle)) way = rec.dir === 'up' || rec.dir === 'down' ? rec.dir : '';
            if (way.includes('-')) mirror(c, rec, way);
            const sit = (p, i) => (k, to = 'right') => { Art.human(k, lookOf(p), { dir: to, seated: true, idle: idle + i }); if (p.torch && (way || vehicle === BALLOON)) Art.heldTorch(k, to, idle); };
            if (way) { // it comes or goes, with whoever rides it
                if (Art.RIDES[vehicle]) Art.RIDES[vehicle](c, rec.walk || 0, moving, [rec, ...guestsOf(rec)].map(sit), way);
                else Art.MOUNTS[vehicle](c, rec.walk || 0, moving, way, () => { c.save(); c.translate(0, -Art.SEAT[vehicle] - (vehicle === BICYCLE ? 0 : 5)); sit(rec, 0)(c, way); c.restore(); }, look);
                return;
            }
            c.scale(rec.face || 1, 1);
            if (Art.RIDES[vehicle]) { // it draws its own passengers, where they sit
                Art.RIDES[vehicle](c, inAir(vehicle) ? idle : rec.walk || 0, moving, [rec, ...guestsOf(rec)].map(sit));
                return;
            }
            if (vehicle === SHIP || vehicle === STEAMER) for (const [i, g] of guestsOf(rec).entries()) { // friends sit along the deck, facing the way it goes
                c.save(); c.translate([-22, 20, -40, 38, -56, 56, -66, 66][i] || 0, vehicle === SHIP ? -10 : -24); Art.human(c, lookOf(g), { dir: 'right', seated: true, idle: idle + i }); c.restore();
            }
            Art.MOUNTS[vehicle](c, vehicle > 3 && vehicle < 7 || vehicle === STEAMER ? idle * 1.6 : rec.walk || 0, moving, '', null, look);
            c.translate(0, -Art.SEAT[vehicle]);
            Art.human(c, look, vehicle === 4 ? { dir: 'right', idle } : { dir: 'right', seated: true, idle });
            if (rec.torch) Art.heldTorch(c, 'right', idle);
        });
        if (rec.light) at(px, py, (c) => Art.motes(c, idle, vehicle ? 60 : topOf(rec)));
    }

    // paintOf is the color of someone's car or plane: that of their clothes.
    const paintOf = (rec) => Art.decodeLook(rec.look).shirt;

    const aloft = (rec) => (rec.high || 0) > 0.1; // is their plane off the ground?

    // drawPlane draws a plane in the air. It points where it is going.
    function drawPlane(rec, v, now) {
        const dx = v.x - (rec.px === undefined ? v.x : rec.px), dy = v.y - (rec.py === undefined ? v.y : rec.py), dt = Math.min(0.1, (now - (rec.pt || now)) / 1000);
        const around = (a) => Math.atan2(Math.sin(a), Math.cos(a));
        if (rec.heading === undefined || now - rec.pt > 1000) { rec.heading = { left: Math.PI, up: -Math.PI / 2, down: Math.PI / 2 }[rec.dir] || 0; rec.bank = 0; }
        if (Math.hypot(dx, dy) > 0.6) {
            const turn = around(Math.atan2(dy, dx) - rec.heading), k = 1 - Math.exp(-dt * 12);
            rec.heading += turn * k;
            rec.bank += (Math.max(-1, Math.min(1, turn * 4)) - rec.bank) * k * 0.5;
            rec.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
        }
        // On the ground until it first moves.
        if (rec.high === undefined || now - rec.pt > 1000) rec.high = Math.hypot(dx, dy) > 0.6 ? 1 : 0;
        if (Math.hypot(dx, dy) > 0.6) rec.moved = now;
        rec.high += ((now - (rec.moved || 0) < 400 ? 1 : 0) - rec.high) * (1 - Math.exp(-dt * 3));
        rec.px = v.x; rec.py = v.y; rec.pt = now;
        const looks = [rec, ...guestsOf(rec)].map((p) => lookOf(p));
        (rec.away ? ghostAt : at)(v.x - camX, v.y + playerH / 2 - camY, (c) => Art.plane(c, paintOf(rec), rec.heading, rec.bank, now / 1000, looks, rec.high));
    }

    // --- Trains ---
    const WAGON = 62; // from the middle of the locomotive to the middle of the wagon
    // wagonSpot finds where the wagon is: that far back on the way the
    // locomotive came. Returns [x, y, dir].
    function wagonSpot(rec, v) {
        const way = rec.trail || (rec.trail = []), last = way[way.length - 1];
        if (last && Math.hypot(v.x - last[0], v.y - last[1]) > 120) way.length = 0;
        if (!way.length) { // just got on: back along the rails
            let [x, y] = [Math.floor(v.x / tileSize), Math.floor(v.y / tileSize)], [dx, dy] = DIRS[rec.dir || 'right'].map((d) => -d);
            const spots = [[v.x, v.y]];
            for (let i = 0; i < 3; i++) {
                const on = [[dx, dy], [dy, dx], [-dy, -dx], [-dx, -dy]].slice(0, i ? 3 : 4).find(([a, b]) => isRail(getTile(x + a, y + b)));
                if (on) [dx, dy] = on;
                x += dx; y += dy; spots.push([(x + 0.5) * tileSize, (y + 0.5) * tileSize]);
            }
            if (spots[1][0] !== v.x || spots[1][1] !== v.y) rec.dir = spots[1][0] > v.x + 1 ? 'left' : spots[1][0] < v.x - 1 ? 'right' : spots[1][1] > v.y ? 'up' : 'down';
            way.push(...spots.reverse());
        } else if (Math.hypot(v.x - last[0], v.y - last[1]) > 0.8) way.push([v.x, v.y]);
        let left = WAGON, [x, y] = [v.x, v.y];
        for (let i = way.length - 1; i >= 0; i--) {
            const [a, b] = way[i], d = Math.hypot(a - x, b - y);
            if (d >= left && d > 0) {
                if (i > 4) way.splice(0, i - 4);
                const dx = x - a, dy = y - b;
                return [x - dx / d * left, y - dy / d * left, Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down'];
            }
            left -= d; x = a; y = b;
        }
        return [x, y, rec.dir || 'right'];
    }
    // drawTrain adds the two parts of a train to what stands on the ground.
    function drawTrain(rec, v, now, add) {
        const moving = animate(rec, v, now), [wx, wy, wdir] = wagonSpot(rec, v), dir = rec.dir || 'right', t = now / 1000;
        const sit = (p, i) => (k, to) => Art.human(k, lookOf(p), { dir: to, seated: true, idle: t + i });
        const part = (x, y, way, draw) => add(y + playerH / 2, () => (rec.away ? ghostAt : at)(x - camX, y + playerH / 2 - camY, (c) => { if (way === 'left') c.scale(-1, 1); draw(c); }));
        part(wx, wy, wdir, (c) => Art.wagon(c, wdir, rec.walk || 0, moving, guestsOf(rec).map(sit)));
        part(v.x, v.y, dir, (c) => Art.locomotive(c, dir, t, rec.walk || 0, moving, sit(rec, 0)));
    }

    function drawMob(m, info, v, now) {
        const moving = animate(m, v, now), art = (!sideOf(v.x) && West.MOBS[m.type]) || Art.MOBS[m.type], top = Art.MOB_TOP[m.type] || 40;
        if (!art) return;
        const feet = v.y + info.size / 2 - camY, x = v.x - camX;
        if (m.flashUntil > now) ctx.filter = 'brightness(1.7)';
        at(x, feet, (c) => {
            const way = headingOf(m);
            mirror(c, m, way);
            art(c, m.type === 7 ? now / 150 : moving ? m.walk * 1.4 : now / 250, moving, way, STRAY[m.type] && m.coat);
        });
        ctx.filter = 'none';
        if (m.hp < info.max_hp) drawBar(x, feet - top - 7, Math.max(24, info.size), m.hp / info.max_hp, '#e0574c');
    }

    // drawPet draws someone's dog or cat: sitting, asleep or on its way.
    const PET_HOP = 0.85;
    function drawPet(a, at0, now) {
        const v = { x: at0.x, y: at0.y - hopAt(at0, 0, 18, PET_HOP).up };
        const moving = animate(a, at0, now), way = headingOf(a), t = moving ? a.walk * 1.6 : now / 250;
        at(v.x - camX, v.y + 7 - camY, (c) => { mirror(c, a, way); Art.pet(c, a.kind, t, moving, way, a.coat, !moving && a.how && a.how < 3 ? 'sit' : ''); });
        const x = v.x - camX, y = v.y - camY;
        if (a.how === 3) { ctx.font = '700 15px ' + FONT; ctx.textAlign = 'center'; ctx.strokeStyle = '#2b2730'; ctx.lineWidth = 3; ctx.fillStyle = '#ffd27a'; ctx.strokeText('!', x, y - 27); ctx.fillText('!', x, y - 27); }
        if (a.how === 2 && !moving) { ctx.font = '600 9px ' + FONT; ctx.textAlign = 'center'; ctx.fillStyle = '#fff6e4'; const k = now / 1600 % 1; ctx.globalAlpha = 1 - k; ctx.fillText('z', x + 8 + k * 5, y - 18 - k * 10); ctx.globalAlpha = 1; }
    }

    const PRODUCE = { 1: 20, 2: 21 }; // animal type -> item it gives
    function drawAnimal(a, info, v, now) {
        const moving = animate(a, v, now), art = Art.ANIMALS[a.type];
        if (!art) return;
        const feet = v.y + (info ? info.size : 20) / 2 - camY, x = v.x - camX;
        const way = headingOf(a);
        at(x, feet, (c) => { mirror(c, a, way); art(c, moving ? a.walk * 2 : now / 60, moving, way); });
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

    // --- Moments: shots, blasts, fireworks ---
    const BALL = 255, BOLT = 254, SEEKER = 253, PLASMA = 252, WATCHER = 23; // the types of what a musket, a shock gun and a smart rifle throw
    const EFFECTS = { fuse: 3500, boom: 1300, firework: 3600, shot: 700, heal: 1300, whistle: 1100, feed: 900, engine: 1000, burn: 2200, zap: 700, fall: 1100, countdown: 10000, liftoff: 6000, shock: 350, zapped: 3500, arc: 300, hum: 1000, tidy: 800, solved: 2800, chime: 1000, dawn: 5000, form: 700, blink: 750, power: 1600, love: 1300, bark: 520, meow: 520, purr: 800 }; // how long each lasts, in ms
    let effects = [], shake = 0;
    const EFFECT_ART = { boom: Art.boom, firework: Art.firework, shot: Art.gunSmoke, heal: Art.healing, whistle: Art.whistle, feed: Art.feed, engine: Art.engine, burn: Art.burn, zap: Art.zap, fall: Art.rockfall, countdown: Art.countdown, liftoff: Art.liftoff, shock: Art.shock, zapped: Art.zapped, arc: Art.arc, hum: Art.hum, tidy: Art.tidy, solved: Art.solved, chime: Art.chime, dawn: Art.dawn, form: Art.form, blink: Art.blink, power: Art.power, love: Art.love, bark: Art.voice, meow: Art.voice, purr: () => {} };
    function drawEffects(now) {
        effects = effects.filter((e) => now - e.at < e.ms);
        for (const e of effects) {
            const k = (now - e.at) / e.ms;
            at(e.x - camX, e.y - camY, (c) => (e.kind === 'fuse' ? (c.translate(0, 12), Art.spark(c, now / 1000)) : EFFECT_ART[e.kind](c, k, e.n, e)));
        }
    }

    // drawProjectiles draws what is in flight.
    function drawProjectiles(now) {
        for (const p of projectiles.values()) {
            const v = viewPos(p, now);
            ctx.fillStyle = 'rgba(38,34,62,0.22)';
            ctx.beginPath(); ctx.ellipse(v.x - camX, v.y - camY + 12, 8, 2.4, 0, 0, Math.PI * 2); ctx.fill();
            at(v.x - camX, v.y - camY, (c) => { c.rotate(Math.atan2(p.vy, p.vx)); if (p.type === BALL) Art.ball(c); else if (p.type === BOLT) Art.bolt(c, now / 1000); else if (p.type === SEEKER) Art.seeker(c, now / 1000); else if (p.type === PLASMA) Art.plasma(c, now / 1000); else if (p.type === WATCHER) Art.ray(c, now / 1000); else if (p.type > 20) { c.scale(1.5, 1.5); Art.fireball(c, now / 1000); } else Art.arrow(c); });
        }
    }

    // swing: facing and arm motion of someone working on a tile.
    function swing(from, tx, ty, tool, tier, now) {
        const dx = tx * tileSize + 16 - from.x, dy = ty * tileSize + 16 - from.y;
        const dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
        return { dir, way: wayOf(dx, dy), swing: (now % 420) / 420, tool: tier ? tool : 'hand', tier };
    }
    const toolFor = (tile) => (FOR_PICKAXE.has(tile) ? 'pickaxe' : 'axe');

    // swingAction: what this player does with their hands while the button is
    // held on something in reach.
    const TOOL_KIND = { pickaxe: 1, axe: 2, sword: 3 };
    // How a tool is drawn: [picture, tier].
    const TOOL_LOOK = { 27: ['pickaxe', 'stone'], 28: ['axe', 'stone'], 99: ['spear', 'stone'], 101: ['knife', 'stone'], 120: ['pickaxe', 'bronze'], 121: ['axe', 'bronze'], 122: ['sword', 'bronze'],
        136: ['pickaxe', 'steel'], 137: ['axe', 'steel'], 138: ['blade', 'steel'], 151: ['blade', 'moon'], 152: ['pickaxe', 'moon'], 201: ['chainsaw', 'steel'], 202: ['jackhammer', 'steel'] };
    ['copper', 'iron'].forEach((tier, i) => ['pickaxe', 'axe', 'sword'].forEach((k, j) => { TOOL_LOOK[52 + i * 3 + j] = [k, tier]; }));
    function swingAction(target, self, now) {
        if (!target) return null;
        const g = gun() || { tool: 'bow', tier: 'wood' };
        if (target.far || (target.mob && g.close)) return Object.assign(swing(self, target.tx, target.ty, g.tool, g.tier, now), { swing: 0.35 });
        const best = bestTool(TOOL_KIND[target.mob ? 'sword' : toolFor(target.tile)]), look = best && TOOL_LOOK[best.item];
        return look ? swing(self, target.tx, target.ty, look[0], look[1], now) : swing(self, target.tx, target.ty, 'hand', '', now);
    }
    // playAction holds the instrument.
    const playAction = (rec, now) => ({ dir: rec.dir === 'left' ? 'left' : 'right', swing: 0.3 + Math.sin(now / 110) * 0.05, tool: 'fiddle', tier: 'wood' });
    // fishAction holds the rod towards the water; the arm shakes in a fight.
    function fishAction(line, v, now) {
        const a = swing(v, line.tx, line.ty, 'rod', 'wood', now);
        delete a.way; // the rod is held in four ways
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
        if (Math.hypot((work.tx + 0.5) * tileSize - v.x, (work.ty + 0.5) * tileSize - v.y) > mineRange + 20) return Object.assign(swing(v, work.tx, work.ty, 'bow', 'wood', now), { swing: 0.35 });
        if (mobAtTile(work.tx, work.ty)) return swing(v, work.tx, work.ty, 'spear', 'stone', now);
        const tile = getTile(work.tx, work.ty);
        return mineable.has(tile) ? swing(v, work.tx, work.ty, toolFor(tile), 'stone', now) : null;
    }

    // handWork is how someone from a farm holds what they work with.
    const HAND_TOOL = [null, 'hoe', 'axe', 'pickaxe', null, null];
    const handWork = (d, v, now) => swing(v, d.work[0], d.work[1], HAND_TOOL[d.job], HAND_TOOL[d.job] ? 'iron' : null, now);

    // --- The clans ---
    const TRADE = { 3: 'hoe', 5: 'hammer', 10: 'hammer', 11: 'pickaxe', 15: 'hammer', 16: 'hammer', 17: 'hammer', 18: 'hammer', 19: 'hammer', 24: 'hammer' }; // role -> what they work with
    // npcPose works out how someone of a clan stands, by what the server says
    // they are doing (see Do... in internal/game/routine.go).
    function npcPose(n, v, self, now) {
        const moving = animate(n, v, now), idle = now / 1000 + n.id * 1.3;
        if (moving) return { dir: n.way, t: n.walk, moving, idle };
        const pose = { dir: n.face, idle }, beat = ((now + n.id * 200) % 1100) / 1100;
        if (n.said && ![4, 5, 6, 10].includes(n.do)) return pose;
        if (n.do === 1 || n.do === 2) return TRADE[n.role] || n.do === 2 ? Object.assign(pose, { swing: beat, tool: n.do === 2 ? 'hammer' : TRADE[n.role], tier: n.role > 9 && n.role < 25 ? 'steel' : 'stone' }) : pose;
        if (n.do === 7) return Object.assign(pose, { swing: 0.55 + Math.sin(now / 260) * 0.3, tool: 'broom', tier: 'wood' });
        if (n.do === 11) return Object.assign(pose, playAction({ dir: Math.sin(now / 2300) > 0 ? 'left' : 'right' }, now));
        if (n.do === 13) return Object.assign(pose, { swing: beat, tool: 'hand' });
        if (n.do === 3) { const [dx, dy] = DIRS[n.face]; n.line = { tx: Math.floor(v.x / tileSize + dx * 2.6), ty: Math.floor(v.y / tileSize + dy * 2.6), state: 1 }; return Object.assign(pose, fishAction(n.line, v, now)); }
        return pose;
    }
    // drawFolk draws someone of a clan at what they are doing.
    function drawFolk(c, n, look, act, now, venue) {
        const t = now / 1000 + n.id;
        if (act.moving) { Art.human(c, look, act); if (n.do === 12) Art.heldTorch(c, act.dir, t); return; }
        if (n.do === 10 && venue) { Art.bather(c, look, act, t); return; }
        if (n.do === 4 || n.do === 5 || n.do === 6) {
            Art.sitter(c, look, act, !venue);
            const side = act.dir.endsWith('left') ? -1 : act.dir.endsWith('right') ? 1 : 0;
            if (!venue && n.do > 4 && !act.dir.startsWith('up')) Art.emblem(c, n.do === 5 ? 2 : 1, n.side, side * 9, -14 - (n.do === 6 ? Math.max(0, Math.sin(t * 1.7)) * 8 : 0), 0.62);
            return;
        }
        if (n.do === 8) c.translate(0, -Math.abs(Math.sin(t * 6)) * 5);
        Art.human(c, look, act);
        if (n.do === 12) Art.heldTorch(c, act.dir, t);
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
        const names = [], speech = []; // drawn last, over trees and homes
        const onScreen = (x, y) => x > camX - 70 && x < camX + VW + 70 && y > camY - 40 && y < camY + VH + 110;

        const x0 = Math.floor(camX / tileSize) - 2, x1 = Math.floor((camX + VW) / tileSize) + 2;
        const y0 = Math.floor(camY / tileSize) - 1, y1 = Math.floor((camY + VH) / tileSize) + 3;
        const room = homeAt(self.x, self.y);
        for (let ty = Math.max(0, y0); ty <= y1; ty++) {
            for (let tx = Math.max(0, x0); tx <= (realm ? x1 : Math.min(x1, mapCW * chunkSize - 1)); tx++) {
                const at = getTile(tx, ty), t = isUnder(ty * tileSize) && OBJECTS[IN_ROCK + at] ? IN_ROCK + at : at, o = OBJECTS[t];
                if (!o || ((t === 16 || t === 17) && roofed(tx, ty, room))) continue;
                add(ty * tileSize + o.z, () => drawObject(t, tx, ty, now, self));
            }
        }
        for (const b of builds.values()) {
            drawHome(b, b === room, add);
            const d = doorOf(b), x = (d[0] + 0.5) * tileSize, y = (d[1] + 1) * tileSize;
            if (b.kind === 1 && b !== room && Math.hypot(self.x - x, self.y - y) < 170) {
                names.push(() => drawLabel(b.owner === myName ? 'Sua casa' : 'Casa de ' + b.owner, x - camX, y - 52 - camY));
            }
        }
        for (const [id, g] of ground) if (onScreen(g.x, g.y)) add(g.y + 6, () => drawDrop(id, g, now));
        const eraHere = clanEra(sideOf(self.x));
        for (const n of npcs) {
            if (n.x === undefined || now - n.seenAt > 1000) continue;
            const fade = Math.min(1, (now - (n.doorAt || 0)) / 300), alpha = n.inside ? 1 - fade : fade;
            const v = viewPos(n, now);
            if (alpha <= 0 || !onScreen(v.x, v.y)) continue;
            const act = npcPose(n, v, self, now), x = v.x - camX, y = v.y + 12 - camY, house = homeAt(v.x, v.y), small = n.role === 31 ? 12 : 0;
            if (house && house !== room) continue; // under another roof
            add(v.y + 12, () => {
                ctx.globalAlpha = alpha;
                at(x, y, (c) => drawFolk(c, n, Art.folkLook(n.side, n.role, eraHere, n.nth), act, now, house));
                if (n.do === 3 && !act.moving && n.line && isWater(getTile(n.line.tx, n.line.ty))) drawLine(n.line, v, now);
                ctx.globalAlpha = 1;
            });
            if (n.inside) continue;
            const wanted = pointed && pointed.npc === n && now < pointed.until;
            if (wanted || Math.hypot(v.x - self.x, v.y - self.y) < 330) names.push(() => drawLabel(n.name, x, v.y - 41 + small - camY));
            speech.push(() => drawSpeech(n, x, v.y - 53 + small - camY, now));
        }
        for (const a of animals.values()) {
            const v = viewPos(a, now), info = animalTypes.get(a.type);
            if (onScreen(v.x, v.y)) add(v.y + (info ? info.size : 20) / 2, () => drawAnimal(a, info, v, now));
        }
        for (const [id, d] of hands) {
            const v = viewPos(d, now);
            if (!onScreen(v.x, v.y)) continue;
            const moving = animate(d, v, now), work = d.work && handWork(d, v, now), x = v.x - camX, y = v.y + 12 - camY;
            const act = work ? Object.assign(work, { idle: now / 1000 + id }) : { dir: d.way || 'down', t: d.walk || 0, moving, idle: now / 1000 + id };
            add(v.y + 12, () => at(x, y, (c) => Art.human(c, Art.dressed(d.look, 2, sideOf(d.x)), act)));
            names.push(() => drawLabel(d.name + (d.waits ? ' · sem pagamento' : ''), x, v.y - 41 - camY));
            speech.push(() => drawSpeech(d, x, v.y - 53 - camY, now));
        }
        for (const a of pets.values()) {
            const v = viewPos(a, now), house = homeAt(v.x, v.y);
            if (!onScreen(v.x, v.y)) continue;
            if (house && house !== room) continue;
            add(hopAt(v, v.y + 7, 0, PET_HOP).z, () => drawPet(a, v, now));
            if (Math.hypot(v.x - self.x, v.y - self.y) < 120) names.push(() => drawLabel(a.name, v.x - camX, v.y - 24 - camY));
        }
        for (const [id, r] of robots) { // in the air they go over everything
            const v = viewPos(r, now), moving = animate(r, v, now), base = !moving && !r.busy;
            if (r.name) { // an android
                if (!onScreen(v.x, v.y)) continue;
                const home = getTile(Math.floor(v.x / tileSize), Math.floor(v.y / tileSize)), over = solidSet.has(home) && home !== ANDROID_BASE;
                add(v.y + (over ? 44 : 14), () => at(v.x - camX, v.y + 8 - camY, (c) => Art.android(c, now / 1000 + id % 7, { seed: id, dir: moving || r.busy ? r.way : 'down', moving, busy: r.busy, off: r.off && base, fights: r.busy && effects.some((e) => e.kind === 'arc' && Math.hypot(e.x - v.x, e.y - v.y) < 40) })));
                if (!r.off) names.push(() => drawLabel(r.name, v.x - camX, v.y - 48 - camY));
                continue;
            }
            if (onScreen(v.x, v.y)) add(v.y + (base ? 14 : 44), () => at(v.x - camX, v.y + 8 - camY, (c) => { const way = moving ? headingOf(r) : 'down'; mirror(c, r, way); Art.robot(c, now / 1000 + id % 7, r.job, r.busy, r.off && base, moving, way); }));
        }
        for (const m of mobs.values()) {
            const v = viewPos(m, now), info = mobTypes.get(m.type);
            if (info && onScreen(v.x, v.y)) add(v.y + info.size / 2, () => drawMob(m, info, v, now));
        }
        for (const o of others.values()) {
            const v = viewPos(o, now);
            if (!onScreen(v.x, v.y)) continue;
            const aboard = o.vehicle === GUEST_ABOARD && hostOf(o); // drawn with the ship
            const act = o.fish ? fishAction(o.fish, v, now) : o.plays ? playAction(o, now) : workAction(o.work, v, now);
            if (o.vehicle === TRAIN) drawTrain(o, v, now, add);
            else if (o.vehicle === PLANE) add(v.y + (aloft(o) ? 1e6 : playerH), () => drawPlane(o, v, now));
            else if (!aboard) add(overRocks(v, o.vehicle).z + (o.vehicle === BALLOON || o.vehicle === DRONE ? 1e6 : 0), () => (o.sleep ? drawSleeper(o, v, o.sleep, now) : drawPerson(o, v, o.vehicle, now, act)));
            if (o.fish) names.push(() => drawLine(o.fish, v, now));
            const house = homeAt(v.x, v.y);
            if (house && house !== room) continue; // under the roof
            const on = aboard ? (aboard === me ? myVehicle : aboard.vehicle) : o.vehicle;
            const top = v.y - (on === BALLOON ? 186 : on === DRONE ? 56 : on === PLANE ? 90 * ((aboard || o).high || 0) : 0) - (aboard ? 76 + Math.max(0, guestsOf(aboard).filter((g) => g !== me).indexOf(o)) * 16 : o.vehicle === CARRIAGE || o.vehicle === TRAIN ? 86 : o.vehicle ? 60 : topOf(o)) - camY;
            names.push(() => drawLabel(o.name + (o.away ? ' · no menu' : ''), v.x - camX, top));
            speech.push(() => drawSpeech(o, v.x - camX, top - 12, now));
        }
        const action = fishing ? fishAction(fishing, self, now) : me.plays ? playAction(me, now) : swingAction(target, self, now);
        if (fishing) names.push(() => drawLine(fishing, self, now));
        if (myVehicle === TRAIN) drawTrain(me, self, now, add);
        else if (myVehicle === PLANE) add(self.y + (aloft(me) ? 1e6 : playerH), () => drawPlane(me, self, now));
        else add(overRocks(self, myVehicle).z + (myVehicle === BALLOON || myVehicle === DRONE ? 1e6 : 0), () => {
            if (mySleep) { drawSleeper(me, self, mySleep, now); return; }
            if (myVehicle === GUEST_ABOARD && hostOf(me)) return;
            drawPerson(me, self, myVehicle, now, action);
            if (nano && !flying()) at(self.x - camX, self.y + playerH / 2 - camY, (c) => Art.nano(c, now / 1000));
            if (patched) at(self.x - camX, self.y + playerH / 2 - camY, (c) => Art.cured(c, now / 1000));
            if (action) { me.dir = action.dir; me.way = action.way || action.dir; }
        });
        speech.push(() => drawSpeech(me, self.x - camX, self.y - (myVehicle === PLANE ? 150 : myVehicle === DRONE || (hostOf(me) || {}).vehicle === DRONE && myVehicle === GUEST_ABOARD ? 130 : flying() ? 250 : myVehicle ? 62 : topOf(me) + 2) - camY, now));

        list.sort((a, b) => a.z - b.z);
        for (const e of list) try { e.draw(); } catch (err) { complain(err); ctx.restore(); ctx.globalAlpha = 1; }
        for (const draw of names.concat(speech)) draw();
    }
    // roofed: is this tile inside a home seen from outside?
    function roofed(tx, ty, room) {
        const b = homeAt((tx + 0.5) * tileSize, (ty + 0.5) * tileSize);
        return !!b && b !== room;
    }

    // drawTarget points out what E or a click would act on: a frame around a tile,
    // a ring under someone, or a ghost of what would be placed.
    function drawTarget(t) {
        if (job && job.t.act === 'go') {
            const x = job.t.x - camX, y = job.t.y - camY, k = performance.now() / 600 % 1;
            ctx.strokeStyle = 'rgba(255,250,235,' + (0.8 - k * 0.6).toFixed(2) + ')';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.ellipse(x, y, 5 + k * 8, 2.6 + k * 4, 0, 0, Math.PI * 2); ctx.stroke();
        }
        if (!t || t.act === 'go') return;
        const frame = (tx, ty, color) => {
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(tx * tileSize - camX + 1, ty * tileSize - camY + 1, tileSize - 2, tileSize - 2, 7);
            ctx.stroke();
        };
        const rec = t.mob || t.npc || (t.id && others.get(t.id)) || (t.pet && pets.get(t.pet)) || (t.hand && hands.get(t.hand));
        if (rec) {
            const v = viewPos(rec, performance.now()), r = t.mob ? (mobTypes.get(t.mob.type) || {}).size || 24 : 24;
            ctx.strokeStyle = t.act !== 'hit' ? 'rgba(255,250,235,0.85)' : working ? '#ff7a66' : 'rgba(255,140,120,0.8)';
            ctx.lineWidth = 2;
            if (t.far) ctx.setLineDash([5, 4]);
            ctx.beginPath(); ctx.ellipse(v.x - camX, v.y + r / 2 - camY - 2, r * 0.75 + 5, r * 0.34 + 4, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.setLineDash([]);
            return;
        }
        if (!t.item) {
            frame(t.tx, t.ty, working ? '#ffd27a' : t.act ? 'rgba(255,250,235,0.85)' : 'rgba(255,250,235,0.35)');
            return;
        }
        const kit = KITS[t.tile];
        if (kit) {
            const x = (t.tx - Math.floor(kit[1] / 2)) * tileSize - camX, y = (t.ty - kit[2] + 1) * tileSize - camY, s = sideOf(t.tx * tileSize);
            ctx.fillStyle = t.bad ? 'rgba(224,87,76,0.35)' : 'rgba(150,214,120,0.35)'; ctx.strokeStyle = t.bad ? '#e0574c' : '#e9ffd8'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.roundRect(x, y, kit[1] * tileSize, kit[2] * tileSize, 7); ctx.fill(); ctx.stroke();
            ctx.globalAlpha = t.bad ? 0.35 : 0.65;
            Art.stamp(ctx, zoom, 'kit.' + kit[0] + s, 98, 180, 24, (c) => Art.farm(c, kit[0], s, false), x + kit[1] * 16, y + kit[2] * tileSize);
            ctx.globalAlpha = 1;
            return;
        }
        frame(t.tx, t.ty, 'rgba(255,250,235,0.85)');
        const x = t.tx * tileSize + 16 - camX, y = t.ty * tileSize - camY;
        ctx.globalAlpha = 0.6;
        if (t.tile === 93) { const s = sideOf(t.tx * tileSize); Art.stamp(ctx, zoom, 'ghost.' + s, 74, 156, 24, (c) => Art.home(c, 1, 3, 3, 0, s, false), x, y + 32); }
        else if (OBJECTS[t.tile]) stampObject(t.tile, t.tx, t.ty, 0);
        else drawIcon(t.item, x, y + 16, 26, zoom);
        ctx.globalAlpha = 1;
    }

    function drawMineProgress() {
        if (!predictedMine) return;
        drawBar(predictedMine.tx * tileSize + 16 - camX, predictedMine.ty * tileSize + tileSize - camY, 26,
            Math.min(predictedMine.damage / predictedMine.hp, 1), '#ffc65c');
    }

    // goalSpot is where the arrow points: a place picked on the map or what was
    // left behind. Arriving is enough to forget the first.
    function goalSpot() {
        const far = (g, d) => Math.hypot(g[0] - me.x, g[1] - me.y) > d;
        if (pointed && performance.now() > pointed.until) pointed = null;
        if (pointed && npcSeen(pointed.npc) && seeking) seeking = [pointed.npc.x, pointed.npc.y - 26];
        if (seeking && !far(seeking, 90)) seeking = pointed = null;
        if (bundleAt && !far(bundleAt, 420)) {
            // It fell on the closest free ground: find it.
            let found = null;
            const bx = Math.floor(bundleAt[0] / tileSize), by = Math.floor(bundleAt[1] / tileSize);
            for (let ty = by - 13; ty <= by + 13 && !found; ty++) for (let tx = bx - 13; tx <= bx + 13; tx++) if (getTile(tx, ty) === BUNDLE) { found = [(tx + 0.5) * tileSize, (ty + 0.5) * tileSize]; break; }
            if (found) bundleAt = found;
            else if (getTile(bx, by) !== -1 && !far(bundleAt, 300)) keepBundle(null);
        }
        const goal = seeking || bundleAt;
        return goal && wayTo(goal);
    }
    // drawGuide points at it: an arrow over it, or one at the screen's edge.
    function drawGuide(self, now) {
        const g = goalSpot();
        if (!g) return;
        const x = g[0] - camX, y = g[1] - camY, m = 40, low = VH * 0.84; // the hotbar is below that
        if (x > m && x < VW - m && y > m && y < low) { at(x, y - 34 + Math.sin(now / 200) * 3, Art.arrowDown); return; }
        // Where the line from the player to it leaves the view.
        const px = self.x - camX, py = self.y - camY, dx = x - px, dy = y - py;
        const k = Math.min(dx > 0 ? (VW - m - px) / dx : dx < 0 ? (m - px) / dx : 1, dy > 0 ? (low - py) / dy : dy < 0 ? (m - py) / dy : 1);
        at(px + dx * k, py + dy * k, (c) => { c.rotate(Math.atan2(dy, dx) - Math.PI / 2); c.translate(0, 10 + Math.sin(now / 200) * 3); Art.arrowDown(c); });
    }

    // touchPrompt is the same on a touch screen, where it is a button too.
    function touchPrompt(t) {
        if (fishing) return ['', 'Esperando um peixe… toque para recolher a linha', 'Agora! Toque para fisgar', 'Segure o dedo para subir a barra'][fishing.state];
        if (!t || !t.text) return '';
        const says = t.text[0].toUpperCase() + t.text.slice(1);
        return t.act === 'hit' && !usingMouse && !job ? 'Segure: ' + t.text : says;
    }
    const canTap = (t) => byTouch && !mySleep && (!!fishing || !usingMouse && !!t && !!t.act && !!t.text && t.act !== 'go' && !(job && job.t === t));
    // promptFor puts a target in words, for the key or the button that does it.
    function promptFor(t) {
        if (mySleep) return mySleep === 1 ? 'Dormindo na cama… ande para levantar' : 'Dormindo no chão… ande para levantar';
        if (byTouch) return touchPrompt(t);
        const key = usingMouse ? 'clique' : 'E';
        if (fishing) return ['', 'Esperando um peixe… ' + key + ' recolhe a linha', 'Agora! ' + (usingMouse ? 'Clique' : 'Aperte E') + ' para fisgar', 'Segure ' + (usingMouse ? 'o botão' : 'E') + ' para subir a barra'][fishing.state];
        if (!t || !t.text) return '';
        if (!t.act) return t.text;
        if (usingMouse) return (t.space && t.act === 'hit' && !t.mob ? 'Segure o botão: ' : 'Clique: ') + t.text;
        return (t.space ? 'Segure espaço: ' : t.act === 'hit' ? 'Segure E: ' : 'E: ') + t.text + (gun() && (t.far || (t.mob && t.act === 'hit' && gun().close)) ? ' com ' + gun().name : '');
    }
    // runwayHere: is there an open strip to land on? Mirrors World.runway.
    function runwayHere() {
        const px = Math.floor(me.x / tileSize), py = Math.floor(me.y / tileSize);
        const free = (x, y) => { const t = getTile(x, y); return t !== -1 && !solidSet.has(t) && !cropOf(t) && !homeAt((x + 0.5) * tileSize, (y + 0.5) * tileSize); };
        for (let y = py - 2; y <= py + 2; y++) for (let x = px - 2; x <= px + 2; x++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            let n = 0;
            while (n < 8 && free(x + a * n, y + b * n)) n++;
            if (n === 8) return true;
        }
        return false;
    }
    // quickActions are the buttons over the hotbar: [key, label].
    function quickActions() {
        const out = [];
        if (mySleep || fishing) return out;
        const below = mine.level > 0 || realm > 0;
        if (hp < maxHP * 0.8) { const food = bestFood(); if (food) out.push(['H', 'Comer (' + UI.itemName(food) + ')']); }
        if (myVehicle) {
            let shore = !afloat();
            if (!shore) tilesAround(tileSize * 2, (t) => { if (!isWater(t) && t !== -1 && !solidSet.has(t)) shore = true; });
            if (myVehicle === PLANE) out.push(['B', !aloft(me) ? 'Sair do avião' : runwayHere() ? 'Pousar' : 'Procure uma pista: oito passos livres']);
            else if (myVehicle === BALLOON) out.push(['B', shore ? 'Pousar' : 'Procure onde pousar']);
            else if (myVehicle === DRONE) out.push(['B', (auto ? 'Indo sozinho. ' : '') + (shore ? 'Pousar' : 'Procure onde pousar') + ' (bateria: ' + Math.max(0, charge - 1) + '%)']);
            else if (myVehicle === TRAIN || myVehicle === GUEST_ABOARD && (hostOf(me) || {}).vehicle === TRAIN) { if (shore) out.push(['M', 'Descer do trem']); }
            else if (shore) out.push(['M', flying() ? ((hostOf(me) || {}).vehicle === PLANE ? (aloft(hostOf(me)) ? 'Saltar de paraquedas' : 'Descer do avião') : (hostOf(me) || {}).vehicle === DRONE ? 'Descer do drone' : 'Descer do balão') : afloat() && !(myVehicle === GUEST_ABOARD && [CARRIAGE, CAR, ELECTRIC].includes((hostOf(me) || {}).vehicle)) ? 'Desembarcar' : 'Descer' + (myVehicle === ELECTRIC ? ' (bateria: ' + (charge - 1) + '%)' : '')]);
        } else if (!below) {
            let sea = false;
            const ride = [...others.values()].find((o) => !(o.vehicle === PLANE && aloft(o)) && seatsOf(o) > guestsOf(o).length && Math.hypot(o.x - me.x, o.y - me.y) < 130);
            if (inventory.get(110) || inventory.get(111) || inventory.get(145) || inventory.get(179)) tilesAround(tileSize * 2, (t) => { if (isWater(t)) sea = true; });
            let rails = false;
            if (inventory.get(LOCOMOTIVE_ITEM)) tilesAround(tileSize * 2, (t) => { if (isRail(t)) rails = true; });
            if (rails && !(ride && ride.vehicle === TRAIN)) out.push(['M', 'Subir no trem']);
            else if (sea && !(ride && ride.vehicle === TRAIN)) out.push(['M', 'Embarcar']);
            else if (ride) out.push(['M', 'Subir ' + ({ [SHIP]: 'no navio', [STEAMER]: 'no navio', [CARRIAGE]: 'na carruagem', [TRAIN]: 'no trem', [CAR]: 'no carro', [ELECTRIC]: 'no carro elétrico', [PLANE]: 'no avião', [DRONE]: 'no drone' }[ride.vehicle] || 'no balão') + ' de ' + ride.name]);
            else if (!homeAt(me.x, me.y)) {
                const gas = inventory.get(GASOLINE) > 0;
                const electric = inventory.get(ELECTRIC_ITEM) > 0;
                if (electric && charge > 1) out.push(['M', 'Entrar no carro elétrico (' + (charge - 1) + '%)']);
                else if (gas && inventory.get(CAR_ITEM)) out.push(['M', 'Entrar no carro']);
                else if ([24, 146, 170, 184].some((id) => inventory.get(id))) out.push(['M', 'Montar']);
                else if (inventory.get(TRACTOR_ITEM)) out.push(['M', gas ? 'Subir no trator' : 'Trator: falta gasolina']);
                else if (inventory.get(CAR_ITEM)) out.push(['M', 'Carro: falta gasolina']);
                else if (electric) out.push(['M', 'Carro elétrico: sem bateria']);
            }
            if (inventory.get(DRONE_ITEM) && !homeAt(me.x, me.y) && (charge > 1 || !inventory.get(PLANE_ITEM) && !inventory.get(BALLOON_ITEM))) out.push(['B', charge > 1 ? 'Voar de drone (' + (charge - 1) + '%)' : 'Drone: sem bateria']);
            else if (inventory.get(PLANE_ITEM) && !homeAt(me.x, me.y)) out.push(['B', inventory.get(GASOLINE) ? 'Voar de avião' : 'Avião: falta gasolina']);
            else if (inventory.get(BALLOON_ITEM) && !homeAt(me.x, me.y)) out.push(['B', 'Subir no balão']);
        }
        if (realm === 1 && !myVehicle && inventory.get(ROVER_ITEM)) out.push(['M', 'Subir no jipe lunar']);
        const home = myHome(), door = home && doorOf(home);
        if (home && !flying() && (homeAt(me.x, me.y) === home || Math.hypot((door[0] + 0.5) * tileSize - me.x, (door[1] + 0.5) * tileSize - me.y) < 100)) out.push(['R', 'Reformar a casa']);
        const friend = !myVehicle && myPet();
        if (friend) out.push(['P', 'Cuidar de ' + pets.get(friend).name]);
        if (openDoor() && !flying()) out.push(['T', 'Fechar a porta']);
        if (shine) out.push(['G', 'A sua luz: poderes e formas']);
        const g = gadget();
        if (g) out.push(['F', me.plays && g === 174 ? 'Parar de tocar' : UI.GADGETS[g] + ' (' + UI.itemName(g) + ')']);
        if (canSleep() && !flying()) {
            const roof = homeAt(me.x, me.y);
            out.push(['Z', roof && roof === myHome() ? 'Dormir na cama' : byFire() ? 'Dormir perto do fogo' : 'Dormir no chão, sem fogo']);
        }
        return out;
    }

    // drawTheAir gathers the lights and hands the view to sky.js.
    function drawTheAir(self, now) {
        if (realm) { Art.realmAir(ctx, realm, { x: camX, y: camY, w: VW, h: VH }, now); return; }
        const lights = [];
        const light = (x, y, r, power) => { if (x > camX - r && x < camX + VW + r && y > camY - r && y < camY + VH + r) lights.push([x - camX, y - camY, r, power]); };
        if (mine.level || Sky.darkness(timeOfDay) > 0) {
            const flick = (seed) => 1 + Math.sin(now / 130 + seed * 7) * 0.025 + Math.sin(now / 53 + seed) * 0.012;
            light(self.x, self.y - 8, me.torch ? 235 * flick(1) : 105, me.torch ? 0.95 : 0.5);
            if (myVehicle === BALLOON) light(self.x, self.y - 120, 210 * flick(5), 0.95); // its fire
            if (myVehicle === DRONE) light(self.x, self.y - 50, 190, 0.9);
            const beam = (rec, v) => { const [dx, dy] = DIRS[rec.dir || 'right']; light(v.x + dx * 90, v.y - 20 + dy * 90, 190, 0.95); light(v.x, v.y - 20, 110, 0.8); };
            const lamps = (vehicle) => vehicle === TRAIN || isCar(vehicle) || vehicle === TRACTOR || vehicle === PLANE;
            if (lamps(myVehicle)) beam(me, self);
            for (const o of others.values()) if (lamps(o.vehicle)) beam(o, viewPos(o, now));
            for (const o of others.values()) { const v = viewPos(o, now); if (o.vehicle === DRONE) light(v.x, v.y - 50, 190, 0.9); if (o.vehicle === BALLOON) light(v.x, v.y - 120, 210 * flick(v.x + 1), 0.95); light(v.x, v.y - 8, o.torch ? 235 * flick(v.x) : 60, o.torch ? 0.95 : 0.35); }
            if (shine) light(self.x, self.y - 14, 230, 0.95);
            for (const o of others.values()) if (o.light) light(o.x, o.y - 14, 230, 0.95);
            const reach = Math.ceil(fireRadius / tileSize) + 2;
            for (let ty = Math.floor(camY / tileSize) - reach; ty <= (camY + VH) / tileSize + reach; ty++) for (let tx = Math.floor(camX / tileSize) - reach; tx <= (camX + VW) / tileSize + reach; tx++) {
                const t = getTile(tx, ty), big = t === BONFIRE;
                if (big || t === CAMPFIRE) light(tx * tileSize + 16, ty * tileSize + 10, fireRadius * (big ? 1.7 : 1.25) * flick(tx + ty), 1);
                else if (t === GAS_LAMP) light(tx * tileSize + 16, ty * tileSize - 14, fireRadius * 1.2, 0.98);
                else if (t === BULB_ON) light(tx * tileSize + 29, ty * tileSize - 10, fireRadius * 1.6, 1);
                else if (t === GENERATOR_ON || t === FRIDGE_ON || t === RADIO_ON) light(tx * tileSize + 16, ty * tileSize + 4, 70, 0.6);
                else if (t === COMPUTER_ON || t === MICROWAVE_ON || t === ROBOT_BASE) light(tx * tileSize + 16, ty * tileSize + 2, 85, 0.7);
                else if (t === GROWER_ON) light(tx * tileSize + 16, ty * tileSize - 8, 130, 0.85);
                else if (t === HUB_ON || t === KITCHEN_ON || t === ANDROID_BASE) light(tx * tileSize + 16, ty * tileSize, 105, 0.8);
                else if (t === SENTINEL_ON) light(tx * tileSize + 16, ty * tileSize - 24, 150, 0.8);
                else if (t === ANTENNA_ON) light(tx * tileSize + 16, ty * tileSize - 80, 60, 0.7);
                else if (t === HEAL_POD_ON || t === MODULE) light(tx * tileSize + 16, ty * tileSize, 130, 0.85);
                else if (t === PORTAL) light(tx * tileSize + 16, ty * tileSize, 110, 0.75);
                else if (t === PAD_READY || t === PAD_SHIP) light(tx * tileSize + 16, ty * tileSize - 20, 150, 0.85);
                else if (t === FACTORY_ON) light(tx * tileSize + 26, ty * tileSize + 14, 120, 0.8);
                else if (t === TELEGRAPH) light(tx * tileSize + 10, ty * tileSize, 60, 0.5);
                else if (t === 33) light(tx * tileSize + 16, ty * tileSize - 8, 170 * flick(tx), 0.95);
                else if (t === LADDER_UP) light(tx * tileSize + 16, ty * tileSize, 130, 0.8);
                else if (t === MINE_DOOR) light(tx * tileSize + 24, ty * tileSize + 12, 90, 0.9);
                else if (t === 83 || t === 84) light(tx * tileSize + 16, ty * tileSize + 20, 90, 0.8);
            }
            for (const e of effects) { const k = (now - e.at) / e.ms; if (e.kind === 'boom') light(e.x, e.y, 420 * (1 - k), 1 - k); else if (e.kind === 'fuse') light(e.x, e.y, 90, 0.8); else if (e.kind === 'burn') light(e.x, e.y, 230 * (1 - k * 0.7), 1); else if (e.kind === 'liftoff') light(e.x, e.y - 14 * Math.pow(k * 6, 3), 420, Math.min(1, (1 - k) * 2)); else if (e.kind === 'arc') { light(e.x, e.y, 90, 0.8); light(e.x + e.dx, e.y + e.dy, 110, 0.9); } else if (e.kind === 'shock' || e.kind === 'zapped') light(e.x, e.y, 90, 0.7); else if (e.kind === 'zap') light(e.x, e.y, 130, 0.8 * (1 - k)); else if (e.kind === 'firework' && k > 0.2) light(e.x, e.y - 120, 420, 0.75 * (1 - k)); else if (e.kind === 'shot' && k < 0.2) light(e.x, e.y, 170, 0.8); }
            for (const p of projectiles.values()) if (p.type > 20 && p.type !== BALL) light(p.x, p.y, p.type === BOLT ? 130 : 90, 0.9);
            for (const n of npcs) if (n.do === 12 && npcSeen(n)) { const v = viewPos(n, now); light(v.x, v.y - 8, 190 * flick(n.id), 0.95); }
            for (const r of robots.values()) if (!r.off) { const v = viewPos(r, now); light(v.x, v.y - 20, 80, 0.75); }
            for (const m of mobs.values()) if (m.type > 20) light(m.x, m.y - 40, 150, 0.6);
            const room = homeAt(self.x, self.y);
            for (const b of builds.values()) {
                const x = (b.tx + b.w / 2) * tileSize, y = (b.ty + b.h) * tileSize;
                if (b.kind === 5 && b.done < 100) continue;
                if (b === room) { light(x, y - b.h * 16, b.w * 30 + 70, 0.92); if (b.kind === 5) for (const d of [-80, 80]) light(x + d, y - 90, 260, 0.8); } else light(x, y - 18, b.w * 12 + 30, 0.7);
            }
        }
        const cold = groundKind(Math.floor(me.x / tileSize), Math.floor(me.y / tileSize));
        Sky.draw(ctx, {
            x: camX, y: camY, w: VW, h: VH, tod: timeOfDay, now, lights, cold: cold === Art.SNOW || cold === Art.ICE,
            under: mine.level > 0,
            me: { x: self.x - camX, y: self.y - camY }, season: sky.season,
        });
    }

    // --- What there is to hear (see sound.js) ---
    let struck = null;       // the last blow: {x, y, at}
    let noisesAt = 0, lookAt = 0, howledAt = 0, lastHour = -1, myRoof = null;
    let around = { trees: 0, water: null, fire: null, machines: [], music: null };
    // muffled: there is a wall between the player and a place.
    const muffled = (x, y) => !!me && homeAt(x, y) !== homeAt(me.x, me.y);
    const voice = (v, look, id, text) => { if (v.x !== undefined) Sound.speak(v.x, v.y, text, { id, girl: look.girl, small: !!look.small }, { inside: muffled(v.x, v.y) }); };
    // The sound of work on a tile, by what it is made of.
    function soundOf(t) {
        if (cropOf(t) || GATHER.has(t)) return 'rustle';
        if (isWater(t)) return 'splash';
        if (FOR_PICKAXE.has(t)) return NATURAL.has(t) ? 'pick' : t === 83 || t === 84 || t === 94 ? 'pick' : 'clang';
        return NATURAL.has(t) || solidSet.has(t) ? 'chop' : 'swing';
    }
    function soundOfChange(was, now, tx, ty) {
        if (was === now || cropOf(was) && cropOf(now)) return; // plants grow in silence
        const x = (tx + 0.5) * tileSize, y = (ty + 0.5) * tileSize, o = { inside: muffled(x, y) }, door = (t) => t === DOOR_OPEN || t === 14;
        const name = door(was) && door(now) ? (sideOf(x) ? 'slide' : 'door') : cropOf(now) || GATHER.has(was) && !solidSet.has(now) || cropOf(was) ? 'rustle' : solidSet.has(was) && !solidSet.has(now) ? (soundOf(was) === 'chop' && NATURAL.has(was) ? 'timber' : 'crumble') : solidSet.has(now) ? 'place' : GATHER.has(now) ? '' : 'dig';
        if (name) Sound.at(name, x, y, o);
    }
    const STEP = new Map([[Art.SNOW, 'snow'], [Art.ICE, 'stone'], [Art.SAND, 'sand'], [Art.DIRT, 'sand'], [Art.SWAMP, 'mud'], [Art.STONE, 'stone'], [Art.CAVE, 'stone'], [Art.PATH, 'stone'], [Art.FLOOR, 'wood']]);
    function stepSound(v) {
        const room = homeAt(v.x, v.y);
        if (room) return room.kind === 5 && room.level === 5 ? 'stone' : 'wood';
        return STEP.get(groundKind(Math.floor(v.x / tileSize), Math.floor((v.y + 8) / tileSize))) || (realm ? 'sand' : 'grass');
    }
    // What goes along with what is ridden: [sound, every so many pixels, or every so
    // many ms with the engine on].
    const RIDES = { 1: ['hoof', 60], 7: ['hoof', 64], 9: ['hoof', 60, 'wheel'], 4: ['row', 96], 5: ['row', 110], 6: ['row', 170], 11: ['chain', 26], 12: ['steam', 46], 13: ['steam', 0, 430], 14: ['motor', 0, 200], 15: ['motor', 0, 200], 16: ['prop', 0, 200], 17: ['volt', 0, 220], 18: ['whir', 0, 200], 19: ['volt', 0, 220] };
    // beat is true once every so many ms, for each being and thing apart.
    function beat(rec, key, period, now, phase = 0) {
        const n = Math.floor((now + phase) / period), was = rec[key];
        rec[key] = n;
        return was !== undefined && was !== n;
    }
    // stroke is the same for blows: the first at once, the others when the arm of
    // the drawing comes down.
    function stroke(rec, period, now) {
        if (!(now - rec.strokeSeen < 250)) rec.strokeAt = now;
        rec.strokeSeen = now;
        if (now < rec.strokeAt) return false;
        rec.strokeAt = (Math.floor(now / period + 0.45) + 1.55) * period;
        return true;
    }
    // travels makes the noise of moving; quiet is how softly someone steps.
    function travels(rec, v, vehicle, now, o, quiet = 1) {
        const d = rec.hx === undefined ? 0 : Math.hypot(v.x - rec.hx, v.y - rec.hy), was = rec.gone || 0;
        rec.hx = v.x; rec.hy = v.y;
        if (d > 90) return;
        rec.gone = was + d;
        const ride = RIDES[vehicle], every = ride ? ride[1] : 58;
        if (vehicle && !ride) return;
        if (!every) { if (beat(rec, 'puff', ride[2], now)) Sound.at(ride[0], v.x, v.y, { ...o, gain: d > 0.4 ? 1 : ride[0] === 'volt' ? 0 : 0.45 }); return; }
        const n = Math.floor(rec.gone / every);
        if (n === Math.floor(was / every)) return;
        Sound.at(ride ? ride[0] : stepSound(v), v.x, v.y, { ...o, gain: quiet * (n % 2 ? 1 : 0.7) });
        if (ride && ride[2] && n % 3 === 0) Sound.at(ride[2], v.x, v.y, o);
    }
    // cries: beasts have something to say now and then.
    function cries(rec, type, v, now, o, rare = 1) {
        if (!(rec.cryAt > 0)) rec.cryAt = now + 1500 + Math.random() * 16000 * rare;
        if (now < rec.cryAt) return;
        rec.cryAt = now + (9000 + Math.random() * 20000) * rare;
        if (type === 2 && isNight() && now - howledAt > 16000) { if (Sound.at('howl', v.x, v.y, o)) howledAt = now; } else Sound.cry(type, 'idle', v.x, v.y, o);
    }
    // looksAround counts, twice a second, what makes a place sound as it does.
    function looksAround(self, now) {
        const water = { n: 0, x: 0, y: 0, deep: 0 }, spot = (tx, ty) => [(tx + 0.5) * tileSize, (ty + 0.5) * tileSize], off = (x, y) => Math.hypot(x - self.x, y - self.y);
        let trees = 0, fire = null, song = null;
        const machines = [], room = homeAt(self.x, self.y), sings = (x, y, kind, inside) => { const d = off(x, y); if (d < 640 && !(song && song.d <= d)) song = { x, y, kind, inside, d }; };
        tilesAround(420, (t, tx, ty) => {
            if (isWater(t)) { const [x, y] = spot(tx, ty), k = 1 / (1 + off(x, y) / 60); water.n++; water.x += x * k; water.y += y * k; water.k = (water.k || 0) + k; if (t === 89) water.deep++; return; }
            const work = NATURAL.get(t);
            if (work && work.startsWith('cortar')) trees++;
            if (t === CAMPFIRE || t === BONFIRE) { const [x, y] = spot(tx, ty), d = off(x, y); if (!fire || d < fire.d) fire = { x, y, d }; }
            if (t === FACTORY_ON || t === GENERATOR_ON) machines.push([...spot(tx, ty), t === FACTORY_ON ? 'clank' : 'putter']);
            if (t === RADIO_ON) { const [x, y] = spot(tx, ty); sings(x, y, 'band', muffled(x, y)); }
        });
        const hour = timeOfDay * 24;
        for (const p of [me, ...others.values()]) if (p.plays) sings(p.x, p.y, 'fiddle', muffled(p.x, p.y));
        for (const b of builds.values()) {
            if (b.kind !== 5 || b.done < 100) continue;
            const x = (b.tx + b.w / 2) * tileSize, y = (b.ty + b.h / 2) * tileSize, [from, to] = Art.venue.HOURS[b.level];
            if (hour >= Math.max(from, 17.5) && hour < to && (b.level === 4 || b.level === 6)) sings(x, y, b.era > 7 && b.level === 4 ? 'band' : 'lute', b !== room);
            // The school bell calls the children, and lets them go.
            if (b.level === 2 && lastHour >= 0) for (const at of [from, to]) if (lastHour < at && hour >= at && hour - at < 0.5) Sound.at('schoolbell', x, y - 200);
        }
        lastHour = hour;
        around = { trees, fire, machines: machines.slice(0, 3), music: song, water: water.n > 3 ? { n: water.n, x: water.x / water.k, y: water.y / water.k, sea: water.deep > water.n * 0.35 || water.n > 230 } : null };
    }
    function noises(self, now) {
        if (now - noisesAt < 45) return;
        noisesAt = now;
        if (now - lookAt > 500) { lookAt = now; looksAround(self, now); }
        const room = homeAt(self.x, self.y), kind = groundKind(Math.floor(self.x / tileSize), Math.floor(self.y / tileSize)), wet = Sky.wetness(now);
        Sound.scene(now, { x: self.x, y: self.y, roof: !!room, cave: mine.level > 0, world: realm, side: sideOf(self.x), hour: timeOfDay * 24, season: sky.season, cold: kind === Art.SNOW || kind === Art.ICE, high: kind === Art.STONE, swamp: kind === Art.SWAMP,
            wet, storm: Math.max(0, (wet - 0.6) / 0.4), trees: around.trees, water: around.water, fire: around.fire, playing: !!around.music });
        Sound.tune(now, sideOf(self.x), around.music);
        for (const [i, [x, y, name]] of around.machines.entries()) if (beat(around.machines[i], 'beat', name === 'clank' ? 1050 : 230, now, x)) Sound.at(name, x, y, { inside: muffled(x, y) });
        if (room !== myRoof) { // through a door
            const b = room || myRoof;
            if (builds.has(buildKey(b))) { Sound.at(b.kind === 5 ? 'bell' : sideOf(self.x) ? 'slide' : 'door', self.x, self.y); }
            myRoof = room;
        }
        const wall = (v) => ({ inside: homeAt(v.x, v.y) !== room }), near = (v, d) => v && Math.abs(v.x - self.x) < d && Math.abs(v.y - self.y) < d;
        const works = (rec, tx, ty, period) => { if (stroke(rec, period, now)) { const x = (tx + 0.5) * tileSize, y = (ty + 0.5) * tileSize; Sound.at(soundOf(getTile(tx, ty)), x, y, { inside: muffled(x, y), gain: rec === me ? 0.8 : 1 }); } };
        if (!mySleep) travels(me, self, myVehicle, now, {}, 0.8);
        if (working && !mySleep) { if (working.mob) { if (stroke(me, 420, now)) Sound.at('swing', self.x, self.y); } else works(me, working.tx, working.ty, 420); }
        for (const o of others.values()) {
            const v = viewPos(o, now);
            if (!near(v, 1500)) continue;
            travels(o, v, o.vehicle, now, wall(v));
            if (o.work && near(v, 900)) works(o, o.work.tx, o.work.ty, 420);
            if (!!o.fish !== !!o.cast) { o.cast = !!o.fish; Sound.at('splash', o.fish ? (o.fish.tx + 0.5) * tileSize : v.x, o.fish ? (o.fish.ty + 0.5) * tileSize : v.y); }
        }
        for (const n of npcs) {
            const v = npcSeen(n) ? viewPos(n, now) : null;
            if (!near(v, 900) || n.inside) continue;
            const o = wall(v), house = homeAt(v.x, v.y);
            travels(n, v, 0, now, o, 0.6);
            if (house !== n.roof) { if (n.roof !== undefined && (house || n.roof || {}).kind === 5) Sound.at('bell', v.x, v.y, { ...o, gain: 0.7 }); n.roof = house; }
            const slow = (period, name, gain = 1) => { if (beat(n, 'blow', period, now, n.id * 200)) Sound.at(name, v.x, v.y, { ...o, gain }); };
            if (n.do === 1 && TRADE[n.role]) slow(1100, { hoe: 'dig', pickaxe: 'pick' }[TRADE[n.role]] || (n.role === 5 || n.role === 10 ? 'clang' : 'hammer'));
            else if (n.do === 2) slow(1100, 'hammer');
            else if (n.do === 5) slow(6500, 'page');
            else if (n.do === 6) slow(2600, 'munch');
            else if (n.do === 7) slow(1634, 'sweep');
            else if (n.do === 10) slow(4700, 'bubble');
            else if (n.do === 13) slow(1100, 'rustle');
            else if (n.do === 8 && beat(n, 'blow', 7000, now, n.id * 900) && Math.random() < 0.6) Sound.giggle(v.x, v.y);
        }
        for (const d of hands.values()) if (near(d, 900)) { const v = viewPos(d, now); travels(d, v, 0, now, wall(v), 0.6); if (d.work) works(d, d.work[0], d.work[1], 700); }
        for (const r of robots.values()) if (r.busy && !r.off && near(r, 500) && beat(r, 'blow', 900, now)) Sound.at('whir', r.x, r.y, { gain: 0.6 });
        for (const m of mobs.values()) { const v = viewPos(m, now); cries(m, m.type, v, now, wall(v)); if (m.type === 19 || m.type === 14 || m.type === 18 || m.type === 15) travels(m, v, 1, now, wall(v), 0.6); }
        for (const a of animals.values()) cries(a, a.type === 2 ? 103 : 102, a, now, wall(a), a.type === 2 ? 2 : 1.2);
        for (const a of pets.values()) cries(a, a.kind === 1 ? 100 : 101, a, now, wall(a), 3);
    }

    // One picture that fails must not stop the game: the rest is still drawn, and
    // the reason goes to the console, once.
    const complaints = new Set();
    let broken = false;
    function complain(err) {
        broken = true;
        const what = String(err && err.message || err);
        if (complaints.has(what)) return;
        complaints.add(what);
        console.error('drawing:', err);
    }
    function render() {
        requestAnimationFrame(render);
        if (broken) { broken = false; canvas.width = canvas.width; } // forgets clips and transforms left behind
        try { paint(); } catch (err) { complain(err); }
    }
    function paint() {
        setLayer(zoom);
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, VW, VH);

        if (me) {
            // Camera: centered on the player, stopping at the edges of the map or
            // of the mine's floor.
            const now = performance.now(), self = viewPos(me, now);
            const follow = (p, view, size) => snap(view >= size ? (size - view) / 2 : Math.max(0, Math.min(size - view, p - view / 2)));
            const [left, top, wide, high] = floorBox(self.x, self.y);
            camX = left + follow(self.x - left, VW, wide);
            camY = top + follow(self.y - top, VH, high);
            if (shake > 0.02) { camX += snap(Math.sin(now / 17) * 9 * shake); camY += snap(Math.cos(now / 23) * 7 * shake); shake *= 0.93; }
            if (Art.setSeason(sky.season, sideOf(self.x))) { blocks.clear(); UI.refresh(); }

            const target = paused || mySleep || fishing ? null : job && job.t.act !== 'go' ? job.t : usingMouse ? pointTarget() : keyTarget(false);
            canvas.style.cursor = usingMouse && target && target.act && target.act !== 'go' ? 'pointer' : 'default';
            drawTerrain();
            const moon = realm === 1 && realms.get(1);
            if (moon) at((moon.x + moon.w - 15) * tileSize - camX, (moon.y + 11) * tileSize - camY, (c) => Art.earth(c, 0, 0, 170, now / 1000));
            drawWaterGlints(now);
            if (!mine.level && !realm) Sky.drawWarnings(ctx, camX, camY, now);
            drawTarget(target);
            drawStanding(self, working, now);
            drawProjectiles(now);
            if (!mySleep) drawMineProgress();
            drawTheAir(self, now);
            drawEffects(now);
            noises(self, now);
            drawFight(self, now);
            if (mySleep) { ctx.fillStyle = 'rgba(14,12,40,0.45)'; ctx.fillRect(0, 0, VW, VH); }
            if (now < hurtUntil) { ctx.fillStyle = 'rgba(255,0,0,0.18)'; ctx.fillRect(0, 0, VW, VH); }
            drawGuide(self, now);
            if (voyage) {
                const k = (now - voyage.at) / VOYAGE_MS;
                if (k >= 1) voyage = null; else Art.voyage(ctx, VW, VH, k, voyage.from, voyage.to);
            }

            setLayer(uiScale); // everything below is HUD
            const home = myHome();
            UI.update({
                look: me.look, wear: me.wear, side: me.side, here: sideOf(self.x), name: myName, know, tasks,
                hp, maxHP, chill, nano, sky, time: timeOfDay, map: landMap, me: self, others, above, mine, gps: now - gps.at < 6000 ? gps.people : [],
                home: home && [(home.tx + home.w / 2) * tileSize, (home.ty + home.h) * tileSize], left: bundleAt, guide: seeking || bundleAt,
                prompt: windowOpen() ? '' : promptFor(target), tap: !windowOpen() && canTap(target), actions: quickActions(),
                slots, active: activeSlot, held: holding, bag: inventory, cap: bagCap,
                stations: stationsNear,
                realm, realms, light: shine, air: airLeft, away: !!voyage,
            });

            if (debugOpen) {
                ctx.fillStyle = 'rgba(0,0,0,0.55)';
                ctx.fillRect(0, VH - 22, VW, 22);
                ctx.fillStyle = '#ccc';
                ctx.font = '11px ui-monospace, monospace';
                ctx.textAlign = 'left';
                ctx.textBaseline = 'alphabetic';
                ctx.fillText('id=' + me.id + '  x=' + me.x.toFixed(1) + ' y=' + me.y.toFixed(1) + '  chunks=' + chunks.size + '  others=' + others.size +
                    '  seq=' + seq + ' ack=' + serverAck + '  pending=' + pending.length, 8, VH - 7);
            }
        } else {
            ctx.fillStyle = '#666';
            ctx.font = '20px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.fillText('Conectando…', VW / 2, VH / 2);
        }
    }
    requestAnimationFrame(render);
})();
