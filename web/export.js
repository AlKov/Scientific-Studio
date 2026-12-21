let opts, job, aborter, progressTimer;
function exportDialog() {
  opts = {
    fmt: video() ? "MP4" : "PDF",
    scope: sceneSet.length > 1 ? "Selected scenes" : "Current scene",
    size: "1080p",
    frame: "Composition",
  };
  show(
    "Export",
    '<div id="exportOptions"></div><div id="choices" hidden>' +
      checks() +
      '</div><label>Filename<input id="filename" value="' +
      esc(P.name) +
      '"></label><p id="warn"></p>' +
      btn("Render", "render()", "primary", "download"),
  );
  options();
  document
    .querySelectorAll(".dest")
    .forEach((el) => (el.checked = sceneSelected(+el.value)));
}
function option(k, v) {
  opts[k] = v;
  options();
}
function options() {
  let { fmt, scope } = opts;
  let choice = (label, k, arr) =>
    "<h4>" + label + "</h4>" + seg(arr, opts[k], "(v=>option('" + k + "',v))");
  $("exportOptions").innerHTML =
    choice("Format", "fmt", video() ? ["MP4", "PNG", "PDF"] : ["PNG", "PDF"]) +
    choice("Scope", "scope", [
      "Current scene",
      "Selected scenes",
      "Entire project",
    ]) +
    (fmt === "MP4"
      ? choice("Resolution", "size", ["720p", "1080p"]) +
        (buffer ? "" : "<p>Silent video · narration recommended</p>")
      : fmt === "PNG" && scope === "Current scene" && video()
        ? choice("Capture", "frame", ["Composition", "Playhead"])
        : "");
  $("choices").hidden = scope !== "Selected scenes";
  $("warn").textContent = P.seq.some(
    (p) => !scene(p).objects.some((o) => !o.hidden),
  )
    ? "Empty scenes will be retained. Merge them in the editor if needed."
    : "";
}
async function pcm(seq) {
  let samples = new Int16Array(
      Math.round(seq.reduce((a, p) => a + p.d, 0) * 16000),
    ),
    x = 0,
    data = buffer.getChannelData(0);
  for (let p of seq)
    for (let c of p.parts) {
      if (c.src != null)
        for (
          let i = Math.round(x * 16000);
          i < Math.round((x + c.d) * 16000);
          i++
        )
          samples[i] = clamp(
            (data[Math.round((c.src + i / 16000 - x) * buffer.sampleRate)] ||
              0) * 32767,
            -32768,
            32767,
          );
      x += c.d;
    }
  return dataURL(new Blob([samples]));
}
function cancel() {
  if (job) {
    api("job/" + job, {});
    aborter.abort();
    clearInterval(progressTimer);
    job = null;
  }
  $("modal").close();
}
async function render() {
  stop();
  let { fmt, scope, size, frame } = opts,
    seq =
      scope === "Entire project"
        ? P.seq
        : scope === "Current scene"
          ? [place()]
          : selected();
  if (!seq.length) return toast("Select at least one scene");
  let name = $("filename").value || "Studio",
    print = P.preset.startsWith("A"),
    mm = [P.w, P.h].map((x) => (print ? x / 4 : (x * 25.4) / 96)),
    width =
      fmt === "MP4"
        ? Math.max(
            2,
            Math.round(
              ((size === "720p" ? 720 : 1080) * P.w) / Math.min(P.h, P.w) / 2,
            ) * 2,
          )
        : print
          ? Math.round((mm[0] * 300) / 25.4)
          : P.w;
  if (width > 8200 || (width * width * P.h) / P.w > 42000000)
    return toast("Choose a smaller canvas or less extreme aspect ratio");
  job = uid();
  let key = job;
  aborter = new AbortController();
  show(
    "Rendering",
    '<progress id="progress" max="100"></progress>' + btn("Cancel", "cancel()"),
  );
  $("modal").querySelector("header button").onclick = cancel;
  $("modal").oncancel = cancel;
  try {
    let frames = [],
      elapsed = 0;
    for (let p of seq) {
      if (job !== key) return;
      if (fmt === "MP4") {
        let cuts = new Set([0, p.d]);
        walk(scene(p).objects, (o) => {
          cuts.add(o.a);
          if (o.b != null) cuts.add(o.b);
          if (o.animated) {
            let end = Math.min(
              o.a + o.duration - (o.phase || 0),
              o.b ?? p.d,
              p.d,
            );
            for (
              let k = Math.ceil((elapsed + o.a) * 30);
              k < (elapsed + end) * 30;
              k++
            )
              cuts.add(k / 30 - elapsed);
            if (end > o.a) cuts.add(end);
          }
        });
        let times = [...cuts]
          .filter((x) => x >= 0 && x <= p.d)
          .sort((a, b) => a - b);
        for (let i = 1; i < times.length; i++) {
          let first = Math.ceil((elapsed + times[i - 1]) * 30 - 1e-7),
            last = Math.ceil((elapsed + times[i]) * 30 - 1e-7);
          if (i % 5 === 0) {
            await new Promise((r) => setTimeout(r, 0));
            if (key !== job) return;
          }
          if (last > first)
            frames.push({
              img: raster(
                p,
                Math.max(times[i - 1], first / 30 - elapsed),
                width,
              ),
              n: last - first,
            });
        }
        elapsed += p.d;
      } else
        frames.push({
          img: raster(
            p,
            fmt === "PNG" && scope === "Current scene" && frame === "Playhead"
              ? t
              : null,
            width,
          ),
        });
      await new Promise((r) => setTimeout(r, 0));
    }
    if (job !== key) return;
    let audio = buffer && fmt === "MP4" ? await pcm(seq) : null;
    progressTimer = setInterval(async () => {
      let j = await api("job/" + key);
      if ($("progress") && j.progress != null) $("progress").value = j.progress;
    }, 300);
    let blob = await api(
      "render/" + key,
      { fmt, frames, mm, audio },
      true,
      aborter.signal,
    );
    download(
      blob,
      name +
        "." +
        (fmt === "PNG" && seq.length > 1 ? "zip" : fmt.toLowerCase()),
    );
    $("modal").close();
    toast(
      "Export ready · browser downloads · " +
        name +
        "." +
        (fmt === "PNG" && seq.length > 1 ? "zip" : fmt.toLowerCase()),
    );
  } catch (e) {
    if (job === key) {
      $("modal").close();
      toast(e.message);
    }
  } finally {
    if (job === key) {
      job = null;
      clearInterval(progressTimer);
      $("modal").oncancel = null;
    }
  }
}
