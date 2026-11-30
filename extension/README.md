# MapMaker Local Save — pilot browser extension (v0.1.0)

A Chrome/Edge extension for a **small pilot with selected schools**. While National Geographic MapMaker is open, it adds a
small toolbar at the bottom of the map:

- **Open**: reopen a map saved on this device (`.amap`)
- **Save / Save as…**: save the whole map to a file on this device (school network drive, Google Drive folder, etc.)
- **Add data**: add a CSV file of the class's own data (up to 1,000 rows), styled with a live preview
- **⋯ › Save a locked copy…**: for a teacher sharing a class map, or a student handing in finished work. Save on a
  locked map always makes the student's own copy.
- **⋯ › About**: versions and credit

Students can also drag a CSV or an `.amap` file onto the map.

Nothing is sent anywhere by the extension. Files are read and saved on the device. No account is needed.

The purpose is to see whether local save and add-your-own-data get used across several lessons, so the evidence can
decide whether to build them into the Atlas Instant App itself.

## Install (pilot)

**Teacher laptop / desktop Chrome or Edge**
1. Unzip the folder.
2. Open `chrome://extensions` (Edge: `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and choose the unzipped folder (the one containing `manifest.json`).
4. Open MapMaker. The toolbar appears at the bottom of the map.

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
- **Save** writes MapMaker's own web map (`map.toJSON()`) plus the sketches, as a standard web map (Web Map
  Specification). It uses the same layer format as AtlasLab 5.0 (`vendor/atlaslab/doc.js` and `csv.js` are 5.0's own
  code), so a file opens in Atlas 5.0, and a 5.0 file opens here. Each sketch also keeps its exact MapMaker symbol and
  pop-up (`_mm`), so it reopens in MapMaker exactly as drawn.
- **Open** reloads MapMaker on the map the file came from (`mapmakerSource.webmap`). It then puts back the
  student's changes: layers added or removed, visibility, opacity, basemap, CSV layers, sketches, bookmarks and view.
  Reopened sketches go into MapMaker's own sketch layer, so MapMaker's Sketch tools can select and edit them.

## Tested on live MapMaker (30 Nov 2026)

Save → Open round trip on the Biomes map. Checked: hidden layer, CSV layer with style and labels, sketches (point,
MapMaker vector pin with pop-up, text) and view. Sketches editable again with MapMaker's Sketch tool. CSV drag and
drop with live preview and zoom to the data. Locked copy: opening it shows a note, and Save makes a new file instead of
overwriting.
Not tested in the live page: the native Save/Open windows (they were replaced by test stand-ins), managed Chromebooks,
real classroom wifi.

## Known limits

- 2D only. In MapMaker's 3D mode the buttons say "switch to 2D".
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
| Extension | 0.1.0 |
| Map file format (.amap) | 1.0 |
| Map file reader (AtlasLab `lib/doc.js`) | 3.6 |
| Spreadsheet import (AtlasLab `lib/csv.js`) | 3.7 |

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
