import type { ReactNode } from 'react';

type Props = {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  full?: boolean;
  /** For a control that isn't a native input, such as a picker, so the label isn't a <label for>. */
  asGroup?: boolean;
  children: ReactNode;
};

/** A labeled form field with its error under it. Use `fieldAria` on the control to link the two. */
export function Field({ id, label, required, error, hint, full, children }: Props) {
  return (
    <div className={full ? 'field field--full' : 'field'} data-invalid={error ? 'true' : undefined}>
      <span className="field__label-row">
        <label htmlFor={id}>{label}</label>
        {required && (
          <span className="field__required" aria-hidden="true">
            *
          </span>
        )}
      </span>
      {children}
      {hint && !error && (
        <span className="field__hint" id={`${id}-hint`}>
          {hint}
        </span>
      )}
      {error && (
        <span className="field__error" id={`${id}-error`} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

/** The attributes that tie a control to its label's error and hint. */
export function fieldAria(id: string, error?: string, hint?: string, required?: boolean) {
  return {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-error` : hint ? `${id}-hint` : undefined,
    'aria-required': required || undefined,
  } as const;
}

/**
 * Copy the server's field errors onto the fields the form shows errors for. Returns true only if
 * there were errors and every one of them landed on a shown field. Otherwise the caller should
 * also say what went wrong, so an error is never set on a field that can't display it.
 */
export function applyServerErrors(
  fieldErrors: Record<string, string>,
  setError: (field: never, error: { type: string; message: string }) => void,
  shown: readonly string[],
  rename: Record<string, string> = {},
): boolean {
  const entries = Object.entries(fieldErrors);
  let allShown = entries.length > 0;
  for (const [field, message] of entries) {
    const name = rename[field] ?? field;
    if (shown.includes(name)) setError(name as never, { type: 'server', message });
    else allShown = false;
  }
  return allShown;
}
