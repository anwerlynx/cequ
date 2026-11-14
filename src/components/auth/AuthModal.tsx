import React, { useState } from 'react';
import { X, CheckCircle2, AlertCircle, ArrowLeft, ArrowRight, Sparkles, Loader2, LogIn, UserPlus, Mail } from 'lucide-react';
import { CequLogo } from '../CequLogo';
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
          <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-white/10 flex items-center justify-center p-2 shadow-lg">
            <CequLogo className="w-full h-full text-white drop-shadow-[0_0_10px_rgba(0,188,255,0.4)]" />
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
