import React, { useState } from 'react';
import {
  Home,
  RotateCcw,
  Search,
  ChevronLeft,
  ChevronRight,
  Globe,
  Plus,
  MoreVertical,
  Database,
  X,
  LogIn,
  LogOut,
  Sun,
  Moon,
  Download
} from 'lucide-react';
import { Subject } from '../types/quiz';
import { CequLogo } from './CequLogo';
import { ContextMenu } from './ContextMenu';
import { IconPickerModal } from './IconPickerModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DynamicIcon } from '../services/iconService';
import { storageService } from '../services/storage';
import { isSupabaseConfigured } from '../services/supabaseClient';
import type { AuthUser } from '../services/authService';

export type MainNavTab = 'home' | 'mistakes';

interface SidebarProps {
  currentNav: MainNavTab;
  onSelectNav: (nav: MainNavTab) => void;
  subjects: Subject[];
  selectedSubjectId?: string;
  onSelectSubject: (subject: Subject) => void;
  onOpenCreateSubject: () => void;
  onOpenImportShared?: () => void;
  onOpenSearch: () => void;
  onOpenSupabaseModal?: () => void;
  onRefreshSubjects?: () => void;
  language: 'en' | 'ar';
  onToggleLanguage: () => void;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  isCollapsed: boolean;
  onToggleCollapsed: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  user?: AuthUser | null;
  onOpenAuth?: () => void;
  onSignOut?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentNav,
  onSelectNav,
  subjects,
  selectedSubjectId,
  onSelectSubject,
  onOpenCreateSubject,
  onOpenImportShared,
  onOpenSearch,
  onOpenSupabaseModal,
  onRefreshSubjects,
  language,
  onToggleLanguage,
  theme = 'dark',
  onToggleTheme,
  isCollapsed,
  onToggleCollapsed,
  isMobileOpen = false,
  onCloseMobile,
  user,
  onOpenAuth,
  onSignOut,
}) => {
  const isArabic = language === 'ar';

  // Context Menu State
  const [contextMenuState, setContextMenuState] = useState<{
    isOpen: boolean;
    x: number;
    y: number;
    subject: Subject | null;
  }>({ isOpen: false, x: 0, y: 0, subject: null });

  // Inline Rename State
  const [renamingSubjectId, setRenamingSubjectId] = useState<string | null>(null);
  const [renamingText, setRenamingText] = useState('');

  // Icon Picker State
  const [iconPickerSubject, setIconPickerSubject] = useState<Subject | null>(null);

  // Delete Confirm State
  const [deletingSubject, setDeletingSubject] = useState<Subject | null>(null);

  // Trigger Context Menu
  const handleOpenContextMenu = (subject: Subject, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenuState({
      isOpen: true,
      x: e.clientX,
      y: e.clientY,
      subject,
    });
  };

  // Start Inline Rename
  const handleStartRename = (subject: Subject) => {
    setRenamingSubjectId(subject.id);
    setRenamingText(subject.title);
  };

  // Save Inline Rename
  const handleSaveRename = (subjectId: string) => {
    if (!renamingText.trim()) {
      setRenamingSubjectId(null);
      return;
    }
    storageService.updateSubject(subjectId, { title: renamingText.trim() });
    setRenamingSubjectId(null);
    onRefreshSubjects?.();
  };

  // Auto-Match Icon
  const handleAutoMatchIcon = (subject: Subject) => {
    storageService.autoAssignSubjectIcon(subject.id);
    onRefreshSubjects?.();
  };

  // Select New Icon
  const handleSelectIcon = (iconName: string) => {
    if (!iconPickerSubject) return;
    storageService.updateSubject(iconPickerSubject.id, { icon: iconName });
    setIconPickerSubject(null);
    onRefreshSubjects?.();
  };

  // Confirm Delete
  const handleConfirmDelete = () => {
    if (!deletingSubject) return;
    storageService.deleteSubject(deletingSubject.id);
    setDeletingSubject(null);
    onRefreshSubjects?.();
  };

  const isConnectedToSupabase = isSupabaseConfigured();

  // Helper to render sidebar inner content
  const renderSidebarBody = (collapsed: boolean, isMobile: boolean) => (
    <>
      {/* Top Branding & Search */}
      <div className="flex-1 flex flex-col min-h-0">
        {/* Header */}
        <div
          className={`${
            collapsed
              ? 'py-3.5 px-2 flex flex-col items-center gap-2'
              : 'h-14 sm:h-16 flex items-center justify-between px-4'
          } border-b border-zinc-100 dark:border-zinc-800 flex-shrink-0`}
        >
          <button
            onClick={() => {
              onSelectNav('home');
              if (isMobile) onCloseMobile?.();
            }}
            className={`flex items-center gap-2.5 overflow-hidden text-start focus:outline-none cursor-pointer group ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            <div className="w-8 h-8 rounded-lg bg-zinc-900 dark:bg-zinc-800 border border-zinc-800 dark:border-zinc-700 flex items-center justify-center text-white flex-shrink-0 p-1.5 transition-colors shadow-2xs">
              <CequLogo className="w-full h-full text-white" />
            </div>
            {!collapsed && (
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-lg text-zinc-900 dark:text-zinc-100 tracking-tight lowercase">
                  cequ
                </span>
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700">
                  AI
                </span>
              </div>
            )}
          </button>

          {!isMobile ? (
            <button
              onClick={onToggleCollapsed}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors hidden lg:block cursor-pointer"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? (
                <ChevronRight className={`w-4 h-4 ${isArabic ? 'rotate-180' : ''}`} />
              ) : (
                <ChevronLeft className={`w-4 h-4 ${isArabic ? 'rotate-180' : ''}`} />
              )}
            </button>
          ) : (
            <button
              onClick={onCloseMobile}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              title={isArabic ? 'إغلاق القائمة' : 'Close menu'}
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Search Box */}
        <div className="p-3 pb-2 flex-shrink-0">
          <button
            onClick={() => {
              onOpenSearch();
              if (isMobile) onCloseMobile?.();
            }}
            className={`cursor-pointer transition-colors ${
              collapsed
                ? 'w-9 h-9 mx-auto flex items-center justify-center rounded-lg text-zinc-400 bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                : 'w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-normal text-zinc-400 dark:text-zinc-500 bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 hover:text-zinc-600 dark:hover:text-zinc-300'
            }`}
            title="Search (Ctrl + K)"
          >
            <div className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 flex-shrink-0" />
              {!collapsed && <span>{isArabic ? 'بحث سريع...' : 'Search...'}</span>}
            </div>
            {!collapsed && (
              <kbd className="kbd-keycap text-[10px]">
                Ctrl+K
              </kbd>
            )}
          </button>
        </div>

        {/* Main Nav Items */}
        <nav className="px-3 space-y-1 flex-shrink-0">
          <button
            onClick={() => {
              onSelectNav('home');
              if (isMobile) onCloseMobile?.();
            }}
            className={`transition-colors cursor-pointer ${
              collapsed
                ? 'w-9 h-9 mx-auto flex items-center justify-center rounded-lg'
                : 'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs sm:text-sm'
            } ${
              currentNav === 'home' && !selectedSubjectId
                ? 'bg-zinc-900/[0.06] dark:bg-zinc-800 text-zinc-950 dark:text-zinc-100 font-semibold border border-zinc-200/70 dark:border-zinc-700 shadow-2xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/60 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
            title={isArabic ? 'جميع المواد' : 'All Subjects'}
          >
            <Home className="w-4 h-4 flex-shrink-0 text-zinc-500 dark:text-zinc-400" />
            {!collapsed && <span>{isArabic ? 'جميع المواد' : 'All Subjects'}</span>}
          </button>

          <button
            onClick={() => {
              onSelectNav('mistakes');
              if (isMobile) onCloseMobile?.();
            }}
            className={`transition-colors cursor-pointer ${
              collapsed
                ? 'w-9 h-9 mx-auto flex items-center justify-center rounded-lg'
                : 'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs sm:text-sm'
            } ${
              currentNav === 'mistakes'
                ? 'bg-zinc-900/[0.06] dark:bg-zinc-800 text-zinc-950 dark:text-zinc-100 font-semibold border border-zinc-200/70 dark:border-zinc-700 shadow-2xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/60 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
            title={isArabic ? 'بنك الأخطاء' : 'Mistakes Bank'}
          >
            <RotateCcw className="w-4 h-4 flex-shrink-0 text-zinc-500 dark:text-zinc-400" />
            {!collapsed && <span>{isArabic ? 'بنك الأخطاء' : 'Mistakes Bank'}</span>}
          </button>
        </nav>

        {/* Direct Subjects List Section */}
        <div className="px-3 pt-4 pb-2 flex-1 flex flex-col min-h-0">
          {!collapsed && (
            <div className="flex items-center justify-between px-1 mb-1.5 flex-shrink-0">
              <span className="text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
                {isArabic ? 'المواد الدراسية' : 'Courses & Subjects'}
              </span>

              <div className="flex items-center gap-1">
                {onOpenImportShared && (
                  <button
                    onClick={() => {
                      onOpenImportShared();
                      if (isMobile) onCloseMobile?.();
                    }}
                    className="inline-flex items-center gap-1 p-1 rounded-md text-zinc-400 hover:text-[#00bcff] hover:bg-sky-50 dark:hover:bg-sky-950/30 text-[11px] font-medium transition-colors cursor-pointer"
                    title={isArabic ? 'استيراد امتحان مشترك' : 'Import Shared Exam'}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isArabic ? 'استيراد' : 'Import'}</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    onOpenCreateSubject();
                    if (isMobile) onCloseMobile?.();
                  }}
                  className="inline-flex items-center gap-1 p-1 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-[11px] font-medium transition-colors cursor-pointer"
                  title={isArabic ? 'إضافة مادة' : 'New Subject'}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isArabic ? 'جديد' : 'New'}</span>
                </button>
              </div>
            </div>
          )}

          <div className="overflow-y-auto space-y-1 flex-1 pe-1">
            {subjects.map(subject => {
              const isSelected = selectedSubjectId === subject.id;
              const isRenaming = renamingSubjectId === subject.id;

              if (isRenaming && !collapsed) {
                return (
                  <div key={subject.id} className="p-1">
                    <input
                      type="text"
                      autoFocus
                      value={renamingText}
                      onChange={(e) => setRenamingText(e.target.value)}
                      onBlur={() => handleSaveRename(subject.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveRename(subject.id);
                        if (e.key === 'Escape') setRenamingSubjectId(null);
                      }}
                      className="w-full px-2 py-1 text-xs rounded-md border border-zinc-900 dark:border-zinc-500 focus:outline-none bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 font-medium"
                    />
                  </div>
                );
              }

              return (
                <div
                  key={subject.id}
                  onContextMenu={(e) => handleOpenContextMenu(subject, e)}
                  className={`group relative flex items-center justify-between rounded-lg transition-colors ${
                    isSelected
                      ? 'bg-zinc-900/[0.06] dark:bg-zinc-800 text-zinc-950 dark:text-zinc-100 font-semibold border border-zinc-200/70 dark:border-zinc-700 shadow-2xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/60 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <button
                    onClick={() => {
                      onSelectSubject(subject);
                      if (isMobile) onCloseMobile?.();
                    }}
                    className={`flex items-center gap-2.5 px-2.5 py-1.5 text-xs text-start cursor-pointer flex-1 min-w-0 ${
                      collapsed ? 'justify-center w-9 h-9 p-0 mx-auto' : ''
                    }`}
                    title={subject.title}
                  >
                    <div className="flex-shrink-0 text-zinc-700 dark:text-zinc-300">
                      <DynamicIcon name={subject.icon} className="w-3.5 h-3.5" style={{ color: subject.color }} />
                    </div>

                    {!collapsed && (
                      <span dir="auto" className="truncate flex-1 text-zinc-800 dark:text-zinc-200 font-medium text-xs">
                        {subject.title}
                      </span>
                    )}
                  </button>

                  {/* Context Menu Button */}
                  {!collapsed && (
                    <button
                      type="button"
                      onClick={(e) => handleOpenContextMenu(subject, e)}
                      className="opacity-60 group-hover:opacity-100 p-1 text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 rounded transition-opacity me-1 cursor-pointer"
                      title={isArabic ? 'خيارات المادة' : 'Subject options'}
                    >
                      <MoreVertical className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}

            {subjects.length === 0 && !collapsed && (
              <div className="py-3 px-2 text-center text-xs text-zinc-400 dark:text-zinc-500">
                {isArabic ? 'لا توجد مواد مضافة بعد' : 'No subjects added yet'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Section: Auth, Supabase Cloud & Language Switcher */}
      <div className="p-3 border-t border-zinc-100 dark:border-zinc-800 flex-shrink-0 space-y-1.5">
        {/* User Account / Sign In */}
        {user ? (
          <div
            className={`w-full flex items-center justify-between p-2 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800 ${
              collapsed ? 'justify-center p-1.5' : ''
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-full bg-[#00bcff] text-white flex items-center justify-center text-[10px] font-bold flex-shrink-0 shadow-2xs">
                {user.fullName?.charAt(0).toUpperCase() || user.email.charAt(0).toUpperCase()}
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {user.fullName || user.email.split('@')[0]}
                  </p>
                  <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">{user.email}</p>
                </div>
              )}
            </div>

            {!collapsed && onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                title={isArabic ? 'تسجيل الخروج' : 'Sign Out'}
                className="p-1 rounded-md text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer flex-shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : (
          onOpenAuth && (
            <button
              type="button"
              onClick={() => {
                onOpenAuth();
                if (isMobile) onCloseMobile?.();
              }}
              className={`w-full btn-shotbase-primary py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                collapsed ? 'p-2' : 'px-3'
              }`}
              title={isArabic ? 'تسجيل الدخول' : 'Sign In'}
            >
              <LogIn className="w-3.5 h-3.5" />
              {!collapsed && <span>{isArabic ? 'تسجيل الدخول' : 'Sign In'}</span>}
            </button>
          )
        )}

        {/* Theme & Language Switchers */}
        <div className={`flex items-center gap-1.5 ${collapsed ? 'flex-col' : 'flex-row'}`}>
          {onToggleTheme && (
            <button
              onClick={onToggleTheme}
              className={`transition-colors cursor-pointer ${
                collapsed
                  ? 'w-9 h-9 mx-auto flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-800'
                  : 'flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-50 dark:hover:bg-zinc-800/80 border border-zinc-200/80 dark:border-zinc-800'
              }`}
              title={theme === 'dark' ? (isArabic ? 'الوضع الفاتح' : 'Light Mode') : (isArabic ? 'الوضع الداكن' : 'Dark Mode')}
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 flex-shrink-0" />
              )}
              {!collapsed && <span>{theme === 'dark' ? (isArabic ? 'فاتح' : 'Light') : (isArabic ? 'داكن' : 'Dark')}</span>}
            </button>
          )}

          <button
            onClick={onToggleLanguage}
            className={`transition-colors cursor-pointer ${
              collapsed
                ? 'w-9 h-9 mx-auto flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-800'
                : 'flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-50 dark:hover:bg-zinc-800/80 border border-zinc-200/80 dark:border-zinc-800'
            }`}
            title={isArabic ? 'English (LTR)' : 'العربية (RTL)'}
          >
            <Globe className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 flex-shrink-0" />
            {!collapsed && <span>{isArabic ? 'English' : 'عربي'}</span>}
          </button>
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* 1. Desktop Persistent Sidebar */}
      <aside
        className={`fixed top-0 bottom-0 z-40 bg-white dark:bg-[#09090b] border-e border-zinc-200/80 dark:border-zinc-800 transition-all duration-300 hidden lg:flex flex-col justify-between ${
          isArabic ? 'right-0' : 'left-0'
        } ${isCollapsed ? 'w-20' : 'w-64'}`}
      >
        {renderSidebarBody(isCollapsed, false)}
      </aside>

      {/* 2. Mobile & Tablet Drawer Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-50 bg-zinc-950/40 backdrop-blur-xs lg:hidden animate-fade-in"
        />
      )}

      {/* 3. Mobile & Tablet Slide-Over Drawer */}
      <aside
        className={`fixed top-0 bottom-0 z-50 bg-white dark:bg-[#09090b] border-e border-zinc-200/80 dark:border-zinc-800 transition-transform duration-300 ease-in-out flex flex-col justify-between w-72 max-w-[85vw] lg:hidden shadow-2xl ${
          isArabic ? 'right-0' : 'left-0'
        } ${
          isMobileOpen
            ? 'translate-x-0'
            : isArabic
            ? 'translate-x-full'
            : '-translate-x-full'
        }`}
      >
        {renderSidebarBody(false, true)}
      </aside>

      {/* Context Menu */}
      <ContextMenu
        isOpen={contextMenuState.isOpen}
        x={contextMenuState.x}
        y={contextMenuState.y}
        title={contextMenuState.subject?.title}
        onClose={() => setContextMenuState(prev => ({ ...prev, isOpen: false }))}
        onRename={() => {
          if (contextMenuState.subject) handleStartRename(contextMenuState.subject);
        }}
        onChangeIcon={() => {
          if (contextMenuState.subject) setIconPickerSubject(contextMenuState.subject);
        }}
        onAutoMatchIcon={() => {
          if (contextMenuState.subject) handleAutoMatchIcon(contextMenuState.subject);
        }}
        onDelete={() => {
          if (contextMenuState.subject) setDeletingSubject(contextMenuState.subject);
        }}
        isArabic={isArabic}
      />

      {/* Icon Picker Modal */}
      <IconPickerModal
        isOpen={!!iconPickerSubject}
        currentIcon={iconPickerSubject?.icon}
        itemTitle={iconPickerSubject?.title}
        onSelectIcon={handleSelectIcon}
        onClose={() => setIconPickerSubject(null)}
        isArabic={isArabic}
      />

      {/* Confirm Delete Modal */}
      <ConfirmDeleteModal
        isOpen={!!deletingSubject}
        title={isArabic ? `حذف مادة "${deletingSubject?.title}"` : `Delete course "${deletingSubject?.title}"`}
        description={
          isArabic
            ? 'سيتم حذف المادة وجميع المحاضرات والاختبارات والملاحظات وسجل المحاولات التابعة لها نهائياً.'
            : 'This will permanently delete this course along with all lectures, quizzes, and note attachments.'
        }
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingSubject(null)}
        isArabic={isArabic}
      />
    </>
  );
};
