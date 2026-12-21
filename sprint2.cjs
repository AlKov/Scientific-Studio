const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs");
const wav = require("child_process")
  .execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-stream_loop",
      "3",
      "-i",
      "fixtures/voice.wav",
      "-t",
      "30",
      "-ar",
      "16000",
      "-f",
      "wav",
      "-",
    ],
    { maxBuffer: 2000000 },
  )
  .toString("base64");
(async () => {
  const b = await chromium.launch({
      executablePath: process.env.CHROME || "/usr/bin/chromium",
      args: ["--no-sandbox"],
    }),
    p = await b.newPage({ viewport: { width: 1440, height: 960 } }),
    errors = [];
  p.on("pageerror", (e) => {
    console.error(e);
    errors.push(e.message);
  });
  p.setDefaultTimeout(12000);
  const run = (f) => p.evaluate(f),
    shot = (n) => p.screenshot({ path: "verification/s2/" + n + ".png" }),
    click = (s) => p.locator(s).first().click(),
    title = (s) => click('[title="' + s + '"]'),
    key = (k) => p.keyboard.press(k);
  try {
    await p.goto(process.env.STUDIO_URL || "http://127.0.0.1:8780");
    await p.waitForSelector(".logo");
    await p.evaluate(async (wav) => {
      let seq = [0, 1, 2].map((i) => ({
        ...blank(10),
        parts: [{ src: i * 10, d: 10 }],
        words: [3, 5].map((a, j) => ({
          a,
          b: a + 0.8,
          text: [
            ["Blood", "flow"],
            ["Portal", "vein"],
            ["Liver", "cells"],
          ][i][j],
          ids: [i * 2 + j],
        })),
      }));
      let words = seq.flatMap((q, i) =>
        q.words.map((w) => ({
          ...w,
          id: w.ids[0],
          a: w.a + i * 10,
          b: w.b + i * 10,
        })),
      );
      await loadDoc({
        schema: 1,
        id: uid(),
        mode: "Video",
        w: 1920,
        h: 1080,
        preset: "Landscape",
        name: "Timing fixture",
        seq,
        defs: Object.fromEntries(seq.map((q) => [q.ref, def()])),
        config: { lang: "en" },
        media: {
          duration: 30,
          wav: "data:audio/wav;base64," + wav,
          raw: { words },
        },
        autosave: 0,
      });
      tlZoom = 36;
      timeline();
    }, wav);
    let drag = async (selector, x, y) => {
      let l = p.locator(selector).first();
      await l.scrollIntoViewIfNeeded();
      let r = await l.boundingBox();
      await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
      await p.mouse.down();
      await p.mouse.move(x, y, { steps: 16 });
      await p.mouse.move(x, y);
      await p.mouse.up();
    };
    let board = () => p.locator(".konvajs-content").boundingBox();
    for (let i of [-1, 0, 2]) {
      if (i >= 0) await click("#nav" + i + " .head");
      assert.deepEqual(await run(() => sceneSet), i < 0 ? [] : [i]);
      await p.evaluate((i) => {
        if (i === 2) {
          zoom = 1.8;
          fit();
          $("viewport").scrollTo(100, 85);
        }
      }, i);
      let r = await board(),
        x = Math.round(r.x + 240),
        y = Math.round(r.y + 196);
      await drag(i === 0 ? ".token[title=Portal]" : "#nav1 .words span", x, y);
      let a = await run(() => [
        idx,
        obj()?.a,
        obj()?.b,
        start(idx),
        place().d,
        objects().length,
        sel.length,
        obj()?.text,
        obj()?.x * scale,
        obj()?.y * scale,
        $("notice").textContent,
      ]);
      console.log(i, a);
      if (a[0] !== 1) await shot("failed-drop");
      assert.deepEqual(a.slice(0, 8), [1, 3, null, 10, 10, 1, 1, "Portal"]);
      assert(Math.abs(a[8] + r.x - x) < 1 && Math.abs(a[9] + r.y - y) < 1);
      await shot("A1-" + ["none", "first", null, "third"][i + 1]);
      await key("Control+z");
      assert.equal(await run(() => objects().length), 0);
      await key("Control+Shift+z");
      assert.equal(await run(() => objects().length), 1);
      if (i !== 2) await key("Control+z");
    }
    //more
    await run(() => {
      zoom = 1;
      fit();
      $("viewport").scrollTo(0, 0);
    });
    await run(() => save());
    await run(() => saving);
    let id = await run(() => P.id);
    await p.reload();
    await p.waitForSelector(".logo");
    await p.evaluate((id) => openDoc(id), id);
    await run(() => chooseScene(1));
    assert.equal(await run(() => objects()[0].a), 3);
    for (let at of [12.9, 13.1]) {
      await p.evaluate((x) => {
        seek(x);
        paint(t);
      }, at);
      assert.equal(await run(() => nodes[objects()[0].id].visible()), at > 13);
      await shot("preview-" + at);
    }
    if (!process.env.SKIP_RENDER) {
      let dl = p.waitForEvent("download", { timeout: 240000 });
      await p.getByText("Export", { exact: true }).click();
      await run(() => {
        opts.fmt = "MP4";
        opts.scope = "Entire project";
        options();
      });
      await p.getByText("Render", { exact: true }).click();
      await (await dl).saveAs("evidence/drop.mp4");
      for (let at of [12.9, 13.1]) {
        let frame = require("child_process").execFileSync(
          "ffmpeg",
          [
            "-v",
            "error",
            "-ss",
            String(at),
            "-i",
            "evidence/drop.mp4",
            "-frames:v",
            "1",
            "-pix_fmt",
            "gray",
            "-f",
            "rawvideo",
            "-",
          ],
          { maxBuffer: 3000000 },
        );
        assert.equal(frame.length, 1920 * 1080);
        assert.equal(
          frame.some((v) => v < 150),
          at > 13,
        );
      }
      console.log("A1 MP4 PASS");
    }
    //checks
    await run(() => {
      chooseScene(0);
      setHold(2);
      reorder(2, 0);
      chooseScene(1);
      sceneSet = [1, 2];
      mergeScenes();
      chooseScene(0);
    });
    let bb = await board();
    await drag(".token[title=Portal]", bb.x + 200, bb.y + 150);
    assert(
      await run(
        () => idx === 1 && obj().a === 15 && start(idx) + obj().a === 25,
      ),
    );
    await key("Control+z");
    await run(() => {
      t = 12;
      splitScene();
      chooseScene(0);
    });
    await drag("#nav2 .words span", bb.x + 170, bb.y + 145);
    assert(
      await run(
        () => idx === 2 && obj().a === 3 && start(idx) + obj().a === 25,
      ),
    );
    await key("Control+z");
    await click("#nav1 .words span:last-child");
    await p
      .locator("#nav2 .words span")
      .first()
      .click({ modifiers: ["Shift"] });
    await p.getByText("Group phrase", { exact: true }).click();
    await run(() => chooseScene(0));
    await drag("#nav2 .words span", bb.x + 175, bb.y + 130);
    assert(
      await run(
        () =>
          idx === 1 &&
          obj().text === "flow Portal" &&
          obj().ids.length === 2 &&
          obj().a === 5,
      ),
    );
    await shot("A1-group");
    await run(() => chooseScene(0));
    await drag("#nav2 .words span", 20, 20);
    assert(
      await run(
        () => !transfer && P.seq.flatMap((q) => scene(q).objects).length === 2,
      ),
    );
    await run(() => {
      P.mode = "Pages";
      editor();
      chooseScene(0);
    });
    bb = await board();
    await drag("#nav2 .words span:last-child", bb.x + 155, bb.y + 110);
    assert(
      await run(
        () => idx === 2 && obj().a === 0 && obj().text === "vein" && !$("time"),
      ),
    );
    console.log("A1 edit map, cross-scene group, cancel and page PASS");
    await p.evaluate((id) => openDoc(id), id);
    let sceneClick = async (i, shift = false) =>
      p
        .locator(".clip")
        .nth(i)
        .click({ modifiers: shift ? ["Shift"] : [] });
    await sceneClick(0);
    await sceneClick(1, true);
    assert.equal(await p.locator("article.chosen").count(), 2);
    await shot("A2");
    await title("Merge scenes");
    assert(
      await run(
        () =>
          P.seq.length === 2 &&
          total() === 30 &&
          objects()[0].a === 13 &&
          objects()[0].b === 20 &&
          place().parts[1].src === 10,
      ),
    );
    await key("Control+z");
    await run(() => {
      seek(7);
      clock();
    });
    await title("Split scene");
    assert(
      await run(
        () =>
          total() === 30 && P.seq.length === 4 && place().parts[0].src === 7,
      ),
    );
    p.once("dialog", (d) => d.accept());
    await title("Delete scene");
    assert(
      await run(
        () =>
          P.seq.length === 3 && total() === 27 && P.seq[1].parts[0].src === 10,
      ),
    );
    await key("Control+z");
    assert(await run(() => total() === 30 && P.seq.length === 4));
    await key("Control+z");
    console.log("A2 PASS");
    await sceneClick(0);
    let draw = async (tool, x, y, w, h, shape) => {
      if (tool) await click('#tools [title="' + tool + '"]');
      if (shape) await click('#flyout [title="' + shape + '"]');
      let r = await board();
      await p.mouse.move(r.x + x, r.y + y);
      await p.mouse.down();
      await p.mouse.move(r.x + x + w, r.y + y + h, { steps: 12 });
      await p.mouse.up();
    };
    for (let [i, s] of [
      "Rectangle",
      "Ellipse",
      "Triangle",
      "Hexagon",
    ].entries())
      await draw("Shape", 60 + i * 105, 115, 60, 55, s);
    assert.equal(
      await run(() =>
        objects()
          .map((o) => o.shape)
          .join(),
      ),
      "Rectangle,Ellipse,Triangle,Hexagon",
    );
    await draw("Select", 30, 75, 325, 145);
    assert(
      await run(() => sel.length === 3 && tr.nodes().length === 3 && t === 0),
    );
    await shot("A3");
    await key("Control+d");
    assert(
      await run(
        () =>
          objects().length === 7 &&
          new Set(objects().map((o) => o.id)).size === 7,
      ),
    );
    await key("Control+z");
    await key("Control+c");
    await sceneClick(2);
    await key("Control+v");
    assert(
      await run(
        () =>
          objects().length === 3 &&
          objects()[0].x === scene(P.seq[0]).objects[0].x &&
          objects()[0].id !== scene(P.seq[0]).objects[0].id,
      ),
    );
    await key("Control+z");
    await sceneClick(0);
    await key("Control+a");
    assert.equal(await run(() => sel.length), 4);
    console.log("A3 PASS");
    await draw(null, 20, 20, 0, 0);
    await p.locator("#sceneTitle").dblclick();
    await key("Control+a");
    await p.keyboard.type("Anatomy");
    await key("Enter");
    assert.equal(await run(() => scene().name), "Anatomy");
    await run(() => {
      t = 3.92;
      splitScene();
      chooseScene(0);
    });
    let field = async (s, v) => {
      await p.fill(s, v);
      await p.locator(s).press("Enter");
    };
    await field('[aria-label="Final hold"]', "0.5");
    await field('[aria-label="Final hold"]', "1");
    assert(
      await run(
        () =>
          round(place().d) === 4.92 &&
          round(start(1)) === 4.92 &&
          round(total()) === 31,
      ),
    );
    await p.locator('[aria-label="Background"]').evaluate((el) => {
      el.value = "#ecf8f5";
      el.dispatchEvent(new Event("change"));
    });
    await p.check("#applyAll");
    assert(
      await run(
        () =>
          P.seq.every((q) => scene(q).bg === "#ecf8f5") &&
          getComputedStyle($("board")).outlineWidth === "3px",
      ),
    );
    await shot("A4");
    console.log("A4 PASS");
    await draw("Connector", 85, 280, 310, 0);
    await p.check("#curve");
    await click("#inspector [title=Both]");
    assert(await run(() => obj().dy !== 0 && obj().direction === "Both"));
    await p.uncheck("#curve");
    assert.equal(await run(() => obj().dy), 0);
    await p.check("#curve");
    await p.check("#animated");
    await p.uncheck("#animated");
    await field('#inspector label:has-text("Start position") input', "1.25");
    await p.getByText("Custom", { exact: true }).click();
    await field('#inspector label:has-text("Custom end") input', "3");
    assert(
      await run(
        () =>
          !obj().animated &&
          !visible(obj(), 1) &&
          visible(obj(), 1.25) &&
          !visible(obj(), 3),
      ),
    );
    await shot("A5");
    console.log("A5 PASS");
    await draw("Text", 35, 48, 0, 0);
    assert.equal(
      await p
        .locator("#onCanvas")
        .evaluate((el) => getComputedStyle(el).backgroundColor),
      "rgba(0, 0, 0, 0)",
    );
    await p.fill("#onCanvas", "Cell");
    await key("Control+a");
    assert.equal(await run(() => sel.length), 0);
    await key("End");
    await key("Enter");
    await draw("Text box", 480, 60, 140, 70);
    let msg = "Scientific illustration and annotation ".repeat(8);
    await p.fill("#onCanvas", msg);
    await key("Control+Enter");
    assert(
      await run(
        () =>
          obj().boxHeight > 0 &&
          nodes[obj().id].overflow &&
          obj().text.length > 200,
      ),
    );
    await shot("A6-text");
    await draw("Pencil", 65, 350, 275, 35);
    assert(
      await run(
        () =>
          obj().smooth &&
          smoothPoints(obj().points).length < obj().points.length,
      ),
    );
    let pts = await run(() => obj().points);
    await p.uncheck("#smoothing");
    await p.check("#smoothing");
    await title("Dashed");
    assert.deepEqual(await run(() => obj().points), pts);
    await shot("A6");
    await run(() => save());
    await p.reload();
    await p.waitForSelector(".logo");
    await p.evaluate((id) => openDoc(id), id);
    assert(
      await run(
        () =>
          scene().name === "Anatomy" &&
          objects().at(-1).smooth &&
          objects().at(-1).dash === "Dashed",
      ),
    );
    console.log("A6 PASS");
    assert.deepEqual(errors, []);
  } catch (e) {
    await p.screenshot({ path: "evidence/s2-failure.png" });
    throw e;
  } finally {
    await b.close();
  }
})();
