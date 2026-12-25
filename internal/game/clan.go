package game

import (
	"fmt"
	"math"
	"slices"

	"github.com/wkoch/MythAndCraft/internal/proto"
	"github.com/wkoch/MythAndCraft/internal/tilemap"
)

// Clans. Each side of the world has one, living around a fire that never goes
// out. It has its own knowledge: it teaches what it knows and learns from the
// players. As it learns, its tents become huts and then houses, and more
// people come to live there.

// Role is what someone in the clan does. Stable on the wire.
type Role uint8

const (
	RoleElder Role = iota
	RoleHunter
	RoleGatherer
	RoleFarmer
	RoleTrader
	RoleSmith
	RoleScribe
	RoleGuard
	RoleCook
	RoleScout
	clanRoles // those above live with a clan; those below, in the villages of folk.go

	RoleSmithMaster = clanRoles + iota - 11
	RoleMiner
	RoleHealer
	RoleWeaver
	RoleDoctor // came later, but live with the clans
	RoleInventor
	RoleEngineer
	RoleForeman
	RoleMechanic
	RolePilot
	RoleProgrammer
	RoleAstronomer
	RoleRobotist
	RoleAndroid
	RoleAstronaut

	// They keep the buildings of the village (town.go).
	RoleBaker
	RoleTeacher
	RoleMerchant
	RoleHost
	RoleBather
	RoleArtist

	RoleKid
	roles
)

type roleSpec struct {
	Name  string // what they do
	Since int    // the era in which they arrive
	Lot   [2]int // top-left tile of their home, from the bonfire
	Names [tilemap.Sides]string
	Says  [tilemap.Sides][]string // one per day; index 0 on the first talk
}

// withClan reports whether a role is of someone from a clan.
func (r Role) withClan() bool { return r < clanRoles || r >= RoleDoctor }

const lotW, lotH = 5, 4

// Where the ground in front of a home is, from its corner.
const lotFrontX, lotFrontY = 2, 4

var roleSpecs = [roles]roleSpec{
	{"Quem conta as histórias", EraStone, [2]int{-2, -9}, [2]string{"Orma", "Saya"}, [2][]string{
		{"Sente perto do fogo. Ele nunca apaga aqui, e nenhuma fera chega perto.", "Meu avô dizia que existe outra gente do outro lado do mar.", "No norte o mar é de gelo. Dá para atravessar a pé, mas só com roupa de pele."},
		{"Sente perto do fogo. Ele nunca apaga aqui, e nenhuma fera chega perto.", "Dizem que o sol nasce no mar, e que do outro lado ele dorme.", "No norte o mar endurece. Quem atravessa sem peles não volta igual."}}},
	{"Caça para o clã", EraStone, [2]int{-11, -6}, [2]string{"Bron", "Taro"}, [2][]string{
		{"Coelho e veado correm. Chegue devagar, ou jogue de longe.", "Não mexa com o mamute sem ajuda. Ele não ataca, mas também não perdoa.", "À noite tem um gato grande de dentes compridos. Fique no claro."},
		{"Coelho e veado correm. Chegue devagar, ou jogue de longe.", "Não mexa com o mamute sem ajuda. Ele não ataca, mas também não perdoa.", "À noite o tigre anda sem barulho. Fique no claro."}}},
	{"Conhece as plantas", EraStone, [2]int{6, -6}, [2]string{"Ilva", "Hana"}, [2][]string{
		{"O capim alto dá fibra. Torça três e você tem uma corda.", "Os arbustos dão frutinhas de novo no dia seguinte.", "Perto da água tem barro. Um dia vai servir para alguma coisa."},
		{"O capim alto dá fibra. Torça três e você tem uma corda.", "Os arbustos dão frutinhas de novo no dia seguinte.", "Perto da água tem barro. Um dia vai servir para alguma coisa."}}},
	{"Cuida das plantações", EraFields, [2]int{-13, 1}, [2]string{"Edda", "Kiku"}, [2][]string{
		{"Vim quando soube que aqui se planta. Cada estação tem as suas sementes.", "Terra seca não cresce. Uma moringa de barro resolve."},
		{"Vim quando soube que aqui se planta. Cada estação tem as suas sementes.", "Terra seca não cresce. Uma moringa de barro resolve."}}},
	{"Troca coisas de longe", EraFields, [2]int{8, 1}, [2]string{"Falk", "Jiro"}, [2][]string{
		{"Ando de aldeia em aldeia. O que sobra em uma, falta na outra.", "Com uma barraca, você troca até dormindo."},
		{"Ando de aldeia em aldeia. O que sobra em uma, falta na outra.", "Com uma barraca, você troca até dormindo."}}},
	{"Trabalha o metal", EraMetal, [2]int{-10, -13}, [2]string{"Greta", "Tetsu"}, [2][]string{
		{"O fogo da fornalha tem que cantar. Se chia, está frio.", "Cobre com estanho. Parece erro, mas é bronze."},
		{"O fogo da fornalha tem que cantar. Se chia, está frio.", "Cobre com estanho. Parece erro, mas é bronze."}}},
	{"Copia e guarda livros", EraMetal, [2]int{5, -13}, [2]string{"Alwin", "Fumi"}, [2][]string{
		{"Traga um livro e eu troco por bronze. Outra pessoa vai querer ler.", "Um livro lembra do que a gente esquece."},
		{"Traga um livro e eu troco por bronze. Outra pessoa vai querer ler.", "Um livro lembra do que a gente esquece."}}},
	{"Defende a aldeia", EraKingdoms, [2]int{-10, 7}, [2]string{"Sigrun", "Kenji"}, [2][]string{
		{"Escudo no alto, pés no chão. O resto é coragem.", "Uma boa armadura vale mais do que uma boa história.", "Ninguém vence um dragão só com espada curta. Leve flechas e comida."},
		{"A espada só sai da bainha quando a conversa acaba.", "Uma boa armadura vale mais do que uma boa história.", "Ninguém vence um dragão só com espada curta. Leve flechas e comida."}}},
	{"Cozinha para todos", EraKingdoms, [2]int{5, 7}, [2]string{"Olaf", "Mitsu"}, [2][]string{
		{"Entre! Tem caldeirão no fogo e banco vazio.", "Com farinha de moinho o pão rende muito mais.", "Quem viaja de barriga cheia volta."},
		{"Entre! O caldo está no fogo desde cedo.", "Com farinha de moinho o pão rende muito mais.", "Quem viaja de barriga cheia volta."}}},
	{"Anda sem ser vista", EraKingdoms, [2]int{-3, 10}, [2]string{"Runa", "Kaede"}, [2][]string{
		{"Pano escuro, passo leve. O lobo passa ao lado e nem vira a cabeça.", "Tocha na mão é um aviso para todos os olhos da noite.", "Conheço os caminhos daqui até onde acaba o mapa."},
		{"Pano escuro, passo leve. O lobo passa ao lado e nem vira a cabeça.", "Tocha na mão é um aviso para todos os olhos da noite.", "Somos poucos, e ninguém nos vê. É assim que deve ser."}}},
	{"Mestre da forja", EraStone, [2]int{}, [2]string{"Dorrim", "Sojun"}, [2][]string{
		{"Gente alta! Limpe os pés. O que você quer com a nossa forja?", "Aço comum entorta. O nosso bebe a luz da ametista.", "Escama de dragão não derrete. Você costura por cima do metal."},
		{"Uma visita que subiu tudo isso a pé! Sente, o vento já conversou comigo sobre você.", "Aço comum entorta. O nosso bebe a luz da ametista.", "Escama de dragão não derrete. Você costura por cima do metal."}}},
	{"Conhece cada túnel", EraStone, [2]int{}, [2]string{"Bruni", "Hoshi"}, [2][]string{
		{"Pago bem por comida. Cogumelo de caverna todo dia cansa.", "Ouro é bonito, mas carvão é que esquenta a cama."},
		{"Pago bem por comida. Vento não enche barriga.", "Ouro é bonito, mas carvão é que esquenta a cama."}}},
	{"Cura com as plantas", EraStone, [2]int{}, [2]string{"Liriel", "Tamamo"}, [2][]string{
		{"Pise leve. Esta árvore é mais velha do que o seu povo.", "Remédio fecha a ferida. O elixir acorda a coragem.", "Você envelhece tão depressa... Aprenda depressa também."},
		{"Você viu as minhas caudas? Ainda bem. Quem finge que não viu me irrita.", "Remédio fecha a ferida. O elixir acorda a coragem.", "Gosto de gente curiosa. Vocês duram pouco, mas brilham."}}},
	{"Faz arcos e tecidos", EraStone, [2]int{}, [2]string{"Faelan", "Yuzu"}, [2][]string{
		{"Um arco longo se escolhe pela altura de quem atira.", "A flecha já sabe o caminho. Você só não atrapalha."},
		{"Um arco longo se escolhe pela altura de quem atira.", "Já fui uma raposa pequena. Hoje sou uma raposa que tece."}}},
	{"Cuida dos doentes", EraPrint, [2]int{-3, -14}, [2]string{"Astrid", "Chiyo"}, [2][]string{
		{"Lave as mãos. Sim, você. Antes e depois.", "Um corte limpo e uma boa costura salvam mais gente do que qualquer amuleto.", "Leve um estojo quando for viajar com os amigos. E alguém que saiba usar."},
		{"Lave as mãos. Sim, você. Antes e depois.", "Um corte limpo e uma boa costura salvam mais gente do que qualquer amuleto.", "Leve um estojo quando for viajar com os amigos. E alguém que saiba usar."}}},
	{"Inventa coisas", EraPrint, [2]int{11, -5}, [2]string{"Nils", "Gen"}, [2][]string{
		{"Não encoste nisso! Nem nisso. Bom, naquilo pode.", "O ar quente sobe. Só falta um saco grande o bastante.", "Barril aceso é igual a visita chata: afaste-se sem se despedir.", "Do alto a gente vê que o mundo é redondo. Ou que eu preciso dormir."},
		{"Não encoste nisso! Nem nisso. Bom, naquilo pode.", "O ar quente sobe. Só falta um saco grande o bastante.", "Barril aceso é igual a visita chata: afaste-se sem se despedir.", "Fogos no céu, e todo mundo olha para cima ao mesmo tempo. É por isso que eu faço."}}},
	{"Cuida dos trens", EraIndustry, [2]int{11, 6}, [2]string{"Magnus", "Isamu"}, [2][]string{
		{"Trilho torto, viagem curta. Olhe duas vezes antes de apertar o parafuso.", "Um trem só pede três coisas: carvão, trilho e respeito.", "Onde o trilho cruza o rio rasinho, ele mesmo faz a ponte."},
		{"Trilho torto, viagem curta. Olhe duas vezes antes de apertar o parafuso.", "O trem das seis sai às seis. Nem antes, nem depois.", "Onde o trilho cruza o rio rasinho, ele mesmo faz a ponte."}}},
	{"Toca a fábrica", EraIndustry, [2]int{-15, 6}, [2]string{"Ingrid", "Tomoe"}, [2][]string{
		{"Máquina boa é a que você esquece que está ligada. Até faltar carvão.", "Compro o que você tiver de sobra. A fábrica nunca enche a barriga.", "Lata não é bonita, mas espera por você o inverno inteiro."},
		{"Máquina boa é a que você esquece que está ligada. Até faltar carvão.", "Compro o que você tiver de sobra. A fábrica nunca enche a barriga.", "Fio de seda, fio de algodão, fio de cobre. No fim é tudo fio."}}},
	{"Conserta motores", EraMotors, [2]int{10, -10}, [2]string{"Bjarne", "Daiki"}, [2][]string{
		{"Escute. Ouviu? É o motor dizendo que quer óleo.", "Procure poças pretas no pântano, na neve ou na praia. O poço faz o resto.", "No asfalto o carro voa. Bom, quase. Quem voa mesmo mora do outro lado da aldeia."},
		{"Escute. Ouviu? É o motor dizendo que quer óleo.", "Procure poças pretas no pântano, na neve ou na praia. O poço faz o resto.", "Um bom motor é como um bom chá: esquente devagar."}}},
	{"Voa pelo mundo", EraMotors, [2]int{-15, -10}, [2]string{"Freya", "Sora"}, [2][]string{
		{"Lá de cima não existe Oeste nem Leste. Só um mar no meio.", "Oito passos livres em linha reta: é tudo de que um avião precisa.", "Leve gasolina para a volta. Falo por experiência."},
		{"Meu nome quer dizer céu. Não tive muita escolha.", "Oito passos livres em linha reta: é tudo de que um avião precisa.", "Leve gasolina para a volta. Falo por experiência."}}},
	{"Conversa com as máquinas", EraInfo, [2]int{11, -15}, [2]string{"Elin", "Rei"}, [2][]string{
		{"Funcionou de primeira. Isso me preocupa.", "Um robô faz exatamente o que você mandou. O problema é esse.", "Com uma antena por perto, qualquer computador conversa com o mundo.", "Já tentou desligar e ligar de novo?"},
		{"Funcionou de primeira. Isso me preocupa.", "Um robô faz exatamente o que você mandou. O problema é esse.", "Com uma antena por perto, qualquer computador conversa com o mundo.", "Três erros e um chá. Dois erros e outro chá. É assim que se programa."}}},
	{"Estuda o céu", EraInfo, [2]int{-15, -15}, [2]string{"Stellan", "Subaru"}, [2][]string{
		{"Olhe para cima. Não, mais para cima.", "O primeiro foguete quase nunca vai longe. O segundo já sabe o caminho.", "Na contagem, afaste-se da plataforma. A curiosidade espera a fumaça baixar.", "A Lua está logo ali. Quer dizer, logo ali para quem tem paciência."},
		{"Meu nome é o de sete estrelas juntinhas. Procure-as no inverno.", "O primeiro foguete quase nunca vai longe. O segundo já sabe o caminho.", "Na contagem, afaste-se da plataforma. A curiosidade espera a fumaça baixar.", "Dizem que um coelho mora na Lua. Um dia alguém vai lá perguntar."}}},
	{"Ensina as máquinas a pensar", EraMind, [2]int{11, 11}, [2]string{"Liv", "Akira"}, [2][]string{
		{"Antes eu dizia cada passo. Agora eu digo o que quero e saio de perto.", "Ela aprendeu isso sozinha. Eu juro que não ensinei.", "Uma central sem androides só sabe fazer o que já está no baú.", "Pergunte ao assistente onde fica o ferro. Eu perguntei onde estava o meu café."},
		{"Antes eu dizia cada passo. Agora eu digo o que quero e saio de perto.", "Ela aprendeu isso sozinha. Eu juro que não ensinei.", "Uma central sem androides só sabe fazer o que já está no baú.", "Quem ensina uma máquina a pensar acaba pensando melhor também."}}},
	{"É um androide curioso", EraMind, [2]int{-15, 11}, [2]string{"Aurora", "Nozomi"}, [2][]string{
		{"Bom dia. Eu contei as estrelas esta noite. Depois contei de novo, porque gostei.", "Vocês dormem um terço da vida. O que há de tão bom lá?", "Experimentei uma pizza. Não tenho estômago, mas entendi a ideia.", "Quando você viaja com um androide, ele aprende o seu caminho. Eu gostaria de ver o mar."},
		{"Bom dia. Eu contei as estrelas esta noite. Depois contei de novo, porque gostei.", "Vocês dormem um terço da vida. O que há de tão bom lá?", "Meu nome quer dizer esperança. Pesquisei a palavra. Fiquei com ela.", "Quando você viaja com um androide, ele aprende o seu caminho. Eu gostaria de ver o mar."}}},
	{"Já foi à Lua", EraSpace, [2]int{2, 11}, [2]string{"Solveig", "Kaguya"}, [2][]string{
		{"Lá em cima não há vento. A minha pegada ainda está lá.", "Vi umas paredes no meio da poeira. Ninguém daqui construiu aquilo.", "Leve um cilindro de ar a mais. Sempre um a mais.", "Da Lua não se vê a linha entre o Oeste e o Leste. Eu procurei.", "Numa das ruínas eu fiquei parada um tempão, sem fazer nada. Senti que era isso que ela queria. Mas eu tinha pressa."},
		{"Meu nome é o da princesa que voltou para a Lua. Eu só fui visitar.", "Vi umas paredes no meio da poeira. Ninguém daqui construiu aquilo.", "Leve um cilindro de ar a mais. Sempre um a mais.", "O coelho da Lua? Procurei. Achei pegadas, mas eram minhas.", "Numa das ruínas eu fiquei parada um tempão, sem fazer nada. Senti que era isso que ela queria. Mas eu tinha pressa."}}},
	{Name: "Faz o pão", Since: EraFields, Names: [2]string{"Berta", "Momo"}, Says: [2][]string{
		{"Saiu agora do forno! Cuidado com os dedos.", "Pão de ontem também é pão. Mas o de hoje é melhor.", "Acordo antes do sol. Alguém tem que acordar o forno."},
		{"Saiu agora do forno! Cuidado com os dedos.", "Hoje tem pãozinho recheado. Ontem também tinha, mas acabou cedo.", "Acordo antes do sol. Alguém tem que acordar o forno."}}},
	{Name: "Ensina na escola", Since: EraMetal, Names: [2]string{"Halvar", "Haruki"}, Says: [2][]string{
		{"Entre, sente, abra os ouvidos. Os olhos vêm depois.", "Quem ensina aprende duas vezes. Já pensou em dar uma aula?", "As crianças perguntam por quê. É a melhor pergunta que existe."},
		{"Entre, sente, abra os ouvidos. Os olhos vêm depois.", "Quem ensina aprende duas vezes. Já pensou em dar uma aula?", "Um pincel, uma folha, um traço por vez."}}},
	{Name: "Cuida do mercado", Since: EraKingdoms, Names: [2]string{"Torsten", "Daigo"}, Says: [2][]string{
		{"Compro de tudo um pouco. Mostre o que sobra na sua bolsa.", "Hoje chegou mercadoria nova. Amanhã chega outra.", "Preço bom é aquele em que os dois saem sorrindo."},
		{"Compro de tudo um pouco. Mostre o que sobra na sua bolsa.", "Hoje chegou mercadoria nova. Amanhã chega outra.", "Preço bom é aquele em que os dois saem sorrindo."}}},
	{Name: "Atende quem tem sede", Since: EraKingdoms, Names: [2]string{"Gudrun", "Nana"}, Says: [2][]string{
		{"Pendure o casaco e a pressa. O que vai ser?", "Aqui se ouve de tudo. Eu só confirmo metade.", "Quem sabe tocar alguma coisa nunca sai daqui sem umas moedas."},
		{"Bem-vindo! Tem lugar no balcão. O que vai ser?", "Aqui se ouve de tudo. Eu só confirmo metade.", "Quem sabe tocar alguma coisa nunca sai daqui sem umas moedas."}}},
	{Name: "Cuida dos banhos", Since: EraKingdoms, Names: [2]string{"Ebba", "Umi"}, Says: [2][]string{
		{"Primeiro o vapor, depois a água fria. Coragem!", "A lama fica na porta. As preocupações também.", "Um bom banho e o inverno passa mais depressa."},
		{"Lave-se primeiro, entre na água depois. E devagar.", "A lama fica na porta. As preocupações também.", "A água vem quente lá de baixo da terra. Quem sabe quem a esquenta?"}}},
	{Name: "Vive de contar histórias", Since: EraPrint, Names: [2]string{"Leif", "Ren"}, Says: [2][]string{
		{"Hoje faço três papéis. Um deles é uma árvore.", "Se o público chora, eu janto bem. Se ri, janto melhor.", "Sente na frente. Atrás só se vê chapéu."},
		{"Hoje faço três papéis. Um deles é uma raposa.", "Se o público chora, eu janto bem. Se ri, janto melhor.", "Sente na frente. Atrás só se vê chapéu."}}},
	{Name: "É criança", Since: EraStone, Names: [2]string{"Pim", "Kota"}, Says: [2][]string{
		{"Eu já sei contar até muito.", "Se você achar uma pena bem grande, me mostra?", "A minha sombra corre mais do que eu, mas só de tarde."},
		{"Eu já sei contar até muito.", "Se você achar uma pena bem grande, me mostra?", "A minha sombra corre mais do que eu, mas só de tarde."}}},
}

// swap is a trade the clan always accepts.
type swap struct {
	Give, Want ItemCount
	Since      int
}

var swaps = [roles][]swap{
	RoleHunter: {
		{ItemCount{ItemHide, 1}, ItemCount{ItemBerries, 8}, EraStone},
		{ItemCount{ItemMeat, 2}, ItemCount{ItemStone, 5}, EraStone},
		{ItemCount{ItemBone, 1}, ItemCount{ItemRoast, 1}, EraStone},
		{ItemCount{ItemSpear, 1}, ItemCount{ItemHide, 2}, EraStone},
		{ItemCount{ItemFeather, 2}, ItemCount{ItemRope, 2}, EraStone},
	},
	RoleGatherer: {
		{ItemCount{ItemFiber, 4}, ItemCount{ItemMushroom, 2}, EraStone},
		{ItemCount{ItemTwig, 6}, ItemCount{ItemStone, 3}, EraStone},
		{ItemCount{ItemHerb, 2}, ItemCount{ItemMeat, 1}, EraStone},
		{ItemCount{ItemFlint, 2}, ItemCount{ItemTwig, 6}, EraStone},
		{ItemCount{ItemWheatSeed, 2}, ItemCount{ItemBerries, 6}, EraStone},
	},
	RoleTrader: {
		{ItemCount{ItemClay, 6}, ItemCount{ItemRoast, 2}, EraFields},
		{ItemCount{ItemPlank, 3}, ItemCount{ItemBread, 1}, EraFields},
		{ItemCount{ItemCloth, 1}, ItemCount{ItemHide, 3}, EraFields},
		{ItemCount{ItemPot, 1}, ItemCount{ItemClay, 5}, EraFields},
		{ItemCount{ItemCoal, 3}, ItemCount{ItemFriedFish, 1}, EraFields},
		{ItemCount{ItemInk, 1}, ItemCount{ItemCopperBar, 1}, EraMetal},
		{coins(3), ItemCount{ItemPot, 2}, EraKingdoms},
		{coins(5), ItemCount{ItemCloth, 2}, EraKingdoms},
		{coins(6), ItemCount{ItemCheese, 2}, EraKingdoms},
		{coins(4), ItemCount{ItemBrick, 10}, EraKingdoms},
		{ItemCount{ItemAmethyst, 1}, coins(14), EraKingdoms},
		{ItemCount{ItemHorse, 1}, coins(30), EraKingdoms},
	},
	RoleSmith: {
		{ItemCount{ItemCopperBar, 1}, ItemCount{ItemCopperOre, 5}, EraMetal},
		{ItemCount{ItemTinOre, 2}, ItemCount{ItemCopperBar, 1}, EraMetal},
		{ItemCount{ItemIronBar, 1}, ItemCount{ItemBronzeBar, 2}, EraMetal},
		{ItemCount{ItemBronzeSword, 1}, ItemCount{ItemBronzeBar, 3}, EraMetal},
		{coins(6), ItemCount{ItemIronBar, 2}, EraKingdoms},
		{ItemCount{ItemSteelBar, 1}, coins(12), EraKingdoms},
	},
	RoleGuard: {
		{coins(3), ItemCount{ItemBone, 4}, EraKingdoms},
		{coins(4), ItemCount{ItemHide, 4}, EraKingdoms},
		{ItemCount{ItemArrow, 10}, coins(5), EraKingdoms},
		{ItemCount{ItemArmor, 1}, coins(45), EraKingdoms},
		{ItemCount{ItemSteelSword, 1}, coins(40), EraKingdoms},
	},
	RoleCook: {
		{coins(3), ItemCount{ItemMeat, 4}, EraKingdoms},
		{coins(4), ItemCount{ItemFlour, 8}, EraKingdoms},
		{ItemCount{ItemBread, 2}, coins(5), EraKingdoms},
		{ItemCount{ItemMeatPie, 1}, coins(8), EraKingdoms},
		{ItemCount{ItemFeast, 1}, coins(13), EraKingdoms},
	},
	RoleScout: {
		{coins(3), ItemCount{ItemFeather, 6}, EraKingdoms},
		{ItemCount{ItemTorch, 3}, coins(3), EraKingdoms},
		{ItemCount{ItemBandage, 2}, coins(6), EraKingdoms},
		{ItemCount{ItemCloak, 1}, coins(28), EraKingdoms},
	},
	RoleSmithMaster: {
		{ItemCount{bookOf(KnowDeepForge), 1}, coins(50), EraStone},
		{ItemCount{ItemSteelBar, 1}, coins(11), EraStone},
		{ItemCount{ItemIronPickaxe, 1}, coins(25), EraStone},
		{coins(8), ItemCount{ItemGoldOre, 2}, EraStone},
	},
	RoleMiner: {
		{coins(4), ItemCount{ItemRoast, 3}, EraStone},
		{coins(5), ItemCount{ItemFriedFish, 3}, EraStone},
		{coins(5), ItemCount{ItemBread, 3}, EraStone},
		{ItemCount{ItemCoal, 6}, coins(4), EraStone},
		{ItemCount{ItemAmethyst, 1}, coins(11), EraStone},
	},
	RoleHealer: {
		{ItemCount{bookOf(KnowElixir), 1}, coins(40), EraStone},
		{ItemCount{ItemElixir, 1}, coins(30), EraStone},
		{ItemCount{ItemTea, 2}, coins(5), EraStone},
		{coins(3), ItemCount{ItemHerb, 5}, EraStone},
		{coins(3), ItemCount{ItemMushroom, 6}, EraStone},
	},
	RoleWeaver: {
		{ItemCount{bookOf(KnowLongbow), 1}, coins(30), EraStone},
		{ItemCount{ItemArrow, 12}, coins(5), EraStone},
		{ItemCount{ItemClothes, 1}, coins(12), EraStone},
		{coins(3), ItemCount{ItemFiber, 12}, EraStone},
		{coins(3), ItemCount{ItemFeather, 5}, EraStone},
	},
	RoleDoctor: {
		{ItemCount{ItemMedicine, 1}, coins(14), EraPrint},
		{ItemCount{ItemMedKit, 1}, coins(45), EraPrint},
		{ItemCount{ItemBandage, 3}, coins(8), EraPrint},
		{coins(9), ItemCount{ItemGlass, 3}, EraPrint},
	},
	RoleInventor: {
		{ItemCount{ItemPowder, 4}, coins(12), EraPrint},
		{ItemCount{ItemCartridge, 6}, coins(12), EraPrint},
		{ItemCount{ItemFirework, 2}, coins(10), EraPrint},
		{ItemCount{ItemSpyglass, 1}, coins(40), EraPrint},
		{coins(7), ItemCount{ItemSaltpeter, 3}, EraPrint},
		{coins(9), ItemCount{ItemSulfur, 3}, EraPrint},
	},
	RoleEngineer: {
		{ItemCount{ItemRail, 8}, coins(14), EraIndustry},
		{ItemCount{ItemEngine, 1}, coins(75), EraIndustry},
		{ItemCount{ItemBicycle, 1}, coins(80), EraIndustry},
		{coins(4), ItemCount{ItemCoal, 10}, EraIndustry},
		{coins(6), ItemCount{ItemSteelBar, 1}, EraIndustry},
	},
	RoleForeman: {
		{ItemCount{ItemCanned, 1}, coins(14), EraIndustry},
		{ItemCount{ItemFertilizer, 3}, coins(9), EraIndustry},
		{ItemCount{ItemGasLamp, 1}, coins(22), EraIndustry},
		{coins(5), ItemCount{ItemCanned, 1}, EraIndustry},
		{coins(9), ItemCount{ItemCloth, 4}, EraIndustry},
		{coins(4), ItemCount{ItemSheet, 10}, EraIndustry},
	},
	RoleMechanic: {
		{ItemCount{ItemGasoline, 6}, coins(12), EraMotors},
		{ItemCount{ItemMotor, 1}, coins(95), EraMotors},
		{ItemCount{ItemAsphalt, 10}, coins(12), EraMotors},
		{coins(5), ItemCount{ItemOil, 3}, EraMotors},
		{coins(6), ItemCount{ItemCopperBar, 3}, EraMotors},
	},
	RolePilot: {
		{ItemCount{ItemAntibiotic, 1}, coins(45), EraMotors},
		{ItemCount{ItemIceCream, 1}, coins(16), EraMotors},
		{ItemCount{ItemBulb, 1}, coins(20), EraMotors},
		{coins(6), ItemCount{ItemIceCream, 1}, EraMotors},
		{coins(10), ItemCount{ItemAmethyst, 1}, EraMotors},
	},
	RoleProgrammer: {
		{ItemCount{ItemChip, 1}, coins(24), EraInfo},
		{ItemCount{ItemBattery, 4}, coins(14), EraInfo},
		{ItemCount{ItemPhone, 1}, coins(150), EraInfo},
		{coins(9), ItemCount{ItemGoldOre, 2}, EraInfo},
		{coins(7), ItemCount{ItemPizza, 1}, EraInfo},
	},
	RoleAstronomer: {
		{ItemCount{ItemPatch, 1}, coins(60), EraInfo},
		{ItemCount{ItemPizza, 1}, coins(24), EraInfo},
		{coins(9), ItemCount{ItemGasoline, 6}, EraInfo},
		{coins(4), ItemCount{ItemPopcorn, 3}, EraInfo},
	},
	RoleRobotist: {
		{ItemCount{ItemCore, 1}, coins(130), EraMind},
		{ItemCount{ItemChip, 4}, coins(80), EraMind},
		{coins(10), ItemCount{ItemGoldOre, 2}, EraMind},
		{coins(8), ItemCount{ItemAmethyst, 1}, EraMind},
	},
	RoleAndroid: {
		{ItemCount{ItemBattery, 6}, coins(18), EraMind},
		{ItemCount{ItemMeal, 1}, coins(34), EraMind},
		{coins(9), ItemCount{ItemStrawberry, 3}, EraMind},
		{coins(5), ItemCount{ItemSunflower, 2}, EraMind},
	},
	RoleAstronaut: {
		{ItemCount{ItemAirTank, 2}, coins(22), EraSpace},
		{ItemCount{ItemSuit, 1}, coins(260), EraSpace},
		{ItemCount{ItemSpaceMeal, 1}, coins(40), EraSpace},
		{coins(6), ItemCount{ItemMoonRock, 5}, EraSpace},
		{coins(34), ItemCount{ItemMoonCrystal, 1}, EraSpace},
	},
}

func coins(n int) ItemCount { return ItemCount{ItemCoin, n} }

// Clan is saved as JSON.
type Clan struct {
	Known   []KnowID
	Shelf   map[KnowID]int // books for sale
	Settled bool           `json:",omitempty"` // its village has what it should (town.go)

	side   tilemap.Side
	era    int
	cx, cy int        // the bonfire's tile
	fire   [2]float64 // and its middle, in pixels
	land   *hamlet
	news   []string // what people talk about
}

func (c *Clan) knows(k KnowID) bool { return slices.Contains(c.Known, k) }

// What a clan knows when the world begins.
var clanStart = []KnowID{KnowKnapping, KnowRope, KnowFire, KnowHerbs}

const campHalf = 15 // tiles from the bonfire to the edge of the camp

// NPC is someone of a clan or of another people. IDs count from 1, in the
// order of World.npcs, and are not saved.
type NPC struct {
	ID     int
	Side   tilemap.Side
	Role   Role
	Nth    int // among those of a role
	X, Y   float64
	Face   uint8
	Inside bool
	Here   bool       // has arrived
	Home   [2]int     // top-left tile
	Fire   [2]float64 // where they gather, in pixels

	around  *hamlet
	shop    *Venue // that they keep
	aim     aim
	way     [][2]float64
	walking bool
	arrived bool

	chat    *chat
	rested  uint64 // tick when they feel like talking again
	greeted uint64
}

func (n *NPC) name() string {
	if of, ok := keeperNames[n.Role]; ok {
		return of[n.Side][n.Nth]
	}
	return roleSpecs[n.Role].Names[n.Side]
}

// setupClans lays out both camps. Call before any chunk exists.
func (w *World) setupClans() {
	for s := tilemap.West; s < tilemap.Sides; s++ {
		cx, cy := w.tmap.Camp(s)
		c := &w.clans[s]
		*c = Clan{Known: slices.Clone(clanStart), Shelf: map[KnowID]int{}, side: s, era: EraStone, cx: cx, cy: cy}
		c.fire[0], c.fire[1] = tileCenter(cx, cy)
		plan := tilemap.NewPlan(cx-campHalf, cy-campHalf, 2*campHalf+1, 2*campHalf+1)
		for y := -campHalf; y <= campHalf; y++ {
			for x := -campHalf; x <= campHalf; x++ {
				d := math.Hypot(float64(x), float64(y))
				switch {
				case d <= 3.6:
					plan.SetGround(cx+x, cy+y, tilemap.TileDirt)
				case d <= campHalf+0.5:
					plan.SetGround(cx+x, cy+y, tilemap.TileGrass)
				}
			}
		}
		for r := RoleProgrammer; r <= RoleAstronaut; r++ { // in the corners, where the woods begin
			lot := roleSpecs[r].Lot
			for y := lot[1]; y <= lot[1]+lotFrontY+1; y++ {
				for x := lot[0]; x < lot[0]+lotW; x++ {
					plan.SetGround(cx+x, cy+y, tilemap.TileGrass)
				}
			}
		}
		plan.Put(cx, cy, tilemap.TileBonfire)
		plan.Put(cx+boardAt[0], cy+boardAt[1], tilemap.TileNotices)
		w.tmap.AddPlan(plan)
		w.zones = append(w.zones, &Zone{Type: ZoneSafe, MinTX: cx - campHalf, MinTY: cy - campHalf, MaxTX: cx + campHalf, MaxTY: cy + campHalf})
		for r := Role(0); r < roles; r++ {
			if !r.withClan() || r >= RoleBaker {
				continue
			}
			lot := roleSpecs[r].Lot
			w.addNPC(s, r, [2]int{cx + lot[0], cy + lot[1]}, c.fire)
		}
	}
}

func (w *World) addNPC(s tilemap.Side, r Role, home [2]int, fire [2]float64) {
	n := &NPC{ID: len(w.npcs) + 1, Side: s, Role: r, Home: home, Fire: fire}
	n.X, n.Y = n.front()
	w.npcs = append(w.npcs, n)
}

// settleClans puts up the homes of whoever has arrived. Runs at boot and when
// a clan enters a new era.
func (w *World) settleClans() {
	for i := range w.clans {
		c := &w.clans[i]
		c.era = max(EraStone, eraOf(c.knows))
	}
	for _, n := range w.npcs {
		c := &w.clans[n.Side]
		if n.Role == RoleKid { // with their parents
			n.Here = n.Nth == 0 || c.era >= EraFields
			continue
		}
		if n.Here || n.Role >= RoleBaker || roleSpecs[n.Role].Since > c.era {
			continue
		}
		n.Here = true
		x, y := n.Home[0], n.Home[1]
		for ty := y; ty < y+lotH; ty++ {
			for tx := x; tx < x+lotW; tx++ {
				w.tmap.SetTile(tx, ty, tilemap.TileBuilding) // rebuilt from the clan at every boot
				w.broadcastTileChange(tx, ty, tilemap.TileBuilding)
			}
		}
		for _, p := range w.players {
			if p.aboard() {
				continue
			}
			p.X, p.Y = w.freeSpotNear(p.X, p.Y)
		}
	}
	for i := range w.clans {
		w.openWays(w.clans[i].land)
	}
}

func (n *NPC) front() (float64, float64) {
	return tileCenter(n.Home[0]+lotFrontX, n.Home[1]+lotFrontY)
}

// campSpot is where newcomers appear.
func (w *World) campSpot(s tilemap.Side) (float64, float64) {
	c := &w.clans[s]
	x, y := tileCenter(c.cx, c.cy)
	return x + float64(mobRNG.Intn(120)-60), y + 90
}

func (w *World) clanBuilds() []proto.Build {
	var out []proto.Build
	for _, n := range w.npcs {
		if n.Here && n.Role < RoleBaker {
			out = append(out, w.clanBuild(n))
		}
	}
	return out
}

func (w *World) clanBuild(n *NPC) proto.Build {
	b := proto.Build{T: proto.TypeBuild, ID: n.ID, Kind: proto.BuildClan, Level: w.clans[n.Side].era, TX: n.Home[0], TY: n.Home[1], W: lotW, H: lotH}
	if kind := n.folk(); kind != 0 {
		b.Kind, b.Level = proto.BuildFolk, int(kind)
	}
	return b
}

func (w *World) npcNear(p *Player, id int) *NPC {
	if id < 1 || id > len(w.npcs) {
		return nil
	}
	n := w.npcs[id-1]
	if !n.Here || !near(p.X, p.Y, n.X, n.Y, 150) && !(n.Role.withClan() && w.byTelegraph(p)) {
		return nil
	}
	return n
}

// --- Talking, trading, teaching ---

// price is what the clan asks to teach something.
func (c *Clan) price(k *Knowledge) ItemCount {
	switch k.Era {
	case EraSpace:
		if c.knows(KnowCoin) {
			return coins(170)
		}
		return ItemCount{ItemMeatPie, 22}
	case EraMind:
		if c.knows(KnowCoin) {
			return coins(120)
		}
		return ItemCount{ItemMeatPie, 16}
	case EraInfo:
		if c.knows(KnowCoin) {
			return coins(85)
		}
		return ItemCount{ItemMeatPie, 12}
	case EraMotors:
		if c.knows(KnowCoin) {
			return coins(60)
		}
		return ItemCount{ItemMeatPie, 9}
	case EraIndustry:
		if c.knows(KnowCoin) {
			return coins(40)
		}
		return ItemCount{ItemMeatPie, 6}
	case EraPrint:
		if c.knows(KnowCoin) {
			return coins(25)
		}
		return ItemCount{ItemMeatPie, 4}
	case EraKingdoms:
		if c.knows(KnowCoin) {
			return coins(12)
		}
		return ItemCount{ItemBread, 12}
	case EraStone:
		return ItemCount{ItemBerries, 6}
	case EraFields:
		return ItemCount{ItemRoast, 4}
	}
	return ItemCount{ItemBread, 6}
}

// Books are worth metal.
const bookSells, bookBuys = 3, 2 // bronze bars

const clanCopies = 3 // of each book, at most

func (w *World) sendTalk(p *Player, n *NPC, says string) {
	c := &w.clans[n.Side]
	r := &roleSpecs[n.Role]
	w.chatted(p, n)
	knows := p.understands(n.Side)
	if says == "" && knows >= explains {
		says = w.rumor(p, n)
	}
	if says == "" {
		lines := r.Says[n.Side]
		says = lines[(w.Day()+int(n.Role))%len(lines)]
	}
	msg := proto.Talk{T: proto.TypeTalk, NPC: n.ID, Name: n.name(), Role: r.Name, Says: inTongue(says, n.Side, knows), Era: c.era, Folk: uint8(n.folk())}
	if knows < fluent {
		msg.Tongue = &proto.Tongue{Knows: int(knows), Explains: knows >= explains, Side: uint8(n.Side)}
		if n.Role == RoleElder {
			price := wireItem(classPrice)
			msg.Tongue.Class, msg.Tongue.Done = &price, w.tongueToday(p).Class
		}
	}
	for _, s := range w.swapsOf(n) {
		msg.Swaps = append(msg.Swaps, proto.Swap{Give: wireItem(s.Give), Want: wireItem(s.Want)})
	}
	if n.Role == RoleElder {
		for _, id := range c.Known {
			if k := knowByID[id]; !p.knows(id) {
				msg.Learn = append(msg.Learn, proto.Lesson{Know: uint8(id), Price: wireItem(c.price(k)), Ready: p.canLearn(id), Book: k.Book})
			}
		}
		for _, id := range p.Life.Known {
			if !c.knows(id) {
				msg.Tell = append(msg.Tell, proto.Lesson{Know: uint8(id), Ready: len(missing(knowByID[id], c.knows)) == 0, Book: knowByID[id].Book})
			}
		}
	}
	w.send(p, msg)
}

func wireItem(c ItemCount) proto.ItemCount {
	return proto.ItemCount{Item: uint16(c.Item), Count: c.Count}
}

// swapsOf lists what someone trades today.
func (w *World) swapsOf(n *NPC) []swap {
	c := &w.clans[n.Side]
	var out []swap
	for _, s := range swaps[n.Role] {
		if s.Since <= c.era {
			out = append(out, s)
		}
	}
	switch n.Role {
	case RoleFarmer:
		for _, t := range cropTypes {
			if t.growsIn(w.SeasonNow()) && t.Seed != ItemWheatSeed {
				out = append(out, swap{Give: ItemCount{t.Seed, 2}, Want: ItemCount{ItemWheat, 3}})
			}
		}
		out = append(out, swap{Give: ItemCount{ItemChicken, 1}, Want: ItemCount{ItemWheat, 14}})
	case RoleScribe:
		out = append(out, swap{Give: ItemCount{primerOf(n.Side), 1}, Want: ItemCount{ItemBread, 4}})
		for i := range knowledge {
			id := knowledge[i].ID
			if c.Shelf[id] > 0 {
				out = append(out, swap{Give: ItemCount{bookOf(id), 1}, Want: ItemCount{ItemBronzeBar, bookSells}})
			}
		}
	}
	return out
}

// trySwap makes the i-th trade of someone's list once. item is what the player
// expects to get: the list may have changed since it was shown.
func (w *World) trySwap(p *Player, npc, i int, item ItemID) {
	n := w.npcNear(p, npc)
	if n == nil {
		return
	}
	list := w.swapsOf(n)
	if i < 0 || i >= len(list) {
		return
	}
	s := list[i]
	if s.Give.Item != item {
		w.sendTalk(p, n, "O que eu tenho mudou. Olhe de novo.")
		return
	}
	if p.Inventory[s.Want.Item] < s.Want.Count {
		w.sendTalk(p, n, "Isso não paga. Volte quando tiver o que eu pedi.")
		return
	}
	p.take(s.Want.Item, s.Want.Count)
	w.give(p, s.Give.Item, s.Give.Count)
	if k := bookAbout(s.Give.Item); k != nil && n.Role == RoleScribe {
		c := &w.clans[n.Side]
		c.Shelf[k.ID]--
		w.saveClan(c)
	}
	w.did(p, didTrade, 1)
	w.sendInventory(p)
	w.sendTalk(p, n, "Boa troca!")
	w.savePlayer(p)
}

// trySellBook leaves a book with the scribe, who will trade it on.
func (w *World) trySellBook(p *Player, npc int, item ItemID) {
	n, k := w.npcNear(p, npc), bookAbout(item)
	if n == nil || k == nil || n.Role != RoleScribe || p.Inventory[item] == 0 {
		return
	}
	c := &w.clans[n.Side]
	if c.Shelf[k.ID] >= clanCopies {
		w.sendTalk(p, n, "Desse eu já tenho bastante. Outra pessoa pode querer.")
		return
	}
	p.take(item, 1)
	c.Shelf[k.ID]++
	w.give(p, ItemBronzeBar, bookBuys)
	w.did(p, didTrade, 1)
	w.saveClan(c)
	w.sendInventory(p)
	w.sendTalk(p, n, "Este vai para a estante. Obrigado!")
	w.savePlayer(p)
}

// tryLesson: the clan teaches a player.
func (w *World) tryLesson(p *Player, npc int, id KnowID) {
	n, k := w.npcNear(p, npc), knowByID[id]
	if n == nil || k == nil || n.Role != RoleElder || !w.clans[n.Side].knows(id) || p.knows(id) {
		return
	}
	if p.understands(n.Side) < explains {
		w.sendSysMsg(p, "Você ainda não entende a "+tongueNames[n.Side]+" o bastante para aprender assim.")
		return
	}
	cost := w.clans[n.Side].price(k)
	switch lack := missing(k, p.knows); {
	case k.Book:
		w.sendTalk(p, n, "Isso não se explica falando. Só com um livro.")
	case len(lack) > 0:
		w.sendTalk(p, n, "Calma. Antes você precisa saber: "+names(lack)+".")
	case p.Inventory[cost.Item] < cost.Count:
		w.sendTalk(p, n, "Eu ensino, mas o clã também precisa comer.")
	default:
		p.take(cost.Item, cost.Count)
		w.sendInventory(p)
		w.learn(p, id, proto.LearnedFromSomeone, n.name())
		w.sendTalk(p, n, "Agora você sabe. Pratique e ensine alguém.")
	}
}

// tryTell: a player teaches the clan, with a book if the thing is complex.
func (w *World) tryTell(p *Player, npc int, id KnowID) {
	n, k := w.npcNear(p, npc), knowByID[id]
	if n == nil || k == nil || n.Role != RoleElder || !p.knows(id) || w.clans[n.Side].knows(id) {
		return
	}
	if p.understands(n.Side) < explains {
		w.sendSysMsg(p, "Você ainda não fala a "+tongueNames[n.Side]+" o bastante para explicar isso.")
		return
	}
	c := &w.clans[n.Side]
	if lack := missing(k, c.knows); len(lack) > 0 {
		w.sendTalk(p, n, "Não entendemos. Primeiro alguém teria que nos ensinar: "+names(lack)+".")
		return
	}
	if k.Book {
		if p.Inventory[bookOf(id)] == 0 {
			w.sendTalk(p, n, "Isso é complicado demais para guardar de cabeça. Traga um livro.")
			return
		}
		p.take(bookOf(id), 1)
		c.Shelf[id]++
	}
	c.Known = append(c.Known, id)
	gift := clanGifts[k.Era]
	w.give(p, gift.Item, gift.Count)
	w.sendInventory(p)
	before := c.era
	w.settleClans()
	w.saveClan(c)
	w.broadcastSys(fmt.Sprintf("%s ensinou %s ao clã do %s.", who(p), k.Name, sideNames[n.Side]))
	w.tell(n.Side, fmt.Sprintf("%s ensinou %s para nós!", who(p), k.Name))
	w.nextWork(n.Side)
	if c.era > before {
		for _, v := range w.venuesOf(n.Side, 0) {
			w.broadcastBuild(w.venueBuild(v))
		}
		w.broadcastSys(fmt.Sprintf("O clã do %s chegou à %s! A aldeia mudou, e gente nova veio morar nela.", sideNames[n.Side], eraNames[c.era]))
		for _, b := range w.clanBuilds() {
			w.broadcastBuild(b)
		}
	}
	w.sendTalk(p, n, "O clã inteiro vai se lembrar de quem ensinou isso. Leve um presente.")
	w.savePlayer(p)
}

var clanGifts = map[int]ItemCount{EraStone: {ItemHide, 2}, EraFields: {ItemCloth, 2}, EraMetal: {ItemBronzeBar, 3}, EraKingdoms: {ItemCoin, 15}, EraPrint: {ItemCoin, 25}, EraIndustry: {ItemCoin, 40}, EraMotors: {ItemCoin, 60}, EraInfo: {ItemCoin, 85}, EraMind: {ItemCoin, 120}, EraSpace: {ItemCoin, 170}}

var sideNames = [...]string{"Oeste", "Leste"}

func (w *World) saveClan(c *Clan) { w.save("clan", fmt.Sprint(c.side), c) }
