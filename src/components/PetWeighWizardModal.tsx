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
      className="fixed inset-0 z-50 bg-slate-950/80 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-500 dark:text-amber-400">
              <PawPrint className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Pesar Pet (Modo Tara)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                1º você segurando o pet • 2º você sozinho
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar pesagem de pet"
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Caso não exista pet cadastrado ou usuário pediu cadastro rápido */}
        {(!selectedPet || showQuickCreate) ? (
          <form
            onSubmit={handleQuickCreatePet}
            data-testid="pet-quick-create-form"
            className="p-4 rounded-2xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3"
          >
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {pets.length === 0 ? 'Cadastre seu primeiro pet' : 'Cadastro rápido de pet'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Informe o nome e a espécie para iniciar a pesagem agora.
              </p>
            </div>

            {stepError && (
              <p className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500 dark:text-rose-300">
                {stepError}
              </p>
            )}

            <div>
              <label
                htmlFor="quick-pet-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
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
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(['dog', 'cat', 'other'] as PetSpecies[]).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setQuickPetSpecies(sp)}
                  className={`py-2 rounded-xl text-xs font-semibold border transition-colors ${
                    quickPetSpecies === sp
                      ? 'bg-brand-500/15 border-brand-500/50 text-brand-700 dark:text-brand-300'
                      : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {getDefaultPetEmoji(sp)} {PET_SPECIES_LABELS[sp]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              {pets.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setShowQuickCreate(false);
                    setStepError(null);
                  }}
                  className="flex-1 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Voltar
                </button>
              )}
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-slate-950 text-xs font-extrabold"
              >
                Criar e iniciar pesagem
              </button>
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
                        ? 'bg-amber-500/20 border-amber-500/50 text-amber-700 dark:text-amber-300'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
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
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-dashed border-slate-400 dark:border-slate-600"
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
                      ? 'bg-brand-500/15 border-brand-500/50 text-brand-700 dark:text-brand-300'
                      : step > item.id
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-500'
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
                className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2 text-xs text-rose-600 dark:text-rose-300"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{stepError}</span>
              </div>
            )}

            {/* Painel da Balança BLE (Etapas 1 e 2) */}
            {(step === 1 || step === 2) && (
              <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Radio
                      className={`w-4 h-4 ${
                        isBleActive
                          ? 'text-brand-500 animate-pulse'
                          : 'text-slate-400'
                      }`}
                    />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Balança Bluetooth
                    </span>
                    {reading.isStabilized && reading.weightKg > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30">
                        Estabilizado
                      </span>
                    )}
                  </div>

                  <span className="text-sm font-mono font-extrabold text-slate-900 dark:text-white">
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
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-brand-500/15 hover:bg-brand-500/25 border border-brand-500/40 text-[11px] font-bold text-brand-700 dark:text-brand-300"
                    >
                      <Bluetooth className="w-3.5 h-3.5" /> Scanner BLE
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onConnectGatt}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-brand-500/15 hover:bg-brand-500/25 border border-brand-500/40 text-[11px] font-bold text-brand-700 dark:text-brand-300"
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
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Simular
                  </button>

                  {reading.weightKg > 0 && (
                    <button
                      type="button"
                      onClick={handleUseCurrentScaleReading}
                      className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-[11px] font-bold text-emerald-700 dark:text-emerald-300"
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
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3">
                  <div className="text-2xl shrink-0">
                    {selectedPet.avatarEmoji || getDefaultPetEmoji(selectedPet.species)}
                  </div>
                  <div className="text-xs text-slate-700 dark:text-slate-200 space-y-0.5">
                    <p className="font-bold text-slate-900 dark:text-white">
                      Passo 1: Suba na balança segurando {selectedPet.name}
                    </p>
                    <p className="text-slate-600 dark:text-slate-300">
                      Aguarde o peso estabilizar na balança Bluetooth ou digite o valor total abaixo.
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="pet-combined-weight"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-base focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    data-testid="pet-wizard-next-1"
                    onClick={handleAdvanceStep1}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-slate-950 text-xs font-extrabold"
                  >
                    Próximo: Pesar só você <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* ETAPA 2: Tutor Sozinho */}
            {step === 2 && (
              <div className="space-y-3" data-testid="pet-wizard-step-2">
                <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/30 flex items-start gap-3">
                  <div className="p-2 rounded-xl bg-sky-500/20 text-sky-600 dark:text-sky-300 shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                  <div className="text-xs text-slate-700 dark:text-slate-200 space-y-0.5">
                    <p className="font-bold text-slate-900 dark:text-white">
                      Passo 2: Coloque {selectedPet.name} no chão e suba sozinho
                    </p>
                    <p className="text-slate-600 dark:text-slate-300">
                      Peso da Etapa 1 salvo:{' '}
                      <strong className="font-mono">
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
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-base focus:outline-none focus:border-brand-500"
                  />
                </div>

                {Number.isFinite(combinedKg) && Number.isFinite(ownerKg) && tareResult.valid && (
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-xs">
                    <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                      Peso estimado de {selectedPet.name}:
                    </span>
                    <span className="font-mono font-extrabold text-emerald-700 dark:text-emerald-200">
                      {formatWeight(tareResult.petWeightKg, weightUnit, { decimals: 2 })}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStep(1);
                      setStepError(null);
                    }}
                    className="inline-flex items-center justify-center gap-1 px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold"
                  >
                    <ArrowLeft className="w-4 h-4" /> Voltar
                  </button>
                  <button
                    type="button"
                    data-testid="pet-wizard-next-2"
                    onClick={handleAdvanceStep2}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-slate-950 text-xs font-extrabold"
                  >
                    Calcular peso do pet <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* ETAPA 3: Confirmação */}
            {step === 3 && (
              <div className="space-y-3.5" data-testid="pet-wizard-step-3">
                <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/15 via-brand-500/10 to-emerald-500/10 border border-amber-500/30 text-center space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/80 dark:bg-slate-900/80 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <span>{selectedPet.avatarEmoji || getDefaultPetEmoji(selectedPet.species)}</span>
                    <span>{selectedPet.name}</span>
                  </div>

                  <p
                    data-testid="pet-calculated-weight"
                    className="text-4xl font-black font-mono text-slate-900 dark:text-white tracking-tight"
                  >
                    {formatWeight(tareResult.petWeightKg, weightUnit, { decimals: 2 })}
                  </p>

                  <p className="text-[11px] text-slate-600 dark:text-slate-300 font-mono">
                    {formatWeight(combinedKg, weightUnit, { decimals: 2 })} (você + pet) −{' '}
                    {formatWeight(ownerKg, weightUnit, { decimals: 2 })} (você)
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="pet-weight-notes"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Observação desta pesagem (opcional)
                  </label>
                  <input
                    id="pet-weight-notes"
                    type="text"
                    placeholder="Ex: Antes da ração, pós-consulta..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                  />
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="pet-also-save-owner"
                    checked={alsoSaveOwnerWeight}
                    onChange={(e) => setAlsoSaveOwnerWeight(e.target.checked)}
                    className="mt-0.5 rounded border-slate-400 text-brand-500 focus:ring-brand-500"
                  />
                  <span className="text-xs text-slate-700 dark:text-slate-300">
                    Também salvar meu peso (
                    <strong className="font-mono">
                      {formatWeight(ownerKg, weightUnit, { decimals: 1 })}
                    </strong>
                    ) no histórico de <strong>{user.name}</strong>
                  </span>
                </label>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStep(2);
                      setStepError(null);
                    }}
                    className="inline-flex items-center justify-center gap-1 px-3.5 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Refazer
                  </button>
                  <button
                    type="button"
                    data-testid="pet-confirm-save-btn"
                    onClick={handleConfirmSave}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Salvar peso de {selectedPet.name}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
