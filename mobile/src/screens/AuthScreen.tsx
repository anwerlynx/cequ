import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { theme } from '../theme/theme';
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

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    const res = await authService.signInWithGoogle();
    if (!res.success && res.error) {
      setErrorMsg(
        isArabic
          ? res.error.includes('provider is not enabled')
            ? 'تسجيل الدخول عبر Google غير مفعّل حالياً في إعدادات Supabase Auth. يرجى تسجيل الدخول بالبريد الإلكتروني.'
            : res.error
          : res.error
      );
    }
  };

  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) : 0
  );

  return (
    <View style={[styles.safeArea, { paddingTop: topInset }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        {/* Subtle Ambient Glow */}
        <View style={styles.ambientTopGlow} pointerEvents="none" />
        <View style={styles.ambientBottomGlow} pointerEvents="none" />

        {/* Top Bar: Language & Guest Link */}
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={() => setLanguage(prev => (prev === 'ar' ? 'en' : 'ar'))}
            style={styles.langBtn}
            activeOpacity={0.7}
          >
            <Globe size={13} color={theme.colors.textMuted} />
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
              <ArrowLeft size={13} color={theme.colors.textSubtle} />
            ) : (
              <ArrowRight size={13} color={theme.colors.textSubtle} />
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Main 440px Centered Auth Card */}
          <View style={styles.authCard}>
            {/* Logo Box (56x56 with 16px radius) */}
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

            {/* Segmented 2-Tabs Control */}
            <View style={styles.segmentedControl}>
              <TouchableOpacity
                onPress={() => {
                  setTab('signin');
                  setErrorMsg(null);
                }}
                style={[styles.segTab, tab === 'signin' && styles.segTabActive]}
                activeOpacity={0.8}
              >
                <Text style={[styles.segTabText, tab === 'signin' && styles.segTabTextActive]}>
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
                <Text style={[styles.segTabText, tab === 'signup' && styles.segTabTextActive]}>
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

            {/* Minimalist Zinc Google OAuth Button */}
            <TouchableOpacity
              onPress={handleGoogleSignIn}
              style={styles.googleBtn}
              activeOpacity={0.8}
            >
              <Svg width={16} height={16} viewBox="0 0 24 24">
                <Path
                  fill="#EA4335"
                  d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.3l3.7 2.9C6.5 7.4 9 5 12 5z"
                />
                <Path
                  fill="#4285F4"
                  d="M23.5 12.3c0-.8-.1-1.7-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"
                />
                <Path
                  fill="#FBBC05"
                  d="M5.6 14.8c-.2-.7-.4-1.5-.4-2.8s.2-2.1.4-2.8L1.9 6.3C.7 8.7 0 10.3 0 12s.7 3.3 1.9 5.7l3.7-2.9z"
                />
                <Path
                  fill="#34A853"
                  d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2-6.4-4.8L1.9 16.4C3.7 20.1 7.5 23 12 23z"
                />
              </Svg>
              <Text style={styles.googleBtnText}>
                {tab === 'signin'
                  ? isArabic
                    ? 'المتابعة باستخدام Google'
                    : 'Continue with Google'
                  : isArabic
                  ? 'التسجيل باستخدام Google'
                  : 'Sign up with Google'}
              </Text>
            </TouchableOpacity>

            {/* Divider */}
            <View style={styles.dividerWrap}>
              <View style={styles.dividerLine} />
              <View style={styles.dividerBadge}>
                <Text style={styles.dividerText}>
                  {isArabic ? 'أو عبر البريد' : 'or with email'}
                </Text>
              </View>
            </View>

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
                  />
                </View>
              )}

              <View style={styles.fieldWrap}>
                <TextInput
                  style={[styles.input, { writingDirection: 'ltr' }]}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder={isArabic ? 'البريد الإلكتروني' : 'Email address'}
                  placeholderTextColor="#52525b"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>

              <View style={styles.fieldWrap}>
                <TextInput
                  style={[styles.input, { writingDirection: 'ltr' }]}
                  secureTextEntry
                  placeholder={
                    isArabic ? 'كلمة المرور (6 أحرف على الأقل)' : 'Password (min 6 characters)'
                  }
                  placeholderTextColor="#52525b"
                  value={password}
                  onChangeText={setPassword}
                />
              </View>

              {/* Primary Submit Button (h-11, 44px, Shotbase #00bcff) */}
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
  ambientTopGlow: {
    position: 'absolute',
    top: -80,
    alignSelf: 'center',
    width: 360,
    height: 220,
    borderRadius: 180,
    backgroundColor: 'rgba(0, 188, 255, 0.08)',
  },
  ambientBottomGlow: {
    position: 'absolute',
    bottom: -100,
    end: -40,
    width: 300,
    height: 240,
    borderRadius: 150,
    backgroundColor: 'rgba(79, 70, 229, 0.05)',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.screenPx,
    paddingTop: theme.spacing.screenPt,
    paddingBottom: 8,
    zIndex: 10,
  },
  langBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  langBtnText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '500',
    color: theme.colors.textMuted,
  },
  guestLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  guestLinkText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSubtle,
    fontWeight: '500',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.screenPx,
    paddingTop: theme.spacing.screenPt,
    paddingBottom: theme.spacing.screenPb,
  },
  authCard: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radii.xxl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.cardPadding,
    alignItems: 'center',
  },
  logoBox: {
    width: 56,
    height: 56,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  brandTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  aiBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: theme.radii.xs,
    backgroundColor: 'rgba(0, 188, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(0, 188, 255, 0.28)',
  },
  aiBadgeText: {
    fontSize: theme.fontSize.xxs,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  headline: {
    fontSize: theme.fontSize.lg,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    textAlign: 'center',
    marginBottom: 6,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 18,
    maxWidth: 320,
  },
  segmentedControl: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: theme.colors.cardElevated,
    padding: 3,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: 14,
  },
  segTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radii.md,
  },
  segTabActive: {
    backgroundColor: theme.colors.border,
  },
  segTabText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  segTabTextActive: {
    color: theme.colors.textPrimary,
  },
  errorAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    backgroundColor: theme.colors.errorBg,
    borderWidth: 1,
    borderColor: theme.colors.errorBorder,
    borderRadius: theme.radii.lg,
    padding: 10,
    marginBottom: 12,
  },
  errorAlertText: {
    flex: 1,
    fontSize: theme.fontSize.xs,
    color: '#fda4af',
    textAlign: 'auto',
    lineHeight: 16,
  },
  googleBtn: {
    width: '100%',
    height: 50,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.cardElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 14,
  },
  googleBtnText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  dividerWrap: {
    width: '100%',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  dividerLine: {
    width: '100%',
    height: 1,
    backgroundColor: theme.colors.border,
  },
  dividerBadge: {
    position: 'absolute',
    backgroundColor: theme.colors.card,
    paddingHorizontal: 10,
  },
  dividerText: {
    fontSize: 10,
    color: theme.colors.textSubtle,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  form: {
    width: '100%',
    gap: theme.spacing.cardGap,
  },
  fieldWrap: {
    width: '100%',
  },
  input: {
    height: theme.spacing.inputHeight,
    width: '100%',
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.cardElevated,
    color: theme.colors.textPrimary,
    fontSize: theme.fontSize.base,
    paddingHorizontal: 14,
    textAlign: 'auto',
  },
  submitBtn: {
    height: 50,
    width: '100%',
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    borderWidth: 1,
    borderColor: 'rgba(0, 188, 255, 0.3)',
  },
  submitBtnDisabled: {
    opacity: 0.5,
  },
  btnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
  },
  switchBox: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  switchLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSubtle,
  },
  switchAction: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.primary,
    fontWeight: '700',
  },
  guestInlineWrap: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  guestInlineText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSubtle,
  },
  footer: {
    textAlign: 'center',
    fontSize: theme.fontSize.xs,
    color: theme.colors.textDisabled,
    marginTop: 18,
  },
});
