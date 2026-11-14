import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TextInput,
  Alert,
} from 'react-native';
import { colors } from '../theme/colors';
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
  HelpCircle,
  MoreVertical,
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
          >
            <Settings size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {course.title}
            </Text>
          </View>

          <TouchableOpacity onPress={onBack} style={styles.iconBtn}>
            <ArrowRight size={20} color={colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>
          {/* Course Banner */}
          <View style={[styles.bannerCard, { borderColor: course.color }]}>
            <View style={styles.bannerTop}>
              <View style={[styles.iconWrap, { backgroundColor: `${course.color}22` }]}>
                {renderCourseIcon(course.icon, 28, course.color)}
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
                <Text style={[styles.statNum, mistakesCount > 0 && { color: '#f59e0b' }]}>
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
          >
            <Plus size={18} color="#ffffff" />
            <Text style={styles.addLectureText}>إضافة محاضرة جديدة أو استيراد اختبار</Text>
          </TouchableOpacity>

          {/* Search bar */}
          <View style={styles.searchBar}>
            <TextInput
              style={styles.searchInput}
              placeholder="البحث في محاضرات المادة..."
              placeholderTextColor="#52525b"
              value={searchQuery}
              onChangeText={setSearchQuery}
              textAlign="right"
            />
            <Search size={18} color="#71717a" />
          </View>

          {/* Lectures List */}
          <View style={styles.listHeader}>
            <Text style={styles.listHeading}>قائمة المحاضرات ({filteredLectures.length})</Text>
          </View>

          {filteredLectures.length === 0 ? (
            <View style={styles.emptyBox}>
              <BookOpen size={36} color="#52525b" />
              <Text style={styles.emptyTitle}>لا توجد محاضرات حتى الآن</Text>
              <Text style={styles.emptyDesc}>
                اضغط على زر الإضافة لتوليد برومبت ذكي أو لصق اختبار JSON مباشرة!
              </Text>
            </View>
          ) : (
            <View style={styles.lecturesList}>
              {filteredLectures.map((lecture, idx) => (
                <TouchableOpacity
                  key={lecture.id}
                  onPress={() => onSelectLecture(lecture)}
                  style={styles.lectureCard}
                >
                  <ChevronLeft size={18} color="#71717a" />

                  <View style={styles.lectureDetails}>
                    <Text style={styles.lectureTitle} numberOfLines={2}>
                      {lecture.title}
                    </Text>

                    <View style={styles.lectureMeta}>
                      <View style={styles.metaPill}>
                        <HelpCircle size={12} color="#818cf8" />
                        <Text style={styles.metaPillText}>
                          {lecture.questions.length} أسئلة
                        </Text>
                      </View>

                      <View style={styles.metaPill}>
                        <Text style={styles.metaPillText}>
                          {lecture.difficulty === 'easy'
                            ? 'سهل'
                            : lecture.difficulty === 'hard'
                            ? 'صعب'
                            : 'متوسط'}
                        </Text>
                      </View>

                      <Text style={styles.metaDate}>
                        {new Date(lecture.createdAt).toLocaleDateString('ar-EG')}
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.lectureIndexCircle, { backgroundColor: `${course.color}22` }]}>
                    <Text style={[styles.lectureIndexText, { color: course.color }]}>
                      {idx + 1}
                    </Text>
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
          courseId={course.id}
          courseTitle={course.title}
          onLectureCreated={newLecture => {
            setLectures(prev => [newLecture, ...prev]);
          }}
        />

        {/* Course Settings / Edit Modal */}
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
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  iconBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  headerInfo: {
    flex: 1,
    marginHorizontal: 12,
    alignItems: 'flex-end',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  content: {
    flex: 1,
  },
  contentInner: {
    padding: 16,
    paddingBottom: 40,
  },
  bannerCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  bannerTop: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 14,
  },
  bannerTitles: {
    flex: 1,
    alignItems: 'flex-end',
  },
  courseName: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'right',
  },
  courseDesc: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'right',
    marginTop: 4,
    lineHeight: 18,
  },
  statsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
    paddingTop: 12,
    marginTop: 14,
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statBox: {
    alignItems: 'center',
  },
  statNum: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  statLabel: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: colors.cardBorder,
  },
  addLectureBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4f46e5',
    paddingVertical: 14,
    borderRadius: 14,
    gap: 8,
    marginBottom: 16,
  },
  addLectureText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  searchBar: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: '#141418',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272a',
    paddingHorizontal: 12,
    marginBottom: 16,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    color: '#ffffff',
    fontSize: 13,
    marginRight: 8,
  },
  listHeader: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  listHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  emptyBox: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 30,
    alignItems: 'center',
    marginTop: 10,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginTop: 12,
    marginBottom: 6,
  },
  emptyDesc: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
  lecturesList: {
    gap: 10,
  },
  lectureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 14,
  },
  lectureIndexCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  lectureIndexText: {
    fontSize: 13,
    fontWeight: '700',
  },
  lectureDetails: {
    flex: 1,
    alignItems: 'flex-end',
    paddingRight: 6,
  },
  lectureTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'right',
    lineHeight: 20,
  },
  lectureMeta: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  metaPill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: '#202025',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  metaPillText: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '500',
  },
  metaDate: {
    fontSize: 11,
    color: '#52525b',
  },
});
