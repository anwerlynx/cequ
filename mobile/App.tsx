import React, { useState, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { View, StyleSheet } from 'react-native';
import { colors } from './src/theme/colors';
import { Subject, Quiz, Question } from './src/types/quiz';
import { HomeScreen } from './src/screens/HomeScreen';
import { CourseWorkspaceScreen } from './src/screens/CourseWorkspaceScreen';
import { LectureDetailScreen } from './src/screens/LectureDetailScreen';
import { QuizScreen } from './src/screens/QuizScreen';
import { MistakesBankScreen } from './src/screens/MistakesBankScreen';
import { initializeNetworkSync, pullLatestFromSupabase } from './src/services/storage';

type ViewMode = 'home' | 'course_workspace' | 'lecture_detail' | 'quiz' | 'mistakes_global';

export default function App() {
  const [currentView, setCurrentView] = useState<ViewMode>('home');
  const [selectedCourse, setSelectedCourse] = useState<Subject | null>(null);
  const [selectedLecture, setSelectedLecture] = useState<Quiz | null>(null);

  // Active quiz state
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [activeQuizQuestions, setActiveQuizQuestions] = useState<Question[] | undefined>(undefined);
  const [isMistakesQuiz, setIsMistakesQuiz] = useState(false);

  useEffect(() => {
    // 1. Initialize offline/online two-way sync listener
    const unsubscribeNet = initializeNetworkSync();

    // 2. Perform silent initial sync from Supabase if online
    pullLatestFromSupabase().catch(() => {});

    return () => {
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

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {currentView === 'home' && (
        <HomeScreen
          onSelectCourse={handleSelectCourse}
          onOpenMistakesGlobal={() => setCurrentView('mistakes_global')}
        />
      )}

      {currentView === 'course_workspace' && selectedCourse && (
        <CourseWorkspaceScreen
          course={selectedCourse}
          onBack={() => setCurrentView('home')}
          onSelectLecture={handleSelectLecture}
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
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
