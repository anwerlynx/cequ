import React, { useState, useMemo } from 'react';
import {
  X,
  Layers,
  Sparkles,
  CheckSquare,
  Square,
  Play,
  RotateCcw,
  Sliders,
  CheckCircle2,
  AlertCircle,
  Clock
} from 'lucide-react';
import type { Subject, Quiz, Question } from '../types/quiz';
import { storageService } from '../services/storage';

interface MixedExamModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects: Subject[];
  initialSubjectId?: string;
  onStartMixedQuiz: (mixedQuiz: Quiz, timeLimitMinutes?: number) => void;
  isArabic: boolean;
}

export const MixedExamModal: React.FC<MixedExamModalProps> = ({
  isOpen,
  onClose,
  subjects,
  initialSubjectId,
  onStartMixedQuiz,
  isArabic,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    initialSubjectId || subjects[0]?.id || 'all'
  );
  const [selectedQuizIds, setSelectedQuizIds] = useState<string[]>([]);
  const [targetQuestionCount, setTargetQuestionCount] = useState<number>(15);
  const [distributionMode, setDistributionMode] = useState<'balanced' | 'random'>('balanced');
  const [prioritizeMissed, setPrioritizeMissed] = useState<boolean>(true);
  const [saveAsPermanent, setSaveAsPermanent] = useState<boolean>(false);
  const [customTitle, setCustomTitle] = useState<string>('');
  const [timerMode, setTimerMode] = useState<'untimed' | '10' | '20' | '30' | 'custom'>('20');
  const [customMinutes, setCustomMinutes] = useState<string>('25');

  // Fetch quizzes matching current subject selection
  const availableQuizzes = useMemo(() => {
    const all = storageService.getQuizzes();
    if (selectedSubjectId === 'all') return all;
    return all.filter(q => q.subjectId === selectedSubjectId);
  }, [selectedSubjectId]);

  // Initial selection: select all available quizzes when modal opens or subject changes
  React.useEffect(() => {
    if (isOpen && availableQuizzes.length > 0) {
      setSelectedQuizIds(availableQuizzes.map(q => q.id));
    }
  }, [isOpen, selectedSubjectId, availableQuizzes]);

  // Total questions in selected quizzes
  const selectedQuizzes = useMemo(() => {
    return availableQuizzes.filter(q => selectedQuizIds.includes(q.id));
  }, [availableQuizzes, selectedQuizIds]);

  const totalPoolQuestions = useMemo(() => {
    return selectedQuizzes.reduce((sum, q) => sum + q.questions.length, 0);
  }, [selectedQuizzes]);

  // Track missed questions in selected quizzes
  const totalMissedCount = useMemo(() => {
    let count = 0;
    selectedQuizzes.forEach(q => {
      const atts = storageService.getAttempts(q.id);
      if (atts.length > 0) {
        count += atts[0].missedQuestionIds.length;
      }
    });
    return count;
  }, [selectedQuizzes]);

  if (!isOpen) return null;

  const handleToggleQuiz = (id: string) => {
    setSelectedQuizIds(prev =>
      prev.includes(id) ? prev.filter(qId => qId !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    setSelectedQuizIds(availableQuizzes.map(q => q.id));
  };

  const handleDeselectAll = () => {
    setSelectedQuizIds([]);
  };

  // Generate Mixed Quiz and Launch
  const handleStartExam = () => {
    if (selectedQuizzes.length === 0 || totalPoolQuestions === 0) return;

    const countToPick = Math.min(targetQuestionCount, totalPoolQuestions);
    let chosenQuestions: Question[] = [];

    // Collect all missed question IDs if prioritizeMissed is on
    const missedIdSet = new Set<string>();
    if (prioritizeMissed) {
      selectedQuizzes.forEach(q => {
        const atts = storageService.getAttempts(q.id);
        if (atts.length > 0) {
          atts[0].missedQuestionIds.forEach(id => missedIdSet.add(id));
        }
      });
    }

    if (distributionMode === 'balanced') {
      // Pick equally from each selected quiz
      const perQuizCount = Math.max(1, Math.floor(countToPick / selectedQuizzes.length));
      const remainder = countToPick - perQuizCount * selectedQuizzes.length;

      selectedQuizzes.forEach((quiz, idx) => {
        let pool = [...quiz.questions];
        // Sort pool so missed questions come first
        if (prioritizeMissed) {
          pool.sort((a, b) => {
            const aMissed = missedIdSet.has(a.id) ? 1 : 0;
            const bMissed = missedIdSet.has(b.id) ? 1 : 0;
            return bMissed - aMissed;
          });
        } else {
          pool = pool.sort(() => Math.random() - 0.5);
        }

        const extra = idx < remainder ? 1 : 0;
        const take = Math.min(pool.length, perQuizCount + extra);
        chosenQuestions.push(...pool.slice(0, take));
      });
    } else {
      // Pure random shuffle from aggregated pool
      let allPool: Question[] = [];
      selectedQuizzes.forEach(q => allPool.push(...q.questions));

      if (prioritizeMissed) {
        allPool.sort((a, b) => {
          const aMissed = missedIdSet.has(a.id) ? 1 : 0;
          const bMissed = missedIdSet.has(b.id) ? 1 : 0;
          return bMissed - aMissed;
        });
      } else {
        allPool.sort(() => Math.random() - 0.5);
      }

      chosenQuestions = allPool.slice(0, countToPick);
    }

    // Final shuffle so questions from different lectures are intertwined
    chosenQuestions = chosenQuestions.sort(() => Math.random() - 0.5);

    // Fallback title
    const defaultTitle = isArabic
      ? `امتحان مجمع: ${selectedQuizzes.map(q => q.title).slice(0, 2).join(' + ')}${selectedQuizzes.length > 2 ? ` (+${selectedQuizzes.length - 2})` : ''}`
      : `Mixed Exam: ${selectedQuizzes.map(q => q.title).slice(0, 2).join(' + ')}`;

    const examTitle = customTitle.trim() || defaultTitle;

    const parentSubjectId = selectedSubjectId !== 'all' ? selectedSubjectId : selectedQuizzes[0].subjectId;

    let finalQuiz: Quiz = {
      id: 'mixed-' + Date.now().toString(36),
      subjectId: parentSubjectId,
      title: examTitle,
      lecture_summary: isArabic
        ? `امتحان مجمع وشامل تم توليده بناءً على ${selectedQuizzes.length} محاضرات دراسية مختلفة بإجمالي ${chosenQuestions.length} سؤال.`
        : `Comprehensive mixed exam generated from ${selectedQuizzes.length} selected lectures with ${chosenQuestions.length} questions.`,
      questions: chosenQuestions,
      difficulty: 'medium',
      language: isArabic ? 'ar' : 'en',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    if (saveAsPermanent) {
      finalQuiz = storageService.saveQuiz({
        subjectId: parentSubjectId,
        title: finalQuiz.title,
        lecture_summary: finalQuiz.lecture_summary,
        questions: finalQuiz.questions,
        difficulty: finalQuiz.difficulty,
        language: finalQuiz.language,
      });
    }

    let effectiveTimeLimit: number | undefined = undefined;
    if (timerMode === '10') effectiveTimeLimit = 10;
    else if (timerMode === '20') effectiveTimeLimit = 20;
    else if (timerMode === '30') effectiveTimeLimit = 30;
    else if (timerMode === 'custom') {
      const parsed = parseInt(customMinutes, 10);
      effectiveTimeLimit = parsed > 0 && parsed <= 300 ? parsed : 20;
    }

    onStartMixedQuiz(finalQuiz, effectiveTimeLimit);
    onClose();
  };

  return (
    <div
      dir={isArabic ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-zinc-950/70 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white dark:bg-[#18181b] rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-slide-up-fade font-sans"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-900/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/50 flex items-center justify-center text-purple-600 dark:text-purple-400 shadow-2xs">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
                  {isArabic ? 'توليد امتحان مجمع (Mix)' : 'Generate Mixed Exam'}
                </h3>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/50 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                  {selectedQuizzes.length} {isArabic ? 'محاضرات مختارة' : 'Selected'}
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {isArabic
                  ? 'اخلط أسئلة أكثر من محاضرة في امتحان تجريبي واحد شامل'
                  : 'Mix questions across multiple lectures for a comprehensive test'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-5 bg-white dark:bg-[#18181b]">
          {/* Subject Filter (if multiple subjects exist) */}
          {subjects.length > 1 && (
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                {isArabic ? 'اختر المادة الدراسية:' : 'Select Course:'}
              </label>
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#00bcff]/20"
              >
                <option value="all">{isArabic ? 'جميع المواد الدراسية' : 'All Courses'}</option>
                {subjects.map(s => (
                  <option key={s.id} value={s.id}>{s.title}</option>
                ))}
              </select>
            </div>
          )}

          {/* Lecture Selection Checklist */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                {isArabic ? 'حدد المحاضرات المراد دمجها:' : 'Select Lectures to Include:'}
              </label>

              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="text-[#00bcff] hover:underline font-semibold cursor-pointer"
                >
                  {isArabic ? 'تحديد الكل' : 'Select All'}
                </button>
                <span className="text-zinc-300 dark:text-zinc-700">•</span>
                <button
                  type="button"
                  onClick={handleDeselectAll}
                  className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer"
                >
                  {isArabic ? 'إلغاء التحديد' : 'Deselect All'}
                </button>
              </div>
            </div>

            {availableQuizzes.length === 0 ? (
              <div className="p-6 text-center rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-dashed border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500">
                {isArabic ? 'لا توجد محاضرات في هذه المادة بعد' : 'No lectures found in this course.'}
              </div>
            ) : (
              <div className="space-y-1.5 max-h-52 overflow-y-auto p-1 border border-zinc-200 dark:border-zinc-800 rounded-xl bg-zinc-50/50 dark:bg-zinc-900/30">
                {availableQuizzes.map(quiz => {
                  const isSelected = selectedQuizIds.includes(quiz.id);
                  const atts = storageService.getAttempts(quiz.id);
                  const missedCount = atts[0]?.missedQuestionIds.length || 0;

                  return (
                    <div
                      key={quiz.id}
                      onClick={() => handleToggleQuiz(quiz.id)}
                      className={`flex items-center justify-between p-2.5 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-white dark:bg-zinc-800/90 border-[#00bcff]/50 dark:border-[#00bcff]/40 shadow-2xs'
                          : 'bg-transparent border-transparent hover:bg-zinc-100/60 dark:hover:bg-zinc-800/40 opacity-70'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-[#00bcff] flex-shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-zinc-400 flex-shrink-0" />
                        )}
                        <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {quiz.title}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0 text-[11px]">
                        {missedCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 font-semibold border border-rose-200/60 dark:border-rose-800/40">
                            {missedCount} {isArabic ? 'أخطاء' : 'missed'}
                          </span>
                        )}
                        <span className="text-zinc-400 font-mono">
                          {quiz.questions.length} {isArabic ? 'سؤال' : 'Q'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Exam Configuration: Number of Questions */}
          {totalPoolQuestions > 0 && (
            <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    {isArabic ? 'عدد أسئلة الامتحان المجمع:' : 'Number of Questions:'}
                  </label>
                  <span className="text-xs font-bold text-[#00bcff]">
                    {Math.min(targetQuestionCount, totalPoolQuestions)} {isArabic ? 'من' : 'of'} {totalPoolQuestions} {isArabic ? 'سؤال متاح' : 'available'}
                  </span>
                </div>

                {/* Quick Count Chips */}
                <div className="flex items-center gap-2 flex-wrap">
                  {[5, 10, 15, 20, 30].map(cnt => {
                    if (cnt > totalPoolQuestions && cnt !== 5) return null;
                    const isActive = targetQuestionCount === cnt;
                    return (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setTargetQuestionCount(cnt)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                          isActive
                            ? 'bg-[#00bcff] text-white border-[#00bcff] shadow-xs'
                            : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {cnt} {isArabic ? 'سؤال' : 'questions'}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setTargetQuestionCount(totalPoolQuestions)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      targetQuestionCount === totalPoolQuestions
                        ? 'bg-[#00bcff] text-white border-[#00bcff] shadow-xs'
                        : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {isArabic ? `جميع الأسئلة (${totalPoolQuestions})` : `All (${totalPoolQuestions})`}
                  </button>
                </div>
              </div>

              {/* Distribution Strategy & Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div
                  onClick={() => setDistributionMode('balanced')}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    distributionMode === 'balanced'
                      ? 'bg-sky-50/60 dark:bg-sky-950/20 border-sky-300 dark:border-sky-800 text-sky-950 dark:text-sky-200'
                      : 'bg-zinc-50/50 dark:bg-zinc-900/40 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Sliders className="w-4 h-4 text-[#00bcff]" />
                    <span className="text-xs font-bold">{isArabic ? 'توزيع متوازن عادل' : 'Balanced Mix'}</span>
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    {isArabic
                      ? 'يأخذ حصصاً متساوية من كل محاضرة مختارة'
                      : 'Equal question quota pulled from each lecture'}
                  </p>
                </div>

                <div
                  onClick={() => setDistributionMode('random')}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    distributionMode === 'random'
                      ? 'bg-sky-50/60 dark:bg-sky-950/20 border-sky-300 dark:border-sky-800 text-sky-950 dark:text-sky-200'
                      : 'bg-zinc-50/50 dark:bg-zinc-900/40 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Sparkles className="w-4 h-4 text-purple-500" />
                    <span className="text-xs font-bold">{isArabic ? 'عشوائي بالكامل' : 'Pure Random'}</span>
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    {isArabic
                      ? 'خلط عشوائي كامل لجميع أسئلة المحاضرات'
                      : 'Completely randomized pool from selected lectures'}
                  </p>
                </div>
              </div>

              {/* Checkboxes: Prioritize Missed & Permanent Save */}
              <div className="space-y-2 pt-2">
                <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-zinc-800 dark:text-zinc-200">
                  <input
                    type="checkbox"
                    checked={prioritizeMissed}
                    onChange={(e) => setPrioritizeMissed(e.target.checked)}
                    className="w-4 h-4 rounded text-[#00bcff] focus:ring-sky-400 focus:ring-offset-0 cursor-pointer"
                  />
                  <span>
                    {isArabic
                      ? `إعطاء الأولوية للأسئلة الخاطئة سابقاً في هذه المحاضرات (${totalMissedCount} خطأ مسجل)`
                      : `Prioritize previously missed questions (${totalMissedCount} missed recorded)`}
                  </span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-zinc-800 dark:text-zinc-200">
                  <input
                    type="checkbox"
                    checked={saveAsPermanent}
                    onChange={(e) => setSaveAsPermanent(e.target.checked)}
                    className="w-4 h-4 rounded text-[#00bcff] focus:ring-sky-400 focus:ring-offset-0 cursor-pointer"
                  />
                  <span>
                    {isArabic
                      ? 'حفظ هذا الميكس كمحاضرة/امتحان دائم في المادة للرجوع إليه لاحقاً'
                      : 'Save this mixed quiz permanently to course lectures'}
                  </span>
                </label>
              </div>

              {saveAsPermanent && (
                <div className="pt-1">
                  <input
                    type="text"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder={isArabic ? 'عنوان مخصص للامتحان المجمع (اختياري)...' : 'Custom title for this mixed exam (optional)...'}
                    className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 text-xs focus:outline-none focus:ring-2 focus:ring-[#00bcff]/20"
                  />
                </div>
              )}

              {/* Timer Configuration Bar (Pressure Simulation) */}
              <div className="space-y-2 pt-3 border-t border-zinc-100 dark:border-zinc-800/80">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#00bcff]" />
                    <span>{isArabic ? 'مؤقت الامتحان ومحاكاة الضغط:' : 'Exam Timer & Pressure Mode:'}</span>
                  </label>
                  <span className="text-[11px] font-mono font-semibold text-[#00bcff]">
                    {timerMode === 'untimed'
                      ? (isArabic ? 'بدون مؤقت (مفتوح)' : 'Untimed (No limit)')
                      : timerMode === 'custom'
                        ? `${customMinutes || 0} ${isArabic ? 'دقيقة' : 'min'}`
                        : `${timerMode} ${isArabic ? 'دقيقة' : 'min'}`}
                  </span>
                </div>

                {/* Segmented Timer Buttons */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { key: 'untimed', labelAr: '∞ بلا وقت', labelEn: '∞ Untimed' },
                    { key: '10', labelAr: '10 دقائق', labelEn: '10 min' },
                    { key: '20', labelAr: '20 دقيقة', labelEn: '20 min' },
                    { key: '30', labelAr: '30 دقيقة', labelEn: '30 min' },
                    { key: 'custom', labelAr: 'مخصص ⏱️', labelEn: 'Custom ⏱️' },
                  ].map(item => {
                    const isSelected = timerMode === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setTimerMode(item.key as any)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#00bcff] text-white border-[#00bcff] shadow-xs'
                            : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {isArabic ? item.labelAr : item.labelEn}
                      </button>
                    );
                  })}
                </div>

                {/* Custom Minutes Input */}
                {timerMode === 'custom' && (
                  <div className="flex items-center gap-2 pt-1 animate-fade-in">
                    <label className="text-xs text-zinc-500 dark:text-zinc-400">
                      {isArabic ? 'حدد الوقت بالدقائق:' : 'Minutes:'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={300}
                      value={customMinutes}
                      onChange={(e) => setCustomMinutes(e.target.value)}
                      className="w-24 h-8 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#00bcff]/30"
                      placeholder="25"
                    />
                    <span className="text-[11px] text-zinc-400">
                      {isArabic ? 'دقيقة (1 - 300 دقيقة)' : 'min (1 - 300 min)'}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-900/40 flex items-center justify-between gap-3">
          <div className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">
            {selectedQuizzes.length > 0
              ? `${selectedQuizzes.length} ${isArabic ? 'محاضرات' : 'lectures'} • ${Math.min(targetQuestionCount, totalPoolQuestions)} ${isArabic ? 'أسئلة' : 'questions'} • ⏱️ ${
                  timerMode === 'untimed'
                    ? (isArabic ? 'مفتوح' : 'Untimed')
                    : `${timerMode === 'custom' ? customMinutes || '0' : timerMode} ${isArabic ? 'د' : 'min'}`
                }`
              : (isArabic ? 'يرجى اختيار محاضرة واحدة على الأقل' : 'Select at least 1 lecture')}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="btn-tactile-secondary h-9 px-4 rounded-lg text-xs font-semibold cursor-pointer"
            >
              {isArabic ? 'إلغاء' : 'Cancel'}
            </button>

            <button
              onClick={handleStartExam}
              disabled={selectedQuizzes.length === 0 || totalPoolQuestions === 0}
              className="btn-tactile-primary h-9 px-4.5 rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{isArabic ? 'بدء الامتحان المجمع الآن' : 'Start Mixed Exam Now'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
