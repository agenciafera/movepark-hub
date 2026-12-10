-- Conteúdo 103 (pauta 15 de docs/specs/dados/analise-concorrentes-conteudo-2026-11.md), 3 de 5: o guia de 2024
-- "Guia Completo: Descubra o melhor do Aeroporto Viracopos" vira "Primeira vez no aeroporto de Viracopos" e passa da
-- categoria comparativos para guias. Atualização, não post novo: o slug é contrato de URL e não muda.
--
-- Fontes: companhias e transporte (linhas da Emdec, EMTU, VB Transportes/Lirabus e a grade do ônibus da Azul) pelas
-- páginas do site oficial de Viracopos em 10/12/2026; tabela oficial da Estapar conferida no site do aeroporto em
-- 21/09/2026, já citada nos posts de Viracopos; parceiros do destination_price_index em 10/12/2026 com a data da
-- tabela de cada um; antecedência pela central de ajuda da LATAM. Imagens novas no Higgsfield, placa e logo
-- desfocados. Nada de promessa de transação (ADR-009).
--
-- Trava de md5: só troca o corpo se ele ainda for o de antes (241e56bec61728f6e82d71f23c48c86d) ou já for o novo (1db7ab86cb90656a645f00f708a134b9).

do $$
declare cur text;
begin
  select md5(body_md) into cur from public.blog_post where slug = 'guia-completo-descubra-o-melhor-do-aeroporto-viracopos';
  if cur is not null and cur not in ('241e56bec61728f6e82d71f23c48c86d', '1db7ab86cb90656a645f00f708a134b9') then
    raise exception 'corpo de guia-completo-descubra-o-melhor-do-aeroporto-viracopos mudou desde a leitura (md5 %)', cur;
  end if;
end $$;

update public.blog_post set
  title = 'Primeira vez no aeroporto de Viracopos: companhias, ônibus de São Paulo e onde deixar o carro',
  excerpt = 'Primeira vez no aeroporto de Viracopos: as companhias do Terminal 1, o ônibus gratuito da Azul saindo de Congonhas, as linhas executivas e urbanas, o oficial da Estapar e os pátios parceiros com van.',
  body_md = $corpo$Na primeira vez no aeroporto de Viracopos, a primeira surpresa é a distância. O aeroporto fica em Campinas, na Rodovia Santos Dumont, a cerca de 100 km de São Paulo. Por outro lado, ele tem um terminal de passageiros só, então não existe terminal errado. Pelo site oficial, consultado em 10 de dezembro de 2026, operam ali Azul, GOL e LATAM. A Azul tem em Viracopos o seu maior centro de conexões, inclusive com voos internacionais.

Este guia segue a primeira viagem por Viracopos na ordem em que ela acontece. Primeiro, onde o aeroporto fica e como ele funciona. Depois, com quanta antecedência sair de casa, como ir de ônibus, inclusive saindo de São Paulo, e como ir de carro. Por fim, onde deixar o carro, quanto custa e o que fazer na volta. As linhas de ônibus vêm do site do aeroporto. Já os preços vêm do motor de reservas da Movepark e da tabela oficial, sempre com data.

![carro branco na estrada entre plantações a caminho do aeroporto de Viracopos, em Campinas](/images/blog/guia-completo-descubra-o-melhor-do-aeroporto-viracopos/aeroporto-de-viracopos-como-chegar-de-carro.webp)

## Onde fica o aeroporto de Viracopos e qual é o endereço?

O aeroporto de Viracopos fica na Rodovia Santos Dumont, km 66, em Campinas, no interior de São Paulo. O nome oficial é Aeroporto Internacional de Viracopos, e o código no bilhete é VCP. Ou seja, ele está a cerca de 20 km do centro de Campinas e a cerca de 100 km da capital paulista.

Quem mora em São Paulo às vezes cai em Viracopos sem perceber. Alguns buscadores de passagem agrupam Viracopos com os aeroportos da capital, e o preço baixo chama atenção. Por isso, confira o código antes de sair de casa. VCP é Viracopos, GRU é Guarulhos e CGH é Congonhas.

Quanto à gestão, a concessionária é a Aeroportos Brasil Viracopos, a ABV. O movimento de passageiros fica concentrado no Terminal 1, com 178 mil metros quadrados. Lá ficam os balcões de check-in, a inspeção de segurança, os portões e o desembarque.

## Quais companhias aéreas operam no aeroporto de Viracopos?

Três companhias aparecem na página oficial do aeroporto, consultada em 10 de dezembro de 2026.

| Companhia | Peso em Viracopos | Onde fica |
| --- | --- | --- |
| Azul | centro de conexões da companhia, com voos nacionais e internacionais | Terminal 1 |
| GOL | voos nacionais | Terminal 1 |
| LATAM | voos nacionais | Terminal 1 |

Na prática, a maior parte dos voos da primeira vez no aeroporto de Viracopos é da Azul. É ela que enche o painel de partidas ao longo do dia. Por isso, o tamanho da fila do check-in costuma acompanhar o horário dos bancos de conexão da Azul.

### Viracopos tem voo internacional?

Tem. Viracopos é um aeroporto internacional, e a Azul opera voos para fora do Brasil a partir dali. O embarque internacional fica no mesmo Terminal 1, mas tem área própria, com a Polícia Federal antes do portão. Assim, quem viaja para o exterior pela primeira vez precisa de mais folga de horário, como você vê abaixo.

### Dá para errar de terminal em Viracopos?

Não. Viracopos opera os voos de passageiros no Terminal 1, e todos os estacionamentos, oficiais ou não, entregam o passageiro nesse mesmo prédio. Portanto, a escolha do pátio muda o tempo e o preço da chegada, mas não muda para onde você vai.

## Onde a primeira vez no aeroporto de Viracopos costuma dar errado?

A primeira vez no aeroporto de Viracopos costuma tropeçar em cinco pontos, e nenhum deles é o terminal:

1. **O código do bilhete.** Quem compra pelo menor preço às vezes leva VCP achando que é GRU, e descobre na véspera que o aeroporto fica a 100 km de casa.
2. **O ônibus da Azul sem reserva.** O traslado é só para cliente da companhia com reserva confirmada. Quem voa de GOL ou LATAM usa a linha executiva do Tietê, que é paga.
3. **O último ônibus da noite.** Na volta, o último ônibus da Azul sai de Viracopos às 23h15. Um voo que atrasa depois disso pede táxi, aplicativo ou carro.
4. **A alça errada na entrada.** Embarque, desembarque e estacionamento se separam logo depois da entrada do complexo, e o retorno custa minutos.
5. **O tempo da van.** Nem todo pátio declara o tempo de trajeto. Pergunte na reserva, em vez de descobrir na calçada.

Na primeira vez no aeroporto de Viracopos, resolver esses cinco pontos em casa vale mais do que chegar cedo demais.

## Com quanta antecedência chegar na primeira vez no aeroporto de Viracopos?

Quem define o horário é a companhia aérea, e a regra geral é de duas horas no voo nacional e três no internacional. A LATAM, por exemplo, usa esses números na [central de ajuda sobre antecedência de chegada ao aeroporto](https://www.latamairlines.com/us/pt/central-ajuda/perguntas/check-in/embarque/antecedencia-chegada-aeroporto). Na primeira vez no aeroporto de Viracopos, use essa régua e depois some o trajeto.

| Situação | Chegue ao terminal |
| --- | --- |
| Voo nacional, só mala de mão e check-in no app | 1h30 antes |
| Voo nacional com mala para despachar | 2h antes |
| Voo internacional | 3h antes |
| Conexão da Azul em horário de pico | 2h antes, contando a fila de segurança |

O que mais engana é o tempo de estrada. Saindo de São Paulo, o trajeto passa pela Bandeirantes e pela Santos Dumont, e um acidente na rodovia muda tudo. Assim, some ao menos 30 minutos de folga ao tempo que o mapa mostra. Se for de ônibus, conte a viagem inteira a partir da saída do ônibus, e não da hora do voo.

## Como chegar ao aeroporto de Viracopos sem carro?

Na primeira vez no aeroporto de Viracopos sem carro, você tem quatro caminhos: o ônibus da Azul, as linhas executivas, o ônibus urbano e intermunicipal e o táxi ou aplicativo. A lista abaixo saiu da página de transporte do site oficial, consultada em 10 de dezembro de 2026.

| Opção | De onde sai | Para quem serve |
| --- | --- | --- |
| Ônibus Azul | Aeroporto de Congonhas, em São Paulo | cliente da Azul com reserva confirmada, sem custo |
| Linha executiva VB Transportes / Lirabus | Terminal Rodoviário do Tietê, em São Paulo | quem sai da capital e não voa de Azul |
| Linha executiva VB Transportes / Lirabus | Rodoviária de Sorocaba e centro de Salto | quem sai dessas cidades |
| Linha municipal 1.93 | Rodoviária de Campinas e Terminal Central | quem está em Campinas |
| EMTU 601 e 687 | Indaiatuba e Vinhedo | quem mora na região |
| Táxi e aplicativo | qualquer ponto | quem viaja com bagagem grande ou em horário sem ônibus |

Além disso, os horários das linhas municipais estão no portal da Emdec, e os da EMTU, no site da própria EMTU. Já o bilhete único de Campinas é vendido na loja da Lirabus, ao lado do portão de desembarque internacional.

### Como funciona o ônibus da Azul de Congonhas para Viracopos?

O ônibus da Azul é um traslado gratuito, só para passageiro da companhia com reserva confirmada. Ele sai do aeroporto de Congonhas, todos os dias, inclusive em feriado, e a viagem leva de 1h30 a 1h40, pela tabela publicada no site de Viracopos em 10 de dezembro de 2026.

| Sai de Congonhas | Chega a Viracopos |
| --- | --- |
| 05h00 | 06h40 |
| 08h00 | 09h40 |
| 09h30 | 11h00 |
| 12h30 | 14h10 |
| 14h00 | 15h30 |
| 17h45 | 19h25 |
| 21h00 | 22h30 |

Na volta, os ônibus saem de Viracopos às 8h30, 11h, 14h15, 18h30, 20h, 21h30 e 23h15. O último chega a Congonhas às 0h45. Como a Azul pode mudar a grade, confirme o horário na página do ônibus da companhia antes de sair. Além disso, escolha um ônibus que chegue ao aeroporto com a antecedência da tabela anterior, e não colado no voo.

### Onde pegar táxi e aplicativo em Viracopos?

O site oficial lista táxi comum, táxi executivo e transporte por aplicativo. Para achar o ponto de cada um, siga a sinalização do terminal. Para ir de Viracopos a São Paulo de aplicativo, a corrida é longa e passa por pedágio. Portanto, confira o valor no aplicativo antes de confirmar, principalmente à noite, quando a tarifa dinâmica sobe.

## Como chegar de carro ao aeroporto de Viracopos na primeira vez?

De carro, o acesso ao aeroporto de Viracopos é pela Rodovia Santos Dumont, no km 66. Quem vem de São Paulo pega a Rodovia dos Bandeirantes e depois a Santos Dumont. Já quem vem do interior costuma chegar pela Anhanguera. O trajeto tem praças de pedágio, então o custo da estrada entra na conta da viagem.

Dentro do complexo, a sinalização separa embarque, desembarque e estacionamento logo depois da entrada. Por isso, decida antes onde vai deixar o carro. Se você errar a alça, o retorno existe, mas custa alguns minutos. No GPS, digite o endereço do pátio escolhido, e não o do aeroporto, porque a entrada dos pátios costuma ficar antes do acesso ao terminal.

Para quem só vai deixar alguém, a faixa de embarque no meio-fio resolve sem entrar em área tarifada. O carro para, o passageiro desce com a mala e o motorista segue viagem.

## Onde deixar o carro na primeira vez no aeroporto de Viracopos?

Na primeira vez no aeroporto de Viracopos, você tem dois tipos de lugar para o carro. Um é o estacionamento oficial, dentro do complexo, com duas áreas da Estapar. O outro é um pátio privado no entorno, com van até o terminal. A conta entre os dois depende de quantos dias o carro vai ficar parado.

### Quanto custa o estacionamento oficial de Viracopos?

O estacionamento oficial de Viracopos é operado pela Estapar e tem duas áreas. O edifício garagem é coberto e liga ao Terminal 1 por uma passarela. Já o bolsão F é descoberto e fica mais afastado do terminal. Os valores abaixo são da tabela publicada no site do aeroporto, conferida em 21 de setembro de 2026.

| Área | 1ª hora | Diária | 7 diárias | 10 diárias |
| --- | --- | --- | --- | --- |
| Edifício garagem, coberto | R$ 25,00 | R$ 83,00 | R$ 581,00 | R$ 830,00 |
| Bolsão F, descoberto | não tem | R$ 31,00 | R$ 217,00 | R$ 310,00 |

No edifício garagem, cada hora depois da primeira soma R$ 8,00, até R$ 81,00 em oito horas. O bolsão F cobra só a diária, e as somas de 7 e 10 diárias dele são a diária multiplicada pelos dias. A tabela oficial vai até dez diárias, sem desconto por volume. Na mesma consulta, a reserva antecipada na plataforma da Estapar mostrava o bolsão F a partir de R$ 25,00, com cota limitada por dia.

### Quanto custa um pátio parceiro em Viracopos?

A Movepark tem duas unidades parceiras em Viracopos, as duas abertas 24 horas e com van até o terminal. Os valores abaixo saem do motor de reservas da Movepark, consultado em 10 de dezembro de 2026. Cada linha traz a data da tabela do parceiro.

| Parceiro | Distância do terminal | 1 diária | 7 diárias | 15 diárias | 30 diárias | Tabela de |
| --- | --- | --- | --- | --- | --- | --- |
| [Garageinn](/estacionamentos/aeroporto-viracopos/garageinn), vaga avulsa | 979 m | R$ 59,99 | R$ 321,30 | R$ 688,50 | R$ 1.377,00 | 12/11/2026 |
| [Virapark](/estacionamentos/aeroporto-viracopos/virapark), vaga coberta | 3,7 km | R$ 40,00 | R$ 209,30 | R$ 373,50 | R$ 747,00 | 03/12/2026 |

O Garageinn fica na própria Rodovia Santos Dumont, km 66, dentro da região do aeroporto. A ficha declara van de 3 minutos até o terminal, a cada 15 minutos. O Virapark fica na antiga Rodovia Santos Dumont, km 64, e a ficha declara van a cada 15 minutos, sem declarar o tempo de trajeto. Nas duas unidades, a reserva fecha no site do próprio parceiro.

O Virapark cai de preço com a duração. Pela tabela de 3 de dezembro de 2026, a diária sai por R$ 32,90 de duas a seis diárias. Depois, cai para R$ 29,90 da sétima à 14ª e para R$ 24,90 a partir da 15ª. A comparação com os pátios sem parceria está no [guia de preços do estacionamento no aeroporto de Viracopos](/blog/guia-completo-estacionamento-aeroporto-viracopos/).

### Oficial ou pátio de fora: qual escolher na primeira vez?

Para poucas horas, o edifício garagem ganha, porque você não espera van. Na diária avulsa, o bolsão F, a R$ 31,00, sai mais barato que os dois parceiros. Já a partir de uma semana, a vaga coberta do Virapark custa R$ 209,30, abaixo dos R$ 217,00 do bolsão descoberto. E acima de dez diárias o oficial nem publica tarifa.

| Duração da viagem | Melhor caminho na primeira vez |
| --- | --- |
| Algumas horas, para buscar alguém | edifício garagem, pela hora |
| 1 a 3 dias | bolsão F, ou o edifício garagem se a pressa for grande |
| 7 dias | vaga coberta do Virapark ou bolsão F, quase empatados |
| 15 dias ou mais | pátio parceiro, porque o oficial não publica tarifa |

O passo a passo de [como funciona o estacionamento do aeroporto de Viracopos](/blog/como-funciona-o-estacionamento-do-aeroporto-de-viracopos/) mostra a cancela, o ticket e o pagamento no oficial. Já o post sobre [a Estapar em Viracopos](/blog/quanto-custa-estapar-viracopos/) detalha a tabela por hora.

## Como funciona a van do estacionamento em Viracopos?

Na prática, a van é o que liga o pátio privado ao Terminal 1. Primeiro, na ida, você deixa o carro e a equipe confere a chave. Depois, a van leva você e a mala até a porta do embarque. Na volta, você avisa o pátio quando pousa, e a van busca você no desembarque, no ponto que a unidade informar.

No Garageinn, o trajeto leva 3 minutos, pela ficha da unidade, porque o pátio fica a menos de um quilômetro do terminal. No Virapark, a 3,7 km, a ficha declara a frequência da van, mas não o tempo de trajeto. Por isso, pergunte o tempo na hora da reserva e some essa conta à antecedência do voo.

## O que fazer no desembarque de Viracopos na volta?

Na volta da primeira vez no aeroporto de Viracopos, o desembarque fica no mesmo Terminal 1. A sequência é simples:

1. **Pegue a mala na esteira do painel.** No voo internacional, a Receita Federal vem antes da saída.
2. **Avise o pátio que pousou.** Assim, a van chega ao ponto de encontro na hora certa.
3. **Vá ao ponto que a unidade indicou.** Cada pátio usa o seu, então salve a mensagem com a instrução.
4. **No oficial, pague antes de voltar ao carro.** O terminal de autoatendimento fica no saguão ou no próprio estacionamento.

### E se o voo de volta atrasar em Viracopos?

As duas unidades parceiras de Viracopos abrem 24 horas, então o atraso não deixa o carro preso do lado de fora. A ficha de cada uma declara tolerância de 60 minutos. Ou seja, passar desse prazo pode gerar cobrança extra, conforme a política da unidade. Para contar a diária nesse caso, veja [o que fazer quando o voo atrasa e o carro está no estacionamento](/blog/voo-atrasou-estacionamento-aeroporto/).

## Viajar pela Azul muda alguma coisa no estacionamento?

Não muda a vaga, mas muda o horário. A Azul não opera estacionamento nem tem convênio de vaga com o aeroporto, e quem cuida do oficial é a Estapar. O que a companhia oferece é o ônibus gratuito de Congonhas, que pode substituir o carro para quem mora em São Paulo. O post sobre [estacionamento em Viracopos para quem voa de Azul](/blog/estacionamento-viracopos-azul/) faz essa conta em detalhe.

Para a primeira viagem, a pergunta certa é outra: vale mais ir de carro ou de ônibus? Para quem sai da capital e volta em horário com ônibus da Azul, o traslado sai de graça. Já quem mora em Campinas, Jundiaí ou Sorocaba costuma ganhar tempo indo de carro e deixando o veículo num pátio.

## Checklist da primeira vez no aeroporto de Viracopos

Antes de sair de casa para a primeira vez no aeroporto de Viracopos, passe por esta lista:

- Confira que o bilhete diz **VCP**, e não GRU ou CGH.
- Faça o check-in no aplicativo da companhia, se ela permitir.
- Some ao menos 30 minutos de folga ao trajeto de estrada.
- Se vai de ônibus da Azul, confirme o horário na página da companhia.
- Escolha onde deixar o carro antes de entrar no complexo.
- Para estadia longa, compare o bolsão F com a vaga coberta de parceiro.
- Salve o contato do pátio para chamar a van na volta.
- Em voo internacional, leve passaporte e o documento exigido pelo destino.

## Perguntas frequentes sobre a primeira vez no aeroporto de Viracopos

### Quantos terminais tem o aeroporto de Viracopos?

O aeroporto de Viracopos opera os voos de passageiros num terminal só, o Terminal 1, com 178 mil metros quadrados. Nacional e internacional saem do mesmo prédio, com áreas separadas. Por isso, não existe risco de ir ao terminal errado. Todos os estacionamentos, oficiais ou privados, entregam o passageiro nesse mesmo terminal.

### Viracopos fica em São Paulo?

Viracopos fica em Campinas, na Rodovia Santos Dumont, km 66, a cerca de 100 km da capital paulista. Alguns buscadores de passagem agrupam Viracopos com os aeroportos da capital. Então, confira o código VCP no bilhete antes de sair, para não ir a Guarulhos ou a Congonhas por engano.

### Tem ônibus de São Paulo para o aeroporto de Viracopos?

Tem. A Azul oferece ônibus gratuito saindo de Congonhas para clientes com reserva confirmada, com sete saídas por dia em dezembro de 2026. Além disso, a VB Transportes e a Lirabus operam linha executiva a partir do Terminal Rodoviário do Tietê. Os horários do ônibus da Azul estão no site do aeroporto e da companhia.

### Quanto custa estacionar na primeira vez no aeroporto de Viracopos?

No oficial, a diária era de R$ 83,00 no edifício garagem e R$ 31,00 no bolsão F, pela tabela de 21 de setembro de 2026. Nos pátios parceiros, a diária parte de R$ 40,00 na vaga coberta do Virapark, pela tabela de 3 de dezembro de 2026. Uma semana no Virapark sai por R$ 209,30.

### O estacionamento de Viracopos funciona de madrugada?

Funciona. As áreas oficiais operam junto com o terminal, que recebe voos ao longo do dia e da noite. Entre os parceiros, Garageinn e Virapark abrem 24 horas, pela ficha de cada unidade. Nos pátios sem parceria, a portaria e a van variam, então confirme antes de reservar se o seu voo pousa de madrugada.

### Qual é o estacionamento mais perto do terminal de Viracopos?

O edifício garagem oficial, ligado ao Terminal 1 por passarela, é o mais perto. Entre os pátios fora do terminal, o Garageinn é o mais próximo entre os parceiros da Movepark, a 979 metros em linha reta, com van de 3 minutos, pela ficha da unidade. O Virapark fica a 3,7 km.

## Reserve o estacionamento da primeira viagem por Viracopos

Para fechar a primeira vez no aeroporto de Viracopos sem surpresa, abra o [guia de estacionamentos do aeroporto de Viracopos](/estacionamentos/aeroporto-viracopos). Lá aparecem o Garageinn e o Virapark, com distância e tipo de vaga. O preço é o que o sistema cobra de verdade. Se a viagem for por outro aeroporto, veja o [guia da primeira vez no aeroporto de Guarulhos](/blog/guia-completo-sobre-o-aeroporto-de-guarulhos/) ou o [guia da primeira vez no aeroporto de Congonhas](/blog/aeroporto-de-congonhas-informacoes-completas/).
$corpo$,
  cover_image_url = '/images/blog/guia-completo-descubra-o-melhor-do-aeroporto-viracopos/primeira-vez-no-aeroporto-de-viracopos.webp',
  meta_title = 'Primeira vez no aeroporto de Viracopos: o guia do VCP',
  meta_description = 'Primeira vez no aeroporto de Viracopos: companhias, ônibus e como chegar. Diária a partir de R$ 40,00 em dezembro de 2026. Compare e reserve na Movepark.',
  category_id = (select id from public.blog_category where slug = 'guias')
where slug = 'guia-completo-descubra-o-melhor-do-aeroporto-viracopos';

insert into public.blog_post_tag (post_id, tag_id)
select p.id, t.id
  from public.blog_post p
  join public.blog_tag t on t.slug in ('estrutura', 'traslado')
 where p.slug = 'guia-completo-descubra-o-melhor-do-aeroporto-viracopos'
on conflict do nothing;
