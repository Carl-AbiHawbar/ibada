import 'server-only';
import { revalidateTag, unstable_cache } from 'next/cache';

export const TAGS = { catalog: 'catalog', settings: 'settings', reviews: 'reviews' } as const;
export type Tag = (typeof TAGS)[keyof typeof TAGS];

/**
 * Cache a storefront read across requests; invalidated by `invalidate(tag)`.
 * Next keeps these entries across deployments, but a deployment's migrations can change the same data without
 * telling the cache. So each build (DATA_CACHE_VERSION, set in next.config.ts) starts with its own entries.
 */
export function cached<A extends unknown[], R>(
  fn: (...args: A) => Promise<R>,
  key: string[],
  tags: Tag[],
): (...args: A) => Promise<R> {
  return unstable_cache(fn, [...key, process.env.DATA_CACHE_VERSION ?? ''], { tags });
}

/** Expire cached storefront data now, so the next visitor sees the change. */
export function invalidate(...tags: Tag[]): void {
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
}
