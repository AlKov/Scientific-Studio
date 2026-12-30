# Scientific Studio

Local scientific illustration and narrated video editor. The browser is the desktop UI. A Python process listens only on 127.0.0.1. No account, API key or public server is needed for the core local workflow. Optional DeepSeek narration tools require an explicitly configured API key. Installation and model download need internet once.

[Download Scientific Studio 1.2.0 for Intel Mac](https://raw.githubusercontent.com/AlKov/Scientific-Studio/main/mac/Scientific-Studio-Intel-Mac.zip) · [Upgrade steps and corrective sprint results](SPRINT02.md)

**Development branch 1.3.0-dev.2:** Narration Studio, with single-request plain-text DeepSeek analysis, local timestamp remapping, editable prompts and script regeneration. See [Corrective sprint](SPRINT04.md). The link above remains the stable 1.2.0 Intel package; this source preview is not a stable packaged upgrade.

## Install on macOS

Use a recent Chromium browser and Python 3.12. From an unpacked copy in a writable folder, with Homebrew installed, run the following commands.

```sh
brew install python@3.12 node ffmpeg cairo poppler
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm ci
sh setup-model.sh
sh launch.sh
```

Open http://127.0.0.1:8765 in Chrome. Keep the terminal open. Stop the service with Control-C after saving. Subsequent starts only need `sh launch.sh`. On Apple Silicon, if CairoSVG cannot locate libcairo for catalog publishing, set `export DYLD_FALLBACK_LIBRARY_PATH="$(brew --prefix)/lib"` in that terminal. This is a local browser application with CPU inference, without a signed Mac bundle. Linux was tested. Mac installation, fonts, codecs and performance still require validation.

The model script downloads and checks the four files of Systran/faster-whisper-tiny. If an upstream checksum changes, review the release before using it. For another local multilingual CTranslate2 Whisper model, set `STUDIO_MODEL=/absolute/path sh launch.sh`. Without a model, written projects and reopening existing files work. Audio creation reports a setup error and allows retry. A language code such as en or uk is optional. Topic, vocabulary and library aliases are local hints. Check terminology, punctuation and timing against your recording.

## First project

1. Upload fixtures/voice.wav, choose English with code en and create a video. Alternatively paste text for illustrated pages or choose Video for estimated timing. The synthetic sample, artwork and transcript are test material.
2. Video projects open Narration Studio first; review the slide cards, optionally enable DeepSeek in Settings, then choose Create video. In the visual editor drag any word directly onto the canvas to activate its own scene. Click selects, Shift-click extends selection, Cmd/Ctrl-click toggles words, Option-click edits inline. Cmd/Ctrl+G groups, Shift+Cmd/Ctrl+G ungroups and Option+Cmd/Ctrl+G merges selected adjacent words. Replay or seek with the timeline ruler. Transcript changes leave source audio and already placed labels intact.
3. Use the tool rail to add text, a wrapping text box, an illustration, a shape or an arrow. Click Image and upload fixtures/cell.svg. Select a label and use Image + label to change its representation. Drag between objects to attach an arrow. Enable Curved and drag its violet handle to bend it. Shift-click objects to group or align. Select a layer to unlock it. Alt-drag pans a zoomed canvas.
4. Drag timeline clips or navigator thumbnails to reorder. Drag the divider to transfer time. Option allows a free cut in estimated silence. Use the ruler to seek, then split with the scissors. Shift-click adjacent scenes to merge. Delete ripples the timeline and asks before removing narration from the sequence. Exit preview before manipulating art.
5. Use Cmd or Ctrl with C, X, V, F (front), B (back), D (duplicate), G (group or ungroup), Z, Shift-Z, S or A. Paste keeps coordinates and resets visibility. After copying, use the contextual clipboard button to paste into multiple destinations. Space plays or pauses. Escape clears selection.
6. Preview starts the selected scope. Play starts at the playhead. The scene end is exclusive. Loop repeats the chosen playback interval. Captions, mute and visual hiding are temporary. Export writes through browser downloads. Enable “Ask where to save each file” in browser settings to choose the folder. Multiple PNGs download as a ZIP. PDF is raster, with ISO page dimensions or 96 dpi digital sizing. Print artwork is rasterized at approximately 300 dpi. Video is 30 fps H.264 with AAC when narrated. The export resolution sets the shorter edge. New videos default to 1920 × 1080.

## Local storage

Keep one editing tab open per project. The default private data/studio.db contains current and previous JSON snapshots, raw transcript, original and normalized audio, personal assets and immutable official downloads. Set STUDIO_HOME to change the data directory. The default autosave delay is ten seconds after editing. Save before closing. The home history icon opens the previous save as a new project. Settings → Backup downloads a portable .studio file. Open backup on another installation restores a new copy. Backups contain private recordings. Keep them private and restore trusted files only. For whole-library backup, stop the app before copying the data folder.

## Official library

In another terminal, from the same directory, run these commands.

```sh
.venv/bin/python catalog.py --publish fixtures/cell.svg
.venv/bin/python catalog.py
```

Enter http://127.0.0.1:8766 in Settings under Official catalog URL. Reopen Image. The client fetches public metadata and thumbnails. Search runs locally. Choosing a result downloads its checksum-pinned original. Publish fixtures/v2.svg with the same key to test update behavior. Clear the URL for offline-only operation. Files in public/ are public by design. Set --key, --title, --aliases, --language, --creator, --license and --category explicitly when publishing your own work. Only publish assets whose rights allow redistribution.

For a VPS, provision TLS and a dedicated static directory. Copy only public/ via SSH under an authorized publisher account. Upload blobs before replacing catalog.json atomically. Keep old hashes. The web server should have read-only access. Disable listing and writes. Allow GET and HEAD, enable access logs, apply a request rate limit, send Access-Control-Allow-Origin for the local editor origin, disable caching of catalog.json and allow immutable caching for hash paths. Back up the directory and metadata before publishing. Remove an entry from the manifest to retire it. Never expose the Flask process, home folder, database, SSH key or private project backups. The bundled HTTP staging server is loopback only.

## Verification

Run in a disposable unpacked copy with an empty data directory. The tests create projects, replace the fixture catalog entry and write evidence/. Start the editor and staging server as above. Set CHROME to the Chromium executable on your machine. For macOS use `export CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`.

```sh
mkdir -p evidence
node test.cjs
.venv/bin/python verify.py
node subset.cjs
```

The optional check.py re-transcribes the synthetic fixture and rewrites fixtures/timed.json. Running bundle.py builds an allowlisted source archive under ../output, excluding all user data, dependencies and model weights. See COVERAGE.md for results and limitations.

## Sample outputs

The handoff archive includes verification/ with live workspace screenshots, the tested PNGs, narrated and silent videos, PDFs, a sample .studio backup and the final test log. To inspect an editable example without downloading an ASR model, choose Open backup and select verification/backup.studio. The example deliberately exercises copying and version pinning, so some objects overlap. Move them using the layer stack. The test-only sample text and generated speech are provided for workflow checks.
