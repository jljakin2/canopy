const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** "3 Dec 2026", from a date (YYYY-MM-DD) or a time the database gives. In UTC, so the server and the browser agree. */
export function formatDate(value: string): string {
  return day.format(new Date(value));
}
