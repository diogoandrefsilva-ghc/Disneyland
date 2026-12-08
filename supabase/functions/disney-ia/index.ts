/* ============================================================
   Disneyland — Edge Function "disney-ia"
   ------------------------------------------------------------
   Recebe um pedido em texto ("vou agora ao Peter Pan", "estamos
   atrasados", "estava a pensar fazer isto e isto") e devolve
   PROPOSTAS de ajuste ao plano do dia. NÃO escreve no plano: é a app
   que mostra as propostas e só grava as que a pessoa aceitar.

   O contexto monta-se aqui, com dados frescos: o plano do dia (da BD),
   o estado ao vivo (api.themeparks.wiki: esperas, paradas, sessões de
   hoje), o horário dos parques, a chuva (open-meteo). A app só manda o
   pedido, o dia, onde está (se souber) e os sítios no mapa (os mesmos
   que o mapa da app usa) e a lista das atrações próprias para a idade
   dela (CRIANCA, em app.js).

   Dois motores, escolhidos na app (Mais › IA), como no PlanoFerias:
   - "gemini" (por omissão): GEMINI_MODEL se existir, o ponteiro
     "gemini-flash-latest", outros flash descobertos na API e, em último
     caso, "gemini-flash-lite-latest". Só ponteiros/descoberta.
   - "claude": Claude Haiku 5.5, com structured outputs.

   As propostas validam-se aqui antes de voltar: nada mexe nos itens
   fixos (voos, ir e vir de Orly, check-in/out, as três refeições marcadas),
   nada fica em cima de um deles, nada no passado, e só se acrescentam
   atrações da lista de candidatos.

   Segundo modo, "encaixar" (o botão ✨ Onde encaixar? na folha de uma
   atração): a pessoa quer acrescentar ESSA atração e a IA diz onde, em
   até 3 opções (dia + hora, e, se for preciso, uns minutos a mais ou a
   menos em até 3 itens desse dia). Vê os dias que faltam: o plano, os
   horários da atração em cada dia, as esperas habituais por meia hora
   (disney.esperas, gravadas pela vigia), a chuva e a "janela livre" de
   cada dia (depois de chegar, antes de ir embora). Também não grava nada.

   Registo: cada pedido (ok ou erro) fica em `ia_uso.registos` (painel
   AI-API-Control): app 'disney', funcao 'disney-ia', funcionalidade
   'rever' ou 'encaixar', o modelo que respondeu e os tokens. Nunca guarda
   o texto do pedido. Declaradas no catálogo por db/ia_uso.sql.
   ============================================================ */

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SB_SRV = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SB_ANON = Deno.env.get("SUPABASE_ANON_KEY") || "";
const API = "https://api.themeparks.wiki/v1";
const GAPI = "https://generativelanguage.googleapis.com/v1beta";
const TZ = "Europe/Paris";
const PARQUES = [
  { cod: "dlp", id: "dae968d5-630d-4719-8b06-3d107e944401", nome: "Disneyland Park" },
  { cod: "daw", id: "ca888437-ebb4-4d50-aed2-d227f7096968", nome: "Disney Adventure World" },
];
const PARQUE_COD: Record<string, string> = Object.fromEntries(PARQUES.map((p) => [p.id, p.cod]));
// Teto positivo de raciocínio para o Gemini (nunca ilimitado — dava "200 vazio"
// nas funções irmãs). Quem pede está de pé no parque: pouco chega.
const THINKING_BUDGET = 2048;
const CLAUDE_MODELO = "claude-haiku-5-5";
const CLAUDE_EFFORT = "medium" as const;
const PRAZO_MS = 60_000;
const MAX_PROPOSTAS = 6;
const MAX_CANDIDATOS = 45;
const MAX_OPCOES = 3;     // encaixar: opções de dia + hora
const MAX_AJUSTES = 3;    // encaixar: itens desse dia que se podem mexer para caber
// Itens que a IA nunca mexe: as três refeições marcadas (meia pensão).
const RESTAURANTES_FIXOS = new Set([
  "3a91b818-cb5f-4900-b93e-c67e25f5956d", // Agrabah Café (qui 19:00)
  "8598d1c9-9693-4b10-a7a8-50077ba62a3f", // Captain Jack's (sex 19:00)
  "6528b0e3-0e49-44f8-a2ca-b135a4d267a4", // Bistrot Chez Rémy (sáb 12:30)
]);
const TIPOS = ["atracao", "espetaculo", "personagem", "refeicao", "pausa", "passeio", "outro"] as const;
const TIPOS_PLANO = new Set(["voo", "transporte", "hotel", "reserva", ...TIPOS]);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

class ErroIA extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}

// deno-lint-ignore no-explicit-any
type Qualquer = any;

/* ---------- pedido (vindo da app) ---------- */

const Ponto = z.tuple([z.number().min(48).max(49.5), z.number().min(2).max(3.5)]);
const Pedido = z.object({
  modo: z.enum(["rever", "encaixar"]).default("rever"),
  motor: z.enum(["gemini", "claude"]).default("gemini"),
  dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),           // rever: o dia a rever
  pedido: z.string().trim().max(1500).default(""),
  atalho: z.enum(["livre", "agora", "atrasados", "chuva", "sesta"]).default("livre"),
  // encaixar: a atração (ou espetáculo) que querem acrescentar
  entidade: z.object({
    id: z.string().regex(/^[\w-]{6,64}$/), nome: z.string().trim().min(1).max(120),
    tipo: z.enum(["atracao", "espetaculo"]), parque: z.enum(["dlp", "daw"]),
  }).optional(),
  posicao: Ponto.nullable().optional(),
  sitios: z.record(z.string(), Ponto).default({}),        // id do item → sítio no mapa
  locs: z.record(z.string(), Ponto).default({}),          // id da entidade → sítio no mapa
  crianca: z.record(z.string(), z.string().max(80)).default({}),   // atrações próprias para ela → nota
  frozen: z.array(z.string()).max(60).default([]),
  princesas: z.array(z.string()).max(60).default([]),
  so_contexto: z.boolean().optional(),   // testes (só com a chave de serviço): devolve o contexto, sem IA
}).superRefine((p, c) => {
  if (p.modo === "rever" && !p.dia) c.addIssue({ code: "custom", path: ["dia"], message: "falta o dia" });
  if (p.modo === "rever" && !p.pedido) c.addIssue({ code: "custom", path: ["pedido"], message: "falta o pedido" });
  if (p.modo === "encaixar" && !p.entidade) c.addIssue({ code: "custom", path: ["entidade"], message: "falta a atração" });
});
type Pedido = z.infer<typeof Pedido>;

/* ---------- utilitários ---------- */

function agoraEm(tz: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const hm = `${p.hour}:${p.minute}`;
  return { data: `${p.year}-${p.month}-${p.day}`, hm, min: hm2min(hm) };
}
function hm2min(hm: string | null | undefined): number {
  if (!hm) return NaN;
  const m = /^(\d{1,2}):(\d{2})/.exec(hm.trim());
  return m ? +m[1] * 60 + +m[2] : NaN;
}
const hmIso = (iso?: string) => (iso || "").slice(11, 16);
const dataIso = (iso?: string) => (iso || "").slice(0, 10);
const txt = (v: unknown) => (v == null ? "" : String(v)).trim();
const curto = (s: string | null | undefined, n: number) => { const t = txt(s); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const diaNome = (d: string) => SEMANA[new Date(d + "T12:00:00Z").getUTCDay()];

// Metros em linha reta; a pé com a pequena: 1,3 × a linha reta a ~4 km/h (como a app).
function metros(a: number[], b: number[]) {
  const r = Math.PI / 180;
  const x = (b[1] - a[1]) * r * Math.cos(((a[0] + b[0]) / 2) * r), y = (b[0] - a[0]) * r;
  return Math.sqrt(x * x + y * y) * 6371000;
}
const aPe = (a?: number[] | null, b?: number[] | null) => (a && b ? Math.max(1, Math.round((metros(a, b) * 1.3) / 67)) : null);

async function getJson<T>(url: string, ms = 8_000): Promise<T> {
  const r = await fetch(url, { headers: { "User-Agent": "disneyland-plano/1.0" }, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`${new URL(url).host}: HTTP ${r.status}`);
  return await r.json() as T;
}
async function rest<T>(path: string): Promise<T> {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    headers: { apikey: SB_SRV, Authorization: `Bearer ${SB_SRV}`, "Accept-Profile": "disney" },
    signal: AbortSignal.timeout(8_000),
  });
  if (!r.ok) throw new Error(`BD: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
  return await r.json() as T;
}

/* ---------- acesso (como na vigia: só quem está em disney.allowed_users) ---------- */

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
    rest<unknown[]>(`allowed_users?select=email&email=eq.${encodeURIComponent(email)}`),
    rest<{ valor: string }[]>("config?select=valor&chave=eq.admin_email"),
  ]);
  if (na.length || String(adm[0]?.valor || "").toLowerCase() === email) return email;
  return null;
}

/* ---------- dados do dia ---------- */

type Item = {
  id: number; dia: string; hora: string | null; fim: string | null; fuso: string; titulo: string;
  tipo: string; parque: string | null; entidade_id: string | null; nota: string | null; feito: boolean;
  nao_feito?: boolean;
};
type Live = {
  id: string; name: string; entityType: string; status?: string; parkId?: string;
  queue?: { STANDBY?: { waitTime?: number | null } }; showtimes?: { startTime?: string }[];
};

// Fixo: voos e o que está preso a eles (ir e vir de Orly, malas), check-in/out,
// o dia em Lisboa e as três refeições marcadas. O "Sair para o parque" de
// manhã não é fixo: se se atrasam, mexe-se.
function eFixo(it: Item): boolean {
  if (it.tipo === "voo" || it.parque === "aeroporto") return true;
  if (it.fuso === "Europe/Lisbon") return true;
  if (it.entidade_id && RESTAURANTES_FIXOS.has(it.entidade_id)) return true;
  if (it.tipo === "transporte" && /orly|aeroporto|cdg|roissy/i.test(it.titulo)) return true;
  return /check-?\s?(in|out)|malas/i.test(it.titulo);
}
// Feito: marcado na app, ou já ficou para trás (a app dá-o como feito pela
// hora, sem gravar), salvo se disseram "não fizemos" (nao_feito). Aqui chega
// a regra simples: meia hora depois de começar.
function feitoEf(it: Item, agora: { data: string; min: number }): boolean {
  if (it.feito) return true;
  if (it.nao_feito) return false;
  if (it.dia !== agora.data) return it.dia < agora.data;
  const m = hm2min(it.hora);
  return !isNaN(m) && agora.min >= m + (it.fuso === "Europe/Lisbon" ? 60 : 0) + 30;
}
// A janela que um item fixo ocupa (para nada ficar em cima dele).
function janelaFixa(it: Item): [number, number] | null {
  const a = hm2min(it.hora);
  if (isNaN(a) || it.fuso === "Europe/Lisbon") return null;
  const b = hm2min(it.fim);
  const dur = it.tipo === "refeicao" ? 75 : 30;
  return [a, !isNaN(b) && b > a ? b : a + dur];
}

async function lerLive(): Promise<Map<string, Live>> {
  const m = new Map<string, Live>();
  const rs = await Promise.all(PARQUES.map((p) => getJson<{ liveData: Live[] }>(`${API}/entity/${p.id}/live`)
    .then((l) => ({ p, l })).catch(() => null)));
  for (const x of rs) if (x) for (const e of x.l.liveData || []) m.set(e.id, { ...e, parkId: e.parkId || x.p.id });
  return m;
}
type HorarioParque = { abre?: string; fecha?: string; extra_magic?: string };
// O horário dos dois parques, por dia (o /schedule traz ~30 dias).
async function lerHorarios(): Promise<Record<string, Record<string, HorarioParque>>> {
  const out: Record<string, Record<string, HorarioParque>> = {};
  await Promise.all(PARQUES.map(async (p) => {
    try {
      const s = await getJson<{ schedule: { date: string; type: string; openingTime: string; closingTime: string }[] }>(
        `${API}/entity/${p.id}/schedule`);
      for (const e of s.schedule || []) {
        const h = ((out[e.date] ??= {})[p.cod] ??= {});
        if (e.type === "OPERATING") { h.abre = hmIso(e.openingTime); h.fecha = hmIso(e.closingTime); }
        else if (e.type === "EXTRA_HOURS") h.extra_magic = `${hmIso(e.openingTime)}–${hmIso(e.closingTime)}`;
      }
    } catch (_) { /* sem horário */ }
  }));
  for (const d of Object.keys(out)) for (const c of Object.keys(out[d])) if (!out[d][c].abre) delete out[d][c];
  return out;
}
async function lerHorario(dia: string) {
  return (await lerHorarios())[dia] ?? {};
}
async function lerMeteo(dia: string, deMin: number) {
  try {
    const m = await getJson<{ hourly: { time: string[]; precipitation_probability: number[]; precipitation: number[]; temperature_2m: number[] } }>(
      "https://api.open-meteo.com/v1/forecast?latitude=48.8722&longitude=2.7758"
      + "&hourly=precipitation_probability,precipitation,temperature_2m&timezone=Europe%2FParis"
      + `&start_date=${dia}&end_date=${dia}`);
    const h = m.hourly;
    return h.time.map((t, i) => ({ hora: hmIso(t), chuva_pct: h.precipitation_probability[i], mm: h.precipitation[i], temp: Math.round(h.temperature_2m[i]) }))
      .filter((x) => hm2min(x.hora) >= Math.max(7 * 60, deMin - 60) && hm2min(x.hora) <= 23 * 60);
  } catch (_) { return null; }
}

const sessoes = (e: Live | undefined, dia: string, desdeMin: number) =>
  e?.showtimes ? [...new Set(e.showtimes.filter((s) => dataIso(s.startTime) === dia).map((s) => hmIso(s.startTime)))]
    .filter((h) => h && hm2min(h) >= desdeMin).sort() : [];

async function montarContexto(p: Pedido) {
  const agora = agoraEm(TZ);
  const dia = p.dia!;
  const hoje = dia === agora.data;
  const desde = hoje ? agora.min - 20 : 0;
  const [plano, live, horario, meteo] = await Promise.all([
    rest<Item[]>(`plano?select=id,dia,hora,fim,fuso,titulo,tipo,parque,entidade_id,nota,feito,nao_feito&dia=eq.${dia}&order=hora.nullslast,ordem,id`),
    lerLive(),
    lerHorario(dia),
    lerMeteo(dia, hoje ? agora.min : 0),
  ]);
  if (!plano.length) throw new ErroIA("Não há nada no plano deste dia.", 400);

  const parquesDoDia = new Set<string>(plano.map((i) => i.parque).filter((x): x is string => x === "dlp" || x === "daw"));
  if (!parquesDoDia.size) { parquesDoDia.add("dlp"); parquesDoDia.add("daw"); }
  const vivo = (id: string | null) => (hoje && id ? live.get(id) : undefined);
  const fav = (id: string) => p.frozen.includes(id) ? "frozen" : p.princesas.includes(id) ? "princesas" : undefined;

  // O ponto de partida dos "a pé": onde está (GPS), senão o último item do plano
  // que já devia ter começado (hoje), senão o primeiro do dia com sítio.
  let ref: number[] | null = p.posicao ?? null;
  let refDesc = ref ? "a localização do telemóvel" : "";
  if (!ref) {
    const comSitio = plano.filter((i) => p.sitios[String(i.id)]);
    const atual = hoje ? [...comSitio].reverse().find((i) => !isNaN(hm2min(i.hora)) && hm2min(i.hora) <= agora.min) : undefined;
    const base = atual ?? comSitio[0];
    if (base) { ref = p.sitios[String(base.id)]; refDesc = `o sítio de "${base.titulo}"`; }
  }

  let antes: number[] | null = null;
  const itens = plano.map((i) => {
    const e = vivo(i.entidade_id);
    const sit = p.sitios[String(i.id)] ?? null;
    const o: Record<string, unknown> = {
      id: i.id, hora: i.hora ? i.hora.slice(0, 5) : null, fim: i.fim ? i.fim.slice(0, 5) : null,
      titulo: i.titulo, tipo: i.tipo, parque: i.parque, feito: feitoEf(i, agora), fixo: eFixo(i),
    };
    if (i.nao_feito) o.nao_feito = true;
    if (i.fuso === "Europe/Lisbon") o.hora_de_lisboa = true;
    if (i.nota) o.nota = curto(i.nota, 140);
    if (e) {
      o.estado = e.status;
      const q = e.queue?.STANDBY?.waitTime;
      if (q != null) o.espera_min = q;
      const s = sessoes(e, dia, desde);
      if (s.length) o.sessoes_hoje = s;
    }
    if (i.entidade_id && fav(i.entidade_id)) o.favorito = fav(i.entidade_id);
    if (sit && antes) { const m = aPe(antes, sit); if (m && m > 1) o.a_pe_do_anterior_min = m; }
    if (sit) antes = sit;
    return o;
  });

  // Candidatos: o que se pode acrescentar ou pôr no lugar de outra coisa.
  // Atrações só as próprias para ela (CRIANCA); espetáculos todos.
  const noPlano = new Set(plano.map((i) => i.entidade_id).filter(Boolean));
  const candidatos: Record<string, unknown>[] = [];
  for (const e of live.values()) {
    const cod = PARQUE_COD[e.parkId || ""];
    if (!cod || !parquesDoDia.has(cod) || noPlano.has(e.id)) continue;
    const show = e.entityType === "SHOW";
    if (!show && !(e.entityType === "ATTRACTION" && e.id in p.crianca)) continue;
    if (hoje && (e.status === "CLOSED" || e.status === "REFURBISHMENT")) continue;
    const s = sessoes(e, dia, hoje ? agora.min : 0);
    if (show && hoje && !s.length) continue;                 // espetáculo sem mais sessões hoje
    const pos = p.locs[e.id];
    const c: Record<string, unknown> = { id: e.id, nome: e.name, tipo: show ? "espetaculo" : "atracao", parque: cod };
    if (hoje) {
      if (e.status && e.status !== "OPERATING") c.estado = e.status;
      const q = e.queue?.STANDBY?.waitTime;
      if (q != null) c.espera_min = q;
      if (s.length) c.sessoes_hoje = s.slice(0, 8);
    }
    if (p.crianca[e.id]) c.nota = p.crianca[e.id];
    if (fav(e.id)) c.favorito = fav(e.id);
    const m = aPe(ref, pos);
    if (m) c.a_pe_min = m;
    candidatos.push(c);
  }
  candidatos.sort((a, b) => (Number(a.a_pe_min ?? 999) - Number(b.a_pe_min ?? 999))
    || (a.favorito ? -1 : 0) - (b.favorito ? -1 : 0));
  candidatos.splice(MAX_CANDIDATOS);

  const dados = {
    agora: { data: agora.data, hora: agora.hm, o_plano_e_de_hoje: hoje },
    dia: { data: dia, dia_da_semana: diaNome(dia), horario_dos_parques: horario },
    pedido: { texto: p.pedido, atalho: p.atalho === "livre" ? null : p.atalho },
    ponto_de_partida_dos_a_pe: refDesc || null,
    plano: itens,
    candidatos,
    chuva_por_hora: meteo,
    ao_vivo: hoje ? (live.size ? "sim" : "indisponível agora") : "não (o dia não é hoje: sem esperas nem sessões)",
  };
  return { agora, hoje, plano, live, horario, candidatos, dados };
}
type Ctx = Awaited<ReturnType<typeof montarContexto>>;

/* ---------- encaixar: onde pôr UMA atração nos dias que faltam ---------- */

type HorasEnt = { a?: string; f?: string; s: string[] };
// Os horários da atração em cada dia: abertura–fecho (atrações) ou as sessões
// (espetáculos: uma entrada por sessão), como na vigia.
async function lerHorasEnt(id: string): Promise<Record<string, HorasEnt> | null> {
  try {
    const d = await getJson<{ schedule?: { date: string; type: string; openingTime?: string; closingTime?: string }[] }>(
      `${API}/entity/${encodeURIComponent(id)}/schedule`);
    const out: Record<string, HorasEnt> = {};
    for (const x of d.schedule || []) {
      if (!x.openingTime) continue;
      const o = (out[x.date] ??= { s: [] });
      const a = hmIso(x.openingTime), f = hmIso(x.closingTime);
      if (x.type === "OPERATING") {
        if (!o.a || a < o.a) o.a = a;
        if (f && (!o.f || f > o.f)) o.f = f;
      } else if (!o.s.includes(a)) o.s.push(a);
    }
    for (const o of Object.values(out)) o.s.sort();
    return out;
  } catch (_) { return null; }
}
// A espera habitual por meia hora (hora de Paris), das esperas que a vigia
// grava: só as meias horas com 2 ou mais registos.
async function lerEsperas(id: string): Promise<{ dias: number; por_meia_hora: Record<string, number> } | null> {
  try {
    const rs = await rest<{ quando: string; espera: number }[]>(
      `esperas?select=quando,espera&entidade_id=eq.${encodeURIComponent(id)}&order=quando.desc&limit=5000`);
    if (!rs.length) return null;
    const f = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const meias = new Map<number, number[]>(), dias = new Set<string>();
    for (const r of rs) {
      const p = Object.fromEntries(f.formatToParts(new Date(r.quando)).map((x) => [x.type, x.value]));
      dias.add(`${p.year}-${p.month}-${p.day}`);
      const k = Math.floor((+p.hour * 60 + +p.minute) / 30);
      if (!meias.has(k)) meias.set(k, []);
      meias.get(k)!.push(r.espera);
    }
    const por: Record<string, number> = {};
    for (const [k, v] of [...meias].sort((a, b) => a[0] - b[0])) {
      if (v.length < 2) continue;
      por[`${String(Math.floor(k / 2)).padStart(2, "0")}:${k % 2 ? "30" : "00"}`] = Math.round(v.reduce((a, b) => a + b, 0) / v.length);
    }
    return Object.keys(por).length ? { dias: dias.size, por_meia_hora: por } : null;
  } catch (_) { return null; }
}
// As horas com chuva provável (≥40 %), por dia.
async function lerChuvaDias(de: string, ate: string): Promise<Record<string, string[]> | null> {
  try {
    const m = await getJson<{ hourly: { time: string[]; precipitation_probability: number[] } }>(
      "https://api.open-meteo.com/v1/forecast?latitude=48.8722&longitude=2.7758"
      + `&hourly=precipitation_probability&timezone=Europe%2FParis&start_date=${de}&end_date=${ate}`);
    const out: Record<string, string[]> = {};
    m.hourly.time.forEach((t, i) => {
      const h = hm2min(hmIso(t)), pct = m.hourly.precipitation_probability[i];
      if (h >= 8 * 60 && h <= 22 * 60 && pct >= 40) (out[dataIso(t)] ??= []).push(`${hmIso(t)} (${pct}%)`);
    });
    return out;
  } catch (_) { return null; }
}
const min2hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

// A janela livre de um dia: depois do último fixo que vem antes do primeiro
// item no parque (chegar, check-in) e antes do primeiro fixo que vem depois do
// último (ir buscar as malas, ir para Orly). Dias sem nada nos parques: null.
function janelaLivre(itens: Item[]): [number, number] | null {
  const noParque = itens.filter((i) => !eFixo(i) && (i.parque === "dlp" || i.parque === "daw") && !isNaN(hm2min(i.hora)));
  if (!noParque.length) return null;
  const prim = hm2min(noParque[0].hora), ult = hm2min(noParque[noParque.length - 1].hora);
  let de = 0, ate = 24 * 60;
  for (const i of itens) {
    if (!eFixo(i)) continue;
    const w = janelaFixa(i);
    if (!w) continue;
    if (w[0] < prim) de = Math.max(de, w[1]);
    else if (w[0] > ult) ate = Math.min(ate, w[0]);
  }
  return [de, ate];
}

async function montarEncaixe(p: Pedido) {
  const agora = agoraEm(TZ);
  const ent = p.entidade!;
  const plano = await rest<Item[]>(`plano?select=id,dia,hora,fim,fuso,titulo,tipo,parque,entidade_id,nota,feito,nao_feito&dia=gte.${agora.data}&order=dia,hora.nullslast,ordem,id`);
  const porDia = new Map<string, Item[]>();
  for (const i of plano) { if (!porDia.has(i.dia)) porDia.set(i.dia, []); porDia.get(i.dia)!.push(i); }

  const hojeNaViagem = porDia.has(agora.data);
  const [horarios, horasEnt, esperas, chuva, live] = await Promise.all([
    lerHorarios(), lerHorasEnt(ent.id), ent.tipo === "atracao" ? lerEsperas(ent.id) : Promise.resolve(null),
    porDia.size ? lerChuvaDias([...porDia.keys()][0], [...porDia.keys()].at(-1)!) : Promise.resolve(null),
    hojeNaViagem ? lerLive() : Promise.resolve(new Map<string, Live>()),
  ]);
  const loc = p.locs[ent.id] ?? null;
  const fav = (id: string) => p.frozen.includes(id) ? "frozen" : p.princesas.includes(id) ? "princesas" : undefined;

  // Os dias em que dá: com tempo nos parques, a atração aberta (se se sabe) e,
  // se for hoje, ainda com janela à frente.
  const dias: { data: string; janela: [number, number]; itens: Item[]; horas: HorasEnt | null; parque: HorarioParque | null }[] = [];
  for (const [d, itens] of porDia) {
    const j = janelaLivre(itens);
    if (!j) continue;
    const pq = horarios[d]?.[ent.parque] ?? null;
    let [de, ate] = j;
    if (pq?.abre) {
      const emt = pq.extra_magic ? hm2min(pq.extra_magic.slice(0, 5)) : NaN;
      de = Math.max(de, isNaN(emt) ? hm2min(pq.abre) : Math.min(emt, hm2min(pq.abre)));
      if (pq.fecha) ate = Math.min(ate, hm2min(pq.fecha));
    }
    if (d === agora.data) de = Math.max(de, agora.min + 5);
    const h = horasEnt ? (horasEnt[d] ?? null) : null;
    if (ate - de < 20) continue;
    if (horasEnt && Object.keys(horasEnt).some((k) => k >= d) && !h) continue;   // a atração não abre nesse dia
    dias.push({ data: d, janela: [de, ate], itens, horas: h, parque: pq });
  }
  if (!plano.length) throw new ErroIA("A viagem já acabou: não há dias à frente no plano.", 400);
  if (!dias.length) throw new ErroIA(`Não há nenhum dia à frente com tempo nos parques e ${ent.nome} aberta.`, 400);

  const vivo = live.get(ent.id);
  const noPlano = plano.filter((i) => i.entidade_id === ent.id);
  const atracao: Record<string, unknown> = {
    id: ent.id, nome: ent.nome, tipo: ent.tipo, parque: ent.parque,
    na_lista_dela: ent.tipo === "espetaculo" || ent.id in p.crianca,
  };
  if (p.crianca[ent.id]) atracao.nota = p.crianca[ent.id];
  if (fav(ent.id)) atracao.favorito = fav(ent.id);
  if (noPlano.length) {
    atracao.ja_no_plano = noPlano.map((i) => `${i.dia} ${i.hora ? i.hora.slice(0, 5) : "sem hora"}`
      + (i.nao_feito ? " (não chegaram a fazer: é para voltar a encaixar)" : feitoEf(i, agora) ? " (feita)" : ""));
  }
  if (ent.tipo === "atracao") atracao.esperas_habituais = esperas
    ? { ...esperas, nota: "minutos de fila em média a essa meia hora (de dias normais: num sábado pode ser mais)" } : "ainda sem histórico";
  if (vivo && hojeNaViagem) {
    atracao.agora = { estado: vivo.status, espera_min: vivo.queue?.STANDBY?.waitTime ?? null, sessoes_hoje: sessoes(vivo, agora.data, agora.min) };
  }

  const diasCtx = dias.map((d) => {
    const hoje = d.data === agora.data;
    const sess = hoje && vivo ? sessoes(vivo, d.data, 0) : [];
    const h = d.horas;
    let antes: number[] | null = null;
    const itens = d.itens.map((i) => {
      const sit = p.sitios[String(i.id)] ?? null;
      const o: Record<string, unknown> = {
        id: i.id, hora: i.hora ? i.hora.slice(0, 5) : null, titulo: i.titulo, tipo: i.tipo, parque: i.parque, fixo: eFixo(i),
      };
      if (i.fim) o.fim = i.fim.slice(0, 5);
      if (feitoEf(i, agora)) o.feito = true;
      if (i.nao_feito) o.nao_feito = true;
      if (i.fuso === "Europe/Lisbon") o.hora_de_lisboa = true;
      if (i.nota) o.nota = curto(i.nota, 90);
      const m = aPe(sit, loc);
      if (m) o.a_pe_ate_a_atracao_min = m;
      if (sit && antes) { const x = aPe(antes, sit); if (x && x > 1) o.a_pe_do_anterior_min = x; }
      if (sit) antes = sit;
      return o;
    });
    const c: Record<string, unknown> = {
      data: d.data, dia_da_semana: diaNome(d.data), e_hoje: hoje,
      janela_livre: { de: min2hm(d.janela[0]), ate: min2hm(d.janela[1]) },
      horario_do_parque: d.parque,
    };
    if (ent.tipo === "espetaculo") c.sessoes = sess.length ? sess : (h?.s ?? "desconhecidas");
    else c.horario_da_atracao = h?.a && h?.f ? `${h.a}–${h.f}` : "desconhecido (usa o do parque)";
    if (chuva) c.chuva_provavel = chuva[d.data]?.length ? chuva[d.data] : "pouca ou nenhuma";
    c.plano = itens;
    return c;
  });

  const dados = {
    agora: { data: agora.data, hora: agora.hm },
    parques: {
      dlp: "Disneyland Park", daw: "Disney Adventure World (o antigo Walt Disney Studios)",
      hotel: "Hotel Cheyenne (~20 min a pé dos parques)", nota: "os dois parques são lado a lado: ~5–10 min a pé entre as entradas",
    },
    pedido: p.pedido ? { preferencia: p.pedido } : null,
    atracao,
    sitio_da_atracao_conhecido: !!loc,
    dias: diasCtx,
  };
  return { agora, plano, dias, ent, live, horasEnt, dados };
}
type CtxEnc = Awaited<ReturnType<typeof montarEncaixe>>;

/* ---------- o prompt ---------- */

const SYSTEM = `És o assistente do plano de uma família portuguesa na Disneyland Paris (10–13 de dezembro de 2026): dois adultos e uma filha de 3 anos e meio, fã de Frozen e de princesas. Ficam no Hotel Cheyenne, com meia pensão. Respondes em português de Portugal.

Recebes o plano do dia, o que está a acontecer agora nos parques (esperas, atrações paradas, sessões dos espetáculos de hoje), o horário dos parques, a chuva prevista hora a hora e o pedido de quem está a usar a app. Propões AJUSTES ao plano — não reescreves o dia todo.

Regras:
1. Itens com "fixo": true (voos, ir e vir do aeroporto, malas, check-in/out e as três refeições reservadas) nunca se mexem, e nada se marca em cima deles. Conta com o tempo a pé para lá chegar a horas (um jantar marcado às 19:00 quer dizer estar à porta às 19:00).
2. Para acrescentar uma atração ou espetáculo, ou trocar por um, usa SÓ os "candidatos" (pelo id). Já estão filtrados para a idade dela; respeita a "nota" (altura mínima, "pode assustar"). Podes também acrescentar itens sem entidade (lanche, pausa, passeio, casa de banho) com entidade_id null.
3. Usa as esperas e as sessões reais: nada de atrações paradas ou fechadas, nem espetáculos fora das sessões de hoje. Com chuva, prefere interiores e espetáculos cobertos. Sem dados ao vivo, usa o bom senso e diz que as esperas não são conhecidas.
4. A pé com uma criança: usa os minutos "a_pe_min" (a partir do ponto de partida) e "a_pe_do_anterior_min". Uma criança de 3 anos cansa-se: não enchas o dia; a sesta depois do almoço, se estiver no plano, mantém-se, salvo se o pedido disser o contrário.
5. Horas em HH:MM, hora de Paris. Se o plano é de hoje, nada antes de "agora". Respeita a abertura e o fecho de cada parque.
6. "Vou agora ao X" / "estamos no X": estão lá agora. Se X está no plano, move-o para agora e ajusta o que vem a seguir; se não está, acrescenta-o agora (dos candidatos). O que ficou para trás conta como feito ("feito": true), salvo "nao_feito": true — não chegaram a fazer: se couber e fizer sentido, passa-o para mais tarde ("mover"); senão deixa-o estar (já está riscado no plano).
7. Poucas propostas e boas (no máximo ${MAX_PROPOSTAS}), da mais importante para a menos. Se o plano está bem, devolve a lista vazia e di-lo no resumo.
8. "motivo": uma frase curta (até ~100 caracteres) a dizer porquê, com números quando os há ("55 min agora; às 15:00 costuma baixar"). "resumo": 1–2 frases. "avisos": só o que vale a pena saber e não é uma proposta.

Ações:
- "mover": item_id + a nova hora.
- "remover": item_id.
- "trocar": item_id + o novo titulo / entidade_id / tipo (e a hora, se mudar).
- "adicionar": hora + titulo (+ entidade_id e tipo, se for um candidato).`;

const FORMATO_GEMINI = `

Formato da resposta: só um objeto JSON, sem texto à volta:
{"resumo": "...", "propostas": [{"acao": "mover" | "remover" | "trocar" | "adicionar", "item_id": número ou null, "hora": "HH:MM" ou null, "titulo": "..." ou null, "entidade_id": "..." ou null, "tipo": "atracao" | "espetaculo" | "personagem" | "refeicao" | "pausa" | "passeio" | "outro" ou null, "motivo": "..."}], "avisos": ["..."]}`;

const mensagemDe = (ctx: Ctx) => "Dados (JSON):\n" + JSON.stringify(ctx.dados) + "\n\nPropõe os ajustes ao plano para o pedido acima e devolve só o JSON pedido.";

const PropostaZ = z.object({
  acao: z.enum(["mover", "remover", "trocar", "adicionar"]),
  item_id: z.number().int().nullable(),
  hora: z.string().nullable(),
  titulo: z.string().nullable(),
  entidade_id: z.string().nullable(),
  tipo: z.enum(TIPOS).nullable(),
  motivo: z.string(),
});
const RespostaZ = z.object({ resumo: z.string(), propostas: z.array(PropostaZ), avisos: z.array(z.string()) });

/* ---------- validar o que a IA propôs ---------- */

type Proposta = {
  acao: "mover" | "remover" | "trocar" | "adicionar"; item_id: number | null; hora: string | null;
  titulo: string | null; entidade_id: string | null; tipo: string | null; parque: string | null; motivo: string;
  antes: { hora: string | null; titulo: string } | null;
};

function extrairJson(t: string): unknown | null {
  const s = String(t || "").trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  if (!s) return null;
  try { return JSON.parse(s); } catch (_) { /* segue */ }
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch (_) { return null; }
}
function horaValida(v: unknown): string | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(txt(v));
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return `${m[1].padStart(2, "0")}:${m[2]}`;
}

function validar(j: Qualquer, ctx: Ctx) {
  if (!j || typeof j !== "object" || !Array.isArray(j.propostas)) return null;
  const porId = new Map(ctx.plano.map((i) => [i.id, i]));
  const cands = new Map(ctx.candidatos.map((c) => [String(c.id), c]));
  const fixos = ctx.plano.filter(eFixo).map((i) => ({ i, w: janelaFixa(i) })).filter((x) => x.w);
  const avisos: string[] = (Array.isArray(j.avisos) ? j.avisos : []).map(txt).filter(Boolean).slice(0, 4);
  const rejeitadas: string[] = [];
  const parquePrincipal = [...ctx.plano].reverse().find((i) => i.parque === "dlp" || i.parque === "daw")?.parque ?? null;
  const vistos = new Set<string>();
  const out: Proposta[] = [];

  const chocaComFixo = (hm: string, ignorar?: number) => {
    const m = hm2min(hm);
    return fixos.find((x) => x.i.id !== ignorar && m >= x.w![0] && m < x.w![1])?.i;
  };
  for (const p of j.propostas) {
    if (!p || typeof p !== "object" || out.length >= MAX_PROPOSTAS) continue;
    const acao = txt(p.acao).toLowerCase();
    if (!["mover", "remover", "trocar", "adicionar"].includes(acao)) { rejeitadas.push("ação desconhecida"); continue; }
    const id = p.item_id == null || txt(p.item_id) === "" ? null : Number(p.item_id);
    const it = id != null ? porId.get(id) : undefined;
    let hora = horaValida(p.hora);
    let titulo = txt(p.titulo) || null;
    let ent = txt(p.entidade_id) || null;
    let tipo = TIPOS_PLANO.has(txt(p.tipo)) ? txt(p.tipo) : null;
    let parque: string | null = null;
    const motivo = curto(p.motivo, 160);

    if (acao !== "adicionar") {
      if (!it) { rejeitadas.push(`item ${id ?? "?"} não existe`); continue; }
      if (eFixo(it)) { rejeitadas.push(`"${it.titulo}" é fixo`); continue; }
    }
    if (acao === "mover") {
      if (!hora) { rejeitadas.push("mover sem hora"); continue; }
      if (it!.hora && it!.hora.slice(0, 5) === hora) continue;
    }
    if (acao === "trocar" || acao === "adicionar") {
      if (ent && !cands.has(ent) && !(it && it.entidade_id === ent)) ent = null;   // só candidatos
      const c = ent ? cands.get(ent) : undefined;
      if (c) { titulo = titulo || txt(c.nome); tipo = tipo || txt(c.tipo); parque = txt(c.parque) || null; }
      if (!titulo) { rejeitadas.push("sem título"); continue; }
      if (acao === "adicionar") {
        if (!hora) { rejeitadas.push("adicionar sem hora"); continue; }
        tipo = tipo || "outro";
        parque = parque || parquePrincipal;
      } else {
        if (!ent && it!.entidade_id && titulo === it!.titulo) ent = it!.entidade_id;
        tipo = tipo || it!.tipo;
        parque = parque || it!.parque;
        if (hora && it!.hora && it!.hora.slice(0, 5) === hora) hora = null;
      }
    }
    if (hora) {
      if (ctx.hoje && hm2min(hora) < ctx.agora.min - 10) { rejeitadas.push(`${hora} já passou`); continue; }
      const f = chocaComFixo(hora, it?.id);
      if (f) { rejeitadas.push(`${hora} choca com "${f.titulo}"`); avisos.push(`Não propus nada para as ${hora}: é a hora de "${f.titulo}".`); continue; }
    }
    const chave = `${acao}|${id ?? titulo}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    out.push({
      acao: acao as Proposta["acao"], item_id: it ? it.id : null, hora, motivo,
      titulo: acao === "mover" || acao === "remover" ? null : titulo,
      entidade_id: acao === "mover" || acao === "remover" ? null : ent,
      tipo: acao === "mover" || acao === "remover" ? null : tipo,
      parque: acao === "mover" || acao === "remover" ? null : parque,
      antes: it ? { hora: it.hora ? it.hora.slice(0, 5) : null, titulo: it.titulo } : null,
    });
  }
  return { resumo: curto(j.resumo, 400), propostas: out, avisos: [...new Set(avisos)], rejeitadas };
}

/* ---------- encaixar: o prompt, o formato e a validação ---------- */

const SYSTEM_ENCAIXAR = `És o assistente do plano de uma família portuguesa na Disneyland Paris (10–13 de dezembro de 2026): dois adultos e uma filha de 3 anos e meio, fã de Frozen e de princesas. Ficam no Hotel Cheyenne, com meia pensão. Respondes em português de Portugal.

Querem acrescentar UMA atração (ou espetáculo) ao plano e perguntam onde encaixa melhor. Recebes a atração (o sítio, as esperas habituais por meia hora, se é para a idade dela), e, para cada dia que falta: a janela livre, o horário do parque e da atração (ou as sessões, num espetáculo), a chuva provável e o plano desse dia, com os minutos a pé de cada item até à atração. Propões ATÉ ${MAX_OPCOES} opções (dia + hora), da melhor para a pior, em dias ou horas diferentes.

Regras:
1. Só dentro da "janela_livre" do dia e com a atração aberta (entre a abertura e o fecho; num espetáculo, só a uma das "sessoes"). Se o dia é hoje, nada antes de "agora".
2. Itens com "fixo": true (voos, ir e vir do aeroporto, malas, check-in/out e as três refeições reservadas) não se mexem e nada se marca em cima deles. Conta com o caminho a pé para lá chegar a horas.
3. Encaixa num intervalo entre dois itens, de preferência perto (a pé) do de antes ou do de depois: com uma criança de 3 anos, quanto menos andar, melhor. Os minutos a pé de cada item até à atração estão em "a_pe_ate_a_atracao_min" (valem também de um parque para o outro: são lado a lado). Uma atração ocupa a espera habitual a essa hora + ~10 min + o caminho; um espetáculo, ~30 min. Prefere as horas com menos fila.
4. Nada por cima de outro item nem da sesta. Se for preciso para caber, usa "ajustes": mudar a hora de até ${MAX_AJUSTES} itens NÃO fixos desse dia, poucos minutos (≤30). Sem ajustes, "ajustes": [].
5. Se já está no plano ou já foi feita, di-lo no resumo (dia e hora) e propõe outra vez só se fizer sentido (repetir uma favorita é normal). Se "ja_no_plano" diz que não chegaram a fazer, é isso que pedem: voltar a encaixá-la (o "pedido" diz porquê, se o disseram — por ex. uma fila enorme pede outra hora). Chama os parques pelos nomes em "parques".
6. Se "na_lista_dela" é false, avisa (nos "avisos") que pode não ser para ela (altura mínima, pode assustar) e propõe na mesma.
7. Com chuva provável e uma atração ao ar livre, prefere outra hora ou outro dia.
8. "motivo": uma frase curta (até ~120 caracteres) com números ("a 3 min do Peter Pan; às 9:30 costuma ter ~15 min de fila"). "resumo": 1–2 frases. "avisos": só o que vale a pena saber.`;

const FORMATO_GEMINI_ENCAIXAR = `

Formato da resposta: só um objeto JSON, sem texto à volta:
{"resumo": "...", "opcoes": [{"dia": "AAAA-MM-DD", "hora": "HH:MM", "motivo": "...", "ajustes": [{"item_id": número, "hora": "HH:MM", "motivo": "..."}]}], "avisos": ["..."]}`;

const EncaixeZ = z.object({
  resumo: z.string(),
  opcoes: z.array(z.object({
    dia: z.string(), hora: z.string(), motivo: z.string(),
    ajustes: z.array(z.object({ item_id: z.number().int(), hora: z.string(), motivo: z.string() })),
  })),
  avisos: z.array(z.string()),
});

type Ajuste = { item_id: number; hora: string; motivo: string; antes: { hora: string | null; titulo: string } };
type Opcao = { dia: string; hora: string; motivo: string; ajustes: Ajuste[] };

function validarEncaixe(j: Qualquer, ctx: CtxEnc) {
  if (!j || typeof j !== "object" || !Array.isArray(j.opcoes)) return null;
  const avisos: string[] = (Array.isArray(j.avisos) ? j.avisos : []).map(txt).filter(Boolean).slice(0, 4);
  const rejeitadas: string[] = [];
  const out: Opcao[] = [];
  const vistos = new Set<string>();
  const show = ctx.ent.tipo === "espetaculo";
  for (const o of j.opcoes) {
    if (!o || typeof o !== "object" || out.length >= MAX_OPCOES) continue;
    const d = ctx.dias.find((x) => x.data === txt(o.dia));
    let hora = horaValida(o.hora);
    if (!d) { rejeitadas.push(`dia ${txt(o.dia) || "?"} fora dos que dão`); continue; }
    if (!hora) { rejeitadas.push("sem hora"); continue; }
    // Espetáculo: só às sessões (acerta para a mais perto, até 10 min).
    const vivo = d.data === ctx.agora.data ? ctx.live.get(ctx.ent.id) : undefined;
    const sess = show ? (vivo && sessoes(vivo, d.data, 0).length ? sessoes(vivo, d.data, 0) : d.horas?.s ?? []) : [];
    if (show && sess.length && !sess.includes(hora)) {
      const m = hm2min(hora);
      const perto = sess.reduce((b, t) => (Math.abs(hm2min(t) - m) < Math.abs(hm2min(b) - m) ? t : b));
      if (Math.abs(hm2min(perto) - m) > 10) { rejeitadas.push(`${hora}: não há sessão`); continue; }
      hora = perto;
    }
    const m = hm2min(hora);
    // (um espetáculo pode ser mesmo ao fecho: o do castelo e o do lago são)
    if (m < d.janela[0] - 5 || m > d.janela[1] - (show ? 0 : 15)) { rejeitadas.push(`${d.data} ${hora}: fora da janela livre`); continue; }
    if (!show && d.horas?.a && d.horas?.f && (m < hm2min(d.horas.a) || m > hm2min(d.horas.f) - 10)) {
      rejeitadas.push(`${d.data} ${hora}: a atração está fechada`); continue;
    }
    // Os ajustes: só itens não fixos desse dia, por fazer, e para uma hora que sirva.
    const porId = new Map(d.itens.map((i) => [i.id, i]));
    const fixos = d.itens.filter(eFixo).map((i) => ({ i, w: janelaFixa(i) })).filter((x) => x.w);
    const choca = (hm: string, ignorar?: number) => { const x = hm2min(hm); return fixos.find((f) => f.i.id !== ignorar && x >= f.w![0] && x < f.w![1])?.i; };
    const ajustes: Ajuste[] = [];
    for (const a of Array.isArray(o.ajustes) ? o.ajustes : []) {
      if (ajustes.length >= MAX_AJUSTES) break;
      const it = porId.get(Number(a?.item_id));
      const h = horaValida(a?.hora);
      if (!it || !h || eFixo(it) || feitoEf(it, ctx.agora) || it.nao_feito) { rejeitadas.push(`ajuste ao item ${a?.item_id ?? "?"} inválido`); continue; }
      if (it.hora && it.hora.slice(0, 5) === h) continue;
      if (d.data === ctx.agora.data && hm2min(h) < ctx.agora.min) { rejeitadas.push(`ajuste para ${h}: já passou`); continue; }
      if (choca(h, it.id)) { rejeitadas.push(`ajuste para ${h}: choca com um fixo`); continue; }
      if (ajustes.some((x) => x.item_id === it.id)) continue;
      ajustes.push({ item_id: it.id, hora: h, motivo: curto(a?.motivo, 120), antes: { hora: it.hora ? it.hora.slice(0, 5) : null, titulo: it.titulo } });
    }
    const f = choca(hora);
    if (f) { rejeitadas.push(`${hora} choca com "${f.titulo}"`); continue; }
    // Nada à mesma hora que outro item por fazer (a menos que um ajuste o tire de lá).
    const horaDe = (i: Item) => ajustes.find((x) => x.item_id === i.id)?.hora ?? (i.hora ? i.hora.slice(0, 5) : null);
    const igual = d.itens.find((i) => !feitoEf(i, ctx.agora) && !i.nao_feito && i.tipo !== "reserva" && horaDe(i) === hora);
    if (igual) { rejeitadas.push(`${d.data} ${hora}: já lá está "${igual.titulo}"`); continue; }
    const k = `${d.data} ${hora}`;
    if (vistos.has(k)) continue;
    vistos.add(k);
    out.push({ dia: d.data, hora, motivo: curto(o.motivo, 160), ajustes });
  }
  return { resumo: curto(j.resumo, 400), opcoes: out, avisos: [...new Set(avisos)], rejeitadas };
}

/* ---------- registo central (ia_uso), como no PlanoFerias ---------- */

type Uso = { entrada: number; saida: number; pensamento: number };
type Tentativa = { modelo: string; estado: number | string; uso?: Uso };
type Registo = { modelo: string | null; uso: Uso; tentativas: Tentativa[] };
const novoRegisto = (): Registo => ({ modelo: null, uso: { entrada: 0, saida: 0, pensamento: 0 }, tentativas: [] });
function somarUso(reg: Registo, u: Uso) { reg.uso.entrada += u.entrada; reg.uso.saida += u.saida; reg.uso.pensamento += u.pensamento; }

type Preco = { modelo: string; conta: string; eur_entrada_1m: number; eur_saida_1m: number; eur_pensamento_1m: number | null };
let _precos: { precos: Preco[]; cambio: Record<string, number> } | null = null;
async function tabelaPrecos(): Promise<typeof _precos> {
  if (_precos) return _precos;
  try {
    const h = { apikey: SB_SRV, Authorization: `Bearer ${SB_SRV}`, "Accept-Profile": "ia_uso" };
    const [rp, rc] = await Promise.all([
      fetch(`${SB_URL}/rest/v1/precos?select=modelo,conta,eur_entrada_1m,eur_saida_1m,eur_pensamento_1m`, { headers: h, signal: AbortSignal.timeout(5_000) }),
      fetch(`${SB_URL}/rest/v1/contas?select=conta,eur_por_unidade`, { headers: h, signal: AbortSignal.timeout(5_000) }),
    ]);
    if (!rp.ok || !rc.ok) return null;
    const precos = (await rp.json()) as Preco[];
    const cambio: Record<string, number> = {};
    for (const c of (await rc.json()) as { conta: string; eur_por_unidade: number }[]) cambio[c.conta] = Number(c.eur_por_unidade);
    _precos = { precos, cambio };
  } catch (_) { return null; }
  return _precos;
}
async function custoEstimadoEur(modelo: string | null, u: Uso): Promise<number | null> {
  const t = await tabelaPrecos();
  if (!t || !modelo) return null;
  const nome = modelo.split(" + ")[0].trim();
  const p = t.precos.find((x) => x.modelo === nome)
    ?? t.precos.filter((x) => x.modelo.includes("*") && new RegExp("^" + x.modelo.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$").test(nome))
      .sort((a, b) => b.modelo.length - a.modelo.length)[0];
  if (!p) return null;
  const naMoeda = (u.entrada * Number(p.eur_entrada_1m) + u.saida * Number(p.eur_saida_1m)
    + u.pensamento * Number(p.eur_pensamento_1m ?? p.eur_saida_1m)) / 1_000_000;
  return Math.round(naMoeda * (t.cambio[p.conta] ?? 1) * 1_000_000) / 1_000_000;
}
async function registarIaUso(a: {
  estado: "ok" | "erro"; reg: Registo; ms: number; quem: string | null; erro?: string;
  funcionalidade: "rever" | "encaixar"; detalhe: Record<string, unknown>;
}): Promise<number | null> {
  let custo: number | null = null;
  try {
    const u = a.reg.uso;
    custo = await custoEstimadoEur(a.reg.modelo, u);
    const r = await fetch(`${SB_URL}/rest/v1/registos`, {
      method: "POST",
      headers: { apikey: SB_SRV, Authorization: `Bearer ${SB_SRV}`, "Content-Type": "application/json", "Content-Profile": "ia_uso", Prefer: "return=minimal" },
      signal: AbortSignal.timeout(5_000),
      body: JSON.stringify({
        app: "disney", funcao: "disney-ia", funcionalidade: a.funcionalidade,
        estado: a.estado, modelo: a.reg.modelo, pesquisa_web: false,
        tokens_entrada: u.entrada || null, tokens_saida: u.saida || null, tokens_pensamento: u.pensamento || null,
        tokens_total: (u.entrada + u.saida + u.pensamento) || null,
        custo_estimado_eur: custo, duracao_ms: a.ms, quem: a.quem,
        erro: a.estado === "erro" ? (a.erro ?? "").slice(0, 500) || null : null,
        detalhe: { ...a.detalhe, pesquisa: false, tentativas: a.reg.tentativas, custo_estimado_eur: custo, ms: a.ms },
      }),
    });
    if (!r.ok) console.log("[disney-ia] ia_uso falhou:", r.status, (await r.text().catch(() => "")).slice(0, 200));
  } catch (e) {
    console.log("[disney-ia] ia_uso erro:", String((e as Error)?.message ?? e).slice(0, 200));
  }
  return custo;
}

/* ---------- a tarefa (rever ou encaixar), igual para os dois motores ---------- */

type Tarefa<T> = {
  system: string;            // o prompt de sistema (ao Gemini junta-se o formato)
  formato: string;           // o formato JSON, por extenso, para o Gemini
  schema: z.ZodType;         // o formato para os structured outputs do Claude
  textos: string[];          // a mensagem do utilizador
  validar: (j: unknown) => T | null;
};
const tarefaRever = (ctx: Ctx): Tarefa<NonNullable<ReturnType<typeof validar>>> => ({
  system: SYSTEM, formato: FORMATO_GEMINI, schema: RespostaZ,
  textos: [`Pedido: ${ctx.dados.pedido.texto}`, mensagemDe(ctx)],
  validar: (j) => validar(j, ctx),
});
const tarefaEncaixar = (ctx: CtxEnc): Tarefa<NonNullable<ReturnType<typeof validarEncaixe>>> => ({
  system: SYSTEM_ENCAIXAR, formato: FORMATO_GEMINI_ENCAIXAR, schema: EncaixeZ,
  textos: ["Dados (JSON):\n" + JSON.stringify(ctx.dados)
    + `\n\nOnde encaixar "${ctx.ent.nome}"? Devolve só o JSON pedido.`],
  validar: (j) => validarEncaixe(j, ctx),
});

/* ---------- Gemini (mesma escolha de modelo das funções irmãs) ---------- */

let _flash: string[] | null = null;
function rankFlash(names: string[]): string[] {
  const ok = [...new Set(names.filter((n) => n.includes("flash") && !/(lite|8b|image|tts|live|audio|embed|exp|preview|thinking)/.test(n)))];
  const score = (n: string) => n === "gemini-flash-latest" ? 100 : parseFloat(n.match(/^gemini-(\d+(?:\.\d+)?)-flash$/)?.[1] ?? "0");
  return ok.sort((a, b) => score(b) - score(a) || a.localeCompare(b));
}
async function descobrirFlash(key: string, signal: AbortSignal): Promise<string[]> {
  if (_flash) return _flash;
  try {
    const names: string[] = [];
    let page = "";
    for (let i = 0; i < 3; i++) {
      const r = await fetch(`${GAPI}/models?pageSize=200${page ? `&pageToken=${page}` : ""}`, { headers: { "x-goog-api-key": key }, signal });
      if (!r.ok) break;
      const d = await r.json();
      for (const m of d.models ?? []) {
        if ((m.supportedGenerationMethods ?? []).includes("generateContent")) names.push(String(m.name).replace(/^models\//, ""));
      }
      page = d.nextPageToken ?? "";
      if (!page) break;
    }
    const ranked = rankFlash(names);
    if (ranked.length) _flash = ranked;
  } catch (_) { /* fica só com os ponteiros */ }
  return _flash ?? [];
}

async function pedirGemini<T>(t: Tarefa<T>, key: string, reg: Registo): Promise<T> {
  const fim = Date.now() + PRAZO_MS;
  const corpoBase = {
    system_instruction: { parts: [{ text: t.system + t.formato }] },
    contents: [{ role: "user", parts: t.textos.map((text) => ({ text })) }],
  };
  const motivos: string[] = [];
  let chaveRecusada = false;
  const tentar = async (m: string, pensar: boolean): Promise<T | null> => {
    const resta = fim - Date.now();
    if (resta < 5_000) { motivos.push(`sem tempo (${m})`); return null; }
    reg.modelo = m;
    const generationConfig: Record<string, unknown> = { response_mime_type: "application/json" };
    if (pensar) generationConfig.thinkingConfig = { thinkingBudget: THINKING_BUDGET };
    let r: Response;
    try {
      r = await fetch(`${GAPI}/models/${m}:generateContent`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        signal: AbortSignal.timeout(resta), body: JSON.stringify({ ...corpoBase, generationConfig }),
      });
    } catch (e) {
      const motivo = e instanceof Error && e.name === "TimeoutError" ? "timeout" : "sem ligação";
      motivos.push(`${motivo} (${m})`); reg.tentativas.push({ modelo: m, estado: motivo });
      return null;
    }
    if (r.status === 400 && pensar) { reg.tentativas.push({ modelo: m, estado: "400 (repete sem raciocínio)" }); return await tentar(m, false); }
    if (r.status === 401 || r.status === 403) chaveRecusada = true;
    if (!r.ok) { motivos.push(`HTTP ${r.status} (${m})`); reg.tentativas.push({ modelo: m, estado: r.status }); return null; }
    const d = await r.json();
    const cand = d?.candidates?.[0];
    const um = d?.usageMetadata ?? {};
    const uso = { entrada: um.promptTokenCount ?? 0, saida: um.candidatesTokenCount ?? 0, pensamento: um.thoughtsTokenCount ?? 0 };
    somarUso(reg, uso);
    reg.tentativas.push({ modelo: m, estado: cand?.finishReason ?? 200, uso });
    const texto = (cand?.content?.parts ?? []).filter((x: Qualquer) => !x?.thought).map((x: Qualquer) => x?.text ?? "").join("").trim();
    if (!texto) { motivos.push(`${cand?.finishReason || d?.promptFeedback?.blockReason || "vazio"} (${m})`); return null; }
    const res = t.validar(extrairJson(texto));
    if (!res) { motivos.push(`resposta ilegível (${m})`); return null; }
    return res;
  };
  const tentados = new Set<string>();
  const correr = async (lista: (string | undefined)[]) => {
    for (const m of lista) {
      if (!m || tentados.has(m)) continue;
      tentados.add(m);
      const res = await tentar(m, true);
      if (res) return res;
      if (chaveRecusada) return null;
    }
    return null;
  };
  const res = await correr([Deno.env.get("GEMINI_MODEL"), "gemini-flash-latest"])
    ?? (chaveRecusada ? null : await correr(await descobrirFlash(key, AbortSignal.timeout(Math.max(1_000, Math.min(8_000, fim - Date.now()))))))
    ?? (chaveRecusada ? null : await correr([Deno.env.get("GEMINI_CHEAP_MODEL") || "gemini-flash-lite-latest"]));
  if (res) return res;
  if (chaveRecusada) throw new ErroIA("A chave GEMINI_API_KEY foi recusada pela Google.", 500);
  const soLimites = motivos.length > 0 && motivos.every((x) => x.startsWith("HTTP 429"));
  throw new ErroIA(soLimites ? "Limite de pedidos do Gemini atingido — tenta daqui a um minuto."
    : "O Gemini não respondeu como devia (" + motivos.join("; ") + "). Tenta outra vez ou muda para o Claude em Mais.", soLimites ? 429 : 502);
}

/* ---------- Claude Haiku (structured outputs) ---------- */

async function pedirClaude<T>(t: Tarefa<T>, key: string, reg: Registo): Promise<T> {
  reg.modelo = CLAUDE_MODELO;
  const client = new Anthropic({ apiKey: key, timeout: PRAZO_MS, maxRetries: 1 });
  let msg;
  try {
    const stream = client.messages.stream({
      model: CLAUDE_MODELO,
      max_tokens: 16000,
      output_config: { effort: CLAUDE_EFFORT, format: zodOutputFormat(t.schema) },
      system: t.system,
      messages: [{ role: "user", content: t.textos.map((text) => ({ type: "text" as const, text })) }],
    });
    msg = await stream.finalMessage();
  } catch (e) {
    reg.tentativas.push({ modelo: CLAUDE_MODELO, estado: e instanceof Anthropic.APIError ? (e.status ?? "erro") : "erro" });
    throw e;
  }
  const uso = { entrada: msg.usage.input_tokens ?? 0, saida: msg.usage.output_tokens ?? 0, pensamento: 0 };
  somarUso(reg, uso);
  reg.tentativas.push({ modelo: CLAUDE_MODELO, estado: msg.stop_reason ?? 200, uso });
  if (msg.stop_reason === "refusal") throw new ErroIA("O Claude recusou este pedido. Experimenta com o Gemini (Mais › IA).", 422);
  if (msg.stop_reason === "max_tokens") throw new ErroIA("A resposta ficou a meio. Tenta outra vez.", 502);
  const res = t.validar(msg.parsed_output);
  if (!res) throw new ErroIA("O Claude não devolveu um resultado válido. Tenta outra vez.", 502);
  return res;
}

function erroInfo(e: unknown): { status: number; msg: string } {
  if (e instanceof ErroIA) return { status: e.status, msg: e.message };
  if (e instanceof Anthropic.AuthenticationError) return { status: 500, msg: "A chave ANTHROPIC_API_KEY foi recusada pela Anthropic." };
  if (e instanceof Anthropic.PermissionDeniedError) return { status: 500, msg: "A chave da Anthropic não tem acesso ao Claude Haiku." };
  if (e instanceof Anthropic.RateLimitError) return { status: 429, msg: "Limite de pedidos do Claude atingido — tenta daqui a um minuto." };
  if (e instanceof Anthropic.BadRequestError) return { status: 400, msg: "A Anthropic recusou o pedido: " + e.message };
  if (e instanceof Anthropic.APIConnectionTimeoutError) return { status: 504, msg: "A IA demorou demasiado. Tenta outra vez." };
  if (e instanceof Anthropic.APIConnectionError) return { status: 502, msg: "Não foi possível contactar a Anthropic." };
  if (e instanceof Anthropic.APIError) return { status: 502, msg: `Erro da Anthropic (${e.status ?? "?"}): ${e.message}` };
  if (e instanceof Anthropic.AnthropicError) return { status: 502, msg: "O Claude devolveu uma resposta num formato inesperado. Tenta outra vez." };
  return { status: 500, msg: "Erro inesperado: " + (e instanceof Error ? e.message : String(e)) };
}

/* ---------- pedido HTTP ---------- */

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Método não suportado" }, 405);

  const tok = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!tok) return json({ error: "Sem sessão iniciada" }, 401);
  // A chave de serviço também entra (testes a partir da BD com o pg_net, como o
  // cron da vigia): fica no registo com quem = null e detalhe.servico = true.
  const servico = tok === SB_SRV || papelDoToken(tok) === "service_role";
  let quem: string | null = null;
  if (!servico) {
    try { quem = await pessoaAutorizada(tok); } catch (_) { return json({ error: "Não foi possível validar o acesso" }, 502); }
    if (!quem) return json({ error: "Esta conta não tem acesso ao plano da Disneyland" }, 403);
  }

  let corpo: unknown;
  try { corpo = await req.json(); } catch (_) { return json({ error: "Pedido inválido (JSON)" }, 400); }
  const v = Pedido.safeParse(corpo);
  if (!v.success) return json({ error: "Pedido inválido: " + v.error.issues.map((i) => i.path.join(".") + " " + i.message).join("; ") }, 400);
  const p = v.data;
  if (Object.keys(p.locs).length > 600 || Object.keys(p.sitios).length > 200 || Object.keys(p.crianca).length > 200) {
    return json({ error: "Pedido demasiado grande" }, 413);
  }

  const enc = p.modo === "encaixar";
  if (servico && p.so_contexto) {
    try { return json((enc ? await montarEncaixe(p) : await montarContexto(p)).dados); }
    catch (e) { const { status, msg } = erroInfo(e); return json({ error: msg }, status); }
  }

  // A partir daqui cada pedido fica no registo central, corra bem ou mal.
  const t0 = Date.now(), reg = novoRegisto();
  if (p.motor === "claude") reg.modelo = CLAUDE_MODELO;
  const detalhe: Record<string, unknown> = enc
    ? { funcionalidade: "encaixar", motor: p.motor, entidade_id: p.entidade!.id, tipo: p.entidade!.tipo, pedido_chars: p.pedido.length,
      com_posicao: !!p.posicao, ...(servico ? { servico: true } : {}) }
    : { funcionalidade: "rever", motor: p.motor, dia: p.dia, atalho: p.atalho,
      pedido_chars: p.pedido.length, com_posicao: !!p.posicao, ...(servico ? { servico: true } : {}) };
  const registar = (estado: "ok" | "erro", extra: Record<string, unknown>, erro?: string) =>
    registarIaUso({ estado, reg, ms: Date.now() - t0, quem, erro, funcionalidade: enc ? "encaixar" : "rever", detalhe: { ...detalhe, ...extra } });

  const keyNome = p.motor === "claude" ? "ANTHROPIC_API_KEY" : "GEMINI_API_KEY";
  const key = Deno.env.get(keyNome);
  if (!key) {
    const msg = `Falta configurar o segredo ${keyNome} (Supabase → Edge Functions → Secrets).`;
    await registar("erro", { passo: "sem_chave" }, msg);
    return json({ error: msg }, 500);
  }
  const pedir = <T,>(t: Tarefa<T>) => (p.motor === "claude" ? pedirClaude(t, key, reg) : pedirGemini(t, key, reg));
  const falhou = async (e: unknown, passo: string) => {
    const { status, msg } = erroInfo(e);
    if (passo === "ia" && !(e instanceof ErroIA)) console.error("[disney-ia] erro", e);
    await registar("erro", { passo }, msg);
    return json({ error: msg }, status);
  };

  if (enc) {
    let ctx: CtxEnc;
    try { ctx = await montarEncaixe(p); } catch (e) { return await falhou(e, "contexto"); }
    Object.assign(detalhe, { dias: ctx.dias.length, ao_vivo: ctx.live.size > 0, horarios_atracao: !!ctx.horasEnt });
    try {
      const res = await pedir(tarefaEncaixar(ctx));
      const custo = await registar("ok", { opcoes: res.opcoes.length, ajustes: res.opcoes.reduce((n, o) => n + o.ajustes.length, 0),
        rejeitadas: res.rejeitadas.length, avisos: res.avisos.length });
      return json({
        resumo: res.resumo, opcoes: res.opcoes, avisos: res.avisos, rejeitadas: res.rejeitadas.length,
        entidade: p.entidade, modelo: reg.modelo, custo_eur: custo, ms: Date.now() - t0,
      });
    } catch (e) { return await falhou(e, "ia"); }
  }

  let ctx: Ctx;
  try { ctx = await montarContexto(p); } catch (e) { return await falhou(e, "contexto"); }
  Object.assign(detalhe, { itens: ctx.plano.length, candidatos: ctx.candidatos.length, hoje: ctx.hoje, ao_vivo: ctx.hoje && ctx.live.size > 0 });

  try {
    const res = await pedir(tarefaRever(ctx));
    const porAcao: Record<string, number> = {};
    for (const x of res.propostas) porAcao[x.acao] = (porAcao[x.acao] ?? 0) + 1;
    const custo = await registar("ok", { propostas: res.propostas.length, por_acao: porAcao, rejeitadas: res.rejeitadas.length, avisos: res.avisos.length });
    return json({
      resumo: res.resumo, propostas: res.propostas, avisos: res.avisos, rejeitadas: res.rejeitadas.length,
      modelo: reg.modelo, custo_eur: custo, ms: Date.now() - t0,
    });
  } catch (e) { return await falhou(e, "ia"); }
});
