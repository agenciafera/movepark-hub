/**
 * `<title>` do destino com o menor preço por dia, dentro de 62 caracteres.
 *
 * A página React (`destinationPricedTitle`) e o gêmeo Markdown
 * (`scripts/generate-geo-artifacts.mjs`) importam daqui. Dois títulos para a
 * mesma URL fariam a SERP e o agente lerem números diferentes.
 *
 * Quando a diária barata não é a de 1 dia, a duração vai na frase. "A partir de
 * R$ 6,66/dia" solto, sendo o preço de quem fica 30 dias, contradiz a diária
 * avulsa da mesma página (Conteúdo 40). Se a frase com a duração não cabe, o
 * título volta ao rótulo sem preço: número sem duração é pior do que título sem
 * número.
 *
 * O teto é o mesmo de `TITLE_MAX` em `src/lib/seo.ts`.
 */

const TITLE_MAX = 62;

function semCodigo(label) {
  return label.replace(/\s*\([^)]*\)\s*$/, "").trim();
}

function rotulo(dest) {
  return String(dest.seo_label ?? dest.short_name ?? dest.name ?? "").trim();
}

function primario(dest) {
  return semCodigo(rotulo(dest)).split(",")[0].trim();
}

function primarioComCodigo(dest) {
  const label = rotulo(dest);
  const codigo = label.match(/\([^)]*\)\s*$/)?.[0]?.trim() ?? "";
  const base = primario(dest);
  return codigo ? `${base} ${codigo}` : base;
}

function comTipo(dest, nucleo) {
  const jaNomeado = /^(aeroporto|rodovi|terminal|centro|jardim|bairro)/i.test(nucleo);
  if (!jaNomeado && dest.type === "airport") return `Aeroporto ${nucleo}`;
  return nucleo;
}

/**
 * @param {object} dest seo_label, short_name, name, type
 * @param {{ perDayText: string, days: number, semPreco?: string }} preco
 *   `perDayText` já formatado ("R$ 6,66", com o espaço do Intl).
 */
export function tituloDestinoComPreco(dest, { perDayText, days, semPreco }) {
  const keyword = `Estacionamento ${comTipo(dest, primarioComCodigo(dest))}`;
  const curto = `Estacionamento ${comTipo(dest, primario(dest))}`;
  const miolos =
    days > 1
      ? [
          `a partir de ${perDayText}/dia em ${days} diárias`,
          `${perDayText}/dia em ${days} diárias`,
          `${perDayText}/dia, ${days} diárias`,
        ]
      : [`a partir de ${perDayText}/dia`];
  const variacoes = [];
  for (const miolo of miolos) {
    for (const base of [keyword, curto]) {
      variacoes.push(`${base}: ${miolo} | Movepark`);
      variacoes.push(`${base}: ${miolo}`);
      // Sem os dois-pontos: Porto Alegre e Santos Dumont estouram 62 por um
      // caractere na forma com duração, e número sem duração não entra.
      variacoes.push(`${base} ${miolo}`);
    }
  }
  if (semPreco) variacoes.push(semPreco);
  for (const v of variacoes) {
    const limpo = v.trim();
    if (limpo && limpo.length <= TITLE_MAX) return limpo;
  }
  const ultima = (variacoes.at(-1) ?? "").trim();
  if (ultima.length <= TITLE_MAX) return ultima;
  const corte = ultima.slice(0, TITLE_MAX - 1);
  const espaco = corte.lastIndexOf(" ");
  return `${(espaco > 0 ? corte.slice(0, espaco) : corte).replace(/[.,;:]$/, "")}…`;
}
