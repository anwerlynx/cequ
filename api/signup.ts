import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://jwnmdlwxmpnhbhwrkudh.supabase.co';
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY || 'sb_secret_Lg501_oMm_WUN_HMKHTAgA_nPionaaR';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const { email, password, fullName } = body || {};

    if (!email || !password) {
      return res.status(400).json({ error: 'البريد الإلكتروني وكلمة المرور مطلوبة' });
    }

    const supabase = createClient(SUPABASE_URL, SECRET_KEY, {
      auth: { persistSession: false },
    });

    // Check if user already exists
    const { data: listData } = await supabase.auth.admin.listUsers();
    const existing = listData?.users?.find(
      (u: any) => u.email?.toLowerCase() === email.trim().toLowerCase()
    );
    if (existing) {
      return res.status(400).json({
        error: 'هذا البريد الإلكتروني مسجل بالفعل مسبقاً. يرجى التوجه لتبويب تسجيل الدخول.',
      });
    }

    // Create user directly in database with email_confirm: true
    // Zero email confirmation sent, confirmed immediately!
    const { data, error } = await supabase.auth.admin.createUser({
      email: email.trim(),
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName?.trim() || email.split('@')[0],
      },
    });

    if (error) {
      return res.status(400).json({ error: error.message });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: data.user.id,
        email: data.user.email,
        fullName: data.user.user_metadata?.full_name,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Server error' });
  }
}
