import { CheckCircle2, ExternalLink, FileDown, LoaderCircle, ScrollText, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";

import { PageShell } from "@/components/common/PageShell";
import { useProjectRouteSync } from "@/hooks/useProjectRouteSync";
import { useProjectStore } from "@/hooks/useProjectStore";
import { exportProjectDocument, saveProjectDocument, type ExportResult } from "@/utils/api";
import { validateProject } from "@/utils/projectFactory";

export default function PreviewExportPage() {
  const projectId = useProjectRouteSync();
  const project = useProjectStore((state) => state.project);
  const setProject = useProjectStore((state) => state.setProject);
  const isProjectReady = project.projectId === projectId;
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
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "导出失败，请稍后重试。");
    } finally {
      setExportingFormat(null);
    }
  };

  return (
    <PageShell
      title="预览与导出"
      subtitle="这里聚合文档结构、校验结果和导出动作。导出前会先保存当前内容，再调用后端生成 TeX 或 PDF。"
    >
      {!isProjectReady ? (
        <div className="rounded-[32px] border border-[#ccbea1] bg-white/82 p-8 text-sm text-[#6b563b] shadow-[0_18px_60px_rgba(78,55,26,0.08)]">
          正在加载当前项目内容...
        </div>
      ) : (
      <div className="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
        <section className="rounded-[32px] border border-[#ccbea1] bg-white/82 p-6 shadow-[0_18px_60px_rgba(78,55,26,0.08)]">
          <div className="flex items-center gap-4">
            <div className="rounded-full bg-[#6f4f2b] p-3 text-white">
              <ScrollText size={18} />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-[#8b6a42]">结构快照</p>
              <h3 className="mt-1 font-serif text-xl text-[#2f2416]">{project.document.title}</h3>
            </div>
          </div>
          <pre className="mt-5 overflow-auto rounded-[28px] bg-[#2b2115] p-6 text-xs leading-6 text-[#f5e7d2]">
            {JSON.stringify(project, null, 2)}
          </pre>
        </section>

        <aside className="space-y-6">
          <div className="rounded-[32px] border border-[#ccbea1] bg-white/82 p-6 shadow-[0_18px_60px_rgba(78,55,26,0.08)]">
            <div className="flex items-center gap-4">
              <div className="rounded-full bg-[#6f4f2b] p-3 text-white">
                <ShieldCheck size={18} />
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-[#8b6a42]">校验结果</p>
                <h3 className="mt-1 font-serif text-xl text-[#2f2416]">导出前检查</h3>
              </div>
            </div>
            <div className="mt-5 space-y-3">
              {issues.length ? (
                issues.map((issue) => (
                  <div
                    key={issue.message}
                    className={`rounded-2xl px-4 py-3 text-sm ${
                      issue.level === "error" ? "bg-[#fff0ed] text-[#9b3d22]" : "bg-[#fbf4e7] text-[#7d6038]"
                    }`}
                  >
                    {issue.message}
                  </div>
                ))
              ) : (
                <div className="rounded-2xl bg-[#eef6eb] px-4 py-3 text-sm text-[#2a6d3b]">结构完整，可进入导出流程。</div>
              )}
            </div>
          </div>

          <div className="rounded-[32px] border border-[#ccbea1] bg-white/82 p-6 shadow-[0_18px_60px_rgba(78,55,26,0.08)]">
            <div className="flex items-center gap-4">
              <div className="rounded-full bg-[#6f4f2b] p-3 text-white">
                <FileDown size={18} />
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-[#8b6a42]">导出动作</p>
                <h3 className="mt-1 font-serif text-xl text-[#2f2416]">PDF / TeX / 项目包</h3>
              </div>
            </div>
            <div className="mt-5 grid gap-3">
              <button
                type="button"
                onClick={() => void handleExport("pdf")}
                disabled={exportingFormat !== null || hasBlockingIssue}
                className="rounded-2xl border border-[#d5c5a7] bg-[#f8f1e5] px-4 py-4 text-left text-sm text-[#5c4932] transition hover:border-[#7f5d35] hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="flex items-center justify-between gap-3">
                  <span>导出 PDF</span>
                  {exportingFormat === "pdf" ? <LoaderCircle size={16} className="animate-spin" /> : null}
                </span>
                <span className="mt-2 block text-xs text-[#8b6a42]">自动保存后调用 XeLaTeX 生成最终 PDF。</span>
              </button>
              <button
                type="button"
                onClick={() => void handleExport("tex")}
                disabled={exportingFormat !== null || hasBlockingIssue}
                className="rounded-2xl border border-[#d5c5a7] bg-[#f8f1e5] px-4 py-4 text-left text-sm text-[#5c4932] transition hover:border-[#7f5d35] hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="flex items-center justify-between gap-3">
                  <span>导出 TeX 源文件</span>
                  {exportingFormat === "tex" ? <LoaderCircle size={16} className="animate-spin" /> : null}
                </span>
                <span className="mt-2 block text-xs text-[#8b6a42]">生成可检查的 `.tex` 文件，便于排版调试。</span>
              </button>
              <button
                type="button"
                disabled
                className="rounded-2xl border border-[#e3d7c4] bg-[#f7f2ea] px-4 py-4 text-left text-sm text-[#8d7a60] opacity-75"
              >
                <span>导出项目压缩包</span>
                <span className="mt-2 block text-xs">当前版本暂未接入项目打包，后续补充。</span>
              </button>
            </div>
            {hasBlockingIssue ? (
              <div className="mt-4 rounded-2xl bg-[#fff0ed] px-4 py-3 text-sm text-[#9b3d22]">存在错误项时暂不允许导出，请先返回编辑页补齐必填内容。</div>
            ) : null}
            {exportError ? <div className="mt-4 rounded-2xl bg-[#fff0ed] px-4 py-3 text-sm text-[#9b3d22]">{exportError}</div> : null}
            {exportResult ? (
              <div className="mt-4 space-y-4 rounded-[28px] border border-[#dbcdb3] bg-[#fffaf1] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.22em] text-[#8b6a42]">最近一次导出</p>
                    <h4 className="mt-1 text-base font-semibold text-[#2f2416]">{exportResult.filePath}</h4>
                  </div>
                  <a
                    href={exportResult.downloadUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-[#6f4f2b] px-4 py-2 text-sm text-white"
                  >
                    打开文件
                    <ExternalLink size={16} />
                  </a>
                </div>
                {exportResult.log.trim() ? (
                  <div>
                    <p className="text-xs uppercase tracking-[0.22em] text-[#8b6a42]">编译日志</p>
                    <pre className="mt-2 max-h-64 overflow-auto rounded-2xl bg-[#2b2115] p-4 text-xs leading-6 text-[#f5e7d2]">
                      {exportResult.log}
                    </pre>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#eef6eb] px-4 py-3 text-sm text-[#2a6d3b]">文件已生成，可直接打开检查。</div>
                )}
                {exportResult.format === "pdf" ? (
                  <iframe
                    title="PDF 预览"
                    src={exportResult.downloadUrl}
                    className="h-[480px] w-full rounded-2xl border border-[#e3d7c4] bg-white"
                  />
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="rounded-[32px] border border-[#ccbea1] bg-white/82 p-6 shadow-[0_18px_60px_rgba(78,55,26,0.08)]">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#eef6eb] px-4 py-2 text-sm text-[#2a6d3b]">
              <CheckCircle2 size={16} />
              当前已接入 FastAPI + Jinja2 + XeLaTeX 导出链路
            </div>
          </div>
        </aside>
      </div>
      )}
    </PageShell>
  );
}
