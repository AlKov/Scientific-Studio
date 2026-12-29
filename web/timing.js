let playing = false,
  previewing = false,
  muted = false,
  hideArt = false,
  captions = true,
  loop = false,
  scope = "Entire project",
  sources = [],
  playEnd,
  playOrigin,
  playStart,
  frame,
  anchor,
  dragIndex;
function sliceMedia(p, a, b) {
  let offset = 0,
    parts = [];
  for (let x of p.parts) {
    let l = Math.max(offset, a),
      r = Math.min(offset + x.d, b);
    if (r > l)
      parts.push({
        ...x,
        d: r - l,
        src: x.src == null ? null : x.src + l - offset,
      });
    offset += x.d;
  }
  let words = p.words
    .filter((w) => w.a >= a && (w.a < b || (b === p.d && w.a === b)))
    .map((w) => ({ ...w, a: w.a - a, b: Math.min(w.b, b) - a }));
  return { parts, words, d: b - a };
}
function join(a, b) {
  return {
    parts: a.parts.concat(b.parts),
    words: a.words.concat(
      b.words.map((w) => ({ ...w, a: w.a + a.d, b: w.b + a.d })),
    ),
    d: a.d + b.d,
  };
}
function snapTime(p, x, free = false) {
  let w = p.words.find((w) => x > w.a && x < w.b);
  if (!w && (free || buffer || !p.words.length)) return x;
  let choices = p.words
    .flatMap((w) => [w.a, w.b])
    .filter((v) => v > 0.01 && v < p.d - 0.01);
  if (!choices.length && w) return 0;
  return choices.length
    ? choices.sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0]
    : x;
}
function crop(os, a, b) {
  return os
    .filter((o) => o.a < b && (o.b ?? Infinity) > a)
    .map((o) => {
      if (o.animated) o.phase = (o.phase || 0) + Math.max(0, a - o.a);
      o.a = Math.max(0, o.a - a);
      if (o.b != null) o.b = Math.min(b, o.b) - a;
      if (o.children) o.children = crop(o.children, a, b);
      return o;
    });
}
function splitScene() {
  let p = place(),
    x = snapTime(p, t);
  if (x < 0.02 || x > p.d - 0.02) return toast("Seek inside a scene first");
  edit(() => {
    let q = { ...blank(), ...sliceMedia(p, x, p.d) },
      s = clone(scene());
    s.objects = crop(copies(s.objects), x, p.d);
    P.defs[q.ref] = s;
    scene().objects = crop(objects(), 0, x);
    Object.assign(p, sliceMedia(p, 0, x));
    P.seq.splice(++idx, 0, q);
    t = 0;
    sel = [];
    phrase = [];
  });
}
function splitObject() {
  let o = obj();
  if (!o || o.lock || t <= o.a || t >= (o.b ?? place().d))
    return toast("Seek inside the object interval");
  edit(() => {
    let n = clone(o);
    n.id = uid();
    if (n.children) n.children = copies(n.children);
    n.a = t;
    n.phase = (o.phase || 0) + t - o.a;
    o.b = t;
    objects().splice(objects().indexOf(o) + 1, 0, n);
    sel = [n.id];
  });
}
function addScene(kind = "blank") {
  let p = place(),
    q = blank(),
    s = def();
  if (kind !== "blank") {
    s = clone(scene());
    s.objects = copies(s.objects, kind === "art");
    if (kind === "full") Object.assign(q, clone(sliceMedia(p, 0, p.d)));
  }
  edit(() => {
    P.defs[q.ref] = s;
    P.seq.splice(++idx, 0, q);
    sel = [];
    phrase = [];
    t = 0;
  });
}
function reorder(i, j) {
  if (i === j) return;
  edit(() => {
    P.seq.splice(j, 0, P.seq.splice(i, 1)[0]);
    idx = j;
    sel = [];
    phrase = [];
    t = 0;
  });
}
function deleteScene() {
  let ids = selectedScenes();
  if (
    ids.some((i) => P.seq[i].parts.some((v) => v.src != null)) &&
    !confirm(
      "Delete selected scenes and their narration from the sequence? The original recording stays intact.",
    )
  )
    return;
  edit(() => {
    P.seq = P.seq.filter((p, i) => !ids.includes(i));
    if (!P.seq.length) {
      let p = blank();
      P.seq = [p];
      P.defs[p.ref] = def();
    }
    for (let ref of Object.keys(P.defs))
      if (!P.seq.some((p) => p.ref === ref)) delete P.defs[ref];
    idx = Math.min(ids[0], P.seq.length - 1);
    t = 0;
    sel = [];
    phrase = [];
  });
}
function endHold(p) {
  let last = p.parts.at(-1);
  return p.parts.length > 1 &&
    last.src == null &&
    (last.hold || p.parts.at(-2).src != null)
    ? last.d
    : 0;
}
function setHold(d) {
  let p = place(),
    old = endHold(p);
  if (!Number.isFinite(d) || d < 0 || d > 86400 || p.d - old + d < 0.01)
    return panels();
  if (d === old) return;
  edit(() => {
    if (old) p.parts.pop();
    if (d) p.parts.push({ src: null, d, hold: true });
    p.d = p.d - old + d;
    t = Math.min(t, p.d);
    walk(objects(), (o) => {
      if (o.a >= p.d) o.a = Math.max(0, p.d - 0.01);
      if (o.b != null) o.b = Math.min(o.b, p.d);
    });
  });
}
function duration(d) {
  if (!Number.isFinite(d) || d < 0.1 || d > 86400) return;
  let p = place();
  if (p.parts.some((x) => x.src != null))
    return toast("Drag a shared boundary or add a hold");
  edit(() => {
    let f = d / p.d;
    function retime(w) {
      w.a *= f;
      w.b *= f;
      w.members?.forEach(retime);
    }
    p.words.forEach(retime);
    walk(objects(), (o) => {
      o.a *= f;
      if (o.b != null) o.b *= f;
    });
    p.d = d;
    p.parts = [{ src: null, d }];
    t *= f;
    p.manual = true;
  });
}
function boundary(i, x, free) {
  let a = P.seq[i],
    b = P.seq[i + 1],
    both = join(a, b),
    v = snapTime(both, x, free);
  if (v < 0.04 || v > both.d - 0.04) return;
  edit(() => {
    let delta = v - a.d;
    Object.assign(a, sliceMedia(both, 0, v));
    Object.assign(b, sliceMedia(both, v, both.d));
    for (let p of [a, b])
      walk(scene(p).objects, (o) => {
        let off = p === b ? delta : 0;
        o.a = clamp(o.a - off, 0, p.d - 0.01);
        if (o.b != null) o.b = clamp(o.b - off, o.a + 0.01, p.d);
      });
    idx = i;
    t = a.d - 0.001;
    sel = [];
    phrase = [];
  });
}
function chooseScene(i, x = 0) {
  sceneSet = [i];
  sceneAnchor = i;
  stop();
  idx = i;
  t = x;
  sel = [];
  phrase = [];
  anchor = null;
  tool = "Select";
  refresh();
  $("nav" + idx)?.scrollIntoView({ block: "nearest" });
}
function seek(x) {
  x = clamp(x, 0, total() - 0.00001);
  let i = P.seq.findIndex((p, i) => x < start(i) + p.d);
  if (i !== idx) {
    sceneSet = [];
    idx = i;
    sel = [];
    phrase = [];
    nav();
    panels();
    timeline();
    $("nav" + idx)?.scrollIntoView({ block: "nearest" });
  }
  t = x - start(i);
  clock();
}
let transcriptAnchor = null;
function wordClick(i, j, e) {
  const w = P.seq[i].words[j],
    all = P.seq.flatMap((q) => q.words);
  if (e.altKey) {
    inlineWord(e.currentTarget, i, j, e);
    return;
  }
  if (playing || previewing) stop();
  if (e.shiftKey && all.includes(transcriptAnchor)) {
    let a = all.indexOf(transcriptAnchor),
      b = all.indexOf(w);
    phrase = all.slice(Math.min(a, b), Math.max(a, b) + 1);
  } else if (e.metaKey || e.ctrlKey) {
    phrase = phrase.includes(w)
      ? phrase.filter((v) => v !== w)
      : all.filter((v) => v === w || phrase.includes(v));
    transcriptAnchor = w;
  } else {
    phrase = w.expression
      ? all
          .filter((v) => v.expression === w.expression)
          .sort((a, b) => a.ordinal - b.ordinal)
      : [w];
    transcriptAnchor = w;
  }
  sel = [];
  nav();
  panels();
  timeline();
  paint();
}
function placeWordCaret(el, event) {
  if (!event) return;
  let range = document.caretRangeFromPoint?.(event.clientX, event.clientY);
  if (range && el.contains(range.startContainer)) {
    let selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }
}
function inlineWord(el, i, j, event = null) {
  if (!el || el.isContentEditable) return;
  const w = P.seq[i].words[j],
    old = w.text;
  let cancel = false;
  el.draggable = false;
  el.contentEditable = "plaintext-only";
  el.classList.add("editingWord");
  el.focus();
  placeWordCaret(el, event);
  el.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === "Enter" || e.key === "Escape") {
      e.preventDefault();
      cancel = e.key === "Escape";
      el.blur();
    }
  };
  el.onblur = () => {
    let value = el.textContent.trim();
    el.contentEditable = "false";
    if (!cancel && value && value !== old)
      edit(() => {
        w.text = value;
        phrase = [w];
      });
    else {
      nav();
      timeline();
    }
  };
}
function correct() {
  if (phrase.length !== 1)
    return toast("Select one word to edit, or merge consecutive words first.");
  const i = P.seq.findIndex((p) => p.words.includes(phrase[0])),
    j = P.seq[i]?.words.indexOf(phrase[0]);
  if (i < 0) return;
  const el = document.querySelector("#nav" + i + ' [data-word="' + j + '"]');
  inlineWord(el, i, j);
}
function clock() {
  if ($("splitAction"))
    $("splitAction").disabled =
      playing || idx !== selectedScenes()[0] || t <= 0 || t >= place().d;
  let x = start(idx) + t;
  if ($("clock")) $("clock").textContent = stamp(x) + " / " + stamp(total());
  if ($("needle")) {
    $("needle").style.left = x * tlZoom + "px";
    let r = $("rail");
    if (
      playing &&
      (x * tlZoom > r.scrollLeft + r.clientWidth || x * tlZoom < r.scrollLeft)
    )
      r.scrollLeft = x * tlZoom;
  }
  $("caption").textContent =
    previewing && captions
      ? place().words.find((w) => t >= w.a && t < w.b)?.text || ""
      : "";
}
function stop(keep = false) {
  cancelAnimationFrame(frame);
  for (let s of sources) s.stop();
  sources = [];
  playing = false;
  previewing = keep;
  if (P && $("commands")) sceneCommands();
  if ($("play")) {
    $("play").textContent = "Play";
    $("exit").hidden = !keep;
  }
  if (!keep && P && $("board")) {
    paint();
    clock();
  }
}
function play(
  a = start(idx) + t,
  b = scope === "Current scene" ? start(idx) + place().d : total(),
) {
  if (playing) {
    stop(true);
    return;
  }
  if (a >= b - 0.005) a = scope === "Current scene" ? start(idx) : 0;
  audioCtx.resume();
  playStart = a;
  playEnd = b;
  playOrigin = audioCtx.currentTime + 0.035;
  playing = previewing = true;
  sceneCommands();
  $("play").textContent = "Pause";
  $("exit").hidden = false;
  if (buffer && !muted)
    P.seq.forEach((p, i) => {
      let off = start(i);
      for (let c of p.parts) {
        let l = Math.max(off, a),
          r = Math.min(off + c.d, b);
        if (c.src != null && r > l) {
          let s = audioCtx.createBufferSource();
          s.buffer = buffer;
          s.connect(audioCtx.destination);
          s.start(playOrigin + l - a, c.src + l - off, r - l);
          sources.push(s);
        }
        off += c.d;
      }
    });
  tick();
}
function tick() {
  let x = playStart + Math.max(0, audioCtx.currentTime - playOrigin);
  if (x >= playEnd) {
    stop(true);
    if (loop) return play(playStart, playEnd);
    seek(playEnd - 0.0001);
    paint(t);
    return;
  }
  seek(x);
  paint(t);
  frame = requestAnimationFrame(tick);
}
function replay() {
  stop();
  let spans = phrase.map((w) => {
    let p = transcriptPosition(w);
    return [start(p.i) + p.a, start(p.i) + p.a + w.b - w.a];
  });
  play(
    Math.min(...spans.map((s) => s[0])),
    Math.max(...spans.map((s) => s[1])),
  );
}
function stamp(x) {
  return (
    Math.floor(x / 60)
      .toString()
      .padStart(2, "0") +
    ":" +
    (x % 60).toFixed(1).padStart(4, "0")
  );
}
function dragTime(e, fn) {
  e.preventDefault();
  e.stopPropagation();
  let left = $("strip").getBoundingClientRect().left;
  let line = $("needle");
  document.onpointermove = (m) => (line.style.left = m.clientX - left + "px");
  document.onpointerup = (m) => {
    document.onpointermove = document.onpointerup = null;
    fn((m.clientX - left) / tlZoom, m.altKey);
    clock();
  };
}
function interval(a, b, o = obj()) {
  let d = place().d;
  if (!o || o.lock) return;
  edit(() => {
    o.a = clamp(a, 0, d - 0.01);
    o.b = b == null ? null : clamp(b, o.a + 0.01, d);
    o.phase = 0;
    constrainAnimation(o, d);
  });
}
function timeline() {
  sceneCommands();
  if (!video()) return;
  let os = sel.length === 1 ? obj() : null,
    html = "",
    x = 0;
  for (let i = 0; i < total(); i += Math.max(1, Math.ceil(55 / tlZoom)))
    html +=
      '<small class="tick" style="left:' +
      i * tlZoom +
      'px">' +
      i +
      "s</small>";
  P.seq.forEach((p, i) => {
    let width = p.d * tlZoom;
    html +=
      '<div class="clip ' +
      (sceneSelected(i) ? "chosen" : "") +
      '" style="left:' +
      x +
      "px;width:" +
      width +
      'px" ' +
      dragAttrs(i) +
      ' onclick="markScene(' +
      i +
      ',event)"><img draggable=false src="' +
      thumbs[p.ref] +
      '">' +
      round(p.d) +
      "s</div>";
    p.words.forEach((w, j) => {
      html +=
        '<span tabindex=0 role=button draggable=true ondragstart="dragPhrase(event,' +
        i +
        "," +
        j +
        ')" oncontextmenu="phraseMenu(event,' +
        i +
        "," +
        j +
        ')" title="' +
        esc(w.text) +
        '" class="token ' +
        (phrase.includes(w) ? "lit " : "") +
        (w.expression ? "wordGrouped " : "") +
        (i === idx &&
        list().some((o) => o.ids?.some((id) => w.ids.includes(id)))
          ? "wordLinked"
          : "") +
        '" style="left:' +
        (x + w.a * tlZoom) +
        "px;width:" +
        Math.max(1, (w.b - w.a) * tlZoom - 3) +
        'px" onclick="wordClick(' +
        i +
        "," +
        j +
        ',event)">' +
        esc(w.text) +
        "</span>";
    });
    x += width;
    if (i < P.seq.length - 1)
      html +=
        '<i class="boundary" title="Drag boundary · Option for silence" style="left:' +
        (x - 4) +
        'px" onpointerdown="dragTime(event,(v,f)=>boundary(' +
        i +
        ",v-start(" +
        i +
        '),f))"></i>';
  });
  html += ranges();
  $("strip").style.width = x + "px";
  $("strip").style.height = 118 + list().length * 32 + "px";
  $("strip").innerHTML =
    html + '<div id="needle"></div><canvas id="wave"></canvas>';
  $("trackLabels").innerHTML =
    "<div>Scenes</div><div>" +
    (buffer ? "Audio" : "Estimated") +
    "</div><div>Transcription</div>" +
    list()
      .map((o) => "<div>" + esc(nameOf(o)) + "</div>")
      .join("");
  $("rail").onscroll = () => {
    $("trackLabels").scrollTop = $("rail").scrollTop;
  };
  waveform();
  clock();
}
function waveform() {
  let el = $("wave"),
    c = el.getContext("2d");
  el.width = Math.min(24000, total() * tlZoom);
  el.height = 28;
  el.style.width = "100%";
  if (!buffer) return;
  let data = buffer.getChannelData(0),
    r = el.width / total(),
    x = 0;
  c.fillStyle = "#50968d";
  for (let p of P.seq)
    for (let b of p.parts) {
      if (b.src != null)
        for (let i = 0; i < b.d * r; i++) {
          let k = Math.floor((b.src + i / r) * buffer.sampleRate),
            amp = 0;
          for (let j = 0; j < buffer.sampleRate / r; j += 5)
            amp = Math.max(amp, Math.abs(data[k + j] || 0));
          c.fillRect(x + i, 14 - amp * 13, 1, amp * 26);
        }
      x += r * b.d;
    }
}
