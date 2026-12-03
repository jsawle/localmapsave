# Building the Safari version

Status: **not built or tested yet.** The Chrome and Edge package is tested on live MapMaker. Safari needs a Mac.

## Why Safari is different

- A Safari extension ships inside a small Mac or iPhone/iPad app, built with Xcode or with Apple's web-based packager in
  App Store Connect, and distributed through the App Store. Distributing it needs an Apple Developer Program membership,
  which should be the organisation's (Esri's), not a personal one.
- The extension runs its code in MapMaker's own page (`"world": "MAIN"` in the manifest). WebKit added support for that
  in content scripts in March 2024 (WebKit bug 270748), so the Safari manifest asks for Safari 18 or later. This is the
  first thing to confirm on a Mac.

## Steps (on a Mac with Xcode)

1. `npm install`, then `npm run package`. This makes `packages/mapmaker-add-data-safari-v<version>.zip` and the
   unzipped folder `packages/safari/`.
2. Convert it to an Xcode project:
   `xcrun safari-web-extension-converter packages/safari --project-location ../safari-build --bundle-identifier <your.org.mapmaker-add-data>`
3. Build and run the project in Xcode. For local testing without signing, turn on **Allow unsigned extensions** in
   Safari's developer settings.
4. Turn the extension on in Safari's settings (Extensions), allow it on www.arcgis.com, and open MapMaker.
5. Check: Add data, Change style, Filter, the 3D view, and the About box versions.
6. Sign and submit through App Store Connect. App Store Connect also offers a web-based packager that does steps 2–3.

The same code is used in every browser: only the manifest differs (`build.mjs` writes both).
