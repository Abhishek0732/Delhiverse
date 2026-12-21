import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type GameButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'rail';

interface GameButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: GameButtonVariant;
  active?: boolean;
  children: ReactNode;
}

export function GameButton({
  variant = 'secondary',
  active = false,
  className = '',
  type = 'button',
  children,
  ...rest
}: GameButtonProps) {
  return (
    <button
      type={type}
      className={`dv-btn dv-btn-${variant} ${active ? 'is-active' : ''} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}
