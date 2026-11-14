import React, { useState, useEffect, useRef } from 'react';
import { Search, X, BookOpen, FileQuestion, ArrowRight, CornerDownLeft, Sparkles } from 'lucide-react';
import { Subject, Quiz } from '../types/quiz';
import { storageService } from '../services/storage';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectSubject: (subject: Subject) => void;
  onSelectQuiz: (quiz: Quiz) => void;
  isArabic: boolean;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  onSelectSubject,
  onSelectQuiz,
  isArabic,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const subjects = storageService.getSubjects();
  const quizzes = storageService.getQuizzes();

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const trimmed = query.trim().toLowerCase();

  // Results computation
  const matchedSubjects = trimmed
    ? subjects.filter(
        s =>
          s.title.toLowerCase().includes(trimmed) ||
          s.description.toLowerCase().includes(trimmed)
      )
    : subjects.slice(0, 3);

  const matchedQuizzes = trimmed
    ? quizzes.filter(
        q =>
          q.title.toLowerCase().includes(trimmed) ||
          q.lecture_summary.toLowerCase().includes(trimmed) ||
          q.questions.some(qn => qn.question_text.toLowerCase().includes(trimmed))
      )
    : quizzes.slice(0, 3);

  const allResults = [
    ...matchedSubjects.map(s => ({ type: 'subject' as const, data: s })),
    ...matchedQuizzes.map(q => ({ type: 'quiz' as const, data: q })),
  ];

  const handleSelect = (index: number) => {
    const item = allResults[index];
    if (!item) return;
    if (item.type === 'subject') {
      onSelectSubject(item.data);
    } else {
      onSelectQuiz(item.data);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-sm flex items-start justify-center pt-20 sm:pt-28 px-4 animate-fade-in">
      <div className="relative bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden">
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-100">
          <Search className="w-5 h-5 text-slate-400 flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex(prev => (prev + 1) % Math.max(1, allResults.length));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex(prev => (prev - 1 + allResults.length) % Math.max(1, allResults.length));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                handleSelect(selectedIndex);
              }
            }}
            placeholder={
              isArabic
                ? 'ابحث في المواد، الاختبارات، الأسئلة، أو ملخصات المحاضرات...'
                : 'Search subjects, quizzes, questions, or lecture summaries...'
            }
            className="flex-1 bg-transparent text-sm sm:text-base font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          {query ? (
            <button
              onClick={() => setQuery('')}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-500">
              ESC
            </kbd>
          )}
        </div>

        {/* Results List */}
        <div className="max-h-96 overflow-y-auto p-3 space-y-1">
          {allResults.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <Sparkles className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <p className="text-sm font-semibold">
                {isArabic ? 'لم يتم العثور على نتائج تطابق بحثك' : 'No matching results found'}
              </p>
            </div>
          ) : (
            allResults.map((item, idx) => {
              const isSelected = idx === selectedIndex;

              if (item.type === 'subject') {
                const subj = item.data;
                const stats = storageService.getSubjectStats(subj.id);

                return (
                  <button
                    key={'s-' + subj.id}
                    onClick={() => {
                      onSelectSubject(subj);
                      onClose();
                    }}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`w-full flex items-center justify-between p-3.5 rounded-2xl text-start transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50 text-blue-900 ring-1 ring-blue-200'
                        : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-sm flex-shrink-0"
                        style={{ backgroundColor: subj.color }}
                      >
                        <BookOpen className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold">{subj.title}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            {isArabic ? 'مادة دراسية' : 'Subject'}
                          </span>
                        </div>
                        <span className="text-xs text-slate-400 line-clamp-1">
                          {subj.description}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                      <span>{stats.totalQuizzes} {isArabic ? 'اختبارات' : 'quizzes'}</span>
                      <CornerDownLeft className="w-3.5 h-3.5 opacity-60" />
                    </div>
                  </button>
                );
              } else {
                const quiz = item.data;
                const parentSubj = subjects.find(s => s.id === quiz.subjectId);

                return (
                  <button
                    key={'q-' + quiz.id}
                    onClick={() => {
                      onSelectQuiz(quiz);
                      onClose();
                    }}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`w-full flex items-center justify-between p-3.5 rounded-2xl text-start transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50 text-blue-900 ring-1 ring-blue-200'
                        : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0">
                        <FileQuestion className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold">{quiz.title}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                            {isArabic ? 'اختبار' : 'Quiz'}
                          </span>
                          {parentSubj && (
                            <span className="text-[10px] font-semibold text-slate-400">
                              • {parentSubj.title}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-slate-400 line-clamp-1">
                          {quiz.questions.length} {isArabic ? 'أسئلة تفاعلية' : 'MCQ Questions'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                      <span className="capitalize">{quiz.difficulty}</span>
                      <CornerDownLeft className="w-3.5 h-3.5 opacity-60" />
                    </div>
                  </button>
                );
              }
            })
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] font-medium text-slate-500">
          <div className="flex items-center gap-3">
            <span>↑↓ {isArabic ? 'للتنقل' : 'Navigate'}</span>
            <span>↵ {isArabic ? 'للاختيار' : 'Select'}</span>
            <span>ESC {isArabic ? 'للإغلاق' : 'Close'}</span>
          </div>
          <span className="text-blue-600 font-bold">SmartQuiz AI</span>
        </div>
      </div>
    </div>
  );
};
