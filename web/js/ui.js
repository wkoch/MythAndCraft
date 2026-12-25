// Myth&Craft interface: HUD, windows, character creator and title scene.
// Plain DOM. main.js owns the game state and calls in here; clicks go back
// through the handlers given to UI.start.
window.UI = (() => {
    'use strict';

    const VERSION = '1.2.2'; // of this page: see internal/game/version.go

    const ITEM_NAME = {
        1: 'Madeira', 2: 'Pedra', 3: 'Tijolo', 4: 'Tábua', 6: 'Emplastro de ervas', 7: 'Pele', 8: 'Osso',
        13: 'Porta', 14: 'Cama de peles', 15: 'Baú', 16: 'Grãos selvagens', 17: 'Trigo', 18: 'Galinha', 19: 'Vaca', 20: 'Ovo', 21: 'Leite',
        24: 'Cavalo', 27: 'Picareta de pedra', 28: 'Machado de pedra', 30: 'Moringa de barro', 31: 'Carne crua', 32: 'Pão',
        33: 'Vara de pescar', 34: 'Lambari', 35: 'Tilápia', 36: 'Traíra', 37: 'Truta', 38: 'Tucunaré', 39: 'Pintado', 40: 'Enguia', 41: 'Dourado', 42: 'Peixe assado',
        43: 'Carvão', 44: 'Minério de cobre', 45: 'Minério de ferro', 46: 'Minério de ouro', 47: 'Barra de cobre', 48: 'Barra de ferro', 50: 'Ametista',
        52: 'Picareta de cobre', 53: 'Machado de cobre', 54: 'Espada de cobre', 55: 'Picareta de ferro', 56: 'Machado de ferro', 57: 'Espada de ferro',
        61: 'Semente de cenoura', 62: 'Semente de batata', 63: 'Semente de morango', 64: 'Semente de tomate', 65: 'Semente de milho', 66: 'Semente de melancia', 67: 'Semente de abóbora', 68: 'Semente de berinjela', 69: 'Semente de girassol', 70: 'Semente de couve', 71: 'Semente de alho',
        72: 'Cenoura', 73: 'Batata', 74: 'Morango', 75: 'Tomate', 76: 'Milho', 77: 'Melancia', 78: 'Abóbora', 79: 'Berinjela', 80: 'Girassol', 81: 'Couve', 82: 'Alho',
        83: 'Sopa de legumes', 84: 'Geleia de frutas', 86: 'Bolo de milho', 87: 'Torta de abóbora', 88: 'Berinjela recheada', 89: 'Cozido',
        93: 'Galho', 94: 'Fibra', 95: 'Sílex', 96: 'Frutinhas', 97: 'Carne assada', 98: 'Tocha', 99: 'Lança', 100: 'Corda', 101: 'Faca de sílex', 102: 'Roupa de peles',
        103: 'Barro', 104: 'Pote', 105: 'Arco', 106: 'Flecha', 107: 'Cesto', 108: 'Erva', 109: 'Enxada', 110: 'Jangada', 111: 'Barco a vela',
        112: 'Fogueira', 113: 'Tenda', 114: 'Forno de barro', 115: 'Fornalha', 116: 'Barraca de trocas', 117: 'Cogumelo', 118: 'Minério de estanho',
        119: 'Barra de bronze', 120: 'Picareta de bronze', 121: 'Machado de bronze', 122: 'Espada de bronze', 123: 'Folha', 124: 'Tinta', 125: 'Mesa de escrita',
        126: 'Tecido', 127: 'Roupa de tecido', 128: 'Chá de ervas', 129: 'Remédio', 130: 'Pena', 131: 'Carroça', 132: 'Cerca', 133: 'Espeto de cogumelo',
        134: 'Bloco de pedra', 135: 'Barra de aço', 136: 'Picareta de aço', 137: 'Machado de aço', 138: 'Espada de aço', 139: 'Armadura', 140: 'Moinho', 141: 'Farinha', 142: 'Moeda',
        143: 'Queijo', 144: 'Banquete', 145: 'Navio', 146: 'Cavalo selado', 147: 'Manto da noite', 148: 'Arco longo', 149: 'Elixir', 150: 'Barra de aço lunar', 151: 'Espada lunar', 152: 'Picareta lunar', 153: 'Armadura lunar',
        154: 'Escama de dragão', 155: 'Lanterna', 156: 'Torta de carne',
        157: 'Prensa', 158: 'Areia', 159: 'Vidro', 160: 'Enxofre', 161: 'Salitre', 162: 'Pólvora', 163: 'Mosquete', 164: 'Cartucho', 165: 'Barril de pólvora', 166: 'Fogos de artifício',
        167: 'Luneta', 168: 'Estojo de cirurgia', 169: 'Estante de livros', 170: 'Carruagem', 171: 'Balão', 172: 'Macarrão', 173: 'Bolo de festa', 174: 'Rabeca',
        175: 'Máquina a vapor', 176: 'Fábrica', 177: 'Trilho', 178: 'Locomotiva', 179: 'Navio a vapor', 180: 'Rifle', 181: 'Comida em lata', 182: 'Vacina', 183: 'Adubo', 184: 'Bicicleta', 185: 'Poste de gás', 186: 'Bomba d\'água', 187: 'Telégrafo',
        205: 'Entrada de mina', 206: 'Diamante', 207: 'Picareta de diamante', 208: 'Cartilha da língua do Oeste', 209: 'Cartilha da língua do Leste',
        210: 'Chip', 211: 'Bateria', 212: 'Painel solar', 213: 'Computador', 214: 'Antena', 215: 'Celular', 216: 'Robô', 217: 'Plataforma de lançamento', 218: 'Foguete de carga', 219: 'Satélite', 220: 'Carro elétrico',
        221: 'Arma de choque', 222: 'Micro-ondas', 223: 'Pizza', 224: 'Pipoca', 225: 'Adesivo de remédio',
        226: 'Cérebro artificial', 227: 'Androide', 228: 'Central de automação', 229: 'Sentinela', 230: 'Rifle inteligente', 231: 'Nanorrobôs', 232: 'Drone de passageiros', 233: 'Horta vertical', 234: 'Cozinha robótica', 235: 'Prato do chef', 236: 'Vitamina',
        237: 'Nave espacial', 238: 'Traje espacial', 239: 'Cilindro de ar', 240: 'Jipe lunar', 241: 'Rifle de plasma', 242: 'Comida de astronauta', 243: 'Câmara de cura', 247: 'Bolsa de couro', 248: 'Mochila pequena', 249: 'Mochila média', 250: 'Mochila grande', 251: 'Mochila de expedição', 252: 'Galinheiro', 253: 'Estábulo', 254: 'Celeiro', 255: 'Alojamento', 244: 'Módulo lunar', 245: 'Rocha lunar', 246: 'Cristal lunar',
        188: 'Petróleo', 189: 'Poço de petróleo', 190: 'Gasolina', 191: 'Motor a gasolina', 192: 'Automóvel', 193: 'Asfalto', 194: 'Trator', 195: 'Avião', 196: 'Gerador', 197: 'Luz elétrica', 198: 'Geladeira', 199: 'Sorvete', 200: 'Rádio', 201: 'Motosserra', 202: 'Britadeira', 203: 'Metralhadora', 204: 'Antibiótico',
    };
    const ITEM_INFO = {
        1: 'Vem das árvores, com um machado. Alimenta bem uma fogueira.', 2: 'Há pedrinhas soltas pelo chão. As rochas grandes pedem uma picareta.', 3: 'Barro queimado. Faz paredes firmes.',
        4: 'Para paredes, portas, baús e casas.', 6: 'Fecha feridas: use quando a energia estiver baixa.', 7: 'Dos animais que você caça. Vira roupa, cama e tenda.', 8: 'Dos animais maiores. Um pedaço dá um bom anzol.',
        13: 'Abre e fecha.', 14: 'Durma nela à noite para recuperar toda a energia.', 15: 'Guarda itens.',
        16: 'Quem sabe plantar põe num canteiro. As galinhas-do-mato adoram.', 17: 'Vira pão. Auroques e cavalos comem da sua mão.', 18: 'Solte no seu terreno. Bota ovos.', 19: 'Solte no seu terreno. Dá leite.',
        24: 'Monte e desmonte com M.', 27: 'Quebra rochas, carvão e cobre.', 28: 'Derruba árvores.', 30: 'Para regar as plantas.', 31: 'Dá pouca energia assim. Asse no fogo.', 32: 'Dá bastante energia.',
        33: 'Use na beira da água.', 34: 'Pequeno e comum em qualquer água.', 35: 'Gosta de lagos e rios sem gelo. Some no inverno.', 36: 'Sai à noite, em lagos e pântanos.', 37: 'Vive nas águas geladas.',
        38: 'Briga bastante. Aparece de dia, na primavera e no verão.', 39: 'Só morde quando chove.', 40: 'Escorregadia, dos pântanos.', 41: 'O peixe mais raro e mais brigador de todos.',
        43: 'Queima forte: serve para fundir metal e fazer tinta.', 44: 'Três destes e um carvão viram uma barra na fornalha.', 45: 'Pede uma picareta de bronze para quebrar.', 46: 'Mole demais para ferramentas, mas vira moedas. Vale boas trocas.',
        47: 'O primeiro metal. Para ferramentas de cobre.', 48: 'Para boas ferramentas e armas. Com mais carvão, vira aço.', 50: 'Uma pedra bonita, boa para trocar.',
        52: 'Quebra estanho e ametista.', 55: 'Quebra quase tudo, e bem mais depressa que a de bronze.', 56: 'Corta árvores num instante.', 57: 'Muito afiada.',
        73: 'Não se come crua. Vai bem na sopa e no cozido.', 76: 'Com ovo e leite, vira bolo.', 80: 'Alegra qualquer canto.',
        93: 'Caído debaixo das árvores. Para fogo e cabos.', 94: 'Do capim alto. Torcida, vira corda.', 95: 'Pedra que faz faísca e corta.', 96: 'Do mato. O arbusto dá mais amanhã.', 97: 'Quentinha. Dá boa energia.',
        98: 'À noite acende sozinha enquanto estiver na bolsa. Ilumina e deixa as feras receosas.', 99: 'Basta estar na bolsa: você ataca com ela.', 100: 'Amarra quase tudo.', 101: 'Corta melhor do que a mão vazia.', 102: 'Basta estar na bolsa. Protege do frio e deixa andar na neve.',
        103: 'Da beira da água. Molda e queima no forno.', 104: 'Guarda água, chá e tinta.', 105: 'Com flechas na bolsa, atira de longe: espaço na direção do animal, ou clique nele.', 106: 'Para o arco. Some quando atira.', 107: 'Basta ter um: a bolsa ganha 6 lugares. Junto com a bolsa de couro e uma mochila, soma.',
        108: 'Cura. Com fibra, vira emplastro.', 109: 'Pegue na barra e use no chão do seu terreno para abrir canteiros.', 110: 'Perto da água, aperte M. Serve para lagos e a beira do mar.', 111: 'Perto da água, aperte M. Vai pelo mar aberto, até o outro lado do mundo.',
        112: 'Coloque no chão. Ilumina, aquece e afasta as feras. Ponha lenha de vez em quando.', 113: 'Coloque no chão, fora do acampamento: vira a sua casa, e o terreno em volta fica seu.', 114: 'Coloque no chão. Queima barro.', 115: 'Coloque no chão. Funde metal.',
        116: 'Coloque no chão e diga o que dá e o que quer em troca. Funciona mesmo sem você.', 117: 'Dá para comer. No espeto é melhor.', 118: 'Misturado ao cobre, vira bronze.', 119: 'Dura. Os livros são trocados por ela.', 120: 'Quebra ferro e ouro.',
        123: 'Fibra batida e seca. Para escrever.', 124: 'Carvão, frutinhas e um pote.', 125: 'Coloque no chão. É onde se escrevem livros.', 126: 'Para roupas e velas.', 127: 'Basta estar na bolsa. Protege do frio, com mais elegância.',
        128: 'Devolve bastante energia.', 129: 'Devolve toda a energia.', 130: 'Das galinhas-do-mato. Para flechas e para escrever.', 131: 'Basta ter uma: a bolsa ganha 12 lugares. Soma com o cesto, a bolsa de couro e a mochila.', 132: 'Marca o terreno e segura os animais.', 133: 'Dá boa energia.',
        134: 'Vira muralha quando colocado no chão. Serve para casas de pedra e castelos.', 135: 'Dois ferros dobrados no carvão. Para armas de verdade.', 136: 'Quebra tudo mais depressa e dura muito.', 137: 'Derruba uma árvore em poucos golpes.', 138: 'Basta estar na bolsa. No Oeste é longa e reta; no Leste, curva.',
        139: 'Basta estar na bolsa: cada golpe tira um terço a menos de energia. Não protege do frio.', 140: 'Coloque no chão. Mói trigo.', 141: 'Do moinho. Cada uma vira um pão inteiro.', 142: 'Não ocupa espaço. Vale nas aldeias e nas barracas.',
        143: 'Leite que não estraga. Boa energia, e as aldeias compram.', 144: 'Devolve energia de sobra.', 145: 'Perto da água, aperte M. Muito rápido, e até cinco amigos podem subir junto.', 146: 'Monte e desmonte com M. O mais rápido por terra.', 147: 'Basta estar na bolsa, sem tocha acesa: à noite as feras demoram muito mais a notar você, e a caça também. Protege do frio.',
        148: 'Com flechas na bolsa. Atira mais longe e com o dobro da força.', 149: 'Devolve toda a energia. Por três horas os golpes doem metade, e o frio não pega.', 150: 'Aço que bebeu a luz da ametista. Das forjas das montanhas.', 151: 'A espada mais forte que existe.', 152: 'Nada resiste a ela.', 153: 'Basta estar na bolsa: tira mais da metade de cada golpe. Não protege do frio.',
        154: 'De um dragão vencido. Não queima.', 155: 'Coloque no chão. Ilumina para sempre, mas não aquece nem afasta as feras.', 156: 'Farinha, carne e ovo. Dá muita energia.',
        157: 'Coloque no chão. Quem sabe imprimir tira quatro livros de uma vez.', 158: 'Pedra moída bem fina. Derretida, vira vidro.', 159: 'Para lentes, estantes e janelas de palácio.', 160: 'Pedra amarela das montanhas. Pede uma picareta de bronze.', 161: 'Pedra branca dos pedregais e das montanhas. Pede uma picareta de cobre.', 162: 'Salitre, enxofre e carvão. Longe do fogo!',
        163: 'Com cartuchos na bolsa. O tiro mais forte e o que vai mais longe, mas demora a carregar. O barulho espanta a caça e, à noite, chama as feras.', 164: 'Para o mosquete. Some quando atira.', 165: 'Coloque no chão, acenda e corra: quebra rochas, minérios e árvores em volta, sem estragar o que alguém construiu. Um tiro de mosquete também acende.', 166: 'Espanta as feras em volta por alguns segundos. Dragões não ligam.',
        167: 'Clareia o mapa em volta e mostra aldeias e covis. Vê menos à noite e muito mais do alto de um balão.', 168: 'Cuida de você e de todos em volta. Só quem estudou cirurgia sabe usar.', 169: 'Coloque no chão. Qualquer pessoa pode estudar os livros que estiverem nela, sem levar nenhum.', 170: 'Longe da água, aperte M. Leva três amigos, e a bolsa ganha 18 lugares.', 171: 'Aperte B para subir e para descer. Passa por cima de tudo, com um amigo ou dois. Gasta carvão no caminho.',
        172: 'Com tomate e queijo. Dá bastante energia.', 173: 'Quem come divide: dá energia para todos em volta.', 174: 'Toque para descansar quem está por perto. Anda e a música para.',
        175: 'O coração de fábricas, trens, navios e bombas.', 176: 'Coloque no chão, escolha o que ela faz e deixe carvão e material dentro. Trabalha sozinha, mesmo sem você, e rende o dobro.', 177: 'Coloque em fila no chão. Faz curvas e cruzamentos sozinho e atravessa água rasa.',
        178: 'Perto dos trilhos, aperte M. Leva seis amigos, a bolsa ganha 36 lugares, e as feras fogem dela. Gasta carvão no caminho.', 179: 'Perto da água, aperte M. O mais rápido do mar, com até oito amigos. Gasta carvão no caminho.', 180: 'Com cartuchos na bolsa. Um pouco mais fraco que o mosquete, mas atira três vezes mais depressa.',
        181: 'Não estraga nunca. Dá muita energia.', 182: 'Uma dose por pessoa, para todos em volta. Por sete dias, a energia máxima fica 40 pontos maior. Só quem estudou a vacina sabe aplicar.', 183: 'Pegue na barra e use numa planta regada: na hora ela cresce um quarto do caminho até a colheita.',
        184: 'Monte e desmonte com M. O mais rápido por terra, fora dos trilhos.', 185: 'Coloque no chão. Clareia para sempre e as feras não entram na luz, mas não aquece.', 186: 'Coloque no meio da horta. Rega sozinha tudo o que estiver a até cinco passos.', 187: 'Coloque no chão. Dá para trocar, aprender e ensinar com os dois clãs sem sair do lugar.',
        188: 'De poças pretas no pântano, na neve e na praia. Vira gasolina e asfalto.', 189: 'Coloque em cima de uma poça de petróleo. Trabalha sozinho e guarda o que tira. Só você abre o seu.', 190: 'Para carro, trator, avião, gerador e ferramentas a motor. Basta estar na bolsa.', 191: 'O coração de tudo o que anda com gasolina.',
        192: 'Longe da água, aperte M. Leva três amigos, e a bolsa ganha 24 lugares. No asfalto corre muito mais. Gasta gasolina no caminho.', 193: 'Coloque em fila no chão. Todo mundo anda mais depressa em cima dele, e os carros mais ainda.', 194: 'Suba com M e passe pela horta: colhe, semeia o que houver na bolsa e rega três fileiras de uma vez.', 195: 'B decola e pousa, com oito passos livres em linha reta. Leva três amigos e passa por cima de tudo. Gasta gasolina no caminho.',
        196: 'Coloque no chão e ponha gasolina. Dá energia para tudo o que estiver a até quatorze passos.', 197: 'Coloque perto de um gerador ligado. Clareia longe, e as feras não entram na luz.', 198: 'Coloque no chão. Guarda muita coisa. Ligada na energia, dá para fazer sorvete perto dela.', 199: 'Geladinho. Dá muita energia.', 200: 'Coloque perto de um gerador e ligue com E. A música descansa quem está em volta, e ele avisa como vai ficar o tempo.',
        201: 'Derruba a árvore e as que estiverem encostadas nela. Usa gasolina em vez de gastar.', 202: 'Quebra a rocha e as que estiverem encostadas nela. Usa gasolina em vez de gastar.', 203: 'Com cartuchos na bolsa. Sete tiros por segundo, para quem tem muita munição.', 204: 'Cura tudo. E, na próxima vez que a sua energia acabar, você se levanta ali mesmo com metade dela.',
        205: 'Coloque em qualquer terra livre: abre uma mina com seis níveis. O que há lá embaixo, e o perigo, dependem do lugar.', 206: 'Dos níveis mais fundos das minas. Com aço, vira a melhor picareta.', 207: 'Quebra tudo, e dura mais que qualquer outra.',
        210: 'O cérebro de computadores, celulares, robôs e foguetes. Fábricas também fazem.', 211: 'Guarda eletricidade. É também a munição da arma de choque. Fábricas também fazem.', 212: 'Coloque a céu aberto. Carrega com o sol e dá energia, dia e noite, ao que estiver a até nove passos. Não gasta nada.',
        213: 'Coloque perto da energia. Mostra como estão suas fábricas, poços, robôs e plantações. Com sinal, abre a internet.', 214: 'Coloque a céu aberto, perto da energia. Dá sinal a computadores e celulares a até sessenta passos.', 215: 'A internet no bolso, onde houver sinal. A tecla F abre.',
        216: 'Coloque no chão, perto da energia, e escolha o trabalho: horta, lenha, pedra, coleta ou bichos. Ele traz tudo para a base, mesmo sem você. Cada pessoa pode ter seis.', 217: 'Coloque a céu aberto, longe de casa. É de onde sobem os foguetes.', 218: 'Leve até a plataforma. Cada um voa uma vez.',
        219: 'Vai dentro do foguete. Você escolhe o que ele faz: ver o tempo, ver o mundo ou levar o sinal a todos. Dura quarenta dias.', 220: 'Longe da água, aperte M. Mais rápido que o outro carro, com os mesmos 24 lugares e sem gasolina: recarrega sozinho perto da energia.',
        221: 'Com baterias na bolsa. Paralisa a fera por uns segundos e pula para a que estiver ao lado. Não faz barulho.', 222: 'Coloque perto da energia. Faz pizza e pipoca.', 223: 'Dá muita energia.', 224: 'Leve e rápida de fazer.', 225: 'Por duas horas a sua energia sobe sozinha, mesmo no meio de uma luta.',
        226: 'Uma máquina que aprende. Fábricas também fazem.', 227: 'Coloque no chão, perto da energia. Ele decide sozinho o que precisa ser feito em volta, busca o que você pedir ou viaja com você e luta ao seu lado. Cada pessoa pode ter quatro.',
        228: 'Coloque perto da energia, dos baús e das bancadas, e diga o que nunca pode faltar. Ela faz o que falta e pede o resto aos androides.', 229: 'Coloque a céu aberto, perto da energia. Acerta com raios as feras que chegarem a até nove passos. Não gasta munição e deixa gente e bichos mansos em paz.',
        230: 'Com cartuchos na bolsa. A bala persegue o alvo, vai muito longe e não faz barulho.', 231: 'Por dois dias a sua energia volta sozinha, bem depressa, e os golpes doem menos.', 232: 'Abra o mapa, marque um lugar e escolha voar até a seta: ele vai sozinho, com você e dois amigos. B sobe e pousa. Recarrega perto da energia.',
        233: 'Coloque perto da energia e use com uma semente na bolsa. Cresce em dobro, em qualquer estação, e guarda a colheita.', 234: 'Coloque perto da energia. Vale por fogo, geladeira e micro-ondas, e faz pratos que só ela sabe.', 235: 'Dá energia para o dia inteiro.', 236: 'Gelada e cheia de energia.',
        237: 'Leve até uma plataforma vazia e ponha gasolina. Vai à Lua e volta, com você e quem estiver de traje ao lado dela.', 238: 'Basta estar na bolsa: na Lua ele se veste sozinho. O ar dura oito minutos e enche de novo no campo de pouso e nos módulos. O visor aponta para a ruína mais perto.',
        239: 'Com ele na bolsa, o traje troca sozinho quando o ar acaba. Cada um dá mais quatro minutos.', 240: 'Na Lua, aperte M. Corre na poeira e não gasta nada.', 241: 'Com baterias na bolsa. O tiro atravessa todas as feras que estiverem na linha.',
        242: 'Uma refeição inteira num pacotinho.', 243: 'Coloque perto da energia. Uma vez por dia, devolve toda a energia, e até o dia seguinte nem fome nem frio gastam nada.', 244: 'Coloque na Lua, longe das ruínas. Tem ar em volta, energia e uma cama.',
        247: 'Basta ter uma: a bolsa ganha 6 lugares. Soma com o cesto e com a mochila.', 248: 'Vai nas costas: a bolsa ganha 12 lugares. Com bronze, vira uma mochila média.', 249: 'Vai nas costas: a bolsa ganha 24 lugares. Com ferro, vira uma mochila grande.',
        250: 'Vai nas costas: a bolsa ganha 36 lugares. Com aço, vira uma mochila de expedição.', 251: 'Vai nas costas, numa armação de aço: a bolsa ganha 54 lugares. A maior de todas.',
        252: 'Pronto para montar no terreno da sua casa. Oito galinhas dormem protegidas e põem os ovos no ninho. Com trigo ou milho, põem em dobro e nascem pintinhos.', 253: 'Pronto para montar no terreno da sua casa. Seis vacas dormem protegidas e dão leite sozinhas. Com trigo ou milho, dão em dobro e nascem bezerros.',
        254: 'Pronto para montar no terreno da sua casa. Guarda noventa tipos de coisas. Quem trabalha na fazenda leva a colheita para lá.', 255: 'Pronto para montar no terreno da sua casa. Duas pessoas podem morar nele e trabalhar para você, por três moedas ou um prato de comida por dia.',
        245: 'Das pedras cinzentas da Lua. Para jipes, módulos e bases. Pede uma picareta de bronze.', 246: 'Brilha no fundo das crateras. Pede uma picareta de ferro.',
        208: 'Uma lição por dia. Também se aprende com o ancião de lá, conversando ou vivendo entre eles.', 209: 'Uma lição por dia. Também se aprende com o ancião de lá, conversando ou vivendo entre eles.',
    };
    const COIN = 142; // weighs nothing
    // What long lists can be narrowed to: a name, the item that stands for it and
    // the items in it. Books of the players are added by classOf.
    const CLASSES = [
        ['Alimentos', 32, [17, 20, 21, 31, 32, 34, 35, 36, 37, 38, 39, 40, 41, 42, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 86, 87, 88, 89, 96, 97, 117, 128, 133, 141, 143, 144, 156, 172, 173, 181, 199, 223, 224, 235, 236, 242]],
        ['Remédios', 6, [6, 108, 129, 149, 168, 182, 204, 225, 231]],
        ['Cultivo', 61, [16, 18, 19, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 183]],
        ['Materiais', 1, [1, 2, 3, 4, 7, 8, 43, 44, 45, 46, 47, 48, 50, 93, 94, 95, 100, 103, 104, 118, 119, 123, 124, 126, 130, 134, 135, 150, 154, 158, 159, 160, 161, 162, 175, 188, 190, 191, 206, 210, 211, 226, 245, 246]],
        ['Ferramentas', 27, [27, 28, 30, 33, 52, 53, 55, 56, 98, 101, 109, 120, 121, 136, 137, 152, 167, 174, 201, 202, 207, 215]],
        ['Armas', 122, [54, 57, 99, 105, 106, 122, 138, 148, 151, 163, 164, 165, 166, 180, 203, 221, 230, 241]],
        ['Roupas e bolsas', 127, [102, 107, 127, 139, 147, 153, 238, 239, 247, 248, 249, 250, 251]],
        ['Construção', 113, [13, 14, 15, 112, 113, 114, 115, 116, 125, 132, 140, 155, 157, 169, 176, 177, 185, 186, 187, 189, 193, 196, 197, 198, 200, 205, 212, 213, 214, 216, 217, 222, 227, 228, 229, 233, 234, 243, 244, 252, 253, 254, 255]],
        ['Transportes', 131, [24, 110, 111, 131, 145, 146, 170, 171, 178, 179, 184, 192, 194, 195, 218, 219, 220, 232, 237, 240]],
        ['Livros', 208, [208, 209]],
        ['Outros', COIN, [COIN]],
    ];
    const CLASS_OF = new Map(CLASSES.flatMap(([, , ids], i) => ids.map((id) => [id, i])));
    const classOf = (id) => (id > W.bookBase ? CLASSES.length - 2 : CLASS_OF.get(id) ?? CLASSES.length - 1);
    const MANY = 8; // shorter lists are easy to read whole
    const GADGETS = { 166: 'Soltar', 167: 'Olhar longe', 168: 'Cuidar de todos', 174: 'Tocar', 182: 'Vacinar', 204: 'Tomar', 215: 'Abrir a internet', 225: 'Colar', 231: 'Injetar', 238: 'Olhar o visor', 239: 'Trocar o ar' };
    const GUNS = new Set([105, 148, 163, 180, 203, 221, 230, 241]); // used, but not eaten
    const RIDES = new Set([24, 110, 111, 145, 146, 170, 171, 178, 179, 184, 192, 194, 195, 220, 232, 240]); // what M gets on
    const FOLK = { 1: ['anões', 'tengu'], 2: ['elfos', 'kitsune'] };
    const folkName = (p) => FOLK[p.kind][p.side];
    let S = null; // last state from main.js
    let W = { recipes: [], tree: [], eras: [], bookBase: 500, bookCost: [], printCost: [], printCopies: 0, food: new Map(), crops: [], itemsPlaced: new Set(), personal: new Set() }; // what never changes
    let on = {};  // handlers from main.js

    const knowOf = (id) => W.tree.find((k) => k.id === id);
    const knowName = (id) => (knowOf(id) || { name: '?' }).name;
    const itemName = (id) => (id > W.bookBase ? 'Livro: ' + knowName(id - W.bookBase) : ITEM_NAME[id] || 'Item ' + id);

    // Plants. Times come in minutes of wet soil; a day lasts 20.
    const SEASONS = ['primavera', 'verão', 'outono', 'inverno'];
    const WEATHERS = ['Sol', 'Nublado', 'Chuva', 'Tempestade', 'Neve', 'Neblina'];
    const DAYS = { 10: 'meio dia', 15: 'menos de um dia', 20: '1 dia', 25: '1 dia e pouco', 30: '1 dia e meio', 40: '2 dias', 60: '3 dias' };
    const days = (min) => DAYS[min] || Math.round(min / 20) + ' dias';
    const seasonsOf = (crop) => crop.seasons.length > 3 ? 'o ano todo' : crop.seasons.map((s) => (s ? 'no ' : 'na ') + SEASONS[s]).join(' e ');

    const HELP = [
        ['Primeiro dia', [
            ['Juntar', 'pedras, galhos, capim alto, sílex e frutinhas: chegue perto e aperte E, ou só clique'],
            ['Descobrir', 'ao mexer com as coisas, você tem ideias novas. A lista à esquerda mostra o que falta'],
            ['Criar', 'aperte C para fazer o que você já sabe'],
            ['A bolsa', 'cada tipo de coisa ocupa um lugar, até 999 de cada. Ferramentas, armas, roupas, bolsas, transportes e moedas não ocupam. Cesto, bolsa de couro, mochila e carroça dão mais lugares, e somam'],
            ['Antes da noite', 'junte sílex e galhos para descobrir o fogo, ou volte ao acampamento do clã'],
        ]],
        ['Só no teclado', [
            ['W A S D', 'andar (as setas também servem)'],
            ['E', 'usar o que está na sua frente, marcado com uma moldura: juntar, conversar, abrir, colher. Segure para cortar árvores e quebrar rochas'],
            ['Espaço', 'segure para atacar, atirar com o arco ou desmontar o que foi construído'],
            ['1 a 0', 'pegar na mão um item da barra; E coloca no chão. Aperte de novo para guardar'],
            ['Segurar E', 'e andar: junta, abre canteiros, planta, rega ou colhe em sequência'],
            ['Nas janelas', 'as setas escolhem um botão e Enter aperta; Esc fecha'],
        ]],
        ['Só no mouse', [
            ['Clique', 'o personagem anda até lá e faz o que dá para fazer: junta, conversa, corta, caça'],
            ['Clique no chão', 'andar até o lugar. Segure para ir seguindo o cursor'],
            ['Segurar', 'e passar por cima: junta, planta, rega ou colhe em sequência. No que foi construído, desmonta'],
            ['Barra de baixo', 'clique num item para pegar na mão e depois no chão para colocar. Clique de novo nele para guardar'],
            ['Botão direito', 'coloca direto o item escolhido na barra'],
        ]],
        ['No toque', [
            ['Toque', 'num lugar para andar até lá, ou numa coisa para usar, juntar ou conversar'],
            ['Segure', 'o dedo no chão e arraste: o personagem segue. Em cima de algo, continua a mesma tarefa no que você passar'],
            ['Botão do meio', 'mostra o que está na sua frente. Toque para fazer; segure para cortar, quebrar ou atacar'],
            ['Colocar no chão', 'toque num item da barra e depois no lugar. Toque nele de novo para guardar'],
            ['Botões de baixo', 'aparecem quando dá para comer, dormir, montar, reformar a casa ou fechar uma porta'],
        ]],
        ['Atalhos', [
            ['Classes', 'na bolsa, nos baús, em Criar e ao dar coisas, os botões Alimentos, Materiais, Ferramentas e outros mostram só aquilo. Aparecem quando a lista é longa'],
            ['R', 'reformar a casa, ou desmontar para mudar de lugar. Vale dentro dela ou perto da porta'],
            ['T', 'fechar a porta aberta que estiver perto'],
            ['H', 'comer algo ou usar um emplastro'],
            ['M', 'montar, embarcar e descer. Perto do navio, do trem, do carro, do avião ou do balão de alguém, sobe junto. Para escolher outro, abra a bolsa e clique em Usar este'],
            ['Pedras', 'a pé, elas barram o caminho. A cavalo, de bicicleta, de carroça ou de carro você passa por cima. Clique para passar; para quebrar uma que está perto, segure o botão nela'],
            ['B', 'subir no drone, no avião ou no balão, e pousar'],
            ['F', 'usar de novo o último objeto usado: fogos, luneta, estojo, vacina, antibiótico, celular ou rabeca'],
            ['Z', 'dormir onde estiver, à noite'],
            ['P', 'cuidar do seu bichinho que estiver perto: comida, nome e onde ele fica'],
            ['Esc', 'fecha a janela aberta ou abre o menu. No menu você fica transparente: nada vê nem machuca você'],
        ]],
        ['Noite e frio', [
            ['Das 20h às 6h', 'as feras saem e vêm atrás de quem está no escuro. O relógio corre duas vezes mais depressa que de dia'],
            ['Fogueira', 'clareia, aquece e afasta as feras enquanto tiver lenha; ponha mais com E'],
            ['Tocha', 'acende sozinha à noite; as feras pensam duas vezes'],
            ['Chuva e inverno', 'dão um pouco de frio. Fogo, casa ou roupa de peles resolvem'],
            ['Neve e gelo', 'só com roupa de peles ou de tecido'],
            ['Tempestade', 'saia de onde o chão brilhar: ali vai cair um raio, e ele fere gente e bicho e queima árvores. Dentro de casa ou numa mina é seguro'],
        ]],
        ['Energia e sono', [
            ['Energia', 'trabalho, fome, frio e golpes gastam; comida e sono devolvem'],
            ['Cama', 'das 18h às 6h: devolve tudo'],
            ['Chão', 'Z: devolve pouco. Durma perto do fogo'],
            ['Sem dormir', 'você amanhece com menos energia'],
            ['Energia zero', 'ninguém morre: você acorda na sua casa, na última fogueira ou no clã, e parte do que levava fica numa trouxa. A seta amarela mostra onde'],
        ]],
        ['Saberes', [
            ['K', 'tudo o que dá para aprender, o que falta praticar e o que vem antes'],
            ['Praticar', 'cada saber pede que você faça certas coisas algumas vezes'],
            ['Aprender com alguém', 'chegue perto de outro jogador e aperte E, ou clique nele: quem sabe ensina, se você já souber o que vem antes'],
            ['Com o clã', 'o ancião ensina o que o clã sabe, em troca de comida. Você também pode ensinar o clã, e ele cresce'],
            ['Livros', 'as coisas complexas só passam por livros. Para estudar é preciso saber ler e ter os saberes anteriores'],
            ['Era', 'muda quando você aprende um terço do que é novo nela'],
        ]],
        ['Casa', [
            ['Tenda', 'coloque no chão fora do acampamento: vira sua casa, e o terreno em volta fica seu'],
            ['Entrar e sair', 'clique na casa para entrar e na porta para sair, ou ande por ela'],
            ['Reformar', 'R, ou o botão Reformar a casa, que aparece dentro dela e perto da porta: tenda, cabana, casa, casa grande, casa de pedra, castelo, palácio, mansão, prédio, casa moderna, casa inteligente e base espacial. O material pode estar na bolsa ou no baú da casa'],
            ['Mudar de lugar', 'na mesma janela dá para desmontar e levar a tenda'],
            ['Baú', 'a partir da cabana, só você abre o seu'],
        ]],
        ['Caça, pesca e plantio', [
            ['Caçar', 'veados e coelhos fogem: cerque, use a lança ou, de longe, o arco (espaço ou clique)'],
            ['Pescar', 'com a vara, E ou clique na água; no "!", de novo; depois segure para manter o peixe na barra verde'],
            ['Plantar', 'pegue a enxada na barra e abra canteiros no seu terreno; depois pegue as sementes e plante; regue todo dia'],
            ['L', 'todas as plantas: estação e tempo de cada uma'],
            ['Amansar', 'quem sabe criar animais oferece grãos ou trigo até o bicho confiar'],
        ]],
        ['Pedidos do clã', [
            ['O quadro', 'fica ao lado da fogueira de cada clã. E ou clique abre. Toda manhã há cinco pedidos novos, do que o clã precisa na era dele'],
            ['Tipos', 'trazer coisas, caçar ou vencer feras, e tarefas como colher e pescar. O desafio é mais difícil e dá um prêmio a mais'],
            ['Aceitar', 'até três de uma vez, sem prazo. O que falta aparece no canto da tela; clique ali para a seta mostrar o quadro'],
            ['Receber', 'volte ao mesmo quadro. O pagamento é em coisas úteis ou, quando o clã conhece a moeda, em moedas. A cada dez pedidos, vem em dobro'],
        ]],
        ['Bichinhos', [
            ['Adotar', 'de dia, às vezes aparece um filhote de cachorro ou um gato sem dono. Dê comida três vezes: carne para o cachorro, peixe ou carne para o gato'],
            ['Carinho', 'E, ou o botão Cuidar (P). Se ele estiver em casa, clicar nele também vale; na rua, o clique passa por ele para não atrapalhar quem anda. Carinho e comida aumentam a amizade, e um bicho que gosta muito de você traz presentes de manhã'],
            ['Cachorro', 'acompanha você, avisa quando há fera por perto, ajuda na caça e na luta. Em casa, guarda o terreno'],
            ['Gato', 'em casa, não deixa os ratos chegarem à plantação. Eles aparecem em hortas com cinco plantas ou mais'],
        ]],
        ['Fazenda e contratados', [
            ['Construções', 'galinheiro, estábulo e celeiro vêm com o saber Rancho; o alojamento, com Contratar gente. Faça em Criar, pegue na barra e monte no terreno da sua casa'],
            ['Galinheiro e estábulo', 'os bichos dormem dentro e deixam os ovos e o leite lá. Com trigo ou milho guardado, dão em dobro e têm filhotes'],
            ['Contratar', 'abra o alojamento: todo dia há três pessoas procurando trabalho. Cabem duas em cada um'],
            ['Trabalho', 'horta, lenha, pedra, coleta ou bichos, das 6h às 18h, só no seu terreno. Sementes e colheita ficam no celeiro ou, sem ele, no baú do alojamento'],
            ['Pagamento', 'três moedas por dia, ou comida, no baú do alojamento. Sem pagamento, a pessoa espera; ninguém vai embora'],
            ['Dar ordens', 'E ou clique em quem trabalha para você'],
        ]],
        ['A aldeia', [
            ['O dia deles', 'cada morador tem casa, trabalho, hora de comer, de passear, de conversar e de dormir. À noite só a guarda fica acordada'],
            ['Bater à porta', 'E ou clique na casa de alguém. De noite você acorda a pessoa, e ela diz a que horas volta'],
            ['Prédios', 'quando o clã aprende o saber certo, levanta padaria, escola, mercado, taverna, casa de banhos e teatro. Leva uns quatro dias; quem traz material apressa a obra e é pago por isso'],
            ['Entrar', 'ande pela porta ou clique no prédio, dentro do horário. Fale com quem atende, ou clique no balcão'],
            ['Para que servem', 'a padaria vende pão, a escola ensina e deixa ler, o mercado compra e vende quase tudo, a taverna e os banhos devolvem energia, e o teatro faz você praticar em dobro até a noite seguinte'],
            ['Quem é quem', 'o botão A aldeia, no quadro de pedidos, mostra os negócios e onde está cada pessoa. A seta leva até ela'],
        ]],
        ['Seu próprio negócio', [
            ['Comprar', 'converse com quem atende: se o dono quer vender, o preço aparece ali. Cada pessoa pode ter três. Também dá para pagar a obra de um novo em A aldeia'],
            ['Preços', 'o dono escolhe quanto cobrar, de 70% a 200% do preço justo. Barato enche a casa; caro rende mais por cliente, mas afasta gente'],
            ['Lucro', 'fica no caixa, e só o dono recolhe. No mercado e na padaria você também pode pôr as suas coisas para vender'],
            ['Concorrência', 'acima de 115%, a cada dia pode aparecer alguém disposto a abrir outro igual, mais barato. Quanto mais caro, mais provável. Vale para os moradores também'],
            ['Vender', 'diga o preço, e um jogador ou um morador pode comprar. Os moradores também compram e vendem entre eles'],
        ]],
        ['Sons', [
            ['Distância', 'perto se ouve alto, longe quase nada, e muito longe nada. Um tiro ou um uivo vai muito mais longe que um passo, e o lado de onde vem também se ouve'],
            ['Volume', 'no menu do Esc: um para os sons e outro para o ambiente e a música'],
        ]],
        ['O mundo', [
            ['Dois lados', 'Oeste e Leste, com um mar no meio. Dá para ir a pé pelo gelo do norte, ou de barco a vela'],
            ['N', 'mapa: clareia por onde você passa. Aproxime com a roda do mouse ou com + e −, até ver cada árvore; arraste para mover; clique para marcar um lugar'],
            ['Mapa no teclado', '+ e − aproximam, C volta para você. Escolha o mapa com as setas, ande com elas e marque com E; Esc volta para os botões'],
            ['Idiomas', 'Oeste e Leste não falam a mesma língua. Você aprende vivendo entre eles, conversando, tendo aula com o ancião ou estudando uma cartilha. Os Saberes mostram quanto falta'],
            ['Trocas', 'no começo é uma coisa por outra. Quem aprende a cunhar moedas pode comprar e vender em todas as aldeias'],
            ['Outros povos', 'vivem longe, nas montanhas e nas grandes florestas. O ancião do clã conta onde, quando você chega à Idade dos Metais. Eles vendem livros que ninguém mais tem'],
            ['Dragões', 'cada lado tem um, dormindo sobre o ouro. O fogo e as tochas não assustam: leve armadura, arco e amigos'],
        ]],
        ['Máquinas que pensam', [
            ['Androide', 'E ou clique na base dele: deixe que decida sozinho, chame para vir com você ou peça para buscar alguma coisa'],
            ['Central', 'coloque perto de baús, fornalha e energia, e diga o que nunca pode faltar'],
            ['Assistente', 'no celular ou no computador com sinal: pergunte onde encontrar, como fazer e o que há para cuidar'],
            ['Drone', 'B sobe e pousa. No mapa, marque um lugar e escolha “Voar de drone até a seta”: ele vai sozinho. Andar com as teclas toma os controles'],
            ['Sentinela', 'fica a céu aberto, perto da energia, e afasta as feras a noite toda'],
        ]],
        ['Minas', [
            ['Abrir uma', 'aprenda Mineração, na Idade dos Metais, faça a entrada e coloque em qualquer terra livre. Cada pessoa pode ter cinco'],
            ['Descer e subir', 'E ou clique na entrada e nas escadas. São seis níveis: quanto mais fundo, mais rico e mais perigoso'],
            ['O lugar importa', 'cada terra guarda minérios e criaturas diferentes. Debaixo da sua casa é seguro; no pântano, na montanha e perto do dragão, não'],
            ['Lá embaixo', 'é sempre escuro: leve tochas, que também afastam as criaturas, e faça fogueiras'],
            ['Fechar', 'segure espaço na entrada. Ela volta para a bolsa'],
        ]],
        ['Pólvora, livros e balão', [
            ['Barril', 'coloque perto das rochas, acenda com E ou com um clique e corra: ele abre a montanha'],
            ['Mosquete', 'atira como o arco, muito mais longe. Leva dois segundos para carregar'],
            ['Prensa', 'quatro livros iguais de uma vez. Na aba Criar, perto da prensa'],
            ['Estante', 'deixe livros nela, e quem passar pode estudar. Só o dono tira'],
            ['Balão', 'B sobe e pousa, num lugar aberto. Sem carvão ele quase para; não sobe em tempestade'],
        ]],
        ['Vapor, trilhos e fábricas', [
            ['Fábrica', 'E ou clique abre: escolha o que fazer e guarde carvão e material. Cada carvão dá para quatro vezes'],
            ['Trilhos', 'pegue na barra e coloque em fila. Eles se ligam sozinhos e fazem ponte sobre água rasa'],
            ['Trem', 'M sobe perto dos trilhos. Segure uma direção para andar, solte para frear. Nos cruzamentos, segure para onde quer ir. A direção contrária dá ré'],
            ['Trem com o mouse', 'clique em qualquer ponto: ele vai até o trilho mais perto dali'],
            ['Tirar trilhos', 'segure espaço em cima deles, ou segure o botão do mouse parado sobre um'],
            ['Telégrafo', 'fala com os dois clãs de onde você estiver'],
        ]],
        ['Petróleo, motores e energia', [
            ['Petróleo', 'junte à mão nas poças pretas do pântano, da neve e da praia, ou ponha um poço em cima de uma delas'],
            ['Gasolina', 'faça na fornalha e leve na bolsa: carro, trator, avião e ferramentas a motor usam sozinhos'],
            ['Avião', 'B decola e pousa, com oito passos livres em linha reta. Segure uma direção para virar; ele nunca para no ar'],
            ['Avião com o mouse', 'clique para onde quer ir, ou segure o botão para ele seguir o cursor'],
            ['Trator', 'ande com ele pela sua horta: colhe, semeia e rega sem gastar a sua energia'],
            ['Gerador', 'E ou clique põe gasolina. Luz, geladeira, rádio e fábricas a até quatorze passos passam a funcionar com ele'],
            ['Fábrica com energia', 'dispensa o carvão e trabalha duas vezes mais depressa'],
            ['Prédio', 'qualquer pessoa pode dormir na cama de um prédio. O baú continua só do dono'],
        ]],
        ['Computadores, robôs e foguetes', [
            ['Painel solar', 'a céu aberto, dá energia a até nove passos, dia e noite, sem gastar nada. A casa moderna já tem os seus'],
            ['Internet', 'computador ou celular, com uma antena ligada a até sessenta passos: biblioteca, recados, compras e os clãs, de onde você estiver'],
            ['Pôr um livro na rede', 'quem sabe Internet escolhe um livro da bolsa. Ele fica lá para sempre, e quem estiver pronto estuda de graça'],
            ['Robô', 'E ou clique na base escolhe o trabalho. Ele cuida de até nove passos em volta, em terra livre ou sua. Para a horta, deixe sementes na base'],
            ['Foguete', 'na plataforma, ponha o foguete e a gasolina, escolha a carga e saia de perto: são dez segundos'],
            ['Satélites', 'servem ao mundo todo: previsão do tempo, mapa inteiro ou sinal em qualquer lugar'],
            ['Carro elétrico', 'recarrega sozinho perto de um gerador, de um painel ou de uma casa moderna'],
            ['Várias armas', 'na bolsa, Preferir esta escolhe com qual atirar'],
        ]],
        ['Viagem à Lua', [
            ['Antes de ir', 'quem pilota precisa saber Voo espacial e ter um traje. Leve cilindros de ar, picareta, baterias e comida'],
            ['A nave', 'na plataforma vazia: ponha a nave e quarenta de gasolina, e lance. Quem estiver de traje ao lado vai junto'],
            ['Ar', 'a barra azul mostra quanto falta. Enche no campo de pouso, perto de um módulo ou de alguém iluminado'],
            ['Voltar', 'E ou clique na nave que está no campo. Se ela não estiver, a cápsula de resgate leva qualquer pessoa de graça'],
            ['Jipe lunar', 'M sobe e desce. É o único que anda lá'],
            ['Ruínas', 'são sete, espalhadas pela Lua. O mapa marca as que você já achou, e o visor do traje aponta para a mais perto. Cada pessoa resolve as suas'],
            ['Vigias', 'máquinas antigas que ainda guardam o lugar. Não entram nas ruínas nem no campo de pouso'],
        ]],
        ['Seres iluminados', [
            ['Como', 'resolva as seis ruínas da Lua e entre no Grande Templo. Quem aceita a luz não volta atrás'],
            ['Paz', 'nada fere você, e você não fere ninguém: não caça, não pesca e não derruba árvores'],
            ['Viajar', 'abra o mapa, clique num lugar e escolha “Ir para lá agora”'],
            ['Conversar', 'E ou clique em qualquer bicho, fera, árvore ou planta. Atender um pedido conta como ajuda'],
            ['G', 'a sua luz: poderes, formas e os portais que você conhece'],
            ['Portais', 'a cada três ajudas, a natureza conta onde fica um mundo escondido. Lá dentro estão os sete segredos do universo'],
        ]],
        ['Janelas', [
            ['I ou Tab', 'bolsa'], ['C', 'criar'], ['K', 'saberes'], ['N', 'mapa'], ['L', 'plantas'],
            ['G', 'poderes e formas, para quem é iluminado'], ['Enter', 'conversar com todos'], ['J', 'ligar ou desligar o som'],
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
    const knowIcon = (id) => itemIcon(Art.KNOW_ICON[id] || 95);
    // counted: an icon with how many, red when there aren't enough.
    function counted(it, have) {
        const n = el('span', 'need' + (have === undefined || have >= it.count ? '' : ' miss'), [itemIcon(it.item), have === undefined ? '×' + it.count : Math.min(have, Math.max(999, it.count)) + '/' + it.count]);
        n.title = itemName(it.item);
        return n;
    }
    const has = (id) => (S && S.bag.get(id)) || 0;
    function meter(cls, have, need, text) {
        const fill = el('i');
        fill.style.width = 100 * Math.min(1, have / need) + '%';
        return el('div', 'bar ' + cls, [fill, el('span', '', [text])]);
    }

    // The seal of the game, for the title and the windows: a hand painted on rock.
    (() => {
        const k = document.createElement('canvas'); k.width = k.height = 96;
        const c = k.getContext('2d'); c.lineCap = c.lineJoin = 'round';
        c.fillStyle = '#b8562e'; c.beginPath(); c.ellipse(48, 48, 44, 42, 0.2, 0, 7); c.fill();
        c.strokeStyle = c.fillStyle = '#f6e9d2'; c.lineWidth = 9;
        for (const [x, y, x1, y1] of [[36, 52, 24, 30], [43, 48, 39, 20], [51, 48, 54, 19], [58, 51, 67, 26], [58, 64, 76, 50]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x1, y1); c.stroke(); }
        c.beginPath(); c.ellipse(47, 63, 16, 17, 0, 0, 7); c.fill();
        document.documentElement.style.setProperty('--seal', 'url(' + k.toDataURL() + ')');
    })();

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

    function start(handlers, world) {
        on = handlers;
        W = world;
        hud.face = el('canvas', 'face'); hud.face.width = hud.face.height = 128;
        hud.name = el('b'); hud.era = el('span', 'level');
        const fill = el('i'), text = el('span');
        hud.hp = { root: el('div', 'bar hp', [fill, text]), fill, text };
        const gas = el('i'), left = el('span');
        hud.air = { root: el('div', 'bar air', [gas, left]), fill: gas, text: left };
        hud.air.root.style.display = 'none';
        hud.state = el('div', 'state');
        const status = button('panel status', [hud.face, el('div', 'stats', [el('div', 'who', [hud.name]), hud.era, hud.hp.root, hud.air.root, hud.state])],
            () => openMenu('look'), 'Seu personagem');

        hud.sky = el('i', 'sky'); hud.time = el('b');
        hud.date = el('span'); hud.weather = el('span');
        const clock = el('div', 'panel clock', [hud.sky, hud.time, el('div', 'date', [hud.date, hud.weather])]);

        hud.goal = button('panel goal', [], () => openMenu('know'), 'Próximas descobertas');
        hud.tasks = button('panel goal tasks', [], () => { const q = S.tasks.find(taskDone) || S.tasks[0]; if (q) { on.toBoard(q.side); toast('A seta mostra', 'O quadro do ' + SIDE_NAMES[q.side]); } }, 'Pedidos do clã: mostrar o caminho até o quadro');
        hud.toast = el('div', 'toast');
        hud.prompt = el('div', 'prompt');
        // On a touch screen it is a button, to be tapped or held.
        hud.prompt.addEventListener('pointerdown', (e) => { e.preventDefault(); hud.prompt.setPointerCapture(e.pointerId); on.act(true); });
        for (const up of ['pointerup', 'pointercancel']) hud.prompt.addEventListener(up, () => on.act(false));
        hud.cold = el('div', 'cold', ['Que frio! Sem roupa de peles não dá para ficar aqui.']);
        hud.hotbar = el('div', 'panel hotbar');
        const dockTab = (id, label, key) => button('dockbtn', [label, el('kbd', '', [key])], () => { closePopup(); toggleMenu(id); });
        const dock = el('div', 'dock', [dockTab('bag', 'Bolsa', 'I'), dockTab('craft', 'Criar', 'C'), dockTab('know', 'Saberes', 'K'), dockTab('map', 'Mapa', 'N'),
            button('dockbtn fingers', ['Falar'], () => { closePopup(); closeMenu(); on.chat(); }, 'Falar com todos'),
            button('dockbtn', ['Menu', el('kbd', '', ['Esc'])], () => { closePopup(); closeMenu(); on.pause(); })]);
        hud.actions = el('div', 'actions');
        hud.root = el('div', '', [el('div', 'topleft', [status, hud.tasks, hud.goal]), hud.toast, clock, hud.cold, el('div', 'bottom', [hud.prompt, hud.actions, hud.hotbar]), dock]);
        hud.root.id = 'hud';
        // Clicks here don't take the keyboard away from the game.
        hud.root.addEventListener('mousedown', (e) => e.preventDefault());
        document.body.append(hud.root);
    }

    // update refreshes the HUD from the game state; cheap to call every frame.
    function update(s) {
        S = s;
        const form = (s.light && s.light.form) || 0;
        if (changed('look', s.look + s.wear + s.side + '.' + form)) paintPerson(hud.face, form && Art.isPerson(form) ? Art.formLook(form, s.look) : Art.dressed(s.look, s.wear, s.side), 'head');
        if (changed('light', !!s.light)) hud.root.classList.toggle('shining', !!s.light);
        if (changed('away', s.away)) hud.root.classList.toggle('away', s.away);
        if (changed('air', s.air)) {
            hud.air.root.style.display = s.air ? '' : 'none';
            hud.air.fill.style.width = s.air - 1 + '%';
            hud.air.text.textContent = s.air > 1 ? 'Ar: ' + (s.air - 1) + '%' : 'Sem ar!';
            hud.air.root.classList.toggle('low', s.air < 27);
        }
        if (changed('name', s.name)) hud.name.textContent = s.name || 'Visitante';
        if (changed('era', s.know.era)) hud.era.textContent = W.eras[s.know.era] || '';
        const hp = Math.max(0, s.hp);
        if (changed('hp', hp + '/' + s.maxHP)) {
            hud.hp.fill.style.width = 100 * hp / s.maxHP + '%';
            hud.hp.text.textContent = hp + ' / ' + s.maxHP + ' de energia';
            hud.hp.root.classList.toggle('low', hp < s.maxHP * 0.3);
        }
        const state = s.chill > 0 ? 'Com frio! Procure fogo' : s.nano ? 'Nanorrobôs: mais ' + s.nano + (s.nano > 1 ? ' horas' : ' hora') : '';
        if (changed('state', state)) hud.state.textContent = state;
        if (changed('date', s.sky.day + '/' + s.sky.season)) hud.date.textContent = 'Dia ' + s.sky.day + ' de ' + SEASONS[s.sky.season];
        if (changed('weather', s.sky.weather + '/' + s.here + '/' + s.mine.level + '/' + (s.mine.id || 0) + '/' + s.realm)) {
            hud.weather.textContent = s.realm ? (s.realms.get(s.realm) || {}).name || '' : s.mine.level ? 'Mina, nível ' + s.mine.level + ' de ' + s.mine.levels + ': ' + s.mine.says : (s.here ? 'Leste' : 'Oeste') + ' · ' + WEATHERS[s.sky.weather];
            hud.sky.classList.toggle('dull', s.sky.weather !== 0 && !s.realm);
        }
        const min = Math.floor(s.time * 144) * 10;
        if (changed('time', min)) {
            hud.time.textContent = String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
            hud.sky.classList.toggle('night', s.time < 6 / 24 || s.time >= 19 / 24);
            if (min === 1120 && !s.home && !s.realm && !s.light) toast('Está escurecendo', 'Fique perto do fogo');
        }
        if (changed('prompt', s.prompt || '')) {
            hud.prompt.textContent = s.prompt || '';
            hud.prompt.classList.toggle('show', !!s.prompt);
        }
        if (changed('tap', s.tap)) hud.prompt.classList.toggle('tap', s.tap);
        if (changed('cold', s.chill >= 1)) hud.cold.classList.toggle('show', s.chill >= 1);
        if (changed('slots', s.slots.map((x) => x.item + ':' + (s.bag.get(x.item) || 0)).join() + '|' + s.active + s.held)) drawHotbar(s);
        if (changed('actions', s.actions.join('|'))) hud.actions.replaceChildren(...s.actions.map(([key, label]) => button('dockbtn', [label, el('kbd', '', [key])], () => on.action(key))));
        if (changed('tasks', s.tasks.map((q) => q.id + ':' + taskHas(q)).join())) { drawTasks(); drawGoal(); }
        if (know !== s.know) { know = s.know; drawGoal(); }
        if (tab === 'craft' && performance.now() > nearAt) {
            nearAt = performance.now() + 300;
            const near = [...s.stations()].sort().join();
            if (near !== nearNow) { nearNow = near; render(); }
        }
        if (tab === 'map' && performance.now() > mapAt) { mapAt = performance.now() + 200; paintMap(); }
    }
    let know = null, nearAt = 0, nearNow = '';

    // --- Discoveries ---
    const lacks = (k) => k.needs.filter((n) => !S.know.known.has(n));
    const done = (k) => !k.practice.length ? 0 : k.practice.reduce((t, p) => t + Math.min(1, (S.know.did[p.key] || 0) / p.n), 0) / k.practice.length;
    // nextIdeas lists what can be learned now, the closest first.
    const nextIdeas = () => W.tree.filter((k) => !S.know.known.has(k.id) && !k.from && !lacks(k).length).sort((a, b) => done(b) - done(a) || a.era - b.era || a.id - b.id);
    function drawGoal() {
        const kids = nextIdeas().slice(0, S.tasks.length > 1 ? 1 : 3 - S.tasks.length).map((k) => el('div', 'idea', [knowIcon(k.id), el('div', 'grow', [el('b', '', [k.name]),
            ...k.practice.map((p) => { const have = Math.min(p.n, S.know.did[p.key] || 0); return el('p', have >= p.n ? 'ok' : '', [p.text, el('em', '', [have + '/' + p.n])]); })])]));
        hud.goal.replaceChildren(...(kids.length ? [el('small', '', ['Próximas descobertas']), ...kids] : []));
        hud.goal.classList.toggle('show', kids.length > 0);
    }

    // --- The clans' requests ---
    const SIDE_NAMES = ['Oeste', 'Leste'];
    const DEEDS = { feed: ['Pôr lenha numa fogueira', 112], prey: ['Caçar animais', 31], beast: ['Vencer feras', 57], harvest: ['Colher o que plantou', 75], fish: ['Pescar', 33], tame: ['Ganhar a confiança de um animal', 18] };
    const LIVES = { 2: 'em quase toda parte, mais à noite', 3: 'na pedreira e na montanha, à noite', 4: 'nas matas e na montanha, à noite', 5: 'na neve, à noite', 6: 'no pântano, à noite', 7: 'no pântano e na grande floresta, à noite', 8: 'nas matas e no pântano',
        9: 'nas matas e na montanha', 10: 'nos campos, nas matas e no pântano, à noite', 11: 'nas minas', 12: 'nas minas, do quarto nível para baixo', 13: 'nos campos', 14: 'nos campos e nas matas', 15: 'na neve e, às vezes, nos campos', 16: 'nos campos e nas matas, à noite', 17: 'nos campos e nas matas, à noite', 20: 'nos campos e na praia', 23: 'na Lua, perto das ruínas' };
    const taskHas = (q) => Math.min(q.n, q.kind === 1 ? has(q.item) : q.have || 0);
    const taskDone = (q) => taskHas(q) >= q.n;
    const isPrey = (n) => [8, 13, 14, 15, 18, 19, 20].includes(n);
    const taskIcon = (q) => (q.kind === 1 ? q.item : q.kind === 2 ? DEEDS[isPrey(q.mob) ? 'prey' : 'beast'][1] : DEEDS[q.key][1]);
    const taskName = (q) => (q.kind === 1 ? itemName(q.item) : q.kind === 2 ? BEAST[q.mob] : DEEDS[q.key][0]);
    let wereDone = null; // those that were ready when last drawn
    function drawTasks() {
        const now = new Set(S.tasks.filter(taskDone).map((q) => q.id));
        if (wereDone && !(popup && popup.kind === 'board')) for (const q of S.tasks) if (now.has(q.id) && !wereDone.has(q.id)) toast('Pedido pronto: ' + taskName(q), 'Volte ao quadro do ' + SIDE_NAMES[q.side], taskIcon(q));
        wereDone = now;
        hud.tasks.replaceChildren(el('small', '', ['Pedidos do clã']), ...S.tasks.map((q) => el('div', 'idea', [itemIcon(taskIcon(q)), el('div', 'grow', [el('b', '', [taskName(q)]),
            el('p', taskDone(q) ? 'ok' : '', [taskDone(q) ? 'Pronto! Volte ao quadro do ' + SIDE_NAMES[q.side] : q.kind === 1 ? 'Levar ao quadro do ' + SIDE_NAMES[q.side] : q.kind === 2 ? (isPrey(q.mob) ? 'Caçar' : 'Vencer') : 'Fazer', el('em', '', [taskHas(q) + '/' + q.n])])])])));
        hud.tasks.classList.toggle('show', S.tasks.length > 0);
        if (popup && popup.kind === 'board') popup.render();
    }
    // showBoard returns whether it only updated a window that was open.
    function showBoard(m) {
        if (popup && popup.kind === 'board') { popup.data = m; popup.render(); return true; }
        const does = (n, id) => on.ask('board', { npc: m.side, n, count: id });
        const beast = (n) => { const art = (!m.side && West.MOBS[n]) || Art.MOBS[n], k = { 13: 7, 20: 6, 11: 6, 15: 2.1, 4: 3.1, 5: 3.2, 9: 3.2, 12: 3.8, 14: 3.7, 16: 4.1, 17: 4, 23: 4 }[n] || 4.6; return scene((c) => { c.translate(0, -30 / k); art(c, 0.4, false, 'right'); }, 40, 300, k); };
        openPopup('board', 'cpanel board', m, (m) => {
            const mine = S.tasks.length;
            return [el('div', 'chead', [el('span', '', ['Pedidos do clã do ' + SIDE_NAMES[m.side]]), button('', ['A aldeia'], () => on.ask('town', { npc: m.side, n: 12 })), button('', ['Fechar'], closePopup)]), el('p', 'chint', ['Toda manhã há pedidos novos. ' + (m.helped ? 'Você já atendeu ' + m.helped + '. ' : '') + (m.bonus > 1 ? 'Daqui a ' + m.bonus + ', a recompensa vem em dobro.' : 'O próximo paga em dobro!')]),
                el('div', 'scroll', m.list.map((q) => {
                    const ready = q.state === 1 && taskDone(q), title = (q.kind === 1 ? 'Trazer ' : q.kind === 2 ? (isPrey(q.mob) ? 'Caçar ' : 'Vencer ') : '') + (q.kind === 3 ? taskName(q) + ': ' + q.n + (q.n > 1 ? ' vezes' : ' vez') : q.n + ' × ' + taskName(q));
                    const accept = button('main', ['Aceitar'], () => does(2, q.id)); accept.disabled = mine >= m.most;
                    const acts = q.state === 2 ? [el('b', 'ok', ['Feito hoje'])] : q.state === 1 ? [button('main second', ['Desistir'], () => does(4, q.id)), Object.assign(button('main', [q.kind === 1 ? 'Entregar' : 'Receber'], () => does(3, q.id)), { disabled: !ready })] : [accept];
                    return el('div', 'offer request' + (q.state === 2 ? ' no' : '') + (q.hard ? ' hard' : ''), [q.kind === 2 ? beast(q.mob) : itemIcon(taskIcon(q)), el('div', 'grow', [el('b', '', [title + (q.state === 1 ? ' (' + taskHas(q) + ' de ' + q.n + ')' : '')]), ...(q.hard ? [el('span', 'tag', ['Desafio'])] : []),
                        ...(q.kind === 2 && LIVES[q.mob] ? [el('p', 'small', ['Vive ' + LIVES[q.mob] + '.'])] : []), ...(q.says ? [el('p', 'small says', ['“' + q.says + '” — ' + q.who])] : []),
                        el('div', 'pays', ['Recebe', ...q.pay.flatMap((p) => [itemIcon(p.item), el('b', '', [p.count + ' × ' + itemName(p.item)])])])]), el('div', 'acts', acts)]);
                })),
                ...(mine >= m.most ? [el('p', 'chint', ['Você já tem ' + mine + ' pedidos, o máximo de uma vez. Termine ou desista de um para aceitar outro.'])] : [el('p', 'chint', ['Sem prazo: o que você aceitar espera por você.'])])];
        });
        return false;
    }

    // toast shows a short title in the middle of the screen for a moment. When
    // several come at once, they wait for each other.
    let toastTimer = 0, toastAt = -9999, waiting = [];
    function toast(small, big, icon, more) {
        if (performance.now() - toastAt < 2500 || waiting.length) {
            waiting.push([small, big, icon, more]);
            if (waiting.length === 1) setTimeout(nextToast, 2600);
            return;
        }
        showToast(small, big, icon, more);
    }
    function nextToast() {
        if (waiting.length) showToast(...waiting.shift());
        if (waiting.length) setTimeout(nextToast, 2600);
    }
    function showToast(small, big, icon, more) {
        toastAt = performance.now();
        hud.toast.replaceChildren(...(icon ? [itemIcon(icon)] : []), el('small', '', [small]), el('b', '', [big]), ...(more ? [el('small', '', [more])] : []));
        hud.toast.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => hud.toast.classList.remove('show'), 4500);
    }
    // learned tells of a new idea, and what it is good for.
    function learned(m) {
        const k = knowOf(m.know);
        if (!k) return;
        const made = [...new Set(W.recipes.filter((r) => r.know === k.id).map((r) => itemName(r.out.item).toLowerCase()))];
        toast(['Você descobriu', (m.from || 'Alguém') + ' ensinou você', 'Você aprendeu com o livro', 'O raio mostrou'][m.how] || 'Você aprendeu', k.name, Art.KNOW_ICON[k.id],
            made.length ? 'C: fazer ' + made.slice(0, 3).join(', ') : '');
    }

    function drawHotbar(s) {
        // Ten at a time: the ones next to the chosen slot.
        hud.hotbar.style.display = s.slots.length ? '' : 'none';
        const from = Math.floor(s.active / 10) * 10, page = s.slots.slice(from, from + 10);
        const blank = Array.from({ length: 10 - page.length }, () => el('span', 'slot blank'));
        const pages = s.slots.length > 10 ? [el('span', 'pages', [from / 10 + 1 + '/' + Math.ceil(s.slots.length / 10)])] : [];
        hud.hotbar.replaceChildren(...page.map((slot, k) => {
            const i = from + k, n = s.bag.get(slot.item) || 0;
            const b = button('slot' + (i === s.active && s.held ? ' on' : '') + (n ? '' : ' out'),
                [el('small', '', [String((i + 1) % 10)]), itemIcon(slot.item)], () => on.slot(i), itemName(slot.item));
            if (n) b.append(el('em', '', [String(n)]));
            b.tabIndex = -1;
            return b;
        }), ...blank, ...pages);
    }

    // =====================================================================
    // Menu window
    // =====================================================================
    const TABS = [['bag', 'Bolsa'], ['craft', 'Criar'], ['know', 'Saberes'], ['map', 'Mapa'], ['plants', 'Plantas'], ['look', 'Personagem'], ['help', 'Ajuda']];
    let menu = null, tab = '', picked = 0, creator = null, bench = 0;

    // openMenu opens a tab. For the craft tab, at is the station being used.
    function openMenu(name, at) {
        bench = at || 0;
        if (!menu) {
            const tabs = TABS.map(([id, label]) => button('tab', [label], () => openMenu(id)));
            const body = el('div', 'body'), sieve = el('div', 'sieve');
            menu = { tabs, body, sieve, root: el('div', 'overlay', [el('div', 'panel window menu', [
                el('div', 'tabs', [...tabs, button('close', ['Fechar'], closeMenu)]), el('div', 'page', [sieve, body])])]) };
            menu.root.addEventListener('mousedown', (e) => { if (e.target === menu.root) closeMenu(); });
            document.body.append(menu.root);
        }
        if (!S) return;
        tab = name;
        TABS.forEach(([id], i) => menu.tabs[i].classList.toggle('on', id === name));
        stopCreator();
        menu.root.classList.add('show');
        menu.only = -1;
        menu.body.scrollTop = 0;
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

    // refresh redraws what is open after the bag or the knowledge changes.
    function refresh() {
        if (['bag', 'craft', 'plants', 'know'].includes(tab)) render();
        if (popup && popup.kind !== 'pause') popup.render();
    }

    const VIEW = { bag: bagTab, craft: craftTab, know: knowTab, map: mapTab, plants: plantsTab, help: helpTab };
    function render() {
        const top = menu.body.scrollTop, back = keepFocus(menu.root);
        menu.sieve.replaceChildren();
        if (tab === 'look') {
            creator = buildCreator(S.look, 'Salvar', (code) => { on.look(code); closeMenu(); });
            menu.body.replaceChildren(creator.root);
        } else menu.body.replaceChildren(VIEW[tab]());
        if (tab === 'map') paintMap();
        back();
        menu.body.scrollTop = menu.shown === menu.only ? top : 0;
        menu.shown = menu.only;
    }

    // sift lets a long list show one class of things at a time. win is the window,
    // which remembers the choice until it closes; ids is all that could be listed.
    // It gives the buttons and what tells whether an item is to be shown.
    function sift(win, ids, redraw) {
        const now = win.only ?? -1, there = CLASSES.map((_, i) => i).filter((i) => i === now || ids.some((id) => classOf(id) === i));
        if (now < 0 && (ids.length <= MANY || there.length < 2)) return { bar: [], fits: () => true };
        const pick = (i, kids) => {
            const b = button('kind' + (i === now ? ' on' : ''), kids, () => { win.only = i; redraw(); });
            b.setAttribute('aria-pressed', String(i === now));
            return b;
        };
        return { bar: [el('div', 'kinds', [pick(-1, ['Todos']), ...there.map((i) => pick(i, [itemIcon(CLASSES[i][1]), CLASSES[i][0]]))])], fits: (id) => now < 0 || classOf(id) === now };
    }
    // sorted groups the options of a long list by class, each in order of name.
    const sorted = (ids) => CLASSES.flatMap(([name], i) => {
        const mine = ids.filter((id) => id && classOf(id) === i).sort((a, b) => itemName(a).localeCompare(itemName(b), 'pt-BR'));
        if (!mine.length) return [];
        const g = el('optgroup', '', mine.map((id) => { const o = el('option', '', [itemName(id)]); o.value = id; return o; }));
        g.label = name;
        return [g];
    });

    const bagItems = () => [...S.bag].filter(([, n]) => n > 0).sort((a, b) => a[0] - b[0]);
    function bagTab() {
        // Each kind of thing takes a place, but for what is at hand.
        const s = S, all = bagItems(), atHand = ([id]) => id === COIN || W.personal.has(id), used = all.filter((i) => !atHand(i)).length;
        const { bar, fits } = sift(menu, all.map(([id]) => id), render), items = all.filter(([id]) => fits(id)), packed = items.filter((i) => !atHand(i)), hand = items.filter(atHand);
        menu.sieve.replaceChildren(...bar);
        if (!items.some(([id]) => id === picked)) picked = items.length ? items[0][0] : 0;
        const cell = ([id, n]) => button('slot' + (id === picked ? ' on' : ''), [itemIcon(id), el('em', '', [String(n)])], () => { picked = id; render(); }, itemName(id)), cells = packed.map(cell);
        // Some empty places are enough to look at; the bar tells how many there are.
        const shown = items.length < all.length ? 0 : Math.min(s.cap, Math.max(27, Math.ceil(used / 9) * 9 + 9));
        while (cells.length < shown) cells.push(el('span', 'slot blank'));
        const full = used >= s.cap * 0.9;
        const left = el('div', 'grow', [meter('cap' + (full ? ' low' : ''), used, s.cap, used + ' de ' + s.cap + ' lugares'), el('div', 'grid bag', cells),
            ...(hand.length ? [el('h3', 'group', ['À mão', el('small', '', [' não ocupa lugar'])]), el('div', 'grid bag', hand.map(cell))] : [])]);
        const card = el('div', 'detail'), book = picked > W.bookBase && knowOf(picked - W.bookBase);
        if (book) {
            const lack = lacks(book);
            card.append(itemIcon(picked), el('h3', '', [itemName(picked)]), el('p', '', [book.text]));
            const why = s.know.known.has(book.id) ? 'Você já sabe isto. Serve para trocar.' : !s.know.known.has(43) ? 'Primeiro é preciso aprender a ler.' : lack.length ? 'Antes você precisa saber: ' + lack.map(knowName).join(', ') + '.' : '';
            if (why) card.append(el('p', 'price', [why])); else card.append(button('main', ['Estudar'], () => on.use(picked)));
        } else if (picked) {
            card.append(itemIcon(picked), el('h3', '', [itemName(picked)]), el('p', '', [ITEM_INFO[picked] || seedInfo(picked)]));
            if (W.food.has(picked)) {
                card.append(el('p', 'price', ['Dá ' + W.food.get(picked) + ' de energia']));
                const b = button('main', [picked === 6 || picked === 129 ? 'Usar' : picked === 128 || picked === 149 ? 'Beber' : picked === 173 ? 'Dividir' : 'Comer'], () => on.use(picked));
                b.disabled = s.hp >= s.maxHP && picked !== 149 && picked !== 173;
                card.append(b);
            }
            if (picked === 208 || picked === 209) card.append(button('main', ['Estudar a lição de hoje'], () => on.use(picked)));
            if (GADGETS[picked]) card.append(button('main', [GADGETS[picked]], () => { on.use(picked); closeMenu(); }));
            if (RIDES.has(picked)) card.append(button('main', ['Usar este'], () => { on.use(picked); closeMenu(); }, 'Sobe nele agora. A tecla M passa a preferir este'));
            if (GUNS.has(picked)) card.append(button('main', ['Preferir esta'], () => { on.use(picked); closeMenu(); }, 'Atira com esta enquanto houver munição'));
            const slot = s.slots.findIndex((x) => x.item === picked);
            if (slot >= 0) card.append(button('main', ['Segurar'], () => { on.slot(slot, true); closeMenu(); }));
        } else card.append(el('p', '', [all.length ? 'Você não tem mais nada desta classe.' : 'Sua bolsa está vazia. Procure pedras, galhos e frutinhas pelo chão.']));
        if (picked) {
            const drop = (n) => () => on.ask('drop', { item: picked, n });
            card.append(el('div', 'drops', [...(has(picked) > 1 ? [button('second', ['Largar um'], drop(1))] : []), button('second', [has(picked) > 1 ? 'Largar tudo' : 'Largar no chão'], drop(has(picked)))]));
        }
        return el('div', 'cols', [left, card]);
    }

    function seedInfo(id) {
        const c = W.crops.find((x) => x.seed === id);
        return c ? 'Cresce ' + seasonsOf(c) + ', em ' + days(c.grow) + (c.again ? ', e dá de novo' : '') + '. Plante num canteiro e regue todo dia.' : '';
    }
    // plantsTab lists what grows, this season's first.
    function plantsTab() {
        const now = (c) => c.seasons.includes(S.sky.season);
        const card = (c) => el('div', 'recipe plant' + (now(c) ? '' : ' no'), [itemIcon(c.item), el('div', 'grow', [
            el('b', '', [itemName(c.item)]),
            el('div', 'when', SEASONS.map((n, i) => el('span', 's' + i + (c.seasons.includes(i) ? ' on' : ''), [n]))),
            el('p', '', ['Leva ' + days(c.grow) + (c.again ? '. Dá de novo a cada ' + days(c.again).replace(/^1 /, '') : '') + '. Rende ' + c.yield]),
        ])]);
        const list = (pick) => el('div', 'recipes', W.crops.filter(pick).map(card));
        return el('div', '', [el('h3', 'group', ['Para plantar agora, ' + (S.sky.season ? 'no ' : 'na ') + SEASONS[S.sky.season]]), list(now),
            el('h3', 'group', ['Em outras estações']), list((c) => !now(c)),
            el('p', 'chint', ['As sementes aparecem no capim alto, para quem já sabe plantar, ou nas trocas do clã. O tempo só conta com a terra molhada.'])]);
    }

    // --- Making things ---
    const PLACE = ['Com as mãos', 'Perto do fogo', 'No forno de barro', 'Na fornalha', 'Na mesa de escrita', 'No moinho', 'Na prensa', 'Com uma geladeira ligada', 'Com um micro-ondas ligado', 'Com uma cozinha robótica ligada'];
    function craftTab() {
        const near = S.stations(), kids = [], can = W.recipes.filter((r) => S.know.known.has(r.know)).map((r) => r.out.item);
        const { bar, fits } = sift(menu, S.know.known.has(45) ? [...can, W.bookBase + 1] : can, render);
        menu.sieve.replaceChildren(...bar);
        nearNow = [...near].sort().join();
        const card = (r) => {
            const can = near.has(r.at || 0) && r.in.every((i) => has(i.item) >= i.count);
            const b = button('main', ['Criar'], () => on.ask('craft', { rid: r.id }));
            b.disabled = !can;
            return el('div', 'recipe' + (can ? '' : ' no'), [itemIcon(r.out.item),
                el('div', 'grow', [el('b', '', [itemName(r.out.item) + (r.out.count > 1 ? ' ×' + r.out.count : '')]), el('div', 'needs', r.in.map((i) => counted(i, has(i.item))))]), b]);
        };
        // What can be made here comes first.
        for (const at of PLACE.map((_, i) => i).sort((a, b) => (b === bench) - (a === bench) || near.has(b) - near.has(a) || a - b)) {
            const list = W.recipes.filter((r) => (r.at || 0) === at && S.know.known.has(r.know) && fits(r.out.item)), books = S.know.known.has(45) && fits(W.bookBase + 1) && (at === 4 || at === 6 && S.know.known.has(80));
            if (!list.length && !books) continue;
            kids.push(el('h3', 'group' + (near.has(at) ? '' : ' far'), [PLACE[at] + (near.has(at) ? '' : ' (chegue perto)')]));
            if (list.length) kids.push(el('div', 'recipes', list.map(card)));
            if (books) kids.push(writing(near.has(at), at === 6));
        }
        if (!kids.length) kids.push(el('p', 'chint empty', ['Você ainda não sabe fazer nada. Junte pedras, sílex, galhos e fibras: as ideias vêm de mexer com as coisas.']));
        else if (nextIdeas().length) kids.push(el('p', 'chint', ['Aprenda mais para fazer mais coisas. Aperte K para ver os saberes.']));
        return el('div', '', kids);
    }
    // writing lists what the player could put in a book, or print.
    function writing(near, press) {
        const cost = press ? W.printCost : W.bookCost, can = near && cost.every((i) => has(i.item) >= i.count);
        const list = W.tree.filter((k) => S.know.known.has(k.id)).sort((a, b) => !!b.book - !!a.book || b.id - a.id).map((k) => {
            const b = button('main', [press ? 'Imprimir' : 'Escrever'], () => on.ask('write', { know: k.id, n: press ? 1 : 0 }));
            b.disabled = !can;
            return el('div', 'recipe' + (can ? '' : ' no'), [itemIcon(W.bookBase + k.id), el('div', 'grow', [el('b', '', [k.name]), el('p', 'small', [k.book ? 'Só se aprende por livro' : 'Também se ensina falando'])]), b]);
        });
        return el('div', '', [el('div', 'needs wide', [press ? W.printCopies + ' livros usam' : 'Cada livro usa', ...cost.map((i) => counted(i, has(i.item)))]), el('div', 'recipes', list)]);
    }

    // --- Knowledge ---
    function knowTab() {
        const card = (k) => {
            const known = S.know.known.has(k.id), lack = lacks(k), kids = [el('b', '', [k.name + (k.book && !known ? ' (livro)' : '')]), el('p', 'small', [k.text])];
            if (known) kids.push(el('p', 'ok', ['Você sabe']));
            else if (lack.length) kids.push(el('p', 'lack', ['Antes: ' + lack.map(knowName).join(', ')]));
            else if (k.from) kids.push(el('p', 'small', ['Só ' + (k.from === 1 ? 'o povo das montanhas' : 'o povo da grande floresta') + ' conhece isto. Procure um livro.']));
            else for (const p of k.practice) { const have = Math.min(p.n, S.know.did[p.key] || 0); kids.push(meter('xp', have, p.n, p.text + ': ' + have + ' de ' + p.n)); }
            return el('div', 'recipe know' + (known ? ' known' : lack.length ? ' no' : ' next'), [knowIcon(k.id), el('div', 'grow', kids)]);
        };
        const kids = [el('p', 'chint', ['Cada saber vem depois de outros. Pratique para descobrir por conta própria, aprenda com alguém ou, se for complexo, estude um livro.']),
            el('div', 'recipe know tongue', [itemIcon(S.side ? 208 : 209), el('div', 'grow', [el('b', '', ['Língua do ' + (S.side ? 'Oeste' : 'Leste')]), meter('xp', Math.floor(S.know.tongue), 100, S.know.tongue >= 100 ? 'Você é fluente' : 'Você entende ' + Math.floor(S.know.tongue) + '%. Com 50% já dá para ensinar e aprender com eles')])])];
        W.eras.forEach((name, era) => {
            const list = W.tree.filter((k) => k.era === era);
            if (!list.length) return;
            const n = list.filter((k) => S.know.known.has(k.id)).length;
            kids.push(el('h3', 'group', [name, el('small', '', [' ' + n + ' de ' + list.length])]), el('div', 'recipes', list.map(card)));
        });
        return el('div', '', kids);
    }

    // --- Map ---
    const LAND = { p: '#94ab6d', f: '#5d7f4d', q: '#a29d92', m: '#7f7a78', s: '#e6ebeb', w: '#5d6b4c', g: '#3d6242', b: '#dccb9e', i: '#c3dde6', a: '#6fa6b3', d: '#3f6f8c' };
    // What only shows up close: see surveyLetters on the server.
    const CLOSE = Object.assign({}, LAND, { r: '#b08a5e', t: '#46703f', o: '#8b868c', u: '#86a55c', h: '#a5694a', k: '#7c5a45', e: '#c98a4a', c: '#8a6242', n: '#3a3038', l: '#2c2733', f: '#e8873a', x: '#6d6470', y: '#57545f' });
    const ZOOMS = [1, 2, 4, 8, 16, 24], NEAR = 4; // from NEAR on, tile by tile
    let mapCanvas = null, mapAt = 0, land = null, landVersion = -1;
    // view: how close, and the tile in the middle. base is the land as last painted.
    const view = { z: 1, x: 0, y: 0 }, base = document.createElement('canvas');
    let baseKey = '', closeCount = 0;
    const close = new Map(); // chunk -> { at, img, cells }, as the server told
    // Other worlds have maps of their own. world is the one on show; aim, the
    // last place picked, on any of them.
    let world = 0, worldFor = -1, aim = null;
    const RUINS = ['', 'Memória', 'Luz', 'Palavra', 'Peso', 'Círculo do Silêncio', 'Jardim do Guardião', 'Grande Templo'];
    const boxOf = () => (world && S.realms.get(world)) || { x: 0, y: 0, w: S.map.w, h: S.map.h };
    const pxPerTile = () => (world ? mapCanvas.height / boxOf().h : mapCanvas.width / S.map.w) * view.z;
    const surface = (p) => S.above([p.x, p.y]);

    function clampView() {
        const b = boxOf(), k = pxPerTile(), fit = (v, from, size, half) => (half * 2 >= size ? from + size / 2 : Math.max(from + half, Math.min(from + size - half, v)));
        view.x = fit(view.x, b.x, b.w, mapCanvas.width / k / 2); view.y = fit(view.y, b.y, b.h, mapCanvas.height / k / 2);
        mapAt = 0;
    }
    // zoomTo changes how close the map is, keeping a tile in its place.
    function zoomTo(z, tx = view.x, ty = view.y) {
        z = Math.max(1, Math.min(ZOOMS[ZOOMS.length - 1], z));
        const k = view.z / z;
        view.x = tx + (view.x - tx) * k; view.y = ty + (view.y - ty) * k; view.z = z;
        clampView();
    }
    const zoomStep = (d, tx, ty) => { const i = ZOOMS.indexOf(view.z); zoomTo(ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, i + d))], tx, ty); };
    // pickSpot marks a place; when it is in this world, the arrow goes there.
    function pickSpot(tx, ty) {
        aim = { world, tx: Math.floor(tx), ty: Math.floor(ty) };
        if (world === S.realm) on.goTo([tx * 32, ty * 32]);
        mapAt = 0;
    }
    // The + button goes from the whole world to where one is.
    const closer = () => { if (view.z === 1 && world === S.realm) { const [x, y] = surface(S.me); view.x = x / 32; view.y = y / 32; } zoomStep(1); };
    function toWorld(n) { world = n; view.z = 1; aim = null; if (tab === 'map') { render(); if (!n && !S.realm) centerOnMe(); } }
    // showRealm answers a request for the map of another world.
    function showRealm(n) { if (tab === 'map' && world !== n) toWorld(n); else mapAt = 0; }
    function centerOnMe() { if (world !== S.realm) toWorld(S.realm); const [x, y] = surface(S.me); view.x = x / 32; view.y = y / 32; if (view.z < NEAR) view.z = 8; clampView(); }
    // mapKey: what the keys do while the map is open. When it has the focus the
    // arrows move it, under a cross in the middle. Reports whether it used one.
    const crossOn = () => document.activeElement === mapCanvas;
    function mapKey(key, step) {
        if (tab !== 'map') return false;
        if (key === '+' || key === '=') zoomStep(1);
        else if (key === '-' || key === '_') zoomStep(-1);
        else if (key === 'c') centerOnMe();
        else if (!crossOn()) return false;
        else if (key === 'escape') menu.body.querySelector('.maptools button').focus();
        else if (step) {
            const { x, y } = view, d = 60 / pxPerTile();
            view.x += step[0] * d; view.y += step[1] * d; clampView();
            if (view.x === x && view.y === y) return false; // at the edge: on to the buttons
        }
        else if (key === 'enter' || key === ' ' || key === 'e') pickSpot(view.x, view.y);
        else return false;
        mapAt = 0;
        return true;
    }
    function survey(msg) {
        for (const { i, cells } of msg.chunks || []) {
            const old = close.get(i);
            if (old && old.cells === cells) { old.at = performance.now(); continue; }
            const n = S.map.chunk, img = document.createElement('canvas');
            img.width = img.height = n;
            const c = img.getContext('2d');
            for (let j = 0; j < cells.length; j++) { c.fillStyle = CLOSE[cells[j]] || LAND.p; c.fillRect(j % n, Math.floor(j / n), 1, 1); }
            close.set(i, { at: performance.now(), img, cells });
            closeCount++;
        }
        mapAt = 0;
    }

    function mapTab() {
        mapCanvas = el('canvas', 'map');
        mapCanvas.width = 1536; mapCanvas.height = 768; mapCanvas.tabIndex = 0;
        const tileAt = (e) => { const r = mapCanvas.getBoundingClientRect(), k = pxPerTile(); return [view.x + ((e.clientX - r.left) / r.width - 0.5) * mapCanvas.width / k, view.y + ((e.clientY - r.top) / r.height - 0.5) * mapCanvas.height / k]; };
        let drag = null;
        mapCanvas.onpointerdown = (e) => { if (e.button) return; e.preventDefault(); drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, far: false }; mapCanvas.setPointerCapture(e.pointerId); };
        mapCanvas.onpointermove = (e) => {
            if (!drag) return;
            const dx = e.clientX - drag.x, dy = e.clientY - drag.y, k = mapCanvas.width / mapCanvas.getBoundingClientRect().width / pxPerTile();
            if (Math.hypot(dx, dy) > 5) drag.far = true;
            if (drag.far) { mapCanvas.classList.add('drag'); view.x = drag.vx - dx * k; view.y = drag.vy - dy * k; clampView(); }
        };
        mapCanvas.onpointerup = (e) => {
            mapCanvas.classList.remove('drag');
            if (drag && !drag.far) { pickSpot(...tileAt(e)); }
            drag = null;
        };
        mapCanvas.onpointercancel = () => { drag = null; mapCanvas.classList.remove('drag'); };
        mapCanvas.onwheel = (e) => { e.preventDefault(); if (e.deltaY) zoomStep(e.deltaY < 0 ? 1 : -1, ...tileAt(e)); };
        if (worldFor !== S.realm || world && !S.realms.has(world)) { worldFor = world = S.realm; view.z = 1; aim = null; }
        clampView();
        const leap = () => {
            const to = aim && aim.world === world ? [aim.tx, aim.ty] : S.guide && world === S.realm ? [Math.floor(S.guide[0] / 32), Math.floor(S.guide[1] / 32)] : null;
            if (to) on.blink(to[0], to[1]); else toast('Para onde?', 'Marque um lugar no mapa antes', 914);
        };
        const jumpTo = S.light ? [button('main leap', ['Ir para lá agora'], leap)] : [];
        const others = [0, 1, 2, 3, 4].filter((n) => !n || S.realms.has(n) || S.light && (n === 1 || (S.light.portals || []).some((p) => p.realm === n)));
        const worlds = others.length < 2 ? [] : [el('div', 'worlds', others.map((n) => {
            const b = button('tab' + (n === world ? ' on' : ''), [['Terra', 'Lua', 'Abismo', 'Coração da Terra', 'Jardim das Estrelas'][n]], () => { if (n && !(S.realms.get(n) || {}).cells) on.realm(n); else { if (n) on.realm(n); toWorld(n); } });
            b.setAttribute('aria-pressed', String(n === world));
            return b;
        }))];
        const camp = S.map.camps[S.side], go = (label, spot) => button('main', [label], () => { on.goTo(spot); closeMenu(); });
        const ways = [go('Ir ao acampamento', [(camp[0] + 0.5) * 32, (camp[1] + 2.5) * 32])];
        if (S.home) ways.push(go('Ir para casa', S.home));
        if (S.left) ways.push(go('Buscar minha trouxa', S.left));
        const mines = S.map.mines.filter((m) => S.name && m.owner === S.name);
        mines.forEach((m, i) => ways.push(go('Ir à minha mina' + (mines.length > 1 ? ' ' + (i + 1) : ''), [(m.tx + 0.5) * 32, (m.ty + 1.5) * 32])));
        if (has(232)) ways.push(button('main', ['Voar de drone até a seta'], () => { if (S.guide) { on.fly(S.guide); closeMenu(); } else toast('Para onde?', 'Marque um lugar no mapa antes', 232); }));
        for (const id of S.map.heard) {
            const p = S.map.places[id];
            if (p.side === S.here) ways.push(go(p.kind === 3 ? 'Ir ao covil do dragão' : 'Ir à aldeia dos ' + folkName(p), [(p.tx + 0.5) * 32, (p.ty + 2.5) * 32]));
        }
        if (S.guide) ways.push(button('main second', ['Tirar a seta'], () => { on.goTo(null); mapAt = 0; }));
        const key = (color, text) => { const i = el('i'); i.style.background = color; return el('span', '', [i, text]); };
        const tool = (label, title, act) => { const b = button('main second', [label], act); b.title = title; return b; };
        if (world) {
            const marks = boxOf().marks || [], here = world === S.realm;
            const list = here ? marks.map((q) => go('Ir: ' + (q.kind === 20 ? 'campo de pouso' : q.kind === 21 ? 'tábua de pedra' : q.kind === 22 ? 'portal' : RUINS[q.kind]), [(q.tx + 0.5) * 32, (q.ty + (q.kind < 8 ? 0.5 : 1.5)) * 32])) : [];
            return el('div', 'mapbox', [...worlds, el('div', 'maptools', [tool('−', 'Afastar', () => zoomStep(-1)), tool('+', 'Aproximar', closer), tool('Onde estou', 'Aproximar de você', centerOnMe), tool('Mundo inteiro', 'Ver tudo', () => zoomTo(1)), ...jumpTo,
                el('span', 'chint', [here || S.light ? 'Roda do mouse ou + e − aproximam. Clique para marcar um lugar.' : 'Roda do mouse ou + e − aproximam.'])]),
            mapCanvas, el('div', 'legend', [...list, ...(here && S.guide ? [button('main second', ['Tirar a seta'], () => { on.goTo(null); mapAt = 0; })] : [])]),
                el('div', 'legend', [key('#e23f35', 'Você'), key('#3f7fd0', 'Outros jogadores'), ...(world === 1 ? [key('#8f86ac', 'Ruína'), key('#ffd98a', 'Ruína resolvida'), key('#e0913c', 'Campo de pouso')] : [key('#8fe6ff', 'Portal')]), key('#ffcf4d', 'Para onde ir')])]);
        }
        return el('div', 'mapbox', [...worlds, el('div', 'maptools', [tool('−', 'Afastar', () => zoomStep(-1)), tool('+', 'Aproximar', closer), tool('Onde estou', 'Aproximar de você', centerOnMe), tool('Mundo inteiro', 'Ver tudo', () => zoomTo(1)), ...jumpTo,
            el('span', 'chint', ['Roda do mouse ou + e − aproximam. Arraste para mover, clique para marcar.'])]),
        mapCanvas, el('div', 'legend', [...(S.realm ? [] : ways), el('span', 'chint', ['O mapa clareia por onde você passa.'])]),
            el('div', 'legend', [key('#e23f35', 'Você'), key('#3f7fd0', 'Outros jogadores'), key('#e8873a', 'Fogueiras dos clãs'), key('#7fdc5a', 'Sua casa'), key('#c9826b', 'Outras casas'), key('#d9a441', 'Negócios'), ...(S.map.mines.length ? [key('#3a3038', 'Minas')] : []), ...(S.map.heard.length ? [key('#8a5fc0', 'Outros povos')] : []), key('#ffcf4d', 'Para onde ir')])]);
    }
    const seenAt = (tx, ty) => { const m = S.map, i = Math.floor(ty / m.chunk) * m.cw + Math.floor(tx / m.chunk); return !!(m.seen[i >> 3] & (1 << (i & 7))); };

    // askClose asks for the chunks in view that aren't known, or not lately.
    let askedAt = 0;
    function askClose(x0, y0, x1, y1) {
        const now = performance.now(), m = S.map, want = [];
        if (now - askedAt < 250) return;
        for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
            const i = cy * m.cw + cx, c = close.get(i);
            if (seenAt(cx * m.chunk, cy * m.chunk) && (!c || now - c.at > 20000)) want.push([(c ? 1e6 : 0) + Math.hypot((cx + 0.5) * m.chunk - view.x, (cy + 0.5) * m.chunk - view.y), i]);
        }
        if (!want.length) return;
        askedAt = now;
        on.ask('survey', { list: want.sort((a, b) => a[0] - b[0]).slice(0, 24).map((w) => w[1]) });
    }
    // paintClose draws a chunk with a shape for each thing on it.
    function paintClose(c, cells, x, y, k) {
        const n = S.map.chunk, dot = (px, py, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(px, py, r, 0, 7); c.fill(); };
        for (let j = 0; j < cells.length; j++) {
            const t = cells[j], px = x + (j % n + 0.5) * k, py = y + (Math.floor(j / n) + 0.5) * k;
            if (t === 't') { dot(px, py + k * 0.12, k * 0.62, '#2f5232'); dot(px - k * 0.1, py - k * 0.08, k * 0.44, '#5d8c4c'); }
            else if (t === 'o') { dot(px, py, k * 0.5, '#6d6870'); dot(px - k * 0.1, py - k * 0.12, k * 0.32, '#aaa5a8'); }
            else if (t === 'e') { dot(px, py, k * 0.5, '#6d6870'); dot(px, py, k * 0.26, '#f0b04c'); }
            else if (t === 'u') dot(px, py, k * 0.3, '#6f9148');
            else if (t === 'n') { dot(px, py, k * 0.7, '#6b4b36'); dot(px, py + k * 0.1, k * 0.46, '#1d1820'); }
            else if (t === 'f') { dot(px, py, k * 0.7, 'rgba(255,190,80,0.6)'); dot(px, py, k * 0.4, '#e8602c'); }
            else if (t === 'x') { c.fillStyle = '#c9c2c6'; c.fillRect(px - k * 0.5, py - k * 0.12, k, k * 0.24); }
        }
    }
    const BARE = { t: 'g', o: 'q', e: 'q', u: 'p', n: 'q', f: 'r', x: 'r' }; // what is under each of those
    function paintLand(x0, y0, k) {
        const m = S.map, c = base.getContext('2d'), W = base.width, H = base.height, n = m.chunk;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.fillStyle = '#cdbd97'; c.fillRect(0, 0, W, H);
        c.fillStyle = 'rgba(120,94,60,0.16)';
        for (let i = 0; i < 420; i++) c.fillRect(Art.hash(i, 1, 3) * W, Art.hash(i, 2, 3) * H, 26 * Art.hash(i, 3, 3), 1.4);
        c.imageSmoothingEnabled = true;
        c.drawImage(land, -x0 * k, -y0 * k, m.w * k, m.h * k);
        if (view.z < NEAR) return;
        const cx0 = Math.max(0, Math.floor(x0 / n)), cy0 = Math.max(0, Math.floor(y0 / n)), cx1 = Math.min(m.cw - 1, Math.floor((x0 + W / k) / n)), cy1 = Math.min(m.h / n - 1, Math.floor((y0 + H / k) / n));
        c.imageSmoothingEnabled = false;
        for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
            const q = close.get(cy * m.cw + cx);
            if (!q) continue;
            const x = (cx * n - x0) * k, y = (cy * n - y0) * k;
            if (k < 4) { c.drawImage(q.img, x, y, n * k, n * k); continue; }
            if (!q.ground) {
                q.ground = document.createElement('canvas'); q.ground.width = q.ground.height = n;
                const g = q.ground.getContext('2d');
                for (let j = 0; j < q.cells.length; j++) { g.fillStyle = CLOSE[BARE[q.cells[j]] || q.cells[j]] || LAND.p; g.fillRect(j % n, Math.floor(j / n), 1, 1); }
            }
            c.drawImage(q.ground, x, y, n * k, n * k);
        }
        if (k >= 4) for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) { const q = close.get(cy * m.cw + cx); if (q) paintClose(c, q.cells, (cx * n - x0) * k, (cy * n - y0) * k, k); }
    }

    // paintWorld draws the map of another world from its letters.
    const SOIL = { 1: { ' ': '#0c0d20', '.': '#b5b3c2', ',': '#85829a', o: '#77748a', c: '#9fe0f8', }, 2: { ' ': '#0c0d20', '.': '#3c7489', o: '#e07a94', '#': '#122a3a' },
        3: { ' ': '#0c0d20', '.': '#74424a', m: '#f0742c', '#': '#26131a' }, 4: { ' ': '#0c0d20', '.': '#554e92', o: '#8f9cf0' } };
    const soils = new Map();
    function paintWorld() {
        const b = boxOf(), c = mapCanvas.getContext('2d'), k = pxPerTile(), W = mapCanvas.width, H = mapCanvas.height, sx = (tx) => (tx - view.x) * k + W / 2, sy = (ty) => (ty - view.y) * k + H / 2;
        if (b.cells && !soils.has(world)) {
            // Soft round shapes, one kind over the other. What stands there is
            // not on the map: finding it is up to each person.
            const q = b.w > 120 ? 8 : 12, img = document.createElement('canvas'), pal = SOIL[world]; img.width = b.w * q; img.height = b.h * q;
            const g = img.getContext('2d'), each = (want, r, color) => { g.fillStyle = color; g.beginPath(); for (let i = 0; i < b.cells.length; i++) if (want(b.cells[i])) { const x = (i % b.w + 0.5) * q, y = (Math.floor(i / b.w) + 0.5) * q, s = r * q * (0.9 + 0.2 * Art.hash(i, 3, 72)); g.moveTo(x + s, y); g.arc(x, y, s, 0, 7); } g.fill(); };
            each((l) => l !== ' ', 1.25, 'rgba(255,255,255,0.12)'); each((l) => l !== ' ', 0.95, pal['.']);
            for (const l of ',m') if (pal[l]) each((v) => v === l, 0.85, pal[l]);
            if (pal['#']) each((l) => l === '#', 0.8, pal['#']);
            each((l) => l === 'o', 0.52, pal.o); if (pal.c) { each((l) => l === 'c', 0.6, 'rgba(159,224,248,0.35)'); each((l) => l === 'c', 0.32, pal.c); }
            soils.set(world, img);
        }
        c.fillStyle = '#0c0d20'; c.fillRect(0, 0, W, H);
        if (soils.has(world)) c.drawImage(soils.get(world), sx(b.x), sy(b.y), b.w * k, b.h * k);
        c.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 160; i++) { const x = Art.hash(i, 1, 71) * W, y = Art.hash(i, 2, 71) * H, tx = Math.floor((x - W / 2) / k + view.x) - b.x, ty = Math.floor((y - H / 2) / k + view.y) - b.y; if (tx < 0 || ty < 0 || tx >= b.w || ty >= b.h || (b.cells || '')[ty * b.w + tx] === ' ') c.fillRect(x, y, 2.4, 2.4); }
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
        const text = (t, x, y, size) => { c.font = '700 ' + size + 'px "Noto Serif", Georgia, serif'; c.lineWidth = 6; c.strokeStyle = 'rgba(12,13,32,0.85)'; c.strokeText(t, x, y); c.fillStyle = '#fff6e4'; c.fillText(t, x, y); };
        const dot = (tx, ty, r, color) => { c.beginPath(); c.arc(sx(tx), sy(ty), r, 0, 7); c.fillStyle = color; c.fill(); c.strokeStyle = '#fffaf0'; c.lineWidth = 3; c.stroke(); };
        for (const q of b.marks || []) {
            const [color, name] = q.kind === 20 ? ['#e0913c', 'Campo de pouso'] : q.kind === 21 ? ['#c9c2d8', 'Tábua'] : q.kind === 22 ? ['#8fe6ff', 'Portal'] : [q.done ? '#ffd98a' : '#8f86ac', RUINS[q.kind]];
            dot(q.tx + 0.5, q.ty + 0.5, q.kind > 20 ? 8 : 11, color); text(name, sx(q.tx + 0.5), sy(q.ty + 0.5) + 30, 24);
        }
        const inside = (p) => p.x / 32 >= b.x && p.x / 32 < b.x + b.w && p.y / 32 >= b.y && p.y / 32 < b.y + b.h;
        for (const o of S.others.values()) if (inside(o)) { dot(o.x / 32, o.y / 32, 8, '#3f7fd0'); text(o.name, sx(o.x / 32), sy(o.y / 32) - 26, 22); }
        if (world === S.realm && S.guide && inside({ x: S.guide[0], y: S.guide[1] })) dot(S.guide[0] / 32, S.guide[1] / 32, 10, '#ffcf4d');
        else if (aim && aim.world === world) dot(aim.tx + 0.5, aim.ty + 0.5, 10, '#ffcf4d');
        if (inside(S.me)) dot(S.me.x / 32, S.me.y / 32, 11, '#e23f35');
        cross(c, W, H);
    }
    const cross = (c, W, H) => { if (crossOn()) { c.strokeStyle = world ? 'rgba(255,246,228,0.9)' : 'rgba(43,39,48,0.85)'; c.lineWidth = 4; c.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(W / 2 + a * 8, H / 2 + b * 8); c.lineTo(W / 2 + a * 26, H / 2 + b * 26); } c.stroke(); } };
    function paintMap() {
        if (world) { paintWorld(); return; }
        const m = S.map, c = mapCanvas.getContext('2d'), k = pxPerTile(), W = mapCanvas.width, H = mapCanvas.height, x0 = view.x - W / k / 2, y0 = view.y - H / k / 2;
        if (landVersion !== m.version) {
            landVersion = m.version;
            const n = m.w / m.cell;
            if (!land) { land = document.createElement('canvas'); land.width = n; land.height = m.h / m.cell; }
            const l = land.getContext('2d');
            l.clearRect(0, 0, n, land.height);
            for (let i = 0; i < m.cells.length; i++) {
                const x = i % n, y = Math.floor(i / n);
                if (seenAt(x * m.cell, y * m.cell)) { l.fillStyle = LAND[m.cells[i]] || LAND.p; l.fillRect(x, y, 1, 1); }
            }
        }
        if (view.z >= NEAR) askClose(Math.max(0, Math.floor(x0 / m.chunk)), Math.max(0, Math.floor(y0 / m.chunk)), Math.min(m.cw - 1, Math.floor((x0 + W / k) / m.chunk)), Math.min(m.h / m.chunk - 1, Math.floor((y0 + H / k) / m.chunk)));
        const key = [view.z, x0.toFixed(2), y0.toFixed(2), m.version, closeCount].join();
        if (key !== baseKey) { baseKey = key; base.width = W; base.height = H; paintLand(x0, y0, k); }
        c.drawImage(base, 0, 0);
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
        const sx = (tx) => (tx - x0) * k, sy = (ty) => (ty - y0) * k;
        const text = (t, x, y, size) => { c.font = '700 ' + size + 'px "Noto Serif", Georgia, serif'; c.lineWidth = 6; c.strokeStyle = 'rgba(255,250,235,0.9)'; c.strokeText(t, x, y); c.fillStyle = '#2b2730'; c.fillText(t, x, y); };
        const dot = (tx, ty, r, color) => { c.beginPath(); c.arc(sx(tx), sy(ty), r, 0, 7); c.fillStyle = color; c.fill(); c.strokeStyle = '#fffaf0'; c.lineWidth = 3; c.stroke(); };
        for (const b of m.builds.values()) {
            if (b.kind !== 1 || !seenAt(b.tx, b.ty)) continue;
            const mine = S.name && b.owner === S.name;
            dot(b.tx + b.w / 2, b.ty + b.h / 2, mine ? 11 : 7, mine ? '#7fdc5a' : '#c9826b');
            if (view.z >= NEAR) text(mine ? 'Sua casa' : b.owner, sx(b.tx + b.w / 2), sy(b.ty + b.h / 2) - 24, 19);
        }
        // The shops: a small sign each once they fit, and just a dot before that.
        for (const b of m.builds.values()) {
            const side = b.tx > m.w / 2 ? 1 : 0;
            if (b.kind !== 5 || !(b.done > 99) || side !== S.side && !seenAt(b.tx, b.ty)) continue;
            const x = sx(b.tx + b.w / 2), y = sy(b.ty + b.h / 2), mine = S.name && b.owner === S.name;
            if (view.z < NEAR) { dot(b.tx + b.w / 2, b.ty + b.h / 2, mine ? 8 : 5, mine ? '#7fdc5a' : '#d9a441'); continue; }
            c.beginPath(); c.arc(x, y, 20, 0, 7); c.fillStyle = b.level === 5 ? '#5f93ad' : '#fbf1d8'; c.fill(); c.strokeStyle = mine ? '#5fae3d' : '#6d4a30'; c.lineWidth = 4; c.stroke();
            c.lineCap = 'round'; Art.emblem(c, b.level, side, x, y, 1.35);
        }
        for (const b of m.mines) {
            const mine = S.name && b.owner === S.name;
            if (!mine && !seenAt(b.tx, b.ty)) continue;
            dot(b.tx + 0.5, b.ty + 0.5, mine ? 9 : 7, '#3a3038');
            if (view.z >= NEAR) text(mine ? 'Sua mina' : 'Mina de ' + b.owner, sx(b.tx + 0.5), sy(b.ty + 0.5) + 25, 18);
        }
        m.camps.forEach(([tx, ty], side) => {
            if (side !== S.side && !seenAt(tx, ty)) return;
            dot(tx, ty, 10, '#e8873a');
            text(side === S.side ? 'Seu clã' : 'Clã do ' + (side ? 'Leste' : 'Oeste'), sx(tx), sy(ty) - 26, 24);
        });
        for (const id of m.heard) {
            const p = m.places[id], x = sx(p.tx), y = sy(p.ty);
            if (p.kind === 3) { c.strokeStyle = '#fffaf0'; c.lineWidth = 9; const cross = () => { c.beginPath(); c.moveTo(x - 8, y - 8); c.lineTo(x + 8, y + 8); c.moveTo(x + 8, y - 8); c.lineTo(x - 8, y + 8); c.stroke(); }; cross(); c.strokeStyle = '#b3262c'; c.lineWidth = 4.5; cross(); text('Dragão', x, y + 24, 20); continue; }
            dot(p.tx, p.ty, 9, '#8a5fc0'); text(folkName(p)[0].toUpperCase() + folkName(p).slice(1), x, y - 24, 21);
        }
        const close = new Set([...S.others.values()].map((o) => o.name));
        for (const p of S.gps) if (!close.has(p.name)) { dot(p.x / 32, p.y / 32, 8, '#6fb0e8'); text(p.name, sx(p.x / 32), sy(p.y / 32) + 24, 18); }
        for (const o of S.others.values()) { const [x, y] = surface(o); dot(x / 32, y / 32, 8, '#3f7fd0'); text(o.name, sx(x / 32), sy(y / 32) + 24, 18); }
        if (S.guide) { const [x, y] = S.above(S.guide); dot(x / 32, y / 32, 10, '#ffcf4d'); }
        const [mx, my] = surface(S.me);
        dot(mx / 32, my / 32, 11, '#e23f35');
        if (view.z === 1) { text('Oeste', 90, 30, 26); text('Leste', W - 90, 30, 26); }
        if (aim && !aim.world && S.realm) dot(aim.tx + 0.5, aim.ty + 0.5, 10, '#ffcf4d'); // the arrow is for the world we are in
        cross(c, W, H);
    }

    function helpTab() {
        return el('div', 'help', HELP.map(([title, rows]) => el('section', '', [el('h3', '', [title]),
            ...rows.map(([k, d]) => el('p', '', [el('b', '', [k]), d]))])));
    }

    // =====================================================================
    // Windows about someone or something nearby. One at a time.
    // =====================================================================
    let popup = null; // {kind, root, body, render, data}
    function closePopup() {
        if (!popup) return;
        if (popup.kind === 'pause') stopCreator();
        popup.root.remove();
        popup = null;
        on.closed();
        if (document.activeElement) document.activeElement.blur();
    }
    // openPopup shows a window. build returns its children, again on refresh.
    function openPopup(kind, cls, data, build) {
        if (popup) popup.root.remove();
        const body = el('div', 'panel window ' + cls), root = el('div', 'overlay show', [body]);
        root.addEventListener('mousedown', (e) => { if (e.target === root) closePopup(); });
        popup = { kind, root, body, data, render() {
            // Every list stays where it was, unless another class was chosen.
            const lists = () => [body, ...body.querySelectorAll('.scroll, .clist, .gifts, .makes')], tops = lists().map((l) => l.scrollTop), same = popup.shown === popup.only, back = keepFocus(body);
            body.replaceChildren(...build(popup.data));
            popup.shown = popup.only;
            back();
            if (same) lists().forEach((l, i) => { l.scrollTop = tops[i] || 0; });
        } };
        popup.render();
        document.body.append(root);
    }
    const head = (title) => el('div', 'chead', [el('span', '', [title]), button('', ['Fechar'], closePopup)]);
    // deal: a row that gives something for something, with a button.
    function deal(give, want, label, act, left) {
        const b = button('main', [label], act), can = has(want.item) >= want.count && left !== 0;
        b.disabled = !can;
        return el('div', 'offer' + (can ? '' : ' no'), [itemIcon(give.item), el('div', 'grow', [el('b', '', [itemName(give.item) + (give.count > 1 ? ' ×' + give.count : '')]), ...(left === undefined ? [] : [el('p', 'small', [left ? 'Há para ' + left + (left > 1 ? ' trocas' : ' troca') : 'Acabou'])])]),
            el('span', 'for', ['por']), counted(want, has(want.item)), b]);
    }

    // --- Windows without a mouse ---
    const controls = (root) => [...root.querySelectorAll('button, input, select, canvas.map')].filter((b) => !b.disabled && b.offsetParent);
    // keepFocus remembers which control had the focus; what it returns gives it
    // back after the window is drawn again.
    function keepFocus(root) {
        const i = controls(root).indexOf(document.activeElement);
        return () => { const all = i < 0 ? [] : controls(root); if (all.length) all[Math.min(i, all.length - 1)].focus(); };
    }
    // move puts the focus on the closest control in a direction.
    function move(dx, dy) {
        const root = first || (popup && popup.root) || (tab && menu.root);
        if (!root) return;
        const all = controls(root), now = all.includes(document.activeElement) ? document.activeElement : root.querySelector('.tab.on');
        if (!now) { const start = all.find((b) => b.classList.contains('main')) || all.find((b) => !b.closest('.chead')) || all[0]; if (start) start.focus(); return; }
        const a = now.getBoundingClientRect(), gap = (a0, a1, b0, b1) => Math.max(0, b0 - a1, a0 - b1);
        let best = null, bestD = Infinity;
        for (const b of all) {
            const r = b.getBoundingClientRect(), ahead = dx ? (r.left + r.right - a.left - a.right) / 2 * dx : (r.top + r.bottom - a.top - a.bottom) / 2 * dy;
            if (b === now || ahead < 4) continue;
            const side = dx ? gap(a.top, a.bottom, r.top, r.bottom) : gap(a.left, a.right, r.left, r.right);
            const off = dx ? Math.abs(r.top + r.bottom - a.top - a.bottom) : Math.abs(r.left + r.right - a.left - a.right);
            const d = ahead + side * 4 + off * 0.1;
            if (d < bestD) { best = b; bestD = d; }
        }
        if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); }
    }

    // --- The pause menu ---
    function volume(which, name) {
        const r = el('input'); r.type = 'range'; r.min = 0; r.max = 150; r.step = 10; r.value = Math.round(Sound.vol[which] * 100); r.setAttribute('aria-label', 'Volume: ' + name);
        r.oninput = () => Sound.setVolume(which, r.value / 100); r.onchange = () => Sound.play(which === 'fx' ? 'blade' : 'learn');
        return el('label', 'volume', [name, r]);
    }
    // versionLine tells the version, and what to do if the page or the server was
    // left behind by an update.
    function versionLine() {
        const old = W.version !== VERSION;
        return el('p', 'version' + (old ? ' old' : ''), [old ? 'Esta página é a Eras v' + VERSION + ', e o servidor é a v' + W.version + '. Recarregue a página. Se continuar, feche e abra o servidor.' : 'Eras v' + VERSION]);
    }
    function showPause() {
        openPopup('pause', 'pausebox', { view: '' }, (m) => {
            const go = (view) => () => { m.view = view; stopCreator(); popup.root.firstChild.classList.toggle('menu', !!view); popup.render(); };
            if (m.view === 'help') return [el('div', 'chead', [el('span', '', ['Controles e ajuda']), button('', ['Voltar'], go(''))]), el('div', 'body', [helpTab()])];
            if (m.view === 'look') {
                stopCreator();
                creator = buildCreator(S.look, 'Salvar', (code) => { on.look(code); go('')(); });
                return [el('div', 'chead', [el('span', '', ['Personagem']), button('', ['Voltar'], go(''))]), el('div', 'body', [creator.root])];
            }
            return [el('h2', '', ['Pausa']), el('p', 'chint', ['Você está fora do mundo: as feras não veem você e nada machuca. Para os outros, o tempo continua.']),
                button('main big', ['Continuar'], closePopup), button('main second', ['Controles e ajuda'], go('help')), button('main second', ['Mudar o personagem'], go('look')),
                button('main second', [on.soundOn() ? 'Som: ligado' : 'Som: desligado'], () => { on.sound(); popup.render(); }), ...(on.soundOn() ? [volume('fx', 'Sons'), volume('air', 'Ambiente')] : []), button('main quit', ['Sair do jogo'], on.leave), versionLine()];
        });
        popup.root.classList.add('light');
        popup.root.querySelector('.main').focus();
    }
    // pauseBack goes back to the first page. Reports whether it was elsewhere.
    function pauseBack() {
        if (!popup || popup.kind !== 'pause' || !popup.data.view) return false;
        popup.data.view = '';
        stopCreator();
        popup.root.firstChild.classList.remove('menu');
        popup.render();
        return true;
    }

    // --- Talking to the clan ---
    // tongueRow says how much is understood, and offers a class.
    function tongueRow(m) {
        const t = m.tongue, kids = [itemIcon(t.side ? 209 : 208), el('div', 'grow', [meter('xp', t.knows, 100, 'Língua do ' + (t.side ? 'Leste' : 'Oeste') + ': você entende ' + t.knows + '%'),
            el('p', 'small', [t.explains ? 'Já dá para ensinar e aprender com eles.' : 'Para trocar, basta apontar. Para ensinar e aprender, é preciso entender metade.'])])];
        if (t.class) {
            const b = button('main', [t.done ? 'Amanhã tem mais' : 'Aula de hoje'], () => on.ask('class', { npc: m.npc }));
            b.disabled = t.done || has(t.class.item) < t.class.count;
            kids.push(counted(t.class, has(t.class.item)), b);
        }
        return el('div', 'offer tongue', kids);
    }
    function showTalk(m, npc) {
        openPopup('talk', 'talkbox', m, (m) => {
            const rows = [];
            for (const l of m.learn || []) {
                const k = knowOf(l.know), ok = l.ready && !l.book && has(l.price.item) >= l.price.count, lack = lacks(k);
                const b = button('main', ['Aprender'], () => on.ask('lesson', { npc: m.npc, know: l.know }));
                b.disabled = !ok;
                rows.push(['learn', el('div', 'offer' + (ok ? '' : ' no'), [knowIcon(l.know), el('div', 'grow', [el('b', '', [k.name]), el('p', 'small', [l.book ? 'Só com um livro' : lack.length ? 'Antes: ' + lack.map(knowName).join(', ') : k.text])]),
                    ...(l.book || lack.length ? [] : [counted(l.price, has(l.price.item))]), b])]);
            }
            for (const l of m.tell || []) {
                const k = knowOf(l.know), book = !l.book || has(W.bookBase + l.know) > 0, ok = l.ready && book;
                const b = button('main', ['Ensinar'], () => on.ask('tell', { npc: m.npc, know: l.know }));
                b.disabled = !ok;
                rows.push(['tell', el('div', 'offer' + (ok ? '' : ' no'), [knowIcon(l.know), el('div', 'grow', [el('b', '', [k.name]), el('p', 'small', [!l.ready ? 'O clã ainda não entenderia' : !book ? 'Traga um livro sobre isto' : 'O clã aprende, cresce e agradece com um presente'])]), b])]);
            }
            (m.swaps || []).forEach((s, i) => rows.push(['swap', deal(s.give, s.want, 'Trocar', () => on.ask('swap', { npc: m.npc, n: i, item: s.give.item }))]));
            if (/escri/i.test(m.role)) for (const [id] of bagItems()) if (id > W.bookBase) {
                rows.push(['book', el('div', 'offer', [itemIcon(id), el('div', 'grow', [el('b', '', [itemName(id)])]), counted({ item: 119, count: 2 }), button('main', ['Entregar'], () => on.ask('sell_book', { npc: m.npc, item: id }))])]);
            }
            const TITLE = { learn: 'O que o clã pode ensinar', tell: 'O que você pode ensinar ao clã', swap: 'Trocas', book: 'Deixar livros na estante' };
            const list = [];
            for (const kind of ['learn', 'tell', 'swap', 'book']) {
                const mine = rows.filter((r) => r[0] === kind).map((r) => r[1]);
                if (mine.length) list.push(el('h3', 'group', [TITLE[kind]]), ...mine);
            }
            return [el('div', 'talkhead', [person(Art.folkLook(npc ? npc.side : 0, npc ? npc.role : 0, m.era, npc ? npc.nth : 0), 'head', 300), el('div', 'grow', [el('div', 'chead', [el('span', '', [m.name, el('small', '', [m.role])]), button('', ['Fechar'], closePopup)]), el('p', 'dlgline', [m.says])])]),
                ...(m.tongue ? [tongueRow(m)] : []),
                ...(list.length ? [el('div', 'scroll', list)] : [])];
        });
    }

    // --- Teaching and giving to another player ---
    function showMeet(m, other) {
        openPopup('meet', 'talkbox', m, (m) => {
            const who = m.name || 'visitante';
            const teach = (m.teach || []).slice().sort((a, b) => !!b.ready - !!a.ready).map((t) => {
                const k = knowOf(t.know), ok = t.ready && !t.book && !m.apart, b = button('main', ['Ensinar'], () => on.ask('teach', { to: m.id, know: t.know }));
                b.disabled = !ok;
                return el('div', 'offer' + (ok ? '' : ' no'), [knowIcon(t.know), el('div', 'grow', [el('b', '', [k.name]), el('p', 'small', [t.book ? 'Só com um livro' : t.ready ? k.text : 'Ainda falta aprender o que vem antes: ' + k.needs.map(knowName).join(', ')])]), b]);
            });
            const heal = S.light ? [button('main', ['Curar'], () => on.ask('heal', { to: m.id }))] : [];
            const all = bagItems(), { bar, fits } = sift(popup, all.map(([id]) => id), popup.render);
            const give = all.filter(([id]) => fits(id)).map(([id, n]) => button('slot', [itemIcon(id), el('em', '', [String(n)])], (e) => on.ask('give', { to: m.id, item: id, n: e.shiftKey !== giveAll ? n : 1 }), 'Dar ' + itemName(id)));
            return [el('div', 'talkhead', [person(other.light && other.form > 110 ? Art.formLook(other.form, other.look) : Art.dressed(other.look || '000000000', other.wear || 0, other.side || 0), 'head', 300), el('div', 'grow', [el('div', 'chead', [el('span', '', [who, el('small', '', [W.eras[m.era] || ''])]), button('', ['Fechar'], closePopup)]),
                el('p', 'dlgline', [m.apart ? 'Vocês não falam a mesma língua. Dá para dar coisas; para ensinar, um dos dois precisa entender metade da língua do outro.' : teach.length ? 'O que você quer ensinar ou dar?' : who + ' já sabe tudo o que você sabe.']), ...heal])]),
            el('div', 'scroll', [...(teach.length ? [el('h3', 'group', ['Ensinar']), ...teach] : []),
                el('h3', 'group', ['Dar']), ...bar, give.length ? el('div', 'gifts', give) : el('p', 'chint', [all.length ? 'Você não tem mais nada desta classe.' : 'Sua bolsa está vazia.']), howMany('Dar', giveAll, (v) => { giveAll = v; })])];
        });
    }

    // --- The player's home ---
    function showHome(m, side) {
        let sure = false;
        openPopup('home', 'homebox', m, (m) => {
            const lack = m.know && !S.know.known.has(m.know), own = (i) => has(i.item) + ((m.chest || []).find((x) => x.item === i.item) || { count: 0 }).count, ready = m.next && !lack && m.cost.every((i) => own(i) >= i.count);
            const pic = el('canvas', 'homepic'); pic.width = 720; pic.height = 420;
            const c = pic.getContext('2d'); c.lineCap = c.lineJoin = 'round';
            c.fillStyle = '#8fa86a'; c.fillRect(0, 0, 720, 420);
            const SIZE = [[3, 3], [5, 5], [7, 6], [9, 7], [9, 8], [11, 10], [11, 10], [11, 10], [11, 10], [11, 10], [11, 10], [11, 10]], show = (lv, x, k, alpha) => { c.save(); c.globalAlpha = alpha; c.translate(x, 390); c.scale(k, k); Art.home(c, lv, SIZE[lv - 1][0], SIZE[lv - 1][1], 1, side, false); c.restore(); };
            const k = m.level + (m.next ? 1 : 0) > 7 ? 0.82 : m.level + (m.next ? 1 : 0) > 5 ? 0.86 : m.next && m.level > 3 ? 1 : 1.2; // the big ones have to fit
            if (m.next) { show(m.level, 175, k, 1); show(m.level + 1, 510, k, 0.55); } else show(m.level, 360, k * 1.05, 1);
            const grow = m.next ? [el('h3', '', ['Próximo passo: ' + m.next]), el('div', 'needs wide', m.cost.map((i) => counted(i, own(i)))), ...(m.chest ? [el('p', 'chint', ['Vale o que está na bolsa e no baú da casa.'])] : []),
                ...(lack ? [el('p', 'lack', ['Antes você precisa aprender: ' + knowName(m.know)])] : [])] : [el('p', '', ['Não há casa maior que esta, por enquanto.'])];
            const up = button('main big', ['Construir'], () => on.ask('grow_home')); up.disabled = !ready;
            const leave = button('main quit', [sure ? 'Desmontar mesmo' : 'Desmontar'], () => { if (sure) { on.ask('leave_home'); closePopup(); } else { sure = true; popup.render(); } });
            return [head((/^(castelo|palácio|prédio)/.test(m.name) ? 'Seu ' : 'Sua ') + m.name), pic, ...grow, el('div', 'foot', [...(m.next ? [up] : []), leave]),
                el('p', 'chint', [sure ? 'A tenda volta para a bolsa. O que estava no baú e metade do material ficam no chão.' : 'Desmontar serve para morar em outro lugar.'])];
        });
    }

    // --- Chests ---
    // moving lists items that a click moves to the other side.
    // howMany chooses between a whole pile and one. Shift does the other.
    let giveAll = false, moveAll = true;
    const howMany = (verb, all, set) => el('div', 'howmany', [verb + ':', ...[['Um', false], ['Tudo', true]].map(([name, v]) => button('choice' + (all === v ? ' on' : ''), [name], () => { set(v); popup.render(); }))]);
    const moving = (items, act) => el('div', 'clist', items.map(([id, n]) => button('citem', [itemIcon(id), itemName(id) + ' ×' + n], (e) => act(id, e.shiftKey === moveAll ? 1 : n))));
    function store(m) {
        const xfer = (toChest) => (item, count) => on.ask('chest_xfer', { tx: m.tx, ty: m.ty, item, count, to_chest: toChest });
        const items = (m.items || []).map((i) => [i.id, i.count]), total = items.reduce((t, i) => t + (i[0] === COIN ? 0 : m.kinds ? 1 : i[1]), 0);
        const mine = bagItems(), { bar, fits } = sift(popup, [...new Set([...items, ...mine].map(([id]) => id))], popup.render), some = (list) => list.filter(([id]) => fits(id));
        return [...bar, el('div', 'ccols', [el('div', 'ccol', [el('div', 'ctitle', ['Guardado (' + total + ' de ' + m.cap + (m.kinds ? ' lugares)' : ')')]), moving(some(items), xfer(false))]), el('div', 'ccol', [el('div', 'ctitle', ['Você']), moving(some(mine), xfer(true))])]),
            howMany('Mover', moveAll, (v) => { moveAll = v; })];
    }
    // showChest returns whether it only updated a window that was open.
    function showChest(m) {
        if (popup && ['stall', 'factory', 'robot', 'hub', 'grower', 'barn', 'shop'].includes(popup.kind) && popup.data.tx === m.tx && popup.data.ty === m.ty) { if (popup.kind === 'barn' || popup.kind === 'shop') popup.data.chest = m; else popup.data.stock = m; popup.render(); return true; }
        if (popup && popup.kind === 'chest' && popup.data.tx === m.tx && popup.data.ty === m.ty) { popup.data = m; popup.render(); return true; }
        if (m.update) return false;
        openPopup('chest', 'cpanel', m, (m) => [head(m.cold ? 'Geladeira' : 'Baú'), ...store(m)]);
        return false;
    }

    // --- Stalls ---
    function showStall(m) {
        const same = popup && popup.kind === 'stall' && popup.data.tx === m.tx && popup.data.ty === m.ty;
        if (same) { m.stock = popup.data.stock; m.draft = popup.data.draft; popup.data = m; popup.render(); return; }
        openPopup('stall', 'cpanel', m, (m) => {
            if (!m.mine) return [head('Barraca de ' + m.owner), el('div', 'scroll', (m.offers || []).length ? m.offers.map((o, i) => deal(o.give, o.want, 'Trocar', () => on.ask('stall_buy', { tx: m.tx, ty: m.ty, n: i }), o.left)) : [el('p', 'chint', ['Não há nada à mostra agora.'])])];
            // Up to four offers, kept in a draft until they are saved.
            const d = m.draft || (m.draft = [0, 1, 2, 3].map((i) => { const o = (m.offers || [])[i]; return o ? [o.give.item, o.give.count, o.want.item, o.want.count] : [0, 1, 0, 1]; }));
            const mine = new Set([...bagItems().map(([id]) => id), ...((m.stock || {}).items || []).map((i) => i.id), ...d.map((x) => x[0])]);
            const all = [...Object.keys(ITEM_NAME).map(Number), ...W.tree.map((k) => W.bookBase + k.id)];
            const pick = (row, at, ids) => {
                const sel = el('select', '', [el('option', '', ['(nada)']), ...sorted(ids)]);
                sel.options[0].value = 0; sel.value = row[at]; sel.onchange = () => { row[at] = Number(sel.value); popup.render(); };
                const n = el('input'); n.type = 'number'; n.min = 1; n.max = 99; n.value = row[at + 1]; n.setAttribute('aria-label', 'Quantos'); n.onchange = () => { row[at + 1] = Math.max(1, Math.min(99, Math.floor(Number(n.value) || 1))); n.value = row[at + 1]; };
                return [row[at] ? itemIcon(row[at]) : el('span', 'icon'), n, sel];
            };
            const rows = d.map((row) => el('div', 'offerset', [...pick(row, 0, [...mine]), el('span', 'for', ['por']), ...pick(row, 2, all)]));
            const save = button('main', ['Salvar ofertas'], () => { on.ask('stall_set', { tx: m.tx, ty: m.ty, offers: d.filter((x) => x[0] && x[2]).map((x) => ({ give: { item: x[0], count: x[1] }, want: { item: x[2], count: x[3] } })) }); toast('Barraca', 'Ofertas salvas'); });
            return [head('Sua barraca'), el('div', 'ctitle', ['O que você dá, e o que quer em troca']), ...rows, el('div', 'foot', [save]), ...(m.stock ? store(m.stock) : [])];
        });
    }

    // --- Bookcases ---
    // showFactory is like showChest.
    function showFactory(m) {
        const same = popup && popup.kind === 'factory' && popup.data.tx === m.tx && popup.data.ty === m.ty;
        if (same) { m.stock = popup.data.stock; popup.data = m; popup.render(); return true; }
        if (m.update) return false;
        openPopup('factory', 'cpanel factory', m, (m) => {
            if (m.well) return [head('Seu poço de petróleo'), el('p', 'doing on', ['Tira um petróleo a cada ' + m.batch + ' segundos, mesmo sem você, até juntar 60.']), ...(m.stock ? store(m.stock) : [])];
            const list = W.recipes.filter((r) => r.factory && S.know.known.has(r.know)), now = list.find((r) => r.id === m.make);
            const inside = (id) => ((((m.stock || {}).items || []).find((i) => i.id === id)) || { count: 0 }).count;
            const lack = now && now.in.find((i) => inside(i.item) < i.count);
            const says = !now ? 'Escolha o que ela vai fazer.' : m.on ? 'Trabalhando' + (m.power ? ' com eletricidade, sem carvão' : '') + ': uma leva a cada ' + m.batch + ' segundos.' : lack ? 'Parada: falta ' + itemName(lack.item).toLowerCase() + '.' : !m.power && !m.fuel && !inside(43) ? 'Parada: falta carvão.' : m.stock ? 'Começando… se não andar, tire alguma coisa: pode estar cheia.' : '';
            const pick = (r) => {
                const b = button('make' + (r.id === m.make ? ' on' : ''), [itemIcon(r.out.item), el('span', '', [itemName(r.out.item) + ' ×' + r.out.count * m.times]), el('small', '', [r.in.map((i) => i.count + ' ' + itemName(i.item).toLowerCase()).join(', ')])], () => on.ask('factory_set', { tx: m.tx, ty: m.ty, n: r.id === m.make ? 0 : r.id }));
                b.setAttribute('aria-pressed', String(r.id === m.make));
                return b;
            };
            return [head('Sua fábrica'), el('p', 'doing' + (m.on ? ' on' : ''), [says]), el('div', 'makes', list.length ? list.map(pick) : [el('p', 'chint', ['Você ainda não sabe fazer nada que ela possa repetir.'])]), ...(m.stock ? store(m.stock) : [])];
        });
        return false;
    }
    function showWire(m) {
        openPopup('wire', 'cpanel', m, (m) => {
            const rows = [];
            for (const side of [0, 1]) {
                rows.push(el('h3', 'group', [side ? 'Clã do Leste' : 'Clã do Oeste']));
                for (const p of (m.people || []).filter((q) => q.side === side)) rows.push(el('div', 'offer', [el('div', 'grow', [el('b', '', [p.name]), el('p', 'small', [p.role])]), button('main', ['Chamar'], () => on.ask('talk', { npc: p.npc }))]));
            }
            return [head('Telégrafo'), el('p', 'chint', ['Com quem você quer falar?']), el('div', 'scroll', rows)];
        });
    }

    // --- Robots, rockets and the network ---
    const JOBS = [['Descansar', 'fica na base', 216], ['Horta', 'colhe, semeia e rega', 75], ['Lenha', 'corta árvores', 1], ['Pedra', 'quebra rochas e minérios', 2], ['Coleta', 'junta o que nasce no chão', 96], ['Bichos', 'recolhe ovos e leite', 20]];
    const ROBOT_SAYS = ['Parado: escolha um trabalho.', 'Trabalhando.', 'Descansando: não há nada para fazer em volta agora.', 'Parado: a base está cheia.', 'Parado: falta energia. Ponha um gerador ou um painel solar por perto.'];
    const jobPicker = (tx, ty, now) => el('div', 'makes jobs', JOBS.map(([name, text, icon], i) => {
        const b = button('make' + (i === now ? ' on' : ''), [itemIcon(icon), el('span', '', [name]), el('small', '', [text])], () => on.ask('robot_set', { tx, ty, n: i }));
        b.setAttribute('aria-pressed', String(i === now));
        return b;
    }));
    // choices: a list to pick an item from, by name; and a number.
    const byName = (ids) => [...new Set(ids)].sort((a, b) => itemName(a).localeCompare(itemName(b), 'pt-BR'));
    function choices(ids, now, label, change) {
        const sel = el('select', '', sorted([...new Set(ids)]));
        sel.value = now; sel.setAttribute('aria-label', label); sel.onchange = () => change(Number(sel.value));
        return sel;
    }
    function amount(now, most, change) {
        const n = el('input'); n.type = 'number'; n.min = 1; n.max = most; n.value = now; n.setAttribute('aria-label', 'Quantos');
        n.onchange = () => { n.value = Math.max(1, Math.min(most, Math.floor(Number(n.value) || 1))); change(Number(n.value)); };
        return n;
    }

    // Androids decide by themselves; these are the ways to ask.
    const DECIDE = 6, FOLLOW = 7, FETCH = 8;
    const ANDROID_JOBS = [[0, 'Descansar', 'fica na base', 14], [DECIDE, 'Decidir sozinho', 'vê o que precisa ser feito em volta, e faz', 226], [FOLLOW, 'Vir comigo', 'ajuda no que você faz e protege você', 227], [FETCH, 'Buscar', 'traz o que você pedir, até ter o bastante', 107]];
    const ANDROID_SAYS = ['Esperando você dizer o que quer.', 'Trabalhando.', 'Descansando: está tudo feito por aqui.', 'Parado: a base está cheia.', ROBOT_SAYS[4], 'Com você.', 'Protegendo você!', 'Na base, esperando você voltar.'];
    const jobName = (t) => (t.name ? (ANDROID_JOBS.find((j) => j[0] === t.job) || ANDROID_JOBS[0])[1] : JOBS[t.job][0]) + (t.job === FETCH ? ' ' + t.count + ' ' + itemName(t.want) : '');
    const wants = new Map(); // base -> [item, count] being picked
    function androidPicker(t, can) {
        const key = t.tx + ',' + t.ty, want = wants.get(key) || (t.want ? [t.want, t.count] : [can.includes(1) ? 1 : can[0], 20]);
        const tell = (n) => () => on.ask('robot_set', { tx: t.tx, ty: t.ty, n, item: want[0], count: want[1] });
        const pick = (i) => { wants.set(key, want); if (i) popup.render(); };
        const jobs = el('div', 'makes jobs', ANDROID_JOBS.map(([id, name, text, icon]) => {
            const b = button('make' + (id === t.job ? ' on' : ''), [itemIcon(id === FETCH ? want[0] : icon), el('span', '', [name]), el('small', '', [text])], tell(id));
            b.setAttribute('aria-pressed', String(id === t.job));
            return b;
        }));
        const fetch = el('div', 'offerset', [el('span', 'for', ['Buscar']), amount(want[1], 150, (n) => { want[1] = n; pick(); }), choices(can, want[0], 'O que buscar', (id) => { want[0] = id; pick(true); }), button('main', ['Pedir'], tell(FETCH))]);
        return el('div', '', [jobs, fetch]);
    }
    function androidWindow(m) {
        const box = el('input'); box.type = 'text'; box.maxLength = 14; box.value = m.name; box.setAttribute('aria-label', 'Nome');
        const call = () => { if (box.value.trim() && box.value.trim() !== m.name) on.ask('robot_set', { tx: m.tx, ty: m.ty, n: m.job, item: m.want || 0, count: m.count || 0, text: box.value.trim() }); };
        box.onkeydown = (e) => { if (e.key === 'Enter') call(); };
        return [head(m.name + ', androide'), el('p', 'doing' + ([1, 2, 5, 6, 7].includes(m.state) ? ' on' : ''), [ANDROID_SAYS[m.state]]), androidPicker(m, m.can || []),
            el('div', 'offerset name', [el('span', 'for', ['Nome']), box, button('main second', ['Mudar'], call)]),
            ...(m.job === DECIDE ? [el('p', 'chint', ['Cuida da horta, recolhe ovos e leite, junta o que caiu, corta e quebra o que está faltando nos baús. Para plantar, deixe sementes na base.'])] : []), ...(m.stock ? store(m.stock) : [])];
    }

    // These return whether they only updated a window that was open.
    function showRobot(m) {
        const same = popup && popup.kind === 'robot' && popup.data.tx === m.tx && popup.data.ty === m.ty;
        if (same) { m.stock = popup.data.stock; popup.data = m; popup.render(); return true; }
        openPopup('robot', 'cpanel factory' + (m.name ? ' android' : ''), m, (m) => m.name ? androidWindow(m) : [head('Seu robô'), el('p', 'doing' + (m.state === 1 || m.state === 2 ? ' on' : ''), [ROBOT_SAYS[m.state]]), jobPicker(m.tx, m.ty, m.job),
            ...(m.job === 1 ? [el('p', 'chint', ['Deixe sementes na base: ele planta a que tiver mais, nos canteiros vazios.'])] : []), ...(m.stock ? store(m.stock) : [])]);
        return false;
    }

    // Farm buildings: who lives in them, what they hold and, in a lodging, who
    // works for you. Returns whether it only updated a window that was open.
    const BARN = [null, ['Galinheiro', 'galinha', 'galinhas', 'pintinho', 18], ['Estábulo', 'vaca', 'vacas', 'bezerro', 19], ['Celeiro'], ['Alojamento']];
    const HAND_SAYS = ['De folga: escolha um trabalho.', 'Trabalhando.', 'Descansando: não há nada para fazer agora.', 'Parado: não há mais onde guardar.', 'Esperando o pagamento de hoje.', 'Dormindo. Começa às 6h.'];
    const HAND_JOBS = [...JOBS.slice(0, 5).map((j) => [j[0], j[1], j[2]]), ['Bichos', 'recolhe ovos e leite, leva grão ao galinheiro e ao estábulo e dá comida aos bichinhos que ficam em casa', 20]];
    HAND_JOBS[0] = ['Folga', 'não trabalha e não recebe', 72];
    function showBarn(m, side) {
        if (popup && popup.kind === 'barn' && popup.data.id === m.id) { m.chest = popup.data.chest; popup.data = m; popup.render(); return true; }
        const does = (n, count, tx) => on.ask('barn', { npc: m.id, n, count, tx });
        let sure = 0; // whose dismissal, or -1 for the building, was asked once
        const twice = (key, label, act) => button('main second' + (sure === key ? ' danger' : ''), [sure === key ? 'Tem certeza?' : label], () => { if (sure !== key) { sure = key; popup.render(); return; } sure = 0; act(); });
        const face = (look) => scene((c) => Art.human(c, Art.dressed(look, 2, side), { dir: 'down', idle: 1 }), 24, 300, 6.1);
        openPopup('barn', 'cpanel barn', m, (m) => {
            const [title, one, many, baby, item] = BARN[m.kind], rows = [];
            if (m.room) {
                const n = m.stock || 0, put = button('main', ['Pôr ' + one], () => does(2)), take = button('main second', ['Tirar ' + one], () => does(3));
                put.disabled = !has(item) || n >= m.room; take.disabled = !n;
                rows.push(el('div', 'offer', [itemIcon(item), el('div', 'grow', [el('b', '', [n ? n + ' ' + (n > 1 ? many : one) + ', de ' + m.room : 'Vazio: cabem ' + m.room + ' ' + many]),
                    el('p', 'small', [!n ? 'Ponha as que estão na sua bolsa. As que andam soltas no terreno entram quando ele é montado.' : m.fed ? 'De barriga cheia: hoje dão em dobro.' + (n > 1 && n < m.room ? ' Falta' + (m.brood > 1 ? 'm ' + m.brood + ' dias' : ' um dia') + ' de comida para nascer um ' + baby + '.' : '') : 'Com ' + m.meal + ' de trigo ou milho por dia aqui dentro, dão em dobro' + (n > 1 && n < m.room ? ', e a família cresce.' : '.')])]), put, take]));
            }
            if (m.beds) {
                for (const d of m.crew || []) rows.push(el('div', 'offer hand', [face(d.look), el('div', 'grow', [el('div', 'offerset', [el('b', 'grow', [d.name]), twice(d.id, 'Dispensar', () => does(5, d.id))]),
                    el('p', 'small' + (d.state === 3 || d.state === 4 ? ' lack' : ''), [HAND_SAYS[d.state || 0]]),
                    el('div', 'handjobs', HAND_JOBS.map(([name, text], i) => { const b = button('choice' + ((d.job || 0) === i ? ' on' : ''), [name], () => does(6, d.id, i)); b.title = text; b.setAttribute('aria-pressed', String((d.job || 0) === i)); return b; }))])]));
                if ((m.crew || []).length < m.beds && m.seekers) {
                    rows.push(el('div', 'ctitle', ['Procurando trabalho hoje']), el('div', 'seekers', m.seekers.map((d, i) => { const b = button('make', [face(d.look), el('span', '', [d.name]), el('small', '', ['Contratar'])], () => does(4, i)); b.setAttribute('aria-label', 'Contratar ' + d.name); return b; })));
                }
                rows.push(el('p', 'chint', ['Cada pessoa trabalha das 6h às 18h por ' + m.coins + ' moedas ou comida que dê ' + m.food + ' de energia, tiradas do baú daqui. ' + (m.granary ? 'As sementes saem do celeiro, e tudo o que colhem vai para lá.' : 'As sementes saem deste baú, e a colheita vem para ele. Com um celeiro, vai tudo para lá.')]));
            }
            const x = popup && popup.data.chest;
            return [head(title), ...rows, ...(m.far ? [] : [...(x ? store(x) : []), el('div', 'offerset', [el('span', 'grow'), twice(-1, 'Desmontar o ' + title.toLowerCase(), () => { does(7); if (!(m.crew || []).length) closePopup(); })])])];
        });
        return false;
    }

    // --- The buildings of a village ---
    const VENUE = [null, ['Padaria', 'Pães, bolos e tortas saem do forno todo dia.'], ['Escola', 'Aulas para as crianças e para quem mais quiser entrar.'], ['Mercado', 'Compra quase tudo e vende o que a aldeia faz.'], ['Taverna', 'Comida quente, conversa e notícias.'], ['Casa de banhos', 'Água quente para quem chega com frio e cansaço.'], ['Teatro', 'Peças e música, toda noite.']];
    const ROUGH = [70, 80, 90, 100, 110, 120, 135, 150, 175, 200]; // the prices an owner can choose, in percent
    const whose = (name) => (name.startsWith('o clã') ? 'D' + name : 'De ' + name);
    const priceWord = (n) => (n < 95 ? 'Preços bons' : n <= 115 ? 'Preços justos' : n <= 140 ? 'Preços altos' : 'Preços muito altos');
    const emblemOf = (kind, side) => { const pic = el('canvas', 'person emblem'), c = pic.getContext('2d'); pic.width = pic.height = 160; c.lineCap = c.lineJoin = 'round'; c.fillStyle = kind === 5 ? Art.venue.COLOR[5] : '#f0e4c8'; c.fillRect(0, 0, 160, 160); c.translate(80, 80); c.scale(5.4, 5.4); Art.emblem(c, kind, side, 0, 0, 1); return pic; };
    let lot = 1; // how many are bought or sold with a click
    const lots = (verb) => el('div', 'howmany', [verb + ':', ...[1, 5, 20, 999].map((n) => button('choice' + (lot === n ? ' on' : ''), [n === 999 ? 'Tudo' : String(n)], () => { lot = n; popup.render(); }))]);
    const week = (list, today) => { const all = [...(list || []), today || 0], top = Math.max(1, ...all.map(Math.abs)); return el('div', 'week', all.map((n, i) => { const last = i === all.length - 1, bar = el('i'); bar.style.height = Math.round(Math.abs(n) / top * 100) + '%'; if (n < 0) bar.className = 'low'; const col = el('div', '', [el('small', '', [String(n)]), el('span', '', [bar]), el('small', '', [last ? 'hoje' : 'há ' + (all.length - 1 - i) + 'd'])]); return col; })); };
    // owning is what the owner of a building can do; q is one of its messages, and
    // does sends an order. sure asks twice before giving something up.
    function owning(q, does) {
        const till = button('main', [q.till ? 'Recolher ' + q.till : 'Nada para recolher'], () => does(9)); till.disabled = !q.till;
        const price = el('div', 'howmany', ['Preços:', ...ROUGH.map((n) => { const b = button('choice' + (q.price === n ? ' on' : ''), [n + '%'], () => does(6, n)); b.setAttribute('aria-pressed', String(q.price === n)); return b; })]);
        const sum = el('input'); sum.type = 'number'; sum.min = 0; sum.max = 99999; sum.value = q.ask || q.value; sum.setAttribute('aria-label', 'Preço de venda');
        return [el('div', 'offer', [itemIcon(COIN), el('div', 'grow', [el('b', '', ['Lucro no caixa: ' + (q.till || 0) + (q.till === 1 ? ' moeda' : ' moedas')]), el('p', 'small', ['O caixa enche com o que os moradores e os jogadores gastam, menos o custo e o salário de quem atende.'])]), till]),
            week(q.week, q.today), price, el('p', 'small' + (q.price > 115 ? ' lack' : ''), [q.price > 140 ? 'Muita gente deixa de vir, e é bem provável que alguém abra um concorrente mais barato.' : q.price > 115 ? 'Dá mais por cliente, mas alguns deixam de vir, e pode aparecer concorrência.' : q.price < 95 ? 'Atrai a clientela dos outros, com um lucro menor em cada venda.' : 'Ninguém reclama, e não há por que abrirem outro.']),
            el('div', 'offerset sale', [el('span', 'grow', [q.ask ? 'À venda por ' + q.ask + ' moedas' : 'Vale umas ' + q.value + ' moedas. Quer vender?']), sum, button('main second', [q.ask ? 'Mudar' : 'Pôr à venda'], () => does(7, Math.max(1, Math.floor(Number(sum.value) || 0)))), ...(q.ask ? [button('main second', ['Não vender'], () => does(7, 0))] : [])])];
    }
    // showShop returns whether it only updated a window that was open.
    function showShop(m) {
        const same = popup && popup.kind === 'shop' && popup.data.id === m.id;
        if (m.gone) { if (same) closePopup(); return true; }
        if (same) { m.chest = popup.data.chest; m.page = popup.data.page; popup.data = m; popup.render(); return true; }
        let sure = false;
        openPopup('shop', 'talkbox shop', m, (m) => {
            const does = (n, count, more) => on.ask('town', { npc: m.id, n, count, ...more }), modern = m.era > 6, [, about] = VENUE[m.kind];
            if (!m.built) {
                const pic = el('canvas', 'homepic'); pic.width = 720; pic.height = 440;
                const c = pic.getContext('2d'); c.lineCap = c.lineJoin = 'round'; c.fillStyle = '#8fa86a'; c.fillRect(0, 0, 720, 440); c.translate(360, 420); c.scale(1.5, 1.5); Art.town(c, m.kind, m.era, m.side, m.name, false, true);
                const rows = (m.needs || []).map((q) => {
                    const left = q.count - (q.got || 0), n = Math.min(left, has(q.item)), b = button('main', [left <= 0 ? 'Pronto' : 'Levar ' + (n || left)], () => does(10, n, { item: q.item })); b.disabled = n < 1;
                    return el('div', 'offer' + (left > 0 && !n ? ' no' : ''), [itemIcon(q.item), el('div', 'grow', [meter('xp', q.got || 0, q.count, itemName(q.item) + ': ' + (q.got || 0) + ' de ' + q.count), ...(left > 0 ? [el('p', 'small', ['Você tem ' + has(q.item)])] : [])]), b]);
                });
                return [head('Em obras: ' + m.what.slice(2)), pic, el('p', 'chint', [about + ' Os moradores trazem um pouco todo dia e terminam sozinhos. Com a sua ajuda abre bem antes, e quem ajuda ganha um presente.' + ((m.helped || []).length ? ' Já ajudaram: ' + m.helped.join(', ') + '.' : '')]), ...rows];
            }
            const npc = m.npc && on.npc(m.npc), pays = (q) => has(q.item) >= q.count, out = [];
            const pages = [['', 'Balcão'], ['own', m.mine ? 'O seu negócio' : 'O negócio']], page = m.page || '';
            const tabs = el('div', 'howmany', pages.map(([key, name]) => { const b = button('choice' + (page === key ? ' on' : ''), [name], () => { m.page = key; popup.only = undefined; popup.render(); }); b.setAttribute('aria-pressed', String(page === key)); return b; }));
            const deed = (icon, title, text, q, label, act, ok = true) => { const b = button('main', [q && q.done ? 'Amanhã tem mais' : label], act); b.disabled = !ok || !m.open || q && (q.done || !pays(q.price)); return el('div', 'offer' + (b.disabled ? ' no' : ''), [icon, el('div', 'grow', [el('b', '', [title]), el('p', 'small', [text])]), ...(q && q.price.count ? [counted(q.price, has(q.price.item))] : []), b]); };
            if (page === 'own') {
                if (m.mine) out.push(...owning(m, does), el('div', 'ctitle', ['A sua mercadoria']), el('p', 'chint', [m.kind === 3 ? 'O que você guardar aqui é vendido no mercado, e o dinheiro é todo seu.' : m.kind === 1 || m.kind === 4 ? 'A comida que você guardar aqui é vendida no balcão, e o dinheiro é todo seu.' : 'Aqui não se vende nada, mas o depósito é seu.']), ...(m.chest ? store(m.chest) : []));
                else {
                    out.push(el('div', 'offer', [emblemOf(m.kind, m.side), el('div', 'grow', [el('b', '', [m.owner ? 'Dono: ' + m.owner : 'É da aldeia']), el('p', 'small', [priceWord(m.price) + ' (' + m.price + '% do normal). O lucro fica com quem é dono.'])])]));
                    if (m.asks) { const b = button('main' + (sure ? ' quit' : ''), [sure ? 'Comprar mesmo' : 'Comprar'], () => { if (!sure) { sure = true; popup.render(); return; } sure = false; does(8, m.asks); }); b.disabled = has(COIN) < m.asks; out.push(el('div', 'offer' + (b.disabled ? ' no' : ''), [itemIcon(COIN), el('div', 'grow', [el('b', '', ['À venda por ' + m.asks + ' moedas']), el('p', 'small', ['Quem compra escolhe os preços, vende a própria mercadoria e fica com os lucros. Quem atende continua o mesmo.'])]), counted({ item: COIN, count: m.asks }, has(COIN)), b])); }
                    else out.push(el('p', 'chint', ['Não está à venda agora. Os donos mudam de ideia: volte outro dia.']));
                }
            } else {
                const s = m.serve;
                if (s && m.kind === 4) out.push(deed(emblemOf(4, m.side), 'Refeição da casa', 'Devolve mais da metade da energia, e a fome não gasta nada até amanhecer.', s, 'Comer', () => does(4)));
                if (s && m.kind === 5) out.push(deed(emblemOf(5, m.side), 'Banho quente', 'Devolve toda a energia, e o frio não pega você até amanhecer.', s, 'Entrar na água', () => does(4)));
                if (s && m.kind === 6) out.push(deed(emblemOf(6, m.side), modern ? 'Ver o filme' : 'Ver a peça', 'Você sai de cabeça cheia de ideias: até a próxima noite, tudo o que praticar vale em dobro.', s, 'Assistir', () => does(4)));
                if (s && m.kind === 2) out.push(deed(s.know ? knowIcon(s.know) : emblemOf(2, m.side), s.know ? 'A aula de hoje: ' + knowName(s.know) : 'A aula de hoje', s.know ? 'Vale por metade da prática que isto pede.' : 'Você já sabe, ou já ouviu, tudo o que ensinam aqui.', s, 'Assistir', () => does(4), !!s.know));
                if (m.teach) out.push(deed(itemIcon(COIN), 'Dar uma aula', 'As crianças aprendem com você, e a escola paga ' + m.teach.price.count + ' × ' + itemName(m.teach.price.item).toLowerCase() + '.', { done: m.teach.done, price: { item: COIN, count: 0 } }, 'Ensinar', () => does(5)));
                if (m.round) out.push(deed(emblemOf(4, m.side), 'Pagar uma rodada', 'Para todos os que estão aqui. Anima a casa inteira, e sempre alguém conta uma novidade.', m.round, 'Pagar', () => does(13)));
                if ((m.books || []).length) out.push(el('h3', 'group', ['Ler aqui, sem comprar o livro (um por dia)']), ...m.books.map((id) => { const b = button('main', [m.read ? 'Amanhã tem mais' : 'Ler'], () => does(14, 0, { know: id })); b.disabled = m.read || !m.open; return el('div', 'offer', [itemIcon(W.bookBase + id), el('div', 'grow', [el('b', '', [knowName(id)]), el('p', 'small', [knowOf(id).text])]), b]); }));
                const goods = m.goods || [], sells = m.kind === 3 ? bagItems().filter(([id]) => id !== COIN && (W.worth.get(id) || 0) > 0) : [], { bar, fits } = sift(popup, [...new Set([...goods.map((g) => g.item), ...sells.map(([id]) => id)])], popup.render);
                out.push(...bar);
                if (goods.length || sells.length) out.push(lots(sells.length ? 'De cada vez' : 'Comprar'));
                if (goods.length) out.push(el('h3', 'group', ['À venda']), ...goods.filter((g) => fits(g.item)).map((g) => {
                    const most = Math.max(1, Math.floor(has(g.price.item) / g.each + 0.001)), n = Math.min(lot, g.left, lot === 999 ? most : 999), cost = { item: g.price.item, count: m.mine && g.stock ? 0 : Math.max(1, Math.ceil(g.each * n - 0.001)) }, b = button('main', [n > 1 ? 'Comprar ' + n : 'Comprar'], () => does(2, n, { item: g.item, tx: g.stock ? 1 : 0 }));
                    b.disabled = !m.open || n < 1 || has(cost.item) < cost.count;
                    return el('div', 'offer' + (b.disabled ? ' no' : ''), [itemIcon(g.item), el('div', 'grow', [el('b', '', [itemName(g.item)]), el('p', 'small', [(g.left ? 'Há ' + g.left : 'Acabou por hoje') + (g.stock ? ' · de ' + m.owner : '') + (W.food.has(g.item) ? ' · ' + W.food.get(g.item) + ' de energia' : '')])]), counted(cost, has(cost.item)), b]);
                }));
                if (sells.length) out.push(el('h3', 'group', ['Vender (hoje ainda compram ' + (m.left || 0) + ' de ' + m.cap + ' moedas)']), ...sells.filter(([id]) => fits(id)).map(([id, have]) => {
                    const each = W.worth.get(id) * m.resale, most = Math.floor((m.left || 0) / each + 0.999), min = Math.ceil(1 / each - 0.001), n = Math.min(Math.max(lot, min), have, Math.max(min, most)), gets = Math.min(m.left || 0, Math.floor(each * n + 0.001)), b = button('main', ['Vender ' + n], () => does(3, n, { item: id }));
                    b.disabled = !m.open || gets < 1;
                    return el('div', 'offer' + (b.disabled ? ' no' : ''), [itemIcon(id), el('div', 'grow', [el('b', '', [itemName(id)]), el('p', 'small', ['Você tem ' + have + (min > have ? ' · só a partir de ' + min : '')])]), el('div', 'need', [itemIcon(COIN), el('span', '', ['+' + gets])]), b]);
                }));
            }
            const look = npc ? Art.folkLook(npc.side, npc.role, m.era, npc.nth) : null;
            return [el('div', 'talkhead', [...(look ? [person(look, 'head', 300)] : []), el('div', 'grow', [el('div', 'chead', [el('span', '', [m.name, el('small', '', ['Aberto ' + m.hours + ' · ' + priceWord(m.price).toLowerCase()])]), button('', ['Fechar'], closePopup)]), el('p', 'dlgline', [m.says || about]), ...(m.open ? [] : [el('p', 'lack', ['Fechado agora.'])])])]), tabs, el('div', 'scroll', out)];
        });
        return false;
    }
    // showTown: every building of a village and everyone who lives there.
    function showTown(m) {
        if (popup && popup.kind === 'town' && popup.data.side === m.side) { m.page = popup.data.page; popup.data = m; popup.render(); return true; }
        let sure = '';
        openPopup('town', 'cpanel board town', m, (m) => {
            const page = m.page || 'shops', does = (id) => (n, count) => on.ask('town', { npc: id, n, count, tx: 1 }), twice = (key, label, act, off) => { const b = button('main' + (sure === key ? ' quit' : ' second'), [sure === key ? 'Tem certeza?' : label], () => { if (sure !== key) { sure = key; popup.render(); return; } sure = ''; act(); }); b.disabled = !!off; return b; };
            const tabs = el('div', 'howmany', [['shops', 'Negócios'], ['folk', 'Pessoas']].map(([key, name]) => { const b = button('choice' + (page === key ? ' on' : ''), [name], () => { m.page = key; popup.render(); }); b.setAttribute('aria-pressed', String(page === key)); return b; })), out = [];
            if (page === 'folk') for (const q of m.people || []) { const n = on.npc(q.npc); out.push(el('div', 'offer request', [...(n ? [person(Art.folkLook(n.side, n.role, m.era || on.era(m.side), n.nth), 'head', 300)] : []), el('div', 'grow', [el('b', '', [q.name]), el('p', 'small', [q.role + ' · agora: ' + q.does])]), button('main second', ['Onde está?'], () => { closePopup(); on.ask('knock', { npc: q.npc }); })])); }
            else {
                for (const q of m.shops || []) {
                    const acts = [button('main second', ['Ir até lá'], () => { closePopup(); on.goTo([(q.tx + 0.5) * 32, (q.ty + 1.5) * 32]); })];
                    if (q.asks && !q.mine) acts.push(twice('b' + q.id, 'Comprar', () => does(q.id)(8, q.asks), has(COIN) < q.asks || m.owned >= m.most));
                    out.push(el('div', 'offer request', [emblemOf(q.kind, m.side), el('div', 'grow', [el('b', '', [q.name]), ...(q.mine ? [el('span', 'tag', ['Seu'])] : []), el('p', 'small', [!(q.done > 99) ? 'Em obras: ' + (q.done || 0) + '%. Ajude levando material.' : whose(q.owner || 'o clã') + ' · ' + q.hours + ' · ' + priceWord(q.price).toLowerCase() + ' (' + q.price + '%)']), ...(q.asks && !q.mine ? [el('div', 'pays', ['À venda por', itemIcon(COIN), el('b', '', [String(q.asks)])])] : [])]), el('div', 'acts', acts)]));
                    if (q.mine && q.done > 99) out.push(el('div', 'owned', owning(q, does(q.id))));
                }
                if (!(m.shops || []).length) out.push(el('p', 'chint', ['Ainda não há nenhum. Quando o clã aprende a assar pão, a escrever, a usar moedas e outras coisas, os moradores começam a construir. Ensine ao ancião o que você sabe.']));
                if ((m.found || []).length) out.push(el('h3', 'group', ['Abrir um negócio novo']), el('p', 'chint', ['Você paga o terreno e a obra, os moradores levantam o prédio e alguém vem atender. Os lucros são seus. Cada pessoa pode ter até ' + m.most + ' negócios; você tem ' + (m.owned || 0) + '.']), ...m.found.map((q) => el('div', 'offer request', [emblemOf(q.kind, m.side), el('div', 'grow', [el('b', '', [q.name[2].toUpperCase() + q.name.slice(3)]), el('p', 'small', [VENUE[q.kind][1]])]), counted({ item: COIN, count: q.price }, has(COIN)), twice('f' + q.kind, 'Abrir', () => on.ask('town', { npc: m.side, n: 11, count: q.kind }), has(COIN) < q.price || m.owned >= m.most)])));
                else if (m.coin && (m.shops || []).some((q) => !(q.done > 99))) out.push(el('p', 'chint', ['Quando a obra de agora terminar, você poderá abrir um negócio novo.']));
                else if (!m.coin) out.push(el('p', 'chint', ['Quando o clã conhecer as moedas, os negócios poderão ser comprados e vendidos, e você poderá abrir o seu.']));
            }
            return [el('div', 'chead', [el('span', '', ['A aldeia do ' + SIDE_NAMES[m.side]]), button('', ['Fechar'], closePopup)]), tabs, el('div', 'scroll', out)];
        });
        return false;
    }

    // Pets. Caresses, food, a name, and where to be.
    function showPet(m) {
        if (popup && popup.kind === 'pet' && popup.data.id === m.id) { popup.data = m; popup.render(); return; }
        openPopup('pet', 'talkbox', m, (m) => {
            const dog = m.kind === 1, does = (n, count) => on.ask('pet', { npc: m.id, n, count });
            const box = el('input'); box.type = 'text'; box.maxLength = 14; box.value = m.name; box.setAttribute('aria-label', 'Nome');
            const rename = () => { if (box.value.trim() && box.value.trim() !== m.name) on.ask('pet', { npc: m.id, n: 5, text: box.value }); };
            box.onkeydown = (e) => { if (e.key === 'Enter') rename(); };
            const treat = m.eats.find((id) => has(id) > 0), feed = button('main', ['Dar comida'], () => does(3));
            feed.disabled = m.fed || !treat;
            const bond = m.love < 25 ? 'Ainda está conhecendo você.' : m.love < 40 ? 'Gosta de você.' : m.love < 75 ? 'Gosta muito de você. Às vezes traz um presente de manhã.' : 'Não troca você por ninguém.';
            const place = (stays, title, text) => { const b = button('make' + (!!m.stays === stays ? ' on' : ''), [el('span', '', [title]), el('small', '', [text])], () => does(4, stays ? 1 : 0)); b.setAttribute('aria-pressed', String(!!m.stays === stays)); return b; };
            return [el('div', 'talkhead', [scene((c) => Art.pet(c, m.kind, 0, false, 'down', m.coat, 'sit'), 26, 300, 8.4), el('div', 'grow', [el('div', 'chead', [el('span', '', [m.name]), button('', ['Fechar'], closePopup)]),
                el('p', 'dlgline', [m.says ? '“' + m.says + '”' : bond]), meter('hp', m.love, 100, 'Amizade: ' + m.love + ' de 100')])]),
            el('div', 'offerset', [button('main', ['Fazer carinho'], () => does(1)), feed, el('span', 'for', [m.fed ? 'Já comeu hoje.' : 'Gosta de ' + m.eats.slice(0, 3).map((id) => itemName(id).toLowerCase()).join(', ') + '.'])]),
            el('div', 'makes jobs pair', [place(false, 'Vem comigo', dog ? 'avisa, caça e luta ao seu lado' : 'faz companhia'), place(true, 'Fica em casa', dog ? 'guarda a sua terra das feras' : 'não deixa rato chegar à plantação')]),
            el('div', 'offerset naming', [el('span', 'for', ['Nome']), box, button('main second', ['Trocar'], rename)]),
            el('p', 'chint', [dog ? 'Cada mordida tira ' + m.bite + ' da fera. ' + (m.fed ? 'De barriga cheia ele morde mais forte.' : 'Se comer hoje, morde mais forte.') + ' Nada machuca os bichinhos.' : 'Carinho e comida aumentam a amizade. Nada machuca os bichinhos, e eles nunca vão embora.'])];
        });
    }

    // The hub: what should never run out.
    const orderSays = (o) => ['Tem o bastante', 'Fazendo mais', 'Esperando um androide trazer', 'Falta ' + (o.lack || []).map((id) => itemName(id).toLowerCase()).join(', '), 'Precisa de um lugar por perto: ' + (PLACE[o.need || 0] || '').toLowerCase(), 'Os baús estão cheios'][o.state];
    let order = [0, 20];
    function showHub(m) {
        const same = popup && popup.kind === 'hub' && popup.data.tx === m.tx && popup.data.ty === m.ty;
        if (same) { m.stock = popup.data.stock; popup.data = m; popup.render(); return true; }
        if (m.update) return false;
        openPopup('hub', 'cpanel factory hub', m, (m) => {
            const set = (item, n) => on.ask('hub_set', { tx: m.tx, ty: m.ty, item, n });
            const rows = m.orders.map((o) => {
                const step = (d) => { const b = button('main second', [d < 0 ? '−' : '+'], () => set(o.item, Math.max(1, Math.min(m.most, o.n + d)))); b.disabled = d < 0 ? o.n <= 1 : o.n >= m.most; b.title = d < 0 ? 'Menos cinco' : 'Mais cinco'; return b; };
                return el('div', 'offer', [itemIcon(o.item), el('div', 'grow', [el('b', '', [itemName(o.item)]), el('p', 'small' + (o.state > 2 ? ' lack' : ''), [orderSays(o)])]), el('b', o.have >= o.n ? 'ok' : '', [o.have + ' de ']), step(-5), amount(o.n, m.most, (n) => set(o.item, n)), step(5), button('main second', ['Tirar'], () => set(o.item, 0))]);
            });
            const free = byName([...m.can, ...W.recipes.filter((r) => S.know.known.has(r.know)).map((r) => r.out.item)]).filter((id) => !m.orders.some((o) => o.item === id));
            if (!free.includes(order[0])) order[0] = free.includes(32) ? 32 : free[0];
            const add = m.orders.length < m.max ? [el('div', 'offerset', [el('span', 'for', ['Ter sempre']), amount(order[1], m.most, (n) => { order[1] = n; }), itemIcon(order[0]), choices(free, order[0], 'O que não pode faltar', (id) => { order[0] = id; popup.render(); }), button('main', ['Pedir'], () => set(order[0], order[1]))])]
                : [el('p', 'chint', ['A central cuida de ' + m.max + ' coisas de cada vez. Tire uma para pedir outra.'])];
            return [head('Sua central de automação'), el('p', 'doing' + (m.on ? ' on' : ''), [!m.on ? 'Desligada. Ponha um gerador ou um painel solar por perto.' : rows.length ? 'Cuidando de tudo a até quatorze passos.' : 'Diga o que nunca pode faltar.']),
                ...(rows.length ? [el('div', 'scroll orders', rows)] : []), ...add, el('p', 'chint', ['Ela usa o que está nela e nos seus baús por perto, trabalha nas suas bancadas e manda os androides buscar o que é da natureza.']), ...(m.stock ? store(m.stock) : [])];
        });
        return false;
    }

    // The garden on shelves.
    const soon = (s) => (s < 50 ? 'menos de uma hora' : s < 1200 ? Math.round(s / 50) + (s < 75 ? ' hora' : ' horas') : (s / 1200).toFixed(1).replace('.0', '').replace('.', ',') + (s < 1260 ? ' dia' : ' dias'));
    function showGrower(m) {
        const same = popup && popup.kind === 'grower' && popup.data.tx === m.tx && popup.data.ty === m.ty;
        if (same) { m.stock = popup.data.stock; popup.data = m; popup.render(); return true; }
        if (m.update) return false;
        openPopup('grower', 'cpanel factory', m, (m) => {
            const crop = W.crops[m.kind - 1];
            const pick = (q, i) => {
                const now = i === m.kind - 1, can = has(q.seed) > 0, b = button('make' + (now ? ' on' : ''), [itemIcon(q.item), el('span', '', [itemName(q.item)]), el('small', '', [(now ? 'plantado' : can ? 'você tem semente' : 'sem semente') + ', leva ' + soon(m.secs[i])])], () => on.ask('grower_set', { tx: m.tx, ty: m.ty, n: i }));
                b.disabled = !now && !can; b.setAttribute('aria-pressed', String(now));
                return b;
            };
            const order = W.crops.map((_, i) => i).sort((a, b) => (b === m.kind - 1) - (a === m.kind - 1) || (has(W.crops[b].seed) > 0) - (has(W.crops[a].seed) > 0));
            return [head('Sua horta vertical'), el('p', 'doing' + (m.on && crop ? ' on' : ''), [!m.on ? 'Sem energia: as luzes estão apagadas. Ponha um gerador ou um painel solar por perto.' : !crop ? 'Escolha o que plantar. Basta uma semente na bolsa.' : m.left > 0 ? itemName(crop.item) + ': próxima colheita em ' + soon(m.left) + '.' : 'Cheia: tire a colheita para ela continuar.']),
                el('div', 'makes', order.map((i) => pick(W.crops[i], i))), ...(m.stock ? store(m.stock) : [])];
        });
        return false;
    }

    const SATELLITES = { 11: ['Ver o tempo', 'Previsão de vários dias e aviso de tempestade no celular'], 12: ['Ver o mundo', 'Mapa inteiro pela internet, e onde cada pessoa está'], 13: ['Levar o sinal', 'Internet em qualquer lugar do mundo'] };
    const orbit = (o) => el('div', 'offer', [itemIcon(219), el('div', 'grow', [el('b', '', [SATELLITES[o.kind][0]]), el('p', 'small', ['Lançado por ' + o.by + '. Funciona por mais ' + o.days + (o.days > 1 ? ' dias' : ' dia')])])]);
    function showPad(m) {
        if (m.count) { if (popup && popup.kind === 'pad') closePopup(); return true; }
        const same = popup && popup.kind === 'pad' && popup.data.tx === m.tx && popup.data.ty === m.ty;
        if (same) { popup.data = m; popup.render(); return true; }
        openPopup('pad', 'cpanel', m, (m) => {
            const set = (n) => () => on.ask('pad_set', { tx: m.tx, ty: m.ty, n });
            const part = (item, title, text, ok, can, step) => {
                const b = button('main', [ok ? 'Pronto' : 'Colocar'], set(step)); b.disabled = ok || !can;
                return el('div', 'offer' + (ok || can ? '' : ' no'), [itemIcon(item), el('div', 'grow', [el('b', '', [title]), el('p', 'small', [text])]), b]);
            };
            const full = m.fuel >= m.needs, ready = m.rocket && full;
            if (m.gone) return [head('Sua plataforma'), el('div', 'scroll', [el('div', 'offer', [itemIcon(237), el('div', 'grow', [el('b', '', ['A nave está na Lua']), el('p', 'small', ['Ela volta com quem estiver lá. Se não houver mais ninguém, chame daqui.'])]), button('main', ['Chamar de volta'], set(22))]),
                ...(m.sky.length ? [el('h3', 'group', ['Em órbita']), ...m.sky.map(orbit)] : [])])];
            if (m.ship) {
                const suit = has(238) > 0 || !!S.light, pilot = S.know.known.has(159), b = button('main', ['Lançar'], set(21)), can = full && suit && pilot; b.disabled = !can;
                return [head('Sua plataforma'), el('div', 'scroll', [el('h3', 'group', ['Preparar']), part(237, 'Nave espacial', 'De pé, com a porta aberta', true, true, 4),
                    part(190, m.needs ? 'Gasolina: ' + m.fuel + ' de ' + m.needs : 'Combustível', m.needs ? 'Você tem ' + has(190) : 'A base espacial abastece sozinha', full, has(190) > 0, 2),
                    part(238, 'Traje espacial', S.light ? 'A sua luz basta' : suit ? 'Na sua bolsa. Cilindros de ar: ' + has(239) : 'Na Lua não há ar. Faça um antes de ir', suit, false, 0),
                    el('h3', 'group', ['Lançar para']), el('div', 'offer' + (can ? '' : ' no'), [itemIcon(245), el('div', 'grow', [el('b', '', ['A Lua']), el('p', 'small', [pilot ? 'Fique ao lado da nave. Quem estiver perto e de traje vai junto' : 'Só quem estudou Voo espacial sabe pilotar'])]), b])]),
                el('p', 'chint', ['São dez segundos até subir. A mesma nave traz vocês de volta.'])];
            }
            const go = (n, icon, title, text, can) => { const b = button('main', ['Lançar'], set(n)); b.disabled = !can; return el('div', 'offer' + (can ? '' : ' no'), [itemIcon(icon), el('div', 'grow', [el('b', '', [title]), el('p', 'small', [text])]), b]); };
            const winter = S.sky.season === 3;
            return [head('Sua plataforma'), el('div', 'scroll', [
                el('h3', 'group', ['Preparar']),
                ...(has(237) && !m.rocket ? [part(237, 'Nave espacial', 'Está na sua bolsa. Leva gente até a Lua', false, true, 4)] : []),
                part(218, 'Foguete', m.rocket ? 'De pé, na torre' : has(218) ? 'Está na sua bolsa' : 'Você não tem um foguete', m.rocket, has(218) > 0, 1),
                part(190, 'Gasolina: ' + m.fuel + ' de ' + m.needs, m.rocket ? 'Você tem ' + has(190) : 'Depois do foguete', full, m.rocket && has(190) > 0, 2),
                part(219, 'Satélite', m.satellite ? 'Dentro do foguete' : 'Só para as três primeiras missões. Você tem ' + has(219), m.satellite, m.rocket && has(219) > 0, 3),
                el('h3', 'group', ['Lançar para']),
                ...[11, 12, 13].map((k) => go(k, 219, SATELLITES[k][0], SATELLITES[k][1], ready && m.satellite)),
                go(14, 30, winter ? 'Fazer nevar' : 'Fazer chover', 'Sem satélite. Muda o tempo por cinco horas', ready), go(15, 80, 'Abrir o sol', 'Sem satélite. Espalha as nuvens por cinco horas', ready),
                ...(m.sky.length ? [el('h3', 'group', ['Em órbita']), ...m.sky.map(orbit)] : [])]),
            el('p', 'chint', ['São dez segundos até subir. O fogo queima quem estiver a menos de quatro passos.'])];
        });
        return false;
    }

    // --- The Moon and its ruins ---
    function showShip(m) {
        openPopup('ship', 'cpanel', m, (m) => {
            const b = button('main big', [m.count ? 'Contagem regressiva…' : 'Voltar para a Terra'], () => { on.ask('ship', { tx: m.tx, ty: m.ty }); closePopup(); }); b.disabled = !m.mine || !!m.count;
            return [head('Nave de ' + (m.owner || 'alguém')), el('p', '', [m.mine ? 'O tanque ainda tem o bastante para a volta. São dez segundos até subir, e quem ficar ao lado vai junto.' : 'Só o dono e quem veio nela podem levar esta nave. Para voltar, use a cápsula de resgate no meio do campo.']), b];
        });
    }
    // glyphs draws some of the five signs on a dark strip.
    function glyphs(list, lit) {
        const k = el('canvas', 'glyphs'); k.width = list.length * 96; k.height = 96;
        const c = k.getContext('2d'); c.scale(3, 3);
        list.forEach((n, i) => { c.save(); if (n === null) { c.beginPath(); c.arc(i * 32 + 16, 16, 3, 0, 7); c.fillStyle = '#6d6688'; c.fill(); } else if (lit) Art.glyph(c, n, i * 32 + 16, 16, 9, 1); else Art.sign(c, n, i * 32 + 16, 16, 9, '#b7aed0', 1.8); c.restore(); });
        return k;
    }
    // showRuin refreshes the window of a ruin, or opens it if told to. Reports
    // whether it is there.
    function showRuin(m, open) {
        if (popup && popup.kind === 'ruin' && popup.data.kind === m.kind) { popup.data = m; popup.render(); return true; }
        if (!open) return false;
        let sure = false;
        openPopup('ruin', 'cpanel ruin', m, (m) => {
            const pick = (n) => () => on.ask('ruin_pick', { n }), out = [head(m.name)], say = (t, cls) => el('p', cls || '', [t]), marks = m.marks || [], list = m.choices || [];
            if (m.kind === 3) out.push(say(m.lines[0], 'oldwords'), ...m.lines.slice(1).map((t) => say(t))); else out.push(...m.lines.map((t) => say(t, m.kind === 8 ? 'oldline' : '')));
            if (m.kind === 1) out.push(glyphs(m.done ? marks : Array.from({ length: 5 }, (_, i) => (i < marks.length ? marks[i] : null)), true), say(m.done ? 'As cinco colunas estão acesas.' : 'Colunas acesas: ' + m.n + ' de 5. Toque nas colunas da sala, na ordem que a história conta.', 'chint'));
            if (m.kind === 2) out.push(el('div', 'lamps', marks.map((lit, i) => { const b = button('lamp' + (lit ? ' lit' : ''), [], pick(i), 'Lamparina ' + (i + 1) + (lit ? ', acesa' : ', apagada')); b.disabled = !!m.done; return b; })), say(m.done ? 'As nove estão acesas.' : marks.filter(Boolean).length + ' de 9 acesas.', 'chint'));
            if (m.kind === 3) {
                if ((m.words || []).length) out.push(el('div', 'words', m.words.map((w) => el('span', '', [w]))));
                if (!m.done) out.push(say(m.n < m.of ? 'Você leu ' + m.n + ' de ' + m.of + ' tábuas de pedra. Elas estão espalhadas pela Lua e ensinam o que cada palavra quer dizer.' : 'O que o mural diz?', 'chint'), ...(m.n < m.of ? [] : list.map((q, i) => button('main second', [q.text], pick(i)))));
            }
            if (m.kind === 4) out.push(el('div', 'scroll', list.map((q, i) => { const b = button('main', [marks[i] ? 'No prato' : 'Colocar'], pick(i)); b.disabled = !!q.off; return el('div', 'offer' + (q.off && !marks[i] ? ' no' : ''), [...(q.item ? [itemIcon(q.item)] : [itemIcon(marks[i] ? 914 : 95)]), el('div', 'grow', [el('b', '', [q.text]), el('p', 'small', [marks[i] ? 'Equilibrado' : q.item ? itemName(q.item) : 'Traga alguma coisa inventada nesse tempo'])]), b]); })));
            if (m.kind === 5) out.push(m.done ? say('O silêncio continua aqui. Agora você sabe ouvir.', 'chint') : meter('xp', m.n, 100, m.n ? 'Silêncio: ' + m.n + '%' : 'Fique no centro, sem mexer em nada'));
            if (m.kind === 6) out.push(...list.map((q, i) => { const b = button('main' + (i === 3 ? ' quit' : ''), [i === 3 ? 'Arrancar' : i === 2 ? 'Sentar' : 'Dar'], pick(i)); b.disabled = !!q.off; return el('div', 'offer' + (q.off ? ' no' : ''), [itemIcon(q.item || 914), el('div', 'grow', [el('b', '', [q.text]), el('p', 'small', [i === 3 ? 'Dá ' + q.count + ' cristais. Ele não vai se defender.' : i === 2 ? 'Quando ele estiver melhor' : itemName(q.item) + ' ×' + q.count + ' (você tem ' + has(q.item) + ')'])]), b]); }));
            if (m.kind === 7 && list.length) out.push(...(sure ? [say('Tem certeza? Você nunca mais vai poder caçar, pescar nem lutar.', 'lack')] : []), button('main big', [sure ? 'Sim, aceito a luz' : 'Aceitar a luz'], () => { if (sure) { on.ask('ruin_pick', { n: 0 }); closePopup(); } else { sure = true; popup.render(); } }), button('main second', ['Ainda não'], closePopup));
            return out;
        });
        return true;
    }

    // --- The enlightened ---
    const WISH = ['', 'Curar', 'Dar', 'Fazer companhia', 'Dar água', 'Adubar'];
    // scene is a picture with an aura. draw(c) has its origin at the feet.
    function scene(draw, h, w = 300, k = 0) {
        const pic = el('canvas', 'person'); pic.width = w; pic.height = 300;
        const c = pic.getContext('2d'), g = c.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, '#2b2a5a'); g.addColorStop(1, '#6d6bb0'); c.fillStyle = g; c.fillRect(0, 0, w, 300);
        const s = k || Math.min(5, 250 / (h + 14)); c.translate(w / 2, 276); c.scale(s, s); c.lineCap = c.lineJoin = 'round'; draw(c); return pic;
    }
    function showSoul(m, draw, h) {
        if (popup && popup.kind === 'soul') { popup.data = m; popup.render(); return; }
        openPopup('soul', 'talkbox', m, (m) => {
            const kids = [];
            if (m.max && m.hp < m.max) kids.push(meter('hp low', m.hp, m.max, m.hp + ' de ' + m.max));
            if (m.wish && !m.done) {
                const b = button('main', [WISH[m.wish] + (m.wish === 2 ? ': ' + itemName(m.item.item) : '')], () => on.ask('help', m.mob ? { npc: m.mob } : { tx: m.tx, ty: m.ty }));
                b.disabled = !!m.item && has(m.item.item) < m.item.count;
                kids.push(el('div', 'offer', [itemIcon([0, 914, m.item && m.item.item, 914, 30, 183][m.wish] || 914), el('div', 'grow', [el('b', '', ['“' + m.asks + '”'])]), ...(m.item ? [counted(m.item, has(m.item.item))] : []), b]));
            } else if (m.done && !(m.kind >= 200)) kids.push(el('p', 'chint', ['Você já ajudou aqui. Está tudo bem agora.']));
            if (m.tip) kids.push(el('p', 'tip', [m.tip]));
            return [el('div', 'talkhead', [scene(draw, h), el('div', 'grow', [el('div', 'chead', [el('span', '', [m.name]), button('', ['Fechar'], closePopup)]), el('p', 'dlgline', [m.says])])]), ...kids];
        });
    }
    // [name, what it does, ways to use it: [label, n]]
    const POWERS = [['Falar com o céu', 'Traz a chuva ou abre o sol, uma vez por dia.', [['Chuva', 1], ['Sol', 0]]], ['Acalmar', 'Por três minutos, nenhuma fera em volta ataca ninguém.', [['Usar', 0]]], ['Acender', 'Reacende e enche as fogueiras em volta.', [['Usar', 0]]],
        ['Fazer crescer', 'As plantas em volta amadurecem na hora, e o que foi colhido nasce de novo.', [['Usar', 0]]], ['Curar todos', 'Cura gente e bichos em volta de uma vez.', [['Usar', 0]]], ['Levar amigos', 'Convida quem está perto. Quem aceitar vai com você na próxima viagem pelo mapa.', [['Convidar', 0]]], ['Aurora', 'Sempre com você: as feras não atacam ninguém perto da sua luz.', []]];
    const HIDDEN_IN = ['Abismo', 'Abismo', 'Coração da Terra', 'Coração da Terra', 'Jardim das Estrelas', 'Jardim das Estrelas', 'Jardim das Estrelas'];
    const countBits = (n) => { let t = 0; for (; n; n >>= 1) t += n & 1; return t; };
    const formPics = new Map();
    function formPic(form) {
        const key = form + '|' + S.look + S.side;
        if (!formPics.has(key)) {
            const k = el('canvas'), person = Art.isPerson(form); k.width = k.height = 104;
            const c = k.getContext('2d'), h = Art.formTop(form), s = person ? 1.9 : Math.min(2.1, 88 / (h + 8)); c.translate(52, 97); c.scale(s, s); c.lineCap = c.lineJoin = 'round';
            if (person) Art.human(c, form ? Art.formLook(form, S.look) : Art.dressed(S.look, 0, S.side), { dir: 'down', idle: 1 }); else Art.creature(c, form, 1, false, S.side);
            formPics.set(key, k);
        }
        return formPics.get(key);
    }
    let lightTab = 'power';
    function showLight(m) {
        openPopup('light', 'cpanel light10', m, () => {
            const l = S.light || m, tabs = el('div', 'tabs', [['power', 'Poderes'], ['form', 'Formas']].map(([id, label]) => button('tab' + (lightTab === id ? ' on' : ''), [label], () => { lightTab = id; popup.render(); })));
            const sum = el('p', 'chint', ['Você ajudou ' + l.helped + (l.helped === 1 ? ' ser vivo.' : ' seres vivos.') + (l.next ? ' Mais ' + l.next + (l.portals ? ' e a natureza mostra outro portal.' : ' e a natureza mostra um portal.') : '') + ' Segredos do universo: ' + countBits(l.secrets) + ' de 7.']);
            if (lightTab === 'power') {
                const rows = POWERS.map(([name, text, ways], i) => {
                    if (!(l.secrets >> i & 1)) return el('div', 'offer no', [itemIcon(914), el('div', 'grow', [el('b', '', ['Um segredo']), el('p', 'small', ['Está guardado em: ' + HIDDEN_IN[i]])])]);
                    return el('div', 'offer', [itemIcon(914), el('div', 'grow', [el('b', '', [name]), el('p', 'small', [i === 0 && !l.sky ? 'Você já falou com o céu hoje. Amanhã ele escuta de novo.' : text])]), ...ways.map(([label, n]) => { const b = button('main', [label], () => { on.ask('power', { know: i, n }); closePopup(); }); b.disabled = i === 0 && !l.sky; return b; })]);
                });
                const doors = (l.portals || []).map((p) => el('div', 'offer', [itemIcon(914), el('div', 'grow', [el('b', '', [p.name]), el('p', 'small', ['Portal conhecido'])]), button('main', ['Ir ao portal'], () => on.blink(p.tx, p.ty + 1))]));
                return [head('A sua luz'), tabs, sum, el('div', 'scroll', [...rows, ...(doors.length ? [el('h3', 'group', ['Portais']), ...doors] : [])]), button('main', ['Abrir o mapa para viajar'], () => { closePopup(); openMenu('map'); })];
            }
            const form = (n, name) => { const b = button('make' + (l.form === n ? ' on' : ''), [formPic(n), el('span', '', [name])], () => on.ask('form', { n })); b.setAttribute('aria-pressed', String(l.form === n)); return b; };
            const beasts = Object.keys(BEAST).map(Number).filter((n) => Art.MOBS[n]), wild = beasts.filter((n) => n > 12 && n < 21 || n === 2 || n > 7 && n < 12);
            return [head('A sua luz'), tabs, el('p', 'chint', ['Escolha uma aparência. O brilho em volta de você continua sempre.']), el('div', 'scroll', [el('div', 'makes forms', [form(0, 'Você')]),
                el('h3', 'group', ['Povos']), el('div', 'makes forms', [form(111, 'Elfo'), form(112, 'Kitsune'), form(113, 'Anão'), form(114, 'Tengu')]),
                el('h3', 'group', ['Animais']), el('div', 'makes forms', [form(101, 'Galinha'), form(102, 'Vaca'), ...wild.map((n) => form(n, BEAST[n]))]),
                el('h3', 'group', ['Seres da noite e das profundezas']), el('div', 'makes forms', beasts.filter((n) => !wild.includes(n)).map((n) => form(n, n > 20 && n < 23 ? 'Dragão do ' + (n > 21 ? 'Leste' : 'Oeste') : BEAST[n]))),
                ...[0, 1].flatMap((side) => [el('h3', 'group', ['Gente do ' + (side ? 'Leste' : 'Oeste')]), el('div', 'makes forms', W.eras.map((name, era) => (era ? form(120 + 2 * era + side, name) : null)).filter(Boolean))])])];
        });
    }
    function lightChanged() { if (popup && popup.kind === 'light') popup.render(); }
    const glowing = (c) => { Art.aura(c, 1, 46); Art.human(c, Art.dressed(S.look, 0, S.side), { dir: 'down', idle: 1 }); Art.motes(c, 1, 46); };
    function dawned() {
        openPopup('dawned', 'talkbox', null, () => [el('div', 'talkhead', [scene(glowing, 46), el('div', 'grow', [el('div', 'chead', [el('span', '', ['Um ser iluminado']), button('', ['Fechar'], closePopup)]),
            el('p', 'dlgline', ['Você sabe tudo o que as pessoas já descobriram, entende todas as línguas, e nada mais fere você. Também não pode mais ferir ninguém.'])])]),
        ...[['Viaje', 'abra o mapa, clique em qualquer lugar e vá na hora'], ['Converse', 'com bichos, feras, árvores e plantas: chegue perto e aperte E, ou clique'], ['Ajude', 'cure, alimente, faça companhia. A cada três ajudas a natureza conta onde fica um mundo escondido'], ['Mude de forma', 'na tecla G ou no botão “A sua luz”'], ['Descubra', 'os sete segredos do universo, que também são poderes']].map(([b, t]) => el('p', 'way', [el('b', '', [b]), ' ' + t + '.'])),
        button('main big', ['Começar'], closePopup)]);
        popup.root.querySelector('.main').focus();
    }
    function showSecret(m) {
        openPopup('secret', 'talkbox', m, (m) => [el('div', 'talkhead', [scene((c) => { Art.secretBase(c); Art.secretLight(c, 1, false); }, 50), el('div', 'grow', [el('div', 'chead', [el('span', '', ['Segredo ' + m.have + ' de ' + m.of]), button('', ['Fechar'], closePopup)]), el('p', 'dlgline', [m.says])])]),
            el('p', 'chint', [POWERS[m.id][0] + ': ' + POWERS[m.id][1]]), button('main big', [m.have === m.of ? 'Agora eu sei' : 'Seguir'], closePopup)]);
        popup.root.querySelector('.main').focus();
    }
    function showInvite(m) {
        openPopup('invite', 'talkbox', m, (m) => [head(m.name + ' estende a mão'), el('p', '', ['Quer viajar com ' + m.name + '? Fique perto: vocês chegam juntos, num piscar de olhos.']),
            el('div', 'foot', [button('main big', ['Segurar a mão'], () => { on.ask('accept', { to: m.from }); closePopup(); }), button('main second', ['Agora não'], closePopup)])]);
        popup.root.querySelector('.main').focus();
    }
    const beastName = (t) => BEAST[t] || 'criatura';

    const NET_TABS = [['helper', 'Assistente'], ['mine', 'Minhas coisas'], ['books', 'Biblioteca'], ['mail', 'Recados'], ['market', 'Mercado'], ['clans', 'Clãs'], ['sky', 'Céu']];
    let netTab = 'mine', mailTo = '', mailText = '', robotOpen = '';
    const THING = { 1: ['Fábrica', 176], 2: ['Poço de petróleo', 189], 3: ['Robô', 216], 4: ['Barraca', 116], 5: ['Sua horta', 75], 6: ['Central de automação', 228], 7: ['Horta vertical', 233] };
    function netThing(t, can) {
        const [name, icon] = t.name ? [t.name, 227] : THING[t.kind], r = t.kind === 1 && t.make && W.recipes.find((x) => x.id === t.make), key = t.tx + ',' + t.ty, open = robotOpen === key;
        const says = t.kind === 1 ? (r ? (t.on ? 'Fazendo ' : 'Parada. Faria ') + itemName(r.out.item).toLowerCase() : 'Sem trabalho escolhido') : t.kind === 2 ? (t.on ? 'Tirando petróleo' : 'Cheio')
            : t.kind === 6 ? (!t.on ? 'Desligada, sem energia' : t.of ? t.n + ' de ' + t.of + ' pedidos em dia' : 'Sem pedidos') : t.kind === 7 ? (t.make ? 'Plantado: ' + itemName(W.crops[t.make - 1].item).toLowerCase() + (t.on ? '' : ', parada sem energia') : 'Vazia')
            : t.kind === 3 ? (t.name ? ANDROID_SAYS : ROBOT_SAYS)[t.state].slice(0, -1) : t.kind === 4 ? (t.on ? 'Com ofertas à mostra' : 'Sem ofertas')
                : (t.n ? t.n + (t.n > 1 ? ' prontas para colher' : ' pronta para colher') : 'Nada para colher ainda') + (t.dry ? ', ' + t.dry + ' com sede' : ', tudo regado');
        const kids = [itemIcon(t.kind === 1 && r ? r.out.item : t.kind === 7 && t.make ? W.crops[t.make - 1].item : icon), el('div', 'grow', [el('b', '', [name + (t.kind === 3 && t.job ? ': ' + jobName(t).toLowerCase() : '')]), el('p', 'small', [says + (t.kind === 6 ? '' : t.kind !== 5 ? '. Guardado: ' + t.n + ' de ' + t.of + (t.kind === 4 ? ' lugares' : '') : ', de ' + t.of + (t.of > 1 ? ' plantas' : ' planta'))])])];
        if (t.kind === 3) kids.push(button('main', [open ? 'Pronto' : 'Programar'], () => { robotOpen = open ? '' : key; popup.render(); }));
        kids.push(button('main second', ['Ir até lá'], () => { on.goTo([(t.tx + 0.5) * 32, (t.ty + 1.5) * 32]); closePopup(); }));
        const row = el('div', 'offer', kids);
        return open && t.kind === 3 ? [row, t.name ? androidPicker(t, can) : jobPicker(t.tx, t.ty, t.job)] : [row];
    }

    // --- The assistant ---
    // It answers from what the client already knows; only where things are is
    // asked of the server.
    const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/ +/g, ' ').trim();
    const BEAST = { 2: 'Lobo', 3: 'Esqueleto', 4: 'Ogro', 5: 'Yeti', 6: 'Vampiro', 7: 'Fantasma', 8: 'Javali', 9: 'Urso', 10: 'Onça', 11: 'Morcego', 12: 'Golem', 13: 'Coelho', 14: 'Veado', 15: 'Mamute', 16: 'Dente-de-sabre', 17: 'Tigre', 18: 'Auroque', 19: 'Cavalo selvagem', 20: 'Galinha-do-mato', 21: 'Dragão', 22: 'Dragão', 23: 'Vigia', 24: 'Filhote', 25: 'Gato sem dono', 26: 'Rato' };
    const QUESTIONS = [['learn', 'O que aprendo agora?'], ['needs', 'O que precisa de mim?'], ['sky', 'Como fica o tempo?'], ['people', 'Onde estão os outros?']];
    let helper = { about: '', text: '', item: 0, like: [], spots: null };
    function about(item, like) {
        Object.assign(helper, { about: 'item', item, like: like || [], spots: null });
        on.ask('find', { item }); popup.render();
    }
    // understand finds what a question is about.
    function understand(text) {
        const q = ' ' + plain(text) + ' ', names = Object.keys(ITEM_NAME).map((id) => [Number(id), plain(ITEM_NAME[id])]);
        if (q.trim().length < 2) return;
        const said = names.filter(([, n]) => q.includes(' ' + n + ' ') || q.includes(' ' + n + 's ')).sort((a, b) => b[1].length - a[1].length);
        if (said.length) { about(said[0][0], said.slice(1, 5).map((n) => n[0])); return; }
        const topic = /\b(tempo|chuva|chove|chover|neve|sol|tempestade|clima|previsao)\b/.test(q) ? 'sky' : /\b(aprend\w*|sab\w*|descobr\w*|estud\w*|era)\b/.test(q) ? 'learn' : /\b(quem|amig\w*|jogador\w*|outros|pessoas)\b/.test(q) ? 'people' : /\b(precis\w*|falta\w*|agora|tarefa\w*|cuidar)\b/.test(q) ? 'needs' : '';
        const words = q.trim().split(' ').filter((w) => w.length > 2 && !['onde', 'como', 'tem', 'faco', 'fazer', 'faz', 'acho', 'achar', 'encontro', 'encontrar', 'para', 'que', 'uma', 'uns', 'umas', 'dos', 'das', 'mais', 'quero', 'pego', 'pegar'].includes(w)).map((w) => (w.length > 4 ? w.replace(/s$/, '') : w));
        const near = words.length ? names.map(([id, n]) => [id, words.filter((w) => n.includes(w)).length, n.length]).filter((n) => n[1]).sort((a, b) => b[1] - a[1] || a[2] - b[2]) : [];
        if (near.length && !topic) { about(near[0][0], near.slice(1, 6).map((n) => n[0])); return; }
        const k = words.length && W.tree.find((k) => words.every((w) => plain(k.name).includes(w)));
        if (!topic && k) { helper.about = 'know'; helper.know = k.id; } else helper.about = topic || 'lost';
        popup.render();
    }
    // way says how far a place is, and in which direction.
    function way(x, y) {
        const [mx, my] = S.above([S.me.x, S.me.y]), [ax, ay] = S.above([x, y]), dx = ax - mx, dy = ay - my, n = Math.round(Math.hypot(dx, dy) / 32);
        if (n < 3) return 'aqui do lado';
        return n + ' passos para ' + ['o leste', 'o sudeste', 'o sul', 'o sudoeste', 'o oeste', 'o noroeste', 'o norte', 'o nordeste'][Math.round(Math.atan2(dy, dx) / Math.PI * 4 + 8) % 8];
    }
    const spotRow = (icon, title, text, x, y) => el('div', 'offer', [icon, el('div', 'grow', [el('b', '', [title]), el('p', 'small', [text ? text + ', ' + way(x, y) : way(x, y)])]), button('main', ['Mostrar o caminho'], () => { on.goTo([x, y]); closePopup(); })]);
    const ideaRow = (k) => el('div', 'offer', [knowIcon(k.id), el('div', 'grow', [el('b', '', [k.name + (k.book ? ' (livro)' : '')]), el('p', 'small', [k.text]), ...k.practice.map((p) => { const have = Math.min(p.n, S.know.did[p.key] || 0); return meter('xp', have, p.n, p.text + ': ' + have + ' de ' + p.n); })])]);
    const ANSWERS = {
        item() {
            const id = helper.item, out = [el('div', 'offer', [itemIcon(id), el('div', 'grow', [el('b', '', [itemName(id)]), el('p', 'small', [(ITEM_INFO[id] ? ITEM_INFO[id] + ' ' : '') + (has(id) ? 'Você tem ' + has(id) + ' na bolsa.' : '')])])])];
            for (const r of W.recipes.filter((q) => q.out.item === id)) {
                const known = S.know.known.has(r.know), k = knowOf(r.know), lack = lacks(k);
                out.push(el('div', 'offer', [itemIcon(id), el('div', 'grow', [el('b', '', [known ? 'Você sabe fazer: ' + PLACE[r.at || 0].toLowerCase() : 'Para fazer, aprenda ' + k.name]), known ? el('div', 'needs', r.in.map((i) => counted(i, has(i.item)))) : el('p', 'small', [lack.length ? 'Antes: ' + lack.map(knowName).join(', ') : 'Você já pode aprender isso'])])]));
            }
            const crop = W.crops.find((q) => q.item === id || q.seed === id);
            if (crop) out.push(el('p', 'chint', [itemName(crop.item) + ' cresce ' + seasonsOf(crop) + (crop.seasons.includes(S.sky.season) ? ', e agora dá para plantar.' : '. Agora não é a estação, a não ser na horta vertical.')]));
            if (!helper.spots) out.push(el('p', 'chint', ['Procurando…']));
            else if (!helper.spots.length) out.push(el('p', 'chint', ['Não vi isso em nenhum lugar por onde você passou.']));
            else out.push(el('h3', 'group', ['Onde encontrar']), ...helper.spots.map((s) => spotRow(itemIcon(id), ['', 'Você guardou ' + s.n, 'Na natureza', (BEAST[s.n] || 'Um animal') + ' deixa isso', (s.who || 'Alguém do clã') + ' troca', 'Na barraca de ' + s.who][s.kind], '', s.x, s.y)));
            if (helper.like.length) out.push(el('h3', 'group', ['Ou você quis dizer']), el('div', 'asks', helper.like.map((i) => button('make', [itemIcon(i), el('span', '', [itemName(i)])], () => about(i, helper.like.filter((x) => x !== i).concat(id))))));
            return out;
        },
        know: () => [ideaRow(knowOf(helper.know)), el('p', 'chint', [S.know.known.has(helper.know) ? 'Você já sabe isso.' : lacks(knowOf(helper.know)).length ? 'Antes: ' + lacks(knowOf(helper.know)).map(knowName).join(', ') : 'Você já pode aprender isso.'])],
        learn() { const list = nextIdeas().slice(0, 5); return list.length ? [el('p', 'chint', ['O que está mais perto de você descobrir:']), ...list.map(ideaRow)] : [el('p', 'chint', ['Você já sabe tudo o que se sabe por aqui!'])]; },
        needs(m) {
            const out = [], say = (t, text, icon) => out.push(spotRow(itemIcon(icon || (t.name ? 227 : THING[t.kind][1])), t.name || THING[t.kind][0], text, (t.tx + 0.5) * 32, (t.ty + 1.5) * 32));
            for (const t of m.things) {
                if (t.kind === 5) { if (t.n) say(t, t.n + ' para colher'); else if (t.dry) say(t, t.dry + ' com sede'); }
                else if (t.kind === 1 && !t.on) say(t, t.make ? 'parada, falta material ou espaço' : 'sem trabalho escolhido');
                else if (t.kind === 2 && !t.on) say(t, 'cheio');
                else if (t.kind === 3 && (t.state === 3 || t.state === 4 || !t.job)) say(t, ['sem trabalho', '', '', 'base cheia', 'sem energia'][t.state] || 'sem trabalho');
                else if (t.kind === 4 && !t.on) say(t, 'sem ofertas');
                else if (t.kind === 6 && (!t.on || t.n < t.of)) say(t, t.on ? (t.of - t.n) + (t.of - t.n > 1 ? ' pedidos esperando' : ' pedido esperando') : 'desligada');
                else if (t.kind === 7 && !t.on) say(t, t.make ? 'sem energia' : 'vazia');
            }
            if (S.hp < S.maxHP * 0.5) out.unshift(el('p', 'chint', ['Você está com pouca energia: coma alguma coisa ou descanse.']));
            const mail = m.mail.filter((l) => !l.ago).length;
            if (mail) out.push(el('p', 'chint', [mail > 1 ? 'Há ' + mail + ' recados de hoje para você.' : 'Há um recado de hoje para você.']));
            return out.length ? out : [el('p', 'chint', ['Está tudo em ordem. Aproveite o dia!'])];
        },
        sky(m) {
            const now = WEATHERS[S.sky.weather].toLowerCase(), out = [el('p', 'dlgline', ['Agora: ' + now + '. ' + (S.time >= 20 / 24 || S.time < 6 / 24 ? 'É noite, fique perto da luz.' : 'As feras saem às 20h.')])];
            if (m.weather) out.push(...NET.sky({ weather: m.weather, sky: [] }).slice(0, 2)); else out.push(el('p', 'chint', ['Para saber dos próximos dias, preciso de um satélite que olhe o tempo.']));
            const bad = (m.weather || []).find((s, i) => i && s.kind === 3);
            if (bad) out.push(el('p', 'chint', ['Vem tempestade: não fique debaixo de árvores.']));
            return out;
        },
        people() {
            const seen = new Map(); for (const o of S.others.values()) seen.set(o.name, o); for (const p of S.gps) if (!seen.has(p.name)) seen.set(p.name, p);
            const face = (o) => (o.look ? person(Art.dressed(o.look, o.wear || 0, o.side || 0), 'head', 90) : itemIcon(215));
            return seen.size ? [...seen.values()].map((o) => spotRow(face(o), o.name, '', o.x, o.y)) : [el('p', 'chint', ['Não vejo mais ninguém. Com um satélite de mapa, eu acho as pessoas no mundo inteiro.'])];
        },
        lost: () => [el('p', 'chint', ['Não entendi. Pergunte por uma coisa, como “onde tem ferro” ou “como faço pão”, ou escolha na lista.'])],
    };
    function found(m) { if (m.item !== helper.item) return; helper.spots = m.spots || []; if (popup && popup.kind === 'net') popup.render(); }

    const NET = {
        helper(m) {
            const box = el('input'); box.type = 'text'; box.maxLength = 60; box.value = helper.text; box.placeholder = 'Onde tem ferro? Como faço pão?'; box.setAttribute('aria-label', 'Pergunta'); box.oninput = () => { helper.text = box.value; };
            box.onkeydown = (e) => { if (e.key === 'Enter') understand(helper.text); };
            const all = choices(Object.keys(ITEM_NAME).map(Number), helper.about === 'item' ? helper.item : 0, 'Escolher uma coisa', (id) => about(id));
            all.prepend(el('option', '', ['ou escolha uma coisa'])); all.options[0].value = 0; if (helper.about !== 'item') all.value = 0;
            const asks = QUESTIONS.map(([id, text]) => button('tab' + (helper.about === id ? ' on' : ''), [text], () => { helper.about = id; popup.render(); }));
            return [el('div', 'offerset mail', [itemIcon(912), box, button('main', ['Perguntar'], () => understand(helper.text)), all]), el('div', 'tabs', asks),
                ...(helper.about ? ANSWERS[helper.about](m) : [el('p', 'dlgline', ['Oi' + (S.name ? ', ' + S.name : '') + '! Pergunte onde encontrar uma coisa, como fazer, ou o que há para fazer agora.']), el('p', 'chint', ['Com sinal, também traduzo na hora o que o povo do ' + (S.side ? 'Oeste' : 'Leste') + ' diz.'])])];
        },
        mine: (m) => (m.things.length ? m.things.flatMap((t) => netThing(t, m.can || [])) : [el('p', 'chint', ['Fábricas, poços, robôs, barracas e a horta aparecem aqui quando você tiver.'])]),
        books(m) {
            const out = m.library.map((b) => {
                const k = knowOf(b.know), known = b.known || S.know.known.has(b.know), lack = lacks(k), study = button('main', ['Estudar'], () => on.ask('net_study', { know: b.know }));
                study.disabled = known || !b.ready;
                return el('div', 'offer' + (study.disabled ? ' no' : ''), [itemIcon(W.bookBase + b.know), el('div', 'grow', [el('b', '', [k.name]), el('p', 'small', [known ? 'Você já sabe' : !S.know.known.has(43) ? 'Primeiro é preciso aprender a ler' : lack.length ? 'Antes: ' + lack.map(knowName).join(', ') : k.text]), el('p', 'small', ['Posto na rede por ' + b.by])]), study]);
            });
            if (!out.length) out.push(el('p', 'chint', ['A biblioteca ainda está vazia. Quem sabe Internet pode pôr o primeiro livro.']));
            if (S.know.known.has(138)) {
                const mine = bagItems().filter(([id]) => id > W.bookBase && !m.library.some((b) => W.bookBase + b.know === id));
                if (mine.length) out.push(el('h3', 'group', ['Pôr na rede um livro da bolsa']), ...mine.map(([id]) => el('div', 'offer', [itemIcon(id), el('div', 'grow', [el('b', '', [itemName(id)]), el('p', 'small', ['O livro sai da sua bolsa e fica para todos'])]), button('main', ['Pôr na rede'], () => on.ask('net_put', { know: id - W.bookBase }))])));
            }
            return out;
        },
        mail(m) {
            if (!S.name) return [el('p', 'chint', ['Entre com uma conta para mandar e receber recados.'])];
            if (!m.people.includes(mailTo)) mailTo = m.people[0] || '';
            const sel = el('select', '', m.people.map((n) => { const o = el('option', '', [n]); o.value = n; return o; })); sel.value = mailTo; sel.setAttribute('aria-label', 'Para quem'); sel.onchange = () => { mailTo = sel.value; };
            const box = el('input'); box.type = 'text'; box.maxLength = 160; box.value = mailText; box.placeholder = 'Escreva um recado'; box.oninput = () => { mailText = box.value; };
            const send = () => { if (!mailText.trim() || !mailTo) return; on.ask('net_mail', { to: mailTo, text: mailText }); mailText = ''; };
            box.onkeydown = (e) => { if (e.key === 'Enter') send(); };
            const ago = (n) => (n > 1 ? 'há ' + n + ' dias' : n ? 'ontem' : 'hoje');
            return [m.people.length ? el('div', 'offerset mail', [sel, box, button('main', ['Enviar'], send)]) : el('p', 'chint', ['Ainda não há mais ninguém no mundo para receber um recado.']),
                ...m.mail.map((l) => el('div', 'offer letter', [el('div', 'grow', [el('b', '', [l.from]), el('small', '', [' ' + ago(l.ago) + (l.foreign ? ', em outra língua' : '')]), el('p', '', [l.text])]), ...(m.people.includes(l.from) ? [button('main second', ['Responder'], () => { mailTo = l.from; popup.render(); popup.body.querySelector('.mail input').focus(); })] : [])])),
                ...(m.mail.length ? [] : [el('p', 'chint', ['Nenhum recado para você.'])])];
        },
        market: (m) => (m.market.length ? [el('p', 'chint', ['O que você comprar chega voando, na mesma hora.']), ...m.market.flatMap((s) => [el('h3', 'group', ['Barraca de ' + s.owner]), ...s.offers.map((o, i) => deal(o.give, o.want, 'Comprar', () => on.ask('stall_buy', { tx: s.tx, ty: s.ty, n: i }), o.left))])] : [el('p', 'chint', ['Nenhuma barraca tem ofertas agora.'])]),
        clans: (m) => [0, 1].flatMap((side) => [el('h3', 'group', [side ? 'Clã do Leste' : 'Clã do Oeste']), ...m.clans.filter((q) => q.side === side).map((p) => el('div', 'offer', [el('div', 'grow', [el('b', '', [p.name]), el('p', 'small', [p.role])]), button('main', ['Chamar'], () => on.ask('talk', { npc: p.npc }))]))]),
        sky: (m) => [
            ...(m.weather ? [el('h3', 'group', ['Previsão do tempo']), el('div', 'spells', m.weather.map((s, i) => el('div', 'spell', [el('b', '', [WEATHERS[s.kind]]), el('small', '', [!i ? 'agora' : s.in >= 48 ? 'em ' + Math.round(s.in / 24) + ' dias' : 'em ' + (s.in || 'menos de 1') + (s.in > 1 ? ' horas' : ' hora')])])))] : []),
            ...(m.map ? [el('h3', 'group', ['Mapa do mundo']), el('div', 'offer', [itemIcon(167), el('div', 'grow', [el('b', '', ['Fotos do satélite']), el('p', 'small', ['Clareia o mapa inteiro, com aldeias e covis'])]), button('main', ['Baixar'], () => on.ask('net_map'))])] : []),
            el('h3', 'group', ['Em órbita']), ...(m.sky.length ? m.sky.map(orbit) : [el('p', 'chint', ['Ainda não há satélites. Quem lançar o primeiro ajuda o mundo inteiro.'])])],
    };
    function showNet(m) {
        for (const k of ['things', 'library', 'mail', 'people', 'clans', 'market', 'sky']) m[k] = m[k] || [];
        if (popup && popup.kind === 'net') { popup.data = m; popup.render(); return true; }
        robotOpen = '';
        openPopup('net', 'cpanel net', m, (m) => {
            const list = NET_TABS.filter(([id]) => (id === 'helper' ? m.helper : m.online || id === 'mine')), now = list.some(([id]) => id === netTab) ? netTab : 'mine';
            return [head(m.phone ? 'Celular' : 'Computador'), el('div', 'tabs', list.map(([id, name]) => button('tab' + (id === now ? ' on' : ''), [name], () => { netTab = id; popup.render(); }))),
                ...(m.online ? [] : [el('p', 'chint', ['Sem sinal. Para a internet, ponha uma antena ligada na energia a até sessenta passos daqui.'])]), el('div', 'scroll', NET[now](m))];
        });
        return false;
    }

    function showShelf(m) {
        if (popup && popup.kind === 'shelf' && popup.data.tx === m.tx && popup.data.ty === m.ty) { popup.data = m; popup.render(); return true; }
        openPopup('shelf', 'cpanel', m, (m) => {
            const act = (t, know) => () => on.ask(t, { tx: m.tx, ty: m.ty, know });
            const rows = m.books.map((b) => {
                const k = knowOf(b.know), known = b.known || S.know.known.has(b.know), lack = lacks(k), study = button('main', ['Estudar'], act('shelf_study', b.know));
                study.disabled = known || !b.ready;
                return el('div', 'offer' + (study.disabled ? ' no' : ''), [itemIcon(W.bookBase + b.know), el('div', 'grow', [el('b', '', [k.name + (b.n > 1 ? ' ×' + b.n : '')]),
                    el('p', 'small', [known ? 'Você já sabe' : !S.know.known.has(43) ? 'Primeiro é preciso aprender a ler' : lack.length ? 'Antes: ' + lack.map(knowName).join(', ') : k.text])]),
                ...(m.mine ? [button('main second', ['Tirar'], act('shelf_take', b.know))] : []), study]);
            });
            const mine = bagItems().filter(([id]) => id > W.bookBase).map(([id, n]) => el('div', 'offer', [itemIcon(id), el('div', 'grow', [el('b', '', [itemName(id) + (n > 1 ? ' ×' + n : '')])]), button('main', ['Deixar aqui'], act('shelf_put', id - W.bookBase))]));
            return [head(m.mine ? 'Sua estante' : 'Estante de ' + m.owner), el('p', 'chint', ['Quem sabe ler pode estudar aqui de graça. O livro continua na estante para os próximos.']),
                el('div', 'scroll', [...(rows.length ? rows : [el('p', 'chint', ['A estante está vazia.'])]), ...(mine.length ? [el('h3', 'group', ['Livros na sua bolsa']), ...mine] : [])])];
        });
        return false;
    }

    // fainted tells the player what running out of energy cost them.
    function fainted(m) {
        if (first) return;
        closePopup();
        const lines = ['Sua energia acabou, e você acordou ' + (m.where || 'no acampamento') + '. Você ainda está sem forças: coma alguma coisa e descanse.'];
        if (m.lost) lines.push('Parte do que você carregava ficou numa trouxa, no lugar onde você caiu. A seta amarela mostra onde.');
        const ok = button('main big', ['Levantar'], () => { first.remove(); first = null; });
        const pic = el('canvas', 'person'); pic.width = 300; pic.height = 300;
        const c = pic.getContext('2d'); c.scale(5, 5); c.translate(30, 46); c.lineCap = c.lineJoin = 'round';
        Art.campfire(c); Art.flame(c, 1.2, 1);
        first = el('div', 'overlay show wake', [el('div', 'panel window talkbox', [el('div', 'talkhead', [pic,
            el('div', 'grow', [el('h2', '', ['Você acordou']), ...lines.map((l) => el('p', 'dlgline', [l])), ok])])])]);
        document.body.append(first);
        ok.focus();
    }

    // =====================================================================
    // Character creator
    // =====================================================================
    const FIELD_ROWS = [
        ['skin', 'Pele'],
        ['style', 'Cabelo', 'head', ['Curto', 'Espetado', 'Cacheado', 'Raspado', 'Comprido', 'Rabo de cavalo', 'Tranças', 'Coque', 'Chanel']],
        ['hair', 'Cor do cabelo'],
        ['outfit', 'Roupa', 'full', ['Camisa', 'Macacão', 'Vestido', 'Colete']],
        ['shirt', 'Cor da roupa'],
        ['pants', 'Segunda cor'],
        ['hat', 'Acessório', 'head', ['Nenhum', 'Chapéu de palha', 'Faixa', 'Lenço', 'Laço', 'Flores']],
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
            el('div', 'right', [...rows.map((r) => r.root), el('p', 'chint', ['No começo todos vestem peles. Estas roupas aparecem quando você aprender a tecer.'])]),
        ]);
        return { root, stop: () => cancelAnimationFrame(timer) };
    }
    function stopCreator() { if (creator) { creator.stop(); creator = null; } }

    // begin asks a new player who they are and where they want to live.
    let first = null;
    function begin(code, chooseLook, chooseSide) {
        const show = (title, kids, cls) => {
            if (first) first.remove();
            first = el('div', 'overlay show', [el('div', 'panel window ' + cls, [el('h2', '', [title]), ...kids])]);
            document.body.append(first);
        };
        const finish = () => { if (first) first.remove(); first = null; };
        const sides = () => {
            if (!chooseSide) { finish(); return; }
            const card = (side, name, text) => {
                const pic = el('canvas'); pic.width = 720; pic.height = 420;
                sideScene(pic, side, code);
                return button('sidecard', [pic, el('b', '', [name]), el('p', '', [text])], () => { on.begin(side); finish(); });
            };
            show('Onde você nasceu?', [el('div', 'sidecards', [
                card(0, 'Oeste', 'Carvalhos, bétulas e pinheiros. À noite, o dente-de-sabre ronda a floresta.'),
                card(1, 'Leste', 'Cerejeiras, bambuzais e cedros. À noite, o tigre anda sem fazer barulho.')]),
            el('p', 'chint', ['Cada lado tem o seu clã e evolui no seu tempo. Mais tarde você pode atravessar o gelo do norte a pé, ou o mar de barco.'])], 'sidebox');
        };
        if (!chooseLook) { sides(); return; }
        const made = buildCreator(code, chooseSide ? 'Continuar' : 'Jogar', (look) => { made.stop(); code = look; on.look(look); sides(); });
        show('Quem é você?', [el('div', 'body', [made.root])], 'menu');
    }
    // sideScene draws a small camp of one side of the world.
    function sideScene(pic, side, code) {
        const c = pic.getContext('2d'), art = side ? Art : West;
        c.scale(1.5, 1.5); c.lineCap = c.lineJoin = 'round';
        Art.setSeason(0, side);
        Art.ground(c, 0, 0, 16, (x, y) => (y > 7.4 && x > 9 ? Art.WATER : y > 6.6 && x > 8 ? Art.SAND : Art.GRASS), () => 0);
        const put = (x, y, f) => { c.save(); c.translate(x, y); f(); c.restore(); };
        for (let i = 0; i < 9; i++) put(18 + i * 56, 84 + (i * 37 % 22), () => art.tree(c, i + 1, Art.GRASS));
        put(120, 190, () => Art.home(c, 1, 3, 3, 1, side, false));
        put(250, 226, () => { Art.campfire(c); Art.flame(c, 0.7, 1); });
        put(205, 232, () => Art.human(c, Art.dressed(code, 0, side), { dir: 'right', idle: 1 }));
        put(296, 234, () => Art.human(c, Art.folkLook(side, 1, 1), { dir: 'left', idle: 1 }));
        put(390, 196, () => Art.MOBS[side ? 20 : 13](c, 1, false));
        Art.setSeason(S ? S.sky.season : 0, S ? S.here : 0);
    }

    // =====================================================================
    // Title scene, behind the login card
    // =====================================================================
    // A night by the fire: the West on one side, the East on the other.
    function titleScene(canvas) {
        const draw = () => {
            if (!document.getElementById('auth')) { removeEventListener('resize', draw); return; }
            const dpr = devicePixelRatio || 1, w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
            canvas.width = w; canvas.height = h;
            const z = h / 480, c = canvas.getContext('2d'), W2 = w / z, tw = Math.ceil(W2 / 32), mid = tw / 2, n = 8;
            c.scale(z, z);
            const kind = (x, y) => { const d = Math.abs(x - mid + Math.sin(y / 2) * 0.7); return d < 1.5 && y < 7 ? Art.WATER : d < 2.3 && y < 7.8 ? Art.SAND : Math.hypot(x - mid, (y - 11.4) * 1.6) < 6 ? Art.DIRT : Art.GRASS; };
            for (let y = 0; y < 16; y += n) for (let x = 0; x < tw + n; x += n) {
                c.save(); c.beginPath(); c.rect(x * 32, y * 32, n * 32, n * 32); c.clip();
                Art.ground(c, x, y, n, kind, () => 0); c.restore();
            }
            const things = [], add = (x, y, f) => things.push([y, x, f]);
            for (let x = 0; x < tw + 1; x += 1.3) {
                const i = Math.round(x * 2), art = x < mid ? West : Art, far = Math.abs(x - mid);
                if (far > 3) add(x + Art.hash(i, 1, 1) * 0.6, 2.6 + Art.hash(i, 2, 1) * 1.6, (k) => art.tree(k, i, Art.GRASS));
                if (far > 9.5) add(x, 5.6 + Art.hash(i, 4, 1) * 2, (k) => art.tree(k, i + 5, Art.GRASS));
                if (far > 11) add(x, 14.4 + Art.hash(i, 3, 1), (k) => art.tree(k, i + 3, Art.GRASS));
            }
            add(mid - 7.4, 8.6, (k) => Art.home(k, 1, 3, 3, 1, 0, true)); add(mid + 7.4, 8.6, (k) => Art.home(k, 1, 3, 3, 1, 1, true));
            add(mid - 11, 11.4, (k) => Art.home(k, 1, 3, 3, 2, 0, true)); add(mid + 11, 11.4, (k) => Art.home(k, 1, 3, 3, 2, 1, true));
            const cast = [[-5.6, 11, '014310140', 'right', 0, 0], [-6.4, 12.8, '125424144', 'right', 1, 0], [-7.7, 11.7, '132021131', 'right', 0, 0], [5.7, 11.2, '041002035', 'left', 1, 1], [6.6, 12.9, '156123157', 'left', 0, 1], [7.7, 11.9, '023614222', 'left', 0, 1]];
            for (const [x, y, code, dir, wear, side] of cast) add(mid + x, y, (k) => Art.human(k, Art.dressed(code, wear, side), { dir, idle: 1 }));
            add(mid, 14.7, (k) => { k.scale(1.5, 1.5); Art.bonfire(k); Art.flame(k, 1.3, 2); });
            for (let i = 0; i < 34; i++) { const x = mid + (Art.hash(i, 1, 8) - 0.5) * tw, y = 9 + Art.hash(i, 2, 8) * 6; if (kind(x, y) === Art.GRASS) add(x, y, (k) => [Art.tallGrass, Art.herb, Art.pebbles, Art.twigs][i % 4](k, i)); }
            things.sort((a, b) => a[0] - b[0]);
            for (const [y, x, f] of things) { c.save(); c.translate(x * 32, y * 32); c.lineCap = c.lineJoin = 'round'; f(c); c.restore(); }
            // Night, and the fire.
            c.globalCompositeOperation = 'multiply';
            const g = c.createRadialGradient(W2 / 2, 440, 60, W2 / 2, 440, 560);
            g.addColorStop(0, '#fff0d8'); g.addColorStop(0.4, '#b98f86'); g.addColorStop(1, '#31345e');
            c.fillStyle = g; c.fillRect(0, 0, W2, 480);
            c.globalCompositeOperation = 'screen';
            const glow = (x, y, r, a) => { const q = c.createRadialGradient(x, y, 1, x, y, r); q.addColorStop(0, 'rgba(255,160,70,' + a + ')'); q.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); };
            glow(W2 / 2, 440, 380, 0.4);
            for (const [x, y] of [[-7.4, 8.2], [7.4, 8.2], [-11, 11], [11, 11]]) glow((mid + x) * 32, y * 32, 70, 0.4);
            c.globalCompositeOperation = 'source-over';
        };
        addEventListener('resize', draw);
        draw();
    }

    return {
        VERSION, el, button, itemIcon, itemName, folkName, seasonsOf, person, start, update, refresh, begin, titleScene, toast, learned,
        showTalk, showMeet, showHome, showChest, showStall, showShelf, showFactory, showWire, showRobot, showPet, showBarn, showBoard, showShop, showTown, taskDone, showHub, showGrower, found, showPad, showNet, showRealm, showShip, showRuin, showSoul, showLight, lightChanged, dawned, showSecret, showInvite, beastName, fainted, GADGETS, showPause, pauseBack, move, mapKey, survey, closePopup, openMenu, closeMenu, toggleMenu,
        get menuOpen() { return !!tab; },
        get popup() { return popup ? popup.kind : ''; },
        get creating() { return !!first; },
    };
})();
