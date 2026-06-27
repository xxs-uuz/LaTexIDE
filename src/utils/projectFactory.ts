import type {
  BodyChapter,
  BodyModule,
  BodyModuleType,
  ProjectDocument,
  ProjectSection,
  SectionType,
  TemplateId,
  TemplateSummary,
  ValidationIssue,
} from "@/types/project";
import { parseInlineFormulaTokens } from "@/utils/inlineFormula";

export const templateSummaries: TemplateSummary[] = [
  {
    id: "research_general_v1",
    category: "research",
    name: "研究/调研报告",
    tone: "适合社会调研、科学研究、数据分析与可行性研究",
    summary: "强调封面、摘要、目录、图表、参考文献与附录，适合作为标准研究型报告骨架。",
    sections: ["研究背景", "方法设计", "数据与结果", "结论与建议"],
  },
  {
    id: "technical_solution_v1",
    category: "technical",
    name: "技术方案报告",
    tone: "适合工程方案、架构设计、实施计划与参数分析",
    summary: "强调目录、架构说明、拓扑图、参数表、风险与实施路径，更适合企业和研究所的技术报告。",
    sections: ["项目背景", "总体方案", "目标拓扑", "参数与风险"],
  },
];

type TemplateDefaults = {
  document: ProjectDocument["document"];
  body: BodyChapter[];
  references: ProjectSection;
};

const templateDefaults: Record<TemplateId, TemplateDefaults> = {
  research_general_v1: {
    document: {
      title: "未命名研究报告",
      template: "research_general_v1",
      category: "research",
      subtitle: "研究/调研文档草稿",
      cover_logo_path: "",
      author: "",
      organization: "",
      department: "",
      date: "",
      confidentiality: "内部",
      keywords: ["调研", "分析"],
      abstract: "",
      include_toc: true,
    },
    body: [
      createChapter("研究背景", [createModule("text", "背景说明", { content: "" })]),
      createChapter("数据与结果", [
        createModule("chart", "统计图表", {
          source: "",
          chart_type: "bar",
          x: "category",
          y: ["count"],
        }),
      ]),
    ],
    references: createSection("references", "参考文献", { bib_source: "" }),
  },
  technical_solution_v1: {
    document: {
      title: "未命名技术方案",
      template: "technical_solution_v1",
      category: "technical",
      subtitle: "技术方案文档草稿",
      cover_logo_path: "",
      author: "",
      organization: "",
      department: "",
      date: "",
      confidentiality: "内部",
      keywords: ["方案", "架构"],
      abstract: "",
      include_toc: true,
    },
    body: [
      createChapter("项目背景", [createModule("text", "方案背景", { content: "" })]),
      createChapter("目标拓扑", [
        createModule("topology", "拓扑结构", {
          nodes: [
            { id: "core", label: "核心系统", kind: "service", x: 290, y: 170 },
            { id: "edge", label: "接入层", kind: "gateway", x: 80, y: 80 },
          ],
          edges: [{ from: "edge", to: "core", label: "主链路" }],
        }),
      ]),
    ],
    references: createSection("references", "参考资料", { bib_source: "" }),
  },
};

function buildProjectName(template: TemplateId, now = new Date()) {
  const prefix = template === "research_general_v1" ? "研究项目" : "技术方案项目";
  const stamp = now
    .toISOString()
    .replace(/[-:]/g, "")
    .replace("T", "-")
    .slice(0, 15);
  return `${prefix}-${stamp}`;
}

export function buildProject(template: TemplateId): ProjectDocument {
  const defaults = templateDefaults[template];
  const timestamp = new Date().toISOString();
  const projectId = `proj-${template}-${Date.now()}`;

  return {
    projectId,
    projectName: buildProjectName(template),
    createdAt: timestamp,
    updatedAt: timestamp,
    savedAt: null,
    isSaved: false,
    document: structuredClone(defaults.document),
    body: structuredClone(defaults.body),
    sections: buildLegacySections(structuredClone(defaults.body), structuredClone(defaults.references)),
  };
}

export function validateProject(project: ProjectDocument): ValidationIssue[] {
  const normalized = normalizeProjectDocument(project);
  const issues: ValidationIssue[] = [];
  if (!normalized.document.title.trim()) {
    issues.push({ level: "error", message: "封面标题不能为空。" });
  }
  if (!normalized.document.abstract.trim()) {
    issues.push({ level: "warning", message: "摘要尚未填写，导出前建议补充摘要内容。" });
  }
  if (normalized.document.include_toc && normalized.body.length < 2) {
    issues.push({ level: "warning", message: "目录已开启，但正文模块数量较少，建议补充章节结构。" });
  }

  normalized.body.forEach((chapter) => {
    if (!chapter.title.trim()) {
      issues.push({ level: "error", message: "存在未命名的正文章节。" });
    }
    chapter.modules.forEach((section) => {
      if (!section.title.trim()) {
        issues.push({ level: "error", message: `章节「${chapter.title || "未命名章节"}」存在未命名的 ${section.type} 模块。` });
      }
      if (section.type === "table" && !String(section.data.source ?? "").trim()) {
        issues.push({ level: "warning", message: `表格模块「${section.title}」尚未绑定数据文件。` });
      }
      if (section.type === "chart" && !String(section.data.source ?? "").trim()) {
        issues.push({ level: "warning", message: `图表模块「${section.title}」尚未绑定数据文件。` });
      }
      if (section.type === "formula" && !String(section.data.latex ?? "").trim()) {
        issues.push({ level: "warning", message: `公式模块「${section.title}」尚未填写公式内容。` });
      }
      if (section.type === "function_plot") {
        const curvesText = String(section.data.curves_text ?? "").trim();
        const xMin = Number(section.data.x_min ?? 0);
        const xMax = Number(section.data.x_max ?? 0);
        const yMin = Number(section.data.y_min ?? 0);
        const yMax = Number(section.data.y_max ?? 0);
        if (!curvesText) {
          issues.push({ level: "warning", message: `函数图像模块「${section.title}」尚未填写曲线表达式。` });
        }
        if (!Number.isFinite(xMin) || !Number.isFinite(xMax) || xMin >= xMax) {
          issues.push({ level: "warning", message: `函数图像模块「${section.title}」的横轴范围无效，请检查最小值和最大值。` });
        }
        if (!Number.isFinite(yMin) || !Number.isFinite(yMax) || yMin >= yMax) {
          issues.push({ level: "warning", message: `函数图像模块「${section.title}」的纵轴范围无效，请检查最小值和最大值。` });
        }
      }
      if (section.type === "topology") {
        const nodes = Array.isArray(section.data.nodes) ? section.data.nodes : [];
        if (!nodes.length) {
          issues.push({ level: "warning", message: `拓扑模块「${section.title}」尚未添加任何节点。` });
        }
      }
      if (section.type === "text") {
        const content = String(section.data.content ?? "");
        const inlineFormulaIssues = parseInlineFormulaTokens(content).issues;
        inlineFormulaIssues.forEach((issue) => {
          issues.push({
            level: "error",
            message: `文字模块「${section.title}」中的公式占位符有误：${issue.message}`,
          });
        });
      }
    });
  });

  const referenceSection = getReferenceSection(normalized);
  if (
    referenceSection &&
    !String(referenceSection.data.bib_source ?? "").trim() &&
    !(Array.isArray(referenceSection.data.entries) && referenceSection.data.entries.length)
  ) {
    issues.push({ level: "warning", message: `引用模块「${referenceSection.title}」尚未设置 Bib 数据源。` });
  }

  return issues;
}

export function createSection(type: SectionType, title: string, data: Record<string, unknown>): ProjectSection {
  return {
    id: `${type}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    title,
    level: 1,
    caption: "",
    label: "",
    style: "",
    notes: "",
    visible: true,
    data,
  };
}

export function createModule(type: BodyModuleType, title: string, data: Record<string, unknown>): BodyModule {
  return createSection(type, title, data) as BodyModule;
}

export function createChapter(title: string, modules: BodyModule[] = []): BodyChapter {
  return {
    id: `chapter-${Math.random().toString(36).slice(2, 8)}`,
    title,
    notes: "",
    visible: true,
    modules,
  };
}

export function getReferenceSection(project: ProjectDocument): ProjectSection | undefined {
  return project.sections.find((section) => section.type === "references");
}

export function flattenBodyModules(body: BodyChapter[]): BodyModule[] {
  return body.flatMap((chapter) => chapter.modules);
}

export function buildLegacySections(body: BodyChapter[], referenceSection?: ProjectSection): ProjectSection[] {
  const sections: ProjectSection[] = flattenBodyModules(body).map((module) => ({ ...module }));
  if (referenceSection) {
    sections.push({ ...referenceSection });
  }
  return sections;
}

function bodyFromLegacySections(sections: ProjectSection[]): BodyChapter[] {
  return sections
    .filter((section) => section.type !== "references")
    .map((section) =>
      createChapter(section.title || "未命名章节", [
        {
          ...(section as BodyModule),
          title: section.title || "正文模块",
        },
      ]),
    );
}

export function normalizeProjectDocument(project: ProjectDocument): ProjectDocument {
  const referenceSection = getReferenceSection(project);
  const body =
    project.body && project.body.length
      ? project.body.map((chapter) => ({
          ...chapter,
          modules: chapter.modules.map((module) => ({ ...module })),
        }))
      : bodyFromLegacySections(project.sections);

  return {
    ...project,
    projectName: project.projectName?.trim() || buildProjectName(project.document.template),
    createdAt: project.createdAt || new Date().toISOString(),
    savedAt: project.savedAt ?? null,
    isSaved: Boolean(project.isSaved),
    body,
    sections: buildLegacySections(body, referenceSection),
  };
}
