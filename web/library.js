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
  if (v === "Text") return edit(() => (o.type = "Text"));
  if (o.asset)
    return edit(() => {
      o.type = "Image";
      o.label = v === "Image + label";
    });
  library(o, v === "Image + label");
}
async function library(o = null, label = false) {
  targetObj = o;
  withLabel = label;
  filter = "All";
  official = [];
  show(
    "Choose illustration",
    `<div class="row"><input type=search id="query" placeholder="Search names or aliases" value="${esc(o?.text)}" oninput="results()"><input id="category" placeholder="Category" oninput="results()"></div><div id="sources"></div><div id="matches"></div>
${btn("Upload SVG, PNG or JPEG", "$('upload').click()", "primary wide", "upload")}<input type=file hidden id="upload" accept=".svg,.png,.jpg,.jpeg" onchange="upload(this.files[0])"><small id="offline"></small>`,
  );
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
function results() {
  $("sources").innerHTML = seg(
    ["All", "Personal", "Official"],
    filter,
    "sourceFilter",
  );
  let q = $("query").value.toLowerCase().trim(),
    cat = $("category").value.toLowerCase();
  function score(a) {
    let terms = [a.title, ...String(a.aliases || "").split(",")].map((x) =>
      x.trim().toLowerCase(),
    );
    return terms.includes(q)
      ? 3
      : terms.some((x) => x.includes(q))
        ? 2
        : terms.some((x) => q.split(" ").some((s) => s && x.includes(s)))
          ? 1
          : 0;
  }
  matches = assets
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
        (filter === "All" || filter === a.source) &&
        String(a.category).toLowerCase().includes(cat),
    )
    .sort((a, b) => score(b) - score(a));
  $("matches").innerHTML =
    (!matches.length || (q && !score(matches[0]))
      ? "<p>No exact match. Choose an alternative or upload your own.</p>"
      : "") +
    '<div class="grid">' +
    matches
      .map(
        (a, i) =>
          '<button onclick="useAsset(matches[' +
          i +
          '])" title="' +
          esc([a.category, a.creator, a.license, a.version].join(" · ")) +
          '"><img src="' +
          esc(a.data || a.url + ".png") +
          '">' +
          esc(a.title) +
          "<small>" +
          a.source +
          " · " +
          a.version.slice(0, 6) +
          "</small></button>",
      )
      .join("") +
    "</div>";
}
let pending;
async function upload(f) {
  if (!f) return;
  pending = {
    source: "Personal",
    key: uid(),
    data: await dataURL(f),
    provenance: f.name,
  };
  let defaults = {
    title: targetObj?.text || f.name.split(".")[0],
    aliases: "",
    language: P.config.lang,
    category: "",
    creator: "",
    license: "",
    brand: "",
  };
  show(
    "Register illustration",
    Object.keys(defaults)
      .map(
        (k) =>
          "<label>" +
          k +
          '<input id="a_' +
          k +
          '" value="' +
          esc(defaults[k]) +
          '"></label>',
      )
      .join("") + btn("Add and use", "register()", "primary"),
  );
}
async function register() {
  for (let n of document.querySelectorAll("#modal input"))
    pending[n.id.slice(2)] = n.value;
  if (!pending.title) return toast("Enter a title");
  await useAsset(await api("assets", pending));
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
