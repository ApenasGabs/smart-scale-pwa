import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProfileSettingsView } from '../ProfileSettingsView';
import { AppSettings, MeasurementRecord, UserProfile } from '../../types';

const mockUser: UserProfile = {
  id: 'u1',
  name: 'Gabriel',
  gender: 'male',
  heightCm: 180,
  birthDate: '1995-06-15',
  activityLevel: 'moderate',
  targetWeightKg: 75,
  createdAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString()
};

const mockUsers: UserProfile[] = [
  mockUser,
  {
    id: 'u2',
    name: 'Maria',
    gender: 'female',
    heightCm: 165,
    birthDate: '1997-03-10',
    activityLevel: 'active',
    targetWeightKg: 60,
    createdAt: new Date().toISOString()
  }
];

const mockSettings: AppSettings = {
  privacyMode: false,
  weightUnit: 'lb',
  heightUnit: 'ft',
  theme: 'light',
  reminders: {
    weighingEnabled: true,
    weighingTime: '07:30',
    hydrationEnabled: false,
    hydrationTime: '10:00'
  }
};

describe('ProfileSettingsView', () => {
  it('renders greeting, days managing counter, family profiles, units, theme and reminders', () => {
    const records: MeasurementRecord[] = [];
    const html = renderToStaticMarkup(
      <ProfileSettingsView
        user={mockUser}
        users={mockUsers}
        records={records}
        settings={mockSettings}
        onSelectUser={vi.fn()}
        onOpenMyProfile={vi.fn()}
        onOpenNewFamilyMember={vi.fn()}
        onChangeWeightUnit={vi.fn()}
        onChangeHeightUnit={vi.fn()}
        onChangeTheme={vi.fn()}
        onUpdateReminders={vi.fn()}
      />
    );

    expect(html).toContain('Gabriel');
    expect(html).toContain('Maria');
    expect(html).toContain('dias gerenciando o peso');
    expect(html).toContain(`5&#x27;11&quot;`);
    expect(html).toContain('165.3 lb');
    expect(html).toContain('Meu perfil');
    expect(html).toContain('Membro da família');
    expect(html).toContain('Pesagem diária');
    expect(html).toContain('Hidratação');
  });
});
