import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://jwnmdlwxmpnhbhwrkudh.supabase.co';
const SECRET_KEY = 'sb_secret_Lg501_oMm_WUN_HMKHTAgA_nPionaaR';

function directSignupPlugin(): Plugin {
  return {
    name: 'direct-signup-plugin',
    configureServer(server) {
      server.middlewares.use('/api/signup', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', async () => {
          try {
            const { email, password, fullName } = JSON.parse(body || '{}');
            if (!email || !password) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'البريد الإلكتروني وكلمة المرور مطلوبة' }));
              return;
            }

            const supabase = createClient(SUPABASE_URL, SECRET_KEY, {
              auth: { persistSession: false },
            });

            const { data: listData } = await supabase.auth.admin.listUsers();
            const existing = listData?.users?.find(
              (u: any) => u.email?.toLowerCase() === email.trim().toLowerCase()
            );
            if (existing) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'هذا البريد الإلكتروني مسجل بالفعل مسبقاً. يرجى تسجيل الدخول مباشرة.' }));
              return;
            }

            const { data, error } = await supabase.auth.admin.createUser({
              email: email.trim(),
              password,
              email_confirm: true,
              user_metadata: {
                full_name: fullName?.trim() || email.split('@')[0],
              },
            });

            if (error) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: error.message }));
              return;
            }

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, user: data.user }));
          } catch (err: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err.message || 'Server error' }));
          }
        });
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    directSignupPlugin(),
    react(),
    tailwindcss(),
  ],
});
