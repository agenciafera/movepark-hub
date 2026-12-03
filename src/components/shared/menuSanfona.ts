import * as React from "react";

/**
 * Preferência de abre-e-fecha do menu lateral (manager e operator), guardada no navegador.
 *
 * Cada seção ("Operação", "Financeiro"...) e cada gaveta ("Automação") tem uma chave. O que
 * fica gravado é só a escolha explícita da pessoa: sem escolha, vale o padrão de cada uma
 * (seção nasce aberta, gaveta nasce fechada). Assim um item novo no menu aparece do jeito
 * padrão em vez de herdar um estado que ninguém escolheu.
 *
 * A leitura passa por `useSyncExternalStore` com o retrato do servidor vazio: no build e na
 * primeira pintura vale o padrão, e a preferência entra logo depois, sem erro de hidratação.
 */

export type EstadoSanfona = Record<string, boolean>;

export const chaveSecao = (titulo: string) => `secao:${titulo}`;
export const chaveGrupo = (to: string) => `grupo:${to}`;

function chaveStorage(variant: string) {
  return `mp:menu-sanfona:${variant}`;
}

/** Lê o JSON gravado. Qualquer coisa fora do formato vira estado vazio: o menu volta ao padrão. */
export function lerEstado(raw: string | null): EstadoSanfona {
  if (!raw) return {};
  try {
    const valor: unknown = JSON.parse(raw);
    if (!valor || typeof valor !== "object" || Array.isArray(valor)) return {};
    return Object.fromEntries(
      Object.entries(valor).filter((par): par is [string, boolean] => typeof par[1] === "boolean"),
    );
  } catch {
    return {};
  }
}

export function estaAberto(estado: EstadoSanfona, chave: string, padrao: boolean): boolean {
  return estado[chave] ?? padrao;
}

// Uma cópia em memória por variant, para todas as instâncias lerem o mesmo objeto (o
// `useSyncExternalStore` compara por referência) e para seguir funcionando sem localStorage.
const cache = new Map<string, EstadoSanfona>();
const ouvintes = new Set<() => void>();
const VAZIO: EstadoSanfona = {};

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function retrato(variant: string): EstadoSanfona {
  let estado = cache.get(variant);
  if (!estado) {
    estado = lerEstado(storage()?.getItem(chaveStorage(variant)) ?? null);
    cache.set(variant, estado);
  }
  return estado;
}

function gravar(variant: string, chave: string, aberto: boolean) {
  const atual = retrato(variant);
  if (atual[chave] === aberto) return;
  const novo = { ...atual, [chave]: aberto };
  cache.set(variant, novo);
  try {
    storage()?.setItem(chaveStorage(variant), JSON.stringify(novo));
  } catch {
    // Sem espaço ou navegação privada: a escolha vale até recarregar.
  }
  ouvintes.forEach((ouvir) => ouvir());
}

function inscrever(ouvir: () => void) {
  ouvintes.add(ouvir);
  return () => {
    ouvintes.delete(ouvir);
  };
}

/** Só para teste: esquece a cópia em memória entre um caso e outro. */
export function limparCacheSanfona() {
  cache.clear();
}

export function useMenuSanfona(variant: string) {
  const estado = React.useSyncExternalStore(
    inscrever,
    () => retrato(variant),
    () => VAZIO,
  );
  const definir = React.useCallback(
    (chave: string, aberto: boolean) => gravar(variant, chave, aberto),
    [variant],
  );
  return { estado, definir };
}

/** Chave da preferência "menu só com ícones" (desktop). Mora no mesmo registro das seções. */
export const CHAVE_COMPACTO = "menu:compacto";

/**
 * `true` quando o menu está largo (rótulos à vista). No desktop o menu pode ser recolhido só
 * para ícones; aí toda classe `desktop:` do menu sai de cena e ele fica igual ao do tablet.
 * Componentes dentro da sidebar (seletores de conta) leem daqui para seguir o mesmo modo.
 */
export const MenuLargoContext = React.createContext(true);
export const useMenuLargo = () => React.useContext(MenuLargoContext);
