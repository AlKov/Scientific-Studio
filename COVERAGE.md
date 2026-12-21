# Scientific Studio · implementation and verification

## Scope and architecture

The supplied Scientific_Studio_PRD.md identifies itself as revision 1.1. No 1.2 file was supplied. The master request and ten static wireframes take precedence for source-first entry, the vertical tools, geometry, timing, selected video, print pages and basic PDF. PR-02 consequently uses blank scenes within a project. Beta-only material and network AI are excluded.

The application is a modular browser client plus a local Python process. Konva provides bounding handles, transforms, area text and browser font rendering. Using canvas simplifies shared rendering and clipping. The trade-off is raster PDF. core.js owns project state, history, source entry and save scheduling. art.js builds the same nodes for the live canvas and offscreen compositions. timing.js owns source/silence segments and the Web Audio clock. editor.js projects that state into controls, navigator and timeline. library.js manages immutable cache entries and backups. export.js evaluates only visibility changes, rounds cumulative cuts to frame boundaries and assembles selected narration. server.py handles FFmpeg, Faster-Whisper, validation, SQLite and in-process jobs. catalog.py publishes a content-addressed static library independently.

The schema starts at version 1. Each placement references a scene definition. Copies get independent object IDs. Time is in seconds. The original recording, mono working audio, raw timed words and corrected spans are kept separately within the document. SQLite transactions retain the previous save. This is a single-user local application. There is no distributed lock or collaborative merge.

## Reproduction and observed results

Linux x86-64, Python 3.12.14, Node 24, Debian Chromium, 1440×900 browser, CPU int8 Faster-Whisper 1.2.1 and PyAV 16.1.0. No target Mac or remote server was used. Tests launch a fresh Chromium process per gate. They mix real browser input with calls to the application’s actual state transitions. A passing gate refers only to its assertions. The test flow spans multiple launches and opens saved projects. The first four gate names follow the master request's order.

Setup checks included `uv venv .clean`, `uv pip install --python .clean/bin/python -r requirements.txt` and `.clean/bin/python check.py`. ASR returned HTTP 200 and timestamped words beginning with Water at 0–0.42 s. A first attempt using PyAV 19 failed with a metadata_errors argument error. The pin fixes that incompatibility. The fixture is about 9.1 s of synthetic English generated locally using meSpeak en-us at speed 140 from fixtures/sample.txt. The cell SVG and color variant were created for these tests. fixtures/timed.json is real fixture inference. Neither the transcript nor the drawing is vetted educational material.

Staging used `.venv/bin/python catalog.py --publish fixtures/cell.svg` and `.venv/bin/python catalog.py`. A complete run used `STUDIO_HOME=data-check .venv/bin/python server.py` and `node test.cjs` followed by `.clean/bin/python verify.py` and `node subset.cjs`. README gives the equivalent clean install. Tests expect an empty database and a writable fixture staging catalog. Keep them separate from real work.

| Gate | Result | Assertions and evidence |
|---|---|---|
| M1 | PASS | Text entry, pointer shape creation, resize and move, lock, grouping, rotation property, ungroup, copy, order, undo/redo, Save As and reload. M1.png |
| M2 | PASS | Uploaded WAV, CPU ASR, shift selection, replacement with “travels through”, stable source IDs, actual drag to canvas and correct reveal start. M2.png |
| M3 | PASS | Split, resize and reorder maintain total, hold adds one second, paste makes independent objects, split interval edges agree, merge preserves time, undo and narrated clock advance. M3.png |
| M4 | PASS | SVG registration, aliases, image placement, attached curved connector, inclusive start and exclusive end. M4.png |
| M5 | PASS | PNG composition and playhead, ordered PDF, narrated and silent MP4, cancellation, static project without timeline and page reorder. M5.png and sample files |
| M6 | PASS | Cached two published versions, forced catalog offline, autosave, previous snapshot, portable backup and restore. M6.png |

The first version refresh failed because the browser reused a manifest. The final client requests no-store metadata. M4A previously produced an empty stream when piped to FFmpeg. A restricted, seekable temporary input and a positive-duration check fixed it.

Additional output checks ran ffprobe, FFmpeg frame extraction, Pillow, pdfinfo and pdftoppm through verify.py. H.264 at 1280×720 and 30 fps lasted 10.133333 seconds, AAC 10.114 seconds. Silent MP4 lasted 2 seconds with one stream. The matching decoded video frame differed from the playhead PNG by 0.257 mean absolute channel levels out of 255 in the expanded run. Both PDFs had two pages. The print PDF measured 595.276 by 841.89 points (A4) and rasterized in mint then white order. Cancelling an extended render sent POST /job successfully and the render exited with the expected cancellation error. The subset test inserted a three-second red scene between two narrated scenes, exported only the outer scenes and matched the reference decoded audio digest. It also exercised a looping current scene, ruler seek and boundary pointer drag. Service checks accepted WAV, MP3, M4A, TXT, RTF, DOCX, PNG and JPEG, rejected bad audio, DOC and four unsafe SVG examples, and checked request and Host guards.

## Requirement ledger

**Tested** denotes exercised behavior. **Unverified** denotes implemented behavior without a direct acceptance test. **Partial** identifies incomplete acceptance or an explicit deviation. Individual notes qualify mixed rows.

| ID | Status | Evidence and limits |
|---|---|---|
| PR-01 | Tested | M1, M6. Save, copy, reload, timed save, rename and recover previous. Hard process termination unverified. |
| PR-02 | Tested | Source entry and blank scenes per master request. |
| PR-03 | Tested | M6 restored a new copy with referenced assets and recording. Second physical machine unverified. |
| IN-01 | Tested | All three audio containers decoded and duration checked. M3 waveform inspected visually. |
| IN-02 | Tested | Paragraphs and Unicode via service and browser. Legacy DOC rejected. |
| TR-01 | Tested | M2 real English inference and raw intervals. Automatic language and Ukrainian accuracy unverified. |
| TR-02 | Unverified | Topic and alias hints passed to the provider. Influence and multilingual vocabulary quality unmeasured. |
| TR-03 | Tested | Phrase merge with original IDs retained. Double-click and correction-specific undo not separately asserted. |
| TR-04 | Unverified | Word seek and bounded replay implemented. No listening test. |
| TR-05 | Tested | M2 shift selection, drag and reveal. |
| TR-06 | Tested | Estimated punctuation-aware timing, manual duration. Rate variations unverified. |
| SC-01 | Tested | M3 and subset. Optional name and some pointer paths unverified. |
| SC-02 | Tested | Split and pointer boundary, contiguous total. No exhaustive test of cuts in very short tokens. |
| SC-03 | Tested | One-second silent insertion, source survives. |
| SC-04 | Tested | Merge and undo. First-scene and confirmed remove-with-audio paths unverified. |
| SC-05 | Unverified | Scene background used in PDF. Apply-to-all control untested. |
| SC-06 | Tested | Independent placement and definition, current-scene export. |
| SC-07 | Unverified | Full clone and composition-only clone onto new five-second placement. |
| CV-01 | Tested | 16:9 and physical A4. Remaining presets, orientation and custom sizes unverified. |
| CV-02 | Unverified | Point label tested. Drag-box wrapping and reflow unverified. |
| CV-03 | Tested | Greek characters rendered. Typeface, alignment and multiline controls unverified. |
| CV-04 | Partial | Pointer move, proportional resize, clipping and rotation model. Konva uses a dedicated outside rotation handle rather than corner hover. |
| CV-05 | Tested | Ordering and locked pointer behavior. Layer dragging and hide toggling unverified. |
| CV-06 | Tested | Group, transform, ungroup, undo/redo. Six alignment actions unverified. |
| CV-07 | Tested | App clipboard and independent copies. Mac shortcuts unverified. Clipboard clears on project change. |
| CV-08 | Tested | Cross-scene paste and independent IDs. Batch destination UI and connector remapping unverified. |
| CV-09 | Tested | No persistent objects or symbols. |
| AS-01 | Tested | M4 and M6 personal and official search. |
| AS-02 | Tested | SVG reuse, raster validation and unsafe inputs. The SVG allowlist intentionally rejects styles, embedded images and URL paint references. |
| AS-03 | Partial | Metadata includes language, comma-separated aliases, creator, provenance, licensing, category and brand. One alias language per registration. |
| AS-04 | Unverified | Three choices, replacement and matching implemented. M4 used direct Image upload. |
| AS-05 | Unverified | Aspect-preserving corner resize, compass and styling controls. |
| AS-06 | Tested | Content hashes, cache, new versions and blocked catalog. |
| CN-01 | Tested | Attached curved arrow in M4. Free-end, cap, reverse, curvature pointer and motion paths of attached endpoints unverified. Attachment uses object bounds, which may differ from transparent artwork edges. |
| CN-02 | Tested | M4 independent arrow interval. |
| TM-01 | Tested | Clock advancement, silent render, hold, subset audio equality. Long-form drift unmeasured. |
| TM-02 | Tested | Phrase start, visibility predicate and rendered frame. |
| TM-03 | Tested | Split and custom hide. Handle drags unverified. |
| TM-04 | Tested | Project play, scene loop, seek, timeline. Pause/resume unverified. |
| TM-05 | Unverified | Preview-only mute, captions and visual hiding. Captions are a temporary overlay. |
| EX-01 | Tested | H.264/AAC, silent, selected narration. 1080p unverified. |
| EX-02 | Tested | Current composition, playhead PNG and ordered raster PDF. Multi-PNG ZIP unverified. |
| EX-03 | Partial | Cancel, progress and temporary directory cleanup paths implemented. Warning covers all scenes. Merge in editor, file location via browser downloads. |
| UX-01 | Tested | Desktop layout in live Chromium, M1–M6. Keyboard-only operation not comprehensively tested. |
| UX-02 | Tested | English UI, Greek and Cyrillic text. Coverage depends on local fonts. |
| UX-03 | Tested | Account-free loopback app and read-only staging. VPS instructions only. |
| UX-04 | Tested | True thumbnails, excerpts, scene changes, timing and paste. Fine-grained refresh across every action unverified. |
| UX-05 | Unverified | Segments, compass, labels and times present. No accessibility audit. |
| UX-06 | Tested | Simultaneous layers and properties inspected. Dock resize behavior varies by browser. |
| UX-07 | Tested | Vertical creation tools and contextual formatting per master request. |

## Known limits

- No Mac runtime test, signed installer, production VPS, human scientific review, microphone recording or externally supplied voiceover. The ASR fixture had incorrect words. Review every transcript before publishing.
- The app keeps audio and raster transitions in memory and posts JSON capped at 512 MiB. Large projects, extreme sizes, 50-object playback and ten-minute exports are unprofiled. Jobs do not survive service restart. A single unusually dense scene may delay cancellation during raster preparation.
- Projects are for one local user. Only one previous save is retained. Trusted backups only. The first schema has no migration from an older product. Multi-tab conflict resolution, power-loss injection, malicious backup fuzzing and corrupted SQLite repair were not tested.
- Some complex connector/group edits are constrained. Group connected endpoints together. Pixel-perfect anchoring to transparent shapes, arbitrary SVG support and vector PDFs are outside this implementation.
- The test scripts exercise state operations as well as DOM gestures. Passing these checks does not establish hardware compatibility or exhaustive interaction coverage.

## Final package check

The final run used `STUDIO_HOME=data-final .clean/bin/python server.py` and `npm test` with the local staging endpoint running. See verification/results.txt for the command output. The downloaded source ZIP was checked with unzip -t. In a separate unpacked directory `npm ci --ignore-scripts` installed six packages. No Python environment, model, private database or catalog credentials are shipped.
