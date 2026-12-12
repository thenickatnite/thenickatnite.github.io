// Shared settings for every holiday letter in src/letters/<year>.md.
//
// Front matter fields:
//   year        (required) e.g. 2025; also sets the URL, /letters/2025/
//   blurb       (optional) one line shown on the index card
//   greeting    (optional) the big banner on the letter; defaults to "Season's Greetings!"
//   published   (optional) "YYYY-MM-DD" the letter went out; defaults to December 1 of its year.
//               Used for the RSS feed and link previews.
//   placeholder (optional) true marks an example letter; delete it once the letter is real
export default {
  layout: "letter.njk",
  bodyClass: "holiday",
  stylesheet: "/assets/css/holiday.css",
  socialImage: "letters",
  permalink: (data) => {
    if (!Number.isInteger(data.year) || data.year < 1900 || data.year > 2999) {
      throw new Error(`${data.page.inputPath}: "year" should be a four-digit year, got ${JSON.stringify(data.year)}`);
    }
    return `/letters/${data.year}/`;
  },
  eleventyComputed: {
    title: (data) => data.title || `The ${data.year} Holiday Letter`,
    description: (data) =>
      data.description || [`Nick and Alison's ${data.year} holiday letter.`, data.blurb].filter(Boolean).join(" "),
    published: (data) => {
      if (!data.year) return data.published; // the letters index page, not a letter
      // YAML reads an unquoted 2026-12-01 as a Date, so accept either.
      const raw = data.published || `${data.year}-12-01`;
      const published = raw instanceof Date ? raw.toISOString().slice(0, 10) : String(raw);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(published)) {
        throw new Error(`${data.page.inputPath}: "published" should look like 2026-12-01, got ${JSON.stringify(data.published)}`);
      }
      return published;
    },
    // Three pieces of clip art and one GIF, rotated by year so neighboring letters look different.
    art: (data) => {
      const all = data.holidayArt.clipart;
      const start = (data.year ?? 0) % all.length;
      return [0, 2, 4].map((step) => all[(start + step) % all.length]);
    },
    sticker: (data) => {
      const all = data.holidayArt.stickers;
      return all[(data.year ?? 0) % all.length];
    },
  },
};
