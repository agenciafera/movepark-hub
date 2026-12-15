-- Escopo do reenvio da confirmação pelo MCP do Manager (ADR-012, 15/12/2026).
-- `bookings:resend` manda e-mail ao cliente em nome da Movepark: é de plataforma, atribuível só a
-- chave interna, e não pode cair em papel de empresa (nem no Dono).
begin;
select plan(4);

select is(
  (select is_platform_scope from public.api_scope where scope = 'bookings:resend'),
  true,
  'bookings:resend é escopo de plataforma'
);
select is(
  (select assignable_to_api_key from public.api_scope where scope = 'bookings:resend'),
  true,
  'e pode ir para uma chave de API (a interna da Movepark)'
);
select is(
  (select count(*)::int from public.company_role_scope where scope = 'bookings:resend'),
  0,
  'nenhum papel de empresa tem o escopo'
);
select throws_ok(
  $$insert into public.company_role_scope (role, scope) values ('owner', 'bookings:resend')$$,
  null,
  null,
  'e o trigger recusa colocá-lo num papel, mesmo no do Dono'
);

select * from finish();
rollback;
