import React, { useEffect, useState } from 'react';
import { UserProfile, Gender, ActivityLevel, WeightUnit, HeightUnit } from '../types';
import { StorageService } from '../services/storage';
import {
  cmToFeetInches,
  convertWeightFromKg,
  convertWeightToKg,
  feetInchesToCm
} from '../services/units';
import { X, Check, Calendar, Ruler, Target, Plus, Trash2, Users } from 'lucide-react';

interface UserModalProps {
  user: UserProfile;
  isOpen: boolean;
  initialMode?: 'edit' | 'create';
  weightUnit?: WeightUnit;
  heightUnit?: HeightUnit;
  onClose: () => void;
  onSelectUser: (user: UserProfile) => void;
  onSave: (updated: UserProfile) => void;
}

const AVATAR_COLOR_OPTIONS = [
  { id: 'brand', className: 'bg-brand-500' },
  { id: 'sky', className: 'bg-sky-500' },
  { id: 'violet', className: 'bg-violet-500' },
  { id: 'amber', className: 'bg-amber-500' },
  { id: 'rose', className: 'bg-rose-500' },
  { id: 'slate', className: 'bg-slate-600' }
];

const AVATAR_EMOJI_OPTIONS = ['', '😊', '💪', '🏃', '🧘', '🌟', '🚴'];

export const UserModal: React.FC<UserModalProps> = ({
  user,
  isOpen,
  initialMode = 'edit',
  weightUnit = 'kg',
  heightUnit = 'cm',
  onClose,
  onSelectUser,
  onSave
}) => {
  const [users, setUsers] = useState<UserProfile[]>(StorageService.getUsers());
  const [isCreatingNew, setIsCreatingNew] = useState(initialMode === 'create');

  const [name, setName] = useState(user.name);
  const [gender, setGender] = useState<Gender>(user.gender);
  const [heightCm, setHeightCm] = useState(user.heightCm);
  const [heightFeet, setHeightFeet] = useState(() => cmToFeetInches(user.heightCm).feet);
  const [heightInches, setHeightInches] = useState(() => cmToFeetInches(user.heightCm).inches);
  const [birthDate, setBirthDate] = useState(user.birthDate);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(user.activityLevel);
  const [targetWeightDisplay, setTargetWeightDisplay] = useState(() =>
    Number(convertWeightFromKg(user.targetWeightKg || 70, weightUnit).toFixed(1))
  );
  const [avatarColor, setAvatarColor] = useState(user.avatarColor || 'brand');
  const [avatarEmoji, setAvatarEmoji] = useState(user.avatarEmoji || '');

  const syncFormFromUser = (target: UserProfile) => {
    setName(target.name);
    setGender(target.gender);
    setHeightCm(target.heightCm);
    const ft = cmToFeetInches(target.heightCm);
    setHeightFeet(ft.feet);
    setHeightInches(ft.inches);
    setBirthDate(target.birthDate);
    setActivityLevel(target.activityLevel);
    setTargetWeightDisplay(
      Number(convertWeightFromKg(target.targetWeightKg || 70, weightUnit).toFixed(1))
    );
    setAvatarColor(target.avatarColor || 'brand');
    setAvatarEmoji(target.avatarEmoji || '');
  };

  useEffect(() => {
    if (!isOpen) return;
    setUsers(StorageService.getUsers());
    if (initialMode === 'create') {
      handleStartCreateNew();
    } else {
      setIsCreatingNew(false);
      syncFormFromUser(user);
    }
  }, [isOpen, initialMode, user, weightUnit, heightUnit]);

  if (!isOpen) return null;

  const handleSwitchUser = (selected: UserProfile) => {
    StorageService.setActiveUserId(selected.id);
    onSelectUser(selected);
    syncFormFromUser(selected);
    setIsCreatingNew(false);
  };

  function handleStartCreateNew() {
    setName('Novo Familiar');
    setGender('male');
    setHeightCm(170);
    const ft = cmToFeetInches(170);
    setHeightFeet(ft.feet);
    setHeightInches(ft.inches);
    setBirthDate('1998-01-01');
    setActivityLevel('moderate');
    setTargetWeightDisplay(Number(convertWeightFromKg(68, weightUnit).toFixed(1)));
    setAvatarColor('sky');
    setAvatarEmoji('');
    setIsCreatingNew(true);
  }

  const handleDeleteUser = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (users.length <= 1) return;
    const remaining = users.filter((u) => u.id !== id);
    StorageService.saveUsers(remaining);
    setUsers(remaining);
    if (user.id === id) {
      handleSwitchUser(remaining[0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalHeightCm =
      heightUnit === 'ft' ? feetInchesToCm(heightFeet, heightInches) : Number(heightCm);
    const finalTargetWeightKg = Number(
      convertWeightToKg(Number(targetWeightDisplay), weightUnit).toFixed(2)
    );

    const updated: UserProfile = {
      id: isCreatingNew ? `user-${Date.now()}` : user.id,
      name: name.trim() || 'Meu Perfil',
      gender,
      heightCm: Math.max(100, Math.min(250, finalHeightCm)),
      birthDate,
      activityLevel,
      targetWeightKg: finalTargetWeightKg > 0 ? finalTargetWeightKg : undefined,
      avatarColor,
      avatarEmoji: avatarEmoji || undefined,
      createdAt: isCreatingNew ? new Date().toISOString() : user.createdAt
    };

    onSave(updated);
    setUsers(StorageService.getUsers());
    setIsCreatingNew(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-brand-500/10 text-brand-600 dark:text-brand-400 rounded-xl">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Gerenciar Perfis
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Alterne entre familiares ou edite biometrias
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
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
              <Plus className="w-3.5 h-3.5" /> Novo Perfil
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
                    : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center font-bold text-[10px]">
                  {u.avatarEmoji || u.name.charAt(0).toUpperCase()}
                </div>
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
        <form
          onSubmit={handleSubmit}
          className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800/80 space-y-3.5"
        >
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            {isCreatingNew ? 'Cadastrar Novo Perfil' : `Editar Biometria de ${user.name}`}
          </h3>

          {/* Avatar */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
            <div className="flex items-center gap-1.5">
              {AVATAR_COLOR_OPTIONS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-label={`Cor ${c.id}`}
                  onClick={() => setAvatarColor(c.id)}
                  className={`w-6 h-6 rounded-full ${c.className} ${
                    avatarColor === c.id ? 'ring-2 ring-offset-2 ring-brand-500' : 'opacity-70 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center gap-1">
              {AVATAR_EMOJI_OPTIONS.map((em) => (
                <button
                  key={em || 'initials'}
                  type="button"
                  onClick={() => setAvatarEmoji(em)}
                  className={`px-2 py-1 rounded-lg text-xs border ${
                    avatarEmoji === em
                      ? 'border-brand-500 bg-brand-500/15 font-bold text-slate-900 dark:text-white'
                      : 'border-transparent hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {em || 'Ab'}
                </button>
              ))}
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
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-500 transition-colors"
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
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-500 transition-colors"
              >
                <option value="male">Masculino</option>
                <option value="female">Feminino</option>
              </select>
            </div>

            {heightUnit === 'ft' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Altura (ft / in)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="3"
                    max="8"
                    value={heightFeet}
                    onChange={(e) => setHeightFeet(Number(e.target.value))}
                    aria-label="Pés"
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-500"
                  />
                  <input
                    type="number"
                    min="0"
                    max="11"
                    value={heightInches}
                    onChange={(e) => setHeightInches(Number(e.target.value))}
                    aria-label="Polegadas"
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Altura (cm)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="100"
                    max="250"
                    value={heightCm}
                    onChange={(e) => setHeightCm(Number(e.target.value))}
                    required
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-500 transition-colors"
                  />
                  <Ruler className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>
              </div>
            )}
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
                  className="w-full pl-9 pr-2 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-500 transition-colors"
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
                  value={targetWeightDisplay}
                  onChange={(e) => setTargetWeightDisplay(Number(e.target.value))}
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-500 transition-colors"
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
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-500 transition-colors"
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
              className="px-4 py-2 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl transition-colors"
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
