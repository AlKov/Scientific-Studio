const K = Konva;
let stage,
  layer,
  tr,
  scale = 1,
  nodes = {},
  clip = [],
  drawing,
  shape = "Rectangle",
  pan;
const list = () => objects().filter((o) => sel.includes(o.id)),
  editable = () => list().filter((o) => !o.lock),
  nameOf = (o) =>
    o.type === "Shape"
      ? o.shape
      : o.type === "Connector"
        ? "Arrow"
        : o.text || o.type;
function walk(os, fn) {
  for (let o of os) {
    fn(o);
    if (o.children) walk(o.children, fn);
  }
}
function base(type, x, y) {
  return {
    id: uid(),
    type,
    x,
    y,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    fill: "#a8e5da",
    stroke: prefs.stroke,
    weight: prefs.weight,
    dash: prefs.dash,
    end: prefs.end,
    animated: video() && prefs.animated,
    style: type === "Connector" ? "Draw along path" : "Fade in",
    duration: type === "Connector" ? 0.6 : 0.35,
    font: "Arial",
    size: 40,
    color: "#173c40",
    align: "left",
    position: "Below",
    a: video() ? clamp(t, 0, place().d - 0.001) : 0,
    b: null,
    anim: "None",
  };
}
function add(o) {
  if (video()) constrainAnimation(o, place().d);
  edit(() => {
    objects().push(o);
    sel = [o.id];
    tool = "Select";
  });
}
function label(text, x, y, w, words = [], boxHeight) {
  if (text)
    add({
      ...base("Text", x, y),
      text,
      w,
      boxHeight,
      ids: words.flatMap((v) => v.ids),
      a: video() ? (words[0]?.a ?? clamp(t, 0, place().d - 0.001)) : 0,
      anim: words.length ? "Reveal" : "None",
    });
}
function visible(o, time) {
  return (
    !o.hidden && (time == null || (time >= o.a && time < (o.b ?? Infinity)))
  );
}
function trans(o) {
  let { x, y, scaleX, scaleY, rotation, skewX, skewY } = o;
  return { x, y, scaleX, scaleY, rotation, skewX, skewY };
}
function makeNode(o, time) {
  let fraction = progressOf(o, time);
  let g = new K.Group({
    ...trans(o),
    opacity: o.opacity * (pathObject(o) ? 1 : fraction),
    visible: visible(o, time) && fraction > 0,
  });
  g.fraction = fraction;
  let style = drawStroke(o);
  if (o.children) compose(g, o.children, time);
  else if (o.points)
    g.add(
      new K.Line({
        ...style,
        points: trace(o.smooth ? smoothPoints(o.points) : o.points, fraction),
        hitStrokeWidth: 18,
      }),
    );
  else if (o.type === "Shape") {
    let a = { ...style, fill: o.fill || undefined, width: o.w, height: o.h };
    g.add(
      o.shape === "Hexagon"
        ? new K.Line({
            ...a,
            closed: true,
            points: [
              0,
              o.h / 2,
              o.w / 4,
              0,
              (3 * o.w) / 4,
              0,
              o.w,
              o.h / 2,
              (3 * o.w) / 4,
              o.h,
              o.w / 4,
              o.h,
            ],
          })
        : o.shape === "Ellipse"
          ? new K.Ellipse({
              ...a,
              x: o.w / 2,
              y: o.h / 2,
              radiusX: o.w / 2,
              radiusY: o.h / 2,
            })
          : o.shape === "Triangle"
            ? new K.Line({
                ...a,
                closed: true,
                points: [o.w / 2, 0, o.w, o.h, 0, o.h],
              })
            : new K.Rect(a),
    );
  } else if (o.type === "Connector") {
    g.add(
      new K.Arrow({
        ...style,
        fill: o.stroke,
        points: [0, 0, 1, 1],
        bezier: false,
        pointerLength: Math.max(14, o.weight * 2),
        pointerWidth: Math.max(12, o.weight * 1.8),
        pointerAtEnding: o.cap === "Arrow",
        hitStrokeWidth: 18,
      }),
      new K.Line(style),
      new K.Line(style),
    );
  } else {
    if (o.type === "Image")
      g.add(new K.Image({ image: images[o.asset], width: o.iw, height: o.ih }));
    if (o.type === "Text" || o.label) {
      let n = new K.Text({
        text: o.text,
        fontFamily: o.font,
        fontSize: o.size,
        fill: o.color,
        fontStyle: (o.bold ? "bold " : "") + (o.italic ? "italic" : ""),
        align: o.align,
        lineHeight: 1.2,
        width: o.w || undefined,
      });
      if (o.boxHeight && o.type === "Text") {
        g.overflow = n.height() > o.boxHeight + 0.01;
        n.height(o.boxHeight);
        g.clip({ x: 0, y: 0, width: o.w, height: o.boxHeight });
      }
      if (o.type === "Image") {
        let x = (o.iw - n.width()) / 2,
          y = (o.ih - n.height()) / 2;
        n.position(
          {
            Above: { x, y: -n.height() - 10 },
            Below: { x, y: o.ih + 10 },
            Left: { x: -n.width() - 10, y },
            Right: { x: o.iw + 10, y },
          }[o.position],
        );
      }
      g.add(n);
    }
  }
  return g;
}
function compose(parent, os, time) {
  let map = Object.create(null);
  for (let o of os) {
    let n = makeNode(o, time);
    parent.add(n);
    map[o.id] = n;
  }
  links(parent, os, map);
  return map;
}
function center(r) {
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}
function edge(r, q, oval) {
  let c = center(r),
    dx = q.x - c.x,
    dy = q.y - c.y,
    fx = (Math.abs(dx) * 2) / r.width,
    fy = (Math.abs(dy) * 2) / r.height,
    f = 1 / Math.max(0.00001, oval ? Math.hypot(fx, fy) : Math.max(fx, fy));
  return { x: c.x + dx * f, y: c.y + dy * f };
}
function links(parent, os, map) {
  for (let o of os.filter((x) => x.type === "Connector")) {
    let g = map[o.id],
      rect = (k) => map[k]?.getClientRect({ relativeTo: parent }),
      r = rect(o.from),
      s = rect(o.to),
      a = r ? center(r) : o.p,
      b = s ? center(s) : o.q;
    let m = { x: (a.x + b.x) / 2 + o.dx, y: (a.y + b.y) / 2 + o.dy };
    if (r) a = edge(r, m, map[o.from].children[0] instanceof K.Ellipse);
    if (s) b = edge(s, m, map[o.to].children[0] instanceof K.Ellipse);
    let u = g.getTransform().copy().invert(),
      [p, q, c] = [a, b, m].map((x) => u.point(x)),
      pathArgs = [g, o, p, c, q];
    route(...pathArgs);
    g.handles = [a, m, b];
  }
}
function raster(p, time, width) {
  let ratio = width / P.w,
    h = Math.round((P.h * ratio) / 2) * 2;
  let st = new K.Stage({
      container: document.createElement("div"),
      width,
      height: h,
    }),
    l = new K.Layer({ scaleX: ratio, scaleY: h / P.h });
  st.add(l);
  l.add(new K.Rect({ width: P.w, height: P.h, fill: scene(p).bg }));
  compose(l, scene(p).objects, time);
  let result = st.toDataURL();
  st.destroy();
  return result;
}
function mount() {
  stage?.destroy();
  stage = new K.Stage({ container: "board" });
  layer = new K.Layer();
  stage.add(layer);
  stage.on("mousedown", down);
  // Pen pointers may not generate mouse moves while drawing.
  stage.on("pointerdown", (e) => {
    if (e.evt.pointerType === "pen" && tool === "Pencil") {
      e.evt.preventDefault();
      down(e);
    }
  });
  stage.on("pointermove", (e) => {
    if (e.evt.pointerType === "pen" && drawing && tool === "Pencil") move();
  });
  stage.on("pointerup", (e) => {
    if (e.evt.pointerType === "pen" && drawing && tool === "Pencil") up();
  });
  stage.on("mousemove", move);
  stage.on("mouseup", up);
  stage.on("mouseleave", () => {
    if (drawing) {
      drawing.n.destroy();
      drawing = null;
      layer.draw();
    }
  });
  $("board").ondragover = (e) => {
    if (transfer) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
    }
  };
  $("board").ondrop = dropPhrase;
  $("viewport").onscroll = positionModes;
  fit();
}
function fit() {
  if (!$("board") || !P) return;
  let v = $("viewport");
  scale =
    Math.min((v.clientWidth - 68) / P.w, (v.clientHeight - 68) / P.h) * zoom;
  scale = Math.max(0.04, scale);
  stage.size({ width: P.w * scale, height: P.h * scale });
  layer.scale({ x: scale, y: scale });
  $("zoom").textContent = Math.round(scale * 100) + "%";
  paint();
}
let lastPaint;
function paint(time = null) {
  let key = time == null ? null : [idx, revision, scale, hideArt];
  if (key) {
    walk(objects(), (o) => key.push(visible(o, time), progressOf(o, time)));
    key = key.join("/");
    if (key === lastPaint) return;
  }
  lastPaint = key;
  layer.destroyChildren();
  $("board").style.background = scene().bg;
  nodes = compose(layer, objects(), time);
  if (time !== null) {
    $("modes")?.remove();
    $("quick")?.remove();
    layer.visible(!hideArt);
    layer.draw();
    return;
  }
  layer.visible(true);
  for (let o of objects()) {
    let n = nodes[o.id];
    n.draggable(!o.lock && tool === "Select" && o.type !== "Connector");
    n.on("dragstart", () => {
      $("quick")?.remove();
      $("modes")?.remove();
      checkpoint();
    })
      .on("dragmove", () => links(layer, objects(), nodes))
      .on("dragend", commitTransform);
    n.on("dblclick", () => {
      if (!o.lock && (o.type === "Text" || o.label)) editText(o);
    });
  }
  decorate();
  layer.draw();
  positionModes();
}
function decorate() {
  tr?.destroy();
  layer.find(".selectionEdge").forEach((n) => n.destroy());
  if (sel.length > 1)
    for (let o of editable().filter((o) => o.type === "Connector" && !o.hidden))
      layer.add(
        new K.Rect({
          ...nodes[o.id].getClientRect({ relativeTo: layer }),
          name: "selectionEdge",
          stroke: "#08766b",
          strokeWidth: 1 / scale,
          listening: false,
        }),
      );
  layer.find(".knob").forEach((n) => n.destroy());
  let os = editable().filter((o) => !o.hidden);
  if (os.length === 1 && os[0].type === "Connector") {
    let o = os[0],
      g = nodes[o.id];
    g.handles.forEach((p, i) => {
      if (i === 1 && !o.dx && !o.dy) return;
      let n = new K.Circle({
        ...p,
        name: "knob",
        radius: 7 / scale,
        fill: i === 1 ? "#7557cf" : "#08766b",
        stroke: "white",
        strokeWidth: 2 / scale,
        draggable: true,
      });
      layer.add(n);
      let initial;
      n.on("dragstart", () => {
        $("quick")?.remove();
        $("modes")?.remove();
        checkpoint();
        initial = [o.dx, o.dy];
      })
        .on("dragmove", () => {
          if (i === 1) {
            o.dx = initial[0] + n.x() - p.x;
            o.dy = initial[1] + n.y() - p.y;
          } else {
            o[i ? "to" : "from"] = target(n.position());
            o[i ? "q" : "p"] = n.position();
          }
          links(layer, objects(), nodes);
        })
        .on("dragend", () => {
          changed();
          refresh();
        });
    });
    return;
  }
  tr = new K.Transformer({
    rotateAnchorOffset: 23,
    anchorSize: 9,
    anchorCornerRadius: 2,
    borderStroke: "#08766b",
    anchorStroke: "#08766b",
    flipEnabled: false,
    enabledAnchors: os.some((o) => o.type === "Image")
      ? ["top-left", "top-right", "bottom-left", "bottom-right"]
      : undefined,
  });
  layer.add(tr);
  tr.nodes(os.filter((o) => o.type !== "Connector").map((o) => nodes[o.id]));
  tr.on("transformstart", checkpoint)
    .on("transform", () => links(layer, objects(), nodes))
    .on("transformend", commitTransform);
}
function commitTransform() {
  for (let o of editable()) {
    let n = nodes[o.id];
    Object.assign(o, trans(n.attrs));
    if (o.type === "Text" && o.w) {
      o.w = Math.max(15, o.w * o.scaleX);
      if (o.boxHeight) {
        o.boxHeight = Math.max(10, o.boxHeight * o.scaleY);
        o.scaleY = 1;
      }
      o.scaleX = 1;
    }
  }
  changed();
  refresh();
}
function editText(o) {
  typeOnBoard(o.x, o.y, o.w, o);
}
function pointer() {
  return layer.getRelativePointerPosition();
}
function target(p) {
  return [...objects()]
    .reverse()
    .find(
      (o) =>
        !o.hidden &&
        o.type !== "Connector" &&
        K.Util.haveIntersection(
          nodes[o.id].getClientRect({ relativeTo: layer }),
          { ...p, width: 1, height: 1 },
        ),
    )?.id;
}
function down(e) {
  if (
    drawing ||
    e.evt.altKey ||
    e.evt.button !== 0 ||
    playing ||
    e.target.name() === "knob" ||
    e.target.findAncestor("Transformer")
  )
    return;
  if (previewing) {
    stop();
    if (tool === "Select") {
      sel = [];
      sceneSet = [idx];
      sceneAnchor = idx;
      phrase = [];
      refresh();
      return;
    }
  }
  let p = pointer(),
    o = objects().find(
      (o) => nodes[o.id] === e.target || nodes[o.id].isAncestorOf(e.target),
    );
  if (tool === "Select") {
    if (!o || o.lock) {
      sceneSet = [idx];
      sceneAnchor = idx;
      let n = new K.Rect({
        ...p,
        stroke: "#007a72",
        strokeWidth: 1.5 / scale,
        fill: "#15b8a624",
        dash: [6 / scale, 3 / scale],
        listening: false,
      });
      drawing = { p, n };
      layer.add(n);
      sel = [];
      phrase = [];
    } else if (e.evt.shiftKey)
      sel = sel.includes(o.id) ? sel.filter((k) => k !== o.id) : [...sel, o.id];
    else if (!sel.includes(o.id)) sel = [o.id];
    decorate();
    panels();
    timeline();
    nav();
    return;
  }
  if (tool === "Text") {
    e.evt.preventDefault();
    typeOnBoard(p.x, p.y);
    return;
  }
  if (tool === "Pencil") {
    drawing = {
      p,
      n: new K.Line({ ...drawStroke(prefs), points: [p.x, p.y] }),
    };
    layer.add(drawing.n);
    return;
  }
  drawing = {
    p,
    n:
      tool === "Connector"
        ? new K.Line({ stroke: "#14776c", strokeWidth: 3 })
        : new K.Rect({ ...p, stroke: "#14776c", dash: [6, 4] }),
  };
  layer.add(drawing.n);
}
function move() {
  if (!drawing) return;
  let { p, n } = drawing,
    q = pointer();
  if (tool === "Pencil") {
    n.points([...n.points(), q.x, q.y]);
    return;
  }
  if (tool === "Connector") n.points([p.x, p.y, q.x, q.y]);
  else n.size({ width: q.x - p.x, height: q.y - p.y });
}
function up() {
  if (!drawing) return;
  let { p, n } = drawing,
    q = pointer();
  drawing = null;
  let points = tool === "Pencil" ? n.points() : null;
  n.destroy();
  if (tool === "Select") {
    let rect = {
      x: Math.min(p.x, q.x),
      y: Math.min(p.y, q.y),
      width: Math.abs(q.x - p.x),
      height: Math.abs(q.y - p.y),
    };
    if (Math.max(rect.width, rect.height) * scale > 3)
      sel = objects()
        .filter(
          (o) =>
            !o.lock &&
            !o.hidden &&
            K.Util.haveIntersection(
              rect,
              nodes[o.id].getClientRect({ relativeTo: layer }),
            ),
        )
        .map((o) => o.id);
    refresh();
    return;
  }
  if (points) {
    points.push(q.x, q.y);
    add({
      ...base("Shape", p.x, p.y),
      shape: "Freehand path",
      smooth: smoothPen,
      points: points.map((v, i) => v - (i % 2 ? p.y : p.x)),
      style: "Draw along path",
      duration: 0.6,
    });
    return;
  }
  let x = Math.min(p.x, q.x),
    y = Math.min(p.y, q.y),
    w = Math.abs(q.x - p.x),
    h = Math.abs(q.y - p.y);
  if (tool === "Text box" && w > 5 && h > 5) typeOnBoard(x, y, w, null, h);
  if (tool === "Shape")
    add({ ...base("Shape", x, y), shape, w: w || 200, h: h || 140 });
  if (tool === "Connector")
    add({
      ...base("Connector", 0, 0),
      from: target(p),
      to: target(q),
      p,
      q,
      dx: 0,
      dy: 0,
      cap: prefs.cap,
    });
}
function setProp(k, v) {
  edit(() =>
    editable().forEach((o) => {
      o[k] = v;
      if (k === "animated" || k === "duration") {
        o.phase = 0;
        constrainAnimation(o, place().d);
      }
    }),
  );
}
function remove() {
  let endpoints = new Map(
    objects()
      .filter((o) => o.type === "Connector")
      .map((o) => [o, nodes[o.id].handles]),
  );
  edit(() => {
    for (let [o, [a, m, b]] of endpoints) {
      if (sel.includes(o.from)) {
        o.p = a;
        o.from = null;
      }
      if (sel.includes(o.to)) {
        o.q = b;
        o.to = null;
      }
    }
    scene().objects = objects().filter((o) => !editable().includes(o));
    sel = [];
  });
}
function order(i, j) {
  edit(() =>
    objects().splice(
      clamp(j, 0, objects().length - 1),
      0,
      objects().splice(i, 1)[0],
    ),
  );
}
function copies(os, reset = false) {
  let out = clone(os),
    ids = new Map();
  walk(out, (o) => {
    ids.set(o.id, (o.id = uid()));
    if (reset) {
      o.a = 0;
      o.b = null;
      o.anim = "None";
      o.phase = 0;
      o.ids = [];
    }
  });
  walk(out, (o) => {
    o.from = ids.get(o.from);
    o.to = ids.get(o.to);
  });
  return out;
}
function copy() {
  clip = clone(list());
  panels();
  for (let o of clip)
    if (o.type === "Connector") [o.p, , o.q] = nodes[o.id].handles;
}
function paste(dest = [place()], back = false) {
  if (!clip.length) return;
  edit(() => {
    for (let p of dest) {
      let os = copies(clip, true);
      scene(p).objects[back ? "unshift" : "push"](...os);
      if (p === place()) sel = os.map((o) => o.id);
    }
  });
}
function group() {
  let os = editable();
  if (!os.length) return;
  if (
    os.length > 1 &&
    objects().some(
      (o) =>
        o.type === "Connector" &&
        [o.from, o.to].some(
          (id) => id && sel.includes(id) !== sel.includes(o.id),
        ),
    )
  )
    return toast(
      "Include the arrow and both connected objects before grouping.",
    );
  if (os.length === 1 && os[0].children) {
    let g = os[0],
      mat = nodes[g.id].getTransform().copy();
    edit(() => {
      for (let o of g.children) {
        let n = makeNode(o, null),
          m = mat.copy().multiply(n.getTransform()).decompose();
        if (o.type === "Connector") {
          o.p = mat.point(o.p);
          o.q = mat.point(o.q);
          let v = mat.point({ x: o.dx, y: o.dy });
          o.dx = v.x - mat.getX();
          o.dy = v.y - mat.getY();
        } else Object.assign(o, m);
        o.opacity *= g.opacity;
        o.a = Math.max(o.a, g.a);
        if (g.b != null) o.b = Math.min(g.b, o.b ?? Infinity);
      }
      objects().splice(objects().indexOf(g), 1, ...g.children);
      sel = g.children.map((o) => o.id);
    });
  } else if (os.length > 1)
    edit(() => {
      let g = { ...base("Group", 0, 0), children: os };
      scene().objects = objects()
        .filter((o) => !os.includes(o))
        .concat(g);
      sel = [g.id];
    });
}
function align(dir) {
  let os = editable().filter((o) => o.type !== "Connector"),
    rs = os.map((o) => nodes[o.id].getClientRect({ relativeTo: layer })),
    k = ["Left", "Center", "Right"].includes(dir) ? "x" : "y",
    s = k === "x" ? "width" : "height",
    f = ["Right", "Bottom"].includes(dir)
      ? 1
      : ["Center", "Middle"].includes(dir)
        ? 0.5
        : 0;
  let a = Math.min(...rs.map((r) => r[k])),
    b = Math.max(...rs.map((r) => r[k] + r[s]));
  edit(() =>
    os.forEach((o, i) => (o[k] += a + (b - a) * f - rs[i][k] - rs[i][s] * f)),
  );
}
