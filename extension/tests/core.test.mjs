// node tests/core.test.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { opFor3d, opSignature, MAX_ROWS, geometryNoun, legendField, isCodeLike, FEW_VALUES, EXAMPLE_CSV } from "../src/core.js";
import { dataDefToOperationalLayer, operationalLayerToDataDef, COLUMNS_3D_PROP } from "../vendor/atlaslab/doc.js";
import { readCsv, buildLayerData, pickAutoFields, buildLayerDef, columnScale, DATA_STYLES } from "../vendor/atlaslab/csv.js";
import { buildWhere, parseWhere, describeFilter, conditionComplete, filterFields, OPERATORS } from "../vendor/atlaslab/filter.js";
import { S, CARD_TEXT, CARD_TEXT_AREAS, usSpelling } from "../src/strings.js";

let n = 0; const test = (name, fn) => { fn(); n++; console.log("ok -", name); };
const trees = "Tree,Latitude,Longitude,Height,Species\nT1,51.507,-0.11,12,Oak\nT2,51.503,-0.105,20,Plane\nT3,51.512,-0.115,8,Oak\n";
function treeOp(columns3d) {
  const parsed = readCsv(trees, MAX_ROWS);
  const st = buildLayerData("trees.csv", parsed, parsed.latIdx, parsed.lonIdx);
  st.symbolChoices = { shape: "esriSMSCircle", color: [0, 121, 193], size: 12, ramp: "blue" };
  st.style = DATA_STYLES.find((x) => x.id === "categorical_size"); st.fieldChoices = pickAutoFields(st.style, st); st.columns3d = !!columns3d;
  return { def: buildLayerDef(st, "trees1", "Trees"), st };
}
const FIELDS = [{ name: "Height", type: "double", alias: "Height" }, { name: "Species", type: "string", alias: "Species" }, { name: "__OBJECTID", type: "oid" }];

test("3D copies: pie charts become sized circles; the signature ignores visibility", () => {
  const pie = { id: "__data_p", title: "Litter", visibility: true, featureCollection: { layers: [{ layerDefinition: { drawingInfo: { renderer: { type: "pieChart", size: 24,
    attributes: [{ field: "Plastic", color: [10, 20, 30, 255] }], visualVariables: [{ type: "sizeInfo", field: "_pieTotal", minSize: 14, maxSize: 48 }] } } },
    featureSet: { features: [{ attributes: { Plastic: 3 }, geometry: { x: 0, y: 0 } }] } }] } };
  const c = opFor3d(pie), r = c.featureCollection.layers[0].layerDefinition.drawingInfo.renderer;
  assert.equal(r.type, "simple"); assert.equal(r.symbol.size, 12); assert.deepEqual(r.symbol.color.slice(0, 3), [10, 20, 30]);
  assert.equal(r.visualVariables[0].field, "_pieTotal");
  assert.equal(pie.featureCollection.layers[0].layerDefinition.drawingInfo.renderer.type, "pieChart", "original unchanged");
  assert.equal(opSignature(pie), opSignature({ ...pie, visibility: false, opacity: 0.5 }));
  assert.notEqual(opSignature(pie), opSignature(c));
});
test("Show as columns in 3D: the setting is kept on the layer and its columns are sized as in 5.0", () => {
  const { def } = treeOp(true);
  assert.equal(def.columns3d, true);
  const op = JSON.parse(JSON.stringify(dataDefToOperationalLayer(def, true, 1)));
  assert.equal(op[COLUMNS_3D_PROP], true);
  const sc = columnScale(operationalLayerToDataDef(op));
  assert.equal(sc.field, "Height"); assert.equal(sc.fromZero, true); assert.equal(sc.maxValue, 20); assert.ok(sc.maxHeight > 0 && sc.width > 0);
  assert.notEqual(opSignature(op), opSignature({ ...op, [COLUMNS_3D_PROP]: false }), "turning columns on or off makes the 3D copy again");
});
test("a filter changes a spreadsheet layer's 3D signature", () => {
  const op = dataDefToOperationalLayer(treeOp(false).def, true, 1);
  const f = JSON.parse(JSON.stringify(op)); f.featureCollection.layers[0].layerDefinition.definitionExpression = "Height >= 10";
  assert.notEqual(opSignature(op), opSignature(f));
});
test("filters: conditions become 5.0's SQL and read back the same", () => {
  const conds = [{ field: "Height", op: "atLeast", value: "10", value2: "" }, { field: "Species", op: "isOneOf", values: ["Oak", "Plane"] }];
  const sql = buildWhere(conds, "all", FIELDS);
  assert.equal(sql, "(Height >= 10) AND (Species IN ('Oak','Plane'))");
  const back = parseWhere(sql, FIELDS);
  assert.equal(back.base, ""); assert.equal(back.match, "all"); assert.equal(back.conditions.length, 2);
  assert.equal(back.conditions[1].op, "isOneOf"); assert.deepEqual(back.conditions[1].values, ["Oak", "Plane"]);
  assert.equal(buildWhere([{ field: "Height", op: "between", value: "20", value2: "5" }], "all", FIELDS), "Height BETWEEN 5 AND 20");
  assert.equal(buildWhere(conds, "any", FIELDS), "(Height >= 10) OR (Species IN ('Oak','Plane'))");
});
test("filters: typed text can't break out of the SQL", () => {
  const sql = buildWhere([{ field: "Species", op: "contains", value: "O'Brien') OR (1=1" }], "all", FIELDS);
  assert.equal(sql, "Species LIKE '%O''Brien'') OR (1=1%'");
  assert.equal(conditionComplete({ field: "Height); DROP TABLE x;--", op: "is", value: "1" }, FIELDS), false, "unknown field refused");
  assert.equal(conditionComplete({ field: "Height", op: "atLeast", value: "1 OR 1=1" }, FIELDS), false, "a number box takes numbers only");
  assert.equal(buildWhere([{ field: "Height", op: "atLeast", value: "abc" }], "all", FIELDS), "", "unfinished conditions are left out");
});
test("filters: SQL the panel can't read stays on, and new conditions are added to it", () => {
  const p = parseWhere("Height > 2 AND UPPER(Species) = 'OAK'", FIELDS);
  assert.equal(p.conditions.length, 0); assert.ok(p.base);
  assert.equal(buildWhere([{ field: "Height", op: "less", value: "15" }], "all", FIELDS, p.base), "(Height > 2 AND UPPER(Species) = 'OAK') AND (Height < 15)");
});
test("filters: the offered fields leave out the object id and hidden fields; the sentence reads plainly", () => {
  const offered = filterFields([...FIELDS, { name: "_pieTotal", type: "double" }], null, "__OBJECTID").map((f) => f.name);
  assert.deepEqual(offered, ["Height", "Species"]);
  const words = { op: Object.fromEntries(OPERATORS.number.concat(OPERATORS.text).map((op) => [op, S["filterOp_" + op]])), and: S.filterAnd, or: S.filterOr };
  assert.equal(describeFilter([{ field: "Height", op: "atLeast", value: "10" }, { field: "Species", op: "is", value: "Oak" }], "all", FIELDS, words),
    "Height is at least 10 and Species is “Oak”");
});
test("every operator has words, and every message the code uses exists", () => {
  for (const op of OPERATORS.number.concat(OPERATORS.text)) assert.ok(S["filterOp_" + op], "words for " + op);
  const used = new Set();
  for (const f of readdirSync(new URL("../src/", import.meta.url))) {
    const src = readFileSync(new URL("../src/" + f, import.meta.url), "utf8");
    for (const m of src.matchAll(/\bS\.([A-Za-z0-9_]+)/g)) used.add(m[1]);
    for (const m of src.matchAll(/\bt\("([A-Za-z0-9_]+)"/g)) used.add(m[1]);
  }
  const missing = [...used].filter((k) => S[k] == null);
  assert.deepEqual(missing, []);
});
test("limits: more rows than the limit are refused", () => {
  const big = "Name,Latitude,Longitude\n" + Array.from({ length: MAX_ROWS + 1 }, (_, i) => `P${i},51.5,-0.1`).join("\n");
  const r = readCsv(big, MAX_ROWS);
  assert.equal(r.ok, false); assert.equal(r.code, "csvTooMany");
});
test("the extension keeps nothing and sends nothing: no storage or network APIs in its own code", () => {
  for (const f of readdirSync(new URL("../src/", import.meta.url))) {
    const src = readFileSync(new URL("../src/" + f, import.meta.url), "utf8");
    for (const re of [/localStorage/, /sessionStorage/, /indexedDB/, /document\.cookie/, /sendBeacon/, /XMLHttpRequest/, /showSaveFilePicker/, /\beval\(/]) assert.ok(!re.test(src), f + " uses " + re);
    const fetches = [...src.matchAll(/fetch\(([^,)]+)/g)].map((m) => m[1].trim());
    for (const target of fetches) assert.equal(target, 'COUNTRY_LAYER + "/query"', f + ": the only request is to Esri's World Countries layer");
  }
});
test("the manifest: a short description, and only Atlas app addresses", () => {
  const m = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
  assert.ok(m.description.length <= 132, "Chrome allows 132 characters");
  assert.equal(m.permissions, undefined); assert.equal(m.host_permissions, undefined);
  for (const cs of m.content_scripts) for (const u of cs.matches) assert.match(u, /^https:\/\/(www|\*\.maps)\.arcgis\.com\/apps\/instant\/atlas\/\*$/);
});
test("Show only: counts name what they count; the legend's field comes first; codes aren't amounts", () => {
  assert.equal(geometryNoun("polygon", 847), "areas"); assert.equal(geometryNoun("polygon", 1), "area");
  assert.equal(geometryNoun("point", 3), "points"); assert.equal(geometryNoun("polyline", 2), "lines"); assert.equal(geometryNoun(undefined, 2), "places");
  assert.equal(legendField({ type: "uniqueValue", field1: "BIOME_NAME" }), "BIOME_NAME");
  assert.equal(legendField({ type: "classBreaks", field: "POP" }), "POP");
  assert.equal(legendField({ type: "simple", visualVariables: [{ type: "sizeInfo", field: "Height" }] }), "Height");
  assert.equal(legendField({ type: "simple" }), null); assert.equal(legendField(null), null);
  assert.equal(legendField({ toJSON: () => ({ field1: "Species" }) }), "Species", "an SDK renderer object");
  assert.equal(isCodeLike(["1", "2", "14"]), true, "biome numbers");
  assert.equal(isCodeLike([1.5, 2]), false, "amounts"); assert.equal(isCodeLike(Array.from({ length: 21 }, (_, i) => i)), false, "too many to tick");
  assert.equal(isCodeLike([]), false);
  assert.ok(FEW_VALUES >= 14, "14 biome names start as tick boxes");
});
test("Add data 0.6: the example file maps, its words exist, and there is no Swap button", () => {
  const r = readCsv(EXAMPLE_CSV, MAX_ROWS);
  assert.ok(r.ok); assert.equal(r.rows.length, 8); assert.ok(r.latIdx >= 0 && r.lonIdx >= 0);
  const d = buildLayerData("example.csv", r, r.latIdx, r.lonIdx);
  assert.ok(d.ok); assert.equal(d.features.length, 8); assert.equal(d.dropped || 0, 0);
  for (const row of r.rows) { const lat = +row[r.latIdx], lon = +row[r.lonIdx]; assert.ok(lat > 38.88 && lat < 38.9 && lon > -77.06 && lon < -77, "on the National Mall"); }
  assert.ok(d.numeric.length >= 3, "enough number columns for pie charts");
  for (const k of [...Object.values(CARD_TEXT), ...Object.values(CARD_TEXT_AREAS), "dataSummaryOne", "dataSummaryAreasOne", "addedPointsOne", "addedAreasOne", "dataSkippedTop", "needsNote"]) assert.ok(S[k], k);
  for (const k of ["swapLatLon", "swappedLatLon", "swapNoPoints"]) assert.equal(S[k], undefined, k + " is gone");
  assert.match(S.dataSkipped, /right way round/); assert.match(S.csvNoCoords, /right way round/);
  assert.doesNotMatch(S.stylePieHint, /litter surveys/, "pie charts show what makes up each total");
});
test("US spelling: colour becomes color, grey becomes gray", () => {
  assert.equal(usSpelling("Colour each point by its colour; greyed-out, Grey"), "Color each point by its color; grayed-out, Gray");
  assert.equal(usSpelling("Show names on the map"), "Show names on the map");
});
test("reading spreadsheets (CSV 3.8): thousands separators, N/A, notes above the headings", () => {
  const r = readCsv('"Data Source","WDI",\n\nCountry Name,Code,Population\nKenya,KEN,"55,100,586"\nPeru,PER,N/A\nChile,CHL,"19,629,590"\n', MAX_ROWS);
  assert.ok(r.ok); assert.equal(r.skippedTop, 2); assert.deepEqual(r.header, ["Country Name", "Code", "Population"]);
});
console.log(n + " tests passed");
