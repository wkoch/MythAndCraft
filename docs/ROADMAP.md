# Roadmap — MythAndCraft

> **Documento do jogo anterior** (cidade e fazendas, v0.9.0), guardado como histórico.
> O jogo de hoje está em [ERAS.md](ERAS.md) e [STATUS.md](STATUS.md).

Caminho de M11 (atual) até o jogo completo da visão original.
Marcos continuam a numeração do histórico. **Append-only**: IDs de wire nunca
renumeram.

Legenda: 🔴 não iniciado · 🟡 em andamento · 🟢 feito
Tamanho: S (1 sessão) · M (2–3) · L (4+)

> **Status atual:** 🎉 **ROADMAP ORIGINAL COMPLETO (M0–M25).** Fases A/B/C/D ✅. Todos os sistemas da visão implementados. M24 PNG sprites adiados (sem assets de arte) — única lacuna de design, resto é extensão futura.

---

## FASE A — Fundações de jogo persistente
*Pré-requisitos das mecânicas "Stardew". Sem isso, economia e ownership não têm sentido.*

### 🟢 M12 — Estruturas funcionais: portas + camas (feito)
- **Porta**: tile sólido alternável (aberto/fechado) via `interact`. ✅
- **Cama**: ponto de respawn pessoal persistido (sobrepõe spawn central). ✅
- Entregou a primitiva **`interact`** (proto `TypeInteract`) reusável por M12.5+.
- Ver detalhes em [CHANGELOG.md](CHANGELOG.md#m12).

### 🟢 M12.5 — Baús / storage (feito)
- Tile baú com inventário próprio (tabela `containers`, persistido). ✅
- Abrir via `interact` → painel DOM; depositar/retirar (clique=pilha, shift=1). ✅
- `proto`: `chest` (estado) + `chest_xfer` (transfer, clamp server-side). ✅
- Minerar baú derrama conteúdo no chão + recupera item. ✅
- Ver [CHANGELOG.md](CHANGELOG.md#m125).

### 🟢 M13 — Contas & autenticação (feito)
- Login/registro com senha bcrypt (`internal/auth`), token de sessão. ✅
- `accounts` (migration v4); WS bind por `?token=`; overlay de login no cliente. ✅
- Dois clientes não assumem o mesmo save sem a senha. ✅
- **Pendências futuras** (não bloqueiam): TLS/WSS, rate-limit em login,
  expiração/persistência de token. Ver [CHANGELOG.md](CHANGELOG.md#m13).

### 🟡 M14 — Economia & moeda (venda feita; compra → M16)
- Campo `money` persistido (migration v6). ✅
- Primitiva de **venda** server-side (`sellPrices`, `trySell`) + HUD + tecla K. ✅
- **Compra** ainda não: precisa do mercado (M16) p/ gating espacial.
- Ver [CHANGELOG.md](CHANGELOG.md#m14).

### 🟢 M15 — Zonas autoradas / overlay de regiões (feito)
- Camada `Zone` (retângulo + tipo safe/farm/wild + dono). ✅
- Gating: sem mob spawn em safe/farm; sem edição em safe; farm só o dono. ✅
- Zona segura no spawn, renderizada no cliente (borda+tint); edição prevista
  bloqueada em área protegida. ✅
- Farm plots persistidos/compráveis ficam para M17; prédios da cidade M16.
- Ver [CHANGELOG.md](CHANGELOG.md#m15).

---

## FASE B — A cidade e o lado Stardew

### 🟡 M16 — Cidade inicial (mercado feito; hospital/casas pendentes)
- **Mercado** ✅: tile autorado na cidade; estação de compra/venda gated por
  proximidade; catálogo + preços no welcome; painel buy/sell no cliente.
  Fecha a compra do M14. Ver [CHANGELOG.md](CHANGELOG.md#m16).

### 🟢 M16.5 — Hospital (feito)
- Tile hospital autorado; cura paga via interação (moeda→HP), gated por
  proximidade (`nearHospital`). Reusa `interact` + `nearX`. ✅
- Respawn assistido não implementado (respawn já cobre via bed/spawn).
- Ver [CHANGELOG.md](CHANGELOG.md#m165).

### 🟢 M16.7 — Casas (feito)
- 20 zonas `ZoneHouse` autoradas (grid ao sul da cidade), reivindicáveis. ✅
- Claim (tecla P), uma por jogador, ownership persistida (migration v7). ✅
- Edição só do dono (reusa gating owner-only do M15); cliente sabe seu nome
  (`Welcome.Name`) p/ predição; `ZoneUpdate` broadcast ao reivindicar. ✅
- Ver [CHANGELOG.md](CHANGELOG.md#m167).

### 🟢 M17 — Fazendas compráveis (feito)
20 zonas `ZoneFarm` (grid 5×4, 6×6 tiles, leste do spawn), IDs 101..120. ✅
- Compra paga (`FarmPrice=100`) via tecla **B** dentro do plot; uma por jogador,
  debita money, ownership persistida (migration v8 `farms`). ✅
- Edição owner-only reusa `ownerOnly()`/`editBlocked` (M15/M16.7). ✅
- **Aceite**: comprar plot transfere ownership; só o dono edita dentro dele. ✅
- Ver [CHANGELOG.md](CHANGELOG.md#m17).

### 🟢 M18 — Farming (feito)
Plantar / crescer / colher. ✅
- `TileSoil` + trigo 3 estágios; `ItemWheatSeed`/`ItemWheat`. Arar via E
  (grama/terra→soil), plantar semente em soil, crescer por tempo real
  (`GrowStageDuration=15s`, maduro 30s), colher via E (rende 3 trigo). ✅
- Loop econômico fechado: semente $5 (mercado) → 3 trigo × $8 = $24. ✅
- Crescimento por tempo decorrido (`PlantedAt`) → sobrevive restart;
  persist `crops` (migration v9). ✅
- **Aceite**: plantar → esperar ciclos → colher → vender por moeda. ✅
- Ver [CHANGELOG.md](CHANGELOG.md#m18).

### 🟢 M19 — Animais (feito)
Produção passiva (galinha/vaca). ✅
- Entidade `Animal` (separada do Mob), AI passiva (wander), produção
  temporizada por tempo real (ovo 20s / leite 40s). ✅
- Comprar no mercado → soltar (Place) em plot próprio → coletar (E) quando
  pronto → vender. 2º loop econômico. Persist `animals` (migration v10),
  produz offline. ✅
- **Aceite**: animal na fazenda produz item coletável periodicamente. ✅
- Ver [CHANGELOG.md](CHANGELOG.md#m19).

---

## FASE C — Aventura & mundo

### 🟢 M20 — Biomas de aventura + gating ambiental (feito)
- Biomas Neve + Pântano (gerador re-particionado p/ faixa real do fBm +
  tiles base). ✅
- **Gating**: DoT na neve (`ColdDamagePerSecond=3`) sem `ItemColdCoat`
  carregado; gate por TILE `TileSnow` (não bioma → spawn não congela). ✅
- Mobs: Yeti (neve), Vampiro + Fantasma (pântano). Spawn ponderado por bioma. ✅
- Casaco comprável ($40) + craftável (3 frost hide de yeti). ✅
- **Aceite**: pisar na neve sem casaco aplica dano contínuo; com casaco, não. ✅
- Ver [CHANGELOG.md](CHANGELOG.md#m20).

### 🟢 M21 — Veículos (feito)
Cavalo (×1.6), moto (×2.2), carro (×2.8) → multiplicador de velocidade. ✅
- Estado `Player.Vehicle` (efêmero), `EffectiveSpeed()` multiplica base;
  tecla M monta melhor possuído / desmonta. Render distinto (plataforma+rodas). ✅
- Compráveis no mercado ($120/$300/$600); item persiste, mount não. ✅
- **Aceite**: montar aumenta velocidade autoritativa; desmontar reverte. ✅
- Ver [CHANGELOG.md](CHANGELOG.md#m21).

### 🟢 M22 — NPCs (feito)
3 habitantes fixos na cidade (Prefeita/Comerciante/Doutor) + diálogo. ✅
- Entidade `NPC` autorada em setupTown; interact (E) → painel de diálogo.
  Diálogo estático; struct é gancho p/ quests futuras. ✅
- Render figura+nome; `Welcome.NPCs` (estático) + `NPCDialogue` msg. ✅
- **Aceite**: NPC fixo com diálogo; gancho para quests futuras. ✅
- Ver [CHANGELOG.md](CHANGELOG.md#m22).

---

## FASE D — Tiers, polish & feel

### 🟢 M23 — Tiers de ferramenta + durabilidade (feito)
- Stone tier (picareta/machado/espada) craftável de pedra+prancha; mais forte
  + durável que wood. `toolSpecs` append, `bestTool` escolhe o melhor. ✅
- Durabilidade: `ToolWear` (session-only), tool quebra com uso → `SysMsg`. ✅
- **Aceite**: ferramenta de tier maior é melhor; tools quebram com uso. ✅
- Ver [CHANGELOG.md](CHANGELOG.md#m23). Futuro: tier ferro (precisa minério).

### 🟡 M24 — Apresentação (áudio+textura feitos; PNG sprites adiados)
- ✅ **Áudio**: engine WebAudio sintetizado (zero asset files), SFX em eventos
  (mine/dig/hit/hurt/levelup/pickup/coin/breaktool/talk), mute tecla J.
- ✅ **Textura procedural**: speckle determinístico por tile (grão tileset).
- 🔴 **PNG sprites/tilesets reais + música**: adiados — exigem fonte de arte,
  fora do zero-dep sem pipeline. Reabrir se assets surgirem.
- Ver [CHANGELOG.md](CHANGELOG.md#m24).

### 🟢 M25 — Social & ambiente (feito)
- ✅ **Chat** entre jogadores: input (Enter), broadcast a todos, sanitizado
  server-side (control chars + clamp 200). Guest → "convidado-pN".
- ✅ **Ciclo dia/noite**: `TimeOfDay` derivado do tick (10min/dia); tint azul
  noturno no cliente; spawn de mobs até ~1.9× à noite.
- **Aceite**: jogadores conversam; mundo escurece à noite + mobs mais ativos. ✅
- Ver [CHANGELOG.md](CHANGELOG.md#m25).

---

## Dependências (resumo)
```
M12 ─┐
M13 ─┤
M14 ─┼─► M16 (cidade) ─► M17 (fazendas) ─► M18 (farming)
M15 ─┘                              └────► M19 (animais)
M20, M21, M22  (paralelos, dependem de M15)
M23, M24, M25  (polish, a qualquer momento)
```

## Como usar estes arquivos
- **[CHANGELOG.md](CHANGELOG.md)** — o que já foi feito (append ao concluir marco).
- **[STATUS.md](STATUS.md)** — snapshot atual; atualizar veredito/lacunas por marco.
- **ROADMAP.md** (este) — mudar 🔴→🟡→🟢 conforme avança; mover detalhes
  concluídos para o CHANGELOG.
