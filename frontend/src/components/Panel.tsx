import { useId, type ReactNode } from 'react';

type Props = {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
};

/** A white, rounded panel with an optional heading. */
export function Panel({ title, subtitle, actions, className, children }: Props) {
  const headingId = useId();
  return (
    <section
      className={['panel', className].filter(Boolean).join(' ')}
      aria-labelledby={title ? headingId : undefined}
    >
      {(title || actions) && (
        <div className="panel__head">
          <div>
            {title && <h2 id={headingId}>{title}</h2>}
            {subtitle && <p className="panel__sub">{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}
