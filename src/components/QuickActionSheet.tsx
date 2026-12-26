import React, { useEffect } from 'react';
import { ChevronRight, FileSpreadsheet, PawPrint, PenLine } from 'lucide-react';

interface QuickActionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onManualWeight: () => void;
  onWeighPet?: () => void;
  onImportOkok?: () => void;
}

export const QuickActionSheet: React.FC<QuickActionSheetProps> = ({
  isOpen,
  onClose,
  onManualWeight,
  onWeighPet,
  onImportOkok,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-action-sheet-title"
      data-testid="quick-action-sheet"
      className="fixed inset-0 z-50 bg-scrim/55 dark:bg-scrim/65 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-surface border border-border rounded-t-3xl sm:rounded-3xl p-4 pb-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-border rounded-full mx-auto" aria-hidden="true" />

        <div className="space-y-1">
          <h2 id="quick-action-sheet-title" className="text-xl font-bold text-text-primary">
            Outras formas de registrar
          </h2>
          <p className="text-sm font-medium text-text-secondary">
            Para quando a balança não estiver por perto.
          </p>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onManualWeight();
            }}
            data-testid="action-manual-weight"
            className="w-full min-h-[56px] p-3 rounded-xl bg-surface hover:bg-bg-app border border-border flex items-center gap-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <div className="w-10 h-10 rounded-xl bg-brand-tint text-brand flex items-center justify-center shrink-0">
              <PenLine className="w-5 h-5" strokeWidth={2} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold text-text-primary">Digitar peso</p>
              <p className="text-xs font-medium text-text-secondary">
                Métricas estimadas por altura e idade
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-text-muted shrink-0" aria-hidden="true" />
          </button>

          {onWeighPet && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onWeighPet();
              }}
              data-testid="action-weigh-pet"
              className="w-full min-h-[56px] p-3 rounded-xl bg-surface hover:bg-bg-app border border-border flex items-center gap-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <div className="w-10 h-10 rounded-xl bg-warning-tint text-warning flex items-center justify-center shrink-0">
                <PawPrint className="w-5 h-5" strokeWidth={2} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base font-semibold text-text-primary">Pesar um pet</p>
                <p className="text-xs font-medium text-text-secondary">
                  Você com o pet no colo, depois só você
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-text-muted shrink-0" aria-hidden="true" />
            </button>
          )}

          {onImportOkok && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onImportOkok();
              }}
              data-testid="action-import-okok"
              className="w-full min-h-[56px] p-3 rounded-xl bg-surface hover:bg-bg-app border border-border flex items-center gap-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <div className="w-10 h-10 rounded-xl bg-brand-tint text-brand flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5" strokeWidth={2} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base font-semibold text-text-primary">
                  Importar planilha OKOK
                </p>
                <p className="text-xs font-medium text-text-secondary">
                  Arquivos .xls ou .csv
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-text-muted shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          data-testid="quick-action-sheet-close"
          className="w-full min-h-[44px] rounded-xl bg-surface hover:bg-bg-app border border-border text-text-primary text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          Fechar
        </button>
      </div>
    </div>
  );
};
