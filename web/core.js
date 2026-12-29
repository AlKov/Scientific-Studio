document.addEventListener(
  "close",
  () => {
    if ($("notice")) document.body.append($("notice"));
  },
  true,
);
const $ = (id) => document.getElementById(id),
  uid = () => crypto.randomUUID(),
  clone = structuredClone,
  esc = (v) =>
    String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;")
      .replaceAll(">", "&gt;"),
  clamp = (n, a, b) => Math.max(a, Math.min(n, b)),
  round = (n) => +n.toFixed(3);
const icon = (n) => '<img alt="" src="/icon/' + n + '">',
  btn = (name, action, cls = "", ic = "") =>
    '<button class="' +
    cls +
    '" onclick="' +
    esc(action) +
    '">' +
    (ic ? icon(ic) : "") +
    name +
    "</button>",
  ib = (ic, title, action, on = false) =>
    '<button title="' +
    esc(title) +
    '" aria-label="' +
    esc(title) +
    '" class="' +
    (on ? "active" : "") +
    '" onclick="' +
    esc(action) +
    '">' +
    icon(ic) +
    "</button>";
const seg = (opts, val, fn) =>
  '<div class="seg" role="radiogroup">' +
  opts
    .map(
      (x) =>
        '<button role="radio" aria-checked="' +
        (val === x) +
        '" class="' +
        (val === x ? "active" : "") +
        '" onclick="' +
        esc(fn + "(" + JSON.stringify(x) + ")") +
        '">' +
        esc(x) +
        "</button>",
    )
    .join("") +
  "</div>";
const logo = '<b class="logo">' + icon("orbit") + "Scientific Studio</b>";
let P,
  media,
  sourceFile,
  assets = [],
  images = {},
  idx = 0,
  t = 0,
  sel = [],
  phrase = [],
  past = [],
  future = [],
  dirty = false,
  saving = Promise.resolve(),
  revision = 0,
  timer,
  toastTimer,
  zoom = 1,
  tlZoom = 90,
  tool = "Select",
  buffer,
  audioCtx;
const place = () => P.seq[idx],
  scene = (p = place()) => P.defs[p.ref],
  objects = () => scene().objects,
  obj = () => objects().find((o) => o.id === sel[0]),
  start = (i) => P.seq.slice(0, i).reduce((s, p) => s + p.d, 0),
  total = () => start(P.seq.length),
  video = () => P.mode === "Video";
function toast(s) {
  let notice = $("notice");
  ($("modal").open ? $("modal") : document.body).append(notice);
  notice.textContent = s;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (notice.textContent = ""), 5500);
}
window.onunhandledrejection = (e) => toast(e.reason.message || e.reason);
function show(title, body) {
  document.body.append($("notice"));
  $("modal").oncancel = null;
  $("modal").innerHTML =
    "<header><h2>" +
    esc(title) +
    "</h2>" +
    ib("x", "Close", "$('modal').close()") +
    "</header>" +
    body;
  $("modal").showModal();
}
async function api(path, d, binary = false, signal) {
  let raw = d instanceof Blob,
    r = await fetch(
      "/" + path,
      d === undefined
        ? {}
        : {
            method: "POST",
            headers: {
              "X-Studio": "1",
              ...(raw ? {} : { "Content-Type": "application/json" }),
            },
            body: raw ? d : JSON.stringify(d),
            signal,
          },
    );
  if (!r.ok) throw Error((await r.text()).slice(0, 300));
  return binary ? r.blob() : r.json();
}
function dataURL(file) {
  return new Promise((ok, no) => {
    let r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = no;
    r.readAsDataURL(file);
  });
}
function download(blob, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const presets = {
  "16:9": [1920, 1080],
  "9:16": [1080, 1920],
  "1:1": [1080, 1080],
  "4:5": [1080, 1350],
  A5: [592, 840],
  A4: [840, 1188],
  A3: [1188, 1680],
  Custom: [1920, 1080],
};
function canvasForm(k, w, h) {
  return (
    '<label>Canvas format<select id="preset" onchange="sizeFields()">' +
    Object.keys(presets)
      .map(
        (n) =>
          '<option value="' +
          n +
          '" ' +
          (k === n ? "selected" : "") +
          ">" +
          ({
            "16:9": "YouTube landscape · Full HD",
            "9:16": "Portrait / Shorts",
            "1:1": "Square",
            "4:5": "Portrait",
          }[n] || "") +
          " " +
          n +
          (n === "Custom"
            ? ""
            : " · " +
              presets[n]
                .map((x) => (n.startsWith("A") ? x / 4 : x))
                .join(" × ") +
              (n.startsWith("A") ? " mm" : " px")) +
          "</option>",
      )
      .join("") +
    '</select></label><div class="row"><i id="ratio"></i><span id="sizes"></span>' +
    btn("Swap orientation", "swap()") +
    '</div><div id="custom"><input id="cw" type="number" value="' +
    w +
    '"> × <input id="ch" type="number" value="' +
    h +
    '"> px</div>'
  );
}
function sizeFields(reset = true) {
  let k = $("preset").value;
  if (reset) [$("cw").value, $("ch").value] = presets[k];
  $("custom").hidden = k !== "Custom";
  let a = [$("cw").value, $("ch").value];
  $("ratio").style.cssText =
    "border:2px solid teal;width:" +
    Math.min(46, (38 * a[0]) / a[1]) +
    "px;aspect-ratio:" +
    a[0] +
    "/" +
    a[1];
  $("sizes").textContent = k.startsWith("A")
    ? a.map((x) => x / 4).join(" × ") + " mm"
    : a.join(" × ") + " px";
}
function swap() {
  [$("cw").value, $("ch").value] = [$("ch").value, $("cw").value];
  sizeFields(false);
}
function dims() {
  let w = +$("cw").value,
    h = +$("ch").value;
  if (![w, h].every((n) => n >= 100 && n <= 6000))
    throw Error("Use 100–6000 px");
  return { w, h, preset: $("preset").value };
}
async function home() {
  document.body.append($("notice"));
  cancelReviewRequest();
  if (P && dirty) await save();
  P = null;
  stop();
  observer?.disconnect();
  stage?.destroy();
  $("modal").close();
  await readPrefs();
  let [recent, bundle] = await Promise.all([
    api("projects"),
    api("bundle-status"),
  ]);
  $("app").innerHTML =
    `<div class="welcome"><header>${logo}${btn("Settings", "globalSettings()", "", "settings")}${btn("Asset Library", "library(null,false,true)", "", "images")}<div class="grow"></div>${bundle.available ? '<a href="/download-source" download>Download source ZIP</a>' : ""}${btn("Open backup", "$('restore').click()", "", "folder-open")}<input type=file hidden id=restore onchange="restore(this.files[0])"></header>
<section class="intro"><div class="eyebrow">NEW PROJECT</div><h1>Start with your story</h1><p>Turn narration or written material into a video or illustrated pages.</p>
<div class="upload" ondragover="event.preventDefault()" ondrop="event.preventDefault();importFile(event.dataTransfer.files[0])">
${btn("Upload source", "$('file').click()", "primary", "plus")}<input hidden type=file id=file accept=".txt,.rtf,.docx,.wav,.mp3,.m4a" onchange="importFile(this.files[0]);this.value=''"><p>Drop a file here or choose from your computer</p><small>MP3 · WAV · M4A &nbsp; / &nbsp; TXT · RTF · DOCX</small></div>
${btn("Paste text", "pasteText()", "wide", "clipboard-paste")}
<h3>Recent projects</h3>${recent.map(([id, name]) => '<div class="recent">' + btn(esc(name), "openDoc('" + id + "')", "", "file-text") + ib("history", "Recover previous save as a copy", "openDoc('" + id + "',true)") + "</div>").join("") || "<small>Saved projects will appear here.</small>"}</section></div>`;
  assets = await api("assets");
}
function pasteText() {
  show(
    "Paste text",
    '<textarea id="script" placeholder="Write or paste your narrative…" rows="9"></textarea>' +
      btn("Continue", "setup({text:$('script').value},'Untitled')", "primary"),
  );
  $("script").focus();
}
async function importFile(f) {
  if (!f) return;
  toast("Reading source…");
  let d = await api(
    "import?ext=" + encodeURIComponent(f.name.split(".").pop()),
    f,
  );
  if (d.wav) d.original = await dataURL(f);
  toast("");
  setup(d, f.name.replace(/\.[^.]+$/, ""));
}
let mode;
function setup(d, name) {
  if (!d.wav && !d.text?.trim()) return toast("Enter a narrative first");
  sourceFile = d;
  mode = d.wav ? "Video" : "Illustrated pages";
  show(
    "New project",
    `<label>Project name<input id="title" value="${esc(name)}"></label><div id="mode"></div><div id="format"></div><label>Language · ISO code<input id="lang" placeholder="Auto-detect, en, uk…"></label>
${d.wav ? '<label>Topic<input id="topic"></label><label>Extra terms · global vocabulary included<input id="terms"></label><p>Speech recognition runs locally with Faster-Whisper.</p>' : '<label id="rate">Estimated words per minute<input id="wpm" type=number value=130 min=20 max=500></label>'}
${d.wav ? "<label>Segmentation" + selectBox("segment", ["Narrative sections", "Sentence", "Manual"], "Narrative sections") + "</label>" : ""}${btn("Settings", "globalSettings()")}<button class="primary" id="create" onclick="createDoc()">Create project</button><p id="status"></p>`,
  );
  choose(mode);
}
function choose(v) {
  mode = v;
  $("mode").innerHTML = seg(["Video", "Illustrated pages"], v, "choose");
  let k = v === "Video" ? "16:9" : "A4";
  $("format").innerHTML = canvasForm(k, ...presets[k]);
  sizeFields();
  if ($("rate")) $("rate").hidden = v !== "Video";
}
function estimate(text, wpm) {
  let t = 0;
  return Array.from(text.matchAll(/\S+\s*/gu), (m) => {
    let a = t,
      s = m[0].trim();
    t += 60 / wpm + (/[.!?]$/.test(s) ? 0.35 : /[,;:]$/.test(s) ? 0.16 : 0);
    return {
      id: uid(),
      text: s,
      a,
      b: t,
      br: (m[0].match(/\n/g) || []).length,
    };
  });
}
function blank(d = 5) {
  return { id: uid(), ref: uid(), d, words: [], parts: [{ d, src: null }] };
}
function def() {
  return { bg: "#ffffff", objects: [], name: "" };
}
async function createDoc() {
  let d = sourceFile,
    lang = $("lang").value.trim(),
    wpm = clamp(+($("wpm")?.value || 130), 20, 500),
    config = {
      lang,
      topic: $("topic")?.value || "",
      terms: uniqueTerms(
        [
          $("terms")?.value,
          prefs.vocabulary,
          ...assets
            .filter((a) => !a.collection)
            .flatMap((a) => [a.title, a.aliases]),
        ].join(","),
      )
        .join(", ")
        .slice(0, 900),
    },
    size = dims();
  $("create").disabled = true;
  $("status").textContent = d.wav ? "Transcribing locally…" : "Preparing…";
  try {
    let raw = d.wav
      ? await api("asr", { wav: d.wav, ...config })
      : { words: estimate(d.text, wpm), language: lang };
    let p = blank(d.duration || raw.words.at(-1).b);
    if (d.wav) p.parts[0].src = 0;
    p.words = raw.words.map((w) => ({
      ...w,
      a: Math.min(w.a, p.d),
      b: Math.min(w.b, p.d),
      ids: [w.id],
    }));
    let seq = sections(
      p,
      d.wav && mode === "Video" ? $("segment").value : "Manual",
    );
    await loadDoc({
      schema: 1,
      id: uid(),
      mode,
      ...size,
      name: $("title").value || "Untitled",
      seq,
      defs: Object.fromEntries(seq.map((q) => [q.ref, def()])),
      autosave: 10,
      wpm,
      config,
      media: { ...d, raw },
      ...(mode === "Video" ? { review: seedReview(seq) } : {}),
    });
    changed();
    await save();
    if (P.review?.pending) {
      const provider = await api("narration/settings").catch(() => null);
      if (provider?.enabled && provider.configured) await analyzeReview();
    }
  } catch (e) {
    if ($("status")) $("status").textContent = e.message;
    else toast(e.message);
    if ($("create")) $("create").disabled = false;
  }
}
async function openDoc(id, previous = false) {
  let d = await api("project/" + id + (previous ? "?previous" : ""));
  if (previous) {
    d.id = uid();
    d.name += " recovered";
  }
  await loadDoc(d);
  if (previous) {
    changed();
    await save();
  }
}
async function loadDoc(d) {
  if (d.media?.wav && !/^data:audio\/wav;base64,/.test(d.media.wav))
    throw Error("Invalid media reference");
  if (
    d.schema !== 1 ||
    !d.seq?.length ||
    !d.seq.every((p) => d.defs[p.ref] && p.d > 0) ||
    ![d.w, d.h].every((n) => Number.isFinite(n) && n >= 100 && n <= 6000)
  )
    throw Error("Unsupported project");
  await warm(d);
  audioCtx ??= new AudioContext();
  buffer = d.media.wav
    ? await audioCtx.decodeAudioData(
        await (await fetch(d.media.wav)).arrayBuffer(),
      )
    : null;
  media = d.media;
  delete d.media;
  P = d;
  sceneSet = [];
  for (let q of P.seq)
    walk(scene(q).objects, (o) => {
      o.animated ??= false;
      o.style ??= pathObject(o) ? "Draw along path" : "Fade in";
      o.duration ??= pathObject(o) ? 0.6 : 0.35;
      o.a ??= 0;
      o.b ??= null;
    });
  clip = [];
  idx = t = 0;
  past = [];
  future = [];
  sel = [];
  phrase = [];
  zoom = 1;
  dirty = false;
  tool = "Select";
  $("modal").close();
  if (P.review?.pending) openReview();
  else editor();
}
function snap() {
  return { P: clone(P), idx, t, sel: [...sel] };
}
function checkpoint() {
  past.push(snap());
  if (past.length > 60) past.shift();
  future = [];
}
function edit(fn) {
  stop();
  checkpoint();
  let before = P.seq.map((p) => p.id).join();
  fn();
  if (before !== P.seq.map((p) => p.id).join()) sceneSet = [];
  changed();
  refresh();
}
function historyMove(from, to) {
  if (!from.length) return;
  stop();
  to.push(snap());
  ({ P, idx, t, sel } = from.pop());
  sceneSet = [];
  phrase = [];
  changed();
  refresh();
}
function changed() {
  anchor = phrase.length ? place().words.indexOf(phrase[0]) : null;
  dirty = true;
  revision++;
  clearTimeout(timer);
  if (P.autosave)
    timer = setTimeout(() => {
      if (dirty) save();
    }, P.autosave * 1000);
  if ($("state")) $("state").textContent = "Unsaved";
}
function save() {
  let rev = revision,
    d = { ...clone(P), media };
  clearTimeout(timer);
  saving = saving
    .catch(() => {})
    .then(() => api("project/" + d.id, d))
    .then(() => {
      if (rev === revision && P?.id === d.id) {
        dirty = false;
        if ($("state")) $("state").textContent = "Saved";
      }
    });
  saving = saving.catch((e) => {
    if ($("state")) $("state").textContent = "Save failed";
    throw e;
  });
  return saving;
}
function saveAs() {
  let name = prompt("Save copy as", P.name + " copy");
  if (!name) return;
  P.name = name;
  P.id = uid();
  past = [];
  future = [];
  changed();
  refresh();
  save();
}
window.onbeforeunload = (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
};
