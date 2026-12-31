// The API returns at most this many rows for one request, and does not say it stopped.
const pageSize = 1000;

/** Reads every row, a page at a time. Order by something that ends in the id, so no row falls between pages. */
export async function everyPage<T>(
  read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await read(from, from + pageSize - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) return rows;
  }
}
