import React from 'react';
import { ChevronLeft } from 'lucide-react';

export interface BackButtonProps {
  onClick: () => void;
  ariaLabel?: string;
  className?: string;
  testId?: string;
}

/**
 * Standardized accessible back button (>= 44x44px) using semantic Light/Dark tokens.
 * Never applies glass translucency because interactive buttons stay 100% opaque.
 */
export const BackButton: React.FC<BackButtonProps> = ({
  onClick,
  ariaLabel = 'Voltar',
  className = '',
  testId = 'back-button',
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      data-testid={testId}
      className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-surface border border-border flex items-center justify-center text-text-primary hover:bg-bg-app transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${className}`.trim()}
    >
      <ChevronLeft className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
    </button>
  );
};
