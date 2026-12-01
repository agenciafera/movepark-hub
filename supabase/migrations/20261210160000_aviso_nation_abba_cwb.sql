-- Aviso do estacionamento (location.partner_notice_md) da Nationpark e da Abbapark no Afonso Pena.
--
-- Pedido do Edson (01/12/2026): os avisos que saíam no voucher do white-label têm que sair também
-- no voucher das reservas feitas no Hub. As duas unidades vendem pelo Hub (checkout_mode = 'hub')
-- e estavam com o campo vazio, então o voucher do Hub não mostrava nada.
--
-- De onde vem o texto:
--   * caixa de aviso do voucher do white-label (contatos do traslado e de dúvidas);
--   * aviso "Importante" da praça no white-label (veículo grande, voucher impresso).
-- Ficou de fora o e-mail de "Cancelamento/Estorno" do voucher do WL: na reserva do Hub quem
-- cancela e estorna é a Movepark, pela conta do cliente, e o parceiro não tem como devolver um
-- pagamento que não recebeu. O voucher impresso não é obrigatório nas duas (confirmado pelo
-- Diego em 01/12/2026); a política de reserva antiga do WL dizia o contrário e não vale.
--
-- Idempotente: só grava em campo vazio ou já igual, para não pisar em edição feita no painel.

update public.location l
set partner_notice_md = v.aviso
from public.company c,
  (values
    ('nationpark', E'- **Traslado (van) e dúvidas:** (41) 3382-7788 ou (41) 99954-6637 (WhatsApp).\n- **Para pedir o traslado:** (41) 3797-8558, só WhatsApp.\n- **Veículo grande** (SUV, caminhonete, utilitário ou van) fica em vaga descoberta, com preço de vaga coberta. Vaga coberta para ele tem outro valor e depende de disponibilidade.\n- Levar o voucher impresso não é obrigatório, mas agiliza o atendimento.'),
    ('abbapark', E'- **Traslado (van) e dúvidas:** (41) 99933-3672 (WhatsApp).\n- **Veículo grande** (SUV, caminhonete, utilitário ou van) fica em vaga descoberta, com preço de vaga coberta. Vaga coberta para ele tem outro valor e depende de disponibilidade.\n- Levar o voucher impresso não é obrigatório, mas agiliza o atendimento.')
  ) as v(company_slug, aviso)
where c.id = l.company_id
  and c.slug = v.company_slug
  and l.name = 'Aeroporto Afonso Pena'
  and l.deleted_at is null
  and (nullif(btrim(l.partner_notice_md), '') is null or l.partner_notice_md = v.aviso);
