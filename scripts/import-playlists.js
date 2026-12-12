// Updates data/playlists.yaml from the Music app export (scripts/export-playlists.applescript).
// Usage: node scripts/import-playlists.js ~/nickbrown-playlists-export/*.tsv
// Each month's track list is replaced with the export's; a month's url, title and note are kept.
// Placeholder (sample) months are dropped.
import { readFileSync, writeFileSync } from "node:fs";
import { dump } from "js-yaml";
import { loadYaml } from "../lib/load-yaml.js";

const FILE = "data/playlists.yaml";
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

const files = process.argv.slice(2);
if (!files.length) {
  console.error("Usage: node scripts/import-playlists.js <export>.tsv [...]");
  process.exit(1);
}

const exported = new Map();
for (const file of files) {
  let month = null;
  for (const [n, line] of readFileSync(file, "utf8").split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    if (line.startsWith("## ")) {
      month = line.slice(3).trim();
      if (!MONTH.test(month)) throw new Error(`${file}:${n + 1}: playlist "${month}" isn't named YYYY-MM`);
      exported.set(month, []);
      continue;
    }
    const [title, artist, album, seconds] = line.split("\t").map((field) => field?.trim());
    if (!month || !title || !artist) throw new Error(`${file}:${n + 1}: expected title<TAB>artist<TAB>album<TAB>seconds`);
    const track = { title, artist };
    if (album) track.album = album;
    if (Number(seconds) > 0) track.seconds = Math.round(Number(seconds));
    exported.get(month).push(track);
  }
}

const text = readFileSync(FILE, "utf8");
const header = text.slice(0, text.search(/^playlists:/m));
const current = (loadYaml(FILE)?.playlists ?? []).filter((entry) => !entry.placeholder);
const byMonth = new Map(current.map((entry) => [entry.month, entry]));
for (const [month, tracks] of exported) {
  const { tracks: _old, ...rest } = byMonth.get(month) ?? { month };
  byMonth.set(month, { ...rest, ...(tracks.length ? { tracks } : {}) });
}
const playlists = [...byMonth.values()].sort((a, b) => b.month.localeCompare(a.month));

// One song per line, as a flow mapping, keeps the file easy to scan.
const body = dump({ playlists }, { lineWidth: -1, flowLevel: 4, quotingType: '"' });
writeFileSync(FILE, header + body.replace(/^  - month/gm, "\n  - month").replace(/^playlists:\n\n/, "playlists:\n"));
console.log(`Updated ${FILE}: ${exported.size} month(s) imported, ${playlists.length} in total.`);
