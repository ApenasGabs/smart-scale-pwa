import { describe, expect, it } from 'vitest';
import {
  calculateDaysManagingWeight,
  cmToFeetInches,
  convertWeightFromKg,
  convertWeightToKg,
  feetInchesToCm,
  formatHeight,
  formatWeight,
  formatWeightDelta
} from '../units';

describe('units service', () => {
  it('converts weight between kg, lb and st accurately', () => {
    expect(convertWeightFromKg(70, 'kg')).toBe(70);
    expect(convertWeightFromKg(70, 'lb')).toBeCloseTo(154.32, 1);
    expect(convertWeightFromKg(70, 'st')).toBeCloseTo(11.02, 1);

    expect(convertWeightToKg(154.32358, 'lb')).toBeCloseTo(70, 2);
    expect(convertWeightToKg(11.02311, 'st')).toBeCloseTo(70, 2);
    expect(convertWeightToKg(70, 'kg')).toBe(70);
  });

  it('formats weight and delta strings with the selected unit', () => {
    expect(formatWeight(80, 'kg')).toBe('80.0 kg');
    expect(formatWeight(80, 'lb')).toBe('176.4 lb');
    expect(formatWeight(80, 'st')).toBe('12.6 st');

    expect(formatWeightDelta(1.5, 'kg')).toBe('+1.5 kg');
    expect(formatWeightDelta(-1.0, 'lb')).toBe('-2.2 lb');
  });

  it('converts height between cm and feet/inches without 12-inch overflow', () => {
    expect(cmToFeetInches(180)).toEqual({ feet: 5, inches: 11 });
    expect(cmToFeetInches(183)).toEqual({ feet: 6, inches: 0 });
    expect(feetInchesToCm(5, 11)).toBe(180);
    expect(feetInchesToCm(6, 0)).toBe(183);

    expect(formatHeight(180, 'cm')).toBe('180 cm');
    expect(formatHeight(180, 'ft')).toBe(`5'11"`);
  });

  it('calculates days managing weight from earliest of createdAt or measurements', () => {
    const now = new Date('2026-12-05T12:00:00.000Z');
    const daysFromCreated = calculateDaysManagingWeight(
      { createdAt: '2026-12-01T12:00:00.000Z' },
      [],
      now
    );
    expect(daysFromCreated).toBe(5);

    const daysFromEarlierRecord = calculateDaysManagingWeight(
      { createdAt: '2026-12-04T12:00:00.000Z' },
      [{ timestamp: '2026-11-26T12:00:00.000Z' }],
      now
    );
    expect(daysFromEarlierRecord).toBe(10);
  });
});
