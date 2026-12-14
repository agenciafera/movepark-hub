# Prospecção B2B

> **Área:** Manager > Parceiros > aba Prospecção (`/manager/partners`) e tela do vendedor (`/manager/vendas`)
> **Status:** implementado em 09/12/2026; kanban, vendedor, responsável e lembretes em 11/12/2026
> **Tabelas:** `business_prospect`, `business_prospect_note`, `business_prospect_reminder`, `platform_member_scope`
> **Escopos:** `prospects:read`, `prospects:write` (escopo de plataforma: só a equipe Movepark)

## O que é

Área de prospecção B2B integrada ao módulo "Parceiros" do Manager, em aba separada das solicitações de cadastro (`company_onboarding`) e dos lotes mapeados na vitrine (`prospect_location`).

Guarda leads de estacionamentos coletados pela prospecção ativa da Movepark, incluindo:
- Dados públicos de CNPJ (razão social, situação cadastral, data de abertura, endereço)
- Sócio administrador (nome público do QSA)
- Contatos comerciais (WhatsApp, telefone, e-mail)
- Fontes da pesquisa (URLs de CNPJ, Google Maps, site)
- Mensagem de abordagem sugerida
- Apontamentos do time comercial

**Os dados são para uso exclusivamente interno.** Nomes de sócios são de cadastro público (QSA da Receita), mas nunca são expostos publicamente.

## Modelo de dados

### `business_prospect`

| Campo | Tipo | Descrição |
|---|---|---|
| `cnpj` | `text NOT NULL UNIQUE` | CNPJ do estacionamento (pode ser formatado ou limpo) |
| `nome_fantasia` | `text NOT NULL` | Nome fantasia / marca |
| `razao_social` | `text` | Razão social do CNPJ |
| `aeroporto` | `text NOT NULL` | Tag de aeroporto (GRU, VCP, CGH...) ou texto livre |
| `destination_id` | `uuid` | FK para `destination` quando o aeroporto for destino cadastrado |
| `status` | `prospect_status` | Etapa da negociação, que é a coluna do kanban (ver abaixo) |
| `status_changed_at` | `timestamptz NOT NULL` | Quando o lead entrou na etapa atual (trigger) |
| `responsible_id` | `uuid` | Vendedor responsável (FK `auth.users`, ON DELETE SET NULL) |
| `socio_admin` | `text` | Nome do sócio-administrador (QSA público) |
| `whatsapp_comercial` | `text` | WhatsApp comercial do estacionamento |
| `tel_cnpj` | `text` | Telefone cadastrado no CNPJ |
| `email` | `text` | E-mail de contato |
| `site` | `text` | Site do estacionamento |
| `mensagem_sugerida` | `text` | Primeira mensagem de abordagem (personalizada com nome do sócio e comodidades) |
| `fontes` | `text` | URLs e referências de onde os dados foram coletados |
| `observacoes` | `text` | Observações gerais do mapeamento |
| `prospect_location_id` | `uuid` | FK para `prospect_location` quando o lote já está na vitrine |
| `converted_company_id` | `uuid` | FK para `company` quando o lead virou parceiro |
| `converted_at` | `timestamptz` | Data da conversão |

**Constraint `business_prospect_converted_pair_check`:** converter sem carimbar a data é recusado.

### `business_prospect_note`

Apontamentos do time comercial sobre o lead.

| Campo | Tipo | Descrição |
|---|---|---|
| `prospect_id` | `uuid NOT NULL` | FK para `business_prospect` (ON DELETE CASCADE) |
| `content` | `text NOT NULL` | Texto do apontamento |
| `author_id` | `uuid NOT NULL` | FK para `auth.users` (ON DELETE RESTRICT) |

### `business_prospect_reminder`

Lembretes do lead, avisados **só na tela** (decisão de 11/12/2026: nada de e-mail nem WhatsApp).

| Campo | Tipo | Descrição |
|---|---|---|
| `prospect_id` | `uuid NOT NULL` | FK para `business_prospect` (ON DELETE CASCADE) |
| `due_at` | `timestamptz NOT NULL` | Quando fazer |
| `content` | `text NOT NULL` | O que fazer (não pode ser vazio) |
| `done_at` / `done_by` | `timestamptz` / `uuid` | Conclusão; reabrir limpa os dois |
| `created_by` | `uuid` | Quem criou |

### `business_prospect_contact` (meta de contatos, 12/12/2026)

Cada contato que conta para a meta. Um por lead por dia para cada pessoa
(`unique (user_id, prospect_id, contact_day)`): clicar cinco vezes no mesmo lead não bate a meta.

| Campo | Tipo | Descrição |
|---|---|---|
| `prospect_id` | `uuid NOT NULL` | FK para `business_prospect` (ON DELETE CASCADE) |
| `user_id` | `uuid NOT NULL` | Quem fez o contato |
| `channel` | `text NOT NULL` | `whatsapp` (botão "Chamar no WhatsApp" do painel) ou `manual` (contato feito por fora) |
| `contact_day` | `date NOT NULL` | Dia no horário de Brasília |

A meta mora em `app_setting.prospect_contact_goal`, JSON `{"period": "day"|"week"|"month",
"target": n}`, padrão **5 por semana**. A semana começa na segunda.

### `platform_member_scope`

Escopo de plataforma concedido a uma **pessoa** (`user_id`, `scope`, `granted_by`). Um trigger
recusa escopo que não seja `is_platform_scope`. Cada um lê as próprias linhas; escrita só por RPC.

## Etapas da negociação

Enum `prospect_status`, na ordem das colunas do kanban (migration `20261211680000`, que renomeou
`contatado` para `primeiro_contato` e criou `reuniao` e `proposta_enviada`):

- **`novo`**: lead ainda não abordado
- **`primeiro_contato`**: primeira abordagem feita
- **`reuniao`**: reunião ou visita marcada ou feita
- **`ganho`**: fechou (a conversão em `company` continua manual). Na tela e no apontamento
  automático o rótulo é **"Fechado"** desde 11/12/2026 (migration `20261211730000`); o valor do
  enum segue `ganho`
- **`perdido`**: recusou ou não deu sequência

**Cinco colunas desde 12/12/2026.** `proposta_enviada` e `em_negociacao` deixaram de ser etapa
a pedido do comercial: saíram das colunas do kanban, do seletor de etapa do painel e do filtro
(`PROSPECT_STAGES`). Nenhum lead estava nelas. Os valores **continuam no enum** do banco (tirar
valor de enum no Postgres exige recriar o tipo, e não há ganho), mas a tela não os oferece mais.

**O movimento é livre**: qualquer etapa vai para qualquer etapa, inclusive para trás, porque quem
conduz a negociação é o vendedor. É a diferença para o kanban de Solicitações, que só aceita os
movimentos da máquina de estados do onboarding. Toda troca de etapa carimba `status_changed_at` e
deixa um apontamento automático "Etapa: X → Y" com o autor (trigger
`business_prospect_status_changed`; troca sem usuário logado, como importação, não gera apontamento).

## Importação do CSV

Script `scripts/import-gru-leads.ts` importa leads de um CSV com as colunas do arquivo `gru_leads_b2b_export_c137.csv`.

```bash
bun scripts/import-gru-leads.ts --dry-run   # valida o CSV, sem banco
bun scripts/import-gru-leads.ts --json      # imprime a carga da RPC
```

A RPC `manager_business_prospect_import_csv` é **idempotente por CNPJ**: atualiza se já existe, cria se não existe. Ela exige `is_hub_admin()`, que lê `auth.uid()`, então **recusa a service role**: quem importa é um `hub_admin` (passo a passo em `PROSPECCAO.md`). O vendedor não importa.

### Rodadas futuras

Novas planilhas de prospecção podem ser importadas pela mesma RPC ou pelo painel (funcionalidade a ser adicionada). A idempotência garante que rodadas semanais não duplicam leads.

## Interface

### Manager > Parceiros > aba "Prospecção"

A área de prospecção está integrada como uma aba dentro de `/manager/partners`, ao lado da aba "Solicitações" (cadastros vindos do formulário de parceiros).

**Aba "Prospecção"** (`ProspectWorkspace`, o mesmo componente da tela do vendedor):
- **Kanban** (padrão) ou **lista**, no mesmo alternador da aba Solicitações. Na lista, a coluna
  **Contato** mostra só os números de WhatsApp e os e-mails tirados do texto da pesquisa (sem a nota
  de onde veio, que segue no painel do lead) e a coluna **Responsável** mostra o avatar com o nome
  (13/12/2026). No kanban, arrastar o
  card muda a etapa na hora (otimista, volta se o banco recusar). O card mostra nome, aeroporto,
  sócio-administrador (`socio_admin`, quando a pesquisa achou; é com ele que o vendedor fala),
  responsável, próximo lembrete (atrasado em vermelho, hoje em destaque), quantidade de
  apontamentos, há quantos dias está na etapa e a data de cadastro (`created_at`, com ano, para
  lead antigo não passar por novo). Dentro da coluna, lembrete vencido vem primeiro.
- **Layout do card** (12/12/2026, no modelo de quadro de processos): faixa de etiquetas no topo
  com a sigla e a cor do aeroporto (e o selo **Atrasado** à direita quando o lembrete venceu);
  nome em destaque; linhas de dado em texto corrido (sócio, WhatsApp, e-mail, destino); selo de
  data do próximo lembrete com quanto falta ("em 18 dias", "amanhã", "há 2 dias"), cheio em
  vermelho se venceu, laranja até 3 dias e cinza depois disso (`reminderDue`); métricas curtas
  com ícone colorido (dias na etapa, data de cadastro, apontamentos), com o texto completo no
  `title` e para leitor de tela; e o avatar com as iniciais do responsável no canto (tracejado
  quando não há responsável). A faixa lateral colorida saiu: a cor do aeroporto mora na etiqueta.
  O avatar mostra a **foto do perfil** do responsável (`profiles.avatar_url`, que a lista devolve
  como `responsible_avatar_url` desde `20261212130000`); sem foto, ou se ela não carregar, volta
  para as iniciais. As fotos da equipe ficam em `assets-public/team-avatars/`, e a foto gravada
  à mão não é trocada pela do Google no login seguinte (`handle_auth_user_updated` só preenche
  avatar vazio).
- **Colunas de desfecho** (11/12/2026): **Fechado** tem ícone, título e contagem em verde e uma
  borda verde no topo da coluna; **Perdido**, o mesmo em vermelho. Os tons são os dos badges de
  status do design system (`success`/`error`), e só o cabeçalho muda: o card é igual em todas as
  colunas. Coluna e card ficaram mais largos e espaçados (coluna `w-80`, card com nome em até
  duas linhas, rodapé separado por linha com responsável, apontamentos e tempo na etapa).
- **Meta de contatos** (12/12/2026): venda anda com meta clara. Cada pessoa tem meta de N
  contatos por período, padrão **5 por semana** pelo WhatsApp; o hub_admin ajusta número e
  período (dia, semana ou mês) em "Ajustar meta". O quadro mostra, entre a barra de ferramentas e
  os filtros (também na tela cheia), **uma barra única da equipe** em uma linha: a soma dos
  contatos do time contra a meta do time (meta por pessoa x quem tem meta), com o percentual
  atingido e um traço marcando onde a barra deveria estar hoje pelo tempo que já passou do
  período. A barra inteira é a meta, no tom claro da cor; por cima dela vem o realizado, no tom
  cheio da mesma cor. **Verde e sorrindo** quando o time está no ritmo ou bateu, **vermelha e com carinha
  triste** quando está abaixo do ritmo, com o que falta e o prazo ("Abaixo do ritmo. Faltam 20 até
  domingo"). Todo o time vê a mesma barra (RPC `manager_prospect_team_goal`, uma linha sem dado
  individual); o desempenho de cada um fica no ranking. Na primeira versão (12/12) havia uma barra
  por pessoa; `manager_prospect_goal` (por pessoa) segue no banco, sem uso na tela. **Conta como
  contato** clicar em "Chamar no WhatsApp" no painel do lead e o botão "Registrar contato feito
  por fora" (celular, ligação), um por lead por dia; o contato que conta deixa apontamento no lead.
  **Quem tem meta:** todo vendedor, e o hub_admin que responde por lead aberto ou fez contato no
  período (admin que não prospecta não entra na conta). Se a leitura da meta falhar, a barra some e
  o quadro segue funcionando.
- **Ranking de vendas** (12/12/2026): gaveta lateral que abre pela direita, por cima do quadro
  (também na tela cheia), com cada pessoa em ordem de **leads vendidos** e, no empate, de **leads contatados**: colocação
  (1º, 2º e 3º com medalha; empate divide o lugar), foto do perfil e duas barrinhas proporcionais
  ao maior valor da lista (contatados em índigo, vendidos em verde, as mesmas cores da legenda:
  o trilho de cada barra vem no tom bem claro da cor e o número ao lado, na cor cheia). Período: semana, mês (padrão)
  ou desde o início. **Contatados** são leads distintos com contato registrado no período (o
  mesmo registro da meta); **vendidos** são leads em Fechado cuja entrada na etapa caiu no
  período, creditados a quem responde pelo lead. Entra quem tem meta de contatos e quem vendeu no
  período; quem não fez nada fica no fim, sem colocação. Todo o time vê o ranking inteiro (é um
  placar). A gaveta começa **fechada** e abre pelo botão "Ranking" do cabeçalho do quadro ou pela
  aba "Ranking" fixa na borda direita da tela; fecha pelo X, pelo Esc ou clicando fora. Fechada,
  não busca o ranking. RPC `manager_prospect_ranking(period)`.
- **Minha foto** (13/12/2026): a pessoa troca a própria foto pelo **menu do avatar no topo do
  painel** (item "Minha foto", acima de "Sair"), que vale para todo o Manager e o Operator. A foto
  (JPG, PNG ou WebP até 5 MB) aparece no avatar do topo, nos cards dos leads dela e no ranking;
  também dá para tirar a foto e voltar às iniciais. A imagem sobe pela Edge `upload-asset` para
  `assets-public/avatars/<user_id>/` (só a própria pessoa grava nessa pasta) e a URL vai para
  `profiles.avatar_url`, coluna que cada um edita na própria linha. Antes disso a foto só chegava
  pelo login com Google. Na primeira versão o botão ficava no cabeçalho do quadro; saiu de lá no
  mesmo dia, para o cabeçalho ficar mais limpo. Código: `src/features/profile-photo/`
  (`MyPhotoDialog.tsx`, `api.ts`, `myPhoto.logic.ts`) e `Topbar.tsx`.
- **Comemoração da venda** (12/12/2026): quando um lead entra em **Fechado**, toca uma buzina,
  cai confete na tela inteira e um monster truck entra pela esquerda na parte de baixo da tela e
  acelera sem parar até sair pela direita; com a velocidade, a frente sobe e ele termina empinado
  sobre a roda traseira, levantando poeira, em menos de 2 segundos (SVG original nas cores da marca:
  pneus gigantes girando, suspensão alta, barra de luz no teto e bandeirinha na caçamba), com o selo "Venda Fechada! Mandou bem demais, {primeiro nome do
  responsável}." por uns 4 segundos, sem o nome do estacionamento (tirado em 13/12/2026) (lead sem responsável: "Mandou bem
  demais!"; responsável sem nome no perfil: o começo do e-mail).
  Vale para o arrastar no kanban e para o seletor de etapa do painel do lead, e só depois que o
  banco confirma a mudança (se falhar, não há festa). Mexer num lead que já estava fechado não
  comemora de novo (`isWin`). A buzina é sintetizada pelo Web Audio, sem arquivo de áudio, e o
  contexto de áudio é destravado no próprio gesto (soltar o card ou escolher a etapa), porque o
  navegador não toca som sem interação. Com "reduzir movimento" ligado no sistema, o confete não
  cai e o monster truck não passa. A festa é só na tela de quem moveu: os outros vendedores não
  ouvem. Código em
  `prospectCelebration.logic.ts`, `ProspectCelebration.tsx` e `ProspectCelebrationCar.tsx`.
- **Tela cheia** (11/12/2026): o botão **Tela cheia**, colado no alternador kanban/lista como na
  aba Solicitações (mesmo estilo e ícone), tira o quadro do shell do Manager (sidebar e
  cabeçalho) e as colunas passam a ocupar a altura da janela, rolando por dentro. Não usa a
  Fullscreen API do navegador, como o quadro de leads do marketing. `Esc` ou o mesmo botão saem,
  mas o `Esc` que fecha o painel do lead, a janela de vendedores ou um menu de filtro não derruba a
  tela cheia junto (`useProspectFullscreen`, que ignora o evento já tratado pelo Radix).
  Na tela cheia as colunas dividem a largura da janela por igual em vez dos 320px fixos, sem piso
  de largura: as cinco ficam sempre visíveis e não existe rolagem lateral (13/12/2026; antes o piso
  de 16rem fazia rolar em janela estreita), e
  o card não encolhe (`shrink-0`): antes, com a lista em coluna flex de altura fixa, o navegador
  espremia os cards até sobrar só a faixa da etiqueta (12/12/2026).
- **Espaçamento**: textos do card e do painel do lead usam entrelinha maior (`leading-relaxed`),
  porque o vendedor lê observação e apontamento longos ali o dia todo. O painel do lead tem 640px no
  desktop (o padrão de 480px cortava "Sem responsável", a data do lembrete e a razão social); os
  campos só ficam lado a lado nessa largura, abaixo dela empilham. O lembrete empilha sempre.
  Datas que a pesquisa gravou como `2026-05-21` aparecem como `21/05/2026` (`isoDatesToBR`).
- **Falar com o lead** (11/12/2026): é o primeiro bloco do painel, porque WhatsApp e e-mail são o
  que o comercial usa para abordar. `whatsapp_comercial` e `email` vieram da pesquisa como texto
  livre, com o valor e uma nota de onde foi achado ("(11) 92137-6719 (https://wa.me/... em
  site.com.br)"), às vezes dois números, às vezes "não encontrado". `prospectContact.logic.ts` tira
  dali os números (DDD + 8 ou 9 dígitos, sem casar pedaço de URL nem 0800) e os e-mails. Cada número
  ganha um botão **Chamar no WhatsApp**, que abre `wa.me` com a `mensagem_sugerida` do lead já
  digitada (o vendedor revisa e envia; nada sai sozinho), e cada e-mail um **Enviar e-mail**
  (`mailto:`), os dois com botão de copiar. A nota da pesquisa continua visível embaixo quando diz
  algo além do valor ("não confirmado no site"). O card mostra o primeiro WhatsApp e o primeiro
  e-mail.
- **Filtros**: busca por nome, sócio ou CNPJ, responsável (todos, meus, sem responsável ou uma pessoa),
  etapa (só na lista) e **Lembretes** (contagem no botão), que mostra só os leads com lembrete
  atrasado ou de hoje.
- **Cabeçalho enxuto** (14/12/2026): para o quadro ganhar altura, os filtros viraram uma faixa
  só, sem cartão, com busca e responsável na altura dos botões pequenos (36px) e os aeroportos e a
  contagem de leads na mesma linha; em tela estreita os grupos quebram sozinhos. Na tela cheia o
  título "Prospecção" divide a linha com o alternador de visão, sem a linha de subtítulo.
- **Aeroportos** (11/12/2026): um botão por aeroporto, com a quantidade de leads, e vários podem
  ficar ligados ao mesmo tempo (nenhum ligado é "Todos"). A escolha fica guardada no navegador por
  usuário (`prospect-airports:<user_id>`), porque cada vendedor trabalha as mesmas praças todo
  dia; sigla guardada que não tem mais lead é ignorada, para não esconder a tela.
- **Cor por aeroporto** (`prospectAirportColors.ts`): cada sigla tem cor fixa, no botão do filtro,
  na etiqueta do topo do card e na da lista. A cor é da sigla, nunca da posição:
  os 12 aeroportos de maior volume têm cor escrita à mão, distintas entre si, e o resto cai numa
  cor calculada da sigla. Assim a chegada de um aeroporto novo não troca a cor dos outros. O
  design system não tem paleta categórica, então ela mora no módulo, com teste de contraste AA do
  texto sobre o fundo.
- Lista: empresa e CNPJ, aeroporto, etapa, responsável, próximo lembrete, contato, criação.
- Botão **Novo lead** abre o mesmo formulário da edição, vazio, para cadastrar lead que chegou fora da planilha.
- Botão **Vendedores** (só admin): convida pelo e-mail, reenvia o convite e tira o acesso. Tirar o
  acesso deixa os leads daquela pessoa sem responsável. O convite passa pela Edge
  `invite-prospect-seller` (ver abaixo).

### Convite de vendedor (Edge `invite-prospect-seller`, 11/12/2026)

O vendedor recebe o acesso **por e-mail**, e a pessoa não precisa ter conta antes:

1. Só hub_admin chama (`is_hub_admin()` com o JWT de quem convida; 403 para o resto).
2. `generateLink` do tipo `invite` cria a conta; se o e-mail já tem conta, o Supabase recusa e a
   Edge gera `magiclink`. Os dois entram logado e levam a `/login`, que manda quem tem
   `prospects:read` para `/manager/vendas`. A conta nova nasce com papel `customer`.
3. Os escopos são concedidos pela RPC `manager_prospect_seller_grant`, chamada **com o JWT de
   quem convida**, para o gate e o `granted_by` ficarem no banco num lugar só.
4. O e-mail sai pelo `sendEmail` com o template `tplProspectSellerInvite` (`_shared/email.ts`,
   ADR-007). Vendedor é equipe interna, não parceiro, então não passa pela guarda de silêncio.
   Se o envio falhar, a resposta é 502 com `user_id`: o acesso ficou dado e a tela avisa que o
   e-mail não saiu, para reenviar.

O mesmo caminho serve para **reenviar** o convite a quem já é vendedor: a conta existe, o link vira
`magiclink` e a concessão é idempotente.

### Tela do vendedor (`/manager/vendas`)

O vendedor tem papel `customer` e os escopos de plataforma `prospects:read` e `prospects:write`.
Ele entra pelo login normal e cai direto aqui (`postLoginPath`); se abrir `/manager`, o
`RequireRole` o manda para cá sem mensagem de erro. A tela tem só um cabeçalho (marca, nome, Sair)
e a área de trabalho da prospecção. Ela fica **fora do `ManagerLayout`** de propósito: o menu do
Manager busca reservas, conversas e financeiro, que o vendedor não pode ver. A guarda é
`RequirePlatformScope scope="prospects:read"`; o admin também abre a tela. Todos os vendedores
veem e movem todos os leads; o responsável serve para filtrar.

### Drawer de detalhamento

Mostra todas as colunas do lead em grupos:
- **Empresa**: nome fantasia, razão social, CNPJ, situação cadastral, data de abertura, aeroporto
- **Localização**: endereço, endereço no CNPJ, se bate com CNPJ
- **Contato**: WhatsApp, telefone, e-mail, site, nota Google
- **Sócio / Decisor**: nome, LinkedIn, outras empresas, se é candidato a contato direto
- **Mensagem sugerida**: com botão de copiar
- **Fontes**: URLs de onde os dados vieram
- **Observações**: texto livre
- **Apontamentos**: lista cronológica com autor, data/hora e texto. Campo para adicionar novo apontamento.

No topo, antes dos dados da empresa, ficam dois blocos de trabalho:
- **Negociação**: etapa e responsável trocam ali mesmo, sem abrir o formulário. No celular é o
  único jeito de mover o lead, porque o arrastar e soltar nativo não existe em tela de toque.
  Trocar o responsável regrava o lead inteiro a partir do que já está salvo (a RPC de salvar
  apaga o campo que não vem).
- **Lembretes**: lista com os abertos primeiro, caixa para concluir ou reabrir, botão de apagar e
  formulário com data e hora (sugestão: amanhã às 9h) e o que fazer.

O botão **Editar** troca a leitura pelo formulário (`ProspectForm`), com todos os campos acima mais a etapa, o responsável e o destino no site. Regras do formulário (`prospectForm.logic.ts`):

- **Obrigatórios:** nome fantasia, CNPJ com dígito verificador válido e sigla do aeroporto. O CNPJ é gravado sempre formatado (`00.000.000/0000-00`) e a sigla em maiúscula, como a importação grava, porque a unicidade é do texto do CNPJ.
- **Payload completo:** `manager_business_prospect_save` grava `p_data->>'campo'` direto na maioria das colunas, então campo omitido no update vira null. O formulário manda sempre todos os campos; texto vazio vira null.
- **Booleanos de três estados** (Não informado, Sim, Não), porque a planilha tem campo sem resposta.
- **O que não se apaga por aqui:** `destination_id` e `data_abertura` usam coalesce na RPC. Por isso a opção "Sem destino" só aparece enquanto o lead não tem destino.
- **Responsável:** só entre quem tem `prospects:write` ou é hub_admin (a RPC recusa outro com `22023`). A RPC só mexe em `responsible_id` quando a chave vem no payload, então uma tela antiga não apaga o responsável; o formulário manda sempre a chave e pode limpá-la.
- **Erros legíveis:** CNPJ repetido (`23505`) vira "Já existe um lead com esse CNPJ"; o formulário continua aberto com o que foi digitado.
- Conversão (`converted_company_id`, `converted_at`) e `prospect_location_id` não passam pelo formulário.

## Controle de acesso (ADR-005)

**Escopos:**
- `prospects:read`: listar e ver detalhes de leads
- `prospects:write`: criar, editar e mover leads, criar lembretes e adicionar apontamentos

**Papéis:** nenhum. Os dois são **escopo de plataforma** (`api_scope.is_platform_scope = true`,
migration `20261211670000_prospects_escopo_de_plataforma.sql`), porque prospecção é trabalho da
equipe Movepark e o lead é um estacionamento que ainda vai ser abordado. Nenhum papel de empresa
(`owner`, `manager`, `operator`, `operator_amounts`, `finance`) os recebe, e o trigger
`company_role_scope_no_platform` recusa a concessão. Também não vão para chave de API
(`assignable_to_api_key = false`). Até 11/12/2026 eles nasceram concedidos ao Dono e ao Gerente
de toda empresa parceira; ninguém de empresa chegava a ler lead, porque RPC e RLS já exigiam
`is_hub_admin()`, mas o catálogo dizia o contrário e uma tela futura que confiasse em
`member_has_scope` abriria a base.

**Quem tem:** hub_admin sempre (implícito), e o vendedor por `platform_member_scope`, concedido
pelo convite (Edge `invite-prospect-seller`, que cria a conta se faltar e chama
`manager_prospect_seller_grant(email)`, só hub_admin) e retirado por
`manager_prospect_seller_revoke(user_id)`. O gate no servidor é `has_platform_scope(scope)`; no
front, `useAuth().hasPlatformScope(scope)`, alimentado por `my_platform_scopes()` no carregamento
da sessão.

**RLS:** as tabelas de lead, apontamento, lembrete e contato têm uma única policy `_admin_all` que exige `is_hub_admin()`. O vendedor não lê tabela nenhuma direto: tudo passa pelas RPCs. Não existe papel de parceiro aqui: são leads da Movepark, não submissão de terceiro.

**RPCs:** todas são `SECURITY DEFINER`, nenhuma é executável por `anon`, e checam na entrada:

| RPC | Gate |
|---|---|
| `manager_business_prospects`, `manager_business_prospect_detail`, `manager_prospect_team`, `manager_prospect_goal`, `manager_prospect_goal_config`, `manager_prospect_team_goal`, `manager_prospect_ranking` | `prospects:read` (o vendedor recebe só a própria linha da meta) |
| `manager_business_prospect_save`, `_add_note`, `_move`, `_reminder_add`, `_reminder_set_done`, `_reminder_delete`, `_contact_add` | `prospects:write` |
| `manager_business_prospect_import_csv`, `manager_prospect_seller_grant`, `manager_prospect_seller_revoke`, `manager_prospect_goal_set` | `is_hub_admin()` |

O detalhe devolve a empresa convertida, o destino e o lote mapeado **só com identificação**
(id, nome, slug), nunca a linha inteira: a função é SECURITY DEFINER e passaria por cima do corte
de coluna que esconde de `authenticated` o segredo de webhook e a comissão da empresa e o telefone
do lote (migration `20261211690000`).

pgTAP: `business_prospects.test.sql` e `prospeccao_vendedor.test.sql`.

## Ligação com outras áreas

### `prospect_location` (vitrine)

Um lead pode estar ligado a um lote mapeado na vitrine via `prospect_location_id`. Isso permite:
- Cruzar presença no site com negociação comercial
- Ver se o lead já foi mapeado antes (`ja_mapeado_antes`)

### `company` (conversão)

Quando o lead vira parceiro, o `converted_company_id` é preenchido com a `company` criada, e o `converted_at` é carimbado.

**A conversão não é automática:** o time comercial move o lead para "Fechado" e preenche o campo quando a empresa entrar no onboarding. A criação da `company` continua sendo feita pela rota `/seja-parceiro` ou pelo Manager.

## Próximos passos

1. **Importação por arquivo na tela**: permitir upload de CSV direto no Manager
2. **Relatório de conversão**: quantos leads viraram parceiros, por aeroporto e etapa
3. **Integração com CRM externo** (se houver)

## Referências

- **ADR-005**: Permissões por escopo + papéis fixos
- **Migration base**: `20261211630000_business_prospects.sql`
- **Migration RPCs**: `20261211631000_business_prospects_rpcs.sql`
- **Escopo de plataforma**: `20261211670000_prospects_escopo_de_plataforma.sql`
- **Kanban, vendedor, responsável e lembretes**: `20261211680000_prospeccao_kanban_vendedor.sql`
- **Detalhe sem coluna restrita**: `20261211690000_prospect_detalhe_sem_colunas_restritas.sql`
- **Sócio na lista (card)**: `20261211720000_prospect_lista_com_socio.sql`
- **Rótulo "Fechado"**: `20261211730000_prospect_etapa_fechado.sql`
- **No Movepark HUB desde 10/12/2026**: as duas migrations aplicadas e os 13 leads do GRU importados pela RPC, chamada como `hub_admin` (`created_by` = `developer@fera.ag`). A segunda rodada deu 0 criados e 13 atualizados, então a contagem segue 13. Os leads entraram sem `destination_id`: a importação não liga `aeroporto` ao destino.
- **Teste**: `supabase/tests/business_prospects.test.sql`
