// Year in review lists (books, albums, movies) from data/year-in-review.yaml, newest first.
import { checkRecord, failIfProblems, loadYaml } from "../../lib/load-yaml.js";

const FILE = "data/year-in-review.yaml";

const BOOK = {
  title: { type: "string", required: true },
  author: { type: "string", required: true },
  note: { type: "string" },
  reread: { type: "boolean" },
  tag: { type: "string" },
  top_pick: { type: "boolean" },
};

const ALBUM = {
  title: { type: "string", required: true },
  artist: { type: "string", required: true },
  note: { type: "string" },
  top_pick: { type: "boolean" },
};

const MOVIE = {
  title: { type: "string", required: true },
  rating: { type: "number", min: 0.5, max: 5 },
  note: { type: "string" },
};

const YEAR = {
  year: { type: "string", required: true, pattern: /^\d{4}$/ },
  movies_url: { type: "https-url", pattern: /^https:\/\/letterboxd\.com\// },
  fiction: { type: "list", items: BOOK },
  nonfiction: { type: "list", items: BOOK },
  albums: { type: "list", items: ALBUM },
  movies: { type: "list", items: MOVIE },
};

export default function () {
  const years = loadYaml(FILE)?.years;
  if (!Array.isArray(years) || !years.length) failIfProblems(["years: expected a non-empty list"], FILE);
  const problems = years.flatMap((entry, i) => checkRecord(entry, YEAR, `years[${i}]`));
  if (new Set(years.map((entry) => entry?.year)).size !== years.length) problems.push("years: a year is listed twice");
  failIfProblems(problems, FILE);

  return years
    .map((entry) => ({ ...entry, bookCount: (entry.fiction?.length ?? 0) + (entry.nonfiction?.length ?? 0) }))
    .sort((a, b) => b.year.localeCompare(a.year));
}
