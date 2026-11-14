import React, { useState } from 'react';
import { X, CheckCircle2, AlertCircle, ArrowLeft, ArrowRight, Sparkles, Loader2, LogIn, UserPlus, Mail } from 'lucide-react';
import { authService, AuthUser } from '../../services/authService';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: AuthUser) => void;
  isArabic: boolean;
}

type AuthTab = 'signin' | 'signup' | 'magic';

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  isArabic,
}) => {
  const [tab, setTab] = useState<AuthTab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [signupSuccess, setSignupSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    const res = await authService.signInWithPassword(email, password);
    setLoading(false);

    if (res.success && res.user) {
      onSuccess(res.user);
      onClose();
    } else {
      setErrorMsg(
        isArabic
          ? (res.error?.includes('Invalid login credentials')
            ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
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

    if (res.success) {
      if (res.confirmationRequired) {
        setSignupSuccess(true);
      } else if (res.user) {
        onSuccess(res.user);
        onClose();
      }
    } else {
      setErrorMsg(
        isArabic
          ? (res.error?.includes('User already registered')
            ? 'هذا البريد مسجل بالفعل. يرجى تسجيل الدخول.'
            : res.error || 'حدث خطأ أثناء إنشاء الحساب.')
          : (res.error || 'Sign up failed.')
      );
    }
  };

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    const res = await authService.signInWithOtp(email);
    setLoading(false);

    if (res.success) {
      setMagicLinkSent(true);
    } else {
      setErrorMsg(res.error || (isArabic ? 'تعذر إرسال الرابط السحري.' : 'Failed to send magic link.'));
    }
  };

  const resetState = () => {
    setErrorMsg(null);
    setMagicLinkSent(false);
    setSignupSuccess(false);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-80 bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-fade-in"
    >
      <div
        dir={isArabic ? 'rtl' : 'ltr'}
        className="w-full max-w-[440px] my-auto rounded-2xl bg-[#18181b] border border-white/10 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.7)] text-white p-6 sm:p-8 flex flex-col items-center relative"
      >
        {/* Top Controls: Close / Guest */}
        <div className="w-full flex items-center justify-between mb-6">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors py-1.5 px-2.5 rounded-lg hover:bg-white/5 cursor-pointer"
          >
            {isArabic ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
            <span>{isArabic ? 'المتابعة كزائر' : 'Continue as Guest'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Brand Logo & Name */}
        <div className="flex items-center gap-2 mb-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-white/10 flex items-center justify-center shadow-lg">
            <svg viewBox="0 0 100 100" fill="none" className="w-6 h-6 text-white" stroke="currentColor" strokeWidth="6">
              <circle cx="50" cy="50" r="38" stroke="currentColor" strokeOpacity="0.2" />
              <path d="M50 20 A30 30 0 1 1 20 50" stroke="#00bcff" strokeWidth="7" strokeLinecap="round" />
              <circle cx="50" cy="50" r="10" fill="#00bcff" />
            </svg>
          </div>
          <span className="text-xl font-bold tracking-tight text-white font-mono">cequ<span className="text-[#00bcff]">.ai</span></span>
        </div>

        {/* Headline & Subtitle */}
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white text-center mb-1.5">
          {tab === 'signup'
            ? (isArabic ? 'إنشاء حساب جديد' : 'Create an Account')
            : (isArabic ? 'تسجيل الدخول إلى حسابك' : 'Sign In to Your Account')}
        </h2>
        <p className="text-xs text-zinc-400 text-center mb-6 leading-relaxed">
          {isArabic
            ? 'احفظ محاضراتك واختباراتك وادخل من أي جهاز وشاركها مع أصدقائك.'
            : 'Sync your lectures, notes, and study tasks across all your devices.'}
        </p>

        {/* Tab Switcher */}
        <div className="grid grid-cols-3 gap-1 w-full bg-zinc-900/90 p-1 rounded-xl border border-zinc-800 mb-5">
          <button
            type="button"
            onClick={() => { setTab('signin'); resetState(); }}
            className={`py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
              tab === 'signin' ? 'bg-zinc-800 text-white shadow-xs' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {isArabic ? 'دخول' : 'Sign In'}
          </button>
          <button
            type="button"
            onClick={() => { setTab('signup'); resetState(); }}
            className={`py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
              tab === 'signup' ? 'bg-zinc-800 text-white shadow-xs' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {isArabic ? 'تسجيل جديد' : 'Sign Up'}
          </button>
          <button
            type="button"
            onClick={() => { setTab('magic'); resetState(); }}
            className={`py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
              tab === 'magic' ? 'bg-zinc-800 text-white shadow-xs' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {isArabic ? 'رابط سحري' : 'Magic Link'}
          </button>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="w-full mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400" />
            <span className="leading-relaxed">{errorMsg}</span>
          </div>
        )}

        {/* Magic Link Success View */}
        {magicLinkSent ? (
          <div className="w-full p-5 rounded-xl bg-zinc-900/80 border border-zinc-800 text-center animate-fade-in space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <h4 className="text-sm font-semibold text-white">
              {isArabic ? 'تفقد بريدك الإلكتروني' : 'Check your inbox'}
            </h4>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {isArabic
                ? `أرسلنا رابط تسجيل دخول آمن وفوري إلى ${email}. اضغط عليه للدخول مباشرة.`
                : `We sent a magic sign-in link to ${email}.`}
            </p>
            <button
              type="button"
              onClick={() => { setMagicLinkSent(false); }}
              className="text-xs text-[#00bcff] hover:underline cursor-pointer pt-1"
            >
              {isArabic ? 'استخدام بريد آخر' : 'Use a different email'}
            </button>
          </div>
        ) : signupSuccess ? (
          <div className="w-full p-5 rounded-xl bg-zinc-900/80 border border-zinc-800 text-center animate-fade-in space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <h4 className="text-sm font-semibold text-white">
              {isArabic ? 'تم إنشاء الحساب بنجاح!' : 'Account Created!'}
            </h4>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {isArabic
                ? `تم إرسال رسالة تأكيد إلى ${email}. يرجى تفعيل حسابك ثم تسجيل الدخول.`
                : `A confirmation link was sent to ${email}. Please confirm to sign in.`}
            </p>
            <button
              type="button"
              onClick={() => { setTab('signin'); resetState(); }}
              className="btn-shotbase-primary w-full py-2 rounded-xl text-xs font-semibold cursor-pointer"
            >
              {isArabic ? 'الذهاب لتسجيل الدخول' : 'Go to Sign In'}
            </button>
          </div>
        ) : (
          <div className="w-full space-y-4">
            {/* Social Logins (Google, Apple, Microsoft) */}
            <div className="flex gap-2.5 w-full">
              {/* Google */}
              <button
                type="button"
                aria-label="Google"
                onClick={() => alert(isArabic ? 'تسجيل الدخول عبر Google يتطلب تفعيل OAuth في لوحة Supabase.' : 'Google OAuth requires enabling in Supabase Dashboard.')}
                className="flex h-[42px] flex-1 items-center justify-center rounded-xl border border-zinc-700/60 bg-zinc-800 hover:bg-zinc-700 transition cursor-pointer"
              >
                <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
                  <path fill="#4285F4" d="M15.63 8.15c0-.66-.06-1.14-.17-1.63H7.97v2.96h4.4a4 4 0 0 1-1.64 2.59l2.52 1.94c1.51-1.39 2.38-3.43 2.38-5.86Z" />
                  <path fill="#34A853" d="M7.97 15.94c2.16 0 3.96-.7 5.28-1.93l-2.52-1.95c-.67.47-1.57.8-2.76.8a4.8 4.8 0 0 1-4.53-3.31L.85 11.55a7.98 7.98 0 0 0 7.12 4.39Z" />
                  <path fill="#FBBC05" d="M3.44 9.55a4.93 4.93 0 0 1 0-3.15L.85 4.39a8.03 8.03 0 0 0 0 7.16l2.59-2Z" />
                  <path fill="#EB4335" d="M7.97 3.08c1.5 0 2.51.65 3.08 1.19l2.26-2.2A7.6 7.6 0 0 0 7.97 0 7.98 7.98 0 0 0 .85 4.39L3.43 6.4a4.8 4.8 0 0 1 4.54-3.32Z" />
                </svg>
              </button>

              {/* Apple */}
              <button
                type="button"
                aria-label="Apple"
                onClick={() => alert(isArabic ? 'تسجيل الدخول عبر Apple يتطلب تفعيل OAuth في لوحة Supabase.' : 'Apple OAuth requires enabling in Supabase Dashboard.')}
                className="flex h-[42px] flex-1 items-center justify-center rounded-xl border border-zinc-700/60 bg-zinc-800 hover:bg-zinc-700 transition cursor-pointer"
              >
                <svg viewBox="0 0 15 18" fill="currentColor" className="h-4 w-3.5">
                  <path d="M14.13 6.11c-.09.05-1.96 1.14-1.94 3.41.02 2.71 2.38 3.62 2.41 3.63-.03.06-.38 1.28-1.25 2.55-.74 1.09-1.52 2.18-2.74 2.2-1.2.02-1.59-.71-2.96-.71s-1.8.69-2.94.73c-1.17.05-2.07-1.18-2.82-2.27C.35 13.43-.83 9.37.75 6.62a4.34 4.34 0 0 1 3.71-2.24c1.16-.03 2.25.77 2.96.77.7 0 1.95-.93 3.42-.82.58.04 2.22.22 3.29 1.78ZM9.93 2.86A4.02 4.02 0 0 0 10.86 0a4.08 4.08 0 0 0-2.64 1.36 3.8 3.8 0 0 0-.95 2.77 3.42 3.42 0 0 0 2.66-1.27Z" />
                </svg>
              </button>

              {/* Microsoft */}
              <button
                type="button"
                aria-label="Microsoft"
                onClick={() => alert(isArabic ? 'تسجيل الدخول عبر Microsoft يتطلب تفعيل OAuth في لوحة Supabase.' : 'Microsoft OAuth requires enabling in Supabase Dashboard.')}
                className="flex h-[42px] flex-1 items-center justify-center rounded-xl border border-zinc-700/60 bg-zinc-800 hover:bg-zinc-700 transition cursor-pointer"
              >
                <svg viewBox="0 0 16 16" className="w-3.5 h-3.5">
                  <path fill="#F24F23" d="M0 0h7.55v7.55H0z" />
                  <path fill="#7EBA03" d="M8.45 0H16v7.55H8.45z" />
                  <path fill="#3CA4EF" d="M0 8.45h7.55V16H0z" />
                  <path fill="#F9BA00" d="M8.45 8.45H16V16H8.45z" />
                </svg>
              </button>
            </div>

            {/* OR Divider */}
            <div className="relative my-4 flex items-center justify-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-zinc-800" />
              </div>
              <span className="relative bg-[#18181b] px-3 text-[11px] uppercase text-zinc-500 font-semibold tracking-wider">
                {isArabic ? 'أو' : 'OR'}
              </span>
            </div>

            {/* Main Form */}
            <form
              onSubmit={
                tab === 'signin' ? handleSignIn : tab === 'signup' ? handleSignUp : handleMagicLink
              }
              className="space-y-3"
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

              {tab !== 'magic' && (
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
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-shotbase-primary w-full h-[45px] rounded-xl font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 mt-1"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : tab === 'signin' ? (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>{isArabic ? 'تسجيل الدخول' : 'Sign In'}</span>
                  </>
                ) : tab === 'signup' ? (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>{isArabic ? 'إنشاء حساب جديد' : 'Create Account'}</span>
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4" />
                    <span>{isArabic ? 'إرسال الرابط السحري' : 'Send Magic Link'}</span>
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* Footer info */}
        <p className="text-[11px] text-zinc-500 text-center mt-6">
          {isArabic ? 'منصة cequ AI التعليمية الذكية — جميع الحقوق محفوظة' : 'cequ AI Study Platform — All rights reserved'}
        </p>
      </div>
    </div>
  );
};
