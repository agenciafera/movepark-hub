-- Conteúdo 56 (ataque-cnf-bepark.md §4): a pauta de imprensa das férias de fim de ano em Confins vira
-- conteúdo do próprio blog. A Movepark não tem assessoria de imprensa (Diego, 30/11/2026), então a nota
-- de docs/imprensa/2026-11-ferias-confins.md não foi enviada a veículo nenhum e passa a morar na dona de
-- preço de Confins, que já disputa essa intenção. Post novo sobre "quanto custa deixar o carro em
-- Confins nas férias" canibalizaria a dona (portão da skill blogpost-seo-geo, caso "post vivo na mesma
-- intenção").
--
-- O que entra no post preco-do-estacionamento-no-aeroporto-de-confins:
--   1. Seção nova "Férias de dezembro e janeiro", com 7, 15 e 30 diárias. Lotes: preço pesquisado
--      reconferido em 27/11/2026 (migration 20261208200500, sem mudança de valor desde outubro).
--      Oficial: página do BH Airport conferida em 30/11/2026 (E3 R$ 60,00 a diária; Econômico,
--      7 diárias a partir de R$ 189,00 com reserva 72 h antes). BePark: motor de reservas, 30/11/2026.
--   2. A data da reconferência no bloco de números do topo e na FAQ de alta temporada.
--   3. Correção de ADR-009: o post ainda dizia que a reserva da BePark fecha na Movepark. A BePark
--      voltou a checkout_mode = 'external' em 19/10/2026 (ver 20261201190000, que corrigiu outros três
--      posts e deixou este de fora).
--
-- O gancho da proteção de voo atrasado (Conteúdo 50) fica fora: ele dependia da venda pela Movepark,
-- que não está de pé. O desconto Azul entra como condição da BePark, com link para o post dele.
--
-- Trava: cada trecho antigo precisa estar no texto, senão aborta. Se o post já tem a seção nova
-- (reaplicação), é pulado. Sem o acervo (db reset do CI), não faz nada.

do $c56$
declare
  corpo text;
  par text[];
  i int;
  trocas text[] := array[
    -- 1. bloco de números do topo
    $a$Unidade parceira da Movepark: **BePark**, R$ 45,00 a diária na vaga coberta (motor de reservas, 06/10/2026).$a$,
    $b$Unidade parceira da Movepark: **BePark**, R$ 45,00 a diária na vaga coberta (motor de reservas, 06/10/2026). Os valores dos lotes foram reconferidos em 27/11/2026 e não mudaram, e a tabela do BH Airport, em 30/11/2026.$b$,

    -- 2. seção de férias, antes da comparação com aplicativo
    $a$## Sai mais barato ir de aplicativo do que deixar o carro em Confins?$a$,
    $b$## Férias de dezembro e janeiro: quanto custa deixar o carro em Confins por 7, 15 e 30 dias?

Nas férias de fim de ano, deixar o carro 30 dias perto do aeroporto de Confins custa de R$ 300,00 a R$ 1.800,00. O menor valor é o do Auto Park Brasil, na vaga descoberta, a 3,1 km do terminal. O maior é o do pátio Econômico 3 do BH Airport, pago no balcão a R$ 60,00 por dia. Em um mês, a diferença chega a R$ 1.500,00.

Os lotes da região foram reconferidos em 27 de novembro de 2026, na tabela publicada por cada operador, e nenhum mudou desde a leitura de outubro. A tabela do BH Airport foi conferida em 30 de novembro de 2026, e a da BePark sai do motor de reservas da Movepark no mesmo dia.

| Opção | Distância do terminal | 7 diárias | 15 diárias | 30 diárias |
|---|---|---|---|---|
| Oficial BH Airport, Econômico 3, balcão | 280 metros a pé | R$ 420,00 | R$ 900,00 | R$ 1.800,00 |
| Oficial BH Airport, Econômico, reserva 72 horas antes | 280 metros a pé | a partir de R$ 189,00 | não publica | não publica |
| Auto Park Brasil, descoberta | 3,1 km | R$ 126,00 | não publica | R$ 300,00 |
| Central Park, descoberta | 3,0 km | R$ 140,00 | R$ 300,00 | R$ 320,00 |
| Bandeira Park, descoberta | 9,8 km | R$ 125,93 | R$ 233,85 | R$ 323,70 |
| Multipark, coberta | 9,1 km | R$ 169,30 | R$ 248,50 | R$ 397,00 |
| BePark, coberta | 7,6 km | R$ 200,00 | R$ 400,00 | R$ 400,00 |
| AeroPark Confins, descoberta | 3,1 km | R$ 140,00 | R$ 300,00 | R$ 600,00 |

Fonte: tabela publicada por cada operador, consultada em 27/11/2026, e página de estacionamento do BH Airport, consultada em 30/11/2026. Bandeira Park: sistema de reserva do operador, sem cupom, com valores que o próprio sistema chama de "tarifas de abertura, sujeitas a ajuste". BePark: motor de reservas da Movepark, 30/11/2026. O Park Confins, o Space Park, o Estacionamento Pátio e o Premium Park publicam só até 7 diárias e ficam fora desta conta. O Estapar divulga só a diária mínima.

### Quanto a diferença cresce com os dias?

Quanto mais longa a viagem, mais pesa a escolha. Em 7 diárias, o menor valor particular é R$ 125,93, no Bandeira Park, contra R$ 420,00 no balcão do Econômico 3: R$ 294,07 a menos. Em 15 diárias, são R$ 233,85 contra R$ 900,00, e a diferença passa de R$ 660,00. Em 30, R$ 300,00 contra R$ 1.800,00.

A ordem também muda. Em 15 diárias, o Bandeira Park lidera, porque cobra R$ 15,59 por dia nessa faixa. Em 30, o Auto Park Brasil volta ao topo com o pacote mensal, seguido de perto pelo Central Park, que congela o mês em R$ 320,00. Já o AeroPark Confins cobra R$ 20,00 por dia sem teto e chega a R$ 600,00, o dobro do mais barato na mesma vaga descoberta.

### Reservar antes muda a conta no oficial

O BH Airport vende 7 diárias no pátio Econômico a partir de R$ 189,00 para quem reserva com 72 horas de antecedência, menos da metade dos R$ 420,00 do balcão. A condição está na página de estacionamento do aeroporto, conferida em 30 de novembro de 2026. Para 15 e 30 diárias, a página não publica o valor da reserva, e quem vai ficar o mês precisa simular as próprias datas no site de vendas on-line do aeroporto.

### O que pesa nas férias além do preço

Dezembro e janeiro são meses de chuva forte em Minas Gerais, e o carro fica parado semanas. Por isso a cobertura conta mais nas férias do que num fim de semana. Em 30 diárias na vaga coberta, o Auto Park Brasil faz R$ 350,00, o Central Park, R$ 384,00, o Bandeira Park, R$ 388,50, o Multipark, R$ 397,00, e a BePark, R$ 400,00.

Nos lotes particulares, o traslado de van até o terminal está incluído, e a frequência muda de pátio para pátio. A BePark declara van a cada 20 minutos, e o Bandeira Park, a cada 30. Para quem volta de madrugada ou com criança, vale perguntar de quanto em quanto tempo a van sai e se o pátio funciona 24 horas.

Quem voa Azul tem mais uma conta a fazer. A BePark dá de 10% a 40% de desconto para cliente Azul Fidelidade, conforme a categoria, em qualquer período, regra confirmada pela BePark em 9 de outubro de 2026. Com 10%, os 30 dias na coberta saem por R$ 360,00. A conta de cada categoria está no post do [desconto Azul no estacionamento de Confins](/blog/desconto-azul-no-estacionamento-de-confins/).

## Sai mais barato ir de aplicativo do que deixar o carro em Confins?$b$,

    -- 3. ADR-009: a reserva da BePark não fecha mais na Movepark
    $a$No BePark, o valor sai do motor de reservas, e desde 6 de outubro de 2026 a reserva fecha na própria Movepark. O número da [página do BePark em Confins](/estacionamentos/aeroporto-confins/bepark) é o mesmo que aparece no fechamento.$a$,
    $b$No BePark, o valor sai do motor de reservas da Movepark, que espelha a tabela do sistema da própria BePark, onde a reserva fecha e o pagamento acontece. A [página do BePark em Confins](/estacionamentos/aeroporto-confins/bepark) mostra o total por duração antes de você seguir para a reserva.$b$,

    $a$Na página de cada unidade que aceita reserva online, onde o valor exibido é o valor cobrado no fechamento. É o caso do BePark, cuja tarifa sai do motor de reservas da Movepark.$a$,
    $b$Na página de cada unidade que aceita reserva online. É o caso do BePark, cuja tabela o motor de reservas da Movepark espelha do sistema onde a reserva fecha.$b$,

    -- 4. FAQ de alta temporada
    $a$O valor que você vê hoje pode não ser o de dezembro, então confira a tarifa na data da viagem.$a$,
    $b$Na leitura de 27 de novembro de 2026, às vésperas das férias, nenhum pátio da região tinha mudado a tabela. Mesmo assim, o valor que você vê hoje pode não ser o de janeiro, então confira a tarifa na data da viagem.$b$
  ];
begin
  select body_md into corpo
  from public.blog_post
  where slug = 'preco-do-estacionamento-no-aeroporto-de-confins' and deleted_at is null;

  if corpo is null then
    raise notice 'Conteúdo 56: post de preço de Confins ausente (acervo fora do banco), nada a fazer';
    return;
  end if;

  if position('## Férias de dezembro e janeiro: quanto custa deixar o carro em Confins' in corpo) > 0 then
    raise notice 'Conteúdo 56: seção de férias já está no post, pulando';
    return;
  end if;

  for i in 1 .. array_length(trocas, 1) / 2 loop
    par := array[trocas[2 * i - 1], trocas[2 * i]];
    if position(par[1] in corpo) = 0 then
      raise exception 'Conteúdo 56: trecho % não encontrado no post de preço de Confins: %', i, left(par[1], 80);
    end if;
    corpo := replace(corpo, par[1], par[2]);
  end loop;

  update public.blog_post
  set body_md = corpo
  where slug = 'preco-do-estacionamento-no-aeroporto-de-confins' and deleted_at is null;
end
$c56$;
