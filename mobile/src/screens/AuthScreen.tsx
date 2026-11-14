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
  Lock,
  Mail,
  User,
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
      setErrorMsg(isArabic ? 'يرجى كتابة البريد وكلمة المرور' : 'Please enter email and password');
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
      setErrorMsg(isArabic ? 'كلمة المرور يجب أن لا تقل عن 6 أحرف' : 'Password must be at least 6 characters');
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
        style={styles.keyboardContainer}
      >
        {/* Ambient Top Sky Glow */}
        <View style={styles.ambientGlowTop} />
        <View style={styles.ambientGlowBottom} />

        {/* Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={() => setLanguage(prev => (prev === 'ar' ? 'en' : 'ar'))}
            style={styles.langBtn}
          >
            <Globe size={14} color="#a1a1aa" />
            <Text style={styles.langBtnText}>{isArabic ? 'English' : 'العربية'}</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={onContinueAsGuest} style={styles.guestLink}>
            <Text style={styles.guestLinkText}>
              {isArabic ? 'المتابعة كزائر (بدون حساب)' : 'Continue as Guest'}
            </Text>
            {isArabic ? <ArrowLeft size={14} color="#71717a" /> : <ArrowRight size={14} color="#71717a" />}
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Main Auth Card */}
          <View style={styles.authCard}>
            {/* Logo */}
            <View style={styles.logoContainer}>
              <CequLogo size={36} color="#00bcff" />
            </View>

            {/* Brand Title */}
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

            {/* Segmented 2 Tabs */}
            <View style={styles.segmentedControl}>
              <TouchableOpacity
                onPress={() => {
                  setTab('signin');
                  setErrorMsg(null);
                }}
                style={[styles.segBtn, tab === 'signin' && styles.segBtnActive]}
              >
                <Text style={[styles.segBtnText, tab === 'signin' && styles.segBtnTextActive]}>
                  {isArabic ? 'تسجيل الدخول' : 'Sign In'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setTab('signup');
                  setErrorMsg(null);
                }}
                style={[styles.segBtn, tab === 'signup' && styles.segBtnActive]}
              >
                <Text style={[styles.segBtnText, tab === 'signup' && styles.segBtnTextActive]}>
                  {isArabic ? 'إنشاء حساب جديد' : 'Sign Up'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Error Banner */}
            {errorMsg && (
              <View style={styles.errorAlert}>
                <AlertCircle size={16} color="#f87171" />
                <Text style={styles.errorAlertText}>{errorMsg}</Text>
              </View>
            )}

            {/* Inputs */}
            <View style={styles.formContainer}>
              {tab === 'signup' && (
                <View style={styles.inputWrap}>
                  <TextInput
                    style={styles.inputField}
                    placeholder={isArabic ? 'الاسم بالكامل (اختياري)' : 'Full Name (optional)'}
                    placeholderTextColor="#52525b"
                    value={fullName}
                    onChangeText={setFullName}
                    textAlign={isArabic ? 'right' : 'left'}
                  />
                  <User size={16} color="#71717a" style={styles.inputIcon} />
                </View>
              )}

              <View style={styles.inputWrap}>
                <TextInput
                  style={styles.inputField}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholder={isArabic ? 'البريد الإلكتروني' : 'Email address'}
                  placeholderTextColor="#52525b"
                  value={email}
                  onChangeText={setEmail}
                  textAlign={isArabic ? 'right' : 'left'}
                />
                <Mail size={16} color="#71717a" style={styles.inputIcon} />
              </View>

              <View style={styles.inputWrap}>
                <TextInput
                  style={styles.inputField}
                  secureTextEntry
                  placeholder={
                    isArabic ? 'كلمة المرور (6 أحرف على الأقل)' : 'Password (min 6 chars)'
                  }
                  placeholderTextColor="#52525b"
                  value={password}
                  onChangeText={setPassword}
                  textAlign={isArabic ? 'right' : 'left'}
                />
                <Lock size={16} color="#71717a" style={styles.inputIcon} />
              </View>

              {/* Submit Button */}
              <TouchableOpacity
                onPress={tab === 'signin' ? handleSignIn : handleSignUp}
                disabled={loading}
                style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : tab === 'signin' ? (
                  <View style={styles.btnContentRow}>
                    <Text style={styles.submitBtnText}>
                      {isArabic ? 'تسجيل الدخول' : 'Sign In'}
                    </Text>
                    <LogIn size={18} color="#ffffff" />
                  </View>
                ) : (
                  <View style={styles.btnContentRow}>
                    <Text style={styles.submitBtnText}>
                      {isArabic ? 'إنشاء الحساب' : 'Create Account'}
                    </Text>
                    <UserPlus size={18} color="#ffffff" />
                  </View>
                )}
              </TouchableOpacity>

              {/* Toggle Tab Footer */}
              <View style={styles.switchRow}>
                {tab === 'signin' ? (
                  <View style={styles.switchContent}>
                    <Text style={styles.switchText}>
                      {isArabic ? 'ليس لديك حساب بعد؟ ' : "Don't have an account? "}
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        setTab('signup');
                        setErrorMsg(null);
                      }}
                    >
                      <Text style={styles.switchLink}>
                        {isArabic ? 'إنشاء حساب جديد' : 'Sign up'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.switchContent}>
                    <Text style={styles.switchText}>
                      {isArabic ? 'لديك حساب بالفعل؟ ' : 'Already have an account? '}
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        setTab('signin');
                        setErrorMsg(null);
                      }}
                    >
                      <Text style={styles.switchLink}>
                        {isArabic ? 'تسجيل الدخول' : 'Sign in'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Guest link inside card */}
              <TouchableOpacity onPress={onContinueAsGuest} style={styles.guestInlineBtn}>
                <Text style={styles.guestInlineText}>
                  {isArabic ? 'أو تجربة المنصة مباشرة كزائر ←' : 'Or try platform as guest →'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Footer copyright */}
          <Text style={styles.footerText}>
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
  keyboardContainer: {
    flex: 1,
  },
  ambientGlowTop: {
    position: 'absolute',
    top: -100,
    left: '15%',
    width: 320,
    height: 240,
    borderRadius: 160,
    backgroundColor: 'rgba(0, 188, 255, 0.08)',
  },
  ambientGlowBottom: {
    position: 'absolute',
    bottom: -80,
    right: '10%',
    width: 280,
    height: 200,
    borderRadius: 140,
    backgroundColor: 'rgba(99, 102, 241, 0.08)',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 8,
  },
  langBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#18181b',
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
    gap: 4,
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
    paddingHorizontal: 20,
    paddingVertical: 20,
    alignItems: 'center',
  },
  authCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: 'rgba(18, 18, 20, 0.95)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 24,
    alignItems: 'center',
  },
  logoContainer: {
    width: 58,
    height: 58,
    borderRadius: 16,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    elevation: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  aiBadge: {
    backgroundColor: 'rgba(0, 188, 255, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(0, 188, 255, 0.3)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  aiBadgeText: {
    color: '#00bcff',
    fontSize: 11,
    fontWeight: '800',
  },
  headline: {
    fontSize: 18,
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
    paddingHorizontal: 10,
  },
  segmentedControl: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: '#121215',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272a',
    padding: 4,
    marginBottom: 16,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segBtnActive: {
    backgroundColor: '#27272a',
  },
  segBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#a1a1aa',
  },
  segBtnTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  errorAlert: {
    width: '100%',
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
    gap: 8,
  },
  errorAlertText: {
    flex: 1,
    fontSize: 12,
    color: '#f87171',
    textAlign: 'right',
  },
  formContainer: {
    width: '100%',
    gap: 12,
  },
  inputWrap: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: '#141418',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272a',
    paddingHorizontal: 12,
  },
  inputField: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    color: '#ffffff',
    fontSize: 13,
  },
  inputIcon: {
    marginLeft: 4,
  },
  submitBtn: {
    backgroundColor: '#4f46e5',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    elevation: 4,
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  btnContentRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  switchRow: {
    alignItems: 'center',
    marginTop: 6,
  },
  switchContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  switchText: {
    fontSize: 12,
    color: '#a1a1aa',
  },
  switchLink: {
    fontSize: 12,
    color: '#00bcff',
    fontWeight: '700',
  },
  guestInlineBtn: {
    alignItems: 'center',
    paddingTop: 8,
  },
  guestInlineText: {
    fontSize: 11,
    color: '#71717a',
  },
  footerText: {
    fontSize: 11,
    color: '#52525b',
    marginTop: 24,
    textAlign: 'center',
  },
});
