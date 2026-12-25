# Histórico de Desenvolvimento — MythAndCraft

Registro cronológico do que foi entregue, marco a marco (M0→M11).
Minerado do log `Chat IA do Projeto.txt` + leitura do código atual.

> Convenção: marcos são **append-only**. IDs de wire (tiles, itens, mobs,
> recipes) nunca são renumerados — só se adiciona ao final.

---

## M0 — Andaime ✅
- `go.mod`, servidor HTTP servindo `web/` estático.
- WebSocket echo placeholder (`internal/transport/ws.go`).
- Cliente conecta e loga no console.

## M1 — Mundo vivo ✅
- Game loop autoritativo (tick `50ms` = 20 Hz).
- Player entity, movimentação autoritativa.
- Client prediction + server reconciliation (ack via `seq`).
- Render do player no Canvas. Spawn em centro do mapa.

## M2 — Tilemap e chunks ✅
- Mapa procedural determinístico por seed, 16×16 chunks (512×512 tiles).
- Chunks 32×32, geração lazy (`EnsureChunk`).
- Colisão AABB autoritativa contra tiles sólidos (`internal/tilemap/collide.go`).
- Envio de chunks por *interest* (`VisRadius = 2` chunks), câmera no cliente.

## M3 — Multiplayer ✅
- Múltiplos players no mesmo mundo.
- Broadcast de outros jogadores dentro do raio de visibilidade.
- Join/leave, tick bifásico (snapshot consistente).

## M4 — Destruição ✅
- HP por tile (`tile.go`: tree=40, rock=60, plank wall=80, stone wall=200).
- Mineração com mouse, propagação `chunk_delta` aos vizinhos.
- Drop de itens ao quebrar (`dropTable`), inventário em memória.

## M5 — Persistência ✅
- SQLite (driver puro `modernc.org/sqlite`, sem CGO).
- Migrations versionadas via `PRAGMA user_version` (`store/migrations.go`).
- Persiste: world config (seed/dims), tile overrides, players (pos+inventário+XP).
- Persister em goroutine própria, flush em shutdown gracioso.
- Identidade via query param `?name=` (auth real fica para futuro).

## M6 — Crafting + construção ✅
- Recipes (`items.go`), validação server-side em `tryCraft`.
- Place/break simétrico: item dropado pode ser recolocado como o mesmo tile.
- `placeTable` inverso de `dropTable` — sem transformações mágicas.

## M7–M8 — Mobs + IA + combate ✅
- Mobs hostis com AI (chase/idle/wander).
- Combate melee do player (swing, cooldown, range).
- HP do player, regen fora de combate, respawn (mantém inventário+XP).
- Drops de mob → ground items com TTL e auto-pickup por proximidade.

## M9 — Loot / XP / Progressão ✅
- XP por kill (`mobXPTable`), níveis (`levelFromXP`, 20 XP/nível).
- Level-up escala MaxHP (+10) e dano (+1), heal parcial no level-up.
- Cap de inventário (64); overflow cai no chão.
- Consumível: bandagem (cura 30 HP), craftada de slime gel.
- Probe: `probe_m9_test.go`.

## M10 — Variedade de mobs + ranged ✅
- 4 tipos: Slime, Wolf (rápido), Skeleton (ranged/projéteis), Ogre (boss raro).
- Projéteis com física, colisão contra terreno/player, TTL.
- Spawn ponderado por bioma (`biomeSpawnTable`).
- Probe: `probe_m10_test.go`.

## M11 — Ferramentas (tier madeira) ✅
- Picareta / machado / espada de madeira, auto-equip (ter no inventário = bônus).
- Picareta 3× em rocha/parede; machado 3× em árvore/plank; espada +5 dano.
- Mismatch de categoria cai em 1/tick (sem penalidade).
- Durabilidade **não** implementada (ferramenta permanente por ora).
- Probe: `probe_m11_test.go`.

## M12 — Estruturas funcionais: portas + camas ✅
*(Baús ficaram para M12.5 — storage+UI é peso próprio.)*
- Novos tiles: `TileDoorClosed` (14, sólido), `TileDoorOpen` (15, não-sólido),
  `TileBed` (16, não-sólido/andável). Todos mineráveis (HP 40) → recuperam o item.
- Novos itens: `ItemDoor` (13), `ItemBed` (14). Placeable + craftável.
- Recipes: id 6 `4 prancha → porta`; id 7 `2 prancha + 2 pelagem → cama`.
- Primitiva **`interact`** (proto `TypeInteract` + `World.Interact`):
  - Porta: alterna aberta/fechada. Não fecha com jogador em cima do tile.
  - Cama: fixa **ponto de respawn pessoal** (`Player.HasSpawn/SpawnX/SpawnY`),
    persistido (migration **v3**: colunas `has_spawn/spawn_x/spawn_y`).
- `respawnDead` usa spawn pessoal quando definido, senão centro do mapa.
- `tryPlace` relaxado: aceita placeable não-sólido (cama); checagem de overlap
  com jogador só roda para resultado sólido.
- Cliente: tecla **E** interage com tile sob o cursor; render distinto de
  porta/cama; nomes/cores de item; `craftKeys` estendido (`x`=porta, `f`=cama).
  Hotbar e craft bar geram os novos slots automaticamente via welcome.
- Probe: `probe_m12_test.go` (place→toggle porta, place cama→bind spawn→respawn).
- Verificado: build/vet/test limpos; migration v3 aplica em DB v2 existente
  (246 overrides preservados); servidor sobe e serve HTTP 200.

## M13 — Contas & autenticação ✅
- Substitui `?name=` (takeover anônimo) por login real com senha.
- Dependência nova: `golang.org/x/crypto/bcrypt` (decisão do usuário — padrão-ouro
  vs. regra "só stdlib"; mantém front zero-dep).
- Pacote **`internal/auth`**: `HashPassword`/`CheckPassword` (bcrypt cost 12),
  `ValidateName`, e `Sessions` (registro token→nome, em memória, `crypto/rand`).
- Tokens **não** persistidos — restart invalida, cliente re-loga (trade aceito).
- Store: migration **v4** tabela `accounts(name, password_hash, created_at)`;
  `CreateAccount` (detecta duplicata driver-agnóstico) + `GetAccountHash`.
- Transport: handlers HTTP `POST /api/register` e `/api/login` → `{token, name}`.
  Falhas de login genéricas (401) para não vazar existência de nome.
  WS resolve `?token=` → nome; sem/invalid token = sessão anônima efêmera.
- Cliente: overlay de login (`index.html`, zero-dep fetch+DOM); só injeta
  `main.js` após autenticar (nunca abre socket anônimo atrás do overlay).
  Token em `sessionStorage`; WS conecta com `?token=`. Botão "convidado".
- Testes: `auth_test.go` (hash/check, validação, sessões), `transport/auth_test.go`
  (fluxo register/login/dup/senha-fraca/401/405 via httptest).
- Verificado: suite verde; smoke curl (register 200, dup 409, login 200,
  wrong 401, weak 400); browser E2E (register no overlay → token → WS
  autenticado → jogo carrega com `welcome id=p1`).
- **Limitações conhecidas** (dev): sem TLS (senha em claro no fio — produção
  exige HTTPS); sem rate-limit em login; players pré-M13 ficam inacessíveis
  até registrar o nome.

## M12.5 — Baús / storage ✅
- Novo tile `TileChest` (17, sólido, minerável), item `ItemChest` (15),
  recipe id 8 (`8 prancha → baú`).
- `internal/game/container.go`: `Container` (inventário próprio), `ContainerKey`
  (por tile), `ChestCap=64`.
- World: `containers map[ContainerKey]*Container`. Colocar baú → cria container;
  minerar baú → **derrama conteúdo no chão** + remove container + recupera item.
- `tryChestTransfer` (deposit/withdraw) — clamp por estoque da origem e
  capacidade do destino (`min3`); reusa `inventoryTotal`. Interagir (E) com baú →
  `sendChestState` (stateless, sem rastrear "quem está vendo").
- Proto: `TypeChestState` (server→cliente, conteúdo) + `TypeChestXfer`
  (cliente→server, item/count/to_chest). Reusa a primitiva `interact` do M12.
- Persistência: migration **v5** tabela `containers(tx,ty,inventory)`;
  `LoadContainers`/`UpsertContainers`/`DeleteContainer`; persister ganhou canal
  de containers (upsert + delete por flush). Boot carrega containers após
  overrides (tiles de baú já existem).
- Cliente: painel DOM (zero-dep, construído via DOM API — sem `innerHTML`),
  duas colunas (Baú / Você), clique = move pilha, shift+clique = 1. Abre via E,
  fecha por Esc/E/sair de alcance/baú minerado. Render do tile + nome/cor do item.
  `craftKeys` estendido (`g`=baú).
- Testes: `probe_m125_test.go` (place→deposit→withdraw→clamp-capacidade→
  minerar-derrama). Build/vet/test verdes.
- Verificado browser E2E: hotbar mostra baú (slot 7); painel renderiza colunas,
  swatches, contagem e cap corretos (mensagens `inv`+`chest` injetadas, pois
  craftar baú real exige minerar 24 madeira — round-trip de transfer coberto
  pelo probe server-side).

## M14 — Economia / moeda ✅
*(Metade "venda" do loop. Compra fica gated no mercado da cidade — M16.)*
- `Player.Money` (int) — moeda in-game, persistida (migration **v6**, coluna `money`).
- `internal/game/economy.go`: `sellPrices` (madeira 1, pedra 2, gel 3, osso 4,
  pelagem 5, prancha 3, tijolo 6, coração ogro 50). `SellPrice(id)`.
  Itens ausentes = não vendáveis (ferramentas/estruturas sem revenda por ora).
- `trySell` (+ `World.Sell` + `sellCmd`): remove itens (clamp ao estoque),
  credita `n×preço`. No-op silencioso p/ item sem preço. Money viaja no `Tick`.
- Proto: `TypeSell` (cliente→server), `Tick.Money` + `Welcome.PlayerMoney`.
- Persistência: `RecordPlayer` + `PlayerRecord` + queries ganharam `money`;
  restaurado no join.
- Cliente: HUD mostra `$N` em dourado; tecla **K** vende a pilha inteira do
  slot ativo do hotbar (venda "global" temporária até o mercado).
- Testes: `probe_m14_test.go` (venda credita preço, oversell clampa, item sem
  preço no-op, money acumula). Build/vet/test verdes.
- Verificado browser: HUD renderiza `$0` em dourado (autoritativo do server),
  tecla K sem crash. Incremento real de venda coberto pelo probe server-side
  (browser não tem inventário real sem minerar).
- **Limitação consciente:** vender em qualquer lugar contraria o design
  cidade-segura-com-mercado; é primitiva temporária a ser gated no M16.

## M15 — Zonas autoradas ✅
*(Camada de regiões fixas sobre o mapa procedural. Fecha a Fase A.)*
- `internal/game/zone.go`: `Zone` (retângulo de tiles + tipo + dono), `ZoneType`
  (`Wild`=0 default, `Safe`=1, `Farm`=2). World tem `zones []*Zone`.
- **Zona segura** criada no boot ao redor do spawn (`spawnSafeZone`, raio
  `SafeZoneRadiusTiles=12`, casa com o clearing do terreno).
- Gating server-side:
  - `canEditTile(p,tx,ty)`: wild=livre, safe=ninguém, farm=só o dono (nome).
  - `canSpawnAt(tx,ty)`: mobs só em wild (cidade/fazendas pacíficas).
  - Hooks: `canMine` (bloqueia mineração), `tryPlace` (bloqueia construção),
    `trySpawnMobs` (pula tiles não-spawnáveis).
- Proto: `Welcome.Zones []Zone` ship das regiões ao cliente.
- Cliente: render das zonas (tint + borda tracejada — verde safe, âmbar farm);
  `editBlocked(tx,ty)` espelha o gate em `hoverTarget`/`placeTarget` (sem barra
  de mineração nem ghost de construção em área protegida).
- Farm plots (ownership dinâmico) e prédios da cidade reusam esta camada —
  M16/M17.
- Testes: `probe_m15_test.go` (safe bloqueia edit+spawn, wild libera, farm
  owner-gated, mineração/place em safe no-op). Probes pré-M15 (M11/M12/M12.5)
  ganharam `w.zones = nil` — testam mecânica de edit no spawn, sem gating.
- Verificado browser: borda tracejada verde da zona segura renderiza ao redor
  do spawn; edição prevista bloqueada dentro. Build/vet/test verdes.

## M16 — Cidade: Mercado ✅
*(Fase B começa. Fecha a metade "compra" do M14. Hospital + 20 casas → M16.5/M16.7.)*
- Novo tile `TileMarket` (18, sólido, **indestrutível** HP 0). Autorado no boot
  via `AddOverride` (pré-gen), 3 tiles a leste do spawn, dentro da zona segura.
- `internal/game/town.go`: `setupTown` (autora fixtures + grava coords),
  `nearMarket(p)` (proximidade `MarketReach=MineRange`). World `marketTiles`.
- `economy.go`: `buyPrices` (catálogo: madeira 3, pedra 4, bandagem 12,
  ferramentas 25, porta 20, cama 40, baú 45). `BuyPrice`, `BuyCatalog`/
  `SellCatalog` (ordem estável p/ welcome).
- `tryBuy`: gated por `nearMarket`; clamp por dinheiro (afford) + espaço de
  inventário (`min3`); debita money, concede item. `ShopTx`/`shopTxCmd` roteia
  buy→`tryBuy`, sell→`trySell` (reusa preços M14). Interagir com mercado →
  `sendShopOpen`.
- Proto: `Welcome.ShopBuy/ShopSell` (`PriceItem`), `TypeShopOpen` ("shop",
  server→cliente), `TypeShopTx` ("shop_tx", cliente→server).
- Cliente: render do stall (toldo listrado); painel de loja (reusa estilo do
  baú) — coluna **Comprar** (catálogo + preços, itens inacessíveis com `.dim`)
  e **Vender** (inventário vendável + preços, clique=pilha, shift=1). Abre via E
  no mercado; fecha Esc/E/sair de alcance. Money no header, refresh em inv/tick.
- Testes: `probe_m16_test.go` (buy debita+clampa por afford, proximity-gate
  no-op longe, sell credita). Probe M10 ganhou limpeza de fixtures (tile do
  mercado, sólido, absorvia o projétil do esqueleto no path do teste).
- Verificado browser: stall renderiza; player anda até o mercado, painel abre
  e **permanece** (proximidade real ao tile confirmada); catálogo (9 itens) +
  preços + estado dim ($0) + coluna vender (3 itens) corretos. Build/vet/test verdes.

## M16.5 — Hospital ✅
*(Cura paga. Completa a dupla mercado+hospital da cidade. Casas → M16.7.)*
- Novo tile `TileHospital` (19, sólido, indestrutível). Autorado a oeste do
  spawn (mercado a leste), dentro da zona segura.
- `town.go`: `HealCostPerHP=1`; `nearTile` generalizado (nearMarket+nearHospital
  reusam); `hospitalTiles`.
- `tryHeal(p)`: gated por `nearHospital`; cura `min(missing, money/custo)` HP,
  debita o custo. No-op se longe / HP cheio / sem dinheiro. Instant via interação
  (E no hospital) — sem painel novo, reusa a primitiva `interact`. HP+money
  sobem/descem via Tick.
- Cliente: render do prédio (branco + cruz vermelha). Interação já wired.
- Testes: `probe_m165_test.go` (cura debita+clampa por dinheiro, gates de
  proximidade/HP-cheio/sem-dinheiro). Build/vet/test verdes.
- Verificado browser: cidade renderiza hospital (oeste) + mercado (leste)
  flanqueando o spawn; cruz vermelha visível.

## M16.7 — 20 Casas ✅
*(Fecha a cidade. Exercita ownership de zona — base reusada por M17 fazendas.)*
- `ZoneType.ZoneHouse` (3) + `Zone.ID` (identificador estável p/ ownership
  persistida). `ownerOnly()` agrupa farm+house no gating owner-only.
- `town.go`: `setupHouses` autora 20 zonas (grid 5×4, 4×4 tiles, ao sul da zona
  segura p/ não serem sombreadas por ela em `zoneAt`). IDs 1..20. `ApplyHouseOwners`
  restaura dono por ID no boot.
- `tryClaim(p)`: jogador nomeado, dentro de casa não-possuída, sem já ter casa →
  vira dono. `broadcastZoneOwner` notifica todos (overlay/predição). `Claim`/`claimCmd`.
- Persistência: migration **v7** `houses(id, owner)`; `LoadHouses`/`SetHouseOwner`;
  canal `houses` no persister (upsert). Boot aplica via `ApplyHouseOwners`.
- Proto: `Welcome.Name` (cliente agora sabe seu nome → gate de ownership client-side,
  gap deixado no M15), `Zone.ID`, `ZoneUpdate` (server→cliente), `TypeClaim`.
- Cliente: `myName` do welcome; `editBlocked` agora respeita ownership de
  casa/fazenda (bloqueado salvo `z.owner === myName`); tecla **P** reivindica;
  `zone_update` atualiza dono ao vivo; `drawZones` colore por dono (minha=verde,
  alheia=vermelho, livre=âmbar).
- Testes: `probe_m167_test.go` (20 casas, claim, owner-edita/intruso-não,
  uma-por-jogador, anon-rejeitado, restore por ID). Build/vet/test verdes.
- Verificação browser: server-side coberto por probe; render reusa o path do
  `drawZones` já validado no M15 (zona segura). Navegação até a banda das casas
  via walk não foi pixel-capturada — overshoot por latência de input no harness,
  não defeito de código.

## M17 — 20 Fazendas compráveis ✅
*(Fecha a cidade do lado ownership pago. Reusa toda a base de casas M16.7 +
economia M14. Base p/ farming M18 + animais M19.)*
- `ZoneFarm` (2) já existia (M15); agora autorado de fato. Compra **paga**
  (vs. claim grátis de casa) é a única diferença mecânica real.
- `town.go`: `setupFarms` autora 20 zonas `ZoneFarm` (grid 5×4, **6×6 tiles** —
  maiores que casas p/ caber plantio M18; a **leste** da zona segura, casas ao
  sul). IDs **101..120** (`FarmIDBase=100`) — offset dos IDs de casa (1..20) p/
  o espaço de ID compartilhado do `ZoneUpdate` não colidir no cliente.
  `ApplyFarmOwners` restaura dono por ID no boot.
- `tryBuyFarm(p)`: jogador nomeado, dentro de fazenda livre, sem já ter fazenda,
  com `Money >= FarmPrice` → debita `FarmPrice` (**100**, `economy.go`), vira dono,
  `broadcastZoneOwner`, persiste fazenda **e** money. No-op silencioso senão.
  `BuyFarm`/`buyFarmCmd`/`TypeBuyFarm`.
- Edição owner-only reusa `ownerOnly()` (já cobria `ZoneFarm`) — zero código novo
  de gating server nem client (`editBlocked` type 2 já tratava fazenda).
- Persistência: migration **v8** `farms(id, owner)`; `LoadFarms`/`SetFarmOwner`
  (espelho de houses); canal `farms` no persister (reusa `houseSnapshot`, tabela
  própria p/ schema autodocumentado). Boot aplica via `ApplyFarmOwners`.
- Cliente: tecla **B** compra a fazenda onde está; `drawZonePrompt` mostra CTA
  centralizado ao pisar em casa/fazenda livre ("Pressione B para comprar... $100").
  Welcome já enviava as zonas farm → overlay/predição funcionam sem mudança.
- Testes: `probe_m17_test.go` (20 fazendas, compra debita exato, falha-sem-dinheiro
  não-cobra, owner-edita/intruso-não, uma-por-jogador, anon-rejeitado, restore por
  ID). Ajustado `probe_m15_test.go`: tile "wild" movido p/ o norte (banda leste
  agora tem fazendas — assertiva antiga de "sem zona a leste" virou falsa).
  Build/vet/test verdes. Migration v7→v8 validada em db real (user_version=8).

## M18 — Farming ✅
*(Dá função à fazenda M17. Fecha o loop econômico: semente→trigo→venda.)*
- Tiles (`tilemap/tile.go`): `TileSoil` (20) + 3 estágios de trigo
  `TileWheat1/2/3` (21/22/23). Todos não-sólidos + HP 0 (não mineráveis —
  geridos pelo sistema de farming, não pelo loop de mineração).
- Itens (`items.go`): `ItemWheatSeed` (16, plantável) + `ItemWheat` (17,
  produto vendável). `plantTable`/`PlantFor` (semente→trigo1), distinto de
  `placeTable` porque planta só em solo + registra crop. Semente entra em
  `PlaceableItemInfos` (hotbar, ghost = sprout).
- Economia (`economy.go`): semente comprável ($5, mercado), trigo vendível
  ($8). Colheita `CropYield=3` → 3×8=24 vs 5 = lucro claro.
- Estado de crop (`crop.go`): `Crop{PlantedAt}`; estágio **derivado do tempo
  decorrido** (`GrowStageDuration=15s`, 2 estágios → maduro em 30s). Encodar
  crescimento como tempo (não tick-count) faz crops continuarem maturando com
  o servidor **desligado** — persistência guarda só `PlantedAt`, estágio
  recomputado no load.
- Mecânica (`world.go`): **arar** via `interact` (E) em grama/terra → soil
  (gated por `canEditTile`); **plantar** = ramo seed em `tryPlace`→`tryPlant`
  (exige `TileSoil` + estoque); **crescer** = `tickCrops` (a cada
  `CropTickInterval=10` ticks) avança tile + broadcast + persist ao cruzar
  estágio; **colher** via `interact` em trigo maduro→`tryHarvest` (rende
  `CropYield` trigo, volta a soil, limpa crop). Guard: plantar estrutura sobre
  crop deleta o crop (senão `tickCrops` sobrescreveria o tile colocado).
- Persistência: migration **v9** `crops(tx,ty,planted)`; `LoadCrops`/
  `UpsertCrops`/`DeleteCrop` (espelho de containers); canal `crops` no
  persister (`cropSnapshot`, upsert+delete em lote). Boot via `AddCrop`
  (recomputa estágio + seta tile). Helper `recordTile`.
- Cliente: render de soil (sulcos) + trigo (talos que crescem/douram por
  estágio); nomes/cores p/ semente+trigo; `farmHint` (hint contextual sob o
  cursor: arar/plantar/colher) com prioridade no `drawZonePrompt`. Interact (E)
  e place (clique) já wired desde M12 — zero mudança de transporte.
- Testes: `probe_m18_test.go` (arar→plantar→crescer→colher→vender + restore;
  rejeita plantar fora de solo, colher solo vazio). Build/vet/test verdes.
  Migration v8→v9 validada em db real (user_version=9). Browser: carga limpa,
  sem erros JS no loop de render, semente no hotbar. Loop server coberto por
  probe (verificação browser do ciclo completo impedida por mobs no wild +
  crescimento de 30s — reforça que farming pede plot seguro M17).

## M19 — Animais / Livestock ✅
*(Produção passiva na fazenda. 2º loop econômico: comprar animal → coletar
produto → vender. Entidade separada do Mob p/ não tocar combate.)*
- Entidade `Animal` (`animal.go`): struct própria + `animals map[uint32]*Animal`
  + `nextAnimalID`. NÃO reusa Mob (evita enroscar aggro/projétil/loot/XP). Reusa
  wander (`pickWanderTarget`), readiness-por-tempo (como crops) e shape de
  persistência (como containers). Tipos: `AnimalChicken`(1, ovo, 20s),
  `AnimalCow`(2, leite, 40s). `AnimalSpec{Item,Produce,ProduceInterval,Speed,Size}`.
- Itens (`items.go`): `ItemChicken`(18)/`ItemCow`(19) compráveis+placeable;
  `ItemEgg`(20)/`ItemMilk`(21) produto vendável. Ghost tiles **render-only**
  90/91 (nunca viram tile no mapa — só ícone no hotbar/ghost).
- Economia: galinha $30/cow $80 (compra); ovo $6/leite $14 (venda). Paga-se em
  ~5-6 produtos.
- **Sem novos tipos de mensagem**: comprar = `ShopTx`; soltar = `Place`
  (ramo `AnimalForItem`→`tryDeployAnimal`); coletar = `Interact`.
- Mecânica (`world.go`): **deploy** `tryDeployAnimal` gated por `ownsPlotAt`
  (zona owner-only do jogador — fazenda/casa própria) + range + tile não-sólido
  + estoque → spawna entidade, consome item, persiste. **Wander** `tickAnimals`
  (passivo, sem aggro). **Coletar** `tryCollectAnimal` no topo de `tryInteract`
  (animais ficam em tiles comuns → checar antes do switch): se `ready` (elapsed
  ≥ interval) concede 1 produto + reseta timer + persiste. `visibleAnimals`
  (culling por chunk, flag `Ready`) → `Tick.Animals`.
- Persistência: migration **v10** `animals(id,type,x,y,owner,last_produce)`;
  `LoadAnimals`/`UpsertAnimals`/`DeleteAnimal`; canal `animals` no persister
  (`animalSnapshot`, upsert+delete lote). Boot via `AddAnimal` (avança
  `nextAnimalID`, readiness do `last_produce` → produz mesmo offline).
- Proto: `AnimalTypeInfo` (Welcome, size+produce_seconds), `AnimalState`
  (Tick, x/y/ready). Transport monta ambos.
- Cliente: `animals`+`animalTypes` maps; parse welcome/tick (replace+prune como
  mobs); `drawAnimals` (corpo+bico, bolha "!" quando ready); ghost 90/91 no
  drawTile; nomes/cores ovo/leite/galinha/vaca; `farmHint` ganha "coletar"
  (animal ready sob cursor) prioritário.
- Testes: `probe_m19_test.go` (deploy gated por ownership, consome item,
  produz após interval, coleta concede+reseta, 2ª coleta nada, econ buy/sell,
  restore com timer + nextAnimalID). Build/vet/test verdes. Migration v9→v10
  validada em db real (user_version=10). Browser: carga limpa, sem erros JS,
  hotbar mostra galinha(9)+vaca(10). Loop server coberto por probe (deploy em
  browser pede $130 — guest tem $0).

## M20 — Biomas de aventura + gating ambiental ✅  *(Fase C começa)*
*(Lado "aventura". 2 biomas novos + 3 mobs + DoT ambiental gated por item.)*
- Biomas (`tilemap/gen.go`): `BiomeSnow` + `BiomeSwamp`. Tiles base `TileSnow`(24)
  /`TileSwamp`(25) walkable. `BiomeAt` re-particionado p/ a faixa REAL do fBm
  (~[0.33,0.83], NÃO [0,1] — 1ª tentativa c/ threshold <0.18 gerou 0 tiles de
  swamp). `biomeSpecs` entries (neve: pinheiros+gelo; pântano: árvores mortas).
- Mobs (`mob.go`): `MobYeti`(5, neve, tank lento HP140), `MobVampire`(6, pântano,
  bruiser rápido), `MobGhost`(7, pântano, ranged). Specs+XP+loot (yeti→2 frost
  hide; vampire→3 osso; ghost→2 gel). **Refatorado** `biomeSpawnWeights` struct→
  `[]mobWeight{mob,weight}` (lista ponderada por bioma; append em vez de overload
  de slots). `pickMobTypeForBiome` roda roleta sobre a lista.
- Itens (`items.go`): `ItemColdCoat`(22, anti-frio enquanto CARREGADO, não
  equipado), `ItemFrostHide`(23, loot yeti). Receita 9: 3 frost hide→casaco.
- Economia: casaco comprável $40 (mercado, prep antes do frio) + craftável;
  frost hide vendível $20.
- **Gating ambiental** (`world.go` `applyEnvironment`): jogador em **tile**
  `TileSnow` sem casaco → DoT `ColdDamagePerSecond=3` (acumulador, ~30s do cheio
  à morte). Reusa `applyMobHit` (corta HP + reseta regen). `p.Cold`/`p.ColdAccum`
  (session-only). **BUG corrigido**: gate por TILE (não `BiomeAt` região) — senão
  clareira-de-spawn forçada-grama DENTRO de bioma neve congelaria o jogador no
  spawn (pegou via flakiness do M11). Proto `Tick.Cold` p/ overlay cliente.
- Cliente: TILE_COLOR+drawTile neve(24)/swamp(25); MOB_STYLE yeti/vampire/ghost;
  nomes/cores casaco+frost hide; overlay azul pulsante + aviso "❄ FRIO! compre
  Casaco" quando `tick.cold`.
- Testes: `probe_m20_test.go` (ambos biomas geram, 3 mobs c/ spec+loot+XP, viés
  de spawn por bioma, DoT sem casaco / sem-DoT com casaco, econ+craft). Sem nova
  migration (biomas procedurais, mobs/frio efêmeros — db fica v10). Build/vet/test
  verdes 5× (sem flake após fix). Browser: carga limpa, sem erros JS; movimento
  in-page não alcançou neve (limitação overshoot do harness) — biomas+frio
  cobertos por probe (`findBiomeTile` prova geração).

## M21 — Veículos ✅
*(Mount → multiplicador de velocidade. Estado efêmero, item persiste.)*
- `vehicle.go`: `VehicleType` (none/horse(1)/moto(2)/car(3)) + `VehicleSpec
  {Item,SpeedMult}`. Registry slow→fast: cavalo ×1.6, moto ×2.2, carro ×2.8.
  `VehicleForItem`, `speedMultFor`, `VehicleSpecs`.
- Itens (`items.go`): `ItemHorse`(24)/`ItemMoto`(25)/`ItemCar`(26) compráveis,
  NÃO consumidos. Economia: $120/$300/$600 (escalam c/ velocidade).
- `Player.Vehicle` (session-only; item fica no inventário persistido).
  `EffectiveSpeed()` = base × `speedMultFor(Vehicle)`; `movePlayer` usa ela.
- Mount: tecla **M** → `TypeMount` (sem arg) → `tryToggleMount`: se montado
  desmonta; senão monta o **melhor veículo possuído** (registry slow→fast).
  `ToggleMount`/`mountCmd`. Sem plumbing de item-arg.
- Wire: `Tick.Speed` (efetiva, p/ predição cliente ficar em sync ao montar) +
  `Tick.Vehicle`; `OtherState.Vehicle` (render de outros montados). Sem
  Welcome catalog novo (compra via mercado já existente).
- Cliente: tecla M envia mount; tick atualiza `speed` (predição) + `myVehicle`;
  `drawPlayer` ganha param vehicle → plataforma colorida + 2 rodas sob o rider;
  others montados via `OtherState.vehicle`; nomes/cores cavalo/moto/carro.
- Testes: `probe_m21_test.go` (EffectiveSpeed foot/montado, toggle mount/dismount,
  no-op sem veículo, monta o mais rápido possuído, econ escalona). Sem nova
  migration (mount efêmero, itens no inventário). Build/vet/test verdes. Browser:
  carga limpa, sem erros JS, tecla M no-op seguro sem veículo (guest $0 → compra
  coberta por probe).

---

## M22 — NPCs ✅
*(Habitantes fixos na cidade + diálogo. Gancho p/ quests futuras.)*
- `npc.go`: struct `NPC{ID,Name,TX,TY,Dialogue[]}`. 3 inhabitantes autorados
  determinísticamente do spawn em `setupNPCs` (chamado de setupTown): Prefeita
  Ovis (N), Comerciante Greta (SE, perto do mercado), Doutor Alvin (SW, perto
  do hospital). Não movem, não lutam, não persistem — re-autorados a cada boot
  como fixtures de tile. Diálogo estático hoje; struct é o gancho p/ quests.
- `tryTalkNPC(p,tx,ty)` no topo de `tryInteract` (NPCs ficam em chão comum →
  checar antes do switch de tile, como animais). Match exato de tile → envia
  `NPCDialogue`. `sendNPCDialogue` espelha `sendShopOpen`.
- Wire: `Welcome.NPCs []NPCInfo{ID,Name,X,Y}` (estático, NPCs nunca movem →
  one-shot welcome, não per-tick). `NPCDialogue{Name,Lines}` server→client
  (`TypeNPCDialogue`). `CenterX/CenterY` (px) exportados p/ transport.
- Cliente: parse `welcome.npcs`; `drawNPCs` (figura roxa robada + nome sempre
  visível); painel de diálogo DOM (`showDialogue`/`closeDialoguePanel`, reusa
  `id='chest'` p/ herdar CSS de overlay+cpanel, + `.dlgbody/.dlgline`); case
  `npc_dialogue`; Esc/E fecham; `farmHint` ganha "Pressione E para falar com X".
- **BUG corrigido** (afetava M17+M21): `craftKeys` continha `'b'` e `'m'` — mesmas
  teclas de buy-farm (M17) e mount (M21). Check de craft roda ANTES → B craftava
  tijolo, M craftava machado; ações ficavam sombreadas (dead code). Fix: craftKeys
  `b→r`, `m→t` (rebind sem renumerar recipe IDs).
- Testes: `probe_m22_test.go` (NPCs autorados c/ nome+diálogo, tiles distintos,
  talk via interact entrega mensagem, no-op fora de tile). Sem migration (NPCs
  efêmeros/autorados). Build/vet/test verdes. Browser: 3 NPCs renderizam c/
  labels; diálogo round-trip confirmado (painel criado ao interagir via WS real).

## M23 — Tiers de ferramenta + durabilidade ✅  *(Fase D começa)*
*(Wood→stone tier + ferramentas quebram com uso. Fecha pendência do M11.)*
- Tiers (`tools.go`): `ToolSpec` ganha `Durability`. Stone tier (M23) >
  wood em poder + durabilidade: picareta/machado MineMul 3→6, espada bonus
  5→10; durabilidade wood ~50-60, stone 120-150. `toolSpecs` append puro
  (Category reusada, `bestTool` já escolhe o mais forte).
- Itens (`items.go`): `ItemStonePickaxe`(27)/`StoneAxe`(28)/`StoneSword`(29).
  Recipes 10-12: stone+plank (craftáveis, não compráveis — exigem minerar pedra).
- Durabilidade (`world.go`): `Player.ToolWear map[ItemID]int16` (session-only —
  "repara" no relog). `wearTool(p,item)`: +1 uso; ao atingir `Durability` consome
  1 do stack + reseta wear + `sendSysMsg` ("ferramenta quebrou"). `bestToolItem`
  (novo) retorna o item escolhido p/ aplicar wear. Hooks: `wearMiningTool` por
  tick de mineração com tool casando o tile; sword por golpe que conecta.
- Wire: `SysMsg{Text}` server→client (`TypeSysMsg`) — notice leve reusável.
- Cliente: case `sys_msg`→`log`; nomes/cores stone tools; **craftKeys estendido
  p/ 13** (c,v,r,n,t,z,x,f,g,**q,i,o,u**) pois agora há 13 recipes — stone tools
  nas teclas i/o/u (rótulos podem ficar fora da tela à direita, mas a tecla
  funciona). Sem live-durability-bar (wear é session-only) — break via toast.
- Testes: `probe_m23_test.go` (stone>wood + craftável, bestTool/mineDamageFor
  usam stone, wear→break consome+reseta+notifica, stack handoff, último some,
  sword desgasta no golpe). Sem migration (wear session-only). Build/vet/test
  verdes. Browser: craft bar reflete rebind ([R] bandagem, [N] picareta), sem
  erros JS.
- **Polish adiado p/ M24**: rótulos do craft bar truncam com 13 recipes;
  barra de durabilidade ao vivo. Teclas funcionam mesmo sem rótulo visível.

## M24 — Áudio + textura (apresentação) ✅
*(Substituir o "jogo mudo" + flat rects. ESCOPO: zero-dep, sem build, SEM
assets de arte disponíveis → áudio sintetizado + textura procedural; PNG
sprites verdadeiros adiados por falta de fonte de arte.)*
- **Áudio (WebAudio sintetizado, 0 asset files)**: engine no `main.js` —
  `ensureAudio` cria/resume AudioContext no 1º gesto (keydown/mousedown, pois
  browser bloqueia áudio antes); `tone(freq,dur,type,gain,slideTo)` (oscilador
  + envelope) + `noise(dur,gain)` (buffer branco decaindo). `SFX{}`: mine, dig,
  hit, hurt, levelup, pickup, coin, breaktool, talk. `sfx(name)` best-effort.
- Hooks de evento (cliente): hurt (HP cai), levelup (msg.level↑), hit (mob.hp
  cai), dig (chunk_delta), pickup/coin (inv total↑, coin se loja aberta),
  breaktool (sys_msg M23), talk (showDialogue), mine (tick de mineração,
  throttle 1/4). Mute tecla **J**.
- **Textura procedural**: `tileSpeckle(t,sx,sy,tx,ty)` — pontos escuros/claros
  determinísticos via hash de `(tx,ty)` (estável em world-space, não tremula
  ao mover câmera) nos tiles de chão (grass/dirt/sand/stone/water/snow/swamp).
  `drawTile` ganha params tx,ty (callers de hotbar/ghost passam undefined →
  sem textura, ok). Dá grão "tileset" aos flat fills.
- Sem Go/probe (milestone puro cliente). Verificação browser: AudioContext liga
  no gesto sem erro, mute toggle loga, textura renderiza (grão visível vs flat
  antigo), zero erros JS.
- **Adiado** (precisa fonte de arte, fora do zero-dep sem pipeline): PNG sprite
  sheets / tilesets reais, música. Polish do M23 (craft bar wrap, durability bar)
  permanece aberto.

## M25 — Chat + ciclo dia/noite ✅  *(Fase D / roadmap original completos)*
*(Social + mundo vivo. Fecha o escopo de design original.)*
- **Ciclo dia/noite** (`world.go`): `TimeOfDay()` = `tickCount % DayLengthTicks
  / DayLengthTicks` (0..1, 0=meia-noite, 0.5=meio-dia) — DERIVADO do contador
  de tick, zero estado/persistência. `DayLengthTicks=12000` (~10min @20Hz).
  `nightFactor` (cosseno suave, 1 meia-noite→0 meio-dia); `spawnChanceNow` =
  base × (1+0.9·night) → mobs até ~1.9× mais frequentes à noite. `Tick.TimeOfDay`
  ao cliente.
- **Chat** (`world.go`): `Chat(id,text)`→`chatCmd`→`tryChat`: `sanitizeChat`
  (trim + tira chars de controle <0x20/0x7f incl. newline/tab + clampa
  `MaxChatLen=200`) → `broadcastChat` a TODOS. Guest sem nome → "convidado-pN".
  Proto `Chat{Text}` (client→server, `TypeChat`) + `ChatMsg{From,Text}`
  (server→all, `TypeChatMsg`). Dispatch em ws.go.
- Cliente: input DOM `#chatbox` (Enter abre/envia, Esc cancela; captura teclado
  sem mover player — handler retorna cedo sem preventDefault → char vai pro
  input); `chat_msg`→`log('chat',...)` (azul); **tint dia/noite** overlay
  azul-escuro escalado por `darkness=(cos(2π·tod)+1)/2` (sob o HUD, UI legível);
  `tod` parseado do tick.
- Testes: `probe_m25_test.go` (TimeOfDay avança+wrap, night spawn>day, chat
  broadcast a 2 players, sanitize tira control+clampa, vazio dropa, guest
  fallback). Sem migration (tempo derivado, chat efêmero). Build/vet/test verdes.
  Browser: tint noturno visível (boot @ tick0=meia-noite), chat enviado→broadcast
  →render ("convidado-p1: olá mundo da vila!"), zero erros JS.

---

## Estado de qualidade (verificado em 2026-05-31)
- `go build ./...` — limpo.
- `go vet ./...` — limpo.
- `go test ./...` — todos passam (`game`, `tilemap`; probes M9–M23 + M25 verdes; M24 é cliente-only).
- Frontend: vanilla JS, zero dependências (restrição arquitetural mantida). Áudio = WebAudio sintetizado, sem arquivos.

---

## Extra — Scaffolding de sprites (PNG opcional) ✅
- **Loader de atlas** (`main.js`): `loadAtlas(name,src,cols)` carrega PNGs de
  `/assets/` via `Image()` (zero-dep, sem build); `blitSprite(name,idx,...)`
  desenha célula 32×32 com `drawImage`, retorna false se o atlas não carregou
  → **fallback procedural** em todo draw. Wired em tiles/mobs/animais/player/
  NPC/itens-no-chão. Sem PNG = render procedural (M24) intacto; com PNG = sprites.
  Mapas ID→célula: `TILE_SPRITE`/`MOB_SPRITE`/`ANIMAL_SPRITE`/`PLAYER_SPRITE`/
  `NPC_SPRITE`/`itemSpriteIndex`. Nenhuma mudança de wire/Go (servidor já serve
  `web/` estático; assets em `web/assets/`).
- **`docs/sprite-prompts.md`**: prompts de IA prontos p/ gerar os 5 atlases
  (tiles/mobs/animals/entities/items) com TODAS as specs (grade 32px exata, sem
  gutter, transparência, ordem row-major = mapa do código). Só dropar os PNGs.
- Verificado: sem os PNGs, jogo roda procedural sem erro JS (só 404 de rede
  inofensivos → `naturalWidth===0` → fallback).

## Extra — Tela de ajuda + `docs/ideias.md` ✅
- **Tela de ajuda** (cliente): painel DOM rolável aberto por **?** ou **F1**
  (Esc/clique fecham). Guia completo de controles + sistemas em colunas
  (movimento, mouse, interagir E, fazendas/casas, itens, social, craft com
  todas as teclas, dicas). Hint persistente "? ajuda" no canto da HUD.
  `HELP_SECTIONS` (dados→DOM) deve ser mantido em sync com o keydown + recipes.
- **`docs/ideias.md`**: backlog organizado de extensões/polish/dívida técnica
  + padrões reusáveis. Tudo fora do escopo original (que está completo).

## 🎉 Roadmap de design original COMPLETO (M0–M25)
Todos os sistemas da visão (Stardew+Minecraft) implementados: sandbox+combate+
progressão, economia 2-loops, cidade+casas+fazendas+farming+livestock+NPCs,
biomas de aventura+gating ambiental, veículos, tiers+durabilidade, áudio, chat+
dia/noite. **Aberto** (extensões, não escopo original): PNG sprites reais (sem
assets de arte), tier ferro (precisa minério/smelting), quests (gancho NPC pronto),
polish UI (craft bar wrap, durability bar), produção: TLS/WSS + rate-limit login.

## M26 — Recuperação e correções ✅
- Restaurados 9 arquivos-fonte que faltavam (`tilemap/{chunk,collide,map,noise}`,
  `game/{ground,projectile}`, `store/{store,tiles,world}`); projeto sob git.
- **Arte**: `tools/build_atlases.py` gera `web/assets/*.png` a partir de
  `docs/art/`. Fatia os tiles pelas bordas reais, remove o xadrez pintado nos
  mobs e desenha jogador, NPC, galinha e vaca. Falta `items.png`.
- **Mundo**: lagos com praia (`lakeAt`), a mais de 60 tiles do spawn. Quebrar
  algo deixa o piso do bioma (`GroundAt`); lotes à venda sempre têm chão arável.
- **Dono**: só o dono colhe plantação em lote e coleta dos próprios animais.
- **Balanceamento**: ferramentas duram ~20 tiles (madeira) e ~60 (pedra);
  trigo amadurece em 4 min e vale 4; ovo a cada 2 min, leite a cada 4 min.
- **Cliente**: tecla 0 e roda do mouse alcançam o slot 10 (vaca).
- Entrar no jogo dentro de um tile sólido move o jogador para o mais próximo livre.
- Testes: `game/fixes_test.go`, `tilemap/lake_test.go`.

## M27 — Movimento suave e tela cheia ✅
- Câmera, jogadores, mobs, animais e projéteis são interpolados entre os ticks
  (`moveTo`/`viewPos`); a simulação e a predição seguem em 20 Hz.
- Canvas ocupa a janela, com zoom inteiro (~17 tiles de altura) e escala própria
  para a interface (`setLayer`). A câmera para nas bordas do mapa.
- Log vira mensagens que somem; dados de depuração só com F3.
- Aviso de ação ("Pressione B…") não fica mais atrás da barra de itens.

## M28 — Arte própria, ilustrada (sem pixel art) ✅
- `web/js/art.js`: toda a arte é desenhada em vetor, por código. Sem imagens,
  sem licença de terceiros, nítida em qualquer zoom.
- Terreno com bordas orgânicas entre os 7 tipos de chão, pintado em blocos de
  8×8 tiles com cache (`drawTerrain`, `groundChanged`).
- Tudo que fica em pé é ordenado pela profundidade dos pés (`drawStanding`);
  árvores e construções ficam translúcidas quando cobrem o jogador.
- Personagens em 4 direções com caminhada, golpe de ferramenta e montaria;
  aparência definida pelo id. NPCs, animais, 7 monstros e 29 ícones de item.
- Lotes marcados com estacas e placa de venda no lugar do tracejado.
- Barraca e enfermaria ocupam 3 tiles de largura (colisão no servidor).
- Removidos os atlases PNG e `tools/build_atlases.py`. Os originais continuam em
  `docs/art/`. `docs/sprite-prompts.md` descreve o formato antigo.

## M29 — Personagens próprios e interface nova ✅
- **Personagem**: menino ou menina, 6 peles, 9 cabelos, 10 cores de cabelo,
  4 roupas, 6 acessórios e cores de roupa. A tela de criação abre na primeira
  entrada e depois fica na aba Personagem.
- A aparência é um código de 9 dígitos em base 36 (`game/look.go` ↔ `Art.LOOK`).
  Só acrescentar opções no fim, sempre nos dois lados. Migração v11:
  `accounts.look`. Mensagem nova: `set_look`, validada no servidor.
- **Multiplayer**: `OtherState` leva nome, aparência e o tile em que a pessoa
  trabalha; os outros veem o golpe da ferramenta. A fala aparece em balão.
- **Interface** (`web/js/ui.js`, `web/css/game.css`): HUD, mochila, criação de
  itens, personagem, ajuda, loja, baú, conversa com retrato e login em DOM.
- Criar itens agora é por clique na janela (C). As 13 letras de atalho saíram.
- Aviso quando não dá para construir (vila, terreno alheio ou à venda).
- Testes: `game/look_test.go`, `store/look_test.go`.

## M30 — Dias, energia, clima e noites perigosas ✅
- **Calendário** (`internal/game/day.go`): dia de 20 min, 4 estações de 7 dias,
  data muda às 6h. O tempo nunca espera ninguém e fica salvo (`world.clock`).
- **Energia**: a antiga vida virou a única barra. Trabalhar (1–2), frio e
  golpes gastam; comida, bandagem e sono devolvem. Não há mais regeneração
  passiva, e a energia fica salva ao sair.
- **Sono** (18h–6h): cama recupera tudo (~25 s) e é segura; no chão (tecla Z)
  recupera no máximo 25% por noite e dá para ser atacado; noite em claro custa
  20% da barra ao amanhecer.
- **Hospital**: energia 0 → acorda no hospital descansado, conta de $ 40; o que
  faltar vira dívida. Metade de cada venda paga a dívida, ou E no hospital.
- **Noite** (20h–6h): javali, urso e onça (mobs 8–10), mais monstros por área,
  30% mais dano e visão maior. De dia as feras vão embora. Monstros não entram
  na vila nem atacam quem dorme em cama.
- **Clima** (`weather.go`): sol, nublado, chuva, tempestade, neve e neblina,
  sorteado por estação a cada 3–7 h. Chuva rega; raios avisam 1,3 s antes; neve
  caindo esfria devagar; no bioma de neve a chuva aparece como neve.
- **Rega**: regador (30), carne (31) e pão (32). Trigo só cresce com a terra
  molhada, que seca ao amanhecer; no inverno cresce na metade da velocidade.
- Cliente: `web/js/sky.js` (chuva, neve, neblina, raios, escuridão com luzes),
  cores por estação e pessoas dormindo em `art.js`, data/clima/dívida no HUD.
- Migração v12: `players.energy/debt/day/slept_day`, `crops.grown/wet`.

## M31 — Morar na cidade, trabalhar e comprar a fazenda ✅
- **Mapa autorado** (`tilemap/plan.go`, `game/town.go`): cidade com ruas, praça,
  prefeitura, hospital, mercado, carpintaria, horta, lagoa e 20 casas de 7×6
  por dentro e por fora. O telhado some quando você entra.
- **20 fazendas de 60×44** (eram 6×6), cercadas, com casa, cama, baú, lagoa,
  árvores e pedras para limpar. Custam $ 1000 (`FarmPrice`), tecla B.
- **Casa para todos**: cada conta ganha uma casa na cidade ao entrar, com cama e
  baú que só o dono abre. A tecla P (reivindicar) e a mensagem `claim` saíram.
- **Empregos** (`game/job.go`), no quadro da praça: limpar ruas, entregar
  encomenda, regar a horta, madeira, pedra e proteger as estradas. Um por vez,
  cada um uma vez por dia, pagamento varia 20% por dia.
- **Roteiro**: 10 objetivos, da conversa com a prefeita ao vampiro do pântano,
  com painel, seta amarela e falas da prefeita que mudam. Novos moradores:
  Bento (carpinteiro) e Dona Flora (horta).
- **Mapa** na tecla N, com fazendas à venda, donos e biomas.
- Monstros não nascem na cidade, nas fazendas nem nas estradas, mas podem
  entrar nas duas últimas. Em casa não há frio nem raio.
- **Save antigo** (`game/upgrade.go`, `store/layout.go`): convertido na primeira
  execução, com cópia em `<banco>.antes-do-mapa-2`. Donos continuam donos; o que
  estava onde agora há cidade ou fazenda vai para o baú da casa do dono.
- Migração v13: `players.life`. Tiles 28–33. Mensagens: `board`, `take_job`,
  `progress`.
- Testes: `game/town_test.go`.

## M32 — Pesca e mina ✅
- **Pesca** (`game/fish.go`): vara + E na água (ou clique) → espera → "!" → E de
  novo → briga: segurar sobe a barra, soltar desce, e o peixe precisa ficar
  dentro dela. A simulação é toda do servidor (mensagens `fish` e `reel`).
- **8 peixes**, conforme água (lago, neve, pântano), hora, estação e chuva; de
  $ 6 (lambari) a $ 220 (dourado). O Seu Nico dá a primeira vara, no píer da
  cidade. Peixe assado devolve 35 de energia. Há lagos também na neve.
- **Mina** (`game/mine.go`): 15 andares de 64×64 em linhas de chunks abaixo do
  mapa (`DeepChunks`), escavados ao acaso e refeitos quando ficam vazios por 6 h
  de jogo. Paradas nos andares 1, 5 e 10. Sem construção, veículo, frio ou raio.
- **Minérios**: carvão, cobre, ferro (andar 6+), ouro (11+), ametista e diamante.
  Os mais duros pedem picareta melhor. Monstros novos: morcego e golem.
- **Forja da Rosa**: 3 minérios + 1 carvão = 1 barra; ferramentas de cobre, ferro
  e ouro. Só se faz ao lado da forja.
- Mais 2 empregos (lambaris, carvão) e 3 objetivos (primeiro peixe, andar 5 e
  andar 15): são 13 agora. Saves antigos são ajustados (`Life.Story`).
- Mochila de 64 para 100 espaços.
- **Andar**: quem caminha reto para um vão de um bloco se alinha a ele
  (`tilemap.Move`, espelhado no cliente). Antes era fácil errar portas e túneis.
- Cliente: chão e paredes de caverna em três cores, luz ao redor das pessoas, barra
  da pesca, painel da mina, ferramentas por material.
- Tiles 34–45, itens 33–60, mobs 11–12, receitas 15–28. Sem migração de banco.
- Testes: `fish_test.go`, `mine_test.go`, `tilemap/collide_test.go`.

## M33 — Moradores com rotina e amizade ✅
- **Rotina** (`game/routine.go`): cada um dos 7 moradores trabalha, almoça,
  passeia e volta para casa à noite, conforme a hora. Chuva e neve cancelam os
  passeios, tempestade põe todos em casa, e no dia 7 de cada estação a tarde é na
  praça. O caminho é o mais fácil a pé (Dijkstra na cidade, prefere a calçada). A
  posição sai do relógio: nada é salvo.
- **Casas**: moram onde trabalham. A Dona Flora mora com o filho, o Doutor Alvin;
  o Seu Nico, com a filha Rosa. Com o morador em casa, E na porta bate. Das 22h
  às 6h só atendem quem tem entrega a fazer, quem ainda não conhece a prefeita ou
  quem ainda não ganhou a vara.
- **Amizade** (`game/friend.go`, `game/folk.go`): 10 corações de 100 pontos.
  Primeira conversa do dia +15, entrega de trabalho +20, um presente por dia
  (−20 a +60 conforme o gosto, triplo no aniversário). Não diminui com o tempo.
  Fica em `players.life`, sem migração.
- **O que se ganha**: um presente aos 3 e aos 8 corações e uma ajuda aos 5:
  Ovis, trabalhos pagam 20% a mais; Greta, 10% de desconto; Alvin, metade da conta
  do hospital; Bento, +1 madeira por árvore; Flora, +1 trigo por colheita; Nico,
  peixes mordem antes; Rosa, ferramentas duram 50% mais.
- **Falas** conforme clima, hora, domingo, aniversário e intimidade.
- Cliente: moradores andam, martelam, regam, pescam, conversam entre si e abrem
  guarda-chuva; janela de conversa com corações e presentes; aba Moradores (V),
  com "Encontrar"; moradores no mapa. E fala com quem está ao lado, sem precisar
  apontar.
- Mensagens: `talk`, `gift`, `friends`; `tick.npcs` leva só quem mudou, e todos uma
  vez por segundo. `Welcome.npcs` agora só tem nome, casa e aniversário.
- Testes: `npc_test.go` (inclui uma semana inteira de rotina).

## M34 — Mais plantas e cozinha ✅
- **12 plantas** (`game/plants.go`): trigo, cenoura, batata, morango, tomate,
  milho, melancia, abóbora, berinjela, girassol, couve e alho. Cada uma tem suas
  estações, tempo de terra molhada, rendimento e preços. Morango, tomate, milho e
  berinjela dão de novo sem replantar.
- **Estações**: só se planta, e o mercado só vende, o que cresce na estação. Fora
  dela a planta para de crescer e espera; o que está maduro ainda pode ser
  colhido, e E arranca o resto devolvendo a semente. Avisos na véspera e na
  virada. O trigo cresce o ano todo, no inverno pela metade.
- **8 pratos**: sopa, geleia, pizza, bolo de milho, torta de abóbora, berinjela
  recheada, cozido e pão de alho. Valem mais do que os ingredientes.
- A horta da cidade muda com a estação. Os moradores têm gosto por colheitas e
  pratos. A ajuda da Dona Flora vale para qualquer planta (as de um fruto só
  rendem dois em 1 de cada 4 colheitas). O objetivo de 30 trigos conta tudo.
- Cliente: 4 fases desenhadas por planta, murchas fora da estação; aba Plantas
  (L); mercado com as sementes primeiro; receitas de comida à parte. Segurar E ara,
  rega ou colhe em sequência; segurar o botão direito planta em sequência. A
  barra mostra só o que se carrega, em páginas de dez. H come o que custa menos.
- Tiles 100 a 187: 8 por planta (`tilemap.CropTile`). Itens 61 a 90, receitas 29 a
  36. Migração v14: `crops.kind`. `Welcome.crops`.
- Testes: `plants_test.go` (equilíbrio, estações, horta, pratos).

## M35 — Interior das lojas ✅
- Prefeitura, mercado, hospital, carpintaria e forja têm **uma sala por dentro**
  (`game/rooms.go`). Quem pisa na porta entra; quem pisa na saída volta à rua. E
  na porta também serve. Veículo fica do lado de fora.
- As salas são desenhadas com letras em `roomPlans` e moram em níveis próprios
  depois dos andares da mina, cada uma num chunk só. São zona segura, secas e nada
  nelas é salvo: quem sai do jogo lá dentro volta em frente à porta.
- **Balcões**: comprar e vender, tratar-se e pagar a dívida, e fundir, agora só lá
  dentro. As portas não fecham à noite. Encostar no balcão e apertar E basta, sem
  apontar. Quem fica sem energia acorda ao lado de uma cama do hospital, e o
  pacote da encomenda é retirado no balcão do mercado.
- **Moradores** trabalham dentro, andam pela sala, fazem compras e passam pelas
  portas (`doors` em `walkway`). À noite ficam atrás da porta particular da sala:
  bata para falar.
- Cliente: 5 interiores e 16 móveis em vetor, luz de noite e fogo na forja; a seta
  aponta a porta certa; o mapa mostra quem está dentro no lugar do prédio.
  Fachada nova do mercado, placas com o nome dos prédios.
- Tiles 46 a 64 (`TileRoomWall` a `TileBench`); prédios 8 (mercado) e 9 (hospital);
  `Building.door_tx/door_ty/room`. Sem migração.
- Testes: `rooms_test.go`; a cidade inteira e a rotina passam pelas portas.

### Correção depois do M35
- Ao reiniciar o servidor, as mudanças feitas em dois pedaços do mapa, os da horta
  comunitária da cidade e o vizinho, voltavam ao estado original. O que estava
  salvo reaparece. Teste: `TestEditsSurviveARestart`.

## Experimento "oriental" (branch `oriental`, em avaliação)
Versão de teste com outra estética e uma mecânica nova. Não está no `main`.
- **Visual:** vila japonesa de montanha (Kirimori). Telhados de telha e de palha,
  shoji, noren, lanternas de pedra, torii, lago de carpas, sakura, bordo, bambu,
  tatame, quimonos; criaturas como yokai; interface de papel, tinta e selo vermelho.
- **Névoa (23h às 5h):** vultos que não se vencem, barra de calma, sino, lírios
  vermelhos e um estranho sem rosto (`internal/game/mist.go`).
- **Altar:** oferendas viram fé; fé compra amuletos (dois em uso por vez).
- **Regras da vila (R):** cinco; quebrar cada uma revela um pedaço da história.
- **Noite das Lanternas:** último dia da estação, sem névoa e com fé em dobro.
- **Modo tranquilo:** desliga névoa, vultos e medo para quem quiser só a fazenda.
- Sem mudança no banco: o progresso novo vai no JSON `life` do jogador.

## M36 — As eras (branch `eras`)

O jogo recomeça no tempo das cavernas e avança com o que as pessoas aprendem.
O desenho completo está em [ERAS.md](ERAS.md). Estão jogáveis as eras da Pedra,
dos Campos e dos Metais.

- **Mundo novo**, 3072×1536 tiles, com Oeste e Leste separados por mar e ligados
  por uma passagem de gelo no norte. Cada lado tem árvores, feras, casas e
  roupas próprias.
- **Saberes** (36) em ordem: cada um pede os anteriores e prática. Descobrir
  por conta própria, aprender com outro jogador ou com o clã, ou estudar um livro.
- **Livros**: 7 saberes só passam por livro. Escrever pede folha, tinta e couro.
- **Clã** em cada lado: ensina, aprende e cresce; chegam até quatro pessoas
  novas para trabalhar e as tendas viram casas.
- **Fogueira**: ilumina, aquece, cozinha e afasta as feras enquanto tem lenha.
- **Casa**: tenda, cabana, casa e casa grande no mesmo lugar. O terreno cresce
  até onde começa o do vizinho.
- **Sem energia**, a pessoa acorda em casa ou na última fogueira, e metade do que
  levava fica numa trouxa no lugar onde caiu.
- **Barraca de trocas** entre jogadores, jangada, barco a vela, cavalo e carroça.
- Largar coisas no chão pela bolsa.
- Saves de antes deste marco são recusados (esquema 15); o banco padrão é
  `eras.db`.
- Saíram: cidade, empregos, dinheiro, lojas, hospital, mina em andares, amizade
  e o que só elas usavam. Continuam no `main`.

## M37 — Menu de pausa e controles novos ✅
- **Esc abre o menu** (continuar, controles e ajuda, mudar o personagem, som,
  sair). Enquanto ele está aberto a pessoa fica fora do mundo: aparece meio
  transparente para todos, com "no menu" ao lado do nome, nenhuma fera a vê e
  nada tira energia. Também não dá para agir nem dormir no chão. A regra é do
  servidor (`away.go`, mensagem `away`, campo `away` nos outros jogadores).
- **Só no teclado:** E faz o que está na frente do personagem, marcado com uma
  moldura; espaço ataca, atira e desmonta. Setas e Enter escolhem nas janelas.
- **Só no mouse:** um clique leva o personagem até a coisa e faz o trabalho
  inteiro (juntar, cortar, caçar, conversar, pescar). Clicar no chão anda;
  segurar segue o cursor ou repete a tarefa em sequência.
- O item da barra só aparece no chão depois de pego na mão (número ou clique).
  A enxada entrou na barra: não se abre mais canteiro sem querer.
- Botões para comer, dormir, montar e embarcar aparecem quando servem.

## M38 — A Idade dos Reinos ✅
- **14 saberes novos** (60 a 73): cantaria, aço, armadura, moinho, moeda,
  conservas, navio, casa de pedra, castelo, sela, furtividade, arco longo,
  elixir e forja profunda. Itens 134 a 156, receitas 80 a 102.
- **Outros povos** (`folk.go`): anões e elfos no Oeste, tengu e kitsune no
  Leste, em aldeias longe dos acampamentos. Vendem livros que só eles têm. O mapa
  marca as aldeias de que a pessoa ouviu falar ou que encontrou.
- **Dragões:** um de cada lado, sobre o ouro. Cospem fogo e não temem fogueira
  nem tocha. Depois de vencido, o covil descansa três dias.
- **Moedas:** não pesam, e as aldeias compram e vendem com elas. As trocas antigas
  continuam valendo.
- **Casa de pedra e castelo**, muralha, lanterna e moinho.
- **Armadura** (menos 35% de cada golpe; a lunar, 55%), **manto da noite** (as
  feras demoram a notar) e **elixir** (coragem por três horas).
- **Navio**, que leva até cinco amigos, e cavalo selado.
- **Clã** com guarda, cozinha e batedor; casas de viking e de samurai.
- **Corrigido:** a fila de mensagens de cada jogador guardava só 64. Trocar de casa
  passava disso, e a tela perdia a casa nova, a bolsa e os avisos até a pessoa
  entrar de novo.
- A pessoa é avisada quando a bolsa está cheia e algo fica no chão.

## M39 — A Idade da Impressão ✅
- **13 saberes novos** (80 a 92): imprensa, vidro, pólvora, mosquete, fogos e
  barris, lentes, cirurgia, biblioteca, carruagem, balão, massas e bolos, música
  e palácio. Itens 157 a 174, receitas 110 a 125, regras em `print.go` e desenhos
  em `print.js`.
- **Prensa:** quatro livros iguais de uma vez. **Estante:** quem sabe ler estuda
  ali de graça, e o livro continua nela; só o dono tira.
- **Pólvora:** o barril tem pavio de três segundos e meio e abre rochas, minérios
  e árvores em volta, sem tocar no que alguém construiu. Um tiro também o acende.
  Enxofre e salitre são minérios novos, nas montanhas e nos pedregais.
- **Mosquete:** o tiro mais forte e mais longo, com dois segundos para carregar.
  O barulho espanta a caça e, à noite, chama as feras.
- **Fogos de artifício** espantam as feras; o **estojo de cirurgia** e o **bolo**
  servem a todos em volta; a **rabeca** descansa quem está perto.
- **Luneta:** clareia o mapa em volta, e mais ainda do alto.
- **Carruagem** (três amigos, muita carga) e **balão** (dois amigos), que passa
  por cima de tudo, gasta carvão e só pousa em lugar aberto. Tecla B.
- **Palácio**, a sétima casa. Para crescer, a casa usa também o que está no baú
  dela.
- **Clã** com médica e inventor, em sobrados de madeira no Oeste e casas de
  comércio no Leste.
- Tecla F repete o último objeto usado (fogos, luneta, estojo ou rabeca).
- **Corrigido:** quem ficava atrás de uma casa sumia; agora ela fica translúcida.
  A aba Criar não corta mais os botões das receitas longas.

## M40 — A Idade da Indústria ✅
- **14 saberes novos** (100 a 113): vapor, alto-forno, fábrica, ferrovia, navio a
  vapor, rifle, comida em lata, vacina, adubo, bicicleta, luz de gás, telégrafo,
  mansão e bomba d'água. Itens 175 a 187, receitas 130 a 144, regras em
  `industry.go` e `rails.go`, desenhos em `industry.js`.
- **Trem:** os trilhos se ligam sozinhos, fazem curvas, cruzamentos e ponte sobre
  água rasa (barcos passam por baixo). Segurar uma direção anda, soltar freia, a
  contrária dá ré, e nos cruzamentos vale a direção segurada. Com o mouse, um
  clique basta: o trem escolhe o caminho. Leva seis amigos no vagão, gasta carvão
  e espanta as feras.
- **Fábrica:** repete sozinha uma receita, rende o dobro e continua com o dono
  fora. Precisa de carvão e material guardados nela (cabem 160).
- **Navio a vapor** (oito amigos) e **bicicleta**, os mais rápidos do mar e da
  terra. O botão "Usar este", na bolsa, escolhe a montaria que a tecla M prefere.
- **Rifle:** mais fraco que o mosquete, mas atira três vezes mais depressa.
- **Vacina:** por sete dias, 40 pontos a mais de energia máxima para todos em volta.
- **Horta:** o adubo adianta um quarto do crescimento de uma planta regada, e a
  bomba rega sozinha até cinco passos em volta.
- **Poste de gás:** clareia para sempre e as feras não entram na luz; não aquece.
- **Telégrafo:** trocar, aprender e ensinar com os dois clãs sem sair do lugar.
- **Mansão**, a oitava casa, com baú de 160 lugares.
- **Clã** com maquinista e mestre de fábrica, em casas de tijolo dos dois lados.
- **Corrigido:** ao reiniciar o servidor, parte do que foi construído em alguns
  pedaços do mapa (como perto do acampamento do Leste) voltava a ser mato. O que
  estava salvo reaparece. O piso não aparece mais atrás dos andares altos do
  castelo, e um raio não ensina mais o fogo a quem está no menu.

## M41 — A Idade dos Motores ✅
- **Plano novo das eras:** a 8 ganha foguetes de carga pequena e satélites, a 9
  passa a ser a da inteligência artificial e dos robôs que decidem sozinhos, e o
  espaço vira a era 10. Está em [ERAS.md](ERAS.md).
- **14 saberes novos** (120 a 133), itens 188 a 204, receitas 150 a 165. Regras
  em `motors.go` e `plane.go`, desenhos em `motors.js`.
- **Petróleo:** poças no pântano, na neve e na praia. Dá para juntar à mão ou pôr
  um poço em cima, que tira sozinho. Vira gasolina e asfalto.
- **Eletricidade:** um gerador com gasolina alimenta tudo a até quatorze passos:
  luz (clareia longe e segura as feras), geladeira (160 lugares e sorvete), rádio
  (música que descansa e previsão do tempo) e fábricas, que dispensam o carvão e
  trabalham em dobro.
- **Carro** (três amigos) e **asfalto**, que apressa quem anda a pé e mais ainda
  os carros. **Trator:** colhe, semeia e rega três fileiras de uma vez.
- **Avião:** três amigos, atravessa o mundo em menos de um minuto e meio. Espera
  no chão, com o motor ligado, até o piloto segurar uma direção; depois não para
  no ar. Precisa de oito passos livres em linha para sair e para pousar. Com o
  mouse, um clique diz para onde ir e o servidor pilota até lá.
- **Motosserra e britadeira** levam tudo o que estiver encostado; gastam gasolina
  e não quebram. **Metralhadora**, com cartuchos.
- **Antibiótico:** cura tudo e, na vez seguinte em que a energia acabar, a pessoa
  se levanta ali mesmo com metade dela.
- **Prédio**, a nona casa: qualquer pessoa pode dormir na cama dele.
- **Clã** com mecânico e piloto, em sobrados novos dos dois lados.
- **Corrigido:** quem entrava pela primeira vez (visitante ou conta nova) ficava
  preso na tela "Quem é você?". O erro vinha da era 6.

## M42 — Minas, idiomas e mapa de perto ✅
- **Andar:** o pé que está no chão vai para trás e o que está no ar vai para a
  frente, em pessoas e animais. Antes era o contrário, e parecia andar de costas.
- **Raios** (`weather.go`): ferem jogadores, feras e animais, e queimam árvores,
  arbustos e capim. Mais da metade mira quem ou o que estiver por perto; o chão
  brilha antes, e dá para sair. Dentro de casa, no acampamento ou numa mina é
  seguro. A árvore queimada deixa carvão e cresce de novo. Animais de criação não
  morrem, mas demoram a produzir outra vez.
- **Minas** (`mine.go`, `web/js/mine.js`): saber Mineração (134), Entrada de mina
  (205), Diamante (206) e Picareta de diamante (207). Seis níveis por mina, feitos
  a partir da semente do mundo, do número da mina e do nível. Os andares são
  chunks abaixo do mapa (`tilemap.Map.AddDeep`); as minas são lidas antes das
  mudanças de tiles, que precisam delas. O lugar de uma mina fechada não é usado
  de novo.
- **Idiomas** (`tongue.go`): `Life.Tongue`, cartilhas (208 e 209) e aula com o
  ancião. A tradução é feita no servidor, palavra por palavra, para cada ouvinte.
- **Mapa** (`survey.go`): seis níveis de zoom, com roda, botões ou + e −. De perto
  mostra cada árvore, pedra, casa e trilho, só dos lugares já visitados.
- Saberes desconhecidos num arquivo salvo são ignorados, em vez de derrubar o
  servidor.

## M43 — Era 8: Informação ✅ (branch `eras`)
- **Treze saberes** (135–147): chip e bateria, energia solar, computador,
  internet, celular, robô, foguete, satélite, carro elétrico, casa moderna, arma de
  choque, micro-ondas e adesivo de remédio. Chips e baterias saem da fábrica.
- **Internet** (`information.go`): computador perto da energia e de uma antena, ou o
  celular no bolso. Seis abas: minhas coisas, biblioteca (livros postos na rede
  ficam para todos; estudar ainda pede os saberes anteriores), recados entre
  jogadores (guardados, e em outra língua para quem não a fala), mercado das
  barracas, clãs e céu.
- **Robôs** (`robot.go`): uma base e um trabalho escolhido por quem programou: horta,
  lenha, pedra, coleta ou bichos, até nove passos em volta. Precisam de energia, só
  repetem a ordem e guardam o que juntam. Até seis por pessoa.
- **Foguetes** (`rocket.go`): plataforma, gasolina, dez segundos de contagem e fogo
  que queima quem ficou perto. Põem no céu, por quarenta dias, satélites do tempo
  (previsão e aviso de tempestade), de mapas (mapa inteiro e onde cada pessoa está) e
  de sinal (internet em qualquer lugar); ou, sem satélite, fazem chover ou abrem o sol.
- Painel solar, carro elétrico que recarrega sozinho perto da energia, arma de choque
  que paralisa e pula para a fera ao lado, micro-ondas com pizza e pipoca, adesivo que
  devolve energia aos poucos, casa moderna com energia própria.
- Os clãs ganham quem programa (Elin, Rei) e quem estuda o céu (Stellan, Subaru), e
  casas e roupas novas dos dois lados.
- **Corrigido:** tiros rápidos (rifle, metralhadora) podiam atravessar um bicho sem
  acertar, porque andavam mais que o corpo dele entre dois passos do servidor; agora
  o caminho inteiro é conferido. Rifle, metralhadora e arma de choque também atiram
  em quem já está em cima da pessoa. O sorvete não aparecia na aba Criar.

## M44 — Era 9: Inteligência ✅ (branch `eras`)
- **Onze saberes** (148–158): inteligência artificial, assistente, androide,
  automação, sentinela, rifle inteligente, nanorrobôs, drone de passageiros, horta
  vertical, cozinha robótica e casa inteligente.
- **Androides** (`android.go`): decidem sozinhos o que falta fazer até dezesseis passos
  em volta (horta, ovos e leite, coisas caídas, o que acabou nos baús), buscam a
  quantidade pedida de alguma coisa, ou seguem a pessoa, ajudam no que ela faz e
  lutam ao lado dela. Têm nome, que se pode mudar. Até quatro por pessoa. Os robôs da
  era 8 continuam só repetindo a ordem.
- **Central de automação** (`mind.go`): a pessoa diz o que nunca pode faltar, e ela
  fabrica com o que há nos baús e bancadas em volta, inclusive os ingredientes, e
  manda os androides buscarem o que é da natureza.
- **Assistente**, no celular ou no computador com sinal: responde onde encontrar (só
  lugares já visitados), como fazer, o que aprender, o que precisa de cuidado, o
  tempo e onde estão os outros. Pelo celular, traduz a outra língua na hora, sem
  ensiná-la.
- **Drone de passageiros**: três lugares, vai sozinho até a seta do mapa e pousa.
  Andar com as teclas toma o comando.
- Sentinela que afasta feras, rifle cuja bala persegue o alvo, nanorrobôs que curam por
  dois dias e amortecem golpes, horta vertical que dá em qualquer estação, cozinha
  robótica com prato do chef e vitamina.
- **Casa inteligente** (nível 11): luz e internet próprias, rega a horta, guarda o que
  ficou no chão, não deixa feras entrarem no terreno e descansa quem está dentro.
- Os clãs ganham quem faz robôs (Liv, Akira) e um androide morador (Aurora, Nozomi),
  e casas e roupas novas dos dois lados.

## M45 — Era 10: Espaço ✅ (branch `eras`)
- **Oito saberes** (159–166): voo espacial, traje, jipe lunar, rifle de plasma, comida
  de astronauta, câmara de cura, módulo lunar e base espacial.
- **Outros mundos** (`moon.go`): a Lua (192×128 passos) e três mundos escondidos,
  cada um com mapa próprio. A nave leva e traz quem estiver ao lado; a cápsula de
  resgate traz qualquer pessoa de graça. Fora da Terra não há tempo nem estações.
- **Ar**: o traje dura oito minutos, e os cilindros se trocam sozinhos. Enche no campo
  de pouso, perto de módulos e de gente iluminada.
- **Sete ruínas** (`ruins.go`), com respostas diferentes para cada pessoa, e os
  **Vigias**, máquinas antigas que ainda guardam o lugar.
- **Seres iluminados** (`light.go`): sabem tudo, falam todas as línguas, vão a qualquer
  lugar pelo mapa, conversam com bichos, feras, árvores e plantas, curam qualquer ser,
  não ferem nem são feridos, e assumem quarenta e tantas formas, sempre com a aura.
- **Três mundos escondidos** e os **sete segredos do universo**, que também são poderes.
- **Elfos e kitsune** contam o que os animais e as árvores dizem.
- **Base espacial** (nível 12): plantio em qualquer estação e combustível próprio para
  naves e foguetes. Os clãs ganham quem já foi ao espaço (Astrid, Kaguya).
- **Corrigido:** construir dentro da mina de outra pessoa derrubava o servidor.
- Uma estação em órbita, que estava no plano, ficou de fora: a base e o módulo fazem o
  papel dela.

## O jogo das eras passa a ser o principal (2026-12-25)
- O branch `eras` foi juntado ao `main`. O jogo da cidade e das fazendas continua na
  etiqueta `v0.9.0`.
- README com imagens, e documentos de situação refeitos.

### Correção: abrir o jogo (eras-v1.0.1)
- O jogo abre de qualquer pasta: procura `web` e `eras.db` ao lado do programa. Antes,
  aberto de outro lugar, respondia só "404" e criava um mundo vazio ali.
- Com a porta 8080 ocupada, usa a próxima livre e mostra o endereço no terminal.
- O mesmo mundo não abre em dois servidores ao mesmo tempo.
- O jogo parava de desenhar quando uma poça de petróleo aparecia na tela: a bolha de
  ar do módulo lunar tinha o mesmo nome das bolhas do petróleo. Agora um desenho que
  falha também não para mais o resto. Teste: `TestDrawingsKeepTheirNames`.

### Bolsas maiores (eras-v1.1.0)
- A bolsa passa a contar **tipos de coisa**, e não cada item: cada tipo ocupa um lugar,
  até 999 de cada. Antes eram 60 itens ao todo, e o cesto somava 40.
- São 18 lugares de saída. Somam entre si: cesto (+6), **bolsa de couro** (+6), a maior
  mochila e o maior transporte de carga.
- **Quatro mochilas**, cada uma feita da anterior: pequena (Tecelagem, +12), média
  (Bronze, +24), grande (Sela e ferraduras, +36) e de expedição (Alto-forno, +54).
  Aparecem nas costas da pessoa, para todos verem.
- Carroça (+12), carruagem (+18), carros (+24) e trem (+36).
- Ferramentas, armas, roupas, bolsas, transportes e moedas não ocupam lugar.
- Baús e barracas guardam 24 tipos; geladeira e baú de mansão, 60. Máquinas, robôs e a
  horta vertical continuam contando item por item, para não trabalharem sem fim.
- **Corrigido:** a casa desmontada continuava na tela de quem estava jogando, e o
  terreno dela continuava parecendo ocupado, até entrar de novo. Teste:
  `TestLeavingAHomeTellsWhich`.

### Toque na tela e porta da casa (eras-v1.1.0)
- **Entrar é uma coisa, reformar é outra.** Clicar ou tocar em qualquer parte da casa
  só entra nela; na porta, de dentro, só sai. Melhorar e desmontar ficam na tecla `R` e
  no botão **Reformar a casa**, que aparece dentro dela e perto da porta.
- Clicar numa porta avulsa aberta passa por ela. Para fechar: `E`, `T` ou o botão
  **Fechar a porta**.
- **Toque de verdade**: segurar o dedo continua a tarefa, arrastar faz andar, e o que
  está logo ao lado do dedo também vale. Um botão grande no meio mostra o que está na
  frente da pessoa e faz ao tocar. Botões maiores, sem nomes de teclas, e um para falar.
- Nos baús e ao dar coisas dá para escolher **Um** ou **Tudo**, sem precisar do Shift.
- **Corrigido:** a janela de outro jogador não abria quando os dois sabiam o mesmo.

### Noite, casa e desenhos em oito direções (eras-v1.2.0)
- **A noite passa duas vezes mais rápido que o dia**: cerca de 4 minutos, contra quase
  12 do dia. O que depende do relógio (plantas, produção) acompanha.
- **Corrigido:** melhorar a casa apagava os móveis colocados dentro dela. Agora eles
  ficam onde estavam; os que não cabem vão para a bolsa ou para o chão, e desmontar a
  casa também devolve tudo. Um baú apagado antes disso reaparece com o que tinha, porque o conteúdo
  continuava salvo. Outros móveis não deixaram registro. Teste: `farm_test.go`.
- **Oito direções** para tudo o que anda: pessoas, animais, montarias, feras e robôs têm
  desenho de frente, de costas, de lado e nas diagonais (`beasts.js`, `fiends.js`). O boi
  ganhou os dois olhos. Barcos, carros, trens e aviões continuam como eram.
- **Corrigido:** quem encostava no lugar de uma obra podia ficar preso na parede.

### Bichinhos (eras-v1.2.0)
- Cachorros e gatos sem dono aparecem de dia; três refeições e eles adotam você. Até
  quatro por pessoa, com nome, amizade, carinho e comida.
- O **cachorro** acompanha, avisa das feras, ajuda na caça e na luta; em casa, guarda o
  terreno. O **gato** pega os ratos, que são novos: roem hortas com cinco plantas ou mais.
- Com amizade alta, trazem presentes de manhã. Nada os machuca.

### Construções da fazenda e contratados (eras-v1.2.0)
- Saber novo na Idade dos Campos, **Rancho**: galinheiro (8 galinhas), estábulo (6 vacas)
  e celeiro (90 lugares), prontos para montar no terreno da casa. Os animais dormem
  dentro, deixam ovos e leite no ninho e, alimentados, dão em dobro e se reproduzem.
- Saber novo na Idade dos Reinos, **Contratar gente**: o alojamento, com duas camas.
  Quem mora nele planta, colhe, rega, corta lenha, quebra pedra, junta o que nasce no chão ou cuida
  dos bichos, das 6h às 18h, por três moedas ou comida por dia. Sem pagamento, espera.
- Testes: `barn_test.go`.

### Quadro de pedidos (eras-v1.2.0)
- Ao lado da fogueira de cada clã. Cinco pedidos por dia, conforme a era do clã: coisas
  para trazer, caça ou feras, uma tarefa e um **desafio** com prêmio.
- São os mesmos para todos, e cada pessoa pode atender a todos: ninguém perde um pedido
  para quem foi mais rápido. Três de cada vez, sem prazo; a cada dez, pagamento em dobro.
- O acompanhamento fica no canto da tela. Testes: `board_test.go`.

### Listas longas por classe (eras-v1.2.0)
- Botões de classe (Todos, Alimentos, Remédios, Cultivo, Materiais, Ferramentas, Armas,
  Roupas e bolsas, Construção, Transportes, Livros, Outros) na bolsa, em Criar, ao dar
  coisas a alguém e em tudo o que guarda: baús, geladeira, barraca, construções da
  fazenda, fábrica, robôs. Só aparecem com mais de oito tipos, e só as classes que há ali.
- As listas de escolher um item (barraca, androides, central) vêm separadas por classe.
- **Corrigido:** ao mover um item, a lista do baú voltava para o começo.
- Um item novo precisa entrar em uma classe de `CLASSES`, em `ui.js`. Teste:
  `TestEveryItemHasAClass`.

### A vida nas aldeias (eras-v1.2.0)
- **Cada morador tem um dia**: acorda, come, trabalha, resolve coisas, passeia, conversa
  e dorme em casa, cada um no seu horário. Na chuva procura abrigo. À noite todos dormem,
  menos a guarda, que faz a ronda com uma tocha. As crianças vão à escola e brincam.
- Os moradores **falam entre si** em balões que quem está perto ouve: o tempo, os
  negócios, o que os jogadores fizeram, quem cobra caro.
- **Bater à porta** (`E` ou clique na casa) diz onde a pessoa está ou que está dormindo.
- Nada disso é salvo: a agenda sai do relógio, do tempo e do que há na aldeia
  (`routine.go`, `chatter.go`).

### Prédios da aldeia (eras-v1.2.0)
- Seis, cada um quando o clã aprende o saber certo: **padaria**, **escola**, **mercado**,
  **taverna** (izakaya no Leste, bar nas eras modernas), **casa de banhos** e **teatro**
  (depois, cinema). Uma obra leva uns quatro dias, ou menos se alguém levar material, e
  esse material é pago. Quando fica pronta, chega gente nova para atender.
- Todos têm interior, horário e serventia: comprar e vender, aula e leitura, refeição que
  dura o dia, banho que devolve a energia e tira o frio, e uma peça que faz praticar valer
  em dobro.
- Ficam em volta do acampamento, longe do terreno dos jogadores e do que eles puseram no
  chão. Nos mundos que já existem, aparecem na primeira vez que o servidor abre.
- Quem conhece a **aldeia inteira** é o botão novo do quadro de pedidos: negócios, donos,
  preços e onde está cada pessoa. O mapa mostra um símbolo em cada negócio.

### Donos, preços e concorrência (eras-v1.2.0)
- Todo prédio tem **dono**: o clã, um morador ou um jogador (até três cada um). Dá para
  comprar, vender e pagar a obra de um novo. Os moradores também compram e vendem.
- O dono escolhe o preço, de 70% a 200% do justo, põe mercadoria sua no mercado e na
  padaria e recolhe o lucro do caixa.
- Os moradores vão aonde é mais barato e, se tudo está caro, ficam em casa. Acima de 115%,
  todo dia há uma chance de alguém abrir **um concorrente mais barato**, e ela cresce com o
  preço. Quem fica dias sem cliente fecha. Os moradores donos também mexem nos preços.
- Testes: `town_test.go` (rotina, obras, lojas, donos, concorrência e que não dá para
  fabricar dinheiro comprando e vendendo), `wake_test.go`, `TestVillageBuildingsMatch`.

### Sons com distância (eras-v1.2.0)
- **Tudo tem um lugar.** Alto ao lado, mais baixo no meio, quase nada longe e nada depois
  do alcance, que muda com o som: um passo vai a 7 tiles, um golpe a uns 16, um tiro a 53.
  De longe o som também fica abafado, e vem da esquerda ou da direita.
- **Golpes** de punho, clava e lâmina, mordidas e garras de cada fera, gritos de dor e
  quedas. Cada bicho tem voz própria, parado, atacando e ferido.
- **Trabalho e passos**: machado, picareta, enxada, martelo, bigorna, portas, máquinas,
  montarias e veículos, e um passo para cada chão. Os outros jogadores e os moradores
  também fazem barulho.
- **Ambiente**: vento, folhas, pássaros, corujas, grilos, cigarras, sapos, riacho, mar,
  chuva no telhado, trovão que demora a chegar, eco nas minas, e o fogo que estala.
- Dois volumes no menu do `Esc`, Sons e Ambiente. Sem arquivos de áudio: tudo é feito na
  hora, em `sound.js`. Os volumes de cada som (`LOUD`) saíram de medições. Teste do que o
  servidor avisa: `ears_test.go`.

### Andar em linha reta, sem tremer (eras-v1.2.1)
- O personagem trocava de ângulo várias vezes por segundo ao ir em diagonal até um clique.
  Só havia oito direções, e um destino a 30° virava um serrilhado de passos. Agora o
  cliente manda **a direção exata** (`vx`, `vy` na entrada, em milésimos da velocidade) e o
  servidor a limita à velocidade normal (`Input.heading`). As teclas seguem com oito.
- `follow` vai reto até o ponto mais distante do caminho que estiver à vista, e
  `straightTo` nem procura caminho quando não há nada na frente.
- **O desenho só vira quando a pessoa vira** (`turnTo`): vale a média dos últimos passos,
  uma virada pequena precisa durar um pouco, e uma grande aparece na hora. Serve para
  pessoas, montarias, animais e feras. Os últimos pixels até o lugar não viram ninguém.
- Medido em campo aberto, viradas a mais em 22 trajetos: a pé, de 62 para 0; a cavalo, de
  102 para 0. Em terreno real, a cavalo, de 114 para 1.

### Pedras não param quem vai montado (eras-v1.2.1)
- A pé, as pedras e as rochas com minério continuam no caminho. A cavalo, de bicicleta,
  carroça, trator, carro ou jipe lunar, passa-se por cima, e o desenho sobe junto
  (`rideOver`, `overRocks`). Árvores, paredes e água param como antes, e as paredes das
  minas também: elas são feitas de rocha.
- Quem desce em cima de uma pedra fica em pé ao lado dela (`stepOff`).
- Montado, clicar numa pedra é seguir viagem. Para quebrar uma que está perto, segura-se
  o botão, como já era com trilhos e estradas.
- Testes: `rocks_test.go`.

### Versão à vista (eras-v1.2.1)
- A tela inicial e o menu do `Esc` mostram a versão, e o servidor a escreve no terminal ao
  abrir. Se a página e o servidor forem de versões diferentes, o menu avisa e diz o que
  fazer.
- Ao lançar uma versão nova, mudar `Version` em `internal/game/version.go` e `VERSION` em
  `web/js/ui.js`. `TestVersionIsTheSame` reclama se faltar um dos dois.
- Corrigido: em telas com zoom de 1,5, quem abria o menu sumia em vez de ficar transparente.

### Bichinhos que não atrapalham (eras-v1.2.2)
- Quem anda com um cachorro ou um gato clicava no chão e acertava o bichinho: em vez de
  andar, parava para fazer carinho. Agora **o clique passa por ele** quando está
  acompanhando alguém (`along`), o seu e o dos outros. Carinho é com `E` ou `P`; com o
  bichinho que ficou em casa, clicar continua valendo.
- Pedras, árvores e arbustos não param mais os bichinhos (`petStops`), e eles pulam as
  pedras. Paredes, cercas e água param como antes. Eles não se deitam dentro de uma árvore:
  escolhem outro lado do dono (`petPlace`).
- O aviso de fera (`!`) não deixa mais o cachorro para trás quando o dono está indo embora.
- Medido entre fileiras de árvores e pedras: ficava até 8,6 passos para trás e era
  teletransportado; agora no máximo 2,7, sem saltos. Teste: `TestPetsGoThroughTheWoods`.
