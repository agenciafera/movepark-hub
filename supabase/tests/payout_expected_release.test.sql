-- pgTAP: data esperada de liberação do parcelado com antecipação (16/12/2026).
-- Spec: docs/specs/antecipacao-do-parceiro.md. Regressão da MP-2D8C5C, que mostrava 92 dias.
begin;
select plan(7);

-- 3x com antecipação, ainda não relida: gateway diz 92 dias, o esperado é pagamento + 31.
select is(
  public.payout_sale_expected_release_at('2026-12-01 00:21+00', '2027-03-02 03:00+00', 30, 3, null, true),
  '2027-01-01 00:21+00'::timestamptz, 'parcelado antecipado não relido: pagamento + 31 dias');
-- Sem antecipação no recebedor, vale a última parcela do gateway.
select is(
  public.payout_sale_expected_release_at('2026-12-01 00:21+00', '2027-03-02 03:00+00', 30, 3, null, false),
  '2027-03-02 03:00+00'::timestamptz, 'sem antecipação: data do gateway');
select is(
  public.payout_sale_expected_release_at('2026-12-01 00:21+00', '2027-03-02 03:00+00', 30, 3, null, null),
  '2027-03-02 03:00+00'::timestamptz, 'antecipação desconhecida: data do gateway');
-- À vista não muda: a data do gateway já é a real.
select is(
  public.payout_sale_expected_release_at('2026-12-01 00:21+00', '2027-01-04 03:00+00', 30, 1, null, true),
  '2027-01-04 03:00+00'::timestamptz, 'à vista: data do gateway');
-- Já relida: a data gravada é a confirmada, mesmo se ficou longe (antecipação que não veio).
select is(
  public.payout_sale_expected_release_at('2026-11-01 00:00+00', '2027-01-30 03:00+00', 30, 3, '2026-12-02 00:00+00', true),
  '2027-01-30 03:00+00'::timestamptz, 'relida: data confirmada');
-- Prazo da empresa maior que 31 dias manda.
select is(
  public.payout_sale_expected_release_at('2026-12-01 00:00+00', '2027-03-02 03:00+00', 45, 3, null, true),
  '2027-01-15 00:00+00'::timestamptz, 'prazo da empresa acima de 31 dias prevalece');
-- Nunca depois da data do gateway.
select is(
  public.payout_sale_expected_release_at('2026-12-01 00:00+00', '2026-12-20 03:00+00', 10, 2, null, true),
  '2026-12-20 03:00+00'::timestamptz, 'nunca passa da data do gateway');

select * from finish();
rollback;
