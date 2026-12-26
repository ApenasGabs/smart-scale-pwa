import React from 'react';
import { UserModal } from './UserModal';
import { TrendChartModal } from './TrendChartModal';
import { QuickActionSheet } from './QuickActionSheet';
import { PetProfileModal } from './PetProfileModal';
import { PetWeighWizardModal } from './PetWeighWizardModal';
import { ManualWeightModal } from './ManualWeightModal';
import { HabitQuickLogModal } from './HabitQuickLogModal';
import { StorageService } from '../services/storage';
import { scaleService } from '../services/bluetooth';
import { useAppController } from '../context/AppControllerContext';

export const AppModals: React.FC = () => {
  const {
    user,
    records,
    settings,
    privacyMode,
    pets,
    status,
    reading,
    isPassiveScanSupported,
    latestRecord,
    fastingSessions,
    isUserModalOpen,
    setIsUserModalOpen,
    userModalCreateNew,
    setUserModalCreateNew,
    setUsers,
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
    setIsImportExportOpen,
    handleSelectUser,
    handleSaveUser,
    handleOpenWeighPet,
    handleSavePet,
    handleDeletePet,
    handleStartPassiveScan,
    handleConnect,
    handleSavePetWeight,
    handleSaveManualRecord,
    handleSaveHabitLog,
    handleStartFasting,
    handleStopFasting
  } = useAppController();

  return (
    <>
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

      <TrendChartModal
        isOpen={isTrendChartOpen}
        records={records}
        privacyMode={privacyMode}
        weightUnit={settings.weightUnit}
        defaultPeriod={settings.defaultChartPeriod}
        onClose={() => setIsTrendChartOpen(false)}
      />

      <QuickActionSheet
        isOpen={isActionSheetOpen}
        onClose={() => setIsActionSheetOpen(false)}
        onManualWeight={() => setIsManualWeightOpen(true)}
        onWeighPet={() => handleOpenWeighPet()}
        onImportOkok={() => setIsImportExportOpen(true)}
      />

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

      <ManualWeightModal
        isOpen={isManualWeightOpen}
        user={user}
        defaultWeightKg={latestRecord?.metrics.weightKg ?? user.targetWeightKg}
        weightUnit={settings.weightUnit}
        onClose={() => setIsManualWeightOpen(false)}
        onSaveRecord={handleSaveManualRecord}
      />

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
    </>
  );
};
