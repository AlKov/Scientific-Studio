# Scientific Studio 1.1.0

## Update an Intel Mac

1. Save your project, stop the previous server with Control-C in Terminal and copy `~/Library/Application Support/Scientific Studio/Projects` to a safe location. The new runtime reuses this database.
2. [Download the Intel ZIP](https://raw.githubusercontent.com/AlKov/Scientific-Studio/main/mac/Scientific-Studio-Intel-Mac.zip) on macOS 11 or later. Extract the entire folder. Keep Studio.zip beside Install Scientific Studio.command.
3. Review [the unsigned installer](mac/install.command) before opening it. If blocked, use System Settings → Privacy & Security → Open Anyway for that file only if you trust the source. Setup needs internet. Keep Terminal open while working.
4. Open http://127.0.0.1:8765 in Chrome if the browser did not open automatically. For future launches use Finder → Go → Go to Folder → `~/Applications` → Scientific Studio.command.

Open Settings to import vocabulary before starting a video. Import narration with Narrative sections enabled. Shift-click a range in Transcription, choose Group phrase and drag it to the canvas. Pick an illustration or upload your own. Check the visibility range and animation in Preview, then export MP4. Check the browser's Downloads for the file.

## Verification

Linux x86-64, Chromium, local Faster-Whisper and FFmpeg, isolated fixture databases. Tests combine browser input with direct editor state checks. [Test log](verification/sprint/results.txt) and [screenshots, decoded frames and exports](verification/sprint/).

| Gate | Result | Observed |
|---|---|---|
| G1 | PASS | Imported CSV, TXT, MD, DOCX and XLSX alongside comma input. Checked deduplication, spreadsheet selection, ASR request vocabulary and connector defaults. A separate server process read nine stored terms and #672320 at 10 px. |
| G2 | PASS | Two scenes with 23 timed tokens each. Total duration matched source within 1 ms. Corrected a word and grouped, ungrouped and regrouped tokens. |
| G3 | PASS | Dragged a term timed at 3 s with the playhead at 7 s. A manual object started at 7 s. Checked asset upload, lookup, representation and visibility. |
| G4 | PASS | Shift-selection defaulted to selected export. Merge retained duration and prior end boundaries. Checked undo, navigation, selection tracks and seek position. |
| G5 | PASS | Inline text, four shapes, 11 px curved connector, pencil animation, three bulk assets and collection search across projects. |
| G6 | PASS | Reopened a Save As copy with audio, asset, path and curve. Restored a 1280 × 720 backup. Decoded 30 fps landscape H.264 at 1920 × 1080 (10.800 s, AAC 10.780 s) and silent portrait at 1080 × 1920 (1 s). Verified PDF, PNG, fade and path frames. Mean absolute channel difference at 2.3 s was 0.35/255 against the playhead PNG. |
| M1–M6 regression | PASS | Includes unsafe SVG rejection, noncontiguous exported audio compared with reference, PDF order, loop, scrub and boundary edits. |
| Native Intel Mac and physical stylus | BLOCKED | No macOS or pen hardware available. The archive and shell syntax were checked on Linux. |

An initial inline editing test lost caret focus. The editor now preserves focus during canvas interaction. An early repeated audio fixture returned no words. Transcription now uses deterministic decoding and retries without hints when needed. The passing fixture uses two speech rates and a pause. Vocabulary hints cannot guarantee recognition. Segmentation uses sentences, pauses and duration. Separate static page layouts cannot be merged. Optional CSV metadata mapping and legacy DOC/XLS vocabulary imports are deferred.

## Reproduce

Follow the source setup in README.md including the local model, test catalog and Chromium. Install python-docx and openpyxl in the test environment for fixture generation. Use fresh test directories for each suite. Run the server in one terminal and the corresponding tests in a second from the repository root.

```sh
STUDIO_HOME="$(mktemp -d)" .venv/bin/python -c 'from server import app; app.run(port=8771)'
# Second terminal
.venv/bin/python sprint-fixtures.py
STUDIO_URL=http://127.0.0.1:8771 node sprint.cjs
.venv/bin/python sprint-verify.py
```

```sh
STUDIO_HOME="$(mktemp -d)" .venv/bin/python -c 'from server import app; app.run(port=8770)'
# Second terminal
STUDIO_URL=http://127.0.0.1:8770 npm test
```

## Changed files

- web/narrative.js, timing.js, editor.js and core.js handle transcript groups, navigation, scene operations, project defaults and saving.
- web/appearance.js, art.js and export.js handle editing, visibility, pencil paths, animation and rendering.
- web/preferences.js, library.js, index.html, style.css and server.py handle settings, imports, local asset management, speech hints and persistence.
- sprint.cjs, sprint-fixtures.py, sprint-verify.py, test.cjs, subset.cjs and verification/sprint cover acceptance and regression checks.
- bundle.py, package.json, package-lock.json, mac/install.command, mac/README.txt, the Intel ZIP, README.md and this report cover packaging and instructions.
