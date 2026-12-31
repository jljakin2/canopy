import type { SourceKind } from "@/lib/data/types";

// Raw input that is not saved yet, kept in this browser. Written on every
// change, so a reload, a closed tab or a sign-out costs nothing, and removed
// only once the database has it. Each person has their own on a shared computer.

export type Details = {
  title: string;
  /** The customer company's name, picked or new. */
  company: string;
  /** YYYY-MM-DD, or empty while the date is being typed. */
  happenedOn: string;
};

export type Draft = Details & { kind: SourceKind; body: string };

export type StoredDraft = Draft & { id: string; changedAt: number };

const prefix = (userId: string) => `canopy:draft:${userId}:`;
const changed = "canopy:draft-changed";

// Drafts the browser would not store. They last as long as the page does, so
// that moving about inside the app does not lose them.
const unstored = new Map<string, string>();

export function isEmpty({ title, company, body }: Draft) {
  return !title.trim() && !company.trim() && !body.trim();
}

/** Keeps the draft, or drops it when there is nothing in it. False when this browser would not store it. */
export function storeDraft(userId: string, id: string, draft: Draft): boolean {
  if (isEmpty(draft)) {
    dropDraft(userId, id);
    return true;
  }
  const key = prefix(userId) + id;
  const text = JSON.stringify({ ...draft, changedAt: Date.now() });
  unstored.delete(key);
  try {
    localStorage.setItem(key, text);
  } catch {
    unstored.set(key, text);
  }
  window.dispatchEvent(new Event(changed));
  return !unstored.has(key);
}

export function dropDraft(userId: string, id: string) {
  unstored.delete(prefix(userId) + id);
  try {
    localStorage.removeItem(prefix(userId) + id);
  } catch {
    // A browser that stores nothing has nothing to remove.
  }
  window.dispatchEvent(new Event(changed));
}

/** This person's drafts, the last one changed first. */
export function readDrafts(userId: string): StoredDraft[] {
  let stored: [string, string][] = [];
  try {
    stored = Object.entries<string>(localStorage);
  } catch {
    // This browser stores nothing.
  }
  return [...new Map([...stored, ...unstored])]
    .filter(([key]) => key.startsWith(prefix(userId)))
    .flatMap(([key, text]) => {
      try {
        const draft = JSON.parse(text) as Omit<StoredDraft, "id">;
        return [{ ...draft, id: key.slice(prefix(userId).length) }];
      } catch {
        return [];
      }
    })
    .sort((a, b) => b.changedAt - a.changedAt);
}

export function onDraftsChange(listener: () => void) {
  window.addEventListener(changed, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(changed, listener);
    window.removeEventListener("storage", listener);
  };
}

// The locks this page has asked for. Each settles once it is let go.
let asked: Promise<unknown>[] = [];

/**
 * Takes hold of one draft for as long as this page is open, so that two tabs
 * never write over each other: the one asked for, else the last one no other
 * tab has open, else a new one. Let go with the signal, which must happen
 * before this page claims again. `taken` says another tab has the one asked for.
 */
export async function claimDraft(userId: string, wanted: string | null, signal: AbortSignal): Promise<{ id: string; taken: boolean }> {
  // This page's own last hold can take a moment to go, and must not look like another tab's.
  await Promise.allSettled(asked);
  if (!signal.aborted) asked = [];
  if (wanted) {
    // So can that of the page this one replaces, on a reload.
    for (let tries = 0; tries < 5 && !signal.aborted; tries++) {
      if (await hold(prefix(userId) + wanted, signal)) return { id: wanted, taken: false };
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  } else {
    for (const { id } of readDrafts(userId)) {
      if (await hold(prefix(userId) + id, signal)) return { id, taken: false };
    }
  }
  const id = crypto.randomUUID();
  await hold(prefix(userId) + id, signal);
  return { id, taken: wanted !== null };
}

/** Whether the lock is ours. A browser that has no locks, or refuses them, is treated as having one tab. */
function hold(name: string, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted || !navigator.locks) return Promise.resolve(true);
  return new Promise((resolve) => {
    const request = navigator.locks.request(name, { ifAvailable: true }, (lock) => {
      resolve(lock !== null);
      if (!lock || signal.aborted) return;
      return new Promise<void>((letGo) => signal.addEventListener("abort", () => letGo()));
    });
    asked.push(request.catch(() => resolve(true)));
  });
}
