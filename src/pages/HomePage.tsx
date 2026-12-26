import React from 'react';
import {
  AlertCircle,
  ChevronDown,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  RefreshCw
} from 'lucide-react';
import { DashboardHome } from '../components/DashboardHome';
import { NativeUpdateBanner } from '../components/NativeUpdateBanner';
import { PageContainer } from '../components/PageContainer';
import { UserAvatar } from '../components/UserAvatar';
import { useAppController } from '../context/AppControllerContext';

export const HomePage: React.FC = () => {
  const {
    user,
    records,
    habitLogs,
    fastingSessions,
    enabledHabitModules,
    privacyMode,
    status,
    reading,
    metrics,
    deviceName,
    isPassiveScanSupported,
    errorMessage,
    diagnosticPackets,
    settings,
    syncStatus,
    otaResult,
    isFocusedFlow,
    pets,
    petMeasurements,
    setUserModalCreateNew,
    setIsUserModalOpen,
    setIsSyncModalOpen,
    setActiveTab,
    setSelectedRecordId,
    setIsTrendChartOpen,
    setIsActionSheetOpen,
    setEditingPet,
    setIsPetProfileModalOpen,
    clearDiagnosticPackets,
    handleTogglePrivacy,
    handleStartWeighingFlow,
    handleStartPassiveScan,
    handleConnect,
    handleDisconnect,
    handleSimulate,
    handleToggleHabitModule,
    handleQuickAddWater,
    handleOpenHabitModal,
    handleDeleteHabitLog,
    handleStartFasting,
    handleStopFasting,
    handleOpenWeighPet,
    handleDeletePetMeasurement
  } = useAppController();

  return (
    <>
      {!isFocusedFlow && (
      <header className="pt-3 pb-1">
        <PageContainer className="flex items-center justify-between gap-2 min-w-0">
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
              {(syncStatus.kind === 'synced' ||
                syncStatus.kind === 'pending' ||
                syncStatus.kind === 'error') && (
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
        </PageContainer>
      </header>
      )}

      <PageContainer as="main" className="py-4 flex-1">
        {!isFocusedFlow && <NativeUpdateBanner otaResult={otaResult} />}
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
          deviceName={deviceName}
          isPassiveScanSupported={isPassiveScanSupported}
          errorMessage={errorMessage}
          diagnosticPackets={diagnosticPackets}
          weightUnit={settings.weightUnit}
          heightUnit={settings.heightUnit}
          defaultChartPeriod={settings.defaultChartPeriod}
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
          onClearDiagnostics={clearDiagnosticPackets}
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
      </PageContainer>
    </>
  );
};
