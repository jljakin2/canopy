import { useCallback, useSyncExternalStore } from "react";

import type { Place, PrincipleDraft } from "@/lib/data/principles";
import type { What } from "@/lib/data/types";

/** What an answer does to what was believed. "nothing" is an answer too. */
export type EffectChoice = "supports" | "contradicts" | "new" | "nothing";

/** Answers begun and not yet saved, for one piece. */
export type Draft = {
  what?: What;
  place?: Place;
  asking?: boolean;
  askNext?: string;
  really?: string;
  shownBy?: string;
  /** YYYY-MM-DD. */
  happenedOn?: string;
  before?: string;
  effect?: EffectChoice;
  principleId?: string;
  /** New wordings begun, by the principle each is for. */
  rewordings?: Record<string, { on: boolean; statement?: string; why?: string }>;
  principle?: PrincipleDraft;
  now?: string;
};

// Kept in this browser, so that a reload, a closed tab or a move to another piece loses nothing.
const prefix = "canopy:review:";
const empty: Draft = {};
const drafts = new Map<string, Draft>();
const listeners = new Set<() => void>();

function stored(key: string): Draft | undefined {
  try {
    return (JSON.parse(localStorage.getItem(prefix + key) ?? "null") as Draft | null) ?? undefined;
  } catch {
    // Storage is switched off. The draft lives in memory instead.
    return undefined;
  }
}

function read(key: string): Draft {
  if (!drafts.has(key)) drafts.set(key, stored(key) ?? empty);
  return drafts.get(key)!;
}

function write(key: string, draft: Draft) {
  drafts.set(key, draft);
  try {
    if (draft === empty) localStorage.removeItem(prefix + key);
    else localStorage.setItem(prefix + key, JSON.stringify(draft));
  } catch {
    // As above.
  }
  listeners.forEach((listener) => listener());
}

/** Another tab wrote a draft. */
function onStorage({ key }: StorageEvent) {
  if (!key?.startsWith(prefix)) return;
  drafts.delete(key.slice(prefix.length));
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

export function clearDraft(key: string) {
  write(key, empty);
}

/** A draft, and a way to change part of it. `key` holds the person as well as the piece, for a browser two people share. */
export function useDraft(key: string): [Draft, (part: Draft) => void] {
  const draft = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => empty,
  );
  const change = useCallback((part: Draft) => write(key, { ...read(key), ...stored(key), ...part }), [key]);
  return [draft, change];
}
