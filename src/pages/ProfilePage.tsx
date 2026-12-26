import React from 'react';
import { ProfileSettingsView } from '../components/ProfileSettingsView';
import { useAppController } from '../context/AppControllerContext';

export const ProfilePage: React.FC = () => {
  const {
    user,
    users,
    records,
    settings,
    otaVersionInfo,
    otaStatus,
    otaResult,
    pets,
    petMeasurements,
    syncStatus,
    status,
    reading,
    deviceName,
    isPassiveScanSupported,
    errorMessage,
    diagnosticPackets,
    privacyMode,
    setUserModalCreateNew,
    setIsUserModalOpen,
    setEditingPet,
    setIsPetProfileModalOpen,
    setIsImportExportOpen,
    setIsBioimpedanceGuideOpen,
    setIsSyncModalOpen,
    profileSubView,
    setProfileSubView,
    clearDiagnosticPackets,
    handleSelectUser,
    handleDeleteUser,
    handleUpdateSettings,
    handleCheckUpdates,
    handleStartPassiveScan,
    handleConnect,
    handleDisconnect,
    handleSimulate,
    handleOpenWeighPet
  } = useAppController();

  return (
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
      deviceName={deviceName}
      isPassiveScanSupported={isPassiveScanSupported}
      errorMessage={errorMessage}
      diagnosticPackets={diagnosticPackets}
      onStartPassiveScan={handleStartPassiveScan}
      onConnectGatt={handleConnect}
      onDisconnect={handleDisconnect}
      onSimulate={handleSimulate}
      onClearDiagnostics={clearDiagnosticPackets}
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
      onOpenBioimpedanceGuide={() => setIsBioimpedanceGuideOpen(true)}
      onOpenSheetsSync={() => setIsSyncModalOpen(true)}
      subView={profileSubView}
      onSubViewChange={setProfileSubView}
    />
  );
};
