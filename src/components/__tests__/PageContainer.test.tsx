import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PAGE_CONTAINER_BASE_CLASS, PageContainer } from '../PageContainer';

describe('PageContainer', () => {
  it('renderiza div padrão com largura 3xl e padding horizontal consistente', () => {
    const html = renderToStaticMarkup(
      <PageContainer>
        <span>Conteúdo</span>
      </PageContainer>
    );

    expect(html).toContain('<div');
    expect(html).toContain(PAGE_CONTAINER_BASE_CLASS);
    expect(html).toContain('max-w-3xl');
    expect(html).toContain('Conteúdo');
  });

  it('permite escolher elemento semântico, maxWidth xl e classes adicionais', () => {
    const html = renderToStaticMarkup(
      <PageContainer as="main" maxWidth="xl" className="py-4 flex-1">
        <span>Principal</span>
      </PageContainer>
    );

    expect(html).toContain('<main');
    expect(html).toContain('max-w-xl');
    expect(html).toContain('px-5 min-[390px]:px-6');
    expect(html).toContain('py-4 flex-1');
  });
});
