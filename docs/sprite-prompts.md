# Prompts de IA para gerar os sprites — MythAndCraft

> **Documento do jogo anterior** (cidade e fazendas, v0.9.0), guardado como histórico.
> O jogo de hoje está em [ERAS.md](ERAS.md) e [STATUS.md](STATUS.md).

O cliente já tem o **scaffolding de sprites** pronto (`web/js/main.js`):
carrega PNGs de `web/assets/`, e onde houver atlas usa `drawImage`; senão cai
no desenho procedural. **Você só precisa gerar os 5 PNGs e dropar em
`web/assets/`** — nenhuma mudança de código é necessária.

## ⚙️ Regras CRÍTICAS (valem p/ TODOS os atlases)

Se qualquer uma falhar, os sprites saem desalinhados no jogo:

1. **Grade exata de células de 32×32 px**, contíguas, **sem margens, sem
   espaçamento (gutter) entre células, sem padding nas bordas**. A imagem
   final = `colunas*32` por `linhas*32` px, exatos.
2. **Fundo transparente (PNG com alpha)** em mobs, animais, entidades e itens
   — pra eles aparecerem sobre o terreno. **Exceção:** o atlas de **tiles**
   pode ter células opacas (cada célula = o tile inteiro, sem transparência).
3. **Pixel art, vista de cima (top-down 2D)**, estilo retrô 16/32-bit, cores
   chapadas com contorno escuro. Sem sombra projetada fora da célula (o jogo
   desenha a própria sombra). Sem texto, sem números, sem moldura.
4. **Um sprite por célula, centralizado**, ocupando ~80–95% da célula (deixe
   1–2 px de respiro). Mesma escala visual entre células do mesmo atlas.
5. **Ordem das células é row-major**: índice 0 = canto superior esquerdo,
   crescendo da esquerda p/ direita, depois desce uma linha. A ordem abaixo
   é OBRIGATÓRIA (o código mapeia ID→índice exatamente assim).
6. Salvar com o **nome exato** indicado, em **`web/assets/`**.

> Dica: peça ao gerador "spritesheet / texture atlas, 32x32 grid, no spacing,
> transparent background, top-down pixel art" e cole a grade da célula.

---

## 1) `tiles.png` — terreno, estruturas, plantação
**Tamanho:** 192 × 128 px (6 colunas × 4 linhas). Células **opacas** (cada
uma é o tile completo, preenchendo 32×32). Plantação/estrutura: desenhe sobre
um fundo de grama/terra dentro da própria célula.

Grade (índice: conteúdo — cor base de referência):
```
Linha 0:  0 grama (#3a5d2a)   1 terra (#5b3e24)   2 areia (#c9b072)
          3 pedra-chão (#7a7a7a)   4 água (#2a5e9a)   5 neve (#dde7ef)
Linha 1:  6 pântano (lama escura #3a4632)   7 árvore (copa verde escura sobre grama)
          8 rocha/pedregulho (cinza #555 sobre grama)   9 muro de tijolo (#333)
          10 parede de tábua (#8b6a3a)   11 solo arado (terra fofa com sulcos #6b4423)
Linha 2:  12 trigo broto (verde baixo)   13 trigo crescendo (verde alto)
          14 trigo maduro (dourado #e3c34d)   15 porta fechada (madeira #7a4a1f)
          16 porta aberta (vão na parede)   17 cama (#b04a5a c/ travesseiro branco)
Linha 3:  18 baú (madeira #9c6b2f c/ tampa e fecho dourado)
          19 barraca de mercado (toldo listrado vermelho/creme #b5532e)
          20 hospital (prédio branco #e8e8ec c/ cruz vermelha)
          (células 21,22,23 ficam vazias/transparentes)
```
**Prompt pronto:**
> Top-down 2D pixel art tileset, 192x128 PNG, strict 6x8... — *use:* a 6-column
> by 4-row grid of 32x32 pixel tiles, no spacing or padding between tiles,
> retro 16-bit RPG style, flat colors with dark outline. Tiles in row-major
> order: grass, dirt, sand, stone floor, water, snow; swamp mud, a tree (dark
> green canopy on grass), a grey boulder on grass, a brick wall, a wood-plank
> wall, tilled farm soil with furrows; wheat sprout, growing wheat, ripe golden
> wheat, a closed wooden door, an open doorway, a bed with white pillow; a
> wooden chest with golden latch, a red-striped market stall, a white hospital
> building with a red cross. Last 3 cells empty/transparent. Each tile fills its
> 32x32 cell edge to edge.

---

## 2) `mobs.png` — inimigos
**Tamanho:** 224 × 32 px (7 colunas × 1 linha). **Fundo transparente.**
Criatura centralizada, vista de cima/levemente 3/4.

Grade (índice: mob):
```
0 slime (gota verde #4ea84e)   1 lobo (canino marrom #b08060)
2 esqueleto (osso branco #d8d4c0)   3 ogro (bruto vermelho-escuro #7a3a4a, GRANDE)
4 yeti (peludo branco-azulado #dde8f0)   5 vampiro (capa vermelho-escura #5a2030)
6 fantasma (vulto azul-claro translúcido #aab8c8)
```
**Prompt pronto:**
> Top-down 2D pixel art enemy spritesheet, 224x32 PNG, a single row of 7 sprites
> in 32x32 cells, NO spacing/padding between cells, transparent background,
> retro RPG style, flat colors + dark outline, each creature centered facing
> the camera. In order: green slime blob; brown wolf; white skeleton; dark-red
> hulking ogre; fluffy white-blue yeti; dark-red caped vampire; pale translucent
> blue ghost.

---

## 3) `animals.png` — animais de fazenda
**Tamanho:** 64 × 32 px (2 colunas × 1 linha). **Fundo transparente.**
```
0 galinha (corpo branco #ececec, bico laranja)
1 vaca (corpo bege-marrom #c8a878, manchas)
```
**Prompt pronto:**
> Top-down 2D pixel art farm-animal spritesheet, 64x32 PNG, two 32x32 cells side
> by side, no spacing, transparent background, retro style, flat colors + dark
> outline, centered. Cell 0: a white chicken with orange beak. Cell 1: a
> brown-and-white cow.

---

## 4) `entities.png` — jogador e NPC
**Tamanho:** 128 × 32 px (4 colunas × 1 linha). **Fundo transparente.**
```
0 jogador (humano simples, vista de cima, tom azul-claro #6cf p/ destacar)
1 NPC (aldeão de túnica roxa #6a5acd, cabeça à mostra)
(células 2 e 3 reservadas p/ futuro — deixe transparentes)
```
**Prompt pronto:**
> Top-down 2D pixel art character spritesheet, 128x32 PNG, 4 cells of 32x32, no
> spacing, transparent background, retro RPG style. Cell 0: a simple human
> player character seen from above, light-blue tunic. Cell 1: a villager NPC in
> a purple robe. Cells 2 and 3: leave fully transparent (empty).

---

## 5) `items.png` — ícones de inventário/chão
**Tamanho:** 192 × 160 px (6 colunas × 5 linhas = 30 células; uso 0–28).
**Fundo transparente.** Ícone pequeno, legível, centralizado.

Grade (índice = ID do item − 1), row-major:
```
0 madeira    1 pedra      2 tijolo     3 prancha    4 gel verde   5 bandagem
6 pelagem    7 osso       8 coração de ogro   9 picareta madeira  10 machado madeira  11 espada madeira
12 porta     13 cama      14 baú       15 semente de trigo  16 trigo (feixe)  17 galinha (ícone)
18 vaca (ícone)  19 ovo   20 leite (balde/garrafa)  21 casaco de frio (azul)  22 pele de yeti  23 cavalo (ícone)
24 moto      25 carro     26 picareta de pedra  27 machado de pedra  28 espada de pedra
(células 29 vazia)
```
**Prompt pronto:**
> Top-down/flat 2D pixel art item icon spritesheet, 192x160 PNG, a 6-column by
> 5-row grid of 32x32 icons, NO spacing/padding, transparent background, retro
> RPG inventory style, each icon centered with a clean dark outline. Icons in
> row-major order: wood log, stone, brick, wood plank, green slime gel, bandage;
> fur pelt, bone, ogre heart, wooden pickaxe, wooden axe, wooden sword; door,
> bed, chest, wheat seeds, wheat bundle, chicken icon; cow icon, egg, milk
> bottle, blue winter coat, yeti hide, horse icon; motorcycle, car, stone
> pickaxe, stone axe, stone sword. Last cell empty.

---

## ✅ Como testar depois de gerar

1. Salve os 5 PNGs em `web/assets/` com os nomes exatos.
2. Rode o servidor (`go run ./cmd/server`) e abra `http://localhost:8080`.
3. O jogo passa a usar os sprites automaticamente. Onde um PNG faltar ou tiver
   nome errado, aquele grupo continua no desenho procedural (sem erro).
4. Se um sprite sair "deslocado" ou cortado: quase sempre é **gutter/padding**
   entre células ou **dimensão total errada** — gere de novo exigindo "no
   spacing, exact 32px cells".

## 🔧 Se quiser mudar a grade/ordem

Os mapas ID→índice ficam em `web/js/main.js`: `TILE_SPRITE`, `MOB_SPRITE`,
`ANIMAL_SPRITE`, `PLAYER_SPRITE`/`NPC_SPRITE`, `itemSpriteIndex`. Mude lá e
aqui juntos. As colunas de cada atlas estão nas chamadas `loadAtlas(...)`.

## Notas

- **Tamanho da célula = 32 px** porque `TileSize` do jogo é 32. Sprites maiores
  (ogro/yeti) ainda cabem em 32×32 — o jogo escala pelo tamanho do mob.
- **Swatches dos painéis** (baú/mercado) ainda usam quadradinho colorido; se
  quiser ícone lá também, dá pra evoluir depois (trocar o `<span>` por `<img>`).
- Mantida a restrição **zero-dep / sem build**: PNG via `Image()`+`drawImage`,
  servidos estáticos pelo backend Go.
