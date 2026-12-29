const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs");
async function gate(n, fn) {
  let browser = await chromium.launch({
      executablePath: process.env.CHROME || "/usr/bin/chromium",
      args: ["--no-sandbox"],
    }),
    p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    let errors = [];
    p.on("pageerror", (e) => {
      console.log(e);
      errors.push(e.message);
    });
    p.on("response", (r) => {
      if (r.status() >= 400) console.log(r.url(), r.status());
    });
    p.setDefaultTimeout(40000);
    let run = (fn) => p.evaluate(fn),
      click = (name) => p.getByText(name, { exact: true }).first().click();
    await p.goto(process.env.STUDIO_URL || "http://127.0.0.1:8765");
    await p.waitForSelector("#file", { state: "attached" });
    await fn(p, run, click);
    await p.screenshot({ path: "evidence/M" + n + ".png" });
    assert.deepEqual(errors, []);
    console.log("M" + n + " PASS");
  } catch (e) {
    await p.screenshot({ path: "evidence/fail.png" });
    console.log(await p.locator("#notice").innerText());
    throw e;
  } finally {
    await browser.close();
  }
}
async function textDoc(p, run, click, video = true) {
  await click("Paste text");
  await p.fill(
    "#script",
    "Water enters the cell.\nA second sentence about β₂ receptors.",
  );
  await click("Continue");
  if (video) await click("Video");
  await click("Create project");
  if (video) {
    await p.waitForSelector("#review");
    await click("Create video");
  }
  await p.waitForSelector("#board");
  await p.waitForTimeout(300);
}
async function main() {
  let min = +process.env.MIN || 1;
  if (min <= 1)
    await gate(1, async (p, run, click) => {
      await textDoc(p, run, click);
      await clickTool(p, "Shape");
      let b = await p.locator("#board").boundingBox();
      await p.mouse.move(b.x + 50, b.y + 50);
      await p.mouse.down();
      await p.mouse.move(b.x + 170, b.y + 130);
      await p.mouse.up();
      assert.equal(await run(() => objects().length), 1);
      let prior = await run(() => objects()[0].scaleX);
      async function drag(x, y, u, v) {
        await p.mouse.move(b.x + x, b.y + y);
        await p.mouse.down();
        await p.mouse.move(b.x + u, b.y + v, { steps: 10 });
        await p.mouse.up();
      }
      await drag(171, 131, 205, 154);
      assert.ok((await run(() => objects()[0].scaleX)) > prior);
      await drag(100, 90, 130, 120);
      assert.ok((await run(() => objects()[0].x * scale)) > 70);
      await run(() => {
        selectLayer(0, {});
        setProp("lock", true);
      });
      await drag(130, 120, 220, 230);
      assert.ok((await run(() => objects()[0].x * scale)) < 100);
      await run(() => {
        edit(() => (objects()[0].lock = false));
      });
      await run(() => {
        label("Water β₂", 450, 220);
        sel = objects().map((o) => o.id);
        group();
        setProp("rotation", 32);
        group();
        copy();
        paste();
        historyMove(past, future);
        historyMove(future, past);
        order(0, 2);
      });
      assert.equal(await run(() => objects().length), 4);
      await run(() => save());
      p.once("dialog", (d) => d.accept("Independent copy"));
      await run(() => saveAs());
      await run(() => saving);
      await p.reload();
      await click("Independent copy");
      await p.waitForSelector("#board");
      assert.equal(await run(() => objects().length), 4);
    });
  if (min <= 2)
    await gate(2, async (p, run, click) => {
      await p.setInputFiles("#file", "fixtures/voice.wav");
      await p.fill("#lang", "en");
      await p.selectOption("#segment", "Manual");
      await click("Create project");
      await p.waitForSelector("#review", { timeout: 90000 });
      await click("Create video");
      await p.waitForSelector("#board");
      let words = p.locator(".words span");
      assert.ok((await words.count()) > 4);
      await words.nth(1).click();
      await words.nth(2).click({ modifiers: ["Shift"] });
      let ids = await run(() => phrase.map((w) => w.id));
      await click("Merge words");
      await click("Correct");
      await p.locator(".editingWord").fill("travels through");
      await p.keyboard.press("Enter");
      assert.deepEqual(await run(() => phrase[0].ids), ids);
      await words
        .nth(1)
        .dragTo(p.locator("#board"), { targetPosition: { x: 100, y: 100 } });
      assert.equal(await run(() => obj()?.text), "travels through");
      assert.equal(
        await run(() => obj().a),
        await run(() => media.raw.words[1].a),
      );
      await run(() => save());
    });
  if (min <= 3)
    await gate(3, async (p, run, click) => {
      await click("voice");
      await p.waitForSelector("#board");
      await p.waitForFunction(() => !!P);
      let original = await run(() => total());
      await run(() => {
        t = 4;
        splitScene();
        boundary(0, 3.5);
        reorder(0, 1);
      });
      assert.equal(await run(() => P.seq.length), 2);
      assert.ok(Math.abs((await run(() => total())) - original) < 0.0001);
      await run(() => setHold(1));
      assert.ok(Math.abs((await run(() => total())) - original - 1) < 0.001);
      await run(() => {
        sel = [objects()[0].id];
        copy();
        paste([P.seq[0]]);
        t = 1;
        splitObject();
      });
      assert.ok(
        await run(
          () =>
            objects().length === 2 &&
            objects()[0].b === objects()[1].a &&
            scene(P.seq[0]).objects.at(-1).id !== objects()[0].id,
        ),
      );
      p.once("dialog", (d) => d.accept());
      await run(() => deleteScene());
      assert.equal(await run(() => P.seq.length), 1);
      await run(() => {
        historyMove(past, future);
        play(0, total());
      });
      await p.waitForTimeout(450);
      assert.ok(await run(() => t > 0 && playing));
      await run(() => {
        stop();
        chooseScene(1);
        save();
      });
      await run(() => saving);
    });
  if (min <= 4)
    await gate(4, async (p, run, click) => {
      await click("voice");
      await p.waitForSelector("#board");
      await p.waitForFunction(() => !!P);
      await run(() => chooseScene(1));
      await clickTool(p, "Image");
      await p.setInputFiles("#upload", "fixtures/cell.svg");
      await p.fill("#a_aliases", "membrane, tissue");
      await click("Add and use");
      await p.waitForFunction(() => obj()?.type === "Image");
      await run(() => {
        interval(0.2, 2);
        let o = obj(),
          a = objects()[0];
        edit(() => {
          o.x = 785;
          o.y = 280;
        });
        add({
          ...base("Connector", 0, 0),
          from: a.id,
          to: o.id,
          p: { x: 0, y: 0 },
          q: { x: 300, y: 300 },
          dx: 0,
          dy: -70,
          cap: "Arrow",
        });
        interval(0.3, 2);
        save();
      });
      await run(() => saving);
      assert.ok(
        await run(
          () =>
            !visible(obj(), 0.2) && visible(obj(), 0.3) && !visible(obj(), 2),
        ),
      );
      await run(() => {
        library();
        $("query").value = "tissue";
        results();
      });
      assert.equal(await run(() => matches[0].title), "cell");
      await p.keyboard.press("Escape");
    });

  if (min <= 5)
    await gate(5, async (p, run, click) => {
      await click("voice");
      await p.waitForSelector("#board");
      await p.waitForFunction(() => !!P);
      async function output(
        fmt,
        name,
        scope = "Entire project",
        frame = "Composition",
      ) {
        let dl = p.waitForEvent("download", { timeout: 120000 });
        await click("Export");
        await p.evaluate(
          ([fmt, scope, frame]) => {
            Object.assign(opts, { fmt, scope, frame });
            options();
            document
              .querySelectorAll(".dest")
              .forEach((x) => (x.checked = true));
          },
          [fmt, scope, frame],
        );
        await click("Render");
        await (await dl).saveAs("evidence/" + name);
      }
      await run(() => {
        chooseScene(1);
        t = 0.5;
        paint(t);
      });
      await p.screenshot({ path: "evidence/preview.png" });
      await output("PNG", "scene.png", "Current scene");
      await output("PNG", "frame.png", "Current scene", "Playhead");
      await output("PDF", "selected.pdf", "Selected scenes");
      await output("MP4", "voice.mp4", "Selected scenes");
      await run(() => home());
      await textDoc(p, run, click);
      await run(() => {
        label("Silent scene", 100, 100);
        duration(2);
        t = 1;
        splitScene();
        scene().bg = "#d9f4eb";
        refresh();
      });
      await output("MP4", "silent.mp4");
      await run(() => {
        exportDialog();
        opts.scope = "Entire project";
        let save = P.seq[0].d;
        P.seq[0].d = 240;
        render();
        P.seq[0].d = save;
      });
      await p.waitForResponse(
        (r) => r.url().includes("/job/") && r.request().method() === "GET",
      );
      await click("Cancel");
      assert.equal(await run(() => job), null);
      await run(() => home());
      await textDoc(p, run, click, false);
      assert.equal(await p.locator("#time").count(), 0);
      await run(() => {
        label("First", 100, 100);
        addScene();
        scene().bg = "#d9f4eb";
        label("Second", 100, 100);
        reorder(1, 0);
        save();
      });
      await output("PDF", "pages.pdf", "Selected scenes");
    });
  if (min <= 6)
    await gate(6, async (p, run, click) => {
      require("child_process").execFileSync(".venv/bin/python", [
        "catalog.py",
        "--publish",
        "fixtures/cell.svg",
      ]);
      await click("voice");
      await p.waitForSelector("#board");
      await p.waitForFunction(() => !!P);
      await run(async () => {
        localStorage.catalog = "http://127.0.0.1:8766";
        await library();
        sourceFilter("Official");
        await useAsset(matches.find((a) => a.version === official[0].version));
        await save();
      });
      let id = await run(() => obj().asset);
      fs.writeFileSync(
        "fixtures/v2.svg",
        fs
          .readFileSync("fixtures/cell.svg", "utf8")
          .replace("#7064cb", "#ee7722"),
      );
      require("child_process").execFileSync(".venv/bin/python", [
        "catalog.py",
        "--publish",
        "fixtures/v2.svg",
      ]);
      await run(async () => {
        await library();
        sourceFilter("Official");
        await useAsset(matches.find((a) => a.version === official[0].version));
      });
      assert.notEqual(id, await run(() => obj().asset));
      await p.route("http://127.0.0.1:8766/**", (r) => r.abort());
      await run(async () => {
        await library();
        sourceFilter("Official");
      });
      assert.ok(await run(() => matches.length >= 2));
      await p.keyboard.press("Escape");
      await run(async () => {
        P.autosave = 1;
        edit(() => (P.name = "Recovered fixture"));
      });
      await p.waitForFunction(() => !dirty);
      await run(async () => {
        let id = P.id;
        await home();
        await openDoc(id, true);
      });
      assert.ok(await run(() => P.name.endsWith(" recovered")));
      await run(async () => {
        await home();
        let list = await api("projects");
        await openDoc(list.find((x) => x[1] === "Recovered fixture")[0]);
      });
      let dl = p.waitForEvent("download");
      await run(() => backup());
      await (await dl).saveAs("evidence/backup.studio");
      await run(() => home());
      await p.setInputFiles("#restore", "evidence/backup.studio");
      await p.waitForSelector("#board");
      assert.ok(await p.evaluate((id) => refs(P).has(id), id));
    });
}
async function clickTool(p, title) {
  await p.locator('#tools [title="' + title + '"]').click();
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
