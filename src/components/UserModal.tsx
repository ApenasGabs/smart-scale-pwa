import React, { useEffect, useState } from 'react';
import { UserProfile, Gender, ActivityLevel, WeightUnit, HeightUnit } from '../types';
import { StorageService } from '../services/storage';
import {
  convertFeetInchesToCm,
  convertHeightCmToFeetInches,
  convertWeightFromKg,
  convertWeightToKg
} from '../services/units';
import {
  AVATAR_COLOR_OPTIONS,
  AVATAR_EMOJI_OPTIONS,
  UserAvatar
} from './UserAvatar';
import { X, Check, Ruler, Target, Plus, Trash2, Users } from 'lucide-react';

interface UserModalProps {
  user: UserProfile;
  isOpen: boolean;
  initialCreateNew?: boolean;
  weightUnit?: WeightUnit;
  heightUnit?: HeightUnit;
  onClose: () => void;
  onSelectUser: (user: UserProfile) => void;
  onSave: (updated: UserProfile) => void;
  onUsersChanged?: () => void;
}

export const UserModal: React.FC<UserModalProps> = ({
  user,
  isOpen,
  initialCreateNew = false,
  weightUnit = 'kg',
  heightUnit = 'cm',
  onClose,
  onSelectUser,
  onSave,
  onUsersChanged
}) => {
  const [users, setUsers] = useState<UserProfile[]>(StorageService.getUsers());
  const [isCreatingNew, setIsCreatingNew] = useState(initialCreateNew);

  const [name, setName] = useState(user.name);
  const [gender, setGender] = useState<Gender>(user.gender);
  const [heightCm, setHeightCm] = useState(user.heightCm);
  const [heightFeet, setHeightFeet] = useState(() => convertHeightCmToFeetInches(user.heightCm).feet);
  const [heightInches, setHeightInches] = useState(() => convertHeightCmToFeetInches(user.heightCm).inches);
  const [birthDate, setBirthDate] = useState(user.birthDate);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(user.activityLevel);
  const [targetWeightInput, setTargetWeightInput] = useState(() =>
    Number(convertWeightFromKg(user.targetWeightKg || 70, weightUnit).toFixed(1))
  );
  const [avatarColor, setAvatarColor] = useState(user.avatarColor || 'teal');
  const [avatarEmoji, setAvatarEmoji] = useState(user.avatarEmoji || '');

  const syncFormFromUser = (target: UserProfile) => {
    setName(target.name);
    setGender(target.gender);
    setHeightCm(target.heightCm);
    const ftIn = convertHeightCmToFeetInches(target.heightCm);
    setHeightFeet(ftIn.feet);
    setHeightInches(ftIn.inches);
    setBirthDate(target.birthDate);
    setActivityLevel(target.activityLevel);
    setTargetWeightInput(
      Number(convertWeightFromKg(target.targetWeightKg || 70, weightUnit).toFixed(1))
    );
    setAvatarColor(target.avatarColor || 'teal');
    setAvatarEmoji(target.avatarEmoji || '');
  };

  useEffect(() => {
    if (!isOpen) return;
    setUsers(StorageService.getUsers());
    if (initialCreateNew) {
      handleStartCreateNew();
    } else {
      setIsCreatingNew(false);
      syncFormFromUser(user);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialCreateNew, user.id, weightUnit, heightUnit]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSwitchUser = (selected: UserProfile) => {
    StorageService.setActiveUserId(selected.id);
    onSelectUser(selected);
    syncFormFromUser(selected);
    setIsCreatingNew(false);
  };

  const handleStartCreateNew = () => {
    setName('Novo Familiar');
    setGender('male');
    setHeightCm(170);
    const ftIn = convertHeightCmToFeetInches(170);
    setHeightFeet(ftIn.feet);
    setHeightInches(ftIn.inches);
    setBirthDate('1998-01-01');
    setActivityLevel('moderate');
    setTargetWeightInput(Number(convertWeightFromKg(68, weightUnit).toFixed(1)));
    setAvatarColor('indigo');
    setAvatarEmoji('');
    setIsCreatingNew(true);
  };

  const handleDeleteUser = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (users.length <= 1) return;
    const remaining = StorageService.deleteUser(id);
    setUsers(remaining);
    if (user.id === id && remaining.length > 0) {
      handleSwitchUser(remaining[0]);
    }
    onUsersChanged?.();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedHeightCm =
      heightUnit === 'ft'
        ? convertFeetInchesToCm(Number(heightFeet), Number(heightInches))
        : Number(heightCm);
    const resolvedTargetKg = Number(
      convertWeightToKg(Number(targetWeightInput), weightUnit).toFixed(1)
    );

    const updated: UserProfile = {
      id: isCreatingNew ? `user-${Date.now()}` : user.id,
      name: name.trim() || 'Meu Perfil',
      gender,
      heightCm: Math.max(50, Math.min(250, resolvedHeightCm || 175)),
      birthDate,
      activityLevel,
      targetWeightKg: resolvedTargetKg > 0 ? resolvedTargetKg : undefined,
      avatarColor,
      avatarEmoji: avatarEmoji || undefined,
      createdAt: isCreatingNew ? new Date().toISOString() : user.createdAt
    };

    if (isCreatingNew) {
      StorageService.setActiveUserId(updated.id);
    }
    onSave(updated);
    setUsers(StorageService.getUsers());
    setIsCreatingNew(false);
    onUsersChanged?.();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gerenciar Perfis"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-scrim/50 dark:bg-scrim/65 animate-fade-in"
      data-testid="user-modal-backdrop"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg bg-surface glass-surface border border-border rounded-3xl shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden"
        data-testid="user-modal-dialog"
      >
        <div className="shrink-0 flex items-center justify-between px-5 pt-4 pb-3 border-b border-border">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-brand-tint text-brand rounded-xl shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-text-primary">Gerenciar Perfis</h2>
              <p className="text-xs text-text-muted leading-snug">
                Alterne entre familiares ou edite biometrias
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de perfis"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-text-muted hover:text-text-primary rounded-xl hover:bg-bg-app transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4">
            {/* Lista de Perfis */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Perfis Cadastrados ({users.length})
                </span>
                <button
                  type="button"
                  onClick={handleStartCreateNew}
                  className="inline-flex items-center gap-1 min-h-[44px] min-w-[44px] px-2.5 text-xs text-brand dark:text-text-primary hover:opacity-80 font-semibold rounded-xl hover:bg-bg-app transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" /> Novo Familiar
                </button>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
                {users.map((u) => (
                  <div
                    key={u.id}
                    onClick={() => handleSwitchUser(u)}
                    className={`cursor-pointer px-3 py-2 rounded-2xl border text-xs font-medium flex items-center gap-2 shrink-0 transition-all ${
                      u.id === user.id && !isCreatingNew
                        ? 'bg-brand-tint border-brand text-brand dark:text-text-primary shadow-sm'
                        : 'bg-bg-app border-border text-text-secondary hover:border-text-muted'
                    }`}
                  >
                    <UserAvatar user={u} size="sm" />
                    <span>{u.name}</span>
                    {users.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => handleDeleteUser(u.id, e)}
                        title="Excluir perfil"
                        aria-label={`Excluir perfil ${u.name}`}
                        className="min-w-[44px] min-h-[44px] -my-2 -mr-2 flex items-center justify-center text-text-muted hover:text-danger rounded-xl"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Formulário de Edição */}
            <div className="pt-3 border-t border-border space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                  {isCreatingNew ? 'Cadastrar Novo Familiar' : `Editar Biometria de ${user.name}`}
                </h3>
                <UserAvatar user={{ name, avatarColor, avatarEmoji }} size="sm" />
              </div>

              {/* Avatar Color & Emoji */}
              <div className="p-3 rounded-2xl bg-bg-app border border-border space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-semibold text-text-secondary">
                    Cor do Avatar
                  </span>
                  <div className="flex items-center gap-0.5 flex-wrap">
                    {AVATAR_COLOR_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAvatarColor(opt.id)}
                        title={opt.label}
                        aria-label={`Cor ${opt.label}`}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl"
                      >
                        <span
                          className={`w-6 h-6 rounded-full block ${opt.bgClass} transition-transform ${
                            avatarColor === opt.id
                              ? 'ring-2 ring-offset-2 ring-brand ring-offset-surface scale-110'
                              : 'opacity-75 hover:opacity-100'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <span className="text-[11px] font-semibold text-text-secondary shrink-0">
                    Ícone (opcional)
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap" data-testid="avatar-emoji-options">
                    {AVATAR_EMOJI_OPTIONS.map((em) => (
                      <button
                        key={em || 'initials'}
                        type="button"
                        onClick={() => setAvatarEmoji(em)}
                        className={`min-w-[44px] min-h-[44px] px-2.5 py-2 flex items-center justify-center rounded-lg text-xs border transition-colors ${
                          avatarEmoji === em
                            ? 'bg-brand-tint border-brand text-brand dark:text-text-primary font-bold'
                            : 'bg-surface border-border text-text-secondary hover:border-text-muted'
                        }`}
                      >
                        {em || 'Iniciais'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-secondary uppercase mb-1">
                  Nome
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 bg-bg-app border border-border rounded-xl text-text-primary text-sm focus:outline-none focus:border-brand transition-colors"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase mb-1">
                    Sexo Biológico
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as Gender)}
                    className="w-full px-3 py-2.5 bg-bg-app border border-border rounded-xl text-text-primary text-sm focus:outline-none focus:border-brand transition-colors"
                  >
                    <option value="male">Masculino</option>
                    <option value="female">Feminino</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase mb-1">
                    {heightUnit === 'ft' ? 'Altura (ft / in)' : 'Altura (cm)'}
                  </label>
                  {heightUnit === 'ft' ? (
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="number"
                        min="2"
                        max="8"
                        value={heightFeet}
                        onChange={(e) => setHeightFeet(Number(e.target.value))}
                        aria-label="Altura em pés"
                        required
                        className="w-full px-2.5 py-2.5 bg-bg-app border border-border rounded-xl text-text-primary text-sm focus:outline-none focus:border-brand"
                      />
                      <input
                        type="number"
                        min="0"
                        max="11"
                        value={heightInches}
                        onChange={(e) => setHeightInches(Number(e.target.value))}
                        aria-label="Altura em polegadas"
                        required
                        className="w-full px-2.5 py-2.5 bg-bg-app border border-border rounded-xl text-text-primary text-sm focus:outline-none focus:border-brand"
                      />
                    </div>
                  ) : (
                    <div className="relative">
                      <input
                        type="number"
                        min="100"
                        max="250"
                        value={heightCm}
                        onChange={(e) => setHeightCm(Number(e.target.value))}
                        required
                        className="w-full pl-9 pr-3 py-2.5 bg-bg-app border border-border rounded-xl text-text-primary text-sm focus:outline-none focus:border-brand transition-colors"
                      />
                      <Ruler className="w-4 h-4 text-text-muted absolute left-3 top-3" />
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase mb-1">
                    Data de Nascimento
                  </label>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    required
                    className="w-full px-3 py-2.5 bg-bg-app border border-border rounded-xl text-text-primary text-xs sm:text-sm focus:outline-none focus:border-brand transition-colors [color-scheme:light] dark:[color-scheme:dark]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase mb-1">
                    Meta de Peso ({weightUnit})
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.1"
                      value={targetWeightInput}
                      onChange={(e) => setTargetWeightInput(Number(e.target.value))}
                      className="w-full pl-9 pr-3 py-2.5 bg-bg-app border border-border rounded-xl text-text-primary text-sm focus:outline-none focus:border-brand transition-colors"
                    />
                    <Target className="w-4 h-4 text-text-muted absolute left-3 top-3" />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-secondary uppercase mb-1">
                  Nível de Atividade
                </label>
                <select
                  value={activityLevel}
                  onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                  className="w-full px-3 py-2.5 bg-bg-app border border-border rounded-xl text-text-primary text-xs sm:text-sm focus:outline-none focus:border-brand transition-colors"
                >
                  <option value="sedentary">Sedentário (pouco exercício)</option>
                  <option value="moderate">Moderado (2–4x / semana)</option>
                  <option value="active">Ativo (exercício diário)</option>
                  <option value="athlete">Atleta (alta performance)</option>
                </select>
              </div>
            </div>
          </div>

          <div
            className="shrink-0 flex justify-end gap-2 px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] border-t border-border"
            data-testid="user-modal-footer"
          >
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-text-secondary hover:text-text-primary rounded-xl hover:bg-bg-app transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2 bg-brand hover:opacity-90 text-on-brand font-semibold text-sm rounded-xl shadow-sm active:scale-95 transition-all"
            >
              <Check className="w-4 h-4" /> {isCreatingNew ? 'Criar Perfil' : 'Salvar Alterações'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
