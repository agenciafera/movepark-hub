# Blogs de viagem e milhas, e menções sem link (Conteúdo 72)

> **Atividade:** [Conteúdo 72](https://app.clickup.com/t/17tn9e9gfhh) · **Spec:** [`docs/specs/plano-autoridade-backlinks.md`](../specs/plano-autoridade-backlinks.md) (§5.4) · **Lista e status:** [`docs/specs/dados/blogs-viagem-milhas-2026-11-30.csv`](../specs/dados/blogs-viagem-milhas-2026-11-30.csv)
>
> **Estado em 08/12/2026:** nenhum dos 13 blogs que receberam e-mail respondeu. Sem assessoria de imprensa, a lista parou de crescer e a compra no WhitePress passou a ser o caminho principal de link ([spec, seção 4](../specs/plano-autoridade-backlinks.md)). Saíram os que só têm formulário ou Instagram (AEROIN, Grupo Dicas, Territórios, Viajei Bonito, Passageiro de Primeira, Matraqueando e Entre Mochilas e Malinhas) e os dois cujo e-mail voltou (Viaje na Viagem e Alta Renda). Dos que receberam e-mail, cabe no máximo o lembrete único no mesmo fio.
>
> **Estado em 07/12/2026:** o lote programado saiu em 02/12 (os 9 estão em Enviados). Nenhum blog respondeu até 07/12. O lote 3 saiu em 07/12, aprovado pelo Diego: Pontos pra Voar, Let's Fly Away, Estevam Pelo Mundo e Cumbicão entregues; o do Alta Renda voltou (seção 4.1). A proposta A passou a usar Guarulhos na tabela de 01/12 (R$ 83,00 a diária, R$ 528,00 o mês), como a página-fonte. Lembrete único no mesmo fio: lote 1 a partir de 08/12, lote 2 a partir de 09/12, lote 3 a partir de 14/12, cada um com aprovação.
>
> **Estado em 01/12/2026:** primeiro lote enviado pelo Gmail de trabalho do Diego: Melhores Destinos, Aeroflap, 360meridianos e Esse Mundo é Nosso. O do Viaje na Viagem voltou, porque o endereço publicado no site não existe (seção 4.1). O segundo lote (Dicas de Viagem, Fui Ser Viajante, Quero Viajar Mais, Mala de Aventuras e Tô Pensando em Viajar) está programado para 02/12 às 08:00. Faltam 10 da lista, dois deles sem e-mail (AEROIN e Grupo Dicas). O link que vier entra em `docs/specs/dados/backlinks-controle.csv`.

## 1. O que a gente oferece

Nada é pago. O blog ganha conteúdo útil para o leitor dele, e o link é o crédito da fonte.

| Proposta | Ativo | Para quem |
|---|---|---|
| **A. Dado** | Índice do estacionamento oficial em 25 aeroportos nas férias, com fonte e data por aeroporto: [movepark.co/blog/preco-estacionamento-aeroporto-ferias](https://movepark.co/blog/preco-estacionamento-aeroporto-ferias/) | Quem já tem post de preço de estacionamento ou cobre notícia de aeroporto |
| **B. Calculadora** | [movepark.co/calculadora-estacionamento-aeroporto](https://movepark.co/calculadora-estacionamento-aeroporto): escolhe o aeroporto e as diárias e vê o preço de cada parceiro, do mesmo motor que fecha a reserva. No modo "Carro ou app?", soma distância, tarifa dinâmica e combustível e mostra a partir de quantos dias o carro compensa | Quem tem post de "como chegar ao aeroporto" ou "vale a pena ir de carro" |
| **C. Pauta conjunta** | A gente levanta os números de um aeroporto que o blog escolher (oficial, parceiros e app) e o blog escreve | Quem escreve sobre custo de viagem |

Regras que valem para toda mensagem:

- **Só número que a página-fonte publica**, com a data da consulta (24/11/2026 no índice; Guarulhos na tabela de 01/12/2026, que a página passou a usar em 03/12).
- **Nada de promessa de transação** (ADR-009): sem "vaga garantida", sem cupom, sem "o mais barato".
- **Aerovalet e Aeropark ficam fora**: estão saindo do Hub. Lote mapeado sem contrato também (ADR-010).
- **Nunca oferecer dinheiro, permuta ou publi.** Se o blog responder com tabela de preço, agradecer e registrar `status = cobra` na planilha. Compra é com a seção 4 da spec, pelo WhitePress, e não por aqui.

## 2. A lista

Critério: blog brasileiro e independente, com post publicado em 2026, Authority Score a partir de 20 e
tráfego orgânico real. Ordem por encaixe com a pauta.

**Como a autoridade foi medida.** O Semrush só abre página pública com Authority Score para domínio
grande, e a sessão do Chrome estava fora do Semrush logado. Sete têm o AS do Semrush; os outros 13 têm
o Domain Rank do Serpstat (escala de 0 a 100, construída sobre domínios de referência, como o AS) e o
número de domínios de referência. O corte foi rank 25 ou mais e pelo menos 40 domínios de referência.
O tráfego é o orgânico estimado no Brasil pelo Serpstat (`g_br`), medido em 30/11/2026. **Antes de
enviar, vale abrir o AS no Semrush logado** dos 13 sem AS: o rank do Serpstat costuma bater, mas não é
a mesma métrica.

| # | Blog | AS Semrush | Rank Serpstat | Orgânico/mês | Proposta | Contato |
|---|---|---|---|---|---|---|
| 1 | Melhores Destinos | 73 | | 3,5 mi | A | editores@melhoresdestinos.com.br |
| 2 | Viaje na Viagem | | 46 | 5,7 mi | B | redacao@viajenaviagem.com |
| 3 | AEROIN | 47 | | 225 mil | A (notícia) | formulário aeroin.net/fale-conosco |
| 4 | Aeroflap | 41 | | 23 mil | A (notícia) | anuncio@aeroflap.com.br (pedir para a redação) |
| 5 | 360meridianos | | 42 | 228 mil | B | contato@360meridianos.com |
| 6 | Esse Mundo é Nosso | 43 | | 74 mil | B | contato@essemundoenosso.com.br |
| 7 | Dicas de Viagem | | 38 | 1,6 mi | A + B | contato@dicasdeviagem.com |
| 8 | Grupo Dicas | | 40 | 715 mil | A + B | Instagram @gabrielllorenzi |
| 9 | Fui Ser Viajante | | 37 | 207 mil | A + B | contato@fuiserviajante.com |
| 10 | Quero Viajar Mais | 40 | | 63 mil | B | eu@queroviajarmais.com |
| 11 | Mala de Aventuras | | 38 | 291 mil | A + B | contato@maladeaventuras.com |
| 12 | Tô Pensando em Viajar | | 37 | 88 mil | A + B | contato@topensandoemviajar.com |
| 13 | Pontos pra Voar | | 35 | 73 mil | A (notícia) | info@pontospravoar.com |
| 14 | Territórios | | 37 | 89 mil | B | Instagram @territorios |
| 15 | Let's Fly Away | | 37 | 119 mil | C | letsflyawaybr@gmail.com |
| 16 | Viajei Bonito | | 36 | 32 mil | B | Instagram @viajeibonito |
| 17 | Estevam Pelo Mundo | | 32 | 22 mil | B | contato@estevampelomundo.com.br |
| 18 | Alta Renda Blog | 27 | | 7 mil | A (notícia) | contato@altarendablog.com.br |
| 19 | Cumbicão | | 27 | 33 mil | B | info@cumbicao.com.br |
| 20 | Passageiro de Primeira | 44 | | 133 mil | A (notícia) | formulário passageirodeprimeira.com/contato |

**Filtro de 08/12/2026:** só fica quem publica e-mail ou telefone. AEROIN, Grupo Dicas, Territórios,
Viajei Bonito e Passageiro de Primeira (só formulário ou Instagram) saíram, e Viaje na Viagem e Alta
Renda também, porque o e-mail voltou. A planilha marca cada um como `descartado`.

Reservas, na ordem: Buenas Dicas, Passagens Imperdíveis e Cartões e Viagens. Matraqueando e Entre
Mochilas e Malinhas saíram no filtro de 08/12 (só formulário). A planilha tem o post que encaixa, o autor e o risco de cada um.

**Onde a chance é menor.** Mala de Aventuras e Entre Mochilas têm parceria com cupom do Airport Park, e
o Passageiro de Primeira tem série paga da Estapar. Ficam na lista porque o dado do índice é notícia e
não compete com o parceiro deles, mas a resposta mais provável é a tabela de publi.

**Ficaram fora, com o motivo:** tráfego orgânico abaixo de 2.300 visitas no mês (Destino do Sonho, Aonde
Voo, Roteiro Econômico, Todo Dia Milhas, Dia 23, Meu Milhão de Milhas e Mestre das Milhas, este também
com cara de conteúdo escalado); autoridade abaixo do corte (Angelica Brunatto, rank 8, e Família
Itinerante, rank 13); parados (Papo de Aeroporto, Turisteiro, Coisos on the Go, Portal das Malas); domínio
que virou aposta (oviajante.com); empresa, banco ou agência (123milhas, Smiles, Nomad, Quero Voar); B2B
(Panrotas); e os que já linkam ou estão vetados na seção 4.2 da spec (Carpe Mundi, Viajoteca, Vambora,
Mochileiros, Viagens e Caminhos e os portais do UOL, iG e R7).

## 3. As mensagens

Uma mensagem por blog, assinada por uma pessoa com nome. A primeira frase cita o post do próprio blog
(coluna `post_que_encaixa` da planilha). Sem cópia aberta e sem anexo no primeiro contato.

### 3.1 Proposta A: o dado do índice

**Assunto:** Preço do estacionamento oficial em 25 aeroportos, para o seu post de estacionamento

> Olá, [nome],
>
> Sou [nome], da Movepark, plataforma de reserva de estacionamento perto de aeroporto. Li o seu post
> "[título do post]" e acho que um levantamento nosso pode ajudar a atualizar ele.
>
> Consultamos a tabela do estacionamento oficial de 25 aeroportos, sempre na página da concessionária
> (em 24 de novembro; Guarulhos, na tabela nova de 1º de dezembro). Deixar o carro 30 dias vai de
> R$ 400,00 no Galeão a R$ 2.400,00 em Cuiabá. Guarulhos tem a diária mais alta, R$ 83,00, mas o mês sai
> por R$ 528,00 porque a tabela tem pacote. E em 14 dos 25 aeroportos a tabela de balcão não aparece na
> página oficial.
>
> A tabela é livre para usar. Só pedimos o crédito com link para a página do levantamento, onde estão o
> método e a fonte de cada número: https://movepark.co/blog/preco-estacionamento-aeroporto-ferias/
>
> Se quiser, mando o recorte só dos aeroportos que o blog cobre.
>
> [nome], [cargo]
> [celular] · movepark.co

**Variação para notícia** (AEROIN, Aeroflap, Pontos pra Voar, Alta Renda, Passageiro de Primeira): trocar
o primeiro parágrafo por "Vi que vocês cobriram [a notícia: tarifa nova do GRU Airport / o valet de
Congonhas]. Fizemos um levantamento que pode render uma nota:" e manter o resto.

### 3.2 Proposta B: a calculadora

**Assunto:** Uma conta para o seu post sobre como chegar ao aeroporto

> Olá, [nome],
>
> Sou [nome], da Movepark. Li o seu post "[título do post]" e queria sugerir um complemento.
>
> A pergunta que mais chega para a gente é se vale deixar o carro no aeroporto ou ir de app. Fizemos uma
> calculadora que responde com preço real: a pessoa escolhe o aeroporto e os dias, informa a distância e
> a tarifa dinâmica, e ela mostra a partir de quantos dias o carro compensa. É gratuita e não pede
> cadastro: https://movepark.co/calculadora-estacionamento-aeroporto
>
> Se fizer sentido para o seu leitor, fica à vontade para linkar no trecho em que o post fala de carro ou
> de estacionamento.
>
> [nome], [cargo]
> [celular] · movepark.co

**Para quem tem post velho de estacionamento** (Estevam Pelo Mundo, de 2017; Cumbicão, de 2016 e
atualizado em 2022): acrescentar "Os preços do post são de [ano]. Se for atualizar, os de hoje estão na
calculadora, com data."

### 3.3 Proposta C: pauta conjunta

**Assunto:** Quanto custa chegar ao aeroporto: uma pauta com número de verdade

> Olá, [nome],
>
> Sou [nome], da Movepark. Vi o seu post "[título do post]" e queria propor uma pauta.
>
> Você escolhe um aeroporto, e a gente levanta quanto custa chegar lá nas férias: o estacionamento
> oficial, os pátios com van até o terminal e o app, para 7, 12 e 30 dias, com fonte e data em cada
> número. Você escreve do seu jeito, e o crédito é um link para a nossa calculadora ou para o
> levantamento de preço.
>
> Topa? Se sim, me diz o aeroporto e a data da viagem que você quer simular.
>
> [nome], [cargo]
> [celular] · movepark.co

### 3.4 Mensagem curta (Instagram e formulário)

> Oi! Sou [nome], da Movepark. Levantamos o preço do estacionamento oficial em 25 aeroportos para as
> férias, com fonte e data, e temos uma calculadora de carro ou app. Pode ajudar o seu post "[título]".
> Posso mandar por e-mail? Meu contato: [celular].

## 4. Envio

- **Quem envia:** uma pessoa da equipe, com nome e celular na assinatura. Blogueiro responde gente, não
  "contato@". O Claude não envia mensagem em nome da Movepark sem a aprovação de cada lote.
- **Ritmo:** 5 por dia, começando pelos 10 primeiros da lista. Se um não responder em 7 dias, um único
  lembrete curto no mesmo fio.
- **Janela:** até 12/12. Depois disso o post de férias de quem cobre o assunto já saiu.
- **Registro:** cada envio, resposta e link vão para a planilha da lista (`status`, `enviado_em`,
  `resposta`, `link_conquistado`). O link no ar vai também para `backlinks-controle.csv`, com `custo_rs`
  0 e a observação "conquistado, Conteúdo 72".

### 4.1 Envios

| Data | Blog | Proposta | Resultado |
|---|---|---|---|
| 01/12/2026 | Melhores Destinos | A | enviado |
| 01/12/2026 | Viaje na Viagem | B | **voltou**: `redacao@viajenaviagem.com` não existe, embora a página `/anuncie` publique esse endereço para pautas. O outro e-mail da página é o comercial, que vende publi. Alternativa: comentar no post de trem para Guarulhos ou procurar o Ricardo Freire por outro canal |
| 01/12/2026 | Aeroflap | A (notícia, gancho no Piso Econômico de Salvador) | enviado ao e-mail comercial, pedindo encaminhamento à redação |
| 01/12/2026 | 360meridianos | B (Confins) | enviado |
| 01/12/2026 | Esse Mundo é Nosso | B (Guarulhos) | enviado. A conta já recebeu deles mídia kit (2020) e proposta de publieditorial (2023), então a resposta pode vir com preço |
| 02/12/2026, 08:00 | Dicas de Viagem | A + B (post das 13 opções em Guarulhos) | programado no Gmail; saiu em 02/12 |
| 02/12/2026, 08:00 | Fui Ser Viajante | A (gancho no Galeão, guia do Santos Dumont) | programado no Gmail; saiu em 02/12 |
| 02/12/2026, 08:00 | Quero Viajar Mais | B (post de aluguel de carro em Guarulhos) | programado no Gmail; saiu em 02/12 |
| 02/12/2026, 08:00 | Mala de Aventuras | A + B (post de estacionamento em Guarulhos) | programado no Gmail; saiu em 02/12. A conta já tinha contato com eles |
| 02/12/2026, 08:00 | Tô Pensando em Viajar | A + B (post de estacionamento em Guarulhos) | programado no Gmail; saiu em 02/12 |
| 07/12/2026 | Pontos pra Voar | A (notícia, gancho no valet com lounge de Congonhas) | enviado |
| 07/12/2026 | Let's Fly Away | C (pauta conjunta: quanto custa chegar ao aeroporto) | enviado |
| 07/12/2026 | Estevam Pelo Mundo | B (post de 2017 sobre ir de carro para Guarulhos) | enviado |
| 07/12/2026 | Alta Renda Blog | A (notícia, gancho no Valet Porto de Congonhas) | **voltou**: `contato@altarendablog.com.br` recusa e-mail de fora (554 5.7.1 Relay access denied). Procurar outro canal (formulário ou rede social) |
| 07/12/2026 | Cumbicão | B + ficha da Garageinn de Viracopos (post de 2022) | enviado |

O segundo lote saiu pelo "Programar envio" do Gmail, com o horário de Brasília: fica na pasta
Programados até a hora e pode ser cancelado lá. O Grupo Dicas, oitavo da lista, só tem Instagram e
fica fora do e-mail, como a AEROIN.

Como saiu: e-mail aberto pelo link de composição do Gmail, que **não insere a assinatura automática**
(a da conta é da Fera). A mensagem fecha com "Diego / Movepark · movepark.co" e a resposta chega no
e-mail de trabalho do Diego. A AEROIN, terceira da lista, só tem formulário e fica para o lote seguinte.

## 5. Menções sem link

Busca de 30/11/2026: 22 consultas por "Movepark" fora dos nossos domínios e 30 páginas abertas com a
lista de links de cada uma. **Quase tudo que cita a Movepark já linka**, porque vem de post patrocinado
ou de site de parceiro. Sobraram duas menções sem link e três ajustes da casa.

| Página | O que diz | O que fazer |
|---|---|---|
| [musicnonstop.uol.com.br, "Estacionamento no aeroporto de Viracopos: dicas"](https://musicnonstop.uol.com.br/estacionamento-no-aeroporto-de-viracopos-dicas-para-economizar-e-evitar-imprevistos/) (26/07/2025) | Cita "Virapark, parceiro Movepark" e linka só o virapark.com.br | Não aparece nas compras do WhitePress levantadas em 13/10 (o único pedido nesse portal é outro post, de 09/2025). Provável publi comprada direto pela Virapark. **Perguntar à Virapark** quem comprou e pedir, por esse canal, o link de "parceiro Movepark" para `/estacionamentos/aeroporto-viracopos`. O `uol.com.br` já linka (filtro 3 da seção 4.2), então o ganho é pequeno |
| [pacoteturismobrasil.com.br, estacionamento em Guarulhos](https://www.pacoteturismobrasil.com.br/estacionamento-guarulhos-precos-van-horario-voo.html) (29/10/2026) | Usa os preços dos "parceiros da Movepark", com a data de 13/10, sem link nenhum | O texto repete os números do post do Mochileiros (Conteúdo 77), então pode ser cópia. O site não publica e-mail nem página de contato; o único canal é o comentário no post. **Comentar pedindo o crédito com link** para `/estacionamentos/aeroporto-guarulhos`, por uma pessoa da equipe. Tráfego baixo (cerca de 12 mil visitas orgânicas no mês) |
| reipark.com.br (site feito pela Fera) | Linka `movepark.com.br/`, `/estacionamento-aeroporto-guarulhos/` e `/viracopos/` | O `/viracopos/` caía em 404 no `movepark.co`. **Corrigido em 30/11/2026** com o atalho `/viracopos` no mapa de 301 do worker. Ainda vale trocar os três links para `movepark.co` direto, por quem mantém o site |
| abbapark.com.br/movepark-sistema-de-reserva-online-de-vagas | Linka o `movepark.co` em seis páginas e ainda tem um `movepark.com.br/` | Funciona pelo 301. Trocar quando alguém editar a página no Wix |
| blogvambora.com.br e guiafloripa.com.br | Linkam URLs antigas de ficha (`/estacionamento/ponce-park-guarulhos/` e `/estacionamento/nation-park-aeroporto-afonso-pena/`) | As duas redirecionam num salto só para a ficha nova. Nada a fazer |

Homônimos descartados: MovePark Estacionamentos (moveparkestacionamentos.com.br, empresa de São Paulo
de estacionamento em hospital e hotel, com perfil próprio no Reclame Aqui e em diretórios de CNPJ), Move
Park de Bratislava, Shanghai MovePARK e MovePark Media. O Aerovalet ainda aparece no Google como
"Desenvolvido por Movepark", mas a página no ar já não cita a Movepark.
