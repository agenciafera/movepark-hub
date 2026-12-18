import * as React from "react";
import { Link, useLoaderData, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowRight, Info, MapPin } from "@phosphor-icons/react";
import type {
  Destination,
  GooglePlaceSnapshot,
  ProspectCard as ProspectCardData,
} from "@/types/domain";
import { GoogleMapEmbed } from "@/components/shared/GoogleMapEmbed";
import { GoogleReviewsBlock } from "@/features/reviews/GoogleReviewsBlock";
import { Button } from "@/components/ui/button";
import type { FaqCombinedItem } from "@/features/faqs/api";
import { FaqList } from "@/features/faqs/FaqList";
import {
  ancoraParaODestino,
  nomeDeExibicaoDoLote,
  nomeDoLoteParaTitulo,
} from "@/features/destinations/loteMapeado.logic";
import {
  aberturaDoLoteMapeado,
  h1DoLoteMapeado,
  perguntasDoLoteMapeado,
  sujeitoDoLote,
  tituloDoLoteMapeado,
} from "@/lib/ficha-lote-mapeado.mjs";
import {
  ganchoDoPrecoPesquisado,
  precoPesquisado,
  postsDoLote,
} from "@/features/destinations/loteMapeadoPreco.logic";
import {
  buildMetaDescription,
  lugarDaMarca,
  proximityAnchorLabel,
  vizinhosHeading,
} from "@/lib/seo";
import { VizinhosDoLoteBlock } from "@/features/destinations/VizinhosDoLote";
import {
  textoDoPreco,
  type Vizinho,
  type VizinhosDoLote,
} from "@/features/destinations/vizinhosDoLote.logic";
import {
  BarraDeReservaOnline,
  LadoALadoBlock,
  PARCEIROS_NO_TOPO,
  ParceirosComReserva,
} from "@/features/destinations/FichaDoLote";
import {
  caminhoDoComparador,
  cepDoEndereco,
  fraseContraOOficial,
  pontosDoLote,
  queryDeDatas,
  sobreOsDadosDoLote,
  type LadoALado,
} from "@/features/destinations/fichaDoLote.logic";
import { ComparativoBlock, PontosBlock, SobreOsDadosBlock } from "@/features/listing/FichaConteudo";
import { linksDeRota, type ComparativoDoDestino } from "@/features/listing/fichaConteudo.logic";
import {
  NO,
  breadcrumbSchema,
  faqSchema,
  itemListSchema,
  parkingFacilitySchema,
  webPageSchema,
} from "@/lib/jsonld";
import { serializarJsonLd } from "@/lib/jsonld-seguro";
import { formatBRL, formatDate, formatDistance } from "@/lib/format";
import { trackEvent } from "@/lib/analytics";
import { SITE_URL } from "@/lib/site";
import { caminhoDestino, caminhoFicha, caminhoPrecos } from "@/lib/urls";

export type EstacionamentoMapeadoLoaderData = {
  destination: Destination;
  prospect: ProspectCardData;
  /** Só escopo `destination` (fato do aeroporto). A global fica fora: fala de
   *  reserva pela Movepark, que esta página não oferece. */
  faqs?: FaqCombinedItem[] | null;
  /** Espelho do Google (§6 de avaliacoes-google.md). Nulo enquanto o refresh não passou
   *  naquele place_id, ou quando o hub_admin desligou o bloco daquele lote. */
  google?: GooglePlaceSnapshot | null;
  /** Posts do aeroporto, para o bloco "leia também" sair no HTML do build. */
  posts?: { slug: string; title: string; excerpt: string | null }[];
  /** As outras unidades do aeroporto, montadas no loader (vizinhosDoLote.logic.ts). */
  vizinhos?: VizinhosDoLote | null;
  /** Posição de preço e distância contra o resto do destino (fichaConteudo.logic.ts). */
  comparativo?: ComparativoDoDestino | null;
  /** O lote ao lado de quem reserva online e do estacionamento oficial (fichaDoLote.logic.ts). */
  ladoALado?: LadoALado | null;
} | null;

/**
 * Página do lote MAPEADO (E0.17-e · ADR-010).
 *
 * Com o ADR-010 esta página fica quase trivial, e isso é o resultado do desenho: **não
 * existe caminho de reserva para esconder, porque não existe dado de reserva.** Não há
 * preço, tipo de vaga, capacidade nem `checkout_mode` na entidade que alimenta esta tela.
 *
 * O que é proibido aqui, e cada proibição tem um custo real por trás:
 *
 * - **Botão de reserva DESTE lote, seletor de data, widget de WhatsApp de reserva.** Hoje, no
 *   WordPress, a página do não-parceiro tem um "Olá! Gostaria de fazer uma reserva?"
 *   flutuando sobre um lote onde reserva não existe. O cliente pede, ninguém entrega:
 *   é CDC art. 30/31 e é pogo-stick puro na SERP.
 * - **Link para o site ou o motor de reserva do lote.** No dia em que ele abre o
 *   Analytics e vê referral da Movepark, já está recebendo de graça exatamente o que
 *   íamos cobrar 20%. A venda morre ali.
 * - **Telefone.** Q-021: guardado, nunca exibido. Nem na tela, nem no JSON-LD.
 * - **FAQ da unidade.** `faq.location_id` aponta para `location` e não existe para lote
 *   mapeado. É por desenho, não é falta. O que a página mostra é o FAQ do AEROPORTO
 *   (escopo `destination`): traslado, segurança e gabarito são fato do destino, valem
 *   aqui e não prometem transação nenhuma deste lote.
 *
 * O produto desta página não é a reserva, é **prova de demanda**: em 60 dias dá para
 * chegar no dono com "sua página teve N visitas e M pessoas pediram para reservar aqui, e
 * você converteu zero porque não está listado".
 *
 * Desde 18/12/2026 (ClickUp `17tn9eadx4u`) ela também leva quem quer reservar até quem vende:
 * os parceiros do mesmo destino aparecem logo abaixo do topo, na tabela lado a lado e na barra
 * fixa do celular. O link vai para a ficha do parceiro, onde a reserva existe. Nada disso muda
 * as proibições acima. A ordem dos blocos e o que ficou de fora estão em
 * docs/specs/lote-mapeado-vitrine.md, "Blueprint da ficha".
 */
export default function EstacionamentoMapeadoPage() {
  const data = useLoaderData() as EstacionamentoMapeadoLoaderData;
  const [demandSent, setDemandSent] = React.useState(false);
  // Datas que a pessoa trouxe na URL seguem para quem reserva online. Só depois de montar: o
  // HTML do build não tem query, e atributo divergente na hidratação o React não conserta.
  const [searchParams] = useSearchParams();
  const [datasDaUrl, setDatasDaUrl] = React.useState<string | null>(null);
  React.useEffect(() => {
    setDatasDaUrl(queryDeDatas(searchParams.toString()));
  }, [searchParams]);
  const ladoALadoRef = React.useRef<HTMLElement>(null);
  const avaliacoesClicadas = React.useRef(false);
  const slugDoEvento = data?.prospect.slug;
  const destinoDoEvento = data?.destination.slug;

  // Quem chegou a ver o comparativo: uma vez por visita. Sem IntersectionObserver (build,
  // navegador antigo) o evento só não sai.
  React.useEffect(() => {
    const alvo = ladoALadoRef.current;
    if (!alvo || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entradas) => {
      if (!entradas.some((e) => e.isIntersecting)) return;
      trackEvent("prospect_comparison_view", {
        prospect_slug: slugDoEvento,
        destination_slug: destinoDoEvento,
      });
      observer.disconnect();
    });
    observer.observe(alvo);
    return () => observer.disconnect();
  }, [slugDoEvento, destinoDoEvento]);

  if (!data) return null;

  const { destination, prospect } = data;
  const preco = precoPesquisado(prospect);
  const posts = postsDoLote(data.posts, prospect.public_slug ?? prospect.slug);
  // O slug público é o que entra na URL; o antigo segue no banco como histórico.
  const destinoSlug = (destination.public_slug ?? destination.slug) as string;
  const faqItems = data.faqs ?? [];
  const destinationLabel = destination.short_name ?? destination.name;
  // Os dois slugs públicos, nunca os internos: o par antigo responde 301 pra cá, e
  // canonical apontando pra URL que redireciona é loop que derruba a indexação.
  const canonical = `${SITE_URL}${caminhoFicha(destinoSlug, prospect.public_slug ?? prospect.slug)}`;
  const distancia = prospect.distance_km == null ? null : formatDistance(prospect.distance_km);
  const ancoraDestino = ancoraParaODestino(destinoSlug, prospect.public_slug ?? prospect.slug);

  // O nome sem a razão social: é o que a pessoa busca e o que cabe na SERP.
  const nome = nomeDeExibicaoDoLote(prospect.name);
  const referencia = prospect.reference_name ?? destinationLabel;
  // O snapshot do loader, e não `prospect.google_rating`: é o mesmo dado do bloco de
  // avaliações, e some junto quando o hub_admin desliga o bloco daquele lote.
  const google = data.google ?? null;
  const temAvaliacoes = google?.rating != null && google.user_rating_count > 0;
  // "<marca> <lugar>: preço, endereço e avaliações", o formato da consulta de marca (o mesmo da
  // ficha do parceiro e da xpark). Até 07/12/2026 era "Estacionamento Bandeira Park, em
  // Campinas", sem o aeroporto que a pessoa digita junto da marca.
  const title = tituloDoLoteMapeado({
    marca: nome,
    lugar: lugarDaMarca({ destination, locationName: destination.name }),
    temPreco: preco != null,
    temAvaliacoes,
  });
  const lugar = lugarDaMarca({ destination, locationName: destination.name });
  const h1 = h1DoLoteMapeado({ marca: nome, lugar, temPreco: preco != null, temAvaliacoes });
  const abertura = aberturaDoLoteMapeado({ nome, distanciaTexto: distancia, referencia, preco });
  const sufixoDistancia = proximityAnchorLabel(destination);
  // Quem reserva online no mesmo destino. Os primeiros viram cartão no topo; todos seguem na
  // lista de alternativas, mais abaixo.
  const comReserva = data.vizinhos?.comReserva ?? [];
  const parceirosNoTopo = comReserva.slice(0, PARCEIROS_NO_TOPO);
  const temParceiros = parceirosNoTopo.length > 0;
  const cliqueNoParceiro = (v: Vizinho, posicao: number) =>
    trackEvent("prospect_partner_click", {
      prospect_slug: prospect.slug,
      destination_slug: destination.slug,
      partner_path: v.caminho,
      position: posicao,
    });
  const notaGoogle =
    temAvaliacoes && google ? { rating: google.rating!, count: google.user_rating_count } : null;
  const comparativo = data.comparativo ?? null;
  const pontos = pontosDoLote({ preco, comparativo, google: notaGoogle });
  const origens = sobreOsDadosDoLote({
    preco,
    temDistancia: distancia != null,
    googleFetchedAt: temAvaliacoes ? (google?.fetched_at ?? null) : null,
    comparativo,
    temLadoALado: data.ladoALado != null,
  });
  const rota = linksDeRota({
    latitude: prospect.latitude,
    longitude: prospect.longitude,
    placeId: prospect.google_place_id,
  });
  const cliqueNaRota = (app: "google_maps" | "waze") =>
    trackEvent("prospect_route_click", {
      prospect_slug: prospect.slug,
      destination_slug: destination.slug,
      app,
    });
  // As perguntas do próprio lote (preço, endereço, reserva), antes das do aeroporto. Até
  // 07/12/2026 as 17 perguntas da ficha eram todas do destino, e a consulta "quanto custa o
  // bandeira park" não tinha par pergunta e resposta nesta página. Fato que a página já mostra,
  // nunca promessa (ADR-009/ADR-010). Ver src/lib/ficha-lote-mapeado.mjs.
  const perguntasDoLote: FaqCombinedItem[] = perguntasDoLoteMapeado({
    nome,
    endereco: prospect.address,
    distanciaTexto: distancia,
    referencia,
    preco,
    temReservaNoDestino: comReserva.length > 0,
    alternativas: comReserva.map((v) => ({
      nome: v.nome,
      preco: v.preco ? textoDoPreco(v.preco) : null,
    })),
  }).map((p, i) => ({
    id: `lote-${p.chave}`,
    scope: "auto",
    location_id: null,
    destination_id: null,
    question: p.question,
    answer: p.answer,
    sort_order: i,
    category: null,
    slug: null,
  }));
  // Um único FAQPage com as duas camadas, idêntico ao que a tela mostra (ADR-002).
  const faqDaPagina = [...perguntasDoLote, ...faqItems];
  // Lote mapeado não tem tabela transacional (ADR-010), então a description nunca diz "a
  // partir de" nem promete reserva. O que ela leva é o preço PESQUISADO que a página já mostra,
  // dizendo de onde ele vem e com a data; sem ele, a prova é a distância medida no banco. O CTA
  // leva à comparação, não ao carrinho.
  const description = buildMetaDescription({
    keyword: `${nomeDoLoteParaTitulo(prospect.name)}, ${destinationLabel}`,
    extra: distancia ? `a ${distancia} do terminal, em ${destination.city}` : destination.city,
    price: ganchoDoPrecoPesquisado(preco, notaGoogle),
    cta: "consultar",
  });

  return (
    <>
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={canonical} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={canonical} />
        <script type="application/ld+json">
          {serializarJsonLd(
            parkingFacilitySchema({
              name: nome,
              url: canonical,
              latitude: prospect.latitude,
              longitude: prospect.longitude,
              address: prospect.address,
              city: destination.city,
              state: destination.state,
              country: destination.country,
              description: prospect.description,
              amenities: prospect.amenities,
              postalCode: cepDoEndereco(prospect.address),
              hasMap: prospect.google_maps_url ?? google?.maps_uri ?? null,
              airport:
                destination.type === "airport"
                  ? { name: destination.name, iataCode: destination.code }
                  : null,
            }),
          )}
        </script>
        <script type="application/ld+json">
          {serializarJsonLd(
            webPageSchema({
              url: canonical,
              name: title,
              mainEntity: NO.lugar(canonical),
              // A data da pesquisa de preço é a última conferência de verdade desta ficha.
              // Sem preço em dia o campo não sai: data de build seria frescor inventado.
              dateModified: preco?.researchedAt ?? null,
              lastReviewed: preco?.researchedAt ?? null,
            }),
          )}
        </script>
        {/* Quem reserva online perto do destino: lista de nome e URL, uma por ficha. Não é
            `Offer` nem `Product` (ADR-010): o preço pesquisado deste lote segue fora do schema. */}
        {comReserva.length > 0 && (
          <script type="application/ld+json">
            {serializarJsonLd({
              ...itemListSchema(
                comReserva.map((v) => ({ name: v.nome, url: `${SITE_URL}${v.caminho}` })),
              ),
              name: `Estacionamentos com reserva online perto do ${referencia}`,
            })}
          </script>
        )}
        <script type="application/ld+json">
          {serializarJsonLd(
            breadcrumbSchema([
              { name: "Início", url: SITE_URL },
              { name: "Estacionamentos", url: `${SITE_URL}/estacionamentos` },
              { name: destinationLabel, url: `${SITE_URL}${caminhoDestino(destinoSlug)}` },
              { name: nome, url: canonical },
            ]),
          )}
        </script>
        {/* Um único FAQPage, idêntico ao visível (ADR-002): as perguntas do lote e as do
            aeroporto, na ordem da tela. */}
        <script type="application/ld+json">
          {serializarJsonLd(
            faqSchema(faqDaPagina.map((f) => ({ question: f.question, answer: f.answer }))),
          )}
        </script>
      </Helmet>

      <article
        className={
          temParceiros
            ? "mx-auto w-full max-w-3xl px-4 pb-28 pt-8 tablet:pt-12 desktop:grid desktop:max-w-6xl desktop:grid-cols-[minmax(0,1fr)_20rem] desktop:gap-x-10 desktop:pb-12"
            : "mx-auto w-full max-w-3xl px-4 py-8 tablet:py-12"
        }
      >
        <div className="min-w-0 desktop:col-start-1">
          <nav aria-label="Trilha de navegação" className="mb-4">
            <ol className="flex flex-wrap items-center gap-1.5 text-body-sm text-muted">
              <li>
                <Link to="/" className="hover:text-ink">
                  Início
                </Link>
              </li>
              <li aria-hidden className="text-muted-steel">
                ›
              </li>
              <li>
                <Link to={caminhoDestino(destinoSlug)} className="hover:text-ink">
                  {destinationLabel}
                </Link>
              </li>
              <li aria-hidden className="text-muted-steel">
                ›
              </li>
              <li aria-current="page" className="text-ink">
                {nome}
              </li>
            </ol>
          </nav>

          <header className="flex flex-col gap-3">
            <h1 className="text-balance text-display-xl text-ink">{h1}</h1>
            {/* Selo em texto, não tooltip: é a frase que explica ao leitor (e ao crawler)
              por que esta página não tem preço nem botão. Diz "em parceria com a Movepark"
              porque o lote pode ter reserva online no canal dele: o que não existe é a reserva
              por aqui (18/12/2026). */}
            {/* Sem borda de pílula: com ela o selo parecia botão e juntava cliques mortos
              (Clarity, dez/2026). É informação, então sai como texto com ícone, e a ação fica
              só no link ao lado, que tem cara e área de toque de link. */}
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span
                data-testid="selo-sem-reserva"
                className="inline-flex cursor-default items-center gap-1.5 text-body-sm text-muted"
              >
                <Info className="h-4 w-4 shrink-0" aria-hidden />
                Sem reserva online em parceria com a Movepark
              </span>
              {/* O caminho transparente para quem quer reservar: o comparador de preços DESTE
                aeroporto, nunca o site do lote nem um botão "reservar" com o nome dele. A
                página de preços só existe onde o motor tem parceiro; sem parceiro, o texto
                não promete "parceiros" e o link vai para a página do destino. */}
              <Link
                to={caminhoDoComparador({
                  caminhoPadrao: temParceiros
                    ? caminhoPrecos(destinoSlug)
                    : caminhoDestino(destinoSlug),
                  destCode: destination.code,
                  temParceiros,
                  query: datasDaUrl,
                })}
                data-cta="comparar-no-destino"
                className="inline-flex min-h-11 items-center gap-1.5 text-body-sm font-medium text-mp-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
              >
                {temParceiros
                  ? `Comparar estacionamentos parceiros em ${destinationLabel}`
                  : `Comparar estacionamentos em ${destinationLabel}`}
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
              </Link>
            </p>
            {/* Answer-first: onde fica, a que distância e de quem é a reserva, antes de qualquer
              bloco. É a frase que buscador e IA citam. */}
            <p className="text-pretty text-body-md text-muted">{abertura}</p>
            {/* Link contextual de autoridade (Conteúdo 64): a ficha que recebe link externo
              escoa para a página do destino com o termo de cabeça na âncora. Fica no topo do
              corpo, e não no rodapé, porque link editorial pesa mais que link de navegação.
              A frase fala das OUTRAS opções: este lote não tem reserva (ADR-010). */}
            {ancoraDestino && (
              <p className="text-pretty text-body-md text-muted">
                Para reservar online, veja as outras opções de{" "}
                <Link
                  to={caminhoDestino(destinoSlug)}
                  className="text-mp-primary underline underline-offset-2"
                >
                  {ancoraDestino}
                </Link>
                .
              </p>
            )}
          </header>
        </div>

        {/* Aviso de que este lote não vende pela Movepark, com quem vende ao lado. No celular
            fica logo abaixo do topo; no desktop vira a coluna lateral, grudada na rolagem. */}
        <ParceirosComReserva
          parceiros={parceirosNoTopo}
          referencia={referencia}
          temPreco={preco != null}
          sufixoDistancia={sufixoDistancia}
          onClique={cliqueNoParceiro}
          queryDeDatas={datasDaUrl}
          className="mt-6 desktop:sticky desktop:top-24 desktop:col-start-2 desktop:row-span-2 desktop:row-start-1 desktop:mt-0 desktop:self-start"
        />

        <div className="min-w-0 desktop:col-start-1">
          {/* "<marca> em resumo": os fatos do lote num bloco só, como a ficha do parceiro e a
            xpark. Só o que o banco sabe; traslado, vaga coberta e horário não entram porque
            ninguém verificou (ADR-010, regra de crescimento). */}
          <section className="mt-8 space-y-6" id="resumo" aria-labelledby="resumo-titulo">
            <h2 id="resumo-titulo" className="text-balance text-display-md text-ink">
              {nome} em resumo
            </h2>
            <dl className="grid grid-cols-1 gap-x-8 gap-y-4 tablet:grid-cols-2">
              {prospect.address && (
                <div className="space-y-0.5" data-fato="endereco">
                  <dt className="text-caption-sm text-muted">Endereço</dt>
                  <dd className="flex items-start gap-1.5 text-pretty text-body-md text-ink">
                    <MapPin aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-muted" />
                    {prospect.address}
                  </dd>
                </div>
              )}
              {distancia && (
                <div className="space-y-0.5" data-fato="distancia">
                  <dt className="text-caption-sm text-muted">Distância</dt>
                  <dd className="text-pretty text-body-md text-ink">
                    {distancia} do {referencia}, em linha reta
                  </dd>
                </div>
              )}
              {temAvaliacoes && google && (
                <div className="space-y-0.5" data-fato="google">
                  <dt className="text-caption-sm text-muted">Nota no Google</dt>
                  <dd className="text-pretty text-body-md text-ink">
                    {google.rating!.toLocaleString("pt-BR", {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}{" "}
                    de 5, em {google.user_rating_count.toLocaleString("pt-BR")} avaliações
                  </dd>
                </div>
              )}
              {prospect.amenities.length > 0 && (
                <div className="space-y-0.5" data-fato="comodidades">
                  <dt className="text-caption-sm text-muted">Comodidades</dt>
                  <dd className="text-pretty text-body-md text-ink">
                    {prospect.amenities.join(", ")}
                  </dd>
                </div>
              )}
              <div className="space-y-0.5" data-fato="reserva">
                <dt className="text-caption-sm text-muted">Reserva</dt>
                <dd className="text-pretty text-body-md text-ink">
                  Direto com o estacionamento. Ainda não vende pela Movepark.
                </dd>
              </div>
              {/* Declarado, não omitido: quem compara fichas precisa saber que a falta do dado é
                da pesquisa, e não que o lote não tem traslado. Sem fonte, a página não afirma
                nem nega (ADR-010). */}
              <div className="space-y-0.5" data-fato="nao-conferido">
                <dt className="text-caption-sm text-muted">Traslado, horário e vaga coberta</dt>
                <dd className="text-pretty text-body-md text-ink">
                  Não informados. A Movepark ainda não conferiu com o estacionamento.
                </dd>
              </div>
            </dl>

            {/* Preço pesquisado por nós, quando existe.

              Até 08/09/2026 esta linha era o texto fixo "Preço: não informado", e a MESMA
              página se contradizia: a FAQ logo abaixo citava R$ 18,49 do Bandeira Park e a
              tabela do destino mostrava a linha dele com "preço pesquisado em 08/09/2026".
              A frase de ausência continua, e é importante que continue: quem chega da busca
              precisa saber que a falta de preço é da oferta, não da página. */}
            <div className="space-y-3">
              <h3 className="text-balance text-title-sm text-ink">Quanto custa?</h3>
              {preco ? (
                <>
                  <div className="overflow-x-auto rounded-md border border-hairline">
                    <table className="w-full border-collapse text-body-sm tabular-nums">
                      <caption className="sr-only">
                        Preço total da estadia em {nome}, pesquisado no canal do estacionamento
                      </caption>
                      <thead>
                        <tr className="border-b border-hairline bg-surface-soft">
                          <th
                            scope="col"
                            className="px-3 py-3 text-left text-caption-sm font-medium text-muted tablet:px-4"
                          >
                            Diárias
                          </th>
                          <th
                            scope="col"
                            className="px-3 py-3 text-right text-caption-sm font-medium text-muted tablet:px-4"
                          >
                            Total
                          </th>
                          <th
                            scope="col"
                            className="px-3 py-3 text-right text-caption-sm font-medium text-muted tablet:px-4"
                          >
                            Por diária
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {preco.linhas.map((l) => (
                          <tr
                            key={l.days}
                            className="border-b border-hairline-soft last:border-b-0"
                          >
                            <th
                              scope="row"
                              className="whitespace-nowrap px-3 py-3 text-left font-normal text-ink tablet:px-4"
                            >
                              {l.label}
                            </th>
                            <td className="whitespace-nowrap px-3 py-3 text-right text-ink tablet:px-4">
                              {formatBRL(l.total)}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 text-right text-muted tablet:px-4">
                              {formatBRL(l.perDay)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-pretty text-caption-sm text-muted">
                    Preço pesquisado por nós em{" "}
                    <time dateTime={preco.researchedAt}>{formatDate(preco.researchedAt)}</time>, no
                    canal do próprio estacionamento. Não é reserva pela Movepark.
                  </p>
                </>
              ) : (
                <p className="text-body-md text-muted">
                  Preço: não informado. Este estacionamento ainda não publica tarifas na Movepark.
                </p>
              )}
            </div>
          </section>

          {prospect.description && (
            <section className="mt-8">
              <p className="text-pretty text-body-md text-body">{prospect.description}</p>
            </section>
          )}

          {/* O lote ao lado de quem reserva online e do estacionamento oficial do destino. */}
          <LadoALadoBlock
            titulo={`${nome} ou um estacionamento com reserva online?`}
            tabela={data.ladoALado}
            fraseDoOficial={fraseContraOOficial(data.ladoALado ?? null)}
            blocoRef={ladoALadoRef}
            className="mt-10"
          />

          {/* Posição de preço e de distância entre os estacionamentos do destino. */}
          {comparativo && (comparativo.preco.length > 0 || comparativo.distancia) && (
            <div className="mt-10">
              <ComparativoBlock
                titulo={`Como ${sujeitoDoLote(nome)} fica entre os estacionamentos do ${referencia}?`}
                comparativo={comparativo}
                fraseDaDistancia={
                  comparativo.distancia
                    ? `${nome} fica a ${formatDistance(comparativo.distancia.km)} do ${referencia}, em linha reta. A mediana dos ${comparativo.distancia.de} estacionamentos da região é ${formatDistance(comparativo.distancia.medianaKm)}.`
                    : null
                }
                caminhoDaTabela={caminhoPrecos(destinoSlug)}
                rotuloDaTabela={`Ver a tabela de preços do ${referencia}`}
              />
            </div>
          )}

          {/* Avaliações do Google: a única prova social que este lote pode ter, porque nota
            Movepark exige `booking` e aqui não existe reserva. Vem rotulada e atribuída,
            nunca somada a nada, e NÃO entra no JSON-LD acima: `aggregateRating` no schema
            afirmaria ao Google, em nome da Movepark, uma nota que é dele (§6 da spec).
            Fica antes do pedido de demanda de propósito: prova social pesa mais lida antes
            do CTA do que depois. */}
          {/* O clique dentro do bloco (ver mais, abrir no Google) conta uma vez por visita. */}
          <div
            onClickCapture={() => {
              if (avaliacoesClicadas.current) return;
              avaliacoesClicadas.current = true;
              trackEvent("prospect_reviews_click", {
                prospect_slug: prospect.slug,
                destination_slug: destination.slug,
              });
            }}
          >
            <GoogleReviewsBlock snapshot={data.google ?? null} placeName={nome} className="mt-10" />
          </div>

          <section className="mt-8">
            <h2 className="mb-3 text-balance text-display-md text-ink">
              Como chegar {sujeitoDoLote(nome, "a")}?
            </h2>
            <GoogleMapEmbed
              title={`Mapa de ${nome}`}
              target={{ latitude: prospect.latitude, longitude: prospect.longitude }}
              zoom={15}
              className="h-72 w-full rounded-md border border-hairline"
            />
            {/* Rota nos dois aplicativos que a pessoa usa no carro. São os únicos links externos
              da página além da atribuição do Google: site e motor de reserva do lote seguem
              proibidos. */}
            {rota && (
              <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-body-sm">
                <li>
                  <a
                    href={rota.google}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-mp-primary underline underline-offset-2"
                    onClick={() => cliqueNaRota("google_maps")}
                  >
                    Traçar rota no Google Maps
                  </a>
                </li>
                <li>
                  <a
                    href={rota.waze}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-mp-primary underline underline-offset-2"
                    onClick={() => cliqueNaRota("waze")}
                  >
                    Abrir no Waze
                  </a>
                </li>
              </ul>
            )}
          </section>

          <div className="mt-10">
            <PontosBlock pontos={pontos} />
          </div>

          {/* De onde vem cada número e de quando ele é, com o caminho para corrigir. */}
          <div className="mt-10 space-y-3">
            <SobreOsDadosBlock itens={origens} />
            <p className="max-w-[68ch] text-pretty text-body-sm text-body">
              Viu um dado errado ou é responsável por este estacionamento?{" "}
              <Link
                to="/contato"
                className="font-medium text-mp-primary underline underline-offset-2"
              >
                Fale com a Movepark
              </Link>{" "}
              e a gente corrige.
            </p>
          </div>

          {/* Perguntas do próprio lote: preço, endereço e reserva, com o que a página já
            mostra. Sem página própria (`/faq/<slug>` é de pergunta do banco). */}
          <section className="mt-10">
            <h2 className="mb-4 text-balance text-display-md text-ink">
              Perguntas sobre {sujeitoDoLote(nome)}
            </h2>
            <FaqList items={perguntasDoLote} linkDaPergunta={false} />
          </section>

          {/* As vizinhas do aeroporto, logo depois do "quer reservar aqui?": quem não pode
            reservar neste lote vê onde pode. Também é o que liga as fichas entre si, como a
            página do destino faz (auditoria de 02/12/2026 contra a xpark). */}
          <VizinhosDoLoteBlock
            vizinhos={data.vizinhos}
            heading={vizinhosHeading(destination)}
            tituloComReserva={`Alternativas ${sujeitoDoLote(nome, "a")} com reserva online`}
            sufixoDistancia={sufixoDistancia}
            className="mt-10"
          />

          {/* CTA primário: prova de demanda.
            Não pede e-mail nem telefone de propósito. A spec define este sinal como
            instrumentação, não mecanismo ("grava evento, não tabela nova"), e pedir
            contato para descartar seria coletar PII sem finalidade nem guarda. Quando o
            volume justificar uma tabela, o campo entra junto com ela. */}
          <section className="mt-10 rounded-lg bg-mp-pale p-6" id="interesse">
            {demandSent ? (
              <p className="text-body-md text-ink" role="status">
                Recebemos seu pedido. Quanto mais gente pede, mais rápido procuramos este
                estacionamento.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                <h2 className="text-balance text-display-md text-ink">
                  Quer reservar neste estacionamento?
                </h2>
                <p className="text-body-md text-body">
                  Registre seu interesse. É por onde a gente decide qual estacionamento procurar
                  primeiro.
                </p>
                <div>
                  {/* O Button base é `whitespace-nowrap` com altura fixa: em 375px o texto vazava
                    para fora. Aqui ele quebra em duas linhas e o botão ocupa a largura toda. */}
                  <Button
                    className="h-auto min-h-12 w-full whitespace-normal text-balance py-3 tablet:w-auto"
                    onClick={() => {
                      trackEvent("prospect_demand_signal", {
                        prospect_slug: prospect.slug,
                        destination_slug: destination.slug,
                      });
                      setDemandSent(true);
                    }}
                  >
                    Quero reservar aqui, me avise quando abrir
                  </Button>
                </div>
              </div>
            )}
          </section>

          {/* CTA secundário: reivindicação. Bloco próprio, com botão, como a spec pede.
            Enquanto o fluxo verificado do E0.17-g não existe, o botão leva ao cadastro de
            parceiro, que é um caminho real. O que ele não pode ser é um beco. */}
          <section className="mt-6 rounded-lg border border-hairline p-6">
            <h2 className="text-balance text-display-md text-ink">
              É o administrador deste estacionamento?
            </h2>
            <p className="mt-2 text-body-md text-body">
              Se o estacionamento é seu, a Movepark lista com reserva online e repassa o que for
              vendido.
            </p>
            <div className="mt-4">
              <Button asChild variant="outline">
                {/* O `?lote=` leva a referência para o cadastro: preenche o que a Places API
                  já resolveu e liga o lead à ficha, que é o que permite carimbar a
                  procedência quando a unidade nascer. Não é prova de titularidade, e o
                  processo de aprovação segue igual. */}
                <Link
                  to={`/seja-parceiro?lote=${prospect.id}`}
                  onClick={() =>
                    trackEvent("prospect_claim_intent", {
                      prospect_slug: prospect.slug,
                      destination_slug: destination.slug,
                    })
                  }
                >
                  Reivindicar esta página
                </Link>
              </Button>
            </div>
          </section>

          {/* FAQ do AEROPORTO (escopo destination): fato do destino, sem promessa
            de transação deste lote. Cada pergunta linka a própria página. */}
          {faqItems.length > 0 && (
            <section className="mt-10">
              <h2 className="mb-4 text-display-md text-ink">
                Perguntas frequentes sobre estacionar perto do {destinationLabel}
              </h2>
              <FaqList items={faqItems} />
            </section>
          )}

          {/* Leia também: posts do aeroporto, com o da marca deste lote na frente.

            Existia só como hook de cliente, então nenhum post recebia link daqui no HTML
            do build. Em Viracopos são 11 posts publicados sobre a praça, três deles de
            marca (Virapark, Garageinn, Bandeira Park), e a ficha de cada lote saía sem
            um único link para eles. */}
          {posts.length > 0 && (
            <section className="mt-10">
              <h2 className="mb-4 text-display-md text-ink">
                Leia também sobre estacionar no {destinationLabel}
              </h2>
              <ul className="divide-y divide-hairline border-y border-hairline">
                {posts.map((p) => (
                  <li key={p.slug} className="py-3">
                    <Link
                      to={`/blog/${p.slug}/`}
                      className="text-body-md text-ink underline-offset-2 hover:text-mp-primary hover:underline"
                    >
                      {p.title}
                    </Link>
                    {p.excerpt && (
                      <p className="mt-1 text-pretty text-body-sm text-muted">{p.excerpt}</p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="mt-10">
            <Link
              to={caminhoDestino(destinoSlug)}
              className="inline-flex min-h-11 items-center text-body-sm font-medium text-mp-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
            >
              Ver estacionamentos com reserva no {destinationLabel} →
            </Link>
          </div>
        </div>
      </article>
      {temParceiros && (
        <BarraDeReservaOnline
          onClique={() =>
            trackEvent("prospect_partner_click", {
              prospect_slug: prospect.slug,
              destination_slug: destination.slug,
              partner_path: "#reserva-online",
              position: 0,
            })
          }
        />
      )}
    </>
  );
}
