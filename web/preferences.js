let prefs = {
    stroke: "#672320",
    weight: 10,
    dash: "Solid",
    cap: "Arrow",
    end: "round",
    animated: false,
    vocabulary: "",
  },
  locationPath = "",
  sheets = {},
  previousTerms = [],
  asideDialog;
async function readPrefs() {
  let d = await api("preferences");
  Object.assign(prefs, d.settings);
  locationPath = d.location;
}
function uniqueTerms(s) {
  let seen = new Set();
  return s
    .split(/[,\n]+/)
    .map((x) => x.trim())
    .filter((x) => {
      let k = x.toLowerCase();
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}
function selectBox(id, items, value, action = "") {
  return (
    '<select id="' +
    id +
    '" onchange="' +
    action +
    '">' +
    items
      .map(
        (x) =>
          "<option " +
          (x === value ? "selected" : "") +
          ">" +
          esc(x) +
          "</option>",
      )
      .join("") +
    "</select>"
  );
}
function globalSettings() {
  previousTerms = [];
  let dialog = $("modal");
  if (dialog.open) {
    asideDialog = document.createDocumentFragment();
    asideDialog.append(...dialog.childNodes);
  }
  show(
    "Settings",
    `<h4>Scientific vocabulary · <span id=count></span></h4>
<textarea id=vocab rows=6 placeholder="One term per line or comma separated" oninput="countTerms()">${esc(prefs.vocabulary)}</textarea>
<div class=row>${btn("Import vocabulary file", "$('vfile').click()", "active", "upload")}${btn("Undo import", "undoTerms()")}</div>
<input hidden type=file id=vfile accept=".txt,.md,.csv,.docx,.xlsx" onchange="readTerms(this.files[0]);this.value=''"><small>CSV, TXT, MD, DOCX or XLSX · local hints for new transcriptions</small><div id=termPreview></div>
<h4>AI narration</h4>${btn("DeepSeek settings", "closePrefs();narrationSettings()")}<h4>New object defaults</h4><div class=row>Stroke <input type=color id=ink value="${prefs.stroke}"><input id=weight type=number min=1 max=200 step=1 value="${prefs.weight}"> px
${selectBox("pattern", ["Solid", "Dashed", "Dotted"], prefs.dash)}</div>
<label>Connector ${selectBox("arrow", ["Line", "Arrow", "Inhibit"], prefs.cap)}</label>
<label>Stroke ends ${selectBox("ends", ["round", "butt", "square"], prefs.end)}</label>
<label>Animate new objects<input type=checkbox role=switch id=animate ${prefs.animated ? "checked" : ""}></label>
<label>Official catalog URL<input id=globalCatalog value="${esc(localStorage.catalog || "")}"></label>
<div class=row>${btn("Asset Library", "savePrefs(true)")}${btn("Cancel", "closePrefs()")}${btn("Save defaults", "savePrefs()", "primary")}</div>`,
  );
  dialog.querySelector("header button").onclick = closePrefs;
  dialog.oncancel = (e) => {
    e.preventDefault();
    closePrefs();
  };
  countTerms();
}
function closePrefs() {
  let d = $("modal");
  d.oncancel = null;
  if (asideDialog) {
    d.replaceChildren(asideDialog);
    asideDialog = null;
  } else d.close();
}
function countTerms() {
  $("count").textContent = uniqueTerms($("vocab").value).length + " terms";
}
async function savePrefs(open = false) {
  let d = {
    vocabulary: uniqueTerms($("vocab").value).join("\n"),
    stroke: $("ink").value,
    weight: clamp(+$("weight").value, 1, 200),
    dash: $("pattern").value,
    cap: $("arrow").value,
    end: $("ends").value,
    animated: $("animate").checked,
  };
  await api("preferences", d);
  prefs = d;
  localStorage.catalog = $("globalCatalog").value.trim().replace(/\/$/, "");
  closePrefs();
  if (open) library(null, false, true);
}
async function readTerms(f) {
  if (!f) return;
  sheets = await api(
    "vocabulary?ext=" + encodeURIComponent(f.name.split(".").pop()),
    f,
  );
  let names = Object.keys(sheets);
  if (!names.length) return toast("No entries found");
  $("termPreview").innerHTML =
    "<label>Sheet or section" +
    selectBox("sheet", names, names[0], "columns()") +
    '</label><div id=columns></div><label>Skip header<input type=checkbox id=skip onchange="previewTerms()"></label><textarea id=detected rows=4></textarea><div class=row>' +
    btn("Append", "acceptTerms(true)") +
    btn("Replace", "acceptTerms(false)") +
    btn("Cancel import", "$('termPreview').replaceChildren()") +
    "</div>";
  columns();
}
function columns() {
  let rows = sheets[$("sheet").value],
    n = rows.reduce((a, b) => Math.max(a, b.length), 0);
  $("columns").innerHTML = Array.from(
    { length: n },
    (_, i) =>
      '<label><input type=checkbox checked onchange="previewTerms()"> Column ' +
      (i + 1) +
      " · " +
      esc(rows[0]?.[i]?.slice(0, 40)) +
      "</label>",
  ).join("");
  previewTerms();
}
function previewTerms() {
  let cols = [...$("columns").querySelectorAll("input")];
  $("detected").value = uniqueTerms(
    sheets[$("sheet").value]
      .slice(+$("skip").checked)
      .flatMap((row) => row.filter((x, i) => cols[i]?.checked))
      .join("\n"),
  ).join("\n");
}
function acceptTerms(append) {
  let v = $("vocab"),
    s = $("detected").value;
  if (!s.trim()) return toast("Choose a column with terms");
  previousTerms.push(v.value);
  v.value = uniqueTerms((append ? v.value + "\n" : "") + s).join("\n");
  countTerms();
  $("termPreview").replaceChildren();
}
function undoTerms() {
  if (previousTerms.length) $("vocab").value = previousTerms.pop();
  countTerms();
}
