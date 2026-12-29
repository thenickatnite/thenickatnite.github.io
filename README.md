# nickbrown.live

Nick Brown's personal site: live music, Joe Russo's Almost Dead and other jam bands, monthly playlists, movies, and other eccentricities. Built with [Eleventy](https://www.11ty.dev/) as plain static HTML and CSS.

## Develop

```sh
nvm use        # Node 24+
npm ci
npm start      # http://localhost:8080
npm run build  # outputs to _site/
npm run check  # HTML validation, internal links, security headers
```

## Deploys

The site is hosted on Cloudflare as a static-assets Worker (`wrangler.jsonc`). CI (`.github/workflows/ci.yml`) runs on every PR and push to `master`:

- **Checks:** `npm audit` (high and critical only), build, `npm run check`, and Lighthouse (accessibility must score 100, plus performance and page-weight budgets).
- **External links:** checked by lychee as a non-blocking job.
- **PRs:** get a preview at `pr-<n>-nickbrown-live.<subdomain>.workers.dev`, posted as a PR comment.
- **Merges to `master`:** deploy to https://nickbrown.live.

Security headers (CSP, HSTS, etc.) live in `src/_headers`. `scripts/check-headers.js` fails CI if they're loosened.

Actions are pinned to commit SHAs. Dependabot updates npm packages and actions weekly, but only adopts releases at least 14 days old.

## Layout

- `src/` holds pages (Markdown) and `_includes/` holds templates.
- `src/_data/site.js` sets the site title, URL and nav.
- `src/assets/` is copied as-is: CSS, images and the resume.

See [PLAN.md](PLAN.md) for the roadmap.

## Link previews, sitemap and feed

- **Link previews:** every page gets Open Graph and Twitter card tags from `base.njk`, using the page's `title` and `description`. The preview images live in `src/assets/img/social/` (1200×630) and are listed in `site.socialImages`. A page picks one with `socialImage: <key>` in its front matter; holiday letters use `letters`.
- **Sitemap:** `/sitemap.xml` lists every page (not the 404), and `/robots.txt` points to it.
- **Holiday letters feed:** `/letters/feed.xml` is an Atom feed with each letter's full text. A letter's date is its `published` front matter, or December 1 of its year if that's missing.

## Content data

- **`data/venues.yaml`** and **`data/shows.yaml`** feed the Live Music Map's show list. Each venue (name, city, coordinates) is entered once and shows point at it by id. A show is only published once its date has passed (Chicago time), and the build stops on an unknown venue id, a bad date or out-of-range coordinates. `unverified: true` marks a guess to double-check. Shows tagged `dead-family` or `jam` also appear on the Jam Bands page (/jam/), and an optional `recording` link (an archive.org tape of that exact show) shows up on both pages. An optional `setlist` (sets of songs) pops open under each show on the jam page.
- **The music map** (`src/assets/js/music-map.js`) reads `/music/venues.geojson`, built from the same data. MapLibre is self-hosted from the pinned `maplibre-gl` npm package (copied to `/assets/vendor/maplibre/` at build), with the style in `src/assets/map/style.json`. Until the self-hosted PMTiles basemap lands, tiles and label fonts come from OpenFreeMap (`tiles.openfreemap.org`, allowed in the CSP's `connect-src`). Without JavaScript or WebGL the map stays hidden and the list does the job.
- **`data/playlists.yaml`** lists the monthly song-a-day playlists: one entry per month with its Apple Music share link (the playlist must be public). At build time each linked playlist's public page is fetched and its track list read from the page's embedded data; CI's daily rebuild keeps the current month fresh. Apple's data is reduced to plain, length-capped strings, and links must point at `music.apple.com`. If Apple Music is down, a month reuses the copy published at `/assets/data/playlists.json`, then the `tracks` saved in the YAML. Pages: `/playlists/` and `/playlists/YYYY-MM/`.
  - **Without share links**, the track lists come from the Music app on a Mac: run `osascript scripts/export-playlists.applescript` (exports every playlist named `YYYY-MM` to `~/nickbrown-playlists-export/`), then `node scripts/import-playlists.js ~/nickbrown-playlists-export/*.tsv`. It replaces each month's `tracks` and keeps its `url`, `title` and `note`.
  - **Cover photos:** save each month's cover as `YYYY-MM.jpg` in a folder, then run `node scripts/playlist-covers.js <folder>`. It writes square AVIF and WebP copies at 160, 320 and 640 px to `src/assets/img/playlists/` (no EXIF or location data), and a month shows its cover once all six files exist. To get the covers Apple Music has on file, open each playlist's share link and save its artwork, or ask Claude to pull them from the Music app's cache.
- **`data/year-in-review.yaml`** holds each year's books, favorite albums and ranked movies, one page per year at `/year-in-review/YYYY/`. Any entry can take a `note`. The movies are copied by hand from Nick's Letterboxd list, so later changes there need a matching edit. For a new year, also update the nav in `src/_data/site.js`, the home page link and the redirect in `src/_redirects`.
- **Letterboxd:** the Movie Corner's "Recently Watched" list is fetched from the RSS feed at build time, and CI rebuilds daily to keep it fresh. Feed text is reduced to plain text and shape-checked, and templates autoescape. If Letterboxd is down, the build reuses the copy published at `/assets/data/letterboxd.json`.

## Adding things to pages

**GIFs.** Every GIF has a still frame for visitors whose devices ask for reduced motion.

1. Save the GIF as `src/assets/gifs/<name>.gif`.
2. Run `scripts/gif-still.sh src/assets/gifs/<name>.gif` to create `<name>-still.png` (macOS).
3. Use it in a page with `{% gif "<name>", "Alt text describing it", width, height %}`.

The link check fails if the still frame is missing.
