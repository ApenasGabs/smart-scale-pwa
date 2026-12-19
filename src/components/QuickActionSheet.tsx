import React from 'react';
import { HabitLogType } from '../types';
import { Clock, Droplets, Flame, PawPrint, PenLine, Radio, Ruler, X } from 'lucide-react';

interface QuickActionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onWeighNow: () => void;
  onManualWeight: () => void;
  onWeighPet?: () => void;
  onLogHabit: (type: HabitLogType) => void;
  onOpenFasting?: () => void;
}

export const QuickActionSheet: React.FC<QuickActionSheetProps> = ({
  isOpen,
  onClose,
  onWeighNow,
  onManualWeight,
  onWeighPet,
  onLogHabit,
  onOpenFasting
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ações rápidas"
      data-testid="quick-action-sheet"
      className="fixed inset-0 z-50 bg-slate-950/80 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">Novo Registro</h2>
            <p className="text-xs text-slate-400">Escolha o que deseja registrar agora</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar menu de ações"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onWeighNow();
            }}
            data-testid="action-weigh-now"
            className="w-full p-3.5 rounded-2xl bg-brand-500/15 hover:bg-brand-500/25 border border-brand-500/40 flex items-center gap-3 text-left transition-colors"
          >
            <div className="p-2.5 rounded-xl bg-brand-500 text-slate-950 shrink-0">
              <Radio className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Pesar agora</p>
              <p className="text-xs text-slate-300">Conectar via Bluetooth BLE ou simular pesagem</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onManualWeight();
            }}
            data-testid="action-manual-weight"
            className="w-full p-3.5 rounded-2xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 flex items-center gap-3 text-left transition-colors"
          >
            <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
              <PenLine className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Registro manual de peso</p>
              <p className="text-xs text-slate-400">Digitar peso e calcular métricas corporais</p>
            </div>
          </button>

          {onWeighPet && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onWeighPet();
              }}
              data-testid="action-weigh-pet"
              className="w-full p-3.5 rounded-2xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/35 flex items-center gap-3 text-left transition-colors"
            >
              <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
                <PawPrint className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">Pesar Pet (2 etapas)</p>
                <p className="text-xs text-slate-300">
                  1º você segurando o pet • 2º você sozinho (tara automática)
                </p>
              </div>
            </button>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onLogHabit('water_ml');
              }}
              data-testid="action-log-water"
              className="p-3 rounded-2xl bg-slate-800/70 hover:bg-slate-800 border border-slate-700/80 flex flex-col items-center gap-1.5 text-center transition-colors"
            >
              <Droplets className="w-5 h-5 text-sky-400" />
              <span className="text-xs font-semibold text-slate-200">Registrar água</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onLogHabit('waist_cm');
              }}
              data-testid="action-log-waist"
              className="p-3 rounded-2xl bg-slate-800/70 hover:bg-slate-800 border border-slate-700/80 flex flex-col items-center gap-1.5 text-center transition-colors"
            >
              <Ruler className="w-5 h-5 text-brand-400" />
              <span className="text-xs font-semibold text-slate-200">Cintura & Medidas</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFasting?.();
              }}
              data-testid="action-log-fasting"
              className="p-3 rounded-2xl bg-slate-800/70 hover:bg-slate-800 border border-slate-700/80 flex flex-col items-center gap-1.5 text-center transition-colors"
            >
              <Clock className="w-5 h-5 text-violet-400" />
              <span className="text-xs font-semibold text-slate-200">Jejum</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onLogHabit('calories_kcal');
              }}
              data-testid="action-log-calories"
              className="p-3 rounded-2xl bg-slate-800/70 hover:bg-slate-800 border border-slate-700/80 flex flex-col items-center gap-1.5 text-center transition-colors"
            >
              <Flame className="w-5 h-5 text-amber-400" />
              <span className="text-xs font-semibold text-slate-200">Calorias</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
