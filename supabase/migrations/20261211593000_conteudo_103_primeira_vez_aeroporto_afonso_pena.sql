-- Conteúdo 103 (pauta 15 de docs/specs/dados/analise-concorrentes-conteudo-2026-11.md), 4 de 5: o guia de 2024
-- "Aeroporto Afonso Pena: Confira o guia completo para sua viagem!" vira "Primeira vez no aeroporto Afonso Pena" e
-- passa da categoria dicas-de-viagem para guias. Atualização, não post novo: o slug é contrato de URL e não muda.
--
-- Fontes: companhias, endereço, linhas de ônibus, táxi, locadoras e o oficial (4.032 vagas, Indigo) pelas páginas
-- da Motiva em 10/12/2026; E32 (horário, intervalo, tarifa e integração) pela AMEP; tarifa do oficial por área
-- coletada na página do operador em 27/08/2026, já citada no post de preço de Curitiba; parceiros do
-- destination_price_index em 10/12/2026, tabela de 01/12/2026; antecedência pela central de ajuda da LATAM.
-- Imagens novas no Higgsfield, placa verde desfocada. Nada de promessa de transação (ADR-009).
--
-- Trava de md5: só troca o corpo se ele ainda for o de antes (c386e3e4ff308ac9894dc4340921a0ef) ou já for o novo (7454107eff510f0add622863e3f218fc).

do $$
declare cur text;
begin
  select md5(body_md) into cur from public.blog_post where slug = 'aeroporto-afonso-pena-confira-o-guia-completo-para-sua-viagem';
  if cur is not null and cur not in ('c386e3e4ff308ac9894dc4340921a0ef', '7454107eff510f0add622863e3f218fc') then
    raise exception 'corpo de aeroporto-afonso-pena-confira-o-guia-completo-para-sua-viagem mudou desde a leitura (md5 %)', cur;
  end if;
end $$;

update public.blog_post set
  title = 'Primeira vez no aeroporto Afonso Pena: companhias, ônibus E32 e onde deixar o carro em Curitiba',
  excerpt = 'Primeira vez no aeroporto Afonso Pena: as companhias do terminal, o ônibus E32 e a linha 515, táxi e aplicativo, o oficial da Indigo por área e os pátios parceiros com van de 5 minutos.',
  body_md = $corpo$Na primeira vez no aeroporto Afonso Pena, a primeira surpresa é a cidade do endereço. O aeroporto de Curitiba fica em São José dos Pinhais, na Avenida Rocha Pombo, a 18 km do centro da capital. Por outro lado, ele tem um terminal de passageiros só, com os balcões das companhias no saguão do piso 1. Pela concessionária Motiva, consultada em 10 de dezembro de 2026, operam ali Azul, GOL e LATAM nos voos nacionais. No internacional, a lista traz a Aerolíneas Argentinas.

Este guia segue a primeira viagem por Curitiba na ordem em que ela acontece. Primeiro, onde o aeroporto fica e como ele funciona. Depois, com quanta antecedência chegar, como ir de ônibus, táxi ou aplicativo e como ir de carro. Por fim, onde deixar o carro, quanto custa e o que fazer na volta. O transporte vem da concessionária e da AMEP, a agência metropolitana do Paraná. Já os preços vêm do motor de reservas da Movepark e do operador oficial, sempre com data.

![pessoa tirando a mala do porta-malas sob a marquise de concreto do aeroporto Afonso Pena numa manhã de neblina](/images/blog/aeroporto-afonso-pena-confira-o-guia-completo-para-sua-viagem/aeroporto-afonso-pena-embarque-com-neblina.webp)

## Onde fica o aeroporto Afonso Pena e qual é o endereço?

O aeroporto Afonso Pena fica na Avenida Rocha Pombo, s/n, no bairro Águas Belas, em São José dos Pinhais, na região metropolitana de Curitiba. O nome oficial é Aeroporto Internacional Afonso Pena, e o código no bilhete é CWB. Ou seja, ele está a 18 km do centro de Curitiba, segundo a concessionária.

Quem chega pela primeira vez costuma procurar "aeroporto de Curitiba" no mapa, e tudo bem: o resultado é o mesmo Afonso Pena. O que confunde é o município. As placas, o táxi e algumas notas fiscais falam em São José dos Pinhais, e não em Curitiba. Por isso, não estranhe o nome da cidade no recibo.

Quanto à gestão, o aeroporto é administrado pela Motiva, antiga CCR Aeroportos. É o nome que aparece no site oficial, no painel de voos e no atendimento, que funciona 24 horas pelo telefone 0800-727-4720.

## Quais companhias aéreas operam no aeroporto Afonso Pena?

Quatro companhias aparecem na página da Motiva, consultada em 10 de dezembro de 2026. Todas têm loja no saguão de passageiros, no piso 1.

| Companhia | Tipo de voo | Onde fica |
| --- | --- | --- |
| Azul | nacional | saguão de passageiros, piso 1 |
| GOL | nacional | saguão de passageiros, piso 1 |
| LATAM | nacional | saguão de passageiros, piso 1 |
| Aerolíneas Argentinas | internacional | saguão de passageiros, piso 1 |

Na prática, quase todo voo da primeira vez no aeroporto Afonso Pena é nacional, da Azul, da GOL ou da LATAM. Já o voo internacional regular listado pela concessionária é o da Aerolíneas Argentinas. Assim, quem vai para outro país costuma fazer conexão em Guarulhos, em Viracopos ou no próprio destino da Aerolíneas.

### Dá para errar de terminal em Curitiba?

Não. O aeroporto Afonso Pena tem um terminal de passageiros, com check-in, embarque e desembarque no mesmo prédio. Portanto, a escolha da companhia não muda a porta de entrada, e todos os estacionamentos levam ao mesmo terminal.

### A neblina de Curitiba atrasa voo?

Às vezes, sim. Nas manhãs frias, principalmente no inverno, a neblina pode atrasar pousos e decolagens em Curitiba. Para a primeira viagem, a consequência é prática: confira o status do voo no aplicativo da companhia antes de sair de casa. Além disso, se o voo de volta for cedo, deixe combinado com o estacionamento o que acontece se ele atrasar.

## Onde a primeira viagem por Curitiba costuma dar errado?

A primeira vez no aeroporto Afonso Pena costuma tropeçar em seis pontos, e nenhum deles é o terminal:

1. **A cidade no GPS.** O aeroporto fica em São José dos Pinhais. Quem digita um endereço genérico de Curitiba pode cair longe da Rocha Pombo.
2. **A neblina da manhã.** Em dia frio, o primeiro voo pode atrasar. Confira o status ao acordar, e não só na véspera.
3. **O último ônibus.** O E32 sai às 23h20 pela última vez. Um desembarque depois disso pede táxi, aplicativo ou carro.
4. **A viagem curta no pátio parceiro.** Os dois parceiros cobram no mínimo três diárias. Para uma noite só, o oficial costuma sair mais barato.
5. **A Área C lotada.** O piso mais barato do oficial é o mais disputado, e em alta temporada o valor na tela sobe.
6. **A frequência da van.** Só uma das duas fichas parceiras declara de quanto em quanto tempo a van sai. Pergunte na reserva.

Na primeira vez no aeroporto Afonso Pena, resolver esses seis pontos em casa vale mais do que chegar cedo demais. A maioria deles leva cinco minutos de conferência no celular, e evita a corrida no saguão com a mala na mão.

## Com quanta antecedência chegar na primeira vez no aeroporto Afonso Pena?

Quem define o horário é a companhia aérea, e a regra geral é de duas horas no voo nacional e três no internacional. A LATAM, por exemplo, usa esses números na [central de ajuda sobre antecedência de chegada ao aeroporto](https://www.latamairlines.com/us/pt/central-ajuda/perguntas/check-in/embarque/antecedencia-chegada-aeroporto). Na primeira vez no aeroporto Afonso Pena, use essa régua e depois some o trajeto.

| Situação | Chegue ao terminal |
| --- | --- |
| Voo nacional, só mala de mão e check-in no app | 1h30 antes |
| Voo nacional com mala para despachar | 2h antes |
| Voo internacional | 3h antes |
| Primeiro voo da manhã, com neblina prevista | 2h antes, e confira o status ao acordar |

O trajeto do centro de Curitiba até o aeroporto passa pelas avenidas de saída para São José dos Pinhais. Fora do pico, o percurso é curto. Por outro lado, no pico da manhã e do fim da tarde, some ao menos 20 minutos de folga ao tempo que o mapa mostra.

## Como chegar ao aeroporto Afonso Pena sem carro?

Na primeira vez no aeroporto Afonso Pena sem carro, você tem três caminhos: ônibus, táxi e aplicativo. Os dados abaixo vêm da página da Motiva e da AMEP, consultadas em 10 de dezembro de 2026.

| Opção | Trajeto e horário | Custo | Para quem serve |
| --- | --- | --- | --- |
| Ônibus E32 | Aeroporto até o Terminal Boqueirão, das 5h40 às 23h20, a cada 20 minutos | R$ 6,00 no cartão URBS ou em dinheiro, R$ 6,13 no cartão de crédito ou débito | quem segue para outros bairros pela integração |
| Ônibus 515 | Aeroporto até o Terminal Central | consulte a operadora | quem vai ao centro |
| Táxi | ponto na área externa, perto do estacionamento, 24 horas | taxímetro | quem tem bagagem grande |
| Aplicativo | a qualquer hora | varia com a demanda | quem sai de bairro longe dos terminais |

As duas linhas de ônibus são operadas pela Auto Viação São José dos Pinhais, segundo a concessionária. Já o valor da tarifa do E32 é o que a AMEP informa para quem começa a viagem numa linha de Curitiba operada pela URBS.

### Como funciona o ônibus E32 até o aeroporto de Curitiba?

O E32 liga o aeroporto ao Terminal Boqueirão, em Curitiba. A linha opera das 5h40 às 23h20, com intervalos de 20 minutos, segundo a [AMEP, na página sobre o ônibus do aeroporto de Curitiba](https://www.amep.pr.gov.br/Pagina/Como-ir-de-onibus-do-aeroporto-de-Curitiba-ate-o-centro). No Terminal Boqueirão, a integração é física. Ou seja, você troca de ônibus sem pagar nova tarifa e segue para qualquer linha que passa ali.

No sentido contrário, você chega ao Terminal Boqueirão por uma linha da cidade e pega o E32 até o aeroporto. Como o último ônibus sai às 23h20, quem desembarca tarde da noite precisa de táxi ou aplicativo.

### Onde pegar táxi em Curitiba?

O táxi do aeroporto é regulado pela Prefeitura de São José dos Pinhais, e o ponto fica na área externa, perto do estacionamento. Ele funciona 24 horas, pela página da concessionária. Já as locadoras Localiza, Unidas e Movida ficam no térreo do terminal de passageiros, com horário de atendimento até 1h da manhã.

## Como chegar de carro ao aeroporto Afonso Pena na primeira vez?

De carro, na primeira vez no aeroporto Afonso Pena, o destino no GPS é a Avenida Rocha Pombo, em São José dos Pinhais. Quem sai do centro de Curitiba segue pelas avenidas de saída para São José dos Pinhais até a Rocha Pombo. Na chegada, a via de acesso separa embarque, desembarque e estacionamento.

Para quem só vai deixar alguém, o meio-fio do embarque resolve sem entrar em área tarifada. O carro para, o passageiro desce com a mala e o motorista segue. Se o carro vai ficar durante a viagem, vá direto ao estacionamento escolhido, e não à porta.

Os pátios parceiros ficam fora do complexo, a poucos minutos de carro. Por isso, digite no GPS o endereço exato do pátio, e não o do aeroporto. Assim, você evita entrar na via do terminal e ter de fazer o retorno.

## Onde deixar o carro na primeira vez no aeroporto Afonso Pena?

Na primeira vez no aeroporto Afonso Pena, você tem dois tipos de lugar para o carro. Um é o estacionamento oficial, dentro do complexo, com acesso a pé ao terminal. O outro é um pátio parceiro no entorno, com van até o embarque. A escolha depende de quantos dias o carro vai ficar e de quanta cobertura você quer.

### Quanto custa o estacionamento oficial do aeroporto Afonso Pena?

O estacionamento oficial do aeroporto Afonso Pena é administrado pela Indigo e tem acesso direto ao terminal de embarque. Segundo a concessionária, são 4.032 vagas, com funcionamento 24 horas, e a reserva antecipada é feita online. A tarifa não passa pelo motor da Movepark. Por isso, ela foi coletada à mão na página do operador, em 27 de agosto de 2026.

| Área do oficial | Diária em 27/08/2026 |
| --- | --- |
| Área A, edifício garagem | R$ 43,15 |
| Área B, pátio | R$ 28,63 |
| Área C, pátio | a partir de R$ 15,90 |

A tarifa do oficial se ajusta à demanda, então os valores acima são piso de vitrine. Em alta temporada, a Área C, a mais barata, é a mais disputada, e o preço na tela pode subir. Assim, confira o valor na página do operador perto da viagem.

Uma conta rápida ajuda na primeira viagem. Aplicando a diária da coleta de 27 de agosto de 2026 a sete dias, a Área A soma R$ 302,05, e a Área C, R$ 111,30, se o piso se mantiver. Na mesma semana, a vaga coberta do Abbapark sai por R$ 188,30, pela tabela de 1º de dezembro de 2026. Ou seja, contra o edifício garagem, o parceiro coberto economiza mais de R$ 110,00.

### Quanto custa um pátio parceiro no aeroporto Afonso Pena?

A Movepark tem duas unidades parceiras em Curitiba, as duas abertas 24 horas e com van de 5 minutos até o terminal. Os valores abaixo saem do motor de reservas da Movepark, consultado em 10 de dezembro de 2026. A tabela dos dois parceiros é de 1º de dezembro de 2026.

| Parceiro e vaga | Distância do terminal | 7 diárias | 15 diárias | 30 diárias |
| --- | --- | --- | --- | --- |
| [Abbapark](/estacionamentos/aeroporto-curitiba/abbapark), descoberta | 2,6 km | R$ 132,30 | R$ 268,50 | R$ 537,00 |
| [Abbapark](/estacionamentos/aeroporto-curitiba/abbapark), coberta | 2,6 km | R$ 188,30 | R$ 388,50 | R$ 777,00 |
| [Nationpark](/estacionamentos/aeroporto-curitiba/nationpark), descoberta | 1,4 km | R$ 153,30 | R$ 313,50 | R$ 627,00 |
| [Nationpark](/estacionamentos/aeroporto-curitiba/nationpark), coberta | 1,4 km | R$ 209,30 | R$ 433,50 | R$ 867,00 |

Os dois parceiros cobram no mínimo três diárias no motor de reservas, em todos os tipos de vaga. O menor total possível é de R$ 59,70, por três diárias na vaga descoberta do Abbapark. Os dois também têm vaga premium, um degrau acima da coberta, e a ficha de cada um mostra o valor do seu período.

O Nationpark fica na Avenida Rocha Pombo, 2853, a 1,4 km do terminal, com van de 5 minutos a cada 15. Já o Abbapark fica na Rua Norberto de Brito, 574, no centro de São José dos Pinhais, a 2,6 km. A ficha dele declara o mesmo traslado de 5 minutos, mas não declara de quanto em quanto tempo a van sai.

### Oficial ou pátio parceiro: qual escolher na primeira vez?

A resposta depende do tipo de vaga e da duração. Para uma ou duas noites, o oficial costuma ganhar, porque o parceiro cobra três diárias de qualquer jeito. De três a sete dias, a Área C do oficial ganha na vaga aberta, se estiver no piso anunciado. Por outro lado, o parceiro ganha quando você quer vaga coberta. Acima de quinze dias, o parceiro coberto fica bem abaixo do edifício garagem.

| Duração da viagem | Melhor caminho na primeira vez |
| --- | --- |
| Algumas horas ou uma noite | oficial, a pé do terminal |
| 3 a 7 dias, vaga aberta | Área C do oficial, se houver vaga no piso |
| 3 a 7 dias, vaga coberta | pátio parceiro coberto |
| 15 dias ou mais | pátio parceiro, coberto ou descoberto |

A comparação completa, área por área, está no post sobre [o preço do estacionamento no aeroporto Afonso Pena](/blog/preco-estacionamento-aeroporto-afonso-pena-curitiba-saiba-tudo-aqui/).

## Como funciona a van do estacionamento no aeroporto Afonso Pena?

Na prática, a van é o que liga o pátio parceiro ao terminal. Primeiro, na ida, você deixa o carro e a equipe confere a chave. Depois, a van leva você e a mala até a porta do embarque, em 5 minutos, pela ficha das duas unidades. Na volta, você avisa o pátio quando pousa, e a van busca você no ponto combinado.

Somando a espera e o trajeto, reserve cerca de 20 minutos entre entrar no pátio e estar no terminal. Esse bloco entra antes do prazo de check-in da companhia, e não depois. O post sobre [o estacionamento mais próximo do aeroporto Afonso Pena](/blog/conheca-o-estacionamento-mais-proximo-do-aeroporto-afonso-pena-em-2024/) compara os dois pátios pela distância e pela frequência da van.

## O que fazer no desembarque do aeroporto Afonso Pena na volta?

Na volta da primeira vez no aeroporto Afonso Pena, o desembarque fica no mesmo terminal. A sequência é simples:

1. **Pegue a mala na esteira do painel.** O número da esteira aparece também no aplicativo da companhia.
2. **Avise o pátio que pousou.** Cada pátio tem o próprio canal, então salve o contato antes de viajar.
3. **Vá ao ponto de encontro da van.** A unidade informa o lugar na mensagem de confirmação.
4. **No oficial, pague antes de voltar ao carro.** O pagamento é feito na saída, conforme a reserva ou o tempo usado.

### E se o voo de volta atrasar em Curitiba?

As duas unidades parceiras do aeroporto Afonso Pena abrem 24 horas. Então, o atraso não deixa o carro preso do lado de fora. A ficha de cada uma declara tolerância de 60 minutos. Ou seja, passar desse prazo pode gerar cobrança extra, conforme a política da unidade. Para contar a diária nesse caso, veja [o que fazer quando o voo atrasa e o carro está no estacionamento](/blog/voo-atrasou-estacionamento-aeroporto/).

## É seguro deixar o carro num pátio em Curitiba?

A segurança depende do que o pátio declara e do comprovante que você guarda. Nas duas unidades parceiras, a lista de segurança da ficha é a mesma. Por isso, o que muda entre elas é a distância e o preço, e não a proteção declarada. O guia sobre [se é seguro deixar o carro no aeroporto Afonso Pena](/blog/e-seguro-deixar-o-carro-no-aeroporto-afonso-pena/) mostra o que perguntar ao pátio e o que diz a lei.

Na entrada, guarde o comprovante com placa, data e hora. Além disso, fotografe o carro dos quatro lados antes de entregar a chave. Assim, se aparecer um risco na volta, você tem como mostrar o estado do carro na chegada.

## Checklist da primeira vez no aeroporto Afonso Pena

Antes de sair de casa para a primeira vez no aeroporto Afonso Pena, passe por esta lista:

- Confira o status do voo no aplicativo da companhia, principalmente em manhã de neblina.
- Faça o check-in pelo aplicativo, se a companhia permitir.
- Se vai de ônibus, confirme que o E32 ainda está rodando no seu horário.
- Escolha onde deixar o carro antes de sair, e não na porta do aeroporto.
- Para uma noite só, compare com o oficial, porque o parceiro cobra três diárias.
- Salve o contato do pátio para chamar a van na volta.
- Fotografe o carro antes de entregar a chave.
- Em voo internacional, leve o documento exigido pelo destino.

## Perguntas frequentes sobre a primeira vez no aeroporto Afonso Pena

### O aeroporto Afonso Pena fica em Curitiba?

O aeroporto Afonso Pena fica em São José dos Pinhais, na região metropolitana de Curitiba, na Avenida Rocha Pombo, a 18 km do centro da capital. É o aeroporto de Curitiba, com o código CWB. Por isso, placas, táxi e recibos podem citar São José dos Pinhais, e não Curitiba.

### Quantos terminais tem o aeroporto de Curitiba?

O aeroporto Afonso Pena tem um terminal de passageiros, com check-in, embarque e desembarque no mesmo prédio. As lojas das companhias ficam no saguão, no piso 1. Assim, não existe risco de ir ao terminal errado, e todos os estacionamentos, oficiais ou parceiros, levam ao mesmo terminal.

### Qual ônibus vai do aeroporto Afonso Pena para o centro de Curitiba?

Duas linhas atendem o aeroporto, segundo a concessionária: a 515, até o Terminal Central, e a E32, até o Terminal Boqueirão. Pela AMEP, a E32 roda das 5h40 às 23h20, a cada 20 minutos. No Boqueirão, a integração deixa você trocar de ônibus sem pagar nova tarifa.

### Quanto custa estacionar na primeira vez no aeroporto Afonso Pena?

No oficial, a diária ia de R$ 15,90 na Área C a R$ 43,15 no edifício garagem, na coleta de 27 de agosto de 2026. Nos parceiros, uma semana parte de R$ 132,30 na vaga descoberta do Abbapark, pela tabela de 1º de dezembro de 2026, com mínimo de três diárias.

### Dá para ir a pé do pátio parceiro ao terminal de Curitiba?

Não vale a pena. O pátio parceiro mais próximo, o Nationpark, está a 1,4 km do terminal em linha reta, e a pé o caminho é maior. Além disso, o trajeto passa por via de acesso ao aeroporto, com fluxo de carros. Por isso, a van de 5 minutos é o caminho padrão.

### O estacionamento do aeroporto Afonso Pena funciona de madrugada?

Funciona. O oficial abre 24 horas, todos os dias, segundo a concessionária. Entre os parceiros, Abbapark e Nationpark também abrem 24 horas, pela ficha de cada unidade. Assim, um voo que pousa de madrugada não deixa o carro preso, desde que você avise o pátio para a van buscar.

## Reserve o estacionamento da primeira viagem por Curitiba

Para fechar a primeira vez no aeroporto Afonso Pena sem surpresa, abra o [guia de estacionamentos do aeroporto de Curitiba](/estacionamentos/aeroporto-curitiba). Lá aparecem o Abbapark e o Nationpark, com distância e tipo de vaga. O preço é o que o sistema cobra de verdade. Se a viagem for por São Paulo, veja o [guia da primeira vez no aeroporto de Guarulhos](/blog/guia-completo-sobre-o-aeroporto-de-guarulhos/) ou o [guia da primeira vez no aeroporto de Congonhas](/blog/aeroporto-de-congonhas-informacoes-completas/).
$corpo$,
  cover_image_url = '/images/blog/aeroporto-afonso-pena-confira-o-guia-completo-para-sua-viagem/primeira-vez-no-aeroporto-afonso-pena.webp',
  meta_title = 'Primeira vez no aeroporto Afonso Pena: o guia do CWB',
  meta_description = 'Primeira vez no aeroporto Afonso Pena: companhias e ônibus para Curitiba. A partir de R$ 132,30 em 7 diárias em dezembro de 2026. Compare e reserve na Movepark.',
  category_id = (select id from public.blog_category where slug = 'guias')
where slug = 'aeroporto-afonso-pena-confira-o-guia-completo-para-sua-viagem';

insert into public.blog_post_tag (post_id, tag_id)
select p.id, t.id
  from public.blog_post p
  join public.blog_tag t on t.slug in ('estrutura', 'traslado')
 where p.slug = 'aeroporto-afonso-pena-confira-o-guia-completo-para-sua-viagem'
on conflict do nothing;
