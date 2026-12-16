# Database Schema — Movepark Hub

## Stack

- **Banco:** PostgreSQL via Supabase
- **Auth:** Supabase Auth (`auth.users`)
- **RLS:** habilitado em todas as tabelas públicas
- **Convenção:** nomes de tabelas e colunas em inglês (snake_case)

---

## Migrations

> **Rebaseline (2026-06-03):** o histórico de migrations foi consolidado num único
> **baseline** gerado do banco vivo — `supabase/migrations/20260101000000_baseline_from_live.sql`
> (schema completo) + `supabase/seed.sql` (catálogo/pricing, sem dados de cliente). O
> histórico anterior estava divergente (várias migrations aplicadas direto via MCP/dashboard,
> nunca commitadas, e timestamps fora de sincronia). Os arquivos antigos seguem no histórico
> do git. Daqui pra frente, mudanças de schema são novas migrations em `supabase/migrations/`
> a partir do baseline.

---

## Tabelas atuais

### Tenancy & Catálogo

```
company
├── id, name, slug (unique), legal_name, tax_id
├── status: entity_status (active/inactive/suspended)
└── created_at, updated_at, deleted_at

location
├── id, company_id → company
├── name, slug (unique per company), address, latitude, longitude, timezone
├── phone, email, notice/has_notice, reservation_policy, photos (jsonb)
├── partner_notice_md: aviso do estacionamento (Markdown restrito), ver aviso-do-estacionamento.md
├── destination_id → destination (âncora de proximidade, DAT-04), geog (PostGIS)
├── directions_text, shuttle_frequency_minutes, shuttle_to_terminal_minutes  — "Como chegar" (PRD-11)
├── status: entity_status
└── created_at, updated_at, deleted_at

parking_type  (catálogo global)
├── id, code (unique), name, description
└── created_at, updated_at

company_parking_type  (empresa habilita tipo de vaga + configura padrão)
├── id, company_id → company, parking_type_id → parking_type
├── base_price, default_capacity, is_active
└── unique(company_id, parking_type_id)

location_parking_type  (instância do tipo de vaga na unidade)
├── id, location_id → location, company_parking_type_id → company_parking_type
├── capacity, is_active
└── unique(location_id, company_parking_type_id)

add_on_service  (serviços adicionais definidos pela empresa)
├── id, company_id → company
├── code (unique per company), name, description, base_price, is_active
├── sort_order (ordenação no painel/site)
└── created_at, updated_at

location_add_on_service  (serviço habilitado na unidade)
├── id, location_id → location, add_on_service_id → add_on_service
├── price_override (nullable), is_active
└── unique(location_id, add_on_service_id)

> Escrita sem RLS direta: gerida pelo operator via RPCs `SECURITY DEFINER`
> `operator_upsert_addon` / `operator_set_location_addon` / `operator_delete_addon`
> (migration `20260610000000`). Ver [operator-panel.md](./operator-panel.md) §4.5.

destination  (aeroporto/etc — âncora de busca + página de conteúdo SEO)
├── id, code, name, short_name, type (airport|bus_terminal|city_center|district|custom)
├── city, state, country, latitude, longitude
├── is_popular, sort_order
├── slug (unique), meta_title, meta_description, intro, hero_image_url, is_published
└── created_at, updated_at, deleted_at        — ver spec destinations.md

prospect_location  (lote que a Movepark mapeou e que NÃO tem contrato · E0.17 · ADR-010)
├── id, destination_id → destination (on delete restrict), name, slug (unique)
├── address, phone, latitude, longitude, geog (PostGIS, gerada + GiST)
├── google_place_id (unique, chave de dedup), google_maps_url, amenities (jsonb), description
├── data_source (manual|google_places|import_wp), is_published (nasce false)
├── notified_owner_at, last_reviewed_at        : campanha B2B e curadoria
├── converted_location_id → location (unique parcial), converted_at   : procedência
└── created_at, updated_at                     : sem deleted_at, excluir aqui é delete de verdade

> NÃO tem preço, tipo de vaga, checkout_mode, is_listed, take_rate_bps, recebedor nem is_24h,
> e NENHUMA FK aponta para ela: o estado impossível é impossível por ausência de coluna, não
> por trigger. Só vira `location` pela conversão da reivindicação. Ver spec
> [lote-mapeado-vitrine.md](./lote-mapeado-vitrine.md).
```

### Usuários & Veículos

```
profiles  (dados de domínio; PK = FK para auth.users)
├── id → auth.users
├── first_name, last_name, full_name (gerado = first + last), tax_id, birth_date
└── created_at, updated_at, deleted_at

vehicle
├── id, profile_id → profiles
├── license_plate, model, color
└── created_at, updated_at, deleted_at
```

> `profiles` é populada automaticamente via trigger `on_auth_user_created`
> ao criar um usuário no Supabase Auth.

### Reservas

```
booking
├── id, code (unique)
├── profile_id → profiles
├── location_id → location
├── vehicle_id → vehicle (nullable)
├── check_in_at, check_out_at (check: check_out > check_in)
├── status: booking_status (pending/confirmed/checked_in/completed/cancelled/expired/no_show)
│     └── expired = carrinho abandonado (pending que venceu sem nunca ser pago); cancelled = reserva
│         com dinheiro envolvido e depois cancelada. Determinante é o pagamento, não o status de
│         origem. "Recuperável" (expired + check_in_at futuro) é DERIVADO, nunca um status.
│         Ver docs/specs/booking-flow.md · seção "Abandono vs cancelamento".
├── total_amount, currency
└── notes, created_at, updated_at, deleted_at

booking_item
├── id, booking_id → booking
├── item_type: booking_item_type (parking | add_on)
├── parking_type_id → parking_type (se item_type = parking)
├── add_on_service_id → add_on_service (se item_type = add_on)
├── quantity, unit_price, subtotal
└── check: XOR entre parking_type_id e add_on_service_id
```

### Pagamentos & Cupons

```
payment
├── id, booking_id → booking
├── provider, provider_payment_id
├── amount, currency
├── status: payment_status (pending/authorized/paid/refunded/failed/cancelled)
└── paid_at, created_at, updated_at

coupon
├── id, company_id → company
├── code (unique per company)
├── discount_type: discount_type (percent | fixed)
├── discount_value, valid_from, valid_until
├── max_uses, times_used, is_active
└── created_at, updated_at

booking_coupon  (pivot)
├── booking_id → booking
├── coupon_id → coupon
├── discount_applied
└── PK(booking_id, coupon_id)
```

---

## RLS (Row Level Security)

| Tabela | Regras aplicadas |
|---|---|
| `company`, `location`, `parking_type`, `company_parking_type`, `location_parking_type`, `add_on_service`, `location_add_on_service`, `coupon` | Leitura pública (`anon` + `authenticated`) para registros ativos |
| `destination` | Leitura pública (`SELECT USING true`); escrita só `hub_admin` (`is_hub_admin()`). Filtro de publicação (`is_published`) é na query, não na RLS — ver destinations.md |
| `profiles` | Owner-only: SELECT e UPDATE apenas para `auth.uid() = id`. **O UPDATE é cortado por coluna, não só por linha:** `role` e `deleted_at` saíram do grant de `authenticated` em `20261017103000`, porque policy corta linha e o dono editava a linha inteira, inclusive o próprio papel. Trocar papel é a RPC `admin_set_user_role` (gate `is_hub_admin()`); apagar conta é a RPC de anonimização. Ver [permissions.md](./permissions.md) |
| `vehicle` | Owner-only: todas as operações para `profile_id = auth.uid()` |
| `booking` | Owner-only: SELECT/INSERT/UPDATE para `profile_id = auth.uid()` |
| `booking_item`, `payment`, `booking_coupon` | Acesso via ownership da `booking` pai. `booking_item` é **só leitura** para `anon`/`authenticated` desde `20261209120000` (27/11/2026): quem escreve são as funções SECURITY DEFINER da reserva. Ver [permissions.md](./permissions.md) |
| `app_setting` | Escrita só `hub_admin` (`app_setting_admin_all`). Leitura pública **por chave**, não por tabela: `app_setting_public_read` é SELECT para `anon`+`authenticated` com `USING (is_public)`, e `is_public` nasce `false`. A tabela guarda recebedor do split, remetente de e-mail e prompt do chatbot, então chave nova só vira pública por decisão explícita. Hoje a única marcada é `social_proof_customers`, que alimenta o selo do Hero. |

> Nenhuma política de escrita existe ainda para staff/admin. Isso será coberto
> quando o modelo de roles/staff for definido.

---

## Pendências de schema

As tabelas abaixo ainda não foram criadas e são necessárias:

### Alta prioridade

| Tabela | Spec de referência |
|---|---|
| `pricing_rule` | [pricing-engine.md](./pricing-engine.md) |
| `pricing_tier` | [pricing-engine.md](./pricing-engine.md) |
| `pricing_hourly_bracket` | [pricing-engine.md](./pricing-engine.md) |
| `location_parking_availability` | [capacity-rules.md](./capacity-rules.md) |

### Média prioridade

| Colunas/Tabela | Destino | Spec de referência |
|---|---|---|
| `minimum_stay_*`, `minimum_date_*` | `location_parking_type` | [capacity-rules.md](./capacity-rules.md) |
| `near_capacity_threshold`, `near_capacity_message` | `location_parking_type` | [capacity-rules.md](./capacity-rules.md) |
| `photos` (jsonb array, default `[]`) | `location_parking_type` | [customer/listing-detail.md](./customer/listing-detail.md) §4 |
| `directions_text` (text, nulo, até 4.000) e `video_url` (text, nulo, só `https://www.youtube.com/watch?v=<id>`) | `location_parking_type` | [chegada-e-video-por-vaga.md](./chegada-e-video-por-vaga.md) |
| `reservation_policy`, `has_notice`, `notice` | `location` | [capacity-rules.md](./capacity-rules.md) |
| `partner_notice_md` (Markdown restrito, até 2.000 chars, sem HTML cru) | `location` | [aviso-do-estacionamento.md](./aviso-do-estacionamento.md) |

### Futuro (fora do MVP)

| Item | Motivo |
|---|---|
| Staff / roles de backoffice | Decisão de modelo ainda pendente |
| Preço dinâmico por janela/dia da semana/feriado (pela data da estadia) | Definido como v2, não MVP. A troca de tabela **por data de compra** já existe: `pricing_schedule`, ver [agendamento-de-preco.md](./agendamento-de-preco.md) |
| `user_company` pivot | Só se surgir necessidade de dados por par usuário×empresa |
