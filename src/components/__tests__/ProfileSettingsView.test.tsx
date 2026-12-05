import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { calculateMetrics } from '../../services/bioimpedance';
import { AppSettings, MeasurementRecord, UserProfile } from '../../types';
import { ProfileSettingsView } from '../ProfileSettingsView';
import { DashboardHome } from '../DashboardHome';
import { HistoryList } from '../HistoryList';
import { ReportAnalysisTab } from '../ReportAnalysisTab';

const userA: UserProfile = {
  id: 'u-a',
  name: 'Gabriel',
  gender: 'male',
  heightCm: 175,
  birthDate: '1995-05-10',
  activityLevel: 'moderate',
  targetWeightKg: 72,
  avatarColor: 'teal',
  createdAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString()
};

const userB: UserProfile = {
  id: 'u-b',
  name: 'Mariana',
  gender: 'female',
  heightCm: 165,
  birthDate: '1997-08-22',
  activityLevel: 'active',
  targetWeightKg: 60,
  avatarColor: 'rose',
  createdAt: new Date().toISOString()
};

const now = new Date();
const records: MeasurementRecord[] = [
  {
    id: 'rec-1',
    userId: userA.id,
    timestamp: now.toISOString(),
    isStabilized: true,
    metrics: calculateMetrics(75.0, 500, userA, now),
    profileSnapshot: { age: 31, heightCm: 175, gender: 'male', targetWeightKg: 72 }
  }
];

const settingsLbFt: AppSettings = {
  privacyMode: false,
  weightUnit: 'lb',
  heightUnit: 'ft',
  themeMode: 'light',
  reminders: {
    weighInEnabled: true,
    weighInTime: '07:30',
    hydrationEnabled: true,
    hydrationIntervalHours: 2,
    hydrationStartTime: '08:00',
    hydrationEndTime: '21:00'
  }
};

const noop = () => {};

describe('ProfileSettingsView e propagação de unidades (APE-972)', () => {
  it('renderiza saudação, contador de dias, membros da família, unidades, temas e lembretes', () => {
    const html = renderToStaticMarkup(
      <ProfileSettingsView
        user={userA}
        users={[userA, userB]}
        records={records}
        settings={settingsLbFt}
        onEditActiveProfile={noop}
        onAddFamilyMember={noop}
        onSelectUser={noop}
        onDeleteUser={noop}
        onUpdateSettings={noop}
      />
    );

    expect(html).toContain('Gabriel');
    expect(html).toContain('dias gerenciando o peso');
    expect(html).toContain(`5&#x27;9&quot;`);
    expect(html).toContain('158.7 lb');
    expect(html).toContain('Meu perfil');
    expect(html).toContain('Membro da família');
    expect(html).toContain('Mariana');
    expect(html).toContain('Claro');
    expect(html).toContain('Escuro');
    expect(html).toContain('Sistema');
    expect(html).toContain('Lembrete de notificação');
    expect(html).toContain('Lembrete de pesagem');
    expect(html).toContain('Lembrete de hidratação');
  });

  it('reflete unidades lb e ft em DashboardHome, HistoryList e ReportAnalysisTab sem alterar kg no storage', () => {
    const dashHtml = renderToStaticMarkup(
      <DashboardHome
        user={userA}
        records={records}
        habitLogs={[]}
        privacyMode={false}
        status="disconnected"
        reading={{ weightKg: 0, isStabilized: false }}
        metrics={records[0].metrics}
        isPassiveScanSupported={false}
        errorMessage={null}
        diagnosticPackets={[]}
        weightUnit="lb"
        onTogglePrivacy={noop}
        onOpenHistory={noop}
        onSelectRecord={noop}
        onOpenTrendChart={noop}
        onStartPassiveScan={noop}
        onConnectGatt={noop}
        onDisconnect={noop}
        onSimulate={noop}
        onClearDiagnostics={noop}
      />
    );
    expect(dashHtml).toContain('165.3 lb');

    const histHtml = renderToStaticMarkup(
      <HistoryList
        records={records}
        user={userA}
        weightUnit="lb"
        heightUnit="ft"
        onDelete={noop}
      />
    );
    expect(histHtml).toContain('165.3');
    expect(histHtml).toContain('lb');

    const reportHtml = renderToStaticMarkup(
      <ReportAnalysisTab record={records[0]} user={userA} weightUnit="st" />
    );
    expect(reportHtml).toContain('11.8 st');

    // Garante que o dado canônico em kg não foi corrompido
    expect(records[0].metrics.weightKg).toBe(75.0);
  });

  it('exibe versão atual e botão Verificar atualizações na seção de Perfil/Configurações', () => {
    const noop = () => undefined;
    const html = renderToStaticMarkup(
      <ProfileSettingsView
        user={userA}
        users={[userA]}
        records={records}
        settings={settingsLbFt}
        onEditActiveProfile={noop}
        onAddFamilyMember={noop}
        onSelectUser={noop}
        onDeleteUser={noop}
        onUpdateSettings={noop}
        otaState={{
          status: 'up-to-date',
          currentWebVersion: '0.11.0',
          currentNativeVersion: '1.0.0',
          remoteManifest: {
            webVersion: '0.11.0',
            nativeVersion: '1.0.0',
            bundleUrl: 'https://scale.apenasgabs.dev/web-bundle.zip',
            apkUrl: 'https://github.com/ApenasGabs/smart-scale-pwa/releases/download/v0.11.0/SmartScale-android.apk'
          },
          downloadedVersion: null,
          errorMessage: null,
          lastCheckedAt: null
        }}
      />
    );

    expect(html).toContain('Versão e Atualizações');
    expect(html).toContain('Web v0.11.0');
    expect(html).toContain('APK v1.0.0');
    expect(html).toContain('Verificar atualizações');
  });
});
