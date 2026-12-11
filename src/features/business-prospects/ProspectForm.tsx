import * as React from "react";
import { useController, useForm, type Control, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAdminDestinations } from "@/features/destinations/api";
import { useProspectTeam } from "./api";
import { personLabel } from "./prospectKanban.logic";
import { cnpjMask } from "@/lib/masks";
import { cn } from "@/lib/utils";
import { prospectStatusLabel } from "./prospectStatusLabels";
import {
  PROSPECT_STATUSES,
  prospectFormSchema,
  type ProspectFormValues,
} from "./prospectForm.logic";

type Name = FieldPath<ProspectFormValues>;
type C = Control<ProspectFormValues>;

/** Radix Select não aceita item com valor "", então "não informado" usa este marcador. */
const VAZIO = "_";

function Field({
  label,
  error,
  className,
  children,
}: {
  label: string;
  error?: string;
  className?: string;
  children: (a: {
    id: string;
    "aria-describedby"?: string;
    "aria-invalid"?: boolean;
  }) => React.ReactNode;
}) {
  const id = React.useId();
  const errorId = `${id}-erro`;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        "aria-describedby": error ? errorId : undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {error && (
        <span id={errorId} className="text-caption text-error">
          {error}
        </span>
      )}
    </div>
  );
}

function TextField({
  control,
  name,
  label,
  mask,
  type,
  className,
}: {
  control: C;
  name: Name;
  label: string;
  mask?: (v: string) => string;
  type?: string;
  className?: string;
}) {
  const { field, fieldState } = useController({ control, name });
  return (
    <Field label={label} error={fieldState.error?.message} className={className}>
      {(a) => (
        <Input
          {...a}
          type={type}
          name={field.name}
          value={(field.value as string) ?? ""}
          onBlur={field.onBlur}
          onChange={(e) => field.onChange(mask ? mask(e.target.value) : e.target.value)}
        />
      )}
    </Field>
  );
}

function LongTextField({
  control,
  name,
  label,
  rows = 3,
}: {
  control: C;
  name: Name;
  label: string;
  rows?: number;
}) {
  const { field } = useController({ control, name });
  return (
    <Field label={label} className="col-span-2">
      {(a) => (
        <Textarea
          {...a}
          name={field.name}
          rows={rows}
          value={(field.value as string) ?? ""}
          onBlur={field.onBlur}
          onChange={(e) => field.onChange(e.target.value)}
        />
      )}
    </Field>
  );
}

function SelectField({
  control,
  name,
  label,
  options,
}: {
  control: C;
  name: Name;
  label: string;
  options: Array<{ value: string; label: string }>;
}) {
  const { field } = useController({ control, name });
  const value = (field.value as string) || VAZIO;
  return (
    <Field label={label}>
      {(a) => (
        <Select value={value} onValueChange={(v) => field.onChange(v === VAZIO ? "" : v)}>
          <SelectTrigger {...a}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map((o) => (
              <SelectItem key={o.value} value={o.value || VAZIO}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </Field>
  );
}

const TRI = [
  { value: "", label: "Não informado" },
  { value: "sim", label: "Sim" },
  { value: "nao", label: "Não" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-sm border border-hairline p-4">
      <legend className="px-1 text-title-sm text-ink">{title}</legend>
      <div className="grid grid-cols-2 gap-x-4 gap-y-4">{children}</div>
    </fieldset>
  );
}

type Props = {
  defaultValues: ProspectFormValues;
  submitLabel: string;
  saving?: boolean;
  onSubmit: (values: ProspectFormValues) => void | Promise<void>;
  onCancel: () => void;
};

export function ProspectForm({ defaultValues, submitLabel, saving, onSubmit, onCancel }: Props) {
  const form = useForm<ProspectFormValues>({
    resolver: zodResolver(prospectFormSchema),
    defaultValues,
  });
  const { control } = form;
  const { data: destinations } = useAdminDestinations();
  const { data: team } = useProspectTeam();

  // A RPC não apaga destino já gravado (usa coalesce), então "Sem destino" só aparece enquanto
  // o lead não tem um.
  const destinationOptions = [
    ...(defaultValues.destination_id ? [] : [{ value: "", label: "Sem destino" }]),
    ...(destinations ?? []).map((d) => ({ value: d.id, label: d.name })),
  ];

  const responsibleOptions = [
    { value: "", label: "Sem responsável" },
    ...(team ?? []).map((m) => ({ value: m.user_id, label: personLabel(m.full_name, m.email) })),
  ];

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(onSubmit)}
      className="flex flex-col gap-6"
      aria-label="Dados do lead"
    >
      <Section title="Empresa">
        <TextField control={control} name="nome_fantasia" label="Nome fantasia" />
        <TextField control={control} name="razao_social" label="Razão social" />
        <TextField control={control} name="cnpj" label="CNPJ" mask={cnpjMask} />
        <TextField control={control} name="situacao_cadastral" label="Situação cadastral" />
        <TextField control={control} name="data_abertura" label="Data de abertura" type="date" />
        <SelectField
          control={control}
          name="status"
          label="Etapa"
          options={PROSPECT_STATUSES.map((s) => ({ value: s, label: prospectStatusLabel[s] }))}
        />
        <SelectField
          control={control}
          name="responsible_id"
          label="Responsável"
          options={responsibleOptions}
        />
        <TextField control={control} name="aeroporto" label="Aeroporto (sigla)" />
        <SelectField
          control={control}
          name="destination_id"
          label="Destino no site"
          options={destinationOptions}
        />
      </Section>

      <Section title="Localização">
        <TextField control={control} name="endereco" label="Endereço" className="col-span-2" />
        <TextField control={control} name="endereco_no_cnpj" label="Endereço no CNPJ" />
        <SelectField
          control={control}
          name="endereco_cnpj_bate"
          label="Endereço bate com CNPJ"
          options={TRI}
        />
      </Section>

      <Section title="Contato">
        <TextField control={control} name="whatsapp_comercial" label="WhatsApp comercial" />
        <TextField control={control} name="tel_cnpj" label="Telefone do CNPJ" />
        <TextField control={control} name="email" label="E-mail" />
        <SelectField
          control={control}
          name="tel_cnpj_difere_do_site"
          label="Tel. CNPJ difere do site"
          options={TRI}
        />
        <TextField control={control} name="site" label="Site" />
        <TextField control={control} name="nota_google" label="Nota Google" />
      </Section>

      <Section title="Sócio / Decisor">
        <TextField control={control} name="socio_admin" label="Sócio administrador" />
        <TextField control={control} name="linkedin_socio" label="LinkedIn" />
        <LongTextField
          control={control}
          name="outras_empresas_socio"
          label="Outras empresas do sócio"
          rows={2}
        />
        <SelectField
          control={control}
          name="candidato_contato_direto_decisor"
          label="Candidato a contato direto"
          options={TRI}
        />
        <SelectField
          control={control}
          name="ja_mapeado_antes"
          label="Já mapeado antes"
          options={TRI}
        />
      </Section>

      <Section title="Abordagem">
        <LongTextField
          control={control}
          name="mensagem_sugerida"
          label="Mensagem sugerida"
          rows={5}
        />
        <LongTextField control={control} name="fontes" label="Fontes" rows={2} />
        <LongTextField control={control} name="observacoes" label="Observações" rows={3} />
      </Section>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Salvando..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
