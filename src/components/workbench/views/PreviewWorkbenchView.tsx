import { ExternalLink, FileDown, LoaderCircle, ScrollText, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";

import type { ProjectDocument } from "@/types/project";
import { exportProjectDocument, saveProjectDocument, type ExportResult } from "@/utils/api";
import { validateProject } from "@/utils/projectFactory";
import type { WorkbenchOutputTone } from "@/hooks/useWorkbenchStore";

export function PreviewWorkbenchView({
  projectId,
  project,
  setProject,
  onWriteOutput,
}: {
  projectId: string;
  project: ProjectDocument;
  setProject: (project: ProjectDocument) => void;
  onWriteOutput: (title: string, content: string, tone?: WorkbenchOutputTone) => void;
}) {
  const issues = useMemo(() => validateProject(project), [project]);
  const [exportingFormat, setExportingFormat] = useState<"pdf" | "tex" | null>(null);
  const [exportError, setExportError] = useState("");
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const hasBlockingIssue = issues.some((issue) => issue.level === "error");

  const handleExport = async (format: "pdf" | "tex") => {
    setExportingFormat(format);
    setExportError("");
    try {
      const persisted = await saveProjectDocument(projectId, project);
      setProject(persisted);
      const result = await exportProjectDocument(projectId, format);
      setExportResult(result);
      onWriteOutput(
        `导出${format.toUpperCase()}`,
        result.log.trim() || `${result.filePath}\n${result.downloadUrl}`,
        "success",
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "导出失败，请稍后重试。";
      setExportError(message);
      onWriteOutput("导出失败", message, "error");
    } finally {
      setExportingFormat(null);
    }
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_0.95fr]">
      <section className="wb-card min-w-0 rounded-2xl p-5">
        <div className="flex items-center gap-4">
          <div className="wb-panel wb-accent rounded-xl p-3">
            <ScrollText size={18} />
          </div>
          <div>
            <div className="wb-text-dim text-xs uppercase tracking-[0.2em]">结构快照</div>
            <div className="wb-text-strong mt-1 text-xl font-semibold">{project.document.title}</div>
          </div>
        </div>
        <pre className="wb-panel mt-5 overflow-auto rounded-2xl p-6 text-xs leading-6">
          {JSON.stringify(project, null, 2)}
        </pre>
      </section>

      <aside className="min-w-0 space-y-4">
        <div className="wb-card rounded-2xl p-5">
          <div className="flex items-center gap-4">
            <div className="wb-panel wb-accent rounded-xl p-3">
              <ShieldCheck size={18} />
            </div>
            <div>
              <div className="wb-text-dim text-xs uppercase tracking-[0.2em]">校验结果</div>
              <div className="wb-text-strong mt-1 text-xl font-semibold">导出前检查</div>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            {issues.length ? (
              issues.map((issue) => (
                <div
                  key={issue.message}
                  className={`rounded-xl px-4 py-3 text-sm ${issue.level === "error" ? "wb-callout-error" : "wb-callout-warning"}`}
                >
                  {issue.message}
                </div>
              ))
            ) : (
              <div className="wb-callout-success rounded-xl px-4 py-3 text-sm">结构完整，可进入导出流程。</div>
            )}
          </div>
        </div>

        <div className="wb-card rounded-2xl p-5">
          <div className="flex items-center gap-4">
            <div className="wb-panel wb-accent rounded-xl p-3">
              <FileDown size={18} />
            </div>
            <div>
              <div className="wb-text-dim text-xs uppercase tracking-[0.2em]">导出动作</div>
              <div className="wb-text-strong mt-1 text-xl font-semibold">PDF / TeX / 项目包</div>
            </div>
          </div>
          <div className="mt-5 grid gap-3">
            <button
              type="button"
              onClick={() => void handleExport("pdf")}
              disabled={exportingFormat !== null || hasBlockingIssue}
              className="wb-button rounded-xl px-4 py-4 text-left text-sm disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="flex items-center justify-between gap-3">
                <span>导出 PDF</span>
                {exportingFormat === "pdf" ? <LoaderCircle size={16} className="animate-spin" /> : null}
              </span>
              <span className="wb-text-dim mt-2 block text-xs">自动保存后调用 XeLaTeX 生成最终 PDF。</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExport("tex")}
              disabled={exportingFormat !== null || hasBlockingIssue}
              className="wb-button rounded-xl px-4 py-4 text-left text-sm disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="flex items-center justify-between gap-3">
                <span>导出 TeX 源文件</span>
                {exportingFormat === "tex" ? <LoaderCircle size={16} className="animate-spin" /> : null}
              </span>
              <span className="wb-text-dim mt-2 block text-xs">生成可检查的 `.tex` 文件，便于排版调试。</span>
            </button>
            <button type="button" disabled className="wb-button wb-text-dim rounded-xl px-4 py-4 text-left text-sm opacity-75">
              <span>导出项目压缩包</span>
              <span className="mt-2 block text-xs">当前版本暂未接入项目打包，后续补充。</span>
            </button>
          </div>
          {hasBlockingIssue ? <div className="wb-callout-error mt-4 rounded-xl px-4 py-3 text-sm">存在错误项时暂不允许导出，请先返回编辑区补齐必填内容。</div> : null}
          {exportError ? <div className="wb-callout-error mt-4 rounded-xl px-4 py-3 text-sm">{exportError}</div> : null}
          {exportResult ? (
            <div className="wb-inline-card mt-4 space-y-4 rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="wb-text-dim text-xs uppercase tracking-[0.2em]">最近一次导出</div>
                  <div className="wb-text-strong mt-1 text-base font-semibold">{exportResult.filePath}</div>
                </div>
                <a href={exportResult.downloadUrl} target="_blank" rel="noreferrer" className="wb-button-primary inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm">
                  打开文件
                  <ExternalLink size={16} />
                </a>
              </div>
              {exportResult.log.trim() ? (
                <div>
                  <div className="wb-text-dim text-xs uppercase tracking-[0.2em]">编译日志</div>
                  <pre className="wb-panel mt-2 max-h-64 overflow-auto rounded-2xl p-4 text-xs leading-6">{exportResult.log}</pre>
                </div>
              ) : (
                <div className="wb-callout-success rounded-xl px-4 py-3 text-sm">文件已生成，可直接打开检查。</div>
              )}
              {exportResult.format === "pdf" ? <iframe title="PDF 预览" src={exportResult.downloadUrl} className="h-[480px] w-full rounded-2xl border border-[#333] bg-white" /> : null}
            </div>
          ) : null}
        </div>

        <div className="wb-card rounded-2xl p-5">
          <div className="wb-callout-success inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm">当前已接入 FastAPI + Jinja2 + XeLaTeX 导出链路</div>
        </div>
      </aside>
    </div>
  );
}
