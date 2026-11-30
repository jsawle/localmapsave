# Vendored from AtlasLab (Atlas/MapMaker 5.0)

`doc.js` and `csv.js` are copied unchanged from https://github.com/jsawle/AtlasLab (`lib/`),
commit 30eefc5f90a9bb4acdd475f77bb4edf9efa5c5c5 (30 Nov 2026).

They are pure functions (no ArcGIS SDK). Using the same code keeps the extension's .amap files and
spreadsheet layers identical in format to 5.0's, so a file saved in one opens in the other.
To update: copy the two files again and rebuild (`npm run build`), then run `npm test`.
