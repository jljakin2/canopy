import type { PostgrestError } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";

import type { Result } from "./types";

/** A write that went through. Every page is read again: most writes show in several places. */
export function saved<T>(value: T): Result<T> {
  revalidatePath("/", "layout");
  return { ok: true, value };
}

/** Someone, or another tab, got there first. Nothing was written. The page is read again, so that it shows what is there now. */
export function changedElsewhere(): Result<never> {
  revalidatePath("/", "layout");
  return { ok: false, error: "That didn't save: this was changed elsewhere after you opened it. What you wrote is still here." };
}

export const alreadySaved: Result<never> = {
  ok: false,
  error: "This was already saved, with something different in it. Reload to see what was saved.",
  earlier: true,
};

/** A write the database refused, in words for the person. `refused` is what to say when a rule stopped it. */
export function failed(error: PostgrestError, refused = "That didn't save. Check what you wrote and try again."): Result<never> {
  if (error.code === "PT409") {
    return { ok: false, error: "This principle was reworded since you opened it. Reload to see the new wording." };
  }
  if (error.code === "PT404") return { ok: false, error: "This is no longer here. It may have been deleted." };
  // The same id or question, already written with something else in it.
  if (error.code === "PT412") {
    return alreadySaved;
  }
  // It points at a row that is gone. Deleting a row that others point at has the same code, and is `refused`.
  if (error.code === "23503" && !error.details?.includes("still referenced")) {
    return { ok: false, error: "That didn't save: something it refers to has been deleted. Reload and try again." };
  }
  // Class 23: a rule about what a row may hold.
  if (error.code?.startsWith("23")) return { ok: false, error: refused };
  console.error("A write failed", error.code);
  return { ok: false, error: "That didn't save. Try again." };
}
