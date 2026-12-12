// Venue pins for the Live Music Map: one GeoJSON point per venue with at least one published
// show, carrying that venue's shows (newest first) for the details panel.
export const data = {
  layout: null,
  permalink: "/music/venues.geojson",
  eleventyExcludeFromCollections: true,
};

export const render = ({ music }) =>
  JSON.stringify({
    type: "FeatureCollection",
    features: music.venues.map((venue) => ({
      type: "Feature",
      id: music.venues.indexOf(venue),
      geometry: { type: "Point", coordinates: [venue.lng, venue.lat] },
      properties: {
        id: venue.id,
        name: venue.name,
        city: venue.city,
        count: venue.shows.length,
        shows: venue.shows.map((show) => ({ date: show.date, bands: show.bands, tags: show.tags, recording: show.recording })),
      },
    })),
  });
