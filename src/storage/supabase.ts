import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { AppDataDocument } from "../types";
import { parseAppDataDocument } from "../types";

/**
 * Supabase project URL from dashboard (Settings → API).
 * Injected at build time via Vite env.
 */
export function getSupabaseUrl(): string | undefined {
  const v = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  return v && v.trim().length > 0 ? v.trim() : undefined;
}

export function getSupabaseAnonKey(): string | undefined {
  const v = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  return v && v.trim().length > 0 ? v.trim() : undefined;
}

/**
 * Browser Supabase client. Returns null when env is missing (no hard dependency at runtime config).
 * Auth: use supabase.auth for signIn / session — reserved for SaaS.
 */
export function createSupabaseBrowserClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const key = getSupabaseAnonKey();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
}

/**
 * Row shape for table `user_data` (one JSON document per authenticated user).
 *
 * Suggested SQL (run in Supabase SQL editor, adjust RLS for your product):
 *
 * create table public.user_data (
 *   id uuid primary key default gen_random_uuid(),
 *   user_id uuid not null references auth.users (id) on delete cascade,
 *   data jsonb not null,
 *   created_at timestamptz not null default now(),
 *   updated_at timestamptz not null default now(),
 *   unique (user_id)
 * );
 *
 * alter table public.user_data enable row level security;
 *
 * create policy "Users read own row"
 *   on public.user_data for select
 *   using (auth.uid() = user_id);
 *
 * create policy "Users upsert own row"
 *   on public.user_data for insert
 *   with check (auth.uid() = user_id);
 *
 * create policy "Users update own row"
 *   on public.user_data for update
 *   using (auth.uid() = user_id);
 */

export class SupabaseUserDataStorage {
  constructor(private readonly client: SupabaseClient) {}

  async hasSession(): Promise<boolean> {
    const { data } = await this.client.auth.getSession();
    return Boolean(data.session?.user);
  }

  async getData(): Promise<AppDataDocument> {
    const { data: sessionData, error: sessionError } = await this.client.auth.getSession();
    if (sessionError) throw sessionError;
    const user = sessionData.session?.user;
    if (!user) throw new Error("NO_SUPABASE_SESSION");

    const { data, error } = await this.client
      .from("user_data")
      .select("data")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) throw error;
    if (!data?.data) throw new Error("NO_REMOTE_ROW");

    return parseAppDataDocument(data.data as unknown);
  }

  async saveData(doc: AppDataDocument): Promise<void> {
    const { data: sessionData, error: sessionError } = await this.client.auth.getSession();
    if (sessionError) throw sessionError;
    const user = sessionData.session?.user;
    if (!user) throw new Error("NO_SUPABASE_SESSION");

    const payload = {
      user_id: user.id,
      data: doc,
      updated_at: new Date().toISOString(),
    };

    const { error } = await this.client.from("user_data").upsert(payload, {
      onConflict: "user_id",
    });
    if (error) throw error;
  }
}
