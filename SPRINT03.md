# Sprint 03 — Narration Studio (1.3.0-dev.1)
Base: 1.2.0 / 199ad5b. Development preview; do not replace the stable Intel installer yet.

## User-facing changes
- Video projects enter a saved Narration Studio before the visual editor. Audio still transcribes locally with Whisper; written video uses estimated time. Illustrated pages keep the previous flow.
- Three columns contain source-word cards (Introduction, Mechanism of action, Outro). Scientific attention flags are provisional and can be marked reviewed. Rename column headers, edit individual source words, split at a selected word, merge adjacent cards, and adjust section assignments without reordering speech.
- DeepSeek settings are local; automatic analysis runs only when explicitly enabled and configured. Only the selected transcript and relevant language/vocabulary data are submitted. API credentials are kept in a private local settings file, not project backups or browser storage; the DEEPSEEK_API_KEY environment variable takes precedence. Use Settings → AI narration or DeepSeek settings in review. A failed request leaves manual workflow available. Follow current provider model availability; default deepseek-flash, configurable.
- DeepSeek proposes exact source token ranges and correction chips. Reject, accept individually or approve all. Nonconsecutive, overlapping, stale or invalid suggestions are not silently applied. Scientific flags are not a substitute for source verification.
- Regenerate a slide, section or entire script. Polish, Expand, Condense, Correct are independent switches. Target length is approximate; Adjust slide count is off by default. A rewrite is previewed and accepted explicitly. Original audio and raw recognition remain unchanged. Revised script is separate from recorded text.
- Create video maps approved recorded slides to actual source intervals, keeps total recording time, and opens the original visual editor. A revised script can be saved as a separate silent video with estimated timing without altering the source project. Reopening review after drawing and creating a changed sequence uses a copy rather than discarding artwork.
- Mint word islands; orange selection; Shift and Cmd/Ctrl multiple selection; Option-click inline text edit; Cmd/Ctrl+G group, Shift+Cmd/Ctrl+G ungroup, Option+Cmd/Ctrl+G lexical merge. Grouped words retain individual source IDs. Selection does not seek. Drag automatically targets its timestamp's scene (existing 1.2 behavior).

## Test report (December 29, 2026)
Environment: Linux, Chromium 158 via Playwright, local Flask/SQLite, real FFmpeg. Python provider tests use injected fake responses; browser AI responses mocked. No account key or paid API call made. Audio test imports actual existing voice.wav fixture and reuses its previously generated timed.json ASR results; local Whisper inference not rerun in this environment.

| Gate | Result |
|---|---|
| Provider validation | PASS — five cases: valid proposal, omitted range, unknown IDs, overlapping corrections, locked/adjustable slide count. |
| N1 word interaction | PASS for tested review selection, Option inline cancel, grouping, editor inline commit, scene-targeted actual drag. Full keyboard/platform coverage remains pending. |
| N2/N4 review and correction | PASS — structured three-column response, flags, bulk replace and merge, original token IDs/timestamps retained. |
| N3 live DeepSeek | BLOCKED — no configured real key; network adapter implemented; responses mocked for tests. |
| N5 regeneration | PASS — independent toggles and adjustable slide count sent; scoped draft accepted, original unchanged. |
| N6 timeline handoff | PASS — real browser pointer drag, saved/reopened scene and return to review preserves artwork. Audio fixture test: actual audio import, split, raw retention, separate silent revised-script copy, recorded audio source offsets and duration preserved. |
| N7 corrective regression | PASS — sprint2.cjs A1–A6, including three initial selection states, cross-scene grouping, edit map, preview, actual Full-HD H.264 MP4. |
| Prior G/M complete suites | NOT RUN in full — updated entry-point and direct correction steps for new workflow; actual ASR/full rendering verification still required. |
| Native macOS and physical pen | BLOCKED. |

Reproduce with disposable STUDIO_HOME, npm ci, Python dependencies and running server:
- python sprint3-provider.py
- CHROME=/path/to/chromium node sprint3.cjs
- CHROME=/path/to/chromium node sprint3-audio.cjs
- CHROME=/path/to/chromium STUDIO_URL=http://127.0.0.1:8765 node sprint2.cjs

## Remaining work before stable 1.3.0
- Real DeepSeek test with owner's configured key; representative scientific narration, long inputs, multilingual pronunciation and accuracy review; expand malformed/stale-response and undo tests.
- Full original G/M suites, native Intel Mac installer validation. Existing main installer remains version 1.2.0; source builder includes the new files but no stable installer upgrade is published from this branch.
- Freeform extra sections/subsections, section-level split, drag/reorder in review, and more granular slide boundary adjustments beyond current split/merge and ordered section reassignment.
- First real cloned-voice TTS provider and audio-aligned timing are the next milestone (proposed 1.4.0), not implemented in this preview. Provider-neutral contract: approved script revision + generated audio + verified word/character alignment → actual scene intervals; estimate is not accurate synchronization. Preserve source, revised script and generated audio as distinct versions. Reuse existing visual sequence/timing engine; retain artwork on later re-narration through safe remapping or a copy.
