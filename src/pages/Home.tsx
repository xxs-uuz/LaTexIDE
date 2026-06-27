import { ChevronRight, Clock3, FileArchive, FlaskConical, FolderOpen, ScrollText } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";

import { PageShell } from "@/components/common/PageShell";
import { TemplateCard } from "@/components/home/TemplateCard";
import { useProjectStore, useTemplateSummaries } from "@/hooks/useProjectStore";
import type { TemplateId } from "@/types/project";
import { createProjectDocument, deleteProjectDocument, getSavedProjects } from "@/utils/api";
import { formatProjectDateTime } from "@/utils/datetime";
import type { SavedProjectSummary } from "@/types/project";

const highlights = [
  "封面、摘要、目录、正文、引用分区编辑",
  "支持 xlsx/csv 导入与数据预览",
  "保持 Python 与 LaTeX 的底层输出链路",
];

export default function Home() {
  const navigate = useNavigate();
  const [creatingTemplate, setCreatingTemplate] = useState<TemplateId | null>(null);
  const [savedProjects, setSavedProjects] = useState<SavedProjectSummary[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [projectsError, setProjectsError] = useState("");
  const [deletingProjectId, setDeletingProjectId] = useState("");
  const summaries = useTemplateSummaries();
  const setProject = useProjectStore((state) => state.setProject);

  const loadSavedProjects = async () => {
    setIsLoadingProjects(true);
    setProjectsError("");
    try {
      const projects = await getSavedProjects();
      setSavedProjects(projects);
    } catch (error) {
      setProjectsError(error instanceof Error ? error.message : "读取已保存项目失败。");
    } finally {
      setIsLoadingProjects(false);
    }
  };

  useEffect(() => {
    let active = true;
    getSavedProjects()
      .then((projects) => {
        if (active) {
          setSavedProjects(projects);
        }
      })
      .catch((error) => {
        if (active) {
          setProjectsError(error instanceof Error ? error.message : "读取已保存项目失败。");
        }
      })
      .finally(() => {
        if (active) {
          setIsLoadingProjects(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleDeleteProject = async (project: SavedProjectSummary) => {
    const confirmed = window.confirm(`确定删除项目“${project.projectName}”吗？删除后无法恢复。`);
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

  return (
    <PageShell
      title="TexProject Web"
      subtitle="用于研究/调研报告和技术方案报告的网页编辑界面。当前版本先实现基础编辑、数据导入和预览流程。"
      toolbar={
        <div className="flex flex-wrap gap-3 text-xs tracking-[0.22em] text-[#7f5d35]">
          <span className="rounded-full border border-[#d4c6ab] bg-[#f8f1e5] px-4 py-2">网页前端</span>
          <span className="rounded-full border border-[#d4c6ab] bg-[#f8f1e5] px-4 py-2">Python 后端</span>
          <span className="rounded-full border border-[#d4c6ab] bg-[#f8f1e5] px-4 py-2">LaTeX 输出</span>
        </div>
      }
    >
      <div className="grid gap-8 xl:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-[32px] border border-[#cdbf9f] bg-[linear-gradient(135deg,_rgba(53,36,14,0.95)_0%,_rgba(90,68,38,0.92)_48%,_rgba(131,103,61,0.88)_100%)] p-8 text-[#f5ecdf] shadow-[0_26px_90px_rgba(49,34,15,0.22)]">
          <div className="max-w-3xl">
            <p className="text-xs uppercase tracking-[0.35em] text-[#d3be95]">Web MVP</p>
            <h2 className="mt-4 font-serif text-4xl leading-tight text-white">当前版本用于验证网页端的报告编辑与数据处理流程</h2>
            <p className="mt-5 max-w-2xl text-sm leading-8 text-[#f5ecdf]/86">
              目前先保留模板选择、分区编辑、数据上传、预览与导出骨架，后续再逐步补齐图表生成、正文回填和 LaTeX 输出链路。
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {highlights.map((item) => (
              <div key={item} className="rounded-[24px] border border-white/10 bg-white/8 p-5 backdrop-blur-sm">
                <p className="text-sm leading-7 text-[#f6eedf]">{item}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-wrap gap-4">
            <button
              type="button"
              onClick={() => {
                void handleCreateProject("research_general_v1");
              }}
              className="rounded-full bg-[#f3dcc0] px-6 py-3 text-sm text-[#35240e] transition hover:bg-white"
            >
              {creatingTemplate === "research_general_v1" ? "正在创建..." : "新建研究项目"}
            </button>
            <div className="rounded-full border border-white/20 px-6 py-3 text-sm text-white/88">项目进入列表前，需要用户主动点击“保存编辑状态”。</div>
          </div>
        </section>

        <aside className="grid gap-6">
          <div className="rounded-[28px] border border-[#cdbf9f] bg-white/85 p-6 shadow-[0_20px_70px_rgba(78,55,26,0.08)]">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-[#6f4f2b] p-3 text-[#f9f1e5]">
                <ScrollText size={18} />
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-[#8a6a42]">样本来源</p>
                <h3 className="mt-1 font-serif text-xl text-[#2f2416]">标准可研报告样本</h3>
              </div>
            </div>
            <p className="mt-4 text-sm leading-7 text-[#5e4c36]">
              已参考你放入的 `gr_thermo_project`，其中的 `main.tex + 分章节 tex + references.bib` 结构将继续用于整理后续导出模板。
            </p>
          </div>

          <div className="rounded-[28px] border border-[#cdbf9f] bg-white/85 p-6 shadow-[0_20px_70px_rgba(78,55,26,0.08)]">
            <div className="grid gap-4">
              <div className="flex items-center justify-between rounded-2xl bg-[#f7efdf] px-4 py-4">
                <div className="flex items-center gap-3">
                  <FlaskConical size={18} className="text-[#6f4f2b]" />
                  <span className="text-sm text-[#4a3925]">研究/调研工作流</span>
                </div>
                <ChevronRight size={16} className="text-[#6f4f2b]" />
              </div>
              <div className="flex items-center justify-between rounded-2xl bg-[#f7efdf] px-4 py-4">
                <div className="flex items-center gap-3">
                  <FileArchive size={18} className="text-[#6f4f2b]" />
                  <span className="text-sm text-[#4a3925]">技术方案工作流</span>
                </div>
                <ChevronRight size={16} className="text-[#6f4f2b]" />
              </div>
            </div>
          </div>
        </aside>
      </div>

      <section className="mt-8 grid gap-6 lg:grid-cols-2">
        {summaries.map((template) => (
          <TemplateCard
            key={template.id}
            template={template}
            onCreate={() => {
              void handleCreateProject(template.id);
            }}
          />
        ))}
      </section>

      <section className="mt-8 rounded-[28px] border border-[#cabd9f] bg-white/85 p-6 shadow-[0_18px_60px_rgba(78,55,26,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-[#8a6a42]">已保存项目</p>
            <h3 className="mt-1 font-serif text-2xl text-[#2f2416]">按保存时间排序的项目列表</h3>
          </div>
          <div className="rounded-full bg-[#f7efdf] px-4 py-2 text-sm text-[#6f4f2b]">{savedProjects.length} 个已保存项目</div>
        </div>

        {isLoadingProjects ? <div className="mt-6 text-sm text-[#6b563b]">正在读取已保存项目...</div> : null}
        {projectsError ? <div className="mt-6 rounded-2xl bg-[#fff0ed] px-4 py-3 text-sm text-[#9b3d22]">{projectsError}</div> : null}
        {!isLoadingProjects && !projectsError && !savedProjects.length ? (
          <div className="mt-6 rounded-2xl border border-dashed border-[#d8cbb2] bg-[#fffaf1] px-5 py-6 text-sm leading-7 text-[#6b563b]">
            当前还没有明确保存过的项目。新建项目后，进入编辑页点击“保存编辑状态”，才会出现在这里。
          </div>
        ) : null}
        {!isLoadingProjects && !projectsError && savedProjects.length ? (
          <div className="mt-6 grid gap-4">
            {savedProjects.map((project) => (
              <div
                key={project.projectId}
                className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-[#ddd1bb] bg-[#fffdf9] px-5 py-5"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center gap-2 rounded-full bg-[#f7efdf] px-3 py-1 text-xs tracking-[0.14em] text-[#7f5d35]">
                      <FolderOpen size={14} />
                      {project.projectName}
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-full border border-[#d9ccb5] bg-white px-3 py-1 text-xs text-[#7f5d35]">
                      <Clock3 size={14} />
                      {formatProjectDateTime(project.savedAt)}
                    </div>
                  </div>
                  <h4 className="font-serif text-xl text-[#2f2416]">{project.reportTitle}</h4>
                  <p className="text-sm text-[#6b563b]">模板：{project.template}</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/projects/${project.projectId}/edit`)}
                  className="rounded-full bg-[#6f4f2b] px-5 py-3 text-sm text-white transition hover:bg-[#4f371d]"
                >
                  继续编辑
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteProject(project)}
                  disabled={deletingProjectId === project.projectId}
                  className="rounded-full border border-[#cfb493] px-5 py-3 text-sm text-[#7b5430] transition hover:bg-[#f7efdf] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {deletingProjectId === project.projectId ? "删除中..." : "删除项目"}
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </PageShell>
  );
}
