import * as React from "react";
import { toast } from "sonner";
import {
  BellRinging,
  ArrowsIn,
  ArrowsOut,
  Kanban,
  List,
  MagnifyingGlass,
  Plus,
  Trophy,
  UsersThree,
  WhatsappLogo,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/auth/context";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import type { ProspectStatus } from "@/types/domain";
import {
  useBusinessProspects,
  useMoveProspect,
  useProspectTeam,
  type ProspectListItem,
} from "./api";
import { ProspectDrawer } from "./ProspectDrawer";
import { ProspectCreateSheet } from "./ProspectCreateSheet";
import { ProspectKanban } from "./ProspectKanban";
import { ProspectSellersDialog } from "./ProspectSellersDialog";
import { useProspectFullscreen } from "./useProspectFullscreen";
import { AirportFilter, AirportTag } from "./ProspectAirport";
import {
  EMPTY_BOARD_FILTERS,
  airportCounts,
  airportStorageKey,
  parseStoredAirports,
  toggleAirport,
  dueCount,
  filterProspects,
  hasActiveFilters,
  personLabel,
  reminderState,
  type BoardFilters,
} from "./prospectKanban.logic";
import { PROSPECT_STAGES, prospectStatusLabel, prospectStatusTone } from "./prospectStatusLabels";
import { ProspectCelebration } from "./ProspectCelebration";
import { ProspectGoalBar } from "./ProspectGoalBar";
import { ProspectRanking } from "./ProspectRanking";
import { ProspectMyPhoto } from "./ProspectMyPhoto";
import { ProspectAvatar } from "./ProspectAvatar";
import { extractEmails, extractPhones } from "./prospectContact.logic";
import { celebrateWin, isWin, primeAudio } from "./prospectCelebration.logic";

type View = "kanban" | "list";

const TODOS = "_todos";

function fmtDate(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function ViewToggle({ view, onChange }: { view: View; onChange: (v: View) => void }) {
  const options: { value: View; label: string; Icon: typeof List }[] = [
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

/**
 * Área de trabalho da prospecção B2B: kanban (padrão) ou lista, filtros, novo lead e painel do
 * lead. Vive na aba Prospecção do Manager e na tela do vendedor (`/manager/vendas`). Só o admin
 * vê o botão de vendedores.
 */
/**
 * Contato na lista: só os números de WhatsApp e os e-mails, sem a nota da pesquisa (de onde veio,
 * link, "não encontrado"). A nota continua no painel do lead.
 */
function ContactCell({
  id,
  whatsapp,
  email,
}: {
  id: string;
  whatsapp: string | null;
  email: string | null;
}) {
  const phones = extractPhones(whatsapp);
  const emails = extractEmails(email);
  if (phones.length === 0 && emails.length === 0) {
    return <span className="text-caption text-muted">-</span>;
  }
  return (
    <div data-testid={`prospect-row-contact-${id}`} className="flex flex-col gap-0.5">
      {phones.map((ph) => (
        <span key={ph.digits} className="flex items-center gap-1.5 text-caption text-ink">
          <WhatsappLogo size={14} weight="fill" className="shrink-0 text-success" />
          {ph.display}
        </span>
      ))}
      {emails.map((e) => (
        <span key={e} className="text-caption text-muted">
          {e}
        </span>
      ))}
    </div>
  );
}

export function ProspectWorkspace({ now }: { now?: Date }) {
  const { session } = useAuth();
  const isAdmin = session?.role === "hub_admin";
  const { data, isLoading } = useBusinessProspects();
  const { data: team } = useProspectTeam();
  const move = useMoveProspect();

  const [view, setView] = React.useState<View>("kanban");
  const [filters, setFilters] = React.useState<BoardFilters>(EMPTY_BOARD_FILTERS);
  const [selected, setSelected] = React.useState<ProspectListItem | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const [sellersOpen, setSellersOpen] = React.useState(false);
  // Tela cheia: com as colunas de 320px o quadro não cabe ao lado da sidebar do Manager.
  const { fullscreen, alternar } = useProspectFullscreen();

  const clock = now ?? new Date();
  const all = data ?? [];
  const airports = airportCounts(all);
  // Aeroporto guardado que não tem mais lead nenhum não pode esconder a tela inteira.
  const present = new Set(airports.map((a) => a.code));
  const activeAirports = all.length > 0 ? filters.aeroportos.filter((c) => present.has(c)) : [];
  const effective = { ...filters, aeroportos: activeAirports };
  const visible = filterProspects(all, effective, { userId: session?.userId ?? null, now: clock });
  const due = dueCount(all, clock);

  // Os aeroportos que a pessoa trabalha voltam como ela deixou (guardados por usuário).
  const storageKey = airportStorageKey(session?.userId ?? null);
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    let saved: string[] = [];
    try {
      saved = parseStoredAirports(window.localStorage.getItem(storageKey));
    } catch {
      /* navegador sem storage: segue sem lembrar */
    }
    setFilters((f) => ({ ...f, aeroportos: saved }));
    setLoadedKey(storageKey);
  }, [storageKey]);
  React.useEffect(() => {
    if (typeof window === "undefined" || loadedKey !== storageKey) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(filters.aeroportos));
    } catch {
      /* idem */
    }
  }, [filters.aeroportos, storageKey, loadedKey]);

  // Ranking numa gaveta lateral: começa fechado e abre pelo botão do cabeçalho ou pela aba.
  const [rankingOpen, setRankingOpen] = React.useState(false);

  function patch(p: Partial<BoardFilters>) {
    setFilters((f) => ({ ...f, ...p }));
  }

  function openDrawer(p: ProspectListItem) {
    setSelected(p);
    setDrawerOpen(true);
  }

  function handleMove(p: ProspectListItem, target: ProspectStatus) {
    const won = isWin(p.status, target);
    // O áudio só destrava no gesto (soltar o card); a buzina toca quando o banco confirma.
    if (won) primeAudio();
    move.mutate(
      { id: p.id, status: target },
      {
        onSuccess: () => {
          toast.success(`${p.nome_fantasia} foi para ${prospectStatusLabel[target]}`);
          if (won) celebrateWin(p.nome_fantasia, p.responsible_name);
        },
        onError: () => toast.error("Não foi possível mover o lead"),
      },
    );
  }

  const filtering = hasActiveFilters(effective);

  const content = isLoading ? (
    <Skeleton className="h-64 w-full" />
  ) : all.length === 0 ? (
    <EmptyState
      icon={<MagnifyingGlass className="h-10 w-10" />}
      title="Nenhum lead"
      description="Cadastre um lead pelo botão Novo lead"
    />
  ) : visible.length === 0 ? (
    <EmptyState
      icon={<MagnifyingGlass className="h-10 w-10" />}
      title="Nada com esses filtros"
      description="Ajuste ou limpe os filtros para ver outros leads"
    />
  ) : view === "kanban" ? (
    <ProspectKanban
      prospects={visible}
      onSelect={openDrawer}
      onMove={handleMove}
      canMove
      fullscreen={fullscreen}
      now={clock}
    />
  ) : (
    <div className="overflow-x-auto rounded-md border border-hairline">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Empresa</TableHead>
            <TableHead>Aeroporto</TableHead>
            <TableHead>Etapa</TableHead>
            <TableHead>Responsável</TableHead>
            <TableHead>Próximo lembrete</TableHead>
            <TableHead>Contato</TableHead>
            <TableHead>Criado em</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.map((p) => {
            const rem = reminderState(p.next_reminder_at, clock);
            return (
              <TableRow key={p.id} className="cursor-pointer" onClick={() => openDrawer(p)}>
                <TableCell className="font-medium text-ink">
                  <div className="flex flex-col">
                    <span>{p.nome_fantasia}</span>
                    <span className="font-mono text-caption text-muted">{p.cnpj}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <AirportTag code={p.aeroporto} />
                </TableCell>
                <TableCell>
                  <Badge tone={prospectStatusTone[p.status]}>{prospectStatusLabel[p.status]}</Badge>
                </TableCell>
                <TableCell>
                  {p.responsible_name ? (
                    <span
                      data-testid={`prospect-row-responsible-${p.id}`}
                      className="flex items-center gap-2 text-body-sm"
                    >
                      <ProspectAvatar
                        name={p.responsible_name}
                        photo={p.responsible_avatar_url}
                        id={`row-${p.id}`}
                      />
                      {p.responsible_name}
                    </span>
                  ) : (
                    <span className="text-body-sm text-muted">-</span>
                  )}
                </TableCell>
                <TableCell>
                  <span
                    className={cn(
                      "text-caption",
                      rem === "atrasado" ? "font-medium text-error" : "text-muted",
                    )}
                  >
                    {p.next_reminder_at
                      ? `${rem === "atrasado" ? "Atrasado · " : rem === "hoje" ? "Hoje · " : ""}${fmtDate(p.next_reminder_at)}`
                      : "-"}
                  </span>
                </TableCell>
                <TableCell>
                  <ContactCell id={p.id} whatsapp={p.whatsapp_comercial} email={p.email} />
                </TableCell>
                <TableCell>
                  <span className="text-caption text-muted">{fmtDate(p.created_at)}</span>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );

  const toolbar = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      {/* Mesmo botão e mesmo lugar da aba Solicitações: colado no alternador de visão. */}
      <div className="flex items-center gap-2">
        <ViewToggle view={view} onChange={setView} />
        <Button
          variant="secondary"
          size="sm"
          onClick={alternar}
          aria-pressed={fullscreen}
          title={fullscreen ? "Sair da tela cheia (Esc)" : "Tela cheia"}
          data-testid="prospect-fullscreen-toggle"
        >
          {fullscreen ? <ArrowsIn className="h-4 w-4" /> : <ArrowsOut className="h-4 w-4" />}
          {fullscreen ? "Sair da tela cheia" : "Tela cheia"}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ProspectMyPhoto
          userId={session?.userId ?? null}
          name={session?.fullName?.trim() || session?.email || "Você"}
        />
        <Button
          size="sm"
          variant="outline"
          onClick={() => setRankingOpen(true)}
          aria-expanded={rankingOpen}
          className="gap-1.5"
          data-testid="prospect-ranking-toggle"
        >
          <Trophy className="h-4 w-4" />
          Ranking
        </Button>
        {isAdmin && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setSellersOpen(true)}
            className="gap-1.5"
          >
            <UsersThree className="h-4 w-4" />
            Vendedores
          </Button>
        )}
        <Button size="sm" onClick={() => setCreating(true)} className="gap-1.5">
          <Plus className="h-4 w-4" />
          Novo lead
        </Button>
      </div>
    </div>
  );

  // A aba na borda direita fica sempre à mão, inclusive na tela cheia (z acima dela).
  const ranking = (
    <>
      {!rankingOpen && (
        <button
          type="button"
          onClick={() => setRankingOpen(true)}
          data-testid="prospect-ranking-tab"
          aria-label="Abrir ranking de vendas"
          className="fixed right-0 top-1/2 z-[60] flex -translate-y-1/2 items-center gap-2 rounded-l-md bg-ink px-1.5 py-3 text-caption-sm font-semibold text-canvas shadow-tier transition-[padding] [writing-mode:vertical-rl] hover:pr-2.5"
        >
          <Trophy size={16} weight="fill" className="text-warning" />
          Ranking
        </button>
      )}
      <ProspectRanking
        userId={session?.userId ?? null}
        open={rankingOpen}
        onOpenChange={setRankingOpen}
      />
    </>
  );

  const goalBar = <ProspectGoalBar isAdmin={isAdmin} now={now} />;

  const filterBar = !isLoading && all.length > 0 && (
    <Card>
      <CardContent className="flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={filters.search}
            onChange={(e) => patch({ search: e.target.value })}
            placeholder="Buscar por nome ou CNPJ"
            aria-label="Buscar lead"
            className="w-full tablet:w-60"
          />
          <Select value={filters.responsible} onValueChange={(v) => patch({ responsible: v })}>
            <SelectTrigger className="w-full tablet:w-52" aria-label="Filtrar por responsável">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os responsáveis</SelectItem>
              <SelectItem value="mine">Meus leads</SelectItem>
              <SelectItem value="none">Sem responsável</SelectItem>
              {(team ?? [])
                .filter((m) => m.user_id !== session?.userId)
                .map((m) => (
                  <SelectItem key={m.user_id} value={m.user_id}>
                    {personLabel(m.full_name, m.email)}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
          {view === "list" && (
            <Select
              value={filters.status ?? TODOS}
              onValueChange={(v) => patch({ status: v === TODOS ? null : (v as ProspectStatus) })}
            >
              <SelectTrigger className="w-full tablet:w-48" aria-label="Filtrar por etapa">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TODOS}>Todas as etapas</SelectItem>
                {PROSPECT_STAGES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {prospectStatusLabel[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button
            size="sm"
            variant={filters.onlyDue ? "primary" : "outline"}
            aria-pressed={filters.onlyDue}
            onClick={() => patch({ onlyDue: !filters.onlyDue })}
            className="gap-1.5"
          >
            <BellRinging className="h-4 w-4" />
            Lembretes pendentes ({due})
          </Button>
          {filtering && (
            <Button size="sm" variant="ghost" onClick={() => setFilters(EMPTY_BOARD_FILTERS)}>
              Limpar filtros
            </Button>
          )}
        </div>
        <AirportFilter
          airports={airports}
          selected={activeAirports}
          onToggle={(code) =>
            setFilters((f) => ({ ...f, aeroportos: toggleAirport(activeAirports, code) }))
          }
          onAll={() => patch({ aeroportos: [] })}
        />
        <p className="text-body-sm text-muted">
          {visible.length} {visible.length === 1 ? "lead" : "leads"}
          {filtering ? ` de ${all.length}` : ""}
        </p>
      </CardContent>
    </Card>
  );

  const dialogs = (
    <>
      <ProspectDrawer prospect={selected} open={drawerOpen} onOpenChange={setDrawerOpen} />
      <ProspectCreateSheet open={creating} onOpenChange={setCreating} />
      {isAdmin && <ProspectSellersDialog open={sellersOpen} onOpenChange={setSellersOpen} />}
    </>
  );

  if (fullscreen) {
    // Sai do shell do Manager: a sidebar e o cabeçalho são a largura que falta para o quadro.
    return (
      <>
        <div
          data-testid="prospect-fullscreen"
          className="fixed inset-0 z-50 flex flex-col gap-3 bg-canvas p-4"
        >
          <div className="flex items-baseline gap-2">
            <h1 className="font-semibold text-body text-ink">Prospecção</h1>
            <span className="text-caption-sm text-muted">quadro em tela cheia</span>
          </div>
          {toolbar}
          {goalBar}
          {filterBar}
          <div className="min-h-0 flex-1 overflow-auto">{content}</div>
          {ranking}
        </div>
        {dialogs}
        <ProspectCelebration />
      </>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {toolbar}
      {goalBar}
      {filterBar}
      {content}
      {ranking}
      {dialogs}
      <ProspectCelebration />
    </div>
  );
}
