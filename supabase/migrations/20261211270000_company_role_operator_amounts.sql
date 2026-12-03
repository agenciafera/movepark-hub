-- Quinto papel fixo de empresa (ADR-005): Operação com valores, passo A.
--
-- O balcão (papel Operação) deixou de ver dinheiro em 23/11/2026, e a Pare Seguro reclamou em
-- 03/12/2026: a planilha do balcão deles saía com "Diárias (R$)" zerada e a quantidade de diárias
-- vazia, porque a tela montava as colunas de valor com a reserva que o servidor entrega sem preço.
-- Eles precisam das diárias (quantas, quanto cada e a soma), e só delas: nem valor pago, nem plano,
-- nem comissão ou repasse. Isso é um papel novo, não uma exceção no papel Operação, para não virar
-- "operação que vê um pouco de dinheiro" em cada estacionamento.
--
-- CRÍTICO: Postgres não permite usar um valor de enum novo na MESMA transação em que ele é
-- adicionado. Por isso o ADD VALUE fica SOZINHO neste arquivo; o escopo, o pacote do papel e as
-- RPCs moram na migration B (`20261211270100`), já noutra transação. `if not exists` torna
-- idempotente.

alter type public.company_role add value if not exists 'operator_amounts';
