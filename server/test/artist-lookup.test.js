import pino from 'pino';
import { describe, expect, it, vi } from 'vitest';
import { createArtistLookup, latinName, membersOf, releasesOf, subgroupsOf } from '../src/services/artist-lookup.service.js';

const ok = (body) => ({ ok: true, status: 200, json: async () => body });
const busy = { ok: false, status: 503 };
const build = (fetch, more) =>
  createArtistLookup({ logger: pino({ level: 'silent' }), fetch, gapMs: 0, ...more });
const relation = (id, name, extra = {}) => ({
  type: 'member of band',
  direction: 'backward',
  ended: false,
  artist: { id, name, 'sort-name': name },
  ...extra,
});

describe('artist names', () => {
  it('offers the Latin reading of a name in another script', () => {
    expect(latinName({ name: '민규', 'sort-name': 'Kim, Min-gyu' })).toBe('Kim Min-gyu');
    expect(latinName({ name: '丁程鑫', 'sort-name': 'Ding, Chengxin' })).toBe('Ding Chengxin');
  });

  it('keeps names that are already Latin, or have no Latin reading', () => {
    expect(latinName({ name: 'S.COUPS', 'sort-name': 'S.COUPS' })).toBe('S.COUPS');
    expect(latinName({ name: 'Rosé', 'sort-name': 'Park, Chae-young' })).toBe('Rosé');
    expect(latinName({ name: '원우', 'sort-name': '원우' })).toBe('원우');
  });
});

describe('members', () => {
  it('lists each person once, current before former, and ignores other links', () => {
    const members = membersOf({
      relations: [
        relation('1', 'Zed'),
        relation('2', 'Amy', { ended: true }),
        relation('3', 'Bo', { ended: true }),
        relation('3', 'Bo'),
        relation('4', 'Label', { type: 'founder' }),
        relation('5', 'Other band', { direction: 'forward' }),
      ],
    });
    expect(members.map((m) => [m.name, m.former])).toEqual([
      ['Bo', false],
      ['Zed', false],
      ['Amy', true],
    ]);
  });
});

describe('lookup requests', () => {
  it('escapes search syntax and names the application', async () => {
    const fetch = vi.fn(async () => ok({ artists: [{ id: 'a', name: '(G)I-DLE' }] }));
    const found = await build(fetch, { contact: 'https://example.test' }).search('(G)I-DLE');
    const [url, options] = fetch.mock.calls[0];
    expect(decodeURIComponent(url)).toContain('query=\\(g\\)i\\-dle');
    expect(options.headers['User-Agent']).toBe('CollectionArchive/0.1 ( https://example.test )');
    expect(found[0]).toMatchObject({ name: '(G)I-DLE', latinName: '(G)I-DLE' });
  });

  it('limits a search to the chosen countries, cached apart from the rest', async () => {
    const store = new Map();
    const redis = { get: async (k) => store.get(k) ?? null, set: async (k, v) => store.set(k, v) };
    const fetch = vi.fn(async () => ok({ artists: [] }));
    const lookup = build(fetch, { redis });
    await lookup.search('exo', 'cn');
    await lookup.search('exo');
    const asked = fetch.mock.calls.map(([url]) => new URL(url).searchParams.get('query'));
    expect(asked).toEqual(['(exo) AND (country:CN OR country:TW OR country:HK)', 'exo']);
  });

  it('tries again when the directory is busy', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(busy).mockResolvedValue(ok({ artists: [] }));
    await expect(build(fetch).search('abc')).resolves.toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('gives up after a few busy answers', async () => {
    const fetch = vi.fn().mockResolvedValue(busy);
    await expect(build(fetch).search('abc')).rejects.toMatchObject({ status: 502 });
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it('reports an unreachable directory and carries on afterwards', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(ok({ artists: [] }));
    const lookup = build(fetch);
    await expect(lookup.search('abc')).rejects.toMatchObject({ status: 502 });
    await expect(lookup.search('abc')).resolves.toEqual([]);
  });

  it('answers a repeated search from the cache', async () => {
    const store = new Map();
    const redis = { get: async (k) => store.get(k) ?? null, set: async (k, v) => store.set(k, v) };
    const fetch = vi.fn(async () => ok({ artists: [] }));
    const lookup = build(fetch, { redis });
    await lookup.search('Abc');
    await lookup.search('abc');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('releases', () => {
  it('lists studio releases newest first', () => {
    const releases = releasesOf({
      'release-groups': [
        { id: '1', title: 'Old', 'primary-type': 'Album', 'first-release-date': '2019-01-01' },
        { id: '2', title: 'Best of', 'primary-type': 'Album', 'secondary-types': ['Compilation'] },
        { id: '3', title: 'New', 'primary-type': 'EP', 'first-release-date': '2024-05' },
      ],
    });
    expect(releases.map((r) => r.title)).toEqual(['New', 'Old']);
  });
});

describe('subgroupsOf', () => {
  const relation = (direction, name) => ({ type: 'subgroup', direction, artist: { id: name, name } });

  it('tells sub-units from the main group by the direction of the relation', () => {
    const artist = { relations: [relation('backward', 'B'), relation('backward', 'A'), relation('forward', 'P')] };
    expect(subgroupsOf(artist, 'backward').map((entry) => entry.name)).toEqual(['A', 'B']);
    expect(subgroupsOf(artist, 'forward')).toEqual([{ id: 'P', name: 'P' }]);
  });
});
