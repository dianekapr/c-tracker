// Group and member suggestions from MusicBrainz (https://musicbrainz.org), whose
// core data is public domain. Only the searched text and artist ids leave the app.
import { AppError } from '../utils/app-error.js';

const BASE = 'https://musicbrainz.org/ws/2';
const DAY = 86_400;
// MusicBrainz allows one request per second for each address.
const GAP_MS = 1100;
const MAX_WAITING = 8;
// It often answers "busy, try again in a second", whoever is asking.
const ATTEMPTS = 4;

// MusicBrainz knows where an artist is from, not their genre, so "K-pop" means
// from Korea. Artists with no country recorded only show without a filter.
export const REGIONS = { kr: ['KR'], cn: ['CN', 'TW', 'HK'], th: ['TH'], jp: ['JP'] };

const unavailable = () =>
  new AppError(502, 'LOOKUP_UNAVAILABLE', 'The artist directory is not answering');

const LATIN = /^[^\p{L}]*(?:\p{Script=Latin}[^\p{L}]*)+$/u;

// Names in Hangul, Han or Thai come with a Latin "sort name" such as
// "Kim, Min-gyu", which reads as "Kim Min-gyu".
export function latinName({ name, 'sort-name': sortName = '' }) {
  if (LATIN.test(name) || !LATIN.test(sortName)) return name;
  return sortName.replace(', ', ' ');
}

const describe = (artist) => ({
  id: artist.id,
  name: artist.name,
  latinName: latinName(artist),
  type: artist.type ?? null,
  country: artist.country ?? null,
  note: artist.disambiguation || null,
});

// Someone who left and came back counts as a current member.
export function membersOf(artist) {
  const members = new Map();
  for (const relation of artist.relations ?? []) {
    if (relation.type !== 'member of band' || relation.direction !== 'backward') continue;
    const { id, name } = relation.artist;
    const former = Boolean(relation.ended) && (members.get(id)?.former ?? true);
    members.set(id, { id, name, latinName: latinName(relation.artist), former });
  }
  return [...members.values()].sort(
    (a, b) => a.former - b.former || a.latinName.localeCompare(b.latinName),
  );
}

// MusicBrainz reads "subgroup" from the sub-unit: seen from the main group the
// relation points backward, and seen from the sub-unit it points forward.
export function subgroupsOf(artist, direction) {
  return (artist.relations ?? [])
    .filter((relation) => relation.type === 'subgroup' && relation.direction === direction)
    .map(({ artist: { id, name } }) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// Studio releases, newest first. Compilations, live albums and remixes are left out.
export function releasesOf(body) {
  return (body['release-groups'] ?? [])
    .filter((release) => !release['secondary-types']?.length)
    .map((release) => ({
      id: release.id,
      title: release.title,
      type: release['primary-type'] ?? null,
      date: release['first-release-date'] || null,
    }))
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

export function createArtistLookup({
  redis,
  logger,
  contact,
  fetch: send = globalThis.fetch,
  gapMs = GAP_MS,
}) {
  // MusicBrainz asks every application to say who to reach about it.
  const userAgent = `CollectionArchive/0.1${contact ? ` ( ${contact} )` : ''}`;
  let queue = Promise.resolve();
  let waiting = 0;

  const pause = () => new Promise((resolve) => setTimeout(resolve, gapMs));

  async function call(path) {
    for (let attempt = 1; ; attempt += 1) {
      const response = await send(`${BASE}/${path}`, {
        headers: { 'User-Agent': userAgent, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      if (response.ok) return response.json();
      if (response.status !== 503 || attempt === ATTEMPTS) throw new Error(`HTTP ${response.status}`);
      await pause();
    }
  }

  // One request at a time, spaced out, whoever is asking.
  function inTurn(path) {
    if (waiting >= MAX_WAITING) throw unavailable();
    waiting += 1;
    const result = queue.then(() => call(path));
    queue = result
      .catch(() => {})
      .then(pause)
      .finally(() => (waiting -= 1));
    return result;
  }

  // Public data, so one cache serves every account.
  async function cached(key, load) {
    const name = `archive:lookup:${key}`;
    const hit = await redis?.get(name).catch(() => null);
    if (hit) return JSON.parse(hit);
    let value;
    try {
      value = await load();
    } catch (error) {
      if (error instanceof AppError) throw error;
      logger.warn({ reason: error.message }, 'Artist lookup failed');
      throw unavailable();
    }
    await redis?.set(name, JSON.stringify(value), 'EX', DAY).catch(() => {});
    return value;
  }

  return {
    search(text, region) {
      const term = text.toLowerCase();
      // Punctuation such as "(G)I-DLE" must not be read as search syntax.
      const escaped = term.replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, '\\$&');
      const countries = REGIONS[region]?.map((code) => `country:${code}`).join(' OR ');
      const query = countries ? `(${escaped}) AND (${countries})` : escaped;
      return cached(`search:${region ?? 'all'}:${term}`, async () => {
        const body = await inTurn(`artist?fmt=json&limit=8&query=${encodeURIComponent(query)}`);
        return body.artists.map(describe);
      });
    },
    artist: (id) =>
      cached(`artist-units:${id}`, async () => {
        const artist = await inTurn(`artist/${id}?fmt=json&inc=artist-rels`);
        return {
          ...describe(artist),
          members: membersOf(artist),
          units: subgroupsOf(artist, 'backward'),
          parent: subgroupsOf(artist, 'forward')[0] ?? null,
        };
      }),
    releases: (id) =>
      cached(`releases:${id}`, async () =>
        releasesOf(await inTurn(`release-group?fmt=json&limit=100&type=album|ep|single&artist=${id}`)),
      ),
  };
}
