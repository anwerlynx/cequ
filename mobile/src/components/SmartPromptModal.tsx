import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { theme } from '../theme/theme';
import { useLanguage } from '../theme/localization';
import { PromptConfig, Difficulty, Language, Quiz, Subject } from '../types/quiz';
import { generateSmartPrompt, parseSmartQuizJSON } from '../services/smartPrompt';
import {
  generateQuizWithFallback,
  getSavedGeminiKey,
  saveGeminiKey,
} from '../services/geminiService';
import { saveLectureLocalAndSync } from '../services/storage';
import {
  Copy,
  Check,
  FileJson,
  Sparkles,
  Sliders,
  X,
  ClipboardPaste,
  FileText,
  UploadCloud,
} from 'lucide-react-native';

interface SmartPromptModalProps {
  visible: boolean;
  onClose: () => void;
  courseId?: string;
  courseTitle?: string;
  defaultSubject?: Subject;
  onLectureCreated: (newLecture: Quiz) => void;
}

export function SmartPromptModal({
  visible,
  onClose,
  courseId,
  courseTitle,
  defaultSubject,
  onLectureCreated,
}: SmartPromptModalProps) {
  const activeCourseId = defaultSubject?.id || courseId || '';
  const activeCourseTitle = defaultSubject?.title || courseTitle || 'المادة الدراسية';

  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'prompt' | 'paste' | 'ai'>('prompt');

  // Prompt configuration
  const [numQuestions, setNumQuestions] = useState<5 | 10 | 15 | 20>(5);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [language, setLanguage] = useState<Language>('ar');
  const [copied, setCopied] = useState(false);
  const [pickedFile, setPickedFile] = useState<{ name: string; size?: number } | null>(null);

  // Manual Paste
  const [jsonInput, setJsonInput] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);

  // AI Direct Generation
  const [geminiKey, setGeminiKey] = useState('');
  const [lectureText, setLectureText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiStatusMessage, setAiStatusMessage] = useState('');

  const handlePickDocument = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'text/plain', 'text/markdown'],
        copyToCacheDirectory: true,
      });
      if (!res.canceled && res.assets && res.assets.length > 0) {
        const file = res.assets[0];
        setPickedFile({ name: file.name, size: file.size });
        setLectureText(prev =>
          prev ? `${prev}\n\n[ملف مرفق: ${file.name}]` : `[ملف مرفق: ${file.name}]`
        );
      }
    } catch {
      Alert.alert(t('خطأ', 'Error'), t('تعذر اختيار الملف', 'Failed to pick file'));
    }
  };

  useEffect(() => {
    if (visible) {
      getSavedGeminiKey().then(k => setGeminiKey(k));
      setCopied(false);
      setPasteError(null);
    }
  }, [visible]);

  const config: PromptConfig = {
    numQuestions,
    difficulty,
    language,
    includeExplanations: true,
  };

  const promptText = generateSmartPrompt(config, activeCourseTitle);

  const handleCopyPrompt = async () => {
    await Clipboard.setStringAsync(promptText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePasteFromClipboard = async () => {
    const text = await Clipboard.getStringAsync();
    if (text) {
      setJsonInput(text);
      setPasteError(null);
    }
  };

  const handleImportJSON = async () => {
    setPasteError(null);
    const parsed = parseSmartQuizJSON(jsonInput);
    if (!parsed.success || !parsed.data) {
      setPasteError(parsed.error || 'صيغة JSON غير صحيحة');
      return;
    }

    const newQuiz: Quiz = {
      id: `quiz-${Date.now()}`,
      subjectId: activeCourseId,
      title: parsed.data.title,
      lecture_summary: parsed.data.lecture_summary,
      tldr_points: [],
      questions: parsed.data.questions,
      flashcards: parsed.data.flashcards || [],
      attachments: pickedFile
        ? [
            {
              id: `att-${Date.now()}`,
              name: pickedFile.name,
              url: '',
              size: pickedFile.size || 0,
              type: pickedFile.name.endsWith('.pdf') ? 'pdf' : 'doc',
              createdAt: new Date().toISOString(),
            },
          ]
        : [],
      difficulty,
      language,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await saveLectureLocalAndSync(newQuiz);
    setJsonInput('');
    setPickedFile(null);
    onLectureCreated(newQuiz);
    onClose();
    Alert.alert(t('تم بنجاح', 'Success'), t(`تمت إضافة المحاضرة "${newQuiz.title}" مع ${newQuiz.questions.length} سؤالاً`, `Added lecture "${newQuiz.title}" with ${newQuiz.questions.length} questions`));
  };

  const handleGenerateAI = async () => {
    if (!geminiKey.trim()) {
      Alert.alert(t('تنبيه', 'Notice'), t('يرجى إدخال مفتاح Gemini API للمتابعة', 'Please enter your Gemini API key'));
      return;
    }
    if (!lectureText.trim()) {
      Alert.alert(t('تنبيه', 'Notice'), t('يرجى كتابة نص المحاضرة أو الموضوع المراد تلخيصه', 'Please enter lecture notes or text'));
      return;
    }

    await saveGeminiKey(geminiKey);
    setIsGenerating(true);
    setAiStatusMessage(t('جارٍ بدء الاتصال بنماذج الذكاء الاصطناعي...', 'Connecting to Gemini models...'));

    try {
      const result = await generateQuizWithFallback(
        geminiKey,
        lectureText,
        config,
        activeCourseTitle,
        msg => setAiStatusMessage(msg)
      );

      if (result.success && result.data) {
        const newQuiz: Quiz = {
          id: `quiz-${Date.now()}`,
          subjectId: activeCourseId,
          title: result.data.title,
          lecture_summary: result.data.lecture_summary,
          tldr_points: [],
          questions: result.data.questions,
          flashcards: result.data.flashcards || [],
          attachments: pickedFile
            ? [
                {
                  id: `att-${Date.now()}`,
                  name: pickedFile.name,
                  url: '',
                  size: pickedFile.size || 0,
                  type: pickedFile.name.endsWith('.pdf') ? 'pdf' : 'doc',
                  createdAt: new Date().toISOString(),
                },
              ]
            : [],
          difficulty,
          language,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };

        await saveLectureLocalAndSync(newQuiz);
        setLectureText('');
        setPickedFile(null);
        onLectureCreated(newQuiz);
        onClose();
        Alert.alert(
          t('تم التوليد بنجاح', 'Generated Successfully'),
          t(`تم بنجاح باستخدام نموذج ${result.modelUsed} (${newQuiz.questions.length} سؤالاً)`, `Success using ${result.modelUsed} (${newQuiz.questions.length} questions)`)
        );
      } else {
        Alert.alert('فشل التوليد', result.error || 'تعذر توليد الاختبار');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      Alert.alert('خطأ', msg);
    } finally {
      setIsGenerating(false);
      setAiStatusMessage('');
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <X size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
            <View style={styles.headerTextWrap}>
              <Text style={styles.title}>إضافة محاضرة / اختبار جديد</Text>
              <Text style={styles.subtitle}>{activeCourseTitle}</Text>
            </View>
          </View>

          {/* Segmented Control Tabs */}
          <View style={styles.tabsContainer}>
            <TouchableOpacity
              onPress={() => setActiveTab('prompt')}
              style={[styles.tabItem, activeTab === 'prompt' && styles.tabItemActive]}
              activeOpacity={0.8}
            >
              <Sliders size={13} color={activeTab === 'prompt' ? '#ffffff' : theme.colors.textMuted} />
              <Text style={[styles.tabLabel, activeTab === 'prompt' && styles.tabLabelActive]}>
                برومبت ذكي
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveTab('paste')}
              style={[styles.tabItem, activeTab === 'paste' && styles.tabItemActive]}
              activeOpacity={0.8}
            >
              <FileJson size={13} color={activeTab === 'paste' ? '#ffffff' : theme.colors.textMuted} />
              <Text style={[styles.tabLabel, activeTab === 'paste' && styles.tabLabelActive]}>
                لصق JSON
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveTab('ai')}
              style={[styles.tabItem, activeTab === 'ai' && styles.tabItemActive]}
              activeOpacity={0.8}
            >
              <Sparkles size={13} color={activeTab === 'ai' ? '#ffffff' : theme.colors.textMuted} />
              <Text style={[styles.tabLabel, activeTab === 'ai' && styles.tabLabelActive]}>
                توليد بالذكاء
              </Text>
            </TouchableOpacity>
          </View>

          {/* Content Area */}
          <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false}>
            {/* 1. PROMPT TAB */}
            {activeTab === 'prompt' && (
              <View style={styles.tabContent}>
                <Text style={styles.sectionTitle}>تخصيص برومبت التوليد الذكي:</Text>

                {/* Number of questions */}
                <Text style={styles.label}>عدد الأسئلة المطلوب:</Text>
                <View style={styles.optionsRow}>
                  {([5, 10, 15, 20] as const).map(n => (
                    <TouchableOpacity
                      key={n}
                      onPress={() => setNumQuestions(n)}
                      style={[styles.pillBtn, numQuestions === n && styles.pillBtnActive]}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.pillText, numQuestions === n && styles.pillTextActive]}>
                        {n} أسئلة
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Difficulty */}
                <Text style={styles.label}>مستوى الصعوبة:</Text>
                <View style={styles.optionsRow}>
                  {(['easy', 'medium', 'hard'] as const).map(d => (
                    <TouchableOpacity
                      key={d}
                      onPress={() => setDifficulty(d)}
                      style={[styles.pillBtn, difficulty === d && styles.pillBtnActive]}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.pillText, difficulty === d && styles.pillTextActive]}>
                        {d === 'easy' ? 'سهل' : d === 'medium' ? 'متوسط' : 'صعب'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Language */}
                <Text style={styles.label}>لغة الاختبار والملخص:</Text>
                <View style={styles.optionsRow}>
                  {(['ar', 'en'] as const).map(l => (
                    <TouchableOpacity
                      key={l}
                      onPress={() => setLanguage(l)}
                      style={[styles.pillBtn, language === l && styles.pillBtnActive]}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.pillText, language === l && styles.pillTextActive]}>
                        {l === 'ar' ? 'العربية' : 'English'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* PDF & Document Picker Dropzone */}
                <TouchableOpacity
                  onPress={handlePickDocument}
                  style={styles.filePickerBox}
                  activeOpacity={0.75}
                >
                  <FileText size={18} color={theme.colors.primary} />
                  <View style={styles.filePickerTextWrap}>
                    <Text style={styles.filePickerTitle} numberOfLines={1}>
                      {pickedFile ? pickedFile.name : t('إرفاق ملف PDF أو نص (.pdf, .txt, .md)', 'Attach PDF or text file (.pdf, .txt, .md)')}
                    </Text>
                    <Text style={styles.filePickerSub}>
                      {pickedFile
                        ? `${Math.round((pickedFile.size || 0) / 1024)} KB • ${t('اضغط لتغيير الملف', 'Tap to change file')}`
                        : t('استخرج محتوى المحاضرة بسهولة', 'Extract lecture content easily')}
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* Prompt Preview */}
                <View style={styles.previewBox}>
                  <Text style={styles.previewText} numberOfLines={7}>
                    {promptText}
                  </Text>
                </View>

                {/* Copy Action */}
                <TouchableOpacity
                  onPress={handleCopyPrompt}
                  style={[styles.actionBtn, copied && styles.actionBtnSuccess]}
                  activeOpacity={0.85}
                >
                  {copied ? <Check size={16} color="#ffffff" /> : <Copy size={16} color="#ffffff" />}
                  <Text style={styles.actionBtnText}>
                    {copied ? 'تم نسخ البرومبت بنجاح!' : 'نسخ البرومبت واستخدامه في ChatGPT / Claude'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* 2. PASTE JSON TAB */}
            {activeTab === 'paste' && (
              <View style={styles.tabContent}>
                <View style={styles.rowBetween}>
                  <TouchableOpacity
                    onPress={handlePasteFromClipboard}
                    style={styles.inlinePasteBtn}
                    activeOpacity={0.8}
                  >
                    <ClipboardPaste size={13} color={theme.colors.primary} />
                    <Text style={styles.inlinePasteText}>لصق من الحافظة</Text>
                  </TouchableOpacity>
                  <Text style={styles.sectionTitle}>الصق نص JSON المولد هنا:</Text>
                </View>

                <TextInput
                  style={styles.jsonTextArea}
                  multiline
                  placeholder="الصق كود الـ JSON هنا (يبدأ بـ { وينتهي بـ })..."
                  placeholderTextColor={theme.colors.textDisabled}
                  value={jsonInput}
                  onChangeText={setJsonInput}
                />

                {pasteError && (
                  <View style={styles.errorAlert}>
                    <Text style={styles.errorAlertText}>{pasteError}</Text>
                  </View>
                )}

                <TouchableOpacity
                  onPress={handleImportJSON}
                  disabled={!jsonInput.trim()}
                  style={[styles.actionBtn, !jsonInput.trim() && styles.btnDisabled]}
                  activeOpacity={0.85}
                >
                  <Check size={16} color="#ffffff" />
                  <Text style={styles.actionBtnText}>استيراد وإنشاء المحاضرة والاختبار</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* 3. AI DIRECT TAB */}
            {activeTab === 'ai' && (
              <View style={styles.tabContent}>
                <Text style={styles.sectionTitle}>توليد مباشر وفوري عبر Gemini API:</Text>

                <Text style={styles.label}>مفتاح Gemini API Key:</Text>
                <TextInput
                  style={styles.inputField}
                  placeholder="AIzaSy..."
                  placeholderTextColor={theme.colors.textDisabled}
                  secureTextEntry
                  value={geminiKey}
                  onChangeText={setGeminiKey}
                />

                <Text style={styles.label}>{t('نص المحاضرة أو إرفاق ملف:', 'Lecture Text or Attach File:')}</Text>

                {/* PDF & Document Picker Dropzone */}
                <TouchableOpacity
                  onPress={handlePickDocument}
                  style={styles.filePickerBox}
                  activeOpacity={0.75}
                >
                  <FileText size={18} color={theme.colors.primary} />
                  <View style={styles.filePickerTextWrap}>
                    <Text style={styles.filePickerTitle} numberOfLines={1}>
                      {pickedFile ? pickedFile.name : t('إرفاق ملف PDF أو نص (.pdf, .txt, .md)', 'Attach PDF or text file (.pdf, .txt, .md)')}
                    </Text>
                    <Text style={styles.filePickerSub}>
                      {pickedFile
                        ? `${Math.round((pickedFile.size || 0) / 1024)} KB • ${t('اضغط لتغيير الملف', 'Tap to change file')}`
                        : t('استخرج محتوى المحاضرة بسهولة', 'Extract lecture content easily')}
                    </Text>
                  </View>
                </TouchableOpacity>

                <TextInput
                  style={styles.topicTextArea}
                  multiline
                  placeholder={t('الصق محتوى السلايدات أو نص المحاضرة هنا...', 'Paste slides or lecture content here...')}
                  placeholderTextColor={theme.colors.textDisabled}
                  value={lectureText}
                  onChangeText={setLectureText}
                />

                {isGenerating && (
                  <View style={styles.generatingBox}>
                    <ActivityIndicator size="small" color={theme.colors.primary} />
                    <Text style={styles.generatingText}>{aiStatusMessage}</Text>
                  </View>
                )}

                <TouchableOpacity
                  onPress={handleGenerateAI}
                  disabled={isGenerating}
                  style={[styles.actionBtn, isGenerating && styles.btnDisabled]}
                  activeOpacity={0.85}
                >
                  <Sparkles size={16} color="#ffffff" />
                  <Text style={styles.actionBtnText}>
                    {isGenerating ? 'جارٍ التوليد الذكي...' : 'توليد المحاضرة والاختبار الآن'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    padding: theme.spacing.screenPx,
  },
  sheetContainer: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xxl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    maxHeight: '90%',
    maxWidth: 440,
    width: '100%',
    alignSelf: 'center',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.cardPadding,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.cardElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  headerTextWrap: {
    alignItems: 'flex-end',
  },
  title: {
    fontSize: theme.fontSize.base,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  subtitle: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSubtle,
    marginTop: 2,
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: theme.colors.cardElevated,
    padding: 3,
    marginHorizontal: theme.spacing.cardPadding,
    marginTop: 12,
    marginBottom: 8,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 4,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: theme.radii.md,
  },
  tabItemActive: {
    backgroundColor: theme.colors.border,
  },
  tabLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: theme.colors.textPrimary,
  },
  scrollArea: {
    paddingHorizontal: theme.spacing.cardPadding,
    paddingBottom: 20,
  },
  tabContent: {
    paddingVertical: 10,
  },
  sectionTitle: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    textAlign: 'auto',
    marginBottom: 10,
  },
  label: {
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
    color: theme.colors.textMuted,
    textAlign: 'auto',
    marginBottom: 6,
    marginTop: 6,
  },
  optionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  filePickerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderStyle: 'dashed',
    padding: 12,
    marginVertical: 8,
  },
  filePickerTextWrap: {
    flex: 1,
  },
  filePickerTitle: {
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  filePickerSub: {
    fontSize: 10,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  pillBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  pillBtnActive: {
    backgroundColor: theme.colors.border,
    borderColor: theme.colors.primary,
  },
  pillText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    fontWeight: '600',
  },
  pillTextActive: {
    color: theme.colors.primary,
  },
  previewBox: {
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 10,
    marginVertical: 10,
  },
  previewText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    lineHeight: 18,
    textAlign: 'auto',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    height: theme.spacing.btnHeight,
    borderRadius: theme.radii.lg,
    gap: 8,
    marginTop: 10,
    borderWidth: 1,
    borderColor: 'rgba(0, 188, 255, 0.3)',
  },
  actionBtnSuccess: {
    backgroundColor: theme.colors.success,
    borderColor: theme.colors.successBorder,
  },
  actionBtnText: {
    color: '#ffffff',
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
  },
  btnDisabled: {
    opacity: 0.5,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  inlinePasteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.cardElevated,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radii.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 4,
  },
  inlinePasteText: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
  },
  jsonTextArea: {
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 12,
    height: 160,
    color: theme.colors.textPrimary,
    fontSize: theme.fontSize.xs,
    textAlignVertical: 'top',
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  errorAlert: {
    backgroundColor: theme.colors.errorBg,
    borderWidth: 1,
    borderColor: theme.colors.errorBorder,
    borderRadius: theme.radii.md,
    padding: 8,
    marginTop: 8,
  },
  errorAlertText: {
    color: '#fda4af',
    fontSize: theme.fontSize.xs,
    textAlign: 'auto',
  },
  inputField: {
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 12,
    height: theme.spacing.inputHeight,
    color: theme.colors.textPrimary,
    fontSize: theme.fontSize.sm,
    marginBottom: 6,
    textAlign: 'auto',
    writingDirection: 'rtl',
  },
  topicTextArea: {
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 12,
    height: 100,
    color: theme.colors.textPrimary,
    fontSize: theme.fontSize.sm,
    textAlignVertical: 'top',
    textAlign: 'auto',
    writingDirection: 'rtl',
  },
  generatingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.cardElevated,
    padding: 10,
    borderRadius: theme.radii.md,
    gap: 8,
    marginTop: 10,
  },
  generatingText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.primary,
    fontWeight: '600',
  },
});
