/* Disneyland — o nosso plano (10–13 dez 2026).
   Sem build, sem npm. Script normal (NÃO module): há onclick="…" no HTML,
   as funções têm de ser globais. Secções (grep pelo título):
   CONFIG · UTILITÁRIOS · SESSÃO SUPABASE · AUTH · DADOS (plano, avisos) ·
   AO VIVO (themeparks.wiki) · METEOROLOGIA (open-meteo) · NAVEGAÇÃO ·
   ECRÃ DO PLANO · MAPA DO PLANO · ECRÃ AO VIVO · ECRÃ ATRAÇÕES (e o mapa) ·
   ECRÃ PRÓXIMOS · ECRÃ COMER · ECRÃ AVISOS · ECRÃ MAIS · FOLHA DO ITEM (ver · editar ·
   não fizemos) · ASSISTENTE IA · ONDE ENCAIXAR (IA) · NOTIFICAÇÕES PUSH ·
   ARRANQUE. Desde o build 21 o Plano, o Ao vivo e a IA não se mostram (ver
   NAVEGAÇÃO); o código deles fica. */

/* ── CONFIG ──────────────────────────────────────────────────────────── */
const APP_BUILD = 29;   // sobe com o data-build do <body> e o CACHE_NAME do sw.js
const SB_URL = 'https://gjweqwfbnkgnibhajldc.supabase.co';
// Chave `anon`, pública por design (protegida por RLS + login). Não é bug.
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imdqd2Vxd2ZibmtnbmliaGFqbGRjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODExMDk4NzUsImV4cCI6MjA5NjY4NTg3NX0.h6st-RayGhQdsqH7E2Ko-rPWk2QZUpTevO6cbjvlSnk';
const SB_SCHEMA = 'disney';
const SESSION_KEY = 'disney_sb_session';
const FN_VIGIA = SB_URL + '/functions/v1/disney-vigia';
const FN_IA = SB_URL + '/functions/v1/disney-ia';
const TP_API = 'https://api.themeparks.wiki/v1';
const TZ = 'Europe/Paris';

// ent: a entrada do parque (o ponto do parque na api.themeparks.wiki), de onde
// se contam os minutos a pé no Ao vivo quando não se sabe onde estão.
const PARQUES = {
  dlp: { id: 'dae968d5-630d-4719-8b06-3d107e944401', nome: 'Disneyland Park', curto: 'Disneyland', ic: '🏰', ent: [48.870205, 2.779913] },
  daw: { id: 'ca888437-ebb4-4d50-aed2-d227f7096968', nome: 'Disney Adventure World', curto: 'Adventure World', ic: '❄️', ent: [48.868391, 2.780802] },
};
const LOCAIS = { dlp: 'Disneyland Park', daw: 'Adventure World', hotel: 'Hotel Cheyenne', aeroporto: 'Aeroporto' };
const DIAS = ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];
const METEO_URL = 'https://api.open-meteo.com/v1/forecast?latitude=48.8722&longitude=2.7758'
  + '&hourly=precipitation_probability,precipitation,temperature_2m,weather_code'
  + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunset'
  + '&timezone=Europe%2FParis&start_date=2026-12-09&end_date=2026-12-14';

// O mapa: mosaicos do OpenStreetMap; o Leaflet está em vendor/ e só carrega
// quando se abre um mapa. RESORT é o retângulo do Adventure World ao hotel.
const MAPA_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const RESORT = [[48.8628, 2.7705], [48.8760, 2.7935]];
const HOTEL_POS = [48.87443, 2.79197];          // Disney Hotel Cheyenne
// A api.themeparks.wiki dá o sítio das atrações e dos restaurantes, mas muitos
// espetáculos vêm sem sítio ou num ponto genérico a leste dos parques
// (PONTO_GENERICO, que se ignora). Estes ficam onde acontecem — à mão, por
// isso aproximados; cada item pode mudar o seu na folha (toca no mapa).
const PONTO_GENERICO = [48.86872, 2.781826];
const SITIOS = {
  '33abfdae-8cbc-4d10-bde7-5a72d3ba3e12': [48.87205, 2.77770, 'Main Street (o desfile passa aqui)'],
  'f536a088-893e-46a4-be13-8a7e80fd4c29': [48.87125, 2.77890, 'Town Square'],
  'b2a96c09-dfd1-4f67-a923-f138535e3687': [48.87345, 2.77605, 'Castle Stage, atrás do castelo'],
  '00e5085b-f054-4d69-ade7-b38aa0fd1baa': [48.87406, 2.77810, 'Videopolis (Discoveryland)'],
  '000d0808-5322-4e37-81b4-1ede6118007e': [48.87300, 2.77625, 'Castelo da Bela Adormecida'],
  '7d0660a9-cc08-45c0-9ab7-2699f5369771': [48.87240, 2.77700, 'Central Plaza (em frente ao castelo)'],   // Disney Tales of Magic: vê-se daqui
  'c33ca364-5b9b-45f9-813e-8d0f820fdd18': [48.87300, 2.77625, 'Castelo da Bela Adormecida'],
  'fd48752c-80dc-4993-aff2-3d6ea33593e4': [48.86470, 2.77440, 'Arendelle Bay (World of Frozen)'],
  'c122d2e4-7fb7-4360-bb73-f0dc37a38179': [48.86470, 2.77440, 'Arendelle Bay (World of Frozen)'],
  'fac316ef-3349-452c-b69e-775d8cb90d42': [48.86435, 2.77385, 'Arendelle (World of Frozen)'],
  '9d20895f-b80c-48c1-8e74-0e153b762b37': [48.86400, 2.77325, 'Castelo de Arendelle'],
};

const TIPOS = {
  voo: ['✈️', 'Voo'], transporte: ['🚌', 'Transporte'], hotel: ['🏨', 'Hotel'],
  atracao: ['🎢', 'Atração'], espetaculo: ['🎭', 'Espetáculo'], personagem: ['🤝', 'Personagens'],
  refeicao: ['🍽️', 'Refeição'], pausa: ['😴', 'Pausa'], reserva: ['📲', 'Reserva'],
  passeio: ['🚶', 'Passeio'], outro: ['📌', 'Outro'],
};

// O que mais interessa à pequena: ❄️ Frozen, 👑 princesas.
const FROZEN = new Set(['630e2675-f9fc-4984-ba83-03daf5fc89ed', '9d20895f-b80c-48c1-8e74-0e153b762b37',
  'fd48752c-80dc-4993-aff2-3d6ea33593e4', 'c122d2e4-7fb7-4360-bb73-f0dc37a38179', 'fac316ef-3349-452c-b69e-775d8cb90d42']);
const PRINCESAS = new Set(['943860c5-c931-4212-a387-9e5cd139179d', '25556e4e-aa6c-41ff-b196-29967362345e',
  '14924bd7-ffbf-47ee-a96e-2d5bd3fb5f25', '000d0808-5322-4e37-81b4-1ede6118007e', 'ef579f04-406a-475d-87aa-2461f57c4d48',
  'c33ca364-5b9b-45f9-813e-8d0f820fdd18', '38bafc85-cb48-488e-aa68-3e2d01ae6a10', '9d20895f-b80c-48c1-8e74-0e153b762b37']);
// Atrações tranquilas para 3 anos (sem altura mínima conhecida, salvo nota).
// As alturas confirmam-se sempre à entrada de cada atração.
const CRIANCA = {
  'ce87a0fe-c644-475e-abb6-9727e05cebff': '', '7c5b2c2d-1082-4e5c-b155-dc492db16e6e': '',
  '46406e4a-4a02-4d30-89bc-ef1ed63c1ff9': '', 'ced30c44-9b79-45de-a8c9-6347298756c1': '',
  'bcc5567f-f00b-4a7d-8ee6-526cc8d3d5de': '', '7ff5d512-aed5-479a-8b3d-9bd1efb4177b': '',
  '9056906c-0030-4951-be5e-44ac1f273491': '', '594dabd8-ddc1-4835-aafa-f654e10ed2db': '',
  '8ed1472a-4d2e-47f1-b848-353de0bc3670': 'pode assustar', '252b9b03-f770-4979-b3b2-f4ffecc3894d': '',
  '83fa9e7f-4a25-4bee-8e61-4fb8c59cd350': '', '38bafc85-cb48-488e-aa68-3e2d01ae6a10': '',
  '03992704-698d-474b-a721-a5ac3498edb9': '', '0d822af0-bf02-47a7-bc29-672d2fa4f7ab': 'escuro, pequenas descidas',
  'a970c245-4924-48bd-bced-efc14850b116': '', 'f0525c25-4ea2-49b7-aab5-150b27658fb6': '',
  '6bb88973-80d0-45cf-bffe-433f1c551362': '', 'a5afa85c-ee58-4f47-8626-fa4057e7d266': '',
  '0d9296c0-a76c-4578-b0f9-2ff4b4e385b5': '', '0216ad22-bada-4303-9635-d7350a942fbc': '',
  '351af0dc-cd77-45f5-b6c2-a59e871b5a43': '', '53895b6d-d25d-4e08-a489-0c3d47dd183f': '',
  '323bec06-fef7-4a60-989d-e3fcf9d3db7e': '', '3a1cd3f7-9c42-4f9b-90fa-dab7ba113862': '81 cm, com adulto',
  '63dfcdab-86c2-4185-99b1-5a353d81bb52': '', '76e9e917-fe07-49d5-b604-f65d831210fa': '',
  '2aa73e46-8dcf-4201-b334-db31e6e6ca06': '', '03871aa6-a0b5-41ee-8fd3-b2f4b8dccc79': '',
  '07782089-5e83-4bee-8a39-735818551844': '', 'd6c61231-8f9b-40fa-943a-fe1454e185e7': '',
  'd8d9f62a-9fa3-4aae-a568-4225afc35924': '',
  '630e2675-f9fc-4984-ba83-03daf5fc89ed': '', '25556e4e-aa6c-41ff-b196-29967362345e': '',
  '8e229723-51c1-4668-b956-5bc45305acd9': '', '337bce77-57bd-49c7-83d7-662f16c162ea': '',
  '73e1c590-ef8f-496c-bf6c-d7e7fde0c7df': '', 'd944b02c-12ce-4176-ac62-6a936f180b5c': '',
  '449a20d8-9bfd-4b2b-b437-38a279aa8d88': '', 'a10b25e2-3176-449a-a8a5-4119902887bb': '81 cm',
  'f710814b-232d-4469-aad7-d98b328a15b7': '',
};

// A altura mínima (cm) das atrações que a têm, pelo nome (a api.themeparks.wiki
// não a dá; na Disney conta a altura, não a idade). Confirma-se sempre à entrada.
const ALTURAS = [
  [/big thunder/, 102], [/indiana jones/, 140], [/hyperspace/, 120], [/star tours/, 102],
  [/autopia/, 81, '1,32 m para conduzir sem adulto'], [/avengers|flight force/, 120],
  [/crush/, 107], [/rc racer/, 120], [/parachute drop/, 81], [/twilight zone|tower of terror/, 102],
];

// O que há em cada restaurante, pelo nome (a api.themeparks.wiki só dá o nome,
// o sítio e o horário): [nome, serviço, o que há (COZ), descrição, para ela].
// Serviço: balcao (pede-se ao balcão) · mesa · buffet · lanche (quiosque) ·
// cafe · bar. É aproximado (a ementa muda): confirma-se à porta. O que não
// está aqui adivinha-se pelo nome (comInfo).
const COMIDA = [
  // Disneyland Park
  [/casey.?s corner/, 'balcao', ['cachorro'], 'Cachorros-quentes e batatas fritas'],
  [/market house deli/, 'balcao', ['leve'], 'Sandes e saladas'],
  [/walt.?s/, 'mesa', ['frances'], 'Cozinha americana e francesa, à mesa'],
  [/plaza gardens/, 'buffet', ['mundo'], 'Buffet variado'],
  [/ice cream company|gibson girl|fantasia gelati/, 'lanche', ['doce'], 'Gelados'],
  [/cookie kitchen|cable car bake/, 'cafe', ['doce', 'cafe'], 'Bolos, bolachas e café'],
  [/coffee grinder/, 'cafe', ['cafe', 'doce'], 'Café, chá e bolos'],
  [/silver spur/, 'mesa', ['carne'], 'Carnes grelhadas, à mesa'],
  [/last chance cafe/, 'balcao', ['mexicano'], 'Tex-Mex'],
  [/fuente del oro/, 'balcao', ['mexicano'], 'Cozinha mexicana: fajitas, chili, tacos'],
  [/cowboy cookout/, 'balcao', ['burger', 'frango'], 'Barbecue: hambúrgueres, frango e costeletas'],
  [/agrabah/, 'buffet', ['mundo'], 'Buffet de cozinha mediterrânica e oriental'],
  [/captain jack/, 'mesa', ['peixe', 'mundo'], 'Cozinha caribenha e marisco, à mesa'],
  [/colonel hathi/, 'balcao', ['pizza'], 'Pizza e massa'],
  [/hakuna matata/, 'balcao', ['frango', 'mundo'], 'Frango e pratos de inspiração africana'],
  [/cafe de la brousse/, 'lanche', [], 'Snacks e bebidas'],
  [/auberge de cendrillon/, 'mesa', ['frances'], 'Cozinha francesa, à mesa, com as princesas', '👑'],
  [/bella notte/, 'balcao', ['pizza'], 'Pizza e massa (d\'A Dama e o Vagabundo)'],
  [/chalet de la marionnette/, 'balcao', ['burger', 'frango'], 'Hambúrgueres e frango'],
  [/toad hall/, 'balcao', ['peixe'], 'Fish & chips'],
  [/march hare/, 'lanche', ['doce'], 'Doces, snacks e bebidas'],
  [/hyperion/, 'balcao', ['burger'], 'Hambúrgueres (no Videopolis)'],
  [/pizza planet/, 'balcao', ['pizza'], 'Pizza e massa'],
  // Disney Adventure World
  [/chez remy/, 'mesa', ['frances'], 'Cozinha francesa, à mesa (Ratatouille)'],
  [/en coulisse/, 'balcao', ['burger'], 'Hambúrgueres e saladas'],
  [/stark factory/, 'balcao', ['pizza', 'leve'], 'Pizza, massa e saladas'],
  [/pym kitchen/, 'buffet', ['mundo'], 'Buffet variado (Avengers Campus)'],
  [/restaurant des stars/, 'buffet', ['mundo'], 'Buffet variado'],
  [/cascadeurs/, 'balcao', ['burger', 'cachorro'], 'Diner americano: hambúrgueres e cachorros'],
  [/nordic crowns/, null, ['mundo'], 'Em Arendelle (World of Frozen), cozinha de inspiração nórdica', '❄️'],
  // Disney Village (se a fonte os trouxer)
  [/mcdonald/, 'balcao', ['burger'], 'Hambúrgueres'],
  [/five guys/, 'balcao', ['burger'], 'Hambúrgueres e batatas'],
  [/earl of sandwich/, 'balcao', ['leve'], 'Sandes quentes e saladas'],
  [/starbucks/, 'cafe', ['cafe', 'doce'], 'Café e bolos'],
  [/rainforest/, 'mesa', ['burger', 'mundo'], 'Restaurante na floresta tropical, à mesa'],
  [/annette.?s/, 'mesa', ['burger'], 'Diner americano dos anos 50, à mesa'],
  [/steakhouse/, 'mesa', ['carne'], 'Carnes grelhadas, à mesa'],
  [/vapiano/, 'balcao', ['pizza'], 'Pizza e massa feitas à frente'],
  [/king ludwig/, 'mesa', ['carne', 'mundo'], 'Cozinha bávara, à mesa'],
  [/cafe mickey/, 'mesa', ['mundo'], 'À mesa, com personagens Disney', '👧'],
  [/brasserie rosalie/, 'mesa', ['frances'], 'Brasserie francesa'],
  [/new york style sandwich/, 'balcao', ['leve'], 'Sandes'],
];
const COZ = {
  burger: ['🍔', 'Hambúrguer'], pizza: ['🍕', 'Pizza e massa'], cachorro: ['🌭', 'Cachorro-quente'], frango: ['🍗', 'Frango'],
  mexicano: ['🌮', 'Mexicano'], leve: ['🥪', 'Sandes e saladas'], peixe: ['🐟', 'Peixe'], carne: ['🥩', 'Carne'],
  mundo: ['🌍', 'Do mundo'], frances: ['🥖', 'Francês'], doce: ['🍦', 'Gelados e doces'], cafe: ['☕', 'Café'],
};
const SERV = { balcao: '⚡ ao balcão', mesa: '🪑 à mesa', buffet: '🍽️ buffet', lanche: '🍿 quiosque', cafe: '☕ café', bar: '🍹 bar' };

/* ── UTILITÁRIOS ─────────────────────────────────────────────────────── */
const $ = (id) => document.getElementById(id);
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function escJs(s) { return esc(String(s ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'")); }
function hm2min(hm) { if (!hm) return NaN; const [h, m] = String(hm).slice(0, 5).split(':').map(Number); return h * 60 + m; }
const hhmm = (t) => (t ? String(t).slice(0, 5) : '');
const h0 = (s) => String(s || '').replace(/^0(\d):/, '$1:');
function agoraEm(tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: tz || TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const hm = `${p.hour}:${p.minute}`;
  return { data: `${p.year}-${p.month}-${p.day}`, hm, min: hm2min(hm) };
}
function hmLocal(iso, tz) {
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone: tz || TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
  } catch (e) { return ''; }
}
const SEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const dUTC = (d) => new Date(d + 'T12:00:00Z');
const diaCurto = (d) => `${SEM[dUTC(d).getUTCDay()]} ${dUTC(d).getUTCDate()}`;
const diaLongo = (d) => { const x = dUTC(d), s = SEMANA[x.getUTCDay()]; return `${s[0].toUpperCase() + s.slice(1)}, ${x.getUTCDate()} de dezembro`; };
function quandoTxt(iso) {
  if (!iso) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  const dia = `${p.year}-${p.month}-${p.day}`;
  return (dia === agoraEm(TZ).data ? 'hoje' : diaCurto(dia).toLowerCase()) + ' · ' + hmLocal(iso);
}
function haQuanto(ts) {
  if (!ts) return '';
  const m = Math.round((Date.now() - ts) / 60000);
  return m < 1 ? 'agora mesmo' : m < 60 ? `há ${m} min` : `às ${hmLocal(new Date(ts).toISOString())}`;
}
function lsGet(k, def) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? def; } catch (e) { return def; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
// Um pedido que não responde não pode prender o resto: corta ao fim de 12 s.
function fetchCom(url, ms) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms || 12000);
  return fetch(url, { signal: c.signal }).finally(() => clearTimeout(t));
}
let _toastT = null;
function toast(msg, erro) {
  const t = $('toast');
  t.textContent = msg; t.className = erro ? 'erro' : ''; t.hidden = false;
  clearTimeout(_toastT); _toastT = setTimeout(() => { t.hidden = true; }, erro ? 5000 : 2800);
}

/* ── SESSÃO SUPABASE ─────────────────────────────────────────────────────
   O padrão das outras apps: sessão em localStorage, refresh do token e
   Accept/Content-Profile a escolher o schema (NUNCA no URL). */
let _sbSession = null;
let EU_ADMIN = lsGet('dl_admin', false);
function sbHeaders(extra) {
  return Object.assign({
    'Content-Type': 'application/json', apikey: SB_KEY,
    Authorization: `Bearer ${_sbSession?.access_token || SB_KEY}`,
    'Accept-Profile': SB_SCHEMA, 'Content-Profile': SB_SCHEMA,
  }, extra || {});
}
function sbSaveSession(s) { _sbSession = s; lsSet(SESSION_KEY, s); }
let _refreshing = null;
async function sbRefresh() {
  if (!_sbSession || !_sbSession.refresh_token) return false;
  if (_refreshing) return _refreshing;
  _refreshing = (async () => {
    try {
      const r = await fetch(`${SB_URL}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: _sbSession.refresh_token }),
      });
      // Só um 4xx quer dizer "sessão morta"; sem rede ou 5xx é só falta de rede.
      if (!r.ok) return r.status >= 400 && r.status < 500 ? 'recusado' : false;
      const d = await r.json();
      sbSaveSession({ access_token: d.access_token, refresh_token: d.refresh_token || _sbSession.refresh_token,
        expires_at: d.expires_at || Math.floor(Date.now() / 1000) + (d.expires_in || 3600), user: d.user || _sbSession.user });
      return true;
    } catch (e) { return false; }
  })();
  const ok = await _refreshing; _refreshing = null; return ok;
}
const tokenQuaseExpirado = () => !_sbSession?.expires_at || (_sbSession.expires_at - Date.now() / 1000) < 120;
async function sbFetch(url, opt) {
  if (_sbSession?.refresh_token && tokenQuaseExpirado()) await sbRefresh();
  opt = opt || {};
  opt.headers = Object.assign({}, opt.headers, { Authorization: `Bearer ${_sbSession?.access_token || SB_KEY}` });
  let r = await fetch(url, opt);
  if (r.status === 401 && _sbSession?.refresh_token && (await sbRefresh()) === true) {
    opt.headers.Authorization = `Bearer ${_sbSession.access_token}`;
    r = await fetch(url, opt);
  }
  return r;
}
async function sbReq(method, path, body, extra) {
  const opt = { method, headers: sbHeaders(extra) };
  if (body !== undefined) opt.body = JSON.stringify(body);
  const r = await sbFetch(`${SB_URL}/rest/v1/${path}`, opt);
  if (!r.ok) {
    let m = 'HTTP ' + r.status;
    try { const j = await r.json(); m = j.message || j.hint || m; } catch (e) { }
    if (/schema must be one of|Invalid schema/i.test(m)) m = 'o schema "disney" ainda não está exposto na API do Supabase';
    throw new Error(m);
  }
  const tx = await r.text();
  return tx ? JSON.parse(tx) : null;
}
const sbRpc = (nome, args) => sbReq('POST', `rpc/${nome}`, args || {});
const euEmail = () => String(_sbSession?.user?.email || '').toLowerCase();

/* ── AUTH ────────────────────────────────────────────────────────────── */
function mostrar(id) {
  ['page-login', 'page-nova-pass', 'page-sem-acesso', 'app'].forEach((p) => { $(p).hidden = p !== id; });
  $('splash').classList.add('sai');
  setTimeout(() => { $('splash').hidden = true; }, 400);
}
function authStatus(id, msg, erro) {
  const e = $(id); e.hidden = false; e.textContent = msg; e.classList.toggle('erro', !!erro);
}
function sbLimparHash() { history.replaceState(null, '', location.pathname + location.search); }
async function sbTratarHashAuth() {
  const hs = new URLSearchParams((location.hash || '').substring(1));
  const qs = new URLSearchParams(location.search || '');
  const g = (k) => hs.get(k) || qs.get(k);
  if (g('error') || g('error_code')) {
    // Link de email gasto/expirado, ou o Google que não deixou (cancelado, etc.).
    const link = /otp|expired|invalid.*link/i.test((g('error_code') || '') + ' ' + (g('error_description') || ''));
    sbLimparHash(); mostrar('page-login');
    authStatus('login-status', link ? 'Esse link já não serve. Pede outro.'
      : (g('error') === 'access_denied' ? 'Entrada com o Google cancelada.' : (g('error_description') || 'Não foi possível entrar.')), true);
    return true;
  }
  const access_token = g('access_token');
  if (!access_token) return false;
  const r = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${access_token}` } });
  if (!r.ok) { sbLimparHash(); mostrar('page-login'); authStatus('login-status', 'Esse link já não serve. Pede outro.', true); return true; }
  sbSaveSession({ access_token, refresh_token: g('refresh_token'),
    expires_at: parseInt(g('expires_at')) || Math.floor(Date.now() / 1000) + (parseInt(g('expires_in')) || 3600), user: await r.json() });
  const recovery = g('type') === 'recovery';
  sbLimparHash();
  if (recovery) {
    $('nova-pass-sub').textContent = `Escolhe uma password nova para ${_sbSession.user.email}.`;
    mostrar('page-nova-pass'); return true;
  }
  await sbAposLogin(); return true;
}
// Google: o Supabase trata do OAuth e volta para aqui com a sessão no #
// (access_token…), que o sbTratarHashAuth apanha — como na Garrafeira.
function sbLoginGoogle() {
  authStatus('login-status', 'A abrir o Google…');
  location.href = `${SB_URL}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(location.origin + location.pathname)}`;
}
async function sbLoginEmail() {
  const email = $('login-email').value.trim(), password = $('login-password').value;
  authStatus('login-status', 'A entrar…');
  try {
    const r = await fetch(`${SB_URL}/auth/v1/token?grant_type=password`, { method: 'POST',
      headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
    const d = await r.json();
    if (!r.ok) { authStatus('login-status', /invalid/i.test(d.error_description || d.msg || '') ? 'Email ou password errados.' : (d.error_description || d.msg || 'Erro ao entrar.'), true); return; }
    sbSaveSession({ access_token: d.access_token, refresh_token: d.refresh_token,
      expires_at: d.expires_at || Math.floor(Date.now() / 1000) + (d.expires_in || 3600), user: d.user });
    await sbAposLogin();
  } catch (e) { authStatus('login-status', 'Sem ligação. Tenta outra vez.', true); }
}
async function sbRecuperarPassword() {
  const email = $('login-email').value.trim();
  if (!email) { authStatus('login-status', 'Escreve primeiro o teu email.', true); return; }
  authStatus('login-status', 'A enviar…');
  try {
    const r = await fetch(`${SB_URL}/auth/v1/recover?redirect_to=${encodeURIComponent(location.origin + location.pathname)}`, {
      method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
    authStatus('login-status', r.ok ? 'Enviámos um email com o link para mudar a password.' : 'Não foi possível enviar o email.', !r.ok);
  } catch (e) { authStatus('login-status', 'Sem ligação.', true); }
}
async function sbGuardarNovaPass() {
  const password = $('nova-pass').value;
  try {
    const r = await sbFetch(`${SB_URL}/auth/v1/user`, { method: 'PUT', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }) });
    if (!r.ok) { const d = await r.json().catch(() => ({})); authStatus('nova-pass-status', d.msg || 'Não foi possível guardar.', true); return; }
    toast('Password guardada ✓');
    await sbAposLogin();
  } catch (e) { authStatus('nova-pass-status', 'Sem ligação.', true); }
}
function sbSair() {
  localStorage.removeItem(SESSION_KEY);
  ['dl_plano', 'dl_avisos', 'dl_acesso', 'dl_admin'].forEach((k) => localStorage.removeItem(k));
  location.reload();
}

// O acesso confirma-se lendo a própria linha de allowed_users (a RLS só a
// devolve a quem a tem) — quem decide é a BD, não a UI. Sem rede, vale a
// última confirmação guardada neste telemóvel.
async function sbAposLogin() {
  let ok = null;
  try {
    ok = !!(await sbRpc('is_allowed'));
    EU_ADMIN = !!(await sbRpc('is_admin').catch(() => false));
    lsSet('dl_admin', EU_ADMIN);
  } catch (e) {
    if (/schema/i.test(e.message)) { mostrar('app'); toast('Falta expor o schema "disney" no Supabase (Settings › API).', 1); ok = true; }
    else ok = lsGet('dl_acesso', null) === euEmail() ? true : null;
  }
  if (ok === false) {
    $('sem-acesso-email').textContent = `Sessão iniciada como ${euEmail()}.`;
    mostrar('page-sem-acesso'); return;
  }
  if (ok) lsSet('dl_acesso', euEmail());
  mostrar('app');
  arrancarApp();
}

/* ── DADOS (plano, avisos) ───────────────────────────────────────────── */
let PLANO = lsGet('dl_plano', []);
let AVISOS = lsGet('dl_avisos', []);
let ULTIMA = lsGet('dl_ultima', null);
// Para ordenar, a hora de Lisboa conta como Paris −1h (é o mesmo instante).
const minParis = (it) => (it.hora ? hm2min(it.hora) + (it.fuso === 'Europe/Lisbon' ? 60 : 0) : 9999);
function ordenarPlano() {
  PLANO.sort((a, b) => (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : 0) || (minParis(a) - minParis(b)) || (a.ordem - b.ordem) || (a.id - b.id));
}
// Feito pela hora: o que ficou para trás conta como feito, sem ninguém marcar
// (e sem gravar: decide-se aqui, igual nos dois telemóveis). O "✓" à mão
// continua a valer (com a hora a que se marcou); o "não fizemos" grava-se
// (`nao_feito`) e fica riscado, com a nota, até se voltar a encaixar.
// Um item acaba no `fim`, senão quando começa o seguinte, sem passar a
// duração habitual do tipo (DUR); dura pelo menos 10 min.
const DUR = { voo: 30, transporte: 30, hotel: 20, atracao: 30, espetaculo: 30, personagem: 30,
  refeicao: 60, pausa: 30, reserva: 10, passeio: 45, outro: 30 };
function fimParis(it) {
  const ini = minParis(it);
  const f = it.fim ? hm2min(it.fim) + (it.fuso === 'Europe/Lisbon' ? 60 : 0) : NaN;
  if (f > ini) return f;
  const max = ini + (DUR[it.tipo] ?? 30);
  const prox = PLANO.find((x) => x.dia === it.dia && x.hora && x.id !== it.id && minParis(x) > ini);
  return prox ? Math.min(max, Math.max(minParis(prox), ini + 10)) : max;
}
// Só pela hora: futuro | agora (a decorrer) | passou. Sem hora, passa com o dia.
function estadoHora(it, a) {
  a = a || agoraEm(TZ);
  if (it.dia !== a.data) return it.dia < a.data ? 'passou' : 'futuro';
  if (!it.hora) return 'futuro';
  const ini = minParis(it);
  return a.min < ini ? 'futuro' : a.min < fimParis(it) ? 'agora' : 'passou';
}
// nao (não fizemos) | feito (à mão) | passou (conta como feito) | agora | futuro
const estadoDe = (it, a) => (it.nao_feito ? 'nao' : it.feito ? 'feito' : estadoHora(it, a));
const eFeito = (it, a) => { const e = estadoDe(it, a); return e === 'feito' || e === 'passou'; };
const ePorFazer = (it, a) => { const e = estadoDe(it, a); return e === 'futuro' || e === 'agora'; };
async function carregarPlano() {
  try {
    PLANO = await sbReq('GET', 'plano?select=*&order=dia,hora.nullslast,ordem,id');
    ordenarPlano(); lsSet('dl_plano', PLANO); semRede(false);
    return true;
  } catch (e) {
    if (e instanceof TypeError) semRede(true); else toast('Erro a ler o plano: ' + e.message, 1);
    return false;
  }
}
async function carregarAvisos() {
  try {
    const [a, u] = await Promise.all([
      sbReq('GET', 'avisos?select=id,criado_em,tipo,titulo,corpo,resultado,url&order=criado_em.desc&limit=60'),
      sbReq('GET', 'estado?select=valor&chave=eq.ultima').catch(() => []),
    ]);
    AVISOS = a || []; ULTIMA = u && u[0] ? u[0].valor : null;
    lsSet('dl_avisos', AVISOS); lsSet('dl_ultima', ULTIMA);
  } catch (e) { }
  pintarBadge();
}
function semRede(sim) { $('offline').hidden = !sim; }

/* ── AO VIVO (api.themeparks.wiki) ───────────────────────────────────────
   A fonte não oficial que lê a app da Disney (CORS aberto). O browser lê
   diretamente — a vigia no Supabase lê o mesmo para os avisos. Só tem as
   sessões de HOJE; os horários dos parques vêm para várias semanas. */
let LIVE = lsGet('dl_live', { at: 0, dlp: [], daw: [] });
let SCHED = lsGet('dl_sched', { at: 0, dlp: {}, daw: {} });
let ENT = new Map();
// Depois da hora de fecho do parque (o /schedule), as atrações ficam fechadas,
// diga o /live o que disser: em 11/12/2026 o parque fechou às 21:00 e às 23:00
// o /live ainda dava 31 atrações "a funcionar", com filas que mudavam (um
// evento à parte, com outro bilhete). depoisFecho: a hora a que o parque fechou.
function parqueFechou(cod, a) {
  const h = SCHED[cod]?.[a.data];
  return h && h.abre && h.fecha && hm2min(h.fecha) > hm2min(h.abre) && a.min >= hm2min(h.fecha) ? h.fecha : null;
}
// O catálogo das atrações e espetáculos que o /live já deu neste telemóvel
// (id → { n: nome, t: tipo, c: parque }): dá o nome ao que a fonte deixar de dar.
let CAT = lsGet('dl_cat', {});
function indexarLive() {
  ENT = new Map();
  const a = agoraEm(TZ);
  let novo = false;
  for (const cod of ['dlp', 'daw']) {
    const fechou = parqueFechou(cod, a);
    for (const e of LIVE[cod] || []) {
      const x = Object.assign({}, e, { parque: cod });
      if (fechou && x.entityType === 'ATTRACTION' && x.status === 'OPERATING') Object.assign(x, { status: 'CLOSED', queue: null, depoisFecho: fechou });
      ENT.set(e.id, x);
      if (e.name && (e.entityType === 'ATTRACTION' || e.entityType === 'SHOW') && CAT[e.id]?.n !== e.name) {
        CAT[e.id] = { n: e.name, t: e.entityType, c: cod }; novo = true;
      }
    }
  }
  if (novo) lsSet('dl_cat', CAT);
  // Pedido (12/12/2026): "porque é que não encontro o Let's Save Christmas com
  // a Minnie?" (ontem às 17:17 ainda o puseram como objetivo de hoje, às 10:40).
  // As Atrações, o Mapa, os Próximos, a lista dos objetivos e a folha só
  // conheciam o que vem no /live: o que a fonte lá não der num dia some de todo
  // o lado, mesmo com sessões no horário publicado. Agora entra também o que o
  // /schedule dele (HORAS) diz que tem sessões ou abre hoje, se se souber o
  // nome (o CAT, ou um item do plano): semLive, sem estado nem fila, e as
  // sessões são as do horário publicado (proxSessoes e atrDados já as usam).
  for (const [id, h] of Object.entries(HORAS.m)) {
    const d = h[a.data];
    if (ENT.has(id) || !d || !(d.s?.length || d.a)) continue;
    const it = CAT[id] ? null : PLANO.find((i) => i.entidade_id === id && (i.tipo === 'atracao' || i.tipo === 'espetaculo')
      && (i.parque === 'dlp' || i.parque === 'daw'));
    const c = CAT[id] || (it && { n: it.titulo, t: it.tipo === 'atracao' ? 'ATTRACTION' : 'SHOW', c: it.parque });
    if (c) ENT.set(id, { id, name: c.n, entityType: c.t, parque: c.c, status: null, semLive: true });
  }
}
async function carregarLive(forcar) {
  if (!forcar && Date.now() - LIVE.at < 90000) return false;
  try {
    const [a, b] = await Promise.all(['dlp', 'daw'].map((c) =>
      fetchCom(`${TP_API}/entity/${PARQUES[c].id}/live`).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })));
    LIVE = { at: Date.now(), dlp: a.liveData || [], daw: b.liveData || [] };
    lsSet('dl_live', LIVE); indexarLive();
    return true;
  } catch (e) { return false; }
}
async function carregarHorarios(forcar) {
  if (!forcar && Date.now() - SCHED.at < 30 * 60000 && Object.keys(SCHED.dlp || {}).length) return false;
  try {
    const out = { at: Date.now(), dlp: {}, daw: {} };
    await Promise.all(['dlp', 'daw'].map(async (c) => {
      const r = await fetchCom(`${TP_API}/entity/${PARQUES[c].id}/schedule`);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const s = await r.json();
      for (const e of s.schedule || []) {
        if (e.date < '2026-12-07' || e.date > '2026-12-14') continue;
        const d = out[c][e.date] = out[c][e.date] || {};
        if (e.type === 'OPERATING') { d.abre = hhmm(e.openingTime.slice(11)); d.fecha = hhmm(e.closingTime.slice(11)); }
        if (e.type === 'EXTRA_HOURS') { d.emAbre = hhmm(e.openingTime.slice(11)); d.emFecha = hhmm(e.closingTime.slice(11)); }
      }
    }));
    // (os dias da viagem que já passaram ficam: a fonte deixa de os dar)
    const hoje = agoraEm(TZ).data;
    for (const c of ['dlp', 'daw']) for (const [d, v] of Object.entries(SCHED[c] || {})) if (d < hoje && !out[c][d]) out[c][d] = v;
    SCHED = out; lsSet('dl_sched', SCHED);
    return true;
  } catch (e) { return false; }
}
// Os horários de cada atração e espetáculo, dia a dia: o /schedule de cada
// entidade traz as sessões e as horas de abertura das próximas semanas (o
// /live só tem as de hoje). Para os itens do plano e as atrações e os
// espetáculos dos dois parques (os Próximos de amanhã vêm daqui); guarda só
// os dias da viagem e o de hoje. Renova-se de 6 em 6 h
// (a puxar o ecrã, de hora a hora); um id novo no plano busca-se logo.
let HORAS = lsGet('dl_horas', { at: 0, m: {} });   // id → { dia: { s: ['13:15', …], a: '09:00', f: '20:00', p: [['09:00', '20:00']] } }
indexarLive();   // (aqui, e não logo a seguir a ele: precisa do HORAS)
let _horas = null;
async function carregarHoras(forcar) {
  if (_horas) return _horas;
  const ids = [...new Set([
    ...PLANO.filter((i) => i.entidade_id && i.tipo !== 'reserva').map((i) => i.entidade_id),
    ...['dlp', 'daw'].flatMap((c) => (LIVE[c] || []).filter((e) => e.entityType === 'ATTRACTION'
      || (e.entityType === 'SHOW' && !/^Reserved/i.test(e.name))).map((e) => e.id)),
    // e as que o /live já deu e hoje não dá (o CAT): o horário publicado é o que as mostra
    ...Object.keys(CAT).filter((id) => !/^Reserved/i.test(CAT[id].n)),
    // os restaurantes, depois de abrirem o separador Comer uma vez
    ...(lsGet('dl_comer_usou', 0) ? comidas().map((r) => r.id) : []),
  ])];
  const velho = Date.now() - HORAS.at > (forcar ? 60 : 360) * 60000;
  const buscar = ids.filter((id) => velho || !HORAS.m[id]);
  if (!buscar.length) return false;
  _horas = (async () => {
    const dias = new Set([...DIAS, agoraEm(TZ).data]);
    const m = {};
    for (const id of ids) if (HORAS.m[id]) m[id] = HORAS.m[id];   // se a nova falhar, fica a que havia
    let ok = 0;
    for (let i = 0; i < buscar.length; i += 6) {
      await Promise.all(buscar.slice(i, i + 6).map(async (id) => {
        try {
          const r = await fetchCom(`${TP_API}/entity/${id}/schedule`);
          if (!r.ok) throw new Error('HTTP ' + r.status);
          const h = {};
          for (const x of (await r.json()).schedule || []) {
            if (!dias.has(x.date) || !x.openingTime) continue;
            const o = h[x.date] || (h[x.date] = { s: [] });
            const a = x.openingTime.slice(11, 16), f = (x.closingTime || '').slice(11, 16);
            if (x.type === 'OPERATING') {
              if (!o.a || a < o.a) o.a = a; if (f && (!o.f || f > o.f)) o.f = f;
              if (f) (o.p || (o.p = [])).push([a, f]);   // os períodos (um restaurante fecha entre o almoço e o jantar)
            }
            else if (!o.s.includes(a)) o.s.push(a);      // "Performance Time": uma sessão
          }
          for (const o of Object.values(h)) { o.s.sort(); if (o.p) o.p.sort((x, y) => x[0].localeCompare(y[0])); }
          // os dias da viagem que já passaram ficam (a fonte já não os dá): são
          // as sessões que dão a hora oficial das feitas desses dias
          for (const [d, o] of Object.entries(HORAS.m[id] || {})) if (!h[d] && DIAS.includes(d) && d < agoraEm(TZ).data) h[d] = o;
          m[id] = h; ok++;
        } catch (e) { }
      }));
    }
    if (ok) { HORAS = { at: velho ? Date.now() : HORAS.at, m }; lsSet('dl_horas', HORAS); }
    return ok > 0;
  })();
  try { return await _horas; } finally { _horas = null; }
}
// As esperas habituais: médias por meia hora (hora de Paris) do que a vigia
// foi registando desde 8/12 (disney.esperas_tipicas). Renova de 30 em 30 min
// (a puxar o ecrã, de 5 em 5).
let ESP = lsGet('dl_esperas', { at: 0, m: {}, dias: 0 });   // id → { meia hora: minutos }
async function carregarEsperas(forcar) {
  if (Date.now() - ESP.at < (forcar ? 5 : 30) * 60000) return false;
  const r = await sbRpc('esperas_tipicas');
  const m = {};
  let dias = 0;
  for (const x of r || []) { m[x.entidade_id] = x.medias || {}; dias = Math.max(dias, x.dias || 0); }
  ESP = { at: Date.now(), m, dias };
  lsSet('dl_esperas', ESP);
  return true;
}
// A espera habitual a uma hora (em minutos do dia): a dessa meia hora, ou a
// das vizinhas.
function esperaTipica(id, min) {
  const o = ESP.m[id];
  if (!o || !Number.isFinite(min)) return null;
  const k = Math.floor(min / 30);
  if (o[k] != null) return o[k];
  const a = o[k - 1], b = o[k + 1];
  return a != null && b != null ? Math.round((a + b) / 2) : (a ?? b ?? null);
}
// Quando costuma haver menos e mais fila (só com 4 meias horas ou mais).
function esperaResumo(id) {
  const o = ESP.m[id];
  const v = o ? Object.entries(o).map(([k, w]) => ({ k: Number(k), w })).filter((x) => x.k >= 16 && x.k <= 44) : [];
  if (v.length < 4) return '';
  const hm = (k) => `${Math.floor(k / 2)}:${k % 2 ? '30' : '00'}`;
  const menos = v.reduce((a, x) => (x.w < a.w ? x : a)), mais = v.reduce((a, x) => (x.w > a.w ? x : a));
  if (mais.w - menos.w < 10) return `Costuma ter sempre ~${Math.round(v.reduce((a, x) => a + x.w, 0) / v.length)} min de espera.`;
  return `Costuma ter menos fila por volta das ${hm(menos.k)} (~${menos.w} min) e mais por volta das ${hm(mais.k)} (~${mais.w} min).`;
}
const espDiasTxt = () => (ESP.dias ? `média de ${ESP.dias} dia${ESP.dias > 1 ? 's' : ''} de registos da vigia` : 'registos da vigia');
function sessoesHoje(e) {
  const hoje = agoraEm(TZ).data;
  if (!e || !e.showtimes) return [];
  return [...new Set(e.showtimes.filter((s) => (s.startTime || '').slice(0, 10) === hoje).map((s) => s.startTime.slice(11, 16)))].sort();
}
function parqueAgora(cod) {
  const a = agoraEm(TZ), h = SCHED[cod] && SCHED[cod][a.data];
  if (!h || !h.abre) return { txt: 'sem horário', aberto: false };
  const ini = hm2min(h.emAbre || h.abre), fim = hm2min(h.fecha);
  if (a.min < ini) return { txt: `abre às ${h0(h.emAbre || h.abre)}`, aberto: false };
  if (a.min >= fim) return { txt: 'fechado', aberto: false };
  return { txt: `aberto até às ${h0(h.fecha)}`, aberto: true };
}
function horarioTxt(cod, dia) {
  const h = SCHED[cod] && SCHED[cod][dia];
  return h && h.abre ? `${h0(h.abre)}–${h0(h.fecha)}` : '—';
}
function emTxt(dia) {
  const h = ['dlp', 'daw'].map((c) => SCHED[c] && SCHED[c][dia]).find((x) => x && x.emAbre);
  return h ? h0(h.emAbre) : null;
}

/* ── METEOROLOGIA (api.open-meteo.com) ───────────────────────────────── */
let METEO = lsGet('dl_meteo', null);
async function carregarMeteo(forcar) {
  if (!forcar && METEO && Date.now() - METEO.at < 30 * 60000) return false;
  try {
    let r;
    try { r = await fetchCom(METEO_URL); } catch (e) { r = await fetchCom(METEO_URL); } // a rede do parque falha muito: uma segunda tentativa
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json();
    METEO = { at: Date.now(), hourly: d.hourly, daily: d.daily };
    lsSet('dl_meteo', METEO);
    return true;
  } catch (e) { return false; }
}
function meteoHora(dia, h) {
  if (!METEO) return null;
  const i = METEO.hourly.time.indexOf(`${dia}T${String(h).padStart(2, '0')}:00`);
  if (i < 0) return null;
  return { p: METEO.hourly.precipitation_probability[i] ?? 0, mm: METEO.hourly.precipitation[i] ?? 0,
    t: METEO.hourly.temperature_2m[i], c: METEO.hourly.weather_code[i] };
}
function meteoDia(dia) {
  if (!METEO) return null;
  const i = METEO.daily.time.indexOf(dia);
  if (i < 0) return null;
  const d = METEO.daily;
  return { min: Math.round(d.temperature_2m_min[i]), max: Math.round(d.temperature_2m_max[i]),
    p: d.precipitation_probability_max[i], mm: d.precipitation_sum[i], c: d.weather_code[i], sol: (d.sunset[i] || '').slice(11, 16) };
}
function emojiTempo(c, h) {
  const noite = h != null && (h < 8 || h >= 17);
  if (c === 0) return noite ? '🌙' : '☀️';
  if (c <= 2) return noite ? '🌙' : '🌤️';
  if (c === 3) return '☁️';
  if (c === 45 || c === 48) return '🌫️';
  if ((c >= 51 && c <= 57) || (c >= 80 && c <= 82)) return '🌦️';
  if (c >= 61 && c <= 67) return '🌧️';
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return '🌨️';
  if (c >= 95) return '⛈️';
  return '☁️';
}
function blocosChuva(dia) {
  const horas = [];
  for (let h = 8; h <= 22; h++) { const m = meteoHora(dia, h); if (m && m.p >= 50 && m.mm >= 0.1) horas.push(h); }
  const b = [];
  for (const h of horas) { const u = b[b.length - 1]; if (u && h === u[1]) u[1] = h + 1; else b.push([h, h + 1]); }
  return b.map(([a, z]) => `${a}h–${z}h`).join(', ');
}

/* ── NAVEGAÇÃO ───────────────────────────────────────────────────────
   Desde o build 28, seis separadores: 🎯 Plano (os objetivos do dia; o
   primeiro) · 🎠 Atrações · 🗺️ Mapa · ⏰ Próximos (o que tem hora marcada,
   pela ordem) · 🍽️ Comer · Mais. Os Avisos saíram da barra (pedido): abrem-se
   em Mais › Notificações e pelos push (#avisos). O Plano antigo (Agora/Agenda)
   e o Ao vivo saíram no build 21: o código fica (a tabela plano continua a
   ser onde se grava o "✓ já fizemos"), mas não se mostra. Os endereços
   antigos (#dia-…, #vivo) vão dar ao Plano e às Atrações. */
let TAB = 'plano';
let DIA = null;          // o dia aberto no ecrã do plano (já não se mostra)
let VIVO_P = 'daw';      // o parque aberto no Ao vivo (já não se mostra)
let VIVO_F = 'ela';      // filtro do Ao vivo: ela | todas | shows
let VIVO_ORD = lsGet('dl_vivo_ord', 'espera');   // ordem do Ao vivo: espera (ou a próxima sessão) | perto
let ATR_F = 'todas', ATR_Q = '';  // Atrações: filtro (todas | fav | ela | feitas) · pesquisa
// (a ordem das Atrações, ATR_O, está na secção ECRÃ ATRAÇÕES)
const TABS = ['plano', 'atr', 'mapa', 'prox', 'comer', 'avisos', 'mais'];
const comGps = (t) => t === 'plano' || t === 'atr' || t === 'mapa' || t === 'prox' || t === 'comer';
// O mapa a ecrã inteiro (a página não rola): o separador Mapa e o Comer em mapa.
const emMapa = () => TAB === 'mapa' || (TAB === 'comer' && COMER_V === 'mapa');
function tab(t, semScroll) {
  if (!TABS.includes(t)) t = 'plano';
  TAB = t;
  pararGeo(); agGeoParar();
  if (!comGps(t)) atrGeoParar();
  if (comGps(t)) lsSet('dl_tab', t);    // a app volta a abrir aqui
  document.querySelectorAll('.sec').forEach((s) => s.classList.toggle('on', s.id === 's-' + t));
  // (os Avisos já não têm botão: abrem-se a partir de Mais)
  document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.s === (t === 'avisos' ? 'mais' : t)));
  document.body.classList.toggle('em-mapa', emMapa());
  if (t === 'avisos') { lsSet('dl_avisos_vistos', AVISOS[0]?.id || 0); pintarBadge(); }
  renderAtual();
  if (!semScroll) window.scrollTo(0, 0);
  const h = '#' + t;
  if (location.hash !== h) history.replaceState(null, '', h);
}
function renderAtual() {
  if (TAB === 'plano') renderPlano();
  else if (TAB === 'atr') renderAtracoes();
  else if (TAB === 'mapa') renderMapa();
  else if (TAB === 'prox') renderProximos();
  else if (TAB === 'comer') renderComer();
  else if (TAB === 'avisos') renderAvisos();
  else renderMais();
}
function irParaHash(h) {
  h = h || location.hash;
  const t = (h || '').replace('#', '');
  if (/^dia/.test(t)) { tab('plano'); return; }      // um aviso push do plano antigo: o Plano (os objetivos)
  tab(TABS.includes(t) ? t : 'plano');
}
function pintarBadge() {
  const vistos = lsGet('dl_avisos_vistos', 0);
  const n = AVISOS.filter((a) => a.id > vistos).length;
  const b = $('nav-badge');          // (desde o build 28 não há: os Avisos saíram da barra)
  if (!b) return;
  b.hidden = !n || TAB === 'avisos';
  b.textContent = n > 9 ? '9+' : n;
}
let PASSADOS_ABERTO = false;    // a Agenda de hoje com o que já passou à vista
function escolherDia(d) { DIA = d; renderDia(); history.replaceState(null, '', '#dia-' + d); }

/* ── ECRÃ DO PLANO ───────────────────────────────────────────────────── */
function diaPorDefeito() {
  const h = agoraEm(TZ).data;
  if (DIAS.includes(h)) return h;
  return h < DIAS[0] ? DIAS[0] : DIAS[DIAS.length - 1];
}
function renderDia() {
  if (!DIA) DIA = diaPorDefeito();
  const agora = agoraEm(TZ);
  const hoje = agora.data;
  const faltam = Math.round((dUTC(DIAS[0]) - dUTC(hoje)) / 86400000);
  let html = '';

  const segVista = `<div class="seg vista">${[['agora', '🧭 Agora'], ['agenda', '🗓️ Agenda'], ['mapa', '🗺️ Mapa']].map(([v, t]) =>
    `<button type="button" class="${VISTA === v ? 'on' : ''}" onclick="mudarVista('${v}')">${t}</button>`).join('')}</div>`;
  if (VISTA === 'agora') { renderAgora(segVista); return; }

  html += '<div class="chips dias">' + DIAS.map((d) =>
    `<button type="button" class="chip${d === DIA ? ' on' : ''}${d === hoje ? ' hoje' : ''}" onclick="escolherDia('${d}')">${diaCurto(d)}</button>`).join('') + '</div>';
  html += segVista;
  if (VISTA === 'mapa') {
    $('s-dia').innerHTML = html + '<div id="mapa-slot" class="mapa-slot"></div>' + listaMapa(DIA === hoje);
    montarMapa();
    return;
  }

  if (faltam > 0) {
    html += `<div class="card contagem"><b>${faltam === 1 ? 'É amanhã! ✨' : `Faltam ${faltam} dias ✨`}</b>`
      + '<span>Voo TP432 às 8:15 de quinta, dia 10</span></div>';
  }

  // Parques + tempo
  const md = meteoDia(DIA);
  const em = emTxt(DIA);
  html += `<div class="card resumo-dia"><h2>${esc(diaLongo(DIA))}</h2><div class="parques">`;
  for (const c of ['dlp', 'daw']) {
    const st = DIA === hoje ? parqueAgora(c) : null;
    html += `<div class="pq"><span class="pq-ic">${PARQUES[c].ic}</span><span class="pq-tx"><b>${PARQUES[c].curto}</b>`
      + `<small>${horarioTxt(c, DIA)}${st ? ` · <i class="${st.aberto ? 'ok' : ''}">${esc(st.txt)}</i>` : ''}</small></span></div>`;
  }
  html += '</div>';
  if (em) html += `<div class="em">✨ Extra Magic Time (hóspedes Disney) a partir das ${em}</div>`;
  if (md) {
    const ch = blocosChuva(DIA);
    html += `<div class="tempo-dia">${emojiTempo(md.c)} <b>${md.min}–${md.max} °C</b> · `
      + (ch ? `<span class="chuva">🌧️ chuva ${ch}</span>` : 'sem chuva prevista') + ` · 🌇 ${md.sol}</div>`;
    let fita = '';
    for (let h = 8; h <= 22; h++) {
      const m = meteoHora(DIA, h);
      if (!m) continue;
      const agoraCls = DIA === hoje && Math.floor(agora.min / 60) === h ? ' agora' : '';
      fita += `<div class="fh${m.p >= 50 && m.mm >= 0.1 ? ' molhada' : ''}${agoraCls}"><small>${h}h</small><span>${emojiTempo(m.c, h)}</span>`
        + `<b>${Math.round(m.t)}°</b><i>${m.p}%</i></div>`;
    }
    if (fita) html += `<div class="fita">${fita}</div>`;
  } else {
    html += '<div class="tempo-dia mu">Previsão ainda a carregar…</div>';
  }
  html += '</div>';

  // Linha do tempo
  const itens = PLANO.filter((i) => i.dia === DIA);
  html += '<div class="linha">';
  let pusAgora = DIA !== hoje, pqAntes = null;
  // Hoje, o que já passou (3 ou mais) fica fechado numa linha: abre-se ao tocar.
  let nPass = 0;
  if (DIA === hoje) { const k = itens.findIndex((i) => !i.hora || ePorFazer(i, agora)); nPass = k < 0 ? itens.length : k; }
  if (nPass < 3) nPass = 0;
  itens.forEach((it, k) => {
    if (nPass && k === 0) html += `<details class="passados"${PASSADOS_ABERTO ? ' open' : ''} ontoggle="PASSADOS_ABERTO=this.open"><summary>✓ ${nPass} já passaram</summary>`;
    if (!pusAgora && minParis(it) > agora.min) { html += `<div class="agora-l"><span>agora · ${h0(agora.hm)}</span></div>`; pusAgora = true; }
    html += cartaoItem(it, DIA === hoje, it.parque !== pqAntes);   // o sítio (parque, hotel) só quando muda
    if (it.parque) pqAntes = it.parque;
    if (nPass && k === nPass - 1) html += '</details>';
  });
  if (!pusAgora && itens.length) html += `<div class="agora-l"><span>agora · ${h0(agora.hm)}</span></div>`;
  if (!itens.length) html += '<div class="vazio">Nada planeado para este dia.</div>';
  html += `<button type="button" class="btn-add" onclick="abrirItem(null,'${DIA}')">＋ Adicionar a ${esc(diaCurto(DIA))}</button></div>`;
  html += `<p class="rodape">${LIVE.at ? `Ao vivo ${haQuanto(LIVE.at)}` : ''}${METEO ? ` · Meteo ${haQuanto(METEO.at)}` : ''}</p>`;
  $('s-dia').innerHTML = html;
}

// O estado ao vivo de um item: espera/estado da atração, sessões do espetáculo.
function pillsVivo(it, eHoje) {
  const e = it.entidade_id ? ENT.get(it.entidade_id) : null;
  const pills = [];
  if (e && e.entityType === 'ATTRACTION') {
    // Uma pílula só: obras/parada/fechada; senão a espera — hoje, para o que
    // é já (até 45 min), a de agora; para o resto, a habitual à hora do plano
    // (do histórico da vigia).
    const ja = eHoje && (!it.hora || hm2min(it.hora) <= agoraEm(TZ).min + 45);
    if (!ePorFazer(it) || it.tipo === 'reserva') { /* nada */ }
    else if (e.status === 'REFURBISHMENT') pills.push('<span class="pill mau">🚧 em obras</span>');
    else if (eHoje && e.status === 'DOWN') pills.push('<span class="pill aviso">🟠 parada</span>');
    else if (eHoje && e.status === 'CLOSED' && ja) pills.push('<span class="pill">⚪ fechada</span>');
    else if (ja && e.status === 'OPERATING') {
      const w = e.queue?.STANDBY?.waitTime;
      pills.push(`<span class="pill bom">🟢 ${w != null ? w + ' min de fila agora' : 'a funcionar'}</span>`);
    } else if (it.hora) {
      const t = esperaTipica(e.id, hm2min(it.hora));
      if (t != null) pills.push(`<span class="pill tip" title="Espera habitual a esta hora (${espDiasTxt()})">⏱ ~${t} min de fila</span>`);
    }
  } else if (e && e.entityType === 'SHOW' && eHoje && it.tipo !== 'reserva' && ePorFazer(it)) {
    // As sessões vão na linha dos horários (horariosItem); aqui só o "não há".
    if (!sessoesHoje(e).length && e.status === 'CLOSED' && !HORAS.m[e.id]?.[it.dia]?.s?.length) pills.push('<span class="pill">sem sessões hoje (ainda?)</span>');
  }
  return pills;
}
// Os outros horários de um item, a pequenino: as sessões do espetáculo nesse
// dia (a do plano em negrito; hoje, as que já passaram riscadas) ou as horas
// da atração. Avisa quando a hora do plano não bate com elas e oferece o
// acerto num toque (a sessão mais perto, ou a hora a que abre).
function horariosItem(it, eHoje) {
  if (!it.entidade_id || it.tipo === 'reserva' || !ePorFazer(it)) return '';
  const h = HORAS.m[it.entidade_id]?.[it.dia];
  const e = eHoje ? ENT.get(it.entidade_id) : null;
  let s = h?.s || [];
  if (e) { const v = sessoesHoje(e); if (v.length) s = v; }   // hoje manda o ao vivo (se já tem as sessões)
  const plan = hhmm(it.hora);
  const ag = eHoje ? agoraEm(TZ).min : -1;
  const btn = (hm, txt) => (hm2min(hm) < ag ? ''
    : `<button type="button" class="acertar" onclick="event.stopPropagation();acertarHora(${Number(it.id)},'${hm}')">${txt} ${h0(hm)}</button>`);
  if (s.length) {
    const bate = !plan || s.includes(plan);
    let v = s, ini = 0;
    if (s.length > 5) {          // muitas sessões: só as mais perto da hora do plano
      const k = plan ? s.findIndex((t) => t >= plan) : 0;
      ini = Math.max(0, Math.min(s.length - 5, (k < 0 ? s.length : k) - 2));
      v = s.slice(ini, ini + 5);
    }
    const lista = (ini > 0 ? '… ' : '') + v.map((t) => `<i class="${t === plan ? 'esta' : ''}${hm2min(t) < ag ? ' passou' : ''}">${h0(t)}</i>`).join(' · ')
      + (ini + v.length < s.length ? ' …' : '');
    const sug = bate ? '' : sessaoPerto(s.filter((t) => hm2min(t) >= ag), plan);
    return `<div class="horas${bate ? '' : ' fora'}">${bate ? '🎭' : `⚠️ Às ${h0(plan)} não há sessão:`} ${lista}</div>`
      + (sug ? btn(sug, 'Acertar para as') : '');
  }
  if (h && h.a && h.f) {
    const m = hm2min(plan), hor = `${h0(h.a)}–${h0(h.f)}`;
    if (m < hm2min(h.a)) return `<div class="horas fora">⚠️ Só abre às ${h0(h.a)} · ${hor}</div>${btn(h.a, 'Passar para as')}`;
    if (m >= hm2min(h.f)) return `<div class="horas fora">⚠️ Já fechou · ${hor}</div>`;
    return '';                   // a horas: o horário está na folha da atração
  }
  return '';
}
// A sessão mais perto de uma hora (num empate, a mais tarde: chegar antes
// é melhor do que chegar depois).
function sessaoPerto(lista, hm) {
  const alvo = hm2min(hm);
  return lista.reduce((b, t) => (b == null || Math.abs(hm2min(t) - alvo) <= Math.abs(hm2min(b) - alvo) ? t : b), null);
}
async function acertarHora(id, hm) {
  const it = PLANO.find((x) => x.id === id);
  if (!it || !it.hora) return;
  const d = { hora: hm };
  if (it.fim) d.fim = somarMin(hhmm(it.fim), hm2min(hm) - hm2min(it.hora));
  try {
    const r = await sbReq('PATCH', `plano?id=eq.${id}`, d, { Prefer: 'return=representation' });
    const k = PLANO.findIndex((x) => x.id === id);
    if (k >= 0) PLANO[k] = (r && r[0]) || Object.assign({}, it, d);
    ordenarPlano(); lsSet('dl_plano', PLANO);
    toast(`Passou para as ${h0(hm)} ✓`);
    renderAtual();
    if (VER === id && !$('folha').hidden) verItem(id);
  } catch (e) { toast('Não consegui guardar: ' + e.message, 1); }
}
// Os tipos que valem a pena ligar a uma atração ou espetáculo oficial (dá o
// estado ao vivo, os horários do dia e os avisos da vigia).
const LIGAVEL = new Set(['atracao', 'espetaculo', 'personagem']);
const porLigar = (it) => !it.entidade_id && LIGAVEL.has(it.tipo);
function cartaoItem(it, eHoje, comLocal = true) {
  const [ic] = TIPOS[it.tipo] || TIPOS.outro;
  const est = estadoDe(it);
  const feito = est === 'feito' || est === 'passou', vem = est === 'futuro' || est === 'agora';
  const pills = pillsVivo(it, eHoje);
  if (vem && it.hora && it.fuso !== 'Europe/Lisbon' && it.parque !== 'aeroporto') {
    const m = meteoHora(it.dia, Math.floor(hm2min(it.hora) / 60));
    if (m && m.p >= 50 && m.mm >= 0.1) pills.push(`<span class="pill chuva">🌧️ ${m.p}%</span>`);
  }
  if (it.lembrar_min != null && vem) pills.push(`<span class="pill lem" title="Lembrete">🔔 ${it.lembrar_min ? it.lembrar_min + ' min' : 'na hora'}</span>`);
  if (it.fuso === 'Europe/Lisbon' && vem) pills.push('<span class="pill">🇵🇹 hora de Lisboa</span>');
  if (vem && porLigar(it)) pills.push('<span class="pill lig" title="Sem estado ao vivo nem avisos: toca para ligar">🔗 por ligar</span>');
  if (est === 'agora') pills.unshift('<span class="pill agora">▶ agora</span>');
  if (est === 'feito' && it.feito_em) pills.unshift(`<span class="pill bom">✓ feito ${feitoTxt(it, it.dia)}</span>`);
  if (est === 'nao') pills.unshift('<span class="pill mau">✗ não fizemos</span>');
  const f0 = it.entidade_id ? favDe(it.entidade_id) : '';
  const fav = f0 && !it.titulo.includes(f0) ? f0 : '';   // não repetir o que o título já tem
  const ck = feito ? ['✓', 'Feito — toca se não fizeram'] : est === 'nao' ? ['✗', 'Não fizemos'] : ['', 'Marcar como feito'];
  return `<div class="item t-${esc(it.tipo)}${feito ? ' feito' : est === 'nao' ? ' nao' : est === 'agora' ? ' agora' : ''}">
    <div class="it-hora">${it.hora ? h0(hhmm(it.hora)) : '—'}</div>
    <div class="it-dot">${ic}</div>
    <div class="it-corpo" onclick="abrirItem(${it.id})">
      <b>${esc(it.titulo)}${fav ? ' <span class="fav">' + fav + '</span>' : ''}</b>
      ${comLocal && it.parque && LOCAIS[it.parque] ? `<small class="local">${esc(LOCAIS[it.parque])}</small>` : ''}
      ${horariosItem(it, eHoje)}
      ${it.nota && !feito ? `<p class="nota">${esc(it.nota)}</p>` : ''}
      ${pills.length ? `<div class="pills">${pills.join('')}</div>` : ''}
    </div>
    <button type="button" class="it-check" aria-label="${ck[1]}" onclick="toqueCheck(${it.id})">${ck[0]}</button>
  </div>`;
}

// Quando ficou feito: "às 17:45" (no dia `dia`) ou "Sex 11 às 17:45"; sem
// a hora gravada (marcado antes de haver feito_em), a hora do plano.
function feitoTxt(it, dia) {
  const { d, hm } = horaFeita(it);
  if (!it.feito_em) return `${dia === it.dia ? '' : diaCurto(it.dia) + ' '}${hm ? h0(hm) : ''}`.trim();
  return `${d === dia ? '' : diaCurto(d) + ' '}às ${h0(hm)}`;
}
// ── a hora oficial de "já fizemos" (desde o build 26) ──
// Um espetáculo fez-se a uma das sessões desse dia: a última que já tinha
// começado. Uma atração (sem sessões) faz-se a um quarto de hora: o de antes.
// É o que se grava (fizemosAgora, venha de onde vier: o "Já fizemos, às", o
// "Fizemos" do mapa, o "Acabámos", o "a fazer agora" que acabou sozinho) e o
// que se mostra das que se gravaram antes com a hora do toque (um desfile das
// 17:45 marcado às 18:08). folga: uma sessão que começa daqui a ≤ N min conta.
const QUARTO = 15;
const sessoesDia = (e, dia) => (e ? proxSessoes(e, dia).map(hhmm) : []);
function horaOficial(e, dia, m, folga = 0) {
  const s = sessoesDia(e, dia).filter((t) => hm2min(t) <= m + folga);
  if (s.length) return { hm: s[s.length - 1], ses: true };
  return { hm: somarMin('00:00', Math.floor(m / QUARTO) * QUARTO), ses: false };
}
// { d: o dia, hm: a hora oficial, ses: é a de uma sessão } de um item feito.
// Um espetáculo sem sessões conhecidas para esse dia fica com a hora gravada.
function horaFeita(it) {
  const d = it.feito_em ? dataEmParis(it.feito_em) : it.dia;
  const hm = it.feito_em ? hmLocal(it.feito_em, TZ) : it.hora ? hhmm(it.hora) : '';
  const e = hm && it.entidade_id && (it.tipo === 'atracao' || it.tipo === 'espetaculo') ? ENT.get(it.entidade_id) : null;
  if (!e) return { d, hm, ses: false };
  const o = horaOficial(e, d, hm2min(hm));
  return o.ses || e.entityType === 'ATTRACTION' ? { d, ...o } : { d, hm, ses: false };
}
// O círculo à direita do cartão: o que ainda vem marca-se feito à mão (já
// fizemos, antes da hora); o que já está feito (pela hora ou à mão) pergunta
// "não fizeram?"; um "✓" posto por engano num item que ainda vem desfaz-se.
function toqueCheck(id) {
  const it = PLANO.find((x) => x.id === id);
  if (!it) return;
  const est = estadoDe(it);
  if (est === 'futuro' || est === 'agora') marcarFeito(id, true);
  else if (est === 'feito' && estadoHora(it) !== 'passou') marcarFeito(id, false);
  else if (est === 'nao') verItem(id);
  else abrirNaoFeito(id);
}
async function marcarFeito(id, sim, reabrir) {
  const it = PLANO.find((x) => x.id === id);
  if (!it) return;
  const antes = { feito: it.feito, feito_em: it.feito_em || null, nao_feito: !!it.nao_feito };
  const d = { feito: !!sim, feito_em: sim ? new Date().toISOString() : null, nao_feito: false };
  Object.assign(it, d); renderAtual();
  try {
    await sbReq('PATCH', `plano?id=eq.${id}`, d, { Prefer: 'return=minimal' }); lsSet('dl_plano', PLANO);
    if (reabrir) verItem(id);        // na folha do item: mostra-o já como ficou
  } catch (e) { Object.assign(it, antes); renderAtual(); toast('Não gravou: ' + e.message, 1); }
}

/* ── MAPA DO PLANO ───────────────────────────────────────────────────────
   O plano do dia num mapa. O sítio de cada item, por esta ordem: o que se
   escolheu à mão (lat/lng na BD) → SITIOS → a atração ou o restaurante na
   api.themeparks.wiki (/children, guardado uma semana) → o hotel. Os pedidos
   de fila virtual (tipo `reserva`) fazem-se na app oficial, onde quer que
   estejam: não vão ao mapa (a não ser que se lhes escolha um sítio).
   O mapa é UM só (MAPA, dentro de MAPA_W): cada renderDia muda-o de sítio
   para o novo #mapa-slot, sem perder o zoom nem a posição. */
let VISTA = lsGet('dl_vista', 'agora');    // agora | agenda | mapa
if (!lsGet('dl_vista13', 0)) { VISTA = 'agora'; lsSet('dl_vista', VISTA); lsSet('dl_vista13', 1); }
let LOCS = lsGet('dl_locs', { at: 0, m: {} });
let MAPA = null, MAPA_W = null, MAPA_CAMADA = null, MAPA_DIA = null, MAPA_ASSIN = '', MAPA_ABERTO = null;
let MAPA_MK = {};          // id do item → marcador
const GEO = { id: null, pos: null, mk: null, circ: null, centrou: false };

// m: id → [lat, lng] (atrações, espetáculos, restaurantes). r: os restaurantes,
// id → { n: nome, c: dlp | daw | vil } (vil: fora dos parques — a Disney
// Village e os hotéis —, se o destino da api.themeparks.wiki os tiver).
async function carregarLocais() {
  if (Object.keys(LOCS.m).length && LOCS.r && Date.now() - LOCS.at < 7 * 86400000) return false;
  const sitio = (c) => {
    const l = c.location;
    if (!l || l.latitude == null || l.longitude == null) return null;
    if (Math.abs(l.latitude - PONTO_GENERICO[0]) < 1e-5 && Math.abs(l.longitude - PONTO_GENERICO[1]) < 1e-5) return null;
    return [l.latitude, l.longitude];
  };
  try {
    const json = (u) => fetchCom(u).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    const rs = await Promise.all(['dlp', 'daw'].map((c) => json(`${TP_API}/entity/${PARQUES[c].id}/children`)));
    const m = {}, rest = {};
    rs.forEach((r, i) => {
      for (const c of r.children || []) {
        const q = sitio(c);
        if (q) m[c.id] = q;
        if (c.entityType === 'RESTAURANT' && c.name) rest[c.id] = { n: c.name, c: ['dlp', 'daw'][i] };
      }
    });
    // Fora dos parques: os restaurantes do destino que não são de nenhum parque
    // e ficam no resort (se a fonte não os tiver, fica sem eles).
    try {
      const pk = await json(`${TP_API}/entity/${PARQUES.dlp.id}`);
      if (pk.destinationId) {
        const d = await json(`${TP_API}/entity/${pk.destinationId}/children`);
        for (const c of d.children || []) {
          const q = sitio(c);
          if (c.entityType !== 'RESTAURANT' || !c.name || rest[c.id] || !q || metros(q, RESORT_C) > 2500) continue;
          m[c.id] = q; rest[c.id] = { n: c.name, c: 'vil' };
        }
      }
    } catch (e) { }
    LOCS = { at: Date.now(), m, r: rest }; lsSet('dl_locs', LOCS);
    return true;
  } catch (e) { return false; }
}
function posDe(it) {
  if (it.lat != null && it.lng != null) return { p: [it.lat, it.lng], nome: (it.parque && LOCAIS[it.parque]) || 'sítio escolhido' };
  if (it.tipo === 'reserva') return null;
  if (it.entidade_id) {
    const s = SITIOS[it.entidade_id];
    if (s) return { p: [s[0], s[1]], nome: s[2] };
    const l = LOCS.m[it.entidade_id];
    if (l) return { p: l, nome: ENT.get(it.entidade_id)?.name || LOCAIS[it.parque] || '' };
  }
  if (it.parque === 'hotel') return { p: HOTEL_POS, nome: 'Hotel Cheyenne' };
  return null;
}

let _leaflet = null;
function garantirLeaflet() {
  if (window.L) return Promise.resolve();
  if (_leaflet) return _leaflet;
  _leaflet = new Promise((ok, ko) => {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = 'vendor/leaflet/leaflet.css';
    document.head.appendChild(l);
    const s = document.createElement('script');
    s.src = 'vendor/leaflet/leaflet.js';
    s.onload = () => ok();
    s.onerror = () => { _leaflet = null; ko(new Error('Leaflet')); };
    document.head.appendChild(s);
  });
  return _leaflet;
}
const camadaMosaicos = (extra) => L.tileLayer(MAPA_TILES, Object.assign({
  maxZoom: 19, crossOrigin: 'anonymous',   // CORS: o service worker guarda-os sem o peso das respostas opacas
}, extra || {}));

function mudarVista(v) {
  VISTA = v; lsSet('dl_vista', v);
  if (v !== 'mapa') pararGeo();
  if (v !== 'agora') agGeoParar();
  window.scrollTo(0, 0);
  renderDia();
}

// Metros em linha reta entre dois pontos (chega para distâncias dentro do resort).
function metros(a, b) {
  const R = 6371000, r = Math.PI / 180;
  const x = (b[1] - a[1]) * r * Math.cos(((a[0] + b[0]) / 2) * r), y = (b[0] - a[0]) * r;
  return Math.sqrt(x * x + y * y) * R;
}
// A pé, com uma criança: caminho ≈ 1,3 × a linha reta, a ~4 km/h.
const minutosAPe = (m) => Math.max(1, Math.round((m * 1.3) / 67));

function listaMapa(eHoje) {
  const itens = PLANO.filter((i) => i.dia === DIA);
  if (!itens.length) return '<div class="vazio">Nada planeado para este dia.</div>';
  let antes = null;     // o último sítio com posição, para o tempo a pé
  return '<div class="mapa-lista">' + itens.map((it, k) => {
    const ps = posDe(it);
    const e = eHoje && it.entidade_id ? ENT.get(it.entidade_id) : null;
    let w = '';
    if (e && e.entityType === 'ATTRACTION') {
      const q = e.queue?.STANDBY?.waitTime;
      if (e.status === 'OPERATING' && q != null) w = `<span class="ml-w">${q} min</span>`;
      else if (e.status === 'DOWN') w = '<span class="ml-w mau">parada</span>';
    }
    let sub = 'sem sítio no mapa · toca para escolher';
    if (ps) {
      // "Peter Pan's Flight / Peter Pan's Flight" não diz nada: aí vai o parque.
      const nome = ps.nome && it.titulo.toLowerCase().includes(ps.nome.toLowerCase().slice(0, 12))
        ? (LOCAIS[it.parque] || '') : ps.nome;
      const d = antes ? metros(antes, ps.p) : 0;
      sub = esc(nome) + (d > 60 ? ` · 🚶 ~${minutosAPe(d)} min` : '');
      antes = ps.p;
    }
    const est = estadoDe(it);
    return `<button type="button" class="ml t-${esc(it.tipo)}${est === 'feito' || est === 'passou' ? ' feito' : est === 'nao' ? ' nao' : ''}${ps ? '' : ' sem'}" onclick="focarNoMapa(${it.id})">`
      + `<span class="ml-n">${k + 1}</span><span class="ml-h">${it.hora ? h0(hhmm(it.hora)) : '—'}</span>`
      + `<span class="ml-t"><b>${esc(it.titulo)}</b><small>${sub}</small></span>${w}</button>`;
  }).join('') + '</div>';
}

async function montarMapa() {
  try { await garantirLeaflet(); } catch (e) {
    const sl = $('mapa-slot');
    if (sl) sl.innerHTML = '<div class="vazio">O mapa precisa de rede da primeira vez que abre.</div>';
    return;
  }
  const slot = $('mapa-slot');
  if (!slot) return;                         // entretanto mudou de vista
  if (!MAPA_W) {
    MAPA_W = document.createElement('div');
    MAPA_W.className = 'mapa-w';
    MAPA_W.innerHTML = '<div class="mapa"></div><div class="mapa-bts">'
      + '<button type="button" aria-label="Ver o dia todo" onclick="mapaEnquadrar()">⤢</button>'
      + '<button type="button" aria-label="Onde estou" class="geo" onclick="mapaOndeEstou()">📍</button></div>';
  }
  slot.appendChild(MAPA_W);
  if (!MAPA) {
    MAPA = L.map(MAPA_W.firstChild, { zoomControl: false, minZoom: 14, maxBounds: [[48.845, 2.735], [48.895, 2.83]] });
    camadaMosaicos({ attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(MAPA);
    MAPA.attributionControl.setPrefix(false);
    MAPA_CAMADA = L.layerGroup().addTo(MAPA);
    MAPA.on('popupopen', (ev) => { MAPA_ABERTO = ev.popup._chave ?? null; });
    MAPA.on('popupclose', () => { MAPA_ABERTO = null; });
    MAPA.on('zoomend', () => desenharMarcadores(false));
    MAPA.fitBounds(RESORT);
  } else {
    MAPA.invalidateSize();
  }
  const novoDia = MAPA_DIA !== DIA;
  MAPA_DIA = DIA;
  desenharMarcadores(novoDia);
}

// Junta os itens cujos marcadores se tapariam ao zoom atual (a menos de ~30 px):
// de longe o castelo é um marcador "6·10·11", de perto separa-se. Cada grupo fica
// no sítio do seu primeiro item; a rota segue a ordem do plano.
const MK_JUNTAR_PX = 30;
function gruposDoDia() {
  const z = MAPA.getZoom();
  const grupos = [], rota = [];
  PLANO.filter((i) => i.dia === DIA).forEach((it, k) => {
    const ps = posDe(it);
    if (!ps) return;
    const px = MAPA.project(ps.p, z);
    let g = grupos.find((x) => x.px.distanceTo(px) < MK_JUNTAR_PX);
    if (!g) { g = { p: ps.p, px, itens: [] }; grupos.push(g); }
    g.itens.push({ it, n: k + 1, nome: ps.nome });
    if (rota[rota.length - 1] !== g) rota.push(g);
  });
  return { grupos, rota };
}
const rotuloGrupo = (ns) => (ns.length <= 3 ? ns.join('·') : `${ns[0]}·${ns[1]} +${ns.length - 2}`);

function desenharMarcadores(enquadrar) {
  if (!MAPA) return;
  if (enquadrar) mapaEnquadrar();
  const agora = agoraEm(TZ);
  const eHoje = DIA === agora.data;
  const itens = PLANO.filter((i) => i.dia === DIA);
  const prox = eHoje ? itens.find((i) => ePorFazer(i, agora) && i.hora && i.tipo !== 'reserva') : null;
  const { grupos, rota } = gruposDoDia();
  const desenho = grupos.map((g) => ({
    g,
    ids: g.itens.map((x) => x.it.id),
    cls: `mk t-${g.itens[0].it.tipo}${g.itens.every((x) => !ePorFazer(x.it, agora)) ? ' feito' : ''}${prox && g.itens.some((x) => x.it === prox) ? ' prox' : ''}`,
    rot: rotuloGrupo(g.itens.map((x) => x.n)),
    pop: popupGrupo(g, eHoje),
  }));
  // Só se redesenha o que mudou (o plano é redesenhado de minuto a minuto, e o zoom
  // só mexe nos marcadores quando junta ou separa algum).
  const assin = DIA + '|' + JSON.stringify(desenho.map((d) => [d.g.p, d.ids, d.cls, d.rot, d.pop]));
  if (assin === MAPA_ASSIN) return;
  MAPA_ASSIN = assin;
  const reabrir = MAPA_ABERTO;          // o 1.º item do popup que estava aberto
  MAPA_CAMADA.clearLayers(); MAPA_MK = {};
  if (rota.length > 1) {
    L.polyline(rota.map((g) => g.p), { color: '#3b2d6e', weight: 3, opacity: .5, dashArray: '1 8', lineCap: 'round', interactive: false })
      .addTo(MAPA_CAMADA);
  }
  let abrir = null;
  for (const d of desenho) {
    const mk = L.marker(d.g.p, {
      icon: L.divIcon({ className: 'mk-w', html: `<div class="${d.cls}">${d.rot}</div>`, iconSize: [0, 0] }),
      zIndexOffset: d.cls.includes(' prox') ? 1000 : 0,
      keyboard: false,
    }).addTo(MAPA_CAMADA);
    const pp = L.popup({ maxWidth: 260, minWidth: 200, closeButton: false, autoPanPadding: [16, 16] }).setContent(d.pop);
    pp._chave = d.ids[0];
    mk.bindPopup(pp);
    for (const id of d.ids) MAPA_MK[id] = mk;
    if (reabrir != null && d.ids.includes(reabrir)) abrir = mk;
  }
  if (abrir) setTimeout(() => abrir.openPopup(), 0);
}

function popupGrupo(g, eHoje) {
  // Um sítio só: vai no topo. Sítios vizinhos juntos pelo zoom: cada item diz o seu.
  const umSitio = g.itens.every((x) => x.nome === g.itens[0].nome);
  return '<div class="pp">' + (umSitio ? `<small class="pp-sitio">📍 ${esc(g.itens[0].nome || '')}</small>` : '')
    + g.itens.map(({ it, n, nome }) => {
      const pills = pillsVivo(it, eHoje);
      const est = estadoDe(it);
      return `<div class="pp-it t-${esc(it.tipo)}${est === 'feito' || est === 'passou' ? ' feito' : est === 'nao' ? ' nao' : ''}" onclick="abrirItem(${it.id})">`
        + `<span class="pp-n">${n}</span><div><b>${it.hora ? h0(hhmm(it.hora)) + ' · ' : ''}${esc(it.titulo)}</b>`
        + (umSitio ? '' : `<small class="pp-sitio">📍 ${esc(nome || '')}</small>`)
        + `${pills.length ? `<div class="pills">${pills.join('')}</div>` : ''}<span class="pp-abrir">Abrir ›</span></div></div>`;
    }).join('') + `<a class="pp-ir" href="${gmapsAPe(g.p)}" target="_blank" rel="noopener">🚶 Ir a pé · Google Maps</a></div>`;
}
// Caminho a pé no Google Maps até um ponto (sai de onde o telemóvel está).
const gmapsAPe = (p) => `https://www.google.com/maps/dir/?api=1&destination=${(+p[0]).toFixed(6)},${(+p[1]).toFixed(6)}&travelmode=walking`;
const btnGmaps = (p) => `<a class="btn-gmaps" href="${gmapsAPe(p)}" target="_blank" rel="noopener">🚶 Ir a pé · Google Maps</a>`;
// Os ícones das folhas (traço de 2 px, na cor do texto; `cheio` pinta-os por dentro).
const IC = {
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  ir: '<path d="M3 11 21 3l-8 18-2-8z"/>',
  mapa: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  estrela: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/>',
  sino: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  calendario: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  altura: '<path d="M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4"/>',
  fila: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20c0-3-1.8-5.2-4.5-5.8"/>',
  chama: '<path d="M12 21c-4 0-7-2.7-7-6.5 0-3.4 2.4-5.4 3.6-7.6.4 1.6 1.4 2.7 2.4 3.1C11 6.7 12.6 4.6 15 3c-.4 3 1 5 2.4 6.8 1 1.3 1.6 2.8 1.6 4.7 0 3.8-3 6.5-7 6.5z"/>',
  bilhete: '<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v8a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2z"/><path d="M14 6v2m0 3v2m0 3v2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  foto: '<path d="M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9"/><path d="M19 3v4.5h-4.5M5 21v-4.5h4.5"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  alvo: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  garfo: '<path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 21V3c-2.5 1.5-3.5 4-3.5 7.5V13H17"/>',
};
const ic = (n, c = '') => `<svg class="ic${c ? ' ' + c : ''}" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || ''}</svg>`;

function mapaEnquadrar() {
  if (!MAPA) return;
  const pts = PLANO.filter((i) => i.dia === DIA).map(posDe).filter(Boolean).map((x) => x.p);
  // O hotel fica a 1 km dos parques: se houver parque que chegue, enquadra-se o parque.
  const noParque = pts.filter((p) => !(p[0] === HOTEL_POS[0] && p[1] === HOTEL_POS[1]));
  const usar = noParque.length >= 2 ? noParque : pts;
  if (usar.length >= 2) MAPA.fitBounds(usar, { padding: [40, 40], maxZoom: 18 });
  else if (usar.length === 1) MAPA.setView(usar[0], 17);
  else MAPA.fitBounds(RESORT);
}

function focarNoMapa(id) {
  const it = PLANO.find((x) => x.id === id);
  const ps = it && posDe(it);
  if (!ps || !MAPA) { abrirItem(id); return; }
  window.scrollTo({ top: 0, behavior: 'smooth' });
  // O zoom pode separar o grupo: o popup abre-se no fim, já no marcador certo.
  MAPA.once('moveend', () => { desenharMarcadores(false); MAPA_MK[id]?.openPopup(); });
  MAPA.setView(ps.p, Math.max(MAPA.getZoom(), 17));
}

function mapaOndeEstou() {
  if (!navigator.geolocation) { toast('Este telemóvel não dá a localização.', 1); return; }
  if (GEO.pos && MAPA) MAPA.setView(GEO.pos, Math.max(MAPA.getZoom(), 17));
  if (GEO.id != null) return;
  GEO.centrou = false;
  MAPA_W?.querySelector('.geo')?.classList.add('on');
  GEO.id = navigator.geolocation.watchPosition((p) => {
    GEO.pos = [p.coords.latitude, p.coords.longitude];
    rastoJuntar(GEO.pos, p.coords.accuracy);
    if (!MAPA) return;
    const acc = Math.min(p.coords.accuracy || 30, 300);
    if (!GEO.mk) {
      GEO.circ = L.circle(GEO.pos, { radius: acc, stroke: false, fillColor: '#2f7cf6', fillOpacity: .15, interactive: false }).addTo(MAPA);
      GEO.mk = L.circleMarker(GEO.pos, { radius: 7, color: '#fff', weight: 3, fillColor: '#2f7cf6', fillOpacity: 1, interactive: false }).addTo(MAPA);
    } else { GEO.mk.setLatLng(GEO.pos); GEO.circ.setLatLng(GEO.pos).setRadius(acc); }
    if (!GEO.centrou) {
      GEO.centrou = true;
      if (L.latLngBounds(RESORT).pad(0.5).contains(GEO.pos)) MAPA.setView(GEO.pos, Math.max(MAPA.getZoom(), 17));
      else toast('Ainda estás longe da Disneyland 🙂');
    }
  }, (err) => {
    pararGeo();
    toast(err.code === 1 ? 'Sem autorização para a localização (Definições › Safari › Localização).' : 'Não consegui a localização.', 1);
  }, { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 });
}
function pararGeo() {
  if (GEO.id != null && navigator.geolocation) navigator.geolocation.clearWatch(GEO.id);
  GEO.id = null; GEO.pos = null;
  if (GEO.mk) { GEO.mk.remove(); GEO.circ.remove(); GEO.mk = null; GEO.circ = null; }
  MAPA_W?.querySelector('.geo')?.classList.remove('on');
}

/* ── AGORA (o percurso) ──────────────────────────────────────────────────
   No dia da viagem, o mais simples possível, para quem está no parque: o que
   está a decorrer, o PRÓXIMO sítio (a que horas, a quantos minutos a pé, a
   que horas sair, e o caminho no Google Maps) e um mapa só com o que falta:
   onde estão (o ponto azul, se o telemóvel deixar) → o próximo → o seguinte.
   O que já passou não aparece. O resto do dia vem por baixo, como uma linha
   de metro, com os minutos a pé entre cada sítio. O mapa é UM só (AG.w),
   mudado de sítio a cada desenho, como o do plano. */
const AG = { w: null, map: null, camada: null, eu: null, euCirc: null, linhaEu: null, assin: '', enq: '',
  geo: null, pos: null, acc: null, at: 0, perm: null, desenhadoEm: null, ini: null, alvo: null };
const RESORT_C = [48.8694, 2.7820];
// Onde estão, se o GPS os pôs no resort (a menos de 3 km do meio).
const agPerto = () => (AG.pos && Date.now() - AG.at < 300000 && metros(AG.pos, RESORT_C) < 3000 ? AG.pos : null);
const minHm = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
function faltaTxt(m) {
  if (m <= 0) return 'agora';
  if (m < 60) return `daqui a ${m} min`;
  return `daqui a ${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}`;
}
// "Peter Pan's Flight / Peter Pan's Flight" não diz nada: aí vai o parque.
function nomeSitio(it, ps) {
  if (!ps) return '';
  return ps.nome && it.titulo.toLowerCase().includes(ps.nome.toLowerCase().slice(0, 12)) ? (LOCAIS[it.parque] || '') : (ps.nome || '');
}
// O sítio, só quando diz alguma coisa: um nome próprio (o palco, a zona), ou
// o parque quando muda (ir para o Adventure World).
function ondeAg(it, ps, pqAntes) {
  const n = nomeSitio(it, ps);
  if (n && !Object.values(LOCAIS).includes(n)) return n;
  return it.parque && it.parque !== pqAntes && LOCAIS[it.parque] && it.parque !== 'aeroporto' ? LOCAIS[it.parque] : '';
}
const distTxt = (m) => { const c = m * 1.3; return c < 1000 ? Math.max(10, Math.round(c / 10) * 10) + ' m' : (c / 1000).toFixed(1).replace('.', ',') + ' km'; };

// O que falta de hoje: o item a decorrer, os que vêm (sem os riscados nem os
// já feitos à mão), os sem hora ("se der tempo") e o último sítio por onde
// passaram (de onde se conta o caminho quando não há GPS).
function agoraDoDia(a) {
  const itens = PLANO.filter((i) => i.dia === a.data && !i.nao_feito);
  const atual = itens.find((i) => i.hora && estadoDe(i, a) === 'agora') || null;
  const prox = itens.filter((i) => i.hora && estadoDe(i, a) === 'futuro');
  const semHora = itens.filter((i) => !i.hora && !i.feito);
  const antes = itens.filter((i) => i.hora && eFeito(i, a) && posDe(i)).pop() || null;
  return { atual, prox, semHora, antes };
}

function renderAgora(html) {
  const a = agoraEm(TZ);
  if (!DIAS.includes(a.data)) {
    $('s-dia').innerHTML = html + `<div class="card ag-fora"><b>🧭 Agora</b><p class="mu">${a.data < DIAS[0]
      ? 'No dia da viagem, aqui aparece o próximo sítio, a que horas sair e o caminho no mapa.'
      : 'A viagem acabou. Até à próxima! ✨'}</p></div>`;
    return;
  }
  DIA = a.data;
  const { atual, prox, semHora, antes } = agoraDoDia(a);
  const eu = agPerto();
  const pAtual = atual ? posDe(atual) : null;
  const longeDoAtual = !!(eu && pAtual && metros(eu, pAtual.p) > 150);
  // De onde se conta o caminho para o próximo: do sítio do que está a decorrer
  // (é de lá que vão sair), senão de onde estão, senão do último sítio.
  const de = pAtual ? { p: pAtual.p, txt: atual.titulo, eu: false }
    : eu ? { p: eu, txt: 'onde estão', eu: true }
    : antes ? { p: posDe(antes).p, txt: antes.titulo, eu: false } : null;
  const pqAgora = (atual || antes)?.parque || null;

  html += `<div class="ag-cab"><b>${esc(diaLongo(a.data))}</b><span>${h0(a.hm)}</span></div>`;

  // Onde estão (o GPS): o botão, quando ainda não deixaram.
  if (!eu) {
    html += AG.perm === 'denied'
      ? '<p class="ag-gps mu">📍 Sem acesso à localização (Definições › Privacidade › Localização › Safari).</p>'
      : AG.geo != null ? '<p class="ag-gps mu">📍 A procurar onde estão…</p>'
      : `<button type="button" class="ag-gps-bt" onclick="agGeoIniciar(true)">📍 Mostrar onde estou no mapa</button>`;
  }

  html += rastoCartao();

  // ▶ A decorrer
  if (atual) {
    const fim = fimParis(atual);
    const d = longeDoAtual ? metros(eu, pAtual.p) : null;
    html += `<div class="card ag-atual t-${esc(atual.tipo)}"><small class="ag-et">▶ Agora · até às ${minHm(fim)}</small>
      <div class="ag-tit" onclick="verItem(${atual.id})">${(TIPOS[atual.tipo] || TIPOS.outro)[0]} <b>${esc(atual.titulo)}</b></div>
      ${pAtual && (ondeAg(atual, pAtual, antes?.parque) || d != null) ? `<small class="mu">${[ondeAg(atual, pAtual, antes?.parque) ? '📍 ' + esc(ondeAg(atual, pAtual, antes?.parque)) : '', d != null ? `🚶 ${minutosAPe(d)} min daqui` : ''].filter(Boolean).join(' · ')}</small>` : ''}
      <div class="ag-bts">${d != null ? `<a class="btn-gmaps" href="${gmapsAPe(pAtual.p)}" target="_blank" rel="noopener">🚶 Ir a pé</a>` : ''}
        <button type="button" class="btn-sec" onclick="marcarFeito(${atual.id}, true)">✓ Já fizemos</button>
        <button type="button" class="btn-sec btn-nao" onclick="agSaltar(${atual.id})">✗ Saltar</button></div></div>`;
  }

  // ➜ A seguir (o cartão grande)
  const nx = prox[0];
  if (nx) {
    const ps = posDe(nx);
    const falta = minParis(nx) - a.min;
    const d = ps && de ? metros(de.p, ps.p) : null;
    const ape = d != null && d > 80 ? minutosAPe(d) : null;
    let sair = '';
    if (nx.tipo === 'reserva') sair = '<div class="ag-sair">📲 É na app oficial da Disney (no telemóvel).</div>';
    else if (ape != null) {
      const s = minParis(nx) - ape - 3;          // 3 min de folga
      const desde = `<small>${distTxt(d)} desde ${de.eu ? 'onde estão' : esc(de.txt)}</small>`;
      sair = s - a.min <= 0
        ? `<div class="ag-sair ja">🚶 Saiam já · ${ape} min a pé${desde}</div>`
        : s - a.min <= 90
          ? `<div class="ag-sair">🚶 Saiam às <b>${minHm(s)}</b> · ${ape} min a pé${desde}</div>`
          : `<div class="ag-sair">🚶 ${ape} min a pé${desde}</div>`;
    } else if (ps && d != null) sair = `<div class="ag-sair">📍 ${de.eu ? 'Estão mesmo ao lado' : 'É ali ao lado'}</div>`;
    const pills = pillsVivo(nx, true).filter((p) => !p.includes('pill lem'));
    html += `<div class="card ag-prox t-${esc(nx.tipo)}"><small class="ag-et">${atual ? 'A seguir' : 'Próximo'} · ${faltaTxt(falta)}</small>
      <div class="ag-linha1"><span class="ag-hora">${h0(hhmm(nx.hora))}${ps ? '<i class="ag-pn">1</i>' : ''}</span>
        <div class="ag-tit" onclick="verItem(${nx.id})">${(TIPOS[nx.tipo] || TIPOS.outro)[0]} <b>${esc(nx.titulo)}</b>${favDe(nx.entidade_id) && !nx.titulo.includes(favDe(nx.entidade_id)) ? ' ' + favDe(nx.entidade_id) : ''}
        ${ondeAg(nx, ps, pqAgora) ? `<small>📍 ${esc(ondeAg(nx, ps, pqAgora))}</small>` : ''}</div></div>
      ${sair}${horariosItem(nx, true)}${pills.length ? `<div class="pills">${pills.join('')}</div>` : ''}
      ${nx.nota ? `<p class="ag-nota">${esc(nx.nota)}</p>` : ''}
      <div class="ag-bts">${ps ? `<a class="btn-gmaps grande" href="${gmapsAPe(ps.p)}" target="_blank" rel="noopener">🚶 Ir a pé · Google Maps</a>` : ''}
        <button type="button" class="btn-sec" onclick="verItem(${nx.id})">Detalhes</button>
        <button type="button" class="btn-sec" onclick="marcarFeito(${nx.id}, true)">✓ Já fizemos</button>
        <button type="button" class="btn-sec btn-nao" onclick="agSaltar(${nx.id})">✗ Saltar</button></div></div>`;
  } else {
    // Acabou o dia: o caminho para o hotel e o que há amanhã.
    const amanha = DIAS.find((x) => x > a.data);
    const pa = amanha ? PLANO.find((i) => i.dia === amanha && i.hora && !i.nao_feito) : null;
    html += `<div class="card ag-prox ag-fim"><small class="ag-et">${atual ? 'Depois disto' : 'Por hoje'}</small>
      <div class="ag-tit">🏨 <b>Voltar ao Hotel Cheyenne</b></div>
      ${de ? `<div class="ag-sair">🚶 ~${minutosAPe(metros(de.p, HOTEL_POS))} min a pé desde ${esc(de.txt)}</div>` : ''}
      ${pa ? `<p class="ag-nota">Amanhã: <b>${h0(hhmm(pa.hora))}</b> ${esc(pa.titulo)}</p>` : ''}
      <div class="ag-bts"><a class="btn-gmaps grande" href="${gmapsAPe(HOTEL_POS)}" target="_blank" rel="noopener">🚶 Ir a pé para o hotel</a></div></div>`;
  }

  // O mapa do percurso
  html += '<div id="ag-slot" class="mapa-slot"></div>';

  // ⋯ Depois (a linha de metro)
  const resto = prox.slice(1);
  if (resto.length) {
    html += '<h3 class="ag-sec">Depois</h3><div class="ag-metro">';
    let pAnt = nx ? posDe(nx) : null, pqAnt = nx ? nx.parque : pqAgora;
    resto.forEach((it, k) => {
      const ps = posDe(it);
      if (ps && pAnt) {
        const d = metros(pAnt.p, ps.p);
        if (d > 80) html += `<div class="ag-perna">🚶 ${minutosAPe(d)} min</div>`;
      }
      if (ps) pAnt = ps;
      const onde = ondeAg(it, ps, pqAnt);
      if (it.parque) pqAnt = it.parque;
      const pill = pillsVivo(it, true).filter((p) => !p.includes('pill lem'))[0] || '';
      html += `<button type="button" class="ag-par t-${esc(it.tipo)}" onclick="verItem(${it.id})">
        <span class="ag-ph">${h0(hhmm(it.hora))}</span><span class="ag-pn">${k + 2}</span>
        <span class="ag-pt"><b>${(TIPOS[it.tipo] || TIPOS.outro)[0]} ${esc(it.titulo)}</b>${onde ? `<small>📍 ${esc(onde)}</small>` : ''}${pill}</span></button>`;
    });
    html += '</div>';
  }
  if (semHora.length) {
    html += `<h3 class="ag-sec">Se der tempo</h3><div class="chips ag-sem">${semHora.map((i) =>
      `<button type="button" class="chip" onclick="verItem(${i.id})">${(TIPOS[i.tipo] || TIPOS.outro)[0]} ${esc(i.titulo)}</button>`).join('')}</div>`;
  }
  html += `<div class="ag-fundo"><button type="button" class="btn-sec" onclick="mudarVista('agenda')">🗓️ Ver o dia todo</button>
    <button type="button" class="btn-sec" onclick="abrirIA(null)">✨ Mudar o resto do dia</button></div>`;
  html += `<p class="rodape">${LIVE.at ? `Filas ${haQuanto(LIVE.at)}` : ''}${eu && AG.at ? ` · 📍 ${haQuanto(AG.at)}` : ''}</p>`;
  $('s-dia').innerHTML = html;

  // As paragens no mapa: ▶ o que decorre, 1 o próximo, 2, 3… (os números são
  // os da lista). O caminho de agora (cheio, azul) vai de onde estão — ou do
  // sítio do que está a decorrer — até ao destino; o resto, tracejado.
  const paragens = [];
  if (pAtual) paragens.push({ it: atual, p: pAtual.p, rot: '▶', cls: 'atual' });
  prox.forEach((it, k) => { const ps = posDe(it); if (ps) paragens.push({ it, p: ps.p, rot: String(k + 1), cls: k === 0 ? 'prox' : '' }); });
  const alvo = longeDoAtual ? pAtual.p : nx && posDe(nx) ? posDe(nx).p : (!nx ? HOTEL_POS : null);
  const ini = eu || (pAtual ? pAtual.p : antes ? posDe(antes).p : null);
  if (!nx) paragens.push({ it: null, p: HOTEL_POS, rot: '🏨', cls: 'hotel' });
  AG.ini = ini; AG.alvo = alvo; AG.paragens = paragens;
  montarAgMapa(paragens);
  agGeoAuto();
}

// Saltar: fica riscado no plano ("não fizemos"); desfaz-se na folha do item.
async function agSaltar(id) {
  const it = PLANO.find((x) => x.id === id);
  if (!it) return;
  if (!confirm(`Saltar «${it.titulo}»?\n\nFica riscado no plano (dá para voltar atrás no item).`)) return;
  if (await gravarNaoFeito(id)) toast('Saltado ✓');
}

async function montarAgMapa(paragens) {
  try { await garantirLeaflet(); } catch (e) {
    const sl = $('ag-slot');
    if (sl) sl.innerHTML = '<div class="vazio">O mapa precisa de rede da primeira vez que abre.</div>';
    return;
  }
  const slot = $('ag-slot');
  if (!slot) return;
  if (!AG.w) {
    AG.w = document.createElement('div');
    AG.w.className = 'mapa-w';
    AG.w.innerHTML = '<div class="mapa ag-mapa"></div><div class="mapa-bts">'
      + '<button type="button" aria-label="Ver o percurso" onclick="agEnquadrar()">⤢</button>'
      + '<button type="button" aria-label="Onde estou" class="geo" onclick="agOndeEstou()">📍</button></div>';
  }
  slot.appendChild(AG.w);
  if (!AG.map) {
    AG.map = L.map(AG.w.firstChild, { zoomControl: false, minZoom: 14, maxBounds: [[48.845, 2.735], [48.895, 2.83]] });
    camadaMosaicos({ attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(AG.map);
    AG.map.attributionControl.setPrefix(false);
    AG.camada = L.layerGroup().addTo(AG.map);
    AG.map.fitBounds(RESORT);
  } else AG.map.invalidateSize();
  agDesenhar(paragens);
}

function agDesenhar(paragens) {
  if (!AG.map) return;
  // Paragens no mesmo sítio (a menos de 25 m) num marcador só: "4·5".
  const grupos = [];
  for (const s of paragens) {
    const g = grupos.find((x) => metros(x.p, s.p) < 25);
    if (g) { g.rot.push(s.rot); g.ids.push(s.it?.id); if (s.cls) g.cls = g.cls || s.cls; } else grupos.push({ p: s.p, rot: [s.rot], ids: [s.it?.id], cls: s.cls, tipo: s.it?.tipo || 'hotel' });
  }
  const assin = JSON.stringify([grupos.map((g) => [g.p, g.rot, g.cls, g.tipo]), AG.alvo, AG.ini && !agPerto() ? AG.ini : null]);
  if (assin !== AG.assin) {
    AG.assin = assin;
    AG.camada.clearLayers(); AG.linhaEu = null;
    // O resto do percurso, tracejado, pela ordem das paragens.
    const cadeia = paragens.map((s) => s.p);
    if (cadeia.length > 1) {
      L.polyline(cadeia, { color: '#3b2d6e', weight: 4, opacity: .55, dashArray: '2 10', lineCap: 'round', interactive: false }).addTo(AG.camada);
    }
    for (const g of grupos) {
      const mk = L.marker(g.p, {
        icon: L.divIcon({ className: 'mk-w', html: `<div class="mk ag t-${esc(g.tipo)}${g.cls ? ' ' + g.cls : ''}">${g.rot.join('·')}</div>`, iconSize: [0, 0] }),
        zIndexOffset: g.cls === 'prox' ? 1000 : g.cls === 'atual' ? 900 : 0, keyboard: false,
      }).addTo(AG.camada);
      const id = g.ids.find((x) => x != null);
      if (id != null) mk.on('click', () => verItem(id));
    }
  }
  agLinhaEu();
  // Enquadra quando o destino muda (não a cada passo: podem ter mexido no mapa).
  const enq = JSON.stringify([AG.alvo, paragens.slice(0, 3).map((s) => s.p), !!agPerto()]);
  if (enq !== AG.enq) { AG.enq = enq; agEnquadrar(); }
}
// O caminho de agora: de onde estão (ou de onde vêm) até ao destino, a cheio.
function agLinhaEu() {
  if (!AG.map) return;
  const ini = agPerto() || AG.ini;
  if (!ini || !AG.alvo || metros(ini, AG.alvo) < 30) { if (AG.linhaEu) { AG.linhaEu.remove(); AG.linhaEu = null; } return; }
  if (!AG.linhaEu) AG.linhaEu = L.polyline([ini, AG.alvo], { color: '#2f7cf6', weight: 6, opacity: .85, lineCap: 'round', interactive: false }).addTo(AG.camada);
  else AG.linhaEu.setLatLngs([ini, AG.alvo]);
}
function agEnquadrar() {
  if (!AG.map) return;
  // de onde estão ao destino, e as paragens seguintes (para se ver o que vem)
  const pts = [agPerto() || AG.ini, AG.alvo, ...(AG.paragens || []).slice(0, 3).map((s) => s.p)].filter(Boolean);
  const b = L.latLngBounds(pts);
  if (pts.length >= 2 && b.isValid()) AG.map.fitBounds(b, { paddingTopLeft: [40, 44], paddingBottomRight: [64, 40], maxZoom: 18 });
  else if (pts.length === 1) AG.map.setView(pts[0], 17);
  else AG.map.fitBounds(RESORT);
}
function agOndeEstou() {
  if (AG.pos && AG.map) AG.map.setView(AG.pos, Math.max(AG.map.getZoom(), 17));
  agGeoIniciar(true);
}

// O GPS desta vista: liga sozinho se já deram autorização (senão, no botão),
// e só enquanto a vista está à frente. Partilha a posição com o Ao vivo e a IA.
async function agGeoAuto() {
  if (AG.geo != null || !navigator.geolocation || Date.now() - (AG.erroEm || 0) < 60000) return;
  if (AG.perm === null) {
    try { const st = await navigator.permissions.query({ name: 'geolocation' }); AG.perm = st.state; st.onchange = () => { AG.perm = st.state; }; }
    catch (e) { AG.perm = 'prompt'; }
  }
  if (AG.perm === 'granted' && TAB === 'dia' && VISTA === 'agora') agGeoIniciar(false);
}
function agGeoIniciar(manual) {
  if (!navigator.geolocation) { if (manual) toast('Este telemóvel não dá a localização.', 1); return; }
  if (AG.geo != null) return;
  AG.w?.querySelector('.geo')?.classList.add('on');
  AG.geo = navigator.geolocation.watchPosition((p) => {
    AG.perm = 'granted';
    const primeira = !AG.pos;
    AG.pos = [p.coords.latitude, p.coords.longitude]; AG.acc = Math.min(p.coords.accuracy || 30, 300); AG.at = Date.now();
    rastoJuntar(AG.pos, p.coords.accuracy);
    VGEO.pos = AG.pos; VGEO.at = AG.at; VGEO.perm = 'granted';
    if (AG.map) {
      if (!AG.eu) {
        AG.euCirc = L.circle(AG.pos, { radius: AG.acc, stroke: false, fillColor: '#2f7cf6', fillOpacity: .15, interactive: false }).addTo(AG.map);
        AG.eu = L.circleMarker(AG.pos, { radius: 8, color: '#fff', weight: 3, fillColor: '#2f7cf6', fillOpacity: 1, interactive: false }).addTo(AG.map);
      } else { AG.eu.setLatLng(AG.pos); AG.euCirc.setLatLng(AG.pos).setRadius(AG.acc); }
      agLinhaEu();
    }
    if (primeira && !agPerto()) toast('Ainda estão longe da Disneyland 🙂');
    // Os minutos a pé mudam com eles: redesenha quando andaram uns 25 m.
    if (primeira || !AG.desenhadoEm || metros(AG.desenhadoEm, AG.pos) > 25) {
      AG.desenhadoEm = AG.pos;
      if (TAB === 'dia' && VISTA === 'agora' && $('folha').hidden) renderDia();
    }
  }, (err) => {
    agGeoParar();
    AG.erroEm = Date.now();
    if (err.code === 1) AG.perm = 'denied';
    if (manual) toast(err.code === 1 ? 'Sem autorização para a localização (Definições › Privacidade › Localização › Safari).' : 'Não consegui a localização.', 1);
    if (TAB === 'dia' && VISTA === 'agora' && $('folha').hidden) renderDia();
  }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 });
}
function agGeoParar() {
  if (AG.geo != null && navigator.geolocation) navigator.geolocation.clearWatch(AG.geo);
  AG.geo = null;
  AG.w?.querySelector('.geo')?.classList.remove('on');
}

/* ── POR ONDE PASSARAM (o rasto) ─────────────────────────────────────────
   Uma web app no iPhone só sabe onde está com a app aberta à frente (não há
   GPS em segundo plano). Cada posição que a app já tem (o ponto azul do
   Agora e do mapa) e uma a cada ~2,5 min com a app aberta (se a localização
   já está autorizada) ficam num rasto, SÓ NESTE TELEMÓVEL (`dl_rasto`, dias
   da viagem). Cruzando o rasto com os sítios e as horas, a app PERGUNTA —
   nunca marca sozinha — no topo do Agora, uma pergunta de cada vez:
   - espetáculo com sessão quando estavam ao pé dele: "Viram …?";
   - atração ao pé da qual estiveram ≥ 5 min (2+ posições): "Andaram no …?";
   - item do plano que "passou" mas à hora dele estavam longe: "Fizeram …?".
   "Sim" grava no plano (o item fica feito à hora certa, ou junta-se um já
   feito); "não fizemos" risca-o; a resposta fica em `dl_rasto_resp`. */
let RASTO = lsGet('dl_rasto', []);              // [{ t, p: [lat, lng], a }]
let RASTO_RESP = lsGet('dl_rasto_resp', {});    // chave da pergunta → sim | nao | x
let RASTO_Q = [];                               // as perguntas mostradas agora
const RASTO_RAIO_ATR = 45;                      // metros até à atração (o sítio da api é o meio dela)
function rastoJuntar(pos, acc) {
  if (!pos || !DIAS.includes(agoraEm(TZ).data) || (acc || 0) > 80 || metros(pos, RESORT_C) > 3000) return;
  const t = Date.now(), u = RASTO[RASTO.length - 1];
  if (u && (t - u.t < 20000 || (t - u.t < 150000 && metros(u.p, pos) < 25))) return;
  RASTO.push({ t, p: [+pos[0].toFixed(5), +pos[1].toFixed(5)], a: Math.round(acc || 0) });
  const desde = t - 5 * 86400000;
  if (RASTO.length > 4000 || RASTO[0].t < desde) RASTO = RASTO.filter((x) => x.t >= desde).slice(-4000);
  lsSet('dl_rasto', RASTO);
}
// Uma posição de vez em quando, com a app aberta (só se já deixaram).
let _rastoPedir = false;
async function rastoAmostra() {
  if (_rastoPedir || !navigator.geolocation || !DIAS.includes(agoraEm(TZ).data)) return;
  if (AG.geo != null || GEO.id != null || ATG.geo != null) return;   // já há um GPS ligado, que junta sozinho
  const u = RASTO[RASTO.length - 1];
  if (u && Date.now() - u.t < 150000) return;
  try { const st = await navigator.permissions.query({ name: 'geolocation' }); if (st.state !== 'granted') return; } catch (e) { return; }
  _rastoPedir = true;
  navigator.geolocation.getCurrentPosition((p) => {
    _rastoPedir = false;
    rastoJuntar([p.coords.latitude, p.coords.longitude], p.coords.accuracy);
    if (TAB === 'dia' && VISTA === 'agora' && $('folha').hidden) renderDia();
  }, () => { _rastoPedir = false; }, { enableHighAccuracy: true, maximumAge: 60000, timeout: 20000 });
}
const minDeTs = (t) => hm2min(hmLocal(new Date(t).toISOString(), TZ));
// Dezembro: Paris está em UTC+1.
const isoParis = (dia, hm) => new Date(`${dia}T${hhmm(hm)}:00+01:00`).toISOString();
function rastoHoje(hoje) {
  return RASTO.filter((x) => dataEmParis(new Date(x.t).toISOString()) === hoje).map((x) => ({ m: minDeTs(x.t), p: x.p }));
}
// A atração (ou espetáculo) mais perto de um ponto, até `raio` metros.
function entPerto(p, raio, tipo) {
  let melhor = null, dm = raio;
  for (const e of ENT.values()) {
    if ((tipo && e.entityType !== tipo) || !['ATTRACTION', 'SHOW'].includes(e.entityType) || /^Reserved/i.test(e.name)) continue;
    const q = posEnt(e.id);
    if (!q) continue;
    const d = metros(p, q);
    if (d <= dm) { dm = d; melhor = e; }
  }
  return melhor;
}

// O nome do sítio onde estavam: o palco ou a zona (SITIOS), senão a atração.
function sitioPerto(p) {
  const e = entPerto(p, 150);
  return e ? (SITIOS[e.id] ? SITIOS[e.id][2] : `«${e.name}»`) : '';
}
function perguntasRasto() {
  const a = agoraEm(TZ), hoje = a.data;
  if (!DIAS.includes(hoje)) return [];
  const R = rastoHoje(hoje);
  if (!R.length) return [];
  const out = [];
  const doPlano = (eid) => PLANO.filter((i) => i.dia === hoje && i.entidade_id === eid && i.tipo !== 'reserva');
  const feitoPerto = (its, m, d) => its.some((i) => i.feito && i.feito_em && Math.abs(minDeTs(Date.parse(i.feito_em)) - m) <= d);

  // 1) Espetáculos: estavam ao pé dele à hora de uma sessão.
  for (const e of ENT.values()) {
    if (e.entityType !== 'SHOW' || /^Reserved/i.test(e.name)) continue;
    const q = posEnt(e.id);
    if (!q) continue;
    const raio = SITIOS[e.id] ? 110 : 70;
    let ses = sessoesHoje(e);
    if (!ses.length) ses = HORAS.m[e.id]?.[hoje]?.s || [];
    for (const hm of ses) {
      const ms = hm2min(hm);
      if (ms > a.min - 10) continue;                         // só depois de ter começado
      const k = `s|${e.id}|${hoje}|${hm}`;
      if (RASTO_RESP[k] || !R.some((x) => x.m >= ms - 10 && x.m <= ms + 25 && metros(x.p, q) <= raio)) continue;
      const its = doPlano(e.id);
      if (feitoPerto(its, ms, 20)) continue;                 // já está marcado
      if (its.some((i) => !i.nao_feito && !i.feito && i.hora && Math.abs(hm2min(i.hora) - ms) <= 15)) continue;   // o plano já o diz
      out.push({ k, m: ms, eid: e.id, hm, tipo: 'show',
        txt: `Às ${h0(hm)} estavam perto ${SITIOS[e.id] ? 'de ' + esc(SITIOS[e.id][2]) : 'do palco'}.`, perg: `Viram «${esc(e.name)}»?`,
        sim: '✓ Vimos', nao: 'Não vimos' });
    }
  }

  // 2) Atrações: 2+ posições seguidas ao pé dela, ≥ 5 min entre a 1.ª e a última.
  const voltas = [];
  let v = null;
  for (const x of R) {
    const e = entPerto(x.p, RASTO_RAIO_ATR, 'ATTRACTION');
    if (e && v && v.eid === e.id && x.m - v.fim <= 20) { v.fim = x.m; v.n++; continue; }
    if (v) voltas.push(v);
    v = e ? { eid: e.id, ini: x.m, fim: x.m, n: 1 } : null;
  }
  const ultimaAinda = v;                                     // ainda lá: espera que saiam
  if (v) voltas.push(v);
  for (const w of voltas) {
    if (w.n < 2 || w.fim - w.ini < 5 || (w === ultimaAinda && a.min - w.fim < 5)) continue;
    const k = `a|${w.eid}|${hoje}|${w.ini}`;
    if (RASTO_RESP[k]) continue;
    const e = ENT.get(w.eid), its = doPlano(w.eid);
    if (!e || feitoPerto(its, w.fim, 60)) continue;
    // o plano já o tinha a essa hora (e conta como feito): nada a perguntar
    if (its.some((i) => !i.nao_feito && !i.feito && i.hora && minParis(i) >= w.ini - 30 && minParis(i) <= w.fim + 15)) continue;
    out.push({ k, m: w.ini, eid: w.eid, hm: minHm(w.ini).padStart(5, '0'), tipo: 'atr',
      txt: `Entre as ${minHm(w.ini)} e as ${minHm(w.fim)} estiveram perto de «${esc(e.name)}».`, perg: 'Andaram?',
      sim: '✓ Andámos', nao: 'Não' });
  }

  // 3) O plano: um item que "passou" (conta como feito) mas, à hora dele, estavam longe.
  for (const it of PLANO) {
    if (it.dia !== hoje || it.feito || it.nao_feito || !it.hora || !LIGAVEL.has(it.tipo) || estadoHora(it, a) !== 'passou') continue;
    const ps = posDe(it);
    if (!ps) continue;
    const k = `p|${it.id}|${hhmm(it.hora)}`;
    if (RASTO_RESP[k]) continue;
    const ini = minParis(it), fim = fimParis(it);
    const dentro = R.filter((x) => x.m >= ini - 5 && x.m <= fim + 5);
    if (!dentro.length || dentro.some((x) => metros(x.p, ps.p) <= 150)) continue;
    const x = dentro[0], perto = sitioPerto(x.p);
    out.push({ k, m: ini, id: it.id, tipo: 'plano',
      txt: `Às ${minHm(x.m)} estavam ${perto ? `perto de ${esc(perto)}, a ${distTxt(metros(x.p, ps.p))} dali` : `a ${distTxt(metros(x.p, ps.p))} dali`}.`,
      perg: `Fizeram «${esc(it.titulo)}» (${h0(hhmm(it.hora))})?`, sim: '✓ Fizemos', nao: '✗ Não fizemos' });
  }
  return out.sort((x, y) => y.m - x.m);
}
function rastoCartao() {
  RASTO_Q = perguntasRasto();
  const q = RASTO_Q[0];
  if (!q) return '';
  return `<div class="card ag-perg"><div class="ag-perg-cab"><small class="ag-et">📍 Por onde passaram${RASTO_Q.length > 1 ? ` · ${RASTO_Q.length} perguntas` : ''}</small>
      <button type="button" class="btn-x" aria-label="Não sei" onclick="rastoResp('${escJs(q.k)}','x')">✕</button></div>
    <p>${q.txt} <b>${q.perg}</b></p>
    <div class="ag-bts"><button type="button" class="btn-pri" onclick="rastoResp('${escJs(q.k)}','sim')">${q.sim}</button>
      <button type="button" class="btn-sec" onclick="rastoResp('${escJs(q.k)}','nao')">${q.nao}</button></div></div>`;
}
async function rastoResp(k, r) {
  const q = RASTO_Q.find((x) => x.k === k);
  if (!q) return;
  try {
    if (r === 'sim' && q.eid) await rastoFeito(q.eid, q.hm);
    else if (r === 'sim' && q.id) {
      const it = PLANO.find((x) => x.id === q.id);
      if (it) {
        const d = { feito: true, feito_em: isoParis(it.dia, it.hora), nao_feito: false };
        await sbReq('PATCH', `plano?id=eq.${it.id}`, d, { Prefer: 'return=minimal' });
        Object.assign(it, d); lsSet('dl_plano', PLANO);
        toast(`✓ ${it.titulo}`);
      }
    } else if (r === 'nao' && q.id) {
      if (!(await gravarNaoFeito(q.id))) return;
      toast('Fica riscado no plano ✓');
    }
  } catch (e) { toast('Não gravou: ' + (e instanceof TypeError ? 'sem rede' : e.message), 1); return; }
  RASTO_RESP[k] = r; lsSet('dl_rasto_resp', RASTO_RESP);
  renderAtual();
}
// "Sim": o item de hoje dessa atração/espetáculo (o de hora mais perto) fica
// feito a essa hora; se não estava no plano, junta-se já feito.
async function rastoFeito(eid, hm) {
  const e = ENT.get(eid), dia = agoraEm(TZ).data;
  if (!e) return;
  const iso = isoParis(dia, hm), m = hm2min(hm);
  const it = PLANO.filter((i) => i.entidade_id === eid && i.dia === dia && !i.feito && i.tipo !== 'reserva')
    .sort((x, y) => Math.abs(minParis(x) - m) - Math.abs(minParis(y) - m))[0];
  if (it) {
    const d = { feito: true, feito_em: iso, nao_feito: false, hora: hm };
    if (it.fim && it.hora) d.fim = somarMin(hhmm(it.fim), m - hm2min(it.hora));
    await sbReq('PATCH', `plano?id=eq.${it.id}`, d, { Prefer: 'return=minimal' });
    Object.assign(it, d);
  } else {
    const r = await sbReq('POST', 'plano', { dia, hora: hm, fuso: TZ, titulo: e.name, tipo: e.entityType === 'SHOW' ? 'espetaculo' : 'atracao',
      parque: e.parque, entidade_id: eid, feito: true, feito_em: iso }, { Prefer: 'return=representation' });
    if (r && r[0]) PLANO.push(r[0]);
  }
  ordenarPlano(); lsSet('dl_plano', PLANO);
  toast(`✓ ${e.name} · às ${h0(hm)}`);
}

/* ── ECRÃ AO VIVO ────────────────────────────────────────────────────── */
const ESTADO_ORD ={ OPERATING: 0, DOWN: 1, CLOSED: 2, REFURBISHMENT: 3 };
const favDe = (id) => (FROZEN.has(id) ? '❄️' : PRINCESAS.has(id) ? '👑' : '');
// Os minutos a pé contam-se de onde estão (GPS, se já deixaram e estão no
// resort) ou, senão, da entrada do parque aberto. Como no mapa: 1,3 × a
// linha reta, a ~4 km/h (o passo de quem vai com uma criança).
const VGEO = { pos: null, at: 0, ocupado: false, perm: null };
async function vivoPermissao() {
  try {
    const st = await navigator.permissions.query({ name: 'geolocation' });
    VGEO.perm = st.state;
    st.onchange = () => { VGEO.perm = st.state; };
  } catch (e) { VGEO.perm = 'prompt'; }
}
const vivoRedesenhar = () => { if (TAB === 'vivo' && $('folha').hidden) renderVivo(); };
function vivoLocalizar(manual) {
  if (!navigator.geolocation) { if (manual) toast('Este telemóvel não dá a localização.', 1); return; }
  if (VGEO.ocupado) return;
  VGEO.ocupado = true;
  navigator.geolocation.getCurrentPosition((p) => {
    VGEO.ocupado = false; VGEO.perm = 'granted';
    VGEO.pos = [p.coords.latitude, p.coords.longitude]; VGEO.at = Date.now();
    rastoJuntar(VGEO.pos, p.coords.accuracy);
    vivoRedesenhar();
  }, (err) => {
    VGEO.ocupado = false;
    if (err.code === 1) VGEO.perm = 'denied';
    if (manual) toast(err.code === 1 ? 'Sem autorização para a localização (Definições › Safari › Localização).' : 'Não consegui a localização.', 1);
    vivoRedesenhar();
  }, { enableHighAccuracy: true, maximumAge: 30000, timeout: 15000 });
}
function refVivo(cod) {
  const g = VGEO.pos;
  if (g && metros(g, PARQUES[cod].ent) <= 2500) return { p: g, gps: true, txt: 'onde estás' };
  return { p: PARQUES[cod].ent, gps: false, longe: !!g, txt: `a entrada do ${PARQUES[cod].nome}` };
}
const posEnt = (id) => (SITIOS[id] ? [SITIOS[id][0], SITIOS[id][1]] : LOCS.m[id] || null);
// m: metros em linha reta; a pé conta-se 1,3 × isso.
const mTxt = (m) => { const c = m * 1.3; return c < 1000 ? Math.max(10, Math.round(c / 10) * 10) + ' m' : (c / 1000).toFixed(1).replace('.', ',') + ' km'; };
function aPeTxt(m) { return `🚶 ${minutosAPe(m)} min · ${mTxt(m)}`; }
function vivoOrdem(o) { VIVO_ORD = o; lsSet('dl_vivo_ord', o); renderVivo(); }

function renderVivo() {
  const cod = VIVO_P, p = PARQUES[cod];
  const agora = agoraEm(TZ), hoje = agora.data, ag = agora.min;
  const st = parqueAgora(cod);
  const noPlano = new Set(PLANO.filter((i) => i.dia === hoje && i.entidade_id).map((i) => i.entidade_id));
  const lista = (LIVE[cod] || []).map((e) => ENT.get(e.id)).filter(Boolean);
  const tag = (id) => (noPlano.has(id) ? ' <span class="tag">no plano</span>' : '');
  let html = `<div class="seg">${['daw', 'dlp'].map((c) =>
    `<button type="button" class="${c === cod ? 'on' : ''}" onclick="VIVO_P='${c}';renderVivo()">${PARQUES[c].ic} ${PARQUES[c].curto}</button>`).join('')}</div>`;
  html += `<div class="card pq-agora"><b>${esc(p.nome)}</b><span>Hoje ${horarioTxt(cod, hoje)} · <i class="${st.aberto ? 'ok' : ''}">${esc(st.txt)}</i></span>`
    + `<small>${LIVE.at ? 'Atualizado ' + haQuanto(LIVE.at) : 'Sem dados ainda'}${DIAS.includes(hoje) ? '' : ' · são os dados de hoje, não dos dias da viagem'}</small></div>`;
  html += `<div class="chips">${[['ela', '👧 Para ela'], ['todas', 'Todas'], ['shows', '🎭 Espetáculos']].map(([f, t]) =>
    `<button type="button" class="chip${VIVO_F === f ? ' on' : ''}" onclick="VIVO_F='${f}';renderVivo()">${t}</button>`).join('')}</div>`;

  // De onde se contam as distâncias, e a ordem.
  const ref = refVivo(cod);
  const shows = VIVO_F === 'shows';
  html += `<div class="vivo-ref"><span>🚶 A pé desde <b>${esc(ref.txt)}</b>${ref.longe ? ' <small>(estás longe do parque)</small>' : ''}${ref.gps ? ''
    : VGEO.perm === 'denied' ? ' <small>(sem acesso à localização)</small>'
    : ` · <button type="button" class="lnk" onclick="vivoLocalizar(true)">📍 Usar onde estou</button>`}</span>
    <div class="seg mini">${[['espera', shows ? '⏱ Próximos' : '⏱ Espera'], ['perto', '🚶 Perto']].map(([o, t]) =>
      `<button type="button" class="${VIVO_ORD === o ? 'on' : ''}" onclick="vivoOrdem('${o}')">${t}</button>`).join('')}</div></div>`;
  const dist = (id) => { const q = posEnt(id); return q ? metros(ref.p, q) : null; };
  const porDist = (a, b) => (a.d ?? 1e9) - (b.d ?? 1e9);

  if (shows) {
    // Espetáculos e encontros: as próximas sessões (as que já passaram saem).
    const lst = lista.filter((e) => e.entityType === 'SHOW' && !/^Reserved/i.test(e.name)).map((e) => {
      const s = sessoesHoje(e);
      return { e, s, fut: s.filter((t) => hm2min(t) >= ag), d: dist(e.id) };
    });
    const prox = (x) => (x.fut.length ? hm2min(x.fut[0]) : 1e4);
    lst.sort(VIVO_ORD === 'perto' ? (a, b) => ((a.fut.length ? 0 : 1) - (b.fut.length ? 0 : 1)) || porDist(a, b) || a.e.name.localeCompare(b.e.name)
      : (a, b) => (prox(a) - prox(b)) || (!!favDe(b.e.id) - !!favDe(a.e.id)) || a.e.name.localeCompare(b.e.name));
    html += '<div class="lista">' + lst.map(({ e, s, fut, d }) => {
      let quando;
      if (fut.length) {
        const falta = hm2min(fut[0]) - ag;
        quando = `Próxima <i class="prox">${h0(fut[0])}</i>${falta <= 90 ? ` <span class="falta">· ${falta <= 0 ? 'agora' : 'daqui a ' + falta + ' min'}</span>` : ''}`
          + (fut.length > 1 ? ` · depois ${fut.slice(1, 4).map(h0).join(' · ')}${fut.length > 4 ? '\u00a0…' : ''}` : '');
      } else quando = s.length ? 'Já não há mais sessões hoje' : (e.status === 'CLOSED' ? 'Sem sessões hoje' : 'Sem horário publicado');
      return `<div class="lv${fut.length ? '' : ' acabou'}" onclick="abrirEntidade('${e.id}')"><div class="lv-tx"><b>${esc(e.name)} ${favDe(e.id)}${tag(e.id)}</b>`
        + `<small>${quando}</small>${d != null ? `<small class="dist">${aPeTxt(d)}</small>` : ''}</div></div>`;
    }).join('') + '</div>';
  } else {
    let at = lista.filter((e) => e.entityType === 'ATTRACTION');
    if (VIVO_F === 'ela') at = at.filter((e) => e.id in CRIANCA || favDe(e.id));
    const lst = at.map((e) => ({ e, d: dist(e.id) }));
    const est = (x) => ESTADO_ORD[x.e.status] ?? 9;
    lst.sort(VIVO_ORD === 'perto' ? (a, b) => (est(a) - est(b)) || porDist(a, b) || a.e.name.localeCompare(b.e.name)
      : (a, b) => (est(a) - est(b)) || ((a.e.queue?.STANDBY?.waitTime ?? 999) - (b.e.queue?.STANDBY?.waitTime ?? 999)) || a.e.name.localeCompare(b.e.name));
    html += '<div class="lista">' + lst.map(({ e, d }) => {
      const w = e.queue?.STANDBY?.waitTime;
      const pa = e.queue?.PAID_RETURN_TIME;
      const nota = CRIANCA[e.id];
      const estado = e.status === 'OPERATING'
        ? `<span class="espera ${w >= 45 ? 'longa' : w >= 20 ? 'media' : ''}">${w != null ? w : '–'}<small>min</small></span>`
        : `<span class="estado e-${esc(e.status)}">${{ DOWN: 'parada', CLOSED: 'fechada', REFURBISHMENT: 'obras' }[e.status] || esc(e.status || '?')}</span>`;
      // Os próximos horários: até quando está aberta, ou a que horas abre.
      const h = HORAS.m[e.id]?.[hoje];
      const s = sessoesHoje(e).filter((t) => hm2min(t) >= ag);
      let horas = '';
      if (s.length) horas = `sessões ${s.slice(0, 3).map(h0).join(' · ')}${s.length > 3 ? '\u00a0…' : ''}`;
      else if (h && h.a && h.f) {
        if (e.status === 'OPERATING') horas = `até às ${h0(h.f)}`;
        else if (e.status === 'CLOSED' && ag < hm2min(h.a)) horas = `abre às ${h0(h.a)}`;
      }
      // Comparada com a habitual a esta hora: é boa altura?
      const t = e.status === 'OPERATING' ? esperaTipica(e.id, ag) : null;
      const cmp = t == null ? '' : w != null && w <= t - 10 ? `<i class="menos">🟢 menos do que o costume (~${t})</i>`
        : w != null && w >= t + 15 ? `<i class="mais">🔺 mais do que o costume (~${t})</i>` : `costuma ~${t} min`;
      const l1 = [d != null ? aPeTxt(d) : '', horas, cmp].filter(Boolean).join(' · ');
      const l2 = [nota ? esc(nota) : '', pa && pa.price ? `Premier Access ${esc(pa.price.formatted || '')}` : ''].filter(Boolean).join(' · ');
      return `<div class="lv" onclick="abrirEntidade('${e.id}')"><div class="lv-tx"><b>${esc(e.name)} ${favDe(e.id)}${tag(e.id)}</b>`
        + `${l1 ? `<small class="dist">${l1}</small>` : ''}${l2 ? `<small>${l2}</small>` : ''}</div>${estado}</div>`;
    }).join('') + '</div>';
    if (VIVO_F === 'ela') html += '<p class="rodape">👧 Atrações calmas para 3 anos · as alturas mínimas confirmam-se sempre à entrada.</p>';
    if (Object.keys(ESP.m).length) html += `<p class="rodape">⏱ O número é a espera agora; "costuma" é a ${espDiasTxt()} para esta hora.</p>`;
  }
  if (!lista.length) html += '<div class="vazio">Sem dados ao vivo. Puxa o ecrã para baixo para atualizar.</div>';
  $('s-vivo').innerHTML = html;
  // Onde estão: só se já deram autorização (o pedido é no botão); de minuto a minuto.
  if (VGEO.perm === null) vivoPermissao().then(() => { if (VGEO.perm === 'granted') vivoLocalizar(); else vivoRedesenhar(); });
  else if (VGEO.perm === 'granted' && Date.now() - VGEO.at > 45000) vivoLocalizar();
}

// ── a folha da atração ──
// Em cima a foto (ou o desenho), com a terra e o nome por cima, o ✕ (fica à
// vista ao rolar) e o 🔄 da foto. Depois os números que interessam (a fila
// agora e a de costume, ou a próxima sessão e quanto dura; a pé), os botões
// (ir a pé, no mapa, favorita, marcação), a descrição, os pormenores numa
// lista (sessões, horário, altura, filas…) e, durante a viagem, o registo:
// "Estamos a fazer agora" e "Já fizemos, às HH:MM".
function abrirEntidade(id) {
  const e = ENT.get(id);
  if (!e) return;
  Object.assign(FIZ, { id, modo: null, it: null, h: null, dia: null });
  const a = agoraEm(TZ), hoje = a.data, amanha = diaSeguinte(hoje);
  const show = e.entityType === 'SHOW';
  const s = proxSessoes(e, hoje), sAm = DIAS.includes(amanha) ? proxSessoes(e, amanha) : [];
  const w = e.queue?.STANDBY?.waitTime;
  const feitas = PLANO.filter((i) => i.entidade_id === id && feitaMao(i));
  const marcs = marcacoesProx().filter((i) => i.entidade_id === id);
  const hh = HORAS.m[id]?.[hoje], q = posEnt(id), r = atrRef(), ref = r.gps ? r : refVivo(e.parque);
  const tip = !show && e.status === 'OPERATING' ? esperaTipica(id, a.min) : null;
  const pa = e.queue?.PAID_RETURN_TIME;
  const fv = FAVS.has(id), inf = infoDe(e);
  const aq = aquiAtual(), pr = !show ? procuraRank()[id] : null;
  const viagem = DIAS.includes(hoje);
  const d = q ? metros(ref.p, q) : null;
  // a próxima sessão (uma que começou há ≤5 min ainda conta)
  const prox = s.find((h) => hm2min(h) >= a.min - 5) || null;
  // os números
  const st = [];
  if (show) {
    if (prox) { const f = hm2min(prox) - a.min; st.push([h0(prox), f <= 0 ? 'a começar' : 'próxima · ' + faltaTxt(f), 'ses']); }
    else if (s.length) st.push(['—', 'sem mais sessões hoje', 'c-fech']);
    if (inf.m) st.push([`~${inf.m}<small>min</small>`, 'de espetáculo']);
  } else {
    if (e.status === 'OPERATING') st.push(w != null ? [`${w}<small>min</small>`, 'de fila agora', 'c-' + corEspera(w)] : ['Aberta', 'a funcionar', 'c-curta']);
    else st.push([{ DOWN: 'Parada', CLOSED: 'Fechada', REFURBISHMENT: 'Em obras' }[e.status] || '—',
      e.depoisFecho ? `o parque fechou às ${h0(e.depoisFecho)}` : e.semLive ? 'sem dados ao vivo' : 'agora', e.status === 'DOWN' ? 'c-longa' : 'c-fech']);
    if (tip != null) st.push([`~${tip}<small>min</small>`, 'é o costume a esta hora']);
  }
  if (d != null) st.push([`${minutosAPe(d)}<small>min</small>`, 'a pé · ' + mTxt(d)]);
  const stats = st.length ? `<div class="ent-stats">${st.map(([v, l, c]) => `<div class="st${c ? ' ' + c : ''}"><b>${v}</b><span>${l}</span></div>`).join('')}</div>`
    + (d != null ? `<p class="ent-ref">A pé desde ${esc(ref.txt)}</p>` : '') : '';
  // os botões
  const acoes = [
    q ? `<a class="ea pri" href="${gmapsAPe(q)}" target="_blank" rel="noopener">${ic('ir')}<span>Ir a pé</span></a>` : '',
    q ? `<button type="button" class="ea" onclick="atrVerNoMapa('${id}')">${ic('mapa')}<span>No mapa</span></button>` : '',
    `<button type="button" id="ent-fav" data-id="${id}" class="ea fav${fv ? ' on' : ''}" aria-pressed="${fv}" onclick="favAlternar('${id}')">${ic('estrela')}<span>Favorita</span></button>`,
    viagem ? `<button type="button" class="ea" onclick="abrirMarcacao(null, '${id}')">${ic('sino')}<span>Marcação</span></button>` : '',
    objBotaoHtml(id),
  ].join('');
  // os pormenores
  const chips = (l, dia) => l.map((h) => `<i${dia !== hoje ? '' : h === prox ? ' class="prox"' : hm2min(h) < a.min - 5 ? ' class="ja"' : ''}>${h0(h)}</i>`).join('');
  const row = (n, html, c = '', on = '') => `<div class="el${c ? ' ' + c : ''}"${on ? ` onclick="${on}"` : ''}><span class="el-ic">${ic(n)}</span><div class="el-tx">${html}</div></div>`;
  const lin = [
    e.semLive ? row('info', `<b>Hoje não vem no «ao vivo» da fonte</b> (o que a app da Disney mostra agora): ${show ? 'as sessões' : 'as horas'} são as do horário publicado. Confirmem na app oficial.`) : '',
    s.length ? row('relogio', `<b>Sessões hoje</b><span class="ses">${chips(s, hoje)}</span>`) : '',
    sAm.length ? row('calendario', `<b>Amanhã</b><span class="ses">${chips(sAm, amanha)}</span>`) : '',
    hh && hh.a && hh.f ? row('relogio', `Hoje aberta das <b>${h0(hh.a)}</b> às <b>${h0(hh.f)}</b>`) : '',
    !show ? row('altura', alturaHtml(e), 'ent-alt') : '',
    !show && esperaResumo(id) ? row('fila', `${esperaResumo(id)} <small>(${espDiasTxt()})</small>`) : '',
    pr ? row('chama', `A <b>${pr.n}.ª com mais fila</b> dos dois parques: ~${pr.w} min em média das 10h às 18h <small>(${espDiasTxt()})</small>`) : '',
    pa && pa.price && pa.price.formatted ? row('bilhete', `Premier Access: <b>${esc(pa.price.formatted)}</b>`) : '',
    CRIANCA[id] ? row('info', esc(CRIANCA[id])) : '',
  ].join('');
  // o registo (só durante a viagem); as dos dias da viagem estão em baixo, no #ent-fiz
  const fOutras = viagem ? feitas.filter((i) => !DIAS.includes(horaFeita(i).d)) : feitas;
  const reg = [
    fOutras.length ? row('check', `<b>Já fizemos</b> · ${fOutras.map((i) => feitaQuando(i, hoje)).join(', ')}`, 'ok') : '',
    ...marcs.map((i) => row('sino', `<b>Marcação: ${i.dia === hoje ? 'hoje' : diaCurto(i.dia).toLowerCase()} às ${h0(hhmm(i.hora))}</b> <small>· ${lembrarTxt(i.lembrar_min).slice(3)}</small>`, 'marc', `abrirMarcacao(${i.id})`)),
  ].join('');
  const fazer = !viagem ? '' : aq && aq.id === id
    ? `<div class="ent-aqui"><div class="eq-tit">${ic('play', 'cheio')}A fazer agora</div>
      <p>Desde as ${h0(hmLocal(new Date(aq.desde).toISOString(), TZ))} (${haQuanto(aq.desde)})</p><p class="eq-fim">${aquiFimHtml(aq)}</p>
      <div class="eq-bts"><button type="button" class="btn-pri" onclick="aquiAcabar()">✓ Acabámos</button>
      <button type="button" class="btn-sec" onclick="aquiCancelar()">Afinal não</button></div></div>`
    : `<div class="ent-grupo" id="ent-fiz">${fizGrupoHtml(e)}</div>`;
  abrirFolha(`<div class="ent-topo"><button type="button" class="ent-x" aria-label="Fechar" onclick="fecharFolha()">${ic('x')}</button></div>
    ${fotoHero(e)}
    ${stats}
    ${acoes ? `<div class="ent-acoes">${acoes}</div>` : ''}
    <div id="ent-obj">${objPainelHtml(id)}</div>
    ${descHtml(e)}
    ${lin ? `<div class="ent-lista">${lin}</div>` : ''}
    ${reg ? `<div class="ent-lista">${reg}</div>` : ''}
    ${fazer}`);
}
// Fizemos agora (ou a uma hora de hoje, `desde`, em ms): marca o item de hoje
// (o mais perto dessa hora) ou, se não estava no plano, junta-o já feito a
// essa hora (fica o registo). A hora que fica é a oficial (horaOficial): a da
// sessão num espetáculo, o quarto de hora numa atração. Acaba o "estamos a
// fazer agora" dessa atração. op.auto: o "a fazer agora" chegou à hora
// prevista (aquiVerificar): não fecha a folha nem mostra erros. op.ficar: o
// "Já fizemos" da folha (fizPor), que fica aberta. op.dia + op.hm: um dia e
// uma hora já escolhidos (o "Já fizemos" da folha; desde o build 28 também um
// dia da viagem que já passou). Devolve se gravou.
async function fizemosAgora(id, desde, op = {}) {
  const e = ENT.get(id), a = agoraEm(TZ), dia = op.hm && op.dia ? op.dia : a.data;
  if (!e || !DIAS.includes(dia) || dia > a.data) return false;
  let of;
  if (op.hm) of = { hm: op.hm, ses: sessoesDia(e, dia).includes(op.hm) };
  else {
    // (agora: uma sessão que começa daqui a ≤5 min já conta)
    of = horaOficial(e, dia, desde ? minDeTs(desde) : a.min, desde ? 0 : PROX_JA);
    // (sem sessões, nunca depois da hora a que fechou: o ○ dos objetivos às 23:00
    // de uma atração que fechou às 21:00 fica às 21:00)
    const j = of.ses ? null : objJanela(e, dia);
    if (j && hm2min(j.f) > hm2min(j.a) && hm2min(of.hm) > hm2min(j.f)) of.hm = somarMin('00:00', Math.floor(hm2min(j.f) / QUARTO) * QUARTO);
  }
  const hm = of.hm, quando = isoParis(dia, hm);
  const dist = (i) => (i.hora ? Math.abs(hm2min(i.hora) - hm2min(hm)) : 9999);
  // (um "não fizemos" desse dia também conta: afinal fizeram; e um que só passou da hora;
  // o 🎯 objetivo desse dia, se há, primeiro)
  const it = PLANO.filter((i) => i.entidade_id === id && i.dia === dia && !i.feito)
    .sort((x, y) => (!!y.objetivo - !!x.objetivo) || (dist(x) - dist(y)))[0];
  try {
    if (it) {
      await sbReq('PATCH', `plano?id=eq.${it.id}`, { feito: true, feito_em: quando, nao_feito: false }, { Prefer: 'return=minimal' });
      Object.assign(it, { feito: true, feito_em: quando, nao_feito: false });
    } else {
      const r = await sbReq('POST', 'plano', { dia, hora: hm, fuso: TZ, titulo: e.name,
        tipo: e.entityType === 'SHOW' ? 'espetaculo' : 'atracao', parque: e.parque, entidade_id: id,
        feito: true, feito_em: quando }, { Prefer: 'return=representation' });
      if (r && r[0]) PLANO.push(r[0]);
      ordenarPlano();
    }
    lsSet('dl_plano', PLANO);
    if (AQUI && AQUI.id === id) { AQUI = null; lsSet('dl_aqui', null); }
    if (op.auto) {
      toast(`✓ ${e.name} · feita às ${h0(hm)} (assumimos que sim)`);
      if ($('folha').hidden) renderAtual();
    } else if (op.ficar) toast(`✓ ${e.name} · ${dia === a.data ? '' : diaPassTxt(dia, a.data) + ' '}às ${h0(hm)}${of.ses ? ' (a sessão)' : ''}`);
    else { fecharFolha(); toast(`✓ ${e.name} · às ${h0(hm)}${of.ses ? ' (a sessão)' : ''}`); renderAtual(); }
    return true;
  } catch (err) { if (!op.auto) toast('Não gravou: ' + err.message, 1); return false; }
}
async function adicionarEntidade(id) {
  const e = ENT.get(id);
  const novo = { dia: $('ent-dia').value, hora: $('ent-hora').value || null, fuso: TZ, titulo: e.name,
    tipo: e.entityType === 'SHOW' ? 'espetaculo' : 'atracao', parque: e.parque, entidade_id: id };
  try {
    const r = await sbReq('POST', 'plano', novo, { Prefer: 'return=representation' });
    PLANO.push(r[0]); ordenarPlano(); lsSet('dl_plano', PLANO);
    fecharFolha(); toast(`Adicionado a ${diaCurto(novo.dia)} ✓`); renderAtual();
  } catch (err) { toast('Não gravou: ' + err.message, 1); }
}

/* ── ECRÃ ATRAÇÕES ───────────────────────────────────────────────────────
   O ecrã de arranque (desde o build 21, só em lista): as atrações E os
   espetáculos dos DOIS parques, tudo junto (o espetáculo distingue-se pela
   barra violeta e pelo 🎭 na linha), com a fila agora (ou a próxima sessão) e
   a quantos minutos a pé ficam. Ordem: 🚶 Perto (de onde estão: o GPS liga
   sozinho se já deixaram; senão o último sítio conhecido de há menos de 15
   min, ou a entrada dos parques) · ⏱ Espera (os minutos até se poder fazer: a
   fila de uma atração, o que falta para a próxima sessão de um espetáculo) ·
   🔥 Top (as com mais fila em média nestes dias: procuraRank, a classificação
   que há) · A–Z (por parque). 📏 A altura mínima (ALTURAS, pelo nome) e, se
   disseram quanto ela mede (dl_altura), se ela pode. ▶ "Estamos a fazer
   agora" (AQUI, que fica feita sozinha à hora prevista) e "✓ Já fizemos, às
   HH:MM" na folha. Em Perto e Espera os dois parques vão juntos e o que não
   está a funcionar (ou já não tem sessões hoje) fica no fim, em "Fechadas
   agora"; antes disso, fechados em "Mais tarde hoje", os espetáculos cuja
   próxima sessão é daqui a mais de 1 h (TARDE_MIN).
   ★ As favoritas: marcam-se na estrela (na linha, no balão do mapa ou na
   folha) e ficam na BD (disney.favoritas), as mesmas nos dois telemóveis;
   sem rede (ou sem a tabela) ficam neste telemóvel e gravam-se depois
   (FAV_PEND). ✓ Já fizemos: só o que marcaram ("Fizemos agora", o ✓ antigo
   do plano, o "Sim" do rasto), não o que só passou da hora no plano.
   O MAPA (o separador 🗺️, secção "o mapa" mais abaixo) e os PRÓXIMOS (secção
   ECRÃ PRÓXIMOS) usam o mesmo atrDados. */
let ATR_O = lsGet('dl_atr_ord', 'perto');       // perto | espera | top | az
let ATR_FECH = false;                           // "Fechadas agora" aberto
let ATR_TARDE = false;                          // "Mais tarde hoje" aberto
// Um espetáculo cuja próxima sessão é daqui a mais do que isto não é para
// agora: em Perto e Espera vai para "Mais tarde hoje" (e no mapa fica apagado).
const TARDE_MIN = 60;
let ATR_PROC = false;                           // a caixa de procurar à vista
let ATR_FD = '';                                // ✓ Feitas: o dia à vista ('' = todos)
const ENTRADA = [48.869298, 2.780358];          // entre as entradas dos dois parques
const PARQUES_B = [[48.8622, 2.7700], [48.8758, 2.7850]];
const ESTADO_TXT = { DOWN: 'parada', CLOSED: 'fechada', REFURBISHMENT: 'obras' };
const corEspera = (w) => (w >= 45 ? 'longa' : w >= 20 ? 'media' : 'curta');
// focar: abre o balão desta quando o mapa montar; ver: mostra-a mesmo que seja de adultos.
const AM = { w: null, map: null, camada: null, eu: null, euCirc: null, mks: {}, mk: {}, aberto: null, centrouEu: false, focar: null, ver: null };
const ATG = { geo: null, perm: null, erroEm: 0, pos: null, acc: null, at: 0, desenhadoEm: null };
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const nomeOrdem = (n) => semAcento(n).replace(/^[^a-z0-9]+/, '');
// Para ela: o que ela mais gosta (❄️ 👑) ou o que é calmo para 3 anos (👧).
const elaDe = (id) => favDe(id) || (id in CRIANCA ? '👧' : '');
// Feita = marcada (à mão, "Fizemos agora", o rasto), não só passada da hora.
const feitaMao = (i) => i.feito && !i.nao_feito;
// Quando (a hora oficial): "hoje às 17:45", "ontem às 20:30", "qua 9 às 9:15".
const diaPassTxt = (d, hoje) => (d === hoje ? 'hoje' : diaSeguinte(d) === hoje ? 'ontem' : diaCurto(d).toLowerCase());
const feitaQuando = (i, hoje) => { const { d, hm } = horaFeita(i); return diaPassTxt(d, hoje) + (hm ? ` às ${h0(hm)}` : ''); };

// ── a altura dela (só neste telemóvel) e a altura mínima de cada atração ──
let ALTURA_ELA = lsGet('dl_altura', null);      // cm
const cmTxt = (cm) => (cm >= 100 ? (cm / 100).toFixed(2).replace('.', ',') + ' m' : cm + ' cm');
function alturaDe(e) {
  if (!e || e.entityType !== 'ATTRACTION') return null;
  const n = semAcento(e.name), a = ALTURAS.find(([r]) => r.test(n));
  return a ? { cm: a[1], nota: a[2] || '' } : null;
}
// Pode? (sem a altura dela, ou sem altura mínima: sim)
function elaPode(e) { const a = alturaDe(e); return !a || !ALTURA_ELA || ALTURA_ELA >= a.cm; }
function alturaHtml(e) {
  const a = alturaDe(e);
  if (!a) return 'Sem altura mínima <small class="mu">(confirmem à entrada)</small>';
  const ela = !ALTURA_ELA ? '' : ALTURA_ELA >= a.cm ? ' · <b class="ok-txt">✓ ela pode</b>' : ' · <b class="nao-txt">✗ ela ainda não pode</b>';
  return `Altura mínima: <b>${cmTxt(a.cm)}</b>${a.nota ? ` <small class="mu">(${esc(a.nota)})</small>` : ''}${ela} `
    + `<button type="button" class="lnk" onclick="alturaPerguntar('${e.id}')">${ALTURA_ELA ? `ela mede ${cmTxt(ALTURA_ELA)} ✏️` : 'Quanto mede ela?'}</button>`;
}
function alturaPerguntar(id) {
  const r = prompt('Quanto mede ela, em cm? (ex.: 98; vazio para esquecer)', ALTURA_ELA || '');
  if (r == null) return;
  const n = parseInt(String(r).replace(/\D/g, ''), 10);
  if (!String(r).trim()) ALTURA_ELA = null;
  else if (n >= 60 && n <= 160) ALTURA_ELA = n;
  else { toast('Em cm, por exemplo 98', 1); return; }
  lsSet('dl_altura', ALTURA_ELA);
  if (id && ENT.has(id) && $('ent-fav')) abrirEntidade(id);
  if (comGps(TAB)) renderAtual();
}

// ── a foto e a descrição de cada uma ──
// A api.themeparks.wiki não tem fotos nem descrições. As descrições são nossas,
// à maneira da Disney (DESC, em descricoes.js: a terra, as etiquetas, quanto
// dura, "bom saber"). As fotos são fotos livres da Wikimedia Commons ESCOLHIDAS
// À MÃO, vistas uma a uma (o `f` de cada uma em descricoes.js). Há poucas da
// Disneyland Paris (em França não há liberdade de panorama e a Commons apaga
// muitas), por isso algumas são da mesma atração noutro parque da Disney (o
// crédito diz onde) e muitas não têm foto: fica o desenho (o emoji sobre a cor
// da terra). Até ao build 23 a app procurava-as sozinha e vinham fotos que nada
// tinham a ver (uma folha de contactos da Casa Branca no Mickey and the
// Magician). "🔄" passa à seguinte e, depois da última, a nenhuma, só neste
// telemóvel (dl_fotos_esc2). O crédito (autor · licença) leva à página da foto.
// O service worker guarda as imagens (disneyland-fotos) para o parque.
const FOTO_UP = 'https://upload.wikimedia.org/wikipedia/commons/';
let FOTO_ESC = lsGet('dl_fotos_esc2', {});      // id → a escolhida (índice; = l.length: sem foto)
['dl_fotos', 'dl_fotos_esc'].forEach((k) => { try { localStorage.removeItem(k); } catch (e) { } });   // as da pesquisa (build 23)
const descs = () => (typeof DESC === 'object' ? DESC : {});
const limparNome = (n) => String(n || '').replace(/[®™©*"“”]/g, '').replace(/,?\s*presented by .*$/i, '')
  .replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
// A descrição de uma (a de uma "Reserved viewing area: X" é a do espetáculo X).
function infoDe(e) {
  if (!e) return {};
  const D = descs();
  if (D[e.id]) return D[e.id];
  const m = /^Reserved viewing area\s*:\s*(.+)$/i.exec(e.name || '');
  if (m) {
    const n = semAcento(limparNome(m[1]));
    const b = [...ENT.values()].find((x) => x.id !== e.id && D[x.id] && semAcento(limparNome(x.name)) === n);
    if (b) return { ...D[b.id], b: 'Zona reservada para ver o espetáculo, só para quem a reservou.' };
  }
  return {};
}
const terraDe = (e) => (typeof TERRAS === 'object' && TERRAS[infoDe(e).t]) || null;
function fotoFundo(e) {
  const t = terraDe(e), c = t ? [t[1], t[2]] : e.parque === 'daw' ? ['#3b2d6e', '#4f7fd0'] : ['#1d2b5c', '#3b2d6e'];
  return `background:radial-gradient(120% 90% at 80% 0%,rgba(255,255,255,.22),rgba(255,255,255,0) 60%),linear-gradient(150deg,${c[0]},${c[1]})`;
}
const fotoEmoji = (e) => infoDe(e).e || (e.entityType === 'SHOW' ? '🎭' : '🎢');
// As fotos de uma: [caminho na Commons, largura, autor, licença, onde (se não é em Paris)].
// u: a grande (960 px, a da folha); m: a pequena (250 px, a da lista).
function fotosDe(e) {
  return (infoDe(e).f || []).map(([c, w, a, lic, onde]) => {
    const n = c.slice(c.lastIndexOf('/') + 1), th = (px) => (w > px ? `${FOTO_UP}thumb/${c}/${px}px-${n}` : FOTO_UP + c);
    return { u: th(960), m: th(250), a, lic, onde, p: 'https://commons.wikimedia.org/wiki/File:' + n };
  });
}
function fotoDe(e) {
  const l = fotosDe(e), k = FOTO_ESC[e.id] || 0;
  return k < l.length ? l[k] : null;
}
const fotoImg = (u, alt) => `<img src="${esc(u)}" alt="${esc(alt || '')}" decoding="async" crossorigin="anonymous" onerror="this.remove()">`;
// A miniatura da linha: o desenho e, por cima, a foto (se a houver).
function fotoMini(e) {
  const f = fotoDe(e);
  return `<span class="atr-img" data-foto="${e.id}" style="${fotoFundo(e)}" aria-hidden="true"><i>${fotoEmoji(e)}</i>`
    + (f ? fotoImg(f.m).replace('<img ', '<img loading="lazy" ') : '') + '</span>';
}
// O cabeçalho da folha: a foto grande (ou o desenho), a terra e o nome por
// cima, o crédito e o 🔄.
function fotoHeroIn(e) {
  const f = fotoDe(e), n = fotosDe(e).length, t = terraDe(e), ela = elaDe(e.id);
  const onde = [t ? t[0] : e.entityType === 'SHOW' ? 'Espetáculo' : '', PARQUES[e.parque]?.nome].filter(Boolean).join(' · ');
  return `<i>${fotoEmoji(e)}</i>` + (f ? fotoImg(f.u, e.name) : '')
    + `<div class="eh-tx"><small>${esc(onde)}</small><h3>${esc(e.name)}${ela ? ' ' + ela : ''}</h3></div>`
    + (f ? `<a class="eh-cred" href="${esc(f.p)}" target="_blank" rel="noopener">📷 ${esc([f.onde ? 'Foto de ' + f.onde : '', f.a, f.lic].filter(Boolean).join(' · '))}</a>` : '')
    + (n ? `<button type="button" class="eh-outra" aria-label="Outra foto" onclick="fotoOutra('${e.id}')">${ic('foto')}</button>` : '');
}
const fotoHero = (e) => `<div class="ent-hero" data-fotog="${e.id}" style="${fotoFundo(e)}">${fotoHeroIn(e)}</div>`;
// Mudou a foto: troca-a onde está à vista, sem redesenhar o ecrã.
function fotoMostrar(id) {
  const e = ENT.get(id);
  if (!e) return;
  const f = fotoDe(e);
  document.querySelectorAll(`.atr-img[data-foto="${id}"]`).forEach((el) => {
    el.querySelector('img')?.remove();
    if (f) el.insertAdjacentHTML('beforeend', fotoImg(f.m));
  });
  const g = document.querySelector(`[data-fotog="${id}"]`);
  if (g) g.innerHTML = fotoHeroIn(e);
}
function fotoOutra(id) {
  const n = fotosDe(ENT.get(id)).length;
  if (!n) return;
  FOTO_ESC[id] = ((FOTO_ESC[id] || 0) + 1) % (n + 1);
  lsSet('dl_fotos_esc2', FOTO_ESC);
  fotoMostrar(id);
  toast(FOTO_ESC[id] < n ? `Foto ${FOTO_ESC[id] + 1} de ${n}` : 'Sem foto · 🔄 volta à primeira');
}
// A descrição na folha: as etiquetas, quanto dura, o texto e o "bom saber".
function descHtml(e) {
  const i = infoDe(e);
  if (!i.d) return '';
  const G = typeof GENEROS === 'object' ? GENEROS : {};
  const tags = String(i.g || '').split(' ').filter((g) => G[g]).map((g) => `<span>${G[g]}</span>`);
  if (i.m) tags.push(`<span>⌛ dura ~${i.m} min</span>`);
  return `<div class="ent-desc">${tags.length ? `<div class="ed-tags">${tags.join('')}</div>` : ''}<p>${esc(i.d)}</p>`
    + (i.b ? `<p class="ed-bom">💡 ${esc(i.b)}</p>` : '') + '</div>';
}

// ── a procura: a classificação que há ──
// A api.themeparks.wiki não tem notas nem avaliações. O que há é a fila: a
// média das 10h às 18h do que a vigia registou nestes dias (ESP). Quanto mais
// fila, mais a malta lá quer ir. Só as atrações com fila (as de 0 min, não).
const TOP_N = 10;                               // "🔥 n.º N" na linha só até aqui (em 🔥 Top, todas)
let _proc = { k: '', m: {} };
function procuraRank() {
  const k = ESP.at + ':' + ENT.size;
  if (_proc.k === k) return _proc.m;
  const v = [];
  for (const [id, o] of Object.entries(ESP.m || {})) {
    const e = ENT.get(id);
    if (e && e.entityType !== 'ATTRACTION') continue;
    const ws = Object.entries(o || {}).filter(([h, w]) => Number(h) >= 20 && Number(h) < 36 && w != null).map(([, w]) => w);
    if (ws.length < 4) continue;
    const w = Math.round(ws.reduce((a, b) => a + b, 0) / ws.length);
    if (w > 0) v.push([id, w]);
  }
  v.sort((a, b) => b[1] - a[1]);
  const m = {};
  v.forEach(([id, w], i) => { m[id] = { n: i + 1, w }; });
  _proc = { k, m };
  return m;
}

// ── "Estamos a fazer agora" ──
// A atração (ou espetáculo) onde estão: na fila, a andar, a ver. Só neste
// telemóvel (dl_aqui). Fica em cima no ecrã e as distâncias contam-se a partir
// dela (enquanto não houver GPS mais recente). Tem uma hora prevista para
// acabar (fim): num espetáculo, a sessão por que esperam (a de 12:00, se
// começaram às 11:42; se já tinha começado, daí a 10 min); numa atração, a
// fila que dizia quando chegaram + 5 min de volta (sem fila: a de costume, ou
// 15). Chegada essa hora fica feita sozinha (aquiVerificar, mesmo que a app
// tenha estado fechada), à hora da sessão ou à prevista; "+15 min" adia.
// "✓ Acabámos" marca-a já (à hora da sessão, num espetáculo que já começou).
let AQUI = lsGet('dl_aqui', null);              // { id, desde, w, fim, feitoEm, ses }
const AQUI_VOLTA = 5;                           // min de volta numa atração, depois da fila
function aquiPrever(e, desde) {
  const a = agoraEm(TZ), ag = a.min, min = (m) => desde + m * 60000;
  if (e.entityType !== 'ATTRACTION') {
    let s = sessoesHoje(e);
    if (!s.length) s = HORAS.m[e.id]?.[a.data]?.s || [];
    const ses = s.find((t) => hm2min(t) >= ag - 10);
    if (ses) { const f = hm2min(ses) - ag; return { fim: min(Math.max(f, 10)), feitoEm: min(f), ses }; }
    return { fim: min(20), feitoEm: null, ses: null };
  }
  const w = e.status === 'OPERATING' ? e.queue?.STANDBY?.waitTime ?? esperaTipica(e.id, ag) ?? 15 : 15;
  return { fim: min(w + AQUI_VOLTA), feitoEm: null, ses: null };
}
function aquiAtual() {
  // De outro dia: esquece-se (não se marca nada).
  if (AQUI && dataEmParis(new Date(AQUI.desde).toISOString()) !== agoraEm(TZ).data) { AQUI = null; lsSet('dl_aqui', null); }
  if (AQUI && !AQUI.fim) AQUI.fim = AQUI.desde + ((AQUI.w ?? 15) + AQUI_VOLTA) * 60000;   // de um build anterior
  if (AQUI && Date.now() >= AQUI.fim) setTimeout(aquiVerificar, 0);
  return AQUI && ENT.has(AQUI.id) ? AQUI : null;
}
// Chegou a hora prevista: fica feita (se não gravar, tenta outra vez daqui a 2 min).
let _aquiAuto = false;
async function aquiVerificar() {
  const a = AQUI;
  if (!a || _aquiAuto || !a.fim || Date.now() < a.fim || !ENT.has(a.id)) return;
  if (a.falhou && Date.now() - a.falhou < 120000) return;
  _aquiAuto = true;
  try {
    const ok = await fizemosAgora(a.id, Math.min(a.feitoEm || a.fim, Date.now()), { auto: true });
    if (!ok && AQUI === a) { a.falhou = Date.now(); lsSet('dl_aqui', a); }
  } finally { _aquiAuto = false; }
}
// A hora a que fica feita quando dizem "Acabámos" (ou começam outra): a da
// sessão num espetáculo que já começou; senão, agora.
const aquiFeitoEm = (a) => (a.feitoEm && a.feitoEm <= Date.now() ? a.feitoEm : undefined);
async function aquiComecar(id) {
  const e = ENT.get(id);
  if (!e) return;
  const a = aquiAtual();
  if (a && a.id !== id && confirm(`Acabaram ${ENT.get(a.id).name}? OK marca-a como feita.`)) await fizemosAgora(a.id, aquiFeitoEm(a));
  const desde = Date.now();
  AQUI = { id, desde, w: e.status === 'OPERATING' ? e.queue?.STANDBY?.waitTime ?? null : null, ...aquiPrever(e, desde) };
  lsSet('dl_aqui', AQUI);
  fecharFolha();
  if (AM.map) AM.map.closePopup();
  toast(`▶ ${e.name} · fica feita às ${h0(hmLocal(new Date(AQUI.fim).toISOString(), TZ))}`);
  renderAtual();
}
async function aquiAcabar() {
  const a = aquiAtual();
  if (a) await fizemosAgora(a.id, aquiFeitoEm(a));
}
function aquiCancelar() { AQUI = null; lsSet('dl_aqui', null); fecharFolha(); renderAtual(); }
// Ainda não acabou: mais 15 min (a contar de agora, se a hora já passou).
function aquiMais() {
  const a = aquiAtual();
  if (!a) return;
  a.fim = Math.max(a.fim, Date.now()) + 15 * 60000;
  delete a.falhou;
  lsSet('dl_aqui', a);
  toast(`Fica feita às ${h0(hmLocal(new Date(a.fim).toISOString(), TZ))}`);
  if (!$('folha').hidden && $('ent-fav')?.dataset.id === a.id) abrirEntidade(a.id);
  renderAtual();
}
// "Fica feita às 12:00 (a sessão)" + o "+15 min".
function aquiFimHtml(a) {
  const h = h0(hmLocal(new Date(a.fim).toISOString(), TZ));
  const porque = a.ses && a.feitoEm && a.fim - a.feitoEm < 60000 ? ' (a sessão)' : ENT.get(a.id)?.entityType === 'ATTRACTION' ? ' (fila + volta)' : '';
  return `✓ Fica feita às ${h}${porque} · <button type="button" class="lnk" onclick="event.stopPropagation();aquiMais()">+15 min</button>`;
}
// ── "Já fizemos" na folha (desde o build 27) ──
// Tocar numa hora marca logo: não há botão à parte (no build 26 escolhia-se a
// hora numa lista e "nada acontecia"; o botão ao lado gravava a hora que lá
// estivesse, a de agora). Só as horas oficiais (fizOpcoes): as sessões de hoje
// que já começaram; sem sessões, de 15 em 15 min dentro do horário dela (até
// à hora de fecho), primeiro a hora e depois os minutos. Feita hoje, aparece
// "Fizemos hoje às 16:30" com "Mudar a hora" e "Desfazer", e só "＋ Fizemos
// outra vez" grava outra (não se grava duas vezes sem querer). A folha fica
// aberta e atualiza-se (fizRefrescar).
const FIZ = { id: null, modo: null, it: null, h: null, dia: null };   // modo: null | 'outra' | 'mudar' (o item `it`); h: a hora escolhida; dia: o dia escolhido
// Os dias que se podem marcar: os da viagem até hoje (desde o build 28: "queria
// marcar isto como feito no primeiro dia").
const fizDias = () => { const h = agoraEm(TZ).data; return DIAS.filter((d) => d <= h); };
const fizDia = (id) => (FIZ.id === id && FIZ.dia && fizDias().includes(FIZ.dia) ? FIZ.dia : agoraEm(TZ).data);
const fizDiaRot = (d, hoje) => diaPassTxt(d, hoje).replace(/^./, (c) => c.toUpperCase());
// As horas que se podem escolher nesse dia: as sessões (hoje, as que já
// começaram; num dia que passou, todas; se as desse dia já não se sabem, as de
// outro dia, `de`: costumam ser as mesmas), ou de 15 em 15 min dentro do
// horário (hoje, até agora).
function fizOpcoes(e, dia) {
  const a = agoraEm(TZ), hoje = dia === a.data;
  let s = sessoesDia(e, dia), de = null;
  if (!s.length && !hoje && e.entityType === 'SHOW') {
    for (const d of [a.data, ...DIAS]) {
      const t = d !== dia ? sessoesDia(e, d) : [];
      if (t.length) { s = t; de = d; break; }
    }
  }
  if (s.length) return { ses: s, l: hoje ? s.filter((t) => hm2min(t) <= a.min) : s, de };
  const j = objJanela(e, dia), l = [];
  let f = j ? hm2min(j.f) : 1439;
  if (j && f <= hm2min(j.a)) f = 1439;
  if (hoje) f = Math.min(f, a.min);
  for (let m = Math.ceil(hm2min(j ? j.a : '08:00') / QUARTO) * QUARTO; m <= f; m += QUARTO) l.push(somarMin('00:00', m));
  return { ses: null, l, abre: j ? j.a : null };
}
const fizChip = (t, on, acao) => `<button type="button" class="fz-c${on ? ' on' : ''}" onclick="${acao}">${t}</button>`;
// O escolher: o dia (se já passou algum da viagem; no "Mudar a hora" fica o
// dia dela, `diaFixo`) e a hora: as sessões (um toque), ou a hora e depois o quarto.
function fizEscolherHtml(e, tit, extra, diaFixo) {
  const hoje = agoraEm(TZ).data, dias = diaFixo ? [] : fizDias(), dia = diaFixo || fizDia(e.id);
  const { ses, l, abre, de } = fizOpcoes(e, dia);
  let cs, sub;
  if (!l.length) {      // (só hoje: num dia que passou há sempre horas)
    sub = (ses ? `A 1.ª sessão de hoje é às ${h0(ses[0])}.` : `Ainda não abriu hoje${abre ? ` (abre às ${h0(abre)})` : ''}.`)
      + (dias.length > 1 ? ' Foi noutro dia? Toquem no dia.' : '');
    cs = '';
  } else {
    const fim = ': fica logo marcada.';
    if (ses || l.length <= 8) {
      sub = (ses ? 'Toquem na sessão' : 'Toquem na hora') + fim;
      cs = `<div class="fz-cs">${l.map((t) => fizChip(h0(t), false, `fizPor('${e.id}','${t}')`)).join('')}</div>`;
    } else {
      const horas = [...new Set(l.map((t) => Number(t.slice(0, 2))))];
      const hs = FIZ.id === e.id && horas.includes(FIZ.h) ? FIZ.h : null;
      sub = (hs == null ? 'Toquem na hora e depois nos minutos' : 'E agora os minutos') + fim;
      cs = `<div class="fz-cs">${horas.map((h) => fizChip(h + 'h', h === hs, `fizHora('${e.id}',${h})`)).join('')}</div>`
        + (hs == null ? '' : `<div class="fz-cs fz-q">${l.filter((t) => Number(t.slice(0, 2)) === hs)
          .map((t) => fizChip(h0(t), false, `fizPor('${e.id}','${t}')`)).join('')}</div>`);
    }
    if (de) sub += ` <span class="fz-de">As sessões de ${diaPassTxt(dia, hoje)} já não se sabem: estas são as de ${diaPassTxt(de, hoje)} (costumam ser as mesmas).</span>`;
  }
  const ds = dias.length > 1 ? `<div class="fz-cs fz-d">${dias.map((d) => fizChip(fizDiaRot(d, hoje), d === dia, `fizDiaPor('${e.id}','${d}')`)).join('')}</div>` : '';
  return `<div class="eg fz"><span class="eg-ic verde">${ic('check')}</span><div class="eg-tx"><b>${tit}</b>${ds}<small>${sub}${extra || ''}</small>${cs}</div></div>`;
}
// O grupo do registo (#ent-fiz): "Estamos a fazer agora" (se ainda não a
// fizeram hoje); cada vez que a fizeram nos dias da viagem (Mudar a hora ·
// Desfazer); e "Já fizemos — quando?" (o dia e a hora) ou, se já há alguma,
// "＋ Fizemos outra vez" (só assim se grava outra: nunca sem querer).
function fizGrupoHtml(e) {
  if (!e) return '';
  const a = agoraEm(TZ), hoje = a.data, show = e.entityType === 'SHOW', id = e.id;
  const feitas = PLANO.filter((i) => i.entidade_id === id && feitaMao(i) && DIAS.includes(horaFeita(i).d))
    .map((i) => ({ i, f: horaFeita(i) })).sort((x, y) => (x.f.d + x.f.hm).localeCompare(y.f.d + y.f.hm));
  const cancelar = ` <button type="button" class="lnk" onclick="fizModo('${id}')">Cancelar</button>`;
  const vb = show ? 'Vimos' : 'Fizemos';
  let h = '';
  if (!feitas.some((x) => x.f.d === hoje)) {
    const prox = proxSessoes(e, hoje).find((t) => hm2min(t) >= a.min - 5);
    h += `<button type="button" class="eg" onclick="aquiComecar('${id}')"><span class="eg-ic azul">${ic('play', 'cheio')}</span>
      <span class="eg-tx"><b>Estamos a fazer agora</b><small>${show ? (prox ? 'Fica feito à hora da sessão' : 'Fica feito sozinho daqui a 20 min') : 'Fica feita sozinha no fim da volta'}</small></span><span class="eg-seta">›</span></button>`;
  }
  h += feitas.map(({ i, f }) => (FIZ.id === id && FIZ.modo === 'mudar' && FIZ.it === i.id
    ? fizEscolherHtml(e, `A que horas foi${f.d === hoje ? '' : ' ' + diaPassTxt(f.d, hoje)}? <small class="fz-era">(estava ${h0(f.hm)})</small>`, cancelar, f.d)
    : `<div class="eg fz ok"><span class="eg-ic verde">${ic('check')}</span><div class="eg-tx"><b>${vb} ${diaPassTxt(f.d, hoje)} às ${h0(f.hm)}</b>`
      + `<span class="fz-bts"><button type="button" class="lnk" onclick="fizModo('${id}','mudar',${i.id})">Mudar a hora</button>`
      + `<button type="button" class="lnk nao" onclick="fizDesfazer(${i.id})">Desfazer</button></span></div></div>`)).join('');
  if (!feitas.length) h += fizEscolherHtml(e, show ? 'Já vimos — quando?' : 'Já fizemos — quando?');
  else h += FIZ.id === id && FIZ.modo === 'outra' ? fizEscolherHtml(e, 'Outra vez — quando?', cancelar)
    : `<button type="button" class="eg fz-outra" onclick="fizModo('${id}','outra')">＋ ${vb} outra vez</button>`;
  return h;
}
function fizPintar(id) {
  const g = $('ent-fiz');
  if (g && $('ent-fav')?.dataset.id === id) g.innerHTML = fizGrupoHtml(ENT.get(id));
}
function fizModo(id, modo, it) { Object.assign(FIZ, { id, modo: modo || null, it: it ?? null, h: null, dia: null }); fizPintar(id); }
function fizHora(id, h) { FIZ.id = id; FIZ.h = h; fizPintar(id); }
function fizDiaPor(id, d) { FIZ.id = id; FIZ.dia = d; FIZ.h = null; fizPintar(id); }
// Depois de gravar: a folha fica aberta (o registo e o objetivo atualizados)
// e a lista por trás também.
function fizRefrescar(id) { Object.assign(FIZ, { id, modo: null, it: null, h: null, dia: null }); fizPintar(id); objRefrescar(id); }
let _fizOcup = false;                                       // dois toques não gravam duas vezes
async function fizPor(id, hm) {
  const e = ENT.get(id);
  if (!e || _fizOcup) return;
  _fizOcup = true;
  try {
    const it = FIZ.id === id && FIZ.modo === 'mudar' ? PLANO.find((x) => x.id === FIZ.it) : null;
    if (it) {
      const dia = horaFeita(it).d, d = { feito_em: isoParis(dia, hm) };
      await sbReq('PATCH', `plano?id=eq.${it.id}`, d, { Prefer: 'return=minimal' });
      Object.assign(it, d); lsSet('dl_plano', PLANO);
      toast(`✓ ${e.name} · passou para as ${h0(hm)}`);
    } else await fizemosAgora(id, null, { ficar: true, dia: fizDia(id), hm });
  } catch (err) { toast('Não gravou: ' + err.message, 1); }
  finally { _fizOcup = false; }
  fizRefrescar(id);
}
async function fizDesfazer(iid) {
  const it = PLANO.find((x) => x.id === iid);
  if (!it || !confirm(`Desfazer? ${ENT.get(it.entidade_id)?.name || it.titulo} fica como não feita às ${h0(horaFeita(it).hm)}.`)) return;
  const d = { feito: false, feito_em: null };
  try {
    await sbReq('PATCH', `plano?id=eq.${it.id}`, d, { Prefer: 'return=minimal' });
    Object.assign(it, d); lsSet('dl_plano', PLANO);
    toast('Desfeito');
  } catch (err) { toast('Não gravou: ' + err.message, 1); }
  fizRefrescar(it.entidade_id);
}

// ── as favoritas ──
let FAVS = new Set(lsGet('dl_favs', []));
let FAV_PEND = lsGet('dl_favs_pend', {});       // id → true (pôr) | false (tirar), por gravar na BD
async function favGravar(id, sim) {
  if (sim) await sbReq('POST', 'favoritas', { entidade_id: id, nome: ENT.get(id)?.name || null }, { Prefer: 'return=minimal,resolution=ignore-duplicates' });
  else await sbReq('DELETE', `favoritas?entidade_id=eq.${encodeURIComponent(id)}`, undefined, { Prefer: 'return=minimal' });
}
async function carregarFavoritas() {
  try {
    for (const [id, sim] of Object.entries(FAV_PEND)) { await favGravar(id, sim); delete FAV_PEND[id]; }
    const r = await sbReq('GET', 'favoritas?select=entidade_id');
    const novo = new Set((r || []).map((x) => x.entidade_id));
    const mudou = novo.size !== FAVS.size || [...novo].some((id) => !FAVS.has(id));
    FAVS = novo; lsSet('dl_favs', [...FAVS]);
    return mudou;
  } catch (e) { return false; } finally { lsSet('dl_favs_pend', FAV_PEND); }
}
async function favAlternar(id) {
  const sim = !FAVS.has(id);
  if (sim) FAVS.add(id); else FAVS.delete(id);
  FAV_PEND[id] = sim;
  lsSet('dl_favs', [...FAVS]); lsSet('dl_favs_pend', FAV_PEND);
  const b = $('ent-fav');
  if (b && b.dataset.id === id) { b.classList.toggle('on', sim); b.setAttribute('aria-pressed', sim); }
  if (TAB === 'atr') atrLista();
  else if (TAB === 'mapa') atrMapaDesenhar();
  else if (TAB === 'prox') proxLista();
  if (sim) toast(`★ ${ENT.get(id)?.name || ''} nas favoritas`);
  try { await favGravar(id, sim); delete FAV_PEND[id]; lsSet('dl_favs_pend', FAV_PEND); }
  catch (e) { /* fica neste telemóvel e grava-se no próximo carregarFavoritas */ }
}
const btnFav = (id, on) => `<button type="button" class="atr-fav${on ? ' on' : ''}" aria-label="${on ? 'Tirar das favoritas' : 'Marcar como favorita'}" `
  + `onclick="event.stopPropagation();favAlternar('${id}')">${on ? '★' : '☆'}</button>`;

function planoPorEnt() {
  const m = new Map();
  for (const it of PLANO) if (it.entidade_id && it.tipo !== 'reserva') {
    if (!m.has(it.entidade_id)) m.set(it.entidade_id, []);
    m.get(it.entidade_id).push(it);
  }
  return m;
}
// De onde se contam os minutos a pé: onde estão (o GPS deste ecrã, do Agora
// ou do Ao vivo, ou o último ponto do rasto, de há menos de 15 min), se os
// pôs no resort; senão a entrada dos parques.
function atrRef() {
  const agora = Date.now();
  const c = [[VGEO.pos, VGEO.at], [AG.pos, AG.at]];
  const u = RASTO[RASTO.length - 1];
  if (u) c.push([u.p, u.t]);
  const b = c.filter(([p, t]) => p && agora - t < 15 * 60000 && metros(p, RESORT_C) < 3000).sort((x, y) => y[1] - x[1])[0];
  // A fazer agora uma atração: é lá que estão (até haver GPS mais recente).
  const aq = aquiAtual(), qa = aq && posEnt(aq.id);
  if (qa && (!b || b[1] < aq.desde)) return { p: qa, gps: true, aqui: true, at: agora, txt: ENT.get(aq.id).name };
  if (b) return { p: b[0], gps: true, at: b[1], txt: agora - b[1] < 3 * 60000 ? 'onde estás' : `onde estavas ${haQuanto(b[1])}` };
  return { p: ENTRADA, gps: false, longe: !!(VGEO.pos && metros(VGEO.pos, RESORT_C) >= 3000), txt: 'a entrada dos parques' };
}
const atrDoTipo = (e) => e.entityType === 'ATTRACTION' || (e.entityType === 'SHOW' && !/^Reserved/i.test(e.name));
function atrPassa(e, its) {
  if (ATR_F === 'ela' && (!elaDe(e.id) || !elaPode(e))) return false;
  if (ATR_F === 'fav' && !FAVS.has(e.id)) return false;
  if (ATR_F === 'feitas' && !its.some(feitaMao)) return false;
  // (sem acentos, apóstrofos nem pontuação: "let’s save" encontra "Let's Save…")
  const q = nomeNorm(ATR_Q);
  return !q || nomeNorm(e.name).includes(q);
}
// O melhor primeiro (a ordem ⏱ Espera e a cara de um grupo no mapa): o que
// se pode fazer (a funcionar, ou com sessão hoje) e, nisso, o que se faz mais
// cedo — a fila mais curta, ou a sessão que começa primeiro.
function atrMelhor(a, b) {
  return (a.rk - b.rk) || (a.ate - b.ate) || nomeOrdem(a.e.name).localeCompare(nomeOrdem(b.e.name));
}

// As de adultos: as que ela não pode pela altura (se disseram quanto mede),
// senão as de 1 m para cima. Não vão ao mapa, a não ser favoritas ou feitas.
const ALTURA_ADULTOS = 100;
function deAdultos(e) {
  const a = alturaDe(e);
  return !!a && (ALTURA_ELA ? ALTURA_ELA < a.cm : a.cm >= ALTURA_ADULTOS);
}
// Tudo o que o ecrã mostra, já filtrado e ordenado. op.mapa: tudo, sem os
// filtros nem a pesquisa da lista, menos as de adultos (deAdultos).
function atrDados(op = {}) {
  const porEnt = planoPorEnt();
  const agora = agoraEm(TZ), ag = agora.min, hoje = agora.data;
  const ref = atrRef(), rank = procuraRank(), aq = aquiAtual(), objs = objHoje();
  const todas = [...ENT.values()].filter(atrDoTipo);   // (o /live e o que só vem do horário publicado: semLive)
  const lst = todas.map((e) => {
    const its = (porEnt.get(e.id) || []).slice().sort((a, b) => (a.dia + (a.hora || '')).localeCompare(b.dia + (b.hora || '')));
    if (!op.mapa && !atrPassa(e, its)) return null;
    const at = e.entityType === 'ATTRACTION';
    if (op.mapa && at && e.id !== AM.ver && !FAVS.has(e.id) && !objs.has(e.id) && !its.some(feitaMao) && deAdultos(e)) return null;
    const q = posEnt(e.id);
    // As sessões: as do /live; se ainda não as tiver, as do /schedule.
    let s = at ? [] : sessoesHoje(e);
    if (!at && !s.length) s = (HORAS.m[e.id]?.[hoje]?.s || []).slice();
    const fut = s.filter((t) => hm2min(t) >= ag);
    const opera = e.status === 'OPERATING';
    const w = at && opera ? e.queue?.STANDBY?.waitTime ?? null : null;
    const disp = at ? opera || e.status === 'DOWN' : fut.length > 0 || (!s.length && opera);
    return { e, at, its, q, s, fut, w, disp,
      // 0: dá para fazer · 1: parada, ou sem horário · 2: fechada / acabou hoje
      rk: at ? (opera ? 0 : disp ? 1 : 2) : (fut.length ? 0 : disp ? 1 : 2),
      tarde: !at && fut.length > 0 && hm2min(fut[0]) - ag > TARDE_MIN,
      ate: at ? (opera ? w ?? 0 : 1e4) : (fut.length ? hm2min(fut[0]) - ag : 1e4),
      t: at && opera ? esperaTipica(e.id, ag) : null,
      d: q ? metros(ref.p, q) : null,
      feitas: its.filter(feitaMao), fav: FAVS.has(e.id), ela: elaDe(e.id),
      alt: alturaDe(e), pr: rank[e.id] || null, aqui: !!aq && aq.id === e.id, obj: objs.get(e.id) || null };
  }).filter(Boolean);
  const nm = (a, b) => nomeOrdem(a.e.name).localeCompare(nomeOrdem(b.e.name));
  const dd = (a, b) => (a.d ?? 1e9) - (b.d ?? 1e9);
  if (ATR_O === 'perto') lst.sort((a, b) => dd(a, b) || nm(a, b));
  else if (ATR_O === 'espera') lst.sort((a, b) => atrMelhor(a, b) || dd(a, b));
  else if (ATR_O === 'top') lst.sort((a, b) => ((a.pr?.n ?? 1e4) - (b.pr?.n ?? 1e4)) || (b.at - a.at) || nm(a, b));
  else lst.sort(nm);
  return { lst, todas, porEnt, ref, pqAqui: parqueOnde(ref), ag, hoje };
}
// Em que parque estão (o da coisa mais perto, a menos de 400 m): o outro diz-se.
function parqueOnde(ref) {
  let pq = null;
  if (ref.gps) {
    let melhor = 400;
    for (const e of ENT.values()) {
      const q = posEnt(e.id);
      const m = q ? metros(ref.p, q) : 1e9;
      if (m < melhor) { melhor = m; pq = e.parque; }
    }
  }
  return pq;
}

function atrOrdem(o) { ATR_O = o; lsSet('dl_atr_ord', o); renderAtracoes(); }
function atrFiltro(f) { ATR_F = f; renderAtracoes(); }
function atrFeitasDia(d) { ATR_FD = d; renderAtracoes(); }
function atrProcurar() {
  if (ATR_PROC || ATR_Q) { ATR_PROC = false; ATR_Q = ''; renderAtracoes(); return; }
  ATR_PROC = true; renderAtracoes();
  $('atr-q')?.focus();
}

function renderAtracoes() {
  // A escrever na caixa de procurar: só a lista (senão fugia o teclado).
  if (document.activeElement?.id === 'atr-q' && $('atr-lista')) { atrLista(); return; }
  // Em ✓ Feitas, no lugar da ordem, os dias (a lista é por dia e hora).
  const hoje = agoraEm(TZ).data, fds = ATR_F === 'feitas' ? feitasDias() : null;
  if (fds && !fds.includes(ATR_FD)) ATR_FD = '';
  const seg = fds ? [['', 'Todos'], ...fds.map((d) => [d, diaPassTxt(d, hoje).replace(/^./, (c) => c.toUpperCase())])]
    .map(([d, t]) => `<button type="button" class="${ATR_FD === d ? 'on' : ''}" onclick="atrFeitasDia('${d}')">${t}</button>`).join('')
    : [['perto', '🚶 Perto'], ['espera', '⏱ Espera'], ['top', '🔥 Top'], ['az', 'A–Z']]
      .map(([o, t]) => `<button type="button" class="${ATR_O === o ? 'on' : ''}" onclick="atrOrdem('${o}')">${t}</button>`).join('');
  let html = `<div class="atr-ctl"><div class="seg mini">${seg}</div></div>`;
  html += '<div id="atr-ref" class="atr-ref"></div>';
  html += `<div class="chips atr-chips"><button type="button" class="chip${ATR_PROC || ATR_Q ? ' on' : ''}" aria-label="Procurar" onclick="atrProcurar()">🔎${ATR_PROC || ATR_Q ? ' ✕' : ''}</button>`
    + [['todas', 'Todas'], ['fav', '★ Favoritas'], ['ela', '👧 Para ela'], ['feitas', '✓ Feitas']]
      .map(([f, t]) => `<button type="button" class="chip${ATR_F === f ? ' on' : ''}" onclick="atrFiltro('${f}')">${t}</button>`).join('') + '</div>';
  if (ATR_PROC || ATR_Q) html += `<input id="atr-q" class="atr-q" type="search" placeholder="Procurar atração ou espetáculo…" value="${esc(ATR_Q)}" oninput="ATR_Q=this.value;atrLista()">`;
  if (ATR_F === 'ela') html += `<p class="atr-dica">👧 Calmas para 3 anos, e as de ❄️ Frozen e 👑 princesas. 📏 <button type="button" class="lnk" onclick="alturaPerguntar()">${ALTURA_ELA
    ? `Ela mede ${cmTxt(ALTURA_ELA)} ✏️` : 'Quanto mede ela?'}</button>${ALTURA_ELA ? ' (só as que ela pode)' : ''}</p>`;
  if (ATR_O === 'top') html += `<p class="atr-dica">🔥 As que têm mais fila nestes dias (a média das 10h às 18h): é onde a malta mais quer ir.</p>`;
  html += '<div id="atr-aqui"></div><div id="atr-lista"></div>';
  $('s-atr').innerHTML = html;
  atrLista();
  atrGeoAuto();
}

function atrRefPintar(D) {
  const el = $({ plano: 'pl-ref', prox: 'prox-ref', comer: 'comer-ref' }[TAB] || 'atr-ref');
  if (!el) return;
  const ref = D ? D.ref : atrRef();
  const fresco = ref.gps && !ref.aqui && Date.now() - ref.at < 3 * 60000;
  let esq;
  if (ref.aqui) esq = `▶ A pé desde <b>${esc(ref.txt)}</b>`;
  else if (ref.gps) esq = `📍 A pé desde <b>${esc(ref.txt)}</b>`;
  else if (ATG.geo != null) esq = '📍 A procurar onde estás…';
  else esq = `🚪 A pé desde <b>a entrada</b>${ref.longe ? ' <small>(estás longe)</small>' : ''}`
    + (ATG.perm === 'denied' ? ' <small>(sem acesso à localização)</small>' : '');
  const btn = !fresco && ATG.geo == null && ATG.perm !== 'denied' && navigator.geolocation
    ? '<button type="button" class="btn-geo" onclick="atrGeoIniciar(true)">📍 Usar onde estou</button>' : '';
  el.innerHTML = `<span>${esq}</span>${btn || (LIVE.at ? `<small class="atr-at">⟳ ${esc(haQuanto(LIVE.at))}</small>` : '')}`;
}

function atrLista() {
  const el = $('atr-lista');
  if (!el) return;
  const D = atrDados();
  atrRefPintar(D);
  const aqEl = $('atr-aqui');
  if (aqEl) aqEl.innerHTML = atrAquiHtml();
  const linhas = (l) => `<div class="lista">${l.map((x) => atrLinha(x, D)).join('')}</div>`;
  let html = '';
  if (ATR_F === 'feitas') html = feitasHtml(D);
  else if (ATR_O === 'az') {
    for (const c of ['dlp', 'daw']) {
      const l = D.lst.filter((x) => x.e.parque === c);
      if (l.length) html += `<h4 class="atr-pq">${PARQUES[c].ic} ${esc(PARQUES[c].nome)} <small>${l.length} · hoje ${horarioTxt(c, D.hoje)}</small></h4>` + linhas(l);
    }
  } else {
    // Para agora: o que está a funcionar e os espetáculos com sessão na próxima
    // hora. Depois, fechados: os espetáculos de mais tarde (pela hora) e o resto.
    const sim = D.lst.filter((x) => x.disp && !x.tarde), nao = D.lst.filter((x) => !x.disp);
    const tarde = D.lst.filter((x) => x.tarde).sort((a, b) => (a.ate - b.ate) || ((a.d ?? 1e9) - (b.d ?? 1e9)));
    const rot = 'Fechadas agora (ou sem mais sessões hoje)';
    if (sim.length) html += linhas(sim);
    if (tarde.length) {
      html += `<details class="atr-fech"${ATR_TARDE || !sim.length ? ' open' : ''} ontoggle="ATR_TARDE=this.open">`
        + `<summary>🎭 Mais tarde hoje (daqui a mais de 1 h) · ${tarde.length}</summary>${linhas(tarde)}</details>`;
    }
    if (nao.length && (sim.length || tarde.length)) {
      html += `<details class="atr-fech"${ATR_FECH ? ' open' : ''} ontoggle="ATR_FECH=this.open"><summary>${rot} · ${nao.length}</summary>${linhas(nao)}</details>`;
    } else if (nao.length) html += `<h4 class="atr-pq">${rot} <small>${nao.length}</small></h4>` + linhas(nao);
  }
  if (!D.lst.length) html = `<div class="vazio">${(LIVE.dlp || []).length ? 'Nada com este filtro.' : 'Sem dados ainda. Puxa o ecrã para baixo para atualizar.'}</div>`;
  html += atrResumoHtml(D);
  html += ATR_F === 'feitas' ? '<p class="rodape">✓ À direita, a hora a que a fizeram: num espetáculo 🎭, a da sessão; numa atração, ao quarto de hora.</p>'
    : `<p class="rodape">⏱ À direita, a fila agora (nos espetáculos 🎭, a próxima sessão)${Object.keys(ESP.m).length
    ? `; o "costume" é a ${espDiasTxt()} para esta hora` : ''}.</p>`;
  el.innerHTML = html;
}

// ── ✓ Feitas: o diário ──
// O que marcaram como feito, por dia (o mais recente em cima) e, em cada dia,
// pela hora oficial (horaFeita: a da sessão, ou o quarto de hora). Todas
// iguais: sem o estado de agora (fila, fechada, "fecha às"), que aqui só
// baralhava. Uma feita duas vezes aparece duas vezes.
function feitasDias() {
  return [...new Set(PLANO.filter((i) => feitaMao(i) && i.entidade_id && ENT.has(i.entidade_id) && atrDoTipo(ENT.get(i.entidade_id)))
    .map((i) => horaFeita(i).d))].sort();
}
function feitasHtml(D) {
  const l = D.lst.flatMap((x) => x.feitas.map((i) => ({ x, i, ...horaFeita(i) }))).filter((f) => !ATR_FD || f.d === ATR_FD);
  const dias = [...new Set(l.map((f) => f.d))].sort().reverse();
  return dias.map((d) => {
    const fs = l.filter((f) => f.d === d).sort((a, b) => (a.hm || '99').localeCompare(b.hm || '99') || nomeOrdem(a.x.e.name).localeCompare(nomeOrdem(b.x.e.name)));
    const rot = diaPassTxt(d, D.hoje).replace(/^./, (c) => c.toUpperCase());
    return `<h4 class="atr-pq">${rot} <small>${rot.startsWith('Hoje') || rot.startsWith('Ontem') ? diaCurto(d).toLowerCase() + ' · ' : ''}`
      + `${fs.length} feita${fs.length > 1 ? 's' : ''}</small></h4><div class="lista">${fs.map((f) => feitaLinha(f)).join('')}</div>`;
  }).join('');
}
function feitaLinha({ x, i, hm, ses }) {
  const { e } = x, show = e.entityType === 'SHOW', t = terraDe(e);
  const onde = [t ? t[0] : show ? 'Espetáculo' : 'Atração', PARQUES[e.parque]?.curto].filter(Boolean).join(' · ');
  return `<div class="lv atr feita${show ? ' show' : ''}" onclick="abrirEntidade('${e.id}')">` + btnFav(e.id, x.fav) + fotoMini(e)
    + `<div class="lv-tx"><b>${esc(e.name)} ${x.ela}</b><small>${show ? '🎭 ' : ''}${esc(onde)}</small>`
    + (i.objetivo ? '<small class="ob">🎯 Era objetivo do dia</small>' : '')
    + `</div><span class="sess feita-h"><b>${hm ? h0(hm) : '—'}</b><small>${ses ? 'a sessão' : '✓ feita'}</small></span></div>`;
}

function atrLinha(x, D) {
  const { e, at, feitas } = x;
  let dir = '';
  if (at) dir = e.status === 'OPERATING'
    ? `<span class="espera ${corEspera(x.w)}">${x.w != null ? x.w : '–'}<small>min</small></span>`
    : `<span class="estado e-${esc(e.status || 'CLOSED')}">${e.semLive ? 'sem dados' : ESTADO_TXT[e.status] || esc(e.status || '?')}</span>`;
  else if (x.fut.length) {
    const falta = hm2min(x.fut[0]) - D.ag;
    dir = `<span class="sess${falta <= 30 ? ' ja' : ''}"><b>${h0(x.fut[0])}</b><small>${falta <= 0 ? 'agora' : falta <= 90 ? `daqui a ${falta} min` : 'próxima'}</small></span>`;
  }
  // A pé, e o parque quando não é aquele onde estão.
  const outro = ATR_O !== 'az' && e.parque !== D.pqAqui;
  const l1 = [x.d != null ? aPeTxt(x.d) : '', outro ? PARQUES[e.parque].curto : ''].filter(Boolean).join(' · ');
  let l2;
  if (at) {
    const h = HORAS.m[e.id]?.[D.hoje];
    let horas = '';
    if (h && h.a && h.f) {     // só quando conta: fecha daqui a pouco, ou ainda vai abrir
      // (a funcionar depois da hora de fecho dela: o /live manda, não se diz nada)
      const fh = hm2min(h.f) - D.ag;
      if (e.status === 'OPERATING' && fh > 0 && fh <= 90) horas = `<i class="mais">fecha às ${h0(h.f)}</i>`;
      else if (e.status === 'CLOSED' && D.ag < hm2min(h.a)) horas = `abre às ${h0(h.a)}`;
    }
    if (e.depoisFecho) horas = `o parque fechou às ${h0(e.depoisFecho)}`;
    const { w, t } = x;
    const cmp = t == null ? '' : w != null && w <= t - 10 ? `<i class="menos">🟢 menos do que o costume (~${t})</i>`
      : w != null && w >= t + 15 ? `<i class="mais">🔺 mais do que o costume (~${t})</i>` : ATR_O === 'top' ? '' : `costuma ~${t} min`;
    // Em 🔥 Top, a média já está na linha: o costume diz-se sem o número.
    const cmpTop = ATR_O !== 'top' || t == null ? cmp : w != null && w <= t - 10 ? '<i class="menos">🟢 agora menos fila</i>'
      : w != null && w >= t + 15 ? '<i class="mais">🔺 agora mais fila</i>' : '';
    const top = x.pr && (ATR_O === 'top' || x.pr.n <= TOP_N)
      ? `<i class="top">🔥 n.º ${x.pr.n}${ATR_O === 'top' ? ` · ~${x.pr.w} min em média` : ''}</i>` : '';
    const alt = x.alt ? `<i class="alt${elaPode(e) ? '' : ' nao'}">📏 ${cmTxt(x.alt.cm)}${!ALTURA_ELA ? '' : elaPode(e) ? ' ✓' : ' · ela não'}</i>` : '';
    l2 = [top, alt, horas, cmpTop].filter(Boolean).join(' · ');
  } else {
    l2 = '🎭 ' + (x.fut.length > 1 ? `depois ${x.fut.slice(1, 4).map(h0).join(' · ')}${x.fut.length > 4 ? '\u00a0…' : ''}`
      : x.fut.length ? 'a última de hoje' : x.s.length ? 'já não há mais sessões hoje'
      : e.status === 'OPERATING' ? 'espetáculo, sem horário publicado' : 'sem sessões hoje');
  }
  if (e.semLive) l2 = [l2, '<i>só no horário publicado</i>'].filter(Boolean).join(' · ');
  const l3 = [
    x.aqui ? `<small class="aq">▶ A fazer agora · fica feita às ${h0(hmLocal(new Date(AQUI.fim).toISOString(), TZ))}</small>` : '',
    x.obj ? `<small class="ob">🎯 Objetivo de hoje${x.obj.hora ? ' · às ' + h0(hhmm(x.obj.hora)) : ''}</small>` : '',
    feitas.length ? `<small class="feita">✓ Já fizemos · ${feitas.map((i) => feitaQuando(i, D.hoje)).join(' · ')}</small>` : '',
    CRIANCA[e.id] ? `<small>${esc(CRIANCA[e.id])}</small>` : '',
  ].join('');
  return `<div class="lv atr${at ? '' : ' show'}${feitas.length ? ' feita' : ''}${x.aqui ? ' aqui' : ''}${x.disp ? '' : ' acabou'}" onclick="abrirEntidade('${e.id}')">` + btnFav(e.id, x.fav) + fotoMini(e)
    + `<div class="lv-tx"><b>${esc(e.name)} ${x.ela}</b>`
    + (l1 ? `<small class="dist${ATR_O === 'perto' ? ' forte' : ''}">${l1}</small>` : '')
    + (l2 ? `<small>${l2}</small>` : '') + l3 + `</div>${dir}</div>`;
}

// O cartão de cima: o que estão a fazer agora (com "✓ Acabámos").
function atrAquiHtml() {
  const a = aquiAtual();
  if (!a) return '';
  const e = ENT.get(a.id);
  const w = e.entityType === 'ATTRACTION' && e.status === 'OPERATING' ? e.queue?.STANDBY?.waitTime ?? null : null;
  const fila = [a.w != null ? `a fila dizia ${a.w} min quando chegaram` : '', w != null && w !== a.w ? `agora diz ${w}` : ''].filter(Boolean).join(' · ');
  return `<div class="card atr-aqui" onclick="abrirEntidade('${a.id}')"><div class="aq-tx">`
    + `<small>▶ A fazer agora · desde as ${h0(hmLocal(new Date(a.desde).toISOString(), TZ))} (${esc(haQuanto(a.desde))})</small>`
    + `<b>${esc(e.name)} ${elaDe(a.id)}</b>${fila ? `<small>${fila}</small>` : ''}<small class="aq-ate">${aquiFimHtml(a)}</small></div>`
    + '<button type="button" class="btn-pri aq-fim" onclick="event.stopPropagation();aquiAcabar()">✓ Acabámos</button>'
    + '<button type="button" class="aq-x" aria-label="Afinal não" onclick="event.stopPropagation();aquiCancelar()">✕</button></div>';
}

function atrResumoHtml(D) {
  if (!D.todas.length) return '';
  const feita = (id) => (D.porEnt.get(id) || []).some(feitaMao);
  const nFav = D.todas.filter((e) => FAVS.has(e.id)).length, nFeitas = D.todas.filter((e) => feita(e.id)).length;
  const favFeitas = D.todas.filter((e) => FAVS.has(e.id) && feita(e.id)).length;
  return `<div class="card atr-resumo"><div><b>${nFeitas}</b><small>já fizemos</small></div><div><b>${nFav}</b><small>★ favoritas</small></div>`
    + `<div><b>${D.todas.length}</b><small>no total</small></div>`
    + (nFav ? `<div class="atr-barra" title="Das favoritas, já fizemos ${favFeitas} de ${nFav}"><i style="width:${Math.round(100 * favFeitas / nFav)}%"></i></div>`
      + `<p>Das favoritas: ${favFeitas} de ${nFav} feitas</p>` : '<p>Toquem na ☆ para marcar as favoritas.</p>') + '</div>';
}

// ── o mapa (o separador 🗺️ Mapa) ──
// Só o mapa, a ecrã inteiro. Anel dourado: as favoritas; anel verde: as que
// já fizemos (uma favorita feita fica verde, com a ★); as outras são um ponto
// cinzento discreto (estão lá, mas não atrapalham). Dentro do marcador, a fila
// em minutos (verde < 20, laranja < 45, vermelho), ou a hora da próxima sessão
// de um espetáculo (rosa: daqui a ≤30 min). As de adultos (deAdultos) não
// aparecem. De perto (zoom 18) aparecem os nomes. Os que se tapariam juntam-se
// num só (com o número; o balão lista-os): os de cor entre si, os cinzentos
// entre si. O mapa é UM só (AM.w) e só muda o marcador que mudou (um balão
// aberto não salta).
function renderMapa() {
  if (!$('mapa-cheio')) $('s-mapa').innerHTML = '<div id="mapa-cheio" class="mapa-cheio"></div>';
  mapaAltura();
  atrMapaMontar();
  atrGeoAuto();
}
// O mapa ocupa o ecrã entre o cabeçalho e a barra de baixo.
function mapaAltura() {
  if (!emMapa()) return;
  const el = $(TAB === 'comer' ? 'comer-mapa' : 'mapa-cheio'), M = TAB === 'comer' ? CM : AM;
  if (!el) return;
  const h = window.innerHeight - el.getBoundingClientRect().top - window.scrollY - ($('nav')?.offsetHeight || 64) - 10;
  el.style.height = Math.max(260, Math.round(h)) + 'px';
  if (M.map) M.map.invalidateSize();
}
window.addEventListener('resize', () => mapaAltura());
const mapaDestaque = (x) => x.fav || x.feitas.length > 0 || x.aqui || !!x.obj;
async function atrMapaMontar() {
  try { await garantirLeaflet(); } catch (e) {
    const sl = $('mapa-cheio');
    if (sl) sl.innerHTML = '<div class="vazio">O mapa precisa de rede da primeira vez que abre.</div>';
    return;
  }
  const slot = $('mapa-cheio');
  if (!slot || TAB !== 'mapa') return;       // entretanto mudou de separador
  if (!AM.w) {
    AM.w = document.createElement('div');
    AM.w.className = 'mapa-w';
    AM.w.innerHTML = '<div class="mapa atr-mapa"></div>'
      + '<div class="mapa-leg"><span><i class="lg-fav"></i>favoritas · 🎯 objetivos</span><span><i class="lg-feita"></i>já fizemos</span>'
      + '<span><i class="lg-disc"></i>as outras</span></div><div class="mapa-bts">'
      + '<button type="button" aria-label="Ver todas" onclick="atrEnquadrar()">⤢</button>'
      + '<button type="button" aria-label="Onde estou" class="geo" onclick="atrOndeEstou()">📍</button></div>';
  }
  if (AM.w.parentNode !== slot) slot.appendChild(AM.w);
  if (!AM.map) {
    AM.map = L.map(AM.w.firstChild, { zoomControl: false, minZoom: 14, maxBounds: [[48.845, 2.735], [48.895, 2.83]] });
    camadaMosaicos({ attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(AM.map);
    AM.map.attributionControl.setPrefix(false);
    AM.camada = L.layerGroup().addTo(AM.map);
    AM.map.on('popupopen', (ev) => { AM.aberto = ev.popup._chave ?? null; });
    AM.map.on('popupclose', (ev) => { if (AM.aberto === ev.popup._chave) AM.aberto = null; });
    AM.map.on('zoomend', () => { atrNomes(); atrMapaDesenhar(); });
    atrEnquadrar(true);
  } else {
    AM.map.invalidateSize();
  }
  AM.w.querySelector('.geo').classList.toggle('on', ATG.geo != null);
  atrNomes();
  atrMapaDesenhar();
  atrEuPintar();
  if (AM.focar) { const id = AM.focar; AM.focar = null; atrFocar(id); }
}
// De perto, os nomes por baixo de cada marcador.
function atrNomes() { if (AM.map) AM.w.classList.toggle('nomes', AM.map.getZoom() >= 18); }

function atrEnquadrar(inicial) {
  if (!AM.map) return;
  const ref = atrRef();
  if (inicial && ref.gps) { AM.map.setView(ref.p, 17); AM.centrouEu = true; return; }
  const pts = atrDados({ mapa: true }).lst.filter((x) => x.q).map((x) => x.q);
  if (ref.gps) pts.push(ref.p);
  // (folga em cima para a legenda)
  if (pts.length >= 2) AM.map.fitBounds(pts, { paddingTopLeft: [30, 64], paddingBottomRight: [30, 30], maxZoom: 18 });
  else if (pts.length === 1) AM.map.setView(pts[0], 17);
  else AM.map.fitBounds(PARQUES_B);
}

const atrIcone = (html) => L.divIcon({ className: 'mk-w', html, iconSize: [0, 0] });
// O marcador de um grupo (de um só, quase sempre): a cara é o melhor deles.
function atrMk(xs, D) {
  const x = xs[0], e = x.e;
  const nome = xs.length > 1 ? `${e.name} +${xs.length - 1}` : e.name;
  const aqui = xs.some((y) => y.aqui);
  // Nem favoritas nem feitas: um ponto cinzento.
  if (!xs.some(mapaDestaque)) return `<div class="amk disc"><span class="nm">${esc(nome)}</span></div>`;
  let cls = 'amk', txt = '';
  if (x.at) {
    if (e.status === 'OPERATING') { cls += x.w != null ? ' ' + corEspera(x.w) : ' sem'; txt = x.w != null ? x.w : '–'; }
    else if (e.status === 'DOWN') { cls += ' parada'; txt = 'parada'; }
    else cls += ' fech';
  } else if (x.fut.length) { cls += ' show' + (hm2min(x.fut[0]) - D.ag <= 30 ? ' ja' : x.tarde ? ' tarde' : ''); txt = h0(x.fut[0]); }
  else if (x.disp) { cls += ' show'; txt = '🎭'; }
  else cls += ' fech';
  // O anel: dourado se há uma favorita por fazer (ou um 🎯 objetivo de hoje);
  // senão verde (já fizemos).
  if (xs.some((y) => y.obj || (y.fav && !y.feitas.length))) cls += ' fav';
  else if (xs.some((y) => y.feitas.length)) cls += ' feita';
  if (aqui) cls += ' aqui';
  const obj = xs.some((y) => y.obj);
  const fav = xs.some((y) => y.fav), feita = xs.length === 1 && x.feitas.length && !obj;
  const ela = xs.map((y) => favDe(y.e.id)).find(Boolean) || (xs.some((y) => y.ela) ? '👧' : '');
  return `<div class="${cls}">${txt}${fav ? '<i class="st">★</i>' : ''}${ela ? `<i class="f">${ela}</i>` : ''}`
    + (feita ? '<i class="ok">✓</i>' : '') + (obj ? '<i class="ob">🎯</i>' : '')
    + (xs.length > 1 ? `<i class="n">${xs.length}</i>` : '') + `<span class="nm">${esc(nome)}</span></div>`;
}
function atrPopup(xs, D) {
  return '<div class="pp ap">' + xs.map((x) => {
    const e = x.e;
    let est;
    if (x.at) {
      const h = HORAS.m[e.id]?.[D.hoje];
      est = e.status === 'OPERATING' ? (x.w != null ? `<b class="c-${corEspera(x.w)}">${x.w} min</b> de fila agora` : 'A funcionar')
          + (x.t != null ? ` · costuma ~${x.t}` : '')
        : e.status === 'DOWN' ? '<b class="c-parada">Parada</b> agora'
        : e.status === 'REFURBISHMENT' ? 'Em obras'
        : 'Fechada agora' + (h && h.a && D.ag < hm2min(h.a) ? ` · abre às ${h0(h.a)}` : '');
      if (x.alt) est += ` · <span class="${elaPode(e) ? '' : 'nao-txt'}">📏 ${cmTxt(x.alt.cm)}</span>`;
    } else {
      est = x.fut.length ? `Próxima <b>${h0(x.fut[0])}</b> · ${faltaTxt(hm2min(x.fut[0]) - D.ag)}`
          + (x.fut.length > 1 ? ` · depois ${x.fut.slice(1, 3).map(h0).join(' · ')}` : '')
        : x.s.length ? 'Já não há mais sessões hoje' : x.disp ? 'Sem horário publicado' : 'Sem sessões hoje';
    }
    const feita = x.feitas.length ? `<small class="ap-m">✓ Já fizemos · ${x.feitas.map((i) => feitaQuando(i, D.hoje)).join(' · ')}</small>` : '';
    const obj = x.obj ? `<small class="ap-ob">🎯 Objetivo de hoje${x.obj.hora ? ' · às ' + h0(hhmm(x.obj.hora)) : ''}</small>` : '';
    const podeFazer = (!x.feitas.length || !!x.obj) && DIAS.includes(D.hoje);
    return `<div class="ap-it" onclick="abrirEntidade('${e.id}')"><div class="ap-cab"><b>${esc(e.name)} ${x.ela}</b>${btnFav(e.id, x.fav)}</div>`
      + `<small>${est}</small>${x.d != null ? `<small>${aPeTxt(x.d)}</small>` : ''}${obj}${feita}`
      + `<div class="ap-bts"><span class="pp-abrir">Abrir ›</span><span>${podeFazer && !x.aqui
        ? `<button type="button" class="ap-fiz ap-aq" onclick="event.stopPropagation();aquiComecar('${e.id}')">▶ Agora</button>` : ''}${podeFazer
        ? `<button type="button" class="ap-fiz" onclick="event.stopPropagation();${x.aqui ? 'aquiAcabar()' : `fizemosAgora('${e.id}')`}">${x.aqui ? '✓ Acabámos' : '✓ Fizemos'}</button>` : ''}</span></div></div>`;
  }).join('') + `<a class="pp-ir" href="${gmapsAPe(xs[0].q)}" target="_blank" rel="noopener">🚶 Ir a pé · Google Maps</a></div>`;
}

function atrMapaDesenhar(D) {
  if (!AM.map || TAB !== 'mapa' || !AM.w.isConnected) return;
  D = D || atrDados({ mapa: true });
  // Juntam-se os que ficariam a menos de ~32 px ao zoom atual (os cinzentos,
  // mais pequenos, a menos de 14 px), numa ordem fixa, para os grupos não
  // mudarem quando muda uma fila. Os de cor e os cinzentos não se misturam.
  const z = AM.map.getZoom();
  const grupos = [];
  const juntar = (lst, lim, d) => {
    const gs = [];
    for (const x of lst.sort((a, b) => (a.e.id < b.e.id ? -1 : 1))) {
      const px = AM.map.project(x.q, z);
      let g = gs.find((y) => y.px.distanceTo(px) < lim);
      if (!g) { g = { px, xs: [], d }; gs.push(g); }
      g.xs.push(x);
    }
    grupos.push(...gs);
  };
  const comSitio = D.lst.filter((y) => y.q);
  juntar(comSitio.filter(mapaDestaque), 32, true);
  juntar(comSitio.filter((y) => !mapaDestaque(y)), 14, false);
  const reabrir = AM.aberto;
  const novos = {};
  AM.mk = {};
  for (const g of grupos) {
    // A cara do grupo: um objetivo de hoje, uma favorita por fazer antes de uma feita; depois, a melhor.
    const xs = g.xs.slice().sort((a, b) => (!!b.obj - !!a.obj) || (!!a.feitas.length - !!b.feitas.length) || atrMelhor(a, b));
    const ids = xs.map((x) => x.e.id);
    const k = (g.d ? 'd:' : 'c:') + ids.slice().sort().join(',');
    const p = xs.length === 1 ? xs[0].q : [xs.reduce((s, x) => s + x.q[0], 0) / xs.length, xs.reduce((s, x) => s + x.q[1], 0) / xs.length];
    const html = atrMk(xs, D), pop = atrPopup(xs, D);
    const zi = !g.d ? 0 : (xs.some((x) => x.aqui) ? 1600 : 800) + (xs[0].disp && !xs[0].tarde ? 400 : 0);
    let o = AM.mks[k];
    if (o && o.p[0] === p[0] && o.p[1] === p[1]) {
      if (o.html !== html) { o.mk.setIcon(atrIcone(html)); o.html = html; }
      if (o.pop !== pop) { o.mk.getPopup().setContent(pop); o.pop = pop; }
      if (o.zi !== zi) { o.mk.setZIndexOffset(zi); o.zi = zi; }
    } else {
      if (o) o.mk.remove();
      const mk = L.marker(p, { icon: atrIcone(html), zIndexOffset: zi, keyboard: false }).addTo(AM.camada);
      const pp = L.popup({ maxWidth: 260, minWidth: 210, maxHeight: 300, closeButton: false, autoPanPaddingTopLeft: [16, 56], autoPanPaddingBottomRight: [16, 16] }).setContent(pop);
      pp._chave = ids[0];
      mk.bindPopup(pp);
      o = { mk, p, html, pop, zi };
    }
    novos[k] = o;
    for (const id of ids) AM.mk[id] = o.mk;
  }
  for (const k of Object.keys(AM.mks)) if (!novos[k]) AM.mks[k].mk.remove();
  AM.mks = novos;
  // O balão que estava aberto, se o grupo dele mudou (zoom, ou passou a
  // favorita): no grupo novo.
  if (reabrir != null && !Object.values(novos).some((o) => o.mk.isPopupOpen())) AM.mk[reabrir]?.openPopup();
}

// O ponto azul (no mapa das atrações e no do Comer).
function atrEuPintar() { euPintar(AM); euPintar(CM); }
function euPintar(M) {
  if (!M.map) return;
  const p = ATG.pos && Date.now() - ATG.at < 5 * 60000 ? ATG.pos : null;
  if (!p) {
    if (M.eu) { M.eu.remove(); M.euCirc.remove(); M.eu = null; M.euCirc = null; }
    return;
  }
  if (!M.eu) {
    M.euCirc = L.circle(p, { radius: ATG.acc || 30, stroke: false, fillColor: '#2f7cf6', fillOpacity: .15, interactive: false }).addTo(M.map);
    M.eu = L.circleMarker(p, { radius: 8, color: '#fff', weight: 3, fillColor: '#2f7cf6', fillOpacity: 1, interactive: false }).addTo(M.map);
  } else { M.eu.setLatLng(p); M.euCirc.setLatLng(p).setRadius(ATG.acc || 30); }
}

// O mapa vai lá e abre o balão.
function atrFocar(id) {
  const q = posEnt(id);
  if (!q || !AM.map || !AM.w.isConnected) { abrirEntidade(id); return; }
  AM.map.once('moveend', () => { atrMapaDesenhar(); AM.mk[id]?.openPopup(); });
  AM.map.setView(q, Math.max(AM.map.getZoom(), 18));
}
// Da folha de uma atração ou espetáculo (de qualquer ecrã): o mapa nela
// (mesmo que seja das de adultos, que o mapa não costuma mostrar).
function atrVerNoMapa(id) {
  if (!ENT.get(id)) return;
  fecharFolha();
  AM.ver = id; AM.focar = id;
  if (TAB !== 'mapa') tab('mapa'); else renderMapa();
}

// ── onde estão ──
// O GPS das Atrações, do Mapa, dos Próximos e do Comer: liga sozinho se já deram
// autorização (senão, no botão), só com um deles à frente; partilha a posição
// com a IA e o rasto.
async function atrGeoAuto() {
  if (ATG.geo != null || !navigator.geolocation || Date.now() - ATG.erroEm < 60000) return;
  if (ATG.perm === null) {
    try { const st = await navigator.permissions.query({ name: 'geolocation' }); ATG.perm = st.state; st.onchange = () => { ATG.perm = st.state; }; }
    catch (e) { ATG.perm = 'prompt'; }
    atrRefPintar();
  }
  if (ATG.perm === 'granted' && comGps(TAB) && document.visibilityState === 'visible') atrGeoIniciar(false);
}
function atrGeoIniciar(manual) {
  if (!navigator.geolocation) { if (manual) toast('Este telemóvel não dá a localização.', 1); return; }
  if (ATG.geo != null) return;
  ATG.geo = navigator.geolocation.watchPosition((p) => {
    ATG.perm = 'granted'; VGEO.perm = 'granted';
    const primeira = !ATG.pos || Date.now() - ATG.at > 5 * 60000;
    ATG.pos = [p.coords.latitude, p.coords.longitude]; ATG.acc = Math.min(p.coords.accuracy || 30, 300); ATG.at = Date.now();
    VGEO.pos = ATG.pos; VGEO.at = ATG.at;
    rastoJuntar(ATG.pos, p.coords.accuracy);
    atrEuPintar();
    const noResort = metros(ATG.pos, RESORT_C) < 3000;
    if (primeira && manual && !noResort) toast('Ainda estão longe da Disneyland 🙂');
    if (noResort && AM.map && TAB === 'mapa' && AM.w.isConnected && (!AM.centrouEu || (primeira && manual))) {
      AM.centrouEu = true;
      AM.map.setView(ATG.pos, Math.max(AM.map.getZoom(), 17));
    }
    // Os minutos a pé mudam com eles: a lista refaz-se quando andaram uns 20 m.
    if (primeira || !ATG.desenhadoEm || metros(ATG.desenhadoEm, ATG.pos) > 20) {
      ATG.desenhadoEm = ATG.pos;
      if (TAB === 'plano') planoLista();
      else if (TAB === 'atr') atrLista();
      else if (TAB === 'prox') proxLista();
      else if (TAB === 'mapa') atrMapaDesenhar();
      else if (TAB === 'comer') comerAtualizar();
    }
  }, (err) => {
    atrGeoParar();
    ATG.erroEm = Date.now();
    if (err.code === 1) { ATG.perm = 'denied'; VGEO.perm = 'denied'; }
    if (manual) toast(err.code === 1 ? 'Sem autorização para a localização (Definições › Privacidade › Localização › Safari).' : 'Não consegui a localização.', 1);
    atrRefPintar();
  }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 });
  AM.w?.querySelector('.geo')?.classList.add('on');
  CM.w?.querySelector('.geo')?.classList.add('on');
  atrRefPintar();
}
function atrGeoParar() {
  if (ATG.geo != null && navigator.geolocation) navigator.geolocation.clearWatch(ATG.geo);
  ATG.geo = null;
  AM.w?.querySelector('.geo')?.classList.remove('on');
  CM.w?.querySelector('.geo')?.classList.remove('on');
}
function atrOndeEstou() {
  if (ATG.pos && AM.map && Date.now() - ATG.at < 5 * 60000) AM.map.setView(ATG.pos, Math.max(AM.map.getZoom(), 17));
  atrGeoIniciar(true);
}

/* ── OBJETIVOS DO DIA ────────────────────────────────────────────────────
   O que querem fazer em cada dia (pedido depois de o plano ter saído): as
   atrações e os espetáculos, cada um com hora ou sem. São itens de
   disney.plano com `objetivo` (tipo atracao/espetaculo, `entidade_id`; `hora`
   nula = "quando der"), um por atração e dia. Não são marcações: põem-se num
   toque, no botão "Objetivo" da folha da atração (o de hoje) ou na lista do
   "＋ Objetivos" do cartão (abrirObjEscolher); o dia e a hora (opcional, e só
   as que existem: as sessões, ou dentro do horário) mudam-se no painel da
   folha (objPainelHtml).
   Feito = essa atração ficou marcada nesse dia (este item ou outro dela: o "✓
   Já fizemos", o "Fizemos" do mapa, o "a fazer agora" que acabou); o ○ do
   cartão marca-a agora (fizemosAgora, que prefere o objetivo) e o ✓ desmarca.
   O cartão é o separador 🎯 Plano (objCartaoHtml, renderPlano; até ao build
   27 estava em cima das Atrações): o dia à vista (hoje,
   por defeito; os outros que faltam num toque), primeiro os com hora (pela
   hora, com "saiam às"), depois "Quando der" (do mais perto), no fim os
   feitos. Os que ficaram por fazer num dia que passou: "➡ Passar para hoje"
   ou esquecê-los. Os de hoje por fazer têm o 🎯 na lista, no mapa (aparecem
   mesmo os de adultos) e nos Próximos. A vigia não os vê (não são marcações). */
let OBJ_DIA = null;                               // o dia à vista no cartão (null: hoje)
const eObjetivo = (i) => !!i.objetivo && !!i.entidade_id;
const objetivosDe = (dia) => PLANO.filter((i) => eObjetivo(i) && i.dia === dia);
// Feito: o item que diz que essa atração ficou feita nesse dia (ou null).
const objFeitoIt = (o) => PLANO.find((i) => i.entidade_id === o.entidade_id && i.dia === o.dia && feitaMao(i)) || null;
// Os dias a que ainda se pode pôr um objetivo: hoje e os que faltam da viagem.
const objDias = () => DIAS.filter((d) => d >= agoraEm(TZ).data);
const objDiaTxt = (d, hoje) => (d === hoje ? 'hoje' : d === diaSeguinte(hoje) ? 'amanhã' : diaCurto(d).toLowerCase());
const objNome = (o) => ENT.get(o.entidade_id)?.name || o.titulo;
// Os de hoje ainda por fazer, por atração (a lista, o mapa e os Próximos).
function objHoje() {
  const m = new Map();
  for (const o of objetivosDe(agoraEm(TZ).data)) if (!objFeitoIt(o)) m.set(o.entidade_id, o);
  return m;
}
function objDiaVer() {
  const d = objDias(), hoje = agoraEm(TZ).data;
  if (OBJ_DIA && d.includes(OBJ_DIA)) return OBJ_DIA;
  return d.includes(hoje) ? hoje : d[0] || null;
}
function objVerDia(d) { OBJ_DIA = d; planoLista(); }
// Os de dias que já passaram que ficaram por fazer (e que hoje não estão).
function objAtras(hoje) {
  const jaHoje = new Set(objetivosDe(hoje).map((o) => o.entidade_id));
  const vistos = new Set();
  return PLANO.filter((o) => eObjetivo(o) && o.dia < hoje && DIAS.includes(o.dia) && !objFeitoIt(o)
    && !jaHoje.has(o.entidade_id) && !vistos.has(o.entidade_id) && vistos.add(o.entidade_id));
}

// ── o separador 🎯 Plano (desde o build 28) ──
// Pedido: "transpomos a parte dos Objetivos para um novo separador chamado
// Plano; até pode ser primeiro". Em cima, de onde se contam os minutos a pé e
// o "a fazer agora"; depois o cartão dos objetivos, sempre aberto.
function renderPlano() {
  $('s-plano').innerHTML = '<div id="pl-ref" class="atr-ref"></div><div id="pl-aqui"></div><div id="pl-obj"></div>';
  planoLista();
  atrGeoAuto();
}
function planoLista() {
  const el = $('pl-obj');
  if (!el) return;
  const a = agoraEm(TZ), ref = atrRef();
  const D = { hoje: a.data, ag: a.min, ref, pqAqui: parqueOnde(ref) };
  atrRefPintar(D);
  const aq = $('pl-aqui');
  if (aq) aq.innerHTML = atrAquiHtml();
  el.innerHTML = objCartaoHtml(D) || '<div class="vazio">A viagem acabou ✨ Os objetivos eram para os dias da viagem.</div>';
}

// O cartão (o separador 🎯 Plano, desde o build 28; antes, em cima das Atrações).
function objCartaoHtml(D) {
  const dia = objDiaVer();
  if (!dia) return '';
  const hoje = D.hoje, eHoje = dia === hoje;
  const xs = objetivosDe(dia).map((o) => {
    const q = posEnt(o.entidade_id);
    return { o, e: ENT.get(o.entidade_id) || null, feito: objFeitoIt(o), m: o.hora ? hm2min(o.hora) : null, d: q && eHoje ? metros(D.ref.p, q) : null };
  });
  const nm = (a, b) => nomeOrdem(objNome(a.o)).localeCompare(nomeOrdem(objNome(b.o)));
  const porFazer = xs.filter((x) => !x.feito);
  const comHora = porFazer.filter((x) => x.m != null).sort((a, b) => (a.m - b.m) || nm(a, b));
  const semHora = porFazer.filter((x) => x.m == null).sort((a, b) => ((a.d ?? 1e9) - (b.d ?? 1e9)) || nm(a, b));
  const feitos = xs.filter((x) => x.feito).sort((a, b) => String(a.feito.feito_em || '').localeCompare(String(b.feito.feito_em || '')));
  let html = `<div class="card obj"><div class="ob-cab">`
    + `<b>🎯 Objetivos · ${objDiaTxt(dia, hoje)}</b>`
    + (xs.length ? `<span class="ob-n${feitos.length ? '' : ' zero'}">${feitos.length}/${xs.length} ✓</span>` : '') + '</div>';
  const dias = objDias();
  if (dias.length > 1) html += `<div class="seg mini ob-dias">${dias.map((d) => {
    const n = objetivosDe(d).length;
    return `<button type="button" class="${d === dia ? 'on' : ''}" onclick="objVerDia('${d}')">${d === hoje ? 'Hoje' : d === diaSeguinte(hoje) ? 'Amanhã' : diaCurto(d)}${n ? ` <small>${n}</small>` : ''}</button>`;
  }).join('')}</div>`;
  if (eHoje) {
    const atras = objAtras(hoje);
    if (atras.length) html += `<div class="ob-atras"><span>Ficou por fazer: <b>${atras.map((o) => esc(objNome(o))).join(', ')}</b></span>`
      + `<span class="ob-atras-bts"><button type="button" class="btn-sec" onclick="objPassar()">➡ Passar para hoje</button>`
      + `<button type="button" class="lnk" onclick="objEsquecer()">Esquecer</button></span></div>`;
  }
  if (!xs.length) {
    html += `<p class="ob-dica">${eHoje ? 'O que querem fazer hoje?' : `O que querem fazer ${objDiaTxt(dia, hoje)}?`} Escolham no ＋ aqui em baixo, `
      + 'ou no botão 🎯 Objetivo da folha de cada um. A hora é opcional.</p>';
  } else {
    html += comHora.map((x) => objLinhaHtml(x, D, dia)).join('');
    if (semHora.length) html += (comHora.length ? '<h5 class="ob-h">Quando der</h5>' : '') + semHora.map((x) => objLinhaHtml(x, D, dia)).join('');
    if (feitos.length) html += `<h5 class="ob-h">✓ Feitos</h5>` + feitos.map((x) => objLinhaHtml(x, D, dia)).join('');
    if (!porFazer.length) html += `<p class="ob-dica ob-tudo">🎉 Tudo feito${eHoje ? ' hoje' : ''}!</p>`;
  }
  html += `<div class="ob-bts"><button type="button" class="btn-sec ob-mais" onclick="abrirObjEscolher('${dia}')">＋ Objetivos</button></div></div>`;
  return html;
}

function objLinhaHtml(x, D, dia) {
  const { o, e } = x, id = o.entidade_id, eHoje = dia === D.hoje;
  const nome = objNome(o);
  const ck = eHoje ? `<button type="button" class="ob-ck${x.feito ? ' on' : ''}" aria-label="${x.feito ? 'Afinal ainda não' : 'Já fizemos'}" `
    + `onclick="event.stopPropagation();objCheck(${o.id})">${x.feito ? '✓' : ''}</button>` : '';
  const hora = x.m != null ? `<span class="px-h">${h0(hhmm(o.hora))}</span>` : '';
  const l1 = [], l2 = [];
  if (x.feito) l1.push(`<i class="ok-txt">✓ Feito ${esc(feitoTxt(x.feito, dia))}</i>`);
  else if (!e) l1.push('sem dados ao vivo agora');
  else {
    const at = e.entityType === 'ATTRACTION', h = HORAS.m[id]?.[dia];
    const s = proxSessoes(e, dia);
    if (eHoje) {
      const falta = x.m != null ? x.m - D.ag : null;
      if (falta != null) l1.push(falta > 0 ? faltaTxt(falta) : falta >= -10 ? '<i class="px-mau">é agora</i>' : `era às ${h0(hhmm(o.hora))}`);
      if (at) {
        const w = e.status === 'OPERATING' ? e.queue?.STANDBY?.waitTime ?? null : null;
        l1.push(e.status === 'OPERATING' ? (w != null ? `<i class="c-${corEspera(w)}">${w} min de fila</i>` : 'a funcionar')
          : e.status === 'DOWN' ? '<i class="c-longa">parada agora</i>' : e.status === 'REFURBISHMENT' ? 'em obras'
          : 'fechada' + (h && h.a && D.ag < hm2min(h.a) ? ` · abre às ${h0(h.a)}` : ''));
        if (e.status === 'OPERATING' && h && h.f && hm2min(h.f) - D.ag <= 90) l1.push(`<i class="px-mau">fecha às ${h0(h.f)}</i>`);
      } else {
        const fut = s.filter((t) => hm2min(t) >= D.ag - PROX_JA);
        if (x.m != null && s.length && !s.some((t) => Math.abs(hm2min(t) - x.m) <= 10)) l1.push('<i class="px-mau">⚠️ não há sessão a essa hora</i>');
        if (x.m == null || falta < -10) l1.push(fut.length ? `próxima <b>${h0(fut[0])}</b>${x.m == null ? ' · ' + faltaTxt(hm2min(fut[0]) - D.ag) : ''}`
          : s.length ? 'já não há mais sessões hoje' : 'sem sessões publicadas hoje');
      }
      // A pé, e a hora de sair (com 5 min de folga) para o que tem hora.
      if (x.d != null) {
        const min = minutosAPe(x.d);
        l2.push(aPeTxt(x.d));
        const m = x.m != null && falta >= 0 ? x.m : null;
        if (AQUI && AQUI.id === id) l2.push('<i class="px-sair">▶ estão lá</i>');
        else if (m != null && falta < min) l2.push('<i class="px-mau">já não chegam a tempo</i>');
        else if (m != null && m - min - 5 <= D.ag) l2.push('<i class="px-mau">🏃 saiam já</i>');
        else if (m != null && m - min - 5 - D.ag <= 45) l2.push(`<i class="px-sair">saiam às ${h0(minHm(m - min - 5))}</i>`);
      }
    } else if (at) {
      l1.push(h && h.a && h.f ? `aberta ${h0(h.a)}–${h0(h.f)}` : 'atração');
    } else {
      if (x.m != null && s.length && !s.some((t) => Math.abs(hm2min(t) - x.m) <= 10)) l1.push('<i class="px-mau">⚠️ não há sessão a essa hora</i>');
      l1.push(s.length ? `sessões ${s.slice(0, 6).map((t) => (x.m != null && Math.abs(hm2min(t) - x.m) <= 10 ? `<b>${h0(t)}</b>` : h0(t))).join(' · ')}${s.length > 6 ? ' …' : ''}`
        : '🎭 sessões ainda não publicadas');
    }
    if (PARQUES[e.parque] && (!eHoje || e.parque !== D.pqAqui)) l1.push(PARQUES[e.parque].curto);
  }
  return `<div class="px ob${x.feito ? ' feito' : ''}${eHoje && x.m != null && !x.feito && x.m - D.ag <= 30 && x.m - D.ag >= -10 ? ' ja' : ''}" `
    + `onclick="abrirEntidade('${id}')">${ck}${hora}<div class="px-tx"><b>${e && e.entityType === 'SHOW' ? '🎭 ' : ''}${esc(nome)} ${elaDe(id)}</b>`
    + (l1.length ? `<small>${l1.join(' · ')}</small>` : '') + (l2.length ? `<small class="pr-ape">${l2.join(' · ')}</small>` : '')
    + '</div></div>';
}

// O ○ do cartão: marca feita agora (só hoje); o ✓ desmarca (todos os dessa
// atração nesse dia).
async function objCheck(oid) {
  const o = PLANO.find((i) => i.id === oid);
  if (!o) return;
  const hoje = agoraEm(TZ).data;
  if (!objFeitoIt(o)) {
    if (o.dia !== hoje) return;
    if (!ENT.get(o.entidade_id)) { toast('Sem dados ao vivo agora: tentem daqui a pouco.', 1); return; }
    await fizemosAgora(o.entidade_id);
    return;
  }
  if (!confirm(`Afinal ainda não fizeram ${objNome(o)}${o.dia === hoje ? ' hoje' : ''}? (tira o ✓)`)) return;
  const its = PLANO.filter((i) => i.entidade_id === o.entidade_id && i.dia === o.dia && feitaMao(i));
  try {
    await sbReq('PATCH', `plano?id=in.(${its.map((i) => i.id).join(',')})`, { feito: false, feito_em: null }, { Prefer: 'return=minimal' });
    for (const i of its) Object.assign(i, { feito: false, feito_em: null });
    lsSet('dl_plano', PLANO); renderAtual();
  } catch (err) { toast('Não gravou: ' + err.message, 1); }
}
// Os que ficaram por fazer: passam para hoje (sem hora) ou esquecem-se.
async function objPassar() {
  const hoje = agoraEm(TZ).data, l = objAtras(hoje);
  if (!l.length) return;
  try {
    await sbReq('PATCH', `plano?id=in.(${l.map((o) => o.id).join(',')})`, { dia: hoje, hora: null, fuso: TZ, nao_feito: false }, { Prefer: 'return=minimal' });
    for (const o of l) Object.assign(o, { dia: hoje, hora: null, fuso: TZ, nao_feito: false });
    ordenarPlano(); lsSet('dl_plano', PLANO);
    toast(`🎯 ${l.length === 1 ? objNome(l[0]) : l.length + ' objetivos'} · hoje`); renderAtual();
  } catch (err) { toast('Não gravou: ' + err.message, 1); }
}
async function objEsquecer() {
  const hoje = agoraEm(TZ).data, l = objAtras(hoje);
  if (!l.length || !confirm(`Esquecer ${l.length === 1 ? objNome(l[0]) : `estes ${l.length}`}? (sai dos objetivos)`)) return;
  // (todos os que ficaram por fazer dessas atrações nos dias que passaram)
  const ents = new Set(l.map((o) => o.entidade_id));
  const ids = PLANO.filter((o) => eObjetivo(o) && o.dia < hoje && ents.has(o.entidade_id) && !objFeitoIt(o)).map((o) => o.id);
  try {
    await sbReq('DELETE', `plano?id=in.(${ids.join(',')})`, undefined, { Prefer: 'return=minimal' });
    PLANO = PLANO.filter((x) => !ids.includes(x.id)); lsSet('dl_plano', PLANO); renderAtual();
  } catch (err) { toast('Não apagou: ' + err.message, 1); }
}

// ── na folha da atração: o botão "Objetivo" e o painel ──
// Um objetivo não é uma marcação: o botão liga e desliga num toque o objetivo
// do dia base (hoje; antes da viagem, o 1.º dia), como a ★. Por baixo dos
// botões, enquanto é objetivo nalgum dia que falta, o painel (#ent-obj): os
// dias (cada um liga e desliga) e, para cada dia, a hora, opcional, e só as
// que existem: num espetáculo, as sessões desse dia (hoje, as que ainda vêm);
// numa atração, um quarto de hora dentro do horário em que está aberta (o
// mesmo, de 15 em 15 min, quando não se sabem as sessões de um espetáculo).
const OBJ_OCUP = new Set();                       // `${id}|${dia}` a gravar (dois toques não fazem dois)
const objDiaBase = () => { const d = objDias(), h = agoraEm(TZ).data; return d.includes(h) ? h : d[0] || null; };
const objDe = (id, dia) => PLANO.find((o) => eObjetivo(o) && o.entidade_id === id && o.dia === dia) || null;
const objDiaRot = (d, hoje) => (d === hoje ? 'Hoje' : d === diaSeguinte(hoje) ? 'Amanhã' : diaCurto(d));
function objBotaoHtml(id) {
  const b = objDiaBase();
  if (!b) return '';
  const on = !!objDe(id, b);
  return `<button type="button" id="ent-obj-bt" class="ea obj${on ? ' on' : ''}" aria-pressed="${on}" onclick="objAlternar('${id}')">${ic('alvo')}<span>Objetivo</span></button>`;
}
function objPainelHtml(id) {
  const e = ENT.get(id), dias = objDias();
  if (!e || !dias.length) return '';
  const hoje = agoraEm(TZ).data;
  const objs = dias.map((d) => objDe(id, d)).filter(Boolean);
  if (!objs.length) return '';
  return `<div class="ent-obj"><div class="eo-cab"><b>${ic('alvo')}Objetivo</b><span class="eo-dias">${dias.map((d) => {
    const on = !!objDe(id, d);
    return `<button type="button" class="eo-d${on ? ' on' : ''}" aria-pressed="${on}" onclick="objPor('${id}', '${d}', ${!on})">${objDiaRot(d, hoje)}</button>`;
  }).join('')}</span></div>${objs.map((o) => objHorasHtml(e, o, hoje, objs.length > 1)).join('')}</div>`;
}
// Quando uma atração está aberta num dia: o horário dela (HORAS) ou, sem ele,
// o do parque (SCHED, com o Extra Magic Time). null: não se sabe.
function objJanela(e, dia) {
  const h = HORAS.m[e.id]?.[dia];
  if (h && h.a && h.f) return { a: hhmm(h.a), f: hhmm(h.f), dela: true };
  const p = SCHED[e.parque]?.[dia];
  return p && p.abre && p.fecha ? { a: hhmm(p.emAbre || p.abre), f: hhmm(p.fecha), dela: false } : null;
}
// A hora de um objetivo: "Quando der" ou uma das que existem nesse dia.
function objHorasHtml(e, o, hoje, comDia) {
  const dia = o.dia, h = o.hora ? hhmm(o.hora) : null, a = agoraEm(TZ);
  const rot = comDia ? `<b class="eo-qd">${objDiaRot(dia, hoje)}</b>` : '';
  const feito = objFeitoIt(o);
  if (feito) return `<div class="eo-h">${rot}<span class="ok-txt">✓ Feito ${esc(feitoTxt(feito, dia))}</span></div>`;
  const ch = (v, t, on) => `<button type="button" class="eo-c${on ? ' on' : ''}" onclick="objHora(${o.id}, ${v ? `'${v}'` : 'null'})">${t}</button>`;
  // Sem sessões: de 15 em 15 min, dentro do horário (hoje, só as que ainda vêm).
  const livre = (j) => {
    let de = Math.ceil(hm2min(j ? j.a : '08:00') / QUARTO) * QUARTO, ate = hm2min(j ? j.f : '23:00');
    if (ate <= de) ate = 1440;
    if (dia === a.data) de = Math.max(de, Math.ceil((a.min - 5) / QUARTO) * QUARTO);
    const l = [];
    for (let m = de; m < ate; m += QUARTO) l.push(somarMin('00:00', m));
    if (h && !l.includes(h)) { l.push(h); l.sort(); }
    return `<label class="eo-tl">ou às <select class="eo-t${h ? ' on' : ''}" onchange="objHoraLivre(${o.id}, this)"><option value="">—</option>`
      + l.map((t) => `<option value="${t}"${t === h ? ' selected' : ''}>${h0(t)}</option>`).join('') + '</select></label>';
  };
  let opc = ch(null, 'Quando der', !h), nota = '';
  if (e.entityType === 'SHOW') {
    const todas = proxSessoes(e, dia).map(hhmm);
    if (todas.length) {
      const s = dia === a.data ? todas.filter((t) => hm2min(t) >= a.min - PROX_JA) : todas;
      const fora = h && !s.includes(h);
      opc += [...new Set([...s, ...(fora ? [h] : [])])].sort().map((t) => ch(t, h0(t) + (t === h && fora ? ' ⚠️' : ''), t === h)).join('');
      nota = fora ? `Às ${h0(h)} não há sessão${dia === a.data ? ' (ou já passou)' : ''}: escolham outra.`
        : !s.length ? 'Hoje já não há mais sessões.' : 'Só as sessões desse dia.';
    } else {
      opc += livre(objJanela(e, dia));
      nota = dia === a.data ? 'Sem sessões publicadas hoje.' : 'As sessões desse dia ainda não saíram.';
    }
  } else {
    const j = objJanela(e, dia);
    opc += livre(j);
    nota = j ? `${j.dela ? 'Aberta' : 'O parque está aberto'} das ${h0(j.a)} às ${h0(j.f)}${dia === a.data ? '' : ` (${objDiaRot(dia, hoje).toLowerCase()})`}.` : '';
  }
  return `<div class="eo-h">${rot}<div class="eo-cs">${opc}</div>${nota ? `<small>${nota}</small>` : ''}</div>`;
}
// A hora escolhida (atração, ou espetáculo sem sessões conhecidas; de 15 em
// 15 min): dentro do horário em que está aberta, e não no passado.
function objHoraLivre(oid, el) {
  const o = PLANO.find((x) => x.id === oid);
  if (!o) return;
  const v = el.value;
  if (!v) { objHora(oid, null); return; }
  const e = ENT.get(o.entidade_id), a = agoraEm(TZ), m = hm2min(v);
  const j = e && e.entityType !== 'SHOW' ? objJanela(e, o.dia) : null;
  let erro = '';
  if (j) {
    const ab = hm2min(j.a); let fe = hm2min(j.f); if (fe <= ab) fe += 1440;
    if (m < ab || m > fe) erro = `Nesse dia ${j.dela ? 'está aberta' : 'o parque está aberto'} das ${h0(j.a)} às ${h0(j.f)}.`;
  }
  if (!erro && o.dia === a.data && m < a.min - 5) erro = 'Essa hora já passou.';
  if (erro) { toast(erro, 1); el.value = o.hora ? hhmm(o.hora) : ''; return; }
  objHora(oid, v);
}
async function objHora(oid, hora) {
  const o = PLANO.find((x) => x.id === oid);
  if (!o) return;
  if ((o.hora ? hhmm(o.hora) : null) === hora) return;
  // (logo no ecrã; se não gravar, volta ao que era)
  const antes = { hora: o.hora, fuso: o.fuso, nao_feito: o.nao_feito };
  Object.assign(o, { hora, fuso: TZ, nao_feito: false });
  objRefrescar(o.entidade_id);
  try {
    await sbReq('PATCH', `plano?id=eq.${oid}`, { hora, fuso: TZ, nao_feito: false }, { Prefer: 'return=minimal' });
    ordenarPlano(); lsSet('dl_plano', PLANO);
  } catch (err) { Object.assign(o, antes); objRefrescar(o.entidade_id); toast('Não gravou: ' + err.message, 1); }
}
// Pôr (sim) ou tirar um objetivo de um dia. Tirar um já feito só lhe tira o
// `objetivo` (fica o registo de que o fizeram). Devolve se gravou.
async function objPor(id, dia, sim) {
  const k = id + '|' + dia;
  if (OBJ_OCUP.has(k)) return false;
  const e = ENT.get(id), o = objDe(id, dia);
  if (sim === !!o || (sim && !e)) { objRefrescar(id); return false; }
  OBJ_OCUP.add(k);
  try {
    if (sim) {
      const r = await sbReq('POST', 'plano', { dia, hora: null, fuso: TZ, titulo: e.name, tipo: e.entityType === 'SHOW' ? 'espetaculo' : 'atracao',
        parque: e.parque, entidade_id: id, objetivo: true }, { Prefer: 'return=representation' });
      if (r && r[0]) PLANO.push(r[0]);
    } else if (feitaMao(o)) {
      await sbReq('PATCH', `plano?id=eq.${o.id}`, { objetivo: false }, { Prefer: 'return=minimal' });
      o.objetivo = false;
    } else {
      await sbReq('DELETE', `plano?id=eq.${o.id}`, undefined, { Prefer: 'return=minimal' });
      PLANO = PLANO.filter((x) => x.id !== o.id);
    }
    ordenarPlano(); lsSet('dl_plano', PLANO);
    return true;
  } catch (err) { toast('Não gravou: ' + err.message, 1); return false; }
  finally { OBJ_OCUP.delete(k); objRefrescar(id); }
}
// O botão da folha: o objetivo do dia base, num toque.
async function objAlternar(id) {
  const d = objDiaBase();
  if (!d) return;
  const sim = !objDe(id, d), quando = objDiaTxt(d, agoraEm(TZ).data);
  if (await objPor(id, d, sim)) toast(sim ? `🎯 ${ENT.get(id)?.name || ''} · objetivo de ${quando}` : `Saiu dos objetivos de ${quando}`);
}
// Depois de mudar: a folha aberta (a desta atração, ou a de escolher) e o ecrã por baixo.
function objRefrescar(id) {
  if ($('ent-fav')?.dataset.id === id) {
    const p = $('ent-obj');
    if (p) p.innerHTML = objPainelHtml(id);
    const b = $('ent-obj-bt');
    if (b) b.outerHTML = objBotaoHtml(id);
  }
  if ($('oe-lista')) objEscLista();
  if (TAB === 'plano') planoLista();
  else if (TAB === 'atr') atrLista();
  else if (TAB === 'mapa') atrMapaDesenhar();
  else if (TAB === 'prox') proxLista();
}

// ── escolher os objetivos de um dia (o "＋ Objetivos" do cartão) ──
// Uma lista de todas (os dois parques), para ir tocando: cada toque põe ou
// tira o objetivo desse dia, "quando der" (a hora escolhe-se na folha de cada
// uma). Com a procura e os filtros ★ Favoritas · 👧 Para ela · 🎭 Espetáculos.
const OE = { dia: null, f: 'todas', q: '' };
function abrirObjEscolher(dia) {
  const d = objDias();
  OE.dia = d.includes(dia) ? dia : objDiaBase(); OE.q = '';
  if (!OE.dia) return;
  abrirFolha(`<div class="oe-cab"><h3>🎯 Objetivos</h3><button type="button" class="btn-sec oe-ok" onclick="fecharFolha()">Feito</button></div>
    <p class="mu pequeno oe-dica">Toquem no que querem fazer. A hora, se quiserem, escolhe-se depois na folha de cada um.</p>
    <div id="oe-dias"></div>
    <input id="oe-q" class="atr-q" type="search" placeholder="Procurar atração ou espetáculo…" autocomplete="off" oninput="OE.q=this.value;objEscLista()">
    <div class="chips atr-chips" id="oe-f"></div>
    <div id="oe-lista" class="oe-lista"></div>`);
  objEscLista();
}
function objEscDia(d) { OE.dia = d; OBJ_DIA = d; objEscLista(); if (TAB === 'plano') planoLista(); }
function objEscFiltro(f) { OE.f = f; objEscLista(); }
function objEscLista() {
  const el = $('oe-lista');
  if (!el || !OE.dia) return;
  const hoje = agoraEm(TZ).data, dia = OE.dia, q = nomeNorm(OE.q);
  $('oe-dias').innerHTML = `<div class="seg mini ob-dias">${objDias().map((d) => {
    const n = objetivosDe(d).length;
    return `<button type="button" class="${d === dia ? 'on' : ''}" onclick="objEscDia('${d}')">${objDiaRot(d, hoje)}${n ? ` <small>${n}</small>` : ''}</button>`;
  }).join('')}</div>`;
  $('oe-f').innerHTML = [['todas', 'Todas'], ['fav', '★ Favoritas'], ['ela', '👧 Para ela'], ['shows', '🎭 Espetáculos']]
    .map(([f, t]) => `<button type="button" class="chip${OE.f === f ? ' on' : ''}" onclick="objEscFiltro('${f}')">${t}</button>`).join('');
  const vistos = new Set();
  const lst = [...ENT.values()]
    .filter((e) => e && atrDoTipo(e) && !vistos.has(e.id) && vistos.add(e.id))
    .filter((e) => (OE.f !== 'fav' || FAVS.has(e.id)) && (OE.f !== 'ela' || (elaDe(e.id) && elaPode(e)))
      && (OE.f !== 'shows' || e.entityType === 'SHOW') && (!q || nomeNorm(e.name).includes(q)))
    .sort((x, y) => nomeOrdem(x.name).localeCompare(nomeOrdem(y.name)));
  el.innerHTML = lst.map((e) => {
    const o = objDe(e.id, dia), f = o && objFeitoIt(o);
    const sub = [e.entityType === 'SHOW' ? '🎭 espetáculo' : '', PARQUES[e.parque]?.curto, FAVS.has(e.id) ? '★' : '',
      o && o.hora ? `às ${h0(hhmm(o.hora))}` : '', f ? '✓ feito' : ''].filter(Boolean).join(' · ');
    return `<button type="button" class="oe-it${o ? ' on' : ''}" aria-pressed="${!!o}" onclick="objPor('${e.id}', '${dia}', ${!o})">${fotoMini(e)}`
      + `<span class="oe-tx"><b>${esc(e.name)} ${elaDe(e.id)}</b><small>${sub}</small></span><span class="oe-ck">${o ? '✓' : ''}</span></button>`;
  }).join('') || `<div class="vazio">${(LIVE.dlp || []).length ? 'Nada com este filtro.' : 'Sem dados ainda. Puxa o ecrã para baixo para atualizar.'}</div>`;
}

/* ── ECRÃ PRÓXIMOS ───────────────────────────────────────────────────────
   Só o que tem hora marcada, pela ordem em que vai acontecer: espetáculos,
   desfiles, encontros com personagens — tudo o que tem sessões hoje, dos dois
   parques. Um por linha, à próxima sessão (as seguintes vão na linha; uma
   que começou há ≤ PROX_JA min ainda conta). Com os minutos a pé desde onde
   estão (atrRef: o GPS, o último sítio, ou a entrada) e a hora de sair (com 5
   min de folga). As sessões de hoje vêm do /live; se faltarem, e para amanhã,
   do /schedule de cada um (HORAS). Hoje acabado, mostra os de amanhã.
   Em cima, as 🔔 MARCAÇÕES: a hora que a app oficial deu para um encontro com
   personagens (Princess Pavilion, Rencontre Royale…), posta à mão, com um
   push X min antes (a vigia; é o único lembrete que ela ainda manda). */
let PROX_F = 'todos';                // todos | fav | ela
const PROX_JA = 5;
const diaSeguinte = (d) => new Date(dUTC(d).getTime() + 864e5).toISOString().slice(0, 10);
function proxSessoes(e, dia) {
  if (dia === agoraEm(TZ).data) { const s = sessoesHoje(e); if (s.length) return s; }
  // (as atrações só com sessões do /live: no /schedule delas o resto é o Extra Magic Time)
  return e.entityType === 'SHOW' ? (HORAS.m[e.id]?.[dia]?.s || []).slice() : [];
}
function proxPassa(e) {
  if (PROX_F === 'fav') return FAVS.has(e.id);
  if (PROX_F === 'ela') return !!elaDe(e.id);
  return true;
}
function proxDados() {
  const a = agoraEm(TZ), ag = a.min, hoje = a.data;
  const ref = atrRef(), objs = objHoje();
  const ents = [...ENT.values()].filter(atrDoTipo);
  const linha = (e, s, dia) => {
    const q = posEnt(e.id);
    return { e, dia, h: s[0], m: hm2min(s[0]), depois: s.slice(1), q, d: q ? metros(ref.p, q) : null, fav: FAVS.has(e.id), ela: elaDe(e.id),
      obj: dia === hoje ? objs.get(e.id) || null : null };
  };
  const doDia = (dia, desde) => ents.map((e) => {
    const s = proxSessoes(e, dia).filter((t) => hm2min(t) >= desde);
    return s.length ? linha(e, s, dia) : null;
  }).filter(Boolean);
  let todos = doDia(hoje, ag - PROX_JA), dia = hoje;
  // Hoje já não há nada: os de amanhã (dias da viagem).
  if (!todos.length && DIAS.includes(diaSeguinte(hoje))) { dia = diaSeguinte(hoje); todos = doDia(dia, 0); }
  const lst = todos.filter((x) => proxPassa(x.e));
  lst.sort((x, y) => (x.m - y.m) || (y.fav - x.fav) || nomeOrdem(x.e.name).localeCompare(nomeOrdem(y.e.name)));
  return { lst, n: todos.length, ref, ag, hoje, dia, pqAqui: parqueOnde(ref) };
}
function proxFiltro(f) { PROX_F = f; renderProximos(); }

function renderProximos() {
  let html = '<div id="prox-marc"></div><div id="prox-ref" class="atr-ref"></div>';
  html += '<div class="chips atr-chips">' + [['todos', 'Todos'], ['fav', '★ Favoritas'], ['ela', '👧 Para ela']]
    .map(([f, t]) => `<button type="button" class="chip${PROX_F === f ? ' on' : ''}" onclick="proxFiltro('${f}')">${t}</button>`).join('') + '</div>';
  html += '<div id="prox-aqui"></div><div id="prox-lista"></div>';
  $('s-prox').innerHTML = html;
  proxLista();
  atrGeoAuto();
}

function proxLista() {
  const el = $('prox-lista');
  if (!el) return;
  const D = proxDados();
  atrRefPintar(D);
  const mcEl = $('prox-marc');
  if (mcEl) mcEl.innerHTML = marcHtml(D);
  const aqEl = $('prox-aqui');
  if (aqEl) aqEl.innerHTML = atrAquiHtml();
  let html = '';
  if (D.dia !== D.hoje) html += `<div class="card prox-fim"><b>Hoje já não há mais nada com hora marcada.</b>`
    + `<small>A seguir, amanhã: ${esc(diaLongo(D.dia).toLowerCase())}.</small></div>`;
  if (!D.lst.length) {
    html += `<div class="vazio">${!(LIVE.dlp || []).length ? 'Sem dados ainda. Puxa o ecrã para baixo para atualizar.'
      : D.n ? 'Nada com este filtro.' : 'Hoje já não há mais nada com hora marcada.'}</div>`;
  } else {
    // Por hora: "14h", "15h"…
    let hora = null, bloco = '';
    const fechar = () => { if (bloco) html += `<div class="card prox-bloco">${bloco}</div>`; bloco = ''; };
    for (const x of D.lst) {
      const hh = Math.floor(x.m / 60);
      if (hh !== hora) { fechar(); hora = hh; html += `<h4 class="prox-h">${hh}h</h4>`; }
      bloco += proxLinha(x, D);
    }
    fechar();
  }
  html += '<p class="rodape">⏰ Só o que tem hora marcada (espetáculos, desfiles, encontros), um por linha à próxima sessão. '
    + 'As atrações estão nas 🎠 Atrações.</p>';
  el.innerHTML = html;
}

function proxLinha(x, D) {
  const e = x.e, hoje = x.dia === D.hoje;
  const falta = hoje ? x.m - D.ag : null;
  const quando = !hoje ? '' : falta < 0 ? `começou há ${-falta} min` : faltaTxt(falta);
  // A pé, e a hora de sair (5 min de folga).
  let ape = '', sair = '';
  if (x.d != null) {
    const min = minutosAPe(x.d);
    ape = aPeTxt(x.d);
    if (!hoje) sair = '';
    else if (AQUI && AQUI.id === e.id) sair = '<i class="px-sair">▶ estão lá</i>';
    else if (falta < min) sair = falta < 0 ? '' : '<i class="px-mau">já não chegam a tempo</i>';
    else if (x.m - min - 5 <= D.ag) sair = '<i class="px-mau">🏃 saiam já</i>';
    else if (x.m - min - 5 - D.ag <= 45) sair = `<i class="px-sair">saiam às ${h0(minHm(x.m - min - 5))}</i>`;
  }
  const outro = e.parque !== D.pqAqui;
  const l1 = [quando, outro ? PARQUES[e.parque].ic + ' ' + PARQUES[e.parque].curto : ''].filter(Boolean).join(' · ');
  const l2 = [ape, sair].filter(Boolean).join(' · ');
  const l3 = x.depois.length ? `depois ${x.depois.slice(0, 4).map(h0).join(' · ')}${x.depois.length > 4 ? ' …' : ''}` : (hoje ? 'a última de hoje' : '');
  const cls = (falta != null && falta <= 30 ? ' ja' : '') + (x.fav ? ' fav' : '');
  return `<div class="px pr${cls}" onclick="abrirEntidade('${e.id}')"><span class="px-h">${h0(x.h)}</span>`
    + `<div class="px-tx"><b>${x.obj ? '🎯 ' : ''}${x.fav ? '<i class="pr-st">★</i> ' : ''}${esc(e.name)} ${x.ela}</b>`
    + (x.obj && x.obj.hora ? `<small class="pr-ob">🎯 Objetivo às ${h0(hhmm(x.obj.hora))}</small>` : '')
    + (l1 ? `<small>${l1}</small>` : '') + (l2 ? `<small class="pr-ape">${l2}</small>` : '')
    + (l3 ? `<small class="pr-dep">${l3}</small>` : '') + '</div></div>';
}

// ── as marcações (com lembrete push) ──
// Ficam na tabela do plano: tipo 'personagem' (a hora do encontro; as novas)
// ou 'reserva' (a hora de reservar na app oficial, as do plano antigo), com
// `lembrar_min`. A vigia (disney-vigia) só lembra estas (eMarcacao, igual lá).
const eMarcacao = (i) => (i.tipo === 'personagem' || i.tipo === 'reserva') && i.lembrar_min != null && !!i.hora && !i.nao_feito;
// As que ainda vêm (uma de hoje fica até 10 min depois da hora).
function marcacoesProx(a) {
  a = a || agoraEm(TZ);
  return PLANO.filter((i) => eMarcacao(i) && !i.feito && (i.dia > a.data || (i.dia === a.data && minParis(i) >= a.min - 10)))
    .sort((x, y) => (x.dia < y.dia ? -1 : x.dia > y.dia ? 1 : minParis(x) - minParis(y)));
}
const lembrarTxt = (n) => (n ? `🔔 ${n} min antes` : '🔔 na hora');
function marcHtml(D) {
  const linhas = marcacoesProx().map((i) => {
    const hoje = i.dia === D.hoje, m = minParis(i), falta = hoje ? m - D.ag : null;
    const quando = !hoje ? (i.dia === diaSeguinte(D.hoje) ? 'amanhã' : diaCurto(i.dia).toLowerCase())
      : falta < 0 ? `foi há ${-falta} min` : faltaTxt(falta);
    // A pé até lá (num encontro de hoje que ainda vem, se se souber o sítio).
    let ape = '';
    const q = hoje && falta >= 0 && i.tipo !== 'reserva' && i.entidade_id ? posEnt(i.entidade_id) : null;
    if (q) {
      const min = minutosAPe(metros(D.ref.p, q)), sai = m - min - 5;
      ape = `🚶 ${min} min` + (sai <= D.ag ? ' · <i class="px-mau">🏃 saiam já</i>'
        : sai - D.ag <= 45 ? ` · <i class="px-sair">saiam às ${h0(minHm(sai))}</i>` : '');
    }
    return `<div class="px mc${hoje && falta <= 30 ? ' ja' : ''}" onclick="abrirMarcacao(${i.id})"><span class="px-h">${h0(hhmm(i.hora))}</span>`
      + `<div class="px-tx"><b>${esc(i.titulo)}</b><small>${quando} · ${lembrarTxt(i.lembrar_min)}</small>${ape ? `<small>${ape}</small>` : ''}</div></div>`;
  }).join('');
  return '<div class="card marc"><div class="marc-cab"><b>🔔 Marcações</b>'
    + '<button type="button" class="btn-sec marc-mais" onclick="abrirMarcacao()">＋ Marcação</button></div>'
    + (linhas || '<p class="marc-dica">Marcaram um encontro na app oficial (Princess Pavilion, Anna e Elsa…)? '
      + 'Ponham aqui a hora: chega um aviso no telemóvel 5 min antes.</p>') + '</div>';
}
// A folha: o quê (com as atrações e espetáculos dos dois parques para
// escolher), o dia, a hora e quanto antes avisa. id: editar; entId: a partir
// da folha de uma atração/espetáculo.
function abrirMarcacao(id, entId) {
  const a = agoraEm(TZ);
  const it = id ? PLANO.find((x) => x.id === id) : null;
  if (id && !it) return;
  const e = entId ? ENT.get(entId) : null;
  const titulo = it ? it.titulo : e ? e.name : '';
  const dias = DIAS.filter((d) => d >= a.data || (it && d === it.dia));
  const dia = it ? it.dia : (dias.includes(a.data) ? a.data : (dias[0] || DIAS[0]));
  const lem = it ? it.lembrar_min : 5;
  const nomes = [...new Set([...ENT.values()].filter(atrDoTipo).map((x) => x.name))].sort((x, y) => nomeOrdem(x).localeCompare(nomeOrdem(y)));
  abrirFolha(`<h3>${it ? '🔔 Marcação' : '🔔 Nova marcação'}</h3>
    <p class="mu pequeno">A hora que vos deram na app oficial. Chega um aviso no telemóvel antes (com as notificações ligadas, em Avisos).</p>
    <div class="campo"><label>O quê</label><input id="mc-titulo" list="mc-nomes" value="${esc(titulo)}" placeholder="Ex.: Princess Pavilion" autocomplete="off">
      <datalist id="mc-nomes">${nomes.map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist></div>
    <div class="linha2">
      <div class="campo"><label>Dia</label><select id="mc-dia">${(dias.length ? dias : DIAS).map((d) =>
        `<option value="${d}"${d === dia ? ' selected' : ''}>${d === a.data ? 'Hoje' : diaCurto(d)}</option>`).join('')}</select></div>
      <div class="campo"><label>Hora</label><input id="mc-hora" type="time" value="${esc(hhmm(it?.hora))}"></div>
    </div>
    <div class="campo"><label>Avisar</label><select id="mc-lem">${[[5, '5 min antes'], [10, '10 min antes'], [15, '15 min antes'], [30, '30 min antes'], [0, 'Na hora']]
      .map(([v, n]) => `<option value="${v}"${v === lem ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="botoes">${it ? `<button type="button" class="btn-apagar" onclick="marcApagar(${it.id})">Apagar</button>` : ''}
      <button type="button" class="btn-sec" onclick="fecharFolha()">Cancelar</button>
      <button type="button" class="btn-pri" onclick="marcGuardar(${it ? it.id : 'null'})">Guardar</button></div>`);
  if (!titulo) setTimeout(() => $('mc-titulo')?.focus(), 250);
}
async function marcGuardar(id) {
  const titulo = $('mc-titulo').value.trim(), hora = $('mc-hora').value, dia = $('mc-dia').value, lem = Number($('mc-lem').value);
  if (!titulo) { toast('Falta o "O quê".', 1); return; }
  if (!hora) { toast('Falta a hora.', 1); return; }
  const a = agoraEm(TZ);
  if (dia === a.data && hm2min(hora) < a.min && !confirm('Essa hora já passou hoje. Guardar na mesma?')) return;
  // Ligada à atração/espetáculo com esse nome (dá o sítio, para o "a pé").
  const n = semAcento(titulo);
  const e = [...ENT.values()].find((x) => atrDoTipo(x) && semAcento(x.name) === n);
  const antes = id ? PLANO.find((x) => x.id === id) : null;
  const manter = antes && antes.titulo === titulo;
  const d = { titulo, dia, hora, fuso: TZ, lembrar_min: lem, nao_feito: false, feito: false,
    entidade_id: e ? e.id : manter ? antes.entidade_id : null, parque: e ? e.parque : manter ? antes.parque : null };
  if (!id) d.tipo = 'personagem';
  try {
    if (id) {
      const r = await sbReq('PATCH', `plano?id=eq.${id}`, d, { Prefer: 'return=representation' });
      const k = PLANO.findIndex((x) => x.id === id);
      if (k >= 0) PLANO[k] = (r && r[0]) || Object.assign({}, PLANO[k], d);
    } else {
      const r = await sbReq('POST', 'plano', d, { Prefer: 'return=representation' });
      if (r && r[0]) PLANO.push(r[0]);
    }
    ordenarPlano(); lsSet('dl_plano', PLANO);
    fecharFolha();
    toast(`🔔 ${titulo} · ${dia === a.data ? 'hoje' : diaCurto(dia).toLowerCase()} às ${h0(hora)}`
      + (pushLigado() ? '' : ' · liguem as notificações em Avisos'));
    renderAtual();
  } catch (err) { toast('Não gravou: ' + err.message, 1); }
}
async function marcApagar(id) {
  if (!confirm('Apagar esta marcação (e o aviso)?')) return;
  try {
    await sbReq('DELETE', `plano?id=eq.${id}`, undefined, { Prefer: 'return=minimal' });
    PLANO = PLANO.filter((x) => x.id !== id); lsSet('dl_plano', PLANO);
    fecharFolha(); renderAtual();
  } catch (e) { toast('Não apagou: ' + e.message, 1); }
}

/* ── ECRÃ COMER ──────────────────────────────────────────────────────────
   Só comida e bebida: os restaurantes, quiosques e cafés dos dois parques (e
   os de fora, a Disney Village, se a fonte os tiver: LOCS.r), em ☰ Lista ou
   🗺️ Mapa (dl_comer_v). Para quem não consegue escolher: o momento (Refeição
   · Lanche e doces · Café e bebidas; à hora de almoço e de jantar começa em
   Refeição), o que apetece (🍔 🍕 🌭 …, só os que há) e "🎲 Escolham por nós"
   (um dos 5 mais perto, aberto agora, ao balcão; o mais perto mais vezes;
   "🎲 Outro" não repete). O que há em cada um vem de COMIDA (pelo nome; o
   resto adivinha-se pelo nome); o horário, do /schedule de cada um (HORAS,
   com os períodos: um restaurante fecha entre o almoço e o jantar; busca-se
   depois de abrirem o separador uma vez: dl_comer_usou), e o estado do /live.
   À mesa e buffets (costumam precisar de reserva) ficam à parte. As mesas
   marcadas (as refeições do plano ligadas a um restaurante) vão em cima. */
let COMER_V = lsGet('dl_comer_v', 'lista');     // lista | mapa
let COMER_M = null;                             // tudo | ref | lan | beb (null: pela hora)
let COMER_K = 'tudo';                           // o que apetece (uma chave de COZ)
let COMER_SORTE = null;                         // { id, vistos: [ids] }
const COMER_AB = {};                            // os grupos fechados que abriram
const CM = { w: null, map: null, camada: null, eu: null, euCirc: null, mks: {}, mk: {}, aberto: null, focar: null };
const MOMENTOS = [['tudo', 'Tudo'], ['ref', '🍽️ Refeição'], ['lan', '🍦 Lanche'], ['beb', '☕ Bebidas']];

const horaDeComer = (ag) => (ag >= 660 && ag < 870) || (ag >= 1080 && ag < 1290);   // 11h–14h30 · 18h–21h30
const comerMomento = () => COMER_M || (horaDeComer(agoraEm(TZ).min) ? 'ref' : 'tudo');
function comidas() {
  const m = new Map();
  for (const c of ['dlp', 'daw']) for (const x of LIVE[c] || []) if (x.entityType === 'RESTAURANT') m.set(x.id, { id: x.id, n: x.name, c });
  for (const [id, r] of Object.entries(LOCS.r || {})) if (!m.has(id)) m.set(id, { id, n: r.n, c: r.c });
  return [...m.values()].filter((r) => r.n && !/^reserved/i.test(r.n));
}
const _comInfo = new Map();
function comInfo(nome) {
  if (_comInfo.has(nome)) return _comInfo.get(nome);
  const n = semAcento(nome), c = COMIDA.find(([r]) => r.test(n));
  let s = null, k = [], d = '', ela = '';
  if (c) { s = c[1]; k = c[2]; d = c[3]; ela = c[4] || ''; }
  else {
    if (/ice cream|gelat|glace|sundae/.test(n)) { s = 'lanche'; k = ['doce']; }
    else if (/popcorn|pop corn|churro|pretzel|snack|\bcart\b|chariot|kiosk|kiosque|refreshment|treat|sweet|candy|confiserie/.test(n)) s = 'lanche';
    else if (/coffee|bakery|bake shop|boulangerie|patisserie|cookie/.test(n)) { s = 'cafe'; k = ['cafe', 'doce']; }
    else if (/\bbar\b|lounge|\bpub\b/.test(n)) s = 'bar';
    for (const [re, kk] of [[/pizz/, 'pizza'], [/burger/, 'burger'], [/hot ?dog/, 'cachorro'], [/chicken|poulet/, 'frango'],
      [/taco|mexic|cantina/, 'mexicano'], [/sandwich|\bdeli\b/, 'leve'], [/steak|grill/, 'carne']]) if (re.test(n) && !k.includes(kk)) k.push(kk);
  }
  const g = s === 'lanche' ? ['lan'] : s === 'cafe' ? ['lan', 'beb'] : s === 'bar' ? ['beb'] : ['ref'];
  const ic = (k[0] && COZ[k[0]][0]) || { lanche: '🍿', cafe: '☕', bar: '🍹' }[s] || '🍽️';
  const o = { s, k, d, ela, g, ic, sent: s === 'mesa' || s === 'buffet' };
  _comInfo.set(nome, o);
  return o;
}
// Aberto agora? Pelo horário do dia (os períodos) e pelo /live; sem nenhum dos
// dois, não se sabe (ab: null).
function comEstado(id, hoje, ag) {
  const H = HORAS.m[id], h = H?.[hoje], st = ENT.get(id)?.status;
  const per = h ? (h.p?.length ? h.p : h.a && h.f ? [[h.a, h.f]] : []) : [];
  const fimDe = (a, f) => { const x = hm2min(f); return x <= hm2min(a) ? x + 1440 : x; };
  if (per.length) {
    const ja = per.find(([a, f]) => hm2min(a) <= ag && ag < fimDe(a, f));
    if (ja && st !== 'CLOSED' && st !== 'REFURBISHMENT') return { ab: true, ate: ja[1], fechaJa: fimDe(ja[0], ja[1]) - ag <= 30 };
    const prox = per.find(([a]) => hm2min(a) > ag);
    if (prox) return { ab: false, abre: prox[0] };
    return { ab: false, fechou: !ja };
  }
  if (st === 'OPERATING') return { ab: true };
  if (st === 'CLOSED' || st === 'REFURBISHMENT') return { ab: false, obras: st === 'REFURBISHMENT' };
  if (H && Object.keys(H).length) return { ab: false, hojeNao: true };
  return { ab: null };
}
function comEstTxt(est) {
  if (est.ab === true) return est.ate ? `<span class="${est.fechaJa ? 'nao-txt' : 'ok-txt'}">${est.fechaJa ? 'fecha às' : 'aberto até às'} ${h0(est.ate)}</span>` : '<span class="ok-txt">aberto agora</span>';
  if (est.ab === null) return 'sem horário (vejam à porta)';
  if (est.abre) return `abre às <b>${h0(est.abre)}</b>`;
  return `<span class="nao-txt">${est.obras ? 'em obras' : est.fechou ? 'já fechou hoje' : est.hojeNao ? 'fechado hoje' : 'fechado agora'}</span>`;
}
// As mesas marcadas (as refeições do plano ligadas a um restaurante), de hoje e de amanhã.
function mesasMarcadas(hoje) {
  const am = diaSeguinte(hoje), m = new Map();
  for (const i of PLANO) {
    if (i.tipo !== 'refeicao' || !i.entidade_id || !i.hora || i.nao_feito || (i.dia !== hoje && i.dia !== am)) continue;
    if (!m.has(i.entidade_id) || i.dia === hoje) m.set(i.entidade_id, i);
  }
  return m;
}
const ondeCom = (c) => (c === 'vil' ? 'fora dos parques' : PARQUES[c]?.curto || '');

function comerDados() {
  const a = agoraEm(TZ), ag = a.min, hoje = a.data;
  const ref = atrRef(), M = comerMomento(), marc = mesasMarcadas(hoje);
  const lst = [];
  for (const r of comidas()) {
    const inf = comInfo(r.n);
    if (M !== 'tudo' && !inf.g.includes(M)) continue;
    if (COMER_K !== 'tudo' && !inf.k.includes(COMER_K)) continue;
    const q = posEnt(r.id);
    lst.push({ id: r.id, n: r.n, c: r.c, inf, q, d: q ? metros(ref.p, q) : null, est: comEstado(r.id, hoje, ag), marc: marc.get(r.id) || null });
  }
  lst.sort((x, y) => ((x.d ?? 1e9) - (y.d ?? 1e9)) || nomeOrdem(x.n).localeCompare(nomeOrdem(y.n)));
  return { lst, ref, pqAqui: parqueOnde(ref), ag, hoje, M, marc };
}

function comerVista(v) {
  COMER_V = v; lsSet('dl_comer_v', v);
  document.body.classList.toggle('em-mapa', emMapa());
  window.scrollTo(0, 0);
  renderComer();
}
function comerMomentoMudar(m) { COMER_M = m; COMER_K = 'tudo'; COMER_SORTE = null; renderComer(); }
function comerApetece(k) { COMER_K = COMER_K === k ? 'tudo' : k; COMER_SORTE = null; renderComer(); }

function renderComer() {
  if (!lsGet('dl_comer_usou', 0)) {       // os horários dos restaurantes: só a partir de agora
    lsSet('dl_comer_usou', 1);
    carregarHoras().then((ok) => { if (ok && TAB === 'comer') comerAtualizar(); }, () => { });
  }
  const M = comerMomento(), sec = $('s-comer'), todas = comidas();
  // Os controlos só se refazem quando muda o que mostram (senão a fila de
  // chips voltava ao início a cada minuto).
  const k = [COMER_V, M, COMER_K, todas.length > 0].join('|');
  if (sec.dataset.k !== k) {
    sec.dataset.k = k;
    let html = `<div class="atr-ctl"><div class="seg mini">${[['lista', '☰ Lista'], ['mapa', '🗺️ Mapa']].map(([v, t]) =>
      `<button type="button" class="${COMER_V === v ? 'on' : ''}" onclick="comerVista('${v}')">${t}</button>`).join('')}</div></div>`;
    if (COMER_V === 'lista') html += '<div id="comer-marc"></div><div id="comer-ref" class="atr-ref"></div>';
    html += '<div class="chips atr-chips">' + MOMENTOS.map(([m, t]) =>
      `<button type="button" class="chip${M === m ? ' on' : ''}" onclick="comerMomentoMudar('${m}')">${t}</button>`).join('') + '</div>';
    // O que apetece: só o que há (numa refeição, sem os doces e o café).
    if (M === 'tudo' || M === 'ref') {
      const ks = new Set(todas.map((r) => comInfo(r.n)).filter((i) => M === 'tudo' || i.g.includes('ref')).flatMap((i) => i.k));
      if (M === 'ref') { ks.delete('doce'); ks.delete('cafe'); }
      const lst = Object.keys(COZ).filter((x) => ks.has(x));
      if (lst.length) {
        html += `<div class="chips atr-chips com-k"><span class="chips-lb">Apetece:</span>` + lst.map((x) =>
          `<button type="button" class="chip${COMER_K === x ? ' on' : ''}" onclick="comerApetece('${x}')">${COZ[x][0]} ${COZ[x][1]}</button>`).join('') + '</div>';
      }
    }
    html += COMER_V === 'mapa' ? '<div id="comer-mapa" class="mapa-cheio"></div>' : '<div id="comer-sorte"></div><div id="comer-lista"></div>';
    sec.innerHTML = html;
  }
  comerAtualizar();
  atrGeoAuto();
}
function comerAtualizar() {
  if (TAB !== 'comer' || !$('s-comer').firstChild) return;
  const D = comerDados();
  atrRefPintar(D);
  const mk = $('comer-marc');
  if (mk) mk.innerHTML = comerMarcHtml(D);
  if (COMER_V === 'mapa') { mapaAltura(); comerMapaMontar(); }
  else { comerSorteHtml(D); comerLista(D); }
}
// Em cima: as mesas marcadas que ainda vêm (hoje, e amanhã).
function comerMarcHtml(D) {
  const l = [...D.marc.values()].filter((i) => i.dia !== D.hoje || hm2min(i.hora) + 60 > D.ag)
    .sort((a, b) => (a.dia + a.hora).localeCompare(b.dia + b.hora));
  if (!l.length || !DIAS.includes(D.hoje)) return '';
  return '<div class="com-marc"><span>✅ Mesa marcada:</span>' + l.map((i) => `<button type="button" onclick="abrirComida('${i.entidade_id}')"><b>${i.dia === D.hoje ? 'hoje' : 'amanhã'} ${h0(hhmm(i.hora))}</b> · ${esc(i.titulo.replace(/^(almoço|jantar|lanche) n[oa]s? /i, ''))}</button>`).join('') + '</div>';
}

function comerLinha(x, D) {
  const { inf, est } = x;
  const pe = x.d != null ? minutosAPe(x.d) : null;
  const l2 = [inf.s ? SERV[inf.s] : '', comEstTxt(est), x.c !== D.pqAqui ? ondeCom(x.c) : ''].filter(Boolean).join(' · ');
  return `<div class="lv com${est.ab === false ? ' fe' : ''}${COMER_SORTE?.id === x.id ? ' sorte' : ''}" onclick="abrirComida('${x.id}')">`
    + `<span class="com-ic">${inf.ic}</span><div class="lv-tx"><b>${esc(x.n)}${inf.ela ? ' ' + inf.ela : ''}</b>`
    + (inf.d ? `<small class="com-d">${esc(inf.d)}</small>` : '') + `<small>${l2}</small>`
    + (x.marc ? `<small class="feita">✅ Mesa marcada ${x.marc.dia === D.hoje ? 'hoje' : 'amanhã'} às ${h0(hhmm(x.marc.hora))}</small>` : '')
    + '</div>' + (pe != null ? `<span class="com-pe"><b>${pe}</b><small>min a pé</small></span>` : '') + '</div>';
}
function comerLista(D) {
  const el = $('comer-lista');
  if (!el) return;
  D = D || comerDados();
  if (!D.lst.length) {
    el.innerHTML = `<div class="vazio">${comidas().length ? 'Nada com estes filtros.' : 'Ainda sem a lista dos restaurantes (precisa de rede da primeira vez).'}</div>`;
    return;
  }
  const linhas = (l) => `<div class="lista">${l.map((x) => comerLinha(x, D)).join('')}</div>`;
  const grupo = (k, tit, l, aberto, dica) => (l.length ? `<details class="atr-fech"${COMER_AB[k] ?? aberto ? ' open' : ''} ontoggle="COMER_AB['${k}']=this.open">`
    + `<summary>${tit} · ${l.length}</summary>${dica ? `<p class="atr-dica">${dica}</p>` : ''}${linhas(l)}</details>` : '');
  const ja = D.lst.filter((x) => !x.inf.sent && x.est.ab === true);
  const nsei = D.lst.filter((x) => !x.inf.sent && x.est.ab === null);
  const sent = D.lst.filter((x) => x.inf.sent).sort((a, b) => ((b.est.ab === true) - (a.est.ab === true)) || ((a.d ?? 1e9) - (b.d ?? 1e9)));
  const tarde = D.lst.filter((x) => !x.inf.sent && x.est.ab === false && x.est.abre)
    .sort((a, b) => (hm2min(a.est.abre) - hm2min(b.est.abre)) || ((a.d ?? 1e9) - (b.d ?? 1e9)));
  const fech = D.lst.filter((x) => !x.inf.sent && x.est.ab === false && !x.est.abre);
  let html = ja.length ? '<h4 class="com-h">Abertos agora · do mais perto</h4>' + linhas(ja)
    : `<div class="vazio">Nada aberto agora com estes filtros${tarde.length ? ' — vejam os que abrem mais tarde' : ''}.</div>`;
  html += grupo('nsei', 'Sem horário conhecido', nsei, !ja.length, 'A fonte não deu o horário: vejam à porta.');
  html += grupo('sent', '🪑 À mesa e buffets', sent, false, 'Costumam precisar de reserva (na app oficial).');
  html += grupo('tarde', 'Abrem mais tarde hoje', tarde, !ja.length);
  html += grupo('fech', 'Fechados', fech, false);
  html += '<p class="atr-dica com-nota">O que há em cada um é aproximado: a ementa confirma-se à porta.</p>';
  el.innerHTML = html;
}

// ── 🎲 Escolham por nós ──
// Um dos 5 mais perto (até ao dobro do mais perto, ou 8 min), aberto agora (e
// não a fechar daqui a ≤30 min) e ao balcão (à mesa e buffets precisam de
// reserva), com os filtros que estão; o mais perto sai mais vezes. Com "Tudo",
// à hora de comer só refeições, fora dela lanches e cafés. "Outro" não repete
// (até esgotar os 5).
function comerSortear() {
  const D = comerDados();
  let c = D.lst.filter((x) => !x.inf.sent && x.est.ab === true);
  if (c.some((x) => !x.est.fechaJa)) c = c.filter((x) => !x.est.fechaJa);     // não um que fecha daqui a ≤30 min
  if (D.M === 'tudo') {
    const g = horaDeComer(D.ag) ? 'ref' : 'lan';
    if (c.some((x) => x.inf.g.includes(g))) c = c.filter((x) => x.inf.g.includes(g));
  }
  if (!c.length) c = D.lst.filter((x) => !x.inf.sent && x.est.ab === null);
  if (!c.length) { toast('Não há nada aberto com estes filtros 😕', 1); return; }
  // Perto a sério: até ao dobro do mais perto (ou 8 min), se ficarem pelo menos 3.
  const m0 = c[0].d != null ? minutosAPe(c[0].d) : null;
  const perto = m0 == null ? c : c.filter((x) => x.d != null && minutosAPe(x.d) <= Math.max(8, 2 * m0));
  if (perto.length >= 3) c = perto;
  let vistos = COMER_SORTE?.vistos || [];
  let pool = c.filter((x) => !vistos.includes(x.id)).slice(0, 5);
  if (!pool.length || vistos.length >= 5) { vistos = COMER_SORTE ? [COMER_SORTE.id] : []; pool = c.filter((x) => !vistos.includes(x.id)).slice(0, 5); }
  if (!pool.length) pool = c.slice(0, 1);
  const pesos = pool.map((x, i) => pool.length - i);
  let r = Math.random() * pesos.reduce((a, b) => a + b, 0), x = pool[0];
  for (let i = 0; i < pool.length; i++) { r -= pesos[i]; if (r <= 0) { x = pool[i]; break; } }
  COMER_SORTE = { id: x.id, vistos: [...vistos, x.id] };
  if (COMER_V === 'mapa') { comerMapaDesenhar(); comerFocar(x.id); }
  else { comerSorteHtml(D); comerLista(D); window.scrollTo({ top: 0, behavior: 'smooth' }); }
}
function comerSorteFechar() { COMER_SORTE = null; comerAtualizar(); }
function comerSorteHtml(D) {
  const el = $('comer-sorte');
  if (!el) return;
  const x = COMER_SORTE && D.lst.find((y) => y.id === COMER_SORTE.id);
  if (!x) {
    el.innerHTML = `<div class="card com-sorte0"><div><b>Não sabem o que escolher?</b><small>Um perto de vocês, aberto agora${COMER_K !== 'tudo'
      ? ', com ' + COZ[COMER_K][1].toLowerCase() : ''}.</small></div><button type="button" class="btn-pri" onclick="comerSortear()">🎲 Escolham por nós</button></div>`;
    return;
  }
  const info = [x.inf.s ? SERV[x.inf.s] : '', comEstTxt(x.est), x.d != null ? aPeTxt(x.d) : '', x.c !== D.pqAqui ? ondeCom(x.c) : ''].filter(Boolean).join(' · ');
  el.innerHTML = `<div class="card com-sorte"><div class="com-s-cab"><span class="com-s-ic">${x.inf.ic}</span>`
    + `<div class="com-s-tx"><small>🎲 Que tal…</small><b>${esc(x.n)}${x.inf.ela ? ' ' + x.inf.ela : ''}</b></div>`
    + `<button type="button" class="aq-x" aria-label="Fechar" onclick="comerSorteFechar()">✕</button></div>`
    + (x.inf.d ? `<p class="com-s-d">${esc(x.inf.d)}</p>` : '') + `<p class="com-s-i">${info}</p>`
    + `<div class="com-s-bts">${x.q ? `<a class="btn-pri" href="${gmapsAPe(x.q)}" target="_blank" rel="noopener">🚶 Ir a pé</a>` : ''}`
    + `<button type="button" class="btn-sec" onclick="comerSortear()">🎲 Outro</button>`
    + `<button type="button" class="btn-sec" onclick="abrirComida('${x.id}')">Ver</button></div></div>`;
}

// ── a folha de um restaurante ──
// Como a da atração (build 24): o cabeçalho com o emoji e o nome, os números
// (aberto até / abre às; a pé), os botões, o que há e os horários numa lista.
function abrirComida(id) {
  const r = comidas().find((y) => y.id === id);
  if (!r) return;
  const a = agoraEm(TZ), inf = comInfo(r.n), est = comEstado(id, a.data, a.min);
  const pers = (h) => (h ? (h.p?.length ? h.p : h.a && h.f ? [[h.a, h.f]] : []) : []);
  const am = diaSeguinte(a.data), per = pers(HORAS.m[id]?.[a.data]), perA = DIAS.includes(am) ? pers(HORAS.m[id]?.[am]) : [];
  const q = posEnt(id), ref = atrRef(), d = q ? metros(ref.p, q) : null;
  const marc = PLANO.filter((i) => i.entidade_id === id && i.tipo === 'refeicao' && !i.nao_feito && i.hora && i.dia >= a.data);
  const txt = (l) => l.map(([x, y]) => `<b>${h0(x)}–${h0(y)}</b>`).join(' · ');
  const onde = [r.c === 'vil' ? 'Fora dos parques' : PARQUES[r.c].nome, inf.s ? SERV[inf.s].replace(/^\S+\s/, '') : ''].filter(Boolean).join(' · ');
  const st = [];
  if (est.ab === true) st.push(est.ate ? [h0(est.ate), est.fechaJa ? 'fecha às' : 'aberto até às', est.fechaJa ? 'c-media' : 'c-curta'] : ['Aberto', 'agora', 'c-curta']);
  else if (est.ab === null) st.push(['—', 'sem horário · vejam à porta', 'c-fech']);
  else if (est.abre) st.push([h0(est.abre), 'abre às', 'ses']);
  else st.push(['Fechado', est.obras ? 'em obras' : est.fechou ? 'já fechou hoje' : est.hojeNao ? 'hoje' : 'agora', 'c-fech']);
  if (d != null) st.push([`${minutosAPe(d)}<small>min</small>`, 'a pé · ' + mTxt(d)]);
  const row = (n, html, c = '') => `<div class="el${c ? ' ' + c : ''}"><span class="el-ic">${ic(n)}</span><div class="el-tx">${html}</div></div>`;
  const lin = [
    per.length ? row('relogio', `Hoje: ${txt(per)}`) : '',
    perA.length ? row('calendario', `Amanhã: ${txt(perA)}`) : '',
    inf.sent ? row('info', 'Costuma precisar de reserva (na app oficial).') : '',
  ].join('');
  const mesas = marc.map((i) => row('check', `<b>Mesa marcada: ${i.dia === a.data ? 'hoje' : diaCurto(i.dia).toLowerCase()} às ${h0(hhmm(i.hora))}</b>`
    + (i.nota ? ` <small>(${esc(i.nota.replace(/^✅\s*/, ''))})</small>` : ''), 'ok')).join('');
  const tags = inf.k.map((k) => `<span>${COZ[k][0]} ${COZ[k][1]}</span>`).join('');
  abrirFolha(`<div class="ent-topo"><button type="button" class="ent-x" aria-label="Fechar" onclick="fecharFolha()">${ic('x')}</button></div>
    <div class="ent-hero baixo com" style="background:radial-gradient(120% 90% at 80% 0%,rgba(255,255,255,.22),rgba(255,255,255,0) 60%),linear-gradient(150deg,#8f3b2b,#e3a04a)">
      <i>${inf.ic}</i><div class="eh-tx"><small>${esc(onde)}</small><h3>${esc(r.n)}${inf.ela ? ' ' + inf.ela : ''}</h3></div></div>
    <div class="ent-stats">${st.map(([v, l, c]) => `<div class="st${c ? ' ' + c : ''}"><b>${v}</b><span>${l}</span></div>`).join('')}</div>
    ${d != null ? `<p class="ent-ref">A pé desde ${esc(ref.txt)}</p>` : ''}
    ${q ? `<div class="ent-acoes"><a class="ea pri" href="${gmapsAPe(q)}" target="_blank" rel="noopener">${ic('ir')}<span>Ir a pé</span></a>
      <button type="button" class="ea" onclick="comerVerNoMapa('${id}')">${ic('mapa')}<span>No mapa</span></button></div>` : '<div class="ent-sep"></div>'}
    ${mesas ? `<div class="ent-lista">${mesas}</div>` : ''}
    ${inf.d || tags ? `<div class="ent-desc com">${tags ? `<div class="ed-tags">${tags}</div>` : ''}${inf.d ? `<p>${esc(inf.d)}</p>` : ''}</div>` : ''}
    ${lin ? `<div class="ent-lista">${lin}</div>` : ''}
    ${inf.d ? '<p class="mu com-nota">É aproximado: a ementa confirma-se à porta.</p>' : ''}`);
}
function comerVerNoMapa(id) {
  fecharFolha();
  // Se os filtros o escondem, tiram-se.
  if (!comerDados().lst.some((x) => x.id === id)) { COMER_M = 'tudo'; COMER_K = 'tudo'; }
  COMER_V = 'mapa'; lsSet('dl_comer_v', 'mapa');
  CM.focar = id;
  if (TAB !== 'comer') tab('comer'); else { document.body.classList.add('em-mapa'); renderComer(); }
}

// ── o mapa ──
// Cada sítio é o emoji do que há; aberto = branco com anel verde; não se sabe
// = branco; fechado (ou só mais tarde) = pequeno e cinzento. Anel dourado: o
// que o 🎲 escolheu; ✅: mesa marcada. Juntam-se os que se tapariam (<28 px).
async function comerMapaMontar() {
  try { await garantirLeaflet(); } catch (e) {
    const sl = $('comer-mapa');
    if (sl) sl.innerHTML = '<div class="vazio">O mapa precisa de rede da primeira vez que abre.</div>';
    return;
  }
  const slot = $('comer-mapa');
  if (!slot || TAB !== 'comer' || COMER_V !== 'mapa') return;
  if (!CM.w) {
    CM.w = document.createElement('div');
    CM.w.className = 'mapa-w';
    CM.w.innerHTML = '<div class="mapa atr-mapa"></div>'
      + '<div class="mapa-leg"><span><i class="lg-ab"></i>aberto</span><span><i class="lg-fe"></i>fechado ou mais tarde</span></div>'
      + '<button type="button" class="com-mapa-sorte" onclick="comerSortear()">🎲 Escolham por nós</button><div class="mapa-bts">'
      + '<button type="button" aria-label="Ver todos" onclick="comerEnquadrar()">⤢</button>'
      + '<button type="button" aria-label="Onde estou" class="geo" onclick="comerOndeEstou()">📍</button></div>';
  }
  if (CM.w.parentNode !== slot) slot.appendChild(CM.w);
  if (!CM.map) {
    CM.map = L.map(CM.w.firstChild, { zoomControl: false, minZoom: 14, maxBounds: [[48.845, 2.735], [48.895, 2.83]] });
    camadaMosaicos({ attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(CM.map);
    CM.map.attributionControl.setPrefix(false);
    CM.camada = L.layerGroup().addTo(CM.map);
    CM.map.on('popupopen', (ev) => { CM.aberto = ev.popup._chave ?? null; });
    CM.map.on('popupclose', (ev) => { if (CM.aberto === ev.popup._chave) CM.aberto = null; });
    CM.map.on('zoomend', () => { comerNomes(); comerMapaDesenhar(); });
    comerEnquadrar(true);
  } else CM.map.invalidateSize();
  CM.w.querySelector('.geo').classList.toggle('on', ATG.geo != null);
  comerNomes();
  comerMapaDesenhar();
  euPintar(CM);
  if (CM.focar) { const id = CM.focar; CM.focar = null; comerFocar(id); }
}
function comerNomes() { if (CM.map) CM.w.classList.toggle('nomes', CM.map.getZoom() >= 18); }
function comerEnquadrar(inicial) {
  if (!CM.map) return;
  const ref = atrRef();
  if (inicial && ref.gps) { CM.map.setView(ref.p, 17); return; }
  const pts = comerDados().lst.filter((x) => x.q).map((x) => x.q);
  if (ref.gps) pts.push(ref.p);
  if (pts.length >= 2) CM.map.fitBounds(pts, { paddingTopLeft: [30, 64], paddingBottomRight: [30, 60], maxZoom: 18 });
  else if (pts.length === 1) CM.map.setView(pts[0], 17);
  else CM.map.fitBounds(PARQUES_B);
}
function comerOndeEstou() {
  if (ATG.pos && CM.map && Date.now() - ATG.at < 5 * 60000) CM.map.setView(ATG.pos, Math.max(CM.map.getZoom(), 17));
  atrGeoIniciar(true);
}
function comMk(xs) {
  const x = xs[0];
  const nome = xs.length > 1 ? `${x.n} +${xs.length - 1}` : x.n;
  let cls = 'cmk' + (xs.some((y) => y.est.ab === true) ? ' ab' : xs.some((y) => y.est.ab === null) ? ' ns' : ' fe');
  if (xs.some((y) => y.id === COMER_SORTE?.id)) cls += ' sorte';
  return `<div class="${cls}">${x.inf.ic}${xs.some((y) => y.marc) ? '<i class="ok">✅</i>' : ''}`
    + (xs.length > 1 ? `<i class="n">${xs.length}</i>` : '') + `<span class="nm">${esc(nome)}</span></div>`;
}
function comPopup(xs, D) {
  const sorte = xs.some((y) => y.id === COMER_SORTE?.id);
  return '<div class="pp ap">' + (sorte ? '<small class="com-pp-s">🎲 Que tal…</small>' : '') + xs.map((x) => `<div class="ap-it" onclick="abrirComida('${x.id}')">`
    + `<div class="ap-cab"><b>${x.inf.ic} ${esc(x.n)}${x.inf.ela ? ' ' + x.inf.ela : ''}</b></div>`
    + (x.inf.d ? `<small>${esc(x.inf.d)}</small>` : '')
    + `<small>${[x.inf.s ? SERV[x.inf.s] : '', comEstTxt(x.est)].filter(Boolean).join(' · ')}</small>`
    + (x.d != null ? `<small>${aPeTxt(x.d)}${x.c !== D.pqAqui ? ' · ' + ondeCom(x.c) : ''}</small>` : '')
    + (x.marc ? `<small class="ok-txt">✅ Mesa marcada ${x.marc.dia === D.hoje ? 'hoje' : 'amanhã'} às ${h0(hhmm(x.marc.hora))}</small>` : '')
    + '<span class="pp-abrir">Ver ›</span></div>').join('')
    + `<a class="pp-ir" href="${gmapsAPe(xs[0].q)}" target="_blank" rel="noopener">🚶 Ir a pé · Google Maps</a>`
    + (sorte ? '<button type="button" class="com-pp-outro" onclick="comerSortear()">🎲 Outro</button>' : '') + '</div>';
}
function comerMapaDesenhar() {
  if (!CM.map || TAB !== 'comer' || COMER_V !== 'mapa' || !CM.w.isConnected) return;
  const D = comerDados(), z = CM.map.getZoom();
  // A cara de um grupo: o escolhido pelo 🎲, depois o aberto mais perto.
  const melhor = (a, b) => ((b.id === COMER_SORTE?.id) - (a.id === COMER_SORTE?.id))
    || ((b.est.ab === true) - (a.est.ab === true)) || ((a.d ?? 1e9) - (b.d ?? 1e9));
  const gs = [];
  for (const x of D.lst.filter((y) => y.q).sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const px = CM.map.project(x.q, z);
    let g = gs.find((y) => y.px.distanceTo(px) < 28);
    if (!g) { g = { px, xs: [] }; gs.push(g); }
    g.xs.push(x);
  }
  const reabrir = CM.aberto, novos = {};
  CM.mk = {};
  for (const g of gs) {
    const xs = g.xs.slice().sort(melhor), ids = xs.map((x) => x.id);
    const k = ids.slice().sort().join(',');
    const p = xs.length === 1 ? xs[0].q : [xs.reduce((s, x) => s + x.q[0], 0) / xs.length, xs.reduce((s, x) => s + x.q[1], 0) / xs.length];
    const html = comMk(xs), pop = comPopup(xs, D);
    const zi = xs.some((x) => x.id === COMER_SORTE?.id) ? 2000 : xs[0].est.ab === true ? 800 : 0;
    let o = CM.mks[k];
    if (o && o.p[0] === p[0] && o.p[1] === p[1]) {
      if (o.html !== html) { o.mk.setIcon(atrIcone(html)); o.html = html; }
      if (o.pop !== pop) { o.mk.getPopup().setContent(pop); o.pop = pop; }
      if (o.zi !== zi) { o.mk.setZIndexOffset(zi); o.zi = zi; }
    } else {
      if (o) o.mk.remove();
      const mk = L.marker(p, { icon: atrIcone(html), zIndexOffset: zi, keyboard: false }).addTo(CM.camada);
      // (folga em cima para a legenda)
      const pp = L.popup({ maxWidth: 260, minWidth: 210, maxHeight: 300, closeButton: false, autoPanPaddingTopLeft: [16, 56], autoPanPaddingBottomRight: [16, 16] }).setContent(pop);
      pp._chave = ids[0];
      mk.bindPopup(pp);
      o = { mk, p, html, pop, zi };
    }
    novos[k] = o;
    for (const id of ids) CM.mk[id] = o.mk;
  }
  for (const k of Object.keys(CM.mks)) if (!novos[k]) CM.mks[k].mk.remove();
  CM.mks = novos;
  if (reabrir != null && !Object.values(novos).some((o) => o.mk.isPopupOpen())) CM.mk[reabrir]?.openPopup();
}
function comerFocar(id) {
  const q = posEnt(id);
  if (!q || !CM.map || !CM.w.isConnected) { abrirComida(id); return; }
  CM.map.once('moveend', () => { comerMapaDesenhar(); CM.mk[id]?.openPopup(); });
  CM.map.setView(q, Math.max(CM.map.getZoom(), 18));
}

/* ── ECRÃ AVISOS ─────────────────────────────────────────────────────────
   Desde o build 28 sem botão na barra: abre-se em Mais › Notificações (e pelos
   push, #avisos). As notificações ligam-se em Mais. */
function renderAvisos() {
  let html = '<button type="button" class="lnk av-voltar" onclick="tab(\'mais\')">‹ Mais</button>';
  const erros = ULTIMA && ULTIMA.erros && ULTIMA.erros.length;
  html += `<div class="card vigia"><b>👀 A vigia</b><span>${ULTIMA && ULTIMA.quando
    ? `Última verificação: ${esc(quandoTxt(ULTIMA.quando))}${erros ? ` · ⚠️ ${esc(ULTIMA.erros.join('; '))}` : ' ✓'}`
    : 'Começa a vigiar a 9 de dezembro, de 5 em 5 minutos.'}</span>
    <small>De 5 em 5 minutos: lembra as 🔔 marcações (em Próximos) à hora que escolheram, avisa se mudar o horário de um parque ou se vier chuva, e manda o resumo do dia às 7h.</small></div>`;
  if (!AVISOS.length) html += '<div class="vazio">Ainda não há avisos.</div>';
  else html += '<div class="lista avisos">' + AVISOS.map((a) => `<div class="av av-${esc(a.tipo)}">
      <div><b>${esc(a.titulo)}</b><p>${esc(a.corpo)}</p><small>${esc(quandoTxt(a.criado_em))}${a.resultado ? ' · ' + esc(a.resultado) : ''}</small></div>
    </div>`).join('') + '</div>';
  $('s-avisos').innerHTML = html;
  pushPintar();
}

/* ── ECRÃ MAIS ───────────────────────────────────────────────────────── */
let ACESSOS = null;
function renderMais() {
  let html = `<div class="card info"><h3>A viagem</h3>
    <div class="info-l"><span>✈️</span><div><b>Ida · TP432 · quinta, 10</b><small>Lisboa 8:15 → Paris Orly 11:45 (hora de Paris) · check-in fecha às 7:15</small></div></div>
    <div class="info-l"><span>✈️</span><div><b>Volta · TP437 · domingo, 13</b><small>Paris Orly 17:40 → Lisboa 19:15 (hora de Lisboa) · check-in fecha às 16:55</small></div></div>
    <div class="info-l"><span>🏨</span><div><b>Disney Hotel Cheyenne</b><small>Quartos a partir das 15h · check-out até às 11h (guardam as malas) · 15–20 min a pé ou autocarro gratuito</small></div></div>
    <div class="info-l"><span>🍽️</span><div><b>Meia pensão · 3 refeições marcadas</b><small>Qui 19:00 Agrabah Café · Sex 19:00 Captain Jack's (os dois em Adventureland, Disneyland Park) · Sáb 12:30 Bistrot Chez Rémy (Adventure World) · pequeno-almoço no hotel de sexta a domingo</small></div></div>
    <div class="info-l"><span>✨</span><div><b>Extra Magic Time</b><small>Hóspedes dos hotéis Disney entram às 8:00; os parques abrem às 9:00</small></div></div>
    <div class="info-l"><span>📲</span><div><b>App oficial Disneyland Paris</b><small>Para as filas virtuais (Princess Pavilion; Rencontre Royale com a Anna e a Elsa) e o Premier Access</small></div></div>
  </div>`;
  const nRasto = RASTO.filter((x) => dataEmParis(new Date(x.t).toISOString()) === agoraEm(TZ).data).length;
  const nNovos = AVISOS.filter((a) => a.id > lsGet('dl_avisos_vistos', 0)).length;
  html += `<div class="card"><h3>📍 Por onde passámos</h3>
    <p class="mu pequeno">Com a app aberta (e a localização autorizada), a app guarda por onde passam, <b>só neste telemóvel</b>, para contar os minutos a pé mesmo quando o GPS demora.</p>
    <p class="mu pequeno">Hoje: ${nRasto} posição${nRasto === 1 ? '' : 'ões'} guardada${nRasto === 1 ? '' : 's'}.</p>
    ${RASTO.length ? '<div class="botoes"><button type="button" class="btn-sec" onclick="rastoApagar()">Apagar o rasto</button></div>' : ''}</div>`;
  html += `<div class="card"><h3>Notificações</h3><div id="cfg-push" class="push-card"></div>
    <div class="botoes"><button type="button" class="btn-sec" onclick="tab('avisos')">🔔 Avisos que chegaram${nNovos ? ` <b class="av-n">${nNovos}</b>` : ''}</button>
    <button type="button" class="btn-sec" onclick="pushTeste()">Enviar teste</button>
    <button type="button" class="btn-sec" onclick="verificarAgora()">Verificar agora</button></div></div>`;
  if (EU_ADMIN) {
    html += `<div class="card"><h3>Quem tem acesso</h3><div id="acessos">${ACESSOS ? ACESSOS.map((a) =>
      `<div class="acesso"><span>${esc(a.nome || '')} <small>${esc(a.email)}</small></span>${a.email !== euEmail()
        ? `<button type="button" class="btn-x" aria-label="Tirar acesso" onclick="acessoRetirar('${escJs(a.email)}')">✕</button>` : ''}</div>`).join('')
      : '<small class="mu">A carregar…</small>'}</div>
      <form class="linha2" onsubmit="event.preventDefault();acessoAdicionar()">
        <input id="acesso-email" type="email" placeholder="Email" required>
        <button type="submit" class="btn-pri">Dar acesso</button></form></div>`;
    if (!ACESSOS) carregarAcessos();
  }
  html += `<div class="card"><h3>Conta</h3><p class="mu">${esc(euEmail())}</p>
    <button type="button" class="btn-sec" onclick="sbSair()">Sair</button></div>
    <p class="rodape">Ao vivo: api.themeparks.wiki (não oficial) · Meteorologia: Open-Meteo · versão ${APP_BUILD}</p>`;
  $('s-mais').innerHTML = html;
  pushPintar();
}
function rastoApagar() {
  if (!confirm('Apagar as posições guardadas neste telemóvel?')) return;
  RASTO = []; lsSet('dl_rasto', RASTO); renderMais();
}
async function carregarAcessos() {
  try { ACESSOS = await sbReq('GET', 'allowed_users?select=email,nome&order=criado_em'); } catch (e) { ACESSOS = []; }
  if (TAB === 'mais') renderMais();
}
async function acessoAdicionar() {
  const email = $('acesso-email').value.trim();
  try { await sbRpc('acesso_adicionar', { p_email: email }); toast('Acesso dado ✓'); ACESSOS = null; renderMais(); }
  catch (e) { toast(e.message, 1); }
}
async function acessoRetirar(email) {
  if (!confirm(`Tirar o acesso a ${email}?`)) return;
  try { await sbRpc('acesso_retirar', { p_email: email }); ACESSOS = null; renderMais(); }
  catch (e) { toast(e.message, 1); }
}

/* ── FOLHA DO ITEM ───────────────────────────────────────────────────────
   Tocar num item abre-o para VER (o estado, os horários e as filas desse
   dia, a nota, onde é e o caminho a pé no Google Maps); "✏️ Editar" abre o
   formulário. Um item novo vai direto ao formulário. "Não fizemos" (no
   círculo do cartão, ou aqui) pergunta porquê e oferece a IA para o voltar
   a encaixar, ou descartá-lo: fica riscado no plano, com a nota. */
let VER = null;             // o id do item aberto para ver (para o refrescar)
let _folhaT = null;
function abrirFolha(html) {
  clearTimeout(_folhaT);    // (a de fechar a anterior não a pode esconder)
  fecharMiniMapa();         // o mapa pequeno da folha de antes
  VER = null;
  $('folha-in').innerHTML = html;
  $('folha-in').scrollTop = 0;
  $('folha').hidden = false;
  requestAnimationFrame(() => $('folha').classList.add('on'));
}
function fecharFolha() {
  fecharMiniMapa();
  VER = null;
  $('folha').classList.remove('on');
  clearTimeout(_folhaT);
  _folhaT = setTimeout(() => { $('folha').hidden = true; }, 220);
}
function opcoesEntidade(cod, sel) {
  const l = (LIVE[cod] || []).filter((e) => !/^Reserved/i.test(e.name))
    .sort((a, b) => a.entityType.localeCompare(b.entityType) || a.name.localeCompare(b.name));
  let html = '<option value="">— nenhuma —</option>';
  let grupo = '';
  for (const e of l) {
    if (e.entityType !== grupo) {
      if (grupo) html += '</optgroup>';
      grupo = e.entityType;
      html += `<optgroup label="${{ SHOW: 'Espetáculos e personagens', RESTAURANT: 'Restaurantes' }[grupo] || 'Atrações'}">`;
    }
    html += `<option value="${e.id}"${e.id === sel ? ' selected' : ''}>${esc(e.name)}</option>`;
  }
  if (grupo) html += '</optgroup>';
  if (sel && !l.some((e) => e.id === sel)) html += `<option value="${esc(sel)}" selected>(ligação atual)</option>`;
  return html;
}
function mudouOnde(v) {
  $('f-ent').innerHTML = opcoesEntidade(v, '');
  $('f-ent-c').hidden = !['dlp', 'daw'].includes(v);
  pintarMiniMapa(true);
}
function mudouEntidade(sel) {
  if (!$('f-titulo').value && sel.value) $('f-titulo').value = sel.options[sel.selectedIndex].text;
  pintarMiniMapa(true);
}

// O mapa pequeno da folha: mostra o sítio do item e, a editar, um toque
// escolhe outro (a ver, só mostra).
let FM = null;
async function iniciarMiniMapa(it, soVer) {
  fecharMiniMapa();
  const meu = FM = { it, soVer: !!soVer, custom: !soVer && it.lat != null && it.lng != null ? [it.lat, it.lng] : null, map: null, mk: null };
  try { await garantirLeaflet(); } catch (e) {
    if ($('f-mapa')) $('f-mapa').innerHTML = '<small class="mu">O mapa precisa de rede da primeira vez.</small>';
    return;
  }
  if (FM !== meu || !$('f-mapa')) return;
  const m = L.map('f-mapa', { zoomControl: false, attributionControl: false, minZoom: 14 });
  camadaMosaicos().addTo(m);
  FM.map = m;
  if (!soVer) m.on('click', (ev) => { FM.custom = [+ev.latlng.lat.toFixed(6), +ev.latlng.lng.toFixed(6)]; pintarMiniMapa(false); });
  pintarMiniMapa(true);
  setTimeout(() => { if (FM === meu && FM.map) FM.map.invalidateSize(); }, 260);   // depois da animação da folha
}
function sitioDaFolha() {
  if (!FM) return null;
  if (FM.soVer) return posDe(FM.it);
  if (FM.custom) return { p: FM.custom, nome: 'escolhido por ti' };
  const parque = $('f-parque')?.value || null;
  return posDe(Object.assign({}, FM.it, {
    lat: null, lng: null, tipo: $('f-tipo')?.value || FM.it.tipo, parque,
    entidade_id: (parque === 'dlp' || parque === 'daw') ? ($('f-ent')?.value || null) : null,
  }));
}
function pintarMiniMapa(centrar) {
  if (!FM || !FM.map) return;
  const s = sitioDaFolha();
  if (s) {
    if (!FM.mk) FM.mk = L.marker(s.p, { icon: L.divIcon({ className: 'mk-w', html: '<div class="mk pin">📍</div>', iconSize: [0, 0] }), interactive: false }).addTo(FM.map);
    else FM.mk.setLatLng(s.p);
  } else if (FM.mk) { FM.mk.remove(); FM.mk = null; }
  if (centrar) { if (s) FM.map.setView(s.p, 17); else FM.map.fitBounds(RESORT); }
  if (FM.soVer || !$('f-mapa-tx')) return;
  $('f-mapa-tx').textContent = FM.custom ? 'Sítio escolhido por ti.'
    : s ? `${s.nome}. Toca no mapa para mudar.` : 'Sem sítio. Toca no mapa para escolher.';
  $('f-mapa-x').hidden = !FM.custom;
}
function sitioLimpar() { if (FM) { FM.custom = null; pintarMiniMapa(true); } }
function fecharMiniMapa() {
  if (FM && FM.map) FM.map.remove();
  FM = null;
}

// Tocar num item: ver; um novo: o formulário.
function abrirItem(id, dia) {
  if (id) verItem(id); else editarItem(null, dia);
}
function verItem(id) {
  const it = PLANO.find((x) => x.id === id);
  if (!it) { fecharFolha(); return; }
  const a = agoraEm(TZ), eHoje = it.dia === a.data;
  const est = estadoDe(it, a);
  const [ic, tipoNome] = TIPOS[it.tipo] || TIPOS.outro;
  const e = it.entidade_id ? ENT.get(it.entidade_id) : null;
  const f0 = it.entidade_id ? favDe(it.entidade_id) : '';
  const fav = f0 && !it.titulo.includes(f0) ? ' ' + f0 : '';
  const ps = posDe(it);
  let h = `<div class="ia-cab ver-cab"><h3>${ic} ${esc(it.titulo)}${fav}</h3><button type="button" class="btn-x" aria-label="Fechar" onclick="fecharFolha()">✕</button></div>`;
  h += `<p class="ver-quando"><b>${esc(diaLongo(it.dia))}${it.hora ? ' · ' + h0(hhmm(it.hora)) : ''}${it.fim ? '–' + h0(hhmm(it.fim)) : ''}</b>`
    + `${it.fuso === 'Europe/Lisbon' ? ' <small>(hora de Lisboa)</small>' : ''}</p>`;
  h += `<p class="mu ver-onde">${esc(tipoNome)}${it.parque && LOCAIS[it.parque] ? ' · ' + esc(LOCAIS[it.parque]) : ''}</p>`;

  // O estado: feito (à mão ou pela hora), não fizemos, a decorrer, daqui a…
  const falta = it.hora && eHoje ? minParis(it) - a.min : null;
  const estTxt = {
    feito: `✓ Feito ${it.feito_em ? feitoTxt(it, a.data) : ''}`.trim(),
    passou: '✓ Já passou — conta como feito',
    nao: '✗ Não fizemos',
    agora: '▶ A decorrer agora',
    futuro: falta != null && falta <= 180
      ? `Daqui a ${falta < 60 ? falta + ' min' : Math.floor(falta / 60) + ' h' + (falta % 60 ? ' ' + (falta % 60) + ' min' : '')}` : '',
  }[est];
  if (estTxt) h += `<div class="ver-est e-${est}">${estTxt}</div>`;
  if (it.nota) h += `<p class="ver-nota">${esc(it.nota)}</p>`;

  // A atração ou o espetáculo oficial: agora, a fila habitual a essa hora,
  // as sessões e o horário desse dia.
  const linhas = [];
  if (e) linhas.push(`🔗 <b>${esc(e.name)}</b> <small class="mu">(${PARQUES[e.parque]?.curto || ''})</small>`);
  if (e && e.entityType === 'ATTRACTION' && (eHoje || e.status === 'REFURBISHMENT')) {
    const w = e.queue?.STANDBY?.waitTime;
    linhas.push(`Agora: <b>${e.status === 'OPERATING' ? (w != null ? w + ' min de fila' : 'a funcionar')
      : esc({ DOWN: 'parada', CLOSED: 'fechada', REFURBISHMENT: '🚧 em obras' }[e.status] || e.status || '?')}</b>`);
  }
  if (e && e.entityType === 'ATTRACTION' && it.hora && ePorFazer(it, a)) {
    const t = esperaTipica(e.id, hm2min(it.hora));
    if (t != null) linhas.push(`⏱ Às ${h0(hhmm(it.hora))} costuma ter ~${t} min de fila`);
  }
  const hh = it.entidade_id && it.tipo !== 'reserva' ? HORAS.m[it.entidade_id]?.[it.dia] : null;
  let ses = hh?.s || [];
  if (eHoje && e && it.tipo !== 'reserva') { const v = sessoesHoje(e); if (v.length) ses = v; }
  if (ses.length) {
    linhas.push(`🎭 Sessões: ${ses.map((t) => `<i class="${t === hhmm(it.hora) ? 'esta' : ''}${eHoje && hm2min(t) < a.min ? ' passou' : ''}">${h0(t)}</i>`).join(' · ')}`);
  }
  if (hh && hh.a && hh.f) linhas.push(`🕘 Aberta ${h0(hh.a)}–${h0(hh.f)}`);
  if (e && e.entityType === 'ATTRACTION' && esperaResumo(e.id)) linhas.push(`<span class="mu">⏱ ${esperaResumo(e.id)}</span>`);
  if (it.entidade_id && CRIANCA[it.entidade_id]) linhas.push(`👧 ${esc(CRIANCA[it.entidade_id])}`);
  if (it.lembrar_min != null && ePorFazer(it, a)) linhas.push(`🔔 Lembrete ${it.lembrar_min ? it.lembrar_min + ' min antes' : 'na hora'}`);
  if (linhas.length) h += `<div class="ver-info">${linhas.map((l) => `<p>${l}</p>`).join('')}</div>`;
  // A hora não bate com o horário oficial: o mesmo aviso (e botão) do cartão.
  const ac = horariosItem(it, eHoje);
  if (ac.includes('horas fora')) h += `<div class="ver-acertar">${ac}</div>`;

  // Sem ligação oficial: sem estado ao vivo, sem horários, sem avisos.
  if (porLigar(it)) {
    const sug = sugerirEntidade(it);
    h += `<div class="ver-ligar"><b>🔗 Não está ligado a nada oficial</b>
      <small>Sem estado ao vivo, sem os horários do dia e sem os avisos da vigia.</small>
      ${sug ? `<button type="button" class="btn-pri" onclick="ligarEntidade(${it.id},'${sug.id}')">Ligar a «${esc(sug.name)}»</button>` : ''}
      <button type="button" class="lnk" onclick="editarItem(${it.id})">${sug ? 'Não é esse? Escolher na lista' : 'Escolher na lista'} ›</button></div>`;
  }

  // Onde: o mapa pequeno e o caminho a pé no Google Maps.
  if (ps) {
    const g = GEO.pos || VGEO.pos;
    const dist = g && metros(g, ps.p) < 3000 ? ` · ${aPeTxt(metros(g, ps.p))} desde onde estás` : '';
    h += `<div class="campo"><label>📍 Onde</label><div id="f-mapa" class="mini-mapa"></div>
      <small class="mu ver-sitio">${esc(ps.nome || '')}${dist}</small>${btnGmaps(ps.p)}</div>`;
  }

  const bts = [];
  if (est === 'futuro' || est === 'agora') bts.push(`<button type="button" class="btn-sec" onclick="marcarFeito(${it.id}, true, true)">✓ Já fizemos</button>`);
  else if (est === 'feito' || est === 'passou') bts.push(`<button type="button" class="btn-sec btn-nao" onclick="abrirNaoFeito(${it.id})">✗ Não fizemos</button>`);
  else {
    bts.push(`<button type="button" class="btn-sec" onclick="abrirNaoFeito(${it.id})">${encDisponivel() ? '✨ Voltar a encaixar' : '📝 Nota'}</button>`);
    bts.push(`<button type="button" class="btn-sec" onclick="marcarFeito(${it.id}, true, true)">✓ Afinal fizemos</button>`);
  }
  bts.push(`<button type="button" class="btn-pri" onclick="editarItem(${it.id})">✏️ Editar</button>`);
  h += `<div class="botoes ver-bts">${bts.join('')}</div>`;
  if (it.atualizado_por) h += `<p class="mu pequeno">Última alteração: ${esc(it.atualizado_por)} · ${esc(quandoTxt(it.atualizado_em))}</p>`;
  abrirFolha(h);
  VER = id;
  if (ps) iniciarMiniMapa(it, true);
}

// A atração ou espetáculo com o nome mais parecido (do mesmo parque, se o
// item o diz): "Let's Sing Christmas! 🎄" ↔ "Let’s Sing Christmas!".
// (também as pesquisas: o iPhone escreve "Let’s" e a fonte pode ter "Let's")
function nomeNorm(t) { return semAcento(t).replace(/[’'`´]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
function sugerirEntidade(it) {
  const alvo = nomeNorm(it.titulo);
  if (!alvo) return null;
  const pal = new Set(alvo.split(' ').filter((w) => w.length > 2));
  let melhor = null, nota = 0;
  for (const c of ['dlp', 'daw']) {
    if ((it.parque === 'dlp' || it.parque === 'daw') && c !== it.parque) continue;
    for (const x of LIVE[c] || []) {
      if (/^Reserved/i.test(x.name) || !['ATTRACTION', 'SHOW'].includes(x.entityType)) continue;
      const n = nomeNorm(x.name);
      if (n.length < 4) continue;
      let v;
      if (alvo.includes(n) || n.includes(alvo)) v = 1;
      else {
        const pn = n.split(' ').filter((w) => w.length > 2);
        v = pn.length ? pn.filter((w) => pal.has(w)).length / Math.max(pn.length, pal.size) : 0;
      }
      if (v > nota) { nota = v; melhor = { id: x.id, name: x.name, parque: c }; }
    }
  }
  return nota >= 0.5 ? melhor : null;
}
async function ligarEntidade(id, entId) {
  const e = ENT.get(entId);
  if (!e) return;
  const d = { entidade_id: entId, parque: e.parque };
  try {
    const r = await sbReq('PATCH', `plano?id=eq.${id}`, d, { Prefer: 'return=representation' });
    const k = PLANO.findIndex((x) => x.id === id);
    if (k >= 0) PLANO[k] = (r && r[0]) || Object.assign({}, PLANO[k], d);
    lsSet('dl_plano', PLANO);
    toast(`🔗 Ligado a ${e.name} ✓`);
    renderAtual(); verItem(id);
    // Os horários desse dia: o id é novo, busca-se já.
    carregarHoras().then((ok) => { if (ok && VER === id && !$('folha').hidden) verItem(id); renderAtual(); }, () => { });
  } catch (err) { toast('Não gravou: ' + err.message, 1); }
}

function editarItem(id, dia) {
  const it = id ? PLANO.find((x) => x.id === id)
    : { dia: dia || DIA || DIAS[0], hora: '', fuso: TZ, titulo: '', tipo: 'atracao', parque: '', entidade_id: '', nota: '', lembrar_min: null };
  if (!it) return;
  const lem = [[null, 'Sem lembrete'], [0, 'Na hora'], [5, '5 min antes'], [10, '10 min antes'], [15, '15 min antes'],
    [20, '20 min antes'], [30, '30 min antes'], [45, '45 min antes'], [60, '1 hora antes']];
  const pq = it.parque === 'dlp' || it.parque === 'daw' ? it.parque : '';
  abrirFolha(`<h3>${id ? 'Editar' : 'Novo item'}</h3>
    <div class="campo"><label>O quê</label><input id="f-titulo" value="${esc(it.titulo)}" placeholder="Ex.: Frozen Ever After"></div>
    <div class="linha2">
      <div class="campo"><label>Dia</label><select id="f-dia">${DIAS.map((d) => `<option value="${d}"${d === it.dia ? ' selected' : ''}>${diaCurto(d)}</option>`).join('')}</select></div>
      <div class="campo"><label>Hora</label><input id="f-hora" type="time" value="${esc(hhmm(it.hora))}"></div>
    </div>
    <label class="check"><input id="f-lisboa" type="checkbox"${it.fuso === 'Europe/Lisbon' ? ' checked' : ''}> Hora de Lisboa (antes de chegar a Paris)</label>
    <div class="linha2">
      <div class="campo"><label>Tipo</label><select id="f-tipo" onchange="pintarMiniMapa(true)">${Object.entries(TIPOS).map(([k, [ic, n]]) => `<option value="${k}"${k === it.tipo ? ' selected' : ''}>${ic} ${n}</option>`).join('')}</select></div>
      <div class="campo"><label>Onde</label><select id="f-parque" onchange="mudouOnde(this.value)">
        <option value="">—</option>${Object.entries(LOCAIS).map(([k, n]) => `<option value="${k}"${k === it.parque ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
    </div>
    <div class="campo" id="f-ent-c"${pq ? '' : ' hidden'}><label>Ligar a uma atração ou espetáculo (dá o estado ao vivo e os avisos)</label>
      <select id="f-ent" onchange="mudouEntidade(this)">${opcoesEntidade(pq || 'dlp', it.entidade_id)}</select></div>
    <div class="campo"><label>📍 Sítio no mapa</label><div id="f-mapa" class="mini-mapa"></div>
      <div class="f-mapa-tx"><small id="f-mapa-tx" class="mu"></small><button type="button" id="f-mapa-x" class="lnk" onclick="sitioLimpar()" hidden>Repor</button></div></div>
    <div class="campo"><label>Lembrete (notificação)</label><select id="f-lem">${lem.map(([v, n]) =>
      `<option value="${v ?? ''}"${(it.lembrar_min ?? null) === v ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="campo"><label>Nota</label><textarea id="f-nota" rows="3">${esc(it.nota || '')}</textarea></div>
    <div class="botoes">${id ? `<button type="button" class="btn-apagar" onclick="apagarItem(${id})">Apagar</button>` : ''}
      <button type="button" class="btn-sec" onclick="${id ? `verItem(${id})` : 'fecharFolha()'}">Cancelar</button>
      <button type="button" class="btn-pri" onclick="guardarItem(${id || 'null'})">Guardar</button></div>
    ${id && it.atualizado_por ? `<p class="mu pequeno">Última alteração: ${esc(it.atualizado_por)} · ${esc(quandoTxt(it.atualizado_em))}</p>` : ''}`);
  iniciarMiniMapa(it);
}
async function guardarItem(id) {
  const titulo = $('f-titulo').value.trim();
  if (!titulo) { toast('Falta o "O quê".', 1); return; }
  const parque = $('f-parque').value || null;
  const lem = $('f-lem').value;
  const d = {
    titulo, dia: $('f-dia').value, hora: $('f-hora').value || null,
    fuso: $('f-lisboa').checked ? 'Europe/Lisbon' : 'Europe/Paris',
    tipo: $('f-tipo').value, parque,
    entidade_id: (parque === 'dlp' || parque === 'daw') ? ($('f-ent').value || null) : null,
    lembrar_min: lem === '' ? null : Number(lem), nota: $('f-nota').value.trim() || null,
    lat: FM && FM.custom ? FM.custom[0] : null, lng: FM && FM.custom ? FM.custom[1] : null,
  };
  // Um "não fizemos" que muda de dia ou de hora volta ao plano.
  const antes = id ? PLANO.find((x) => x.id === id) : null;
  if (antes && antes.nao_feito && (d.dia !== antes.dia || (d.hora || '') !== hhmm(antes.hora))) d.nao_feito = false;
  try {
    if (id) {
      const r = await sbReq('PATCH', `plano?id=eq.${id}`, d, { Prefer: 'return=representation' });
      const i = PLANO.findIndex((x) => x.id === id);
      if (i >= 0 && r && r[0]) PLANO[i] = r[0];
    } else {
      const r = await sbReq('POST', 'plano', d, { Prefer: 'return=representation' });
      PLANO.push(r[0]);
    }
    ordenarPlano(); lsSet('dl_plano', PLANO);
    DIA = d.dia; renderAtual(); toast('Guardado ✓');
    if (id) verItem(id); else fecharFolha();
    if (d.entidade_id) carregarHoras().then((ok) => { if (ok) redesenhar(); }, () => { });
  } catch (e) { toast('Não gravou: ' + e.message, 1); }
}
async function apagarItem(id) {
  if (!confirm('Apagar este item do plano?')) return;
  try {
    await sbReq('DELETE', `plano?id=eq.${id}`, undefined, { Prefer: 'return=minimal' });
    PLANO = PLANO.filter((x) => x.id !== id); lsSet('dl_plano', PLANO);
    fecharFolha(); renderAtual();
  } catch (e) { toast('Não apagou: ' + e.message, 1); }
}

// "Não fizemos": o porquê (fica na nota) e o que fazer — a IA procura onde o
// voltar a encaixar (numa atração ou espetáculo, o "Onde encaixar?" nos dias
// que faltam; no resto, a folha "Rever o plano" já com o pedido escrito), ou
// descarta-se: fica riscado no plano, com a nota. Grava-se `nao_feito` (e
// deixa de contar como feito) só quando se escolhe uma das duas.
const encaixavel = (it, e) => !!e && (e.entityType === 'ATTRACTION' || e.entityType === 'SHOW') && it.tipo !== 'reserva';
function abrirNaoFeito(id) {
  const it = PLANO.find((x) => x.id === id);
  if (!it) return;
  const ja = !!it.nao_feito;
  const e = it.entidade_id ? ENT.get(it.entidade_id) : null;
  const enc = encaixavel(it, e);
  const ia = encDisponivel();
  abrirFolha(`<div class="ia-cab"><h3>${ja ? '✗ Não fizemos' : 'Não fizeram?'}</h3><button type="button" class="btn-x" aria-label="Fechar" onclick="fecharFolha()">✕</button></div>
    <p class="nf-tit"><b>${esc(it.titulo)}</b><small>${esc(diaCurto(it.dia))}${it.hora ? ' · ' + h0(hhmm(it.hora)) : ''}</small></p>
    <div class="campo"><label>${ja ? 'Nota' : 'Porquê? (opcional, fica na nota)'}</label>
      <textarea id="nf-nota" rows="2" maxlength="300" placeholder="Ex.: fila de 90 min; ela adormeceu…">${ja ? esc(it.nota || '') : ''}</textarea></div>
    <div class="nf-ops">
      ${ia ? `<button type="button" id="nf-ia" class="nf-op ia" onclick="naoFeitoIA(${id})"${enc && ENC.a_pedir ? ' disabled' : ''}>
        <b>✨ Encaixar noutra altura</b><small>${enc ? 'A IA procura dia e hora nos dias que faltam: o plano, as filas habituais e a chuva.'
          : 'Abre a IA já com o pedido escrito: só corre quando pedires.'}</small></button>` : ''}
      ${ja ? `<button type="button" class="nf-op" onclick="naoFeitoGuardar(${id})"><b>💾 Guardar a nota</b><small>Continua riscado no plano.</small></button>
        <button type="button" class="nf-op" onclick="marcarFeito(${id}, true, true)"><b>✓ Afinal fizemos</b><small>Volta a contar como feito.</small></button>`
      : `<button type="button" class="nf-op" onclick="naoFeitoGuardar(${id})"><b>🗑️ Descartar</b><small>Sai do plano: fica riscado, com a nota, para se saber.</small></button>`}
    </div>
    ${enc ? `<div id="enc-res" data-id="${esc(it.entidade_id)}" data-item="${id}">${encHtml(it.entidade_id, id)}</div>` : ''}
    <div class="botoes"><button type="button" class="btn-sec" onclick="verItem(${id})">‹ Voltar</button></div>`);
}
// A nota: na primeira vez, o porquê à frente da que já lá estava.
function notaNaoFeito(it) {
  const t = ($('nf-nota')?.value || '').trim();
  if (it.nao_feito) return t || null;
  return t ? (it.nota ? `${t} · ${it.nota}` : t) : (it.nota || null);
}
async function gravarNaoFeito(id) {
  const it = PLANO.find((x) => x.id === id);
  if (!it) return false;
  const d = { nao_feito: true, feito: false, feito_em: null, nota: notaNaoFeito(it) };
  try {
    await sbReq('PATCH', `plano?id=eq.${id}`, d, { Prefer: 'return=minimal' });
    Object.assign(it, d); lsSet('dl_plano', PLANO); renderAtual();
    return true;
  } catch (e) { toast('Não gravou: ' + (e instanceof TypeError ? 'sem rede' : e.message), 1); return false; }
}
async function naoFeitoGuardar(id) {
  const ja = !!PLANO.find((x) => x.id === id)?.nao_feito;
  if (!(await gravarNaoFeito(id))) return;
  toast(ja ? 'Nota guardada ✓' : 'Descartado: fica riscado no plano ✓');
  fecharFolha();
}
async function naoFeitoIA(id) {
  const it = PLANO.find((x) => x.id === id);
  if (!it) return;
  const porque = ($('nf-nota')?.value || '').trim();
  const e = it.entidade_id ? ENT.get(it.entidade_id) : null;
  if (encaixavel(it, e) && ENC.a_pedir) { toast('A IA ainda está a responder ao pedido anterior.'); return; }
  if (!(await gravarNaoFeito(id))) return;
  if (encaixavel(it, e)) abrirNaoFeito(id);     // já como "não fizemos" (a nota, "afinal fizemos")
  const quando = `${diaCurto(it.dia).toLowerCase()}${it.hora ? ' às ' + h0(hhmm(it.hora)) : ''}`;
  if (encaixavel(it, e)) {
    encPedir(e.id, id, `Não chegámos a fazer isto (estava no plano ${quando}${porque ? '; ' + porque : ''}). Queremos voltar a encaixá-lo.`);
    return;
  }
  const hoje = agoraEm(TZ).data;
  const dia = DIAS.find((d) => d >= hoje);
  if (!dia) return;
  abrirIA({ dia, atalho: 'livre',
    txt: `Não chegámos a fazer «${it.titulo}» (estava ${quando}${porque ? '; ' + porque : ''}). Dá para o encaixar ${dia === it.dia ? 'mais logo' : 'hoje'}?` });
}

/* ── ASSISTENTE IA (disney-ia) ───────────────────────────────────────────
   Diz-se o que se passa ("vou agora ao…", "estamos atrasados") ou o que se
   quer fazer, e a Edge Function disney-ia propõe AJUSTES ao plano do dia
   (com o plano, o ao vivo, os horários e a chuva). Nada muda sozinho: cada
   proposta aceita-se ou ignora-se aqui, e só então se grava no plano.
   O motor (Gemini Flash ou Claude Haiku) escolhe-se aqui ou em Mais; o gasto
   fica no registo central (AI-API-Control). */
const IA_MOTORES = { gemini: 'Gemini Flash', claude: 'Claude Haiku' };
const IA_ATALHOS = {
  agora: ['📍', 'Vou agora ao…', 'Vou agora ao '],
  atrasados: ['⏰', 'Estamos atrasados', 'Estamos atrasados uns 30 minutos.'],
  chuva: ['🌧️', 'Está a chover', 'Está a chover. '],
  sesta: ['😴', 'Ela adormeceu', 'Ela adormeceu no carrinho. '],
};
const IA_ACOES = { mover: ['🕐', 'Mudar a hora'], remover: ['🗑️', 'Tirar'], trocar: ['🔁', 'Trocar'], adicionar: ['➕', 'Acrescentar'] };
let IA_MOTOR = lsGet('dl_ia_motor', 'gemini');
let IA_ULTIMO = lsGet('dl_ia_ultimo', null);   // { modelo, custo_eur, ms, at }
const IA = { dia: null, atalho: 'livre', txt: '', a_pedir: false, res: null, estado: {} };

function iaMotor(m) {
  if (!IA_MOTORES[m]) return;
  IA_MOTOR = m; lsSet('dl_ia_motor', m);
  document.querySelectorAll('.seg.ia-motor button').forEach((b) => b.classList.toggle('on', b.dataset.m === m));
}
const segMotor = () => `<div class="seg ia-motor">${Object.entries(IA_MOTORES).map(([k, n]) =>
  `<button type="button" data-m="${k}" class="${IA_MOTOR === k ? 'on' : ''}" onclick="iaMotor('${k}')">${n}</button>`).join('')}</div>`;
const custoTxt = (c) => (c == null ? '' : c < 0.01 ? `${(c * 100).toFixed(2).replace('.', ',')} cêntimos` : `${c.toFixed(3).replace('.', ',')} €`);

function abrirIA(sug) {
  if (sug) {
    IA.dia = sug.dia; IA.txt = sug.txt; IA.atalho = sug.atalho; IA.res = null; IA.estado = {};
  }
  IA.doAviso = !!sug;
  // O dia é o que está aberto no Plano; as propostas por decidir de outro dia
  // ficam até se decidirem (ou se escolher outro dia aqui).
  const alvo = sug ? sug.dia : TAB === 'dia' && DIA ? DIA : (IA.dia || diaPorDefeito());
  const pendentes = IA.res && (IA.res.propostas || []).some((_, i) => !IA.estado[i]);
  if (IA.dia !== alvo && !pendentes && !IA.a_pedir) { IA.dia = alvo; IA.res = null; IA.estado = {}; }
  abrirFolha(`<div class="ia-cab"><h3>✨ Rever o plano</h3><button type="button" class="btn-x" aria-label="Fechar" onclick="fecharFolha()">✕</button></div>
    <p class="mu pequeno">${IA.doAviso ? 'Preenchido a partir do aviso: muda o que quiseres. A IA só corre (e só gasta) quando carregares em <b>Pedir propostas</b>.'
      : 'Diz o que se passa ou o que querem fazer. A IA propõe mudanças ao plano do dia; só muda o que aceitares.'}</p>
    <div class="chips dias ia-dias">${DIAS.map((d) => `<button type="button" class="chip${d === IA.dia ? ' on' : ''}${d === agoraEm(TZ).data ? ' hoje' : ''}" onclick="iaDia('${d}')">${diaCurto(d)}</button>`).join('')}</div>
    <div class="chips ia-atalhos">${Object.entries(IA_ATALHOS).map(([k, [ic, n]]) =>
      `<button type="button" class="chip${IA.atalho === k ? ' on' : ''}" data-a="${k}" onclick="iaAtalho('${k}')">${ic} ${n}</button>`).join('')}</div>
    <textarea id="ia-txt" rows="3" maxlength="1500" placeholder="Ex.: Estava a pensar ver o desfile e ir à Frozen depois do almoço. (No teclado do iPhone, o 🎤 dita.)" oninput="IA.txt=this.value;if(!this.value.trim())iaAtalho('livre',1)">${esc(IA.txt)}</textarea>
    ${segMotor()}
    <div class="botoes"><button type="button" id="ia-pedir" class="btn-pri ia-pedir" onclick="iaPedir()"${IA.a_pedir ? ' disabled' : ''}>${IA.a_pedir ? '<i class="ia-roda"></i> A pensar…' : '✨ Pedir propostas'}</button></div>
    <div id="ia-res">${iaResultadoHtml()}</div>`);
}
function iaDia(d) {
  if (d === IA.dia) return;
  IA.dia = d; IA.res = null; IA.estado = {};
  abrirIA();
}
// Um aviso da vigia que pede para rever o plano (atração parada ou em obras,
// espetáculo mudado, chuva, horário) traz a SUGESTÃO: um botão que abre a
// folha já preenchida. Nunca chama a IA sozinho: só com "Pedir propostas".
const dataEmParis = (iso) => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso)); } catch (e) { return ''; } };
function iaDoAviso(a) {
  if (!a || !['atracao', 'espetaculo', 'chuva', 'horario'].includes(a.tipo)) return null;
  // O dia: o do aviso; o horário e as obras dizem o dia da semana no texto.
  let dia = dataEmParis(a.criado_em);
  if (a.tipo === 'horario' || a.titulo.startsWith('🚧')) {
    const t = String(a.corpo || '').toLowerCase();
    dia = DIAS.find((d) => t.includes(SEMANA[dUTC(d).getUTCDay()])) || dia;
  }
  if (!DIAS.includes(dia) || dia < agoraEm(TZ).data) return null;
  const tit = a.titulo.replace(/^[^\p{L}\d]+/u, '').trim();
  const corpo = String(a.corpo || '').replace(/\s*Aviso quando voltar\.?/, '').replace(/\s+/g, ' ').trim();
  const fim = a.titulo.startsWith('✅') ? 'Ainda dá para a encaixar hoje?' : 'Como ajustamos o plano?';
  return { dia, txt: `Aviso: ${tit}. ${corpo} ${fim}`.slice(0, 1500), atalho: a.tipo === 'chuva' ? 'chuva' : 'livre' };
}
function iaDeAviso(id) {
  if (IA.a_pedir) { toast('A IA ainda está a responder ao pedido anterior.'); return; }
  const s = iaDoAviso(AVISOS.find((a) => a.id === id));
  if (s) abrirIA(s);
}
function iaAtalho(k, soMarcar) {
  IA.atalho = k;
  document.querySelectorAll('.ia-atalhos .chip').forEach((b) => b.classList.toggle('on', b.dataset.a === k));
  if (soMarcar || !IA_ATALHOS[k]) return;
  const t = $('ia-txt');
  t.value = IA.txt = IA_ATALHOS[k][2];
  t.focus();
  t.setSelectionRange(t.value.length, t.value.length);
}

// O que vai no pedido: o texto, o dia, onde estão (se o telemóvel já deixou
// e é hoje), os sítios no mapa dos itens e das atrações (os do mapa da app)
// e a lista das atrações próprias para ela.
async function iaPosicao(dia) {
  if (dia !== agoraEm(TZ).data) return null;
  if (GEO.pos) return GEO.pos;
  if (agPerto()) return AG.pos;
  try {
    const st = await navigator.permissions?.query({ name: 'geolocation' });
    if (!st || st.state !== 'granted') return null;
    return await new Promise((ok) => navigator.geolocation.getCurrentPosition(
      (p) => ok([p.coords.latitude, p.coords.longitude]), () => ok(null), { enableHighAccuracy: true, timeout: 5000, maximumAge: 120000 }));
  } catch (e) { return null; }
}
const noResort = (p) => p && p[0] >= 48 && p[0] <= 49.5 && p[1] >= 2 && p[1] <= 3.5;
const p5 = (p) => [+(+p[0]).toFixed(5), +(+p[1]).toFixed(5)];
async function iaBase(dias, diaPos) {
  await carregarLocais();
  const sitios = {};
  for (const it of PLANO.filter((i) => dias.includes(i.dia))) { const p = posDe(it); if (p && noResort(p.p)) sitios[it.id] = p5(p.p); }
  const locs = {};
  for (const [k, v] of Object.entries(LOCS.m).slice(0, 560)) if (noResort(v)) locs[k] = p5(v);
  for (const [k, v] of Object.entries(SITIOS)) locs[k] = [v[0], v[1]];
  const pos = await iaPosicao(diaPos);
  return { posicao: noResort(pos) ? p5(pos) : null, sitios, locs, crianca: CRIANCA, frozen: [...FROZEN], princesas: [...PRINCESAS] };
}
async function iaCorpo(pedido) {
  return { modo: 'rever', motor: IA_MOTOR, dia: IA.dia, pedido, atalho: IA.atalho, ...(await iaBase([IA.dia], IA.dia)) };
}
async function iaPedir() {
  const t = $('ia-txt');
  const pedido = (t ? t.value : IA.txt).trim();
  if (!pedido) { toast('Escreve (ou dita) o que se passa.', 1); t?.focus(); return; }
  if (IA.a_pedir) return;
  IA.txt = pedido; IA.a_pedir = true; IA.res = null; IA.estado = {};
  t?.blur();
  const b = $('ia-pedir');
  if (b) { b.disabled = true; b.innerHTML = '<i class="ia-roda"></i> A pensar…'; }
  const res = $('ia-res');
  if (res) res.innerHTML = `<p class="mu pequeno ia-espera">A ver o plano, as filas e a chuva com o ${esc(IA_MOTORES[IA_MOTOR])}… (5–15 s)</p>`;
  try {
    const corpo = await iaCorpo(pedido);
    const r = await sbFetch(FN_IA, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY }, body: JSON.stringify(corpo) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status === 404 ? 'a função disney-ia ainda não está publicada' : (d.error || 'HTTP ' + r.status));
    IA.res = Object.assign(d, { dia: corpo.dia });
    IA_ULTIMO = { modelo: d.modelo, custo_eur: d.custo_eur, ms: d.ms, at: Date.now() };
    lsSet('dl_ia_ultimo', IA_ULTIMO);
  } catch (e) {
    IA.res = { erro: e instanceof TypeError ? 'Sem rede. Tenta outra vez quando houver.' : e.message };
  } finally {
    IA.a_pedir = false;
  }
  if (!$('folha').hidden && $('ia-res')) {
    const bb = $('ia-pedir');
    if (bb) { bb.disabled = false; bb.textContent = '✨ Pedir outra vez'; }
    $('ia-res').innerHTML = iaResultadoHtml();
    $('ia-res').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if (IA.res && !IA.res.erro) {
    toast('✨ A IA já respondeu: toca em ✨ IA para ver.');
  }
}

function iaPropostaHtml(p, i) {
  const [ic, nome] = IA_ACOES[p.acao] || ['•', p.acao];
  const st = IA.estado[i];
  const a = p.antes;
  const hAntes = a && a.hora ? h0(a.hora) : '';
  let corpo = '';
  if (p.acao === 'mover') corpo = `<b>${esc(a.titulo)}</b><span class="ia-horas">${hAntes || '—'} → <b>${h0(p.hora)}</b></span>`;
  else if (p.acao === 'remover') corpo = `<s>${esc(a.titulo)}</s>${hAntes ? `<span class="ia-horas">${hAntes}</span>` : ''}`;
  else if (p.acao === 'trocar') corpo = `<s>${esc(a.titulo)}</s> → <b>${esc(p.titulo)}</b>${p.hora ? `<span class="ia-horas">${hAntes || '—'} → <b>${h0(p.hora)}</b></span>` : hAntes ? `<span class="ia-horas">${hAntes}</span>` : ''}`;
  else corpo = `<b>${esc(p.titulo)}</b><span class="ia-horas"><b>${h0(p.hora)}</b>${p.parque && LOCAIS[p.parque] ? ' · ' + esc(LOCAIS[p.parque]) : ''}</span>`;
  const fav = p.entidade_id ? favDe(p.entidade_id) : '';
  const bts = st === 'ok' ? '<span class="ia-st ok">✓ Feito</span>'
    : st === 'nao' ? '<span class="ia-st">Ignorada</span>'
    : st === 'a' ? '<span class="ia-st">A gravar…</span>'
    : `<button type="button" class="btn-sec" onclick="iaIgnorar(${i})">Ignorar</button><button type="button" class="btn-pri" onclick="iaAceitar(${i})">Aceitar</button>`;
  return `<div class="ia-prop${st ? ' ' + st : ''}" id="ia-p${i}">
    <div class="ia-prop-tit"><span class="ia-ic">${ic}</span><small>${nome}</small></div>
    <div class="ia-prop-corpo">${corpo}${fav ? ` <span class="fav">${fav}</span>` : ''}</div>
    ${p.motivo ? `<p class="ia-motivo">${esc(p.motivo)}</p>` : ''}
    <div class="ia-prop-bts">${bts}</div></div>`;
}
// Como fica o dia com as propostas por decidir (só a ver, nada se grava):
// a lista do que vem, por ordem, e em cada linha o que muda. Hoje, só daqui
// para a frente (e o que a IA mexeu).
function iaComoFicaHtml(r) {
  const ps = r.propostas || [];
  const a = agoraEm(TZ), hoje = r.dia === a.data;
  const L0 = PLANO.filter((i) => i.dia === r.dia).map((it) => ({ it, hora: hhmm(it.hora), titulo: it.titulo, tipo: it.tipo, fuso: it.fuso, m: '' }));
  ps.forEach((p, i) => {
    if (IA.estado[i] === 'nao' || IA.estado[i] === 'ok') return;   // ignorada, ou já está no plano
    if (p.acao === 'adicionar') { L0.push({ it: null, hora: p.hora, titulo: p.titulo, tipo: p.tipo || 'outro', fuso: TZ, m: 'novo' }); return; }
    const l = L0.find((x) => x.it && x.it.id === p.item_id);
    if (!l) return;
    if (p.acao === 'remover') { l.m = 'sai'; return; }
    if (p.hora && p.hora !== l.hora) { l.antes = l.hora; l.hora = p.hora; l.m = 'hora'; }
    if (p.acao === 'trocar' && p.titulo && p.titulo !== l.titulo) { l.era = l.titulo; l.titulo = p.titulo; l.tipo = p.tipo || l.tipo; l.m = 'troca'; }
  });
  const minL = (l) => (l.hora ? hm2min(l.hora) + (l.fuso === 'Europe/Lisbon' ? 60 : 0) : 9999);
  const ver = L0.filter((l) => l.m || (!(l.it && l.it.nao_feito) && (!hoje || !l.it || ePorFazer(l.it, a) || !l.hora)))
    .sort((x, y) => minL(x) - minL(y));
  if (!ver.length) return '';
  return `<div class="cf"><div class="cf-tit">${hoje ? 'O resto do dia fica assim' : `${esc(diaCurto(r.dia))} fica assim`}</div>` + ver.map((l) => {
    const ic = (TIPOS[l.tipo] || TIPOS.outro)[0];
    const tag = { novo: '<em class="cf-tag novo">novo</em>', sai: '<em class="cf-tag sai">sai</em>',
      hora: `<em class="cf-tag hora">era ${h0(l.antes || '—')}</em>`, troca: `<em class="cf-tag hora">em vez de ${esc(l.era)}</em>` }[l.m] || '';
    return `<div class="cf-l${l.m ? ' cf-' + l.m : ''}"><span class="cf-h">${l.hora ? h0(l.hora) : '—'}</span>`
      + `<span class="cf-t">${ic} ${esc(l.titulo)}${l.m === 'troca' && l.antes ? ` <em class="cf-tag hora">era ${h0(l.antes)}</em>` : ''}</span>${tag}</div>`;
  }).join('') + '</div>';
}
function iaResultadoHtml() {
  const r = IA.res;
  if (!r) return '';
  if (r.erro) return `<div class="ia-erro">⚠️ ${esc(r.erro)}</div>`;
  let h = r.resumo ? `<div class="ia-resumo">${esc(r.resumo)}</div>` : '';
  if (r.avisos && r.avisos.length) h += `<ul class="ia-avisos">${r.avisos.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>`;
  const ps = r.propostas || [];
  const porDecidir = ps.filter((_, i) => !IA.estado[i]).length;
  const aceites = ps.filter((_, i) => IA.estado[i] === 'ok').length;
  if (!ps.length) h += '<p class="mu pequeno">A IA acha que o plano está bem assim: não há nada a mudar.</p>';
  else if (porDecidir) {
    // O dia como fica, e UM botão. As mudanças uma a uma ficam por baixo, fechadas.
    h += iaComoFicaHtml(r);
    h += `<div class="botoes cf-bts"><button type="button" class="btn-sec" onclick="fecharFolha()">Deixar como está</button>`
      + `<button type="button" class="btn-pri" onclick="iaAceitarTodas(true)">✓ Usar este plano</button></div>`;
    h += `<details class="ia-uma"><summary>Escolher só algumas mudanças (${porDecidir})</summary>${ps.map(iaPropostaHtml).join('')}</details>`;
  } else {
    h += `<div class="cf-ok">${aceites ? `✓ Plano atualizado (${aceites} mudança${aceites > 1 ? 's' : ''}).` : 'Nada mudou no plano.'}</div>`
      + `<div class="botoes"><button type="button" class="btn-pri" onclick="fecharFolha()">Fechar</button></div>`;
  }
  const info = [r.modelo, custoTxt(r.custo_eur), r.ms ? (r.ms / 1000).toFixed(1).replace('.', ',') + ' s' : '']
    .filter(Boolean).join(' · ');
  return h + `<p class="rodape">${esc(info)}</p>`;
}
function iaRepintar() { if (!$('folha').hidden && $('ia-res')) $('ia-res').innerHTML = iaResultadoHtml(); }
function iaIgnorar(i) { IA.estado[i] = 'nao'; iaRepintar(); }

// Grava uma proposta no plano. A hora de fim, se havia, anda com a hora.
function somarMin(hm, d) {
  const m = Math.min(23 * 60 + 59, Math.max(0, hm2min(hm) + d));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
async function iaGravar(p) {
  const it = p.item_id != null ? PLANO.find((x) => x.id === p.item_id) : null;
  if (p.acao !== 'adicionar' && !it) throw new Error('esse item já não está no plano');
  const nota = p.motivo ? '✨ ' + p.motivo : null;
  if (p.acao === 'remover') {
    await sbReq('DELETE', `plano?id=eq.${it.id}`, undefined, { Prefer: 'return=minimal' });
    PLANO = PLANO.filter((x) => x.id !== it.id);
    return;
  }
  let r;
  if (p.acao === 'adicionar') {
    r = await sbReq('POST', 'plano', {
      dia: IA.res.dia, hora: p.hora, fuso: 'Europe/Paris', titulo: p.titulo, tipo: p.tipo || 'outro',
      parque: p.parque || null, entidade_id: p.entidade_id || null, nota,
    }, { Prefer: 'return=representation' });
    if (r && r[0]) PLANO.push(r[0]);
  } else {
    const d = {};
    if (p.hora) {
      d.hora = p.hora;
      if (it.fim && it.hora) d.fim = somarMin(hhmm(it.fim), hm2min(p.hora) - hm2min(it.hora));
      if (it.nao_feito) d.nao_feito = false;      // um "não fizemos" que volta ao plano
    }
    if (p.acao === 'trocar') {
      Object.assign(d, { titulo: p.titulo, tipo: p.tipo || it.tipo, parque: p.parque || it.parque, entidade_id: p.entidade_id || null });
      if (p.titulo !== it.titulo) Object.assign(d, { nota, lat: null, lng: null, fim: null });
    }
    r = await sbReq('PATCH', `plano?id=eq.${it.id}`, d, { Prefer: 'return=representation' });
    const k = PLANO.findIndex((x) => x.id === it.id);
    if (k >= 0 && r && r[0]) PLANO[k] = r[0];
  }
}
async function iaAceitar(i, emLote) {
  const p = IA.res && IA.res.propostas && IA.res.propostas[i];
  if (!p || IA.estado[i]) return true;
  IA.estado[i] = 'a'; iaRepintar();
  try {
    await iaGravar(p);
    IA.estado[i] = 'ok';
    ordenarPlano(); lsSet('dl_plano', PLANO);
    if (!emLote) { DIA = IA.res.dia; renderAtual(); }
    return true;
  } catch (e) {
    delete IA.estado[i];
    toast('Não gravou: ' + (e instanceof TypeError ? 'sem rede' : e.message), 1);
    return false;
  } finally { iaRepintar(); }
}
async function iaAceitarTodas(fechar) {
  const ps = (IA.res && IA.res.propostas) || [];
  let n = 0, falhou = false;
  for (let i = 0; i < ps.length; i++) {
    if (IA.estado[i]) continue;
    if (!(await iaAceitar(i, true))) { falhou = true; break; }
    n++;
  }
  DIA = IA.res.dia; renderAtual();
  if (n) toast(`✓ Plano atualizado (${n} mudança${n > 1 ? 's' : ''})`);
  if (fechar && !falhou) fecharFolha();      // e vê-se logo o plano como ficou
}

/* ── ONDE ENCAIXAR (IA) ──────────────────────────────────────────────────
   Na folha de uma atração ou espetáculo: "✨ Onde encaixar?" pede à
   disney-ia (modo encaixar) até 3 opções de dia + hora nos dias que faltam,
   com o plano, os horários dela, as filas habituais e a chuva. Só corre no
   toque; "＋ Pôr aqui" junta-a ao plano (e muda os minutos que a opção
   disser noutros itens desse dia). */
// item: o "não fizemos" a voltar a encaixar (então "Passar para aqui" muda-o
// de dia e hora, em vez de juntar outro); pedido: o que vai para a IA.
const ENC = { id: null, item: null, a_pedir: false, res: null, estado: {} };
const encDisponivel = () => DIAS.some((d) => d >= agoraEm(TZ).data);
async function encPedir(id, item, pedido) {
  const e = ENT.get(id);
  if (!e || ENC.a_pedir) return;
  Object.assign(ENC, { id, item: item || null, a_pedir: true, res: null, estado: {} });
  encRepintar();
  try {
    const hoje = agoraEm(TZ).data;
    const corpo = {
      modo: 'encaixar', motor: IA_MOTOR,
      entidade: { id, nome: e.name, tipo: e.entityType === 'SHOW' ? 'espetaculo' : 'atracao', parque: e.parque },
      ...(pedido ? { pedido: pedido.slice(0, 1500) } : {}),
      ...(await iaBase(DIAS.filter((d) => d >= hoje), hoje)),
    };
    const r = await sbFetch(FN_IA, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY }, body: JSON.stringify(corpo) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status === 404 ? 'a função disney-ia ainda não está publicada' : (d.error || 'HTTP ' + r.status));
    if (ENC.id === id) ENC.res = d;
    IA_ULTIMO = { modelo: d.modelo, custo_eur: d.custo_eur, ms: d.ms, at: Date.now() };
    lsSet('dl_ia_ultimo', IA_ULTIMO);
  } catch (err) {
    if (ENC.id === id) ENC.res = { erro: err instanceof TypeError ? 'Sem rede. Tenta outra vez quando houver.' : err.message };
  } finally {
    if (ENC.id === id) ENC.a_pedir = false;
  }
  if (!encRepintar() && ENC.res && !ENC.res.erro) {
    toast(ENC.item ? '✨ A IA já sabe onde encaixar: abre o item e toca em ✨ Voltar a encaixar.' : '✨ A IA já sabe onde encaixar: abre a atração outra vez.');
  }
}
function encHtml(id, item) {
  if (ENC.id !== id || (ENC.item || null) !== (item || null)) return '';
  if (ENC.a_pedir) return `<p class="mu pequeno ia-espera"><i class="ia-roda"></i> A ver os dias que faltam, as filas habituais e a chuva com o ${esc(IA_MOTORES[IA_MOTOR])}… (5–15 s)</p>`;
  const r = ENC.res;
  if (!r) return '';
  if (r.erro) return `<div class="ia-erro">⚠️ ${esc(r.erro)}</div>`;
  let h = r.resumo ? `<div class="ia-resumo">${esc(r.resumo)}</div>` : '';
  if (r.avisos && r.avisos.length) h += `<ul class="ia-avisos">${r.avisos.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>`;
  const ops = r.opcoes || [];
  if (!ops.length) h += '<p class="mu pequeno">A IA não encontrou onde encaixar. Escolhe tu o dia e a hora em baixo.</p>';
  const posta = ops.some((_, i) => ENC.estado[i] === 'ok');
  h += ops.map((o, i) => {
    const st = ENC.estado[i];
    const bt = st === 'ok' ? '<span class="ia-st ok">✓ No plano</span>' : st === 'a' ? '<span class="ia-st">A gravar…</span>'
      : posta ? '' : `<button type="button" class="btn-pri" onclick="encPor(${i})">${ENC.item ? '↪ Passar para aqui' : '＋ Pôr aqui'}</button>`;
    const aj = (o.ajustes || []).map((a) => `<li>🕐 ${esc(a.antes.titulo)}: ${a.antes.hora ? h0(a.antes.hora) : '—'} → <b>${h0(a.hora)}</b></li>`).join('');
    return `<div class="ia-prop enc-op${st ? ' ' + st : ''}">
      <div class="ia-prop-corpo"><b>${esc(diaCurto(o.dia))} · ${h0(o.hora)}</b></div>
      ${o.motivo ? `<p class="ia-motivo">${esc(o.motivo)}</p>` : ''}
      ${aj ? `<ul class="enc-aj">${aj}</ul>` : ''}
      <div class="ia-prop-bts">${bt}</div></div>`;
  }).join('');
  const info = [r.modelo, custoTxt(r.custo_eur), r.ms ? (r.ms / 1000).toFixed(1).replace('.', ',') + ' s' : ''].filter(Boolean).join(' · ');
  return h + (info ? `<p class="rodape">${esc(info)}</p>` : '');
}
// Repinta as opções se a folha desta atração estiver aberta; diz se estava.
function encRepintar() {
  const el = $('enc-res'), b = $('enc-pedir'), nb = $('nf-ia');
  if ($('folha').hidden || !el || el.dataset.id !== ENC.id || (Number(el.dataset.item) || null) !== (ENC.item || null)) return false;
  el.innerHTML = encHtml(ENC.id, ENC.item);
  if (b) { b.disabled = ENC.a_pedir; b.textContent = ENC.res && !ENC.a_pedir ? '✨ Pedir outra vez' : '✨ Onde encaixar?'; }
  if (nb) nb.disabled = ENC.a_pedir;
  return true;
}
async function encPor(i) {
  const r = ENC.res, o = r && r.opcoes && r.opcoes[i], ent = r && r.entidade;
  if (!o || !ent || ENC.estado[i]) return;
  ENC.estado[i] = 'a'; encRepintar();
  try {
    for (const a of o.ajustes || []) {
      const it = PLANO.find((x) => x.id === a.item_id);
      if (!it || !ePorFazer(it)) continue;
      const d = { hora: a.hora };
      if (it.fim && it.hora) d.fim = somarMin(hhmm(it.fim), hm2min(a.hora) - hm2min(it.hora));
      const rr = await sbReq('PATCH', `plano?id=eq.${it.id}`, d, { Prefer: 'return=representation' });
      const k = PLANO.findIndex((x) => x.id === it.id);
      if (k >= 0) PLANO[k] = (rr && rr[0]) || Object.assign({}, it, d);
    }
    const nota = o.motivo ? '✨ ' + o.motivo : null;
    const velho = ENC.item ? PLANO.find((x) => x.id === ENC.item) : null;
    if (ENC.item && !velho) throw new Error('esse item já não está no plano');
    if (velho) {
      // O "não fizemos" muda de dia e hora e volta a estar por fazer.
      const d = { dia: o.dia, hora: o.hora, fim: null, fuso: TZ, feito: false, feito_em: null, nao_feito: false, nota: nota || velho.nota };
      const rr = await sbReq('PATCH', `plano?id=eq.${velho.id}`, d, { Prefer: 'return=representation' });
      const k = PLANO.findIndex((x) => x.id === velho.id);
      if (k >= 0) PLANO[k] = (rr && rr[0]) || Object.assign({}, velho, d);
    } else {
      const novo = await sbReq('POST', 'plano', { dia: o.dia, hora: o.hora, fuso: TZ, titulo: ent.nome, tipo: ent.tipo,
        parque: ent.parque, entidade_id: ent.id, nota }, { Prefer: 'return=representation' });
      if (novo && novo[0]) PLANO.push(novo[0]);
    }
    ENC.estado[i] = 'ok';
    ordenarPlano(); lsSet('dl_plano', PLANO);
    toast(`✓ ${ent.nome} · ${diaCurto(o.dia)} às ${h0(o.hora)}`);
    renderAtual();
  } catch (err) {
    delete ENC.estado[i];
    toast('Não gravou: ' + (err instanceof TypeError ? 'sem rede' : err.message), 1);
  }
  encRepintar();
}

/* ── NOTIFICAÇÕES PUSH ───────────────────────────────────────────────────
   Por aparelho: o browser pede autorização, subscreve com a chave pública
   da Edge Function `disney-vigia` e a subscrição fica na BD
   (`push_registar`). Quem envia é a vigia, por isso nada depende de a app
   estar aberta. No iPhone só funciona com a app no ecrã principal. */
const pushSuportado = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
// (só uma pista para o toast das marcações: a autorização dada neste telemóvel)
const pushLigado = () => pushSuportado() && Notification.permission === 'granted';
function pushIOSsemInstalar() {
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent);
  const inst = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
  return ios && !inst;
}
async function pushSubAtual() {
  try { const reg = await navigator.serviceWorker.ready; return await reg.pushManager.getSubscription(); } catch (e) { return null; }
}
function b64UrlBytes(s) {
  const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
// Há um cartão das notificações no Avisos e outro no Mais: pinta o que está à vista.
const pushBox = () => document.querySelector('.sec.on #cfg-push');
async function pushPintar() {
  const box = pushBox();
  if (!box) return;
  const linha = (estado, ctl, extra) => `<div class="push-l"><span class="push-ic">🔔</span><span class="push-tx"><b>Notificações</b><small>${estado}</small></span>${ctl}</div>${extra || ''}`;
  const sw = (on, acao, dis) => `<button type="button" class="sw${on ? ' on' : ''}" role="switch" aria-checked="${on}" aria-label="Notificações"${dis ? ' disabled' : ''}${acao ? ` onclick="${acao}"` : ''}><i></i></button>`;
  if (!pushSuportado() || pushIOSsemInstalar()) {
    box.innerHTML = linha('Indisponíveis aqui', sw(false, '', true), `<p class="push-o">${pushIOSsemInstalar()
      ? 'No iPhone, as notificações só funcionam com a app no ecrã principal: <b>Partilhar › Adicionar ao ecrã principal</b>, e abre-a daí.'
      : 'Este browser não recebe notificações.'}</p>`);
    return;
  }
  if (Notification.permission === 'denied') {
    box.innerHTML = linha('Bloqueadas', sw(false, '', true), '<p class="push-o">Estão bloqueadas — liga-as nas definições do telemóvel.</p>');
    return;
  }
  const sub = await pushSubAtual();
  let est = null;
  if (sub) { try { est = await sbRpc('push_estado', { p_endpoint: sub.endpoint }); } catch (e) { } }
  const b2 = pushBox();
  if (!b2) return;
  if (sub && est && est.registado) b2.innerHTML = linha('Ligadas neste telemóvel ✓', sw(true, 'pushDesligar()'));
  else b2.innerHTML = linha('Desligadas neste telemóvel', sw(false, 'pushLigar()'),
    '<p class="push-o">Liga para receberes os lembretes das 🔔 marcações e os avisos (horários, chuva) — mesmo com a app fechada.</p>');
}
async function pushLigar() {
  if (!pushSuportado()) return;
  try {
    // O pedido de autorização é a PRIMEIRA coisa depois do toque: o Safari recusa-o fora do gesto.
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Sem autorização para notificações', 1); pushPintar(); return; }
    const r = await sbFetch(FN_VIGIA, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY }, body: JSON.stringify({ acao: 'chave' }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.chave) throw new Error(r.status === 404 ? 'a função disney-vigia ainda não está publicada' : (d.error || 'HTTP ' + r.status));
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64UrlBytes(d.chave) });
    const j = sub.toJSON();
    await sbRpc('push_registar', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
    toast('🔔 Notificações ligadas');
  } catch (e) { toast('Não foi possível ligar: ' + e.message, 1); }
  pushPintar();
}
async function pushDesligar() {
  const sub = await pushSubAtual();
  if (sub) {
    try { await sbRpc('push_retirar', { p_endpoint: sub.endpoint }); } catch (e) { }
    try { await sub.unsubscribe(); } catch (e) { }
  }
  toast('Notificações desligadas'); pushPintar();
}
async function chamarVigia(acao) {
  const r = await sbFetch(FN_VIGIA, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY }, body: JSON.stringify({ acao }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(r.status === 404 ? 'a função disney-vigia ainda não está publicada' : (d.error || 'HTTP ' + r.status));
  return d;
}
async function pushTeste() {
  try { const d = await chamarVigia('teste'); toast(d.resultado ? '🔔 ' + d.resultado : 'Enviado'); await carregarAvisos(); }
  catch (e) { toast('O teste falhou: ' + e.message, 1); }
}
async function verificarAgora() {
  toast('A verificar…');
  try {
    const d = await chamarVigia('vigiar');
    const err = d.erros && d.erros.length;
    toast(err ? '⚠️ ' + d.erros.join('; ') : (d.avisos ? `${d.avisos} aviso(s) novo(s)` : 'Tudo igual ✓'), err);
    await carregarAvisos(); renderAtual();
  } catch (e) { toast('Falhou: ' + e.message, 1); }
}

/* ── ARRANQUE ────────────────────────────────────────────────────────── */
let _arrancou = false;
// Cada fonte redesenha quando chega: a meteorologia lenta não pode deixar o
// plano por mostrar. Nunca por baixo de quem está a escrever na folha.
const redesenhar = () => { if ($('folha').hidden) renderAtual(); };
function carregarTudo(forcar) {
  // (o plano e os horários também mudam o ENT: o que só vem do horário publicado)
  const reindexar = (r) => { indexarLive(); return r; };
  const plano = carregarPlano().then(reindexar), live = carregarLive(forcar);
  const horas = Promise.allSettled([plano, live]).then(() => carregarHoras(forcar)).then(reindexar);   // precisa de saber que ids buscar
  return Promise.all([plano, carregarAvisos(), live, carregarHorarios(forcar), carregarMeteo(forcar), carregarLocais(), horas,
    carregarEsperas(forcar), carregarFavoritas()]
    .map((p) => p.then(redesenhar, () => { })));
}
const atualizarTudo = (forcar) => carregarTudo(forcar);

// Puxar para baixo para atualizar (no iPhone, com a app no ecrã principal,
// não há o do Safari). Só no topo da página e fora do mapa e da folha.
const PTR_LIMIAR = 70, PTR_MAX = 110;
function iniciarPuxar() {
  const el = $('ptr');
  let y0 = null, x0 = 0, d = 0, puxa = false, ocupado = false;
  const pintar = () => {
    el.style.setProperty('--d', d + 'px');
    el.style.setProperty('--o', Math.min(1, d / 40));
    el.style.setProperty('--r', (d / PTR_LIMIAR) * 270 + 'deg');
    el.classList.toggle('pronto', d >= PTR_LIMIAR);
  };
  const fim = () => { el.classList.add('solta'); d = 0; pintar(); setTimeout(() => el.classList.remove('solta', 'roda'), 260); };
  document.addEventListener('touchstart', (e) => {
    y0 = null;
    if (ocupado || e.touches.length !== 1 || window.scrollY > 0 || $('app').hidden || !$('folha').hidden) return;
    if (e.target.closest('.leaflet-container, .mini-mapa, input, textarea, select')) return;
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; d = 0; puxa = false;
    el.classList.remove('solta');
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (y0 == null) return;
    const dy = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0;
    if (!puxa) {
      if (dy < 8 || Math.abs(dx) > dy || window.scrollY > 0) { if (Math.abs(dx) > 8 || dy < -8) y0 = null; return; }
      puxa = true;
    }
    e.preventDefault();                      // sem o elástico do iOS enquanto se puxa
    d = Math.min(PTR_MAX, Math.max(0, dy * 0.55));
    pintar();
  }, { passive: false });
  const largar = async () => {
    if (y0 == null) return;
    y0 = null;
    if (!puxa) return;
    if (d < PTR_LIMIAR) { fim(); return; }
    ocupado = true;
    el.classList.add('solta', 'roda'); d = 56; pintar();
    try { await carregarTudo(true); } finally { ocupado = false; fim(); }
  };
  document.addEventListener('touchend', largar);
  document.addEventListener('touchcancel', largar);
  // O Safari amplia com a pinça mesmo com user-scalable=no: trava-se aqui.
  // (O mapa não usa estes eventos: amplia na mesma.)
  ['gesturestart', 'gesturechange'].forEach((t) => document.addEventListener(t, (e) => e.preventDefault(), { passive: false }));
}
function arrancarApp() {
  if (_arrancou) return;
  _arrancou = true;
  ordenarPlano();
  DIA = diaPorDefeito();
  if (!/^#(dia|vivo|plano|atr|mapa|prox|comer|avisos|mais)/.test(location.hash)) {
    // Sem # (abrir a app do ecrã principal): o último separador que usaram
    // entre Plano, Atrações, Mapa, Próximos e Comer.
    const t = lsGet('dl_tab', 'plano');
    history.replaceState(null, '', '#' + (comGps(t) ? t : 'plano'));
  }
  irParaHash();
  iniciarPuxar();
  atualizarTudo(false);
  setTimeout(aquiVerificar, 5000);               // o "a fazer agora" que passou da hora com a app fechada
  // Enquanto está à frente: o plano e os avisos de minuto a minuto (o outro
  // telemóvel pode ter mudado alguma coisa), o ao vivo de 90 em 90 s.
  setInterval(() => {
    // (indexarLive: à hora de fecho do parque as atrações passam a fechadas, mesmo sem rede)
    if (document.visibilityState === 'visible') { indexarLive(); carregarTudo(false); rastoAmostra(); aquiVerificar(); }
  }, 60000);
  rastoAmostra();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { atualizarTudo(false); rastoAmostra(); setTimeout(aquiVerificar, 4000); } else { pararGeo(); agGeoParar(); atrGeoParar(); }
  });
  window.addEventListener('online', () => atualizarTudo(false));
  window.addEventListener('hashchange', () => irParaHash());
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (ev) => {
      if (ev.data && ev.data.tipo === 'push-abrir') {
        try { irParaHash(new URL(ev.data.url).hash); } catch (e) { }
        carregarAvisos().then(() => { if ($('folha').hidden) renderAtual(); });
      }
    });
  }
}

// O CDN do GitHub Pages pode servir o index.html novo com o app.js velho
// durante uns segundos depois de um deploy: recarrega UMA vez.
(function verificarBuild() {
  const b = Number(document.body.dataset.build || 0);
  if (b && b !== APP_BUILD && sessionStorage.getItem('dl_build') !== String(b)) {
    sessionStorage.setItem('dl_build', String(b)); location.reload();
  }
})();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });

(async function init() {
  _sbSession = lsGet(SESSION_KEY, null);
  try { if (await sbTratarHashAuth()) return; } catch (e) { }
  if (_sbSession && _sbSession.access_token) {
    // Sem rede não se apaga a sessão: abre com a cópia deste telemóvel.
    if (tokenQuaseExpirado()) {
      const ok = await sbRefresh();
      if (ok === 'recusado') { localStorage.removeItem(SESSION_KEY); _sbSession = null; mostrar('page-login'); return; }
    }
    await sbAposLogin();
  } else {
    mostrar('page-login');
  }
})();
