import React from 'react';
import { Globe, Plus, Home, Search } from 'lucide-react';
import { CequLogo } from './CequLogo';

interface NavbarProps {
  currentView: string;
  onNavigateHome: () => void;
  onOpenCreateSubject: () => void;
  onOpenSearch?: () => void;
  language: 'en' | 'ar';
  onToggleLanguage: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigateHome,
  onOpenCreateSubject,
  onOpenSearch,
  language,
  onToggleLanguage,
}) => {
  const isArabic = language === 'ar';

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-zinc-200/80">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
        {/* Brand / Logo */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={onNavigateHome}
            className="flex items-center gap-2 text-left focus:outline-none rounded-lg p-1 cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-zinc-900 flex items-center justify-center text-white p-1.5 flex-shrink-0">
              <CequLogo className="w-full h-full text-white" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-lg text-zinc-900 tracking-tight lowercase">
                cequ
              </span>
              <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-zinc-100 text-zinc-600 border border-zinc-200">
                AI
              </span>
            </div>
          </button>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {onOpenSearch && (
            <button
              onClick={onOpenSearch}
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer"
              title="Search"
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          {currentView !== 'home' && (
            <button
              onClick={onNavigateHome}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>{isArabic ? 'الرئيسية' : 'Home'}</span>
            </button>
          )}

          <button
            onClick={onOpenCreateSubject}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white transition-colors cursor-pointer shadow-none"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isArabic ? 'مادة' : 'New'}</span>
          </button>

          <button
            onClick={onToggleLanguage}
            title={isArabic ? 'Switch to English' : 'التحويل للعربية'}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 hover:bg-zinc-50 text-zinc-700 transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-zinc-500" />
            <span>{isArabic ? 'EN' : 'عربي'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
