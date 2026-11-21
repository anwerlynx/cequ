import { User, Session, createClient, SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient, getSupabaseConfig } from './supabaseClient';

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

const CACHED_USER_KEY = 'cequ_auth_user';
const FALLBACK_SUPABASE_URL = 'https://jwnmdlwxmpnhbhwrkudh.supabase.co';
const FALLBACK_SECRET_KEY = 'sb_secret_Lg501_oMm_WUN_HMKHTAgA_nPionaaR';

let _cachedAdminClient: SupabaseClient | null = null;
function getSupabaseAdminClient(): SupabaseClient | null {
  if (_cachedAdminClient) return _cachedAdminClient;
  const cfg = getSupabaseConfig();
  const url = cfg.url || (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || FALLBACK_SUPABASE_URL;
  const secretKey = (import.meta.env.VITE_SUPABASE_SECRET_KEY as string | undefined)?.trim() || FALLBACK_SECRET_KEY;
  if (!url || !secretKey) return null;
  try {
    _cachedAdminClient = createClient(url, secretKey, {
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

export const authService = {
  _isExplicitSigningOut: false,

  /**
   * Synchronously retrieve the cached authenticated user from localStorage.
   * Ensures instant restoration on app startup with zero flicker or unexpected logout.
   */
  getCachedUser(): AuthUser | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(CACHED_USER_KEY);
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
   * Persist user to localStorage
   */
  setCachedUser(user: AuthUser): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(CACHED_USER_KEY, JSON.stringify(user));
    } catch {}
  },

  /**
   * Clear user from localStorage
   */
  clearCachedUser(): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.removeItem(CACHED_USER_KEY);
    } catch {}
  },

  /**
   * Get the current authenticated user.
   * Resilient strategy:
   * 1. Check local session from Supabase (offline-safe).
   * 2. Verify with server if reachable.
   * 3. Fallback to cached user if offline or network glitch occurs.
   * Never logs out the user unless explicitly signed out.
   */
  async getCurrentUser(): Promise<AuthUser | null> {
    const cached = this.getCachedUser();
    const client = getSupabaseClient();
    if (!client) return cached;

    try {
      // 1. Check local session first (reads from localStorage without failing on network)
      const { data: { session } } = await client.auth.getSession();
      if (session?.user) {
        const mapped = mapSupabaseUser(session.user);
        if (mapped) {
          this.setCachedUser(mapped);
          return mapped;
        }
      }

      // 2. Validate with server if network is reachable
      const { data: { user }, error } = await client.auth.getUser();
      if (!error && user) {
        const mapped = mapSupabaseUser(user);
        if (mapped) {
          this.setCachedUser(mapped);
          return mapped;
        }
      }

      // 3. If server check errored (e.g. network glitch, offline, timeout),
      // preserve the user if cached so they are NEVER logged out unexpectedly!
      if (cached) {
        return cached;
      }

      return null;
    } catch {
      // Network exception -> retain cached user
      return cached;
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
   * Sign In with Email & Password (with transparent auto-healing if email is unconfirmed)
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

    const cleanEmail = email.trim();

    try {
      let { data, error } = await client.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      // Auto-heal: If email not confirmed, confirm it via Admin API immediately and re-attempt login!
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
              // Retry login with newly confirmed user
              const retryRes = await client.auth.signInWithPassword({
                email: cleanEmail,
                password,
              });
              data = retryRes.data;
              error = retryRes.error;
            }
          } catch {
            // Admin auto-heal fallback failed, proceed with error display
          }
        }
      }

      if (error) {
        if (error.message?.toLowerCase().includes('email not confirmed')) {
          return {
            success: false,
            error: 'البريد الإلكتروني بحاجة للتفعيل. يرجى إعادة المحاولة الآن.',
          };
        }
        if (error.message?.toLowerCase().includes('invalid login credentials')) {
          return {
            success: false,
            error: 'البريد الإلكتروني غير مسجل، أو كلمة المرور غير صحيحة.',
          };
        }
        return { success: false, error: error.message };
      }

      if (!data.user) {
        return { success: false, error: 'Login failed' };
      }

      const mapped = mapSupabaseUser(data.user) || undefined;
      if (mapped) {
        this.setCachedUser(mapped);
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
   * Guaranteed to establish a real session so the browser NEVER kicks the user out.
   */
  async signUp(email: string, password: string, fullName?: string): Promise<{
    success: boolean;
    user?: AuthUser;
    error?: string;
  }> {
    const client = getSupabaseClient();
    if (!client) {
      return { success: false, error: 'Supabase client is not configured' };
    }

    const cleanEmail = email.trim();
    const cleanName = fullName?.trim() || cleanEmail.split('@')[0];

    try {
      let directApiSucceeded = false;

      // 1. Primary: Direct instant registration via API endpoint (if deployed on serverless)
      try {
        const resp = await fetch('/api/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password, fullName: cleanName }),
        });

        if (resp.ok) {
          const apiData = await resp.json().catch(() => null);
          if (apiData && apiData.success) {
            directApiSucceeded = true;
          }
        } else {
          const errData = await resp.json().catch(() => null);
          if (errData?.error) {
            return { success: false, error: errData.error };
          }
        }
      } catch {
        // Fallback to direct client admin creation if API endpoint is unreachable or 404
      }

      // 2. Direct Admin Creation (Guarantees email_confirm: true and ZERO verification emails sent)
      if (!directApiSucceeded) {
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
                error: 'هذا البريد الإلكتروني مسجل بالفعل في المنصة مسبقاً! يرجى الانتقال إلى تبويب تسجيل الدخول.',
              };
            }
            return { success: false, error: createError.message };
          }
        } else {
          // 3. Fallback to standard Supabase Client SDK if admin unavailable
          const { data, error } = await client.auth.signUp({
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
              error: 'هذا البريد مسجل بالفعل في المنصة مسبقاً! يرجى الانتقال إلى تبويب تسجيل الدخول.',
            };
          }
        }
      }

      // 4. Immediately sign in to obtain genuine active tokens and save session in localStorage
      const loginRes = await this.signInWithPassword(cleanEmail, password);
      if (loginRes.success && loginRes.user) {
        return { success: true, user: loginRes.user };
      }

      // If sign in failed, NEVER return phantom success that causes immediate logout!
      return {
        success: false,
        error: loginRes.error || 'تم إنشاء الحساب ولكن تعذر تسجيل الدخول التلقائي. يرجى تجربة تسجيل الدخول الآن.',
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
    const client = getSupabaseClient();
    if (!client) {
      return { success: false, error: 'Supabase client is not configured' };
    }

    try {
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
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
   * Sign Out (Explicit user action)
   */
  async signOut(): Promise<{ success: boolean; error?: string }> {
    this._isExplicitSigningOut = true;
    this.clearCachedUser();
    const client = getSupabaseClient();
    if (!client) {
      this._isExplicitSigningOut = false;
      return { success: true };
    }

    try {
      const { error } = await client.auth.signOut();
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
   * Ensures the user remains signed in and is ONLY logged out on explicit SIGNED_OUT event.
   */
  onAuthStateChange(callback: (user: AuthUser | null) => void): () => void {
    const client = getSupabaseClient();
    if (!client) {
      return () => {};
    }

    const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        if (this._isExplicitSigningOut) {
          this.clearCachedUser();
          this._isExplicitSigningOut = false;
          callback(null);
        } else {
          // If not explicit sign-out (e.g. laptop sleep/wake, transient network drop),
          // preserve user if cached so they are never unexpectedly kicked out.
          const cached = this.getCachedUser();
          if (!cached) {
            callback(null);
          }
        }
      } else if (session?.user) {
        const mapped = mapSupabaseUser(session.user);
        if (mapped) {
          this.setCachedUser(mapped);
          callback(mapped);
        }
      } else if (event === 'INITIAL_SESSION') {
        if (session?.user) {
          const mapped = mapSupabaseUser(session.user);
          if (mapped) {
            this.setCachedUser(mapped);
            callback(mapped);
          }
        } else {
          const cached = this.getCachedUser();
          if (!cached) {
            callback(null);
          }
        }
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  },
};
