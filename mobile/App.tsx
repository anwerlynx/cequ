import React, { useState, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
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

type ViewMode = 'home' | 'course_workspace' | 'lecture_detail' | 'quiz' | 'mistakes_global';

export default function App() {
  const [currentView, setCurrentView] = useState<ViewMode>('home');
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);

  const [selectedCourse, setSelectedCourse] = useState<Subject | null>(null);
  const [selectedLecture, setSelectedLecture] = useState<Quiz | null>(null);

  // Active quiz state
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [activeQuizQuestions, setActiveQuizQuestions] = useState<Question[] | undefined>(undefined);
  const [isMistakesQuiz, setIsMistakesQuiz] = useState(false);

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
    setSelectedCourse(course);
    setCurrentView('course_workspace');
  };

  const handleSelectLecture = (lecture: Quiz) => {
    setSelectedLecture(lecture);
    setCurrentView('lecture_detail');
  };

  const handleStartQuiz = (quiz: Quiz, customQuestions?: Question[], isMistakes = false) => {
    setActiveQuiz(quiz);
    setActiveQuizQuestions(customQuestions);
    setIsMistakesQuiz(isMistakes);
    setCurrentView('quiz');
  };

  const handleCloseQuiz = () => {
    setActiveQuiz(null);
    setActiveQuizQuestions(undefined);
    setIsMistakesQuiz(false);

    // Return to where we came from
    if (selectedLecture) {
      setCurrentView('lecture_detail');
    } else if (selectedCourse) {
      setCurrentView('course_workspace');
    } else {
      setCurrentView('home');
    }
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
            onOpenMistakesGlobal={() => setCurrentView('mistakes_global')}
            onOpenAuth={() => {
              setIsGuest(false);
            }}
            onLoggedOut={() => {
              setActiveUserId(null);
              setCurrentUser(null);
              setIsGuest(false);
            }}
          />
        )}

        {currentView === 'course_workspace' && selectedCourse && (
          <CourseWorkspaceScreen
            course={selectedCourse}
            onBack={() => setCurrentView('home')}
            onSelectLecture={handleSelectLecture}
            onStartQuiz={handleStartQuiz}
            onCourseUpdated={updated => setSelectedCourse(updated)}
            onCourseDeleted={() => {
              setSelectedCourse(null);
              setCurrentView('home');
            }}
          />
        )}

        {currentView === 'lecture_detail' && selectedLecture && (
          <LectureDetailScreen
            lecture={selectedLecture}
            courseTitle={selectedCourse?.title || 'المادة الدراسية'}
            onBack={() => setCurrentView('course_workspace')}
            onStartQuiz={handleStartQuiz}
            onLectureDeleted={() => {
              setSelectedLecture(null);
              setCurrentView('course_workspace');
            }}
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
            onBack={() => setCurrentView('home')}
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
