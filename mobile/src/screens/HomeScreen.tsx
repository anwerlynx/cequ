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
  RefreshControl,
  Alert,
} from 'react-native';
import { colors } from '../theme/colors';
import { Subject, Quiz } from '../types/quiz';
import { renderCourseIcon } from '../services/iconService';
import {
  getLocalCourses,
  getLocalLectures,
  getLocalAttempts,
  getTotalMistakesCount,
  deleteCourseLocalAndSync,
  saveCourseLocalAndSync,
  pullLatestFromSupabase,
  subscribeToSyncStatus,
} from '../services/storage';
import { CourseModal } from '../components/CourseModal';
import {
  Plus,
  Search,
  BookOpen,
  Sparkles,
  Wifi,
  WifiOff,
  RefreshCw,
  MoreVertical,
  ChevronLeft,
  GraduationCap,
  Award,
  Zap,
} from 'lucide-react-native';

interface HomeScreenProps {
  onSelectCourse: (course: Subject) => void;
  onOpenMistakesGlobal: () => void;
}

export function HomeScreen({ onSelectCourse, onOpenMistakesGlobal }: HomeScreenProps) {
  const [courses, setCourses] = useState<Subject[]>([]);
  const [lectures, setLectures] = useState<Quiz[]>([]);
  const [totalMistakes, setTotalMistakes] = useState(0);
  const [attemptsCount, setAttemptsCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Sync state
  const [syncStatus, setSyncStatus] = useState({
    isOnline: true,
    isSyncing: false,
    pendingCount: 0,
    lastSyncTime: null as number | null,
  });

  // Modal
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [courseToEdit, setCourseToEdit] = useState<Subject | null>(null);

  const loadLocalData = async () => {
    const cList = await getLocalCourses();
    const lList = await getLocalLectures();
    const aList = await getLocalAttempts();
    const mCount = await getTotalMistakesCount();

    setCourses(cList);
    setLectures(lList);
    setAttemptsCount(aList.length);
    setTotalMistakes(mCount);
  };

  useEffect(() => {
    loadLocalData();

    // Subscribe to real-time network and sync status
    const unsubscribe = subscribeToSyncStatus(status => {
      setSyncStatus(status);
    });

    return unsubscribe;
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await pullLatestFromSupabase();
    await loadLocalData();
    setRefreshing(false);
  };

  const handleManualSync = async () => {
    if (!syncStatus.isOnline) {
      Alert.alert('وضع عدم الاتصال (Offline)', 'أنت تعمل حالياً بدون اتصال بالإنترنت. سيتم إرسال كافة التعديلات تلقائياً بمجرد عودة الاتصال.');
      return;
    }
    const res = await pullLatestFromSupabase();
    await loadLocalData();
    Alert.alert('مزامنة البيانات', res.message);
  };

  const handleOpenCreateModal = () => {
    setCourseToEdit(null);
    setShowCourseModal(true);
  };

  const handleOpenEditModal = (course: Subject) => {
    setCourseToEdit(course);
    setShowCourseModal(true);
  };

  const handleSaveCourse = async (saved: Subject) => {
    await saveCourseLocalAndSync(saved);
    await loadLocalData();
  };

  const handleDeleteCourse = async (courseId: string) => {
    await deleteCourseLocalAndSync(courseId);
    await loadLocalData();
  };

  const filteredCourses = courses.filter(
    c =>
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Top Header */}
        <View style={styles.header}>
          {/* Sync & Connectivity Pill */}
          <TouchableOpacity onPress={handleManualSync} style={styles.syncPill}>
            {syncStatus.isSyncing ? (
              <RefreshCw size={14} color="#818cf8" style={{ transform: [{ rotate: '45deg' }] }} />
            ) : syncStatus.isOnline ? (
              <Wifi size={14} color="#10b981" />
            ) : (
              <WifiOff size={14} color="#f59e0b" />
            )}
            <Text style={styles.syncPillText}>
              {syncStatus.isSyncing
                ? 'جارٍ المزامنة...'
                : syncStatus.pendingCount > 0
                ? `${syncStatus.pendingCount} معلق`
                : syncStatus.isOnline
                ? 'متصل'
                : 'بدون اتصال'}
            </Text>
          </TouchableOpacity>

          {/* Logo / App Name */}
          <View style={styles.brandWrap}>
            <View style={styles.brandIcon}>
              <Zap size={16} color="#ffffff" />
            </View>
            <Text style={styles.brandTitle}>cequ AI</Text>
          </View>
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentInner}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor="#818cf8"
            />
          }
        >
          {/* Quick Metrics Bar */}
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <BookOpen size={18} color="#6366f1" />
              <Text style={styles.statValue}>{courses.length}</Text>
              <Text style={styles.statLabel}>مواد دراسية</Text>
            </View>

            <View style={styles.statCard}>
              <GraduationCap size={18} color="#0D9488" />
              <Text style={styles.statValue}>{lectures.length}</Text>
              <Text style={styles.statLabel}>محاضرة</Text>
            </View>

            <TouchableOpacity
              onPress={onOpenMistakesGlobal}
              style={[styles.statCard, totalMistakes > 0 && styles.statCardMistakes]}
            >
              <Sparkles size={18} color={totalMistakes > 0 ? '#f59e0b' : '#71717a'} />
              <Text
                style={[
                  styles.statValue,
                  totalMistakes > 0 && { color: '#fbbf24' },
                ]}
              >
                {totalMistakes}
              </Text>
              <Text style={styles.statLabel}>بنك الأخطاء</Text>
            </TouchableOpacity>

            <View style={styles.statCard}>
              <Award size={18} color="#10b981" />
              <Text style={styles.statValue}>{attemptsCount}</Text>
              <Text style={styles.statLabel}>اختبار منجز</Text>
            </View>
          </View>

          {/* Search & Actions */}
          <View style={styles.searchRow}>
            <TouchableOpacity onPress={handleOpenCreateModal} style={styles.addCourseBtn}>
              <Plus size={18} color="#ffffff" />
              <Text style={styles.addCourseText}>مادة جديدة</Text>
            </TouchableOpacity>

            <View style={styles.searchBar}>
              <TextInput
                style={styles.searchInput}
                placeholder="ابحث عن مادة..."
                placeholderTextColor="#52525b"
                value={searchQuery}
                onChangeText={setSearchQuery}
                textAlign="right"
              />
              <Search size={16} color="#71717a" />
            </View>
          </View>

          {/* Section Header */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>المواد الدراسية ({filteredCourses.length})</Text>
            <Text style={styles.sectionSubtitle}>اضغط على أي مادة لاستعراض محاضراتها</Text>
          </View>

          {/* Courses List */}
          <View style={styles.coursesList}>
            {filteredCourses.map(course => {
              const courseLectures = lectures.filter(l => l.subjectId === course.id);
              const courseQuestions = courseLectures.reduce(
                (sum, l) => sum + (l.questions?.length || 0),
                0
              );

              return (
                <TouchableOpacity
                  key={course.id}
                  onPress={() => onSelectCourse(course)}
                  onLongPress={() => handleOpenEditModal(course)}
                  style={[styles.courseCard, { borderColor: `${course.color}44` }]}
                >
                  <View style={styles.courseCardTop}>
                    <TouchableOpacity
                      onPress={() => handleOpenEditModal(course)}
                      style={styles.moreBtn}
                    >
                      <MoreVertical size={16} color="#71717a" />
                    </TouchableOpacity>

                    <View style={styles.courseHeaderRight}>
                      <View style={styles.courseTitleWrap}>
                        <Text style={styles.courseTitle}>{course.title}</Text>
                        {course.description ? (
                          <Text style={styles.courseDesc} numberOfLines={2}>
                            {course.description}
                          </Text>
                        ) : null}
                      </View>

                      <View
                        style={[
                          styles.courseIconBox,
                          { backgroundColor: `${course.color}22` },
                        ]}
                      >
                        {renderCourseIcon(course.icon, 24, course.color)}
                      </View>
                    </View>
                  </View>

                  {/* Course Card Footer */}
                  <View style={styles.courseCardBottom}>
                    <View style={styles.cardBadges}>
                      <View style={styles.badgeItem}>
                        <Text style={styles.badgeItemText}>
                          {courseLectures.length} محاضرة
                        </Text>
                      </View>
                      <View style={styles.badgeItem}>
                        <Text style={styles.badgeItemText}>
                          {courseQuestions} سؤال
                        </Text>
                      </View>
                    </View>

                    <View style={styles.enterWrap}>
                      <Text style={[styles.enterText, { color: course.color }]}>
                        فتح المادة
                      </Text>
                      <ChevronLeft size={16} color={course.color} />
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        {/* Create / Edit Course Modal */}
        <CourseModal
          visible={showCourseModal}
          onClose={() => setShowCourseModal(false)}
          courseToEdit={courseToEdit}
          onSave={handleSaveCourse}
          onDelete={handleDeleteCourse}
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
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  brandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#4f46e5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: 0.5,
  },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  syncPillText: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  contentInner: {
    padding: 16,
    paddingBottom: 40,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 12,
    alignItems: 'center',
  },
  statCardMistakes: {
    borderColor: 'rgba(245, 158, 11, 0.4)',
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
  },
  statValue: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginVertical: 4,
  },
  statLabel: {
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '500',
  },
  searchRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  addCourseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4f46e5',
    paddingHorizontal: 14,
    borderRadius: 12,
    gap: 6,
  },
  addCourseText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: '#141418',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272a',
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    color: '#ffffff',
    fontSize: 13,
    marginRight: 6,
  },
  sectionHeader: {
    marginBottom: 12,
    alignItems: 'flex-end',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  coursesList: {
    gap: 12,
  },
  courseCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  courseCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  moreBtn: {
    padding: 6,
    borderRadius: 8,
  },
  courseHeaderRight: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
  },
  courseIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  courseTitleWrap: {
    flex: 1,
    alignItems: 'flex-end',
  },
  courseTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'right',
  },
  courseDesc: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'right',
    marginTop: 3,
    lineHeight: 16,
  },
  courseCardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
    paddingTop: 12,
    marginTop: 12,
  },
  cardBadges: {
    flexDirection: 'row',
    gap: 8,
  },
  badgeItem: {
    backgroundColor: '#202025',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeItemText: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '500',
  },
  enterWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  enterText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
