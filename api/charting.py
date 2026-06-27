from __future__ import annotations

from io import BytesIO
from typing import Any


class ChartRenderer:
    def render(
        self,
        rows: list[dict[str, Any]],
        chart_type: str,
        x_field: str,
        y_fields: list[str],
        title: str = "",
    ) -> bytes:
        try:
            import matplotlib
            matplotlib.use("Agg")
            from matplotlib import rcParams
            import matplotlib.pyplot as plt
        except ModuleNotFoundError as exc:
            raise RuntimeError("matplotlib is required for chart rendering.") from exc

        rcParams["font.sans-serif"] = ["Microsoft YaHei", "SimHei", "Noto Sans CJK SC", "DejaVu Sans"]
        rcParams["axes.unicode_minus"] = False

        if chart_type not in {"bar", "line", "pie", "scatter"}:
            raise ValueError(f"Unsupported chart type: {chart_type}")
        if not rows:
            raise ValueError("No rows available for chart rendering.")
        if not x_field:
            raise ValueError("x_field is required.")
        if not y_fields:
            raise ValueError("At least one y field is required.")

        x_values = [str(row.get(x_field, "")) for row in rows]
        figure, axis = plt.subplots(figsize=(8, 4.5))
        if title:
            axis.set_title(title)

        if chart_type == "pie":
            y_field = y_fields[0]
            axis.pie([self._to_float(row.get(y_field)) for row in rows], labels=x_values, autopct="%1.1f%%")
        elif chart_type == "bar":
            positions = list(range(len(x_values)))
            width = 0.8 / max(len(y_fields), 1)
            for index, y_field in enumerate(y_fields):
                offsets = [position + index * width for position in positions]
                axis.bar(offsets, [self._to_float(row.get(y_field)) for row in rows], width=width, label=y_field, alpha=0.86)
            axis.set_xticks([position + (width * max(len(y_fields) - 1, 0)) / 2 for position in positions], x_values)
            axis.legend()
        elif chart_type == "line":
            for y_field in y_fields:
                axis.plot(x_values, [self._to_float(row.get(y_field)) for row in rows], marker="o", label=y_field)
            axis.legend()
        elif chart_type == "scatter":
            if len(y_fields) != 1:
                raise ValueError("Scatter charts currently support exactly one y field.")
            axis.scatter(x_values, [self._to_float(row.get(y_fields[0])) for row in rows], s=64)

        axis.set_xlabel(x_field)
        if chart_type != "pie":
            axis.set_ylabel(", ".join(y_fields))
            axis.grid(alpha=0.18)

        buffer = BytesIO()
        figure.tight_layout()
        figure.savefig(buffer, format="png", dpi=150)
        plt.close(figure)
        buffer.seek(0)
        return buffer.read()

    @staticmethod
    def _to_float(value: Any) -> float:
        if value is None or value == "":
            return 0.0
        return float(value)
