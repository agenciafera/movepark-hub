import { describe, expect, it } from "vitest";
import type { BusinessProspect } from "@/types/domain";
import {
  prospectFormSchema,
  saveErrorMessage,
  toFormValues,
  toSavePayload,
} from "./prospectForm.logic";

// Dados inventados: o repo é público. CNPJs com dígito verificador válido.
const LEAD: BusinessProspect = {
  id: "lead-1",
  nome_fantasia: "Park Teste",
  razao_social: "Park Teste Ltda",
  cnpj: "11.222.333/0001-81",
  aeroporto: "GRU",
  destination_id: null,
  endereco: "Rua A, 1",
  endereco_no_cnpj: "Rua A, 1",
  endereco_cnpj_bate: true,
  whatsapp_comercial: "(11) 90000-0000",
  tel_cnpj: null,
  tel_cnpj_difere_do_site: false,
  email: "contato@exemplo.com (site)",
  socio_admin: "Fulano",
  linkedin_socio: null,
  outras_empresas_socio: null,
  candidato_contato_direto_decisor: null,
  site: "https://exemplo.com",
  nota_google: "4,7",
  mensagem_sugerida: "Linha 1\nLinha 2\nLinha 3\nLinha 4",
  ja_mapeado_antes: false,
  fontes: "Google",
  observacoes: "obs",
  status: "primeiro_contato",
  status_changed_at: "2026-12-10T00:00:00Z",
  responsible_id: "seller-1",
  prospect_location_id: null,
  situacao_cadastral: "ATIVA",
  data_abertura: "2020-01-02",
  converted_company_id: null,
  converted_at: null,
  created_at: "2026-12-10T00:00:00Z",
  created_by: null,
  updated_at: "2026-12-10T00:00:00Z",
};

describe("prospectForm.logic", () => {
  it("ida e volta sem editar nada devolve o mesmo registro", () => {
    const payload = toSavePayload(toFormValues(LEAD), LEAD.id);
    // Campos de sistema e de conversão não passam pelo formulário.
    const fora = new Set([
      "created_at",
      "updated_at",
      "created_by",
      "converted_at",
      "converted_company_id",
      "prospect_location_id",
      "status_changed_at",
    ]);
    const esperado = Object.fromEntries(Object.entries(LEAD).filter(([k]) => !fora.has(k)));
    expect(payload).toEqual(esperado);
  });

  it("manda todo campo, até o vazio, porque a RPC apaga o que for omitido", () => {
    const payload = toSavePayload(toFormValues(LEAD), LEAD.id) as unknown as Record<
      string,
      unknown
    >;
    // Campos que a RPC grava sem coalesce: precisam estar presentes no payload.
    for (const k of [
      "razao_social",
      "endereco",
      "endereco_no_cnpj",
      "endereco_cnpj_bate",
      "whatsapp_comercial",
      "tel_cnpj",
      "tel_cnpj_difere_do_site",
      "email",
      "socio_admin",
      "linkedin_socio",
      "outras_empresas_socio",
      "candidato_contato_direto_decisor",
      "site",
      "nota_google",
      "mensagem_sugerida",
      "ja_mapeado_antes",
      "fontes",
      "observacoes",
      "situacao_cadastral",
    ]) {
      expect(payload, k).toHaveProperty(k);
    }
  });

  it("vazio vira null, texto é aparado e o booleano tem três estados", () => {
    const values = {
      ...toFormValues(LEAD),
      razao_social: "   ",
      observacoes: "  nova obs  ",
      endereco_cnpj_bate: "" as const,
      ja_mapeado_antes: "sim" as const,
    };
    const payload = toSavePayload(values, LEAD.id);
    expect(payload.razao_social).toBeNull();
    expect(payload.observacoes).toBe("nova obs");
    expect(payload.endereco_cnpj_bate).toBeNull();
    expect(payload.ja_mapeado_antes).toBe(true);
    expect(payload.tel_cnpj_difere_do_site).toBe(false);
  });

  it("guarda o CNPJ formatado e a sigla em maiúscula, como a importação", () => {
    const values = {
      ...toFormValues(null),
      nome_fantasia: "X",
      cnpj: "11444777000161",
      aeroporto: " vcp ",
    };
    const payload = toSavePayload(values);
    expect(payload.cnpj).toBe("11.444.777/0001-61");
    expect(payload.aeroporto).toBe("VCP");
    expect(payload).not.toHaveProperty("id");
    expect(payload.status).toBe("novo");
  });

  it("preserva a mensagem de várias linhas", () => {
    expect(toSavePayload(toFormValues(LEAD), LEAD.id).mensagem_sugerida).toBe(
      "Linha 1\nLinha 2\nLinha 3\nLinha 4",
    );
  });

  it("valida obrigatórios e o dígito do CNPJ", () => {
    const vazio = prospectFormSchema.safeParse(toFormValues(null));
    expect(vazio.success).toBe(false);
    const msgs = vazio.success ? [] : vazio.error.issues.map((i) => i.message);
    expect(msgs).toEqual(
      expect.arrayContaining(["Informe o nome fantasia", "Informe o CNPJ", "Informe o aeroporto"]),
    );

    const digitoErrado = prospectFormSchema.safeParse({
      ...toFormValues(LEAD),
      cnpj: "11.222.333/0001-82",
    });
    expect(digitoErrado.success).toBe(false);

    expect(prospectFormSchema.safeParse(toFormValues(LEAD)).success).toBe(true);
  });

  it("traduz CNPJ duplicado e acesso negado", () => {
    expect(saveErrorMessage({ code: "23505", message: "duplicate key" })).toBe(
      "Já existe um lead com esse CNPJ",
    );
    expect(saveErrorMessage({ code: "PERM1", message: "Acesso negado" })).toBe(
      "Você não tem permissão para editar leads",
    );
    expect(saveErrorMessage(new Error("boom"))).toBe("boom");
  });
});
