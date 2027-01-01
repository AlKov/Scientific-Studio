const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs");
const dir = "evidence/sprint/",
  url = process.env.STUDIO_URL || "http://127.0.0.1:8768";
(async () => {
  let b = await chromium.launch({
      executablePath: process.env.CHROME || "/usr/bin/chromium",
      args: ["--no-sandbox"],
    }),
    p = await b.newPage({ viewport: { width: 1440, height: 900 } }),
    errors = [],
    request;
  p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => {
    console.error(e);
    errors.push(e.message);
  });
  p.on("request", (r) => {
    if (r.url().endsWith("/asr")) request = r.postDataJSON().terms;
  });
  p.on("response", (r) => {
    if (r.status() >= 400) console.log(r.url(), r.status());
  });
  let run = (f) => p.evaluate(f),
    click = (x) => p.getByText(x, { exact: true }).first().click(),
    shot = async (n) => {
      await p.screenshot({ path: dir + n + ".png" });
      assert.deepEqual(errors, []);
      console.log(n, "PASS");
    };
  try {
    await p.goto(url);
    await click("Settings");
    await p.fill("#vocab", "Water,water");
    for (let ext of ["csv", "txt", "md", "docx", "xlsx"]) {
      await p.setInputFiles("#vfile", dir + "terms." + ext);
      await p.waitForSelector("#detected");
      if (ext === "xlsx") {
        await p.selectOption("#sheet", "Terms");
        await p.locator("#columns input").first().uncheck();
      }
      if (ext === "csv") await p.locator("#columns input").last().uncheck();
      if (["csv", "xlsx"].includes(ext)) await p.check("#skip");
      await click("Append");
    }
    await click("Save defaults");
    await p.waitForSelector("#modal", { state: "hidden" });
    await p.reload();
    await click("Settings");
    let vocab = await p.inputValue("#vocab");
    console.log(vocab);
    assert.ok(
      vocab.includes("Osmosis") &&
        vocab.includes("Hepatic anatomy") &&
        vocab.includes("Liver") &&
        !vocab.includes("Skip"),
    );
    await shot("G1");
    await click("Cancel");
    await p.setInputFiles("#file", dir + "Sections.wav");
    await p.fill("#lang", "en");
    await click("Create project");
    await p.waitForSelector("#review", { timeout: 90000 });
    await click("Create video");
    await p.waitForSelector("#board");
    await p.waitForFunction(() => P && !dirty);
    assert.ok(request.includes("Osmosis"));
    console.log(await run(() => P.seq.map((p) => [p.d, p.words.length])));
    assert.ok(
      await run(
        () =>
          P.seq.length > 1 &&
          P.seq.flatMap((p) => p.words).length === media.raw.words.length &&
          Math.abs(total() - media.duration) < 0.001,
      ),
    );
    let words = p.locator("#nav0 .words span");
    await words.first().click();
    await click("Correct");
    await p.locator(".editingWord").fill("Water");
    await p.keyboard.press("Enter");
    await words.nth(1).click({ modifiers: ["Shift"] });
    await click("Group phrase");
    assert.equal(await run(() => phrase.length), 2);
    assert.ok(await run(() => phrase[0].expression === phrase[1].expression));
    await click("Ungroup phrase");
    await words.first().click();
    await words.nth(1).click({ modifiers: ["Shift"] });
    await p.keyboard.press("Control+g");
    assert.ok(await run(() => phrase[0].expression === phrase[1].expression));
    await shot("G2");
    await run(() => {
      t = 7;
      clock();
    });
    await words
      .first()
      .dragTo(p.locator("#board"), { targetPosition: { x: 120, y: 110 } });
    assert.ok(await run(() => obj().a === place().words[0].a));
    await click("Upload illustration");
    await p.setInputFiles("#upload", "fixtures/cell.svg");
    await p.fill("#a_title", "Cell icon");
    await click("Add and use");
    await p.waitForFunction(() => obj()?.asset);
    assert.ok(await run(() => candidates(obj().text).length > 0));
    await p.locator("#modes button").first().click();
    await p.locator("#modes button").last().click();
    await p.check("#animated");
    assert.ok(await run(() => obj().a === place().words[0].a && obj().label));
    await shot("G3");
    await run(() => {
      let q = place(),
        j = q.words.findIndex((w) => w.a >= 3);
      window.checkpointBefore = snap();
      q.words[j].a = 3;
      q.words[j].ids = ["fixture-three"];
      window.atThree = j;
      phrase = [q.words[j]];
      t = 7;
      refresh();
    });
    await words
      .nth(await run(() => atThree))
      .dragTo(p.locator("#board"), { targetPosition: { x: 200, y: 120 } });
    assert.ok(
      await run(
        () =>
          obj().a === 3 &&
          t === 7 &&
          !visible(obj(), 2.99) &&
          visible(obj(), 3) &&
          visible(obj(), place().d - 0.01),
      ),
    );
    await run(() => {
      setProp("animated", true);
      setProp("animated", false);
    });
    assert.equal(await run(() => obj().a), 3);
    await run(() => {
      ({ P, sel, idx, t } = checkpointBefore);
      phrase = [];
      refresh();
    });

    await run(() => {
      chooseScene(0);
      t = 7;
      label("Manual", 300, 540);
    });
    assert.equal(await run(() => obj().a), 7);
    let prev = await run(() => [total(), P.seq.length, P.seq[0].d]);
    await p.locator("#nav1 .head").click({ modifiers: ["Shift"] });
    await click("Export");
    assert.equal(await run(() => opts.scope), "Selected scenes");
    await p.keyboard.press("Escape");
    await p.click("[aria-label='Merge scenes']");
    assert.ok(
      await p.evaluate(
        ([d, n, b]) =>
          Math.abs(total() - d) < 0.001 &&
          P.seq.length === n - 1 &&
          objects().every((o) => o.b === b),
        prev,
      ),
    );
    await p.keyboard.press("Control+z");
    await p.click('[title="Next scene"]');
    await p.click('[title="Previous scene"]');
    assert.equal(await run(() => t), 0);
    await run(() => {
      t = 2;
      clock();
    });
    await p.keyboard.press("Control+a");
    assert.equal(await p.locator(".range").count(), 2);
    assert.equal(await run(() => t), 2);
    await shot("G4");
    let bb = await p.locator("#board").boundingBox();
    async function draw(tool, x, y, dx, dy, shape) {
      await p.click('#tools [title="' + tool + '"]');
      if (shape) await p.click("#flyout [title=" + shape + "]");
      await p.mouse.move(bb.x + x, bb.y + y);
      await p.mouse.down();
      await p.mouse.move(bb.x + x + dx, bb.y + y + dy, { steps: 8 });
      await p.mouse.up();
    }
    await draw("Text", 40, 40, 0, 0);
    await p.fill("#onCanvas", "Inline β₂");
    await p.keyboard.press("Enter");
    for (let [i, s] of [
      "Rectangle",
      "Ellipse",
      "Triangle",
      "Hexagon",
    ].entries())
      await draw("Shape", 50 + i * 100, 200, 60, 50, s);
    await draw("Connector", 70, 220, 270, 0);
    assert.ok(
      await run(() => obj().stroke === "#672320" && obj().weight === 10),
    );
    await p.locator('[aria-label="Stroke weight"]').press("ArrowUp");
    await p.keyboard.press("Tab");
    await p.click("button[title=Dashed]");
    await p.check("#curve");
    assert.ok(await run(() => obj().weight === 11 && obj().dy !== 0));
    await p.uncheck("#curve");
    await p.check("#curve");
    await p.check("#animated");
    await draw("Pencil", 100, 130, 220, 35);
    await p.check("#animated");
    assert.ok(
      await run(
        () =>
          obj().points.length >= 6 &&
          progressOf(obj(), 2) === 0 &&
          Math.abs(progressOf(obj(), 2.3) - 0.5) < 0.001 &&
          progressOf(obj(), 3) === 1,
      ),
    );
    await run(() => {
      let o = obj();
      setProp("duration", 0.6);
      if (!o.points) throw Error("Missing stroke");
    });
    await click("Asset Library");
    await p.setInputFiles(
      "#upload",
      [0, 1, 2].map((i) => dir + "Art" + i + ".svg"),
    );
    await p.fill("#common_category", "Anatomy");
    await p.fill("#common_aliases", "hepatic vessels");
    await click("Apply common fields");
    await run(() => ($("row0_collection").value = "Lab"));
    await click("Import all");
    await p.waitForSelector("#matches");
    assert.ok(
      await run(
        () =>
          candidates("hepatic vessels", "Lab").length === 3 &&
          candidates("hepatic vessels", "").length === 2,
      ),
    );
    await run(() => {
      let a = assets.find((a) => a.title === "Art1");
      $("query").value = "Art1";
      results();
      chooseResult(0);
    });
    await p.fill("#a_aliases", "hepatic vessels, portal system");
    await p.fill("#a_category", "Anatomy diagrams");
    await click("Save changes");
    await p.waitForSelector("#matches");
    assert.ok(
      await run(() =>
        candidates("portal system", "").some(
          (a) => a.category === "Anatomy diagrams",
        ),
      ),
    );
    await p.keyboard.press("Escape");
    await run(() => {
      play(2, 2.8);
    });
    await p.waitForTimeout(1000);
    await run(() => stop());
    await shot("G5");
    await run(() => save());
    p.once("dialog", (d) => d.accept("Sprint copy"));
    await run(() => saveAs());
    await run(() => saving);
    let id = await run(() => P.id);
    await p.reload();
    await click("Sprint copy");
    await p.waitForSelector("#board");
    assert.ok(
      await p.evaluate(
        (id) =>
          P.id === id &&
          !!media.original &&
          objects().some((o) => o.points) &&
          objects().some((o) => o.dy) &&
          objects().some((o) => o.asset),
        id,
      ),
    );
    async function output(fmt, name, frame = false) {
      let dl = p.waitForEvent("download", { timeout: 240000 });
      await click("Export");
      await p.evaluate(
        ([fmt, frame]) => {
          opts.fmt = fmt;
          if (frame) opts.frame = "Playhead";
          options();
        },
        [fmt, frame],
      );
      await click("Render");
      await (await dl).saveAs(dir + name);
    }
    await run(() => {
      t = 2.3;
      paint(t);
    });
    await output("PNG", "frame.png", true);
    await output("PDF", "page.pdf");
    await output("MP4", "narration.mp4");
    await run(() => home());
    await click("Paste text");
    await p.fill("#script", "Portrait");
    await click("Continue");
    await click("Video");
    await p.selectOption("#preset", "9:16");
    await click("Create project");
    await p.waitForSelector("#review");
    await click("Create video");
    await p.waitForSelector("#board");
    await run(() => {
      duration(1);
      label("Portrait", 100, 100);
    });
    await output("MP4", "portrait.mp4");
    assert.ok(
      await run(
        () =>
          candidates("hepatic vessels").length === 2 &&
          candidates("hepatic vessels", "Lab").length === 3,
      ),
    );
    await run(() => home());
    await p.setInputFiles("#restore", "verification/backup.studio");
    await p.waitForSelector("#board");
    assert.equal(await run(() => P.w), 1280);
    await shot("G6");
  } catch (e) {
    await p.screenshot({ path: dir + "failure.png" });
    console.log(
      await p.locator("#notice").textContent(),
      await p.locator("#status").allTextContents(),
    );
    throw e;
  } finally {
    await b.close();
  }
})();
