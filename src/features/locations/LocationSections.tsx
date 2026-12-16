import * as React from "react";
import { WarningCircle } from "@phosphor-icons/react";
import { Input } from "@/components/ui/input";
import { AddressField } from "./AddressField";
import { BusinessHoursField } from "./BusinessHoursField";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ImageGalleryField } from "@/components/shared/ImageUpload";
import { MarkdownRestrito } from "@/components/shared/MarkdownRestrito";
import { AVISO_MAX_CHARS, temAviso } from "@/lib/markdownRestrito";
import { uploadCompanyAsset } from "@/lib/storage";
import { useAdminDestinations } from "@/features/destinations/api";
import { uuidOuNulo } from "./useLocationForm";
import { AmenityPicker } from "@/features/amenities/AmenityPicker";
import { useNearestDestination } from "./api";
import {
  googleMapsUrlFromPlaceId,
  slugify,
  type LocationFormApi,
  type StatusField,
} from "./useLocationForm";
import type { Location } from "@/types/domain";

/** Teto do "Como chegar" da vaga, o mesmo do CHECK `location_parking_type_directions_text_len`. */
const VAGA_CHEGADA_MAX_CHARS = 4000;

// Sentinela do <Select> para "sem âncora" (o Radix Select não aceita value="").
const NO_DESTINATION = "__none__";

/**
 * Um bloco do formulário: título, uma linha explicando o porquê, e os campos.
 *
 * O formulário tem 15 campos. Empilhados num grid só, como estavam, o parceiro
 * não sabe onde está nem o que falta. Cada bloco responde a uma pergunta
 * diferente, e é por isso que o título vem com a explicação junto.
 */
function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  // `aria-labelledby` no h2 faz cada bloco virar região navegável por landmark.
  const headingId = `sec-${slugify(title)}`;
  return (
    <section
      aria-labelledby={headingId}
      className="rounded-md border border-hairline bg-canvas p-6"
    >
      <div className="flex flex-col gap-1">
        <h2 id={headingId} className="text-display-sm text-ink">
          {title}
        </h2>
        <p className="text-body-sm text-muted">{description}</p>
      </div>
      <div className="mt-5 grid grid-cols-1 gap-4 tablet:grid-cols-2">{children}</div>
    </section>
  );
}

/** Props de acessibilidade do controle quando o campo tem erro, para o caller espalhar. */
function errorProps(fieldId: string, error?: string) {
  return error ? { "aria-invalid": true, "aria-describedby": `${fieldId}-error` } : {};
}

/**
 * Um campo. `wide` ocupa a linha inteira do grid. `error` troca a dica por uma
 * mensagem em vermelho com id `${htmlFor}-error`, ligada ao controle via
 * `aria-describedby` (ver `errorProps`).
 */
function Field({
  label,
  htmlFor,
  hint,
  error,
  wide,
  children,
}: {
  label: React.ReactNode;
  htmlFor?: string;
  hint?: string;
  error?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${wide ? "tablet:col-span-2" : ""}`}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p id={htmlFor ? `${htmlFor}-error` : undefined} className="text-caption text-error">
          {error}
        </p>
      ) : (
        hint && <p className="text-caption text-muted">{hint}</p>
      )}
    </div>
  );
}

export function LocationSections({
  form,
  companyId,
  location,
}: {
  form: LocationFormApi;
  companyId: string;
  location: Location | null;
}) {
  const { fields: f, operatorMode, isEdit, errors, vagas } = form;

  // Âncora de proximidade só é editável no full scope (hub_admin); operator não toca o vínculo.
  const destinations = useAdminDestinations();
  const hasGeo = location?.latitude != null && location?.longitude != null;
  const nearest = useNearestDestination(
    !operatorMode ? (location?.latitude ?? null) : null,
    !operatorMode ? (location?.longitude ?? null) : null,
  );

  return (
    <>
      <Section
        title="Identificação"
        description="Como a unidade aparece para o cliente na busca e no voucher."
      >
        {/* Sem `required` nativo: a validação vive no submit (useLocationForm) e
            fala na mesma língua dos outros erros, em vez do balão do navegador. */}
        <Field label="Nome" htmlFor="name" error={errors.name} wide>
          <Input
            id="name"
            value={f.name}
            onChange={(e) => {
              f.setName(e.target.value);
              if (!isEdit && !operatorMode) f.setSlug(slugify(e.target.value));
            }}
            {...errorProps("name", errors.name)}
          />
        </Field>
        <AddressField
          value={{
            address: f.address,
            complement: f.addressComplement,
            latitude: f.latitude,
            longitude: f.longitude,
            placeId: f.googlePlaceId || null,
          }}
          onChange={(next) => {
            f.setAddress(next.address);
            f.setAddressComplement(next.complement);
            f.setLatitude(next.latitude);
            f.setLongitude(next.longitude);
            // O negócio do Google é apartado do endereço: guardo o place_id que a
            // busca trouxe e, só quando o link ainda está vazio, pré-preencho de
            // forma aditiva. Se o parceiro já colou um link próprio, não sobrescrevo.
            f.setGooglePlaceId(next.placeId ?? "");
            if (next.placeId && f.googleMapsUrl.trim() === "") {
              f.setGoogleMapsUrl(googleMapsUrlFromPlaceId(next.placeId));
            }
          }}
        />
        <Field
          label="Google Meu Negócio / Maps"
          htmlFor="google-maps-url"
          wide
          hint="Link do perfil da unidade no Google, com fotos e avaliações. Vem do endereço quando você busca no mapa, e você pode trocar pelo seu."
        >
          <Input
            id="google-maps-url"
            type="url"
            inputMode="url"
            value={f.googleMapsUrl}
            onChange={(e) => f.setGoogleMapsUrl(e.target.value)}
            placeholder="https://maps.google.com/..."
          />
        </Field>
      </Section>

      <Section
        title="Contato"
        description="Por onde a Movepark e o cliente falam com esta unidade."
      >
        <Field label="Telefone" htmlFor="phone">
          <Input id="phone" value={f.phone} onChange={(e) => f.setPhone(e.target.value)} />
        </Field>
        <Field label="E-mail" htmlFor="email">
          <Input
            id="email"
            type="email"
            value={f.email}
            onChange={(e) => f.setEmail(e.target.value)}
          />
          {!f.email.trim() && (
            <p className="mt-1.5 text-caption text-warning" data-testid="location-email-warning">
              Sem e-mail, a unidade só recebe os avisos operacionais (como a proteção de voo) pelo
              painel do Operator.
            </p>
          )}
        </Field>
      </Section>

      <Section
        title="Horário de funcionamento"
        description="Quando a unidade abre. O atendimento usa isso para responder sobre horário e retirada do carro."
      >
        <BusinessHoursField
          is24h={f.is24h}
          onIs24hChange={f.setIs24h}
          hours={f.businessHours}
          onHoursChange={f.setBusinessHours}
        />
        <Field
          label="Tolerância na saída (min)"
          htmlFor="tolerance-minutes"
          hint="Quanto tempo o cliente pode passar do horário contratado sem contar diária nova. Deixe vazio para não dar tolerância."
        >
          <Input
            id="tolerance-minutes"
            type="number"
            inputMode="numeric"
            min={0}
            value={f.toleranceMinutes}
            onChange={(e) => f.setToleranceMinutes(e.target.value)}
            placeholder="60"
          />
        </Field>
      </Section>

      <Section
        title="Chegada"
        description="O que o cliente precisa saber para achar a entrada e pegar o transfer."
      >
        <Field
          label="Aviso crítico de entrada"
          htmlFor="notice"
          wide
          hint='Destacado em alerta no bloco "Como chegar". Use para o que o cliente erra na chegada.'
        >
          <Textarea
            id="notice"
            value={f.notice}
            onChange={(e) => f.setNotice(e.target.value)}
            placeholder="Ex.: Use a Rua Padre Celestino Pavan. O GPS erra a entrada."
          />
        </Field>
        <Field
          label="Como chegar (passo a passo)"
          htmlFor="directions"
          wide
          hint="O endereço diz onde fica. Aqui você diz como entrar."
        >
          <Textarea
            id="directions"
            value={f.directionsText}
            onChange={(e) => f.setDirectionsText(e.target.value)}
            placeholder="Ex.: Entre pela rua lateral (não pela entrada principal). Recepção coberta à direita."
          />
        </Field>
        {vagas.lista.length > 0 && (
          <div className="flex flex-col gap-4 tablet:col-span-2" data-testid="vagas-chegada">
            <div className="flex flex-col gap-1">
              <h3 className="text-body-md font-semibold text-ink">Como chegar por tipo de vaga</h3>
              <p className="text-caption text-muted">
                Para a vaga que funciona em outro lugar, como um valet com ponto de entrega fora da
                unidade. Preenchido, substitui o texto acima só na página daquela vaga. Vazio, a
                vaga usa o texto da unidade.
              </p>
            </div>
            {vagas.lista.map((v) => (
              <Field key={v.id} label={v.nome} htmlFor={`vaga-chegada-${v.id}`} wide>
                <Textarea
                  id={`vaga-chegada-${v.id}`}
                  value={v.directionsText}
                  maxLength={VAGA_CHEGADA_MAX_CHARS}
                  onChange={(e) => vagas.set(v.id, "directionsText", e.target.value)}
                  placeholder="Vazio: usa o Como chegar da unidade."
                  rows={v.directionsText ? 8 : 2}
                />
              </Field>
            ))}
          </div>
        )}
        <Field
          label="Transfer · frequência (min)"
          htmlFor="shuttle-freq"
          error={errors.shuttleFrequency}
        >
          <Input
            id="shuttle-freq"
            type="number"
            inputMode="numeric"
            min={1}
            value={f.shuttleFrequency}
            onChange={(e) => f.setShuttleFrequency(e.target.value)}
            placeholder="15"
            {...errorProps("shuttle-freq", errors.shuttleFrequency)}
          />
        </Field>
        <Field
          label="Transfer · tempo até o terminal (min)"
          htmlFor="shuttle-terminal"
          error={errors.shuttleToTerminal}
        >
          <Input
            id="shuttle-terminal"
            type="number"
            inputMode="numeric"
            min={1}
            value={f.shuttleToTerminal}
            onChange={(e) => f.setShuttleToTerminal(e.target.value)}
            placeholder="6"
            {...errorProps("shuttle-terminal", errors.shuttleToTerminal)}
          />
        </Field>
      </Section>

      <Section
        title="Fotos"
        description="Sem foto a unidade não entra na busca, então este bloco decide se ela vende."
      >
        {/* id de âncora: o submit rola até aqui quando falta foto. */}
        <div id="photos-field" className="scroll-mt-24 tablet:col-span-2">
          <ImageGalleryField
            label="Fotos da unidade"
            values={f.photos}
            onChange={f.setPhotos}
            onUpload={(file) => uploadCompanyAsset(companyId, "photo", file)}
          />
          {f.photos.length === 0 ? (
            <p className="mt-2 flex items-start gap-1.5 text-caption-sm text-error">
              <WarningCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Suba pelo menos 1 foto. Sem foto, a unidade não entra na busca e não vende.
            </p>
          ) : (
            <p className="mt-2 text-caption-sm text-muted">
              Foto boa atrai mais cliente. Capriche na fachada e nas vagas.
            </p>
          )}
        </div>
        {vagas.lista.length > 0 && (
          <div className="flex flex-col gap-4 tablet:col-span-2" data-testid="vagas-video">
            <div className="flex flex-col gap-1">
              <h3 className="text-body-md font-semibold text-ink">Vídeo por tipo de vaga</h3>
              <p className="text-caption text-muted">
                Link de um vídeo do YouTube. Na página daquela vaga, o vídeo entra no lugar da foto
                grande da galeria. A capa da busca continua sendo a primeira foto da unidade.
              </p>
            </div>
            {vagas.lista.map((v) => (
              <Field
                key={v.id}
                label={v.nome}
                htmlFor={`vaga-video-${v.id}`}
                error={vagas.errors[v.id]}
              >
                <Input
                  id={`vaga-video-${v.id}`}
                  type="text"
                  inputMode="url"
                  value={v.videoUrl}
                  onChange={(e) => vagas.set(v.id, "videoUrl", e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  {...errorProps(`vaga-video-${v.id}`, vagas.errors[v.id])}
                />
              </Field>
            ))}
          </div>
        )}
      </Section>

      <Section
        title="Comodidades"
        description="O que a unidade oferece. Aparece como benefício no card da busca e no detalhe."
      >
        <div className="tablet:col-span-2">
          <AmenityPicker selected={f.amenities} onChange={f.setAmenities} />
        </div>
      </Section>

      <Section
        title="Política de reserva do parceiro"
        description="Regras de cancelamento e reembolso do próprio estacionamento, para a unidade que fecha a reserva no site dele. Entra na FAQ da unidade e nas respostas da Mia. Quando a reserva fecha na Movepark, a política de cancelamento é a da Movepark."
      >
        {/* Rótulo escondido: o título da seção já nomeia o campo na tela, e
            repetir a palavra logo abaixo é ruído. O leitor de tela continua
            recebendo o label. */}
        <Field label={<span className="sr-only">Política de reserva do parceiro</span>} htmlFor="policy" wide>
          <Textarea
            id="policy"
            value={f.reservationPolicy}
            onChange={(e) => f.setReservationPolicy(e.target.value)}
            placeholder="Ex.: Cancelando com 3 dias ou mais de antecedência, o estacionamento devolve 90% do valor."
          />
        </Field>
      </Section>

      <Section
        title="Aviso do estacionamento"
        description="Regra do estacionamento que o cliente precisa saber antes de chegar, como cobrança por mala extra. Sai na página da unidade, na FAQ dela, no checkout, no e-mail de confirmação, no voucher e nas respostas da Mia. Vazio, nada aparece."
      >
        <Field
          label={<span className="sr-only">Aviso do estacionamento</span>}
          htmlFor="partner-notice"
          wide
          hint="Negrito com **texto**, itálico com _texto_, lista começando a linha com - e link com [texto](https://...). Cada linha vira um parágrafo."
        >
          <Textarea
            id="partner-notice"
            value={f.partnerNotice}
            maxLength={AVISO_MAX_CHARS}
            onChange={(e) => f.setPartnerNotice(e.target.value)}
            placeholder="Ex.: **Malas extras são cobradas pelo estacionamento.** A van leva até 2 malas por pessoa."
          />
          <p className="text-right text-caption text-muted" aria-live="polite">
            {f.partnerNotice.length} / {AVISO_MAX_CHARS}
          </p>
        </Field>
        {temAviso(f.partnerNotice) && (
          <div className="tablet:col-span-2" data-testid="partner-notice-preview">
            <p className="mb-1.5 text-caption font-semibold text-ink">Como o cliente vai ver</p>
            <div className="rounded-md border border-hairline bg-surface-soft p-4">
              <MarkdownRestrito
                markdown={f.partnerNotice}
                className="text-body-md text-body"
              />
            </div>
          </div>
        )}
      </Section>

      {!operatorMode && (
        <Section
          title="Catálogo Movepark"
          description="Campos que a equipe Movepark controla. O parceiro não vê este bloco."
        >
          <Field label="Slug" htmlFor="slug">
            <Input
              id="slug"
              required
              value={f.slug}
              onChange={(e) => f.setSlug(slugify(e.target.value))}
            />
          </Field>
          <Field label="Status" htmlFor="status">
            <Select value={f.status} onValueChange={(v) => f.setStatus(v as StatusField)}>
              <SelectTrigger id="status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Ativa</SelectItem>
                {/* Rascunho (16/09/2026): fora da busca e da URL pública para todo mundo, menos
                    para as contas marcadas como testador em Usuários (e hub_admin), que veem e
                    compram como cliente. Voltar para Ativa publica de novo, se a unidade tem
                    foto e a empresa pode receber. */}
                <SelectItem value="draft">Rascunho</SelectItem>
                <SelectItem value="inactive">Inativa</SelectItem>
                <SelectItem value="suspended">Suspensa</SelectItem>
              </SelectContent>
            </Select>
            {f.status === "draft" && (
              <span className="text-caption text-muted">
                Só testadores (Manager › Usuários) veem esta unidade no site.
              </span>
            )}
          </Field>
          <Field label="Fuso horário" htmlFor="tz">
            <Input id="tz" value={f.timezone} onChange={(e) => f.setTimezone(e.target.value)} />
          </Field>
          <Field
            label="Código no sistema de pátio (WPS)"
            htmlFor="external-ref"
            hint="Identifica este lote nos eventos do pátio (placa/ANPR). Deixe vazio se não integra com WPS."
          >
            <Input
              id="external-ref"
              value={f.externalRef}
              onChange={(e) => f.setExternalRef(e.target.value)}
              placeholder="ex: lote-01"
            />
          </Field>
          {/* O botão "Detectar" fica FORA do label: botão dentro de <label> é
              HTML inválido e o clique pode ser reencaminhado ao Select. */}
          <div className="flex flex-col gap-1.5 tablet:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="destination">Destino (âncora de proximidade)</Label>
              {hasGeo && nearest.data && nearest.data !== f.destinationId && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => f.setDestinationId(nearest.data ?? null)}
                >
                  Detectar mais próximo
                </Button>
              )}
            </div>
            {/* `disabled` enquanto a lista não chega, e não é detalhe de UX: sem os itens
                montados o Radix não acha o valor atual, limpa a seleção para "" e o save
                morre com 22P02 numa coluna uuid. Ver `uuidOuNulo` no useLocationForm. */}
            <Select
              disabled={destinations.isLoading}
              value={uuidOuNulo(f.destinationId) ?? NO_DESTINATION}
              onValueChange={(v) => {
                // String vazia não é escolha de ninguém: o item "Nenhum" vale NO_DESTINATION, e
                // um destino de verdade vale o uuid. O `""` só aparece quando o Radix não acha o
                // valor atual entre os itens (lista ainda carregando) e limpa a seleção sozinho,
                // disparando este callback sem interação humana. Ignorar aqui é o que impede o
                // formulário de "decidir" apagar o destino da unidade.
                if (v === "") return;
                f.setDestinationId(v === NO_DESTINATION ? null : uuidOuNulo(v));
              }}
            >
              <SelectTrigger id="destination">
                <SelectValue
                  placeholder={
                    destinations.isLoading ? "Carregando destinos..." : "Selecione um destino"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_DESTINATION}>Nenhum</SelectItem>
                {(destinations.data ?? []).map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.short_name ?? d.name} ({d.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-caption text-muted">
              Usado para ranquear e exibir a distância do lote ao destino. Lotes novos com geo são
              ligados ao mais próximo automaticamente.
            </p>
          </div>
        </Section>
      )}

      {!operatorMode && (
        <Section
          title="Conversão e mídia paga"
          description="Para onde vão a conversão de compra e os eventos desta unidade quando o parceiro roda campanha própria."
        >
          {/* Os dois campos andam juntos (constraint do par no banco). O erro é um só, ancorado
              no id, porque a mensagem já diz qual metade falta. */}
          <Field
            label="ID de conversão do Google Ads"
            htmlFor="ads-conversion-id"
            error={errors.adsConversion}
            hint="Só o número, sem o AW-. Ex.: 17302388529. O AW-17302388529 é o ID da tag do Google, que é outra coisa. Pode colar o snippet inteiro da ação de conversão que o rótulo preenche sozinho."
          >
            <Input
              id="ads-conversion-id"
              value={f.adsConversionId}
              onChange={(e) => f.setAdsConversionId(e.target.value)}
              placeholder="17302388529"
              autoComplete="off"
              spellCheck={false}
              inputMode="numeric"
              {...errorProps("ads-conversion-id", errors.adsConversion)}
            />
          </Field>
          <Field
            label="Rótulo da conversão do Google Ads"
            htmlFor="ads-conversion-label"
            hint="A parte depois da barra no snippet. Fica em branco quando a unidade não tem conta própria."
          >
            <Input
              id="ads-conversion-label"
              value={f.adsConversionLabel}
              onChange={(e) => f.setAdsConversionLabel(e.target.value)}
              placeholder="AbCdEfGhIjKlMnOpQrSt"
              autoComplete="off"
              spellCheck={false}
            />
          </Field>
          <p className="text-caption text-muted tablet:col-span-2">
            Com os dois preenchidos, cada compra confirmada nesta unidade registra uma conversão na
            conta de Google Ads do parceiro. Nada muda no GTM: a tag genérica lê daqui.
          </p>
          <Field
            label="ID do GA4 do parceiro"
            htmlFor="ga4-measurement-id"
            error={errors.ga4MeasurementId}
            hint="O ID da métrica do fluxo da Web, que começa com G-. Ex.: G-AB12CD34EF. Fica em Administrador › Fluxos de dados, no GA4 do parceiro."
          >
            <Input
              id="ga4-measurement-id"
              value={f.ga4MeasurementId}
              onChange={(e) => f.setGa4MeasurementId(e.target.value)}
              placeholder="G-AB12CD34EF"
              autoComplete="off"
              spellCheck={false}
              {...errorProps("ga4-measurement-id", errors.ga4MeasurementId)}
            />
          </Field>
          <p className="text-caption text-muted tablet:col-span-2">
            Com o ID preenchido, o GA4 do parceiro recebe uma cópia dos eventos desta unidade, da
            visita à ficha até a compra, sem e-mail nem telefone do cliente. O GA4 da Movepark
            continua recebendo tudo.
          </p>
        </Section>
      )}
    </>
  );
}
