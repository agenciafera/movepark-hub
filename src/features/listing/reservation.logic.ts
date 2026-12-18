// Lógica pura da reserva (add-ons + total). Sem React/Supabase → testável (Vitest).

/**
 * Resumo da reserva que o ReservationCard publica pra fora (pro CTA fixo do mobile
 * espelhar o total real, estilo Airbnb, em vez de "A partir de").
 */
export type ReservationSummary = {
  /** Datas válidas + preço + disponibilidade prontos (o total faz sentido). */
  canReserve: boolean;
  /** Total da reserva quando `canReserve`; caso contrário, o preço de balcão (base). */
  total: number;
  days: number;
  from: Date | null;
  to: Date | null;
  /** Selo curto de cancelamento da tarifa escolhida (ex.: "Cancelamento grátis até 24h"). */
  /** Null na unidade externa: a Movepark não cumpre cancelamento ali (ADR-009). */
  cancellationLine: string | null;
  /**
   * O período escolhido está esgotado. A barra fixa troca o "Reservar" por "Ver outras datas".
   * Opcional para quem publica o resumo sem saber da disponibilidade.
   */
  soldOut?: boolean;
};

export type AddOnOption = {
  id: string;
  name: string;
  description: string | null;
  price: number;
};

/** Add-ons selecionados, preservando a ordem do catálogo. */
export function selectedAddOns(options: AddOnOption[], selectedIds: string[]): AddOnOption[] {
  const set = new Set(selectedIds);
  return options.filter((o) => set.has(o.id));
}

/** Soma dos add-ons selecionados. */
export function addOnsTotal(options: AddOnOption[], selectedIds: string[]): number {
  return selectedAddOns(options, selectedIds).reduce((sum, o) => sum + o.price, 0);
}

/** Linha de tarifa vinda de `get_unit_fares` (tier no padrão do banco: `basica`/`flex`/`superflex`). */
export type UnitFareRow = { tier: string; price_cents: number };

/** UI usa `basic`; o banco usa `basica`. Demais tiers são idênticos. */
export const FARE_UI_TO_DB_TIER: Record<string, string> = {
  basic: "basica",
  flex: "flex",
  superflex: "superflex",
};

/**
 * Aplica preço/on-off REAIS da unidade (E2.8-f) sobre as tarifas-padrão:
 * sobrescreve `surcharge`/`tagline` com o preço efetivo e descarta tiers desativados.
 * Sem dados da unidade (catálogo não carregou) devolve os defaults intactos.
 */
export function mergeUnitFares<T extends { id: string; surcharge: number; tagline: string }>(
  defaults: T[],
  unitFares: UnitFareRow[],
  fmt: { reais: (cents: number) => number; brl: (reais: number) => string },
): T[] {
  if (unitFares.length === 0) return defaults;
  return defaults.flatMap((f) => {
    const dbTier = FARE_UI_TO_DB_TIER[f.id] ?? f.id;
    const uf = unitFares.find((u) => u.tier === dbTier);
    if (!uf) return []; // Tarifa desativada nesta unidade
    const surcharge = fmt.reais(uf.price_cents);
    return [{ ...f, surcharge, tagline: surcharge === 0 ? "Grátis" : `+ ${fmt.brl(surcharge)}` }];
  });
}

/**
 * Total da reserva: o desconto do cupom incide apenas no estacionamento
 * (nunca negativo); os serviços adicionais e a Tarifa (E2.8) entram por cima.
 */
export function bookingTotal(
  parkingPrice: number,
  discount: number,
  addOnsSum: number,
  farePrice = 0,
): number {
  return Math.max(0, parkingPrice - discount) + addOnsSum + farePrice;
}

/**
 * Valor POR DIÁRIA a partir do total da estadia.
 *
 * O card mostra o número grande com o rótulo "/ diária", e o motor de preço devolve o TOTAL.
 * Exibir o total com esse rótulo afirmava que cada uma das 9 diárias custava R$ 224,10, quando
 * esse era o valor da estadia inteira. Valia para toda unidade com mais de uma diária.
 *
 * Sem datas escolhidas não há o que dividir, e uma diária só já é o próprio valor.
 *
 * A divisão pode não fechar de volta ao centavo (100 em 3 diárias dá 33,33 e volta 99,99). É
 * esperado num valor por diária, e o total continua vindo do motor, não desta conta.
 */
export function perDayPrice(total: number, days: number): number {
  return days > 1 ? total / days : total;
}

/**
 * Quanto a reserva sai abaixo do preço de balcão, ou null quando não há o que comparar.
 *
 * Compara o balcão com o que a pessoa vai PAGAR (total com tarifa e desconto), não com o preço
 * da vaga sozinho: economia anunciada tem que sobreviver ao valor final da tela.
 *
 * Devolve null quando não há balcão ou quando ele não é maior. Preço riscado sem lastro é
 * âncora falsa, e é isso que o CDC art. 37 trata como enganoso. O balcão da unidade externa vem
 * medido da API do parceiro e reamostrado todo dia (E0.13); o da unidade própria depende de
 * alguém ter preenchido.
 */
export function counterSavings(oldPrice: number | null | undefined, total: number): number | null {
  if (oldPrice == null || !Number.isFinite(oldPrice)) return null;
  const diff = oldPrice - total;
  return diff > 0 ? diff : null;
}

/**
 * Preço de vitrine quando a estadia escolhida não tem total: sem datas, esgotada, ou abaixo do
 * mínimo do parceiro.
 *
 * O `base_price` do catálogo serve de "a partir de" nas unidades nativas. Nas espelhadas ele é
 * 0: a tabela vem do parceiro e esse campo nunca foi preenchido. Zero não é preço, e "Total
 * R$ 0,00" numa vaga que o parceiro só vende a partir de 3 diárias é pior do que não mostrar
 * preço nenhum.
 */
export function showcaseFromPrice(basePrice: number | null | undefined): number | null {
  const n = Number(basePrice ?? 0);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Faixa de diária da unidade, calculada pelo motor de preço nas durações de referência. */
export type PriceShowcase = {
  /**
   * Menor diária entre as durações com preço. É o piso da faixa (`AggregateOffer.lowPrice`) e
   * só aparece na tela com a duração ao lado ("por diária na estadia de 30 dias").
   */
  lowDaily: number;
  /**
   * A estadia mais curta que a unidade vende, com o total dela. É o "a partir de" solto, sem
   * rótulo de duração: 1 diária na quase totalidade, e a estadia mínima quando o parceiro
   * exige mais. Ver `aPartirDe`.
   */
  entry: { days: number; total: number };
  /** Maior diária. Igual à menor quando a tabela é plana. */
  highDaily: number;
  /** Quantas durações têm preço. Vira `offerCount` no JSON-LD. */
  offerCount: number;
  /** A escada por duração (total do motor), ordenada por dias. É o que vira
   *  `UnitPriceSpecification` com `eligibleQuantity` no schema: a tarifa
   *  progressiva inteira legível por máquina, não só a faixa. */
  porDuracao: { days: number; total: number }[];
};

/**
 * A faixa de diária a partir dos totais por duração que o motor devolveu.
 *
 * Existe porque `company_parking_type.base_price` não é o preço da unidade: nas espelhadas ele
 * é 0 e o motor (`simulate_price`) nunca lê esse campo, então ele conta zero sobre quanto a
 * vaga custa. O preço de verdade mora em `pricing_rule` + faixas, e é o mesmo número que o card
 * mostra quando a pessoa escolhe as datas.
 *
 * A faixa é de DIÁRIA, não de total, porque a tabela é escalonada e o total não se compara
 * entre durações: na Aerovalet, o valet sai por R$ 119,20 a diária em 1 dia e R$ 21,12 em 30.
 * Um número só esconderia essa distância; por isso o schema emite `AggregateOffer`.
 *
 * Duração sem preço (estadia mínima do parceiro) simplesmente não entra: é ausência de oferta
 * naquela janela, não oferta de graça.
 */
/**
 * Estadias que a vitrine consulta. Com estadia mínima, as abaixo dela saem e a própria mínima
 * entra: é a compra mais curta que existe, e é ela o "a partir de".
 *
 * Regressão de 03/12/2026: `simulate_price` devolve valor para qualquer duração que a tabela
 * cobre, sem olhar a estadia mínima. A Pare Seguro (descoberta, mínimo de 2) saía no card, na
 * meta description e no JSON-LD da ficha como "a partir de R$ 15,90 a diária", uma compra que o
 * checkout recusa. O índice de preço já tinha sido corrigido na véspera
 * (20261210180000_price_index_respeita_estadia_minima.sql); a ficha não usa o índice.
 */
export function diasDaVitrine(base: readonly number[], minStayDays?: number | null): number[] {
  const min = minStayDays != null && minStayDays > 1 ? minStayDays : 1;
  return [...new Set([...base.filter((d) => d >= min), ...(min > 1 ? [min] : [])])].sort(
    (a, b) => a - b,
  );
}

export function buildPriceShowcase(
  totais: { days: number; total: number | null }[],
  minStayDays?: number | null,
): PriceShowcase | null {
  const min = minStayDays ?? 1;
  const validas = totais
    .filter(
      (t): t is { days: number; total: number } =>
        t.days > 0 && t.days >= min && t.total != null && t.total > 0,
    )
    .sort((a, b) => a.days - b.days);
  const diarias = validas.map((t) => Math.round((t.total / t.days) * 100) / 100);
  if (diarias.length === 0) return null;
  return {
    lowDaily: Math.min(...diarias),
    entry: { days: validas[0].days, total: validas[0].total },
    highDaily: Math.max(...diarias),
    offerCount: diarias.length,
    porDuracao: validas.map((t) => ({ days: t.days, total: t.total })),
  };
}

/**
 * O "a partir de" que sai sem rótulo de duração: a diária da estadia mais curta que a unidade
 * vende, e não a menor diária da tabela.
 *
 * Decidido no Conteúdo 40 (docs/specs/ataque-cnf-bepark.md, §2.3): a menor diária da tabela é
 * a de quem fica 30 dias, e escrita como "a partir de R$ 13,33" ela contradizia a meta, o
 * `/precos`, o llms.txt e as FAQs, que diziam R$ 45,00 para a mesma BePark. Um número por
 * fato: a diária avulsa é o "a partir de", e a diária longa só aparece com a duração escrita
 * ao lado, como no card da busca.
 *
 * `days` volta junto porque na unidade com estadia mínima não existe diária avulsa, e quem
 * mostra o número tem que dizer a condição.
 */
export function aPartirDe(
  showcase: PriceShowcase | null | undefined,
): { days: number; total: number; daily: number } | null {
  if (!showcase) return null;
  const { days, total } = showcase.entry;
  return { days, total, daily: Math.round((total / days) * 100) / 100 };
}

/**
 * Destino do login quando a reserva não pode seguir com a sessão atual (E2: só cliente reserva).
 *
 * Devolve null quando a pessoa já pode reservar. Deslogado vai pro login com o `next` da própria
 * ficha; logado numa conta que não reserva (operador, hub_admin) leva `trocar=1` junto, porque a
 * tela de login redireciona quem já tem sessão e devolveria essa pessoa pra cá sem dizer nada.
 *
 * As datas escolhidas viajam no `next` (`from`/`to`, ISO). A intenção completa (tarifa, cupom)
 * fica no `sessionStorage` e retoma a reserva sozinha, mas ela se perde quando o login termina
 * noutra aba ou o storage é limpo, e aí a pessoa voltava para a ficha sem data nenhuma e tinha
 * que escolher tudo de novo (diagnóstico de 03/12/2026: o `next` do GA4 saía sem `from`/`to`).
 * Com as datas na URL, a ficha já abre com elas preenchidas e falta um toque só.
 */
export function loginGatePath(s: {
  hasSession: boolean;
  role: string | null;
  pathname: string;
  search: string;
  from?: Date | null;
  to?: Date | null;
}): string | null {
  if (s.hasSession && s.role === "customer") return null;
  const params = new URLSearchParams(s.search);
  if (s.from && s.to) {
    params.set("from", s.from.toISOString());
    params.set("to", s.to.toISOString());
  }
  const query = params.toString();
  const next = encodeURIComponent(s.pathname + (query ? `?${query}` : ""));
  return `/login?next=${next}${s.hasSession ? "&trocar=1" : ""}`;
}
