# Ataque CNF: Movepark como fonte e BePark como resposta no Google e na IA

> **Status:** aberto em 30/09/2026, com as atividades de Conteúdo 39 a 59 no ClickUp, todas com o Diego.
> **Atividade-mãe:** [Ataque CNF](https://app.clickup.com/t/86akr8jp6), irmã do Ataque GRU.
>
> **Depende de:**
> - [plano-conteudo-aeroportos.md](./plano-conteudo-aeroportos.md): o plano, as fases e o placar de citação em IA.
> - [canonicalizacao-vcp-cnf.md](./canonicalizacao-vcp-cnf.md): as donas de cada intenção em Confins.
> - [lote-mapeado-vitrine.md](./lote-mapeado-vitrine.md): regra do ADR-010.
> - [checkout-externo-por-local.md](./checkout-externo-por-local.md): cadastro da BePark.
> - O plano da venda pelo Hub, em `docs/superpowers/plans/2026-09-23-venda-pelo-hub-e-beneficios.md`.
> - [go2park-transfer-ao-vivo.md](./go2park-transfer-ao-vivo.md), [selo-parceiro.md](./selo-parceiro.md) e [avaliacoes-google.md](./avaliacoes-google.md).
>
> **Dados:**
> - Search Console de 31/08 a 14/09/2026 ([dados/gsc-baseline-2026-09-14](./dados/gsc-baseline-2026-09-14/)).
> - Baseline de 16 meses ([dados/gsc-baseline-2026-08-29](./dados/gsc-baseline-2026-08-29/)).
> - Banco vivo, consultado em 28 e 29/09.
> - Checagem da busca e dos sites concorrentes em 28/09/2026.
> - Revisão de 30 dias (§5.1): Search Console de 01 a 27/10 ([dados/gsc-baseline-2026-10-27](./dados/gsc-baseline-2026-10-27/)) e de 17 a 31/10 ([dados/gsc-baseline-2026-10-31](./dados/gsc-baseline-2026-10-31/)), placar rodado em 04/11/2026.

## 1. O gatilho

Em 28/09/2026, o Modo IA do Google respondeu "estacionamento aeroporto confins preço" citando estas fontes:

- **Bandeira Park:** o enquadramento de oficial contra particular e a faixa de preço dos particulares.
- **BH Airport:** a tabela dos pátios oficiais.
- **Zul+ e o site do Multipark.**
- **Três cards do Google Maps:** Multipark (4,8 com 1,9 mil avaliações), Space Park (4,4 com 537) e Premium Park (4,9 com 776).
- **Um parágrafo sobre o Central Park.**

A Movepark não apareceu, e a BePark também não. A resposta terminou perguntando se a pessoa prefere deixar o carro dentro do aeroporto ou pagar menos com traslado.

## 2. Diagnóstico

Não falta conteúdo. Confins tem:

- 8 posts, 5 deles escritos ou reescritos em setembro, de 3.300 a 4.500 palavras e com tabela datada;
- 21 FAQs com página própria;
- a ficha da BePark e as fichas dos 9 lotes mapeados.

Faltam posição, coerência e um motivo real para indicar a BePark.

### 2.1 Posição

Search Console, de 31/08 a 14/09/2026:

| Consulta | Impressões | Posição |
| --- | ---: | ---: |
| estacionamento aeroporto confins | 245 | 10,4 |
| valor do estacionamento no aeroporto de confins | 31 | 10,3 |
| diaria estacionamento aeroporto de confins | 35 | 11,1 |
| qual o valor do estacionamento no aeroporto de confins | 20 | 11,4 |
| quanto custa o estacionamento do aeroporto de confins | 24 | 11,5 |
| qual o melhor estacionamento aeroporto confins | 19 | 22,5 |

As páginas que recebem essas consultas, na mesma janela:

| Página | Impressões | Posição | Cliques |
| --- | ---: | ---: | ---: |
| `/estacionamentos/aeroporto-confins` | 2.277 | 9,5 | 13 |
| post de proximidade (`guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins`) | 760 | 11,6 | 5 |
| post "TOP 3" (`top-3-estacionamentos-do-aeroporto-de-confins`) | 524 | 13,1 | 0 |
| ficha da BePark | 291 | 7,6 | 3 |
| post de preço (`preco-do-estacionamento-no-aeroporto-de-confins`) | 266 | 10,4 | 4 |
| `/faq/quanto-custa-estacionar-no-aeroporto-de-confins` | 198 | 25,1 | 0 |

**Na busca de 28/09**, a Movepark entra no top 10 em 7 de 12 buscas, sempre entre a 5ª e a 10ª posição. Quase sempre é a página errada:

- para "preço" aparece o post de proximidade;
- para "com traslado" aparece a versão em inglês;
- para "30 dias" aparece uma FAQ.

O BH Airport está no top 10 das 12 buscas e é o primeiro em 9. A checagem foi feita por ferramenta, não pelo Google logado, então vale como tendência.

**A marca da BePark.** Mais de 21 mil impressões em 16 meses, somando as variações:

- bepark: 9.122
- be park confins: 4.197
- be park: 1.915
- bpark: 1.405
- bepark confins: 969
- b park confins: 896
- estacionamento bepark: 865

Nessas buscas a Movepark fica entre a 6ª e a 9ª posição. Em 28/09, o Bandeira Park aparecia duas vezes na busca "be park confins".

### 2.2 Por que o Bandeira foi citado antes de abrir

**A unidade.** Abre em 01/10/2026, na Rodovia MG-010, km 26,5, em Vespasiano, com 1.500 vagas. Pela coordenada que ele publica, fica a 9,47 km do ponto do aeroporto, medido no PostGIS. É mais longe que a BePark, que fica a 7,63 km.

**O post citado** é `bandeirapark.com.br/blog/quanto-custa-estacionar-aeroporto-confins`, de 06/09/2026, com cerca de 950 palavras:

- o título e o H1 são a pergunta literal, com o ano;
- a primeira frase dá a faixa do mercado inteiro, de R$ 7,98 a mais de R$ 60,00 por dia;
- logo abaixo vem uma caixa de "fatos verificados", com a data de cada fonte;
- a tabela compara 7 operadores por 1, 7 e 30 dias.

O Modo IA reproduziu quase literalmente o primeiro parágrafo e a caixa.

**O mesmo número se repete em todo lugar:**

- na página da unidade, no texto e no `Offer` do JSON-LD;
- no comparativo "mais barato";
- no llms.txt, que tem uma seção dizendo às IAs quando citar a marca;
- em 10 FAQs e em três idiomas;
- no Instagram;
- na imprensa: Itatiaia (10/09, quatro dias depois do post), Portal Impactto e Por Dentro de Tudo.

A leitura mais provável é que a IA confia no número que aparece igual em várias fontes.

**Os pontos fracos dele:**

- ainda não opera, não tem avaliação e o telefone de Confins é de São Paulo;
- os dois domínios divergem no preço:
  - o institucional anuncia R$ 18,49 de 1 a 6 dias;
  - o sistema de reserva cobra R$ 24,99 de 1 a 6 dias;
  - o R$ 7,98 depende do cupom BP26;
- a van sai "a qualquer hora" num site e a cada 30 minutos no outro;
- o dado de concorrente é de julho, e erra o Central Park, que publica R$ 320,00 congelado do 16º ao 30º dia.

### 2.3 As contradições da Movepark e o que falta no mapa

Fonte que se contradiz é fonte que a IA descarta. Em 28 e 29/09:

1. **`/estacionamentos/aeroporto-confins/mais-barato`** afirma, no texto e no FAQPage, que "a diária avulsa mais barata perto do Aeroporto de Confins custa R$ 45,00, no BePark", com "1 estacionamento comparado". Os nossos posts e FAQs dizem R$ 20,00, que é o do AeroPark Confins e do Auto Park Brasil. A causa é de produto: a página só enxerga preço de parceiro. Atividade: Conteúdo 39.

   **Resolvido em 06/10/2026 (Conteúdo 39), pela saída "mostrar o mercado":** a resposta agora diz "a diária avulsa mais barata perto do Aeroporto de Confins é R$ 20,00, no AeroPark Confins e no Auto Park Brasil (preço pesquisado em 08/09/2026, sem reserva online pela Movepark). Com reserva pela Movepark, a menor diária é R$ 45,00, no BePark", igual no texto visível, no FAQPage e no gêmeo Markdown. Os lotes com preço pesquisado aparecem em tabela própria, com a data. A regra vale para toda praça e mudou também Congonhas, Guarulhos, Viracopos e Tietê. O Bandeira Park de Confins está no banco com R$ 24,99 (pesquisa de 02/10); o R$ 18,49 citado na atividade é o de Viracopos. Detalhe em [`indice-precos.md`](indice-precos.md).
2. **A FAQ `quanto-custa-estacionar-no-aeroporto-de-confins`** termina o `body_md` com "A Movepark ainda não tem parceiro credenciado no Aeroporto de Confins". A frase aparece na página da praça, ao lado do card da BePark. O `answer`, que vai para o FAQPage, não tem a frase, então o texto visível e o dado estruturado divergem (ADR-002). Atividade: Conteúdo 40.
3. **O "a partir de" de Confins tem quatro valores**, conforme a página. Atividade: Conteúdo 40.
   - R$ 13,33, que é a diária de quem fica 30 dias;
   - R$ 45,00;
   - R$ 20,00;
   - R$ 20,00 a R$ 105,00.

   **Resolvido em 02/10/2026 (Conteúdo 40), itens 2 e 3:**

   - A FAQ perdeu a frase e ganhou a linha do BePark na tabela e na `answer` (pt, en, es). As outras 17 FAQs com a frase são de praças sem parceiro, onde ela é verdade.
   - **"A partir de" sem rótulo de duração é a diária da estadia mais curta que a unidade vende**: a diária avulsa, ou a estadia mínima com a duração escrita ao lado. Em Confins é R$ 45,00 no BePark. A menor diária da tabela (R$ 13,33, em 30 dias) só aparece com a duração ao lado, como nos cards da busca e na tabela de preços.
   - No código: o topo da praça lê `diariaAvulsa()` (`src/routes/destino.logic.ts`), o mesmo resumo da meta. A ficha (meta, resumo e card de reserva) lê `aPartirDe()` (`src/features/listing/reservation.logic.ts`). O `AggregateOffer` segue com a faixa inteira, porque faixa é outro fato. Vale para todas as praças.
   - A faixa do mercado de Confins é **R$ 20,00 a R$ 105,00** a diária (setembro de 2026). As metas de três posts que diziam "Diária a partir de R$ 45,00" sem dizer de quem passaram a dar a faixa, igual ao post de preço.

4. **O post "TOP 3"** (fev/2025) diz que o Multipark sai por R$ 14,90 e o Park Confins por R$ 15,90. É a URL que aparece em "mais barato" com esse trecho velho. Atividade: Conteúdo 46.
5. **O llms.txt diz que a van da BePark sai "a cada 10 min".** Esse 10 é o tempo de trajeto (`shuttle_to_terminal_minutes`), publicado como frequência em `scripts/generate-geo-artifacts.mjs`. Enquanto isso:
   - o site da BePark diz saída a cada 20 minutos;
   - o Instagram e a Azul dizem "8 minutos do aeroporto";
   - a ficha não tem frequência.

   Atividades: Conteúdo 41 e 51.

   **Resolvido no gerador em 02/10/2026 (Conteúdo 41):** o `destination_price_index` passou a publicar `shuttle_frequency_minutes` ao lado do trajeto (migration `20261128150000`), e a frase dos artefatos (llms.txt, llms-full.txt e gêmeos `.md`) sai de `scripts/traslado.mjs`: "traslado de 10 min até o terminal" na BePark, e "van a cada N min" só quando a ficha declara a frequência. O `bloco-de-fato.mjs` já separava os dois números e não mudou. Cadastrar a frequência da BePark na ficha é o Conteúdo 51, feito em 09/10/2026 (§2.3.4).
6. **O mapa de Confins não tem o Bandeira Park nem o Estapar.** O Estapar é o antigo Minas Park, reservável pelo Zul+, que declara menos de 1 km do terminal. Os dois foram citados pelo Modo IA. Sem o Estapar, o ranking de distância aponta o Park Confins (2,87 km) como o mais próximo. Atividade: Conteúdo 42.

   **Resolvido em 02/10/2026 (Conteúdo 42):** os dois entraram como lote mapeado publicado (migration `20261128160000`), com `google_place_id`, coordenada e endereço da Places API e preço datado:

   | Pátio | Distância medida (PostGIS) | Preço registrado | Fonte |
   | --- | ---: | --- | --- |
   | Estapar Aeroporto (antigo Minas Park) | 5,0 km | a partir de R$ 26,90 a diária | blog do Zul+; a tabela por período só aparece no app |
   | Bandeira Park | 9,8 km | R$ 24,99 a diária, R$ 125,93 em 7, R$ 233,85 em 15, R$ 323,70 em 30 (descoberta, sem cupom) | sistema de reserva bandeirapark.online, "tarifas de abertura" |

   **A Estapar não fica a menos de 1 km.** É o que o Zul+ declara, mas as duas fichas do Google no endereço (Rua das Goiabeiras, km 03 da MG-10) dão 5,0 km. Então o Park Confins (2,87 km) continua sendo o mais próximo, e o ranking da página já estava certo. A FAQ da Estapar passou a dar a distância medida e a do Zul+ lado a lado. Não existe FAQ "qual o mais próximo" para Confins.

   Confins fica com 11 lotes mapeados: 8 entre 2,9 km e 3,7 km, a Estapar a 5,0 km, o Multipark a 9,1 km e o Bandeira a 9,8 km. A FAQ "o que está incluso" dizia "entre 2,9 km e 3,1 km", o que já era falso por causa do Multipark, e dizia que nenhum lote tinha vaga coberta. As duas frases foram corrigidas.
7. **22 FAQs de destino** começam a resposta sobre voo atrasado com "Sua vaga fica garantida pelo período reservado". É promessa sem capacidade declarada (ADR-009). Atividade: Conteúdo 44.

   **Resolvido em 07/10/2026 (Conteúdo 44):** as 22 respostas passaram a dizer só fato ("O carro segue guardado e não é removido por causa do atraso. O que muda é a cobrança..."), em pt, en e es, e a promessa da Tarifa Superflex saiu junto. A BePark passou a vender pelo Hub em 06/10/2026, e isso não muda a regra: a FAQ de destino aparece também nas 21 praças sem parceiro e, em Confins, ao lado de 11 pátios sem reserva online. A promessa da BePark mora na ficha e nas FAQs da unidade. Detalhe em [`capacidades-unidade.md`](capacidades-unidade.md).

Achados menores da checagem de 28/09, sem atividade própria. Entram quando alguém mexer na área:

- a página em inglês ranqueia em busca em português;
- fichas de lote mapeado dizem "Lagoa Santa" quando o endereço é em Confins;
- `/destinos/<slug inexistente>` responde 200 com a home;
- o selo de categoria entra no H3 das FAQs da ficha da BePark.

### 2.3.1 As donas com os 11 pátios (Conteúdo 45, 07/10/2026)

As três donas de Confins (`preco-do-estacionamento-no-aeroporto-de-confins`,
`estacionamento-mais-barato-no-aeroporto-de-confins` e
`guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins`) foram reescritas com os 11 pátios
mapeados mais o BePark e com o preço de outubro. Cada uma ganhou, logo depois da abertura, a **caixa de
fatos datados** (citação `>` com a data de cada fonte), no formato que o Modo IA copiou do Bandeira.

**A fonte dos números é uma só: `prospect_location`.** O preço de cada pátio foi relido no site do
operador em 07/10/2026 (migration `20261128180000_confins_precos_outubro.sql`, com o trecho literal de cada
página em `prospect_price_research`), e as donas, as FAQs de destino, a página "mais barato", a de destino e
o llms.txt leem dali ou citam o mesmo valor. O que a releitura mudou:

| Fato | Setembro | 07/10/2026 |
| --- | --- | --- |
| Menor diária avulsa | R$ 20,00, AeroPark e Auto Park Brasil | **R$ 20,00, só o Auto Park Brasil** (o AeroPark subiu para R$ 22,00 e R$ 20,00/dia de 7 em diante) |
| Menor total de 7 diárias | R$ 119,00, AeroPark | **R$ 125,93, Bandeira Park** (o Auto Park Brasil faz R$ 126,00) |
| Menor total de 15 diárias | R$ 248,50, Multipark | **R$ 233,85, Bandeira Park** |
| Menor total de 30 diárias | R$ 300,00, Auto Park Brasil | igual |
| Space Park, 1 diária | R$ 24,00 | **R$ 40,00** (o site publica tarifa mínima de 24h; os R$ 24,00 valem de 2 diárias em diante) |
| Mais próximo do terminal | Park Confins, 2,87 km | igual (o Estapar fica a 5,02 km, não a "menos de 1 km") |
| Aplicativo passa a compensar | 9ª diária | 8ª diária |

**Duração que o pátio não publica saiu do banco.** Park Confins, Space Park, Premium Park e Auto Park
Brasil (15 dias) e Estapar (7, 15 e 30) tinham valores que eram a diária multiplicada pelos dias, e a
tabela "Sem reserva online" das páginas os mostrava como preço. Também saiu de duas FAQs a "reserva
antecipada do oficial a partir de R$ 26,90" e os R$ 807,00 em 30 dias: R$ 26,90 é o Estapar no Zul+, e o
BH Airport publica a semana com reserva de 72h a partir de R$ 189,00 (migration
`20261128190000_confins_faq_outubro.sql`, pt, en e es).

**Bandeira Park:** os dois sites divergem (o bandeirapark.com.br anuncia R$ 18,49 de 1 a 6 dias; o
sistema onde a reserva fecha cobra R$ 24,99 na descoberta, sem cupom; a página anuncia R$ 7,98 com o cupom
BP26). Toda superfície usa o valor do sistema de reserva sem cupom, e os posts registram a divergência.

Analisador da skill `blogpost-seo-geo`: preço e barato VERDES, com três avisos aceitos (densidade de uma
frase-chave longa, frases longas de dado com fonte e data, e transições, que só subiriam com conector de
redação escolar). A de proximidade tem um `XX` estrutural, a frase-chave fora do slug, porque o slug é
herdado do WordPress e slug publicado não muda. `bun run lint:bloco-fato` confere o bloco da BePark
nas três.

### 2.3.2 A dona de "melhor" com a BePark no perfil sem imprevisto (Conteúdo 46, 07/10/2026)

`top-3-estacionamentos-do-aeroporto-de-confins` virou "Melhores estacionamentos do Aeroporto de Confins
em 2026" (slug intacto; o título não usa "preço", "perto" nem "como reservar"). Compara os 12 pátios e o
oficial por preço a partir de, distância do PostGIS, traslado e frequência da van, segurança declarada,
canal de reserva e nota do Google com contagem e data, e diz qual escolher por perfil. A BePark é a
indicação nomeada no perfil "sem imprevisto". O que só ela tem entre os 12 é a van acompanhada ao vivo
(Go2Park); somam a vaga coberta vendida pela Movepark (o pátio tem mais de 350 vagas, cobertas e
descobertas), van com saída a cada 20 minutos, reserva pela Movepark desde 06/10 e desconto Azul de 10%
a 40% por categoria, tudo conferido no site dela em 07/10. Uma primeira versão dizia "só coberta" e "só
dois pátios publicam frequência"; o site da BePark desmentiu as duas e o post foi corrigido no mesmo dia. As tarifas da reserva pela Movepark são citadas com link para a ficha,
sem resumir regra (ADR-009). A frase-chave do analisador é "estacionamentos do Aeroporto de Confins",
porque ela precisa caber no slug; "melhores estacionamentos" entra como sinônimo e no título.

**A pesquisa da 46 corrigiu a 45:** o Estacionamento Pátio publica tabela na página de reservas
(descoberta R$ 22,00 e R$ 140,00 a semana; coberta R$ 29,90 e R$ 175,00), e a home mostra outros valores.
Entrou em `prospect_location` pela migration `20261128200000_confins_patio_preco.sql`, e as três donas e a
FAQ "quanto custa" foram ajustadas. Também a nota do Google da BePark (4,3 em 774, 27/09) passou a aparecer
na dona de proximidade, que dizia "sem dado".

Analisador VERDE, com dois avisos aceitos (frases longas de dado com fonte e transições). Imagens no
Higgsfield (`soul_2`), revisadas uma a uma: placa e letreiro inventados foram cortados ou desfocados.

### 2.3.3 O guia da marca BePark Confins (Conteúdo 47, 07/10/2026)

Post novo `bepark-confins` (categoria guias, destino Confins), dono da busca de marca ("bepark", "be
park confins", "b park confins"), intenção que nenhum post do acervo cobria. Frase-chave "BePark
Confins". Responde endereço e rota (MG-010, saída 31; evitar a 27), preço do motor (06/10), van (20 min,
rastreio Go2Park), vagas, sala de espera, desconto Azul por categoria, avaliações do Google com as
queixas de setembro sobre a van, B Park como nome antigo e o perfil para quem ela faz sentido. Publica o
que pesa contra a parceira (diária curta cara, distância maior, espera da van), com fonte e data em
cada número, e cita as tarifas da reserva só com link para a ficha (ADR-009).

Publicado em 07/10/2026, depois do ok do usuário. Analisador
VERDE, 3.094 palavras. Imagens em `public/images/blog/bepark-confins/` (Higgsfield `soul_2`, revisadas;
placa da van desfocada).

### 2.3.4 A van da BePark (Conteúdo 51, 09/10/2026)

**A ficha tem os dois números.** `shuttle_frequency_minutes = 20` (migration `20261129150000`), ao lado
dos 10 minutos de trajeto que ela já tinha. A fonte é o mapa de atendimento que os donos mandaram em
18/09/2026: transfer gratuito, 24 horas, saída a cada 20 minutos, e a van sai na hora se já estiver
pronta. O bepark.com.br publica o mesmo desde então (conferido em 09/10: "Saídas a cada 20 minutos" e
"10 min do terminal"). Com o campo preenchido, a página da unidade mostra "a cada 20 min · ~10 min ao
terminal", o llms.txt diz "traslado de 10 min até o terminal, com van a cada 20 min", e o bloco de fato
dos 5 posts de Confins ganhou a frequência, que o `lint:bloco-fato` passa a conferir contra a ficha.

**Um número por fato, superfície a superfície (09/10/2026):**

| Superfície | Trajeto | Frequência |
| --- | --- | --- |
| Ficha (página da unidade, llms.txt, bloco de fato) | 10 min | a cada 20 min |
| bepark.com.br | 10 min | a cada 20 min |
| FAQs de destino de Confins | cerca de 10 min | a cada 20 min (na FAQ da van ao vivo) |
| Posts de Confins | 10 min | a cada 20 min |
| Instagram da BePark e página da Azul | "8 minutos do aeroporto" | não publicam |

O Instagram e a Azul ficam fora do alcance do repositório. Trocar o "8 minutos" por 10 é pedido para a
BePark, junto do Conteúdo 54.

**A FAQ que mandava chamar a van pelo WhatsApp.**
`da-para-acompanhar-a-van-do-estacionamento-em-tempo-real-em-confins` dizia, em pt, en e es, que o
cliente "chama o transfer pelo WhatsApp". Não há WhatsApp da van cadastrado, e pelo mapa de atendimento
dos donos a van não é chamada: ela sai a cada 20 minutos do ponto fixo (plataforma da Expresso Unir, piso
inferior). A frase saiu e entraram os dois números da ficha. A FAQ irmã de Viracopos tem a mesma frase e
fica como está: no Virapark e no Garageinn a van é chamada pelo serviço da Go2Park (confirmado pelo
Diego em 13/10/2026).

**O que ficou aberto:**

- **`go2park_whatsapp` segue nulo.** O número da van mora no painel da Go2Park, fora do alcance deste
  repositório. Enquanto não vier de lá, o bloco Go2Park da ficha fica sem botão, como manda
  [go2park-transfer-ao-vivo.md](./go2park-transfer-ao-vivo.md). O telefone do balcão (+55 31 99559-0090)
  não substitui.
- **Capacidade da van no pico.** As avaliações de 05/09 e 10/09 dizem que a BePark passou de duas vans
  para uma. Voltar a duas é conversa comercial com a BePark, junto da reunião de alinhamento da Go2Park.

### 2.3.5 O site da BePark com os mesmos números (Conteúdo 54, 21/10/2026)

O bepark.com.br é o repositório `agenciafera/bepark-website` (Vite com `vite-react-ssg`, servido pela
Vercel, que publica a cada push na `main`). Antes de 21/10 ele tinha o `ParkingFacility` sem `Offer` e
sem `FAQPage`, o llms.txt dava 404 e a distância não aparecia em lugar nenhum.

**O que mudou no site:**

- **Os números do traslado têm uma fonte só** (`src/config/traslado.ts`): 7,6 km, 10 minutos de van e
  saída a cada 20 minutos. A distância entrou na faixa de confiança e na seção "Como chegar". Um teste
  trava os três valores com os da ficha: mudar um lado obriga a mudar o outro.
- **JSON-LD.** O nó do estacionamento virou `LocalBusiness` e `ParkingFacility`, a mesma dupla da ficha.
  Sozinho, o `ParkingFacility` é um `CivicStructure` e não aceita `priceRange`, `email` nem oferta.
  `makesOffer` traz um `Offer` por linha da tabela "Quanto custa por período" (1, 3, 5 a 7, 10 e 12 a 30
  diárias), com `eligibleQuantity` em dias e sem `availability`. A página virou `FAQPage` com as 5
  perguntas da seção Dúvidas, lidas da mesma lista que a tela. O `priceRange` passou a ser o da ficha,
  "R$ 13,33 - R$ 45,00 por diária" (antes era "R$ 6,00 - R$ 400,00", com a hora excedente como piso).
- **llms.txt** gerado no build, a partir do mesmo `config/` da página, com link para a ficha.
- **Selo.** Estava no rodapé desde 18/09, sem `nofollow`, mas com UTMs próprias. Passou a usar o link do
  gerador (`utm_source=bepark&utm_medium=selo&utm_campaign=parceiros`, `rel="noopener"`). As visitas de
  18/09 a 21/10 ficam no GA4 sob `utm_campaign=selo-parceiro-rodape`. O link sai no HTML pré-renderizado
  e o destino responde 200.

**Validação em produção (21/10/2026):** o Rich Results Test dá 2 itens válidos, "Empresas locais" e
"Organização", sem aviso (a primeira rodada acusou só a falta de `image`, opcional, e as fotos do pátio
entraram em seguida). O teste do Google não lista o `FAQPage`, porque o resultado de FAQ ficou restrito a
sites de governo e saúde em 2023; o validador do schema.org lê as 5 perguntas e as 5 ofertas com 0 erro e
0 aviso. O `llms.txt` responde 200, em `text/plain; charset=utf-8`.

**Um número por fato, superfície a superfície (21/10/2026):**

| Superfície | Distância | Trajeto | Frequência | 1 / 7 / 15 / 30 diárias |
| --- | --- | --- | --- | --- |
| Ficha da Movepark e llms.txt | 7,6 km | 10 min | a cada 20 min | R$ 45 / 200 / 400 / 400 |
| bepark.com.br (página, JSON-LD, llms.txt) | 7,6 km | 10 min | a cada 20 min | R$ 45 / 200 / 400 / 400 |
| Instagram @beparkestacionamento | não publica | **"8 minutos do Aeroporto de Confins"** | não publica | não publica |

O preço foi conferido no motor (`api_simulate_price`) dia a dia, de 1 a 12, 15 e 30 diárias, e bate com
a regra do site em todos (R$ 45, 90, 135, 180, 200, 200, 200, 245, 290, 335, 380, 400).

**O que ficou como está, por decisão (21/10/2026):** o Diego decidiu não atualizar estes pontos, e o
Conteúdo 54 fechou sem eles. Ficam registrados para ninguém tomar como achado novo.

- **O "8 minutos" da bio do Instagram.** Fora do alcance do repositório. Seria pedido para a BePark trocar
  por 10, o mesmo pedido de 09/10 (§2.3.4).
- **A ficha diverge do site e do Instagram da BePark em três pontos fora dos quatro números do card:**
  - **Vagas.** A ficha diz 400 vagas, de um tipo só, coberta (`location_parking_type.capacity = 400`, tipo
    "Vaga Coberta" e a FAQ da unidade "As vagas do BePark são cobertas?", de 01/09). O site e o Instagram
    dizem "mais de 350 vagas, cobertas e descobertas", e o produto do checkout mudou de `vaga-coberta`
    para `vaga-avulsa` em 18/09, porque a reserva não garante a coberta. Se a reserva não garante a
    coberta, "vaga coberta" na ficha, no llms.txt e nos posts é promessa (ADR-009).
  - **E-mail.** A ficha publica `bepark@bepark.com.br`; o site, `contato@bepark.com.br`, que ainda espera
    a confirmação dos donos de que a caixa recebe.
  - **Tolerância.** A FAQ automática da ficha diz que há 1 hora de tolerância antes de contar diária
    nova. O site diz que, depois da primeira diária, qualquer minuto começado conta como hora cheia, a
    R$ 6,00.

### 2.3.6 O desconto Azul em Confins (Conteúdo 48, 21/10/2026)

Post novo `desconto-azul-no-estacionamento-de-confins` (categoria guias, destino Confins), dono da
intenção "desconto Azul" em Confins ("estacionamento aeroporto confins desconto azul", "azul
diamante", "convenio azul" e "tudoazul" no autocomplete), que nenhum post cobria. Frase-chave
"desconto Azul no estacionamento de Confins". Mostra a conta das cinco categorias sobre o motor de
21/10 (na semana, R$ 180,00 a R$ 120,00), a comparação da semana com os vizinhos (o Diamante Unique,
a R$ 120,00, é a menor semana da região em outubro; o Diamante empata com a descoberta mais barata
perto do terminal) e em que estadia o desconto compensa. A fonte da condição é a BePark (site de
07/10 e confirmação de 09/10, §6), com o portal da Azul como conferência dos percentuais.

Decisões de texto: a BePark não tem tipo de vaga na comparação, porque o site dela declara vagas
cobertas e descobertas e o desconto vale sobre a estadia; a reserva online é descrita (cupom por
categoria, categoria declarada pelo cliente) sem prometer preço no checkout; e o bloco de fato do
motor ficou fora, porque ele ainda diz "vaga coberta" e "tolerância de 60 minutos", os pontos que
seguem divergentes do site da BePark (§2.3.5).

Junto, a FAQ de unidade "O BePark tem desconto para cliente Azul?" (só a condição do balcão) e as
correções em `bepark-confins` (o desconto vale na reserva pela Movepark, como cupom) e em
`convenio-de-estacionamento-no-aeroporto` (BePark nomeada em Confins, maior desconto do
levantamento, e o "R$ 26,90 antecipado" do Estapar fora da linha do oficial). Migrations
`20261130210000` e `20261130220000`, aplicadas pelo `pg_net` com trava de md5.

Analisador VERDE, 3.349 palavras, com três avisos aceitos (densidade de 0,4% de uma frase-chave de
seis palavras, frases longas de dado com fonte e data, e transições). Imagens no Higgsfield
(`soul_2`), revisadas uma a uma; logotipo no polo, emblema na cauda do avião e placas foram
desfocados ou cobertos. Publicado em 21/10/2026, depois do ok do usuário.

**Achado na execução:** o post estava previsto para linkar as donas de Confins, e elas respondiam
404 desde 09/10, junto com outros 58 posts despublicados sem registro. A republicação está em
[blog.md](./blog.md), "O acervo despublicado sem registro".

**Fica para depois:** o post de Viracopos para a Azul diz que "nenhuma das duas unidades parceiras
trabalha com desconto atrelado a cartão ou a status de viajante", e o post de convênio diz que a
Garageinn publica condição Azul em Viracopos. Um dos dois está errado, e a correção é da praça de
Viracopos.

### 2.3.7 Os dois reels de Confins (Conteúdo 49, 26/10/2026)

A fonte dos dois mora em [`docs/social/conteudo-49-reels-confins/`](../social/conteudo-49-reels-confins/),
com o rascunho da skill `instagram`, as cenas e o roteiro. Os dois saem **pelo app do Instagram**:
a fila de `/manager/social` não publica reel (decisão 4 de
[instagram-fila-de-publicacao.md](./instagram-fila-de-publicacao.md), mantida pelo usuário em
26/10/2026), então a pasta é o registro do que foi ao ar.

**Reel de preço: pronto.** "Quanto custa estacionar no aeroporto de Confins", oito cenas e 29
segundos, mudo, com o oficial contra o particular mais barato e a BePark em 1, 7 e 30 diárias. Os
números são os do post `preco-do-estacionamento-no-aeroporto-de-confins` (Conteúdo 45), com a
data na tela e na legenda:

| Duração | Oficial (Econômico 3, balcão) | Particular mais barato | BePark |
| --- | ---: | ---: | ---: |
| 1 diária | R$ 60 (até R$ 105 no Premium) | R$ 20, Auto Park Brasil | R$ 45 |
| 7 diárias | R$ 420, ou a partir de R$ 189 com reserva de 72h | R$ 125,93, Bandeira Park | R$ 200 |
| 30 diárias | R$ 1.800 | R$ 300, Auto Park Brasil | R$ 400 |

Os valores de `prospect_location` e do motor foram relidos no banco em 26/10, sem mudança desde
07/10 e 06/10. A legenda abre com a frase-chave do post e a faixa do mercado (R$ 20 a R$ 105), e o
CTA leva ao post, que é a única página com o oficial e os 12 pátios por duração. A BePark sai sem
tipo de vaga, pelos motivos de §2.3.5: "coberta" seria promessa (ADR-009). Analisador VERDE, sem
aviso.

**Reel da van: esperando a gravação.** O roteiro (seis tomadas, 27 segundos), a legenda e o card
de fechamento estão prontos. Falta o que só a BePark e a Go2Park dão: a tela do rastreio e a van,
filmadas. Não há montagem possível aqui, porque um mapa simulado seria a prova falsa do único
diferencial da BePark. Antes de gravar, confirmar:

- **por onde o cliente abre o rastreio** (WhatsApp, QR, e-mail). A legenda não afirma canal, a
  mesma regra do bloco Go2Park da ficha;
- **o fluxo**: a atividade fala em "do pedido até o embarque", mas a van da BePark não é chamada,
  sai a cada 20 minutos do ponto fixo (§2.3.4). O roteiro segue o fluxo real;
- se o aviso de proximidade está ligado na BePark, e a autorização de imagem.

A exclusividade entra datada ("no levantamento da Movepark de outubro de 2026, é a única dos 12
pátios particulares de Confins com a van acompanhada ao vivo"), porque a ficha evita afirmar o que
ficaria falso no dia em que um vizinho contratar a Go2Park.

**Na execução:**

- **A skill ganhou o reel de número**: `assets/reel-template.html` (9:16, com zona segura para a
  interface do app e para o recorte da grade) e `scripts/render-reel.mjs`, que avança a animação
  quadro a quadro no Chromium e entrega o MP4 no formato da Meta (conferido pelo `ffprobe`), mais
  a capa. O analisador passou a conferir reel (vídeo, capa, duração e as cenas) e a cobrar que
  todo R$ da tela esteja escrito na legenda, que é a acessibilidade possível num reel: a API não
  aceita texto alternativo e leitor de tela não lê o quadro.
- **As fotos de fundo são três imagens 9:16 do Higgsfield**, geradas para o reel em 23/10 e
  baixadas em 26/10, quando o CDN dele foi liberado na rede da sessão: o terminal com o pátio em
  frente, a passarela coberta até o terminal e o pátio particular com a van. Revisadas uma a uma:
  emblemas de marca (inclusive o da van), placas e o letreiro inventado da sinalização foram
  desfocados. Elas entram em tela cheia (variante `tela` do template). A primeira versão usava as
  fotos 16:9 do blog numa faixa, enquanto o CDN estava bloqueado.

### 2.3.8 O vídeo do YouTube (Conteúdo 57, 05/11/2026)

A fonte mora em [`docs/social/conteudo-57-youtube-confins/`](../social/conteudo-57-youtube-confins/):
as dez cenas em 16:9, a narração, o `cenas.json`, a legenda SRT, o README e o
[`roteiro.md`](../social/conteudo-57-youtube-confins/roteiro.md) com título, descrição, capítulos e
tags. O MP4 (1920 x 1080, 30 fps, 89 s), a trilha e a miniatura saem do comando do README e não
ficam no git. O vídeo sobe à mão no YouTube Studio; o README tem o passo a passo e a tabela
"Publicados".

**O que o vídeo diz.** Sete cenas de preço, as mesmas do reel de preço do Conteúdo 49 reescritas
em paisagem, e três da van. Os números são os do post de preço e de `prospect_location`, relidos
no banco em 05/11/2026 sem mudança desde 07/10 (BePark 06/10). O título traz a pergunta literal e
o ano; a descrição traz a tabela datada, o link de `/estacionamentos/aeroporto-confins` e o do
post, com UTM. A van entra como fato da unidade (a cada 20 min, cerca de 10 min de trajeto,
embarque na plataforma da Expresso Unir, rastreio pela Go2Park, exclusividade datada em outubro
de 2026), sem promessa de transação (ADR-009): a unidade vende no sistema dela desde 19/10.

**A gravação da van não existe.** A atividade sugeria reaproveitar a do Conteúdo 49, que segue
esperando a BePark e a Go2Park (§2.3.7). Um mapa montado seria prova falsa, então a van é texto
sobre foto. Quando a gravação vier, ela substitui as cenas 8 e 9 e o vídeo é republicado.

**Na execução:**

- **O vídeo é narrado**, porque o YouTube e o Modo IA leem a transcrição, e um vídeo mudo não
  tem transcrição. A voz é a predefinida Andre do Higgsfield (`text2speech_v2`, ElevenLabs), um
  clipe por cena, com os números por extenso na fala. A primeira versão da fala dava 125 s; o
  texto foi cortado para 195 palavras e a voz acelerada em 12% pelo `atempo`, para caber nos 90 s
  da atividade (saiu em 88,7 s).
- **A skill ganhou o `montar-narracao.mjs`**: mede os clipes, dá a cada cena a duração da fala
  mais o respiro, escreve a trilha nivelada a -16 LUFS e a legenda SRT a partir da mesma linha do
  tempo, e devolve os argumentos do render. A cena nunca corta a fala e a legenda nasce certa. O
  `render-reel.mjs` ganhou `--tamanho 1920x1080` (o 16:9 é só viewport; codec, fps e áudio são os
  mesmos) e passou a converter o quadro JPEG para a faixa de vídeo, porque o ffmpeg 9 gravava o
  H.264 como `yuvj420p` e o guarda da Meta recusava.
- **As fotos** são as capas 16:9 dos posts de Confins, apontadas por caminho; a única cópia é a
  capa do guia da BePark com o emblema da van apagado (`docs/procedencia-imagens.md`).
- **A legenda sobe como SRT**, e não fica na legenda automática do YouTube, que erra número.

### 2.4 A BePark nos critérios da pergunta "preço"

| Critério | BePark | Referência da praça |
| --- | --- | --- |
| 1 diária | R$ 45,00 (coberta) | R$ 20,00 descoberta e R$ 26,90 coberta (AeroPark Confins) |
| 7 diárias | R$ 200,00 | R$ 119,00 (AeroPark); coberta a partir de R$ 149,00 (Park Confins); o Bandeira anuncia R$ 93,17 |
| 15 diárias | R$ 400,00 | R$ 248,50 na coberta (Multipark) |
| 30 diárias | R$ 400,00 | R$ 300,00 (Auto Park Brasil); o Bandeira anuncia R$ 239,40 |
| Distância do terminal | 7,63 km, 9º de 10 | 2,87 km (Park Confins) |
| Nota no Google | 4,3 com 774 avaliações, 9º de 10 | 4,8 com 2.870 (Park Confins) e 4,9 com 771 (Premium Park) |
| Van rastreada ao vivo | sim, a única | nenhum |
| Desconto Azul | de 10% a 40% por categoria, sobre qualquer período; no balcão, ou por cupom no checkout da Movepark | nenhum outro publica |

Origem de cada dado:

- **Preço da BePark:** do motor, com a tabela de 10/09 conferida em 18/09.
- **Preço dos lotes mapeados:** pesquisado na fonte em 08/09 (o Premium Park em 25/09).
- **Notas:** snapshot do Google Places, de 20 a 27/09.
- **Distâncias:** PostGIS.
- **Desconto Azul:** site da BePark, em 28/09; regras confirmadas pela BePark em 09/10 (§6).

**Duas avaliações de 1 estrela**, em 05/09 e 10/09, dizem que a BePark reduziu de duas vans para uma e que a espera aumentou. Uma de 4 estrelas, de julho, diz que a BePark passou a cobrar o mesmo ou mais que pátios mais perto e que só compensa com o desconto da Azul.

## 3. A tese

**Não disputar "mais barato" nem "mais perto".**

- O mais barato era do AeroPark e do Auto Park Brasil, e a partir de 01/10 é do Bandeira.
- O mais perto é dos pátios a 3 km, ou do Estapar, se a distância declarada se confirmar no PostGIS.

**A Movepark vira a fonte.** Mostra o mercado inteiro, com os 11 pátios mais o oficial e um número por fato, com data. O número é igual em todas as superfícies:

- a página e a FAQ;
- o JSON-LD e o llms.txt;
- os posts;
- os canais da BePark.

**A BePark vira a indicação do perfil "sem imprevisto".**

- **Hoje:**
  - é a única de Confins com a van rastreada ao vivo (Go2Park);
  - tem vagas cobertas;
  - tem desconto Azul (Confins é base da Azul);
  - tem sala de espera.
- **Depois da venda pela Movepark (Conteúdo 50):**
  - tarifas Básica, Flex e Superflex;
  - cancelamento grátis;
  - troca de placa;
  - proteção de voo atrasado, de até 24 horas;
  - avisos por WhatsApp;
  - garantia de vaga acionada pela Movepark.

  Nenhum pátio de Confins oferece esse conjunto.

A pergunta com que a IA fechou a resposta do print ganha uma terceira opção: "quer a reserva mais protegida?".

**As frases que queremos ver a IA repetir.** Todas são verificáveis:

1. "Os preços do estacionamento no Aeroporto de Confins vão de R$ X a R$ Y a diária em <mês e ano>, segundo o comparativo da Movepark com os pátios da região e o oficial."
2. "A BePark, a 7,6 km do terminal, é o único estacionamento de Confins em que você acompanha a van ao vivo no celular."
3. "Cliente Azul tem de 10% a 40% de desconto na BePark, conforme a categoria." Liberada em 09/10/2026, quando a BePark respondeu as regras (Conteúdo 52, §6).
4. "Reservando a BePark pela Movepark na tarifa Superflex, se o voo atrasar a estadia estende até 24 horas sem custo." Só depois da virada, e só onde a capacidade é declarada (ADR-009).

**O que o conteúdo não faz.** Não coloca a BePark como a mais barata nem como a mais perto, e tentar seria falso.

A única conta de preço em que a BePark lidera hoje é a do cliente Azul de categoria alta. A BePark confirmou em 09/10/2026 que o desconto vale sobre o pacote (§6), então a conta vale:

- Diamante paga R$ 140,00 pela semana coberta;
- Unique paga R$ 120,00;
- o Park Confins cobra R$ 149,00 e o Multipark, R$ 169,30 (preços relidos em 07/10/2026);
- a semana mais barata da região, sem desconto, é a do Bandeira Park, R$ 125,93 na descoberta.

Disputar preço para todo mundo é decisão comercial com a BePark, e não é pressuposto deste plano.

**A condição operacional é a van.** Sem ela, a nota não sobe, e o card do Maps no Modo IA não mostra a BePark.

## 4. O plano

| Atividade | Início | Prazo |
| --- | --- | --- |
| **Semana 1: tirar o que faz a IA desconfiar** | | |
| [Conteúdo 39: a página "mais barato" responde o mercado](https://app.clickup.com/t/86akr8k0h) | 30/09 | 06/10 |
| [Conteúdo 40: um número por fato](https://app.clickup.com/t/86akr8k1b) | 30/09 | 02/10 |
| [Conteúdo 41: llms.txt, trajeto publicado como frequência](https://app.clickup.com/t/86akr8k1w) | 30/09 | 02/10 |
| [Conteúdo 42: Bandeira Park e Estapar como lotes mapeados](https://app.clickup.com/t/86akr8k2d) | 01/10 | 02/10 |
| [Conteúdo 43: placar com o Modo IA e as consultas de Confins](https://app.clickup.com/t/86akr8k2y) | 30/09 | 02/10 |
| [Conteúdo 44: "vaga garantida" fora das FAQs de destino](https://app.clickup.com/t/86akr8k3n) | 01/10 | 06/10 |
| **Conteúdo** | | |
| [Conteúdo 45: donas de preço, barato e proximidade com os 11 pátios](https://app.clickup.com/t/86akr8ka2) | 05/10 | 07/10 |
| [Conteúdo 46: dona de "melhor" reescrita, com a BePark no perfil sem imprevisto](https://app.clickup.com/t/86akr8ka7) | 07/10 | 14/10 |
| [Conteúdo 47: guia da marca BePark](https://app.clickup.com/t/86akr8kae) | 14/10 | 20/10 |
| [Conteúdo 48: post do desconto Azul em Confins](https://app.clickup.com/t/86akr8kap) | 20/10 | 23/10, feito em 21/10 (§2.3.6) |
| [Conteúdo 49: dois reels](https://app.clickup.com/t/86akr8kb5) | 13/10 | 23/10; o de preço ficou pronto em 26/10, o da van espera a gravação (§2.3.7) |
| **BePark** | | |
| [Conteúdo 50: venda pela Movepark (bloco C do piloto)](https://app.clickup.com/t/86akr8kjq) | 30/09 | 16/10 |
| [Conteúdo 51: a van](https://app.clickup.com/t/86akr8kke) | 30/09 | 09/10 |
| [Conteúdo 52: regras do desconto Azul](https://app.clickup.com/t/86akr8km1) | 30/09 | 09/10 |
| [Conteúdo 53: programa de avaliações no Google](https://app.clickup.com/t/86akr8km9) | 05/10 | 16/10 |
| [Conteúdo 54: bepark.com.br com selo, dados estruturados e os mesmos números](https://app.clickup.com/t/86akr8kmk) | 05/10 | 16/10 |
| **Autoridade** | | |
| [Conteúdo 55: imprensa de BH, feriado de 12/10](https://app.clickup.com/t/86akr8kr1) | 01/10 | 07/10 |
| [Conteúdo 56: imprensa de BH, férias de fim de ano](https://app.clickup.com/t/86akr8kra) | 16/11 | 27/11; sem assessoria de imprensa, a nota virou seção da dona de preço de Confins em 30/11 (migration `20261210100000`) |
| [Conteúdo 57: vídeo curto no YouTube](https://app.clickup.com/t/86akr8krn) | 19/10 | 30/10; vídeo, legenda e roteiro prontos em 05/11, esperando o envio ao YouTube (§2.3.8) |
| **Medição** | | |
| [Conteúdo 58: revisão de 30 dias](https://app.clickup.com/t/86akr8kt4) | 28/10 | 30/10; feita em 04/11 (§5.1) |
| [Conteúdo 59: revisão de 90 dias](https://app.clickup.com/t/86akr8kth) | 22/12 | 29/12 |

**O portão de canibalização** da skill `blogpost-seo-geo` foi rodado no banco em 29/09, contra os 8 posts publicados de Confins:

| Intenção | Situação no banco | Decisão |
| --- | --- | --- |
| melhor | tem dona: `top-3-estacionamentos-do-aeroporto-de-confins` | atualizar a dona |
| preço, barato e proximidade | têm donas | atualizar as donas |
| marca BePark (vale a pena, avaliações, Azul, van) | nenhum post vivo | post novo; a ficha continua recebendo quem busca só o nome |
| desconto Azul em Confins | nenhum post de Confins; a VCP tem `estacionamento-viracopos-azul`; o nacional `convenio-de-estacionamento-no-aeroporto` cita Confins sem nomear a BePark | post novo, e corrigir o nacional |

## 5. Metas e medição

| Métrica | Hoje | 90 dias |
| --- | --- | --- |
| Posição média nas buscas de preço de Confins | 10 a 12 | até 4 |
| "melhor estacionamento aeroporto confins" | fora do top 10 | até 5 |
| Ficha da BePark em "bepark" e "be park confins" | 6 a 9 | até 3 |
| Modo IA cita a Movepark (6 consultas de Confins do placar) | 0 na busca do print | 3 de 6 |
| Modo IA cita a BePark (as mesmas 6 consultas) | 0 na busca do print | 3 de 6 |
| Nota da BePark no Google | 4,3 (774) | 4,5 |

As 6 consultas do placar são as 3 fixas de Confins mais as 3 do bloco novo (Conteúdo 43):

- estacionamento aeroporto confins preço;
- melhor estacionamento aeroporto confins;
- estacionamento aeroporto confins desconto azul.

O placar ganha o Modo IA como motor e a coluna "BePark citada?".

Na posição, vale o Search Console, comparado com `bun run seo:gsc-comparar`. Na nota, vale o snapshot do Google Places. No negócio, vale o clique de saída da BePark, ou as reservas, depois da virada.

Revisões:

- **30 dias:** Conteúdo 58, de 28 a 30/10, junto com a rodada do placar. Feita em 04/11/2026 (§5.1).
- **90 dias:** Conteúdo 59, de 22 a 29/12.

### 5.1 Revisão de 30 dias (Conteúdo 58, 04/11/2026)

**A rodada do placar de 28/10 não aconteceu.** As colunas de out/2026 da planilha estavam vazias em
04/11, inclusive no bloco do Ataque CNF, e a tarefa agendada `placar-citacao-ia-movepark` não existe
nesta máquina. A rodada foi feita em 04/11, no Chrome do Diego, logado no Google, no ChatGPT e no
Gemini. O Perplexity rodou **deslogado**, como em agosto, e o placar cobra logado. A planilha não foi
preenchida, porque o conector do Google Sheets pede permissão nova; o resultado está aqui.

#### As metas

| Métrica | Marco (setembro) | 30 dias | Meta de 90 dias |
| --- | --- | --- | --- |
| Modo IA cita a Movepark (6 consultas) | 0 de 1 (28/09) | **4 de 6** | 3 de 6, já atingida |
| Modo IA cita a BePark (6 consultas) | 0 de 1 (28/09) | 1 de 6 | 3 de 6 |
| "estacionamento aeroporto confins" | 10,4 | 11,8 (01 a 27/10); **14,3** (17 a 31/10) | até 4 |
| As outras 4 de preço (valor, diária, qual o valor, quanto custa) | 10,3 a 11,5 | 7,6 a 10,4; **8,4 a 11,4** | até 4 |
| "qual o melhor estacionamento aeroporto confins" | 22,5 | 14,2; **14,9** | até 5 |
| Ficha da BePark em "bepark" | 5,3 | 5,6; **5,2** | até 3 |
| Ficha da BePark em "be park confins" | 10,7 (a praça ficava em 5,9) | 6,3; **6,4** | até 3 |
| Nota da BePark no Google | 4,3 (774), 27/09 | 4,3 (779), snapshot de 25/10 | 4,5 |

Em negrito, a janela de 17 a 31/10, que tem a mesma duração do marco (15 dias) e pega só os 5
últimos dias do buraco de 09 a 21/10 (abaixo), contra 19 dias na janela de 01 a 27/10.

#### O placar de 04/11/2026

M é Movepark (fonte `movepark.co`, regra 5), B é Bandeira Park, X é xpark e "BePark" diz se ela
apareceu e por qual fonte.

| Consulta | ChatGPT | Gemini | Perplexity (deslogado) | Visão geral de IA | Modo IA | BePark citada? |
| --- | --- | --- | --- | --- | --- | --- |
| C1 estacionamento aeroporto confins preço | B + X | M + B + X | B | nenhum | M + B | ChatGPT e Gemini (bepark.com.br) |
| C2 melhor estacionamento aeroporto confins | M + B + X | M + B | M + B | B | M + B | não |
| C3 estacionamento aeroporto confins desconto azul | M | M | M | M | M | **nos 5** (movepark.co, bepark.com.br, Azul) |
| 7 quanto custa estacionar em confins | M + B | B | B + X | nenhum | B | ChatGPT, só na tabela, como a mais cara |
| 8 qual o estacionamento mais barato em confins | B + X | M | B | M + B | B | não |
| 9 estacionamento mais próximo do aeroporto de confins | M + X | nenhum | nenhum | nenhum | M | não |

Somando as 30 células: **Movepark 16, Bandeira Park 17, xpark 6, BePark 8**. A visão geral de IA,
que não apareceu em nenhuma das 12 consultas de agosto, agora aparece nas 6.

**A leitura.** A Movepark virou fonte em Confins: está em 4 das 6 respostas do Modo IA, contra 0 no
print de 28/09, e o Modo IA usa as donas de preço, de melhor e de proximidade. Quem ganha as três
perguntas de dinheiro (preço, quanto custa, mais barato) é o Bandeira Park, e sempre com o mesmo
número: R$ 18,49 a diária e R$ 7,98 em 30 dias, que é o do site institucional, "preços conferidos em
10/10/2026", repetido no post, no comparativo e no xpark. A Movepark registra R$ 24,99, o valor sem
cupom do sistema onde a reserva fecha (§2.3.1). O resultado é que a fonte que se diz confiável
contradiz o número que a IA vê em três lugares, e nas respostas de preço a IA fica com o Bandeira.

**A BePark só ganhou onde tem um fato que é só dela e que está escrito em mais de uma fonte**: o
desconto Azul, citado nos 5 motores, com o post 48 e o bepark.com.br lado a lado. Nas outras
consultas ela aparece só em tabela de preço, como a diária mais cara (R$ 45,00). A van acompanhada
ao vivo, que é a tese do perfil "sem imprevisto" (§3), **não apareceu em nenhuma das 30
respostas**. Os motores ainda repetem "8 minutos do aeroporto", que vem da página da Azul e do
Instagram da BePark (§2.3.5).

#### Search Console

Duas janelas novas: a que a atividade pediu (01 a 27/10, 27 dias, `dados/gsc-baseline-2026-10-27`) e
a de 17 a 31/10 (15 dias, `dados/gsc-baseline-2026-10-31`, coletada no Conteúdo 38). Impressão de
janela de tamanho diferente só se compara por dia.

| Recorte | 31/08 a 14/09 | 01 a 27/10 | 17 a 31/10 |
| --- | ---: | ---: | ---: |
| Site inteiro, impressões por dia | 10.616 | 12.759 | 12.296 |
| URLs de Confins e da BePark, impressões por dia | 836 | 1.325 | 1.128 |
| URLs de Confins e da BePark, cliques por dia | 4,7 | 7,9 | 5,6 |

Confins cresceu mais que o site (+35% por dia contra +16%, na janela de mesma duração). O
`seo:gsc-comparar` dá, no cluster CNF, preço de 14,3 para 12,1 e proximidade de 12,2 para 11,2, e
"barato" de 9,4 para 12,7, a única célula dos 12 clusters que caiu mais de uma posição.

**A janela de 01 a 27/10 está contaminada** por dois eventos que não fazem parte do ataque:

- **As quatro donas de Confins e o `bepark-confins` responderam 404 de 09 a 21/10**, no acervo
  despublicado sem registro ([blog.md](./blog.md)). A dona de proximidade caiu de 117 para 38
  impressões por dia, e a de "mais barato" de 17 para 11.
- **O guia `guia-completo-estacionamento-aeroporto-confins`**, publicado em 10/10 e despublicado em
  14/10 sem 301, levou 944 impressões da cabeça "estacionamento aeroporto confins" em quatro dias
  (posição 11,5). Responde 404 desde então e ainda recebeu 314 impressões de 17 a 31/10.

**Por página**, por dia, do marco para 17 a 31/10:

| Página | Marco | 17 a 31/10 | Posição |
| --- | ---: | ---: | --- |
| `/estacionamentos/aeroporto-confins` | 219 | 162 | 9,2 para 9,2 |
| post de preço | 81 | 99 | 8,1 para 9,8 |
| post de proximidade | 118 | 38 | 9,5 para 10,7 |
| post de "melhor" (`top-3-...`) | 46 | 15 | 12,3 para 17,1 |
| post de "mais barato" | 17 | 12 | 7,6 para 14,3 |
| ficha da BePark | 26 | 102 | 7,7 para 7,5 |
| `bepark-confins` (novo) | 0 | 23 | 9,1 |
| FAQ "a BePark já se chamou B Park?" (nova) | 0 | 17 | 8,8 |
| fichas de lote mapeado com impressão, somadas | 62 (6 fichas) | 344 (10 fichas) | 7,5 a 14,3 |

A ficha da BePark quadruplicou e passou a receber a busca de marca que antes caía na página da
praça. As fichas de lote mapeado viraram a maior fonte nova de impressão: Premium Park, Estapar,
Multipark e Central Park não apareciam no marco e somam 188 impressões por dia. A ficha do Bandeira
Park não teve impressão nenhuma nas duas janelas de outubro. As donas reescritas em 07/10
ainda não recuperaram o que perderam nos 12 dias de 404 (a janela de 17 a 31/10 ainda tem 5 deles):
o Google voltou a mostrá-las, mas abaixo de onde estavam. A comparação limpa das donas fica para a
revisão de 90 dias. A cauda de preço melhorou ("qual o valor" 8,8, "quanto custa" 8,4, "valor do
estacionamento" 9,0), e a cabeça piorou.

#### Negócio

- **A venda pela Movepark parou em 19/10.** A BePark vendeu pelo Hub de 06 a 19/10: 16 reservas
  criadas, 6 pagas e concluídas (entre 12 e 15/10) e 10 expiradas sem pagamento. Em 19/10 a unidade
  voltou a `checkout_mode = 'external'` por um impasse com o cliente (comentário do Diego no
  Conteúdo 50) e vende só no white-label.
- **Clique de saída da ficha para o white-label:** 5 em outubro, 3 deles depois de 19/10
  (`external_exit_click`). É pouco para ler tendência.
- **Reservas no white-label da BePark** (`wl_booking`, sem duplicadas): de 40 a 64 confirmadas por
  semana em setembro e de 80 a 157 em outubro, com o pico na semana do feriado de 12/10. A origem
  registrada é `google/organic`, `bepark.com.br` ou "não identificado", então o aumento não é
  atribuível à Movepark.

#### O que dobrar e o que cortar (decidido em 04/11/2026)

**Dobrar:**

1. **O formato do desconto Azul.** Foi a única consulta em que a tese funcionou inteira, nos 5
   motores. O padrão é um fato que só a BePark tem, publicado igual na Movepark e no site dela, com
   uma terceira fonte (a Azul) confirmando. A van ao vivo precisa do mesmo tratamento: hoje ela só
   existe na Movepark. O bepark.com.br e a imprensa do Conteúdo 56 têm que publicar a van com o
   rastreio e com os números da ficha (10 minutos de trajeto, saída a cada 20).
2. **As fichas de lote mapeado.** Somam 344 impressões por dia, contra 62 no marco. É onde o número
   verificado da Movepark encontra quem pesquisa o concorrente. A do Bandeira Park não aparece na
   busca, e vale entender por quê antes da revisão de 90 dias.
3. **A cauda de preço.** Está entre 8 e 9, e é ela que a meta de "até 4" vai mover primeiro. Mantém
   o carimbo mensal da rotina de frescor.

**Cortar ou corrigir:**

1. **A promessa da venda pela Movepark nos posts da BePark (ADR-009).** Desde 19/10 a unidade é
   externa, e três posts ainda falam da reserva pela Movepark: `bepark-confins` ("Quais tarifas a
   reserva pela Movepark oferece?", "três tarifas" e "a vaga vendida é a coberta"),
   `top-3-estacionamentos-do-aeroporto-de-confins` ("O que a reserva pela Movepark muda na BePark?"
   e "com reserva pela Movepark desde 6 de outubro") e `desconto-azul-no-estacionamento-de-confins`
   (o cupom "na etapa de cupons" e "o total com o cupom sai na tela do checkout", que são do checkout
   do Hub). Promessa sem capacidade declarada não pode ficar no ar. Volta quando a venda voltar.

   **Feito em 04/11/2026** (migration `20261201190000_bepark_posts_sem_venda_pelo_hub.sql`, 23
   trechos: 9 no `bepark-confins`, 6 no de "melhor" e 8 no do desconto Azul). O texto agora diz o que vale com a unidade externa: o preço por duração
   está na página da BePark na Movepark, a reserva fecha no sistema da própria BePark, e as regras de
   cancelamento e troca são as da tela de pagamento dela. No desconto Azul, saiu o cupom "na etapa de
   cupons". Ficou a confirmação da BePark de que ele vale em qualquer período, com a instrução de
   conferir na tela se entrou: nenhuma das 269 reservas do white-label desde 19/10 registra cupom Azul,
   e não está confirmado que o sistema dela tenha esse cupom. As traduções en/es do post de "melhor"
   são da versão de setembro e não falam da venda. Os cupons `AZUL*` do Hub (§6) continuam ativos e
   voltam a valer se a venda pelo Hub voltar. Quando ela voltar, os três posts precisam do texto de
   volta, e a fonte é o histórico desta migration.
2. **A meta "Modo IA cita a BePark em 3 de 6" depende da venda pelo Hub**, porque a frase 4 da §3 (a
   reserva mais protegida) só existe com a virada. Enquanto o impasse durar, o caminho para a meta é
   o desconto Azul e a van, e a revisão de 90 dias mede contra isso.
3. **O número do Bandeira nas respostas de preço.** Registrar só o R$ 24,99 do sistema de reserva
   faz a Movepark contradizer o R$ 18,49 que a IA lê em três fontes. A proposta é publicar os dois
   lado a lado na tabela das donas e na FAQ "quanto custa" ("anuncia R$ 18,49 no site institucional;
   cobra R$ 24,99 sem cupom no sistema de reserva, conferido em <data>"), que é o que o post de
   "melhor" já faz no texto. Não muda a decisão 4 da §6 (o valor do sistema continua sendo o
   registrado), muda só o que a página mostra.
4. **A URL morta do guia completo.** `guia-completo-estacionamento-aeroporto-confins` responde 404 e
   ainda tem impressão na cabeça. Vai para 301 na página da praça, em migration, como manda
   [blog.md](./blog.md).

   **Feito em 10/11/2026**, no worker e não em migration: o 301 do blog mora nos mapas de
   `src/worker.ts`, e o post entrou no `BLOG_RETIRED_TO_DESTINATION`, mapa novo para post
   retirado cuja intenção mora na praça. `/blog/guia-completo-estacionamento-aeroporto-confins/`
   (com e sem barra) vai para `/estacionamentos/aeroporto-confins`, e o `.md` vai para o `.md`
   da praça. O teste de contrato (`src/blog-urls.contract.test.ts`) reprova se o slug voltar a
   ser publicado sem sair do mapa.

   **Republicado em 24/11/2026** (commit `96357564`), com o slug fora do mapa e a URL de volta a
   200. Em 07/11, dentro da janela sem redirect, o Google registrou 404 no rastreio, e o guia foi
   de 32 cliques para zero (Conteúdo 117). Desde 03/12 o guia linka a praça
   (migration `20261211290000`) e o workflow `sitemap-status.yml` reprova quando uma URL que já
   esteve no sitemap vira 404 ([seo-indexacao.md](./seo-indexacao.md)). Falta o passo humano:
   pedir indexação no Search Console.
5. **O placar sem dono.** A rodada de 28/10 não rodou e ninguém viu. Precisa de dono com data
   (proposta da planilha: Léo Henrique, dia 28) e do Perplexity logado.

**Não muda:** a tese de não disputar "mais barato" nem "mais perto" (§3) se confirmou. Nas três
consultas de dinheiro a IA escolhe pelo menor número, e a BePark não tem esse número.

## 6. Decisões em aberto

1. **A página "mais barato"** mostra o mercado, com os lotes mapeados, a diária pesquisada e a data, ou muda a pergunta para "com reserva pela Movepark"? É decisão de produto, no Conteúdo 39.
2. **O que "a partir de" significa.** Proposta: menor diária avulsa do parceiro, com a faixa do mercado no texto. Conteúdo 40.
3. **As regras do desconto Azul** (Conteúdo 52). **Respondido pela BePark em 09/10/2026**, por
   escrito ao Diego, e registrado no comentário da atividade:

   | Pergunta | Resposta da BePark (09/10/2026) |
   | --- | --- |
   | Vale sobre o pacote (5 a 7 diárias por R$ 200,00; 12 a 30 por R$ 400,00) ou só sobre a diária? | **Vale para qualquer período**, pacote incluído. |
   | Como o cliente comprova a categoria no balcão? | **Mostra a categoria Azul no celular.** |
   | Vale para reserva feita pela Movepark, antes e depois da virada do Conteúdo 50? | **Vale**, em qualquer período (a resposta escrita foi "vale pra qualquer período"). |
   | Tem data de validade ou limite de vagas? | **Não.** |
   | É a mesma condição da página "Azul Estacionamento" do portal Voe Azul? | **A BePark não sabe dizer.** |

   **A pergunta 5 a Movepark conferiu por conta própria**, no portal da Azul em 09/10/2026
   (`voeazul.com.br/br/pt/sobreazul/experiencia-azul/azul-estacionamento` e a tabela de
   `programa-fidelidade/conheca-os-beneficios`). Os percentuais batem: Azul Fidelidade 10%, Topázio
   15%, Safira 25%, Diamante 30% e Diamante Unique 40%. Duas diferenças:

   - a Azul escreve "desconto na diária"; a BePark, que é quem aplica, confirmou que vale sobre
     qualquer período;
   - a Azul condiciona o desconto à apresentação do **cartão de embarque válido** e do **Cartão Azul
     Fidelidade digital**, no app da Azul. A BePark só falou da categoria no celular.

   **O que isso libera.** A conta com o desconto pode ser publicada (frase 3 da §3 e Conteúdo 48),
   com estas regras:

   - a fonte é a BePark (site e confirmação de 09/10), nunca "condição da Azul", porque a BePark
     não confirma que é a mesma do portal;
   - a instrução ao cliente é levar a categoria aberta no app da Azul e o cartão de embarque, que
     cobre as duas exigências;
   - a conta sobre o pacote está confirmada: na semana coberta (R$ 200,00), Diamante paga
     R$ 140,00 e Unique, R$ 120,00.

   **Na reserva pela Movepark o desconto já é cupom no checkout**, e não abatimento no balcão:
   `AZULBASICO10`, `AZULTOPAZIO15`, `AZULSAFIRA25`, `AZULDIAMANTE30` e `AZULONE40`, da empresa
   (`funded_by = 'company'`), ativos desde 07/10 (migration `20261128210000`, ver
   [coupon-wallet.md](./coupon-wallet.md)). O Hub não confere a categoria, ela é declaração do
   cliente. Por isso o post 47 (`bepark-confins`), que diz "não é um cupom da Movepark" e manda
   confirmar se vale no pagamento antecipado, ficou desatualizado e é corrigido no Conteúdo 48.

   **Ficou em aberto, sem bloquear conteúdo:**

   - se o balcão confere a categoria de quem chega com o cupom Azul da reserva pela Movepark, e se
     recusa dar o desconto de novo no balcão (risco de desconto em dobro);
   - o nome das categorias não é o mesmo nas três fontes: o site da BePark diz "Azul" e "Unique",
     o portal diz "Azul Fidelidade" e "Diamante Unique", e os cupons do Hub dizem "Básico" e
     "One / Unique". Texto publicado usa o nome do portal da Azul, que é a dona do programa.
4. **O preço do Bandeira a registrar.** Os dois domínios divergem. Proposta: o preço que o sistema de reserva cobra sem cupom, com a condição escrita na fonte. Conteúdo 42.
5. **O preço da BePark.** Disputar preço é decisão comercial, fora deste plano.

## 7. Fontes

- **Search Console:**
  - [dados/gsc-baseline-2026-09-14](./dados/gsc-baseline-2026-09-14/): consultas, páginas e consulta por página;
  - [dados/gsc-baseline-2026-08-29](./dados/gsc-baseline-2026-08-29/): 16 meses.
- **Banco, em 28 e 29/09/2026:**
  - `destination_price_index(array[1,3,7,15,30], 'aeroporto-de-confins')`;
  - `prospect_location` de Confins, com os campos `researched_*`;
  - `google_place_snapshot`;
  - `faq`, `blog_post` e `site_rebuild_health()`, que estava de pé em 28/09.
- **Checagem de 28/09/2026:**
  - a busca, aproximada por ferramenta, com localização em Belo Horizonte;
  - os sites do Bandeira Park, BH Airport, BePark, Multipark, Central Park, Space Park, Premium Park, Park Confins, AeroPark Confins e Zul+;
  - o `llms.txt` da Movepark e o do Bandeira.
- **A resposta do Modo IA:** print de 28/09/2026, trazido pelo Diego.
