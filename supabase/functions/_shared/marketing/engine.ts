// Lógica pura do motor de campanha: caminhar pelo canvas, resolver merge tags e decidir se uma
// mensagem pode sair. Fica separada do index.ts porque é o miolo que precisa de teste (deno test)
// sem subir Supabase nem SMTP.

export type NodeType = "trigger" | "email" | "whatsapp" | "wait" | "condition" | "exit";

export interface CanvasNode {
  id: string;
  type: NodeType;
  data?: Record<string, unknown>;
}

export type ModoDaCampanha = "continua" | "unica";

/**
 * Como a campanha pega gente (Entrada do fluxo, `data.modo`). Contínua pega quem entrar no
 * segmento enquanto ela estiver ligada e roda sozinha pela rotina; única pega quem está no segmento
 * agora e fecha quando todos passam. Fluxo sem a escolha, de antes de 02/12/2026, é único.
 */
export function modoDaCampanha(canvas: { nodes: CanvasNode[] }): ModoDaCampanha {
  const entrada = canvas.nodes.find((n) => n.type === "trigger");
  return entrada?.data?.modo === "continua" ? "continua" : "unica";
}

/** A campanha fecha quando ninguém está pendente, a não ser a contínua, que espera gente nova. */
export function fechaCampanha(pendentes: number, modo: ModoDaCampanha): boolean {
  return pendentes === 0 && modo === "unica";
}

export interface CanvasEdge {
  from: string;
  to: string;
  /** Só no nó de condição: por qual saída a aresta corre. */
  branch?: "yes" | "no";
}

export interface Canvas {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}

/**
 * Primeiro nó a executar: o gatilho. Se o canvas não tiver um, cai no primeiro nó sem aresta
 * de entrada. Um canvas montado na mão (ou importado) pode não ter gatilho, e é melhor rodar a
 * partir do começo óbvio do que não rodar.
 */
export function startNodeId(canvas: Canvas): string | null {
  const trigger = canvas.nodes.find((n) => n.type === "trigger");
  if (trigger) return trigger.id;
  const alvos = new Set(canvas.edges.map((e) => e.to));
  return canvas.nodes.find((n) => !alvos.has(n.id))?.id ?? null;
}

/**
 * Próximo nó. `branch` só importa depois de uma condição: a aresta "yes" leva ao caminho de quem
 * casou. Quando a condição não tem a saída pedida, o fluxo termina em vez de cair na outra ponta,
 * porque mandar o e-mail do "sim" para quem deu "não" é pior do que não mandar nada.
 */
export function nextNodeId(
  canvas: Canvas,
  fromId: string,
  branch?: "yes" | "no",
): string | null {
  const saindo = canvas.edges.filter((e) => e.from === fromId);
  if (saindo.length === 0) return null;
  if (branch) return saindo.find((e) => e.branch === branch)?.to ?? null;
  // Fora de condição, uma aresta sem rótulo é o caminho normal.
  return (saindo.find((e) => !e.branch) ?? saindo[0]).to;
}

export function findNode(canvas: Canvas, id: string | null): CanvasNode | null {
  if (!id) return null;
  return canvas.nodes.find((n) => n.id === id) ?? null;
}

/** Escapa o que vai para dentro do HTML do e-mail. O nome do contato é dado de fora. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/**
 * Substitui as marcações {{campo}} pelo dado do contato.
 *
 * Campo desconhecido ou vazio vira string vazia, nunca "{{nome}}" cru e nunca "undefined": a copy
 * quebrada aparece para o cliente e não tem como voltar atrás depois do envio.
 */
export function renderMergeTags(
  texto: string,
  doc: Record<string, unknown>,
  opts?: { escape?: boolean | ((valor: string) => string) },
): string {
  // `escape: true` escapa para HTML; uma função escapa para outro destino (o markdown do bloco de
  // texto do e-mail em blocos, onde o nome do contato não pode virar link).
  const escapar: (v: string) => string =
    typeof opts?.escape === "function" ? opts.escape : opts?.escape ? escapeHtml : (v) => v;
  // E-mail digitado no campo de nome do checkout não é nome (1 contato em 876, 03/12/2026): sem ele,
  // a copy cai no texto de quem não tem nome.
  const nomeDigitado = String(doc.display_name ?? "").trim();
  const nomeCompleto = nomeDigitado.includes("@") ? "" : nomeDigitado;
  const primeiroNome = nomeCompleto.split(/\s+/)[0] ?? "";

  const valores: Record<string, string> = {
    nome: primeiroNome,
    primeiro_nome: primeiroNome,
    nome_completo: nomeCompleto,
    email: String(doc.email ?? ""),
    reservas: String(doc.bookings_count ?? 0),
    ticket_medio: BRL.format(Number(doc.avg_ticket ?? 0)),
    total_gasto: BRL.format(Number(doc.total_spent ?? 0)),
    dias_sem_comprar: doc.days_since_last == null ? "" : String(doc.days_since_last),
    carro: String(doc.vehicle_model ?? ""),
    // Da campanha, não da pessoa: a marca do parceiro, a unidade e a página dela no site
    // (docDaCampanha, em email-dados.ts). É o que o WhatsApp de abandono cita.
    estacionamento: String(doc.campaign_brand ?? ""),
    unidade: String(doc.campaign_unit ?? ""),
    link_estacionamento: String(doc.campaign_unit_url ?? ""),
  };

  let vazio = false;
  const saida = texto.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (_todo, chave: string) => {
    const bruto = valores[chave.toLowerCase()] ?? "";
    if (!bruto) vazio = true;
    return escapar(bruto);
  });
  if (!vazio) return saida;
  // Marcação vazia (contato sem nome, 12% da base em 02/12/2026): tira o espaço que sobra antes da
  // pontuação ("Oi ," vira "Oi,") e a pontuação que sobra no começo (", sua vaga" vira "Sua vaga").
  let limpo = saida.replace(/[ \t]+([,.!?;:])/g, "$1");
  if (/^\s*[,;:]/.test(limpo)) {
    limpo = limpo.replace(/^\s*[,;:]\s*/, "");
    limpo = limpo.charAt(0).toUpperCase() + limpo.slice(1);
  }
  return limpo;
}

export type SendStatus = "queued" | "skipped" | "suppressed";

export interface SendDecision {
  status: SendStatus;
  /** Motivo legível, gravado em marketing_message.error para a tela explicar o que houve. */
  reason?: string;
}

/**
 * Decide se a mensagem sai. A ordem importa e é a mesma da lei antes do produto:
 * supressão (bounce/reclamação) vence tudo, depois consentimento, depois endereço, e só no fim
 * as travas operacionais (chave geral e teto do dia).
 */
export function decideSend(input: {
  channel: "email" | "whatsapp";
  address: string | null | undefined;
  consent: boolean;
  suppressed: boolean;
  dispatchEnabled: boolean;
  capRemaining: number;
}): SendDecision {
  if (input.suppressed) {
    return { status: "suppressed", reason: "contato na lista de supressão" };
  }
  if (!input.consent) {
    return {
      status: "suppressed",
      reason:
        input.channel === "whatsapp"
          ? "sem opt-in de WhatsApp"
          : "sem consentimento de e-mail",
    };
  }
  if (!input.address || !String(input.address).trim()) {
    return { status: "suppressed", reason: "contato sem endereço neste canal" };
  }
  if (!input.dispatchEnabled) {
    return { status: "skipped", reason: "disparo desligado (marketing_dispatch_enabled)" };
  }
  if (input.capRemaining <= 0) {
    return { status: "skipped", reason: "teto de envio do dia atingido" };
  }
  return { status: "queued" };
}

/**
 * Avalia o nó de condição contra o documento do contato. Usa os mesmos operadores do segmento,
 * para a pessoa que monta a campanha não ter que aprender duas gramáticas de filtro.
 */
export function evaluateCondition(
  doc: Record<string, unknown>,
  data: Record<string, unknown> | undefined,
): boolean {
  const campo = String(data?.field ?? "");
  const op = String(data?.op ?? "eq");
  const alvo = data?.value;
  if (!campo) return true;

  const atual = doc[campo];
  if (atual === null || atual === undefined) return op === "is_empty" || op === "is_false";

  switch (op) {
    case "is_empty":
      return false;
    case "is_present":
      return true;
    case "is_true":
      return atual === true;
    case "is_false":
      return atual === false;
  }

  const numAtual = Number(atual);
  const numAlvo = Number(alvo);
  if (!Number.isNaN(numAtual) && !Number.isNaN(numAlvo) && typeof alvo !== "string") {
    switch (op) {
      case "eq":
        return numAtual === numAlvo;
      case "neq":
        return numAtual !== numAlvo;
      case "gt":
        return numAtual > numAlvo;
      case "gte":
        return numAtual >= numAlvo;
      case "lt":
        return numAtual < numAlvo;
      case "lte":
        return numAtual <= numAlvo;
    }
  }

  const txtAtual = String(atual).toLowerCase();
  if (op === "in" && Array.isArray(alvo)) {
    return alvo.map((v) => String(v).toLowerCase()).includes(txtAtual);
  }
  if (op === "not_in" && Array.isArray(alvo)) {
    return !alvo.map((v) => String(v).toLowerCase()).includes(txtAtual);
  }
  if (op === "contains") {
    if (Array.isArray(atual)) {
      return atual.map((v) => String(v).toLowerCase()).includes(String(alvo).toLowerCase());
    }
    return txtAtual.includes(String(alvo).toLowerCase());
  }
  if (op === "neq") return txtAtual !== String(alvo).toLowerCase();
  return txtAtual === String(alvo).toLowerCase();
}

/** Horas de espera do nó `wait`, com piso de 1 minuto para um zero não virar laço apertado. */
export function waitUntil(data: Record<string, unknown> | undefined, agora: Date): Date {
  const horas = Number(data?.hours ?? 24);
  const ms = Number.isFinite(horas) && horas > 0 ? horas * 3600_000 : 60_000;
  return new Date(agora.getTime() + Math.max(ms, 60_000));
}

// ── Onde o contato para e quando ele avança ─────────────────────────────────
//
// Correção de 25/11/2026. Antes, o motor gravava o nó de envio como "onde o contato está" fosse
// qual fosse o resultado. Com o disparo desligado (ensaio), a mensagem saía como segurada e o
// contato já ficava depois dela: o disparo real, mais tarde, pulava aquele e-mail. Falha de envio
// e teto do dia faziam o mesmo, sem nova tentativa. E um envio sem aresta de saída nunca marcava o
// contato como concluído, porque o editor não exige nó de saída.

export type Step =
  | { kind: "deliver"; node: CanvasNode }
  | { kind: "wait"; node: CanvasNode }
  | { kind: "end" };

/**
 * A partir de onde o contato está (`null` = ainda não começou), anda pelos nós que resolvem na
 * hora (gatilho, condição) até achar um que precisa de execução (envio ou espera) ou o fim do
 * fluxo. Fim é nó de saída, aresta que não leva a lugar nenhum ou condição sem o ramo pedido.
 * `maxHops` segura um ciclo de condições, que o editor recusa mas um canvas importado pode ter.
 */
export function nextStep(
  canvas: Canvas,
  currentNodeId: string | null,
  doc: Record<string, unknown>,
  maxHops = 20,
): Step {
  let nodeId: string | null;
  if (currentNodeId) {
    nodeId = nextNodeId(canvas, currentNodeId);
  } else {
    const inicio = startNodeId(canvas);
    const noInicial = findNode(canvas, inicio);
    // Sem gatilho, o começo óbvio já é um passo real e precisa ser executado.
    nodeId = noInicial && noInicial.type === "trigger" ? nextNodeId(canvas, noInicial.id) : inicio;
  }

  for (let i = 0; i < maxHops; i++) {
    const node = findNode(canvas, nodeId);
    if (!node || node.type === "exit") return { kind: "end" };
    if (node.type === "condition") {
      nodeId = nextNodeId(canvas, node.id, evaluateCondition(doc, node.data) ? "yes" : "no");
      continue;
    }
    if (node.type === "wait") return { kind: "wait", node };
    if (node.type === "email" || node.type === "whatsapp") return { kind: "deliver", node };
    nodeId = nextNodeId(canvas, node.id);
  }
  return { kind: "end" };
}

/**
 * Todos os envios que o contato receberia daqui até o fim do fluxo, pulando as esperas e lendo as
 * condições com o documento de agora. É a previsão do teste de mesa: se o contato mudar no meio
 * (comprar, por exemplo), uma condição adiante pode cortar o resto, então isto é o máximo.
 */
export function enviosDoCaminho(
  canvas: Canvas,
  currentNodeId: string | null,
  doc: Record<string, unknown>,
  maxPassos = 30,
): CanvasNode[] {
  const envios: CanvasNode[] = [];
  const vistos = new Set<string>();
  let atual = currentNodeId;
  for (let i = 0; i < maxPassos; i++) {
    const passo = nextStep(canvas, atual, doc);
    if (passo.kind === "end") break;
    if (vistos.has(passo.node.id)) break;
    vistos.add(passo.node.id);
    if (passo.kind === "deliver") envios.push(passo.node);
    atual = passo.node.id;
  }
  return envios;
}

/** Quantas falhas seguidas no mesmo envio antes de o contato seguir o fluxo sem ele. */
export const MAX_DELIVERY_ATTEMPTS = 3;

export type DeliveryOutcome = "sent" | "failed" | "skipped" | "suppressed";

/**
 * O contato só sai do nó de envio quando a mensagem teve destino final: enviada, ou bloqueada por
 * decisão dele (supressão, falta de consentimento, sem endereço), que não muda sozinha. Segurada
 * (disparo desligado, teto do dia) fica no lugar, para a próxima execução mandar a mesma mensagem.
 * Falha tenta de novo até `MAX_DELIVERY_ATTEMPTS`, para um endereço quebrado não prender o fluxo.
 * `failedAttempts` conta as falhas neste nó, incluindo a atual.
 */
export function advancesAfterDelivery(outcome: DeliveryOutcome, failedAttempts: number): boolean {
  if (outcome === "sent" || outcome === "suppressed") return true;
  if (outcome === "failed") return failedAttempts >= MAX_DELIVERY_ATTEMPTS;
  return false;
}
