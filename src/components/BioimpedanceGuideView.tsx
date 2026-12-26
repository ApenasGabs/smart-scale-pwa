import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bluetooth,
  Calculator,
  Check,
  Copy,
  Cpu,
  RotateCcw,
  Zap
} from 'lucide-react';
import { CompleteBodyMetrics, Gender, MeasurementRecord, UserProfile } from '../types';
import { calculateAge, calculateMetrics } from '../services/bioimpedance';
import { BackButton } from './BackButton';
import { PageContainer } from './PageContainer';

export interface BioimpedanceGuideViewProps {
  user: UserProfile;
  latestRecord?: MeasurementRecord | null;
  onBack: () => void;
}

export interface BioimpedanceSimulationInput {
  weightKg: number;
  impedanceOhms?: number;
  heightCm: number;
  age: number;
  gender: Gender;
}

export interface BioimpedanceSimulationResult {
  metrics: CompleteBodyMetrics;
  usedImpedance: boolean;
}

export const isValidImpedanceOhms = (value: number | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 100 && value < 1500;

export const computeBioimpedanceSimulation = (
  input: BioimpedanceSimulationInput,
  referenceDate: Date = new Date()
): BioimpedanceSimulationResult | null => {
  if (
    !Number.isFinite(input.weightKg) ||
    input.weightKg <= 0 ||
    !Number.isFinite(input.heightCm) ||
    input.heightCm < 50 ||
    !Number.isFinite(input.age) ||
    input.age < 10
  ) {
    return null;
  }

  const safeAge = Math.max(10, Math.min(100, Math.round(input.age)));
  const birthYear = referenceDate.getFullYear() - safeAge;
  const simUser: UserProfile = {
    id: 'bioimpedance-simulator',
    name: 'Simulador',
    gender: input.gender,
    heightCm: input.heightCm,
    birthDate: `${birthYear}-01-01T00:00:00`,
    activityLevel: 'moderate',
    createdAt: referenceDate.toISOString()
  };

  const validImp = isValidImpedanceOhms(input.impedanceOhms) ? input.impedanceOhms : undefined;
  const metrics = calculateMetrics(input.weightKg, validImp, simUser, referenceDate);

  return {
    metrics,
    usedImpedance: validImp !== undefined
  };
};

const parseDecimalInput = (raw: string): number | undefined => {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return undefined;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : undefined;
};

const formatBr = (value: number, decimals = 1): string =>
  value.toFixed(decimals).replace('.', ',');

interface FormulaItem {
  id: string;
  title: string;
  badge: string;
  equation: string;
  note: string;
}

const BIOIMPEDANCE_FORMULAS: FormulaItem[] = [
  {
    id: 'bmi',
    title: 'IMC (Índice de Massa Corporal)',
    badge: 'Peso + Altura',
    equation: 'IMC = peso_kg / (altura_m)²',
    note: 'Relação direta entre peso e estatura, sem depender de impedância.'
  },
  {
    id: 'kushner',
    title: 'Massa Magra e Gordura % (Kushner)',
    badge: 'Com impedância (Ω)',
    equation: 'Massa Magra = 0,734 * (altura_cm² / Ω) + 0,116 * peso_kg + C',
    note: 'C = 5,2 (masculino) ou 0 (feminino). Gordura % = ((peso - Massa Magra) / peso) * 100.'
  },
  {
    id: 'deurenberg',
    title: 'Gordura % — Fallback (Deurenberg)',
    badge: 'Sem impedância',
    equation: 'Gordura % = 1,20 * IMC + 0,23 * idade - 10,8 * sexo - 5,4',
    note: 'Usada quando a balança não envia impedância válida (101–1499 Ω). sexo = 1 (masc.) ou 0 (fem.).'
  },
  {
    id: 'bone',
    title: 'Massa Óssea Estimada',
    badge: 'Proporcional ao peso',
    equation: 'Ossos (kg) = peso_kg * 0,045 (masc.) ou 0,040 (fem.)',
    note: 'Estimativa de massa mineral óssea usada para separar osso de músculo.'
  },
  {
    id: 'muscle',
    title: 'Massa Muscular Total',
    badge: 'Derivada',
    equation: 'Massa Muscular (kg) = Massa Magra (kg) - Massa Óssea (kg)',
    note: 'Por isso diferenças na gordura % ou na estimativa óssea alteram diretamente a massa muscular entre apps.'
  },
  {
    id: 'skeletal',
    title: 'Massa Muscular Esquelética (Janssen, 2000)',
    badge: 'Com impedância (Ω)',
    equation: 'MME (kg) = 0,401 * (altura_cm² / Ω) + 3,825 * sexo - 0,071 * idade + 5,102',
    note: 'Sem impedância, usa estimativa proporcional de 56% (masc.) ou 54% (fem.) da Massa Muscular Total.'
  },
  {
    id: 'water',
    title: 'Água Corporal',
    badge: 'Derivada',
    equation: 'Água (L) = Massa Magra (kg) * 0,732',
    note: 'Considera a hidratação fisiológica média de ~73,2% da massa livre de gordura.'
  },
  {
    id: 'bmr',
    title: 'Taxa Metabólica Basal (Mifflin-St Jeor)',
    badge: 'Peso + Altura + Idade',
    equation: 'TMB (kcal) = 10 * peso_kg + 6,25 * altura_cm - 5 * idade + C',
    note: 'C = +5 (masculino) ou -161 (feminino).'
  }
];

export const BioimpedanceGuideView: React.FC<BioimpedanceGuideViewProps> = ({
  user,
  latestRecord,
  onBack
}) => {
  const defaultAge = useMemo(
    () => latestRecord?.profileSnapshot?.age ?? calculateAge(user.birthDate),
    [latestRecord, user.birthDate]
  );
  const defaultHeight = latestRecord?.profileSnapshot?.heightCm ?? user.heightCm;
  const defaultWeight = latestRecord?.metrics.weightKg ?? 75;
  const defaultImpedance = latestRecord?.metrics.impedanceOhms;
  const defaultGender: Gender = latestRecord?.profileSnapshot?.gender ?? user.gender;

  const [weightInput, setWeightInput] = useState<string>(String(defaultWeight));
  const [impedanceInput, setImpedanceInput] = useState<string>(
    defaultImpedance !== undefined ? String(defaultImpedance) : ''
  );
  const [heightInput, setHeightInput] = useState<string>(String(defaultHeight));
  const [ageInput, setAgeInput] = useState<string>(String(defaultAge));
  const [genderInput, setGenderInput] = useState<Gender>(defaultGender);
  const [copiedField, setCopiedField] = useState<'impedance' | 'summary' | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setWeightInput(String(defaultWeight));
    setImpedanceInput(defaultImpedance !== undefined ? String(defaultImpedance) : '');
    setHeightInput(String(defaultHeight));
    setAgeInput(String(defaultAge));
    setGenderInput(defaultGender);
  }, [user.id, latestRecord?.id, defaultWeight, defaultImpedance, defaultHeight, defaultAge, defaultGender]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const simulation = useMemo(() => {
    const w = parseDecimalInput(weightInput);
    const h = parseDecimalInput(heightInput);
    const a = parseDecimalInput(ageInput);
    const imp = parseDecimalInput(impedanceInput);
    if (w === undefined || h === undefined || a === undefined) return null;
    return computeBioimpedanceSimulation({
      weightKg: w,
      impedanceOhms: imp,
      heightCm: h,
      age: a,
      gender: genderInput
    });
  }, [weightInput, impedanceInput, heightInput, ageInput, genderInput]);

  const handleRestoreLatest = () => {
    setWeightInput(String(defaultWeight));
    setImpedanceInput(defaultImpedance !== undefined ? String(defaultImpedance) : '');
    setHeightInput(String(defaultHeight));
    setAgeInput(String(defaultAge));
    setGenderInput(defaultGender);
  };

  const handleCopyText = async (text: string, field: 'impedance' | 'summary') => {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      // Clipboard indisponível em contexto restrito
    }
  };

  const rawImpedanceNumber = parseDecimalInput(impedanceInput);
  const impedanceOutOfRange =
    rawImpedanceNumber !== undefined && !isValidImpedanceOhms(rawImpedanceNumber);

  return (
    <div
      className="min-h-screen overflow-x-clip bg-bg-app text-text-primary py-4 pb-12 animate-fade-in"
      data-testid="bioimpedance-guide-view"
    >
      <PageContainer maxWidth="xl" className="space-y-6">
        {/* Cabeçalho */}
        <header className="space-y-2">
          <div className="flex items-center gap-3">
            <BackButton
              onClick={onBack}
              ariaLabel="Voltar"
              testId="bioimpedance-back-button"
            />
            <h1 className="text-2xl font-bold text-text-primary tracking-tight">
              Como funciona a bioimpedância
            </h1>
          </div>
          <p className="text-sm font-medium text-text-muted">
            O que a balança envia, quais fórmulas usamos e como testar seus próprios cálculos
          </p>
        </header>

        {/* Seção 1: Como a balança funciona */}
        <section
          aria-labelledby="bio-how-it-works-title"
          className="p-4 rounded-xl bg-surface glass-surface border border-border space-y-4"
        >
          <h2 id="bio-how-it-works-title" className="text-base font-bold text-text-primary">
            O que a balança mede vs. o que o app calcula
          </h2>

          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-brand-tint text-brand dark:text-text-primary flex items-center justify-center shrink-0">
                <Zap className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-text-primary">
                  1. Microcorrente elétrica pelos pés
                </h3>
                <p className="text-xs text-text-secondary leading-relaxed">
                  Os eletrodos metálicos enviam um sinal elétrico imperceptível e seguro. Água e músculos conduzem bem a corrente; gordura oferece maior resistência (<strong>impedância</strong>, medida em Ohms — <strong>Ω</strong>).
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-brand-tint text-brand dark:text-text-primary flex items-center justify-center shrink-0">
                <Bluetooth className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-text-primary">
                  2. A balança envia só Peso + Impedância (Ω)
                </h3>
                <p className="text-xs text-text-secondary leading-relaxed">
                  Via Bluetooth, a balança <strong>não envia</strong> gordura corporal, massa muscular nem água prontas — ela transmite apenas o <strong>peso</strong> e a <strong>impedância elétrica</strong>.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-brand-tint text-brand dark:text-text-primary flex items-center justify-center shrink-0">
                <Cpu className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-text-primary">
                  3. Cada aplicativo aplica suas próprias fórmulas
                </h3>
                <p className="text-xs text-text-secondary leading-relaxed">
                  O aplicativo combina <strong>peso + impedância</strong> com seu perfil (<strong>altura, idade e sexo</strong>). Por isso, mesmo com o <strong>peso idêntico</strong>, apps diferentes (como OKOK oficial e SmartScale) podem mostrar gordura ou massa muscular diferentes — o mais importante é acompanhar a <strong>tendência no mesmo app</strong>.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Seção 2: Calculadora interativa & acesso à impedância */}
        <section
          aria-labelledby="bio-calculator-title"
          className="p-4 rounded-xl bg-surface glass-surface border border-border space-y-4"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-brand-tint text-brand dark:text-text-primary flex items-center justify-center shrink-0">
                <Calculator className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              </div>
              <div>
                <h2 id="bio-calculator-title" className="text-base font-bold text-text-primary">
                  Sua impedância & calculadora
                </h2>
                <p className="text-xs text-text-muted">
                  Copie sua impedância ou simule outros valores em tempo real
                </p>
              </div>
            </div>

            {latestRecord && (
              <button
                type="button"
                onClick={handleRestoreLatest}
                data-testid="bio-restore-latest"
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-bg-app border border-border text-xs font-semibold text-text-secondary hover:text-text-primary inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Última pesagem
              </button>
            )}
          </div>

          {/* Destaque da impedância real da última medição */}
          <div
            data-testid="bio-impedance-card"
            className="p-3.5 rounded-xl bg-bg-app border border-border flex items-center justify-between gap-3 flex-wrap"
          >
            <div className="min-w-0">
              <p className="text-xs font-medium text-text-muted">
                Impedância da última medição
              </p>
              <p className="text-lg font-bold text-text-primary tabular-nums">
                {defaultImpedance !== undefined ? `${defaultImpedance} Ω` : 'Não registrada'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {defaultImpedance !== undefined && (
                <button
                  type="button"
                  onClick={() => handleCopyText(String(defaultImpedance), 'impedance')}
                  data-testid="bio-copy-impedance"
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-brand text-on-brand text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                >
                  {copiedField === 'impedance' ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copiar Ω
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  handleCopyText(
                    `Peso: ${weightInput} kg | Impedância: ${impedanceInput || 'N/A'} Ω | Altura: ${heightInput} cm | Idade: ${ageInput} | Sexo: ${genderInput === 'male' ? 'Masculino' : 'Feminino'}`,
                    'summary'
                  )
                }
                data-testid="bio-copy-summary"
                className="min-h-[40px] px-3 py-2 rounded-xl bg-surface border border-border text-text-primary text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-bg-app transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                {copiedField === 'summary' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copiar dados
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Campos interativos */}
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-xs font-semibold text-text-secondary">Peso (kg)</span>
              <input
                type="text"
                inputMode="decimal"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                data-testid="bio-input-weight"
                className="w-full min-h-[44px] px-3 rounded-xl bg-bg-app border border-border text-sm font-semibold text-text-primary focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs font-semibold text-text-secondary">Impedância (Ω)</span>
              <input
                type="text"
                inputMode="numeric"
                value={impedanceInput}
                onChange={(e) => setImpedanceInput(e.target.value)}
                placeholder="Ex: 500 (opcional)"
                data-testid="bio-input-impedance"
                className="w-full min-h-[44px] px-3 rounded-xl bg-bg-app border border-border text-sm font-semibold text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs font-semibold text-text-secondary">Altura (cm)</span>
              <input
                type="text"
                inputMode="numeric"
                value={heightInput}
                onChange={(e) => setHeightInput(e.target.value)}
                data-testid="bio-input-height"
                className="w-full min-h-[44px] px-3 rounded-xl bg-bg-app border border-border text-sm font-semibold text-text-primary focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs font-semibold text-text-secondary">Idade (anos)</span>
              <input
                type="text"
                inputMode="numeric"
                value={ageInput}
                onChange={(e) => setAgeInput(e.target.value)}
                data-testid="bio-input-age"
                className="w-full min-h-[44px] px-3 rounded-xl bg-bg-app border border-border text-sm font-semibold text-text-primary focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </label>
          </div>

          <div className="flex items-center gap-2" role="group" aria-label="Sexo para o cálculo">
            <button
              type="button"
              onClick={() => setGenderInput('male')}
              aria-pressed={genderInput === 'male'}
              className={`flex-1 min-h-[42px] rounded-xl text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                genderInput === 'male'
                  ? 'bg-brand text-on-brand border-brand'
                  : 'bg-bg-app text-text-secondary border-border hover:text-text-primary'
              }`}
            >
              Masculino
            </button>
            <button
              type="button"
              onClick={() => setGenderInput('female')}
              aria-pressed={genderInput === 'female'}
              className={`flex-1 min-h-[42px] rounded-xl text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                genderInput === 'female'
                  ? 'bg-brand text-on-brand border-brand'
                  : 'bg-bg-app text-text-secondary border-border hover:text-text-primary'
              }`}
            >
              Feminino
            </button>
          </div>

          {impedanceOutOfRange && (
            <p role="status" className="text-xs text-warning font-medium">
              Impedância fora da faixa válida (101 a 1499 Ω) — o cálculo abaixo usa o fallback de Deurenberg.
            </p>
          )}

          {/* Resultados da simulação */}
          {simulation ? (
            <div className="space-y-3 pt-1" data-testid="bio-simulation-results">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-text-secondary">Resultado calculado</span>
                <span
                  data-testid="bio-simulation-mode"
                  className={`px-2.5 py-1 rounded-full font-semibold ${
                    simulation.usedImpedance
                      ? 'bg-brand-tint text-brand dark:text-text-primary'
                      : 'bg-warning-tint text-warning'
                  }`}
                >
                  {simulation.usedImpedance
                    ? 'Bioimpedância (Kushner + Janssen)'
                    : 'Estimativa sem Ω (Deurenberg)'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-bg-app border border-border">
                  <p className="text-xs font-medium text-text-muted">IMC</p>
                  <p className="text-base font-bold text-text-primary tabular-nums">
                    {formatBr(simulation.metrics.bmi.value)} kg/m²
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-bg-app border border-border">
                  <p className="text-xs font-medium text-text-muted">Gordura Corporal</p>
                  <p className="text-base font-bold text-text-primary tabular-nums">
                    {formatBr(simulation.metrics.bodyFatPercentage.value)}% ({formatBr(simulation.metrics.fatMassKg.value)} kg)
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-bg-app border border-border">
                  <p className="text-xs font-medium text-text-muted">Massa Magra (LBM)</p>
                  <p className="text-base font-bold text-text-primary tabular-nums">
                    {formatBr(simulation.metrics.leanBodyMassKg.value)} kg
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-bg-app border border-border">
                  <p className="text-xs font-medium text-text-muted">Massa Óssea</p>
                  <p className="text-base font-bold text-text-primary tabular-nums">
                    {formatBr(simulation.metrics.boneMassKg.value)} kg
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-bg-app border border-border">
                  <p className="text-xs font-medium text-text-muted">Massa Muscular Total</p>
                  <p className="text-base font-bold text-text-primary tabular-nums">
                    {formatBr(simulation.metrics.muscleMassKg.value)} kg ({formatBr(simulation.metrics.musclePercentage.value)}%)
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-bg-app border border-border">
                  <p className="text-xs font-medium text-text-muted">Músculo Esquelético</p>
                  <p className="text-base font-bold text-text-primary tabular-nums">
                    {formatBr(simulation.metrics.skeletalMuscleMassKg.value)} kg ({formatBr(simulation.metrics.skeletalMusclePercentage.value)}%)
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-bg-app border border-border">
                  <p className="text-xs font-medium text-text-muted">Água Corporal</p>
                  <p className="text-base font-bold text-text-primary tabular-nums">
                    {formatBr(simulation.metrics.waterPercentage.value)}% ({formatBr(simulation.metrics.waterLiters.value)} L)
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-bg-app border border-border">
                  <p className="text-xs font-medium text-text-muted">Metabolismo Basal</p>
                  <p className="text-base font-bold text-text-primary tabular-nums">
                    {simulation.metrics.bmrKcal.value} kcal
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-text-muted">
              Preencha peso, altura (&ge; 50 cm) e idade (&ge; 10 anos) válidos para ver o cálculo.
            </p>
          )}
        </section>

        {/* Seção 3: Fórmulas utilizadas */}
        <section
          aria-labelledby="bio-formulas-title"
          className="p-4 rounded-xl bg-surface glass-surface border border-border space-y-3"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-brand-tint text-brand dark:text-text-primary flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            </div>
            <div>
              <h2 id="bio-formulas-title" className="text-base font-bold text-text-primary">
                Fórmulas usadas neste app
              </h2>
              <p className="text-xs text-text-muted">
                Equações abertas executadas localmente em bioimpedance.ts
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {BIOIMPEDANCE_FORMULAS.map((item) => (
              <article
                key={item.id}
                className="p-3 rounded-xl bg-bg-app border border-border space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-xs font-bold text-text-primary">{item.title}</h3>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-surface border border-border text-text-muted">
                    {item.badge}
                  </span>
                </div>
                <code className="block text-xs font-mono text-brand dark:text-text-primary bg-surface border border-border rounded-lg px-2.5 py-1.5 overflow-x-auto">
                  {item.equation}
                </code>
                <p className="text-xs text-text-secondary leading-relaxed">{item.note}</p>
              </article>
            ))}
          </div>
        </section>
      </PageContainer>
    </div>
  );
};
