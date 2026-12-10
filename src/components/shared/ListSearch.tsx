import { MagnifyingGlass } from "@phosphor-icons/react";
import { Input } from "@/components/ui/input";

/** Campo de busca das listagens, com a lupa. O rótulo acessível é obrigatório. */
export function ListSearch({
  value,
  onChange,
  placeholder,
  label,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  className?: string;
}) {
  return (
    <div className={`relative w-full tablet:w-72 ${className ?? ""}`}>
      <MagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={16} />
      <Input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="pl-9"
      />
    </div>
  );
}
