import type { AppTab, WeighingFlowState } from '../context/AppControllerContext';
import type { HabitModalMode } from '../components/HabitQuickLogModal';
import type { ProfileSubView } from '../components/ProfileSettingsView';

export interface BackNavigationState {
  activeTab: AppTab;
  profileSubView: ProfileSubView;
  hasSelectedRecord: boolean;
  weighingStage: WeighingFlowState['stage'];
  hasActivePetWeigh: boolean;
  isImportExportOpen: boolean;
  isBioimpedanceGuideOpen: boolean;
  isSyncModalOpen: boolean;
  isUserModalOpen: boolean;
  isTrendChartOpen: boolean;
  isActionSheetOpen: boolean;
  isManualWeightOpen: boolean;
  isPetProfileModalOpen: boolean;
  isPetWizardOpen: boolean;
  activeHabitType: HabitModalMode;
}

export type BackNavigationAction =
  | 'close-habit-modal'
  | 'close-pet-wizard'
  | 'close-pet-profile-modal'
  | 'close-manual-weight'
  | 'close-action-sheet'
  | 'close-trend-chart'
  | 'close-user-modal'
  | 'close-import-export'
  | 'close-bioimpedance-guide'
  | 'close-sheets-sync'
  | 'close-weighing-flow'
  | 'close-pet-weigh'
  | 'close-measurement-details'
  | 'close-profile-subview'
  | 'return-home';

/**
 * Resolve a próxima ação ao pressionar o botão Voltar (<) do Android ou do navegador.
 * Retorna `null` apenas quando o usuário já está na tela Início sem overlays abertos,
 * permitindo que o sistema operacional feche/minimize o app normalmente.
 */
export const resolveBackNavigationAction = (
  state: BackNavigationState
): BackNavigationAction | null => {
  if (state.activeHabitType !== null) return 'close-habit-modal';
  if (state.isPetWizardOpen) return 'close-pet-wizard';
  if (state.isPetProfileModalOpen) return 'close-pet-profile-modal';
  if (state.isManualWeightOpen) return 'close-manual-weight';
  if (state.isActionSheetOpen) return 'close-action-sheet';
  if (state.isTrendChartOpen) return 'close-trend-chart';
  if (state.isUserModalOpen) return 'close-user-modal';
  if (state.isImportExportOpen) return 'close-import-export';
  if (state.isBioimpedanceGuideOpen) return 'close-bioimpedance-guide';
  if (state.isSyncModalOpen) return 'close-sheets-sync';
  if (state.weighingStage !== 'closed') return 'close-weighing-flow';
  if (state.hasActivePetWeigh) return 'close-pet-weigh';
  if (state.hasSelectedRecord) return 'close-measurement-details';
  if (state.activeTab === 'profile' && state.profileSubView !== 'main') {
    return 'close-profile-subview';
  }
  if (state.activeTab !== 'measure') return 'return-home';
  return null;
};
