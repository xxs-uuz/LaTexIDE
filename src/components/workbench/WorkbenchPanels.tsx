import { AlertCircle, CheckCircle2, TerminalSquare, Trash2 } from "lucide-react";

import type { ValidationIssue } from "@/types/project";
import type { WorkbenchOutputEntry } from "@/hooks/useWorkbenchStore";

function formatOutputTime(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleTimeString("zh-CN", { hour12: false });
}

function getIssueClasses(level: ValidationIssue["level"]) {
  return level === "error" ? "wb-callout-error" : "wb-callout-warning";
}

function getOutputClasses(tone: WorkbenchOutputEntry["tone"]) {
  if (tone === "success") {
    return "wb-callout-success";
  }
  if (tone === "error") {
    return "wb-callout-error";
  }
  return "wb-callout-info";
}

export function ProblemsPanel({ issues }: { issues: ValidationIssue[] }) {
  const errorCount = issues.filter((issue) => issue.level === "error").length;
  const warningCount = issues.filter((issue) => issue.level === "warning").length;

  return (
    <div className="space-y-4">
      <div className="wb-text-dim flex flex-wrap items-center gap-3 text-xs uppercase tracking-[0.18em]">
        <span>问题面板</span>
        <span>{errorCount} 个错误</span>
        <span>{warningCount} 个警告</span>
      </div>
      {issues.length ? (
        <div className="space-y-3">
          {issues.map((issue) => (
            <div key={issue.message} className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${getIssueClasses(issue.level)}`}>
              {issue.level === "error" ? <AlertCircle size={16} className="mt-0.5 shrink-0" /> : <AlertCircle size={16} className="mt-0.5 shrink-0" />}
              <span>{issue.message}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="wb-callout-success flex items-center gap-3 rounded-xl border px-4 py-3 text-sm">
          <CheckCircle2 size={16} />
          当前没有结构性问题。
        </div>
      )}
    </div>
  );
}

export function OutputPanel({
  entries,
  onClear,
}: {
  entries: WorkbenchOutputEntry[];
  onClear?: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="wb-text-dim flex items-center gap-3 text-xs uppercase tracking-[0.18em]">
          <TerminalSquare size={14} />
          <span>输出</span>
          <span>{entries.length} 条记录</span>
        </div>
        {onClear ? (
          <button
            type="button"
            onClick={onClear}
            className="wb-button inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs"
          >
            <Trash2 size={14} />
            清空输出
          </button>
        ) : null}
      </div>
      <div className="space-y-3">
        {entries.map((entry) => (
          <article key={entry.id} className={`rounded-xl border px-4 py-3 ${getOutputClasses(entry.tone)}`}>
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-medium">{entry.title}</div>
              <div className="text-xs opacity-80">{formatOutputTime(entry.createdAt)}</div>
            </div>
            <pre className="mt-3 whitespace-pre-wrap break-words font-mono text-xs leading-6">{entry.content}</pre>
          </article>
        ))}
      </div>
    </div>
  );
}
