import React, { useEffect, useState } from 'react';
import {
  CircumferenceType,
  FastingPlanId,
  FastingSession,
  HabitLogEntry,
  HabitLogType,
  HeightUnit,
  MealType
} from '../types';
import {
  CIRCUMFERENCE_META,
  CIRCUMFERENCE_TYPES,
  computeFastingProgress,
  convertCircumferenceFromCm,
  convertCircumferenceToCm,
  FASTING_PLANS,
  getCircumferenceUnitLabel,
  isCircumferenceType,
  MEAL_META
} from '../services/habits';
import { Droplets, Flame, Play, Ruler, Square, Timer, X } from 'lucide-react';

export type HabitModalMode = HabitLogType | 'fasting';

interface HabitQuickLogModalProps {
  habitType: HabitModalMode | null;
  userId: string;
  heightUnit?: HeightUnit;
  initialMeal?: MealType;
  fastingSession?: FastingSession | null;
  onClose: () => void;
  onSaveHabit: (entry: HabitLogEntry) => void;
  onStartFasting?: (planId: FastingPlanId, targetHours: number) => void;
  onStopFasting?: () => void;
}

const MEAL_ORDER: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export const HabitQuickLogModal: React.FC<HabitQuickLogModalProps> = ({
  habitType,
  userId,
  heightUnit = 'cm',
  initialMeal = 'lunch',
  fastingSession = null,
  onClose,
  onSaveHabit,
  onStartFasting,
  onStopFasting
}) => {
  const [valueInput, setValueInput] = useState('');
  const [selectedCircumference, setSelectedCircumference] = useState<CircumferenceType>('waist_cm');
  const [selectedMeal, setSelectedMeal] = useState<MealType>(initialMeal);
  const [selectedPlan, setSelectedPlan] = useState<FastingPlanId>('16:8');
  const [customFastingHours, setCustomFastingHours] = useState('16');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!habitType) return;
    setError(null);
    if (habitType === 'water_ml') {
      setValueInput('250');
    } else if (isCircumferenceType(habitType)) {
      setSelectedCircumference(habitType);
      const defCm = CIRCUMFERENCE_META[habitType].defaultCm;
      setValueInput(convertCircumferenceFromCm(defCm, heightUnit).toFixed(1));
    } else if (habitType === 'calories_kcal') {
      setSelectedMeal(initialMeal);
      setValueInput(String(MEAL_META[initialMeal].defaultKcal));
    } else if (habitType === 'fasting') {
      setSelectedPlan(fastingSession?.planId ?? '16:8');
      if (fastingSession?.planId === 'custom') {
        setCustomFastingHours(String(fastingSession.targetHours));
      }
    }
  }, [habitType, heightUnit, initialMeal, fastingSession]);

  if (!habitType) return null;

  const isMeasurement = isCircumferenceType(habitType);
  const isFasting = habitType === 'fasting';

  const handleSelectCircumference = (type: CircumferenceType) => {
    setSelectedCircumference(type);
    const defCm = CIRCUMFERENCE_META[type].defaultCm;
    setValueInput(convertCircumferenceFromCm(defCm, heightUnit).toFixed(1));
    setError(null);
  };

  const handleSelectMeal = (meal: MealType) => {
    setSelectedMeal(meal);
    setValueInput(String(MEAL_META[meal].defaultKcal));
    setError(null);
  };

  const getTitle = (): string => {
    if (habitType === 'water_ml') return 'Registrar Água';
    if (isMeasurement) return 'Registrar Medida Corporal';
    if (habitType === 'calories_kcal') return 'Registrar Calorias';
    return 'Jejum Intermitente';
  };

  const getBounds = () => {
    if (habitType === 'water_ml') {
      return { unit: 'ml', step: '50', min: 50, max: 5000 };
    }
    if (isMeasurement) {
      const meta = CIRCUMFERENCE_META[selectedCircumference];
      const unit = getCircumferenceUnitLabel(heightUnit);
      const min = Number(convertCircumferenceFromCm(meta.minCm, heightUnit).toFixed(1));
      const max = Number(convertCircumferenceFromCm(meta.maxCm, heightUnit).toFixed(1));
      return { unit, step: '0.1', min, max };
    }
    return { unit: 'kcal', step: '10', min: 10, max: 10000 };
  };

  const bounds = getBounds();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isFasting) {
      if (fastingSession?.isActive) {
        onStopFasting?.();
      } else {
        const planObj = FASTING_PLANS.find((p) => p.id === selectedPlan) ?? FASTING_PLANS[0];
        const targetHours =
          selectedPlan === 'custom'
            ? Math.min(72, Math.max(1, Number(customFastingHours) || 16))
            : planObj.fastingHours;
        onStartFasting?.(selectedPlan, targetHours);
      }
      onClose();
      return;
    }

    const parsed = Number(valueInput.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < bounds.min || parsed > bounds.max) {
      setError(`Informe um valor entre ${bounds.min} e ${bounds.max} ${bounds.unit}.`);
      return;
    }

    if (habitType === 'water_ml') {
      onSaveHabit({
        id: `habit-${Date.now()}`,
        userId,
        type: 'water_ml',
        value: Math.round(parsed),
        timestamp: new Date().toISOString()
      });
    } else if (isMeasurement) {
      const valueCm = Number(convertCircumferenceToCm(parsed, heightUnit).toFixed(1));
      onSaveHabit({
        id: `habit-${Date.now()}`,
        userId,
        type: selectedCircumference,
        value: valueCm,
        timestamp: new Date().toISOString()
      });
    } else if (habitType === 'calories_kcal') {
      onSaveHabit({
        id: `habit-${Date.now()}`,
        userId,
        type: 'calories_kcal',
        value: Math.round(parsed),
        meal: selectedMeal,
        timestamp: new Date().toISOString()
      });
    }

    onClose();
  };

  const fastingProgress =
    isFasting && fastingSession?.isActive ? computeFastingProgress(fastingSession) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={getTitle()}
      data-testid="habit-quick-log-modal"
      className="fixed inset-0 z-50 bg-slate-950/80 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {habitType === 'water_ml' && <Droplets className="w-5 h-5 text-sky-400" />}
            {isMeasurement && <Ruler className="w-5 h-5 text-brand-400" />}
            {habitType === 'calories_kcal' && <Flame className="w-5 h-5 text-amber-400" />}
            {isFasting && <Timer className="w-5 h-5 text-violet-400" />}
            <h2 className="text-base font-bold text-white">{getTitle()}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <p className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            {error}
          </p>
        )}

        {/* Atalhos rápidos de água */}
        {habitType === 'water_ml' && (
          <div className="grid grid-cols-3 gap-2">
            {[250, 450, 600].map((ml) => (
              <button
                key={ml}
                type="button"
                onClick={() => setValueInput(String(ml))}
                className={`py-1.5 rounded-xl border text-xs font-bold ${
                  valueInput === String(ml)
                    ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                    : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                {ml} ml
              </button>
            ))}
          </div>
        )}

        {/* Seletor de circunferência */}
        {isMeasurement && (
          <div className="flex flex-wrap gap-1.5">
            {CIRCUMFERENCE_TYPES.map((type) => {
              const active = selectedCircumference === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => handleSelectCircumference(type)}
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold ${
                    active
                      ? 'bg-brand-500/20 border-brand-400 text-brand-300'
                      : 'bg-slate-800 border-slate-700 text-slate-300'
                  }`}
                >
                  {CIRCUMFERENCE_META[type].label}
                </button>
              );
            })}
          </div>
        )}

        {/* Seletor de refeição */}
        {habitType === 'calories_kcal' && (
          <div className="grid grid-cols-4 gap-1.5">
            {MEAL_ORDER.map((mealId) => {
              const active = selectedMeal === mealId;
              return (
                <button
                  key={mealId}
                  type="button"
                  onClick={() => handleSelectMeal(mealId)}
                  className={`py-1.5 rounded-xl border text-xs font-bold ${
                    active
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : 'bg-slate-800 border-slate-700 text-slate-300'
                  }`}
                >
                  {MEAL_META[mealId].label}
                </button>
              );
            })}
          </div>
        )}

        {/* Conteúdo de jejum ou input numérico */}
        {isFasting ? (
          fastingSession?.isActive && fastingProgress ? (
            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 text-center">
              <p className="text-xs text-slate-400">
                Jejum ativo • Plano {fastingSession.planId} ({fastingSession.targetHours}h)
              </p>
              <p className="text-2xl font-extrabold font-mono text-violet-300">
                {fastingProgress.elapsedFormatted}
              </p>
              <p className="text-xs text-slate-400">
                {fastingProgress.isGoalReached
                  ? 'Meta atingida!'
                  : `Restam ${fastingProgress.remainingFormatted}`}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-1.5">
                {FASTING_PLANS.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlan(plan.id)}
                    className={`py-2 rounded-xl border text-xs font-bold ${
                      selectedPlan === plan.id
                        ? 'bg-violet-500/20 border-violet-400 text-violet-300'
                        : 'bg-slate-800 border-slate-700 text-slate-300'
                    }`}
                  >
                    {plan.label}
                  </button>
                ))}
              </div>
              {selectedPlan === 'custom' && (
                <div>
                  <label htmlFor="modal-fasting-hours" className="block text-xs font-semibold text-slate-300 mb-1">
                    Duração (horas)
                  </label>
                  <input
                    id="modal-fasting-hours"
                    type="number"
                    min={1}
                    max={72}
                    value={customFastingHours}
                    onChange={(e) => setCustomFastingHours(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono text-base focus:outline-none focus:border-violet-500"
                  />
                </div>
              )}
            </div>
          )
        ) : (
          <div>
            <label htmlFor="habit-value-input" className="block text-xs font-semibold text-slate-300 mb-1">
              Valor ({bounds.unit})
            </label>
            <input
              id="habit-value-input"
              type="number"
              step={bounds.step}
              min={bounds.min}
              max={bounds.max}
              required
              value={valueInput}
              onChange={(e) => setValueInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono text-base focus:outline-none focus:border-brand-500"
            />
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className={`flex-1 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 ${
              isFasting && fastingSession?.isActive
                ? 'bg-rose-500 hover:bg-rose-600 text-white'
                : 'bg-brand-500 hover:bg-brand-600 text-slate-950'
            }`}
          >
            {isFasting ? (
              fastingSession?.isActive ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" /> Encerrar
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" /> Iniciar jejum
                </>
              )
            ) : (
              'Salvar'
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
