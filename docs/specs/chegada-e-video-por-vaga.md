# Chegada e vídeo por tipo de vaga

> Status: implementado em 16/12/2026. Migrations `20261216120000_vaga_chegada_e_video.sql`
> (schema) e `20261216120100_valet_estacao_gru.sql` (conteúdo do valet do Aeropark e do Aerovalet
> em GRU). Back-ref: pedido do parceiro (Bandeira Park, 15/12/2026) para padronizar a comunicação
> do "Valet Estação GRU".

## 1. Problema

A ficha é uma página por unidade e o tipo de vaga é escolhido dentro dela (`?vaga=`). O bloco
"Como chegar" só conhecia campos da **unidade** (`location.directions_text`, `notice`,
`shuttle_*`, endereço e mapa). No Aeropark e no Aerovalet de Guarulhos o valet mora na mesma
unidade da coberta e da descoberta, mas não funciona no endereço da unidade: o cliente entrega e
retira o carro na Estação Aeroporto-Guarulhos (CPTM). A página do valet mostrava só o endereço do
pátio, e o cliente ia até lá.

O parceiro também gravou um vídeo do trajeto e quer que ele apareça na página do valet.

## 2. Decisões

- **O endereço da unidade não muda.** É a sede, a mesma das outras vagas. Quem explica onde o
  valet funciona é o texto da vaga (decisão do usuário, 16/12/2026).
- **Texto de chegada por vaga:** `location_parking_type.directions_text` (text, nulo por padrão,
  até 4.000 caracteres). Preenchido, **substitui** `location.directions_text` no bloco "Como
  chegar" daquela vaga. Vazio, a vaga usa o texto da unidade, como antes. O lugar certo é a
  `location_parking_type` porque o texto vale para uma vaga de uma unidade: na
  `company_parking_type` valeria para todas as unidades da empresa, e na `parking_type` (catálogo
  global) para todas as empresas.
- **Vídeo da galeria da vaga:** `location_parking_type.video_url` (text, nulo por padrão), só
  YouTube. O banco guarda a forma canônica `https://www.youtube.com/watch?v=<id de 11
  caracteres>`, e um CHECK recusa qualquer outra coisa. O admin aceita as formas que o YouTube
  oferece para copiar (`watch?v=`, `youtu.be/`, `shorts/`, `embed/`, `live/`, com ou sem `www.`
  ou `m.`) e normaliza antes de gravar (`normalizarUrlYoutube`, em
  `src/lib/youtube.ts`). O front nunca usa a URL crua como `src` de iframe: tira o id e monta
  `https://www.youtube-nocookie.com/embed/<id>`.
- **O vídeo entra só na galeria da ficha.** A capa do card da busca continua sendo
  `location.photos[0]` (a busca não lê `location_parking_type`), o `og:image` continua sendo a
  primeira foto da galeria e o JSON-LD não ganha `VideoObject` (exigiria data de envio e duração,
  que não temos).
- **Sem grant nem policy nova.** A tabela tem grant de tabela e a escrita segue a RLS de UPDATE
  `lpt_operator_update` (escopo `parking-types:write`, ADR-005). O trigger
  `location_parking_type_site_rebuild` já republica a ficha quando a linha muda.
- **ADR-012:** a gravação continua sendo `escrita:location_parking_type`, capacidade que já
  existia sem ferramenta de IA (lista `SO_NA_TELA` de `ferramentas-de-ia.contract.test.ts`).
  Coluna nova numa escrita que já existe não cria capacidade nova.

## 3. Página da unidade

### 3.1 Como chegar

`HowToArrive` recebe `directionsText = vaga.directions_text ?? location.directions_text`
(`textoDeChegada`, em `howToArrive.logic.ts`). O resto do bloco (aviso crítico, linha do
transfer, endereço e mapa, distância por terminal) continua igual nesta entrega. Ver §5.

### 3.2 Galeria

Com vídeo, a galeria troca a foto grande pelo vídeo:

- **Desktop:** o slot grande (2 colunas × 2 linhas) vira o vídeo, e as 4 pequenas mostram as 4
  primeiras fotos da galeria. "Ver todas as fotos" continua abrindo o lightbox com as fotos (o
  vídeo não entra no lightbox nem no contador).
- **Celular:** o vídeo é o primeiro item do carrossel, no mesmo slot 4:5 das fotos, e as fotos
  seguem depois.
- **Fachada leve:** o slot mostra a miniatura do YouTube (`i.ytimg.com/vi/<id>/hqdefault.jpg`)
  com botão de play; o iframe só carrega no clique, já tocando. Não pesa no carregamento da
  página nem aciona cookie do YouTube antes do clique.
- Sem vídeo, a galeria é a de sempre.

A CSP (report-only, `public/_headers`) ganhou `https://www.youtube-nocookie.com` em `frame-src`.

## 4. Admin

Os dois campos ficam no formulário da unidade (`LocationSections`, o mesmo do Manager e do
parceiro), na edição de uma unidade que já existe:

- **Chegada → "Como chegar por tipo de vaga":** um campo de texto por vaga da unidade, abaixo do
  "Como chegar (passo a passo)" da unidade, com a dica de que preenchido ele substitui o texto da
  unidade naquela vaga.
- **Fotos → "Vídeo por tipo de vaga":** um campo de URL do YouTube por vaga. URL que não é do
  YouTube trava o salvamento com erro no campo.

Os dois são gravados no mesmo "Salvar" da unidade, como as amenidades: o formulário só manda as
vagas que mudaram (`patchesDasVagas`, em `vagasDaUnidade.logic.ts`). Quem não tem
`parking-types:write` não vê os campos (a RLS barraria a escrita em silêncio).

As fotos por tipo de vaga continuam sem tela (entram por SQL, ver listing-detail §4).

## 5. Pendente de decisão: o resto do bloco na vaga com texto próprio

Na vaga valet do Aeropark e do Aerovalet, mesmo com o texto novo, o bloco "Como chegar" ainda
mostra:

1. **Endereço e mapa da unidade** (o pátio, que não é onde o valet funciona).
2. **Linha "Transfer"** (Aeropark: a cada 30 min · ~10 min ao terminal), que é a van do pátio e
   contradiz o "sem van" do texto.
3. **Distância por terminal** (`TerminalDistances`), calculada do pátio: é de onde saem os
   "4,5 km" que o parceiro reclamou.

Proposta levada ao usuário, sem implementar ainda: quando a vaga tiver texto próprio, esconder a
linha do transfer e a distância por terminal; trocar o mapa por um ponto de chegada da vaga
(endereço e coordenada próprios, opcionais) ou escondê-lo enquanto a vaga não tiver um.

## 6. Testes

- `src/lib/youtube.test.ts`: formas aceitas, recusadas e canônica.
- `src/features/listing/howToArrive.logic.test.ts`: texto da vaga substitui o da unidade; vazio
  ou só espaço cai no da unidade.
- `src/features/listing/PhotoGrid.test.tsx`: com vídeo, a fachada ocupa o slot grande, o clique
  carrega o iframe `youtube-nocookie`, e o lightbox segue só com fotos.
- `src/features/locations/vagasDaUnidade.logic.test.ts`: patches só das vagas que mudaram, erro
  de URL.
- `src/routes/listing.vaga.test.tsx`: na `?vaga=valet`, o texto da vaga aparece no lugar do da
  unidade e o vídeo entra na galeria.
- pgTAP `supabase/tests/location_parking_type_chegada_video.test.sql`: colunas, CHECK da URL e
  do tamanho do texto.
