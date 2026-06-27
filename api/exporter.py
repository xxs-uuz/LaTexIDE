from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Any

from jinja2 import Environment, FileSystemLoader

from api.function_plotting import FunctionPlotRenderer
from api.inline_formula import parse_inline_formula_tokens
from api.models import BodyChapter, ProjectDocument, Section
from api.repository import ProjectRepository


def latex_escape(value: Any) -> str:
    text = str(value or "")
    replacements = {
        "\\": r"\textbackslash{}",
        "&": r"\&",
        "%": r"\%",
        "$": r"\$",
        "#": r"\#",
        "_": r"\_",
        "{": r"\{",
        "}": r"\}",
        "~": r"\textasciitilde{}",
        "^": r"\textasciicircum{}",
    }
    for source, target in replacements.items():
        text = text.replace(source, target)
    return text


class ReportExporter:
    def __init__(self, repository: ProjectRepository) -> None:
        self.repository = repository
        templates_dir = Path(__file__).resolve().parent / "templates"
        self.environment = Environment(loader=FileSystemLoader(templates_dir), autoescape=False, trim_blocks=True, lstrip_blocks=True)
        self.environment.filters["latex_escape"] = latex_escape
        self.function_plot_renderer = FunctionPlotRenderer()
        self._inline_formula_cache: dict[str, bool] = {}

    @staticmethod
    def _xelatex_executable() -> str:
        return os.getenv("TEXPROJECT_XELATEX_EXECUTABLE", "xelatex")

    def render_tex(self, project: ProjectDocument) -> Path:
        tex_dir = self.repository.get_tex_dir(project.project_id)
        tex_dir.mkdir(parents=True, exist_ok=True)
        tex_path = tex_dir / "report.tex"
        template = self.environment.get_template("report.tex.j2")
        context = self._build_context(project)
        tex_path.write_text(template.render(**context), encoding="utf-8")
        return tex_path

    def compile_pdf(self, project: ProjectDocument) -> tuple[Path, str]:
        tex_path = self.render_tex(project)
        output_dir = self.repository.get_output_dir(project.project_id)
        output_dir.mkdir(parents=True, exist_ok=True)
        command = [
            self._xelatex_executable(),
            "-interaction=nonstopmode",
            "-halt-on-error",
            f"-output-directory={output_dir}",
            str(tex_path),
        ]
        logs: list[str] = []
        try:
            for _ in range(2):
                result = subprocess.run(command, capture_output=True, text=True, encoding="utf-8", errors="replace", check=False)
                logs.append(result.stdout)
                logs.append(result.stderr)
                if result.returncode != 0:
                    raise RuntimeError("\n".join(logs))
        except FileNotFoundError as exc:
            raise RuntimeError(
                "未找到可用的 XeLaTeX。请先安装 TeX Live 或 MiKTeX，并确保 `xelatex` 可执行，"
                "或通过 `TEXPROJECT_XELATEX_EXECUTABLE` 指定具体路径。"
            ) from exc
        pdf_path = output_dir / "report.pdf"
        if not pdf_path.exists():
            generated = output_dir / f"{tex_path.stem}.pdf"
            if generated.exists():
                shutil.copyfile(generated, pdf_path)
        return pdf_path, "\n".join(logs).strip()

    def _build_context(self, project: ProjectDocument) -> dict[str, Any]:
        body_chapters = self._normalize_body(project)
        reference_section = next((section for section in project.sections if section.type == "references"), None)

        rendered_chapters = []
        for chapter in body_chapters:
            rendered_chapters.append(
                {
                    "title": chapter.title,
                    "notes": chapter.notes,
                    "modules": [self._render_section(project, section) for section in chapter.modules],
                }
            )

        rendered_reference_section = None
        if reference_section:
            reference_data = reference_section.data
            entries = reference_data.get("entries", [])
            if isinstance(entries, list):
                normalized_entries = [str(item).strip() for item in entries if str(item).strip()]
            else:
                normalized_entries = []
            rendered_reference_section = reference_section.model_dump()
            rendered_reference_section["data"]["entries"] = normalized_entries

        return {
            "document": {
                **project.document.model_dump(),
                "cover_logo_abs_path": self._resolve_cover_logo_path(project),
            },
            "chapters": rendered_chapters,
            "reference_section": rendered_reference_section,
        }

    def _resolve_cover_logo_path(self, project: ProjectDocument) -> str:
        cover_logo_path = project.document.cover_logo_path.strip()
        if not cover_logo_path:
            return ""
        return self.repository.resolve_project_file(project.project_id, cover_logo_path).as_posix()

    def _normalize_body(self, project: ProjectDocument) -> list[BodyChapter]:
        if project.body:
            return project.body

        chapters: list[BodyChapter] = []
        for section in project.sections:
            if section.type == "references":
                continue
            chapters.append(
                BodyChapter(
                    id=f"chapter-{section.id}",
                    title=section.title,
                    modules=[
                        Section(
                            **{
                                **section.model_dump(),
                                "title": "",
                            }
                        )
                    ],
                )
            )
        return chapters

    def _render_section(self, project: ProjectDocument, section: Section) -> dict[str, Any]:
        entry: dict[str, Any] = {
            "type": section.type,
            "title": section.title,
            "caption": section.caption,
            "content": section.data.get("content", ""),
            "language": section.data.get("language", "text"),
        }
        if section.type == "text":
            entry["content_segments"] = self._build_inline_text_segments(str(section.data.get("content", "")))
        if section.type in {"chart", "figure"}:
            source = section.data.get("source") or section.data.get("data_source")
            if source:
                resolved = self.repository.resolve_project_file(project.project_id, str(source))
                entry["image_path"] = resolved.as_posix()
            image_url = section.data.get("image_url")
            if image_url:
                entry["image_url"] = image_url
        if section.type == "table":
            columns = section.data.get("columns", [])
            rows = section.data.get("rows", [])
            if isinstance(columns, list):
                normalized_columns = [str(column) for column in columns if str(column).strip()]
            else:
                normalized_columns = []
            normalized_rows: list[list[str]] = []
            if isinstance(rows, list):
                for row in rows:
                    if isinstance(row, dict):
                        normalized_rows.append([str(row.get(column, "")) for column in normalized_columns])
            entry["columns"] = normalized_columns
            entry["rows"] = normalized_rows
            if normalized_columns:
                entry["column_spec"] = "|" + "|".join([r">{\raggedright\arraybackslash}X"] * len(normalized_columns)) + "|"
        if section.type == "code":
            entry["content"] = section.data.get("content", "")
        if section.type == "formula":
            environment = str(section.data.get("environment", "equation")).strip() or "equation"
            if environment not in {"equation", "equation*", "align", "align*", "gather", "gather*"}:
                environment = "equation"
            entry["formula_environment"] = environment
            entry["formula_latex"] = str(section.data.get("latex", "")).strip()
        if section.type == "function_plot":
            entry.update(self._build_function_plot_entry(project, section))
        if section.type == "topology":
            nodes = self._normalize_topology_nodes(section.data.get("nodes"))
            edges = self._normalize_topology_edges(section.data.get("edges"))
            entry["topology_nodes"] = nodes
            entry["topology_edges"] = edges
            entry["tikz_code"] = self._build_topology_tikz(nodes, edges)
        return entry

    def _build_function_plot_entry(self, project: ProjectDocument, section: Section) -> dict[str, Any]:
        curves_text = str(section.data.get("curves_text", ""))
        x_min = self._to_float(section.data.get("x_min"), -10.0)
        x_max = self._to_float(section.data.get("x_max"), 10.0)
        y_min = self._to_float(section.data.get("y_min"), -10.0)
        y_max = self._to_float(section.data.get("y_max"), 10.0)
        samples = int(self._to_float(section.data.get("samples"), 400))
        show_grid = bool(section.data.get("show_grid", True))
        curves = self.function_plot_renderer.parse_curves(curves_text)
        entry: dict[str, Any] = {
            "function_curves": [
                {"label": curve.label, "expression": curve.expression, "color": curve.color}
                for curve in curves
            ],
            "function_x_min": x_min,
            "function_x_max": x_max,
            "function_y_min": y_min,
            "function_y_max": y_max,
            "function_samples": samples,
            "function_show_grid": show_grid,
        }

        if not curves:
            entry["function_plot_error"] = "当前模块尚未填写可绘制的函数或方程。"
            return entry

        try:
            image_bytes = self.function_plot_renderer.render(
                curves_text=curves_text,
                x_min=x_min,
                x_max=x_max,
                y_min=y_min,
                y_max=y_max,
                samples=samples,
                show_grid=show_grid,
                title=section.title,
            )
            saved = self.repository.save_chart(project.project_id, f"function_plot_{section.id}.png", image_bytes)
            entry["image_path"] = self.repository.resolve_project_file(project.project_id, saved.file_path).as_posix()
            entry["image_url"] = saved.image_url
        except Exception as exc:
            entry["function_plot_error"] = str(exc)

        return entry

    def _build_inline_text_segments(self, content: str) -> list[dict[str, str]]:
        tokens, issues = parse_inline_formula_tokens(content)
        if issues:
            return [{"kind": "text", "value": content}]

        segments: list[dict[str, str]] = []
        for token in tokens:
            if token["type"] == "text":
                if token["content"]:
                    segments.append({"kind": "text", "value": token["content"]})
                continue

            formula = token["content"].strip()
            if not formula:
                continue
            if self._is_valid_inline_formula(formula):
                segments.append({"kind": "formula", "value": formula})
            else:
                segments.append({"kind": "text", "value": formula})

        if not segments:
            return [{"kind": "text", "value": ""}]
        return segments

    def _is_valid_inline_formula(self, formula: str) -> bool:
        cached = self._inline_formula_cache.get(formula)
        if cached is not None:
            return cached

        tex_source = (
            r"\documentclass{ctexart}"
            "\n"
            r"\usepackage{amsmath,amssymb}"
            "\n"
            r"\begin{document}"
            "\n"
            rf"\({formula}\)"
            "\n"
            r"\end{document}"
            "\n"
        )
        try:
            with tempfile.TemporaryDirectory() as temp_dir:
                temp_path = Path(temp_dir)
                tex_path = temp_path / "inline_formula_check.tex"
                tex_path.write_text(tex_source, encoding="utf-8")
                result = subprocess.run(
                    [
                        self._xelatex_executable(),
                        "-interaction=nonstopmode",
                        "-halt-on-error",
                        f"-output-directory={temp_path}",
                        str(tex_path),
                    ],
                    capture_output=True,
                    text=True,
                    encoding="utf-8",
                    errors="replace",
                    check=False,
                    timeout=20,
                )
                is_valid = result.returncode == 0
        except (OSError, subprocess.TimeoutExpired):
            is_valid = False

        self._inline_formula_cache[formula] = is_valid
        return is_valid

    @staticmethod
    def _to_float(value: Any, default: float) -> float:
        try:
            return float(value)
        except (TypeError, ValueError):
            return default

    @staticmethod
    def _normalize_topology_nodes(value: Any) -> list[dict[str, str | float]]:
        if not isinstance(value, list):
            return []
        normalized: list[dict[str, str | float]] = []
        for index, item in enumerate(value):
            if not isinstance(item, dict):
                continue
            node_id = str(item.get("id", "")).strip()
            if not node_id:
                continue
            kind = str(item.get("kind", "service")).strip() or "service"
            fallback_x = (index % 3) * 220 + 72
            fallback_y = (index // 3) * 118 + 56
            raw_x = item.get("x", fallback_x)
            raw_y = item.get("y", fallback_y)
            try:
                x = float(raw_x)
            except (TypeError, ValueError):
                x = float(fallback_x)
            try:
                y = float(raw_y)
            except (TypeError, ValueError):
                y = float(fallback_y)
            normalized.append(
                {
                    "id": node_id,
                    "label": str(item.get("label", node_id)).strip() or node_id,
                    "kind": kind,
                    "style": ReportExporter._topology_style_name(kind),
                    "x": x,
                    "y": y,
                }
            )
        return normalized

    @staticmethod
    def _normalize_topology_edges(value: Any) -> list[dict[str, str]]:
        if not isinstance(value, list):
            return []
        normalized: list[dict[str, str]] = []
        for item in value:
            if not isinstance(item, dict):
                continue
            source = str(item.get("from", "")).strip()
            target = str(item.get("to", "")).strip()
            if not source or not target:
                continue
            normalized.append(
                {
                    "from": source,
                    "to": target,
                    "label": str(item.get("label", "")).strip(),
                }
            )
        return normalized

    @staticmethod
    def _topology_style_name(kind: str) -> str:
        style_map = {
            "service": "topologyService",
            "gateway": "topologyGateway",
            "database": "topologyDatabase",
            "storage": "topologyDatabase",
            "client": "topologyClient",
        }
        return style_map.get(kind, "topologyDefault")

    def _build_topology_tikz(self, nodes: list[dict[str, str | float]], edges: list[dict[str, str]]) -> str:
        if not nodes:
            return ""

        lines: list[str] = [
            r"\begin{tikzpicture}[x=1cm,y=1cm,>=Latex]",
        ]

        for node in nodes:
            x = (float(node["x"]) / 72.0) * 1.55
            y = -(float(node["y"]) / 72.0) * 1.55
            node_id = latex_escape(str(node["id"]))
            label = latex_escape(str(node["label"]))
            style = str(node["style"])
            lines.append(rf"\node[{style}] ({node_id}) at ({x:.2f},{y:.2f}) {{{label}}};")

        node_ids = {str(node["id"]) for node in nodes}
        for edge in edges:
            if edge["from"] not in node_ids or edge["to"] not in node_ids:
                continue
            from_id = latex_escape(edge["from"])
            to_id = latex_escape(edge["to"])
            if edge["label"]:
                label = latex_escape(edge["label"])
                lines.append(rf"\draw[topologyArrow] ({from_id}) -- node[midway, fill=white, inner sep=1.5pt] {{{label}}} ({to_id});")
            else:
                lines.append(rf"\draw[topologyArrow] ({from_id}) -- ({to_id});")

        lines.append(r"\end{tikzpicture}")
        return "\n".join(lines)
