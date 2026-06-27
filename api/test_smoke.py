from pathlib import Path
import sys

from fastapi.testclient import TestClient

sys.path.append(str(Path(__file__).resolve().parent.parent))

from api.main import app


def run_smoke_test() -> None:
    client = TestClient(app)

    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    created = client.post("/api/projects", json={"template": "research_general_v1"})
    assert created.status_code == 200
    payload = created.json()
    project_id = payload["projectId"]

    fetched = client.get(f"/api/projects/{project_id}")
    assert fetched.status_code == 200
    assert fetched.json()["isSaved"] is False

    projects_before_save = client.get("/api/projects")
    assert projects_before_save.status_code == 200
    assert all(item["projectId"] != project_id for item in projects_before_save.json())

    validated = client.post(f"/api/projects/{project_id}/validate")
    assert validated.status_code == 200
    assert "issues" in validated.json()

    invalid_inline = client.post("/api/projects", json={"template": "research_general_v1"})
    assert invalid_inline.status_code == 200
    invalid_inline_payload = invalid_inline.json()
    invalid_inline_payload["projectName"] = f"研究项目-inline-error-{project_id[-6:]}"
    invalid_inline_payload["body"][0]["modules"][0]["data"]["content"] = "这里有一个未闭合公式 <f>x_i^2"
    invalid_save = client.put(f"/api/projects/{invalid_inline_payload['projectId']}?explicitSave=true", json={"document": invalid_inline_payload})
    assert invalid_save.status_code == 400
    assert "未闭合" in invalid_save.json()["detail"]

    sample_csv = "category,count\n行政协同,42\n技术论证,28\n"
    uploaded = client.post(
        f"/api/projects/{project_id}/upload",
        files={"file": ("sample.csv", sample_csv.encode("utf-8"), "text/csv")},
    )
    assert uploaded.status_code == 200
    uploaded_payload = uploaded.json()
    assert uploaded_payload["filePath"].endswith(".csv")

    image_uploaded = client.post(
        f"/api/projects/{project_id}/upload?purpose=image",
        files={"file": ("logo.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
    )
    assert image_uploaded.status_code == 200
    image_payload = image_uploaded.json()
    assert image_payload["filePath"].endswith(".png")

    preview = client.post(
        f"/api/projects/{project_id}/data/preview",
        json={"file_path": uploaded_payload["filePath"], "limit": 5},
    )
    assert preview.status_code == 200
    preview_payload = preview.json()
    assert preview_payload["columns"] == ["category", "count"]
    assert len(preview_payload["rows"]) == 2

    chart = client.post(
        f"/api/projects/{project_id}/charts",
        json={
            "file_path": uploaded_payload["filePath"],
            "chart_type": "bar",
            "x_field": "category",
            "y_fields": ["count"],
            "title": "类别统计",
        },
    )
    assert chart.status_code == 200
    chart_payload = chart.json()
    assert chart_payload["filePath"].endswith(".png")
    assert chart_payload["rowCount"] == 2

    function_preview = client.post(
        f"/api/projects/{project_id}/function-plots/preview",
        json={
            "section_id": "preview-smoke",
            "curves_text": "抛物线|y = x^2|#8b5e3c\n正弦曲线|y = \\sin(x)|#3f8f5c",
            "x_min": -4,
            "x_max": 4,
            "y_min": -3,
            "y_max": 10,
            "samples": 240,
            "show_grid": True,
            "title": "即时预览",
        },
    )
    assert function_preview.status_code == 200
    function_preview_payload = function_preview.json()
    assert function_preview_payload["filePath"].endswith(".png")
    assert function_preview_payload["rowCount"] == 2

    payload["body"][0]["modules"][0]["data"]["content"] = r"这里有行内公式 <f>x_i^2 + y_i^2 = z_i^2</f>，错误公式 <f>\frac{1}{</f>，以及空公式 <f>   </f>。"

    payload["body"][0]["modules"].append(
        {
            "id": "formula-smoke",
            "type": "formula",
            "title": "示例公式",
            "level": 1,
            "caption": "",
            "label": "",
            "style": "",
            "notes": "",
            "visible": True,
            "data": {
                "environment": "equation",
                "latex": r"E = mc^2",
            },
        }
    )
    payload["body"][0]["modules"].append(
        {
            "id": "function-plot-smoke",
            "type": "function_plot",
            "title": "示例函数图像",
            "level": 1,
            "caption": "函数图像示例",
            "label": "",
            "style": "",
            "notes": "",
            "visible": True,
            "data": {
                "curves_text": "抛物线|y = x^2|#8b5e3c\n单位圆|x^2 + y^2 = 9|#2f6eb3\n正弦曲线|y = \\sin(x)|#3f8f5c",
                "x_min": -4,
                "x_max": 4,
                "y_min": -4,
                "y_max": 10,
                "samples": 320,
                "show_grid": True,
            },
        }
    )
    payload["body"][0]["modules"].append(
        {
            "id": "topology-smoke",
            "type": "topology",
            "title": "示例拓扑",
            "level": 1,
            "caption": "拓扑示意图",
            "label": "",
            "style": "",
            "notes": "",
            "visible": True,
            "data": {
                "nodes": [
                    {"id": "gateway", "label": "接入层", "kind": "gateway", "x": 80, "y": 80},
                    {"id": "core", "label": "核心系统", "kind": "service", "x": 310, "y": 190},
                    {"id": "db", "label": "数据库", "kind": "database", "x": 540, "y": 80},
                ],
                "edges": [
                    {"from": "gateway", "to": "core", "label": "主链路"},
                    {"from": "core", "to": "db", "label": "读写"},
                ],
            },
        }
    )

    smoke_name = f"研究项目-冒烟测试-{project_id[-6:]}"
    payload["projectName"] = smoke_name
    saved = client.put(f"/api/projects/{project_id}?explicitSave=true", json={"document": payload})
    assert saved.status_code == 200
    saved_payload = saved.json()
    assert saved_payload["isSaved"] is True
    assert saved_payload["savedAt"]
    assert saved_payload["savedAt"].endswith("Z")
    first_saved_at = saved_payload["savedAt"]
    project_root = Path(__file__).resolve().parent.parent / "workspace" / "projects" / project_id
    manifest_path = project_root / "manifest.json"
    snapshot_path = project_root / "history" / "snapshots" / f"{first_saved_at.replace(':', '_')}.json"
    assert manifest_path.exists()
    assert snapshot_path.exists()

    saved_again = client.put(f"/api/projects/{project_id}?explicitSave=true", json={"document": saved_payload})
    assert saved_again.status_code == 200
    assert saved_again.json()["savedAt"] == first_saved_at

    projects_after_save = client.get("/api/projects")
    assert projects_after_save.status_code == 200
    projects_payload = projects_after_save.json()
    assert any(item["projectId"] == project_id for item in projects_payload)

    duplicate = client.post("/api/projects", json={"template": "research_general_v1"})
    assert duplicate.status_code == 200
    duplicate_payload = duplicate.json()
    duplicate_payload["projectName"] = smoke_name
    duplicate_save = client.put(f"/api/projects/{duplicate_payload['projectId']}?explicitSave=true", json={"document": duplicate_payload})
    assert duplicate_save.status_code == 400

    exported = client.post(f"/api/projects/{project_id}/export", json={"format": "pdf"})
    assert exported.status_code == 200
    export_payload = exported.json()
    assert export_payload["filePath"].endswith(".pdf")

    exported_tex = client.post(f"/api/projects/{project_id}/export", json={"format": "tex"})
    assert exported_tex.status_code == 200
    tex_payload = exported_tex.json()
    tex_path = Path(__file__).resolve().parent.parent / "workspace" / tex_payload["filePath"]
    tex_content = tex_path.read_text(encoding="utf-8")
    assert r"\(x_i^2 + y_i^2 = z_i^2\)" in tex_content
    assert r"\textbackslash\{\}frac\{1\}\{" in tex_content
    assert "示例函数图像" in tex_content
    assert r"function\_plot\_function-plot-smoke" in tex_content
    assert "示例拓扑" in tex_content
    assert "核心系统" in tex_content
    assert "主链路" in tex_content
    assert "<F>" not in tex_content
    assert "</F>" not in tex_content
    assert "<f>" not in tex_content
    assert "</f>" not in tex_content

    technical = client.post("/api/projects", json={"template": "technical_solution_v1"})
    assert technical.status_code == 200
    technical_payload = technical.json()
    technical_export = client.post(f"/api/projects/{technical_payload['projectId']}/export", json={"format": "pdf"})
    assert technical_export.status_code == 200
    assert technical_export.json()["filePath"].endswith(".pdf")

    deleted = client.delete(f"/api/projects/{project_id}")
    assert deleted.status_code == 200
    trash_root = Path(__file__).resolve().parent.parent / "workspace" / ".trash"
    assert any(path.name.startswith(project_id) for path in trash_root.iterdir())
    invalid_deleted = client.delete(f"/api/projects/{invalid_inline_payload['projectId']}")
    assert invalid_deleted.status_code == 200
    duplicate_deleted = client.delete(f"/api/projects/{duplicate_payload['projectId']}")
    assert duplicate_deleted.status_code == 200
    technical_deleted = client.delete(f"/api/projects/{technical_payload['projectId']}")
    assert technical_deleted.status_code == 200
    fetch_deleted = client.get(f"/api/projects/{project_id}")
    assert fetch_deleted.status_code == 404


if __name__ == "__main__":
    run_smoke_test()
    print("API smoke test passed.")
