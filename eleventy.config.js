import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import footnote from "markdown-it-footnote";
import site from "./src/_data/site.js";

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy("src/assets");
  eleventyConfig.addPassthroughCopy("src/_headers");
  eleventyConfig.addPassthroughCopy("src/_redirects");
  // MapLibre GL JS for the Live Music Map, self-hosted from the pinned npm package. The worker
  // file has to sit next to the main module, which loads it by relative URL.
  eleventyConfig.addPassthroughCopy({
    "node_modules/maplibre-gl/dist/maplibre-gl.mjs": "assets/vendor/maplibre/maplibre-gl.mjs",
    "node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs": "assets/vendor/maplibre/maplibre-gl-worker.mjs",
    "node_modules/maplibre-gl/dist/maplibre-gl.css": "assets/vendor/maplibre/maplibre-gl.css",
    "node_modules/maplibre-gl/LICENSE.txt": "assets/vendor/maplibre/LICENSE.txt",
  });

  eleventyConfig.addWatchTarget("data/");

  // "/assets/css/site.css" -> "/assets/css/site.css?v=1a2b3c4d". Assets are cached for a day
  // (src/_headers), so the URL changes whenever the file does and browsers fetch the new copy.
  const assetVersions = new Map();
  eleventyConfig.addFilter("versioned", (url) => {
    if (!assetVersions.has(url)) {
      const hash = createHash("sha256").update(readFileSync(`src${url}`)).digest("hex").slice(0, 8);
      assetVersions.set(url, `${url}?v=${hash}`);
    }
    return assetVersions.get(url);
  });
  eleventyConfig.on("eleventy.before", () => assetVersions.clear());

  // Footnotes in Markdown: "text[^1]" and a "[^1]: the note" line. Notes render as a numbered
  // list at the end, linked both ways.
  eleventyConfig.amendLibrary("md", (md) => {
    md.use(footnote);
    md.renderer.rules.footnote_caption = (tokens, idx) => {
      const n = tokens[idx].meta.id + 1;
      return tokens[idx].meta.subId > 0 ? `${n}:${tokens[idx].meta.subId}` : String(n);
    };
    md.renderer.rules.footnote_block_open = () =>
      '<section class="footnotes" aria-labelledby="footnotes-title">\n<h2 id="footnotes-title">Footnotes</h2>\n<ol class="footnotes-list">\n';
    md.renderer.rules.footnote_anchor = (tokens, idx, options, env, slf) => {
      const id = slf.rules.footnote_anchor_name(tokens, idx, options, env, slf);
      const n = tokens[idx].meta.id + 1;
      const sub = tokens[idx].meta.subId > 0 ? `:${tokens[idx].meta.subId}` : "";
      return ` <a href="#fnref${id}${sub}" class="footnote-backref" aria-label="Back to footnote ${n} in the letter">&#8617;&#xFE0E;</a>`;
    };
  });

  // Holiday letters, oldest first (src/letters/<year>.md).
  eleventyConfig.addCollection("letters", (api) =>
    api.getFilteredByGlob("src/letters/*.md").sort((a, b) => a.data.year - b.data.year),
  );

  // Escape every {{ value }} by default; intentional HTML must be marked `| safe`.
  eleventyConfig.setNunjucksEnvironmentOptions({ autoescape: true });

  // Shown in the footer as the "last updated" stamp.
  eleventyConfig.addGlobalData("buildDate", () => new Date());
  eleventyConfig.addFilter("isoDate", (date) => date.toISOString().slice(0, 10));

  // For feeds: root-relative and #fragment links in a page's HTML -> full URLs on the live site.
  eleventyConfig.addFilter("absoluteLinks", (html, pageUrl) =>
    String(html).replace(
      /\b(href|src)="(\/(?!\/)[^"]*|#[^"]*)"/g,
      (_, attr, url) => `${attr}="${new URL(url, site.url + pageUrl).href}"`,
    ),
  );

  // 3.5 -> "★★★½"
  eleventyConfig.addFilter("stars", (rating) => "★".repeat(Math.floor(rating)) + (rating % 1 ? "½" : ""));

  // "2026-10-31" -> "Oct 31, 2026" (dates stay as plain strings, so no time zone surprises)
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  eleventyConfig.addFilter("readableDate", (iso) => {
    const [year, month, day] = iso.split("-").map(Number);
    return `${MONTHS[month - 1]} ${day}, ${year}`;
  });

  // An animated GIF that shows a still frame to visitors who prefer reduced motion.
  // Expects src/assets/gifs/<name>.gif and <name>-still.png (see README).
  eleventyConfig.addShortcode("gif", (name, alt, width, height) => {
    const base = `/assets/gifs/${encodeURIComponent(name)}`;
    return `<picture class="gif"><source srcset="${base}-still.png" media="(prefers-reduced-motion: reduce)"><img src="${base}.gif" alt="${escapeHtml(alt)}" width="${Number(width)}" height="${Number(height)}" loading="lazy"></picture>`;
  });

  // A decorative Holiday Letters clip-art piece (see src/_data/holidayArt.js). Animated pieces
  // show their still frame to visitors who prefer reduced motion.
  eleventyConfig.addShortcode("clipart", (piece, className = "") => {
    const base = "/assets/img/holiday/";
    const cls = className ? ` class="${escapeHtml(className)}"` : "";
    const img = `<img${cls} src="${base}${encodeURIComponent(piece.file)}" alt="" width="${Number(piece.width)}" height="${Number(piece.height)}" loading="lazy">`;
    if (!piece.still) return img;
    return `<picture><source srcset="${base}${encodeURIComponent(piece.still)}" media="(prefers-reduced-motion: reduce)">${img}</picture>`;
  });
}

export const config = {
  dir: {
    input: "src",
    output: "_site",
  },
  markdownTemplateEngine: "njk",
  htmlTemplateEngine: "njk",
};
