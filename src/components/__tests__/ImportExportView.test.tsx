import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ImportExportView } from '../ImportExportView';
import { UserProfile } from '../../types';

const TEST_USER: UserProfile = {
  id: 'u-marina',
  name: 'Marina',
  gender: 'female',
  birthDate: '1993-05-12',
  heightCm: 165,
  activityLevel: 'moderate',
  targetWeightKg: 64,
  createdAt: '2026-01-01T00:00:00.000Z'
};

describe('ImportExportView', () => {
  it('renderiza os 3 cards do protótipo, botão voltar e nota de mesclagem sem barra inferior', () => {
    const html = renderToStaticMarkup(
      <ImportExportView
        user={TEST_USER}
        recordsCount={12}
        onBack={() => {}}
        onImportComplete={() => {}}
      />
    );

    expect(html).toContain('Importar e exportar');
    expect(html).toContain('Seus dados continuam com você');
    expect(html).toContain('Exportar histórico (CSV)');
    expect(html).toContain('Todas as pesagens e métricas');
    expect(html).toContain('Exportar');
    expect(html).toContain('Importar CSV');
    expect(html).toContain('Arquivo exportado por este app');
    expect(html).toContain('Importar do app OKOK');
    expect(html).toContain('Pesagens antigas da balança');
    expect(html).toContain('Escolher arquivo');
    expect(html).toContain('Importar mescla com o que já existe e ignora pesagens duplicadas.');
    expect(html).toContain('data-testid="import-export-back-button"');
    expect(html).toContain('bg-surface glass-surface border border-border');
    expect(html).toContain('aria-label="Voltar"');
    expect(html).not.toContain('bottom-nav');
  });
});
