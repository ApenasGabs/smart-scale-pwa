import React, { useEffect, useState } from 'react';
import {
  AppSettings,
  HeightUnit,
  MeasurementRecord,
  ReminderPreferences,
  ThemeMode,
  UserProfile,
  WeightUnit
} from '../types';
import {
  formatHeight,
  formatWeight,
  getDaysManagingWeight,
  getGreetingForHour
} from '../services/units';
import { UserAvatar } from './UserAvatar';
import { OtaUpdateState, otaUpdaterService } from '../services/otaUpdater';
import {
  Bell,
  Check,
  Download,
  Droplets,
  Monitor,
  Moon,
  Plus,
  RefreshCw,
  Ruler,
  Scale,
  Sun,
  Trash2,
  UserCog,
  Users
} from 'lucide-react';

interface ProfileSettingsViewProps {
  user: UserProfile;
  users: UserProfile[];
  records: MeasurementRecord[];
  settings: AppSettings;
  onEditActiveProfile: () => void;
  onAddFamilyMember: () => void;
  onSelectUser: (selected: UserProfile) => void;
  onDeleteUser: (userId: string) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  otaState?: OtaUpdateState;
  onCheckUpdates?: () => void;
  onApplyUpdate?: () => void;
}

const WEIGHT_UNIT_OPTIONS: Array<{ id: WeightUnit; label: string; desc: string }> = [
  { id: 'kg', label: 'kg', desc: 'Quilogramas' },
  { id: 'lb', label: 'lb', desc: 'Libras' },
  { id: 'st', label: 'st', desc: 'Stones' }
];

const HEIGHT_UNIT_OPTIONS: Array<{ id: HeightUnit; label: string; desc: string }> = [
  { id: 'cm', label: 'cm', desc: 'Centímetros' },
  { id: 'ft', label: 'ft', desc: 'Pés / Pol' }
];

const THEME_OPTIONS: Array<{
  id: ThemeMode;
  label: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  { id: 'light', label: 'Claro', Icon: Sun },
  { id: 'dark', label: 'Escuro', Icon: Moon },
  { id: 'system', label: 'Sistema', Icon: Monitor }
];

export const ProfileSettingsView: React.FC<ProfileSettingsViewProps> = ({
  user,
  users,
  records,
  settings,
  onEditActiveProfile,
  onAddFamilyMember,
  onSelectUser,
  onDeleteUser,
  onUpdateSettings,
  otaState: propOtaState,
  onCheckUpdates,
  onApplyUpdate
}) => {
  const [internalOtaState, setInternalOtaState] = useState<OtaUpdateState>(() =>
    otaUpdaterService.getState()
  );

  useEffect(() => {
    if (propOtaState) return;
    return otaUpdaterService.subscribe(setInternalOtaState);
  }, [propOtaState]);

  const otaState = propOtaState ?? internalOtaState;
  const handleCheckUpdates = onCheckUpdates ?? (() => void otaUpdaterService.checkForUpdates());
  const handleApplyUpdate = onApplyUpdate ?? (() => void otaUpdaterService.applyDownloadedUpdate());
  const isCheckingOta = otaState.status === 'checking' || otaState.status === 'downloading';

  const daysManaging = getDaysManagingWeight(user, records);
  const greeting = getGreetingForHour(new Date().getHours());
  const { weightUnit, heightUnit, themeMode, reminders } = settings;

  const updateReminders = (patch: Partial<ReminderPreferences>) => {
    onUpdateSettings({
      reminders: {
        ...reminders,
        ...patch
      }
    });
  };

  return (
    <div className="space-y-5 animate-fade-in" data-testid="profile-settings-view">
      {/* Hero Card: Saudação + Contador de Dias + Avatar */}
      <section className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <UserAvatar user={user} size="lg" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                {greeting}, {user.name}
              </p>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {daysManaging === 1
                  ? '1º dia gerenciando o peso'
                  : `${daysManaging} dias gerenciando o peso`}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Altura: <strong className="text-slate-800 dark:text-slate-200">{formatHeight(user.heightCm, heightUnit)}</strong>
                {' • '}
                Meta:{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  {user.targetWeightKg
                    ? formatWeight(user.targetWeightKg, weightUnit)
                    : 'Não definida'}
                </strong>
                {' • '}
                {records.length} {records.length === 1 ? 'medição' : 'medições'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onEditActiveProfile}
              data-testid="shortcut-my-profile"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-slate-950 font-semibold text-xs shadow-sm transition-colors"
            >
              <UserCog className="w-4 h-4" />
              Meu perfil
            </button>
            <button
              type="button"
              onClick={onAddFamilyMember}
              data-testid="shortcut-add-family"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 font-semibold text-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              Membro da família
            </button>
          </div>
        </div>
      </section>

      {/* Membros da Família */}
      <section className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Membros da Família
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Histórico, metas e hábitos isolados por perfil
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {users.length} {users.length === 1 ? 'perfil' : 'perfis'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" data-testid="family-members-list">
          {users.map((member) => {
            const isActive = member.id === user.id;
            return (
              <div
                key={member.id}
                onClick={() => onSelectUser(member)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectUser(member);
                  }
                }}
                data-testid={`family-member-${member.id}`}
                className={`p-3 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
                  isActive
                    ? 'bg-brand-500/10 border-brand-500 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80 hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <UserAvatar user={member} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {member.name}
                      </span>
                      {isActive && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-brand-500/20 text-brand-700 dark:text-brand-300 text-[10px] font-bold">
                          <Check className="w-2.5 h-2.5" /> Ativo
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {formatHeight(member.heightCm, heightUnit)}
                      {member.targetWeightKg
                        ? ` • Meta ${formatWeight(member.targetWeightKg, weightUnit)}`
                        : ''}
                    </p>
                  </div>
                </div>

                {users.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteUser(member.id);
                    }}
                    aria-label={`Remover perfil ${member.name}`}
                    title={`Remover ${member.name}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Configurações de Unidade */}
      <section className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Configurações de Unidade
        </h3>

        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <Scale className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
            <span>Unidade de Peso</span>
          </div>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Unidade de peso">
            {WEIGHT_UNIT_OPTIONS.map((opt) => {
              const selected = weightUnit === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`unit-weight-${opt.id}`}
                  aria-pressed={selected}
                  onClick={() => onUpdateSettings({ weightUnit: opt.id })}
                  className={`py-2.5 px-3 rounded-2xl border text-center transition-all ${
                    selected
                      ? 'bg-brand-500/15 border-brand-500 text-brand-700 dark:text-brand-300 font-bold'
                      : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                  }`}
                >
                  <div className="text-sm font-extrabold">{opt.label}</div>
                  <div className="text-[10px] opacity-80">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <Ruler className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
            <span>Unidade de Altura</span>
          </div>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Unidade de altura">
            {HEIGHT_UNIT_OPTIONS.map((opt) => {
              const selected = heightUnit === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`unit-height-${opt.id}`}
                  aria-pressed={selected}
                  onClick={() => onUpdateSettings({ heightUnit: opt.id })}
                  className={`py-2.5 px-3 rounded-2xl border text-center transition-all ${
                    selected
                      ? 'bg-brand-500/15 border-brand-500 text-brand-700 dark:text-brand-300 font-bold'
                      : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                  }`}
                >
                  <div className="text-sm font-extrabold">{opt.label}</div>
                  <div className="text-[10px] opacity-80">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Estilo de Tema */}
      <section className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Estilo de Tema</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Escolha entre Claro, Escuro ou seguir a preferência do sistema
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Estilo de tema">
          {THEME_OPTIONS.map(({ id, label, Icon }) => {
            const selected = themeMode === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`theme-option-${id}`}
                aria-pressed={selected}
                onClick={() => onUpdateSettings({ themeMode: id })}
                className={`py-3 px-3 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition-all ${
                  selected
                    ? 'bg-brand-500/15 border-brand-500 text-brand-700 dark:text-brand-300 font-bold'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-xs">{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Lembrete de Notificação (Base Fase 5) */}
      <section className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400">
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Lembrete de notificação
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Horários salvos localmente para pesagem diária e hidratação
            </p>
          </div>
        </div>

        {/* Lembrete de Pesagem */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Lembrete de pesagem
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Melhor horário para consistência (em jejum)
              </p>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={reminders.weighInEnabled}
                onChange={(e) => updateReminders({ weighInEnabled: e.target.checked })}
                data-testid="reminder-weighin-toggle"
                className="w-4 h-4 accent-teal-500 rounded"
              />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {reminders.weighInEnabled ? 'Ativo' : 'Inativo'}
              </span>
            </label>
          </div>
          <div className="flex items-center justify-between gap-3">
            <label
              htmlFor="reminder-weighin-time"
              className="text-xs text-slate-600 dark:text-slate-300"
            >
              Horário diário
            </label>
            <input
              id="reminder-weighin-time"
              type="time"
              value={reminders.weighInTime}
              onChange={(e) => updateReminders({ weighInTime: e.target.value })}
              className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* Lembrete de Hidratação */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Droplets className="w-4 h-4 text-sky-500 shrink-0" />
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Lembrete de hidratação
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Alertas periódicos de ingestão de água
                </p>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={reminders.hydrationEnabled}
                onChange={(e) => updateReminders({ hydrationEnabled: e.target.checked })}
                data-testid="reminder-hydration-toggle"
                className="w-4 h-4 accent-teal-500 rounded"
              />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {reminders.hydrationEnabled ? 'Ativo' : 'Inativo'}
              </span>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label
                htmlFor="reminder-hydration-interval"
                className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1"
              >
                Intervalo
              </label>
              <select
                id="reminder-hydration-interval"
                value={reminders.hydrationIntervalHours}
                onChange={(e) =>
                  updateReminders({ hydrationIntervalHours: Number(e.target.value) })
                }
                className="w-full px-2 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              >
                <option value={1}>A cada 1h</option>
                <option value={2}>A cada 2h</option>
                <option value={3}>A cada 3h</option>
                <option value={4}>A cada 4h</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="reminder-hydration-start"
                className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1"
              >
                Início
              </label>
              <input
                id="reminder-hydration-start"
                type="time"
                value={reminders.hydrationStartTime}
                onChange={(e) => updateReminders({ hydrationStartTime: e.target.value })}
                className="w-full px-2 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label
                htmlFor="reminder-hydration-end"
                className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1"
              >
                Fim
              </label>
              <input
                id="reminder-hydration-end"
                type="time"
                value={reminders.hydrationEndTime}
                onChange={(e) => updateReminders({ hydrationEndTime: e.target.value })}
                className="w-full px-2 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Versão & Atualizações (OTA Self-Hosted) */}
      <section className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Versão e Atualizações
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Web v{otaState.currentWebVersion}
              {otaState.currentNativeVersion ? ` • APK v${otaState.currentNativeVersion}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCheckUpdates}
            disabled={isCheckingOta}
            data-testid="check-updates-btn"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-60 text-xs font-semibold text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isCheckingOta ? 'animate-spin' : ''}`} />
            {isCheckingOta ? 'Verificando...' : 'Verificar atualizações'}
          </button>
        </div>

        {otaState.status === 'up-to-date' && (
          <p data-testid="ota-status-text" className="text-xs text-teal-600 dark:text-teal-400">
            Você já está na versão mais recente
            {otaState.remoteManifest ? ` (v${otaState.remoteManifest.webVersion})` : ''}.
          </p>
        )}

        {otaState.status === 'downloading' && (
          <p data-testid="ota-status-text" className="text-xs text-sky-600 dark:text-sky-400">
            Baixando atualização em segundo plano...
          </p>
        )}

        {otaState.status === 'ready-to-reload' && otaState.downloadedVersion && (
          <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/60">
            <p data-testid="ota-status-text" className="text-xs text-teal-800 dark:text-teal-300">
              Atualização v{otaState.downloadedVersion} pronta para aplicar.
            </p>
            <button
              type="button"
              onClick={handleApplyUpdate}
              data-testid="profile-apply-update-btn"
              className="px-3 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold shrink-0"
            >
              Aplicar agora
            </button>
          </div>
        )}

        {otaState.status === 'native-update-available' && otaState.remoteManifest && (
          <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60">
            <p data-testid="ota-status-text" className="text-xs text-amber-800 dark:text-amber-300">
              Nova versão do APK disponível (v{otaState.remoteManifest.nativeVersion}).
            </p>
            <a
              href={otaState.remoteManifest.apkUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="profile-download-apk-link"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Baixar APK
            </a>
          </div>
        )}

        {otaState.status === 'error' && otaState.errorMessage && (
          <p data-testid="ota-status-text" className="text-xs text-rose-600 dark:text-rose-400">
            {otaState.errorMessage}
          </p>
        )}
      </section>
    </div>
  );
};
