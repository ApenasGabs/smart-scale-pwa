import React from 'react';

export type PageContainerElement = 'div' | 'main' | 'header' | 'section';
export type PageContainerMaxWidth = 'xl' | '3xl';

export interface PageContainerProps {
  as?: PageContainerElement;
  maxWidth?: PageContainerMaxWidth;
  className?: string;
  children: React.ReactNode;
}

const MAX_WIDTH_CLASS: Record<PageContainerMaxWidth, string> = {
  xl: 'max-w-xl',
  '3xl': 'max-w-3xl'
};

/**
 * Container padrão de página com padding horizontal consistente em todas as telas
 * (`20px` em telas estreitas <=360px e `24px` a partir de `390px`), evitando conteúdo
 * colado nas bordas laterais no mobile.
 */
export const PAGE_CONTAINER_BASE_CLASS = 'w-full mx-auto px-5 min-[390px]:px-6';

export const PageContainer: React.FC<PageContainerProps> = ({
  as: Component = 'div',
  maxWidth = '3xl',
  className = '',
  children
}) => {
  const classes = [PAGE_CONTAINER_BASE_CLASS, MAX_WIDTH_CLASS[maxWidth], className]
    .filter(Boolean)
    .join(' ');

  return <Component className={classes}>{children}</Component>;
};
