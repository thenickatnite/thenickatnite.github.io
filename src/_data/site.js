export default {
  title: "Nick's Place",
  author: "Nick Brown",
  url: "https://nickbrown.live",
  description: "Nick Brown's corner of the web: live music, Joe Russo's Almost Dead and other jam bands, monthly playlists, movies, and other eccentricities.",
  // Who the site is about, for search engines and AI tools (schema.org Person JSON-LD in
  // src/_includes/person-jsonld.njk). Only facts that are already public on the site go here.
  person: {
    name: "Nick Brown",
    alternateName: "thenickatnite",
    jobTitle: "Applied Scientist",
    worksFor: "Haus",
    knowsAbout: ["Causal inference", "Live music", "Jam bands", "Movies"],
    city: "Chicago",
    region: "IL",
    country: "US",
    image: "/assets/img/nick.jpg",
    // Profiles that are also Nick. Each one is linked on the site with rel="me".
    sameAs: [
      "https://www.linkedin.com/in/nicholas-brown-economics/",
      "https://github.com/thenickatnite",
      "https://letterboxd.com/thenickatnite/",
    ],
  },
  // Link-preview cards (Open Graph / Twitter), 1200x630. A page picks one with
  // `socialImage: <key>` in its front matter; otherwise it gets "site".
  socialImages: {
    site: {
      url: "/assets/img/social/site.jpg",
      alt: "A retro computer window titled Nick's Place, with a photo of Nick and the address nickbrown.live",
    },
    letters: {
      url: "/assets/img/social/letters.png",
      alt: "Holiday Letters from Nick + Alison, on a candy-cane-striped card with holiday clip art",
    },
  },
  // Cloudflare Web Analytics site token (public, not a secret). Only production deploys
  // include the beacon, so local, CI and preview visits aren't counted.
  cfAnalyticsToken: process.env.DEPLOY_ENV === "production" ? "22c30525c7314243baf0110d745ace33" : "",
  nav: [
    { label: "Home", url: "/" },
    { label: "Live Music Map", url: "/music/" },
    { label: "Monthly Playlists", url: "/playlists/" },
    { label: "Jam Bands", url: "/jam/" },
    { label: "Movie Corner", url: "/movies/" },
    { label: "2026 in Review", url: "/year-in-review/2026/" },
    { label: "Holiday Letters", url: "/letters/" },
    { label: "The Boring Page", url: "/boring/" },
  ],
};
