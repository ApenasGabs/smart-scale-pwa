import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { calculateMetrics } from '../../services/bioimpedance';
import {
  AppSettings,
  MeasurementRecord,
  PetProfile,
  PetWeightRecord,
  UserProfile
} from '../../types';
import { WeighingInProgressView } from '../WeighingInProgressView';
import { WeighingResultView } from '../WeighingResultView';
import { ManualWeightModal } from '../ManualWeightModal';
import { PetsView } from '../PetsView';
import { PetWeighView } from '../PetWeighView';
import { ProfileSettingsView } from '../ProfileSettingsView';

const noop = () => {};

const user: UserProfile = {
  id: 'u-1',
  name: 'Marina',
  gender: 'female',
  heightCm: 168,
  birthDate: '1994-03-15',
  activityLevel: 'moderate',
  targetWeightKg: 65,
  createdAt: '2026-01-01T00:00:00.000Z'
};

const now = new Date('2026-12-19T09:00:00.000Z');
const prev = new Date('2026-12-15T09:00:00.000Z');

const currentRecord: MeasurementRecord = {
  id: 'rec-cur',
  userId: user.id,
  timestamp: now.toISOString(),
  isStabilized: true,
  metrics: calculateMetrics(67.1, 510, user, now),
  profileSnapshot: { age: 32, heightCm: 168, gender: 'female', targetWeightKg: 65 }
};

const previousRecord: MeasurementRecord = {
  id: 'rec-prev',
  userId: user.id,
  timestamp: prev.toISOString(),
  isStabilized: true,
  metrics: calculateMetrics(67.5, 515, user, prev),
  profileSnapshot: { age: 32, heightCm: 168, gender: 'female', targetWeightKg: 65 }
};

const thor: PetProfile = {
  id: 'pet-thor',
  name: 'Thor',
  species: 'dog',
  targetWeightKg: 24.0,
  reminder: {
    enabled: false,
    frequency: 'weekly',
    dayOfWeek: 6,
    time: '09:00'
  },
  createdAt: '2026-11-01T00:00:00.000Z'
};

const thorRecords: PetWeightRecord[] = [
  {
    id: 'pr-2',
    petId: 'pet-thor',
    timestamp: '2026-12-18T10:00:00.000Z',
    petWeightKg: 24.6,
    combinedWeightKg: 91.2,
    ownerWeightKg: 66.6,
    source: 'manual'
  },
  {
    id: 'pr-1',
    petId: 'pet-thor',
    timestamp: '2026-12-01T10:00:00.000Z',
    petWeightKg: 24.8,
    combinedWeightKg: 91.5,
    ownerWeightKg: 66.7,
    source: 'manual'
  }
];

const settings: AppSettings = {
  privacyMode: false,
  weightUnit: 'kg',
  heightUnit: 'cm',
  themeMode: 'light',
  glassEnabled: false,
  glassOpacity: null,
  defaultChartPeriod: '90d',
  reminders: {
    weighInEnabled: false,
    weighInTime: '08:00',
    hydrationEnabled: false,
    hydrationIntervalHours: 2,
    hydrationStartTime: '08:00',
    hydrationEndTime: '20:00'
  }
};

describe('Pesagem (andamento, resultado, manual) e Pets (APE-2245)', () => {
  it('renderiza WeighingInProgressView com 3 etapas, peso provisório e botão Cancelar', () => {
    const html = renderToStaticMarkup(
      <WeighingInProgressView
        status="connected"
        reading={{ weightKg: 67.1, isStabilized: false, deviceName: 'OKOK Smart Scale' }}
        weightUnit="kg"
        onCancel={noop}
      />
    );

    expect(html).toContain('Pesar agora');
    expect(html).toContain('data-testid="weighing-back-button"');
    expect(html).toContain('Suba na balança');
    expect(html).toContain('Balança encontrada');
    expect(html).toContain('Lendo o peso');
    expect(html).toContain('Calculando composição');
    expect(html).toContain('Peso provisório');
    expect(html).toContain('67,1');
    expect(html).toContain('Cancelar');
    expect(html).toContain('text-on-brand');
  });

  it('renderiza WeighingResultView com peso, variação, 3 métricas, insight e ações', () => {
    const html = renderToStaticMarkup(
      <WeighingResultView
        record={currentRecord}
        previousRecord={previousRecord}
        recentRecords={[previousRecord]}
        weightUnit="kg"
        onSave={noop}
        onDiscard={noop}
        onViewAllMetrics={noop}
      />
    );

    expect(html).toContain('Pesagem concluída');
    expect(html).toContain('data-testid="weighing-result-back"');
    expect(html).toContain('bg-surface glass-surface border border-border');
    expect(html).toContain('67,1');
    expect(html).toContain('-0,4 kg');
    expect(html).toContain('IMC');
    expect(html).toContain('Gordura');
    expect(html).toContain('Músculo');
    expect(html).toContain('Ver as 22 métricas');
    expect(html).toContain('Salvar pesagem');
    expect(html).toContain('Descartar esta medição');
  });

  it('renderiza ManualWeightModal com os 4 campos e nota informativa', () => {
    const html = renderToStaticMarkup(
      <ManualWeightModal
        isOpen={true}
        user={user}
        defaultWeightKg={67.1}
        weightUnit="kg"
        onClose={noop}
        onSaveRecord={noop}
      />
    );

    expect(html).toContain('Registro manual');
    expect(html).toContain('Use quando a balança não estiver por perto');
    expect(html).toContain('Peso');
    expect(html).toContain('Data');
    expect(html).toContain('Hora');
    expect(html).toContain('Gordura corporal (opcional)');
    expect(html).toContain('Registros manuais ficam marcados como');
    expect(html).toContain('Salvar peso');
  });

  it('renderiza PetsView e subtela Perfil › Pets com cards de ação e Adicionar pet', () => {
    const petsHtml = renderToStaticMarkup(
      <PetsView
        pets={[thor]}
        petMeasurements={thorRecords}
        privacyMode={false}
        weightUnit="kg"
        onBack={noop}
        onAddPet={noop}
        onEditPet={noop}
        onWeighPet={noop}
      />
    );

    expect(petsHtml).toContain('Pets');
    expect(petsHtml).toContain('data-testid="pets-back-button"');
    expect(petsHtml).toContain('bg-surface glass-surface border border-border');
    expect(petsHtml).toContain('Pesagem de cães e gatos no colo');
    expect(petsHtml).toContain('Thor');
    expect(petsHtml).toContain('Cão · 24,6 kg');
    expect(petsHtml).toContain('-0,2 kg em 30 dias');
    expect(petsHtml).toContain('Pesar Thor');
    expect(petsHtml).toContain('Lembrete de Thor');
    expect(petsHtml).toContain('Adicionar pet');

    const profilePetsHtml = renderToStaticMarkup(
      <ProfileSettingsView
        user={user}
        users={[user]}
        records={[currentRecord]}
        settings={settings}
        pets={[thor]}
        petMeasurements={thorRecords}
        initialSubView="pets"
        onEditActiveProfile={noop}
        onAddFamilyMember={noop}
        onSelectUser={noop}
        onDeleteUser={noop}
        onUpdateSettings={noop}
      />
    );
    expect(profilePetsHtml).toContain('data-testid="pets-view"');
  });

  it('renderiza PetWeighView com os 2 campos de tara, resultado e botão Salvar peso do pet', () => {
    const html = renderToStaticMarkup(
      <PetWeighView
        pet={thor}
        previousRecord={thorRecords[0]}
        defaultOwnerWeightKg={66.6}
        weightUnit="kg"
        onBack={noop}
        onSavePetWeight={noop}
      />
    );

    expect(html).toContain('Pesar Thor');
    expect(html).toContain('data-testid="pet-weigh-back"');
    expect(html).toContain('bg-surface glass-surface border border-border');
    expect(html).toContain('1. Peso com o pet no colo');
    expect(html).toContain('2. Seu peso sozinha');
    expect(html).toContain('Peso do Thor');
    expect(html).toContain('66,6');
    expect(html).toContain('Salvar peso do Thor');
  });
});
