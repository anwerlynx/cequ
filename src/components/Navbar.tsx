import React from 'react';
import { Globe, Plus, Home, Search, Menu } from 'lucide-react';
import { CequLogo } from './CequLogo';

interface NavbarProps {
  currentView: string;
  onNavigateHome: () => void;
  onOpenCreateSubject: () => void;
  onOpenSearch?: () => void;
  onToggleMobileMenu?: () => void;
  language: 'en' | 'ar';
  onToggleLanguage: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigateHome,
  onOpenCreateSubject,
  onOpenSearch,
  onToggleMobileMenu,
  language,
  onToggleLanguage,
}) => {
  const isArabic = language === 'ar';

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-zinc-200/80">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 h-13 sm:h-14 flex items-center justify-between">
        {/* Leading: Mobile Hamburger Menu & Brand */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {onToggleMobileMenu && (
            <button
              onClick={onToggleMobileMenu}
              className="w-9 h-9 flex items-center justify-center rounded-lg text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
              title={isArabic ? 'القائمة الجانبية' : 'Open Menu'}
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          <button
            onClick={onNavigateHome}
            className="flex items-center gap-2 text-left focus:outline-none rounded-lg p-1 cursor-pointer"
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-zinc-900 flex items-center justify-center text-white p-1.5 flex-shrink-0 shadow-2xs">
              <CequLogo className="w-full h-full text-white" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-base sm:text-lg text-zinc-900 tracking-tight lowercase">
                cequ
              </span>
              <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-zinc-100 text-zinc-600 border border-zinc-200">
                AI
              </span>
            </div>
          </button>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {onOpenSearch && (
            <button
              onClick={onOpenSearch}
              className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer"
              title={isArabic ? 'بحث' : 'Search'}
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          {currentView !== 'home' && (
            <button
              onClick={onNavigateHome}
              className="h-8 sm:h-9 px-2 sm:px-2.5 flex items-center gap-1 rounded-lg text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">{isArabic ? 'الرئيسية' : 'Home'}</span>
            </button>
          )}

          <button
            onClick={onOpenCreateSubject}
            className="h-8 sm:h-9 px-2.5 sm:px-3 inline-flex items-center gap-1 rounded-lg text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white transition-colors cursor-pointer shadow-none"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isArabic ? 'مادة' : 'New'}</span>
          </button>

          <button
            onClick={onToggleLanguage}
            title={isArabic ? 'Switch to English' : 'التحويل للعربية'}
            className="h-8 sm:h-9 px-2 sm:px-2.5 flex items-center gap-1 rounded-lg text-xs font-medium border border-zinc-200 hover:bg-zinc-50 text-zinc-700 transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-zinc-500" />
            <span>{isArabic ? 'EN' : 'عربي'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
