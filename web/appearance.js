let shapeOpen = false;
const shapeIcons = {
  Rectangle: "rectangle-horizontal",
  Ellipse: "circle",
  Triangle: "triangle",
  Hexagon: "hexagon",
};
let smoothPen = true;
function shapeChoices() {
  return shapeOpen
    ? '<div id="flyout">' +
        Object.entries(shapeIcons)
          .map(([s, i]) => ib(i, s, "pickShape('" + s + "')", s === shape))
          .join("") +
        "</div>"
    : "";
}
// Simplify a derived polyline. Preserve raw samples and both recorded endpoints.
function smoothPoints(raw) {
  if (raw.length <= 4) return raw;
  let keep = new Set([0, raw.length - 2]),
    stack = [[0, raw.length - 2]];
  while (stack.length) {
    let [a, b] = stack.pop(),
      x = raw[a],
      y = raw[a + 1],
      dx = raw[b] - x,
      dy = raw[b + 1] - y,
      best = 4,
      k;
    for (let i = a + 2; i < b; i += 2) {
      let u = raw[i] - x,
        v = raw[i + 1] - y,
        t = clamp((u * dx + v * dy) / (dx * dx + dy * dy || 1), 0, 1);
      let d = (u - t * dx) ** 2 + (v - t * dy) ** 2;
      if (d > best) {
        best = d;
        k = i;
      }
    }
    if (k) {
      keep.add(k);
      stack.push([a, k], [k, b]);
    }
  }
  let pts = [...keep].sort((a, b) => a - b).flatMap((i) => raw.slice(i, i + 2));
  let copy = pts.slice();
  for (let i = 2; i < pts.length - 2; i++)
    pts[i] = 0.9 * pts[i] + 0.05 * (copy[i - 2] + copy[i + 2]);

  return pts;
}
const pathObject = (o) => o.type === "Connector" || o.shape === "Freehand path";
function constrainAnimation(o, d) {
  if (o.animated && !o.phase)
    o.duration = clamp(o.duration, 0.001, Math.max(0.001, (o.b ?? d) - o.a));
}
function progressOf(o, time) {
  if (time == null || !o.animated) return 1;
  return clamp(
    (time - o.a + (o.phase || 0)) / Math.max(0.001, o.duration),
    0,
    1,
  );
}
function trace(points, f) {
  if (f >= 1) return points;
  let lengths = [],
    total = 0;
  for (let i = 2; i < points.length; i += 2) {
    let len = Math.hypot(
      points[i] - points[i - 2],
      points[i + 1] - points[i - 1],
    );
    lengths.push(len);
    total += len;
  }
  let left = f * total,
    out = points.slice(0, 2);
  for (let j = 0; j < lengths.length; j++) {
    let i = 2 * j,
      len = lengths[j];
    if (left < len) {
      for (let k = i; k <= i + 1; k++)
        out.push(points[k] + ((points[k + 2] - points[k]) * left) / len);
      break;
    }
    out.push(points[i + 2], points[i + 3]);
    left -= len;
  }
  return out;
}
function route(g, o, p, c, q) {
  let a = [],
    f = g.fraction ?? 1;
  for (let i = 0; i <= 50; i++) {
    let t = i / 50,
      u = 1 - t;
    for (let k of ["x", "y"])
      a.push(p[k] * u ** 3 + 3 * c[k] * u * t + q[k] * t ** 3);
  }
  let pts = trace(a, f),
    left = o.direction !== "Right" && !!o.direction,
    right = o.direction !== "Left";
  g.children[0].setAttrs({
    points: pts,
    pointerAtBeginning: left && o.cap === "Arrow",
    pointerAtEnding: right && o.cap === "Arrow",
  });
  function end(n, i, j, on) {
    let angle = Math.atan2(pts[j + 1] - pts[i + 1], pts[j] - pts[i]),
      r = Math.max(13, o.weight * 1.6),
      x = r * Math.sin(angle),
      y = r * Math.cos(angle);
    g.children[n].setAttrs({
      visible: o.cap === "Inhibit" && on,
      dash: [],
      points: [pts[i] - x, pts[i + 1] + y, pts[i] + x, pts[i + 1] - y],
    });
  }
  end(1, pts.length - 2, pts.length - 4, right);
  end(2, 0, 2, left);
}
function drawStroke(o) {
  let unit = Math.max(1, o.weight);
  return {
    stroke: o.stroke,
    strokeWidth: o.weight,
    lineCap: o.end || "round",
    lineJoin: "round",
    dash:
      o.dash === "Solid"
        ? []
        : [
            o.dashLength ?? (o.dash === "Dotted" ? 0.1 : unit * 3),
            o.gap ?? unit * 2,
          ],
  };
}
function appearance(o) {
  const row = (opts, key, fn) =>
    '<div class="row">' +
    opts
      .map(
        ([name, symbol]) =>
          '<button title="' +
          name +
          '" aria-label="' +
          name +
          '" class="' +
          ((o[key] ?? (key === "direction" ? "Right" : "")) === name
            ? "active"
            : "") +
          '" onclick="' +
          esc(fn(name)) +
          '">' +
          symbol +
          "</button>",
      )
      .join("") +
    "</div>";
  let body =
    '<h4>Appearance</h4><div class="row">' +
    color("Stroke", "stroke", o.stroke) +
    '<label>px<input aria-label="Stroke weight" type=number step=1 min=1 max=200 value="' +
    o.weight +
    '" onchange="setProp(\'weight\',clamp(+this.value,1,200))"></label></div>';
  if (o.type === "Connector")
    body += row(
      [
        ["Line", "━━"],
        ["Arrow", "⟶"],
        ["Inhibit", "⊣"],
      ],
      "cap",
      (v) => prop("cap", v),
    );
  body += row(
    [
      ["Solid", "━━"],
      ["Dashed", "╍╍"],
      ["Dotted", "•••"],
    ],
    "dash",
    (v) => prop("dash", v),
  );
  if (o.dash !== "Solid") {
    let [a, b] = drawStroke(o).dash;
    body +=
      num("Dash length", a, "setProp('dashLength',Math.max(.1,+this.value))") +
      num("Gap", b, "setProp('gap',Math.max(.1,+this.value))");
  }
  if (o.type === "Connector") {
    if (o.cap !== "Line")
      body += row(
        [
          ["Left", o.cap === "Arrow" ? "⟵" : "⊢"],
          ["Right", o.cap === "Arrow" ? "⟶" : "⊣"],
          ["Both", o.cap === "Arrow" ? "⟷" : "⊢⊣"],
        ],
        "direction",
        (v) => prop("direction", v),
      );
    body += `<label>Curved<input id=curve type=checkbox role=switch ${o.dx || o.dy ? "checked" : ""} onchange="bend(this.checked)"></label>`;
  } else if (o.points) {
    body += `<label>Smoothing<input id=smoothing type=checkbox role=switch ${o.smooth ? "checked" : ""} onchange="setProp('smooth',this.checked)"></label>`;
  } else if (!o.points)
    body += color("Fill", "fill", o.fill) + btn("No fill", prop("fill", null));
  return body;
}
function bend(v) {
  let o = obj(),
    [p, , q] = nodes[o.id].handles;
  edit(() => {
    if (!v) o.lastCurve = [o.dx, o.dy];
    [o.dx, o.dy] = v
      ? o.lastCurve || [(q.y - p.y) * 0.28, (p.x - q.x) * 0.28]
      : [0, 0];
  });
}
function visibilityPanel(o) {
  let len = (o.b ?? place().d) - o.a;
  return (
    "<h4>On timeline</h4>" +
    num("Start position · s", o.a, "interval(+this.value,obj().b)") +
    "<div>End position</div>" +
    seg(
      ["Scene end", "Custom"],
      o.b == null ? "Scene end" : "Custom",
      "until",
    ) +
    (o.b != null
      ? num("Custom end · s", o.b, "interval(obj().a,+this.value)")
      : "") +
    "<label>Animation<input id=animated role=switch type=checkbox " +
    (o.animated ? "checked" : "") +
    " onchange=\"setProp('animated',this.checked)\"></label>" +
    (o.animated
      ? "<small>Style · " +
        (pathObject(o) ? "Draw along path" : "Fade in") +
        "</small>" +
        num(
          "Duration · s",
          Math.min(len, o.duration),
          "setProp('duration',clamp(+this.value,.001,(obj().b??place().d)-obj().a))",
          0.001,
          len,
        )
      : "")
  );
}
function positionModes() {
  $("quick")?.remove();
  $("modes")?.remove();
  let o = obj();
  if (
    $("onCanvas") ||
    !o ||
    o.lock ||
    o.hidden ||
    sel.length !== 1 ||
    !["Image", "Text"].includes(o.type) ||
    previewing ||
    !nodes[o.id]
  )
    return;
  let r = nodes[o.id].getClientRect(),
    b = $("board").getBoundingClientRect(),
    v = $("viewport").getBoundingClientRect();
  let box = document.createElement("div");
  box.id = "modes";
  box.className = "popover";
  box.innerHTML = ["Text", "Image", "Image + label"]
    .map((s, i) =>
      btn(
        s,
        "represent('" + s + "')",
        i === (o.type === "Text" ? 0 : o.label ? 2 : 1) ? "active" : "",
        ["type", "image", "tag"][i],
      ),
    )
    .join("");
  $("center").append(box);
  box.style.left =
    clamp(b.left + r.x, v.left + 3, v.right - box.offsetWidth - 3) + "px";
  box.style.top =
    clamp(
      b.top + r.y - v.top > 65 ? b.top + r.y - 65 : b.top + r.y + r.height + 15,
      v.top + 3,
      v.bottom - box.offsetHeight - 3,
    ) + "px";
}
function typeOnBoard(x, y, w, o, h = o?.boxHeight) {
  let area = document.createElement("textarea"),
    style = o || base("Text", x, y);
  let n = o && nodes[o.id].findOne("Text"),
    m = n?.getAbsoluteTransform().getMatrix() || [
      scale,
      0,
      0,
      scale,
      x * scale,
      y * scale,
    ];
  if (n) {
    n.hide();
    layer.draw();
  }
  $("quick")?.remove();
  $("modes")?.remove();
  area.id = "onCanvas";
  area.setAttribute("aria-label", "Edit canvas text");
  area.value = o?.text || "";
  area.style.cssText =
    "position:absolute;left:0;top:0;transform-origin:top left;transform:matrix(" +
    m.join(",") +
    ");padding:0;background:transparent;border:0;border-radius:0;caret-color:currentColor;outline:none;overflow:hidden;resize:none;line-height:1.2;font-family:" +
    style.font +
    ";font-size:" +
    style.size +
    "px;color:" +
    style.color +
    ";font-weight:" +
    (style.bold ? "bold" : "normal") +
    ";font-style:" +
    (style.italic ? "italic" : "normal") +
    ";text-align:" +
    style.align;
  if (w) area.style.outline = "2px solid teal";
  $("board").append(area);
  area.oninput = () => {
    area.style.width =
      (w ||
        Math.max(
          140,
          area.value
            .split("\n")
            .reduce(
              (m, s) => Math.max(m, (s.length + 2) * style.size * 0.8),
              0,
            ),
        )) + "px";
    area.style.height = "1px";
    area.style.height =
      (h || Math.max(style.size * 1.4, area.scrollHeight + 4)) + "px";
    if (h) {
      area.style.overflowY = "auto";
      area.style.outlineColor = area.scrollHeight > h + 1 ? "#bc461b" : "teal";
    }
  };
  area.oninput();
  area.focus();
  area.select();
  let cancel = false;
  area.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === "Escape") {
      cancel = true;
      area.blur();
    } else if (
      e.key === "Enter" &&
      (e.metaKey || e.ctrlKey || (!w && !e.shiftKey))
    ) {
      e.preventDefault();
      area.blur();
    }
  };
  area.onblur = () => {
    area.remove();
    if (cancel || !area.value.trim()) {
      paint();
      panels();
      return;
    }
    if (o) edit(() => (o.text = area.value));
    else label(area.value, x, y, w, [], h);
  };
}
