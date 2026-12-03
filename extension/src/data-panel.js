// ============================================================ Add data and Change style
// A port of AtlasLab 5.0's Add data panel (src/csv-import.js) using 5.0's own pure code (vendor/atlaslab): styles, the
// columns each style uses, pie columns, shape, colour, colour ramps (and reversing them), size, labels, placing rows by
// country (as a point or the country's outline), and Change style for a spreadsheet layer already on the map. A side panel,
// not a modal, so the live preview on the map stays in view.
// 0.6 (from a persona review, Dec 2026): a "Your file needs" step with an example file before choosing a file; the map
// style first, each card saying what it shows (or what it needs); the columns as sentences; names on the map on by default
// for small files; layer name next; shape, colour, size and 3D in More options. No Swap latitude and longitude button
// (as AtlasLab 5.0.0-beta.79): points that land somewhere unexpected are a moment to work out why.

import { DATA_STYLES, COLOR_RAMPS, PALETTE_HEX, SHAPES, PIE_MIN, PIE_MAX, readCsv, buildLayerData, styleAvailable, pickAutoStyle,
  pickAutoFields, buildLayerDef, stateFromLayerDef, pieFields, aliasOf, isAreas } from "../vendor/atlaslab/csv.js";
import { dataDefToOperationalLayer, operationalLayerToDataDef, DATA_LAYER_PREFIX } from "../vendor/atlaslab/doc.js";
import { countryIndex, detectCountryColumn, matchRows, normCountry, simplifyRings, insidePoint } from "../vendor/atlaslab/countries.js";
import { COUNTRIES } from "../vendor/atlaslab/countries-data.js";
import { S, STYLE_TEXT, STYLE_TEXT_AREAS, CARD_TEXT, CARD_TEXT_AREAS, t } from "./strings.js";
import { root, $, toast, activeView, map2d, layersFromOps, insertIndex, zoomToFeatures, mapBox, mapJson, registerPanel, closeOtherPanels, state } from "./ctx.js";
import { PREVIEW_ID, MAX_CSV_BYTES, MAX_ROWS, EXAMPLE_CSV } from "./core.js";
import { make3dLayer, syncNow } from "./scene-sync.js";

export const PANEL_VERSION = "0.6.1";   // 0.6.1: fits without scrolling (smaller cards, choices on one line, the count in the heading). 0.6: the file-needs step and example file, sentences, names on the map, More options, no Swap. 0.5: "AtlasTools · pilot" at the top. 0.4: works in MapMaker's 3D view too (preview on the 3D map; the layer is added to the 2D map, which MapMaker saves). 0.3: Show as columns in 3D. 0.2: AtlasLab 5.0 parity (styles, shape, colour, ramps, size, pie columns, swap, countries, Change style)
const COUNTRY_LAYER = "https://services.arcgis.com/P3ePLMYs2RVChkJx/arcgis/rest/services/World_Countries_(Generalized)/FeatureServer/0";
const COLOUR_NAMES = S.colourNames.split(","), SHAPE_NAMES = S.shapeNames.split(",");
const FIELD_LABEL = { color: "colorBy", size: "sizeBy" };
const hexToRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

let st = null;          // the panel's settings (5.0's addState)
let pending = null;     // a parsed file waiting for its coordinate or country column
let skippedTop = 0;     // note rows above the headings in the file being added
let chooseFile = null;  // opens the browser's file chooser (main.js)
const NAMES_DEFAULT_MAX = 30;   // names on the map are on at first for files with up to this many places
const NAME_COLUMN_RE = /name|site|place|title|label|location|school|city|town|country/i;
let previewTimer = 0, previewSeq = 0;
let countryIx = null; const countryGeoms = new Map();
const cIndex = () => countryIx || (countryIx = countryIndex(COUNTRIES));

const panel = document.createElement("section");
panel.className = "panel"; panel.hidden = true;
panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "false"); panel.setAttribute("aria-labelledby", "dpH");
panel.innerHTML = `
  <div class="p-head"><div><p class="kicker">${S.kicker}</p><h2 id="dpH" tabindex="-1"></h2></div><button type="button" class="icon-btn" data-x aria-label="${S.close}">✕</button></div>
  <div class="p-body">
    <p class="err" role="alert"></p>
    <div class="intro" hidden>
      <p class="needs-h">${S.fileNeeds}</p>
      <ul class="needs"><li>${S.fileNeedsHeadings}</li><li>${S.fileNeedsRows}</li><li>${S.fileNeedsWhere}</li><li>${S.fileNeedsCsv}</li></ul>
      <div class="intro-btns"><button type="button" class="primary" data-act="choose">${S.chooseFile}</button>
        <button type="button" class="secondary" data-act="example">${S.exampleFile}</button></div>
      <p class="hint">${S.exampleFileNote} ${S.orDrop}</p>
      <p class="hint">${S.staysHere}</p>
    </div>
    <div class="ll" hidden>
      <p>${S.pickLatLon}</p>
      <label>${S.latColumn}<select data-f="lat"></select></label>
      <label>${S.lonColumn}<select data-f="lon"></select></label>
      <button type="button" class="secondary" data-act="llUse">${S.useColumns}</button>
      <div class="pick-country"><p>${S.pickCountry}</p>
        <label>${S.countryColumn}<select data-f="country"></select></label>
        <button type="button" class="secondary" data-act="countryUse">${S.useCountryColumn}</button></div>
    </div>
    <div class="controls" hidden>
      <p class="summary"></p>
      <div class="country" hidden><p class="countrySummary"></p>
        <div class="seg" role="group" aria-label="${S.countryShowAs}"><span class="seg-l">${S.countryShowAs}</span>
          <button type="button" data-act="asPoint" aria-pressed="true">${S.countryAsPoint}</button><button type="button" data-act="asArea" aria-pressed="false">${S.countryAsArea}</button></div></div>
      <h3>${S.mapStyle}</h3>
      <div class="style-grid"></div>
      <p class="hint styleDesc"></p>
      <div class="fieldRows"></div>
      <label class="name sentence">${S.layerName} <input type="text" data-f="title" maxlength="120"></label>
      <details class="more"><summary>${S.moreOptions}</summary>
      <div class="sym-row shapeRow"><span class="sym-label" id="shapeL">${S.shape}</span><div class="row shapes" role="group" aria-labelledby="shapeL"></div></div>
      <div class="sym-row colorRow"><span class="sym-label" id="colourL">${S.colour}</span><div class="row swatches" role="group" aria-labelledby="colourL"></div></div>
      <div class="sym-row rampRow"><span class="sym-label" id="rampL">${S.ramp}</span><div class="row ramps" role="group" aria-labelledby="rampL"></div></div>
      <div class="sym-row rampRevRow"><label class="inline"><input type="checkbox" data-f="rampReverse"> ${S.rampReverse}</label></div>
      <div class="sym-row sizeRow"><label class="sym-label" for="dpSize">${S.size}</label><input type="range" id="dpSize" data-f="size" min="6" max="28" value="12"><span class="sizeVal">12 px</span></div>
      <div class="col3dWrap"></div>
      </details>
      <p class="cfg sr-only" aria-live="polite"></p>
    </div>
  </div>
  <div class="p-foot"><button type="button" class="foot-about" data-act="about">${S.aboutThis}</button><button type="button" class="secondary" data-act="cancel">${S.cancel}</button><button type="button" class="primary" data-act="submit">${S.addToMap}</button></div>`;
root.appendChild(panel);
registerPanel(close);   // (a function declaration, so it exists here)
const q = (sel) => panel.querySelector(sel);
const fld = (f) => panel.querySelector(`[data-f="${f}"]`);

// ---------------------------------------------------------------- opening the panel
function placePanel() {
  const b = mapBox(); if (!b) return;
  panel.style.left = (b.left + 56) + "px"; panel.style.top = (b.top + 10) + "px";
  panel.style.maxHeight = Math.max(240, b.bottom - b.top - 20) + "px";
}
function show() { closeOtherPanels(close); placePanel(); panel.hidden = false; }
export function panelOpen() { return !panel.hidden; }
export function repositionPanel() { if (!panel.hidden) placePanel(); }
function heading(text) { q("#dpH").textContent = text; }
function showError(msg) {
  restoreEdited(); st = null; removePreview();
  show(); heading(S.addTitle);
  q(".err").textContent = msg; q(".ll").hidden = true; q(".controls").hidden = true; q(".intro").hidden = false; q('[data-act="submit"]').disabled = true;
  q("#dpH").focus();
}
/**
 * Add data's first step (0.6): what a file needs, the example file, and Choose a CSV file.
 * @param {() => void} choose opens the browser's file chooser
 */
export function openAddData(choose) {
  chooseFile = choose;
  restoreEdited(); st = null; pending = null; removePreview();
  show(); heading(S.addTitle);
  q(".err").textContent = ""; q(".ll").hidden = true; q(".controls").hidden = true; q(".intro").hidden = false;
  q('[data-act="submit"]').disabled = true; q('[data-act="submit"]').textContent = S.addToMap;
  q('[data-act="choose"]').focus();
}
function downloadExample() {
  const url = URL.createObjectURL(new Blob([EXAMPLE_CSV], { type: "text/csv" }));
  const a = document.createElement("a"); a.href = url; a.download = S.exampleFileName; root.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Read a CSV file and go on to the next step: style it, place it by country, or ask which columns to use. */
export async function addCsvFile(file) {
  if (!activeView() || !map2d()) { toast(S.notReady, true); return; }
  if (/\.xlsx?$/i.test(file.name) || /\.(ods|numbers)$/i.test(file.name)) { toast(S.excel, true); return; }
  if (!/\.(csv|txt)$/i.test(file.name)) { toast(S.notCsv, true); return; }
  if (file.size > MAX_CSV_BYTES) { toast(S.tooBig, true); return; }
  const parsed = readCsv(await file.text(), MAX_ROWS);
  if (!parsed.ok) { showError(t(parsed.code, parsed.params)); return; }
  skippedTop = parsed.skippedTop || 0;
  if (parsed.latIdx < 0 || parsed.lonIdx < 0) {
    const d = detectCountryColumn(parsed.header, parsed.rows, cIndex());
    if (d.idx >= 0 && await continueCountry(file.name, parsed, d.idx, "point")) return;
    showPicker(file.name, parsed); return;
  }
  continueCsv(file.name, parsed, parsed.latIdx, parsed.lonIdx);
}
function showPicker(name, parsed) {
  restoreEdited(); st = null; removePreview();
  pending = { name, parsed };
  show(); heading(S.addData);
  q(".err").textContent = ""; q(".controls").hidden = true; q(".intro").hidden = true; q('[data-act="submit"]').disabled = true; q(".ll").hidden = false;
  const opts = parsed.header.map((h, i) => [String(i), h]);
  fill(fld("lat"), opts, String(parsed.latIdx >= 0 ? parsed.latIdx : 0));
  fill(fld("lon"), opts, String(parsed.lonIdx >= 0 ? parsed.lonIdx : Math.min(1, opts.length - 1)));
  fill(fld("country"), opts, "0");
  fld("lat").focus();
}
/**
 * Type columns where places share a type. A column with a different word in every row (a site's name, a country code)
 * would give every place its own colour, so the panel doesn't start with one (0.6).
 * @param {object} s the panel's settings
 * @returns {string[]}
 */
function sharedTypeColumns(s) {
  const n = s.features.length;
  return (s.categoricalText || s.categorical).filter((c) => new Set(s.features.map((f) => f.attributes[c])).size < n || n < 3);
}
function autoStyle(s) {
  const style = pickAutoStyle(s);
  if (isAreas(s) || !(style.id === "categorical" || style.id === "categorical_size") || sharedTypeColumns(s).length) return style;
  return DATA_STYLES.find((x) => x.id === "graduated" && styleAvailable(x, s)) || DATA_STYLES.find((x) => x.id === "simple");
}
function autoFields(style, s) {
  const c = pickAutoFields(style, s);
  const shared = sharedTypeColumns(s);
  if ((style.id === "categorical" || style.id === "categorical_size") && c.color && !shared.includes(c.color) && shared.length) c.color = shared[0];
  return c;
}
function freshSymbols() { return { shape: "esriSMSCircle", color: hexToRgb(PALETTE_HEX[0]), size: 12, ramp: "blue" }; }
function continueCsv(name, parsed, latIdx, lonIdx) {
  const data = buildLayerData(name, parsed, latIdx, lonIdx);
  if (!data.ok) { showError(t(data.code, data.params)); return; }
  restoreEdited();
  st = data; st.src = { name, parsed, latIdx, lonIdx };
  st.symbolChoices = freshSymbols(); st.style = autoStyle(st); st.fieldChoices = autoFields(st.style, st);
  namesByDefault(st);
  st.title = String(name).replace(/\.(csv|txt)$/i, "").replace(/_+/g, " ").trim() || "My data";
  removePreview(); render(); show(); q("#dpH").focus(); preview(true);
}

// ---------------------------------------------------------------- rows placed by country (5.0's Countries 1.0)
async function loadCountryGeoms(codes) {
  const need = codes.filter((k) => /^[A-Z]{2}$/.test(k) && !countryGeoms.has(k));
  if (!need.length) return;
  const params = new URLSearchParams({ where: "ISO IN (" + need.map((k) => "'" + k + "'").join(",") + ")", outFields: "ISO", returnGeometry: "true", outSR: "102100", f: "json" });
  const r = await fetch(COUNTRY_LAYER + "/query", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: params });
  if (!r.ok) throw new Error("countries " + r.status);
  const j = await r.json(); if (j.error) throw new Error(j.error.message || "countries");
  const rings = new Map();   // a country can be several features (Spain and the Canaries)
  for (const f of j.features || []) { const k = f.attributes && f.attributes.ISO; if (!k || !f.geometry || !f.geometry.rings) continue; if (!rings.has(k)) rings.set(k, []); rings.get(k).push(...f.geometry.rings); }
  for (const [k, list] of rings) { const s = simplifyRings(list), p = insidePoint(s); if (s.length && p) countryGeoms.set(k, { rings: s, point: p }); }
}
async function continueCountry(name, parsed, idx, shape) {
  const match = matchRows(parsed.rows, idx, cIndex());
  if (!match.matched) return false;
  toast(S.countriesFinding);
  try { await loadCountryGeoms(match.countries.map((c) => c.iso2)); }
  catch (e) { console.error("[AtlasTools]", e); showError(S.countriesFailed); return true; }
  placeCountries({ name, parsed, idx, match, shape }, true);
  return true;
}
function placeCountries(country, first) {
  const { name, parsed, match, shape } = country;
  const geometryOf = (r) => { const g = match.isoOf[r] ? countryGeoms.get(match.isoOf[r]) : null; return !g ? null : shape === "area" ? { rings: g.rings } : { x: g.point[0], y: g.point[1] }; };
  const data = buildLayerData(name, parsed, -1, -1, { geometryOf, keyIdx: country.idx });
  if (!data.ok) { showError(t(data.code, data.params)); return; }
  const keep = !first && st ? { symbolChoices: st.symbolChoices, title: st.title, label: st.fieldChoices.label, labelField: st.labelField } : null;
  restoreEdited();
  st = data; st.country = country;
  st.symbolChoices = keep ? keep.symbolChoices : freshSymbols();
  st.title = keep ? keep.title : String(name).replace(/\.(csv|txt)$/i, "").replace(/_+/g, " ").trim() || "My data";
  st.style = autoStyle(st); st.fieldChoices = autoFields(st.style, st);
  if (keep) { st.fieldChoices.label = keep.label; st.labelField = keep.labelField; } else namesByDefault(st);
  removePreview(); render(); show(); if (first) q("#dpH").focus(); preview(true);
}
function countrySummary(country) {
  const m = country.match, parts = [t("countryMatched", { n: m.matched, total: country.parsed.rows.length, column: country.parsed.header[country.idx] })];
  if (m.missed.length) parts.push(m.missed.length > 6 ? t("countryMissedMore", { names: m.missed.slice(0, 6).join(", "), n: m.missed.length - 6 }) : t("countryMissed", { names: m.missed.join(", ") }));
  if (m.empty) parts.push(t("countryEmpty", { n: m.empty }));
  if (country.parsed.rows.some((r) => normCountry(r[country.idx]) === "congo")) parts.push(S.countryCongo);
  return parts.join(" ");
}

// ---------------------------------------------------------------- Change style (a spreadsheet layer already on the map)
/** Open the panel for a layer added from a spreadsheet: its saved definition, as the map saves it, read back. */
// In 3D the layer chosen is the 3D copy: its style is read from, and changed in, the 2D layer of the same id (the one
// MapMaker saves). The copy on screen is hidden while the preview stands in for it.
export function editLayer(layer) {
  const v = activeView(), m = map2d(); if (!v || !m) { toast(S.notReady, true); return; }
  const src = m.findLayerById(layer.id) || layer;
  const op = (mapJson(m).operationalLayers || []).find((o) => o.id === src.id);
  const def = op && operationalLayerToDataDef(op);
  const s = def && stateFromLayerDef(def);
  if (!s || !s.ok) { toast(S.styleCantChange, true); return; }
  restoreEdited(); removePreview();
  const shown = v.map.findLayerById(src.id) || layer;
  st = s; st.title = src.title || def.title;
  st.editing = { layer: src, shown, wasVisible: src.visible !== false, shownVisible: shown.visible !== false, id: def.id };
  shown.visible = false;
  render(); show(); q("#dpH").focus(); preview(false);
}
/**
 * Names on the map: on at first for small files with a column of names (0.6), so students see which point is which.
 * @param {object} s the panel's settings
 */
function namesByDefault(s) {
  const cols = labelColumns(s);
  s.labelField = cols.find((n) => NAME_COLUMN_RE.test(n) || NAME_COLUMN_RE.test(aliasOf(s, n))) || cols.find((n) => (s.categoricalText || s.categorical).includes(n)) || cols[0] || null;
  if (s.features.length <= NAMES_DEFAULT_MAX && s.labelField && cols.some((n) => n === s.labelField && (NAME_COLUMN_RE.test(n) || NAME_COLUMN_RE.test(aliasOf(s, n))))) s.fieldChoices.label = s.labelField;
}
function labelColumns(s) {
  return s.fields.filter((f) => f.type !== "esriFieldTypeOID" && f.name !== "_pieTotal" && !s.coordNames.includes(f.name)).map((f) => f.name);
}
function restoreEdited() { if (st && st.editing) st.editing.shown.visible = st.editing.shownVisible; }

// ---------------------------------------------------------------- drawing the panel
function fill(sel, options, value) {
  sel.innerHTML = "";
  for (const [v, label] of options) { const o = document.createElement("option"); o.value = v; o.textContent = label; sel.appendChild(o); }
  if (value != null && options.some(([v]) => v === value)) sel.value = value;
}
const styleText = (id) => (isAreas(st) && STYLE_TEXT_AREAS[id]) || STYLE_TEXT[id] || STYLE_TEXT_AREAS[id];
function render() {
  const editing = !!st.editing, areas = isAreas(st), country = !editing && st.country;
  const n = st.features.length;
  // No scrolling (0.6.1): the heading says what was found ("Found 15 places"); the line under it only says what was skipped.
  heading(editing ? t("changeStyleTitle", { title: st.title }) : t((areas ? "dataSummaryAreas" : "dataSummary") + (n === 1 ? "One" : ""), { n }).replace(/\.$/, ""));
  q('[data-act="submit"]').textContent = editing ? S.applyStyle : S.addToMap;
  q('[data-act="submit"]').disabled = false;
  q(".err").textContent = ""; q(".ll").hidden = true; q(".intro").hidden = true; q(".controls").hidden = false;
  q(".country").hidden = !country;
  if (country) {
    q(".countrySummary").textContent = countrySummary(country);
    q('[data-act="asPoint"]').setAttribute("aria-pressed", String(country.shape !== "area"));
    q('[data-act="asArea"]').setAttribute("aria-pressed", String(country.shape === "area"));
  }
  q(".name").hidden = editing; fld("title").value = st.title || "";
  let s = "";
  if (!editing && skippedTop) s += t("dataSkippedTop", { n: skippedTop });
  if (st.dropped && !country) s += (s ? " " : "") + t("dataSkipped", { n: st.dropped });
  q(".summary").textContent = editing ? "" : s; q(".summary").hidden = editing || !s;
  q(".sizeRow").hidden = areas;
  fld("size").value = st.symbolChoices.size; q(".sizeVal").textContent = st.symbolChoices.size + " px";
  renderStyles(); renderFields(); renderSymbols();
}
function needsText(style) {
  const r = style.requires || {};
  if (r.minCategorical && r.minNumeric) return S.needWordsNumber;
  if (r.minCategorical) return S.needWords;
  return r.minNumeric > 1 ? t("needNumbers", { n: r.minNumeric }) : S.needNumber;
}
function renderStyles() {
  const wrap = q(".style-grid"); wrap.innerHTML = "";
  for (const style of DATA_STYLES) {
    if (isAreas(st) ? !STYLE_TEXT_AREAS[style.id] : !!style.areas) continue;
    const ok = styleAvailable(style, st);
    const b = document.createElement("button"); b.type = "button"; b.className = "style-card"; b.disabled = !ok;
    b.setAttribute("aria-pressed", String(st.style.id === style.id));
    b.title = ok ? S[styleText(style.id)[1]] : S.needsNote;
    b.innerHTML = '<span class="s-ico" aria-hidden="true"></span><span class="s-name"></span><span class="s-what"></span>';
    b.querySelector(".s-ico").textContent = style.icon; b.querySelector(".s-name").textContent = S[styleText(style.id)[0]];
    // what the style shows, or (greyed out) what it needs, in words on the card (0.6)
    b.querySelector(".s-what").textContent = ok ? S[(isAreas(st) && CARD_TEXT_AREAS[style.id]) || CARD_TEXT[style.id] || CARD_TEXT_AREAS[style.id]] : needsText(style);

    if (ok) b.addEventListener("click", () => { st.style = style; st.fieldChoices = { ...autoFields(style, st), label: st.fieldChoices.label }; renderStyles(); renderFields(); renderSymbols(); b.focus(); });
    wrap.appendChild(b);
  }
  const hint = S[styleText(st.style.id)[1]];
  q(".styleDesc").textContent = hint.charAt(0).toUpperCase() + hint.slice(1);
  // keep focus on the chosen card after re-rendering
  const pressed = wrap.querySelector('[aria-pressed="true"]'); if (pressed && root.activeElement && root.activeElement.classList && root.activeElement.classList.contains("style-card")) pressed.focus();
}
function fieldOptions(key) {
  if (key === "size") return st.numeric;
  if (key === "color") return st.style.id === "numeric_color_size" || st.style.id === "area_color" ? st.numeric : st.categorical;
  return labelColumns(st);
}
/** The words before a column choice, so each choice reads as a sentence: "Make points bigger for more [Cans]". */
function fieldWords(key) {
  const shade = st.style.id === "numeric_color_size" || st.style.id === "area_color";
  if (isAreas(st)) return shade ? S.shadeByArea : S.colorByArea;
  if (key === "color") return shade ? S.shadeBy : S.colorBy;
  return S[FIELD_LABEL[key]];
}
/** Show names on the map: a tick box, then which column the names come from. */
function labelRow() {
  const c = st.fieldChoices, cols = labelColumns(st);
  if (c.label) st.labelField = c.label;
  if (!st.labelField || !cols.includes(st.labelField)) st.labelField = cols[0] || null;
  const box = document.createElement("div"); box.className = "labelRow";
  const lb = document.createElement("label"); lb.className = "inline";
  const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = !!c.label;
  lb.append(cb, document.createTextNode(" " + (isAreas(st) ? S.labelByArea : S.labelBy)));
  const fl = document.createElement("label"); fl.className = "sentence"; fl.htmlFor = "dpLabelFrom";
  fl.append(document.createTextNode(S.labelFrom + " "));
  const sel = document.createElement("select"); sel.id = "dpLabelFrom";
  fill(sel, cols.map((n) => [n, aliasOf(st, n)]), st.labelField); sel.disabled = !c.label; fl.hidden = !c.label;
  fl.appendChild(sel);
  cb.addEventListener("change", () => { c.label = cb.checked ? sel.value || null : null; sel.disabled = !cb.checked; fl.hidden = !cb.checked; renderSymbols(); });
  sel.addEventListener("change", () => { st.labelField = sel.value; if (cb.checked) c.label = sel.value; renderSymbols(); });
  box.append(lb, fl);
  return box;
}
function renderFields() {
  const wrap = q(".fieldRows"); wrap.innerHTML = "";
  st.style.fields.forEach((key, i) => {
    if (key === "label") return;
    const id = "dpFld-" + key + "-" + i;
    const lbl = document.createElement("label"); lbl.htmlFor = id; lbl.className = "sentence";
    lbl.textContent = fieldWords(key) + " ";
    const sel = document.createElement("select"); sel.id = id;
    fill(sel, fieldOptions(key).map((n) => [n, aliasOf(st, n)]), st.fieldChoices[key]);
    if (st.fieldChoices[key] == null && sel.options.length) st.fieldChoices[key] = sel.value;
    sel.addEventListener("change", () => { st.fieldChoices[key] = sel.value; renderSymbols(); });
    lbl.appendChild(sel); wrap.appendChild(lbl);
  });
  if (st.style.id === "pie_chart") wrap.appendChild(pieBox());
  if (st.style.fields.includes("label")) wrap.appendChild(labelRow());
  const c3 = q(".col3dWrap"); c3.innerHTML = "";
  // Columns in 3D (5.0's features.columns3d): for a style sized by a number. 5.0 offers it in its 3D view; here the panel
  // works in 2D, so it is offered for the 3D view from 2D. The 2D style and the saved style stay the same.
  if (!isAreas(st) && st.style.fields.includes("size") && st.style.id !== "pie_chart") {
    const lb = document.createElement("label"); lb.className = "inline col3d";
    const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = !!st.columns3d; cb.setAttribute("aria-describedby", "dpCol3dHint");
    cb.addEventListener("change", () => { st.columns3d = cb.checked; summary(); });
    lb.append(cb, document.createTextNode(" " + S.columns3d));
    const hint = document.createElement("p"); hint.className = "hint"; hint.id = "dpCol3dHint"; hint.textContent = S.columns3dHint;
    c3.append(lb, hint);
  }
}
function pieBox() {
  const c = st.fieldChoices; c.pie = pieFields(st);
  const fs = document.createElement("fieldset"); fs.className = "pie-cols";
  const lg = document.createElement("legend"); lg.textContent = S.pieColumns;
  const hint = document.createElement("p"); hint.className = "hint"; hint.textContent = t("pieColumnsHint", { min: PIE_MIN, max: PIE_MAX });
  fs.append(lg, hint);
  const boxes = [];
  const sync = () => { const n = c.pie.length; boxes.forEach((b) => { b.disabled = (b.checked && n <= PIE_MIN) || (!b.checked && n >= PIE_MAX); }); };
  st.numeric.forEach((name) => {
    const lb = document.createElement("label"); lb.className = "inline";
    const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = c.pie.includes(name);
    cb.addEventListener("change", () => { c.pie = st.numeric.filter((n) => (n === name ? cb.checked : c.pie.includes(n))); sync(); renderSymbols(); });
    lb.append(cb, document.createTextNode(" " + aliasOf(st, name)));
    boxes.push(cb); fs.appendChild(lb);
  });
  sync();
  return fs;
}
function renderSymbols() {
  const c = st.symbolChoices, id = st.style.id, isPie = id === "pie_chart";
  const single = id === "simple" || id === "graduated";
  const ramp = (id === "numeric_color_size" || id === "area_color") && !!st.fieldChoices.color;
  q(".shapeRow").hidden = isPie || isAreas(st); q(".colorRow").hidden = isPie || !single; q(".rampRow").hidden = !ramp; q(".rampRevRow").hidden = !ramp;
  const keep = root.activeElement;
  const sw = q(".shapes"); const shapeFocus = keep && sw.contains(keep) ? keep.dataset.v : null; sw.innerHTML = "";
  SHAPES.forEach((s, i) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "shape-btn"; b.textContent = s.glyph; b.dataset.v = s.id;
    b.setAttribute("aria-label", SHAPE_NAMES[i] || s.id); b.title = SHAPE_NAMES[i] || s.id; b.setAttribute("aria-pressed", String(c.shape === s.id));
    b.addEventListener("click", () => { c.shape = s.id; renderSymbols(); }); sw.appendChild(b);
    if (shapeFocus === s.id) b.focus();
  });
  const cw = q(".swatches"); const colFocus = keep && cw.contains(keep) ? keep.dataset.v : null; cw.innerHTML = "";
  PALETTE_HEX.forEach((hex, i) => {
    const rgb = hexToRgb(hex);
    const b = document.createElement("button"); b.type = "button"; b.className = "swatch"; b.style.background = hex; b.dataset.v = hex;
    b.setAttribute("aria-label", (COLOUR_NAMES[i] || hex).trim()); b.title = (COLOUR_NAMES[i] || hex).trim(); b.setAttribute("aria-pressed", String(c.color.join(",") === rgb.join(",")));
    b.addEventListener("click", () => { c.color = rgb; renderSymbols(); }); cw.appendChild(b);
    if (colFocus === hex) b.focus();
  });
  const rl = q(".ramps"); const rampFocus = keep && rl.contains(keep) ? keep.dataset.v : null; rl.innerHTML = "";
  if (ramp) for (const r of COLOR_RAMPS) {
    const b = document.createElement("button"); b.type = "button"; b.className = "ramp-btn"; b.dataset.v = r.id; b.setAttribute("aria-label", r.name); b.title = r.name;
    b.setAttribute("aria-pressed", String(c.ramp === r.id));
    b.style.background = "linear-gradient(" + (c.rampReverse ? 270 : 90) + "deg," + r.colors.map((col) => "rgb(" + col.join(",") + ")").join(",") + ")";
    b.addEventListener("click", () => { c.ramp = r.id; renderSymbols(); }); rl.appendChild(b);
    if (rampFocus === r.id) b.focus();
  }
  fld("rampReverse").checked = !!c.rampReverse;
  summary();
  preview(false);
}
function summary() {
  const c = st.fieldChoices, A = (n) => (n ? aliasOf(st, n) : "—");
  let s;
  switch (st.style.id) {
    case "pie_chart": s = t("sumPie", { n: pieFields(st).length }); break;
    case "numeric_color_size": s = t("sumColorSize", { color: A(c.color), size: A(c.size) }); break;
    case "categorical_size": s = t("sumTypeSize", { color: A(c.color), size: A(c.size) }); break;
    case "categorical": s = t("sumType", { color: A(c.color) }); break;
    case "graduated": s = t("sumSize", { size: A(c.size) }); break;
    case "area_color": s = t("sumAreaShade", { color: A(c.color) }); break;
    default: s = S.sumSimple;
  }
  if (isAreas(st)) { if (st.style.id === "simple") s = S.sumAreaSimple; else if (st.style.id === "categorical") s = t("sumAreaType", { color: A(c.color) }); }
  if (c.label) s += t("sumLabels", { label: A(c.label) });
  if (st.columns3d && !isAreas(st) && st.style.fields.includes("size") && st.style.id !== "pie_chart") s += " " + t("sumColumns", { size: A(c.size) });
  q(".cfg").textContent = s;
}

// ---------------------------------------------------------------- preview, add, apply
export function removePreview() {
  clearTimeout(previewTimer); previewTimer = 0; previewSeq++;
  for (const m of [map2d(), activeView() && activeView().map]) { const l = m && m.findLayerById(PREVIEW_ID); if (l) m.remove(l); }
}
function preview(frame) {
  if (!st) return;
  clearTimeout(previewTimer);
  previewTimer = setTimeout(async () => {
    previewTimer = 0;
    const v = activeView(); if (!st || !v) return;
    const seq = ++previewSeq;
    let layer;
    try {
      const op = dataDefToOperationalLayer(buildLayerDef(st, "preview", st.title), true, 1);
      layer = v.type === "3d" ? await make3dLayer(op) : (await layersFromOps([op]))[0];   // in 3D, drawn as its 3D copy will be
    } catch (e) { console.error("[AtlasTools] preview", e); return; }
    if (!layer || seq !== previewSeq || !st) return;   // something newer, or the panel was closed
    const old = v.map.findLayerById(PREVIEW_ID); if (old) v.map.remove(old);
    const at = st.editing ? v.map.layers.indexOf(st.editing.shown) : -1;
    v.map.add(layer, at >= 0 ? at + 1 : insertIndex(v.map));
    if (frame) zoomToFeatures(v, st.features, false);
  }, frame ? 0 : 200);
}
async function submit() {
  if (!st) { close(); return; }
  const v = activeView(), m = map2d(); if (!v || !m) { toast(S.notReady, true); return; }
  const editing = st.editing;
  const def = buildLayerDef(st, editing ? editing.id : "csv" + Date.now().toString(36), editing ? st.title : (fld("title").value.trim() || st.title));
  removePreview();
  let layer;
  try { [layer] = await layersFromOps([dataDefToOperationalLayer(def, editing ? editing.wasVisible : true, editing ? editing.layer.opacity : 1)]); }
  catch (e) { console.error("[AtlasTools]", e); toast(t("layerFailed", { title: def.title }), true); return; }
  layer.__mmlsColumns3d = def.columns3d === true;
  // The layer goes into the 2D map (the one MapMaker saves); in 3D its 3D copy is made at once.
  if (editing) {
    const at = m.layers.indexOf(editing.layer);
    m.remove(editing.layer);
    m.add(layer, at >= 0 ? at : insertIndex(m));
    editing.shown.visible = editing.shownVisible;
    st = null; close();
    await syncNow();
    toast(t("styleChanged", { title: layer.title }));
  } else {
    m.add(layer, insertIndex(m));
    const n = def.features.length, areas = def.geometryType === "polygon";
    st = null; close();
    await syncNow();
    zoomToFeatures(v, def.features);
    toast(t((areas ? "addedAreas" : "addedPoints") + (n === 1 ? "One" : ""), { n }) + (def.columns3d ? " " + S.addedColumns : ""), false, true);   // stays until closed (0.6)
  }
}
/** Close the panel; anything not added or applied is discarded (as Cancel, ✕ and Escape do in 5.0). */
export function close() {
  restoreEdited(); st = null; pending = null; removePreview();
  panel.hidden = true;
}

// ---------------------------------------------------------------- wiring
panel.addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b || b.disabled) return;
  if (b.hasAttribute("data-x")) { close(); return; }
  const act = b.getAttribute("data-act");
  if (act === "cancel") close();
  else if (act === "choose") { if (chooseFile) chooseFile(); }
  else if (act === "example") downloadExample();
  else if (act === "about") { if (state.showAbout) state.showAbout(); }
  else if (act === "submit") submit();
  else if (act === "llUse" && pending) {
    const la = parseInt(fld("lat").value, 10), lo = parseInt(fld("lon").value, 10);
    if (la === lo && !buildLayerData(pending.name, pending.parsed, la, lo).ok) { toast(S.pickOneColumn, true); return; }
    const p = pending; pending = null; continueCsv(p.name, p.parsed, la, lo);
  } else if (act === "countryUse" && pending) {
    const p = pending, idx = parseInt(fld("country").value, 10);
    if (!(await continueCountry(p.name, p.parsed, idx, "point"))) { toast(S.pickCountryNone, true); return; }
    pending = null;
  } else if ((act === "asPoint" || act === "asArea") && st && st.country) {
    const shape = act === "asArea" ? "area" : "point";
    if (st.country.shape !== shape) { placeCountries({ ...st.country, shape }, false); q(`[data-act="${act}"]`).focus(); }
  }
});
fld("size").addEventListener("input", () => { if (!st) return; const v = parseInt(fld("size").value, 10) || 12; q(".sizeVal").textContent = v + " px"; st.symbolChoices.size = v; summary(); preview(false); });
fld("rampReverse").addEventListener("change", () => { if (st) { st.symbolChoices.rampReverse = fld("rampReverse").checked; renderSymbols(); } });
fld("title").addEventListener("input", () => { if (st) { st.title = fld("title").value.trim() || st.title; preview(false); } });
panel.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } });

export { DATA_LAYER_PREFIX };
