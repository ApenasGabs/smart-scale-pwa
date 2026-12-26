import React, { useEffect, useRef, useState } from 'react';
import {
  BluetoothReading,
  BluetoothStatus,
  PetProfile,
  PetSpecies,
  PetWeightRecord,
  UserProfile,
  WeightUnit
} from '../types';
import {
  calculatePetTareWeight,
  DEFAULT_PET_REMINDER,
  getDefaultPetEmoji,
  PET_SPECIES_LABELS
} from '../services/petStorage';
import {
  convertWeightFromKg,
  convertWeightToKg,
  formatWeight
} from '../services/units';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bluetooth,
  CheckCircle2,
  PawPrint,
  Plus,
  Radio,
  RotateCcw,
  Sparkles,
  User,
  X
} from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';

interface PetWeighWizardModalProps {
  isOpen: boolean;
  pets: PetProfile[];
  initialPetId?: string | null;
  user: UserProfile;
  status: BluetoothStatus;
  reading: BluetoothReading;
  isPassiveScanSupported: boolean;
  weightUnit?: WeightUnit;
  onClose: () => void;
  onStartPassiveScan: () => void;
  onConnectGatt: () => void;
  onSimulateWeight: (targetKg: number) => void;
  onCreatePet: (pet: PetProfile) => void;
  onSavePetWeight: (
    record: PetWeightRecord,
    options: { alsoSaveOwnerWeight: boolean }
  ) => void;
}

type WizardStep = 1 | 2 | 3;

export const PetWeighWizardModal: React.FC<PetWeighWizardModalProps> = ({
  isOpen,
  pets,
  initialPetId,
  user,
  status,
  reading,
  isPassiveScanSupported,
  weightUnit = 'kg',
  onClose,
  onStartPassiveScan,
  onConnectGatt,
  onSimulateWeight,
  onCreatePet,
  onSavePetWeight
}) => {
  const [selectedPetId, setSelectedPetId] = useState<string>('');
  const [step, setStep] = useState<WizardStep>(1);

  const [combinedWeightInput, setCombinedWeightInput] = useState('');
  const [ownerWeightInput, setOwnerWeightInput] = useState('');
  const [combinedFromBle, setCombinedFromBle] = useState(false);
  const [ownerFromBle, setOwnerFromBle] = useState(false);
  const [notes, setNotes] = useState('');
  const [alsoSaveOwnerWeight, setAlsoSaveOwnerWeight] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);

  // Quick inline pet creation when no pet exists yet
  const [quickPetName, setQuickPetName] = useState('');
  const [quickPetSpecies, setQuickPetSpecies] = useState<PetSpecies>('dog');
  const [showQuickCreate, setShowQuickCreate] = useState(false);

  const lastCapturedRef = useRef<{ step: WizardStep; weightKg: number } | null>(null);
  const wasOpenRef = useRef<boolean>(false);

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;

    setStep(1);
    setCombinedWeightInput('');
    setOwnerWeightInput('');
    setCombinedFromBle(false);
    setOwnerFromBle(false);
    setNotes('');
    setAlsoSaveOwnerWeight(false);
    setStepError(null);
    setShowQuickCreate(false);
    setQuickPetName('');
    // Memoriza eventual leitura BLE já estabilizada antes da abertura para não pré-preencher a Etapa 1
    lastCapturedRef.current =
      reading.isStabilized && reading.weightKg > 0
        ? { step: 1, weightKg: reading.weightKg }
        : null;

    if (initialPetId && pets.some((p) => p.id === initialPetId)) {
      setSelectedPetId(initialPetId);
    } else if (pets.length > 0) {
      setSelectedPetId(pets[0].id);
    } else {
      setSelectedPetId('');
    }
  }, [isOpen, initialPetId, pets, reading.isStabilized, reading.weightKg]);

  // Captura automática quando a balança estabiliza um peso durante a Etapa 1 ou Etapa 2
  useEffect(() => {
    if (!isOpen || !reading.isStabilized || reading.weightKg <= 0) return;
    if (step !== 1 && step !== 2) return;

    const alreadyCapturedSame =
      lastCapturedRef.current &&
      lastCapturedRef.current.step === step &&
      Math.abs(lastCapturedRef.current.weightKg - reading.weightKg) < 0.01;

    if (alreadyCapturedSame) return;

    const formatted = convertWeightFromKg(reading.weightKg, weightUnit).toFixed(2);
    if (step === 1) {
      setCombinedWeightInput(formatted);
      setCombinedFromBle(true);
      setStepError(null);
      lastCapturedRef.current = { step: 1, weightKg: reading.weightKg };
    } else if (step === 2) {
      // Evita reutilizar imediatamente a mesma leitura ainda presa na etapa anterior
      const prevCombinedKg = Number(
        convertWeightToKg(Number(combinedWeightInput.replace(',', '.')), weightUnit).toFixed(2)
      );
      if (
        Number.isFinite(prevCombinedKg) &&
        Math.abs(prevCombinedKg - reading.weightKg) < 0.01
      ) {
        return;
      }
      setOwnerWeightInput(formatted);
      setOwnerFromBle(true);
      setStepError(null);
      lastCapturedRef.current = { step: 2, weightKg: reading.weightKg };
    }
  }, [isOpen, reading.isStabilized, reading.weightKg, step, weightUnit, combinedWeightInput]);

  useEscapeKey(isOpen, onClose);

  if (!isOpen) return null;

  const selectedPet = pets.find((p) => p.id === selectedPetId) ?? pets[0] ?? null;

  const parseInputToKg = (val: string): number => {
    const parsed = Number(val.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) return NaN;
    return Number(convertWeightToKg(parsed, weightUnit).toFixed(2));
  };

  const combinedKg = parseInputToKg(combinedWeightInput);
  const ownerKg = parseInputToKg(ownerWeightInput);
  const tareResult = calculatePetTareWeight(combinedKg, ownerKg);

  const handleQuickCreatePet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPetName.trim()) {
      setStepError('Informe o nome do pet para continuar.');
      return;
    }
    const newPet: PetProfile = {
      id: `pet-${Date.now()}`,
      name: quickPetName.trim(),
      species: quickPetSpecies,
      avatarEmoji: getDefaultPetEmoji(quickPetSpecies),
      reminder: { ...DEFAULT_PET_REMINDER },
      createdAt: new Date().toISOString()
    };
    onCreatePet(newPet);
    setSelectedPetId(newPet.id);
    setQuickPetName('');
    setShowQuickCreate(false);
    setStepError(null);
  };

  const handleAdvanceStep1 = () => {
    if (!Number.isFinite(combinedKg) || combinedKg <= 0) {
      setStepError('Capture o peso na balança ou digite o peso de você segurando o pet.');
      return;
    }
    setStepError(null);
    setStep(2);
  };

  const handleAdvanceStep2 = () => {
    if (!Number.isFinite(ownerKg) || ownerKg <= 0) {
      setStepError('Capture o peso na balança ou digite o seu peso sozinho.');
      return;
    }
    if (!tareResult.valid) {
      setStepError(tareResult.error ?? 'Medição inválida. Verifique os pesos informados.');
      return;
    }
    setStepError(null);
    setStep(3);
  };

  const handleUseCurrentScaleReading = () => {
    if (reading.weightKg <= 0) return;
    const formatted = convertWeightFromKg(reading.weightKg, weightUnit).toFixed(2);
    if (step === 1) {
      setCombinedWeightInput(formatted);
      setCombinedFromBle(true);
    } else if (step === 2) {
      setOwnerWeightInput(formatted);
      setOwnerFromBle(true);
    }
    setStepError(null);
  };

  const handleConfirmSave = () => {
    if (!selectedPet) {
      setStepError('Selecione ou cadastre um pet primeiro.');
      return;
    }
    if (!tareResult.valid) {
      setStepError(tareResult.error ?? 'Peso do pet inválido.');
      return;
    }

    const record: PetWeightRecord = {
      id: `pet-rec-${Date.now()}`,
      petId: selectedPet.id,
      timestamp: new Date().toISOString(),
      petWeightKg: tareResult.petWeightKg,
      combinedWeightKg: combinedKg,
      ownerWeightKg: ownerKg,
      source: combinedFromBle && ownerFromBle ? 'ble' : 'manual',
      notes: notes.trim() || undefined
    };

    onSavePetWeight(record, { alsoSaveOwnerWeight });
    onClose();
  };

  const isBleActive =
    status === 'scanning' ||
    status === 'connecting' ||
    status === 'connected' ||
    status === 'measuring' ||
    status === 'stabilized';

  const maxWeightInUnit = Math.ceil(convertWeightFromKg(350, weightUnit));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pesar Pet em 2 etapas"
      data-testid="pet-weigh-wizard-modal"
      className="fixed inset-0 z-50 bg-scrim/50 dark:bg-scrim/65 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden bg-surface glass-surface border border-border rounded-t-3xl sm:rounded-3xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-warning-tint border border-warning/30 text-warning shrink-0">
              <PawPrint className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-text-primary">
                Pesar Pet (Modo Tara)
              </h2>
              <p className="text-xs text-text-muted">
                1º você segurando o pet • 2º você sozinho
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar pesagem de pet"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-bg-app hover:bg-border/40 text-text-secondary border border-border transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Caso não exista pet cadastrado ou usuário pediu cadastro rápido */}
          {(!selectedPet || showQuickCreate) ? (
            <form
              id="pet-quick-create-form"
              onSubmit={handleQuickCreatePet}
              data-testid="pet-quick-create-form"
              className="p-4 rounded-2xl bg-bg-app border border-border space-y-3"
            >
              <div>
                <h3 className="text-sm font-bold text-text-primary">
                  {pets.length === 0 ? 'Cadastre seu primeiro pet' : 'Cadastro rápido de pet'}
                </h3>
                <p className="text-xs text-text-muted">
                  Informe o nome e a espécie para iniciar a pesagem agora.
                </p>
              </div>

              {stepError && (
                <p className="p-2 rounded-xl bg-danger-tint border border-danger/30 text-xs text-danger">
                  {stepError}
                </p>
              )}

              <div>
                <label
                  htmlFor="quick-pet-name"
                  className="block text-xs font-semibold text-text-secondary mb-1"
                >
                  Nome do Pet *
                </label>
                <input
                  id="quick-pet-name"
                  type="text"
                  required
                  placeholder="Ex: Thor, Luna..."
                  value={quickPetName}
                  onChange={(e) => setQuickPetName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-brand"
                />
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(['dog', 'cat', 'other'] as PetSpecies[]).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setQuickPetSpecies(sp)}
                    className={`min-h-[44px] py-2 rounded-xl text-xs font-semibold border transition-colors ${
                      quickPetSpecies === sp
                        ? 'bg-brand-tint border-brand/50 text-brand dark:text-text-primary'
                        : 'bg-surface border-border text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {getDefaultPetEmoji(sp)} {PET_SPECIES_LABELS[sp]}
                  </button>
                ))}
              </div>
            </form>
          ) : (
            <>
              {/* Seletor de Pet */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {pets.map((p) => {
                  const active = p.id === selectedPet.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPetId(p.id)}
                      className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                        active
                          ? 'bg-warning-tint border-warning/50 text-warning'
                          : 'bg-bg-app border-border text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      <span>{p.avatarEmoji || getDefaultPetEmoji(p.species)}</span>
                      <span>{p.name}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setShowQuickCreate(true)}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold bg-bg-app hover:bg-border/40 text-text-secondary border border-dashed border-border"
                >
                  <Plus className="w-3.5 h-3.5" /> Novo
                </button>
              </div>

              {/* Indicador de Passos */}
              <div className="grid grid-cols-3 gap-1.5 text-center" data-testid="pet-wizard-steps">
                {[
                  { id: 1, label: '1. Você + Pet' },
                  { id: 2, label: '2. Só Você' },
                  { id: 3, label: '3. Confirmar' }
                ].map((item) => (
                  <div
                    key={item.id}
                    className={`py-1.5 px-2 rounded-xl text-[11px] font-bold border ${
                      step === item.id
                        ? 'bg-brand-tint border-brand/50 text-brand dark:text-text-primary'
                        : step > item.id
                          ? 'bg-success/10 border-success/30 text-success'
                          : 'bg-bg-app border-border text-text-muted'
                    }`}
                  >
                    {item.label}
                  </div>
                ))}
              </div>

              {stepError && (
                <div
                  role="alert"
                  data-testid="pet-wizard-error"
                  className="p-3 rounded-xl bg-danger-tint border border-danger/30 flex items-start gap-2 text-xs text-danger"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{stepError}</span>
                </div>
              )}

              {/* Painel da Balança BLE (Etapas 1 e 2) */}
              {(step === 1 || step === 2) && (
                <div className="p-3.5 rounded-2xl bg-bg-app border border-border space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Radio
                        className={`w-4 h-4 ${
                          isBleActive
                            ? 'text-brand animate-pulse'
                            : 'text-text-muted'
                        }`}
                      />
                      <span className="text-xs font-bold text-text-primary">
                        Balança Bluetooth
                      </span>
                      {reading.isStabilized && reading.weightKg > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-success/15 text-success border border-success/30">
                          Estabilizado
                        </span>
                      )}
                    </div>

                    <span className="text-sm font-mono font-extrabold text-text-primary">
                      {reading.weightKg > 0
                        ? formatWeight(reading.weightKg, weightUnit, { decimals: 2 })
                        : `--.-- ${weightUnit}`}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isPassiveScanSupported ? (
                      <button
                        type="button"
                        onClick={onStartPassiveScan}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-brand-tint hover:bg-brand/20 border border-brand/40 text-[11px] font-bold text-brand dark:text-text-primary"
                      >
                        <Bluetooth className="w-3.5 h-3.5" /> Scanner BLE
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onConnectGatt}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-brand-tint hover:bg-brand/20 border border-brand/40 text-[11px] font-bold text-brand dark:text-text-primary"
                      >
                        <Bluetooth className="w-3.5 h-3.5" /> Conectar BLE
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid="pet-wizard-simulate-btn"
                      onClick={() => {
                        const baseOwner = user.targetWeightKg ?? 72.0;
                        const simTarget = step === 1 ? baseOwner + 8.4 : baseOwner;
                        onSimulateWeight(simTarget);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-surface hover:bg-border/40 border border-border text-[11px] font-semibold text-text-secondary"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-warning" /> Simular
                    </button>

                    {reading.weightKg > 0 && (
                      <button
                        type="button"
                        onClick={handleUseCurrentScaleReading}
                        className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-success/15 hover:bg-success/25 border border-success/40 text-[11px] font-bold text-success"
                      >
                        Usar leitura
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* ETAPA 1: Tutor + Pet */}
              {step === 1 && (
                <div className="space-y-3" data-testid="pet-wizard-step-1">
                  <div className="p-3.5 rounded-2xl bg-warning-tint border border-warning/30 flex items-start gap-3">
                    <div className="text-2xl shrink-0">
                      {selectedPet.avatarEmoji || getDefaultPetEmoji(selectedPet.species)}
                    </div>
                    <div className="text-xs text-text-secondary space-y-0.5">
                      <p className="font-bold text-text-primary">
                        Passo 1: Suba na balança segurando {selectedPet.name}
                      </p>
                      <p className="text-text-secondary">
                        Aguarde o peso estabilizar na balança Bluetooth ou digite o valor total abaixo.
                      </p>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="pet-combined-weight"
                      className="block text-xs font-semibold text-text-secondary mb-1"
                    >
                      Peso total (Você + {selectedPet.name}) em {weightUnit} *
                    </label>
                    <input
                      id="pet-combined-weight"
                      data-testid="pet-combined-weight-input"
                      type="number"
                      step="0.01"
                      min="0.1"
                      max={maxWeightInUnit}
                      placeholder="Ex: 80.40"
                      value={combinedWeightInput}
                      onChange={(e) => {
                        setCombinedWeightInput(e.target.value);
                        setCombinedFromBle(false);
                        setStepError(null);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-bg-app border border-border text-text-primary font-mono text-base focus:outline-none focus:border-brand"
                    />
                  </div>
                </div>
              )}

              {/* ETAPA 2: Tutor Sozinho */}
              {step === 2 && (
                <div className="space-y-3" data-testid="pet-wizard-step-2">
                  <div className="p-3.5 rounded-2xl bg-brand-tint/70 border border-brand/30 flex items-start gap-3">
                    <div className="p-2 rounded-xl bg-brand-tint text-brand shrink-0">
                      <User className="w-5 h-5" />
                    </div>
                    <div className="text-xs text-text-secondary space-y-0.5">
                      <p className="font-bold text-text-primary">
                        Passo 2: Coloque {selectedPet.name} no chão e suba sozinho
                      </p>
                      <p className="text-text-secondary">
                        Peso da Etapa 1 salvo:{' '}
                        <strong className="font-mono text-text-primary">
                          {Number.isFinite(combinedKg)
                            ? formatWeight(combinedKg, weightUnit, { decimals: 2 })
                            : '--'}
                        </strong>
                        . Agora pese apenas você para subtrair a tara.
                      </p>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="pet-owner-weight"
                      className="block text-xs font-semibold text-text-secondary mb-1"
                    >
                      Seu peso sozinho ({weightUnit}) *
                    </label>
                    <input
                      id="pet-owner-weight"
                      data-testid="pet-owner-weight-input"
                      type="number"
                      step="0.01"
                      min="0.1"
                      max={maxWeightInUnit}
                      placeholder="Ex: 72.00"
                      value={ownerWeightInput}
                      onChange={(e) => {
                        setOwnerWeightInput(e.target.value);
                        setOwnerFromBle(false);
                        setStepError(null);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-bg-app border border-border text-text-primary font-mono text-base focus:outline-none focus:border-brand"
                    />
                  </div>

                  {Number.isFinite(combinedKg) && Number.isFinite(ownerKg) && tareResult.valid && (
                    <div className="p-2.5 rounded-xl bg-success/10 border border-success/30 flex items-center justify-between text-xs">
                      <span className="text-success font-semibold">
                        Peso estimado de {selectedPet.name}:
                      </span>
                      <span className="font-mono font-extrabold text-success">
                        {formatWeight(tareResult.petWeightKg, weightUnit, { decimals: 2 })}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* ETAPA 3: Confirmação */}
              {step === 3 && (
                <div className="space-y-3.5" data-testid="pet-wizard-step-3">
                  <div className="p-4 rounded-2xl bg-gradient-to-br from-warning/15 via-brand/10 to-success/10 border border-warning/30 text-center space-y-2">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface/90 border border-border text-xs font-bold text-text-primary">
                      <span>{selectedPet.avatarEmoji || getDefaultPetEmoji(selectedPet.species)}</span>
                      <span>{selectedPet.name}</span>
                    </div>

                    <p
                      data-testid="pet-calculated-weight"
                      className="text-4xl font-black font-mono text-text-primary tracking-tight"
                    >
                      {formatWeight(tareResult.petWeightKg, weightUnit, { decimals: 2 })}
                    </p>

                    <p className="text-[11px] text-text-secondary font-mono">
                      {formatWeight(combinedKg, weightUnit, { decimals: 2 })} (você + pet) −{' '}
                      {formatWeight(ownerKg, weightUnit, { decimals: 2 })} (você)
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="pet-weight-notes"
                      className="block text-xs font-semibold text-text-secondary mb-1"
                    >
                      Observação desta pesagem (opcional)
                    </label>
                    <input
                      id="pet-weight-notes"
                      type="text"
                      placeholder="Ex: Antes da ração, pós-consulta..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-bg-app border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-brand"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-bg-app border border-border cursor-pointer">
                    <input
                      type="checkbox"
                      data-testid="pet-also-save-owner"
                      checked={alsoSaveOwnerWeight}
                      onChange={(e) => setAlsoSaveOwnerWeight(e.target.checked)}
                      className="mt-0.5 rounded border-border text-brand focus:ring-brand"
                    />
                    <span className="text-xs text-text-secondary">
                      Também salvar meu peso (
                      <strong className="font-mono text-text-primary">
                        {formatWeight(ownerKg, weightUnit, { decimals: 1 })}
                      </strong>
                      ) no histórico de <strong className="text-text-primary">{user.name}</strong>
                    </span>
                  </label>
                </div>
              )}
            </>
          )}
        </div>

        {/* Fixed Footer */}
        <div className="px-5 py-3.5 border-t border-border bg-bg-app/60 flex items-center gap-2 shrink-0">
          {(!selectedPet || showQuickCreate) ? (
            <>
              {pets.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setShowQuickCreate(false);
                    setStepError(null);
                  }}
                  className="flex-1 min-h-[44px] py-2 rounded-xl bg-surface border border-border text-xs font-bold text-text-secondary hover:text-text-primary"
                >
                  Voltar
                </button>
              )}
              <button
                type="submit"
                form="pet-quick-create-form"
                className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-brand hover:opacity-90 text-on-brand text-xs font-extrabold"
              >
                Criar e iniciar pesagem
              </button>
            </>
          ) : step === 1 ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-surface border border-border text-text-secondary hover:text-text-primary text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                data-testid="pet-wizard-next-1"
                onClick={handleAdvanceStep1}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-brand hover:opacity-90 text-on-brand text-xs font-extrabold"
              >
                Próximo: Pesar só você <ArrowRight className="w-4 h-4" />
              </button>
            </>
          ) : step === 2 ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setStepError(null);
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-1 px-4 py-2.5 rounded-xl bg-surface border border-border text-text-secondary hover:text-text-primary text-xs font-bold"
              >
                <ArrowLeft className="w-4 h-4" /> Voltar
              </button>
              <button
                type="button"
                data-testid="pet-wizard-next-2"
                onClick={handleAdvanceStep2}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-brand hover:opacity-90 text-on-brand text-xs font-extrabold"
              >
                Calcular peso do pet <ArrowRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setStep(2);
                  setStepError(null);
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-1 px-3.5 py-2.5 rounded-xl bg-surface border border-border text-text-secondary hover:text-text-primary text-xs font-bold"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Refazer
              </button>
              <button
                type="button"
                data-testid="pet-confirm-save-btn"
                onClick={handleConfirmSave}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-brand hover:opacity-90 text-on-brand text-xs font-extrabold"
              >
                <CheckCircle2 className="w-4 h-4" /> Salvar peso de {selectedPet.name}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
