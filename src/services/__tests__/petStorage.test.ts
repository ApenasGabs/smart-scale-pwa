import { describe, it, expect, beforeEach } from 'vitest';
import {
  calculatePetTareWeight,
  DEFAULT_PET_REMINDER,
  getNextReminderDate,
  getPetWeightDelta,
  getReminderFrequencyLabel,
  PetStorageService
} from '../petStorage';
import { PetProfile, PetWeightRecord } from '../../types';

const createMockStorage = () => {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    }
  };
};

describe('petStorage service', () => {
  beforeEach(() => {
    const mockStorage = createMockStorage();
    Object.defineProperty(globalThis, 'localStorage', {
      value: mockStorage,
      configurable: true,
      writable: true
    });
  });

  describe('calculatePetTareWeight', () => {
    it('calcula o peso do pet corretamente com 2 casas decimais', () => {
      const result = calculatePetTareWeight(80.45, 72.1);
      expect(result).toEqual({ valid: true, petWeightKg: 8.35 });
    });

    it('rejeita quando peso com pet é menor ou igual ao peso do tutor', () => {
      expect(calculatePetTareWeight(72.0, 72.0).valid).toBe(false);
      expect(calculatePetTareWeight(70.5, 72.0).valid).toBe(false);
    });

    it('rejeita entradas inválidas ou fora da faixa permitida', () => {
      expect(calculatePetTareWeight(NaN, 72).valid).toBe(false);
      expect(calculatePetTareWeight(80, 0).valid).toBe(false);
      expect(calculatePetTareWeight(72.02, 72.0).valid).toBe(false);
      expect(calculatePetTareWeight(240, 70).valid).toBe(false);
    });
  });

  describe('PetStorageService CRUD', () => {
    const thor: PetProfile = {
      id: 'pet-thor',
      name: 'Thor',
      species: 'dog',
      breed: 'Shih-tzu',
      targetWeightKg: 7.5,
      avatarEmoji: '🐶',
      reminder: {
        ...DEFAULT_PET_REMINDER,
        enabled: true,
        frequency: 'weekly',
        dayOfWeek: 6,
        time: '09:30'
      },
      createdAt: '2026-12-01T10:00:00.000Z'
    };

    it('salva, atualiza e remove pets junto com suas medições', () => {
      PetStorageService.savePet(thor);
      expect(PetStorageService.getPets()).toHaveLength(1);
      expect(PetStorageService.getPets()[0].name).toBe('Thor');

      PetStorageService.savePet({ ...thor, targetWeightKg: 7.2 });
      expect(PetStorageService.getPets()).toHaveLength(1);
      expect(PetStorageService.getPets()[0].targetWeightKg).toBe(7.2);

      const rec1: PetWeightRecord = {
        id: 'pr-1',
        petId: thor.id,
        timestamp: '2026-12-10T10:00:00.000Z',
        petWeightKg: 7.4,
        combinedWeightKg: 79.4,
        ownerWeightKg: 72.0,
        source: 'ble'
      };
      const rec2: PetWeightRecord = {
        id: 'pr-2',
        petId: thor.id,
        timestamp: '2026-12-17T10:00:00.000Z',
        petWeightKg: 7.65,
        combinedWeightKg: 79.65,
        ownerWeightKg: 72.0,
        source: 'manual'
      };

      PetStorageService.savePetMeasurement(rec1);
      PetStorageService.savePetMeasurement(rec2);

      const records = PetStorageService.getPetMeasurements(thor.id);
      expect(records).toHaveLength(2);
      expect(records[0].id).toBe('pr-2');
      expect(getPetWeightDelta(records)).toBe(0.25);

      PetStorageService.deletePet(thor.id);
      expect(PetStorageService.getPets()).toHaveLength(0);
      expect(PetStorageService.getPetMeasurements(thor.id)).toHaveLength(0);
    });
  });

  describe('lembretes de pet', () => {
    it('calcula próxima data semanal e mensal corretamente', () => {
      // Quarta-feira, 2026-12-16 08:00
      const ref = new Date(2026, 11, 16, 8, 0, 0);

      const nextWeekly = getNextReminderDate(
        {
          enabled: true,
          frequency: 'weekly',
          dayOfWeek: 6, // Sábado
          time: '09:30'
        },
        ref
      );
      expect(nextWeekly.getDay()).toBe(6);
      expect(nextWeekly.getDate()).toBe(19);
      expect(nextWeekly.getHours()).toBe(9);
      expect(nextWeekly.getMinutes()).toBe(30);

      const nextMonthly = getNextReminderDate(
        {
          enabled: true,
          frequency: 'monthly',
          dayOfMonth: 10,
          time: '08:00'
        },
        ref
      );
      expect(nextMonthly.getFullYear()).toBe(2027);
      expect(nextMonthly.getMonth()).toBe(0); // Janeiro
      expect(nextMonthly.getDate()).toBe(10);
    });

    it('formata descrições amigáveis de frequência', () => {
      expect(
        getReminderFrequencyLabel({
          enabled: true,
          frequency: 'biweekly',
          dayOfWeek: 0,
          time: '10:00'
        })
      ).toBe('A cada 15 dias (Domingo)');

      expect(
        getReminderFrequencyLabel({
          enabled: true,
          frequency: 'custom',
          intervalDays: 10,
          time: '09:00'
        })
      ).toBe('A cada 10 dias');
    });
  });
});
