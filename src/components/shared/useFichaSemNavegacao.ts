import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { CHEGADA_EVENTO, chegadaCrua, lerChegada } from "@/lib/utm";

function assinarChegada(avisar: () => void): () => void {
  window.addEventListener(CHEGADA_EVENTO, avisar);
  // Outra aba não muda o sessionStorage desta, mas o evento `storage` cobre o caso de teste e o de
  // navegador que compartilha a sessão ao duplicar a aba.
  window.addEventListener("storage", avisar);
  return () => {
    window.removeEventListener(CHEGADA_EVENTO, avisar);
    window.removeEventListener("storage", avisar);
  };
}

/**
 * A ficha desta unidade sai sem cabeçalho e rodapé para esta visita? (16/12/2026)
 *
 * Só quando o cliente chegou nesta aba pela origem de um parceiro que pediu isso (hoje a Pare
 * Seguro, pelo link com o UTM dela ou vindo do site dela). Quem decide é o banco
 * (`ficha_esconde_navegacao`), com a regra de comissão por origem que tem a chave
 * `hides_site_navigation` ligada; aqui só se pergunta. Ver docs/specs/comissao-por-origem.md.
 *
 * O build pré-renderiza a ficha COM a navegação, porque no build não existe visitante: é o que o
 * Google e quem chega pela Movepark recebem. O servidor (`getServerSnapshot`) e a primeira passada
 * da hidratação não têm chegada, e só depois o navegador lê a da aba. Sem chegada, nem pergunta.
 * Na dúvida (erro, rede), a navegação fica.
 */
export function useFichaSemNavegacao(locationId: string | null | undefined): boolean {
  const raw = React.useSyncExternalStore(assinarChegada, chegadaCrua, () => null);
  const chegada = React.useMemo(() => lerChegada(raw), [raw]);

  const { data } = useQuery({
    queryKey: ["ficha-sem-navegacao", locationId, chegada?.utm_source ?? null, chegada?.referrer ?? null],
    enabled: !!locationId && !!chegada,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("ficha_esconde_navegacao", {
        p_location_id: locationId!,
        // O gerador declara os dois como `string`, mas são parâmetros com default nulo.
        p_utm_source: (chegada?.utm_source ?? null) as string,
        p_referrer: (chegada?.referrer ?? null) as string,
      });
      if (error) throw error;
      return data === true;
    },
  });

  return !!chegada && data === true;
}
