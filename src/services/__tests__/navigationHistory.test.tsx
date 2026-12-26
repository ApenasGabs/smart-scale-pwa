import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  BackNavigationState,
  resolveBackNavigationAction
} from '../navigationHistory';
import { ANDROID_APK_RELEASES_URL } from '../bluetooth';
import { DEFAULT_APK_DOWNLOAD_URL } from '../otaUpdater';
import { ProfileSettingsView } from '../../components/ProfileSettingsView';
import { AppSettings, UserProfile } from '../../types';

const BASE_NAV_STATE: BackNavigationState = {
  activeTab: 'measure',
  profileSubView: 'main',
  hasSelectedRecord: false,
  weighingStage: 'closed',
  hasActivePetWeigh: false,
  isImportExportOpen: false,
  isBioimpedanceGuideOpen: false,
  isSyncModalOpen: false,
  isUserModalOpen: false,
  isTrendChartOpen: false,
  isActionSheetOpen: false,
  isManualWeightOpen: false,
  isPetProfileModalOpen: false,
  isPetWizardOpen: false,
  activeHabitType: null
};

const TEST_USER: UserProfile = {
  id: 'u-nav',
  name: 'Usuario Teste',
  gender: 'female',
  birthDate: '1996-05-10',
  heightCm: 168,
  activityLevel: 'moderate',
  targetWeightKg: 62,
  createdAt: '2026-01-01T00:00:00.000Z'
};

const TEST_SETTINGS: AppSettings = {
  privacyMode: false,
  weightUnit: 'kg',
  heightUnit: 'cm',
  themeMode: 'light',
  glassEnabled: false,
  glassOpacity: null,
  defaultChartPeriod: '90d',
  reminders: {
    weighInEnabled: false,
    weighInTime: '07:30',
    hydrationEnabled: false,
    hydrationIntervalHours: 2,
    hydrationStartTime: '08:00',
    hydrationEndTime: '21:00'
  }
};

describe('navigationHistory & APK download no PWA', () => {
  it('retorna null quando está na tela Início limpa (permite sair do app)', () => {
    expect(resolveBackNavigationAction(BASE_NAV_STATE)).toBeNull();
  });

  it('respeita a precedência hierárquica do botão Voltar do Android', () => {
    expect(
      resolveBackNavigationAction({ ...BASE_NAV_STATE, activeTab: 'profile' })
    ).toBe('return-home');

    expect(
      resolveBackNavigationAction({
        ...BASE_NAV_STATE,
        activeTab: 'profile',
        profileSubView: 'scale'
      })
    ).toBe('close-profile-subview');

    expect(
      resolveBackNavigationAction({
        ...BASE_NAV_STATE,
        activeTab: 'history',
        hasSelectedRecord: true
      })
    ).toBe('close-measurement-details');

    expect(
      resolveBackNavigationAction({
        ...BASE_NAV_STATE,
        activeTab: 'profile',
        profileSubView: 'scale',
        isBioimpedanceGuideOpen: true
      })
    ).toBe('close-bioimpedance-guide');

    expect(
      resolveBackNavigationAction({
        ...BASE_NAV_STATE,
        activeTab: 'profile',
        isImportExportOpen: true,
        isActionSheetOpen: true
      })
    ).toBe('close-action-sheet');

    expect(
      resolveBackNavigationAction({
        ...BASE_NAV_STATE,
        activeTab: 'measure',
        weighingStage: 'in_progress'
      })
    ).toBe('close-weighing-flow');

    expect(
      resolveBackNavigationAction({
        ...BASE_NAV_STATE,
        activeTab: 'measure',
        activeHabitType: 'fasting',
        isUserModalOpen: true
      })
    ).toBe('close-habit-modal');
  });

  it('aponta ANDROID_APK_RELEASES_URL para o download direto do último APK da pipeline', () => {
    expect(ANDROID_APK_RELEASES_URL).toBe(DEFAULT_APK_DOWNLOAD_URL);
    expect(ANDROID_APK_RELEASES_URL).toMatch(/\/releases\/latest\/download\/SmartScale-android\.apk$/);
  });

  it('exibe atalho direto de download do APK na aba Perfil apenas no PWA (!isNative)', () => {
    const pwaHtml = renderToStaticMarkup(
      <ProfileSettingsView
        user={TEST_USER}
        users={[TEST_USER]}
        records={[]}
        settings={TEST_SETTINGS}
        otaVersionInfo={{ webVersion: '0.26.0', nativeVersion: null, isNative: false, bundleId: null }}
        onEditActiveProfile={() => {}}
        onAddFamilyMember={() => {}}
        onSelectUser={() => {}}
        onDeleteUser={() => {}}
        onUpdateSettings={() => {}}
      />
    );
    expect(pwaHtml).toContain('data-testid="profile-row-download-apk"');
    expect(pwaHtml).toContain('Baixar app Android (APK)');
    expect(pwaHtml).toContain(DEFAULT_APK_DOWNLOAD_URL);

    const nativeHtml = renderToStaticMarkup(
      <ProfileSettingsView
        user={TEST_USER}
        users={[TEST_USER]}
        records={[]}
        settings={TEST_SETTINGS}
        otaVersionInfo={{ webVersion: '0.26.0', nativeVersion: '1.0', isNative: true, bundleId: null }}
        onEditActiveProfile={() => {}}
        onAddFamilyMember={() => {}}
        onSelectUser={() => {}}
        onDeleteUser={() => {}}
        onUpdateSettings={() => {}}
      />
    );
    expect(nativeHtml).not.toContain('data-testid="profile-row-download-apk"');
  });
});
