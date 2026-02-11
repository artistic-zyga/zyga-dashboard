#!/usr/bin/env python3
"""Extract readable text from a .docx file using only Python stdlib."""

from __future__ import annotations

import argparse
import sys
import zipfile
import xml.etree.ElementTree as ET

W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
NS = {"w": W_NS}


def iter_block_items(root: ET.Element):
    body = root.find("w:body", NS)
    if body is None:
        return []
    return list(body)


def text_from_paragraph(p: ET.Element) -> str:
    parts = []
    for t in p.findall(".//w:t", NS):
        parts.append(t.text or "")
    return "".join(parts).strip()


def text_from_table(tbl: ET.Element) -> list[str]:
    rows = []
    for tr in tbl.findall("w:tr", NS):
        cells = []
        for tc in tr.findall("w:tc", NS):
            paras = [text_from_paragraph(p) for p in tc.findall("w:p", NS)]
            cell_text = " ".join([p for p in paras if p]).strip()
            cells.append(cell_text)
        if any(cells):
            rows.append(" | ".join(cells))
    return rows


def extract_docx_text(path: str) -> str:
    with zipfile.ZipFile(path, "r") as zf:
        xml_bytes = zf.read("word/document.xml")

    root = ET.fromstring(xml_bytes)
    out: list[str] = []

    for item in iter_block_items(root):
        tag = item.tag
        if tag == f"{{{W_NS}}}p":
            line = text_from_paragraph(item)
            if line:
                out.append(line)
        elif tag == f"{{{W_NS}}}tbl":
            table_lines = text_from_table(item)
            if table_lines:
                out.append("[Table]")
                out.extend(table_lines)

    return "\n".join(out).strip() + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description="Extract text from DOCX")
    parser.add_argument("docx_path", help="Path to .docx file")
    args = parser.parse_args()

    try:
        text = extract_docx_text(args.docx_path)
        sys.stdout.write(text)
        return 0
    except FileNotFoundError:
        print(f"File not found: {args.docx_path}", file=sys.stderr)
        return 2
    except KeyError:
        print("Invalid DOCX: missing word/document.xml", file=sys.stderr)
        return 3
    except zipfile.BadZipFile:
        print("Invalid DOCX/ZIP file", file=sys.stderr)
        return 4
    except Exception as e:  # pragma: no cover
        print(f"Failed to extract DOCX: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
