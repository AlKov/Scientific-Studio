let official = [],
  filter = "All",
  targetObj,
  withLabel;
function refs(d) {
  let ids = new Set();
  for (let s of Object.values(d.defs))
    walk(s.objects, (o) => {
      if (o.asset) ids.add(o.asset);
    });
  return ids;
}
async function warm(d) {
  for (let id of refs(d)) {
    if (images[id]) continue;
    let a = assets.find((x) => x.id === id);
    if (!a) throw Error("Missing image. Restore a complete backup.");
    let img = new Image();
    img.src = a.data;
    await img.decode();
    images[id] = img;
  }
}
function backup() {
  let ids = refs(P);
  download(
    new Blob([
      JSON.stringify({
        manifest: [...ids],
        document: { ...P, media },
        assets: assets.filter((a) => ids.has(a.id)),
      }),
    ]),
    P.name + ".studio",
  );
}
async function restore(f) {
  let d = JSON.parse(await f.text());
  for (let a of d.assets) await api("assets", a);
  assets = await api("assets");
  d.document.id = uid();
  await loadDoc(d.document);
  changed();
  await save();
}
function represent(v) {
  let o = obj();
  if (v === "Text")
    return edit(() => {
      o.type = "Text";
      o.label = false;
    });
  if (o.asset)
    return edit(() => {
      o.type = "Image";
      o.label = v === "Image + label";
    });
  library(o, v === "Image + label");
}
async function library(o = null, label = false, manage = false) {
  managing = manage;
  $("quick")?.remove();
  targetObj = o;
  withLabel = label;
  filter = "All";
  official = [];
  show(
    manage ? "Asset Library" : "Choose illustration",
    `<div class="row"><input type=search id="query" placeholder="Search names or aliases" value="${esc(o?.text)}" oninput="results()"><input id="category" placeholder="Category" oninput="results()"></div><label>Search scope ${selectBox("searchScope", [...new Set(["Global search", "All collections", P?.collection, ...assets.map((a) => a.collection)].filter(Boolean))], manage ? "All collections" : P?.collection || "Global search", "results()")}</label><div id="sources"></div><div id="matches"></div>
${btn("Upload SVG, PNG or JPEG", "$('upload').click()", "primary wide", "upload")}<input type=file hidden id="upload" accept=".svg,.png,.jpg,.jpeg" ${manage ? "multiple" : ""} onchange="managing?bulk(this.files):upload(this.files[0])" >${manage ? btn("Import folder", "$('folder').click()") + '<input type=file hidden multiple webkitdirectory id=folder onchange="bulk(this.files)"> <small>Or drop multiple images here</small>' : ""}<small id="offline"></small>`,
  );
  if (manage) {
    $("matches").ondragover = (e) => e.preventDefault();
    $("matches").ondrop = (e) => {
      e.preventDefault();
      bulk(e.dataTransfer.files);
    };
  }
  results();
  if (localStorage.catalog)
    try {
      let u = new URL(localStorage.catalog);
      if (
        !["https:", "http:"].includes(u.protocol) ||
        (u.protocol === "http:" && u.hostname !== "127.0.0.1")
      )
        throw Error();
      let r = await fetch(u.href + "catalog.json", {
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
        credentials: "omit",
      });
      let arr = await r.json();
      official = arr
        .filter(
          (a) => /^[0-9a-f]{64}$/.test(a.version) && /^[\w-]+$/.test(a.key),
        )
        .map((a) => ({
          ...a,
          source: "Official",
          data: null,
          url: u.href + a.version,
        }));
      if ($("matches")) results();
    } catch {
      if ($("offline"))
        $("offline").textContent =
          "Catalog unavailable · cached illustrations remain available.";
    }
}
function sourceFilter(v) {
  filter = v;
  results();
}
let matches;
let managing = false;
function normalized(q) {
  return String(q || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
function score(a, q) {
  let query = normalized(q),
    terms = [a.title, ...String(a.aliases || "").split(/[,\n]/)]
      .map(normalized)
      .filter(Boolean);
  if (!query) return 1;
  return Math.max(
    0,
    ...terms.map((s) =>
      s === query
        ? 100
        : s.includes(query)
          ? 60
          : query
              .split(" ")
              .filter((w) => w.length > 1 && s.split(" ").includes(w)).length *
            10,
    ),
  );
}
function candidates(q, scope = P?.collection || "") {
  return assets
    .concat(
      official.filter(
        (a) =>
          !assets.some(
            (b) =>
              b.source === "Official" &&
              b.key === a.key &&
              b.version === a.version,
          ),
      ),
    )
    .filter(
      (a) =>
        !a.collection || scope === "All collections" || a.collection === scope,
    )
    .filter((a) => score(a, q) > 0)
    .sort((a, b) => score(b, q) - score(a, q));
}
function results() {
  $("sources").innerHTML = seg(
    ["All", "Personal", "Official"],
    filter,
    "sourceFilter",
  );
  matches = candidates(
    $("query").value,
    $("searchScope").value === "Global search" ? "" : $("searchScope").value,
  ).filter(
    (a) =>
      (filter === "All" || filter === a.source) &&
      normalized(a.category).includes(normalized($("category").value)),
  );
  $("matches").innerHTML =
    (!matches.length
      ? "<p>No match. Edit your search or upload an illustration.</p>"
      : "") +
    "<div class=grid>" +
    matches
      .map(
        (a, i) =>
          '<button onclick="chooseResult(' +
          i +
          ')" title="' +
          esc([a.category, a.aliases, a.license, a.version].join(" · ")) +
          '"><img src="' +
          esc(a.data || a.url + ".png") +
          '">' +
          esc(a.title) +
          "<small>" +
          esc(a.source) +
          " · " +
          (a.collection ? esc(a.collection) : "Global") +
          "</small></button>",
      )
      .join("") +
    "</div>";
}
async function chooseResult(i) {
  let a = matches[i];
  if (!managing) return useAsset(a);
  if (a.source === "Official") {
    if (!a.data) {
      await cacheImage(a);
      results();
    }
    return toast("Official · read only · cached locally");
  }
  show(
    "Edit illustration",
    lists() +
      metadataFields(a, "a_") +
      ["creator", "license", "brand"]
        .map(
          (k) =>
            "<label>" +
            k +
            '<input id="a_' +
            k +
            '" value="' +
            esc(a[k]) +
            '"></label>',
        )
        .join("") +
      btn("Save changes", "updateMetadata(" + i + ")", "primary"),
  );
}
async function updateMetadata(i) {
  let item = await api("metadata", { id: matches[i].id, ...fields("a_") });
  assets[assets.findIndex((a) => a.id === item.id)] = item;
  library(null, false, true);
}
function quickPicker(o) {
  $("quick")?.remove();
  if (!o || !$("modes")) return;
  let box = document.createElement("div"),
    r = $("modes").getBoundingClientRect();
  box.className = "popover";
  box.id = "quick";
  box.style.top = (r.top > 265 ? r.top - 230 : r.bottom + 6) + "px";
  box.style.left = clamp(r.left, 4, innerWidth - 320) + "px";
  box.innerHTML =
    '<div class=row><input aria-label="Find illustration" id=quickQuery value="' +
    esc(o.text) +
    '">' +
    ib("x", "Keep text", "$('quick').remove()") +
    "</div><div id=alternatives></div>" +
    btn("Upload illustration", "quickUpload()", "primary") +
    btn("Browse", "library(obj())");
  $("center").append(box);
  let run = () => {
    let items = candidates($("quickQuery").value).slice(0, 4);
    $("alternatives").innerHTML =
      items
        .map(
          (a, i) =>
            '<button><img src="' +
            esc(a.data || a.url + ".png") +
            '">' +
            esc(a.title) +
            "</button>",
        )
        .join("") || "<small>No matching illustration</small>";
    Array.from($("alternatives").children).forEach((el, i) => {
      if (items[i])
        el.onclick = () => {
          if (obj() !== o) return;
          targetObj = o;
          withLabel = false;
          managing = false;
          box.remove();
          useAsset(items[i]);
        };
    });
  };
  $("quickQuery").oninput = run;
  run();
}
function quickUpload() {
  library(obj());
  $("upload").click();
}
const languages = {
  en: "English",
  uk: "Ukrainian",
  de: "German",
  fr: "French",
  es: "Spanish",
  it: "Italian",
  pl: "Polish",
  pt: "Portuguese",
  ru: "Russian",
};
function metadataFields(a, p) {
  let lang =
    a.language || P?.config?.lang || (P && media?.raw?.language) || "en";
  return (
    ["title", "aliases", "category", "collection"]
      .map(
        (k, i) =>
          "<label>" +
          ["Title", "Keywords", "Category", "Private collection"][i] +
          '<input id="' +
          p +
          k +
          '" ' +
          (k === "category"
            ? 'list=categories placeholder="Choose or create category"'
            : k === "collection"
              ? 'list=collections placeholder="Global search"'
              : "") +
          ' value="' +
          esc(a[k]) +
          '"></label>',
      )
      .join("") +
    '<label>Language<select id="' +
    p +
    'language">' +
    [...new Set([...Object.keys(languages), lang])]
      .map(
        (l) =>
          '<option value="' +
          esc(l) +
          '" ' +
          (lang === l ? "selected" : "") +
          ">" +
          esc(languages[l] || l) +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
function fields(p) {
  return Object.fromEntries(
    [...document.querySelectorAll('#modal [id^="' + p + '"]')].map((el) => [
      el.id.slice(p.length),
      el.value.trim(),
    ]),
  );
}
function lists() {
  return ["category", "collection"]
    .map(
      (k) =>
        '<datalist id="' +
        (k === "category" ? "categories" : "collections") +
        '">' +
        [...new Set(assets.map((a) => a[k]).filter(Boolean))]
          .map((x) => '<option value="' + esc(x) + '">')
          .join("") +
        "</datalist>",
    )
    .join("");
}
let pending,
  batch = [];
async function upload(f) {
  if (!f) return;
  pending = {
    source: "Personal",
    key: uid(),
    data: await dataURL(f),
    provenance: f.name,
  };
  show(
    "Save to personal library",
    lists() +
      metadataFields(
        {
          title: targetObj?.text || f.name.replace(/\.[^.]+$/, ""),
          aliases: targetObj?.text,
          category: scene().category || P.category,
        },
        "a_",
      ) +
      "<small>Saved locally for reuse. Leave collection empty for global search.</small>" +
      btn("Add and use", "register()", "primary"),
  );
}
async function register() {
  let data = fields("a_");
  if (!data.title) return toast("Enter a title");
  data.aliases = uniqueTerms([data.aliases, targetObj?.text].join(",")).join(
    ", ",
  );
  let item = await api("assets", { ...pending, ...data });
  if (item.duplicate && data.aliases) {
    item = await api("metadata", {
      id: item.id,
      aliases: uniqueTerms([item.aliases, data.aliases].join(",")).join(", "),
    });
    assets = await api("assets");
  }
  await useAsset(item);
}
async function bulk(files) {
  batch = [];
  show("Import illustrations", "<div id=batchStatus>Checking images…</div>");
  let failed = [];
  for (let f of files) {
    try {
      let data = await dataURL(f);
      await api("check-image", { data });
      batch.push({
        data,
        source: "Personal",
        key: uid(),
        provenance: f.name,
        title: f.name.replace(/\.[^.]+$/, ""),
      });
    } catch (e) {
      failed.push(f.name + " · " + e.message);
    }
  }
  if (!$("batchStatus") || !$("modal").open) return;
  show(
    "Import illustrations",
    lists() +
      "<small>" +
      batch.length +
      " ready · " +
      failed.length +
      " failed</small><p>" +
      esc(failed.join(" / ")) +
      "</p><details open><summary>Common fields</summary>" +
      metadataFields({}, "common_") +
      btn("Apply common fields", "commonFields()") +
      "</details><div class=batch>" +
      batch
        .map(
          (a, i) =>
            '<details><summary><img src="' +
            a.data +
            '">' +
            esc(a.provenance) +
            "</summary>" +
            metadataFields(a, "row" + i + "_") +
            "</details>",
        )
        .join("") +
      "</div>" +
      btn("Import all", "saveBatch(this)", "primary"),
  );
  $("common_title").parentElement.hidden = true;
}
function commonFields() {
  let common = fields("common_");
  batch.forEach((a, i) => {
    for (let k of ["category", "aliases", "language", "collection"]) {
      let el = $("row" + i + "_" + k);
      el.value =
        k === "aliases"
          ? uniqueTerms(el.value + "," + common[k]).join(", ")
          : common[k];
    }
  });
}
async function saveBatch(button) {
  button.disabled = true;
  let added = 0,
    skipped = 0,
    failed = [];
  for (let [i, a] of batch.entries())
    try {
      let item = await api("assets", { ...a, ...fields("row" + i + "_") });
      if (item.duplicate) skipped++;
      else added++;
    } catch (e) {
      failed.push(a.provenance + " · " + e.message);
    }
  assets = await api("assets");
  batch = [];
  library(null, false, true);
  toast(
    added +
      " imported · " +
      skipped +
      " duplicates skipped · " +
      failed.length +
      " failed " +
      failed.join(" / "),
  );
}
async function cacheImage(a) {
  let r = await fetch(a.url, { credentials: "omit" });
  if (!r.ok) throw Error("Asset unavailable");
  let item = await api("assets", { ...a, data: await dataURL(await r.blob()) });
  if (!assets.some((x) => x.id === item.id)) assets.push(item);
  return item;
}
async function useAsset(a) {
  if (!a.data) {
    let r = await fetch(a.url, { credentials: "omit" });
    if (!r.ok) throw Error("Asset unavailable");
    a = await api("assets", { ...a, data: await dataURL(await r.blob()) });
  }
  if (!assets.some((x) => x.id === a.id)) assets.push(a);
  await warm({ defs: { one: { objects: [{ asset: a.id }] } } });
  let img = images[a.id],
    iw = Math.min(P.w * 0.32, (P.h * 0.45 * img.width) / img.height),
    ih = (iw * img.height) / img.width;
  $("modal").close();
  let props = { type: "Image", asset: a.id, iw, ih, label: withLabel };
  if (targetObj) edit(() => Object.assign(targetObj, props));
  else
    add({
      ...base("Image", (P.w - iw) / 2, (P.h - ih) / 2),
      ...props,
      text: a.title,
    });
}
function checks() {
  return (
    '<div class="grid">' +
    P.seq
      .map(
        (p, i) =>
          '<label><img src="' +
          thumbs[p.ref] +
          '"><input type=checkbox class="dest" value="' +
          i +
          '">' +
          (video() ? stamp(start(i)) : "Page " + (i + 1)) +
          "</label>",
      )
      .join("") +
    "</div>"
  );
}
function destinations() {
  if (!clip.length) return toast("Copy objects first");
  show(
    "Paste to selected scenes",
    checks() +
      btn("Paste copies", "paste(selected());$('modal').close()", "primary"),
  );
}
function selected() {
  return Array.from(
    document.querySelectorAll(".dest:checked"),
    (e) => P.seq[+e.value],
  );
}
