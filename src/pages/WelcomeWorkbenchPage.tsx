import { Clock3, Command, FilePlus2, FlaskConical, FolderOpen, History, Layers3, RefreshCw, Settings2, Trash2, Wrench } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { CommandPalette, type CommandAction } from "@/components/workbench/CommandPalette";
import { WorkbenchLayout } from "@/components/workbench/WorkbenchLayout";
import { useProjectStore, useTemplateSummaries } from "@/hooks/useProjectStore";
import type { SavedProjectSummary, TemplateId } from "@/types/project";
import { createProjectDocument, deleteProjectDocument, getSavedProjects } from "@/utils/api";
import { formatProjectDateTime } from "@/utils/datetime";
import { getRuntimeEnvironmentStatus } from "@/utils/runtime";

const templateIconMap: Record<TemplateId, typeof FlaskConical> = {
  research_general_v1: FlaskConical,
  technical_solution_v1: Wrench,
};

export default function WelcomeWorkbenchPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setProject = useProjectStore((state) => state.setProject);
  const summaries = useTemplateSummaries();
  const environmentStatus = getRuntimeEnvironmentStatus();
  const [creatingTemplate, setCreatingTemplate] = useState<TemplateId | null>(null);
  const [savedProjects, setSavedProjects] = useState<SavedProjectSummary[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [projectsError, setProjectsError] = useState("");
  const [deletingProjectId, setDeletingProjectId] = useState("");
  const [paletteOpen, setPaletteOpen] = useState(false);

  const loadSavedProjects = async () => {
    setIsLoadingProjects(true);
    setProjectsError("");
    try {
      const projects = await getSavedProjects();
      setSavedProjects(projects);
    } catch (error) {
      setProjectsError(error instanceof Error ? error.message : "读取项目失败。");
    } finally {
      setIsLoadingProjects(false);
    }
  };

  useEffect(() => {
    void loadSavedProjects();
  }, []);

  const handleCreateProject = async (template: TemplateId) => {
    setCreatingTemplate(template);
    try {
      const project = await createProjectDocument(template);
      setProject(project);
      navigate(`/projects/${project.projectId}/edit`);
    } finally {
      setCreatingTemplate(null);
    }
  };

  const handleDeleteProject = async (project: SavedProjectSummary) => {
    const confirmed = window.confirm(`确定删除项目“${project.projectName}”吗？删除后将进入本地回收区。`);
    if (!confirmed) {
      return;
    }
    setDeletingProjectId(project.projectId);
    setProjectsError("");
    try {
      await deleteProjectDocument(project.projectId);
      setSavedProjects((current) => current.filter((item) => item.projectId !== project.projectId));
      await loadSavedProjects();
    } catch (error) {
      const message = error instanceof Error ? error.message : "删除项目失败。";
      if (message.includes("项目不存在")) {
        setSavedProjects((current) => current.filter((item) => item.projectId !== project.projectId));
        await loadSavedProjects();
      } else {
        setProjectsError(message);
      }
    } finally {
      setDeletingProjectId("");
    }
  };

  const commandActions = useMemo<CommandAction[]>(
    () => [
      {
        id: "new-research",
        label: "新建研究项目",
        description: "基于研究/调研报告模板创建一个新项目。",
        keywords: ["研究", "调研", "新建", "模板"],
        onSelect: () => {
          void handleCreateProject("research_general_v1");
        },
      },
      {
        id: "new-technical",
        label: "新建技术方案项目",
        description: "基于技术方案模板创建一个新项目。",
        keywords: ["技术", "方案", "新建", "模板"],
        onSelect: () => {
          void handleCreateProject("technical_solution_v1");
        },
      },
      {
        id: "refresh-recent",
        label: "刷新最近项目",
        description: "重新读取本地工作区中的已保存项目列表。",
        keywords: ["刷新", "最近", "项目", "列表"],
        onSelect: () => {
          void loadSavedProjects();
        },
      },
      {
        id: "open-settings",
        label: "打开设置",
        description: "进入设置页，调整界面与工作台选项。",
        keywords: ["设置", "视图", "主题", "颜色"],
        onSelect: () => navigate("/settings/view", { state: { from: location.pathname } }),
      },
      ...savedProjects.slice(0, 8).map((project) => ({
        id: `open-${project.projectId}`,
        label: `打开项目：${project.projectName}`,
        description: project.reportTitle || "继续编辑该项目。",
        keywords: ["打开", "项目", project.projectName, project.reportTitle],
        onSelect: () => navigate(`/projects/${project.projectId}/edit`),
      })),
    ],
    [location.pathname, navigate, savedProjects],
  );

  const sidebar = (
    <div className="space-y-4">
      <div className="wb-inline-card rounded-2xl p-4">
        <div className="wb-text-dim flex items-center gap-2 text-xs uppercase tracking-[0.22em]">
          <History size={14} />
          <span>开始</span>
        </div>
        <div className="mt-4 space-y-2">
          <button
            type="button"
            onClick={() => void handleCreateProject("research_general_v1")}
            className="wb-button flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left"
          >
            <FilePlus2 size={16} className="wb-accent" />
            <span className="wb-text-strong text-sm">新建研究项目</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCreateProject("technical_solution_v1")}
            className="wb-button flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left"
          >
            <FilePlus2 size={16} className="wb-accent" />
            <span className="wb-text-strong text-sm">新建技术方案项目</span>
          </button>
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="wb-button flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left"
          >
            <Command size={16} className="wb-accent" />
            <span className="wb-text-strong text-sm">打开命令面板</span>
          </button>
        </div>
      </div>
      <div className="wb-inline-card rounded-2xl p-4">
        <div className="wb-text-dim text-xs uppercase tracking-[0.22em]">最近项目</div>
        <div className="mt-4 space-y-3">
          {savedProjects.slice(0, 8).map((project) => (
            <button
              key={project.projectId}
              type="button"
              onClick={() => navigate(`/projects/${project.projectId}/edit`)}
              className="wb-button w-full rounded-xl px-3 py-3 text-left"
            >
              <div className="wb-text-strong truncate text-sm font-medium">{project.projectName}</div>
              <div className="wb-text-dim mt-1 truncate text-xs">{project.reportTitle}</div>
            </button>
          ))}
          {!savedProjects.length && !isLoadingProjects ? <div className="wb-text-dim text-sm">当前还没有已保存项目。</div> : null}
        </div>
      </div>
      <div className="wb-inline-card wb-text-muted rounded-2xl p-4 text-sm leading-7">
        当前版本以本地项目工作区为核心，支持项目创建、编辑、保存与导出流程。
      </div>
    </div>
  );

  return (
    <>
      <WorkbenchLayout
        title="TexProject"
        subtitle="开始页"
        activityItems={[
          { id: "projects", label: "项目", active: true, icon: <Layers3 size={20} /> },
          { id: "settings", label: "设置", icon: <Settings2 size={20} />, onClick: () => navigate("/settings/view", { state: { from: location.pathname } }) },
        ]}
        sidebarTitle="资源管理器"
        commandBar={
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="wb-command-bar flex w-full items-center gap-3 rounded-lg px-4 py-2.5 text-left text-sm"
          >
            <Command size={16} className="wb-text-dim" />
            <span className="truncate">搜索命令、模板或最近项目</span>
          </button>
        }
        toolbar={
          <button
            type="button"
            onClick={() => void loadSavedProjects()}
            className="wb-button inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"
          >
            <RefreshCw size={16} />
            刷新列表
          </button>
        }
        sidebar={sidebar}
        statusBar={
          <>
            <span>开始页</span>
            <span>{savedProjects.length} 个已保存项目</span>
          </>
        }
      >
        <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
          <section className="wb-card min-w-0 rounded-2xl p-8">
            <div className="max-w-3xl">
              <p className="wb-text-dim text-xs uppercase tracking-[0.32em]">工作台</p>
              <h2 className="wb-text-strong mt-4 text-4xl font-semibold leading-tight">报告编辑、数据处理与导出</h2>
              <p className="wb-text-muted mt-5 max-w-2xl text-sm leading-8">
                通过统一工作台管理项目结构、正文编辑、数据处理和导出操作。
              </p>
            </div>

            <div className="wb-inline-card mt-8 rounded-2xl p-5">
              <div className="wb-text-dim text-xs uppercase tracking-[0.22em]">快速开始</div>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <button
                  type="button"
                  onClick={() => void handleCreateProject("research_general_v1")}
                  className="wb-button rounded-xl px-4 py-4 text-left"
                >
                  <div className="wb-text-strong text-sm font-medium">新建研究项目</div>
                  <div className="wb-text-muted mt-2 text-xs leading-6">基于研究报告模板创建项目。</div>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCreateProject("technical_solution_v1")}
                  className="wb-button rounded-xl px-4 py-4 text-left"
                >
                  <div className="wb-text-strong text-sm font-medium">新建技术方案</div>
                  <div className="wb-text-muted mt-2 text-xs leading-6">基于技术方案模板创建项目。</div>
                </button>
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  className="wb-button rounded-xl px-4 py-4 text-left"
                >
                  <div className="wb-text-strong text-sm font-medium">打开命令面板</div>
                  <div className="wb-text-muted mt-2 text-xs leading-6">搜索命令、模板和最近项目。</div>
                </button>
              </div>
            </div>

            <div className="wb-inline-card mt-6 rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="wb-text-dim text-xs uppercase tracking-[0.22em]">环境自检</div>
                  <div className="wb-text-strong mt-2 text-lg font-semibold">当前运行环境</div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/settings/view", { state: { from: location.pathname } })}
                  className="wb-button rounded-full px-4 py-2 text-sm"
                >
                  打开环境说明
                </button>
              </div>
              <div className="wb-text-muted mt-3 text-sm leading-7">
                启动时会自动检测本机 Python 与 XeLaTeX。检测结果会影响桌面后端启动与 PDF 导出能力。
              </div>
              {!environmentStatus?.backendReady || !environmentStatus?.xelatex.detected ? (
                <div className="wb-callout mt-4 rounded-xl px-4 py-3 text-sm leading-7">
                  {!environmentStatus?.backendReady
                    ? "当前仍缺少 Python 或其必需依赖，需先完成环境准备。"
                    : "当前尚未检测到 XeLaTeX，仍可编辑项目，但 PDF 导出暂不可用。"}
                </div>
              ) : null}
              <div className="mt-5 grid gap-3 md:grid-cols-2">
                {[
                  { key: "python", label: "Python", status: environmentStatus?.python },
                  { key: "xelatex", label: "XeLaTeX", status: environmentStatus?.xelatex },
                ].map((item) => (
                  <div key={item.key} className="wb-card rounded-xl p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="wb-text-strong text-sm font-medium">{item.label}</div>
                      <span className={`rounded-full px-3 py-1 text-xs ${item.status?.detected ? "wb-button-primary" : "wb-button"}`}>
                        {item.status ? (item.status.detected ? "已检测到" : "未检测到") : "未注入"}
                      </span>
                    </div>
                    <div className="wb-text-muted mt-3 text-xs leading-6 break-all">
                      当前路径：{item.status ? (item.status.detected ? item.status.path : "当前未发现可用路径") : "仅桌面版可显示"}
                    </div>
                    <div className="wb-text-dim mt-2 text-[11px] leading-6">
                      {item.status ? `可用要求：${item.status.requirement}` : "请在桌面版中查看完整环境说明。"}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate("/setup")}
                  className="wb-button rounded-full px-4 py-2 text-sm"
                >
                  打开安装向导
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/settings/view", { state: { from: location.pathname } })}
                  className="wb-button rounded-full px-4 py-2 text-sm"
                >
                  打开环境设置
                </button>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {summaries.map((template) => {
                const Icon = templateIconMap[template.id];
                return (
                  <button
                    key={template.id}
                    type="button"
                    onClick={() => void handleCreateProject(template.id)}
                    className="wb-inline-card rounded-2xl p-5 text-left transition hover:translate-y-[-1px]"
                  >
                    <div className="flex items-center gap-3">
                      <div className="wb-panel wb-accent rounded-xl p-3">
                        <Icon size={18} />
                      </div>
                      <div>
                        <div className="wb-text-strong text-base font-semibold">{template.name}</div>
                        <div className="wb-text-dim mt-1 text-sm">{template.tone}</div>
                      </div>
                    </div>
                    <p className="wb-text-muted mt-4 text-sm leading-7">{template.summary}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {template.sections.map((section) => (
                        <span key={section} className="wb-chip rounded-full px-3 py-1 text-xs">
                          {section}
                        </span>
                      ))}
                    </div>
                    <div className="wb-accent mt-5 text-sm">
                      {creatingTemplate === template.id ? "正在创建项目..." : "使用此模板"}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="min-w-0 space-y-6">
            <div className="wb-card rounded-2xl p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="wb-text-dim text-xs uppercase tracking-[0.22em]">最近项目</div>
                  <h3 className="wb-text-strong mt-2 text-xl font-semibold">继续工作</h3>
                </div>
                <div className="wb-chip rounded-full px-3 py-1 text-xs">{savedProjects.length} 个项目</div>
              </div>

              {isLoadingProjects ? <div className="wb-text-dim mt-5 text-sm">正在读取已保存项目...</div> : null}
              {projectsError ? <div className="wb-callout-error mt-5 rounded-xl px-4 py-3 text-sm">{projectsError}</div> : null}

              {!isLoadingProjects && !projectsError ? (
                <div className="mt-5 space-y-3">
                  {savedProjects.length ? (
                    savedProjects.map((project) => (
                      <div key={project.projectId} className="wb-inline-card rounded-2xl p-4">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-3">
                              <span className="wb-chip inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs">
                                <FolderOpen size={14} />
                                {project.projectName}
                              </span>
                              <span className="wb-chip inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs">
                                <Clock3 size={14} />
                                {formatProjectDateTime(project.savedAt)}
                              </span>
                            </div>
                            <div className="wb-text-strong mt-3 truncate text-lg font-semibold">{project.reportTitle}</div>
                            <div className="wb-text-dim mt-1 text-sm">模板：{project.template}</div>
                          </div>
                          <div className="flex flex-wrap gap-3">
                            <button
                              type="button"
                              onClick={() => navigate(`/projects/${project.projectId}/edit`)}
                              className="wb-button-primary rounded-full px-4 py-2 text-sm"
                            >
                              打开项目
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteProject(project)}
                              disabled={deletingProjectId === project.projectId}
                              className="wb-button-danger inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              <Trash2 size={14} />
                              {deletingProjectId === project.projectId ? "删除中..." : "删除"}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="wb-inline-card wb-text-dim rounded-2xl border border-dashed px-5 py-6 text-sm leading-7">
                      当前还没有已保存项目。新建后点击“保存编辑状态”，项目会进入本地工作区列表。
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </section>
        </div>
      </WorkbenchLayout>
      <CommandPalette
        open={paletteOpen}
        title="开始页命令面板"
        placeholder="搜索模板、新建项目或最近项目"
        actions={commandActions}
        onClose={() => setPaletteOpen(false)}
      />
    </>
  );
}
