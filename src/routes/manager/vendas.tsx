import { Link, useNavigate } from "react-router-dom";
import { SignOut } from "@phosphor-icons/react";
import { useAuth } from "@/auth/context";
import { Wordmark } from "@/components/shared/Brand";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { ProspectWorkspace } from "@/features/business-prospects/ProspectWorkspace";

/**
 * Tela do vendedor (11/12/2026): só o kanban da prospecção, sem o menu do Manager. O vendedor tem
 * papel de cliente e escopo de plataforma `prospects:*`; o admin também abre esta tela.
 */
export default function SalesPage() {
  const { session, signOut } = useAuth();
  const navigate = useNavigate();
  const isAdmin = session?.role === "hub_admin";

  async function handleSignOut() {
    await signOut();
    navigate("/login", { replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="flex items-center justify-between gap-4 border-b border-hairline px-4 py-3 tablet:px-8">
        <div className="flex items-center gap-3">
          <Wordmark height={22} />
          <span className="text-body-sm text-muted">Prospecção</span>
        </div>
        <div className="flex items-center gap-3">
          {isAdmin && (
            <Link to="/manager/partners" className="text-body-sm text-mp-indigo hover:underline">
              Voltar ao painel
            </Link>
          )}
          <span className="hidden text-body-sm text-muted tablet:inline">
            {session?.fullName || session?.email}
          </span>
          <Button size="sm" variant="ghost" onClick={handleSignOut} className="gap-1.5">
            <SignOut className="h-4 w-4" />
            Sair
          </Button>
        </div>
      </header>
      <main className="flex flex-1 flex-col gap-6 px-4 py-6 tablet:px-8">
        <PageHeader
          title="Leads de estacionamentos"
          description="Arraste o card para mudar a etapa. Clique para ver o lead, criar lembrete e registrar apontamento."
        />
        <ProspectWorkspace />
      </main>
    </div>
  );
}
