// A request to Supabase that gets no answer would otherwise hold a page on its
// placeholder for ever. Each is given up after a limit, so the page can say so.
const readWithin = 6000;
const writeWithin = 30_000;

export const timedFetch: typeof fetch = (input, init) => {
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  const limit = AbortSignal.timeout(method === "GET" || method === "HEAD" ? readWithin : writeWithin);
  return fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, limit]) : limit }).catch(
    (error: unknown) => {
      // Supabase's client sends a timed-out read again. An AbortError is not retried.
      if (limit.aborted) throw new DOMException("Supabase did not answer in time.", "AbortError");
      throw error;
    },
  );
};
