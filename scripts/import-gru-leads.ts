/**
 * Script de importação dos leads B2B do GRU
 * 
 * Uso:
 *   bun run scripts/import-gru-leads.ts [caminho-do-csv]
 * 
 * Se não fornecer o caminho, usa scripts/data/gru_leads_b2b.csv por padrão.
 * 
 * O script é idempotente por CNPJ: rodadas futuras atualizam os existentes
 * e adicionam novos sem duplicar.
 */

import { createClient } from "@supabase/supabase-js";
import { parse } from "csv-parse/sync";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error("❌ Faltam variáveis de ambiente:");
  console.error("   VITE_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

// Caminho do CSV: argumento ou padrão
const CSV_PATH_ARG = process.argv[2];
const DEFAULT_CSV_PATH = resolve(process.cwd(), "scripts", "data", "gru_leads_b2b.csv");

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

async function main() {
  const csvPath = CSV_PATH_ARG || DEFAULT_CSV_PATH;

  if (!existsSync(csvPath)) {
    console.error(`❌ Arquivo CSV não encontrado: ${csvPath}`);
    console.error("\nUso: bun run scripts/import-gru-leads.ts [caminho-do-csv]");
    console.error(`Padrão: ${DEFAULT_CSV_PATH}`);
    process.exit(1);
  }

  console.log("📋 Importando leads B2B do GRU...");
  console.log(`📄 Arquivo: ${csvPath}\n`);

  const csvContent = readFileSync(csvPath, "utf-8");
  
  const records = parse(csvContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });

  console.log(`📊 ${records.length} leads encontrados no CSV\n`);

  // Transforma em formato da RPC
  const leads = records.map((row: any) => ({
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

  // Chama a RPC de importação
  const { data, error } = await supabase.rpc("manager_business_prospect_import_csv", {
    p_leads: leads,
  });

  if (error) {
    console.error("❌ Erro na importação:", error);
    process.exit(1);
  }

  console.log("✅ Importação concluída!\n");
  console.log(`   📝 Criados: ${data.created}`);
  console.log(`   🔄 Atualizados: ${data.updated}`);
  console.log(`   ⏭️  Pulados: ${data.skipped}`);
}

main().catch((err) => {
  console.error("❌ Erro:", err);
  process.exit(1);
});
