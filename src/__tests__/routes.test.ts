import { describe, expect, it } from 'vitest';
import { isFullscreenRoute, resolveActiveRoute } from '../routes';

describe('routes — resolução de rotas e precedência', () => {
  const baseInput = {
    activeTab: 'measure' as const,
    hasSelectedRecord: false,
    weighingStage: 'closed' as const,
    hasActivePetWeigh: false,
    isImportExportOpen: false,
    isSyncModalOpen: false
  };

  it('mapeia corretamente cada aba principal', () => {
    expect(resolveActiveRoute({ ...baseInput, activeTab: 'measure' })).toBe('home');
    expect(resolveActiveRoute({ ...baseInput, activeTab: 'history' })).toBe('history');
    expect(resolveActiveRoute({ ...baseInput, activeTab: 'report' })).toBe('report');
    expect(resolveActiveRoute({ ...baseInput, activeTab: 'profile' })).toBe('profile');
    expect(resolveActiveRoute({ ...baseInput, activeTab: 'about' })).toBe('about');
  });

  it('aplica precedência: import-export > sheets-sync > weighing > pet-weigh > measurement-details > abas', () => {
    expect(
      resolveActiveRoute({
        ...baseInput,
        activeTab: 'profile',
        hasSelectedRecord: true
      })
    ).toBe('measurement-details');

    expect(
      resolveActiveRoute({
        ...baseInput,
        hasSelectedRecord: true,
        hasActivePetWeigh: true
      })
    ).toBe('pet-weigh');

    expect(
      resolveActiveRoute({
        ...baseInput,
        hasActivePetWeigh: true,
        weighingStage: 'in_progress'
      })
    ).toBe('weighing');

    expect(
      resolveActiveRoute({
        ...baseInput,
        weighingStage: 'result',
        isSyncModalOpen: true
      })
    ).toBe('sheets-sync');

    expect(
      resolveActiveRoute({
        ...baseInput,
        isSyncModalOpen: true,
        isImportExportOpen: true
      })
    ).toBe('import-export');
  });

  it('identifica rotas fullscreen corretamente', () => {
    expect(isFullscreenRoute('import-export')).toBe(true);
    expect(isFullscreenRoute('sheets-sync')).toBe(true);
    expect(isFullscreenRoute('home')).toBe(false);
    expect(isFullscreenRoute('weighing')).toBe(false);
    expect(isFullscreenRoute('profile')).toBe(false);
  });
});
