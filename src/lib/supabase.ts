import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_HISABIX_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_HISABIX_SUPABASE_ANON_KEY as string | undefined;
if (!url || !anon) throw new Error('Set VITE_HISABIX_SUPABASE_URL and VITE_HISABIX_SUPABASE_ANON_KEY in .env.local');

/**
 * Operators sign in to the Hisabix Supabase project (table `operators`).
 * When the ERP operator API exists, login moves there (see README "Roadmap").
 * Separate storage key so it never shares a session with anything else on the domain.
 */
export const supabase = createClient(url, anon, {
  auth: { storageKey: 'omni-admin-auth', persistSession: true, autoRefreshToken: true },
});
