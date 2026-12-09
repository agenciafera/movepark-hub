-- Publica o post do Carnaval 2027 (Conteúdo 95), aprovado pelo usuário.
-- O post entrou como rascunho em 20261211410000_post_carnaval_2027 (is_published = false), aplicada
-- em 08/12/2026 14h54 (Maceió). As 3 imagens que o corpo e a capa referenciam vão no mesmo commit:
--   public/images/blog/estacionamento-aeroporto-carnaval/estacionamento-aeroporto-carnaval-2027.webp (capa)
--   public/images/blog/estacionamento-aeroporto-carnaval/estacionamento-aeroporto-carnaval-diarias-calendario.webp
--   public/images/blog/estacionamento-aeroporto-carnaval/estacionamento-aeroporto-carnaval-traslado-van.webp
--
-- Leitura de 09/12/2026: is_published = false, mas published_at já preenchido com o instante da
-- migration de rascunho (08/12/2026 17:54:14 UTC). Por isso a guarda é is_published = false (ou
-- published_at nulo), e published_at é regravado com o momento da publicação.
-- Mesmo formato da publicação do Conteúdo 48 (desconto Azul em Confins).
-- Idempotente: depois de aplicada, is_published = true e nada mais muda.

update public.blog_post
   set is_published = true,
       published_at = now()
 where slug = 'estacionamento-aeroporto-carnaval'
   and deleted_at is null
   and (is_published = false or published_at is null);
