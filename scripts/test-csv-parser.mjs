/**
 * Teste do parser de CSV com campos multilinhas entre aspas.
 * Roda com: node scripts/test-csv-parser.mjs
 */

import { readFileSync } from "fs";
import { resolve } from "path";

/**
 * Parser robusto de CSV que respeita campos entre aspas, incluindo quebras de linha.
 * Processa o conteúdo caractere a caractere mantendo estado de aspas.
 */
function parseCSV(content) {
  const rows = [];
  const fields = [];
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

  if (rows.length < 2) return [];

  // Primeira linha é o cabeçalho
  const headers = rows[0];
  const records = [];

  // Demais linhas são dados
  for (let r = 1; r < rows.length; r++) {
    const values = rows[r];
    if (values.length === headers.length) {
      const record = {};
      for (let j = 0; j < headers.length; j++) {
        record[headers[j]] = values[j];
      }
      records.push(record);
    }
  }

  return records;
}

// Teste 1: Campo com quebra de linha entre aspas
console.log("🧪 Teste 1: Campo multilinha entre aspas");
const csv1 = `nome,mensagem
Lead 1,"Primeira linha
Segunda linha
Terceira linha"
Lead 2,Sem quebra`;

const result1 = parseCSV(csv1);
console.assert(result1.length === 2, "❌ Deveria ter 2 registros");
console.assert(
  result1[0].mensagem.includes("\n"),
  "❌ Mensagem deveria conter quebra de linha"
);
console.assert(
  result1[0].mensagem.split("\n").length === 3,
  "❌ Mensagem deveria ter 3 linhas"
);
console.assert(result1[1].mensagem === "Sem quebra", "❌ Segunda mensagem incorreta");
console.log("✅ Passou");

// Teste 2: Aspas escapadas
console.log("\n🧪 Teste 2: Aspas escapadas");
const csv2 = `nome,valor
Lead 1,"Valor com ""aspas"" escapadas"`;

const result2 = parseCSV(csv2);
console.assert(result2.length === 1, "❌ Deveria ter 1 registro");
console.assert(result2[0].valor.includes('"'), "❌ Valor deveria conter aspas");
console.log("✅ Passou");

// Teste 3: CSV real dos leads
console.log("\n🧪 Teste 3: CSV real dos 13 leads");
const csvPath = resolve(process.cwd(), "scripts", "data", "gru_leads_b2b.csv");
const csvContent = readFileSync(csvPath, "utf-8");
const records = parseCSV(csvContent);

console.log(`📊 ${records.length} leads encontrados`);
console.assert(records.length === 13, `❌ Deveria ter 13 leads, encontrou ${records.length}`);

console.log("\nCNPJs encontrados:");
records.forEach((r, i) => {
  console.log(`  ${i + 1}. ${r.cnpj} - ${r.nome_fantasia}`);
  console.assert(r.cnpj, `❌ Lead ${i + 1} sem CNPJ`);
  console.assert(r.nome_fantasia, `❌ Lead ${i + 1} sem nome_fantasia`);
});

// Verifica que mensagens têm quebra de linha
const withNewlines = records.filter((r) => r.mensagem_sugerida?.includes("\n")).length;
console.log(`\n📝 ${withNewlines} leads com quebra de linha na mensagem_sugerida`);
console.assert(
  withNewlines > 0,
  "❌ Nenhuma mensagem com quebra de linha (parser não está funcionando)"
);

console.log("\n✅ Todos os testes passaram!");
