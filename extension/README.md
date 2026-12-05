# AtlasTools — pilot browser extension (v0.7.9)

A browser extension for **Chrome, Edge and Safari**, for a pilot with selected schools, distributors and colleagues. It
adds two things to **any ArcGIS Atlas app** (National Geographic MapMaker, or a distributor's own Atlas app), inside the
app's own panels. An experimental pilot; not an official Esri or National Geographic product.

- **Add data** (MapMaker's **Add layer** window → **My data (CSV)**, or drop a CSV file on the map): AtlasLab 5.0's Add
  data panel. Style cards (Locations, By type, By size, Colour & size, Type & size, Pie charts), the columns each style
  uses, shape, colour, colour ramps, size, names on the map, rows placed **by country** (as a point or the country's
  outline), and **Show as columns in 3D**. Up to 1,000 rows and 10 MB, with a live preview. A spreadsheet layer has
  **Change style**. Since 0.7.0 (a persona review, Dec 2026):
  - A first step says what a file needs (headings in row 1, a row per place, latitude and longitude or a country, how
    to get a CSV from Google Sheets or Excel) and offers an example file (a made-up litter survey on the National
    Mall, made in the page: nothing is downloaded).
  - Then: "Found 15 places" (the heading), the map style (each card says what it shows, or what a greyed-out card needs), the
    columns as sentences ("Make points bigger for more [Cans ▾]"), **Show names on the map** (on at first for files
    of up to 30 places with a name column), the layer name, and **More options** (shape, colour, size, 3D columns).
  - It doesn't start by colouring places by a column with a different word in every row (a site name, a country code).
  - No **Swap latitude and longitude** button (as AtlasLab 5.0.0-beta.79): points that land somewhere unexpected are a
    moment to work out why. The messages ask "are your latitude and longitude the right way round?"
  - Spreadsheets as schools download them (AtlasLab CSV 3.8): thousands separators, N/A cells, notes above the headings.
  - The message after adding stays until closed, and points to Show only (and to 3D for columns).
  - Colour names show on the colour swatches; US English browsers see "color" and "gray".
- **Show only** (a filter; in the Map layers panel, on any feature layer, MapMaker's own or the student's). Each rule
  reads as a sentence: "Show areas where [Biome name ▾] [is one of ▾] [✓ Tropical … ✓ Mangroves]".
  - It starts on the field the layer's legend uses, with tick boxes when a field has 30 values or fewer, so students
    pick real values instead of guessing exact words.
  - Numbers that are really codes (whole numbers, 20 or fewer, such as a biome number) get tick boxes, with no chart or
    average. Amounts get a chart of their values, closed until opened.
  - The count names what it counts: "847 areas on the map, all showing", then "Showing 259 of 847 areas (588 hidden)."
  - Changes show on the map as they are made. **Done**, ✕ and Escape keep them; **Clear all** shows everything again.
    Rules can be added ("and where" / "or where"). The button reads **Show only (on)** while a layer is filtered.
  - Changed after a persona review (Dec 2026: Jordan, Kayla, Tariq, Priya and Dana from the reviewer bank) of the
    earlier Filter panel, which started on the wrong field, threw the filter away on ✕, and counted "847" of nothing.

**Where the buttons are (0.7.4, checked in MapMaker on 3 Dec 2026):** in the Map layers panel, on the layer's own row of
tools, after Remove (⊗): a thin | line, then **Show only** (with its words; in the app's blue while the layer is
filtered) and, on a spreadsheet layer, **Change style** (an icon, like the app's own). Their tooltips start
"AtlasTools:". Both fit on the row with a filter on or off. If the row isn't there, they go under it in an AtlasTools
group; if the layer's panel can't be reached, they fall back to the layer's own actions (an icon, or a "…" menu). Add
data has no button of its own (0.7.3): it is in MapMaker's Add layer window.
Both panels say **AtlasTools · pilot** at the top, so it's clear they aren't part of the app.

Spreadsheet layers, their filters and their columns carry into MapMaker's 3D view. Since 0.5.0, Add data, Change style
and Show only also work in 3D: the preview is drawn on the 3D map, and the change is made to the 2D layer (the one
MapMaker saves) and copied to 3D at once. Since 0.7.5 a filter on one of MapMaker's own layers (Biomes, say) shows in
both views too, and Show only stays open when switching between 2D and 3D.
**0.5.0 to 0.7.0 (3D editing, any Atlas app, the placement of the buttons, the new Add data panel) have not been tested live yet;** the Add data panel is checked in a simulated page (`npm run test:panel`). Its text is in English only.

**For schools:** it collects nothing, stores nothing and sends nothing (see [PRIVACY.md](PRIVACY.md)). The guide for
school IT teams is [SCHOOLS.md](SCHOOLS.md). Building the Safari version: [SAFARI.md](SAFARI.md).

Version 0.4.1 renamed the extension AtlasTools (it was MapMaker Add Data in 0.4.0). Version 0.4.0 removed local save (.amap files). The version with local save is 0.3.0, on the `extension-columns` branch.

## Packages

`npm install`, then `npm run package`:

| File | For |
|---|---|
| `packages/atlastools-chromium-v0.7.9.zip` | Chrome Web Store and Microsoft Edge Add-ons (the same package works in both); also Load unpacked for testing |
| `packages/atlastools-safari-v0.7.9.zip` | Apple's Safari packager (Xcode or App Store Connect) |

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
- While the Show only panel is open, the map previews through the layer view's filter, so nothing is fetched again. Counts
  are one count request after typing pauses; the chart is one request for that field's numbers (no shapes). (Twenty
  requests at once, one per bar, were refused by ArcGIS Online as too many.)
- MapMaker's 3D view has a separate map: spreadsheet layers are copied to it on switching (draped on the ground, pie
  charts as sized circles, columns as cylinders), with their filters.

**0.7.1** (after Jason's first look at 0.7.0 in MapMaker, 3 Dec 2026):
- 3D columns take the points' shape, as AtlasLab 5.0.0-beta.80 (Columns 0.5). A diamond chosen in 2D was still a cylinder in 3D. Now: circle → cylinder, square → square column, diamond → square column turned 45°, triangle → three-sided spike.
- The **Add data** button next to the toolbar has its own white card. Before, it had no background and the map showed through.
- Style cards line up at the top.

**0.7.9:** a patient start (Jason's Errors page: "This version of the app isn't supported" on a World War I map that works). AtlasTools gave up after 10 s waiting for MapMaker's modules or 60 s for the map, and both said the app wasn't supported. A slow load or a sign-in could cause either; the map loaded normally when checked (2D ready in about 9 s). Now it waits up to a minute for MapMaker's module loader, tries the modules three times (30 s each) and waits for the map with no limit. Only modules that are really missing say "not supported"; a timeout says to reload. The reason is added to the console message.

**0.7.8:** Show only keeps to the panel's width (Jason: on the Trans-Atlantic Slave Trade ports layer it scrolled sideways). A rule's box was as wide as its widest list (a long field name), which pushed it past the panel. Now the field list fills the panel's width and a typed value gets its own full-width line. Checked in Chrome with a stand-in layer with a long field name: 644 px of content in a 380 px panel before, 380 px after.

**0.7.7:** Show only and Change style show only on layers that are turned on, and whose groups are turned on (Jason: they showed on layers that were off). They appear and go as the layer's tick box changes. A filter already set stays on a layer while it is off. Checked in MapMaker on Plate Tectonics: the buttons hide on Volcanic Eruptions and Plate Boundaries while they are off, and on the grids inside the Latitudes and Longitudes group while the group is off.

**0.7.6:** fixes 0.7.5, where the panel stayed open on the switch but the filter wasn't set in 3D (Jason). Show only looked for the layer's 3D copy through the 3D view, which counts as missing while 2D is on screen, so Done set only the 2D layer. It now finds the other copy in the other map at Done (checked in MapMaker: Biomes' 3D copy is found with 2D on screen and the 3D view not yet ready).

**0.7.5:** filters carry between 2D and 3D (Jason: a Biomes filter set in 2D wasn't in 3D, and the panel closed on the switch).
- Done sets the filter on both views' copies of the layer: MapMaker's 2D and 3D maps hold copies with the same id (checked on Biomes). So the 2D map, which MapMaker saves, has a filter set in 3D too.
- Switching to 3D also copies 2D filters on MapMaker's own layers to 3D, for a filter set before the 3D map was made.
- Show only stays open across the switch: it keeps its rules and opens again on the same layer in the new view. Add data and Change style still close (their preview belongs to one view).
- Checked in MapMaker: Biomes filtered to Boreal forests on both copies before 3D was ready; in 3D only the boreal forests show (26 areas). The panel staying open is not yet checked live.

**0.7.4:** Show only and Change style on the layer's own row of tools, after Remove (Jason). Checked in MapMaker with the Map layers code injected into the page: both fit on the row, filter on or off, and their clicks reach the panels.

**0.7.3:** no Add data button next to the toolbar (Jason: it took too much space from Atlas, and there were already two ways to add data). Add data is in MapMaker's **Add layer** window (**My data (CSV)**) and by dropping a CSV file on the map.

**0.7.2:**
- **Add data fits without scrolling** on a 1080p screen (Add data panel 0.6.1), even with pie charts: the heading says
  what was found ("Found 15 places"), cards are smaller, each choice sits on one line, the greyed-out cards' explanation
  is their tooltip, and the summary of choices is read out by screen readers but not shown. Measured in Chrome at
  MapMaker's layout: 465–535 px of choices in about 800 px. On a 1366×768 Chromebook about 340 px fits, so it still
  scrolls there; Add to map stays in view. `npm run test:fit` repeats the check (needs Chrome and playwright-core).

Seen working in MapMaker by Jason (0.7.0): the first step, the panel with a 15-place file, a Colour & size layer with diamonds and names, and its columns in 3D.

## Tested on live MapMaker (3 Dec 2026, Chromium)

- Add data: a trees CSV dropped on the map, styled and added.
- Filter on the spreadsheet layer: Height at least 10 (chart, sentence, "3 shown, 2 hidden, out of 5"); Apply sets the
  filter and the action reads Filter (on); reopening reads the filter back; a second condition (Species is one of Plane)
  with tick boxes of the field's values; Escape puts the layer back as it was.
- Filter on MapMaker's own Biomes layer (847 features from ArcGIS Online): a list of 250 ecoregion names to choose from,
  a chart of Biome number, "259 shown, 588 hidden, out of 847".
- 3D: the spreadsheet layer's filter is on its 3D copy (3 of 5 shown).
- MapMaker's Save panel has only its own Screenshot and Save map again.
- Accessibility audit of the Add data panel, Filter panel (now Show only) and About box: every control named, no duplicate ids, all
  text at least 4.5:1 contrast, targets at least 24 px; About opens with focus on Close.
- MapMaker's own Save map, signed in, keeps added spreadsheet data in the saved map (checked by Jason, 2 Dec 2026).
- Not tested: Safari (needs a Mac); screen readers by a person; managed Chromebooks; whether a saved map also keeps
  filters and the Show as columns in 3D setting, and Change style on a reopened map.

## Versions

Shown in the About box (Add data panel → About AtlasTools).

| Part | Version |
|---|---|
| Extension | 0.7.9 |
| Add data panel | 0.6.1 |
| Show only panel (filter) | 2.3 |
| Places in the app's panels | 4.1 |
| Spreadsheet layers in 3D | 1.3 |
| Columns in 3D (as AtlasLab 5.0) | 0.5 |
| Spreadsheet import (AtlasLab `lib/csv.js`) | 3.8 |
| Filter conditions (AtlasLab `lib/filter.js`) | 1.5 |
| Countries (AtlasLab `lib/countries.js`) | 1.0 |

## Developing

`npm install`, `npm run build` (writes `dist/atlastools.js`; the build fails if the code contains evaluated text,
storage, cookies or tracking calls), `npm test` (the pure parts: filters, limits, 3D copies, messages, the example file, no storage or
network calls), `npm run test:panel` (the Add data panel in a simulated page, British and US English), `npm run package` (the store packages). The vendored AtlasLab files are listed in
`vendor/atlaslab/SOURCE.md`.
