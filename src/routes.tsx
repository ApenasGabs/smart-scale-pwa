import React from 'react';
import {
  AboutPage,
  BioimpedanceGuidePage,
  HistoryPage,
  HomePage,
  ImportExportPage,
  MeasurementDetailsPage,
  PetWeighPage,
  ProfilePage,
  ReportPage,
  WeighingPage
} from './pages';
import { NativeUpdateBanner } from './components/NativeUpdateBanner';
import { PageContainer } from './components/PageContainer';
import { SheetsSyncModal } from './components/SheetsSyncModal';
import { AppTab, useAppController, WeighingFlowState } from './context/AppControllerContext';

export type AppRouteId =
  | 'home'
  | 'history'
  | 'report'
  | 'profile'
  | 'about'
  | 'measurement-details'
  | 'weighing'
  | 'pet-weigh'
  | 'import-export'
  | 'bioimpedance-guide'
  | 'sheets-sync';

export interface RouteResolutionInput {
  activeTab: AppTab;
  hasSelectedRecord: boolean;
  weighingStage: WeighingFlowState['stage'];
  hasActivePetWeigh: boolean;
  isImportExportOpen: boolean;
  isBioimpedanceGuideOpen?: boolean;
  isSyncModalOpen: boolean;
}

/**
 * Resolve a rota ativa aplicando a precedência entre telas fullscreen,
 * fluxos focados (pesagem humana/pet), detalhe de medição e abas principais.
 */
export const resolveActiveRoute = (input: RouteResolutionInput): AppRouteId => {
  if (input.isImportExportOpen) return 'import-export';
  if (input.isBioimpedanceGuideOpen) return 'bioimpedance-guide';
  if (input.isSyncModalOpen) return 'sheets-sync';
  if (input.weighingStage !== 'closed') return 'weighing';
  if (input.hasActivePetWeigh) return 'pet-weigh';
  if (input.hasSelectedRecord) return 'measurement-details';

  switch (input.activeTab) {
    case 'history':
      return 'history';
    case 'report':
      return 'report';
    case 'profile':
      return 'profile';
    case 'about':
      return 'about';
    case 'measure':
    default:
      return 'home';
  }
};

export const isFullscreenRoute = (route: AppRouteId): boolean =>
  route === 'import-export' || route === 'bioimpedance-guide' || route === 'sheets-sync';

const PAGE_BY_ROUTE: Record<
  Exclude<AppRouteId, 'home' | 'import-export' | 'bioimpedance-guide' | 'sheets-sync'>,
  React.FC
> = {
  history: HistoryPage,
  report: ReportPage,
  profile: ProfilePage,
  about: AboutPage,
  'measurement-details': MeasurementDetailsPage,
  weighing: WeighingPage,
  'pet-weigh': PetWeighPage
};

export const AppRoutes: React.FC<{ route: AppRouteId }> = ({ route }) => {
  const {
    user,
    records,
    syncStatus,
    otaResult,
    isFocusedFlow,
    isSyncModalOpen,
    setIsSyncModalOpen,
    handleSyncDataChanged
  } = useAppController();

  if (route === 'import-export') {
    return <ImportExportPage />;
  }

  if (route === 'bioimpedance-guide') {
    return <BioimpedanceGuidePage />;
  }

  if (route === 'sheets-sync') {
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

  if (route === 'home') {
    return <HomePage />;
  }

  const ActivePage = PAGE_BY_ROUTE[route];
  return (
    <PageContainer as="main" className="py-4 flex-1">
      {!isFocusedFlow && <NativeUpdateBanner otaResult={otaResult} />}
      <ActivePage />
    </PageContainer>
  );
};
