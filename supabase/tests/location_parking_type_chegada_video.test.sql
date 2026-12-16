-- Chegada e vídeo por tipo de vaga (20261216120000). O texto da vaga substitui o da unidade no
-- "Como chegar"; o vídeo só aceita a forma canônica do YouTube, porque o front monta o embed a
-- partir dele. Ver docs/specs/chegada-e-video-por-vaga.md.
begin;
select plan(8);

select has_column('public', 'location_parking_type', 'directions_text', 'lpt.directions_text existe');
select col_is_null('public', 'location_parking_type', 'directions_text', 'lpt.directions_text é opcional');
select has_column('public', 'location_parking_type', 'video_url', 'lpt.video_url existe');
select col_is_null('public', 'location_parking_type', 'video_url', 'lpt.video_url é opcional');

select lives_ok(
  $$update public.location_parking_type
       set video_url = 'https://www.youtube.com/watch?v=KZEI32afU4s',
           directions_text = 'Ponto de entrega: estação.'
     where id = (select id from public.location_parking_type limit 1)$$,
  'aceita a URL canônica do YouTube e um texto de chegada'
);

select throws_ok(
  $$update public.location_parking_type
       set video_url = 'https://youtu.be/KZEI32afU4s'
     where id = (select id from public.location_parking_type limit 1)$$,
  '23514',
  null,
  'recusa URL do YouTube fora da forma canônica (o admin normaliza antes)'
);

select throws_ok(
  $$update public.location_parking_type
       set video_url = 'https://evil.example/watch?v=KZEI32afU4s'
     where id = (select id from public.location_parking_type limit 1)$$,
  '23514',
  null,
  'recusa vídeo de fora do YouTube'
);

select throws_ok(
  $$update public.location_parking_type
       set directions_text = repeat('a', 4001)
     where id = (select id from public.location_parking_type limit 1)$$,
  '23514',
  null,
  'recusa texto de chegada acima de 4.000 caracteres'
);

select * from finish();
rollback;
