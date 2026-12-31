import { isAuthApiError, isAuthRetryableFetchError } from "@supabase/supabase-js";

/** Whether sign-in could not be checked, which is not the same as being signed out. */
export function couldNotCheck(error: unknown): boolean {
  return isAuthRetryableFetchError(error) || (isAuthApiError(error) && (error.status >= 500 || error.status === 429));
}
