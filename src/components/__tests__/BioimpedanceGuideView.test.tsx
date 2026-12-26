import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  BioimpedanceGuideView,
  computeBioimpedanceSimulation,
  isValidImpedanceOhms
} from '../BioimpedanceGuideView';
import { calculateMetrics } from '../../services/bioimpedance';
import { isFullscreenRoute, resolveActiveRoute } from '../../routes';
import { MeasurementRecord, UserProfile } from '../../types';

const TEST_USER: UserProfile = {
  id: 'u-bio',
  name: 'Usuario Teste',
  gender: 'male',
  birthDate: '1994-03-10',
  heightCm: 180,
  activityLevel: 'moderate',
  targetWeightKg: 78,
  createdAt: '2026-01-01T00:00:00.000Z'
};

describe('BioimpedanceGuideView', () => {
  it('renderiza explicação, fórmulas e pré-preenche impedância real da última medição', () => {
    const metrics = calculateMetrics(85.0, 512, TEST_USER, new Date('2026-12-20T08:00:00Z'));
    const latest: MeasurementRecord = {
      id: 'rec-1',
      userId: TEST_USER.id,
      timestamp: '2026-12-20T08:00:00.000Z',
      metrics,
      isStabilized: true,
      profileSnapshot: { age: 32, heightCm: 180, gender: 'male', targetWeightKg: 78 }
    };

    const html = renderToStaticMarkup(
      <BioimpedanceGuideView user={TEST_USER} latestRecord={latest} onBack={() => {}} />
    );

    expect(html).toContain('Como funciona a bioimpedância');
    expect(html).toContain('A balança envia só Peso + Impedância (Ω)');
    expect(html).toContain('512 Ω');
    expect(html).toContain('Copiar Ω');
    expect(html).toContain('Bioimpedância (Kushner + Janssen)');
    expect(html).toContain('Kushner');
    expect(html).toContain('Deurenberg');
    expect(html).toContain('Janssen');
    expect(html).toContain('Mifflin-St Jeor');
    expect(html).toContain('data-testid="bioimpedance-back-button"');
    expect(html).toContain('px-5 min-[390px]:px-6');
  });

  it('exibe fallback Deurenberg quando última medição não possui impedância', () => {
    const metrics = calculateMetrics(82.0, undefined, TEST_USER, new Date('2026-12-20T08:00:00Z'));
    const latest: MeasurementRecord = {
      id: 'rec-2',
      userId: TEST_USER.id,
      timestamp: '2026-12-20T08:00:00.000Z',
      metrics,
      isStabilized: true
    };

    const html = renderToStaticMarkup(
      <BioimpedanceGuideView user={TEST_USER} latestRecord={latest} onBack={() => {}} />
    );

    expect(html).toContain('Não registrada');
    expect(html).not.toContain('data-testid="bio-copy-impedance"');
    expect(html).toContain('Estimativa sem Ω (Deurenberg)');
  });

  it('computeBioimpedanceSimulation alterna corretamente entre Kushner e Deurenberg', () => {
    expect(isValidImpedanceOhms(500)).toBe(true);
    expect(isValidImpedanceOhms(100)).toBe(false);
    expect(isValidImpedanceOhms(1500)).toBe(false);
    expect(isValidImpedanceOhms(undefined)).toBe(false);

    const withImp = computeBioimpedanceSimulation(
      { weightKg: 85, impedanceOhms: 500, heightCm: 180, age: 32, gender: 'male' },
      new Date('2026-12-20T08:00:00Z')
    );
    expect(withImp?.usedImpedance).toBe(true);
    expect(withImp?.metrics.impedanceOhms).toBe(500);
    expect(withImp?.metrics.muscleMassKg.value).toBeGreaterThan(40);

    const withoutImp = computeBioimpedanceSimulation(
      { weightKg: 85, heightCm: 180, age: 32, gender: 'male' },
      new Date('2026-12-20T08:00:00Z')
    );
    expect(withoutImp?.usedImpedance).toBe(false);
    expect(withoutImp?.metrics.impedanceOhms).toBeUndefined();

    const outOfRange = computeBioimpedanceSimulation(
      { weightKg: 85, impedanceOhms: 50, heightCm: 180, age: 32, gender: 'male' },
      new Date('2026-12-20T08:00:00Z')
    );
    expect(outOfRange?.usedImpedance).toBe(false);

    expect(
      computeBioimpedanceSimulation({ weightKg: 0, heightCm: 180, age: 32, gender: 'male' })
    ).toBeNull();

    // Garante ausência de off-by-one de idade no dia 31/12 em fusos UTC negativos
    const dec31 = computeBioimpedanceSimulation(
      { weightKg: 80, heightCm: 180, age: 30, gender: 'male' },
      new Date(2026, 11, 31, 22, 0, 0)
    );
    const midYear = computeBioimpedanceSimulation(
      { weightKg: 80, heightCm: 180, age: 30, gender: 'male' },
      new Date(2026, 5, 15, 12, 0, 0)
    );
    expect(dec31?.metrics.bmrKcal.value).toBe(midYear?.metrics.bmrKcal.value);
  });

  it('rota bioimpedance-guide tem precedência fullscreen em routes.ts', () => {
    const route = resolveActiveRoute({
      activeTab: 'profile',
      hasSelectedRecord: false,
      weighingStage: 'closed',
      hasActivePetWeigh: false,
      isImportExportOpen: false,
      isBioimpedanceGuideOpen: true,
      isSyncModalOpen: false
    });
    expect(route).toBe('bioimpedance-guide');
    expect(isFullscreenRoute(route)).toBe(true);
  });
});
