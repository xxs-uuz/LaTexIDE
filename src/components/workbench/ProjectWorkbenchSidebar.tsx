import { BarChart3, FileJson2, FileSpreadsheet, FolderTree, ScrollText } from "lucide-react";

import { SectionTree } from "@/components/editor/SectionTree";
import type { ProjectDocument, ValidationIssue } from "@/types/project";

type ProjectWorkbenchView = "edit" | "data" | "preview";

export function ProjectWorkbenchSidebar({
  view,
  project,
  issues,
  selectedChapterId,
  selectedModuleId,
  onSelectChapter,
  onSelectModule,
}: {
  view: ProjectWorkbenchView;
  project: ProjectDocument;
  issues: ValidationIssue[];
  selectedChapterId: string | null;
  selectedModuleId: string | null;
  onSelectChapter: (chapterId: string) => void;
  onSelectModule: (chapterId: string, moduleId: string) => void;
}) {
  const totalModuleCount = project.body.reduce((count, chapter) => count + chapter.modules.length, 0);
  const chartCount = project.sections.filter((section) => section.type === "chart").length;
  const tableCount = project.sections.filter((section) => section.type === "table").length;
  const errorCount = issues.filter((issue) => issue.level === "error").length;
  const warningCount = issues.filter((issue) => issue.level === "warning").length;

  if (view === "edit") {
    return (
      <div className="space-y-4">
        <div className="wb-inline-card rounded-xl p-4">
          <div className="wb-text-strong flex items-center gap-3 text-sm">
            <FolderTree size={16} className="wb-accent" />
            <span>正文资源管理器</span>
          </div>
          <div className="wb-text-muted mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="wb-subtle-card rounded-lg px-3 py-2">章节 {project.body.length}</div>
            <div className="wb-subtle-card rounded-lg px-3 py-2">模块 {totalModuleCount}</div>
          </div>
        </div>
        <SectionTree
          chapters={project.body}
          selectedChapterId={selectedChapterId}
          selectedModuleId={selectedModuleId}
          onSelectChapter={onSelectChapter}
          onSelectModule={onSelectModule}
          variant="workbench"
        />
      </div>
    );
  }

  if (view === "data") {
    return (
      <div className="space-y-4">
        <div className="wb-inline-card rounded-xl p-4">
          <div className="wb-text-strong flex items-center gap-3 text-sm">
            <FileSpreadsheet size={16} className="wb-accent" />
            <span>数据资源</span>
          </div>
          <div className="wb-text-muted mt-4 space-y-3 text-sm">
            <div className="wb-subtle-card rounded-lg px-3 py-3">项目：{project.projectName}</div>
            <div className="wb-subtle-card rounded-lg px-3 py-3">表格模块：{tableCount}</div>
            <div className="wb-subtle-card rounded-lg px-3 py-3">图表模块：{chartCount}</div>
          </div>
        </div>
        <div className="wb-inline-card wb-text-muted rounded-xl p-4 text-sm leading-7">
          数据工作台用于上传 `csv/xlsx`、读取字段、映射图表并回填正文模块。
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="wb-inline-card rounded-xl p-4">
        <div className="wb-text-strong flex items-center gap-3 text-sm">
          <ScrollText size={16} className="wb-accent" />
          <span>导出概览</span>
        </div>
        <div className="wb-text-muted mt-4 space-y-3 text-sm">
          <div className="wb-subtle-card rounded-lg px-3 py-3">错误项：{errorCount}</div>
          <div className="wb-subtle-card rounded-lg px-3 py-3">警告项：{warningCount}</div>
          <div className="wb-subtle-card rounded-lg px-3 py-3">模块总数：{totalModuleCount}</div>
        </div>
      </div>
      <div className="wb-inline-card rounded-xl p-4">
        <div className="wb-text-strong flex items-center gap-3 text-sm">
          <BarChart3 size={16} className="wb-accent" />
          <span>导出物</span>
        </div>
        <div className="wb-text-muted mt-4 space-y-3 text-sm">
          <div className="wb-subtle-card rounded-lg px-3 py-3">PDF 最终稿</div>
          <div className="wb-subtle-card rounded-lg px-3 py-3">TeX 调试源文件</div>
          <div className="wb-subtle-card rounded-lg px-3 py-3">项目 JSON 快照</div>
        </div>
      </div>
      <div className="wb-inline-card wb-text-muted rounded-xl p-4 text-sm leading-7">
        <div className="wb-text-strong flex items-center gap-3">
          <FileJson2 size={16} className="wb-accent" />
          <span>日志</span>
        </div>
        <p className="mt-3">导出日志与校验信息会同步写入底部面板，便于集中排查问题。</p>
      </div>
    </div>
  );
}
