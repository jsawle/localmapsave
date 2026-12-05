// ============================================================ Show only (filter)
// Based on AtlasLab 5.0's plain Filter panel (src/filter-panel.js), and changed after a persona review (Dec 2026: Jordan,
// Kayla, Tariq, Priya, Dana). Each rule reads as a sentence: "Show areas where [Biome name] [is one of] [✓ …]".
// - It starts on the field the layer's legend uses, and gives tick boxes when a field has few values, so a student
//   picks real values instead of guessing exact words.
// - Numbers that are really codes (a biome number 1–14) get tick boxes too, with no chart or average.
// - The count names what it counts: "Showing 259 of 847 areas (588 hidden)".
// - Changes show on the map as they are made. Done, ✕ and Escape keep them; Clear all shows everything again. (Before,
//   ✕ threw the filter away, which students did by mistake.)
// The SQL is written and read by 5.0's own code (vendor/atlaslab/filter.js), as the layer's definitionExpression, which
// Map Viewer and 5.0 save too. It works on any feature layer, in 2D or 3D. A spreadsheet layer's filter is set on its 2D
// layer (the one MapMaker saves) and its 3D copy. Since 2.1 the same goes for MapMaker's own layers, whose 2D and 3D
// copies share an id (checked on Biomes, 3 Dec 2026): a filter shows in both views, and the panel stays open on a switch.

import { SIMPLE_OPERATORS, OPERATORS, DEFAULT_OPERATOR, MAX_CONDITIONS, MAX_LIST, describeFilter, fieldKind, needsValue,
  conditionComplete, buildWhere, parseWhere, filterFields, isListOp, FILTER_VERSION as ATLAS_FILTER_VERSION } from "../vendor/atlaslab/filter.js";
import { DATA_LAYER_PREFIX } from "../vendor/atlaslab/doc.js";
import { S, t } from "./strings.js";
import { root, toast, activeView, twinOf, mapBox, registerPanel, closeOtherPanels, state } from "./ctx.js";
import { PREVIEW_ID, FEW_VALUES, geometryNoun, legendField, isCodeLike } from "./core.js";

export const FILTER_PANEL_VERSION = "2.3";   // 2.3: the rules keep to the panel's width (a long field name made it scroll sideways). 2.2: the other view's copy is found at Done, also while that view is hidden (2.1 missed it, so a 2D filter wasn't in 3D). 2.1: a filter shows in 2D and 3D, on the app's own layers too; the panel stays open when switching. 2.0: "Show only": rules read as a sentence, legend field first, tick boxes for few values, no chart for codes, counts with a noun, Done keeps. 1.1: 3D. 1.0: AtlasLab 5.0's plain panel
export { ATLAS_FILTER_VERSION };
const FILTER_TYPES = new Set(["feature", "csv", "geojson", "ogc-feature", "wfs"]);
const BINS = 20;

/** Whether a layer can be filtered here: a feature layer of some kind, not the Add data preview, not hidden from the list. */
export const filterable = (l) => !!l && FILTER_TYPES.has(l.type) && "definitionExpression" in l && l.id !== PREVIEW_ID && l.listMode !== "hide";
const filterText = (l) => (typeof l.definitionExpression === "string" ? l.definitionExpression.trim() : "");
export const hasFilter = (l) => { const s = filterText(l); return !!s && !/^1\s*=\s*1$/.test(s); };
const isData = (l) => typeof l.id === "string" && l.id.startsWith(DATA_LAYER_PREFIX);
const fmtNum = (n) => { try { return Number(n).toLocaleString(); } catch (e) { return String(n); } };
const opWord = (op) => S["filterOp_" + op] || op;
const sayWords = () => ({ op: Object.fromEntries(OPERATORS.number.concat(OPERATORS.text).map((op) => [op, opWord(op)])), and: S.filterAnd, or: S.filterOr });

let st = null;   // the open panel's settings
let uid = 0;     // ids for lists

// ---------------------------------------------------------------- the panel
const panel = document.createElement("section");
panel.className = "panel fpanel"; panel.hidden = true;
panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "false"); panel.setAttribute("aria-labelledby", "fpH");
panel.innerHTML = `
  <div class="p-head"><div><p class="kicker">${S.kicker}</p><h2 id="fpH" tabindex="-1"></h2></div>
    <button type="button" class="icon-btn" data-act="done" aria-label="${S.filterCloseKeep}" title="${S.filterCloseKeep}">✕</button></div>
  <div class="p-body">
    <p class="fp-intro"></p>
    <p class="fp-said" aria-live="polite" aria-atomic="true"></p>
    <p class="fp-base" hidden>${S.filterBaseNote}</p>
    <div class="fp-conds"></div>
    <button type="button" class="secondary" data-act="add">${S.filterAddRule}</button>
    <p class="hint" style="margin-top:12px">${S.filterHint}</p>
  </div>
  <div class="p-foot"><button type="button" class="foot-about" data-act="about">${S.aboutThis}</button>
    <button type="button" class="secondary" data-act="clear">${S.filterClearAll}</button><button type="button" class="primary" data-act="done">${S.filterDone}</button></div>`;
root.appendChild(panel);
const q = (sel) => panel.querySelector(sel);

function placePanel() {
  const b = mapBox(); if (!b) return;
  panel.style.left = (b.left + 56) + "px"; panel.style.top = (b.top + 10) + "px";
  panel.style.maxHeight = Math.max(240, b.bottom - b.top - 20) + "px";
}
export const filterOpen = () => !panel.hidden;
/** The id of the layer the panel is open on, or null. */
export const filterLayerId = () => (st && st.layer ? st.layer.id : null);
export function repositionFilter() { if (!panel.hidden) placePanel(); }

// ---------------------------------------------------------------- fields and their values
function popupFieldNames(l) {
  const names = [], pt = l.popupTemplate;
  const take = (list) => (list || []).forEach((fi) => { if (fi && fi.fieldName && fi.visible !== false) names.push(fi.fieldName); });
  if (pt) { take(pt.fieldInfos); (Array.isArray(pt.content) ? pt.content : []).forEach((el) => { if (el && el.type === "fields") take(el.fieldInfos); }); }
  return names;
}
const fieldOf = (name) => st.all.find((f) => f.name === name);
const aliasOf = (name) => { const f = fieldOf(name); return (f && f.alias) || name; };
// The values a field holds (up to 250), for tick boxes and the list under "is". Anything else can still be typed.
async function valuesOf(field) {
  const mine = st;
  let list = st.values.get(field);
  if (!list) {
    try {
      const r = await st.layer.queryFeatures({ where: st.base || "1=1", outFields: [field], returnDistinctValues: true, returnGeometry: false, orderByFields: [field], num: MAX_LIST });
      list = [...new Set(r.features.map((g) => g.attributes[field]).filter((v) => (typeof v === "string" && v !== "") || (typeof v === "number" && Number.isFinite(v))).map(String))].slice(0, MAX_LIST);
    } catch (e) { list = []; }
    if (st === mine) st.values.set(field, list);
  }
  return list;
}
// Numbers that are really codes (whole numbers, few of them) are chosen from tick boxes, with no chart.
const codeLike = (field) => { const f = fieldOf(field), v = st.values.get(field); return fieldKind(f) === "number" && !!v && isCodeLike(v); };
function simpleOps(field) {
  const kind = fieldKind(fieldOf(field));
  return kind === "number" && codeLike(field) ? ["isOneOf", "is", "isNot"] : SIMPLE_OPERATORS[kind];
}
/** The condition a new rule starts with: tick boxes when the field has few values, otherwise the usual first choice. */
async function startFor(field) {
  const f = fieldOf(field), kind = fieldKind(f);
  const vals = await valuesOf(field);
  let op = DEFAULT_OPERATOR[kind];
  if (kind === "text" && vals.length > 0 && vals.length <= FEW_VALUES) op = "isOneOf";
  if (kind === "number" && isCodeLike(vals)) op = "isOneOf";
  return { field, op, value: "", value2: "", values: [] };
}
const firstField = () => (st.legend && st.fields.some((f) => f.name === st.legend) ? st.legend : st.fields[0].name);

// ---------------------------------------------------------------- opening
function requireModule(name, ms) {
  return new Promise((ok) => {
    if (typeof window.require !== "function") { ok(null); return; }
    const timer = setTimeout(() => ok(null), ms || 8000);
    try { window.require([name], (m) => { clearTimeout(timer); ok(m || null); }, () => { clearTimeout(timer); ok(null); }); } catch (e) { clearTimeout(timer); ok(null); }
  });
}
/**
 * Open the Show only panel for a layer once it has loaded its fields; a layer with nothing to filter by gets a message.
 * @param {object} l a feature layer in the view on screen (2D or 3D)
 */
export async function openFilter(l) {
  const v = activeView(); if (!v) { toast(S.notReady, true); return; }
  if (st) done(true);
  closeOtherPanels(closeQuiet);
  try { await l.load(); } catch (e) { console.warn("[AtlasTools] filter", e); toast(S.filterCantOpen, true); return; }
  const all = (l.fields || []).filter((f) => fieldKind(f));
  const original = filterText(l);
  const parsed = parseWhere(original, all);
  const offered = filterFields(l.fields || [], popupFieldNames(l), l.objectIdField);
  for (const c of parsed.conditions) { const f = all.find((x) => x.name === c.field); if (f && !offered.includes(f)) offered.push(f); }
  if (!offered.length) { toast(S.filterNoFields, true); return; }
  // the field the legend uses goes first in the list, and a new rule starts on it
  const legend = legendField(l.renderer);
  const li = offered.findIndex((f) => f.name === legend);
  if (li > 0) offered.unshift(offered.splice(li, 1)[0]);
  // A layer from a service fetches only the fields it draws with; the preview filters in the browser, so it needs the
  // fields the panel offers too (as in 5.0's Filter 1.1).
  if ("outFields" in l && !isData(l)) {
    const have = Array.isArray(l.outFields) ? l.outFields : [];
    const add = offered.map((f) => f.name).filter((n) => !have.includes(n));
    if (!have.includes("*") && add.length) l.outFields = [...have, ...add];
  }
  st = { layer: l, all, fields: offered, legend: li >= 0 ? legend : null, original, base: parsed.base, conditions: parsed.conditions, match: parsed.match,
    allOps: false, layerView: null, FeatureFilter: null, total: null, shown: null, countSeq: 0, previewTimer: 0, values: new Map(), stats: new Map(),
    chartUpdaters: [], opener: document.activeElement, geometryType: l.geometryType };
  // The same layer in the other view (2.1): MapMaker's 2D and 3D maps hold copies of each layer with the same id. Done
  // sets the filter on both, so it shows in 2D and 3D, and the 2D map (the one MapMaker saves) always has it.
  // (found again at Done: the 3D map may not exist yet, and a lookup by the 3D view missed it while 2D was on screen)
  q("#fpH").textContent = t("filterTitle", { layer: l.title || "" });
  q(".fp-intro").textContent = S.filterIntro;
  q(".fp-base").hidden = !st.base;
  q(".fp-conds").replaceChildren(Object.assign(document.createElement("p"), { className: "fp-note", textContent: S.filterLoading }));
  placePanel(); panel.hidden = false; q("#fpH").focus();
  const mine = st;
  // the values of the fields already used, so code-like numbers and short lists are known before drawing
  await Promise.all([...new Set([firstField(), ...st.conditions.map((c) => c.field)])].map(valuesOf));
  if (st !== mine) return;
  if (!st.conditions.length) st.conditions = [await startFor(firstField())];
  if (st !== mine) return;
  writeExample();
  render();
  try {
    const [FF, lv] = await Promise.all([requireModule("esri/layers/support/FeatureFilter"), v.whenLayerView(l)]);
    if (st !== mine) return;
    st.FeatureFilter = FF; st.layerView = lv;
    if (st.layerView && st.FeatureFilter) l.definitionExpression = st.base || null;   // the rules preview on the layer view
  } catch (e) { if (st === mine) st.layerView = null; }   // no layer view: the preview sets the layer's own filter instead
  if (st === mine) preview();
}
// "For example: areas where Biome name is Tropical & Subtropical Moist Broadleaf Forests." from the layer's own values
function writeExample() {
  const f = firstField(), vals = st.values.get(f) || [], kind = fieldKind(fieldOf(f));
  const intro = q(".fp-intro");
  intro.textContent = S.filterIntro;
  if (vals.length && (kind === "text" || codeLike(f))) intro.textContent += " " + t("filterExample", { noun: geometryNoun(st.geometryType, 2), field: aliasOf(f), value: vals[0] });
}

// ---------------------------------------------------------------- previewing and counting
const ownWhere = () => buildWhere(st.conditions, st.match, st.all);
const fullWhere = () => buildWhere(st.conditions, st.match, st.all, st.base);
function preview() {
  if (!st) return;
  if (st.layerView && st.FeatureFilter) { const own = ownWhere(); st.layerView.filter = own ? new st.FeatureFilter({ where: own }) : null; }
  else st.layer.definitionExpression = fullWhere() || null;
  updateCount();
  for (const fn of st.chartUpdaters) fn();
}
function schedulePreview() { if (!st) return; clearTimeout(st.previewTimer); st.previewTimer = setTimeout(preview, 400); }
// "847 areas on the map, all showing." then "Showing 259 of 847 areas (588 hidden)." with the rules said underneath
async function updateCount() {
  const mine = st, l = st.layer, token = ++st.countSeq, full = fullWhere();
  const said = q(".fp-said");
  try {
    if (st.total == null) st.total = await l.queryFeatureCount({ where: st.base || "1=1" });
    const filtered = !!full && full !== st.base;
    const n = filtered ? await l.queryFeatureCount({ where: full }) : st.total;
    if (st !== mine || token !== st.countSeq) return;
    st.shown = filtered ? n : null;
    const noun = geometryNoun(st.geometryType, st.total);
    if (filtered) {
      const a = document.createElement("strong");
      a.textContent = t("filterShowingOf", { n: fmtNum(n), total: fmtNum(st.total), noun, hidden: fmtNum(Math.max(0, st.total - n)) });
      const b = document.createElement("span"); b.className = "n";
      b.textContent = t("filterWhereSaid", { layer: l.title || "", said: describeFilter(st.conditions, st.match, st.all, sayWords(), aliasOf) });
      said.replaceChildren(a, b);
    } else said.textContent = t("filterAllShowing", { total: fmtNum(st.total), noun });
  } catch (e) { if (st === mine) said.textContent = ""; }
}

// ---------------------------------------------------------------- drawing the rules
function select(options, value, label, onChange) {
  const s = document.createElement("select");
  s.setAttribute("aria-label", label);
  for (const [v, text] of options) { const o = document.createElement("option"); o.value = v; o.textContent = text; if (v === value) o.selected = true; s.appendChild(o); }
  s.addEventListener("change", () => onChange(s.value));
  return s;
}
function numberBox(value, label, onInput) {
  const n = document.createElement("input"); n.type = "number"; n.step = "any"; n.inputMode = "decimal"; n.placeholder = S.filterValuePh;
  n.setAttribute("aria-label", label);
  n.value = value == null ? "" : String(value);
  n.addEventListener("input", () => onInput(n.value));
  return n;
}
function lead(i) {
  const noun = geometryNoun(st.geometryType, 2);
  if (i === 0) return t("filterLeadFirst", { noun });
  return st.match === "any" ? S.filterLeadOr : S.filterLeadAnd;
}

function card(c, i) {
  const n = i + 1, f = fieldOf(c.field), kind = fieldKind(f);
  const fs = document.createElement("fieldset"); fs.className = "fp-cond";
  const lg = document.createElement("legend"); lg.textContent = t("filterRuleN", { n }); fs.appendChild(lg);
  const redraw = (part) => { render({ focus: { i, part } }); preview(); };

  // the sentence: "Show areas where" [field] [test] [value]   (later rules: "and where" / "or where")
  const head = document.createElement("div"); head.className = "fp-row";
  const words = document.createElement("p"); words.className = "fp-lead"; words.textContent = lead(i);
  head.appendChild(words);
  if (st.conditions.length > 1) {
    const rm = document.createElement("button"); rm.type = "button"; rm.className = "icon-btn fp-rm"; rm.textContent = "✕";
    rm.setAttribute("aria-label", t("filterRemoveN", { n })); rm.title = t("filterRemoveN", { n });
    rm.addEventListener("click", () => { st.conditions.splice(i, 1); render({ focus: { i: Math.max(0, i - 1), part: "field" } }); preview(); });
    head.appendChild(rm);
  }
  fs.appendChild(head);

  const fieldSel = select(st.fields.map((x) => [x.name, x.alias || x.name]), c.field, t("filterAriaField", { n }), async (v) => {
    const next = await startFor(v);
    Object.assign(c, next);
    if (i === 0) writeExample();
    redraw("field");
  });
  fieldSel.dataset.part = "field";
  fs.appendChild(fieldSel);

  // the test: a short list first ("is", "is one of", "includes"…); More… shows the rest
  const shortList = simpleOps(c.field);
  const short = !st.allOps && shortList.includes(c.op);
  const ops = (short ? shortList : OPERATORS[kind]).map((op) => [op, opWord(op)]).concat(short ? [["__more", S.filterMoreOps]] : []);
  const opSel = select(ops, c.op, t("filterAriaOp", { n }), (v) => {
    if (v === "__more") { st.allOps = true; redraw("op"); return; }
    const was = c.op; c.op = v;
    // between "is" and "is one of" what was chosen is kept: one value becomes a list of one, a list gives its first value
    if (isListOp(v) && !isListOp(was)) { c.values = (was === "is" || was === "isNot") && c.value !== "" ? [String(c.value)] : []; c.value = ""; c.value2 = ""; }
    else if (!isListOp(v) && isListOp(was)) { c.value = (v === "is" || v === "isNot") && c.values.length ? c.values[0] : ""; c.values = []; }
    if (v !== "between") c.value2 = "";
    redraw("op");
  });
  opSel.dataset.part = "op";
  fs.appendChild(opSel);
  if (!needsValue(c.op)) return fs;

  if (isListOp(c.op)) {
    // tick boxes: one for each of the field's values
    const box = document.createElement("fieldset"); box.className = "fp-vals";
    const bl = document.createElement("legend"); bl.textContent = S.filterTickThese; box.appendChild(bl);
    const list = document.createElement("div"); list.className = "list"; list.textContent = S.filterLoading; box.appendChild(list);
    const note = document.createElement("p"); note.className = "fp-note"; note.setAttribute("aria-live", "polite");
    const say = () => { note.textContent = t("filterListCount", { n: c.values.length }); };
    say(); fs.append(box, note);
    valuesOf(c.field).then((vals) => {
      if (!list.isConnected) return;
      const all = [...new Set([...(c.values || []), ...vals])];
      list.replaceChildren(...all.map((val, k) => {
        const lb = document.createElement("label"); lb.className = "inline";
        const cb = document.createElement("input"); cb.type = "checkbox"; cb.value = val; cb.checked = c.values.includes(val);
        if (k === 0) cb.dataset.part = "value";
        cb.addEventListener("change", () => { c.values = [...list.querySelectorAll("input:checked")].map((x) => x.value); say(); schedulePreview(); });
        lb.append(cb, document.createTextNode(" " + val)); return lb;
      }));
      if (!all.length) list.textContent = S.filterNoValues;
      if (vals.length >= MAX_LIST) { const m = document.createElement("p"); m.className = "fp-note"; m.textContent = t("filterListMore", { n: MAX_LIST }); box.appendChild(m); }
    });
  } else if (kind === "number") {
    const box = (key, label) => { const el = numberBox(c[key], label, (v) => { c[key] = v; schedulePreview(); }); el.dataset.part = key; return el; };
    if (c.op === "between") {
      const r = document.createElement("div"); r.className = "fp-between";
      const and = document.createElement("span"); and.textContent = S.filterAnd; and.setAttribute("aria-hidden", "true");
      r.append(box("value", t("filterAriaFrom", { n })), and, box("value2", t("filterAriaTo", { n })));
      fs.appendChild(r);
    } else fs.appendChild(box("value", t("filterAriaValue", { n })));
    if (!codeLike(c.field)) fs.appendChild(chart(c));
  } else {
    // words: type, or choose from the field's values (for "is" and "is not")
    const tx = document.createElement("input"); tx.type = "text"; tx.maxLength = 500; tx.value = c.value || ""; tx.dataset.part = "value";
    tx.setAttribute("aria-label", t("filterAriaValue", { n }));
    tx.placeholder = c.op === "is" || c.op === "isNot" ? S.filterChoosePh : S.filterTextPh;
    tx.addEventListener("input", () => { c.value = tx.value; schedulePreview(); });
    fs.appendChild(tx);
    if (c.op === "is" || c.op === "isNot") {
      const id = "fpList" + (++uid); const dl = document.createElement("datalist"); dl.id = id; tx.setAttribute("list", id); fs.appendChild(dl);
      valuesOf(c.field).then((vals) => { if (dl.isConnected) dl.replaceChildren(...vals.map((v) => { const o = document.createElement("option"); o.value = v; return o; })); });
      const exact = document.createElement("p"); exact.className = "fp-note"; exact.textContent = S.filterExactNote; fs.appendChild(exact);
    }
  }
  return fs;
}

// ---------------------------------------------------------------- the chart of a number field's values
// For amounts only (not codes). The bars are counted here from the field's values, from one request for the numbers
// alone; a layer with more features than its service returns at once gets no chart. (Twenty count requests at once,
// one per bar, were refused by ArcGIS Online as too many.) Kept bars are blue, the rest grey; a line marks the average.
async function histogramOf(c) {
  const l = st.layer, where = st.base || "1=1";
  if (st.stats.has(c.field)) return st.stats.get(c.field);
  let h = null;
  try {
    const r = await l.queryFeatures({ where, outFields: [c.field], returnGeometry: false, num: isData(l) ? undefined : 2000 });
    if (!r.exceededTransferLimit) {
      const vals = r.features.map((g) => g.attributes[c.field]).filter((v) => typeof v === "number" && Number.isFinite(v));
      let min = Infinity, max = -Infinity, sum = 0;
      for (const v of vals) { if (v < min) min = v; if (v > max) max = v; sum += v; }
      if (vals.length && max > min) {
        const counts = new Array(BINS).fill(0), w = (max - min) / BINS;
        for (const v of vals) counts[Math.min(BINS - 1, Math.floor((v - min) / w))]++;
        h = { min, max, avg: sum / vals.length, bins: counts.map((count, k) => ({ minValue: min + k * w, maxValue: min + (k + 1) * w, count })) };
      }
    }
  } catch (e) { console.warn("[AtlasTools] chart", e); h = null; }
  if (st) st.stats.set(c.field, h);
  return h;
}
function keeps(c, lo, hi) {
  const a = Number(c.value), b = Number(c.value2), mid = (lo + hi) / 2;
  if (c.value === "" || !Number.isFinite(a)) return true;
  switch (c.op) {
    case "atLeast": case "greater": return mid >= a;
    case "atMost": case "less": return mid <= a;
    case "between": return Number.isFinite(b) && c.value2 !== "" ? mid >= Math.min(a, b) && mid <= Math.max(a, b) : true;
    case "is": return a >= lo && a <= hi;
    case "isNot": return !(a >= lo && a <= hi && hi - lo < 1e-9);
    default: return true;
  }
}
function chart(c) {
  const det = document.createElement("details"); det.className = "fp-chart"; det.open = st.chartOpen === true;
  det.addEventListener("toggle", () => { if (st) st.chartOpen = det.open; });
  const sum = document.createElement("summary"); sum.textContent = S.filterChart; det.appendChild(sum);
  const body = document.createElement("div"); body.textContent = S.filterLoading; det.appendChild(body);
  const name = aliasOf(c.field), noun = geometryNoun(st.geometryType, 2);
  histogramOf(c).then((h) => {
    if (!body.isConnected) return;
    if (!h) { body.textContent = S.filterNoHistogram; return; }
    const NS = "http://www.w3.org/2000/svg", W = 300, H = 84, top = Math.max(1, ...h.bins.map((b) => b.count));
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("role", "img");
    const bw = W / h.bins.length, rects = [];
    h.bins.forEach((b, k) => {
      const r = document.createElementNS(NS, "rect"), bh = b.count ? Math.max(2, (b.count / top) * (H - 6)) : 0;
      r.setAttribute("x", String(k * bw + 1)); r.setAttribute("width", String(Math.max(1, bw - 2))); r.setAttribute("y", String(H - bh)); r.setAttribute("height", String(bh));
      svg.appendChild(r); rects.push([r, b]);
    });
    if (h.avg != null) {
      const x = ((h.avg - h.min) / (h.max - h.min)) * W, ln = document.createElementNS(NS, "line");
      ln.setAttribute("x1", String(x)); ln.setAttribute("x2", String(x)); ln.setAttribute("y1", "0"); ln.setAttribute("y2", String(H)); ln.setAttribute("stroke", "#151515"); ln.setAttribute("stroke-width", "1.5"); ln.setAttribute("stroke-dasharray", "4 3");
      svg.appendChild(ln);
    }
    const cap = document.createElement("p"); cap.className = "cap";
    cap.textContent = t("filterChartCaption", { field: name, noun }) + (h.avg != null ? " " + t("filterChartAverage", { avg: fmtNum(Number(h.avg.toPrecision(4))) }) : "") + " " + S.filterChartName;
    body.replaceChildren(svg, cap);
    const paint = () => {
      let kept = 0;
      for (const [r, b] of rects) { const k = keeps(c, b.minValue, b.maxValue); if (k) kept++; r.setAttribute("class", k ? "kept" : "out"); r.setAttribute("fill", k ? "#00619b" : "#949494"); }
      svg.setAttribute("aria-label", t("filterChartSr", { field: name, min: fmtNum(h.min), max: fmtNum(h.max), kept, bins: rects.length }));
    };
    paint();
    if (st) st.chartUpdaters.push(() => { if (svg.isConnected) paint(); });
  });
  return det;
}

// ---------------------------------------------------------------- drawing the whole panel
function render(opts) {
  if (!st) return;
  st.chartUpdaters = [];
  const parts = [];
  st.conditions.forEach((c, i) => {
    parts.push(card(c, i));
    // with two or more rules: whether a place must fit every rule or any one, just after the first rule
    if (i === 0 && st.conditions.length > 1) {
      const m = document.createElement("label"); m.className = "fp-match";
      m.append(document.createTextNode(S.filterMatch), select([["all", S.filterPlainAll], ["any", S.filterPlainAny]], st.match, S.filterMatch, (v) => { st.match = v; render({ focus: { i: 0, part: "field" } }); preview(); }));
      parts.push(m);
    }
  });
  q(".fp-conds").replaceChildren(...parts);
  q('[data-act="add"]').disabled = st.conditions.length >= MAX_CONDITIONS;
  if (opts && opts.focus) {
    const fs = q(".fp-conds").querySelectorAll("fieldset.fp-cond")[opts.focus.i];
    const el = fs && (fs.querySelector(`[data-part="${opts.focus.part}"]`) || fs.querySelector("select"));
    if (el) el.focus();
  }
}

// ---------------------------------------------------------------- finishing: Done, ✕, Escape and switching view all keep
function finish() {
  const s = st; if (!s) return;
  clearTimeout(s.previewTimer);
  const lv = s.layerView;
  if (lv) { const off = () => { try { lv.filter = null; } catch (e) { /* layer gone */ } }; if (state.sdk && state.sdk.reactiveUtils) state.sdk.reactiveUtils.whenOnce(() => !lv.updating).then(off, off); setTimeout(off, 4000); }
  st = null; panel.hidden = true;
  q(".fp-said").textContent = "";
  try { if (s.opener && s.opener.isConnected && typeof s.opener.focus === "function") s.opener.focus(); } catch (e) { /* nowhere to go back to */ }
}
/**
 * Keep what is shown: the rules become the layer's filter (its definitionExpression), on both copies of a spreadsheet
 * layer, and a message says what is now on the map.
 * @param {boolean} [quiet] no message (another panel is opening)
 */
export function done(quiet) {
  if (!st) return;
  const l = st.layer, full = fullWhere(), twin = twinOf(l);
  const unfinished = st.conditions.some((c) => !conditionComplete(c, st.all) && (c.value || c.value2 || (c.values && c.values.length)));
  const filtered = !!full && full !== st.base;
  const msg = unfinished ? S.filterUnfinished
    : filtered && st.shown != null ? t("filterDoneSome", { n: fmtNum(st.shown), total: fmtNum(st.total), noun: geometryNoun(st.geometryType, st.total), layer: l.title || "" })
    : t("filterDoneAll", { layer: l.title || "" });
  l.definitionExpression = full || null;
  if (twin) twin.definitionExpression = full || null;
  finish();
  for (const x of [l, twin]) if (x && typeof x.__mmlsOnFilter === "function") x.__mmlsOnFilter();
  if (quiet !== true) toast(msg, unfinished);
}
async function clearAll() {
  if (!st) return;
  const mine = st;
  const c = await startFor(firstField());
  if (st !== mine) return;
  st.conditions = [c]; st.match = "all";
  render({ focus: { i: 0, part: "field" } }); preview();
  toast(S.filterClearedSr);
}
panel.addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b || b.disabled || !st) return;
  const act = b.dataset.act;
  if (act === "done") done();
  else if (act === "about") { if (state.showAbout) state.showAbout(); }
  else if (act === "clear") clearAll();
  else if (act === "add" && st.conditions.length < MAX_CONDITIONS) {
    const mine = st, c = await startFor(firstField());
    if (st !== mine) return;
    st.conditions.push(c); render({ focus: { i: st.conditions.length - 1, part: "field" } }); preview();
  }
});
panel.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); done(); } });
function closeQuiet() { done(true); }
registerPanel(closeQuiet);
