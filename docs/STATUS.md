# Status do Projeto — MythAndCraft

> **Branch `eras`:** este ramo é outro jogo sobre a mesma base. Vale o que está
> em [ERAS.md](ERAS.md) e nos marcos M36 a M40 do [CHANGELOG](CHANGELOG.md). O texto
> abaixo descreve o jogo do `main`.
>
> Rodar: `go run ./cmd/server -addr :8082` (banco `eras.db`).

**Última análise:** 2026-05-31
**Veredito:** 🎉 **Roadmap de design original COMPLETO (M0–M25).** Todos os
sistemas da visão Stardew+Minecraft implementados. Build/vet/test limpos.
Lacunas restantes são extensões/polish (PNG sprites, tier ferro, quests, TLS),
não escopo original.

---

## O que é hoje

Servidor Go autoritativo (binário único) que serve o frontend vanilla JS e
roda um mundo multiplayer 2D top-down. O **loop de gameplay central funciona
de ponta a ponta**:

> andar → minerar tile → coletar drop → craftar prancha/ferramenta →
> construir parede → matar mob → ganhar loot+XP → subir de nível →
> curar com bandagem → (morrer → respawn) → persistir ao sair.

### Arquitetura (confere com a restrição "Thin Client / Smart Server")
- **Backend** Go: lib padrão + `gorilla/websocket` + `modernc.org/sqlite` +
  `x/crypto/bcrypt` (auth; adicionado no M13).
- **Frontend** vanilla JS/HTML5 Canvas, **zero dependências** (sem npm).
- **DB** SQLite (driver puro, sem CGO).
- 100% da física, colisão, IA e regras no servidor.

### Mapa dos pacotes
| Pacote | Responsabilidade |
|---|---|
| `cmd/server` | bootstrap, flags, wiring, shutdown gracioso |
| `internal/game` | world loop, players, mobs, combate, projéteis, loot, crafting, ferramentas, persister |
| `internal/tilemap` | geração procedural, chunks, biomas, colisão AABB |
| `internal/proto` | contrato JSON client↔server |
| `internal/store` | SQLite, migrations, repositórios |
| `internal/transport` | upgrade WS, sessões, despacho |
| `web/` | render + input (Canvas), 1 arquivo JS |

### Como rodar
```bash
go run ./cmd/server            # :8080, tick 50ms, db mythandcraft.db
# flags: -addr -web -tick -seed -map-w -map-h -db
```

---

## Sistemas implementados
- ✅ Movimentação autoritativa + prediction/reconciliation
- ✅ Tilemap procedural, chunks, interest culling
- ✅ 6 biomas de **terreno**: Plains, Forest, Quarry, Cave, **Snow, Swamp** (M20)
- ✅ Mineração/destruição com HP por tile + propagação
- ✅ Construção (place) simétrica ao break
- ✅ Crafting (6 recipes: prancha, tijolo, bandagem, 3 ferramentas)
- ✅ Ferramentas tier madeira + **pedra** (M23), auto-equip + **durabilidade**
- ✅ Combate melee + 4 mobs (1 ranged) + projéteis
- ✅ Loot, XP, níveis, regen, respawn, consumíveis
- ✅ Inventário com cap + overflow no chão
- ✅ Persistência (mundo, edições de tile, player)
- ✅ Multiplayer (broadcast por chunk)
- ✅ Estruturas funcionais: **portas** (toggle) + **camas** (respawn pessoal),
  via primitiva `interact` (M12)
- ✅ **Auth real** (M13): contas + senha bcrypt, tokens de sessão, login/register
  HTTP, overlay de login no cliente
- ✅ **Baús** (M12.5): storage com inventário próprio, painel de transfer,
  persistido; minerar derrama conteúdo
- ✅ **Economia/moeda** (M14): `money` persistido + primitiva de venda
  (loot→moeda) + HUD. Compra gated p/ mercado (M16)
- ✅ **Zonas autoradas** (M15): overlay safe/farm/wild + gating de edição e
  spawn; zona segura no spawn renderizada no cliente
- ✅ **Mercado** (M16): estação de compra/venda gated por proximidade; catálogo
  + preços; fecha a compra do M14. Tile autorado na cidade
- ✅ **Hospital** (M16.5): cura paga (moeda→HP) via interação, gated por
  proximidade. Tile autorado a oeste do spawn
- ✅ **20 Casas** (M16.7, refeitas no M31): cada conta ganha uma ao entrar, com
  cama e baú; ownership persistida, edição só do dono
- ✅ **20 Fazendas** (M17): zonas `ZoneFarm` compráveis (tecla B, `FarmPrice`=1000),
  uma por jogador, ownership persistida (v8), edição só do dono. 60×44 tiles ao
  norte e ao sul da cidade desde o M31
- ✅ **Empregos e roteiro** (M31): quadro da praça, 13 objetivos, mapa (N)
- ✅ **Pesca** (M32): 8 peixes por água, hora, estação e clima
- ✅ **Mina e forja** (M32): 15 andares, 6 minérios, ferramentas de cobre, ferro
  e ouro
- ✅ **Plantas** (M18, ampliado no M34): arar, plantar, regar e colher 12 plantas,
  cada uma com suas estações, e 8 pratos feitos com elas. Só crescem com a terra
  molhada e com o servidor ligado
- ✅ **Animais** (M19): galinha/vaca compráveis, soltas no plot próprio,
  produzem ovo/leite por tempo (20s/40s), coleta via E. 2º loop econômico.
  Entidade `Animal` separada do Mob; persist (v10), produzem offline
- ✅ **Biomas de aventura** (M20): Neve + Pântano; mobs Yeti/Vampiro/Fantasma;
  **gating de frio** (DoT na neve sem `Casaco`); casaco comprável+craftável
- ✅ **Veículos** (M21): cavalo/moto/carro (×1.6/×2.2/×2.8 velocidade), tecla M
  monta/desmonta o melhor possuído; compráveis; mount efêmero, item persiste
- ✅ **Moradores** (M22, refeitos no M33): 7, com rotina por hora e clima, amizade
  de 10 corações, presentes, aniversários e ajudas. A amizade é salva por jogador
- ✅ **Interior das lojas** (M35): prefeitura, mercado, hospital, carpintaria e
  forja têm salas mobiliadas, onde os moradores trabalham e atendem

## Lacunas vs. visão original (lado "Stardew Valley")
- ✅ **Economia / dinheiro** — moeda + venda (M14) + compra/mercado (M16)
- ✅ **Cidade segura** — mercado (M16) + hospital (M16.5) + 20 casas (M16.7)
- ✅ **20 fazendas compráveis** (ownership de área) — M17
- ✅ **Farming**: plantar / crescer / colher — M18; 12 plantas e estações no M34
- ✅ **Animais** de produção (galinha/vaca) — M19 (pets futuros)
- ✅ **Biomas de aventura**: Neve (yeti), Pântano (vampiro, fantasma) — M20
- ✅ **Gating ambiental**: DoT na neve sem "Casaco de Frio" — M20
- ✅ **Veículos** (cavalo/moto/carro → multiplicador de velocidade) — M21
- ✅ **NPCs** — M22; rotina e amizade no M33 (quests futuras)
- ✅ **Durabilidade** de ferramentas — M23 (madeira e pedra; cobre, ferro e ouro no M32)
- 🟡 **Sprites/áudio** — M24: áudio (WebAudio sintetizado) + textura procedural
  feitos; PNG sprites reais adiados (sem assets de arte, zero-dep)
- ✅ **Chat** entre jogadores + **ciclo dia/noite** — M25 (tint + spawn noturno)

## Riscos técnicos conhecidos
- Sem TLS: senha trafega em claro (dev). Produção exige HTTPS/WSS.
- Sem rate-limit em `/api/login` (brute-force) nem anti-cheat além da autoridade do tick.
- `processPickups` é O(players × ground) — ok no alvo (~20 players), revisitar se escalar.
- Camada de zonas (M15) povoada: cidade (M16), casas (M16.7) e 20 fazendas
  compráveis persistidas (M17) + farming funcional (M18: arar/plantar/colher,
  crescem só com a terra molhada, desde o M30). Loop econômico fechado.

Próximos passos priorizados → ver [ROADMAP.md](ROADMAP.md).
