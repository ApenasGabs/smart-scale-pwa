import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BackButton } from '../BackButton';

describe('BackButton (Clinical Precision Light/Dark)', () => {
  it('renderiza botão acessível >=44x44px com ícone SVG e tokens semânticos sem vidro', () => {
    const html = renderToStaticMarkup(
      <BackButton onClick={() => {}} ariaLabel="Voltar para Perfil" />
    );

    expect(html).toContain('data-testid="back-button"');
    expect(html).toContain('aria-label="Voltar para Perfil"');
    expect(html).toContain('min-w-[44px]');
    expect(html).toContain('min-h-[44px]');
    expect(html).toContain('bg-surface');
    expect(html).toContain('border-border');
    expect(html).toContain('text-text-primary');
    expect(html).toContain('<svg');
    expect(html).not.toContain('‹');
    expect(html).not.toContain('←');
    expect(html).not.toContain('glass-surface');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
