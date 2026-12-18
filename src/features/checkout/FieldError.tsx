/** Mensagem de erro embaixo do campo. O `id` é o alvo do `aria-describedby` do campo. */
export function FieldError({ id, message }: { id: string; message?: string | null }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-caption-sm text-error">
      {message}
    </p>
  );
}
