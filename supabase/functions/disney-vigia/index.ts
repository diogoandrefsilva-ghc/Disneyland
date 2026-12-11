// supabase/functions/disney-vigia/index.ts
// Disneyland — a vigia. De 5 em 5 minutos (pg_cron, db/vigia-cron.sql) lê:
//   · os horários e o estado ao vivo dos dois parques (api.themeparks.wiki,
//     a fonte não oficial que lê a app da Disney);
//   · a previsão hora a hora para Marne-la-Vallée (api.open-meteo.com);
//   · as 🔔 marcações (disney.plano: os itens `personagem`/`reserva` com
//     `lembrar_min`; o resto do plano já não conta, desde o build 21 da app);
// compara com o que viu da última vez (disney.estado, chave 'vigia') e, se
// alguma coisa MUDOU, escreve o aviso em disney.avisos e manda-o por Web Push
// para os aparelhos de disney.push_subscriptions.
//
// O que avisa (desde o build 21 da app, sem o plano: AVISOS_DO_PLANO = false
// desliga "atracao", "espetaculo" e "acertar", e os lembretes são só os das
// marcações — a hora de um encontro com personagens marcado na app oficial):
//   resumo     — 07:00 de cada dia da viagem (e às 20:30 da véspera): horários
//                dos parques, temperatura, chuva, as marcações do dia;
//   horario    — o horário de um parque mudou num dia da viagem;
//   atracao    — uma atração do plano de HOJE parou/fechou há ≥10 min com o
//                parque aberto, e quando volta; em obras (uma vez). Fechada
//                desde a véspera é "ainda não abriu": só avisa 10 min depois
//                da hora a que ELA abre (não do Extra Magic Time), e nunca
//                depois da hora a que ela fecha;
//   espetaculo — as sessões de hoje de um espetáculo do plano mudaram ou
//                desapareceram;
//   chuva      — chuva nas próximas 3 horas (≥60% e ≥0,2 mm), no máximo uma
//                vez em cada 3 horas;
//   lembrete   — X minutos antes de uma marcação (eMarcacao);
//   acertar    — com o resumo da manhã e o da véspera (uma vez cada): as horas
//                do plano desse dia que não batem com os horários oficiais de
//                cada atração/espetáculo (sessão que não existe, antes de
//                abrir, depois de fechar). A app tem o botão para acertar.
// O mesmo aviso nunca sai duas vezes: `avisos.chave` é UNIQUE.
// Além disso guarda em disney.esperas a espera de cada atração a funcionar
// (no máximo uma vez em cada 4 min): é o histórico do "costuma ter ~X min".
//
// Pedidos:
//   { acao: "chave" }   — a chave pública VAPID (qualquer sessão);
//   { acao: "vigiar" }  — a volta da vigia: service_role (o cron) ou uma
//                         pessoa da app ("Verificar agora");
//   { acao: "teste" }   — uma notificação de teste para os aparelhos de quem
//                         pede;
//   { acao: "acertar", dia } — só diz que horas desse dia não batem (não
//                         avisa nem guarda nada; para testes).
// Secrets do projeto (os mesmos das outras apps): VAPID_PUBLIC_KEY,
// VAPID_PRIVATE_KEY, VAPID_SUBJECT (opcional).
// verify_jwt LIGADO. Deploy: supabase functions deploy disney-vigia

import webpush from "npm:web-push@3.6.7";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SB_SRV = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SB_ANON = Deno.env.get("SUPABASE_ANON_KEY") || "";
const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY")!;
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY")!;
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@disneyland.app";
webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);

const APP_URL = "https://diogoandrefsilva-ghc.github.io/Disneyland/";
const API = "https://api.themeparks.wiki/v1";
const PARQUES = [
  { cod: "dlp", id: "dae968d5-630d-4719-8b06-3d107e944401", nome: "Disneyland Park", curto: "Disneyland" },
  { cod: "daw", id: "ca888437-ebb4-4d50-aed2-d227f7096968", nome: "Disney Adventure World", curto: "Adventure World" },
];
const DIAS = ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"];
const METEO_URL = "https://api.open-meteo.com/v1/forecast?latitude=48.8722&longitude=2.7758"
  + "&hourly=precipitation_probability,precipitation,temperature_2m,weather_code"
  + "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max"
  + "&timezone=Europe%2FParis&start_date=2026-12-09&end_date=2026-12-14";
const TZ = "Europe/Paris";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const srv = {
  apikey: SB_SRV, Authorization: `Bearer ${SB_SRV}`, "Content-Type": "application/json",
  "Accept-Profile": "disney", "Content-Profile": "disney",
};

// ── Base de dados ─────────────────────────────────────────────────────────
async function rest<T>(method: string, path: string, body?: unknown, extra?: Record<string, string>): Promise<T> {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    method, headers: { ...srv, ...(extra || {}) }, body: body === undefined ? undefined : JSON.stringify(body),
  });
  const tx = await r.text();
  if (!r.ok) throw new Error(`${method} ${path.split("?")[0]}: HTTP ${r.status} ${tx.slice(0, 200)}`);
  return (tx ? JSON.parse(tx) : null) as T;
}

type Item = {
  id: number; dia: string; hora: string | null; fim: string | null; fuso: string; titulo: string;
  tipo: string; parque: string | null; entidade_id: string | null; nota: string | null;
  lembrar_min: number | null; feito: boolean; nao_feito?: boolean;
};
// Fora de conta: feito à mão, ou "não fizemos" (descartado na app): sem
// avisos nem lembretes. (O que já passou a app dá como feito pela hora; aqui
// chegam as janelas de tempo de cada verificação.)
const fora = (i: Item) => i.feito || !!i.nao_feito;
// Uma marcação: um encontro com personagens (ou a hora de o reservar na app
// oficial) com lembrete. Igual a `eMarcacao` na app. É o único que conta.
const eMarcacao = (i: Item) => (i.tipo === "personagem" || i.tipo === "reserva") && i.lembrar_min != null;
// Os avisos do plano antigo (atração do plano parada, sessões de um
// espetáculo do plano mudaram, horas a acertar): desligados com o plano.
const AVISOS_DO_PLANO = false;
type Live = { id: string; name: string; entityType: string; status?: string; parkId?: string;
  queue?: { STANDBY?: { waitTime?: number | null } }; showtimes?: { startTime?: string; type?: string }[] };
type Aviso = { tipo: string; titulo: string; corpo: string; chave: string; url?: string; para?: string };
type Estado = {
  iniciado?: boolean;
  horarios?: Record<string, string>;
  horarios_em?: string;
  atr?: Record<string, { s: string; desde: string; avisado?: string | null }>;
  shows?: Record<string, string>;
  chuva_ult?: Record<string, number>;
  meteo?: Meteo | null;
  meteo_em?: string;
  acertar?: string[];
  esperas_em?: string;
  // As horas de cada atração num dia (o /schedule dela), lidas só quando
  // uma está fechada e é preciso saber se já devia ter aberto: "id|dia".
  horas_atr?: Record<string, { a?: string; f?: string } | null>;
};
type Meteo = {
  hourly: { time: string[]; precipitation_probability: number[]; precipitation: number[]; temperature_2m: number[] };
  daily: { time: string[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_probability_max: number[] };
};

// ── Horas ─────────────────────────────────────────────────────────────────
function agoraEm(tz: string, quando: Date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(quando).map((x) => [x.type, x.value]));
  const hm = `${p.hour}:${p.minute}`;
  return { data: `${p.year}-${p.month}-${p.day}`, hm, min: hm2min(hm) };
}
function hm2min(hm: string | null | undefined): number {
  if (!hm) return NaN;
  const [h, m] = hm.slice(0, 5).split(":").map(Number);
  return h * 60 + m;
}
const hm = (iso?: string) => (iso || "").slice(11, 16);
// A hora de Paris de um instante guardado em UTC (os `desde` da vigia).
const hmEm = (iso: string, tz = "Europe/Paris") => new Intl.DateTimeFormat("en-GB", {
  timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
const dataDe = (iso?: string) => (iso || "").slice(0, 10);
const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
function diaNome(d: string) {
  const dt = new Date(d + "T12:00:00Z");
  return `${SEMANA[dt.getUTCDay()]}, ${dt.getUTCDate()} dez`;
}
function maisUmDia(d: string) {
  const dt = new Date(d + "T12:00:00Z");
  dt.setUTCDate(dt.getUTCDate() + 1);
  return dt.toISOString().slice(0, 10);
}
const h0 = (s: string) => s.replace(/^0(\d):/, "$1:");

// ── Fontes ────────────────────────────────────────────────────────────────
async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { headers: { "User-Agent": "disneyland-plano/1.0" } });
  if (!r.ok) throw new Error(`${new URL(url).host}: HTTP ${r.status}`);
  return await r.json() as T;
}

type Horario = { abre?: string; fecha?: string; emAbre?: string; emFecha?: string };
async function lerHorarios(): Promise<Record<string, Horario>> {
  const out: Record<string, Horario> = {};
  for (const p of PARQUES) {
    const s = await getJson<{ schedule: { date: string; type: string; openingTime: string; closingTime: string }[] }>(
      `${API}/entity/${p.id}/schedule`);
    for (const e of s.schedule || []) {
      if (!DIAS.includes(e.date)) continue;
      const k = `${p.cod}|${e.date}`;
      out[k] = out[k] || {};
      if (e.type === "OPERATING") { out[k].abre = hm(e.openingTime); out[k].fecha = hm(e.closingTime); }
      else if (e.type === "EXTRA_HOURS") { out[k].emAbre = hm(e.openingTime); out[k].emFecha = hm(e.closingTime); }
    }
  }
  return out;
}
const horarioTxt = (h?: Horario) => h && h.abre ? `${h0(h.abre)}–${h0(h.fecha || "?")}` : "—";
const horarioChave = (h?: Horario) => h ? `${h.abre || ""}-${h.fecha || ""}|${h.emAbre || ""}-${h.emFecha || ""}` : "";

async function lerLive(): Promise<Map<string, Live>> {
  const m = new Map<string, Live>();
  for (const p of PARQUES) {
    const l = await getJson<{ liveData: Live[] }>(`${API}/entity/${p.id}/live`);
    for (const e of l.liveData || []) m.set(e.id, { ...e, parkId: e.parkId || p.id });
  }
  return m;
}
function sessoesHoje(e: Live | undefined, hoje: string): string[] {
  if (!e || !e.showtimes) return [];
  return [...new Set(e.showtimes.filter((s) => dataDe(s.startTime) === hoje).map((s) => hm(s.startTime)))]
    .filter(Boolean).sort();
}

// Os horários oficiais de uma atração/espetáculo num dia: o /schedule de
// cada entidade traz ~30 dias (o /live só tem hoje). Espetáculos: uma linha
// "Performance Time" (INFO) por sessão; atrações e restaurantes: OPERATING.
type Horas = { s: string[]; a?: string; f?: string };
async function lerHorasEntidade(id: string, dia: string): Promise<Horas | null> {
  const d = await getJson<{ schedule?: { date: string; type: string; openingTime?: string; closingTime?: string }[] }>(
    `${API}/entity/${id}/schedule`);
  const o: Horas = { s: [] };
  let algum = false;
  for (const x of d.schedule || []) {
    if (x.date !== dia || !x.openingTime) continue;
    algum = true;
    const a = hm(x.openingTime), f = hm(x.closingTime);
    if (x.type === "OPERATING") {
      if (!o.a || a < o.a) o.a = a;
      if (f && (!o.f || f > o.f)) o.f = f;
    } else if (!o.s.includes(a)) o.s.push(a);
  }
  o.s.sort();
  return algum ? o : null;
}
// As horas do plano desse dia (a partir de `desdeMin`) que não batem com os
// horários oficiais. Hoje, as sessões do /live valem mais (se já as houver).
async function horasAAcertar(plano: Item[], dia: string, live: Map<string, Live> | null, desdeMin: number): Promise<string[]> {
  const itens = plano.filter((i) => i.dia === dia && !fora(i) && i.hora && i.entidade_id && i.tipo !== "reserva"
    && hm2min(i.hora) >= desdeMin);
  const ids = [...new Set(itens.map((i) => i.entidade_id!))];
  const horas = new Map<string, Horas | null>();
  await Promise.all(ids.map(async (id) => {
    try { horas.set(id, await lerHorasEntidade(id, dia)); } catch { /* fica sem */ }
  }));
  if (ids.length && !horas.size) throw new Error("sem horários das atrações");
  const out: string[] = [];
  for (const it of itens) {
    const h = horas.get(it.entidade_id!);
    const v = live ? sessoesHoje(live.get(it.entidade_id!), dia) : [];
    const s = v.length ? v : h?.s || [];
    const plan = it.hora!.slice(0, 5), m = hm2min(plan);
    if (s.length) {
      if (s.includes(plan)) continue;
      // A mais perto (num empate, a mais tarde: chegar antes é melhor).
      const perto = s.reduce((b, t) => (Math.abs(hm2min(t) - m) <= Math.abs(hm2min(b) - m) ? t : b));
      out.push(`${it.titulo}: no plano ${h0(plan)}, ${s.length === 1 ? "a sessão é" : "a sessão mais perto é"} às ${h0(perto)}.`);
    } else if (h?.a && h.f) {
      if (m < hm2min(h.a)) out.push(`${it.titulo}: só abre às ${h0(h.a)} (no plano ${h0(plan)}).`);
      else if (m >= hm2min(h.f)) out.push(`${it.titulo}: fecha às ${h0(h.f)} (no plano ${h0(plan)}).`);
    }
  }
  return out;
}

function chuvaDoDia(m: Meteo | null | undefined, dia: string, deMin = 8 * 60, aMin = 22 * 60) {
  if (!m) return null;
  const horas: { h: number; p: number; mm: number }[] = [];
  m.hourly.time.forEach((t, i) => {
    if (dataDe(t) !== dia) return;
    const h = Number(t.slice(11, 13));
    if (h * 60 < deMin || h * 60 > aMin) return;
    horas.push({ h, p: m.hourly.precipitation_probability[i] ?? 0, mm: m.hourly.precipitation[i] ?? 0 });
  });
  const molhadas = horas.filter((x) => x.p >= 50 && x.mm >= 0.1);
  const di = m.daily.time.indexOf(dia);
  return {
    min: di >= 0 ? Math.round(m.daily.temperature_2m_min[di]) : null,
    max: di >= 0 ? Math.round(m.daily.temperature_2m_max[di]) : null,
    molhadas,
    pMax: molhadas.reduce((a, x) => Math.max(a, x.p), 0),
  };
}
function blocosChuva(horas: { h: number }[]) {
  // [14,15,16,19] → "14h–17h, 19h–20h"
  const b: [number, number][] = [];
  for (const { h } of horas) {
    const u = b[b.length - 1];
    if (u && h === u[1]) u[1] = h + 1; else b.push([h, h + 1]);
  }
  return b.map(([a, z]) => `${a}h–${z}h`).join(", ");
}

// ── A volta da vigia ──────────────────────────────────────────────────────
async function vigiar(): Promise<{ avisos: number; erros: string[] }> {
  const erros: string[] = [];
  const agora = agoraEm(TZ);
  const hoje = agora.data;
  const amanha = maisUmDia(hoje);
  const nowIso = new Date().toISOString();

  const linhas = await rest<{ chave: string; valor: Estado }[]>("GET", "estado?chave=eq.vigia&select=chave,valor");
  const est: Estado = linhas[0]?.valor || {};
  const primeira = !est.iniciado;
  est.horarios ||= {}; est.atr ||= {}; est.shows ||= {}; est.chuva_ult ||= {}; est.horas_atr ||= {};
  for (const k of Object.keys(est.horas_atr)) if (k.split("|")[1] < hoje) delete est.horas_atr[k];

  const plano = (await rest<Item[]>("GET", "plano?select=*&order=dia,hora.nullslast,ordem")).filter(eMarcacao);
  const avisos: Aviso[] = [];

  // 1) Horários — de 20 em 20 minutos chega.
  let horarios: Record<string, Horario> | null = null;
  const velho = !est.horarios_em || Date.now() - Date.parse(est.horarios_em) > 20 * 60000;
  try {
    if (velho || !Object.keys(est.horarios).length) {
      horarios = await lerHorarios();
      for (const [k, h] of Object.entries(horarios)) {
        const [cod, dia] = k.split("|");
        const novo = horarioChave(h), antes = est.horarios[k];
        if (antes && antes !== novo && dia >= hoje && h.abre) {
          const p = PARQUES.find((x) => x.cod === cod)!;
          const [a] = antes.split("|");
          const [aa, af] = a.split("-");
          avisos.push({
            tipo: "horario", chave: `horario:${k}:${novo}`,
            titulo: `🕘 Horário mudou · ${p.curto}`,
            corpo: `${diaNome(dia)}: agora ${horarioTxt(h)}${h.emAbre ? ` (Extra Magic ${h0(h.emAbre)})` : ""}, antes ${aa ? h0(aa) : "?"}–${af ? h0(af) : "?"}.`,
          });
        }
        est.horarios[k] = novo;
      }
      est.horarios_em = nowIso;
    }
  } catch (e) { erros.push("horários: " + (e as Error).message); }
  const hor = (cod: string, dia: string): Horario | undefined => {
    if (horarios) return horarios[`${cod}|${dia}`];
    const v = est.horarios![`${cod}|${dia}`];
    if (!v) return undefined;
    const [op, em] = v.split("|");
    const [abre, fecha] = op.split("-");
    const [emAbre, emFecha] = (em || "-").split("-");
    return { abre: abre || undefined, fecha: fecha || undefined, emAbre: emAbre || undefined, emFecha: emFecha || undefined };
  };
  const parqueAberto = (parkId?: string) => {
    const p = PARQUES.find((x) => x.id === parkId);
    if (!p) return false;
    const h = hor(p.cod, hoje);
    if (!h || !h.abre || !h.fecha) return false;
    const ini = hm2min(h.emAbre || h.abre);
    return agora.min >= ini + 10 && agora.min < hm2min(h.fecha);
  };
  // As horas de hoje de uma atração (a que abre e a que fecha), do /schedule
  // dela; uma vez por dia. Se a leitura falhar, não se guarda (tenta-se na
  // volta seguinte) e quem chama usa as do parque.
  const horasAtr = async (id: string) => {
    const k = `${id}|${hoje}`;
    if (k in est.horas_atr!) return est.horas_atr![k];
    try {
      const h = await lerHorasEntidade(id, hoje);
      est.horas_atr![k] = h ? { a: h.a, f: h.f } : null;
      return est.horas_atr![k];
    } catch (e) {
      erros.push("horas da atração: " + (e as Error).message);
      return null;
    }
  };

  // 2) Meteorologia — de 30 em 30 minutos.
  try {
    if (!est.meteo_em || Date.now() - Date.parse(est.meteo_em) > 30 * 60000 || !est.meteo) {
      const m = await getJson<Meteo>(METEO_URL);
      est.meteo = { hourly: m.hourly, daily: m.daily };
      est.meteo_em = nowIso;
    }
  } catch (e) { erros.push("meteo: " + (e as Error).message); }

  // 3) Ao vivo: atrações e espetáculos do plano.
  let live: Map<string, Live> | null = null;
  try { live = await lerLive(); } catch (e) { erros.push("ao vivo: " + (e as Error).message); }

  // 3b) O histórico das esperas: todas as atrações a funcionar com espera,
  // no máximo uma vez em cada 4 minutos. (O lastUpdated da API só muda
  // quando o valor muda: uma espera igual há 2 horas continua válida.)
  if (live && (!est.esperas_em || Date.now() - Date.parse(est.esperas_em) >= 4 * 60000)) {
    const reg = [...live.values()]
      .filter((e) => e.entityType === "ATTRACTION" && e.status === "OPERATING" && typeof e.queue?.STANDBY?.waitTime === "number")
      .map((e) => ({ quando: nowIso, entidade_id: e.id, espera: Math.min(600, Math.max(0, Math.round(e.queue!.STANDBY!.waitTime!))) }));
    if (reg.length) {
      try {
        await rest("POST", "esperas?on_conflict=entidade_id,quando", reg, { Prefer: "resolution=ignore-duplicates,return=minimal" });
        est.esperas_em = nowIso;
      } catch (e) { erros.push("esperas: " + (e as Error).message); }
    }
  }

  const doPlano = AVISOS_DO_PLANO ? plano.filter((i) => i.entidade_id && i.dia >= hoje) : [];
  if (live) {
    const vistos = new Set<string>();
    for (const it of doPlano) {
      const e = live.get(it.entidade_id!);
      if (!e) continue;
      // Estado de cada entidade (uma vez por entidade, mesmo que apareça em vários itens).
      if (!vistos.has(e.id)) {
        vistos.add(e.id);
        const ant = est.atr![e.id];
        const s = e.status || "?";
        if (!ant || ant.s !== s) est.atr![e.id] = { s, desde: nowIso, avisado: ant?.avisado ?? null };
      }
      const a = est.atr![e.id];
      const deHoje = it.dia === hoje && !fora(it);
      // Uma paragem só interessa se o item ainda estiver por fazer: até meia
      // hora depois da hora marcada (podem estar na fila).
      const aindaConta = deHoje && (!it.hora || agora.min <= hm2min(it.hora) + 30);

      if (e.entityType === "ATTRACTION") {
        if (e.status === "REFURBISHMENT") {
          avisos.push({ tipo: "atracao", chave: `obras:${e.id}`,
            titulo: `🚧 ${e.name} está em obras`,
            corpo: `Está no plano de ${diaNome(it.dia)}${it.hora ? " às " + h0(it.hora.slice(0, 5)) : ""}. Convém trocar por outra.` });
        } else if (aindaConta && (e.status === "DOWN" || e.status === "CLOSED") && parqueAberto(e.parkId)
                   && !a.avisado && Date.now() - Date.parse(a.desde) >= 10 * 60000) {
          // Fechada desde ANTES de o parque abrir hoje (a da véspera, à hora
          // de fecho) não é uma paragem: ainda não abriu. No Extra Magic Time
          // só abrem algumas, e o parque já conta como aberto (10/12/2026: o
          // "it's a small world" e o Autopia "fechados desde as 22:05", às
          // 8:10, uma hora antes de abrirem). Só se avisa 10 min depois da
          // hora a que a atração abre (o /schedule dela; senão, a abertura
          // normal do parque) — e nunca depois da hora a que ela fecha.
          const p = PARQUES.find((x) => x.id === e.parkId)!;
          const hp = hor(p.cod, hoje)!;
          const d = agoraEm(TZ, new Date(a.desde));
          const deNoite = d.data < hoje || d.min < hm2min(hp.emAbre || hp.abre);
          const ha = await horasAtr(e.id);
          // (Um fecho à meia-noite, "00:00", ou antes da abertura não serve.)
          const fecha = ha?.f && ha.f > (ha.a || "") ? ha.f : hp.fecha!;
          const abre = ha?.a || hp.abre!;
          const noPlano = it.hora ? ` — no plano às ${h0(it.hora.slice(0, 5))}` : "";
          if (agora.min >= hm2min(fecha)) {
            // Já passou a hora de fecho dela: é o fecho normal do dia.
          } else if (deNoite) {
            if (agora.min >= hm2min(abre) + 10) {
              avisos.push({ tipo: "atracao", chave: `naoabriu:${e.id}:${hoje}`,
                titulo: `⚠️ ${e.name} ainda não abriu`,
                corpo: `Devia ter aberto às ${h0(abre)}${noPlano}. Aviso quando abrir.` });
              a.avisado = "naoabriu";
            }
          } else {
            avisos.push({ tipo: "atracao", chave: `parada:${e.id}:${a.desde}`,
              titulo: `⚠️ ${e.name} ${e.status === "DOWN" ? "está parada" : "está fechada"}`,
              corpo: `${e.status === "DOWN" ? "Avaria temporária" : "Fechada"} desde as ${h0(hmEm(a.desde))}`
                + `${noPlano}. Aviso quando voltar.` });
            a.avisado = "parada";
          }
        } else if (e.status === "OPERATING" && (a.avisado === "parada" || a.avisado === "naoabriu")) {
          const w = e.queue?.STANDBY?.waitTime;
          avisos.push({ tipo: "atracao", chave: `voltou:${e.id}:${a.desde}`,
            titulo: a.avisado === "naoabriu" ? `✅ ${e.name} já abriu` : `✅ ${e.name} voltou a funcionar`,
            corpo: w != null ? `Espera agora: ${w} min.` : "Já está a funcionar." });
          a.avisado = null;
        }
      } else if (e.entityType === "SHOW" && it.dia === hoje && it.tipo === "espetaculo") {
        // Só espetáculos: um encontro com personagens ou uma fila virtual
        // mexe nas sessões a toda a hora, e avisar disso era ruído.
        const k = `${e.id}|${hoje}`;
        const cur = (e.status === "CLOSED" && parqueAberto(e.parkId) ? [] : sessoesHoje(e, hoje)).join(",");
        const ant = est.shows![k];
        if (ant !== undefined && ant !== cur && ant !== "" && deHoje) {
          const futuras = (ant + "," + cur).split(",").filter(Boolean).some((t) => hm2min(t) >= agora.min - 15);
          if (futuras) {
            avisos.push(cur === ""
              ? { tipo: "espetaculo", chave: `show:${k}:vazio`, titulo: `❌ ${e.name}: sem sessões hoje`,
                  corpo: `Tinha sessões às ${ant.split(",").map(h0).join(", ")}. Pode ter sido cancelado (chuva?).` }
              : { tipo: "espetaculo", chave: `show:${k}:${cur}`, titulo: `🎭 Sessões mudaram · ${e.name}`,
                  corpo: `Hoje: ${cur.split(",").map(h0).join(", ")} (antes: ${ant.split(",").map(h0).join(", ")}).` });
          }
        }
        if (ant === undefined || ant !== cur) est.shows![k] = cur;
      }
    }
  }

  // 4) Resumos: o da manhã (07:00) e o da véspera (20:30).
  const resumo = (dia: string, manha: boolean): Aviso => {
    const parques = PARQUES.map((p) => {
      const h = hor(p.cod, dia);
      return `${p.curto} ${horarioTxt(h)}`;
    });
    const em = PARQUES.map((p) => hor(p.cod, dia)?.emAbre).find(Boolean);
    const c = chuvaDoDia(est.meteo, dia);
    const linhas = [`🏰 ${parques.join(" · ")}${em ? ` · Extra Magic ${h0(em)}` : ""}`];
    if (c) {
      linhas.push(`🌡️ ${c.min ?? "?"}–${c.max ?? "?"} °C · ${c.molhadas.length
        ? `🌧️ chuva ${blocosChuva(c.molhadas)} (até ${c.pMax}%)` : "sem chuva prevista"}`);
    }
    // As marcações desse dia (plano já só tem marcações).
    const marcs = plano.filter((i) => i.dia === dia && !fora(i) && i.hora)
      .map((i) => `${h0(i.hora!.slice(0, 5))} ${i.titulo}`);
    if (marcs.length) linhas.push(`🔔 ${marcs.join(" · ")}`);
    return {
      tipo: "resumo", chave: `${manha ? "resumo" : "vespera"}:${dia}`,
      titulo: manha ? `☀️ Bom dia! ${diaNome(dia)}` : `🌙 Amanhã: ${diaNome(dia)}`,
      corpo: linhas.join("\n"), url: APP_URL + "#prox",
    };
  };
  if (DIAS.includes(hoje) && agora.min >= 7 * 60 && agora.min < 12 * 60) avisos.push(resumo(hoje, true));
  if (DIAS.includes(amanha) && agora.min >= 20 * 60 + 30) avisos.push(resumo(amanha, false));

  // 4b) Com cada resumo, uma vez: as horas do plano que não batem com os
  // horários oficiais (de manhã, só as que ainda estão para vir).
  const acertar = async (dia: string, manha: boolean) => {
    const chave = `acertar:${dia}:${manha ? "manha" : "vespera"}`;
    est.acertar ||= [];
    if (est.acertar.includes(chave)) return;
    try {
      const linhas = await horasAAcertar(plano, dia, manha ? live : null, manha ? agora.min : 0);
      est.acertar.push(chave);
      if (linhas.length) {
        avisos.push({
          tipo: "acertar", chave, url: APP_URL + "#dia-" + dia,
          titulo: `⚠️ ${linhas.length === 1 ? "Uma hora" : linhas.length + " horas"} do plano a acertar · ${diaNome(dia)}`,
          corpo: linhas.join("\n") + "\nNo plano há um botão para acertar num toque.",
        });
      }
    } catch (e) { erros.push("acertar: " + (e as Error).message); }
  };
  if (AVISOS_DO_PLANO && DIAS.includes(hoje) && agora.min >= 7 * 60 && agora.min < 12 * 60) await acertar(hoje, true);
  if (AVISOS_DO_PLANO && DIAS.includes(amanha) && agora.min >= 20 * 60 + 30) await acertar(amanha, false);

  // 5) Chuva nas próximas 3 horas (dias da viagem, 7h–21h).
  if (DIAS.includes(hoje) && est.meteo && agora.min >= 7 * 60 && agora.min < 21 * 60) {
    const hAgora = Math.floor(agora.min / 60);
    const c = chuvaDoDia(est.meteo, hoje, (hAgora + 1) * 60, (hAgora + 3) * 60);
    const prox = c?.molhadas.find((x) => x.p >= 60 && x.mm >= 0.2);
    const ult = est.chuva_ult![hoje];
    if (prox && (ult === undefined || prox.h - ult >= 3)) {
      const naHora = plano.find((i) => i.dia === hoje && !fora(i) && i.hora
        && Math.abs(hm2min(i.hora) - prox.h * 60) <= 60);
      avisos.push({
        tipo: "chuva", chave: `chuva:${hoje}:${prox.h}`,
        titulo: `🌧️ Chuva a partir das ${prox.h}h`,
        corpo: `${prox.p}% de probabilidade (${prox.mm.toFixed(1)} mm). Boa altura para uma atração interior ou um espetáculo coberto.`
          + (naHora ? ` Marcação: ${h0(naHora.hora!.slice(0, 5))} ${naHora.titulo}.` : ""),
      });
      est.chuva_ult![hoje] = prox.h;
    }
  }

  // 6) Lembretes (só das marcações: `plano` já vem filtrado). Com o cron de 5
  // em 5 min, o de "5 min antes" chega entre 2 e 7 min antes.
  for (const it of plano) {
    if (fora(it) || it.lembrar_min == null || !it.hora) continue;
    const a = agoraEm(it.fuso || TZ);
    if (a.data !== it.dia) continue;
    const alvo = hm2min(it.hora);
    if (a.min >= alvo - it.lembrar_min - 2 && a.min <= alvo + 2) {
      const falta = alvo - a.min;
      // Num espetáculo, as sessões oficiais do dia valem mais do que a nota.
      const e = it.tipo === "espetaculo" && it.entidade_id ? live?.get(it.entidade_id) : undefined;
      const ses = e ? sessoesHoje(e, it.dia).map(h0) : [];
      const extra = ses.length ? `Sessões de hoje: ${ses.join(", ")}.` : (it.nota || "");
      avisos.push({
        tipo: "lembrete", chave: `lembrete:${it.id}:${it.dia}:${it.hora.slice(0, 5)}`,
        titulo: `⏰ ${h0(it.hora.slice(0, 5))} · ${it.titulo}`,
        corpo: ((falta > 0 ? `Daqui a ${falta} min. ` : "É agora! ") + extra).trim(),
        url: APP_URL + "#prox",
      });
    }
  }

  // A primeira volta só aprende o que lá está: avisar "mudou" sem um antes
  // era inventar. Os resumos, os lembretes e as obras saem na mesma.
  const aEnviar = primeira ? avisos.filter((a) => ["resumo", "lembrete", "chuva", "acertar"].includes(a.tipo) || a.chave.startsWith("obras:")) : avisos;
  est.iniciado = true;

  const n = await guardarEEnviar(aEnviar);
  await rest("POST", "estado?on_conflict=chave", [
    { chave: "vigia", valor: est, atualizado_em: nowIso },
    { chave: "ultima", valor: { quando: nowIso, avisos: n, erros }, atualizado_em: nowIso },
  ], { Prefer: "resolution=merge-duplicates,return=minimal" });
  return { avisos: n, erros };
}

// ── Guardar e enviar ──────────────────────────────────────────────────────
type Sub = { endpoint: string; email: string; p256dh: string; auth_key: string };
async function guardarEEnviar(lista: Aviso[]): Promise<number> {
  if (!lista.length) return 0;
  const novos = await rest<(Aviso & { id: number })[]>("POST", "avisos?on_conflict=chave",
    lista.map((a) => ({ tipo: a.tipo, titulo: a.titulo.slice(0, 120), corpo: a.corpo.slice(0, 600),
      url: a.url || APP_URL + "#avisos", chave: a.chave })),
    { Prefer: "resolution=ignore-duplicates,return=representation" });
  if (!novos || !novos.length) return 0;
  const subs = await rest<Sub[]>("GET", "push_subscriptions?select=*");
  const mortos = new Set<string>();
  for (const a of novos) {
    const para = lista.find((x) => x.chave === a.chave)?.para;
    const alvo = para ? subs.filter((s) => s.email.toLowerCase() === para) : subs;
    let ok = 0;
    const err: string[] = [];
    await Promise.all(alvo.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_key } },
          JSON.stringify({ title: a.titulo, body: a.corpo, url: a.url, tag: a.chave.split(":").slice(0, 2).join(":") }),
          { TTL: 3600, urgency: a.tipo === "resumo" ? "normal" : "high" });
        ok++;
      } catch (e) {
        const st = (e as { statusCode?: number }).statusCode;
        if (st === 404 || st === 410) mortos.add(s.endpoint);
        err.push(st ? `HTTP ${st}` : String((e as Error).message || e).slice(0, 80));
      }
    }));
    const res = !alvo.length ? "ninguém com as notificações ligadas"
      : `enviado a ${ok} de ${alvo.length} aparelho(s)` + (err.length ? ` · ${err.join(", ")}` : "");
    await rest("PATCH", `avisos?id=eq.${a.id}`, { resultado: res }, { Prefer: "return=minimal" }).catch(() => {});
  }
  for (const ep of mortos) {
    await rest("DELETE", `push_subscriptions?endpoint=eq.${encodeURIComponent(ep)}`, undefined, { Prefer: "return=minimal" }).catch(() => {});
  }
  return novos.length;
}

// ── Quem pede ─────────────────────────────────────────────────────────────
function papelDoToken(tok: string): string | null {
  try {
    const p = tok.split(".")[1] || "";
    const b = atob(p.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (p.length % 4)) % 4));
    return (JSON.parse(b) as { role?: string }).role ?? null;
  } catch { return null; }
}
async function pessoaAutorizada(tok: string): Promise<string | null> {
  const r = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SB_ANON || SB_SRV, Authorization: `Bearer ${tok}` } });
  if (!r.ok) return null;
  const email = String(((await r.json()) as { email?: string }).email || "").toLowerCase();
  if (!email) return null;
  const [na, adm] = await Promise.all([
    rest<unknown[]>("GET", `allowed_users?select=email&email=eq.${encodeURIComponent(email)}`),
    rest<{ valor: string }[]>("GET", "config?select=valor&chave=eq.admin_email"),
  ]);
  if (na.length || String(adm[0]?.valor || "").toLowerCase() === email) return email;
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const json = (b: unknown, status = 200) =>
    new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

  let b: { acao?: string } = {};
  try { b = await req.json(); } catch { /* sem corpo */ }
  if (b.acao === "chave") return json({ chave: VAPID_PUBLIC });

  const tok = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const servico = tok === SB_SRV || papelDoToken(tok) === "service_role";
  const email = servico ? null : await pessoaAutorizada(tok).catch(() => null);
  if (!servico && !email) return json({ error: "não autorizado" }, 403);

  try {
    if (b.acao === "teste") {
      if (!email) return json({ error: "o teste é para uma pessoa" }, 400);
      const n = await guardarEEnviar([{ tipo: "teste", chave: `teste:${email}:${Date.now()}`, para: email,
        titulo: "🔔 Notificações ligadas", corpo: "É assim que vão chegar os avisos da Disneyland ✨" }]);
      const r = await rest<{ resultado: string }[]>("GET", "avisos?select=resultado&tipo=eq.teste&order=criado_em.desc&limit=1");
      return json({ ok: n > 0, resultado: r[0]?.resultado || null });
    }
    if (b.acao === "acertar") {
      const dia = String((b as { dia?: string }).dia || "");
      if (!DIAS.includes(dia)) return json({ error: "dia fora da viagem" }, 400);
      const plano = await rest<Item[]>("GET", "plano?select=*&order=dia,hora.nullslast,ordem");
      return json({ dia, linhas: await horasAAcertar(plano, dia, null, 0) });
    }
    if (b.acao === "vigiar" || !b.acao) return json(await vigiar());
    return json({ error: "ação desconhecida" }, 400);
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
