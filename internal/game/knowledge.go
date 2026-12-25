package game

import (
	"fmt"
	"slices"
	"strings"

	"github.com/wkoch/MythAndCraft/internal/proto"
)

// What people know. Each person has their own knowledge, and it is
// sequential: a thing can only be learned after the ones it builds on. There
// are three ways to learn: by practice, from someone close by who knows
// (only the simple things) or from a book.

// KnowID is a stable identifier, on the wire and in the save.
type KnowID uint8

const (
	KnowKnapping KnowID = 1
	KnowRope     KnowID = 2
	KnowFire     KnowID = 3
	KnowAxe      KnowID = 4
	KnowSpear    KnowID = 5
	KnowCooking  KnowID = 6
	KnowPickaxe  KnowID = 7
	KnowLeather  KnowID = 8
	KnowBasket   KnowID = 9
	KnowHerbs    KnowID = 10
	KnowTorch    KnowID = 11
	KnowTent     KnowID = 12
	KnowBow      KnowID = 13
	KnowHut      KnowID = 14

	KnowFarming   KnowID = 20
	KnowPottery   KnowID = 21
	KnowFishing   KnowID = 22
	KnowCarpentry KnowID = 23
	KnowTaming    KnowID = 24
	KnowBaking    KnowID = 25
	KnowWeaving   KnowID = 26
	KnowRemedies  KnowID = 27
	KnowTrade     KnowID = 28
	KnowRaft      KnowID = 29
	KnowHouse     KnowID = 30

	KnowCopper   KnowID = 40
	KnowBronze   KnowID = 41
	KnowIron     KnowID = 42
	KnowReading  KnowID = 43
	KnowWriting  KnowID = 44
	KnowBooks    KnowID = 45
	KnowRiding   KnowID = 46
	KnowCart     KnowID = 47
	KnowSailing  KnowID = 48
	KnowBigHouse KnowID = 49
	KnowMedicine KnowID = 50

	KnowMasonry    KnowID = 60
	KnowSteel      KnowID = 61
	KnowArmor      KnowID = 62
	KnowMill       KnowID = 63
	KnowCoin       KnowID = 64
	KnowPreserves  KnowID = 65
	KnowShip       KnowID = 66
	KnowStoneHouse KnowID = 67
	KnowCastle     KnowID = 68
	KnowSaddle     KnowID = 69
	KnowStealth    KnowID = 70
	KnowLongbow    KnowID = 71 // these three come from other peoples (folk.go)
	KnowElixir     KnowID = 72
	KnowDeepForge  KnowID = 73

	KnowPress     KnowID = 80
	KnowGlass     KnowID = 81
	KnowGunpowder KnowID = 82
	KnowMusket    KnowID = 83
	KnowFireworks KnowID = 84
	KnowLenses    KnowID = 85
	KnowSurgery   KnowID = 86
	KnowLibrary   KnowID = 87
	KnowCarriage  KnowID = 88
	KnowBalloon   KnowID = 89
	KnowPastry    KnowID = 90
	KnowMusic     KnowID = 91
	KnowPalace    KnowID = 92

	KnowSteam      KnowID = 100
	KnowFoundry    KnowID = 101
	KnowFactory    KnowID = 102
	KnowRailway    KnowID = 103
	KnowSteamer    KnowID = 104
	KnowRifle      KnowID = 105
	KnowCanning    KnowID = 106
	KnowVaccine    KnowID = 107
	KnowFertilizer KnowID = 108
	KnowBicycle    KnowID = 109
	KnowGaslight   KnowID = 110
	KnowTelegraph  KnowID = 111
	KnowMansion    KnowID = 112
	KnowIrrigation KnowID = 113

	KnowOil         KnowID = 120
	KnowRefining    KnowID = 121
	KnowCombustion  KnowID = 122
	KnowCar         KnowID = 123
	KnowAsphalt     KnowID = 124
	KnowTractor     KnowID = 125
	KnowPlane       KnowID = 126
	KnowElectricity KnowID = 127
	KnowFridge      KnowID = 128
	KnowRadio       KnowID = 129
	KnowPowerTools  KnowID = 130
	KnowMachineGun  KnowID = 131
	KnowAntibiotic  KnowID = 132
	KnowTower       KnowID = 133

	KnowMining KnowID = 134 // of the age of metals (mine.go)

	KnowChip        KnowID = 135
	KnowSolar       KnowID = 136
	KnowComputer    KnowID = 137
	KnowInternet    KnowID = 138
	KnowPhone       KnowID = 139
	KnowRobot       KnowID = 140
	KnowRocket      KnowID = 141
	KnowSatellite   KnowID = 142
	KnowElectricCar KnowID = 143
	KnowModern      KnowID = 144
	KnowShock       KnowID = 145
	KnowMicrowave   KnowID = 146
	KnowPatch       KnowID = 147

	KnowAI         KnowID = 148
	KnowAssistant  KnowID = 149
	KnowAndroid    KnowID = 150
	KnowAutomation KnowID = 151
	KnowSentinel   KnowID = 152
	KnowSmartRifle KnowID = 153
	KnowNanobots   KnowID = 154
	KnowAirTaxi    KnowID = 155
	KnowGrower     KnowID = 156
	KnowKitchen    KnowID = 157
	KnowSmartHome  KnowID = 158

	KnowSpaceflight KnowID = 159
	KnowSuit        KnowID = 160
	KnowRover       KnowID = 161
	KnowPlasma      KnowID = 162
	KnowSpaceFood   KnowID = 163
	KnowHealPod     KnowID = 164
	KnowModule      KnowID = 165
	KnowSpaceBase   KnowID = 166

	KnowRanch  KnowID = 167 // of the age of fields
	KnowHiring KnowID = 168 // of the kingdoms
)

// Eras. Stable on the wire.
const (
	EraStone    = 1
	EraFields   = 2
	EraMetal    = 3
	EraKingdoms = 4
	EraPrint    = 5
	EraIndustry = 6
	EraMotors   = 7
	EraInfo     = 8
	EraMind     = 9
	EraSpace    = 10
)

var eraNames = [...]string{"", "Idade da Pedra", "Idade dos Campos", "Idade dos Metais", "Idade dos Reinos", "Idade da Impressão", "Idade da Indústria", "Idade dos Motores", "Idade da Informação", "Idade da Inteligência", "Idade do Espaço"}

// Things done, for practice. Items use got and made.
const (
	didFeed    = "feed"    // put wood on a fire
	didPrey    = "prey"    // hunted an animal
	didSleep   = "sleep"   // slept a night at home
	didHarvest = "harvest" // picked something planted
	didFish    = "fish"
	didTrade   = "trade"
	didTame    = "tame"
	didSail    = "sail"  // tiles crossed by raft or boat
	didBeast   = "beast" // beat one that attacks people
	didWrite   = "write" // wrote a book
	didRide    = "ride"  // tiles crossed on a mount
	didFly     = "fly"   // tiles crossed in the air
	didLaunch  = "launch"
)

func got(id ItemID) string  { return fmt.Sprint("g", id) }
func made(id ItemID) string { return fmt.Sprint("m", id) }

// Practice is something to do a number of times before the idea comes.
type Practice struct {
	Key  string
	N    int
	Text string
}

// Knowledge is one thing people can know.
type Knowledge struct {
	ID       KnowID
	Era      int
	Name     string
	Book     bool // too complex to explain by talking
	Text     string
	Needs    []KnowID
	Practice []Practice
}

var knowledge = []Knowledge{
	{KnowKnapping, EraStone, "Pedra lascada", false, "Bater uma pedra na outra faz um corte afiado. Permite fazer facas.", nil,
		[]Practice{{got(ItemStone), 4, "Juntar pedras"}, {got(ItemFlint), 2, "Juntar sílex"}}},
	{KnowRope, EraStone, "Corda", false, "Torcer fibras do capim alto faz uma corda firme.", nil,
		[]Practice{{got(ItemFiber), 6, "Juntar fibras de capim alto"}}},
	{KnowFire, EraStone, "Fogo", false, "Faíscas de sílex em galhos secos. O fogo ilumina, aquece e afasta as feras.", nil,
		[]Practice{{got(ItemTwig), 8, "Juntar galhos"}, {got(ItemFlint), 3, "Juntar sílex"}}},
	{KnowHerbs, EraStone, "Ervas que curam", false, "Algumas folhas fecham feridas. Permite fazer emplastros.", nil,
		[]Practice{{got(ItemHerb), 4, "Juntar ervas"}}},
	{KnowAxe, EraStone, "Machado", false, "Pedra amarrada num cabo derruba árvores.", []KnowID{KnowKnapping, KnowRope},
		[]Practice{{made(ItemKnife), 1, "Fazer uma faca"}, {made(ItemRope), 2, "Fazer cordas"}}},
	{KnowSpear, EraStone, "Lança", false, "Sílex na ponta de uma vara. A primeira arma de caça.", []KnowID{KnowKnapping, KnowRope},
		[]Practice{{made(ItemKnife), 1, "Fazer uma faca"}, {got(ItemTwig), 14, "Juntar galhos"}}},
	{KnowCooking, EraStone, "Cozinhar", false, "Comida assada dá muito mais energia do que crua.", []KnowID{KnowFire},
		[]Practice{{got(ItemMeat), 2, "Conseguir carne"}, {didFeed, 1, "Pôr lenha no fogo"}}},
	{KnowBasket, EraStone, "Cestos", false, "Fibras trançadas viram um cesto: dá para carregar mais coisas.", []KnowID{KnowRope},
		[]Practice{{made(ItemRope), 5, "Fazer cordas"}}},
	{KnowTorch, EraStone, "Tocha", false, "Levar o fogo na mão. Ilumina o caminho e deixa as feras receosas.", []KnowID{KnowFire, KnowRope},
		[]Practice{{didFeed, 4, "Pôr lenha no fogo"}}},
	{KnowPickaxe, EraStone, "Picareta", false, "Quebra rochas inteiras e chega ao minério.", []KnowID{KnowAxe},
		[]Practice{{got(ItemWood), 9, "Cortar madeira"}, {got(ItemStone), 12, "Juntar pedras"}}},
	{KnowLeather, EraStone, "Couro", false, "Raspar e secar peles. Permite fazer roupas quentes e uma cama.", []KnowID{KnowSpear},
		[]Practice{{got(ItemHide), 3, "Conseguir peles"}}},
	{KnowTent, EraStone, "Tenda", false, "Um abrigo só seu, com lugar para dormir.", []KnowID{KnowAxe},
		[]Practice{{got(ItemWood), 9, "Cortar madeira"}, {made(ItemRope), 6, "Fazer cordas"}}},
	{KnowBow, EraStone, "Arco e flecha", false, "Caçar de longe, sem espantar o bicho.", []KnowID{KnowSpear},
		[]Practice{{didPrey, 4, "Caçar animais"}, {got(ItemFeather), 2, "Conseguir penas"}}},
	{KnowHut, EraStone, "Cabana", false, "Paredes de madeira e teto de palha. A tenda pode crescer.", []KnowID{KnowTent, KnowPickaxe},
		[]Practice{{didSleep, 1, "Dormir uma noite em casa"}, {got(ItemWood), 30, "Cortar madeira"}}},

	{KnowFarming, EraFields, "Plantio", false, "Um grão na terra vira muitos. Permite fazer a enxada, abrir canteiros e plantar.", []KnowID{KnowAxe, KnowBasket},
		[]Practice{{got(ItemWheatSeed), 6, "Colher grãos selvagens"}}},
	{KnowPottery, EraFields, "Cerâmica", false, "Barro queimado guarda água e comida. Permite fazer o forno e potes.", []KnowID{KnowFire, KnowBasket},
		[]Practice{{got(ItemClay), 8, "Juntar barro na beira da água"}}},
	{KnowFishing, EraFields, "Pesca", false, "Vara, linha e um anzol de osso.", []KnowID{KnowSpear},
		[]Practice{{got(ItemBone), 2, "Conseguir ossos"}, {made(ItemRope), 8, "Fazer cordas"}}},
	{KnowCarpentry, EraFields, "Marcenaria", false, "Serrar tábuas para fazer portas, baús e cercas.", []KnowID{KnowPickaxe},
		[]Practice{{got(ItemWood), 45, "Cortar madeira"}}},
	{KnowTaming, EraFields, "Criação", false, "Com comida e paciência, galinhas-do-mato e auroques passam a viver com você.", []KnowID{KnowFarming},
		[]Practice{{didHarvest, 6, "Colher o que plantou"}, {didPrey, 6, "Caçar animais"}}},
	{KnowRanch, EraFields, "Rancho", false, "Um teto para os bichos: eles dormem protegidos, põem os ovos no ninho e, bem alimentados, aumentam a família. Permite montar galinheiro, estábulo e celeiro.", []KnowID{KnowTaming, KnowCarpentry},
		[]Practice{{didTame, 2, "Amansar animais"}, {made(ItemPlank), 10, "Serrar tábuas"}}},
	{KnowBaking, EraFields, "Pão e panelas", false, "Moer, misturar e assar: pão, sopas e tortas.", []KnowID{KnowFarming, KnowCooking, KnowPottery},
		[]Practice{{didHarvest, 10, "Colher o que plantou"}, {made(ItemPot), 2, "Fazer potes"}}},
	{KnowWeaving, EraFields, "Tecelagem", false, "Fios cruzados viram tecido, para roupas e velas.", []KnowID{KnowFarming, KnowRope},
		[]Practice{{got(ItemFiber), 70, "Juntar fibras"}}},
	{KnowRemedies, EraFields, "Remédios", false, "Ferver ervas dá um chá que devolve bastante energia.", []KnowID{KnowHerbs, KnowPottery},
		[]Practice{{made(ItemBandage), 3, "Fazer emplastros"}}},
	{KnowTrade, EraFields, "Trocas", false, "Uma barraca com o que você oferece e o que quer em troca, mesmo quando você não está.", []KnowID{KnowCarpentry, KnowPottery},
		[]Practice{{didTrade, 3, "Trocar com o clã ou com barracas"}}},
	{KnowRaft, EraFields, "Jangada", false, "Troncos amarrados flutuam. Serve para lagos e para a beira do mar.", []KnowID{KnowCarpentry, KnowFishing},
		[]Practice{{didFish, 3, "Pescar"}}},
	{KnowHouse, EraFields, "Casa", false, "Tábuas, pedra e barro. A cabana pode virar uma casa. Permite fazer tijolos.", []KnowID{KnowHut, KnowCarpentry, KnowPottery},
		[]Practice{{got(ItemStone), 60, "Juntar pedras"}, {made(ItemPlank), 12, "Serrar tábuas"}}},

	{KnowCopper, EraMetal, "Cobre", false, "Certas pedras choram metal no fogo forte. Permite fazer a fornalha e ferramentas de cobre.", []KnowID{KnowPottery, KnowCarpentry},
		[]Practice{{got(ItemCopperOre), 6, "Quebrar minério de cobre"}, {got(ItemCoal), 3, "Quebrar carvão"}}},
	{KnowBronze, EraMetal, "Bronze", true, "Cobre com um pouco de estanho fica muito mais duro.", []KnowID{KnowCopper},
		[]Practice{{made(ItemCopperBar), 6, "Fundir cobre"}, {got(ItemTinOre), 4, "Quebrar minério de estanho"}}},
	{KnowIron, EraMetal, "Ferro", true, "Pede mais calor, mas dá as melhores ferramentas da época.", []KnowID{KnowBronze},
		[]Practice{{made(ItemBronzeBar), 6, "Fundir bronze"}, {got(ItemIronOre), 6, "Quebrar minério de ferro"}}},
	{KnowMining, EraMetal, "Mineração", false, "Escorar o teto com vigas e descer com corda e tocha. Permite abrir uma mina em qualquer terra: cada lugar guarda minérios e perigos diferentes.", []KnowID{KnowCopper, KnowTorch, KnowRope},
		[]Practice{{got(ItemStone), 90, "Juntar pedras"}, {got(ItemCopperOre), 14, "Quebrar minério de cobre"}, {got(ItemCoal), 10, "Quebrar carvão"}}},
	{KnowReading, EraMetal, "Leitura", false, "As marcas de contar viram sinais, e os sinais viram palavras. Permite estudar livros.", []KnowID{KnowTrade},
		[]Practice{{didTrade, 8, "Trocar com o clã ou com barracas"}}},
	{KnowWriting, EraMetal, "Escrita", false, "Folhas, tinta e uma mesa para escrever.", []KnowID{KnowReading},
		[]Practice{{got(ItemFeather), 6, "Conseguir penas"}, {made(ItemPot), 5, "Fazer potes"}}},
	{KnowBooks, EraMetal, "Fazer livros", true, "Escrever o que você sabe para outra pessoa aprender, mesmo longe de você.", []KnowID{KnowWriting, KnowLeather},
		[]Practice{{made(ItemSheet), 10, "Fazer folhas"}, {made(ItemInk), 2, "Fazer tinta"}}},
	{KnowRiding, EraMetal, "Montaria", false, "Um cavalo selvagem pode aceitar você nas costas.", []KnowID{KnowTaming},
		[]Practice{{didTame, 2, "Amansar animais"}}},
	{KnowCart, EraMetal, "Roda e carroça", true, "Com rodas dá para levar muito mais coisas.", []KnowID{KnowRiding, KnowCopper},
		[]Practice{{made(ItemCopperBar), 8, "Fundir cobre"}, {made(ItemPlank), 30, "Serrar tábuas"}}},
	{KnowSailing, EraMetal, "Barco a vela", true, "O vento leva você pelo mar aberto, até o outro lado do mundo.", []KnowID{KnowRaft, KnowWeaving, KnowBronze},
		[]Practice{{didSail, 200, "Navegar de jangada"}, {made(ItemCloth), 6, "Tecer"}}},
	{KnowBigHouse, EraMetal, "Casa grande", true, "Vigas presas com ferro sustentam uma casa maior.", []KnowID{KnowHouse, KnowIron},
		[]Practice{{made(ItemBrick), 20, "Queimar tijolos"}, {made(ItemIronBar), 4, "Fundir ferro"}}},
	{KnowMedicine, EraMetal, "Medicina", true, "Anotar o que cura e o que não cura. Permite fazer um remédio que devolve toda a energia.", []KnowID{KnowRemedies, KnowWriting},
		[]Practice{{made(ItemTea), 5, "Fazer chá de ervas"}}},

	{KnowMasonry, EraKingdoms, "Cantaria", false, "Cortar pedra em blocos que se encaixam. Permite fazer muralhas e lanternas.", []KnowID{KnowHouse, KnowCopper},
		[]Practice{{got(ItemStone), 160, "Juntar pedras"}, {made(ItemBrick), 10, "Queimar tijolos"}}},
	{KnowMill, EraKingdoms, "Moinho", false, "O vento gira a pedra, e a pedra mói o grão. Com farinha, o mesmo trigo dá muito mais pão.", []KnowID{KnowBaking, KnowCarpentry},
		[]Practice{{didHarvest, 50, "Colher o que plantou"}, {made(ItemBread), 6, "Assar pães"}}},
	{KnowPreserves, EraKingdoms, "Queijo e banquetes", false, "Leite que não estraga e uma mesa farta para receber os amigos.", []KnowID{KnowBaking, KnowTaming},
		[]Practice{{got(ItemMilk), 4, "Tirar leite"}, {made(ItemPot), 8, "Fazer potes"}}},
	{KnowHiring, EraKingdoms, "Contratar gente", false, "Com um teto, comida e um pagamento justo, outras pessoas vêm trabalhar na sua fazenda. Permite montar o alojamento.", []KnowID{KnowHouse, KnowTrade, KnowRanch},
		[]Practice{{didHarvest, 40, "Colher o que plantou"}, {didTrade, 8, "Trocar com o clã ou com barracas"}}},
	{KnowCoin, EraKingdoms, "Moeda", false, "Um pedacinho de ouro que todos aceitam. Com moedas, as aldeias compram e vendem de tudo.", []KnowID{KnowTrade, KnowCopper},
		[]Practice{{didTrade, 20, "Trocar com o clã ou com barracas"}, {got(ItemGoldOre), 2, "Conseguir ouro"}}},
	{KnowSaddle, EraKingdoms, "Sela e ferraduras", false, "Um cavalo ferrado e selado corre muito mais.", []KnowID{KnowRiding, KnowIron, KnowLeather},
		[]Practice{{got(ItemHide), 40, "Conseguir peles"}, {made(ItemIronBar), 6, "Fundir ferro"}}},
	{KnowStealth, EraKingdoms, "Passo da noite", false, "Andar sem ser visto. Permite fazer um manto escuro que engana as feras e a caça.", []KnowID{KnowWeaving, KnowTorch, KnowLeather},
		[]Practice{{didBeast, 12, "Vencer feras"}, {made(ItemCloth), 4, "Tecer"}}},
	{KnowArmor, EraKingdoms, "Armadura", true, "Ferro sobre couro sobre pano. Os golpes machucam bem menos.", []KnowID{KnowIron, KnowLeather, KnowWeaving},
		[]Practice{{made(ItemIronBar), 8, "Fundir ferro"}, {didBeast, 8, "Vencer feras"}}},
	{KnowSteel, EraKingdoms, "Aço", true, "Ferro dobrado no carvão muitas vezes. Permite fazer as espadas dos grandes guerreiros.", []KnowID{KnowIron},
		[]Practice{{made(ItemIronBar), 12, "Fundir ferro"}, {got(ItemCoal), 40, "Quebrar carvão"}}},
	{KnowShip, EraKingdoms, "Navio", true, "Um casco comprido, uma vela enorme e lugar para os amigos.", []KnowID{KnowSailing, KnowIron},
		[]Practice{{didSail, 700, "Navegar"}, {made(ItemCloth), 14, "Tecer"}}},
	{KnowStoneHouse, EraKingdoms, "Casa de pedra", true, "Paredes grossas que duram mais do que quem as fez.", []KnowID{KnowBigHouse, KnowMasonry},
		[]Practice{{made(ItemBlock), 40, "Cortar blocos de pedra"}}},
	{KnowCastle, EraKingdoms, "Castelo", true, "Torres, um salão e muita terra em volta. A casa de quem manda.", []KnowID{KnowStoneHouse, KnowSteel},
		[]Practice{{made(ItemBlock), 120, "Cortar blocos de pedra"}, {made(ItemSteelBar), 8, "Fundir aço"}}},
	{KnowLongbow, EraKingdoms, "Arco longo", true, "Um arco da altura de quem atira. A flecha vai mais longe e bate com o dobro da força.", []KnowID{KnowBow, KnowCarpentry}, nil},
	{KnowElixir, EraKingdoms, "Elixir", true, "Devolve toda a energia e dá coragem: por um tempo os golpes doem menos, e nem frio nem fome incomodam.", []KnowID{KnowMedicine}, nil},
	{KnowDeepForge, EraKingdoms, "Forja profunda", true, "Aço e ametista no fogo da montanha viram aço lunar, o mais forte que existe. Com escamas de dragão, faz a melhor armadura.", []KnowID{KnowSteel}, nil},

	{KnowGlass, EraPrint, "Vidro", false, "Areia derretida que deixa a luz passar. A areia se faz moendo pedra.", []KnowID{KnowMill, KnowCopper},
		[]Practice{{made(ItemBrick), 30, "Queimar tijolos"}, {got(ItemCoal), 60, "Quebrar carvão"}}},
	{KnowPastry, EraPrint, "Massas e bolos", false, "Macarrão com queijo, e bolos que se dividem com quem está por perto.", []KnowID{KnowMill, KnowPreserves},
		[]Practice{{made(ItemFlour), 60, "Moer farinha"}, {got(ItemEgg), 8, "Juntar ovos"}}},
	{KnowMusic, EraPrint, "Música", false, "Cordas esticadas numa caixa de madeira. Quem ouve descansa um pouco.", []KnowID{KnowCarpentry, KnowWeaving},
		[]Practice{{made(ItemFeast), 3, "Preparar banquetes"}, {made(ItemRope), 40, "Fazer cordas"}}},
	{KnowPress, EraPrint, "Imprensa", true, "Letras de metal, tinta e uma prensa: quatro livros iguais pelo trabalho de dois.", []KnowID{KnowBooks, KnowIron},
		[]Practice{{didWrite, 4, "Escrever livros"}, {made(ItemSheet), 60, "Fazer folhas"}}},
	{KnowLibrary, EraPrint, "Biblioteca", false, "Uma estante aberta a todos. Quem passa pode estudar ali mesmo, sem levar o livro.", []KnowID{KnowPress, KnowGlass},
		[]Practice{{didWrite, 8, "Escrever ou imprimir livros"}}},
	{KnowGunpowder, EraPrint, "Pólvora", true, "Salitre, enxofre e carvão. Queima tão depressa que empurra tudo em volta.", []KnowID{KnowIron, KnowRemedies},
		[]Practice{{got(ItemSaltpeter), 6, "Quebrar salitre nos pedregais"}, {got(ItemSulfur), 6, "Quebrar enxofre nas montanhas"}}},
	{KnowFireworks, EraPrint, "Fogos e barris", true, "Fogos que espantam as feras e barris que abrem a montanha. Acenda e corra.", []KnowID{KnowGunpowder, KnowWriting},
		[]Practice{{made(ItemPowder), 24, "Fazer pólvora"}}},
	{KnowMusket, EraPrint, "Mosquete", true, "Um tiro forte e de muito longe, mas demora para carregar, e o barulho corre a mata inteira.", []KnowID{KnowGunpowder, KnowSteel},
		[]Practice{{made(ItemPowder), 12, "Fazer pólvora"}, {didBeast, 25, "Vencer feras"}}},
	{KnowLenses, EraPrint, "Lentes", true, "Vidro curvo aproxima o que está longe. Permite fazer uma luneta, que clareia o mapa.", []KnowID{KnowGlass, KnowReading},
		[]Practice{{made(ItemGlass), 12, "Fazer vidro"}}},
	{KnowSurgery, EraPrint, "Cirurgia", true, "Limpar, abrir, costurar. Quem sabe cuida de todos em volta de uma vez.", []KnowID{KnowMedicine, KnowSteel, KnowGlass},
		[]Practice{{made(ItemMedicine), 6, "Fazer remédios"}, {made(ItemCloth), 12, "Tecer"}}},
	{KnowCarriage, EraPrint, "Carruagem", true, "Molas de aço, bancos de couro e lugar para três amigos. Leva mais carga do que a carroça.", []KnowID{KnowCart, KnowSaddle, KnowSteel},
		[]Practice{{didRide, 1200, "Cavalgar"}, {made(ItemPlank), 80, "Serrar tábuas"}}},
	{KnowBalloon, EraPrint, "Balão", true, "O ar quente sobe, e leva um cesto junto. Passa por cima de rios, matas e montanhas.", []KnowID{KnowWeaving, KnowLenses, KnowGunpowder},
		[]Practice{{didFeed, 40, "Pôr lenha no fogo e ver a fumaça subir"}, {made(ItemCloth), 30, "Tecer"}}},
	{KnowPalace, EraPrint, "Palácio", true, "Janelas do chão ao teto, um jardim e música no salão.", []KnowID{KnowCastle, KnowGlass},
		[]Practice{{made(ItemGlass), 30, "Fazer vidro"}, {made(ItemBlock), 240, "Cortar blocos de pedra"}}},

	{KnowCanning, EraIndustry, "Comida em lata", false, "Fechada na lata, a comida dura anos e alimenta muito.", []KnowID{KnowPreserves, KnowBronze},
		[]Practice{{made(ItemStew), 10, "Fazer cozidos"}, {got(ItemTinOre), 24, "Quebrar minério de estanho"}}},
	{KnowFertilizer, EraIndustry, "Adubo", false, "Osso moído e salitre dão força à terra. As plantas crescem bem mais depressa.", []KnowID{KnowGunpowder, KnowFarming},
		[]Practice{{didHarvest, 120, "Colher o que plantou"}, {got(ItemSaltpeter), 16, "Quebrar salitre"}}},
	{KnowSteam, EraIndustry, "Vapor", true, "Água fervendo empurra um pistão, e o pistão move o que você quiser. Permite fazer a máquina a vapor.", []KnowID{KnowSteel, KnowMill, KnowGlass},
		[]Practice{{got(ItemCoal), 140, "Quebrar carvão"}, {made(ItemSteelBar), 14, "Fundir aço"}}},
	{KnowFoundry, EraIndustry, "Alto-forno", true, "Uma torre de tijolos que funde aço direto do minério, com metade do trabalho.", []KnowID{KnowSteel, KnowMasonry},
		[]Practice{{made(ItemSteelBar), 20, "Fundir aço"}, {made(ItemBrick), 60, "Queimar tijolos"}}},
	{KnowBicycle, EraIndustry, "Bicicleta", false, "Duas rodas leves e um par de pedais. Corre mais que um cavalo, e não come.", []KnowID{KnowCart, KnowFoundry},
		[]Practice{{didRide, 1800, "Cavalgar"}, {made(ItemSteelBar), 30, "Fundir aço"}}},
	{KnowIrrigation, EraIndustry, "Bomba d'água", false, "O vapor puxa a água do fundo da terra e rega a horta por você, todos os dias.", []KnowID{KnowSteam, KnowFarming},
		[]Practice{{made(ItemEngine), 1, "Fazer máquinas a vapor"}, {didHarvest, 160, "Colher o que plantou"}}},
	{KnowFactory, EraIndustry, "Fábrica", true, "Ponha carvão e material: ela trabalha sozinha, mesmo sem você, e rende o dobro.", []KnowID{KnowSteam, KnowFoundry},
		[]Practice{{made(ItemEngine), 2, "Fazer máquinas a vapor"}, {made(ItemBrick), 90, "Queimar tijolos"}}},
	{KnowRailway, EraIndustry, "Ferrovia", true, "Trilhos de aço e uma locomotiva. Leva seis amigos e muita carga, mais depressa do que tudo o que anda no chão.", []KnowID{KnowSteam, KnowFoundry, KnowCarriage},
		[]Practice{{made(ItemEngine), 3, "Fazer máquinas a vapor"}, {didRide, 2400, "Cavalgar"}}},
	{KnowSteamer, EraIndustry, "Navio a vapor", true, "Não espera o vento: queima carvão e atravessa o mar em pouco tempo.", []KnowID{KnowSteam, KnowShip},
		[]Practice{{made(ItemEngine), 2, "Fazer máquinas a vapor"}, {didSail, 1800, "Navegar"}}},
	{KnowGaslight, EraIndustry, "Luz de gás", true, "O carvão aquecido solta um gás que queima claro a noite toda. As feras não entram nessa luz.", []KnowID{KnowGlass, KnowFoundry},
		[]Practice{{made(ItemGlass), 40, "Fazer vidro"}, {made(ItemLamp), 4, "Fazer lanternas"}}},
	{KnowTelegraph, EraIndustry, "Telégrafo", true, "Um fio de cobre leva recados num instante. Dá para negociar com os dois clãs sem sair do lugar.", []KnowID{KnowPress, KnowLenses},
		[]Practice{{made(ItemCopperBar), 40, "Fundir cobre"}, {didTrade, 60, "Trocar com o clã ou com barracas"}}},
	{KnowRifle, EraIndustry, "Rifle de repetição", true, "Atira de novo antes de a fera entender o que houve. Usa os mesmos cartuchos do mosquete.", []KnowID{KnowMusket, KnowFoundry},
		[]Practice{{made(ItemCartridge), 60, "Fazer cartuchos"}, {didBeast, 45, "Vencer feras"}}},
	{KnowVaccine, EraIndustry, "Vacina", true, "Uma dose fraca ensina o corpo a se defender. Por sete dias, a energia máxima fica maior.", []KnowID{KnowSurgery, KnowLenses},
		[]Practice{{made(ItemMedKit), 4, "Fazer estojos de cirurgia"}, {got(ItemMilk), 16, "Tirar leite"}}},
	{KnowMansion, EraIndustry, "Mansão", true, "Tijolo, vidro e uma caldeira que aquece todos os quartos.", []KnowID{KnowPalace, KnowSteam},
		[]Practice{{made(ItemBrick), 160, "Queimar tijolos"}, {made(ItemEngine), 3, "Fazer máquinas a vapor"}}},

	{KnowOil, EraMotors, "Petróleo", false, "Aquela poça preta que não seca serve para muita coisa. Permite fazer um poço que tira petróleo sozinho.", []KnowID{KnowFoundry, KnowSteam},
		[]Practice{{got(ItemOil), 10, "Juntar petróleo em poças no pântano, na neve ou na praia"}, {made(ItemEngine), 4, "Fazer máquinas a vapor"}}},
	{KnowRefining, EraMotors, "Gasolina", true, "Aquecido com cuidado, o petróleo solta um líquido claro que pega fogo num instante.", []KnowID{KnowOil, KnowGlass},
		[]Practice{{got(ItemOil), 40, "Conseguir petróleo"}, {made(ItemGlass), 60, "Fazer vidro"}}},
	{KnowAsphalt, EraMotors, "Asfalto", false, "Petróleo grosso e pedra moída viram um chão liso. Todo mundo anda mais depressa nele.", []KnowID{KnowOil, KnowMasonry},
		[]Practice{{got(ItemOil), 30, "Conseguir petróleo"}, {got(ItemStone), 300, "Juntar pedras"}}},
	{KnowCombustion, EraMotors, "Motor a gasolina", true, "Pequenas explosões, uma atrás da outra, giram um eixo. Pequeno, leve e muito forte.", []KnowID{KnowRefining, KnowSteam},
		[]Practice{{made(ItemGasoline), 12, "Fazer gasolina"}, {made(ItemSteelBar), 60, "Fundir aço"}}},
	{KnowPowerTools, EraMotors, "Ferramentas a motor", false, "A motosserra e a britadeira levam de uma vez tudo o que estiver encostado.", []KnowID{KnowCombustion},
		[]Practice{{made(ItemMotor), 1, "Fazer motores a gasolina"}, {got(ItemWood), 400, "Cortar madeira"}}},
	{KnowCar, EraMotors, "Automóvel", true, "Quatro rodas, um motor e lugar para três amigos. No asfalto, ninguém alcança.", []KnowID{KnowCombustion, KnowCarriage, KnowBicycle},
		[]Practice{{made(ItemMotor), 2, "Fazer motores a gasolina"}, {didRide, 3400, "Cavalgar, pedalar ou andar de trem"}}},
	{KnowTractor, EraMotors, "Trator", false, "Passe com ele pela horta: colhe, semeia e rega três fileiras de uma vez.", []KnowID{KnowCombustion, KnowFertilizer},
		[]Practice{{made(ItemMotor), 1, "Fazer motores a gasolina"}, {didHarvest, 260, "Colher o que plantou"}}},
	{KnowPlane, EraMotors, "Avião", true, "Asas, hélices e coragem. O outro lado do mundo fica a menos de um minuto.", []KnowID{KnowCombustion, KnowBalloon},
		[]Practice{{made(ItemMotor), 3, "Fazer motores a gasolina"}, {didFly, 400, "Voar de balão"}}},
	{KnowElectricity, EraMotors, "Eletricidade", true, "Um ímã girando dentro de fios de cobre. Permite fazer geradores e luz elétrica, e as fábricas por perto trabalham em dobro, sem carvão.", []KnowID{KnowCombustion, KnowTelegraph},
		[]Practice{{made(ItemMotor), 2, "Fazer motores a gasolina"}, {made(ItemCopperBar), 80, "Fundir cobre"}}},
	{KnowFridge, EraMotors, "Geladeira", false, "Frio guardado numa caixa. Cabe muita coisa dentro, e perto dela dá para fazer sorvete.", []KnowID{KnowElectricity, KnowCanning},
		[]Practice{{made(ItemBulb), 4, "Fazer luzes elétricas"}, {got(ItemMilk), 30, "Tirar leite"}}},
	{KnowRadio, EraMotors, "Rádio", true, "Música para todos em volta, e uma voz que conta como vai ficar o tempo.", []KnowID{KnowElectricity, KnowMusic},
		[]Practice{{made(ItemBulb), 6, "Fazer luzes elétricas"}, {made(ItemCopperBar), 100, "Fundir cobre"}}},
	{KnowMachineGun, EraMotors, "Metralhadora", true, "Um cartucho empurra o outro. Nenhuma fera chega perto, enquanto houver munição.", []KnowID{KnowRifle, KnowFactory},
		[]Practice{{made(ItemCartridge), 180, "Fazer cartuchos"}, {didBeast, 80, "Vencer feras"}}},
	{KnowAntibiotic, EraMotors, "Antibiótico", true, "Um mofo que mata a doença sem matar o doente. Quem toma não cai na primeira vez em que a energia acaba.", []KnowID{KnowVaccine},
		[]Practice{{made(ItemVaccine), 12, "Fazer vacinas"}, {got(ItemMushroom), 40, "Juntar cogumelos"}}},
	{KnowTower, EraMotors, "Prédio", true, "Aço dentro do concreto, e um elevador. Tem quarto para as visitas: qualquer amigo pode dormir nele.", []KnowID{KnowMansion, KnowElectricity},
		[]Practice{{made(ItemSteelBar), 120, "Fundir aço"}, {made(ItemGlass), 120, "Fazer vidro"}}},

	{KnowChip, EraInfo, "Chip", true, "Areia pura, cobre e um fio de ouro. Milhares de chaves minúsculas numa plaquinha: ela pensa em sim e não.", []KnowID{KnowElectricity, KnowLenses},
		[]Practice{{made(ItemBulb), 20, "Fazer luzes elétricas"}, {got(ItemGoldOre), 24, "Conseguir ouro"}}},
	{KnowSolar, EraInfo, "Energia solar", false, "A luz do sol vira eletricidade, e a bateria guarda um pouco para a noite. Sem barulho e sem gasolina.", []KnowID{KnowChip},
		[]Practice{{made(ItemChip), 6, "Fazer chips"}, {made(ItemGlass), 160, "Fazer vidro"}}},
	{KnowComputer, EraInfo, "Computador", true, "Uma máquina que faz contas, guarda tudo e nunca esquece. Mostra como estão as suas fábricas, os poços e as plantações.", []KnowID{KnowChip, KnowRadio},
		[]Practice{{made(ItemChip), 16, "Fazer chips"}, {didWrite, 12, "Escrever ou imprimir livros"}}},
	{KnowInternet, EraInfo, "Internet", true, "Computadores que conversam. Uma biblioteca que todos leem ao mesmo tempo, recados para quem não está e compras sem sair de casa.", []KnowID{KnowComputer},
		[]Practice{{made(ItemComputer), 2, "Fazer computadores"}, {didTrade, 110, "Trocar com o clã ou com barracas"}}},
	{KnowPhone, EraInfo, "Celular", false, "Um computador que cabe no bolso. Funciona em qualquer lugar com sinal.", []KnowID{KnowInternet, KnowSolar},
		[]Practice{{made(ItemBattery), 16, "Fazer baterias"}, {made(ItemAntenna), 1, "Fazer antenas"}}},
	{KnowRobot, EraInfo, "Robô", true, "Ele repete o que mandarem, sem cansar. Colhe, rega, corta lenha, quebra pedra e traz tudo para a base.", []KnowID{KnowComputer, KnowSolar, KnowFactory},
		[]Practice{{made(ItemMotor), 6, "Fazer motores a gasolina"}, {made(ItemChip), 30, "Fazer chips"}}},
	{KnowRocket, EraInfo, "Foguete", true, "Uma explosão que só empurra para cima. Leva pouca carga, mas chega às nuvens, e um pouco além.", []KnowID{KnowComputer, KnowPlane, KnowFireworks},
		[]Practice{{made(ItemFirework), 24, "Fazer fogos"}, {made(ItemGasoline), 100, "Fazer gasolina"}}},
	{KnowSatellite, EraInfo, "Satélite", true, "Uma lua pequena feita por gente. De lá se vê o mundo inteiro, e o sinal chega a todos.", []KnowID{KnowRocket, KnowInternet, KnowSolar},
		[]Practice{{didLaunch, 2, "Lançar foguetes"}, {made(ItemChip), 60, "Fazer chips"}}},
	{KnowElectricCar, EraInfo, "Carro elétrico", false, "Silencioso e mais rápido que o outro. Em vez de gasolina, recarrega sozinho perto da energia.", []KnowID{KnowCar, KnowSolar},
		[]Practice{{made(ItemBattery), 28, "Fazer baterias"}, {didRide, 4600, "Andar sobre rodas, trilhos ou a cavalo"}}},
	{KnowModern, EraInfo, "Casa moderna", true, "Paredes de vidro e um telhado que vira energia. A casa inteira funciona sozinha.", []KnowID{KnowTower, KnowSolar},
		[]Practice{{made(ItemSolar), 3, "Fazer painéis solares"}, {made(ItemGlass), 240, "Fazer vidro"}}},
	{KnowShock, EraInfo, "Arma de choque", false, "Um raio pequeno que cabe na mão. Paralisa a fera e pula para a que estiver ao lado.", []KnowID{KnowRifle, KnowSolar},
		[]Practice{{made(ItemBattery), 36, "Fazer baterias"}, {didBeast, 100, "Vencer feras"}}},
	{KnowMicrowave, EraInfo, "Micro-ondas", false, "Ondas de rádio que esquentam comida. Pizza e pipoca em dois minutos.", []KnowID{KnowFridge, KnowChip, KnowPastry},
		[]Practice{{made(ItemIceCream), 8, "Fazer sorvete"}, {made(ItemPasta), 8, "Fazer macarrão"}}},
	{KnowPatch, EraInfo, "Adesivo de remédio", true, "Cola na pele e solta o remédio aos poucos. A energia volta sozinha enquanto você anda.", []KnowID{KnowAntibiotic, KnowChip},
		[]Practice{{made(ItemAntibiotic), 8, "Fazer antibióticos"}, {got(ItemHerb), 100, "Juntar ervas"}}},

	{KnowAI, EraMind, "Inteligência artificial", true, "Um cérebro feito de chips que aprende com exemplos. Ninguém escreve cada passo: ele entende o que se quer.", []KnowID{KnowInternet, KnowRobot},
		[]Practice{{made(ItemChip), 100, "Fazer chips"}, {made(ItemRobot), 3, "Fazer robôs"}}},
	{KnowAssistant, EraMind, "Assistente", false, "Uma voz no celular que responde perguntas, encontra o que você procura e traduz a outra língua na hora.", []KnowID{KnowAI, KnowPhone},
		[]Practice{{made(ItemCore), 2, "Fazer cérebros artificiais"}, {didWrite, 16, "Escrever ou imprimir livros"}}},
	{KnowAndroid, EraMind, "Androide", true, "Um robô com braços, pernas e juízo. Olha em volta, vê o que precisa ser feito e faz. Também viaja com você e protege.", []KnowID{KnowAI},
		[]Practice{{made(ItemCore), 5, "Fazer cérebros artificiais"}, {made(ItemBattery), 60, "Fazer baterias"}}},
	{KnowAutomation, EraMind, "Automação", true, "Diga o que nunca pode faltar. A central confere os baús, faz o que falta e pede o resto aos androides.", []KnowID{KnowAI},
		[]Practice{{made(ItemCore), 7, "Fazer cérebros artificiais"}, {made(ItemMotor), 10, "Fazer motores a gasolina"}}},
	{KnowSentinel, EraMind, "Sentinela", false, "Uma torre que reconhece as feras e cuida do lugar enquanto você dorme. Gente e bichos mansos ela deixa em paz.", []KnowID{KnowAI, KnowShock},
		[]Practice{{made(ItemShockGun), 2, "Fazer armas de choque"}, {didBeast, 130, "Vencer feras"}}},
	{KnowSmartRifle, EraMind, "Rifle inteligente", true, "A bala enxerga o alvo e faz a curva atrás dele.", []KnowID{KnowAI, KnowMachineGun},
		[]Practice{{made(ItemCartridge), 260, "Fazer cartuchos"}, {didBeast, 160, "Vencer feras"}}},
	{KnowNanobots, EraMind, "Nanorrobôs", true, "Robôs menores que um grão de pó passeiam pelo sangue e fecham qualquer ferida, por dois dias.", []KnowID{KnowAI, KnowPatch},
		[]Practice{{made(ItemPatch), 8, "Fazer adesivos de remédio"}, {made(ItemCore), 8, "Fazer cérebros artificiais"}}},
	{KnowAirTaxi, EraMind, "Drone de passageiros", true, "Diga para onde quer ir. Ele decola, voa, pousa e ainda deixa você olhar pela janela.", []KnowID{KnowAI, KnowElectricCar, KnowPlane},
		[]Practice{{didFly, 3000, "Voar"}, {made(ItemBattery), 90, "Fazer baterias"}}},
	{KnowGrower, EraMind, "Horta vertical", false, "Prateleiras de plantas com luz própria. Dá tomate no inverno e nunca espera pela chuva.", []KnowID{KnowAI, KnowSolar, KnowFertilizer},
		[]Practice{{didHarvest, 320, "Colher o que plantou"}, {made(ItemFertilizer), 30, "Fazer adubo"}}},
	{KnowKitchen, EraMind, "Cozinha robótica", false, "Fogão, geladeira e micro-ondas com um par de braços. Faz qualquer prato, e alguns que só ela sabe.", []KnowID{KnowAI, KnowMicrowave},
		[]Practice{{made(ItemPizza), 10, "Fazer pizza"}, {made(ItemPopcorn), 18, "Fazer pipoca"}}},
	{KnowSmartHome, EraMind, "Casa inteligente", true, "Ela rega a horta, guarda o que ficou no chão, afasta as feras, tem internet própria e cuida de quem está dentro.", []KnowID{KnowModern, KnowAI},
		[]Practice{{made(ItemCore), 12, "Fazer cérebros artificiais"}, {made(ItemSolar), 8, "Fazer painéis solares"}}},

	{KnowSpaceflight, EraSpace, "Voo espacial", true, "Um foguete com cadeiras, janela e um computador que não se assusta. A Lua fica a uma contagem regressiva daqui.", []KnowID{KnowRocket, KnowAI},
		[]Practice{{didLaunch, 5, "Lançar foguetes"}, {made(ItemCore), 14, "Fazer cérebros artificiais"}}},
	{KnowSuit, EraSpace, "Traje espacial", false, "Uma roupa com ar dentro. Na Lua não há nada para respirar: sem ela, ninguém dá dez passos.", []KnowID{KnowSpaceflight, KnowPatch},
		[]Practice{{made(ItemPatch), 10, "Fazer adesivos de remédio"}, {made(ItemGlass), 300, "Fazer vidro"}}},
	{KnowRover, EraSpace, "Jipe lunar", false, "Quatro rodas de metal e nenhum teto. O sol de lá nunca se põe, então a bateria nunca acaba.", []KnowID{KnowSuit, KnowElectricCar},
		[]Practice{{got(ItemMoonRock), 30, "Conseguir rocha lunar"}, {didRide, 6000, "Andar sobre rodas, trilhos ou a cavalo"}}},
	{KnowPlasma, EraSpace, "Rifle de plasma", true, "Um pedaço de sol preso por um cristal lunar. O tiro atravessa tudo o que estiver na linha.", []KnowID{KnowSmartRifle, KnowSuit},
		[]Practice{{got(ItemMoonCrystal), 8, "Conseguir cristal lunar"}, {didBeast, 200, "Vencer feras"}}},
	{KnowSpaceFood, EraSpace, "Comida de astronauta", false, "Um banquete espremido num pacotinho. Não faz migalhas e não sai voando.", []KnowID{KnowSuit, KnowKitchen, KnowCanning},
		[]Practice{{made(ItemMeal), 8, "Fazer refeições na cozinha robótica"}, {made(ItemCanned), 30, "Fazer comida enlatada"}}},
	{KnowHealPod, EraSpace, "Câmara de cura", true, "Deite, feche a tampa e respire fundo. A luz do cristal conserta tudo de uma vez, e o corpo não sente fome nem frio até o dia seguinte.", []KnowID{KnowNanobots, KnowSpaceflight},
		[]Practice{{made(ItemNanobots), 5, "Fazer nanorrobôs"}, {got(ItemMoonCrystal), 5, "Conseguir cristal lunar"}}},
	{KnowModule, EraSpace, "Módulo lunar", true, "Uma casinha redonda para montar na Lua. Tem ar, luz e uma cama.", []KnowID{KnowSuit, KnowModern},
		[]Practice{{got(ItemMoonRock), 60, "Conseguir rocha lunar"}, {made(ItemSolar), 9, "Fazer painéis solares"}}},
	{KnowSpaceBase, EraSpace, "Base espacial", true, "Uma casa sob cúpulas. No terreno dela tudo cresce em qualquer estação, e as naves e os foguetes se abastecem sozinhos.", []KnowID{KnowSmartHome, KnowModule},
		[]Practice{{made(ItemModule), 2, "Fazer módulos lunares"}, {made(ItemCore), 18, "Fazer cérebros artificiais"}}},
}

var knowByID = func() map[KnowID]*Knowledge {
	m := make(map[KnowID]*Knowledge)
	for i := range knowledge {
		m[knowledge[i].ID] = &knowledge[i]
	}
	return m
}()

// AllKnowledge returns the tree, in the order the client shows. Read-only.
func AllKnowledge() []Knowledge { return knowledge }

// realOnes drops what this version of the game doesn't know about: a save may
// come from another.
func realOnes(list []KnowID) []KnowID {
	return slices.DeleteFunc(list, func(k KnowID) bool { return knowByID[k] == nil })
}

func (p *Player) knows(k KnowID) bool { return p.shines() || slices.Contains(p.Life.Known, k) }

// missing returns what someone still has to learn before k.
func missing(k *Knowledge, knows func(KnowID) bool) []KnowID {
	var out []KnowID
	for _, n := range k.Needs {
		if !knows(n) {
			out = append(out, n)
		}
	}
	return out
}

func (p *Player) canLearn(k KnowID) bool {
	n := knowByID[k]
	return n != nil && !p.knows(k) && len(missing(n, p.knows)) == 0
}

func names(ids []KnowID) string {
	var out []string
	for _, k := range ids {
		out = append(out, knowByID[k].Name)
	}
	return strings.Join(out, ", ")
}

// era is the latest one of which a person knows enough: half of its
// knowledge, having been through the ones before.
func eraOf(knows func(KnowID) bool) int {
	era := EraStone
	for e := EraFields; e < len(eraNames); e++ {
		have, all := 0, 0
		for i := range knowledge {
			if knowledge[i].Era == e {
				all++
				if knows(knowledge[i].ID) {
					have++
				}
			}
		}
		if have*3 < all { // a third of what is new is enough to live differently
			break
		}
		era = e
	}
	return era
}

func (p *Player) era() int { return eraOf(p.knows) }

// did counts practice, which may give the player an idea.
func (w *World) did(p *Player, key string, n int) {
	if n <= 0 {
		return
	}
	if p.Life.Did == nil {
		p.Life.Did = map[string]int{}
	}
	p.Life.Did[key] += n
	if p.Life.Muse >= w.Day() { // full of ideas
		p.Life.Did[key] += n
	}
	p.knowDirty = true
	w.counts(p, RequestDo, key, MobNone, n)
	w.ideas(p)
}

// ideas gives a player whatever they have practiced enough for.
func (w *World) ideas(p *Player) {
	for more := true; more; {
		more = false
		for i := range knowledge {
			if k := &knowledge[i]; taughtBy[k.ID] == 0 && p.canLearn(k.ID) && p.practiced(k) {
				w.learn(p, k.ID, proto.LearnedAlone, "")
				more = true
			}
		}
	}
}

func (p *Player) practiced(k *Knowledge) bool {
	for _, t := range k.Practice {
		if p.Life.Did[t.Key] < t.N {
			return false
		}
	}
	return true
}

// learn adds to what a player knows. how is one of the proto.Learned kinds.
func (w *World) learn(p *Player, k KnowID, how uint8, from string) {
	before := p.era()
	p.Life.Known = append(p.Life.Known, k)
	p.HP += EnergyPerKnow
	p.knowDirty = true
	w.send(p, proto.Learned{T: proto.TypeLearned, Know: uint8(k), How: how, From: from})
	if e := p.era(); e > before && p.Name != "" {
		w.broadcastSys(fmt.Sprintf("%s chegou à %s!", p.Name, eraNames[e]))
	}
	w.savePlayer(p)
}

// sendKnow tells a player what they know and have practiced.
func (w *World) sendKnow(p *Player) {
	p.knowDirty = false
	msg := proto.Know{T: proto.TypeKnow, Era: p.era(), Did: p.Life.Did, Tongue: int(p.Life.Tongue.Knows)}
	for _, k := range p.Life.Known {
		msg.Known = append(msg.Known, int(k))
	}
	w.send(p, msg)
}

// --- Teaching ---

const (
	teachRange  = 120.0
	EnergyTeach = 8
)

// tryTeach passes knowledge from one player to another beside them.
func (w *World) tryTeach(p, q *Player, id KnowID) {
	k := knowByID[id]
	switch {
	case k == nil || p == q || !p.knows(id) || !near(p.X, p.Y, q.X, q.Y, teachRange):
		return
	case q.knows(id):
		w.sendSysMsg(p, who(q)+" já sabe isso.")
		return
	case between(p, q) < explains:
		w.sendSysMsg(p, "Vocês não falam a mesma língua. Um dos dois precisa aprender mais da do outro.")
		return
	case k.Book:
		w.sendSysMsg(p, k.Name+" é complexo demais para explicar falando. Só com um livro.")
		return
	}
	if lack := missing(k, q.knows); len(lack) > 0 {
		w.sendSysMsg(p, fmt.Sprintf("%s ainda não consegue entender isso. Falta saber: %s.", who(q), names(lack)))
		return
	}
	w.drain(p, EnergyTeach)
	w.learn(q, id, proto.LearnedFromSomeone, who(p))
	w.sendSysMsg(p, fmt.Sprintf("Você ensinou %s para %s.", k.Name, who(q)))
	if p.shines() {
		w.helped(p, "p"+who(q))
	}
	w.sendMeet(p, q)
}

func who(p *Player) string {
	if p.Name == "" {
		return "visitante"
	}
	return p.Name
}

// sendMeet opens the window about another player: what p could teach them.
func (w *World) sendMeet(p, q *Player) {
	msg := proto.Meet{T: proto.TypeMeet, ID: q.ID, Name: who(q), Era: q.era(), Apart: between(p, q) < explains, Teach: []proto.TeachOffer{}}
	for _, k := range p.Life.Known {
		if !q.knows(k) {
			msg.Teach = append(msg.Teach, proto.TeachOffer{Know: uint8(k), Book: knowByID[k].Book, Ready: q.canLearn(k)})
		}
	}
	w.send(p, msg)
}

// tryGive hands items to a player close by.
func (w *World) tryGive(p, q *Player, item ItemID, count int) {
	n := min(count, p.Inventory[item], q.room(item))
	if p == q || n <= 0 || !near(p.X, p.Y, q.X, q.Y, teachRange) {
		return
	}
	p.take(item, n)
	q.Inventory[item] += n
	w.sendInventory(p)
	w.sendInventory(q)
	w.send(q, proto.Gave{T: proto.TypeGave, From: who(p), Item: uint16(item), Count: n})
	w.savePlayer(p)
	w.savePlayer(q)
}

// --- Books ---

const EnergyStudy = 10

var bookCost = []ItemCount{{ItemSheet, 6}, {ItemInk, 1}, {ItemHide, 1}}

// BookCost and EraNames are read-only.
func BookCost() []ItemCount { return bookCost }
func EraNames() []string    { return eraNames[:] }

func bookOf(k KnowID) ItemID { return ItemBooks + ItemID(k) }

// bookAbout returns what a book teaches.
func bookAbout(item ItemID) *Knowledge {
	if item <= ItemBooks {
		return nil
	}
	return knowByID[KnowID(item-ItemBooks)]
}

// printCost is what it takes to print printCopies of a book.
var printCost = []ItemCount{{ItemSheet, 12}, {ItemInk, 2}, {ItemHide, 2}}

const printCopies = 4

// PrintCost and PrintCopies are read-only.
func PrintCost() []ItemCount { return printCost }
func PrintCopies() int       { return printCopies }

// tryWrite makes a book about something the player knows, or several at once
// with a press.
func (w *World) tryWrite(p *Player, id KnowID, press bool) {
	k := knowByID[id]
	at, cost, copies := AtDesk, bookCost, 1
	if press {
		at, cost, copies = AtPress, printCost, printCopies
	}
	switch {
	case k == nil || !p.knows(id):
		return
	case !p.knows(KnowBooks):
		w.sendSysMsg(p, "Você ainda não sabe fazer livros.")
		return
	case press && !p.knows(KnowPress):
		w.sendSysMsg(p, "Você ainda não sabe imprimir.")
		return
	case !w.nearStation(p, at):
		w.sendSysMsg(p, "Fique perto "+stationNames[at]+".")
		return
	case !p.has(cost):
		w.sendSysMsg(p, "Falta material para o livro.")
		return
	}
	for _, c := range cost {
		p.take(c.Item, c.Count)
	}
	w.drain(p, EnergyStudy)
	w.give(p, bookOf(id), copies)
	w.did(p, didWrite, 1)
	w.sendInventory(p)
	if press {
		w.sendSysMsg(p, fmt.Sprintf("A prensa tirou %d livros: %s.", copies, k.Name))
	} else {
		w.sendSysMsg(p, "Você escreveu um livro: "+k.Name+".")
	}
}

// tryStudy reads a book. The book stays with the reader.
func (w *World) tryStudy(p *Player, k *Knowledge) {
	switch lack := missing(k, p.knows); {
	case !p.knows(KnowReading):
		w.sendSysMsg(p, "São só riscos no papel para você. Primeiro é preciso aprender a ler.")
	case p.knows(k.ID):
		w.sendSysMsg(p, "Você já sabe o que está neste livro. Pode trocar por outra coisa.")
	case len(lack) > 0:
		w.sendSysMsg(p, "Você lê, mas não entende. Antes precisa saber: "+names(lack)+".")
	default:
		w.drain(p, EnergyStudy)
		w.learn(p, k.ID, proto.LearnedFromBook, "")
	}
}
