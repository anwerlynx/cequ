import { User, Session } from '@supabase/supabase-js';
import { supabase } from './supabase';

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
   * Get current authenticated user
   */
  async getCurrentUser(): Promise<AuthUser | null> {
    try {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();
      if (error || !user) return null;
      return mapSupabaseUser(user);
    } catch {
      return null;
    }
  },

  /**
   * Get current active session
   */
  async getSession(): Promise<Session | null> {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      return session;
    } catch {
      return null;
    }
  },

  /**
   * Sign In with Email & Password
   */
  async signInWithPassword(
    email: string,
    password: string
  ): Promise<{
    success: boolean;
    user?: AuthUser;
    error?: string;
  }> {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        let msg = error.message;
        if (msg.includes('Invalid login credentials')) {
          msg = 'البريد الإلكتروني غير مسجل، أو كلمة المرور غير صحيحة.';
        } else if (msg.toLowerCase().includes('email not confirmed')) {
          msg = 'البريد الإلكتروني بحاجة لتأكيد أو تفعيل.';
        }
        return { success: false, error: msg };
      }

      if (!data.user) {
        return { success: false, error: 'تعذر تسجيل الدخول' };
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
   * Sign Up with Email & Password (Zero Email Confirmation, Instant Active Account)
   */
  async signUp(
    email: string,
    password: string,
    fullName?: string
  ): Promise<{
    success: boolean;
    user?: AuthUser;
    error?: string;
  }> {
    try {
      // 1. Sign up user via Supabase
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName?.trim() || email.split('@')[0],
          },
        },
      });

      if (error) {
        return { success: false, error: error.message };
      }

      // 2. Automatically sign in to establish active session
      const loginRes = await this.signInWithPassword(email, password);
      if (loginRes.success && loginRes.user) {
        return { success: true, user: loginRes.user };
      }

      if (data.user) {
        return {
          success: true,
          user: mapSupabaseUser(data.user) || undefined,
        };
      }

      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, error: msg };
    }
  },

  /**
   * Sign In with Google OAuth
   */
  async signInWithGoogle(): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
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
    try {
      const { error } = await supabase.auth.signOut();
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
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const mapped = mapSupabaseUser(session?.user || null);
      callback(mapped);
    });

    return () => {
      subscription.unsubscribe();
    };
  },
};
