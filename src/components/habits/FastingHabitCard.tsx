import React, { useEffect, useState } from 'react';
import { FastingPlanId, FastingSession, HabitLogEntry } from '../../types';
import { computeFastingProgress, FASTING_PLANS } from '../../services/habits';
import { CheckCircle2, Play, Square, Timer } from 'lucide-react';

interface FastingHabitCardProps {
  session: FastingSession | null;
  habitLogs: HabitLogEntry[];
  onStartFasting: (planId: FastingPlanId, targetHours: number) => void;
  onStopFasting: () => void;
}

export const FastingHabitCard: React.FC<FastingHabitCardProps> = ({
  session,
  habitLogs,
  onStartFasting,
  onStopFasting
}) => {
  const [selectedPlan, setSelectedPlan] = useState<FastingPlanId>(session?.planId ?? '16:8');
  const [customHours, setCustomHours] = useState<string>(
    session?.planId === 'custom' ? String(session.targetHours) : '20'
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (session?.isActive) {
      setSelectedPlan(session.planId);
    }
  }, [session]);

  useEffect(() => {
    if (!session?.isActive) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [session?.isActive, session?.startTime]);

  const activePlanObj = FASTING_PLANS.find((p) => p.id === selectedPlan) ?? FASTING_PLANS[0];
  const targetHours =
    selectedPlan === 'custom'
      ? Math.min(72, Math.max(1, Number(customHours) || 16))
      : activePlanObj.fastingHours;

  const progress = session?.isActive ? computeFastingProgress(session, nowMs) : null;
  const lastFast = habitLogs.find((e) => e.type === 'fasting_hours');

  return (
    <article
      data-testid="habit-card-fasting"
      className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-violet-500/15 text-violet-400 border border-violet-500/30">
            <Timer className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Jejum Intermitente
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {session?.isActive
                ? `Plano ${session.planId} (${session.targetHours}h)`
                : lastFast
                  ? `Último jejum: ${lastFast.value.toFixed(1)}h`
                  : 'Escolha um plano e inicie'}
            </p>
          </div>
        </div>

        {session?.isActive ? (
          <button
            type="button"
            onClick={onStopFasting}
            data-testid="fasting-stop-btn"
            className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-500 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <Square className="w-3.5 h-3.5 fill-current" /> Encerrar
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onStartFasting(selectedPlan, targetHours)}
            data-testid="fasting-start-btn"
            className="px-3 py-1.5 rounded-xl bg-violet-500 hover:bg-violet-600 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-current" /> Iniciar
          </button>
        )}
      </div>

      {/* Seletor de planos (quando inativo) ou Cronômetro (quando ativo) */}
      {session?.isActive && progress ? (
        <div className="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
          <div className="flex items-baseline justify-between">
            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Decorrido
              </span>
              <span
                data-testid="fasting-elapsed"
                className="text-xl font-extrabold font-mono text-violet-600 dark:text-violet-300"
              >
                {progress.elapsedFormatted}
              </span>
            </div>
            <div className="text-right">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {progress.isGoalReached ? 'Meta atingida!' : 'Restante'}
              </span>
              <span className="text-sm font-bold font-mono text-slate-700 dark:text-slate-300 inline-flex items-center gap-1">
                {progress.isGoalReached ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" /> {progress.progressPct}%
                  </>
                ) : (
                  progress.remainingFormatted
                )}
              </span>
            </div>
          </div>

          <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-violet-500 transition-all duration-500"
              style={{ width: `${progress.progressPct}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Início:{' '}
            {new Date(session.startTime).toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit'
            })}{' '}
            • Meta:{' '}
            {new Date(progress.estimatedEndTime).toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit'
            })}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-4 gap-1.5">
            {FASTING_PLANS.map((plan) => {
              const active = selectedPlan === plan.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setSelectedPlan(plan.id)}
                  data-testid={`fasting-plan-${plan.id}`}
                  className={`py-2 px-1.5 rounded-xl border text-xs font-bold transition-colors ${
                    active
                      ? 'bg-violet-500/15 border-violet-500 text-violet-600 dark:text-violet-300'
                      : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                  }`}
                >
                  {plan.label}
                </button>
              );
            })}
          </div>
          {selectedPlan === 'custom' && (
            <div className="flex items-center gap-2">
              <label htmlFor="fasting-custom-hours" className="text-xs text-slate-500 dark:text-slate-400">
                Horas de jejum:
              </label>
              <input
                id="fasting-custom-hours"
                type="number"
                min={1}
                max={72}
                value={customHours}
                onChange={(e) => setCustomHours(e.target.value)}
                className="w-20 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white"
              />
            </div>
          )}
        </div>
      )}
    </article>
  );
};
