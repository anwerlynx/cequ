import React, { useState, useEffect } from 'react';
import { X, Search } from 'lucide-react';
import { AVAILABLE_ICONS } from '../services/iconService';

interface IconPickerModalProps {
  isOpen: boolean;
  currentIcon?: string;
  itemTitle?: string;
  onSelectIcon: (iconName: string) => void;
  onClose: () => void;
  isArabic: boolean;
}

export const IconPickerModal: React.FC<IconPickerModalProps> = ({
  isOpen,
  currentIcon,
  itemTitle,
  onSelectIcon,
  onClose,
  isArabic,
}) => {
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filteredIcons = AVAILABLE_ICONS.filter(item => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.label.toLowerCase().includes(q) ||
      item.labelAr.toLowerCase().includes(q)
    );
  });

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-70 bg-zinc-900/40 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fade-in"
    >
      <div
        dir={isArabic ? 'rtl' : 'ltr'}
        className="relative bg-white dark:bg-[#18181b] rounded-xl max-w-md w-full max-h-[85dvh] border border-zinc-200/90 dark:border-zinc-800 shadow-xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between bg-zinc-50/50 dark:bg-zinc-900/50">
          <div>
            <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              {isArabic ? 'اختر أيقونة المادة' : 'Select Course Icon'}
            </h3>
            {itemTitle && (
              <p dir="auto" className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate max-w-xs">
                {itemTitle}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Input */}
        <div className="p-3 border-b border-zinc-100 dark:border-zinc-800/80">
          <div className="relative">
            <Search className={`w-3.5 h-3.5 text-zinc-400 absolute top-1/2 -translate-y-1/2 ${isArabic ? 'right-2.5' : 'left-2.5'}`} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isArabic ? 'بحث عن أيقونة (مثال: Brain, Code, Cpu)...' : 'Search icon...'}
              className={`w-full py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 text-xs focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:focus:ring-zinc-100 ${
                isArabic ? 'pr-8 pl-3' : 'pl-8 pr-3'
              }`}
            />
          </div>
        </div>

        {/* Icons Grid */}
        <div className="p-3 max-h-72 overflow-y-auto grid grid-cols-4 sm:grid-cols-5 gap-2">
          {filteredIcons.map(({ name, label, labelAr, icon: IconComponent }) => {
            const isSelected = currentIcon === name;

            return (
              <button
                key={name}
                type="button"
                onClick={() => {
                  onSelectIcon(name);
                  onClose();
                }}
                className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer text-center group ${
                  isSelected
                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900 shadow-xs font-semibold'
                    : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 hover:bg-zinc-50 dark:hover:bg-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                }`}
                title={`${label} (${labelAr})`}
              >
                <IconComponent className={`w-5 h-5 ${isSelected ? 'text-white dark:text-zinc-900' : 'text-zinc-700 dark:text-zinc-300 group-hover:scale-110 transition-transform'}`} />
                <span className={`text-[10px] truncate max-w-full ${isSelected ? 'text-zinc-200 dark:text-zinc-800' : 'text-zinc-500 dark:text-zinc-400'}`}>
                  {name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-zinc-50/50 dark:bg-zinc-900/50 border-t border-zinc-100 dark:border-zinc-800/80 flex justify-end">
          <button
            onClick={onClose}
            className="btn-tactile-secondary px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer"
          >
            {isArabic ? 'إلغاء' : 'Cancel'}
          </button>
        </div>
      </div>
    </div>
  );
};
