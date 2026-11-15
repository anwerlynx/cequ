import React, { useState, useEffect, useRef } from 'react';
import { Search, X, BookOpen, FileQuestion, CornerDownLeft } from 'lucide-react';
import { Subject, Quiz } from '../types/quiz';
import { storageService } from '../services/storage';
import { CequLogo } from './CequLogo';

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
    <div className="fixed inset-0 z-50 overflow-y-auto bg-zinc-900/40 dark:bg-zinc-950/70 backdrop-blur-xs flex items-start justify-center pt-10 sm:pt-24 px-3 sm:px-4 animate-fade-in">
      <div className="relative bg-white dark:bg-[#18181b] rounded-xl max-w-2xl w-full max-h-[85dvh] flex flex-col border border-zinc-200/90 dark:border-zinc-800 shadow-xl overflow-hidden">
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-zinc-100 dark:border-zinc-800">
          <Search className="w-4 h-4 text-zinc-400 flex-shrink-0" />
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
                ? 'ابحث في المواد، الاختبارات، الأسئلة، أو المحاضرات...'
                : 'Search subjects, lectures, quizzes, or notes...'
            }
            className="flex-1 bg-transparent text-sm font-medium text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
          />
          {query ? (
            <button
              onClick={() => setQuery('')}
              className="p-1 rounded-md text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
              ESC
            </kbd>
          )}
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
          {allResults.length === 0 ? (
            <div className="p-8 text-center text-zinc-400 text-xs">
              <p className="font-medium">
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
                    className={`w-full flex items-center justify-between p-2.5 rounded-lg text-start transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-950 dark:text-white font-medium'
                        : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/50 text-zinc-800 dark:text-zinc-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: subj.color || '#18181b' }}
                      />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs sm:text-sm font-semibold">{subj.title}</span>
                          <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                            {isArabic ? 'مادة' : 'Subject'}
                          </span>
                        </div>
                        <span className="text-[11px] text-zinc-400 line-clamp-1 font-normal">
                          {subj.description}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-zinc-400">
                      <span>{stats.totalQuizzes} {isArabic ? 'محاضرات' : 'lectures'}</span>
                      <CornerDownLeft className="w-3 h-3 opacity-50" />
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
                    className={`w-full flex items-center justify-between p-2.5 rounded-lg text-start transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-950 dark:text-white font-medium'
                        : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/50 text-zinc-800 dark:text-zinc-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <FileQuestion className="w-4 h-4 text-zinc-500 flex-shrink-0" />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs sm:text-sm font-semibold">{quiz.title}</span>
                          <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                            {isArabic ? 'محاضرة' : 'Lecture'}
                          </span>
                          {parentSubj && (
                            <span className="text-[10px] text-zinc-400 font-normal">
                              • {parentSubj.title}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-zinc-400 line-clamp-1 font-normal">
                          {quiz.questions.length} {isArabic ? 'أسئلة تفاعلية' : 'MCQs'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-zinc-400">
                      <span className="capitalize">{quiz.difficulty}</span>
                      <CornerDownLeft className="w-3 h-3 opacity-50" />
                    </div>
                  </button>
                );
              }
            })
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-4 py-2.5 bg-zinc-50/50 dark:bg-zinc-900/40 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-[11px] font-normal text-zinc-400 dark:text-zinc-500">
          <div className="flex items-center gap-3">
            <span>↑↓ {isArabic ? 'للتنقل' : 'Navigate'}</span>
            <span>↵ {isArabic ? 'للاختيار' : 'Select'}</span>
            <span>ESC {isArabic ? 'للإغلاق' : 'Close'}</span>
          </div>
          <div className="flex items-center gap-1 text-zinc-700 dark:text-zinc-300 font-semibold lowercase">
            <CequLogo className="w-3.5 h-3.5 text-zinc-900 dark:text-zinc-100" />
            <span>cequ</span>
          </div>
        </div>
      </div>
    </div>
  );
};
