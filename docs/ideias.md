# Ideias & Melhorias — MythAndCraft

Backlog de ideias acumuladas durante o desenvolvimento (M0–M25). O roadmap
de design original está **completo**; tudo aqui é **extensão, polish ou dívida
técnica**, não escopo original. Organizado por categoria + prioridade sugerida.

> Convenção do projeto mantida em qualquer ideia: **Thin Client / Smart Server**
> (backend Go autoritativo, front vanilla JS **zero-dep, sem build step**) e
> **IDs de wire append-only** (tiles/itens/mobs/recipes nunca renumeram).

---

## 🔴 Prioridade alta — Produção / Segurança

Riscos conhecidos desde o M13 (auth). Bloqueiam um deploy público real.

- **TLS / WSS**: hoje a senha trafega em claro (HTTP/WS). Produção exige
  HTTPS + `wss://`. Pôr atrás de um reverse proxy (Caddy/nginx) ou usar
  `http.ServeTLS`. O cliente já deve detectar `https:` e usar `wss:`.
- **Rate-limit em `/api/login` e `/api/register`**: sem isso, brute-force de
  senha é trivial. Limiter por IP (token bucket em memória) + talvez atraso
  progressivo.
- **Rate-limit / anti-flood no chat (M25)**: hoje só clampa tamanho. Adicionar
  cooldown por jogador (ex.: 1 msg / 500ms) + limite de mensagens por janela.
- **Expiração + persistência de token de sessão**: tokens hoje são memória-only
  e não expiram. Persistir + TTL.
- **Validação de origem do WebSocket**: `CheckOrigin` hoje retorna `true`
  (qualquer origem). Restringir em produção.

---

## 🟡 Prioridade média — Extensões de gameplay

Recursos novos que aprofundam os sistemas existentes.

### Quests (gancho já pronto no M22)
- `NPC.Dialogue` já é estrutura — estender p/ **diálogo ramificado por estado
  de quest**. Ex.: Prefeita Ovis dá uma quest "colha 10 trigos" → recompensa
  moeda/item. Precisa: estado de quest por jogador (persistido), tipos de
  objetivo (coletar/matar/visitar), UI de quest log.
- Quests diárias geradas (mata N mobs de bioma X) — sinergia com dia/noite.

### Tier ferro (e além) de ferramentas
- M23 deixou `toolSpecs` pronto p/ append. Falta a **cadeia de minério**:
  `TileIronOre` (gerar em quarry/cave fundo), `ItemIronOre`, **fornalha**
  (tile + `interact` p/ fundir minério→`ItemIronIngot`), recipes de ferramentas
  de ferro (MineMul/durabilidade maiores). Mesmo padrão de tile autorado +
  interact dos prédios da cidade.
- Tiers acima: ouro/diamante. Mesma mecânica, só append.

### Mais culturas + animais
- M18/M19 são extensíveis por tabela. Adicionar: cenoura/abóbora (tempos e
  preços diferentes), ovelha (lã)/porco. Sazonalidade (acoplar ao dia/noite ou
  a um futuro sistema de estações).
- **Regar plantação**: balde + água acelera crescimento (mecânica Stardew).
- **Fertilizante** craftável de esterco animal.

### Combate / mobs
- **Chefes de bioma** (além do ogro): yeti-rei na neve, lich no pântano, com
  loot raro.
- **Drops melhores + tabela de raridade** (hoje 100% drop fixo).
- **Mobs noturnos** dedicados (já há boost de spawn à noite no M25 — adicionar
  tipos que SÓ aparecem à noite, ex.: zumbi/fantasma fora do pântano).
- **Flechas/arco** p/ o jogador (projétil já existe p/ mobs ranged — reusar).

### Mundo
- **Castelo no pântano** (estrutura autorada grande, como a cidade) com vampiro
  chefe — o roadmap citava "Pântano/Castelo".
- **Masmorras / cavernas com saída** (portais entre regiões).
- **Estações do ano** sobre o ciclo dia/noite.
- **Clima** (chuva acelera plantação, neve no inverno).

---

## 🟢 Prioridade baixa — Polish & UX

### Apresentação (M24 ficou parcial)
- **PNG sprites / tilesets reais**: a maior lacuna visual. Bloqueado por falta
  de fonte de arte. Caminho zero-dep: PNGs commitados em `web/assets/`, carregar
  via `Image()` + `drawImage` (sem build step). Atlas único minimiza requests.
- **Música de fundo** (faixa em loop por bioma/hora). WebAudio ou `<audio>`.
- **Animações de sprite** (andar/atacar) — frames no atlas.
- **Partículas** (poeira ao minerar, fagulhas no combate, folhas).

### Interface
- **Craft bar quebra/wrap**: com 13 recipes os rótulos truncam fora da tela.
  Quebrar em 2 linhas ou virar um painel de craft com scroll (tecla dedicada).
- **Barra de durabilidade ao vivo** nas ferramentas (hoje só avisa ao quebrar).
  Mandar `ToolWear` no inventário e desenhar uma barrinha no slot.
- **Tooltips** nos itens do inventário (nome, valor de venda, uso).
- **Minimapa** (biomas + posição) — `BiomeAt` já é função pura exposta.
- **Indicador de hora/relógio** na HUD (sol/lua) — `TimeOfDay` já chega ao
  cliente.
- **Marcadores de objetivo** (seta apontando p/ sua casa/fazenda).
- **Rebind de teclas** + tela de config.

### Qualidade de vida
- **Stack split / mover itens** melhor no baú.
- **Ordenar inventário**.
- **Atalho "vender tudo"** no mercado.
- **Confirmar** ações caras (comprar carro $600).

---

## 🔧 Dívida técnica

- **Durabilidade é session-only** (M23): `ToolWear` reseta no relogin (repara
  de graça). Persistir junto do inventário (mudar formato do blob JSON ou
  coluna separada).
- **Mount state session-only** (M21): aceitável, mas poderia persistir.
- **`processPickups` é O(players × ground)** (nota desde o início): ok p/ ~20
  players, revisitar se escalar. Idem broadcasts O(n).
- **`mobRNG` é global semeado por tempo** → testes de spawn já foram flaky uma
  vez (M11/M20). Considerar RNG injetável por World p/ testes determinísticos.
- **Craft bar / hotbar keybinds**: o dispatch de teclado é uma cadeia flat que
  já causou colisão (b/m vs craft no M22). Refatorar p/ um mapa de bindings
  único + checagem de colisão.
- **Verificação browser sofre overshoot de movimento** no harness playwright
  (latência mantém tecla ativa) — usar timing in-page + blur. Documentado.
- **Sem testes de cliente** (JS): toda a lógica de render/predição não tem
  cobertura automatizada. Só `node --check` (sintaxe) + screenshots manuais.

---

## 💡 Ideias maiores / especulativas

- **Guildas / grupos** de jogadores (chat de grupo, fazenda compartilhada).
- **Comércio entre jogadores** (trade direto, não só mercado NPC).
- **Leaderboard** (riqueza, nível, mobs mortos).
- **Eventos de servidor** (invasão de mobs à meia-noite, mercado com promoção).
- **Construção avançada** (múltiplos tiles de parede formam "estruturas"
  reconhecidas; teto/iluminação).
- **Pets que seguem** o jogador (M19 já tem entidade Animal — adicionar follow
  AI + buff).
- **Modo PvP** opcional em zonas wild.

---

## Padrões reutilizáveis (p/ quem for implementar)

Atalhos que o codebase já estabeleceu — reusar baixa o custo de cada feature:

- **Entidade nova** = struct + `map[id]*T` + `nextID` + `tickT` + `visibleT`
  (culling por chunk) + `AddT` (restore no boot). Ver `Animal` (M19).
- **Estado temporizado persistido** = guardar timestamp, derivar estágio do
  `elapsed` (não tick-count) → progride offline. Ver crops (M18), animais (M19).
- **Tempo/relógio global** = derivar de `tickCount` (zero estado). Ver
  `TimeOfDay` (M25).
- **Estado efêmero + item persistido** = sem migration. Ver mount (M21).
- **Persistência por entidade** = snapshot + canal + buffer + flush em lote
  (upsert+delete) no `Persister`. Ver containers/crops/animals.
- **Prédio/fixture da cidade** = `authorTile` (override pré-geração) + lista de
  coords + `nearTile` p/ proximidade + `interact`. Ver mercado/hospital.
- **Item comprável** = entrada em `buyPrices`. **Vendável** = `sellPrices`.
- **Notice leve ao cliente** = `SysMsg{Text}` (M23) → `log()`.
- **Ação client→server sem args** = comando + `TypeX` (ex.: mount, claim).
- **Sempre sanitizar input de texto server-side** (chat) — cliente não confiável.
