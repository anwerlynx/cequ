import React, { useState, useEffect, useCallback } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  I18nManager,
  BackHandler,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Updates from 'expo-updates';
import { colors } from './src/theme/colors';
import { Subject, Quiz, Question } from './src/types/quiz';
import { AuthUser, authService } from './src/services/authService';
import { AuthScreen } from './src/screens/AuthScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { CourseWorkspaceScreen } from './src/screens/CourseWorkspaceScreen';
import { LectureDetailScreen } from './src/screens/LectureDetailScreen';
import { QuizScreen } from './src/screens/QuizScreen';
import { MistakesBankScreen } from './src/screens/MistakesBankScreen';
import {
  initializeNetworkSync,
  pullLatestFromSupabase,
  cleanAndSyncUserFromSupabase,
  setActiveUserId,
} from './src/services/storage';

// 1. Force global Arabic RTL architecture
try {
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);
} catch (e) {
  console.warn('Failed to configure I18nManager RTL:', e);
}

type ViewMode = 'home' | 'course_workspace' | 'lecture_detail' | 'quiz' | 'mistakes_global';

interface NavEntry {
  view: ViewMode;
  course?: Subject | null;
  lecture?: Quiz | null;
  quiz?: Quiz | null;
  questions?: Question[];
  isMistakes?: boolean;
}

export default function App() {
  const [navStack, setNavStack] = useState<NavEntry[]>([{ view: 'home' }]);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);

  const currentNav = navStack[navStack.length - 1] || { view: 'home' };
  const currentView = currentNav.view;
  const selectedCourse = currentNav.course ?? null;
  const selectedLecture = currentNav.lecture ?? null;
  const activeQuiz = currentNav.quiz ?? null;
  const activeQuizQuestions = currentNav.questions;
  const isMistakesQuiz = !!currentNav.isMistakes;

  // Nav stack operations
  const navigateTo = useCallback((entry: NavEntry) => {
    setNavStack(prev => [...prev, entry]);
  }, []);

  const goBack = useCallback(() => {
    if (navStack.length > 1) {
      setNavStack(prev => prev.slice(0, prev.length - 1));
      return true;
    }
    return false; // At root home -> allow Android default exit
  }, [navStack.length]);

  // Handle hardware Android back button to navigate 1 step back instead of exiting
  useEffect(() => {
    const onHardwareBack = () => {
      return goBack();
    };

    const sub = BackHandler.addEventListener('hardwareBackPress', onHardwareBack);
    return () => sub.remove();
  }, [goBack]);

  useEffect(() => {
    // 0. Automatically check and apply Over-The-Air updates
    async function checkOTA() {
      try {
        const update = await Updates.checkForUpdateAsync();
        if (update.isAvailable) {
          await Updates.fetchUpdateAsync();
          await Updates.reloadAsync();
        }
      } catch {}
    }
    checkOTA();

    // 1. Check initial Supabase authentication session
    authService.getCurrentUser().then(user => {
      setActiveUserId(user ? user.id : null);
      setCurrentUser(user);
      setAuthChecking(false);
      if (user) {
        cleanAndSyncUserFromSupabase(user.id).catch(() => {});
      }
    });

    // 2. Listen to live auth changes (e.g. login, logout across sessions)
    const unsubscribeAuth = authService.onAuthStateChange(user => {
      setActiveUserId(user ? user.id : null);
      setCurrentUser(user);
      if (user) {
        cleanAndSyncUserFromSupabase(user.id).catch(() => {});
      }
    });

    // 3. Initialize offline/online two-way sync listener
    const unsubscribeNet = initializeNetworkSync();

    // 4. Perform silent initial sync from Supabase if online
    pullLatestFromSupabase().catch(() => {});

    return () => {
      unsubscribeAuth();
      unsubscribeNet();
    };
  }, []);

  const handleSelectCourse = (course: Subject) => {
    navigateTo({ view: 'course_workspace', course });
  };

  const handleSelectLecture = (lecture: Quiz) => {
    navigateTo({ view: 'lecture_detail', course: selectedCourse, lecture });
  };

  const handleStartQuiz = (quiz: Quiz, customQuestions?: Question[], isMistakes = false) => {
    navigateTo({
      view: 'quiz',
      course: selectedCourse,
      lecture: selectedLecture,
      quiz,
      questions: customQuestions,
      isMistakes,
    });
  };

  const handleCloseQuiz = () => {
    goBack();
  };

  const handleCourseUpdated = (updated: Subject) => {
    setNavStack(prev =>
      prev.map(item =>
        item.course?.id === updated.id ? { ...item, course: updated } : item
      )
    );
  };

  const handleCourseDeleted = () => {
    // Pop back to home
    setNavStack([{ view: 'home' }]);
  };

  const handleLectureDeleted = () => {
    // Pop back to course workspace or home
    setNavStack(prev => {
      const filtered = prev.filter(item => item.view !== 'lecture_detail' && item.view !== 'quiz');
      return filtered.length > 0 ? filtered : [{ view: 'home' }];
    });
  };

  // Splash loading state while checking session
  if (authChecking) {
    return (
      <SafeAreaProvider style={styles.provider}>
        <View style={[styles.container, styles.loadingCenter]}>
          <StatusBar style="light" />
          <ActivityIndicator size="large" color="#00bcff" />
        </View>
      </SafeAreaProvider>
    );
  }

  // If user is not authenticated and hasn't chosen guest mode -> Show AuthScreen
  if (!currentUser && !isGuest) {
    return (
      <SafeAreaProvider style={styles.provider}>
        <View style={styles.container}>
          <StatusBar style="light" />
          <AuthScreen
            onSuccess={async user => {
              setActiveUserId(user.id);
              setCurrentUser(user);
              await cleanAndSyncUserFromSupabase(user.id);
            }}
            onContinueAsGuest={() => {
              setActiveUserId(null);
              setIsGuest(true);
            }}
          />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider style={styles.provider}>
      <View style={styles.container}>
        <StatusBar style="light" />

        {currentView === 'home' && (
          <HomeScreen
            currentUser={currentUser}
            onSelectCourse={handleSelectCourse}
            onOpenMistakesGlobal={() => navigateTo({ view: 'mistakes_global' })}
            onOpenAuth={() => {
              setIsGuest(false);
            }}
            onLoggedOut={() => {
              setActiveUserId(null);
              setCurrentUser(null);
              setIsGuest(false);
              setNavStack([{ view: 'home' }]);
            }}
          />
        )}

        {currentView === 'course_workspace' && selectedCourse && (
          <CourseWorkspaceScreen
            course={selectedCourse}
            onBack={goBack}
            onSelectLecture={handleSelectLecture}
            onStartQuiz={handleStartQuiz}
            onCourseUpdated={handleCourseUpdated}
            onCourseDeleted={handleCourseDeleted}
          />
        )}

        {currentView === 'lecture_detail' && selectedLecture && (
          <LectureDetailScreen
            lecture={selectedLecture}
            courseTitle={selectedCourse?.title || 'المادة الدراسية'}
            onBack={goBack}
            onStartQuiz={handleStartQuiz}
            onLectureDeleted={handleLectureDeleted}
          />
        )}

        {currentView === 'quiz' && activeQuiz && (
          <QuizScreen
            quiz={activeQuiz}
            customQuestions={activeQuizQuestions}
            isMistakesMode={isMistakesQuiz}
            onClose={handleCloseQuiz}
            onRetestMistakes={mistakes => {
              handleStartQuiz(activeQuiz, mistakes, true);
            }}
          />
        )}

        {currentView === 'mistakes_global' && (
          <MistakesBankScreen
            onBack={goBack}
            onStartQuiz={handleStartQuiz}
          />
        )}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  provider: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
