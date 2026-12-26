import React from 'react';
import { UserProfile } from '../types';
import { getUserInitials } from '../services/units';

export const AVATAR_COLOR_OPTIONS = [
  { id: 'teal', label: 'Azul', bgClass: 'bg-brand text-on-brand' },
  { id: 'indigo', label: 'Brilhante', bgClass: 'bg-brand-tint dark:bg-brand/45 text-brand dark:text-text-primary border-2 border-brand' },
  { id: 'emerald', label: 'Esmeralda', bgClass: 'bg-success text-on-brand dark:text-bg-app' },
  { id: 'amber', label: 'Âmbar', bgClass: 'bg-warning text-on-brand dark:text-bg-app' },
  { id: 'rose', label: 'Rosa', bgClass: 'bg-danger text-on-brand dark:text-bg-app' },
  { id: 'violet', label: 'Neutro', bgClass: 'bg-border text-text-primary border-2 border-text-muted' }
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
