"use client";

import { unstable_rethrow } from "next/navigation";
import { useCallback, useSyncExternalStore } from "react";

import { noAnswer } from "@/lib/data/no-answer";
import type { Result } from "@/lib/data/types";

// What someone is typing, kept in the tab until it is saved, so a reload or a
// failed save never loses it.

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The words under a key, or null when nothing is being written there. */
export function useDraft(key: string): [string | null, (text: string | null) => void] {
  const text = useSyncExternalStore(
    subscribe,
    () => readDraft(key),
    () => null,
  );
  const write = useCallback((next: string | null) => writeDraft(key, next), [key]);
  return [text, write];
}

export const readDraft = (key: string) => sessionStorage.getItem(key);

export function writeDraft(key: string, text: string | null) {
  if (text === null) sessionStorage.removeItem(key);
  else sessionStorage.setItem(key, text);
  listeners.forEach((listener) => listener());
}

/** Puts the cursor at the end of a field as it opens. A field that reopens because it didn't save leaves focus where the person has taken it. */
export function focusField(field: HTMLInputElement | HTMLTextAreaElement | null) {
  const focused = document.activeElement;
  if (!field || (focused && focused !== document.body && !focused.closest("[role=menu]"))) return;
  field.focus();
  field.setSelectionRange(field.value.length, field.value.length);
}

/** A write whose lost connection is an answer like any other. */
export async function attempt<T>(
  write: () => Promise<Result<T>>,
  lost = noAnswer,
): Promise<Result<T>> {
  try {
    return await write();
  } catch (error) {
    // A redirect, such as to sign in again, travels as an error.
    unstable_rethrow(error);
    return { ok: false, error: lost };
  }
}
