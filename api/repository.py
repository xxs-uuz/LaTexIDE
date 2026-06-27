from __future__ import annotations

import json
import re
import shutil
from pathlib import Path
from uuid import uuid4

from api.models import GeneratedChartInfo, ProjectDocument, ProjectManifest, SavedProjectSummary, UploadedFileInfo

PROJECT_STORAGE_VERSION = 2


class ProjectRepository:
    def __init__(self, root: Path) -> None:
        self.root = root
        self.root.mkdir(parents=True, exist_ok=True)

    def get_project_path(self, project_id: str) -> Path:
        return self.root / project_id / "project.json"

    def get_manifest_path(self, project_id: str) -> Path:
        return self.root / project_id / "manifest.json"

    def get_project_dir(self, project_id: str) -> Path:
        return self.root / project_id

    def get_uploads_dir(self, project_id: str) -> Path:
        return self.get_project_dir(project_id) / "uploads"

    def get_charts_dir(self, project_id: str) -> Path:
        return self.get_project_dir(project_id) / "charts"

    def get_tex_dir(self, project_id: str) -> Path:
        return self.get_project_dir(project_id) / "tex"

    def get_output_dir(self, project_id: str) -> Path:
        return self.get_project_dir(project_id) / "output"

    def get_history_dir(self, project_id: str) -> Path:
        return self.get_project_dir(project_id) / "history"

    def get_snapshots_dir(self, project_id: str) -> Path:
        return self.get_history_dir(project_id) / "snapshots"

    def get_trash_root(self) -> Path:
        return self.root.parent / ".trash"

    def save(self, project: ProjectDocument) -> ProjectDocument:
        path = self.get_project_path(project.project_id)
        project_dir = path.parent
        project_dir.mkdir(parents=True, exist_ok=True)
        self._write_json_atomic(path, project.model_dump(by_alias=True))
        self._write_json_atomic(self.get_manifest_path(project.project_id), self._build_manifest(project).model_dump(by_alias=True))
        self._write_snapshot_if_needed(project)
        return project

    def load(self, project_id: str) -> ProjectDocument:
        path = self.get_project_path(project_id)
        return ProjectDocument.model_validate_json(path.read_text(encoding="utf-8"))

    def delete_project(self, project_id: str) -> None:
        project_dir = self.get_project_dir(project_id)
        if not project_dir.exists():
            raise FileNotFoundError(project_id)
        trash_root = self.get_trash_root()
        trash_root.mkdir(parents=True, exist_ok=True)
        target = trash_root / project_dir.name
        if target.exists():
            target = trash_root / f"{project_dir.name}-{uuid4().hex[:8]}"
        shutil.move(str(project_dir), str(target))

    def list_saved_projects(self) -> list[SavedProjectSummary]:
        summaries: list[SavedProjectSummary] = []
        for project_dir in self.root.iterdir():
            if not project_dir.is_dir():
                continue
            summary = self._load_saved_project_summary(project_dir)
            if summary:
                summaries.append(summary)
        return sorted(summaries, key=lambda item: item.saved_at, reverse=True)

    def is_project_name_taken(self, project_name: str, exclude_project_id: str | None = None) -> bool:
        normalized = project_name.strip()
        if not normalized:
            return False
        for summary in self.list_saved_projects():
            if exclude_project_id and summary.project_id == exclude_project_id:
                continue
            if summary.project_name.strip() == normalized:
                return True
        return False

    def save_upload(self, project_id: str, original_name: str, content: bytes) -> UploadedFileInfo:
        uploads_dir = self.get_uploads_dir(project_id)
        uploads_dir.mkdir(parents=True, exist_ok=True)

        safe_name = re.sub(r"[^0-9A-Za-z._\-\u4e00-\u9fff]+", "_", original_name).strip("._")
        safe_name = safe_name or "upload.bin"
        target = uploads_dir / safe_name

        if target.exists():
            stem = target.stem
            suffix = target.suffix
            counter = 1
            while True:
                candidate = uploads_dir / f"{stem}_{counter}{suffix}"
                if not candidate.exists():
                    target = candidate
                    break
                counter += 1

        target.write_bytes(content)
        relative_path = target.relative_to(self.root.parent).as_posix()
        return UploadedFileInfo(
            filePath=relative_path,
            fileName=target.name,
            originalName=original_name,
            size=len(content),
        )

    def save_chart(self, project_id: str, file_name: str, content: bytes, replace_existing: bool = False) -> GeneratedChartInfo:
        charts_dir = self.get_charts_dir(project_id)
        charts_dir.mkdir(parents=True, exist_ok=True)
        safe_name = re.sub(r"[^0-9A-Za-z._\-\u4e00-\u9fff]+", "_", file_name).strip("._") or "chart.png"
        target = charts_dir / safe_name
        if target.exists() and not replace_existing:
            stem = target.stem
            suffix = target.suffix
            counter = 1
            while True:
                candidate = charts_dir / f"{stem}_{counter}{suffix}"
                if not candidate.exists():
                    target = candidate
                    break
                counter += 1
        target.write_bytes(content)
        relative_path = target.relative_to(self.root.parent).as_posix()
        return GeneratedChartInfo(
            filePath=relative_path,
            fileName=target.name,
            imageUrl=f"/workspace/{relative_path}",
            rowCount=0,
        )

    def resolve_project_file(self, project_id: str, file_path: str) -> Path:
        candidate = Path(file_path)
        if candidate.is_absolute():
            return candidate
        project_root = self.get_project_dir(project_id)
        if candidate.parts and candidate.parts[0] == "uploads":
            return project_root / candidate
        return self.root.parent / candidate

    def to_workspace_relative(self, path: Path) -> str:
        return path.relative_to(self.root.parent).as_posix()

    def _write_snapshot_if_needed(self, project: ProjectDocument) -> None:
        if not project.is_saved or not project.saved_at or project.saved_at != project.updated_at:
            return
        snapshots_dir = self.get_snapshots_dir(project.project_id)
        snapshots_dir.mkdir(parents=True, exist_ok=True)
        snapshot_name = self._normalize_snapshot_name(project.saved_at)
        snapshot_path = snapshots_dir / f"{snapshot_name}.json"
        if snapshot_path.exists():
            return
        self._write_json_atomic(snapshot_path, project.model_dump(by_alias=True))

    def _load_saved_project_summary(self, project_dir: Path) -> SavedProjectSummary | None:
        manifest_path = project_dir / "manifest.json"
        if manifest_path.exists():
            try:
                manifest = ProjectManifest.model_validate_json(manifest_path.read_text(encoding="utf-8"))
            except Exception:
                manifest = None
            else:
                if manifest.is_saved and manifest.saved_at:
                    return SavedProjectSummary(
                        projectId=manifest.project_id,
                        projectName=manifest.project_name,
                        template=manifest.template,
                        reportTitle=manifest.report_title,
                        updatedAt=manifest.updated_at,
                        savedAt=manifest.saved_at,
                    )

        project_path = project_dir / "project.json"
        if not project_path.exists():
            return None
        try:
            project = ProjectDocument.model_validate_json(project_path.read_text(encoding="utf-8"))
        except Exception:
            return None
        if not project.is_saved or not project.saved_at:
            return None
        return SavedProjectSummary(
            projectId=project.project_id,
            projectName=project.project_name,
            template=project.document.template,
            reportTitle=project.document.title,
            updatedAt=project.updated_at,
            savedAt=project.saved_at,
        )

    @staticmethod
    def _normalize_snapshot_name(value: str) -> str:
        return re.sub(r"[^0-9A-Za-z._\-]+", "_", value).strip("._") or uuid4().hex

    @staticmethod
    def _write_json_atomic(path: Path, payload: dict[str, object]) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        temp_path = path.with_name(f"{path.name}.{uuid4().hex}.tmp")
        temp_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        temp_path.replace(path)

    @staticmethod
    def _build_manifest(project: ProjectDocument) -> ProjectManifest:
        return ProjectManifest(
            storageVersion=PROJECT_STORAGE_VERSION,
            projectId=project.project_id,
            projectName=project.project_name,
            template=project.document.template,
            reportTitle=project.document.title,
            createdAt=project.created_at,
            updatedAt=project.updated_at,
            savedAt=project.saved_at,
            isSaved=project.is_saved,
        )
