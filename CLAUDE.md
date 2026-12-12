# Disneyland — guia para o assistente

O plano da viagem à Disneyland Paris (**10–13 de dezembro de 2026**, quinta
a domingo; Hotel Cheyenne; com a filha de 3 anos e meio, fã de Frozen e
princesas) numa app, em vez de PDF ou notas. É para duas pessoas: o Diogo e
a Margarida. Vão com **meia pensão** e três refeições marcadas (qui 19:00
Agrabah Café e sex 19:00 Captain Jack's, no Disneyland Park; sáb 12:30
Bistrot Chez Rémy, no Adventure World): o plano desenha-se à volta delas —
ver o cabeçalho de `db/plano-inicial.sql`. **Sem build, sem npm.** Site estático (GitHub Pages, a partir de
`main`), PWA. Dados e login em **Supabase**: o **mesmo projeto** das outras
apps (`gjweqwfbnkgnibhajldc`), no schema próprio `disney`.

O repositório é **público**: nunca pôr emails nem segredos nos ficheiros. A
anon key em `app.js` é pública de propósito (tal como nas outras apps).

## Estrutura
- `index.html` — só markup: splash, login (`page-login`, `page-nova-pass`,
  `page-sem-acesso`), e a app com 6 separadores na barra (`s-plano` 🎯 Plano,
  `s-atr` Atrações, `s-mapa` Mapa, `s-prox` Próximos, `s-comer` Comer, `s-mais`
  Mais; e `s-avisos` Avisos, sem botão desde o build 28) e a folha
  `#folha` (ver atração; ver e editar um item do plano, já sem uso).
- **Desde o build 21 a app é mais simples**: o Plano (Agora/Agenda/Mapa), o Ao
  vivo e o botão ✨ IA saíram da navegação, a pedido ("o plano não
  interessa"). O código deles continua em `app.js` (e a tabela `plano`
  continua a ser onde se grava o "✓ já fizemos"), mas não se mostra; os
  endereços antigos dos push (`#dia-…`) abrem o 🎯 Plano (até ao build 27, os
  Avisos) e `#vivo` as Atrações. O 🎯 Plano do build 28 é outra coisa: os
  objetivos do dia (ver "Os separadores").
  As secções abaixo sobre o Plano, o Agora, o Ao vivo e a IA descrevem esse
  código adormecido.
- `app.js` — toda a lógica, funções globais (não é módulo). Secções (`grep`
  pelo título): CONFIG · UTILITÁRIOS · SESSÃO SUPABASE · AUTH · DADOS ·
  AO VIVO · METEOROLOGIA · NAVEGAÇÃO · ECRÃ DO PLANO · MAPA DO PLANO ·
  AGORA (o percurso) · POR ONDE PASSARAM (o rasto) · ECRÃ AO VIVO · ECRÃ ATRAÇÕES
  (com o mapa do separador 🗺️) · OBJETIVOS DO DIA · ECRÃ PRÓXIMOS · ECRÃ COMER · ECRÃ AVISOS · ECRÃ MAIS · FOLHA DO ITEM
  (ver · editar · não fizemos) · ASSISTENTE IA · ONDE ENCAIXAR (IA) ·
  NOTIFICAÇÕES PUSH · ARRANQUE.
- `descricoes.js` — a descrição de cada atração e espetáculo (`DESC`, pelo id
  da api.themeparks.wiki), as terras (`TERRAS`) e as etiquetas (`GENEROS`);
  carrega antes de `app.js`. Ver "Fotos e descrições".
- `style.css` — todo o CSS (paleta noite/violeta/dourado, `--noite`, `--ouro`…).
- `sw.js` — service worker: rede primeiro para html/js/css, cache para o
  resto (e para `vendor/`); os mosaicos do mapa numa cache à parte
  (`disneyland-mapa`, até 800) e as fotos das atrações noutra
  (`disneyland-fotos`, até 400); recebe os push e abre a app no sítio do aviso.
- `vendor/leaflet/` — Leaflet 1.9.4 (BSD-2), copiado tal e qual; só se
  carrega quando se abre um mapa.
- `db/disney.sql` — schema, funções, RLS (idempotente).
- `db/plano-inicial.sql` — a proposta de plano (só insere com o plano vazio).
- `db/vigia-cron.sql` — o pg_cron que chama a vigia de 5 em 5 minutos.
- `supabase/functions/disney-vigia/index.ts` — a Edge Function "vigia".
- `supabase/functions/disney-ia/` — a Edge Function da IA (`index.ts` +
  `deno.json` com o SDK da Anthropic e o zod).
- `db/ia_uso.sql` — a `disney-ia` no catálogo do registo central de IA.

## Login
Como na Garrafeira/SplitBill: **Entrar com Google** (`/auth/v1/authorize?
provider=google`, volta com a sessão no `#`, que `sbTratarHashAuth` apanha)
ou email + password. O Diogo e a Margarida só têm conta Google. O endereço
do GitHub Pages tem de estar em Supabase › Authentication › URL
Configuration › Redirect URLs, senão o Google devolve para o Site URL.

## Dados
- `disney.allowed_users` (quem entra) e `disney.config` (`admin_email`).
  Semeados a partir de `planoferias.members`. O admin dá e tira acesso na
  app (Mais › Quem tem acesso → `acesso_adicionar`/`acesso_retirar`).
- `disney.plano` — um item por linha: `dia`, `hora` (hora LOCAL), `fuso`
  (`Europe/Paris` ou `Europe/Lisbon`: o 1.º dia começa em Lisboa), `tipo`,
  `parque` (`dlp`/`daw`/`hotel`/`aeroporto`), `entidade_id` (id da
  api.themeparks.wiki: é o que dá o estado ao vivo e os avisos),
  `lembrar_min` (lembrete push X min antes), `feito` e `feito_em` (quando
  se marcou À MÃO; nulo ao desmarcar), `nao_feito` ("não fizemos").
  `lat`/`lng`: o sítio no mapa quando escolhido à mão (senão vem da
  atração ligada). `objetivo`: é um 🎯 objetivo do dia (ver "Objetivos do
  dia"; desde o build 25).
- **Feito pela hora** (não se grava): `estadoDe(it)` em DADOS dá `nao` (disseram
  "não fizemos") › `feito` (marcado à mão) › `passou` / `agora` / `futuro`
  (pela hora de Paris; o fim é o `fim`, senão o início do item seguinte, até
  `DUR[tipo]`). `eFeito` = feito ou passou; `ePorFazer` = agora ou futuro: é o
  que a vigia, o mapa, os avisos e as pastilhas usam. O ✓ do cartão
  (`toqueCheck`) marca à mão o que ainda não passou; num item que passou abre
  "Não fizemos". A `disney-ia` tem a mesma regra (`feitoEf`, meia hora depois
  de começar).
- Itens de atração/espetáculo/personagem sem `entidade_id` têm a pastilha
  "🔗 por ligar"; a folha do item sugere a ligação (`sugerirEntidade`, pelo
  nome no `/live`) ou deixa escolher na lista (`ligarEntidade`). As sugestões
  de almoço (Pizzeria Bella Notte, Stark Factory…) ficam sem ligar de propósito.
- `disney.avisos` — histórico do que a vigia mandou; `chave` UNIQUE impede
  o mesmo aviso duas vezes.
- `disney.estado` — memória da vigia (`vigia`) e a última volta (`ultima`).
- `disney.esperas` — a espera de cada atração a funcionar, gravada pela vigia
  (no máximo de 4 em 4 min, desde 8/12). Sem policies: a app só lê as médias
  por meia hora com `esperas_tipicas()` (só para quem está em `allowed_users`).
- `disney.favoritas` — as atrações/espetáculos marcados com ★ no separador
  Atrações (`entidade_id` PK, `nome`; os mesmos nos dois telemóveis). A app
  guarda também em `dl_favs`; o que não gravou (sem rede, ou sem a tabela)
  fica em `dl_favs_pend` e grava-se no `carregarFavoritas` seguinte.
- `disney.push_subscriptions` — só pelas funções `push_registar`/
  `push_retirar`/`push_estado` e pela Edge Function (sem policies).
- REST sempre com `Accept-Profile`/`Content-Profile: disney` (o schema tem
  de estar em Settings › API › Exposed schemas).

## Fontes externas
- **O que a fonte deixa de dar** (desde o build 29; pedido: "porque é que não
  encontro o Let's Save Christmas com a Minnie?"): as Atrações, o Mapa, os
  Próximos, a lista dos objetivos e a folha só conheciam o `/live`; o que lá
  não vinha num dia sumia de todo o lado (e tocar no objetivo não abria nada),
  mesmo com sessões no horário publicado. O `indexarLive` junta agora ao `ENT`
  o que o `/schedule` dele (`HORAS`) diz que tem sessões ou abre hoje, com o
  nome do catálogo `CAT` (`dl_cat`: o que o `/live` já deu neste telemóvel) ou
  de um item do plano: `semLive` (sem estado nem fila; "só no horário
  publicado" na linha, "sem dados" numa atração, e na folha "Hoje não vem no
  «ao vivo» da fonte"). O `carregarHoras` busca também os do `CAT`. As listas
  saem de `[...ENT.values()]` (não do `LIVE`). O `indexarLive()` de arranque
  está depois do `let HORAS` (antes dava erro). Não se confirmou se, a 12/12,
  a fonte o tinha mesmo tirado do `/live` (não havia acesso à fonte na sessão).
- **As pesquisas** (Atrações e "＋ Objetivos") ignoram acentos, apóstrofos e
  pontuação (`nomeNorm`): o iPhone escreve "Let’s" e a fonte tanto tem
  "Let's" como "Let’s".
- **api.themeparks.wiki** (não oficial; lê a app da Disney): `/live`
  (estado, espera, sessões de HOJE) e `/schedule` (horários dos parques e
  Extra Magic Time). Disneyland Park `dae968d5-…`, Disney Adventure World
  (antigo Walt Disney Studios) `ca888437-…`. No `/live` as sessões dos
  espetáculos são só as de hoje; o `/entity/{id}/schedule` de cada atração ou
  espetáculo traz ~30 dias (espetáculos: `INFO` "Performance Time", uma por
  sessão; atrações e restaurantes: `OPERATING` com abertura e fecho). A app
  guarda esses horários em `dl_horas` (`carregarHoras`: os ids do plano e as
  atrações dos dois parques, só os dias da viagem e o de hoje, de 6 em 6 h).
- **api.open-meteo.com** — previsão hora a hora para Marne-la-Vallée.
- A app lê as duas diretamente (CORS aberto); a vigia também.

## A vigia (`disney-vigia`)
`verify_jwt` ligado. Ações: `chave` (VAPID pública), `vigiar` (cron com a
service role, ou "Verificar agora" na app), `teste` (push só para quem pede).
Compara com o que viu da última vez e avisa: horário de parque mudou;
atração do plano parada ≥10 min (só se o item ainda está por fazer) e quando
volta — **fechada desde antes de o parque abrir hoje não é uma paragem, ainda
não abriu**: só avisa ("ainda não abriu", e "já abriu" quando abrir) 10 min
depois da hora a que ELA abre (o `/schedule` dela, lido uma vez por dia em
`estado.horas_atr`; senão a abertura normal do parque, nunca o Extra Magic
Time), e nunca depois da hora a que ela fecha (10/12/2026: o "it's a small
world" e o Autopia "fechados desde as 22:05" às 8:10, no Extra Magic Time, uma
hora antes de abrirem); em obras; sessões de um espetáculo do plano mudaram ou sumiram;
chuva nas próximas 3 h; resumo às 7h e na véspera às 20:30; lembretes. Com
cada resumo (uma vez), o aviso `acertar`: as horas do plano desse dia que não
batem com o `/schedule` de cada atração/espetáculo (de manhã, só as que ainda
vêm). `{ acao: "acertar", dia }` devolve só essa lista, sem avisar (testes). A
primeira volta só aprende (não avisa "mudou"). Os itens descartados (`nao_feito`)
ficam de fora, como os feitos à mão (`fora`): sem lembretes nem avisos.
**Desde o build 21** só vê as marcações (ver "Os separadores"): o que está
acima sobre os itens do plano fica desligado (`AVISOS_DO_PLANO`). Secrets VAPID partilhados com
as outras apps. Publicar: `supabase functions deploy disney-vigia` (ou pelo
MCP do Supabase).

O cron corre de 8 a 14 de dezembro; depois da viagem:
`SELECT cron.unschedule('disney-vigia');`.

## A IA (`disney-ia`)
Botão ✨ IA no topo → folha "Rever o plano": escreve-se ou dita-se o que se
passa ("vou agora ao…", "estamos atrasados", uma ideia) e a função propõe
AJUSTES ao plano desse dia (mover, tirar, trocar, acrescentar). Nada muda
sozinho: a app grava só as propostas aceites (o motivo fica na nota, com ✨).
- Nos Avisos, os que pedem revisão (atração parada/em obras/voltou,
  espetáculo mudado, chuva, horário; só do dia de hoje em diante) trazem o
  botão "✨ Rever o plano com a IA" (`iaDoAviso`): abre a folha já preenchida
  com o aviso e o dia certo. É só sugestão: nada de IA automática, a chamada
  (e o custo) só acontece em "Pedir propostas".
- A função monta o contexto com dados frescos: o plano do dia (BD), o ao vivo
  e os horários (api.themeparks.wiki) e a chuva (open-meteo). A app manda o
  texto, o dia, a posição (só se for hoje e o GPS já estiver autorizado), os
  sítios no mapa (`posDe`, `LOCS.m`, `SITIOS`) e `CRIANCA`/`FROZEN`/`PRINCESAS`.
- A resposta mostra-se como **o dia como fica** (`iaComoFicaHtml`: a lista do que
  vem com as propostas aplicadas — novo / era HH:MM / sai) e UM botão "✓ Usar
  este plano" (grava todas e fecha); "Escolher só algumas mudanças" abre as
  propostas uma a uma (Aceitar/Ignorar).
- Valida tudo antes de devolver: não mexe nos fixos (voos, ir e vir de Orly,
  malas, check-in/out, dia em Lisboa, as três refeições marcadas), não põe
  nada em cima deles nem no passado, e só acrescenta atrações dos candidatos
  (as de `CRIANCA`) e espetáculos.
- **Onde encaixar** (`modo: "encaixar"`): na folha de uma atração ou
  espetáculo, em "Adicionar ao plano", o botão "✨ Onde encaixar?"
  (`encPedir`, secção ONDE ENCAIXAR (IA) de `app.js`; só enquanto há dias da
  viagem à frente e só quando se toca). A função vê os dias que faltam: a
  janela livre de cada um (`janelaLivre`: depois de chegar/check-in, antes das
  malas/Orly, dentro do horário do parque, com o Extra Magic Time), o horário
  da atração ou as sessões, as esperas habituais por meia hora
  (`disney.esperas`), a chuva e o plano com os minutos a pé até lá. Devolve
  até 3 opções (dia + hora + motivo), cada uma com até 3 `ajustes` (mexer
  ≤30 min em itens não fixos desse dia para caber). Valida: dentro da janela,
  com a atração aberta, espetáculos só às sessões (acerta até 10 min), nada
  em cima de um fixo nem à mesma hora de outro item por fazer. "＋ Pôr aqui"
  (`encPor`) grava os ajustes e o item novo (nota "✨ motivo").
- **Não fizemos** (`abrirNaoFeito`): num item que passou (ou na folha, "✗ Não
  fizemos"), uma nota opcional (o porquê, à frente da nota do item) e três
  saídas: "✨ Encaixar noutra altura" (atração/espetáculo ligado: o encaixar
  com `item` = esse id e o porquê no `pedido`; "↪ Passar para aqui" MOVE o
  item em vez de criar outro), a folha Rever com o texto preenchido (o resto)
  ou "🗑️ Descartar" (fica no plano riscado, `nao_feito`, com a nota). Mudar a
  hora (à mão, pela IA ou pelo encaixar) tira o `nao_feito`. A função vê
  `nao_feito` no contexto e pode propor passá-lo para mais tarde.
- Dois motores à escolha (na folha ou em Mais; `dl_ia_motor`): Gemini Flash
  (`GEMINI_API_KEY`; mesma escolha de modelo do PlanoFerias) ou Claude Haiku
  (`ANTHROPIC_API_KEY`; structured outputs). Secrets partilhados.
- Registo do gasto: cada pedido (ok ou erro) vai para `ia_uso.registos` (app
  `disney`, funcao `disney-ia`, funcionalidade `rever` ou `encaixar`; o painel
  é o AI-API-Control). Nunca guarda o texto do pedido. Sem limite de uso.
- `verify_jwt` ligado; só entra quem está em `allowed_users`. A service role
  também entra (testes via `pg_net`, `quem` fica nulo); com `so_contexto: true`
  devolve só o contexto, sem chamar a IA nem registar.
- Publicar: `supabase functions deploy disney-ia` (ou pelo MCP do Supabase,
  com `index.ts` e `deno.json`).

## Agora (o percurso)
O separador Plano tem três vistas (🧭 Agora | 🗓️ Agenda | 🗺️ Mapa, guardada em
`dl_vista`; a Agora é a de arranque desde o build 13). A **Agora** (`renderAgora`,
secção AGORA de `app.js`) é para quem está no parque e se perde: só hoje e só o
que falta (`agoraDoDia`: o item a decorrer, os que vêm, os sem hora em "Se der
tempo"). Em cima, "▶ Agora" (✓ Já fizemos / ✗ Saltar); depois o cartão grande
"A seguir" com a hora, o sítio (`ondeAg`: só nomes próprios, ou o parque quando
muda), "🚶 Saiam às HH:MM · N min a pé" (contado do sítio do item a decorrer,
senão do GPS, senão do último sítio; 3 min de folga) e o botão verde do Google
Maps. O mapa (`AG`, uma instância só) mostra o ponto azul (watchPosition só com
a vista à frente; liga sozinho se a localização já foi autorizada, senão
"📍 Mostrar onde estou"), ▶/1/2/3… (os números da lista "Depois"), a linha
cheia azul de onde estão até ao destino e o resto tracejado. No fim do dia, o
caminho para o hotel e o 1.º item de amanhã. "✗ Saltar" (`agSaltar`) grava o
`nao_feito` (desfaz-se na folha do item). Na Agenda de hoje, o que já passou
(3 ou mais) fica fechado em "✓ N já passaram".

## Por onde passaram (o rasto)
Uma web app no iPhone só tem GPS com a app aberta à frente (nada em segundo
plano). Cada posição que a app já tem (o ponto azul do Agora e do mapa, o Ao
vivo) e uma a cada ~2,5 min com a app aberta (`rastoAmostra`, só se a
localização já está autorizada) vão para `dl_rasto`, **só nesse telemóvel**
(dias da viagem; Mais › "📍 Por onde passámos" mostra quantas e apaga).
`perguntasRasto` cruza o rasto com os sítios (`posEnt`, `SITIOS`) e as horas e
PERGUNTA no topo do Agora (`rastoCartao`, uma de cada vez; nunca marca sozinha):
espetáculo com sessão quando estavam a ≤70 m (≤110 m nos `SITIOS`, aproximados)
→ "Viram …?"; atração com 2+ posições seguidas a ≤45 m e ≥5 min (depois de
saírem) → "Andaram?"; item do plano (atração/espetáculo/personagem) que
"passou" mas à hora dele estavam a >150 m → "Fizeram …?". Não pergunta o que
o plano já diz nem o que já está marcado. "Sim" (`rastoFeito`): o item de hoje
dessa entidade fica feito a essa hora (muda-lhe a hora), ou junta-se um já
feito; "Não fizemos" grava o `nao_feito`; as respostas ficam em `dl_rasto_resp`.

## O mapa
O mapa é Leaflet com os mosaicos do OpenStreetMap (`tile.openstreetmap.org`,
com `crossOrigin` para a cache do SW). O sítio de cada item, por ordem:
`lat`/`lng` do item → `SITIOS` (palcos e sítios de espetáculos postos à
mão, em CONFIG: são aproximados) → `location` da atração/restaurante em
`/children` da api.themeparks.wiki (guardado uma semana em `dl_locs`; o
ponto genérico 48.86872, 2.781826 ignora-se) → o hotel. Os itens `reserva`
(fila virtual na app oficial) não vão ao mapa. Os marcadores juntam-se
quando ficariam a menos de 30 px ao zoom atual e separam-se ao aproximar.
Na folha do item há um mapa pequeno (só a ver; em ✏️ Editar, para
escolher/acertar o sítio). O `SITIOS` também tem o Videopolis (Let's Sing).
**Ir a pé**: `gmapsAPe(p)`/`btnGmaps(p)` abrem o Google Maps com o caminho a
pé até ao sítio (`/maps/dir/?api=1&destination=lat,lng&travelmode=walking`):
na folha do item, na folha da atração e no balão do mapa.

## A folha do item
Tocar num item abre-o em modo de consulta (`verItem`): quando e onde, o
estado, a nota, a atração ligada (espera agora e a habitual, sessões,
horário), o mapa e "🚶 Ir a pé", e os botões ✓ Já fizemos / ✗ Não fizemos
(ou ✨ Voltar a encaixar / ✓ Afinal fizemos) e ✏️ Editar (`editarItem`, o
formulário; Cancelar volta à consulta). Um item novo vai direto ao formulário.

## Horários e distâncias
- O cartão do Plano é curto de propósito (`cartaoItem`): a nota numa só linha
  (escondida quando feito), "▶ agora" no item que está a decorrer, "✗ não
  fizemos" riscado, o parque só quando muda em relação ao item de
  antes, o lembrete como "🔔 N min" e, nas atrações, UMA pastilha de estado
  (`pillsVivo`: 🚧 em obras › 🟠 parada › ⚪ fechada › "🟢 N min de fila agora"
  › "⏱ ~N min de fila", a habitual). As notas do plano são curtas: o detalhe
  vai para a folha da atração.
- Os espetáculos do plano têm uma linha pequena com as sessões desse dia
  (`horariosItem`; no máximo 5, à volta da do plano, que vai a negrito; hoje,
  as que passaram riscadas; hoje manda o `/live` se já as tiver). Nas atrações
  a linha só aparece quando há problema. Fica a laranja com ⚠️ quando a hora
  do plano não bate (não há sessão a essa hora, ainda não abriu, já fechou),
  com um botão para acertar num toque (`acertarHora`: a sessão mais perto, ou
  a hora a que abre; nada muda sem esse toque). O aviso `acertar` da vigia
  traz o botão "📅 Acertar no plano", que abre esse dia.
- No Ao vivo, cada linha tem os minutos e metros a pé (`aPeTxt`: 1,3 × a
  linha reta, ~4 km/h, como no mapa) desde onde estão (GPS, se já autorizado
  e a menos de 2,5 km da entrada) ou desde a entrada do parque
  (`PARQUES[c].ent`); o botão "📍 Usar onde estou" pede o GPS. Atrações: até
  que horas abre/fecha hoje. Espetáculos: a próxima sessão ("daqui a N min")
  e as seguintes. Ordem: espera/próximos ou "Perto" (`dl_vivo_ord`).

## Os separadores (desde o build 21)
- **🎯 Plano** (desde o build 28, o primeiro da barra; `renderPlano`/
  `planoLista`, na secção OBJETIVOS DO DIA): pedido "retirar o menu de avisos e
  transpor a parte dos Objetivos para um novo separador chamado Plano". Em cima
  de onde se contam os minutos a pé (`#pl-ref`) e o "a fazer agora"
  (`atrAquiHtml`); depois o cartão dos 🎯 objetivos (`objCartaoHtml`), sempre
  aberto. Sem viagem pela frente: "A viagem acabou".
- **Os Avisos** (desde o build 28) já não estão na barra: abrem-se em Mais ›
  Notificações › "🔔 Avisos que chegaram" (com quantos há novos) e pelos push
  (`#avisos`); com eles à frente acende-se o Mais, e "‹ Mais" volta. As
  notificações ligam-se só em Mais. Não há bolinha vermelha (`pintarBadge` não
  faz nada sem o `#nav-badge`).
- **🎠 Atrações**: a lista, como está descrita em "Esperas e
  atrações" abaixo, mas só em lista (sem ☰/🗺️) e sem o cartão "★ A seguir
  nas favoritas" (o papel dele é agora o dos Próximos).
- **🗺️ Mapa** (`renderMapa`, na secção ECRÃ ATRAÇÕES, "o mapa"): só o mapa, a
  ecrã inteiro (`mapaAltura`: o que sobra entre o cabeçalho e a barra; com
  `body.em-mapa` a página não rola). `atrDados({ mapa: true })`: tudo, sem os
  filtros da lista, menos as **de adultos** (`deAdultos`: a altura mínima é
  maior do que ela mede, ou ≥ 1 m (`ALTURA_ADULTOS`) se não disseram), a não
  ser favoritas, feitas ou a aberta pelo "🗺️ No mapa" (`AM.ver`). Anel
  **dourado** = favorita por fazer; anel **verde** = já fizemos (com a ★ se
  era favorita); as outras são um **ponto cinzento** discreto (`.amk.disc`;
  só o nome de perto). Os de cor juntam-se entre si (<32 px) e os cinzentos
  entre si (<14 px). Legenda por cima do mapa.
- **⏰ Próximos** (`renderProximos`, secção ECRÃ PRÓXIMOS): só o que tem hora
  marcada (espetáculos, desfiles, encontros: os SHOW, sem os "Reserved…", e
  atrações só se o `/live` lhes der sessões), dos dois parques, pela ordem da
  próxima sessão (uma que começou há ≤5 min ainda conta), em blocos por hora.
  Cada linha: a hora, quanto falta, o parque se não é aquele onde estão, os
  minutos e metros a pé desde onde estão (`atrRef`) com "saiam às HH:MM" (5
  min de folga, nos 45 min antes) / "🏃 saiam já" / "já não chegam a tempo",
  e as sessões seguintes. Filtros Todos · ★ Favoritas · 👧 Para ela. Hoje
  acabado, os de amanhã (do `/schedule` de cada espetáculo: `carregarHoras`
  busca agora também os SHOW).
- **Avisos** (fora da barra desde o build 28) sem os botões "✨ Rever o plano com a IA" e "📅 Acertar no
  plano"; **Mais** sem o cartão da IA. A folha da atração sem "Adicionar ao
  plano"/"Onde encaixar" (fica o ✓ Já fizemos, o ▶ a fazer agora, ir a pé e
  🗺️ No mapa, que abre o separador Mapa nela).
- **🔔 Marcações** (secção "Marcações", antes de ECRÃ AVISOS): os encontros
  com personagens (e afins) com hora dada pela app oficial. São itens de
  `disney.plano` com `tipo` `personagem` (ou `reserva`, os antigos "📲
  Reservar…") e `lembrar_min` (`eMarcacao`; sem `nao_feito`). O cartão em cima
  dos Próximos (`marcHtml`) lista as que faltam (`marcacoesProx`), com a pé /
  "saiam às"; "＋ Marcação" ou, na folha da atração, "🔔 Temos marcação a uma
  hora" abrem `abrirMarcacao` (o quê — liga-se à entidade pelo nome exato —,
  dia, hora, avisar 5/10/15/30 min antes ou na hora); `marcGuardar` grava
  (POST/PATCH em `plano`), `marcApagar` apaga. A folha da atração mostra as
  marcações dela ("🔔 Marcação: hoje às HH:MM").
- **A vigia, desde o build 21**, só olha para as marcações (`eMarcacao`): os
  lembretes delas (`#prox`), e no resumo das 7h/20:30 a lista "🔔 HH:MM …".
  Os avisos dos itens do plano (atração parada/voltou, em obras, sessões
  mudadas, `acertar`) estão desligados com `AVISOS_DO_PLANO = false`; o
  horário dos parques e a chuva continuam. O lembrete sai na primeira volta
  a partir de N+2 min antes; com o cron de 5 em 5 min chega entre N+2 e N−3
  min antes (pedido "5 min antes": entre 7 e 2 min antes).

## ✓ A hora das feitas (desde o build 26)
Pedido: "quando marco uma atração ou espetáculo como feito, só devia aparecer as
horas oficiais do evento; nas sem horário, bastam intervalos de 15 minutos".
- **A hora oficial** (`horaOficial`, ao pé do `feitoTxt`): num espetáculo (ou
  atração com sessões no `/live`), a última sessão desse dia que já tinha
  começado; sem sessões, o quarto de hora de antes (`QUARTO`). O
  `fizemosAgora` grava sempre essa (o "Já fizemos, às", o "Fizemos" do mapa, o
  ○ dos objetivos, o "Acabámos" e o "a fazer agora" que acaba sozinho): o
  desfile das 17:45 marcado às 18:08 fica às 17:45; uma volta às 14:23, às 14:15.
  "Agora" ainda conta com uma sessão que começa daqui a ≤5 min.
- **"Já fizemos — a que horas?"** na folha (desde o build 27; `#ent-fiz`,
  `fizGrupoHtml`, secção "Já fizemos" na folha de `app.js`): **tocar na hora
  marca logo**, sem botão à parte. No build 26 era uma lista nativa e um botão
  ao lado: escolhia-se a hora e "nada acontecia", e o botão gravava a que lá
  estivesse (a de agora): o Frozen Ever After ficou feito às 16:30 E às 23:00.
  As horas (`fizOpcoes`): as sessões de hoje que já começaram (um toque); sem
  sessões, de 15 em 15 min dentro do horário dela (`objJanela`, até à hora de
  fecho e até agora), primeiro a hora (`9h`…) e depois o quarto (`fizHora`,
  `FIZ.h`); com ≤ 8 quartos, logo os quartos. A folha **fica aberta** e
  atualiza-se (`fizemosAgora` com `ficar`, `fizRefrescar`). **Feita hoje**:
  "Fizemos hoje às 16:30" (num espetáculo "Vimos") com "Mudar a hora" (`FIZ.modo
  = 'mudar'`: PATCH ao `feito_em` desse item) e "Desfazer" (`fizDesfazer`, com
  confirmação), e "＋ Fizemos outra vez" (`'outra'`): só assim se grava
  outra, nunca sem querer; o "Estamos a fazer agora" some. `_fizOcup`: dois
  toques não gravam dois. A linha "Já fizemos" dos pormenores só mostra os
  dias fora da viagem.
- **Noutro dia da viagem** (desde o build 28; pedido: "queria marcar isto como
  feito no primeiro dia. Não consigo": o Princess Cavalcade, no sábado às 7:14,
  só deixava hoje e ainda não havia sessão). Por cima das horas, os dias da
  viagem até hoje (`fizDias`: "Qui 10 · Ontem · Hoje", `FIZ.dia`, `fizDiaPor`;
  por defeito hoje). Num dia que passou, todas as sessões desse dia (`HORAS`);
  se já não se sabem (a fonte deixa de dar os dias que passaram), as de outro
  dia, com a nota "costumam ser as mesmas"; numa atração, de 15 em 15 min no
  horário desse dia (sem o "até agora"). Grava com `fizemosAgora(id, null,
  { ficar, dia, hm })`: o item por fazer dessa atração nesse dia (o objetivo
  primeiro) ou um novo nesse dia. O grupo mostra as feitas de todos os dias
  da viagem ("Vimos qui 10 às 14:30" · Mudar a hora · Desfazer); "Estamos a
  fazer agora" só se ainda não a fizeram hoje; com alguma feita, o escolher
  só abre em "＋ Fizemos outra vez". O "Mudar a hora" fica no dia dela (sem
  os dias; para outro dia, Desfazer e marcar outra vez). O `carregarHorarios`
  guarda agora os dias que passaram (`SCHED`), como o `carregarHoras`.
- O `fizemosAgora` de uma atração sem sessões nunca grava depois da hora a
  que ela fechou (o ○ dos objetivos às 23:00 fica às 21:00).
- A hora do 🎯 objetivo numa atração (ou espetáculo sem sessões publicadas) é
  também uma lista de 15 em 15 min, dentro do horário.
- **O que se mostra** (`horaFeita`, usada pelo `feitoTxt` e pelo
  `feitaQuando`): a hora oficial também das marcadas antes do build 26 com a
  hora do toque (um espetáculo sem sessões conhecidas nesse dia fica com a
  gravada). As sessões dos dias da viagem que já passaram ficam no `dl_horas`
  (`carregarHoras` já não as perde quando a fonte deixa de as dar). Em
  11/12/2026 acertaram-se na BD o desfile (18:08 → 17:45) e o Tales of Magic
  (22:33 → 21:00); a Minnie's Dream Factory (12:02) acerta-se só no ecrã.
- **✓ Feitas** (o filtro das Atrações; `feitasHtml`) é um diário: por dia (o
  mais recente em cima; no lugar da ordem Perto/Espera/Top/A–Z, os dias:
  Todos · Ontem · Hoje, `ATR_FD`) e, em cada dia, pela hora oficial. Todas as
  linhas iguais (`feitaLinha`): a terra e o parque, "🎯 Era objetivo do dia" e,
  à direita, a hora ("a sessão" ou "✓ feita"). Sem o estado de agora (fila,
  fechada, "fecha às", apagada), que antes fazia umas parecerem diferentes das
  outras. Uma feita duas vezes aparece duas vezes.
- **Depois do fecho do parque** (desde o build 27; `parqueFechou`,
  `indexarLive`): a hora de fecho do `/schedule` (`SCHED`, sem o Extra Magic
  Time) passada, as atrações que o `/live` dá a funcionar ficam `CLOSED`, sem
  fila, com `depoisFecho` ("o parque fechou às 21:00" na linha e na folha). Em
  11/12/2026 o parque fechou às 21:00 e às 23:00 o `/live` ainda dava 31
  atrações a funcionar, com filas que mudavam (um evento à parte, com outro
  bilhete). O `ENT` reindexa-se também no relógio de minuto a minuto (à hora
  de fecho, mesmo sem rede). Só as atrações (os espetáculos têm sessões; os
  restaurantes ficam como estão). A vigia continua a gravar essas esperas.
- "fecha às HH:MM" na linha só antes dessa hora.

## 🎯 Objetivos do dia (desde o build 25)
Pedido depois de o plano ter saído: "objetivos do dia", com hora ou sem. Secção
OBJETIVOS DO DIA de `app.js`.
- São itens de `disney.plano` com `objetivo = true` (tipo `atracao`/
  `espetaculo`, `entidade_id`; `hora` nula = "quando der"), **um por atração e
  dia** (guardar o mesmo outra vez muda o que lá está). Os itens do plano
  antigo continuam na tabela mas não contam.
- **Não são marcações** (pedido: "quero marcar como objetivo do dia, mas não
  tenho marcação"): põem-se num toque. Na folha da atração/espetáculo, o botão
  redondo "Objetivo" (`objBotaoHtml`/`objAlternar`, ícone `alvo`) liga e
  desliga o de hoje (antes da viagem, o 1.º dia), como a ★. No cartão, o
  "＋ Objetivos" abre a lista de todas (`abrirObjEscolher`: os dois parques, a
  procura e ★ Favoritas · 👧 Para ela · 🎭 Espetáculos, o dia em cima): cada
  toque põe ou tira, "quando der".
- **O dia e a hora** mudam-se no painel da folha (`#ent-obj`,
  `objPainelHtml`, por baixo dos botões, só enquanto é objetivo nalgum dia que
  falta): os dias (cada um liga e desliga) e, para cada um, a hora, opcional
  e **só as que existem** (pedido: "se souberes o horário, só me devias deixar
  escolher esses"): num espetáculo, as sessões desse dia (hoje, as que ainda
  vêm; uma hora antiga que já não é sessão aparece com ⚠️); numa atração, um
  quarto de hora dentro de quando está aberta (`objJanela`: o horário dela, senão o do
  parque com o Extra Magic Time; `objHoraLivre` recusa o resto e o passado).
  Sem sessões publicadas, também de 15 em 15 min (desde o build 26).
- **Feito** (`objFeitoIt`) = essa atração ficou marcada nesse dia (`feitaMao`
  de qualquer item dela nesse dia: o "✓ Já fizemos", o "Fizemos" do mapa, o "a
  fazer agora" que acabou). O `fizemosAgora` prefere o item do objetivo. O ○
  do cartão marca agora (só hoje); o ✓ desmarca todos os dessa atração nesse
  dia. Tirar um já feito só lhe tira o `objetivo` (fica o registo).
- **O cartão** (`objCartaoHtml`; desde o build 28 é o separador 🎯 Plano,
  sempre aberto; até ao 27 estava em cima das Atrações): o dia à vista
  (hoje; os outros que faltam num toque, com quantos têm), primeiro os com
  hora (pela hora: quanto falta, a fila ou "⚠️ não há sessão a essa hora", a
  pé e "saiam às", como nos Próximos), depois "Quando der" (do mais perto), no
  fim "✓ Feitos". Os que ficaram por fazer em dias que passaram (`objAtras`):
  "➡ Passar para hoje" (sem hora) ou "Esquecer" (apaga). Tocar numa linha
  abre a folha (é lá que se muda a hora).
- Os de hoje por fazer (`objHoje`): "🎯 Objetivo de hoje" na linha das
  Atrações e no balão do mapa; no mapa, anel dourado com 🎯 (aparecem mesmo os
  de adultos); nos Próximos, 🎯 no nome. A vigia não os vê (não são
  marcações: sem push).

## 🍽️ Comer (desde o build 22)
Só comida e bebida (secção ECRÃ COMER de `app.js`), em ☰ Lista ou 🗺️ Mapa
(`dl_comer_v`), pedido por quem "tem uma dificuldade gigante em selecionar o
que comer".
- **Os sítios** (`comidas()`): os `RESTAURANT` do `/live` dos dois parques e
  os de `LOCS.r` (`carregarLocais` guarda agora também o nome dos restaurantes
  do `/children`; e, se o destino da api.themeparks.wiki os tiver —
  `/entity/{parque}` → `destinationId` → `/children` —, os de fora dos parques
  a menos de 2,5 km: a Disney Village e os hotéis, `c: 'vil'`; não verificado
  com a fonte a sério).
- **O que há** (`comInfo`): `COMIDA` em CONFIG, pelo nome (serviço: balcao ·
  mesa · buffet · lanche · cafe · bar; o que há: as chaves de `COZ` 🍔 🍕 🌭 🍗
  🌮 🥪 🐟 🥩 🌍 🥖 🍦 ☕; uma descrição curta; 👑/❄️/👧). Feito de memória, é
  aproximado (a app diz "a ementa confirma-se à porta"); o que não está lá
  adivinha-se pelo nome.
- **Aberto?** (`comEstado`): o horário do dia de cada um (`HORAS`, agora com os
  períodos `p`, porque um restaurante fecha entre o almoço e o jantar; os
  restaurantes só entram no `carregarHoras` depois de abrirem o separador
  uma vez, `dl_comer_usou`) e o estado do `/live`; sem nenhum, "sem horário".
- **Lista**: Abertos agora, do mais perto (os minutos a pé à direita); depois,
  fechados: sem horário conhecido, 🪑 à mesa e buffets (costumam precisar de
  reserva), abrem mais tarde, fechados. Filtros: o momento (Tudo · 🍽️
  Refeição · 🍦 Lanche · ☕ Bebidas; à hora de almoço e de jantar,
  `horaDeComer`, começa em Refeição) e "Apetece:" (só os de `COZ` que há).
  Em cima, as mesas marcadas de hoje e amanhã (as `refeicao` do plano com
  `entidade_id`).
- **🎲 Escolham por nós** (`comerSortear`): um dos 5 mais perto (até ao dobro
  do mais perto, ou 8 min), aberto agora, não a fechar daqui a ≤30 min, ao
  balcão, com os filtros; o mais perto sai mais vezes; "🎲 Outro" não repete.
  Na lista, um cartão em cima; no mapa, o marcador (anel dourado) com o balão.
- **Mapa** (`CM`, uma instância só, como o `AM`): o emoji de cada um; anel
  verde = aberto, cinzento pequeno = fechado ou mais tarde, ✅ = mesa
  marcada; juntam-se a menos de 28 px. No mapa não há a linha "a pé desde"
  nem as mesas marcadas (para caber o mapa); o 📍 está no mapa.
- Folha `abrirComida`: o que há, aberto/fecha, o horário de hoje e amanhã, a
  mesa marcada, a pé e "🗺️ No mapa" (`comerVerNoMapa`).

## Esperas e atrações
- A espera **agora** vem do `/live` (Ao vivo, Atrações e, no próprio dia, o
  Plano: "🟢 25 min de fila agora"). A **habitual** ("⏱ ~35 min de fila") é a
  média de `disney.esperas` para essa meia hora (`ESP`, `dl_esperas`, de 30
  em 30 min; `esperaTipica`): no Plano, à hora do item; no Ao vivo, agora,
  a dizer se está abaixo/acima do costume; na folha, quando há menos e mais
  fila (`esperaResumo`). A api.themeparks.wiki não tem previsões para Paris.
- O separador **Atrações** (secção ECRÃ ATRAÇÕES) é o de andar pelo parque
  (desde o build 15): as atrações E os espetáculos dos DOIS parques, tudo
  junto (desde o build 17; o espetáculo tem a barra violeta e o 🎭 na linha,
  e no mapa é violeta), em ☰ Lista ou 🗺️ Mapa (`dl_atr_vista`), por
  🚶 Perto / ⏱ Espera (os minutos até se poder fazer: a fila, ou o que falta
  para a próxima sessão; `atrMelhor` com `rk`/`ate`) / 🔥 Top / A–Z (por
  parque) (`dl_atr_ord`; ☰/🗺️ só com o ícone, para caber num iPhone).
  **🔥 Top** (`procuraRank`): a api.themeparks.wiki não tem notas nem
  avaliações, por isso a classificação é a fila média das 10h às 18h nestes
  dias (`ESP`, ≥4 meias horas, só > 0 min). Na linha, "🔥 n.º N" até ao 10.º
  (`TOP_N`; em Top, todas, com a média); na folha, "A N.ª com mais fila".
  **📏 Altura mínima** (`ALTURAS` em CONFIG, pelo nome: a fonte não a dá; na
  Disney conta a altura, não a idade): na linha, na folha e no balão. Se
  disseram quanto ela mede (`alturaPerguntar`, `dl_altura`, só nesse
  telemóvel), diz "ela pode"/"ela ainda não pode" e o filtro 👧 Para ela
  tira as que ela não pode (`elaPode`).
  **▶ Estamos a fazer agora** (`AQUI`, `dl_aqui`, só nesse telemóvel; na folha
  e no balão do mapa): o cartão azul em cima ("desde as HH:MM", a fila quando
  chegaram e agora, e "✓ Fica feita às HH:MM") com "✓ Acabámos" (`aquiAcabar`
  → `fizemosAgora`: feita agora, ou à hora da sessão num espetáculo que já
  começou); a linha e o marcador com contorno
  azul; as distâncias contam-se dali até haver GPS mais recente (`atrRef`).
  Começar outra com uma a decorrer pergunta se acabaram a anterior. Tem uma
  hora prevista para acabar (`aquiPrever`): num espetáculo, a sessão por que
  esperam (se já começou, daí a 10 min; sem sessões, 20 min); numa atração, a
  fila quando chegaram + 5 min (`AQUI_VOLTA`). A essa hora fica feita sozinha
  (`aquiVerificar`: no relógio de minuto a minuto, ao voltar à app e ao
  arrancar, mesmo que tenha estado fechada; à hora da sessão ou à prevista;
  "assumimos que sim"; se não gravar, tenta de 2 em 2 min). "+15 min"
  (`aquiMais`) adia. De outro dia, esquece-se sem marcar. **✓ Já fizemos — a que horas?** (na folha):
  um toque numa das horas oficiais de hoje (ver "A hora das feitas"). Em cima, **★ A seguir nas favoritas** (`atrProximos`/
  `atrProxHtml`): por hora, a próxima sessão de cada espetáculo favorito
  (com as seguintes) e a hora a que uma atração favorita abre (se ainda vai
  abrir hoje) ou fecha (nas 2 h seguintes), com "saiam às HH:MM" (a pé + 5
  min de folga), "🏃 saiam já" ou "a N min a pé" (já não chegam); e a fila
  agora das atrações favoritas. Aberto na lista, fechado numa linha no mapa
  (`dl_atr_prox`, `dl_atr_prox_m`). `atrDados`
  junta tudo (filtrado e ordenado); `atrRef` diz de onde se contam os minutos
  a pé: o GPS (o deste ecrã, `ATG`, liga sozinho se a localização já está
  autorizada, só com o separador à frente; ou o do Agora/Ao vivo/rasto de há
  <15 min), senão a entrada dos parques (`ENTRADA`) e o botão "📍 Usar onde
  estou". Em Perto/Espera, o que está fechado (ou sem mais sessões hoje) vai
  para o fim, fechado em "Fechadas agora", e os espetáculos cuja próxima
  sessão é daqui a mais de 1 h (`TARDE_MIN`; no mapa, violeta apagado) ficam
  antes disso, fechados em "🎭 Mais tarde hoje", pela hora; o parque só se diz quando não é
  aquele onde estão. Cada linha: a ☆/★ (favorita, `favAlternar`), o nome com
  👧/❄️/👑 se é para ela (`elaDe`: CRIANCA, FROZEN, PRINCESAS), a pé, "fecha
  às" só quando fecha daqui a ≤90 min, a fila de costume e "✓ Já fizemos".
  O plano não aparece aqui (só na folha). **Já fizemos** = só o que marcaram
  (`feitaMao`: `feito` à mão, "Fizemos agora", o "Sim" do rasto), não o que
  passou da hora no plano. Filtros: Todas · ★ Favoritas · 👧 Para ela · ✓
  Feitas; 🔎 abre a pesquisa.
  O **mapa** (`AM`, uma instância só, como o do plano): cada atração é a fila
  em minutos (verde/laranja/vermelho; "parada"; ponto cinzento = fechada),
  cada espetáculo a hora da próxima sessão (rosa: ≤30 min); anel dourado e ★
  = favorita (por cima das outras), 👧/❄️/👑 = para ela, ✓ = feita (com a
  legenda por baixo); o balão tem a ☆ e "✓ Fizemos"; nomes a partir do zoom 18; os que se tapam (<32 px)
  juntam-se com o número e o balão lista-os. Só se mexe no marcador que
  mudou (um balão aberto não salta). Tocar numa linha com o mapa aberto
  leva o mapa lá (`atrFocar`); na folha da atração (de qualquer ecrã),
  "🗺️ No mapa" (`atrVerNoMapa`) abre este mapa nela.
  Em baixo, o resumo "das favoritas: X de Y feitas". Na folha da atração: a
  ☆ Favorita e, durante a viagem, "✓ Fizemos agora" (`fizemosAgora`): marca
  o item de hoje ainda não marcado (também o que só passou da hora) ou
  junta-o já feito à hora atual.
- A app volta a abrir no último separador entre Plano, Atrações, Mapa, Próximos e
  Comer (`dl_tab`; à primeira, o Plano), quando abre sem `#`.

## Fotos e descrições (desde o build 23; fotos à mão desde o 24)
A api.themeparks.wiki não tem fotos nem descrições ("à maneira da app da
Disney", foi o pedido). Secção "a foto e a descrição de cada uma" em ECRÃ
ATRAÇÕES de `app.js`.
- **Descrições**: texto nosso (não copiado da Disney), em `descricoes.js`: `t`
  a terra (Fantasyland…; a cor do desenho), `e` o emoji, `g` as etiquetas
  (❤️ Imperdível, 🧸 Para os mais pequenos…), `m` quanto dura (aprox.), `d` o
  texto, `b` "💡 bom saber" (o que interessa com uma de 3 anos), `f` as fotos.
  Escrito de memória: os pormenores confirmam-se lá. As "Reserved viewing
  area: X" usam a do espetáculo X (`infoDe`). Na folha da atração, por baixo
  dos botões (`descHtml`).
- **Fotos** (desde o build 24): fotos livres da **Wikimedia Commons**,
  **escolhidas à mão, vistas uma a uma** (o `f` de cada uma em `descricoes.js`:
  `[caminho na Commons, largura, autor, licença, onde]`; `fotosDe` faz os
  endereços de 960 px para a folha e de 250 px para a lista, em
  `upload.wikimedia.org`). A app já não pesquisa: até ao build 23 procurava-as
  sozinha (`generator=search`) e vinham fotos que nada tinham a ver (uma folha
  de contactos da Casa Branca no Mickey and the Magician). Há poucas fotos
  livres da Disneyland Paris (em França não há liberdade de panorama: a Commons
  apaga muitas), por isso algumas são da mesma atração noutro parque da Disney
  (`onde`, que o crédito diz: "Foto de …") e muitas não têm foto: fica o
  desenho (o emoji sobre a cor da terra). O 🔄 passa à seguinte e, depois da
  última, a nenhuma, só nesse telemóvel (`dl_fotos_esc2`). O crédito (autor ·
  licença) leva à página da foto. As imagens ficam na cache `disneyland-fotos`
  do SW (até 400). Para acrescentar fotos: categorias da Commons como
  "Big Thunder Mountain at Disneyland Paris" (a árvore está em "Disneyland
  Park (Paris)" e "Disney Adventure World"); a API dá os endereços de
  miniatura em `thumb.wikimedia.org`, mas o caminho é o mesmo em
  `upload.wikimedia.org/wikipedia/commons/thumb/…`. Em 11/12/2026 ficaram 28 com
  foto (vistas e aprovadas; recusadas as que não mostravam a atração: um
  candeeiro, uma porta, lonas…). Sem boa foto livre: o Frozen Ever After (as
  da Commons são da fila em Epcot), o Mickey and the Magician, o Ratatouille,
  o Orbitron e a maioria dos espetáculos e encontros. Numa sessão na nuvem, a
  Commons limita muito os pedidos (429; ~1 imagem por minuto): escolher pelo
  título e só descarregar para ver as que ficam.

## A folha da atração (desde o build 24)
`abrirEntidade` (e `abrirComida`, no mesmo estilo): em cima a foto (ou o
desenho), a 260 px, com a terra · parque e o nome por cima (`fotoHeroIn`), o
crédito, o 🔄 e o ✕ (`ent-topo`, que fica à vista ao rolar; já não há
"Fechar" em baixo). Depois os números (`ent-stats`: a fila agora e a de
costume, ou a próxima sessão e quanto dura; a pé), os botões redondos
(`ent-acoes`: Ir a pé · No mapa · Favorita (`#ent-fav`, com `data-id`: é por
ele que se sabe que a folha de uma atração está aberta) · Marcação · 🎯
Objetivo), a
descrição, os pormenores numa lista à maneira do iPhone (`ent-lista`: as
sessões em pastilhas, as que passaram riscadas e a próxima a cheio; horário,
altura, filas, procura, Premier Access, nota) e, durante a viagem, o registo
(`ent-grupo` `#ent-fiz`: "Estamos a fazer agora" e "Já fizemos — quando?"
(o dia e a hora), ou o que já fizeram nos dias da viagem; ver "A hora das
feitas"; com uma a
decorrer, o cartão azul `ent-aqui`). Os ícones são SVG (`IC`/`ic(nome)` em
app.js, ao pé do `btnGmaps`), não emojis.

## Notificações
Web Push como na Garrafeira/SplitBill. No iPhone só funciona com a app no
ecrã principal (Partilhar › Adicionar ao ecrã principal).

## Versões
`APP_BUILD` em `app.js` e `data-build` no `<body>` andam juntos; mudar
também `CACHE_NAME` em `sw.js` quando se muda o que está em cache (agora:
build 29, `disneyland-v29`).
