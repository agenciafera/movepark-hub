# CLAUDE.md

Orientações para trabalhar neste repositório. Leia antes de codar.
O README cobre setup e visão geral; este arquivo define **convenções e padrões** que todo código novo deve seguir.

## O que é o projeto

**Movepark Hub** — SaaS multi-tenant para gestão de estacionamentos parceiros (o "Airbnb dos estacionamentos"). Substitui dois sistemas legados: `movepark-backoffice-v4` (October CMS/PHP) e `movepark-nextjs` (site público).

> **Nome da marca:** escreva sempre **"Movepark"** — uma palavra só, `M` maiúsculo e o resto minúsculo. **Nunca** "MovePark", "Move Park" ou "MOVEPARK" em texto de exibição. Identificadores técnicos em minúsculo permanecem como estão (slug/repo `movepark-hub`, tokens `mp-*`, nomes dos sistemas legados).
>
> **Domínios:** este projeto inteiro (site do consumidor + hub/admin/operator) é servido em **`movepark.co`** desde 18/08/2026, quando saiu do `hub.movepark.co`. Esse é o host de `og:url`, `canonical`, `sitemap`, `.well-known/*`, `PUBLIC_SITE_URL` e links de e-mail. **Nunca** use `movepark.com.br` (domínio antigo, que sobrevive só como `wl_domain` de backend legado por empresa), `hub.` nem outros subdomínios (`app.`, `www.`). **Exceções:** a **Public API** é servida em **`api.movepark.co`** e o servidor MCP em **`mcp.movepark.co`** (proxy via Cloudflare Worker, fora da superfície de SEO/consumidor) - ver `docs/specs/public-api.md`.
>
> **O host NUNCA é escrito à mão.** Ele vive em [`src/lib/site-host.mjs`](src/lib/site-host.mjs) e chega ao código por `SITE_URL`/`siteUrl()` de [`@/lib/site`](src/lib/site.ts) (front, `vite.config.ts`, scripts de pós-build) ou por `siteUrl()` de [`supabase/functions/_shared/site.ts`](supabase/functions/_shared/site.ts) (Deno). São dois arquivos porque são três runtimes que não conseguem importar um do outro, e [`src/lib/site.contract.test.ts`](src/lib/site.contract.test.ts) reprova qualquer host repetido à mão em `src/` ou nas Edges, além de comparar as duas declarações. **Nem o banco guarda o host:** a RPC `get_my_referrals` devolve só o código e quem monta o link é o front. Ao trocar de domínio: `site-host.mjs`, `_shared/site.ts`, os arquivos estáticos de `public/` e os templates de `supabase/templates/auth/`. O teste diz se faltou algum.
>
> **Só o `movepark.co` é indexável.** A regra vive em `INDEXABLE_HOSTS` no [`src/worker.ts`](src/worker.ts), deriva do host canônico e é uma **allowlist**: todo o resto (`hub.`, `*.pages.dev`, `*.workers.dev`, staging, preview) responde **`X-Robots-Tag: noindex, follow`** e fica fora da busca. **Nunca** troque isso por um `noindex` fixo em `public/_headers`, meta tag ou `robots.txt` estático, porque esses são cegos a host e apagariam o site do índice numa migração. O `robots.txt` **tem** que seguir liberando o crawl: o Google só lê o `noindex` na página que consegue abrir. As áreas privadas (`/manager`, `/operator`, `/account`, `/checkout`, `/bookings`, `/onboarding`, `/voucher`) são caso à parte: têm `noindex` **por caminho** (`ROTAS_PRIVADAS`, no mesmo worker), que vale em qualquer host. O que a migração de 18/08/2026 fechou e o que ficou aberto está em [`docs/specs/seo-indexacao.md`](docs/specs/seo-indexacao.md).

Três audiências, um único app React:

| Audiência | Área / rota base | Role | Shell |
|---|---|---|---|
| Cliente final (consumidor) | `/`, `/search`, `/p/...`, `/checkout`, `/account` | `customer` | `ConsumerAppShell` / `AccountAppShell` |
| Equipe Movepark | `/manager` | `hub_admin` | `ManagerLayout` |
| Parceiro (estacionamento) | `/operator` | `company_operator` | `OperatorLayout` |

Hierarquia de domínio (ver glossário completo em `docs/specs/domain-model.md`):
```
company (tenant)
└── location (unidade física)
    └── location_parking_type  (capacidade + pricing_rule próprios)
        └── pricing_rule → pricing_tier / pricing_hourly_bracket
```

## Stack

- **Front:** React 18 + TypeScript + Vite, renderizado em SSG via **`vite-react-ssg`** (não é Next, não é CRA).
- **UI:** TailwindCSS + Radix/shadcn (`style: new-york`, `baseColor: neutral`) + **Phosphor Icons** (`@phosphor-icons/react`). O default do projeto (`size: 20`, `weight: "regular"`) vem do `IconContext.Provider` em `src/components/shared/AppProviders.tsx`; use `weight` no ícone só quando o caso pedir (`bold` em seta de carrossel, `fill` em play/pause). O Lucide saiu do projeto, mas os nomes dele ainda estão gravados em `amenity.icon` no banco, então `src/lib/icon-aliases.ts` traduz na leitura.
- **Dados:** TanStack Query (server state) + React Hook Form + Zod (forms/validação).
- **Rotas:** React Router 6, definidas em `src/routes.tsx` como `RouteRecord[]`.
- **Backend:** Supabase (PostgreSQL + Auth + RLS) + Edge Functions (Deno).
- **Deploy:** **Cloudflare Workers** com assets estáticos, worker `movepark-hub` na conta `Financeiro@fera.ag` (`d124ffde17489256e3417b4e82275c6c`), ativo desde jun/2026 e conectado ao GitHub: **todo push na `main` dispara o build**, que sai no ar em ~2 minutos. Não é um projeto de Pages (a lista de Pages daquela conta é vazia); o texto anterior dizia Pages e estava errado. A borda inteira (content-negotiation de Markdown, política de índice, contrato de URL do blog) é o `src/worker.ts`, configurado em `wrangler.jsonc`. `bun run deploy` faz o deploy direto por `wrangler`, sem passar pelo GitHub (precisa de `CLOUDFLARE_API_TOKEN` no ambiente; sem ele, o build roda e o deploy falha no fim).
- **O conteúdo se publica sozinho.** Como a página é SSG, o que está no ar é o retrato do último build, e edição no Manager não aparecia sem rebuild. Desde 19/08/2026 há trigger nas tabelas pré-renderizadas que enfileira em `site_rebuild_request`; o pg_cron coalesce e dispara o Deploy Hook do Workers Builds. **Ao criar tabela cujo conteúdo saia em página pré-renderizada, dê a ela o trigger `<tabela>_site_rebuild`**, senão o conteúdo novo só vai ao ar no próximo build de código. O mecanismo depende do segredo `cloudflare_deploy_hook_url` no Vault: sem ele a fila só cresce e nada publica. **Até 18/09/2026 ele nunca publicou nada**: o segredo não existe desde 19/08, e o alarme abriu a issue #12 em 01/09 sem que ninguém visse, porque o run terminava verde e a issue não tinha dono. Quem responde se está de pé é `select public.site_rebuild_health();`, checado todo dia pelo workflow `site-rebuild-health.yml`, que agora atribui a issue e falha o run enquanto a publicação estiver parada. Ver [`docs/specs/deploy-automatico.md`](docs/specs/deploy-automatico.md).
- **Gerenciador de pacotes:** **bun** (lockfile de texto `bun.lock` — versionado; o binário `bun.lockb` foi descontinuado por incompatibilidade entre versões de bun no CI/Cloudflare). Use sempre `bun` — não use `npm`/`yarn`/`pnpm`. Instalar deps: `bun install`; adicionar: `bun add <pkg>`.
- **Deploy/CI rodam `bun install --frozen-lockfile` no Linux — toda dep usada no código TEM que
  estar no `package.json`.** Armadilha que derrubou CI e Cloudflare em jun/2026: um `import` de
  `gsap` foi adicionado com o pacote **só no `bun.lock`** (entrada órfã), **sem** declarar `gsap`
  em `package.json`. No **macOS** o bun tolera a divergência (instala e roda); no **Linux** (CI +
  Cloudflare) o frozen-install é estrito e aborta com `error: lockfile had changes, but lockfile is
  frozen`. Regra: ao usar `bun add <pkg>` confira que `package.json` **e** `bun.lock` foram
  commitados juntos; nunca commite um lockfile com pacote que o `package.json` não declara. O
  próprio CI (job `quality`, frozen-install no Ubuntu) é o guard contra isso.
- **Pino de versão do bun (defesa secundária) — mantenha em lockstep.** O `bun.lock` também é
  sensível à **versão** do bun. Para não depender do default (mutável) do Cloudflare, a versão é
  pinada nos três lugares: (1) **Cloudflare** → variável de build **`BUN_VERSION`** no painel
  (Settings › Build › *Variables and Secrets*, escopos **Production e Preview**) — o CF **não** lê
  arquivo do repo, só a env var; (2) **CI** → `bun-version` fixo no `oven-sh/setup-bun@v2` em
  `.github/workflows/ci.yml` (nunca "latest"); (3) **local** → mesma versão.
  **Versão atual pinada: `1.3.13`.** Ao subir a versão do bun, atualize os três no mesmo PR.

## Regras de arquitetura (ADRs)

Regras **fixas** do projeto, não sugestões. Se algo conflitar com elas, **siga a regra e sinalize**.

> **Toda atividade do ClickUp que traga um bloco de "regra de arquitetura" (ADR) deve ter essa
> regra incorporada aqui** — não basta cumprir na entrega; a regra passa a valer para todo o
> projeto e mora neste arquivo. Ao implementar uma tarefa com ADR, adicione/atualize a regra
> nesta seção no mesmo PR.

- **ADR-001 · Geo no banco com PostGIS.** Todo cálculo de geolocalização — distância,
  proximidade, raio, "mais próximo", ordenação por distância — é feito no **Postgres com PostGIS**
  (`geography(Point)`, `ST_Distance`/`ST_DWithin`, índice **GiST**), **nunca no frontend nem em TS
  no Edge**. O frontend/Edge só **exibe ou repassa**; o valor calculado existe em **query e em
  build** (SSG/JSON-LD). Geo é quase estática — materialize/indexe (coluna gerada `geog` + GiST) e
  recalcule só quando a geo muda. **Não** escreva haversine na mão nem use `cube`/`earthdistance`.
  Implementado em `supabase/migrations/20260618000000_geo_postgis.sql`; ver
  [`docs/specs/location-destination-proximity.md`](docs/specs/location-destination-proximity.md) e
  [`destination-points.md`](docs/specs/destination-points.md).

- **ADR-002 · FAQ em camadas.** A FAQ é resolvida por **escopo** (`global → destination →
  location`) e **mesclada na renderização — nunca duplicada**. A `global` é escrita **uma vez** e
  **referenciada** em toda página (cancelamento, PIX, como reservar…); a página do aeroporto recebe
  um bloco **`destination`** (traslado, voo atrasado, coberto/descoberto, valet vs self-park,
  segurança, gabarito); `location` só **sobrescreve** quando o lote diverge do padrão do destino.
  **Render:** página de destino = `global + destination`; detalhe da unidade = `global +
  destination + location`. Dedupe por pergunta mantendo a camada mais específica
  (`location > destination > global`); ordena por categoria → `sort_order`; `is_published` é a
  moderação. **Um único `FAQPage` (JSON-LD)** por página, com respostas **idênticas** às visíveis.
  Edição: a `global` mora no **admin central de FAQ** (fonte da verdade); a aba **FAQ** do admin do
  destino edita só as `destination` daquele aeroporto e mostra a `global` como referência
  somente-leitura. Modelagem: enum `faq_scope` inclui `destination` + coluna `faq.destination_id`
  (FK → `destination`), com `CHECK` de consistência por escopo. A mescla acontece na Edge `get-faq`
  (que resolve o destino da `location` via `location.destination_id`), **nunca duplicando** linhas.
  **O FAQ é pré-renderizado**: as três superfícies buscam o FAQ nos loaders SSG (as respostas e o
  `FAQPage` têm que sair no HTML do build, porque crawler de IA não executa JS), e o accordion
  mantém a resposta no DOM quando fechado (`forceMount`). Toda FAQ `global`/`destination`
  publicada tem **página própria em `/faq/<slug>`** (answer-first, `FAQPage` + `BreadcrumbList`,
  versão Markdown via `Accept: text/markdown`); o `slug` nasce por trigger e é contrato de URL
  (não acompanha edição da pergunta).
  Implementado em `supabase/migrations/20260621000000_faq_destination_scope.sql` +
  `20260814145144_faq_slug_pages.sql` + `20260814145303_faq_slug_destination_suffix.sql`; ver
  [`docs/specs/destinations.md`](docs/specs/destinations.md).

- **ADR-003 · Doc-as-you-build (API + MCP nascem documentadas).** Toda capacidade que é (ou pode
  virar) **Public API** ou **tool de MCP** **nasce documentada na mesma entrega** — doc feita depois
  vira dívida e quebra a descoberta por humanos e agentes (o Hub é agent-ready). Um PR que adiciona/
  altera rota ou tool **sem** atualizar a doc é **incompleto** e falha na revisão (e no CI). Checklist
  mínimo por endpoint/tool: (1) `public/openapi.yaml` (path + schema + `security`/escopo) **ou** o card
  MCP (`public/.well-known/mcp/{server,partner,customer}-card.json`; a superfície de Manager **não** tem card, e o guard reprova se um nome dela aparecer em algum); (2) escopo no catálogo `api_scope` (seed em
  migration) com `assignable_to_api_key` correto, se for novo; (3) superfície §9 de `public-api.md` /
  §4 de `mcp.md` atualizada; (4) `agent-skills/index.json` com `sha256` recalculado se um card mudou
  (`bun run gen:cards`); (5) teste (`deno test` do branch do gateway/tool; pgTAP da RPC/escopo). O CI
  roda **`bun run lint:openapi`** (`scripts/check-openapi-drift.mjs`): rota↔OpenAPI, tool↔card e
  **todo escopo `assignable_to_api_key` do catálogo tem ≥1 rota/tool** (sem escopo órfão). As funções
  `api`/`mcp` (e demais públicas) são **`verify_jwt=false`** — fixado em `supabase/config.toml`; deploy
  sempre com `--no-verify-jwt`. Ver [`docs/specs/public-api.md`](docs/specs/public-api.md) (§2, §12) e
  [`docs/specs/mcp.md`](docs/specs/mcp.md).

- **ADR-004 · Gateway = Pagar.me (recebedores), atrás de uma camada de abstração.** O gateway de
  pagamento é o **Pagar.me**, com split por **Recebedores** geridos na conta da Movepark — o parceiro
  **não cria conta** no gateway nem é abordado por ele (**fica invisível**). **PIX + cartão,
  PIX-first.** O KYC do recebedor é coletado na **UI da Movepark** (E1.3), **nunca** redirecionando
  pro Pagar.me. **Camada de abstração obrigatória:** o domínio fala apenas pela interface
  `PaymentGateway` (`supabase/functions/_shared/payments`, `getGateway(provider)`); o Pagar.me existe
  só no adapter — trocar de gateway = novo adapter, sem tocar no domínio. O **estado da ficha para
  receber** (`payout_recipient.status`) é **separado** do `onboarding_status` de catálogo; `take_rate`
  (comissão da Movepark) é por **empresa** (`company.take_rate_bps`). Dados de banco/KYC e
  `recebedor_id` ficam **no banco, nunca no front**. **Cartão:** PAN **nunca** trafega o backend —
  tokenização é **client-side** (`POST api.pagar.me/.../tokens` com a public key). **Parcelamento é
  config dinâmica**, não código: `app_setting.card_installment_policy` (JSON), editável no Manager;
  a Edge `create-card-charge` é **server-authoritative** (revalida parcela + recalcula o financiado).
  A regra de repasse e o padrão da empresa podem trocar o máximo de parcelas e até quantas sem juros
  (09/11/2026); o par fica **congelado na reserva** com o pacote de comissão e é aplicado por cima da
  política nos dois lados (`applyInstallmentOverride`). Nenhum texto promete parcelamento fixo: a
  condição é a que o checkout da reserva mostra.
  Implementado em `supabase/migrations/20260627000000_payout_recipients.sql` + Edge `sync-recipient`
  (recebedores) e `..._card_charges.sql` + Edges `create-card-charge`/`get-payment-config` (cartão); ver
  [`docs/specs/payment-split.md`](docs/specs/payment-split.md).

- **ADR-005 · Permissões por escopo + papéis fixos (server-authoritative).** O controle de acesso
  dentro de uma empresa fala **uma única língua: o escopo** (a tabela `api_scope`, a mesma da Public
  API). "A mesma permissão = o mesmo escopo." São **5 papéis fixos** (`company_role`): **Dono**
  (`owner`, acesso total), **Gerente** (`manager`), **Operação** (`operator`), **Operação com
  valores** (`operator_amounts`, 03/12/2026: Operação + `bookings:amounts`, vê só as diárias da
  reserva, nunca valor pago, plano ou comissão) e **Financeiro** (`finance`), pacotes **seedados**
  em `company_role_scope`, **sem** construtor de regras na UI. Variação de acesso a dinheiro vira
  escopo e papel novo, nunca exceção dentro de um papel existente (a exceção de 24/11/2026, o total
  pago na lista do balcão, foi desfeita por isso). O
  enforcement é **server-authoritative**: cada `operator_*`/`payout_*`/`company_*` de escrita exige o
  escopo via `member_has_scope(company_id, scope)` (hub_admin e dono → todos), e as escritas diretas
  de `location`/`location_parking_type` carregam o escopo na policy de UPDATE. A UI **espelha** com
  `useAuth().hasScope` (rota via `<RequireScope>`, sidebar e ações) — nunca é a única barreira.
  Escopos só-internos (`team:*`, `api-keys:write`, `finance:read`, `payouts:*`) têm
  `api_scope.assignable_to_api_key = false` e **não** podem ir pra uma chave de API; `payouts:write`
  (saque/KYC) é **exclusivo do Dono**. Convite de usuário por e-mail exige `team:write` (Edge
  `invite-company-member`). Ao adicionar uma escrita nova: **dê a ela um escopo** e gateie no servidor.
  **Escopo de plataforma é uma terceira categoria** (`api_scope.is_platform_scope = true`): pertence à
  Movepark, não a empresa nem a parceiro. É o caso do `checkout:link`, da tool que gera link de
  checkout e só é concedido à chave do bot interno. Ele **não** entra em `company_role_scope` (um
  trigger recusa) e **não** conta na invariante "o Dono tem todos", que vale sobre o catálogo de
  empresa (`is_platform_scope = false`). A flag é **ortogonal** a `assignable_to_api_key`: o
  `checkout:link` é atribuível a uma chave (a do bot) e mesmo assim é de plataforma, então
  `assignable_to_api_key` não serve para distinguir as categorias.
  Implementado em `supabase/migrations/20260712000000_company_role_add_values.sql` +
  `20260713000000_permission_scopes.sql` + `20260714000000_regate_operator_rpcs.sql` +
  `20260830000000_api_scope_platform_flag.sql` + `20261211270000`/`20261211270100` (Operação com
  valores); ver
  [`docs/specs/permissions.md`](docs/specs/permissions.md).

- **ADR-006 · Modelo de identidade (auth.users é a fonte única da credencial).** E-mail e telefone
  **verificados** moram no **`auth.users`** (únicos, com `confirmed_at`) — são a credencial de login.
  **`profiles` NÃO guarda `email` nem `phone`** (a coluna `profiles.phone` foi dropada); dados de
  identidade **não** são escritos por formulário nem copiados pra tabela editável. O **contato
  operacional** (o do pedido) mora no **snapshot da `booking`** (`customer_name/email/phone`).
  **Leituras:** contato do **próprio** usuário → via **JWT** (`auth.jwt()`/`session.email`/`session.phone`);
  contato de **terceiros** → snapshot da `booking` (operacional) **ou** RPC security-definer/view sobre
  `auth.users` (contato vivo) — **nunca** cópia editável no `profiles`. Promover um identificador a
  credencial exige **verificação** (OTP/magic-link); merge de contas só sobre identificador
  **recém-verificado** (nunca por igualdade crua — evita sequestro). Se um dia precisar de contato ≠
  credencial (telefone de recado), modele explícito como `profiles.contact_phone`, separado, sem se
  passar por identidade. Épico **E0.10** (identidade unificada: anexar-verificado + merge determinístico
  Google↔WhatsApp); ver [`docs/specs/customer/identity-unification.md`](docs/specs/customer/identity-unification.md).
  - **Telefone do checkout é dica, não credencial (sem exceção ao ADR-006).** No passo 1 do checkout, se a
    conta ainda não tem telefone verificado, o telefone digitado é guardado como **dica de
    pré-preenchimento** em `profiles.preferences.unverified_phone_hint` (RPC `set_phone_hint`, keyed em
    `auth.uid()`; Edge `attach-phone-silent`). **Nunca** vira credencial: não escreve `auth.users.phone`. O
    **pagamento não depende disso** (o pagador vem do **snapshot do booking**, `customer_*`). Promover o
    telefone a credencial de login continua exigindo **verificação** (tela "Meus logins", Edge
    `attach-identifier` com OTP próprio). Histórico: houve um anexo silencioso que promovia o número a
    credencial sem OTP; foi fechado (migration `20260820000000`) porque abria sequestro de conta quando o
    login por OTP de WhatsApp é o caminho principal (ex.: agente de reserva).
  - **O e-mail do checkout segue a mesma regra (16/09/2026).** Quem entrou por WhatsApp não tem
    e-mail na conta e digita um no passo 1; ele vai para o snapshot do booking e para a dica
    `profiles.preferences.unverified_email_hint` (RPC `set_email_hint`, keyed em `auth.uid()`), que
    pré-preenche a compra seguinte. **Nunca** vira credencial nem mescla com a conta que tem esse
    e-mail: isso exige verificação por OTP.

- **ADR-007 · Template de comunicação é canônico no código.** Os templates de e-mail (e de
  qualquer canal futuro) vivem em `supabase/functions/_shared/email.ts`, versionados em git e
  revisados em PR, com layout compartilhado (`shell()`) e teste (`email.test.ts`). **Não criar
  tabela de template no banco** nem "sincronizar template com o banco": template no código E
  editável no banco é drift garantido, e ninguém descobre qual versão foi enviada. O banco guarda
  só **config** (`app_setting`: remetente, inbox, flags) e o log de envios. Trocar o transporte
  (SES vs Resend) é decisão à parte e não mexe nesta regra. Custo aceito: editar copy exige deploy;
  se um dia a edição sem deploy for necessidade real, reabra como Q em vez de improvisar via banco.
  **Campanha de marketing é conteúdo, não template (02/12/2026, decisão do Kallef).** A regra vale
  para o layout, a casca e o HTML de cada bloco, que moram no código (`_shared/email.ts` e
  `_shared/marketing/email-blocos.ts`). O conteúdo de campanha (quais blocos, em que ordem, com que
  texto e imagem) e os modelos reutilizáveis de campanha (`marketing_email_model`) moram no banco,
  como post de blog, e nunca carregam HTML: o montador escapa tudo. E-mail transacional segue só no
  código. Ver [`docs/specs/email-de-campanha-em-blocos.md`](docs/specs/email-de-campanha-em-blocos.md).

- **ADR-008 · O contexto de implementação mora no repo.** Três camadas, um lar cada, e quem
  implementa (dev ou Claude Code) lê **a spec no repo**, não o ClickUp nem `gestao/`. (1) **ClickUp**
  é gestão e gatilho: briefing, restrições travadas inline (bloco 🔒 quando houver ADR) e a linha
  `Spec:` apontando o caminho exato. (2) **`docs/specs/<slug>.md`** é o contexto completo,
  versionado junto do código, com back-ref para o épico e os Q/D. (3) **`gestao/`** é narrativa de
  estratégia e índices, fica fora do repo e **não** é lida na hora de codar. O motivo é prático:
  contexto que só existe fora do repo não chega em execução headless, onde o MCP do ClickUp pode
  nem estar autenticado. Ao promover um épico para execução: crie ou atualize a spec, aponte
  `Spec:` na atividade, embuta as decisões travadas e transforme dúvida aberta em gate explícito,
  para o desconexo aparecer como dependência no board em vez de sumir na prosa.

- **ADR-009 · Promessa de transação renderiza por capacidade, nunca por template.** Nenhum bloco que
  prometa cancelamento, alteração, tarifa, cupom, serviço extra, avaliação ou vaga garantida pode
  renderizar incondicionalmente. Todos leem de `getLocationCapabilities(location)`, cuja fonte
  primária é **`location.checkout_mode`** (E0.14). **Fato da unidade** (endereço, fotos, amenidades,
  shuttle, distância) renderiza sempre, porque descreve o lugar e é verdade independente de onde a
  reserva fecha. **Promessa de transação** só renderiza com capacidade declarada. Asterisco, nota de
  rodapé ou disclaimer que contradiga bloco visível são **proibidos**: se a unidade não entrega, o
  bloco não existe. A oferta vincula o fornecedor (CDC art. 30) e o asterisco não transfere
  responsabilidade, apenas documenta que se sabia da divergência. O tipo `LocationCapabilities` é a
  lista canônica: bloco novo na single obriga a declarar a capacidade, senão não compila, e um teste
  falha se um bloco de promessa renderizar sem consultar capacidade. O mapa bloco a bloco (o que
  fica e o que sai na unidade externa) está em
  [`docs/specs/capacidades-unidade.md`](docs/specs/capacidades-unidade.md); a base
  (`location.checkout_mode`) está em
  [`docs/specs/checkout-externo-por-local.md`](docs/specs/checkout-externo-por-local.md).
  Épico **E0.15**; decidido em Q-019.

- **ADR-010 · Lote não-parceiro não vive na tabela transacional.** Estacionamento que a Movepark
  mapeou e que **não tem contrato** mora em **`prospect_location`**, tabela própria e enxuta ligada a
  `destination`, **nunca** em `company` + `location`. Ela não tem preço **transacional**, tipo de
  vaga, `checkout_mode`, `is_listed`, `take_rate_bps` nem recebedor, e **nenhuma FK de `booking`,
  `review`, `fare` ou `payout_*` aponta para ela**: o estado impossível é impossível por **ausência
  de coluna**, não por trigger. A alternativa (reusar as tabelas com um estágio `prospect` protegido
  por trigger) foi medida e descartada: **52 funções fazem `from public.location` e só 2 filtram
  `is_listed`**, então o trigger protegeria duas colunas e deixaria 50 funções descobertas, além de
  `booking.location_id` seguir podendo apontar para lote sem contrato. Exibição na página de destino
  é controlada por `is_published` (nasce `false`), a procedência da conversão fica em
  `prospect_location.converted_location_id` (para `location` não engordar) e `google_place_id` é
  unique para deduplicar. O registro só entra em `location` pela função de conversão, quando o dono
  reivindica, e converter **não** publica oferta. **A escrita é só de `hub_admin`: não existe papel
  de parceiro nesta tabela**, porque enquanto a ficha é mapeada ninguém de fora edita. O painel
  (`/manager/lotes-mapeados`, E0.17-h) lê e escreve por RPC `SECURITY DEFINER`, e não por PostgREST,
  porque o corte por coluna que esconde o telefone (Q-021) esconde também do admin. Publicar exige
  endereço, por constraint, e ficha convertida é somente leitura. **Regra de crescimento:** campo novo só entra na
  tabela se aparecer na página de destino; se alguém pedir horário, tem que vir nullable (em
  `location`, `is_24h` é `NOT NULL DEFAULT true` e emitir schema a partir dele afirmaria ao Google um
  horário que ninguém verificou). **Preço PESQUISADO é a exceção que a própria regra autoriza, e
  não é preço transacional:** as colunas `researched_*` guardam o valor de terceiro que a Movepark
  conferiu, com `researched_at` e `research_source` obrigatórios por constraint, porque sem eles a
  página afirmaria hoje um número de quando ninguém sabe. Elas existem porque **21 dos 26 destinos
  não tinham tabela de preço nenhuma** (ela só renderiza com unidade vendável) e a página ficava
  muda na consulta com intenção de compra. Nada disso vira `Offer` no JSON-LD, entra em `booking`,
  `fare`, cupom ou payout, nem passa perto do motor de preço, e na tela o grupo é separado do
  parceiro sob "sem reserva online", com a data ao lado do valor (ADR-009). **Desde 10/12/2026
  quem pesquisa e publica esse preço é o robô** (Edge `prospect-price-research`, diária), sem
  aprovação manual: a proposta que passa na validação entra na ficha por
  `price_research_auto_apply` (só `service_role`), com URL, trecho, data, origem
  (`research_source_type`) e o valor anterior guardado para desfazer; a que não passa espera
  revisão de um hub_admin. O robô **não consulta o `robots.txt`** (decisão de produto) e **nunca
  contorna login, captcha, bloqueio por IP ou ban**: recusa de acesso vira `fetch_blocked`. Só
  praça brasileira e só preço em real. Ver
  [`docs/specs/lote-mapeado-vitrine.md`](docs/specs/lote-mapeado-vitrine.md) e
  [`docs/specs/pesquisa-de-preco-concorrente.md`](docs/specs/pesquisa-de-preco-concorrente.md).
  Épico **E0.17**; decidido em Q-022.

- **ADR-011 · Integração com sistema de terceiro vive no Hub, nunca no n8n.** Cancela, pátio,
  valet ou qualquer sistema do parceiro que precise receber a reserva é integrado **dentro do
  Hub**, atrás da interface `AccessProvider` (`supabase/functions/_shared/integrations`,
  `getProvider(key)`), no mesmo espírito da camada de pagamento do ADR-004: provedor novo é
  adaptador novo, sem mexer em reserva, voucher ou fila. O **catálogo de provedores mora no código**
  (ADR-007), e o banco guarda só a **conexão**, que é **por unidade** (`integration_connection`,
  uma por `location` e provedor). O **token vai para o Vault** (`integration_set_secret`), e nenhuma
  leitura devolve o segredo: a tela mostra só o final. Toda entrega passa pela **fila**
  (`integration_delivery`, nascida de trigger em `booking`, nunca de chamada solta) com nova
  tentativa, e **toda chamada fica no rastro** (`integration_attempt`, contato mascarado), visível na
  reserva. Configurar é escopo `integrations:write`, **só do Dono** (e hub_admin); ver é
  `integrations:read`. A integração **nunca derruba a confirmação do pagamento** (erro no trigger vira
  WARNING) e o e-mail de confirmação espera o código do provedor por no máximo 15 minutos. **Nada
  novo nasce no n8n**; o que vive lá migra para este modelo. Implementado em
  `supabase/migrations/20261201150000_integracoes_cloudpark.sql` + Edges `integration-deliver` e
  `integration-test`; ver [`docs/specs/integracoes.md`](docs/specs/integracoes.md).

- **ADR-012 · Toda capacidade da tela nasce também como ferramenta de IA (03/12/2026, decisão do
  Kallef).** O rumo do Hub é centralizar a operação nos agentes de IA. A tela continua, mas tudo que
  ela faz um agente tem que conseguir fazer pela ferramenta do MCP da superfície certa (`/manager`,
  `/marketing`, `/operator`, `/customer`). Toda RPC ou gravação de tabela nova chamada por um
  `api.ts` de `src/features` nasce, **na mesma entrega**, com a tool que faz o mesmo pelas mesmas
  RPCs e travas do servidor (nunca um caminho paralelo), documentada como a ADR-003 manda. O guarda
  [`src/features/ferramentas-de-ia.contract.test.ts`](src/features/ferramentas-de-ia.contract.test.ts)
  reprova capacidade nova sem tool; o que já existia em 03/12/2026 sem tool está na lista
  `SO_NA_TELA` do mesmo arquivo, que **só encolhe** (126 itens naquele dia). Exceção só por decisão
  explícita, com data e motivo na linha. Ação de disparo, dinheiro ou irreversível segue o padrão do
  assistente de marketing: a IA propõe e a pessoa confirma num cartão. Trava que existe para conter a
  própria IA continua fora do alcance dela de propósito (o teto por execução e o remetente do
  marketing só mudam na tela). Ver [`docs/specs/marketing-mcp.md`](docs/specs/marketing-mcp.md).

## Comandos

Sempre via **bun**:

| Comando | Quando usar |
|---|---|
| `bun install` | Instalar dependências (após clonar ou mudar `package.json`). |
| `bun run dev` | Dev server (porta 5173). |
| `bun run typecheck` | `tsc -b --noEmit` — **rode antes de concluir qualquer tarefa.** |
| `bun run lint` | ESLint. |
| `bun run test` | Vitest (unit/componente) — **gate; rode antes de concluir.** |
| `bun run test:watch` | Vitest em watch durante o desenvolvimento. |
| `bun run test:int` | Integração do motor de preço contra o banco vivo (read-only; precisa de `VITE_SUPABASE_*`). |
| `bun run test:db` | pgTAP (`supabase test db`) — `supabase start` primeiro; stack vem do baseline + seed. Ver `supabase/tests/README.md`. |
| `bun run build` | `tsc -b && vite-react-ssg build` (gera SSG; puxa rotas dinâmicas do Supabase). |
| `bun run gen:types` | Regenera `src/types/database.ts` do Supabase linkado. **Rode após toda migration.** |
| `bun run deploy` | Build + `wrangler deploy`. |

## Git — trabalhe SEMPRE na `main`

**Regra do projeto:** todo o trabalho é feito **direto na `main`**. **Não** crie feature branches.
Commit e `git push origin main` na própria `main` (isto sobrepõe qualquer hábito de "branch first").

- Antes de concluir uma tarefa de código: `commit` + `push` na `main`.
- Se por qualquer motivo aparecer uma branch fora da `main` (local ou remota), **mescle na `main` e apague** a branch — não deixe branches paralelas acumulando.
- Mensagens de commit: `tipo(escopo): descrição` (pt-BR ou en), curtas e por mudança lógica.

### Verificação de arquivos não rastreados — OBRIGATÓRIA

**Antes de qualquer `commit` ou `push`, rode `git status` e resolva TODO arquivo `Untracked`.**

Arquivos não rastreados (imagens, fontes, JSONs estáticos, PDFs, ícones, arquivos de seed, etc.) que são referenciados pelo código **devem ser commitados no mesmo PR/commit** que o código que os usa. Nunca versione código que depende de assets sem antes versionar os próprios assets.

Regras práticas:
- `public/images/`, `public/fonts/`, `public/icons/` e similares → adicione ao git se estiverem em uso.
- `.DS_Store`, `*.local`, `dist/`, `node_modules/` → confirme que estão no `.gitignore` e **não** os adicione.
- Se um arquivo untracked não deve ir ao repo (ex: segredo, binário grande), adicione ao `.gitignore` explicitamente e documente o motivo.
- **Nunca** conclua uma tarefa deixando `Untracked files` que o código referencia.

### Segurança — guardas antes do commit (E0.6)

Modelo em 3 camadas — **local leve, CI pesado** (não travar entrega):

1. **Chão duro (roda em TODO commit, qualquer ferramenta, até sem IA):** hook `pre-commit` via
   **lefthook** roda `secretlint` nos arquivos staged. É rápido (segundos) e só barra **segredo
   vazando**. Instala sozinho no `bun install` (script `prepare`). Se aparecer um achado, é segredo
   de verdade → remova/rotacione; a **anon key** do Supabase é pública por design (não é segredo).
2. **Convenção da IA (você, Claude — vale terminal, extensão de IDE e Desktop):** ao mexer em
   **migration, RLS, policy, função `SECURITY DEFINER`, Edge Function ou dependências**, antes de
   concluir a tarefa: (a) rode `/security-review` (revisão de segurança do diff da branch) e
   (b) rode os **advisors do Supabase** (`get_advisors` type `security`, projeto `mgaigbezdalbyuqiofcf`)
   e trate qualquer **regressão** (RLS que caiu, mutação nova exposta a `anon`). Não é opcional
   quando o diff toca esses pontos.
3. **Backstop (CI):** `.github/workflows/security-scan.yml` roda semanal + em PR de deps
   (`bun audit`, `gitleaks` no histórico, advisors do Supabase). É a rede de segurança — o pesado
   mora aqui, não no commit local.

Detalhe operacional e triagem dos achados: `../gestao/E0.6-guardas-nativas.md`.

## Testes

**Todo código novo ou modificado precisa de teste automatizado.** Pirâmide:

| Camada | Runner | Onde | Comando |
|---|---|---|---|
| Unitário / lógica pura | Vitest (happy-dom) | `src/**/*.test.ts(x)` co-localizado | `bun run test` |
| Componente / form / gating de role | Vitest + Testing Library + MSW | `src/**/*.test.tsx` | `bun run test` |
| Banco / regra (pricing, RPC, RLS, capacidade) | pgTAP | `supabase/tests/*.test.sql` | `bun run test:db` |
| Integração de preço (banco vivo) | Vitest | `test/pricing/*.int.test.ts` | `bun run test:int` |
| Edge Function | `deno test` | `supabase/functions/**/index.test.ts` | `bun run test:edge` |

**Regras:**
- **Lógica pura** (format, cálculo, slug, máquinas de estado) → teste unitário Vitest. Se a lógica estiver dentro de um componente, extraia para um `*.logic.ts` testável (ex: `Step4Pricing.logic.ts`).
- **Função SQL / RPC / mudança de RLS** → teste pgTAP em `supabase/tests/`. O motor de preço tem casos golden em `docs/simulacao-precos.md` (verdade vs. produção) — qualquer mudança em pricing roda contra eles (`test:int` no banco vivo + `pricing.test.sql` no pgTAP). **Nunca** gere o esperado a partir de um snapshot da função (cravaria bug como esperado).
- **Componente com form ou gating de role** → Testing Library; chamadas a Edge Function/Supabase mockadas via MSW (`src/test/msw/`).
- **Edge Function** → teste de branch (validação/honeypot/erros) com `deno test`; e-mail/SMTP é mockável.
- **Bug corrigido entra com um teste de regressão** (que falha sem o fix).
- `bun run test` é o **gate** — precisa estar verde antes de concluir e roda no CI a cada PR (`.github/workflows/ci.yml`, job `quality`: typecheck + lint + test).

Mocks: `import.meta.env` é stubado em `src/test/setup.ts`; o client Supabase já degrada via `hasSupabaseEnv`. Para pgTAP local: `supabase start` + `bun run test:db` (o stack é construído do baseline `supabase/migrations/2026010100*_baseline_from_live.sql` + `supabase/seed.sql`). O repo foi rebaselineado do banco vivo — ver `supabase/tests/README.md`.

### Usuários de teste (fixos, já existem no banco)

Use sempre estes. Não crie usuário novo para testar, e não apague nenhum deles.

| Papel | E-mail | Para quê |
|---|---|---|
| Parceiro em onboarding | `peu+mercy@fera.ag` | Onboarding do parceiro, do lead até o contrato. Empresa fictícia **Mercy** |
| Cliente | `peu+teste1@fera.ag` | Reservas: busca, checkout, conta do cliente |
| Super admin | `developer@fera.ag` | Painel de gestão geral (`/manager`), papel `hub_admin` |

**Ciclo de vida do parceiro:** `peu+mercy@fera.ag` começa como lead público. Quando é aprovado e conclui o cadastro, ele **vira o operador da unidade que cadastrou**. Ou seja, o mesmo usuário atravessa onboarding e depois responde como `company_operator` daquela unidade. Um roteiro que testa `/operator` depende de o onboarding ter chegado até esse ponto, ou de o vínculo em `profile_company` ser semeado.

A suíte E2E automatiza isso em `e2e/playwright/support/db.ts` (`seedFixtureCompany`) e documenta a armadilha: a limpeza da fixture apaga a company, e o vínculo cai por cascata. Ver `e2e/playwright/README.md`.

### Escrever ou revisar roteiro de teste

Use a skill **`roteiro-de-testes`**. Ela existe porque um roteiro escrito à mão envelhece: na revisão de jul/2026, **8 dos 17 casos do roteiro E1.3 descreviam um baseline que já não existia**, e o time perdeu tempo procurando o que já estava pronto. A skill fixa o método que evita isso, principalmente a regra de **verificar o histórico do git da área antes de declarar qualquer caso como pendente**.

## Estrutura

```
src/
├── auth/          AuthProvider, RequireRole, context, hooks de escopo
├── components/
│   ├── ui/        primitivos shadcn (NÃO editar à toa; é a base)
│   └── shared/    composições do app (AppShells, Sidebar, Topbar, KpiCard…)
├── features/      módulos por domínio — cada um tem seu api.ts + componentes
├── lib/           supabase client, query-client, format, utils, qr, jsonld
├── routes/        páginas finas; manager/ e operator/ por área
├── types/         database.ts (GERADO — não editar) + domain.ts (curado)
├── routes.tsx     árvore de rotas (RouteRecord[] do vite-react-ssg)
├── main.tsx       entrypoint ViteReactSSG
└── worker.ts      Cloudflare Worker (content negotiation)

supabase/
├── migrations/    SQL versionado (timestamp_descricao.sql)
└── functions/     Edge Functions Deno (create-booking, search, get-faq, …)

docs/
├── specs/         FONTE DE VERDADE técnica — leia o spec antes de mexer na regra
└── design-system/ handoff do design (tokens, UI kit, previews)
```

## Convenções de código

**Formatação (Prettier — `.prettierrc`):** ponto-e-vírgula sim, aspas duplas, `trailingComma: all`, `printWidth: 100`, 2 espaços. `prettier-plugin-tailwindcss` ordena as classes — não reordene à mão.

**TypeScript:** `strict` ligado, além de `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`. Parâmetro intencionalmente não usado → prefixe com `_`.

**Imports:** sempre use o alias `@/` para `src/` (ex: `@/lib/supabase`, `@/types/domain`). Não use caminhos relativos longos (`../../..`).

**Tipos de domínio:** nunca importe nada de `@/types/database` diretamente nos componentes — ele é gerado. Derive tipos curados em `@/types/domain.ts` (`Tables<"booking">`, `Enums<"booking_status">`, tipos `…WithRelations`) e importe de lá. `database.ts` está no ignore do ESLint e do gen.

**Idioma:** UI, comentários e mensagens são em **português** (pt-BR). Nomes de símbolos/identificadores em inglês. Siga o que já existe no arquivo vizinho. Sem travessão "—" (ver "Escrita de conteúdo e copy" abaixo).

### Padrão de feature (`src/features/<dominio>/`)

Cada domínio concentra acesso a dados num `api.ts` que exporta **hooks do TanStack Query**, não chamadas soltas. Padrão observado (siga-o):

```ts
// 1. query keys hierárquicas e tipadas
export const bookingsKeys = {
  all: ["bookings"] as const,
  list: (f: BookingFilters) => [...bookingsKeys.all, "list", f] as const,
  detail: (id: string) => [...bookingsKeys.all, "detail", id] as const,
};

// 2. fetchers privados que falham alto: if (error) throw error
async function fetchBookings(f: BookingFilters) { /* ... supabase ... */ }

// 3. hooks públicos useXxx() / useUpdateXxx()
export function useBookings(f) { return useQuery({ queryKey: bookingsKeys.list(f), queryFn: () => fetchBookings(f) }); }

// 4. mutations invalidam pela key raiz no onSuccess
onSuccess: () => qc.invalidateQueries({ queryKey: bookingsKeys.all })
```

- Sempre `if (error) throw error;` após uma chamada Supabase — deixe o React Query tratar.
- Selects de relação centralizados numa const `baseSelect`.
- Soft delete é a regra: filtre `.is("deleted_at", null)`.
- Defaults globais de query em `src/lib/query-client.ts` (`staleTime: 30s`, sem refetch on focus, `retry: 1`).

### Auth, roles e escopo

- Cliente Supabase único e SSR-safe em `src/lib/supabase.ts` (`persistSession` desligado no server).
- Sessão carregada uma vez em `AuthProvider` (query key `["auth-session"]`) e exposta via `useAuth()`.
- Proteja rotas com `<RequireRole roles={[...]} />` na árvore de `routes.tsx`, nunca com checagem ad-hoc dentro da página.
- **Impersonation:** `hub_admin` pode "entrar" como `company_operator` de uma `company`. Use **`effectiveRole`** e **`effectiveCompanyIds`** do `useAuth()` para qualquer lógica/escopo de dados — não use `session.role` cru.
- Auth é **passwordless para todos os papéis** (consumidor, manager e operator): a tela única `/login` (`src/routes/login.tsx`) oferece e-mail OTP, WhatsApp OTP e Google. `/entrar` e `/signup` são rotas legadas que redirecionam pra `/login`. **Não há login por senha** (sem `signInWithPassword`); o password grant do Supabase Auth deve ficar **desligado**. O WhatsApp OTP passa pela Edge Function `send-whatsapp-otp` (Send SMS Hook).
  - **Como isso é garantido (desde 15/10/2026, depois do ataque de 14/10):** o GoTrue não tem chave que desligue só a senha, então (1) a confirmação de e-mail fica **ligada** (`mailer_autoconfirm = false`; ligada, o `/auth/v1/signup` com senha criava conta confirmada com o e-mail de qualquer pessoa) e (2) o gatilho `block_new_password` em `auth.users` grava senha vazia em toda conta nova e toda troca de senha, o que fecha o pré-sequestro de conta. Senhas antigas foram preservadas por decisão. **Não remova o gatilho nem religue a autoconfirmação.** O login por código do MCP tem freio por identificador (`otp_verify_allowed`). Ver [`docs/specs/mcp.md`](docs/specs/mcp.md).

### Rotas

- Adicione páginas em `src/routes.tsx`, agrupando por shell e por `RequireRole`. Páginas em `src/routes/` devem ser finas — a lógica vai para `features/`.
- Páginas de listing usam SSG: `loader` + `getStaticPaths`/`getStaticPaths` puxando de `location_parking_type` ativo. Ao mexer nessas rotas, lembre que elas são pré-renderizadas no build.

### Banco de dados e migrations

- Toda mudança de schema é uma **migration nova** em `supabase/migrations/` (`AAAAMMDDHHMMSS_descricao.sql`). Nunca edite migration já aplicada.
- **O carimbo é único, e o `HHMMSS` é o que garante isso.** O hábito de escrever `AAAAMMDD000000` faz a segunda migration do mesmo dia colidir com a primeira, e aí o `supabase db reset` aborta por PK duplicada e **deixa de aplicar tudo dali pra frente**, mascarando falhas: o job `db` do CI morre antes de rodar um pgTAP sequer. Aconteceu quatro vezes até 11/08/2026 (as quatro corrigidas renumerando para `HHMMSS` real). Antes de criar o arquivo, cheque com `ls supabase/migrations/ | sed 's/_.*//' | sort | uniq -d`, que é o mesmo comando do guarda no CI.
- Convenções SQL do schema: nomes de tabela no **singular** (`booking`, `company`), `id uuid default gen_random_uuid()`, `created_at`/`updated_at`/`deleted_at`, trigger `set_updated_at`, enums em `lower_snake`.
- Após aplicar migration, **rode `bun run gen:types`** e comite o `database.ts` atualizado.
- Catálogo de migrations e specs em `docs/specs/README.md` e `docs/specs/database-schema.md`. Mantenha a tabela de migrations e o status dos specs atualizados ao adicionar.
- Aplique migrations via Supabase CLI ou MCP (`mcp__claude_ai_Supabase__apply_migration`). Antes de mexer no schema, `list_tables`; ao debugar, comece por `get_logs` / `get_advisors`.

> **Quem roda migration/deploy do Supabase é o Claude — não o usuário.** Ao terminar uma tarefa que mexe em schema ou Edge Functions, **eu** aplico a migration no projeto linkado (`mgaigbezdalbyuqiofcf`) e faço o deploy das Edges, sem deixar como "passo pendente" para o usuário. Migration: `mcp__*_Supabase__apply_migration` (não-interativo) ou `supabase db push` (linkado, **sem** `--project-ref`). Depois: `bun run gen:types` + commit do `database.ts`. Edges: `supabase functions deploy <nome>` (a CLI empacota o `_shared`); webhooks/funções públicas com `--no-verify-jwt`. O deploy do front é separado (Cloudflare Workers, disparado pelo push na `main`). Se algum passo for bloqueado, aí sim peço autorização.

### Edge Functions (`supabase/functions/`)

Deno + imports remotos. Cada função abre com um bloco de comentário documentando rota, payload e comportamento — **mantenha esse cabeçalho**. Funções-chave: `create-booking` (wrapper sobre a SQL `create_booking_atomic`), `search` (preço+distância+amenidades), `get-faq` (auto+location+global), `mock-payment` (pagamento mockado do MVP), `send-whatsapp-otp`.

## Escrita de conteúdo e copy (regra de marca)

Vale para **tudo que o projeto publica ou mostra**: copy de UI, landing pages, e-mails, microcopy, mensagens de estado, docs e mensagens de commit.

- **Proibido o travessão "—" (em dash) e o traço "–" (en dash) em qualquer texto do projeto.** O travessão é marca típica de texto gerado por IA e não combina com a voz da Movepark. **Nunca** use. No lugar dele, reescreva a frase: ponto, vírgula, dois-pontos ou parênteses resolvem quase sempre. Se precisar mesmo de um separador visual curto, use hífen com espaços (" - "). A regra cobre copy, comentários de código, docs e commits. O hífen simples "-" em palavras compostas, ranges e slugs continua normal (não é travessão). Ao concluir qualquer tarefa que escreva texto, faça uma passada final procurando "—" e "–" e elimine.
- **Toda copy nova ou reescrita passa pela skill `copy-lp-queiroz`.** É a fonte de uniformidade da voz do projeto: mesmo padrão de headline, benefício acima de feature, quebra de objeção e prova. Ao criar ou ajustar texto de página, use a skill, mesmo para blocos curtos (aplique o método e o tom dela). O tom default da marca (Nubank-like: direto, humano, anti-guru, sem superlativo vazio) manda; a skill operacionaliza esse tom. Ver `PRODUCT.md` (Brand Personality) e `DESIGN.md`.

## Specs — leia antes de implementar regra de negócio

`docs/specs/` é a fonte de verdade. **Ao mudar uma regra, atualize a spec no mesmo PR.**

| Spec | Para tarefas de… |
|---|---|
| `domain-model.md` | glossário, mapeamento legado→Hub, hierarquia de entidades |
| `database-schema.md` | schema, RLS, decisões de modelagem, índice de migrations |
| `pricing-engine.md` | motor de preço (`pricing_rule`/tier/bracket), estratégias |
| `capacity-rules.md` | disponibilidade por data e checagem de capacidade |
| `booking-flow.md` | state machine da reserva, checkout, expiração, cancelamento |
| `coupon-rules.md` | validação de cupom e desconto |
| `voucher-qrcode.md` | voucher PDF e check-in por QR |
| `manager-panel.md` / `operator-panel.md` | escopo de cada painel |
| `destinations.md` | destinos (aeroportos): catálogo de busca, páginas SEO `/destinos/<slug>`, CRUD no Manager, RLS |
| `design-tokens.md` + `docs/design-system/` | cores, tipografia, espaçamento, UI kit |
| `rotina-mensal-frescor.md` + `espelhamento-preco-wl.md` | parceiro mudou a tabela de preço; valores vencidos em FAQ, blog e traduções; histórico das rodadas |

**Parceiro mudou a tabela de preço → use a skill `frescor-de-preco`.** Ela fixa o método que as quatro rodadas de 2026 descobriram na marra: decidir se a unidade é espelhada do white-label ou nativa, confirmar que o Hub já tem a tabela nova (`destination_price_freshness`, `mirror_sampled_at`, `before`/`after` de `pricing_mirror_run`), varrer todo campo publicado pelos valores antigos e seus múltiplos de 1 a 31 diárias, reescrever com cifra que sai **só** do `simulate_price`, gravar por migration com troca do campo inteiro e trava de md5 (modelo `20261203120000_frescor_garageinn_flat_novembro.sql`), trocar o bloco "em números" por `bun run lint:bloco-fato -- --print <PRAÇA>`, conferir carimbo e `site_rebuild_health()`, e registrar a rodada na spec. Vale também para a rotina mensal.

## Pendências conhecidas (ver `docs/specs/README.md`)

- Seed de capacidade real em `location_parking_type.capacity` (hoje placeholder 0).
- Decisão sobre modelo de staff/backoffice (necessário para RLS de escrita).
- Preço dinâmico por janela/dia/feriado é **v2**, fora do MVP.
- Guest checkout é v2 — `create-booking` exige JWT hoje.

## Checklist antes de concluir

1. `bun run typecheck` limpo.
2. `bun run lint` limpo.
3. **`bun run test` verde** — e há teste novo/atualizado cobrindo o que você mudou (regra de negócio → pgTAP/`test:int`; lógica pura/UI → Vitest; bug → teste de regressão).
4. **`git status` limpo** — nenhum `Untracked file` que o código referencia (imagens, fontes, JSONs estáticos, seeds). Se existir, commite junto ou adicione ao `.gitignore` com justificativa.
5. Mudou schema? → migration nova + `bun run gen:types` + spec atualizada.
6. Mudou regra de negócio? → spec correspondente em `docs/specs/` atualizada no mesmo PR.
7. Tipos vindos de `@/types/domain`, imports via `@/`, soft-delete respeitado.

## Design Context

Contexto estratégico e visual do projeto vive em dois arquivos na raiz:

- **[PRODUCT.md](PRODUCT.md)** — Registro (`brand`), usuários, propósito, personalidade da marca e anti-referências. Leia antes de tomar decisões de UX ou copy.
- **[DESIGN.md](DESIGN.md)** — Sistema visual completo: tokens de cor, tipografia, elevação, componentes e guardrails. DESIGN.md é normativo — segue-o em decisões visuais.

**Princípios de design (resumo para agentes):**
1. Clareza sem instrução — ação óbvia pela hierarquia, não por texto explicativo.
2. Confiança antes do clique — sinais de confiança chegam antes do CTA.
3. Personalidade no detalhe — marca vive no micro-copy, não em decoração.
4. Mobile-first, aeroporto-first — um polegar, 4G, luz de sol.
5. Uma marca, três superfícies — consumer/operator/admin no mesmo sistema de design.

**Quebra de linha: nunca deixe uma palavra sozinha na última linha.** Viúva é erro de diagramação, e neste projeto ela vinha de teto arbitrário: um `max-w-[26ch]` no h1 largava "minutos" sozinho na `/como-funciona`, e cada página tinha o seu número. Título usa **`text-balance`**, texto corrido usa **`text-pretty`**, e quem decide onde quebrar é o navegador. **Teto em `ch` é proibido em heading** (em parágrafo continua sendo medida de leitura: 56ch no lead, 68ch no corpo). Só é aceitável sobrar palavra curta quando o texto encheu a largura real disponível. O guard `src/components/shared/quebra-de-linha.contract.test.ts` roda no CI; a regra completa está na skill `harmonizar-paginas`.

Para iterar visualmente no browser: `/impeccable live` (precisa de `bun run dev`). Para critique, audit ou polish de uma rota: `/impeccable <comando> <caminho>`.
