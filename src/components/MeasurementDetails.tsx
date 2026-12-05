import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MeasurementRecord, UserProfile } from '../types';
import { StorageService } from '../services/storage';
import { MeasurementPhotoResult, PhotoStorageService } from '../services/photoStorage';
import {
  buildDetailedMetricItems,
  classifyWeightByRuler,
  computeMeasurementComparisons,
  computeWeightRulerThresholds,
  DetailedMetricItem,
  getMetricMarkerPct,
  MetricBadgeTone
} from '../services/measurementAnalysis';
import { WeightRuler } from './WeightRuler';
import {
  Activity,
  ArrowLeft,
  Award,
  BicepsFlexed,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Droplets,
  Dumbbell,
  Edit3,
  FileBarChart2,
  Flame,
  Heart,
  Image as ImageIcon,
  Loader2,
  Minus,
  Percent,
  Ruler,
  Scale,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  User,
  X,
  Zap
} from 'lucide-react';

interface MeasurementDetailsProps {
  record: MeasurementRecord;
  allRecords: MeasurementRecord[];
  user: UserProfile;
  onBack: () => void;
  onUpdateRecord: (updated: MeasurementRecord) => void;
  onDeleteRecord?: (id: string) => void;
  onSelectRecord?: (record: MeasurementRecord) => void;
}

const BADGE_STYLE_MAP: Record<MetricBadgeTone, string> = {
  sky: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  teal: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  orange: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  rose: 'bg-rose-500/15 text-rose-300 border-rose-500/30'
};

const MARKER_COLOR_MAP: Record<MetricBadgeTone, string> = {
  sky: 'bg-sky-400 border-sky-200',
  emerald: 'bg-emerald-400 border-emerald-200',
  teal: 'bg-teal-400 border-teal-200',
  amber: 'bg-amber-400 border-amber-200',
  orange: 'bg-orange-400 border-orange-200',
  rose: 'bg-rose-400 border-rose-200'
};

const METRIC_ICONS: Record<string, React.ReactNode> = {
  weight: <Scale className="w-4 h-4 text-brand-400" />,
  bmi: <Activity className="w-4 h-4 text-teal-400" />,
  bodyFatPercentage: <Flame className="w-4 h-4 text-amber-400" />,
  fatMassKg: <Flame className="w-4 h-4 text-orange-400" />,
  obesityPercentage: <Scale className="w-4 h-4 text-rose-400" />,
  musclePercentage: <Percent className="w-4 h-4 text-emerald-300" />,
  muscleMassKg: <Dumbbell className="w-4 h-4 text-emerald-400" />,
  skeletalMusclePercentage: <BicepsFlexed className="w-4 h-4 text-teal-300" />,
  skeletalMuscleMassKg: <BicepsFlexed className="w-4 h-4 text-emerald-300" />,
  proteinPercentage: <Sparkles className="w-4 h-4 text-indigo-300" />,
  waterPercentage: <Droplets className="w-4 h-4 text-sky-400" />,
  waterLiters: <Droplets className="w-4 h-4 text-cyan-400" />,
  bmrKcal: <Zap className="w-4 h-4 text-indigo-400" />,
  boneMassKg: <ShieldCheck className="w-4 h-4 text-slate-300" />,
  metabolicAge: <Clock className="w-4 h-4 text-purple-400" />,
  leanBodyMassKg: <Dumbbell className="w-4 h-4 text-teal-400" />,
  visceralFat: <Heart className="w-4 h-4 text-rose-400" />,
  idealWeightKg: <Target className="w-4 h-4 text-brand-300" />
};

const formatDateTimePt = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const formatShortDatePt = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
};

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
};

export const MeasurementDetails: React.FC<MeasurementDetailsProps> = ({
  record,
  allRecords,
  user,
  onBack,
  onUpdateRecord,
  onDeleteRecord,
  onSelectRecord
}) => {
  const [detailTab, setDetailTab] = useState<'metrics' | 'analysis'>('metrics');
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [notesDraft, setNotesDraft] = useState(record.notes ?? '');
  const [notesSavedFeedback, setNotesSavedFeedback] = useState(false);

  const [photoRecord, setPhotoRecord] = useState<MeasurementPhotoResult | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [isPhotoLoading, setIsPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const notesFeedbackTimerRef = useRef<number | null>(null);

  const [expandedMetrics, setExpandedMetrics] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setIsEditingNotes(false);
    setNotesSavedFeedback(false);
    if (notesFeedbackTimerRef.current !== null) {
      window.clearTimeout(notesFeedbackTimerRef.current);
      notesFeedbackTimerRef.current = null;
    }
    setPhotoError(null);
    setIsLightboxOpen(false);
  }, [record.id]);

  useEffect(() => {
    setNotesDraft(record.notes ?? '');
  }, [record.id, record.notes]);

  useEffect(() => {
    return () => {
      if (notesFeedbackTimerRef.current !== null) {
        window.clearTimeout(notesFeedbackTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    let currentUrl: string | null = null;

    const loadPhoto = async () => {
      setPhotoRecord(null);
      setPhotoUrl(null);
      setIsPhotoLoading(true);
      try {
        const stored = await PhotoStorageService.getPhoto(record.id);
        if (!active) return;
        if (stored) {
          currentUrl = URL.createObjectURL(stored.blob);
          setPhotoRecord(stored);
          setPhotoUrl(currentUrl);
        } else {
          setPhotoRecord(null);
          setPhotoUrl(null);
        }
      } catch {
        if (active) {
          setPhotoRecord(null);
          setPhotoUrl(null);
        }
      } finally {
        if (active) {
          setIsPhotoLoading(false);
        }
      }
    };

    loadPhoto();

    return () => {
      active = false;
      if (currentUrl) {
        URL.revokeObjectURL(currentUrl);
      }
    };
  }, [record.id]);

  const { snapshot, items: metricItems } = useMemo(
    () => buildDetailedMetricItems(record, user),
    [record, user]
  );

  const thresholds = useMemo(
    () => computeWeightRulerThresholds(snapshot.heightCm),
    [snapshot.heightCm]
  );
  const weightClassification = useMemo(
    () => classifyWeightByRuler(record.metrics.weightKg, thresholds),
    [record.metrics.weightKg, thresholds]
  );

  const comparisons = useMemo(
    () => computeMeasurementComparisons(record, allRecords, snapshot.targetWeightKg),
    [record, allRecords, snapshot.targetWeightKg]
  );

  const allExpanded = useMemo(
    () => metricItems.length > 0 && metricItems.every((item) => expandedMetrics[item.id]),
    [metricItems, expandedMetrics]
  );

  const handleSaveNotes = () => {
    const updated = StorageService.updateMeasurement(record.id, { notes: notesDraft });
    if (updated) {
      onUpdateRecord(updated);
    }
    setIsEditingNotes(false);
    setNotesSavedFeedback(true);
    if (notesFeedbackTimerRef.current !== null) {
      window.clearTimeout(notesFeedbackTimerRef.current);
    }
    notesFeedbackTimerRef.current = window.setTimeout(() => {
      setNotesSavedFeedback(false);
      notesFeedbackTimerRef.current = null;
    }, 2000);
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPhotoError(null);
    setIsPhotoLoading(true);
    try {
      const saved = await PhotoStorageService.savePhotoFromFile(record.id, file);
      const nextUrl = URL.createObjectURL(saved.blob);
      setPhotoUrl((prevUrl) => {
        if (prevUrl) URL.revokeObjectURL(prevUrl);
        return nextUrl;
      });
      setPhotoRecord(saved);

      const updated = StorageService.updateMeasurement(record.id, { hasPhoto: true });
      if (updated) {
        onUpdateRecord(updated);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao processar a imagem selecionada.';
      setPhotoError(msg);
    } finally {
      setIsPhotoLoading(false);
    }
  };

  const handleRemovePhoto = async () => {
    setPhotoError(null);
    setIsPhotoLoading(true);
    try {
      await PhotoStorageService.deletePhoto(record.id);
      setPhotoUrl((prevUrl) => {
        if (prevUrl) URL.revokeObjectURL(prevUrl);
        return null;
      });
      setPhotoRecord(null);
      setIsLightboxOpen(false);

      const updated = StorageService.updateMeasurement(record.id, { hasPhoto: false });
      if (updated) {
        onUpdateRecord(updated);
      }
    } catch {
      setPhotoError('Não foi possível remover a foto local.');
    } finally {
      setIsPhotoLoading(false);
    }
  };

  const toggleMetricExpand = (id: string) => {
    setExpandedMetrics((prev) => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const toggleExpandAll = () => {
    const nextState = !allExpanded;
    const map: Record<string, boolean> = {};
    for (const item of metricItems) {
      map[item.id] = nextState;
    }
    setExpandedMetrics(map);
  };

  const renderMetricRow = (item: DetailedMetricItem) => {
    const isExpanded = Boolean(expandedMetrics[item.id]);
    const markerPct = getMetricMarkerPct(item.value, item.scaleMin, item.scaleMax);
    const hasHealthyBand =
      item.minHealthy !== undefined &&
      item.maxHealthy !== undefined &&
      item.scaleMax > item.scaleMin;
    const bandStartPct = hasHealthyBand
      ? Math.max(
          0,
          Math.min(100, ((item.minHealthy! - item.scaleMin) / (item.scaleMax - item.scaleMin)) * 100)
        )
      : 0;
    const bandEndPct = hasHealthyBand
      ? Math.max(
          bandStartPct,
          Math.min(100, ((item.maxHealthy! - item.scaleMin) / (item.scaleMax - item.scaleMin)) * 100)
        )
      : 100;

    return (
      <div
        key={item.id}
        className="bg-slate-800/60 border border-slate-700/60 rounded-2xl overflow-hidden transition-colors hover:border-slate-600/80"
      >
        <button
          type="button"
          onClick={() => toggleMetricExpand(item.id)}
          aria-expanded={isExpanded}
          className="w-full p-3.5 text-left space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-700/70 shrink-0">
                {METRIC_ICONS[item.id] ?? <Activity className="w-4 h-4 text-brand-400" />}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-200 truncate">{item.label}</p>
                <p className="text-[10px] text-slate-400 truncate">{item.referenceText}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="text-right">
                <span className="text-sm font-extrabold text-white font-mono">
                  {item.formattedValue}
                </span>
                {item.formattedValue !== '--' && (
                  <span className="text-[10px] text-slate-400 ml-1">{item.unit}</span>
                )}
              </div>

              <span
                className={`px-2 py-0.5 text-[10px] font-bold rounded-md border ${
                  BADGE_STYLE_MAP[item.badgeTone]
                }`}
              >
                {item.badgeLabel}
              </span>

              <span className="text-slate-400">
                {isExpanded ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
            </div>
          </div>

          {/* Reference progress bar */}
          {item.value !== null && (
            <div className="relative h-1.5 w-full rounded-full bg-slate-900 border border-slate-700/60 overflow-visible">
              {hasHealthyBand && (
                <div
                  style={{
                    left: `${bandStartPct}%`,
                    width: `${Math.max(4, bandEndPct - bandStartPct)}%`
                  }}
                  className="absolute inset-y-0 rounded-full bg-emerald-500/35"
                />
              )}
              <div
                style={{ left: `${markerPct}%` }}
                className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border shadow ${
                  MARKER_COLOR_MAP[item.badgeTone]
                }`}
              />
            </div>
          )}
        </button>

        {isExpanded && (
          <div className="px-3.5 pb-3.5 pt-2.5 border-t border-slate-700/50 bg-slate-900/50 text-xs text-slate-300 space-y-1.5">
            <p className="leading-relaxed text-[11px]">{item.description}</p>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-1">
              <span>{item.referenceText}</span>
              <span className="font-mono text-slate-300">
                Atual: {item.formattedValue} {item.formattedValue !== '--' ? item.unit : ''}
              </span>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Top Action Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Voltar
        </button>

        <div className="text-center min-w-0">
          <h2 className="text-sm font-extrabold text-white truncate">Detalhes da Medição</h2>
          <p className="text-[11px] text-slate-400 truncate">{formatDateTimePt(record.timestamp)}</p>
        </div>

        {onDeleteRecord ? (
          <button
            type="button"
            onClick={() => onDeleteRecord(record.id)}
            title="Excluir medição"
            aria-label="Excluir medição"
            className="p-2 bg-slate-800 hover:bg-rose-500/15 text-slate-400 hover:text-rose-400 rounded-xl border border-slate-700 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        ) : (
          <div className="w-9" />
        )}
      </div>

      {/* Sub-navigation Tabs */}
      <div
        role="tablist"
        aria-label="Visualizações da medição"
        className="flex items-center p-1 bg-slate-900/90 border border-slate-800 rounded-2xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={detailTab === 'metrics'}
          onClick={() => setDetailTab('metrics')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-bold rounded-xl transition-all ${
            detailTab === 'metrics'
              ? 'bg-brand-500 text-slate-950 shadow-lg shadow-brand-500/20'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Scale className="w-3.5 h-3.5" /> Métricas corporais
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={detailTab === 'analysis'}
          onClick={() => setDetailTab('analysis')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-bold rounded-xl transition-all ${
            detailTab === 'analysis'
              ? 'bg-brand-500 text-slate-950 shadow-lg shadow-brand-500/20'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <FileBarChart2 className="w-3.5 h-3.5" /> Análise do relatório
        </button>
      </div>

      {detailTab === 'metrics' ? (
        <div className="space-y-4">
          {/* 1. Card Superior da Medição */}
          <section className="p-4 sm:p-5 bg-gradient-to-br from-slate-800/90 to-slate-900 border border-slate-700/80 rounded-3xl space-y-4 shadow-md">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Peso Registrado
                </span>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-4xl sm:text-5xl font-black text-white font-mono tracking-tight">
                    {record.metrics.weightKg.toFixed(1)}
                  </span>
                  <span className="text-lg font-bold text-brand-400">kg</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{formatDateTimePt(record.timestamp)}</p>
              </div>

              <div className="flex flex-col items-end gap-1.5">
                <span
                  className={`px-3 py-1 text-xs font-bold rounded-full border ${
                    BADGE_STYLE_MAP[weightClassification.tone]
                  }`}
                >
                  {weightClassification.label}
                </span>
                {record.metrics.bodyType && (
                  <span className="px-2.5 py-0.5 text-[11px] font-semibold rounded-lg bg-brand-500/10 text-brand-300 border border-brand-500/30">
                    Biotipo: {record.metrics.bodyType.label}
                  </span>
                )}
              </div>
            </div>

            {/* Editable Notes */}
            <div className="p-3 rounded-2xl bg-slate-900/70 border border-slate-700/60 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <StickyNote className="w-3.5 h-3.5 text-brand-400" />
                  Notas da medição
                </span>

                <div className="flex items-center gap-2">
                  {notesSavedFeedback && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                      <Check className="w-3 h-3" /> Salvo offline
                    </span>
                  )}
                  {!isEditingNotes && (
                    <button
                      type="button"
                      onClick={() => setIsEditingNotes(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 border border-slate-700 transition-colors"
                    >
                      <Edit3 className="w-3 h-3 text-brand-400" />
                      {record.notes ? 'Editar' : 'Adicionar nota'}
                    </button>
                  )}
                </div>
              </div>

              {isEditingNotes ? (
                <div className="space-y-2">
                  <textarea
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    rows={3}
                    maxLength={500}
                    placeholder="Ex: Pesagem em jejum logo ao acordar, após treino..."
                    aria-label="Editar notas da medição"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setNotesDraft(record.notes ?? '');
                        setIsEditingNotes(false);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 font-medium"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveNotes}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-slate-950 text-xs font-bold"
                    >
                      <Check className="w-3.5 h-3.5" /> Salvar nota
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {record.notes ? (
                    record.notes
                  ) : (
                    <span className="text-slate-500 italic">
                      Nenhuma nota adicionada a esta pesagem.
                    </span>
                  )}
                </p>
              )}
            </div>

            {/* Local Progress Photo (IndexedDB) */}
            <div className="p-3 rounded-2xl bg-slate-900/70 border border-slate-700/60 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-brand-400" />
                  <span className="text-xs font-semibold text-slate-200">
                    Foto de progresso local
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                    IndexedDB
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoFileChange}
                    className="hidden"
                    aria-label="Selecionar foto de progresso local"
                  />

                  <button
                    type="button"
                    disabled={isPhotoLoading}
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-500/15 hover:bg-brand-500/25 disabled:opacity-50 text-brand-300 text-[11px] font-semibold border border-brand-500/30 transition-colors"
                  >
                    {isPhotoLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ImageIcon className="w-3.5 h-3.5" />
                    )}
                    {photoUrl ? 'Trocar foto' : 'Anexar foto'}
                  </button>

                  {photoUrl && (
                    <button
                      type="button"
                      disabled={isPhotoLoading}
                      onClick={handleRemovePhoto}
                      aria-label="Remover foto local"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-50 text-rose-300 text-[11px] font-semibold border border-rose-500/30 transition-colors"
                    >
                      <Trash2 className="w-3 h-3" /> Remover
                    </button>
                  )}
                </div>
              </div>

              {photoError && (
                <p className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-2.5 py-1.5">
                  {photoError}
                </p>
              )}

              {photoUrl ? (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsLightboxOpen(true)}
                    className="relative group w-20 h-20 rounded-xl overflow-hidden border border-slate-700 bg-slate-950 shrink-0"
                  >
                    <img
                      src={photoUrl}
                      alt="Foto de progresso da medição"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </button>
                  <div className="min-w-0 text-[11px] text-slate-400 space-y-0.5">
                    <p className="text-slate-200 font-medium">
                      Armazenada offline no navegador
                    </p>
                    {photoRecord && (
                      <p>
                        Tamanho comprimido: <strong className="text-slate-300">{formatBytes(photoRecord.sizeBytes)}</strong>
                        {photoRecord.width && photoRecord.height
                          ? ` • ${photoRecord.width}×${photoRecord.height}px`
                          : ''}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsLightboxOpen(true)}
                      className="text-brand-400 hover:text-brand-300 font-semibold"
                    >
                      Ampliar visualização
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">
                  Adicione uma foto comprimida localmente (nunca enviada para servidores externos).
                </p>
              )}
            </div>
          </section>

          {/* 2. Régua Graduada Personalizada pela Altura */}
          <WeightRuler weightKg={record.metrics.weightKg} heightCm={snapshot.heightCm} />

          {/* 3. Comparativos */}
          <section
            aria-label="Comparativos de peso"
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            {/* Comparado com a última vez */}
            <div className="p-4 bg-slate-800/70 border border-slate-700/70 rounded-2xl flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-200">
                  Comparado com a última vez
                </span>
                {comparisons.previous && (
                  <span className="text-[10px] text-slate-400 font-mono">
                    {formatShortDatePt(comparisons.previous.previousRecord.timestamp)}
                  </span>
                )}
              </div>

              {comparisons.previous ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={`p-2 rounded-xl border ${
                        comparisons.previous.trend === 'down'
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                          : comparisons.previous.trend === 'up'
                            ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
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
                    </div>
                    <div>
                      <div className="text-lg font-extrabold text-white font-mono">
                        {comparisons.previous.weightDeltaKg > 0 ? '+' : ''}
                        {comparisons.previous.weightDeltaKg.toFixed(1)} kg
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Anterior: {comparisons.previous.previousRecord.metrics.weightKg.toFixed(1)} kg
                      </p>
                    </div>
                  </div>

                  {onSelectRecord && (
                    <button
                      type="button"
                      onClick={() => onSelectRecord(comparisons.previous!.previousRecord)}
                      className="text-[11px] font-semibold text-brand-400 hover:text-brand-300"
                    >
                      Abrir
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  Primeira medição registrada — sem pesagem anterior para comparar.
                </p>
              )}
            </div>

            {/* Melhor peso de 30 dias */}
            <div className="p-4 bg-slate-800/70 border border-slate-700/70 rounded-2xl flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-200">Melhor peso de 30 dias</span>
                {comparisons.best30Days && (
                  <span className="text-[10px] text-slate-400 font-mono">
                    {formatShortDatePt(comparisons.best30Days.bestRecord.timestamp)}
                  </span>
                )}
              </div>

              {comparisons.best30Days ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-300">
                      <Award className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-lg font-extrabold text-white font-mono">
                        {comparisons.best30Days.bestRecord.metrics.weightKg.toFixed(1)} kg
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {comparisons.best30Days.isCurrentBest
                          ? 'Esta medição é o melhor peso em 30 dias!'
                          : `Diferença atual: ${
                              comparisons.best30Days.weightDeltaFromBestKg > 0 ? '+' : ''
                            }${comparisons.best30Days.weightDeltaFromBestKg.toFixed(1)} kg`}
                      </p>
                    </div>
                  </div>

                  {comparisons.best30Days.isCurrentBest ? (
                    <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-teal-500/15 text-teal-300 border border-teal-500/30 shrink-0">
                      Recorde 30d
                    </span>
                  ) : (
                    onSelectRecord && (
                      <button
                        type="button"
                        onClick={() => onSelectRecord(comparisons.best30Days!.bestRecord)}
                        className="text-[11px] font-semibold text-brand-400 hover:text-brand-300"
                      >
                        Abrir
                      </button>
                    )
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-400">Sem histórico na janela de 30 dias.</p>
              )}
            </div>
          </section>

          {/* 4. Snapshot do Perfil na Data */}
          <section className="p-4 bg-slate-800/60 border border-slate-700/60 rounded-2xl space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                <User className="w-4 h-4 text-brand-400" />
                Snapshot do Perfil na Medição
              </div>
              {snapshot.isLegacyFallback && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-700">
                  Perfil atual (registro legado)
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-700/50">
                <span className="text-[10px] text-slate-400 block">Idade real</span>
                <strong className="text-white">{snapshot.age} anos</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-700/50">
                <span className="text-[10px] text-slate-400 flex items-center gap-1">
                  <Ruler className="w-3 h-3 text-brand-400" /> Altura
                </span>
                <strong className="text-white">{snapshot.heightCm} cm</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-700/50">
                <span className="text-[10px] text-slate-400 block">Sexo</span>
                <strong className="text-white">
                  {snapshot.gender === 'female' ? 'Feminino' : 'Masculino'}
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-700/50">
                <span className="text-[10px] text-slate-400 block">Meta / Delta</span>
                <strong className="text-white">
                  {snapshot.targetWeightKg !== undefined
                    ? `${snapshot.targetWeightKg} kg (${
                        snapshot.weightGoalDeltaKg !== undefined && snapshot.weightGoalDeltaKg > 0
                          ? '+'
                          : ''
                      }${snapshot.weightGoalDeltaKg ?? 0})`
                    : 'Não definida'}
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-700/50 col-span-2 sm:col-span-1">
                <span className="text-[10px] text-slate-400 block">Impedância</span>
                <strong className="text-white font-mono">
                  {snapshot.impedanceOhms !== undefined ? `${snapshot.impedanceOhms} Ω` : '--'}
                </strong>
              </div>
            </div>
          </section>

          {/* 5. Lista Completa das 18 Métricas */}
          <section aria-label="Lista completa das 18 métricas corporais" className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 px-1">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-brand-400" />
                Todas as Métricas ({metricItems.length})
              </h3>
              <button
                type="button"
                onClick={toggleExpandAll}
                className="text-[11px] font-semibold text-brand-400 hover:text-brand-300"
              >
                {allExpanded ? 'Recolher todas' : 'Expandir todas'}
              </button>
            </div>

            <div className="space-y-2">{metricItems.map(renderMetricRow)}</div>
          </section>
        </div>
      ) : (
        /* Aba Análise do relatório — base para Fase 2.2 (APE-969) */
        <section className="p-5 bg-slate-800/70 border border-slate-700/70 rounded-3xl space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-brand-500/15 text-brand-400">
              <FileBarChart2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Análise do Relatório</h3>
              <p className="text-xs text-slate-400">
                Resumo de biotipo e metas de composição corporal
              </p>
            </div>
          </div>

          {record.metrics.bodyType && (
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-700/60 space-y-1.5">
              <span className="text-[11px] text-brand-300 font-semibold uppercase tracking-wider">
                Tipo de Corpo Classificado
              </span>
              <div className="text-base font-bold text-white">{record.metrics.bodyType.label}</div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {record.metrics.bodyType.description}
              </p>
            </div>
          )}

          {record.metrics.weightControlAdvice && (
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-700/60 space-y-2">
              <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">
                Controle de Peso Sugerido
              </span>
              <p className="text-xs text-slate-200 leading-relaxed">
                {record.metrics.weightControlAdvice.summary}
              </p>
              <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
                <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/50">
                  <span className="text-[10px] text-slate-400 block">Peso</span>
                  <strong className="font-mono text-white">
                    {record.metrics.weightControlAdvice.weightDeltaKg > 0 ? '+' : ''}
                    {record.metrics.weightControlAdvice.weightDeltaKg} kg
                  </strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/50">
                  <span className="text-[10px] text-slate-400 block">Gordura</span>
                  <strong className="font-mono text-white">
                    {record.metrics.weightControlAdvice.fatDeltaKg > 0 ? '+' : ''}
                    {record.metrics.weightControlAdvice.fatDeltaKg} kg
                  </strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/50">
                  <span className="text-[10px] text-slate-400 block">Músculo</span>
                  <strong className="font-mono text-white">
                    {record.metrics.weightControlAdvice.muscleDeltaKg > 0 ? '+' : ''}
                    {record.metrics.weightControlAdvice.muscleDeltaKg} kg
                  </strong>
                </div>
              </div>
            </div>
          )}

          <p className="text-[11px] text-slate-400">
            Visualização completa com silhueta anatômica e matriz IMC × Gordura % será expandida na próxima etapa (APE-969).
          </p>
        </section>
      )}

      {/* Lightbox Modal for Progress Photo */}
      {isLightboxOpen && photoUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Visualização ampliada da foto de progresso"
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsLightboxOpen(false)}
        >
          <div
            className="relative max-w-xl w-full bg-slate-900 border border-slate-700 rounded-3xl p-3 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-slate-200">
                Foto de progresso • {formatDateTimePt(record.timestamp)}
              </span>
              <button
                type="button"
                onClick={() => setIsLightboxOpen(false)}
                aria-label="Fechar visualização ampliada"
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={photoUrl}
              alt="Foto de progresso ampliada"
              className="w-full max-h-[75vh] object-contain rounded-2xl bg-slate-950"
            />
          </div>
        </div>
      )}
    </div>
  );
};
