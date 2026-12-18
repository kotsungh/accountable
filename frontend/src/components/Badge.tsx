import type { CSSProperties, ReactNode } from 'react';

type Tone = 'late' | 'upcoming' | 'done' | 'neutral';

type Props = {
  children: ReactNode;
  tone?: Tone;
  /** Role colors for the tint and the text, such as a stage's. */
  colors?: { tint: string; ink: string };
  className?: string;
};

export function Badge({ children, tone = 'neutral', colors, className }: Props) {
  const style = colors
    ? ({ '--badge-tint': colors.tint, '--badge-ink': colors.ink } as CSSProperties)
    : undefined;
  return (
    <span
      className={['badge', tone !== 'neutral' && `badge--${tone}`, className]
        .filter(Boolean)
        .join(' ')}
      style={style}
    >
      {children}
    </span>
  );
}
