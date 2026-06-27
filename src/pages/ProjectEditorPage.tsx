import { Layers2, Plus, Save, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

import { PageShell } from "@/components/common/PageShell";
import { AbstractPanel, BodyPanel, ChapterPanel, CoverPanel, ReferencesPanel, TocPanel } from "@/components/editor/EditorPanels";
import { useProjectRouteSync } from "@/hooks/useProjectRouteSync";
import { SectionTree } from "@/components/editor/SectionTree";
import { useProjectStore } from "@/hooks/useProjectStore";
import type { BodyModuleType } from "@/types/project";
import { saveProjectDocument } from "@/utils/api";
import { formatProjectDateTime } from "@/utils/datetime";
import { getReferenceSection, validateProject } from "@/utils/projectFactory";

const tabs = ["封面", "摘要", "目录", "正文", "引用"] as const;
const addableSectionTypes: BodyModuleType[] = ["text", "table", "chart", "figure", "topology", "formula", "function_plot", "code", "appendix"];

export default function ProjectEditorPage() {
  const [activeTab, setActiveTab] = useState<(typeof tabs)[number]>("封面");
  const [sectionType, setSectionType] = useState<BodyModuleType>("text");
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const projectId = useProjectRouteSync();

  const project = useProjectStore((state) => state.project);
  const hasUnsavedChanges = useProjectStore((state) => state.hasUnsavedChanges);
  const selectedChapterId = useProjectStore((state) => state.selectedChapterId);
  const selectedModuleId = useProjectStore((state) => state.selectedModuleId);
  const selectChapter = useProjectStore((state) => state.selectChapter);
  const selectModule = useProjectStore((state) => state.selectModule);
  const setProject = useProjectStore((state) => state.setProject);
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
  const selectedChapter = useMemo(
    () => project.body.find((chapter) => chapter.id === selectedChapterId),
    [project.body, selectedChapterId],
  );
  const selectedModule = useMemo(
    () => project.body.flatMap((chapter) => chapter.modules).find((module) => module.id === selectedModuleId),
    [project.body, selectedModuleId],
  );
  const totalModuleCount = project.body.reduce((count, chapter) => count + chapter.modules.length, 0);
  const isProjectReady = project.projectId === projectId;

  const handleSave = async () => {
    if (blockingValidationIssue) {
      setSaveMessage("");
      setSaveError(blockingValidationIssue.message);
      return;
    }
    if (project.isSaved && !hasUnsavedChanges) {
      setSaveError("");
      setSaveMessage("当前没有新的修改，无需重复保存。");
      return;
    }
    setIsSaving(true);
    setSaveError("");
    setSaveMessage("");
    try {
      const savedProject = await saveProjectDocument(projectId, project, { explicitSave: true });
      setProject(savedProject);
      setSaveMessage(
        `已保存编辑状态：${savedProject.projectName} · ${formatProjectDateTime(savedProject.savedAt ?? savedProject.updatedAt)}`,
      );
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "保存编辑状态失败。");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <PageShell
      title="项目编辑器"
      subtitle="将报告拆成封面、摘要、目录、正文和引用分别编辑。"
      toolbar={
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex min-w-[280px] flex-col gap-2">
            <span className="text-xs uppercase tracking-[0.2em] text-[#7f5d35]">项目名称</span>
            <input
              value={project.projectName}
              onChange={(event) => updateProjectIdentity({ projectName: event.target.value })}
              className="rounded-2xl border border-[#d4c6ab] bg-white px-4 py-3 text-sm text-[#4f3d29] outline-none transition focus:border-[#7c5c36] focus:ring-2 focus:ring-[#d6bc91]"
              placeholder="请输入项目名称"
            />
          </label>
          <div className="rounded-full border border-[#d4c6ab] bg-white px-4 py-2 text-xs tracking-[0.2em] text-[#7f5d35]">
            当前模板：{project.document.template}
          </div>
          <div className="rounded-full border border-[#d4c6ab] bg-white px-4 py-2 text-xs tracking-[0.2em] text-[#7f5d35]">
            最近更新：{formatProjectDateTime(project.updatedAt)}
          </div>
        </div>
      }
    >
      {!isProjectReady ? (
        <div className="rounded-[28px] border border-[#ccbea1] bg-white/82 p-8 text-sm text-[#6b563b] shadow-[0_18px_60px_rgba(78,55,26,0.08)]">
          正在加载当前项目内容...
        </div>
      ) : (
      <div className="grid gap-6 xl:grid-cols-[320px_1fr_300px]">
        <SectionTree
          chapters={project.body}
          selectedChapterId={selectedChapterId}
          selectedModuleId={selectedModuleId}
          onSelectChapter={selectChapter}
          onSelectModule={selectModule}
        />

        <section className="rounded-[28px] border border-[#ccbea1] bg-white/82 p-6 shadow-[0_18px_60px_rgba(78,55,26,0.08)]">
          <div className="flex flex-wrap gap-3">
            {tabs.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`rounded-full px-4 py-2 text-sm transition ${
                  activeTab === tab ? "bg-[#6f4f2b] text-white" : "bg-[#f7efdf] text-[#654c2b] hover:bg-[#eadcc5]"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="mt-6">
            {activeTab === "封面" ? <CoverPanel meta={project.document} projectId={projectId} onChange={updateMeta} /> : null}
            {activeTab === "摘要" ? <AbstractPanel meta={project.document} onChange={updateMeta} /> : null}
            {activeTab === "目录" ? (
              <TocPanel includeToc={project.document.include_toc} onToggle={(value) => updateMeta({ include_toc: value })} />
            ) : null}
            {activeTab === "正文" ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-3 rounded-3xl bg-[#f7efdf] p-4">
                  <button
                    type="button"
                    onClick={() => addChapter()}
                    className="inline-flex items-center gap-2 rounded-full border border-[#cbb08b] px-4 py-2 text-sm text-[#6f4f2b]"
                  >
                    <Plus size={16} />
                    新增章节
                  </button>
                  <label className="text-sm text-[#654c2b]">
                    当前章节新增模块
                    <select
                      value={sectionType}
                      onChange={(event) => setSectionType(event.target.value as BodyModuleType)}
                      className="ml-3 rounded-full border border-[#d5c4a6] bg-white px-4 py-2"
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
                    className="inline-flex items-center gap-2 rounded-full bg-[#6f4f2b] px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus size={16} />
                    新增模块
                  </button>
                  {selectedModule ? (
                    <button
                      type="button"
                      onClick={() => removeModule(selectedModule.id)}
                      className="inline-flex items-center gap-2 rounded-full border border-[#cbb08b] px-4 py-2 text-sm text-[#6f4f2b]"
                    >
                      <Trash2 size={16} />
                      删除当前模块
                    </button>
                  ) : null}
                  {selectedChapter ? (
                    <button
                      type="button"
                      onClick={() => removeChapter(selectedChapter.id)}
                      className="inline-flex items-center gap-2 rounded-full border border-[#cbb08b] px-4 py-2 text-sm text-[#6f4f2b]"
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

        <aside className="space-y-5">
          <div className="rounded-[28px] border border-[#ccbea1] bg-white/82 p-6 shadow-[0_18px_60px_rgba(78,55,26,0.08)]">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-[#6f4f2b] p-3 text-white">
                <Layers2 size={18} />
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-[#8b6a42]">当前结构</p>
                <h3 className="mt-1 font-serif text-xl text-[#2f2416]">{project.document.title}</h3>
              </div>
            </div>
            <div className="mt-5 space-y-3 text-sm text-[#5c4b35]">
              <p>项目名称：{project.projectName}</p>
              <p>模板：{project.document.template}</p>
              <p>关键词：{project.document.keywords.join("，") || "暂未填写"}</p>
              <p>目录：{project.document.include_toc ? "已启用" : "未启用"}</p>
              <p>保存状态：{project.isSaved ? (hasUnsavedChanges ? "已保存过，当前有未保存修改" : "已保存") : "尚未进入已保存项目列表"}</p>
              <p>最后保存：{project.savedAt ? formatProjectDateTime(project.savedAt) : "尚未明确保存"}</p>
              <p>章节数量：{project.body.length}</p>
              <p>模块数量：{totalModuleCount}</p>
            </div>
          </div>

          <div className="rounded-[28px] border border-[#ccbea1] bg-white/82 p-6 shadow-[0_18px_60px_rgba(78,55,26,0.08)]">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-[#8b6a42]">校验摘要</p>
                <h3 className="mt-1 font-serif text-xl text-[#2f2416]">准备导出前检查</h3>
              </div>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={isSaving}
                className="rounded-full bg-[#6f4f2b] px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Save size={16} className="mr-2 inline-block" />
                {isSaving ? "保存中..." : "保存编辑状态"}
              </button>
            </div>
            {saveMessage ? <div className="mt-3 text-sm text-[#2a6d3b]">{saveMessage}</div> : null}
            {saveError ? <div className="mt-3 text-sm text-[#9b3d22]">{saveError}</div> : null}
            <div className="mt-4 space-y-3">
              {validationIssues.map((issue) => (
                <div
                  key={issue.message}
                  className={`rounded-2xl px-4 py-3 text-sm ${
                    issue.level === "error" ? "bg-[#fff0ed] text-[#9b3d22]" : "bg-[#fbf4e7] text-[#7d6038]"
                  }`}
                >
                  {issue.message}
                </div>
              ))}
              {!validationIssues.length ? (
                <div className="rounded-2xl bg-[#eef6eb] px-4 py-3 text-sm text-[#2a6d3b]">当前没有结构性问题，可以继续进入图表与预览阶段。</div>
              ) : null}
            </div>
          </div>
        </aside>
      </div>
      )}
    </PageShell>
  );
}
