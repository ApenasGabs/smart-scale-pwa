import React from 'react';
import { BarChart3, History, Home, LucideIcon, User } from 'lucide-react';

export type BottomNavSection = 'home' | 'history' | 'report' | 'profile';

interface BottomNavProps {
  activeSection: BottomNavSection;
  onSelectHome: () => void;
  onOpenHistory: () => void;
  onOpenReport: () => void;
  onOpenProfile: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeSection,
  onSelectHome,
  onOpenHistory,
  onOpenReport,
  onOpenProfile,
}) => {
  const items: Array<{
    id: BottomNavSection;
    label: string;
    testId: string;
    icon: LucideIcon;
    onClick: () => void;
  }> = [
    {
      id: 'home',
      label: 'Início',
      testId: 'bottom-nav-home',
      icon: Home,
      onClick: onSelectHome,
    },
    {
      id: 'history',
      label: 'Histórico',
      testId: 'bottom-nav-history',
      icon: History,
      onClick: onOpenHistory,
    },
    {
      id: 'report',
      label: 'Relatório',
      testId: 'bottom-nav-report',
      icon: BarChart3,
      onClick: onOpenReport,
    },
    {
      id: 'profile',
      label: 'Perfil',
      testId: 'bottom-nav-profile',
      icon: User,
      onClick: onOpenProfile,
    },
  ];

  return (
    <nav
      aria-label="Navegação principal"
      data-testid="bottom-nav"
      className="fixed bottom-0 inset-x-0 z-40 bg-surface glass-surface border-t border-border pb-[env(safe-area-inset-bottom)] transition-colors"
    >
      <div className="max-w-3xl mx-auto px-2 h-16 grid grid-cols-4 gap-2 items-center">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              data-testid={item.testId}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-1 min-h-[44px] min-w-[44px] py-1.5 px-2 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                isActive
                  ? 'bg-brand-tint text-brand dark:text-text-primary font-bold'
                  : 'text-text-muted hover:text-text-primary font-medium'
              }`}
            >
              <Icon className="w-6 h-6" strokeWidth={2} aria-hidden="true" />
              <span className="text-xs leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
