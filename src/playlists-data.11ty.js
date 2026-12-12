// Publishes the last good track lists so a later build can fall back to them if Apple Music is down.
// Only months whose tracks came from Apple Music (or an earlier fallback) are included, so an
// outage never overwrites a good copy with nothing.
export const data = {
  layout: null,
  eleventyExcludeFromCollections: true,
  eleventyComputed: {
    permalink: (data) =>
      data.playlists?.months?.some((month) => month.source === "apple" || month.source === "fallback")
        ? "/assets/data/playlists.json"
        : false,
  },
};

export const render = (data) =>
  JSON.stringify({
    months: Object.fromEntries(
      data.playlists.months
        .filter((month) => month.source === "apple" || month.source === "fallback")
        .map((month) => [month.month, { title: month.title, tracks: month.tracks }]),
    ),
  });
