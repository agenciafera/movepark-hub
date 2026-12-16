-- pgTAP: nota interna da conversa (08/12/2026). Spec: docs/specs/chamado-de-atendimento.md.
begin;
select plan(21);

select set_config('test.autor', gen_random_uuid()::text, false);
select set_config('test.outro', gen_random_uuid()::text, false);
select set_config('test.nota',
  (public.inbox_note_add('teste:nota:1', '  Cliente atrasado, combinado chegar às 18h.  ', current_setting('test.autor')::uuid, 'Kallef'))->>'id',
  false);

select is((public.inbox_notes('teste:nota:1'))->0->>'texto', 'Cliente atrasado, combinado chegar às 18h.',
  'a nota volta sem os espaços das pontas');
select is((public.inbox_notes('teste:nota:1'))->0->>'autor', 'Kallef', 'o nome de quem escreveu fica gravado');
select is(jsonb_array_length(public.inbox_notes('teste:nota:2')), 0, 'a nota de uma conversa não aparece em outra');
select throws_ok($$select public.inbox_note_add('teste:nota:1', '   ', null, 'Equipe')$$, '22023', null, 'nota vazia é recusada');
select throws_ok($$select public.inbox_note_add('teste:nota:1', repeat('a', 4001), null, 'Equipe')$$, '22023', null, 'nota longa demais é recusada');
select is(public.inbox_note_remove('teste:nota:1', current_setting('test.nota')::uuid, current_setting('test.outro')::uuid), false,
  'quem não escreveu não apaga');
select is(public.inbox_note_remove('teste:nota:1', current_setting('test.nota')::uuid, current_setting('test.autor')::uuid), true,
  'o autor apaga a própria nota');
select is(jsonb_array_length(public.inbox_notes('teste:nota:1')), 0, 'nota apagada some da conversa');
select ok(not has_function_privilege('authenticated', 'public.inbox_note_add(text, text, uuid, text)', 'execute')
      and not has_function_privilege('anon', 'public.inbox_notes(text)', 'execute')
      and not has_table_privilege('authenticated', 'public.inbox_note', 'select'),
  'cliente logado e anônimo não leem nem escrevem nota');

-- Troca de atendente vira nota sozinha (16/12/2026).
select is((public.inbox_attend('teste:atend:1', 'uid-diego', 'Diego'))->>'texto', 'Diego assumiu o atendimento',
  'o primeiro que atende ganha a nota');
select is(public.inbox_attend('teste:atend:1', 'uid-diego', 'Diego'), null, 'a mesma pessoa de novo não gera nota');
select is((public.inbox_attend('teste:atend:1', 'uid-kallef', 'Kallef'))->>'tipo', 'assumiu',
  'outra pessoa atendendo gera a nota de troca');
select is(jsonb_array_length(public.inbox_notes('teste:atend:1')), 2, 'uma nota por troca, nenhuma repetida');
select is(
  public.inbox_note_remove('teste:atend:1', ((public.inbox_notes('teste:atend:1'))->0->>'id')::uuid, gen_random_uuid()),
  false, 'a nota automática não tem autor e ninguém apaga');
select public.inbox_attend_seed('teste:atend:2', 'uid-diego');
select is(public.inbox_attend('teste:atend:2', 'uid-diego', 'Diego'), null,
  'conversa que já estava assumida entra sem nota para quem já atendia');
select public.inbox_attend_seed('teste:atend:1', 'uid-diego');
select is(public.inbox_attend('teste:atend:1', 'uid-kallef', 'Kallef'), null, 'a semente não troca o atendente que já existe');
select public.inbox_attend_clear('teste:atend:1');
select is((public.inbox_attend('teste:atend:1', 'uid-kallef', 'Kallef'))->>'autor', 'Kallef',
  'depois de devolver à Mia, o atendimento seguinte ganha nota mesmo sendo da mesma pessoa');
select ok(not has_function_privilege('authenticated', 'public.inbox_attend(text, text, text)', 'execute')
      and not has_function_privilege('anon', 'public.inbox_attend_clear(text)', 'execute')
      and not has_table_privilege('authenticated', 'public.inbox_thread_attendant', 'select'),
  'cliente logado e anônimo não mexem no registro de atendente');

-- O cartão da troca: quem assumiu e de quem a conversa veio.
select is((public.inbox_notes('teste:atend:1'))->0->'atendente'->>'anterior', null, 'o primeiro atendente não veio de ninguém');
select is((public.inbox_notes('teste:atend:1'))->1->'atendente'->>'anterior', 'Diego', 'a troca guarda o nome de quem atendia antes');
select public.inbox_note_add('teste:nota:3', 'nota comum', null, 'Equipe');
select ok(not ((public.inbox_notes('teste:nota:3'))->0 ? 'atendente'),
  'nota escrita à mão não carrega dados de atendente');

select * from finish();
rollback;
