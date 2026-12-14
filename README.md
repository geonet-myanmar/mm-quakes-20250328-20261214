# Myanmar Seismic Atlas

A static, interactive map of USGS earthquakes and GEM active faults in Myanmar and the surrounding region. Run `python -m http.server 8000` in this directory and open <http://localhost:8000>. The map requires internet access for Leaflet and OpenStreetMap basemap tiles; no API key is required. The GeoJSON downloads are also available directly in `data/`.

The dashboard is published with GitHub Pages at <https://geonet-myanmar.github.io/mm-quakes-20250328-20261214/>. GitHub Pages serves the static files from the root of the `main` branch.

## Data and scope

- The regional bounding box is **9.5–28.55°N, 92–101.5°E**, including offshore areas and neighbouring countries. It follows the [reference project](https://github.com/geonet-myanmar/mandalay-earthquakes-active-faults)'s extent, except that its northern edge is extended from 28.5° to 28.55°N to encompass all of Myanmar's geoBoundaries ADM0 boundary.
- `data/earthquakes.geojson`: all USGS catalog events with `eventtype=earthquake`, without a magnitude threshold, within the bounding box from **2025-03-28 00:00:00 UTC** through the snapshot time recorded in `data/metadata.json`. The export retains all original USGS event properties, IDs and coordinates, including depth.
- `data/active-faults.geojson`: all GEM Global Active Faults original GeoJSON features whose geometry intersects the regional box. Complete source features are retained, so traces may extend outside the box. Intersection testing also captures lines crossing the box without vertices inside it. The GEM dataset is a compilation, not a guarantee of complete knowledge of all faults.
- `data/myanmar-boundary.geojson`: geoBoundaries Myanmar ADM0, based on OpenStreetMap; displayed for reference only. Border representation and locations are approximate.
- `data/metadata.json` records the snapshot time, region, counts, source revision, boundary and USGS query URLs. USGS may revise its catalog after the snapshot. No live updating is implied.

GEM: Styron, R. and Pagani, M. (2020), *The GEM Global Active Faults Database*, Earthquake Spectra, [doi:10.1177/8755293020944182](https://doi.org/10.1177/8755293020944182), [CC BY-SA](https://github.com/GEMScienceTools/gem-global-active-faults/blob/master/LICENSE.txt). Boundary: [geoBoundaries](https://www.geoboundaries.org/) / [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), CC BY-SA 2.0. Basemap: OpenStreetMap contributors; the [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/) applies.

## Refresh the snapshot

Install the geospatial dependency with `python -m pip install -r requirements.txt`, then run `python scripts\download_data.py` on Windows (or `python scripts/download_data.py` on other platforms). The script queries through the current UTC instant, checks the USGS count against the paginated results, uses the current geoBoundaries ADM0 boundary, and downloads the GEM revision pinned in the script. It overwrites the four files in `data/`. The public sources and tile service must be reachable.
