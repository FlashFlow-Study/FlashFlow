// Generic cursor-page collector for the Base44 entity filter API.
//
// The modern `filter(query, { sort, limit, cursor })` form returns one page
// (`{ items, next_cursor, has_more }`) per call. Walking every page is the
// only way to be sure a hard-coded page limit can never silently truncate
// results; the legacy array form can only skip forward and gives no signal
// when more records remain.

export interface EntityPageLike<T> {
  items: T[];
  next_cursor: string | null;
  has_more: boolean;
}

export type PageFetcher<T> = (cursor: string | null) => Promise<EntityPageLike<T>>;

export async function fetchAllPages<T>(fetchPage: PageFetcher<T>): Promise<T[]> {
  const all: T[] = [];
  let cursor: string | null = null;
  for (;;) {
    const page = await fetchPage(cursor);
    if (!page || !Array.isArray(page.items)) break;
    all.push(...page.items);
    // has_more without a cursor (or vice versa) is a malformed page; stop
    // rather than loop forever.
    if (!page.has_more || !page.next_cursor) break;
    cursor = page.next_cursor;
  }
  return all;
}
