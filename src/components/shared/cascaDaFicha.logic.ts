/**
 * A ficha de estacionamento (`/estacionamentos/<destino>/<lote>`) escolhe a própria casca.
 *
 * Pedido da Pare Seguro (17/11/2026): o cliente sai do site do parceiro, clica em reservar e
 * chega na ficha. Com o cabeçalho, ele tinha a busca na mão e podia sair para outro
 * estacionamento no meio da compra. Desde 16/12/2026 isso vale só para quem chegou pela origem do
 * parceiro (o link com o UTM dele ou o site dele, cadastrados na regra de comissão por origem com
 * a chave `hides_site_navigation`). Quem chega pela Movepark vê cabeçalho e rodapé em qualquer
 * ficha, inclusive na da Pare Seguro. Ver `useFichaSemNavegacao`.
 *
 * Quem decide a casca é a própria ficha, porque a mesma URL serve também o lote MAPEADO (que não
 * tem reserva, e sem cabeçalho ficaria sem saída nenhuma) e a ficha que não existe. Só o loader
 * sabe qual dos três é. O `ConsumerAppShell` usa esta função apenas para não desenhar a casca em
 * dobro nesse caminho e para saber quando o cliente saiu da ficha.
 */

/** Segmentos estáticos de `/estacionamentos/<destino>/...` que não são lote. */
const SEGMENTOS_RESERVADOS = new Set(["precos", "mais-barato"]);

/** O caminho é de uma ficha de estacionamento (`/estacionamentos/<destino>/<lote>`)? */
export function ehFichaDeEstacionamento(pathname: string): boolean {
  const partes = pathname.split("/").filter(Boolean);
  return (
    partes.length === 3 && partes[0] === "estacionamentos" && !SEGMENTOS_RESERVADOS.has(partes[2])
  );
}
