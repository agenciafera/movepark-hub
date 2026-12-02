import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert";
import { emailDoNo, hostsDeImagem, renderizarEmailDeCampanha, validarBlocos } from "./email-blocos.ts";

const HOSTS = hostsDeImagem("https://movepark.co", "https://abc.supabase.co");
const UNIDADE = {
  id: "l1",
  nome: "Aeroporto de Guarulhos",
  aeroporto: "Aeroporto de Guarulhos",
  fotoUrl: "https://movepark.co/Estacionamentos/pare-seguro/email/pare-seguro-2.jpg",
  url: "https://movepark.co/estacionamentos/aeroporto-guarulhos/pare-seguro",
};
const base = {
  assunto: "{{nome}}, sua vaga ficou para trás",
  preheader: "Ainda dá tempo.",
  doc: { display_name: "Fabio Nunes" },
  parceiro: { name: "Pare Seguro", logo: "https://movepark.co/logos/pare-seguro.png" },
  unidades: [UNIDADE],
  descadastroUrl: "https://movepark.co/descadastro?t=abc",
};

Deno.test("blocos válidos não têm problema", () => {
  assertEquals(
    validarBlocos([
      { type: "titulo", texto: "Sua vaga" },
      { type: "texto", texto: "Oi {{nome}}" },
      { type: "botao", rotulo: "Garantir", link: "https://movepark.co/x" },
      { type: "imagem", url: "https://abc.supabase.co/storage/v1/object/public/marketing-media/a.jpg", alt: "Pátio" },
      { type: "estacionamento" },
      { type: "cupom", codigo: "VOLTA10" },
      { type: "divisor" },
    ], HOSTS),
    [],
  );
});

Deno.test("validação recusa link sem https, imagem de host de fora, bloco vazio e tipo desconhecido", () => {
  const p = validarBlocos([
    { type: "botao", rotulo: "Ir", link: "http://movepark.co" },
    { type: "imagem", url: "https://outro.com/a.jpg", alt: "x" },
    { type: "texto", texto: "  " },
    { type: "video" },
  ], HOSTS);
  assertEquals(p, [
    "Bloco 1 (botão): o link precisa começar com https://.",
    "Bloco 2 (imagem): só imagem do movepark.co ou enviada pela tela.",
    "Bloco 3 (texto): está vazio.",
    "Bloco 4: tipo desconhecido.",
  ]);
  assertEquals(validarBlocos([], HOSTS), ["O e-mail não tem nenhum bloco."]);
  assertEquals(validarBlocos("x", HOSTS), ["Os blocos do e-mail vieram num formato inválido."]);
});

Deno.test("monta com logo do parceiro no topo, Movepark no rodapé e descadastro", () => {
  const r = renderizarEmailDeCampanha({ ...base, blocos: [{ type: "titulo", texto: "Sua vaga" }] });
  assertEquals(r.subject, "Fabio, sua vaga ficou para trás");
  assertStringIncludes(r.html, 'alt="Pare Seguro"');
  assertStringIncludes(r.html, "logo-movepark-email.png");
  assertStringIncludes(r.html, 'href="https://movepark.co/descadastro?t=abc"');
  assertStringIncludes(r.html, "Ainda dá tempo.");
});

Deno.test("texto escapa HTML e marcação, aceita negrito e link https", () => {
  const r = renderizarEmailDeCampanha({
    ...base,
    doc: { display_name: "<b>[x](https://mal.com)</b>" },
    blocos: [{ type: "texto", texto: "Oi {{nome}}, **vale hoje**. [Ver](https://movepark.co/a) <script>" }],
  });
  assert(!r.html.includes("<script>"));
  assert(!r.html.includes('href="https://mal.com"'));
  assertStringIncludes(r.html, "&lt;b&gt;");
  assertStringIncludes(r.html, "<strong");
  assertStringIncludes(r.html, 'href="https://movepark.co/a"');
});

Deno.test("card do estacionamento usa a foto de e-mail e o link da ficha", () => {
  const r = renderizarEmailDeCampanha({ ...base, blocos: [{ type: "estacionamento" }] });
  assertStringIncludes(r.html, UNIDADE.fotoUrl);
  assertStringIncludes(r.html, UNIDADE.url);
  assertStringIncludes(r.html, "Ver o estacionamento");
});

Deno.test("botão, cupom e divisor", () => {
  const r = renderizarEmailDeCampanha({
    ...base,
    blocos: [
      { type: "botao", rotulo: "Garantir minha vaga", link: "https://movepark.co/x", estilo: "contorno" },
      { type: "cupom", codigo: "VOLTA10", descricao: "10% na próxima" },
      { type: "divisor" },
    ],
  });
  assertStringIncludes(r.html, "Garantir minha vaga");
  assertStringIncludes(r.html, "VOLTA10");
  assertStringIncludes(r.html, "10% na próxima");
});

Deno.test("nó antigo com HTML sai na casca nova", () => {
  const r = renderizarEmailDeCampanha({ ...base, blocos: null, corpoAntigo: "<p>Oi {{nome}}</p>" });
  assertStringIncludes(r.html, "<p>Oi Fabio</p>");
  assertStringIncludes(r.html, 'alt="Pare Seguro"');
});

Deno.test("emailDoNo lê o nó novo e o antigo", () => {
  assertEquals(
    emailDoNo({ id: "n", type: "email", data: { subject: "A", preheader: "P", blocks: [{ type: "divisor" }] } }),
    { assunto: "A", preheader: "P", blocos: [{ type: "divisor" }], corpoAntigo: null },
  );
  assertEquals(
    emailDoNo({ id: "n", type: "email", data: { subject: "A", body: "<p>x</p>" } }),
    { assunto: "A", preheader: null, blocos: null, corpoAntigo: "<p>x</p>" },
  );
});
