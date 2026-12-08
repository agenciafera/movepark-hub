// Card "De onde vêm as vendas": receita e vendas pagas por canal de aquisição, no período do
// dashboard e com o período anterior (docs/specs/canais-de-aquisicao.md).
//
// A classificação é uma só e mora no banco (`marketing_channel`); a tela ordena, mostra e compara.
// Lista à esquerda (ícone do canal, receita, barra de participação, vendas e variação), mistura
// semanal à direita em barras de 100%, para ver se a composição está mudando e não só o total.
// Funciona igual na visão da rede e na de uma unidade: o recorte vem dos filtros do Manager.

import * as React from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  ArrowSquareIn,
  DotsThreeOutline,
  Globe,
  GoogleLogo,
  MagnifyingGlass,
  MetaLogo,
  PaperPlaneTilt,
  Sparkle,
  Storefront,
} from "@phosphor-icons/react";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { Panel, PanelTitle } from "@/components/shared/Panel";
import { InstagramMark, WhatsappMark } from "@/components/shared/SocialMarks";
import { useMarketingChannels } from "@/features/attribution/api";
import {
  channelRows,
  deltaLabel,
  weeklyMix,
  type ChannelRowView,
} from "@/features/attribution/channel.logic";
import type { Range } from "@/features/manager-filters/managerFilters.logic";
import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";

type IconProps = { className?: string };

/** Ícone por canal: marca quando o canal é uma marca, Phosphor quando é um conceito. */
const ICONE: Record<string, React.ComponentType<IconProps>> = {
  google_ads: (p) => <GoogleLogo weight="bold" className={p.className} />,
  busca_organica: (p) => <MagnifyingGlass className={p.className} />,
  meta_ads: (p) => <MetaLogo weight="bold" className={p.className} />,
  social_organico: InstagramMark,
  ia: (p) => <Sparkle className={p.className} />,
  site_parceiro: (p) => <Storefront className={p.className} />,
  site_movepark: (p) => <Globe className={p.className} />,
  mia: WhatsappMark,
  crm: (p) => <PaperPlaneTilt className={p.className} />,
  direto: (p) => <ArrowSquareIn className={p.className} />,
  outro: (p) => <DotsThreeOutline className={p.className} />,
};

/** Cor por canal, da paleta da marca; a mesma na barra da lista e na pilha semanal. */
const COR: Record<string, string> = {
  google_ads: "hsl(var(--mp-primary))",
  busca_organica: "hsl(var(--mp-teal))",
  meta_ads: "hsl(var(--mp-indigo))",
  social_organico: "hsl(var(--mp-violet))",
  ia: "hsl(var(--mp-navy))",
  site_parceiro: "hsl(var(--mp-red-deep))",
  site_movepark: "hsl(var(--mp-red))",
  mia: "hsl(var(--mp-teal))",
  crm: "hsl(var(--mp-violet-on-navy))",
  direto: "hsl(var(--muted-soft))",
  outro: "hsl(var(--surface-strong))",
};
const corDe = (channel: string) => COR[channel] ?? "hsl(var(--surface-strong))";

function Icone({ channel, className }: { channel: string; className?: string }) {
  const C = ICONE[channel] ?? ICONE.outro;
  return <C className={className} />;
}

function Variacao({ delta }: { delta: number | null }) {
  const texto = deltaLabel(delta);
  const tom =
    delta === null
      ? "text-mp-indigo"
      : delta > 0
        ? "text-mp-teal"
        : delta < 0
          ? "text-mp-red-deep"
          : "text-muted-soft";
  return (
    <span className={cn("shrink-0 tabular-nums", tom)} title="Receita contra o período anterior">
      {texto}
    </span>
  );
}

function Linha({ row, mostraOrigem }: { row: ChannelRowView; mostraOrigem: boolean }) {
  const origem =
    mostraOrigem && row.hubPaid > 0 && row.wlPaid > 0
      ? ` (${row.hubPaid} no Hub, ${row.wlPaid} no site)`
      : "";
  return (
    <li className="flex gap-3">
      <span
        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-surface-soft text-ink"
        aria-hidden
      >
        <Icone channel={row.channel} className="h-4.5 w-4.5" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-3 text-body-sm">
          <span className="truncate text-ink">{row.label}</span>
          <span className="shrink-0 tabular-nums text-ink">{formatBRL(row.revenue)}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-surface-strong">
          <div
            className="h-full rounded-full"
            style={{ width: `${row.share}%`, backgroundColor: corDe(row.channel) }}
          />
        </div>
        <div className="flex items-baseline justify-between gap-3 text-caption-sm text-muted-soft">
          <span className="truncate">
            {row.paid.toLocaleString("pt-BR")} {row.paid === 1 ? "venda" : "vendas"}
            {origem} · {row.share}%
          </span>
          <Variacao delta={row.delta} />
        </div>
      </div>
    </li>
  );
}

type TooltipItem = { dataKey?: string | number; value?: number | string; color?: string; name?: string };

function MixTooltip({
  active,
  payload,
  label,
  rotulos,
}: {
  active?: boolean;
  payload?: TooltipItem[];
  label?: string;
  rotulos: Record<string, string>;
}) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((acc, p) => acc + Number(p.value ?? 0), 0);
  return (
    <div className="rounded-md border border-hairline bg-canvas px-3 py-2 text-caption-sm shadow-sm">
      <div className="mb-1 text-muted">Semana de {label}</div>
      {[...payload]
        .filter((p) => Number(p.value ?? 0) > 0)
        .sort((a, b) => Number(b.value ?? 0) - Number(a.value ?? 0))
        .map((p) => (
          <div key={String(p.dataKey)} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-ink">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color }} />
              {rotulos[String(p.dataKey)] ?? String(p.dataKey)}
            </span>
            <span className="tabular-nums text-ink">
              {total > 0 ? Math.round((Number(p.value) / total) * 100) : 0}%
            </span>
          </div>
        ))}
    </div>
  );
}

export function ChannelsPanel({
  range,
  compareRange,
  locationIds,
  source,
  aside,
  className,
}: {
  range: Range;
  compareRange: Range | null;
  locationIds?: string[];
  source: "hub" | "wl" | "all";
  /** Linha de contexto do título (o rótulo do período). */
  aside?: React.ReactNode;
  className?: string;
}) {
  const q = useMarketingChannels(range, compareRange, locationIds, source);
  const rows = React.useMemo(() => channelRows(q.data), [q.data]);
  const mix = React.useMemo(() => weeklyMix(q.data), [q.data]);
  const rotulos = React.useMemo(
    () => Object.fromEntries(rows.map((r) => [r.channel, r.label])),
    [rows],
  );
  const totalPago = q.data?.totals.paid ?? 0;
  const semOrigem = rows.find((r) => r.channel === "direto");
  const comMistura = mix.points.length >= 2;

  return (
    <Panel className={cn("flex min-h-0 flex-col", className)}>
      <PanelTitle aside={aside}>De onde vêm as vendas</PanelTitle>
      {q.isLoading ? (
        <Skeleton className="mt-5 h-48 w-full" />
      ) : q.isError ? (
        <EmptyState
          title="Não deu para ler os canais"
          description="Tente de novo em instantes. Se continuar, a RPC marketing_channel_summary está recusando."
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Sem venda paga no período"
          description="Quando houver, a quebra por canal (Google, Meta, busca, Mia, site do estacionamento) aparece aqui."
        />
      ) : (
        <div
          className={cn(
            "mt-5 grid min-h-0 flex-1 grid-cols-1 gap-6",
            comMistura && "desktop:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]",
          )}
        >
          <div className="flex min-h-0 flex-col gap-3">
            <p className="text-body-sm text-muted">
              {totalPago.toLocaleString("pt-BR")} {totalPago === 1 ? "venda paga" : "vendas pagas"}
              {rows[0] ? `, ${rows[0].share}% da receita vindo de ${rows[0].label}` : ""}
              {semOrigem && semOrigem.share >= 20
                ? `. ${semOrigem.share}% chegou sem origem: vale fechar os UTMs.`
                : "."}
            </p>
            <ul className="flex flex-col gap-3.5 overflow-y-auto pr-1">
              {rows.map((r) => (
                <Linha key={r.channel} row={r} mostraOrigem={source === "all"} />
              ))}
            </ul>
            <Link
              to="/manager/attribution"
              className="mt-1 text-caption-sm text-mp-indigo hover:underline"
            >
              Ver a atribuição completa
            </Link>
          </div>
          {comMistura && (
            <div className="flex min-h-[220px] flex-col">
              <p className="mb-2 text-caption-sm text-muted-soft">
                Mistura por semana (participação na receita)
              </p>
              <div className="min-h-0 flex-1">
                <ResponsiveContainer width="100%" height="100%" minHeight={200}>
                  <BarChart data={mix.points} stackOffset="expand" barCategoryGap="18%">
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      stroke="hsl(var(--muted-soft))"
                      fontSize={11}
                    />
                    <YAxis hide domain={[0, 1]} />
                    <Tooltip
                      cursor={{ fill: "hsl(var(--surface-soft))" }}
                      content={<MixTooltip rotulos={rotulos} />}
                    />
                    {mix.channels.map((c, i) => (
                      <Bar
                        key={c}
                        dataKey={c}
                        stackId="mix"
                        fill={corDe(c)}
                        radius={i === mix.channels.length - 1 ? [4, 4, 0, 0] : 0}
                        isAnimationActive={false}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}
