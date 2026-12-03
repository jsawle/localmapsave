// ============================================================ Filter
// A port of AtlasLab 5.0's plain Filter panel (src/filter-panel.js), written for students: the layer is named ("Show
// Earthquakes where"), every box has a visible label, the conditions offered first are the few most used (More… shows the
// rest), a number field has a chart of its values with the kept bars in blue, and the filter is said back as a sentence
// with how many are shown and hidden. The SQL is written and read by 5.0's own code (vendor/atlaslab/filter.js).
// A filter is the layer's definitionExpression, as Map Viewer and 5.0 save it. While the panel is open the map previews it
// through the layer view's filter (nothing is fetched again); Apply sets it on the layer; Cancel, ✕ and Escape put the
// layer back as it was. It works on any feature layer in MapMaker's map: the student's spreadsheet layers and MapMaker's
// own. A filter on a spreadsheet layer carries to 3D (scene-sync.js); MapMaker's own layers have separate 3D copies.

import { SIMPLE_OPERATORS, OPERATORS, DEFAULT_OPERATOR, MAX_CONDITIONS, MAX_LIST, describeFilter, fieldKind, needsValue,
  conditionComplete, buildWhere, parseWhere, filterFields, isListOp, FILTER_VERSION as ATLAS_FILTER_VERSION } from "../vendor/atlaslab/filter.js";
import { DATA_LAYER_PREFIX } from "../vendor/atlaslab/doc.js";
import { S, t } from "./strings.js";
import { root, toast, view2d, mapBox, registerPanel, closeOtherPanels, state } from "./ctx.js";
import { PREVIEW_ID } from "./core.js";

export const FILTER_PANEL_VERSION = "1.0";   // 1.0: AtlasLab 5.0's plain Filter panel in plain HTML; its SQL from 5.0's filter.js; the chart drawn here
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
let uid = 0;     // ids for labels and lists

// ---------------------------------------------------------------- the panel
const panel = document.createElement("section");
panel.className = "panel fpanel"; panel.hidden = true;
panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "false"); panel.setAttribute("aria-labelledby", "fpH");
panel.innerHTML = `
  <div class="p-head"><h2 id="fpH" tabindex="-1"></h2><button type="button" class="icon-btn" data-act="cancel" aria-label="${S.close}">✕</button></div>
  <div class="p-body">
    <p class="fp-said" aria-live="polite" aria-atomic="true"></p>
    <p class="fp-base" hidden>${S.filterBaseNote}</p>
    <h3 class="fp-show"></h3>
    <div class="fp-match" hidden></div>
    <div class="fp-conds"></div>
    <button type="button" class="secondary" data-act="add">${S.filterAddAnother}</button>
    <p class="hint" style="margin-top:12px">${S.filterHint}</p>
    <p class="hint fp-3d" hidden>${S.filter3dNote}</p>
  </div>
  <div class="p-foot"><button type="button" class="secondary" data-act="clear">${S.filterClearAll}</button><span class="spacer"></span>
    <button type="button" class="secondary" data-act="cancel">${S.cancel}</button><button type="button" class="primary" data-act="apply">${S.filterApply}</button></div>`;
root.appendChild(panel);
const q = (sel) => panel.querySelector(sel);

function placePanel() {
  const b = mapBox(); if (!b) return;
  panel.style.left = (b.left + 56) + "px"; panel.style.top = (b.top + 10) + "px";
  panel.style.maxHeight = Math.max(240, b.bottom - b.top - 20) + "px";
}
export const filterOpen = () => !panel.hidden;
export function repositionFilter() { if (!panel.hidden) placePanel(); }

// ---------------------------------------------------------------- opening
function popupFieldNames(l) {
  const names = [], pt = l.popupTemplate;
  const take = (list) => (list || []).forEach((fi) => { if (fi && fi.fieldName && fi.visible !== false) names.push(fi.fieldName); });
  if (pt) { take(pt.fieldInfos); (Array.isArray(pt.content) ? pt.content : []).forEach((el) => { if (el && el.type === "fields") take(el.fieldInfos); }); }
  return names;
}
const fieldOf = (name) => st.all.find((f) => f.name === name);
const aliasOf = (name) => { const f = fieldOf(name); return (f && f.alias) || name; };
function newCondition() {
  const f = st.fields[0], kind = fieldKind(f);
  return { field: f.name, op: DEFAULT_OPERATOR[kind], value: "", value2: "", values: [] };
}
function requireModule(name, ms) {
  return new Promise((ok) => {
    if (typeof window.require !== "function") { ok(null); return; }
    const timer = setTimeout(() => ok(null), ms || 8000);
    try { window.require([name], (m) => { clearTimeout(timer); ok(m || null); }, () => { clearTimeout(timer); ok(null); }); } catch (e) { clearTimeout(timer); ok(null); }
  });
}

/**
 * Open the Filter panel for a layer once it has loaded its fields; a layer with nothing to filter by gets a message instead.
 * @param {object} l a feature layer in MapMaker's 2D map
 */
export async function openFilter(l) {
  const v = view2d(); if (!v) { toast(S.twoDOnly, true); return; }
  if (st) cancel();
  closeOtherPanels(cancel);
  try { await l.load(); } catch (e) { console.warn("[MapMaker Add Data] filter", e); toast(S.filterCantOpen, true); return; }
  const all = (l.fields || []).filter((f) => fieldKind(f));
  const original = filterText(l);
  const parsed = parseWhere(original, all);
  const offered = filterFields(l.fields || [], popupFieldNames(l), l.objectIdField);
  for (const c of parsed.conditions) { const f = all.find((x) => x.name === c.field); if (f && !offered.includes(f)) offered.push(f); }
  if (!offered.length) { toast(S.filterNoFields, true); return; }
  // A layer from a service fetches only the fields it draws with; the preview filters in the browser, so it needs the
  // fields the panel offers too (as in 5.0's Filter 1.1).
  if ("outFields" in l && !isData(l)) {
    const have = Array.isArray(l.outFields) ? l.outFields : [];
    const add = offered.map((f) => f.name).filter((n) => !have.includes(n));
    if (!have.includes("*") && add.length) l.outFields = [...have, ...add];
  }
  st = { layer: l, all, fields: offered, original, base: parsed.base, conditions: parsed.conditions, match: parsed.match, allOps: false,
    layerView: null, FeatureFilter: null, total: null, countSeq: 0, previewTimer: 0, values: new Map(), stats: new Map(),
    opener: document.activeElement };
  if (!st.conditions.length) st.conditions = [newCondition()];
  q("#fpH").textContent = t("filterTitle", { layer: l.title || "" });
  q(".fp-show").textContent = t("filterShowLayerWhere", { layer: l.title || "" });
  q(".fp-base").hidden = !st.base;
  q(".fp-3d").hidden = isData(l);
  placePanel(); panel.hidden = false;
  render({ focusHeading: true });
  const mine = st;
  try {
    const [FF, lv] = await Promise.all([requireModule("esri/layers/support/FeatureFilter"), v.whenLayerView(l)]);
    if (st !== mine) return;
    st.FeatureFilter = FF; st.layerView = lv;
    if (st.layerView && st.FeatureFilter) l.definitionExpression = st.base || null;   // the conditions preview on the layer view
  } catch (e) { if (st === mine) st.layerView = null; }   // no layer view: the preview sets the layer's own filter instead
  if (st === mine) preview();
}

// ---------------------------------------------------------------- previewing and counting
const ownWhere = () => buildWhere(st.conditions, st.match, st.all);
const fullWhere = () => buildWhere(st.conditions, st.match, st.all, st.base);
function preview() {
  if (!st) return;
  if (st.layerView && st.FeatureFilter) { const own = ownWhere(); st.layerView.filter = own ? new st.FeatureFilter({ where: own }) : null; }
  else st.layer.definitionExpression = fullWhere() || null;
  updateCount();
  for (const fn of st.chartUpdaters || []) fn();
}
function schedulePreview() { if (!st) return; clearTimeout(st.previewTimer); st.previewTimer = setTimeout(preview, 250); }
async function updateCount() {
  const mine = st, l = st.layer, token = ++st.countSeq, full = fullWhere();
  const said = q(".fp-said");
  try {
    if (st.total == null) st.total = await l.queryFeatureCount({ where: st.base || "1=1" });
    const filtered = !!full && full !== st.base;
    const n = filtered ? await l.queryFeatureCount({ where: full }) : st.total;
    if (st !== mine || token !== st.countSeq) return;
    const sentence = filtered ? describeFilter(st.conditions, st.match, st.all, sayWords(), aliasOf) : "";
    if (sentence) {
      const a = document.createElement("span"); a.textContent = t("filterSaid", { layer: l.title || "", said: sentence });
      const b = document.createElement("span"); b.className = "n"; b.textContent = t("filterSaidCount", { n: fmtNum(n), hidden: fmtNum(Math.max(0, st.total - n)), total: fmtNum(st.total) });
      said.replaceChildren(a, b);
    } else said.textContent = t("filterSaidAll", { total: fmtNum(st.total) });
  } catch (e) { if (st === mine) said.textContent = ""; }
}

// ---------------------------------------------------------------- drawing the conditions
function labelled(text, el) {
  const lb = document.createElement("label");
  lb.append(document.createTextNode(text), el);
  return lb;
}
function select(options, value, onChange) {
  const s = document.createElement("select");
  for (const [v, text] of options) { const o = document.createElement("option"); o.value = v; o.textContent = text; if (v === value) o.selected = true; s.appendChild(o); }
  s.addEventListener("change", () => onChange(s.value));
  return s;
}
function numberBox(value, onInput) {
  const n = document.createElement("input"); n.type = "number"; n.step = "any"; n.inputMode = "decimal"; n.placeholder = S.filterValuePh;
  n.value = value == null ? "" : String(value);
  n.addEventListener("input", () => onInput(n.value));
  return n;
}
// The values a text field holds (up to 250), for the list under "is" and "is one of". Anything else can still be typed.
async function textValues(c) {
  const mine = st;
  let list = st.values.get(c.field);
  if (!list) {
    try {
      const r = await st.layer.queryFeatures({ where: st.base || "1=1", outFields: [c.field], returnDistinctValues: true, returnGeometry: false, orderByFields: [c.field], num: MAX_LIST });
      list = [...new Set(r.features.map((g) => g.attributes[c.field]).filter((v) => (typeof v === "string" && v !== "") || (typeof v === "number" && Number.isFinite(v))).map(String))].slice(0, MAX_LIST);
    } catch (e) { list = []; }
    if (st === mine) st.values.set(c.field, list);
  }
  return list;
}

function card(c, i) {
  const n = i + 1, f = fieldOf(c.field), kind = fieldKind(f);
  const fs = document.createElement("fieldset"); fs.className = "fp-cond";
  const lg = document.createElement("legend"); lg.textContent = t("filterConditionN", { n }); fs.appendChild(lg);
  const redraw = (part) => { render({ focus: { i, part } }); preview(); };

  // Look at [field]   [remove]
  const row = document.createElement("div"); row.className = "fp-row";
  const fieldSel = select(st.fields.map((x) => [x.name, x.alias || x.name]), c.field, (v) => {
    const k2 = fieldKind(fieldOf(v));
    c.field = v; c.value = ""; c.value2 = ""; c.values = [];
    if (k2 !== kind || !OPERATORS[k2].includes(c.op)) c.op = DEFAULT_OPERATOR[k2];
    redraw("field");
  });
  fieldSel.dataset.part = "field";
  const rm = document.createElement("button"); rm.type = "button"; rm.className = "icon-btn fp-rm"; rm.textContent = "✕";
  rm.setAttribute("aria-label", t("filterRemoveN", { n })); rm.title = t("filterRemoveN", { n });
  rm.addEventListener("click", () => {
    st.conditions.splice(i, 1);
    if (!st.conditions.length) st.conditions.push(newCondition());
    render({ focus: { i: Math.min(i, st.conditions.length - 1), part: "field" } }); preview();
  });
  row.append(labelled(S.filterLabField, fieldSel), rm);
  fs.appendChild(row);

  // Keep where it [condition]: a short list first; More… shows them all
  const short = !st.allOps && SIMPLE_OPERATORS[kind].includes(c.op);
  const ops = (short ? SIMPLE_OPERATORS[kind] : OPERATORS[kind]).map((op) => [op, opWord(op)]).concat(short ? [["__more", S.filterMoreOps]] : []);
  const opSel = select(ops, c.op, (v) => {
    if (v === "__more") { st.allOps = true; redraw("op"); return; }
    const was = c.op; c.op = v;
    // between "is" and "is one of" what was chosen is kept: one value becomes a list of one, a list gives its first value
    if (isListOp(v) && !isListOp(was)) { c.values = (was === "is" || was === "isNot") && c.value !== "" ? [String(c.value)] : []; c.value = ""; c.value2 = ""; }
    else if (!isListOp(v) && isListOp(was)) { c.value = (v === "is" || v === "isNot") && c.values.length ? c.values[0] : ""; c.values = []; }
    if (v !== "between") c.value2 = "";
    redraw("op");
  });
  opSel.dataset.part = "op";
  fs.appendChild(labelled(S.filterLabOp, opSel));
  if (!needsValue(c.op)) return fs;

  if (isListOp(c.op)) {
    // a list: a tick box for each of the field's values
    const box = document.createElement("fieldset"); box.className = "fp-vals";
    const bl = document.createElement("legend"); bl.textContent = S.filterLabValues; box.appendChild(bl);
    const list = document.createElement("div"); list.className = "list"; list.textContent = S.filterLoading; box.appendChild(list);
    const note = document.createElement("p"); note.className = "fp-note"; note.setAttribute("aria-live", "polite");
    const say = () => { note.textContent = t("filterListCount", { n: c.values.length }); };
    say(); fs.append(box, note);
    textValues(c).then((vals) => {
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
    const inputs = [];
    const box = (key) => { const el = numberBox(c[key], (v) => { c[key] = v; schedulePreview(); }); el.dataset.part = key; inputs.push(el); return el; };
    if (c.op === "between") {
      const r = document.createElement("div"); r.className = "fp-between";
      const and = document.createElement("span"); and.textContent = S.filterAnd; and.setAttribute("aria-hidden", "true");
      r.append(labelled(S.filterLabFrom, box("value")), and, labelled(S.filterLabTo, box("value2")));
      fs.appendChild(r);
    } else fs.appendChild(labelled(S.filterLabNumber, box("value")));
    fs.appendChild(chart(c));
  } else {
    // words: type, or choose from the field's values (for "is" and "is not")
    const tx = document.createElement("input"); tx.type = "text"; tx.maxLength = 500; tx.value = c.value || ""; tx.dataset.part = "value";
    tx.placeholder = c.op === "is" || c.op === "isNot" ? S.filterChoosePh : S.filterTextPh;
    tx.addEventListener("input", () => { c.value = tx.value; schedulePreview(); });
    fs.appendChild(labelled(S.filterLabText, tx));
    if (c.op === "is" || c.op === "isNot") {
      const id = "fpList" + (++uid); const dl = document.createElement("datalist"); dl.id = id; tx.setAttribute("list", id); fs.appendChild(dl);
      textValues(c).then((vals) => { if (dl.isConnected) dl.replaceChildren(...vals.map((v) => { const o = document.createElement("option"); o.value = v; return o; })); });
    }
  }
  return fs;
}

// ---------------------------------------------------------------- the chart of a number field's values
// The bars are counted here: from the rows themselves for a spreadsheet layer (all its rows are in the browser), or by
// asking a layer from a service for its range and a count per bar. Bars the condition keeps are blue; the rest grey; a line marks the average.
async function histogramOf(c) {
  const l = st.layer, where = st.base || "1=1";
  if (st.stats.has(c.field)) return st.stats.get(c.field);
  let h = null;
  try {
    if (isData(l)) {
      const r = await l.queryFeatures({ where, outFields: [c.field], returnGeometry: false });
      const vals = r.features.map((g) => g.attributes[c.field]).filter((v) => typeof v === "number" && Number.isFinite(v));
      if (vals.length) {
        const min = Math.min(...vals), max = Math.max(...vals);
        if (max > min) {
          const counts = new Array(BINS).fill(0), w = (max - min) / BINS;
          for (const v of vals) counts[Math.min(BINS - 1, Math.floor((v - min) / w))]++;
          h = { min, max, avg: vals.reduce((a, b) => a + b, 0) / vals.length, bins: counts.map((count, k) => ({ minValue: min + k * w, maxValue: min + (k + 1) * w, count })) };
        }
      }
    } else {
      // A layer from a service: its lowest, highest and average values, then how many fall in each bar (counts only,
      // so nothing more than numbers comes back). MapMaker's module loader has no histogram helper.
      const r = await l.queryFeatures({ where, returnGeometry: false, outStatistics: [
        { statisticType: "min", onStatisticField: c.field, outStatisticFieldName: "mn" },
        { statisticType: "max", onStatisticField: c.field, outStatisticFieldName: "mx" },
        { statisticType: "avg", onStatisticField: c.field, outStatisticFieldName: "av" }] });
      const a = (r.features[0] || {}).attributes || {}, min = Number(a.mn), max = Number(a.mx), avg = Number(a.av);
      if (Number.isFinite(min) && Number.isFinite(max) && max > min) {
        const w = (max - min) / BINS, inner = where === "1=1" ? "" : "(" + where + ") AND ";
        const counts = await Promise.all(Array.from({ length: BINS }, (_, k) => {
          const lo = min + k * w, hi = min + (k + 1) * w;
          return l.queryFeatureCount({ where: inner + c.field + " >= " + lo + " AND " + c.field + (k === BINS - 1 ? " <= " : " < ") + hi });
        }));
        h = { min, max, avg: Number.isFinite(avg) ? avg : null, bins: counts.map((count, k) => ({ minValue: min + k * w, maxValue: min + (k + 1) * w, count })) };
      }
    }
  } catch (e) { console.warn("[MapMaker Add Data] chart", e); h = null; }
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
  const det = document.createElement("details"); det.className = "fp-chart"; det.open = st.chartOpen !== false;
  det.addEventListener("toggle", () => { if (st) st.chartOpen = det.open; });
  const sum = document.createElement("summary"); sum.textContent = S.filterChart; det.appendChild(sum);
  const body = document.createElement("div"); body.textContent = S.filterLoading; det.appendChild(body);
  const name = aliasOf(c.field);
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
    cap.textContent = t("filterChartCaption", { field: name }) + (h.avg != null ? " " + t("filterChartAverage", { avg: fmtNum(Number(h.avg.toPrecision(4))) }) : "") + " " + S.filterChartName;
    body.replaceChildren(svg, cap);
    const paint = () => {
      let kept = 0;
      for (const [r, b] of rects) { const k = keeps(c, b.minValue, b.maxValue); if (k) kept++; r.setAttribute("class", k ? "kept" : "out"); r.setAttribute("fill", k ? "#00619b" : "#949494"); }
      svg.setAttribute("aria-label", t("filterChartSr", { field: name, min: fmtNum(h.min), max: fmtNum(h.max), kept, bins: rects.length }));
    };
    paint();
    if (st) (st.chartUpdaters = st.chartUpdaters || []).push(() => { if (svg.isConnected) paint(); });
  });
  return det;
}

// ---------------------------------------------------------------- drawing the whole panel
function render(opts) {
  if (!st) return;
  st.chartUpdaters = [];
  const many = st.conditions.length > 1;
  const m = q(".fp-match"); m.hidden = !many;
  if (many) m.replaceChildren(labelled(S.filterMatch, select([["all", S.filterPlainAll], ["any", S.filterPlainAny]], st.match, (v) => { st.match = v; preview(); })));
  q(".fp-conds").replaceChildren(...st.conditions.map(card));
  q('[data-act="add"]').disabled = st.conditions.length >= MAX_CONDITIONS;
  if (opts && opts.focus) {
    const fs = q(".fp-conds").children[opts.focus.i];
    const el = fs && (fs.querySelector(`[data-part="${opts.focus.part}"]`) || fs.querySelector("select"));
    if (el) el.focus();
  } else if (opts && opts.focusHeading) q("#fpH").focus();
}

// ---------------------------------------------------------------- finishing
function finish() {
  const s = st; if (!s) return;
  clearTimeout(s.previewTimer);
  const lv = s.layerView;
  if (lv) { const off = () => { try { lv.filter = null; } catch (e) { /* layer gone */ } }; if (state.sdk && state.sdk.reactiveUtils) state.sdk.reactiveUtils.whenOnce(() => !lv.updating).then(off, off); setTimeout(off, 4000); }
  st = null; panel.hidden = true;
  q(".fp-said").textContent = "";
  try { if (s.opener && s.opener.isConnected && typeof s.opener.focus === "function") s.opener.focus(); } catch (e) { /* nowhere to go back to */ }
}
/** Cancel, ✕ and Escape: the layer is put back as it was. */
export function cancel() {
  if (!st) return;
  st.layer.definitionExpression = st.original || null;
  finish();
}
function apply() {
  if (!st) return;
  const l = st.layer, full = fullWhere();
  const unfinished = st.conditions.some((c) => !conditionComplete(c, st.all) && (c.value || c.value2 || (c.values && c.values.length)));
  l.definitionExpression = full || null;
  const msg = unfinished ? S.filterUnfinished : full && full !== st.base ? t("filterApplied", { title: l.title || "" }) : t("filterRemoved", { title: l.title || "" });
  finish();
  if (typeof l.__mmlsOnFilter === "function") l.__mmlsOnFilter();
  toast(msg, unfinished);
}
panel.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b || b.disabled || !st) return;
  const act = b.dataset.act;
  if (act === "cancel") cancel();
  else if (act === "apply") apply();
  else if (act === "add" && st.conditions.length < MAX_CONDITIONS) { st.conditions.push(newCondition()); render({ focus: { i: st.conditions.length - 1, part: "field" } }); preview(); }
  else if (act === "clear") { st.conditions = [newCondition()]; st.match = "all"; render({ focus: { i: 0, part: "field" } }); preview(); toast(S.filterClearedSr); }
});
panel.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); cancel(); } });
registerPanel(cancel);
