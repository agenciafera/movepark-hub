# Rotina mensal de frescor das páginas de cabeça

**Status:** primeira rodada executada em 17/09/2026; rodada extra em 19/10/2026, puxada pela virada de fim de ano de GRU e CGH; rodada de outubro executada em 03/11/2026 (GRU, CGH, CWB e VCP)
**Atividade:** [Conteúdo 38, rotina mensal de carimbo e valores](https://app.clickup.com/t/86ak6hdhe)
**Depende de:** [plano-conteudo-aeroportos.md](./plano-conteudo-aeroportos.md) (Defesa), [canonicalizacao-gru-cwb.md](./canonicalizacao-gru-cwb.md), [baseline-search-console.md](./baseline-search-console.md)

## Por que existe

Conteúdo de preço apodrece, e o modelo trata número sem data como possivelmente velho. A rotina
existe para que o frescor seja fato verificável, e não promessa: toda cifra publicada carrega a data
em que foi apurada, e a data acompanha a revisão do parceiro.

## O que a rodada de 17/09/2026 encontrou

### Passo 1: quem revisou tabela desde a última rodada

`destination_price_freshness(<slug>)` responde isso sem abrir o Manager. Em 17/09/2026:

| Praça | Tabela do parceiro mudou em | Situação |
| --- | --- | --- |
| Guarulhos (GRU) | 11/09/2026 | revisou depois da última rodada |
| Congonhas (CGH) | 11/09/2026 | revisou depois da última rodada |
| Confins (CNF) | 10/09/2026 | revisou depois da última rodada |
| Tietê | 12/08/2026 | sem mudança |
| Afonso Pena (CWB) | 10/08/2026 | sem mudança |
| Viracopos (VCP) | 10/08/2026 | sem mudança |

Praça que não revisou tabela não precisa de texto novo, só de conferência. Praça que revisou tem
todas as cifras do acervo dela vencidas até prova em contrário.

### Passo 2: o que foi corrigido nas páginas que citam R$

Em Guarulhos, seis páginas foram atualizadas para a tabela de 17/09/2026. Quatro já tinham sido
corrigidas na entrega do Conteúdo 31 (preço, barato, proximidade e segurança) e duas entraram
nesta rodada:

| Página | O que estava publicado | O que passou a valer |
| --- | --- | --- |
| `guia-atualizado-5-melhores-opcoes-...-guarulhos-em-2024` | semana descoberta de R$ 132,30 no Aeropark e R$ 111,30 no Aerovalet, coleta de 27/08 | R$ 93,17 nos dois, porque de sete diárias em diante as tabelas ficaram iguais |
| `estacionamento-gru-airport-guia-completo-...` | tarifa do oficial inventada e sem data ("Premium cerca de R$ 120/dia", "Econômico a partir de R$ 70/dia"), mais "quatro terminais" | tabela real do operador por setor, com data, e três terminais |

O segundo caso é o mais grave e vale a regra: **tarifa de terceiro sem data nem fonte é invenção com
cara de dado**, e ela sobreviveu a duas consolidações. A busca por faixa de valor ("R$ 70 a R$ 120
por dia") não existia em nenhuma tabela do aeroporto.

A mesma página ganhou link para as três páginas por terminal, o que resolve o risco de ela disputar
a consulta de terminal com as novas.

### Passo 3: o carimbo automático está de pé

O carimbo do Conteúdo 26 funciona e dispensa trabalho manual. Conferido no ar em 17/09/2026:

- Em post que publica preço, a linha sai como `Preços conferidos no motor de reservas em 11/09/2026`,
  que é a data da revisão do parceiro, e não a data em que o texto foi editado.
- Em post sem cifra (`guia-completo-sobre-o-aeroporto-de-guarulhos`), a linha não aparece.
- O `dateModified` do `BlogPosting` sai como a maior data entre a edição do texto e a tabela.

Ou seja, o passo 3 da rotina deixou de ser editorial. O que resta é conferir se o carimbo aparece,
não escrever a data à mão.

### Passo 4: as páginas que mais caíram de posição

Comparação das duas janelas de 15 dias que já estavam coletadas, 12 a 26/08 contra 31/08 a 14/09,
filtrando páginas com pelo menos 30 impressões na janela anterior (227 páginas comparáveis):

| Página | Posição antes | Posição depois | Impressões | Leitura |
| --- | --- | --- | --- | --- |
| `/p/nationpark/aeroporto-afonso-pena/covered` | 13,1 | 79,0 | 206 para 3 | queda esperada: caminho legado que responde 301 |
| `/estacionamento-mais-barato/<gru>` | 41,9 | 77,1 | 81 para 179 | impressão subiu e posição caiu: passou a aparecer para consulta mais ampla |
| `/blog/aeroporto-afonso-pena-5-melhores-opcoes-...` | 20,1 | 50,0 | 361 para 43 | queda esperada: slug consolidado em 28/08 |
| `/blog/onde-estacionar-proximo-ao-aeroporto-de-viracopos/` | 22,9 | 50,4 | 374 para 63 | queda esperada: slug consolidado |
| `/blog/as-melhores-estrategias-para-economizar-...` | 72,2 | 98,0 | 223 para 1 | queda esperada: slug consolidado |
| `/faq/quanto-custa-estacionar-no-aeroporto-de-guarulhos` | 34,4 | 53,4 | 548 para 770 | página viva, impressão subindo: a analisar na próxima rodada |
| `aeropark.movepark.co/aeroporto-guarulhos/vaga-coberta` | 9,1 | 27,1 | 344 para 41 | subdomínio de white-label, fora da superfície de SEO |
| `/blog/guia-completo-sobre-o-aeroporto-de-guarulhos/` | 12,9 | 28,1 | 211 para 109 | **queda real em página viva**, candidata a revisão |

A leitura que importa: **cinco das oito maiores quedas são de URL que a consolidação mandou para
301**, e isso é a promessa se cumprindo, não um problema. O relatório do `seo:gsc-comparar` mostra o
outro lado da mesma moeda: as donas subiram de 12.649 para 19.660 impressões, e os redirecionados
caíram de 8.288 para 3.222.

Nos 12 clusters de cabeça, 10 ganharam posição. Os dois que perderam:

- **GRU proximidade**, de 43,8 para 51,7, com 247 impressões a menos. É o único cluster de cabeça
  com queda de impressão na janela, e tem dono: a âncora foi reescrita em 17/09 com a tabela nova.
- **CWB barato**, de 9,0 para 11,9, mas com 34 impressões a mais.

### Passo 5: consolidação, e por que ela não foi executada

A rotina pede quatro consolidações por mês. Os quatro pares candidatos existem, mas medi os dois
lados antes de mexer, e **em todos eles o post antigo é o que tem tráfego**:

| Praça | Candidato antigo | Impressões | Candidato novo | Impressões |
| --- | --- | ---: | --- | ---: |
| CGH | `top-3-estacionamentos-do-aeroporto-de-congonhas` | 1.463 | `estacionamento-barato-aeroporto-congonhas` | 115 |
| NVT | `top-3-estacionamentos-do-aeroporto-de-navegantes` | 1.325 | `melhores-precos-de-estacionamento-...-navegantes` | 20 |
| CNF | `top-3-estacionamentos-do-aeroporto-de-confins` | 689 | `estacionamento-mais-barato-no-aeroporto-de-confins` | 262 |
| VCP | `estacionamento-aeroporto-viracopos-vcp-guia-completo-...` | 4.775 | `quais-os-melhores-estacionamentos-...-2024` | 307 |

Consolidar "o antigo no novo", que é o reflexo natural, jogaria fora de 689 a 4.775 impressões por
par. É exatamente a inversão que a revisão de 28/08 apontou em CWB, quando uma dona de 891 cliques
tinha sido absorvida por uma de 1 clique.

Por isso a decisão foi **medir e devolver**: as quatro praças acima são de outras pessoas, e a
eleição do vencedor é delas. O que esta rodada entrega é o número que decide, não o redirect.

## O que a rodada de 19/10/2026 encontrou

Rodada fora do calendário, puxada pela virada de fim de ano (Marés 12): Aeropark e Aerovalet
viraram em 19/10/2026, em GRU e CGH, e a Plenty Park em 16/10/2026, em CGH, com vigência até
31/01/2027. As FAQs das duas praças já tinham sido trocadas no mesmo dia (`20261130140000` e
`20261130150000`). Os posts ficaram para cá porque são retrato datado: a virada não os torna
falsos, só velhos. Esta rodada fez só os passos 1 a 3; GSC e consolidação ficam para a mensal de
novembro.

### Passo 1: quem revisou tabela

`destination_price_freshness` em 19/10/2026: Guarulhos às 17h56 e Congonhas às 18h05, as duas
depois do espelho do WL. Os posts citavam três datas de motor velhas: 11/09 e 17/09 (GRU), 05/09,
10/08 e 11/09 (CGH), e um deles ainda trazia preço de agosto.

### Passo 2: 15 posts, 31 corpos, 305 trechos

Uma varredura por regex com os valores antigos em todo `blog_post` publicado achou os 14 posts da
atividade e mais dois. Um entrou na rodada (`aeroporto-de-congonhas-informacoes-completas`, com a
diária de agosto). O outro ficou de fora de propósito (ver "O que ficou aberto").

| Praça | Posts | Com tradução en/es |
| --- | --- | --- |
| GRU | preço, barato, proximidade, segurança, GRU Airport, guia de 5 opções, Aeropark coberta, Terminal 1, 2 e 3 | GRU Airport, guia de 5, Aeropark, T1, T2, T3 |
| CGH | preço, barato, deixar o carro, top 3, informações completas | top 3, informações completas |

**Toda cifra saiu do `simulate_price`.** Uma calculadora consultou o RPC ao vivo para 1 a 31
diárias, nas oito vagas das duas praças, com o balcão (`old_price`). Diferença, percentual e
degrau foram calculados sobre essa saída, e um verificador conferiu que todo R$ novo nos textos é
preço, valor por dia ou balcão do motor, valor do oficial, ou a diferença entre dois deles. O bloco
"Os pátios do ... em números" é a saída de `bun run lint:bloco-fato -- --print GRU`, colada sem
mexer.

**O que mudou de sentido, e não só de número:**

- **GRU: as tabelas deixaram de ser iguais.** De 11/09 a 19/10, Aeropark e Aerovalet cobravam o
  mesmo de sete diárias em diante, e uma dúzia de frases dependia disso ("empata", "a proximidade
  sai de graça", "Aerovalet ou Aeropark: R$ X"). Agora o Aerovalet sai mais barato em todas as
  durações, nos dois tipos de vaga, e a proximidade do Aeropark tem preço: R$ 14,00 a mais em 7
  diárias e R$ 90,00 em 30, na descoberta. As linhas "Aerovalet ou Aeropark" foram separadas.
- **GRU: o degrau mudou de lugar.** "Na véspera do degrau, um dia a mais sai mais barato" vale em
  12→13 e 17→18 na Aerovalet (as duas vagas) e só em 17→18 na coberta do Aeropark. Na descoberta
  do Aeropark não existe mais (13 diárias custam R$ 6,90 a mais que 12). O de 6→7 sumiu. A
  atividade dizia que os degraus de 12/13 e 17/18 continuavam; vale só na Aerovalet.
- **GRU: o oficial voltou a ganhar no mês.** Em 30 diárias, o Standard (R$ 505,00, tabela de
  17/09/2026) fica abaixo de três das quatro vagas dos parceiros. Só a descoberta da Aerovalet
  (R$ 447,00) segue abaixo, por R$ 58,00. Na quinzena a economia caiu de 68% para 50,3% (Aerovalet)
  e 40,9% (Aeropark). Nos posts do T1 e do T2, o caso "estadia de um mês" saiu da seção "quando o
  oficial não compensa" e entrou "viagem de quinze dias" no lugar.
- **GRU: o valet passou do Premium.** Em 15 diárias, o valet (R$ 692,90) custa R$ 82,90 a mais que
  o Premium do T2/T3. O post do T3 dizia que "até o valet do parceiro sai mais barato que o oficial
  daqui"; a frase se inverteu.
- **CGH: os parceiros deixaram de ser os baratos.** Aerovalet de R$ 32,90 para R$ 42,90 a diária e
  Plenty de R$ 29,90 para R$ 39,90. A Plenty fica mais barata de 3 a 12 e de 15 a 17 diárias, e de
  18 em diante os dois cobram o mesmo (R$ 1.077,00 em 30). "O Aerovalet tem o menor custo por dia
  da região" caiu. No post "barato", o Aerovalet saiu do top 5 e nenhum parceiro lidera faixa: o
  número aponta para o pacote do oficial (3 a 10 diárias, com vaga promocional), o The Parking e o
  pacote do Express Parking. O texto diz isso como é. O que o parceiro entrega de fato (vaga
  coberta, 24 horas, distância) continua dito.

**O que não mudou:** a tarifa do oficial (GRU, tabela do operador de 17/09/2026; CGH, Estapar de
05/09/2026) e os preços de lote sem contrato ficaram com a data deles, inclusive onde eram iguais
aos da tabela velha dos parceiros (Bandeira Park e MultiPark em GRU). Comparação de datas
diferentes vem com as duas datas escritas, e as frases "conferido na mesma data" viraram a data do
oficial por extenso.

**Gravação:** migration `20261130160000_blog_frescor_virada_fim_de_ano.sql`, com `replace()` só nos
parágrafos que mudaram. O gerador conferiu que a sequência reproduz o texto revisado byte a byte e
que uma segunda passada não muda nada. A trava do fim aborta se sobrar, em qualquer idioma, valor
ou data que sumiu do texto revisado.

Com 348 KB, a migration não cabe inline no `apply_migration` do MCP. O banco leu o arquivo do
commit fixo por `pg_net` (o repo é público, então `raw.githubusercontent.com/<sha>/...` responde
sem token), e o `apply_migration` só fez `execute` do conteúdo depois de o md5 bater com o do repo.
Conferência depois de aplicar: os 31 corpos e os metadados lidos de volta pela API são idênticos,
byte a byte, ao texto revisado.

### Passo 3: o carimbo

O `blog_post` dispara o rebuild sozinho e `site_rebuild_health()` estava `ok` em 19/10. A linha
`Preços conferidos no motor de reservas em 19/10/2026` passa a sair nos posts com preço no build
seguinte.

### O que ficou aberto

- **O post de preço de Curitiba compara com Guarulhos** ("a semana descoberta custava R$ 118,30
  em Curitiba e R$ 93,17 em Guarulhos", em 17/09/2026). Ficou de fora porque Nation e Abba viram em
  26/10, e refazer o lado de GRU agora deixaria a comparação com duas datas por uma semana. Entra
  na rodada da virada de Curitiba.
- **O preço de terceiros relido em 09/10** (`20261129140000`) não foi levado aos posts. Em CGH a
  MultiPark passou de R$ 40,00 para R$ 39,00, por exemplo. O post segue certo com a data de 05/09,
  mas a página do destino mostra o número de 09/10. É trabalho da mensal de novembro.
- **Fato de ficha divergente no post `aeropark-descubra-...-vagas-cobertas`**, achado na revisão e
  fora do escopo de preço: o FAQ diz "a 2,7 km do terminal" (a ficha mede 1,88 km), e o corpo diz
  van "a cada 10 minutos" e "a 15 minutos do GRU" (a ficha declara 30 e 10). O post não é dona, então
  o `lint:bloco-fato` não o confere.
- **`blog_post_i18n` não tem trigger de rebuild.** Trocar só a tradução não publica sozinho. Aqui
  não fez diferença porque o pt mudou junto, mas a regra do `CLAUDE.md` pede o trigger em toda
  tabela pré-renderizada. **Fechado em 03/11/2026** (`20261201160000`, ver abaixo).

## O que a rodada de outubro encontrou (03/11/2026)

Atividade: [Conteúdo 38, rodada de outubro/2026](https://app.clickup.com/t/86akkpq61). Saiu em 03/11
porque a virada de Curitiba (27/10) e a tabela nova da Aerovalet (28/10) caíram no fim do mês.

### Passo 1: quem revisou tabela

`destination_price_freshness` em 03/11/2026, e o que de fato mudou, lido do histórico do espelho
(`pricing_mirror_run`, `before` e `after` de cada vaga):

| Praça | Mudou em | O que mudou |
| --- | --- | --- |
| GRU | 28/10/2026 | Aerovalet descoberta e coberta, tabela alinhada ao Bandeira Park ([card](https://app.clickup.com/t/17tn9e9ugp1)): faixas 1-6 / 7-16 / 17-29 / 30+, descoberta de R$ 16,90 a R$ 6,90 por dia, coberta de R$ 19,90 a R$ 8,90. A diária avulsa de R$ 18,49 deixou de existir. Aeropark e valet seguem na tabela de 19/10 |
| CGH | 28/10/2026 | Aerovalet coberta, mesmas faixas: de R$ 28,90 a R$ 14,90 por dia (era de R$ 42,90 a R$ 35,90). Plenty Park segue na de 16/10 |
| CWB | 27/10/2026 | Abbapark e Nationpark, as três vagas de cada (virada de fim de ano), alta de R$ 2,00 a R$ 6,00 por dia |
| VCP | 20/10/2026 | Virapark de R$ 28,90/R$ 24,90 para R$ 32,90/R$ 29,90 por dia (dia avulso segue R$ 40,00); Garageinn de R$ 45,90 para R$ 56,90 da segunda diária em diante (primeira segue R$ 59,99) |
| CNF | 06/10/2026 | BePark só estendeu a tabela além de 31 diárias; nada até 31 mudou, e os posts seguem certos |
| Tietê | 12/08/2026 | sem mudança |

`price_updated_at` sai de `mirror_sampled_at`, que o espelho só reescreve quando o fingerprint da
regra muda (ver [indice-precos.md](./indice-precos.md)). Por isso a data é confiável como "mudou de
verdade", e o `before`/`after` do espelho diz exatamente quais valores sumiram.

### Passo 2: 24 FAQs e 45 posts, 255 campos

A varredura comparou todo R$ publicado (pt, en, es; corpo, resumo, `meta_description`, `answer`)
com a curva antiga e a nova de cada vaga, de 1 a 31 diárias, online e balcão. Achou valor vencido
em 24 FAQs e 47 posts, com cerca de 1.900 ocorrências (parte delas falso positivo, como tarifa do
oficial que coincide com um número antigo de parceiro).

A reescrita foi feita em sete pacotes por praça, com a mesma ficha de preço para todos (o
`simulate_price` de 1 a 31 diárias lido em 03/11, com a data de cada tabela) e um verificador que
lista, campo a campo, todo R$ que só existe na tabela antiga. Os resíduos que ficaram foram
conferidos um a um: são tarifa do oficial ou de terceiro, diferença calculada que coincide com um
total antigo, ou número novo de uma praça igual a um antigo de outra.

| Pacote | Campos | O que mudou de sentido |
| --- | ---: | --- |
| FAQs das quatro praças | 84 | Em CGH a menor diária passa a ser a da Aerovalet (R$ 28,90), não a do The Parking, e ela fica abaixo da Plenty em toda duração; em GRU o parceiro ganha do oficial desde o primeiro dia e as duas vagas da Aerovalet ficam abaixo do Standard no mês; em CWB a Abbapark deixa de empatar com a Área C do oficial e com o Hangar Vip; em VCP a queda por duração encolhe (Virapark 25%, Garageinn 5%) |
| GRU, lote 1 (barato, preço, T1, Aeropark coberta, segurança, proximidade) | 19 | Trocar de pátio vira a segunda maior alavanca de economia; ficar mais perto (Aeropark) custa R$ 56,00 na semana e R$ 330,00 no mês; no mês, as duas vagas da Aerovalet ficam abaixo do Standard |
| GRU, lote 2 (T2, T3, GRU Airport, 5 opções, guia do aeroporto, mensal) | 36 | O mensal ainda estava em setembro e foi trazido inteiro para as tabelas vigentes; "os dois parceiros cobram igual de sete diárias em diante" saiu; a pegadinha do degrau passa a ser 6 diárias custarem mais que 7 |
| CGH e posts de várias praças (convênio, quanto custa) | 27 | A Aerovalet volta ao top 5 do post barato, em 2º; "empate de R$ 1.077,00 no mês" e "Plenty mais barata na semana" saíram; em VCP o mês no Virapark passa dos dez dias no oficial |
| CWB | 26 | O parceiro passa a sair R$ 75,00 mais caro que a Área C do oficial em 15 diárias; a comparação Curitiba x Guarulhos (que ficou aberta em 19/10) foi refeita com as duas tabelas vigentes, e a diferença do mês vira cerca de três vezes |
| VCP, dois lotes | 63 | O Virapark cai no ranking de 7 diárias (Yellow e Aeroparking ficam à frente); a tese "reservar online é a maior economia" caiu; a vaga coberta do Virapark só ganha do bolsão F a partir do 7º dia |

Em todos os posts, o bloco "Os pátios do ... em números" foi trocado pela saída de
`bun run lint:bloco-fato -- --print <PRAÇA>`, sem edição. Data de preço de oficial e de terceiro
ficou como estava; frase que compara datas diferentes passou a escrever as duas.

**Dois erros antigos corrigidos de passagem**, porque a frase ficaria falsa de qualquer jeito: os
posts `garageinn-viracopos` e `viracopos-aeroparking` diziam que a diária do Garageinn cai "a partir
da sétima" (o motor mostra a queda na segunda), e `estacionamento-dentro-do-aeroporto-de-viracopos`
dava o preço de balcão do Virapark como se fosse o online.

**Gravação:** `20261201170000_frescor_outubro_quatro_pracas.sql`, 1,7 MB, com cada campo trocado
inteiro e só se o `md5` ainda for o do texto lido em 03/11 (senão a migration aborta e nada é
gravado). Aplicada por `pg_net` a partir do commit `936027ee`, com trava de md5 do arquivo, como na
rodada de 19/10. Conferência depois de aplicar: os 255 campos lidos de volta pela API são
idênticos, byte a byte, ao texto revisado.

### Passo 3: o carimbo e a publicação

`20261201160000_traducoes_disparam_publicacao.sql` deu a `blog_post_i18n` e `faq_i18n` o trigger
`<tabela>_site_rebuild` que faltava, antes da migration de conteúdo. A migration de conteúdo é um
`do` com 255 `update`, e cada um enfileira um pedido: `site_rebuild_health()` acusa `fila_grande`
(255 contra o limite de 250) até o cron despachar, e aí o pg_cron coalesce tudo num build só. Em
03/11 isso levou quatro minutos: aplicada às 11h43, despachada às 11h47 com o Deploy Hook
respondendo 200, e o alarme voltou a `ok`.

### Passo 4: quedas de posição

Coleta nova: `docs/specs/dados/gsc-baseline-2026-10-31` (17 a 31/10/2026), comparada com a de 31/08
a 14/09. O site cresceu: de 205.892 para 236.547 impressões e de 1.971 para 2.926 cliques. Nos 12
clusters de cabeça, 10 ganharam posição; GRU deu o maior salto (preço de 39,9 para 23,1, barato de
38,4 para 17,1, proximidade de 51,7 para 28,1). Perderam CNF barato (9,4 para 13,3, com mais
impressões) e, por menos de uma posição, CWB proximidade.

Das 447 páginas comparáveis (30 impressões ou mais antes), 219 caíram mais de 5 posições ou
perderam metade das impressões. 91 respondem 301 (consolidação, esperado), e boa parte das 128 que
respondem 200 são âncoras `#secao-...` que o Google deixou de listar à parte. As quedas de página
viva que importam, lidas por consulta em `consulta-por-pagina.csv`:

| Página | Antes | Depois | Leitura |
| --- | --- | --- | --- |
| `/blog/estacionamento-aeroporto-viracopos-vcp-guia-completo-...` (dona de preço de VCP) | 10,0 · 4.775 imp. | 21,0 · 366 | perdeu as consultas genéricas ("estacionamento viracopos", "estacionamento aeroporto campinas") para a ficha do Virapark, e as de marca (Estapar, Yellow) para os posts por lote. A praça caiu de 35.787 para 32.430 impressões: é a única perda líquida e merece olhar na próxima rodada |
| `/estacionamentos/aeroporto-curitiba/abbapark` e `/nationpark` | 10,5 · 5.494 e 9,0 · 3.020 | 10,4 · 985 e 12,4 · 557 | a página do destino `/estacionamentos/aeroporto-curitiba` ganhou 8.012 impressões (de 17,6 para 8,3): o sinal migrou para ela, e a praça cresceu |
| `/blog/preco-estacionamento-aeroporto-guarulhos-saiba-tudo-aqui/` | 19,5 · 1.514 | 37,1 · 847 | a cauda longa de preço passou para `/estacionamentos/aeroporto-guarulhos`, que ganhou 1.783 impressões |
| `/estacionamentos/aeroporto-curitiba/mais-barato` | 16,3 · 494 | 52,8 · 65 | mesma migração para a página do destino |
| `/estacionamentos/aeroporto-congonhas/aerovalet` | 7,5 · 344 | 18,3 · 236 | a consulta genérica "aerovalet" foi para a ficha de GRU; "aerovalet congonhas" segue em 4,4 |

**As duas pendências de setembro se resolveram sozinhas:** `/blog/guia-completo-sobre-o-aeroporto-de-guarulhos/`
voltou de 28,1 para 14,3, e `/faq/quanto-custa-estacionar-no-aeroporto-de-guarulhos` de 53,4 para
28,4.

### Passo 5: consolidação

Os quatro pares medidos de novo na janela de 17 a 31/10:

| Praça | Antigo | Impressões | Novo | Impressões |
| --- | --- | ---: | --- | ---: |
| CGH | `top-3-estacionamentos-do-aeroporto-de-congonhas` | 1.262 (10,8) | `estacionamento-barato-aeroporto-congonhas` | 405 (20,7) |
| NVT | `top-3-estacionamentos-do-aeroporto-de-navegantes` | 743 (8,1) | `melhores-precos-de-estacionamento-...-navegantes` | 79 (15,9) |
| CNF | `top-3-estacionamentos-do-aeroporto-de-confins` | 229 (17,1) | `estacionamento-mais-barato-no-aeroporto-de-confins` | 172 (14,3) |
| VCP | `estacionamento-aeroporto-viracopos-vcp-guia-completo-...` | 366 (21,0) | `quais-os-melhores-...-2024` | 295 (15,2) |

CGH e NVT seguem com o antigo muito à frente, e nada muda. **CNF e VCP chegaram perto do empate**,
com o novo em posição melhor nos dois. Nenhum par foi consolidado: a eleição segue com o dono de
cada praça, e em VCP ela depende de entender a perda do guia (passo 4) antes.

### O que ficou aberto

- **Preço de terceiros relido em 09/10** (`20261129140000`) segue fora dos posts, como em 19/10.
- **Fatos de ficha divergentes que não são preço**, vistos na reescrita e não mexidos:
  - distância da Aerovalet GRU como 4,5 km ou 2,8 km (FAQs `quanto-custa` e `qual-o-mais-barato`
    de GRU, `guia-completo-sobre-o-aeroporto-de-guarulhos`), contra 4,85 km do T1 na ficha;
  - o post `aeropark-descubra-...-vagas-cobertas` (van a cada 10 minutos, 2,7 km, lavagem), que já
    estava aberto em 19/10, e o "AeroParking" do guia GRU Airport;
  - em CGH, 700 m e 900 m num post e 740 m e 860 m nos outros; oficial a R$ 39,90 num e R$ 44,90 nos
    outros, na mesma data;
  - em VCP, o `guia-completo-estacionamento-aeroporto-viracopos` diverge do acervo em nota, número
    de avaliações, tempo de van e "100% coberto"; as traduções de `quais-os-melhores` são de uma
    versão anterior do pt e dizem que o Bandeira Park custa "menos da metade do segundo colocado";
  - em CWB, a FAQ do top 3 responde "dois em agosto de 2026" a "quantos parceiros existem hoje";
  - as traduções do post de convênio divergem do pt na linha de Confins e na FAQ do maior desconto.
- **Tarifa do oficial divergente entre FAQs**: VCP (R$ 28,00/R$ 75,00 numa, R$ 31,00/R$ 83,00 nas
  outras), Hangar Vip em CWB (R$ 15,90 e R$ 36,00), FlyPark em GRU (R$ 40,80 e R$ 21,60).
- **A perda da dona de preço de VCP** (passo 4).

## Rodada extra de 12/11/2026: Garageinn volta ao FLAT

A pedido do cliente, a vaga avulsa do Garageinn (VCP) voltou à tabela de antes de 20/10: R$ 59,99
por um dia só e R$ 45,90 por dia a partir de 2 diárias, com balcão de R$ 59,99 por dia e sem data
de fim ([card](https://app.clickup.com/t/17tn9ea05jg)). O WL virou em 12/11/2026, o espelho copiou
às 13h48 e o build do site saiu às 13h56. O Virapark não mudou.

O que estava escrito à mão e ficou para trás: 6 FAQs e 10 traduções, 12 posts e 4 traduções, 35
campos no total (`20261203120000_frescor_garageinn_flat_novembro.sql`, 388 KB, aplicada por
`pg_net` como as anteriores). A varredura procurou R$ 56,90, todo total de 56,90 × n (2 a 31
diárias) e toda diferença entre esse total e o Virapark na mesma duração. Os resíduos que ficaram
são falso positivo: R$ 270,00 é a condição da Azul na Garageinn, que não mudou, e R$ 120,00 é o
balcão do Virapark e a semana da BePark.

**O que mudou de sentido:**

- **A distância entre os parceiros encolheu.** A semana no Garageinn passou de R$ 189,00 para
  R$ 112,00 acima do Virapark, e o mês de R$ 810,00 para R$ 480,00. A escolha do pátio segue sendo
  a maior alavanca em "como pagar mais barato" (R$ 112,00 contra R$ 70,70 da reserva online no
  Virapark), mas "quem escolhe pela distância paga quase duas vezes" virou "paga 53,5% a mais".
- **A reserva online voltou a render no Garageinn.** A queda contra o balcão passou de 5,2% para
  23,5%, quase a do Virapark (25,3%). "O Garageinn baixa pouco" e "a diferença encolheu nos dois"
  saíram; a menor diferença entre balcão e online na semana passa a ser a do Virapark (R$ 70,70).
- **Contra o oficial.** O Garageinn fica R$ 259,70 abaixo do edifício garagem na semana (era
  R$ 182,70) e 44,7% abaixo na diária (era 31,4%). O convênio da Azul ainda ganha da reserva online,
  mas por R$ 51,30 (era R$ 128,30).
- **No post do Garageinn**, a regra "perde em estadia longa" passou de "acima de 10 dias" para "a
  partir de 19 diárias", que é quando a diferença para o Virapark passa de R$ 300,00.

**Três erros antigos corrigidos de passagem:** a frase "R$ 59,99 na primeira e R$ 56,90 a partir
da segunda" sugeria que duas diárias custam 59,99 + a segunda, quando o motor cobra o valor por dia
em todas (2 diárias = 2 × R$ 45,90); virou "R$ 59,99 por um dia só e R$ 45,90 por dia a partir de
duas diárias". A `meta_description` do post `garageinn-viracopos` dizia "Diária a partir de
R$ 40,00", que é o preço do Virapark. E o post `virapark-viracopos` dizia que a diária avulsa do
Virapark (R$ 40,00) "perde para o Garageinn" (R$ 59,99).

## Rodada extra de 17/11/2026: teste de preço da Plenty Park

O cliente aprovou em 17/11/2026 o teste de 21 dias proposto em 05/11 para retomar as reservas da
Plenty Park (CGH), que tinham caído em novembro ([card](https://app.clickup.com/t/17tn9ea1knq)).
A vaga coberta saiu da tabela de 16/10/2026 (R$ 39,90 por dia de 3 a 6 diárias, R$ 37,90 de 7 a
14 e R$ 35,90 a partir de 15) para R$ 31,90 de 3 a 6, R$ 27,90 de 7 a 14, R$ 26,90 de 15 a 29 e
R$ 16,90 a partir de 30. O balcão segue R$ 49,90 por dia e a estadia mínima segue 3 diárias. O WL
virou em 17/11/2026 e o espelho copiou às 10h29, já acusando a anomalia esperada: 29 diárias
(R$ 780,10) custam mais que 30 (R$ 507,00). A Aerovalet não mudou. O teste vai até 08/12/2026, e
a tabela pode voltar à de 16/10 depois disso: nesse caso a rodada se repete no sentido contrário.

Ficaram para trás 5 FAQs em pt (8 campos), 8 traduções (en e es), 7 posts em pt e o top 3 de Congonhas em
en e es, 28 campos no total (`20261203200000_frescor_plenty_teste_novembro.sql`, 190 KB, aplicada
por `pg_net`). A varredura procurou as três diárias velhas, todo total delas de 3 a 31 diárias, as
diferenças contra a Aerovalet e contra o balcão, nos formatos pt (`R$ 1.077,00`) e en
(`R$ 1,077.00`). **As traduções em inglês usam ponto decimal**, e a varredura só pelo formato
brasileiro deixava as quatro FAQs em en para trás. Os resíduos são falso positivo: R$ 39,90 é a
diária do oficial de Congonhas no post `quanto-custa-deixar-o-carro-no-aeroporto` (e nas
traduções) e a vaga coberta do oficial de Goiânia; R$ 35,90 é o oficial do Salgado Filho e o
Nationpark em Curitiba; R$ 84,00 é diferença de Curitiba no post de fim de ano; R$ 239,40 e
R$ 538,50 são valores de Viracopos, Curitiba e Porto Alegre.

**O que mudou de sentido:**

- **A distância para a Aerovalet encolheu.** A semana passou de R$ 84,00 para R$ 14,00 acima da
  Aerovalet, e o mês de R$ 630,00 para R$ 60,00. A Aerovalet segue mais barata por dia em todas as
  durações que a Plenty aceita, e a maior distância passou a ser 29 diárias (R$ 203,00).
- **A Plenty passou a premiar estadia longa.** "Chega a R$ 35,90 com 15 diárias e para aí" virou
  degrau em 30 diárias, e "compensa o pacote de 30 dias?" passou de "no Aerovalet" para "nos dois".
- **Contra o oficial**, os 30 dias na Plenty ficam R$ 840,00 abaixo (eram R$ 270,00).
- **Contra o Express Parking** (R$ 600,00 fixos de 15 a 30 dias), a Plenty fica abaixo de 15 a 22
  diárias e em 30, e acima de 23 a 29; antes só ficava abaixo até 16.
- **Na semana**, a Plenty passou o The Parking (R$ 195,30 contra R$ 210,00), e a ordem da tabela
  de 7 dias do post de estacionamento barato mudou. Em 15 diárias ela também fica abaixo da diária
  cheia do The Parking.
- **No fim de ano** (12 diárias), a diferença entre os dois parceiros caiu de R$ 144,00 para
  R$ 24,00. O post é de 10/11 e passa a datar a linha da Plenty em 17/11.
- **Na balança balcão contra online**, a semana da Plenty agora economiza R$ 154,00 (era R$ 84,00).

**Corrigido de passagem:** o `guia-completo-dos-estacionamentos-proximos-ao-aeroporto-de-congonhas`
ainda tinha os dois parceiros na tabela de setembro (Aerovalet a R$ 32,90 e R$ 17,06 no mês,
Plenty a R$ 29,90 e "o melhor preço na semana cheia") e dizia conferir tudo em 05/09, embora
chamasse o preço dos parceiros de vivo. As rodadas de 19/10 e 03/11 não o pegaram porque os valores
dele não estavam na lista de vencidos daquelas viradas. O título da seção da Plenty perdeu o
"melhor preço na semana", que não era verdade desde 16/10. Na FAQ de quanto custa, a coluna
"Diária a partir de" da Plenty mostrava o valor de 15 diárias, enquanto a da Aerovalet mostrava o
de um dia; as duas passaram a mostrar a menor estadia aceita.

**Aberto:** a FAQ "o que está incluso na diária em Congonhas" diz que os parceiros oferecem
traslado até o terminal, enquanto o post de informações do aeroporto diz que nenhum dos dois
declara van. Não é preço e ficou fora desta rodada. (Fechado em 27/11/2026, na rodada abaixo: a
FAQ passou a dizer percurso curto, sem prometer traslado.)

## Rodada extra de 27/11/2026: a Aerovalet sai

A Aerovalet deixou a Movepark em 27/11/2026 e foi despublicada no Manager (empresa e as três
unidades). A ficha virou 301 para a página do aeroporto e os links de post mudaram de alvo no mesmo
dia (`20261209130000`, ver [`url-estacionamentos.md`](./url-estacionamentos.md)). O texto, não: em
Guarulhos e em Congonhas ela era o parceiro mais barato de quase toda comparação, com a tabela de
28/10/2026, e muitas frases usavam a cifra e a data dela sem citar o nome.

### Quem fica, e de onde sai cada cifra

| Praça | Parceiro | Tabela | Observação |
| --- | --- | --- | --- |
| CGH | Plenty Park | 17/11/2026, espelhada | só vaga coberta, mínimo de 3 diárias, 863 m do terminal |
| GRU | Pare Seguro | 03/11/2026, nativa | checkout pela Movepark, mínimo de 2 diárias; descoberta a R$ 18,90 por dia até 14 e R$ 290,00 fixos de 15 a 30 |
| GRU | Aeropark | 13/11/2026 nas vagas comuns, 19/10/2026 no valet | espelhada, mínimo de 2 diárias, 1,88 km do T1 |

Toda cifra saiu do `simulate_price` lido em 27/11/2026, de 1 a 45 diárias, online e balcão. Onde a
Aerovalet era a diária avulsa mais barata de Congonhas, entrou o The Parking (R$ 35,00, conferido
no site em 27/11/2026, já publicado no acervo), citado pelo nome e sem link. Distâncias por terminal
do PostGIS; fichas de segurança relidas em 27/11/2026.

### O que foi gravado

Sete migrations, cada campo trocado inteiro com trava de md5 e lido de volta byte a byte:

| Migration | O que cobre | Documentos | Campos |
| --- | --- | --- | --- |
| `20261209170000_aerovalet_sai_congonhas` | 6 posts, 4 traduções, 7 FAQs e 12 traduções de FAQ | 29 | 44 |
| `20261209171000_aerovalet_sai_referencias_soltas` | convênio, quanto custa, voo atrasado, 2 posts de Curitiba | 9 | 9 |
| `20261209172000_aerovalet_sai_faqs_guarulhos` | 8 FAQs de destino e 12 traduções | 20 | 25 |
| `20261209173000_aerovalet_sai_posts_guarulhos_1` | Aeropark, guias gerais, 5 opções, segurança, fim de ano | 14 | 26 |
| `20261209174000_aerovalet_sai_terminais_guarulhos` | Terminais 1, 2 e 3 | 9 | 24 |
| `20261209175000_aerovalet_sai_mensal_guarulhos` | estacionamento mensal | 3 | 6 |
| `20261209176000_aerovalet_sai_donas_guarulhos` | as três donas da praça | 3 | 9 |

Aplicadas por `supabase db query --linked -f`, cada uma ensaiada antes numa transação desfeita, com
o par fechado no ledger. A varredura final no banco não acha a Aerovalet em nenhum campo publicado;
sobram 24 posts despublicados (consolidados em 301) que não vão ao ar.

### O que mudou de sentido

- **Guarulhos perdeu a diária avulsa.** Os dois parceiros que ficam pedem 2 diárias, então "para
  poucas horas o oficial compra tempo, não economia" virou "o oficial ganha em tempo e em
  dinheiro": a primeira hora (R$ 31,00) custa menos que as duas diárias mínimas (R$ 37,80).
- **O parceiro mais barato depende da duração.** Na descoberta, a Pare Seguro sai R$ 1,00 por dia
  abaixo de 2 a 6 diárias, os dois empatam de 7 a 14, o Aeropark leva a quinzena por R$ 6,50 e a
  Pare Seguro volta a ganhar a partir de 16, até R$ 247,00 no mês. "O mais distante é sempre o
  mais barato" deixou de valer.
- **O degrau retroativo de 7, 17 e 30 diárias sumiu.** O que devolve dinheiro agora é a vaga
  coberta da Pare Seguro: 13 ou 14 diárias (R$ 375,70 e R$ 404,60) custam mais que 15
  (R$ 350,00). Na descoberta dela, o pacote segura o total de 15 a 30 diárias.
- **As economias contra o oficial encolheram.** Em 15 diárias, R$ 196,50 contra o Standard (era
  R$ 301,50); a escada inteira da dona de "como estacionar barato" passou de 63% para 41%.
- **Congonhas ficou com um parceiro.** O top 3 passou a ser Plenty Park, The Parking e o oficial,
  e a menor diária avulsa da vizinhança é a do The Parking (R$ 35,00).
- **No convênio**, a referência passou a R$ 18,90 e o desconto de empate foi refeito (58,8% sobre
  balcão de R$ 45,90, era 63,2%).

### Corrigido de passagem

- **O Aeropark ainda estava na tabela de 19/10/2026 nos posts de Guarulhos.** A virada dele em
  13/11/2026 (descoberta de R$ 21,90/19,90/18,90 para R$ 19,90/18,90/17,90 por dia) não tinha
  rodada de texto; os valores foram atualizados em toda frase tocada.
- **O `bloco-de-fato.mjs` anunciava "diária avulsa" junto de "estadia mínima de 2 diárias"**
  para a Pare Seguro, porque o índice devolve o preço de 1 diária mesmo com mínimo maior. Com
  mínimo acima de 1, a diária some da frase; teste de regressão em `bloco-de-fato.test.mjs`.
- **A FAQ de Congonhas que prometia traslado** (aberto da rodada de 17/11) passou a dizer só
  percurso curto, que é o que a ficha declara.

### Resíduos conferidos

R$ 139,30 é o balcão da Pare Seguro em 7 diárias (coincide com o online antigo do Aeropark);
R$ 119,20 é a diferença do oficial em 2 diárias (coincide com o valet antigo da Aerovalet);
R$ 19,90 e R$ 23,88 são diária online e de balcão do Aeropark; R$ 178,50 e as outras quinzenas de
agosto a outubro ficam como histórico datado na dona de "como estacionar barato".

### Aberto

- **Rodada da Pare Seguro em 01/12/2026.** Ela tem tabela agendada (`pricing_schedule`, efetiva
  em 01/12 às 0h): descoberta de R$ 18,90 para R$ 24,90 por dia e de R$ 290,00 para R$ 370,00 de
  15 a 30 diárias, coberta de R$ 28,90 para R$ 38,90 e de R$ 350,00 para R$ 420,00, mínimo de 2
  para 3 diárias. O texto mostra a tabela que vale hoje (vigência pela compra), então tudo que
  cita a Pare Seguro (FAQs de Guarulhos, convênio, quanto custa, terminais, mensal, donas, fim de
  ano e guias) precisa de rodada quando o agendamento aplicar. Várias frases mudam de sentido de
  novo: a partir de 01/12 o Aeropark fica mais barato até 20 diárias na descoberta.

## Rodada extra de 27/11/2026: a Aerovalet volta

A parceria voltou no fim da tarde do mesmo dia, e os 143 campos (87 documentos) que a rodada acima
reescreveu voltaram a citar a Aerovalet pela migration `20261209200000_aerovalet_volta_textos.sql`.
A parceria tinha acabado de manhã (por isso a rodada acima) e voltou à tarde, "por hora". O post
mortem da queda do banco do mesmo dia, causada pelos oito pushes da rodada de saída, está em
`deploy-automatico.md`.

### De onde veio o texto

As migrations da saída guardam só o texto novo e o **md5** do antigo. O texto antigo saiu dos
arquivos de trabalho da sessão que fez a reescrita (`orig/`), e cada um dos 143 só entrou quando o
md5 batia com o registrado. Lição para a próxima vez: rodada que pode ser desfeita guarda o
original no repo ou no banco, não só na pasta temporária da sessão.

### O que não voltou como era

- **Aeropark de Guarulhos na tabela de 13/11/2026.** O texto de manhã ainda tinha a de 19/10, e a
  coberta e a descoberta dele mudaram até 17 diárias. 104 cifras em 27 campos foram trocadas pelo
  `simulate_price` da mesma vaga e duração, e as diferenças refeitas (semana descoberta contra a
  Aerovalet de R$ 56,00 para R$ 49,00, coberta de R$ 98,00 para R$ 77,00, 2 diárias de R$ 10,00
  para R$ 6,00, "de 7 a 12 dias" de R$ 8,00/14,00 para R$ 7,00/11,00 por dia). O valet segue na
  de 19/10, e as frases que citavam os dois passaram a dar as duas datas.
- **Mudou de sentido:** o degrau da coberta do Aeropark sumiu (17 diárias custam R$ 423,30 e 18,
  R$ 430,20), então "reserve dezoito, que devolve R$ 10,10" e "só a coberta tem um ponto assim"
  saíram. O primeiro degrau da escada de 15 diárias passou de R$ 13,80 para R$ 31,80.
- **Bloco "em números"** dos três posts donas de GRU: saída de `lint:bloco-fato --print GRU`, que
  agora traz a Pare Seguro ao lado de Aeropark e Aerovalet.
- **Aerovalet** conferida no motor: segue na tabela de 28/10/2026 em GRU e CGH.

Verificador: nenhuma cifra antiga do Aeropark sobrou; todo R$ em trecho do Aeropark é da ficha
nova, do valet, de outro parceiro conferido ou de diferença conferida à mão; as tabelas com coluna
de diferença fecham a conta. Leitura de volta: 143 de 143 idênticos.

O HTML publicado ainda mostrou três frases de degrau **sem cifra** ("no Aeropark, só a vaga coberta
tem degrau: viagem de dezessete dias, reserve dezoito"; "degrau aos 7, aos 13 e aos 18 dias"), que
o verificador de R$ não enxerga. Corrigidas em `20261209201000_aerovalet_volta_degrau_aeropark.sql`.
Na próxima, varra também as afirmações sem número do parceiro que mudou (degrau, "mais barato",
"empata", faixas), não só as cifras.

### Aberto

- **"Dois pátios parceiros" em Guarulhos.** 27 frases em 11 campos contam dois parceiros na praça
  (Aerovalet e Aeropark), mas a Pare Seguro está no ar desde 05/11/2026. Já estava errado no texto
  de manhã; corrigir pede incluir a Pare Seguro nas comparações e nas distâncias por terminal, uma
  rodada de texto própria. **Feito na rodada de 01/12/2026 (abaixo).**
- A rodada da Pare Seguro de 01/12/2026 (acima) continua valendo. **Feita (abaixo), com tabela
  diferente da agendada.**

## Rodada extra de 01/12/2026: a Pare Seguro vira o menor preço de Guarulhos

A tabela agendada para 01/12 (descoberta a R$ 24,90, pacote de R$ 370,00, mínimo de 3) entrou à 0h
e durou até as 9h41. A Pare Seguro aprovou no mesmo dia a proposta do estudo de 26/11, e a
descoberta foi trocada pelo agendamento (`pricing_schedule` 8a1996fa, aplicado pelo cron com a
tabela anterior em `replaced`). Card: [Virada de preço 01/12](https://app.clickup.com/t/17tn9ea6eum).

| Vaga | Antes de 01/12 | Desde 01/12/2026 |
| --- | --- | --- |
| Descoberta | R$ 18,90 por dia até 14, R$ 290,00 de 15 a 30, mínimo 2 | R$ 15,90 de 2 a 6, R$ 10,90 de 7 a 14, R$ 199,90 de 15 a 30, R$ 10,90 por dia extra, mínimo 2 |
| Coberta | R$ 28,90 por dia, R$ 350,00 de 15 a 30, mínimo 2 | R$ 38,90 por dia, R$ 420,00 de 15 a 30, mínimo 3 |
| Balcão (riscado) | R$ 19,90 / R$ 29,90 | online + 10% arredondado a ,90: R$ 17,90, R$ 11,90 e R$ 219,90 na descoberta; R$ 42,90 e R$ 461,90 na coberta (`pricing_schedule` 2efc2d4d) |

Unidade nativa (sem `mirror_source`), então a troca foi no Hub e não no white-label.

### O que foi gravado

Migration `20261210120000_frescor_pare_seguro_gru_dezembro.sql` (837 KB, aplicada por `pg_net` do
commit 0e13b590 com trava de md5): **95 campos**, sendo 12 em `faq` (6 FAQs de destino de GRU),
12 em `faq_i18n`, 39 em `blog_post` (19 posts) e 32 em `blog_post_i18n`. Leitura de volta: 95 de
95 idênticos. `lint:bloco-fato` ok, 12 blocos.

Posts: as duas donas de preço (`preco-estacionamento-aeroporto-guarulhos-saiba-tudo-aqui`,
`como-estacionar-barato-no-aeroporto-de-guarulhos`), os seis que citavam a Pare Seguro com tabela
velha (voo atrasou, Uber, férias, madrugada, próximo do aeroporto, fim de ano) e onze que tratavam a
Aerovalet como a mais barata (terminais 1, 2 e 3, mensal, GRU Airport, quanto custa, convênio, guia
das 5 opções, segurança, guia do aeroporto, Aeropark coberta).

### O que mudou de sentido

- **O mais barato de Guarulhos depende da duração**, e a resposta nova vai na primeira frase das
  FAQs e das donas: na vaga descoberta, a Pare Seguro é a mais barata de 2 a 14 e de 23 a 31
  diárias, com o **menor preço de Guarulhos na semana (R$ 76,30) e no mês (R$ 199,90)** contra
  parceiros e terceiros consultados em 26/11/2026 (Bandeira Park e MultiPark a R$ 93,17 na semana).
  A Aerovalet fica com 1 diária (R$ 16,90), de 15 a 22 diárias e a vaga coberta. O Aeropark é o
  mais caro da descoberta em qualquer duração.
- "A Pare Seguro empata com o Aeropark" (R$ 132,30 na semana) e "a tabela sobe em 1º de dezembro"
  saíram. A descoberta baixou e a coberta subiu.
- Post do Uber: com o pacote de R$ 199,90, o carro compensa até **10 a 30 diárias** conforme o
  bairro (antes, 6 a 12). Pinheiros e Santo Amaro ganham o mês sem tarifa dinâmica.
- "Dois pátios parceiros" virou três, com a Pare Seguro nas tabelas de distância (3,97, 4,51 e
  4,88 km dos terminais 1, 2 e 3, de `destination_point` com PostGIS).

### Corrigido de passagem

Distâncias velhas (Aeropark 2,7 km → 1,88 km; Aerovalet 4,5 km → 4,85 km); o Aeropark na tabela de
19/10 em várias traduções em inglês (R$ 139.30, R$ 21.90) → tabela de 13/11; coberta do Aeropark em
15 diárias R$ 388,50 → R$ 373,50; endereço errado da Aerovalet no guia do aeroporto (Av. Monteiro
Lobato, que é a rua da Pare Seguro) → Av. Novo Brasil, 954.

**Meta description das FAQs.** A página `/faq/<slug>` monta "palavra-chave: resposta. preço. CTA" e
deixa uns 59 caracteres para a resposta, cortada por palavra. As seis FAQs de GRU saíram partidas
("o estacionamento mais barato perto do."). Duas correções (`20261210130000_faq_gru_frase_curta_meta.sql`
e `encolher` em `src/lib/seo.ts`): o corte agora prefere o fim de frase, e cada resposta abre com
uma frase de até 58 caracteres que responde sozinha ("É a Pare Seguro: R$ 76,30 a semana e
R$ 199,90 o mês."). **Regra para a próxima rodada:** a primeira frase do `answer` de FAQ de destino
cabe em 58 caracteres; o resto da resposta vem depois.

### Verificador

Todo R$ novo sai do `simulate_price` de 01/12 (9 vagas de GRU, 1 a 31 diárias, online e balcão),
de diferença entre dois totais da ficha ou da consulta de terceiros de 26/11 (`prospect_location`).
Valor da tabela velha só passa se já estava no texto **e** não está em trecho da Pare Seguro: os
múltiplos de R$ 18,90, R$ 28,90 e R$ 29,90 coincidem com Virapark, Abbapark, Aeropark e corridas de
Uber, e reprovar tudo isso travaria a rodada em falso positivo. Resíduos: nenhum valor exclusivo da
tabela velha sobrou.

### Aberto

- O guia do aeroporto (`guia-completo-sobre-o-aeroporto-de-guarulhos`, pt) tem uma tabela de
  "estacionamentos por distância" com lotes sem ficha (BR Parking, Express Park, Yellow Parking),
  tempo e via inventados e ordem que já não fecha. Precisa de revisão própria.
- Os posts dos terminais 2 e 3 não trazem a Pare Seguro nas tabelas de distância (o Aeropark segue
  o mais perto, o que continua verdade).
- Leitura do teste em 22/12/2026 (card acima). Se a tabela voltar, a rodada se desfaz a partir dos
  95 textos originais guardados em `docs/specs/frescor-originais/20261201-pare-seguro-gru.json`
  (com o md5 de cada um). Antes de restaurar, rode o verificador neles como texto novo: a tabela de
  13/11 do Aeropark e as distâncias corrigidas de passagem voltariam erradas.

## 02/12/2026: o menor preço de Guarulhos por dia (GEO)

Pedido: a Pare Seguro é o menor preço de Guarulhos (R$ 6,66 por dia no pacote de 30 diárias)
e não aparecia assim nas respostas de IA. O texto da rodada de 01/12 já estava no ar; o que
faltava estava na estrutura:

- **O índice publicava diária que não se reserva.** `simulate_price` devolve preço de 1 diária
  quando a tabela começa no dia 1, e o índice não olhava a estadia mínima. A Pare Seguro
  (mínimo de 2) aparecia como a diária avulsa mais barata de GRU, a R$ 15,90, em toda
  description, no llms.txt e na "mais barato". Corrigido na RPC (migration `20261210180000`).
- **Nenhuma superfície dizia R$ 6,66 em texto corrido.** Tudo abria pela diária avulsa. O menor
  preço por dia passou a abrir o resumo do destino, de `/precos`, da "mais barato" e do llms.txt
  (`src/lib/menor-por-dia.mjs`, ver [indice-precos.md](./indice-precos.md)), e as duas FAQs de
  preço de GRU abrem por ele (migration `20261210190000`).
- **O gêmeo Markdown da ficha da Pare Seguro dizia "a partir de R$ 38,90 a diária"**: a
  description saía do primeiro tipo de vaga da lista (a coberta). Agora sai do menor preço por
  dia entre todos os tipos, e o corpo diz quando a ficha é o menor por dia da praça.
- **No llms.txt as unidades saíam na ordem do banco**, com a coberta do Aeropark (a mais cara)
  abrindo a lista de GRU. Agora saem da mais barata para a mais cara em 7 diárias, depois do
  "mais barato em cada duração".

A afirmação "menor preço" continua presa ao dado: na "mais barato" ela só sai se nenhum preço
pesquisado de terceiro for menor por dia; em GRU o menor de terceiro no mês é Bandeira Park e
MultiPark, R$ 323,82 (R$ 10,79 por dia), consultado em 01/12/2026. Em 1 diária e de 15 a 22
diárias a Aerovalet continua mais barata, e o texto diz isso.

## Rodada extra de 01/12/2026: âncora do oficial de Guarulhos

Pedido da reunião de marketing de 27/11 (campanha de comparação de preços em GRU e VCP): preencher
a âncora do estacionamento oficial e as colunas vazias de concorrente na página de comparação
(`/estacionamentos/<destino>/mais-barato`). Viracopos já estava completo (oficial, Bandeira Park e
MultiPark com 1, 7, 15 e 30 diárias desde 27/11). Guarulhos não.

### O que foi gravado

`20261210140000_gru_ancoragem_oficial_e_reserva.sql` e `20261210141000_gru_moto_tabela_oficial_dezembro.sql`:

- **Oficial de Guarulhos entra como lote mapeado** (`public_slug = estacionamento-oficial`), com o
  Standard da tabela de valores do GRU Airport de 01/12/2026: R$ 83,00, R$ 481,00, R$ 502,00 e
  R$ 528,00. A tabela é PNG (`Tabela_de_Valores_pt_<data>.png`) e muda de nome a cada reajuste.
  A reserva online do oficial (Indigo Neo) respondeu "Falha ao carregar as taxas", então vale o
  balcão, como no oficial de Viracopos.
- **Bandeira Park e MultiPark de Guarulhos com o preço que a reserva cobra**: R$ 24,99, R$ 125,93,
  R$ 233,87 e R$ 323,82. Dividem o pátio da Av. Novo Brasil, 954, e o site das duas encaminha para o
  mesmo sistema (xpark), em que o período vai na URL
  (`/checkout?airport=GRU&src=<marca>&tier=descoberta&start=...&end=...`). O banco tinha o valor
  anunciado no site (R$ 18,49; R$ 13,31 a partir de 7), que a reserva não cobra.
- **Oito FAQs de destino de GRU** (pt, e as respostas en/es de cinco delas) saíram do setor
  Economy de R$ 22,00, que não existe mais no mapa nem na tabela do oficial, das tabelas oficiais de
  agosto e setembro, de "o oficial cobra a mesma diária em qualquer duração" (a de GRU tem pacote) e
  do Bandeira Park como menor diária sem reserva (agora é o Park 222, R$ 18,99, de 26/11).

### Aberto

- ~~Posts do blog com os mesmos valores velhos~~: feito em 02/12/2026, ver "Rodada extra de
  02/12/2026: posts do blog com o oficial de Guarulhos e o Bandeira Park" abaixo.
- Os oficiais de BSB, REC, JPA, MCZ, POA, NVT, LDB, SDU e FAO seguem sem preço pesquisado, e o de
  Confins só tem a diária.

## Rodada extra de 01/12/2026: Nationpark e Abbapark baixam a tabela em Curitiba

As duas unidades de Curitiba baixaram a tabela no white-label em 01/12/2026, numa contraproposta do
Edson à análise que mostrou queda de reservas depois das altas de 28/09 e 27/10. O Kallef trocou as
classes PHP dos dois WLs, e o espelho copiou as seis vagas entre 17h05 e 17h10 (horário de
Brasília). Card: [Virada de preço Dez/26](https://app.clickup.com/t/17tn9ea6mph).

| Vaga (3-6 / 7-14 / 15+ diárias) | Tabela de 27/10/2026 | Desde 01/12/2026 |
| --- | --- | --- |
| Nationpark descoberta | R$ 26,90 / 25,90 / 24,90 | R$ 22,90 / 21,90 / 20,90 |
| Nationpark coberta | R$ 34,90 / 33,90 / 32,90 | R$ 30,90 / 29,90 / 28,90 |
| Nationpark premium (Vaga MAX) | R$ 36,90 / 35,90 / 34,90 | R$ 32,90 / 31,90 / 30,90 |
| Abbapark descoberta | R$ 22,90 / 21,90 / 20,90 | R$ 19,90 / 18,90 / 17,90 |
| Abbapark coberta | R$ 29,90 / 28,90 / 27,90 | R$ 27,90 / 26,90 / 25,90 |
| Abbapark premium (Vaga MAX) | R$ 31,90 / 30,90 / 29,90 | R$ 29,90 / 28,90 / 27,90 |
| Balcão (riscado) | descoberta ÷ 0,90, coberta sem riscado, MAX + R$ 1,00 por dia | 10% acima do online nas três vagas (÷ 0,90) |

Unidades espelhadas (`mirror_source = wl_sampling`, checkout `hub`). O `simulate_price` bate o
`price-simulation` dos dois WLs de 1 a 30 diárias, online e balcão, nas seis vagas (180 pontos, zero
divergência). A primeira republicação depois do espelho saiu às 17h14.

### O que foi gravado

Migration `20261210150000_frescor_nation_abba_cwb_dezembro.sql` (478 KB): **48 campos**, sendo 6 em
`faq` (4 FAQs de destino de CWB), 6 em `faq_i18n`, 22 em `blog_post` (12 posts) e 14 em
`blog_post_i18n`. Originais com md5 em `docs/specs/frescor-originais/20261201-nation-abba-cwb.json`.

Posts de Curitiba: preço (dona), estacionamento barato, top 3, mais próximo, é seguro e o guia do
aeroporto, com en e es onde existem. Posts de outras praças com linha de Curitiba: voo atrasou,
Uber, férias, fim de ano, quanto custa (pt, en, es) e convênio (pt, en, es). O bloco "em números"
das três donas é a saída de `bun run lint:bloco-fato -- --print CWB`, que agora traz também a nota
de avaliações da Abbapark.

### O que mudou de sentido

- **O balcão vale nas três vagas.** "O desconto não vale para todos os tipos de vaga" e "reservar
  antes não devolve nada na coberta" deixaram de ser verdade. A armadilha "contar com o desconto na
  vaga coberta", do post de estacionamento barato, virou o contrário: quem chega sem reserva na
  coberta paga 10% a mais.
- **Na quinzena contra o oficial, a premium da Abbapark (R$ 418,50) passou para baixo da Área B
  (R$ 429,45)**, e a coberta mais barata dos parceiros sai 40% abaixo do edifício garagem (antes,
  35%). Contra a Área C, o parceiro mais barato segue mais caro, agora por R$ 30,00 na quinzena
  (antes, R$ 75,00).
- **Diferença entre os dois pátios:** R$ 3,00 por dia na descoberta em qualquer duração (antes,
  R$ 4,00), R$ 21,00 na semana e R$ 90,00 no mês.
- **Escada do post de estacionamento barato:** de R$ 515,00 (Nationpark premium no balcão) a
  R$ 268,50, R$ 246,50 ou 48% (antes, 42%); o maior degrau virou dispensar a cobertura.
- **Curitiba contra Guarulhos:** a comparação passou a usar a Pare Seguro (R$ 76,30 a semana,
  R$ 199,90 o mês, tabela de 01/12/2026). Curitiba segue mais cara, cerca de 2,7 vezes no mês.
- **Post do Uber:** com a estadia mínima a R$ 59,70, Santa Felicidade deixou de "empatar" e passou a
  compensar o carro em 3 diárias; com dinâmica, Centro e Água Verde vão a 4 diárias e Santa
  Felicidade a 6.
- **FAQ do mais barato:** a Abbapark fica abaixo do Nikkey e do Best Park na semana (cotados em
  27/11/2026), e o Nikkey fica abaixo dela no mês. As respostas das FAQs reescritas abrem com frase
  de até 58 caracteres.

### Corrigido de passagem

- FAQ do mais barato (pt, en, es): o Hangar Vip aparecia a R$ 15,90; a ficha pesquisada em
  27/11/2026 diz R$ 36,00 a diária. Saiu da frase.
- FAQ de quanto custa: a data dos terceiros ("agosto e setembro de 2026") virou a real, 27/11/2026
  para Hangar Vip e Nikkey.
- Top 3 (pt): "Dois em agosto de 2026" para "quantos parceiros existem hoje" virou dezembro.

### Verificador

Todo R$ novo de Curitiba sai do `simulate_price` de 01/12/2026, da consulta de terceiros de
27/11/2026 (`prospect_location`) ou de diferença entre dois deles. Nenhum valor exclusivo da tabela
de 27/10 sobrou perto de Nationpark, Abbapark ou Curitiba. **Armadilha nova:** a descoberta nova da
Nationpark é idêntica à descoberta velha da Abbapark (R$ 22,90 / 21,90 / 20,90, e R$ 153,30, R$ 313,50
e R$ 627,00 nos totais). Esses valores não podem ser lidos como vencidos nem como certos sem olhar a
unidade da frase; o verificador listou toda frase sobre a Abbapark com valor que hoje é da
Nationpark, e os três casos que sobraram eram da premium nova da Abbapark. Resíduos justificados:
valores de Londrina, Porto Alegre e Virapark que coincidem com a tabela velha, e a frase histórica
"subiu em 27 de outubro".

### Aberto

- O post de estacionamento barato e o de mais próximo ainda dizem que, em Guarulhos, "o pátio mais
  barato fica 3 km mais longe e sequer declara o tempo de traslado"; com a Pare Seguro como a mais
  barata, a frase precisa ser conferida na próxima rodada de GRU.
- A escada de Guarulhos citada no post de estacionamento barato (63%) usa a Aerovalet de 28/10, não
  a Pare Seguro. (02/12/2026: virou 64% com o oficial de 01/12; a Aerovalet continua sendo a mais
  barata em 15 diárias, que é a duração da escada, então a referência a ela está certa.)

## Rodada extra de 02/12/2026: posts do blog com o oficial de Guarulhos e o Bandeira Park

Fecha o "Aberto" da âncora de 01/12. O banco já tinha os valores novos em `prospect_location` e nas
FAQs de destino; os posts do blog (pt e as traduções) ainda citavam os velhos. Pedido da campanha de
comparação de preços de GRU e VCP (reunião de marketing de 27/11/2026).

### O que estava velho

- **Oficial de Guarulhos**: a tabela de 17/09/2026 (Standard 1h R$ 31,00; 2h 54; 3h 62; 4h 70;
  diária 79; 2 a 5 diárias 157 / 223 / 290 / 360; 6 a 10 R$ 460,00; 11 a 17 R$ 480,00; 18 a 30
  R$ 505,00; acima de 30, R$ 19,90 por dia. Premium 38 / 107 / 610 / 690), a leitura de 24/11 dessa
  mesma tabela e a apuração de agosto com o setor Economy (R$ 22,00, faixa "R$ 22,00 a R$ 100,00").
  Vale a tabela de valores do GRU Airport de **01/12/2026** (PNG `Tabela_de_Valores_pt_2026_12_01.png`
  na página do estacionamento): Standard (T1 e T2) 32 / 56 / 65 / 73 por hora, 83 / 164 / 233 / 303 /
  376 de 1 a 5 diárias, 481 (6 a 10), 502 (11 a 17), 528 (18 a 30), + R$ 21,00 por dia acima de 30;
  Premium, Edifício Garagem (T2 e T3) e Flex (T3) 40 / 70 / 82 / 93, 112 / 225 / 309 / 408 / 559,
  591, 638, 722, + R$ 24,00. A 01/12 só cadastrou 1, 7, 15 e 30 diárias; a tabela inteira está
  aqui porque os posts de terminal citam todas as faixas.
- **Bandeira Park e MultiPark** (GRU e VCP): o que o site anuncia (R$ 18,49; 13,31 / 10,18 / 7,98
  por faixa; 7 = 93,17, 15 = 199,65, 30 = 305,40) virou o que a reserva cobra (24,99 / 125,93 /
  233,87 / 323,82; coberta 37,49 e 388,60), consulta de 01/12 em GRU e de 27/11 em VCP.

### O que foi gravado

`20261210170000_frescor_blog_gru_vcp_oficial_e_reserva.sql` (1,3 MB): **82 campos**, 40 em
`blog_post` e 42 em `blog_post_i18n` (21 en, 21 es), de 29 posts. Mais
`20261210171000_frescor_blog_voo_de_madrugada_oficial_gru.sql` (1 campo), achado pela varredura
final. Aplicadas por `supabase db query --linked -f` numa transação com o carimbo em
`supabase_migrations.schema_migrations`; leitura de volta com md5 idêntico nos 83 campos.

- GRU, oficial: terminais 1, 2 e 3 (pt, en, es, corpo e resumo), como estacionar barato, preço
  (dona), mensal, guia GRU Airport, 5 melhores, mais próximo, segurança, fim de ano, férias, voo de
  madrugada, quanto custa (pt, en, es) e convênio (pt, en, es).
- GRU, Bandeira/MultiPark: como estacionar barato e preço (dona).
- VCP, Bandeira/MultiPark: o post do próprio Bandeira, guia de preços (o dos "12 pátios"), como
  pagar mais barato, quais os melhores (pt, en, es), estacionamento gratuito, guia completo, como
  funciona, Garageinn, Virapark, Yellow, KM64, Aeroparking, Estapar e é seguro (os cinco últimos em
  pt, en e es).
- Curitiba: a frase que cita a escada de Guarulhos (63% para 64%, data do oficial).

Diferenças e percentuais contra os parceiros saem do `simulate_price` lido em 02/12/2026 (Aerovalet
GRU de 28/10, Pare Seguro de 01/12, Aeropark de 13/11, Virapark de 20/10, Garageinn VCP de 12/11).
Cinco subagentes reescreveram por grupo de posts sobre um brief com a ficha; um verificador conferiu
que todo R$ novo é valor da ficha ou soma, diferença, múltiplo ou divisão por dias de dois deles, que
nenhum valor velho sobrou fora de frase de anúncio e que nenhum travessão ou link mudou.

### O que mudou de sentido

- **Sair do oficial de GRU devolve mais**: em 15 diárias, R$ 323,50 (64,4%) contra a descoberta da
  Aerovalet (antes R$ 301,50, 63%); R$ 459,50 (72,0%) contra o Premium (antes R$ 431,50).
- **No mês, a coberta do Aeropark (R$ 717,00) passou para baixo do Premium e do edifício garagem**
  (R$ 722,00): "R$ 27,00 acima" virou "só R$ 5,00 abaixo", em terminais, mensal e preço.
- **O Standard no mês (R$ 528,00) fica só R$ 9,00 abaixo da descoberta do Aeropark** (antes, 32).
- **"Em 15 diárias, o Bandeira Park fica um pouco abaixo da Pare Seguro"** deixou de ser verdade
  (233,87 contra 199,90) e saiu.
- **Viracopos perdeu o Bandeira como o mais barato.** Em 1 diária, o Ouro Park (R$ 13,99); em 7, 15
  e 30, a Aerovalet Viracopos (93,18 / 173,06 / 239,62). O post do Bandeira trocou as faixas por
  totais da reserva, a "inversão do sétimo dia" ficou só como promessa da tabela anunciada, e a
  tabela "totais" virou "site anuncia x reserva cobra". Rankings, top 5 e FAQs de mais barato dos
  posts de VCP foram refeitos; o guia de preços passou de 12 para 14 pátios.
- **Piso nacional do post "quanto custa"**: a menor diária passou a ser o Ouro Park (R$ 13,99), abaixo
  dos R$ 15,00 de Navegantes; corpo, resumo e meta acompanham.
- **Convênio**: "com desconto de seguradora, o oficial ganha de qualquer lote fora do aeroporto"
  ficou falsa (2h no Standard com 30% dão R$ 39,20 contra a diária de R$ 16,90) e saiu.
- **Férias**: Guarulhos passou a ter a diária oficial mais alta da lista (R$ 83,00) e subiu para 9º no
  ranking do mês, acima de Vitória.

### Corrigido de passagem

- Garageinn de VCP ainda na tabela anterior a 12/11 em como funciona e é seguro (398,30 / 853,50 /
  1.707,00 para 321,30 / 688,50 / 1.377,00).
- Mais próximo de GRU: Aeropark contra Aerovalet na descoberta era "R$ 10,00 a R$ 30,00 de dois a
  seis dias" e "R$ 56,00 em sete" (é R$ 6,00 a R$ 18,00 e R$ 49,00).
- `meta_description` do post do Bandeira dizia "a partir de R$ 40,00".

### Resíduos justificados

- Tabela "site anuncia x reserva cobra" do post do Bandeira, e frases "o site anuncia R$ 18,49" (VCP
  e os posts de Confins, onde o Bandeira de Vespasiano já estava no preço da reserva desde 07/10).
- R$ 18,49 e R$ 93,18 da Aerovalet Viracopos, que cobra de fato a tabela que o Bandeira anuncia.
- R$ 360,00 no terminal 3: são 15 x R$ 24,00 do Premium acima de 30 diárias, não o 5 diárias velho.
- "17 de setembro de 2026" que sobra nos posts de terminal, segurança, mais próximo e convênio: é a
  data da conferência de formas de pagamento, tags, fichas das unidades e termos de convênio, não de
  preço do oficial.
- Economy de outras praças (Galeão, Confins) e R$ 22,00 de outras praças.

### Aberto

- **Viracopos Aeroparking**: os posts dizem R$ 33,00 a diária (26/11), a ficha diz R$ 29,70 online
  (10% sobre os R$ 33,00 do local, 27/11). Fora do escopo; vale uma passada.
- Ouro Park e Aerovalet Viracopos não têm distância, van nem nota na ficha, então entraram como "não
  conferida" e sem seção própria. A contagem de pátios ficou diferente entre posts de VCP (12, 13 e
  14), porque cada um contava de um jeito.
- `meta_description` de quais os melhores de VCP (pt, en, es) ainda diz "diária a partir de
  R$ 40,00", que é dos parceiros; o post fala de todos os pátios.
- O guia completo de Confins compara com Guarulhos em números sem fonte (R$ 65,00 / 245,00 /
  625,00) e tem travessões; precisa de revisão própria.
- O post de Curitiba ainda diz que, em Guarulhos, "o pátio mais barato fica 3 km mais longe e sequer
  declara o tempo de traslado" (aberto da rodada de CWB).
- Conferir no HTML do build seguinte um post com preço (carimbo com a data da tabela) e o post do
  Bandeira VCP.

## Rodada extra de 02/12/2026: o KM64 vira Ouro Park

Fecha o primeiro "Aberto" de Viracopos que sobrou da rodada anterior. Em 27/11/2026 o KM64 sumiu
(site fora do ar, ficha do Google apagada) e o Ouro Park passou a operar no mesmo endereço, R. Laviere
Pereira da Silva, 1305, a 4,1 km do terminal. A ficha `/estacionamentos/aeroporto-viracopos/km64` já
respondia 301 para o Ouro Park; os posts do blog ainda tratavam o KM64 como lote ativo, com a diária
de R$ 18,00 e a nota de setembro.

A parte do Bandeira Park de VCP já estava feita pela `20261210170000` (reserva cobra 24,99 / 125,93 /
233,87 / 323,82, coberta 37,49). A varredura desta rodada só confirmou que nenhum 18,49 sobrou fora de
frase de anúncio.

### O post do próprio KM64 sai em 301

`km64-viracopos` (pt, en e es) descrevia um lote que não existe. Reescrever o post para o Ouro Park
herdaria um slug com o nome errado; o lugar da intenção é a ficha. O post e as duas traduções foram
despublicados (o `is_published` da tradução também, porque a rota SSG das traduções não olha o post pai)
e as três URLs respondem 301 para `/estacionamentos/aeroporto-viracopos/ouro-park`: a portuguesa por
`BLOG_RETIRED_TO_DESTINATION`, as traduções pelo mapa novo `POST_TRADUZIDO_RETIRADO` no
`src/worker.ts` (`/en/blog/km64-viracopos` e `/es/blog/km64-viracopos-precio-y-transfer`). O slug saiu
do `public/blog-slugs.json`.

### O que foi gravado

`20261211110000_km64_vira_ouro_park_blog.sql` (563 KB): **26 campos**, 14 `body_md` em `blog_post`
e 12 em `blog_post_i18n` (6 en, 6 es; em quais os melhores, `body_md` e `excerpt`), mais a
despublicação do post do KM64 e das duas traduções. Campo inteiro com trava de md5, aplicada por
`supabase db query --linked -f` numa transação com o carimbo no ledger; leitura de volta com md5
idêntico nos 26.

- pt: Bandeira Park, como pagar mais barato, é seguro, guia de preços (dona), dentro do aeroporto,
  estacionamento gratuito, Garageinn, guia completo, onde deixar o carro, quais os melhores, Estapar,
  Aeroparking, Virapark e Yellow.
- en e es: é seguro, quais os melhores, Estapar, Aeroparking e Yellow.

Todo R$ novo é do Ouro Park (13,99 descoberta, 25,99 coberta, 97,93 em 7, 419,70 em 30) ou da
Aerovalet Viracopos (18,49 / 93,18), ou diferença e múltiplo deles (12,00; 4,75; 27,98), na consulta
de 27/11/2026. Nenhum travessão entrou.

### O que mudou de sentido

- **Contagem de pátios**: o guia de preços foi de 14 para 13 lotes ("13 → 12 privados", "11 → 10
  independentes", "oito → sete têm preço aberto"); o post do Bandeira, de 14 para 13. Os posts do
  Virapark e do Garageinn foram de 12 para 13, porque ganharam as linhas da Aerovalet Viracopos e do
  Ouro Park que faltavam.
- **Virapark caiu de quarto para quinto** na diária, atrás de Aerovalet Viracopos, Ouro Park, Bandeira
  Park e Multipark.
- **Tabelas de nota do Google** perderam a linha do KM64 e passaram de "dos 12" para "de 11"; em
  quais os melhores (en, es), "thirteen / ten" virou "twelve / nine".
- **O guia de preços trocou a seção do KM64** por "Ouro Park: a menor diária, no endereço do antigo
  KM64", antes do Bandeira, e perdeu o link para `/blog/km64-viracopos/`.
- **Tabela de van**: o KM64 saiu sem substituto, porque o intervalo do Ouro Park não foi conferido.

### Resíduos justificados

- Quatro frases que dizem que o KM64 saiu e que o Ouro Park ocupa o endereço dele (Bandeira, como
  pagar mais barato e duas no guia de preços).
- "Rodovia Santos Dumont, km 64": é o endereço do Virapark (cinco ocorrências), não o lote.
- R$ 18,49 da Aerovalet Viracopos e frases "o site do Bandeira anuncia R$ 18,49", já justificadas na
  rodada anterior.

### Aberto

- Garageinn de VCP com "tabela de 20/10/2026" nos posts de estacionamento gratuito, Estapar e
  Aeroparking; a tabela vigente é de 12/11/2026. Falta conferir os valores dessas linhas contra o
  `simulate_price` e trocar a data.
- O guia completo ainda diz JF Parking a R$ 24,00 / 168,00 (consulta de 07/10), e o JF hoje não
  publica tarifa.
- Posts despublicados (o guia automático `guia-completo-aeroporto-viracopos` e outros) ainda citam o
  KM64; se algum voltar ao ar, passa pela varredura antes.
- As tabelas de nota do Google usam o snapshot de setembro.
- O Ouro Park não tem van nem nota conferidas; entrou sem essas colunas.

## Rodada extra de 03/12/2026: o valet de Guarulhos vira Valet Estação Aeromóvel, e a Aerovalet troca as vagas comuns

Três viradas no white-label, todas em unidades espelhadas (o Hub copiou pela `wl-price-mirror`):

| Vaga | Antes | Desde | Espelho |
| --- | --- | --- | --- |
| Valet do Aeropark e da Aerovalet (classe única "Valet Estação Aeromóvel", antes "Valet Premium") | Aeropark: R$ 119,20 em 1, R$ 89,90 por dia de 2 a 5, R$ 593,90 / 692,90 / 791,90 fechados, R$ 26,90 por dia acima de 30 (19/10/2026); Aerovalet: tabela do xpark de 02/12 (55,39 / 47,28 / 540,52 / 635,12 / 21,16), que durou horas | R$ 41,61 por diária de 1 a 6, R$ 291,27 fechado de 7 a 10, R$ 399,60 de 11 a 17, R$ 469,16 de 18 a 30, R$ 15,63 por diária a partir de 31; balcão x 1,25; mínimo de 2 diárias; tolerância de 3 horas | 03/12/2026 03h39 UTC |
| Aerovalet descoberta | 16,90 / 11,90 / 8,90 / 6,90 por dia (28/10/2026) | R$ 24,99 de 1 a 6, R$ 17,99 de 7 a 12, R$ 233,87 fechado de 13 a 17, R$ 323,82 de 18 a 30, R$ 10,79 por dia a partir de 31 (balcão 29,99 / 21,59 / 280,64 / 388,58 / 12,95) | 02/12/2026 21h21 UTC |
| Aerovalet coberta | 19,90 / 13,90 / 10,90 / 8,90 por dia (28/10/2026) | R$ 37,49 de 1 a 6, R$ 26,99 de 7 a 12, R$ 350,75 fechado de 13 a 17, R$ 388,60 de 18 a 30, R$ 12,95 por dia a partir de 31 (balcão 44,99 / 32,39 / 420,90 / 466,32 / 15,54) | 02/12/2026 23h01 UTC |

O pedido era só o valet (spec do WL em
`movepark-backoffice/.claude/specs/precos-valet-estacao-aeromovel-2026-12.md`), mas o
`pricing_mirror_run` desde 01/12 mostrou as duas vagas comuns da Aerovalet também viradas, e as
comparações dos mesmos campos dependiam delas; a rodada cobriu a praça inteira. Aeropark coberta e
descoberta (13/11/2026) e Pare Seguro (01/12/2026) não mudaram. Ficha: `simulate_price` lido em
03/12/2026 para as 9 vagas de GRU, 1 a 31 diárias, online e balcão (mais 45 diárias para as três
vagas da Aerovalet, que dois posts citam). A Aerovalet passou a cobrar na descoberta exatamente a
tabela do Bandeira Park e do MultiPark (24,99 / 125,93 / 233,87 / 323,82), e nos dois lados 7 diárias
custam menos que 6 (R$ 125,93 contra R$ 149,94; R$ 188,93 contra R$ 224,94).

### O que foi gravado

`20261211130000_frescor_gru_valet_estacao_aeromovel.sql` (856 KB): **80 campos**, 13 em `faq`
(7 FAQs de destino de GRU), 12 em `faq_i18n` (6 en, 6 es), 25 em `blog_post` (19 posts) e 30 em
`blog_post_i18n` (15 en, 15 es). Mais `20261211131000_frescor_gru_valet_escada_curitiba.sql`
(1 campo), achado pela varredura final no banco. Aplicadas por `supabase db query --linked -f`,
cada uma ensaiada antes numa transação desfeita, com o par no ledger
(`supabase_migrations.schema_migrations`). Leitura de volta: 81 de 81 idênticos.
`lint:bloco-fato` ok, 12 blocos; `site_rebuild_health()` em `ok` logo depois.

Posts: as duas donas de preço (`preco-estacionamento-aeroporto-guarulhos-saiba-tudo-aqui`,
`como-estacionar-barato-no-aeroporto-de-guarulhos`, com o bloco "em números" trocado pela saída de
`lint:bloco-fato --print GRU`), terminais 1, 2 e 3, mensal, GRU Airport, guia das 5 opções, guia do
aeroporto, mais próximo (bloco também), segurança, Aeropark coberta, quanto custa, convênio, vaga
coberta ou descoberta, fim de ano, voo atrasou, Uber, preço de Curitiba e barato em Curitiba (os
dois últimos comparam com Guarulhos). Nove subagentes reescreveram por grupo sobre um brief com a
ficha e a lista de vencidos; o verificador conferiu que todo R$ novo é valor da ficha, do oficial
ou de terceiro já no texto, ou soma e diferença de dois deles.

### O que mudou de sentido

- **O valet deixou de ser o produto caro da praça.** Semana a R$ 291,27 (era R$ 593,90), quinzena
  a R$ 399,60 e mês a R$ 469,16. Em 15 diárias ele passou para **baixo do Standard do oficial**
  (R$ 102,40 abaixo, era R$ 190,90 acima) e do edifício garagem (R$ 238,40 abaixo); em 30, fica
  abaixo da coberta (R$ 717,00) e da descoberta (R$ 537,00) do Aeropark, acima só da coberta da
  Aerovalet (R$ 388,60). "A coberta sai na frente do valet em toda faixa, nos dois pátios" e "o
  oficial ganha no valet" saíram. O valet **exige 2 diárias** (R$ 83,22): toda célula "1 diária" do
  valet virou "mínimo de 2 diárias". Os dois pátios cobram o mesmo, e os textos passaram a dizer
  isso e a descrever o produto: carro entregue ao manobrista no acesso da Estação
  Aeroporto-Guarulhos (CPTM) e Aeromóvel até os terminais. "Valet Premium" não existe mais.
- **A Aerovalet perdeu a faixa de 15 a 22 diárias.** Na descoberta, a Pare Seguro é a mais barata
  em toda duração de 2 a 30 (R$ 199,90 contra R$ 233,87 e R$ 323,82). A Aerovalet fica só com a
  diária avulsa (R$ 24,99, única que vende 1 diária) e com a coberta a partir de 15 diárias.
- **"O Aerovalet cobra menos que o Aeropark em todas as durações" caiu.** Na descoberta, o Aeropark
  é mais barato de 2 a 6 (R$ 19,90 contra R$ 24,99 por dia) e em 18 (R$ 322,20 contra R$ 323,82);
  a Aerovalet retoma de 7 em diante (R$ 6,37 em 7, R$ 49,63 em 15, R$ 213,18 em 30). Na coberta,
  o Aeropark é o mais barato de 2 a 14 (R$ 174,30 na semana) e a Aerovalet de 15 a 31 (R$ 350,75 e
  R$ 388,60). A tese do post "mais próximo" ("ficar mais perto custa mais em toda duração") virou
  "na viagem curta o mais perto é também o mais barato".
- **Os degraus da Aerovalet mudaram de lugar.** Só 6 para 7 cai (R$ 149,94 para R$ 125,93 na
  descoberta, R$ 224,94 para R$ 188,93 na coberta; com 5 dias não compensa, R$ 124,95). Os de
  16/17 e 29/30 sumiram: de 13 a 17 e de 18 a 30 o preço é fechado e toda virada de faixa sobe;
  acima de 30 volta a somar R$ 10,79 por dia (31 = R$ 334,49), em vez do piso de R$ 6,90. "20 sai
  mais barato que 15" e "reserve 17 ou 30" saíram do mensal, da FAQ e das vésperas.
- **Coberta x descoberta na Aerovalet** deixou de ser "R$ 3,00 por dia que não pesa": R$ 12,50 na
  diária avulsa (50%), R$ 63,00 na semana, R$ 64,78 no mês (R$ 2,16 por dia). O piso de cobertura
  barata da praça passou ao Aeropark (R$ 6,00 por dia).
- **Contra o oficial**: a Aerovalet em 15 diárias ficou 53,4% abaixo do Standard (era 64,4%) e a
  economia máxima da quinzena passou a ser a Pare Seguro contra o Premium (R$ 438,10, 68,7%; era
  R$ 459,50, 72,0%); no mês, R$ 204,18 abaixo do Standard (era R$ 321,00). A "escada" do post
  barato desce pelo Aeropark e termina na Pare Seguro (R$ 302,10, 60%, era R$ 323,50 e 64%), e o
  post de Curitiba que a cita acompanhou.
- **Convênio**: a vantagem da reserva online encolheu, mas não virou (convênio de 30% custa
  R$ 7,14 a mais por dia, era R$ 15,23; "mais de cinco vezes" em 30 diárias virou "mais de três";
  o desconto para empatar caiu de 63,2% para 45,6% sobre R$ 45,90). **Quanto custa**: a diária de
  entrada de Guarulhos passou à Pare Seguro (R$ 15,90, mínimo 2); a Aerovalet a R$ 24,99 desceu no
  ranking nacional da avulsa. **Uber**: sem a Aerovalet na conta, Moema sem dinâmica cai de 21
  para 14 diárias. **Fim de ano**: a coberta mais barata das 12 diárias passou ao Aeropark
  (R$ 298,80). **Vaga coberta**: "Pare Seguro e Aerovalet vão em direções opostas" caiu.

### Corrigido de passagem

- Guia do aeroporto (pt): a linha da Aerovalet na tabela dizia "Valet" com os preços da
  descoberta; a Dica mandava quem tem pouco tempo para a Aerovalet "a 2,8 km" (é 4,85 km; o
  parceiro mais perto é o Aeropark, 1,88 km) e a seção do oficial repetia os 2,8 km.
- Guia das 5 opções (pt, en, es) e excerpt en do GRU Airport datavam a descoberta do Aeropark em
  19/10/2026 (data do valet antigo); é 13/11/2026. FAQ do post do Aeropark datava o valet em 13/11.
- Guia do aeroporto: "deixa o carro com o valetista" e "Aerovalet é um serviço de valet premium"
  viraram a descrição da unidade (descoberta, coberta com van, Valet Estação Aeromóvel).
- Post de Curitiba: "em Guarulhos o pátio mais barato fica 3 km mais longe e sequer declara o tempo
  de traslado" (aberto da rodada de CWB) virou "cerca de 2 km mais longe que o parceiro mais perto,
  com 10 minutos de van declarados na ficha" (Pare Seguro 3,97 km, Aeropark 1,88 km).

### Verificador e resíduos

Lista de vencidos: as três tabelas velhas e seus múltiplos de 1 a 31, balcões, as diferenças
derivadas (178,50; 207,00; 267,00; 97,30; 83,30; 323,50; 321,00; 459,50; 66,10; 397,70; 105,00;
118,30; 16,66; 6,00; 330,00), "Valet Premium" e "28/10/2026" por extenso em pt, en e es. Valores
que coincidem com tabela válida só passaram depois de lidos em contexto: 19,90 e múltiplos
(Aeropark descoberta), 26,90 (Aeropark coberta; Estapar Confins), 10,90 e 11,90 (Pare Seguro online
e balcão de 7 a 14), 83,30 (balcão da Pare Seguro na semana), 218,00 (edifício garagem menos
coberta da Pare Seguro), 6,90 (degrau 17 para 18 da coberta do Aeropark), 16,90 (Plenty, Congonhas),
149,00 e 119,00 (Confins), 59,70 (Abbapark). Resíduos justificados: "28/10/2026" da Aerovalet de
Congonhas (tabela dela, não mudou) e uma frase de histórico explícito no post barato ("na tabela de
28 de outubro de 2026, esticar a reserva devolvia dinheiro"). A varredura final no banco não acha
valor exclusivo das tabelas velhas em nenhum campo publicado.

**Armadilha nova**: o post de Curitiba escapou da primeira varredura porque só citava Guarulhos por
percentual (64%) e diferença (R$ 5,00 por dia), nenhum dos dois na lista de vencidos. Depois da
primeira migration, varra de novo o acervo inteiro pelo **nome do parceiro** e pela **data da tabela
velha**, não só pelas cifras.

### Aberto

- Aerovalet com 7 diárias mais barata que 6 nas duas vagas comuns (tabela do parceiro; o texto
  descreve o degrau, não o esconde).
- O guia do aeroporto (pt) segue com a tabela de "estacionamentos por distância" com lotes sem
  ficha (aberto da rodada de 01/12).
- Confirmar no HTML do build seguinte o carimbo "Preços conferidos no motor de reservas em
  3 de dezembro de 2026" num post de preço de GRU.

## Rodada extra de 03/12/2026: Virapark baixa a faixa de 15+ diárias

**O que mudou.** Proposta da Movepark aprovada pelo cliente (card 17tn9ea667r, Fera's Space): a vaga
coberta do Virapark passou a cobrar **R$ 24,90 por dia a partir de 15 diárias** (antes, R$ 29,90 de 7
a 30). O resto ficou: R$ 40,00 em 1 diária, R$ 32,90 de 2 a 6, R$ 29,90 de 7 a 14, balcão de R$ 40,00
por dia. Motivo: a virada de 20/10 derrubou em 63% as reservas de 15+ diárias. Unidade espelhada; o
Kallef trocou o PHP do WL em 03/12 e o espelho copiou às 12h07 (`mirror_sampled_at` 15:07 UTC). O WL
e o `simulate_price` batem ao centavo em 1, 7, 15 e 30 diárias. Novos totais: 15 diárias R$ 373,50,
30 diárias R$ 747,00. **Degrau de preço:** como a faixa vale para a estadia inteira, 14 diárias
(R$ 418,60) custam mais que 15 (R$ 373,50); 18 diárias custam R$ 448,20.

**Gravado.** `20261211160000_frescor_virapark_faixa_longa_dezembro.sql` (73 campos: 12 FAQs pt,
27 campos de post pt, 7 + 7 FAQs en/es, 10 + 10 campos de post en/es), aplicada por `pg_net` do
commit `b95c3a4c` com trava de md5 do arquivo; leitura de volta idêntica nos 73. A varredura final
pela data da tabela velha achou mais 5 campos (vaga-coberta-ou-descoberta, excerpt do como-reservar e
viracopos-aeroparking pt/en/es) que só citavam valores que não mudaram com "20/10/2026":
`20261211170000_frescor_virapark_residuos_data.sql`. O bloco "em números" dos três posts donos de
VCP é a saída de `lint:bloco-fato -- --print VCP`.

**Procurado.** Os totais de 29,90 × 15 a 31 (R$ 448,50 a R$ 926,90) nos dois formatos, as
diferenças derivadas (Garageinn menos Virapark R$ 240,00 e R$ 480,00; balcão R$ 151,50 e R$ 303,00;
bolsão F R$ 16,50 e R$ 33,00; Guarulhos R$ 176,50 e R$ 153,00; R$ 573,18 a R$ 657,38; R$ 1.593,00;
R$ 810,00), "a partir de 7/da sétima" com R$ 29,90 como valor final, e a data 20/10/2026 por
extenso e numérica perto de Virapark ou Viracopos.

**O que mudou de sentido.**
- "o valor por dia não sobe/não cai mais até 30", "a partir da sétima o preço trava, não existe nova
  faixa" e "Virapark holds R$ 29.90 with no further tiering": viraram o terceiro degrau (R$ 24,90 na
  15ª) e o aviso de que 15 diárias custam menos que 14.
- "dois degraus" virou três; "queda de 25%" do valor por dia virou 37,8% (R$ 40,00 para R$ 24,90).
- Balcão contra online: "esses 25,3% valem da sétima em diante" virou 25,3% de 7 a 14 e 37,8% de 15
  em diante; no mês, R$ 453,00 de economia (era R$ 303,00).
- Distância contra preço: Garageinn passa a custar R$ 315,00 e R$ 630,00 a mais em 15 e 30 diárias;
  "passam da metade do mês, 53,5% a mais" virou "chegam perto do mês inteiro, 84,3% a mais".
- Coberto contra bolsão F oficial: R$ 91,50 e R$ 183,00 a menos (eram R$ 16,50 e R$ 33,00); "a
  diferença dobra" segue verdade. Edifício garagem em 15 diárias: "quase R$ 800" virou "mais de
  R$ 870". "Multiplica por menos de 23" virou "menos de 19".
- "Menor preço por dia: Virapark, R$ 29,90 a partir de 7" virou R$ 24,90 a partir de 15.

**Corrigido de passagem.**
- Garageinn com a tabela de 20/10 que a rodada de 12/11 deixou: R$ 398,30 na semana (é R$ 321,30)
  no post de reserva antecipada (pt, en, es, com a diferença de balcão de R$ 21,63 para R$ 98,63),
  no de pagamento antecipado e no post da Azul; R$ 682,80 em 12 diárias (é R$ 550,80) e "R$ 324,00 a
  mais que o Virapark" (é R$ 192,00) no post de fim de ano; linhas do Garageinn datadas "tabela de
  20/10/2026" no gratuito, no Estapar e no aeroparking.
- Guia completo: "Virapark às vezes R$ 33 em alta estação" e "Garageinn às vezes R$ 52" (preço
  fechado na reserva, nunca variou assim); "custa a partir de R$ 29,90 a diária" virou R$ 13,99 do
  Ouro Park (consulta de 27/11/2026); "seguro incluído (R$ 29,90/dia)" virou "incluído na diária".
- Post de longa permanência em pt: a linha "Peso da diferença de tarifa" seguia com R$ 16,50 e
  R$ 33,00 depois da troca da tabela de cima.

**Resíduos justificados.** Duas frases históricas do post "como pagar mais barato" mantêm "tabela de
20/10/2026" de propósito ("Deixou de ser com a tabela de 20/10/2026", "a maior alavanca desde a
tabela de 20/10/2026"). O total antigo de 25 diárias (R$ 747,50) fica a 50 centavos do novo total
de 30 (R$ 747,00); a varredura casa o valor exato e não confunde os dois. R$ 303,00 continua no guia completo como a economia contra Guarulhos no mês (R$ 1.050 menos
R$ 747), número novo que coincide com uma diferença antiga.

### Complemento da mesma tarde

A varredura feita depois da rodada (acervo publicado inteiro, pt, en e es) não achou total velho do
Virapark de 15+ diárias, total velho do Garageinn de 20/10 nem "R$ 29,90 a partir de 7" sem a faixa
de 15. Três campos tinham ficado com a leitura antiga e foram para
`20261211180000_frescor_virapark_meta_guia_vcp.sql` (trava de md5, par no ledger, leitura de volta
idêntica):

- `guia-completo-estacionamento-aeroporto-viracopos`: `excerpt` e `meta_description` diziam "a partir
  de R$ 29,90 a diária", que é o que o Google mostra no snippet; passaram a R$ 24,90.
- `vale-a-pena-deixar-o-carro-no-aeroporto-ou-ir-de-uber`: "a tabela da Virapark cresce de R$ 30 a
  R$ 33 por diária a partir da segunda" passou a valer "da segunda à 14ª diária".

### Aberto

- O guia completo de Viracopos (pt) segue com afirmações sem fonte sobre seguro, GPS e "100%
  coberto"; a rodada só tirou o preço delas. Vale uma revisão de conteúdo própria.
- Confirmar no HTML do build seguinte a linha "Preços conferidos no motor de reservas em 3 de
  dezembro de 2026" num post de preço de VCP.
- Leitura do teste: reservas de 15+ diárias do Virapark em 07/12 e 14/12 (subtarefa do card).

## Rodada extra de 10/12/2026: a Aerovalet Congonhas sobe a tabela

**O que mudou.** A vaga coberta da Aerovalet em Congonhas (lpt `6b468aae`, espelhada do WL,
`checkout_mode` external) virou tabela no white-label em 02/12/2026, e o espelho copiou às 23h21 UTC
(`mirror_sampled_at`). Saiu a tabela de 28/10/2026: R$ 28,90 de 1 a 6 diárias, R$ 25,90 de 7 a 16,
R$ 19,90 de 17 a 29 e R$ 14,90 a partir de 30 (R$ 181,30 na semana, R$ 447,00 no mês), balcão de
R$ 39,05. Entrou: R$ 43,98 de 1 a 6, R$ 38,48 de 7 a 12, pacote de R$ 500,35 de 13 a 17, pacote de
R$ 692,80 de 18 a 30 e R$ 714,55 em 31; balcão 20% acima (R$ 52,78 em 1 diária). O Plenty Park
Congonhas segue na tabela de 17/11/2026 (R$ 31,90 de 3 a 6, R$ 195,30 em 7, R$ 507,00 em 30, mínimo
de 3 diárias). Toda cifra saiu de `simulate_price` lido em 10/12/2026, nas duas unidades, de 1 a 31.
Pedido da sessão de conteúdo (Conteúdo 104), com o corpo pt do Top 3 de Congonhas
(`20261211596000`) como referência.

**Gravado.** `20261211597000_frescor_aerovalet_cgh_dezembro.sql`, 20 campos: 12 em pt (`body_md`,
`excerpt` e `meta_description` de preco-estacionamento-aeroporto-congonhas e de
estacionamento-barato-aeroporto-congonhas; `body_md` e `meta_description` de
deixar-o-carro-no-aeroporto-de-congonhas; `body_md` do guia-completo de Congonhas, do
quanto-custa-deixar-o-carro-no-aeroporto, do estacionamento-aeroporto-fim-de-ano e do
voo-atrasou-estacionamento-aeroporto) e 8 em en/es (`body_md` e `excerpt` do Top 3 de Congonhas,
`body_md` do aeroporto-de-congonhas-informacoes-completas e do quanto-custa). Aplicada por `pg_net`
do commit `75745852`, com trava de md5 do arquivo e par no ledger; leitura de volta idêntica nos 20
(e os 3 campos lidos e mantidos seguem com o md5 de antes). Os originais estão guardados fora da pasta
temporária, na pasta de notas da sessão (`frescor-aerovalet-cgh-2026-12-10/orig`).

**Procurado.** Os valores do `before` do espelho e seus múltiplos de 1 a 31 diárias nos dois formatos
(66 valores, de R$ 14,90 a R$ 779,86), o balcão de R$ 39,05, as diferenças derivadas, a data 28/10/2026
por extenso e numérica perto de Aerovalet ou Congonhas, e frases sem cifra que davam a Aerovalet como
a mais barata da praça. As FAQs de Congonhas (pt, en, es) já estavam na tabela nova desde 09/12, e o
Top 3 pt veio pronto da `20261211596000`.

**O que mudou de sentido.**
- "O Aerovalet sai mais barato em todas as durações que o Plenty Park atende" inverteu: o Plenty Park
  é o parceiro mais barato de 3 diárias em diante, com exceção de 26 a 29 diárias, quando o pacote de
  R$ 692,80 da Aerovalet fica abaixo. A Aerovalet passa a ser a única parceira que aceita 1 e 2
  diárias.
- Piso da diária avulsa: era "R$ 28,90 no Aerovalet, o menor da região"; virou R$ 35,00 no The
  Parking (consulta de 27/11/2026). No post de estacionamento barato, a Aerovalet saiu do top 5 por
  diária (entrou o Express Parking, R$ 40,00) e o menor valor por dia passou ao Plenty Park em 30
  diárias (R$ 16,90).
- Faixa de preço de Congonhas: "R$ 14,90 a R$ 28,90" virou "R$ 16,90 a R$ 35,00" (barato) e a diária
  avulsa da praça "R$ 35,00 a R$ 55,00" (preço); o pacote de 30 diárias vai de R$ 507,00 a R$ 692,80.
- Fim de ano: "diferença de R$ 24,00" entre os parceiros em 12 diárias virou "o Plenty Park sai
  R$ 126,96 mais barato", com o aviso do mínimo de 3 diárias. Voo atrasado: a linha de Congonhas passa
  a mostrar o Plenty primeiro e a Aerovalet a R$ 269,36, R$ 307,84 e R$ 38,48.
- Top 3 en/es reescritos como o pt: semana R$ 74,06 e mês R$ 185,80 a favor do Plenty; balcão R$ 52,78
  contra online R$ 43,98.
- Madrugada: entre os pátios 24 horas, o mais em conta na diária avulsa passou a ser o Express
  Parking; a Aerovalet vem depois, a R$ 43,98.
- Deixar o carro: "três diárias" agora sai R$ 9,80 mais barato no pacote oficial (R$ 85,90) que no
  Plenty (R$ 95,70); a frase "Aerovalet mais barato em todas as durações" saiu.

**Corrigido de passagem.**
- Preço: a diária da Aerovalet era chamada de "a mais alta da praça", o que não era verdade; o texto
  agora diz que ela fica na parte de cima da faixa.
- Informações completas en/es: distâncias arredondadas trocadas pelas medidas no banco (738 e 863 m).
- Quanto custa (pt, en, es): a linha de Congonhas datava tudo em 05/09/2026; passou a separar a
  Aerovalet (02/12) e o Plenty (17/11) do resto (05/09).

**Resíduos justificados.** R$ 35,00, R$ 245,00 e R$ 525,00 são do The Parking (diária de 27/11/2026
vezes 1, 7 e 15); R$ 280,00 é o Express Parking em 7 diárias; R$ 181,30 e R$ 388,50 são o oficial de
Campo Grande; R$ 28,90 é o Decolar Park (26/11/2026); R$ 19,90 e R$ 25,90 nas linhas de Curitiba e
Campo Grande do quanto-custa; R$ 420,00 é o Econômico 3 de Confins; R$ 245,00 no voo-atrasou é a
BePark de Confins. Os acertos de "28 de outubro de 2026" e R$ 19,90 perto de Aerovalet são de
Guarulhos (frase histórica e Aeropark), fora desta rodada.

### Aberto

- `guia-completo-dos-estacionamentos-proximos-ao-aeroporto-de-congonhas`: a `meta_description` cita
  "R$ 32,54 em setembro de 2026", valor que não bate com nenhuma tabela conhecida de setembro. Ficou
  como estava; precisa de fonte ou de troca.
- O quanto-custa cita o oficial de Congonhas "a partir de R$ 39,90 com reserva" (05/09/2026), e o Top 3
  cita R$ 44,90 para a mesma data. Reler a tabela da Estapar e alinhar os dois.
- Distâncias arredondadas (740 e 860 m) seguem no fim de ano e no deixar-o-carro; são fato de ficha e
  batem com o banco no arredondamento.
- Confirmar no HTML do build seguinte a linha "Preços conferidos no motor de reservas em 2 de dezembro
  de 2026" num post de preço de Congonhas.

## Rodada extra de 17/12/2026: a Pare Seguro sobe a faixa de 7 a 14 diárias

A Pare Seguro pediu a alta na reunião de 16/12 e aprovou em 17/12 o estudo do mesmo dia (vendas de 1
a 17/12: 264 reservas na faixa, 42% das vendas e 33% da receita). A descoberta foi trocada pelo
agendamento (`pricing_schedule` d9fd906c, aplicado pelo cron às 15h47, com a tabela anterior em
`replaced`). Unidade nativa, sem espelho.

| Faixa da descoberta | Até 17/12 | Desde 17/12/2026 |
| --- | --- | --- |
| 2 a 6 diárias | R$ 15,90 por dia | sem mudança |
| 7 a 14 diárias | R$ 10,90 por dia (7 por R$ 76,30, 14 por R$ 152,60) | **R$ 13,90 por dia** (7 por R$ 97,30, 14 por R$ 194,60) |
| 15 a 30 diárias | R$ 199,90 fixo | sem mudança |
| Acima de 30 | R$ 10,90 por dia extra | sem mudança |
| Balcão (riscado) de 7 a 14 | R$ 11,90 | R$ 15,40 (decisão do Kallef: mantém cerca de 10% e a escada do riscado em ordem; é o único riscado que não termina em ,90) |

Por que R$ 13,90: é o único valor em ,90 entre o piso de R$ 13,63 (abaixo dele 7 diárias seguem mais
baratas que 6) e o teto de R$ 14,28 (acima dele 14 diárias passam do pacote de R$ 199,90). A coberta
e a Vaga Max não mudaram.

### O que foi gravado

Migration `20261217190000_frescor_pare_seguro_gru_faixa_7_a_14.sql` (1,1 MB, aplicada por
`supabase db query --linked -f` e registrada com `migration repair`): **112 campos**, sendo 20 em
`faq`, 20 em `faq_i18n` (10 en, 10 es), 48 em `blog_post` e 24 em `blog_post_i18n` (12 en, 12 es).
Leitura de volta: 112 de 112 idênticos. `lint:bloco-fato` ok, 12 blocos (o bloco de Guarulhos é a
saída do `--print GRU`, que agora traz a nota da Pare Seguro: 4,9 em 11 avaliações).

### O que mudou de sentido

- **A inversão da semana acabou.** "7 diárias custam menos que 6 (ou que 5)" e "viagem de 5 ou 6
  dias, reserve 7" saíram de toda frase da Pare Seguro: hoje 7 diárias custam R$ 1,90 a mais que 6, e
  15, R$ 5,30 a mais que 14 (era R$ 47,30). A regra curta do post de como estacionar barato ficou só
  com o Aerovalet (6 dias, reserve 7) e com a coberta da Pare Seguro (11 a 14 dias, reserve 15), e a
  linha da Pare Seguro saiu da tabela de degraus. No post do Carnaval o exemplo que abre a seção
  passou a ser o Aerovalet.
- **O menor preço de Guarulhos continua sendo o da Pare Seguro** na descoberta de 2 a 30 diárias: a
  semana (R$ 97,30) fica R$ 28,63 abaixo do Aerovalet e R$ 35,00 abaixo do Aeropark (eram R$ 49,63
  e R$ 56,00). Contra o Standard do oficial, a semana fica R$ 383,70 abaixo, ou 79,8% (eram
  R$ 404,70 e 84,1%); contra o oficial do T3, 84% (era 87%).
- **Post do Uber.** O carro compensa até 8 diárias saindo do Tatuapé, 10 de Santana e 13 de Moema
  (eram 10, 12 e 14); com dinâmica de 1,5 vez, 12 do Tatuapé (eram 14). Pinheiros e Santo Amaro
  seguem ganhando o mês.
- **Post do fim de ano.** As 12 diárias das festas (R$ 166,80) passaram a custar mais que a ida e
  volta de aplicativo de referência sem dinâmica (R$ 146,00); o carro ganha com dinâmica.
- **Coberta contra descoberta.** A diferença na semana caiu de R$ 196,00 para R$ 175,00 (256,9%
  para 179,9%), e de R$ 28,00 para R$ 25,00 por dia.
- **Online contra balcão.** R$ 10,50 na semana (eram R$ 7,00); a faixa de desconto ficou de 9% a 11%.

### Datas

Toda cifra da Pare Seguro passou a citar a tabela de 17/12/2026, inclusive o pacote de R$ 199,90,
porque a data é a da tabela inteira. O oficial de Guarulhos segue em 01/12/2026, e frase que juntava
os dois ("nas tabelas de 1º de dezembro") foi desdobrada. Menção histórica ficou em 01/12 ("a menor
semana mudou de dono em 1º de dezembro", "desde 1º de dezembro" no mensal).

### Verificador e resíduos

Todo R$ novo sai do `simulate_price` de 17/12 (8 vagas de GRU, 1 a 31 diárias, online e balcão) ou
de diferença entre dois totais da ficha. Valores procurados: R$ 10,90 e R$ 11,90 e os múltiplos de 7
a 14 diárias, online e balcão, nos formatos brasileiro e de ponto decimal. Resíduos que ficam:
R$ 10,90 como diária extra acima de 30 (segue valendo), R$ 119,00 em Confins e R$ 11,90 em Brasília
e no Virapark (outros pátios). Diferenças sem cifra antiga (R$ 404,70, R$ 56,00, R$ 196,00,
R$ 19,10, "sete vezes", 87%) foram achadas numa segunda varredura por valor derivado.

### Aberto

- A leitura do efeito é pela participação da faixa nas vendas (42% antes da alta). Abaixo de 36%
  por 5 dias seguidos, a proposta apresentada ao parceiro é voltar para R$ 12,90.
- Se a tabela voltar, a rodada se desfaz a partir dos 112 textos originais em
  `docs/specs/frescor-originais/20261217-pare-seguro-gru.json` (com o md5 de cada um).
- As traduções em inglês e espanhol não têm o bloco "em números" conferido pelo lint.

## Conferências com data marcada

Post de calendário publica preço para uma janela futura, então ele vence antes da janela chegar. Cada
um entra aqui com o mês em que precisa ser conferido, e a rodada daquele mês só fecha depois de
passar por ele.

| Mês da conferência | Post | O que conferir | Origem |
| --- | --- | --- | --- |
| Janeiro de 2027 | `estacionamento-aeroporto-carnaval` | Totais de 4, 5, 6 e 7 diárias de cada parceiro das cinco praças (GRU, CGH, VCP, CNF, CWB) pelo `simulate_price`, contra a consulta de 08/12/2026 gravada no post. Conferir também as datas de tabela citadas por unidade, a tarifa oficial de GRU e VCP e as quatro do bloco de outras praças (GIG, SSA, REC, BSB, lidas em 30/11/2026 para entradas de dezembro, duas delas com tarifa dinâmica). Fazer antes da janela de compra do feriado (saída de 5 a 10/02/2027) | [Conteúdo 95](https://app.clickup.com/t/17tn9e9x0ph), migrations `20261211410000` e `20261211480200` |

O post do Carnaval cita parceiro com nome, total e data de tabela em várias tabelas e no resumo, e
as faixas de 7 diárias (Pare Seguro e Aerovalet em Guarulhos) são o trecho que mais depende de
tabela. Qualquer virada de parceiro dessas praças antes de janeiro já o coloca na varredura normal
do passo 2; a linha acima garante a conferência mesmo sem virada.

## O procedimento, para a próxima rodada

> Desde 12/11/2026 o método mora na skill `.claude/skills/frescor-de-preco/SKILL.md`, que cobre
> também a virada de um parceiro só (o caso que a motivou foi a Aeropark). Os passos abaixo são o
> resumo; a skill traz as queries, o modelo de migration e as armadilhas.

1. `select d.short_name, f.* from destination d cross join lateral public.destination_price_freshness(d.slug) f ...`
   e liste as praças que revisaram tabela desde a última rodada.
2. Para cada praça que revisou, leia o `before` e o `after` de `pricing_mirror_run` desde a última
   rodada para saber quais valores sumiram, e procure esses valores em todo campo publicado
   (pt, en, es; corpo, resumo, `meta_description`, `answer` da FAQ). Corrija os que ficaram para
   trás e grave trocando o campo inteiro com trava de `md5`, como em `20261201170000`.
3. Confira o carimbo no ar em um post de preço e em um sem preço. Se a linha aparecer com a data da
   tabela, o passo está feito.
4. Rode `bun run seo:gsc-comparar -- --antes <janela> --depois <janela>` e compute as quedas por
   página a partir de `paginas.csv` das duas coletas. Separe queda de slug consolidado, que é
   esperada, de queda em página viva, que é trabalho.
5. Antes de consolidar qualquer par, **meça os dois lados na janela mais recente**. O vencedor é o
   que tem impressão, e não o que foi escrito por último.
6. Passe pela tabela "Conferências com data marcada" e faça as linhas do mês, mesmo que nenhum
   parceiro tenha virado tabela.

## Armadilha de coleta, agora fechada no código

O coletor nomeia a pasta pela data final da janela, então duas coletas que terminam no mesmo dia
disputam o mesmo diretório. Nesta rodada eu rodei `seo:gsc-baseline` sem argumento e sobrescrevi a
coleta de 15 dias que outra sessão havia gravado duas horas antes em
`docs/specs/dados/gsc-baseline-2026-09-14`, para o Conteúdo 21. Restaurei com `git checkout` e nada
se perdeu.

**O buraco foi fechado no mesmo dia, no commit `58129099`.** O coletor compara o `meta.json` que já
está na pasta com a janela da rodada e para **antes de qualquer chamada de rede** quando elas
diferem. Reproduzi o meu próprio erro depois do fix: a rodada sem argumento recusa gravar sobre a
janela de 31/08 a 14/09, sai com código 1 e não toca na pasta. A regra pura é `conflitoDeJanela` em
`scripts/gsc-baseline.logic.mjs`, com teste, e está documentada em
[baseline-search-console.md](./baseline-search-console.md).

Ou seja, a rotina não depende mais de alguém lembrar de olhar o `git status`. Quem quer outra janela
passa `--inicio` e `--fim`; quem quer substituir de propósito passa `--force`.
