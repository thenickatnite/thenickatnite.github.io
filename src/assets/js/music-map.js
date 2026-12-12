// Live Music Map: an interactive map of every venue on the page, built on self-hosted MapLibre.
// The show list below the map works without this script; the map only adds to it.
// MapLibre is about 1.6 MB of script, so it isn't fetched with the page. It loads on the visitor's
// first scroll, tap, key press or mouse move, which keeps the page itself light and fast.
const MAPLIBRE = "/assets/vendor/maplibre/maplibre-gl.mjs";
const MAPLIBRE_CSS = "/assets/vendor/maplibre/maplibre-gl.css";

const loadStylesheet = (href) =>
  new Promise((resolve, reject) => {
    const link = Object.assign(document.createElement("link"), { rel: "stylesheet", href });
    link.addEventListener("load", resolve, { once: true });
    link.addEventListener("error", () => reject(new Error(`${href} failed to load`)), { once: true });
    document.head.append(link);
  });

const section = document.getElementById("music-map");
const picker = document.getElementById("venue-picker");
const details = document.getElementById("venue-details");

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const readableDate = (iso) => {
  const [year, month, day] = iso.split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
};

const el = (tag, props = {}, children = []) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

// Fills the details panel with one venue's shows. Built with DOM nodes and textContent, never
// HTML strings, so band names and notes can't inject markup.
const showVenue = (venue) => {
  const count = venue.shows.length;
  details.replaceChildren(
    el("h3", { textContent: venue.name }),
    el("p", { className: "where", textContent: `${venue.city} · ${count} show${count === 1 ? "" : "s"}` }),
    el(
      "ol",
      { className: "venue-shows" },
      venue.shows.map((show) =>
        el("li", {}, [
          el("time", { dateTime: show.date, textContent: readableDate(show.date) }),
          document.createTextNode(` ${show.bands.join(", ")}`),
          ...(show.recording?.startsWith("https://")
            ? [document.createTextNode(" "), el("a", { href: show.recording, textContent: "(tape)" })]
            : []),
        ]),
      ),
    ),
    el("p", {}, [el("a", { href: `#venue-${venue.id}`, textContent: "Find it in the venue table" })]),
  );
  picker.value = venue.id;
};

const start = async () => {
  const [maplibregl, geojson] = await Promise.all([
    import(MAPLIBRE),
    fetch("/music/venues.geojson").then((response) => {
      if (!response.ok) throw new Error(`venues.geojson: HTTP ${response.status}`);
      return response.json();
    }),
    loadStylesheet(MAPLIBRE_CSS),
  ]);
  const venues = new Map(geojson.features.map((f) => [f.properties.id, { ...f.properties, lngLat: f.geometry.coordinates }]));

  const bounds = new maplibregl.LngLatBounds();
  for (const venue of venues.values()) bounds.extend(venue.lngLat);

  document.getElementById("map").replaceChildren();
  picker.disabled = false;
  const map = new maplibregl.Map({
    container: "map",
    style: "/assets/map/style.json",
    bounds,
    fitBoundsOptions: { padding: 40, maxZoom: 11 },
    maxZoom: 17,
    attributionControl: { compact: true },
    cooperativeGestures: matchMedia("(pointer: coarse)").matches,
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

  const select = (id, { fly = true } = {}) => {
    const venue = venues.get(id);
    if (!venue) return;
    showVenue(venue);
    if (fly) map.flyTo({ center: venue.lngLat, zoom: Math.max(map.getZoom(), 13) });
  };

  map.on("load", () => {
    map.addSource("venues", {
      type: "geojson",
      data: geojson,
      cluster: true,
      clusterRadius: 36,
      clusterMaxZoom: 12,
    });

    map.addLayer({
      id: "clusters",
      type: "circle",
      source: "venues",
      filter: ["has", "point_count"],
      paint: {
        "circle-color": "#000080",
        "circle-radius": ["step", ["get", "point_count"], 14, 5, 18, 15, 24],
        "circle-stroke-color": "#ffff00",
        "circle-stroke-width": 2,
      },
    });
    map.addLayer({
      id: "cluster-count",
      type: "symbol",
      source: "venues",
      filter: ["has", "point_count"],
      layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 13 },
      paint: { "text-color": "#ffffff" },
    });
    map.addLayer({
      id: "venue-pins",
      type: "circle",
      source: "venues",
      filter: ["!", ["has", "point_count"]],
      paint: {
        "circle-color": "#d40000",
        "circle-radius": ["interpolate", ["linear"], ["get", "count"], 1, 7, 6, 12],
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": 2,
      },
    });
    map.addLayer({
      id: "venue-names",
      type: "symbol",
      source: "venues",
      filter: ["!", ["has", "point_count"]],
      minzoom: 11,
      layout: {
        "text-field": ["get", "name"],
        "text-font": ["Noto Sans Bold"],
        "text-size": 12,
        "text-offset": [0, 1.3],
        "text-anchor": "top",
        "text-optional": true,
      },
      paint: { "text-color": "#000080", "text-halo-color": "#ffffff", "text-halo-width": 1.5 },
    });

    map.on("click", "clusters", async (event) => {
      const feature = event.features[0];
      const zoom = await map.getSource("venues").getClusterExpansionZoom(feature.properties.cluster_id);
      map.easeTo({ center: feature.geometry.coordinates, zoom });
    });
    map.on("click", "venue-pins", (event) => select(event.features[0].properties.id, { fly: false }));
    for (const layer of ["clusters", "venue-pins"]) {
      map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
    }
  });

  picker.addEventListener("change", () => select(picker.value));
  return select;
};

const TRIGGERS = ["pointerdown", "pointermove", "touchstart", "keydown", "wheel", "scroll", "focusin"];

let starting;
const startOnce = () => {
  if (starting) return starting;
  for (const type of TRIGGERS) removeEventListener(type, startOnce, true);
  starting = start().catch((error) => {
    // No WebGL, a blocked request or similar: say so and let the list do the job.
    const box = document.getElementById("map");
    box.replaceChildren(el("p", { className: "map-fallback", textContent: "The map couldn't load. Every venue and show is in the list below." }));
    picker.disabled = true;
    console.warn("Live Music Map could not start:", error);
  });
  return starting;
};

if (section && picker && details) {
  // The map starts on the visitor's first scroll, tap, key press or mouse move. Until then the box
  // offers a button, so a visitor who just looks at the page still has an obvious way in.
  const box = document.getElementById("map");
  const button = el("button", { type: "button", className: "map-start", textContent: "Show the map" });
  button.addEventListener("click", () => {
    button.disabled = true;
    button.textContent = "Loading the map…";
    startOnce();
  });
  box.replaceChildren(el("div", { className: "map-placeholder" }, [button]));
  // Choosing a venue before the map has loaded starts it, then shows that venue.
  picker.disabled = false;
  picker.addEventListener(
    "change",
    async () => {
      const id = picker.value;
      const select = await startOnce();
      if (select && id) select(id);
    },
    { once: true },
  );
  for (const type of TRIGGERS) addEventListener(type, startOnce, { capture: true, passive: true });
}
