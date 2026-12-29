const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const p = await browser.newPage({ viewport: { width: 1440, height: 950 } });
  p.setDefaultTimeout(12000);
  let errors = [];
  p.on("pageerror", (e) => {
    console.error("PAGE", e.message);
    errors.push(e.message);
  });
  const run = (f) => p.evaluate(f),
    click = (label) =>
      p.getByRole("button", { name: label, exact: true }).first().click();
  try {
    await p.goto(process.env.STUDIO_URL || "http://127.0.0.1:8765");
    await p.waitForSelector(".logo");
    // Real persisted project from text input; AI analysis responses mocked deterministically.
    await click("Paste text");
    await p.fill(
      "#script",
      "metamine aceta minophen works. Portal vein carries blood. A closing point.",
    );
    await click("Continue");
    await p.getByRole("radio", { name: "Video" }).click();
    await click("Create project");
    await p.waitForSelector("#review");
    let initial = await run(() =>
      review()
        .cards.flatMap((c) => c.words)
        .map((w) => ({ id: w.id, text: w.text, a: w.a, b: w.b })),
    );
    let req;
    await p.route("**/narration/ai", async (route) => {
      let d = route.request().postDataJSON();
      req = d;
      if (d.mode === "analyze") {
        const t = d.tokens;
        return route.fulfill({
          json: {
            slides: [
              {
                kind: "intro",
                first: t[0].id,
                last: t[3].id,
                attention: "none",
              },
              {
                kind: "main",
                first: t[4].id,
                last: t[7].id,
                attention: "yellow",
              },
              {
                kind: "outro",
                first: t[8].id,
                last: t.at(-1).id,
                attention: "none",
              },
            ],
            corrections: [
              { ids: [t[0].id], suggested: "metformin", kind: "replace" },
              {
                ids: [t[1].id, t[2].id],
                suggested: "acetaminophen",
                kind: "merge",
              },
            ],
          },
        });
      }
      return route.fulfill({
        json: {
          slides: [
            {
              kind: "main",
              text: "The portal vein carries blood toward the liver.",
              attention: "yellow",
            },
            {
              kind: "main",
              text: "The next narrative beat explains the connection.",
              attention: "none",
            },
          ],
        },
      });
    });
    await click("Analyze");
    await p.waitForFunction(() => review().cards.length === 3);
    assert.equal(await p.locator(".reviewColumn").count(), 3);
    assert.equal(await p.locator(".flag-yellow").count(), 1);
    if (process.env.STUDIO_CAPTURE) await p.screenshot({path:process.env.STUDIO_CAPTURE+"/review.png"});
    await click("Approve all");
    assert.deepEqual(
      await run(() => review().cards[0].words.map((w) => w.text)),
      ["metformin", "acetaminophen", "works."],
    );
    let merged = await run(() => review().cards[0].words[1]);
    assert.deepEqual(merged.ids, [initial[1].id, initial[2].id]);
    assert.equal(merged.a, initial[1].a);
    assert.equal(merged.b, initial[2].b);
    console.log(
      "N2/N4 PASS analysis sections, flags, correction merge & timings",
    );
    let word = p.locator(".reviewWords .wordIsland").first();
    await word.click({ modifiers: ["Alt"] });
    await p.keyboard.press("End");
    await p.keyboard.type("x");
    await p.keyboard.press("Escape");
    assert.equal(await run(() => review().cards[0].words[0].text), "metformin");
    await word.click();
    await p
      .locator(".reviewWords .wordIsland")
      .nth(1)
      .click({ modifiers: ["Shift"] });
    await p.keyboard.press("Control+g");
    assert.equal(
      await run(() => review().cards[0].words[0].expression),
      await run(() => review().cards[0].words[1].expression),
    );
    console.log("N1 review selection, inline cancel, group PASS");
    await p
      .locator(".reviewColumn")
      .nth(1)
      .getByRole("button", { name: "Regenerate section" })
      .click();
    await p.check("#adjustSlides");
    await p.check("#rw1");
    if (process.env.STUDIO_CAPTURE) await p.screenshot({path:process.env.STUDIO_CAPTURE+"/regenerate.png"});
    await p.click("#rewriteLength");
    await click("Regenerate");
    await p.waitForSelector("#acceptRewrite");
    assert.equal(req.mode, "rewrite");
    assert.equal(req.adjust_slides, true);
    assert.ok(
      req.options.includes("Polish") &&
        req.options.includes("Expand") &&
        req.options.includes("Correct"),
    );
    await p.click("#acceptRewrite");
    await p.waitForFunction(() => review().draftActive);
    assert.equal(await run(() => review().draft.length), 4);
    assert.equal(await run(() => review().cards.length), 3);
    console.log(
      "N5 PASS scoped regenerate, objectives, slide-count proposal; raw retained",
    );
    await p.getByRole("radio", { name: "Recorded" }).click();
    p.on("dialog", (d) => d.accept());
    await click("Create video");
    await p.waitForSelector("#board");
    assert.equal(await run(() => P.seq.length), 3);
    assert.equal(await run(() => P.seq[0].words[0].text), "metformin");
    assert.ok(Math.abs(await run(() => total() - review().duration)) < 1e-7);
    const before = await run(() => t);
    await p.locator("#nav0 .wordIsland").nth(1).click();
    assert.equal(await run(() => t), before);
    let target = p.locator("#nav1 .wordIsland").first();
    let from = await target.boundingBox(),
      to = await p.locator("#board").boundingBox();
    await p.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await p.mouse.down();
    await p.mouse.move(
      from.x + from.width / 2 + 8,
      from.y + from.height / 2 + 4,
      { steps: 4 },
    );
    await p.mouse.move(to.x + 150, to.y + 110, { steps: 20 });
    await p.mouse.up();
    await p.waitForFunction(() => scene(P.seq[1]).objects.length === 1);
    console.log(
      "N6 PASS handoff and actual mouse drag to word timestamp scene",
    );
    await p.evaluate(() => save());
    let id = await run(() => P.id);
    await p.reload();
    await p.waitForSelector(".logo");
    await p.evaluate((id) => openDoc(id), id);
    await p.waitForSelector("#board");
    assert.equal(await run(() => scene(P.seq[1]).objects.length), 1);
    await click("Narration");
    await p.waitForSelector("#review");
    assert.equal(await run(() => review().cards.length), 3);
    await click("Return to editor");
    await p.waitForSelector("#board");
    assert.equal(await run(() => scene(P.seq[1]).objects.length), 1);
    assert.deepEqual(errors, []);
    console.log("N6 PASS reopen and review roundtrip preserves artwork");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
