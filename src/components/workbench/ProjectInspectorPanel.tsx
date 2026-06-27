import { AlertCircle, Layers2, Save, ShieldCheck } from "lucide-react";

import type { ProjectDocument, ValidationIssue } from "@/types/project";
import { formatProjectDateTime } from "@/utils/datetime";

export function ProjectInspectorPanel({
  project,
  hasUnsavedChanges,
  totalModuleCount,
  validationIssues,
  saveMessage,
  saveError,
  isSaving,
  onProjectNameChange,
  onSave,
}: {
  project: ProjectDocument;
  hasUnsavedChanges: boolean;
  totalModuleCount: number;
  validationIssues: ValidationIssue[];
  saveMessage: string;
  saveError: string;
  isSaving: boolean;
  onProjectNameChange: (value: string) => void;
  onSave: () => void;
}) {
  const errorCount = validationIssues.filter((issue) => issue.level === "error").length;
  const warningCount = validationIssues.filter((issue) => issue.level === "warning").length;

  return (
    <aside className="space-y-4">
      <div className="wb-card rounded-2xl p-5">
        <div className="flex items-center gap-3">
          <div className="wb-panel wb-accent rounded-xl p-3">
            <Layers2 size={18} />
          </div>
          <div>
            <div className="wb-text-dim text-xs uppercase tracking-[0.2em]">属性</div>
            <div className="wb-text-strong mt-1 text-lg font-semibold">项目检查器</div>
          </div>
        </div>
        <div className="mt-5 space-y-4">
          <label className="block">
            <span className="wb-text-dim mb-2 block text-xs uppercase tracking-[0.18em]">项目名称</span>
            <input
              value={project.projectName}
              onChange={(event) => onProjectNameChange(event.target.value)}
              className="wb-input w-full rounded-xl px-4 py-3 text-sm transition"
              placeholder="请输入项目名称"
            />
          </label>
          <div className="wb-text-muted grid gap-3 text-sm">
            <div className="wb-subtle-card rounded-xl px-4 py-3">模板：{project.document.template}</div>
            <div className="wb-subtle-card rounded-xl px-4 py-3">最近更新：{formatProjectDateTime(project.updatedAt)}</div>
            <div className="wb-subtle-card rounded-xl px-4 py-3">最后保存：{project.savedAt ? formatProjectDateTime(project.savedAt) : "尚未明确保存"}</div>
            <div className="wb-subtle-card rounded-xl px-4 py-3">保存状态：{project.isSaved ? (hasUnsavedChanges ? "已保存过，当前有未保存修改" : "已保存") : "尚未进入已保存项目列表"}</div>
            <div className="grid grid-cols-2 gap-3">
              <div className="wb-subtle-card rounded-xl px-4 py-3">章节：{project.body.length}</div>
              <div className="wb-subtle-card rounded-xl px-4 py-3">模块：{totalModuleCount}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="wb-card rounded-2xl p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="wb-text-dim text-xs uppercase tracking-[0.2em]">保存与诊断</div>
            <div className="wb-text-strong mt-1 text-lg font-semibold">当前工作状态</div>
          </div>
          <button
            type="button"
            onClick={onSave}
            disabled={isSaving}
            className="wb-button-primary inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save size={16} />
            {isSaving ? "保存中..." : "保存编辑状态"}
          </button>
        </div>
        {saveMessage ? <div className="wb-callout-success mt-4 rounded-xl px-4 py-3 text-sm">{saveMessage}</div> : null}
        {saveError ? <div className="wb-callout-error mt-4 rounded-xl px-4 py-3 text-sm">{saveError}</div> : null}

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="wb-subtle-card wb-text-muted rounded-xl px-4 py-3 text-sm">
            <div className="wb-text-dim text-xs uppercase tracking-[0.18em]">错误</div>
            <div className="wb-text-strong mt-2 text-xl font-semibold">{errorCount}</div>
          </div>
          <div className="wb-subtle-card wb-text-muted rounded-xl px-4 py-3 text-sm">
            <div className="wb-text-dim text-xs uppercase tracking-[0.18em]">警告</div>
            <div className="wb-text-strong mt-2 text-xl font-semibold">{warningCount}</div>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {validationIssues.length ? (
            validationIssues.slice(0, 6).map((issue) => (
              <div
                key={issue.message}
                className={`flex items-start gap-3 rounded-xl px-4 py-3 text-sm ${issue.level === "error" ? "wb-callout-error" : "wb-callout-warning"}`}
              >
                {issue.level === "error" ? <AlertCircle size={16} className="mt-0.5 shrink-0" /> : <ShieldCheck size={16} className="mt-0.5 shrink-0" />}
                <span>{issue.message}</span>
              </div>
            ))
          ) : (
            <div className="wb-callout-success rounded-xl px-4 py-3 text-sm">当前没有结构性问题，可以继续进入数据和导出阶段。</div>
          )}
        </div>
      </div>
    </aside>
  );
}
