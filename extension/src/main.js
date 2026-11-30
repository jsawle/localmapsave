// ============================================================ MapMaker Local Save (pilot extension)
// Runs in the MapMaker page itself (Chrome "MAIN" world). It finds MapMaker's live map through the map component
// (<arcgis-map>.view, a documented property) and the ArcGIS SDK classes through MapMaker's own module loader
// (window.require). If either is missing (a MapMaker update), it turns itself off and says so: it never breaks MapMaker.
// What it adds: Open, Save, Save as, Save a locked copy and Add data (CSV), in a small toolbar over the map.

import { EXT_VERSION, FORMAT_VERSION, PREVIEW_ID, MAX_FILE_BYTES, graphicToSketch, buildAmap, readAmap, workFingerprint, fileNameFor } from "./format.js";
import { readCsv, buildLayerData, DATA_STYLES, styleAvailable, pickAutoStyle, pickAutoFields, buildLayerDef, PALETTE_HEX, aliasOf, CSV_VERSION } from "../vendor/atlaslab/csv.js";
import { dataDefToOperationalLayer, WEBMAP_WRITER_VERSION } from "../vendor/atlaslab/doc.js";
import { S, STYLE_TEXT, t } from "./strings.js";
import { CSS, ICONS } from "./ui-style.js";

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
  const state = { sdk: null, disabled: false, handle: null, fileName: null, openedLocked: false, baseline: null, leaving: false, csv: null };

  // ---------------------------------------------------------------- MapMaker's map and the SDK
  const mapEl = () => document.querySelector("arcgis-map");
  function view2d() {
    const el = mapEl(); const v = el && el.view;
    if (!v || v.type !== "2d" || !v.map) return null;
    if (el.offsetParent === null && el.getClientRects().length === 0) return null;   // hidden: MapMaker is in 3D
    return v;
  }
  function loadSdk() {
    return new Promise((ok, fail) => {
      if (typeof window.require !== "function") { fail(new Error("MapMaker has no module loader")); return; }
      const timer = setTimeout(() => fail(new Error("module loader timed out")), 10000);
      try {
        window.require(["esri/WebMap", "esri/Graphic", "esri/layers/GraphicsLayer", "esri/core/reactiveUtils"], (WebMap, Graphic, GraphicsLayer, reactiveUtils) => {
          clearTimeout(timer);
          if (!WebMap || !Graphic || !GraphicsLayer || !reactiveUtils || typeof WebMap.fromJSON !== "function") fail(new Error("a module is missing"));
          else ok({ WebMap, Graphic, GraphicsLayer, reactiveUtils });
        });
      } catch (e) { clearTimeout(timer); fail(e); }
    });
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function waitForView(timeoutMs) {
    const end = Date.now() + (timeoutMs || 60000);
    while (Date.now() < end) {
      const el = mapEl(); const v = el && el.view;
      if (v && v.ready && v.map) { try { await v.map.load(); } catch (e) { /* the map's own error shows in MapMaker */ } return v; }
      await sleep(300);
    }
    return null;
  }
  async function waitIdle(v, ms) {
    try { await Promise.race([state.sdk.reactiveUtils.whenOnce(() => !v.updating), sleep(ms || 15000)]); } catch (e) { /* carry on */ }
  }
  const SR = { wkid: 102100, latestWkid: 3857 };
  /** Layers made from web map operational-layer JSON, by the SDK's own web map reader (renderers, labels, pop-ups). */
  async function layersFromOps(ops) {
    if (!ops.length) return [];
    const wm = state.sdk.WebMap.fromJSON({ operationalLayers: ops, baseMap: { baseMapLayers: [], title: "none" }, spatialReference: SR, version: "2.31" });
    await wm.load();
    const ls = wm.layers.toArray(); wm.layers.removeAll();
    await Promise.allSettled(ls.map((l) => l.load()));
    return ls;
  }
  async function basemapFromJson(bm) {
    const wm = state.sdk.WebMap.fromJSON({ operationalLayers: [], baseMap: bm, spatialReference: SR, version: "2.31" });
    await wm.load(); await wm.basemap.load();
    const b = wm.basemap; wm.basemap = null; return b;
  }
  const basemapKey = (bm) => (bm ? (bm.title || "") + "|" + (bm.baseMapLayers || []).map((l) => l.url || l.styleUrl || l.itemId || l.layerType).join() : "");
  const sketchLayers = (map) => map.layers.filter((l) => l.type === "graphics" && l.title === SKETCH_TITLE && l.listMode !== "hide").toArray();
  const atlasSketchLayer = (map) => sketchLayers(map).find((l) => l.id !== HOLD_ID) || null;
  /** Where a new layer goes: under MapMaker's sketch and notes layers. */
  function insertIndex(map) { const i = map.layers.findIndex((l) => l.type === "graphics" || l.type === "map-notes"); return i < 0 ? map.layers.length : i; }

  function currentWork(v) {
    const mapJson = v.map.toJSON();
    const graphics = sketchLayers(v.map).flatMap((l) => l.graphics.toArray());
    const sketches = graphics.map((g, i) => graphicToSketch(g.toJSON(), i)).filter(Boolean);
    const sk = atlasSketchLayer(v.map) || sketchLayers(v.map)[0];
    return { mapJson, sketches, sketchVisible: sk ? sk.visible : true };
  }
  const fingerprint = (v) => { try { return workFingerprint(currentWork(v)); } catch (e) { return null; } };
  function resetBaseline() { const v = view2d(); state.baseline = v ? fingerprint(v) : null; }
  const isDirty = () => { const v = view2d(); return !!v && state.baseline != null && fingerprint(v) !== state.baseline; };

  // ---------------------------------------------------------------- UI
  const host = document.createElement("div");
  host.id = "mm-localsave-host";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${CSS}</style>
  <div class="bar" role="toolbar" aria-label="${S.toolbarLabel}">
    <button type="button" data-act="open">${ICONS.open}<span>${S.open}</span></button>
    <button type="button" data-act="save">${ICONS.save}<span>${S.save}</span></button>
    <button type="button" data-act="saveAs"><span>${S.saveAs}</span></button>
    <button type="button" data-act="addData">${ICONS.add}<span>${S.addData}</span></button>
    <div class="menuwrap">
      <button type="button" data-act="more" aria-haspopup="menu" aria-expanded="false" aria-label="${S.more}">${ICONS.more}</button>
      <div class="menu" role="menu" hidden>
        <button type="button" role="menuitem" data-act="saveLocked">${S.saveLocked}</button>
        <button type="button" role="menuitem" data-act="about">${S.about}</button>
      </div>
    </div>
    <span class="ver" aria-label="Version ${EXT_VERSION}">v${EXT_VERSION}</span>
  </div>
  <div class="drop" hidden><div>${S.dropHint}</div></div>
  <div class="toast" role="status" aria-live="polite"></div>
  <div class="alert" role="alert" aria-live="assertive"></div>
  <dialog class="confirm" aria-labelledby="cfH"><h2 id="cfH"></h2><p class="cfB"></p>
    <div class="actions"><button type="button" class="secondary" value="no"></button><button type="button" class="primary" value="yes"></button></div></dialog>
  <dialog class="about" aria-labelledby="abH"><h2 id="abH">${S.aboutHeading}</h2><p>${S.aboutBody}</p><p>${S.aboutPrivacy}</p>
    <table><caption>${S.versions}</caption><thead><tr><th scope="col">${S.component}</th><th scope="col">${S.version}</th></tr></thead><tbody>
      <tr><td>Extension</td><td>${EXT_VERSION}</td></tr>
      <tr><td>Map file format (.amap)</td><td>${FORMAT_VERSION} (web map; opens in Atlas 5.0)</td></tr>
      <tr><td>Map file reader (AtlasLab 5.0)</td><td>${WEBMAP_WRITER_VERSION}</td></tr>
      <tr><td>Spreadsheet import (AtlasLab 5.0)</td><td>${CSV_VERSION}</td></tr>
    </tbody></table>
    <p class="credit">${S.aboutCredit}</p>
    <div class="actions"><button type="button" class="primary" value="close">${S.close}</button></div></dialog>
  <dialog class="csv" aria-labelledby="csvH">
    <h2 id="csvH">${S.addDataHeading}</h2>
    <p class="csvSummary"></p><p class="csvDropped"></p>
    <div class="ll" hidden><p>${S.chooseColumns}</p>
      <label>${S.latColumn}<select data-f="lat"></select></label>
      <label>${S.lonColumn}<select data-f="lon"></select></label></div>
    <div class="controls">
      <label>${S.layerName}<input type="text" data-f="title" maxlength="120"></label>
      <label>${S.style}<select data-f="style"></select></label>
      <p class="hint styleHint"></p>
      <label class="fColor">${S.colorBy}<select data-f="color"></select></label>
      <label class="fSize">${S.sizeBy}<select data-f="size"></select></label>
      <label class="fLabel">${S.labelBy}<select data-f="label"></select></label>
    </div>
    <p class="err" role="alert"></p>
    <div class="actions"><button type="button" class="secondary" value="cancel">${S.cancel}</button><button type="button" class="primary" value="add">${S.addToMap}</button></div>
  </dialog>
  <input type="file" class="openInput" accept=".amap,.json" hidden>
  <input type="file" class="csvInput" accept=".csv,.txt,.xlsx,.xls" hidden>`;
  const $ = (sel) => root.querySelector(sel);
  const bar = $(".bar"), menu = $(".menu"), moreBtn = root.querySelector('[data-act="more"]');

  let toastTimer = 0;
  function toast(msg, isError) {
    const el = isError ? $(".alert") : $(".toast"), other = isError ? $(".toast") : $(".alert");
    other.textContent = ""; other.classList.remove("show");
    el.textContent = msg; el.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.classList.remove("show"); el.textContent = ""; }, isError ? 9000 : 5000);
  }
  function confirmBox(heading, body, yes, no) {
    const d = $(".confirm");
    d.querySelector("h2").textContent = heading; d.querySelector(".cfB").textContent = body;
    const [bNo, bYes] = d.querySelectorAll("button"); bNo.textContent = no; bYes.textContent = yes;
    return new Promise((ok) => {
      const done = (v) => { d.close(); bNo.onclick = bYes.onclick = null; d.oncancel = null; ok(v); };
      bNo.onclick = () => done(false); bYes.onclick = () => done(true); d.oncancel = (e) => { e.preventDefault(); done(false); };
      d.showModal(); bNo.focus();
    });
  }
  async function confirmDiscard() {
    if (!isDirty()) return true;
    return confirmBox(S.unsavedTitle, S.unsavedBody, S.discard, S.keepWorking);
  }
  function place() {
    const el = mapEl(); const r = el && el.getBoundingClientRect();
    if (!r || !r.width) { bar.style.display = "none"; return; }
    bar.style.display = "";
    // bottom centre of the map, above the attribution line: clear of MapMaker's pop-ups (top right) and widgets (left)
    const top = Math.max(r.top + 8, r.bottom - (bar.offsetHeight || 42) - 26);
    bar.style.top = top + "px";
    bar.style.left = (r.left + r.width / 2) + "px";
    for (const el of [$(".toast"), $(".alert")]) { el.style.top = Math.max(8, top - 56) + "px"; el.style.bottom = "auto"; }
  }
  function setMenu(open) { menu.hidden = !open; moreBtn.setAttribute("aria-expanded", String(open)); if (open) menu.querySelector("button").focus(); }
  function disable(msg) {
    state.disabled = true;
    for (const b of bar.querySelectorAll("button")) { b.disabled = true; b.title = msg; }
    console.warn("[MapMaker Local Save]", msg);
  }

  // ---------------------------------------------------------------- Save
  async function save(mode) {   // "save" | "saveAs" | "locked"
    const v = view2d(); if (!v) { toast(S.twoDOnly, true); return; }
    let lockedNote = false;
    if (mode === "save" && state.openedLocked) { mode = "saveAs"; lockedNote = true; }
    const work = currentWork(v);
    const item = v.map.portalItem;
    const wm = buildAmap({ ...work, sketchTitle: "Sketch", extent: v.extent.toJSON(), scale: v.scale, rotation: v.rotation,
      appid, webmap: item && item.id, locked: mode === "locked" });
    const text = JSON.stringify(wm);
    const title = state.fileName || (item && item.title) || document.title;
    try {
      if (mode === "save" && state.handle) {
        if (state.handle.requestPermission && (await state.handle.requestPermission({ mode: "readwrite" })) !== "granted") return;
        await writeHandle(state.handle, text);
      } else if (window.showSaveFilePicker) {
        if (lockedNote) toast(S.lockedSaveCopy);
        const h = await window.showSaveFilePicker({ suggestedName: fileNameFor(title, mode === "locked"), types: [{ description: "Map file", accept: { "application/json": [".amap"] } }] });
        await writeHandle(h, text);
        if (mode !== "locked") { state.handle = h; state.fileName = h.name; state.openedLocked = false; }
        toast(mode === "locked" ? t("lockedSaved", { name: h.name }) : t("saved", { name: h.name }));
        resetBaseline(); return;
      } else {
        const name = fileNameFor(title, mode === "locked");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name;
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        if (mode !== "locked") { state.fileName = name; state.openedLocked = false; }
      }
      toast(t(mode === "locked" ? "lockedSaved" : "saved", { name: state.handle ? state.handle.name : fileNameFor(title, mode === "locked") }));
      resetBaseline();
    } catch (e) {
      if (e && e.name === "AbortError") return;   // the student closed the save window
      console.error("[MapMaker Local Save] save failed", e);
      toast("The map couldn't be saved: " + (e && e.message ? e.message : e), true);
    }
  }
  async function writeHandle(h, text) { const w = await h.createWritable(); await w.write(text); await w.close(); }

  // ---------------------------------------------------------------- Open
  async function chooseFileToOpen() {
    if (!view2d()) { toast(S.twoDOnly, true); return; }
    if (!(await confirmDiscard())) return;
    if (window.showOpenFilePicker) {
      try {
        const [h] = await window.showOpenFilePicker({ types: [{ description: "Map file", accept: { "application/json": [".amap", ".json"] } }] });
        await openFile(await h.getFile(), h, true);
      } catch (e) { if (!e || e.name !== "AbortError") toast(S.badJson, true); }
    } else $(".openInput").click();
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
    try { const db = await idb(); const h = await new Promise((ok) => { const tx = db.transaction("kv", "readwrite"); const st = tx.objectStore("kv"); const g = st.get("handle"); g.onsuccess = () => { st.delete("handle"); ok(g.result || null); }; g.onerror = () => ok(null); }); db.close(); return h; } catch (e) { return null; }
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
      for (const l of await layersFromOps(p.dataOps || [])) map.add(l, insertIndex(map));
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
  const isInternalLayer = (l) => l.type === "graphics" || l.type === "map-notes" || l.id === HOLD_ID;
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

  // ---------------------------------------------------------------- Add data (CSV), with AtlasLab 5.0's code
  function chooseCsv() { if (!view2d()) { toast(S.twoDOnly, true); return; } $(".csvInput").click(); }
  async function addCsvFile(file) {
    if (!view2d()) { toast(S.twoDOnly, true); return; }
    if (/\.xlsx?$/i.test(file.name)) { toast(S.excel, true); return; }
    if (!/\.(csv|txt)$/i.test(file.name)) { toast(S.notCsv, true); return; }
    if (file.size > 10 * 1024 * 1024) { toast(S.tooBig, true); return; }
    const parsed = readCsv(await file.text(), 1000);
    if (!parsed.ok) { toast(t(parsed.code, parsed.params), true); return; }
    openCsvDialog(file.name, parsed);
  }
  const dlg = () => $(".csv");
  const field = (f) => dlg().querySelector(`[data-f="${f}"]`);
  function fillSelect(sel, options, value) {
    sel.innerHTML = "";
    for (const [v, label] of options) { const o = document.createElement("option"); o.value = v; o.textContent = label; sel.appendChild(o); }
    if (value != null && options.some(([v]) => v === value)) sel.value = value;
  }
  function openCsvDialog(fileName, parsed) {
    const d = dlg();
    state.csv = { fileName, parsed, st: null, latIdx: parsed.latIdx, lonIdx: parsed.lonIdx, preview: null, timer: 0, zoomed: false };
    const hdr = parsed.header.map((h, i) => [String(i), h]);
    const needLL = parsed.latIdx < 0 || parsed.lonIdx < 0;
    d.querySelector(".ll").hidden = !needLL;
    fillSelect(field("lat"), hdr, String(Math.max(0, parsed.latIdx)));
    fillSelect(field("lon"), hdr, String(Math.max(0, parsed.lonIdx < 0 ? Math.min(1, hdr.length - 1) : parsed.lonIdx)));
    field("title").value = String(fileName).replace(/\.(csv|txt)$/i, "").replace(/_+/g, " ").trim() || "My data";
    d.querySelector(".err").textContent = "";
    if (needLL) { state.csv.latIdx = Number(field("lat").value); state.csv.lonIdx = Number(field("lon").value); }
    rebuildData();
    d.showModal();
    (needLL ? field("lat") : field("style")).focus();
  }
  function rebuildData() {
    const c = state.csv; const d = dlg();
    const st = buildLayerData(c.fileName, c.parsed, c.latIdx, c.lonIdx);
    const err = d.querySelector(".err");
    const addBtn = d.querySelector('button[value="add"]');
    if (!st.ok) { c.st = null; err.textContent = t(st.code); d.querySelector(".controls").hidden = true; addBtn.disabled = true; removePreview(); return; }
    err.textContent = ""; d.querySelector(".controls").hidden = false; addBtn.disabled = false;
    st.symbolChoices = { shape: "esriSMSCircle", color: hexRgb(PALETTE_HEX[0]), size: 12, ramp: "blue" };
    st.style = pickAutoStyle(st); st.fieldChoices = pickAutoFields(st.style, st);
    c.st = st; c.zoomed = false;
    d.querySelector(".csvSummary").textContent = t("found", { n: st.features.length, num: st.numeric.length, cat: st.categorical.length });
    d.querySelector(".csvDropped").textContent = st.dropped ? t("dropped", { n: st.dropped }) : "";
    const styles = DATA_STYLES.filter((s) => STYLE_TEXT[s.id] && styleAvailable(s, st));
    fillSelect(field("style"), styles.map((s) => [s.id, S[STYLE_TEXT[s.id][0]]]), st.style.id);
    syncFieldControls();
    schedulePreview();
  }
  function syncFieldControls() {
    const st = state.csv.st; const d = dlg(); const sid = st.style.id;
    d.querySelector(".styleHint").textContent = S[STYLE_TEXT[sid][1]] || "";
    const colorOpts = (sid === "numeric_color_size" ? st.numeric : st.categorical).map((n) => [n, aliasOf(st, n)]);
    d.querySelector(".fColor").hidden = !st.style.fields.includes("color");
    fillSelect(field("color"), colorOpts, st.fieldChoices.color);
    d.querySelector(".fSize").hidden = !st.style.fields.includes("size");
    fillSelect(field("size"), st.numeric.map((n) => [n, aliasOf(st, n)]), st.fieldChoices.size);
    const labelOpts = [["", S.noLabels]].concat(st.fields.filter((f) => f.type !== "esriFieldTypeOID" && !st.coordNames.includes(f.name)).map((f) => [f.name, f.alias || f.name]));
    d.querySelector(".fLabel").hidden = !st.style.fields.includes("label");
    fillSelect(field("label"), labelOpts, st.fieldChoices.label || "");
  }
  function onCsvChange(e) {
    const c = state.csv; if (!c) return;
    const f = e.target.getAttribute("data-f");
    if (f === "lat" || f === "lon") { c.latIdx = Number(field("lat").value); c.lonIdx = Number(field("lon").value); rebuildData(); return; }
    if (!c.st) return;
    if (f === "style") { c.st.style = DATA_STYLES.find((s) => s.id === field("style").value) || c.st.style; c.st.fieldChoices = { ...pickAutoFields(c.st.style, c.st), label: c.st.fieldChoices.label }; syncFieldControls(); }
    if (f === "color") c.st.fieldChoices.color = field("color").value || null;
    if (f === "size") c.st.fieldChoices.size = field("size").value || null;
    if (f === "label") c.st.fieldChoices.label = field("label").value || null;
    schedulePreview();
  }
  function schedulePreview() { const c = state.csv; clearTimeout(c.timer); c.timer = setTimeout(() => showLayer("preview").catch((e) => console.warn("[MapMaker Local Save] preview", e)), 250); }
  function removePreview() { const v = view2d(); const l = v && v.map.findLayerById(PREVIEW_ID); if (l) v.map.remove(l); }
  async function showLayer(id) {
    const c = state.csv; const v = view2d(); if (!c || !c.st || !v) return null;
    const title = field("title").value.trim() || "My data";
    const def = buildLayerDef(c.st, id, title);
    const [layer] = await layersFromOps([dataDefToOperationalLayer(def, true, 1)]);
    if (!state.csv) return null;   // closed meanwhile
    removePreview();
    v.map.add(layer, insertIndex(v.map));
    if (!c.zoomed || id !== "preview") { c.zoomed = true; zoomToFeatures(v, def.features); }
    return { layer, def };
  }
  // An extent the SDK accepts. MapMaker's module loader has no Extent class, and goTo ignores a plain-object extent.
  function extentOf(v, e) {
    const wkid = e.spatialReference && e.spatialReference.wkid;
    if (wkid && wkid !== 102100 && wkid !== 3857) return null;
    const Extent = v.extent.constructor;   // the SDK's own Extent class, reached through an instance
    return new Extent({ xmin: e.xmin, ymin: e.ymin, xmax: e.xmax, ymax: e.ymax, spatialReference: v.spatialReference });
  }
  function zoomToFeatures(v, feats) {
    const xs = feats.map((f) => f.geometry.x), ys = feats.map((f) => f.geometry.y);
    if (!xs.length) return;
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    if (x1 - x0 < 1 && y1 - y0 < 1) { v.goTo({ center: { type: "point", x: x0, y: y0, spatialReference: SR }, zoom: 12 }).catch(() => {}); return; }
    const dx = (x1 - x0) * 0.15 || 500, dy = (y1 - y0) * 0.15 || 500;
    const ex = extentOf(v, { xmin: x0 - dx, xmax: x1 + dx, ymin: y0 - dy, ymax: y1 + dy, spatialReference: SR });
    if (ex) v.goTo(ex).catch(() => {});
  }
  async function csvAdd() {
    const c = state.csv; if (!c || !c.st) return;
    clearTimeout(c.timer);
    const id = "csv" + Math.random().toString(36).slice(2, 8);
    const res = await showLayer(id);
    state.csv = null; dlg().close();
    if (res) toast(t("added", { title: res.def.title, n: res.def.features.length }));
  }
  function csvCancel() { const c = state.csv; if (c) clearTimeout(c.timer); state.csv = null; removePreview(); if (dlg().open) dlg().close(); }
  const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

  // ---------------------------------------------------------------- wiring
  bar.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b || b.disabled) return;
    const act = b.getAttribute("data-act");
    if (act === "more") { setMenu(menu.hidden); return; }
    setMenu(false);
    if (state.disabled) return;
    if (act === "open") chooseFileToOpen();
    else if (act === "save") save("save");
    else if (act === "saveAs") save("saveAs");
    else if (act === "saveLocked") save("locked");
    else if (act === "addData") chooseCsv();
    else if (act === "about") { $(".about").showModal(); $(".about button").focus(); }
  });
  menu.addEventListener("keydown", (e) => {
    const items = [...menu.querySelectorAll("button")]; const i = items.indexOf(root.activeElement);
    if (e.key === "Escape") { setMenu(false); moreBtn.focus(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
  });
  document.addEventListener("click", (e) => { if (!menu.hidden && !e.composedPath().includes(menu) && !e.composedPath().includes(moreBtn)) setMenu(false); });
  $(".about button").addEventListener("click", () => $(".about").close());
  $(".openInput").addEventListener("change", (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) openFile(f, null, true); });
  $(".csvInput").addEventListener("change", (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) addCsvFile(f); });
  dlg().addEventListener("change", onCsvChange);
  field("title").addEventListener("input", () => state.csv && schedulePreview());
  dlg().querySelector('button[value="add"]').addEventListener("click", csvAdd);
  dlg().querySelector('button[value="cancel"]').addEventListener("click", csvCancel);
  dlg().addEventListener("cancel", (e) => { e.preventDefault(); csvCancel(); });

  // Drag and drop: a CSV adds data, an .amap opens. Other drops are left to MapMaker.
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
    const ro = new ResizeObserver(place); window.addEventListener("resize", place);
    try { state.sdk = await loadSdk(); } catch (e) { disable(S.unsupported); toast(S.unsupported, true); return; }
    const v = await waitForView();
    if (!v) { disable(S.unsupported); return; }
    const el = mapEl(); ro.observe(el); place();
    const opened = await applyPending();
    if (!opened) { await waitIdle(v, 8000); resetBaseline(); }
    // MapMaker's own Open map swaps the map in place: what's on screen is then a new, unsaved map.
    state.sdk.reactiveUtils.watch(() => (mapEl() && mapEl().view ? mapEl().view.map : null), async (m) => {
      if (!m) return;
      state.handle = null; state.fileName = null; state.openedLocked = false;
      try { await m.load(); } catch (e) { /* MapMaker shows its own error */ }
      const vv = view2d(); if (vv) await waitIdle(vv, 8000);
      resetBaseline();
    });
    setInterval(place, 2000);   // MapMaker's panels can move the map without a resize
  }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
