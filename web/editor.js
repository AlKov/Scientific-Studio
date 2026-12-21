let thumbs = {},
  observer,
  layerDrag,
  lastWordTime = 0,
  lastWord = null;
const tools = {
  Select: "mouse-pointer-2",
  Text: "type",
  "Text box": "text-cursor-input",
  Image: "image",
  Shape: "shapes",
  Connector: "move-up-right",
  Pencil: "pencil",
};
function editor() {
  $("app").innerHTML =
    `<header class="top">${ib("orbit", "Projects", "home()")}<input id="project" aria-label="Project name" onchange="edit(()=>P.name=this.value||'Untitled')"><div id="sceneActions" class=row></div><small id="state">Saved</small>
${ib("undo-2", "Undo", "historyMove(past,future)")}${ib("redo-2", "Redo", "historyMove(future,past)")}<div class="grow"></div>
${btn("Save", "save()", "", "save")}${btn("Save As", "saveAs()")}${ib("folder-open", "Project location", "storageInfo()")}${btn("Asset Library", "library(null,false,true)")}${btn("Settings", "settings()", "", "settings-2")}${btn("Preview", "preview()", "", "play")}${btn("Export", "exportDialog()", "primary", "download")}</header>
<div class="body"><aside id="left"><header><b>${video() ? "Narrative" : "Pages"}</b>${ib("plus", "Add scene", "addScene()")}</header><div id="merge"></div><section id="nav"></section><div id="phrase"></div></aside>
<section id="center"><div id="context"></div><div class="middle"><div id="tools"></div><div id="viewport"><div id="board"></div><div id="caption"></div></div></div>
<footer>${ib("panel-left", "Toggle narrative", "toggle('left')")}<small id="formatLabel"></small><div class="grow"></div>${ib("minus", "Zoom out", "zoomBy(.8)")}<span id="zoom"></span>${ib("plus", "Zoom in", "zoomBy(1.25)")}${btn("Fit", "zoom=1;fit()")}<div class="grow"></div>${ib("panel-right", "Toggle inspector", "toggle('right')")}</footer></section>
<aside id="right"><details open id="prop"><summary>Properties</summary><section id="inspector"></section></details><details open id="stack"><summary>Layers</summary><section id="layers"></section></details></aside></div>
${
  video()
    ? `<div id="time"><div class="grip" onpointerdown="resizeTime(event)"></div><header><button id="play" class="primary" onclick="play()">Play</button><button id="exit" hidden onclick="stop()">Exit preview</button><span id="clock"></span><div id="scope"></div>
${ib("repeat", "Loop", 'loop=!loop;this.classList.toggle("active")')}${ib("volume-x", "Mute", "mute(this)")}${ib("eye-off", "Hide visuals", 'hideArt=!hideArt;this.classList.toggle("active");if(previewing)paint(t)')}${ib("captions", "Toggle captions", 'captions=!captions;this.classList.toggle("active");clock()', captions)}
${btn("Split scene", "splitScene()", "", "scissors")}<div class="grow"></div>${ib("minus", "Timeline zoom out", "timeZoom(.7)")}Timeline${ib("plus", "Timeline zoom in", "timeZoom(1.4)")}${ib("panel-bottom", "Collapse tracks", "$('tracks').hidden=!$('tracks').hidden")}</header>
<div id="tracks"><div id="trackLabels"></div><div id="rail"><div id="strip" onpointerdown="scrub(event)"></div></div></div></div>`
    : ""
}`;
  if (video()) setScope("Entire project");
  observer?.disconnect();
  mount();
  observer = new ResizeObserver(fit);
  observer.observe($("viewport"));
  $("viewport").onpointerdown = (e) => {
    if (e.target === $("viewport") && !e.altKey && e.button === 0) {
      stop();
      sel = [];
      phrase = [];
      refresh();
    }
    if (e.button === 1 || e.altKey) {
      let v = $("viewport"),
        x = e.clientX + v.scrollLeft,
        y = e.clientY + v.scrollTop;
      document.onpointermove = (m) => v.scrollTo(x - m.clientX, y - m.clientY);
      document.onpointerup = () => (document.onpointermove = null);
    }
  };
  refresh();
}
function zoomBy(f) {
  zoom = clamp(zoom * f, 0.25, 6);
  fit();
}
function timeZoom(f) {
  tlZoom = clamp(tlZoom * f, 12, 800);
  timeline();
  $("rail").scrollLeft = Math.max(0, (start(idx) + t) * tlZoom - 160);
}
function scrub(e) {
  if (e.target.closest(".clip,.token,.boundary,.range")) return;
  stop(true);
  let left = $("strip").getBoundingClientRect().left;
  function go(m) {
    seek((m.clientX - left) / tlZoom);
    paint(t);
  }
  go(e);
  document.onpointermove = go;
  document.onpointerup = () => (document.onpointermove = null);
}
function resizeTime(e) {
  let y = e.clientY + $("tracks").offsetHeight;
  document.onpointermove = (m) =>
    ($("tracks").style.height =
      clamp(y - m.clientY, 94, innerHeight * 0.46) + "px");
  document.onpointerup = () => (document.onpointermove = null);
}
function mute(b) {
  muted = !muted;
  b.classList.toggle("active");
  if (playing) {
    stop();
    play();
  }
}
function toggle(k) {
  $(k).hidden = !$(k).hidden;
}
function setScope(v) {
  scope = v;
  $("scope").innerHTML = seg(
    ["Current scene", "Entire project"],
    v,
    "setScope",
  );
}
function preview() {
  if (video()) {
    stop();
    play(scope === "Entire project" ? 0 : start(idx));
  } else
    show(
      "Page " + (idx + 1),
      '<img class="preview" src="' + raster(place(), null, 900) + '">',
    );
}
function settings() {
  show(
    "Project settings",
    btn("Global settings & vocabulary", "globalSettings()") +
      btn("Asset Library", "library(null,false,true)") +
      canvasForm(P.preset, P.w, P.h) +
      '<label>Private collection<input id=collection value="' +
      esc(P.collection) +
      '"></label><label>Asset category<input id=projectCategory value="' +
      esc(P.category) +
      '"></label>' +
      '<label>Autosave seconds · 0 turns off<input type=number id="autosave" value="' +
      P.autosave +
      '"></label><label>Official catalog URL<input id="catalog" value="' +
      esc(localStorage.catalog || "") +
      '" placeholder="http://127.0.0.1:8766"></label><p>Changing size keeps existing coordinates. Hold Alt and drag to pan.</p><div class="row">' +
      btn("Backup", "backup()", "", "archive") +
      btn("Save As", "saveAs()") +
      btn("Apply", "applySettings()", "primary") +
      "</div>",
  );
  sizeFields(false);
}
function applySettings() {
  let size = dims();
  localStorage.catalog = $("catalog").value.trim().replace(/\/$/, "");
  edit(() =>
    Object.assign(P, size, {
      collection: $("collection").value.trim(),
      category: $("projectCategory").value.trim(),
      autosave: clamp(+$("autosave").value, 0, 3600),
    }),
  );
  $("modal").close();
  fit();
}
function refresh() {
  $("state").title =
    (P.autosave ? "Autosave after " + P.autosave + " s" : "Autosave off") +
    " · " +
    locationPath;
  $("project").value = P.name;
  $("formatLabel").textContent =
    P.preset +
    " · " +
    (video()
      ? buffer
        ? "Narration"
        : "Estimated · narration recommended"
      : "Illustrated pages");
  thumbs = {};
  for (let p of P.seq) thumbs[p.ref] = raster(p, null, 156);
  nav();
  paint();
  panels();
  timeline();
}
function dragAttrs(i) {
  return (
    'draggable="true" ondragstart="dragIndex=' +
    i +
    '" ondragover="event.preventDefault()" ondrop="event.preventDefault();if(dragIndex!=null)reorder(dragIndex,' +
    i +
    ');dragIndex=null" ondragend="dragIndex=null"'
  );
}
function nav() {
  navigation();
  $("nav").innerHTML = P.seq
    .map(
      (
        p,
        i,
      ) => `<article id="nav${i}" class="${sceneSelected(i) ? "chosen" : ""}"><div class="head" ${dragAttrs(i)} onclick="markScene(${i},event)"><img draggable=false src="${thumbs[p.ref]}"><div><b>${video() ? stamp(start(i)) : "Page " + (i + 1)}</b><small>${video() ? round(p.d) + " s" : ""} ${esc(scene(p).name)}</small></div></div>
<div class="words">${p.words.map((w, j) => '<span oncontextmenu="phraseMenu(event,' + i + "," + j + ')" draggable=true ondragstart="dragPhrase(event,' + i + "," + j + ')" onclick="hitWord(' + i + "," + j + ',event)" class="' + (i === idx && (phrase.includes(w) || list().some((o) => o.ids?.some((k) => w.ids.includes(k)))) ? "lit" : "") + '">' + esc(w.text) + "</span>" + ("\n".repeat(Math.min(10, w.br || 0)) || " ")).join("")}</div></article>`,
    )
    .join("");
  $("phrase").innerHTML = phrase.length
    ? "<small>" +
      (video()
        ? round(phrase[0].a) + " – " + round(phrase.at(-1).b) + " s · "
        : "") +
      'Drag to canvas</small><div class="row">' +
      (phrase.length > 1 || phrase[0].members
        ? btn(
            phrase.length === 1 ? "Ungroup phrase" : "Group phrase",
            "groupPhrase()",
            "active",
          )
        : "") +
      btn("Correct", "correct()") +
      (buffer ? btn("Replay", "replay()") : "") +
      "</div>"
    : "<small>Shift-click to select a phrase. Drag words onto the canvas.</small>";
}
function hitWord(i, j, e) {
  let key = i + "-" + j,
    now = performance.now(),
    twice = key === lastWord && now - lastWordTime < 450 && !e.shiftKey;
  lastWordTime = now;
  lastWord = key;
  wordClick(i, j, e);
  if (twice) {
    lastWord = null;
    correct();
  }
}
function dragPhrase(e, i, j) {
  if (i !== idx) {
    if (!video()) {
      e.dataTransfer.setData(
        "application/x-studio-page",
        P.seq[i].words[j].text,
      );
      return;
    }
    e.preventDefault();
    return toast("Select the scene first");
  }
  if (!phrase.includes(place().words[j])) phrase = [place().words[j]];
  e.dataTransfer.setData("text/plain", phrase.map((w) => w.text).join(" "));
}
function pick(v) {
  if (v === "Image") {
    stop();
    return library();
  }
  stop();

  shapeOpen = v === "Shape" && (tool !== "Shape" || !shapeOpen);
  tool = v;
  if (v !== "Select") sel = [];
  paint();
  panels();
  timeline();
}
function prop(k, v) {
  return "setProp('" + k + "'," + JSON.stringify(v) + ")";
}
function num(title, v, action, min = 0, max = 9999) {
  return (
    "<label>" +
    title +
    '<input type=number min="' +
    min +
    '" max="' +
    max +
    '" step=".01" value="' +
    round(v) +
    '" onchange="' +
    esc(action) +
    '"></label>'
  );
}
function color(title, k, v) {
  return (
    "<label>" +
    title +
    '<input type=color value="' +
    esc(v || "#ffffff") +
    '" onchange="setProp(\'' +
    k +
    "',this.value)\"></label>"
  );
}
function panels() {
  positionModes();
  $("tools").innerHTML =
    Object.entries(tools)
      .map(([k, v]) =>
        ib(
          k === "Shape" ? shapeIcons[shape] : v,
          k,
          "pick('" + k + "')",
          tool === k,
        ),
      )
      .join("") +
    "<hr>" +
    ib("clipboard-paste", "Paste to selected scenes", "destinations()");
  let o = obj(),
    multi = sel.length > 1,
    ctx = "",
    body = "";
  if (!o) {
    ctx =
      tool === "Shape"
        ? shapeChoices()
        : tool === "Connector"
          ? "Drag between objects or free points. Drag the violet circle to bend."
          : tool === "Select"
            ? "Select an object or drag words from the narrative."
            : "Click for a label or drag a text box.";
    let p = place();
    body =
      '<label>Name<input placeholder="Optional" value="' +
      esc(scene().name) +
      '" onchange="edit(()=>scene().name=this.value)"></label><label>Background<input type=color value="' +
      scene().bg +
      '" onchange="edit(()=>scene().bg=this.value)"></label>' +
      btn(
        "Apply background to all",
        "edit(()=>P.seq.forEach(p=>scene(p).bg=scene().bg))",
      ) +
      (video()
        ? (p.parts.some((x) => x.src != null)
            ? "<p>Duration · " + round(p.d) + " s</p>"
            : num("Duration · seconds", p.d, "duration(+this.value)", 0.1)) +
          btn("Add silent hold", "hold()")
        : "") +
      "<h4>Composition</h4>" +
      btn("Duplicate artwork", "addScene('art')") +
      btn("Duplicate full scene", "addScene('full')") +
      btn("Delete & merge", "deleteScene()") +
      (video() ? btn("Remove with audio", "deleteScene(true)", "danger") : "");
  } else if (multi) {
    ctx =
      btn("Group", "group()") +
      btn("Copy", "copy()") +
      btn("Delete", "remove()");
    body =
      "<h4>Align selection</h4>" +
      ["Left", "Center", "Right", "Top", "Middle", "Bottom"]
        .map((v) => btn(v, "align('" + v + "')"))
        .join("");
  } else {
    if (o.type === "Text" || o.label) {
      ctx =
        '<select aria-label="Typeface" onchange="setProp(\'font\',this.value)">' +
        [
          "Arial",
          "Georgia",
          "Helvetica",
          "Times New Roman",
          "Courier New",
          "Verdana",
          "Trebuchet MS",
        ]
          .map(
            (x) =>
              "<option " +
              (o.font === x ? "selected" : "") +
              ">" +
              x +
              "</option>",
          )
          .join("") +
        "</select>" +
        num("", o.size, "setProp('size',clamp(+this.value,4,500))", 4, 500) +
        color("", "color", o.color) +
        ib("bold", "Bold", prop("bold", !o.bold), o.bold) +
        ib("italic", "Italic", prop("italic", !o.italic), o.italic) +
        ["left", "center", "right"]
          .map((x) => ib("align-" + x, x, prop("align", x), o.align === x))
          .join("") +
        ib("pencil", "Edit text", "editText(obj())");
    }
    if (["Image", "Text"].includes(o.type)) {
      if (o.type === "Image") {
        ctx += btn("Replace", "library(obj(),obj().label)");
        if (o.label)
          body +=
            '<h4>Label placement</h4><div class="compass">' +
            ["Above", "Left", "Right", "Below"]
              .map((v) =>
                btn(v, prop("position", v), o.position === v ? "active" : ""),
              )
              .join("") +
            "</div>";
      }
    }
    if (o.children) ctx += btn("Ungroup", "group()");
    if (o.type === "Shape" || o.type === "Connector") {
      body = appearance(o);
    }
    ctx += ib("copy", "Copy", "copy()") + ib("trash-2", "Delete", "remove()");

    body +=
      "<label>Opacity " +
      Math.round(o.opacity * 100) +
      '%<input type=range value="' +
      o.opacity * 100 +
      '" onchange="setProp(\'opacity\',this.value/100)"></label>';
    if (video()) body += visibilityPanel(o);
  }
  $("context").innerHTML = ctx;
  $("inspector").innerHTML =
    '<b class="type">Type · ' +
    (!o ? "Scene" : multi ? "Selection" : o.type) +
    "</b><fieldset " +
    (o?.lock ? "disabled" : "") +
    ">" +
    body +
    "</fieldset>";
  let i = objects().indexOf(o);
  $("layers").innerHTML =
    (o
      ? ["chevrons-up", "chevron-up", "chevron-down", "chevrons-down"]
          .map((ic, j) =>
            ib(
              ic,
              ["Top", "Forward", "Back", "Bottom"][j],
              "order(" +
                i +
                "," +
                [objects().length - 1, i + 1, i - 1, 0][j] +
                ")",
            ),
          )
          .join("")
      : "") +
    objects()
      .map(
        (v, j) =>
          '<div class="layer ' +
          (sel.includes(v.id) ? "chosen" : "") +
          '" draggable=true ondragstart="layerDrag=' +
          j +
          '" ondragover="event.preventDefault()" ondrop="order(layerDrag,' +
          j +
          ')"><button onclick="selectLayer(' +
          j +
          ',event)">' +
          esc(nameOf(v)) +
          "</button>" +
          ib(
            v.hidden ? "eye-off" : "eye",
            "Toggle visibility",
            "edit(()=>objects()[" + j + "].hidden=" + !v.hidden + ")",
          ) +
          ib(
            v.lock ? "lock" : "lock-open",
            "Toggle lock",
            "edit(()=>objects()[" + j + "].lock=" + !v.lock + ")",
          ) +
          "</div>",
      )
      .reverse()
      .join("") +
    (objects().length ? "" : "<small>No objects yet</small>");
}
function selectLayer(j, e) {
  stop();
  let id = objects()[j].id;
  sel = e.shiftKey ? [...new Set([...sel, id])] : [id];
  tool = "Select";
  paint();
  panels();
  timeline();
  nav();
}
function pickShape(v) {
  shape = v;
  shapeOpen = false;
  panels();
}
function cap(v) {
  setProp("cap", v);
}
function dash(v) {
  setProp("dash", v);
}
function reverseLine() {
  edit(() => {
    let o = obj();
    [o.p, o.q, o.from, o.to] = [o.q, o.p, o.to, o.from];
  });
}
function until(v) {
  edit(() => (obj().b = v === "Scene end" ? null : place().d));
}
window.onkeydown = (e) => {
  if (!P || $("modal").open || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))
    return;
  if (e.target.isContentEditable) return;
  if (playing && e.key !== " " && e.key !== "Escape") return;
  let key = e.key.toLowerCase(),
    cmd = e.ctrlKey || e.metaKey;
  let act = cmd
    ? {
        s: save,
        z: () =>
          e.shiftKey ? historyMove(future, past) : historyMove(past, future),
        y: () => historyMove(future, past),
        c: copy,
        x: () => {
          copy();
          remove();
        },
        v: () => paste(),
        f: () => paste(),
        b: () => paste([place()], true),
        d: () => {
          copy();
          paste();
        },
        g: e.shiftKey ? groupPhrase : group,
        a: () => {
          sel = objects().map((o) => o.id);
          refresh();
        },
      }[key]
    : {
        escape: () => {
          stop();
          sel = [];
          pick("Select");
        },
        delete: remove,
        backspace: remove,
        " ": () => video() && play(),
      }[key];
  if (act) {
    e.preventDefault();
    act();
  }
};

function storageInfo() {
  show(
    "Project location",
    "<p>" +
      esc(P.name) +
      " · " +
      esc(P.id) +
      '</p><p style="overflow-wrap:anywhere">' +
      esc(locationPath) +
      "</p><p>Autosave " +
      (P.autosave ? "after " + P.autosave + " seconds" : "off") +
      "</p>" +
      btn("Open project folder", "api('folder',{})") +
      btn("Download .studio backup", "backup()"),
  );
}
