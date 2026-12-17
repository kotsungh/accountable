/**
 * The value of a role token, such as "--inverse-line", for chart libraries that set colors as
 * SVG attributes, where CSS variables can't be used. Charts still name colors by role.
 */
export function token(name: string, fallback = 'currentColor'): string {
  if (typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}
