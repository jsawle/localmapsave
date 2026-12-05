// Look of the extension's own parts (Add data and Filter panels, messages, dialogs, fallback toolbar): close to MapMaker's Calcite
// style and to AtlasLab 5.0's Add data panel, kept inside a shadow root so neither side's styles leak into the other.
// Colours meet WCAG 2.1 AA contrast; every control has a visible keyboard focus ring and is at least 24 px (WCAG 2.2
// target size); selected states still show in Windows high-contrast mode (forced colours).

export const CSS = `
:host { all: initial; }
* { box-sizing: border-box; font-family: "Avenir Next", "Avenir", "Helvetica Neue", Arial, sans-serif; }
[hidden] { display: none !important; }
button { font: inherit; font-size: 14px; color: #151515; background: #fff; border: 1px solid transparent; border-radius: 4px; min-height: 32px;
  padding: 4px 10px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; cursor: pointer; }
button:hover:not(:disabled) { background: #f0f0f0; }
button:focus-visible, input:focus-visible, select:focus-visible, summary:focus-visible, h2:focus-visible { outline: 2px solid #007ac2; outline-offset: 2px; }
button:disabled { color: #6a6a6a; cursor: not-allowed; }
button svg { width: 16px; height: 16px; flex: none; }
.primary { background: #007ac2; color: #fff; border-color: #007ac2; }
.primary:hover:not(:disabled) { background: #00619b; }
.primary:disabled { background: #9fc6e0; border-color: #9fc6e0; color: #fff; }
.secondary { border-color: #007ac2; color: #00619b; }
h2 { font-size: 18px; margin: 0; font-weight: 600; }
h3 { font-size: 14px; margin: 14px 0 6px; font-weight: 600; }
p { font-size: 14px; line-height: 1.45; margin: 0 0 10px; }
.hint { color: #4a4a4a; font-size: 13px; }
.err { color: #9e2a20; }
.err:empty { display: none; }
label { display: flex; flex-direction: column; gap: 4px; font-size: 14px; font-weight: 600; margin: 0 0 10px; }
label.inline { flex-direction: row; align-items: center; font-weight: 400; margin: 0 0 4px; gap: 6px; }
input[type=text], input[type=number], select { font: inherit; font-weight: 400; font-size: 14px; min-height: 34px; padding: 4px 8px; border: 1px solid #8f8f8f; border-radius: 4px; background: #fff; color: #151515; }
input[type=checkbox] { width: 16px; height: 16px; accent-color: #007ac2; }
.actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }

/* messages */
.toast, .alert { position: fixed; transform: translateX(-50%); z-index: 2147483001; max-width: min(560px, 90vw);
  padding: 10px 14px; border-radius: 6px; font-size: 14px; line-height: 1.4; display: none; box-shadow: 0 2px 8px rgba(0,0,0,.25); left: 50%; bottom: 120px; }
.toast { background: #151515; color: #fff; }
.alert { background: #fff; color: #151515; border: 2px solid #b4453a; }
.toast.show, .alert.show { display: block; }
.toast.sticky.show, .alert.sticky.show { display: flex; align-items: flex-start; gap: 12px; }
.toast-x { flex: none; min-height: 24px; padding: 2px 10px; border-radius: 4px; background: #fff; color: #151515; border: 1px solid #fff; font: inherit; cursor: pointer; }
.drop { position: fixed; inset: 0; z-index: 2147483002; background: rgba(0,122,194,.15); border: 4px dashed #007ac2; display: flex;
  align-items: center; justify-content: center; pointer-events: none; }
.drop div { background: #fff; color: #151515; font-size: 18px; padding: 16px 22px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,.25); }

/* dialogs */
dialog { border: none; border-radius: 8px; padding: 20px 22px; width: min(460px, 92vw); color: #151515; box-shadow: 0 8px 28px rgba(0,0,0,.3); }
dialog::backdrop { background: rgba(0,0,0,.35); }
dialog h2 { margin-bottom: 10px; }
table { border-collapse: collapse; width: 100%; font-size: 13px; margin: 6px 0 10px; }
caption { text-align: left; font-weight: 600; font-size: 14px; padding-bottom: 4px; }
th, td { text-align: left; border-bottom: 1px solid #e0e0e0; padding: 5px 4px; }
.credit { font-size: 12px; color: #4a4a4a; text-align: right; margin: 0; }

/* Add data / Change style: a side panel over the map (not modal, so the preview stays in view) */
.panel { position: fixed; z-index: 2147482000; width: min(380px, 92vw); display: flex; flex-direction: column; background: #fff; color: #151515;
  border-radius: 6px; box-shadow: 0 4px 16px rgba(0,0,0,.25); }
.p-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 12px 12px 10px 16px; border-bottom: 1px solid #e0e0e0; }
.p-head h2 { font-size: 16px; }
.kicker { margin: 0 0 2px; font-size: 12px; font-weight: 600; letter-spacing: .02em; color: #4a4a4a; text-transform: none; }
.icon-btn { min-width: 32px; padding: 4px; font-size: 16px; }
.p-body { padding: 12px 16px; overflow: auto; flex: 1 1 auto; }
.p-foot { display: flex; justify-content: flex-end; gap: 8px; padding: 10px 16px; border-top: 1px solid #e0e0e0; }
.summary { font-weight: 600; }
.ll select, .pick-country select { margin-bottom: 2px; }
.pick-country { border-top: 1px solid #e0e0e0; margin-top: 12px; padding-top: 10px; }
.country { background: #f3f7fa; border-radius: 6px; padding: 8px 10px; margin-bottom: 10px; }
.seg { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.seg-l { font-size: 13px; font-weight: 600; margin-right: 4px; }
.seg button { border: 2px solid #ddd; }
.seg button[aria-pressed="true"] { border-color: #007ac2; background: #e5f2fa; }
.style-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.style-card { flex-direction: column; justify-content: flex-start; border: 2px solid #ddd; border-radius: 6px; padding: 5px 3px 4px; min-height: 0; text-align: center; gap: 1px; line-height: 1.2; }
.style-card:hover:not(:disabled) { border-color: #8ab8d8; }
.style-card[aria-pressed="true"] { border-color: #007ac2; background: #e5f2fa; }
.s-ico { font-size: 16px; line-height: 1; }
.s-name { font-size: 12px; font-weight: 600; }
.s-what { font-size: 11px; line-height: 1.25; color: #4a4a4a; }
.style-card:disabled { opacity: 1; color: #6b6b6b; background: #f3f3f3; border-style: dashed; }
.style-card:disabled .s-ico { opacity: .45; }
.style-card:disabled .s-what { color: #5a5a5a; font-style: italic; }
.intro .needs-h { font-weight: 600; margin-bottom: 4px; }
.intro .needs { margin: 0 0 12px; padding-left: 20px; }
.intro .needs li { margin: 3px 0; }
.intro-btns { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
label.sentence { display: flex; flex-direction: row; flex-wrap: wrap; align-items: center; gap: 4px 6px; margin: 6px 0; font-weight: 400; }
label.sentence input[type=text] { flex: 1 1 150px; min-width: 0; }
.summary:empty { display: none; }
.styleDesc { margin: 6px 0 2px; }
.controls h3 { margin-top: 8px; }
.alert .toast-x { border-color: #151515; }
label.sentence select { max-width: 100%; }
.labelRow { margin: 4px 0 2px; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; }
.labelRow label.inline { margin: 0; }
.labelRow label.sentence { margin: 0; }
details.more { margin: 8px 0 0; border-top: 1px solid #ddd; padding-top: 6px; }
details.more > summary { cursor: pointer; font-weight: 600; font-size: 14px; min-height: 26px; padding: 3px 0; }
.styleDesc { margin: 6px 0 10px; }
.fieldRows label { margin-bottom: 8px; }
.pie-cols { border: 1px solid #ddd; border-radius: 6px; padding: 4px 10px 6px; margin: 0 0 6px; display: grid; grid-template-columns: 1fr 1fr; gap: 0 10px; }
.pie-cols legend, .pie-cols .hint { grid-column: 1 / -1; }
.pie-cols label.inline { margin: 2px 0; }
.pie-cols legend { font-size: 14px; font-weight: 600; padding: 0 4px; }
.sym-row { display: flex; align-items: center; gap: 10px; margin: 0 0 10px; flex-wrap: wrap; }
.sym-label { width: 64px; font-size: 14px; font-weight: 600; flex-direction: row; margin: 0; }
.row { display: flex; flex-wrap: wrap; gap: 6px; }
.shape-btn { width: 36px; height: 32px; min-height: 0; border: 2px solid #ddd; border-radius: 6px; font-size: 15px; color: #444; padding: 0; }
.shape-btn[aria-pressed="true"] { border-color: #007ac2; background: #e5f2fa; }
.swatch { width: 30px; height: 30px; min-height: 0; border-radius: 50%; border: 2px solid #fff; box-shadow: 0 0 0 1px #8f8f8f; padding: 0; }
.swatch[aria-pressed="true"] { box-shadow: 0 0 0 3px #151515; }
.ramp-btn { width: 52px; height: 26px; min-height: 0; border-radius: 4px; border: 2px solid #fff; box-shadow: 0 0 0 1px #8f8f8f; padding: 0; }
.ramp-btn[aria-pressed="true"] { box-shadow: 0 0 0 3px #151515; }
.sizeRow input[type=range] { flex: 1; accent-color: #007ac2; }
.sizeVal { font-size: 13px; color: #4a4a4a; min-width: 42px; }
.cfg { background: #f5f5f5; border-radius: 6px; padding: 8px 10px; font-size: 13px; color: #303030; }

/* Filter (AtlasLab 5.0's plain Filter panel) */
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.fp-said { background: #f3f7fa; border-radius: 6px; padding: 8px 10px; font-size: 14px; margin: 0 0 12px; }
.fp-said .n { display: block; color: #303030; font-size: 13px; margin-top: 2px; }
.fp-base { background: #fff8e5; border-radius: 6px; padding: 8px 10px; font-size: 13px; }
.fp-cond { border: 1px solid #ccc; border-radius: 6px; padding: 6px 10px 4px; margin: 0 0 10px; }
.fp-cond legend { font-size: 13px; font-weight: 600; padding: 0 4px; color: #303030; }
.fp-intro { font-size: 14px; margin: 0 0 10px; }
.fp-said strong { display: block; font-weight: 600; }
.fp-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.fp-lead { margin: 2px 0 6px; font-size: 15px; font-weight: 600; }
.fp-cond select, .fp-cond input[type=text], .fp-cond input[type=number] { margin-bottom: 8px; max-width: 100%; }
/* 2.3: a fieldset is as wide as its widest select (a long field name or value), which pushed the rule wider than the panel;
   now the rule keeps to the panel's width, the field list fills it, and a word value gets its own full-width line */
.fp-cond, .fp-vals { min-width: 0; }
.fp-cond select[data-part=field], .fp-cond input[type=text] { display: block; width: 100%; box-sizing: border-box; }
.fp-body, .p-body { overflow-x: hidden; }
.fp-rm { border-color: #8f8f8f; }
.fp-between { display: flex; align-items: flex-end; gap: 8px; }
.fp-between label { flex: 1; }
.fp-between span { padding-bottom: 18px; font-size: 14px; }
.fp-vals { border: 1px solid #ccc; border-radius: 6px; margin: 0 0 6px; padding: 4px 8px 6px; }
.fp-vals legend { font-size: 14px; font-weight: 600; padding: 0 4px; }
.fp-vals .list { max-height: 168px; overflow: auto; }
.fp-vals label.inline { min-height: 26px; }
.fp-note { font-size: 13px; color: #4a4a4a; margin: 0 0 8px; }
details.fp-chart { margin: 0 0 8px; }
details.fp-chart summary { font-size: 14px; cursor: pointer; min-height: 26px; padding: 2px 0; }
.fp-chart svg { display: block; width: 100%; height: 84px; margin: 4px 0; }
.fp-chart .cap { font-size: 12px; color: #4a4a4a; margin: 0; }
.fp-match { display: block; font-size: 14px; margin: 0 0 10px; }
.fp-match select { width: 100%; margin-top: 4px; }
.p-foot .spacer { flex: 1; }
.foot-about { font-size: 13px; color: #00619b; text-decoration: underline; padding: 4px; margin-right: auto; }
@media (forced-colors: active) {
  .swatch[aria-pressed="true"], .ramp-btn[aria-pressed="true"], .style-card[aria-pressed="true"], .shape-btn[aria-pressed="true"], .seg button[aria-pressed="true"] { outline: 3px solid Highlight; outline-offset: 2px; }
  .fp-chart rect.kept { fill: Highlight; } .fp-chart rect.out { fill: GrayText; }
}

/* fallback toolbar (only when MapMaker's own toolbar can't be found) */
.bar { position: fixed; z-index: 2147483000; display: flex; align-items: center; gap: 2px; background: #fff; border: 1px solid #c4c4c4;
  border-radius: 6px; box-shadow: 0 2px 8px rgba(0,0,0,.18); padding: 3px; }
.ver { font-size: 11px; color: #595959; padding: 0 6px 0 4px; }
`;

const svg = (d) => `<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="currentColor">${d}</svg>`;
export const ICONS = {
  open: svg('<path d="M1 3.5A1.5 1.5 0 0 1 2.5 2h3.6l1.5 1.5h5.9A1.5 1.5 0 0 1 15 5v7.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 1 12.5zm1.5-.5a.5.5 0 0 0-.5.5V6h12V5a.5.5 0 0 0-.5-.5H7.2L5.7 3zM2 7v5.5a.5.5 0 0 0 .5.5h11a.5.5 0 0 0 .5-.5V7z"/>'),
  save: svg('<path d="M2 2.5A1.5 1.5 0 0 1 3.5 1h7.8L15 4.7v8.8a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 2 13.5zM3.5 2a.5.5 0 0 0-.5.5v11a.5.5 0 0 0 .5.5H4V9.5A1.5 1.5 0 0 1 5.5 8h5A1.5 1.5 0 0 1 12 9.5V14h1.5a.5.5 0 0 0 .5-.5V5.1L10.9 2H10v3.5A1.5 1.5 0 0 1 8.5 7h-3A1.5 1.5 0 0 1 4 5.5V2zm1.5 0v3.5a.5.5 0 0 0 .5.5h3a.5.5 0 0 0 .5-.5V2zM11 14V9.5a.5.5 0 0 0-.5-.5h-5a.5.5 0 0 0-.5.5V14z"/>'),
  add: svg('<path d="M7.5 1h1v6.5H15v1H8.5V15h-1V8.5H1v-1h6.5z"/>'),
  info: svg('<path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm0 1a6 6 0 1 1 0 12A6 6 0 0 1 8 2zm-.6 4.5h1.2V12H7.4zM8 3.8a.85.85 0 1 1 0 1.7.85.85 0 0 1 0-1.7z"/>')
};
