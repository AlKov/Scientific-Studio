# Narration Studio 1.3.0-dev.2 — corrective sprint

## Implementation
- One DeepSeek request for initial analysis. Payload contains continuous readable transcript, language and vocabulary. No word IDs or timestamps are sent.
- DeepSeek proposes chronological intro/MOA/outro scenes using short source quotations, scientific attention flags and correction pairs. Start/end quotes provide redundant exact boundary anchors. Local code maps these quotes to existing timed words, validates complete coverage and refuses ambiguous boundaries. Corrections are proposed, not applied without approval.
- The default prompt defines background and pathophysiology as introduction, actual specific medication activity as MOA, and implications/adverse effects/conclusion as outro. No fixed scene count; multi-sentence visual concepts are preferred.
- Existing projects can reanalyze; failure is visible and does not discard existing results. No automatic extra API requests or retries.
- New projects enter review with unclassified transcript, without preassigned MOA cards. Corrected text retains timing; revised script remains a distinct version.
- Analysis and regeneration prompts are editable and persistent, with reset controls. Response inspectable from Analysis details. Analysis runs automatically after import when a key is configured.
- Existing credentials/projects/library persist across runtime installs. The optional private-test seed is only used if no saved key exists; it is excluded from public Git/source. Normal builds have no seed.
- Explicit low reasoning effort and 32,768 output-token ceiling avoid the earlier 8,192 total-token truncation. This is an upper bound, not an amount automatically billed. No model-generated timestamps.

## Acceptance evidence
- Real provider testing on synthetic 2,534-word narration: earlier 8,192 limit truncated; non-thinking variant over-segmented and had a mismatched quote. Final low-effort prompt completed in 31.6s in one API request: 18 intro, 8 MOA, 7 outro, six proposed corrections, two preliminary scientific flags. Actual response saved in fixtures/long-analysis-response.json.
- Local mapping retained all 2,534 words and original timestamps; six corrections mapped; zero unresolved. Correct boundaries for onset of medication-specific mechanism and closing implications.
- Browser integration replayed the actual provider response through the UI using a timestamp-estimated text project: auto-analysis, three columns, correction approval, retained result on a simulated failed explicit reanalysis, 33-scene editor handoff. Separate audio regression used a real WAV and recorded ASR fixture, not fresh ASR.
- Provider unit tests, word editing, group/merge, scoped regeneration, drag-and-drop, save/reopen and real audio fixture regression passed.
- User's own recording was not supplied for this test. Scientific flags are preliminary AI review, not verification. Native macOS installation has not been executed here.
