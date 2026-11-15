import { User, Session } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

const CACHED_USER_KEY = 'cequ_auth_user';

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
   * Retrieve cached authenticated user from AsyncStorage
   */
  async getCachedUser(): Promise<AuthUser | null> {
    try {
      const raw = await AsyncStorage.getItem(CACHED_USER_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.id && parsed.email) {
        return parsed as AuthUser;
      }
      return null;
    } catch {
      return null;
    }
  },

  /**
   * Persist user to AsyncStorage
   */
  async setCachedUser(user: AuthUser): Promise<void> {
    try {
      await AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(user));
    } catch {}
  },

  /**
   * Clear user from AsyncStorage
   */
  async clearCachedUser(): Promise<void> {
    try {
      await AsyncStorage.removeItem(CACHED_USER_KEY);
    } catch {}
  },

  /**
   * Get current authenticated user (resilient against network drops)
   */
  async getCurrentUser(): Promise<AuthUser | null> {
    const cached = await this.getCachedUser();
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user) {
        const mapped = mapSupabaseUser(session.user);
        if (mapped) {
          await this.setCachedUser(mapped);
          return mapped;
        }
      }

      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();
      if (!error && user) {
        const mapped = mapSupabaseUser(user);
        if (mapped) {
          await this.setCachedUser(mapped);
          return mapped;
        }
      }

      return cached;
    } catch {
      return cached;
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

      const mapped = mapSupabaseUser(data.user) || undefined;
      if (mapped) {
        await this.setCachedUser(mapped);
      }

      return {
        success: true,
        user: mapped,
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
        const mapped = mapSupabaseUser(data.user) || undefined;
        if (mapped) {
          await this.setCachedUser(mapped);
        }
        return {
          success: true,
          user: mapped,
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
    await this.clearCachedUser();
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
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_OUT') {
        await this.clearCachedUser();
        callback(null);
      } else if (session?.user) {
        const mapped = mapSupabaseUser(session.user);
        if (mapped) {
          await this.setCachedUser(mapped);
          callback(mapped);
        }
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  },
};
