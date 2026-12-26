import React, { useState } from 'react';
import {
  AppSettings,
  BleDiagnosticPacket,
  BluetoothReading,
  BluetoothStatus,
  ChartPeriod,
  HeightUnit,
  MeasurementRecord,
  PetProfile,
  PetWeightRecord,
  ReminderPreferences,
  SyncStatus,
  ThemeMode,
  UserProfile,
  WeightUnit
} from '../types';
import {
  formatHeight,
  formatWeight,
  formatWeightPtBr,
  getDaysManagingWeight
} from '../services/units';
import { BackButton } from './BackButton';
import { UserAvatar } from './UserAvatar';
import { ScaleSettingsView } from './ScaleSettingsView';
import { PetsView } from './PetsView';
import { resolveEffectiveTheme } from '../services/theme';
import { getDefaultGlassOpacity, resolveGlassOpacity } from '../styles/tokens';
import {
  Activity,
  Bell,
  Check,
  ChevronRight,
  Cloud,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Info,
  LucideIcon,
  Monitor,
  Moon,
  PawPrint,
  Plus,
  RefreshCw,
  Scale,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  UserCog,
  Users
} from 'lucide-react';
import {
  DEFAULT_APK_DOWNLOAD_URL,
  getBuiltInWebVersion,
  OtaCheckResult,
  OtaUpdateStatus,
  OtaVersionInfo
} from '../services/otaUpdater';

export type ProfileSubView = 'main' | 'scale' | 'pets' | 'switcher' | 'reminders' | 'appearance' | 'about';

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
  otaVersionInfo?: OtaVersionInfo | null;
  otaStatus?: OtaUpdateStatus;
  otaResult?: OtaCheckResult | null;
  onCheckUpdates?: () => void | Promise<void>;
  pets?: PetProfile[];
  petMeasurements?: PetWeightRecord[];
  privacyMode?: boolean;
  onAddPet?: () => void;
  onEditPet?: (pet: PetProfile) => void;
  onWeighPet?: (petId: string) => void;
  syncStatus?: SyncStatus;
  status?: BluetoothStatus;
  reading?: BluetoothReading;
  deviceName?: string;
  isPassiveScanSupported?: boolean;
  errorMessage?: string | null;
  diagnosticPackets?: BleDiagnosticPacket[];
  onStartPassiveScan?: () => void;
  onConnectGatt?: () => void;
  onDisconnect?: () => void;
  onSimulate?: () => void;
  onClearDiagnostics?: () => void;
  onOpenPets?: () => void;
  onOpenImportExport?: () => void;
  onOpenBioimpedanceGuide?: () => void;
  onOpenSheetsSync?: () => void;
  subView?: ProfileSubView;
  onSubViewChange?: (next: ProfileSubView) => void;
  initialSubView?: ProfileSubView;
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

const CHART_PERIOD_OPTIONS: Array<{ id: ChartPeriod; label: string; desc: string }> = [
  { id: '30d', label: '30 dias', desc: 'Último mês' },
  { id: '90d', label: '3 meses', desc: 'Padrão' },
  { id: '1y', label: '1 ano', desc: 'Últimos 12 meses' },
  { id: 'all', label: 'Tudo', desc: 'Todo histórico' }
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

const calculateAgeYears = (birthDate: string): number | null => {
  const birth = new Date(birthDate);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const monthDiff = now.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
};

const noop = () => {};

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
  otaVersionInfo,
  otaStatus = 'idle',
  otaResult = null,
  onCheckUpdates,
  pets = [],
  syncStatus,
  status = 'disconnected',
  reading = { weightKg: 0, isStabilized: false },
  deviceName,
  isPassiveScanSupported = false,
  errorMessage = null,
  diagnosticPackets = [],
  onStartPassiveScan = noop,
  onConnectGatt = noop,
  onDisconnect = noop,
  onSimulate = noop,
  onClearDiagnostics = noop,
  onOpenPets,
  onAddPet = noop,
  onEditPet = noop,
  onWeighPet = noop,
  petMeasurements = [],
  privacyMode = false,
  onOpenImportExport,
  onOpenBioimpedanceGuide,
  onOpenSheetsSync,
  subView: controlledSubView,
  onSubViewChange,
  initialSubView = 'main'
}) => {
  const [internalSubView, setInternalSubView] = useState<ProfileSubView>(initialSubView);
  const subView = controlledSubView ?? internalSubView;
  const setSubView = (next: ProfileSubView) => {
    setInternalSubView(next);
    onSubViewChange?.(next);
  };
  const {
    weightUnit,
    heightUnit,
    themeMode,
    glassEnabled,
    glassOpacity,
    defaultChartPeriod = '90d',
    reminders
  } = settings;
  const webVersion = otaVersionInfo?.webVersion ?? getBuiltInWebVersion();
  const nativeVersion = otaVersionInfo?.nativeVersion ?? null;
  const isNative = otaVersionInfo?.isNative ?? false;
  const apkDownloadUrl = otaResult?.apkUrl || otaResult?.remote?.apkUrl || DEFAULT_APK_DOWNLOAD_URL;
  const isCheckingUpdates = otaStatus === 'checking' || otaStatus === 'downloading';
  const daysManaging = getDaysManagingWeight(user, records);
  const ageYears = calculateAgeYears(user.birthDate);
  const lastRecord = records[0] ?? null;

  const updateReminders = (patch: Partial<ReminderPreferences>) => {
    onUpdateSettings({
      reminders: {
        ...reminders,
        ...patch
      }
    });
  };

  if (subView === 'pets') {
    return (
      <PetsView
        pets={pets}
        petMeasurements={petMeasurements}
        privacyMode={privacyMode}
        weightUnit={settings.weightUnit}
        onBack={() => setSubView('main')}
        onAddPet={onAddPet}
        onEditPet={onEditPet}
        onWeighPet={onWeighPet}
      />
    );
  }

  if (subView === 'scale') {
    return (
      <ScaleSettingsView
        status={status}
        reading={reading}
        deviceName={deviceName}
        lastMeasurementTimestamp={lastRecord?.timestamp ?? null}
        isPassiveScanSupported={isPassiveScanSupported}
        errorMessage={errorMessage}
        diagnosticPackets={diagnosticPackets}
        weightUnit={weightUnit}
        onBack={() => setSubView('main')}
        onStartPassiveScan={onStartPassiveScan}
        onConnectGatt={onConnectGatt}
        onDisconnect={onDisconnect}
        onSimulate={onSimulate}
        onClearDiagnostics={onClearDiagnostics}
      />
    );
  }

  if (subView === 'switcher') {
    return (
      <div className="space-y-6 animate-fade-in" data-testid="profile-switcher-view">
        <div className="flex items-center gap-3">
          <BackButton
            onClick={() => setSubView('main')}
            ariaLabel="Voltar para Perfil"
            testId="profile-switcher-back"
          />
          <div>
            <h2 className="text-2xl font-bold text-text-primary tracking-tight">Perfis e família</h2>
            <p className="text-sm font-medium text-text-muted">
              {daysManaging === 1
                ? '1º dia gerenciando o peso'
                : `${daysManaging} dias gerenciando o peso`}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onEditActiveProfile}
            data-testid="shortcut-my-profile"
            className="min-h-[48px] px-4 py-3 rounded-xl bg-brand text-on-brand font-semibold text-sm flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
          >
            <UserCog className="w-4 h-4" />
            Meu perfil
          </button>
          <button
            type="button"
            onClick={onAddFamilyMember}
            data-testid="shortcut-add-family"
            className="min-h-[48px] px-4 py-3 rounded-xl bg-surface border border-border text-text-primary font-semibold text-sm flex items-center justify-center gap-2 hover:bg-bg-app transition-colors"
          >
            <Plus className="w-4 h-4" />
            Membro da família
          </button>
        </div>

        <section className="p-4 rounded-xl bg-surface border border-border space-y-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-brand dark:text-text-primary" />
            <h3 className="text-base font-bold text-text-primary">
              Membros ({users.length})
            </h3>
          </div>
          <div className="divide-y divide-border">
            {users.map((member) => {
              const isActive = member.id === user.id;
              return (
                <div
                  key={member.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectUser(member);
                      setSubView('main');
                    }}
                    className="min-h-[44px] flex items-center gap-3 flex-1 min-w-0 text-left"
                  >
                    <UserAvatar user={member} size="md" />
                    <div className="min-w-0">
                      <p className="text-base font-semibold text-text-primary truncate flex items-center gap-2">
                        <span>{member.name}</span>
                        {isActive && (
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-brand-tint text-brand dark:text-text-primary">
                            Ativo
                          </span>
                        )}
                      </p>
                      <p className="text-xs font-medium text-text-muted">
                        {formatHeight(member.heightCm, heightUnit)}
                        {member.targetWeightKg
                          ? ` · meta ${formatWeight(member.targetWeightKg, weightUnit)}`
                          : ''}
                      </p>
                    </div>
                  </button>

                  {users.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteUser(member.id)}
                      aria-label={`Remover perfil ${member.name}`}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-bg-app border border-border text-text-secondary hover:text-warning flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  if (subView === 'reminders') {
    return (
      <div className="space-y-6 animate-fade-in" data-testid="profile-reminders-view">
        <div className="flex items-center gap-3">
          <BackButton
            onClick={() => setSubView('main')}
            ariaLabel="Voltar para Perfil"
            testId="profile-reminders-back"
          />
          <div>
            <h2 className="text-2xl font-bold text-text-primary tracking-tight">Lembretes e metas</h2>
            <p className="text-sm font-medium text-text-muted">Lembrete de notificação</p>
          </div>
        </div>

        <section className="p-4 rounded-xl bg-surface border border-border space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-base font-semibold text-text-primary">Meta de peso</p>
              <p className="text-sm font-medium text-text-muted">
                {user.targetWeightKg
                  ? formatWeight(user.targetWeightKg, weightUnit)
                  : 'Não definida'}
              </p>
            </div>
            <button
              type="button"
              onClick={onEditActiveProfile}
              className="min-h-[44px] px-4 rounded-xl bg-brand-tint text-brand dark:text-text-primary text-sm font-semibold"
            >
              Editar meta
            </button>
          </div>

          <div className="pt-3 border-t border-border space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-base font-semibold text-text-primary">Lembrete de pesagem</p>
                <p className="text-xs font-medium text-text-muted">Notificação diária no horário escolhido</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={reminders.weighInEnabled}
                aria-label="Ativar lembrete de pesagem"
                onClick={() => updateReminders({ weighInEnabled: !reminders.weighInEnabled })}
                className={`min-w-[64px] min-h-[48px] flex items-center justify-center rounded-xl transition-colors`}
              >
                <span
                  className={`w-[52px] h-8 rounded-full p-1 flex items-center transition-colors ${
                    reminders.weighInEnabled ? 'bg-brand justify-end' : 'bg-text-muted justify-start'
                  }`}
                >
                  <span className="w-6 h-6 rounded-full bg-surface shadow-sm" />
                </span>
              </button>
            </div>
            {reminders.weighInEnabled && (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-text-secondary">Horário da pesagem</span>
                <input
                  type="time"
                  value={reminders.weighInTime}
                  onChange={(e) => updateReminders({ weighInTime: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-lg bg-bg-app border border-border text-sm text-text-primary"
                />
              </label>
            )}
          </div>

          <div className="pt-3 border-t border-border space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-base font-semibold text-text-primary">Lembrete de hidratação</p>
                <p className="text-xs font-medium text-text-muted">Alertas periódicos para beber água</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={reminders.hydrationEnabled}
                aria-label="Ativar lembrete de hidratação"
                onClick={() => updateReminders({ hydrationEnabled: !reminders.hydrationEnabled })}
                className="min-w-[64px] min-h-[48px] flex items-center justify-center rounded-xl transition-colors"
              >
                <span
                  className={`w-[52px] h-8 rounded-full p-1 flex items-center transition-colors ${
                    reminders.hydrationEnabled ? 'bg-brand justify-end' : 'bg-text-muted justify-start'
                  }`}
                >
                  <span className="w-6 h-6 rounded-full bg-surface shadow-sm" />
                </span>
              </button>
            </div>

            {reminders.hydrationEnabled && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-text-secondary">Intervalo (horas)</span>
                  <select
                    value={reminders.hydrationIntervalHours}
                    onChange={(e) =>
                      updateReminders({ hydrationIntervalHours: Number(e.target.value) })
                    }
                    className="w-full min-h-[44px] px-3 rounded-lg bg-bg-app border border-border text-sm text-text-primary"
                  >
                    <option value={1}>A cada 1h</option>
                    <option value={2}>A cada 2h</option>
                    <option value={3}>A cada 3h</option>
                    <option value={4}>A cada 4h</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-text-secondary">Início</span>
                  <input
                    type="time"
                    value={reminders.hydrationStartTime}
                    onChange={(e) => updateReminders({ hydrationStartTime: e.target.value })}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-bg-app border border-border text-sm text-text-primary"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-text-secondary">Fim</span>
                  <input
                    type="time"
                    value={reminders.hydrationEndTime}
                    onChange={(e) => updateReminders({ hydrationEndTime: e.target.value })}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-bg-app border border-border text-sm text-text-primary"
                  />
                </label>
              </div>
            )}
          </div>
        </section>
      </div>
    );
  }

  if (subView === 'appearance') {
    const effectiveTheme = resolveEffectiveTheme(themeMode);
    const defaultGlassOpacity = getDefaultGlassOpacity(effectiveTheme);
    const currentGlassOpacity = resolveGlassOpacity(effectiveTheme, glassOpacity);
    const isCustomGlassOpacity = glassOpacity !== null;

    return (
      <div className="space-y-6 animate-fade-in" data-testid="profile-appearance-view">
        <div className="flex items-center gap-3">
          <BackButton
            onClick={() => setSubView('main')}
            ariaLabel="Voltar para Perfil"
            testId="profile-appearance-back"
          />
          <div>
            <h2 className="text-2xl font-bold text-text-primary tracking-tight">Aparência</h2>
            <p className="text-sm font-medium text-text-muted">Tema, efeito vidro e unidades de medida</p>
          </div>
        </div>

        <section className="p-4 rounded-xl bg-surface glass-surface border border-border space-y-4">
          <h3 className="text-base font-bold text-text-primary">Tema</h3>
          <div className="grid grid-cols-3 gap-2">
            {THEME_OPTIONS.map(({ id, label, Icon }) => {
              const selected = themeMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onUpdateSettings({ themeMode: id })}
                  aria-pressed={selected}
                  className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                    selected
                      ? 'bg-brand-tint border-brand text-brand dark:text-text-primary'
                      : 'bg-bg-app border-border text-text-secondary'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-border space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-base font-semibold text-text-primary">
                  Efeito vidro em cartões e barras
                </p>
                <p className="text-xs font-medium text-text-muted">
                  Superfícies translúcidas com desfoque suave
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={glassEnabled}
                aria-label="Efeito vidro em cartões e barras"
                data-testid="glass-effect-toggle"
                onClick={() => onUpdateSettings({ glassEnabled: !glassEnabled })}
                className="min-w-[64px] min-h-[48px] flex items-center justify-center rounded-xl transition-colors"
              >
                <span
                  className={`w-[52px] h-8 rounded-full p-1 flex items-center transition-colors ${
                    glassEnabled ? 'bg-brand justify-end' : 'bg-text-muted justify-start'
                  }`}
                >
                  <span className="w-6 h-6 rounded-full bg-surface shadow-sm" />
                </span>
              </button>
            </div>

            {glassEnabled && (
              <div
                className="pt-2 space-y-2.5"
                data-testid="glass-opacity-control"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-baseline gap-2">
                    <label
                      htmlFor="glass-opacity-slider"
                      className="text-sm font-semibold text-text-primary"
                    >
                      Translucidez
                    </label>
                    <span
                      className="text-sm font-bold text-brand dark:text-text-primary tabular-nums"
                      data-testid="glass-opacity-value"
                    >
                      {currentGlassOpacity}%
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid="glass-opacity-reset"
                    disabled={!isCustomGlassOpacity}
                    onClick={() => onUpdateSettings({ glassOpacity: null })}
                    className="min-h-[44px] px-3 rounded-xl bg-bg-app border border-border text-xs font-semibold text-text-primary hover:bg-brand-tint/40 disabled:opacity-50 transition-colors"
                  >
                    Padrão do tema
                  </button>
                </div>

                <input
                  id="glass-opacity-slider"
                  data-testid="glass-opacity-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={currentGlassOpacity}
                  aria-label="Translucidez do efeito vidro"
                  onChange={(e) => onUpdateSettings({ glassOpacity: Number(e.target.value) })}
                  className="w-full min-h-[44px] accent-brand cursor-pointer"
                />

                <p className="text-xs font-medium text-text-muted">
                  Padrão do tema atual: {defaultGlassOpacity}% (Claro: {getDefaultGlassOpacity('light')}% · Escuro: {getDefaultGlassOpacity('dark')}%)
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="p-4 rounded-xl bg-surface glass-surface border border-border space-y-4">
          <h3 className="text-base font-bold text-text-primary">Unidade de peso</h3>
          <div className="grid grid-cols-3 gap-2">
            {WEIGHT_UNIT_OPTIONS.map((opt) => {
              const selected = weightUnit === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ weightUnit: opt.id })}
                  aria-pressed={selected}
                  className={`min-h-[48px] px-3 py-2 rounded-xl border text-center transition-colors ${
                    selected
                      ? 'bg-brand-tint border-brand text-brand dark:text-text-primary'
                      : 'bg-bg-app border-border text-text-secondary'
                  }`}
                >
                  <div className="text-sm font-bold">{opt.label}</div>
                  <div className="text-xs font-medium">{opt.desc}</div>
                </button>
              );
            })}
          </div>

          <h3 className="text-base font-bold text-text-primary pt-2">Unidade de altura</h3>
          <div className="grid grid-cols-2 gap-2">
            {HEIGHT_UNIT_OPTIONS.map((opt) => {
              const selected = heightUnit === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ heightUnit: opt.id })}
                  aria-pressed={selected}
                  className={`min-h-[48px] px-3 py-2 rounded-xl border text-center transition-colors ${
                    selected
                      ? 'bg-brand-tint border-brand text-brand dark:text-text-primary'
                      : 'bg-bg-app border-border text-text-secondary'
                  }`}
                >
                  <div className="text-sm font-bold">{opt.label}</div>
                  <div className="text-xs font-medium">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </section>

        <section
          className="p-4 rounded-xl bg-surface glass-surface border border-border space-y-3"
          data-testid="default-chart-period-selector"
        >
          <div>
            <h3 className="text-base font-bold text-text-primary">Período padrão dos gráficos</h3>
            <p className="text-xs font-medium text-text-muted mt-0.5">
              Usado por padrão na tela inicial, no histórico e ao abrir o gráfico completo
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CHART_PERIOD_OPTIONS.map((opt) => {
              const selected = defaultChartPeriod === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ defaultChartPeriod: opt.id })}
                  aria-pressed={selected}
                  data-testid={`chart-period-option-${opt.id}`}
                  className={`min-h-[48px] px-3 py-2 rounded-xl border text-center transition-colors ${
                    selected
                      ? 'bg-brand-tint border-brand text-brand dark:text-text-primary'
                      : 'bg-bg-app border-border text-text-secondary'
                  }`}
                >
                  <div className="text-sm font-bold">{opt.label}</div>
                  <div className="text-xs font-medium">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  if (subView === 'about') {
    return (
      <div className="space-y-6 animate-fade-in" data-testid="profile-about-view">
        <div className="flex items-center gap-3">
          <BackButton
            onClick={() => setSubView('main')}
            ariaLabel="Voltar para Perfil"
            testId="profile-about-back"
          />
          <div>
            <h2 className="text-2xl font-bold text-text-primary tracking-tight">Sobre e privacidade</h2>
            <p className="text-sm font-medium text-text-muted">Versão e atualizações</p>
          </div>
        </div>

        <section className="p-4 rounded-xl bg-surface border border-border space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-brand-tint text-brand dark:text-text-primary flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-text-primary">Privacidade & Código Aberto</h3>
              <p className="text-xs font-medium text-text-muted">
                Dados armazenados localmente no dispositivo
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-border space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-text-secondary font-medium">Versão web</span>
              <span className="font-semibold text-text-primary">{webVersion}</span>
            </div>
            {isNative && nativeVersion && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-text-secondary font-medium flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4" /> App Android
                </span>
                <span className="font-semibold text-text-primary">{nativeVersion}</span>
              </div>
            )}

            {otaResult?.message && (
              <p className="text-xs font-medium text-text-secondary">{otaResult.message}</p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={onCheckUpdates}
                disabled={isCheckingUpdates || !onCheckUpdates}
                className="min-h-[44px] px-4 rounded-xl bg-brand text-on-brand text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isCheckingUpdates ? 'animate-spin' : ''}`} />
                Verificar atualizações
              </button>
              <a
                href={apkDownloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                download
                className="min-h-[44px] px-4 rounded-xl bg-bg-app border border-border text-text-primary text-sm font-semibold inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Baixar APK
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // Tela principal: 09 · Perfil
  const scaleStatusShort =
    status === 'connected' || status === 'measuring'
      ? 'conectada'
      : status === 'scanning' || status === 'connecting'
        ? 'procurando'
        : 'desconectada';

  const scaleSupportText = `${deviceName || 'OKOK'} · ${scaleStatusShort}`;
  const petsSupportText =
    pets.length > 0 ? pets.map((p) => p.name).join(', ') : 'Nenhum pet cadastrado';
  const remindersSupportText = reminders.weighInEnabled
    ? `Pesagem às ${reminders.weighInTime}`
    : 'Desativado';
  const sheetsSupportText =
    syncStatus?.kind === 'synced'
      ? 'Sincronizado'
      : syncStatus?.kind === 'pending'
        ? `${syncStatus.pendingCount} pendente(s)`
        : syncStatus?.kind === 'error'
          ? 'Erro na sincronização'
          : 'Configurar sincronização';
  const themeLabel =
    themeMode === 'light'
      ? 'Claro'
      : themeMode === 'dark'
        ? 'Escuro'
        : 'Automático (sistema)';
  const themeSupportText = glassEnabled ? `${themeLabel} · Vidro` : themeLabel;

  const profileSummaryParts = [
    formatHeight(user.heightCm, heightUnit),
    ageYears !== null ? `${ageYears} anos` : null,
    user.targetWeightKg ? `meta ${formatWeightPtBr(user.targetWeightKg, weightUnit)}` : null
  ].filter(Boolean);

  const settingsRows: Array<{
    id: string;
    title: string;
    subtitle: string;
    Icon: LucideIcon;
    onClick: () => void;
    testId: string;
  }> = [
    {
      id: 'scale',
      title: 'Balança',
      subtitle: scaleSupportText,
      Icon: Scale,
      onClick: () => setSubView('scale'),
      testId: 'profile-row-scale'
    },
    {
      id: 'pets',
      title: 'Pets',
      subtitle: petsSupportText,
      Icon: PawPrint,
      onClick: () => {
        if (onOpenPets) {
          onOpenPets();
        } else {
          setSubView('pets');
        }
      },
      testId: 'profile-row-pets'
    },
    {
      id: 'reminders',
      title: 'Lembretes e metas',
      subtitle: remindersSupportText,
      Icon: Bell,
      onClick: () => setSubView('reminders'),
      testId: 'profile-row-reminders'
    },
    {
      id: 'import-export',
      title: 'Importar e exportar',
      subtitle: 'CSV, OKOK',
      Icon: FileSpreadsheet,
      onClick: () => {
        if (onOpenImportExport) onOpenImportExport();
      },
      testId: 'profile-row-import-export'
    },
    {
      id: 'sheets',
      title: 'Google Sheets',
      subtitle: sheetsSupportText,
      Icon: Cloud,
      onClick: () => {
        if (onOpenSheetsSync) onOpenSheetsSync();
      },
      testId: 'profile-row-sheets'
    },
    {
      id: 'appearance',
      title: 'Aparência',
      subtitle: themeSupportText,
      Icon: Check,
      onClick: () => setSubView('appearance'),
      testId: 'profile-row-appearance'
    },
    {
      id: 'bioimpedance-guide',
      title: 'Como funciona a bioimpedância',
      subtitle: 'Fórmulas e calculadora',
      Icon: Activity,
      onClick: () => {
        if (onOpenBioimpedanceGuide) onOpenBioimpedanceGuide();
      },
      testId: 'profile-row-bioimpedance-guide'
    },
    {
      id: 'about',
      title: 'Sobre e privacidade',
      subtitle: `Versão ${webVersion}`,
      Icon: Info,
      onClick: () => setSubView('about'),
      testId: 'profile-row-about'
    }
  ];

  return (
    <div className="space-y-6 animate-fade-in" data-testid="profile-settings-view">
      {/* Título da tela */}
      <h2 className="text-2xl font-bold text-text-primary tracking-tight">Perfil</h2>

      {/* Cabeçalho do usuário */}
      <section className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <UserAvatar user={user} size="lg" />
          <div className="min-w-0">
            <h3 className="text-xl font-bold text-text-primary truncate">{user.name}</h3>
            <p className="text-sm font-medium text-text-muted leading-snug">
              {profileSummaryParts.join(' · ')}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSubView('switcher')}
          data-testid="profile-switch-button"
          className="min-w-[96px] min-h-[44px] px-4 rounded-xl bg-surface border border-border text-sm font-semibold text-text-primary hover:bg-bg-app transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          Trocar
        </button>
      </section>

      {/* Lista de configurações (linhas >= 72px, divisor 1px, sem card externo) */}
      <nav aria-label="Configurações do perfil" className="divide-y divide-border border-b border-border">
        {settingsRows.map(({ id, title, subtitle, Icon, onClick, testId }) => (
          <button
            key={id}
            type="button"
            onClick={onClick}
            data-testid={testId}
            className="w-full min-h-[72px] py-3 flex items-center gap-3.5 text-left hover:bg-surface/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:rounded-lg"
          >
            <div className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-brand-tint text-brand dark:text-text-primary flex items-center justify-center shrink-0">
              <Icon className="w-5 h-5" strokeWidth={2} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold text-text-primary truncate">{title}</p>
              <p className="text-sm font-medium text-text-muted truncate">{subtitle}</p>
            </div>
            <ChevronRight className="w-5 h-5 text-text-muted shrink-0" strokeWidth={2} />
          </button>
        ))}

        {!isNative && (
          <a
            href={apkDownloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            download
            data-testid="profile-row-download-apk"
            className="w-full min-h-[72px] py-3 flex items-center gap-3.5 text-left hover:bg-surface/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:rounded-lg"
          >
            <div className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-brand-tint text-brand dark:text-text-primary flex items-center justify-center shrink-0">
              <Download className="w-5 h-5" strokeWidth={2} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold text-text-primary truncate">
                Baixar app Android (APK)
              </p>
              <p className="text-sm font-medium text-text-muted truncate">
                Download direto da última versão
              </p>
            </div>
            <ExternalLink className="w-4 h-4 text-text-muted shrink-0" strokeWidth={2} />
          </a>
        )}
      </nav>
    </div>
  );
};
