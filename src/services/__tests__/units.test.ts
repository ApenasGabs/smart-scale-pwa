import { describe, it, expect, beforeEach } from 'vitest';
import {
  convertFeetInchesToCm,
  convertHeightCmToFeetInches,
  convertWeightFromKg,
  convertWeightToKg,
  formatHeight,
  formatWeight,
  getDaysManagingWeight,
  getGreetingForHour,
  getUserInitials,
  kgToStonesAndPounds
} from '../units';
import { resolveEffectiveTheme } from '../theme';
import { StorageService } from '../storage';
import { MeasurementRecord, UserProfile } from '../../types';
import { calculateMetrics } from '../bioimpedance';

const createMockStorage = () => {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, val);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    }
  };
};

describe('units & theme & profile services', () => {
  beforeEach(() => {
    (globalThis as unknown as { localStorage: ReturnType<typeof createMockStorage> }).localStorage =
      createMockStorage();
  });

  it('converte peso entre kg, lb e st com round-trip preciso', () => {
    expect(convertWeightFromKg(70, 'kg')).toBe(70);
    expect(convertWeightFromKg(70, 'lb')).toBeCloseTo(154.3235, 3);
    expect(convertWeightFromKg(70, 'st')).toBeCloseTo(11.0231, 3);

    const backFromLb = convertWeightToKg(convertWeightFromKg(78.4, 'lb'), 'lb');
    const backFromSt = convertWeightToKg(convertWeightFromKg(78.4, 'st'), 'st');
    expect(backFromLb).toBeCloseTo(78.4, 5);
    expect(backFromSt).toBeCloseTo(78.4, 5);

    expect(convertWeightFromKg(Number.NaN, 'lb')).toBe(0);
    expect(kgToStonesAndPounds(70)).toEqual({ stones: 11, pounds: 0.3 });
  });

  it('formata peso com unidades, sinal e modo privacidade', () => {
    expect(formatWeight(75.5, 'kg')).toBe('75.5 kg');
    expect(formatWeight(75.5, 'lb')).toBe('166.4 lb');
    expect(formatWeight(75.5, 'st')).toBe('11.9 st');

    expect(formatWeight(-1.0, 'kg', { signed: true })).toBe('-1.0 kg');
    expect(formatWeight(1.0, 'lb', { signed: true })).toBe('+2.2 lb');
    expect(formatWeight(75.5, 'kg', { privacyMode: true })).toBe('***.** kg');
    expect(formatWeight(75.5, 'lb', { privacyMode: true })).toBe('***.** lb');
    expect(formatWeight(75.5, 'st', { privacyMode: true, includeUnit: false })).toBe('***.**');
  });

  it('converte e formata altura entre cm e ft/in sem gerar 12 polegadas', () => {
    expect(convertHeightCmToFeetInches(175)).toEqual({ feet: 5, inches: 9 });
    expect(formatHeight(175, 'cm')).toBe('175 cm');
    expect(formatHeight(175, 'ft')).toBe(`5'9"`);

    // 182.88 cm -> 72 in -> 6'0" (nunca 5'12")
    expect(convertHeightCmToFeetInches(182.88)).toEqual({ feet: 6, inches: 0 });
    expect(formatHeight(182.88, 'ft')).toBe(`6'0"`);

    expect(convertFeetInchesToCm(5, 9)).toBe(175);
  });

  it('calcula dias gerenciando peso pela data mais antiga entre createdAt e medições', () => {
    const user: UserProfile = {
      id: 'u1',
      name: 'Gabriel Rodrigues',
      gender: 'male',
      heightCm: 175,
      birthDate: '1995-01-01',
      activityLevel: 'moderate',
      createdAt: '2026-12-01T10:00:00.000Z'
    };
    const now = new Date('2026-12-05T10:00:00.000Z');
    expect(getDaysManagingWeight(user, [], now)).toBe(5);

    const olderRecord: MeasurementRecord = {
      id: 'r1',
      userId: 'u1',
      timestamp: '2026-11-26T10:00:00.000Z',
      isStabilized: true,
      metrics: calculateMetrics(75, 500, user)
    };
    expect(getDaysManagingWeight(user, [olderRecord], now)).toBe(10);
    expect(getUserInitials('Gabriel Rodrigues')).toBe('GR');
    expect(getGreetingForHour(9)).toBe('Bom dia');
    expect(getGreetingForHour(15)).toBe('Boa tarde');
    expect(getGreetingForHour(21)).toBe('Boa noite');
  });

  it('resolve tema efetivo para Claro, Escuro e Sistema', () => {
    expect(resolveEffectiveTheme('light', true)).toBe('light');
    expect(resolveEffectiveTheme('dark', false)).toBe('dark');
    expect(resolveEffectiveTheme('system', true)).toBe('dark');
    expect(resolveEffectiveTheme('system', false)).toBe('light');
  });

  it('persiste configurações de unidades, tema e lembretes e migra legado', () => {
    localStorage.setItem('smart_scale_settings', JSON.stringify({ privacyMode: true }));
    const migrated = StorageService.getSettings();
    expect(migrated.privacyMode).toBe(true);
    expect(migrated.weightUnit).toBe('kg');
    expect(migrated.heightUnit).toBe('cm');
    expect(migrated.themeMode).toBe('system');
    expect(migrated.glassEnabled).toBe(false);
    expect(migrated.glassOpacity).toBeNull();
    expect(migrated.reminders.weighInTime).toBe('07:30');

    const saved = StorageService.saveSettings({
      weightUnit: 'lb',
      heightUnit: 'ft',
      themeMode: 'light',
      glassEnabled: true,
      glassOpacity: 45,
      reminders: {
        weighInEnabled: true,
        weighInTime: '08:00',
        hydrationEnabled: true,
        hydrationIntervalHours: 3,
        hydrationStartTime: '09:00',
        hydrationEndTime: '22:00'
      }
    });

    expect(saved.weightUnit).toBe('lb');
    expect(saved.heightUnit).toBe('ft');
    expect(saved.themeMode).toBe('light');
    expect(saved.glassEnabled).toBe(true);
    expect(saved.glassOpacity).toBe(45);
    expect(saved.reminders.weighInEnabled).toBe(true);
    expect(StorageService.getSettings()).toEqual(saved);

    const clamped = StorageService.saveSettings({ glassOpacity: 180 });
    expect(clamped.glassOpacity).toBe(100);

    const reset = StorageService.saveSettings({ glassOpacity: null });
    expect(reset.glassOpacity).toBeNull();
  });

  it('alterna e remove membros da família preservando ao menos 1 perfil', () => {
    const u1: UserProfile = {
      id: 'u1',
      name: 'Ana',
      gender: 'female',
      heightCm: 165,
      birthDate: '1992-03-10',
      activityLevel: 'moderate',
      createdAt: '2026-12-01T00:00:00.000Z'
    };
    const u2: UserProfile = {
      id: 'u2',
      name: 'Carlos',
      gender: 'male',
      heightCm: 180,
      birthDate: '1990-07-20',
      activityLevel: 'active',
      createdAt: '2026-12-02T00:00:00.000Z'
    };
    StorageService.saveUsers([u1, u2]);
    StorageService.setActiveUserId('u2');

    const afterDelete = StorageService.deleteUser('u2');
    expect(afterDelete).toHaveLength(1);
    expect(afterDelete[0].id).toBe('u1');
    expect(StorageService.getActiveUserId()).toBe('u1');

    // Não permite remover o último perfil restante
    const afterAttemptLast = StorageService.deleteUser('u1');
    expect(afterAttemptLast).toHaveLength(1);
  });
});
