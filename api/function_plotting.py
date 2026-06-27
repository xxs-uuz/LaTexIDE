from __future__ import annotations

import re
from dataclasses import dataclass
from io import BytesIO


SUPPORTED_FUNCTIONS = {"sin", "cos", "tan", "arcsin", "arccos", "arctan", "log", "exp", "sqrt", "abs"}
SUPPORTED_NAMES = SUPPORTED_FUNCTIONS | {"x", "y", "pi", "e"}


@dataclass
class FunctionCurve:
    label: str
    expression: str
    color: str


class FunctionPlotRenderer:
    def render(
        self,
        curves_text: str,
        x_min: float,
        x_max: float,
        y_min: float,
        y_max: float,
        samples: int = 400,
        show_grid: bool = True,
        title: str = "",
    ) -> bytes:
        try:
            import matplotlib

            matplotlib.use("Agg")
            import matplotlib.pyplot as plt
            import numpy as np
            from matplotlib import rcParams
            from matplotlib.lines import Line2D
        except ModuleNotFoundError as exc:
            raise RuntimeError("matplotlib is required for function plotting.") from exc

        curves = self.parse_curves(curves_text)
        if not curves:
            raise ValueError("没有可绘制的函数或方程。")
        if x_min >= x_max or y_min >= y_max:
            raise ValueError("坐标范围无效，请检查最小值和最大值。")

        rcParams["font.sans-serif"] = ["Microsoft YaHei", "SimHei", "Noto Sans CJK SC", "DejaVu Sans"]
        rcParams["axes.unicode_minus"] = False

        figure, axis = plt.subplots(figsize=(7.2, 5.4))
        axis.set_xlim(x_min, x_max)
        axis.set_ylim(y_min, y_max)
        axis.axhline(0, color="#9b8665", linewidth=0.8, alpha=0.7)
        axis.axvline(0, color="#9b8665", linewidth=0.8, alpha=0.7)
        if show_grid:
            axis.grid(alpha=0.2, linestyle="--")
        axis.set_xlabel("x")
        axis.set_ylabel("y")
        if title:
            axis.set_title(title)

        sample_count = max(160, min(int(samples), 2400))
        x_values = np.linspace(x_min, x_max, sample_count)
        y_values = np.linspace(y_min, y_max, sample_count)
        grid_x, grid_y = np.meshgrid(x_values, y_values)
        legend_handles: list[Line2D] = []
        plotted_count = 0
        errors: list[str] = []

        for index, curve in enumerate(curves):
            color = self._normalize_color(curve.color, index)
            try:
                self._plot_curve(axis, curve, color, x_values, y_values, grid_x, grid_y, np)
                legend_handles.append(Line2D([0], [0], color=color, linewidth=2, label=curve.label))
                plotted_count += 1
            except Exception as exc:
                errors.append(f"{curve.label}: {exc}")

        if legend_handles:
            axis.legend(handles=legend_handles, loc="best")
        if plotted_count == 0:
            detail = "；".join(errors) if errors else "未能识别任何可绘制曲线。"
            raise ValueError(f"函数图像生成失败：{detail}")

        buffer = BytesIO()
        figure.tight_layout()
        figure.savefig(buffer, format="png", dpi=160)
        plt.close(figure)
        buffer.seek(0)
        return buffer.read()

    @staticmethod
    def parse_curves(curves_text: str) -> list[FunctionCurve]:
        curves: list[FunctionCurve] = []
        for index, raw_line in enumerate(str(curves_text or "").splitlines(), start=1):
            line = raw_line.strip()
            if not line:
                continue
            parts = [part.strip() for part in line.split("|")]
            if len(parts) == 1:
                label = f"曲线 {index}"
                expression = parts[0]
                color = ""
            elif len(parts) == 2:
                label = parts[0] or f"曲线 {index}"
                expression = parts[1]
                color = ""
            else:
                label = parts[0] or f"曲线 {index}"
                expression = parts[1]
                color = parts[2]
            if expression.strip():
                curves.append(FunctionCurve(label=label, expression=expression, color=color))
        return curves

    def _plot_curve(self, axis, curve: FunctionCurve, color: str, x_values, y_values, grid_x, grid_y, np) -> None:
        equation = curve.expression.strip()
        if "=" not in equation:
            raise ValueError("表达式必须包含等号。")

        left, right = [part.strip() for part in equation.split("=", 1)]
        if not left or not right:
            raise ValueError("等号两侧都需要填写内容。")

        if left == "y":
            y_result = self._evaluate_expression(right, {"x": x_values}, np)
            mask = np.isfinite(y_result)
            if not mask.any():
                raise ValueError("结果不在当前范围内。")
            axis.plot(x_values[mask], y_result[mask], color=color, linewidth=2)
            return

        if left == "x":
            x_result = self._evaluate_expression(right, {"y": y_values}, np)
            mask = np.isfinite(x_result)
            if not mask.any():
                raise ValueError("结果不在当前范围内。")
            axis.plot(x_result[mask], y_values[mask], color=color, linewidth=2)
            return

        contour_source = f"({left}) - ({right})"
        contour_values = self._evaluate_expression(contour_source, {"x": grid_x, "y": grid_y}, np)
        if not np.isfinite(contour_values).any():
            raise ValueError("方程在当前范围内没有有效值。")
        contour = axis.contour(grid_x, grid_y, contour_values, levels=[0], colors=[color], linewidths=2)
        if not contour.allsegs or not contour.allsegs[0]:
            raise ValueError("当前范围内未找到可绘制曲线。")

    def _evaluate_expression(self, expression: str, variables: dict[str, object], np) -> object:
        python_expression = self._latex_to_python(expression)
        context = {
            "sin": np.sin,
            "cos": np.cos,
            "tan": np.tan,
            "arcsin": np.arcsin,
            "arccos": np.arccos,
            "arctan": np.arctan,
            "log": np.log,
            "exp": np.exp,
            "sqrt": np.sqrt,
            "abs": np.abs,
            "pi": np.pi,
            "e": np.e,
            **variables,
        }
        return eval(python_expression, {"__builtins__": {}}, context)

    def _latex_to_python(self, expression: str) -> str:
        normalized = str(expression or "").strip()
        if not normalized:
            raise ValueError("表达式为空。")

        normalized = normalized.replace(r"\left", "").replace(r"\right", "")
        normalized = normalized.replace(r"\cdot", "*").replace(r"\times", "*")
        normalized = normalized.replace("−", "-").replace(" ", "")
        normalized = normalized.replace(r"\pi", "pi").replace(r"\ln", "log")
        normalized = self._replace_frac(normalized)
        normalized = self._replace_sqrt(normalized)
        for command in ("arcsin", "arccos", "arctan", "sin", "cos", "tan", "log", "exp", "abs"):
            normalized = normalized.replace(f"\\{command}", command)
        normalized = normalized.replace("{", "(").replace("}", ")").replace("^", "**")
        tokens = self._tokenize(normalized)
        return self._join_tokens(tokens)

    def _replace_frac(self, expression: str) -> str:
        result = expression
        while r"\frac" in result:
            start = result.find(r"\frac")
            first_open = start + len(r"\frac")
            numerator, numerator_end = self._extract_braced(result, first_open)
            denominator, denominator_end = self._extract_braced(result, numerator_end)
            replaced = f"(({self._replace_frac(numerator)})/({self._replace_frac(denominator)}))"
            result = result[:start] + replaced + result[denominator_end:]
        return result

    def _replace_sqrt(self, expression: str) -> str:
        result = expression
        while r"\sqrt" in result:
            start = result.find(r"\sqrt")
            inner, end = self._extract_braced(result, start + len(r"\sqrt"))
            replaced = f"sqrt({self._replace_frac(inner)})"
            result = result[:start] + replaced + result[end:]
        return result

    @staticmethod
    def _extract_braced(expression: str, start_index: int) -> tuple[str, int]:
        if start_index >= len(expression) or expression[start_index] != "{":
            raise ValueError("需要使用花括号包裹分式或根号内容。")
        depth = 0
        for index in range(start_index, len(expression)):
            char = expression[index]
            if char == "{":
                depth += 1
            elif char == "}":
                depth -= 1
                if depth == 0:
                    return expression[start_index + 1 : index], index + 1
        raise ValueError("花括号未闭合。")

    @staticmethod
    def _tokenize(expression: str) -> list[str]:
        token_pattern = re.compile(r"\d+\.\d+|\d+|[A-Za-z_]+|\*\*|[+\-*/(),]")
        tokens: list[str] = []
        cursor = 0
        while cursor < len(expression):
            match = token_pattern.match(expression, cursor)
            if not match:
                raise ValueError(f"存在暂不支持的符号：{expression[cursor]}")
            token = match.group(0)
            if token.isalpha() and token not in SUPPORTED_NAMES:
                raise ValueError(f"暂不支持的标识符：{token}")
            tokens.append(token)
            cursor = match.end()
        return tokens

    def _join_tokens(self, tokens: list[str]) -> str:
        output: list[str] = []
        for index, token in enumerate(tokens):
            if index and self._needs_implicit_multiplication(tokens[index - 1], token):
                output.append("*")
            output.append(token)
        return "".join(output)

    @staticmethod
    def _needs_implicit_multiplication(previous: str, current: str) -> bool:
        prev_is_value = previous == ")" or _is_number(previous) or previous in {"x", "y", "pi", "e"}
        current_is_value = current == "(" or _is_number(current) or current in {"x", "y", "pi", "e"} or current in SUPPORTED_FUNCTIONS
        if previous in SUPPORTED_FUNCTIONS and current == "(":
            return False
        if previous in {"+", "-", "*", "/", "**", "(", ","}:
            return False
        if current in {"+", "-", "*", "/", "**", ")", ","}:
            return False
        return prev_is_value and current_is_value

    @staticmethod
    def _normalize_color(color: str, index: int) -> str:
        palette = ["#8b5e3c", "#2f6eb3", "#3f8f5c", "#9b4d96", "#c0672f"]
        color = str(color or "").strip()
        return color or palette[index % len(palette)]


def _is_number(value: str) -> bool:
    try:
        float(value)
        return True
    except ValueError:
        return False
