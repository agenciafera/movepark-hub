// Perguntas automáticas da unidade com o nome da marca (03/12/2026).
//
// Até aqui elas diziam "este estacionamento", e a do endereço usava `location.name`, que é o
// nome interno da unidade: a ficha da Pare Seguro perguntava "Onde fica o estacionamento
// Aeroporto de Guarulhos?". Quem busca é "pare seguro endereço" ou "horário aeropark
// guarulhos", e a pergunta com o nome do aeroporto ainda soa como o estacionamento oficial. As
// perguntas vão para o `FAQPage`, que é o texto que buscador e IA leem como pergunta e
// resposta, então a marca tem que estar nelas.
//
// "o estacionamento <marca>" e não "o/a <marca>": o gênero da marca varia ("a Pare Seguro",
// "o Aeropark") e o banco não guarda. O substantivo resolve o artigo para todas.

/** A marca da ficha: o que vem antes de " - " no nome público, senão o nome da empresa. */
export function marcaDaUnidade(publicName: string | null, companyName: string | null): string {
  const doNome = publicName?.split(" - ")[0]?.trim();
  return doNome || companyName?.trim() || "este estacionamento";
}

/** "o estacionamento Pare Seguro", ou "este estacionamento" quando não há marca. */
function sujeito(marca: string): string {
  return marca === "este estacionamento" ? marca : `o estacionamento ${marca}`;
}

/** "do estacionamento Pare Seguro" / "deste estacionamento". */
function deSujeito(marca: string): string {
  return marca === "este estacionamento" ? "deste estacionamento" : `do estacionamento ${marca}`;
}

/** "no estacionamento Pare Seguro" / "neste estacionamento". */
function emSujeito(marca: string): string {
  return marca === "este estacionamento" ? "neste estacionamento" : `no estacionamento ${marca}`;
}

export function perguntasAuto(marca: string) {
  return {
    endereco: `Onde fica ${sujeito(marca)}?`,
    horario: `Qual o horário de funcionamento ${deSujeito(marca)}?`,
    tipos: `Quais tipos de vaga ${sujeito(marca)} oferece?`,
    capacidade: `Quantas vagas tem ${sujeito(marca)}?`,
    estadiaMinima: `Existe estadia mínima ${emSujeito(marca)}?`,
    comodidades: `Quais comodidades ${sujeito(marca)} oferece?`,
    contato: `Como entro em contato com ${sujeito(marca)}?`,
    aviso: `Há algum aviso importante sobre ${sujeito(marca)}?`,
    politica: `Qual a política de reserva ${deSujeito(marca)}?`,
  };
}

/**
 * Linha de um tipo de vaga na resposta "Quais tipos de vaga...". Sem preço: o número vinha do
 * `base_price` do catálogo, que ignora a estadia mínima (a Pare Seguro aparecia "a partir de
 * R$ 15,90/dia" numa vaga de mínimo de 2 diárias) e envelhece sem ninguém ver. O preço da
 * unidade está na tabela "Quanto custa?" da ficha e na oferta do JSON-LD, que saem do motor.
 */
export function linhaDoTipo(nome: string, capacidade: number | null): string {
  return capacidade ? `• ${nome}: ${capacidade.toLocaleString("pt-BR")} vagas` : `• ${nome}`;
}

/** Amenidade com a observação do parceiro, separada por dois-pontos (sem travessão). */
export function linhaDaComodidade(nome: string, notas: string | null): string {
  return notas ? `• ${nome}: ${notas}` : `• ${nome}`;
}
