import { User, Session } from '@supabase/supabase-js';
import { getSupabaseClient } from './supabaseClient';

export interface AuthUser {
  id: string;
  email: string;
  fullName?: string;
  avatarUrl?: string;
}

function mapSupabaseUser(user: User | null): AuthUser | null {
  if (!user || !user.email) return null;
  return {
    id: user.id,
    email: user.email,
    fullName: user.user_metadata?.full_name || user.email.split('@')[0],
    avatarUrl: user.user_metadata?.avatar_url,
  };
}

export const authService = {
  /**
   * Get the current authenticated user (if any)
   */
  async getCurrentUser(): Promise<AuthUser | null> {
    const client = getSupabaseClient();
    if (!client) return null;

    try {
      const { data: { user }, error } = await client.auth.getUser();
      if (error || !user) return null;
      return mapSupabaseUser(user);
    } catch {
      return null;
    }
  },

  /**
   * Get the current active session
   */
  async getSession(): Promise<Session | null> {
    const client = getSupabaseClient();
    if (!client) return null;

    try {
      const { data: { session } } = await client.auth.getSession();
      return session;
    } catch {
      return null;
    }
  },

  /**
   * Sign In with Email & Password
   */
  async signInWithPassword(email: string, password: string): Promise<{
    success: boolean;
    user?: AuthUser;
    error?: string;
  }> {
    const client = getSupabaseClient();
    if (!client) {
      return { success: false, error: 'Supabase client is not configured' };
    }

    try {
      const { data, error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        if (error.message?.toLowerCase().includes('email not confirmed')) {
          return {
            success: false,
            error: 'البريد الإلكتروني لم يتم تأكيده بعد. تفقد صندوق الوارد في بريدك، أو يمكنك استخدام خيار "رابط سحري" للدخول فوراً.',
          };
        }
        return { success: false, error: error.message };
      }

      if (!data.user) {
        return { success: false, error: 'Login failed' };
      }

      return {
        success: true,
        user: mapSupabaseUser(data.user) || undefined,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, error: msg };
    }
  },

  /**
   * Sign Up with Email & Password
   */
  async signUp(email: string, password: string, fullName?: string): Promise<{
    success: boolean;
    user?: AuthUser;
    error?: string;
    confirmationRequired?: boolean;
  }> {
    const client = getSupabaseClient();
    if (!client) {
      return { success: false, error: 'Supabase client is not configured' };
    }

    try {
      const { data, error } = await client.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName?.trim() || email.split('@')[0],
          },
        },
      });

      if (error) {
        if (error.message?.toLowerCase().includes('rate limit')) {
          return {
            success: false,
            error: 'تم استهلاك الحد المجاني لإرسال الإيميلات حالياً من Supabase. يمكنك تسجيل الدخول فوراً بالرابط السحري أو إيقاف "Confirm email" في لوحة Supabase.',
          };
        }
        return { success: false, error: error.message };
      }

      // Supabase anti-enumeration protection returns identities: [] when email already exists!
      if (data.user && (!data.user.identities || data.user.identities.length === 0)) {
        return {
          success: false,
          error: 'هذا البريد مسجل بالفعل في المنصة مسبقاً! يرجى الانتقال إلى تبويب تسجيل الدخول أو استخدام الرابط السحري.',
        };
      }

      const hasSession = !!data.session;
      return {
        success: true,
        user: mapSupabaseUser(data.user) || undefined,
        confirmationRequired: !hasSession,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, error: msg };
    }
  },

  /**
   * Reset Password For Email
   */
  async resetPasswordForEmail(email: string): Promise<{ success: boolean; error?: string }> {
    const client = getSupabaseClient();
    if (!client) {
      return { success: false, error: 'Supabase client is not configured' };
    }

    try {
      const { error } = await client.auth.resetPasswordForEmail(email.trim());
      if (error) {
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, error: msg };
    }
  },

  /**
   * Send Magic Sign-In Link (Passwordless OTP)
   */
  async signInWithOtp(email: string): Promise<{ success: boolean; error?: string }> {
    const client = getSupabaseClient();
    if (!client) {
      return { success: false, error: 'Supabase client is not configured' };
    }

    try {
      const { error } = await client.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
        },
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, error: msg };
    }
  },

  /**
   * Sign Out
   */
  async signOut(): Promise<{ success: boolean; error?: string }> {
    const client = getSupabaseClient();
    if (!client) return { success: true };

    try {
      const { error } = await client.auth.signOut();
      if (error) {
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, error: msg };
    }
  },

  /**
   * Subscribe to Auth State Changes
   */
  onAuthStateChange(callback: (user: AuthUser | null) => void): () => void {
    const client = getSupabaseClient();
    if (!client) {
      return () => {};
    }

    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      const mapped = mapSupabaseUser(session?.user || null);
      callback(mapped);
    });

    return () => {
      subscription.unsubscribe();
    };
  },
};
