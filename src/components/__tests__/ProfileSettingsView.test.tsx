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
  glassEnabled: false,
  glassOpacity: null,
  defaultChartPeriod: '90d',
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

describe('ProfileSettingsView e Perfil › Balança (APE-2244 / APE-972)', () => {
  it('renderiza tela principal de Perfil com resumo, botão Trocar e 7 itens de lista', () => {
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

    expect(html).toContain('Perfil');
    expect(html).toContain('Gabriel');
    expect(html).toContain(`5&#x27;9&quot;`);
    expect(html).toContain('158,7 lb');
    expect(html).toContain('Trocar');
    expect(html).toContain('Balança');
    expect(html).toContain('Pets');
    expect(html).toContain('Lembretes e metas');
    expect(html).toContain('Importar e exportar');
    expect(html).toContain('Google Sheets');
    expect(html).toContain('Aparência');
    expect(html).toContain('Sobre e privacidade');
  });

  it('renderiza subtela Perfil › Balança com Parear GATT, Simular pesagem, Inspetor BLE e aviso do scanner', () => {
    const html = renderToStaticMarkup(
      <ProfileSettingsView
        user={userA}
        users={[userA, userB]}
        records={records}
        settings={settingsLbFt}
        initialSubView="scale"
        isPassiveScanSupported={false}
        onEditActiveProfile={noop}
        onAddFamilyMember={noop}
        onSelectUser={noop}
        onDeleteUser={noop}
        onUpdateSettings={noop}
      />
    );

    expect(html).toContain('Balança');
    expect(html).toContain('Conexão e ferramentas de teste');
    expect(html).toContain('Parear outra balança');
    expect(html).toContain('Ferramentas de teste');
    expect(html).toContain('Parear GATT');
    expect(html).toContain('Simular pesagem');
    expect(html).toContain('Inspetor BLE');
    expect(html).toContain('Scanner passivo desativado');
    expect(html).toContain('Ver como ativar');
  });

  it('mantém subviews de Perfis, Aparência, Lembretes e Sobre com todas as opções existentes', () => {
    const switcherHtml = renderToStaticMarkup(
      <ProfileSettingsView
        user={userA}
        users={[userA, userB]}
        records={records}
        settings={settingsLbFt}
        initialSubView="switcher"
        onEditActiveProfile={noop}
        onAddFamilyMember={noop}
        onSelectUser={noop}
        onDeleteUser={noop}
        onUpdateSettings={noop}
      />
    );
    expect(switcherHtml).toContain('Meu perfil');
    expect(switcherHtml).toContain('Membro da família');
    expect(switcherHtml).toContain('Mariana');

    const appearanceHtml = renderToStaticMarkup(
      <ProfileSettingsView
        user={userA}
        users={[userA, userB]}
        records={records}
        settings={settingsLbFt}
        initialSubView="appearance"
        onEditActiveProfile={noop}
        onAddFamilyMember={noop}
        onSelectUser={noop}
        onDeleteUser={noop}
        onUpdateSettings={noop}
      />
    );
    expect(appearanceHtml).toContain('Claro');
    expect(appearanceHtml).toContain('Escuro');
    expect(appearanceHtml).toContain('Sistema');
    expect(appearanceHtml).toContain('Efeito vidro em cartões e barras');
    expect(appearanceHtml).toContain('aria-checked="false"');
    expect(appearanceHtml).not.toContain('glass-opacity-slider');

    const appearanceGlassOnHtml = renderToStaticMarkup(
      <ProfileSettingsView
        user={userA}
        users={[userA, userB]}
        records={records}
        settings={{ ...settingsLbFt, glassEnabled: true, glassOpacity: null }}
        initialSubView="appearance"
        onEditActiveProfile={noop}
        onAddFamilyMember={noop}
        onSelectUser={noop}
        onDeleteUser={noop}
        onUpdateSettings={noop}
      />
    );
    expect(appearanceGlassOnHtml).toContain('aria-checked="true"');
    expect(appearanceGlassOnHtml).toContain('Translucidez');
    expect(appearanceGlassOnHtml).toContain('65%');
    expect(appearanceGlassOnHtml).toContain('Padrão do tema');
    expect(appearanceGlassOnHtml).toContain('glass-opacity-slider');

    const appearanceDarkCustomHtml = renderToStaticMarkup(
      <ProfileSettingsView
        user={userA}
        users={[userA, userB]}
        records={records}
        settings={{ ...settingsLbFt, themeMode: 'dark', glassEnabled: true, glassOpacity: 35 }}
        initialSubView="appearance"
        onEditActiveProfile={noop}
        onAddFamilyMember={noop}
        onSelectUser={noop}
        onDeleteUser={noop}
        onUpdateSettings={noop}
      />
    );
    expect(appearanceDarkCustomHtml).toContain('35%');
    expect(appearanceDarkCustomHtml).toContain('Padrão do tema atual: 12%');

    const remindersHtml = renderToStaticMarkup(
      <ProfileSettingsView
        user={userA}
        users={[userA, userB]}
        records={records}
        settings={settingsLbFt}
        initialSubView="reminders"
        onEditActiveProfile={noop}
        onAddFamilyMember={noop}
        onSelectUser={noop}
        onDeleteUser={noop}
        onUpdateSettings={noop}
      />
    );
    expect(remindersHtml).toContain('Lembrete de notificação');
    expect(remindersHtml).toContain('Lembrete de pesagem');
    expect(remindersHtml).toContain('Lembrete de hidratação');

    const aboutHtml = renderToStaticMarkup(
      <ProfileSettingsView
        user={userA}
        users={[userA, userB]}
        records={records}
        settings={settingsLbFt}
        initialSubView="about"
        onEditActiveProfile={noop}
        onAddFamilyMember={noop}
        onSelectUser={noop}
        onDeleteUser={noop}
        onUpdateSettings={noop}
      />
    );
    expect(aboutHtml).toContain('Versão e atualizações');
    expect(aboutHtml).toContain('Verificar atualizações');

    const appearanceChartHtml = renderToStaticMarkup(
      <ProfileSettingsView
        user={userA}
        users={[userA]}
        records={records}
        settings={{ ...settingsLbFt, defaultChartPeriod: '1y' }}
        initialSubView="appearance"
        onEditActiveProfile={noop}
        onAddFamilyMember={noop}
        onSelectUser={noop}
        onDeleteUser={noop}
        onUpdateSettings={noop}
      />
    );
    expect(appearanceChartHtml).toContain('Período padrão dos gráficos');
    expect(appearanceChartHtml).toContain('data-testid="default-chart-period-selector"');
    expect(appearanceChartHtml).toContain('data-testid="chart-period-option-90d"');
    expect(appearanceChartHtml).toContain('data-testid="chart-period-option-1y"');
    expect(appearanceChartHtml).toContain('3 meses');
    expect(appearanceChartHtml).toContain('1 ano');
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
    expect(dashHtml).toContain('165,3');
    expect(dashHtml).toContain('lb');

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
});
