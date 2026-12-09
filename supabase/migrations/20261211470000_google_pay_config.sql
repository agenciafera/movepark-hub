-- Google Pay no checkout (08/12/2026). A carteira entra no mesmo pedido de cartão da Pagar.me (split,
-- parcelamento e antifraude iguais); só muda de onde vem o cartão. A config mora aqui e é lida pela
-- Edge pública get-payment-config (o navegador monta o pedido ao Google) e pela create-card-charge.
--
-- Nasce DESLIGADA. Para ligar em produção: criar o comerciante no Google Pay & Wallet Console,
-- pôr o id em merchant_id, environment = PRODUCTION e enabled = true. O gateway_merchant_id é o id
-- da conta Pagar.me (acc_), o mesmo que vem nos webhooks; não é segredo, a própria carteira o manda
-- ao Google pelo navegador. is_public fica false: quem expõe o recorte público é a Edge.
-- Ver docs/specs/payment-split.md, seção Google Pay.

insert into public.app_setting (key, value)
select 'google_pay',
       '{"enabled":false,"environment":"TEST","merchant_id":null,"merchant_name":"Movepark",'
       || '"gateway_merchant_id":"acc_jrM6XzKi4piB7LNp","allowed_card_networks":["VISA","MASTERCARD","ELO"]}'
where not exists (select 1 from public.app_setting where key = 'google_pay');
