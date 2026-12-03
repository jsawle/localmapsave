# AtlasTools — pilot browser extension (v0.5.0)

A browser extension for **Chrome, Edge and Safari**, for a pilot with selected schools, distributors and colleagues. It
adds two things to **any ArcGIS Atlas app** (National Geographic MapMaker, or a distributor's own Atlas app), inside the
app's own panels. An experimental pilot; not an official Esri or National Geographic product.

- **Add data** (MapMaker's **Add layer** window → **My data (CSV)**, or drop a CSV file on the map): AtlasLab 5.0's Add
  data panel. Style cards (Locations, By type, By size, Colour & size, Type & size, Pie charts), the columns each style
  uses, shape, colour, colour ramps, size, labels, swapping latitude and longitude, rows placed **by country** (as a
  point or the country's outline), and **Show as columns in 3D**. Up to 1,000 rows and 10 MB, with a live preview.
  A spreadsheet layer has **Change style** in MapMaker's Map layers panel.
- **Filter** (MapMaker's **Map layers** panel → **Filter** on any feature layer, MapMaker's own or the student's):
  AtlasLab 5.0's plain Filter panel. "Show *Earthquakes* where", visible labels, the few conditions students use most
  first (More… for the rest), a chart of a number field's values with the kept bars in blue, several conditions
  (every one, or any one), and the filter said back as a sentence: "Showing trees where Height is at least 10. 3 shown,
  2 hidden, out of 5." The action reads **Filter (on)** while a layer is filtered.

Spreadsheet layers, their filters and their columns carry into MapMaker's 3D view. Since 0.5.0, Add data, Change style
and Filter also work in 3D: the preview is drawn on the 3D map, and the change is made to the 2D layer (the one
MapMaker saves) and copied to 3D at once. A filter on one of MapMaker's own layers belongs to the view it was set in.
**0.5.0 (3D editing, any Atlas app) has not been tested live yet.** Its text is in English only.

**For schools:** it collects nothing, stores nothing and sends nothing (see [PRIVACY.md](PRIVACY.md)). The guide for
school IT teams is [SCHOOLS.md](SCHOOLS.md). Building the Safari version: [SAFARI.md](SAFARI.md).

Version 0.4.1 renamed the extension AtlasTools (it was MapMaker Add Data in 0.4.0). Version 0.4.0 removed local save (.amap files). The version with local save is 0.3.0, on the `extension-columns` branch.

## Packages

`npm install`, then `npm run package`:

| File | For |
|---|---|
| `packages/atlastools-chromium-v0.5.0.zip` | Chrome Web Store and Microsoft Edge Add-ons (the same package works in both); also Load unpacked for testing |
| `packages/atlastools-safari-v0.5.0.zip` | Apple's Safari packager (Xcode or App Store Connect) |

For a teacher's own test on Chrome or Edge: unzip the Chromium package, open `chrome://extensions` (or
`edge://extensions`), turn on Developer mode, click **Load unpacked** and choose the folder. Students on managed devices
need it published to a store and installed by their IT team (SCHOOLS.md).

## How it works

- A content script that runs in the Atlas app's own page (`"world": "MAIN"`), only on `https://www.arcgis.com/apps/instant/atlas/*`
  and `https://*.maps.arcgis.com/apps/instant/atlas/*` (an organization's own address), and only when the address has an
  app id. Since 0.5.0 it works on any Atlas app, not just MapMaker's. Not covered: Atlas on ArcGIS Enterprise portals.
- It reaches MapMaker's map through the map component (`<arcgis-map>.view`) and the ArcGIS SDK through MapMaker's own
  module loader. If either is missing after a MapMaker update, it turns its buttons off and says so.
- Its panels live in a shadow root, so its styles and MapMaker's can't affect each other.
- The spreadsheet, style and filter logic is AtlasLab 5.0's own code (`vendor/atlaslab/`), so layers and filters come out
  the same as in 5.0 (filters are the layer's `definitionExpression`, as Map Viewer saves them).
- While the Filter panel is open, the map previews through the layer view's filter, so nothing is fetched again. Counts
  are one count request after typing pauses; the chart is one request for that field's numbers (no shapes). (Twenty
  requests at once, one per bar, were refused by ArcGIS Online as too many.)
- MapMaker's 3D view has a separate map: spreadsheet layers are copied to it on switching (draped on the ground, pie
  charts as sized circles, columns as cylinders), with their filters.

## Tested on live MapMaker (3 Dec 2026, Chromium)

- Add data: a trees CSV dropped on the map, styled and added.
- Filter on the spreadsheet layer: Height at least 10 (chart, sentence, "3 shown, 2 hidden, out of 5"); Apply sets the
  filter and the action reads Filter (on); reopening reads the filter back; a second condition (Species is one of Plane)
  with tick boxes of the field's values; Escape puts the layer back as it was.
- Filter on MapMaker's own Biomes layer (847 features from ArcGIS Online): a list of 250 ecoregion names to choose from,
  a chart of Biome number, "259 shown, 588 hidden, out of 847".
- 3D: the spreadsheet layer's filter is on its 3D copy (3 of 5 shown).
- MapMaker's Save panel has only its own Screenshot and Save map again.
- Accessibility audit of the Add data panel, Filter panel and About box: every control named, no duplicate ids, all
  text at least 4.5:1 contrast, targets at least 24 px; About opens with focus on Close.
- MapMaker's own Save map, signed in, keeps added spreadsheet data in the saved map (checked by Jason, 2 Dec 2026).
- Not tested: Safari (needs a Mac); screen readers by a person; managed Chromebooks; whether a saved map also keeps
  filters and the Show as columns in 3D setting, and Change style on a reopened map.

## Versions

Shown in the About box (Add data panel → About AtlasTools).

| Part | Version |
|---|---|
| Extension | 0.5.0 |
| Add data panel | 0.4 |
| Filter panel | 1.1 |
| Places in MapMaker's panels | 2.0 |
| Spreadsheet layers in 3D | 1.3 |
| Columns in 3D (as AtlasLab 5.0) | 0.4 |
| Spreadsheet import (AtlasLab `lib/csv.js`) | 3.7 |
| Filter conditions (AtlasLab `lib/filter.js`) | 1.5 |
| Countries (AtlasLab `lib/countries.js`) | 1.0 |

## Developing

`npm install`, `npm run build` (writes `dist/atlastools.js`; the build fails if the code contains evaluated text,
storage, cookies or tracking calls), `npm test` (the pure parts: filters, limits, 3D copies, messages, no storage or
network calls), `npm run package` (the store packages). The vendored AtlasLab files are listed in
`vendor/atlaslab/SOURCE.md`.
