---
title: Morning Brief Implementation Todo (from Setup Guide)
date: 2026-02-15
category: Project
---

# Morning Brief Implementation Todo

## Parsed from
`Zyga_Morning_Brief__System_Prompt_Template__Setup_Guide.pdf`

## Task List + Execution Status

1. **Extract and codify guide into reusable playbook**
   - Status: ✅ Done
   - Output: `prompts/morning-brief-playbook.md`

2. **Implement TTS sanitization utility**
   - Status: ✅ Done
   - Output: `voice/sanitize_for_tts.py`

3. **Align morning cron job with playbook requirements**
   - Status: ✅ Done
   - Job: `zyga:morning-voice-briefing-06-30-ist`
   - Added constraints: two-output requirement, section order, freshness/sources, <750-word TTS, sanitizer invocation, voice config.

4. **Set voice defaults to Ava Multilingual for edge-tts flow**
   - Status: ✅ Done (enforced in cron instructions)
   - Voice: `en-US-AvaMultilingualNeural`, rate `+5%`, pitch `+0Hz`

5. **Ensure delivery + logging contract is explicit**
   - Status: ✅ Done
   - Added requirements: docs index update, activity log append, Telegram delivery + fallback behavior on partial failures.

6. **Run a quick sanitizer smoke test**
   - Status: ✅ Done
   - Result: markdown stripped, symbols normalized, URL removed.

## Optional next hardening tasks

7. Add script to auto-generate both markdown + TTS templates from a single structured JSON payload.
8. Add automated freshness check (reject article older than 24h unless explicitly whitelisted).
9. Add source-diversity rule (min 4 distinct domains in final brief).
