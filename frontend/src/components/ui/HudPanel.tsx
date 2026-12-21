import type { HTMLAttributes, ReactNode } from 'react';

interface HudPanelProps extends HTMLAttributes<HTMLDivElement> {
  framed?: boolean;
  children: ReactNode;
}

export function HudPanel({
  framed = false,
  className = '',
  children,
  ...rest
}: HudPanelProps) {
  return (
    <div
      className={`hud-card dv-panel ${framed ? 'dv-panel-framed' : ''} ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
}
