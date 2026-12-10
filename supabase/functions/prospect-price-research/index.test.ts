import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  classificarSite,
  falhaMaisInformativa,
  falhaPermanente,
  htmlParaTexto,
  lerPolitica,
  linksDePreco,
  mediana,
  moedaEstrangeira,
  motivoSemPreco,
  paginaBloqueada,
  paginaCitaOLote,
  parseExtracao,
  POLITICA_PADRAO,
  precoNoIndice,
  proximaTentativa,
  selectCandidatos,
  temSinalDePreco,
  trechoNaPagina,
  urlsDoSitemap,
  urlsDoTexto,
  validar,
  valorNoTexto,
  type ContextoDaValidacao,
  type Extracao,
} from "./logic.ts";

const NOW = new Date("2027-03-10T12:00:00Z");
const ficha = (over: Record<string, unknown> = {}) => ({
  id: "f1",
  name: "Park Confins",
  google_place_id: "ChIJ1",
  researched_at: null,
  country: "BR",
  destination_code: "CNF",
  ...over,
}) as Parameters<typeof selectCandidatos>[0][number];

const falha = (id: string, kind: string, quando: string) => ({
  prospect_location_id: id,
  status: "failed",
  failure_kind: kind,
  created_at: quando,
});

// ── Fila ────────────────────────────────────────────────────────────────────────────

Deno.test("selectCandidatos: praça fora do Brasil não entra na fila", () => {
  const fichas = [ficha({ id: "pt", country: "PT" }), ficha({ id: "br" })];
  assertEquals(selectCandidatos(fichas, [], NOW).map((f) => f.id), ["br"]);
});

Deno.test("selectCandidatos: a ordem não é por nome (era o que prendia a fila de A a F)", () => {
  // "Zebra" nunca foi tentada; "Alfa" já falhou há muito tempo e voltou à fila.
  const fichas = [ficha({ id: "a", name: "Alfa" }), ficha({ id: "z", name: "Zebra" })];
  const tentativas = [falha("a", "fetch_error", "2026-12-15T00:00:00Z")];
  assertEquals(selectCandidatos(fichas, tentativas, NOW).map((f) => f.id), ["z", "a"]);
});

Deno.test("selectCandidatos: nunca tentada, depois a vencer, depois praça prioritária, depois o resto", () => {
  const velha = "2026-12-15T00:00:00Z";
  const fichas = [
    ficha({ id: "resto", destination_code: "GYN" }),
    ficha({ id: "prioritaria", destination_code: "REC" }),
    ficha({ id: "vencendo", researched_at: "2026-12-20" }),
    ficha({ id: "nova" }),
  ];
  const tentativas = [falha("resto", "fetch_error", velha), falha("prioritaria", "fetch_error", velha)];
  assertEquals(
    selectCandidatos(fichas, tentativas, NOW, 8, ["REC"]).map((f) => f.id),
    ["nova", "vencendo", "prioritaria", "resto"],
  );
});

Deno.test("selectCandidatos: preço longe do vencimento não gasta passada", () => {
  assertEquals(selectCandidatos([ficha({ researched_at: "2027-03-01" })], [], NOW), []);
});

Deno.test("selectCandidatos: proposta em aberto bloqueia a ficha", () => {
  const pend = [{ prospect_location_id: "f1", status: "pending", created_at: "2027-03-09T00:00:00Z" }];
  assertEquals(selectCandidatos([ficha()], pend, NOW), []);
});

Deno.test("selectCandidatos: ficha sem place_id entra, o site dela é procurado por busca", () => {
  assertEquals(selectCandidatos([ficha({ google_place_id: null })], [], NOW).length, 1);
});

Deno.test("selectCandidatos: respeita o teto da passada", () => {
  const fichas = Array.from({ length: 20 }, (_, i) => ficha({ id: `f${i}` }));
  assertEquals(selectCandidatos(fichas, [], NOW, 8).length, 8);
});

Deno.test("proximaTentativa: falha permanente não volta em 30 dias, volta em 180", () => {
  const t = [falha("f1", "no_site", "2027-01-01T00:00:00Z")];
  assert(proximaTentativa(t, NOW) !== null, "68 dias depois ainda espera");
  assertEquals(proximaTentativa(t, new Date("2027-07-10T00:00:00Z")), null);
});

Deno.test("proximaTentativa: falha do robô antigo não segura a ficha (ele não buscava nem seguia link)", () => {
  assertEquals(proximaTentativa([falha("f1", "no_site", "2026-12-07T05:00:00Z")], NOW), null);
});

Deno.test("proximaTentativa: falha temporária dobra a espera a cada tentativa seguida", () => {
  const uma = [falha("f1", "fetch_error", "2027-03-01T12:00:00Z")];
  assertEquals(proximaTentativa(uma, NOW), null); // 9 dias depois, a espera era de 7
  const tres = [
    falha("f1", "fetch_error", "2027-03-01T12:00:00Z"),
    falha("f1", "fetch_error", "2027-02-20T12:00:00Z"),
    falha("f1", "fetch_blocked", "2027-02-10T12:00:00Z"),
  ];
  assert(proximaTentativa(tres, NOW) !== null, "terceira seguida espera 28 dias");
});

Deno.test("proximaTentativa: sucesso zera a contagem, releitura manual não conta como falha", () => {
  const t = [
    { prospect_location_id: "f1", status: "applied", created_at: "2027-03-05T00:00:00Z" },
    falha("f1", "no_site", "2027-03-01T00:00:00Z"),
  ];
  assertEquals(proximaTentativa(t, NOW), null);
  assertEquals(proximaTentativa([falha("f1", "manual_reread", "2027-03-09T00:00:00Z")], NOW), null);
});

Deno.test("falhaPermanente e falhaMaisInformativa", () => {
  assert(falhaPermanente("no_site"));
  assert(!falhaPermanente("fetch_error"));
  assert(!falhaPermanente("spa_no_text"));
  assertEquals(falhaMaisInformativa(["fetch_error", "institutional_site", "no_site"]), "institutional_site");
});

// ── Site ────────────────────────────────────────────────────────────────────────────

Deno.test("classificarSite: google.com como site é URL inválida (caso da Atalaia, GYN)", () => {
  assertEquals(classificarSite("https://www.google.com/"), "invalid_site_url");
  assertEquals(classificarSite("https://g.page/atalaia"), "invalid_site_url");
  assertEquals(classificarSite("https://www.tripadvisor.com.br/x"), "invalid_site_url");
});

Deno.test("classificarSite: rede social é um motivo, sem site é outro", () => {
  assertEquals(classificarSite("https://www.instagram.com/lote"), "social_only");
  assertEquals(classificarSite("https://linktr.ee/lote"), "social_only");
  assertEquals(classificarSite("https://wa.me/5511999999999"), "social_only");
  assertEquals(classificarSite(""), "no_site");
  assertEquals(classificarSite(null), "no_site");
  assertEquals(classificarSite("https://www.parkconfins.com.br/"), "ok");
});

Deno.test("urlsDoTexto: tira URL da resposta da busca, conserta espaço e descarta rede social", () => {
  const texto = "https://www.aena.com.br/estacionamento\nhttps:// reserva.estapar.com.br\nhttps://instagram.com/x";
  assertEquals(urlsDoTexto(texto), ["https://www.aena.com.br/estacionamento", "https://reserva.estapar.com.br"]);
  assertEquals(urlsDoTexto("NENHUM"), []);
});

Deno.test("linksDePreco: acha a página de tarifas no mesmo site e ignora o resto", () => {
  const html = `
    <a href="/sobre">Sobre</a>
    <a href="/tarifas">Tarifas</a>
    <a href="https://outro.com.br/precos">Preços</a>
    <a href="/contato">Quanto custa? Veja nossos valores</a>
    <a href="/tabela.pdf">Tabela</a>
    <a href="/reservar">Reservar agora</a>
    <a href="mailto:a@b.com">Preços por e-mail</a>`;
  assertEquals(linksDePreco(html, "https://www.lote.com.br/"), [
    "https://www.lote.com.br/tarifas",
    "https://www.lote.com.br/contato",
    "https://www.lote.com.br/reservar",
  ]);
});

Deno.test("urlsDoSitemap: só endereço de preço, do mesmo site", () => {
  const xml = `<urlset><url><loc>https://lote.com.br/</loc></url>
    <url><loc>https://lote.com.br/precos-e-tarifas</loc></url>
    <url><loc>https://outro.com.br/tarifas</loc></url></urlset>`;
  assertEquals(urlsDoSitemap(xml, "https://www.lote.com.br/"), ["https://lote.com.br/precos-e-tarifas"]);
});

Deno.test("paginaBloqueada: recusa de acesso e captcha são registro, não obstáculo a furar", () => {
  assert(paginaBloqueada(403, ""));
  assert(paginaBloqueada(429, ""));
  assert(paginaBloqueada(200, "<title>Just a moment...</title>"));
  assert(!paginaBloqueada(200, "<h1>Tarifas</h1>"));
});

Deno.test("temSinalDePreco: só página que fala em real gasta chamada de modelo", () => {
  assert(temSinalDePreco("Diária R$ 35,00"));
  assert(temSinalDePreco("por 35,00 reais"));
  assert(!temSinalDePreco("Segurança 24 horas e traslado grátis"));
  assert(!temSinalDePreco("6,49€ por 24 horas"));
});

Deno.test("htmlParaTexto: script e style saem inteiros, tag no meio do número vira espaço", () => {
  const html = `<style>.a{color:red}</style><script>var p = "R$ 999"</script><p>Diária R$ 35<span>,90</span></p>`;
  const texto = htmlParaTexto(html);
  assert(!texto.includes("999"));
  assert(!texto.includes("3590"));
});

// ── Extração ────────────────────────────────────────────────────────────────────────

Deno.test("parseExtracao: número sem trecho que o sustente não vira proposta", () => {
  const e = parseExtracao({ daily_brl: 35, evidence: "", notes: "", page_kind: "price_table" });
  assertEquals(e.daily_brl, null);
});

Deno.test("parseExtracao: valor absurdo, zero e negativo caem fora; duração ausente volta nula", () => {
  const e = parseExtracao({ daily_brl: 9000, weekly_brl: 0, biweekly_brl: -5, evidence: "x", currency: "BRL" });
  assertEquals([e.daily_brl, e.weekly_brl, e.biweekly_brl, e.monthly_brl], [null, null, null, null]);
});

Deno.test("parseExtracao: guarda moeda, confiança, estadia mínima e tipo de página", () => {
  const e = parseExtracao({
    daily_brl: 35, currency: "brl", confidence: 0.934, min_stay_days: 2, vehicle_type: "Carro",
    page_kind: "price_table", evidence: "Diária R$ 35,00",
  });
  assertEquals([e.currency, e.confidence, e.min_stay_days, e.vehicle_type, e.page_kind], ["BRL", 0.93, 2, "carro", "price_table"]);
});

Deno.test("moeda: euro nunca vira real (caso da Check-in Park, de Lisboa, que virou R$ 6,00)", () => {
  const e = parseExtracao({ daily_brl: 6, currency: "EUR", evidence: "6€ por dia", page_kind: "price_table" });
  assert(moedaEstrangeira(e));
  assertEquals(motivoSemPreco(e), "foreign_currency");
  const semDeclarar = parseExtracao({ daily_brl: 6, evidence: "6,49€/24 horas", page_kind: "price_table" });
  assert(moedaEstrangeira(semDeclarar));
});

Deno.test("motivoSemPreco: institucional, cotação e sem tabela são motivos diferentes", () => {
  const base = { evidence: null, notes: "x" };
  assertEquals(motivoSemPreco(parseExtracao({ ...base, page_kind: "institutional" })), "institutional_site");
  assertEquals(motivoSemPreco(parseExtracao({ ...base, page_kind: "quote_only" })), "quote_only");
  assertEquals(motivoSemPreco(parseExtracao({ ...base, page_kind: "other" })), "no_price_page");
});

// ── Validação para publicar ─────────────────────────────────────────────────────────

const PAGINA = "Tarifas do Park Confins. Diária R$ 35,00. Pacote de 7 dias R$ 210,00. Vagas cobertas.";
const boa = (over: Partial<Extracao> = {}): Extracao => ({
  daily_brl: 35,
  weekly_brl: 210,
  biweekly_brl: null,
  monthly_brl: null,
  currency: "BRL",
  vehicle_type: "carro",
  min_stay_days: null,
  confidence: 0.95,
  page_kind: "price_table",
  evidence: "Diária R$ 35,00. Pacote de 7 dias R$ 210,00.",
  notes: null,
  ...over,
});
const ctx = (over: Partial<ContextoDaValidacao> = {}): ContextoDaValidacao => ({
  politica: POLITICA_PADRAO,
  pagina: PAGINA,
  sourceType: "own_site",
  anterior: null,
  medianaDaPraca: null,
  exigirNome: false,
  nomeDoLote: "Park Confins",
  ...over,
});

Deno.test("validar: leitura limpa publica sozinha", () => {
  assertEquals(validar(boa(), ctx()), null);
});

Deno.test("validar: moeda diferente de real nunca publica", () => {
  assert(validar(boa({ currency: "EUR" }), ctx()) !== null);
  assert(validar(boa({ currency: null }), ctx()) !== null);
});

Deno.test("validar: o valor tem que aparecer no trecho, inteiro e não como pedaço de outro", () => {
  assert(validar(boa({ daily_brl: 30 }), ctx())?.includes("diária"));
  assert(valorNoTexto(35, "R$ 35 por dia"));
  assert(valorNoTexto(1079.93, "30 dias: R$ 1.079,93"));
  assert(!valorNoTexto(35, "R$ 135,00"));
  assert(!valorNoTexto(35, "R$ 35,90"));
});

Deno.test("validar: trecho que não está na página é reescrita, não prova", () => {
  const e = boa({ evidence: "O preço da diária é de R$ 35,00 e o da semana R$ 210,00 conforme tabela" });
  assert(validar(e, ctx())?.includes("trecho"));
  assert(trechoNaPagina("Diária R$ 35,00.\nPacote de 7 dias", PAGINA));
});

Deno.test("validar: diária fora da faixa e total incoerente vão para revisão", () => {
  const p = "Diária R$ 3,00. Mensal R$ 450,00. Diária R$ 35,00. 7 dias R$ 20,00. 7 dias R$ 300,00.";
  assert(validar(boa({ daily_brl: 3, weekly_brl: null, evidence: "Diária R$ 3,00." }), ctx({ pagina: p })));
  // Semana mais barata que um dia: a "semana" lida é outra coisa.
  assert(validar(boa({ weekly_brl: 20, evidence: "Diária R$ 35,00. 7 dias R$ 20,00." }), ctx({ pagina: p })));
  // Semana mais cara que sete diárias: mensalidade lida como semana.
  assert(validar(boa({ weekly_brl: 300, evidence: "Diária R$ 35,00. 7 dias R$ 300,00." }), ctx({ pagina: p })));
});

Deno.test("validar: diária muito distante da praça vai para revisão", () => {
  assert(validar(boa(), ctx({ medianaDaPraca: 200 }))?.includes("praça"));
  assertEquals(validar(boa(), ctx({ medianaDaPraca: 30 })), null);
});

Deno.test("validar: confiança baixa, estadia mínima e preço de moto vão para revisão", () => {
  assert(validar(boa({ confidence: 0.5 }), ctx())?.includes("Confiança"));
  assert(validar(boa({ confidence: null }), ctx()));
  assert(validar(boa({ min_stay_days: 3 }), ctx())?.includes("estadia mínima"));
  assert(validar(boa({ vehicle_type: "moto" }), ctx())?.includes("moto"));
});

Deno.test("validar: variação acima do limite contra o publicado não publica sozinha", () => {
  const anterior = { daily_brl: 20, weekly_brl: 200, biweekly_brl: null, monthly_brl: null };
  assert(validar(boa(), ctx({ anterior }))?.includes("75%"));
  const perto = { daily_brl: 32, weekly_brl: 200, biweekly_brl: null, monthly_brl: null };
  assertEquals(validar(boa(), ctx({ anterior: perto })), null);
});

Deno.test("validar: site achado por busca precisa citar o lote", () => {
  const outro = PAGINA.replace("Park Confins", "Outro Lote");
  assert(validar(boa(), ctx({ pagina: outro, exigirNome: true, nomeDoLote: "Confort Park" })));
  assert(paginaCitaOLote("Confort Park Estacionamento", "Bem-vindo ao Confort"));
  // Caso real do ensaio: a ficha "GJ Park" apontava para o site da "COA Park".
  assert(validar(boa(), ctx({ pagina: PAGINA.replace("Park Confins", "COA Park"), nomeDoLote: "GJ Park" }))?.includes("mesmo lote"));
  assert(paginaCitaOLote("GJ Park", "Bem-vindo ao GJ Park Cuiabá"));
  assert(!paginaCitaOLote("GJ Park", "Agjota estacionamentos"));
  assert(!paginaCitaOLote("Estacionamento Aeroporto", "Estacionamento do aeroporto"));
});

Deno.test("validar: índice de terceiro e publicação desligada ficam para revisão", () => {
  const e = boa({ evidence: "Índice xpark: 1 dia R$ 35,00; 7 dias R$ 210,00." });
  assert(validar(e, ctx({ pagina: null, sourceType: "aggregated_index" }))?.includes("índice"));
  const liberado = { ...POLITICA_PADRAO, auto_publish_aggregated: true };
  assertEquals(validar(e, ctx({ pagina: null, sourceType: "aggregated_index", politica: liberado })), null);
  assert(validar(boa(), ctx({ politica: { ...POLITICA_PADRAO, auto_publish: false } }))?.includes("desligada"));
});

Deno.test("lerPolitica: config torta cai no padrão, nunca em liberado", () => {
  assertEquals(lerPolitica("{não é json"), POLITICA_PADRAO);
  assertEquals(lerPolitica(null), POLITICA_PADRAO);
  const p = lerPolitica('{"auto_publish":false,"max_change_pct":"cem","per_run":999}');
  assertEquals([p.auto_publish, p.max_change_pct, p.per_run], [false, 50, 25]);
});

Deno.test("mediana: com menos de três preços não há régua", () => {
  assertEquals(mediana([30, 40]), null);
  assertEquals(mediana([50, 30, 40]), 40);
});

// ── Índice público ──────────────────────────────────────────────────────────────────

const linha = (over: Record<string, unknown> = {}) => ({
  aeroporto: "REC",
  operadora: "Estapar Recife",
  url_ficha: "https://www.xpark.ai/aeroportos/recife/estapar",
  parceira: false,
  tipo_fonte: "tabela_oficial_operadora",
  tipo_vaga: "Coberta",
  data_coleta: "2027-03-07",
  precos: [
    { dias: 1, total: 65.25 },
    { dias: 7, total: 315.67 },
    { dias: 17, total: 600 },
    { dias: 31, total: 1100 },
  ],
  ...over,
});

Deno.test("precoNoIndice: casa pelo nome, usa 1 e 7 dias e a data da coleta deles", () => {
  const p = precoNoIndice([linha()], "REC", "Estapar", NOW);
  assertEquals([p?.daily_brl, p?.weekly_brl, p?.coletadoEm], [65.25, 315.67, "2027-03-07"]);
  assert(p?.evidence.includes("xpark.ai") && p.evidence.includes("CC BY 4.0"));
  assert(valorNoTexto(65.25, p?.evidence ?? "") && valorNoTexto(315.67, p?.evidence ?? ""));
});

Deno.test("precoNoIndice: linha de parceiro deles, de segunda mão, velha ou de outra praça não entra", () => {
  assertEquals(precoNoIndice([linha({ parceira: true, tipo_fonte: "painel_parceira" })], "REC", "Estapar", NOW), null);
  assertEquals(precoNoIndice([linha({ tipo_fonte: "levantamento_terceiro" })], "REC", "Estapar", NOW), null);
  assertEquals(precoNoIndice([linha({ data_coleta: "2026-11-01" })], "REC", "Estapar", NOW), null);
  assertEquals(precoNoIndice([linha()], "FOR", "Estapar", NOW), null);
});

Deno.test("precoNoIndice: nome que não casa ou casa com duas operadoras não publica", () => {
  assertEquals(precoNoIndice([linha()], "REC", "Confort Park", NOW), null);
  const duas = [linha({ operadora: "Brasil Vagas Norte" }), linha({ operadora: "Brasil Vagas Sul" })];
  assertEquals(precoNoIndice(duas, "REC", "Vagas", NOW), null);
});
