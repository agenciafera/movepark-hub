-- prospects:read e prospects:write passam a ser escopo de plataforma (ADR-005).
--
-- A migration 20261211630000_business_prospects.sql criou os dois como escopo de EMPRESA e os
-- concedeu ao Dono e ao Gerente de toda empresa parceira. Prospecção B2B é trabalho da equipe
-- Movepark: os leads são estacionamentos que a Movepark ainda vai abordar, e o dono de um lote
-- parceiro não tem o que fazer com eles. As RPC manager_business_prospect_* e a RLS das duas
-- tabelas já exigem is_hub_admin(), então ninguém de empresa conseguia ler um lead. O problema
-- era o catálogo dizer o contrário: qualquer tela ou RPC futura que confiasse em
-- member_has_scope(company_id, 'prospects:read') abriria a base de leads para o parceiro.
--
-- A ordem importa: o trigger company_role_scope_no_platform recusa escopo de plataforma em papel
-- de empresa, então as concessões saem antes de a flag virar. Nenhuma chave de API carrega estes
-- escopos (assignable_to_api_key = false desde a criação), então não há chave para limpar.

delete from public.company_role_scope
 where scope in ('prospects:read', 'prospects:write');

update public.api_scope
   set is_platform_scope = true,
       description = case scope
         when 'prospects:read' then 'Ler leads de prospecção B2B (equipe Movepark)'
         when 'prospects:write' then 'Criar e editar leads de prospecção B2B (equipe Movepark)'
       end
 where scope in ('prospects:read', 'prospects:write');
