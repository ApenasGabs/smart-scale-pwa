import React from 'react';
import { Home, Plus, Settings } from 'lucide-react';

interface BottomNavProps {
  activeSection: 'home' | 'history' | 'about' | 'profile';
  onSelectHome: () => void;
  onOpenActionSheet: () => void;
  onOpenProfile: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeSection,
  onSelectHome,
  onOpenActionSheet,
  onOpenProfile
}) => {
  return (
    <nav
      aria-label="Navegação principal"
      data-testid="bottom-nav"
      className="fixed bottom-0 inset-x-0 z-40 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 pb-[env(safe-area-inset-bottom)] transition-colors"
    >
      <div className="max-w-3xl mx-auto px-4 h-16 grid grid-cols-3 items-center">
        <button
          type="button"
          onClick={onSelectHome}
          data-testid="bottom-nav-home"
          aria-current={activeSection === 'home' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition-colors ${
            activeSection === 'home'
              ? 'text-brand-600 dark:text-brand-400 font-bold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-medium'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[11px]">Início</span>
        </button>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onOpenActionSheet}
            data-testid="bottom-nav-plus"
            aria-label="Adicionar registro ou pesar agora"
            className="-mt-5 w-14 h-14 rounded-full bg-brand-500 hover:bg-brand-600 active:scale-95 text-slate-950 flex items-center justify-center shadow-lg shadow-brand-500/30 border-4 border-slate-50 dark:border-slate-950 transition-all"
          >
            <Plus className="w-7 h-7 stroke-[2.75]" />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenProfile}
          data-testid="bottom-nav-profile"
          aria-current={activeSection === 'profile' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition-colors ${
            activeSection === 'profile'
              ? 'text-brand-600 dark:text-brand-400 font-bold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-medium'
          }`}
        >
          <Settings className="w-5 h-5" />
          <span className="text-[11px]">Perfil / Config</span>
        </button>
      </div>
    </nav>
  );
};
