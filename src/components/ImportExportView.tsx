import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  FileSpreadsheet,
  Scale,
  Upload
} from 'lucide-react';
import { UserProfile } from '../types';
import { OkokImportResult, StorageService } from '../services/storage';

export interface ImportExportViewProps {
  user: UserProfile;
  recordsCount: number;
  onBack: () => void;
  onImportComplete: (result: OkokImportResult) => void;
}

interface ActionBanner {
  kind: 'success' | 'warning' | 'error';
  message: string;
}

export const ImportExportView: React.FC<ImportExportViewProps> = ({
  user,
  recordsCount,
  onBack,
  onImportComplete
}) => {
  const csvInputRef = useRef<HTMLInputElement>(null);
  const okokInputRef = useRef<HTMLInputElement>(null);
  const [isImportingCsv, setIsImportingCsv] = useState(false);
  const [isImportingOkok, setIsImportingOkok] = useState(false);
  const [banner, setBanner] = useState<ActionBanner | null>(null);

  const handleExportCsv = () => {
    const csv = StorageService.exportToCSV(user.id);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `smart-scale-history-${new Date().toISOString().split('T')[0]}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);

    setBanner({
      kind: 'success',
      message:
        recordsCount > 0
          ? `Histórico exportado em CSV (${recordsCount} ${recordsCount === 1 ? 'pesagem' : 'pesagens'}).`
          : 'Arquivo CSV exportado com cabeçalhos (nenhuma pesagem registrada ainda).'
    });
  };

  const handleFileImport = async (
    event: React.ChangeEvent<HTMLInputElement>,
    source: 'csv' | 'okok'
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const setBusy = source === 'csv' ? setIsImportingCsv : setIsImportingOkok;
    setBusy(true);
    setBanner(null);

    try {
      const result = await StorageService.importFromOKOKFile(file, user);
      if (result.totalParsed === 0) {
        setBanner({
          kind: 'error',
          message:
            source === 'csv'
              ? 'Nenhum registro válido encontrado. Verifique se o arquivo CSV foi exportado por este app.'
              : 'Nenhum registro válido encontrado. Verifique se o arquivo é uma planilha OKOK (.xls ou .csv).'
        });
      } else if (result.importedCount === 0 && result.skippedCount > 0) {
        setBanner({
          kind: 'warning',
          message: `Nenhuma pesagem nova importada: ${result.skippedCount} registro(s) ignorado(s) por já existirem.`
        });
      } else {
        const extraInvalid =
          result.invalidCount > 0 ? ` · ${result.invalidCount} linha(s) inválida(s)` : '';
        setBanner({
          kind: 'success',
          message: `Importação concluída: ${result.importedCount} importada(s) · ${result.skippedCount} duplicada(s) ignorada(s)${extraInvalid}.`
        });
      }
      onImportComplete(result);
    } catch {
      setBanner({
        kind: 'error',
        message: 'Não foi possível ler o arquivo selecionado. Tente exportar novamente em .xls ou .csv.'
      });
    } finally {
      setBusy(false);
    }
  };

  const isBusy = isImportingCsv || isImportingOkok;

  return (
    <div
      className="min-h-screen bg-bg-app text-text-primary px-4 py-4 pb-8 animate-fade-in"
      data-testid="import-export-view"
    >
      <div className="max-w-xl mx-auto space-y-6">
        {/* Cabeçalho com seta voltar */}
        <header className="space-y-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label="Voltar"
              data-testid="import-export-back-button"
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-surface border border-border flex items-center justify-center text-text-primary hover:bg-bg-app transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand shrink-0"
            >
              <ChevronLeft className="w-5 h-5" strokeWidth={2} />
            </button>
            <h1 className="text-2xl font-bold text-text-primary tracking-tight">
              Importar e exportar
            </h1>
          </div>
          <p className="text-sm font-medium text-text-muted">
            Seus dados continuam com você
          </p>
        </header>

        {/* Feedback de ação */}
        {banner && (
          <div
            role={banner.kind === 'error' ? 'alert' : 'status'}
            data-testid="import-export-banner"
            className={`p-3.5 rounded-xl border text-sm font-medium flex items-start gap-2.5 ${
              banner.kind === 'success'
                ? 'bg-surface border-success text-success'
                : banner.kind === 'warning'
                  ? 'bg-warning-tint border-warning text-warning'
                  : 'bg-warning-tint border-warning text-warning'
            }`}
          >
            {banner.kind === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            )}
            <span>{banner.message}</span>
          </div>
        )}

        {/* 3 Cards */}
        <div className="space-y-4">
          {/* Card 1: Exportar histórico (CSV) */}
          <section className="p-4 rounded-xl bg-surface border border-border space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-brand-tint text-brand flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-text-primary">
                  Exportar histórico (CSV)
                </h2>
                <p className="text-sm font-medium text-text-muted">
                  Todas as pesagens e métricas
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={isBusy}
              data-testid="export-csv-button"
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-brand text-on-brand text-sm font-semibold hover:opacity-95 disabled:opacity-50 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
            >
              Exportar
            </button>
          </section>

          {/* Card 2: Importar CSV */}
          <section className="p-4 rounded-xl bg-surface border border-border space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-brand-tint text-brand flex items-center justify-center shrink-0">
                <Upload className="w-5 h-5" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-text-primary">
                  Importar CSV
                </h2>
                <p className="text-sm font-medium text-text-muted">
                  Arquivo exportado por este app
                </p>
              </div>
            </div>
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => handleFileImport(e, 'csv')}
              className="hidden"
              aria-label="Selecionar arquivo CSV exportado por este app"
              data-testid="import-csv-input"
            />
            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              disabled={isBusy}
              data-testid="import-csv-button"
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-surface border border-brand text-brand text-sm font-semibold hover:bg-brand-tint/40 disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {isImportingCsv ? 'Importando...' : 'Escolher arquivo'}
            </button>
          </section>

          {/* Card 3: Importar do app OKOK */}
          <section className="p-4 rounded-xl bg-surface border border-border space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-brand-tint text-brand flex items-center justify-center shrink-0">
                <Scale className="w-5 h-5" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-text-primary">
                  Importar do app OKOK
                </h2>
                <p className="text-sm font-medium text-text-muted">
                  Pesagens antigas da balança
                </p>
              </div>
            </div>
            <input
              ref={okokInputRef}
              type="file"
              accept=".xls,.xlsx,.csv,application/vnd.ms-excel,text/csv"
              onChange={(e) => handleFileImport(e, 'okok')}
              className="hidden"
              aria-label="Selecionar planilha do app OKOK (.xls ou .csv)"
              data-testid="import-okok-input"
            />
            <button
              type="button"
              onClick={() => okokInputRef.current?.click()}
              disabled={isBusy}
              data-testid="import-okok-button"
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-surface border border-brand text-brand text-sm font-semibold hover:bg-brand-tint/40 disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {isImportingOkok ? 'Importando...' : 'Escolher arquivo'}
            </button>
          </section>
        </div>

        {/* Nota de rodapé */}
        <p className="text-xs font-medium text-text-muted leading-relaxed">
          Importar mescla com o que já existe e ignora pesagens duplicadas.
        </p>
      </div>
    </div>
  );
};
