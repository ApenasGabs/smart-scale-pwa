import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { UserProfile } from '../../types';
import { UserModal } from '../UserModal';

const mockUser: UserProfile = {
  id: 'u-1',
  name: 'Gabriel',
  gender: 'male',
  heightCm: 186,
  birthDate: '1995-05-10',
  activityLevel: 'moderate',
  targetWeightKg: 75,
  avatarColor: 'teal',
  createdAt: '2026-01-01T00:00:00.000Z'
};

const noop = () => {};

describe('UserModal (Nova UI + Mobile 360x680)', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, val: string) => store.set(key, val),
        removeItem: (key: string) => store.delete(key),
        clear: () => store.clear()
      },
      configurable: true
    });
  });

  it('usa tokens da Nova UI, layout flex-col 90dvh com footer fixo, flex-wrap nos ícones e sem calendário duplicado', () => {
    const html = renderToStaticMarkup(
      <UserModal
        user={mockUser}
        isOpen={true}
        onClose={noop}
        onSelectUser={noop}
        onSave={noop}
      />
    );

    expect(html).toContain('Gerenciar Perfis');
    expect(html).toContain('bg-surface glass-surface');
    expect(html).toContain('bg-scrim/50 dark:bg-scrim/65');
    expect(html).not.toContain('backdrop-blur-sm');
    expect(html).toContain('border-border');
    expect(html).toContain('max-h-[90dvh]');
    expect(html).toContain('flex flex-col');
    expect(html).toContain('data-testid="user-modal-footer"');
    expect(html).toContain('env(safe-area-inset-bottom)');
    expect(html).toContain('Cancelar');
    expect(html).toContain('Salvar Alterações');
    expect(html).toContain('data-testid="avatar-emoji-options"');
    expect(html).toContain('flex-wrap');
    expect(html).toContain('Sedentário (pouco exercício)');
    expect(html).toContain('Moderado (2–4x / semana)');
    expect(html).not.toContain('bg-slate-900');
    expect(html).not.toContain('lucide-calendar');
    expect(html).toContain('min-h-[44px]');
    expect(html).toContain('min-w-[44px]');
    expect(html).not.toContain('text-xs text-text-muted truncate');
    expect(html).not.toContain('opacity-75');
    expect(html).toContain('border-2 border-brand');
    expect(html).toContain('border-2 border-text-muted');
    expect(html).toContain('dark:text-bg-app');
  });
});
