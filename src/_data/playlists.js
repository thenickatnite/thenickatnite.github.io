// Monthly playlists: one Apple Music playlist per month, a song a day.
// data/playlists.yaml lists the months and their share links. At build time each linked
// playlist's public page is fetched and its track list read from the page's embedded data.
// Everything from Apple Music is untrusted: only known fields are kept, each is a plain,
// length-capped string, and links must point at music.apple.com. Templates autoescape on top.
// If Apple Music is unreachable, a month falls back to the copy published at
// /assets/data/playlists.json, then to any hand-typed tracks in the YAML.
import { existsSync } from "node:fs";
import { checkRecord, failIfProblems, loadYaml } from "../../lib/load-yaml.js";

const FILE = "data/playlists.yaml";
const FALLBACK_URL = "https://nickbrown.live/assets/data/playlists.json";
const APPLE_PREFIX = "https://music.apple.com/";
const TIMEOUT_MS = 10_000;
const CONCURRENCY = 4;
const MAX_TRACKS = 200;

// Cover photos made by scripts/playlist-covers.js: <month>-<width>.{avif,webp}.
const COVER_DIR = "src/assets/img/playlists";
const COVER_SIZES = [160, 320, 640];
const coverFor = (month) =>
  COVER_SIZES.every((width) => existsSync(`${COVER_DIR}/${month}-${width}.avif`) && existsSync(`${COVER_DIR}/${month}-${width}.webp`))
    ? `/assets/img/playlists/${month}`
    : "";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const TRACK = {
  title: { type: "string", required: true },
  artist: { type: "string", required: true },
  album: { type: "string" },
  seconds: { type: "number", min: 1 },
};

const PLAYLIST = {
  month: { type: "string", required: true, pattern: /^\d{4}-(0[1-9]|1[0-2])$/ },
  url: { type: "https-url", pattern: /^https:\/\/music\.apple\.com\/[a-z]{2}\/playlist\/[^/]+\/pl\.[A-Za-z0-9.-]+(\?[^\s"'<>]*)?$/ },
  title: { type: "string" },
  note: { type: "string" },
  tracks: { type: "list", items: TRACK },
  placeholder: { type: "boolean" },
};

const text = (value, max = 200) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");
const appleUrl = (value) => (typeof value === "string" && value.startsWith(APPLE_PREFIX) && !/["'<>\s]/.test(value) ? value : "");

// The single gate every track passes through, whether it came from Apple, the fallback or the YAML.
const sanitizeTrack = (track) => {
  if (!track || typeof track !== "object") return null;
  const title = text(track.title);
  const artist = text(track.artist);
  if (!title || !artist) return null;
  const seconds = Number(track.seconds);
  return {
    title,
    artist,
    album: text(track.album),
    url: appleUrl(track.url),
    seconds: Number.isInteger(seconds) && seconds > 0 && seconds < 36_000 ? seconds : null,
  };
};
const sanitizeTracks = (tracks) => (Array.isArray(tracks) ? tracks.map(sanitizeTrack).filter(Boolean).slice(0, MAX_TRACKS) : []);

// Apple Music playlist pages carry their data as JSON in <script id="serialized-server-data">.
// The track list is the section whose itemKind is "trackLockup".
const parsePlaylistPage = (html) => {
  const match = html.match(/<script[^>]*\bid="?serialized-server-data"?[^>]*>([\s\S]*?)<\/script>/);
  if (!match) throw new Error("no serialized-server-data on the page");
  const data = JSON.parse(match[1]);
  const sections = data?.data?.[0]?.data?.sections ?? data?.[0]?.data?.sections;
  if (!Array.isArray(sections)) throw new Error("page data has no sections");
  const header = sections.find((section) => section?.itemKind === "containerDetailHeaderLockup")?.items?.[0];
  const items = sections.find((section) => section?.itemKind === "trackLockup")?.items ?? [];
  const tracks = sanitizeTracks(
    items.map((item) => ({
      title: item?.title,
      artist: item?.artistName || item?.subtitleLinks?.map((link) => link?.title).filter(Boolean).join(", "),
      album: item?.tertiaryLinks?.[0]?.title,
      url: item?.contentDescriptor?.url,
      seconds: Math.round(Number(item?.duration) / 1000),
    })),
  );
  return { title: text(header?.title), tracks };
};

const fetchText = async (url) => {
  const response = await fetch(url, {
    headers: { "User-Agent": "nickbrown.live site build (+https://nickbrown.live)" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response.text();
};

// Runs fn over items, a few at a time, so a build doesn't fire dozens of requests at once.
const mapLimited = async (items, limit, fn) => {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
};

const loadFallback = async () => {
  try {
    const published = JSON.parse(await fetchText(FALLBACK_URL));
    return published?.months && typeof published.months === "object" ? published.months : {};
  } catch (error) {
    console.warn(`[playlists] last published copy unavailable (${error.message})`);
    return {};
  }
};

// Today's month in Chicago, as YYYY-MM. That month's playlist is still filling up.
const thisMonthInChicago = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7);

const formatLength = (seconds) => {
  const minutes = Math.round(seconds / 60);
  return minutes >= 60 ? `${Math.floor(minutes / 60)} hr ${minutes % 60} min` : `${minutes} min`;
};

export default async function () {
  const data = loadYaml(FILE) ?? {};
  const entries = data.playlists ?? [];
  const problems = [];
  if (!Array.isArray(entries)) problems.push("playlists: expected a list");
  const seen = new Set();
  (Array.isArray(entries) ? entries : []).forEach((entry, i) => {
    const where = `playlists[${i}]`;
    const found = checkRecord(entry, PLAYLIST, where);
    if (!found.length) {
      if (seen.has(entry.month)) found.push(`${where}: duplicate month "${entry.month}"`);
      seen.add(entry.month);
    }
    problems.push(...found);
  });
  failIfProblems(problems, FILE);

  let fallback = null;
  const thisMonth = thisMonthInChicago();
  const months = await mapLimited(entries, CONCURRENCY, async (entry) => {
    let fetched = { title: "", tracks: [] };
    let source = "yaml";
    if (entry.url) {
      try {
        fetched = parsePlaylistPage(await fetchText(entry.url));
        if (!fetched.tracks.length) throw new Error("no tracks found");
        source = "apple";
      } catch (error) {
        console.warn(`[playlists] ${entry.month}: Apple Music unavailable (${error.message}); trying last published copy`);
        fallback ??= loadFallback();
        const saved = (await fallback)[entry.month];
        fetched = { title: text(saved?.title), tracks: sanitizeTracks(saved?.tracks) };
        if (fetched.tracks.length) source = "fallback";
      }
    }
    const tracks = fetched.tracks.length ? fetched.tracks : sanitizeTracks(entry.tracks);
    const [year, month] = entry.month.split("-");
    const seconds = tracks.reduce((sum, track) => sum + (track.seconds ?? 0), 0);
    return {
      month: entry.month,
      year,
      name: `${MONTH_NAMES[Number(month) - 1]} ${year}`,
      // Playlists named just "YYYY-MM" don't need their name repeated.
      title: [entry.title, fetched.title].map((title) => text(title)).find((title) => title && title !== entry.month) ?? "",
      url: entry.url ?? "",
      note: entry.note ?? "",
      placeholder: entry.placeholder === true,
      cover: coverFor(entry.month),
      inProgress: entry.month === thisMonth,
      tracks,
      length: seconds && tracks.every((track) => track.seconds) ? formatLength(seconds) : "",
      source,
    };
  });

  // Newest first, with links to the neighboring months for the month pages.
  months.sort((a, b) => b.month.localeCompare(a.month));
  months.forEach((month, i) => {
    month.newer = months[i - 1] ? { month: months[i - 1].month, name: months[i - 1].name } : null;
    month.older = months[i + 1] ? { month: months[i + 1].month, name: months[i + 1].name } : null;
  });

  const years = [];
  for (const month of months) {
    if (years.at(-1)?.year !== month.year) years.push({ year: month.year, months: [] });
    years.at(-1).months.push(month);
  }

  // Most-picked artists across every month (ties alphabetical). Spellings that differ only in
  // case ("ween" and "Ween") count as one artist, shown with the most common spelling.
  const counts = new Map();
  for (const track of months.flatMap((month) => month.tracks)) {
    const key = track.artist.toLowerCase();
    const row = counts.get(key) ?? { songs: 0, spellings: new Map() };
    row.songs++;
    row.spellings.set(track.artist, (row.spellings.get(track.artist) ?? 0) + 1);
    counts.set(key, row);
  }
  const topArtists = [...counts.values()]
    .map((row) => ({ artist: [...row.spellings].sort((a, b) => b[1] - a[1])[0][0], songs: row.songs }))
    .filter((row) => row.songs > 1)
    .sort((a, b) => b.songs - a.songs || a.artist.localeCompare(b.artist))
    .slice(0, 10);

  return {
    months,
    years,
    topArtists,
    stats: {
      months: months.length,
      songs: months.reduce((sum, month) => sum + month.tracks.length, 0),
      artists: counts.size,
    },
  };
}
