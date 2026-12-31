/** Whether an address holds an id at all. Postgres answers anything else with an error, not with nothing found. */
export function isId(value: string): boolean {
  return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}
