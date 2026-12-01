-- FAQ "tem estacionamento de moto" de Guarulhos na tabela oficial do GRU Airport de 01/12/2026.
--
-- Complemento de 20261210140000: a FAQ citava a tabela de 17/09/2026 (Standard R$ 79,00, Premium,
-- Edifício Garagem e Flex R$ 107,00). Na de 01/12/2026 são R$ 83,00 e R$ 112,00, e a tabela segue
-- sem linha de moto. Troca do campo inteiro com trava de md5 do texto lido em 01/12/2026.

do $moto$
declare
  n int;
begin
  if not exists (select 1 from public.faq where id = '60bc585e-7ab2-4468-80b2-4b93e4ce407c') then
    raise notice 'moto gru: banco sem o acervo, nada a fazer';
    return;
  end if;

  update public.faq set body_md = $m1$## O que existe de fato para moto em Guarulhos

A tabela de tarifas publicada pelo GRU Airport tem duas faixas, e nenhuma delas é de moto.

| Faixa da tabela oficial | Terminais | Até 1 diária |
| --- | --- | --- |
| Standard | 1 e 2 | R$ 83,00 |
| Premium e Edifício Garagem | 2 e 3 | R$ 112,00 |
| Flex | 3 | R$ 112,00 |

Fonte: tabela de valores do GRU Airport de 1º de dezembro de 2026.

### Por que a ausência importa

Ausência de linha na tabela não quer dizer que a moto seja barrada. Quer dizer que ela não tem tarifa própria publicada, e quem chega contando com um valor menor pode acabar pagando a diária de automóvel, que parte de R$ 83,00. Vale ligar antes para o pátio e perguntar como a moto é cobrada.

### Onde a diária de moto aparece publicada

Entre Guarulhos, Viracopos, Confins e Afonso Pena, o único pátio com tarifa de moto na tabela oficial é o de Confins. O BH Airport publica o Pátio Motos a R$ 10,00 por 30 minutos e R$ 30,00 a diária, consultado em 17 de setembro de 2026.

### E a Movepark?

O motor de reservas da Movepark trabalha com o tipo de vaga de moto, e o índice de preços separa moto de carro. Nenhuma unidade de aeroporto tem esse tipo ativo hoje, então não existe diária de moto para reservar em Guarulhos pela plataforma.

Para carro, o comparativo está em [qual o estacionamento mais barato perto do Aeroporto de Guarulhos](/faq/qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-guarulhos).$m1$
   where id = '60bc585e-7ab2-4468-80b2-4b93e4ce407c' and md5(body_md) = 'c569a93875fb0b5dc49fd790e57bb929';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'moto gru: body_md mudou desde a leitura de 01/12'; end if;
end
$moto$;
