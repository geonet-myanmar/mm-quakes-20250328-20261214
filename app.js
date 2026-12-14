"use strict";

const $ = (id) => document.getElementById(id);
const status = $("status");

function text(value, fallback = "Not available") {
  return value == null || value === "" ? fallback : String(value);
}

function popupLine(container, label, value) {
  const line = document.createElement("div");
  line.textContent = `${label}: ${value}`;
  container.appendChild(line);
}

function popup(feature, kind) {
  const props = feature.properties || {};
  const container = document.createElement("div");
  const title = document.createElement("div");
  title.className = "popup-title";
  title.textContent = kind === "earthquake"
    ? `M ${text(props.mag, "—")} · ${text(props.place, "Earthquake")}`
    : text(props.name || props.fz_name, "Unnamed active fault");
  container.appendChild(title);
  const details = document.createElement("div");
  details.className = "popup-meta";
  if (kind === "earthquake") {
    popupLine(details, "Time (UTC)", props.time == null ? "Not available" : new Date(props.time).toISOString().replace("T", " ").replace(".000Z", " UTC").replace("Z", " UTC"));
    const depth = feature.geometry.coordinates[2];
    popupLine(details, "Depth", depth == null ? "Not available" : `${depth.toFixed(1)} km`);
    popupLine(details, "Status", text(props.status));
    if (props.url && /^https:\/\/earthquake\.usgs\.gov\//.test(props.url)) {
      const link = document.createElement("a");
      link.href = props.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "View USGS event ↗";
      details.appendChild(link);
    }
  } else {
    popupLine(details, "Slip type", text(props.slip_type));
    popupLine(details, "Catalog", text(props.catalog_name));
    popupLine(details, "Catalog ID", text(props.catalog_id));
  }
  container.appendChild(details);
  return container;
}

function magnitudeStyle(mag) {
  if (mag == null) return { radius: 4, color: "#857e71", fillColor: "#aaa095" };
  return {
    radius: Math.max(4, Math.min(20, 4 + (mag - 3) * 2.6)),
    color: mag >= 6 ? "#a13e32" : "#b86b4a",
    fillColor: mag >= 6 ? "#c95d43" : "#e5a078"
  };
}

async function loadJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

async function init() {
  if (typeof L === "undefined") throw new Error("The map library could not be loaded. Check your internet connection.");
  const map = L.map("map", { zoomControl: true }).setView([21.2, 96.2], 6);
  const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19
  }).addTo(map);
  tiles.on("tileerror", () => {
    $("tile-status").textContent = "Some basemap tiles could not load. Check your connection.";
  });
  const [earthquakes, faults, boundary, metadata] = await Promise.all([
    loadJSON("data/earthquakes.geojson"), loadJSON("data/active-faults.geojson"),
    loadJSON("data/myanmar-boundary.geojson"), loadJSON("data/metadata.json")
  ]);
  L.geoJSON(boundary, { style: { color: "#607d68", weight: 1.3, opacity: 0.7, fillOpacity: 0.03 }, interactive: false }).addTo(map);
  const faultLayer = L.geoJSON(faults, {
    style: { color: "#aa5349", weight: 2, opacity: 0.85 },
    onEachFeature: (feature, layer) => layer.bindPopup(() => popup(feature, "fault"))
  }).addTo(map);
  const eventLayer = L.layerGroup().addTo(map);
  const markers = earthquakes.features.map((feature) => {
    const coords = feature.geometry.coordinates;
    const marker = L.circleMarker([coords[1], coords[0]], {
      ...magnitudeStyle(feature.properties.mag), weight: 1, fillOpacity: 0.65
    });
    marker.bindPopup(() => popup(feature, "earthquake"));
    return { marker, mag: feature.properties.mag };
  });
  function updateEvents() {
    eventLayer.clearLayers();
    const threshold = $("magnitude").value;
    let visible = 0;
    for (const { marker, mag } of markers) {
      if (threshold === "all" || (mag != null && mag >= Number(threshold))) {
        marker.addTo(eventLayer);
        visible++;
      }
    }
    $("visible-count").textContent = `${visible.toLocaleString()} matching`;
  }
  function toggle(id, layer) {
    $(id).addEventListener("change", (event) => {
      if (event.target.checked) map.addLayer(layer);
      else map.removeLayer(layer);
    });
  }
  toggle("toggle-events", eventLayer);
  toggle("toggle-faults", faultLayer);
  $("magnitude").addEventListener("change", updateEvents);
  updateEvents();
  $("event-count").textContent = earthquakes.features.length.toLocaleString();
  $("fault-count").textContent = faults.features.length.toLocaleString();
  const magnitudes = markers.map(({ mag }) => mag).filter((mag) => typeof mag === "number");
  $("max-mag").textContent = magnitudes.length ? Math.max(...magnitudes).toFixed(1) : "—";
  const date = new Date(metadata.end_utc).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  $("period").textContent = `28 Mar 2025 — ${date} (UTC)`;
  status.textContent = "";
}

init().catch((error) => {
  console.error(error);
  status.textContent = `Unable to load map: ${error.message} Serve this folder over HTTP and check your connection.`;
});
