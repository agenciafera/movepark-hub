import * as React from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useManagerLocations } from "@/features/locations/api";
import {
  alternarUnidade,
  empresas,
  escolherEmpresa,
  estadoDoEstacionamento,
  unidadesDaEmpresa,
} from "./estacionamento.logic";

type Props = { value: string[]; onChange: (ids: string[]) => void };

/**
 * De qual estacionamento são os clientes da campanha. Escolhe a empresa (todas as unidades dela já
 * vêm marcadas) e, se quiser, desmarca unidades. Unidade de outra empresa nunca entra junto: o
 * banco recusa, e a tela evita o erro antes (docs/specs/marketing-automation.md § 7.5).
 */
export function EscolhaDoEstacionamento({ value, onChange }: Props) {
  const { data } = useManagerLocations();
  const opcoes = React.useMemo(() => data ?? [], [data]);
  const estado = estadoDoEstacionamento(value, opcoes);
  const empresa = estado.tipo === "uma" ? estado.empresa : "";
  const unidades = empresa ? unidadesDaEmpresa(empresa, opcoes) : [];

  return (
    <div className="flex flex-col gap-2">
      <Label>Estacionamento</Label>
      <Select value={empresa} onValueChange={(e) => onChange(escolherEmpresa(e, opcoes))}>
        <SelectTrigger>
          <SelectValue placeholder="Escolha a empresa" />
        </SelectTrigger>
        <SelectContent>
          {empresas(opcoes).map((e) => (
            <SelectItem key={e} value={e}>
              {e}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {unidades.length > 1 && (
        <div className="flex flex-col gap-1.5 pt-1">
          {unidades.map((u) => (
            <label key={u.id} className="flex items-center gap-2 text-body-sm text-ink">
              <Checkbox
                checked={value.includes(u.id)}
                onCheckedChange={() => onChange(alternarUnidade(value, u.id, opcoes))}
              />
              {u.name}
            </label>
          ))}
        </div>
      )}

      {estado.tipo === "vazio" && (
        <p className="text-caption-sm text-amber-800">
          Sem estacionamento a campanha não executa: ela pegaria clientes de todos.
        </p>
      )}
      {estado.tipo === "mista" && (
        <p className="text-caption-sm text-rose-700">
          As unidades são de empresas diferentes ({estado.empresas.join(" e ")}). Escolha uma empresa.
        </p>
      )}
      {estado.tipo === "uma" && (
        <p className="text-caption-sm text-muted">
          Só clientes de {estado.empresa} entram, e as mensagens usam os dados de compra de lá.
        </p>
      )}
    </div>
  );
}
