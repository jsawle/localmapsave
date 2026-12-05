# AtlasTools (pilot): a guide for school IT teams

This guide is for reviewing the extension and installing it for a pilot class. Version 0.7.9.

## What it does

It adds three things to National Geographic MapMaker:

- **Add data:** a student adds a CSV file (up to 10 MB and 1,000 rows), chooses how it looks (points, sized or coloured
  by a column, pie charts, or countries shaded by a number), and it appears on the map. Also from the Add layer window
  ("My data (CSV)") or by dropping the file on the map. Before choosing a file, the panel says what the file needs and
  offers an example file to try (a made-up litter survey; it is made in the browser, not downloaded).
- **Show only (a filter):** in the Map layers panel, any feature layer (when it is turned on) has a **Show only** button at the end of its
  row of tools. Students build a sentence ("Show points where Magnitude is at least 6"), and the panel says how many are shown
  and hidden.
- **3D:** spreadsheet layers, and their filters, appear in MapMaker's 3D view too. Points can be shown as columns.

## What it doesn't do

- It doesn't save or open map files (the earlier pilot did; that feature was removed for this version).
- It doesn't store anything, send anything or track anything. See [PRIVACY.md](PRIVACY.md).
- It doesn't change anyone's data. Added data lives in the browser tab until it's closed, unless a signed-in student
  saves the map with MapMaker's own Save map: MapMaker then keeps the added layer, with its rows, in that student's map
  in your ArcGIS Online organisation.

## Things to check in your review

| Question | Answer |
|---|---|
| Permissions | None beyond running on ArcGIS Atlas apps (`https://www.arcgis.com/apps/instant/atlas/*` and `https://*.maps.arcgis.com/apps/instant/atlas/*`). Stores show this as access to data on those sites. It does nothing on any other page. |
| Network requests | Only Esri's public World Countries layer (country outlines), and MapMaker's own layer services when a student filters one of MapMaker's layers. |
| Student data | None collected by the extension. CSV files are read in the browser; the extension never uploads them. A signed-in student who saves the map with MapMaker's Save map stores the added rows in their map in your ArcGIS Online organisation, as with any map content. |
| Storage | None: no cookies, local storage, IndexedDB or files. |
| Remote code | None. Everything runs from the installed package. |
| Effect on MapMaker | Works inside MapMaker's own panels. If MapMaker changes and the extension can't find what it needs, it turns its buttons off and says so; MapMaker keeps working. |
| Accessibility | Keyboard and screen-reader labels on every control, focus kept and returned, WCAG 2.1 AA text contrast, 24-pixel minimum targets, works in Windows high-contrast mode. Checked with an automated audit of each panel (Dec 2026). Not yet tested with NVDA, JAWS or VoiceOver by a person. |
| Source code | Public: https://github.com/jsawle/localmapsave (folder `extension/`). |

## Installing it

Start with a small test group, then the pilot classes.

**Chromebooks and managed Chrome (Google Admin console)**
1. Devices → Chrome → Apps & extensions → Users & browsers.
2. Choose the test organizational unit.
3. Add the extension by its Chrome Web Store ID, set it to **Force install** (or Force install + pin), and save.
4. Check on a test Chromebook, then repeat for the pilot classes' organizational unit.

**Microsoft Edge (Intune or Group Policy)**
Add the extension's Microsoft Edge Add-ons ID to the *Control which extensions are installed silently*
(ExtensionInstallForcelist) policy for the pilot group. Edge can also install it from the Chrome Web Store if your
policy allows Chrome Web Store extensions.

**Phones and tablets**
Most browsers on phones and tablets don't run extensions: Chrome doesn't on Android, iPhone or iPad. Safari on iPhone and
iPad does, with the Safari version (below). Students on other phone browsers see MapMaker without AtlasTools.

**Safari (Macs and iPads)**
Safari extensions come inside an app from the App Store. Once it is published, deploy that app with your device
management (MDM). Students may then need to turn the extension on in Safari's settings. See [SAFARI.md](SAFARI.md).

## Removing it

Remove it from the force-install list (or block it). It leaves nothing behind on devices.

## Updates

Store updates install automatically. The version is in the About AtlasTools box (in the Add data panel), with a
version for each part.

## What students should know

- Added data stays while the map is open. To keep it, save the map in MapMaker while signed in, or keep the CSV file to
  add it again. A saved map holds the rows from the file.
- The browser asks before leaving the page if data has been added.
- Show only changes what's shown, not the data. Clear all shows everything again.

## Known limits

- The Add data, Change style and Show only panels work in 2D and 3D. Filters show in both. Switching
  between them keeps Show only open and closes the others.
- A filter on one of MapMaker's own layers shows in the view it was set in (MapMaker's 3D view has its own copies of
  those layers). Filters on spreadsheet layers show in both.
- MapMaker's own *Save map* (signed in) keeps added spreadsheet layers (checked 2 Dec 2026). Not yet checked: whether
  it also keeps filters and the Show as columns in 3D setting.
- The Safari version has not been built or tested yet (it needs a Mac with Xcode; see SAFARI.md).
