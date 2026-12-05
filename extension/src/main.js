// ============================================================ AtlasTools (pilot extension)
// Runs in the Atlas app's page itself (the browser's "MAIN" world: Chrome and Edge 111+, Safari with WebKit's 2024 support).
// It finds the app's live map through the map component (<arcgis-map>.view, a documented property) and the ArcGIS SDK
// classes through Atlas's own module loader (window.require). If either is missing (an Atlas update), it turns
// itself off and says so: it never breaks the app.
// What it does: add data from a CSV file (Add data panel, AtlasLab 5.0's), change a spreadsheet layer's style, filter
// any feature layer (Filter panel, AtlasLab 5.0's), and carry spreadsheet layers into MapMaker's 3D view. All of it works
// in 2D and in 3D (0.5.0).
// What it doesn't do (0.4.0, for schools): save or open files, store anything (no cookies, storage or IndexedDB), send
// anything anywhere, or use any browser permission. Its controls live inside MapMaker's own panels (hooks.js).

import { EXT_VERSION, SCENE_SYNC_VERSION, PREVIEW_ID } from "./core.js";
import { CSV_VERSION } from "../vendor/atlaslab/csv.js";
import { COUNTRIES_VERSION } from "../vendor/atlaslab/countries.js";
import { DATA_LAYER_PREFIX } from "../vendor/atlaslab/doc.js";
import { S } from "./strings.js";
import { ICONS } from "./ui-style.js";
import { state, host, root, $, toast, mapEl, activeView, loadSdk, waitForView, sleep, mapBox, closeOtherPanels } from "./ctx.js";
import { addCsvFile, editLayer, openAddData, repositionPanel, PANEL_VERSION } from "./data-panel.js";
import { openFilter, repositionFilter, filterLayerId, FILTER_PANEL_VERSION, ATLAS_FILTER_VERSION } from "./filter-panel.js";
import { startHooks, atlasToolbar, HOOKS_VERSION } from "./hooks.js";
import { startSceneSync, COLUMNS_VERSION } from "./scene-sync.js";

(function () {
  if (window.__atlasTools) return;
  window.__atlasTools = EXT_VERSION;

  // Any ArcGIS Atlas app (0.5.0): National Geographic MapMaker and other Atlas apps, such as distributors' own. The
  // browser runs this only on Atlas's address (manifest.json); an Atlas app is always opened by its app id.
  const appid = (new URLSearchParams(location.search).get("appid") || "").toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(appid)) return;

  // ---------------------------------------------------------------- choosing a CSV file
  const csvInput = document.createElement("input"); csvInput.type = "file"; csvInput.accept = ".csv,.txt,text/csv"; csvInput.hidden = true;
  root.append(csvInput);
  csvInput.addEventListener("change", () => { const f = csvInput.files[0]; csvInput.value = ""; if (f) addCsvFile(f); });
  // Add data opens the panel's first step (what a file needs, an example file); its Choose button opens the file chooser.
  function chooseCsv() { if (!activeView()) { toast(S.notReady, true); return; } openAddData(() => csvInput.click()); }
  // the same layer in the new view; a spreadsheet layer's 3D copy can take a moment to be made
  async function reopenFilter(v, id) {
    for (let i = 0; i < 20; i++) {
      if (activeView() !== v) return;   // switched again
      const l = v.map && v.map.findLayerById(id);
      if (l) { openFilter(l); return; }
      await sleep(250);
    }
  }
  function filterLayer(l) { if (!activeView()) { toast(S.notReady, true); return; } openFilter(l); }

  // ---------------------------------------------------------------- About
  const about = document.createElement("dialog");
  about.className = "about"; about.setAttribute("aria-labelledby", "abH");
  about.innerHTML = `<h2 id="abH">${S.aboutHeading}</h2><p>${S.aboutBody}</p><p>${S.aboutPrivacy}</p><p>${S.aboutWhere}</p>
    <table><caption>${S.versions}</caption><thead><tr><th scope="col">${S.component}</th><th scope="col">${S.version}</th></tr></thead><tbody>
      <tr><td>Extension</td><td>${EXT_VERSION}</td></tr>
      <tr><td>Add data panel</td><td>${PANEL_VERSION}</td></tr>
      <tr><td>Filter panel</td><td>${FILTER_PANEL_VERSION}</td></tr>
      <tr><td>Places in MapMaker's panels</td><td>${HOOKS_VERSION}</td></tr>
      <tr><td>Spreadsheet layers in 3D</td><td>${SCENE_SYNC_VERSION}</td></tr>
      <tr><td>Columns in 3D (as AtlasLab 5.0)</td><td>${COLUMNS_VERSION}</td></tr>
      <tr><td>Spreadsheet import (AtlasLab 5.0)</td><td>${CSV_VERSION}</td></tr>
      <tr><td>Filter conditions (AtlasLab 5.0)</td><td>${ATLAS_FILTER_VERSION}</td></tr>
      <tr><td>Countries (AtlasLab 5.0)</td><td>${COUNTRIES_VERSION}</td></tr>
    </tbody></table>
    <p class="credit">${S.aboutCredit}</p>
    <div class="actions"><button type="button" class="primary">${S.close}</button></div>`;
  root.appendChild(about);
  about.querySelector("button").addEventListener("click", () => about.close());
  function showAbout() { about.showModal(); about.querySelector("button").focus(); }
  state.showAbout = showAbout;

  // ---------------------------------------------------------------- fallback toolbar (MapMaker's own panels not found)
  const bar = document.createElement("div");
  bar.className = "bar"; bar.hidden = true; bar.setAttribute("role", "toolbar"); bar.setAttribute("aria-label", S.toolbarLabel);
  bar.innerHTML = `<button type="button" data-act="addData">${ICONS.add}<span>${S.addData}</span></button>
    <button type="button" data-act="about" aria-label="${S.aboutThis}">${ICONS.info}</button>
    <span class="ver">v${EXT_VERSION}</span>`;
  root.appendChild(bar);
  bar.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b || b.disabled || state.disabled) return;
    ({ addData: chooseCsv, about: showAbout })[b.getAttribute("data-act")]();
  });
  let wasMode = "2d";
  function place() {
    // the panels work in 2D and 3D, on the view on screen. Switching closes Add data and Change style (anything not added
    // is put back), as their preview belongs to the view they were opened in. Show only keeps its rules (they are set on
    // both views' copies of the layer) and opens again on the same layer in the new view (0.7.5).
    const v = activeView(), now = v ? v.type : null;
    if (now && now !== wasMode) {
      const filterId = filterLayerId();
      closeOtherPanels(null); wasMode = now;
      if (filterId) reopenFilter(v, filterId);
    }
    repositionPanel(); repositionFilter();
    const b = mapBox(); if (!b) return;
    // messages sit just above MapMaker's toolbar, centred on the map
    for (const el of [$(".toast"), $(".alert")]) { el.style.top = "auto"; el.style.bottom = Math.max(8, window.innerHeight - b.bottom + 12) + "px"; el.style.left = (b.left + b.width / 2) + "px"; }
    if (!bar.hidden) { bar.style.left = (b.left + 56) + "px"; bar.style.top = (b.top + 10) + "px"; }
  }
  function disable(msg, why) {
    state.disabled = true;
    for (const b of bar.querySelectorAll("button")) { b.disabled = true; b.title = msg; }
    console.warn("[AtlasTools]", msg, why ? "(" + why + ")" : "");
  }

  // ---------------------------------------------------------------- drag and drop a CSV file; leaving the page
  let dragDepth = 0;
  const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes("Files");
  window.addEventListener("dragenter", (e) => { if (!hasFiles(e) || state.disabled || !activeView()) return; dragDepth++; $(".drop").hidden = false; }, true);
  window.addEventListener("dragleave", () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) $(".drop").hidden = true; }, true);
  window.addEventListener("dragover", (e) => { if (hasFiles(e) && !state.disabled && activeView()) e.preventDefault(); }, true);
  window.addEventListener("drop", (e) => {
    dragDepth = 0; $(".drop").hidden = true;
    if (!hasFiles(e) || state.disabled || !activeView()) return;
    const f = e.dataTransfer.files[0]; if (!f) return;
    e.preventDefault(); e.stopPropagation();
    if (/\.(csv|txt)$/i.test(f.name)) addCsvFile(f); else toast(S.dropNotCsv, true);
  }, true);
  // Data added from a spreadsheet lives only in this tab: the browser asks before the page is closed or reloaded.
  const hasData = () => { const m = mapEl() && mapEl().view && mapEl().view.map; return !!m && m.layers.some((l) => typeof l.id === "string" && l.id.startsWith(DATA_LAYER_PREFIX) && l.id !== PREVIEW_ID); };
  window.addEventListener("beforeunload", (e) => { if (hasData()) { e.preventDefault(); e.returnValue = ""; } });

  // ---------------------------------------------------------------- start
  async function start() {
    document.body.appendChild(host);
    window.addEventListener("resize", place);
    // 0.7.9: patient start. Before, AtlasTools gave up after 10 s for the modules or 60 s for the map and said the app
    // wasn't supported, which a slow load or a sign-in could cause (Jason's Errors page, 5 Dec 2026). Now only modules
    // that really are missing turn it off, and the reason goes to the console.
    try { state.sdk = await loadSdk(); } catch (e) {
      const missing = /missing|no module loader/.test(e && e.message);
      disable(missing ? S.unsupported : S.slowStart, e && e.message); bar.hidden = false; place(); toast(missing ? S.unsupported : S.slowStart, true); return;
    }
    await waitForView();
    // Inside MapMaker's own panels when its toolbar is there; a small toolbar of the extension's own otherwise.
    for (let i = 0; i < 20 && !atlasToolbar(); i++) await sleep(250);
    if (atlasToolbar()) startHooks({ addCsv: chooseCsv, changeStyle: editLayer, filter: filterLayer });
    else bar.hidden = false;
    startSceneSync();
    new ResizeObserver(place).observe(mapEl());
    place();
    // MapMaker's own Open map swaps the map in place: any open panel belongs to the old map.
    state.sdk.reactiveUtils.watch(() => (mapEl() && mapEl().view ? mapEl().view.map : null), (m) => { if (m) closeOtherPanels(null); });
    setInterval(place, 1000);   // MapMaker's panels can move the map without a resize
  }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
