import { describe, expect, it } from "vitest";
import {
  buildBottomNav,
  filterNavByScopes,
  filterSectionsByScopes,
  flattenSections,
  type NavItem,
  type NavSection,
} from "./Sidebar.logic";
import { managerSections, operatorSections } from "./nav-items";

const items: NavItem<null>[] = [
  { to: "/operator", label: "Dashboard", icon: null },
  { to: "/operator/coupons", label: "Promoções", icon: null, scope: "coupons:write" },
  { to: "/operator/finance", label: "Repasses", icon: null, scope: "finance:read" },
  { to: "/operator/faq", label: "FAQ", icon: null },
];

const sections: NavSection<null>[] = [
  {
    title: "Operação",
    items: [
      { to: "/operator", label: "Dashboard", shortLabel: "Início", icon: null },
      { to: "/operator/bookings", label: "Reservas", icon: null },
    ],
  },
  {
    title: "Preços",
    items: [
      { to: "/operator/pricing", label: "Preços", icon: null, scope: "pricing:write" },
      // Segundo item com o mesmo escopo, dado sintético só para exercitar o filtro.
      { to: "/operator/item-b", label: "Item B", icon: null, scope: "pricing:write" },
      { to: "/operator/coupons", label: "Promoções", icon: null, scope: "coupons:write" },
    ],
  },
  {
    title: "Financeiro",
    items: [{ to: "/operator/finance", label: "Repasses", icon: null, scope: "finance:read" }],
  },
];

describe("filterNavByScopes", () => {
  it("mantém itens sem escopo e os com escopo concedido", () => {
    const has = (s: string) => s === "coupons:write";
    const out = filterNavByScopes(items, has).map((i) => i.label);
    expect(out).toEqual(["Dashboard", "Promoções", "FAQ"]); // Repasses (finance:read) escondido
  });

  it("sem nenhum escopo, sobram só os itens livres", () => {
    const out = filterNavByScopes(items, () => false).map((i) => i.label);
    expect(out).toEqual(["Dashboard", "FAQ"]);
  });

  it("com todos os escopos, mostra tudo", () => {
    const out = filterNavByScopes(items, () => true).map((i) => i.label);
    expect(out).toHaveLength(4);
  });
});

describe("filterSectionsByScopes", () => {
  it("filtra item por escopo e descarta seção que ficou vazia", () => {
    const out = filterSectionsByScopes(sections, (s) => s === "pricing:write");
    expect(out.map((s) => s.title)).toEqual(["Operação", "Preços"]); // Financeiro sumiu
    expect(out[1].items.map((i) => i.label)).toEqual(["Preços", "Item B"]);
  });

  it("com todos os escopos, mantém as seções na ordem", () => {
    const out = filterSectionsByScopes(sections, () => true);
    expect(out.map((s) => s.title)).toEqual(["Operação", "Preços", "Financeiro"]);
    expect(flattenSections(out)).toHaveLength(6);
  });
});

describe("buildBottomNav", () => {
  const primaryPaths = ["/operator", "/operator/bookings", "/operator/pricing", "/operator/finance"];

  it("todo item permitido está ou nos diretos ou no Mais", () => {
    const { primary, more } = buildBottomNav(sections, () => true, primaryPaths);
    const all = [...primary.map((i) => i.to), ...flattenSections(more).map((i) => i.to)];
    expect(all.sort()).toEqual(
      flattenSections(sections)
        .map((i) => i.to)
        .sort(),
    );
  });

  it("no máximo 4 destinos diretos, na ordem pedida", () => {
    const { primary } = buildBottomNav(sections, () => true, [
      ...primaryPaths,
      "/operator/coupons",
    ]);
    expect(primary.map((i) => i.to)).toEqual(primaryPaths);
  });

  it("item sem escopo não entra nem nos diretos nem no Mais", () => {
    const { primary, more } = buildBottomNav(sections, () => false, primaryPaths);
    expect(primary.map((i) => i.to)).toEqual(["/operator", "/operator/bookings"]);
    expect(flattenSections(more).map((i) => i.to)).toEqual([]);
  });

  it("promove o próximo caminho disponível quando um primário fica sem escopo", () => {
    const { primary, more } = buildBottomNav(
      sections,
      (s) => s === "coupons:write",
      [...primaryPaths, "/operator/coupons"],
    );
    // /operator/pricing e /operator/finance sumiram por escopo; Promoções assume a vaga.
    expect(primary.map((i) => i.to)).toEqual([
      "/operator",
      "/operator/bookings",
      "/operator/coupons",
    ]);
    expect(flattenSections(more)).toHaveLength(0);
  });
});

/**
 * Tarifa (Básica/Flex/Superflex) é produto da plataforma, editada só pelo Super
 * Admin no /manager. Decisão de 23/07 (ClickUp 86ajnxeym + 86ajnxf04): o menu do
 * operador deixa de ter qualquer item de tarifa, e o do manager passa a ter
 * "Tarifas". Antes, o operador tinha "Planos de cancelamento" gateado por
 * fares:write; agora a superfície do operador não existe.
 */
describe("tarifa é do manager, não do operador", () => {
  it("o menu do operador não tem item de tarifa", () => {
    const rotas = flattenSections(operatorSections).map((i) => i.to);
    expect(rotas).not.toContain("/operator/fares");
    const rotulos = flattenSections(operatorSections).map((i) => i.label);
    expect(rotulos).not.toContain("Planos de cancelamento");
    expect(rotulos).not.toContain("Tarifas");
  });

  it("o menu do manager tem Tarifas apontando para /manager/tarifas", () => {
    const tarifas = flattenSections(managerSections).find((i) => i.to === "/manager/tarifas");
    expect(tarifas?.label).toBe("Tarifas");
  });
});

/**
 * Item com subitens (a área de marketing). Uma área com quatro telas ocupa uma linha do menu,
 * e as quatro continuam alcançáveis: na gaveta no desktop, no menu "Mais" no celular.
 */
describe("itens com subitens", () => {
  const icone = "i" as unknown as string;
  const comFilhos = [
    {
      items: [
        {
          to: "/manager/marketing",
          label: "Automação",
          icon: icone,
          children: [
            { to: "/manager/marketing", label: "Perfis e funil", icon: icone },
            { to: "/manager/marketing/leads", label: "Leads", icon: icone },
            { to: "/manager/marketing/segmentos", label: "Segmentos", icon: icone, scope: "seg:read" },
          ],
        },
      ],
    },
  ];

  it("flattenSections devolve os filhos, não o pai", () => {
    // O pai é gaveta, não destino: se ele entrasse, a barra do mobile ganharia um item que
    // não leva a lugar nenhum.
    const rotas = flattenSections(comFilhos).map((i) => i.to);
    expect(rotas).toEqual([
      "/manager/marketing",
      "/manager/marketing/leads",
      "/manager/marketing/segmentos",
    ]);
    expect(rotas.filter((r) => r === "/manager/marketing")).toHaveLength(1);
  });

  it("o escopo filtra o subitem, e o pai sobrevive com o resto", () => {
    const [secao] = filterSectionsByScopes(comFilhos, () => false);
    expect(secao.items[0].children?.map((c) => c.label)).toEqual(["Perfis e funil", "Leads"]);
  });

  it("o pai some quando todos os subitens caem por escopo", () => {
    const soGateado = [
      {
        items: [
          {
            to: "/x",
            label: "Grupo",
            icon: icone,
            children: [{ to: "/x/a", label: "A", icon: icone, scope: "nao-tenho" }],
          },
        ],
      },
    ];
    // Pai sozinho abriria para uma lista vazia.
    expect(filterSectionsByScopes(soGateado, () => false)).toEqual([]);
  });

  it("o menu Mais lista os subitens sob o rótulo do pai", () => {
    const { primary, more } = buildBottomNav(comFilhos, () => true, []);
    expect(primary).toHaveLength(0);
    const grupo = more.find((s) => s.title === "Automação");
    expect(grupo?.items.map((i) => i.label)).toEqual(["Perfis e funil", "Leads", "Segmentos"]);
  });

  it("subitem escolhido como destino direto não se repete no Mais", () => {
    const { primary, more } = buildBottomNav(comFilhos, () => true, ["/manager/marketing/leads"]);
    expect(primary.map((i) => i.to)).toEqual(["/manager/marketing/leads"]);
    expect(more.flatMap((s) => s.items).map((i) => i.to)).not.toContain("/manager/marketing/leads");
  });
});

/** O menu do manager tem uma linha só para marketing, com as oito telas dentro. */
describe("marketing ocupa uma linha do menu do manager", () => {
  it("existe um item Automação com os oito subitens, o assistente primeiro", () => {
    const automacao = managerSections
      .flatMap((s) => s.items)
      .find((i) => i.label === "Automação");
    expect(automacao?.children?.map((c) => c.label)).toEqual([
      "Assistente de IA",
      "Perfis e funil",
      "Leads",
      "Segmentos",
      "Campanhas",
      "Modelos de e-mail",
      "Templates do WhatsApp",
      "Cupons",
    ]);
  });

  it("nenhuma das telas de marketing ficou solta no topo do menu", () => {
    const topo = managerSections.flatMap((s) => s.items).map((i) => i.to);
    expect(topo.filter((r) => r.startsWith("/manager/marketing"))).toEqual(["/manager/marketing"]);
  });
});

describe("item externo", () => {
  const comExterno: NavSection<null>[] = [
    {
      title: "Conta",
      items: [
        { to: "/manager/settings", label: "Configurações", icon: null },
        { to: "studio", label: "Studio dos agentes", icon: null, externo: true },
      ],
    },
  ];

  it("fica fora da barra inferior, inclusive do Mais", () => {
    // A barra inferior renderiza link de rota. `to: "studio"` não é rota, e apareceria
    // como link quebrado no celular.
    const { primary, more } = buildBottomNav(comExterno, () => true, ["/manager/settings"]);
    const todos = [...primary, ...more.flatMap((s) => s.items)].map((i) => i.to);
    expect(todos).toContain("/manager/settings");
    expect(todos).not.toContain("studio");
  });

  it("continua visível na sidebar", () => {
    // `flattenSections` alimenta a sidebar: lá o item existe e vira botão.
    expect(flattenSections(comExterno).map((i) => i.to)).toContain("studio");
  });

  it("o menu do manager declara o Studio como externo", () => {
    const studio = managerSections
      .flatMap((s) => s.items)
      .find((i) => i.label === "Studio dos agentes");
    expect(studio?.externo).toBe(true);
  });
});
