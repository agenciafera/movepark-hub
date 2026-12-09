import * as React from "react";
import { MagnifyingGlass, Handshake } from "@phosphor-icons/react";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useBusinessProspects } from "@/features/business-prospects/api";
import type { ProspectFilters } from "@/features/business-prospects/api";
import { ProspectDrawer } from "@/features/business-prospects/ProspectDrawer";
import {
  prospectStatusLabel,
  prospectStatusTone,
} from "@/features/business-prospects/prospectStatusLabels";
import type { ProspectListItem } from "@/features/business-prospects/api";
import type { ProspectStatus } from "@/types/domain";

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function ProspectFilters({
  filters,
  onChange,
  resultCount,
}: {
  filters: ProspectFilters;
  onChange: (f: ProspectFilters) => void;
  resultCount: number;
}) {
  const statusOptions: Array<{ value: ProspectStatus; label: string }> = [
    { value: "novo", label: "Novo" },
    { value: "contatado", label: "Contatado" },
    { value: "em_negociacao", label: "Em negociação" },
    { value: "ganho", label: "Ganho" },
    { value: "perdido", label: "Perdido" },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Select
          value={filters.status ?? "todos"}
          onValueChange={(v) => onChange({ ...filters, status: v === "todos" ? null : (v as ProspectStatus) })}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Todos os status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os status</SelectItem>
            {statusOptions.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {(filters.status || filters.aeroporto) && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onChange({ status: null, aeroporto: null })}
          >
            Limpar filtros
          </Button>
        )}
      </div>

      {resultCount > 0 && (
        <p className="text-body-sm text-muted">
          {resultCount} {resultCount === 1 ? "lead encontrado" : "leads encontrados"}
        </p>
      )}
    </div>
  );
}

export default function ManagerProspeccao() {
  const [filters, setFilters] = React.useState<ProspectFilters>({});
  const { data, isLoading } = useBusinessProspects(filters);
  const [selected, setSelected] = React.useState<ProspectListItem | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  const prospects = data ?? [];

  function openDrawer(prospect: ProspectListItem) {
    setSelected(prospect);
    setDrawerOpen(true);
  }

  const content = isLoading ? (
    <Skeleton className="h-64 w-full" />
  ) : prospects.length === 0 ? (
    <EmptyState
      icon={<MagnifyingGlass className="h-10 w-10" />}
      title={filters.status || filters.aeroporto ? "Nada com esses filtros" : "Nenhum lead"}
      description={
        filters.status || filters.aeroporto
          ? "Ajuste ou limpe os filtros para ver outros leads"
          : "Quando um lead de prospecção B2B for adicionado, ele aparece aqui"
      }
    />
  ) : (
    <div className="overflow-x-auto rounded-md border border-hairline">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Empresa</TableHead>
            <TableHead>CNPJ</TableHead>
            <TableHead>Aeroporto</TableHead>
            <TableHead>Contato</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Apontamentos</TableHead>
            <TableHead>Criado em</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {prospects.map((p) => (
            <TableRow key={p.id} className="cursor-pointer" onClick={() => openDrawer(p)}>
              <TableCell className="font-medium text-ink">
                <div className="flex flex-col">
                  <span>{p.nome_fantasia}</span>
                  {p.razao_social && (
                    <span className="text-caption text-muted">{p.razao_social}</span>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <span className="font-mono text-caption">{p.cnpj}</span>
              </TableCell>
              <TableCell>{p.aeroporto}</TableCell>
              <TableCell>
                <div className="flex flex-col">
                  {p.whatsapp_comercial && (
                    <span className="text-caption">{p.whatsapp_comercial}</span>
                  )}
                  {p.email && <span className="text-caption text-muted">{p.email}</span>}
                  {!p.whatsapp_comercial && !p.email && (
                    <span className="text-caption text-muted">-</span>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <Badge tone={prospectStatusTone[p.status]}>{prospectStatusLabel[p.status]}</Badge>
              </TableCell>
              <TableCell>
                <span className="text-body-sm text-muted">{p.note_count}</span>
              </TableCell>
              <TableCell>
                <span className="text-caption text-muted">{fmtDate(p.created_at)}</span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Prospecção"
        description="Leads de prospecção B2B de estacionamentos parceiros"
      />

      {!isLoading && prospects.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <ProspectFilters filters={filters} onChange={setFilters} resultCount={prospects.length} />
          </CardContent>
        </Card>
      )}

      {content}

      <ProspectDrawer prospect={selected} open={drawerOpen} onOpenChange={setDrawerOpen} />
    </div>
  );
}
