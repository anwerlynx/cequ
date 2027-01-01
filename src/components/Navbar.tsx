import React from 'react';
import { Globe, Plus, Home, Search, Menu, LogIn, LogOut, Sun, Moon, Download } from 'lucide-react';
import { CequLogo } from './CequLogo';
import type { AuthUser } from '../services/authService';

interface NavbarProps {
  currentView: string;
  onNavigateHome: () => void;
  onOpenCreateSubject: () => void;
  onOpenImportShared?: () => void;
  onOpenSearch?: () => void;
  onToggleMobileMenu?: () => void;
  language: 'en' | 'ar';
  onToggleLanguage: () => void;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  user?: AuthUser | null;
  onOpenAuth?: () => void;
  onSignOut?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigateHome,
  onOpenCreateSubject,
  onOpenImportShared,
  onOpenSearch,
  onToggleMobileMenu,
  language,
  onToggleLanguage,
  theme = 'dark',
  onToggleTheme,
  user,
  onOpenAuth,
  onSignOut,
}) => {
  const isArabic = language === 'ar';

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#09090b]/95 backdrop-blur-xs border-b border-zinc-200/80 dark:border-zinc-800">
      <div className="max-w-7xl mx-auto px-2.5 sm:px-4 h-13 sm:h-14 flex items-center justify-between gap-1.5">
        {/* Leading: Mobile Hamburger Menu & Brand */}
        <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
          {onToggleMobileMenu && (
            <button
              onClick={onToggleMobileMenu}
              className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              title={isArabic ? 'القائمة الجانبية' : 'Open Menu'}
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          <button
            onClick={onNavigateHome}
            className="flex items-center gap-1.5 sm:gap-2 text-start focus:outline-none rounded-lg p-0.5 sm:p-1 cursor-pointer"
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-zinc-900 dark:bg-zinc-800 border border-zinc-800 dark:border-zinc-700 flex items-center justify-center text-white p-1.5 flex-shrink-0 shadow-2xs">
              <CequLogo className="w-full h-full text-white" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-[15px] sm:text-lg text-zinc-900 dark:text-zinc-100 tracking-tight lowercase">
                cequ
              </span>
              <span className="hidden sm:inline text-[10px] font-medium px-1.5 py-0.2 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700">
                AI
              </span>
            </div>
          </button>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1 sm:gap-2 min-w-0">
          {onOpenSearch && (
            <button
              onClick={onOpenSearch}
              className="w-7.5 h-7.5 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
              title={isArabic ? 'بحث' : 'Search'}
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          {currentView !== 'home' && (
            <button
              onClick={onNavigateHome}
              className="hidden sm:flex h-9 px-2.5 items-center justify-center gap-1 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
              title={isArabic ? 'الرئيسية' : 'Home'}
            >
              <Home className="w-3.5 h-3.5" />
              <span>{isArabic ? 'الرئيسية' : 'Home'}</span>
            </button>
          )}

          <button
            onClick={onOpenCreateSubject}
            className="btn-tactile-primary h-7.5 sm:h-9 px-2 sm:px-3 inline-flex items-center gap-1 rounded-lg text-[11px] sm:text-xs font-semibold cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isArabic ? 'مادة' : 'New'}</span>
          </button>

          {/* Import Shared Exam Button (in Sidebar on mobile) */}
          {onOpenImportShared && (
            <button
              onClick={onOpenImportShared}
              className="hidden sm:flex h-9 px-2.5 items-center justify-center gap-1 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer shrink-0"
              title={isArabic ? 'استيراد امتحان مشترك (كود أو رابط)' : 'Import Shared Exam'}
            >
              <Download className="w-3.5 h-3.5 text-[#00bcff]" />
              <span>{isArabic ? 'استيراد' : 'Import'}</span>
            </button>
          )}

          {/* Theme Toggle Button */}
          {onToggleTheme && (
            <button
              onClick={onToggleTheme}
              title={theme === 'dark' ? (isArabic ? 'التحويل للوضع الفاتح' : 'Switch to Light Mode') : (isArabic ? 'التحويل للوضع الداكن' : 'Switch to Dark Mode')}
              className="w-7.5 h-7.5 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400" />
              )}
            </button>
          )}

          <button
            onClick={onToggleLanguage}
            title={isArabic ? 'Switch to English' : 'التحويل للعربية'}
            className="h-7.5 sm:h-9 px-2 sm:px-2.5 flex items-center gap-1 rounded-lg text-[11px] sm:text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer shrink-0"
          >
            <Globe className="hidden sm:block w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
            <span>{isArabic ? 'EN' : 'عربي'}</span>
          </button>

          {/* User Auth Strip (Shotbase Electric Blue Button or Profile Dropdown) */}
          {user ? (
            <div className="flex items-center gap-1 sm:gap-1.5 ps-1 border-s border-zinc-200 dark:border-zinc-800 shrink-0">
              <div
                className="flex items-center gap-1.5 px-1.5 sm:px-2 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-200"
                title={user.email}
              >
                <div className="w-5 h-5 rounded-full bg-[#00bcff] text-white flex items-center justify-center text-[10px] font-bold">
                  {user.fullName?.charAt(0).toUpperCase() || user.email.charAt(0).toUpperCase()}
                </div>
                <span className="max-w-[75px] sm:max-w-[110px] truncate hidden sm:inline">
                  {user.fullName || user.email.split('@')[0]}
                </span>
              </div>

              {onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  title={isArabic ? 'تسجيل الخروج' : 'Sign Out'}
                  className="w-7.5 h-7.5 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            onOpenAuth && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="btn-shotbase-primary h-7.5 sm:h-9 px-2 sm:px-3 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{isArabic ? 'دخول' : 'Sign In'}</span>
              </button>
            )
          )}
        </div>
      </div>
    </header>
  );
};
