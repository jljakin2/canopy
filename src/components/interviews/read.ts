import { everyPage } from "@/lib/data/every-page";
import type { Client } from "@/lib/supabase/server";

/** Every customer company, the first added first, as the way one is picked by name must agree on. */
export function readCompanies(supabase: Client): Promise<{ id: string; name: string }[]> {
  return everyPage((from, to) =>
    supabase.from("accounts").select("id, name").order("created_at").order("id").range(from, to),
  );
}

/** The names to pick from. */
export function companyNames(companies: { name: string }[]): string[] {
  return [...new Set(companies.map(({ name }) => name))].sort((a, b) => a.localeCompare(b));
}
