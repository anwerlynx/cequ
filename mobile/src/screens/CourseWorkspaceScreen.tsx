import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  TextInput,
  Alert,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme, useAppTheme } from '../theme/theme';
import { useLanguage, BackIcon } from '../theme/localization';
import { Subject, Quiz, QuizAttempt, Question } from '../types/quiz';
import { renderCourseIcon } from '../services/iconService';
import {
  getLocalLectures,
  getLocalAttempts,
  deleteLectureLocalAndSync,
  updateQuiz,
  getMistakesForCourse,
  getSubjectStats,
} from '../services/storage';
import { SmartPromptModal } from '../components/SmartPromptModal';
import { CourseModal } from '../components/CourseModal';
import { MixedExamModal } from '../components/MixedExamModal';
import { ItemContextMenuModal } from '../components/ItemContextMenuModal';
import { RenameModal } from '../components/RenameModal';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import {
  ArrowRight,
  BookOpen,
  Shuffle,
  Zap,
  RotateCcw,
  MoreVertical,
  Plus,
  Search,
  Settings,
  History,
  CheckCircle,
  Layers,
} from 'lucide-react-native';

interface CourseWorkspaceScreenProps {
  course: Subject;
  onBack: () => void;
  onSelectLecture: (lecture: Quiz) => void;
  onStartQuiz?: (
    quiz: Quiz,
    customQuestions?: Question[],
    isMistakes?: boolean,
    timeLimitMinutes?: number
  ) => void;
  onCourseUpdated: (course: Subject) => void;
  onCourseDeleted: (courseId: string) => void;
}

export function CourseWorkspaceScreen({
  course,
  onBack,
  onSelectLecture,
  onStartQuiz,
  onCourseUpdated,
  onCourseDeleted,
}: CourseWorkspaceScreenProps) {
  const { isDark, colors } = useAppTheme();
  const { t, isRTL } = useLanguage();

  const [lectures, setLectures] = useState<Quiz[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [activeTab, setActiveTab] = useState<'lectures' | 'history'>('lectures');
  const [searchQuery, setSearchQuery] = useState('');
  const [courseStats, setCourseStats] = useState({
    totalQuizzes: 0,
    totalQuestions: 0,
    attemptsCount: 0,
    avgMastery: 0,
  });

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditCourseModal, setShowEditCourseModal] = useState(false);
  const [showMixedExamModal, setShowMixedExamModal] = useState(false);

  // Context Menu & action modals for lectures
  const [contextMenuLecture, setContextMenuLecture] = useState<Quiz | null>(null);
  const [renamingLecture, setRenamingLecture] = useState<Quiz | null>(null);
  const [deletingLecture, setDeletingLecture] = useState<Quiz | null>(null);

  const loadData = async () => {
    const lList = await getLocalLectures(course.id);
    const aList = await getLocalAttempts();
    const stats = await getSubjectStats(course.id);

    setLectures(lList);
    setAttempts(aList);
    setCourseStats(stats);
  };

  useEffect(() => {
    loadData();
  }, [course.id]);

  const handleRenameLecture = async (newTitle: string) => {
    if (!renamingLecture) return;
    await updateQuiz(renamingLecture.id, { title: newTitle });
    setRenamingLecture(null);
    await loadData();
  };

  const handleDeleteLecture = async () => {
    if (!deletingLecture) return;
    await deleteLectureLocalAndSync(deletingLecture.id);
    setDeletingLecture(null);
    await loadData();
  };

  const getQuizAttempts = (quizId: string) => {
    return attempts.filter(a => a.quizId === quizId);
  };

  const filteredLectures = lectures.filter(l => {
    if (!searchQuery.trim()) return true;
    return l.title.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) : 0
  );

  return (
    <View style={[styles.safeArea, { paddingTop: topInset }]}>
      <View style={styles.container}>
        {/* Top Back Navigation Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={onBack}
            style={styles.backBtn}
            activeOpacity={0.7}
          >
            <BackIcon size={16} color={theme.colors.textPrimary} />
            <Text style={styles.backBtnText}>
              {t('العودة لجميع المواد', 'Back to Courses')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setShowEditCourseModal(true)}
            style={styles.iconBtn}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Settings size={16} color={theme.colors.textMuted} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentInner}
          showsVerticalScrollIndicator={false}
        >
          {/* Subject Header Banner matching SubjectWorkspace.tsx 1:1 */}
          <View style={styles.bannerCard}>
            <View style={styles.bannerTop}>
              <View
                style={[
                  styles.subjectIconBox,
                  { backgroundColor: course.color || '#18181b' },
                ]}
              >
                {renderCourseIcon(course.icon, 20, '#ffffff')}
              </View>

              <View style={styles.bannerInfo}>
                <View style={styles.bannerMetaRow}>
                  <Text style={styles.bannerCategory}>
                    {t('مادة دراسية', 'Course')}
                  </Text>
                  <Text style={styles.dot}>•</Text>
                  <Text style={styles.bannerCountText}>
                    {courseStats.totalQuizzes} {t('محاضرات', 'lectures')} ({courseStats.totalQuestions} {t('سؤالاً', 'questions')})
                  </Text>
                </View>

                <Text style={styles.bannerTitle} numberOfLines={2}>
                  {course.title}
                </Text>
              </View>
            </View>

            {/* Banner Actions & Mastery Badge */}
            <View style={styles.bannerBottom}>
              {courseStats.avgMastery > 0 ? (
                <View style={styles.masteryBadge}>
                  <Text style={styles.masteryLabel}>{t('الإتقان', 'Mastery')}</Text>
                  <Text style={styles.masteryValue}>
                    {courseStats.avgMastery}%
                  </Text>
                </View>
              ) : (
                <View style={styles.masteryBadgeNew}>
                  <Text style={styles.masteryValueNew}>{t('مادة جديدة', 'New Course')}</Text>
                </View>
              )}

              <View style={styles.bannerActionsRow}>
                <TouchableOpacity
                  onPress={() => setShowMixedExamModal(true)}
                  style={styles.mixedExamBannerBtn}
                  activeOpacity={0.8}
                >
                  <Layers size={13} color="#ffffff" />
                  <Text style={styles.mixedExamBannerBtnText}>
                    {t('امتحان مجمع', 'Mix')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setShowAddModal(true)}
                  style={styles.smartPromptBannerBtn}
                  activeOpacity={0.8}
                >
                  <Zap size={14} color="#ffffff" />
                  <Text style={styles.smartPromptBannerBtnText}>
                    {t('اختبار ذكي', 'AI Quiz')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Segmented Control Tabs */}
          <View style={styles.segmentedContainer}>
            <TouchableOpacity
              onPress={() => setActiveTab('lectures')}
              style={[
                styles.segmentedPill,
                activeTab === 'lectures' && styles.segmentedPillActive,
              ]}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.segmentedText,
                  activeTab === 'lectures' && styles.segmentedTextActive,
                ]}
              >
                المحاضرات ({lectures.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveTab('history')}
              style={[
                styles.segmentedPill,
                activeTab === 'history' && styles.segmentedPillActive,
              ]}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.segmentedText,
                  activeTab === 'history' && styles.segmentedTextActive,
                ]}
              >
                سجل المحاولات
              </Text>
            </TouchableOpacity>
          </View>

          {activeTab === 'lectures' ? (
            <>
              {/* Search bar */}
              <View style={styles.searchBar}>
                <TextInput
                  style={styles.searchInput}
                  placeholder="البحث في محاضرات المادة..."
                  placeholderTextColor={theme.colors.textDisabled}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
                <Search size={15} color={theme.colors.textSubtle} />
              </View>

              {/* Lectures List */}
              {filteredLectures.length === 0 ? (
                <View style={styles.emptyBox}>
                  <BookOpen size={36} color={theme.colors.textDisabled} />
                  <Text style={styles.emptyTitle}>لا توجد محاضرات مضافة بعد</Text>
                  <Text style={styles.emptyDesc}>
                    أنشئ أول محاضرة عبر تلخيص ذكي أو الصق أسئلة الاختبار بصيغة JSON.
                  </Text>
                  <TouchableOpacity
                    onPress={() => setShowAddModal(true)}
                    style={styles.emptyAddBtn}
                    activeOpacity={0.8}
                  >
                    <Plus size={15} color="#ffffff" />
                    <Text style={styles.emptyAddBtnText}>إنشاء أول محاضرة</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.lecturesList}>
                  {filteredLectures.map((lecture, index) => {
                    const quizAttempts = getQuizAttempts(lecture.id);
                    const latestAttempt = quizAttempts[0] || null;
                    const hasMissed =
                      latestAttempt && latestAttempt.missedQuestionIds.length > 0;
                    const bestScore =
                      quizAttempts.length > 0
                        ? Math.max(...quizAttempts.map(a => a.accuracy || 0))
                        : null;

                    return (
                      <TouchableOpacity
                        key={lecture.id}
                        onPress={() => onSelectLecture(lecture)}
                        onLongPress={() => setContextMenuLecture(lecture)}
                        style={styles.lectureCard}
                        activeOpacity={0.75}
                      >
                        {/* Ordered Lecture Tag & Metadata Header */}
                        <View style={styles.lectureCardTop}>
                          <View style={styles.lectureMetaLeading}>
                            <View style={styles.lectureIndexBadge}>
                              <Text style={styles.lectureIndexText}>
                                المحاضرة {index + 1}
                              </Text>
                            </View>

                            <Text style={styles.lectureMetaText}>
                              {lecture.questions.length} أسئلة
                            </Text>

                            <Text style={styles.dot}>•</Text>

                            <Text style={styles.lectureMetaText}>
                              {quizAttempts.length === 0
                                ? 'لم يُختبر بعد'
                                : `تم الاختبار ${quizAttempts.length} مرات`}
                            </Text>

                            {bestScore !== null && (
                              <View
                                style={[
                                  styles.scoreBadge,
                                  bestScore >= 80
                                    ? styles.scoreBadgeSuccess
                                    : styles.scoreBadgeNormal,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.scoreBadgeText,
                                    bestScore >= 80 && styles.scoreBadgeTextSuccess,
                                  ]}
                                >
                                  أعلى نتيجة: {bestScore}%
                                </Text>
                              </View>
                            )}
                          </View>

                          <TouchableOpacity
                            onPress={() => setContextMenuLecture(lecture)}
                            style={styles.moreBtn}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                          >
                            <MoreVertical size={16} color={theme.colors.textSubtle} />
                          </TouchableOpacity>
                        </View>

                        {/* Lecture Title */}
                        <Text style={styles.lectureTitle} numberOfLines={2}>
                          {lecture.title}
                        </Text>

                        {/* Tactile Action Buttons Row matching SubjectWorkspace.tsx */}
                        <View style={styles.lectureCardBottom}>
                          <View style={styles.lectureActionsRow}>
                            {/* Notebook / Summary Button */}
                            <TouchableOpacity
                              onPress={() => onSelectLecture(lecture)}
                              style={styles.notebookBtn}
                              activeOpacity={0.7}
                            >
                              <BookOpen size={13} color={theme.colors.textSecondary} />
                              <Text style={styles.notebookBtnText}>دفتر المحاضرة</Text>
                            </TouchableOpacity>

                            {/* Retake Missed Only if any */}
                            {hasMissed && (
                              <TouchableOpacity
                                onPress={() => {
                                  if (onStartQuiz) {
                                    const missedQuestions = lecture.questions.filter(q =>
                                      latestAttempt.missedQuestionIds.includes(q.id)
                                    );
                                    onStartQuiz(lecture, missedQuestions, true);
                                  }
                                }}
                                style={styles.missedBtn}
                                activeOpacity={0.7}
                              >
                                <RotateCcw size={12} color="#d97706" />
                                <Text style={styles.missedBtnText}>
                                  الأخطاء ({latestAttempt.missedQuestionIds.length})
                                </Text>
                              </TouchableOpacity>
                            )}

                            {/* Practice / Start Quiz Button */}
                            <TouchableOpacity
                              onPress={() => {
                                if (onStartQuiz) {
                                  onStartQuiz(lecture);
                                }
                              }}
                              style={styles.practiceBtn}
                              activeOpacity={0.8}
                            >
                              <Shuffle size={13} color="#ffffff" />
                              <Text style={styles.practiceBtnText}>
                                {quizAttempts.length > 0 ? 'إعادة الاختبار' : 'بدء الاختبار'}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </>
          ) : (
            /* History Tab */
            <View style={styles.historyList}>
              {attempts.length === 0 ? (
                <View style={styles.emptyBox}>
                  <History size={36} color={theme.colors.textDisabled} />
                  <Text style={styles.emptyTitle}>لم يتم إجراء أي اختبارات بعد</Text>
                  <Text style={styles.emptyDesc}>
                    ابدأ أول اختبار لقياس مستواك وتسجيل تقدمك ومحاولاتك.
                  </Text>
                </View>
              ) : (
                attempts.map(att => {
                  const relatedQuiz = lectures.find(l => l.id === att.quizId);
                  const dateStr = new Date(att.timestamp).toLocaleDateString('ar-EG', {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <View key={att.id} style={styles.historyCard}>
                      <View style={styles.historyCardHeader}>
                        <View style={styles.scorePill}>
                          <Text style={styles.scorePillText}>
                            {att.score}/{att.totalQuestions} ({att.accuracy}%)
                          </Text>
                        </View>
                        <Text style={styles.historyDate}>{dateStr}</Text>
                      </View>

                      <Text style={styles.historyQuizTitle} numberOfLines={1}>
                        {relatedQuiz ? relatedQuiz.title : 'اختبار مادة دراسية'}
                      </Text>

                      <View style={styles.historyFooter}>
                        <Text style={styles.historyTimeSpent}>
                          الزمن: {Math.floor(att.timeSpentSeconds / 60)} د و{' '}
                          {att.timeSpentSeconds % 60} ث
                        </Text>
                        {att.missedQuestionIds.length === 0 ? (
                          <View style={styles.perfectBadge}>
                            <CheckCircle size={12} color={theme.colors.success} />
                            <Text style={styles.perfectBadgeText}>درجة كاملة</Text>
                          </View>
                        ) : (
                          <Text style={styles.historyMissedText}>
                            {att.missedQuestionIds.length} أخطاء مسجلة
                          </Text>
                        )}
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          )}
        </ScrollView>

        {/* 1. Context Menu Modal for Lectures */}
        <ItemContextMenuModal
          isOpen={!!contextMenuLecture}
          title={contextMenuLecture?.title || ''}
          itemType="lecture"
          onClose={() => setContextMenuLecture(null)}
          onRename={() => {
            setRenamingLecture(contextMenuLecture);
            setContextMenuLecture(null);
          }}
          onDelete={() => {
            setDeletingLecture(contextMenuLecture);
            setContextMenuLecture(null);
          }}
        />

        {/* 2. Inline Rename Modal for Lectures */}
        <RenameModal
          isOpen={!!renamingLecture}
          initialTitle={renamingLecture?.title || ''}
          itemType="lecture"
          onSave={handleRenameLecture}
          onClose={() => setRenamingLecture(null)}
        />

        {/* 3. Confirm Delete Modal for Lectures */}
        <ConfirmDeleteModal
          isOpen={!!deletingLecture}
          title={`حذف محاضرة "${deletingLecture?.title}"`}
          description="سيتم حذف هذه المحاضرة وجميع أسئلة الاختبار وسجل المحاولات التابعة لها نهائياً."
          onConfirm={handleDeleteLecture}
          onClose={() => setDeletingLecture(null)}
        />

        {/* 4. Smart Prompt / Add Lecture Modal */}
        <SmartPromptModal
          visible={showAddModal}
          defaultSubject={course}
          onClose={() => setShowAddModal(false)}
          onLectureCreated={async () => {
            await loadData();
          }}
        />

        {/* 5. Edit Course Settings Modal */}
        <CourseModal
          visible={showEditCourseModal}
          courseToEdit={course}
          onSave={updated => {
            onCourseUpdated(updated);
            setShowEditCourseModal(false);
          }}
          onClose={() => setShowEditCourseModal(false)}
        />

        {/* 6. Mixed Exam Modal */}
        <MixedExamModal
          visible={showMixedExamModal}
          courses={[course]}
          initialCourseId={course.id}
          onClose={() => setShowMixedExamModal(false)}
          onStartMixedQuiz={(mixedQuiz, timeLimit) => {
            setShowMixedExamModal(false);
            loadData();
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.screenPx,
    height: 54,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.canvas,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  backBtnText: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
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
  bannerCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.cardPadding,
    gap: 12,
  },
  bannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  subjectIconBox: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerInfo: {
    flex: 1,
  },
  bannerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 2,
  },
  bannerCategory: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textSubtle,
    textTransform: 'uppercase',
  },
  dot: {
    fontSize: 10,
    color: theme.colors.border,
  },
  bannerCountText: {
    fontSize: 11,
    color: theme.colors.textMuted,
    fontWeight: '600',
  },
  bannerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    lineHeight: 22,
    textAlign: 'auto',
  },
  bannerBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    gap: 10,
  },
  masteryBadge: {
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignItems: 'flex-end',
  },
  masteryLabel: {
    fontSize: 8,
    color: theme.colors.textSubtle,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  masteryValue: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.primary,
  },
  masteryBadgeNew: {
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  masteryValueNew: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.textMuted,
  },
  bannerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    justifyContent: 'flex-end',
  },
  mixedExamBannerBtn: {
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
  mixedExamBannerBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  smartPromptBannerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height: 44,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.primary,
  },
  smartPromptBannerBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  segmentedContainer: {
    flexDirection: 'row',
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 3,
    gap: 4,
  },
  segmentedPill: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radii.md,
  },
  segmentedPillActive: {
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  segmentedText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  segmentedTextActive: {
    color: theme.colors.textPrimary,
    fontWeight: '700',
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
  lecturesList: {
    gap: theme.spacing.cardGap,
  },
  lectureCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.cardPadding,
    gap: 8,
  },
  lectureCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lectureMetaLeading: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  lectureIndexBadge: {
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  lectureIndexText: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  lectureMetaText: {
    fontSize: 11,
    color: theme.colors.textMuted,
  },
  scoreBadge: {
    borderRadius: theme.radii.xs,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderWidth: 1,
  },
  scoreBadgeSuccess: {
    backgroundColor: theme.colors.successBg,
    borderColor: theme.colors.successBorder,
  },
  scoreBadgeNormal: {
    backgroundColor: theme.colors.cardElevated,
    borderColor: theme.colors.border,
  },
  scoreBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  scoreBadgeTextSuccess: {
    color: theme.colors.success,
  },
  moreBtn: {
    padding: 6,
    borderRadius: theme.radii.sm,
  },
  lectureTitle: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    lineHeight: 20,
    textAlign: 'auto',
  },
  lectureCardBottom: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    marginTop: 4,
  },
  lectureActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    flexWrap: 'wrap',
  },
  notebookBtn: {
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
  notebookBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  missedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: theme.radii.md,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  missedBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#f59e0b',
  },
  practiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.primary,
  },
  practiceBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  emptyBox: {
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
  emptyDesc: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 18,
  },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 16,
    height: theme.spacing.btnHeight,
    borderRadius: theme.radii.lg,
    marginTop: 6,
  },
  emptyAddBtnText: {
    color: '#ffffff',
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
  },
  historyList: {
    gap: theme.spacing.cardGap,
  },
  historyCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.cardPadding,
    gap: 6,
  },
  historyCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  scorePill: {
    backgroundColor: 'rgba(0, 188, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(0, 188, 255, 0.3)',
    borderRadius: theme.radii.xs,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  scorePillText: {
    fontSize: 11,
    fontWeight: '800',
    color: theme.colors.primary,
  },
  historyDate: {
    fontSize: 10,
    color: theme.colors.textSubtle,
  },
  historyQuizTitle: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    textAlign: 'auto',
  },
  historyFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  historyTimeSpent: {
    fontSize: 10,
    color: theme.colors.textMuted,
  },
  perfectBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  perfectBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.success,
  },
  historyMissedText: {
    fontSize: 10,
    fontWeight: '600',
    color: theme.colors.warning,
  },
});
