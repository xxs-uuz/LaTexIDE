export type TemplateId = "research_general_v1" | "technical_solution_v1";
export type ProjectCategory = "research" | "technical";
export type SectionType =
  | "text"
  | "table"
  | "chart"
  | "figure"
  | "topology"
  | "formula"
  | "function_plot"
  | "code"
  | "references"
  | "appendix";

export type BodyModuleType = Exclude<SectionType, "references">;

export type DocumentMeta = {
  title: string;
  template: TemplateId;
  category: ProjectCategory;
  subtitle: string;
  cover_logo_path: string;
  author: string;
  organization: string;
  department: string;
  date: string;
  confidentiality: string;
  keywords: string[];
  abstract: string;
  include_toc: boolean;
};

export type ProjectSection = {
  id: string;
  type: SectionType;
  title: string;
  level: number;
  caption: string;
  label: string;
  style: string;
  notes: string;
  visible: boolean;
  data: Record<string, unknown>;
};

export type BodyModule = Omit<ProjectSection, "type"> & {
  type: BodyModuleType;
};

export type BodyChapter = {
  id: string;
  title: string;
  notes: string;
  visible: boolean;
  modules: BodyModule[];
};

export type ProjectDocument = {
  projectId: string;
  projectName: string;
  createdAt: string;
  updatedAt: string;
  savedAt: string | null;
  isSaved: boolean;
  document: DocumentMeta;
  body: BodyChapter[];
  sections: ProjectSection[];
};

export type SavedProjectSummary = {
  projectId: string;
  projectName: string;
  template: TemplateId;
  reportTitle: string;
  updatedAt: string;
  savedAt: string;
};

export type TemplateSummary = {
  id: TemplateId;
  category: ProjectCategory;
  name: string;
  tone: string;
  summary: string;
  sections: string[];
};

export type ValidationIssue = {
  level: "error" | "warning";
  message: string;
};
