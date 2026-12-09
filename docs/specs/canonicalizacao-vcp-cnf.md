# Mapa de canonicalização: Viracopos e Confins

**Status:** definido, revisado com o Diego e **aplicado em 28/08/2026**: os 11 redirects estão em
`BLOG_CONSOLIDATED_SLUGS`, os perdedores saíram de publicação e as sete donas passaram pela
revisão de conteúdo (as três de cabeça na atividade de consolidação; melhor, reserva, guia do
aeroporto e o genérico de reserva nesta rodada, com preço do motor de 28/08/2026).
**Atividade:** [Conteúdo 02, mapa de canonicalização](https://app.clickup.com/t/86ak6h4tz)
**Planilha:** uma linha por post do acervo inteiro, as quatro praças mais os aeroportos fora da
onda, em [`dados/mapa-canonicalizacao-blog.csv`](./dados/mapa-canonicalizacao-blog.csv)
**Depende de:** [canonicalizacao-gru-cwb.md](./canonicalizacao-gru-cwb.md) (o molde e os
critérios), [baseline-search-console.md](./baseline-search-console.md),
[plano-conteudo-aeroportos.md](./plano-conteudo-aeroportos.md)

## Como o vencedor foi escolhido

Mesmos critérios do mapa de GRU e CWB, com uma diferença a favor: este mapa já nasceu com o
baseline do Search Console congelado (27/08/2026), então a eleição usou clique, impressão e
posição reais de 16 meses, não só o rastro da migração.

1. **Rastro de tráfego.** Quem já recebe a consulta ganha.
2. **Slug que casa com o termo de cabeça**, como desempate.
3. **Profundidade e frescor**, por último.

Nenhuma vencedora de 15/08/2026 foi rebaixada. A única mudança sobre aquela rodada é de
classificação, explicada abaixo no cluster de preço.

## O trio de cabeça por aeroporto

### Viracopos (VCP)

| Cluster de cabeça | Página dona | Complemento |
| --- | --- | --- |
| preço, valor, diária | `/blog/estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica/` | `/precos/aeroporto-de-viracopos` |
| barato, economia, desconto | `/blog/como-pagar-mais-barato-no-estacionamento-do-aeroporto-viracopos-em-2024/` | `/estacionamento-mais-barato/aeroporto-de-viracopos` |
| proximidade, perto, onde deixar | `/blog/onde-deixar-o-carro-estacionado-em-viracopos/` | `/destinos/aeroporto-de-viracopos` |

**Por que a dona de preço é o guia, e não um post com "preço" no slug.** O Google já elegeu. No
baseline, quem recebe "estacionamento viracopos preço" (posição 6,0), "estacionamento aeroporto
viracopos preço" (9,4) e "valor estacionamento aeroporto viracopos" (6,3) é o guia, que soma 451
cliques em 16 meses, a página mais forte do blog em VCP. Os posts dedicados de preço aparecem
nessas mesmas consultas na posição 80 ou pior. Slug no critério 2 não vence rastro no critério 1.

**A reclassificação de `como-pagar-mais-barato-...-em-2024`.** Em 15/08 ela venceu o cluster que
na época se chamava "preço", e três slugs de preço apontam para ela. Com a régua de 26/08, que
separa preço de barato, o lugar dela é a dona de BARATO: as consultas que ela recebe de verdade
são "cupom de desconto virapark" e variações. Ela segue vencedora, só muda de cluster. Os três
slugs de preço que apontam para ela precisam ser **reapontados** para a dona de preço na execução
(estão marcados na planilha).

**O quase gêmeo que o acervo escondia.** `guia-completo-estacionamento-aeroporto-viracopos-2026-precos-seguranca-e-economia`
é o mesmo título da dona de preço com "2026" no meio, e só captura a variante "preço 2026" (15
consultas, 6 cliques). É absorvido pela dona, que herda o dado de 2026 na atualização da Fase 1.

### Confins (CNF)

| Cluster de cabeça | Página dona | Complemento |
| --- | --- | --- |
| preço, valor, diária | `/blog/preco-do-estacionamento-no-aeroporto-de-confins/` | `/estacionamentos/aeroporto-confins/precos` |
| barato, economia, desconto | `/blog/estacionamento-mais-barato-no-aeroporto-de-confins/` | `/estacionamentos/aeroporto-confins/mais-barato` |
| proximidade, perto, onde deixar | `/blog/guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins/` | `/destinos/aeroporto-de-confins` |

Os 3 posts herdados ficam. Não havia o que consolidar: o problema da praça era ausência, não
duplicata. As duas donas que faltavam foram escritas e publicadas em 05/09/2026, depois que o
cadastro do BePark (Conteúdo 01) destravou a tarifa da praça. O
`top-3-estacionamentos-do-aeroporto-de-confins` (209 cliques) deixa de acumular preço e barato e
volta a ser só a dona do **melhor**, que é a intenção do slug dele.

**Confins deixou de ser praça sem parceiro em 01/09/2026.** O BePark entrou como unidade listada,
com `checkout_mode = external`. A regra da praça muda junto: onde antes valia "nenhuma promessa de
reserva por falta de parceiro", agora vale o corte normal do ADR-009, que é o da unidade externa.
O post segue sem promessa de transação, porque post não declara capacidade, e o CTA aponta para
`/estacionamentos/aeroporto-confins`, onde `getLocationCapabilities` manda.

**A dona de proximidade foi reescrita em 08/09/2026** (Conteúdo 18). Ela abria pelo preço e tinha
"Quanto custa" como primeiro H2, ou seja, disputava a intenção da dona de preço recém-publicada. A
reescrita devolveu a página ao cluster dela: a frase-chave passou a ser "estacionamento perto do
aeroporto de Confins", os nove pátios saem ordenados por distância medida no PostGIS (ADR-001), e a
comparação de valores saiu do corpo, com link para a dona de preço. Dois fatos errados caíram
junto: o Central Park era chamado de vizinho mais próximo, quando o Park Confins está a 2,87 km
contra 2,96 km dele, e o Multipark aparecia a "poucas quadras", quando está a 9,13 km e é o mais
distante da lista.

**O analisador trava nessa página com um bloqueio que não tem conserto.** Ele exige a frase-chave
dentro do slug, e o slug carrega o typo abaixo. Nenhuma frase-chave de proximidade casa, porque
todas contêm "aeroporto". Ficou o termo de cabeça real, com a exceção registrada aqui, em vez de
uma frase-chave enfraquecida para agradar a métrica.

O slug da dona de proximidade carrega o typo "aeoroporto" desde o WordPress. Fica: slug publicado
nunca muda, e o histórico mora nele.

### A dona da cabeça de Confins (04/12/2026)

O trio acima cobre preço, barato e proximidade. A consulta de cabeça, "estacionamento aeroporto
confins", não tinha dona declarada, e três URLs da Movepark dividiam a primeira página dela. Search
Console, Brasil, 02 a 29/11/2026 (a consulta inteira: 848 impressões, posição 18,3):

| URL | "estacionamento aeroporto confins" | "estacionamento confins" |
| --- | --- | --- |
| `/blog/guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins/` (dona de proximidade) | **401 impressões, posição 12,7** (celular 378 em 12,4, computador 22 em 13,6) | 9, posição 25,4 |
| `/estacionamentos/aeroporto-confins` (praça) | 170, posição 16,3 (celular 17,7, computador **14,7**) | 63, posição 14,3 |
| `/estacionamentos/aeroporto-confins/bepark` (ficha) | 157, posição 14,4 | 74, posição 15,8 |
| `/blog/top-3-estacionamentos-do-aeroporto-de-confins/` | 76, posição 57,7 | 21, posição 45,4 |
| `/blog/guia-completo-estacionamento-aeroporto-confins/` | nenhuma (voltou a 200 em 24/11) | nenhuma |

**A praça é a dona da cabeça.** É a única das três cujo title e H1 são a cabeça exata
("Estacionamento Aeroporto Confins, Belo Horizonte"), é a melhor no computador e é o desenho de
Congonhas, Curitiba e, desde 03/12, Guarulhos. A dona de proximidade recebe mais impressão, mas
recebe pelo slug e pelo histórico: o título e o H1 dela são de proximidade desde 08/09, e ela
segue dona dessa intenção. A ficha da BePark fica com a marca ("be park confins", posição 4,9).

O que mudou para o sinal parar de se dividir (migration `20261211320000_cnf_uma_url_por_cabeca.sql`,
com trava de md5; nenhum post saiu do ar):

| Página | Mudança |
| --- | --- |
| Dona de proximidade | O único link do corpo para a praça dizia "página do aeroporto de Confins na Movepark" e passou a levar a cabeça: "página de [estacionamento no aeroporto de Confins]". Os links que chegam nela já usavam âncora de proximidade e ficaram |
| `guia-completo-estacionamento-aeroporto-confins` | O meta_title abria com a cabeça exata ("Estacionamento aeroporto Confins: 12 pátios, preços de todos, tabelas 2026") e o H1 com "estacionamento no aeroporto de Confins". Viraram "Guia dos 12 estacionamentos de Confins: tabelas, van e cobertura" e "Guia dos 12 estacionamentos de Confins: preço, van e cobertura de cada um". A description perdeu junto um "a partir de R$ 13,33/dia (BePark 30 dias)" que não saiu do motor e um "Reserve online" que a BePark, externa, não oferece pela Movepark. O link de contexto para a praça com a cabeça na âncora já tinha entrado em 03/12 (`20261211290000`, Conteúdo 117) |
| Ficha da BePark | Nada. O H1 "BePark - Estacionamento Aeroporto Confins" é o nome canônico de toda ficha ([url-estacionamentos.md](./url-estacionamentos.md)), e trocar o molde mexeria em todas as praças. A ficha não linka a praça por decisão de produto (`cascaDaFicha.logic.ts`) |

O guia republicado em 24/11 era o risco maior: o slug carrega a cabeça e, em quatro dias de
outubro, ele levou 944 impressões dela na posição 11,5 ([ataque-cnf-bepark.md](./ataque-cnf-bepark.md)).
Saiu da cabeça antes de o Google voltar a mostrá-lo nela.

**Corpo reescrito em 04/12/2026.** O texto de 24/11 (51 mil caracteres) contradizia o resto da
praça: falava em "20+ pátios", citava pátios que não estão no mapa de Confins (SKY Park, uma
"Garageinn CNF climatizada"), trazia "estatísticas de roubo" e "histórico de sinistros" sem fonte,
abria com um preço que não era o das donas, mostrava 24 âncoras `<a name>` cruas na tela e tinha
zero imagem no corpo (as quatro do repo eram placeholders de 3 KB). Foi reescrito do zero pela skill
`blogpost-seo-geo` contra as fichas: os 12 pátios do mapa (o BePark, único parceiro, com preço do
motor; os 11 lotes mapeados com o `researched_*` de 27/11) mais o oficial do BH Airport, conferido
no site em 04/12, em tabelas de preço, nota do Google e distância do PostGIS. Quatro imagens novas
do Higgsfield. A frase-chave do texto é "estacionamentos de Confins", fora da cabeça; o title
continua sem ela (o `meta_title` encurtou para "Os 12 estacionamentos de Confins: preço, nota e
distância", 57 caracteres). O analisador acusa "frase-chave no slug" porque o slug congelado é a
cabeça, e esse vermelho fica por decisão: trocar a frase-chave pela cabeça desfaria esta seção.
**O preço dos 11 lotes mapeados envelhece sem aviso**: entra na passada de frescor seguinte
(a partir de 27/12/2026) junto da FAQ de destino.

**Auditado no mesmo dia.** O corpo novo foi conferido linha a linha: as 13 linhas da tabela de preço
contra o `researched_*` de 27/11 e o motor (BePark R$ 45,00, R$ 135,00, R$ 200,00 e R$ 400,00, este
igual de 14 a 30 diárias), as distâncias contra o PostGIS, o bloco de fato contra o
`lint:bloco-fato` e os oito links internos contra posts publicados. Saíram só dois ajustes
(`20261211320100`): "a Bandeira Park" virou "o Bandeira Park", como no resto do texto, e a frase que
punha as quatro cobertas de 30 diárias "a menos de R$ 50,00 um do outro" passou a dizer "numa faixa
de R$ 50,00", porque de R$ 350,00 a R$ 400,00 a diferença é exatamente essa.

**Revisado em 09/12/2026.** Os riscos anotados no Conteúdo 117 (42 travessões, "20+ pátios" contra
"12 pátios") já tinham saído na reescrita de 04/12. A revisão conferiu de novo o motor, o
`researched_*`, as notas do `google_place_snapshot` e os nove links internos, e corrigiu seis pontos
(`20261211480300`): "o pátio mais barato do aeroporto" a R$ 60,00 virou "o pátio oficial mais
barato", porque o Auto Park Brasil cobra R$ 20,00; a frase do cupom do Bandeira Park passou a dizer o
que o `research_source` registra; três frases seguidas abrindo com "No" foram reescritas; a diferença
coberta x descoberta no mês vai até R$ 64,80, não R$ 65,00; o perfil de quinze dias a um mês ganhou o
Bandeira Park (R$ 388,50), que faltava; e o desconto Azul no BePark ganhou a data da confirmação
(09/10/2026). As notas do Google seguem as de novembro, com a contagem lida em novembro; o snapshot de
06/12 tem contagens um pouco maiores e as mesmas notas.

**Um sinal a acompanhar.** Na semana de 24/11 a 02/12 a praça caiu para 29,2 na cabeça (30
impressões), e a dona de proximidade segurou 12,5 no celular. A janela é curta demais para dizer
se é queda ou ruído.

**Como medir:** na linha semanal da seção 5 de
[rotina-semanal-busca-e-ia.md](./rotina-semanal-busca-e-ia.md), a coluna CNF (16,5 em 23/11) e, na
consulta por página, a praça subindo e a dona de proximidade saindo da cabeça. Como em Guarulhos, o
Google leva de duas a quatro semanas para reler título e link; a primeira leitura que vale é a de
28/12/2026, e o acompanhamento vai até 04/01/2027.

## As demais donas por intenção (VCP)

| Intenção | Página dona |
| --- | --- |
| melhor, comparativo | `quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024` (desde 15/08, expandida em 10/09) |
| reserva, como funciona | `estacionamento-aeroporto-viracopos-como-reservar-antecipadamente-e-garantir-sua-vaga` |
| guia do aeroporto | `guia-completo-descubra-o-melhor-do-aeroporto-viracopos` |
| reserva genérica, sem praça | `como-reservar-um-estacionamento-com-pagamento-antecipado` |

O título da dona de reserva promete "garantir sua vaga", que o ADR-009 proíbe. O título muda na
revisão de conteúdo; o slug fica.

A dona de proximidade já recebe as consultas de setor ("bolsão f viracopos", "estacionamento f
viracopos"), o embrião do cluster de terminal e setor da Fase 4 em VCP, como o post do GRU
Airport é em Guarulhos.

## O que será redirecionado

11 posts novos saem de publicação e respondem 301 na dona, mais 3 reapontes sobre redirects que
já existem. Nada disso está aplicado: o mapa é a decisão, a execução é a atividade de consolidação
de VCP e CNF.

### Viracopos, 11 posts novos

| Perdedor | Vencedor | Cluster |
| --- | --- | --- |
| `guia-completo-estacionamento-aeroporto-viracopos-2026-precos-seguranca-e-economia` | guia VCP (dona de preço) | preço |
| `qual-o-valor-da-diaria-do-estacionamento-no-aeroporto-viracopos-2024` | guia VCP (dona de preço) | preço |
| `qual-e-o-valor-da-diaria-estacionamento-aeroporto-viracopos` | guia VCP (dona de preço) | preço |
| `onde-estacionar-proximo-ao-aeroporto-de-viracopos` | `onde-deixar-o-carro-estacionado-em-viracopos` | proximidade |
| `estacionamento-vcp-onde-deixar-o-carro-em-viracopos-sem-dor-de-cabeca` | `onde-deixar-o-carro-estacionado-em-viracopos` | proximidade |
| `onde-estacionar-meu-carro-em-aeroporto-viracopos-em-2024` | `onde-deixar-o-carro-estacionado-em-viracopos` | proximidade |
| `garanta-desconto-no-estacionamento-do-aeroporto-viracopos-com-a-movepark` | `como-pagar-mais-barato-no-estacionamento-do-aeroporto-viracopos-em-2024` | barato |
| `como-pagar-menos-no-estacionamento-do-aeroporto-campinas` | `como-pagar-mais-barato-no-estacionamento-do-aeroporto-viracopos-em-2024` | barato |
| `por-que-o-virapark-se-destaca-como-melhor-estacionamento-do-aeroporto-campinas` | `quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024` | comparativo |
| `como-reservar-vaga-no-estacionamento-do-aeroporto-de-viracopos` | `estacionamento-aeroporto-viracopos-como-reservar-antecipadamente-e-garantir-sua-vaga` | reserva |
| `viracopos-para-iniciantes-guia-para-uma-viagem-tranquila-e-sem-estresse` | `guia-completo-descubra-o-melhor-do-aeroporto-viracopos` | guia do aeroporto |

### Viracopos, 3 reapontes

Os três estavam em `BLOG_CONSOLIDATED_SLUGS` desde 15/08 apontando para a vencedora da época, que
agora é a dona de barato. A intenção deles é preço, então o alvo mudou para a dona de preço
(**executado em 28/08/2026**, junto com as inversões de CWB da revisão cruzada):

`preco-estacionamento-aeroporto-viracopos-saiba-tudo-aqui` ·
`quanto-custa-deixar-o-carro-no-aeroporto-viracopos-por-7-dias` ·
`quanto-custa-para-estacionar-no-aeroporto-viracopos`

### Ajustes feitos na aplicação

Três donas trocaram de título na revisão de conteúdo, com o slug intacto: a de melhor virou
"Melhores estacionamentos do Aeroporto Viracopos em 2026" (reescrita answer-first, sem concorrente
citado e sem link pra quem vende vaga), a de reserva virou "Como reservar estacionamento no
Aeroporto Viracopos", tirando a promessa "garantir sua vaga" do título, como o ADR-009 manda, e a
de barato virou "O mais barato no estacionamento do Aeroporto Viracopos em 2026" em 08/09/2026. O
motivo do terceiro é o slug congelado: ele lê "mais barato no estacionamento do aeroporto
viracopos", então a frase-chave só casa com título, slug e primeira frase ao mesmo tempo quando
"barato" vem antes de "estacionamento" no H1. O guia do aeroporto e o post genérico de reserva
perderam travessão, promessa e link de parceiro.

### A dona de melhor, expandida em 10/09/2026

Ela era a última dona de VCP presa no passo 2 desta lista, "expansão das donas ao padrão": tinha
**1.096 palavras** contra 5.325 da dona de preço, 4.070 da de barato e 3.692 da de proximidade. O
gatilho foi a consulta de cabeça do cluster, "qual o melhor estacionamento no aeroporto de
viracopos", que vale **3.868 impressões e 65 cliques em 16 meses** no baseline de 29/08 e onde a
posição média do site é **9,4**. Pior: nessa consulta o Google mostra a ficha do Virapark (1.483
impressões, posição 10,4) e a dona comparativa entra com **85 impressões**. A página que o 301
absorveu, `qual-o-melhor-...-guia-completo-...`, recebia 721 impressões na mesma consulta, então a
fusão se defende no tráfego total das duas (12.111 contra 9.988), mas não na consulta de cabeça.
O diagnóstico não mudou o mapa: mudou o tamanho da dona.

São **3.309 palavras** agora, e a mudança de fundo é o inventário. O post comparava 4 opções numa
praça de **11 pátios**; agora traz os 7 que publicam tarifa em tabela, nomeia os 4 que só informam
preço por telefone (Eco22, Aero Viracopos, Pórtico e BR Parking) e responde por faixa de 1, 2, 3,
7, 15 e 30 diárias. Entraram as quatro variáveis que explicam a diferença de preço da praça:
distância medida no PostGIS contra "5 minutos" declarado, pacote semanal contra diária vezes sete,
o mínimo de 2 diárias do Yellow Parking (que tira a terceira diária mais baixa da praça do pódio
para quem viaja um dia só) e balcão contra online.

Duas seções nasceram para intenções órfãs que o Search Console mostrava sem dona em VCP. A
**tabela de nota do Google dos 11 pátios** cobre o cluster de avaliação e reputação, que somava
**6.749 impressões em posição 9,4** e não tinha página responsável, e ela registra o fato
desconfortável de que os dois parceiros ficam em 4,0, abaixo de cinco pátios da praça. E um H2
resolve **"aeroporto de Campinas" como o mesmo lugar**, eixo que vale 28.171 impressões em 164
consultas a uma posição média de 10,5 e que ficou sem dona quando
`como-pagar-menos-no-estacionamento-do-aeroporto-campinas` foi absorvido por uma dona que só diz
Viracopos.

Preço de parceiro do motor em 10/09/2026; de não-parceiro conferido na fonte, com data por linha,
nos mesmos valores das donas de preço e de barato, para as três não se contradizerem. Nenhuma
promessa de transação: as duas unidades da praça são `checkout_mode = external` (ADR-009). O
`excerpt` também foi reescrito, porque o antigo elegia Virapark e Garageinn e passou a contradizer
o corpo, que aponta o Bandeira Park como menor total da semana. Analisador **VERDE**, com três
avisos aceitos: densidade da frase-chave em 0,2% (a frase tem seis palavras, e 0,5% pediria ~15
repetições, o que o próprio manual da skill chama de problema da frase-chave, não do texto), nome
da capa (asset legado, já no Storage, cujo rename não traz ganho) e palavras de transição em
26,2% contra o piso de 30% do Yoast, que só subiria empilhando conector de redação escolar, o que
o portão anti-IA do projeto proíbe.

### A dona de barato, reescrita em 08/09/2026 (Conteúdo 12)

A revisão trocou o retrato de agosto pelo de setembro e entregou o que a atividade pedia: o menor
total por duração (1, 2, 3, 7, 15 e 30 diárias) com o nome de quem pratica, a economia contra o
balcão em reais e em percentual por duração, os R$ 147,00 que separam Virapark e Garageinn na
semana, o custo do dia sobrando na reserva e as três trocas de quem paga menos, começando pelos
2,7 km a mais até o terminal.

Dois ajustes de fato valem registro. Saíram os números de comparador (ParkMundo, mai/2026) e o JF
Parking, que não existe no inventário dos 12 pátios; entraram os valores conferidos na fonte em
03/09/2026, os mesmos da dona de preço, para as duas páginas não se contradizerem. E o cluster de
cupom e desconto, que é o que a página de fato recebe no Search Console (cupom de desconto
Virapark, ~530 impressões em 16 meses, posição 11), ganhou seção própria com resposta honesta em
vez dos dois parágrafos antigos. São 3.763 palavras, 8 pares de FAQPage e a superlativa "maior
diferença entre parceiros da rede" caiu, porque GRU tem spread maior (R$ 363,90 contra R$ 147,00
em 7 diárias).

### O resultado em número

| Praça | Publicados antes | Publicados depois | Redirecionados |
| --- | --- | --- | --- |
| Viracopos | 18 | 7 | 11 novos, 8 desde 15/08 |
| Confins | 3 | 3 | 0 |

## O que a execução precisa cobrir além do 301

Herdado do molde de GRU e CWB, para a atividade de consolidação:

1. **Revisão de conteúdo das donas** antes de concentrar tráfego nelas: preço com data e fonte do
   motor, concorrente e link de quem vende vaga removidos, promessa de transação reescrita como
   fato da unidade, travessão zerado.
2. **Expansão das donas ao padrão**, com parágrafo que responde pergunta nova, não enchimento. O
   molde por bloco está no mapa de GRU e CWB.
3. **Cadeia de redirect num salto só**: URL legada da raiz que apontava para post absorvido
   resolve direto na dona final via `resolveConsolidado`.
4. **Reverter** = republicar no banco e tirar a entrada do mapa, sempre os dois juntos.
