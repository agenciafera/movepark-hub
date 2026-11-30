# Pauta de imprensa: férias de fim de ano em Confins (Conteúdo 56)

> **Atividade:** [Conteúdo 56](https://app.clickup.com/t/86akr8kra) · **Envio:** de 16 a 27/11/2026 · **Spec:** [`docs/specs/ataque-cnf-bepark.md`](../specs/ataque-cnf-bepark.md) (§4)
>
> **Estado em 30/11/2026: resolvida sem envio à imprensa.** A Movepark não tem assessoria de imprensa, então a nota não foi mandada a veículo nenhum. O conteúdo foi publicado no nosso blog, como a seção "Férias de dezembro e janeiro" da dona de preço de Confins, [`preco-do-estacionamento-no-aeroporto-de-confins`](https://movepark.co/blog/preco-do-estacionamento-no-aeroporto-de-confins/) (migration `20261210100000_conteudo_56_ferias_confins_no_post_de_preco.sql`). Post novo sobre o mesmo tema canibalizaria a dona. Os números da nota continuam certos: os lotes foram reconferidos em 27/11/2026 sem mudança e o BH Airport, em 30/11/2026 (E3 R$ 60,00, Econômico 7 diárias a partir de R$ 189,00 com reserva 72 h antes). O gancho do voo atrasado ficou fora porque a BePark voltou a vender só pelo sistema dela em 19/10/2026. O site da BePark não recebe a comparação, porque site de parceiro não cita concorrente. Se um dia houver quem envie, o texto da seção 2 e os canais da seção 5 seguem valendo, com a data trocada.
>
> **Estado em 09/10/2026:** o kit está pronto, com os números de 07/10. Faltam três coisas, todas de novembro: trocar os números pelos da rodada de novembro (seção 4), definir o porta-voz e a frase dele (seção 2.3) e enviar (seção 3). Quem envia é uma pessoa da equipe, com nome e telefone para retorno.

## 1. Por que esta pauta e o que a Conteúdo 55 ensinou

Em setembro, a Itatiaia, o Portal Impactto e o Por Dentro de Tudo repetiram os números do post de
Confins do Bandeira Park poucos dias depois de ele sair. O post trazia uma tabela pronta, com data e
um gancho de serviço. É isso que esta nota entrega, com números da Movepark.

A Conteúdo 55 (feriado de 12/10) **não foi enviada**: faltou tempo para montar a nota e achar os
canais dos veículos antes do feriado. Por isso este kit foi montado com seis semanas de antecedência.
Não há ainda "quem publicou e com que número" para aproveitar; a lição da 55 é de processo.

Regras que valem para a nota inteira:

- **Nenhum número que o site não publica.** Cada valor sai de `prospect_location` (lotes sem
  contrato) ou do motor de reservas (BePark), os mesmos que a página de Confins e a dona de preço
  mostram.
- **Todo preço com a data da consulta e a fonte pelo nome.** Jornalista confere, e é a data que faz a
  IA confiar no número.
- **Nada de promessa de transação** (ADR-009): sem "vaga garantida", sem "cancelamento grátis".
- **Bandeira Park entra na tabela**, com a observação de que o próprio sistema dele chama os valores
  de "tarifas de abertura, sujeitas a ajuste". Omitir o concorrente tiraria a credibilidade da
  comparação.

## 2. A nota

### 2.1 Título e linha fina

**Férias em Confins: deixar o carro 30 dias no aeroporto custa de R$ 300 a R$ 1.800**

Levantamento da Movepark compara o pátio oficial do BH Airport com 11 estacionamentos da região. Em
30 dias, a diferença chega a R$ 1.500.

### 2.2 Texto (pronto para publicar)

Quem vai viajar nas férias de fim de ano saindo de Confins paga entre R$ 300,00 e R$ 1.800,00 para
deixar o carro 30 dias perto do aeroporto. O levantamento é da Movepark, plataforma de reserva de
estacionamento em aeroportos, que consultou em 7 de outubro de 2026 as tabelas do pátio oficial do
BH Airport e de 11 estacionamentos particulares da região.

No pátio oficial, o Econômico 3 (E3) cobra R$ 60,00 a diária no balcão. Em 30 dias, isso dá
R$ 1.800,00. Nos estacionamentos particulares, que levam o passageiro ao terminal de van, o mesmo
período sai a partir de R$ 300,00, no Auto Park Brasil, a 3,1 km do terminal.

A diferença cresce com o tempo de viagem. Em 7 diárias, o menor valor particular é R$ 125,93, contra
R$ 420,00 no balcão do E3. Em 15 diárias, R$ 233,85 contra R$ 900,00. Em 30, R$ 300,00 contra
R$ 1.800,00.

| Estacionamento | Distância do terminal | 7 diárias | 15 diárias | 30 diárias |
| --- | --- | --- | --- | --- |
| Oficial BH Airport, Econômico 3, balcão | 280 m a pé | R$ 420,00 | R$ 900,00 | R$ 1.800,00 |
| Oficial BH Airport, Econômico, reserva 72h antes | 280 m a pé | R$ 189,00 | não publicado | não publicado |
| Auto Park Brasil (descoberta) | 3,1 km | R$ 126,00 | não publicado | R$ 300,00 |
| Central Park (descoberta) | 3,0 km | R$ 140,00 | R$ 300,00 | R$ 320,00 |
| Bandeira Park (descoberta, tarifa de abertura) | 9,8 km | R$ 125,93 | R$ 233,85 | R$ 323,70 |
| Multipark (coberta) | 9,1 km | R$ 169,30 | R$ 248,50 | R$ 397,00 |
| BePark (coberta), parceira da Movepark | 7,6 km | R$ 200,00 | R$ 400,00 | R$ 400,00 |
| AeroPark Confins (descoberta) | 3,1 km | R$ 140,00 | R$ 300,00 | R$ 600,00 |
| Park Confins (coberta) | 2,9 km | R$ 149,00 | não publicado | não publicado |
| Space Park (descoberta) | 3,1 km | R$ 140,00 | não publicado | não publicado |
| Estacionamento Pátio (descoberta) | 3,1 km | R$ 140,00 | não publicado | não publicado |
| Premium Park (coberta) | 3,7 km | R$ 180,00 | não publicado | não publicado |

Fonte: tabela publicada por cada operador e pelo BH Airport, consultada em 7/10/2026. Bandeira Park:
sistema de reserva do operador, sem cupom. BePark: preço da reserva pela Movepark em 6/10/2026.
Distância em linha reta até o terminal, medida pela Movepark. "Não publicado": o operador não divulga
pacote para aquele período. O Estapar, que divulga só a diária mínima (R$ 26,90 no app Zul+), ficou
fora da tabela por não publicar valores por período.

**Reservar antes muda a conta no oficial.** O BH Airport vende a semana no pátio Econômico por
R$ 189,00 para quem reserva com 72 horas de antecedência, menos da metade dos R$ 420,00 do balcão.
Para 15 e 30 dias, o aeroporto não publica valor de reserva.

**Mais concorrência na região.** O Bandeira Park abriu em Confins em 1º de outubro, a 9,8 km do
terminal, e entrou com a menor tarifa de 7 e 15 diárias. O sistema de reserva do próprio Bandeira
descreve os valores como "tarifas de abertura, sujeitas a ajuste".

**O que olhar além do preço.** Nos estacionamentos particulares, o traslado de van até o terminal
está incluído, e a frequência varia de pátio para pátio. Para quem volta de madrugada ou com criança,
vale perguntar de quanto em quanto tempo a van sai e se o pátio funciona 24 horas. Vaga coberta custa
mais, mas protege o carro do sol e da chuva de dezembro e janeiro.

A tabela completa, com a diária avulsa de cada pátio e a data de cada preço, está em
movepark.co/estacionamentos/aeroporto-confins.

### 2.3 Frase do porta-voz (a definir)

Precisa de uma pessoa real da Movepark, com nome e cargo, que aprove a frase. Sugestão para ela
ajustar:

> "Em viagem longa, a decisão sobre onde deixar o carro pode custar mais que a passagem de ida. Em 30
> dias, a diferença entre o balcão do aeroporto e o estacionamento particular mais barato chega a
> R$ 1.500. Vale fazer a conta antes de sair de casa." [Nome], [cargo] da Movepark.

### 2.4 Gancho opcional: BePark e o voo atrasado

Só entra se a venda da BePark pela Movepark (Conteúdo 50) tiver saído com a proteção de voo atrasado.
Descrever como condição da tarifa, com o nome da tarifa e a regra exata da ficha, nunca como
promessa. Se não tiver saído até 16/11, a nota segue sem este parágrafo.

O desconto Azul na BePark teve as regras confirmadas em 09/10/2026 (Conteúdo 52, spec §6) e pode
entrar como condição da BePark, nunca como "condição da Azul": de 10% a 40% conforme a categoria,
sobre qualquer período, levando a categoria no app da Azul e o cartão de embarque.

## 3. Envio

### 3.1 Para quem

A lista de canais públicos de pauta de cada veículo, com a fonte de cada contato, está na seção 5.
Regras:

- **Uma pessoa da equipe envia, com nome e celular na assinatura.** Jornalista responde a gente, não a
  "contato@".
- **Uma mensagem por veículo**, nunca em cópia aberta.
- **Melhor janela: 17 a 20/11**, com tempo para a matéria sair antes de a Black Friday (27/11) tomar
  as pautas de consumo. O prazo da atividade é 27/11.
- **Registrar cada envio na atividade**: veículo, canal, data, quem respondeu e se publicou (com link).

### 3.2 Mensagem curta (WhatsApp e formulário)

> Olá! Sou [nome], da Movepark. Fizemos um levantamento de quanto custa deixar o carro no aeroporto
> de Confins nas férias: em 30 dias, vai de R$ 300 num estacionamento da região a R$ 1.800 no balcão
> do pátio oficial. Comparamos o BH Airport com 11 pátios, com a distância e a data de cada preço.
> Posso mandar a nota com a tabela? Meu contato: [celular].

### 3.3 E-mail

**Assunto:** Férias em Confins: carro no aeroporto por 30 dias vai de R$ 300 a R$ 1.800

> Olá, [nome do jornalista ou "equipe de pauta"],
>
> Sou [nome], da Movepark, plataforma de reserva de estacionamento em aeroportos. Com as férias de fim
> de ano, levantamos quanto custa deixar o carro no aeroporto de Confins por 7, 15 e 30 dias.
>
> O resumo: em 30 dias, o pátio Econômico 3 do BH Airport sai por R$ 1.800,00 no balcão, e o
> estacionamento particular mais barato da região, por R$ 300,00. Comparamos o pátio oficial com 11
> estacionamentos, com a distância de cada um até o terminal e a data de cada preço.
>
> A nota completa, com a tabela, segue abaixo e pode ser usada livremente, citando a Movepark como
> fonte. Fico à disposição para entrevista e para mandar a planilha.
>
> [nome], [cargo]
> [celular] · movepark.co
>
> [colar a nota da seção 2]

## 4. Roteiro de novembro (antes de enviar)

1. **A rodada mensal de preço de novembro precisa ter rodado.** Os lotes sem contrato são relidos no
   site de cada operador e gravados em `prospect_location` (`researched_*`, `researched_at`,
   `research_source`), como na migration `20261128180000_confins_precos_outubro.sql`.
2. **Puxar os números novos do banco**, os mesmos que o site mostra:

   ```sql
   select p.name, p.researched_weekly_brl d7, p.researched_biweekly_brl d15,
          p.researched_monthly_brl d30, p.researched_at::date,
          round((st_distance(p.geog, d.geog) / 1000)::numeric, 1) km
   from public.prospect_location p
   join public.destination d on d.id = p.destination_id
   where d.slug = 'aeroporto-de-confins' and p.is_published
   order by km;

   select public.destination_price_index(array[1, 7, 15, 30], 'aeroporto-de-confins');
   ```

3. **Conferir o oficial no site do BH Airport**: diária do E3 e dos Premium, e o preço da semana com
   reserva de 72 horas. Os R$ 60,00 e os R$ 189,00 são de 07/10.
4. **Trocar na nota:** título, linha fina, os três pares de valores do terceiro parágrafo, a tabela,
   a data da fonte ("consultada em ...") e a frase do porta-voz, se o número mudar.
5. **Passar a nota pela skill `revisar-texto`** depois da troca, e procurar travessão.
6. **Enviar** (seção 3) e registrar na atividade.

## 5. Canais de pauta dos veículos

Levantados em 09/10/2026, só em páginas dos próprios veículos (contato, expediente, fale conosco).
Confira de novo antes de enviar: número de WhatsApp de redação muda.

| Veículo | Canal recomendado | Alternativa | Fonte |
| --- | --- | --- | --- |
| Rádio Itatiaia | e-mail jornalismo@itatiaia.com.br (rádio, bom para entrevista) | web@itatiaia.com.br (portal); (31) 99996-7074, "telefone para denúncias e pautas" | itatiaia.com.br/contato |
| O Tempo | WhatsApp do leitor (31) 99827-4455, editoria Cidades | fixo (31) 2101-3000 | otempo.com.br, matéria "Veja como enviar informações..." (de 2017; o número pode ter mudado) |
| Estado de Minas | WhatsApp da redação (31) 98792-1480 | fale.conosco@em.com.br | em.com.br/fale-conosco |
| BHAZ | e-mail redacao@bhaz.com.br ("sugestões de pautas"), editoria Turismo | WhatsApp (31) 99533-4818 (expediente de 24/08/2026) | bhaz.com.br/fale-conosco e /expediente |
| Hoje em Dia | telefone da redação (31) 3253-2226 ou 3253-2229, para pedir o e-mail de pauta | e-mail da editora-executiva no expediente, só se o telefone não resolver | hojeemdia.com.br, expediente |
| Portal Impactto (Lagoa Santa e Vetor Norte) | e-mail jornalismo@grupoimpactto.com.br | WhatsApp da redação (31) 99191-0402 | portalimpactto.com.br/contato |
| Por Dentro de Tudo (Matozinhos e Vetor Norte) | e-mail contato@pordentrodetudo.com.br | WhatsApp (31) 98794-6164 ou o formulário de /contato | pordentrodetudo.com.br/contato |

Lacunas: O Tempo e Hoje em Dia não publicam e-mail de pauta, e nenhum dos três grandes publica
e-mail de editoria. Um atalho é achar o repórter de Cidades ou Economia que assinou matéria recente
sobre o aeroporto e escrever direto para ele.

**Como a pauta do Bandeira chegou lá.** A notícia da abertura do Bandeira Park saiu em quatro
veículos ao mesmo tempo, e uma assessoria (B3M) divulgou o resultado no Instagram citando o Por Dentro
de Tudo e o Impactto News. Ou seja: foi release enviado por assessoria, e esses portais regionais
publicam release pronto. É o caminho mais provável de a nota sair. O Por Dentro de Tudo publicou a
matéria do Bandeira em 08/09/2026.
