-- O Aero Park do Recife não tem fonte do operador (o "cerca de R$ 20,00" vinha da pesquisa da
-- Movepark de agosto) e saiu sem preço dos textos da praça em 20261209220000. Faltou a linha dele na
-- tabela do post nacional quanto-custa-deixar-o-carro-no-aeroporto, em pt, en e es.

update public.blog_post
set body_md = replace(body_md,
  '| cerca de R$ 20,00 no Aero Park Recife | oficial 30/11/2026 (reserva com entrada em 01/12, preço dinâmico), Aero Park ago/2026 |',
  '| Aero Park Recife não publica tarifa | oficial 30/11/2026 (reserva com entrada em 01/12, preço dinâmico) |')
where slug = 'quanto-custa-deixar-o-carro-no-aeroporto'
  and md5(body_md) = 'b2f2a29509390f86d4021d127d86e50a';

update public.blog_post_i18n i
set body_md = replace(i.body_md,
  '| around R$ 20.00 at Aero Park Recife | official 30/11/2026 (booking for entry on 01/12, dynamic price), Aero Park Aug/2026 |',
  '| Aero Park Recife publishes no rate | official 30/11/2026 (booking for entry on 01/12, dynamic price) |')
from public.blog_post b
where b.id = i.blog_post_id and b.slug = 'quanto-custa-deixar-o-carro-no-aeroporto'
  and i.locale = 'en' and md5(i.body_md) = '24812f1e9369db2b9c44db2b69bf2717';

update public.blog_post_i18n i
set body_md = replace(i.body_md,
  '| cerca de R$ 20,00 en Aero Park Recife | oficial 30/11/2026 (reserva con entrada el 01/12, precio dinámico), Aero Park ago/2026 |',
  '| Aero Park Recife no publica tarifa | oficial 30/11/2026 (reserva con entrada el 01/12, precio dinámico) |')
from public.blog_post b
where b.id = i.blog_post_id and b.slug = 'quanto-custa-deixar-o-carro-no-aeroporto'
  and i.locale = 'es' and md5(i.body_md) = '2c0570a1d26218b897d0e81aeb617597';
