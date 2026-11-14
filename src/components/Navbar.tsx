import React from 'react';
import { Globe, Plus, Home, Search, Menu, LogIn, LogOut, User as UserIcon } from 'lucide-react';
import { CequLogo } from './CequLogo';
import type { AuthUser } from '../services/authService';

interface NavbarProps {
  currentView: string;
  onNavigateHome: () => void;
  onOpenCreateSubject: () => void;
  onOpenSearch?: () => void;
  onToggleMobileMenu?: () => void;
  language: 'en' | 'ar';
  onToggleLanguage: () => void;
  user?: AuthUser | null;
  onOpenAuth?: () => void;
  onSignOut?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigateHome,
  onOpenCreateSubject,
  onOpenSearch,
  onToggleMobileMenu,
  language,
  onToggleLanguage,
  user,
  onOpenAuth,
  onSignOut,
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

          {/* User Auth Strip (Shotbase Electric Blue Button or Profile Dropdown) */}
          {user ? (
            <div className="flex items-center gap-1 sm:gap-1.5 ps-1 border-s border-zinc-200">
              <div
                className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-zinc-100 border border-zinc-200/80 text-xs font-semibold text-zinc-800"
                title={user.email}
              >
                <div className="w-5 h-5 rounded-full bg-[#00bcff] text-white flex items-center justify-center text-[10px] font-bold">
                  {user.fullName?.charAt(0).toUpperCase() || user.email.charAt(0).toUpperCase()}
                </div>
                <span className="max-w-[75px] sm:max-w-[110px] truncate hidden xs:inline">
                  {user.fullName || user.email.split('@')[0]}
                </span>
              </div>

              {onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  title={isArabic ? 'تسجيل الخروج' : 'Sign Out'}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-zinc-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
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
                className="btn-shotbase-primary h-8 sm:h-9 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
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
