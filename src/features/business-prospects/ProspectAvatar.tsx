import * as React from "react";
import { cn } from "@/lib/utils";
import { initials } from "./prospectKanban.logic";

/**
 * Avatar de quem responde pelo lead: a foto do perfil quando há, senão as iniciais. Se a foto não
 * carregar (link do Google vencido, arquivo apagado), cai para as iniciais em vez de mostrar
 * imagem quebrada. Sem nome, um círculo tracejado. Usado no card do kanban e no ranking.
 */
export function ProspectAvatar({
  name,
  photo,
  id,
  size = "sm",
}: {
  name: string | null;
  photo: string | null;
  id: string;
  size?: "xs" | "sm" | "md";
}) {
  const label = name ?? "Sem responsável";
  const [broken, setBroken] = React.useState(false);
  const showPhoto = !!name && !!photo && !broken;
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      data-testid={`prospect-avatar-${id}`}
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold",
        size === "md"
          ? "h-10 w-10 text-body-sm"
          : size === "xs"
            ? "h-6 w-6 text-caption-sm"
            : "h-8 w-8 text-caption",
        name ? "bg-ink text-canvas" : "border border-dashed border-hairline text-muted",
      )}
    >
      {showPhoto ? (
        <img
          src={photo}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setBroken(true)}
        />
      ) : name ? (
        initials(name)
      ) : (
        "?"
      )}
    </span>
  );
}
