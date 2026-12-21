import type { ReactNode } from 'react';
import { GameButton } from './GameButton';

interface ModalShellProps {
  eyebrow: string;
  title: string;
  ariaLabel: string;
  onBack: () => void;
  backLabel?: string;
  className?: string;
  children: ReactNode;
}

export function ModalShell({
  eyebrow,
  title,
  ariaLabel,
  onBack,
  backLabel = 'Back',
  className = '',
  children
}: ModalShellProps) {
  return (
    <div
      className={`menu-card menu-subpanel dv-modal ${className}`.trim()}
      role="dialog"
      aria-label={ariaLabel}
    >
      <div className="menu-header-row dv-modal-header">
        <div>
          <div className="hud-eyebrow">{eyebrow}</div>
          <h2 className="menu-title">{title}</h2>
        </div>
        <GameButton variant="ghost" onClick={onBack}>
          {backLabel}
        </GameButton>
      </div>
      {children}
    </div>
  );
}
