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

const CACHED_USER_KEY = 'cequ_auth_user';

export const authService = {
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

    try {
      // 1. Primary: Direct instant registration via API endpoint (Creates confirmed account with 0 email required)
      try {
        const resp = await fetch('/api/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim(), password, fullName }),
        });

        if (resp.ok) {
          // Immediately log in with the new credentials to establish session
          const loginRes = await this.signInWithPassword(email, password);
          if (loginRes.success && loginRes.user) {
            return { success: true, user: loginRes.user };
          }
        } else {
          const errData = await resp.json().catch(() => null);
          if (errData?.error) {
            return { success: false, error: errData.error };
          }
        }
      } catch {
        // Fallback to client SDK if API route is unreachable
      }

      // 2. Fallback to standard Supabase Client SDK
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
        return { success: false, error: error.message };
      }

      if (data.user && (!data.user.identities || data.user.identities.length === 0)) {
        return {
          success: false,
          error: 'هذا البريد مسجل بالفعل في المنصة مسبقاً! يرجى الانتقال إلى تبويب تسجيل الدخول.',
        };
      }

      // Automatically sign in to get active session
      const loginRes = await this.signInWithPassword(email, password);
      if (loginRes.success && loginRes.user) {
        return { success: true, user: loginRes.user };
      }

      if (data.user) {
        const mapped = mapSupabaseUser(data.user) || undefined;
        if (mapped) {
          this.setCachedUser(mapped);
        }
        return {
          success: true,
          user: mapped,
        };
      }

      return {
        success: true,
        user: undefined,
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
    this.clearCachedUser();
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
   * Ensures the user remains signed in and is ONLY logged out on explicit SIGNED_OUT event.
   */
  onAuthStateChange(callback: (user: AuthUser | null) => void): () => void {
    const client = getSupabaseClient();
    if (!client) {
      return () => {};
    }

    const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        this.clearCachedUser();
        callback(null);
      } else if (session?.user) {
        const mapped = mapSupabaseUser(session.user);
        if (mapped) {
          this.setCachedUser(mapped);
          callback(mapped);
        }
      } else if (event === 'INITIAL_SESSION' && !session) {
        // If initial check has no session and no cached user, then callback null
        const cached = this.getCachedUser();
        if (!cached) {
          callback(null);
        }
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  },
};
