# Prospecção B2B

> **Área:** Manager > Parceiros > aba Prospecção (`/manager/partners`)
> **Status:** implementado em 09/12/2026
> **Tabelas:** `business_prospect`, `business_prospect_note`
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
| `status` | `prospect_status` | Status comercial: novo, contatado, em_negociacao, ganho, perdido |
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

## Status comercial

Enum `prospect_status`:

- **`novo`**: lead ainda não contatado
- **`contatado`**: primeira abordagem feita
- **`em_negociacao`**: negociando proposta
- **`ganho`**: virou parceiro (convertido em `company`)
- **`perdido`**: recusou ou não deu sequência

## Importação do CSV

Script `scripts/import-gru-leads.ts` importa leads de um CSV com as colunas do arquivo `gru_leads_b2b_export_c137.csv`.

```bash
bun scripts/import-gru-leads.ts --dry-run   # valida o CSV, sem banco
bun scripts/import-gru-leads.ts --json      # imprime a carga da RPC
```

A RPC `manager_business_prospect_import_csv` é **idempotente por CNPJ**: atualiza se já existe, cria se não existe. Ela exige `is_hub_admin()`, que lê `auth.uid()`, então **recusa a service role**: quem importa é um `hub_admin` (passo a passo em `PROSPECCAO.md`).

### Rodadas futuras

Novas planilhas de prospecção podem ser importadas pela mesma RPC ou pelo painel (funcionalidade a ser adicionada). A idempotência garante que rodadas semanais não duplicam leads.

## Interface

### Manager > Parceiros > aba "Prospecção"

A área de prospecção está integrada como uma aba dentro de `/manager/partners`, ao lado da aba "Solicitações" (cadastros vindos do formulário de parceiros).

**Aba "Prospecção"** - Lista de leads com:
- Filtros: status comercial, aeroporto
- Colunas: empresa, CNPJ, aeroporto, contato, status, quantidade de apontamentos, data de criação
- Clique na linha abre o drawer de detalhamento
- Botão **Novo lead** abre o mesmo formulário da edição, vazio, para cadastrar lead que chegou fora da planilha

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

O botão **Editar** troca a leitura pelo formulário (`ProspectForm`), com todos os campos acima mais o status comercial e o destino no site. Regras do formulário (`prospectForm.logic.ts`):

- **Obrigatórios:** nome fantasia, CNPJ com dígito verificador válido e sigla do aeroporto. O CNPJ é gravado sempre formatado (`00.000.000/0000-00`) e a sigla em maiúscula, como a importação grava, porque a unicidade é do texto do CNPJ.
- **Payload completo:** `manager_business_prospect_save` grava `p_data->>'campo'` direto na maioria das colunas, então campo omitido no update vira null. O formulário manda sempre todos os campos; texto vazio vira null.
- **Booleanos de três estados** (Não informado, Sim, Não), porque a planilha tem campo sem resposta.
- **O que não se apaga por aqui:** `destination_id` e `data_abertura` usam coalesce na RPC. Por isso a opção "Sem destino" só aparece enquanto o lead não tem destino.
- **Erros legíveis:** CNPJ repetido (`23505`) vira "Já existe um lead com esse CNPJ"; o formulário continua aberto com o que foi digitado.
- Conversão (`converted_company_id`, `converted_at`) e `prospect_location_id` não passam pelo formulário.

## Controle de acesso (ADR-005)

**Escopos:**
- `prospects:read`: listar e ver detalhes de leads
- `prospects:write`: criar, editar leads e adicionar apontamentos

**Papéis:** nenhum. Os dois são **escopo de plataforma** (`api_scope.is_platform_scope = true`,
migration `20261211670000_prospects_escopo_de_plataforma.sql`), porque prospecção é trabalho da
equipe Movepark e o lead é um estacionamento que ainda vai ser abordado. Nenhum papel de empresa
(`owner`, `manager`, `operator`, `operator_amounts`, `finance`) os recebe, e o trigger
`company_role_scope_no_platform` recusa a concessão. Também não vão para chave de API
(`assignable_to_api_key = false`). Até 11/12/2026 eles nasceram concedidos ao Dono e ao Gerente
de toda empresa parceira; ninguém de empresa chegava a ler lead, porque RPC e RLS já exigiam
`is_hub_admin()`, mas o catálogo dizia o contrário e uma tela futura que confiasse em
`member_has_scope` abriria a base.

**RLS:** todas as tabelas têm uma única policy `_admin_all` que exige `is_hub_admin()`. Não existe papel de parceiro aqui: são leads da Movepark, não submissão de terceiro.

**RPCs:** todas são `SECURITY DEFINER` e checam `is_hub_admin()` na entrada.

## Ligação com outras áreas

### `prospect_location` (vitrine)

Um lead pode estar ligado a um lote mapeado na vitrine via `prospect_location_id`. Isso permite:
- Cruzar presença no site com negociação comercial
- Ver se o lead já foi mapeado antes (`ja_mapeado_antes`)

### `company` (conversão)

Quando o lead vira parceiro, o `converted_company_id` é preenchido com a `company` criada, e o `converted_at` é carimbado.

**A conversão não é automática:** o time comercial marca o lead como "ganho" e preenche o campo quando a empresa entrar no onboarding. A criação da `company` continua sendo feita pela rota `/seja-parceiro` ou pelo Manager.

## Próximos passos

1. **Importação por arquivo na tela**: permitir upload de CSV direto no Manager
2. **Relatório de conversão**: quantos leads viraram parceiros, por aeroporto e status
3. **Integração com CRM externo** (se houver)

## Referências

- **ADR-005**: Permissões por escopo + papéis fixos
- **Migration base**: `20261211630000_business_prospects.sql`
- **Migration RPCs**: `20261211631000_business_prospects_rpcs.sql`
- **No Movepark HUB desde 10/12/2026**: as duas migrations aplicadas e os 13 leads do GRU importados pela RPC, chamada como `hub_admin` (`created_by` = `developer@fera.ag`). A segunda rodada deu 0 criados e 13 atualizados, então a contagem segue 13. Os leads entraram sem `destination_id`: a importação não liga `aeroporto` ao destino.
- **Teste**: `supabase/tests/business_prospects.test.sql`
