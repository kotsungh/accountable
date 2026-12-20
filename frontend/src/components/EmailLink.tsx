/** A mailto link that may break after the "@" when its column is narrow, such as beside the
 *  Copilot's panel. An address has no other place to wrap, so it would widen its table. */
export function EmailLink({ email }: { email: string }) {
  const at = email.indexOf('@');
  return (
    <a href={`mailto:${email}`}>
      {at < 0 ? (
        email
      ) : (
        <>
          {email.slice(0, at + 1)}
          <wbr />
          {email.slice(at + 1)}
        </>
      )}
    </a>
  );
}
