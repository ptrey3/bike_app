# Fullerton Loop public example

The map follows an illustrated clockwise lap through Fullerton, California. Its start and finish share a point on Juanita Cooke Trail near the North Justice Center. This is a virtual ride with simulated timing. Trail positions, connections, grade and access conditions are approximate. Use a current official trail map for navigation.

## Attribution and data license

**Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)** via [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/). The map-derived data in this example are provided under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Keep that data license and attribution with the data, independently of the software license.

The line starts with 516 vertices selected from the transportation and transportation_name layers of OpenFreeMap vector tiles at zoom 14, x 2822 through 2825 and y 6549 through 6551. The inputs are in `junctions.json` in latitude, longitude order. The sequence follows public map features for Juanita Cooke, Hiltscher Park and the southern creek path, Valley View, Lancer Way, the former rail line, Parks Road, Rosecrans, Castlewood, Nora Kuttner, Bud Turner, Laguna Lake, Juanita Cooke North, Brea Dam Trail, Harbor and Berkeley. Short straight connectors join some paths, crossings, service lanes and the courthouse lot. The source contains no rider recordings, sensor streams, account keys or shared route identifiers.

Elevations are sampled from the [USGS 3DEP bare-earth DEM](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer). The source grid has approximately two metres between samples. A nine-by-nine Gaussian kernel with a 1.5-cell standard deviation reduces small terrain spikes. At three short bridge and tunnel sections, the profile blends between neighboring points to approximate the riding surface. Heights are in metres. Ground elevation can differ from the actual trail or deck.

## Reproduce the sample

Run the following commands from the directory containing the generator and its two JSON inputs. They only require Python 3.9 or newer and Node 18 or newer. Choose a separate output directory for a comparison build.

```sh
python3 build-data.py --out generated
node verify-data.mjs generated
```

The default build uses the included open map vertices and the USGS heights in `usgs-heights.json`. It does not contact a server. The terrain samples include a geometry checksum so changing vertices requires updating the height samples. The two generated scripts are standalone data assignments.

- `loop.js` contains the public map, displayed elevation profile, timing target and scene-to-map ties. The selected map segments total about 18.04 km. Resampling and rounding corners produce a 3,001-point illustration measuring 17,780.5 m. The demo uses an explicitly chosen 4,410 seconds of virtual riding. Map progress follows the simulation.
- `route.js` is an internal scene scaffold. It resamples the same open map geometry to 1,379 points and adds a small lateral wave to fit the renderer’s 18,231.66 m scenery coordinate system. The renderer adds the final 2.28 m connector. Forty-five ties map scenery transitions to corresponding positions on the displayed route. All points and ties are generated or selected for this illustration.

### Optional terrain refresh

For a different centerline, obtain an uncompressed, single-band Float32 tiled GeoTIFF from the [USGS image service](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage). This example used a WGS84 bounding box of `-117.974,33.878,-117.920,33.912`, an output size of `2496,1888`, EPSG 4326 for both spatial references, bilinear interpolation, unadjusted aspect ratio and no rendering function. The original raster SHA-256 was `bb76233d5e90c8ca8e670c52dee32a4625ec1214cc66b531ab4a1cc4ef0fff73`. The service may update its elevation data over time.

```sh
python3 build-data.py --dem relief.tif --out generated
node verify-data.mjs generated
```

The refresh command replaces `usgs-heights.json` next to the generator. The default generator expects the stated geometry, scene and distance targets. Changing those targets requires corresponding changes to the verification checks and the renderer’s scene markers.

## Illustrated landscape

`vegetation.js` generates deterministic tree placements from an integer seed, authored planting zones and local spacing rules. It also creates approximate left and right shoreline offsets every five scene metres for the lake and creek. Tree locations, species, sizes and water edges are artistic choices. These arrays describe the virtual scenery and do not represent a municipal tree inventory or a surveyed shoreline.
