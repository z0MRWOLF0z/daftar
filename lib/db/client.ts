// Server-only Supabase client. Never imported from client components.
import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database";

let client: SupabaseClient<Database, "public"> | null = null;

export function getDb() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Configuration Supabase manquante : définissez SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY.",
    );
  }
  if (!client) {
    client = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}