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
import { X, Check, Calendar, Ruler, Target, Plus, Trash2, Users } from 'lucide-react';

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-brand-500/10 text-brand-600 dark:text-brand-400 rounded-xl">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Gerenciar Perfis</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Alterne entre familiares ou edite biometrias
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de perfis"
            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Lista de Perfis */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Perfis Cadastrados ({users.length})
            </span>
            <button
              type="button"
              onClick={handleStartCreateNew}
              className="inline-flex items-center gap-1 text-xs text-brand-600 dark:text-brand-400 hover:text-brand-500 font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Novo Familiar
            </button>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
            {users.map((u) => (
              <div
                key={u.id}
                onClick={() => handleSwitchUser(u)}
                className={`cursor-pointer px-3 py-2 rounded-2xl border text-xs font-medium flex items-center gap-2 shrink-0 transition-all ${
                  u.id === user.id && !isCreatingNew
                    ? 'bg-brand-500/15 border-brand-500 text-brand-700 dark:text-brand-300 shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <UserAvatar user={u} size="sm" />
                <span>{u.name}</span>
                {users.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => handleDeleteUser(u.id, e)}
                    title="Excluir perfil"
                    className="text-slate-400 hover:text-rose-500 p-0.5 ml-1"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Formulário de Edição */}
        <form onSubmit={handleSubmit} className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800/80 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              {isCreatingNew ? 'Cadastrar Novo Familiar' : `Editar Biometria de ${user.name}`}
            </h3>
            <UserAvatar user={{ name, avatarColor, avatarEmoji }} size="sm" />
          </div>

          {/* Avatar Color & Emoji */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Cor do Avatar
              </span>
              <div className="flex items-center gap-1.5">
                {AVATAR_COLOR_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAvatarColor(opt.id)}
                    title={opt.label}
                    aria-label={`Cor ${opt.label}`}
                    className={`w-6 h-6 rounded-full ${opt.bgClass} transition-transform ${
                      avatarColor === opt.id
                        ? 'ring-2 ring-offset-2 ring-brand-500 dark:ring-offset-slate-900 scale-110'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Ícone (opcional)
              </span>
              <div className="flex items-center gap-1">
                {AVATAR_EMOJI_OPTIONS.map((em) => (
                  <button
                    key={em || 'initials'}
                    type="button"
                    onClick={() => setAvatarEmoji(em)}
                    className={`px-2 py-1 rounded-lg text-xs border transition-colors ${
                      avatarEmoji === em
                        ? 'bg-brand-500/20 border-brand-500 text-brand-700 dark:text-brand-300 font-bold'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {em || 'Iniciais'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">
              Nome
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-500 transition-colors"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">
                Sexo Biológico
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="w-full px-3 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-500 transition-colors"
              >
                <option value="male">Masculino</option>
                <option value="female">Feminino</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">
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
                    className="w-full px-2.5 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-500"
                  />
                  <input
                    type="number"
                    min="0"
                    max="11"
                    value={heightInches}
                    onChange={(e) => setHeightInches(Number(e.target.value))}
                    aria-label="Altura em polegadas"
                    required
                    className="w-full px-2.5 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-500"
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
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-500 transition-colors"
                  />
                  <Ruler className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">
                Data de Nascimento
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  required
                  className="w-full pl-9 pr-2 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-500 transition-colors"
                />
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">
                Meta de Peso ({weightUnit})
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.1"
                  value={targetWeightInput}
                  onChange={(e) => setTargetWeightInput(Number(e.target.value))}
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-500 transition-colors"
                />
                <Target className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">
              Nível de Atividade
            </label>
            <select
              value={activityLevel}
              onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
              className="w-full px-3 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-500 transition-colors"
            >
              <option value="sedentary">Sedentário (Pouco ou nenhum exercício)</option>
              <option value="moderate">Moderado (Exercício 2 a 4 vezes por semana)</option>
              <option value="active">Ativo (Exercício diário vigoroso)</option>
              <option value="athlete">Atleta de Alta Performance</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-brand-500 hover:bg-brand-600 text-slate-950 font-semibold text-sm rounded-xl shadow-lg shadow-brand-500/20 active:scale-95 transition-all"
            >
              <Check className="w-4 h-4" /> {isCreatingNew ? 'Criar Perfil' : 'Salvar Alterações'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
