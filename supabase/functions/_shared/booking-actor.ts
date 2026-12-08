// Quem está agindo numa reserva, e se pode (26/11/2026, ADR-005).
//
// Antes, cada Edge de alteração (cancelar, trocar placa, alterar datas, proteção de voo) tratava como
// equipe qualquer pessoa com linha em `profile_company`, sem olhar o escopo: o papel Financeiro, que
// só lê reservas, cancelava com estorno chamando a Edge. Agora a equipe precisa do escopo da ação,
// conferido por `member_has_scope` com o JWT de quem chama (a função lê `auth.uid()`).
// Spec: docs/superpowers/specs/2026-11-26-acoes-do-cliente-no-operador-design.md §3.1.

export type BookingActor =
  | { kind: "owner" }
  | { kind: "staff"; hubAdmin: boolean }
  | { kind: "denied"; status: 403; error: string };

export const SEM_PERMISSAO = "Sem permissão para alterar esta reserva.";
export const PAPEL_NAO_PERMITE = "Seu papel na empresa não permite esta ação.";

/**
 * A decisão, sem rede. O dono vence: mesmo quando também é da equipe, ele segue os gates de cliente
 * (é a reserva dele). hub_admin é equipe de qualquer empresa. Da empresa, só com o escopo.
 */
export function decideActor(i: {
  isOwner: boolean;
  isHubAdmin: boolean;
  isMember: boolean;
  hasScope: boolean;
}): BookingActor {
  if (i.isOwner) return { kind: "owner" };
  if (i.isHubAdmin) return { kind: "staff", hubAdmin: true };
  if (!i.isMember) return { kind: "denied", status: 403, error: SEM_PERMISSAO };
  if (!i.hasScope) return { kind: "denied", status: 403, error: PAPEL_NAO_PERMITE };
  return { kind: "staff", hubAdmin: false };
}

/**
 * Dígitos do telefone no formato do `auth.users.phone` (55 + DDD + número). O snapshot da reserva
 * chega em vários formatos (`+5515991680394`, `15991680394`, `(15) 99168-0394`), por isso a conta
 * é feita sobre os dígitos, completando o 55 quando faltar.
 */
export function digitosDoTelefone(t: string | null | undefined): string | null {
  const d = String(t ?? "").replace(/\D/g, "");
  let n: string | null = null;
  if (d.length === 10 || d.length === 11) n = `55${d}`;
  else if (d.length === 12 || d.length === 13) n = d;
  if (!n) return null;
  // Celular sem o nono dígito (08/12/2026): o WhatsApp entrega alguns números antigos assim
  // (553183468838), e o mesmo cliente digitou (31) 98346-8838 na compra. Depois do DDD, celular
  // começa com 6 a 9 e fixo com 2 a 5, então só o celular ganha o 9.
  if (n.startsWith("55") && n.length === 12 && /[6-9]/.test(n[4])) {
    n = `${n.slice(0, 4)}9${n.slice(4)}`;
  }
  return n;
}

/**
 * O telefone da conta é o mesmo do contato gravado na reserva? (08/12/2026, decisão do Kallef.)
 *
 * Quem compra logado por e-mail ou Google digita o WhatsApp no checkout, e ele vai só para o
 * snapshot da reserva (ADR-006: dica, nunca credencial). Quando essa pessoa escreve para a Mia, a
 * sessão é a da conta do telefone, outra conta, e a reserva ficava invisível: a Mia mandava para a
 * equipe um caso que resolvia sozinha (MP-D494EC). A conta do telefone tem o número **verificado**
 * por OTP, então ela prova a posse do número que o comprador escreveu na reserva. Vale para agir
 * naquela reserva, e só nela: **nunca junta as contas**. O estorno continua indo para o meio de
 * pagamento da compra.
 */
export function telefoneVerificadoBate(
  conta: { phone?: string | null; phone_confirmed_at?: string | null } | null | undefined,
  telefoneDaReserva: string | null | undefined,
): boolean {
  if (!conta?.phone || !conta.phone_confirmed_at) return false;
  const a = digitosDoTelefone(conta.phone);
  const b = digitosDoTelefone(telefoneDaReserva);
  return !!a && a === b;
}

/** Os formatos em que o snapshot guarda esse telefone, para filtrar `booking.customer_phone`. */
export function formatosDoTelefone(phone: string | null | undefined): string[] {
  const d = digitosDoTelefone(phone);
  if (!d || !d.startsWith("55")) return [];
  const variantes = [d];
  // Celular: o snapshot pode estar com ou sem o nono dígito.
  if (d.length === 13 && d[4] === "9") variantes.push(`${d.slice(0, 4)}${d.slice(5)}`);
  return variantes.flatMap((v) => {
    const local = v.slice(2);
    const ddd = local.slice(0, 2);
    const num = local.slice(2);
    const meio = num.length - 4;
    return [`+${v}`, v, local, `(${ddd}) ${num.slice(0, meio)}-${num.slice(meio)}`];
  });
}

/** Lê papel, vínculo e escopo e decide. `admin` é o client de serviço; `userClient`, o do JWT. */
export async function resolveBookingActor(opts: {
  // deno-lint-ignore no-explicit-any
  admin: any;
  // deno-lint-ignore no-explicit-any
  userClient: any;
  userId: string;
  ownerId: string | null | undefined;
  companyId: string | null | undefined;
  scope: string;
  /** A conta de quem chama e o telefone do snapshot: dono também quem tem o mesmo telefone verificado. */
  caller?: { phone?: string | null; phone_confirmed_at?: string | null } | null;
  bookingPhone?: string | null;
}): Promise<BookingActor> {
  const isOwner =
    (!!opts.ownerId && opts.ownerId === opts.userId) ||
    telefoneVerificadoBate(opts.caller, opts.bookingPhone);
  if (isOwner) return decideActor({ isOwner, isHubAdmin: false, isMember: false, hasScope: false });

  const { data: caller } = await opts.admin
    .from("profiles")
    .select("role")
    .eq("id", opts.userId)
    .maybeSingle();
  const isHubAdmin = caller?.role === "hub_admin";
  if (isHubAdmin || !opts.companyId) {
    return decideActor({ isOwner, isHubAdmin, isMember: false, hasScope: false });
  }

  const { data: membership } = await opts.admin
    .from("profile_company")
    .select("company_id")
    .eq("profile_id", opts.userId)
    .eq("company_id", opts.companyId)
    .maybeSingle();
  if (!membership) return decideActor({ isOwner, isHubAdmin, isMember: false, hasScope: false });

  const { data: pode } = await opts.userClient.rpc("member_has_scope", {
    p_company_id: opts.companyId,
    p_scope: opts.scope,
  });
  return decideActor({ isOwner, isHubAdmin, isMember: true, hasScope: pode === true });
}

/** Quem pode ver o dinheiro da reserva: dono, hub_admin ou quem tem `finance:read` na empresa. */
export async function actorSeesMoney(opts: {
  actor: BookingActor;
  // deno-lint-ignore no-explicit-any
  userClient: any;
  companyId: string | null | undefined;
}): Promise<boolean> {
  if (opts.actor.kind === "owner") return true;
  if (opts.actor.kind !== "staff") return false;
  if (opts.actor.hubAdmin) return true;
  if (!opts.companyId) return false;
  const { data } = await opts.userClient.rpc("member_has_scope", {
    p_company_id: opts.companyId,
    p_scope: "finance:read",
  });
  return data === true;
}
