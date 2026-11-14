import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TextInput,
} from 'react-native';
import { theme } from '../theme/theme';
import { Subject, Quiz } from '../types/quiz';
import { renderCourseIcon } from '../services/iconService';
import {
  getLocalLectures,
  deleteLectureLocalAndSync,
  getMistakesForCourse,
} from '../services/storage';
import { SmartPromptModal } from '../components/SmartPromptModal';
import { CourseModal } from '../components/CourseModal';
import {
  ArrowRight,
  Plus,
  Search,
  BookOpen,
  Sparkles,
  ChevronLeft,
  Settings,
} from 'lucide-react-native';

interface CourseWorkspaceScreenProps {
  course: Subject;
  onBack: () => void;
  onSelectLecture: (lecture: Quiz) => void;
  onCourseUpdated: (course: Subject) => void;
  onCourseDeleted: (courseId: string) => void;
}

export function CourseWorkspaceScreen({
  course,
  onBack,
  onSelectLecture,
  onCourseUpdated,
  onCourseDeleted,
}: CourseWorkspaceScreenProps) {
  const [lectures, setLectures] = useState<Quiz[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditCourseModal, setShowEditCourseModal] = useState(false);
  const [mistakesCount, setMistakesCount] = useState(0);

  const loadData = async () => {
    const list = await getLocalLectures(course.id);
    setLectures(list);
    const mistakes = await getMistakesForCourse(course.id);
    setMistakesCount(mistakes.length);
  };

  useEffect(() => {
    loadData();
  }, [course.id]);

  const filteredLectures = lectures.filter(l =>
    l.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalQuestions = lectures.reduce((acc, l) => acc + (l.questions?.length || 0), 0);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => setShowEditCourseModal(true)}
            style={styles.iconBtn}
            activeOpacity={0.7}
          >
            <Settings size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {course.title}
            </Text>
          </View>

          <TouchableOpacity onPress={onBack} style={styles.iconBtn} activeOpacity={0.7}>
            <ArrowRight size={20} color={theme.colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentInner}
          showsVerticalScrollIndicator={false}
        >
          {/* Course Banner Card */}
          <View style={styles.bannerCard}>
            <View style={styles.bannerTop}>
              <View style={[styles.iconWrap, { backgroundColor: `${course.color}22` }]}>
                {renderCourseIcon(course.icon, 24, course.color)}
              </View>
              <View style={styles.bannerTitles}>
                <Text style={styles.courseName}>{course.title}</Text>
                {course.description ? (
                  <Text style={styles.courseDesc}>{course.description}</Text>
                ) : null}
              </View>
            </View>

            {/* Stats row */}
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statNum}>{lectures.length}</Text>
                <Text style={styles.statLabel}>محاضرة</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statBox}>
                <Text style={styles.statNum}>{totalQuestions}</Text>
                <Text style={styles.statLabel}>سؤال MCQ</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statBox}>
                <Text style={[styles.statNum, mistakesCount > 0 && { color: theme.colors.warning }]}>
                  {mistakesCount}
                </Text>
                <Text style={styles.statLabel}>أخطاء مسجلة</Text>
              </View>
            </View>
          </View>

          {/* Quick Add CTA */}
          <TouchableOpacity
            onPress={() => setShowAddModal(true)}
            style={styles.addLectureBtn}
            activeOpacity={0.8}
          >
            <Plus size={16} color="#ffffff" />
            <Text style={styles.addLectureText}>إضافة محاضرة جديدة أو استيراد اختبار</Text>
          </TouchableOpacity>

          {/* Search bar */}
          <View style={styles.searchBar}>
            <TextInput
              style={styles.searchInput}
              placeholder="البحث في محاضرات المادة..."
              placeholderTextColor={theme.colors.textDisabled}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            <Search size={16} color={theme.colors.textSubtle} />
          </View>

          {/* Lectures List Header */}
          <View style={styles.listHeader}>
            <Text style={styles.listHeading}>قائمة المحاضرات ({filteredLectures.length})</Text>
          </View>

          {filteredLectures.length === 0 ? (
            <View style={styles.emptyBox}>
              <BookOpen size={36} color={theme.colors.textDisabled} />
              <Text style={styles.emptyTitle}>لا توجد محاضرات مضافة بعد</Text>
              <Text style={styles.emptyDesc}>
                أضف أول محاضرة عبر تلخيص ذكي أو الصق أسئلة الاختبار بصيغة JSON.
              </Text>
            </View>
          ) : (
            <View style={styles.lecturesList}>
              {filteredLectures.map(lecture => (
                <TouchableOpacity
                  key={lecture.id}
                  onPress={() => onSelectLecture(lecture)}
                  style={styles.lectureCard}
                  activeOpacity={0.7}
                >
                  <View style={styles.lectureTop}>
                    <ChevronLeft size={16} color={theme.colors.textSubtle} />
                    <View style={styles.lectureTitleWrap}>
                      <Text style={styles.lectureTitle}>{lecture.title}</Text>
                      {lecture.tldr_points && lecture.tldr_points.length > 0 && (
                        <Text style={styles.lectureSummarySnippet} numberOfLines={2}>
                          {lecture.tldr_points[0]}
                        </Text>
                      )}
                    </View>
                  </View>

                  <View style={styles.lectureBottom}>
                    <View style={styles.tagWrap}>
                      <View style={styles.tagBadge}>
                        <Text style={styles.tagText}>{lecture.questions.length} سؤال</Text>
                      </View>
                      <View style={styles.tagBadge}>
                        <Text style={styles.tagText}>{lecture.difficulty || 'متوسط'}</Text>
                      </View>
                    </View>
                    <Text style={styles.openLectureText}>فتح المحاضرة</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>

        {/* Smart Prompt / Add Lecture Modal */}
        <SmartPromptModal
          visible={showAddModal}
          onClose={() => setShowAddModal(false)}
          defaultSubject={course}
          onLectureCreated={async () => {
            await loadData();
          }}
        />

        {/* Edit Course Settings Modal */}
        <CourseModal
          visible={showEditCourseModal}
          onClose={() => setShowEditCourseModal(false)}
          courseToEdit={course}
          onSave={updated => {
            onCourseUpdated(updated);
          }}
          onDelete={id => {
            onCourseDeleted(id);
            onBack();
          }}
        />
      </View>
    </SafeAreaView>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.screenPx,
    paddingTop: theme.spacing.screenPt,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerInfo: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 12,
  },
  headerTitle: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  content: {
    flex: 1,
  },
  contentInner: {
    paddingHorizontal: theme.spacing.screenPx,
    paddingTop: theme.spacing.screenPt,
    paddingBottom: theme.spacing.screenPb,
  },
  bannerCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.cardPadding,
    marginBottom: 14,
  },
  bannerTop: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitles: {
    flex: 1,
    alignItems: 'flex-end',
  },
  courseName: {
    fontSize: theme.fontSize.lg,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  courseDesc: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginTop: 3,
    lineHeight: 16,
    textAlign: 'auto',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: 12,
    marginTop: 14,
  },
  statBox: {
    alignItems: 'center',
  },
  statNum: {
    fontSize: theme.fontSize.md,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  statLabel: {
    fontSize: theme.fontSize.xxs,
    color: theme.colors.textSubtle,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 20,
    backgroundColor: theme.colors.border,
  },
  addLectureBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    height: theme.spacing.btnHeight,
    borderRadius: theme.radii.lg,
    gap: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 188, 255, 0.3)',
  },
  addLectureText: {
    color: '#ffffff',
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
  },
  searchBar: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 12,
    height: theme.spacing.inputHeight,
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    color: theme.colors.textPrimary,
    fontSize: theme.fontSize.sm,
    paddingHorizontal: 6,
    textAlign: 'auto',
  },
  listHeader: {
    alignItems: 'flex-end',
    marginBottom: 10,
  },
  listHeading: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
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
  },
  lectureTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  lectureTitleWrap: {
    flex: 1,
    alignItems: 'flex-end',
  },
  lectureTitle: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    lineHeight: 20,
    textAlign: 'auto',
  },
  lectureSummarySnippet: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginTop: 4,
    lineHeight: 16,
    textAlign: 'auto',
  },
  lectureBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: 10,
    marginTop: 12,
  },
  tagWrap: {
    flexDirection: 'row',
    gap: 6,
  },
  tagBadge: {
    backgroundColor: theme.colors.badgeBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radii.xs,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
  },
  tagText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.badgeText,
    fontWeight: '500',
  },
  openLectureText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  emptyBox: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderStyle: 'dashed',
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginTop: 4,
  },
  emptyDesc: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSubtle,
    textAlign: 'center',
    maxWidth: 260,
    lineHeight: 18,
  },
});
