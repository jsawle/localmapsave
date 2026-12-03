# MapMaker Add Data (pilot): privacy

**This extension collects nothing.**

- It has no account and no sign-in of its own.
- It sends no data anywhere. There is no analytics, no tracking and no advertising.
- It stores nothing on the device: no cookies, no browser storage, no IndexedDB, no files.
- A CSV file a student adds is read in that browser tab only. It is never uploaded. It is gone when the map is closed.
  The browser asks before the page is closed or reloaded while added data is on the map.
- Filters change only what the map shows. They don't change anyone's data.

## What it fetches

- **Country outlines.** When a spreadsheet's rows are placed by country, the extension fetches outlines from Esri's
  public World Countries (Generalized) layer (`services.arcgis.com`). The request sends only the two-letter codes of the
  countries found in the file (for example `'FR','KE'`), nothing else from it.
- **MapMaker's own layers.** When a student filters one of MapMaker's own layers, the counts, value lists and chart
  come from that layer's own service, the same way MapMaker itself reads it. These requests carry no student data,
  only the filter (for example `Magnitude >= 6`).

## Where it runs

Only on National Geographic MapMaker (`https://www.arcgis.com/apps/instant/atlas/`, with MapMaker's app id in the
address). It does nothing on any other page. It asks the browser for no permissions other than running on those pages.

## The code

The source is public: https://github.com/jsawle/localmapsave (folder `extension/`). The published package is built
from it. Every build checks that the code contains no evaluated text, storage, cookies or tracking calls.
