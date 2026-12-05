import React, { useEffect, useState } from 'react';
import {
  BodyMeasurementField,
  FastingPlanId,
  FastingSession,
  HabitLogEntry,
  HabitLogType,
  HeightUnit,
  MealType
} from '../types';
import {
  BODY_MEASUREMENT_FIELDS,
  FASTING_PLANS,
  MEAL_OPTIONS,
  computeFastingProgress,
  convertCircumferenceFromCm,
  convertCircumferenceToCm,
  getCircumferenceUnitLabel
} from '../services/habits';
import { Clock, Droplets, Flame, Play, Ruler, Square, X } from 'lucide-react';

export type HabitModalMode = HabitLogType | 'fasting' | null;

interface HabitQuickLogModalProps {
  habitType: HabitModalMode;
  initialMealType?: MealType;
  userId: string;
  heightUnit?: HeightUnit;
  activeFast?: FastingSession | null;
  onClose: () => void;
  onSaveHabit: (entry: HabitLogEntry) => void;
  onStartFasting?: (planId: FastingPlanId, targetHours: number) => void;
  onStopFasting?: () => void;
}

const isMeasurementType = (t: HabitModalMode): t is BodyMeasurementField =>
  BODY_MEASUREMENT_FIELDS.some((f) => f.type === t);

export const HabitQuickLogModal: React.FC<HabitQuickLogModalProps> = ({
  habitType,
  initialMealType = 'lunch',
  userId,
  heightUnit = 'cm',
  activeFast = null,
  onClose,
  onSaveHabit,
  onStartFasting,
  onStopFasting
}) => {
  const [valueInput, setValueInput] = useState('');
  const [measurementField, setMeasurementField] = useState<BodyMeasurementField>('waist_cm');
  const [mealType, setMealType] = useState<MealType>(initialMealType);
  const [fastPlan, setFastPlan] = useState<FastingPlanId>('16:8');
  const [customFastHours, setCustomFastHours] = useState('16');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!habitType) return;
    setError(null);

    if (habitType === 'water_ml') {
      setValueInput('250');
    } else if (habitType === 'calories_kcal') {
      setMealType(initialMealType);
      const mealCfg = MEAL_OPTIONS.find((m) => m.id === initialMealType);
      setValueInput(String(mealCfg?.defaultKcal ?? 500));
    } else if (isMeasurementType(habitType)) {
      setMeasurementField(habitType);
      const fieldCfg = BODY_MEASUREMENT_FIELDS.find((f) => f.type === habitType);
      const converted = convertCircumferenceFromCm(fieldCfg?.defaultCm ?? 80, heightUnit);
      setValueInput(String(converted));
    }
  }, [habitType, initialMealType, heightUnit]);

  if (!habitType) return null;

  const isMeasure = isMeasurementType(habitType);
  const isFasting = habitType === 'fasting';
  const unitLabel = isMeasure
    ? getCircumferenceUnitLabel(heightUnit)
    : habitType === 'water_ml'
      ? 'ml'
      : 'kcal';

  const title = isFasting
    ? 'Jejum Intermitente'
    : habitType === 'water_ml'
      ? 'Registrar Água'
      : isMeasure
        ? 'Registrar Medidas Corporais'
        : 'Registrar Calorias';

  const handleSelectMeasureField = (field: BodyMeasurementField) => {
    setMeasurementField(field);
    const cfg = BODY_MEASUREMENT_FIELDS.find((f) => f.type === field);
    const converted = convertCircumferenceFromCm(cfg?.defaultCm ?? 80, heightUnit);
    setValueInput(String(converted));
    setError(null);
  };

  const handleSelectMeal = (meal: MealType) => {
    setMealType(meal);
    const cfg = MEAL_OPTIONS.find((m) => m.id === meal);
    if (cfg) {
      setValueInput(String(cfg.defaultKcal));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isFasting) {
      if (activeFast) {
        onStopFasting?.();
      } else {
        const planObj = FASTING_PLANS.find((p) => p.id === fastPlan);
        const hours =
          fastPlan === 'custom'
            ? Number(customFastHours)
            : planObj?.fastHours ?? 16;
        if (!Number.isFinite(hours) || hours < 1 || hours > 72) {
          setError('Informe uma duração entre 1 e 72 horas.');
          return;
        }
        onStartFasting?.(fastPlan, hours);
      }
      onClose();
      return;
    }

    const parsed = Number(valueInput.replace(',', '.'));
    const min = habitType === 'water_ml' ? 50 : habitType === 'calories_kcal' ? 10 : heightUnit === 'ft' ? 8 : 20;
    const max = habitType === 'water_ml' ? 5000 : habitType === 'calories_kcal' ? 10000 : heightUnit === 'ft' ? 100 : 250;

    if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
      setError(`Informe um valor entre ${min} e ${max} ${unitLabel}.`);
      return;
    }

    const storedValue = isMeasure ? convertCircumferenceToCm(parsed, heightUnit) : parsed;
    const entryType: HabitLogType = isMeasure ? measurementField : habitType;

    onSaveHabit({
      id: `habit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId,
      type: entryType,
      value: storedValue,
      timestamp: new Date().toISOString(),
      ...(habitType === 'calories_kcal' ? { mealType } : {})
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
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
            {isMeasure && <Ruler className="w-5 h-5 text-brand-400" />}
            {habitType === 'calories_kcal' && <Flame className="w-5 h-5 text-amber-400" />}
            {isFasting && <Clock className="w-5 h-5 text-violet-400" />}
            <h2 className="text-base font-bold text-white">{title}</h2>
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

        {isFasting ? (
          activeFast ? (
            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 text-center">
              <p className="text-xs text-slate-400">
                Jejum ativo ({activeFast.planId} — {activeFast.targetHours}h)
              </p>
              <p className="text-2xl font-black font-mono text-violet-300">
                {computeFastingProgress(activeFast).formattedElapsed}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-1.5">
                {FASTING_PLANS.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setFastPlan(plan.id)}
                    className={`py-2 rounded-xl text-xs font-bold border ${
                      fastPlan === plan.id
                        ? 'bg-violet-500/20 border-violet-500 text-violet-300'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    {plan.label}
                  </button>
                ))}
              </div>
              {fastPlan === 'custom' && (
                <div>
                  <label htmlFor="fast-hours-input" className="block text-xs font-semibold text-slate-300 mb-1">
                    Duração (horas)
                  </label>
                  <input
                    id="fast-hours-input"
                    type="number"
                    min={1}
                    max={72}
                    value={customFastHours}
                    onChange={(e) => setCustomFastHours(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono text-base focus:outline-none focus:border-violet-500"
                  />
                </div>
              )}
            </div>
          )
        ) : (
          <>
            {isMeasure && (
              <div className="flex flex-wrap gap-1.5">
                {BODY_MEASUREMENT_FIELDS.map((field) => (
                  <button
                    key={field.type}
                    type="button"
                    onClick={() => handleSelectMeasureField(field.type)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-semibold border ${
                      measurementField === field.type
                        ? 'bg-brand-500/20 border-brand-500 text-brand-300'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    {field.label}
                  </button>
                ))}
              </div>
            )}

            {habitType === 'calories_kcal' && (
              <div className="grid grid-cols-4 gap-1.5">
                {MEAL_OPTIONS.map((meal) => (
                  <button
                    key={meal.id}
                    type="button"
                    onClick={() => handleSelectMeal(meal.id)}
                    className={`py-1.5 rounded-xl text-xs font-semibold border ${
                      mealType === meal.id
                        ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    {meal.label}
                  </button>
                ))}
              </div>
            )}

            {habitType === 'water_ml' && (
              <div className="grid grid-cols-3 gap-1.5">
                {[250, 450, 600].map((ml) => (
                  <button
                    key={ml}
                    type="button"
                    onClick={() => setValueInput(String(ml))}
                    className="py-1.5 rounded-xl text-xs font-bold bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300"
                  >
                    +{ml} ml
                  </button>
                ))}
              </div>
            )}

            <div>
              <label htmlFor="habit-value-input" className="block text-xs font-semibold text-slate-300 mb-1">
                Valor ({unitLabel})
              </label>
              <input
                id="habit-value-input"
                type="number"
                step={isMeasure ? '0.1' : habitType === 'water_ml' ? '50' : '10'}
                required
                value={valueInput}
                onChange={(e) => setValueInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono text-base focus:outline-none focus:border-brand-500"
              />
            </div>
          </>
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
              isFasting && activeFast
                ? 'bg-rose-500 hover:bg-rose-600 text-white'
                : 'bg-brand-500 hover:bg-brand-600 text-slate-950'
            }`}
          >
            {isFasting ? (
              activeFast ? (
                <>
                  <Square className="w-3.5 h-3.5" /> Finalizar
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" /> Iniciar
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
