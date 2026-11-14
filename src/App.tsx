import React, { useState, useEffect } from 'react';
import { Subject, Quiz } from './types/quiz';
import { storageService } from './services/storage';
import { Navbar } from './components/Navbar';
import { Sidebar, MainNavTab } from './components/Sidebar';
import { HomeDashboard } from './components/HomeDashboard';
import { LibraryView } from './components/LibraryView';
import { StudyPlannerView } from './components/StudyPlannerView';
import { SubjectWorkspace } from './components/SubjectWorkspace';
import { QuizPlayer } from './components/QuizPlayer';
import { SmartPromptModal } from './components/SmartPromptModal';
import { CreateSubjectModal } from './components/CreateSubjectModal';
import { LectureSummaryModal } from './components/LectureSummaryModal';
import { SearchModal } from './components/SearchModal';

export type AppView = 'home' | 'library' | 'planner' | 'subject' | 'quiz';

export function App() {
  const [language, setLanguage] = useState<'ar' | 'en'>('ar');
  const [currentView, setCurrentView] = useState<AppView>('home');
  const [subjects, setSubjects] = useState<Subject[]>(() => storageService.getSubjects());
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [filterQuestionIds, setFilterQuestionIds] = useState<string[] | undefined>(undefined);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [smartPromptSubject, setSmartPromptSubject] = useState<Subject | null>(null);

  // Modals state
  const [isCreateSubjectOpen, setIsCreateSubjectOpen] = useState(false);
  const [isSmartPromptOpen, setIsSmartPromptOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [summaryQuiz, setSummaryQuiz] = useState<Quiz | null>(null);

  // Update HTML dir and lang attributes on language change
  useEffect(() => {
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  // Global shortcut Ctrl+K / Cmd+K for Search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const toggleLanguage = () => {
    setLanguage(prev => (prev === 'ar' ? 'en' : 'ar'));
  };

  const handleRefreshSubjects = () => {
    setSubjects(storageService.getSubjects());
  };

  const handleSelectSubject = (subject: Subject) => {
    setSelectedSubject(subject);
    setCurrentView('subject');
  };

  const handleStartQuiz = (quiz: Quiz, missedIds?: string[]) => {
    setActiveQuiz(quiz);
    setFilterQuestionIds(missedIds);
    setCurrentView('quiz');
  };

  const handleExitQuiz = () => {
    setActiveQuiz(null);
    setFilterQuestionIds(undefined);
    if (selectedSubject) {
      setCurrentView('subject');
    } else {
      setCurrentView('home');
    }
  };

  const handleNavigateHome = () => {
    setActiveQuiz(null);
    setSelectedSubject(null);
    setFilterQuestionIds(undefined);
    setCurrentView('home');
    handleRefreshSubjects();
  };

  const handleDeleteSubject = (subjectId: string) => {
    storageService.deleteSubject(subjectId);
    handleRefreshSubjects();
    if (selectedSubject?.id === subjectId) {
      handleNavigateHome();
    }
  };

  const handleOpenSmartPrompt = (subject?: Subject) => {
    const target = subject || selectedSubject || subjects[0];
    if (target) {
      setSmartPromptSubject(target);
      setIsSmartPromptOpen(true);
    } else {
      setIsCreateSubjectOpen(true);
    }
  };

  const handleQuizCreated = (newQuiz: Quiz) => {
    handleRefreshSubjects();
  };

  const handleSelectNav = (tab: MainNavTab) => {
    if (tab === 'home') {
      handleNavigateHome();
    } else if (tab === 'library') {
      setActiveQuiz(null);
      setSelectedSubject(null);
      setCurrentView('library');
    } else if (tab === 'planner') {
      setActiveQuiz(null);
      setSelectedSubject(null);
      setCurrentView('planner');
    } else if (tab === 'mistakes') {
      setActiveQuiz(null);
      setSelectedSubject(null);
      setCurrentView('library');
    }
  };

  const isArabic = language === 'ar';

  const currentNav: MainNavTab =
    currentView === 'planner'
      ? 'planner'
      : currentView === 'library'
        ? 'library'
        : 'home';

  return (
    <div className={`min-h-screen bg-slate-50 text-slate-900 ${isArabic ? 'font-arabic' : 'font-sans'}`}>
      {/* Quizgecko Collapsible Sidebar (Desktop) */}
      {currentView !== 'quiz' && (
        <Sidebar
          currentNav={currentNav}
          onSelectNav={handleSelectNav}
          onOpenCreateSubject={() => setIsCreateSubjectOpen(true)}
          onOpenSearch={() => setIsSearchOpen(true)}
          language={language}
          onToggleLanguage={toggleLanguage}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapsed={() => setIsSidebarCollapsed(prev => !prev)}
        />
      )}

      {/* Main Layout Container with dynamic margin for sidebar */}
      <div
        className={`min-h-screen transition-all duration-300 ${currentView !== 'quiz'
          ? isArabic
            ? isSidebarCollapsed ? 'md:mr-20' : 'md:mr-64'
            : isSidebarCollapsed ? 'md:ml-20' : 'md:ml-64'
          : ''
          }`}
      >
        {/* Top Navbar (Mobile only) */}
        {currentView !== 'quiz' && (
          <div className="md:hidden">
            <Navbar
              currentView={currentView}
              onNavigateHome={handleNavigateHome}
              onOpenCreateSubject={() => setIsCreateSubjectOpen(true)}
              onOpenSearch={() => setIsSearchOpen(true)}
              language={language}
              onToggleLanguage={toggleLanguage}
            />
          </div>
        )}

        {/* Main Content Router */}
        <main>
          {currentView === 'home' && (
            <HomeDashboard
              subjects={subjects}
              onSelectSubject={handleSelectSubject}
              onOpenCreateSubject={() => setIsCreateSubjectOpen(true)}
              onDeleteSubject={handleDeleteSubject}
              onOpenSmartPrompt={handleOpenSmartPrompt}
              onStartQuiz={handleStartQuiz}
              onOpenSearch={() => setIsSearchOpen(true)}
              onNavigateToPlanner={() => setCurrentView('planner')}
              onNavigateToLibrary={() => setCurrentView('library')}
              isArabic={isArabic}
            />
          )}

          {currentView === 'library' && (
            <LibraryView
              subjects={subjects}
              onSelectSubject={handleSelectSubject}
              onOpenCreateSubject={() => setIsCreateSubjectOpen(true)}
              onDeleteSubject={handleDeleteSubject}
              onOpenSmartPrompt={handleOpenSmartPrompt}
              onStartQuiz={handleStartQuiz}
              onViewSummary={(q) => setSummaryQuiz(q)}
              isArabic={isArabic}
            />
          )}

          {currentView === 'planner' && (
            <StudyPlannerView
              subjects={subjects}
              onStartQuiz={handleStartQuiz}
              onSelectSubject={handleSelectSubject}
              onOpenSmartPrompt={handleOpenSmartPrompt}
              isArabic={isArabic}
            />
          )}

          {currentView === 'subject' && selectedSubject && (
            <SubjectWorkspace
              subject={selectedSubject}
              onBack={handleNavigateHome}
              onOpenSmartPrompt={() => handleOpenSmartPrompt(selectedSubject)}
              onStartQuiz={handleStartQuiz}
              onViewSummary={(q) => setSummaryQuiz(q)}
              onRefreshStats={handleRefreshSubjects}
              isArabic={isArabic}
            />
          )}

          {currentView === 'quiz' && activeQuiz && (
            <QuizPlayer
              quiz={activeQuiz}
              filterQuestionIds={filterQuestionIds}
              onExit={handleExitQuiz}
              onViewSummary={(q) => setSummaryQuiz(q)}
              isArabic={isArabic}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectSubject={handleSelectSubject}
        onSelectQuiz={handleStartQuiz}
        isArabic={isArabic}
      />

      <CreateSubjectModal
        isOpen={isCreateSubjectOpen}
        onClose={() => setIsCreateSubjectOpen(false)}
        onCreated={(newSubj) => {
          handleRefreshSubjects();
          handleSelectSubject(newSubj);
        }}
        isArabic={isArabic}
      />

      {(smartPromptSubject || selectedSubject || subjects[0]) && (
        <SmartPromptModal
          subject={smartPromptSubject || selectedSubject || subjects[0]}
          isOpen={isSmartPromptOpen}
          onClose={() => {
            setIsSmartPromptOpen(false);
            setSmartPromptSubject(null);
          }}
          onQuizCreated={handleQuizCreated}
          isArabic={isArabic}
        />
      )}

      <LectureSummaryModal
        quiz={summaryQuiz}
        isOpen={!!summaryQuiz}
        onClose={() => setSummaryQuiz(null)}
        onStartQuiz={(q) => handleStartQuiz(q)}
        isArabic={isArabic}
      />
    </div>
  );
}

export default App;
