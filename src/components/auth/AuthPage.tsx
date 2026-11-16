import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, AlertCircle, Loader2, LogIn, UserPlus, Globe, Sparkles } from 'lucide-react';
import { CequLogo } from '../CequLogo';
import { authService, AuthUser } from '../../services/authService';

interface AuthPageProps {
  onSuccess: (user: AuthUser) => void;
  language: 'en' | 'ar';
  onToggleLanguage: () => void;
  pendingShareCode?: string | null;
}

type AuthTab = 'signin' | 'signup';

export const AuthPage: React.FC<AuthPageProps> = ({
  onSuccess,
  language,
  onToggleLanguage,
  pendingShareCode,
}) => {
  const isArabic = language === 'ar';
  const [tab, setTab] = useState<AuthTab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    const res = await authService.signInWithPassword(email, password);
    setLoading(false);

    if (res.success && res.user) {
      onSuccess(res.user);
    } else {
      setErrorMsg(
        isArabic
          ? (res.error?.includes('Invalid login credentials')
            ? 'البريد الإلكتروني غير مسجل، أو كلمة المرور غير صحيحة.'
            : res.error || 'حدث خطأ أثناء تسجيل الدخول.')
          : (res.error || 'Login failed. Please check your credentials.')
      );
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    const res = await authService.signUp(email, password, fullName);
    setLoading(false);

    if (res.success && res.user) {
      // User registered directly into database, confirmed, and logged in!
      onSuccess(res.user);
    } else {
      setErrorMsg(
        isArabic
          ? (res.error || 'حدث خطأ أثناء إنشاء الحساب.')
          : (res.error || 'Sign up failed.')
      );
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    const res = await authService.signInWithGoogle();
    if (!res.success && res.error) {
      setErrorMsg(
        isArabic
          ? (res.error.includes('provider is not enabled')
            ? 'تسجيل الدخول عبر Google غير مفعّل حالياً في إعدادات Supabase Auth. يمكنك تفعيله من لوحة التحكم أو تسجيل الدخول بالبريد الإلكتروني وكلمة المرور مباشرة.'
            : res.error)
          : res.error
      );
    }
  };

  const resetState = () => {
    setErrorMsg(null);
  };

  return (
    <div
      dir={isArabic ? 'rtl' : 'ltr'}
      className="min-h-[100dvh] w-full bg-[#09090b] text-white flex flex-col justify-between items-center p-4 sm:p-6 relative font-sans overflow-x-hidden selection:bg-sky-500/30 selection:text-sky-300"
    >
      {/* Ambient Lighting & Glow Background */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[380px] bg-sky-500/15 blur-[130px] rounded-full pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-[500px] h-[320px] bg-indigo-500/10 blur-[140px] rounded-full pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(#ffffff0a_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />

      {/* Top Bar: Language Switcher */}
      <div className="w-full max-w-5xl flex items-center justify-between z-10 pt-2">
        <button
          onClick={onToggleLanguage}
          title={isArabic ? 'Switch to English' : 'التحويل للعربية'}
          className="h-8 px-2.5 flex items-center gap-1.5 rounded-lg text-xs font-medium border border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 text-zinc-300 hover:text-white transition-colors cursor-pointer backdrop-blur-xs"
        >
          <Globe className="w-3.5 h-3.5 text-zinc-400" />
          <span>{isArabic ? 'English' : 'العربية'}</span>
        </button>
      </div>

      {/* Main Centered 440px Auth Card */}
      <div className="w-full max-w-[440px] my-auto py-8 sm:py-10 px-5 sm:px-8 rounded-2xl bg-[#121214]/90 border border-white/10 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.7)] backdrop-blur-xl z-10 flex flex-col items-center text-center">
        {/* Official cequ Logo */}
        <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-center p-3 shadow-2xl mb-4 group hover:scale-105 transition-transform">
          <CequLogo className="w-full h-full text-white drop-shadow-[0_0_12px_rgba(0,188,255,0.4)]" />
        </div>

        {/* Brand Name */}
        <div className="flex items-center gap-1.5 mb-2 font-mono">
          <span className="text-xl font-bold tracking-tight text-white">cequ</span>
          <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-sky-500/15 text-[#00bcff] border border-sky-500/30">
            AI
          </span>
        </div>

        {/* Headline */}
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-1.5">
          {tab === 'signin'
            ? (isArabic ? 'تسجيل الدخول إلى حسابك' : 'Sign in to your account')
            : (isArabic ? 'إنشاء حساب جديد' : 'Create a new account')}
        </h1>

        {/* Subtitle */}
        <p className="text-xs text-zinc-400 mb-6 leading-relaxed max-w-[340px]">
          {isArabic
            ? 'احفظ محاضراتك وملخصاتك واختباراتك وادخل من أي جهاز وشاركها مع أصدقائك.'
            : 'Access your lecture notebooks, generated quizzes, and study planner across all your devices.'}
        </p>

        {/* Pending Shared Exam Invitation Banner */}
        {pendingShareCode && (
          <div className="w-full mb-5 p-3 rounded-xl bg-sky-500/10 border border-sky-500/25 text-start text-xs text-sky-300 flex items-start gap-2.5 shadow-sm">
            <Sparkles className="w-4 h-4 text-[#00bcff] shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <span className="font-semibold block text-white text-[11px] uppercase tracking-wider mb-0.5">
                {isArabic ? 'دعوة لمشاركة امتحان' : 'Shared Exam Invitation'}
              </span>
              <span>
                {isArabic
                  ? `لقد تلقيت رابط امتحان (${pendingShareCode})! سجّل الدخول أو أنشئ حسابك لاستيراده تلقائياً إلى موادك.`
                  : `You received exam (${pendingShareCode})! Sign in or register to import it automatically.`}
              </span>
            </div>
          </div>
        )}

        {/* Segmented Mode Switcher (2 Tabs: Sign In | Sign Up) */}
        <div className="grid grid-cols-2 gap-1 w-full bg-zinc-900/90 p-1 rounded-xl border border-zinc-800 mb-6">
          <button
            type="button"
            onClick={() => { setTab('signin'); resetState(); }}
            className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
              tab === 'signin'
                ? 'bg-zinc-800 text-white shadow-xs'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {isArabic ? 'تسجيل الدخول' : 'Sign In'}
          </button>
          <button
            type="button"
            onClick={() => { setTab('signup'); resetState(); }}
            className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
              tab === 'signup'
                ? 'bg-zinc-800 text-white shadow-xs'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {isArabic ? 'إنشاء حساب جديد' : 'Sign Up'}
          </button>
        </div>

        {/* Error Notification */}
        {errorMsg && (
          <div className="w-full mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2 text-start">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400" />
            <span className="leading-relaxed">{errorMsg}</span>
          </div>
        )}

        {/* Minimalist Zinc Google OAuth Button */}
        <button
          type="button"
          onClick={handleGoogleSignIn}
          className="w-full h-[44px] rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/80 text-zinc-200 hover:text-white font-medium text-xs flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-xs mb-4"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
            <path
              fill="#EA4335"
              d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.3l3.7 2.9C6.5 7.4 9 5 12 5z"
            />
            <path
              fill="#4285F4"
              d="M23.5 12.3c0-.8-.1-1.7-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"
            />
            <path
              fill="#FBBC05"
              d="M5.6 14.8c-.2-.7-.4-1.5-.4-2.8s.2-2.1.4-2.8L1.9 6.3C.7 8.7 0 10.3 0 12s.7 3.3 1.9 5.7l3.7-2.9z"
            />
            <path
              fill="#34A853"
              d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2-6.4-4.8L1.9 16.4C3.7 20.1 7.5 23 12 23z"
            />
          </svg>
          <span>
            {tab === 'signin'
              ? (isArabic ? 'المتابعة باستخدام Google' : 'Continue with Google')
              : (isArabic ? 'التسجيل باستخدام Google' : 'Sign up with Google')}
          </span>
        </button>

        {/* Divider */}
        <div className="relative w-full flex items-center justify-center mb-4">
          <div className="w-full border-t border-zinc-800" />
          <span className="absolute bg-[#121214] px-3 text-[11px] text-zinc-500 uppercase tracking-wider">
            {isArabic ? 'أو عبر البريد' : 'or with email'}
          </span>
        </div>

        {/* Auth Form */}
        <form
          onSubmit={tab === 'signin' ? handleSignIn : handleSignUp}
          className="w-full space-y-3"
        >
          {tab === 'signup' && (
            <div>
              <input
                type="text"
                placeholder={isArabic ? 'الاسم بالكامل (اختياري)' : 'Full Name (optional)'}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="input-shotbase"
              />
            </div>
          )}

          <div>
            <input
              type="email"
              required
              placeholder={isArabic ? 'البريد الإلكتروني' : 'Email address'}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-shotbase"
            />
          </div>

          <div>
            <input
              type="password"
              required
              minLength={6}
              placeholder={isArabic ? 'كلمة المرور (6 أحرف على الأقل)' : 'Password (min 6 characters)'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-shotbase"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-shotbase-primary w-full h-[45px] rounded-xl font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 mt-2"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : tab === 'signin' ? (
              <>
                <LogIn className="w-4 h-4" />
                <span>{isArabic ? 'تسجيل الدخول' : 'Sign In'}</span>
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                <span>{isArabic ? 'إنشاء الحساب' : 'Create Account'}</span>
              </>
            )}
          </button>

          {/* Quick Toggle Between Signin & Signup */}
          <div className="pt-2 text-xs text-zinc-400">
            {tab === 'signin' ? (
              <p>
                {isArabic ? 'ليس لديك حساب بعد؟ ' : "Don't have an account? "}
                <button
                  type="button"
                  onClick={() => { setTab('signup'); resetState(); }}
                  className="text-[#00bcff] hover:underline font-semibold cursor-pointer"
                >
                  {isArabic ? 'إنشاء حساب جديد' : 'Sign up now'}
                </button>
              </p>
            ) : (
              <p>
                {isArabic ? 'لديك حساب بالفعل؟ ' : 'Already have an account? '}
                <button
                  type="button"
                  onClick={() => { setTab('signin'); resetState(); }}
                  className="text-[#00bcff] hover:underline font-semibold cursor-pointer"
                >
                  {isArabic ? 'تسجيل الدخول' : 'Sign In'}
                </button>
              </p>
            )}
          </div>
        </form>
      </div>

      {/* Footer Info */}
      <div className="w-full max-w-5xl text-center text-xs text-zinc-500 z-10 pb-2">
        © {new Date().getFullYear()} cequ AI — {isArabic ? 'جميع الحقوق محفوظة' : 'All rights reserved'}
      </div>
    </div>
  );
};
