import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, AlertCircle, Loader2, LogIn, UserPlus, Mail, Globe, Sparkles } from 'lucide-react';
import { CequLogo } from '../CequLogo';
import { authService, AuthUser } from '../../services/authService';

interface AuthPageProps {
  onSuccess: (user: AuthUser) => void;
  onContinueAsGuest: () => void;
  language: 'en' | 'ar';
  onToggleLanguage: () => void;
}

type AuthTab = 'signin' | 'signup' | 'magic';

export const AuthPage: React.FC<AuthPageProps> = ({
  onSuccess,
  onContinueAsGuest,
  language,
  onToggleLanguage,
}) => {
  const isArabic = language === 'ar';
  const [tab, setTab] = useState<AuthTab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [signupSuccess, setSignupSuccess] = useState(false);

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
      dir={isArabic ? 'rtl' : 'ltr'}
      className="min-h-[100dvh] w-full bg-[#09090b] text-white flex flex-col justify-between items-center p-4 sm:p-6 relative font-sans overflow-x-hidden selection:bg-sky-500/30 selection:text-sky-300"
    >
      {/* Ambient Lighting & Glow Background */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[380px] bg-sky-500/15 blur-[130px] rounded-full pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-[500px] h-[320px] bg-indigo-500/10 blur-[140px] rounded-full pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(#ffffff0a_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />

      {/* Top Bar: Language & Guest Mode Link */}
      <div className="w-full max-w-5xl flex items-center justify-between z-10 pt-2">
        <button
          onClick={onToggleLanguage}
          title={isArabic ? 'Switch to English' : 'التحويل للعربية'}
          className="h-8 px-2.5 flex items-center gap-1.5 rounded-lg text-xs font-medium border border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 text-zinc-300 hover:text-white transition-colors cursor-pointer backdrop-blur-xs"
        >
          <Globe className="w-3.5 h-3.5 text-zinc-400" />
          <span>{isArabic ? 'English' : 'العربية'}</span>
        </button>

        <button
          type="button"
          onClick={onContinueAsGuest}
          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors py-1.5 px-3 rounded-lg hover:bg-white/5 cursor-pointer backdrop-blur-xs"
        >
          <span>{isArabic ? 'المتابعة كزائر (بدون حساب)' : 'Continue as Guest'}</span>
          {isArabic ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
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
            : tab === 'signup'
            ? (isArabic ? 'إنشاء حساب جديد' : 'Create a new account')
            : (isArabic ? 'تسجيل دخول برابط سحري' : 'Passwordless Magic Sign In')}
        </h1>

        {/* Subtitle */}
        <p className="text-xs text-zinc-400 mb-6 leading-relaxed max-w-[340px]">
          {isArabic
            ? 'احفظ محاضراتك وملخصاتك واختباراتك وادخل من أي جهاز وشاركها مع أصدقائك.'
            : 'Access your lecture notebooks, generated quizzes, and study planner across all your devices.'}
        </p>

        {/* Segmented Mode Switcher (Sign In / Sign Up / Magic Link) */}
        <div className="grid grid-cols-3 gap-1 w-full bg-zinc-900/90 p-1 rounded-xl border border-zinc-800 mb-6">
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
            {isArabic ? 'إنشاء حساب' : 'Sign Up'}
          </button>
          <button
            type="button"
            onClick={() => { setTab('magic'); resetState(); }}
            className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
              tab === 'magic'
                ? 'bg-zinc-800 text-white shadow-xs'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {isArabic ? 'رابط سحري' : 'Magic Link'}
          </button>
        </div>

        {/* Error Notification */}
        {errorMsg && (
          <div className="w-full mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2 text-start">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400" />
            <span className="leading-relaxed">{errorMsg}</span>
          </div>
        )}

        {/* Magic Link Sent Confirmation */}
        {magicLinkSent ? (
          <div className="w-full p-5 rounded-xl bg-zinc-900/80 border border-zinc-800 text-center animate-fade-in space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <h4 className="text-sm font-semibold text-white">
              {isArabic ? 'تفقد بريدك الإلكتروني' : 'Check your email inbox'}
            </h4>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {isArabic
                ? `أرسلنا رابط تسجيل دخول آمن وفوري إلى ${email}. اضغط عليه للدخول فوراً دون كلمة مرور.`
                : `We sent a secure magic link to ${email}. Click it to sign in instantly.`}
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
              {isArabic ? 'تم إنشاء الحساب بنجاح!' : 'Account Created Successfully!'}
            </h4>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {isArabic
                ? `تم إرسال رسالة تأكيد إلى ${email}. يرجى تفعيل حسابك من البريد ثم تسجيل الدخول.`
                : `A confirmation link was sent to ${email}. Please check your inbox to activate.`}
            </p>
            <button
              type="button"
              onClick={() => { setTab('signin'); resetState(); }}
              className="btn-shotbase-primary w-full py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
            >
              {isArabic ? 'الذهاب لتسجيل الدخول' : 'Go to Sign In'}
            </button>
          </div>
        ) : (
          <form
            onSubmit={
              tab === 'signin' ? handleSignIn : tab === 'signup' ? handleSignUp : handleMagicLink
            }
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
                {tab === 'signin' && (
                  <div className="flex justify-between items-center text-[11px] pt-1.5 px-1">
                    <button
                      type="button"
                      onClick={() => { setTab('magic'); resetState(); }}
                      className="text-[#00bcff] hover:underline cursor-pointer"
                    >
                      {isArabic ? 'نسيت كلمة المرور؟ الدخول برابط سحري ←' : 'Forgot password? Sign in with Magic Link →'}
                    </button>
                  </div>
                )}
              </div>
            )}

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
              ) : tab === 'signup' ? (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>{isArabic ? 'إنشاء الحساب' : 'Create Account'}</span>
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4" />
                  <span>{isArabic ? 'إرسال الرابط السحري' : 'Send Magic Link'}</span>
                </>
              )}
            </button>

            {/* Quick Guest Enter Link */}
            <div className="pt-3">
              <button
                type="button"
                onClick={onContinueAsGuest}
                className="text-xs text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                {isArabic ? 'أو تجربة المنصة مباشرة كزائر ←' : 'Or try platform as a guest →'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Footer Info */}
      <div className="w-full max-w-5xl text-center text-xs text-zinc-500 z-10 pb-2">
        © {new Date().getFullYear()} cequ AI — {isArabic ? 'جميع الحقوق محفوظة' : 'All rights reserved'}
      </div>
    </div>
  );
};
