import * as React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "./context";

/**
 * Gate de rota por escopo de PLATAFORMA (ADR-005), para quem trabalha na Movepark sem ser
 * hub_admin, como o vendedor da prospecção. hub_admin sempre passa. O servidor também recusa:
 * esta guarda só evita mostrar tela que não vai carregar.
 */
export function RequirePlatformScope({ scope }: { scope: string }) {
  const { session, isLoading, hasPlatformScope } = useAuth();
  const location = useLocation();
  const denied = !!session && !hasPlatformScope(scope);

  React.useEffect(() => {
    if (denied) toast.error("Você não tem acesso a essa área.");
  }, [denied]);

  if (isLoading) {
    return <div className="flex h-full items-center justify-center text-muted">Carregando…</div>;
  }

  if (!session) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  if (denied) return <Navigate to="/" replace />;

  return <Outlet />;
}
