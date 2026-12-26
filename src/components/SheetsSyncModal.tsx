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
  ChevronDown,
  ChevronUp,
  Cloud,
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
  ShieldCheck
} from 'lucide-react';
import { BackButton } from './BackButton';
import { PageContainer } from './PageContainer';
import { useEscapeKey } from '../hooks/useEscapeKey';

interface SheetsSyncModalProps {
  isOpen: boolean;
  status: SyncStatus;
  onClose: () => void;
  onSyncDataChanged: () => void;
  userName?: string;
  recordsCount?: number;
}

interface ActionFeedback {
  kind: 'success' | 'error' | 'info';
  message: string;
}

const UI_PREF_METRICS_KEY = 'smart_scale_sheets_ui_include_metrics';
const UI_PREF_PETS_KEY = 'smart_scale_sheets_ui_include_pets';

const readBooleanPref = (key: string, fallback: boolean): boolean => {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === 'true';
  } catch {
    return fallback;
  }
};

const writeBooleanPref = (key: string, value: boolean): void => {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Ignore storage errors in restricted environments
  }
};

const formatLastSync = (iso?: string): string => {
  if (!iso) return 'Nunca sincronizado';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'Nunca sincronizado';
  const date = new Date(ms);
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const timeStr = date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit'
  });

  if (isToday) {
    return `hoje, ${timeStr}`;
  }

  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

interface SemanticSwitchProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}

const SemanticSwitch: React.FC<SemanticSwitchProps> = ({
  id,
  label,
  checked,
  onChange,
  disabled = false
}) => (
  <div className="flex items-center justify-between gap-4 py-3.5">
    <label
      htmlFor={id}
      className="text-base font-medium text-text-primary cursor-pointer select-none flex-1"
    >
      {label}
    </label>
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="min-w-[64px] min-h-[48px] flex items-center justify-end shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-xl"
    >
      <span
        className={`w-[52px] h-[32px] rounded-full p-1 transition-colors flex items-center ${
          checked ? 'bg-brand' : 'bg-text-muted'
        }`}
      >
        <span
          className={`w-6 h-6 rounded-full transition-transform ${
            checked ? 'translate-x-5 bg-on-brand' : 'translate-x-0 bg-surface'
          }`}
        />
      </span>
    </button>
  </div>
);

export const SheetsSyncModal: React.FC<SheetsSyncModalProps> = ({
  isOpen,
  status,
  onClose,
  onSyncDataChanged,
  userName,
  recordsCount
}) => {
  const initialConfig = useMemo(() => sheetsSyncService.getConfig(), []);
  const initialStoredToken = useMemo(() => getStoredOAuthToken(), []);
  const initialProvider: SyncProviderId =
    initialConfig.provider === 'apps_script'
      ? 'apps_script'
      : initialConfig.provider === 'google_oauth'
        ? 'google_oauth'
        : 'service_account';
  const initialHasTarget =
    initialProvider === 'service_account'
      ? Boolean(initialConfig.spreadsheetUrl || initialConfig.spreadsheetId)
      : initialProvider === 'google_oauth'
        ? Boolean(initialStoredToken && initialConfig.spreadsheetId)
        : Boolean(initialConfig.webAppUrl);

  const [provider, setProvider] = useState<SyncProviderId>(initialProvider);
  const [spreadsheetUrl, setSpreadsheetUrl] = useState(initialConfig.spreadsheetUrl ?? '');
  const [webAppUrl, setWebAppUrl] = useState(initialConfig.webAppUrl ?? '');
  const [secretToken, setSecretToken] = useState(initialConfig.secretToken ?? '');
  const [enabled, setEnabled] = useState(initialHasTarget ? initialConfig.enabled : true);
  const [autoSync, setAutoSync] = useState(initialConfig.autoSync);
  const [include22Metrics, setInclude22Metrics] = useState(() =>
    readBooleanPref(UI_PREF_METRICS_KEY, true)
  );
  const [includePets, setIncludePets] = useState(() =>
    readBooleanPref(UI_PREF_PETS_KEY, false)
  );
  const [showToken, setShowToken] = useState(false);
  const [showScriptCode, setShowScriptCode] = useState(false);
  const [showAdvancedSetup, setShowAdvancedSetup] = useState(!initialHasTarget);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [serviceAccountEmail, setServiceAccountEmail] = useState(() =>
    getEnvServiceAccountEmail()
  );
  const [templateUrl, setTemplateUrl] = useState(() => getEnvTemplateSpreadsheetUrl());
  const [isTesting, setIsTesting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isConnectingOAuth, setIsConnectingOAuth] = useState(false);
  const [oauthConnected, setOauthConnected] = useState(Boolean(initialStoredToken));
  const [oauthSpreadsheetId, setOauthSpreadsheetId] = useState(
    initialProvider === 'google_oauth' ? (initialConfig.spreadsheetId ?? '') : ''
  );
  const [oauthSpreadsheetUrl, setOauthSpreadsheetUrl] = useState(
    initialProvider === 'google_oauth' ? (initialConfig.spreadsheetUrl ?? '') : ''
  );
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
    setShowAdvancedSetup(!hasConfiguredTarget);
    setConfirmDisconnect(false);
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

  useEscapeKey(isOpen, onClose);

  if (!isOpen) return null;

  const buildDraftConfig = (overrides?: Partial<SyncConfig>): SyncConfig => ({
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
    lastError: status.lastError,
    ...overrides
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
      setShowAdvancedSetup(false);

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

  const handleDisconnectAccount = async () => {
    if (provider === 'google_oauth' || oauthConnected) {
      await sheetsSyncService.disconnectGoogleOAuth();
      setOauthConnected(false);
      setOauthSpreadsheetId('');
      setOauthSpreadsheetUrl('');
    }
    sheetsSyncService.saveConfig(buildDraftConfig({ enabled: false }));
    setEnabled(false);
    setConfirmDisconnect(false);
    setShowAdvancedSetup(true);
    onSyncDataChanged();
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
          (res.deletedMeasurements > 0 ? `${res.deletedMeasurements} removida(s), ` : '') +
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

  const handleToggleAutoSync = (next: boolean) => {
    setAutoSync(next);
    if (activeConfigValid) {
      sheetsSyncService.saveConfig(buildDraftConfig({ autoSync: next }));
    }
  };

  const handleToggleMetrics = (next: boolean) => {
    setInclude22Metrics(next);
    writeBooleanPref(UI_PREF_METRICS_KEY, next);
  };

  const handleTogglePets = (next: boolean) => {
    setIncludePets(next);
    writeBooleanPref(UI_PREF_PETS_KEY, next);
  };

  const resolvedTemplateHref = templateUrl || 'https://sheets.new';
  const activeSpreadsheetUrl =
    provider === 'google_oauth' ? oauthSpreadsheetUrl : (sheetCheck.normalizedUrl ?? spreadsheetUrl);
  const isConnected = activeConfigValid && enabled && status.kind !== 'unconfigured';

  const connectionTitle = isConnected
    ? 'Conectado'
    : status.kind === 'error'
      ? 'Erro de conexão'
      : status.kind === 'pending'
        ? 'Sincronização pendente'
        : 'Não conectado';

  const connectionSubtitle = isConnected
    ? userName
      ? `Planilha "SmartScale — ${userName}"`
      : 'Planilha "SmartScale - Histórico"'
    : 'Nenhuma planilha conectada';

  const linesSuffix =
    typeof recordsCount === 'number'
      ? ` · ${recordsCount} ${recordsCount === 1 ? 'linha' : 'linhas'}`
      : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheets-sync-title"
      data-testid="google-sheets-view"
      className="min-h-screen bg-bg-app text-text-primary py-4 pb-10 animate-fade-in"
    >
      <PageContainer maxWidth="xl" className="space-y-6">
        {/* Cabeçalho com botão voltar */}
        <header className="space-y-2">
          <div className="flex items-center gap-3">
            <BackButton
              onClick={onClose}
              ariaLabel="Voltar"
              testId="sheets-back-button"
            />
            <h1 id="sheets-sync-title" className="text-2xl font-bold text-text-primary tracking-tight">
              Google Sheets
            </h1>
          </div>
          <p className="text-sm font-medium text-text-muted">
            Cópia automática das pesagens
          </p>
        </header>

        {/* Card de conexão */}
        <section className="p-4 rounded-xl bg-surface glass-surface border border-border space-y-3">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-brand-tint text-brand dark:text-text-primary flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" strokeWidth={2} />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <h2 className="text-base font-bold text-text-primary">
                {connectionTitle}
              </h2>
              <p className="text-sm font-medium text-text-muted truncate">
                {connectionSubtitle}
              </p>
            </div>
          </div>

          <div className="space-y-1">
            {status.kind === 'synced' ? (
              <p className="text-sm font-medium text-success">
                Sincronizado {formatLastSync(status.lastSyncAt)}{linesSuffix}
              </p>
            ) : status.kind === 'pending' ? (
              <p className="text-sm font-medium text-warning">
                {status.pendingCount} item(ns) aguardando envio offline · Última:{' '}
                {formatLastSync(status.lastSyncAt)}
              </p>
            ) : status.kind === 'error' ? (
              <p className="text-sm font-medium text-danger break-words">
                {status.lastError || 'Erro de conexão com o Google Sheets.'}
              </p>
            ) : (
              <p className="text-sm font-medium text-text-muted">
                Seus dados permanecem 100% locais até conectar sua planilha pessoal.
              </p>
            )}

            {activeSpreadsheetUrl && (
              <a
                href={activeSpreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-bold text-brand dark:text-text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-lg"
              >
                Abrir planilha
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
        </section>

        {/* CTA principal */}
        {activeConfigValid ? (
          <button
            type="button"
            onClick={handleSyncNow}
            disabled={isTesting || isSyncing}
            data-testid="sheets-sync-now-button"
            className="w-full min-h-[52px] px-4 py-3 rounded-xl bg-brand text-on-brand text-base font-semibold flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
          >
            {isSyncing ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Sincronizando...
              </>
            ) : (
              <>
                <RefreshCw className="w-5 h-5" />
                Sincronizar agora
              </>
            )}
          </button>
        ) : null}

        {/* Feedback de ação */}
        {feedback && (
          <div
            role={feedback.kind === 'error' ? 'alert' : 'status'}
            className={`p-3.5 rounded-xl border text-sm font-medium flex items-start gap-2.5 ${
              feedback.kind === 'success'
                ? 'bg-surface border-success text-success'
                : feedback.kind === 'error'
                  ? 'bg-danger-tint border-danger text-danger'
                  : 'bg-surface border-border text-text-secondary'
            }`}
          >
            {feedback.kind === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Opções */}
        <section className="space-y-2">
          <h2 className="text-xl font-bold text-text-primary">Opções</h2>
          <div className="divide-y divide-border border-b border-border">
            <SemanticSwitch
              id="switch-auto-sync"
              label="Sincronizar a cada pesagem"
              checked={autoSync}
              onChange={handleToggleAutoSync}
            />
            <SemanticSwitch
              id="switch-include-metrics"
              label="Incluir as 22 métricas"
              checked={include22Metrics}
              onChange={handleToggleMetrics}
            />
            <SemanticSwitch
              id="switch-include-pets"
              label="Incluir pesagens dos pets"
              checked={includePets}
              onChange={handleTogglePets}
            />
          </div>
        </section>

        {/* Desconectar conta Google (com confirmação) */}
        {(oauthConnected || activeConfigValid) && (
          <section className="pt-1">
            {!confirmDisconnect ? (
              <button
                type="button"
                onClick={() => setConfirmDisconnect(true)}
                disabled={isConnectingOAuth || isSyncing}
                data-testid="sheets-disconnect-button"
                className="min-h-[44px] inline-flex items-center text-sm font-semibold text-warning hover:underline disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-lg"
              >
                Desconectar conta Google
              </button>
            ) : (
              <div className="p-4 rounded-xl bg-warning-tint border border-warning space-y-3">
                <p className="text-sm font-medium text-text-primary">
                  Desconectar a sincronização com o Google Sheets? Seus dados locais continuam intactos.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDisconnectAccount}
                    data-testid="sheets-confirm-disconnect-button"
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-danger text-on-brand dark:text-bg-app text-sm font-semibold hover:opacity-90 transition-opacity"
                  >
                    Confirmar desconexão
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDisconnect(false)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-surface border border-border text-text-primary text-sm font-semibold"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Configuração do método de conexão (colapsável quando já conectado) */}
        <section className="space-y-4 pt-2">
          {activeConfigValid && (
            <button
              type="button"
              onClick={() => setShowAdvancedSetup((prev) => !prev)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-surface border border-border text-sm font-semibold text-text-secondary flex items-center justify-between gap-2 hover:bg-bg-app transition-colors"
            >
              <span>Método de conexão e opções avançadas</span>
              {showAdvancedSetup ? (
                <ChevronUp className="w-4 h-4 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" />
              )}
            </button>
          )}

          {showAdvancedSetup && (
            <div className="space-y-4">
              {/* Seletor de Modo */}
              <div
                role="tablist"
                aria-label="Método de conexão com Google Sheets"
                className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1.5 bg-surface border border-border rounded-xl"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={provider === 'google_oauth'}
                  onClick={() => {
                    setProvider('google_oauth');
                    setFeedback(null);
                  }}
                  className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors min-w-0 truncate ${
                    provider === 'google_oauth'
                      ? 'bg-brand text-on-brand'
                      : 'text-text-secondary hover:bg-bg-app'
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
                  className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors min-w-0 truncate ${
                    provider === 'service_account'
                      ? 'bg-brand text-on-brand'
                      : 'text-text-secondary hover:bg-bg-app'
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
                  className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors min-w-0 truncate ${
                    provider === 'apps_script'
                      ? 'bg-brand text-on-brand'
                      : 'text-text-secondary hover:bg-bg-app'
                  }`}
                >
                  Apps Script (Avançado)
                </button>
              </div>

              {provider === 'google_oauth' ? (
                <div className="p-4 bg-surface border border-border rounded-xl space-y-3">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-brand dark:text-text-primary">
                      Conexão Nativa em 1 Clique (Escopo drive.file)
                    </h3>
                    <p className="text-xs text-text-muted mt-1">
                      Cria e sincroniza automaticamente a planilha{' '}
                      <code className="text-text-primary">SmartScale - Histórico</code> com abas{' '}
                      <code className="text-text-primary">Medicoes</code>,{' '}
                      <code className="text-text-primary">Perfil</code> e{' '}
                      <code className="text-text-primary">Habitos</code>.
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-bg-app border border-border flex items-start gap-2.5 text-xs text-text-secondary">
                    <ShieldCheck className="w-4 h-4 text-success shrink-0 mt-0.5" />
                    <span>
                      <strong>Privacidade estrita:</strong> utiliza exclusivamente o escopo{' '}
                      <code className="text-brand dark:text-text-primary">drive.file</code>. O SmartScale acessa apenas a
                      planilha criada pelo próprio app, sem leitura de outros arquivos do seu Google Drive.
                    </span>
                  </div>

                  {!oauthClientConfigured && (
                    <div className="p-3 rounded-xl bg-warning-tint border border-warning text-xs text-warning">
                      Variável <code>VITE_GOOGLE_CLIENT_ID</code> não configurada neste ambiente.
                      Veja o README para configurar o OAuth no Google Cloud Console.
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleConnectOAuth}
                      disabled={isConnectingOAuth || isTesting || isSyncing || !oauthClientConfigured}
                      className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 bg-brand hover:opacity-95 disabled:opacity-50 text-on-brand text-sm font-semibold rounded-xl transition-opacity"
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
                  </div>
                </div>
              ) : provider === 'service_account' ? (
                <div className="p-4 bg-surface border border-border rounded-xl space-y-4">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-brand dark:text-text-primary">
                      1. Crie sua cópia e compartilhe como Editor
                    </h3>
                    <p className="text-xs text-text-muted mt-1">
                      Já preparada com as 22 colunas OKOK e abas{' '}
                      <code className="text-text-primary">Medicoes</code>,{' '}
                      <code className="text-text-primary">Perfil</code> e{' '}
                      <code className="text-text-primary">Habitos</code>.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={resolvedTemplateHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-brand-tint text-brand dark:text-text-primary border border-brand/30 hover:opacity-90 transition-opacity"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Abrir Planilha Padrão
                    </a>

                    <button
                      type="button"
                      onClick={handleCopyServiceEmail}
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-bg-app text-text-primary border border-border hover:bg-brand-tint/30 transition-colors"
                    >
                      {copiedEmail ? (
                        <>
                          <Check className="w-4 h-4 text-success" /> E-mail copiado
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" /> Copiar e-mail de serviço
                        </>
                      )}
                    </button>
                  </div>

                  {serviceAccountEmail ? (
                    <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-bg-app border border-border text-xs text-text-secondary">
                      <Mail className="w-4 h-4 text-text-muted shrink-0" />
                      <code className="truncate select-all">{serviceAccountEmail}</code>
                    </div>
                  ) : (
                    <p className="text-xs text-warning">
                      E-mail de serviço não detectado no ambiente; configure{' '}
                      <code>GOOGLE_SERVICE_ACCOUNT_JSON</code> no Cloudflare Pages.
                    </p>
                  )}

                  <ol className="list-decimal list-inside space-y-1 text-xs text-text-secondary">
                    <li>
                      Clique em <strong>Abrir Planilha Padrão</strong> e faça sua cópia no Google Drive.
                    </li>
                    <li>
                      Clique em <strong>Compartilhar</strong> na planilha, cole o{' '}
                      <strong>e-mail de serviço</strong> e defina permissão como <strong>Editor</strong>.
                    </li>
                    <li>Copie a URL normal da planilha e cole no campo abaixo.</li>
                  </ol>

                  <div>
                    <label
                      htmlFor="spreadsheet-url"
                      className="block text-xs font-semibold text-text-secondary uppercase mb-1.5"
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
                        className="w-full min-h-[44px] pl-9 pr-3 py-2.5 bg-bg-app border border-border rounded-xl text-text-primary text-sm focus:outline-none focus:border-brand transition-colors"
                      />
                      <Link2 className="w-4 h-4 text-text-muted absolute left-3 top-3.5" />
                    </div>
                    {spreadsheetUrl.trim().length > 0 && !sheetCheck.valid && (
                      <p className="mt-1.5 text-xs text-warning">{sheetCheck.error}</p>
                    )}
                    {sheetCheck.valid && sheetCheck.spreadsheetId && (
                      <p className="mt-1.5 text-xs text-success">
                        ID detectado: <code>{sheetCheck.spreadsheetId}</code>
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-surface border border-border rounded-xl space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-brand dark:text-text-primary">
                        1. Copie e publique o Apps Script na sua planilha
                      </h3>
                      <p className="text-xs text-text-muted mt-1">
                        Cria automaticamente as abas <code className="text-text-primary">Medicoes</code>,{' '}
                        <code className="text-text-primary">Perfil</code> e{' '}
                        <code className="text-text-primary">Habitos</code>.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowScriptCode((prev) => !prev)}
                        className="min-h-[44px] px-3 py-2 text-xs font-medium rounded-xl bg-bg-app text-text-secondary border border-border"
                      >
                        {showScriptCode ? 'Ocultar código' : 'Ver código'}
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyScript}
                        className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-brand-tint text-brand dark:text-text-primary"
                      >
                        {copiedScript ? (
                          <>
                            <Check className="w-4 h-4 text-success" /> Script copiado
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" /> Copiar Script
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <ol className="list-decimal list-inside space-y-1 text-xs text-text-secondary">
                    <li>Crie uma planilha no Google Sheets e abra <strong>Extensões &gt; Apps Script</strong>.</li>
                    <li>Apague o conteúdo padrão, cole o script copiado acima e salve.</li>
                    <li>Clique em <strong>Implantar &gt; Nova implantação &gt; App da Web</strong>.</li>
                    <li>Defina acesso para <strong>Qualquer pessoa</strong>, autorize e cole a URL <code>/exec</code> abaixo.</li>
                  </ol>

                  {showScriptCode && (
                    <pre className="p-3 rounded-xl bg-bg-app border border-border text-xs font-mono text-text-secondary overflow-x-auto max-h-48">
                      <code>{scriptTemplate}</code>
                    </pre>
                  )}

                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="apps-script-url"
                        className="block text-xs font-semibold text-text-secondary uppercase mb-1.5"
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
                          className="w-full min-h-[44px] pl-9 pr-3 py-2.5 bg-bg-app border border-border rounded-xl text-text-primary text-sm focus:outline-none focus:border-brand transition-colors"
                        />
                        <Link2 className="w-4 h-4 text-text-muted absolute left-3 top-3.5" />
                      </div>
                      {webAppUrl.trim().length > 0 && !appsScriptCheck.valid && (
                        <p className="mt-1.5 text-xs text-warning">{appsScriptCheck.error}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="apps-script-token"
                        className="block text-xs font-semibold text-text-secondary uppercase mb-1.5"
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
                          className="w-full min-h-[44px] pl-9 pr-12 py-2.5 bg-bg-app border border-border rounded-xl text-text-primary text-sm focus:outline-none focus:border-brand transition-colors"
                        />
                        <KeyRound className="w-4 h-4 text-text-muted absolute left-3 top-3.5" />
                        <button
                          type="button"
                          onClick={() => setShowToken((prev) => !prev)}
                          aria-label={showToken ? 'Ocultar token' : 'Mostrar token'}
                          className="absolute right-1 top-1 w-10 h-10 flex items-center justify-center text-text-muted hover:text-text-primary rounded-lg"
                        >
                          {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Ações de configuração */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={isTesting || isSyncing || !activeConfigValid}
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 bg-surface border border-border text-text-primary text-sm font-semibold rounded-xl disabled:opacity-50"
                >
                  {isTesting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-brand dark:text-text-primary" />
                  )}
                  {isTesting ? 'Testando...' : 'Testar Conexão'}
                </button>

                <button
                  type="button"
                  onClick={handleSaveConfig}
                  className="min-h-[44px] px-4 py-2 bg-surface border border-brand text-brand dark:text-text-primary text-sm font-semibold rounded-xl"
                >
                  Salvar
                </button>
              </div>
            </div>
          )}
        </section>
      </PageContainer>
    </div>
  );
};
