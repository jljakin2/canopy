import { useRef, useState } from "react";

import type { Result } from "@/lib/data/types";

/**
 * One save at a time. When it fails, the reason is in `error` and what was
 * typed is untouched. After it goes through, `saving` stays on until the
 * question that asked for it leaves the page.
 */
export function useSave() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const busy = useRef(false);

  /** `onRefused` runs when the server said no, and not when it could not be reached. */
  async function save<T>(write: () => Promise<Result<T>>, onRefused?: () => void): Promise<{ value: T } | null> {
    if (busy.current) return null;
    busy.current = true;
    setSaving(true);
    setError(undefined);
    const result = await write().catch(() => null);
    if (result?.ok) return { value: result.value };
    busy.current = false;
    setSaving(false);
    setError(result?.error ?? "That wasn't saved. What you wrote is still here. Check your connection and try again.");
    if (result) onRefused?.();
    return null;
  }

  return { saving, error, setError, save };
}
