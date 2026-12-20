import React, { useState, useEffect, useRef } from 'react';
import {
  AppSettings,
  UserProfile,
  BluetoothStatus,
  BluetoothReading,
  BodyMetrics,
  MeasurementRecord,
  BleDiagnosticPacket,
  FastingPlanId,
  FastingSession,
  HabitLogEntry,
  HabitLogType,
  HabitModuleId,
  MealType,
  PetProfile,
  PetWeightRecord,
  SyncStatus
} from './types';
import { OkokImportResult, StorageService } from './services/storage';
import { PetStorageService } from './services/petStorage';
import { applyThemeToDocument, subscribeToSystemTheme } from './services/theme';
import { PhotoStorageService } from './services/photoStorage';
import { calculateAge, calculateMetrics } from './services/bioimpedance';
import { BluetoothScaleService, scaleService } from './services/bluetooth';
import { DashboardHome } from './components/DashboardHome';
import { TrendChartModal } from './components/TrendChartModal';
import { BottomNav } from './components/BottomNav';
import { QuickActionSheet } from './components/QuickActionSheet';
import { ManualWeightModal } from './components/ManualWeightModal';
import { PetProfileModal } from './components/PetProfileModal';
import { PetWeighWizardModal } from './components/PetWeighWizardModal';
import { WeighingInProgressView } from './components/WeighingInProgressView';
import { WeighingResultView } from './components/WeighingResultView';
import { PetWeighView } from './components/PetWeighView';
import { HabitModalMode, HabitQuickLogModal } from './components/HabitQuickLogModal';
import { sheetsSyncService } from './services/sheetsSync';
import { HistoryList } from './components/HistoryList';
import { MeasurementDetails } from './components/MeasurementDetails';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { UserAvatar } from './components/UserAvatar';
import { UserModal } from './components/UserModal';
import { SheetsSyncModal } from './components/SheetsSyncModal';
import { PwaInstallBanner } from './components/PwaInstallBanner';
import { NativeUpdateBanner } from './components/NativeUpdateBanner';
import { syncReminderNotifications } from './services/notifications';
import {
  checkAndApplyOtaUpdate,
  getCurrentOtaVersionInfo,
  OtaCheckResult,
  OtaUpdateStatus,
  OtaVersionInfo
} from './services/otaUpdater';
import {
  ArrowLeft,
  Info,
  ShieldCheck,
  Radio,
  Cloud,
  CloudOff,
  RefreshCw,
  AlertCircle
} from 'lucide-react';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'measure' | 'history' | 'report' | 'about' | 'profile'>('measure');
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
  const [weighingFlow, setWeighingFlow] = useState<
    | { stage: 'closed' }
    | { stage: 'in_progress' }
    | { stage: 'result'; record: MeasurementRecord }
  >({ stage: 'closed' });
  const weighingFlowStageRef = useRef<'closed' | 'in_progress' | 'result'>('closed');
  const [activePetWeighId, setActivePetWeighId] = useState<string | null>(null);
  const [activeHabitType, setActiveHabitType] = useState<HabitModalMode>(null);
  const [activeMealType, setActiveMealType] = useState<MealType>('lunch');
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(sheetsSyncService.getStatus());
  const [status, setStatus] = useState<BluetoothStatus>(scaleService.getStatus());
  const [reading, setReading] = useState<BluetoothReading>({ weightKg: 0, isStabilized: false });
  const [metrics, setMetrics] = useState<BodyMetrics | null>(null);
  const [records, setRecords] = useState<MeasurementRecord[]>(StorageService.getMeasurements(user.id));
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
        const calculated = calculateMetrics(newReading.weightKg, newReading.impedanceOhms, user, measurementDate);
        setMetrics(calculated);

        // Se o peso estabilizou e não foi salvo nos últimos 5 segundos
        if (newReading.isStabilized && (now - lastSavedTimestampRef.current > 5000)) {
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
    applyThemeToDocument(settings.themeMode);
    return subscribeToSystemTheme(settings.themeMode, () => {
      // Tema aplicado diretamente no documento
    });
  }, [settings.themeMode]);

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
    // Recalcular métricas se já houver leitura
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
    StorageService.deleteMeasurement(id);
    void PhotoStorageService.deletePhoto(id).catch(() => {});
    if (selectedRecordId === id) {
      setSelectedRecordId(null);
    }
    setRecords(StorageService.getMeasurements(user.id));
  };

  const handleDeleteRecords = (ids: string[]) => {
    if (ids.length === 0) return;
    StorageService.deleteMeasurements(ids);
    ids.forEach((id) => {
      void PhotoStorageService.deletePhoto(id).catch(() => {});
    });
    if (selectedRecordId && ids.includes(selectedRecordId)) {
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
    weighingFlow.stage !== 'closed' ||
    activePetForWeigh !== null ||
    isManualWeightOpen;

  return (
    <div
      className={`min-h-screen overflow-x-clip bg-bg-app text-text-primary flex flex-col justify-between ${
        isFocusedFlow ? 'pb-4' : 'pb-24'
      } selection:bg-brand selection:text-on-brand transition-colors duration-200`}
    >
      {/* Top Navbar */}
      {!isFocusedFlow && (
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 px-3 sm:px-4 py-2.5 sm:py-3 transition-colors">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="w-9 h-9 shrink-0 rounded-xl bg-gradient-to-tr from-brand-600 to-brand-400 flex items-center justify-center text-slate-950 shadow-md shadow-brand-500/20">
              <Radio className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-1.5 truncate">
                <span className="truncate">SmartScale</span>
                <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-brand-500/20 text-brand-700 dark:text-brand-400 border border-brand-500/30">PWA</span>
              </h1>
              <p className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 truncate">Bioimpedância & Web Bluetooth</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsSyncModalOpen(true)}
              aria-label="Sincronização Google Sheets"
              title="Sincronização Google Sheets (Offline-first)"
              className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-2 sm:py-1.5 text-xs font-semibold rounded-xl border transition-colors ${
                syncStatus.kind === 'error'
                  ? 'bg-rose-500/10 border-rose-500/40 text-rose-300 hover:bg-rose-500/20'
                  : syncStatus.kind === 'pending'
                    ? 'bg-amber-500/10 border-amber-500/40 text-amber-300 hover:bg-amber-500/20'
                    : syncStatus.kind === 'synced'
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/20'
                      : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
              }`}
            >
              {syncStatus.kind === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-brand-400" />
              ) : syncStatus.kind === 'error' ? (
                <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
              ) : syncStatus.kind === 'unconfigured' ? (
                <CloudOff className="w-3.5 h-3.5 text-slate-400" />
              ) : (
                <Cloud className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">Sheets</span>
              {syncStatus.pendingCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-200 text-[10px] font-mono">
                  {syncStatus.pendingCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedRecordId(null);
                setActiveTab((prev) => (prev === 'about' ? 'measure' : 'about'));
              }}
              aria-label="Sobre o SmartScale"
              title="Sobre e Privacidade"
              className={`p-2 rounded-xl border transition-colors ${
                activeTab === 'about'
                  ? 'bg-brand-500/15 border-brand-500/40 text-brand-300'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
              }`}
            >
              <Info className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setUserModalCreateNew(false);
                setIsUserModalOpen(true);
              }}
              aria-label={`Perfil: ${user.name}`}
              title={user.name}
              className="flex items-center gap-2 px-1.5 sm:px-2.5 py-1 sm:py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 rounded-xl border border-slate-300 dark:border-slate-700 transition-colors"
            >
              <UserAvatar user={user} size="sm" />
              <span className="hidden sm:inline max-w-[90px] truncate">{user.name}</span>
            </button>
          </div>
        </div>
      </header>
      )}

      {/* Main Content Container */}
      <main className="max-w-3xl w-full mx-auto p-4 flex-1">
        {!isFocusedFlow && (
          <>
            <PwaInstallBanner />
            <NativeUpdateBanner otaResult={otaResult} />
          </>
        )}

        {weighingFlow.stage === 'in_progress' ? (
          <WeighingInProgressView
            status={status}
            reading={reading}
            deviceName={scaleService.getDeviceName()}
            weightUnit={settings.weightUnit}
            errorMessage={errorMessage}
            onCancel={handleCancelWeighingFlow}
            onManualFallback={() => {
              handleCancelWeighingFlow();
              setIsManualWeightOpen(true);
            }}
          />
        ) : weighingFlow.stage === 'result' ? (
          <WeighingResultView
            record={weighingFlow.record}
            previousRecord={latestRecord}
            recentRecords={records}
            deviceName={scaleService.getDeviceName()}
            weightUnit={settings.weightUnit}
            onSave={() => handleSaveWeighingResult(weighingFlow.record, false)}
            onDiscard={handleCancelWeighingFlow}
            onViewAllMetrics={() => handleSaveWeighingResult(weighingFlow.record, true)}
          />
        ) : activePetForWeigh ? (
          <PetWeighView
            pet={activePetForWeigh}
            previousRecord={
              petMeasurements.find((r) => r.petId === activePetForWeigh.id) ?? null
            }
            defaultOwnerWeightKg={latestRecord?.metrics.weightKg}
            weightUnit={settings.weightUnit}
            onBack={() => setActivePetWeighId(null)}
            onSavePetWeight={(record, options) => {
              handleSavePetWeight(record, options);
              setActivePetWeighId(null);
            }}
          />
        ) : selectedRecord ? (
          <MeasurementDetails
            record={selectedRecord}
            allRecords={records}
            user={user}
            weightUnit={settings.weightUnit}
            heightUnit={settings.heightUnit}
            onBack={() => setSelectedRecordId(null)}
            onUpdateRecord={handleUpdateRecord}
            onDeleteRecord={handleDeleteRecord}
            onSelectRecord={(rec) => setSelectedRecordId(rec.id)}
          />
        ) : (
          <>
            {/* Tab Contents */}
            {activeTab === 'measure' && (
              <DashboardHome
                user={user}
                records={records}
                habitLogs={habitLogs}
                fastingSessions={fastingSessions}
                enabledHabitModules={enabledHabitModules}
                privacyMode={privacyMode}
                status={status}
                reading={reading}
                metrics={metrics}
                deviceName={scaleService.getDeviceName()}
                isPassiveScanSupported={isPassiveScanSupported}
                errorMessage={errorMessage}
                diagnosticPackets={diagnosticPackets}
                weightUnit={settings.weightUnit}
                heightUnit={settings.heightUnit}
                onTogglePrivacy={handleTogglePrivacy}
                onOpenHistory={() => setActiveTab('history')}
                onSelectRecord={(rec) => setSelectedRecordId(rec.id)}
                onOpenTrendChart={() => setIsTrendChartOpen(true)}
                onOpenMoreActions={() => setIsActionSheetOpen(true)}
                onStartWeighing={handleStartWeighingFlow}
                onStartPassiveScan={handleStartPassiveScan}
                onConnectGatt={handleConnect}
                onDisconnect={handleDisconnect}
                onSimulate={handleSimulate}
                onClearDiagnostics={() => setDiagnosticPackets([])}
                onToggleHabitModule={handleToggleHabitModule}
                onQuickAddWater={handleQuickAddWater}
                onOpenHabitModal={handleOpenHabitModal}
                onDeleteHabitLog={handleDeleteHabitLog}
                onStartFasting={handleStartFasting}
                onStopFasting={handleStopFasting}
                pets={pets}
                petMeasurements={petMeasurements}
                onAddPet={() => {
                  setEditingPet(null);
                  setIsPetProfileModalOpen(true);
                }}
                onEditPet={(pet) => {
                  setEditingPet(pet);
                  setIsPetProfileModalOpen(true);
                }}
                onWeighPet={handleOpenWeighPet}
                onDeletePetMeasurement={handleDeletePetMeasurement}
              />
            )}

            {activeTab === 'history' && (
              <div className="space-y-4 animate-fade-in">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setActiveTab('measure')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                  >
                    <ArrowLeft className="w-4 h-4" /> Voltar ao Início
                  </button>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {records.length} {records.length === 1 ? 'registro' : 'registros'}
                  </span>
                </div>
                <HistoryList
                  records={records}
                  user={user}
                  weightUnit={settings.weightUnit}
                  heightUnit={settings.heightUnit}
                  onDelete={handleDeleteRecord}
                  onDeleteMany={handleDeleteRecords}
                  onSelectRecord={(rec) => setSelectedRecordId(rec.id)}
                  onImportComplete={handleImportComplete}
                />
              </div>
            )}

            {activeTab === 'profile' && (
              <ProfileSettingsView
                user={user}
                users={users}
                records={records}
                settings={settings}
                onEditActiveProfile={() => {
                  setUserModalCreateNew(false);
                  setIsUserModalOpen(true);
                }}
                onAddFamilyMember={() => {
                  setUserModalCreateNew(true);
                  setIsUserModalOpen(true);
                }}
                onSelectUser={handleSelectUser}
                onDeleteUser={handleDeleteUser}
                onUpdateSettings={handleUpdateSettings}
                otaVersionInfo={otaVersionInfo}
                otaStatus={otaStatus}
                otaResult={otaResult}
                onCheckUpdates={handleCheckUpdates}
                pets={pets}
                syncStatus={syncStatus}
                status={status}
                reading={reading}
                deviceName={scaleService.getDeviceName()}
                isPassiveScanSupported={isPassiveScanSupported}
                errorMessage={errorMessage}
                diagnosticPackets={diagnosticPackets}
                onStartPassiveScan={handleStartPassiveScan}
                onConnectGatt={handleConnect}
                onDisconnect={handleDisconnect}
                onSimulate={handleSimulate}
                onClearDiagnostics={() => setDiagnosticPackets([])}
                petMeasurements={petMeasurements}
                privacyMode={privacyMode}
                onAddPet={() => {
                  setEditingPet(null);
                  setIsPetProfileModalOpen(true);
                }}
                onEditPet={(pet) => {
                  setEditingPet(pet);
                  setIsPetProfileModalOpen(true);
                }}
                onWeighPet={(petId) => handleOpenWeighPet(petId)}
                onOpenImportExport={() => {
                  setSelectedRecordId(null);
                  setActiveTab('history');
                }}
                onOpenSheetsSync={() => setIsSyncModalOpen(true)}
              />
            )}

            {activeTab === 'report' && (
              latestRecord ? (
                <MeasurementDetails
                  record={latestRecord}
                  allRecords={records}
                  user={user}
                  weightUnit={settings.weightUnit}
                  heightUnit={settings.heightUnit}
                  onBack={() => setActiveTab('measure')}
                  onUpdateRecord={handleUpdateRecord}
                  onDeleteRecord={handleDeleteRecord}
                  onSelectRecord={(rec) => setSelectedRecordId(rec.id)}
                />
              ) : (
                <div className="p-6 bg-surface border border-border rounded-2xl text-center space-y-4 animate-fade-in">
                  <p className="text-sm text-text-secondary">
                    Nenhuma medição registrada ainda para gerar o relatório.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('measure')}
                    className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-xl bg-brand text-on-brand text-sm font-semibold"
                  >
                    Voltar ao Início
                  </button>
                </div>
              )
            )}

            {activeTab === 'about' && (
              <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-5 animate-fade-in text-sm text-slate-700 dark:text-slate-300">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-brand-500/10 text-brand-600 dark:text-brand-400 rounded-2xl">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">Privacidade & Código Aberto</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Alternativa livre e sem rastreamento ao app OKOK</p>
                  </div>
                </div>

                <div className="space-y-3 leading-relaxed text-xs">
                  <p>
                    O <strong>SmartScale PWA</strong> foi desenvolvido para conectar diretamente a balanças corporais inteligentes baseadas no protocolo <strong>Chipsea / OKOK</strong> através da <strong>Web Bluetooth API</strong>.
                  </p>
                  <div className="p-3.5 bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-xl space-y-1.5">
                    <h4 className="font-semibold text-slate-900 dark:text-white text-xs">Diferenciais e Garantias:</h4>
                    <ul className="list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                      <li><strong>Zero Anúncios:</strong> Sem telas de publicidade ou cadastros forçados.</li>
                      <li><strong>100% Offline:</strong> Todos os seus dados corporais permanecem salvos apenas no seu navegador.</li>
                      <li><strong>Algoritmos do openScale:</strong> Modelos matemáticos de Deurenberg, Kushner e Mifflin-St Jeor para cálculo preciso de gordura, água e massa magra.</li>
                      <li><strong>Exportação Livre:</strong> Exporte seu histórico em formato CSV compatível com o openScale a qualquer momento.</li>
                    </ul>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                  <span>Licença GNU GPLv3</span>
                  <a
                    href="https://github.com/ApenasGabs/smart-scale-pwa"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-brand-400 hover:text-brand-300 font-semibold"
                  >
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                      <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/>
                    </svg>
                    Repositório no GitHub
                  </a>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* User Modal */}
      <UserModal
        user={user}
        isOpen={isUserModalOpen}
        initialCreateNew={userModalCreateNew}
        weightUnit={settings.weightUnit}
        heightUnit={settings.heightUnit}
        onClose={() => {
          setIsUserModalOpen(false);
          setUserModalCreateNew(false);
        }}
        onSelectUser={handleSelectUser}
        onSave={handleSaveUser}
        onUsersChanged={() => setUsers(StorageService.getUsers())}
      />

      {/* Trend Chart Modal */}
      <TrendChartModal
        isOpen={isTrendChartOpen}
        records={records}
        privacyMode={privacyMode}
        weightUnit={settings.weightUnit}
        onClose={() => setIsTrendChartOpen(false)}
      />

      {/* Quick Action Sheet / Outras formas de registrar */}
      <QuickActionSheet
        isOpen={isActionSheetOpen}
        onClose={() => setIsActionSheetOpen(false)}
        onManualWeight={() => setIsManualWeightOpen(true)}
        onWeighPet={() => handleOpenWeighPet()}
        onImportOkok={() => {
          setSelectedRecordId(null);
          setActiveTab('history');
        }}
      />

      {/* Pet Profile & Reminder Modal */}
      <PetProfileModal
        isOpen={isPetProfileModalOpen}
        pet={editingPet}
        weightUnit={settings.weightUnit}
        onClose={() => {
          setIsPetProfileModalOpen(false);
          setEditingPet(null);
        }}
        onSave={handleSavePet}
        onDelete={handleDeletePet}
      />

      {/* Pet Weigh Wizard (2-step Tare) */}
      <PetWeighWizardModal
        isOpen={isPetWizardOpen}
        pets={pets}
        initialPetId={petWizardInitialPetId}
        user={user}
        status={status}
        reading={reading}
        isPassiveScanSupported={isPassiveScanSupported}
        weightUnit={settings.weightUnit}
        onClose={() => {
          scaleService.stopSimulation();
          setIsPetWizardOpen(false);
        }}
        onStartPassiveScan={handleStartPassiveScan}
        onConnectGatt={handleConnect}
        onSimulateWeight={(targetKg) => scaleService.startSimulation(targetKg)}
        onCreatePet={handleSavePet}
        onSavePetWeight={handleSavePetWeight}
      />

      {/* Manual Weight Modal */}
      <ManualWeightModal
        isOpen={isManualWeightOpen}
        user={user}
        defaultWeightKg={latestRecord?.metrics.weightKg ?? user.targetWeightKg}
        weightUnit={settings.weightUnit}
        onClose={() => setIsManualWeightOpen(false)}
        onSaveRecord={handleSaveManualRecord}
      />

      {/* Habit Quick Log Modal */}
      <HabitQuickLogModal
        habitType={activeHabitType}
        initialMealType={activeMealType}
        userId={user.id}
        heightUnit={settings.heightUnit}
        activeFast={fastingSessions.find((s) => s.status === 'active') ?? null}
        onClose={() => setActiveHabitType(null)}
        onSaveHabit={handleSaveHabitLog}
        onStartFasting={handleStartFasting}
        onStopFasting={handleStopFasting}
      />

      {/* Google Sheets Sync Modal */}
      <SheetsSyncModal
        isOpen={isSyncModalOpen}
        status={syncStatus}
        onClose={() => setIsSyncModalOpen(false)}
        onSyncDataChanged={handleSyncDataChanged}
      />

      {/* Bottom Navigation Bar */}
      {!isFocusedFlow && (
      <BottomNav
        activeSection={
          activeTab === 'profile'
            ? 'profile'
            : activeTab === 'report'
              ? 'report'
              : activeTab === 'history' || Boolean(selectedRecord)
                ? 'history'
                : 'home'
        }
        onSelectHome={() => {
          setSelectedRecordId(null);
          setActiveTab('measure');
        }}
        onOpenHistory={() => {
          setSelectedRecordId(null);
          setActiveTab('history');
        }}
        onOpenReport={() => {
          setSelectedRecordId(null);
          setActiveTab('report');
        }}
        onOpenProfile={() => {
          setSelectedRecordId(null);
          setActiveTab('profile');
        }}
      />
      )}
    </div>
  );
};

export default App;
