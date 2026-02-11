---
name: docx-reader
description: Read and extract text from .docx files into plain text/markdown-friendly output. Use when a user shares a DOCX PRD, report, proposal, or notes and asks to review, summarize, or implement from it.
---

- Use `scripts/extract_docx_text.py` to extract text from DOCX files without external dependencies.
- Preserve paragraph order and basic table row structure.
- After extraction, summarize key requirements and convert them into actionable tasks.

## Commands

Extract full text:

```bash
python3 scripts/extract_docx_text.py /absolute/path/to/file.docx
```

Write output to file:

```bash
python3 scripts/extract_docx_text.py /absolute/path/to/file.docx > /tmp/doc.txt
```

## Notes

- DOCX is a ZIP containing XML; this skill reads `word/document.xml` directly.
- If the DOCX is malformed or encrypted, ask for a re-exported `.docx` (not `.pages`/`.gdoc`).
