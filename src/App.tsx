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
import { HistoryView } from './components/HistoryView';
import { ReportView } from './components/ReportView';
import { MeasurementDetails } from './components/MeasurementDetails';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { UserAvatar } from './components/UserAvatar';
import { UserModal } from './components/UserModal';
import { SheetsSyncModal } from './components/SheetsSyncModal';
import { ImportExportView } from './components/ImportExportView';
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
  AlertCircle,
  ChevronDown,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  RefreshCw,
  ShieldCheck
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
  const [isImportExportOpen, setIsImportExportOpen] = useState(false);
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
    const recordToDelete =
      records.find((r) => r.id === id) ??
      StorageService.getMeasurements().find((r) => r.id === id);
    StorageService.deleteMeasurement(id);
    void PhotoStorageService.deletePhoto(id).catch(() => {});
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

  if (isImportExportOpen) {
    return (
      <ImportExportView
        user={user}
        recordsCount={records.length}
        onBack={() => setIsImportExportOpen(false)}
        onImportComplete={handleImportComplete}
      />
    );
  }

  if (isSyncModalOpen) {
    return (
      <SheetsSyncModal
        isOpen={isSyncModalOpen}
        status={syncStatus}
        userName={user.name}
        recordsCount={records.length}
        onClose={() => setIsSyncModalOpen(false)}
        onSyncDataChanged={handleSyncDataChanged}
      />
    );
  }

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
      {/* Home Top Bar (apenas na aba Início, integrado ao fundo conforme protótipo 01/03) */}
      {!isFocusedFlow && activeTab === 'measure' && !selectedRecord && (
      <header className="px-4 pt-3 pb-1">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              setUserModalCreateNew(false);
              setIsUserModalOpen(true);
            }}
            aria-label={`Perfil: ${user.name}`}
            title={user.name}
            className="min-h-[44px] pl-1.5 pr-3 py-1 inline-flex items-center gap-2 text-left bg-surface border border-border text-text-primary hover:opacity-85 transition-opacity min-w-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <UserAvatar user={user} size="sm" />
            <span className="text-base font-bold text-text-primary truncate max-w-[150px] sm:max-w-[220px]">
              {user.name}
            </span>
            <ChevronDown className="w-4 h-4 text-text-muted shrink-0" strokeWidth={2} />
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsSyncModalOpen(true)}
              aria-label="Sincronização Google Sheets"
              title="Sincronização Google Sheets (Offline-first)"
              className="relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface border border-border text-text-secondary hover:text-text-primary hover:bg-bg-app transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {syncStatus.kind === 'syncing' ? (
                <RefreshCw className="w-5 h-5 animate-spin text-brand" strokeWidth={2} />
              ) : syncStatus.kind === 'error' ? (
                <AlertCircle className="w-5 h-5 text-danger" strokeWidth={2} />
              ) : syncStatus.kind === 'unconfigured' ? (
                <CloudOff className="w-5 h-5" strokeWidth={2} />
              ) : (
                <Cloud className="w-5 h-5" strokeWidth={2} />
              )}
              {(syncStatus.kind === 'synced' || syncStatus.kind === 'pending' || syncStatus.kind === 'error') && (
                <span
                  aria-hidden="true"
                  className={`absolute top-2.5 right-2.5 w-2 h-2 rounded-full ${
                    syncStatus.kind === 'error'
                      ? 'bg-danger'
                      : syncStatus.kind === 'pending'
                        ? 'bg-warning'
                        : 'bg-success'
                  }`}
                />
              )}
            </button>

            <button
              type="button"
              onClick={handleTogglePrivacy}
              aria-label={privacyMode ? 'Mostrar valores de peso' : 'Ocultar valores de peso'}
              aria-pressed={privacyMode}
              data-testid="privacy-toggle"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface border border-border text-text-secondary hover:text-text-primary hover:bg-bg-app transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {privacyMode ? (
                <EyeOff className="w-5 h-5" strokeWidth={2} />
              ) : (
                <Eye className="w-5 h-5" strokeWidth={2} />
              )}
            </button>
          </div>
        </div>
      </header>
      )}

      {/* Main Content Container */}
      <main className="max-w-3xl w-full mx-auto p-4 flex-1">
        {!isFocusedFlow && (
          <NativeUpdateBanner otaResult={otaResult} />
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
              <HistoryView
                records={records}
                weightUnit={settings.weightUnit}
                onSelectRecord={(rec) => setSelectedRecordId(rec.id)}
                onStartWeighing={() => setActiveTab('measure')}
              />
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
                onOpenImportExport={() => setIsImportExportOpen(true)}
                onOpenSheetsSync={() => setIsSyncModalOpen(true)}
              />
            )}

            {activeTab === 'report' && (
              <ReportView
                records={records}
                user={user}
                weightUnit={settings.weightUnit}
                onGoHome={() => setActiveTab('measure')}
              />
            )}

            {activeTab === 'about' && (
              <div className="p-6 bg-surface glass-surface border border-border rounded-2xl space-y-5 animate-fade-in text-sm text-text-secondary">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-brand-tint text-brand dark:text-text-primary rounded-2xl">
                    <ShieldCheck className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-text-primary">Privacidade & Código Aberto</h3>
                    <p className="text-xs text-text-muted">Alternativa livre e sem rastreamento ao app OKOK</p>
                  </div>
                </div>

                <div className="space-y-3 leading-relaxed text-xs">
                  <p>
                    O <strong>SmartScale PWA</strong> foi desenvolvido para conectar diretamente a balanças corporais inteligentes baseadas no protocolo <strong>Chipsea / OKOK</strong> através da <strong>Web Bluetooth API</strong>.
                  </p>
                  <div className="p-3.5 bg-bg-app border border-border rounded-xl space-y-1.5">
                    <h4 className="font-semibold text-text-primary text-xs">Diferenciais e Garantias:</h4>
                    <ul className="list-disc list-inside space-y-1 text-text-secondary">
                      <li><strong>Zero Anúncios:</strong> Sem telas de publicidade ou cadastros forçados.</li>
                      <li><strong>100% Offline:</strong> Todos os seus dados corporais permanecem salvos apenas no seu navegador.</li>
                      <li><strong>Algoritmos do openScale:</strong> Modelos matemáticos de Deurenberg, Kushner e Mifflin-St Jeor para cálculo preciso de gordura, água e massa magra.</li>
                      <li><strong>Exportação Livre:</strong> Exporte seu histórico em formato CSV compatível com o openScale a qualquer momento.</li>
                    </ul>
                  </div>
                </div>

                <div className="pt-3 border-t border-border flex items-center justify-between text-xs text-text-muted">
                  <span>Licença GNU GPLv3</span>
                  <a
                    href="https://github.com/ApenasGabs/smart-scale-pwa"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-brand dark:text-text-primary hover:opacity-80 font-semibold"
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
        onImportOkok={() => setIsImportExportOpen(true)}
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
