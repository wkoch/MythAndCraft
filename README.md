# Myth&Craft

Um jogo multiplayer que roda no navegador e atravessa a história: você começa
sem nada, no tempo das cavernas, e pode chegar à Lua.

![Aldeia do Leste, na Idade dos Reinos](docs/img/aldeia-leste.jpg)

## O jogo

- **Dez eras**, da Pedra ao Espaço. Elas não têm prazo: mudam conforme as pessoas
  aprendem. Cada saber pede prática, e o que é complexo só passa por livros, que os
  jogadores escrevem, compram e vendem.
- **Dois lados do mundo.** Oeste e Leste têm paisagem, povo, construções e idioma
  próprios. Dá para viajar entre eles a pé, de barco ou de avião, e aprender a
  língua do outro lado.
- **Noites perigosas.** De dia o mundo é calmo; à noite as feras procuram quem está
  no escuro. Uma fogueira protege. Ninguém morre: sem energia, você acorda no
  acampamento.
- **Viver nele.** Caçar, pescar, plantar, criar animais, cozinhar, construir, abrir
  minas onde quiser e melhorar a casa, da tenda à base espacial.
- **Fazenda.** Galinheiro, estábulo, celeiro e gente contratada para plantar e cuidar
  dos bichos. Cachorros que ajudam na caça e gatos que espantam os ratos.
- **Pedidos do clã.** Um quadro com tarefas, caçadas e desafios novos todo dia.
- **Aldeias vivas.** Os moradores trabalham, conversam, passeiam e dormem. Conforme
  aprendem, abrem padaria, escola, mercado, taverna, casa de banhos e teatro. Você pode
  comprar um negócio, escolher os preços e ficar com o lucro, mas quem cobra caro ganha
  concorrentes.
- **Sons com distância.** Perto é alto, longe quase não se ouve.
- **Outros povos.** Anões e elfos no Oeste, tengu e kitsune no Leste, e um dragão de
  cada lado.
- **A Lua** guarda ruínas de uma civilização antiga. Quem resolve todos os segredos
  delas se torna um ser iluminado.

| | |
|---|---|
| ![Noite no acampamento, na Idade da Pedra](docs/img/noite-pedra.jpg) | ![Acampamento do Oeste, na Idade do Espaço](docs/img/era-espaco.jpg) |
| A primeira noite, na Pedra | O mesmo acampamento, no Espaço |
| ![Templo da Memória, na Lua](docs/img/lua.jpg) | ![Tela de entrada](docs/img/inicio.jpg) |
| Uma das ruínas da Lua | A entrada do jogo |

## Jogar

1. Baixe o pacote do seu sistema na
   [página de versões](https://github.com/wkoch/MythAndCraft/releases/latest) e extraia.
2. Abra um terminal na pasta e rode `./mythandcraft` (no Windows, `mythandcraft.exe`).
3. Abra no navegador o endereço que aparecer no terminal, normalmente
   <http://localhost:8080>, e crie uma conta. Visitantes jogam, mas não salvam.
4. Para fechar, aperte `Ctrl+C` no terminal.

Outras pessoas da mesma rede entram por `http://IP-DO-COMPUTADOR:8080`. O mundo fica
salvo em `eras.db`, na pasta do programa: para fazer uma cópia, feche o servidor e copie
esse arquivo.

> **Ainda não abra o jogo para a internet.** Ele não tem HTTPS, então as senhas
> passariam sem proteção.

### Controles

Dá para jogar só com o teclado ou só com o mouse.

| Teclado | O que faz |
|---|---|
| `W` `A` `S` `D` ou setas | andar |
| `E` | usar o que está na frente: juntar, conversar, abrir, colher |
| `Espaço` | atacar ou desmontar o que foi construído |
| `1` a `0` | pegar na mão um item da barra |
| `I` `C` `K` `N` | bolsa, criar, saberes, mapa |
| `H` | comer ou usar um remédio |
| `M` | montar, embarcar e descer |
| `Z` | dormir onde estiver, à noite |
| `P` | cuidar do seu bichinho que estiver perto |
| `R` | reformar ou desmontar a casa, dentro dela ou perto da porta |
| `T` | fechar a porta aberta que estiver perto |
| `Esc` | menu: enquanto ele está aberto, nada vê nem machuca você |
| `?` | ajuda completa |

No mouse, clique em um lugar para andar até lá e em uma coisa para usá-la.

Também funciona em tablets: toque num lugar para andar, numa coisa para usá-la, e segure
o dedo para continuar. O botão grande no meio faz o que estiver na sua frente.

## Desenvolver

É preciso ter o Go 1.25.4 ou mais novo. O cliente é JavaScript puro, sem npm e sem
etapa de build.

```bash
go run ./cmd/server
```

```bash
go test ./...
```

| Opção | Padrão | Para quê |
|---|---|---|
| `-addr` | `:8080`, ou a próxima porta livre | endereço e porta |
| `-db` | `eras.db`, ao lado do programa | arquivo do mundo salvo |
| `-web` | `web`, ao lado do programa | pasta do cliente |
| `-tick` | `50` | milissegundos entre os passos do mundo |
| `-seed`, `-map-w`, `-map-h` | `1`, `96`, `48` | mundo novo: semente e tamanho em pedaços |

| Pasta | O que tem |
|---|---|
| `cmd/server` | início do servidor |
| `internal/game` | regras do mundo: pessoas, bichos, saberes, casas, veículos, Lua |
| `internal/tilemap` | terreno gerado e colisão |
| `internal/proto` | mensagens entre servidor e cliente |
| `internal/store`, `internal/auth` | banco SQLite e contas |
| `internal/transport` | WebSocket |
| `web` | cliente: desenho, som e janelas |

O servidor decide tudo; o cliente desenha e envia os comandos. Toda a arte é
desenhada por código.

## Documentos

- [As eras](docs/ERAS.md): como o jogo foi pensado e as regras para crescer
- [Situação](docs/STATUS.md): o que funciona e o que falta
- [Histórico](docs/CHANGELOG.md): tudo o que mudou, marco a marco

## Versões antigas

- **v0.9.0**: o jogo da cidade e das fazendas, que veio antes das eras. Está na
  etiqueta [`v0.9.0`](https://github.com/wkoch/MythAndCraft/tree/v0.9.0).
- **oriental**: um experimento com vila japonesa e névoa, no branch
  [`oriental`](https://github.com/wkoch/MythAndCraft/tree/oriental).
