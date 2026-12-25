# Situação do Myth&Craft

**Atualizado em:** 2026-12-25

O jogo é o das eras: começa no tempo das cavernas e vai até o espaço. O desenho está
em [ERAS.md](ERAS.md) e o que entrou em cada marco (M36 a M45), no
[CHANGELOG.md](CHANGELOG.md). O jogo anterior, da cidade e das fazendas (M0 a M35),
ficou na etiqueta `v0.9.0`.

## O que funciona

- As dez eras, da Pedra ao Espaço, nos dois lados do mundo.
- Contas com senha, mundo salvo em SQLite e vários jogadores ao mesmo tempo.
- Saberes que se praticam, se ensinam e se leem em livros; dois idiomas.
- Dia e noite, estações, clima, fogo, frio, sono e energia.
- Caça, pesca, plantio, criação, cozinha, remédios, minas e moradias de doze níveis.
- Montarias, barcos, trens, carros, aviões, foguetes e naves.
- Clãs que crescem, outros povos, dragões, robôs e androides.
- A Lua, suas sete ruínas, os seres iluminados e três mundos escondidos.

## O que falta

- **Jogar de ponta a ponta.** Nenhuma pessoa foi da Pedra ao Espaço numa partida
  só. O ritmo entre as eras ainda precisa dessa prova.
- **Muita gente junta.** Só foi testado com dois jogadores.
- **Internet.** Não há HTTPS nem limite de tentativas de senha. Serve para a rede de
  casa.
- **Windows.** O pacote é gerado, mas ainda não foi testado.

## Como está montado

Servidor em Go, que decide tudo a 20 passos por segundo, e cliente em JavaScript puro
sobre Canvas. Os números de itens, terrenos e bichos usados nas mensagens nunca são
trocados: só se acrescenta no fim.
