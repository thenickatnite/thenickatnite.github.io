# thenickatnite — site rebuild plan

_Last updated: 2026-12-12._

A small, playful personal site with a tasteful web 1.0 look. It works on phones, is static and secure, and every change ships through CI.

## Decisions

| Area | Decision |
|---|---|
| Foundation | Scorched earth: delete al-folio in one commit. Git history keeps the old site. |
| Stack | Eleventy 3 (Markdown + Nunjucks templates) that outputs plain HTML/CSS. Vanilla JS only where needed. |
| Look | Tasteful homage: pixel/bitmap accents, 88x31 buttons, a fake hit counter, a few GIFs. Modern responsive CSS underneath. |
| Hosting | Cloudflare (static assets) at `nickbrown.live`, bought through Cloudflare Registrar. `thenickatnite.github.io` redirects to it. |
| Playlists | Track lists exported from the Music app into `data/playlists.yaml`. A month with a share link also pulls its tracks from the public Apple Music page at build time, with a cached JSON fallback. No embedded players, so no third-party frames or scripts. |
| Map | MapLibre GL + self-hosted PMTiles in an R2 bucket. Custom retro style. |
| Dynamic features | None. The counter and similar touches are jokes. No backend. |
| Analytics | Cloudflare Web Analytics (cookieless, no banner). |
| Deploys | PRs into a protected `master`. Every PR gets a preview URL, and merging deploys. |

## Sections

Status as of 2026-12-12: ✅ done, 🔨 in progress, 📝 stub or planned, ❌ dropped.

1. ✅ **Home / about**: who Nick is (the fun version), a fake visitor counter, an "under construction" corner and links to every section.
2. ✅ **Live music map**: a zoomable map of every venue, with pins clustered by city. Clicking a pin shows the venue, dates, bands and notes. A list view below the map works without JS and for screen readers. _The show list (84 shows, 2023–2026, PR #17) and the interactive map (PR #20) are live. The map uses OpenFreeMap tiles until the self-hosted PMTiles land (phase 6)._
3. ✅ **Jam Bands** (replaced the Grateful Dead shrine, PR #18): every JRAD, Dead-family and jam band show from the music data at `/jam/`, each linked to its archive.org tape, with setlists that pop open without JS. `/dead/` redirects there. Later, these shows get highlighted on the map.
4. 🔨 **Movie corner**: a few hand-written takes plus a "recently watched" box pulled from Letterboxd RSS at build time. _The Letterboxd box is live; the hand-written takes are still to come._
5. ✅ **Monthly playlists**: Nick's song-a-day playlists, one per month since June 2023, on Apple Music. `/playlists/` shows a year grid, stats and top artists, and each month gets a track-list page at `/playlists/YYYY-MM/` that links to Apple Music. Data lives in `data/playlists.yaml`: all 43 months (969 songs) came from a Music app export (`scripts/export-playlists.applescript` + `scripts/import-playlists.js`). Every month now has its share link, so the build pulls tracks from the public playlist pages (falling back to `/assets/data/playlists.json`, then the YAML) and the current month stays fresh with the daily rebuild. v2 adds each month's cover photo as resized AVIF/WebP (`scripts/playlist-covers.js`). _Live (PR #22); covers in PR #27._
6. ✅ **Holiday letters**: the yearly letters (2025, 2026) with an Atom feed at `/letters/feed.xml`.
7. ❌ **Links / buttons**: dropped on 2026-12-12; `/links/` redirects home. Nick's 88x31 button stays at `/assets/img/nicks-place-88x31.svg` so anyone already linking it keeps working.
8. ✅ **The boring page**: one short work blurb and the resume PDF, labeled as boring.
9. 🔨 **Year in review**: books read, favorite new albums and ranked movies at `/year-in-review/2026/`, from `data/year-in-review.yaml`. The movies are copied from the year's Letterboxd list. Still to come: Nick's notes, if he wants them (each entry takes a `note`).

## Repo layout

```
.
├── data/                      # hand-edited content, checked by the build
│   ├── venues.yaml            # id, name, city, lat, lng: one entry per venue
│   ├── shows.yaml             # date, venue, bands[], notes, tags[], recording, setlist
│   ├── playlists.yaml         # one entry per month: tracks, optional Apple Music link
│   └── year-in-review.yaml    # one entry per year: books, albums, movies
├── src/
│   ├── _data/                 # loaders that read and validate data/, plus letterboxd.js and site.js
│   ├── _includes/             # base layout and the letter layout
│   ├── _headers               # CSP, HSTS and other security headers
│   ├── _redirects             # e.g. /dead/ → /jam/, /links/ → /
│   ├── assets/                # css, img (incl. social cards), gifs, files (resume)
│   ├── music/  movies/  jam/  letters/  playlists/  year-in-review/
│   ├── boring.md  index.md  404.md
│   └── sitemap.njk  robots.njk  letters-feed.njk
├── scripts/                   # header and link checks, GIF still frames (tile helpers later)
├── .github/workflows/
├── eleventy.config.js
├── wrangler.jsonc
├── package.json / package-lock.json
└── README.md
```

The data files are checked by their loaders in `src/_data/` rather than separate JSON Schemas: the build stops with a clear message on a bad date, an unknown venue id or out-of-range coordinates.

Venues and shows live in separate files so coordinates are entered once per venue and each show stays a short entry.

```yaml
# shows.yaml
- date: 2019-07-14
  venue: alpine-valley
  bands: [Dead & Company]
  tags: [dead-family]
  notes: "Fire on the Mountain went 15 minutes."
```

## Map details

- Extract a basemap with `pmtiles extract` from a Protomaps build. Cover North America up to about z10, and let MapLibre overzoom past that. The goal is a file in the tens to low hundreds of MB, not GB.
- Host the file in an R2 bucket on a subdomain (`tiles.nickbrown.live`), with CORS and range requests enabled. It is **not** in git, because Cloudflare caps static files at 25 MiB.
- Use a custom style JSON with a limited palette, a few road and label layers, and a pixel font for labels (self-hosted glyphs).
- Generate venue GeoJSON at build time from `venues.yaml` and `shows.yaml`, with clustering on.
- Privacy defaults: publish shows only after they happen (never live), and name companions only with their consent.

## Security

- No third-party JS at runtime. MapLibre, fonts and glyphs are all self-hosted. The only outside request is the Cloudflare analytics beacon.
- A strict CSP set in `_headers`: `default-src 'self'`, with tiles allowed from the R2 subdomain, the analytics beacon allowed, `frame-ancestors 'none'`, and no `unsafe-inline` scripts.
- HSTS, `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy` also go in `_headers`.
- Letterboxd RSS content is **escaped or sanitized at build**. It is never injected as raw HTML.
- Exact-pinned npm deps, a committed lockfile, and Dependabot for npm and GitHub Actions.
- GitHub Actions pinned to commit SHAs, `permissions: contents: read` by default, and the deploy token scoped only to this project.
- GitHub secret scanning and push protection on. Branch protection on `master` requires passing checks.

## CI/CD

**On every PR** (all of these block merging unless noted):
1. `npm audit` (high and above).
2. `npm ci` and the Eleventy build, which also validates the data YAML (dates, lat/lng ranges, that every show's venue id exists).
3. HTML validation.
4. Link checks: internal links block the merge, external links (lychee) only warn.
5. Check that `_headers` contains the expected CSP and security headers.
6. Lighthouse CI: accessibility must score 100, plus performance and page-weight budgets. The map page has its own budget. It audits one page of each kind (home, a plain page, jam, a letter, music, a playlist month), twice each, and asserts on the better run so one slow runner can't fail the build.
7. Deploy a preview to `workers.dev` and comment the URL on the PR.

**On merge to `master`**: build, then deploy to production with `wrangler`.

**Scheduled daily**: rebuild and redeploy so the Letterboxd box and the current month's playlist stay fresh.

**Manual**: a `tiles` workflow that re-extracts and uploads the PMTiles to R2. Rarely needed.

Deploys go through GitHub Actions instead of Cloudflare's Git integration, so the CI gates always run before a deploy.

## Phases

1. ✅ **Teardown + skeleton** (branch `rebuild`): delete al-folio. Add Eleventy, the base layout, nav, home page and the boring page with the resume.
2. ✅ **CI/CD + hosting**: buy the domain, set up the Cloudflare project, workflows, headers, branch protection, Dependabot and the github.io redirect.
3. ✅ **Look and feel** (kept the original look; added favicon, 88x31 button, GIF support): palette, fonts, buttons, counter, GIF accents, mobile pass.
4. 🔨 **Content pages**: Letterboxd box ✅, holiday letters + feed ✅, link previews, sitemap and robots.txt ✅ (PR #16). Jam Bands ✅ (PR #18). Monthly playlists ✅ (PR #22). Still to do: hand-written movie takes. The links page was dropped.
5. ✅ **Music map v1**: data and validation, show list page that works without JS (PR #17, 84 shows 2023–2026), and a MapLibre map on the OpenFreeMap basemap as a temporary stand-in, with clustered venue pins that list the artists seen there.
6. **Map v2**: self-hosted PMTiles on R2, the custom retro style, and jam-family highlighting.
7. **Content backfill**: ongoing (shows before 2023, new shows as they happen, a new playlist each month).

## Open items for Nick

- [x] Domain: **`nickbrown.live`**, live on Cloudflare. Tiles will live at `tiles.nickbrown.live`.
- [x] Letterboxd username: `thenickatnite` (feed: `https://letterboxd.com/thenickatnite/rss/`).
- [x] Backfill the show list for 2023–2026 (84 shows, 48 venues, from the Apple Notes table).
- [x] Venue pins checked (2026-12-13).
- [ ] Send shows from before 2023 if you want them on the map.
- [ ] Monthly playlists: new months need a line in `data/playlists.yaml` with the share link, plus a cover photo once you pick one.
- [ ] Jam Bands: any setlists or archive.org tapes still missing, and a line on why a show rules if you want one.
- [ ] Movie corner: a few hand-written takes.
- [x] Map coverage: North America. Extract a bounding box of about lon -170 → -50, lat 7 → 72, up to ~z10.
- [ ] Any GIFs you love for accents.
- [ ] Repo name: keep `thenickatnite.github.io` (needed for the redirect) or rename it.
