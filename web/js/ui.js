// Myth&Craft interface: HUD, menu window, character creator and title scene.
// Plain DOM. main.js owns the game state and calls in here; clicks go back
// through the handlers given to UI.start.
window.UI = (() => {
    'use strict';

    const ITEM_NAME = {
        1: 'Madeira', 2: 'Pedra', 3: 'Tijolo', 4: 'Prancha', 5: 'Gel', 6: 'Bandagem',
        7: 'Pelagem', 8: 'Osso', 9: 'Coração de oni', 10: 'Picareta', 11: 'Machado', 12: 'Espada',
        13: 'Porta', 14: 'Cama', 15: 'Baú', 16: 'Semente de trigo', 17: 'Trigo', 18: 'Galinha',
        19: 'Vaca', 20: 'Ovo', 21: 'Leite', 22: 'Casaco de frio', 23: 'Pele do homem das neves',
        24: 'Cavalo', 25: 'Moto', 26: 'Carro', 27: 'Picareta de pedra', 28: 'Machado de pedra', 29: 'Espada de pedra',
        30: 'Regador', 31: 'Carne', 32: 'Pão',
        33: 'Vara de pescar', 34: 'Lambari', 35: 'Tilápia', 36: 'Traíra', 37: 'Truta', 38: 'Tucunaré', 39: 'Pintado', 40: 'Enguia', 41: 'Dourado', 42: 'Peixe assado',
        43: 'Carvão', 44: 'Minério de cobre', 45: 'Minério de ferro', 46: 'Minério de ouro', 47: 'Barra de cobre', 48: 'Barra de ferro', 49: 'Barra de ouro',
        50: 'Ametista', 51: 'Diamante', 52: 'Picareta de cobre', 53: 'Machado de cobre', 54: 'Espada de cobre',
        55: 'Picareta de ferro', 56: 'Machado de ferro', 57: 'Espada de ferro', 58: 'Picareta de ouro', 59: 'Machado de ouro', 60: 'Espada de ouro',
        61: 'Semente de cenoura', 62: 'Semente de batata', 63: 'Semente de morango', 64: 'Semente de tomate', 65: 'Semente de milho', 66: 'Semente de melancia', 67: 'Semente de abóbora', 68: 'Semente de berinjela', 69: 'Semente de girassol', 70: 'Semente de couve', 71: 'Semente de alho',
        72: 'Cenoura', 73: 'Batata', 74: 'Morango', 75: 'Tomate', 76: 'Milho', 77: 'Melancia', 78: 'Abóbora', 79: 'Berinjela', 80: 'Girassol', 81: 'Couve', 82: 'Alho',
        91: 'Lírio vermelho', 92: 'Sal bento',
        83: 'Sopa de legumes', 84: 'Geleia de morango', 85: 'Pizza', 86: 'Bolo de milho', 87: 'Torta de abóbora', 88: 'Berinjela recheada', 89: 'Cozido', 90: 'Pão de alho',
    };
    const ITEM_INFO = {
        1: 'Vem das árvores. Base de quase tudo.', 2: 'Vem das rochas.', 3: 'Bom para paredes resistentes.',
        4: 'Bom para paredes, portas e móveis.', 5: 'Deixado pelos guarda-chuvas assombrados.', 6: 'Remédio para quando a energia estiver baixa.',
        7: 'Deixada pelos lobos da estrada. Serve para fazer uma cama.', 8: 'Deixado pelos arqueiros caídos.', 9: 'Troféu raro de um oni.',
        10: 'Quebra rochas mais rápido.', 11: 'Corta árvores mais rápido.', 12: 'Aumenta o dano nos monstros.',
        13: 'Abre e fecha com E.', 14: 'Durma nela à noite para recuperar toda a energia.', 15: 'Guarda itens. Abre com E.',
        17: 'Venda no mercado ou faça pão.', 18: 'Solte na sua fazenda. Bota ovos.',
        19: 'Solte na sua fazenda. Dá leite.', 20: 'Coma ou venda no mercado.', 21: 'Beba ou venda no mercado.',
        22: 'Protege do frio e da nevasca só de estar na mochila.', 23: 'Deixada pelo homem das neves. Serve para fazer um casaco.',
        24: 'Monte com M.', 25: 'Monte com M.', 26: 'Monte com M.',
        27: 'Mais forte e durável que a de madeira.', 28: 'Mais forte e durável que o de madeira.', 29: 'Mais forte e durável que a de madeira.',
        30: 'Regue as plantas com E. Elas só crescem com a terra molhada.', 31: 'Deixada por javalis e ursos.', 32: 'Feito de trigo. Dá bastante energia.',
        33: 'Aponte para a água e aperte E.', 34: 'Pequeno e comum em qualquer água. Três deles rendem um peixe assado.', 35: 'Gosta de lagos e rios sem gelo. Some no inverno.',
        36: 'Sai à noite, em lagos e pântanos.', 37: 'Vive nas águas geladas da neve. No outono e no inverno também desce para os lagos.', 38: 'Briga bastante. Aparece de dia, na primavera e no verão.',
        39: 'Só morde quando chove.', 40: 'Escorregadia, dos pântanos.', 41: 'O peixe mais raro e mais brigador de todos.', 42: 'Dá bastante energia.',
        43: 'Serve para fundir minério na forja.', 44: 'Três minérios e um carvão viram uma barra na forja.', 45: 'Três minérios e um carvão viram uma barra na forja.', 46: 'Três minérios e um carvão viram uma barra na forja.',
        47: 'Para fazer ferramentas de cobre na forja.', 48: 'Para fazer ferramentas de ferro na forja.', 49: 'Para fazer ferramentas de ouro na forja.',
        50: 'Uma pedra bonita. Vale um bom dinheiro.', 51: 'Raríssimo. Só nos andares mais fundos da mina.',
        52: 'Quebra ferro.', 53: 'Corta árvores bem rápido.', 54: 'Corta mais que a de pedra.', 55: 'Quebra ouro e diamante.', 56: 'Corta árvores num instante.', 57: 'Muito afiada.',
        58: 'A melhor picareta que existe.', 59: 'O melhor machado que existe.', 60: 'A melhor espada que existe.',
        72: 'Boa crua, melhor ainda na sopa.', 73: 'Não se come crua. Vai bem na sopa e no cozido.', 74: 'Doce e vermelho. Três viram um pote de geleia.', 75: 'Vai na pizza e na berinjela recheada.',
        76: 'Com ovo e leite, vira bolo.', 77: 'Pesada, fresca e valiosa. Uma só já devolve metade da energia.', 78: 'Demora, mas vale muito. Mais ainda como torta.', 79: 'Recheada com carne e tomate, vira um belo prato.',
        80: 'Um presente que alegra quase todo mundo.', 81: 'Cresce mesmo no frio. Vai na sopa.', 82: 'Deixa qualquer pão melhor.',
        83: 'Quentinha, com cenoura, batata e couve.', 84: 'Dura o ano inteiro.', 85: 'Massa de trigo, tomate e queijo do seu leite.', 86: 'Fofinho e amarelo.', 87: 'O prato mais caro da cidade.',
        91: 'Colhido na névoa. Vale muito no mercado, e mais ainda no altar.', 92: 'Aperte G na névoa: afasta os vultos de perto e protege você por 20 segundos.',
        88: 'Com carne e tomate.', 89: 'Carne, batata e cenoura na panela.', 90: 'O preferido do Seu Nico.',
    };
    const itemName = (id) => ITEM_NAME[id] || 'Item ' + id;

    // Plants. Times come in minutes of wet soil; a day lasts 20.
    const DAYS = { 10: 'meio dia', 15: 'menos de um dia', 20: '1 dia', 25: '1 dia e pouco', 30: '1 dia e meio', 40: '2 dias', 60: '3 dias' };
    const days = (min) => DAYS[min] || Math.round(min / 20) + ' dias';
    const seasonsOf = (crop) => crop.seasons.length > 3 ? 'o ano todo' : crop.seasons.map((s) => (s ? 'no ' : 'na ') + SEASONS[s]).join(' e ');
    const growText = (crop) => days(crop.grow) + (crop.again ? ', e dá de novo' : '');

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
        ['Cidade e trabalho', [
            ['Sua casa', 'todo jogador ganha uma na cidade, com cama e baú que só você abre'],
            ['Quadro da praça', 'use E para ver os empregos; cada um pode ser feito uma vez por dia'],
            ['Seta amarela', 'mostra para onde o trabalho ou o objetivo leva'],
            ['Fazenda', 'junte o dinheiro, entre numa que esteja à venda e aperte B'],
        ]],
        ['Moradores', [
            ['V', 'quem são, onde estão agora e do que gostam; "Encontrar" mostra o caminho'],
            ['Conversar', 'chegue perto e aperte E, ou clique; todo dia conta para a amizade'],
            ['Presentes', 'um por dia para cada morador; cada um tem seu gosto, e no aniversário vale o triplo'],
            ['Rotina', 'eles trabalham, passeiam e dormem; na chuva ficam em casa, e dá para bater na porta'],
            ['Amizade', 'com 5 corações, cada morador ajuda você de um jeito; outros mimos vêm no caminho'],
        ]],
        ['Fazenda', [
            ['B', 'comprar a fazenda onde você está (uma por jogador)'],
            ['E na grama', 'arar a terra da sua fazenda'],
            ['E na planta seca', 'regar (precisa do regador na mochila); a chuva rega sozinha'],
            ['E na planta madura', 'colher; algumas dão de novo sem plantar outra vez'],
            ['Segurar E', 'e passar o cursor: ara, rega ou colhe um canteiro inteiro'],
            ['Segurar o botão direito', 'e passar o cursor: planta em sequência'],
            ['Estações', 'cada planta tem a sua; fora dela, para de crescer e espera (o que está maduro ainda pode ser colhido)'],
            ['L', 'todas as plantas: quando crescem, quanto demoram e quanto valem'],
            ['Balãozinho', 'o animal tem ovo ou leite: chegue perto e use E'],
        ]],
        ['Pesca', [
            ['Vara', 'o Seu Nico, que passa o dia no lago da cidade, dá uma a quem conversa com ele'],
            ['E na água', 'jogar a linha; quando aparecer o "!", aperte E de novo'],
            ['Segurar E', 'sobe a barra verde; soltar desce. Mantenha o peixe dentro dela'],
            ['Onde e quando', 'os peixes mudam com o lugar, a hora, a estação e a chuva'],
        ]],
        ['Mina', [
            ['Entrada', 'fica na cidade, a leste da praça; são 15 andares'],
            ['Parada', 'a cada cinco andares; dali em diante você desce direto até ela'],
            ['Forja', 'na casa da Rosa, ao lado da mina, minério vira barra e barra vira ferramenta'],
            ['Picaretas', 'ferro pede uma de cobre; ouro e diamante pedem uma de ferro'],
        ]],
        ['Névoa', [
            ['Das 23h às 5h', 'a névoa desce e os vultos andam pela rua; não dá para lutar com eles'],
            ['Calma', 'cai na névoa e perto dos vultos; a luz das lanternas de pedra, a comida e a casa trazem de volta. No zero, você perde energia'],
            ['Parar', 'quem fica parado quase não é visto; quem anda é seguido'],
            ['Sino', 'quando tocar, pare até o som sumir'],
            ['G', 'jogar sal bento, que afasta os vultos (à venda no mercado)'],
            ['Altar', 'a oeste da praça: oferendas viram fé, e fé vira calma e amuletos'],
            ['R', 'as regras da vila. Quebrar uma é perigoso, mas rende, e revela um pedaço da história'],
            ['Modo tranquilo', 'também em R: tira a névoa e os vultos só para você'],
            ['Festival', 'no último dia de cada estação não há névoa, e as oferendas valem o dobro'],
        ]],
        ['Janelas', [
            ['I ou Tab', 'mochila'],
            ['C', 'criar itens'],
            ['N', 'mapa'],
            ['V', 'moradores'],
            ['L', 'plantas'],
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
            ['Noite', 'das 20h às 6h saem ursos, gatos-fantasma e javalis; na cidade eles não entram'],
            ['Tempestade', 'saia de onde o chão brilhar: ali vai cair um raio'],
            ['Inverno', 'só couve, alho e trigo crescem, e o trigo na metade da velocidade'],
            ['Portas', 'passe pela porta para entrar no mercado, no hospital, na forja, na carpintaria e na prefeitura'],
            ['Mercado', 'no balcão da Greta: vende as sementes da estação e animais, e compra o que você produzir'],
            ['Cozinha', 'um prato vale mais e dá mais energia do que os ingredientes soltos'],
        ]],
    ];

    // The story, by the index the server sends (internal/game/job.go).
    const GOALS = [
        ['Conheça a prefeita', 'Siga a seta amarela até a Prefeita Ovis e aperte E perto dela. Se ela estiver em casa, bata na porta.'],
        ['O primeiro trabalho', 'Escolha um serviço no quadro da praça e termine.'],
        ['Uma noite de sono', 'Das 18h às 6h, durma na cama da sua casa.'],
        ['O primeiro peixe', 'O Seu Nico, que passa o dia no lago a leste da praça, tem uma vara para você. Pesque alguma coisa.'],
        ['Juntar dinheiro', 'Trabalhe e venda o que encontrar para poder comprar uma fazenda.'],
        ['Sua própria fazenda', 'Entre numa fazenda à venda e aperte B.'],
        ['As primeiras colheitas', 'Are a terra, plante, regue e faça 30 colheitas de qualquer planta.'],
        ['Debaixo da terra', 'Desça até o andar 5 da mina, a leste da praça.'],
        ['Companhia na fazenda', 'Compre uma galinha ou uma vaca no mercado e solte na fazenda.'],
        ['Pronto para o frio', 'Consiga um casaco de frio.'],
        ['O homem das neves', 'Vença um deles nas terras geladas.'],
        ['A dama do pântano', 'Vença a dama de cabelos longos, nos pântanos.'],
        ['O fundo da mina', 'Chegue ao andar 15.'],
    ];
    // Jobs by kind: title, how to do it, short reminder.
    const JOBS = {
        1: ['Limpar as ruas', (n) => 'Passe por cima dos ' + n + ' montes de lixo.', 'Recolha o lixo das ruas'],
        2: ['Entregar uma encomenda', () => 'Busque o pacote no mercado e leve até a casa marcada.', 'Siga a seta amarela'],
        3: ['Regar a horta', (n) => 'Regue ' + n + ' canteiros da Dona Flora com E. O regador é emprestado.', 'Use E nos canteiros marcados'],
        4: ['Madeira para o Bento', (n) => 'Corte árvores fora da cidade e leve ' + n + ' madeiras ao carpinteiro.', 'Leve a madeira e fale com o Bento'],
        5: ['Pedra para o Bento', (n) => 'Quebre rochas fora da cidade e leve ' + n + ' pedras ao carpinteiro.', 'Leve a pedra e fale com o Bento'],
        6: ['Proteger as estradas', (n) => 'Vença ' + n + ' monstros fora da cidade.', 'Vença monstros fora da cidade'],
        7: ['Lambaris para a Greta', (n) => 'Pesque ' + n + ' lambaris e leve à Greta, no mercado.', 'Leve os lambaris e fale com a Greta'],
        8: ['Carvão para a Rosa', (n) => 'Traga ' + n + ' carvões da mina para a forja.', 'Leve o carvão e fale com a Rosa'],
    };

    // The village's rules, in the server's order (mist.go): what the board says
    // and what whoever breaks them finds out.
    const RULES = [
        ['Às 23h, feche a porta. Não saia antes das 5h.', 'Foi às 23h que a encosta desceu sobre a aldeia velha. Quem estava na rua ainda procura a porta de casa. Quando vê alguém andando, vai atrás.'],
        ['Não colha as flores vermelhas.', 'Ninguém plantou essas flores. Elas nasceram onde a terra parou: uma para cada pessoa que não foi encontrada.'],
        ['Não aceite nada de quem não tem rosto.', 'Quando a última pessoa que se lembra de um rosto vai embora, ele se apaga. O presente é um pedido: lembre-se de mim.'],
        ['O que está no altar é do altar.', 'As moedas pagam a travessia. Cada família deixou uma, para que os seus pudessem partir. As que faltam são de quem ainda anda por aqui.'],
        ['Quando o sino tocar, não se mova.', 'O sino tocou tarde demais naquela noite. Quem correu, correu para a encosta. Quem parou para escutar viveu. Eles ainda obedecem ao sino.'],
    ];
    const LAST_WORD = 'Agora você sabe tudo o que a vila sabe. As regras não protegem os vivos dos mortos. Elas existem para deixá-los em paz.';
    // Amulets: name, what it does, price in faith.
    const CHARMS = {
        1: ['Amuleto do Vento', 'Você anda um pouco mais rápido.', 40], 2: ['Amuleto da Calma', 'A névoa assusta metade.', 40],
        3: ['Amuleto da Colheita', 'Às vezes, uma colheita rende mais um.', 60], 4: ['Amuleto do Vigor', 'Mais 20 de energia.', 60],
        5: ['Amuleto da Lanterna', 'Sua luz alcança mais longe no escuro.', 25],
    };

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

    // The red seal of the village, for titles and windows.
    (() => {
        const k = document.createElement('canvas'); k.width = k.height = 96;
        const c = k.getContext('2d'); c.lineCap = c.lineJoin = 'round';
        c.fillStyle = '#b8382e'; c.beginPath(); c.roundRect(5, 5, 86, 86, 13); c.fill();
        c.strokeStyle = '#f6efdf'; c.lineWidth = 3; c.beginPath(); c.roundRect(12, 12, 72, 72, 8); c.stroke();
        c.save(); c.translate(48, 50); Art.kanji(c, 'mountain', 0, 0, 23, '#f6efdf', 8); c.restore();
        document.documentElement.style.setProperty('--seal', 'url(' + k.toDataURL() + ')');
    })();
    function charmIcon(id) {
        const k = el('canvas', 'icon'); k.width = k.height = 128;
        const c = k.getContext('2d'); c.scale(4, 4); c.translate(16, 17); c.lineCap = c.lineJoin = 'round'; Art.charm(c, id);
        return k;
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
        hud.hp = bar('hp'); hud.xp = bar('xp'); hud.calm = bar('calm');
        const status = button('panel status', [hud.face, el('div', 'stats', [el('div', 'who', [hud.name, hud.level]), hud.hp.root, hud.calm.root, hud.xp.root])],
            () => openMenu('look'), 'Seu personagem');

        hud.sky = el('i', 'sky'); hud.time = el('b'); hud.money = el('span'); hud.debt = el('small', 'debt');
        hud.date = el('span'); hud.weather = el('span');
        const clock = el('div', 'panel clock', [hud.sky, hud.time, el('div', 'date', [hud.date, hud.weather]),
            el('div', 'money', [hud.money, hud.debt])]);

        hud.goal = el('div', 'panel goal');
        hud.toast = el('div', 'toast');
        hud.prompt = el('div', 'prompt');
        hud.cold = el('div', 'cold', ['Que frio! Compre um casaco no mercado.']);
        hud.hotbar = el('div', 'panel hotbar');
        const dock = el('div', 'dock', [
            button('dockbtn', ['Mochila', el('kbd', '', ['I'])], () => toggleMenu('bag')),
            button('dockbtn', ['Criar', el('kbd', '', ['C'])], () => toggleMenu('craft')),
            button('dockbtn', ['Mapa', el('kbd', '', ['N'])], () => toggleMenu('map')),
            button('dockbtn', ['Moradores', el('kbd', '', ['V'])], () => toggleMenu('folk')),
            button('dockbtn', ['Regras', el('kbd', '', ['R'])], () => toggleMenu('rules')),
            button('dockbtn', ['?'], () => toggleMenu('help'), 'Ajuda'),
        ]);
        hud.root = el('div', '', [status, hud.goal, hud.toast, clock, hud.cold, el('div', 'bottom', [hud.prompt, hud.hotbar]), dock]);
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
        if (changed('calm', s.calm + '/' + s.spirit.quiet)) {
            hud.calm.fill.style.width = s.calm + '%';
            hud.calm.text.textContent = s.calm > 70 ? 'calma' : s.calm > 40 ? 'inquietação' : s.calm > 0 ? 'medo' : 'pânico';
            hud.calm.root.classList.toggle('low', s.calm <= 40);
            hud.calm.root.style.display = s.spirit.quiet ? 'none' : '';
        }
        if (changed('xp', s.xp + '/' + s.xpNeed)) {
            hud.xp.fill.style.width = 100 * s.xp / s.xpNeed + '%';
            hud.xp.text.textContent = s.xp + ' / ' + s.xpNeed + ' de experiência';
        }
        if (changed('money', s.money)) hud.money.textContent = '$ ' + s.money;
        if (changed('debt', s.debt)) hud.debt.textContent = s.debt ? 'deve $ ' + s.debt : '';
        if (changed('date', s.sky.day + '/' + s.sky.season)) hud.date.textContent = 'Dia ' + s.sky.day + ' de ' + SEASONS[s.sky.season];
        if (changed('weather', s.sky.weather + '/' + s.floor + '/' + s.spirit.festival)) {
            hud.weather.textContent = s.floor ? 'Mina, andar ' + s.floor : s.spirit.festival ? 'Noite das Lanternas' : WEATHERS[s.sky.weather];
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
        const j = s.job, g = s.goal;
        if (g && changed('goal', [g.goal, g.have, g.need, j && [j.kind, j.have, j.need, s.bag.get(JOB_ITEM[j.kind]) || 0]].join())) drawGoal(s);
        state = s;
        if (changed('forge', s.forge)) refresh();
        if (tab === 'map' && performance.now() > mapAt) { mapAt = performance.now() + 200; paintMap(); }
    }
    let state = null;

    // drawGoal shows the step of the story and the current job.
    const JOB_ITEM = { 4: 1, 5: 2, 7: 34, 8: 43 };
    function drawGoal(s) {
        const kids = [], g = GOALS[s.goal.goal], j = s.job;
        const progress = (have, need, text) => {
            const fill = el('i'); fill.style.width = 100 * Math.min(1, have / need) + '%';
            return el('div', 'bar xp', [fill, el('span', '', [text])]);
        };
        if (j) {
            const have = JOB_ITEM[j.kind] ? Math.min(j.need, s.bag.get(JOB_ITEM[j.kind]) || 0) : j.have;
            kids.push(el('b', 'jobline', [JOBS[j.kind][0]]), el('p', '', [JOB_ITEM[j.kind] && have < j.need ? JOBS[j.kind][1](j.need) : JOBS[j.kind][2]]), progress(have, j.need, have + ' de ' + j.need + ' · paga $ ' + j.pay));
        }
        if (g) {
            kids.push(el('b', '', [g[0]]));
            if (!j) kids.push(el('p', '', [g[1]]));
            if (s.goal.need > 1) kids.push(progress(s.goal.have, s.goal.need, (s.goal.goal === 4 ? '$ ' : '') + s.goal.have + ' de ' + s.goal.need));
        }
        hud.goal.replaceChildren(...kids);
        hud.goal.classList.toggle('show', kids.length > 0);
    }
    let toastTimer = 0;
    function goalDone(i) {
        if (GOALS[i]) toast('Objetivo concluído', GOALS[i][0]);
    }
    // toast shows a short title in the middle of the screen for a moment. When
    // several come at once, each has its turn.
    const waiting = [];
    let toastAt = -9999;
    function toast(small, big, icon) {
        if (performance.now() < toastAt + 2600 || waiting.length) {
            if (waiting.push([small, big, icon]) === 1) setTimeout(nextToast, Math.max(0, toastAt + 2600 - performance.now()));
            return;
        }
        showToast(small, big, icon);
    }
    function nextToast() {
        if (waiting.length) showToast(...waiting.shift());
        if (waiting.length) setTimeout(nextToast, 2600);
    }
    function showToast(small, big, icon) {
        toastAt = performance.now();
        hud.toast.replaceChildren(...(icon ? [itemIcon(icon)] : []), el('small', '', [small]), el('b', '', [big]));
        hud.toast.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => hud.toast.classList.remove('show'), 4500);
    }

    const caught = (item, price) => toast('Você pescou', itemName(item) + (price ? ' ($ ' + price + ')' : ''), item);

    // --- Job board ---
    let boardBox = null;
    function showBoard(offers, job) {
        closeBoard();
        const rows = offers.map((o) => {
            const [title, how] = JOBS[o.kind], mine = job && job.kind === o.kind;
            const b = button('main' + (mine ? ' quit' : ''), [mine ? 'Desistir' : o.done ? 'Feito hoje' : 'Aceitar'], () => { on.job(mine ? 0 : o.kind); closeBoard(); });
            b.disabled = !mine && (o.done || !!job);
            return el('div', 'offer' + (b.disabled ? ' no' : ''), [el('div', 'grow', [el('b', '', [title]), el('p', '', [how(o.need)])]), el('span', 'pay', ['$ ' + o.pay]), b]);
        });
        boardBox = el('div', 'overlay show', [el('div', 'panel window boardbox', [
            el('div', 'chead', [el('span', '', ['Quadro de empregos']), button('', ['Fechar'], closeBoard)]), ...rows,
            el('p', 'chint', [job ? 'Termine o trabalho atual antes de aceitar outro.' : 'Um trabalho por vez. Amanhã há vagas novas.'])])]);
        document.body.append(boardBox);
    }
    // showMine asks which floor to go to.
    function showMine(m) {
        closeBoard();
        const go = (f, label) => button('main big' + (f ? '' : ' quit'), [label || (f ? 'Andar ' + f : 'Sair para a cidade')], () => { on.mine(f); closeBoard(); });
        const next = m.here ? 'Você está no andar ' + m.here + '.' : m.deepest ? 'Você já chegou ao andar ' + m.deepest + '.' : 'Leve uma picareta, comida e uma espada. É escuro lá embaixo!';
        boardBox = el('div', 'overlay show', [el('div', 'panel window minebox', [
            el('div', 'chead', [el('span', '', ['Mina']), button('', ['Fechar'], closeBoard)]), el('p', '', [next]),
            el('div', 'floors', m.floors.map((f) => go(f))),
            el('p', 'chint', [m.deepest < 5 ? 'Chegue ao andar 5 para poder voltar direto a ele.' : 'Cada parada fica a cinco andares da outra.'])])]);
        document.body.append(boardBox);
    }
    function closeBoard() { if (boardBox) { boardBox.remove(); boardBox = null; atShrine = false; } }

    // --- The shrine and the stranger ---
    let atShrine = false;
    const faithOf = (item) => (item === 91 ? 15 : Math.max(1, Math.min(20, Math.floor((state.sell.get(item) || 0) / 6)))) * (state.spirit.festival ? 2 : 1); // OfferingFaith in the server
    function showShrine() {
        const s = state, sp = s.spirit, old = boardBox && atShrine && boardBox.querySelector('.gifts'), top = old ? old.scrollTop : 0;
        closeBoard();
        atShrine = true;
        const gifts = [...s.bag].filter(([id, n]) => n > 0 && s.sell.has(id)).sort((a, b) => faithOf(b[0]) - faithOf(a[0]) || a[0] - b[0]);
        const grid = el('div', 'gifts', gifts.map(([id, n]) => button('slot', [itemIcon(id), el('small', 'faith', ['+' + faithOf(id)]), el('em', '', [String(n)])], () => on.shrine('offer', id), 'Oferecer ' + itemName(id) + ': +' + faithOf(id) + ' de fé')));
        const pray = button('main', [sp.prayed ? 'Você já rezou hoje' : 'Rezar'], () => on.shrine('pray')); pray.disabled = !!sp.prayed;
        const take = button('main quit', [sp.took ? 'O prato está vazio' : 'Pegar as moedas'], () => on.shrine('take')); take.disabled = !!sp.took;
        const charms = Object.entries(CHARMS).map(([id, [name, what, price]]) => {
            const mine = sp.owned.includes(+id), worn = sp.worn.includes(+id);
            const b = button('main' + (worn ? ' quit' : ''), [worn ? 'Tirar' : mine ? 'Usar' : price + ' de fé'], () => on.shrine(mine ? 'wear' : 'buy', +id));
            b.disabled = !mine && sp.faith < price;
            return el('div', 'offer' + (worn ? ' worn' : ''), [charmIcon(+id), el('div', 'grow', [el('b', '', [name]), el('p', '', [what])]), b]);
        });
        boardBox = el('div', 'overlay show', [el('div', 'panel window shrinebox', [
            el('div', 'chead', [el('span', '', ['Altar da montanha']), el('b', 'faithnow', [sp.faith + ' de fé']), button('', ['Fechar'], closeBoard)]),
            el('div', 'cols', [
                el('div', 'grow', [el('h3', '', ['Oferendas']), el('p', 'chint left', [sp.festival ? 'Noite das Lanternas: tudo vale o dobro. Cada oferenda também acalma.' : 'O que você deixa aqui vira fé e acalma. Quanto mais valioso, mais fé.']),
                    gifts.length ? grid : el('p', 'dlgline', ['Você não tem nada para oferecer.']),
                    el('div', 'altar', [pray, ...(sp.quiet ? [] : [take])]), ...(sp.quiet ? [] : [el('p', 'chint left', ['Há $ 30 em moedas velhas no prato. O que está no altar é do altar.'])])]),
                el('div', 'grow', [el('h3', '', ['Amuletos']), el('p', 'chint left', ['Dá para usar dois ao mesmo tempo.']), ...charms])])])]);
        document.body.append(boardBox);
        const list = boardBox.querySelector('.gifts'); if (list) list.scrollTop = top;
    }
    function showStranger() {
        closeBoard();
        const face = el('canvas', 'person'); face.width = face.height = 300;
        const c = face.getContext('2d'); c.lineCap = c.lineJoin = 'round'; c.scale(3.9, 3.9); c.translate(36, 76); Art.stranger(c, 1, 'down');
        const say = (what) => () => { on.shrine(what); closeBoard(); };
        boardBox = el('div', 'overlay talk show', [el('div', 'panel window talkbox odd', [face, el('div', 'grow', [
            el('div', 'chead', [el('span', '', ['Quem espera na névoa']), button('', ['Afastar-se'], closeBoard)]),
            el('p', 'dlgline', ['Alguém estende um embrulho de seda. Debaixo do guarda-chuva, onde devia haver um rosto, não há nada.']),
            el('div', 'talkfoot', [button('main', ['Recusar com uma reverência'], say('refuse')), button('main quit', ['Aceitar o embrulho'], say('accept'))])])])]);
        document.body.append(boardBox);
    }
    // refreshSpirit redraws whatever shows faith, amulets or rules.
    function refreshSpirit(spirit) {
        if (!state) return;
        state.spirit = spirit;
        if (atShrine) showShrine();
        if (tab === 'rules') render();
    }
    function ruleBroken(i) { toast('Você quebrou uma regra da vila', 'Uma história se revelou (R)'); if (RULES[i] && state) state.spirit.broke |= 1 << i; }
    function rulesTab() {
        const sp = state.spirit, knows = RULES.map((r, i) => !!(sp.broke >> i & 1)), n = knows.filter(Boolean).length;
        const quiet = button('main' + (sp.quiet ? ' quit' : ''), [sp.quiet ? 'Trazer a névoa de volta' : 'Ligar o modo tranquilo'], () => on.shrine('quiet', sp.quiet ? 0 : 1));
        return el('div', 'rules', [el('h2', '', ['Regras de Kirimori']),
            ...RULES.map(([rule, story], i) => el('div', 'rule' + (knows[i] ? ' broken' : ''), [el('i', '', [['一', '二', '三', '四', '五'][i]]), el('div', 'grow', [el('b', '', [rule]), el('p', '', [knows[i] ? story : '. . .'])])])),
            n === RULES.length ? el('p', 'lastword', [LAST_WORD]) : el('p', 'chint', [n ? n + ' de 5 histórias descobertas.' : 'A vila não explica as regras. Só quem quebra uma descobre o motivo.']),
            el('div', 'quietbox', [el('p', 'grow', [sp.quiet ? 'Modo tranquilo ligado: para você não há névoa, vultos nem sino.' : 'Prefere só plantar e pescar? O modo tranquilo tira a névoa, os vultos e o medo, só para você.']), quiet])]);
    }

    // --- Residents ---
    // What each one does for friends with 5 hearts or more (friend.go).
    const PERKS = {
        1: 'Seus trabalhos pagam 20% a mais', 2: '10% de desconto no mercado', 3: 'Metade da conta do hospital', 4: 'Uma madeira a mais por árvore',
        5: 'Suas colheitas rendem mais', 6: 'Os peixes mordem mais depressa', 7: 'Suas ferramentas duram 50% mais',
    };
    const PERK_HEARTS = 5;
    const heartURL = {};
    function heartIcon(full) {
        if (!heartURL[full]) {
            const k = document.createElement('canvas'); k.width = k.height = 48;
            const c = k.getContext('2d'); c.scale(1.9, 1.9); c.translate(12.6, 13.4); Art.heart(c, full);
            heartURL[full] = 'url(' + k.toDataURL() + ')';
        }
        const n = el('i', 'heart'); n.style.backgroundImage = heartURL[full];
        return n;
    }
    function heartsRow(points) {
        const full = Math.floor(points / 100), row = el('span', 'hearts');
        for (let i = 0; i < 10; i++) {
            const heart = heartIcon(i < full);
            if (i === full && points % 100) { const part = heartIcon(true); part.style.clipPath = 'inset(0 ' + (88 - points % 100 * 0.76) + '% 0 0)'; heart.append(part); }
            row.append(heart);
        }
        row.title = full + ' de 10 corações';
        row.setAttribute('role', 'img'); row.setAttribute('aria-label', row.title);
        return row;
    }
    const lookOf = (npc) => Art.NPC_LOOKS[(npc - 1) % Art.NPC_LOOKS.length];

    // showTalk is the conversation window: what they say, how close the player
    // is to them and, once a day, a present.
    let talkBox = null;
    function closeTalk() { if (talkBox) { talkBox.remove(); talkBox = null; on.talkClosed(); } }
    function showTalk(m) {
        closeBoard();
        if (talkBox) talkBox.remove();
        const lines = el('div', '', m.lines.map((l) => el('p', 'dlgline', [l.replace(/\$ /g, '$\u00a0')])));
        if (m.item) lines.append(el('p', 'got', [itemIcon(m.item), 'Você ganhou: ' + itemName(m.item)]));
        const up = m.up ? el('b', m.up > 0 ? 'up' : 'up bad', [m.up > 0 ? 'Amizade +' + m.up : 'Amizade −' + -m.up]) : '';
        const foot = el('div', 'talkfoot', [heartsRow(m.points), up]);
        if (m.can_gift) foot.append(button('main', ['Dar um presente'], () => pickGift(m, lines, foot)));
        talkBox = el('div', 'overlay talk show', [el('div', 'panel window talkbox', [person(lookOf(m.npc), 'head', 300),
            el('div', 'grow', [el('div', 'chead', [el('span', '', [m.name]), button('', ['Fechar'], closeTalk)]), lines, foot])])]);
        document.body.append(talkBox);
    }
    function pickGift(m, lines, foot) {
        const known = (state.friends.get(m.npc) || {}).likes || [];
        const items = [...state.bag].filter(([id, n]) => n > 0 && state.sell.has(id)).sort((a, b) => known.includes(b[0]) - known.includes(a[0]) || a[0] - b[0]);
        foot.lastChild.remove();
        if (!items.length) { lines.replaceChildren(el('p', 'dlgline', ['Você não tem nada na mochila que sirva de presente.'])); return; }
        lines.replaceChildren(el('p', 'chint', ['Escolha o que dar. É um presente por dia.']), el('div', 'gifts', items.map(([id, n]) => {
            const b = button('slot', [itemIcon(id), el('em', '', [String(n)])], () => on.gift(m.npc, id), itemName(id) + (known.includes(id) ? ' (gosta muito)' : ''));
            if (known.includes(id)) b.append(heartIcon(true));
            return b;
        })));
    }

    function folkTab() {
        const s = state;
        return el('div', 'folk', s.npcs.map((n) => {
            const f = s.friends.get(n.id) || { points: 0 }, met = !!f.met, perk = f.points >= PERK_HEARTS * 100;
            const info = [el('div', 'who', [el('b', '', [n.name]), el('span', 'at', [f.at || ''])]),
                el('div', 'who', [heartsRow(f.points), button('find', ['Encontrar'], () => { on.find(n.id); closeMenu(); }, 'Mostrar o caminho até ' + n.name)])];
            if (!met) info.push(el('p', '', ['Vocês ainda não conversaram.']));
            else {
                const today = f.talked && f.gave ? 'Hoje vocês já conversaram e você deu um presente.' : f.talked ? 'Hoje vocês já conversaram. Falta um presente!' : f.gave ? 'Hoje você já deu um presente.' : 'Vocês ainda não se falaram hoje.';
                info.push(el('p', '', [today]), el('p', '', ['Aniversário: dia ' + n.day + ' ' + (n.season === 0 ? 'da ' : 'do ') + SEASONS[n.season]]));
                info.push(f.likes ? el('p', 'likes', ['Gosta de ', ...f.likes.map((id) => { const i = itemIcon(id); i.title = itemName(id); return i; })]) : el('p', '', ['Você ainda não sabe do que gosta.']));
            }
            info.push(el('p', 'perk' + (perk ? ' on' : ''), [perk ? PERKS[n.id] + '.' : met ? 'Com ' + PERK_HEARTS + ' corações: ' + PERKS[n.id].toLowerCase() + '.' : '']));
            return el('div', 'resident' + (met ? '' : ' new'), [person(lookOf(n.id), 'head', 200), el('div', 'grow', info)]);
        }));
    }
    function refreshFolk() { if (tab === 'folk') render(); }

    // --- Map ---
    let mapAt = 0, mapCanvas = null, land = null;
    const LAND = { p: '#8fa56c', f: '#4d6b4a', q: '#918f88', c: '#8d7359', s: '#e3e8e8', m: '#535f47', w: '#3f6c78', r: '#d3c4a2', g: '#9bb074' };
    function mapTab() {
        mapCanvas = el('canvas', 'map');
        mapCanvas.width = mapCanvas.height = 1024;
        const key = (color, text) => { const i = el('i'); i.style.background = color; return el('p', '', [i, text]); };
        const house = state.map.zones.find((z) => z.type === 3 && state.myName && z.owner === state.myName);
        return el('div', 'cols mapcols', [mapCanvas, el('div', 'legend', [
            el('h3', '', ['Mapa']), key('#e23f35', 'Você'), key('#3f7fd0', 'Outros jogadores por perto'), key('#e58bb0', 'Moradores'), key('#ffcf4d', 'Para onde ir'),
            key('#7fdc5a', 'Sua fazenda e sua casa'), key('#fff3c4', 'Fazendas à venda'), key('#c9826b', 'Fazendas com dono'),
            el('p', '', [house ? 'Sua casa na cidade é a número ' + house.id + '.' : 'Com uma conta, você ganha uma casa na cidade.']),
            el('p', '', ['O branco é neve, o verde escuro é floresta, o marrom esverdeado é pântano.']),
        ])]);
    }
    function paintMap() {
        const m = state.map, c = mapCanvas.getContext('2d'), k = mapCanvas.width / m.w;
        if (!land) {
            const n = m.w / m.cell;
            land = document.createElement('canvas'); land.width = n; land.height = m.h / m.cell;
            const l = land.getContext('2d');
            for (let i = 0; i < m.cells.length; i++) { l.fillStyle = LAND[m.cells[i]]; l.fillRect(i % n, Math.floor(i / n), 1, 1); }
        }
        c.imageSmoothingEnabled = true;
        c.drawImage(land, 0, 0, mapCanvas.width, m.h * k);
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
        const text = (t, x, y, size) => { c.font = '700 ' + size + 'px "Noto Serif", Georgia, serif'; c.lineWidth = 5; c.strokeStyle = 'rgba(255,250,235,0.9)'; c.strokeText(t, x, y); c.fillStyle = '#2b2730'; c.fillText(t, x, y); };
        for (const z of m.zones) {
            if (z.type !== 2) continue;
            const mine = state.myName && z.owner === state.myName, x = z.min_tx * k, y = z.min_ty * k, w = (z.max_tx - z.min_tx + 1) * k, h = (z.max_ty - z.min_ty + 1) * k;
            c.fillStyle = mine ? '#7fdc5a' : z.owner ? '#c9826b' : '#fff3c4';
            c.globalAlpha = 0.75; c.fillRect(x, y, w, h); c.globalAlpha = 1;
            c.strokeStyle = '#7a5236'; c.lineWidth = 2.5; c.strokeRect(x, y, w, h);
            c.fillStyle = '#7a5236'; c.fillRect((z.gate_tx - 1) * k, z.gate_ty * k - 2, 3 * k, 5);
        }
        for (const b of m.buildings) {
            const z = b.kind === 1 && m.zones.find((q) => q.id === b.zone), mine = z && state.myName && z.owner === state.myName;
            c.fillStyle = mine ? '#7fdc5a' : b.kind > 2 ? '#5a7fa8' : '#b5563f'; c.strokeStyle = '#2b2730'; c.lineWidth = mine ? 2.5 : 1.2;
            c.fillRect(b.tx * k, b.ty * k, b.w * k, b.h * k); c.strokeRect(b.tx * k, b.ty * k, b.w * k, b.h * k);
        }
        for (const z of m.zones) {
            if (z.type !== 2) continue;
            const x = (z.min_tx + z.max_tx + 1) / 2 * k, y = z.min_ty * k, h = (z.max_ty - z.min_ty + 1) * k;
            text(String(z.id - 100), x, y + h * 0.3, 26);
            if (z.owner) text(z.owner.length > 12 ? z.owner.slice(0, 11) + '…' : z.owner, x, y + h * 0.75, 17);
        }
        const mid = m.w / 2 * k;
        text('Kirimori', mid, m.h / 2 * k + 6, 24);
        const altar = m.buildings.find((b) => b.kind === 10);
        if (altar) text('⛩', (altar.tx + altar.w / 2) * k, altar.ty * k - 8, 26);
        const dot = (x, y, r, color) => { c.beginPath(); c.arc(x / 32 * k, y / 32 * k, r, 0, 7); c.fillStyle = color; c.fill(); c.strokeStyle = '#fffaf0'; c.lineWidth = 3; c.stroke(); };
        const shaft = m.buildings.find((b) => b.kind === 6);
        if (state.floor && shaft) { // underground: show the way in
            dot((shaft.tx + shaft.w / 2) * 32, (shaft.ty + shaft.h) * 32, 10, '#e23f35');
            return;
        }
        for (const n of state.npcs) if (n.x !== undefined && !n.inside) dot(...state.outdoors(n.x, n.y), 7, '#e58bb0');
        for (const o of state.others.values()) dot(...state.outdoors(o.x, o.y), 7, '#3f7fd0');
        if (state.guide) dot(...state.outdoors(...state.guide), 9, '#ffcf4d');
        dot(...state.outdoors(state.me.x, state.me.y), 10, '#e23f35');
    }

    function drawHotbar(s) {
        // Ten at a time: the ones next to the chosen slot.
        const from = Math.floor(s.active / 10) * 10, page = s.slots.slice(from, from + 10);
        const blank = Array.from({ length: 10 - page.length }, () => el('span', 'slot blank'));
        const pages = s.slots.length > 10 ? [el('span', 'pages', [from / 10 + 1 + '/' + Math.ceil(s.slots.length / 10)])] : [];
        hud.hotbar.replaceChildren(...page.map((slot, k) => {
            const i = from + k;
            const n = s.bag.get(slot.item) || 0;
            const b = button('slot' + (i === s.active ? ' on' : '') + (n ? '' : ' empty'),
                [el('small', '', [String((i + 1) % 10)]), itemIcon(slot.item)], () => on.slot(i), itemName(slot.item));
            if (n) b.append(el('em', '', [String(n)]));
            b.tabIndex = -1;
            return b;
        }), ...blank, ...pages);
    }

    // =====================================================================
    // Menu window
    // =====================================================================
    const TABS = [['bag', 'Mochila'], ['craft', 'Criar'], ['map', 'Mapa'], ['folk', 'Moradores'], ['plants', 'Plantas'], ['rules', 'Regras'], ['look', 'Personagem'], ['help', 'Ajuda']];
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
    function refresh() { if (atShrine) showShrine(); if (tab === 'bag' || tab === 'craft' || tab === 'plants') render(); }

    function render() {
        const top = menu.body.scrollTop;
        if (tab === 'bag') menu.body.replaceChildren(bagTab());
        else if (tab === 'craft') menu.body.replaceChildren(craftTab());
        else if (tab === 'map') { menu.body.replaceChildren(mapTab()); paintMap(); }
        else if (tab === 'folk') menu.body.replaceChildren(folkTab());
        else if (tab === 'plants') menu.body.replaceChildren(plantsTab());
        else if (tab === 'rules') menu.body.replaceChildren(rulesTab());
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
            card.append(itemIcon(picked), el('h3', '', [itemName(picked)]), el('p', '', [ITEM_INFO[picked] || seedInfo(picked)]));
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

    function seedInfo(id) {
        const c = state.crops.find((x) => x.seed === id);
        return c ? 'Cresce ' + seasonsOf(c) + ', em ' + growText(c) + '. Plante em terra arada e regue todo dia.' : '';
    }
    // plantsTab lists what grows, this season's first.
    function plantsTab() {
        const s = state, now = (c) => c.seasons.includes(s.sky.season);
        const card = (c) => {
            const price = (s.prices.find((p) => p.item === c.seed) || {}).price;
            return el('div', 'recipe plant' + (now(c) ? '' : ' no'), [itemIcon(c.item), el('div', 'grow', [
                el('b', '', [itemName(c.item)]),
                el('div', 'when', SEASONS.map((n, i) => el('span', 's' + i + (c.seasons.includes(i) ? ' on' : ''), [n]))),
                el('p', '', ['Leva ' + days(c.grow) + (c.again ? '. Dá de novo a cada ' + days(c.again).replace(/^1 /, '') : '')]),
                el('p', '', ['Semente $\u00a0' + price + '. Rende ' + c.yield + ', a $\u00a0' + s.sell.get(c.item) + ' cada']),
            ])]);
        };
        const list = (pick) => el('div', 'recipes', s.crops.filter(pick).map(card));
        return el('div', '', [el('h3', 'group', ['Para plantar agora, ' + (s.sky.season ? 'no ' : 'na ') + SEASONS[s.sky.season]]), list(now),
            el('h3', 'group', ['Em outras estações']), list((c) => !now(c)),
            el('p', 'chint', ['O tempo só conta com a terra molhada: regue uma vez por dia, ou deixe a chuva fazer isso.'])]);
    }

    function craftTab() {
        const s = state;
        const card = (r) => {
            const out = r.outputs[0];
            const can = (!r.forge || s.forge) && r.inputs.every((i) => (s.bag.get(i.item) || 0) >= i.count);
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
        };
        const dish = (r) => r.outputs[0].item !== 6 && s.food.has(r.outputs[0].item);
        const group = (pick) => el('div', 'recipes', s.recipes.filter(pick).map(card));
        const smith = [el('h3', 'group', [s.forge ? 'Na forja' : 'Na forja da Rosa, a leste da praça']), group((r) => r.forge)];
        const hand = [el('h3', 'group', ['Em qualquer lugar']), group((r) => !r.forge && !dish(r)), el('h3', 'group', ['Comida']), group(dish)];
        return el('div', '', s.forge ? [...smith, ...hand] : [...hand, ...smith]);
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
        ['outfit', 'Roupa', 'full', ['Kosode', 'Roupa de trabalho', 'Quimono', 'Haori']],
        ['shirt', 'Cor da roupa'],
        ['pants', 'Cor da faixa'],
        ['hat', 'Acessório', 'head', ['Nenhum', 'Chapéu de palha', 'Hachimaki', 'Lenço', 'Kanzashi', 'Flores']],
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
        if (m.debt) lines.push('Sua dívida é de $ ' + m.debt + '. Metade de cada venda vai para pagá-la, ou pague no balcão do hospital com E.');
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
            add(mid - 9.4, 7.2, (k) => Art.shrine(k)); add(mid + 9.4, 7.2, (k) => Art.market(k)); add(mid, 7.6, (k) => { k.scale(1.75, 1.75); Art.torii(k); });
            for (let x = 0; x < tw + 1; x += 1.5) {
                const i = Math.round(x * 2);
                if (Math.abs(x - mid) > 4) add(x + Art.hash(i, 1, 1) * 0.6, 2.2 + Art.hash(i, 2, 1) * 1.4, (k) => Art.tree(k, i, Art.GRASS));
                if (Math.abs(x - mid) > 13) add(x, 14.6 + Art.hash(i, 3, 1), (k) => Art.tree(k, i + 3, Art.GRASS));
            }
            for (let y = 10; y <= 12; y++) for (let x = Math.floor(mid) - 11; x < Math.floor(mid) - 6; x++) add(x + 0.5, y + 1, (k) => Art.crop(k, [9, 4, 7][y - 10], 3, x));
            const cast = [[-6.2, 9.1, '014310140', 'right'], [-5, 9.6, '125424144', 'left'], [6, 9.2, '132021131', 'right'], [12.6, 9.2, '041002035', 'left'],
                [-4.6, 12.8, '156123157', 'left'], [5.4, 12.2, '023614222', 'right']];
            for (const [x, y, code, dir] of cast) add(mid + x, y, (k) => Art.human(k, Art.decodeLook(code), { dir, idle: 1 }));
            for (const x of [-12.8, -6.6, 6.6, 12.4]) add(mid + x, 7.6, (k) => Art.lamp(k));
            for (let i = 0; i < 26; i++) { const x = mid + (Art.hash(i, 1, 8) - 0.5) * tw, y = 13.4 + Art.hash(i, 2, 8) * 1.6; if (kind(x, y) !== Art.WATER) add(x, y, (k) => Art.lily(k, i)); }
            add(mid - 5.5, 12, (k) => Art.ANIMALS[1](k, 1, false)); add(mid - 4.6, 11, (k) => Art.ANIMALS[2](k, 1, false));
            things.sort((a, b) => a[0] - b[0]);
            for (const [y, x, f] of things) { c.save(); c.translate(x * 32, y * 32); c.lineCap = c.lineJoin = 'round'; f(c); c.restore(); }
            // Dusk, the lamps already lit, and mist coming down.
            const W = w / z, wash = c.createLinearGradient(0, 0, 0, 480);
            wash.addColorStop(0, 'rgba(38,32,66,0.72)'); wash.addColorStop(0.55, 'rgba(70,48,78,0.38)'); wash.addColorStop(1, 'rgba(24,18,40,0.62)');
            c.fillStyle = wash; c.fillRect(0, 0, W, 480);
            c.globalCompositeOperation = 'screen';
            const glow = (x, y, r) => { const g = c.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, 'rgba(255,180,90,0.5)'); g.addColorStop(1, 'rgba(255,140,60,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
            for (const x of [-12.8, -6.6, 6.6, 12.4]) glow((mid + x) * 32, 7.6 * 32 - 34, 90);
            for (const x of [-10.3, -8.4, 7.9, 10.9]) glow((mid + x) * 32, 7.2 * 32 - 44, 60);
            c.globalCompositeOperation = 'source-over';
            for (let i = 0; i < 26; i++) {
                const x = Art.hash(i, 5, 8) * W, y = 40 + Art.hash(i, 6, 8) * 430, r = 90 + Art.hash(i, 7, 8) * 130;
                c.save(); c.translate(x, y); c.scale(1, 0.32); const g = c.createRadialGradient(0, 0, 2, 0, 0, r); g.addColorStop(0, 'rgba(208,206,220,0.2)'); g.addColorStop(1, 'rgba(200,198,214,0)'); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); c.restore();
            }
        };
        addEventListener('resize', draw);
        draw();
    }

    return {
        el, button, itemIcon, itemName, seasonsOf, growText, seasonName: (i) => SEASONS[i], person, start, update, refresh, newCharacter, hospital, titleScene,
        goalDone, toast, caught, showBoard, showMine, closeBoard, showShrine, showStranger, refreshSpirit, ruleBroken, showTalk, closeTalk, refreshFolk,
        openMenu, closeMenu, toggleMenu,
        get menuOpen() { return !!tab; },
        get boardOpen() { return !!boardBox; },
        get creating() { return !!first; },
    };
})();
