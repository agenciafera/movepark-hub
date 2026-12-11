# Módulo de Prospecção B2B

Este documento explica como usar e testar o módulo de prospecção B2B no Movepark Hub.

## O que foi implementado

✅ Tabela `business_prospect` para leads de prospecção
✅ Tabela `business_prospect_note` para apontamentos do time comercial
✅ Enum `prospect_status` com 7 etapas (novo, primeiro_contato, reuniao, proposta_enviada, em_negociacao, ganho, perdido), que são as colunas do kanban
✅ 5 RPCs `SECURITY DEFINER` para gerenciar leads e notas
✅ Integração no módulo Parceiros (`/manager/partners`) como aba "Prospecção"
✅ Drawer de detalhamento com todos os campos e apontamentos
✅ Escopos `prospects:read` e `prospects:write` (Manager e Owner)
✅ Script de importação idempotente do CSV (agora dentro do repositório)
✅ Testes pgTAP cobrindo constraints, RLS e escopos
✅ Spec completa em `docs/specs/prospeccao-b2b.md`

## Como testar localmente

### 1. Aplicar as migrations

**Se você tem acesso ao Supabase local (`supabase start`):**

```bash
supabase db reset
```

Isso aplica todas as migrations incluindo as duas novas (`20261211630000_business_prospects.sql` e `20261211631000_business_prospects_rpcs.sql`).

**Se você não tem Supabase local**, as migrations precisam ser aplicadas em staging/produção por alguém com acesso.

### 2. Gerar os tipos

```bash
bun run gen:types
```

Isso atualiza `src/types/database.ts` com os novos tipos (`business_prospect`, `business_prospect_note`, `prospect_status`).

### 3. Instalar dependências

```bash
bun install
```

O script de importação não tem dependências externas (usa apenas Node.js nativo).

### 4. Importar os 13 leads do GRU

Primeiro valide o CSV (não precisa de variável de ambiente nem de banco):

```bash
bun scripts/import-gru-leads.ts --dry-run
```

A RPC `manager_business_prospect_import_csv` exige `is_hub_admin()`, que lê `auth.uid()`. Com a
`SUPABASE_SERVICE_ROLE_KEY` não há usuário, então a RPC recusa com "Acesso negado". O caminho que
funciona é gerar a carga e chamar a RPC como um `hub_admin`:

```bash
bun scripts/import-gru-leads.ts --json > leads.json
```

Depois, no SQL do projeto, numa transação, com o `sub` de um usuário `hub_admin`:

```sql
select set_config('request.jwt.claims', '{"sub":"<uuid do hub_admin>","role":"authenticated"}', true);
select public.manager_business_prospect_import_csv('<conteúdo de leads.json>'::jsonb);
```

O retorno traz `created`, `updated` e `skipped`.

**Rodadas futuras** do mesmo comando atualizam os leads existentes em vez de duplicar (idempotente por CNPJ).

### 5. Acessar a página

1. Faça login com uma conta `hub_admin` (ex: `developer@fera.ag`)
2. Vá para **Manager > Parceiros** (`/manager/partners`)
3. Clique na aba **"Prospecção"**
4. Você deve ver os 13 leads do GRU
5. Clique em qualquer lead para abrir o drawer de detalhamento
6. Teste adicionar um apontamento

### 6. Rodar os testes

```bash
# Testes pgTAP (precisa de supabase local rodando)
bun run test:db

# Typecheck
bun run typecheck

# Lint
bun run lint
```

## Como usar o módulo

### Listar leads com filtros

```typescript
import { useBusinessProspects } from "@/features/business-prospects/api";

function MeuComponente() {
  const { data, isLoading } = useBusinessProspects({
    status: "novo",
    aeroporto: "GRU",
  });

  return <div>{/* renderizar leads */}</div>;
}
```

### Buscar detalhes de um lead

```typescript
import { useBusinessProspectDetail } from "@/features/business-prospects/api";

function DetalheDoLead({ prospectId }: { prospectId: string }) {
  const { data, isLoading } = useBusinessProspectDetail(prospectId);

  if (isLoading) return <div>Carregando...</div>;

  return (
    <div>
      <h1>{data?.prospect.nome_fantasia}</h1>
      <p>{data?.prospect.mensagem_sugerida}</p>

      <h2>Apontamentos ({data?.notes.length})</h2>
      {data?.notes.map((note) => (
        <div key={note.id}>
          <strong>{note.author.full_name}</strong>: {note.content}
        </div>
      ))}
    </div>
  );
}
```

### Adicionar apontamento

```typescript
import { useAddProspectNote } from "@/features/business-prospects/api";

function AdicionarNota({ prospectId }: { prospectId: string }) {
  const addNote = useAddProspectNote();
  const [content, setContent] = React.useState("");

  async function handleSubmit() {
    await addNote.mutateAsync({ prospectId, content });
    setContent("");
  }

  return (
    <div>
      <textarea value={content} onChange={(e) => setContent(e.target.value)} />
      <button onClick={handleSubmit}>Adicionar apontamento</button>
    </div>
  );
}
```

## Estrutura de arquivos

```
├── supabase/migrations/
│   ├── 20261211630000_business_prospects.sql      # Tabelas, enum, RLS
│   └── 20261211631000_business_prospects_rpcs.sql # RPCs
├── supabase/tests/
│   └── business_prospects.test.sql                # Testes pgTAP
├── scripts/
│   └── import-gru-leads.ts                        # Script de importação
├── src/features/business-prospects/
│   ├── api.ts                                     # Hooks do TanStack Query
│   ├── prospectStatusLabels.ts                    # Labels e cores de status
│   └── ProspectDrawer.tsx                         # Drawer de detalhamento
├── src/routes/manager/
│   └── partners.tsx                               # Página com tabs (Solicitações + Prospecção)
├── scripts/data/
│   └── gru_leads_b2b.csv                          # CSV dos 13 leads (versionado)
├── docs/specs/
│   └── prospeccao-b2b.md                          # Especificação completa
└── PROSPECCAO.md                                  # Este arquivo
```

## Status dos 13 leads importados

Todos os 13 leads do CSV `gru_leads_b2b_export_c137.csv` incluem:

- Nome fantasia e razão social
- CNPJ único (usado para deduplicação)
- Aeroporto (todos "GRU")
- Endereço e validação com CNPJ
- Contatos (WhatsApp, telefone, e-mail quando disponíveis)
- Sócio administrador (nome público do QSA)
- Mensagem de abordagem personalizada
- Fontes de onde os dados foram coletados
- Observações sobre divergências ou particularidades

Todos começam com status `novo`.

## Próximas melhorias

Sugestões de melhorias futuras (fora do escopo atual):

- [ ] Upload de CSV pela interface do Manager
- [ ] Relatório de conversão (taxa de ganhos por aeroporto)
- [ ] Integração com CRM externo (se houver)
- [ ] Notificações de follow-up (lembrar de retomar contato)
- [ ] Histórico de mudanças de status

## Restrições

⚠️ **Não aplique em produção sem autorização**

As migrations foram criadas mas **não foram aplicadas** no banco de produção (`Movepark HUB`). Elas devem ser aplicadas primeiro em staging para validação.

⚠️ **Dados sensíveis**

Embora os nomes de sócios sejam de cadastro público (QSA da Receita), os dados completos de prospecção são para uso **exclusivamente interno** e nunca devem ser expostos publicamente.

## Suporte

Se encontrar problemas:

1. Verifique se as migrations foram aplicadas (`\dt business_prospect*` no psql)
2. Verifique se os tipos foram gerados (`src/types/database.ts` tem `BusinessProspect`)
3. Verifique se o usuário tem papel `hub_admin` ou `manager`
4. Verifique os logs do Supabase

Para dúvidas, contate @peu no time.
