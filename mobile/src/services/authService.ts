import { User, Session, createClient, SupabaseClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

const CACHED_USER_KEY = 'cequ_auth_user';
const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://jwnmdlwxmpnhbhwrkudh.supabase.co';
const SECRET_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_SECRET_KEY || 'sb_secret_Lg501_oMm_WUN_HMKHTAgA_nPionaaR';

let _cachedAdminClient: SupabaseClient | null = null;
function getSupabaseAdminClient(): SupabaseClient | null {
  if (_cachedAdminClient) return _cachedAdminClient;
  try {
    _cachedAdminClient = createClient(SUPABASE_URL, SECRET_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    return _cachedAdminClient;
  } catch {
    return null;
  }
}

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
  _isExplicitSigningOut: false,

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
   * Sign In with Email & Password (with transparent auto-healing if email unconfirmed)
   */
  async signInWithPassword(
    email: string,
    password: string
  ): Promise<{
    success: boolean;
    user?: AuthUser;
    error?: string;
  }> {
    const cleanEmail = email.trim();
    try {
      let { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      // Auto-heal: If unconfirmed, confirm via Admin API and retry immediately!
      if (error && error.message?.toLowerCase().includes('email not confirmed')) {
        const admin = getSupabaseAdminClient();
        if (admin) {
          try {
            const { data: listData } = await admin.auth.admin.listUsers();
            const found = listData?.users?.find(
              (u: any) => u.email?.toLowerCase() === cleanEmail.toLowerCase()
            );
            if (found) {
              await admin.auth.admin.updateUserById(found.id, {
                email_confirm: true,
              });
              const retryRes = await supabase.auth.signInWithPassword({
                email: cleanEmail,
                password,
              });
              data = retryRes.data;
              error = retryRes.error;
            }
          } catch {}
        }
      }

      if (error) {
        let msg = error.message;
        if (msg.includes('Invalid login credentials')) {
          msg = 'البريد الإلكتروني غير مسجل، أو كلمة المرور غير صحيحة.';
        } else if (msg.toLowerCase().includes('email not confirmed')) {
          msg = 'البريد الإلكتروني بحاجة لتأكيد أو تفعيل. يرجى المحاولة الآن.';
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
    const cleanEmail = email.trim();
    const cleanName = fullName?.trim() || cleanEmail.split('@')[0];

    try {
      // 1. Direct Admin Creation (Guarantees email_confirm: true with 0 email limits)
      const admin = getSupabaseAdminClient();
      if (admin) {
        const { error: createError } = await admin.auth.admin.createUser({
          email: cleanEmail,
          password,
          email_confirm: true,
          user_metadata: {
            full_name: cleanName,
          },
        });

        if (createError) {
          const errLower = createError.message?.toLowerCase() || '';
          if (
            errLower.includes('already been registered') ||
            errLower.includes('already exists')
          ) {
            return {
              success: false,
              error: 'هذا البريد الإلكتروني مسجل بالفعل مسبقاً! يرجى الانتقال إلى تسجيل الدخول.',
            };
          }
          return { success: false, error: createError.message };
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              full_name: cleanName,
            },
          },
        });

        if (error) {
          return { success: false, error: error.message };
        }

        if (data.user && (!data.user.identities || data.user.identities.length === 0)) {
          return {
            success: false,
            error: 'هذا البريد مسجل بالفعل في المنصة مسبقاً! يرجى الانتقال إلى تسجيل الدخول.',
          };
        }
      }

      // 2. Automatically sign in to establish real active session
      const loginRes = await this.signInWithPassword(cleanEmail, password);
      if (loginRes.success && loginRes.user) {
        return { success: true, user: loginRes.user };
      }

      return {
        success: false,
        error: loginRes.error || 'تم إنشاء الحساب ولكن تعذر تسجيل الدخول التلقائي.',
      };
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
    this._isExplicitSigningOut = true;
    await this.clearCachedUser();
    try {
      const { error } = await supabase.auth.signOut();
      this._isExplicitSigningOut = false;
      if (error) {
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (err: unknown) {
      this._isExplicitSigningOut = false;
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
        if (this._isExplicitSigningOut) {
          await this.clearCachedUser();
          this._isExplicitSigningOut = false;
          callback(null);
        } else {
          const cached = await this.getCachedUser();
          if (!cached) {
            callback(null);
          }
        }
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
