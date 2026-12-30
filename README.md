# Cambodia 3D Landscape

Pick any area in Cambodia on a satellite map and turn it into a 3D scene. The scene is built from the satellite image, terrain and OpenStreetMap data. It runs on GitHub Pages and only loads what the chosen area needs.

**Live site:** https://khgeo.github.io/cambodia-3d/

![A village below a forested hill as a 3D scene: terrain, trees, sugar palms, houses, roads and power lines](docs/screenshots/hero.jpg)

## Phnom Penh in 3D
**[khgeo.github.io/cambodia-3d/phnom-penh](https://khgeo.github.io/cambodia-3d/phnom-penh/)** is a ready-made city: about 146,000 buildings, the rivers and bridges, hand-built landmarks (Royal Palace, Silver Pagoda, National Museum, Wat Phnom, Independence Monument, Central Market, Olympic Stadium, Vattanac) and 48 pagodas. Fly over it, search in Khmer or English, take the guided tour, or ride a remork through the streets by day, dusk, night or rain.

- Buildings: about 33,000 from OpenStreetMap. Blocks that OpenStreetMap has not mapped yet are filled with about 113,000 footprints from Overture Maps, December 2026 (Google Open Buildings and Microsoft). These come without heights, so their heights are estimated from footprint size and distance from the centre.
- Riverside: the Sisowath Quay promenade with flags, palms, lamps, strollers and boats, laid along the mapped bank by `phnom-penh/tools/river.py`. Street lamps come on across the city at dusk and at night.
- Streets: rounded kerbs, raised pavements, zebra crossings and lane lines, shaped by `phnom-penh/tools/streets.py`. Trees use photographed leaves, people are MakeHuman bodies in simulated clothes, and fronts without a street photo use panels rendered in Blender. Credits: `phnom-penh/data/CREDITS.md`.
- Data: OpenStreetMap from this repository's tiles, baked by `phnom-penh/tools/bake.py`; ground imagery from Esri, loaded live.
- Real building fronts: 100 buildings around Phsar Thmei, Monivong and Norodom carry their own street photos (Mapillary, kaart_2, CC BY-SA 4.0; see `phnom-penh/data/CREDITS.md`), with heights measured from the rooflines.
- Traffic and people: vehicles keep lanes, stop at red lights and give way; people wait at the kerb and cross in gaps.
- Every shophouse can be entered in Visit mode. The shop inside (grocery, café, tailor, pharmacy, phone shop or motorbike repair) matches its front and signboard. Rooms are an example, not a real address.
- **3D models for Blender:** open [the model list](https://khgeo.github.io/cambodia-3d/phnom-penh/?models) and pick a temple, building, statue or vehicle, or click any building on the map and press **3D model**. You get one `.glb` file in metres with its textures inside. In Blender choose File, Import, glTF 2.0. Tested with Blender 5.3. They are free for non-commercial use with credit to YAM Sarath, under [CC BY-NC 4.0](LICENSE.md). The models are simplified, many heights and details are estimated, and each file carries its credit: keep it when you share the model. Footprints are © OpenStreetMap contributors (ODbL) or from Overture Maps, and a few fronts use street photos under CC BY-SA 4.0. The cars are by Comrade1280 (CC BY 4.0) and are not in the list.
- Vehicles: the main app's car models, plus remorks, white three-wheelers and motorbikes modelled from openly licensed photos on Wikimedia Commons. No Google Street View content is used.
- Estimated: most building heights (1,001 are mapped), windows, shop signs and trees.

## How it works
- **2D map (whole country):** MapLibre with Esri World Imagery or Google satellite. Main roads come from `data/overview_roads.geojson` (3 MB). When you zoom in past z12.5, only the z13 OSM tiles in view are loaded.
- **Area of interest:** tap to place a 0.5–4 km square, draw a box, or search a place. The URL hash (`#aoi=w,s,e,n`) makes an area shareable.
- **3D scene (only the area):**
  - Terrain: Mapzen/AWS Terrarium tiles, with optional exaggeration.
  - Ground: satellite imagery at the highest zoom that fits a 4096 px texture, draped on the terrain.
  - Roads: one shader draws every OSM road type, with markings computed in metres:
    - Asphalt with lane, centre and edge lines that follow `lanes` and `oneway`
    - Concrete slabs, paving and bricks
    - Red laterite dirt roads with ruts and soft edges that blend into the image
    - Farm tracks, footpaths
    - Railway (metre gauge) with sleepers and steel rails
  - Bridges: raised decks with parapets and piers.
  - Water: OSM lakes, rivers and canals, plus the sea at 0 m.
  - Buildings: extruded from OSM footprints, with gable or hip roofs on houses, two-tier roofs on pagodas, stupas, flat roofs and windows on taller buildings.
  - Trees: placed where the imagery shows dark-green canopy (an RGB greenness index). Isolated canopy in fields becomes sugar palms.
  - Traffic: motorbikes, cars, remorks, trucks and buses, with density by road class.
  - Ground styles: Satellite, Enhanced, or Stylised LULC, which is imagery-derived land cover (tree, crop/grass, bare soil, built, water) with a percentage summary.

## Exploring the scene
- **Terrain height** slider (×0 flat … ×3) and **Smooth terrain & grade roads**: these rebuild only the geometry, so they're fast. Roads get a smoothed long profile and the ground is shaped to meet them.
- **Ground**: Satellite, Enhanced (haze removal, colour balance, contrast stretch, sharpening, done in JavaScript so it also works in Safari) or Stylised LULC.
- **Ground detail & grass**: near the camera the ground gets grass, rice-row, cracked-soil and gravel detail chosen by land cover. Rice-field bunds are traced from edges in the image, and 3D grass and rice clumps sway in the wind.
- **Drive**: tap any road. The vehicle follows the network and picks a turn at junctions. You can choose car, pickup, motorbike, remork, truck or bus, set the speed, turn around, and switch between cockpit and chase camera.
- **Walk**: first person anywhere, off-road too. Use the joystick or WASD/arrow keys, drag to look, and tap the ground to jump there. Buildings and water block you.

## Panels
Both side panels can be hidden with ⟨ and shown again with ☰.

## Inset map and navigation
In the top-right corner, a north-up inset map shows the satellite image with roads, your position arrow and field of view, a north arrow and a scale bar. Tap ⊕ to change its zoom. **Tap anywhere on the inset map to jump there**: in Walk you stand there, snapped onto a road if one is close; in Drive you start on the nearest road; otherwise the camera flies there. Back on the 2D map, a red arrow shows where you are in 3D, and tapping inside the built area lets you walk, drive or look there. Under the map you can read the heading (compass point and degrees), latitude/longitude, UTM 48N coordinates, the real elevation (not exaggerated) and the speed.
When walking or driving with a mouse or trackpad, the view follows the cursor without dragging. Resting the cursor near a screen edge keeps turning. On touch screens you drag to look.

## Vegetation
- **Sugar palms (Borassus):** tall grey trunks, round crowns of spiky fan leaves and a skirt of dry fronds. They're placed where lone canopy stands in open lowland fields, never inside large forests or on hills and mountains.
- **Coconut palms:** placed near houses.
- **Broadleaf trees:** three crown shapes built from alpha-cut leaf cards, which cast leaf-shaped shadows, tinted from the image.
- **Forest floor (near the viewer, inside canopy):** ferns, shrubs, small fan palms, saplings, bamboo patches, rocks and fallen logs, on leaf-litter ground.

## Water, vehicles and people
- **Grass:** the grass around the camera is made of real curved blades (several segments, tapering to a point, lit the same on both sides) in three kinds of clump: tall tufts with arching blades and seed heads (along roads and in patches), meadow clumps, and low creeping grass whose blades lie on the ground and curl up at the tips (short open turf). Grassland also gets a scattering of yellow buttercup-like flowers and white umbel flowers. It sways in the wind and takes its colour from the satellite image.
- **Forest and shore details:** forests get dead snags (tall bare grey trees with broken tops), broken trees and fallen trunks with dead branches among the ferns, shrubs and bamboo. Land along lakes, rivers and ponds gets a shore band of bushes, straw-coloured dry grass tufts, twiggy dead bushes on the waterline, reeds standing in the shallows, and now and then a trunk fallen out over the water. Dry grass tufts also dot bare ground. No grass is placed on water any more.
- **Rocks:** forest boulders use Rupa 3D's rock generator (js/rockkit.js): fractured blocks with flat cleavage faces, chipped edges, straight cracks, crevice shading and moss on the tops.
- **Water look** (Environment → Water): wind waves that catch the sun (a glittering sun path) and distort the reflection, clear water fading from the bottom colour to the water's own colour with depth, moving sunlight patterns (caustics) on shallow bottoms, foam along the shore and whitecaps in strong wind. The sea and the rivers / lakes / ponds each have a style: sea Clear turquoise, Green coast, Deep blue or As in the image; inland Muddy (Mekong), Brown (Tonle Sap), Clear green or As in the image. Wind speed (0–15 m/s), wave length (2–60 m) and wind direction set the waves. Caustics are off by default on phones. Settings are remembered.
- **Water reflections:** the nearest water body mirrors the trees, buildings and sky, rippled by the waves and stronger at low viewing angles. You can turn it off with the **Water reflections** switch.
- **Vehicles:** cars, pickups, motorbikes (some with a passenger), Cambodian remorks, trucks and buses. Their bodies are built from side profiles with wheels, rims, lights and glass.
- **People and cattle:** pedestrians walk along village roads, farmers in conical hats work in the rice fields, and small herds of cows graze near villages.

## Layers: pull apart and explore
**🗂 Layers** separates the landscape into an animated exploded stack around the satellite surface:

![Layers pulled apart: traffic, buildings, trees, roads, satellite surface, land cover, elevation, soils, geology and deep Earth](docs/screenshots/layers.jpg)

- **Above the surface (they rise):** water · roads, rail and bridges · trees and plants · buildings · traffic and people.
- **Below the surface (they sink):** land cover classified from the imagery · elevation (hypsometric tint, hillshade and contours) · topsoil 15–30 cm · subsoil 100–200 cm · geology.

Controls:
- **Level bar:** the vertical slider pulls the layers apart or puts them together.
- **▶ Play tour:** opens the stack, slowly orbits it, and highlights one layer at a time.
- **Isolate:** tap a layer to dim the others and show its legend. Tap it again to show all.
- **Each layer:** a checkbox to show or hide it and a slider for its opacity.
- **On screen:** each slab has a coloured frame and a label, and dashed corner posts tie the stack together.

More in the Layers panel:
- **Moving around the stack:** use ◀ ▲ ▼ ▶ (or the arrow keys and PageUp/PageDown) to move left, right, up and down the stack, ＋/－ to zoom, and ⤢ to see the whole stack. Tapping a layer flies the camera to it. Right-drag or two-finger drag also pans, including up and down.
- **Spacing slider:** sets how far apart the layers sit.
- **Thicker underground slabs:** soil and rock slabs have sides, so they read as blocks. Geology is the thickest.
- **Deep Earth block:** a column from the soil down to the inner core (6,371 km) on a log-depth scale, showing crust, Moho, lithosphere, asthenosphere, transition zone, lower mantle and outer/inner core. The upper crust is named after the local geological unit.
- **Land cover 2017–2025:** Esri | Impact Observatory 10 m annual land cover (Sentinel-2), loaded live for the area. A year slider and ▶ step through the years, and *Show change since 2017* maps tree loss, new trees and new built-up land.
- **Flood level:** a water sheet set by a chosen elevation (a simple bathtub model, no flow). It reports the share of the area under water and the mean depth, and it works with the layers apart or together.
- **Cross-section through the stack:** a section line drawn while the layers are apart is shown on every slab, joined by a light curtain.

## Interface and language
A narrow icon rail on the left holds everything:
- **Panels:** 🎥 views, 🖼 display, 🌤 environment, 📊 land cover and statistics.
- **Tools:** 🗂 layers, 📐 survey, ✏️ digitize, ✂️ cross-section, 🎯 tactical, 🗺 topographic map.

Hover an icon for its name. On phones the rail moves to the bottom. **ខ្មែរ / EN** switches the whole interface between Khmer and English, and the choice is remembered. Strings are in `js/i18n.js`.

## Land cover: 13 classes
Each 2.5 m cell is classified from the satellite image (water, canopy, green, bare, built). The class is then refined using:

![Land cover ground style with the 13-class statistics panel](docs/screenshots/landcover-stats.jpg)

- canopy density
- nearness to houses and water
- slope
- OpenStreetMap roads, buildings, water and land use
- the Esri | Impact Observatory 10 m Sentinel-2 land cover of the latest year

The classes are:

| # | Class |
|---|---|
| 1 | Open water |
| 2 | Flooded / wet vegetation |
| 3 | Dense forest |
| 4 | Open forest / woodland |
| 5 | Shrubland / scattered trees |
| 6 | Orchard / village trees |
| 7 | Paddy rice field |
| 8 | Other cropland |
| 9 | Grassland / pasture |
| 10 | Bare soil / fallow |
| 11 | Sand / riverbank |
| 12 | Built-up |
| 13 | Roads |

These classes are used by the *Land cover* ground style, the statistics panel, the topographic map and the mobility analysis.

### Train the land cover (🖌️)
Correct the classification yourself (supervised classification). Tick "Satellite image on top" (or press I) to check the image under the classes. Left-drag paints; right-drag rotates, Shift + right-drag pans, the wheel zooms, hold Space to move with the left button, or switch to ✋ Move (M). Pick the class you see in the image, then paint over it on the ground. A Gaussian naive-Bayes model learns from your strokes (image colour, greenness, saturation, texture, tree density, slope, nearness to water and villages) together with samples of the automatic map, and re-classifies the whole area live. Only cells it is confident about change (set the confidence); your painted cells always keep your class; OpenStreetMap water, roads and buildings stay as mapped. Your samples are kept in this browser and can be used in every area you open, so the model keeps learning. The edited land cover goes into the topographic map and the GeoPackage (land_cover raster + land_cover_training points).

![Training the land cover by painting classes on the ground](docs/screenshots/train-landcover.jpg)


## Topographic map (🗺)
Builds an A4, A3 or A2 sheet (landscape or portrait) at an automatic or chosen scale, in Khmer, English or both. It contains:
- **Land cover:** topographic tints with map symbols (forest circles, rice tufts, grass, orchard, marsh).
- **Relief:** hillshade, and contours (interval chosen from the relief) with labelled index contours.
- **Mapped features:** spot heights, water, and roads by class with casings and dashed tracks. Also railways, OSM buildings and houses from the image.
- **Names:** place names and landmarks (pagodas, schools, health centres, markets, peaks, rivers) from a bundled OpenStreetMap extract (`data/places`, made by `tools/places.py`).
- **Optional overlays:** your digitized features, survey points and parcels, and the tactical overlay.
- **Grid:** a UTM 48N grid with labels in the topographic style and DMS corner coordinates.
- **Margin:** a bilingual legend, scale bar, contour interval, true north and grid north with the convergence angle, a location map, sources, and the RUPP Geoinformatics and Research Lab credit.

Download as PNG (150–300 dpi) or PDF.

The legend sits in columns under the map in the style of the national topographic sheets (description ........ symbol, ក) / ខ) pairs, national-road shields), with the scale, a declination diagram (grid, true and magnetic north at the sheet centre, WMM-2025 model, annual change), the location map and credits. Contour numbers are set in gaps cut into the lines (a mask), not on white boxes.

## Tactical (🎯)
Adapted from the author's **Terrain Ops** and **TacMap KH** QGIS plugins (`tac/` holds the symbol SVGs, the catalogue and `mobility.json`).
- **Symbols:** own, enemy or neutral, with NATO or Khmer/Soviet colours. Point symbols stand on poles in 3D with labels. Line symbols are draped on the ground: axis, front line with semicircles, trenches with ticks, wire, mine line, anti-tank ditch, phase line, boundaries and dimension arrows. Areas include defended area, objective, assembly area, minefield, obstacle and impassable (hatched). Fire sectors and range rings are also available.
- **Line of sight:** between two points or between the nearest own and enemy symbols. Trees and buildings block sight, but those at the observer's and target's own positions do not. Results: profile chart, distance, height change, bearing in degrees and mils, and the share of ground seen.
- **Viewshed:** visible and hidden ground from an observation point within a chosen radius.
- **Mobility:** GO / SLOW-GO / NO-GO from slope, land cover, water, roads, vehicle type (wheeled, tracked, foot) and dry or wet season.

Export as GeoJSON. For planning and training from open data. Confirm by reconnaissance.

Tactical symbols: flags stand on their own staff (the foot of the staff is the point), labels can show your text, your text plus symbol names, or be hidden, and each symbol can have a direction (an arrow on the ground). Use ✎ Edit to change a placed symbol.

## Digitize: your own roads, buildings, trees, ponds and orchards
**✏️ Digitize** opens the editor.
- **Road:** tap along a route and choose the type (national, provincial, district, village street, laterite track or footpath). The road is draped on a smoothed long profile with shoulders and textured (asphalt with markings, concrete, laterite or dirt). Every new road joins the **Drive** network.
- **Building:** a rectangle in 3 taps or any polygon, with floors, gable/hip/flat roof, wall and roof colours, and optional stilts (Khmer house). Built with the same builder as OSM buildings, so it has windows that light up at night.
- **Tree:** coconut, sugar palm, round tree, tall, rain tree or bush, using the same models as the forest, or **cashew**, **mango**, **tamarind** and **detailed sugar palm** (young, adult, old) from [Rupa 3D Studio](https://khgeo.github.io/rupa-3d/).
- **Pond:** water at bank level, with reflections.
- **Model:** place your own models from [Rupa 3D](https://khgeo.github.io/rupa-3d/). In Rupa, press Export → **Send to Cambodia 3D**; here, open Digitize → **📦 Model**, pick it (with its picture and height), set the scale and tap the map. Both apps are on khgeo.github.io, so they share this browser's storage; models stay on this computer. To put a model on the public map for everyone, add its GLB to the repo.
- **Orchard:** tap around a farm and it fills with rows of cashew or mango trees (6–12 m spacing, rows along the longest side, a few gaps). Choose young, adult, old or mixed ages. Each tree is one of several Rupa 3D models, so the rows are not clones. GeoJSON polygons with `kind = orchard` or `landuse = cashew` import as orchards.
- **Delete:** tap a feature to delete it.

Edits are saved in the browser and can be exported or imported as **GeoJSON** (works with QGIS).

New roads clear their way: trees, image houses and OpenStreetMap buildings under a road you draw are removed (and come back if you delete the road). The GeoPackage only holds what is still standing.

## Rupa 3D models
`models/rupa/` holds game-ready GLB models made with [Rupa 3D Studio](https://khgeo.github.io/rupa-3d/) (Smart Mesh, real size in metres):

![Cashew trees from Rupa 3D placed with Digitize → Model](docs/screenshots/digitize-cashew.jpg)

- **Rice hills** for all nine growth stages (germination → stubble). Within about 6 m of the camera (3.5 m on phones) the procedural rice is replaced by these, with textured blades and grains; further out the light procedural hills stay. Rebuilt in December 2026 after reference rice models: upright vase-shaped hills with leaf sheaths wrapping the lower stems, wider leaves, mature plants yellow-green under golden drooping panicles, and short cut stubble with ragged sheaths and green ratoon shoots.
- **Cashew trees**: two young (3–4 years), three adult and one old sprawling tree, used by Digitize → Tree and Orchard and on Cashew lots. They have real cashew bark from a photo, leaves in tufts at the branch ends (open crown), and bunches of red, orange, yellow and green apples with nuts (80–120 per grown tree, shown at 1.5× size so they read from a distance).
- **Mango trees**: one young (4 years), two adult and one old tree, used by Digitize → Tree and Orchard and on Fruit tree lots. Dense dark-green dome with leaves crowded in whorls at the shoot ends (from photos), some drooping red young leaves, real mango bark from a photo, and bunches of green mangoes hanging on long stalks.
- **Tamarind trees**: young (5 years), adult and old, in Digitize → Tree and Orchard. Broad dense dome of fine feathery leaves from a photo, stout trunk with grey blocky bark, a few red or light-green young leaves, and bunches of brown beaded pods (skin from a photo) hanging under the crown.
- **Sugar palms (detailed)**: young (8 years), adult (about 11 m) and old (about 20 m), in Digitize → Tree and Orchard. A tall egg-shaped crown of star-like fans split into stiff narrow leaflets (real leaf photo) on long pale stalks: the youngest point up, older ones hang with yellowing tips. Below it a long skirt of dead brown leaves, then a slim pale-grey trunk (photo bark) that is tan at the foot and often leans. Bunches of black fruit with orange caps. The palms placed automatically across the fields still use the light built-in model, because there can be thousands of them.
- **Coconut palms (detailed)**: young (4 years, no trunk yet), adult (about 11 m) and old (about 20 m), in Digitize → Tree and Orchard. About 25 arched feather fronds with hundreds of narrow leaflets held forward and down in a V (real leaf photo), the youngest upright and older ones hanging with yellowing tips, a dark fibrous crown with bunches of green and yellow coconuts, and a tall slender curving ringed trunk. Coconuts placed automatically by houses still use the light built-in model.
- **Shade and timber trees**: four new Rupa 3D species in Digitize → Tree (neem and rain tree also in Orchard): a broad shade tree with a dense crown on a heavy flared trunk, a tall dipterocarp (chheuteal, about 30 m) with a straight clear trunk of pale grey bark flaking in pink-tan plates, a broad umbrella crown of big oval leaves (real leaf photo) and hanging two-winged fruits, a multi-stem neem (sdao) with pale knobby bark and feathery leaves, and a rain tree (ampil barang) with a twisted dark trunk under a wide crown of fine leaves.
- **Cassava** (young, mid, tall; one to three stems with red petioles) and **bok choy** (young and grown), planted on lots by land use.

**Lots with a land use.** In Field Boundaries → a lot's *Land use*: **Cashew** fills the lot with rows of cashew trees (8 m, mostly adult with some young and old), **Fruit trees / orchard** with rows of mango trees (10 m, mostly adult with some young and old). The image-derived trees inside those lots are hidden so the rows replace them. Cashew, fruit, cassava, vegetable and pond lots get no rice plants or paddy water. **Cassava** lots get cassava in 1 m rows (out to about 60 m from the camera) and **Vegetables** lots get bok choy in 1 m beds with paths (out to about 25 m); a quarter of the lots are freshly planted (young plants), the rest grown.

To swap in your own, export a GLB from Rupa 3D with the same file name. Models load only when needed; if one is missing, the old plants are used.

## Houses from the image
Houses face the nearest road (when two roads are near, the closer one wins).
OpenStreetMap has few buildings in rural Cambodia. When OSM has none nearby, village houses are placed on built-up pixels within about 45 m of a road. They are oriented to the road, with gable or hip roofs, wood or plaster walls, and many on stilts. They can be switched off with *Houses from image*. These are inferred, not mapped.

## Time of day, weather, cinematic flight
- **Time of day (05:00–23:30):** the sun moves east → south → west. Dusk turns orange. At night there are stars and moonlight, and building windows light up.
- **Weather:** clear, haze (burning season), monsoon rain (falling rain, overcast, short visibility) and thunderstorm (wind-driven rain and lightning flashes).
- **🎥 Fly:** a slow cinematic flight around and across the area. Any click or key stops it.

## More realism
- **Junctions:** each road eases into the height of the more important road it joins over about 30 m, so side roads no longer step up or float at junctions.
- **Traffic:** vehicles keep a safe gap to the one ahead and slow down behind it. On two-way roads a faster vehicle pulls out to the left, passes, and pulls back in.
- **Night lights:** street lamps every ~35 m on main roads and town streets, with warm pools of light. Vehicles show headlight beams and red tail lights. Lights also come on in rain and storms.
- **Rice season:** the rice fields can show the image as photographed, or be tinted for planting (flooded, Jun–Jul), growing (green, Aug–Oct), ripening (golden, Nov–Dec) or harvested (stubble, Jan–May). Rice plants grow and shrink to match.
- **⏺ Rec:** records the 3D view (for example the 🎥 flight or a drive) as an MP4 or WebM video.
- **Esc:** leaves Walk or Drive and stops the flight, so you don't have to move the cursor to Exit (which turns the view).
- **Digitizing snaps** to road centrelines and ends, building and house corners, your own features, survey points and parcels. It also squares corners to 90° and closes a shape when you tap its first point. A yellow ring shows a snap and names the target. Turn it off with 🧲.

## Radar (📡)
Place a radar station on the ground: the antenna turns, a fan-shaped beam (from the horizon up to 40° elevation, shown as a dome; straight above is the cone of silence) scans the range rings and the radar scope (PPI) shows each aircraft when the sweep paints it (inside the range and above the radar horizon). Sources: **Simulation** (airliners, regional flights to Phnom Penh, Techo, Siem Reap and Sihanoukville, a helicopter and a drone), **Live flights** (open ADS-B data from adsb.lol / adsb.fi, refreshed every 10 s) or **Both**. Aircraft appear in 3D with call sign, flight level and speed; "Bring aircraft into the 3D view" scales the radar range down to the scene. The ADS-B sites mostly block web pages from reading them, so live data may need a free proxy: deploy `tools/flight-proxy.js` as a Cloudflare Worker and paste its address in the panel.

## Whole Earth (🌍)
Keep zooming out past the farthest view (or press 🌍). Zoom back in anywhere and high-resolution Esri imagery loads down to a few kilometres above the ground. and the scene becomes the globe, with your area marked as a small plate. The Earth shows the real day and night now, live clouds from the Himawari, GOES-East and GOES-West geostationary satellites (NASA GIBS, infrared, about 10–20 minutes old; Europe, Africa and the Indian Ocean are not covered by these three), live wind and temperature (Open-Meteo, animated; finer near where you look so storms show their turning), rain (NASA IMERG), tropical cyclones from GDACS with their past track, forecast track and wind areas, satellites on their real orbits from CelesTrak (Earth observation: Landsat 8/9 and Sentinel-1/2/3/5P/6 labelled with their orbit, ground track and imaging swath, and the next daylight imaging passes over your area for the next 10 days; GPS with PRN numbers and which GPS satellites your area sees now; space stations, brightest, GPS, weather, Starlink), aircraft with their routes (simulated world traffic, or live through your proxy via OpenSky) and your radar, which keeps scanning with its real range and the aircraft it detects. The ⓘ button hides the credits bar. Zoom down onto your area, or press "Back to my 3D area", to return.

| | |
|---|---|
| ![The globe at night with live aircraft, satellites and orbits](docs/screenshots/whole-earth.jpg) | ![Southeast Asia with live rain (NASA IMERG), wind and aircraft](docs/screenshots/whole-earth-rain.jpg) |


## Urban Analytics and rice mapping
Two of the QGIS plugins also run inside the 3D area (Earth Engine, project gee-geotech):
- **🏙️ Urban Analytics** (port of the Urban Analytics QGIS plugin): building-level population, walking and motorbike access to education, health and retail over the street network, amenity clusters, greenery, heat, flood exposure and livability for a chosen persona; tap a building for its numbers; export buildings as CSV or GeoJSON.
- **🌱 Rice Ecosystem Mapper** (port of the Rice Ecosystem Mapper QGIS plugin): rice ecosystems for one crop year from Sentinel-1 and Sentinel-2 time series (rainfed lowland, wet-season double, irrigated multiple-crop, dry-season irrigated, flood-recession, deepwater candidate), with hectares per class and crops per year, draped on the 3D ground. **Rice SOS Mapper** maps the planting date (start of season) the same way.

| | |
|---|---|
| ![Urban Analytics: livability per building for families with children](docs/screenshots/urban-analytics.jpg) | ![Rice Ecosystem Mapper draped on the 3D area along a river](docs/screenshots/rice-ecosystem.jpg) |

## Geospatial intelligence tools

![Change detection against the Esri Wayback archive: new roofs, roads, vegetation gain and water](docs/screenshots/change-detection.jpg)

- **Zoom to the cursor** in the 3D scene and on the globe; **right-click** finishes the line or area you are drawing (digitize, tactical, survey).
- **MGRS** grid references in the readout, and you can type an MGRS reference (e.g. `48P VU 58981 50268`) in Survey → Go to.
- **🕘 Change detection**: compare the scene with any older version of the Esri World Imagery archive (Wayback) for the same area — swipe, before / after, or a change map (new roofs, roads or clearing; vegetation gain; water) with the changed area in % and hectares.
- **🛰️ Intel** panel:
  - **📌 Notes**: pins on the ground with title, text, source, confidence (high / medium / low), time and an optional photo; listed, exported as GeoJSON, in the GeoPackage (intel_notes) and in the brief.
  - **🧭 Routes & access** on the road network (car, motorbike, truck, on foot): shortest route A → B with time and detour factor; "how far in N minutes" (roads coloured by quarter of the time); choke points — the road pieces most trips depend on (sampled betweenness) and all bridges.
  - **⚠️ Alerts** within 100–1,000 km: GDACS (earthquakes, cyclones, floods, volcanoes, wildfires, drought), NASA EONET and NASA VIIRS fire detections of the last two days; "Watch" checks every 15 min and notifies you of new ones.
  - **🔢 Count**: tap one example object (roof, vehicle, boat, tree crown); similar ones in the whole area are found and counted, also in the older image from Change detection (then vs now), and can be exported as GeoJSON.
  - **🔗 Share**: a link with the area, view, notes, tactical symbols and drawings; opening it rebuilds the area with that work.
- **▶ Time-lapse** in 🕘 Change detection plays every archive image version of the area in turn.
- **📝 GEOINT area brief** (🗺 panel): one printable page (save as PDF) with location (lat/lon, UTM, MGRS), nearest settlements, 3D view and image, terrain, land cover, roads and buildings, weather now and for 3 days, change detection, next Landsat / Sentinel passes, tactical overlay, radar picture and survey points.

## Live weather
In ⛅ Environment, "Live weather & time here" reads the current weather for the area from Open-Meteo (temperature, humidity, cloud, wind, rain, today's range) every 15 min and sets the scene's weather and the local time.

## Survey: measure, mark and go to

| | |
|---|---|
| ![Survey → Area: flat and 3D surface area, perimeter, elevation and cut/fill](docs/screenshots/survey-area.jpg) | ![Survey → Distance along the ground with segment slopes and an elevation profile](docs/screenshots/survey-distance.jpg) |

Open **📐 Survey**. It has three tools:
- **📍 Points:** tap to drop points. In Walk mode the surveyor carries a GNSS rover pole (antenna, controller and level bubble), and **Mark** (or the M key) records the point where the pole tip touches the ground. Each point gets an ID, a code (corner, tree, well…), lat/lon, UTM 48N E/N and an elevation. A stake with a flag and a label is drawn at each point.
- **📏 Distance:** a route draped on the terrain. Results: distance along the ground (3D), horizontal distance, straight A→B, climb and descent, height change and grade, steepest slope over 10 m, and bearing. Each segment is labelled with its length and slope, and an elevation profile is drawn.
- **⬠ Area:** a draped, filled polygon. Results: map area and 3D surface area (in m² and ha), 2D and 3D perimeter, and min/mean/max elevation.

**Go to a coordinate:** accepts lat/lon in decimal or degrees-minutes-seconds, or UTM (zone 48N by default).
- **🎯 Stake out** places a pulsing green beacon at the coordinate. The inset map shows a line to it and the distance, bearing and Δh.
- **🚶 Walk there** walks you to it, running if it is far away.
- **⤓ Jump** puts you on the spot.

**Export:** CSV, GeoJSON (points plus the line or area) and KML.

Also in the Survey panel:
- **Cut / fill:** for an area, enter a design level (the mean elevation by default). A pink plane shows the level, and you get cut and fill volumes in m³, the net surplus or shortfall, and the number of truckloads.
- **Parcels:** save a measured area as a named parcel. It is drawn in orange with a name and area label, kept in the browser, and included in the GeoJSON export.
- **Stake-out list:** import a CSV of points (lat/lon or UTM E/N, with or without a header). Use ◀ ▶ to step through them. Marking a point within 0.5 m of a target counts it as staked.

Heights come from the terrain model (a few metres of error). Measurements use the real heights, not the exaggerated view.

## Cross-section: soil and geology
Tap **✂ Cross-section**, then tap point A and point B on the ground or on the inset map. A profile opens with these parts:
- **Section:** the ground line at real elevation, with the vertical exaggeration stated. Under it are the soil layers, a weathered zone and the rock unit, drawn with geological patterns (sandstone dots, limestone bricks, granite crosses, volcanic v's and so on). Water along the line is marked.
- **Soil strip:** USDA texture classes for 0–5, 5–15, 15–30, 30–60, 60–100 and 100–200 cm, computed from SoilGrids sand, silt and clay. Topsoil is drawn darker where organic carbon is higher.
- **Legend:** the units and soil classes found along the line.
- **Exports:** PNG and CSV. The CSV has distance, lon/lat, elevation, geology unit, and soil class with sand/silt/clay/SOC at each depth.
- **3D:** a cut wall along the line shows the same layers, and the sides of the block switch from plain brown to the real soil and geology at each edge.

Data:
- **Soil:** ISRIC SoilGrids 2.0, read live as GeoTIFF from its WCS for the area only.
- **Geology:** the Open Development Cambodia *Geology of Cambodia 2006* map, rasterised to 0.002° (`data/geology.png`, 180 KB, unit ids 1–22).
- **Depth assumptions:** depths below the soil are **schematic, not measured.** Young alluvium continues to the bottom of the section. Old alluvium is about 20 m deep over unknown bedrock. Hard rock has a weathered zone about 2–8 m deep. Borehole, well or groundwater data can be added later to replace these assumptions.

## Clouds
When **Fill clouds in 3D** is on, clouds are found in the satellite image: bright, grey, large patches, so small white roofs are ignored. Each cloudy tile is then replaced from a clear source, tried in this order:
1. The other provider (Google or Esri).
2. Older **Esri World Imagery Wayback** versions. Only versions that actually differ at that spot are tried.
3. **Sentinel-2 cloudless 2024** (EOX, 10 m), which never has clouds.

The replacement is colour-matched to the surrounding image, cloud shadows are replaced too, and the edges are feathered. Any area that stays cloudy is marked unknown, so it doesn't count in the land-cover summary and gets no trees.

## Data
`data/13/{x}/{y}.json` holds 8,951 compact tiles cut from `cambodia-261109_osm.pbf`. They contain roads, rail, waterways, water, land use and buildings, with coordinates delta-encoded in micro-degrees. To rebuild them from a newer PBF:

```
pip install osmium shapely
cd tools && python extract.py cambodia-latest.osm.pbf && python tile.py
```

## Credits
Imagery © Esri, Maxar, Earthstar Geographics (or © Google) · Terrain: Mapzen / AWS Terrain Tiles · © OpenStreetMap contributors (ODbL) · Three.js, MapLibre GL JS.
Geoinformatics and Research Lab, Department of Geography and Land Management, RUPP.

## Licence
The 3D models are © YAM Sarath, [CC BY-NC 4.0](LICENSE.md): free for non-commercial use with credit. Map data, photos and models by others keep their own licences, listed in [LICENSE.md](LICENSE.md).
