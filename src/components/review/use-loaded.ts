import { useEffect, useState } from "react";

import type { Result } from "@/lib/data/types";

export type Loading<T> =
  | { state: "loading" }
  | { state: "loaded"; value: T; reload: () => void }
  | { state: "failed"; error: string; retry: () => void };

/** Reads something about `id`, and again when `version` changes. Nothing is read while `id` is null. */
export function useLoaded<T>(id: string | null, read: (id: string) => Promise<Result<T>>, version = ""): Loading<T> {
  const key = id && `${id} ${version}`;
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<{ key: string; attempt: number; result: Result<T> }>();

  useEffect(() => {
    if (id === null || key === null) return;
    let current = true;
    void read(id)
      .catch((): Result<T> => ({ ok: false, error: "This didn't load. Check your connection and try again." }))
      .then((result) => {
        if (!current) return;
        // A failed reload keeps what is already on the page.
        setAnswer((last) => (!result.ok && last?.key === key && last.result.ok ? last : { key, attempt, result }));
      });
    return () => {
      current = false;
    };
  }, [id, key, attempt, read]);

  const again = () => setAttempt((count) => count + 1);
  if (!answer || answer.key !== key || (answer.attempt !== attempt && !answer.result.ok)) return { state: "loading" };
  if (!answer.result.ok) return { state: "failed", error: answer.result.error, retry: again };
  return { state: "loaded", value: answer.result.value, reload: again };
}
