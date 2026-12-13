import { beforeEach, expect, test, vi } from 'vitest';

/** Next's data cache: it outlives a deployment, so a later build still sees entries written by an earlier one. */
const store = new Map<string, unknown>();
vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
  unstable_cache:
    (fn: (...args: unknown[]) => Promise<unknown>, key: string[]) =>
    async (...args: unknown[]) => {
      const id = JSON.stringify([key, args]);
      if (!store.has(id)) store.set(id, await fn(...args));
      return store.get(id);
    },
}));

/** Read the banner the way a given deployment would. */
async function readAs(deployment: string, inDatabase: string) {
  vi.stubEnv('DATA_CACHE_VERSION', deployment);
  vi.resetModules();
  const { cached } = await import('@/server/next/cache');
  return cached(async () => inDatabase, ['settings'], ['settings'])();
}

beforeEach(() => {
  store.clear();
  vi.unstubAllEnvs();
});

test('a new deployment reads settings again: its migrations may have changed them', async () => {
  expect(await readAs('deploy-1', 'old banner')).toBe('old banner');
  expect(await readAs('deploy-2', 'new banner')).toBe('new banner');
});

test('within one deployment the cached value is reused', async () => {
  expect(await readAs('deploy-1', 'first')).toBe('first');
  expect(await readAs('deploy-1', 'second')).toBe('first');
});
