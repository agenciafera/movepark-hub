-- FAQ da Virapark: estorno da cobrança na tag (14/12/2026).
--
-- Na análise das conversas que a Mia passou para a equipe, três clientes da Virapark foram
-- cobrados pela tag na cancela e a equipe respondeu as três vezes a mesma coisa: o estorno é
-- pedido à própria Virapark. Uma FAQ da unidade entra na base da Mia (hub_search_knowledge) e
-- na página da unidade; o contato é o que a Virapark indicou à equipe em 10/12/2026.
-- Idempotente: não duplica se a pergunta já existir na unidade.

insert into public.faq (scope, location_id, category_id, question, answer, sort_order, is_published)
select 'location',
       'a542e161-b0b6-4cf5-b4ff-6052b1d164b5',
       c.id,
       'Fui cobrado na tag ao sair. Como peço o estorno?',
       'Se a cancela da Virapark cobrou pela tag (Sem Parar, ConectCar ou Veloe) e a sua reserva já estava paga, o estorno é pedido à própria Virapark. Mande o comprovante da cobrança na tag e o da reserva para pergunte@virapark.com.br ou para o WhatsApp (19) 98801-3420.',
       120,
       true
  from public.faq_category c
 where c.slug = 'pagamentos'
   and exists (select 1 from public.location l where l.id = 'a542e161-b0b6-4cf5-b4ff-6052b1d164b5' and l.deleted_at is null)
   and not exists (
     select 1 from public.faq f
      where f.location_id = 'a542e161-b0b6-4cf5-b4ff-6052b1d164b5'
        and f.question = 'Fui cobrado na tag ao sair. Como peço o estorno?'
        and f.deleted_at is null
   );
