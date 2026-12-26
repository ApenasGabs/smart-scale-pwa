import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  AppSettings,
  BleDiagnosticPacket,
  BluetoothReading,
  BluetoothStatus,
  BodyMetrics,
  FastingPlanId,
  FastingSession,
  HabitLogEntry,
  HabitLogType,
  HabitModuleId,
  MealType,
  MeasurementRecord,
  PetProfile,
  PetWeightRecord,
  SyncStatus,
  UserProfile
} from '../types';
import { OkokImportResult, StorageService } from '../services/storage';
import { PetStorageService } from '../services/petStorage';
import { applyThemeToDocument, subscribeToSystemTheme } from '../services/theme';
import { PhotoStorageService } from '../services/photoStorage';
import { calculateAge, calculateMetrics } from '../services/bioimpedance';
import { BluetoothScaleService, scaleService } from '../services/bluetooth';
import { sheetsSyncService } from '../services/sheetsSync';
import { syncReminderNotifications } from '../services/notifications';
import {
  checkAndApplyOtaUpdate,
  getCurrentOtaVersionInfo,
  OtaCheckResult,
  OtaUpdateStatus,
  OtaVersionInfo
} from '../services/otaUpdater';
import { HabitModalMode } from '../components/HabitQuickLogModal';
import type { ProfileSubView } from '../components/ProfileSettingsView';
import {
  BackNavigationState,
  resolveBackNavigationAction
} from '../services/navigationHistory';

export type AppTab = 'measure' | 'history' | 'report' | 'about' | 'profile';

export type WeighingFlowState =
  | { stage: 'closed' }
  | { stage: 'in_progress' }
  | { stage: 'result'; record: MeasurementRecord };

export interface AppControllerValue {
  // Navegação
  activeTab: AppTab;
  setActiveTab: React.Dispatch<React.SetStateAction<AppTab>>;
  profileSubView: ProfileSubView;
  setProfileSubView: React.Dispatch<React.SetStateAction<ProfileSubView>>;
  selectedRecordId: string | null;
  setSelectedRecordId: React.Dispatch<React.SetStateAction<string | null>>;
  selectedRecord: MeasurementRecord | null;
  latestRecord: MeasurementRecord | null;
  weighingFlow: WeighingFlowState;
  activePetWeighId: string | null;
  setActivePetWeighId: React.Dispatch<React.SetStateAction<string | null>>;
  activePetForWeigh: PetProfile | null;
  isFocusedFlow: boolean;
  isImportExportOpen: boolean;
  setIsImportExportOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isBioimpedanceGuideOpen: boolean;
  setIsBioimpedanceGuideOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isSyncModalOpen: boolean;
  setIsSyncModalOpen: React.Dispatch<React.SetStateAction<boolean>>;

  // Modais e sheets
  isUserModalOpen: boolean;
  setIsUserModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  userModalCreateNew: boolean;
  setUserModalCreateNew: React.Dispatch<React.SetStateAction<boolean>>;
  isTrendChartOpen: boolean;
  setIsTrendChartOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isActionSheetOpen: boolean;
  setIsActionSheetOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isManualWeightOpen: boolean;
  setIsManualWeightOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isPetProfileModalOpen: boolean;
  setIsPetProfileModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  editingPet: PetProfile | null;
  setEditingPet: React.Dispatch<React.SetStateAction<PetProfile | null>>;
  isPetWizardOpen: boolean;
  setIsPetWizardOpen: React.Dispatch<React.SetStateAction<boolean>>;
  petWizardInitialPetId: string | null;
  activeHabitType: HabitModalMode;
  setActiveHabitType: React.Dispatch<React.SetStateAction<HabitModalMode>>;
  activeMealType: MealType;

  // Dados de domínio
  users: UserProfile[];
  setUsers: React.Dispatch<React.SetStateAction<UserProfile[]>>;
  user: UserProfile;
  settings: AppSettings;
  privacyMode: boolean;
  records: MeasurementRecord[];
  habitLogs: HabitLogEntry[];
  fastingSessions: FastingSession[];
  enabledHabitModules: HabitModuleId[];
  pets: PetProfile[];
  petMeasurements: PetWeightRecord[];
  syncStatus: SyncStatus;

  // BLE / Balança / OTA
  status: BluetoothStatus;
  reading: BluetoothReading;
  metrics: BodyMetrics | null;
  deviceName?: string;
  diagnosticPackets: BleDiagnosticPacket[];
  clearDiagnosticPackets: () => void;
  errorMessage: string | null;
  isPassiveScanSupported: boolean;
  otaVersionInfo: OtaVersionInfo | null;
  otaStatus: OtaUpdateStatus;
  otaResult: OtaCheckResult | null;

  // Handlers
  handleCheckUpdates: () => Promise<void>;
  handleStartPassiveScan: () => Promise<void>;
  handleConnect: () => Promise<void>;
  handleDisconnect: () => void;
  handleSimulate: () => void;
  handleSaveUser: (updatedUser: UserProfile) => void;
  handleSelectUser: (selected: UserProfile) => void;
  handleDeleteUser: (userId: string) => void;
  handleUpdateSettings: (patch: Partial<AppSettings>) => void;
  handleImportComplete: (result: OkokImportResult) => void;
  handleSyncDataChanged: () => void;
  handleDeleteRecord: (id: string) => void;
  handleUpdateRecord: (updated: MeasurementRecord) => void;
  handleTogglePrivacy: () => void;
  handleSaveManualRecord: (record: MeasurementRecord) => void;
  handleSaveHabitLog: (entry: HabitLogEntry) => void;
  handleDeleteHabitLog: (id: string) => void;
  handleQuickAddWater: (amountMl: number) => void;
  handleOpenHabitModal: (type: HabitLogType, mealType?: MealType) => void;
  handleToggleHabitModule: (moduleId: HabitModuleId) => void;
  handleStartFasting: (planId: FastingPlanId, targetHours: number) => void;
  handleStopFasting: () => void;
  handleSavePet: (pet: PetProfile) => void;
  handleDeletePet: (petId: string) => void;
  handleOpenWeighPet: (petId?: string) => void;
  handleStartWeighingFlow: () => void;
  handleCancelWeighingFlow: () => void;
  handleSaveWeighingResult: (record: MeasurementRecord, openDetails?: boolean) => void;
  handleSavePetWeight: (
    record: PetWeightRecord,
    options: { alsoSaveOwnerWeight: boolean }
  ) => void;
  handleDeletePetMeasurement: (recordId: string) => void;
}

const AppControllerContext = createContext<AppControllerValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeTab, setActiveTab] = useState<AppTab>('measure');
  const [profileSubView, setProfileSubView] = useState<ProfileSubView>('main');
  const [users, setUsers] = useState<UserProfile[]>(() => StorageService.getUsers());
  const [user, setUser] = useState<UserProfile>(StorageService.getActiveUser());
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [userModalCreateNew, setUserModalCreateNew] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(() => StorageService.getSettings());
  const privacyMode = settings.privacyMode;
  const [habitLogs, setHabitLogs] = useState<HabitLogEntry[]>(() =>
    StorageService.getHabitLogs(StorageService.getActiveUser().id)
  );
  const [fastingSessions, setFastingSessions] = useState<FastingSession[]>(() =>
    StorageService.getFastingSessions(StorageService.getActiveUser().id)
  );
  const [enabledHabitModules, setEnabledHabitModules] = useState<HabitModuleId[]>(() =>
    StorageService.getEnabledHabitModules(StorageService.getActiveUser().id)
  );
  const [isTrendChartOpen, setIsTrendChartOpen] = useState(false);
  const [isActionSheetOpen, setIsActionSheetOpen] = useState(false);
  const [isManualWeightOpen, setIsManualWeightOpen] = useState(false);
  const [pets, setPets] = useState<PetProfile[]>(() => PetStorageService.getPets());
  const [petMeasurements, setPetMeasurements] = useState<PetWeightRecord[]>(() =>
    PetStorageService.getPetMeasurements()
  );
  const [isPetProfileModalOpen, setIsPetProfileModalOpen] = useState(false);
  const [editingPet, setEditingPet] = useState<PetProfile | null>(null);
  const [isPetWizardOpen, setIsPetWizardOpen] = useState(false);
  const [petWizardInitialPetId, setPetWizardInitialPetId] = useState<string | null>(null);
  const isPetWizardOpenRef = useRef<boolean>(false);
  const [weighingFlow, setWeighingFlow] = useState<WeighingFlowState>({ stage: 'closed' });
  const weighingFlowStageRef = useRef<'closed' | 'in_progress' | 'result'>('closed');
  const [activePetWeighId, setActivePetWeighId] = useState<string | null>(null);
  const [activeHabitType, setActiveHabitType] = useState<HabitModalMode>(null);
  const [activeMealType, setActiveMealType] = useState<MealType>('lunch');
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [isImportExportOpen, setIsImportExportOpen] = useState(false);
  const [isBioimpedanceGuideOpen, setIsBioimpedanceGuideOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(sheetsSyncService.getStatus());
  const [status, setStatus] = useState<BluetoothStatus>(scaleService.getStatus());
  const [reading, setReading] = useState<BluetoothReading>({ weightKg: 0, isStabilized: false });
  const [metrics, setMetrics] = useState<BodyMetrics | null>(null);
  const [records, setRecords] = useState<MeasurementRecord[]>(
    StorageService.getMeasurements(user.id)
  );
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [diagnosticPackets, setDiagnosticPackets] = useState<BleDiagnosticPacket[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [otaVersionInfo, setOtaVersionInfo] = useState<OtaVersionInfo | null>(null);
  const [otaStatus, setOtaStatus] = useState<OtaUpdateStatus>('idle');
  const [otaResult, setOtaResult] = useState<OtaCheckResult | null>(null);
  const isPassiveScanSupported = BluetoothScaleService.isPassiveScanSupported();

  const lastSavedTimestampRef = useRef<number>(0);
  const selectedRecord = records.find((r) => r.id === selectedRecordId) ?? null;
  const latestRecord = records[0] ?? null;

  useEffect(() => {
    isPetWizardOpenRef.current = isPetWizardOpen;
  }, [isPetWizardOpen]);

  useEffect(() => {
    weighingFlowStageRef.current = weighingFlow.stage;
  }, [weighingFlow.stage]);

  useEffect(() => {
    scaleService.setUserProfile(user);

    scaleService.onStatusChange((newStatus) => {
      setStatus(newStatus);
    });

    scaleService.onDiagnosticPacket((packet) => {
      setDiagnosticPackets((prev) => [packet, ...prev].slice(0, 25));
    });

    scaleService.onReading((newReading) => {
      setReading(newReading);

      if (newReading.weightKg > 0 && !isPetWizardOpenRef.current) {
        const now = Date.now();
        const measurementDate = new Date(now);
        const calculated = calculateMetrics(
          newReading.weightKg,
          newReading.impedanceOhms,
          user,
          measurementDate
        );
        setMetrics(calculated);

        if (newReading.isStabilized && now - lastSavedTimestampRef.current > 5000) {
          lastSavedTimestampRef.current = now;
          const newRecord: MeasurementRecord = {
            id: `rec-${now}`,
            userId: user.id,
            timestamp: measurementDate.toISOString(),
            metrics: calculated,
            isStabilized: true,
            profileSnapshot: {
              age: calculateAge(user.birthDate, measurementDate),
              heightCm: user.heightCm,
              gender: user.gender,
              targetWeightKg: user.targetWeightKg
            }
          };
          if (weighingFlowStageRef.current === 'in_progress') {
            setWeighingFlow({ stage: 'result', record: newRecord });
          } else {
            StorageService.saveMeasurement(newRecord);
            setRecords(StorageService.getMeasurements(user.id));
            void sheetsSyncService.enqueueAndSyncMeasurement(newRecord);
          }
        }
      }
    });

    return () => {
      scaleService.stopSimulation();
    };
  }, [user]);

  useEffect(() => {
    const glassOptions = {
      glassEnabled: settings.glassEnabled,
      glassOpacity: settings.glassOpacity
    };
    applyThemeToDocument(settings.themeMode, glassOptions);
    return subscribeToSystemTheme(
      settings.themeMode,
      () => {
        // Tema e translucidez aplicados diretamente no documento
      },
      glassOptions
    );
  }, [settings.themeMode, settings.glassEnabled, settings.glassOpacity]);

  useEffect(() => {
    void syncReminderNotifications(settings.reminders, pets);
  }, [settings.reminders, pets]);

  const handleCheckUpdates = async () => {
    setOtaStatus('checking');
    const result = await checkAndApplyOtaUpdate({
      autoApply: true,
      onStatusChange: setOtaStatus
    });
    setOtaVersionInfo(result.current);
    setOtaStatus(result.status);
    setOtaResult(result);
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      const info = await getCurrentOtaVersionInfo();
      if (!active) return;
      setOtaVersionInfo(info);
      if (info.isNative) {
        const result = await checkAndApplyOtaUpdate({
          autoApply: true,
          onStatusChange: (nextStatus) => {
            if (active) setOtaStatus(nextStatus);
          }
        });
        if (!active) return;
        setOtaVersionInfo(result.current);
        setOtaStatus(result.status);
        setOtaResult(result);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsubscribeStatus = sheetsSyncService.subscribeStatus(setSyncStatus);
    const cleanupOnline = sheetsSyncService.initAutoSyncListeners(() => {
      const currentActive = StorageService.getActiveUser();
      setRecords(StorageService.getMeasurements(currentActive.id));
    });

    if (
      typeof window !== 'undefined' &&
      window.location.search.includes('code=') &&
      window.location.search.includes('state=')
    ) {
      void sheetsSyncService
        .completeGoogleOAuthCallback(window.location.href)
        .then((handled) => {
          if (!handled) return;
          const currentActive = StorageService.getActiveUser();
          setUsers(StorageService.getUsers());
          setUser(currentActive);
          setRecords(StorageService.getMeasurements(currentActive.id));
          const cleanUrl = `${window.location.pathname}${window.location.hash}`;
          window.history.replaceState({}, document.title, cleanUrl);
        })
        .catch((err: unknown) => {
          const msg = err instanceof Error ? err.message : 'Falha ao concluir login Google OAuth.';
          setErrorMessage(msg);
        });
    }

    return () => {
      unsubscribeStatus();
      cleanupOnline();
    };
  }, []);

  const handleStartPassiveScan = async () => {
    setErrorMessage(null);
    try {
      await scaleService.startPassiveScan();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Não foi possível iniciar o scanner BLE.';
      setErrorMessage(msg);
      console.warn('Scanner Passivo BLE cancelado ou com erro:', err);
    }
  };

  const handleConnect = async () => {
    setErrorMessage(null);
    try {
      await scaleService.connect();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Conexão Bluetooth cancelada ou com erro.';
      setErrorMessage(msg);
      console.warn('Conexão Bluetooth cancelada ou com erro:', err);
    }
  };

  const handleDisconnect = () => {
    setErrorMessage(null);
    scaleService.disconnect();
  };

  const handleSimulate = () => {
    setErrorMessage(null);
    const target = user.targetWeightKg ? user.targetWeightKg + 0.8 : 73.2;
    scaleService.startSimulation(target);
  };

  const handleSaveUser = (updatedUser: UserProfile) => {
    setUser(updatedUser);
    StorageService.saveUser(updatedUser);
    setUsers(StorageService.getUsers());
    void sheetsSyncService.enqueueAndSyncProfile(updatedUser);
    if (reading.weightKg > 0) {
      setMetrics(calculateMetrics(reading.weightKg, reading.impedanceOhms, updatedUser));
    }
  };

  const handleSelectUser = (selected: UserProfile) => {
    StorageService.setActiveUserId(selected.id);
    setUser(selected);
    setSelectedRecordId(null);
    setRecords(StorageService.getMeasurements(selected.id));
    setHabitLogs(StorageService.getHabitLogs(selected.id));
    setFastingSessions(StorageService.getFastingSessions(selected.id));
    setEnabledHabitModules(StorageService.getEnabledHabitModules(selected.id));
    if (reading.weightKg > 0) {
      setMetrics(calculateMetrics(reading.weightKg, reading.impedanceOhms, selected));
    } else {
      setMetrics(null);
    }
  };

  const handleDeleteUser = (userId: string) => {
    const remaining = StorageService.deleteUser(userId);
    setUsers(remaining);
    if (user.id === userId && remaining.length > 0) {
      handleSelectUser(remaining[0]);
    }
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    const next = StorageService.saveSettings(patch);
    setSettings(next);
  };

  const handleImportComplete = (result: OkokImportResult) => {
    setRecords(StorageService.getMeasurements(user.id));
    result.importedRecords.forEach((rec) => {
      sheetsSyncService.enqueueMeasurement(rec);
    });
    if (result.importedRecords.length > 0) {
      void sheetsSyncService.flushQueue({ force: false }).catch(() => {
        // Mantém itens na fila para retry automático
      });
    }
  };

  const handleSyncDataChanged = () => {
    const active = StorageService.getActiveUser();
    setUser(active);
    setRecords(StorageService.getMeasurements(active.id));
  };

  const handleDeleteRecord = (id: string) => {
    const recordToDelete =
      records.find((r) => r.id === id) ??
      StorageService.getMeasurements().find((r) => r.id === id);
    StorageService.deleteMeasurement(id);
    void PhotoStorageService.deletePhoto(id).catch((err: unknown) => {
      console.warn('Falha ao remover foto local da medição:', err);
    });
    if (recordToDelete) {
      void sheetsSyncService.enqueueAndSyncMeasurementDeletion(recordToDelete);
    } else {
      void sheetsSyncService.enqueueAndSyncMeasurementDeletion({ id, userId: user.id });
    }
    if (selectedRecordId === id) {
      setSelectedRecordId(null);
    }
    setRecords(StorageService.getMeasurements(user.id));
  };

  const handleUpdateRecord = (updated: MeasurementRecord) => {
    setRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  };

  const handleTogglePrivacy = () => {
    handleUpdateSettings({ privacyMode: !privacyMode });
  };

  const handleSaveManualRecord = (record: MeasurementRecord) => {
    StorageService.saveMeasurement(record);
    setRecords(StorageService.getMeasurements(user.id));
    void sheetsSyncService.enqueueAndSyncMeasurement(record);
    setMetrics(record.metrics);
    setActiveTab('measure');
    setSelectedRecordId(null);
  };

  const handleSaveHabitLog = (entry: HabitLogEntry) => {
    StorageService.saveHabitLog(entry);
    setHabitLogs(StorageService.getHabitLogs(user.id));
  };

  const handleDeleteHabitLog = (id: string) => {
    StorageService.deleteHabitLog(id);
    setHabitLogs(StorageService.getHabitLogs(user.id));
  };

  const handleQuickAddWater = (amountMl: number) => {
    handleSaveHabitLog({
      id: `habit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: user.id,
      type: 'water_ml',
      value: amountMl,
      timestamp: new Date().toISOString()
    });
  };

  const handleOpenHabitModal = (type: HabitLogType, mealType?: MealType) => {
    if (mealType) setActiveMealType(mealType);
    setActiveHabitType(type);
  };

  const handleToggleHabitModule = (moduleId: HabitModuleId) => {
    const exists = enabledHabitModules.includes(moduleId);
    const next = exists
      ? enabledHabitModules.filter((m) => m !== moduleId)
      : [...enabledHabitModules, moduleId];
    setEnabledHabitModules(StorageService.setEnabledHabitModules(user.id, next));
  };

  const handleStartFasting = (planId: FastingPlanId, targetHours: number) => {
    StorageService.startFastingSession(user.id, planId, targetHours);
    setFastingSessions(StorageService.getFastingSessions(user.id));
  };

  const handleStopFasting = () => {
    StorageService.stopFastingSession(user.id);
    setFastingSessions(StorageService.getFastingSessions(user.id));
  };

  const handleSavePet = (pet: PetProfile) => {
    setPets(PetStorageService.savePet(pet));
  };

  const handleDeletePet = (petId: string) => {
    setPets(PetStorageService.deletePet(petId));
    setPetMeasurements(PetStorageService.getPetMeasurements());
  };

  const handleOpenWeighPet = (petId?: string) => {
    const resolvedId = petId ?? pets[0]?.id ?? null;
    if (resolvedId) {
      setActivePetWeighId(resolvedId);
      return;
    }
    setPetWizardInitialPetId(null);
    setIsPetWizardOpen(true);
  };

  const handleStartWeighingFlow = () => {
    setErrorMessage(null);
    setReading({ weightKg: 0, isStabilized: false });
    setWeighingFlow({ stage: 'in_progress' });
    void handleStartPassiveScan();
  };

  const handleCancelWeighingFlow = () => {
    scaleService.stopSimulation();
    void handleDisconnect();
    setWeighingFlow({ stage: 'closed' });
  };

  const handleSaveWeighingResult = (record: MeasurementRecord, openDetails = false) => {
    StorageService.saveMeasurement(record);
    setRecords(StorageService.getMeasurements(user.id));
    void sheetsSyncService.enqueueAndSyncMeasurement(record);
    setWeighingFlow({ stage: 'closed' });
    if (openDetails) {
      setSelectedRecordId(record.id);
    }
  };

  const handleSavePetWeight = (
    record: PetWeightRecord,
    options: { alsoSaveOwnerWeight: boolean }
  ) => {
    PetStorageService.savePetMeasurement(record);
    setPetMeasurements(PetStorageService.getPetMeasurements());

    if (options.alsoSaveOwnerWeight && record.ownerWeightKg > 0) {
      const measurementDate = new Date(record.timestamp);
      const calculated = calculateMetrics(record.ownerWeightKg, undefined, user, measurementDate);
      const ownerRecord: MeasurementRecord = {
        id: `rec-owner-${Date.now()}`,
        userId: user.id,
        timestamp: record.timestamp,
        metrics: calculated,
        isStabilized: true,
        notes: 'Registrado durante pesagem do pet (etapa sozinho)',
        profileSnapshot: {
          age: calculateAge(user.birthDate, measurementDate),
          heightCm: user.heightCm,
          gender: user.gender,
          targetWeightKg: user.targetWeightKg
        }
      };
      StorageService.saveMeasurement(ownerRecord);
      setRecords(StorageService.getMeasurements(user.id));
      void sheetsSyncService.enqueueAndSyncMeasurement(ownerRecord);
    }
  };

  const handleDeletePetMeasurement = (recordId: string) => {
    PetStorageService.deletePetMeasurement(recordId);
    setPetMeasurements(PetStorageService.getPetMeasurements());
  };

  const activePetForWeigh = activePetWeighId
    ? pets.find((p) => p.id === activePetWeighId) ?? null
    : null;
  const isFocusedFlow =
    weighingFlow.stage !== 'closed' || activePetForWeigh !== null || isManualWeightOpen;

  useEffect(() => {
    if (activeTab !== 'profile' && profileSubView !== 'main') {
      setProfileSubView('main');
    }
  }, [activeTab, profileSubView]);

  const backNavState: BackNavigationState = {
    activeTab,
    profileSubView,
    hasSelectedRecord: Boolean(selectedRecord),
    weighingStage: weighingFlow.stage,
    hasActivePetWeigh: Boolean(activePetForWeigh),
    isImportExportOpen,
    isBioimpedanceGuideOpen,
    isSyncModalOpen,
    isUserModalOpen,
    isTrendChartOpen,
    isActionSheetOpen,
    isManualWeightOpen,
    isPetProfileModalOpen,
    isPetWizardOpen,
    activeHabitType
  };

  const backNavStateRef = useRef<BackNavigationState>(backNavState);
  backNavStateRef.current = backNavState;
  const hasHistoryGuardRef = useRef<boolean>(false);
  const ignoringProgrammaticBackRef = useRef<boolean>(false);
  const [popTick, setPopTick] = useState<number>(0);
  const canGoBackInternally = resolveBackNavigationAction(backNavState) !== null;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.history?.pushState) return;
    if (canGoBackInternally && !hasHistoryGuardRef.current) {
      window.history.pushState({ smartScaleNavGuard: true }, '');
      hasHistoryGuardRef.current = true;
    } else if (!canGoBackInternally && hasHistoryGuardRef.current) {
      hasHistoryGuardRef.current = false;
      ignoringProgrammaticBackRef.current = true;
      window.history.back();
    }
  }, [canGoBackInternally, popTick]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      if (ignoringProgrammaticBackRef.current) {
        ignoringProgrammaticBackRef.current = false;
        return;
      }
      hasHistoryGuardRef.current = false;
      const action = resolveBackNavigationAction(backNavStateRef.current);
      if (!action) return;

      switch (action) {
        case 'close-habit-modal':
          setActiveHabitType(null);
          break;
        case 'close-pet-wizard':
          scaleService.stopSimulation();
          setIsPetWizardOpen(false);
          break;
        case 'close-pet-profile-modal':
          setIsPetProfileModalOpen(false);
          setEditingPet(null);
          break;
        case 'close-manual-weight':
          setIsManualWeightOpen(false);
          break;
        case 'close-action-sheet':
          setIsActionSheetOpen(false);
          break;
        case 'close-trend-chart':
          setIsTrendChartOpen(false);
          break;
        case 'close-user-modal':
          setIsUserModalOpen(false);
          setUserModalCreateNew(false);
          break;
        case 'close-import-export':
          setIsImportExportOpen(false);
          break;
        case 'close-bioimpedance-guide':
          setIsBioimpedanceGuideOpen(false);
          break;
        case 'close-sheets-sync':
          setIsSyncModalOpen(false);
          break;
        case 'close-weighing-flow':
          scaleService.stopSimulation();
          scaleService.disconnect();
          weighingFlowStageRef.current = 'closed';
          setWeighingFlow({ stage: 'closed' });
          break;
        case 'close-pet-weigh':
          setActivePetWeighId(null);
          break;
        case 'close-measurement-details':
          setSelectedRecordId(null);
          break;
        case 'close-profile-subview':
          setProfileSubView('main');
          break;
        case 'return-home':
          setActiveTab('measure');
          break;
      }

      setPopTick((prev) => prev + 1);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const value: AppControllerValue = {
    activeTab,
    setActiveTab,
    profileSubView,
    setProfileSubView,
    selectedRecordId,
    setSelectedRecordId,
    selectedRecord,
    latestRecord,
    weighingFlow,
    activePetWeighId,
    setActivePetWeighId,
    activePetForWeigh,
    isFocusedFlow,
    isImportExportOpen,
    setIsImportExportOpen,
    isBioimpedanceGuideOpen,
    setIsBioimpedanceGuideOpen,
    isSyncModalOpen,
    setIsSyncModalOpen,
    isUserModalOpen,
    setIsUserModalOpen,
    userModalCreateNew,
    setUserModalCreateNew,
    isTrendChartOpen,
    setIsTrendChartOpen,
    isActionSheetOpen,
    setIsActionSheetOpen,
    isManualWeightOpen,
    setIsManualWeightOpen,
    isPetProfileModalOpen,
    setIsPetProfileModalOpen,
    editingPet,
    setEditingPet,
    isPetWizardOpen,
    setIsPetWizardOpen,
    petWizardInitialPetId,
    activeHabitType,
    setActiveHabitType,
    activeMealType,
    users,
    setUsers,
    user,
    settings,
    privacyMode,
    records,
    habitLogs,
    fastingSessions,
    enabledHabitModules,
    pets,
    petMeasurements,
    syncStatus,
    status,
    reading,
    metrics,
    deviceName: scaleService.getDeviceName(),
    diagnosticPackets,
    clearDiagnosticPackets: () => setDiagnosticPackets([]),
    errorMessage,
    isPassiveScanSupported,
    otaVersionInfo,
    otaStatus,
    otaResult,
    handleCheckUpdates,
    handleStartPassiveScan,
    handleConnect,
    handleDisconnect,
    handleSimulate,
    handleSaveUser,
    handleSelectUser,
    handleDeleteUser,
    handleUpdateSettings,
    handleImportComplete,
    handleSyncDataChanged,
    handleDeleteRecord,
    handleUpdateRecord,
    handleTogglePrivacy,
    handleSaveManualRecord,
    handleSaveHabitLog,
    handleDeleteHabitLog,
    handleQuickAddWater,
    handleOpenHabitModal,
    handleToggleHabitModule,
    handleStartFasting,
    handleStopFasting,
    handleSavePet,
    handleDeletePet,
    handleOpenWeighPet,
    handleStartWeighingFlow,
    handleCancelWeighingFlow,
    handleSaveWeighingResult,
    handleSavePetWeight,
    handleDeletePetMeasurement
  };

  return (
    <AppControllerContext.Provider value={value}>
      {children}
    </AppControllerContext.Provider>
  );
};

export const useAppController = (): AppControllerValue => {
  const ctx = useContext(AppControllerContext);
  if (!ctx) {
    throw new Error('useAppController deve ser usado dentro de <AppProvider>.');
  }
  return ctx;
};
