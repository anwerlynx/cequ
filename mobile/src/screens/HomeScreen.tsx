import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TextInput,
  RefreshControl,
  Alert,
} from 'react-native';
import { theme } from '../theme/theme';
import { Subject, Quiz } from '../types/quiz';
import { renderCourseIcon } from '../services/iconService';
import { CequLogo } from '../components/CequLogo';
import { AuthUser } from '../services/authService';
import { ProfileModal } from '../components/ProfileModal';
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
} from 'lucide-react-native';

interface HomeScreenProps {
  currentUser: AuthUser | null;
  onSelectCourse: (course: Subject) => void;
  onOpenMistakesGlobal: () => void;
  onOpenAuth: () => void;
  onLoggedOut: () => void;
}

export function HomeScreen({
  currentUser,
  onSelectCourse,
  onOpenMistakesGlobal,
  onOpenAuth,
  onLoggedOut,
}: HomeScreenProps) {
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

  // Modals
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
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
        'أنت تعمل حالياً دون اتصال بالإنترنت. سيتم إرسال كافة التعديلات تلقائياً بمجرد عودة الاتصال.'
      );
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
          {/* Left Actions: Profile & Sync */}
          <View style={styles.headerLeft}>
            <TouchableOpacity
              onPress={() => setShowProfileModal(true)}
              style={styles.profileBtn}
              activeOpacity={0.7}
            >
              <View style={styles.avatarMini}>
                <Text style={styles.avatarInitial}>
                  {currentUser?.fullName?.charAt(0).toUpperCase() ||
                    currentUser?.email?.charAt(0).toUpperCase() ||
                    'U'}
                </Text>
              </View>
              {currentUser && <View style={styles.onlineDot} />}
            </TouchableOpacity>

            {/* Sync & Connectivity Pill */}
            <TouchableOpacity
              onPress={handleManualSync}
              style={styles.syncPill}
              activeOpacity={0.7}
            >
              {syncStatus.isSyncing ? (
                <RefreshCw size={12} color={theme.colors.primary} />
              ) : syncStatus.isOnline ? (
                <Wifi size={12} color={theme.colors.success} />
              ) : (
                <WifiOff size={12} color={theme.colors.warning} />
              )}
              <Text style={styles.syncPillText}>
                {syncStatus.isSyncing
                  ? 'مزامنة...'
                  : syncStatus.pendingCount > 0
                  ? `${syncStatus.pendingCount}`
                  : syncStatus.isOnline
                  ? 'متصل'
                  : 'أوفلاين'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Right Brand: cequ AI Logo */}
          <View style={styles.brandWrap}>
            <View style={styles.brandIcon}>
              <CequLogo size={20} color="#00bcff" />
            </View>
            <View style={styles.brandTextRow}>
              <Text style={styles.brandTitle}>cequ</Text>
              <View style={styles.aiBadge}>
                <Text style={styles.aiBadgeText}>AI</Text>
              </View>
            </View>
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
          {/* Quick Metrics Bar */}
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <BookOpen size={16} color="#818cf8" />
              <Text style={styles.statValue}>{courses.length}</Text>
              <Text style={styles.statLabel}>مواد دراسية</Text>
            </View>

            <View style={styles.statCard}>
              <GraduationCap size={16} color="#2dd4bf" />
              <Text style={styles.statValue}>{lectures.length}</Text>
              <Text style={styles.statLabel}>محاضرة</Text>
            </View>

            <TouchableOpacity
              onPress={onOpenMistakesGlobal}
              style={[styles.statCard, totalMistakes > 0 && styles.statCardMistakes]}
              activeOpacity={0.7}
            >
              <Sparkles size={16} color={totalMistakes > 0 ? theme.colors.warning : theme.colors.textSubtle} />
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
              <Award size={16} color={theme.colors.success} />
              <Text style={styles.statValue}>{attemptsCount}</Text>
              <Text style={styles.statLabel}>اختبار منجز</Text>
            </View>
          </View>

          {/* Search & Actions Bar */}
          <View style={styles.searchRow}>
            <TouchableOpacity
              onPress={handleOpenCreateModal}
              style={styles.addCourseBtn}
              activeOpacity={0.8}
            >
              <Plus size={16} color="#ffffff" />
              <Text style={styles.addCourseText}>مادة جديدة</Text>
            </TouchableOpacity>

            <View style={styles.searchBar}>
              <TextInput
                style={styles.searchInput}
                placeholder="ابحث عن مادة..."
                placeholderTextColor={theme.colors.textDisabled}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              <Search size={15} color={theme.colors.textSubtle} />
            </View>
          </View>

          {/* Section Header */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>المواد الدراسية ({filteredCourses.length})</Text>
            <Text style={styles.sectionSubtitle}>اضغط على أي مادة للاطلاع على المحاضرات</Text>
          </View>

          {/* Courses List */}
          {filteredCourses.length === 0 ? (
            <View style={styles.emptyCard}>
              <BookOpen size={36} color={theme.colors.textDisabled} />
              <Text style={styles.emptyTitle}>لا توجد مواد دراسية بعد</Text>
              <Text style={styles.emptySubtitle}>
                أنشئ مادتك الأولى أو استورد اختباراً ذكياً للبدء فوراً.
              </Text>
              <TouchableOpacity
                onPress={handleOpenCreateModal}
                style={styles.emptyActionBtn}
                activeOpacity={0.8}
              >
                <Plus size={15} color="#ffffff" />
                <Text style={styles.emptyActionText}>إنشاء مادة الآن</Text>
              </TouchableOpacity>
            </View>
          ) : (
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
                    style={styles.courseCard}
                    activeOpacity={0.7}
                  >
                    <View style={styles.courseCardTop}>
                      <TouchableOpacity
                        onPress={() => handleOpenEditModal(course)}
                        style={styles.moreBtn}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <MoreVertical size={16} color={theme.colors.textSubtle} />
                      </TouchableOpacity>

                      <View style={styles.courseHeaderRight}>
                        <View style={styles.courseTitleWrap}>
                          <Text style={styles.courseTitle}>
                            {course.title}
                          </Text>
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
                          {renderCourseIcon(course.icon, 20, course.color)}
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
                        <ChevronLeft size={14} color={course.color} />
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </ScrollView>

        {/* Create / Edit Course Modal */}
        <CourseModal
          visible={showCourseModal}
          onClose={() => setShowCourseModal(false)}
          courseToEdit={courseToEdit}
          onSave={handleSaveCourse}
          onDelete={handleDeleteCourse}
        />

        {/* User Profile Modal */}
        <ProfileModal
          visible={showProfileModal}
          onClose={() => setShowProfileModal(false)}
          currentUser={currentUser}
          onLoggedOut={onLoggedOut}
          onOpenAuth={onOpenAuth}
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
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  profileBtn: {
    position: 'relative',
  },
  avatarMini: {
    width: 32,
    height: 32,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  onlineDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: theme.colors.success,
    borderWidth: 1.5,
    borderColor: theme.colors.canvas,
  },
  brandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandIcon: {
    width: 32,
    height: 32,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  brandTitle: {
    fontSize: theme.fontSize.md,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    letterSpacing: -0.3,
  },
  aiBadge: {
    backgroundColor: 'rgba(0, 188, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(0, 188, 255, 0.28)',
    borderRadius: theme.radii.xs,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  aiBadgeText: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.xxs,
    fontWeight: '800',
  },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: theme.radii.full,
    gap: 5,
  },
  syncPillText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  contentInner: {
    paddingHorizontal: theme.spacing.screenPx,
    paddingTop: theme.spacing.screenPt,
    paddingBottom: theme.spacing.screenPb,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 14,
  },
  statCard: {
    flex: 1,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 10,
    alignItems: 'center',
  },
  statCardMistakes: {
    borderColor: theme.colors.warningBorder,
    backgroundColor: theme.colors.warningBg,
  },
  statValue: {
    fontSize: theme.fontSize.md,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    marginVertical: 2,
  },
  statLabel: {
    fontSize: theme.fontSize.xxs,
    color: theme.colors.textMuted,
    fontWeight: '500',
  },
  searchRow: {
    flexDirection: 'row',
    gap: theme.spacing.cardGap,
    marginBottom: 16,
  },
  addCourseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 14,
    height: theme.spacing.btnHeight,
    borderRadius: theme.radii.lg,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(0, 188, 255, 0.3)',
  },
  addCourseText: {
    color: '#ffffff',
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row-reverse',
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
  },
  sectionHeader: {
    marginBottom: 10,
    alignItems: 'flex-end',
  },
  sectionTitle: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  sectionSubtitle: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSubtle,
    marginTop: 2,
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
  },
  courseCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  moreBtn: {
    padding: 6,
    borderRadius: theme.radii.sm,
  },
  courseHeaderRight: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
  },
  courseIconBox: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  courseTitleWrap: {
    flex: 1,
    alignItems: 'flex-end',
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
    marginTop: 3,
    lineHeight: 16,
    textAlign: 'auto',
  },
  courseCardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: 10,
    marginTop: 12,
  },
  cardBadges: {
    flexDirection: 'row',
    gap: 6,
  },
  badgeItem: {
    backgroundColor: theme.colors.badgeBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radii.xs,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
  },
  badgeItemText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.badgeText,
    fontWeight: '500',
  },
  enterWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  enterText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderStyle: 'dashed',
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
  },
  emptyTitle: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginTop: 4,
  },
  emptySubtitle: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSubtle,
    textAlign: 'center',
    maxWidth: 260,
    lineHeight: 18,
  },
  emptyActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
    height: 38,
    paddingHorizontal: 16,
    borderRadius: theme.radii.lg,
    gap: 6,
    marginTop: 8,
  },
  emptyActionText: {
    color: '#ffffff',
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
  },
});
