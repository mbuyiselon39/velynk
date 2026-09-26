import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/**
 * Velynk runs in two modes:
 *  - "Connected" mode: VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are set
 *    (e.g. via Cloudflare Pages environment variables). Full multi-tenant
 *    auth + Postgres persistence with Row Level Security is used.
 *  - "Local" mode: no env vars configured. The app runs 100% offline using
 *    localStorage only, exactly as a privacy-first local tool should.
 *
 * This lets the exact same codebase ship as a zero-backend privacy tool
 * AND a production-grade authenticated SaaS, depending on deployment.
 */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient<Database> | null = isSupabaseConfigured
  ? createClient<Database>(supabaseUrl as string, supabaseAnonKey as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
