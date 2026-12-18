import { describe, it, expect } from 'vitest';
import { fetchLatestBuildId, isStaleBuild } from '../appVersion';

const fakeFetch = (body: unknown, ok = true) =>
    (async () => ({ ok, json: async () => body })) as unknown as typeof fetch;
const failingFetch = (async () => {
    throw new Error('offline');
}) as unknown as typeof fetch;

describe('appVersion', () => {
    it('reads buildId from version.json', async () => {
        expect(await fetchLatestBuildId(fakeFetch({ buildId: 'abc' }))).toBe('abc');
    });

    it('returns null on bad response, bad body or network error', async () => {
        expect(await fetchLatestBuildId(fakeFetch({ buildId: 'abc' }, false))).toBeNull();
        expect(await fetchLatestBuildId(fakeFetch({}))).toBeNull();
        expect(await fetchLatestBuildId(failingFetch)).toBeNull();
    });

    it('is stale only when a different build is confirmed', async () => {
        expect(await isStaleBuild(fakeFetch({ buildId: 'new' }), 'old')).toBe(true);
        expect(await isStaleBuild(fakeFetch({ buildId: 'old' }), 'old')).toBe(false);
        expect(await isStaleBuild(failingFetch, 'old')).toBe(false);
    });

    it('never reports stale in dev', async () => {
        expect(await isStaleBuild(fakeFetch({ buildId: 'new' }), 'dev')).toBe(false);
    });
});
