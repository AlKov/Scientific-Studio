const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  let b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    let p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    p.on("pageerror", (e) => console.error(e));
    await p.goto(process.env.STUDIO_URL || "http://127.0.0.1:8765");
    await p.waitForSelector("#restore", { state: "attached" });
    await p.setInputFiles("#restore", "evidence/backup.studio");
    await p.waitForSelector("#board");
    await p.waitForFunction(() => !dirty);
    let out = await p.evaluate(() => {
      P.autosave = 0;
      chooseScene(0);
      addScene();
      duration(3);
      scene().bg = "#ff0000";
      refresh();
      exportDialog();
      option("scope", "Selected scenes");
      let boxes = document.querySelectorAll(".dest");
      boxes.forEach((x) => (x.checked = false));
      boxes[0].checked = boxes[2].checked = true;
      return selected().map((p) => p.d);
    });
    assert.equal(out.length, 2);
    let d = p.waitForEvent("download", { timeout: 120000 });
    await p.getByText("Render", { exact: true }).click();
    await (await d).saveAs("evidence/subset.mp4");
    const hash = (file) =>
      require("child_process")
        .execFileSync("ffmpeg", [
          "-v",
          "error",
          "-i",
          file,
          "-map",
          "0:a",
          "-f",
          "md5",
          "-",
        ])
        .toString();
    assert.equal(hash("evidence/subset.mp4"), hash("evidence/voice.mp4"));
    console.log(
      "PASS omit middle 3s scene, concatenated durations",
      out,
      "audio matches reference",
    );
    await p.evaluate(() => {
      chooseScene(1);
      setScope("Current scene");
      loop = true;
      play(start(1), start(1) + 0.25);
    });
    await p.waitForTimeout(660);
    assert.ok(await p.evaluate(() => idx === 1 && playing && t < 0.26));
    await p.evaluate(() => {
      stop();
      loop = false;
      chooseScene(0);
    });
    let rail = await p.locator("#strip").boundingBox();
    await p.mouse.click(rail.x + 100, rail.y + 5);
    assert.ok(await p.evaluate(() => Math.abs(t - 100 / tlZoom) < 0.07));
    await p.evaluate(() => stop());
    let boundary = p.locator(".boundary").first(),
      x = await boundary.boundingBox();
    let before = await p.evaluate(() => total());
    await p.mouse.move(x.x + 4, x.y + 15);
    await p.mouse.down();
    await p.mouse.move(x.x + 70, x.y + 15);
    await p.mouse.up();
    assert.ok(
      await p.evaluate(
        (before) => Math.abs(total() - before) < 0.0001 && P.seq[0].d > 6,
        before,
      ),
    );
    console.log("PASS loop, scrub and pointer boundary");
  } finally {
    await b.close();
  }
})();
