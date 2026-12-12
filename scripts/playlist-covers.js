// Turns the playlist cover photos into small AVIF and WebP files for the Monthly Playlists pages.
// Usage: node scripts/playlist-covers.js <folder of YYYY-MM.jpg files> [widths, e.g. 160,320]
// Writes src/assets/img/playlists/<YYYY-MM>-<width>.{avif,webp} at each width in SIZES,
// square-cropped. The originals stay out of git. Re-running overwrites a month's files.
import { mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const OUT = "src/assets/img/playlists";
// Width -> AVIF quality. The grid's thumbnails can be leaner than the month page's big cover,
// which keeps /playlists/ (42+ covers) under the page-weight budget.
const SIZES = { 160: 50, 320: 42, 640: 55 };

const dir = process.argv[2];
if (!dir) {
  console.error("Usage: node scripts/playlist-covers.js <folder of YYYY-MM.jpg files>");
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });

const widths = process.argv[3] ? process.argv[3].split(",").map(Number) : Object.keys(SIZES).map(Number);
const files = readdirSync(dir).filter((name) => /^\d{4}-(0[1-9]|1[0-2])\.(jpe?g|png|webp|heic)$/i.test(name));
for (const name of files) {
  const month = name.slice(0, 7);
  for (const width of widths) {
    // .rotate() applies EXIF orientation; metadata (including GPS) is not carried over.
    const image = sharp(join(dir, name)).rotate().resize(width, width, { fit: "cover" });
    await image.clone().avif({ quality: SIZES[width], effort: 6 }).toFile(join(OUT, `${month}-${width}.avif`));
    await image.clone().webp({ quality: width === 640 ? 75 : 70 }).toFile(join(OUT, `${month}-${width}.webp`));
  }
  console.log(`✓ ${month}`);
}
console.log(`${files.length} cover(s) written to ${OUT}/`);
