from __future__ import annotations

import os
from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from api.models import (
    ChartGenerationRequest,
    CreateProjectRequest,
    DataPreviewRequest,
    ExportRequest,
    ExportResult,
    FunctionPlotPreviewRequest,
    GeneratedChartInfo,
    ProjectDocument,
    SavedProjectSummary,
    UpdateProjectRequest,
    UploadedFileInfo,
    now_iso,
)
from api.exporter import ReportExporter
from api.function_plotting import FunctionPlotRenderer
from api.repository import ProjectRepository
from api.service import ProjectService


from pathlib import Path


default_workspace_root = Path(__file__).resolve().parent.parent / "workspace" / "projects"
workspace_root = Path(os.getenv("TEXPROJECT_WORKSPACE_ROOT", str(default_workspace_root))).resolve()
repository = ProjectRepository(workspace_root)
service = ProjectService()
exporter = ReportExporter(repository)
function_plot_renderer = FunctionPlotRenderer()


def _project_save_fingerprint(project: ProjectDocument) -> dict[str, object]:
    payload = project.model_dump(mode="json", by_alias=False)
    payload.pop("updated_at", None)
    payload.pop("saved_at", None)
    payload.pop("is_saved", None)
    return payload


def _blocking_issue_messages(project: ProjectDocument) -> list[str]:
    return [issue.message for issue in service.validate(project) if issue.level == "error"]

app = FastAPI(title="TexProject Web API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.mount("/workspace", StaticFiles(directory=workspace_root.parent), name="workspace")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/projects")
def create_project(payload: CreateProjectRequest) -> ProjectDocument:
    project = service.create_project(payload.template)
    return repository.save(project)


@app.get("/api/projects")
def list_projects() -> list[SavedProjectSummary]:
    return repository.list_saved_projects()


@app.get("/api/projects/{project_id}")
def get_project(project_id: str) -> ProjectDocument:
    try:
        return repository.load(project_id)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail="项目不存在。") from exc


@app.put("/api/projects/{project_id}")
def update_project(
    project_id: str,
    payload: UpdateProjectRequest,
    explicit_save: bool = Query(default=False, alias="explicitSave"),
) -> ProjectDocument:
    if payload.document.project_id != project_id:
        raise HTTPException(status_code=400, detail="路径中的项目 ID 与请求体不一致。")
    project_name = payload.document.project_name.strip()
    if not project_name:
        raise HTTPException(status_code=400, detail="项目名称不能为空。")
    if explicit_save and repository.is_project_name_taken(project_name, exclude_project_id=project_id):
        raise HTTPException(status_code=400, detail="项目名称不能重名，请更换后再保存。")

    existing_project: ProjectDocument | None = None
    try:
        existing_project = repository.load(project_id)
    except FileNotFoundError:
        existing_project = None

    if (
        explicit_save
        and existing_project is not None
        and existing_project.is_saved
        and _project_save_fingerprint(existing_project)
        == _project_save_fingerprint(payload.document.model_copy(update={"project_name": project_name}))
    ):
        return existing_project

    now = now_iso()
    updated_document = payload.document.model_copy(
        update={
            "project_name": project_name,
            "updated_at": now,
            "saved_at": now if explicit_save else payload.document.saved_at,
            "is_saved": True if explicit_save else payload.document.is_saved,
        }
    )
    blocking_messages = _blocking_issue_messages(updated_document)
    if blocking_messages:
        raise HTTPException(status_code=400, detail="\n".join(blocking_messages))
    return repository.save(updated_document)


@app.delete("/api/projects/{project_id}")
def delete_project(project_id: str) -> dict[str, str]:
    try:
        repository.delete_project(project_id)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail="项目不存在。") from exc
    return {"projectId": project_id, "status": "deleted"}


@app.post("/api/projects/{project_id}/upload")
async def upload_file(project_id: str, purpose: str = "data", file: UploadFile = File(...)) -> UploadedFileInfo:
    if not file.filename:
        raise HTTPException(status_code=400, detail="未提供文件名。")

    allowed_suffixes = {
        "data": {".csv", ".xlsx"},
        "image": {".png", ".jpg", ".jpeg"},
    }
    if purpose not in allowed_suffixes:
        raise HTTPException(status_code=400, detail="不支持的上传用途。")

    suffix = Path(file.filename).suffix.lower()
    if suffix not in allowed_suffixes[purpose]:
        if purpose == "image":
            raise HTTPException(status_code=400, detail="当前仅支持上传 png、jpg 或 jpeg 图片。")
        raise HTTPException(status_code=400, detail="当前仅支持上传 csv 或 xlsx 文件。")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="上传文件为空。")
    return repository.save_upload(project_id=project_id, original_name=file.filename, content=content)


@app.post("/api/projects/{project_id}/validate")
def validate_project(project_id: str) -> dict[str, object]:
    try:
        project = repository.load(project_id)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail="项目不存在。") from exc
    return {"projectId": project_id, "issues": [issue.model_dump() for issue in service.validate(project)]}


@app.post("/api/projects/{project_id}/data/preview")
def preview_data(project_id: str, payload: DataPreviewRequest) -> dict[str, object]:
    file_path = repository.resolve_project_file(project_id=project_id, file_path=payload.file_path)
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="数据文件不存在。")
    return service.preview_data(file_path=file_path, sheet_name=payload.sheet_name, limit=payload.limit)


@app.post("/api/projects/{project_id}/charts")
def generate_chart(project_id: str, payload: ChartGenerationRequest) -> GeneratedChartInfo:
    file_path = repository.resolve_project_file(project_id=project_id, file_path=payload.file_path)
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="数据文件不存在。")
    try:
        chart_bytes, row_count = service.generate_chart_bytes(
            file_path=file_path,
            sheet_name=payload.sheet_name,
            chart_type=payload.chart_type,
            x_field=payload.x_field,
            y_fields=payload.y_fields,
            title=payload.title,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    chart_name = f"chart_{payload.chart_type}_{payload.x_field}.png"
    info = repository.save_chart(project_id=project_id, file_name=chart_name, content=chart_bytes)
    return info.model_copy(update={"row_count": row_count})


@app.post("/api/projects/{project_id}/function-plots/preview")
def preview_function_plot(project_id: str, payload: FunctionPlotPreviewRequest) -> GeneratedChartInfo:
    try:
        image_bytes = function_plot_renderer.render(
            curves_text=payload.curves_text,
            x_min=payload.x_min,
            x_max=payload.x_max,
            y_min=payload.y_min,
            y_max=payload.y_max,
            samples=payload.samples,
            show_grid=payload.show_grid,
            title=payload.title,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    chart_name = f"function_plot_preview_{payload.section_id}.png"
    info = repository.save_chart(project_id=project_id, file_name=chart_name, content=image_bytes, replace_existing=True)
    row_count = len(function_plot_renderer.parse_curves(payload.curves_text))
    return info.model_copy(update={"row_count": row_count})


@app.post("/api/projects/{project_id}/export")
def export_project(project_id: str, payload: ExportRequest) -> ExportResult:
    try:
        project = repository.load(project_id)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail="项目不存在。") from exc

    blocking_messages = _blocking_issue_messages(project)
    if blocking_messages:
        raise HTTPException(status_code=400, detail="\n".join(blocking_messages))

    if payload.format == "tex":
        tex_path = exporter.render_tex(project)
        relative = repository.to_workspace_relative(tex_path)
        return ExportResult(format="tex", filePath=relative, downloadUrl=f"/workspace/{relative}", log="")

    try:
        pdf_path, log = exporter.compile_pdf(project)
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    relative = repository.to_workspace_relative(pdf_path)
    return ExportResult(format="pdf", filePath=relative, downloadUrl=f"/workspace/{relative}", log=log)
