import { describe, expect, it } from "vitest";
import { corpoDaFichaEmMd, fichaHtmlParaMd, fichaIdiomaHtmlParaMd } from "./ficha-html-para-md.mjs";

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

describe("fichaIdiomaHtmlParaMd", () => {
  const HTML_EN = `<!doctype html><html lang="en"><head>
    <title>Lote X parking near X Airport: prices and shuttle | Movepark</title>
    <meta name="description" content="Lote X is 3.7 km from X Airport. From R$ 24.90 per day.">
    <link rel="canonical" href="https://exemplo.test/en/airport-parking/x-airport/lote-x">
  </head><body><article data-ficha-idioma="">
    <header>
      <nav data-md-ignore=""><a href="/en">Movepark</a></nav>
      <h1>Lote X: parking near X Airport (XXX)</h1>
      <p data-testid="abertura-da-ficha">Lote X is a parking lot 3.7 km from X Airport.</p>
      <img src="/a.jpg" alt="foto">
    </header>
    <section id="booking" data-md=""><h2>How to book</h2>
      <p>You complete the booking on lotex.com.br.</p>
      <div><a href="https://lotex.com.br/reservar">Book on lotex.com.br</a>
      <a href="/estacionamentos/x/lote-x">See photos and reviews (in Portuguese)</a></div>
    </section>
    <section id="resumo" data-md=""><h2>Lote X at a glance</h2>
      <dl><div><dt>Distance</dt><dd>3.7 km from X Airport</dd></div></dl>
    </section>
    <section id="precos" data-md=""><h2>Lote X prices</h2>
      <table><caption>Price by length of stay</caption>
        <thead><tr><th>Stay</th><th>Covered spot</th></tr></thead>
        <tbody><tr><th>7 days</th><td>R$ 209.30<span>R$ 29.90 per day</span></td></tr></tbody>
      </table>
    </section>
    <section id="faq" data-md=""><h2>Questions about Lote X</h2>
      <div><div><h3>Is Lote X open 24 hours?</h3><p>Yes.</p></div></div>
    </section>
    <section aria-labelledby="v" data-md=""><h2 id="v">Other parking lots near X Airport</h2>
      <ul><li><a href="/en/airport-parking/x-airport/lote-y">Lote Y</a>: 979 m away</li></ul>
    </section>
    <section id="fora"><h2>Not in the twin</h2><p>Sem data-md.</p></section>
  </article></body></html>`;
  const ficha = fichaIdiomaHtmlParaMd(HTML_EN, "https://exemplo.test", "2026-12-18");

  it("devolve o H1, a canônica e o idioma para o índice do llms.txt", () => {
    expect(ficha.h1).toBe("Lote X: parking near X Airport (XXX)");
    expect(ficha.canonica).toBe("https://exemplo.test/en/airport-parking/x-airport/lote-x");
    expect(ficha.idioma).toBe("en");
  });

  it("abre com cabeçalho, título e a abertura da página", () => {
    expect(ficha.md).toContain(
      [
        "---",
        'title: "Lote X parking near X Airport: prices and shuttle | Movepark"',
        'description: "Lote X is 3.7 km from X Airport. From R$ 24.90 per day."',
        "canonical: https://exemplo.test/en/airport-parking/x-airport/lote-x",
        "lang: en",
        "updated: 2026-12-18",
        "---",
        "",
        "# Lote X: parking near X Airport (XXX)",
        "",
        "Lote X is a parking lot 3.7 km from X Airport.",
      ].join("\n"),
    );
  });

  it("leva cada seção marcada, na ordem da página, com tabela, lista e links absolutos", () => {
    const { md } = ficha;
    expect(md).toContain("## How to book\n\nYou complete the booking on lotex.com.br.");
    expect(md).toContain("[Book on lotex.com.br](https://lotex.com.br/reservar)");
    expect(md).toContain("- **Distance:** 3.7 km from X Airport");
    expect(md).toContain(
      "| Stay | Covered spot |\n| --- | --- |\n| 7 days | R$ 209.30 R$ 29.90 per day |",
    );
    expect(md).toContain("### Is Lote X open 24 hours?\n\nYes.");
    expect(md).toContain(
      "- [Lote Y](https://exemplo.test/en/airport-parking/x-airport/lote-y): 979 m away",
    );
    expect(md.indexOf("## How to book")).toBeLessThan(md.indexOf("## Lote X at a glance"));
  });

  it("deixa de fora a navegação e a seção sem data-md", () => {
    expect(ficha.md).not.toContain("Not in the twin");
    expect(ficha.md).not.toContain("[Movepark]");
  });

  it("devolve nulo para HTML que não é ficha em idioma", () => {
    expect(
      fichaIdiomaHtmlParaMd("<html><body><h1>Outra</h1></body></html>", "https://x", ""),
    ).toBeNull();
  });
});
