import { describe, expect, it } from "vitest";
import { corpoDaFichaEmMd, fichaHtmlParaMd } from "./ficha-html-para-md.mjs";

const SITE = "https://exemplo.test";

const html = `<!doctype html><html><body>
<p data-testid="abertura-da-ficha">Lote X fica em Campinas, a 3,7&nbsp;km do aeroporto.</p>
<section id="resumo"><h2>Lote X em resumo</h2>
  <dl>
    <div><dt>Distância</dt><dd>3,7 km do aeroporto <a href="#como-chegar">Ver como chegar</a></dd></div>
    <div><dt>Horário</dt><dd>24 horas, todos os dias</dd></div>
  </dl>
  <div data-md-ignore=""><h3>Quanto custa?</h3><table><tr><th>Diárias</th></tr><tr><td>1 diária</td></tr></table></div>
</section>
<section id="comparativo"><h2>Como fica no comparativo?</h2>
  <table><caption>Posição de preço</caption>
    <thead><tr><th>Diárias</th><th>Posição</th></tr></thead>
    <tbody><tr><td>1 diária</td><td>8º entre 10</td></tr></tbody>
  </table>
  <p>Ver a tabela: <a href="/estacionamentos/x/precos">Quanto custa</a></p>
</section>
<section id="pontos"><h2>Pontos</h2><div><h3>Pontos fortes</h3><ul><li>Vaga coberta.</li><li>Van a cada 15 min.</li></ul></div></section>
<section id="como-chegar"><h2>Chegada</h2><button>Copiar</button><svg><path d=""/></svg>
  <a href="https://waze.com/ul?ll=1%2C2">Abrir no Waze</a></section>
<section id="faq"><h2>Perguntas frequentes</h2><div>
  <div><h3><button><span>Quais comodidades?</span><svg></svg></button></h3>
    <div role="region"><div><p>• Câmeras 24h
• Banheiros</p></div></div></div>
  <div><h3><button><span>E se o voo atrasar?</span></button></h3>
    <div role="region"><div><p>O carro segue guardado.
Há 1 hora de tolerância.</p></div></div></div>
</div></section>
<section aria-labelledby="vizinhos-titulo"><h2 id="vizinhos-titulo">Outros estacionamentos</h2>
  <ul><li><a href="/estacionamentos/x/lote-y">Lote Y</a> R$ 17,99 por dia</li></ul></section>
<section id="sobre-os-dados"><h2>Sobre os dados desta página</h2><dl><dt>Preços</dt><dd>Tabela do estacionamento.</dd></dl></section>
<p data-testid="external-checkout-note">Você conclui a reserva em lotex.exemplo.test.</p>
</body></html>`;

describe("fichaHtmlParaMd", () => {
  const partes = fichaHtmlParaMd(html, SITE);
  const md = corpoDaFichaEmMd(partes).join("\n");

  it("traz a abertura da página, sem espaço não separável", () => {
    expect(partes.abertura[0]).toBe("Lote X fica em Campinas, a 3,7 km do aeroporto.");
  });

  it("escreve o resumo como lista de termo e valor e descarta âncora da própria página", () => {
    expect(md).toContain("## Lote X em resumo");
    expect(md).toContain("- **Distância:** 3,7 km do aeroporto");
    expect(md).not.toContain("Ver como chegar");
  });

  it("pula o bloco marcado com data-md-ignore", () => {
    expect(md).not.toContain("Quanto custa?");
  });

  it("converte tabela com legenda e link relativo em URL absoluta", () => {
    expect(md).toContain("Posição de preço:");
    expect(md).toContain("| Diárias | Posição |\n| --- | --- |\n| 1 diária | 8º entre 10 |");
    expect(md).toContain("[Quanto custa](https://exemplo.test/estacionamentos/x/precos)");
  });

  it("rebaixa o título interno e lista os pontos", () => {
    expect(md).toContain("## Pontos\n\n### Pontos fortes\n\n- Vaga coberta.\n- Van a cada 15 min.");
  });

  it("ignora botão e ícone, e mantém o link externo como está", () => {
    expect(md).not.toContain("Copiar");
    expect(md).toContain("[Abrir no Waze](https://waze.com/ul?ll=1%2C2)");
  });

  it("escreve cada pergunta com a resposta, respeitando lista e quebra de linha", () => {
    expect(md).toContain("### Quais comodidades?\n\n- Câmeras 24h\n- Banheiros\n");
    expect(md).toContain(
      "### E se o voo atrasar?\n\nO carro segue guardado.\n\nHá 1 hora de tolerância.",
    );
  });

  it("leva os vizinhos com link e diz onde a reserva conclui", () => {
    expect(md).toContain(
      "- [Lote Y](https://exemplo.test/estacionamentos/x/lote-y) R$ 17,99 por dia",
    );
    expect(md).toContain("## Como é a reserva\n\nVocê conclui a reserva em lotex.exemplo.test.");
  });

  it("página sem os blocos devolve corpo vazio", () => {
    const vazio = fichaHtmlParaMd("<html><body><h1>Nada</h1></body></html>", SITE);
    expect(corpoDaFichaEmMd(vazio)).toEqual([]);
    expect(vazio.abertura).toEqual([]);
  });
});
