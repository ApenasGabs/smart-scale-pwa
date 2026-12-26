import React from 'react';
import { AppProvider, useAppController } from './context/AppControllerContext';
import { AppModals } from './components/AppModals';
import { BottomNav } from './components/BottomNav';
import { AppRoutes, isFullscreenRoute, resolveActiveRoute } from './routes';

const AppShell: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    selectedRecord,
    setSelectedRecordId,
    weighingFlow,
    activePetForWeigh,
    isFocusedFlow,
    isImportExportOpen,
    isBioimpedanceGuideOpen,
    isSyncModalOpen
  } = useAppController();

  const activeRoute = resolveActiveRoute({
    activeTab,
    hasSelectedRecord: Boolean(selectedRecord),
    weighingStage: weighingFlow.stage,
    hasActivePetWeigh: Boolean(activePetForWeigh),
    isImportExportOpen,
    isBioimpedanceGuideOpen,
    isSyncModalOpen
  });

  if (isFullscreenRoute(activeRoute)) {
    return <AppRoutes route={activeRoute} />;
  }

  return (
    <div
      className={`min-h-screen overflow-x-clip bg-bg-app text-text-primary flex flex-col justify-between ${
        isFocusedFlow
          ? 'pb-[calc(1rem+env(safe-area-inset-bottom))]'
          : 'pb-[calc(6rem+env(safe-area-inset-bottom))]'
      } selection:bg-brand selection:text-on-brand transition-colors duration-200`}
    >
      <AppRoutes route={activeRoute} />

      <AppModals />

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

export const App: React.FC = () => (
  <AppProvider>
    <AppShell />
  </AppProvider>
);

export default App;
