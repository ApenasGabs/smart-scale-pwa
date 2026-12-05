import React from 'react';
import {
  AppSettings,
  HeightUnit,
  MeasurementRecord,
  ThemeMode,
  UserProfile,
  WeightUnit
} from '../types';
import { calculateDaysManagingWeight, formatHeight, formatWeight } from '../services/units';
import {
  Bell,
  Calendar,
  Droplets,
  Moon,
  Plus,
  Ruler,
  Scale,
  Sun,
  Monitor,
  UserCheck,
  UserCog,
  Users
} from 'lucide-react';

interface ProfileSettingsViewProps {
  user: UserProfile;
  users: UserProfile[];
  records: MeasurementRecord[];
  settings: AppSettings;
  onSelectUser: (user: UserProfile) => void;
  onOpenMyProfile: () => void;
  onOpenNewFamilyMember: () => void;
  onChangeWeightUnit: (unit: WeightUnit) => void;
  onChangeHeightUnit: (unit: HeightUnit) => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onUpdateReminders: (patch: Partial<AppSettings['reminders']>) => void;
}

const AVATAR_COLORS: Record<string, string> = {
  brand: 'bg-brand-500 text-slate-950',
  sky: 'bg-sky-500 text-slate-950',
  violet: 'bg-violet-500 text-white',
  amber: 'bg-amber-500 text-slate-950',
  rose: 'bg-rose-500 text-white',
  slate: 'bg-slate-600 text-white'
};

function getGreeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export const ProfileSettingsView: React.FC<ProfileSettingsViewProps> = ({
  user,
  users,
  records,
  settings,
  onSelectUser,
  onOpenMyProfile,
  onOpenNewFamilyMember,
  onChangeWeightUnit,
  onChangeHeightUnit,
  onChangeTheme,
  onUpdateReminders
}) => {
  const daysManaging = calculateDaysManagingWeight(user, records);
  const avatarClass = AVATAR_COLORS[user.avatarColor || 'brand'] || AVATAR_COLORS.brand;
  const greeting = getGreeting();

  return (
    <div className="space-y-5 animate-fade-in" data-testid="profile-settings-view">
      {/* Saudação + Avatar + Contador de Dias */}
      <section className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center font-extrabold text-xl shrink-0 shadow-sm ${avatarClass}`}
              data-testid="profile-avatar"
            >
              {user.avatarEmoji || user.name.trim().charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {greeting},
              </p>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white truncate">
                {user.name}
              </h2>
              <div className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-500/10 text-brand-700 dark:text-brand-300 border border-brand-500/20 text-xs font-semibold">
                <Calendar className="w-3.5 h-3.5" />
                <span data-testid="days-managing-counter">
                  {daysManaging} {daysManaging === 1 ? 'dia' : 'dias'} gerenciando o peso
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenMyProfile}
            className="shrink-0 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-colors"
          >
            Editar
          </button>
        </div>

        <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2.5 text-xs">
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
            <span className="text-slate-500 dark:text-slate-400 block">Altura</span>
            <span className="font-bold text-slate-900 dark:text-white">
              {formatHeight(user.heightCm, settings.heightUnit)}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
            <span className="text-slate-500 dark:text-slate-400 block">Meta de peso</span>
            <span className="font-bold text-slate-900 dark:text-white">
              {user.targetWeightKg ? formatWeight(user.targetWeightKg, settings.weightUnit) : '--'}
            </span>
          </div>
        </div>
      </section>

      {/* Atalhos: Meu Perfil e Membro da Família */}
      <section className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onOpenMyProfile}
          data-testid="shortcut-my-profile"
          className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-brand-500/50 text-left transition-colors shadow-sm"
        >
          <div className="w-9 h-9 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400 flex items-center justify-center mb-2.5">
            <UserCog className="w-5 h-5" />
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-white">Meu perfil</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Dados biométricos e meta
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenNewFamilyMember}
          data-testid="shortcut-family-member"
          className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-brand-500/50 text-left transition-colors shadow-sm"
        >
          <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-2.5">
            <Users className="w-5 h-5" />
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-white">Membro da família</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Adicionar ou gerenciar ({users.length})
          </div>
        </button>
      </section>

      {/* Troca rápida de familiar */}
      <section className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Perfis familiares
          </h3>
          <button
            type="button"
            onClick={onOpenNewFamilyMember}
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
          >
            <Plus className="w-3.5 h-3.5" /> Novo
          </button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {users.map((member) => {
            const isActive = member.id === user.id;
            const memberAvatar = AVATAR_COLORS[member.avatarColor || 'brand'] || AVATAR_COLORS.brand;
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => onSelectUser(member)}
                data-testid={`family-member-chip-${member.id}`}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 shrink-0 transition-all ${
                  isActive
                    ? 'bg-brand-500/15 border-brand-500 text-brand-700 dark:text-brand-300'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${memberAvatar}`}>
                  {member.avatarEmoji || member.name.charAt(0).toUpperCase()}
                </span>
                <span>{member.name}</span>
                {isActive && <UserCheck className="w-3.5 h-3.5 text-brand-500" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* Unidades */}
      <section className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Unidades de Medida
        </h3>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
              <Scale className="w-4 h-4 text-brand-500" /> Unidade de Peso
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Armazenado em kg
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['kg', 'lb', 'st'] as WeightUnit[]).map((unit) => (
              <button
                key={unit}
                type="button"
                data-testid={`weight-unit-${unit}`}
                onClick={() => onChangeWeightUnit(unit)}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors ${
                  settings.weightUnit === unit
                    ? 'bg-brand-500 text-slate-950 border-brand-500'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                {unit === 'kg' ? 'Quilos (kg)' : unit === 'lb' ? 'Libras (lb)' : 'Stones (st)'}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
              <Ruler className="w-4 h-4 text-brand-500" /> Unidade de Altura
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(['cm', 'ft'] as HeightUnit[]).map((unit) => (
              <button
                key={unit}
                type="button"
                data-testid={`height-unit-${unit}`}
                onClick={() => onChangeHeightUnit(unit)}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors ${
                  settings.heightUnit === unit
                    ? 'bg-brand-500 text-slate-950 border-brand-500'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                {unit === 'cm' ? 'Centímetros (cm)' : 'Pés / Polegadas (ft)'}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Estilo de Tema */}
      <section className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Estilo de Tema
        </h3>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'light', label: 'Claro', icon: Sun },
              { id: 'dark', label: 'Escuro', icon: Moon },
              { id: 'system', label: 'Sistema', icon: Monitor }
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              data-testid={`theme-option-${id}`}
              onClick={() => onChangeTheme(id)}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-colors ${
                settings.theme === id
                  ? 'bg-brand-500 text-slate-950 border-brand-500'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Preferências de Lembrete (Base para Fase 5) */}
      <section className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Lembrete de notificação
          </h3>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">Salvo localmente</span>
        </div>

        <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Pesagem diária
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Horário preferido
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="time"
              aria-label="Horário do lembrete de pesagem"
              value={settings.reminders.weighingTime}
              onChange={(e) => onUpdateReminders({ weighingTime: e.target.value })}
              className="px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />
            <button
              type="button"
              role="switch"
              aria-checked={settings.reminders.weighingEnabled}
              aria-label="Ativar lembrete de pesagem"
              data-testid="reminder-weighing-toggle"
              onClick={() =>
                onUpdateReminders({ weighingEnabled: !settings.reminders.weighingEnabled })
              }
              className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                settings.reminders.weighingEnabled
                  ? 'bg-brand-500'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  settings.reminders.weighingEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <Droplets className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Hidratação
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Horário do lembrete
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="time"
              aria-label="Horário do lembrete de hidratação"
              value={settings.reminders.hydrationTime}
              onChange={(e) => onUpdateReminders({ hydrationTime: e.target.value })}
              className="px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />
            <button
              type="button"
              role="switch"
              aria-checked={settings.reminders.hydrationEnabled}
              aria-label="Ativar lembrete de hidratação"
              data-testid="reminder-hydration-toggle"
              onClick={() =>
                onUpdateReminders({ hydrationEnabled: !settings.reminders.hydrationEnabled })
              }
              className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                settings.reminders.hydrationEnabled
                  ? 'bg-brand-500'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  settings.reminders.hydrationEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
