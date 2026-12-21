# Scientific Studio 1.2.0 · Corrective Sprint 02

## Install and launch on an Intel Mac

1. Save, press Control-C in the old server's Terminal and copy `~/Library/Application Support/Scientific Studio/Projects` somewhere safe. The update reuses that folder. No project conversion is required.
2. [Download the Intel Mac ZIP](https://raw.githubusercontent.com/AlKov/Scientific-Studio/main/mac/Scientific-Studio-Intel-Mac.zip) and extract it completely. Keep the inner Studio.zip in the extracted folder. Setup needs internet and macOS 11 or newer.
3. Review [the installer](mac/install.command) and double-click **Install Scientific Studio.command**. It is unsigned. If blocked, only use **System Settings → Privacy & Security → Open Anyway** for that file if you trust its source. Keep Terminal open.
4. Open http://127.0.0.1:8765 in Chrome if it does not launch automatically. For later launches, open `~/Applications/Scientific Studio.command`.

## Editing changes

Drag from the narrative or transcription track directly onto the canvas. The old handler blocked a drag when the active scene differed from the word's scene. The new handler maps the first source token through the current clip's audio intervals and silence. It keeps the original draggable in the document while the canvas updates. Drop reads a single-use drag identifier and converts browser coordinates through the displayed artboard bounds. A group across scenes retains its individual tokens and places the label in the first token's scene.

Double-click the title above the canvas to rename a scene. Click empty canvas space for scene properties. Drag a marquee to select unlocked, visible objects whose bounding boxes intersect it. Select adjacent clips with Shift to merge them. Delete removes selected intervals and ripples subsequent clips. Deleting every scene leaves one empty scene so the project stays editable. Undo restores the original sequence. The source recording stays in the project.

The final hold field replaces the existing trailing hold. A scene-end object follows changes in duration. An explicit end stays fixed within the scene. Text boxes retain overflow text and show a warning when selected. Pencil smoothing derives a simpler path from the original stored samples. Existing paths keep their prior rendering until smoothing is enabled.

## Test evidence

The browser checks use Chromium on Linux x86-64, Playwright mouse and keyboard input, state assertions, local fixture databases and actual FFmpeg output. [Screenshots and logs](verification/s2/) include the [original failure](verification/s2/before.png). The controlled 30-second test uses fixed transcript times over repeated fixture audio. The separate G suite uses actual local transcription.

A second reproducer showed the [export notification covering the timeline](verification/s2/before-notice.png). Notifications now ignore pointer events. The post-export drag resolved to project second 25 after reorder, a 2 s hold and merge. Splitting at local second 12 kept project second 25 while changing the label from local second 15 to 3. The [cross-scene group](verification/s2/A1-group.png) retained both token IDs. A canceled drag added nothing. A static-page drop activated the source page.

| Check | Result | Evidence |
|---|---|---|
| A1 | PASS | [Fresh project](verification/s2/A1-none.png), [first scene selected](verification/s2/A1-first.png), [third scene selected with pan and zoom](verification/s2/A1-third.png). Each mouse drop placed one selected Portal label within one display pixel, 3 s local, 13–20 s project. Undo, redo, reopen, preview and decoded [MP4](verification/s2/drop.mp4) checked at 12.9 and 13.1 s. G3 covered SVG upload and keyword matching. |
| A2 | PASS | [Shift-selection](verification/s2/A2.png), merge kept 30 s and bounded the label at 20 s. Split at 7 s, delete reduced total to 27 s, undo restored 30 s and the audio map. |
| A3 | PASS | [Marquee](verification/s2/A3.png) selected three of four shapes. Duplicate and cross-scene paste retained coordinates with independent IDs. Tested undo and canvas versus text select-all. |
| A4 | PASS | [Scene properties](verification/s2/A4.png) after title edit, hold change from 0.5 to 1.0 s and project-wide color. Base 3.92 s became 4.92 s. The fixture places the split in a pause because splits inside words snap to word boundaries. |
| A5 | PASS | [Connector](verification/s2/A5.png) with both arrowheads, bend reset and restore, animation disabled and 1.25–3 s visibility. |
| A6 | PASS | [Area text](verification/s2/A6-text.png), transparent point text, four shapes, [dashed pencil](verification/s2/A6.png), reversible smoothing and save/reopen. |
| G1–G6 and M1–M6 | PASS | Local speech recognition, asset workflow, legacy projects, rendering, PNG/PDF, noncontiguous audio export and playback checks. |
| Native Mac and physical pen | BLOCKED | No Mac or stylus available. Installer syntax and packaged source were checked on Linux. |

## Reproduce

After source setup in README.md, install FFmpeg and Chromium. From the repository root start an isolated server in one terminal.

```sh
STUDIO_HOME="$(mktemp -d)" .venv/bin/python -c 'from server import app;app.run(port=8780)'
```

In a second terminal from the same directory run the following. Set CHROME to your Chromium executable if different from /usr/bin/chromium.

```sh
mkdir -p evidence verification/s2
node sprint2.cjs
```

For the earlier suites follow [the previous test setup](SPRINT.md) with separate fresh test servers. Run `STUDIO_URL=http://127.0.0.1:8781 node sprint.cjs` then `.venv/bin/python sprint-verify.py` and `STUDIO_URL=http://127.0.0.1:8782 npm test` with the local test catalog.

## Files

- web/editor.js, narrative.js and timing.js handle drag routing, selections, toolbar commands, title editing, hold and interval mapping.
- web/art.js, appearance.js, preferences.js and style.css handle canvas gestures, text bounds, paths, controls and styling.
- sprint2.cjs, sprint.cjs, test.cjs and verification/s2 cover browser and media verification.
- README.md, SPRINT02.md, bundle.py, package.json, package-lock.json, mac/README.txt, mac/install.command and mac/Scientific-Studio-Intel-Mac.zip cover documentation and packaging.
