const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const p = await b.newPage({ viewport: { width: 1440, height: 960 } });
  p.setDefaultTimeout(12000);
  let errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const click = (t) =>
      p.getByRole("button", { name: t, exact: true }).first().click(),
    run = (f) => p.evaluate(f);
  try {
    await p.goto(process.env.STUDIO_URL || "http://127.0.0.1:8765");
    await p.waitForSelector(".logo");
    const raw = JSON.parse(fs.readFileSync("fixtures/timed.json", "utf8"));
    // Real imported audio and real local playback/scene map. The ASR result is the previously recorded fixture.
    await p.route("**/asr", (r) => r.fulfill({ json: raw }));
    await p.setInputFiles("#file", "fixtures/voice.wav");
    await p.waitForSelector("#segment");
    await p.selectOption("#segment", "Manual");
    await click("Create project");
    await p.waitForSelector("#review");
    let orig = await run(() => ({
      id: P.id,
      d: media.duration,
      raw: media.raw.words.length,
      wav: media.wav.length,
    }));
    assert.ok(orig.d > 8);
    assert.ok(orig.raw > 8);
    await p.locator(".reviewWords .wordIsland").nth(5).click();
    await p
      .getByRole("button", { name: "Split before selected word" })
      .first()
      .click();
    assert.equal(await run(() => review().cards.length), 2);
    const boundary = await run(() => review().cards[1].words[0].a);
    await p
      .locator(".reviewCard")
      .first()
      .getByRole("button", { name: "Edit slide script" })
      .click();
    await p.fill(
      "#reviewText",
      "This revised narration is deliberately much longer than the first recording. It uses a distinct draft.",
    );
    await click("Save revision");
    assert.equal(await run(() => review().draftActive), true);
    await click("Create video");
    await p.waitForSelector("#modal");
    await click("Create silent video copy");
    await p.waitForSelector("#board");
    assert.equal(await run(() => !!buffer), false);
    assert.notEqual(await run(() => P.id), orig.id);
    assert.equal(await run(() => P.seq.length), 2);
    assert.equal(await run(() => P.seq[0].words[0].text), "This");
    await run(() => save());
    // Original saved project still retains actual audio and raw words.
    await p.evaluate(async (id) => {
      await openDoc(id);
    }, orig.id);
    await p.waitForSelector("#review");
    assert.equal(await run(() => media.wav.length), orig.wav);
    assert.equal(await run(() => media.raw.words.length), orig.raw);
    await p.getByRole("radio", { name: "Recorded" }).click();
    await click("Create video");
    await p.waitForSelector("#board");
    assert.equal(await run(() => P.seq.length), 2);
    assert.ok(Math.abs((await run(() => total())) - orig.d) < 1e-6);
    assert.ok(Math.abs((await run(() => P.seq[0].d)) - boundary) < 1e-6);
    assert.equal(await run(() => P.seq[1].parts[0].src), boundary);
    await p
      .locator("#nav1 .wordIsland")
      .first()
      .click({ modifiers: ["Alt"] });
    await p.locator(".editingWord").fill("Corrected");
    await p.keyboard.press("Enter");
    assert.equal(await run(() => P.seq[1].words[0].text), "Corrected");
    assert.equal(await run(() => P.seq[1].words[0].a), 0);
    assert.deepEqual(errors, []);
    console.log(
      "N6 audio fixture PASS: actual audio import, split, raw retention, silent revised copy, original timed handoff, inline correction.",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
