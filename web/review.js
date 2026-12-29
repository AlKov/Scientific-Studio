/* Narration review: source-token edits and script drafts are separate from audio. */
const sectionKinds = ["intro", "main", "outro"];
const sectionNames = ["Introduction", "Mechanism of action", "Outro"];
let reviewSelection = [],
  reviewAnchor = null,
  reviewRequest = null,
  reviewMessage = "";
let reviewPast = [],
  reviewFuture = [];
const review = () => P.review;
const reviewing = () => !!$("review");
const shownCards = () =>
  review().draftActive && review().draft ? review().draft : review().cards;
const cardText = (c) =>
  c.words ? c.words.map((w) => w.text).join(" ") : c.text;
function seedReview(seq) {
  let offset = 0;
  let cards = seq
    .map((p) => {
      let c = {
        id: uid(),
        kind: "main",
        attention: "none",
        words: p.words.map((w) => ({
          ...clone(w),
          id: String(w.id ?? w.ids?.[0] ?? uid()),
          a: w.a + offset,
          b: w.b + offset,
        })),
      };
      offset += p.d;
      return c;
    })
    .filter((c) => c.words.length);
  return {
    pending: true,
    cards,
    duration: offset,
    corrections: [],
    draft: null,
    draftActive: false,
    headings: [...sectionNames],
  };
}
function reviewEdit(fn) {
  reviewPast.push(clone(review()));
  if (reviewPast.length > 40) reviewPast.shift();
  reviewFuture = [];
  fn();
  reviewSelection = [];
  reviewAnchor = null;
  changed();
  renderReview();
}
function reviewUndo(redo = false) {
  const from = redo ? reviewFuture : reviewPast,
    to = redo ? reviewPast : reviewFuture;
  if (!from.length) return;
  to.push(clone(review()));
  P.review = from.pop();
  reviewSelection = [];
  reviewAnchor = null;
  changed();
  renderReview();
}
function openReview() {
  stop();
  observer?.disconnect();
  stage?.destroy();
  if (!P.review) {
    if (!P.seq.some((p) => p.words.length)) return editor();
    P.review = seedReview(P.seq);
    P.review.pending = false;
    // For previously edited projects, never infer recorded alignment from a flattened edit map.
    P.review.existing = true;
    changed();
  }
  reviewSelection = [];
  reviewAnchor = null;
  reviewPast = [];
  reviewFuture = [];
  renderReview();
}
function renderReview() {
  if (!P?.review) return;
  const r = review(),
    cards = shownCards(),
    draft = r.draftActive && r.draft;
  const pending = r.corrections.filter((c) => c.status === "pending");
  $("app").innerHTML = `<div id="review"><header class="top reviewTop">
    ${ib("orbit", "Projects", "home()")}<b>${esc(P.name)}</b><small id="state">${dirty ? "Unsaved" : "Saved"}</small>
    ${ib("undo-2", "Undo review edit", "reviewUndo()")}${ib("redo-2", "Redo review edit", "reviewUndo(true)")}${btn("Save", "save()")}
    <div class="grow"></div>${btn("Settings", "globalSettings()")}${btn("DeepSeek settings", "narrationSettings()")}
    ${!r.pending ? btn("Return to editor", "returnEditor()") : ""}
    ${btn("Create video", "createFromReview()", "primary", "arrow-right")}</header>
    <div class="reviewActions"><div><h2>Narration Studio</h2><small>${draft ? "Revised script · audio timing not yet generated" : "Source transcript · timing preserved"}</small></div>
    <div class="grow"></div>${r.draft ? seg(["Recorded", "Revised"], draft ? "Revised" : "Recorded", "reviewVersion") : ""}
    ${!draft ? btn("Analyze", "analyzeReview()", "", "sparkles") : ""}
    ${btn("Regenerate script", "rewriteDialog('all')", "", "refresh-cw")}
    ${reviewRequest ? btn("Cancel request", "cancelReviewRequest()") : ""}</div>
    <div class="reviewStatus" role="status">${esc(reviewMessage)}</div>
    <div class="reviewColumns">${sectionKinds
      .map(
        (
          kind,
          k,
        ) => `<section class="reviewColumn"><header><b>${esc(r.headings?.[k] || sectionNames[k])}</b><div class="grow"></div>
      ${ib("pencil", "Edit section heading", "renameReviewSection(" + k + ")")}
      ${ib("refresh-cw", "Regenerate section", "rewriteDialog('section'," + k + ")")}</header>
      <div class="reviewCards">${cards.map((c, i) => (c.kind === kind ? reviewCard(c, i, draft) : "")).join("") || '<p class="emptyReview">No slides in this section</p>'}</div></section>`,
      )
      .join("")}</div>
    <section class="correctionTray"><header><b>Suggested corrections</b><small>${pending.length} pending</small><div class="grow"></div>
      ${pending.length ? btn("Approve all", "approveCorrections()", "primary") : ""}</header>
      <div class="correctionChips">${
        pending
          .map(
            (
              c,
            ) => `<div class="correctionChip"><button onclick="locateCorrection('${esc(c.id)}')">${esc(c.original)} → ${esc(c.suggested)}</button>
      ${ib("check", "Accept correction", "approveCorrections('" + c.id + "')")}${ib("x", "Dismiss correction", "dismissCorrection('" + c.id + "')")}</div>`,
          )
          .join("") || "<small>No pending suggestions</small>"
      }</div></section>
    <footer><small>${cards.length} slides · ${cards.reduce((n, c) => n + cardText(c).split(/\s+/u).filter(Boolean).length, 0)} words · ${cards.filter((c) => c.attention !== "none" && !c.reviewed).length} scientific flags</small><div class="grow"></div>
    ${draft ? "<small>Revised words have estimated timing only until voiceover is generated.</small>" : ""}</footer></div>`;
}
function reviewCard(c, i, draft) {
  const flagged = c.attention !== "none" && !c.reviewed;
  return `<article class="reviewCard ${flagged ? "flag-" + c.attention : ""}"><header><b>Scene ${String(i + 1).padStart(2, "0")}</b>
  <div class="grow"></div>
  ${ib("pencil", "Edit slide script", "editReviewScript(" + i + ")")}
  ${ib("refresh-cw", "Regenerate slide", "rewriteDialog('slide'," + i + ")")}
  ${ib("scissors", "Split before selected word", "splitReviewCard(" + i + ")")}
  ${i < shownCards().length - 1 && shownCards()[i + 1].kind === c.kind ? ib("merge", "Merge with next slide", "mergeReviewCards(" + i + ")") : ""}</header>
  ${flagged ? `<div class="attention">${icon("triangle-alert")} ${c.attention === "red" ? "Priority scientific review" : "Needs scientific review"} ${btn("Mark reviewed", "markReview(" + i + ")")}</div>` : ""}
  ${draft ? `<p class="draftText">${esc(c.text)}</p>` : `<div class="reviewWords" role="group" aria-label="Transcription">${c.words.map((w, j) => `<span tabindex="0" class="wordIsland ${reviewSelection.includes(w.id) ? "lit" : ""} ${w.expression ? "wordGrouped" : ""}" onclick="reviewWordClick(event,${i},${j})" ondblclick="reviewInline(this,${i},${j})" onkeydown="if(event.key==='Enter'){event.preventDefault();reviewInline(this,${i},${j})}">${esc(w.text)}</span>`).join(" ")}</div>`}
  <div class="reviewCardFoot"><label>Section <select aria-label="Move slide to section" onchange="moveReviewSection(${i},this.value)">${sectionKinds.map((kind, k) => `<option value="${kind}" ${kind === c.kind ? "selected" : ""}>${esc(review().headings?.[k] || sectionNames[k])}</option>`).join("")}</select></label>
  ${!draft && reviewSelection.some((id) => c.words.some((w) => w.id === id)) ? `<div class="row">${btn("Group", "reviewGroup()")}${btn("Ungroup", "reviewGroup(true)")}${btn("Merge words", "reviewMergeWords()")}</div>` : ""}</div></article>`;
}
function reviewVersion(v) {
  review().draftActive = v === "Revised";
  reviewSelection = [];
  changed();
  renderReview();
}
function returnEditor() {
  cancelReviewRequest();
  editor();
}
function renameReviewSection(k) {
  const title = prompt("Section heading", review().headings[k]);
  if (title?.trim()) reviewEdit(() => (review().headings[k] = title.trim()));
}
function markReview(i) {
  reviewEdit(() => (shownCards()[i].reviewed = true));
}
function moveReviewSection(i, kind) {
  const cs = shownCards(),
    rank = sectionKinds.indexOf(kind);
  if (
    rank < 0 ||
    (i > 0 && sectionKinds.indexOf(cs[i - 1].kind) > rank) ||
    (i + 1 < cs.length && sectionKinds.indexOf(cs[i + 1].kind) < rank)
  ) {
    toast("Move adjacent section boundaries in narrative order.");
    renderReview();
    return;
  }
  reviewEdit(() => (cs[i].kind = kind));
}
function reviewWordClick(e, i, j) {
  if (e.altKey) {
    reviewInline(e.currentTarget, i, j, e);
    return;
  }
  const w = shownCards()[i].words[j],
    all = shownCards().flatMap((c) => c.words || []);
  if (e.shiftKey && reviewAnchor) {
    let a = all.findIndex((v) => v.id === reviewAnchor),
      b = all.indexOf(w);
    reviewSelection = all
      .slice(Math.min(a, b), Math.max(a, b) + 1)
      .map((v) => v.id);
  } else if (e.metaKey || e.ctrlKey) {
    reviewSelection = reviewSelection.includes(w.id)
      ? reviewSelection.filter((x) => x !== w.id)
      : [...reviewSelection, w.id];
    reviewAnchor = w.id;
  } else {
    reviewSelection = w.expression
      ? all.filter((v) => v.expression === w.expression).map((v) => v.id)
      : [w.id];
    reviewAnchor = w.id;
  }
  renderReview();
}
function reviewInline(el, i, j, event = null) {
  if (el.isContentEditable) return;
  const w = shownCards()[i].words[j],
    old = w.text;
  el.contentEditable = "plaintext-only";
  el.classList.add("editingWord");
  el.focus();
  placeWordCaret(el, event);
  let cancel = false;
  el.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === "Enter" || e.key === "Escape") {
      e.preventDefault();
      cancel = e.key === "Escape";
      el.blur();
    }
  };
  el.onblur = () => {
    const text = el.textContent.trim();
    el.contentEditable = "false";
    if (!cancel && text && text !== old) reviewEdit(() => (w.text = text));
    else renderReview();
  };
}
function reviewSelected() {
  const all = shownCards().flatMap((c) => c.words || []),
    picked = all.filter((w) => reviewSelection.includes(w.id));
  if (
    !picked.length ||
    picked.some((w, i) => all.indexOf(w) !== all.indexOf(picked[0]) + i)
  )
    return null;
  return picked;
}
function reviewGroup(undo = false) {
  const picked = reviewSelected();
  if (!picked || (!undo && picked.length < 2))
    return toast("Select consecutive words.");
  reviewEdit(() => {
    if (undo) {
      const ids = new Set(picked.map((w) => w.expression).filter(Boolean));
      shownCards()
        .flatMap((c) => c.words || [])
        .forEach((w) => {
          if (ids.has(w.expression)) {
            delete w.expression;
            delete w.ordinal;
          }
        });
    } else {
      const id = uid();
      picked.forEach((w, j) => {
        w.expression = id;
        w.ordinal = j;
      });
    }
  });
}
function mergeTokens(words, text) {
  const first = words[0],
    last = words.at(-1);
  const merged = {
    ...first,
    text,
    b: last.b,
    br: last.br,
    ids: words.flatMap((w) => w.ids || [w.id]),
  };
  delete merged.expression;
  delete merged.ordinal;
  delete merged.members;
  return merged;
}
function reviewMergeWords() {
  const picked = reviewSelected(),
    card = shownCards().find((c) => c.words?.includes(picked?.[0]));
  if (
    !picked ||
    picked.length < 2 ||
    !picked.every((w) => card?.words.includes(w))
  )
    return toast("Select consecutive words within a slide.");
  reviewEdit(() =>
    card.words.splice(
      card.words.indexOf(picked[0]),
      picked.length,
      mergeTokens(picked, picked.map((w) => w.text).join("")),
    ),
  );
}
function splitReviewCard(i) {
  const cs = shownCards(),
    c = cs[i];
  if (!c.words) {
    let text = prompt(
      "Text for the second slide (exact ending of this slide)",
      "",
    );
    if (!text?.trim() || !c.text.endsWith(text) || text === c.text)
      return toast("Enter a valid ending of the slide.");
    return reviewEdit(() => {
      cs.splice(i + 1, 0, { ...c, id: uid(), text });
      c.text = c.text.slice(0, -text.length).trim();
    });
  }
  const j = c.words.findIndex((w) => reviewSelection.includes(w.id));
  if (j <= 0) return toast("Select the first word of the new slide.");
  reviewEdit(() => {
    const words = c.words.splice(j);
    cs.splice(i + 1, 0, { ...c, id: uid(), words });
  });
}
function mergeReviewCards(i) {
  const cs = shownCards(),
    a = cs[i],
    b = cs[i + 1];
  if (!b || a.kind !== b.kind) return;
  reviewEdit(() => {
    if (a.words) a.words.push(...b.words);
    else a.text += " " + b.text;
    if (b.attention === "red" || a.attention === "none")
      a.attention = b.attention;
    a.reviewed = false;
    cs.splice(i + 1, 1);
  });
}
function makeDraft() {
  return shownCards().map((c) => ({
    id: c.id,
    kind: c.kind,
    text: cardText(c),
    attention: c.attention,
    reviewed: c.reviewed,
  }));
}
function editReviewScript(i) {
  show(
    "Edit spoken script",
    `<p>Substantive script edits create a revised version. Recorded audio stays untouched.</p><textarea id="reviewText" rows="9">${esc(cardText(shownCards()[i]))}</textarea>${btn("Save revision", "acceptManualScript(" + i + ")", "primary")}`,
  );
}
function acceptManualScript(i) {
  const text = $("reviewText").value.trim();
  if (!text) return toast("Enter narration.");
  if (text === cardText(shownCards()[i])) {
    $("modal").close();
    return;
  }
  const draft = makeDraft();
  draft[i].text = text;
  draft[i].reviewed = false;
  $("modal").close();
  reviewEdit(() => {
    review().draft = draft;
    review().draftActive = true;
  });
}
function cancelReviewRequest() {
  if (reviewRequest) {
    reviewRequest.abort();
    reviewRequest = null;
    reviewMessage = "Request canceled.";
    if (reviewing()) renderReview();
  }
}
async function reviewAI(payload) {
  if (reviewRequest) throw Error("A request is already running.");
  let ctl = new AbortController(),
    owner = P.id,
    rev = revision;
  reviewRequest = ctl;
  reviewMessage = "DeepSeek is analyzing narration…";
  renderReview();
  try {
    const result = await api("narration/ai", payload, false, ctl.signal);
    if (
      ctl.signal.aborted ||
      P?.id !== owner ||
      revision !== rev ||
      !reviewing()
    )
      throw Error("Result no longer matches the current review. Retry.");
    return result;
  } finally {
    if (reviewRequest === ctl) {
      reviewRequest = null;
      reviewMessage = "";
      if (reviewing()) renderReview();
    }
  }
}
async function analyzeReview() {
  if (review().draftActive && review().draft)
    return toast("Switch to Recorded to analyze source words.");
  const words = review().cards.flatMap((c) => c.words);
  try {
    const data = await reviewAI({
      mode: "analyze",
      tokens: words.map((w) => ({ id: w.id, text: w.text })),
      language: media.raw?.language || P.config.lang,
      vocabulary: P.config.terms,
    });
    let from = 0;
    const cards = data.slides.map((s) => {
      const last = words.findIndex((w) => w.id === s.last);
      if (words[from]?.id !== s.first || last < from)
        throw Error("Invalid slide boundaries.");
      const c = {
        id: uid(),
        kind: s.kind,
        attention: s.attention,
        words: words.slice(from, last + 1),
      };
      from = last + 1;
      return c;
    });
    if (from !== words.length) throw Error("Analysis omitted words.");
    const corrections = data.corrections.map((c) => ({
      ...c,
      id: uid(),
      status: "pending",
      original: c.ids
        .map((id) => words.find((w) => w.id === id).text)
        .join(" "),
    }));
    if (
      review().cards.some((c) => c.reviewed) &&
      !confirm("Replace the proposed slide boundaries and scientific flags?")
    )
      return;
    reviewEdit(() => {
      review().cards = cards;
      review().corrections = corrections;
    });
  } catch (e) {
    if (e.name !== "AbortError") toast(e.message);
  }
}
function locateCorrection(id) {
  const c = review().corrections.find((c) => c.id === id);
  review().draftActive = false;
  reviewSelection = [...c.ids];
  renderReview();
  document
    .querySelector(".reviewWords .lit")
    ?.scrollIntoView({ block: "nearest" });
}
function dismissCorrection(id) {
  reviewEdit(
    () => (review().corrections.find((c) => c.id === id).status = "dismissed"),
  );
}
function approveCorrections(id) {
  const targets = review().corrections.filter(
    (c) => c.status === "pending" && (!id || c.id === id),
  );
  reviewEdit(() => {
    for (const c of targets) {
      const card = review().cards.find((s) =>
        s.words.some((w) => w.id === c.ids[0]),
      );
      let j = card?.words.findIndex((w) => w.id === c.ids[0]) ?? -1;
      const words = j < 0 ? [] : card.words.slice(j, j + c.ids.length);
      if (
        words.length !== c.ids.length ||
        words.some((w, k) => w.id !== c.ids[k]) ||
        words.map((w) => w.text).join(" ") !== c.original
      ) {
        c.status = "stale";
        continue;
      }
      if (words.length === 1) words[0].text = c.suggested;
      else card.words.splice(j, words.length, mergeTokens(words, c.suggested));
      c.status = "accepted";
    }
  });
  if (targets.some((c) => c.status === "stale"))
    toast(
      "Some suggestions changed or cross a slide boundary; review them manually.",
    );
}
let rewriteScope, rewriteIndex;
function rewriteDialog(scope, i = 0) {
  if (reviewRequest) return toast("Wait for the current request.");
  rewriteScope = scope;
  rewriteIndex = i;
  show(
    "Regenerate",
    `<p>${scope === "all" ? "Entire script" : scope === "section" ? "Section" : "Slide"}</p>${["Polish", "Expand", "Condense", "Correct"].map((v, j) => `<label>${v}<input type=checkbox role=switch id="rw${j}" ${[0, 3].includes(j) ? "checked" : ""}></label>`).join("")}
    <label>Target length <span id="lengthLabel">0%</span><input id="rewriteLength" type=range min=-50 max=100 step=5 value=0 oninput="$('lengthLabel').textContent=this.value+'%'"></label>
    <label>Adjust slide count<input type=checkbox role=switch id="adjustSlides"></label><label>Additional instructions<textarea id="rewriteInstruction" rows=4></textarea></label>
    ${btn("Regenerate", "submitRewrite()", "primary", "refresh-cw")}`,
  );
}
async function submitRewrite() {
  const all = makeDraft(),
    scope = rewriteScope,
    i = rewriteIndex;
  const indexes = all
    .map((c, k) => k)
    .filter(
      (k) =>
        scope === "all" ||
        (scope === "slide" ? k === i : all[k].kind === sectionKinds[i]),
    );
  if (!indexes.length) return toast("This section has no slides.");
  const options = ["Polish", "Expand", "Condense", "Correct"].filter(
    (x, j) => $("rw" + j).checked,
  );
  const payload = {
    mode: "rewrite",
    cards: indexes.map((k) => all[k]),
    options,
    length: +$("rewriteLength").value,
    adjust_slides: $("adjustSlides").checked,
    instruction: $("rewriteInstruction").value,
  };
  $("modal").close();
  try {
    const data = await reviewAI(payload);
    const proposed = all.slice();
    proposed.splice(
      indexes[0],
      indexes.length,
      ...data.slides.map((s, j) => ({
        ...s,
        id: !payload.adjust_slides ? all[indexes[j]].id : uid(),
      })),
    );
    const owner = P.id,
      rev = revision;
    show(
      "Review proposed narration",
      `<p>${indexes.length} → ${data.slides.length} slides · original audio unchanged</p><div class="rewriteComparison"><div><b>Before</b>${payload.cards.map((c) => "<p>" + esc(c.text) + "</p>").join("")}</div><div><b>After</b>${data.slides.map((c) => "<p>" + esc(c.text) + "</p>").join("")}</div></div><button id="acceptRewrite" class="primary">Accept revision</button>${btn("Reject", "$('modal').close()")}`,
    );
    $("acceptRewrite").onclick = () => {
      if (P.id !== owner || revision !== rev) {
        $("modal").close();
        return toast("Review changed; regenerate again.");
      }
      $("modal").close();
      reviewEdit(() => {
        review().draft = proposed;
        review().draftActive = true;
      });
    };
  } catch (e) {
    if (e.name !== "AbortError") toast(e.message);
  }
}
function approvedRecordedSequence(cards, duration, hasAudio) {
  if (!cards.length || cards.some((c) => !c.words.length))
    throw Error("Every slide needs narration.");
  const result = cards.map((c, i) => {
    const a = i ? c.words[0].a : 0,
      b = i + 1 < cards.length ? cards[i + 1].words[0].a : duration;
    if (!(b > a) || !c.words.every((w) => w.a >= a && w.a <= b))
      throw Error("Invalid scene boundary; adjust the slide split.");
    return {
      ...blank(b - a),
      section: c.kind,
      reviewId: c.id,
      parts: [{ src: hasAudio ? a : null, d: b - a }],
      words: c.words.map((w) => ({
        ...clone(w),
        a: w.a - a,
        b: Math.max(w.a, Math.min(w.b, b)) - a,
      })),
    };
  });
  return result;
}
function approvedSilentSequence(cards, wpm) {
  return cards.map((c) => {
    let words = estimate(cardText(c), wpm);
    if (!words.length) throw Error("Every slide needs narration.");
    const d = words.at(-1).b;
    return {
      ...blank(d),
      section: c.kind,
      reviewId: c.id,
      words: words.map((w) => ({ ...w, ids: [w.id] })),
    };
  });
}
function createFromReview() {
  if (reviewRequest) return toast("Wait for analysis or cancel it first.");
  const draft = review().draftActive && review().draft;
  if (draft || review().existing) {
    show(
      "Choose narration",
      `<p>${draft ? "Revised script has not been narrated." : "This review was opened from an existing edited project."} Create a separate silent video using estimated word timing, or return to the original recording.</p>
    ${btn("Create silent video copy", "finishReview(true)", "primary")}${!review().existing ? btn("Use recorded narration", "finishReview(false)") : ""}${btn("Cancel", "$('modal').close()")}`,
    );
  } else finishReview(false);
}
async function finishReview(silent) {
  const r = review(),
    cards = silent ? shownCards() : r.cards;
  const count = cards.filter(
    (c) => c.attention !== "none" && !c.reviewed,
  ).length;
  if (
    count &&
    !confirm(
      count + " slide(s) still have scientific attention flags. Continue?",
    )
  )
    return;
  try {
    const seq = silent
      ? approvedSilentSequence(cards, P.wpm || 130)
      : approvedRecordedSequence(cards, r.duration, !!media.wav);
    // Always protect an existing edited composition or the original audio when switching versions.
    if (silent || !r.pending) {
      if (
        !silent &&
        !confirm(
          "Create a separate project with the revised scene boundaries? Original artwork remains in the saved project.",
        )
      )
        return;
      await save();
      P = clone(P);
      P.id = uid();
      P.name += " — " + (silent ? "revised silent video" : "revised scenes");
    }
    if (silent) {
      media = {
        text: cards.map(cardText).join("\n\n"),
        raw: { words: seq.flatMap((p) => p.words), language: P.config.lang },
      };
      buffer = null;
    }
    P.seq = seq;
    P.defs = Object.fromEntries(seq.map((p) => [p.ref, def()]));
    P.review.pending = false;
    if (silent) P.review.existing = true;
    P.mode = "Video";
    idx = t = 0;
    sel = [];
    phrase = [];
    sceneSet = [];
    past = [];
    future = [];
    reviewPast = [];
    reviewFuture = [];
    $("modal").close();
    editor();
    changed();
    await save();
  } catch (e) {
    toast(e.message);
  }
}
async function narrationSettings() {
  const cfg = await api("narration/settings");
  show(
    "DeepSeek settings",
    `<p>When enabled, transcript text and relevant vocabulary are sent to DeepSeek; audio and illustrations remain local.</p>
    <label>Enable analysis<input type=checkbox role=switch id="aiEnabled" ${cfg.enabled ? "checked" : ""}></label>
    <label>API key <input id="aiKey" type=password autocomplete="off" placeholder="${cfg.configured ? "Configured · leave blank to retain" : "Enter your DeepSeek API key"}" ${cfg.environment ? "disabled" : ""}></label>
    <label>Model<input id="aiModel" value="${esc(cfg.model)}"></label>
    <label>Remove stored key<input id="clearAIKey" type=checkbox role=switch ${cfg.environment ? "disabled" : ""}></label>
    <small>Key is stored in a local protected file, not in projects; DEEPSEEK_API_KEY environment variable takes precedence.</small>
    <div class="row">${btn("Save", "saveNarrationSettings()", "primary")}${btn("Save & test", "saveNarrationSettings(true)")}</div>`,
  );
}
async function saveNarrationSettings(test = false) {
  try {
    let d = await api("narration/settings", {
      enabled: $("aiEnabled").checked,
      model: $("aiModel").value,
      key: $("aiKey").value,
      clear_key: $("clearAIKey").checked,
    });
    $("aiKey").value = "";
    $("modal").close();
    if (test) {
      await api("narration/ai", { mode: "test" });
      toast("DeepSeek connection succeeded.");
    } else toast("Narration settings saved.");
  } catch (e) {
    toast(e.message);
  }
}
window.addEventListener(
  "keydown",
  (e) => {
    if (
      !reviewing() ||
      $("modal").open ||
      e.target.isContentEditable ||
      /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
    )
      return;
    if (!(e.metaKey || e.ctrlKey)) return;
    const k = e.key.toLowerCase();
    const fn =
      k === "g"
        ? e.altKey
          ? reviewMergeWords
          : () => reviewGroup(e.shiftKey)
        : k === "z"
          ? () => reviewUndo(e.shiftKey)
          : k === "s"
            ? save
            : null;
    if (fn) {
      e.preventDefault();
      e.stopImmediatePropagation();
      fn();
    }
  },
  true,
);
