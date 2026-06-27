from __future__ import annotations

import csv
from datetime import datetime
from pathlib import Path
from typing import Any

from openpyxl import load_workbook

from api.charting import ChartRenderer
from api.inline_formula import parse_inline_formula_tokens
from api.models import BodyChapter, DocumentMeta, ProjectDocument, Section, ValidationIssue, now_iso


class ProjectService:
    def __init__(self) -> None:
        self.chart_renderer = ChartRenderer()

    def create_project(self, template: str) -> ProjectDocument:
        timestamp = now_iso()
        if template == "research_general_v1":
            document = DocumentMeta(
                title="未命名研究报告",
                template="research_general_v1",
                category="research",
                subtitle="研究/调研文档草稿",
                confidentiality="内部",
                keywords=["调研", "分析"],
            )
            body = [
                self._chapter("研究背景", [self._section("text", "背景说明", {"content": ""})]),
                self._chapter(
                    "数据与结果",
                    [self._section("chart", "统计图表", {"source": "", "chart_type": "bar", "x": "category", "y": ["count"]})],
                ),
            ]
            reference_section = self._section("references", "参考文献", {"bib_source": ""})
        else:
            document = DocumentMeta(
                title="未命名技术方案",
                template="technical_solution_v1",
                category="technical",
                subtitle="技术方案文档草稿",
                confidentiality="内部",
                keywords=["方案", "架构"],
            )
            body = [
                self._chapter("项目背景", [self._section("text", "方案背景", {"content": ""})]),
                self._chapter(
                    "目标拓扑",
                    [
                        self._section(
                            "topology",
                            "拓扑结构",
                            {"nodes": [{"id": "core", "label": "核心系统", "kind": "service", "x": 290, "y": 170}], "edges": []},
                        )
                    ],
                ),
            ]
            reference_section = self._section("references", "参考资料", {"bib_source": ""})

        return ProjectDocument(
            projectId=f"proj-{template}-{datetime.utcnow().strftime('%Y%m%d%H%M%S%f')}",
            projectName=self._build_project_name(template),
            createdAt=timestamp,
            updatedAt=timestamp,
            savedAt=None,
            isSaved=False,
            document=document,
            body=body,
            sections=self._build_legacy_sections(body, reference_section),
        )

    def validate(self, project: ProjectDocument) -> list[ValidationIssue]:
        issues: list[ValidationIssue] = []
        if not project.document.title.strip():
            issues.append(ValidationIssue(level="error", message="封面标题不能为空。"))
        if not project.document.abstract.strip():
            issues.append(ValidationIssue(level="warning", message="摘要尚未填写。"))
        body = project.body if project.body else self._body_from_sections(project.sections)
        for chapter in body:
            if not chapter.title.strip():
                issues.append(ValidationIssue(level="error", message="存在未命名的正文章节。"))
            for section in chapter.modules:
                if not section.title.strip():
                    issues.append(ValidationIssue(level="error", message=f"章节中存在未命名的 {section.type} 模块。"))
                if section.type == "text":
                    content = str(section.data.get("content", ""))
                    _, inline_formula_issues = parse_inline_formula_tokens(content)
                    for issue in inline_formula_issues:
                        issues.append(ValidationIssue(level="error", message=f"文字模块「{section.title}」中的公式占位符有误：{issue}"))
                if section.type == "function_plot":
                    curves_text = str(section.data.get("curves_text", "")).strip()
                    if not curves_text:
                        issues.append(ValidationIssue(level="warning", message=f"函数图像模块「{section.title}」尚未填写曲线表达式。"))
                    x_min = _to_number(section.data.get("x_min"))
                    x_max = _to_number(section.data.get("x_max"))
                    y_min = _to_number(section.data.get("y_min"))
                    y_max = _to_number(section.data.get("y_max"))
                    if x_min is None or x_max is None or x_min >= x_max:
                        issues.append(ValidationIssue(level="warning", message=f"函数图像模块「{section.title}」的横轴范围无效，请检查最小值和最大值。"))
                    if y_min is None or y_max is None or y_min >= y_max:
                        issues.append(ValidationIssue(level="warning", message=f"函数图像模块「{section.title}」的纵轴范围无效，请检查最小值和最大值。"))
                if section.type == "topology":
                    nodes = section.data.get("nodes")
                    if not isinstance(nodes, list) or not nodes:
                        issues.append(ValidationIssue(level="warning", message=f"拓扑模块「{section.title}」尚未添加任何节点。"))
        return issues

    def preview_data(self, file_path: Path, sheet_name: str | None, limit: int) -> dict[str, Any]:
        rows, headers, workbook_sheet_names, selected_sheet = self._read_rows(file_path=file_path, sheet_name=sheet_name)
        preview_rows = rows[:limit]
        return {
            "columns": headers,
            "rows": preview_rows,
            "sheetNames": workbook_sheet_names,
            "selectedSheet": selected_sheet,
            "fileType": file_path.suffix.lower().lstrip("."),
        }

    def generate_chart_bytes(
        self,
        file_path: Path,
        sheet_name: str | None,
        chart_type: str,
        x_field: str,
        y_fields: list[str],
        title: str,
    ) -> tuple[bytes, int]:
        rows, _, _, _ = self._read_rows(file_path=file_path, sheet_name=sheet_name)
        if not rows:
            raise ValueError("没有可用于绘图的数据。")
        chart_bytes = self.chart_renderer.render(
            rows=rows,
            chart_type=chart_type,
            x_field=x_field,
            y_fields=y_fields,
            title=title,
        )
        return chart_bytes, len(rows)

    def _read_rows(
        self,
        file_path: Path,
        sheet_name: str | None,
    ) -> tuple[list[dict[str, Any]], list[str], list[str], str | None]:
        if file_path.suffix.lower() == ".csv":
            with file_path.open("r", encoding="utf-8-sig", newline="") as handle:
                reader = csv.DictReader(handle)
                rows = list(reader)
            return rows, reader.fieldnames or [], [], None

        workbook = load_workbook(filename=file_path, read_only=True, data_only=True)
        worksheet = workbook[sheet_name] if sheet_name else workbook[workbook.sheetnames[0]]
        values = list(worksheet.iter_rows(values_only=True))
        if not values:
            return [], [], workbook.sheetnames, worksheet.title
        headers = [str(value) if value is not None else "" for value in values[0]]
        rows = [{headers[index]: row[index] for index in range(len(headers))} for row in values[1:]]
        return rows, headers, workbook.sheetnames, worksheet.title

    @staticmethod
    def _section(section_type: str, title: str, data: dict[str, Any]) -> Section:
        return Section(
            id=f"{section_type}-{abs(hash((section_type, title))) % 100000}",
            type=section_type,
            title=title,
            data=data,
        )

    @staticmethod
    def _chapter(title: str, modules: list[Section]) -> BodyChapter:
        return BodyChapter(
            id=f"chapter-{abs(hash((title, len(modules)))) % 100000}",
            title=title,
            modules=modules,
        )

    @staticmethod
    def _build_legacy_sections(body: list[BodyChapter], reference_section: Section | None) -> list[Section]:
        sections = [module.model_copy(deep=True) for chapter in body for module in chapter.modules]
        if reference_section is not None:
            sections.append(reference_section.model_copy(deep=True))
        return sections

    @staticmethod
    def _body_from_sections(sections: list[Section]) -> list[BodyChapter]:
        chapters: list[BodyChapter] = []
        for section in sections:
            if section.type == "references":
                continue
            chapters.append(
                BodyChapter(
                    id=f"chapter-{section.id}",
                    title=section.title,
                    modules=[section.model_copy(deep=True)],
                )
            )
        return chapters

    @staticmethod
    def _build_project_name(template: str) -> str:
        prefix = "研究项目" if template == "research_general_v1" else "技术方案项目"
        stamp = datetime.utcnow().strftime("%Y%m%d-%H%M%S")
        return f"{prefix}-{stamp}"


def _to_number(value: Any) -> float | None:
    try:
        return float(value)
    except (TypeError, ValueError):
        return None
