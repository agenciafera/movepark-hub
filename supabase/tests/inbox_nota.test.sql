-- pgTAP: nota interna da conversa (08/12/2026). Spec: docs/specs/chamado-de-atendimento.md.
begin;
select plan(9);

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

select * from finish();
rollback;
