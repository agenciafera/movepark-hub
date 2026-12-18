# Rotina semanal: primeira posição no Google e citação nas IAs

> **Status:** proposto em 26/11/2026.
> **Pergunta que responde:** o que fazer toda semana para a Movepark ocupar o topo de
> "estacionamento aeroporto <nome do aeroporto>" no Google e ser a fonte citada por ChatGPT,
> Gemini, Perplexity, Claude e Google (visão geral e Modo IA).
> **Não substitui** as specs que já existem. Junta o que está espalhado nelas numa cadência e diz
> o que vem primeiro:
> [plano-conteudo-aeroportos.md](./plano-conteudo-aeroportos.md) (alavancas, fases, placar de IA),
> [plano-autoridade-backlinks.md](./plano-autoridade-backlinks.md) (links),
> [monitoramento-posicao.md](./monitoramento-posicao.md) (os 59 termos),
> [canonicalizacao-vcp-cnf.md](./canonicalizacao-vcp-cnf.md) (qual URL é dona de cada termo),
> [seo-white-label.md](./seo-white-label.md) (os subdomínios dos parceiros),
> [rotina-mensal-frescor.md](./rotina-mensal-frescor.md) (preço publicado),
> [dados/analise-concorrentes-conteudo-2026-11.md](./dados/analise-concorrentes-conteudo-2026-11.md)
> (a pauta dos 16 posts, Conteúdo 88).

## 1. Onde estamos em 26/11/2026

### 1.1 A evolução, medida

| Indicador | Marco | 02 a 05/11 | 23 a 25/11 | Fonte |
|---|---|---|---|---|
| Cliques orgânicos em 28 dias (Brasil) | 3.427 (27/08 a 23/09) | 5.103 (24/09 a 21/10) | **6.114** (27/10 a 23/11) | Search Console |
| Impressões em 28 dias | 258 mil | 339 mil | **375 mil** | Search Console |
| Termos da meta no top 10 | 9 de 59 (04/10) | 14 de 59 | **17 de 59** | `bun run seo:posicao`, [gsc-posicao-2026-11-23](./dados/gsc-posicao-2026-11-23/RESUMO.md) |
| Tráfego orgânico estimado | 2,6 mil (29/09) | 4,4 mil | **5 mil** | Semrush |
| Authority Score | 25 | 26 | **25** | Semrush |
| Menções em IA | 8 | 29 | **38** (ChatGPT 18, visão geral 14, Gemini 5, Modo IA 1) | Semrush |
| Placar manual de citação em IA | 12 de 44 (28/08) | não rodou | **não rodou** | planilha do placar |

O tráfego quase dobrou em três meses e a Movepark está na primeira página da cabeça de quase
todos os aeroportos. **Mas não está no top 3 de nenhum.** A média do Search Console nas cabeças:

| Termo | Posição (celular / computador / geral) | Impressões em 28 dias | URL que responde |
|---|---|---|---|
| estacionamento aeroporto congonhas | 8,9 / 9,7 / **9,1** | 4.027 | `/estacionamentos/aeroporto-congonhas` |
| estacionamento viracopos | 7,1 / 9,5 / **7,8** | 4.076 | ficha do Virapark, não a praça (praça em 18,8) |
| estacionamento aeroporto curitiba | 7,6 / 8,1 / **7,7** | 5.156 | `/estacionamentos/aeroporto-curitiba` |
| estacionamento aeroporto afonso pena | 7,6 / 9,4 / **8,2** | 1.656 | a mesma de Curitiba |
| estacionamento aeroporto confins | 12,4 / 25,7 / **16,5** (caiu 4,3) | 854 | três URLs disputando: post-guia, praça e ficha da BePark |
| estacionamento aeroporto guarulhos | 16,7 / 29,8 / **22,9** | 858 | duas URLs: praça (16,6) e `/mais-barato` (14,4), mais posts antigos |

Dois padrões contam mais que qualquer número isolado:

1. **O computador fica de 5 a 25 posições atrás do celular** em Guarulhos, Confins e nos termos
   de preço de Viracopos. A causa não está medida (hipóteses na seção 4, item 12).
2. **Onde há mais de uma URL da Movepark no mesmo termo, nenhuma sobe** (Guarulhos e Confins). Onde
   há uma só (Congonhas, Curitiba), ela está entre 7 e 9 e sobe devagar todo mês.

### 1.2 Os concorrentes, medidos

Semrush, banco Brasil, 25/11/2026 (plano gratuito, visão geral do domínio):

| | Movepark | Bandeira Park | Xpark |
|---|---|---|---|
| Authority Score | 25 | **29** | 10 |
| Tráfego orgânico estimado | 5 mil (+14%) | **14,2 mil** (+0,8%) | 763 (+129%) |
| Palavras orgânicas | **6 mil** | 2,5 mil | 1,7 mil (+76%) |
| Domínios de referência | 2,8 mil (57% tóxicos no Backlink Audit de 05/10) | 386 | 171 |
| Visibilidade em IA | 18 | **34** | 14 |
| Menções em IA | 38 | **174** | 12 |
| Menções na visão geral de IA do Google | 14 | **113** | 1 |
| Fontes que a IA usa para citar a marca | movepark.co 33, google.com 15, zuldigital 13 | bandeirapark.com.br 150, **google.com 86**, **gru.com.br 59** | xpark.ai 11, parkmundo 6, movepark.co 6 |

A leitura: **a Bandeira Park tem menos da metade das palavras da Movepark e quase três vezes o
tráfego**, porque está no top 3 dos termos de dinheiro das quatro praças dela. A autoridade dela é
maior com um sétimo dos domínios, porque são domínios de verdade (imprensa), e a IA a cita a partir
de três fontes: o site, o Google (perfil e avaliações) e o site do aeroporto.

SERP orgânica do Google Brasil em 26/11/2026 (Firecrawl, retrato de um dia, sem visão geral de IA
nem mapa):

| Termo | Top 3 | Movepark | Bandeira | Xpark |
|---|---|---|---|---|
| estacionamento aeroporto congonhas | Estapar, **Bandeira**, The Parking | 7 | **2** | fora |
| estacionamento aeroporto viracopos | oficial, Virapark, Garageinn | 6 (ficha Virapark) | 4 | 9 |
| estacionamento aeroporto guarulhos | oficial, Indigo, Urban Park | fora | fora | fora |
| estacionamento aeroporto confins | oficial (2x), Multipark | fora | 8 | fora |
| estacionamento aeroporto curitiba | Indigo, Nikkey, Best Park | 8 | fora | fora |
| estacionamento aeroporto guarulhos mais barato | **Bandeira**, Econopark, Multipark | 7 | **1** | fora |
| estacionamento viracopos preço | oficial, Virapark, **Bandeira** | 7 | 3 | fora |
| estacionamento aeroporto brasília / florianópolis / porto alegre | oficial, Estapar, ParkMundo / ... | fora | fora | **6 / 3 / 9** |

Os parceiros da Movepark (Virapark e Garageinn em Viracopos, Nationpark em Curitiba) já ocupam
posições 2 a 4. Somando o ecossistema, Viracopos é a única praça onde a Movepark tem o top 3.

### 1.3 O que eles fizeram desde 03/11

- **Bandeira Park:** passou a servir a página comercial na URL exata do termo de cabeça
  (`/estacionamento-mais-barato-<aeroporto>` faz 308 para `/estacionamento-aeroporto-<aeroporto>`),
  com title "Estacionamento Aeroporto <X> (<sigla>) Mais Barato", que pega as duas intenções.
  Publicou 4 posts em 23/11 (um deles compara a Bandeira com Ponce Park e Callpark pelo nome),
  tem preço "conferido em 17/11" no topo, nota do Google e seguro de R$ 1 milhão acima da dobra,
  e saiu em 6 matérias em 2026, a mais recente no **SBT em 19/11**.
- **Xpark:** parou de escrever guia (o último é de 27/10) e cresce por modelo: +23 FAQs por
  aeroporto ("quanto custa 17 dias", "uber ou estacionamento", "traslado 24h") e +7 ferramentas,
  hoje 15 páginas de preço e 14 de "mais barato", inclusive em praça sem parceiro (é assim que
  ranqueia em Brasília, Florianópolis e Porto Alegre). Coleta preço todo dia ("última atualização
  26/11/2026"), publica `precos.json` em CC BY 4.0 e tem `/conector-claude`, uma página que ensina o
  consumidor a ligar o MCP dela no Claude, além de `/avaliacoes`, `/selo` e `/metodologia`.

### 1.4 Furos da Movepark encontrados nesta rodada

| Furo | Evidência | Efeito |
|---|---|---|
| A versão Markdown da página de praça traz 12 perguntas; o HTML traz 21 | `curl -H "Accept: text/markdown" movepark.co/estacionamentos/aeroporto-congonhas` | Quem lê por agente vê metade da página. É a superfície que a IA prefere |
| Preço pesquisado de lote mapeado em Viracopos com data de 08/09 a 09/10 | página da praça | Contra "conferido em 17/11" e "atualizado hoje" dos concorrentes, a página parece velha, mesmo com o preço do parceiro vivo |
| `/conector-claude` e `/avaliacoes` respondem 404 | curl | O MCP da Movepark é mais completo que o da Xpark e ninguém sabe |
| `/uber-ou-estacionamento-aeroporto` responde 200 sem `<title>` | curl | A consulta de decisão que a Xpark ganha em 2º não tem página nossa de verdade (o post de 23/11 cobre parte) |
| Placar de citação em IA sem rodada desde 28/08 e a tarefa agendada `placar-citacao-ia-movepark` não existe mais | planilha e lista de tarefas agendadas | A meta de 180 dias (passar Bandeira + Xpark somados) está sem medida |
| As 10 vagas do Position Tracking do Semrush não foram trocadas como manda a §4 do monitoramento | painel do projeto 17618451 | Segue medindo `virapark` e Navegantes |
| Domínio `moveparkestacionamentos.com.br` e uma página "MovePark Estacionamentos" no Reclame Aqui aparecem na busca da marca | SERP de "movepark estacionamento aeroporto" | **Homônimo, conferido em 27/11/2026:** CNPJ 22.132.629/0001-28, CPP Estacionamentos Ltda (pátio de Guarulhos), reputação "Não recomendada". Disputa a marca na IA. Ver [diretorios-gratuitos.md](./diretorios-gratuitos.md) |

## 2. A tese

Para a cabeça "estacionamento aeroporto <X>", o primeiro lugar é quase sempre do oficial, e não é
para ele que a Movepark corre. A corrida é pelas posições **2 e 3**, que hoje são da Bandeira Park
(Congonhas, Guarulhos "mais barato"), dos parceiros (Viracopos, Curitiba) ou de operador grande
(Estapar, Indigo). Quem chega lá tem quatro coisas ao mesmo tempo:

1. **Uma URL por termo**, com o termo exato no title e no H1, e nenhuma outra página da casa
   disputando.
2. **O número mais novo da SERP**, com data visível de hoje ou da semana, e a mesma página inteira
   na versão Markdown.
3. **Prova de confiança acima da dobra**: nota do Google, quantidade de avaliações, quem opera.
4. **Autoridade de verdade**: imprensa e sites do setor, não volume de domínio.

A Movepark já tem o que eles não têm (preço vivo do motor, 26 destinos, MCP, FAQ em camadas). O que
falta é o 1, o fim do 2, o 3 e o 4. Na IA vale o mesmo, com um acréscimo: **a IA cita quem aparece
em várias fontes com o mesmo número**. A Bandeira aparece no site dela, no Google e no site do
aeroporto. A Movepark aparece quase só nela mesma.

## 3. A rotina semanal

Tempo estimado: cerca de 12 horas por semana de conteúdo e 4 de dev. **Dono de toda a parte de
gente: Diego (desde 30/11/2026).** A falta de dono é o que fez o placar de IA parar em agosto. As
tarefas moram no ClickUp sob a [Conteúdo 119](https://app.clickup.com/t/17tn9ea61t4), uma subtarefa
por linha da tabela; a recorrência semanal se liga na tela do ClickUp (o conector não liga).

| Dia | O quê | Como | Dono | Pronto quando |
|---|---|---|---|---|
| **Segunda** (1h) | Medir | `bun run seo:posicao` e commitar a pasta; ler o run da `auditoria-site.yml` da madrugada; `select public.site_rebuild_health();`; print do painel do Semrush (projeto 17618451) | tarefa agendada `seo-medicao-segunda` | Placar "X de 59" e cabeças anotados na seção 5 desta spec |
| **Segunda** (30 min) | Escolher a semana | Pegar da seção 4 o próximo item da fila e as 2 pautas da semana | Diego ([tarefa](https://app.clickup.com/t/17tn9ea61tc)) | Itens no ClickUp com data |
| **Terça e quarta** | Publicar 2 peças | 1 post da pauta da Conteúdo 88 (ou da seção 4) pela skill `blogpost-seo-geo` **e** 1 atualização de uma página dona de cabeça (data, preço, FAQ, prova) | Diego ([tarefa](https://app.clickup.com/t/17tn9ea61td)) | As duas no ar, com `site_rebuild_health()` ok |
| **Quarta** | 5 FAQs novas | Perguntas reais (Pessoas também perguntam, autocomplete, perguntas que chegam no atendimento e na Mia) nas praças da semana, escopo `destination` (ADR-002) | Diego ([tarefa](https://app.clickup.com/t/17tn9ea61te)) | Cada uma com página `/faq/<slug>` no ar |
| **Quinta** | Autoridade | 1 compra no WhitePress pela regra da seção 4 da spec de backlinks (caminho principal desde 08/12/2026) **ou** 1 contato de link conquistado, só com veículo ou blog que publique e-mail ou telefone da redação; conferir os links da planilha que vencem na semana | Diego ([tarefa](https://app.clickup.com/t/17tn9ea61tf)) | Linha nova em `backlinks-controle.csv` |
| **Quinta** | Fontes que a IA lê | 1 fonte de terceiro com o número da Movepark: perfil de parceiro no Google, site do parceiro, diretório, matéria, resposta no Reclame Aqui, vídeo | Diego ([tarefa](https://app.clickup.com/t/17tn9ea61th)) | URL anotada na seção 5 |
| **Sexta** (1h) | Revisar | Comparar com a semana anterior, anotar o que subiu e caiu, decidir se algo da fila muda de lugar | Diego ([tarefa](https://app.clickup.com/t/17tn9ea61tj)) | Uma linha na seção 5 |

**O que roda sozinho (desde 27/11/2026).** Duas tarefas agendadas no app do Claude, na máquina do
Diego (rodam com o app aberto; se ele estiver fechado na hora, rodam quando abrir):

| Tarefa | Quando | O que faz |
|---|---|---|
| `seo-medicao-segunda` | segunda, 9h30 | `bun run seo:posicao`, cliques de 28 dias, auditoria e saúde da publicação, o que foi publicado, preço pesquisado passando de 60 dias; escreve a linha da semana na seção 5 e propõe a fila da semana |
| `placar-citacao-ia` | dias 13 e 28, 10h | as 12 consultas nos 6 motores, no Chrome logado; grava `dados/placar-ia/placar-<data>.csv` e tenta a planilha |

As duas fazem **um push só** por execução (seção 4.2). O resto da rotina (peças, FAQs, link, fonte de
terceiro) é trabalho de gente, com o Diego como dono no ClickUp.

**A cada 15 dias (dias 13 e 28): placar de citação em IA.** As 12 consultas da planilha, nos cinco
motores (ChatGPT, Gemini, Perplexity, visão geral e Modo IA do Google), logado sempre nas mesmas
contas, com print. Somar o Claude com busca como sexto motor a partir da próxima rodada, numa coluna
nova (nunca sobrescrever). Roda pela tarefa agendada `placar-citacao-ia`; a rodada de 28/11 mediu só 3
motores (ChatGPT e Perplexity deslogados, o envio no Claude não disparou). Antes de 13/12 o Diego deixa
os dois logados no Chrome ([tarefa](https://app.clickup.com/t/17tn9ea61tk)) e reconecta o Google Sheets
com escrita para a planilha voltar a receber as linhas ([tarefa](https://app.clickup.com/t/17tn9ea61tm)).

**Todo mês:** rodada de frescor (skill `frescor-de-preco`), repesquisa dos preços de lote mapeado
com mais de 30 dias, revisão do Semrush e da planilha de links.

## 4. A fila: o que fazer primeiro

Em ordem. Cada semana tira de cima o que couber.

| # | Ação | Por quê (evidência) | Esforço |
|---|---|---|---|
| 1 | ✅ **Paridade do Markdown da praça** (26/11/2026): o `.md` de `/estacionamentos/<slug>` passou a trazer as perguntas gerais junto das do destino, pela mesma regra de camadas da Edge `get-faq` (`scripts/faq-camadas.mjs`). O `audit-structured-data` do build reprova se uma pergunta do `FAQPage` faltar no `.md` | Agente de IA lê o Markdown. Via metade (12 de 21 em Congonhas) | feito |
| 2 | ✅ **Data de hoje na praça** (26/11/2026): "Conferido no motor de reservas em <data do build>" subiu do rodapé para logo abaixo do título da tabela, traduzido nos três idiomas; o rodapé ficou com a data da tabela do parceiro. **Repesquisa em andamento:** em 26/11 os 71 preços de lote mapeado publicados tinham mais de 30 dias (o mais velho, de 01/08), lista em [dados/preco-pesquisado-vencido-2026-11-26.csv](./dados/preco-pesquisado-vencido-2026-11-26.csv). A página esconde o preço sozinha aos 90 dias (`preco_pesquisado_fresco`); 30 é a meta de frescor desta rotina, não a validade. ✅ GRU (12 lotes) reconferido em 26/11 na migration `20261208150000`: GoPark e Park 222 subiram, o Bandeira tinha 15 e 30 dias na faixa errada e o Ponce Park deixou de publicar as faixas. ✅ VCP (5 lotes e a FAQ "quanto custa") reconferido em 26/11 na migration `20261208160000`: o Bandeira tinha 15 e 30 dias na faixa errada, o BR Parking virou só coberta a R$ 40,00, o Aeroparking é R$ 33,00 no sistema de reserva, o Yellow publica pacote fechado e não publica 7 dias, e o site do KM64 estava fora do ar. ✅ Os 16 posts e 12 traduções que citavam os valores antigos ([lista](./dados/vcp-textos-com-preco-antigo-2026-11-26.csv)) foram reescritos na migration `20261208170000` (47 campos, trava de md5, números de parceiro conferidos antes e depois); em 30 dias na descoberta o menor total passou a ser o do Yellow. ✅ CGH reconferido em 27/11 (migrations `20261208180000`, lotes e as duas FAQs em pt, en e es, e `20261208190000`, 4 posts): The Parking R$ 35,00, MultiPark R$ 45,00 online, Grand Parking com preço por data e sem a taxa de 20% (30 dias caíram de R$ 1.070,00 para R$ 642,39 na simulação com entrada em 01/12), e o site do Congonhas Park fora do ar (o valor de 09/10 vence em 07/01/2027). ✅ CNF reconferido em 27/11 (migration `20261208200000`): os 10 lotes publicam exatamente o mesmo que em outubro, então só a data da leitura mudou e nenhum texto precisou de reescrita. ✅ CWB reconferido em 27/11 (migration `20261208210000`): os 4 lotes iguais a outubro, só a data muda; o motor da rede do Best Park vende também o Executive Park (R$ 30,00 / 210,00 / 450,00 / 600,00), que não está no mapa e fica como candidato a lote mapeado. **Onda 1 fechada em 27/11/2026.** Só ficaram com data antiga os lotes que não deu para ler (Congonhas Park e KM64, sites fora do ar) e os que não publicam tarifa. ✅ **Onda 2 em 30/11/2026** (migrations `20261209210000`, 27 lotes em 16 destinos, e `20261209220000`, 156 campos de FAQ e post em pt, en e es). Além da data, corrigiu a regra: a maioria publicava 7, 15 e 30 dias como diária x N e várias fontes não eram do operador (post nosso de agosto, Instagram, matéria, blog). Agora só entra o que o operador publica; ficaram sem preço Aero Park e DF Park (BSB), BH Park e PareBem (SDU), Executive Park (SSA) e Indústrias Park (POA). Maiores mudanças: Estapar do Recife de R$ 19,90 para R$ 65,25, de João Pessoa de R$ 19,97 para R$ 36,30, de Londrina de R$ 24,90 para R$ 34,90; Galeão e Vitória com tabela por período (30 dias R$ 457,00 e R$ 670,00, não diária x 30); o oficial de Salvador é da INDIGO. **Sobra em 30/11/2026:** Aero Viracopos, Pórtico e Eco22 (VCP), lidos em 22/09 e fora da passada de 26/11, com 69 dias; somem da página sozinhos em 21/12. Reconferência marcada para 03 e 04/12. Próxima passada geral: a partir de 27/12/2026 | Bandeira mostra 17/11, Xpark mostra o dia. A data é o primeiro critério da IA para escolher a fonte | repesquisa: 1 dia por praça |
| 3 | ✅ **GRU em 03/12/2026:** a praça é a dona da cabeça (ganha "estacionamento guarulhos" com 1.261 impressões contra 540 da `/mais-barato` e é a melhor no computador); a `/mais-barato` ganhou link de contexto para a praça com a cabeça na âncora, e os dois posts saíram da cabeça pelo `meta_title` e pela âncora, sem sair do ar (migration `20261211140000`). Decisão e números em [canonicalizacao-gru-cwb.md](./canonicalizacao-gru-cwb.md), "A dona da cabeça de Guarulhos"; primeira leitura que vale em 21/12/2026. ✅ **CNF em 04/12/2026:** a praça é a dona da cabeça (é a única com a cabeça exata no title e no H1 e a melhor no computador, 14,7); a dona de proximidade segue dona de proximidade e devolve o sinal com a cabeça na âncora do link para a praça, e o `guia-completo-estacionamento-aeroporto-confins`, republicado em 24/11 com a cabeça exata no title, saiu dela pelo title, H1 e description (migration `20261211320000`). A ficha da BePark fica com a marca, sem mudança. Decisão e números em [canonicalizacao-vcp-cnf.md](./canonicalizacao-vcp-cnf.md), "A dona da cabeça de Confins"; primeira leitura que vale em 28/12/2026. Fica aberto o corpo daquele guia, com pátios que não existem no mapa de Confins. **Uma URL por cabeça em Guarulhos e Confins.** GRU: decidir entre a praça (16,6) e `/mais-barato` (14,4) quem é dona de "estacionamento aeroporto guarulhos", e tirar da cabeça os posts `estacionamento-gru-airport-guia-completo-...` e `preco-estacionamento-aeroporto-guarulhos-saiba-tudo-aqui`. CNF: o post `guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins` (12,9) é dono de proximidade, não da cabeça; a praça (13,8) é a dona e a ficha da BePark fica com a marca. Registrar em `canonicalizacao-vcp-cnf.md`. **Escolhido na semana de 30/11/2026**, Guarulhos primeiro, para 01 e 02/12, como a página dona de cabeça da semana | Onde há uma URL (CGH, CWB) a Movepark está entre 7 e 9. Onde há duas ou três, está entre 14 e 23 | conteúdo 2 dias |
| 4 | **Title e topo da praça no molde que ganha:** "Estacionamento Aeroporto <X> (<sigla>): preços de hoje de <N> opções", e acima da dobra a menor diária com data, a nota do Google das unidades e quem opera. Testar primeiro em Congonhas (controle) e medir 4 semanas antes de levar às outras. **Viracopos foi antes, a pedido (27/11/2026, migration `20261209140000`):** o title virou "Estacionamento Viracopos: preços no aeroporto (VCP) \| Movepark" (`destination.meta_title`), a abertura da description e a primeira frase do intro começam pelo termo exato, e a dona de preço e o guia do aeroporto ganharam âncora "estacionamento Viracopos" para a praça. Antes disso a forma exata aparecia zero vezes no HTML da praça, que estava em 18,8 contra 7,8 da ficha do Virapark. O H1 ficou como estava, para não perder "estacionamento aeroporto viracopos" (9,8). A ficha do parceiro continua sem link para a praça (pedido da Pare Seguro, `cascaDaFicha.logic.ts`). Medir as duas consultas na segunda-feira por 4 semanas | A Bandeira ganha Congonhas em 2º com o termo exato e prova no topo. "Mais barato" no title só se a praça tiver o menor preço verificado (ADR-009) | dev 1 dia |
| 5 | **Trocar as 10 vagas do Semrush:** 5 cabeças (Congonhas, Viracopos, Guarulhos, Confins, Curitiba) + 5 perguntas do placar sem impressão no GSC | O GSC dá média; o Semrush dá o retrato diário da cabeça, que é o que esta spec persegue | 30 min |
| 6 | ✅ **Placar de IA de volta** (27/11/2026): tarefa agendada `placar-citacao-ia`, dias 13 e 28, com o Claude como sexto motor; primeira rodada em 28/11 | Sem ele a meta de IA não tem medida desde agosto | 3h por rodada |
| 7 | **Preço e "mais barato" nas praças sem parceiro** (Brasília, Galeão, Santos Dumont, Porto Alegre, Florianópolis, Salvador), com preço pesquisado datado do lote mapeado (ADR-010) | Xpark tem 15 + 14 dessas páginas e ranqueia 3 a 9 nessas praças; a Movepark tem 6 + 6 | conteúdo 1 dia por praça |
| 8 | **`/conector-claude` (e ChatGPT):** página que ensina o viajante a ligar o MCP da Movepark e perguntar o preço; linkada do `llms.txt`, do rodapé e da `/metodologia` | Xpark tem e é a única fonte que a IA encontra sobre "conector de estacionamento" | dev 1 dia, copy pela `revisar-texto` |
| 9 | **Imprensa com o índice de preços:** pauta de férias de janeiro e Carnaval com o ranking nacional (Conteúdo 71) para O Tempo, Itatiaia, g1 regional, SBT e rádios das praças. **Desde 08/12/2026, só para veículo que publique e-mail ou telefone da redação** (a Movepark não tem assessoria de imprensa; formulário, Instagram e SAC ficam fora), e a compra no WhitePress vem antes | Bandeira tem 6 matérias em 2026 e AS 29 com 386 domínios. É o link que sobe autoridade e a fonte que a IA cruza | 1 pauta por quinzena |
| 10 | **Perfis do Google dos parceiros:** URL limpa para o white-label ou a ficha, resposta a avaliação, fotos, "reserve pela Movepark" onde for verdade (Conteúdo 112) | google.com é a 2ª fonte da Bandeira na IA (86 menções). Os white-labels já aparecem em 1,1 em Viracopos pelo perfil | 1 parceiro por semana |
| 11 | **Ferramenta "Uber ou estacionamento" de verdade:** a rota existe sem conteúdo no HTML; usar o post de 23/11 e o motor para servir a conta por bairro pré-renderizada | Xpark ganha a consulta em 2º com a ferramenta | dev 2 dias |
| 12 | **Investigar a diferença celular x computador:** comparar as SERPs de computador de GRU e CNF (mapa, anúncios, quem entra), o LCP de computador da praça e o CTR por dispositivo | 5 a 25 posições de diferença, sem causa medida | 3h |
| 13 | **Marca:** ~~conferir `moveparkestacionamentos.com.br` e a página "MovePark Estacionamentos" no Reclame Aqui~~ conferido em 27/11/2026: é homônimo (CPP Estacionamentos Ltda, Guarulhos). Falta: cadastrar a Movepark no Reclame Aqui no próprio CNPJ, tirar "Movepark Estacionamentos" do `alternateName` da Organization (é o nome do homônimo) e desambiguar no `llms.txt`. Plano em [diretorios-gratuitos.md](./diretorios-gratuitos.md) | A IA mistura homônimo com a marca | 2h |
| 14 | **Página `/avaliacoes`** com avaliação de reserva real, só quando houver volume que se sustente (em 03/11 eram 54 reservas) | Xpark tem; sem volume vira promessa vazia | depois |
| 15 | **SEO dos white-labels (Conteúdo 105 a 114)** na ordem da spec | Os subdomínios dos parceiros já ranqueiam em 1º no Google pelo perfil, com HTML quase vazio | Pedro e Kallef |

### 4.1 Achados das rodadas de frescor (26/11/2026), sem dono ainda

Apareceram ao reescrever Guarulhos e Viracopos e ficaram de fora porque não são preço de concorrente:

| Achado | Onde | O que fazer |
|---|---|---|
| Tabelas com dado sem fonte: lotes de Viracopos (BR Parking, Yellow) listados como de Guarulhos, Aerovalet e Ponce Park como valet, endereço "Rua das Acácias, 500" | `guia-completo-sobre-o-aeroporto-de-guarulhos` | reescrever ou tirar as tabelas |
| "JF Parking" que não existe em nenhuma outra fonte, Garageinn "100% climatizado, 17°C", rastreio "Go2Park", seguro de R$ 50.000 do Virapark, notas divergentes | `guia-completo-estacionamento-aeroporto-viracopos` | auditar contra a ficha de cada unidade |
| meta_description diz "a partir de R$ 40,00", que é o preço do Virapark e não o do Bandeira (R$ 18,49) | `bandeira-park-viracopos`, gravado pela `20261201170000` | trocar pela diária do Bandeira |
| Garageinn com duas tabelas convivendo (20/10: R$ 398,30 / R$ 1.707,00; 12/11: R$ 321,30 / R$ 1.377,00) e restos da antiga ("R$ 810,00 em 30 diárias", "R$ 189,00 na semana" contra R$ 112,00 no mesmo texto) | `como-funciona...`, `como-pagar-mais-barato...`, `e-seguro...`, `onde-deixar...` | rodada da skill `frescor-de-preco` no Garageinn VCP |
| Multipark com números idênticos aos do Bandeira (R$ 13,31 a partir da 7ª diária, 7 = R$ 93,17), de 03/09 | posts de VCP | reconferir na fonte |
| KM64 com o site fora do ar (DNS) | ficha do lote | se continuar fora, o preço vence em 07/01/2027 e some sozinho |

### 4.2 Cuidado: push em rajada derruba a API (27/11/2026)

Entre 15h06 e 15h58 de 27/11 saíram 8 pushes de conteúdo seguidos. Cada push dispara três builds
(Workers Builds, CI e Lighthouse), e cada build pré-renderiza as páginas chamando `/rest/v1/faq`
milhares de vezes. Foram 126 mil requisições em uma hora, de 337 IPs do Cloudflare e da Azure, contra
umas 500 a cada 5 minutos no normal. Às 16h05 a API do Supabase passou a responder 522 para quase
tudo, inclusive `simulate_price` de cliente, e só voltou depois de reiniciar o projeto no painel,
perto das 17h35. O Postgres continuou de pé o tempo todo; quem travou foi a camada de acesso.

Regra da rotina: **conteúdo que vive no banco não precisa de push para publicar** (a fila de rebuild
faz isso sozinha). Junte os commits de uma rodada num push só. O conserto de fundo é o build buscar a
FAQ uma vez e reaproveitar, em vez de uma chamada por página.

## 5. Registro semanal

Uma linha por semana, sem apagar as anteriores. Números da segunda-feira.

| Semana | Top 10 (de 59) | CGH | VCP | GRU | CNF | CWB | Cliques 28d | Publicado | Fonte de terceiro | Nota |
|---|---|---|---|---|---|---|---|---|---|---|
| 23/11/2026 | 17 | 9,1 | 7,8 | 22,9 | 16,5 | 7,7 | 6.114 | `vale-a-pena-deixar-o-carro-no-aeroporto-ou-ir-de-uber`, `preco-estacionamento-aeroporto-ferias`, `voo-de-madrugada-guarulhos` | | Marco desta spec. Posição geral do GSC na cabeça; em VCP é "estacionamento viracopos" |
| 30/11/2026 | 14 | 9,4 | 7,8 | 23,3 | 17,5 | 7,7 | 5.996 | nada novo (os 3 posts de 23 e 24/11 já estão na linha anterior; 0 FAQ nova) | | Janela de 31/10 a 27/11, só 4 dias depois da anterior. Nenhuma cabeça mexeu mais de 2 posições; o placar caiu 3 porque "estacionamento aeroporto viracopos" (9,8 para 10,6) e dois termos de CNF com poucas impressões saíram do top 10. Auditoria de 23/11 falhou (issue #30 aberta) e a de hoje ainda não tinha rodado; publicação ok (0 pendentes, último build em 29/11), mas a issue #34 de publicação parada segue aberta. Preço pesquisado escondido (mais de 90 dias) em BSB (3), FLN, MCZ, CGB, LDB, JPA e REC, resolvido à tarde pela onda 2; à noite, só 3 lotes de VCP passavam de 60 dias. Publicado no próprio dia, depois da medição: o post da Conteúdo 93 (carro danificado) e a dona de preço de Confins (Conteúdo 56 e meta description). **Escolha da semana:** terça e quarta, o post da Conteúdo 94 (vaga coberta) e o item 3 da fila em Guarulhos; quarta, 5 FAQs de destino de Guarulhos; quinta, link e fonte de terceiro; quinta e sexta, os 3 lotes de VCP. A Conteúdo 95 (Carnaval 2027) foi para 07 a 09/12, para não somar três posts em sete dias |
| 04/12/2026 (revisao de sexta) | 12 | 9,7 | 8,0 | 21,4 | 19,6 | 7,8 | 5.964 | `carro-danificado-estacionamento-aeroporto` (30/11), `vaga-coberta-ou-descoberta-aeroporto` (02/12), 5 FAQs de Guarulhos (03/12); so o primeiro cai dentro da janela | pacoteturismobrasil.com.br (cita parceiros Movepark com preco de 13/10, sem link: pedido de credito em rascunho); musicnonstop.uol.com.br (cita "parceiro Movepark", linka so a Virapark); homonimo moveparkestacionamentos.com.br disputa a marca | Janela de 04/11 a 01/12. Placar 17 (28/10 a 24/11) para 14 (30/11) para 12. Sairam do top: "estacionamento aeroporto viracopos" (9,9 para 10,9, 3.294 impressoes), "estacionamento viracopos mais barato" (6,9 para 14,7), e tres de CNF com cerca de 20 impressoes ("confins preco", "melhor ... confins", "perto do aeroporto de confins"); entrou "qual o valor do estacionamento no aeroporto de confins" (9,2). O "mais barato" de VCP e efeito do white-label: na semana anterior o virapark e o garageinn.movepark.co apareciam em 1 a 3 pelo perfil do Google; a /mais-barato do movepark.co ficou estavel (8,1 para 8,4). Sinal real de queda e CNF: cabeca 16,6 para 19,6, a praca na propria URL de 14,1 para 17,1, computador 33,5; a dona da cabeca saiu em 04/12 e a leitura que vale e 28/12. GRU cabeca melhorou (23,2 para 21,4), mas o cluster barato e preco caiu ("diaria estacionamento guarulhos" 12,2 para 19,4); a mudanca de 03/12 so le em 21/12. CWB e CGH estaveis. **Fila:** nada muda de lugar |
| 07/12/2026 | 11 | 9,8 | 9,5 | 18,9 | 22,5 | 8,2 | 5.733 | nada novo desde a revisão de sexta (na janela entraram `carro-danificado-estacionamento-aeroporto` 30/11, `vaga-coberta-ou-descoberta-aeroporto` 02/12 e as 5 FAQs de GRU 03/12) | | Janela de 08/11 a 05/12 (último dia final). Placar 12 para 11: saíram "estacionamento dentro do aeroporto viracopos" (7,4 para 10,1) e "estacionamento perto do aeroporto de congonhas" (8,2 para 10,0). GRU cabeça melhorou de novo (21,4 para 18,9, impressões 1.238 para 1.943; celular 13,8, computador 28,5). VCP cabeça caiu (8,0 para 9,5): por página, depois da troca do title de 27/11 a praça passou a responder "estacionamento viracopos" (10,9, 768 imp de 28/11 a 05/12; antes não aparecia entre as 6 primeiras) e a ficha do Virapark perdeu o termo (8,7 com 911 imp para 6,7 com 190): a praça tomou o lugar da ficha numa posição pior. É a semana 2 de 4 da leitura do item 4. CNF cabeça 19,6 para 22,5 (computador 37,8); a leitura que vale é 28/12. CGH 9,7 para 9,8 e CWB 7,8 para 8,2, estáveis. Publicação ok (0 pendentes, último build 06/12 00h04); auditoria de 30/11 com sucesso. **Fila (aprovada em 07/12):** semana de 07/12 abaixo |
| 11/12/2026 (revisão de sexta) | 10 | 10,2 | 10,5 | 19,0 | 27,3 | 8,4 | 5.529 | `estacionamento-aeroporto-carnaval` (Conteúdo 95) e 5 FAQs de destino de Congonhas (09/12, 10h22), meta_title de Congonhas no ar ("Estacionamento Aeroporto Congonhas (CGH): preços de hoje"). Fora da rotina, também entraram em 09 e 10/12: `van-estacionamento-desembarque-guarulhos`, `viajar-com-crianca-de-carro-para-o-aeroporto`, `como-escolher-site-de-reserva-de-estacionamento`, `nota-fiscal-estacionamento-aeroporto-viagem-a-trabalho`, `deixar-o-carro-15-dias-no-aeroporto-viagem-internacional` e `valet-no-aeroporto-como-funciona-e-quando-compensa`. Quase nada disso cai na janela | Fila #10 (perfil do Google da Virapark) travada: falta acesso ao Perfil da Empresa. Pronta como alternativa: a correção do preço da Virapark no Carpe Mundi (tabela de 10/11; desde 03/12 o motor cobra R$ 24,90 por dia a partir de 15 diárias), pelo pedido 1909253 do WhitePress. Nada foi enviado | Janela de 12/11 a 09/12 (último dia final em 11/12). Placar 11 (07/12) para 9 (09/12) para 10. Entre segunda e hoje saíram "estacionamento viracopos" (9,5 para 10,5) e "valor do estacionamento no aeroporto de confins" (9,9 para 16,8, 37 imp), e entrou "estacionamento perto do aeroporto de curitiba" (13,2 para 5,9, 49 imp). CGH (controle) foi de 1/3 para 0/3: a cabeça foi de 9,8 para 10,2 e "perto do aeroporto de congonhas" de 9,3 para 11,2. O title novo e as FAQs de 09/12 só pesam na janela a partir da semana que vem. **CNF cai pela 3ª semana**: a cabeça foi de 19,6 para 22,5 e agora 27,3 (celular 14,6, computador 42,9), e "diaria estacionamento aeroporto de confins" foi de 17,1 para 25,8. GRU 18,9 para 19,0 e CWB 8,2 para 8,4, estáveis. VCP 9,5 para 10,5 ("estacionamento aeroporto viracopos" 12,2 para 13,8), semana 3 de 4 do item 4. Santos Dumont 6,9 para 9,3 (553 imp). Brasil, por dia, todas as consultas: posição média de 8,8 a 8,8 (01 a 03/12) e de 10,3 a 15,0 (04 a 09/12), com impressões estáveis. É um sinal do site inteiro para olhar na segunda. Publicação ok: 0 pedidos pendentes, último disparo 11/12 às 07h53. Abertos: a ação de link (compra do guarulhoshoje.com.br no WhitePress, R$ 1.682,45, espera revisão do Diego e o depósito). **Fila:** nada muda de lugar. Sugiro discutir na segunda se a leitura de CNF fica em 28/12 |
| 14/12/2026 | 10 | 10,0 | 11,0 | 19,4 | 28,1 | 8,4 | 5.518 | `estacionamento-aeroporto-carnaval`, `van-estacionamento-desembarque-guarulhos`, `viajar-com-crianca-de-carro-para-o-aeroporto`, `como-escolher-site-de-reserva-de-estacionamento`, `nota-fiscal-estacionamento-aeroporto-viagem-a-trabalho`, `deixar-o-carro-15-dias-no-aeroporto-viagem-internacional` (09/12), `valet-no-aeroporto-como-funciona-e-quando-compensa` (10/12) e 5 FAQs de Congonhas (09/12); já anotados na revisão de sexta, nada novo depois de 10/12 | | Janela de 14/11 a 11/12. Nenhuma cabeça mexeu mais de 2 posições contra a revisão de sexta (CNF 27,3 para 28,1, VCP 10,5 para 11,0, CGH 10,2 para 10,0, que voltou ao top 10 do controle), mas contra a segunda passada CNF caiu 5,6 (22,5 para 28,1; computador 43,7) e é a 4ª semana seguida de queda; auditoria: o último run é de 08/12 com sucesso e o de hoje ainda não aparecia na API às 9h40; publicação ok (0 pendentes, último build 13/12 às 09h10); nenhuma praça com preço escondido, só 1 lote de CGH passou de 60 dias (o Congonhas Park, vence em 07/01/2027) |
| 15/12/2026 (rodada manual de terça) | 10 | 10,2 | 11,0 | 19,1 | 28,4 | 8,3 | 5.490 | nada novo desde 10/12 (os 7 posts de 09 e 10/12 e as FAQs de Congonhas já estão nas linhas anteriores; 6 FAQs criadas nos últimos 7 dias) | | Janela de 16/11 a 13/12, só 2 dias depois da linha de 14/12, então nenhuma cabeça mexeu mais de 2 posições (CNF 28,1 para 28,4, computador 43,3; GRU 19,4 para 19,1; CGH 10,0 para 10,2). Auditoria de hoje (15/12, 09h22 UTC) com sucesso. Publicação ok agora (0 pendentes, último build 15/12 às 22h48 UTC), mas a issue #42 "A publicação automática do site está parada", aberta hoje às 15h20 UTC, segue aberta e precisa ser conferida e fechada; a #43 (CI da main travado) também está aberta. Nenhuma praça com preço escondido; só o Congonhas Park (CGH) passa de 60 dias e vence em 07/01/2027 |
| 18/12/2026 (revisão de sexta) | 10 | 10,4 | 11,3 | 20,1 | 31,1 | 8,4 | 5.397 | publicados em 18/12 na mesma rodada: guia VCP (`20261218160000`), fila #7 Santos Dumont (`20261218160100`) e 5 FAQs de VCP em pt/en/es (`20261218160200`); pedido R1/R2 de código pronto. Fora da rotina: `20261216170000` (FAQ VCP com preço pesquisado da Aerovalet, 16/12) e `20261217190000` (posts e FAQs de GRU na tabela de 17/12 da Pare Seguro, 17/12) | Melhores Destinos (página de Guarulhos, editores@melhoresdestinos.com.br): rascunho de e-mail aprovado em 17/12 e pronto para o Diego enviar; Carpe Mundi fora da semana | Janela de 19/11 a 16/12 (último dia final em 18/12). Placar estável em 10/59 (GRU 0/15, VCP 1/14, CNF 1/16, CWB 8/14, CGH 0/3), sem entradas nem saídas. Na janela de 28d, CNF segue piorando (27,3 na sex 11/12 → 28,2 na seg 14/12 → 31,1 hoje; computador 44,8), GRU foi de 19,5 para 20,1 (computador 32,3), VCP curta de 11,0 para 11,3 ("estacionamento aeroporto viracopos" 15,0 para 16,1), CGH 10,2 para 10,4 e CWB 8,3 para 8,4; Fortaleza melhorou (19,1 para 15,6). Sinal diário positivo: a posição média diária do site inteiro (Brasil) voltou ao patamar de 01–03/12 — saiu de 10,2–15,0 (04–13/12) para 9,5 (14/12), 9,9 (15/12) e 8,4 (16/12), com CGH em 4,4 (200 imp.) e VCP em 9,2 em 16/12. Publicação ok agora (0 pendentes, último build 17/12 às 22h52 BRT), mas a issue #45 (aberta em 17/12 às 21h20 BRT por deploy_atrasado) segue aberta para conferência e fechamento. Link: compra do guarulhoshoje.com.br no WhitePress segue aguardando revisão do Diego e depósito (leitura de preços da Pare Seguro vence em 22/12). **Fila:** nada muda de lugar; na segunda 21/12 vence a leitura oficial de GRU (mudança de 03/12) |

Semana de 07/12/2026 (aprovada em 07/12):
- 08 e 09/12, post: Conteúdo 95, Carnaval 2027.
- 08 e 09/12, página dona: fila #4 Congonhas (controle do molde). meta_title hoje nulo; proposta "Estacionamento Aeroporto Congonhas (CGH): preços de hoje de N opções", N e menor diária via simulate_price no dia; primeira frase do intro com o termo exato. Topo acima da dobra (nota do Google e quem opera) fica como pedido para o dev. Medir por 4 semanas.
- 09/12: 5 FAQs de destino de Congonhas (hoje 11), de perguntas reais (GSC, PAA, autocomplete), com en e es, começando por "perto do aeroporto de congonhas".
- 10/12, link: fila #9, pauta de férias de janeiro e Carnaval com o índice de preços (Conteúdo 71); cobre a ação de quinta atrasada (e-mail Agência Brasil não enviado, kit valia até 05/12).
- 10/12, fonte de terceiro: fila #10, perfil do Google da Virapark.
- 11/12: revisão.
- Fora da semana: GRU lê 21/12, CNF 28/12, VCP item 4 ~25/12. Não entram: #5 Semrush, #8 conector-claude, #12 celular x computador.

FAQs da quarta, semana de 30/11/2026 (publicadas em 03/12, migration `20261211150000`): 5 de
Guarulhos, escopo `destination`, com en e es. Terminal 2 e "quanto tempo posso deixar o carro" vieram
do "Pessoas também perguntam" do Google; Terminal 3 (preço), "mais próximo" e "longa permanência",
de consultas do GSC sem página que respondesse ("estacionamento terminal 3 guarulhos preço", 72
impressões, posição 16). Atendimento e Mia não tinham pergunta de Guarulhos. Distância de parceiro
em FAQ usa a mesma régua da página (até o ponto do destino), porque é ela que `lint:distancias`
confere: distância por terminal, como a dos posts, reprova o guarda.

Placar de IA de 28/11/2026: Movepark 17, Bandeira Park 21, Xpark 5 em 36 células ([CSV](dados/placar-ia/placar-2026-11-28.csv)). Medidos Gemini, Google visão geral e Google Modo IA; ChatGPT e Perplexity estavam deslogados e o envio no Claude não disparou, então ficaram sem medida.

Placar de IA de 13/12/2026: Movepark 23, Bandeira Park 21, Xpark 5 em 36 células ([CSV](dados/placar-ia/placar-2026-12-13.csv)). Mesmos três motores medidos de 28/11 (Gemini, Google visão geral e Google Modo IA), então a comparação é direta: Movepark 17 para 23, Bandeira Park estável em 21, Xpark estável em 5. Quase todo o ganho veio do Gemini (5 para 9). ChatGPT e Perplexity seguem deslogados; no Claude a consulta foi enviada, mas a resposta ficou travada em "running" e a conexão com o Chrome caiu várias vezes, então ficou sem medida.

## 6. Metas

Somam-se às das specs de conteúdo e de backlinks, sem trocá-las.

| Métrica | 26/11/2026 | 28/02/2027 | 31/05/2027 |
|---|---|---|---|
| Cabeças (CGH, VCP, GRU, CNF, CWB) com URL da Movepark no top 3 do Semrush | 0 de 5 no retrato do Firecrawl (o Semrush marca CGH e CWB em 1º; ver seção 7) | 2 de 5 | 4 de 5 |
| Posição geral no GSC da cabeça de GRU | 22,9 | até 10 | até 5 |
| Termos da meta no top 10 | 17 de 59 | 25 de 59 | 35 de 59 |
| Menções em IA no Semrush | 38 (Bandeira 174) | 80 | acima da Bandeira |
| Placar manual de IA, Movepark contra Bandeira + Xpark | 12 contra 21 (28/08) | empate | à frente |
| Matérias de imprensa com link no ano | 0 encontradas | 3 | 8 |

## 7. Cuidados de leitura

- **Semrush e Search Console discordam na cabeça.** O Position Tracking marca Congonhas e Curitiba
  em 1º (retrato de um dia, uma localização), o GSC dá 9,1 e 7,7 (média de todas as buscas) e o
  Firecrawl deu 7 e 8. O GSC é o que manda para tendência; o Semrush, para saber se o retrato do
  topo mudou.
- **O white-label conta no Search Console.** A propriedade `sc-domain:movepark.co` inclui
  `virapark.movepark.co` e os outros subdomínios, que aparecem em 1,1 pelo perfil do Google. Não
  somar isso à posição do `movepark.co`.
- **Indício Bandeira e Xpark do mesmo grupo** (selo "Parceiro Xpark", link da página de Congonhas
  da Bandeira para o comparador da Xpark): segue sendo indício e não vai para texto publicado.
- **Nada de comparar parceiro com concorrente pelo nome** em página da Movepark só porque a
  Bandeira faz. Em site de parceiro a regra é não citar concorrente nenhum.
