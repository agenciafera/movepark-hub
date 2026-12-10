// Edge Function: /prospect-price-research
// Robô diário de pesquisa de preço de concorrente (lote mapeado sem contrato).
//
// Desde 10/12/2026 ele pesquisa E publica. Para cada ficha brasileira sem preço ou perto de
// vencer:
//   1. acha o site: Google Places (websiteUri) e, se não servir, busca (Gemini com Google
//      Search). URL do próprio Google, de rede social ou de diretório é descartada;
//   2. lê a home e segue até três links do mesmo site que falam em preço (/tarifas,
//      /precos, /valores) ou que estão no sitemap.xml;
//   3. página que só carrega por JavaScript passa por um leitor que renderiza;
//   4. manda ao Gemini só a página que fala em real e recebe saída estruturada;
//   5. sem preço no site, procura o lote no índice público do xpark (CC BY 4.0);
//   6. valida (moeda, plausibilidade, valor no trecho, trecho na página, confiança,
//      variação contra o publicado). Passou, publica em prospect_location pela RPC
//      price_research_auto_apply. Não passou, fica pendente com o motivo, para revisão em
//      /manager/pesquisa-de-preco.
//
// Toda publicação guarda URL, instante, trecho, origem e o valor anterior (para desfazer).
// Toda falha grava `failure_kind`.
//
// O robots.txt NÃO é consultado (decisão do responsável pelo produto, 10/12/2026). O que
// continua valendo: nada de contornar login, captcha, bloqueio por IP ou ban. Página que
// recusa o acesso vira `fetch_blocked` e o robô segue para outra fonte. Há um intervalo
// mínimo entre duas requisições ao mesmo domínio.
//
// Chamada interna pelo pg_cron (pg_net), header x-price-research-key. verify_jwt = false.
// A chave mora só no Vault e é conferida no banco (`cron_key_matches`).
//
// POST /functions/v1/prospect-price-research  (header: x-price-research-key: <KEY>)
// body opcional: { prospect_location_id?: uuid, limit?: number, dry_run?: boolean }
//   dry_run: pesquisa e valida, mas não grava nem publica. Devolve o que faria.
// → { ok, candidates, published, review, failed, skipped, expired, results? }

// @ts-expect-error - Deno remote import
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { siteUrl } from "../_shared/site.ts";
import { avisarNoTelegram } from "../_shared/telegram.ts";
import {
  buildPrompt,
  buildPromptDeBusca,
  classificarSite,
  falhaMaisInformativa,
  htmlParaTexto,
  lerPolitica,
  linksDePreco,
  mediana,
  moedaEstrangeira,
  motivoSemPreco,
  PAGINAS_POR_SITE,
  paginaBloqueada,
  parseExtracao,
  precoNoIndice,
  RESPONSE_SCHEMA,
  selectCandidatos,
  temSinalDePreco,
  temValor,
  urlsDoSitemap,
  urlsDoTexto,
  validar,
  type Candidato,
  type Extracao,
  type FailureKind,
  type LinhaDoIndice,
  type Politica,
} from "./logic.ts";

const MODEL = "gemini-2.5-flash";
const UA = "MoveparkPriceBot/1.0";
/** Orçamento da passada. A Edge derruba a invocação em 150s. */
const BUDGET_MS = 125000;
/** Teto por ficha, para uma ficha lenta não comer a passada das outras. */
const FICHA_MS = 55000;
const PAGE_TIMEOUT_MS = 12000;
/** Intervalo mínimo entre duas requisições ao mesmo domínio. */
const INTERVALO_POR_DOMINIO_MS = 1500;
const EM_PARALELO = 3;
const INDICE_URL = "https://www.xpark.ai/precos.json";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

// @ts-expect-error - Deno env
const env = (k: string): string | undefined => Deno.env.get(k);

function userAgent(): string {
  return `${UA} (+${siteUrl()}/sobre)`;
}

const ultimaIda = new Map<string, number>();

/** Segura a requisição até passar o intervalo do domínio. Não sobrecarrega o site de ninguém. */
async function esperarDominio(url: string): Promise<void> {
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return;
  }
  const agora = Date.now();
  const livre = (ultimaIda.get(host) ?? 0) + INTERVALO_POR_DOMINIO_MS;
  ultimaIda.set(host, Math.max(agora, livre));
  if (livre > agora) await new Promise((r) => setTimeout(r, livre - agora));
}

type Pagina =
  | { ok: true; html: string; url: string }
  | { ok: false; kind: FailureKind; detalhe: string };

async function baixar(url: string, aceita = "text/html,application/xhtml+xml"): Promise<Pagina> {
  await esperarDominio(url);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": userAgent(), Accept: aceita, "Accept-Language": "pt-BR,pt;q=0.9" },
      redirect: "follow",
      signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
    });
    const corpo = await res.text();
    // Recusa de acesso não se contorna: registra e segue para outra fonte.
    if (paginaBloqueada(res.status, corpo)) {
      return { ok: false, kind: "fetch_blocked", detalhe: `O site recusou o acesso (${res.status}).` };
    }
    if (!res.ok) return { ok: false, kind: "fetch_error", detalhe: `O site respondeu ${res.status}.` };
    return { ok: true, html: corpo, url: res.url || url };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, kind: "fetch_error", detalhe: `Não deu para abrir o site (${msg.slice(0, 120)}).` };
  }
}

/**
 * Página que só monta o conteúdo por JavaScript, lida por um serviço que renderiza.
 *
 * Só é chamada quando o site respondeu 200 sem texto. Página que recusou o acesso nunca
 * passa por aqui: isto lê o que um navegador comum leria, não fura bloqueio.
 */
async function renderizar(url: string): Promise<string | null> {
  try {
    const res = await fetch(`https://r.jina.ai/${url}`, {
      headers: { Accept: "text/plain", "X-Return-Format": "text" },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return null;
    const texto = (await res.text()).trim();
    return texto.length >= 200 ? texto.slice(0, 20000) : null;
  } catch {
    return null;
  }
}

/** O site publicado pelo próprio lugar no Google. */
async function siteNoPlaces(
  placeId: string,
  googleKey: string,
): Promise<{ uri: string | null; invalido: boolean }> {
  const res = await fetch(
    `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=pt-BR&regionCode=BR`,
    {
      headers: {
        "X-Goog-Api-Key": googleKey,
        "X-Goog-FieldMask": "id,websiteUri",
        // Satisfaz a restrição por referrer quando a chave usada é a do projeto, igual ao
        // google-place-refresh.
        Referer: `${siteUrl()}/`,
      },
      signal: AbortSignal.timeout(10000),
    },
  );
  if (res.status === 400 || res.status === 404) return { uri: null, invalido: true };
  if (!res.ok) throw new Error(`Places ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const body = (await res.json()) as { websiteUri?: string };
  return { uri: body.websiteUri?.trim() || null, invalido: false };
}

async function gemini(apiKey: string, corpo: Record<string, unknown>): Promise<string> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(40000),
    },
  );
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const body = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const raw = (body.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
  if (!raw) throw new Error("Gemini devolveu resposta vazia");
  return raw;
}

/** Onde este lote publica preço, segundo a busca. Só devolve URL que serve como site. */
async function buscarSite(apiKey: string, nome: string, praca: string): Promise<string[]> {
  try {
    const texto = await gemini(apiKey, {
      contents: [{ role: "user", parts: [{ text: buildPromptDeBusca(nome, praca) }] }],
      tools: [{ google_search: {} }],
      generationConfig: { temperature: 0 },
    });
    return urlsDoTexto(texto, 2);
  } catch (e) {
    console.error(`price-research: busca de ${nome}: ${e instanceof Error ? e.message : e}`);
    return [];
  }
}

async function extrair(apiKey: string, nome: string, cidade: string, texto: string): Promise<Extracao> {
  const raw = await gemini(apiKey, {
    contents: [{ role: "user", parts: [{ text: buildPrompt(nome, cidade, texto) }] }],
    generationConfig: {
      // Extração, não redação: temperatura zero e resposta obrigatoriamente no esquema.
      temperature: 0,
      responseMimeType: "application/json",
      responseSchema: RESPONSE_SCHEMA,
    },
  });
  return parseExtracao(JSON.parse(raw));
}

type Ficha = Candidato & {
  researched_daily_brl: number | null;
  researched_weekly_brl: number | null;
  researched_biweekly_brl: number | null;
  researched_monthly_brl: number | null;
  destination: { name: string; code: string | null; country: string | null } | null;
};

type Achado = {
  extracao: Extracao;
  url: string;
  pagina: string | null;
  sourceType: "own_site" | "aggregated_index" | "official_table";
  viaBusca: boolean;
  fetchedAt: string;
};

type Resultado =
  | { tipo: "achado"; achado: Achado }
  | { tipo: "falha"; kind: FailureKind; nota: string; url: string | null };

/** Lê um site: a home e as páginas de preço que ela aponta. Para na primeira com valor. */
async function lerSite(
  site: string,
  ficha: Ficha,
  geminiKey: string,
  viaBusca: boolean,
  prazo: number,
): Promise<Resultado> {
  const falhas: { kind: FailureKind; nota: string; url: string }[] = [];
  const fila: string[] = [site];
  const vistas = new Set<string>();
  let sitemapLido = false;

  while (fila.length > 0 && vistas.size < PAGINAS_POR_SITE && Date.now() < prazo) {
    const url = fila.shift() as string;
    if (vistas.has(url)) continue;
    vistas.add(url);

    const pagina = await baixar(url);
    if (!pagina.ok) {
      falhas.push({ kind: pagina.kind, nota: pagina.detalhe, url });
      continue;
    }

    let texto = htmlParaTexto(pagina.html);
    if (texto.length < 200) {
      const renderizado = await renderizar(url);
      if (!renderizado) {
        falhas.push({
          kind: "spa_no_text",
          nota: "A página só carrega por JavaScript e não rendeu texto.",
          url,
        });
        continue;
      }
      texto = renderizado;
    }

    // Só a home alimenta a fila: seguir link de link vira rastreio, que não é o trabalho.
    if (url === site) {
      for (const l of linksDePreco(pagina.html, pagina.url)) if (!vistas.has(l)) fila.push(l);
    }

    if (!temSinalDePreco(texto)) {
      falhas.push({ kind: "no_price_page", nota: "A página não fala em preço em reais.", url });
      // Home sem preço e sem link de preço: o sitemap é a última pista dentro do site.
      if (url === site && fila.length === 0 && !sitemapLido) {
        sitemapLido = true;
        const mapa = await baixar(new URL("/sitemap.xml", pagina.url).toString(), "application/xml,text/xml");
        if (mapa.ok) for (const l of urlsDoSitemap(mapa.html, pagina.url)) fila.push(l);
      }
      continue;
    }

    const extracao = await extrair(geminiKey, ficha.name, ficha.destination?.name ?? "", texto);
    if (temValor(extracao) && !moedaEstrangeira(extracao)) {
      return {
        tipo: "achado",
        achado: {
          extracao,
          url,
          pagina: texto,
          sourceType: "own_site",
          viaBusca,
          fetchedAt: new Date().toISOString(),
        },
      };
    }
    falhas.push({
      kind: motivoSemPreco(extracao),
      nota: extracao.notes ?? "A página lida não publica tabela de preço.",
      url,
    });
  }

  const kind = falhaMaisInformativa(falhas.map((f) => f.kind));
  const escolhida = falhas.find((f) => f.kind === kind) ?? falhas[0];
  return {
    tipo: "falha",
    kind: escolhida?.kind ?? "fetch_error",
    nota: escolhida?.nota ?? "O site não foi lido a tempo.",
    url: escolhida?.url ?? site,
  };
}

let indiceCache: LinhaDoIndice[] | null | undefined;

/** O índice público do xpark, uma vez por passada. Falha de rede vira "sem índice". */
async function indicePublico(): Promise<LinhaDoIndice[] | null> {
  if (indiceCache !== undefined) return indiceCache;
  const res = await baixar(INDICE_URL, "application/json");
  if (!res.ok) return (indiceCache = null);
  try {
    const body = JSON.parse(res.html) as { moeda?: string; linhas?: LinhaDoIndice[] };
    indiceCache = body.moeda === "BRL" && Array.isArray(body.linhas) ? body.linhas : null;
  } catch {
    indiceCache = null;
  }
  return indiceCache;
}

async function pesquisar(ficha: Ficha, googleKey: string, geminiKey: string): Promise<Resultado> {
  const prazo = Date.now() + FICHA_MS;
  const falhas: { kind: FailureKind; nota: string; url: string | null }[] = [];
  const sites: { url: string; viaBusca: boolean }[] = [];

  if (ficha.google_place_id) {
    const places = await siteNoPlaces(ficha.google_place_id, googleKey);
    if (places.invalido) {
      falhas.push({ kind: "invalid_place_id", nota: "O Google não reconhece mais este lugar.", url: null });
    } else {
      const classe = classificarSite(places.uri);
      if (classe === "ok") sites.push({ url: places.uri as string, viaBusca: false });
      else {
        falhas.push({
          kind: classe,
          nota:
            classe === "social_only"
              ? "No Google, o lugar só publica rede social."
              : classe === "invalid_site_url"
                ? "O site cadastrado no Google não é o site do estacionamento."
                : "O lugar não publica site no Google.",
          url: places.uri,
        });
      }
    }
  } else {
    falhas.push({ kind: "no_site", nota: "A ficha não tem lugar do Google associado.", url: null });
  }

  // Sem site aproveitável no Places: procura o endereço por busca.
  if (sites.length === 0) {
    for (const u of await buscarSite(geminiKey, ficha.name, ficha.destination?.name ?? "")) {
      sites.push({ url: u, viaBusca: true });
    }
  }

  for (const s of sites) {
    if (Date.now() >= prazo) break;
    const r = await lerSite(s.url, ficha, geminiKey, s.viaBusca, prazo);
    if (r.tipo === "achado") return r;
    falhas.push({ kind: r.kind, nota: r.nota, url: r.url });
  }

  // Sem preço no site: o índice público, quando o lote está lá com coleta recente.
  const codigo = ficha.destination?.code ?? "";
  const linhas = codigo ? await indicePublico() : null;
  const noIndice = linhas ? precoNoIndice(linhas, codigo, ficha.name, new Date()) : null;
  if (noIndice) {
    return {
      tipo: "achado",
      achado: {
        extracao: {
          daily_brl: noIndice.daily_brl,
          weekly_brl: noIndice.weekly_brl,
          biweekly_brl: null,
          monthly_brl: null,
          currency: "BRL",
          vehicle_type: "carro",
          min_stay_days: null,
          confidence: 1,
          page_kind: "price_table",
          evidence: noIndice.evidence,
          notes: `Preço do índice público do xpark (${noIndice.operadora}), não do site do lote.`,
        },
        url: noIndice.url,
        pagina: null,
        sourceType: "aggregated_index",
        viaBusca: false,
        // A data publicada é a da coleta do índice, não a de hoje.
        fetchedAt: new Date(`${noIndice.coletadoEm}T15:00:00Z`).toISOString(),
      },
    };
  }

  const kind = falhaMaisInformativa(falhas.map((f) => f.kind));
  const escolhida = falhas.find((f) => f.kind === kind) ?? falhas[0];
  return { tipo: "falha", kind, nota: escolhida?.nota ?? "Nenhuma fonte de preço.", url: escolhida?.url ?? null };
}

// @ts-expect-error - Deno global
Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const googleKey = env("GOOGLE_PLACES_SERVER_KEY");
  const geminiKey = env("GEMINI_API_KEY");
  if (!googleKey) return json({ error: "GOOGLE_PLACES_SERVER_KEY ausente" }, 500);
  if (!geminiKey) return json({ error: "GEMINI_API_KEY ausente" }, 500);

  const admin = createClient(env("SUPABASE_URL")!, env("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const { data: autorizado } = await admin.rpc("cron_key_matches", {
    p_name: "prospect_price_research_key",
    p_key: req.headers.get("x-price-research-key") ?? "",
  });
  if (autorizado !== true) return json({ error: "unauthorized" }, 401);

  const body = (await req.json().catch(() => ({}))) as {
    prospect_location_id?: string;
    limit?: number;
    dry_run?: boolean;
  };
  const ensaio = body.dry_run === true;

  const { data: cfg } = await admin
    .from("app_setting")
    .select("value")
    .eq("key", "price_research_policy")
    .maybeSingle();
  const politica: Politica = lerPolitica((cfg as { value?: string } | null)?.value);

  let expired = 0;
  if (!ensaio) {
    const { data: n } = await admin.rpc("price_research_housekeeping", {
      p_pending_days: politica.pending_expire_days,
    });
    expired = typeof n === "number" ? n : 0;
  }

  const { data: fichas, error: erroFichas } = await admin
    .from("prospect_location")
    .select(
      "id, name, google_place_id, researched_at, researched_daily_brl, researched_weekly_brl, researched_biweekly_brl, researched_monthly_brl, destination:destination_id(name, code, country)",
    )
    .eq("is_published", true)
    .is("converted_at", null);
  if (erroFichas) return json({ error: erroFichas.message }, 500);

  const { data: tentativas } = await admin
    .from("prospect_price_research")
    .select("prospect_location_id, status, failure_kind, created_at")
    .in("status", ["pending", "failed", "applied"])
    .order("created_at", { ascending: false })
    .limit(5000);

  const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  const todas = ((fichas ?? []) as Record<string, unknown>[]).map((f) => {
    const d = f.destination as Ficha["destination"];
    return {
      ...(f as unknown as Ficha),
      researched_daily_brl: num(f.researched_daily_brl),
      researched_weekly_brl: num(f.researched_weekly_brl),
      researched_biweekly_brl: num(f.researched_biweekly_brl),
      researched_monthly_brl: num(f.researched_monthly_brl),
      country: d?.country ?? null,
      destination_code: d?.code ?? null,
      destination: d,
    } as Ficha;
  });

  const candidatos = body.prospect_location_id
    ? todas.filter((f) => f.id === body.prospect_location_id && (f.country ?? "BR") === "BR")
    : (selectCandidatos(
        todas,
        tentativas ?? [],
        new Date(),
        Math.min(body.limit ?? politica.per_run, 25),
        politica.priority_codes,
      ) as Ficha[]);

  // Mediana da diária pesquisada por praça, com o preço em dia: a régua de plausibilidade.
  const validade = Date.now() - 90 * 86400000;
  const porPraca = new Map<string, number[]>();
  for (const f of todas) {
    if (!f.destination_code || f.researched_daily_brl === null || !f.researched_at) continue;
    if (new Date(`${f.researched_at}T12:00:00Z`).getTime() < validade) continue;
    porPraca.set(f.destination_code, [...(porPraca.get(f.destination_code) ?? []), f.researched_daily_brl]);
  }

  const comecou = Date.now();
  let published = 0;
  let review = 0;
  let failed = 0;
  let skipped = 0;
  const results: Record<string, unknown>[] = [];
  const paraRevisar: string[] = [];

  const tratar = async (ficha: Ficha) => {
    if (Date.now() - comecou > BUDGET_MS) {
      skipped++;
      return;
    }
    let r: Resultado;
    try {
      r = await pesquisar(ficha, googleKey, geminiKey);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(`price-research: ${ficha.name}: ${msg}`);
      r = { tipo: "falha", kind: "fetch_error", nota: msg.slice(0, 400), url: null };
    }

    if (r.tipo === "falha") {
      failed++;
      results.push({ ficha: ficha.name, praca: ficha.destination_code, falha: r.kind, nota: r.nota, url: r.url });
      if (ensaio) return;
      const { error } = await admin.from("prospect_price_research").insert({
        prospect_location_id: ficha.id,
        status: "failed",
        failure_kind: r.kind,
        source_url: r.url,
        notes: r.nota.slice(0, 400),
        model: MODEL,
      });
      if (error) console.error(`price-research: ${ficha.name}: ${error.message}`);
      return;
    }

    const a = r.achado;
    const temAnterior = ficha.researched_at !== null;
    const motivo = validar(a.extracao, {
      politica,
      pagina: a.pagina,
      sourceType: a.sourceType,
      anterior: temAnterior
        ? {
            daily_brl: ficha.researched_daily_brl,
            weekly_brl: ficha.researched_weekly_brl,
            biweekly_brl: ficha.researched_biweekly_brl,
            monthly_brl: ficha.researched_monthly_brl,
          }
        : null,
      medianaDaPraca: mediana(porPraca.get(ficha.destination_code ?? "") ?? []),
      exigirNome: a.viaBusca,
      nomeDoLote: ficha.name,
    });

    results.push({
      ficha: ficha.name,
      praca: ficha.destination_code,
      url: a.url,
      origem: a.sourceType,
      diaria: a.extracao.daily_brl,
      semana: a.extracao.weekly_brl,
      quinzena: a.extracao.biweekly_brl,
      mes: a.extracao.monthly_brl,
      confianca: a.extracao.confidence,
      publicaria: motivo === null,
      revisao: motivo,
      via_busca: a.viaBusca,
      trecho: a.extracao.evidence,
      nota: a.extracao.notes,
    });
    if (ensaio) {
      if (motivo === null) published++;
      else review++;
      return;
    }

    // Pesquisa pedida para uma ficha que já tem pendente: a nova substitui a velha.
    await admin
      .from("prospect_price_research")
      .update({ status: "expired", decided_at: new Date().toISOString(), decision_note: "Substituída por pesquisa mais recente." })
      .eq("prospect_location_id", ficha.id)
      .eq("status", "pending");

    const { data: criada, error } = await admin
      .from("prospect_price_research")
      .insert({
        prospect_location_id: ficha.id,
        status: "pending",
        source_url: a.url,
        source_type: a.sourceType,
        fetched_at: a.fetchedAt,
        daily_brl: a.extracao.daily_brl,
        weekly_brl: a.extracao.weekly_brl,
        biweekly_brl: a.extracao.biweekly_brl,
        monthly_brl: a.extracao.monthly_brl,
        currency: a.extracao.currency,
        vehicle_type: a.extracao.vehicle_type,
        min_stay_days: a.extracao.min_stay_days,
        confidence: a.extracao.confidence,
        evidence: a.extracao.evidence,
        notes: a.extracao.notes,
        review_reason: motivo,
        model: a.sourceType === "aggregated_index" ? null : MODEL,
      })
      .select("id")
      .single();
    if (error || !criada) {
      failed++;
      console.error(`price-research: ${ficha.name}: ${error?.message}`);
      return;
    }

    if (motivo !== null) {
      review++;
      paraRevisar.push(`${ficha.name} (${ficha.destination_code ?? "?"}): ${motivo}`);
      return;
    }

    const { error: erroPublicar } = await admin.rpc("price_research_auto_apply", {
      p_id: (criada as { id: string }).id,
    });
    if (erroPublicar) {
      // A segunda porta (o banco) recusou: fica pendente, com o que o banco disse.
      review++;
      paraRevisar.push(`${ficha.name}: ${erroPublicar.message}`);
      await admin
        .from("prospect_price_research")
        .update({ review_reason: erroPublicar.message.slice(0, 300) })
        .eq("id", (criada as { id: string }).id);
      return;
    }
    published++;
  };

  // Três fichas por vez: sites diferentes não se atrapalham, e o intervalo por domínio
  // segura as que caem na mesma rede.
  const fila = [...candidatos];
  await Promise.all(
    Array.from({ length: Math.min(EM_PARALELO, fila.length) }, async () => {
      for (let f = fila.shift(); f; f = fila.shift()) await tratar(f);
    }),
  );

  // Cobertura: fichas brasileiras com preço em dia. Guardada para a passada seguinte comparar.
  let alerta: string | null = null;
  if (!ensaio && !body.prospect_location_id) {
    const elegiveis = todas.filter((f) => (f.country ?? "BR") === "BR");
    const cobertas =
      elegiveis.filter((f) => f.researched_at && new Date(`${f.researched_at}T12:00:00Z`).getTime() >= validade)
        .length + published;
    const { data: antes } = await admin
      .from("app_setting")
      .select("value")
      .eq("key", "price_research_last_run")
      .maybeSingle();
    let cobertasAntes: number | null = null;
    try {
      cobertasAntes = Number(JSON.parse((antes as { value?: string } | null)?.value ?? "{}").covered) || null;
    } catch {
      cobertasAntes = null;
    }
    await admin.from("app_setting").upsert(
      {
        key: "price_research_last_run",
        value: JSON.stringify({
          at: new Date().toISOString(),
          eligible: elegiveis.length,
          covered: cobertas,
          candidates: candidatos.length,
          published,
          review,
          failed,
          skipped,
        }),
        is_public: false,
      },
      { onConflict: "key" },
    );

    const caiu = cobertasAntes !== null && cobertas < cobertasAntes;
    if (review > 0 || caiu) {
      alerta = [
        caiu ? `A cobertura caiu de ${cobertasAntes} para ${cobertas} fichas com preço em dia.` : null,
        review > 0 ? `${review} proposta(s) não passaram na validação e esperam revisão:` : null,
        ...paraRevisar.slice(0, 8),
      ]
        .filter(Boolean)
        .join("\n");
      await avisarNoTelegram({
        titulo: "Pesquisa de preço: revisão necessária",
        mensagem: alerta,
        campos: [
          ["Publicadas", String(published)],
          ["Para revisão", String(review)],
          ["Falhas", String(failed)],
          ["Fichas com preço em dia", `${cobertas} de ${elegiveis.length}`],
        ],
        link: `${siteUrl()}/manager/pesquisa-de-preco`,
      });
    }
  }

  return json({
    ok: true,
    dry_run: ensaio,
    candidates: candidatos.length,
    published,
    review,
    failed,
    skipped,
    expired,
    alerta,
    ...(ensaio || body.prospect_location_id ? { results } : {}),
  });
});
