import React, { useState, useEffect } from 'react';
import {
  Calendar,
  CheckCircle2,
  Circle,
  Sparkles,
  Clock,
  Play,
  Plus,
  BookOpen,
  RotateCcw,
  Flame,
  Award,
  ChevronRight,
  Trash2
} from 'lucide-react';
import { Subject, Quiz, StudyTask, DayOfWeek } from '../types/quiz';
import { storageService } from '../services/storage';

interface StudyPlannerViewProps {
  subjects: Subject[];
  onStartQuiz: (quiz: Quiz) => void;
  onSelectSubject: (subject: Subject) => void;
  onOpenSmartPrompt: (subject?: Subject) => void;
  isArabic: boolean;
}

const DAYS: { key: DayOfWeek; ar: string; en: string }[] = [
  { key: 'Sun', ar: 'الأحد', en: 'Sunday' },
  { key: 'Mon', ar: 'الإثنين', en: 'Monday' },
  { key: 'Tue', ar: 'الثلاثاء', en: 'Tuesday' },
  { key: 'Wed', ar: 'الأربعاء', en: 'Wednesday' },
  { key: 'Thu', ar: 'الخميس', en: 'Thursday' },
  { key: 'Fri', ar: 'الجمعة', en: 'Friday' },
  { key: 'Sat', ar: 'السبت', en: 'Saturday' },
];

export const StudyPlannerView: React.FC<StudyPlannerViewProps> = ({
  subjects,
  onStartQuiz,
  onSelectSubject,
  onOpenSmartPrompt,
  isArabic,
}) => {
  const [tasks, setTasks] = useState<StudyTask[]>(() => storageService.getStudyTasks());
  const [selectedDay, setSelectedDay] = useState<DayOfWeek | 'all'>('all');
  const [isGenerating, setIsGenerating] = useState(false);

  // Sync tasks live when data changes locally or via Supabase Realtime
  useEffect(() => {
    const handleDataChanged = () => {
      setTasks(storageService.getStudyTasks());
    };
    window.addEventListener('cequ_data_changed', handleDataChanged);
    return () => window.removeEventListener('cequ_data_changed', handleDataChanged);
  }, []);

  const quizzes = storageService.getQuizzes();

  const handleToggleTask = (taskId: string) => {
    const updated = storageService.toggleStudyTask(taskId);
    setTasks(updated);
  };

  const handleDeleteTask = (taskId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    storageService.deleteStudyTask(taskId);
    setTasks(storageService.getStudyTasks());
  };

  const handleGenerateAIPlan = () => {
    setIsGenerating(true);
    setTimeout(() => {
      const generated = storageService.generateWeeklyPlanFromSubjects();
      setTasks(generated);
      setIsGenerating(false);
    }, 600);
  };

  const filteredTasks = selectedDay === 'all'
    ? tasks
    : tasks.filter(t => t.day === selectedDay);

  const completedCount = tasks.filter(t => t.completed).length;
  const progressPercent = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      {/* 1. Planner Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 uppercase tracking-wider">
              {isArabic ? 'الخطة الأسبوعية الذكية' : 'AI Study Planner'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-zinc-100 tracking-tight">
            {isArabic ? 'جدول المذاكرة والتدريب الذكي' : 'Weekly Study Schedule'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-1">
            {isArabic
              ? 'نظام ذكي يوزع اختبارات المواد على أيام الأسبوع لضمان الإتقان المستمر دون ضغط.'
              : 'Structured micro-learning schedule distributing quizzes evenly to prevent cramming.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleGenerateAIPlan}
            disabled={isGenerating}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-200 dark:shadow-none transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Sparkles className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
            <span>{isArabic ? 'توليد جدول ذكي بالذكاء الاصطناعي' : 'Generate AI Schedule'}</span>
          </button>
        </div>
      </div>

      {/* 2. Progress Overview Banner */}
      <div className="p-6 rounded-3xl bg-white dark:bg-[#18181b] border-2 border-slate-200/90 dark:border-zinc-800 shadow-sm mb-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 flex items-center justify-center flex-shrink-0">
            <Calendar className="w-7 h-7" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider block">
              {isArabic ? 'إنجاز الأسبوع الحالي' : 'Weekly Progress'}
            </span>
            <h3 className="text-xl font-black text-slate-900 dark:text-zinc-100">
              {completedCount} / {tasks.length} {isArabic ? 'مهام مكتملة' : 'Tasks Completed'}
            </h3>
            <span className="text-xs text-slate-500 dark:text-zinc-400">
              {isArabic
                ? progressPercent >= 80 ? 'أداء ممتاز! اقتربت من إنهاء خطة الأسبوع 🎯' : 'واصل التدريب اليومي لتحقيق أهدافك 📚'
                : 'Consistent daily quizzes build 80%+ higher retention.'}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full md:w-64 space-y-2">
          <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-zinc-300">
            <span>{isArabic ? 'نسبة الإنجاز' : 'Completion'}</span>
            <span className="text-blue-600 dark:text-blue-400">{progressPercent}%</span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-zinc-800 rounded-full h-3 overflow-hidden p-0.5 border border-slate-200/60 dark:border-zinc-700">
            <div
              className="bg-gradient-to-r from-blue-500 to-indigo-600 h-full rounded-full transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* 3. Days Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-4 mb-6 border-b border-slate-200 dark:border-zinc-800 scrollbar-none">
        <button
          onClick={() => setSelectedDay('all')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
            selectedDay === 'all'
              ? 'bg-slate-900 dark:bg-white text-white dark:text-zinc-900 shadow-sm'
              : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
          }`}
        >
          {isArabic ? 'جميع الأيام' : 'All Days'} ({tasks.length})
        </button>

        {DAYS.map(day => {
          const dayTasks = tasks.filter(t => t.day === day.key);
          const isSelected = selectedDay === day.key;

          return (
            <button
              key={day.key}
              onClick={() => setSelectedDay(day.key)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                isSelected
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-200 dark:shadow-none'
                  : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
              }`}
            >
              <span>{isArabic ? day.ar : day.en}</span>
              {dayTasks.length > 0 && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-zinc-700 text-slate-700 dark:text-zinc-300'
                  }`}
                >
                  {dayTasks.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 4. Task List */}
      <div className="space-y-3 mb-8">
        {filteredTasks.length === 0 ? (
          <div className="p-12 text-center rounded-3xl bg-white dark:bg-[#18181b] border border-slate-200 dark:border-zinc-800">
            <CheckCircle2 className="w-12 h-12 text-slate-300 dark:text-zinc-600 mx-auto mb-2" />
            <h4 className="text-base font-bold text-slate-800 dark:text-zinc-200">
              {isArabic ? 'لا توجد مهام مجدولة لهذا اليوم' : 'No tasks scheduled for this day'}
            </h4>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 mb-4">
              {isArabic ? 'اضغط على زر التوليد الذكي لتوزيع المواد تلقائياً' : 'Use AI Schedule to automatically distribute your subjects'}
            </p>
            <button
              onClick={handleGenerateAIPlan}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isArabic ? 'توليد الجدول الآن' : 'Generate Schedule'}</span>
            </button>
          </div>
        ) : (
          filteredTasks.map(task => {
            const subj = subjects.find(s => s.id === task.subjectId);
            const linkedQuiz = task.quizId ? quizzes.find(q => q.id === task.quizId) : undefined;
            const dayMeta = DAYS.find(d => d.key === task.day);

            return (
              <div
                key={task.id}
                className={`group p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#18181b] border-2 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  task.completed
                    ? 'border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/20 dark:bg-emerald-950/20 opacity-80'
                    : 'border-slate-200/90 dark:border-zinc-800 shadow-sm hover:border-blue-400 dark:hover:border-blue-500'
                }`}
              >
                <div className="flex items-start gap-3.5 flex-1">
                  {/* Completion Checkbox */}
                  <button
                    onClick={() => handleToggleTask(task.id)}
                    className="mt-0.5 text-slate-400 dark:text-zinc-500 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer flex-shrink-0"
                    title={task.completed ? 'Mark incomplete' : 'Mark completed'}
                  >
                    {task.completed ? (
                      <CheckCircle2 className="w-6 h-6 text-emerald-500 fill-emerald-100 dark:fill-emerald-950" />
                    ) : (
                      <Circle className="w-6 h-6 hover:text-slate-600 dark:hover:text-zinc-300" />
                    )}
                  </button>

                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300">
                        {isArabic ? dayMeta?.ar : dayMeta?.en}
                      </span>

                      {subj && (
                        <button
                          onClick={() => onSelectSubject(subj)}
                          className="text-[11px] font-bold px-2 py-0.5 rounded-lg transition-opacity hover:opacity-80"
                          style={{ backgroundColor: `${subj.color}15`, color: subj.color }}
                        >
                          {subj.title}
                        </button>
                      )}

                      <span className="text-[11px] text-slate-400 dark:text-zinc-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {task.timeEstimatedMinutes} {isArabic ? 'دقيقة' : 'mins'}
                      </span>
                    </div>

                    <h4
                      className={`text-sm sm:text-base font-bold transition-colors ${
                        task.completed ? 'line-through text-slate-400 dark:text-zinc-500' : 'text-slate-900 dark:text-zinc-100 group-hover:text-blue-600 dark:group-hover:text-blue-400'
                      }`}
                    >
                      {task.title}
                    </h4>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 self-end sm:self-center">
                  {linkedQuiz && (
                    <button
                      onClick={() => onStartQuiz(linkedQuiz)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-200 dark:shadow-none transition-all hover:scale-[1.02] cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>{isArabic ? 'بدء الاختبار' : 'Start Quiz'}</span>
                    </button>
                  )}

                  <button
                    onClick={(e) => handleDeleteTask(task.id, e)}
                    className="p-2 rounded-xl text-slate-300 dark:text-zinc-600 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    title={isArabic ? 'حذف المهمة' : 'Delete Task'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 5. Micro-Learning Tips Card */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-zinc-900 dark:to-zinc-900/80 border border-blue-200 dark:border-zinc-800 text-blue-950 dark:text-zinc-200 flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-200 dark:shadow-none flex-shrink-0">
          <Award className="w-6 h-6" />
        </div>
        <div className="flex-1">
          <h4 className="text-sm font-bold text-blue-900 dark:text-zinc-100 mb-0.5">
            {isArabic ? 'نصيحة المذاكرة الفعالة (Spaced Repetition)' : 'Spaced Repetition Advice'}
          </h4>
          <p className="text-xs text-blue-800 dark:text-zinc-300 leading-relaxed">
            {isArabic
              ? 'حل 5 إلى 10 أسئلة يومياً بشكل متفرق يعزز استرجاع المعلومات على المدى الطويل بنسبة تفوق 80% مقارنة بالمذاكرة المطولة لمرة واحدة قبل الاختبار.'
              : 'Solving 5 to 10 MCQs daily with immediate explanation review increases long-term memory retention by over 80%.'}
          </p>
        </div>
      </div>
    </div>
  );
};
