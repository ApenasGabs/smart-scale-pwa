import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BottomNav } from '../BottomNav';
import { resolveEffectiveTheme } from '../../services/theme';

describe('BottomNav (4 itens + acessibilidade) e tema', () => {
  const noop = () => {};

  it('renderiza exatamente os 4 itens (Início, Histórico, Relatório, Perfil) com alvos >=44px e texto >=12px', () => {
    const html = renderToStaticMarkup(
      <BottomNav
        activeSection="home"
        onSelectHome={noop}
        onOpenHistory={noop}
        onOpenReport={noop}
        onOpenProfile={noop}
      />
    );

    expect(html).toContain('data-testid="bottom-nav-home"');
    expect(html).toContain('data-testid="bottom-nav-history"');
    expect(html).toContain('data-testid="bottom-nav-report"');
    expect(html).toContain('data-testid="bottom-nav-profile"');
    expect(html).not.toContain('data-testid="bottom-nav-plus"');

    expect(html).toContain('Início');
    expect(html).toContain('Histórico');
    expect(html).toContain('Relatório');
    expect(html).toContain('Perfil');

    expect(html).toContain('grid-cols-4');
    expect(html).toContain('gap-2');
    expect(html).toContain('min-h-[44px]');
    expect(html).toContain('min-w-[44px]');
    expect(html).toContain('text-xs');
    expect(html).not.toContain('text-[11px]');
    expect(html).toContain('bg-surface glass-surface border-t border-border');
    expect(html).toContain('text-text-muted');
  });

  it('marca o item ativo com aria-current="page", cor brand e peso 700', () => {
    const html = renderToStaticMarkup(
      <BottomNav
        activeSection="report"
        onSelectHome={noop}
        onOpenHistory={noop}
        onOpenReport={noop}
        onOpenProfile={noop}
      />
    );

    expect(html).toMatch(/data-testid="bottom-nav-report"[^>]*aria-current="page"/);
    expect(html).toContain('bg-brand-tint text-brand dark:text-text-primary font-bold');
  });

  it('resolve temas claro, escuro e sistema sem regressão', () => {
    expect(resolveEffectiveTheme('light', true)).toBe('light');
    expect(resolveEffectiveTheme('dark', false)).toBe('dark');
    expect(resolveEffectiveTheme('system', true)).toBe('dark');
    expect(resolveEffectiveTheme('system', false)).toBe('light');
  });
});
