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
import {
  ANDROID_APK_RELEASES_URL,
  BluetoothScaleService,
  CHROME_EXPERIMENTAL_FLAG_URL
} from '../services/bluetooth';
import {
  classifyWeightByRuler,
  computeMeasurementComparisons,
  computeWeightRulerThresholds,
  getWeightRulerPositionPct
} from '../services/measurementAnalysis';
import {
  buildSparklineGeometry,
  buildTrendSeries,
  computeTrendSummary,
  formatPrivacyDelta
} from '../services/dashboardMetrics';
import { ScaleGauge } from './ScaleGauge';
import { HabitsSection } from './HabitsSection';
import { PetsSection } from './PetsSection';
import {
  Bluetooth,
  Check,
  Copy,
  Eye,
  EyeOff,
  Minus,
  MoreHorizontal,
  Scale,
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
  onOpenMoreActions?: () => void;
  onStartWeighing?: () => void;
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

function getStatusTextClass(rating: string): string {
  return rating === 'healthy' ? 'text-success' : 'text-warning';
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  user,
  records,
  habitLogs,
  fastingSessions = [],
  enabledHabitModules = ALL_HABIT_MODULES,
  privacyMode,
  status,
  reading,
  deviceName,
  isPassiveScanSupported,
  errorMessage,
  weightUnit = 'kg',
  heightUnit = 'cm',
  onTogglePrivacy,
  onSelectRecord,
  onOpenTrendChart,
  onOpenMoreActions = noopFn,
  onStartWeighing,
  onStartPassiveScan,
  onConnectGatt,
  onDisconnect,
  onSimulate,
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
  const [scannerNoticeDismissed, setScannerNoticeDismissed] = useState(false);
  const [showActivationGuide, setShowActivationGuide] = useState(false);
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

  const formattedWeightNumber =
    displayWeight !== null
      ? privacyMode
        ? '***'
        : formatWeight(displayWeight, weightUnit, { decimals: 1 }).replace(/\s*(kg|lb)$/i, '')
      : '--,-';

  const handleCopyFlagUrl = async () => {
    try {
      await navigator.clipboard.writeText(CHROME_EXPERIMENTAL_FLAG_URL);
      setFlagCopied(true);
      window.setTimeout(() => setFlagCopied(false), 2000);
    } catch {
      // Fallback silencioso
    }
  };

  const handleStartWeighing = () => {
    if (onStartWeighing) {
      onStartWeighing();
      return;
    }
    setShowLiveGauge(true);
    onStartPassiveScan();
  };

  const showPassiveScanNotice =
    isIdle &&
    !BluetoothScaleService.isNativePlatform() &&
    !isPassiveScanSupported &&
    !isWeighingActive &&
    !scannerNoticeDismissed;

  const rulerLabels = [
    Math.round(rulerThresholds.minKg),
    Math.round(rulerThresholds.lowMaxKg),
    Math.round(rulerThresholds.healthyMaxKg),
    Math.round(rulerThresholds.highMaxKg),
    Math.round(rulerThresholds.maxKg)
  ];

  return (
    <div className="space-y-6 pb-20 animate-fade-in">
      {/* Resumo principal da última pesagem */}
      <section aria-label="Resumo da última pesagem" data-testid="dashboard-main-card" className="space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-medium text-text-muted truncate">
              {latestRecord
                ? `${new Date(latestRecord.timestamp).toLocaleString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit'
                  })} · balança OKOK`
                : 'Nenhuma pesagem salva'}
            </p>
          </div>

          <button
            type="button"
            onClick={onTogglePrivacy}
            aria-label={privacyMode ? 'Mostrar valores de peso' : 'Ocultar valores de peso'}
            aria-pressed={privacyMode}
            data-testid="privacy-toggle"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-surface border border-border text-text-secondary hover:text-text-primary flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            {privacyMode ? (
              <EyeOff className="w-5 h-5" strokeWidth={2} />
            ) : (
              <Eye className="w-5 h-5" strokeWidth={2} />
            )}
          </button>
        </div>

        {/* Peso grande */}
        <div className="space-y-1">
          <div className="flex items-baseline gap-2" data-testid="dashboard-weight-value">
            <span className="font-display font-extrabold text-[88px] sm:text-[107px] leading-none tracking-tight text-text-primary">
              {formattedWeightNumber}
            </span>
            <span className="font-display font-bold text-4xl text-text-secondary">
              {weightUnit}
            </span>
          </div>

          {comparisons?.previous ? (
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              <span
                className={`inline-flex items-center gap-1 ${
                  comparisons.previous.trend === 'down'
                    ? 'text-success'
                    : comparisons.previous.trend === 'up'
                      ? 'text-warning'
                      : 'text-text-muted'
                }`}
              >
                {comparisons.previous.trend === 'down' ? (
                  <TrendingDown className="w-4 h-4" strokeWidth={2} />
                ) : comparisons.previous.trend === 'up' ? (
                  <TrendingUp className="w-4 h-4" strokeWidth={2} />
                ) : (
                  <Minus className="w-4 h-4" strokeWidth={2} />
                )}
                {formatPrivacyDelta(comparisons.previous.weightDeltaKg, privacyMode, weightUnit)}
              </span>
              <span className="text-xs font-medium text-text-muted">desde a última vez</span>
            </p>
          ) : (
            <p className="text-xs font-medium text-text-muted">
              {latestRecord ? 'Primeira medição registrada' : 'Suba na balança para começar'}
            </p>
          )}
        </div>

        {/* Faixa de IMC */}
        <div className="space-y-2" data-testid="segmented-classification-bar">
          <div className="relative pt-1 pb-1">
            <div className="grid grid-cols-4 gap-1 h-2.5 rounded-full overflow-hidden">
              <div className="bg-range-low" title="Baixo" />
              <div className="bg-range-healthy" title="Saudável" />
              <div className="bg-range-over" title="Sobrepeso" />
              <div className="bg-range-obese" title="Obesidade" />
            </div>
            {displayWeight !== null && (
              <div
                style={{ left: `${positionPct}%` }}
                className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-text-primary border-2 border-surface pointer-events-none"
              />
            )}
          </div>

          <div className="flex items-center justify-between text-xs font-medium text-text-muted">
            {rulerLabels.map((val, idx) => (
              <span key={`${val}-${idx}`}>{val}</span>
            ))}
          </div>

          <div className="grid grid-cols-4 gap-2 text-xs">
            {[
              { id: 'low', label: 'Baixo', swatch: 'bg-range-low' },
              { id: 'healthy', label: 'Saudável', swatch: 'bg-range-healthy' },
              { id: 'high', label: 'Sobrepeso', swatch: 'bg-range-over' },
              { id: 'obese', label: 'Obesidade', swatch: 'bg-range-obese' }
            ].map((item) => {
              const isCurrent = weightClass?.id === item.id;
              return (
                <div key={item.id} className="flex items-center gap-1.5 min-w-0">
                  <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${item.swatch}`} />
                  <span
                    className={`truncate ${
                      isCurrent ? 'font-bold text-text-primary' : 'font-normal text-text-muted'
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3 métricas-chave sem caixa */}
        {latestRecord && (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="min-w-0">
                <p className="text-xs font-medium text-text-muted">IMC</p>
                <p className="text-xl font-bold text-text-primary">
                  {privacyMode ? '***' : latestRecord.metrics.bmi.value}
                </p>
                <p
                  className={`text-xs font-semibold truncate ${getStatusTextClass(
                    latestRecord.metrics.bmi.rating
                  )}`}
                >
                  {latestRecord.metrics.bmi.ratingLabel}
                </p>
              </div>

              <div className="min-w-0">
                <p className="text-xs font-medium text-text-muted">Gordura</p>
                <p className="text-xl font-bold text-text-primary">
                  {privacyMode ? '***' : `${latestRecord.metrics.bodyFatPercentage.value}%`}
                </p>
                <p
                  className={`text-xs font-semibold truncate ${getStatusTextClass(
                    latestRecord.metrics.bodyFatPercentage.rating
                  )}`}
                >
                  {latestRecord.metrics.bodyFatPercentage.ratingLabel}
                </p>
              </div>

              <div className="min-w-0">
                <p className="text-xs font-medium text-text-muted">Músculo</p>
                <p className="text-xl font-bold text-text-primary">
                  {privacyMode
                    ? '***'
                    : formatWeight(latestRecord.metrics.muscleMassKg.value, weightUnit)}
                </p>
                <p
                  className={`text-xs font-semibold truncate ${getStatusTextClass(
                    latestRecord.metrics.muscleMassKg.rating
                  )}`}
                >
                  {latestRecord.metrics.muscleMassKg.ratingLabel}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectRecord(latestRecord)}
              data-testid="home-all-metrics-link"
              className="min-h-[44px] inline-flex items-center text-sm font-semibold text-brand underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded"
            >
              Ver as 22 métricas da medição
            </button>
          </div>
        )}
      </section>

      {/* Card Últimos 30 dias (único card da Home) */}
      <button
        type="button"
        onClick={onOpenTrendChart}
        data-testid="weight-trend-card"
        className="w-full p-4 bg-surface hover:bg-bg-app border border-border rounded-xl text-left transition-colors space-y-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-text-primary">Últimos 30 dias</h2>
            <p className="text-xs font-medium text-text-muted mt-0.5">
              Toque para ver o gráfico completo
            </p>
          </div>

          <span
            className={`text-base font-bold shrink-0 ${
              trendSummary.deltaValue !== null && trendSummary.deltaValue < 0
                ? 'text-success'
                : trendSummary.deltaValue !== null && trendSummary.deltaValue > 0
                  ? 'text-warning'
                  : 'text-text-muted'
            }`}
          >
            {trendSummary.deltaValue !== null
              ? formatPrivacyDelta(trendSummary.deltaValue, privacyMode, weightUnit)
              : '--'}
          </span>
        </div>

        {trendSeries.length >= 2 ? (
          <div className="w-full h-14 flex items-center">
            <svg
              viewBox="0 0 240 56"
              className="w-full h-full overflow-visible"
              aria-label="Gráfico de tendência de peso dos últimos 30 dias"
            >
              {sparkline.areaPath && (
                <path d={sparkline.areaPath} fill="var(--color-brand-tint)" />
              )}
              <path
                d={sparkline.linePath}
                fill="none"
                stroke="var(--color-brand)"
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
                  fill="var(--color-brand)"
                />
              ))}
            </svg>
          </div>
        ) : (
          <p className="text-xs font-medium text-text-muted">
            Registre pelo menos 2 pesagens para visualizar a curva de tendência.
          </p>
        )}
      </button>

      {/* Painel de Pesagem BLE ao Vivo (quando ativo) */}
      {isWeighingActive && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-text-primary">Pesagem ao vivo</span>
            {isIdle && (
              <button
                type="button"
                onClick={() => setShowLiveGauge(false)}
                className="min-h-[44px] px-3 text-sm font-semibold text-brand hover:underline rounded-xl"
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

      {/* Aviso dispensável do Scanner Passivo (quando balança não é detectada) */}
      {showPassiveScanNotice && (
        <div
          data-testid="passive-scan-notice"
          className="p-4 bg-warning-tint border border-warning rounded-xl space-y-3"
        >
          <div className="flex items-start gap-2.5">
            <Bluetooth className="w-5 h-5 text-warning shrink-0 mt-0.5" strokeWidth={2} />
            <div className="space-y-1">
              <p className="text-sm font-bold text-text-primary">
                O navegador não encontrou sua balança
              </p>
              <p className="text-sm font-medium text-text-secondary">
                Balanças OKOK só enviam o peso por sinal aberto. Ative a leitura passiva no Chrome
                ou use o app Android.
              </p>
            </div>
          </div>

          {showActivationGuide && (
            <div className="p-3 rounded-xl bg-surface border border-border space-y-2">
              <div className="flex items-center gap-2">
                <code className="flex-1 px-2.5 py-2 rounded-lg bg-bg-app border border-border text-xs text-text-primary truncate">
                  {CHROME_EXPERIMENTAL_FLAG_URL}
                </code>
                <button
                  type="button"
                  onClick={handleCopyFlagUrl}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-brand-tint text-text-primary text-xs font-semibold shrink-0"
                >
                  {flagCopied ? (
                    <Check className="w-4 h-4 text-success" strokeWidth={2} />
                  ) : (
                    <Copy className="w-4 h-4" strokeWidth={2} />
                  )}
                  {flagCopied ? 'Copiado!' : 'Copiar'}
                </button>
              </div>
              <p className="text-xs font-medium text-text-secondary">
                Ou baixe o{' '}
                <a
                  href={ANDROID_APK_RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand font-semibold underline"
                >
                  App Android (.apk) nas GitHub Releases
                </a>
                .
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowActivationGuide((prev) => !prev)}
              className="min-h-[44px] px-4 rounded-xl bg-surface border border-border text-text-primary text-sm font-semibold hover:bg-bg-app transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Ver como ativar
            </button>
            <button
              type="button"
              onClick={() => setScannerNoticeDismissed(true)}
              data-testid="dismiss-passive-scan-notice"
              className="min-h-[44px] px-4 rounded-xl bg-brand-tint text-text-primary text-sm font-semibold hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Agora não
            </button>
          </div>
        </div>
      )}

      {/* Hábitos Diários (Hoje) */}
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

      {/* Pets */}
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

      {/* Rodapé fixo com CTA único 'Pesar agora' + botão '⋯' */}
      <div className="fixed bottom-16 inset-x-0 z-30 bg-bg-app border-t border-border py-2.5 px-4">
        <div className="max-w-3xl mx-auto flex items-center gap-2">
          <button
            type="button"
            onClick={handleStartWeighing}
            data-testid="cta-start-weighing"
            className="flex-1 min-h-[52px] px-4 rounded-xl bg-brand text-on-brand text-base font-bold flex items-center justify-center gap-2 transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <Scale className="w-5 h-5" strokeWidth={2} />
            Pesar agora
          </button>

          <button
            type="button"
            onClick={onOpenMoreActions}
            data-testid="cta-more-actions"
            aria-label="Outras formas de registrar"
            className="min-w-[52px] min-h-[52px] rounded-xl bg-surface border border-border text-text-primary flex items-center justify-center hover:bg-bg-app transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <MoreHorizontal className="w-6 h-6" strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  );
};
