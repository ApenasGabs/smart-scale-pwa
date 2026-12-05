import React, { useMemo, useRef, useState } from 'react';
import { HeightUnit, MeasurementRecord, UserProfile, WeightUnit } from '../types';
import {
  convertWeightFromKg,
  formatHeight,
  formatWeight,
  formatWeightValue
} from '../services/units';
import { OkokImportResult, StorageService } from '../services/storage';
import {
  filterMeasurements,
  formatSignedDelta,
  groupMeasurementsByMonth,
  SHIFT_FILTER_OPTIONS,
  ShiftFilter
} from '../services/historyAnalytics';
import { HistoryComparisonModal } from './HistoryComparisonModal';
import {
  Trash2,
  Calendar,
  FileSpreadsheet,
  Database,
  Upload,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CheckCircle2,
  AlertCircle,
  Camera,
  StickyNote,
  X,
  User,
  CheckSquare,
  Square,
  GitCompare,
  Clock,
  FilterX
} from 'lucide-react';

interface HistoryListProps {
  records: MeasurementRecord[];
  user?: UserProfile;
  weightUnit?: WeightUnit;
  heightUnit?: HeightUnit;
  onDelete: (id: string) => void;
  onDeleteMany?: (ids: string[]) => void;
  onSelectRecord?: (record: MeasurementRecord) => void;
  onImportComplete?: (result: OkokImportResult) => void;
}

interface ImportBannerState {
  kind: 'success' | 'warning' | 'error';
  message: string;
}

export const HistoryList: React.FC<HistoryListProps> = ({
  records,
  user,
  weightUnit = 'kg',
  heightUnit = 'cm',
  onDelete,
  onDeleteMany,
  onSelectRecord,
  onImportComplete
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importBanner, setImportBanner] = useState<ImportBannerState | null>(null);

  // Filtros de turno e período
  const [shiftFilter, setShiftFilter] = useState<ShiftFilter>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Acordeões mensais (por padrão o primeiro mês é aberto)
  const [openMonths, setOpenMonths] = useState<Record<string, boolean>>({});

  // Modo de seleção múltipla (exclusão em lote e comparação)
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmBatchDelete, setConfirmBatchDelete] = useState(false);
  const [isComparisonOpen, setIsComparisonOpen] = useState(false);

  const hasActiveFilters = shiftFilter !== 'all' || startDate !== '' || endDate !== '';

  const filteredRecords = useMemo(
    () =>
      filterMeasurements(records, {
        shift: shiftFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined
      }),
    [records, shiftFilter, startDate, endDate]
  );

  const monthlyGroups = useMemo(
    () => groupMeasurementsByMonth(filteredRecords),
    [filteredRecords]
  );

  const selectedRecords = useMemo(() => {
    const idSet = new Set(selectedIds);
    return records.filter((r) => idSet.has(r.id));
  }, [records, selectedIds]);

  const handleClearFilters = () => {
    setShiftFilter('all');
    setStartDate('');
    setEndDate('');
  };

  const toggleMonthOpen = (monthKey: string, defaultOpen: boolean) => {
    setOpenMonths((prev) => {
      const current = prev[monthKey] ?? defaultOpen;
      return { ...prev, [monthKey]: !current };
    });
  };

  const toggleSelectionMode = () => {
    setSelectionMode((prev) => {
      if (prev) {
        setSelectedIds([]);
        setConfirmBatchDelete(false);
        setIsComparisonOpen(false);
      }
      return !prev;
    });
  };

  const toggleSelectRecord = (id: string) => {
    setConfirmBatchDelete(false);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllFiltered = () => {
    setConfirmBatchDelete(false);
    const filteredIds = filteredRecords.map((r) => r.id);
    const allSelected =
      filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredIds);
    }
  };

  const handleConfirmBatchDelete = () => {
    if (selectedIds.length === 0) return;
    if (onDeleteMany) {
      onDeleteMany(selectedIds);
    } else {
      selectedIds.forEach((id) => onDelete(id));
    }
    setSelectedIds([]);
    setConfirmBatchDelete(false);
    setSelectionMode(false);
  };

  const handleExportCSV = () => {
    const csv = StorageService.exportToCSV(user?.id);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smart-scale-history-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJSON = () => {
    const json = StorageService.exportToJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smart-scale-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsImporting(true);
    try {
      const result = await StorageService.importFromOKOKFile(file, user);
      if (result.totalParsed === 0) {
        setImportBanner({
          kind: 'error',
          message:
            'Nenhum registro válido encontrado. Verifique se o arquivo é uma planilha OKOK (.xls ou .csv).'
        });
      } else if (result.importedCount === 0 && result.skippedCount > 0) {
        setImportBanner({
          kind: 'warning',
          message: `Nenhuma medição nova importada: ${result.skippedCount} registro(s) ignorado(s) por já existirem no histórico.`
        });
      } else {
        const extraInvalid =
          result.invalidCount > 0 ? ` • ${result.invalidCount} linha(s) inválida(s)` : '';
        setImportBanner({
          kind: 'success',
          message: `Importação concluída: ${result.importedCount} importada(s) • ${result.skippedCount} duplicada(s) ignorada(s)${extraInvalid}.`
        });
      }
      onImportComplete?.(result);
    } catch {
      setImportBanner({
        kind: 'error',
        message: 'Não foi possível ler o arquivo selecionado. Tente exportar novamente em .xls ou .csv.'
      });
    } finally {
      setIsImporting(false);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const formatDate = (isoString: string) => {
    const d = new Date(isoString);
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const allFilteredSelected =
    filteredRecords.length > 0 && filteredRecords.every((r) => selectedIds.includes(r.id));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
        <div>
          <h3 className="text-base font-bold text-white">Histórico de Pesagens</h3>
          <p className="text-xs text-slate-400">
            {hasActiveFilters
              ? `${filteredRecords.length} de ${records.length} medições filtradas`
              : `${records.length} medições salvas localmente`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xls,.csv,application/vnd.ms-excel,text/csv"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Importar planilha OKOK (.xls ou .csv)"
          />

          <button
            type="button"
            onClick={toggleSelectionMode}
            disabled={records.length === 0}
            data-testid="toggle-selection-mode"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors disabled:opacity-50 ${
              selectionMode
                ? 'bg-brand-500/20 border-brand-500/50 text-brand-200'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5 text-brand-400" />
            {selectionMode ? 'Cancelar seleção' : 'Selecionar'}
          </button>

          <button
            type="button"
            onClick={handleImportClick}
            disabled={isImporting}
            title="Importar histórico do app OKOK (.xls ou .csv)"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-500/15 hover:bg-brand-500/25 disabled:opacity-50 text-brand-300 text-xs font-semibold rounded-xl border border-brand-500/40 transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-brand-400" />
            {isImporting ? 'Importando...' : 'Importar OKOK'}
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={records.length === 0}
            title="Exportar CSV completo (22 métricas OKOK + impedância e visceral)"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-300 text-xs font-medium rounded-xl border border-slate-700 transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" /> Exportar CSV
          </button>

          <button
            type="button"
            onClick={handleExportJSON}
            disabled={records.length === 0}
            title="Backup JSON completo"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-300 text-xs font-medium rounded-xl border border-slate-700 transition-colors"
          >
            <Database className="w-3.5 h-3.5 text-brand-400" /> JSON
          </button>
        </div>
      </div>

      {/* Filtros de Turno & Período */}
      {records.length > 0 && (
        <div
          className="p-3 bg-slate-900/70 border border-slate-800 rounded-2xl space-y-3"
          data-testid="history-filters"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 mr-1">
              <Clock className="w-3.5 h-3.5 text-brand-400" /> Turno:
            </span>
            {SHIFT_FILTER_OPTIONS.map((option) => {
              const active = shiftFilter === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setShiftFilter(option.id)}
                  aria-pressed={active}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition-colors ${
                    active
                      ? 'bg-brand-500/20 border-brand-500/50 text-brand-200'
                      : 'bg-slate-800/70 border-slate-700/70 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-[10px] font-medium text-slate-400">
              <span>De</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                aria-label="Data inicial"
                className="px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-brand-500"
              />
            </label>

            <label className="flex flex-col gap-1 text-[10px] font-medium text-slate-400">
              <span>Até</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                aria-label="Data final"
                className="px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-brand-500"
              />
            </label>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium rounded-xl border border-slate-700 transition-colors"
              >
                <FilterX className="w-3.5 h-3.5 text-slate-400" /> Limpar filtros
              </button>
            )}
          </div>
        </div>
      )}

      {/* Barra de Seleção Múltipla */}
      {selectionMode && (
        <div
          className="p-3 bg-slate-800/80 border border-brand-500/30 rounded-2xl space-y-2.5"
          data-testid="selection-action-bar"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSelectAllFiltered}
                disabled={filteredRecords.length === 0}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-900 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-xl border border-slate-700 transition-colors disabled:opacity-50"
              >
                {allFilteredSelected ? (
                  <CheckSquare className="w-3.5 h-3.5 text-brand-400" />
                ) : (
                  <Square className="w-3.5 h-3.5 text-slate-400" />
                )}
                {allFilteredSelected ? 'Desmarcar tudo' : 'Selecionar filtradas'}
              </button>
              <span className="text-xs font-semibold text-slate-200">
                {selectedIds.length} selecionada(s)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsComparisonOpen(true)}
                disabled={selectedRecords.length !== 2}
                title={
                  selectedRecords.length === 2
                    ? 'Comparar as 2 medições selecionadas lado a lado'
                    : 'Selecione exatamente 2 medições para comparar'
                }
                data-testid="compare-selected-btn"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-500 hover:bg-brand-600 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 text-xs font-bold rounded-xl transition-colors"
              >
                <GitCompare className="w-3.5 h-3.5" />
                Comparar ({selectedRecords.length}/2)
              </button>

              <button
                type="button"
                onClick={() => setConfirmBatchDelete(true)}
                disabled={selectedIds.length === 0}
                data-testid="batch-delete-btn"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-40 text-rose-200 text-xs font-semibold rounded-xl border border-rose-500/40 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                Excluir ({selectedIds.length})
              </button>
            </div>
          </div>

          {confirmBatchDelete && selectedIds.length > 0 && (
            <div
              role="alertdialog"
              aria-label="Confirmar exclusão em lote"
              className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <span className="text-rose-200">
                Confirmar exclusão permanente de <strong>{selectedIds.length}</strong> medição(ões)?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmBatchDelete(false)}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg border border-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBatchDelete}
                  data-testid="confirm-batch-delete-btn"
                  className="px-3 py-1 bg-rose-500 hover:bg-rose-600 text-white font-semibold rounded-lg"
                >
                  Confirmar exclusão
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {importBanner && (
        <div
          role="status"
          className={`p-3 rounded-2xl border text-xs flex items-start justify-between gap-2 ${
            importBanner.kind === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
              : importBanner.kind === 'warning'
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
          }`}
        >
          <div className="flex items-start gap-2">
            {importBanner.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  importBanner.kind === 'warning' ? 'text-amber-400' : 'text-rose-400'
                }`}
              />
            )}
            <span>{importBanner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setImportBanner(null)}
            aria-label="Fechar aviso de importação"
            className="p-0.5 text-slate-400 hover:text-white rounded-md"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {records.length === 0 ? (
        <div className="p-8 text-center bg-slate-800/30 border border-slate-800 rounded-2xl text-slate-500">
          <Calendar className="w-8 h-8 mx-auto mb-2 text-slate-600" />
          <p className="text-sm">Nenhum registro no histórico.</p>
          <p className="text-xs text-slate-400 mt-1">
            As pesagens estabilizadas serão salvas aqui automaticamente ou você pode importar seu histórico do OKOK (.xls/.csv).
          </p>
        </div>
      ) : monthlyGroups.length === 0 ? (
        <div className="p-8 text-center bg-slate-800/30 border border-slate-800 rounded-2xl text-slate-400 space-y-2">
          <FilterX className="w-8 h-8 mx-auto text-slate-600" />
          <p className="text-sm font-medium text-slate-300">
            Nenhuma medição encontrada para os filtros aplicados.
          </p>
          <button
            type="button"
            onClick={handleClearFilters}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-brand-300 rounded-xl border border-slate-700"
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <div className="space-y-3" data-testid="monthly-accordions">
          {monthlyGroups.map((group, groupIndex) => {
            const isMonthOpen = openMonths[group.monthKey] ?? groupIndex === 0;
            const convertedGroupDelta =
              group.weightDeltaKg !== null
                ? convertWeightFromKg(group.weightDeltaKg, weightUnit)
                : null;
            const weightDeltaStr = formatSignedDelta(convertedGroupDelta, weightUnit, 1);
            const fatDeltaStr = formatSignedDelta(group.bodyFatDeltaPct, '%', 1);

            return (
              <section
                key={group.monthKey}
                className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden"
                data-testid={`month-group-${group.monthKey}`}
              >
                <button
                  type="button"
                  onClick={() => toggleMonthOpen(group.monthKey, groupIndex === 0)}
                  aria-expanded={isMonthOpen}
                  className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-slate-900/90 hover:bg-slate-800/70 transition-colors text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-bold text-white font-mono">
                      {group.monthKey}
                    </span>
                    <span className="px-2 py-0.5 text-[11px] font-medium rounded-lg bg-slate-800 text-slate-300 border border-slate-700">
                      {group.count} {group.count === 1 ? 'medição' : 'medições'}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="text-slate-400">
                        Peso:{' '}
                        <strong
                          className={
                            group.weightDeltaKg === null || group.weightDeltaKg === 0
                              ? 'text-slate-300'
                              : group.weightDeltaKg < 0
                                ? 'text-emerald-300'
                                : 'text-amber-300'
                          }
                        >
                          {weightDeltaStr}
                        </strong>
                      </span>
                      <span className="text-slate-600">•</span>
                      <span className="text-slate-400">
                        Gordura:{' '}
                        <strong
                          className={
                            group.bodyFatDeltaPct === null || group.bodyFatDeltaPct === 0
                              ? 'text-slate-300'
                              : group.bodyFatDeltaPct < 0
                                ? 'text-emerald-300'
                                : 'text-amber-300'
                          }
                        >
                          {fatDeltaStr}
                        </strong>
                      </span>
                    </div>
                    {isMonthOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </div>
                </button>

                {isMonthOpen && (
                  <div className="p-2.5 space-y-2.5 border-t border-slate-800/80">
                    {group.records.map((r) => {
                      const isExpanded = expandedId === r.id;
                      const isSelected = selectedIds.includes(r.id);
                      const m = r.metrics;
                      const musclePct =
                        m.musclePercentage?.value ??
                        (m.weightKg > 0
                          ? Number(((m.muscleMassKg.value / m.weightKg) * 100).toFixed(1))
                          : undefined);

                      return (
                        <div
                          key={r.id}
                          className={`bg-slate-800/60 border rounded-2xl transition-all overflow-hidden ${
                            isSelected
                              ? 'border-brand-500/70 bg-brand-500/5'
                              : 'border-slate-700/60 hover:border-slate-600'
                          }`}
                        >
                          <div className="p-3.5 flex items-center justify-between gap-2">
                            {selectionMode && (
                              <button
                                type="button"
                                onClick={() => toggleSelectRecord(r.id)}
                                aria-label={`Selecionar medição de ${formatDate(r.timestamp)}`}
                                aria-pressed={isSelected}
                                className="p-1.5 text-slate-300 hover:text-brand-300 rounded-lg shrink-0"
                              >
                                {isSelected ? (
                                  <CheckSquare className="w-4 h-4 text-brand-400" />
                                ) : (
                                  <Square className="w-4 h-4 text-slate-500" />
                                )}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                if (selectionMode) {
                                  toggleSelectRecord(r.id);
                                } else if (onSelectRecord) {
                                  onSelectRecord(r);
                                } else {
                                  toggleExpand(r.id);
                                }
                              }}
                              aria-expanded={!selectionMode && !onSelectRecord ? isExpanded : undefined}
                              className="flex-1 flex items-center gap-3 text-left min-w-0"
                            >
                              <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-700 flex flex-col items-center justify-center shrink-0">
                                <span className="text-sm font-bold text-white font-mono leading-none">
                                  {formatWeightValue(m.weightKg, weightUnit)}
                                </span>
                                <span className="text-[10px] text-brand-400 font-medium">{weightUnit}</span>
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-semibold text-slate-200">
                                    {formatDate(r.timestamp)}
                                  </span>
                                  {m.bodyType && (
                                    <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-brand-500/10 text-brand-300 border border-brand-500/20">
                                      {m.bodyType.label}
                                    </span>
                                  )}
                                  {r.notes && (
                                    <span
                                      title="Medição com notas"
                                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] rounded bg-slate-900 text-slate-300 border border-slate-700"
                                    >
                                      <StickyNote className="w-2.5 h-2.5 text-brand-400" />
                                    </span>
                                  )}
                                  {r.hasPhoto && (
                                    <span
                                      title="Medição com foto local"
                                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] rounded bg-slate-900 text-slate-300 border border-slate-700"
                                    >
                                      <Camera className="w-2.5 h-2.5 text-emerald-400" />
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[11px] text-slate-400">
                                  <span>
                                    Gordura:{' '}
                                    <strong className="text-slate-200">
                                      {m.bodyFatPercentage.value}%
                                    </strong>
                                  </span>
                                  <span>•</span>
                                  <span>
                                    Músculo:{' '}
                                    <strong className="text-slate-200">
                                      {m.muscleMassKg.value}kg
                                    </strong>
                                  </span>
                                  <span>•</span>
                                  <span>
                                    IMC: <strong className="text-slate-200">{m.bmi.value}</strong>
                                  </span>
                                  {m.weightGoalDeltaKg !== undefined && (
                                    <>
                                      <span className="hidden sm:inline">•</span>
                                      <span className="hidden sm:inline">
                                        Meta:{' '}
                                        <strong className="text-slate-200">
                                          {m.weightGoalDeltaKg > 0
                                            ? `+${m.weightGoalDeltaKg}`
                                            : m.weightGoalDeltaKg}
                                          kg
                                        </strong>
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>

                              {!selectionMode && (
                                <span className="p-1.5 text-slate-400 hover:text-white rounded-lg shrink-0">
                                  {onSelectRecord ? (
                                    <ChevronRight className="w-4 h-4" />
                                  ) : isExpanded ? (
                                    <ChevronUp className="w-4 h-4" />
                                  ) : (
                                    <ChevronDown className="w-4 h-4" />
                                  )}
                                </span>
                              )}
                            </button>

                            {!selectionMode && (
                              <button
                                type="button"
                                onClick={() => onDelete(r.id)}
                                title="Excluir medição"
                                aria-label="Excluir medição"
                                className="p-2 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors shrink-0"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          {isExpanded && !selectionMode && (
                            <div className="px-3.5 pb-3.5 pt-3 border-t border-slate-700/60 bg-slate-900/50 space-y-3">
                              {/* Profile Snapshot */}
                              <div className="p-2.5 rounded-xl bg-slate-800/70 border border-slate-700/50 text-[11px]">
                                <div className="flex items-center gap-1.5 font-semibold text-slate-200 mb-1.5">
                                  <User className="w-3.5 h-3.5 text-brand-400" />
                                  Snapshot do Perfil na Data
                                </div>
                                {r.profileSnapshot ? (
                                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-slate-300">
                                    <div>
                                      <span className="text-slate-400 block text-[10px]">Idade</span>
                                      <strong>{r.profileSnapshot.age} anos</strong>
                                    </div>
                                    <div>
                                      <span className="text-slate-400 block text-[10px]">Altura</span>
                                      <strong>{formatHeight(r.profileSnapshot.heightCm, heightUnit)}</strong>
                                    </div>
                                    <div>
                                      <span className="text-slate-400 block text-[10px]">Sexo</span>
                                      <strong>
                                        {r.profileSnapshot.gender === 'female'
                                          ? 'Feminino'
                                          : 'Masculino'}
                                      </strong>
                                    </div>
                                    <div>
                                      <span className="text-slate-400 block text-[10px]">
                                        Peso Objetivo
                                      </span>
                                      <strong>
                                        {r.profileSnapshot.targetWeightKg !== undefined
                                          ? formatWeight(r.profileSnapshot.targetWeightKg, weightUnit)
                                          : 'Não definido'}
                                      </strong>
                                    </div>
                                  </div>
                                ) : (
                                  <p className="text-slate-400">
                                    Registro legado sem snapshot histórico de perfil.
                                  </p>
                                )}
                              </div>

                              {/* All Metrics Grid */}
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                                <div className="p-2 rounded-lg bg-slate-800/50 border border-slate-700/40">
                                  <span className="text-slate-400 block text-[10px]">
                                    Peso Ideal / Delta
                                  </span>
                                  <strong className="text-slate-100">
                                    {m.idealWeightKg !== undefined ? `${m.idealWeightKg} kg` : '--'}
                                    {m.weightGoalDeltaKg !== undefined
                                      ? ` (${m.weightGoalDeltaKg > 0 ? '+' : ''}${m.weightGoalDeltaKg} kg)`
                                      : ''}
                                  </strong>
                                </div>

                                <div className="p-2 rounded-lg bg-slate-800/50 border border-slate-700/40">
                                  <span className="text-slate-400 block text-[10px]">Obesidade %</span>
                                  <strong className="text-slate-100">
                                    {m.obesityPercentage !== undefined
                                      ? `${m.obesityPercentage.value > 0 ? '+' : ''}${m.obesityPercentage.value}%`
                                      : '--'}
                                  </strong>
                                </div>

                                <div className="p-2 rounded-lg bg-slate-800/50 border border-slate-700/40">
                                  <span className="text-slate-400 block text-[10px]">
                                    Gordura Corporal
                                  </span>
                                  <strong className="text-slate-100">
                                    {m.bodyFatPercentage.value}% ({m.fatMassKg.value} kg)
                                  </strong>
                                </div>

                                <div className="p-2 rounded-lg bg-slate-800/50 border border-slate-700/40">
                                  <span className="text-slate-400 block text-[10px]">
                                    Massa Muscular
                                  </span>
                                  <strong className="text-slate-100">
                                    {m.muscleMassKg.value} kg
                                    {musclePct !== undefined ? ` (${musclePct}%)` : ''}
                                  </strong>
                                </div>

                                <div className="p-2 rounded-lg bg-slate-800/50 border border-slate-700/40">
                                  <span className="text-slate-400 block text-[10px]">
                                    Músculo Esquelético
                                  </span>
                                  <strong className="text-slate-100">
                                    {m.skeletalMusclePercentage !== undefined
                                      ? `${m.skeletalMusclePercentage.value}% (${m.skeletalMuscleMassKg?.value ?? '--'} kg)`
                                      : '--'}
                                  </strong>
                                </div>

                                <div className="p-2 rounded-lg bg-slate-800/50 border border-slate-700/40">
                                  <span className="text-slate-400 block text-[10px]">
                                    Massa Magra (LBM)
                                  </span>
                                  <strong className="text-slate-100">{m.leanBodyMassKg.value} kg</strong>
                                </div>

                                <div className="p-2 rounded-lg bg-slate-800/50 border border-slate-700/40">
                                  <span className="text-slate-400 block text-[10px]">
                                    Água Corporal
                                  </span>
                                  <strong className="text-slate-100">
                                    {m.waterPercentage.value}% ({m.waterLiters.value} L)
                                  </strong>
                                </div>

                                <div className="p-2 rounded-lg bg-slate-800/50 border border-slate-700/40">
                                  <span className="text-slate-400 block text-[10px]">
                                    Proteína / Ossos
                                  </span>
                                  <strong className="text-slate-100">
                                    {m.proteinPercentage.value}% / {m.boneMassKg.value} kg
                                  </strong>
                                </div>

                                <div className="p-2 rounded-lg bg-slate-800/50 border border-slate-700/40">
                                  <span className="text-slate-400 block text-[10px]">
                                    TMB / Idade Metab.
                                  </span>
                                  <strong className="text-slate-100">
                                    {m.bmrKcal.value} kcal / {m.metabolicAge.value} anos
                                  </strong>
                                </div>

                                <div className="p-2 rounded-lg bg-slate-800/50 border border-slate-700/40">
                                  <span className="text-slate-400 block text-[10px]">
                                    Gordura Visceral
                                  </span>
                                  <strong className="text-slate-100">{m.visceralFat.value} pts</strong>
                                </div>

                                <div className="p-2 rounded-lg bg-slate-800/50 border border-slate-700/40">
                                  <span className="text-slate-400 block text-[10px]">Impedância</span>
                                  <strong className="text-slate-100">
                                    {m.impedanceOhms !== undefined ? `${m.impedanceOhms} Ω` : '--'}
                                  </strong>
                                </div>

                                <div className="p-2 rounded-lg bg-slate-800/50 border border-slate-700/40">
                                  <span className="text-slate-400 block text-[10px]">IMC</span>
                                  <strong className="text-slate-100">
                                    {m.bmi.value} kg/m² ({m.bmi.ratingLabel})
                                  </strong>
                                </div>
                              </div>

                              {m.weightControlAdvice && (
                                <p className="text-[11px] text-slate-300 bg-slate-800/40 border border-slate-700/40 rounded-xl px-3 py-2">
                                  {m.weightControlAdvice.summary}
                                </p>
                              )}

                              {r.notes && (
                                <p className="text-[11px] text-slate-400 italic">Notas: {r.notes}</p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {isComparisonOpen && selectedRecords.length === 2 && (
        <HistoryComparisonModal
          recordA={selectedRecords[0]}
          recordB={selectedRecords[1]}
          user={user}
          weightUnit={weightUnit}
          onClose={() => setIsComparisonOpen(false)}
        />
      )}
    </div>
  );
};
