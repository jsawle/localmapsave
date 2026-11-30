// ============================================================ MapMaker Local Save (pilot extension)
// Runs in the MapMaker page itself (Chrome "MAIN" world). It finds MapMaker's live map through the map component
// (<arcgis-map>.view, a documented property) and the ArcGIS SDK classes through MapMaker's own module loader
// (window.require). If either is missing (a MapMaker update), it turns itself off and says so: it never breaks MapMaker.
// Its controls live inside MapMaker's own panels (hooks.js): Save to device and Open from device in MapMaker's Save
// panel, My data (CSV) in MapMaker's Add layer window, Change style in Map layers. Files can also be dropped on the map.

import { EXT_VERSION, FORMAT_VERSION, SCENE_SYNC_VERSION, PREVIEW_ID, MAX_FILE_BYTES, graphicToSketch, buildAmap, readAmap, workFingerprint, fileNameFor } from "./format.js";
import { CSV_VERSION } from "../vendor/atlaslab/csv.js";
import { COLUMNS_VERSION } from "./scene-sync.js";
import { WEBMAP_WRITER_VERSION } from "../vendor/atlaslab/doc.js";
import { COUNTRIES_VERSION } from "../vendor/atlaslab/countries.js";
import { S, t } from "./strings.js";
import { ICONS } from "./ui-style.js";
import { state, SR, host, root, $, toast, confirmBox, mapEl, view2d, loadSdk, waitForView, waitIdle, layersFromOps, insertIndex, extentOf, sleep, mapBox, mapJson as readMapJson, markLayers } from "./ctx.js";
import { addCsvFile, editLayer, close as closePanel, panelOpen, repositionPanel, PANEL_VERSION } from "./data-panel.js";
import { startHooks, atlasToolbar, HOOKS_VERSION } from "./hooks.js";
import { startSceneSync } from "./scene-sync.js";

(function () {
  if (window.__mmLocalSave) return;
  window.__mmLocalSave = EXT_VERSION;

  // Only on MapMaker (the National Geographic MapMaker Atlas app) for the pilot: not on every Atlas app.
  const ALLOWED_APPIDS = ["0cd1cdee853c413a84bfe4b9a6931f0d"];
  const appid = (new URLSearchParams(location.search).get("appid") || "").toLowerCase();
  if (!ALLOWED_APPIDS.includes(appid)) return;

  const PENDING_KEY = "mmLocalSave.pending";
  const SKETCH_TITLE = "Sketch layer";      // MapMaker's own sketch layer's title
  const HOLD_ID = "__mm_sketch_hold";
  let hooks = null;

  // ---------------------------------------------------------------- the student's work
  async function basemapFromJson(bm) {
    const wm = state.sdk.WebMap.fromJSON({ operationalLayers: [], baseMap: bm, spatialReference: SR, version: "2.31" });
    await wm.load(); await wm.basemap.load();
    const b = wm.basemap; wm.basemap = null; return b;
  }
  const basemapKey = (bm) => (bm ? (bm.title || "") + "|" + (bm.baseMapLayers || []).map((l) => l.url || l.styleUrl || l.itemId || l.layerType).join() : "");
  const sketchLayers = (map) => map.layers.filter((l) => l.type === "graphics" && l.title === SKETCH_TITLE && l.listMode !== "hide").toArray();
  const atlasSketchLayer = (map) => sketchLayers(map).find((l) => l.id !== HOLD_ID) || null;
  function currentWork(v) {
    const mapJson = readMapJson(v.map);
    const graphics = sketchLayers(v.map).flatMap((l) => l.graphics.toArray());
    const sketches = graphics.map((g, i) => graphicToSketch(g.toJSON(), i)).filter(Boolean);
    const sk = atlasSketchLayer(v.map) || sketchLayers(v.map)[0];
    return { mapJson, sketches, sketchVisible: sk ? sk.visible : true };
  }
  const fingerprint = (v) => { try { return workFingerprint(currentWork(v)); } catch (e) { return null; } };
  function resetBaseline() { const v = view2d(); state.baseline = v ? fingerprint(v) : null; if (hooks) hooks.refresh(); }
  const isDirty = () => { const v = view2d(); return !!v && state.baseline != null && fingerprint(v) !== state.baseline; };
  async function confirmDiscard() {
    if (!isDirty()) return true;
    return confirmBox(S.unsavedTitle, S.unsavedBody, S.discard, S.keepWorking);
  }

  // ---------------------------------------------------------------- Save
  async function save(copy) {
    const v = view2d(); if (!v) { toast(S.twoDOnly, true); return; }
    if (panelOpen()) closePanel();   // a preview that wasn't added isn't saved
    let lockedNote = false;
    if (!copy && state.openedLocked) { copy = true; lockedNote = true; }   // a locked map (from Atlas 5.0) is never saved over
    const work = currentWork(v);
    const item = v.map.portalItem;
    const wm = buildAmap({ ...work, sketchTitle: "Sketch", extent: v.extent.toJSON(), scale: v.scale, rotation: v.rotation, appid, webmap: item && item.id });
    const text = JSON.stringify(wm);
    const title = state.fileName || (item && item.title) || "My map";
    try {
      if (!copy && state.handle) {
        if (state.handle.requestPermission && (await state.handle.requestPermission({ mode: "readwrite" })) !== "granted") return;
        await writeHandle(state.handle, text);
        toast(t("saved", { name: state.handle.name }));
      } else if (window.showSaveFilePicker) {
        if (lockedNote) toast(S.lockedSaveCopy);
        const h = await window.showSaveFilePicker({ suggestedName: fileNameFor(title), types: [{ description: "Map file", accept: { "application/json": [".amap"] } }] });
        await writeHandle(h, text);
        state.handle = h; state.fileName = h.name; state.openedLocked = false;
        toast(t("saved", { name: h.name }));
      } else {
        const name = fileNameFor(title);
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name;
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        state.fileName = name; state.openedLocked = false;
        toast(t("saved", { name }));
      }
      resetBaseline();
    } catch (e) {
      if (e && e.name === "AbortError") return;   // the student closed the save window
      console.error("[MapMaker Local Save] save failed", e);
      toast("The map couldn't be saved: " + (e && e.message ? e.message : e), true);
    }
  }
  async function writeHandle(h, text) { const w = await h.createWritable(); await w.write(text); await w.close(); }

  // ---------------------------------------------------------------- Open
  const openInput = document.createElement("input"); openInput.type = "file"; openInput.accept = ".amap,.json"; openInput.hidden = true;
  const csvInput = document.createElement("input"); csvInput.type = "file"; csvInput.accept = ".csv,.txt,text/csv,.xlsx,.xls"; csvInput.hidden = true;
  root.append(openInput, csvInput);
  openInput.addEventListener("change", () => { const f = openInput.files[0]; openInput.value = ""; if (f) openFile(f, null, true); });
  csvInput.addEventListener("change", () => { const f = csvInput.files[0]; csvInput.value = ""; if (f) addCsvFile(f); });
  function chooseCsv() { if (!view2d()) { toast(S.twoDOnly, true); return; } csvInput.click(); }
  async function chooseFileToOpen() {
    if (!view2d()) { toast(S.twoDOnly, true); return; }
    if (!(await confirmDiscard())) return;
    if (window.showOpenFilePicker) {
      try {
        const [h] = await window.showOpenFilePicker({ types: [{ description: "Map file", accept: { "application/json": [".amap", ".json"] } }] });
        await openFile(await h.getFile(), h, true);
      } catch (e) { if (!e || e.name !== "AbortError") toast(S.badJson, true); }
    } else openInput.click();
  }
  async function openFile(file, handle, confirmed) {
    if (!confirmed && !(await confirmDiscard())) return;
    if (file.size > MAX_FILE_BYTES) { toast(S.tooBig, true); return; }
    let raw;
    try { raw = JSON.parse(await file.text()); } catch (e) { toast(S.badJson, true); return; }
    const p = readAmap(raw);
    if (!p.ok) { toast(t(p.code), true); return; }
    const pending = { ...p, fileName: file.name, appid };
    try { sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending)); } catch (e) { toast(S.tooBig, true); return; }
    await handleStore(handle || null);
    // Reload MapMaker on the map the file was made from; the rest is put back once it has loaded (applyPending).
    const u = new URL(location.href);
    if (p.webmapId) u.searchParams.set("webmap", p.webmapId); else u.searchParams.delete("webmap");
    state.leaving = true;
    if (u.href === location.href) location.reload(); else location.assign(u.href);
  }
  // A file's handle (so Save writes back to it) is kept across the reload in IndexedDB.
  function idb() {
    return new Promise((ok, fail) => { const r = indexedDB.open("mmLocalSave", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
  }
  async function handleStore(h) {
    try { const db = await idb(); await new Promise((ok) => { const tx = db.transaction("kv", "readwrite"); if (h) tx.objectStore("kv").put(h, "handle"); else tx.objectStore("kv").delete("handle"); tx.oncomplete = ok; tx.onerror = ok; }); db.close(); } catch (e) { /* Save will ask where to save instead */ }
  }
  async function handleTake() {
    try { const db = await idb(); const h = await new Promise((ok) => { const tx = db.transaction("kv", "readwrite"); const os = tx.objectStore("kv"); const g = os.get("handle"); g.onsuccess = () => { os.delete("handle"); ok(g.result || null); }; g.onerror = () => ok(null); }); db.close(); return h; } catch (e) { return null; }
  }
  async function applyPending() {
    let p = null;
    try { p = JSON.parse(sessionStorage.getItem(PENDING_KEY) || "null"); } catch (e) { p = null; }
    sessionStorage.removeItem(PENDING_KEY);
    if (!p || p.appid !== appid) return false;
    const v = await waitForView(); if (!v) { toast(S.notReady, true); return true; }
    // MapMaker may put the map named in the address in place after the view is ready: wait for that map.
    if (p.webmapId) {
      const end = Date.now() + 30000;
      while (Date.now() < end && !(v.map && v.map.portalItem && v.map.portalItem.id === p.webmapId)) await sleep(250);
      try { await v.map.load(); } catch (e) { /* MapMaker shows its own error */ }
    }
    await waitIdle(v);
    const map = v.map;
    try {
      // 1. Layers: MapMaker's map gives its own; those the student added are made from the file; any the student removed go.
      const fileOps = (p.webmap.operationalLayers || []);
      const fileIds = new Set(fileOps.map((o) => o.id));
      const missing = fileOps.filter((o) => !map.findLayerById(o.id));
      for (const l of await layersFromOps(missing)) map.add(l, insertIndex(map));
      for (const l of map.layers.toArray()) if (!isInternalLayer(l) && !fileIds.has(l.id)) map.remove(l);
      for (const op of fileOps) {
        const l = map.findLayerById(op.id); if (!l) continue;
        l.visible = op.visibility !== false;
        if (typeof op.opacity === "number") l.opacity = op.opacity;
      }
      // 2. Basemap, when the student changed it
      if (p.webmap.baseMap && basemapKey(p.webmap.baseMap) !== basemapKey(map.toJSON().baseMap)) {
        try { map.basemap = await basemapFromJson(p.webmap.baseMap); } catch (e) { console.warn("[MapMaker Local Save] basemap not restored", e); }
      }
      // 3. Spreadsheet layers
      for (const l of markLayers(await layersFromOps(p.dataOps || []), p.dataOps || [])) map.add(l, insertIndex(map));
      // 4. Layer order as saved (bottom first)
      const order = (p.order || []).filter((id) => map.layers.some((l) => l.id === id));
      order.forEach((id, i) => { const l = map.layers.find((x) => x.id === id); if (l) map.reorder(l, i); });
      // 5. Sketches go into MapMaker's own sketch layer, so its Sketch tools can edit them
      if (p.sketches && p.sketches.length) {
        const gs = p.sketches.map((s) => { try { return state.sdk.Graphic.fromJSON({ geometry: s.geometry, symbol: s.symbol, popupTemplate: s.popupTemplate || undefined }); } catch (e) { return null; } }).filter(Boolean);
        const target = atlasSketchLayer(map) || holdLayer(map);
        target.addMany(gs);
        if (p.sketchVisible === false) target.visible = false;
      }
      // 6. Bookmarks
      if (Array.isArray(p.bookmarks) && p.bookmarks.length && map.bookmarks) {
        const tmp = state.sdk.WebMap.fromJSON({ operationalLayers: [], baseMap: { baseMapLayers: [], title: "none" }, bookmarks: p.bookmarks, spatialReference: SR, version: "2.31" });
        map.bookmarks.removeAll(); map.bookmarks.addMany(tmp.bookmarks.toArray());
      }
      // 7. Where the map was looking
      const vp = p.webmap.initialState && p.webmap.initialState.viewpoint;
      const tg = vp && vp.targetGeometry;
      if (tg && typeof tg.xmin === "number") {
        const sr = tg.spatialReference || SR;
        const center = { type: "point", x: (tg.xmin + tg.xmax) / 2, y: (tg.ymin + tg.ymax) / 2, spatialReference: sr };
        const ex = vp.scale ? null : extentOf(v, tg);
        await v.goTo(vp.scale ? { center, scale: vp.scale, rotation: vp.rotation || 0 } : (ex || { center }), { animate: false }).catch(() => {});
      }
    } catch (e) {
      console.error("[MapMaker Local Save] open failed", e);
      toast("Part of the map couldn't be opened: " + (e && e.message ? e.message : e), true);
    }
    state.fileName = p.fileName; state.openedLocked = !!p.locked; state.handle = await handleTake();
    await waitIdle(v, 5000);
    resetBaseline();
    toast((p.skipped ? t("openedSkipped", { name: p.fileName, n: p.skipped }) : t("opened", { name: p.fileName })) + (p.locked ? " " + S.lockedOpenNote : ""));
    return true;
  }
  const isInternalLayer = (l) => l.type === "graphics" || l.type === "map-notes" || l.id === HOLD_ID || l.id === PREVIEW_ID;
  // Until MapMaker makes its own sketch layer (when the Sketch tool is first opened), reopened sketches wait in one of
  // the same name; they move across as soon as MapMaker's appears, so its tools can select and edit them.
  function holdLayer(map) {
    let hold = map.findLayerById(HOLD_ID);
    if (hold) return hold;
    hold = new state.sdk.GraphicsLayer({ id: HOLD_ID, title: SKETCH_TITLE });
    map.add(hold);
    const h = map.layers.on("change", () => {
      const own = atlasSketchLayer(map);
      if (!own) return;
      const gs = hold.graphics.toArray(); hold.removeAll(); own.addMany(gs); own.visible = hold.visible;
      map.remove(hold); h.remove();
    });
    return hold;
  }

  // ---------------------------------------------------------------- About
  const about = document.createElement("dialog");
  about.className = "about"; about.setAttribute("aria-labelledby", "abH");
  about.innerHTML = `<h2 id="abH">${S.aboutHeading}</h2><p>${S.aboutBody}</p><p>${S.aboutPrivacy}</p>
    <table><caption>${S.versions}</caption><thead><tr><th scope="col">${S.component}</th><th scope="col">${S.version}</th></tr></thead><tbody>
      <tr><td>Extension</td><td>${EXT_VERSION}</td></tr>
      <tr><td>Map file format (.amap)</td><td>${FORMAT_VERSION} (web map; opens in Atlas 5.0)</td></tr>
      <tr><td>Add data panel</td><td>${PANEL_VERSION}</td></tr>
      <tr><td>Places in MapMaker's panels</td><td>${HOOKS_VERSION}</td></tr>
      <tr><td>Spreadsheet layers in 3D</td><td>${SCENE_SYNC_VERSION}</td></tr>
      <tr><td>Columns in 3D (as AtlasLab 5.0)</td><td>${COLUMNS_VERSION}</td></tr>
      <tr><td>Map file reader (AtlasLab 5.0)</td><td>${WEBMAP_WRITER_VERSION}</td></tr>
      <tr><td>Spreadsheet import (AtlasLab 5.0)</td><td>${CSV_VERSION}</td></tr>
      <tr><td>Countries (AtlasLab 5.0)</td><td>${COUNTRIES_VERSION}</td></tr>
    </tbody></table>
    <p class="credit">${S.aboutCredit}</p>
    <div class="actions"><button type="button" class="primary">${S.close}</button></div>`;
  root.appendChild(about);
  about.querySelector("button").addEventListener("click", () => about.close());
  function showAbout() { about.showModal(); about.querySelector("button").focus(); }

  // ---------------------------------------------------------------- fallback toolbar (MapMaker's own panels not found)
  const bar = document.createElement("div");
  bar.className = "bar"; bar.hidden = true; bar.setAttribute("role", "toolbar"); bar.setAttribute("aria-label", S.toolbarLabel);
  bar.innerHTML = `<button type="button" data-act="open">${ICONS.open}<span>${S.open}</span></button>
    <button type="button" data-act="save">${ICONS.save}<span>${S.save}</span></button>
    <button type="button" data-act="saveAs"><span>${S.saveAs}</span></button>
    <button type="button" data-act="addData">${ICONS.add}<span>${S.addData}</span></button>
    <button type="button" data-act="about" aria-label="${S.about}">${ICONS.info}</button>
    <span class="ver">v${EXT_VERSION}</span>`;
  root.appendChild(bar);
  bar.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b || b.disabled || state.disabled) return;
    ({ open: chooseFileToOpen, save: () => save(false), saveAs: () => save(true), addData: chooseCsv, about: showAbout })[b.getAttribute("data-act")]();
  });
  function place() {
    repositionPanel();
    const b = mapBox(); if (!b) return;
    // messages sit just above MapMaker's toolbar, centred on the map
    for (const el of [$(".toast"), $(".alert")]) { el.style.top = "auto"; el.style.bottom = Math.max(8, window.innerHeight - b.bottom + 12) + "px"; el.style.left = (b.left + b.width / 2) + "px"; }
    if (!bar.hidden) { bar.style.left = (b.left + 56) + "px"; bar.style.top = (b.top + 10) + "px"; }
  }
  function disable(msg) {
    state.disabled = true;
    for (const b of bar.querySelectorAll("button")) { b.disabled = true; b.title = msg; }
    console.warn("[MapMaker Local Save]", msg);
  }

  // ---------------------------------------------------------------- drag and drop, leaving the page
  let dragDepth = 0;
  const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes("Files");
  window.addEventListener("dragenter", (e) => { if (!hasFiles(e) || state.disabled) return; dragDepth++; $(".drop").hidden = false; }, true);
  window.addEventListener("dragleave", () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) $(".drop").hidden = true; }, true);
  window.addEventListener("dragover", (e) => { if (hasFiles(e) && !state.disabled) e.preventDefault(); }, true);
  window.addEventListener("drop", (e) => {
    dragDepth = 0; $(".drop").hidden = true;
    if (!hasFiles(e) || state.disabled) return;
    const f = e.dataTransfer.files[0]; if (!f) return;
    e.preventDefault(); e.stopPropagation();
    if (/\.(amap|json)$/i.test(f.name)) openFile(f, null, false); else addCsvFile(f);
  }, true);
  window.addEventListener("beforeunload", (e) => { if (!state.leaving && isDirty()) { e.preventDefault(); e.returnValue = ""; } });

  // ---------------------------------------------------------------- start
  async function start() {
    document.body.appendChild(host);
    window.addEventListener("resize", place);
    try { state.sdk = await loadSdk(); } catch (e) { disable(S.unsupported); bar.hidden = false; place(); toast(S.unsupported, true); return; }
    const v = await waitForView();
    if (!v) { disable(S.unsupported); bar.hidden = false; place(); return; }
    // Inside MapMaker's own panels when its toolbar is there; a small toolbar of the extension's own otherwise.
    for (let i = 0; i < 20 && !atlasToolbar(); i++) await sleep(250);
    if (atlasToolbar()) hooks = startHooks({ save: () => save(false), saveCopy: () => save(true), open: chooseFileToOpen, addCsv: chooseCsv, about: showAbout, changeStyle: editLayer, version: EXT_VERSION });
    else bar.hidden = false;
    startSceneSync();
    new ResizeObserver(place).observe(mapEl());
    place();
    const opened = await applyPending();
    if (!opened) { await waitIdle(v, 8000); resetBaseline(); }
    // MapMaker's own Open map swaps the map in place: what's on screen is then a new, unsaved map.
    state.sdk.reactiveUtils.watch(() => (mapEl() && mapEl().view ? mapEl().view.map : null), async (m) => {
      if (!m) return;
      closePanel();
      state.handle = null; state.fileName = null; state.openedLocked = false;
      try { await m.load(); } catch (e) { /* MapMaker shows its own error */ }
      const vv = view2d(); if (vv) await waitIdle(vv, 8000);
      resetBaseline();
    });
    setInterval(place, 2000);   // MapMaker's panels can move the map without a resize
  }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
