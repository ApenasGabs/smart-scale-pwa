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
import { useEscapeKey } from '../hooks/useEscapeKey';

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

type ModeTab = 'water_ml' | 'calories_kcal' | 'fasting' | 'measurements';

const MODE_TABS: Array<{ id: ModeTab; label: string }> = [
  { id: 'water_ml', label: 'Água' },
  { id: 'calories_kcal', label: 'Calorias' },
  { id: 'fasting', label: 'Jejum' },
  { id: 'measurements', label: 'Medidas' }
];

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
  const [activeMode, setActiveMode] = useState<HabitModalMode>(habitType);
  const [valueInput, setValueInput] = useState('');
  const [measurementField, setMeasurementField] = useState<BodyMeasurementField>('waist_cm');
  const [mealType, setMealType] = useState<MealType>(initialMealType);
  const [fastPlan, setFastPlan] = useState<FastingPlanId>('16:8');
  const [customFastHours, setCustomFastHours] = useState('16');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setActiveMode(habitType);
  }, [habitType]);

  useEffect(() => {
    if (!activeMode) return;
    setError(null);

    if (activeMode === 'water_ml') {
      setValueInput('250');
    } else if (activeMode === 'calories_kcal') {
      setMealType(initialMealType);
      const mealCfg = MEAL_OPTIONS.find((m) => m.id === initialMealType);
      setValueInput(String(mealCfg?.defaultKcal ?? 500));
    } else if (isMeasurementType(activeMode)) {
      setMeasurementField(activeMode);
      const fieldCfg = BODY_MEASUREMENT_FIELDS.find((f) => f.type === activeMode);
      const converted = convertCircumferenceFromCm(fieldCfg?.defaultCm ?? 80, heightUnit);
      setValueInput(String(converted));
    }
  }, [activeMode, initialMealType, heightUnit]);

  useEscapeKey(Boolean(habitType && activeMode), onClose);

  if (!habitType || !activeMode) return null;

  const isMeasure = isMeasurementType(activeMode);
  const isFasting = activeMode === 'fasting';
  const currentTab: ModeTab = isFasting
    ? 'fasting'
    : activeMode === 'water_ml'
      ? 'water_ml'
      : isMeasure
        ? 'measurements'
        : 'calories_kcal';

  const unitLabel = isMeasure
    ? getCircumferenceUnitLabel(heightUnit)
    : activeMode === 'water_ml'
      ? 'ml'
      : 'kcal';

  const title = isFasting
    ? 'Registrar Hábito — Jejum'
    : activeMode === 'water_ml'
      ? 'Registrar Hábito — Água'
      : isMeasure
        ? 'Registrar Hábito — Medidas'
        : 'Registrar Hábito — Calorias';

  const submitLabel = isFasting
    ? activeFast
      ? 'Finalizar'
      : 'Iniciar Jejum'
    : isMeasure
      ? 'Salvar Medidas'
      : 'Salvar Registro';

  const handleSelectModeTab = (tab: ModeTab) => {
    if (tab === 'measurements') {
      setActiveMode(measurementField);
    } else {
      setActiveMode(tab);
    }
  };

  const handleSelectMeasureField = (field: BodyMeasurementField) => {
    setMeasurementField(field);
    setActiveMode(field);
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
    const min = activeMode === 'water_ml' ? 50 : activeMode === 'calories_kcal' ? 10 : heightUnit === 'ft' ? 8 : 20;
    const max = activeMode === 'water_ml' ? 5000 : activeMode === 'calories_kcal' ? 10000 : heightUnit === 'ft' ? 100 : 250;

    if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
      setError(`Informe um valor entre ${min} e ${max} ${unitLabel}.`);
      return;
    }

    const storedValue = isMeasure ? convertCircumferenceToCm(parsed, heightUnit) : parsed;
    const entryType: HabitLogType = isMeasure ? measurementField : activeMode;

    onSaveHabit({
      id: `habit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId,
      type: entryType,
      value: storedValue,
      timestamp: new Date().toISOString(),
      ...(activeMode === 'calories_kcal' ? { mealType } : {})
    });
    onClose();
  };

  const selectedPlanObj = FASTING_PLANS.find((p) => p.id === fastPlan);
  const selectedFastHours =
    fastPlan === 'custom'
      ? Number(customFastHours) || 16
      : selectedPlanObj?.fastHours ?? 16;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isFasting ? 'Jejum Intermitente' : title}
      data-testid="habit-quick-log-modal"
      className="fixed inset-0 z-50 bg-scrim/50 dark:bg-scrim/65 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-surface glass-surface border border-border rounded-t-3xl sm:rounded-3xl max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 pt-4 pb-3 border-b border-border">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-brand-tint text-brand shrink-0">
              {activeMode === 'water_ml' && <Droplets className="w-5 h-5" />}
              {isMeasure && <Ruler className="w-5 h-5" />}
              {activeMode === 'calories_kcal' && <Flame className="w-5 h-5" />}
              {isFasting && <Clock className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-text-primary leading-snug">{title}</h2>
              {isFasting && (
                <p className="text-xs text-text-muted">Jejum Intermitente</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-w-[44px] min-h-[44px] rounded-full bg-bg-app hover:bg-border/40 border border-border text-text-secondary hover:text-text-primary flex items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4">
          <div className="grid grid-cols-4 gap-1.5" role="tablist" aria-label="Tipo de hábito">
            {MODE_TABS.map((tab) => {
              const isSelected = currentTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectModeTab(tab.id)}
                  className={`min-h-[44px] px-2 rounded-full text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                    isSelected
                      ? 'bg-brand border-brand text-on-brand font-bold'
                      : 'bg-surface border-border text-text-primary hover:bg-bg-app'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {error && (
            <p className="p-3 rounded-xl bg-danger-tint border border-danger/30 text-xs font-medium text-danger">
              {error}
            </p>
          )}

          {isFasting ? (
            activeFast ? (
              <div className="p-4 rounded-2xl bg-bg-app border border-border space-y-2 text-center">
                <p className="text-xs font-medium text-text-secondary">
                  Jejum ativo ({activeFast.planId} — {activeFast.targetHours}h)
                </p>
                <p className="text-3xl font-black font-mono text-brand dark:text-text-primary">
                  {computeFastingProgress(activeFast).formattedElapsed}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-bg-app border border-border flex items-baseline gap-3">
                  <span className="text-3xl font-black font-display text-text-primary tabular-nums">
                    {String(selectedFastHours).padStart(2, '0')}:00
                  </span>
                  <span className="text-xs font-semibold text-brand dark:text-text-secondary">
                    Protocolo {fastPlan === 'custom' ? `${selectedFastHours}h` : fastPlan} selecionado
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {FASTING_PLANS.map((plan) => (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setFastPlan(plan.id)}
                      className={`min-h-[44px] rounded-full text-xs font-bold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                        fastPlan === plan.id
                          ? 'bg-brand border-brand text-on-brand'
                          : 'bg-surface border-border text-text-primary hover:bg-bg-app'
                      }`}
                    >
                      {plan.label}
                    </button>
                  ))}
                </div>

                {fastPlan === 'custom' && (
                  <div>
                    <label
                      htmlFor="fast-hours-input"
                      className="block text-xs font-semibold text-text-secondary mb-1.5"
                    >
                      Duração (horas)
                    </label>
                    <input
                      id="fast-hours-input"
                      type="number"
                      min={1}
                      max={72}
                      value={customFastHours}
                      onChange={(e) => setCustomFastHours(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-bg-app border border-border text-text-primary font-mono text-base focus:outline-none focus:border-brand"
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
                      className={`min-h-[44px] px-3.5 rounded-full text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                        measurementField === field.type
                          ? 'bg-brand border-brand text-on-brand font-bold'
                          : 'bg-surface border-border text-text-primary hover:bg-bg-app'
                      }`}
                    >
                      {field.label}
                    </button>
                  ))}
                </div>
              )}

              {activeMode === 'calories_kcal' && (
                <>
                  <div className="grid grid-cols-4 gap-1.5">
                    {MEAL_OPTIONS.map((meal) => (
                      <button
                        key={meal.id}
                        type="button"
                        onClick={() => handleSelectMeal(meal.id)}
                        className={`min-h-[44px] px-2 rounded-full text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                          mealType === meal.id
                            ? 'bg-brand border-brand text-on-brand font-bold'
                            : 'bg-surface border-border text-text-primary hover:bg-bg-app'
                        }`}
                      >
                        {meal.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {[200, 400, 600].map((kcal) => (
                      <button
                        key={kcal}
                        type="button"
                        onClick={() => setValueInput(String(kcal))}
                        className="min-h-[44px] rounded-full text-xs font-bold bg-surface hover:bg-bg-app border border-border text-text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                      >
                        +{kcal} kcal
                      </button>
                    ))}
                  </div>
                </>
              )}

              {activeMode === 'water_ml' && (
                <div className="grid grid-cols-3 gap-2">
                  {[250, 500, 1000].map((ml) => (
                    <button
                      key={ml}
                      type="button"
                      onClick={() => setValueInput(String(ml))}
                      className={`min-h-[44px] rounded-full text-xs font-bold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                        valueInput === String(ml)
                          ? 'bg-brand border-brand text-on-brand'
                          : 'bg-surface hover:bg-bg-app border-border text-text-primary'
                      }`}
                    >
                      +{ml === 1000 ? '1.000' : ml} ml
                    </button>
                  ))}
                </div>
              )}

              <div>
                <label
                  htmlFor="habit-value-input"
                  className="block text-xs font-semibold text-text-secondary mb-1.5"
                >
                  Valor ({unitLabel})
                </label>
                <input
                  id="habit-value-input"
                  type="number"
                  step={isMeasure ? '0.1' : activeMode === 'water_ml' ? '50' : '10'}
                  required
                  value={valueInput}
                  onChange={(e) => setValueInput(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-bg-app border border-border text-text-primary font-mono text-base focus:outline-none focus:border-brand"
                />
              </div>
            </>
          )}
        </div>

        <div className="shrink-0 flex items-center gap-3 px-5 py-3.5 border-t border-border">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] rounded-2xl bg-bg-app hover:bg-border/40 border border-border text-text-primary text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className={`flex-1 min-h-[44px] rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
              isFasting && activeFast
                ? 'bg-danger hover:opacity-90 text-on-brand dark:text-bg-app'
                : 'bg-brand hover:opacity-90 text-on-brand'
            }`}
          >
            {isFasting ? (
              activeFast ? (
                <>
                  <Square className="w-4 h-4" /> {submitLabel}
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" /> {submitLabel}
                </>
              )
            ) : (
              submitLabel
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
