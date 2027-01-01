import React, { useState } from 'react';
import { X, Plus, BookOpen, Brain, Cpu, Layers, Code, Globe, Database, Terminal } from 'lucide-react';
import { Subject } from '../types/quiz';
import { storageService } from '../services/storage';

interface CreateSubjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (subject: Subject) => void;
  isArabic: boolean;
}

const AVAILABLE_ICONS = [
  { name: 'Brain', label: 'AI & ML', icon: Brain },
  { name: 'Cpu', label: 'Systems & IoT', icon: Cpu },
  { name: 'Layers', label: 'Architecture', icon: Layers },
  { name: 'Code', label: 'Programming', icon: Code },
  { name: 'Globe', label: 'Networks', icon: Globe },
  { name: 'Database', label: 'Databases', icon: Database },
  { name: 'Terminal', label: 'Dev & CLI', icon: Terminal },
];

const PRESET_COLORS = [
  '#18181B', // Zinc dark
  '#2563EB', // Blue
  '#0D9488', // Teal
  '#D97706', // Amber
  '#7C3AED', // Violet
  '#059669', // Emerald
  '#E11D48', // Rose
];

const QUICK_SUGGESTIONS = [
  { ar: 'الذكاء الاصطناعي و ML', en: 'Artificial Intelligence & ML', icon: 'Brain', color: '#18181B' },
  { ar: 'نظم التشغيل والتزامن', en: 'Operating Systems & Systems', icon: 'Layers', color: '#0D9488' },
  { ar: 'إنترنت الأشياء (IoT)', en: 'Internet of Things (IoT)', icon: 'Cpu', color: '#D97706' },
  { ar: 'قواعد البيانات و SQL', en: 'Database Systems & SQL', icon: 'Database', color: '#7C3AED' },
  { ar: 'شبكات الحاسوب', en: 'Computer Networks & Cloud', icon: 'Globe', color: '#059669' },
];

export const CreateSubjectModal: React.FC<CreateSubjectModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  isArabic,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedColor, setSelectedColor] = useState(PRESET_COLORS[0]);
  const [selectedIcon, setSelectedIcon] = useState('Brain');

  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    const existing = storageService.findDuplicateSubject(trimmed);
    if (existing) {
      setDuplicateWarning(
        isArabic
          ? `توجد مادة بنفس الاسم بالفعل ("${existing.title}"). يرجى اختيار اسم مختلف أو فتح المادة الموجودة.`
          : `A subject named "${existing.title}" already exists. Please use a different name.`
      );
      return;
    }

    const created = storageService.saveSubject({
      title: trimmed,
      description: description.trim() || (isArabic ? 'مادة دراسية' : 'Study Course'),
      color: selectedColor,
      icon: selectedIcon,
    });

    onCreated(created);
    setTitle('');
    setDescription('');
    setDuplicateWarning(null);
    onClose();
  };

  const handleApplySuggestion = (sug: typeof QUICK_SUGGESTIONS[0]) => {
    setTitle(isArabic ? sug.ar : sug.en);
    setSelectedColor(sug.color);
    setSelectedIcon(sug.icon);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-zinc-900/40 dark:bg-zinc-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fade-in">
      <div className="relative bg-white dark:bg-[#18181b] rounded-xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-4 sm:p-6 border border-zinc-200/90 dark:border-zinc-800 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <span
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: selectedColor }}
            />
            <div>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {isArabic ? 'إضافة مادة دراسية جديدة' : 'Create New Subject'}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 font-normal">
                {isArabic ? 'قم بتنظيم محاضراتك واختباراتك في مساحة مخصصة' : 'Organize lectures and quizzes under a topic'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Suggestion Chips */}
        <div className="mb-4">
          <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500 uppercase tracking-wider block mb-1.5">
            {isArabic ? 'اقتراحات سريعة:' : 'Quick suggestions:'}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_SUGGESTIONS.slice(0, 4).map((sug, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleApplySuggestion(sug)}
                className="text-[11px] font-medium px-2 py-0.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
              >
                {isArabic ? sug.ar : sug.en}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              {isArabic ? 'اسم المادة أو الكورس' : 'Course Title'}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={e => {
                setTitle(e.target.value);
                if (duplicateWarning) setDuplicateWarning(null);
              }}
              placeholder={isArabic ? 'مثال: الذكاء الاصطناعي (AI)' : 'e.g. Operating Systems'}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 focus:outline-none focus:border-zinc-900 dark:focus:border-zinc-400 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
            />
            {duplicateWarning && (
              <p className="mt-1.5 text-[11px] font-medium text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-lg px-2.5 py-1.5">
                {duplicateWarning}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              {isArabic ? 'وصف مختصر (اختياري)' : 'Description (Optional)'}
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder={isArabic ? 'وصف أو ملخص لموضوعات المادة...' : 'Brief description of the topics covered...'}
              className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 focus:outline-none focus:border-zinc-900 dark:focus:border-zinc-400 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 resize-none"
            />
          </div>

          {/* Color Selector */}
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              {isArabic ? 'لون التمييز' : 'Accent Color'}
            </label>
            <div className="flex items-center gap-2">
              {PRESET_COLORS.map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSelectedColor(c)}
                  className={`w-6 h-6 rounded-full transition-all cursor-pointer ${
                    selectedColor === c ? 'ring-2 ring-zinc-900 dark:ring-white ring-offset-2 dark:ring-offset-zinc-900' : 'hover:opacity-80'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200 cursor-pointer"
            >
              {isArabic ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={!title.trim()}
              className="btn-tactile-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isArabic ? 'إنشاء المادة' : 'Create Subject'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
