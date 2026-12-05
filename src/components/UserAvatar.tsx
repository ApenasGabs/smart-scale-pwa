import React from 'react';
import { UserProfile } from '../types';
import { getUserInitials } from '../services/units';

export const AVATAR_COLOR_OPTIONS = [
  { id: 'teal', label: 'Turquesa', bgClass: 'bg-brand-500 text-slate-950' },
  { id: 'indigo', label: 'Índigo', bgClass: 'bg-indigo-500 text-white' },
  { id: 'emerald', label: 'Esmeralda', bgClass: 'bg-emerald-500 text-slate-950' },
  { id: 'amber', label: 'Âmbar', bgClass: 'bg-amber-400 text-slate-950' },
  { id: 'rose', label: 'Rosa', bgClass: 'bg-rose-500 text-white' },
  { id: 'violet', label: 'Violeta', bgClass: 'bg-violet-500 text-white' }
] as const;

export const AVATAR_EMOJI_OPTIONS = ['', '🏃', '💪', '🧘', '🚴', '🏋️', '🌿', '⭐'] as const;

export const getAvatarBgClass = (colorId?: string): string => {
  const found = AVATAR_COLOR_OPTIONS.find((opt) => opt.id === colorId);
  return found ? found.bgClass : AVATAR_COLOR_OPTIONS[0].bgClass;
};

interface UserAvatarProps {
  user: Pick<UserProfile, 'name' | 'avatarColor' | 'avatarEmoji'>;
  size?: 'sm' | 'md' | 'lg';
}

export const UserAvatar: React.FC<UserAvatarProps> = ({ user, size = 'md' }) => {
  const sizeClass =
    size === 'sm'
      ? 'w-7 h-7 text-xs'
      : size === 'lg'
        ? 'w-14 h-14 text-xl'
        : 'w-10 h-10 text-sm';

  const bgClass = getAvatarBgClass(user.avatarColor);
  const content = user.avatarEmoji?.trim() ? user.avatarEmoji.trim() : getUserInitials(user.name);

  return (
    <div
      className={`${sizeClass} ${bgClass} rounded-full flex items-center justify-center font-extrabold shrink-0 shadow-sm select-none`}
      aria-hidden="true"
    >
      {content}
    </div>
  );
};
