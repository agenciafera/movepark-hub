import { describe, expect, it } from "vitest";
import {
  isCheckoutBlocked,
  nextStepOnConfirm,
  resolveBookingCoupon,
  resolveCheckoutGate,
  resolveInitialStep,
  shouldPollCheckout,
  STEP1_FIELDS,
  step1IdentityFieldErrors,
  stepAfter,
  stepBefore,
  validateStep1Identity,
  visibleSteps,
  type CheckoutGateArgs,
  type Step1IdentityInput,
} from "./checkout.logic";

const baseGate: CheckoutGateArgs = {
  authLoading: false,
  bookingLoading: false,
  hasSession: true,
  userId: "u1",
  code: "MP-ABC123",
  hasError: false,
  booking: { profile_id: "u1" },
};

describe("resolveCheckoutGate", () => {
  it("loading enquanto auth ou booking carregam", () => {
    expect(resolveCheckoutGate({ ...baseGate, authLoading: true }).kind).toBe("loading");
    expect(resolveCheckoutGate({ ...baseGate, bookingLoading: true }).kind).toBe("loading");
  });

  it("redireciona pro login (com next) quando anônimo", () => {
    const gate = resolveCheckoutGate({ ...baseGate, hasSession: false });
    expect(gate).toEqual({
      kind: "redirect",
      to: `/login?next=${encodeURIComponent("/checkout/MP-ABC123")}`,
    });
  });

  it("não gateia por perfil: checkout é autocontido (nome no passo 1, CPF no pagamento)", () => {
    // Sem redirect pra complete-profile mesmo sem nome/CPF no perfil.
    expect(resolveCheckoutGate(baseGate).kind).toBe("ready");
  });

  it("erro tem precedência sobre booking ausente", () => {
    expect(resolveCheckoutGate({ ...baseGate, hasError: true, booking: null }).kind).toBe("error");
  });

  it("not-found quando não há booking", () => {
    expect(resolveCheckoutGate({ ...baseGate, booking: null }).kind).toBe("not-found");
  });

  it("not-owner quando o booking é de outro usuário", () => {
    expect(resolveCheckoutGate({ ...baseGate, booking: { profile_id: "outro" } }).kind).toBe(
      "not-owner",
    );
  });

  it("ready no caminho feliz", () => {
    expect(resolveCheckoutGate(baseGate).kind).toBe("ready");
  });
});

describe("isCheckoutBlocked", () => {
  const now = new Date("2026-06-23T12:00:00Z");

  it("bloqueia reserva pendente passada do prazo", () => {
    expect(isCheckoutBlocked("2026-06-23T11:59:00Z", "pending", now)).toBe(true);
  });

  it("bloqueia reserva cancelada (inclui a expirada que o cron cancelou), mesmo com prazo futuro ou nulo", () => {
    // Regressão do furo: cancelada mostrava um checkout mudo, sem contador nem aviso.
    expect(isCheckoutBlocked("2026-06-23T12:30:00Z", "cancelled", now)).toBe(true);
    expect(isCheckoutBlocked(null, "cancelled", now)).toBe(true);
  });

  it("não bloqueia se o prazo é futuro (pendente)", () => {
    expect(isCheckoutBlocked("2026-06-23T12:01:00Z", "pending", now)).toBe(false);
  });

  it("não bloqueia estados de sucesso/pós-reserva", () => {
    expect(isCheckoutBlocked("2026-06-23T11:00:00Z", "confirmed", now)).toBe(false);
    expect(isCheckoutBlocked("2026-06-23T11:00:00Z", "checked_in", now)).toBe(false);
    expect(isCheckoutBlocked("2026-06-23T11:00:00Z", "completed", now)).toBe(false);
  });

  it("sem expires_at, pendente nunca bloqueia", () => {
    expect(isCheckoutBlocked(null, "pending", now)).toBe(false);
  });
});

describe("nextStepOnConfirm", () => {
  it("avança pra confirmação quando o pagamento entra", () => {
    expect(nextStepOnConfirm("confirmed", 1)).toBe(5);
    expect(nextStepOnConfirm("confirmed", 4)).toBe(5);
  });

  it("não mexe se já está na confirmação", () => {
    expect(nextStepOnConfirm("confirmed", 5)).toBeNull();
  });

  it("não avança enquanto pendente", () => {
    expect(nextStepOnConfirm("pending", 4)).toBeNull();
  });
});

describe("shouldPollCheckout", () => {
  it("faz polling enquanto a reserva está pendente", () => {
    expect(shouldPollCheckout("pending", null)).toBe(true);
  });

  it("faz polling enquanto o pagamento está pendente", () => {
    expect(shouldPollCheckout("confirmed", "pending")).toBe(true);
  });

  it("para de pollar quando reserva e pagamento saíram de pending", () => {
    expect(shouldPollCheckout("confirmed", "paid")).toBe(false);
    expect(shouldPollCheckout(undefined, undefined)).toBe(false);
  });
});

describe("validateStep1Identity", () => {
  const base: Step1IdentityInput = {
    firstName: "Pedro",
    lastName: "Araujo",
    phone: "+5511987654321", // BR válido
    email: "",
    loggedInWithEmail: true, // logou por e-mail: campo travado, não valida
    forOther: false,
    otherFirstName: "",
    otherLastName: "",
    otherPhone: undefined,
  };

  it("ok com telefone válido (login por e-mail)", () => {
    expect(validateStep1Identity(base)).toBeNull();
  });

  it("exige nome e sobrenome", () => {
    expect(validateStep1Identity({ ...base, firstName: "  " })).toMatch(/nome/i);
    expect(validateStep1Identity({ ...base, lastName: "" })).toMatch(/nome/i);
  });

  it("telefone é OBRIGATÓRIO: vazio ou só o DDI '+55' não passa", () => {
    expect(validateStep1Identity({ ...base, phone: undefined })).toMatch(/telefone/i);
    expect(validateStep1Identity({ ...base, phone: "+55" })).toMatch(/telefone/i);
    expect(validateStep1Identity({ ...base, phone: "+5511" })).toMatch(/telefone/i);
  });

  it("login por telefone: e-mail de contato vira obrigatório e é validado", () => {
    const viaPhone: Step1IdentityInput = { ...base, loggedInWithEmail: false, email: "" };
    expect(validateStep1Identity(viaPhone)).toMatch(/e-mail/i);
    expect(validateStep1Identity({ ...viaPhone, email: "invalido" })).toMatch(/e-mail/i);
    expect(validateStep1Identity({ ...viaPhone, email: "pedro@fera.ag" })).toBeNull();
  });

  it("reserva pra outra pessoa exige nome, sobrenome e telefone do passageiro", () => {
    const other: Step1IdentityInput = {
      ...base,
      forOther: true,
      otherFirstName: "",
      otherLastName: "",
      otherPhone: undefined,
    };
    expect(validateStep1Identity(other)).toMatch(/nome/i);
    // só o nome ainda falha (sobrenome obrigatório)
    expect(validateStep1Identity({ ...other, otherFirstName: "Maria" })).toMatch(/nome/i);
    expect(
      validateStep1Identity({ ...other, otherFirstName: "Maria", otherLastName: "Silva" }),
    ).toMatch(/telefone/i);
    expect(
      validateStep1Identity({
        ...other,
        otherFirstName: "Maria",
        otherLastName: "Silva",
        otherPhone: "+5511987654321",
      }),
    ).toBeNull();
  });
});

describe("resolveInitialStep (deep-link do handoff)", () => {
  // Regressão (01/10/2026, MP-6CB259): reserva da Mia com nome, telefone, e-mail e veículo caiu no
  // passo 1, porque a regra exigia CPF e Termos, que o agente não coleta.
  it("link do agente com titular e veículo cai no pagamento, sem CPF nem Termos", () => {
    expect(resolveInitialStep({ requestedPay: true, hasIdentity: true, hasVehicle: true })).toBe(4);
  });

  it("sem veículo, cai no passo do veículo", () => {
    expect(resolveInitialStep({ requestedPay: true, hasIdentity: true, hasVehicle: false })).toBe(2);
  });

  it("sem pedir pagamento, começa no passo 1 (comportamento normal intacto)", () => {
    expect(resolveInitialStep({ requestedPay: false, hasIdentity: true, hasVehicle: true })).toBe(1);
  });

  it("pediu pagamento mas falta o titular → passo 1 (não confia só no link)", () => {
    expect(resolveInitialStep({ requestedPay: true, hasIdentity: false, hasVehicle: true })).toBe(1);
  });
});

describe("sequência de passos (adicionais só quando a unidade tem)", () => {
  it("unidade com adicionais mostra os cinco passos", () => {
    expect(visibleSteps(true)).toEqual([1, 2, 3, 4, 5]);
  });

  it("unidade sem adicionais não expõe o passo 3", () => {
    expect(visibleSteps(false)).toEqual([1, 2, 4, 5]);
  });

  it("do veículo vai pros adicionais quando existem, e pro pagamento quando não", () => {
    expect(stepAfter(2, true)).toBe(3);
    expect(stepAfter(2, false)).toBe(4);
  });

  it("voltar do pagamento respeita a mesma sequência", () => {
    expect(stepBefore(4, true)).toBe(3);
    expect(stepBefore(4, false)).toBe(2);
  });

  it("as pontas não saem da sequência", () => {
    expect(stepAfter(5, true)).toBe(5);
    expect(stepBefore(1, true)).toBe(1);
  });

  // O catálogo pode esvaziar com a tela aberta (adicional desativado no painel).
  // Quem estiver no passo 3 precisa conseguir sair dele nos dois sentidos.
  it("passo fora da sequência não trava a navegação", () => {
    expect(stepAfter(3, false)).toBe(4);
    expect(stepBefore(3, false)).toBe(2);
  });
});

/**
 * Regressão: o cliente não lê a tabela `coupon` (RLS), então o embed `booking_coupon → coupon`
 * voltava nulo e o resumo cobrava o desconto sem mostrar a linha do cupom.
 */
describe("resolveBookingCoupon", () => {
  it("lê o código do snapshot da reserva e o valor do booking_coupon", () => {
    expect(
      resolveBookingCoupon({ code: "AZULTOPAZIO15", discount: 60 }, { discount_applied: "60.00" }),
    ).toEqual({ code: "AZULTOPAZIO15", discount_applied: 60 });
  });

  it("sem linha de booking_coupon, usa o desconto do snapshot", () => {
    expect(resolveBookingCoupon({ code: "azulbasico10", discount: 40 }, null)).toEqual({
      code: "AZULBASICO10",
      discount_applied: 40,
    });
  });

  it("cupom removido (snapshot nulo) não mostra linha", () => {
    expect(resolveBookingCoupon(null, null)).toBeNull();
    expect(resolveBookingCoupon(undefined, { discount_applied: 10 })).toBeNull();
  });

  it("desconto zero não vira linha de cupom", () => {
    expect(resolveBookingCoupon({ code: "X", discount: 0 }, null)).toBeNull();
  });
});

// Erro por campo (inline no passo 1): não pode decidir diferente de `validateStep1Identity`.
describe("step1IdentityFieldErrors", () => {
  const nomes = ["Ana", "", "   "];
  const telefones = [undefined, "+5511987727182", "+551198772", "11987727182", "+351912345678", "abc"];
  const emails = ["ana@ex.com", " ana@ex.com ", "ana@ex", "ana", "", "a b@ex.com", "joão@exemplo.com.br", "a@b..com"];

  it("o resultado válido ou inválido é idêntico ao de validateStep1Identity em todas as combinações", () => {
    let casos = 0;
    for (const firstName of nomes)
      for (const lastName of nomes)
        for (const phone of telefones)
          for (const email of emails)
            for (const loggedInWithEmail of [true, false])
              for (const forOther of [true, false])
                for (const otherFirstName of nomes)
                  for (const otherLastName of nomes)
                    for (const otherPhone of telefones) {
                      const input: Step1IdentityInput = {
                        firstName,
                        lastName,
                        phone,
                        email,
                        loggedInWithEmail,
                        forOther,
                        otherFirstName,
                        otherLastName,
                        otherPhone,
                      };
                      const valido = validateStep1Identity(input) === null;
                      const semErro = Object.keys(step1IdentityFieldErrors(input)).length === 0;
                      if (valido !== semErro) {
                        throw new Error(`divergiu em ${JSON.stringify(input)}`);
                      }
                      casos++;
                    }
    expect(casos).toBeGreaterThan(10000);
  });

  const ok: Step1IdentityInput = {
    firstName: "Ana",
    lastName: "Souza",
    phone: "+5511987727182",
    email: "",
    loggedInWithEmail: true,
    forOther: false,
    otherFirstName: "",
    otherLastName: "",
    otherPhone: undefined,
  };

  it("caso válido não devolve erro nenhum", () => {
    expect(step1IdentityFieldErrors(ok)).toEqual({});
    // Telefone de fora do Brasil e e-mail com espaço nas pontas seguem aceitos.
    expect(
      step1IdentityFieldErrors({ ...ok, phone: "+351912345678", loggedInWithEmail: false, email: " ana@ex.com " }),
    ).toEqual({});
  });

  it("aponta cada campo com problema, e só ele", () => {
    expect(step1IdentityFieldErrors({ ...ok, firstName: " " })).toEqual({ firstName: "Conta seu nome." });
    expect(step1IdentityFieldErrors({ ...ok, lastName: "" })).toEqual({ lastName: "Conta seu sobrenome." });
    expect(step1IdentityFieldErrors({ ...ok, phone: undefined })).toEqual({
      phone: "Informe um telefone de contato válido.",
    });
    expect(step1IdentityFieldErrors({ ...ok, loggedInWithEmail: false, email: "ana@ex" })).toEqual({
      email: "Informe um e-mail de contato válido.",
    });
  });

  it("e-mail só é cobrado de quem não entrou por e-mail", () => {
    expect(step1IdentityFieldErrors({ ...ok, loggedInWithEmail: true, email: "" })).toEqual({});
  });

  it("passageiro só é cobrado quando a reserva é para outra pessoa", () => {
    expect(step1IdentityFieldErrors({ ...ok, forOther: false })).toEqual({});
    expect(Object.keys(step1IdentityFieldErrors({ ...ok, forOther: true }))).toEqual([
      "otherFirstName",
      "otherLastName",
      "otherPhone",
    ]);
  });

  it("todos os campos com erro saem juntos, na ordem da tela", () => {
    const erros = step1IdentityFieldErrors({
      ...ok,
      firstName: "",
      lastName: "",
      phone: undefined,
      loggedInWithEmail: false,
      email: "",
      forOther: true,
    });
    expect(STEP1_FIELDS.filter((f) => erros[f])).toEqual([...STEP1_FIELDS]);
  });
});
