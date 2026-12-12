import { checkRecord, failIfProblems, loadYaml } from "../../lib/load-yaml.js";

const VENUES_FILE = "data/venues.yaml";
const SHOWS_FILE = "data/shows.yaml";

const TAGS = {
  "dead-family": "Dead family",
  jam: "Jam band",
  festival: "Festival",
};

const VENUE = {
  id: { type: "string", required: true, pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  name: { type: "string", required: true },
  city: { type: "string", required: true },
  lat: { type: "number", required: true, min: -90, max: 90 },
  lng: { type: "number", required: true, min: -180, max: 180 },
  former_name: { type: "string" },
  unverified: { type: "boolean" },
  placeholder: { type: "boolean" },
};

const SHOW = {
  date: { type: "date", required: true },
  venue: { type: "string", required: true },
  bands: { type: "string-list", required: true },
  notes: { type: "string" },
  tags: { type: "string-list", oneOf: Object.keys(TAGS) },
  recording: { type: "https-url" },
  setlist: {
    type: "list",
    items: {
      set: { type: "string" },
      songs: { type: "string-list", required: true },
    },
  },
  unverified: { type: "boolean" },
  placeholder: { type: "boolean" },
};

const listFrom = (data, key, problems) => {
  const list = data?.[key] ?? [];
  if (!Array.isArray(list)) {
    problems.push(`${key}: expected a list`);
    return [];
  }
  return list;
};

// Today's date in Chicago, as YYYY-MM-DD. Shows publish only once this date is past theirs.
const todayInChicago = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export default function () {
  const venueProblems = [];
  const venues = listFrom(loadYaml(VENUES_FILE), "venues", venueProblems);
  venues.forEach((venue, i) => venueProblems.push(...checkRecord(venue, VENUE, `venues[${i}]`)));
  const byId = new Map();
  for (const [i, venue] of venues.entries()) {
    if (byId.has(venue?.id)) venueProblems.push(`venues[${i}]: duplicate id "${venue.id}"`);
    byId.set(venue?.id, venue);
  }
  failIfProblems(venueProblems, VENUES_FILE);

  const showProblems = [];
  const shows = listFrom(loadYaml(SHOWS_FILE), "shows", showProblems);
  shows.forEach((show, i) => {
    const problems = checkRecord(show, SHOW, `shows[${i}]`);
    if (!problems.length && !byId.has(show.venue)) problems.push(`shows[${i}]: unknown venue "${show.venue}" (add it to ${VENUES_FILE})`);
    showProblems.push(...problems);
  });
  failIfProblems(showProblems, SHOWS_FILE);

  const today = todayInChicago();
  const past = shows
    .filter((show) => show.date < today)
    .map((show) => ({ ...show, tags: show.tags ?? [], venue: byId.get(show.venue) }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.bands[0].localeCompare(b.bands[0]));

  // Newest year first, shows within a year newest first.
  const years = [];
  for (const show of past) {
    const year = show.date.slice(0, 4);
    if (years.at(-1)?.year !== year) years.push({ year, shows: [] });
    years.at(-1).shows.push(show);
  }

  // Venues with at least one published show, most-visited first.
  const venueList = [...byId.values()]
    .map((venue) => ({ ...venue, shows: past.filter((show) => show.venue.id === venue.id) }))
    .filter((venue) => venue.shows.length)
    .sort((a, b) => b.shows.length - a.shows.length || a.name.localeCompare(b.name));

  // Almost Dead & Jams page: Dead-family and jam shows, grouped by headliner.
  // Joe Russo's Almost Dead leads; the rest go most-seen first, then by name.
  const jamShows = past.filter((show) => show.tags.includes("dead-family") || show.tags.includes("jam"));
  const jamBands = [];
  for (const show of jamShows) {
    const band = show.bands[0];
    let group = jamBands.find((g) => g.band === band);
    if (!group) jamBands.push((group = { band, shows: [] }));
    group.shows.push(show);
  }
  const leads = (g) => (/almost dead/i.test(g.band) ? 0 : 1);
  jamBands.sort((a, b) => leads(a) - leads(b) || b.shows.length - a.shows.length || a.band.localeCompare(b.band));

  return {
    shows: past,
    jam: {
      bands: jamBands,
      shows: jamShows.length,
      recordings: jamShows.filter((show) => show.recording).length,
    },
    years,
    venues: venueList,
    tagLabels: TAGS,
    stats: {
      shows: past.length,
      venues: venueList.length,
      cities: new Set(venueList.map((venue) => venue.city)).size,
      bands: new Set(past.flatMap((show) => show.bands)).size,
    },
  };
}
