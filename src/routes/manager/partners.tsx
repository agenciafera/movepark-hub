import * as React from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowsOut,
  Handshake,
  Kanban,
  List,
  MagnifyingGlass,
  Plus,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { usePartnerApplications, usePartnerAction } from "@/features/onboarding/managerApi";
import { partnerApproveMessage } from "@/features/onboarding/partnerActionMessages";
import { ApplicationDrawer } from "@/features/onboarding/ApplicationDrawer";
import { RejectDialog } from "@/features/onboarding/RejectDialog";
import { PartnersKanban } from "@/features/onboarding/PartnersKanban";
import { PartnersFilters } from "@/features/onboarding/PartnersFilters";
import {
  applyPartnersFilters,
  emptyPartnersFilters,
  type PartnersFilters as Filters,
} from "@/features/onboarding/partnersFilters.logic";
import { onboardingStatusLabel, onboardingStatusTone } from "@/features/onboarding/status";
import type { OnboardingStatus, PartnerApplication, ProspectStatus } from "@/types/domain";

// Prospecção
import { useBusinessProspects } from "@/features/business-prospects/api";
import type { ProspectFilters, ProspectListItem } from "@/features/business-prospects/api";
import { ProspectDrawer } from "@/features/business-prospects/ProspectDrawer";
import { ProspectCreateSheet } from "@/features/business-prospects/ProspectCreateSheet";
import {
  prospectStatusLabel,
  prospectStatusTone,
} from "@/features/business-prospects/prospectStatusLabels";

type PartnersView = "kanban" | "list";

function fmtDate(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function ViewToggle({
  view,
  onChange,
}: {
  view: PartnersView;
  onChange: (v: PartnersView) => void;
}) {
  const options: { value: PartnersView; label: string; Icon: typeof List }[] = [
    { value: "kanban", label: "Ver em kanban", Icon: Kanban },
    { value: "list", label: "Ver em lista", Icon: List },
  ];
  return (
    <div className="inline-flex items-center gap-1 rounded-md bg-surface-pale p-1">
      {options.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          aria-label={label}
          aria-pressed={view === value}
          onClick={() => onChange(value)}
          className={cn(
            "inline-flex h-8 w-9 items-center justify-center rounded-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1",
            view === value ? "bg-ink text-white" : "text-mp-indigo hover:text-ink",
          )}
        >
          <Icon className="h-4 w-4" />
        </button>
      ))}
    </div>
  );
}

// ── Aba de Solicitações ──────────────────────────────────────────────────
function SolicitacoesTab() {
  const { data, isLoading } = usePartnerApplications();
  const action = usePartnerAction();
  const [view, setView] = React.useState<PartnersView>("kanban");
  const [filters, setFilters] = React.useState<Filters>(emptyPartnersFilters);
  const [selected, setSelected] = React.useState<PartnerApplication | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [movingId, setMovingId] = React.useState<string | null>(null);
  const [fullscreen, setFullscreen] = React.useState(false);

  const apps = data ?? [];
  const visible = applyPartnersFilters(apps, filters);

  function patchFilters(patch: Partial<Filters>) {
    setFilters((f) => ({ ...f, ...patch }));
  }

  function openDrawer(app: PartnerApplication) {
    setSelected(app);
    setDrawerOpen(true);
  }

  function openReject(app: PartnerApplication) {
    setSelected(app);
    setDrawerOpen(false);
    setRejectOpen(true);
  }

  async function handleMove(app: PartnerApplication, target: OnboardingStatus) {
    if (target === "rejected") {
      openReject(app);
      return;
    }
    if (target === "approved") {
      setMovingId(app.company_id);
      try {
        const res = await action.mutateAsync({ company_id: app.company_id, action: "approve" });
        const msg = partnerApproveMessage(res);
        if (msg.ok) toast.success(msg.text);
        else toast.warning(msg.text);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Erro ao aprovar");
      } finally {
        setMovingId(null);
      }
    }
  }

  const filtersEl =
    !isLoading && apps.length > 0 ? (
      <PartnersFilters
        apps={apps}
        filters={filters}
        onChange={patchFilters}
        resultCount={visible.length}
      />
    ) : null;

  const content = isLoading ? (
    <Skeleton className="h-64 w-full" />
  ) : apps.length === 0 ? (
    <EmptyState
      icon={<Handshake className="h-10 w-10" />}
      title="Nenhuma solicitação"
      description="Quando um estacionamento se cadastrar, ele aparece aqui."
    />
  ) : visible.length === 0 ? (
    <EmptyState
      icon={<Handshake className="h-10 w-10" />}
      title="Nada com esses filtros"
      description="Ajuste ou limpe os filtros para ver outras solicitações."
    />
  ) : view === "kanban" ? (
    <PartnersKanban
      applications={visible}
      onSelect={openDrawer}
      onMove={handleMove}
      movingId={movingId}
    />
  ) : (
    <div className="overflow-x-auto rounded-md border border-hairline">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Empresa</TableHead>
            <TableHead>Responsável</TableHead>
            <TableHead>Contato</TableHead>
            <TableHead>Cidade/UF</TableHead>
            <TableHead>Vagas</TableHead>
            <TableHead>Canal</TableHead>
            <TableHead>Recebido</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.map((a) => (
            <TableRow key={a.company_id} className="cursor-pointer" onClick={() => openDrawer(a)}>
              <TableCell className="font-medium text-ink">{a.company?.name}</TableCell>
              <TableCell>{a.contact_name}</TableCell>
              <TableCell>
                <div className="flex flex-col">
                  <span>{a.contact_email}</span>
                  <span className="text-caption text-muted">{a.contact_phone}</span>
                </div>
              </TableCell>
              <TableCell>{[a.city, a.state].filter(Boolean).join(" / ") || "-"}</TableCell>
              <TableCell>{a.estimated_spots ?? "-"}</TableCell>
              <TableCell>{a.utm_source ?? "-"}</TableCell>
              <TableCell>{fmtDate(a.submitted_at)}</TableCell>
              <TableCell>
                <Badge tone={onboardingStatusTone[(a.company?.onboarding_status ?? "pending_review") as OnboardingStatus]}>
                  {onboardingStatusLabel[(a.company?.onboarding_status ?? "pending_review") as OnboardingStatus]}
                </Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );

  const drawers = (
    <>
      <ApplicationDrawer
        application={selected}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onReject={openReject}
      />
      <RejectDialog
        companyId={selected?.company_id ?? null}
        companyName={selected?.company?.name}
        open={rejectOpen}
        onOpenChange={setRejectOpen}
      />
    </>
  );

  if (fullscreen) {
    return (
      <>
        <div className="fixed inset-0 z-50 flex flex-col bg-canvas">
          <div className="flex items-center gap-3 border-b border-hairline px-4 py-3">
            <Button variant="ghost" size="sm" onClick={() => setFullscreen(false)}>
              <ArrowLeft className="h-4 w-4" /> Voltar
            </Button>
            <span className="text-title-md text-ink">Parceiros - Solicitações</span>
            {filtersEl && <div className="ml-auto min-w-0 overflow-x-auto">{filtersEl}</div>}
          </div>
          <div className="flex-1 overflow-auto p-4">{content}</div>
        </div>
        {drawers}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardContent className="flex flex-col gap-3 p-4">
          <div className="flex items-center gap-2">
            <ViewToggle view={view} onChange={setView} />
            {view === "kanban" && apps.length > 0 && (
              <Button variant="secondary" size="sm" onClick={() => setFullscreen(true)}>
                <ArrowsOut className="h-4 w-4" /> Tela cheia
              </Button>
            )}
          </div>
          {filtersEl}
        </CardContent>
      </Card>

      {content}
      {drawers}
    </div>
  );
}

// ── Aba de Prospecção ────────────────────────────────────────────────────
function ProspeccaoFilters({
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

function ProspeccaoTab() {
  const [filters, setFilters] = React.useState<ProspectFilters>({});
  const { data, isLoading } = useBusinessProspects(filters);
  const [selected, setSelected] = React.useState<ProspectListItem | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [creating, setCreating] = React.useState(false);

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
          : "Importe a planilha ou cadastre um lead pelo botão Novo lead"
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
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setCreating(true)} className="gap-1.5">
          <Plus className="h-4 w-4" />
          Novo lead
        </Button>
      </div>

      {!isLoading && prospects.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <ProspeccaoFilters filters={filters} onChange={setFilters} resultCount={prospects.length} />
          </CardContent>
        </Card>
      )}

      {content}

      <ProspectDrawer prospect={selected} open={drawerOpen} onOpenChange={setDrawerOpen} />
      <ProspectCreateSheet open={creating} onOpenChange={setCreating} />
    </div>
  );
}

// ── Componente principal ─────────────────────────────────────────────────
export default function ManagerPartners() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Parceiros"
        description="Solicitações de cadastro e leads de prospecção de estacionamentos."
      />

      <Tabs defaultValue="solicitacoes" className="w-full">
        <TabsList>
          <TabsTrigger value="solicitacoes">Solicitações</TabsTrigger>
          <TabsTrigger value="prospeccao">Prospecção</TabsTrigger>
        </TabsList>
        <TabsContent value="solicitacoes" className="mt-6">
          <SolicitacoesTab />
        </TabsContent>
        <TabsContent value="prospeccao" className="mt-6">
          <ProspeccaoTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
