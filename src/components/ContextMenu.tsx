import React, { useEffect, useRef } from 'react';
import { Edit3, Sparkles, Image as ImageIcon, Trash2 } from 'lucide-react';

export interface ContextMenuItemAction {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  variant?: 'default' | 'danger';
}

interface ContextMenuProps {
  isOpen: boolean;
  x: number;
  y: number;
  title?: string;
  onClose: () => void;
  onRename: () => void;
  onChangeIcon?: () => void;
  onAutoMatchIcon?: () => void;
  onDelete: () => void;
  customActions?: ContextMenuItemAction[];
  isArabic: boolean;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({
  isOpen,
  x,
  y,
  title,
  onClose,
  onRename,
  onChangeIcon,
  onAutoMatchIcon,
  onDelete,
  customActions,
  isArabic,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Viewport clamping so menu doesn't overflow screen
  const menuWidth = 230;
  const menuHeight = 260;
  const clampedX = Math.max(10, Math.min(x, window.innerWidth - menuWidth - 10));
  const clampedY = Math.max(10, Math.min(y, window.innerHeight - menuHeight - 10));

  return (
    <>
      {/* Mobile Touch Backdrop */}
      <div
        className="fixed inset-0 z-59 md:hidden bg-zinc-950/20 backdrop-blur-2xs"
        onClick={onClose}
      />

      <div
        ref={menuRef}
        dir={isArabic ? 'rtl' : 'ltr'}
        style={{ top: `${clampedY}px`, left: `${clampedX}px` }}
        className="fixed z-60 w-56 rounded-xl bg-white dark:bg-[#18181b] border border-zinc-200/90 dark:border-zinc-800 shadow-xl shadow-zinc-950/10 dark:shadow-zinc-950/40 py-1.5 text-xs text-zinc-800 dark:text-zinc-200 animate-slide-up-fade font-sans select-none"
      >
      {title && (
        <div className="px-3 py-1.5 border-b border-zinc-100 dark:border-zinc-800 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 truncate max-w-full">
          {title}
        </div>
      )}

      <div className="p-1 space-y-0.5">
        {/* Custom actions (if any) */}
        {customActions?.map((action, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => {
              onClose();
              action.onClick();
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80 transition-colors text-start cursor-pointer font-medium"
          >
            {action.icon}
            <span>{action.label}</span>
          </button>
        ))}

        {/* Rename Action */}
        <button
          type="button"
          onClick={() => {
            onClose();
            onRename();
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80 transition-colors text-start cursor-pointer font-medium"
        >
          <Edit3 className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
          <span>{isArabic ? 'إعادة التسمية' : 'Rename'}</span>
        </button>

        {/* Change Icon Action */}
        {onChangeIcon && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onChangeIcon();
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80 transition-colors text-start cursor-pointer font-medium"
          >
            <ImageIcon className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
            <span>{isArabic ? 'تغيير الأيقونة' : 'Change Icon'}</span>
          </button>
        )}

        {/* Auto-Match Icon Action */}
        {onAutoMatchIcon && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onAutoMatchIcon();
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80 transition-colors text-start cursor-pointer font-medium"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>{isArabic ? 'أيقونة ذكية تلقائية' : 'Auto-Match Icon'}</span>
          </button>
        )}
      </div>

      <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />

      {/* Delete Action */}
      <div className="p-1">
        <button
          type="button"
          onClick={() => {
            onClose();
            onDelete();
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700 dark:hover:text-rose-300 transition-colors text-start cursor-pointer font-medium"
        >
          <Trash2 className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
          <span>{isArabic ? 'حذف' : 'Delete'}</span>
        </button>
      </div>
    </div>
  </>
  );
};
