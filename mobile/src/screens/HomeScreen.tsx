import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  TextInput,
  RefreshControl,
  Alert,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme, useAppTheme } from '../theme/theme';
import { useLanguage } from '../theme/localization';
import { Subject, Quiz, QuizAttempt, Question } from '../types/quiz';
import { renderCourseIcon } from '../services/iconService';
import { CequLogo } from '../components/CequLogo';
import { AuthUser, authService } from '../services/authService';
import { ProfileModal } from '../components/ProfileModal';
import { CourseModal } from '../components/CourseModal';
import { SmartPromptModal } from '../components/SmartPromptModal';
import { MixedExamModal } from '../components/MixedExamModal';
import { ItemContextMenuModal } from '../components/ItemContextMenuModal';
import { RenameModal } from '../components/RenameModal';
import { IconPickerModal } from '../components/IconPickerModal';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import {
  getLocalCourses,
  getLocalLectures,
  getLocalAttempts,
  getTotalMistakesCount,
  deleteCourseLocalAndSync,
  saveCourseLocalAndSync,
  updateSubject,
  autoAssignSubjectIcon,
  pullLatestFromSupabase,
  subscribeToSyncStatus,
} from '../services/storage';
import {
  Plus,
  Search,
  BookOpen,
  Sparkles,
  Wifi,
  WifiOff,
  RefreshCw,
  MoreVertical,
  GraduationCap,
  Award,
  Zap,
  LogIn,
  LogOut,
  Sun,
  Moon,
  Layers,
  FileText,
  HelpCircle,
  ArrowRight,
} from 'lucide-react-native';

interface HomeScreenProps {
  currentUser: AuthUser | null;
  onSelectCourse: (course: Subject) => void;
  onSelectLecture?: (lecture: Quiz, course?: Subject) => void;
  onStartQuiz?: (quiz: Quiz, customQuestions?: Question[], isMistakes?: boolean, timeLimitMinutes?: number) => void;
  onOpenMistakesGlobal: () => void;
  onOpenAuth: () => void;
  onLoggedOut: () => void;
}

export function HomeScreen({
  currentUser,
  onSelectCourse,
  onSelectLecture,
  onStartQuiz,
  onOpenMistakesGlobal,
  onOpenAuth,
  onLoggedOut,
}: HomeScreenProps) {
  const { isDark, toggleTheme, colors } = useAppTheme();
  const { language, setLanguage, t, isRTL } = useLanguage();

  const [courses, setCourses] = useState<Subject[]>([]);
  const [lectures, setLectures] = useState<Quiz[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [totalMistakes, setTotalMistakes] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Sync state
  const [syncStatus, setSyncStatus] = useState({
    isOnline: true,
    isSyncing: false,
    pendingCount: 0,
    lastSyncTime: null as number | null,
  });

  // Modals state
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [showSmartPromptModal, setShowSmartPromptModal] = useState(false);
  const [showMixedExamModal, setShowMixedExamModal] = useState(false);
  const [targetCourseForPrompt, setTargetCourseForPrompt] = useState<Subject | undefined>(undefined);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [courseToEdit, setCourseToEdit] = useState<Subject | null>(null);

  // Context menu & action modals state
  const [contextMenuCourse, setContextMenuCourse] = useState<Subject | null>(null);
  const [renamingCourse, setRenamingCourse] = useState<Subject | null>(null);
  const [iconPickerCourse, setIconPickerCourse] = useState<Subject | null>(null);
  const [deletingCourse, setDeletingCourse] = useState<Subject | null>(null);

  const loadLocalData = async () => {
    const cList = await getLocalCourses();
    const lList = await getLocalLectures();
    const aList = await getLocalAttempts();
    const mCount = await getTotalMistakesCount();

    setCourses(cList);
    setLectures(lList);
    setAttempts(aList);
    setTotalMistakes(mCount);
  };

  useEffect(() => {
    loadLocalData();

    const unsubscribe = subscribeToSyncStatus(status => {
      setSyncStatus(status);
      if (!status.isSyncing) {
        loadLocalData();
      }
    });

    return unsubscribe;
  }, [currentUser]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await pullLatestFromSupabase();
    await loadLocalData();
    setRefreshing(false);
  };

  const handleManualSync = async () => {
    if (!syncStatus.isOnline) {
      Alert.alert(
        'وضع عدم الاتصال (Offline)',
        'أنت تعمل حالياً دون اتصال بالإنترنت. سيتم مزامنة كافة بياناتك تلقائياً بمجرد استعادة الاتصال.'
      );
      return;
    }
    const res = await pullLatestFromSupabase();
    await loadLocalData();
    Alert.alert('مزامنة البيانات', res.message);
  };

  const handleConfirmSignOut = () => {
    Alert.alert(
      'تسجيل الخروج',
      'هل أنت متأكد من رغبتك في تسجيل الخروج من حساب cequ AI؟',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'تسجيل الخروج',
          style: 'destructive',
          onPress: async () => {
            await authService.signOut();
            onLoggedOut();
          },
        },
      ]
    );
  };

  // Context Menu Actions
  const handleOpenContextMenu = (course: Subject) => {
    setContextMenuCourse(course);
  };

  const handleRenameCourse = async (newTitle: string) => {
    if (!renamingCourse) return;
    await updateSubject(renamingCourse.id, { title: newTitle });
    setRenamingCourse(null);
    await loadLocalData();
  };

  const handleSelectIcon = async (iconName: string) => {
    if (!iconPickerCourse) return;
    await updateSubject(iconPickerCourse.id, { icon: iconName });
    setIconPickerCourse(null);
    await loadLocalData();
  };

  const handleAutoMatchIcon = async (course: Subject) => {
    const matched = await autoAssignSubjectIcon(course.id);
    await loadLocalData();
    Alert.alert('تمت مطابقة الأيقونة', `تم تعيين أيقونة "${matched}" للمادة بنجاح.`);
  };

  const handleDeleteCourse = async () => {
    if (!deletingCourse) return;
    await deleteCourseLocalAndSync(deletingCourse.id);
    setDeletingCourse(null);
    await loadLocalData();
  };

  const isSearching = searchQuery.trim().length > 0;
  const qLower = searchQuery.trim().toLowerCase();

  const filteredCourses = useMemo(() => {
    if (!isSearching) return courses;
    return courses.filter(
      c =>
        c.title.toLowerCase().includes(qLower) ||
        (c.description && c.description.toLowerCase().includes(qLower))
    );
  }, [courses, isSearching, qLower]);

  const matchingLectures = useMemo(() => {
    if (!isSearching) return [];
    return lectures.filter(
      l =>
        l.title.toLowerCase().includes(qLower) ||
        (l.lecture_summary && l.lecture_summary.toLowerCase().includes(qLower))
    );
  }, [lectures, isSearching, qLower]);

  const matchingQuestions = useMemo(() => {
    if (!isSearching) return [];
    const list: { question: Question; lecture: Quiz; course?: Subject }[] = [];
    lectures.forEach(l => {
      l.questions?.forEach(q => {
        if (
          q.question_text.toLowerCase().includes(qLower) ||
          (q.explanation && q.explanation.toLowerCase().includes(qLower))
        ) {
          const c = courses.find(course => course.id === l.subjectId);
          list.push({ question: q, lecture: l, course: c });
        }
      });
    });
    return list;
  }, [lectures, courses, isSearching, qLower]);

  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) : 0
  );

  return (
    <View style={[styles.safeArea, { paddingTop: topInset }]}>
      <View style={styles.container}>
        {/* Top Header matching web Navbar.tsx 1:1 */}
        <View style={styles.header}>
          {/* Leading: Logo and cequ AI brand */}
          <View style={styles.brandRow}>
            <View style={styles.brandIconBox}>
              <CequLogo size={18} color="#ffffff" />
            </View>
            <View style={styles.brandTextWrap}>
              <Text style={styles.brandTitle}>cequ</Text>
              <View style={styles.aiBadge}>
                <Text style={styles.aiBadgeText}>AI</Text>
              </View>
            </View>
          </View>

          {/* Trailing: Theme, Lang, Sync pill, user badge & logout / sign in */}
          <View style={styles.headerTrailing}>
            {/* Theme Toggle Button */}
            <TouchableOpacity
              onPress={toggleTheme}
              style={styles.iconHeaderBtn}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              {isDark ? (
                <Sun size={15} color="#fbbf24" />
              ) : (
                <Moon size={15} color={colors.textPrimary} />
              )}
            </TouchableOpacity>

            {/* Language Toggle Pill */}
            <TouchableOpacity
              onPress={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
              style={styles.langPill}
              activeOpacity={0.7}
            >
              <Text style={styles.langPillText}>
                {language === 'ar' ? 'EN' : 'عربي'}
              </Text>
            </TouchableOpacity>

            {/* Sync & Connectivity Pill */}
            <TouchableOpacity
              onPress={handleManualSync}
              style={[
                styles.syncPill,
                !syncStatus.isOnline && styles.syncPillOffline,
                syncStatus.isSyncing && styles.syncPillSyncing,
              ]}
              activeOpacity={0.7}
            >
              {syncStatus.isSyncing ? (
                <RefreshCw size={11} color={theme.colors.primary} />
              ) : syncStatus.isOnline ? (
                <Wifi size={11} color={theme.colors.success} />
              ) : (
                <WifiOff size={11} color={theme.colors.warning} />
              )}
              <Text
                style={[
                  styles.syncPillText,
                  !syncStatus.isOnline && styles.syncPillTextOffline,
                ]}
              >
                {syncStatus.isSyncing
                  ? 'مزامنة...'
                  : syncStatus.pendingCount > 0
                    ? `${syncStatus.pendingCount}`
                    : syncStatus.isOnline
                      ? 'متصل'
                      : 'أوفلاين'}
              </Text>
            </TouchableOpacity>

            {/* User Auth Strip */}
            {currentUser ? (
              <View style={styles.userStrip}>
                <TouchableOpacity
                  onPress={() => setShowProfileModal(true)}
                  style={styles.userBadge}
                  activeOpacity={0.7}
                >
                  <View style={styles.avatarMini}>
                    <Text style={styles.avatarInitial}>
                      {currentUser.fullName?.charAt(0).toUpperCase() ||
                        currentUser.email.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.userName} numberOfLines={1}>
                    {currentUser.fullName || currentUser.email.split('@')[0]}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleConfirmSignOut}
                  style={styles.signOutBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  activeOpacity={0.7}
                >
                  <LogOut size={14} color={theme.colors.textSubtle} />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                onPress={onOpenAuth}
                style={styles.signInBtn}
                activeOpacity={0.8}
              >
                <LogIn size={13} color="#ffffff" />
                <Text style={styles.signInBtnText}>{t('دخول', 'Sign In')}</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentInner}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={theme.colors.primary}
            />
          }
        >
          {/* Dashboard Sub-Header (matching HomeDashboard.tsx) */}
          <View style={styles.dashboardHeader}>
            <Text style={styles.dashboardTitle}>
              {t('المواد والمحاضرات الدراسية', 'Courses & Lectures')}
            </Text>
            <View style={styles.topActionsRow}>
              <TouchableOpacity
                onPress={() => {
                  setCourseToEdit(null);
                  setShowCourseModal(true);
                }}
                style={styles.newSubjectBtn}
                activeOpacity={0.75}
              >
                <Plus size={14} color={theme.colors.textSecondary} />
                <Text style={styles.newSubjectBtnText}>{t('مادة جديدة', 'New Course')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setShowMixedExamModal(true)}
                style={styles.mixedExamTopBtn}
                activeOpacity={0.8}
              >
                <Layers size={13} color="#ffffff" />
                <Text style={styles.mixedExamTopBtnText}>
                  {t('امتحان مجمع (Mix)', 'Mixed Exam')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setTargetCourseForPrompt(courses[0]);
                  setShowSmartPromptModal(true);
                }}
                style={styles.smartPromptTopBtn}
                activeOpacity={0.8}
              >
                <Zap size={13} color="#ffffff" />
                <Text style={styles.smartPromptTopBtnText}>
                  {t('اختبار ذكي', 'AI Quiz')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Quick Metrics Bar */}
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <BookOpen size={15} color="#818cf8" />
              <Text style={styles.statValue}>{courses.length}</Text>
              <Text style={styles.statLabel}>مواد دراسية</Text>
            </View>

            <View style={styles.statCard}>
              <GraduationCap size={15} color="#2dd4bf" />
              <Text style={styles.statValue}>{lectures.length}</Text>
              <Text style={styles.statLabel}>محاضرة</Text>
            </View>

            <TouchableOpacity
              onPress={onOpenMistakesGlobal}
              style={[styles.statCard, totalMistakes > 0 && styles.statCardMistakes]}
              activeOpacity={0.7}
            >
              <Sparkles size={15} color={totalMistakes > 0 ? theme.colors.warning : theme.colors.textSubtle} />
              <Text
                style={[
                  styles.statValue,
                  totalMistakes > 0 && { color: theme.colors.warning },
                ]}
              >
                {totalMistakes}
              </Text>
              <Text style={styles.statLabel}>بنك الأخطاء</Text>
            </TouchableOpacity>

            <View style={styles.statCard}>
              <Award size={15} color={theme.colors.success} />
              <Text style={styles.statValue}>{attempts.length}</Text>
              <Text style={styles.statLabel}>اختبار منجز</Text>
            </View>
          </View>

          {/* Search bar */}
          <View style={styles.searchBar}>
            <TextInput
              style={styles.searchInput}
              placeholder={t('ابحث في المواد، المحاضرات، أو الأسئلة...', 'Search courses, lectures, or questions...')}
              placeholderTextColor={theme.colors.textDisabled}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            <Search size={15} color={theme.colors.textSubtle} />
          </View>

          {isSearching ? (
            /* Global Search Results */
            <View style={styles.searchResultsContainer}>
              {filteredCourses.length === 0 &&
              matchingLectures.length === 0 &&
              matchingQuestions.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Search size={36} color={theme.colors.textDisabled} />
                  <Text style={styles.emptyTitle}>
                    {t('لا توجد نتائج مطابقة', 'No matching results')}
                  </Text>
                  <Text style={styles.emptySubtitle}>
                    {t(
                      `لم نتمكن من العثور على أي مواد أو محاضرات أو أسئلة مطابقة لـ "${searchQuery}"`,
                      `No courses, lectures, or questions found matching "${searchQuery}"`
                    )}
                  </Text>
                </View>
              ) : (
                <>
                  {/* Matching Courses */}
                  {filteredCourses.length > 0 && (
                    <View style={styles.searchSection}>
                      <Text style={styles.searchSectionTitle}>
                        {t('المواد الدراسية', 'Courses')} ({filteredCourses.length})
                      </Text>
                      <View style={styles.coursesList}>
                        {filteredCourses.map(course => {
                          const courseLectures = lectures.filter(l => l.subjectId === course.id);
                          return (
                            <TouchableOpacity
                              key={course.id}
                              onPress={() => onSelectCourse(course)}
                              onLongPress={() => handleOpenContextMenu(course)}
                              style={styles.courseCard}
                              activeOpacity={0.75}
                            >
                              <View style={styles.courseCardTop}>
                                <View style={styles.courseHeaderLeading}>
                                  <View
                                    style={[
                                      styles.courseIconBox,
                                      { backgroundColor: course.color || '#18181b' },
                                    ]}
                                  >
                                    {renderCourseIcon(course.icon, 16, '#ffffff')}
                                  </View>
                                  <View style={styles.lectureCountBadge}>
                                    <Text style={styles.lectureCountText}>
                                      {courseLectures.length} {t('محاضرات', 'lectures')}
                                    </Text>
                                  </View>
                                </View>
                              </View>
                              <Text style={styles.courseTitle} numberOfLines={2}>
                                {course.title}
                              </Text>
                              {course.description ? (
                                <Text style={styles.courseDesc} numberOfLines={2}>
                                  {course.description}
                                </Text>
                              ) : null}
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  {/* Matching Lectures */}
                  {matchingLectures.length > 0 && (
                    <View style={styles.searchSection}>
                      <Text style={styles.searchSectionTitle}>
                        {t('المحاضرات والملخصات', 'Lectures & Summaries')} ({matchingLectures.length})
                      </Text>
                      <View style={styles.searchItemsList}>
                        {matchingLectures.map(lecture => {
                          const parentCourse = courses.find(c => c.id === lecture.subjectId);
                          return (
                            <TouchableOpacity
                              key={lecture.id}
                              onPress={() => {
                                if (onSelectLecture) {
                                  onSelectLecture(lecture, parentCourse);
                                } else if (parentCourse) {
                                  onSelectCourse(parentCourse);
                                }
                              }}
                              style={styles.searchResultCard}
                              activeOpacity={0.75}
                            >
                              <View style={styles.searchResultHeader}>
                                <FileText size={15} color={theme.colors.primary} />
                                <Text style={styles.searchResultTitle} numberOfLines={1}>
                                  {lecture.title}
                                </Text>
                                {parentCourse && (
                                  <View style={styles.searchResultBadge}>
                                    <Text style={styles.searchResultBadgeText}>
                                      {parentCourse.title}
                                    </Text>
                                  </View>
                                )}
                              </View>
                              {lecture.lecture_summary ? (
                                <Text style={styles.searchResultSnippet} numberOfLines={2}>
                                  {lecture.lecture_summary.replace(/#|\*|`|\[|\]/g, ' ')}
                                </Text>
                              ) : null}
                              <View style={styles.searchResultFooter}>
                                <Text style={styles.searchResultMeta}>
                                  {lecture.questions?.length || 0} {t('أسئلة', 'questions')}
                                </Text>
                                <View style={styles.searchResultOpenBtn}>
                                  <Text style={styles.searchResultOpenBtnText}>
                                    {t('فتح المحاضرة', 'Open Lecture')}
                                  </Text>
                                </View>
                              </View>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  {/* Matching Questions */}
                  {matchingQuestions.length > 0 && (
                    <View style={styles.searchSection}>
                      <Text style={styles.searchSectionTitle}>
                        {t('الأسئلة', 'Questions')} ({matchingQuestions.length})
                      </Text>
                      <View style={styles.searchItemsList}>
                        {matchingQuestions.slice(0, 15).map((item, idx) => (
                          <TouchableOpacity
                            key={`${item.lecture.id}-${item.question.id}-${idx}`}
                            onPress={() => {
                              if (onStartQuiz) {
                                onStartQuiz(item.lecture, [item.question]);
                              } else if (onSelectLecture) {
                                onSelectLecture(item.lecture, item.course);
                              }
                            }}
                            style={styles.searchResultCard}
                            activeOpacity={0.75}
                          >
                            <View style={styles.searchResultHeader}>
                              <HelpCircle size={15} color="#818cf8" />
                              <Text style={styles.searchResultTitle} numberOfLines={2}>
                                {item.question.question_text}
                              </Text>
                            </View>
                            <View style={styles.searchResultFooter}>
                              <Text style={styles.searchResultMeta} numberOfLines={1}>
                                {item.course?.title ? `${item.course.title} • ` : ''}
                                {item.lecture.title}
                              </Text>
                              <View style={styles.searchResultOpenBtn}>
                                <Text style={styles.searchResultOpenBtnText}>
                                  {t('تدرب على السؤال', 'Practice')}
                                </Text>
                              </View>
                            </View>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  )}
                </>
              )}
            </View>
          ) : (
            <>
              {/* Courses List Section */}
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  {t('قائمة المواد', 'Courses List')} ({filteredCourses.length})
                </Text>
                <Text style={styles.sectionSubtitle}>
                  {t('اضغط على أي مادة لفتحها أو اضغط مطولاً لخيارات التعديل', 'Tap any course to open or hold for options')}
                </Text>
              </View>

              {filteredCourses.length === 0 ? (
                <View style={styles.emptyCard}>
                  <BookOpen size={36} color={theme.colors.textDisabled} />
                  <Text style={styles.emptyTitle}>
                    {t('لا توجد مواد دراسية بعد', 'No courses added yet')}
                  </Text>
                  <Text style={styles.emptySubtitle}>
                    {t('أنشئ مادتك الأولى أو استورد اختباراً ذكياً للبدء فوراً.', 'Create your first course or import an AI quiz.')}
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      setCourseToEdit(null);
                      setShowCourseModal(true);
                    }}
                    style={styles.emptyActionBtn}
                    activeOpacity={0.8}
                  >
                    <Plus size={15} color="#ffffff" />
                    <Text style={styles.emptyActionText}>
                      {t('إنشاء مادة الآن', 'Create Course')}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.coursesList}>
                  {filteredCourses.map(course => {
                    const courseLectures = lectures.filter(l => l.subjectId === course.id);
                    const totalQuestions = courseLectures.reduce(
                      (sum, l) => sum + (l.questions?.length || 0),
                      0
                    );
                    const courseAttempts = attempts.filter(a =>
                      courseLectures.some(l => l.id === a.quizId)
                    );
                    const avgMastery =
                      courseAttempts.length > 0
                        ? Math.round(
                            courseAttempts.reduce(
                              (sum, a) => sum + (a.accuracy || 0),
                              0
                            ) / courseAttempts.length
                          )
                        : 0;

                    return (
                      <TouchableOpacity
                        key={course.id}
                        onPress={() => onSelectCourse(course)}
                        onLongPress={() => handleOpenContextMenu(course)}
                        style={styles.courseCard}
                        activeOpacity={0.75}
                      >
                        {/* Top Row: Icon + Lecture count badge + Context Menu button */}
                        <View style={styles.courseCardTop}>
                          <View style={styles.courseHeaderLeading}>
                            <View
                              style={[
                                styles.courseIconBox,
                                { backgroundColor: course.color || '#18181b' },
                              ]}
                            >
                              {renderCourseIcon(course.icon, 16, '#ffffff')}
                            </View>
                            <View style={styles.lectureCountBadge}>
                              <Text style={styles.lectureCountText}>
                                {courseLectures.length} {t('محاضرات', 'lectures')}
                              </Text>
                            </View>
                          </View>

                          <TouchableOpacity
                            onPress={() => handleOpenContextMenu(course)}
                            style={styles.moreBtn}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                          >
                            <MoreVertical size={16} color={theme.colors.textSubtle} />
                          </TouchableOpacity>
                        </View>

                        {/* Title & Description */}
                        <Text style={styles.courseTitle} numberOfLines={2}>
                          {course.title}
                        </Text>
                        {course.description ? (
                          <Text style={styles.courseDesc} numberOfLines={2}>
                            {course.description}
                          </Text>
                        ) : null}

                        {/* Footer Controls matching HomeDashboard.tsx */}
                        <View style={styles.courseCardBottom}>
                          <Text style={styles.cardStatsText}>
                            {totalQuestions} {t('سؤالاً', 'questions')}
                            {avgMastery > 0 ? ` • ${avgMastery}% ${t('إتقان', 'mastery')}` : ` • ${t('جديد', 'New')}`}
                          </Text>

                          <View style={styles.cardActionsRow}>
                            <TouchableOpacity
                              onPress={() => {
                                setTargetCourseForPrompt(course);
                                setShowSmartPromptModal(true);
                              }}
                              style={styles.cardAddQuizBtn}
                              activeOpacity={0.7}
                            >
                              <Zap size={11} color={theme.colors.textSecondary} />
                              <Text style={styles.cardAddQuizText}>{t('اختبار', 'Quiz')}</Text>
                            </TouchableOpacity>

                            <View style={styles.cardOpenBtn}>
                              <Text style={styles.cardOpenBtnText}>{t('فتح', 'Open')}</Text>
                            </View>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </>
          )}
        </ScrollView>

        {/* 1. Context Menu Modal */}
        <ItemContextMenuModal
          isOpen={!!contextMenuCourse}
          title={contextMenuCourse?.title || ''}
          itemType="course"
          onClose={() => setContextMenuCourse(null)}
          onRename={() => {
            setRenamingCourse(contextMenuCourse);
            setContextMenuCourse(null);
          }}
          onChangeIcon={() => {
            setIconPickerCourse(contextMenuCourse);
            setContextMenuCourse(null);
          }}
          onAutoMatchIcon={() => {
            if (contextMenuCourse) handleAutoMatchIcon(contextMenuCourse);
            setContextMenuCourse(null);
          }}
          onDelete={() => {
            setDeletingCourse(contextMenuCourse);
            setContextMenuCourse(null);
          }}
        />

        {/* 2. Inline Rename Modal */}
        <RenameModal
          isOpen={!!renamingCourse}
          initialTitle={renamingCourse?.title || ''}
          itemType="course"
          onSave={handleRenameCourse}
          onClose={() => setRenamingCourse(null)}
        />

        {/* 3. Icon Picker Modal */}
        <IconPickerModal
          isOpen={!!iconPickerCourse}
          currentIcon={iconPickerCourse?.icon}
          courseTitle={iconPickerCourse?.title}
          onSelectIcon={handleSelectIcon}
          onClose={() => setIconPickerCourse(null)}
        />

        {/* 4. Cascade Confirm Delete Modal */}
        <ConfirmDeleteModal
          isOpen={!!deletingCourse}
          title={`حذف مادة "${deletingCourse?.title}"`}
          description="سيتم حذف المادة وجميع المحاضرات والاختبارات والملاحظات وسجل المحاولات التابعة لها نهائياً."
          onConfirm={handleDeleteCourse}
          onClose={() => setDeletingCourse(null)}
        />

        {/* 5. Create / Edit Course Modal */}
        <CourseModal
          visible={showCourseModal}
          courseToEdit={courseToEdit}
          onSave={async saved => {
            await saveCourseLocalAndSync(saved);
            setShowCourseModal(false);
            await loadLocalData();
          }}
          onClose={() => setShowCourseModal(false)}
        />

        {/* 6. Smart Prompt Modal */}
        <SmartPromptModal
          visible={showSmartPromptModal}
          defaultSubject={targetCourseForPrompt}
          onClose={() => setShowSmartPromptModal(false)}
          onLectureCreated={async () => {
            await loadLocalData();
          }}
        />

        {/* 7. Profile / Account Modal */}
        <ProfileModal
          visible={showProfileModal}
          currentUser={currentUser}
          onClose={() => setShowProfileModal(false)}
          onLoggedOut={onLoggedOut}
          onOpenAuth={onOpenAuth}
        />

        {/* 8. Mixed Exam Modal */}
        <MixedExamModal
          visible={showMixedExamModal}
          courses={courses}
          onClose={() => setShowMixedExamModal(false)}
          onStartMixedQuiz={(mixedQuiz, timeLimit) => {
            setShowMixedExamModal(false);
            loadLocalData();
            if (onStartQuiz) {
              onStartQuiz(mixedQuiz, undefined, false, timeLimit);
            }
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.canvas,
  },
  container: {
    flex: 1,
    backgroundColor: theme.colors.canvas,
  },
  header: {
    height: 56,
    paddingHorizontal: theme.spacing.screenPx,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.canvas,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandIconBox: {
    width: 30,
    height: 30,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTextWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  aiBadge: {
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: theme.radii.xs,
  },
  aiBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: theme.colors.textMuted,
  },
  headerTrailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconHeaderBtn: {
    width: 32,
    height: 32,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.cardElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  langPill: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  langPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  syncPillOffline: {
    borderColor: 'rgba(245, 158, 11, 0.4)',
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
  },
  syncPillSyncing: {
    borderColor: 'rgba(0, 188, 255, 0.4)',
    backgroundColor: 'rgba(0, 188, 255, 0.08)',
  },
  syncPillText: {
    fontSize: 10,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  syncPillTextOffline: {
    color: theme.colors.warning,
  },
  userStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingStart: 6,
    borderStartWidth: 1,
    borderStartColor: theme.colors.border,
  },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  avatarMini: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 10,
    fontWeight: '700',
    color: '#ffffff',
  },
  userName: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    maxWidth: 75,
  },
  signOutBtn: {
    padding: 7,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.cardElevated,
  },
  signInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 14,
    height: 38,
    borderRadius: theme.radii.lg,
  },
  signInBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  content: {
    flex: 1,
  },
  contentInner: {
    paddingHorizontal: theme.spacing.screenPx,
    paddingTop: theme.spacing.screenPt,
    paddingBottom: theme.spacing.screenPb,
    gap: theme.spacing.cardGap,
  },
  dashboardHeader: {
    paddingBottom: 4,
    gap: 8,
  },
  dashboardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    textAlign: 'auto',
  },
  topActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  newSubjectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  newSubjectBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  mixedExamTopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: theme.radii.lg,
    backgroundColor: '#7c3aed',
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.4)',
  },
  mixedExamTopBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  smartPromptTopBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.primary,
  },
  smartPromptTopBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  searchResultsContainer: {
    gap: 16,
  },
  searchSection: {
    gap: 8,
  },
  searchSectionTitle: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    textAlign: 'auto',
  },
  searchItemsList: {
    gap: 8,
  },
  searchResultCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 12,
    gap: 8,
  },
  searchResultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchResultTitle: {
    flex: 1,
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    textAlign: 'auto',
  },
  searchResultBadge: {
    backgroundColor: theme.colors.cardElevated,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: theme.radii.xs,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  searchResultBadgeText: {
    fontSize: 9,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  searchResultSnippet: {
    fontSize: 11,
    color: theme.colors.textMuted,
    lineHeight: 16,
    textAlign: 'auto',
  },
  searchResultFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  searchResultMeta: {
    fontSize: 10,
    color: theme.colors.textSubtle,
    flex: 1,
    textAlign: 'auto',
  },
  searchResultOpenBtn: {
    backgroundColor: theme.colors.cardElevated,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: theme.radii.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  searchResultOpenBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  statCard: {
    flex: 1,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  statCardMistakes: {
    borderColor: 'rgba(245, 158, 11, 0.3)',
    backgroundColor: 'rgba(245, 158, 11, 0.04)',
  },
  statValue: {
    fontSize: theme.fontSize.base,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  statLabel: {
    fontSize: 9,
    color: theme.colors.textSubtle,
    fontWeight: '600',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 12,
    height: theme.spacing.inputHeight,
  },
  searchInput: {
    flex: 1,
    color: theme.colors.textPrimary,
    fontSize: theme.fontSize.sm,
    paddingHorizontal: 6,
    textAlign: 'auto',
    writingDirection: 'rtl',
  },
  sectionHeader: {
    alignItems: 'flex-end',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    textAlign: 'auto',
  },
  sectionSubtitle: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSubtle,
    marginTop: 2,
    textAlign: 'auto',
  },
  coursesList: {
    gap: theme.spacing.cardGap,
  },
  courseCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.cardPadding,
    gap: 8,
  },
  courseCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  courseHeaderLeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  courseIconBox: {
    width: 32,
    height: 32,
    borderRadius: theme.radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lectureCountBadge: {
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.xs,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  lectureCountText: {
    fontSize: 10,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  moreBtn: {
    padding: 6,
    borderRadius: theme.radii.sm,
  },
  courseTitle: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    lineHeight: 20,
    textAlign: 'auto',
  },
  courseDesc: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    lineHeight: 16,
    textAlign: 'auto',
  },
  courseCardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: 10,
    marginTop: 4,
  },
  cardStatsText: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textSubtle,
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardAddQuizBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  cardAddQuizText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  cardOpenBtn: {
    height: 36,
    paddingHorizontal: 15,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardOpenBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  emptyCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderStyle: 'dashed',
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  emptySubtitle: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    textAlign: 'center',
    maxWidth: 260,
  },
  emptyActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 16,
    height: theme.spacing.btnHeight,
    borderRadius: theme.radii.lg,
    marginTop: 6,
  },
  emptyActionText: {
    color: '#ffffff',
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
  },
});
