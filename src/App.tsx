import React, { useState, useEffect } from 'react';
import { Subject, Quiz, SharedLecture, QuizSetupConfig, QuizSourceFilter, FeedbackMode } from './types/quiz';
import { storageService, setActiveUserId } from './services/storage';
import { mistakeBank } from './services/mistakeBank';
import { fetchSharedLecture } from './services/shareService';
import { isSupabaseConfigured, initSupabaseRealtime } from './services/supabaseClient';
import { Navbar } from './components/Navbar';
import { Sidebar, MainNavTab } from './components/Sidebar';
import { HomeDashboard } from './components/HomeDashboard';
import { LibraryView } from './components/LibraryView';
import { SubjectWorkspace } from './components/SubjectWorkspace';
import { QuizPlayer } from './components/QuizPlayer';
import { QuizSetupModal } from './components/QuizSetupModal';
import { SmartPromptModal } from './components/SmartPromptModal';
import { CreateSubjectModal } from './components/CreateSubjectModal';
import { LectureSummaryModal } from './components/LectureSummaryModal';
import { SearchModal } from './components/SearchModal';
import { SupabaseModal } from './components/SupabaseModal';
import { ImportSharedModal } from './components/ImportSharedModal';
import { SharedSubjectExamView } from './components/SharedSubjectExamView';
import { AuthModal } from './components/auth/AuthModal';
import { AuthPage } from './components/auth/AuthPage';
import { CequLogo } from './components/CequLogo';
import { authService, AuthUser } from './services/authService';
import { getInitialTheme, toggleTheme, applyTheme, ThemeMode } from './services/theme';

export type AppView = 'home' | 'library' | 'subject' | 'quiz';

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [language, setLanguage] = useState<'ar' | 'en'>('ar');
  const [currentView, setCurrentView] = useState<AppView>('home');
  const [libraryInitialFilter, setLibraryInitialFilter] = useState<'all' | 'mistakes'>('all');

  // Synchronously initialize active user id before loading subjects
  const [user, setUser] = useState<AuthUser | null>(() => {
    const cached = authService.getCachedUser();
    if (cached?.id) {
      setActiveUserId(cached.id);
    }
    return cached;
  });

  const [subjects, setSubjects] = useState<Subject[]>(() => storageService.getSubjects());
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [filterQuestionIds, setFilterQuestionIds] = useState<string[] | undefined>(undefined);
  const [initialShuffle, setInitialShuffle] = useState(false);
  const [initialShuffleOptions, setInitialShuffleOptions] = useState(false);
  const [initialMode, setInitialMode] = useState<FeedbackMode | undefined>(undefined);
  const [initialTimeLimitMinutes, setInitialTimeLimitMinutes] = useState<number | undefined>(undefined);
  const [lockMode, setLockMode] = useState(false);
  const [setupQuizState, setSetupQuizState] = useState<{ quiz: Quiz; initialSource?: QuizSourceFilter } | null>(null);
  const [activeQuizConfig, setActiveQuizConfig] = useState<QuizSetupConfig | null>(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [smartPromptSubject, setSmartPromptSubject] = useState<Subject | null>(null);

  // Modals state
  const [isCreateSubjectOpen, setIsCreateSubjectOpen] = useState(false);
  const [isSmartPromptOpen, setIsSmartPromptOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSupabaseModalOpen, setIsSupabaseModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isImportSharedOpen, setIsImportSharedOpen] = useState(false);
  const [pendingShareCode, setPendingShareCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('share') || params.get('code') || params.get('quiz');
    return code ? code.trim() : null;
  });
  const [isAuthChecking, setIsAuthChecking] = useState(() => !authService.getCachedUser());
  const [sharedGuestExam, setSharedGuestExam] = useState<SharedLecture | null>(null);
  const [isCheckingShareLink, setIsCheckingShareLink] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return !!(params.get('share') || params.get('code') || params.get('quiz'));
  });
  const [summaryQuiz, setSummaryQuiz] = useState<Quiz | null>(null);

  // Load and listen to user auth state
  useEffect(() => {
    authService.getCurrentUser().then(u => {
      if (u) {
        setActiveUserId(u.id);
        setUser(u);
        setSubjects(storageService.getSubjects());
      } else {
        setActiveUserId(null);
      }
      setIsAuthChecking(false);
    }).catch(() => {
      setIsAuthChecking(false);
    });

    const unsubscribe = authService.onAuthStateChange(u => {
      if (u) {
        setActiveUserId(u.id);
        setUser(u);
        setIsAuthChecking(false);
        storageService.pullFromSupabase().then(() => {
          setSubjects(storageService.getSubjects());
        });
      } else {
        // Only set user to null if there is no locally cached user (i.e. explicit logout)
        const cached = authService.getCachedUser();
        if (!cached) {
          setActiveUserId(null);
          setUser(null);
          setIsAuthChecking(false);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  const handleSignOut = async () => {
    await authService.signOut();
    storageService.clearUserData();
    setActiveUserId(null);
    setUser(null);
    setSelectedSubject(null);
    setActiveQuiz(null);
    setSubjects([]);
  };

  // Update HTML dir and lang attributes on language change
  useEffect(() => {
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  // Real-Time Supabase Sync + Live WebSocket Subscription + Visibility Revalidation
  useEffect(() => {
    // 1. Initial Pull on startup
    if (isSupabaseConfigured()) {
      storageService.pullFromSupabase().then(res => {
        if (res.success) {
          setSubjects(storageService.getSubjects());
        }
      });
    }

    // 2. Real-Time WebSocket Channel: listens to INSERT/UPDATE/DELETE live from database
    const cleanupRealtime = isSupabaseConfigured()
      ? initSupabaseRealtime(() => {
          storageService.pullFromSupabase().then(() => {
            setSubjects(storageService.getSubjects());
          });
        })
      : () => {};

    // 3. Revalidate when tab becomes active / focused
    const handleRevalidate = () => {
      if (document.visibilityState === 'visible' && isSupabaseConfigured()) {
        storageService.pullFromSupabase().then(() => {
          setSubjects(storageService.getSubjects());
        });
      }
    };
    document.addEventListener('visibilitychange', handleRevalidate);
    window.addEventListener('focus', handleRevalidate);

    // 4. Instant Local Event Dispatcher (when user adds/edits anything locally)
    const handleLocalDataChanged = () => {
      setSubjects(storageService.getSubjects());
    };
    window.addEventListener('cequ_data_changed', handleLocalDataChanged);

    return () => {
      cleanupRealtime();
      document.removeEventListener('visibilitychange', handleRevalidate);
      window.removeEventListener('focus', handleRevalidate);
      window.removeEventListener('cequ_data_changed', handleLocalDataChanged);
    };
  }, []);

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

  // Apply Theme on change
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const handleToggleTheme = () => {
    const next = toggleTheme();
    setTheme(next);
  };

  const toggleLanguage = () => {
    setLanguage(prev => (prev === 'ar' ? 'en' : 'ar'));
  };

  const handleRefreshSubjects = () => {
    setSubjects(storageService.getSubjects());
  };

  const pushAppUrl = (path: string) => {
    try {
      if (typeof window !== 'undefined' && window.location.pathname !== path) {
        window.history.pushState({}, '', path);
      }
    } catch {}
  };

  const syncRouteFromUrl = () => {
    if (typeof window === 'undefined') return;
    const path = window.location.pathname;
    const subjMatch = path.match(/^\/subjects\/([^/]+)\/?$/);
    if (subjMatch) {
      const subjId = decodeURIComponent(subjMatch[1]);
      const found = storageService.getSubjects().find(s => s.id === subjId);
      if (found) {
        setSelectedSubject(found);
        setActiveQuiz(null);
        setCurrentView('subject');
        return;
      }
    }

    const quizMatch = path.match(/^\/quiz\/([^/]+)\/?$/);
    if (quizMatch) {
      const qId = decodeURIComponent(quizMatch[1]);
      const foundQuiz = storageService.getQuiz(qId);
      if (foundQuiz) {
        const parentSubj = storageService.getSubjects().find(s => s.id === foundQuiz.subjectId) || null;
        setSelectedSubject(parentSubj);
        setActiveQuiz(foundQuiz);
        setCurrentView('quiz');
        return;
      }
    }

    if (path === '/mistakes' || path === '/mistakes/') {
      setActiveQuiz(null);
      setSelectedSubject(null);
      setLibraryInitialFilter('mistakes');
      setCurrentView('library');
      return;
    }

    if (path === '/' || path === '') {
      setActiveQuiz(null);
      setSelectedSubject(null);
      setCurrentView('home');
    }
  };

  useEffect(() => {
    if (!user || pendingShareCode) return;
    syncRouteFromUrl();
    const onPopState = () => syncRouteFromUrl();
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [user, pendingShareCode, subjects.length]);

  const handleSelectSubject = (subject: Subject) => {
    setSelectedSubject(subject);
    setActiveQuiz(null);
    setCurrentView('subject');
    pushAppUrl(`/subjects/${encodeURIComponent(subject.id)}`);
  };

  const launchQuizWithConfig = (quiz: Quiz, config: QuizSetupConfig, resumeSaved = false) => {
    setSetupQuizState(null);
    setActiveQuizConfig(config);

    if (resumeSaved) {
      setActiveQuiz(quiz);
      setFilterQuestionIds(undefined);
      setInitialShuffle(false);
      setInitialShuffleOptions(false);
      setInitialMode(undefined);
      setInitialTimeLimitMinutes(config.timeLimitMinutes);
      setLockMode(true);
      setCurrentView('quiz');
      pushAppUrl(`/quiz/${encodeURIComponent(quiz.id)}`);
      return;
    }

    let pool = quiz.questions;
    if (config.sourceFilter === 'mistakes') {
      const activeMistakeIds = new Set(
        mistakeBank.getActive().filter(m => m.quizId === quiz.id).map(m => m.questionId)
      );
      const latestMissed = storageService.getAttempts(quiz.id)[0]?.missedQuestionIds || [];
      for (const id of latestMissed) activeMistakeIds.add(id);
      pool = pool.filter(q => activeMistakeIds.has(q.id));
    } else if (config.sourceFilter === 'unseen') {
      const answeredIds = new Set<string>();
      for (const att of storageService.getAttempts(quiz.id)) {
        for (const ans of att.userAnswers) {
          if (ans.selectedIndex >= 0) answeredIds.add(ans.questionId);
        }
      }
      pool = pool.filter(q => !answeredIds.has(q.id));
    } else if (config.sourceFilter === 'flagged') {
      const flaggedSet = new Set(mistakeBank.getFlaggedIds());
      pool = pool.filter(q => flaggedSet.has(q.id));
    }

    let selectedIds: string[] | undefined = undefined;
    if (config.sourceFilter !== 'all' || (config.questionCount > 0 && config.questionCount < pool.length)) {
      let working = [...pool];
      if (config.shuffleQuestions) {
        for (let i = working.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [working[i], working[j]] = [working[j], working[i]];
        }
      }
      if (config.questionCount > 0) {
        working = working.slice(0, config.questionCount);
      }
      selectedIds = working.map(q => q.id);
    }

    setActiveQuiz(quiz);
    setFilterQuestionIds(selectedIds);
    setInitialShuffle(config.shuffleQuestions);
    setInitialShuffleOptions(config.shuffleOptions);
    setInitialMode(config.mode);
    setInitialTimeLimitMinutes(config.timeLimitMinutes);
    setLockMode(true);
    setCurrentView('quiz');
    pushAppUrl(`/quiz/${encodeURIComponent(quiz.id)}`);
  };

  const handleStartQuiz = (
    quiz: Quiz,
    missedIds?: string[],
    shouldShuffle?: boolean,
    timeLimitMinutes?: number
  ) => {
    let savedMode: FeedbackMode | undefined = undefined;
    let savedShuffleOptions = false;
    try {
      const raw = localStorage.getItem(`cequ_quiz_setup_${quiz.subjectId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.mode === 'instant' || parsed?.mode === 'end') {
          savedMode = parsed.mode;
        }
        savedShuffleOptions = !!parsed?.shuffleOptions;
      }
    } catch {}

    setActiveQuiz(quiz);
    setFilterQuestionIds(missedIds);
    setInitialShuffle(!!shouldShuffle);
    setInitialShuffleOptions(savedShuffleOptions);
    setInitialMode(savedMode);
    setInitialTimeLimitMinutes(timeLimitMinutes ?? 0);
    setLockMode(false);
    setCurrentView('quiz');
    pushAppUrl(`/quiz/${encodeURIComponent(quiz.id)}`);
  };

  const handleExitQuiz = () => {
    setActiveQuiz(null);
    setFilterQuestionIds(undefined);
    setInitialShuffle(false);
    setInitialShuffleOptions(false);
    setInitialMode(undefined);
    setInitialTimeLimitMinutes(undefined);
    setLockMode(false);
    if (selectedSubject) {
      setCurrentView('subject');
      pushAppUrl(`/subjects/${encodeURIComponent(selectedSubject.id)}`);
    } else {
      setCurrentView('home');
      pushAppUrl('/');
    }
  };

  const handleNavigateHome = () => {
    setActiveQuiz(null);
    setSelectedSubject(null);
    setFilterQuestionIds(undefined);
    setInitialShuffle(false);
    setInitialTimeLimitMinutes(undefined);
    setCurrentView('home');
    pushAppUrl('/');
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

  const handleQuizCreated = (_newQuiz: Quiz) => {
    handleRefreshSubjects();
  };

  // Check pendingShareCode for guest-accessible (require_auth === false) shared exams
  useEffect(() => {
    if (!pendingShareCode) {
      setIsCheckingShareLink(false);
      setSharedGuestExam(null);
      return;
    }

    let isMounted = true;
    setIsCheckingShareLink(true);

    fetchSharedLecture(pendingShareCode)
      .then(data => {
        if (!isMounted) return;
        if (data && data.require_auth === false) {
          setSharedGuestExam(data);
        } else {
          setSharedGuestExam(null);
        }
        setIsCheckingShareLink(false);
      })
      .catch(() => {
        if (!isMounted) return;
        setSharedGuestExam(null);
        setIsCheckingShareLink(false);
      });

    return () => {
      isMounted = false;
    };
  }, [pendingShareCode]);

  // Open Import Modal automatically when a share link requiring auth is opened by a logged-in user
  useEffect(() => {
    if (pendingShareCode && user && !isCheckingShareLink && !sharedGuestExam) {
      setIsImportSharedOpen(true);
    }
  }, [pendingShareCode, user, isCheckingShareLink, sharedGuestExam]);

  const handleImportSuccess = (importedSubject: Subject, importedQuiz: Quiz, startImmediately = false) => {
    handleRefreshSubjects();
    setSelectedSubject(importedSubject);

    // Clean URL query without reloading
    try {
      const cleanUrl = window.location.pathname;
      window.history.replaceState({}, document.title, cleanUrl);
      setPendingShareCode(null);
    } catch {}

    if (startImmediately) {
      setActiveQuiz(importedQuiz);
      setFilterQuestionIds(undefined);
      setInitialShuffle(false);
      setInitialTimeLimitMinutes(undefined);
      setCurrentView('quiz');
    } else {
      setActiveQuiz(null);
      setCurrentView('subject');
    }
  };

  const handleSelectNav = (tab: MainNavTab) => {
    if (tab === 'home') {
      handleNavigateHome();
    } else if (tab === 'mistakes') {
      setActiveQuiz(null);
      setSelectedSubject(null);
      setLibraryInitialFilter('mistakes');
      setCurrentView('library');
      pushAppUrl('/mistakes');
    }
  };

  const isArabic = language === 'ar';

  // 1. Initial Auth / Share Link Verification Screen (Dark high-craft splash)
  if (isCheckingShareLink || isAuthChecking) {
    return (
      <div className="min-h-screen bg-[#09090b] flex flex-col items-center justify-center p-4">
        <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-center p-3 shadow-2xl mb-4 animate-pulse">
          <CequLogo className="w-full h-full text-white drop-shadow-[0_0_12px_rgba(0,188,255,0.4)]" />
        </div>
        <div className="w-5 h-5 border-2 border-sky-500/30 border-t-[#00bcff] rounded-full animate-spin" />
      </div>
    );
  }

  // 1.5 Direct Guest Exam View (no registration/account required, name-only)
  if (sharedGuestExam) {
    return (
      <SharedSubjectExamView
        shared={sharedGuestExam}
        language={language}
        onToggleLanguage={toggleLanguage}
      />
    );
  }

  // 2. Initial Auth & Registration Screen (Full-page with rich ambient glow)
  if (!user) {
    return (
      <AuthPage
        onSuccess={(loggedInUser) => {
          setActiveUserId(loggedInUser.id);
          setUser(loggedInUser);
          storageService.pullFromSupabase().then(() => {
            handleRefreshSubjects();
          });
        }}
        language={language}
        onToggleLanguage={toggleLanguage}
        pendingShareCode={pendingShareCode}
      />
    );
  }

  const currentNav: MainNavTab =
    currentView === 'library' && libraryInitialFilter === 'mistakes'
      ? 'mistakes'
      : 'home';

  return (
    <div className={`min-h-screen bg-canvas-subtle text-zinc-900 dark:text-zinc-100 dark:bg-[#09090b] ${isArabic ? 'font-arabic' : 'font-sans'}`}>
      {/* Sleek Collapsible Sidebar (Desktop) & Slide-Over Drawer (Mobile) */}
      {currentView !== 'quiz' && (
        <Sidebar
          currentNav={currentNav}
          onSelectNav={handleSelectNav}
          subjects={subjects}
          selectedSubjectId={selectedSubject?.id}
          onSelectSubject={handleSelectSubject}
          onOpenCreateSubject={() => setIsCreateSubjectOpen(true)}
          onOpenImportShared={() => setIsImportSharedOpen(true)}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenSupabaseModal={() => setIsSupabaseModalOpen(true)}
          onRefreshSubjects={handleRefreshSubjects}
          language={language}
          onToggleLanguage={toggleLanguage}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapsed={() => setIsSidebarCollapsed(prev => !prev)}
          isMobileOpen={isMobileDrawerOpen}
          onCloseMobile={() => setIsMobileDrawerOpen(false)}
          user={user}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          onSignOut={handleSignOut}
        />
      )}

      {/* Main Layout Container with dynamic margin for sidebar */}
      <div
        className={`min-h-screen transition-all duration-300 ${
          currentView !== 'quiz'
            ? isArabic
              ? isSidebarCollapsed ? 'lg:mr-20' : 'lg:mr-64'
              : isSidebarCollapsed ? 'lg:ml-20' : 'lg:ml-64'
            : ''
        }`}
      >
        {/* Top Navbar (Mobile & Tablet) */}
        {currentView !== 'quiz' && (
          <div className="lg:hidden">
            <Navbar
              currentView={currentView}
              onNavigateHome={handleNavigateHome}
              onOpenCreateSubject={() => setIsCreateSubjectOpen(true)}
              onOpenImportShared={() => setIsImportSharedOpen(true)}
              onOpenSearch={() => setIsSearchOpen(true)}
              onToggleMobileMenu={() => setIsMobileDrawerOpen(prev => !prev)}
              language={language}
              onToggleLanguage={toggleLanguage}
              theme={theme}
              onToggleTheme={handleToggleTheme}
              user={user}
              onOpenAuth={() => setIsAuthModalOpen(true)}
              onSignOut={handleSignOut}
            />
          </div>
        )}

        {/* Main View Router */}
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
              onRefreshSubjects={handleRefreshSubjects}
              isArabic={isArabic}
            />
          )}

          {currentView === 'library' && (
            <LibraryView
              subjects={subjects}
              initialFilter={libraryInitialFilter}
              onSelectSubject={handleSelectSubject}
              onOpenCreateSubject={() => setIsCreateSubjectOpen(true)}
              onDeleteSubject={handleDeleteSubject}
              onOpenSmartPrompt={handleOpenSmartPrompt}
              onStartQuiz={handleStartQuiz}
              onViewSummary={(q) => setSummaryQuiz(q)}
              isArabic={isArabic}
            />
          )}

          {currentView === 'subject' && selectedSubject && (
            <SubjectWorkspace
              key={selectedSubject.id}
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
              initialMode={initialMode}
              initialShuffle={initialShuffle}
              initialShuffleOptions={initialShuffleOptions}
              initialTimeLimitMinutes={initialTimeLimitMinutes}
              lockMode={lockMode}
              onRetakeSameConfig={() => {
                if (activeQuizConfig) {
                  launchQuizWithConfig(activeQuiz, activeQuizConfig, false);
                }
              }}
              onExit={handleExitQuiz}
              onViewSummary={(q) => setSummaryQuiz(q)}
              isArabic={isArabic}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <QuizSetupModal
        isOpen={!!setupQuizState}
        quiz={setupQuizState?.quiz || null}
        initialSourceFilter={setupQuizState?.initialSource}
        onClose={() => setSetupQuizState(null)}
        onStart={launchQuizWithConfig}
        isArabic={isArabic}
      />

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
        onUpdateQuiz={(updated) => {
          setSummaryQuiz(updated);
          handleRefreshSubjects();
        }}
        isArabic={isArabic}
      />

      <SupabaseModal
        isOpen={isSupabaseModalOpen}
        onClose={() => setIsSupabaseModalOpen(false)}
        onSyncComplete={handleRefreshSubjects}
        isArabic={isArabic}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={(u) => {
          setActiveUserId(u.id);
          setUser(u);
          storageService.pullFromSupabase().then(() => {
            handleRefreshSubjects();
          });
        }}
        isArabic={isArabic}
      />

      <ImportSharedModal
        isOpen={isImportSharedOpen}
        onClose={() => {
          setIsImportSharedOpen(false);
          setPendingShareCode(null);
        }}
        initialCode={pendingShareCode || undefined}
        onImportSuccess={handleImportSuccess}
        isArabic={isArabic}
      />
    </div>
  );
}

export default App;
