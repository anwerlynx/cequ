import React, { useState } from 'react';
import { X, Plus, BookOpen, Brain, Cpu, Layers, Code, Globe, Database, Terminal, Sparkles } from 'lucide-react';
import { Subject } from '../types/quiz';
import { storageService } from '../services/storage';

interface CreateSubjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (subject: Subject) => void;
  isArabic: boolean;
}

const AVAILABLE_ICONS = [
  { name: 'Brain', label: 'AI & Cognition', icon: Brain },
  { name: 'Cpu', label: 'IoT & Hardware', icon: Cpu },
  { name: 'Layers', label: 'Systems & OS', icon: Layers },
  { name: 'Code', label: 'Programming', icon: Code },
  { name: 'Globe', label: 'Networks & Web', icon: Globe },
  { name: 'Database', label: 'Data & Databases', icon: Database },
  { name: 'Terminal', label: 'DevOps & Cloud', icon: Terminal },
];

const PRESET_COLORS = [
  '#2563EB', // Blue
  '#4F46E5', // Indigo
  '#0D9488', // Teal
  '#D97706', // Amber
  '#E11D48', // Rose
  '#7C3AED', // Violet
  '#059669', // Emerald
];

const QUICK_SUGGESTIONS = [
  { ar: 'الذكاء الاصطناعي و ML', en: 'Artificial Intelligence & ML', icon: 'Brain', color: '#2563EB' },
  { ar: 'نظم التشغيل والتزامن', en: 'Operating Systems & Concurrency', icon: 'Layers', color: '#0D9488' },
  { ar: 'إنترنت الأشياء (IoT)', en: 'Internet of Things (IoT)', icon: 'Cpu', color: '#D97706' },
  { ar: 'أمن المعلومات والسيبراني', en: 'Cybersecurity & Cryptography', icon: 'Terminal', color: '#E11D48' },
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

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const created = storageService.saveSubject({
      title: title.trim(),
      description: description.trim() || (isArabic ? 'مادة دراسية تفاعلية' : 'Interactive Study Subject'),
      color: selectedColor,
      icon: selectedIcon,
    });

    onCreated(created);
    setTitle('');
    setDescription('');
    onClose();
  };

  const handleApplySuggestion = (sug: typeof QUICK_SUGGESTIONS[0]) => {
    setTitle(isArabic ? sug.ar : sug.en);
    setSelectedColor(sug.color);
    setSelectedIcon(sug.icon);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
      <div className="relative bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-100">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-md transition-colors"
              style={{ backgroundColor: selectedColor }}
            >
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {isArabic ? 'إضافة مادة دراسية جديدة' : 'Create New Subject'}
              </h3>
              <p className="text-xs text-slate-500">
                {isArabic ? 'قم بتنظيم محاضراتك واختباراتك في مساحة مخصصة' : 'Organize quizzes and lectures under a dedicated topic'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Suggestion Pills */}
        <div className="mb-4">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
            {isArabic ? 'اقتراحات سريعة للمقررات:' : 'Quick Subject Templates:'}
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {QUICK_SUGGESTIONS.map((sug, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleApplySuggestion(sug)}
                className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-blue-50 hover:text-blue-700 border border-slate-200 transition-all cursor-pointer"
              >
                {isArabic ? sug.ar : sug.en}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              {isArabic ? 'اسم المادة أو المقرر الدراسي *' : 'Subject Title *'}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder={isArabic ? 'مثال: الذكاء الاصطناعي، إنترنت الأشياء، نظم التشغيل...' : 'e.g. Distributed Systems, Neural Networks, IoT...'}
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              {isArabic ? 'وصف مختصر أو المنهج' : 'Description / Scope'}
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder={isArabic ? 'وصف موجز للمادة أو الأهداف الدراسية...' : 'Short overview of topics covered...'}
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          {/* Color Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              {isArabic ? 'لون المادة المميّز' : 'Theme Color'}
            </label>
            <div className="flex items-center gap-2.5 flex-wrap">
              {PRESET_COLORS.map(c => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setSelectedColor(c)}
                  className={`w-8 h-8 rounded-full transition-transform ${selectedColor === c ? 'scale-125 ring-2 ring-offset-2 ring-slate-800' : 'hover:scale-110'
                    }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          {/* Icon Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              {isArabic ? 'الأيقونة الرمزية' : 'Subject Icon'}
            </label>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {AVAILABLE_ICONS.map(item => {
                const IconComp = item.icon;
                const isSelected = selectedIcon === item.name;
                return (
                  <button
                    type="button"
                    key={item.name}
                    onClick={() => setSelectedIcon(item.name)}
                    className={`p-2.5 rounded-2xl border flex flex-col items-center justify-center transition-all cursor-pointer ${isSelected
                      ? 'border-blue-600 bg-blue-50 text-blue-600 shadow-sm'
                      : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                      }`}
                  >
                    <IconComp className="w-5 h-5" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {isArabic ? 'إلغاء' : 'Cancel'}
            </button>

            <button
              type="submit"
              disabled={!title.trim()}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white shadow-md shadow-blue-200 transition-all hover:scale-[1.02] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isArabic ? 'إنشاء المادة' : 'Create Subject'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
