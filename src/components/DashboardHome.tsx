import React, { useState } from 'react';
import {
  BleDiagnosticPacket,
  BluetoothReading,
  BluetoothStatus,
  BodyMetrics,
  FastingPlanId,
  FastingSession,
  HabitLogEntry,
  HabitLogType,
  HabitModuleId,
  HeightUnit,
  MealType,
  MeasurementRecord,
  PetProfile,
  PetWeightRecord,
  UserProfile,
  WeightUnit
} from '../types';
import { ALL_HABIT_MODULES } from '../services/habits';
import { formatWeight } from '../services/units';
import { BluetoothScaleService, CHROME_EXPERIMENTAL_FLAG_URL, ANDROID_APK_RELEASES_URL } from '../services/bluetooth';
import {
  classifyWeightByRuler,
  computeMeasurementComparisons,
  computeWeightRulerThresholds,
  getWeightRulerPositionPct,
  METRIC_BADGE_CLASSES
} from '../services/measurementAnalysis';
import {
  buildSparklineGeometry,
  buildTrendSeries,
  computeTrendSummary,
  formatPrivacyDelta,
  formatPrivacyWeight
} from '../services/dashboardMetrics';
import { ScaleGauge } from './ScaleGauge';
import { BleInspector } from './BleInspector';
import { HabitsSection } from './HabitsSection';
import { PetsSection } from './PetsSection';
import { MetricsGrid } from './MetricsGrid';
import {
  AlertTriangle,
  Award,
  Bluetooth,
  Check,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  History,
  Minus,
  Radio,
  Scale,
  Sparkles,
  TrendingDown,
  TrendingUp
} from 'lucide-react';

interface DashboardHomeProps {
  user: UserProfile;
  records: MeasurementRecord[];
  habitLogs: HabitLogEntry[];
  fastingSessions?: FastingSession[];
  enabledHabitModules?: HabitModuleId[];
  privacyMode: boolean;
  status: BluetoothStatus;
  reading: BluetoothReading;
  metrics: BodyMetrics | null;
  deviceName?: string;
  isPassiveScanSupported: boolean;
  errorMessage: string | null;
  diagnosticPackets: BleDiagnosticPacket[];
  weightUnit?: WeightUnit;
  heightUnit?: HeightUnit;
  onTogglePrivacy: () => void;
  onOpenHistory: () => void;
  onSelectRecord: (record: MeasurementRecord) => void;
  onOpenTrendChart: () => void;
  onStartPassiveScan: () => void;
  onConnectGatt: () => void;
  onDisconnect: () => void;
  onSimulate: () => void;
  onClearDiagnostics: () => void;
  onToggleHabitModule?: (moduleId: HabitModuleId) => void;
  onQuickAddWater?: (amountMl: number) => void;
  onOpenHabitModal?: (type: HabitLogType, mealType?: MealType) => void;
  onDeleteHabitLog?: (id: string) => void;
  onStartFasting?: (planId: FastingPlanId, targetHours: number) => void;
  onStopFasting?: () => void;
  pets?: PetProfile[];
  petMeasurements?: PetWeightRecord[];
  onAddPet?: () => void;
  onEditPet?: (pet: PetProfile) => void;
  onWeighPet?: (petId?: string) => void;
  onDeletePetMeasurement?: (recordId: string) => void;
}

const noopFn = () => {};

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  user,
  records,
  habitLogs,
  fastingSessions = [],
  enabledHabitModules = ALL_HABIT_MODULES,
  privacyMode,
  status,
  reading,
  metrics,
  deviceName,
  isPassiveScanSupported,
  errorMessage,
  diagnosticPackets,
  weightUnit = 'kg',
  heightUnit = 'cm',
  onTogglePrivacy,
  onOpenHistory,
  onSelectRecord,
  onOpenTrendChart,
  onStartPassiveScan,
  onConnectGatt,
  onDisconnect,
  onSimulate,
  onClearDiagnostics,
  onToggleHabitModule = noopFn,
  onQuickAddWater = noopFn,
  onOpenHabitModal = noopFn,
  onDeleteHabitLog = noopFn,
  onStartFasting = noopFn,
  onStopFasting = noopFn,
  pets = [],
  petMeasurements = [],
  onAddPet = noopFn,
  onEditPet = noopFn,
  onWeighPet = noopFn,
  onDeletePetMeasurement = noopFn
}) => {
  const [showLiveGauge, setShowLiveGauge] = useState(false);
  const [flagCopied, setFlagCopied] = useState(false);

  const latestRecord = records[0] ?? null;
  const isIdle = status === 'disconnected' || status === 'error' || status === 'unsupported';
  const isWeighingActive = !isIdle || showLiveGauge;

  const displayWeight =
    reading.weightKg > 0 ? reading.weightKg : latestRecord ? latestRecord.metrics.weightKg : null;

  const referenceHeight = latestRecord?.profileSnapshot?.heightCm ?? user.heightCm;
  const rulerThresholds = computeWeightRulerThresholds(referenceHeight);
  const weightClass =
    displayWeight !== null ? classifyWeightByRuler(displayWeight, rulerThresholds) : null;
  const positionPct =
    displayWeight !== null ? getWeightRulerPositionPct(displayWeight, rulerThresholds) : 50;

  const comparisons = latestRecord
    ? computeMeasurementComparisons(latestRecord, records, user.targetWeightKg)
    : null;

  const trendSeries = buildTrendSeries(records, 'weight', '30d');
  const trendSummary = computeTrendSummary(trendSeries);
  const sparkline = buildSparklineGeometry(
    trendSeries.map((pt) => pt.value),
    240,
    56,
    6
  );

  const handleCopyFlagUrl = async () => {
    try {
      await navigator.clipboard.writeText(CHROME_EXPERIMENTAL_FLAG_URL);
      setFlagCopied(true);
      window.setTimeout(() => setFlagCopied(false), 2000);
    } catch {
      // Fallback silencioso se clipboard não estiver disponível
    }
  };

  const handleStartWeighing = () => {
    setShowLiveGauge(true);
    onStartPassiveScan();
  };

  const handleOpenGatt = () => {
    setShowLiveGauge(true);
    onConnectGatt();
  };

  const handleStartSimulation = () => {
    setShowLiveGauge(true);
    onSimulate();
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Card Principal da Balança */}
      <section
        aria-label="Card principal da balança"
        data-testid="dashboard-main-card"
        className="p-5 sm:p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-md space-y-5"
      >
        {/* Cabeçalho do Card: Status + Olhinho Privacidade + Atalho História */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-brand-500/15 border border-brand-500/30 flex items-center justify-center text-brand-400 shrink-0">
              <Scale className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-brand-400">
                Último Peso
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {latestRecord
                  ? new Date(latestRecord.timestamp).toLocaleString('pt-BR', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })
                  : 'Nenhuma pesagem salva'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onTogglePrivacy}
              aria-label={privacyMode ? 'Mostrar valores de peso' : 'Ocultar valores de peso'}
              aria-pressed={privacyMode}
              data-testid="privacy-toggle"
              title={privacyMode ? 'Modo privacidade ativo' : 'Ocultar valores de peso'}
              className={`p-2 rounded-xl border transition-colors ${
                privacyMode
                  ? 'bg-brand-500/15 border-brand-500/40 text-brand-300'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
              }`}
            >
              {privacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onOpenHistory}
              data-testid="shortcut-history"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-colors"
            >
              <History className="w-3.5 h-3.5 text-brand-400" />
              História
            </button>
          </div>
        </div>

        {/* Peso Principal + Classificação */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2.5">
              <span
                data-testid="dashboard-weight-value"
                className="text-4xl sm:text-5xl font-black tracking-tight text-slate-900 dark:text-white font-mono"
              >
                {displayWeight !== null
                  ? formatPrivacyWeight(displayWeight, privacyMode, 1, weightUnit)
                  : `--.- ${weightUnit}`}
              </span>
              {weightClass && (
                <span
                  className={`px-2.5 py-0.5 text-xs font-bold rounded-full border ${
                    METRIC_BADGE_CLASSES[weightClass.tone]
                  }`}
                >
                  {weightClass.label}
                </span>
              )}
            </div>

            {latestRecord && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                IMC {latestRecord.metrics.bmi.value} • Gordura{' '}
                {latestRecord.metrics.bodyFatPercentage.value}% • Massa muscular{' '}
                {formatWeight(latestRecord.metrics.muscleMassKg.value, weightUnit)}
              </p>
            )}
          </div>

          {latestRecord && (
            <button
              type="button"
              onClick={() => onSelectRecord(latestRecord)}
              className="inline-flex items-center gap-1 text-xs font-bold text-brand-300 hover:text-brand-200 transition-colors"
            >
              Ver relatório <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Barra de Classificação Segmentada */}
        <div className="space-y-1.5" data-testid="segmented-classification-bar">
          <div className="relative pt-1 pb-1">
            <div className="grid grid-cols-4 gap-1 h-2.5 rounded-full overflow-hidden bg-slate-950 border border-slate-800">
              <div className="bg-sky-500/80" title="Baixo" />
              <div className="bg-emerald-500/85" title="Saudável" />
              <div className="bg-amber-500/85" title="Alto" />
              <div className="bg-rose-500/85" title="Obeso" />
            </div>
            {displayWeight !== null && (
              <div
                style={{ left: `${positionPct}%` }}
                className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-slate-950 shadow-md pointer-events-none"
              />
            )}
          </div>
          <div className="grid grid-cols-4 text-center text-[10px] font-semibold">
            <span className={weightClass?.id === 'low' ? 'text-sky-300' : 'text-slate-500'}>
              Baixo
            </span>
            <span className={weightClass?.id === 'healthy' ? 'text-emerald-300' : 'text-slate-500'}>
              Saudável
            </span>
            <span className={weightClass?.id === 'high' ? 'text-amber-300' : 'text-slate-500'}>
              Alto
            </span>
            <span className={weightClass?.id === 'obese' ? 'text-rose-300' : 'text-slate-500'}>
              Obeso
            </span>
          </div>
        </div>

        {/* Comparativos: Comparado com a última vez & Melhor em 30 dias */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div
            data-testid="comparison-previous"
            className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
          >
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Comparado com a última vez</p>
              <p className="text-sm font-bold text-slate-900 dark:text-white font-mono mt-0.5">
                {comparisons?.previous
                  ? formatPrivacyDelta(comparisons.previous.weightDeltaKg, privacyMode, weightUnit)
                  : 'Primeira medição'}
              </p>
            </div>
            {comparisons?.previous && (
              <span
                className={`p-2 rounded-xl border ${
                  comparisons.previous.trend === 'down'
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : comparisons.previous.trend === 'up'
                      ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                      : 'bg-slate-700/60 border-slate-600 text-slate-300'
                }`}
              >
                {comparisons.previous.trend === 'down' ? (
                  <TrendingDown className="w-4 h-4" />
                ) : comparisons.previous.trend === 'up' ? (
                  <TrendingUp className="w-4 h-4" />
                ) : (
                  <Minus className="w-4 h-4" />
                )}
              </span>
            )}
          </div>

          <div
            data-testid="comparison-best-30d"
            className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
          >
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Melhor em 30 dias</p>
              <p className="text-sm font-bold text-slate-900 dark:text-white font-mono mt-0.5">
                {comparisons?.best30Days
                  ? formatPrivacyWeight(
                      comparisons.best30Days.bestRecord.metrics.weightKg,
                      privacyMode,
                      1,
                      weightUnit
                    )
                  : `--.- ${weightUnit}`}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-brand-500/15 border border-brand-500/30 text-[11px] font-bold text-brand-700 dark:text-brand-300">
              <Award className="w-3.5 h-3.5" />
              {comparisons?.best30Days?.isCurrentBest
                ? 'Atual!'
                : comparisons?.best30Days
                  ? formatPrivacyDelta(comparisons.best30Days.weightDeltaFromBestKg, privacyMode, weightUnit)
                  : '30d'}
            </span>
          </div>
        </div>

        {/* CTA Comece a pesar + Fluxo BLE */}
        <div className="space-y-3 pt-1">
          <button
            type="button"
            onClick={handleStartWeighing}
            data-testid="cta-start-weighing"
            className="w-full py-3.5 px-5 rounded-2xl bg-brand-500 hover:bg-brand-600 active:scale-[0.99] text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-brand-500/20 transition-all"
          >
            <Radio className="w-4 h-4" />
            Comece a pesar
          </button>

          <div className="flex items-center justify-center gap-3 text-xs">
            <button
              type="button"
              onClick={handleOpenGatt}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold transition-colors"
            >
              <Bluetooth className="w-3.5 h-3.5 text-sky-400" /> Parear GATT
            </button>
            <button
              type="button"
              onClick={handleStartSimulation}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-semibold transition-colors"
            >
              Simular pesagem
            </button>
          </div>
        </div>

        {/* Aviso da flag experimental no PWA Web (preservado) */}
        {isIdle && !BluetoothScaleService.isNativePlatform() && !isPassiveScanSupported && !isWeighingActive && (
          <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-xs text-amber-100 space-y-2">
            <p className="font-bold text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Ative o Scanner Passivo no Chrome (1x) para balanças OKOK
            </p>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Balanças OKOK enviam o peso por broadcast não-conectável. Para captar direto no Chrome Android, ative a flag abaixo:
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950/90 border border-slate-700 text-[10px] text-brand-300 truncate">
                {CHROME_EXPERIMENTAL_FLAG_URL}
              </code>
              <button
                type="button"
                onClick={handleCopyFlagUrl}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-[11px] font-semibold shrink-0 transition-colors"
              >
                {flagCopied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {flagCopied ? 'Copiado!' : 'Copiar'}
              </button>
            </div>
            <p className="text-[11px] text-slate-300 pt-0.5">
              Ou use o{' '}
              <a
                href={ANDROID_APK_RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-300 hover:text-brand-200 underline font-semibold"
              >
                App Android (.apk) nas GitHub Releases
              </a>{' '}
              sem precisar ativar flags.
            </p>
          </div>
        )}
      </section>

      {/* Painel de Pesagem BLE ao Vivo (quando ativo) */}
      {isWeighingActive && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold text-slate-300">Pesagem BLE ao vivo</span>
            {isIdle && (
              <button
                type="button"
                onClick={() => setShowLiveGauge(false)}
                className="text-xs text-slate-400 hover:text-slate-200"
              >
                Ocultar painel
              </button>
            )}
          </div>
          <ScaleGauge
            weight={reading.weightKg}
            isStabilized={reading.isStabilized}
            status={status}
            targetWeight={user.targetWeightKg}
            weightUnit={weightUnit}
            deviceName={reading.deviceName || deviceName}
            protocol={reading.protocol}
            isPassiveScanSupported={isPassiveScanSupported}
            errorMessage={errorMessage}
            onStartPassiveScan={onStartPassiveScan}
            onConnect={onConnectGatt}
            onDisconnect={onDisconnect}
            onSimulate={onSimulate}
          />
        </div>
      )}

      {/* Card Tendência de Peso + Mini Sparkline Clicável */}
      <button
        type="button"
        onClick={onOpenTrendChart}
        data-testid="weight-trend-card"
        className="w-full p-5 bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800/90 border border-slate-200 dark:border-slate-800 hover:border-brand-500/40 rounded-3xl text-left transition-all space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Tendência de Peso
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                30 dias
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Toque para abrir o gráfico completo de evolução
            </p>
          </div>

          <div className="text-right shrink-0">
            <span className="text-sm font-extrabold font-mono text-brand-600 dark:text-brand-300">
              {trendSummary.deltaValue !== null
                ? formatPrivacyDelta(trendSummary.deltaValue, privacyMode, weightUnit)
                : '--'}
            </span>
            <p className="text-[10px] text-slate-500">no período</p>
          </div>
        </div>

        {trendSeries.length >= 2 ? (
          <div className="w-full h-14 bg-slate-950/70 rounded-2xl border border-slate-800/80 px-2 py-1 flex items-center">
            <svg
              viewBox="0 0 240 56"
              className="w-full h-full overflow-visible"
              aria-label="Sparkline de tendência de peso"
            >
              <defs>
                <linearGradient id="sparklineFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#14b8a6" stopOpacity="0" />
                </linearGradient>
              </defs>
              {sparkline.areaPath && (
                <path d={sparkline.areaPath} fill="url(#sparklineFill)" />
              )}
              <path
                d={sparkline.linePath}
                fill="none"
                stroke="#2dd4bf"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {sparkline.points.map((pt, idx) => (
                <circle
                  key={`${pt.x}-${pt.y}-${idx}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={idx === sparkline.points.length - 1 ? 3.5 : 2}
                  fill={idx === sparkline.points.length - 1 ? '#5eead4' : '#14b8a6'}
                />
              ))}
            </svg>
          </div>
        ) : (
          <div className="py-3 px-4 rounded-2xl bg-slate-950/60 border border-slate-800/70 text-xs text-slate-400">
            Registre pelo menos 2 pesagens para visualizar a curva de tendência.
          </div>
        )}
      </button>

      {/* Módulos de Hábitos Diários (Água, Medidas, Jejum e Calorias) */}
      <HabitsSection
        user={user}
        latestRecord={latestRecord}
        habitLogs={habitLogs}
        fastingSessions={fastingSessions}
        enabledModules={enabledHabitModules}
        heightUnit={heightUnit}
        onToggleModule={onToggleHabitModule}
        onQuickAddWater={onQuickAddWater}
        onOpenHabitModal={onOpenHabitModal}
        onDeleteHabitLog={onDeleteHabitLog}
        onStartFasting={onStartFasting}
        onStopFasting={onStopFasting}
      />

      {/* Seção de Pets (Pesagem por tara + Lembretes/Agenda) */}
      <PetsSection
        pets={pets}
        petMeasurements={petMeasurements}
        privacyMode={privacyMode}
        weightUnit={weightUnit}
        onAddPet={onAddPet}
        onEditPet={onEditPet}
        onWeighPet={onWeighPet}
        onDeletePetMeasurement={onDeletePetMeasurement}
      />

      {/* Inspetor de Pacotes BLE ao vivo (preservado) */}
      <BleInspector packets={diagnosticPackets} onClear={onClearDiagnostics} />

      {/* Composição Corporal Completa (quando há leitura ou registro recente) */}
      {(metrics || latestRecord) && (
        <div className="pt-1">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-brand-400" /> Composição Corporal Completa
            </h3>
            <div className="flex items-center gap-3">
              {reading.impedanceOhms && (
                <span className="text-[11px] font-mono text-slate-400">
                  Impedância: {reading.impedanceOhms} Ω
                </span>
              )}
              {latestRecord && (
                <button
                  type="button"
                  onClick={() => onSelectRecord(latestRecord)}
                  className="text-[11px] font-semibold text-brand-400 hover:text-brand-300"
                >
                  Ver detalhes
                </button>
              )}
            </div>
          </div>
          <MetricsGrid
            metrics={metrics ?? latestRecord?.metrics ?? null}
            weightUnit={weightUnit}
            onOpenDetails={latestRecord ? () => onSelectRecord(latestRecord) : undefined}
          />
        </div>
      )}
    </div>
  );
};
