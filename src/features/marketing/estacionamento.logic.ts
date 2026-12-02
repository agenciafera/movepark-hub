/**
 * Estacionamento da campanha (docs/specs/marketing-automation.md § 7.5). Uma campanha fala com
 * clientes de uma empresa só: a tela escolhe a empresa e marca as unidades dela. O servidor recusa
 * do mesmo jeito (gatilho no banco); aqui é para o erro aparecer antes de salvar.
 */

export type OpcaoDeUnidade = { id: string; name: string; companyName: string };

export function empresas(opcoes: OpcaoDeUnidade[]): string[] {
  return Array.from(new Set(opcoes.map((o) => o.companyName))).sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export function unidadesDaEmpresa(empresa: string, opcoes: OpcaoDeUnidade[]): OpcaoDeUnidade[] {
  return opcoes
    .filter((o) => o.companyName === empresa)
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

export type EstadoDoEstacionamento =
  | { tipo: "vazio" }
  | { tipo: "uma"; empresa: string }
  | { tipo: "mista"; empresas: string[] };

/** De que empresa são as unidades marcadas. Unidade que sumiu da lista não conta. */
export function estadoDoEstacionamento(ids: string[], opcoes: OpcaoDeUnidade[]): EstadoDoEstacionamento {
  const porId = new Map(opcoes.map((o) => [o.id, o]));
  const nomes = Array.from(
    new Set(ids.map((id) => porId.get(id)?.companyName).filter((n): n is string => Boolean(n))),
  );
  if (nomes.length === 0) return { tipo: "vazio" };
  if (nomes.length === 1) return { tipo: "uma", empresa: nomes[0] };
  return { tipo: "mista", empresas: nomes.sort((a, b) => a.localeCompare(b, "pt-BR")) };
}

/** Escolher a empresa marca todas as unidades dela e solta qualquer outra. */
export function escolherEmpresa(empresa: string, opcoes: OpcaoDeUnidade[]): string[] {
  return unidadesDaEmpresa(empresa, opcoes).map((o) => o.id);
}

/** Liga ou desliga uma unidade sem deixar entrar unidade de outra empresa. */
export function alternarUnidade(ids: string[], id: string, opcoes: OpcaoDeUnidade[]): string[] {
  if (ids.includes(id)) return ids.filter((x) => x !== id);
  const alvo = opcoes.find((o) => o.id === id);
  const estado = estadoDoEstacionamento(ids, opcoes);
  if (alvo && estado.tipo === "uma" && estado.empresa !== alvo.companyName) {
    return escolherEmpresa(alvo.companyName, opcoes).filter((x) => x === id);
  }
  return [...ids, id];
}
