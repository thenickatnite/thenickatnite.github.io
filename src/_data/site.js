export default {
  title: "Nick's Place",
  author: "Nick Brown",
  url: "https://nickbrown.live",
  description: "Nick Brown's corner of the web: live music, Joe Russo's Almost Dead and other jam bands, movies, and other eccentricities.",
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
    { label: "JRAD & Jams", url: "/jam/" },
    { label: "Movie Corner", url: "/movies/" },
    { label: "Holiday Letters", url: "/letters/" },
    { label: "Links", url: "/links/" },
    { label: "The Boring Page", url: "/boring/" },
  ],
};
