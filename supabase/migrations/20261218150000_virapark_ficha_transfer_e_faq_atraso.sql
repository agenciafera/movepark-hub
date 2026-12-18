-- Ficha da Virapark (Viracopos): tempo do transfer e a resposta de atraso de voo da própria
-- unidade. Parte da revisão da ficha de 18/12/2026 (docs/specs/ficha-unidade-modelo.md).
--
-- 1) `shuttle_to_terminal_minutes` estava nulo, e por isso o resumo, o selo do topo e o
--    JSON-LD diziam só "a cada 15 min". O valor (10 min, pela Rodovia Santos Dumont/SP-075)
--    é o da atividade do ClickUp 17tn9eadwdz. Só grava se o campo ainda estiver nulo.
--
-- 2) "E se meu voo atrasar ou eu voltar antes do previsto?" era respondida pela FAQ do
--    DESTINO, genérica ("a maioria não devolve", "boa parte opera 24h"), ao lado da resposta
--    automática da unidade, que afirma 24 horas e 1 hora de tolerância. A linha de escopo
--    `location` com a MESMA pergunta sobrescreve a do destino só nesta ficha (ADR-002: a
--    mescla da Edge get-faq deduplica pela pergunta e mantém a camada mais específica).
--    A resposta só afirma o que o cadastro sustenta: `is_24h`, `tolerance_minutes = 60` e
--    `checkout_mode = 'external'` (quem administra a reserva é a Virapark).

do $ficha$
declare
  v_loc uuid := 'a542e161-b0b6-4cf5-b4ff-6052b1d164b5';
  v_pergunta text := 'E se meu voo atrasar ou eu voltar antes do previsto?';
  v_categoria uuid;
begin
  -- Guarda de replay: num banco sem a unidade (db reset do CI) não há o que gravar.
  if not exists (select 1 from public.location where id = v_loc) then
    raise notice 'ficha virapark: banco sem a unidade, nada a gravar';
    return;
  end if;

  update public.location
     set shuttle_to_terminal_minutes = 10
   where id = v_loc and shuttle_to_terminal_minutes is null;

  if not exists (
    select 1 from public.faq
     where location_id = v_loc and scope = 'location' and deleted_at is null
       and lower(btrim(question)) = lower(v_pergunta)
  ) then
    -- A mesma categoria da pergunta do destino, para a ordenação da página não mudar.
    select f.category_id into v_categoria
      from public.faq f
      join public.location l on l.destination_id = f.destination_id
     where l.id = v_loc and f.scope = 'destination' and f.deleted_at is null
       and lower(btrim(f.question)) = lower(v_pergunta)
     limit 1;

    insert into public.faq (scope, location_id, category_id, question, answer, sort_order, is_published)
    values (
      'location',
      v_loc,
      v_categoria,
      v_pergunta,
      $a$Se o voo atrasar, o carro segue guardado e você retira quando chegar: o Virapark funciona 24 horas, todos os dias. A reserva tem 1 hora de tolerância depois do horário de saída contratado. Passando disso, o tempo a mais conta como diária nova, cobrada na saída pela tabela do Virapark. Se você voltar antes do previsto, pode retirar o carro normalmente. A devolução das diárias que sobraram depende das regras do Virapark, que é quem administra a reserva. Antes de contar com ela, confirme pelo e-mail pergunte@virapark.com.br.$a$,
      5,
      true
    );
  end if;
end
$ficha$;
