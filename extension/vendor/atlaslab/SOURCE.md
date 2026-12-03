# Vendored from AtlasLab (Atlas/MapMaker 5.0)

`doc.js`, `csv.js`, `countries.js`, `countries-data.js` and `filter.js` are copied unchanged from
https://github.com/jsawle/AtlasLab (`lib/`), commit 30eefc5f90a9bb4acdd475f77bb4edf9efa5c5c5 (30 Nov 2026), except `csv.js`, from commit 33dca5b04668c17652bfc28bdaa4d7422cd0b282 (AtlasLab PR #54, CSV 3.8, 3 Dec 2026).

They are pure functions (no ArcGIS SDK). Using the same code keeps the extension's spreadsheet layers and filters identical
to 5.0's: the same styles, the same columns-in-3D sizes, and filters saved as the same SQL (the layer's definitionExpression,
as Map Viewer saves them).
To update: copy the files again and rebuild (`npm run build`), then run `npm test`.

Country outlines for rows placed by country come from Esri's World Countries (Generalized) layer, as in 5.0.
