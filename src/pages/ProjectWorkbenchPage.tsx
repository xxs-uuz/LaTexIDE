import {
  AlertCircle,
  BarChart3,
  Command,
  Eye,
  FileCode2,
  FileText,
  FolderKanban,
  Plus,
  Settings2,
  Trash2,
} from "lucide-react";
import { lazy, Suspense, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import { AbstractPanel, BodyPanel, ChapterPanel, CoverPanel, ReferencesPanel, TocPanel } from "@/components/editor/EditorPanels";
import { CommandPalette, type CommandAction } from "@/components/workbench/CommandPalette";
import { ProjectInspectorPanel } from "@/components/workbench/ProjectInspectorPanel";
import { WorkbenchLayout } from "@/components/workbench/WorkbenchLayout";
import { OutputPanel, ProblemsPanel } from "@/components/workbench/WorkbenchPanels";
import { ProjectWorkbenchSidebar } from "@/components/workbench/ProjectWorkbenchSidebar";
import { useProjectRouteSync } from "@/hooks/useProjectRouteSync";
import { useProjectStore } from "@/hooks/useProjectStore";
import { useWorkbenchStore, type WorkbenchOutputTone } from "@/hooks/useWorkbenchStore";
import type { BodyModuleType, ProjectDocument } from "@/types/project";
import { saveProjectDocument } from "@/utils/api";
import { formatProjectDateTime } from "@/utils/datetime";
import { getReferenceSection, validateProject } from "@/utils/projectFactory";

const editorTabs = ["封面", "摘要", "目录", "正文", "引用"] as const;
const addableSectionTypes: BodyModuleType[] = ["text", "table", "chart", "figure", "topology", "formula", "function_plot", "code", "appendix"];
const validViews = ["edit", "data", "preview"] as const;

const LazyDataWorkbenchView = lazy(() =>
  import("@/components/workbench/views/DataWorkbenchView").then((module) => ({ default: module.DataWorkbenchView })),
);
const LazyPreviewWorkbenchView = lazy(() =>
  import("@/components/workbench/views/PreviewWorkbenchView").then((module) => ({ default: module.PreviewWorkbenchView })),
);

function ViewLoadingFallback({ label }: { label: string }) {
  return (
    <div className="wb-card wb-text-dim rounded-2xl p-8 text-sm">
      正在加载{label}...
    </div>
  );
}

type WorkbenchView = (typeof validViews)[number];

function isWorkbenchView(value: string | undefined): value is WorkbenchView {
  return validViews.includes(value as WorkbenchView);
}

function ProjectEditorView({
  projectId,
  project,
  hasUnsavedChanges,
  selectedChapterId,
  selectedModuleId,
  setProject,
  onWriteOutput,
  saveMessage,
  saveError,
  isSaving,
  onSave,
}: {
  projectId: string;
  project: ProjectDocument;
  hasUnsavedChanges: boolean;
  selectedChapterId: string | null;
  selectedModuleId: string | null;
  setProject: (project: ProjectDocument) => void;
  onWriteOutput: (title: string, content: string, tone?: WorkbenchOutputTone) => void;
  saveMessage: string;
  saveError: string;
  isSaving: boolean;
  onSave: () => void;
}) {
  const [activeTab, setActiveTab] = useState<(typeof editorTabs)[number]>("封面");
  const [sectionType, setSectionType] = useState<BodyModuleType>("text");

  const selectChapter = useProjectStore((state) => state.selectChapter);
  const selectModule = useProjectStore((state) => state.selectModule);
  const updateProjectIdentity = useProjectStore((state) => state.updateProjectIdentity);
  const updateMeta = useProjectStore((state) => state.updateMeta);
  const updateChapter = useProjectStore((state) => state.updateChapter);
  const addChapter = useProjectStore((state) => state.addChapter);
  const removeChapter = useProjectStore((state) => state.removeChapter);
  const addModule = useProjectStore((state) => state.addModule);
  const removeModule = useProjectStore((state) => state.removeModule);
  const updateModule = useProjectStore((state) => state.updateModule);
  const updateModuleData = useProjectStore((state) => state.updateModuleData);
  const updateSection = useProjectStore((state) => state.updateSection);
  const updateSectionData = useProjectStore((state) => state.updateSectionData);

  const validationIssues = useMemo(() => validateProject(project), [project]);
  const blockingValidationIssue = validationIssues.find((issue) => issue.level === "error");
  const referenceSection = getReferenceSection(project);
  const selectedChapter = useMemo(() => project.body.find((chapter) => chapter.id === selectedChapterId), [project.body, selectedChapterId]);
  const selectedModule = useMemo(
    () => project.body.flatMap((chapter) => chapter.modules).find((module) => module.id === selectedModuleId),
    [project.body, selectedModuleId],
  );
  const totalModuleCount = project.body.reduce((count, chapter) => count + chapter.modules.length, 0);

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="wb-card min-w-0 rounded-2xl p-5">
        <div className="flex flex-wrap items-center gap-3 border-b pb-4" style={{ borderColor: "var(--wb-border)" }}>
          {editorTabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`rounded-lg px-4 py-2 text-sm transition ${
                activeTab === tab ? "wb-button-primary" : "wb-button"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="mt-5">
          {activeTab === "封面" ? <CoverPanel meta={project.document} projectId={projectId} onChange={updateMeta} /> : null}
          {activeTab === "摘要" ? <AbstractPanel meta={project.document} onChange={updateMeta} /> : null}
          {activeTab === "目录" ? <TocPanel includeToc={project.document.include_toc} onToggle={(value) => updateMeta({ include_toc: value })} /> : null}
          {activeTab === "正文" ? (
            <div className="space-y-5">
              <div className="wb-inline-card flex flex-wrap items-center gap-3 rounded-2xl p-4">
                <button
                  type="button"
                  onClick={() => addChapter()}
                  className="wb-button inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"
                >
                  <Plus size={16} />
                  新增章节
                </button>
                <label className="wb-text-muted text-sm">
                  当前章节新增模块
                  <select
                    value={sectionType}
                    onChange={(event) => setSectionType(event.target.value as BodyModuleType)}
                    className="wb-select ml-3 rounded-full px-4 py-2"
                  >
                    {addableSectionTypes.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => addModule(sectionType)}
                  disabled={!selectedChapter}
                  className="wb-button-primary inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus size={16} />
                  新增模块
                </button>
                {selectedModule ? (
                  <button
                    type="button"
                    onClick={() => removeModule(selectedModule.id)}
                    className="wb-button-danger inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"
                  >
                    <Trash2 size={16} />
                    删除当前模块
                  </button>
                ) : null}
                {selectedChapter ? (
                  <button
                    type="button"
                    onClick={() => removeChapter(selectedChapter.id)}
                    className="wb-button-danger inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"
                  >
                    <Trash2 size={16} />
                    删除当前章节
                  </button>
                ) : null}
              </div>
              {selectedModule ? (
                <BodyPanel
                  projectId={projectId}
                  section={selectedModule}
                  onMetaChange={(payload) => selectedModule && updateModule(selectedModule.id, payload)}
                  onDataChange={(payload) => selectedModule && updateModuleData(selectedModule.id, payload)}
                />
              ) : (
                <ChapterPanel chapter={selectedChapter} onChange={(payload) => selectedChapter && updateChapter(selectedChapter.id, payload)} />
              )}
            </div>
          ) : null}
          {activeTab === "引用" ? (
            <ReferencesPanel
              section={referenceSection}
              onMetaChange={(payload) => referenceSection && updateSection(referenceSection.id, payload)}
              onDataChange={(payload) => referenceSection && updateSectionData(referenceSection.id, payload)}
            />
          ) : null}
        </div>
      </section>

      <div className="min-w-0">
        <ProjectInspectorPanel
        project={project}
        hasUnsavedChanges={hasUnsavedChanges}
        totalModuleCount={totalModuleCount}
        validationIssues={validationIssues}
        saveMessage={saveMessage}
        saveError={saveError}
        isSaving={isSaving}
        onProjectNameChange={(value) => updateProjectIdentity({ projectName: value })}
        onSave={onSave}
        />
      </div>
    </div>
  );
}

export default function ProjectWorkbenchPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams<{ projectId: string; view?: string }>();
  const projectId = useProjectRouteSync();
  const view = isWorkbenchView(params.view) ? params.view : "edit";
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const project = useProjectStore((state) => state.project);
  const hasUnsavedChanges = useProjectStore((state) => state.hasUnsavedChanges);
  const selectedChapterId = useProjectStore((state) => state.selectedChapterId);
  const selectedModuleId = useProjectStore((state) => state.selectedModuleId);
  const setProject = useProjectStore((state) => state.setProject);
  const selectChapter = useProjectStore((state) => state.selectChapter);
  const selectModule = useProjectStore((state) => state.selectModule);
  const issues = useMemo(() => validateProject(project), [project]);
  const bottomTab = useWorkbenchStore((state) => state.bottomTab);
  const outputEntries = useWorkbenchStore((state) => state.outputEntries);
  const setBottomTab = useWorkbenchStore((state) => state.setBottomTab);
  const clearOutput = useWorkbenchStore((state) => state.clearOutput);
  const appendOutput = useWorkbenchStore((state) => state.writeOutput);

  const isProjectReady = project.projectId === projectId;

  const writeOutput = (title: string, content: string, tone: WorkbenchOutputTone = "info") => {
    appendOutput(title, content, tone);
  };

  const runExplicitSave = async () => {
    const validationIssues = validateProject(project);
    const blockingValidationIssue = validationIssues.find((issue) => issue.level === "error");
    if (blockingValidationIssue) {
      setSaveMessage("");
      setSaveError(blockingValidationIssue.message);
      writeOutput("保存失败", blockingValidationIssue.message, "error");
      return false;
    }
    if (project.isSaved && !hasUnsavedChanges) {
      const message = "当前没有新的修改，无需重复保存。";
      setSaveError("");
      setSaveMessage(message);
      writeOutput("保存状态", message);
      return true;
    }
    setIsSaving(true);
    setSaveError("");
    setSaveMessage("");
    try {
      const savedProject = await saveProjectDocument(projectId, project, { explicitSave: true });
      setProject(savedProject);
      const message = `已保存编辑状态：${savedProject.projectName} · ${formatProjectDateTime(savedProject.savedAt ?? savedProject.updatedAt)}`;
      setSaveMessage(message);
      writeOutput("保存完成", message, "success");
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : "保存编辑状态失败。";
      setSaveError(message);
      writeOutput("保存失败", message, "error");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const navigateToView = (nextView: WorkbenchView) => {
    navigate(`/projects/${projectId}/${nextView}`);
  };

  const sidebar = (
    <ProjectWorkbenchSidebar
      view={view}
      project={project}
      issues={issues}
      selectedChapterId={selectedChapterId}
      selectedModuleId={selectedModuleId}
      onSelectChapter={selectChapter}
      onSelectModule={selectModule}
    />
  );

  const mainContent =
    view === "edit" ? (
      <ProjectEditorView
        projectId={projectId}
        project={project}
        hasUnsavedChanges={hasUnsavedChanges}
        selectedChapterId={selectedChapterId}
        selectedModuleId={selectedModuleId}
        setProject={setProject}
        onWriteOutput={writeOutput}
        saveMessage={saveMessage}
        saveError={saveError}
        isSaving={isSaving}
        onSave={() => {
          void runExplicitSave();
        }}
      />
    ) : view === "data" ? (
      <Suspense fallback={<ViewLoadingFallback label="数据工作台" />}>
        <LazyDataWorkbenchView projectId={projectId} project={project} setProject={setProject} onWriteOutput={writeOutput} />
      </Suspense>
    ) : (
      <Suspense fallback={<ViewLoadingFallback label="预览导出视图" />}>
        <LazyPreviewWorkbenchView projectId={projectId} project={project} setProject={setProject} onWriteOutput={writeOutput} />
      </Suspense>
    );

  const commandActions: CommandAction[] = [
    {
      id: "go-edit",
      label: "切换到文档编辑",
      description: "返回正文、封面、摘要和引用编辑视图。",
      keywords: ["编辑", "正文", "封面", "摘要"],
      onSelect: () => navigateToView("edit"),
    },
    {
      id: "go-data",
      label: "切换到数据工作台",
      description: "上传数据、映射字段并生成图表。",
      keywords: ["数据", "图表", "表格", "映射"],
      onSelect: () => navigateToView("data"),
    },
    {
      id: "go-preview",
      label: "切换到预览导出",
      description: "检查结构、导出 PDF 或 TeX 文件。",
      keywords: ["预览", "导出", "pdf", "tex"],
      onSelect: () => navigateToView("preview"),
    },
    {
      id: "save-project",
      label: "保存编辑状态",
      description: "按当前项目状态执行显式保存。",
      keywords: ["保存", "项目", "状态"],
      onSelect: () => {
        void runExplicitSave();
      },
    },
    {
      id: "show-problems",
      label: "显示问题面板",
      description: "切换到底部问题列表。",
      keywords: ["问题", "校验", "错误", "警告"],
      onSelect: () => setBottomTab("problems"),
    },
    {
      id: "show-output",
      label: "显示输出面板",
      description: "切换到底部运行输出区。",
      keywords: ["输出", "日志", "终端"],
      onSelect: () => setBottomTab("output"),
    },
    {
      id: "clear-output",
      label: "清空输出记录",
      description: "清空底部输出面板中的历史记录。",
      keywords: ["清空", "输出", "日志"],
      onSelect: () => clearOutput(),
    },
    {
      id: "go-home",
      label: "返回开始页",
      description: "回到欢迎页与最近项目入口。",
      keywords: ["首页", "欢迎页", "开始"],
      onSelect: () => navigate("/"),
    },
    {
      id: "open-settings",
      label: "打开设置 - 视图",
      description: "进入设置页调整工作台主题和颜色。",
      keywords: ["设置", "视图", "主题", "颜色"],
      onSelect: () => navigate("/settings/view", { state: { from: location.pathname } }),
    },
  ];

  return (
    <>
      <WorkbenchLayout
        title={project.projectName || "未命名项目"}
        subtitle={`模板：${project.document.template} · ${project.document.title || "未命名文档"}`}
        sidebarTitle={view === "edit" ? "资源管理器" : view === "data" ? "数据资源" : "导出资源"}
        activityItems={[
          { id: "welcome", label: "欢迎页", icon: <FolderKanban size={20} />, onClick: () => navigate("/") },
          { id: "edit", label: "文档编辑", icon: <FileText size={20} />, active: view === "edit", onClick: () => navigateToView("edit") },
          { id: "data", label: "数据与图表", icon: <BarChart3 size={20} />, active: view === "data", onClick: () => navigateToView("data") },
          { id: "preview", label: "预览导出", icon: <Eye size={20} />, active: view === "preview", onClick: () => navigateToView("preview") },
          { id: "settings", label: "设置", icon: <Settings2 size={20} />, onClick: () => navigate("/settings/view", { state: { from: location.pathname } }) },
        ]}
        sidebar={sidebar}
        commandBar={
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="wb-command-bar flex w-full items-center gap-3 rounded-lg px-4 py-2.5 text-left text-sm"
          >
            <Command size={16} className="wb-text-dim" />
            <span className="truncate">搜索命令、视图与工作台操作</span>
          </button>
        }
        toolbar={
          <>
            <div className="wb-chip rounded-full px-4 py-2 text-xs">
              {project.isSaved ? (hasUnsavedChanges ? "已保存过，当前有未保存修改" : "已保存") : "尚未进入已保存项目列表"}
            </div>
            <button
              type="button"
              onClick={() => {
                void runExplicitSave();
              }}
              disabled={isSaving}
              className="wb-button-primary rounded-full px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? "保存中..." : "保存"}
            </button>
            <button
              type="button"
              onClick={() => navigate(`/projects/${projectId}/edit`)}
              className="wb-button inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"
            >
              <FileCode2 size={16} />
              返回编辑
            </button>
          </>
        }
        tabs={[
          { id: "edit", label: "文档编辑", active: view === "edit", onClick: () => navigateToView("edit") },
          { id: "data", label: "数据工作台", active: view === "data", onClick: () => navigateToView("data") },
          { id: "preview", label: "预览导出", active: view === "preview", onClick: () => navigateToView("preview") },
        ]}
        bottomTabs={[
          { id: "problems", label: `问题 ${issues.length ? `(${issues.length})` : ""}`, active: bottomTab === "problems", onClick: () => setBottomTab("problems") },
          { id: "output", label: "输出", active: bottomTab === "output", onClick: () => setBottomTab("output") },
        ]}
        bottomPanel={
          bottomTab === "problems" ? (
            <ProblemsPanel issues={issues} />
          ) : (
            <OutputPanel entries={outputEntries} onClear={clearOutput} />
          )
        }
        statusBar={
          <>
            <span>{project.projectName}</span>
            <span>{view === "edit" ? "文档编辑" : view === "data" ? "数据工作台" : "预览导出"}</span>
            <span>{project.savedAt ? `最后保存 ${formatProjectDateTime(project.savedAt)}` : "未保存"}</span>
          </>
        }
      >
        {!isProjectReady ? (
          <div className="wb-card wb-text-dim rounded-2xl p-8 text-sm">
            正在加载当前项目内容...
          </div>
        ) : (
          mainContent
        )}
      </WorkbenchLayout>
      <CommandPalette
        open={paletteOpen}
        title="项目命令面板"
        placeholder="搜索视图切换、保存、日志与导航操作"
        actions={commandActions}
        onClose={() => setPaletteOpen(false)}
      />
    </>
  );
}
