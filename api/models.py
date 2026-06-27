from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal

from pydantic import BaseModel, Field


TemplateId = Literal["research_general_v1", "technical_solution_v1"]
Category = Literal["research", "technical"]
SectionType = Literal["text", "table", "chart", "figure", "topology", "formula", "function_plot", "code", "references", "appendix"]


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


class DocumentMeta(BaseModel):
    title: str
    template: TemplateId
    category: Category
    subtitle: str = ""
    cover_logo_path: str = ""
    author: str = ""
    organization: str = ""
    department: str = ""
    date: str = ""
    confidentiality: str = ""
    keywords: list[str] = Field(default_factory=list)
    abstract: str = ""
    include_toc: bool = True


class Section(BaseModel):
    id: str
    type: SectionType
    title: str
    level: int = 1
    caption: str = ""
    label: str = ""
    style: str = ""
    notes: str = ""
    visible: bool = True
    data: dict[str, Any] = Field(default_factory=dict)


class BodyChapter(BaseModel):
    id: str
    title: str
    notes: str = ""
    visible: bool = True
    modules: list[Section] = Field(default_factory=list)


class ProjectDocument(BaseModel):
    project_id: str = Field(alias="projectId")
    project_name: str = Field(default="", alias="projectName")
    created_at: str = Field(default_factory=now_iso, alias="createdAt")
    updated_at: str = Field(alias="updatedAt")
    saved_at: str | None = Field(default=None, alias="savedAt")
    is_saved: bool = Field(default=False, alias="isSaved")
    document: DocumentMeta
    body: list[BodyChapter] = Field(default_factory=list)
    sections: list[Section] = Field(default_factory=list)

    model_config = {"populate_by_name": True}


class CreateProjectRequest(BaseModel):
    template: TemplateId


class UpdateProjectRequest(BaseModel):
    document: ProjectDocument


class SavedProjectSummary(BaseModel):
    project_id: str = Field(alias="projectId")
    project_name: str = Field(alias="projectName")
    template: TemplateId
    report_title: str = Field(alias="reportTitle")
    updated_at: str = Field(alias="updatedAt")
    saved_at: str = Field(alias="savedAt")

    model_config = {"populate_by_name": True}


class ProjectManifest(BaseModel):
    storage_version: int = Field(alias="storageVersion")
    project_id: str = Field(alias="projectId")
    project_name: str = Field(alias="projectName")
    template: TemplateId
    report_title: str = Field(alias="reportTitle")
    created_at: str = Field(alias="createdAt")
    updated_at: str = Field(alias="updatedAt")
    saved_at: str | None = Field(default=None, alias="savedAt")
    is_saved: bool = Field(default=False, alias="isSaved")

    model_config = {"populate_by_name": True}


class DataPreviewRequest(BaseModel):
    file_path: str
    sheet_name: str | None = None
    limit: int = 5


class UploadedFileInfo(BaseModel):
    file_path: str = Field(alias="filePath")
    file_name: str = Field(alias="fileName")
    original_name: str = Field(alias="originalName")
    size: int

    model_config = {"populate_by_name": True}


class ChartGenerationRequest(BaseModel):
    file_path: str
    sheet_name: str | None = None
    chart_type: Literal["bar", "line", "pie", "scatter"]
    x_field: str
    y_fields: list[str] = Field(default_factory=list)
    title: str = ""


class GeneratedChartInfo(BaseModel):
    file_path: str = Field(alias="filePath")
    file_name: str = Field(alias="fileName")
    image_url: str = Field(alias="imageUrl")
    row_count: int = Field(alias="rowCount")

    model_config = {"populate_by_name": True}


class FunctionPlotPreviewRequest(BaseModel):
    section_id: str
    curves_text: str
    x_min: float
    x_max: float
    y_min: float
    y_max: float
    samples: int = 400
    show_grid: bool = True
    title: str = ""


class ExportRequest(BaseModel):
    format: Literal["pdf", "tex"] = "pdf"


class ExportResult(BaseModel):
    format: Literal["pdf", "tex"]
    file_path: str = Field(alias="filePath")
    download_url: str = Field(alias="downloadUrl")
    log: str = ""

    model_config = {"populate_by_name": True}


class ValidationIssue(BaseModel):
    level: Literal["error", "warning"]
    message: str
