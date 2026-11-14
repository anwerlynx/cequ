import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { colors } from '../theme/colors';
import { CequLogo } from '../components/CequLogo';
import { authService, AuthUser } from '../services/authService';
import {
  LogIn,
  UserPlus,
  AlertCircle,
  Globe,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react-native';

interface AuthScreenProps {
  onSuccess: (user: AuthUser) => void;
  onContinueAsGuest: () => void;
}

type AuthTab = 'signin' | 'signup';

export function AuthScreen({ onSuccess, onContinueAsGuest }: AuthScreenProps) {
  const [language, setLanguage] = useState<'ar' | 'en'>('ar');
  const isArabic = language === 'ar';

  const [tab, setTab] = useState<AuthTab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSignIn = async () => {
    if (!email.trim() || !password) {
      setErrorMsg(isArabic ? 'يرجى كتابة البريد الإلكتروني وكلمة المرور' : 'Please enter email and password');
      return;
    }

    setErrorMsg(null);
    setLoading(true);

    const res = await authService.signInWithPassword(email, password);
    setLoading(false);

    if (res.success && res.user) {
      onSuccess(res.user);
    } else {
      setErrorMsg(
        isArabic
          ? res.error?.includes('Invalid login credentials')
            ? 'البريد الإلكتروني غير مسجل، أو كلمة المرور غير صحيحة.'
            : res.error || 'حدث خطأ أثناء تسجيل الدخول.'
          : res.error || 'Login failed. Please check your credentials.'
      );
    }
  };

  const handleSignUp = async () => {
    if (!email.trim() || !password) {
      setErrorMsg(isArabic ? 'يرجى إكمال البريد وكلمة المرور' : 'Please fill all required fields');
      return;
    }
    if (password.length < 6) {
      setErrorMsg(isArabic ? 'كلمة المرور يجب ألا تقل عن 6 أحرف' : 'Password must be at least 6 characters');
      return;
    }

    setErrorMsg(null);
    setLoading(true);

    const res = await authService.signUp(email, password, fullName);
    setLoading(false);

    if (res.success && res.user) {
      onSuccess(res.user);
    } else {
      setErrorMsg(
        isArabic ? res.error || 'حدث خطأ أثناء إنشاء الحساب.' : res.error || 'Sign up failed.'
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        {/* Ambient Top Glow (Matching Web App) */}
        <View style={styles.ambientTopGlow} pointerEvents="none" />
        <View style={styles.ambientBottomGlow} pointerEvents="none" />

        {/* Top Bar: Language & Guest Button */}
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={() => setLanguage(prev => (prev === 'ar' ? 'en' : 'ar'))}
            style={styles.langBtn}
            activeOpacity={0.7}
          >
            <Globe size={13} color="#a1a1aa" />
            <Text style={styles.langBtnText}>{isArabic ? 'English' : 'العربية'}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onContinueAsGuest}
            style={styles.guestLink}
            activeOpacity={0.7}
          >
            <Text style={styles.guestLinkText}>
              {isArabic ? 'المتابعة كزائر (بدون حساب)' : 'Continue as Guest'}
            </Text>
            {isArabic ? (
              <ArrowLeft size={13} color="#71717a" />
            ) : (
              <ArrowRight size={13} color="#71717a" />
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Main 440px Auth Card (Exact Match to Web App) */}
          <View style={styles.authCard}>
            {/* Logo Box */}
            <View style={styles.logoBox}>
              <CequLogo size={32} color="#ffffff" />
            </View>

            {/* Brand Title: cequ AI */}
            <View style={styles.brandRow}>
              <Text style={styles.brandTitle}>cequ</Text>
              <View style={styles.aiBadge}>
                <Text style={styles.aiBadgeText}>AI</Text>
              </View>
            </View>

            {/* Headline */}
            <Text style={styles.headline}>
              {tab === 'signin'
                ? isArabic
                  ? 'تسجيل الدخول إلى حسابك'
                  : 'Sign in to your account'
                : isArabic
                ? 'إنشاء حساب جديد'
                : 'Create a new account'}
            </Text>

            {/* Subtitle */}
            <Text style={styles.subtitle}>
              {isArabic
                ? 'احفظ محاضراتك وملخصاتك واختباراتك وادخل من أي جهاز وشاركها مع أصدقائك.'
                : 'Access your lecture notebooks, generated quizzes, and study planner across all your devices.'}
            </Text>

            {/* Segmented 2 Tabs Control */}
            <View style={styles.segmentedControl}>
              <TouchableOpacity
                onPress={() => {
                  setTab('signin');
                  setErrorMsg(null);
                }}
                style={[styles.segTab, tab === 'signin' && styles.segTabActive]}
                activeOpacity={0.8}
              >
                <Text
                  style={[styles.segTabText, tab === 'signin' && styles.segTabTextActive]}
                >
                  {isArabic ? 'تسجيل الدخول' : 'Sign In'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setTab('signup');
                  setErrorMsg(null);
                }}
                style={[styles.segTab, tab === 'signup' && styles.segTabActive]}
                activeOpacity={0.8}
              >
                <Text
                  style={[styles.segTabText, tab === 'signup' && styles.segTabTextActive]}
                >
                  {isArabic ? 'إنشاء حساب جديد' : 'Sign Up'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Error Notification Alert */}
            {errorMsg && (
              <View style={styles.errorAlert}>
                <AlertCircle size={15} color="#fb7185" />
                <Text style={styles.errorAlertText}>{errorMsg}</Text>
              </View>
            )}

            {/* Form Fields */}
            <View style={styles.form}>
              {tab === 'signup' && (
                <View style={styles.fieldWrap}>
                  <TextInput
                    style={styles.input}
                    placeholder={isArabic ? 'الاسم بالكامل (اختياري)' : 'Full Name (optional)'}
                    placeholderTextColor="#52525b"
                    value={fullName}
                    onChangeText={setFullName}
                    textAlign={isArabic ? 'right' : 'left'}
                  />
                </View>
              )}

              <View style={styles.fieldWrap}>
                <TextInput
                  style={styles.input}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder={isArabic ? 'البريد الإلكتروني' : 'Email address'}
                  placeholderTextColor="#52525b"
                  value={email}
                  onChangeText={setEmail}
                  textAlign={isArabic ? 'right' : 'left'}
                />
              </View>

              <View style={styles.fieldWrap}>
                <TextInput
                  style={styles.input}
                  secureTextEntry
                  placeholder={
                    isArabic ? 'كلمة المرور (6 أحرف على الأقل)' : 'Password (min 6 characters)'
                  }
                  placeholderTextColor="#52525b"
                  value={password}
                  onChangeText={setPassword}
                  textAlign={isArabic ? 'right' : 'left'}
                />
              </View>

              {/* Submit Button (Shotbase Electric Blue #00bcff) */}
              <TouchableOpacity
                onPress={tab === 'signin' ? handleSignIn : handleSignUp}
                disabled={loading}
                style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : tab === 'signin' ? (
                  <View style={styles.btnInner}>
                    <LogIn size={16} color="#ffffff" />
                    <Text style={styles.submitBtnText}>
                      {isArabic ? 'تسجيل الدخول' : 'Sign In'}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.btnInner}>
                    <UserPlus size={16} color="#ffffff" />
                    <Text style={styles.submitBtnText}>
                      {isArabic ? 'إنشاء الحساب' : 'Create Account'}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Quick Tab Switcher */}
              <View style={styles.switchBox}>
                {tab === 'signin' ? (
                  <View style={styles.switchRow}>
                    <Text style={styles.switchLabel}>
                      {isArabic ? 'ليس لديك حساب بعد؟ ' : "Don't have an account? "}
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        setTab('signup');
                        setErrorMsg(null);
                      }}
                    >
                      <Text style={styles.switchAction}>
                        {isArabic ? 'إنشاء حساب جديد' : 'Sign up now'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.switchRow}>
                    <Text style={styles.switchLabel}>
                      {isArabic ? 'لديك حساب بالفعل؟ ' : 'Already have an account? '}
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        setTab('signin');
                        setErrorMsg(null);
                      }}
                    >
                      <Text style={styles.switchAction}>
                        {isArabic ? 'تسجيل الدخول' : 'Sign In'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Guest Enter Link */}
              <TouchableOpacity
                onPress={onContinueAsGuest}
                style={styles.guestInlineWrap}
                activeOpacity={0.7}
              >
                <Text style={styles.guestInlineText}>
                  {isArabic ? 'أو تجربة المنصة مباشرة كزائر ←' : 'Or try platform as guest →'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Footer Copyright */}
          <Text style={styles.footer}>
            © {new Date().getFullYear()} cequ AI —{' '}
            {isArabic ? 'جميع الحقوق محفوظة' : 'All rights reserved'}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#09090b',
  },
  container: {
    flex: 1,
  },
  ambientTopGlow: {
    position: 'absolute',
    top: -80,
    alignSelf: 'center',
    width: 340,
    height: 220,
    borderRadius: 170,
    backgroundColor: 'rgba(0, 188, 255, 0.12)',
  },
  ambientBottomGlow: {
    position: 'absolute',
    bottom: -80,
    right: 20,
    width: 260,
    height: 200,
    borderRadius: 130,
    backgroundColor: 'rgba(99, 102, 241, 0.08)',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    zIndex: 10,
  },
  langBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(24, 24, 27, 0.7)',
    borderWidth: 1,
    borderColor: '#27272a',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  langBtnText: {
    color: '#d4d4d8',
    fontSize: 12,
    fontWeight: '600',
  },
  guestLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  guestLinkText: {
    color: '#a1a1aa',
    fontSize: 12,
    fontWeight: '500',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '85%',
  },
  authCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: 'rgba(18, 18, 20, 0.92)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    paddingHorizontal: 22,
    paddingVertical: 28,
    alignItems: 'center',
  },
  logoBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    elevation: 8,
    shadowColor: '#00bcff',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  aiBadge: {
    backgroundColor: 'rgba(0, 188, 255, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(0, 188, 255, 0.3)',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  aiBadgeText: {
    color: '#00bcff',
    fontSize: 11,
    fontWeight: '800',
  },
  headline: {
    fontSize: 19,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 6,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 18,
    color: '#a1a1aa',
    textAlign: 'center',
    marginBottom: 20,
    paddingHorizontal: 12,
    maxWidth: 320,
  },
  segmentedControl: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: '#121215',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 3,
    marginBottom: 18,
    gap: 4,
  },
  segTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segTabActive: {
    backgroundColor: '#27272a',
  },
  segTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#a1a1aa',
  },
  segTabTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  errorAlert: {
    width: '100%',
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: 'rgba(244, 63, 94, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.3)',
    borderRadius: 12,
    padding: 11,
    marginBottom: 14,
    gap: 8,
  },
  errorAlertText: {
    flex: 1,
    fontSize: 12,
    color: '#fda4af',
    textAlign: 'right',
    lineHeight: 18,
  },
  form: {
    width: '100%',
    gap: 12,
  },
  fieldWrap: {
    width: '100%',
  },
  input: {
    height: 48,
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272a',
    backgroundColor: '#18181b',
    color: '#ffffff',
    fontSize: 14,
    paddingHorizontal: 14,
  },
  submitBtn: {
    height: 48,
    width: '100%',
    borderRadius: 12,
    backgroundColor: '#00bcff',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    elevation: 4,
    shadowColor: '#00bcff',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  btnInner: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  switchBox: {
    alignItems: 'center',
    marginTop: 8,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  switchLabel: {
    fontSize: 12,
    color: '#a1a1aa',
  },
  switchAction: {
    fontSize: 12,
    color: '#00bcff',
    fontWeight: '700',
  },
  guestInlineWrap: {
    alignItems: 'center',
    paddingTop: 8,
  },
  guestInlineText: {
    fontSize: 11,
    color: '#71717a',
  },
  footer: {
    fontSize: 11,
    color: '#52525b',
    marginTop: 22,
    textAlign: 'center',
  },
});
