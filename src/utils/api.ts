import type { ProjectDocument, SavedProjectSummary, TemplateId } from "@/types/project";
import { buildApiUrl, buildWorkspaceUrl } from "@/utils/runtime";

type UploadResponse = {
  filePath: string;
  fileName: string;
  originalName: string;
  size: number;
};

export type UploadPurpose = "data" | "image";

export type DataPreviewResponse = {
  columns: string[];
  rows: Array<Record<string, unknown>>;
  sheetNames: string[];
  selectedSheet: string | null;
  fileType: string;
};

export type GeneratedChartResponse = {
  filePath: string;
  fileName: string;
  imageUrl: string;
  rowCount: number;
};

export type FunctionPlotPreviewResponse = GeneratedChartResponse;

export type ExportResult = {
  format: "pdf" | "tex";
  filePath: string;
  downloadUrl: string;
  log: string;
};

async function parseJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let detail = "请求失败。";
    try {
      const payload = (await response.json()) as { detail?: string };
      if (payload.detail) {
        detail = payload.detail;
      }
    } catch {
      // ignore parse errors and keep fallback message
    }
    throw new Error(detail);
  }
  return (await response.json()) as T;
}

export async function uploadProjectFile(projectId: string, file: File, purpose: UploadPurpose = "data"): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch(buildApiUrl(`/api/projects/${projectId}/upload?purpose=${purpose}`), {
    method: "POST",
    body: formData,
  });
  return parseJson<UploadResponse>(response);
}

export async function createProjectDocument(template: TemplateId): Promise<ProjectDocument> {
  const response = await fetch(buildApiUrl("/api/projects"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ template }),
  });
  return parseJson<ProjectDocument>(response);
}

export async function getProjectDocument(projectId: string): Promise<ProjectDocument> {
  const response = await fetch(buildApiUrl(`/api/projects/${projectId}`));
  return parseJson<ProjectDocument>(response);
}

export async function getSavedProjects(): Promise<SavedProjectSummary[]> {
  const response = await fetch(buildApiUrl("/api/projects"));
  return parseJson<SavedProjectSummary[]>(response);
}

export async function deleteProjectDocument(projectId: string): Promise<void> {
  const response = await fetch(buildApiUrl(`/api/projects/${projectId}`), {
    method: "DELETE",
  });
  await parseJson<{ status: string }>(response);
}

export async function saveProjectDocument(
  projectId: string,
  document: ProjectDocument,
  options?: { explicitSave?: boolean },
): Promise<ProjectDocument> {
  const explicitSave = options?.explicitSave ?? false;
  const response = await fetch(buildApiUrl(`/api/projects/${projectId}?explicitSave=${explicitSave ? "true" : "false"}`), {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ document }),
  });
  return parseJson<ProjectDocument>(response);
}

export async function previewProjectData(
  projectId: string,
  filePath: string,
  sheetName?: string,
  limit = 5,
): Promise<DataPreviewResponse> {
  const response = await fetch(buildApiUrl(`/api/projects/${projectId}/data/preview`), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      file_path: filePath,
      sheet_name: sheetName || undefined,
      limit,
    }),
  });
  return parseJson<DataPreviewResponse>(response);
}

export async function generateProjectChart(
  projectId: string,
  payload: {
    filePath: string;
    sheetName?: string;
    chartType: "bar" | "line" | "pie" | "scatter";
    xField: string;
    yFields: string[];
    title?: string;
  },
): Promise<GeneratedChartResponse> {
  const response = await fetch(buildApiUrl(`/api/projects/${projectId}/charts`), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      file_path: payload.filePath,
      sheet_name: payload.sheetName || undefined,
      chart_type: payload.chartType,
      x_field: payload.xField,
      y_fields: payload.yFields,
      title: payload.title || "",
    }),
  });
  const result = await parseJson<GeneratedChartResponse>(response);
  return {
    ...result,
    imageUrl: buildWorkspaceUrl(result.imageUrl),
  };
}

export async function previewFunctionPlot(
  projectId: string,
  payload: {
    sectionId: string;
    curvesText: string;
    xMin: number;
    xMax: number;
    yMin: number;
    yMax: number;
    samples: number;
    showGrid: boolean;
    title?: string;
  },
): Promise<FunctionPlotPreviewResponse> {
  const response = await fetch(buildApiUrl(`/api/projects/${projectId}/function-plots/preview`), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      section_id: payload.sectionId,
      curves_text: payload.curvesText,
      x_min: payload.xMin,
      x_max: payload.xMax,
      y_min: payload.yMin,
      y_max: payload.yMax,
      samples: payload.samples,
      show_grid: payload.showGrid,
      title: payload.title || "",
    }),
  });
  const result = await parseJson<FunctionPlotPreviewResponse>(response);
  return {
    ...result,
    imageUrl: buildWorkspaceUrl(result.imageUrl),
  };
}

export async function exportProjectDocument(
  projectId: string,
  format: "pdf" | "tex",
): Promise<ExportResult> {
  const response = await fetch(buildApiUrl(`/api/projects/${projectId}/export`), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ format }),
  });
  const result = await parseJson<ExportResult>(response);
  return {
    ...result,
    downloadUrl: buildWorkspaceUrl(result.downloadUrl),
  };
}
