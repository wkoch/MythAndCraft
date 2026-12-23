// Myth&Craft interface: HUD, menu window, character creator and title scene.
// Plain DOM. main.js owns the game state and calls in here; clicks go back
// through the handlers given to UI.start.
window.UI = (() => {
    'use strict';

    const ITEM_NAME = {
        1: 'Madeira', 2: 'Pedra', 3: 'Tijolo', 4: 'Prancha', 5: 'Gel', 6: 'Bandagem',
        7: 'Pelagem', 8: 'Osso', 9: 'Coração de ogro', 10: 'Picareta', 11: 'Machado', 12: 'Espada',
        13: 'Porta', 14: 'Cama', 15: 'Baú', 16: 'Semente de trigo', 17: 'Trigo', 18: 'Galinha',
        19: 'Vaca', 20: 'Ovo', 21: 'Leite', 22: 'Casaco de frio', 23: 'Pele de yeti',
        24: 'Cavalo', 25: 'Moto', 26: 'Carro', 27: 'Picareta de pedra', 28: 'Machado de pedra', 29: 'Espada de pedra',
        30: 'Regador', 31: 'Carne', 32: 'Pão',
    };
    const ITEM_INFO = {
        1: 'Vem das árvores. Base de quase tudo.', 2: 'Vem das rochas.', 3: 'Bom para paredes resistentes.',
        4: 'Bom para paredes, portas e móveis.', 5: 'Deixado pelos slimes.', 6: 'Remédio para quando a energia estiver baixa.',
        7: 'Deixada pelos lobos. Serve para fazer uma cama.', 8: 'Deixado pelos esqueletos.', 9: 'Troféu raro de um ogro.',
        10: 'Quebra rochas mais rápido.', 11: 'Corta árvores mais rápido.', 12: 'Aumenta o dano nos monstros.',
        13: 'Abre e fecha com E.', 14: 'Durma nela à noite para recuperar toda a energia.', 15: 'Guarda itens. Abre com E.',
        16: 'Plante em terra arada e regue todo dia.', 17: 'Venda no mercado ou faça pão.', 18: 'Solte na sua fazenda. Bota ovos.',
        19: 'Solte na sua fazenda. Dá leite.', 20: 'Coma ou venda no mercado.', 21: 'Beba ou venda no mercado.',
        22: 'Protege do frio e da nevasca só de estar na mochila.', 23: 'Deixada pelos yetis. Serve para fazer um casaco.',
        24: 'Monte com M.', 25: 'Monte com M.', 26: 'Monte com M.',
        27: 'Mais forte e durável que a de madeira.', 28: 'Mais forte e durável que o de madeira.', 29: 'Mais forte e durável que a de madeira.',
        30: 'Regue as plantas com E. Elas só crescem com a terra molhada.', 31: 'Deixada por javalis e ursos.', 32: 'Feito de trigo. Dá bastante energia.',
    };
    const itemName = (id) => ITEM_NAME[id] || 'Item ' + id;

    const HELP = [
        ['Andar e agir', [
            ['W A S D', 'andar (as setas também servem)'],
            ['Botão esquerdo', 'segure para cortar, minerar ou atacar'],
            ['Botão direito', 'colocar o item escolhido na barra'],
            ['1 a 0, ou a roda', 'escolher o item da barra'],
            ['E', 'usar o que está sob o cursor: porta, cama, baú, loja, morador, animal'],
            ['M', 'montar ou desmontar'],
            ['H', 'comer algo ou usar uma bandagem'],
            ['Z', 'dormir no chão, à noite'],
        ]],
        ['Fazenda', [
            ['B', 'comprar a fazenda onde você está ($100, uma por jogador)'],
            ['P', 'ficar com a casa onde você está (grátis, uma por jogador)'],
            ['E na grama', 'arar a terra da sua fazenda'],
            ['E na planta seca', 'regar (precisa do regador na mochila); a chuva rega sozinha'],
            ['E no trigo maduro', 'colher'],
            ['Balãozinho', 'o animal tem ovo ou leite: chegue perto e use E'],
        ]],
        ['Janelas', [
            ['I ou Tab', 'mochila'],
            ['C', 'criar itens'],
            ['Enter', 'conversar com todos'],
            ['Esc', 'fechar'],
            ['J', 'ligar ou desligar o som'],
            ['K', 'vender a pilha escolhida na barra'],
        ]],
        ['Energia e sono', [
            ['Energia', 'trabalhar, passar frio e levar golpes gasta; comer e dormir recupera'],
            ['Cama', 'entre 18h e 6h, use E: recupera tudo, e nenhum monstro ataca'],
            ['Chão', 'Z: recupera no máximo um quarto, e as feras podem te achar'],
            ['Sem dormir', 'você amanhece com menos energia'],
            ['Energia zero', 'você acorda no hospital, descansado, e a conta é de $ 40'],
            ['Dívida', 'metade de cada venda vai para o hospital; ou pague lá com E'],
        ]],
        ['Dicas', [
            ['Ferramentas', 'quebram com o uso; as de pedra duram mais'],
            ['Neve', 'sem o casaco de frio você perde energia'],
            ['Noite', 'das 20h às 6h saem ursos, onças e javalis; na vila eles não entram'],
            ['Tempestade', 'saia de onde o chão brilhar: ali vai cair um raio'],
            ['Inverno', 'as plantas crescem na metade da velocidade'],
            ['Mercado', 'compra sementes e animais, vende o que você produzir'],
        ]],
    ];

    // --- DOM helpers ---
    function el(tag, cls, kids) {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        for (const k of kids || []) n.append(k);
        return n;
    }
    function button(cls, kids, onClick, label) {
        const b = el('button', cls, kids);
        b.type = 'button';
        if (label) { b.title = label; b.setAttribute('aria-label', label); }
        b.onclick = onClick;
        return b;
    }
    function itemIcon(id) {
        const n = el('span', 'icon');
        n.style.backgroundImage = 'url(' + Art.iconURL(id) + ')';
        return n;
    }

    // person draws a character on a canvas. crop: 'head' or 'full'.
    function paintPerson(canvas, look, crop, pose) {
        const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, w, h);
        const k = crop === 'head' ? w / 37 : h / 62;
        c.setTransform(k, 0, 0, k, w / 2, crop === 'head' ? h + 15 * k : h - 5 * k);
        Art.human(c, look, Object.assign({ dir: 'down', idle: 1 }, pose));
    }
    function person(look, crop, size, pose) {
        const k = el('canvas', 'person');
        k.width = size; k.height = crop === 'head' ? size : Math.round(size * 1.35);
        paintPerson(k, look, crop, pose);
        return k;
    }

    const SEASONS = ['primavera', 'verão', 'outono', 'inverno'];
    const WEATHERS = ['Sol', 'Nublado', 'Chuva', 'Tempestade', 'Neve', 'Neblina'];

    let on = {}; // handlers from main.js

    // =====================================================================
    // HUD
    // =====================================================================
    const hud = {};
    const shown = {}; // last value written, so the DOM is only touched on change
    function changed(key, value) {
        if (shown[key] === value) return false;
        shown[key] = value;
        return true;
    }

    function start(handlers) {
        on = handlers;
        const bar = (cls) => {
            const fill = el('i'), text = el('span');
            return { root: el('div', 'bar ' + cls, [fill, text]), fill, text };
        };
        hud.face = el('canvas', 'face'); hud.face.width = hud.face.height = 128;
        hud.name = el('b'); hud.level = el('span', 'level');
        hud.hp = bar('hp'); hud.xp = bar('xp');
        const status = button('panel status', [hud.face, el('div', 'stats', [el('div', 'who', [hud.name, hud.level]), hud.hp.root, hud.xp.root])],
            () => openMenu('look'), 'Seu personagem');

        hud.sky = el('i', 'sky'); hud.time = el('b'); hud.money = el('span'); hud.debt = el('small', 'debt');
        hud.date = el('span'); hud.weather = el('span');
        const clock = el('div', 'panel clock', [hud.sky, hud.time, el('div', 'date', [hud.date, hud.weather]),
            el('div', 'money', [hud.money, hud.debt])]);

        hud.prompt = el('div', 'prompt');
        hud.cold = el('div', 'cold', ['Que frio! Compre um casaco no mercado.']);
        hud.hotbar = el('div', 'panel hotbar');
        const dock = el('div', 'dock', [
            button('dockbtn', ['Mochila', el('kbd', '', ['I'])], () => toggleMenu('bag')),
            button('dockbtn', ['Criar', el('kbd', '', ['C'])], () => toggleMenu('craft')),
            button('dockbtn', ['Ajuda', el('kbd', '', ['?'])], () => toggleMenu('help')),
        ]);
        hud.root = el('div', '', [status, clock, hud.cold, el('div', 'bottom', [hud.prompt, hud.hotbar]), dock]);
        hud.root.id = 'hud';
        document.body.append(hud.root);
    }

    // update refreshes the HUD from the game state; cheap to call every frame.
    function update(s) {
        if (changed('look', s.look)) paintPerson(hud.face, Art.decodeLook(s.look), 'head');
        if (changed('name', s.name)) hud.name.textContent = s.name || 'Visitante';
        if (changed('level', s.level)) hud.level.textContent = 'Nível ' + s.level;
        const hp = Math.max(0, s.hp);
        if (changed('hp', hp + '/' + s.maxHP)) {
            hud.hp.fill.style.width = 100 * hp / s.maxHP + '%';
            hud.hp.text.textContent = hp + ' / ' + s.maxHP + ' de energia';
            hud.hp.root.classList.toggle('low', hp < s.maxHP * 0.3);
        }
        if (changed('xp', s.xp + '/' + s.xpNeed)) {
            hud.xp.fill.style.width = 100 * s.xp / s.xpNeed + '%';
            hud.xp.text.textContent = s.xp + ' / ' + s.xpNeed + ' de experiência';
        }
        if (changed('money', s.money)) hud.money.textContent = '$ ' + s.money;
        if (changed('debt', s.debt)) hud.debt.textContent = s.debt ? 'deve $ ' + s.debt : '';
        if (changed('date', s.sky.day + '/' + s.sky.season)) hud.date.textContent = 'Dia ' + s.sky.day + ' de ' + SEASONS[s.sky.season];
        if (changed('weather', s.sky.weather)) {
            hud.weather.textContent = WEATHERS[s.sky.weather];
            hud.sky.classList.toggle('dull', s.sky.weather !== 0);
        }
        const min = Math.floor(s.time * 144) * 10;
        if (changed('time', min)) {
            hud.time.textContent = String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
            hud.sky.classList.toggle('night', s.time < 6 / 24 || s.time >= 19 / 24);
        }
        if (changed('prompt', s.prompt || '')) {
            hud.prompt.textContent = s.prompt || '';
            hud.prompt.classList.toggle('show', !!s.prompt);
        }
        if (changed('cold', s.cold)) hud.cold.classList.toggle('show', s.cold);
        if (changed('slots', s.slots.map((x) => x.item + ':' + (s.bag.get(x.item) || 0)).join() + '|' + s.active)) drawHotbar(s);
        state = s;
    }
    let state = null;

    function drawHotbar(s) {
        hud.hotbar.replaceChildren(...s.slots.map((slot, i) => {
            const n = s.bag.get(slot.item) || 0;
            const b = button('slot' + (i === s.active ? ' on' : '') + (n ? '' : ' empty'),
                [el('small', '', [String((i + 1) % 10)]), itemIcon(slot.item)], () => on.slot(i), itemName(slot.item));
            if (n) b.append(el('em', '', [String(n)]));
            b.tabIndex = -1;
            return b;
        }));
    }

    // =====================================================================
    // Menu window
    // =====================================================================
    const TABS = [['bag', 'Mochila'], ['craft', 'Criar'], ['look', 'Personagem'], ['help', 'Ajuda']];
    let menu = null, tab = '', picked = 0, creator = null;

    function openMenu(name) {
        if (!menu) {
            const tabs = TABS.map(([id, label]) => button('tab', [label], () => openMenu(id)));
            const body = el('div', 'body');
            menu = { tabs, body, root: el('div', 'overlay', [el('div', 'panel window menu', [
                el('div', 'tabs', [...tabs, button('close', ['Fechar'], closeMenu)]), body])]) };
            menu.root.addEventListener('mousedown', (e) => { if (e.target === menu.root) closeMenu(); });
            document.body.append(menu.root);
        }
        tab = name;
        TABS.forEach(([id], i) => menu.tabs[i].classList.toggle('on', id === name));
        stopCreator();
        menu.root.classList.add('show');
        render();
    }
    function closeMenu() {
        if (!tab) return;
        tab = '';
        stopCreator();
        menu.root.classList.remove('show');
        if (document.activeElement) document.activeElement.blur();
    }
    function toggleMenu(name) { if (tab === name) closeMenu(); else openMenu(name); }

    // refresh redraws the open tab after the inventory changes.
    function refresh() { if (tab === 'bag' || tab === 'craft') render(); }

    function render() {
        const top = menu.body.scrollTop;
        if (tab === 'bag') menu.body.replaceChildren(bagTab());
        else if (tab === 'craft') menu.body.replaceChildren(craftTab());
        else if (tab === 'help') menu.body.replaceChildren(helpTab());
        else {
            creator = buildCreator(state.look, 'Salvar', (code) => { on.look(code); closeMenu(); });
            menu.body.replaceChildren(creator.root);
        }
        menu.body.scrollTop = top;
    }

    function bagTab() {
        const s = state, items = [...s.bag].filter(([, n]) => n > 0).sort((a, b) => a[0] - b[0]);
        const total = items.reduce((t, [, n]) => t + n, 0);
        if (!items.some(([id]) => id === picked)) picked = items.length ? items[0][0] : 0;
        const cells = items.map(([id, n]) => {
            const b = button('slot' + (id === picked ? ' on' : ''), [itemIcon(id), el('em', '', [String(n)])],
                () => { picked = id; render(); }, itemName(id));
            return b;
        });
        while (cells.length < 24) cells.push(el('span', 'slot blank'));
        const fill = el('i'); fill.style.width = Math.min(100, 100 * total / s.cap) + '%';
        const left = el('div', 'grow', [el('div', 'grid', cells),
            el('div', 'bar cap' + (total >= s.cap * 0.9 ? ' low' : ''), [fill, el('span', '', [total + ' de ' + s.cap + ' espaços'])])]);
        const card = el('div', 'detail');
        if (picked) {
            card.append(itemIcon(picked), el('h3', '', [itemName(picked)]), el('p', '', [ITEM_INFO[picked] || '']));
            if (s.sell.has(picked)) card.append(el('p', 'price', ['Vale $ ' + s.sell.get(picked) + ' no mercado']));
            if (s.food.has(picked)) {
                card.append(el('p', '', ['Dá ' + s.food.get(picked) + ' de energia']));
                const b = button('main', [picked === 6 ? 'Usar' : 'Comer'], () => on.use(picked));
                b.disabled = s.hp >= s.maxHP;
                card.append(b);
            }
            const slot = s.slots.findIndex((x) => x.item === picked);
            if (slot >= 0) card.append(button('main', ['Segurar'], () => { on.slot(slot); closeMenu(); }));
        } else card.append(el('p', '', ['Sua mochila está vazia. Corte árvores e quebre rochas para começar.']));
        return el('div', 'cols', [left, card]);
    }

    function craftTab() {
        const s = state;
        return el('div', 'recipes', s.recipes.map((r) => {
            const out = r.outputs[0];
            const can = r.inputs.every((i) => (s.bag.get(i.item) || 0) >= i.count);
            const needs = r.inputs.map((i) => {
                const have = s.bag.get(i.item) || 0;
                const n = el('span', 'need' + (have >= i.count ? '' : ' miss'), [itemIcon(i.item), Math.min(have, 999) + '/' + i.count]);
                n.title = itemName(i.item);
                return n;
            });
            const b = button('main', ['Criar'], () => on.craft(r.id));
            b.disabled = !can;
            return el('div', 'recipe' + (can ? '' : ' no'), [itemIcon(out.item),
                el('div', 'grow', [el('b', '', [itemName(out.item) + (out.count > 1 ? ' ×' + out.count : '')]), el('div', 'needs', needs)]), b]);
        }));
    }

    function helpTab() {
        return el('div', 'help', HELP.map(([title, rows]) => el('section', '', [el('h3', '', [title]),
            ...rows.map(([k, d]) => el('p', '', [el('b', '', [k]), d]))])));
    }

    // =====================================================================
    // Character creator
    // =====================================================================
    const FIELD_ROWS = [
        ['skin', 'Pele'],
        ['style', 'Cabelo', 'head', ['Curto', 'Espetado', 'Cacheado', 'Raspado', 'Comprido', 'Rabo de cavalo', 'Tranças', 'Coque', 'Chanel']],
        ['hair', 'Cor do cabelo'],
        ['outfit', 'Roupa', 'full', ['Camisa', 'Jardineira', 'Vestido', 'Colete']],
        ['shirt', 'Cor da roupa'],
        ['pants', 'Segunda cor'],
        ['hat', 'Acessório', 'head', ['Nenhum', 'Chapéu de palha', 'Boné', 'Touca', 'Laço', 'Flores']],
        ['accent', 'Cor do acessório'],
    ];

    function buildCreator(code, doneLabel, onDone) {
        const F = Art.LOOK_FIELDS, at = (f) => F.indexOf(f);
        let c = F.map((f, i) => Math.min(parseInt(code[i], 36) || 0, Art.LOOK[f].length - 1));
        const text = (v) => v.map((d) => d.toString(36)).join('');
        // Hair is previewed without a hat, so every style can be told apart.
        const withField = (f, v) => Art.decodeLook(text(c.map((d, i) => (i === at(f) ? v : f === 'style' && i === at('hat') ? 0 : d))));

        const stage = el('canvas', 'stage'); stage.width = 440; stage.height = 520;
        const dirs = ['down', 'right', 'up', 'left'];
        let dir = 0, touched = false;
        const set = (f, v) => { c[at(f)] = v; draw(); };
        const setBody = (v) => {
            if (c[0] === v) return;
            c[0] = v;
            // Until something is picked by hand, follow the usual styles.
            if (!touched) { c[at('style')] = v ? 5 : 0; c[at('outfit')] = v ? 2 : 0; c[at('hat')] = v ? 4 : 1; }
            draw();
        };
        const shuffle = () => {
            const r = (n) => Math.floor(Math.random() * n);
            c = F.map((f, i) => (i ? r(Art.LOOK[f].length) : c[0]));
            c[at('style')] = c[0] ? 4 + r(5) : r(4);
            if (!c[0] && c[at('outfit')] === 2) c[at('outfit')] = 1;
            if (!c[0] && c[at('hat')] > 3) c[at('hat')] = r(4);
            touched = true;
            draw();
        };
        const boy = button('choice', ['Menino'], () => setBody(0)), girl = button('choice', ['Menina'], () => setBody(1));
        const rows = FIELD_ROWS.map(([f, label, crop, names]) => {
            const opts = Art.LOOK[f].map((v, i) => {
                const pick = () => { if (crop) touched = true; set(f, i); };
                if (!crop) {
                    const b = button('swatch', [], pick, label + ' ' + (i + 1));
                    b.style.background = v;
                    return b;
                }
                const k = el('canvas', 'person'); k.width = 96; k.height = crop === 'head' ? 96 : 130;
                return button('thumb', [k], pick, names[i]);
            });
            return { f, crop, opts, root: el('div', 'row' + (crop && f !== 'style' ? ' wide' : ''), [el('label', '', [label]), el('div', 'opts', opts)]) };
        });
        function draw() {
            boy.classList.toggle('on', c[0] === 0);
            girl.classList.toggle('on', c[0] === 1);
            for (const r of rows) r.opts.forEach((b, i) => {
                const on = c[at(r.f)] === i;
                b.classList.toggle('on', on);
                b.setAttribute('aria-pressed', on);
                if (r.crop) paintPerson(b.firstChild, withField(r.f, i), r.crop);
            });
        }
        let timer = 0;
        const t0 = performance.now();
        const step = () => {
            const t = (performance.now() - t0) / 1000;
            paintPerson(stage, Art.decodeLook(text(c)), 'full', { dir: dirs[dir], idle: t, moving: t % 5 > 2.5, t: t * 8 });
            timer = requestAnimationFrame(step);
        };
        draw();
        step();
        const turn = (d) => () => { dir = (dir + d + 4) % 4; };
        const root = el('div', 'creator', [
            el('div', 'left', [
                el('div', 'choices', [boy, girl]), stage,
                el('div', 'choices', [button('choice', ['◀'], turn(-1), 'Girar para a esquerda'), button('choice', ['Sortear'], shuffle), button('choice', ['▶'], turn(1), 'Girar para a direita')]),
                button('main big', [doneLabel], () => onDone(text(c))),
            ]),
            el('div', 'right', rows.map((r) => r.root)),
        ]);
        return { root, stop: () => cancelAnimationFrame(timer) };
    }
    function stopCreator() { if (creator) { creator.stop(); creator = null; } }

    // welcome opens the creator over the game, for a player without a look.
    const DOCTOR = 2; // his place among the villagers
    let first = null;
    function newCharacter(code) {
        const made = buildCreator(code, 'Jogar', (look) => { made.stop(); first.remove(); first = null; on.look(look); });
        first = el('div', 'overlay show', [el('div', 'panel window menu', [el('h2', '', ['Crie seu personagem']), el('div', 'body', [made.root])])]);
        document.body.append(first);
    }

    // hospital tells the player what running out of energy cost them.
    function hospital(m) {
        if (first) return;
        const lines = ['Sua energia acabou e alguém te trouxe para cá. Agora você está descansado.',
            'A conta foi de $ ' + m.bill + '. ' + (m.paid === m.bill ? 'Você já pagou tudo.'
                : m.paid ? 'Você pagou $ ' + m.paid + ' e ficou devendo o resto.' : 'Você não tinha dinheiro e ficou devendo.')];
        if (m.debt) lines.push('Sua dívida é de $ ' + m.debt + '. Metade de cada venda vai para pagá-la, ou pague aqui no hospital com E.');
        const done = button('main big', ['Levantar'], () => { first.remove(); first = null; });
        first = el('div', 'overlay show wake', [el('div', 'panel window talkbox', [
            person(Art.NPC_LOOKS[DOCTOR], 'head', 300),
            el('div', 'grow', [el('h2', '', ['Você acordou no hospital']), ...lines.map((l) => el('p', 'dlgline', [l])), done]),
        ])]);
        document.body.append(first);
        done.focus();
    }

    // =====================================================================
    // Title scene, behind the login card
    // =====================================================================
    function titleScene(canvas) {
        const draw = () => {
            if (!document.getElementById('auth')) { removeEventListener('resize', draw); return; }
            const dpr = devicePixelRatio || 1, w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
            canvas.width = w; canvas.height = h;
            const z = h / 480, c = canvas.getContext('2d'), tw = Math.ceil(w / z / 32), mid = tw / 2;
            c.scale(z, z);
            const n = 8;
            const kind = (x, y) => {
                const d = Math.hypot((x - mid - 10) / 1.5, y - 12.5);
                return d < 2.6 ? Art.WATER : d < 3.7 ? Art.SAND : Math.abs(y - 8.4 - Math.sin(x / 3) * 0.8) < 0.8 ? Art.DIRT : Art.GRASS;
            };
            const soil = (x, y) => x >= Math.floor(mid) - 11 && x < Math.floor(mid) - 6 && y >= 10 && y <= 12;
            for (let y = 0; y < 16; y += n) for (let x = 0; x < tw + n; x += n) {
                c.save(); c.beginPath(); c.rect(x * 32, y * 32, n * 32, n * 32); c.clip();
                Art.ground(c, x, y, n, kind, soil); c.restore();
            }
            const things = [], add = (x, y, f) => things.push([y, x, f]);
            add(mid - 9, 7.2, (k) => Art.hospital(k)); add(mid + 8, 7.2, (k) => Art.market(k));
            for (let x = 0; x < tw + 1; x += 1.5) {
                const i = Math.round(x * 2);
                if (Math.abs(x - mid) > 4) add(x + Art.hash(i, 1, 1) * 0.6, 2.2 + Art.hash(i, 2, 1) * 1.4, (k) => Art.tree(k, i, Art.GRASS));
                if (Math.abs(x - mid) > 13) add(x, 14.6 + Art.hash(i, 3, 1), (k) => Art.tree(k, i + 3, Art.GRASS));
            }
            for (let y = 10; y <= 12; y++) for (let x = Math.floor(mid) - 11; x < Math.floor(mid) - 6; x++) add(x + 0.5, y + 1, (k) => Art.wheat(k, y - 9, x));
            const cast = [[-6.2, 9.1, '014310140', 'right'], [-5, 9.6, '125424144', 'left'], [6, 9.2, '132021131', 'right'], [9.6, 9.4, '041002035', 'left'],
                [-4.6, 12.8, '156123157', 'left'], [5.4, 12.2, '023614222', 'right']];
            for (const [x, y, code, dir] of cast) add(mid + x, y, (k) => Art.human(k, Art.decodeLook(code), { dir, idle: 1 }));
            add(mid - 5.5, 12, (k) => Art.ANIMALS[1](k, 1, false)); add(mid - 4.6, 11, (k) => Art.ANIMALS[2](k, 1, false));
            things.sort((a, b) => a[0] - b[0]);
            for (const [y, x, f] of things) { c.save(); c.translate(x * 32, y * 32); c.lineCap = c.lineJoin = 'round'; f(c); c.restore(); }
        };
        addEventListener('resize', draw);
        draw();
    }

    return {
        el, button, itemIcon, itemName, person, start, update, refresh, newCharacter, hospital, titleScene,
        openMenu, closeMenu, toggleMenu,
        get menuOpen() { return !!tab; },
        get creating() { return !!first; },
    };
})();
