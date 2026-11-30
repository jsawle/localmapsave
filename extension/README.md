# MapMaker Local Save — pilot browser extension (v0.3.0)

A Chrome/Edge extension for a **small pilot with selected schools**. Its controls sit inside MapMaker's own interface:

- **MapMaker's Save panel** (the toolbar's Save, or More tools › Save on smaller screens): two more tiles next to
  Screenshot and Save map. **Save to device** saves the whole map to a file (school network drive, Google Drive folder,
  etc.), writing back to the same file once one is open. **Open from device** reopens a saved `.amap`. Under them:
  "Saving to …" with **Save a copy…**, the pilot version, and **About**.
- **MapMaker's Add layer window**: a **My data (CSV)** button in its header. Add data is AtlasLab 5.0's panel: style cards
  (Locations, By type, By size, Colour & size, Type & size, Pie charts), the columns each style uses, pie columns, shape,
  colour, colour ramps (and reversing them), size, labels, swapping latitude and longitude, and rows placed **by
  country** as a point or the country's outline (By number shading for areas). Up to 1,000 rows, with a live preview.
  The panel sits to the left of the map rather than covering it, so the preview stays in view.
- **MapMaker's Map layers panel**: layers added from a spreadsheet get a **Change style** action (palette icon), which
  reopens the same panel with the layer's current style.

Students can also drag a CSV or an `.amap` file onto the map.

Nothing is sent anywhere by the extension. Files are read and saved on the device. No account is needed. (Placing rows by
country fetches country outlines from Esri's World Countries layer.)

The purpose is to see whether local save and add-your-own-data get used across several lessons, so the evidence can
decide whether to build them into the Atlas Instant App itself.

## Install (pilot)

**Teacher laptop / desktop Chrome or Edge**
1. Unzip the folder.
2. Open `chrome://extensions` (Edge: `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and choose the unzipped folder (the one containing `manifest.json`).
4. Open MapMaker. The new tiles are in MapMaker's Save panel, and My data (CSV) is in Add layer.

**Managed Chromebooks (students)**
Developer mode and unpacked extensions are normally blocked on managed Chromebooks, so the district's Google Workspace
admin has to install the extension for the pilot users. In practice that means either publishing it (e.g. as an
unlisted Chrome Web Store item) or self-hosting it for the admin to force-install. Publishing needs an owner who can
accept the store's developer terms. That should be agreed with Esri/National Geographic, not done personally.

## Where it runs

Only on `https://www.arcgis.com/apps/instant/atlas/*` with MapMaker's appid (`0cd1cdee853c413a84bfe4b9a6931f0d`),
listed in `src/main.js` (`ALLOWED_APPIDS`). It does nothing on other Atlas apps, by design for the pilot.

## How it works

- It runs in the MapMaker page and finds the live map through MapMaker's map component (`<arcgis-map>.view`, a
  documented property). It reaches the ArcGIS SDK classes (WebMap, Graphic, GraphicsLayer) through MapMaker's own module
  loader (`window.require`). **That loader is internal to Atlas and undocumented.** If an Atlas update removes it,
  the extension turns its buttons off and says so. It does not break MapMaker.
- **Where the controls go** (`src/hooks.js`): MapMaker's Save panel is rebuilt each time it opens, so the tiles are added
  whenever it appears (they copy MapMaker's own tile markup). The Add layer window is a Calcite dialog, and the button goes
  in its documented `header-actions-end` slot. Map layers is the SDK's `<arcgis-layer-list>`, and Change style is added
  through its documented `listItemCreatedFunction` (MapMaker's own function still runs first). If MapMaker's toolbar
  isn't found at all, a small toolbar of the extension's own appears at the top left of the map instead.
- **Save** writes MapMaker's own web map (`map.toJSON()`) plus the sketches, as a standard web map (Web Map
  Specification). It uses the same layer format as AtlasLab 5.0 (`vendor/atlaslab/` is 5.0's own code), so a file opens
  in Atlas 5.0, and a 5.0 file opens here. Each sketch also keeps its exact MapMaker symbol and pop-up (`_mm`), so it
  reopens in MapMaker exactly as drawn. Maps locked in Atlas 5.0 are never saved over (Save makes a copy). The extension
  itself doesn't make locked copies.
- **Open** reloads MapMaker on the map the file came from (`mapmakerSource.webmap`). It then puts back the
  student's changes: layers added or removed, visibility, opacity, basemap, CSV layers, sketches, bookmarks and view.
  Reopened sketches go into MapMaker's own sketch layer, so MapMaker's Sketch tools can select and edit them.

## Tested on live MapMaker (30 Nov 2026)

v0.1: Save → Open round trip on the Biomes map. Checked: hidden layer, CSV layer, sketches (point, MapMaker vector pin
with pop-up, text) and view. Sketches editable again with MapMaker's Sketch tool.
v0.2, in MapMaker's wide toolbar (1900 px) and compact toolbar (1024 px):
- the tiles in the Save panel and the "Saving to … · Save a copy…" line
- My data (CSV) in Add layer
- a country CSV placed as points, then as outlines shaded By number with the Greens ramp and labels
- the layer added, then Change style from Map layers (style read back exactly), reversed Oranges applied in place
- saved and reopened with that style intact
- point styles: pie columns, square purple 20 px markers
v0.2.1: a pie chart layer and a labelled layer at 60% opacity added in 2D appear in 3D (circles for the pies), a layer
hidden in 3D is hidden back in 2D, and a layer removed in 2D is gone from 3D.

v0.3.0: a trees CSV styled Type & size with **Show as columns in 3D** ticked draws as coloured cylinders in 3D, their
heights following the Height column. The setting is saved in the .amap file (`atlasColumns3d`, the property AtlasLab 5.0
uses), Change style opens with the box ticked, and unticking it brings back flat points in 3D. Reopening a saved file
with columns is covered by the automated tests (the file keeps the setting) but wasn't repeated live.
Not tested in the live page: the native Save/Open windows (they were replaced by test stand-ins), managed Chromebooks,
real classroom wifi.

## Known limits

- Spreadsheet layers show in MapMaker's 3D view (copied to its separate 3D map when switching, draped on the ground;
  visibility and opacity changed in 3D carry back to 2D). Pie charts don't draw in 3D, so there they show as circles
  sized by the pie total. Adding data, Change style, Save and Open work in 2D: in 3D they say "switch to 2D".
- **Show as columns in 3D** is offered for point styles sized by a number (not pie charts or country areas). It is
  ticked in the Add data panel in 2D and only changes the 3D view: each point becomes a cylinder, as tall as its number
  (from zero, unless a value is below zero), coloured as in 2D, as thick as the Size slider. The heights are worked out
  exactly as AtlasLab 5.0 does, so files open the same way in both.
- The tiles and buttons depend on MapMaker's current panel markup. If it changes they may not appear, in which case
  the small fallback toolbar is the way in.
- Switching maps with MapMaker's own **Open map** can't be intercepted, so unsaved work is lost without a warning.
  Closing or reloading the tab does warn.
- Opening a file reloads the page (a second or two).
- In Atlas 5.0, MapMaker's vector symbols reopen as plain coloured shapes (5.0 rebuilds sketches from colour and
  size), and pop-up pictures that are web addresses are dropped by 5.0's file checks. In MapMaker and Map Viewer they
  are exact.
- Excel files: the student is asked to save as CSV first.
- Chrome and Edge only (Manifest V3). iPads would need a separate Safari extension.

## Versions

| Part | Version |
|---|---|
| Extension | 0.3.0 |
| Map file format (.amap) | 1.0 |
| Add data panel | 0.3 |
| Places in MapMaker's panels | 1.0 |
| Spreadsheet layers in 3D | 1.1 |
| Columns in 3D (as AtlasLab 5.0) | 0.4 |
| Map file reader (AtlasLab `lib/doc.js`) | 3.6 |
| Spreadsheet import (AtlasLab `lib/csv.js`) | 3.7 |
| Countries (AtlasLab `lib/countries.js`) | 1.0 |

Bump the extension version (manifest.json and `EXT_VERSION` in `src/format.js`) on every release, and the format
version whenever the file layout changes.

## Developing

```
npm install
npm test          # format tests, including that AtlasLab 5.0's reader opens the files
npm run build     # -> dist/mapmaker-localsave.js (the file Chrome loads)
```

`dist/` is committed so the folder can be loaded unpacked straight away.

Created by Jason Sawle
