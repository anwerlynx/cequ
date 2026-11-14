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
import { colors } from '../theme/colors';
import { PromptConfig, Difficulty, Language, Quiz } from '../types/quiz';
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
} from 'lucide-react-native';

interface SmartPromptModalProps {
  visible: boolean;
  onClose: () => void;
  courseId: string;
  courseTitle: string;
  onLectureCreated: (newLecture: Quiz) => void;
}

export function SmartPromptModal({
  visible,
  onClose,
  courseId,
  courseTitle,
  onLectureCreated,
}: SmartPromptModalProps) {
  const [activeTab, setActiveTab] = useState<'prompt' | 'paste' | 'ai'>('prompt');

  // Prompt configuration
  const [numQuestions, setNumQuestions] = useState<5 | 10 | 15 | 20>(5);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [language, setLanguage] = useState<Language>('ar');
  const [copied, setCopied] = useState(false);

  // Manual Paste
  const [jsonInput, setJsonInput] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);

  // AI Direct Generation
  const [geminiKey, setGeminiKey] = useState('');
  const [lectureText, setLectureText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiStatusMessage, setAiStatusMessage] = useState('');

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

  const promptText = generateSmartPrompt(config, courseTitle);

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
      subjectId: courseId,
      title: parsed.data.title,
      lecture_summary: parsed.data.lecture_summary,
      tldr_points: [],
      questions: parsed.data.questions,
      difficulty,
      language,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await saveLectureLocalAndSync(newQuiz);
    setJsonInput('');
    onLectureCreated(newQuiz);
    onClose();
    Alert.alert('تم بنجاح', `تمت إضافة المحاضرة "${newQuiz.title}" مع ${newQuiz.questions.length} سؤالاً`);
  };

  const handleGenerateAI = async () => {
    if (!geminiKey.trim()) {
      Alert.alert('تنبيه', 'يرجى إدخال مفتاح Gemini API للمتابعة');
      return;
    }
    if (!lectureText.trim()) {
      Alert.alert('تنبيه', 'يرجى كتابة نص المحاضرة أو الموضوع المراد تلخيصه');
      return;
    }

    await saveGeminiKey(geminiKey);
    setIsGenerating(true);
    setAiStatusMessage('جارٍ بدء الاتصال بنماذج الذكاء الاصطناعي...');

    try {
      const result = await generateQuizWithFallback(
        geminiKey,
        lectureText,
        config,
        courseTitle,
        msg => setAiStatusMessage(msg)
      );

      if (result.success && result.data) {
        const newQuiz: Quiz = {
          id: `quiz-${Date.now()}`,
          subjectId: courseId,
          title: result.data.title,
          lecture_summary: result.data.lecture_summary,
          tldr_points: [],
          questions: result.data.questions,
          difficulty,
          language,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };

        await saveLectureLocalAndSync(newQuiz);
        setLectureText('');
        onLectureCreated(newQuiz);
        onClose();
        Alert.alert(
          'تم التوليد بنجاح',
          `تم بنجاح باستخدام نموذج ${result.modelUsed} (${newQuiz.questions.length} سؤالاً)`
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
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
            <View style={styles.headerTextWrap}>
              <Text style={styles.title}>إضافة محاضرة / اختبار جديد</Text>
              <Text style={styles.subtitle}>{courseTitle}</Text>
            </View>
          </View>

          {/* Segmented Control Tabs */}
          <View style={styles.tabsContainer}>
            <TouchableOpacity
              onPress={() => setActiveTab('prompt')}
              style={[styles.tabBtn, activeTab === 'prompt' && styles.tabBtnActive]}
            >
              <Sliders size={16} color={activeTab === 'prompt' ? '#ffffff' : colors.textMuted} />
              <Text style={[styles.tabText, activeTab === 'prompt' && styles.tabTextActive]}>
                البرومبت الذكي
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveTab('paste')}
              style={[styles.tabBtn, activeTab === 'paste' && styles.tabBtnActive]}
            >
              <FileJson size={16} color={activeTab === 'paste' ? '#ffffff' : colors.textMuted} />
              <Text style={[styles.tabText, activeTab === 'paste' && styles.tabTextActive]}>
                لصق JSON يدوي
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveTab('ai')}
              style={[styles.tabBtn, activeTab === 'ai' && styles.tabBtnActive]}
            >
              <Sparkles size={16} color={activeTab === 'ai' ? '#ffffff' : colors.textMuted} />
              <Text style={[styles.tabText, activeTab === 'ai' && styles.tabTextActive]}>
                توليد فوري AI
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.contentScroll} contentContainerStyle={styles.scrollInner}>
            {/* TAB 1: SMART PROMPT */}
            {activeTab === 'prompt' && (
              <View>
                <Text style={styles.sectionTitle}>1. إعدادات الاختبار</Text>
                
                {/* Number of Questions */}
                <Text style={styles.label}>عدد الأسئلة:</Text>
                <View style={styles.optionsRow}>
                  {([5, 10, 15, 20] as const).map(n => (
                    <TouchableOpacity
                      key={n}
                      onPress={() => setNumQuestions(n)}
                      style={[styles.pillBtn, numQuestions === n && styles.pillBtnActive]}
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
                    >
                      <Text style={[styles.pillText, difficulty === d && styles.pillTextActive]}>
                        {d === 'easy' ? 'سهل' : d === 'medium' ? 'متوسط' : 'صعب'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Language */}
                <Text style={styles.label}>اللغة:</Text>
                <View style={styles.optionsRow}>
                  {(['ar', 'en'] as const).map(l => (
                    <TouchableOpacity
                      key={l}
                      onPress={() => setLanguage(l)}
                      style={[styles.pillBtn, language === l && styles.pillBtnActive]}
                    >
                      <Text style={[styles.pillText, language === l && styles.pillTextActive]}>
                        {l === 'ar' ? 'العربية' : 'English'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Prompt Preview */}
                <View style={styles.previewBox}>
                  <Text style={styles.previewText} numberOfLines={8}>
                    {promptText}
                  </Text>
                </View>

                {/* Copy Button */}
                <TouchableOpacity
                  onPress={handleCopyPrompt}
                  style={[styles.actionBtn, copied && styles.actionBtnSuccess]}
                >
                  {copied ? <Check size={18} color="#ffffff" /> : <Copy size={18} color="#ffffff" />}
                  <Text style={styles.actionBtnText}>
                    {copied ? 'تم نسخ البرومبت بنجاح!' : 'نسخ البرومبت واستخدامه في ChatGPT / Gemini'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* TAB 2: MANUAL JSON PASTE */}
            {activeTab === 'paste' && (
              <View>
                <View style={styles.rowBetween}>
                  <Text style={styles.sectionTitle}>ألصق الـ JSON المستخرج من النموذج</Text>
                  <TouchableOpacity
                    onPress={handlePasteFromClipboard}
                    style={styles.inlinePasteBtn}
                  >
                    <ClipboardPaste size={14} color="#818cf8" />
                    <Text style={styles.inlinePasteText}>لصق من الحافظة</Text>
                  </TouchableOpacity>
                </View>

                <TextInput
                  style={styles.jsonTextArea}
                  multiline
                  placeholder="```json&#10;{&#10;  &quot;quiz_title&quot;: &quot;...&quot;,&#10;  &quot;lecture_summary&quot;: &quot;...&quot;,&#10;  &quot;questions&quot;: [...]&#10;}&#10;```"
                  placeholderTextColor="#52525b"
                  value={jsonInput}
                  onChangeText={setJsonInput}
                  textAlignVertical="top"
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
                >
                  <FileJson size={18} color="#ffffff" />
                  <Text style={styles.actionBtnText}>استيراد وحفظ المحاضرة والاختبار</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* TAB 3: DIRECT AI GENERATION */}
            {activeTab === 'ai' && (
              <View>
                <Text style={styles.label}>مفتاح Google Gemini API:</Text>
                <TextInput
                  style={styles.inputField}
                  secureTextEntry
                  placeholder="AIzaSy..."
                  placeholderTextColor="#52525b"
                  value={geminiKey}
                  onChangeText={setGeminiKey}
                />

                <Text style={styles.label}>نص أو موضوع المحاضرة:</Text>
                <TextInput
                  style={styles.topicTextArea}
                  multiline
                  placeholder="اكتب هنا محتوى المحاضرة، المفاهيم الأساسية، أو الصق ملاحظاتك..."
                  placeholderTextColor="#52525b"
                  value={lectureText}
                  onChangeText={setLectureText}
                  textAlignVertical="top"
                />

                {isGenerating && (
                  <View style={styles.generatingBox}>
                    <ActivityIndicator size="small" color="#818cf8" />
                    <Text style={styles.generatingText}>{aiStatusMessage}</Text>
                  </View>
                )}

                <TouchableOpacity
                  onPress={handleGenerateAI}
                  disabled={isGenerating || !lectureText.trim() || !geminiKey.trim()}
                  style={[
                    styles.actionBtn,
                    (isGenerating || !lectureText.trim() || !geminiKey.trim()) && styles.btnDisabled,
                  ]}
                >
                  <Sparkles size={18} color="#ffffff" />
                  <Text style={styles.actionBtnText}>
                    {isGenerating ? 'جارٍ التوليد التلقائي...' : 'توليد الاختبار والملخص بالذكاء الاصطناعي'}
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
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
    maxHeight: '90%',
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#27272a',
  },
  headerTextWrap: {
    alignItems: 'flex-end',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  subtitle: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  tabsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#121215',
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    gap: 6,
  },
  tabBtnActive: {
    backgroundColor: '#4f46e5',
    borderColor: '#6366f1',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
  tabTextActive: {
    color: '#ffffff',
  },
  contentScroll: {
    paddingHorizontal: 16,
  },
  scrollInner: {
    paddingVertical: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'right',
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
    textAlign: 'right',
    marginBottom: 6,
    marginTop: 8,
  },
  optionsRow: {
    flexDirection: 'row-reverse',
    gap: 8,
    marginBottom: 10,
    flexWrap: 'wrap',
  },
  pillBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#27272a',
    borderWidth: 1,
    borderColor: '#3f3f46',
  },
  pillBtnActive: {
    backgroundColor: '#4f46e5',
    borderColor: '#6366f1',
  },
  pillText: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: '600',
  },
  pillTextActive: {
    color: '#ffffff',
  },
  previewBox: {
    backgroundColor: '#121215',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 12,
    marginVertical: 12,
  },
  previewText: {
    fontSize: 12,
    color: '#a1a1aa',
    lineHeight: 18,
    textAlign: 'right',
    fontFamily: 'monospace',
  },
  actionBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4f46e5',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    marginTop: 14,
  },
  actionBtnSuccess: {
    backgroundColor: '#10b981',
  },
  actionBtnText: {
    color: '#ffffff',
    fontSize: 14,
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
    backgroundColor: '#27272a',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  inlinePasteText: {
    color: '#818cf8',
    fontSize: 11,
    fontWeight: '600',
  },
  jsonTextArea: {
    backgroundColor: '#121215',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 12,
    height: 180,
    color: '#fafafa',
    fontFamily: 'monospace',
    fontSize: 12,
  },
  errorAlert: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
  },
  errorAlertText: {
    color: '#f87171',
    fontSize: 12,
    textAlign: 'right',
  },
  inputField: {
    backgroundColor: '#121215',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#27272a',
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#ffffff',
    fontSize: 13,
    marginBottom: 8,
  },
  topicTextArea: {
    backgroundColor: '#121215',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 12,
    height: 120,
    color: '#fafafa',
    fontSize: 13,
    textAlign: 'right',
  },
  generatingBox: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#202024',
    padding: 12,
    borderRadius: 10,
    gap: 8,
    marginTop: 12,
  },
  generatingText: {
    fontSize: 12,
    color: '#818cf8',
    fontWeight: '600',
  },
});
