let sceneSet = [],
  sceneAnchor = 0;
function sections(p, method) {
  if (!method || method === "Manual") return [p];
  let starts = [0];
  for (let j = 1; j < p.words.length; j++) {
    let w = p.words[j],
      prev = p.words[j - 1],
      span = w.a - starts.at(-1),
      sentence = /[.!?。！？]["”']?$/.test(prev.text);
    if (
      span > 0.08 &&
      w.a < p.d - 0.05 &&
      prev.b <= w.a &&
      (method === "Sentence"
        ? sentence
        : prev.br ||
          w.a - prev.b >= 0.8 ||
          span >= 22 ||
          (sentence && span >= 8))
    )
      starts.push(w.a);
  }
  return starts.map((a, i) => ({
    ...blank(),
    ...sliceMedia(p, a, starts[i + 1] ?? p.d),
  }));
}
function markScene(i, e) {
  if (!e.shiftKey && !e.ctrlKey && !e.metaKey) return chooseScene(i);
  if (!sceneSet.length) {
    sceneSet = [idx];
    sceneAnchor = idx;
  }
  if (e.shiftKey)
    sceneSet = P.seq
      .map((_, k) => k)
      .filter(
        (k) => k >= Math.min(sceneAnchor, i) && k <= Math.max(sceneAnchor, i),
      );
  else {
    sceneSet = sceneSet.includes(i)
      ? sceneSet.filter((k) => k !== i)
      : [...sceneSet, i];
    sceneAnchor = i;
  }
  if (!sceneSet.length) sceneSet = [idx];
  if (sceneSet.length === 1 && idx !== sceneSet[0])
    return chooseScene(sceneSet[0]);
  sel = [];
  phrase = [];
  paint();
  panels();
  nav();
  timeline();
}
function sceneSelected(i) {
  return sceneSet.length ? sceneSet.includes(i) : i === idx;
}
function mergeScenes() {
  if (!video())
    return toast(
      "Page layouts stay separate. Copy artwork between pages instead.",
    );
  let ids = [...sceneSet].sort((a, b) => a - b);
  if (ids.length < 2 || ids.at(-1) - ids[0] + 1 !== ids.length)
    return toast("Rearrange scenes into an adjacent sequence first.");
  edit(() => {
    let first = P.seq[ids[0]],
      s = scene(first),
      offset = 0,
      merged = [];
    for (let i of ids) {
      let p = P.seq[i],
        art = scene(p).objects;
      if (scene(p).bg !== s.bg)
        art = [
          {
            ...base("Shape", 0, 0),
            a: 0,
            shape: "Rectangle",
            w: P.w,
            h: P.h,
            fill: scene(p).bg,
            weight: 0,
            animated: false,
            lock: true,
          },
          ...art,
        ];
      walk(art, (o) => {
        o.b = (o.b ?? p.d) + offset;
        o.a += offset;
      });
      merged.push(...art);
      offset += p.d;
      if (p !== first) {
        Object.assign(first, join(first, p));
        delete P.defs[p.ref];
      }
    }
    s.objects = merged;
    P.seq.splice(ids[0] + 1, ids.length - 1);
    idx = ids[0];
    t = 0;
    sel = [];
    phrase = [];
    sceneSet = [];
  });
}
function navigation() {
  $("sceneActions").innerHTML =
    '<button title="Previous scene" aria-label="Previous scene" onclick="chooseScene(idx-1)" ' +
    (!idx ? "disabled" : "") +
    ">" +
    icon("chevron-left") +
    "</button>" +
    (idx + 1) +
    " / " +
    P.seq.length +
    '<button title="Next scene" aria-label="Next scene" onclick="chooseScene(idx+1)" ' +
    (idx === P.seq.length - 1 ? "disabled" : "") +
    ">" +
    icon("chevron-right") +
    "</button>";
  $("merge").textContent =
    sceneSet.length > 1 ? sceneSet.length + " selected" : "";
  let title = $("sceneTitle");
  title.textContent = sceneName(idx);
  $("board").classList.toggle(
    "selectedScene",
    sceneSelected(idx) && !sel.length,
  );
  sceneCommands();
}
function sceneName(i) {
  return scene(P.seq[i]).name || "Scene " + String(i + 1).padStart(2, "0");
}
function renameScene() {
  let el = $("sceneTitle");
  el.contentEditable = "plaintext-only";
  el.focus();
  getSelection().selectAllChildren(el);
  let cancel = false;
  el.onkeydown = (e) => {
    if (["Enter", "Escape"].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      cancel = e.key === "Escape";
      el.blur();
    }
  };
  el.onblur = () => {
    let name = el.textContent.trim();
    el.contentEditable = "false";
    el.onblur = null;
    if (!cancel && name !== sceneName(idx)) edit(() => (scene().name = name));
    else navigation();
  };
}
function selectedScenes() {
  return sceneSet.length ? [...sceneSet].sort((a, b) => a - b) : [idx];
}
function sceneCommands() {
  let el = $("commands");
  if (!el) return;
  let ids = selectedScenes(),
    adjacent = ids.at(-1) - ids[0] + 1 === ids.length;
  el.innerHTML =
    (video()
      ? ids.length > 1
        ? ib("merge", "Merge scenes", "mergeScenes()")
        : ib("scissors", "Split scene", "splitScene()")
      : "") + ib("trash-2", "Delete scene", "deleteScene()");
  let first = el.firstElementChild;
  if (!video()) return;
  if (ids.length > 1) {
    first.disabled = !adjacent || playing;
    if (!adjacent) first.title = "Select adjacent scenes to merge";
  } else {
    first.id = "splitAction";
    first.disabled = playing || idx !== ids[0] || t <= 0 || t >= place().d;
  }
  el.lastElementChild.disabled = playing;
}
let allBackground = false;
function background(value) {
  edit(() => {
    for (let p of allBackground ? P.seq : [place()]) scene(p).bg = value;
  });
}
function sceneProperties() {
  let p = place(),
    h = endHold(p);
  return (
    (video()
      ? `<div class="durationRow">Duration <strong>${round(p.d - h)} s</strong> + <input aria-label="Final hold" type=number step=.01 min=0 value="${h.toFixed(3)}" onchange="setHold(+this.value)"> s</div>${h ? "<small>Total " + round(p.d) + " s</small>" : ""}`
      : "") +
    `<div class="bgRow">Background <input aria-label="Background" type=color value="${scene().bg}" onchange="background(this.value)"><label>Apply to all<input id=applyAll type=checkbox role=switch ${allBackground ? "checked" : ""} onchange="allBackground=this.checked;if(allBackground)background(scene().bg)"></label></div>`
  );
}
function groupPhrase() {
  if (!phrase.length) return;
  if (phrase[0].expression || phrase.some((w) => !place().words.includes(w))) {
    let key = phrase[0].expression;
    return edit(() => {
      if (key) {
        for (let w of P.seq.flatMap((q) => q.words))
          if (w.expression === key) {
            delete w.expression;
            delete w.ordinal;
          }
      } else {
        let id = uid();
        phrase.forEach((w, i) => {
          w.expression = id;
          w.ordinal = i;
        });
      }
    });
  }
  let i = place().words.indexOf(phrase[0]);
  if (i < 0) return;
  if (phrase.length === 1 && !phrase[0].members)
    return toast("Shift-click consecutive words first.");
  edit(() => {
    let w = phrase[0],
      last = phrase.at(-1);
    let next =
      phrase.length === 1
        ? w.members
        : [
            {
              ...w,
              ids: phrase.flatMap((v) => v.ids),
              members: phrase.map((v) => ({
                ...v,
                a: v.a - w.a,
                b: v.b - w.a,
              })),
              text: phrase.map((v) => v.text).join(" "),
              b: last.b,
              br: last.br,
            },
          ];
    if (phrase.length === 1)
      next = next.map((v) => ({ ...v, a: v.a + w.a, b: v.b + w.a }));
    place().words.splice(i, phrase.length, ...next);
    phrase = next;
  });
}
function phraseMenu(e, i, j) {
  e.preventDefault();
  if (!phrase.includes(P.seq[i].words[j])) wordClick(i, j, e);
  let n = document.createElement("div");
  n.className = "popover";
  n.style.left = Math.min(innerWidth - 245, e.clientX) + "px";
  n.style.top = Math.min(innerHeight - 70, e.clientY) + "px";
  n.innerHTML =
    btn(
      phrase[0]?.expression || (phrase.length === 1 && phrase[0]?.members)
        ? "Ungroup phrase"
        : "Group phrase",
      "groupPhrase()",
    ) + btn("Correct", "correct()");
  document.body.append(n);
  document.addEventListener("click", () => n.remove(), { once: true });
}
function ranges() {
  return list()
    .map((o, j) => {
      let i = objects().indexOf(o);
      return (
        '<div class="range" style="top:' +
        (119 + 32 * j) +
        "px;left:" +
        (start(idx) + o.a) * tlZoom +
        "px;width:" +
        ((o.b ?? place().d) - o.a) * tlZoom +
        'px"><i onpointerdown="dragTime(event,v=>resizeRange(' +
        i +
        ',v,true))"></i>' +
        esc(nameOf(o)) +
        " · " +
        round(o.a) +
        "–" +
        round(o.b ?? place().d) +
        's<i onpointerdown="dragTime(event,v=>resizeRange(' +
        i +
        ',v,false))"></i></div>'
      );
    })
    .join("");
}
function resizeRange(i, v, left) {
  let o = objects()[i];
  interval(
    left ? Math.min(v - start(idx), (o.b ?? place().d) - 0.01) : o.a,
    left ? o.b : v - start(idx),
    o,
  );
}
