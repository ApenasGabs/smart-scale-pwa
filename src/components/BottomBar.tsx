import React from 'react';
import { MoreHorizontal, Scale } from 'lucide-react';
import { PageContainer } from './PageContainer';

export interface BottomBarProps {
  onStartWeighing: () => void;
  onOpenMoreActions: () => void;
  primaryLabel?: string;
  moreActionsLabel?: string;
}

/**
 * Home action dock positioned above BottomNav.
 * Applies `.glass-surface` to the dock container only; action buttons remain 100% opaque.
 */
export const BottomBar: React.FC<BottomBarProps> = ({
  onStartWeighing,
  onOpenMoreActions,
  primaryLabel = 'Pesar agora',
  moreActionsLabel = 'Outras formas de registrar',
}) => {
  return (
    <div
      data-testid="bottom-bar"
      className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] inset-x-0 z-30 bg-bg-app glass-surface border-t border-border py-2.5 transition-colors"
    >
      <PageContainer className="flex items-center gap-2">
        <button
          type="button"
          onClick={onStartWeighing}
          data-testid="cta-start-weighing"
          className="flex-1 min-h-[52px] px-4 rounded-[14px] bg-brand text-on-brand text-base font-bold flex items-center justify-center gap-2 transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <Scale className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
          {primaryLabel}
        </button>

        <button
          type="button"
          onClick={onOpenMoreActions}
          data-testid="cta-more-actions"
          aria-label={moreActionsLabel}
          className="min-w-[52px] min-h-[52px] rounded-[14px] bg-surface border border-border text-text-primary flex items-center justify-center hover:bg-bg-app transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <MoreHorizontal className="w-6 h-6" strokeWidth={2} aria-hidden="true" />
        </button>
      </PageContainer>
    </div>
  );
};
