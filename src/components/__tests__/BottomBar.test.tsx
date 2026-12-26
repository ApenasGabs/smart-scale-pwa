import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BottomBar } from '../BottomBar';

describe('BottomBar (dock da Home com vidro apenas no fundo)', () => {
  const noop = () => {};

  it('aplica glass-surface no dock e mantém botões Pesar agora e mais ações 100% opacos', () => {
    const html = renderToStaticMarkup(
      <BottomBar onStartWeighing={noop} onOpenMoreActions={noop} />
    );

    expect(html).toContain('data-testid="bottom-bar"');
    expect(html).toContain('bottom-[calc(4rem+env(safe-area-inset-bottom))]');
    expect(html).toContain('bg-bg-app glass-surface border-t border-border');
    expect(html).toContain('Pesar agora');
    expect(html).toContain('aria-label="Outras formas de registrar"');
    expect(html).toContain('bg-brand text-on-brand');
    expect(html).toContain('bg-surface border border-border text-text-primary');
    expect(html).toContain('min-h-[52px]');
    expect(html).toContain('min-w-[52px]');
    expect(html).not.toMatch(/cta-start-weighing"[^>]*glass-surface/);
    expect(html).not.toMatch(/cta-more-actions"[^>]*glass-surface/);
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
