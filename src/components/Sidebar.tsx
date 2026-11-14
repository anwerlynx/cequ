import React from 'react';
import {
  Home,
  BookOpen,
  Sparkles,
  RotateCcw,
  Calendar,
  Search,
  ChevronLeft,
  ChevronRight,
  Globe,
  Plus,
  Flame
} from 'lucide-react';
import { CequLogo } from './CequLogo';

export type MainNavTab = 'home' | 'library' | 'planner' | 'mistakes';

interface SidebarProps {
  currentNav: MainNavTab;
  onSelectNav: (nav: MainNavTab) => void;
  onOpenCreateSubject: () => void;
  onOpenSearch: () => void;
  language: 'en' | 'ar';
  onToggleLanguage: () => void;
  isCollapsed: boolean;
  onToggleCollapsed: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentNav,
  onSelectNav,
  onOpenCreateSubject,
  onOpenSearch,
  language,
  onToggleLanguage,
  isCollapsed,
  onToggleCollapsed,
}) => {
  const isArabic = language === 'ar';

  return (
    <aside
      className={`fixed top-0 bottom-0 z-40 bg-white border-e border-slate-200 transition-all duration-300 hidden md:flex flex-col justify-between ${isArabic ? 'right-0' : 'left-0'
        } ${isCollapsed ? 'w-20' : 'w-64'}`}
    >
      {/* Top Branding & Toggle */}
      <div>
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-100">
          <button
            onClick={() => onSelectNav('home')}
            className="flex items-center gap-3 overflow-hidden text-start focus:outline-none cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-200 flex-shrink-0 p-2 group-hover:scale-105 transition-transform">
              <CequLogo className="w-full h-full text-white" />
            </div>
            {!isCollapsed && (
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-xl text-slate-900 tracking-tight lowercase">
                    cequ
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-blue-50 text-blue-700 border border-blue-200 uppercase tracking-wider">
                    AI
                  </span>
                </div>
                <span className="text-[11px] text-slate-400 font-medium -mt-0.5">
                  {isArabic ? 'منصة الدراسة الذكية' : 'Smart Study Platform'}
                </span>
              </div>
            )}
          </button>

          <button
            onClick={onToggleCollapsed}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors hidden md:block cursor-pointer"
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <ChevronRight className={`w-4 h-4 ${isArabic ? 'rotate-180' : ''}`} />
            ) : (
              <ChevronLeft className={`w-4 h-4 ${isArabic ? 'rotate-180' : ''}`} />
            )}
          </button>
        </div>

        {/* Quick Search Shortcut */}
        <div className="p-3 pb-1">
          <button
            onClick={onOpenSearch}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors border border-slate-200/80 cursor-pointer ${isCollapsed ? 'justify-center px-1' : ''
              }`}
            title="Search (Ctrl + K)"
          >
            <Search className="w-4 h-4 text-slate-400 flex-shrink-0" />
            {!isCollapsed && (
              <div className="flex-1 flex items-center justify-between">
                <span>{isArabic ? 'بحث سريع...' : 'Quick search...'}</span>
                <kbd className="text-[10px] bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200 font-bold text-slate-400">
                  Ctrl+K
                </kbd>
              </div>
            )}
          </button>
        </div>

        {/* Primary Action Button (Create) */}
        <div className="p-3 pt-2">
          <button
            onClick={onOpenCreateSubject}
            className={`w-full flex items-center justify-center gap-2 py-3 px-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md shadow-blue-200 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer ${isCollapsed ? 'p-3' : ''
              }`}
          >
            <Plus className="w-4 h-4 flex-shrink-0" />
            {!isCollapsed && <span>{isArabic ? 'إنشاء مادة جديدة' : 'Create Subject'}</span>}
          </button>
        </div>

        {/* Nav Items */}
        <nav className="px-3 space-y-1">
          {/* Home */}
          <button
            onClick={() => onSelectNav('home')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${currentNav === 'home'
              ? 'bg-blue-50 text-blue-700 font-bold'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
          >
            <Home className="w-5 h-5 flex-shrink-0 text-slate-500" />
            {!isCollapsed && <span>{isArabic ? 'الرئيسية' : 'Home'}</span>}
          </button>

          {/* Library */}
          <button
            onClick={() => onSelectNav('library')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${currentNav === 'library'
              ? 'bg-blue-50 text-blue-700 font-bold'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
          >
            <BookOpen className="w-5 h-5 flex-shrink-0 text-slate-500" />
            {!isCollapsed && <span>{isArabic ? 'المكتبة والمواد' : 'Study Sets'}</span>}
          </button>

          {/* Study Planner */}
          <button
            onClick={() => onSelectNav('planner')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${currentNav === 'planner'
              ? 'bg-blue-50 text-blue-700 font-bold'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
          >
            <div className="flex items-center gap-3">
              <Calendar className="w-5 h-5 flex-shrink-0 text-blue-600" />
              {!isCollapsed && <span>{isArabic ? 'خطة المذاكرة' : 'Study Planner'}</span>}
            </div>
            {!isCollapsed && (
              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-blue-100 text-blue-700">
                AI
              </span>
            )}
          </button>

          {/* Mistakes Mode */}
          <button
            onClick={() => onSelectNav('mistakes')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${currentNav === 'mistakes'
              ? 'bg-amber-50 text-amber-800 font-bold'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
          >
            <RotateCcw className="w-5 h-5 flex-shrink-0 text-amber-500" />
            {!isCollapsed && <span>{isArabic ? 'مراجعة الأخطاء' : 'Mistakes Mode'}</span>}
          </button>
        </nav>
      </div>

      {/* Bottom Section: Streak & Language */}
      <div className="p-3 border-t border-slate-100 space-y-2">
        {/* Streak card (Quizgecko style) */}
        {!isCollapsed ? (
          <div className="p-3.5 rounded-2xl bg-gradient-to-tr from-amber-500/10 via-orange-500/10 to-amber-500/5 border border-amber-200/80 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-sm">
                <Flame className="w-4 h-4 fill-white" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-900 block leading-tight">
                  {isArabic ? '3 أيام متتالية' : '3 Day Streak'}
                </span>
                <span className="text-[10px] text-amber-700 font-semibold">
                  {isArabic ? 'واصل التعلم اليوم!' : 'Study active today!'}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex justify-center p-2 text-amber-500" title="Streak: 3 Days">
            <Flame className="w-6 h-6 fill-amber-500" />
          </div>
        )}

        {/* Language switch */}
        <button
          onClick={onToggleLanguage}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer ${isCollapsed ? 'justify-center px-1' : ''
            }`}
        >
          <Globe className="w-4 h-4 text-blue-600 flex-shrink-0" />
          {!isCollapsed && <span>{isArabic ? 'English (LTR)' : 'العربية (RTL)'}</span>}
        </button>
      </div>
    </aside>
  );
};
