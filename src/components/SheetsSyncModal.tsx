import React, { useEffect, useMemo, useState } from 'react';
import { SyncConfig, SyncProviderId, SyncStatus } from '../types';
import { buildAppsScriptTemplate } from '../services/appsScriptTemplate';
import {
  getStoredOAuthToken,
  isGoogleOAuthConfigured
} from '../services/googleOAuth';
import {
  fetchSheetsWorkerInfo,
  getEnvServiceAccountEmail,
  getEnvTemplateSpreadsheetUrl,
  sheetsSyncService,
  validateAppsScriptUrl,
  validateSpreadsheetUrl
} from '../services/sheetsSync';
import {
  AlertCircle,
  Check,
  CheckCircle2,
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
  const [provider, setProvider] = useState<SyncProviderId>(() => {
    const current = sheetsSyncService.getConfig();
    if (current.provider === 'apps_script') return 'apps_script';
    if (current.provider === 'google_oauth') return 'google_oauth';
    return 'service_account';
  });
  const [spreadsheetUrl, setSpreadsheetUrl] = useState('');
  const [webAppUrl, setWebAppUrl] = useState('');
  const [secretToken, setSecretToken] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [autoSync, setAutoSync] = useState(true);
  const [showToken, setShowToken] = useState(false);
  const [showScriptCode, setShowScriptCode] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [serviceAccountEmail, setServiceAccountEmail] = useState(() =>
    getEnvServiceAccountEmail()
  );
  const [templateUrl, setTemplateUrl] = useState(() => getEnvTemplateSpreadsheetUrl());
  const [isTesting, setIsTesting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isConnectingOAuth, setIsConnectingOAuth] = useState(false);
  const [oauthConnected, setOauthConnected] = useState(false);
  const [oauthSpreadsheetId, setOauthSpreadsheetId] = useState('');
  const [oauthSpreadsheetUrl, setOauthSpreadsheetUrl] = useState('');
  const [feedback, setFeedback] = useState<ActionFeedback | null>(null);

  const oauthClientConfigured = isGoogleOAuthConfigured();

  useEffect(() => {
    if (!isOpen) return;
    const current = sheetsSyncService.getConfig();
    const resolvedProvider: SyncProviderId =
      current.provider === 'apps_script'
        ? 'apps_script'
        : current.provider === 'google_oauth'
          ? 'google_oauth'
          : 'service_account';
    setProvider(resolvedProvider);
    setSpreadsheetUrl(current.spreadsheetUrl ?? '');
    setWebAppUrl(current.webAppUrl);
    setSecretToken(current.secretToken ?? '');
    const storedToken = getStoredOAuthToken();
    setOauthConnected(Boolean(storedToken));
    setOauthSpreadsheetId(current.provider === 'google_oauth' ? (current.spreadsheetId ?? '') : '');
    setOauthSpreadsheetUrl(current.provider === 'google_oauth' ? (current.spreadsheetUrl ?? '') : '');

    const hasConfiguredTarget =
      resolvedProvider === 'service_account'
        ? Boolean(current.spreadsheetUrl || current.spreadsheetId)
        : resolvedProvider === 'google_oauth'
          ? Boolean(storedToken && current.spreadsheetId)
          : Boolean(current.webAppUrl);
    setEnabled(hasConfiguredTarget ? current.enabled : true);
    setAutoSync(current.autoSync);
    setFeedback(null);

    let active = true;
    void fetchSheetsWorkerInfo().then((info) => {
      if (!active) return;
      if (info.serviceAccountEmail) {
        setServiceAccountEmail(info.serviceAccountEmail);
      }
      if (info.templateSpreadsheetUrl) {
        setTemplateUrl(info.templateSpreadsheetUrl);
      }
    });

    return () => {
      active = false;
    };
  }, [isOpen]);

  const scriptTemplate = useMemo(
    () => buildAppsScriptTemplate({ secretToken }),
    [secretToken]
  );

  const sheetCheck = useMemo(() => validateSpreadsheetUrl(spreadsheetUrl), [spreadsheetUrl]);
  const appsScriptCheck = useMemo(() => validateAppsScriptUrl(webAppUrl), [webAppUrl]);

  const activeConfigValid =
    provider === 'google_oauth'
      ? Boolean(oauthConnected && oauthSpreadsheetId)
      : provider === 'service_account'
        ? sheetCheck.valid
        : appsScriptCheck.valid;
  const activeValidationError =
    provider === 'google_oauth'
      ? 'Conecte sua conta Google usando o botão acima para provisionar a planilha.'
      : provider === 'service_account'
        ? sheetCheck.error
        : appsScriptCheck.error;

  if (!isOpen) return null;

  const buildDraftConfig = (): SyncConfig => ({
    provider,
    enabled,
    webAppUrl: webAppUrl.trim(),
    secretToken: secretToken.trim(),
    spreadsheetUrl:
      provider === 'google_oauth'
        ? oauthSpreadsheetUrl
        : (sheetCheck.normalizedUrl ?? spreadsheetUrl.trim()),
    spreadsheetId:
      provider === 'google_oauth' ? oauthSpreadsheetId : (sheetCheck.spreadsheetId ?? ''),
    autoSync,
    lastSyncAt: status.lastSyncAt,
    lastError: status.lastError
  });

  const handleConnectOAuth = async () => {
    setIsConnectingOAuth(true);
    setFeedback(null);
    try {
      const provisioned = await sheetsSyncService.connectGoogleOAuth();
      setProvider('google_oauth');
      setOauthConnected(true);
      setOauthSpreadsheetId(provisioned.spreadsheetId);
      setOauthSpreadsheetUrl(provisioned.spreadsheetUrl);
      setEnabled(true);

      const syncRes = await sheetsSyncService.syncNow({ force: true });
      onSyncDataChanged();
      setFeedback({
        kind: 'success',
        message:
          `${provisioned.created ? 'Planilha criada' : 'Planilha existente conectada'} (${provisioned.spreadsheetTitle})! ` +
          `${syncRes.pulledMeasurements} medição(ões) importada(s), ${syncRes.pushedMeasurements} enviada(s).`
      });
    } catch (err: unknown) {
      setFeedback({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Falha ao conectar com o Google OAuth.'
      });
    } finally {
      setIsConnectingOAuth(false);
    }
  };

  const handleDisconnectOAuth = async () => {
    await sheetsSyncService.disconnectGoogleOAuth();
    setOauthConnected(false);
    setOauthSpreadsheetId('');
    setOauthSpreadsheetUrl('');
    setFeedback({
      kind: 'info',
      message: 'Conta Google desconectada. Seus dados locais continuam intactos.'
    });
  };

  const handleCopyServiceEmail = async () => {
    if (!serviceAccountEmail) {
      setFeedback({
        kind: 'error',
        message:
          'E-mail da Service Account ainda não configurado no servidor (GOOGLE_SERVICE_ACCOUNT_JSON).'
      });
      return;
    }

    try {
      await navigator.clipboard.writeText(serviceAccountEmail);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      setFeedback({
        kind: 'error',
        message: 'Não foi possível copiar automaticamente. Selecione e copie o e-mail exibido.'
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
    if (enabled && !activeConfigValid) {
      setFeedback({
        kind: 'error',
        message:
          activeValidationError ||
          (provider === 'service_account'
            ? 'Cole uma URL válida da sua planilha do Google Sheets.'
            : 'Informe uma URL válida do Google Apps Script.')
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
    if (!activeConfigValid) {
      setFeedback({
        kind: 'error',
        message: activeValidationError || 'Configuração da planilha inválida.'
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

  const resolvedTemplateHref = templateUrl || 'https://sheets.new';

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
                Offline-first com backup automático na sua planilha pessoal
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

        {/* Seletor de Modo */}
        <div
          role="tablist"
          aria-label="Método de conexão com Google Sheets"
          className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1 bg-slate-950/80 border border-slate-800 rounded-2xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={provider === 'google_oauth'}
            onClick={() => {
              setProvider('google_oauth');
              setFeedback(null);
            }}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors min-w-0 truncate ${
              provider === 'google_oauth'
                ? 'bg-brand-500 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            Google Sheets (OAuth)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={provider === 'service_account'}
            onClick={() => {
              setProvider('service_account');
              setFeedback(null);
            }}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors min-w-0 truncate ${
              provider === 'service_account'
                ? 'bg-brand-500 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            Planilha Padrão (Simples)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={provider === 'apps_script'}
            onClick={() => {
              setProvider('apps_script');
              setFeedback(null);
            }}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors min-w-0 truncate ${
              provider === 'apps_script'
                ? 'bg-brand-500 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            Apps Script (Avançado)
          </button>
        </div>

        {provider === 'google_oauth' ? (
          <section className="p-4 bg-slate-800/50 border border-slate-700/70 rounded-2xl space-y-3">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-brand-300">
                Conexão Nativa em 1 Clique (Escopo drive.file)
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Cria e sincroniza automaticamente a planilha{' '}
                <code className="text-slate-200">SmartScale - Histórico</code> com abas{' '}
                <code className="text-slate-200">Medicoes</code>,{' '}
                <code className="text-slate-200">Perfil</code> e{' '}
                <code className="text-slate-200">Habitos</code>.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-start gap-2 text-[11px] text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong>Privacidade estrita:</strong> utiliza exclusivamente o escopo{' '}
                <code className="text-emerald-300">drive.file</code>. O SmartScale acessa apenas a
                planilha criada pelo próprio app, sem leitura de outros arquivos do seu Google Drive.
              </span>
            </div>

            {!oauthClientConfigured && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200">
                Variável <code className="text-amber-100">VITE_GOOGLE_CLIENT_ID</code> não
                configurada neste ambiente. Veja o README para configurar o OAuth no Google Cloud
                Console.
              </div>
            )}

            {oauthConnected && oauthSpreadsheetId ? (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-semibold text-emerald-200 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    Conta Google conectada
                  </span>
                  {oauthSpreadsheetUrl && (
                    <a
                      href={oauthSpreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300 hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Abrir SmartScale - Histórico
                    </a>
                  )}
                </div>
                <p className="text-[11px] text-emerald-300/80 break-all">
                  Planilha ID: <code>{oauthSpreadsheetId}</code>
                </p>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleConnectOAuth}
                disabled={isConnectingOAuth || isTesting || isSyncing || !oauthClientConfigured}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 text-xs font-bold rounded-xl transition-colors"
              >
                {isConnectingOAuth ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileSpreadsheet className="w-4 h-4" />
                )}
                {isConnectingOAuth
                  ? 'Conectando...'
                  : oauthConnected
                    ? 'Reconectar Google Sheets (OAuth)'
                    : 'Conectar Google Sheets (OAuth)'}
              </button>

              {oauthConnected && (
                <button
                  type="button"
                  onClick={handleDisconnectOAuth}
                  disabled={isConnectingOAuth || isSyncing}
                  className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition-colors"
                >
                  Desconectar
                </button>
              )}
            </div>
          </section>
        ) : provider === 'service_account' ? (
          <>
            {/* Passo 1 e 2: Planilha Padrão + E-mail de Serviço */}
            <section className="p-4 bg-slate-800/50 border border-slate-700/70 rounded-2xl space-y-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-brand-300">
                  1. Crie sua cópia e compartilhe como Editor
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Já preparada com as 22 colunas OKOK e abas{' '}
                  <code className="text-slate-200">Medicoes</code>,{' '}
                  <code className="text-slate-200">Perfil</code> e{' '}
                  <code className="text-slate-200">Habitos</code>.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={resolvedTemplateHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Abrir Planilha Padrão
                </a>

                <button
                  type="button"
                  onClick={handleCopyServiceEmail}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-brand-500/15 hover:bg-brand-500/25 text-brand-300 border border-brand-500/40 transition-colors"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" /> E-mail copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copiar e-mail de serviço
                    </>
                  )}
                </button>
              </div>

              {serviceAccountEmail ? (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] text-slate-300">
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <code className="truncate select-all">{serviceAccountEmail}</code>
                </div>
              ) : (
                <p className="text-[11px] text-amber-300/90">
                  E-mail de serviço não detectado no ambiente; configure{' '}
                  <code className="text-amber-200">GOOGLE_SERVICE_ACCOUNT_JSON</code> no Cloudflare Pages.
                </p>
              )}

              <ol className="list-decimal list-inside space-y-1 text-xs text-slate-300">
                <li>
                  Clique em <strong>Abrir Planilha Padrão</strong> e faça sua cópia no Google Drive.
                </li>
                <li>
                  Clique em <strong>Compartilhar</strong> na planilha, cole o{' '}
                  <strong>e-mail de serviço</strong> e defina permissão como <strong>Editor</strong>.
                </li>
                <li>Copie a URL normal da planilha e cole no campo abaixo.</li>
              </ol>
            </section>

            {/* Passo 3: Campo único da URL da planilha */}
            <section className="space-y-3">
              <div>
                <label
                  htmlFor="spreadsheet-url"
                  className="block text-xs font-semibold text-slate-300 uppercase mb-1"
                >
                  2. URL da sua Planilha Google Sheets
                </label>
                <div className="relative">
                  <input
                    id="spreadsheet-url"
                    type="url"
                    value={spreadsheetUrl}
                    onChange={(e) => setSpreadsheetUrl(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/.../edit"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:outline-none focus:border-brand-500 transition-colors"
                  />
                  <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>
                {spreadsheetUrl.trim().length > 0 && !sheetCheck.valid && (
                  <p className="mt-1 text-[11px] text-rose-400">{sheetCheck.error}</p>
                )}
                {sheetCheck.valid && sheetCheck.spreadsheetId && (
                  <p className="mt-1 text-[11px] text-emerald-400">
                    ID detectado: <code className="text-emerald-300">{sheetCheck.spreadsheetId}</code>
                  </p>
                )}
              </div>
            </section>
          </>
        ) : (
          <>
            {/* Modo Apps Script (Avançado) */}
            <section className="p-4 bg-slate-800/50 border border-slate-700/70 rounded-2xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-brand-300">
                    1. Copie e publique o Apps Script na sua planilha
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Cria automaticamente as abas <code className="text-slate-200">Medicoes</code>,{' '}
                    <code className="text-slate-200">Perfil</code> e{' '}
                    <code className="text-slate-200">Habitos</code>.
                  </p>
                </div>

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

              <ol className="list-decimal list-inside space-y-1 text-xs text-slate-300">
                <li>Crie uma planilha no Google Sheets e abra <strong>Extensões &gt; Apps Script</strong>.</li>
                <li>Apague o conteúdo padrão, cole o script copiado acima e salve.</li>
                <li>Clique em <strong>Implantar &gt; Nova implantação &gt; App da Web</strong>.</li>
                <li>Defina acesso para <strong>Qualquer pessoa</strong>, autorize e cole a URL <code className="text-brand-300">/exec</code> abaixo.</li>
              </ol>

              {showScriptCode && (
                <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-48">
                  <code>{scriptTemplate}</code>
                </pre>
              )}
            </section>

            <section className="space-y-3">
              <div>
                <label
                  htmlFor="apps-script-url"
                  className="block text-xs font-semibold text-slate-300 uppercase mb-1"
                >
                  2. URL do Web App (Google Apps Script)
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
            </section>
          </>
        )}

        {/* Preferências comuns */}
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
              disabled={isTesting || isSyncing || !activeConfigValid}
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
              disabled={isTesting || isSyncing || !activeConfigValid}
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
