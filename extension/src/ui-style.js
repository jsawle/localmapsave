// Look of the toolbar and dialogs: close to MapMaker's own Calcite style, kept inside a shadow root so neither side's
// styles leak into the other. Colours meet WCAG 2.1 AA contrast; every control shows a visible keyboard focus ring.

export const CSS = `
:host { all: initial; }
* { box-sizing: border-box; font-family: "Avenir Next", "Avenir", "Helvetica Neue", Arial, sans-serif; }
.bar { position: fixed; transform: translateX(-50%); z-index: 2147483000; display: flex; align-items: center; gap: 2px;
  background: #fff; border: 1px solid #c4c4c4; border-radius: 6px; box-shadow: 0 2px 8px rgba(0,0,0,.18); padding: 3px; }
button { font-size: 14px; color: #151515; background: #fff; border: 1px solid transparent; border-radius: 4px; min-height: 32px;
  padding: 4px 10px; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
button:hover:not(:disabled) { background: #f0f0f0; }
button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid #007ac2; outline-offset: 2px; }
button:disabled { color: #6a6a6a; cursor: not-allowed; }
button svg { width: 16px; height: 16px; flex: none; }
.bar > button + button { border-left-color: #e6e6e6; border-radius: 0 4px 4px 0; }
.ver { font-size: 11px; color: #595959; padding: 0 6px 0 4px; }
.menuwrap { position: relative; }
.menu { position: absolute; right: 0; top: 36px; background: #fff; border: 1px solid #c4c4c4; border-radius: 6px; box-shadow: 0 2px 8px rgba(0,0,0,.18);
  padding: 4px; display: flex; flex-direction: column; min-width: 200px; }
.menu[hidden] { display: none; }
.menu button { justify-content: flex-start; width: 100%; }
.toast, .alert { position: fixed; left: 50%; bottom: 72px; transform: translateX(-50%); z-index: 2147483001; max-width: min(560px, 90vw);
  padding: 10px 14px; border-radius: 6px; font-size: 14px; line-height: 1.4; display: none; box-shadow: 0 2px 8px rgba(0,0,0,.25); }
.toast { background: #151515; color: #fff; }
.alert { background: #fff; color: #151515; border: 2px solid #b4453a; }
.toast.show, .alert.show { display: block; }
.drop { position: fixed; inset: 0; z-index: 2147483002; background: rgba(0,122,194,.15); border: 4px dashed #007ac2; display: flex;
  align-items: center; justify-content: center; pointer-events: none; }
.drop[hidden] { display: none; }
.drop div { background: #fff; color: #151515; font-size: 18px; padding: 16px 22px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,.25); }
dialog { border: none; border-radius: 8px; padding: 20px 22px; width: min(460px, 92vw); color: #151515; box-shadow: 0 8px 28px rgba(0,0,0,.3); }
dialog::backdrop { background: rgba(0,0,0,.35); }
h2 { font-size: 18px; margin: 0 0 10px; font-weight: 600; }
p { font-size: 14px; line-height: 1.45; margin: 0 0 10px; }
.hint { color: #4a4a4a; font-size: 13px; margin-top: -4px; }
.err { color: #9e2a20; }
.err:empty, .csvDropped:empty { display: none; }
label { display: flex; flex-direction: column; gap: 4px; font-size: 14px; font-weight: 600; margin: 0 0 10px; }
label[hidden], .ll[hidden], .controls[hidden] { display: none; }
input[type=text], select { font: inherit; font-weight: 400; font-size: 14px; min-height: 34px; padding: 4px 8px; border: 1px solid #8f8f8f; border-radius: 4px; background: #fff; color: #151515; }
.actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }
.primary { background: #007ac2; color: #fff; border-color: #007ac2; }
.primary:hover:not(:disabled) { background: #00619b; }
.primary:disabled { background: #9fc6e0; border-color: #9fc6e0; color: #fff; }
.secondary { border-color: #007ac2; color: #00619b; }
table { border-collapse: collapse; width: 100%; font-size: 13px; margin: 6px 0 10px; }
caption { text-align: left; font-weight: 600; font-size: 14px; padding-bottom: 4px; }
th, td { text-align: left; border-bottom: 1px solid #e0e0e0; padding: 5px 4px; }
.credit { font-size: 12px; color: #4a4a4a; text-align: right; margin: 0; }
@media (max-width: 560px) { .bar button span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); } .bar [data-act="saveAs"] span { position: static; width: auto; height: auto; clip: auto; } }
`;

const svg = (d) => `<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="currentColor">${d}</svg>`;
export const ICONS = {
  open: svg('<path d="M1 3.5A1.5 1.5 0 0 1 2.5 2h3.6l1.5 1.5h5.9A1.5 1.5 0 0 1 15 5v7.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 1 12.5zm1.5-.5a.5.5 0 0 0-.5.5V6h12V5a.5.5 0 0 0-.5-.5H7.2L5.7 3zM2 7v5.5a.5.5 0 0 0 .5.5h11a.5.5 0 0 0 .5-.5V7z"/>'),
  save: svg('<path d="M2 2.5A1.5 1.5 0 0 1 3.5 1h7.8L15 4.7v8.8a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 2 13.5zM3.5 2a.5.5 0 0 0-.5.5v11a.5.5 0 0 0 .5.5H4V9.5A1.5 1.5 0 0 1 5.5 8h5A1.5 1.5 0 0 1 12 9.5V14h1.5a.5.5 0 0 0 .5-.5V5.1L10.9 2H10v3.5A1.5 1.5 0 0 1 8.5 7h-3A1.5 1.5 0 0 1 4 5.5V2zm1.5 0v3.5a.5.5 0 0 0 .5.5h3a.5.5 0 0 0 .5-.5V2zM11 14V9.5a.5.5 0 0 0-.5-.5h-5a.5.5 0 0 0-.5.5V14z"/>'),
  add: svg('<path d="M7.5 1h1v6.5H15v1H8.5V15h-1V8.5H1v-1h6.5z"/>'),
  more: svg('<circle cx="3" cy="8" r="1.4"/><circle cx="8" cy="8" r="1.4"/><circle cx="13" cy="8" r="1.4"/>')
};
