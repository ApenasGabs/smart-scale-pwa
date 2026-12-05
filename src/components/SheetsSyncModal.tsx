import React, { useEffect, useMemo, useState } from 'react';
import { SyncConfig, SyncProviderId, SyncStatus } from '../types';
import { buildAppsScriptTemplate } from '../services/appsScriptTemplate';
import {
  extractSpreadsheetId,
  getSheetsServiceEmail,
  getSheetsTemplateUrl,
  sheetsSyncService,
  validateAppsScriptUrl
} from '../services/sheetsSync';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudOff,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Link2,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
  X
} from 'lucide-react';

interface SheetsSyncModalProps {
  isOpen: boolean;
  status: SyncStatus;
  onClose: () => void;
  onSyncDataChanged: () => void;
}

interface ActionFeedback {
  kind: 'success' | 'error' | 'info';
  message: string;
}

const formatLastSync = (iso?: string): string => {
  if (!iso) return 'Nunca sincronizado';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'Nunca sincronizado';
  return new Date(ms).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

export const SheetsSyncModal: React.FC<SheetsSyncModalProps> = ({
  isOpen,
  status,
  onClose,
  onSyncDataChanged
}) => {
  const [provider, setProvider] = useState<SyncProviderId>('service_account');
  const [spreadsheetUrl, setSpreadsheetUrl] = useState('');
  const [webAppUrl, setWebAppUrl] = useState('');
  const [secretToken, setSecretToken] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [autoSync, setAutoSync] = useState(true);
  const [showToken, setShowToken] = useState(false);
  const [showScriptCode, setShowScriptCode] = useState(false);
  const [showAdvancedAppsScript, setShowAdvancedAppsScript] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [feedback, setFeedback] = useState<ActionFeedback | null>(null);

  const templateUrl = useMemo(() => getSheetsTemplateUrl(), []);
  const serviceEmail = useMemo(() => getSheetsServiceEmail(), []);

  useEffect(() => {
    if (!isOpen) return;
    const current = sheetsSyncService.getConfig();
    const isAppsScriptConfigured = current.provider === 'apps_script' && Boolean(current.webAppUrl);
    setProvider(isAppsScriptConfigured ? 'apps_script' : 'service_account');
    setShowAdvancedAppsScript(isAppsScriptConfigured);
    setSpreadsheetUrl(current.spreadsheetUrl ?? current.spreadsheetId ?? '');
    setWebAppUrl(current.webAppUrl);
    setSecretToken(current.secretToken ?? '');
    const hasTarget = isAppsScriptConfigured
      ? Boolean(current.webAppUrl)
      : Boolean(current.spreadsheetUrl || current.spreadsheetId);
    setEnabled(hasTarget ? current.enabled : true);
    setAutoSync(current.autoSync);
    setFeedback(null);
  }, [isOpen]);

  const scriptTemplate = useMemo(
    () => buildAppsScriptTemplate({ secretToken }),
    [secretToken]
  );

  const sheetCheck = useMemo(() => extractSpreadsheetId(spreadsheetUrl), [spreadsheetUrl]);
  const appsScriptCheck = useMemo(() => validateAppsScriptUrl(webAppUrl), [webAppUrl]);
  const isCurrentValid =
    provider === 'apps_script' ? appsScriptCheck.valid : sheetCheck.valid;

  if (!isOpen) return null;

  const buildDraftConfig = (): SyncConfig => ({
    provider,
    enabled,
    spreadsheetUrl: sheetCheck.normalizedUrl ?? spreadsheetUrl.trim(),
    spreadsheetId: sheetCheck.spreadsheetId ?? '',
    webAppUrl: webAppUrl.trim(),
    secretToken: secretToken.trim(),
    autoSync,
    lastSyncAt: status.lastSyncAt,
    lastError: status.lastError
  });

  const handleCopyServiceEmail = async () => {
    if (!serviceEmail) {
      setFeedback({
        kind: 'info',
        message: 'E-mail de serviço ainda não configurado nas variáveis de ambiente (VITE_SHEETS_SERVICE_EMAIL).'
      });
      return;
    }

    try {
      await navigator.clipboard.writeText(serviceEmail);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      setFeedback({
        kind: 'error',
        message: `Não foi possível copiar automaticamente. Copie manualmente: ${serviceEmail}`
      });
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(scriptTemplate);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      setFeedback({
        kind: 'error',
        message: 'Não foi possível acessar a área de transferência. Expanda o código e copie manualmente.'
      });
      setShowScriptCode(true);
    }
  };

  const handleSaveConfig = (): SyncConfig | null => {
    if (enabled && !isCurrentValid) {
      setFeedback({
        kind: 'error',
        message:
          provider === 'apps_script'
            ? appsScriptCheck.error || 'Informe uma URL válida do Google Apps Script.'
            : sheetCheck.error || 'Cole uma URL válida da sua planilha do Google Sheets.'
      });
      return null;
    }

    const saved = sheetsSyncService.saveConfig(buildDraftConfig());
    if (saved.spreadsheetUrl) setSpreadsheetUrl(saved.spreadsheetUrl);
    if (saved.webAppUrl) setWebAppUrl(saved.webAppUrl);
    setFeedback({
      kind: 'success',
      message: saved.enabled
        ? 'Configuração do Google Sheets salva localmente.'
        : 'Sincronização pausada. Os dados locais continuam intactos.'
    });
    return saved;
  };

  const handleTestConnection = async () => {
    if (!isCurrentValid) {
      setFeedback({
        kind: 'error',
        message:
          provider === 'apps_script'
            ? appsScriptCheck.error || 'URL do Apps Script inválida.'
            : sheetCheck.error || 'URL da planilha Google Sheets inválida.'
      });
      return;
    }

    setIsTesting(true);
    setFeedback(null);
    try {
      const result = await sheetsSyncService.testConnection({
        ...buildDraftConfig(),
        enabled: true
      });
      const sheetsLabel = result.sheetNames?.length
        ? ` Abas: ${result.sheetNames.join(', ')}.`
        : '';
      setFeedback({
        kind: 'success',
        message: `${result.message}${sheetsLabel}`
      });
    } catch (err: unknown) {
      setFeedback({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Falha ao testar conexão com o Google Sheets.'
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSyncNow = async () => {
    const saved = handleSaveConfig();
    if (!saved || !saved.enabled) return;

    setIsSyncing(true);
    setFeedback(null);
    try {
      const res = await sheetsSyncService.syncNow({ force: true });
      onSyncDataChanged();
      setFeedback({
        kind: 'success',
        message:
          `Sincronizado! ${res.pushedMeasurements} medição(ões) enviada(s), ` +
          `${res.pulledMeasurements} importada(s), ${res.skippedDuplicates} duplicada(s) ignorada(s).`
      });
    } catch (err: unknown) {
      setFeedback({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Erro durante a sincronização.'
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const renderStatusBanner = () => {
    if (status.kind === 'synced') {
      return (
        <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <p className="font-semibold">Sincronizado com Google Sheets</p>
              <p className="text-[11px] text-emerald-300/80">
                Última sincronização: {formatLastSync(status.lastSyncAt)}
              </p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold text-[11px] shrink-0">
            Em dia
          </span>
        </div>
      );
    }

    if (status.kind === 'pending') {
      return (
        <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-amber-200">
            <Cloud className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <p className="font-semibold">
                {status.pendingCount} item(ns) aguardando envio offline
              </p>
              <p className="text-[11px] text-amber-300/80">
                Última sincronização: {formatLastSync(status.lastSyncAt)}
              </p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-semibold text-[11px] shrink-0">
            Pendente
          </span>
        </div>
      );
    }

    if (status.kind === 'error') {
      return (
        <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start justify-between gap-3 text-xs">
          <div className="flex items-start gap-2 text-rose-200">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                Falha na última tentativa ({status.pendingCount} na fila)
              </p>
              <p className="text-[11px] text-rose-300/90 break-words">
                {status.lastError || 'Erro de conexão com o Google Sheets.'}
              </p>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="p-3 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-300">
          <CloudOff className="w-4 h-4 text-slate-400 shrink-0" />
          <div>
            <p className="font-semibold">Sincronização não configurada</p>
            <p className="text-[11px] text-slate-400">
              Seus dados permanecem 100% locais até conectar sua planilha pessoal.
            </p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheets-sync-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90"
    >
      <div className="relative w-full max-w-xl p-5 sm:p-6 bg-slate-900 border border-slate-800 rounded-3xl shadow-lg max-h-[92vh] overflow-y-auto space-y-4">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 id="sheets-sync-title" className="text-base font-bold text-white">
                Sincronização Google Sheets
              </h2>
              <p className="text-xs text-slate-400">
                Copie a planilha padrão, compartilhe e cole o link (sem código)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de sincronização"
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status atual */}
        {renderStatusBanner()}

        {/* Fluxo Principal — Opção A (3 Passos) */}
        {provider === 'service_account' && (
          <div className="space-y-3">
            {/* Passo 1: Planilha Padrão (/copy) */}
            <section className="p-4 bg-slate-800/50 border border-slate-700/70 rounded-2xl space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-brand-300">
                    1. Copie a Planilha Padrão
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Já vem pronta com as 22 colunas OKOK (<code className="text-slate-200">Medicoes</code> e{' '}
                    <code className="text-slate-200">Perfil</code>).
                  </p>
                </div>

                {templateUrl ? (
                  <a
                    href={templateUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-brand-500/15 hover:bg-brand-500/25 text-brand-300 border border-brand-500/40 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Abrir Planilha Padrão
                  </a>
                ) : (
                  <span className="px-2.5 py-1 text-[11px] rounded-lg bg-slate-800 text-slate-400 border border-slate-700">
                    Link modelo não definido
                  </span>
                )}
              </div>
              {!templateUrl && (
                <p className="text-[11px] text-amber-300/90">
                  Configure <code className="text-amber-200">VITE_SHEETS_TEMPLATE_URL</code> para habilitar o atalho{' '}
                  <code>/copy</code>, ou crie uma planilha em branco e cole a URL no passo 3 (as abas são criadas automaticamente).
                </p>
              )}
            </section>

            {/* Passo 2: Compartilhar com E-mail de Serviço */}
            <section className="p-4 bg-slate-800/50 border border-slate-700/70 rounded-2xl space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-brand-300">
                    2. Compartilhe como Editor
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Na cópia criada, clique em <strong>Compartilhar</strong> e adicione o e-mail abaixo como{' '}
                    <strong>Editor</strong>.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCopyServiceEmail}
                  disabled={!serviceEmail}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-50 text-emerald-300 border border-emerald-500/40 transition-colors"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" /> E-mail copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copiar e-mail de serviço
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-xs font-mono text-slate-200 overflow-x-auto">
                <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">
                  {serviceEmail || 'VITE_SHEETS_SERVICE_EMAIL não configurado'}
                </span>
              </div>
            </section>

            {/* Passo 3: Colar URL da planilha */}
            <section className="space-y-3">
              <div>
                <label
                  htmlFor="spreadsheet-url"
                  className="block text-xs font-semibold text-slate-300 uppercase mb-1"
                >
                  3. Cole a URL da sua planilha
                </label>
                <div className="relative">
                  <input
                    id="spreadsheet-url"
                    type="url"
                    value={spreadsheetUrl}
                    onChange={(e) => setSpreadsheetUrl(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:outline-none focus:border-brand-500 transition-colors"
                  />
                  <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>
                {spreadsheetUrl.trim().length > 0 && sheetCheck.valid && sheetCheck.spreadsheetId && (
                  <p className="mt-1 text-[11px] text-emerald-400">
                    ID detectado: <code className="text-emerald-300">{sheetCheck.spreadsheetId}</code>
                  </p>
                )}
                {spreadsheetUrl.trim().length > 0 && !sheetCheck.valid && (
                  <p className="mt-1 text-[11px] text-rose-400">{sheetCheck.error}</p>
                )}
              </div>
            </section>
          </div>
        )}

        {/* Seção Avançado: Apps Script (compatibilidade/self-host) */}
        <div className="border border-slate-800 rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => {
              const nextOpen = !showAdvancedAppsScript;
              setShowAdvancedAppsScript(nextOpen);
              setProvider(nextOpen ? 'apps_script' : 'service_account');
              setFeedback(null);
            }}
            className="w-full px-4 py-2.5 bg-slate-800/40 hover:bg-slate-800/70 flex items-center justify-between text-xs font-semibold text-slate-300 transition-colors"
          >
            <span>Avançado: Google Apps Script (Webhook Pessoal)</span>
            {showAdvancedAppsScript ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </button>

          {showAdvancedAppsScript && (
            <div className="p-4 space-y-3 border-t border-slate-800 bg-slate-900/50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-slate-400">
                  Modo alternativo sem servidor intermediário usando seu próprio Google Apps Script.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowScriptCode((prev) => !prev)}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
                  >
                    {showScriptCode ? 'Ocultar código' : 'Ver código'}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyScript}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-brand-500/15 hover:bg-brand-500/25 text-brand-300 border border-brand-500/40 transition-colors"
                  >
                    {copiedScript ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" /> Script copiado
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copiar Script
                      </>
                    )}
                  </button>
                </div>
              </div>

              {showScriptCode && (
                <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-48">
                  <code>{scriptTemplate}</code>
                </pre>
              )}

              <div>
                <label
                  htmlFor="apps-script-url"
                  className="block text-xs font-semibold text-slate-300 uppercase mb-1"
                >
                  URL do Web App (Google Apps Script)
                </label>
                <div className="relative">
                  <input
                    id="apps-script-url"
                    type="url"
                    value={webAppUrl}
                    onChange={(e) => setWebAppUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:outline-none focus:border-brand-500 transition-colors"
                  />
                  <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>
                {webAppUrl.trim().length > 0 && !appsScriptCheck.valid && (
                  <p className="mt-1 text-[11px] text-rose-400">{appsScriptCheck.error}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="apps-script-token"
                  className="block text-xs font-semibold text-slate-300 uppercase mb-1"
                >
                  Token Secreto Opcional
                </label>
                <div className="relative">
                  <input
                    id="apps-script-token"
                    type={showToken ? 'text' : 'password'}
                    value={secretToken}
                    onChange={(e) => setSecretToken(e.target.value)}
                    placeholder="Opcional — incluído automaticamente ao copiar o script"
                    className="w-full pl-9 pr-10 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:outline-none focus:border-brand-500 transition-colors"
                  />
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <button
                    type="button"
                    onClick={() => setShowToken((prev) => !prev)}
                    aria-label={showToken ? 'Ocultar token' : 'Mostrar token'}
                    className="absolute right-2.5 top-2.5 p-1 text-slate-400 hover:text-white rounded-md"
                  >
                    {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Opções Gerais */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="rounded border-slate-600 bg-slate-800 text-brand-500 focus:ring-brand-500"
            />
            Ativar sincronização com Google Sheets
          </label>

          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoSync}
              onChange={(e) => setAutoSync(e.target.checked)}
              className="rounded border-slate-600 bg-slate-800 text-brand-500 focus:ring-brand-500"
            />
            Enviar ao estabilizar / voltar online
          </label>
        </div>

        {feedback && (
          <div
            role={feedback.kind === 'error' ? 'alert' : 'status'}
            className={`p-3 rounded-2xl border text-xs flex items-start gap-2 ${
              feedback.kind === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                : feedback.kind === 'error'
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                  : 'bg-sky-500/10 border-sky-500/30 text-sky-200'
            }`}
          >
            {feedback.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Ações */}
        <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={isTesting || isSyncing || !isCurrentValid}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition-colors"
            >
              {isTesting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-brand-400" />
              )}
              {isTesting ? 'Testando...' : 'Testar Conexão'}
            </button>

            <button
              type="button"
              onClick={handleSyncNow}
              disabled={isTesting || isSyncing || !isCurrentValid}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-slate-950 text-xs font-bold rounded-xl shadow-md shadow-brand-500/20 transition-colors"
            >
              {isSyncing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              {isSyncing ? 'Sincronizando...' : 'Sincronizar Agora'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveConfig}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition-colors"
            >
              Salvar
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 text-xs text-slate-400 hover:text-white rounded-xl transition-colors"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
