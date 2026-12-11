/**
 * Script de importação dos leads B2B do GRU
 *
 * Uso:
 *   bun run scripts/import-gru-leads.ts [caminho-do-csv] [--dry-run]
 *
 * Se não fornecer o caminho, usa scripts/data/gru_leads_b2b.csv por padrão.
 *
 * --dry-run lê e valida o CSV (colunas, CNPJ, duplicatas) sem tocar no banco,
 * então não precisa das variáveis do Supabase.
 *
 * --json valida e imprime no stdout o array que a RPC recebe, sem tocar no banco.
 *
 * Atenção: a RPC manager_business_prospect_import_csv exige is_hub_admin(), que lê
 * auth.uid(). Com a service role key não há usuário e a RPC recusa ("Acesso negado").
 * O caminho que funciona é gerar o JSON com --json e chamar a RPC como um hub_admin
 * (ver PROSPECCAO.md).
 *
 * O script é idempotente por CNPJ: rodadas futuras atualizam os existentes
 * e adicionam novos sem duplicar.
 */

import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

// Caminho do CSV: primeiro argumento que não é flag, ou o padrão
const CSV_PATH_ARG = process.argv.slice(2).find((arg) => !arg.startsWith("--"));
const DEFAULT_CSV_PATH = resolve(process.cwd(), "scripts", "data", "gru_leads_b2b.csv");

const REQUIRED_COLUMNS = ["nome_fantasia", "cnpj", "aeroporto"] as const;

/**
 * Parser robusto de CSV que respeita campos entre aspas, incluindo quebras de linha.
 * Processa o conteúdo caractere a caractere mantendo estado de aspas.
 */
export function parseCSV(content: string): {
  headers: string[];
  records: Array<Record<string, string>>;
  malformed: Array<{ line: number; columns: number }>;
} {
  const rows: string[][] = [];
  const fields: string[] = [];
  let currentField = "";
  let inQuotes = false;
  let i = 0;

  while (i < content.length) {
    const char = content[i];
    const next = content[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        // Aspas escapadas: "" dentro de campo vira uma aspa literal
        currentField += '"';
        i += 2;
        continue;
      } else {
        // Toggle estado de aspas
        inQuotes = !inQuotes;
        i++;
        continue;
      }
    }

    if (!inQuotes) {
      // Fora de aspas: vírgula separa campos, quebra de linha separa registros
      if (char === ",") {
        fields.push(currentField.trim());
        currentField = "";
        i++;
        continue;
      }

      if (char === "\n" || (char === "\r" && next === "\n")) {
        // Fim de linha: salva campo atual e fecha o registro
        fields.push(currentField.trim());
        if (fields.length > 0 && fields.some((f) => f !== "")) {
          rows.push([...fields]);
        }
        fields.length = 0;
        currentField = "";
        i += char === "\r" ? 2 : 1;
        continue;
      }

      if (char === "\r") {
        // CR sozinho (sem LF) também é quebra de linha
        fields.push(currentField.trim());
        if (fields.length > 0 && fields.some((f) => f !== "")) {
          rows.push([...fields]);
        }
        fields.length = 0;
        currentField = "";
        i++;
        continue;
      }
    }

    // Dentro de aspas ou caractere comum: acumula
    currentField += char;
    i++;
  }

  // Último campo/registro se houver
  if (currentField || fields.length > 0) {
    fields.push(currentField.trim());
    if (fields.length > 0 && fields.some((f) => f !== "")) {
      rows.push([...fields]);
    }
  }

  if (rows.length === 0) return { headers: [], records: [], malformed: [] };

  // Primeira linha é o cabeçalho
  const headers = rows[0];
  const records: Array<Record<string, string>> = [];
  const malformed: Array<{ line: number; columns: number }> = [];

  // Demais linhas são dados
  for (let r = 1; r < rows.length; r++) {
    const values = rows[r];
    if (values.length === headers.length) {
      const record: Record<string, string> = {};
      for (let j = 0; j < headers.length; j++) {
        record[headers[j]] = values[j];
      }
      records.push(record);
    } else {
      // Registro com número de colunas diferente do cabeçalho: aponta em vez de descartar calado
      malformed.push({ line: r + 1, columns: values.length });
    }
  }

  return { headers, records, malformed };
}

/** Confere formato e dígitos verificadores de um CNPJ escrito como 00.000.000/0000-00. */
function isValidCnpj(value: string): boolean {
  if (!/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(value)) return false;
  const digits = value.replace(/\D/g, "").split("").map(Number);
  if (digits.every((d) => d === digits[0])) return false;
  const dv = (base: number[]) => {
    const weights = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const sum = base.reduce((acc, d, i) => acc + d * weights[i], 0);
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  return dv(digits.slice(0, 12)) === digits[12] && dv(digits.slice(0, 13)) === digits[13];
}

/** Valida o CSV inteiro e devolve a lista de problemas (vazia = ok). */
export function validate(parsed: ReturnType<typeof parseCSV>): string[] {
  const problems: string[] = [];
  for (const col of REQUIRED_COLUMNS) {
    if (!parsed.headers.includes(col)) problems.push(`coluna obrigatória ausente: ${col}`);
  }
  for (const m of parsed.malformed) {
    problems.push(`registro ${m.line} tem ${m.columns} colunas (cabeçalho tem ${parsed.headers.length})`);
  }
  const seen = new Map<string, number>();
  parsed.records.forEach((r, i) => {
    const n = i + 1;
    if (!r.nome_fantasia) problems.push(`lead ${n}: nome_fantasia vazio`);
    if (!r.cnpj) problems.push(`lead ${n}: cnpj vazio`);
    else if (!isValidCnpj(r.cnpj)) problems.push(`lead ${n}: cnpj inválido "${r.cnpj}"`);
    if (r.cnpj) {
      const prev = seen.get(r.cnpj);
      if (prev) problems.push(`lead ${n}: cnpj ${r.cnpj} repete o lead ${prev}`);
      else seen.set(r.cnpj, n);
    }
  });
  return problems;
}

function parseBoolean(value: string | undefined): boolean | null {
  if (!value || value === "não encontrado" || value === "") return null;
  const lower = value.toLowerCase();
  if (lower === "sim" || lower === "true") return true;
  if (lower === "não" || lower === "nao" || lower === "false") return false;
  return null;
}

function parseDate(value: string | undefined): string | null {
  if (!value || value === "não encontrado" || value === "") return null;
  // Formato esperado: YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return null;
}

/** Converte os registros do CSV no formato que a RPC manager_business_prospect_import_csv recebe. */
export function toLeads(records: Array<Record<string, string>>) {
  return records.map((row) => ({
    nome_fantasia: row.nome_fantasia || null,
    razao_social: row.razao_social || null,
    cnpj: row.cnpj,
    aeroporto: row.aeroporto || "GRU",
    endereco: row.endereco || null,
    site: row.site || null,
    nota_google: row.nota_google || null,
    socio_admin: row.socio_admin || null,
    whatsapp_comercial: row.whatsapp_comercial || null,
    tel_cnpj: row.tel_cnpj || null,
    tel_cnpj_difere_do_site: parseBoolean(row.tel_cnpj_difere_do_site),
    email: row.email || null,
    linkedin_socio: row.linkedin_socio || null,
    outras_empresas_socio: row.outras_empresas_socio || null,
    fontes: row.fontes || null,
    mensagem_sugerida: row.mensagem_sugerida || null,
    ja_mapeado_antes: parseBoolean(row.ja_mapeado_antes),
    candidato_contato_direto_decisor: parseBoolean(row.candidato_contato_direto_decisor),
    situacao_cadastral: row.situacao_cadastral || null,
    endereco_no_cnpj: row.endereco_no_cnpj || null,
    endereco_cnpj_bate: parseBoolean(row.endereco_cnpj_bate),
    data_abertura: parseDate(row.data_abertura),
    observacoes: row.observacoes || null,
  }));
}

async function main() {
  const csvPath = CSV_PATH_ARG || DEFAULT_CSV_PATH;
  const isDryRun = process.argv.includes("--dry-run");
  const isJson = process.argv.includes("--json");
  // Com --json o stdout leva só o JSON; o resto do log vai para o stderr
  const log = isJson ? console.error : console.log;

  if (!existsSync(csvPath)) {
    console.error(`❌ Arquivo CSV não encontrado: ${csvPath}`);
    console.error("\nUso: bun run scripts/import-gru-leads.ts [caminho-do-csv] [--dry-run]");
    console.error(`Padrão: ${DEFAULT_CSV_PATH}`);
    process.exit(1);
  }

  log("📋 Importando leads B2B do GRU...");
  log(`📄 Arquivo: ${csvPath}`);
  if (isDryRun) log("🔍 Modo dry-run (sem gravar no banco)\n");
  else log();

  const csvContent = readFileSync(csvPath, "utf-8");
  const parsed = parseCSV(csvContent);
  const { records } = parsed;

  log(`📊 ${records.length} leads encontrados no CSV\n`);

  const problems = validate(parsed);
  if (problems.length > 0) {
    console.error("❌ CSV com problemas:");
    problems.forEach((p) => console.error(`   - ${p}`));
    process.exit(1);
  }

  if (isJson) {
    process.stdout.write(JSON.stringify(toLeads(records)) + "\n");
    return;
  }

  if (isDryRun) {
    log("CNPJs encontrados:");
    records.forEach((r, i) => {
      const linhas = (r.mensagem_sugerida ?? "").split("\n").length;
      log(`  ${i + 1}. ${r.cnpj} - ${r.nome_fantasia} (mensagem: ${linhas} linhas)`);
    });
    log("\n✅ Validação concluída (nada foi gravado)");
    return;
  }

  // Só a gravação precisa do banco: o dry-run termina antes daqui
  const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.PUBLIC_SUPABASE_URL;
  const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
    console.error("❌ Faltam variáveis de ambiente:");
    console.error("   VITE_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY");
    console.error("   (para só validar o CSV, rode com --dry-run)");
    process.exit(1);
  }
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

  // Transforma em formato da RPC
  const leads = toLeads(records);

  // Chama a RPC de importação
  const { data, error } = await supabase.rpc("manager_business_prospect_import_csv", {
    p_leads: leads,
  });

  if (error) {
    console.error("❌ Erro na importação:", error);
    process.exit(1);
  }

  log("✅ Importação concluída!\n");
  log(`   📝 Criados: ${data.created}`);
  log(`   🔄 Atualizados: ${data.updated}`);
  log(`   ⏭️  Pulados: ${data.skipped}`);
}

if (import.meta.main) {
  main().catch((err) => {
    console.error("❌ Erro:", err);
    process.exit(1);
  });
}
