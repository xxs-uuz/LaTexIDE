export type InlineFormulaToken =
  | { type: "text"; content: string }
  | { type: "formula"; content: string };

export type InlineFormulaSyntaxIssue = {
  message: string;
  index: number;
};

const TAG_PATTERN = /<\/?f>/gi;

type FormulaTag = {
  index: number;
  raw: string;
  kind: "open" | "close";
};

export function parseInlineFormulaTokens(content: string): {
  tokens: InlineFormulaToken[];
  issues: InlineFormulaSyntaxIssue[];
} {
  const source = String(content ?? "");
  const tokens: InlineFormulaToken[] = [];
  const issues: InlineFormulaSyntaxIssue[] = [];
  let cursor = 0;
  let openTag: FormulaTag | null = null;

  while (cursor < source.length) {
    const nextTag = findNextTag(source, cursor);

    if (openTag === null) {
      if (!nextTag) {
        pushTextToken(tokens, source.slice(cursor));
        break;
      }
      pushTextToken(tokens, source.slice(cursor, nextTag.index));
      if (nextTag.kind === "close") {
        issues.push({ message: "检测到未匹配的 </f> 结束标记。", index: nextTag.index });
        cursor = nextTag.index + nextTag.raw.length;
        continue;
      }
      openTag = nextTag;
      cursor = nextTag.index + nextTag.raw.length;
      continue;
    }

    if (!nextTag) {
      issues.push({ message: "检测到未闭合的 <f> 公式占位符。", index: openTag.index });
      break;
    }
    if (nextTag.kind === "open") {
      issues.push({ message: "公式占位符不支持嵌套，请先闭合前一个 <f></f>。", index: nextTag.index });
      cursor = nextTag.index + nextTag.raw.length;
      continue;
    }
    tokens.push({
      type: "formula",
      content: source.slice(openTag.index + openTag.raw.length, nextTag.index),
    });
    cursor = nextTag.index + nextTag.raw.length;
    openTag = null;
  }

  if (openTag !== null && !issues.some((issue) => issue.index === openTag.index && issue.message.includes("未闭合"))) {
    issues.push({ message: "检测到未闭合的 <f> 公式占位符。", index: openTag.index });
  }

  return { tokens, issues };
}

function findNextTag(source: string, fromIndex: number): FormulaTag | null {
  TAG_PATTERN.lastIndex = fromIndex;
  const match = TAG_PATTERN.exec(source);
  if (!match || match.index === undefined) {
    return null;
  }
  const raw = match[0];
  return {
    index: match.index,
    raw,
    kind: raw.startsWith("</") ? "close" : "open",
  };
}

function pushTextToken(tokens: InlineFormulaToken[], content: string) {
  if (!content) {
    return;
  }
  const lastToken = tokens[tokens.length - 1];
  if (lastToken?.type === "text") {
    lastToken.content += content;
    return;
  }
  tokens.push({ type: "text", content });
}
