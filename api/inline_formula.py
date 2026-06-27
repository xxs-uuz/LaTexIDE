from __future__ import annotations

import re
from typing import TypedDict


TAG_PATTERN = re.compile(r"</?f>", re.IGNORECASE)


class InlineFormulaToken(TypedDict):
    type: str
    content: str


def parse_inline_formula_tokens(content: str) -> tuple[list[InlineFormulaToken], list[str]]:
    source = str(content or "")
    tokens: list[InlineFormulaToken] = []
    issues: list[str] = []
    cursor = 0
    open_tag: dict[str, str | int] | None = None

    while cursor < len(source):
        next_tag = _find_next_tag(source, cursor)

        if open_tag is None:
            if next_tag is None:
                _push_text_token(tokens, source[cursor:])
                break
            _push_text_token(tokens, source[cursor : int(next_tag["index"])])
            if next_tag["kind"] == "close":
                issues.append("检测到未匹配的 </f> 结束标记。")
                cursor = int(next_tag["index"]) + len(str(next_tag["raw"]))
                continue
            open_tag = next_tag
            cursor = int(next_tag["index"]) + len(str(next_tag["raw"]))
            continue

        if next_tag is None:
            issues.append("检测到未闭合的 <f> 公式占位符。")
            break
        if next_tag["kind"] == "open":
            issues.append("公式占位符不支持嵌套，请先闭合前一个 <f></f>。")
            cursor = int(next_tag["index"]) + len(str(next_tag["raw"]))
            continue
        tokens.append(
            {
                "type": "formula",
                "content": source[int(open_tag["index"]) + len(str(open_tag["raw"])) : int(next_tag["index"])],
            }
        )
        cursor = int(next_tag["index"]) + len(str(next_tag["raw"]))
        open_tag = None

    if open_tag is not None and "检测到未闭合的 <f> 公式占位符。" not in issues:
        issues.append("检测到未闭合的 <f> 公式占位符。")

    return tokens, issues


def _find_next_tag(source: str, from_index: int) -> dict[str, str | int] | None:
    match = TAG_PATTERN.search(source, from_index)
    if match is None:
        return None
    raw = match.group(0)
    return {
        "index": match.start(),
        "raw": raw,
        "kind": "close" if raw.startswith("</") else "open",
    }


def _push_text_token(tokens: list[InlineFormulaToken], content: str) -> None:
    if not content:
        return
    if tokens and tokens[-1]["type"] == "text":
        tokens[-1]["content"] += content
        return
    tokens.append({"type": "text", "content": content})
