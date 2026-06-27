import { create } from "zustand";

import type { BodyChapter, BodyModule, BodyModuleType, ProjectDocument, ProjectSection, TemplateId } from "@/types/project";
import {
  buildProject,
  createChapter,
  createModule,
  getReferenceSection,
  normalizeProjectDocument,
  templateSummaries,
} from "@/utils/projectFactory";

type ProjectState = {
  project: ProjectDocument;
  selectedChapterId: string | null;
  selectedModuleId: string | null;
  hasUnsavedChanges: boolean;
  createProject: (template: TemplateId) => string;
  setProject: (project: ProjectDocument) => void;
  updateProjectIdentity: (payload: Partial<Pick<ProjectDocument, "projectName">>) => void;
  updateMeta: (payload: Partial<ProjectDocument["document"]>) => void;
  updateChapter: (chapterId: string, payload: Partial<BodyChapter>) => void;
  addChapter: () => void;
  removeChapter: (chapterId: string) => void;
  selectChapter: (chapterId: string | null) => void;
  selectModule: (chapterId: string, moduleId: string | null) => void;
  updateModule: (moduleId: string, payload: Partial<BodyModule>) => void;
  updateModuleData: (moduleId: string, payload: Record<string, unknown>) => void;
  addModule: (type: BodyModuleType) => void;
  removeModule: (moduleId: string) => void;
  updateSection: (sectionId: string, payload: Partial<ProjectSection>) => void;
  updateSectionData: (sectionId: string, payload: Record<string, unknown>) => void;
};

const initialProject = buildProject("research_general_v1");

function getInitialSelection(project: ProjectDocument) {
  const chapter = project.body[0];
  return {
    selectedChapterId: chapter?.id ?? null,
    selectedModuleId: chapter?.modules[0]?.id ?? null,
  };
}

function resolveSelection(
  project: ProjectDocument,
  preferredChapterId: string | null,
  preferredModuleId: string | null,
) {
  if (preferredModuleId) {
    for (const chapter of project.body) {
      const module = chapter.modules.find((item) => item.id === preferredModuleId);
      if (module) {
        return {
          selectedChapterId: chapter.id,
          selectedModuleId: module.id,
        };
      }
    }
  }

  if (preferredChapterId) {
    const chapter = project.body.find((item) => item.id === preferredChapterId);
    if (chapter) {
      return {
        selectedChapterId: chapter.id,
        selectedModuleId: chapter.modules[0]?.id ?? null,
      };
    }
  }

  return getInitialSelection(project);
}

function withSyncedProject(project: ProjectDocument): ProjectDocument {
  return normalizeProjectDocument(project);
}

function updateBodyChapters(
  body: BodyChapter[],
  updater: (chapter: BodyChapter) => BodyChapter,
): BodyChapter[] {
  return body.map(updater);
}

export const useProjectStore = create<ProjectState>((set) => ({
  project: initialProject,
  ...getInitialSelection(initialProject),
  hasUnsavedChanges: false,
  createProject: (template) =>
    {
      const project = buildProject(template);
      set(() => ({ project, ...getInitialSelection(project), hasUnsavedChanges: true }));
      return project.projectId;
    },
  setProject: (project) =>
    set((state) => {
      const normalized = withSyncedProject(project);
      return {
        project: normalized,
        ...resolveSelection(normalized, state.selectedChapterId, state.selectedModuleId),
        hasUnsavedChanges: false,
      };
    }),
  updateProjectIdentity: (payload) =>
    set((state) => ({
      project: withSyncedProject({
        ...state.project,
        updatedAt: new Date().toISOString(),
        ...payload,
      }),
      hasUnsavedChanges: true,
    })),
  updateMeta: (payload) =>
    set((state) => ({
      project: withSyncedProject({
        ...state.project,
        updatedAt: new Date().toISOString(),
        document: { ...state.project.document, ...payload },
      }),
      hasUnsavedChanges: true,
    })),
  updateChapter: (chapterId, payload) =>
    set((state) => ({
      project: withSyncedProject({
        ...state.project,
        updatedAt: new Date().toISOString(),
        body: updateBodyChapters(state.project.body, (chapter) =>
          chapter.id === chapterId ? { ...chapter, ...payload } : chapter,
        ),
      }),
      hasUnsavedChanges: true,
    })),
  addChapter: () =>
    set((state) => {
      const chapter = createChapter("新章节", [createModule("text", "正文段落", { content: "" })]);
      const project = withSyncedProject({
        ...state.project,
        updatedAt: new Date().toISOString(),
        body: [...state.project.body, chapter],
      });
      return {
        project,
        selectedChapterId: chapter.id,
        selectedModuleId: chapter.modules[0]?.id ?? null,
        hasUnsavedChanges: true,
      };
    }),
  removeChapter: (chapterId) =>
    set((state) => {
      const nextBody = state.project.body.filter((chapter) => chapter.id !== chapterId);
      const project = withSyncedProject({
        ...state.project,
        updatedAt: new Date().toISOString(),
        body: nextBody,
      });
      return {
        project,
        ...getInitialSelection(project),
        hasUnsavedChanges: true,
      };
    }),
  selectChapter: (chapterId) =>
    set((state) => {
      const chapter = state.project.body.find((item) => item.id === chapterId);
      return {
        selectedChapterId: chapterId,
        selectedModuleId: chapter?.modules[0]?.id ?? null,
      };
    }),
  selectModule: (chapterId, moduleId) =>
    set(() => ({
      selectedChapterId: chapterId,
      selectedModuleId: moduleId,
    })),
  updateModule: (moduleId, payload) =>
    set((state) => ({
      project: withSyncedProject({
        ...state.project,
        updatedAt: new Date().toISOString(),
        body: updateBodyChapters(state.project.body, (chapter) => ({
          ...chapter,
          modules: chapter.modules.map((module) => (module.id === moduleId ? { ...module, ...payload } : module)),
        })),
      }),
      hasUnsavedChanges: true,
    })),
  updateModuleData: (moduleId, payload) =>
    set((state) => ({
      project: withSyncedProject({
        ...state.project,
        updatedAt: new Date().toISOString(),
        body: updateBodyChapters(state.project.body, (chapter) => ({
          ...chapter,
          modules: chapter.modules.map((module) =>
            module.id === moduleId ? { ...module, data: { ...module.data, ...payload } } : module,
          ),
        })),
      }),
      hasUnsavedChanges: true,
    })),
  addModule: (type) =>
    set((state) => {
      const titleMap: Record<BodyModuleType, string> = {
        text: "正文段落",
        table: "表格段落",
        chart: "图表段落",
        figure: "图片段落",
        topology: "拓扑段落",
        formula: "公式段落",
        function_plot: "函数图像段落",
        code: "代码段落",
        appendix: "附录段落",
      };
      const defaults: Record<BodyModuleType, Record<string, unknown>> = {
        text: { content: "" },
        table: { source: "", sheet: "" },
        chart: { source: "", chart_type: "bar", x: "", y: [] },
        figure: { source: "" },
        topology: { nodes: [], edges: [] },
        formula: { environment: "equation", latex: "" },
        function_plot: {
          curves_text: "抛物线|y = x^2|#8b5e3c",
          x_min: -10,
          x_max: 10,
          y_min: -10,
          y_max: 10,
          samples: 400,
          show_grid: true,
        },
        code: { language: "python", content: "" },
        appendix: { items: [] },
      };
      const chapterId = state.selectedChapterId ?? state.project.body[0]?.id;
      if (!chapterId) {
        return state;
      }
      const module = createModule(type, titleMap[type], defaults[type]);
      const project = withSyncedProject({
        ...state.project,
        updatedAt: new Date().toISOString(),
        body: updateBodyChapters(state.project.body, (chapter) =>
          chapter.id === chapterId ? { ...chapter, modules: [...chapter.modules, module] } : chapter,
        ),
      });
      return {
        project,
        selectedChapterId: chapterId,
        selectedModuleId: module.id,
        hasUnsavedChanges: true,
      };
    }),
  removeModule: (moduleId) =>
    set((state) => {
      let selectedChapterId = state.selectedChapterId;
      let selectedModuleId: string | null = null;
      const body = state.project.body.map((chapter) => {
        if (!chapter.modules.some((module) => module.id === moduleId)) {
          return chapter;
        }
        const nextModules = chapter.modules.filter((module) => module.id !== moduleId);
        selectedChapterId = chapter.id;
        selectedModuleId = nextModules[0]?.id ?? null;
        return { ...chapter, modules: nextModules };
      });
      const project = withSyncedProject({
        ...state.project,
        updatedAt: new Date().toISOString(),
        body,
      });
      return {
        project,
        selectedChapterId,
        selectedModuleId,
        hasUnsavedChanges: true,
      };
    }),
  updateSection: (sectionId, payload) =>
    set((state) => {
      const referenceSection = getReferenceSection(state.project);
      if (referenceSection?.id === sectionId) {
        return {
          project: withSyncedProject({
            ...state.project,
            updatedAt: new Date().toISOString(),
            sections: state.project.sections.map((section) => (section.id === sectionId ? { ...section, ...payload } : section)),
          }),
          hasUnsavedChanges: true,
        };
      }
      return {
        project: withSyncedProject({
          ...state.project,
          updatedAt: new Date().toISOString(),
          body: updateBodyChapters(state.project.body, (chapter) => ({
            ...chapter,
              modules: chapter.modules.map((module) =>
                module.id === sectionId ? ({ ...module, ...(payload as Partial<BodyModule>) } satisfies BodyModule) : module,
              ),
          })),
        }),
        hasUnsavedChanges: true,
      };
    }),
  updateSectionData: (sectionId, payload) =>
    set((state) => {
      const referenceSection = getReferenceSection(state.project);
      if (referenceSection?.id === sectionId) {
        return {
          project: withSyncedProject({
            ...state.project,
            updatedAt: new Date().toISOString(),
            sections: state.project.sections.map((section) =>
              section.id === sectionId ? { ...section, data: { ...section.data, ...payload } } : section,
            ),
          }),
          hasUnsavedChanges: true,
        };
      }
      return {
        project: withSyncedProject({
          ...state.project,
          updatedAt: new Date().toISOString(),
          body: updateBodyChapters(state.project.body, (chapter) => ({
            ...chapter,
            modules: chapter.modules.map((module) =>
              module.id === sectionId ? { ...module, data: { ...module.data, ...payload } } : module,
            ),
          })),
        }),
        hasUnsavedChanges: true,
      };
    }),
}));

export const useTemplateSummaries = () => templateSummaries;
