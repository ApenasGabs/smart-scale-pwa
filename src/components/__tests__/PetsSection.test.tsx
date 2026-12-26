import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PetsSection } from '../PetsSection';
import { PetWeighWizardModal } from '../PetWeighWizardModal';
import { PetProfileModal } from '../PetProfileModal';
import { QuickActionSheet } from '../QuickActionSheet';
import { PetProfile, PetWeightRecord, UserProfile } from '../../types';

const noop = () => {};

const sampleUser: UserProfile = {
  id: 'u-1',
  name: 'Gabriel',
  gender: 'male',
  heightCm: 180,
  birthDate: '1995-05-10',
  activityLevel: 'moderate',
  targetWeightKg: 75,
  createdAt: '2026-01-01T00:00:00.000Z'
};

const samplePet: PetProfile = {
  id: 'pet-thor',
  name: 'Thor',
  species: 'dog',
  breed: 'Shih-tzu',
  targetWeightKg: 7.5,
  avatarEmoji: '🐶',
  reminder: {
    enabled: true,
    frequency: 'weekly',
    dayOfWeek: 6,
    time: '09:00',
    note: 'Antes da ração'
  },
  createdAt: '2026-12-01T00:00:00.000Z'
};

const sampleRecords: PetWeightRecord[] = [
  {
    id: 'pr-2',
    petId: 'pet-thor',
    timestamp: '2026-12-17T10:00:00.000Z',
    petWeightKg: 7.65,
    combinedWeightKg: 79.65,
    ownerWeightKg: 72.0,
    source: 'ble'
  },
  {
    id: 'pr-1',
    petId: 'pet-thor',
    timestamp: '2026-12-10T10:00:00.000Z',
    petWeightKg: 7.4,
    combinedWeightKg: 79.4,
    ownerWeightKg: 72.0,
    source: 'manual'
  }
];

describe('Pets UI (PetsSection, PetWeighWizardModal, PetProfileModal & QuickActionSheet)', () => {
  it('renderiza estado vazio acolhedor quando não há pets cadastrados', () => {
    const html = renderToStaticMarkup(
      <PetsSection
        pets={[]}
        petMeasurements={[]}
        privacyMode={false}
        weightUnit="kg"
        onAddPet={noop}
        onEditPet={noop}
        onWeighPet={noop}
        onDeletePetMeasurement={noop}
      />
    );

    expect(html).toContain('data-testid="pets-empty-state"');
    expect(html).toContain('text-brand dark:text-text-primary');
    expect(html).toContain('Cadastrar Pet');
    expect(html).toContain('Pesar um pet');
  });

  it('renderiza card do pet com peso, variação, meta e atalhos de agenda', () => {
    const html = renderToStaticMarkup(
      <PetsSection
        pets={[samplePet]}
        petMeasurements={sampleRecords}
        privacyMode={false}
        weightUnit="kg"
        onAddPet={noop}
        onEditPet={noop}
        onWeighPet={noop}
        onDeletePetMeasurement={noop}
      />
    );

    expect(html).toContain('data-testid="pet-card-pet-thor"');
    expect(html).toContain('Thor');
    expect(html).toContain('7,7 kg');
    expect(html).toContain('+0,3 kg');
    expect(html).toContain('7,5 kg');
    expect(html).toContain('Pesar Thor');
    expect(html).toContain('divide-y divide-border');
  });

  it('oculta peso do pet quando privacyMode está ativo', () => {
    const html = renderToStaticMarkup(
      <PetsSection
        pets={[samplePet]}
        petMeasurements={sampleRecords}
        privacyMode={true}
        weightUnit="kg"
        onAddPet={noop}
        onEditPet={noop}
        onWeighPet={noop}
        onDeletePetMeasurement={noop}
      />
    );

    expect(html).toContain('***.** kg');
    expect(html).not.toContain('7.65 kg');
  });

  it('PetWeighWizardModal exibe cadastro rápido sem pets e Etapa 1 com pet cadastrado', () => {
    const emptyWizardHtml = renderToStaticMarkup(
      <PetWeighWizardModal
        isOpen={true}
        pets={[]}
        user={sampleUser}
        status="disconnected"
        reading={{ weightKg: 0, isStabilized: false }}
        isPassiveScanSupported={true}
        onClose={noop}
        onStartPassiveScan={noop}
        onConnectGatt={noop}
        onSimulateWeight={noop}
        onCreatePet={noop}
        onSavePetWeight={noop}
      />
    );
    expect(emptyWizardHtml).toContain('data-testid="pet-quick-create-form"');
    expect(emptyWizardHtml).toContain('Cadastre seu primeiro pet');

    const step1Html = renderToStaticMarkup(
      <PetWeighWizardModal
        isOpen={true}
        pets={[samplePet]}
        initialPetId="pet-thor"
        user={sampleUser}
        status="connected"
        reading={{ weightKg: 80.4, isStabilized: true }}
        isPassiveScanSupported={true}
        onClose={noop}
        onStartPassiveScan={noop}
        onConnectGatt={noop}
        onSimulateWeight={noop}
        onCreatePet={noop}
        onSavePetWeight={noop}
      />
    );
    expect(step1Html).toContain('data-testid="pet-wizard-step-1"');
    expect(step1Html).toContain('Suba na balança segurando Thor');
    expect(step1Html).toContain('80.40 kg');
    expect(step1Html).toContain('bg-scrim/50 dark:bg-scrim/65');
    expect(step1Html).toContain('bg-surface glass-surface');
    expect(step1Html).not.toContain('backdrop-blur-sm');
  });

  it('PetProfileModal e QuickActionSheet exibem exportação de agenda e atalho Pesar Pet', () => {
    const profileHtml = renderToStaticMarkup(
      <PetProfileModal
        isOpen={true}
        pet={samplePet}
        weightUnit="kg"
        onClose={noop}
        onSave={noop}
      />
    );
    expect(profileHtml).toContain('data-testid="pet-export-ics-btn"');
    expect(profileHtml).toContain('data-testid="pet-google-calendar-link"');
    expect(profileHtml).toContain('Baixar .ics (Agenda)');
    expect(profileHtml).toContain('data-testid="pet-profile-modal-header"');
    expect(profileHtml).toContain('data-testid="pet-profile-modal-footer"');
    expect(profileHtml).toContain('max-h-[90dvh]');
    expect(profileHtml).toContain('flex flex-col');
    expect(profileHtml).toContain('env(safe-area-inset-bottom)');
    expect(profileHtml).toContain('bg-surface glass-surface');
    expect(profileHtml).toContain('bg-scrim/50 dark:bg-scrim/65');
    expect(profileHtml).not.toContain('backdrop-blur-sm');
    expect(profileHtml).toContain('border-border');
    expect(profileHtml).toContain('min-h-[44px]');
    expect(profileHtml).not.toContain('bg-slate-900');
    expect(profileHtml).not.toContain('bg-slate-950');
    expect(profileHtml).not.toContain('bg-white');
    expect(profileHtml).not.toContain('#0F172A');

    const sheetHtml = renderToStaticMarkup(
      <QuickActionSheet
        isOpen={true}
        onClose={noop}
        onManualWeight={noop}
        onWeighPet={noop}
      />
    );
    expect(sheetHtml).toContain('data-testid="action-weigh-pet"');
    expect(sheetHtml).toContain('Pesar um pet');
    expect(sheetHtml).toContain('bg-scrim/55 dark:bg-scrim/65');
    expect(sheetHtml).not.toContain('glass-surface');
  });
});
