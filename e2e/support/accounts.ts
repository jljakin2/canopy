import { randomUUID } from "node:crypto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "../../src/lib/supabase/database.types";

export type Client = SupabaseClient<Database>;

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run the tests with: pnpm local pnpm test:e2e`);
  return value;
}

/** The throwaway Supabase's address. Any other is refused: these tests make and delete accounts. */
export function localUrl(): string {
  const url = env("NEXT_PUBLIC_SUPABASE_URL");
  if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
    throw new Error("The tests only run against a throwaway Supabase on this machine: pnpm local pnpm test:e2e");
  }
  return url;
}

export const secretKey = () => env("SUPABASE_SECRET_KEY");

const client = (key: string): Client =>
  createClient<Database>(localUrl(), key, { auth: { persistSession: false, autoRefreshToken: false } });

/** Signed out. */
export const anonClient = () => client(env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"));

/** Past row-level security, to look at what is really there. */
export const adminClient = () => client(secretKey());

export type Account = { id: string; workspaceId: string; supabase: Client };

/** A new account, signed in, with the workspace the database made for it. */
export async function createAccount(): Promise<Account> {
  const credentials = { email: `canopy-e2e-${randomUUID()}@example.com`, password: randomUUID() };
  const made = await adminClient().auth.admin.createUser({ ...credentials, email_confirm: true });
  if (made.error) throw made.error;
  const supabase = anonClient();
  const { error } = await supabase.auth.signInWithPassword(credentials);
  if (error) throw error;
  const workspace = await supabase.from("workspaces").select("id").single();
  if (workspace.error) throw workspace.error;
  return { id: made.data.user.id, workspaceId: workspace.data.id, supabase };
}

/** Deletes the account and, with its workspace, every row it made. */
export async function deleteAccount(id: string) {
  const { error } = await adminClient().auth.admin.deleteUser(id);
  if (error) throw error;
}

/** The answer's data, or the database's own error as the test's failure. */
export function ok<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}
