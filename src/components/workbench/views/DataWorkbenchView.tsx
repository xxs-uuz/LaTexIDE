import { AlertCircle, BarChart3, DatabaseZap, FileUp, LoaderCircle } from "lucide-react";
import { type ChangeEvent, useEffect, useMemo, useState } from "react";

import { DataSourceQuickForm } from "@/components/editor/EditorPanels";
import type { ProjectDocument } from "@/types/project";
import {
  generateProjectChart,
  previewProjectData,
  saveProjectDocument,
  type DataPreviewResponse,
  uploadProjectFile,
} from "@/utils/api";
import { normalizeProjectDocument } from "@/utils/projectFactory";
import type { WorkbenchOutputTone } from "@/hooks/useWorkbenchStore";

const EMPTY_COLUMNS: string[] = [];
const EMPTY_ROWS: Array<Record<string, unknown>> = [];

export function DataWorkbenchView({
  projectId,
  project,
  setProject,
  onWriteOutput,
}: {
  projectId: string;
  project: ProjectDocument;
  setProject: (project: ProjectDocument) => void;
  onWriteOutput: (title: string, content: string, tone?: WorkbenchOutputTone) => void;
}) {
  const [form, setForm] = useState({ source: "", chartType: "bar", sheetName: "" });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<DataPreviewResponse | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isGeneratingChart, setIsGeneratingChart] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [xField, setXField] = useState("");
  const [yField, setYField] = useState("");
  const [selectedColumns, setSelectedColumns] = useState<string[]>([]);
  const [selectedChartSectionId, setSelectedChartSectionId] = useState("");
  const [selectedTableSectionId, setSelectedTableSectionId] = useState("");
  const [chartImageUrl, setChartImageUrl] = useState("");

  const previewColumns = preview?.columns ?? EMPTY_COLUMNS;
  const previewRows = preview?.rows ?? EMPTY_ROWS;
  const tableSections = useMemo(() => project.sections.filter((section) => section.type === "table"), [project.sections]);
  const chartSections = useMemo(() => project.sections.filter((section) => section.type === "chart"), [project.sections]);
  const previewHint = useMemo(() => {
    if (!preview) {
      return "上传完成后，会在这里显示字段列表和前几行记录。";
    }
    return `已读取 ${previewRows.length} 行预览数据，字段数 ${previewColumns.length}。`;
  }, [preview, previewColumns.length, previewRows.length]);

  const updateForm = (payload: Partial<typeof form>) => {
    setForm((state) => ({ ...state, ...payload }));
  };

  const updateProjectModule = (
    moduleId: string,
    updater: (module: Record<string, unknown>) => Record<string, unknown>,
  ) => {
    return normalizeProjectDocument({
      ...project,
      updatedAt: new Date().toISOString(),
      body: project.body.map((chapter) => ({
        ...chapter,
        modules: chapter.modules.map((module) =>
          module.id === moduleId ? (updater(module as unknown as Record<string, unknown>) as typeof module) : module,
        ),
      })),
    });
  };

  useEffect(() => {
    if (!tableSections.length) {
      setSelectedTableSectionId("");
      return;
    }
    if (!tableSections.some((section) => section.id === selectedTableSectionId)) {
      setSelectedTableSectionId(tableSections[0].id);
    }
  }, [selectedTableSectionId, tableSections]);

  useEffect(() => {
    if (!chartSections.length) {
      setSelectedChartSectionId("");
      return;
    }
    if (!chartSections.some((section) => section.id === selectedChartSectionId)) {
      setSelectedChartSectionId(chartSections[0].id);
    }
  }, [chartSections, selectedChartSectionId]);

  useEffect(() => {
    if (!previewColumns.length) {
      setSelectedColumns((current) => (current.length ? [] : current));
      return;
    }
    setSelectedColumns((current) => {
      const next = current.filter((column) => previewColumns.includes(column));
      return next.length ? next : previewColumns.slice(0, Math.min(previewColumns.length, 4));
    });
  }, [previewColumns]);

  useEffect(() => {
    if (!previewColumns.length) {
      setXField("");
      setYField("");
      return;
    }
    if (!previewColumns.includes(xField)) {
      setXField(previewColumns[0]);
    }
    const numericColumn =
      previewRows.length > 0
        ? previewColumns.find((column) => previewRows.some((row) => typeof row[column] === "number" || !Number.isNaN(Number(row[column]))))
        : previewColumns[1] ?? previewColumns[0];
    if (!yField || !previewColumns.includes(yField)) {
      setYField(numericColumn ?? previewColumns[0]);
    }
  }, [previewColumns, previewRows, xField, yField]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    setError("");
    const nextMessage = file ? `已选择文件：${file.name}` : "";
    setMessage(nextMessage);
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      const nextError = "请先选择一个 csv 或 xlsx 文件。";
      setError(nextError);
      onWriteOutput("数据上传失败", nextError, "error");
      return;
    }
    setIsUploading(true);
    setError("");
    setMessage("");
    try {
      const uploaded = await uploadProjectFile(projectId, selectedFile);
      updateForm({ source: uploaded.filePath, sheetName: "" });
      const nextMessage = `上传完成：${uploaded.originalName}`;
      setMessage(nextMessage);
      onWriteOutput("数据上传完成", nextMessage, "success");
      const previewResult = await previewProjectData(projectId, uploaded.filePath);
      setPreview(previewResult);
      updateForm({ sheetName: previewResult.selectedSheet ?? "" });
      setChartImageUrl("");
    } catch (requestError) {
      const nextError = requestError instanceof Error ? requestError.message : "上传失败。";
      setError(nextError);
      onWriteOutput("数据上传失败", nextError, "error");
    } finally {
      setIsUploading(false);
    }
  };

  const handleToggleColumn = (column: string) => {
    setSelectedColumns((current) => (current.includes(column) ? current.filter((item) => item !== column) : [...current, column]));
  };

  const handlePreview = async (nextSheetName?: string) => {
    if (!form.source.trim()) {
      const nextError = "请先上传文件或填写有效的数据文件路径。";
      setError(nextError);
      onWriteOutput("读取预览失败", nextError, "error");
      return;
    }
    setIsPreviewLoading(true);
    setError("");
    try {
      const previewResult = await previewProjectData(projectId, form.source, nextSheetName ?? form.sheetName);
      setPreview(previewResult);
      updateForm({ sheetName: previewResult.selectedSheet ?? "" });
      const nextMessage = "数据预览已更新。";
      setMessage(nextMessage);
      onWriteOutput("数据预览", nextMessage, "success");
      setChartImageUrl("");
    } catch (requestError) {
      const nextError = requestError instanceof Error ? requestError.message : "读取预览失败。";
      setError(nextError);
      onWriteOutput("读取预览失败", nextError, "error");
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const handleGenerateChart = async () => {
    if (!form.source.trim()) {
      const nextError = "请先上传并读取数据文件。";
      setError(nextError);
      onWriteOutput("图表生成失败", nextError, "error");
      return;
    }
    if (!xField || !yField) {
      const nextError = "请先选择横轴字段和纵轴字段。";
      setError(nextError);
      onWriteOutput("图表生成失败", nextError, "error");
      return;
    }
    if (!selectedChartSectionId) {
      const nextError = "当前项目中没有可回填的图表模块，请先到正文里新增图表模块。";
      setError(nextError);
      onWriteOutput("图表生成失败", nextError, "error");
      return;
    }

    setIsGeneratingChart(true);
    setError("");
    try {
      const chart = await generateProjectChart(projectId, {
        filePath: form.source,
        sheetName: form.sheetName || undefined,
        chartType: form.chartType as "bar" | "line" | "pie" | "scatter",
        xField,
        yFields: [yField],
        title: `${xField} 与 ${yField}`,
      });
      const nextProject = updateProjectModule(selectedChartSectionId, (section) => ({
        ...section,
        title: String(section.title || `${xField} 与 ${yField}`),
        caption: `${xField} 与 ${yField}`,
        data: {
          ...((section.data as Record<string, unknown>) ?? {}),
          source: chart.filePath,
          image_url: chart.imageUrl,
          chart_type: form.chartType,
          x: xField,
          y: [yField],
          sheet: form.sheetName,
          data_source: form.source,
        },
      }));
      setProject(nextProject);
      const persisted = await saveProjectDocument(projectId, nextProject);
      setProject(persisted);
      setChartImageUrl(chart.imageUrl);
      const nextMessage = `图表已生成，并回填到模块：${chartSections.find((section) => section.id === selectedChartSectionId)?.title ?? "图表模块"}`;
      setMessage(nextMessage);
      onWriteOutput("图表生成完成", nextMessage, "success");
    } catch (requestError) {
      const nextError = requestError instanceof Error ? requestError.message : "生成图表失败。";
      setError(nextError);
      onWriteOutput("图表生成失败", nextError, "error");
    } finally {
      setIsGeneratingChart(false);
    }
  };

  const handleBindTable = async () => {
    if (!form.source.trim()) {
      const nextError = "请先上传并读取数据文件。";
      setError(nextError);
      onWriteOutput("表格回填失败", nextError, "error");
      return;
    }
    if (!previewRows.length) {
      const nextError = "当前没有可回填的表格数据，请先读取预览。";
      setError(nextError);
      onWriteOutput("表格回填失败", nextError, "error");
      return;
    }
    if (!selectedTableSectionId) {
      const nextError = "当前项目中没有可回填的表格模块，请先到正文里新增表格模块。";
      setError(nextError);
      onWriteOutput("表格回填失败", nextError, "error");
      return;
    }
    if (!selectedColumns.length) {
      const nextError = "请至少选择一个要展示的字段。";
      setError(nextError);
      onWriteOutput("表格回填失败", nextError, "error");
      return;
    }

    setError("");
    try {
      const selectedRows = previewRows.map((row) => Object.fromEntries(selectedColumns.map((column) => [column, row[column] ?? ""])));
      const nextProject = updateProjectModule(selectedTableSectionId, (section) => ({
        ...section,
        title: String(section.title || "数据表"),
        caption: String(section.caption || "数据表"),
        data: {
          ...((section.data as Record<string, unknown>) ?? {}),
          source: form.source,
          sheet: form.sheetName,
          columns: selectedColumns,
          rows: selectedRows,
          data_source: form.source,
        },
      }));
      setProject(nextProject);
      const persisted = await saveProjectDocument(projectId, nextProject);
      setProject(persisted);
      const nextMessage = `表格已回填到模块：${tableSections.find((section) => section.id === selectedTableSectionId)?.title ?? "表格模块"}`;
      setMessage(nextMessage);
      onWriteOutput("表格回填完成", nextMessage, "success");
    } catch (requestError) {
      const nextError = requestError instanceof Error ? requestError.message : "回填表格模块失败。";
      setError(nextError);
      onWriteOutput("表格回填失败", nextError, "error");
    }
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[1.1fr_0.92fr]">
      <section className="min-w-0 space-y-4">
        <div className="wb-card rounded-2xl p-5">
          <div className="flex items-center gap-4">
            <div className="wb-panel wb-accent rounded-xl p-3">
              <FileUp size={18} />
            </div>
            <div>
              <div className="wb-text-dim text-xs uppercase tracking-[0.2em]">上传步骤</div>
              <div className="wb-text-strong mt-1 text-xl font-semibold">导入数据文件</div>
            </div>
          </div>
          <div className="wb-inline-card mt-5 space-y-4 rounded-2xl border border-dashed px-6 py-8">
            <input
              type="file"
              accept=".csv,.xlsx"
              onChange={handleFileChange}
              className="block w-full text-sm text-[#d4d4d4] file:mr-4 file:rounded-full file:border-0 file:bg-[#0e639c] file:px-4 file:py-2 file:text-sm file:text-white hover:file:bg-[#1177bb]"
            />
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleUpload}
                disabled={isUploading}
                className="wb-button-primary rounded-full px-5 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isUploading ? "上传中..." : "上传并读取"}
              </button>
              <button
                type="button"
                onClick={() => void handlePreview()}
                disabled={isPreviewLoading}
                className="wb-button rounded-full px-5 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPreviewLoading ? "读取中..." : "刷新预览"}
              </button>
            </div>
            <p className="wb-text-muted text-sm leading-7">{previewHint}</p>
            {message ? <p className="wb-callout-success rounded-xl px-4 py-3 text-sm">{message}</p> : null}
            {error ? (
              <div className="wb-callout-error inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm">
                <AlertCircle size={16} />
                {error}
              </div>
            ) : null}
          </div>
        </div>

        <DataSourceQuickForm
          source={form.source}
          chartType={form.chartType}
          sheetName={form.sheetName}
          sheetNames={preview?.sheetNames}
          onSourceChange={(value) => updateForm({ source: value })}
          onChartTypeChange={(value) => updateForm({ chartType: value })}
          onSheetNameChange={(value) => {
            updateForm({ sheetName: value });
            void handlePreview(value);
          }}
        />

        <div className="wb-card grid gap-4 rounded-2xl p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="wb-text-dim text-xs uppercase tracking-[0.2em]">表格回填</div>
              <div className="wb-text-strong mt-1 text-xl font-semibold">选择字段并写入表格模块</div>
            </div>
            <button type="button" onClick={() => void handleBindTable()} disabled={!tableSections.length} className="wb-button-primary rounded-full px-5 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-60">
              回填表格模块
            </button>
          </div>
          <label className="space-y-2">
            <span className="text-xs uppercase tracking-[0.2em] text-[#8b949e]">目标表格模块</span>
            <select
              value={selectedTableSectionId}
              onChange={(event) => setSelectedTableSectionId(event.target.value)}
              className="w-full rounded-xl border border-[#3b3b3b] bg-[#1f1f1f] px-4 py-3 text-sm text-white outline-none transition focus:border-[#4e7da6]"
            >
              {tableSections.length ? tableSections.map((section) => <option key={section.id} value={section.id}>{section.title}</option>) : <option value="">当前没有表格模块</option>}
            </select>
          </label>
          <div className="space-y-3">
            <span className="text-xs uppercase tracking-[0.2em] text-[#8b949e]">显示字段</span>
            <div className="flex flex-wrap gap-3">
              {previewColumns.length ? (
                previewColumns.map((column) => (
                  <label
                    key={column}
                    className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition ${
                      selectedColumns.includes(column)
                        ? "border-[#4e7da6] bg-[#163a52] text-white"
                        : "border-[#3b3b3b] bg-[#1f1f1f] text-[#c4ccd6]"
                    }`}
                  >
                    <input type="checkbox" checked={selectedColumns.includes(column)} onChange={() => handleToggleColumn(column)} className="h-4 w-4 accent-[#0e639c]" />
                    {column}
                  </label>
                ))
              ) : (
                <span className="text-sm text-[#8b949e]">先读取数据后再选择显示字段。</span>
              )}
            </div>
          </div>
        </div>

        <div className="wb-card grid gap-4 rounded-2xl p-5 md:grid-cols-2">
          <label className="space-y-2">
            <span className="text-xs uppercase tracking-[0.2em] text-[#8b949e]">目标图表模块</span>
            <select value={selectedChartSectionId} onChange={(event) => setSelectedChartSectionId(event.target.value)} className="w-full rounded-xl border border-[#3b3b3b] bg-[#1f1f1f] px-4 py-3 text-sm text-white outline-none transition focus:border-[#4e7da6]">
              {chartSections.length ? chartSections.map((section) => <option key={section.id} value={section.id}>{section.title}</option>) : <option value="">当前没有图表模块</option>}
            </select>
          </label>
          <label className="space-y-2">
            <span className="text-xs uppercase tracking-[0.2em] text-[#8b949e]">横轴字段</span>
            <select value={xField} onChange={(event) => setXField(event.target.value)} className="w-full rounded-xl border border-[#3b3b3b] bg-[#1f1f1f] px-4 py-3 text-sm text-white outline-none transition focus:border-[#4e7da6]">
              {previewColumns.length ? previewColumns.map((column) => <option key={column} value={column}>{column}</option>) : <option value="">先读取数据</option>}
            </select>
          </label>
          <label className="space-y-2">
            <span className="text-xs uppercase tracking-[0.2em] text-[#8b949e]">纵轴字段</span>
            <select value={yField} onChange={(event) => setYField(event.target.value)} className="w-full rounded-xl border border-[#3b3b3b] bg-[#1f1f1f] px-4 py-3 text-sm text-white outline-none transition focus:border-[#4e7da6]">
              {previewColumns.length ? previewColumns.map((column) => <option key={column} value={column}>{column}</option>) : <option value="">先读取数据</option>}
            </select>
          </label>
          <div className="flex items-end">
            <button type="button" onClick={() => void handleGenerateChart()} disabled={isGeneratingChart} className="wb-button-primary w-full rounded-full px-5 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-60">
              {isGeneratingChart ? "生成中..." : "生成图表并回填"}
            </button>
          </div>
        </div>

        <div className="wb-card rounded-2xl p-5">
          <div className="flex items-center gap-4">
            <div className="wb-panel wb-accent rounded-xl p-3">
              <DatabaseZap size={18} />
            </div>
            <div>
              <div className="wb-text-dim text-xs uppercase tracking-[0.2em]">数据预览</div>
              <div className="wb-text-strong mt-1 text-xl font-semibold">字段与前几行记录</div>
            </div>
          </div>
          <div className="wb-inline-card mt-5 overflow-hidden rounded-2xl">
            <table className="min-w-full divide-y divide-[#333] text-sm">
              <thead className="bg-[#1f1f1f] text-left text-[#d4d4d4]">
                <tr>
                  {previewColumns.length ? previewColumns.map((column) => <th key={column} className="px-4 py-3">{column}</th>) : <th className="px-4 py-3">尚未读取到字段</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#333] bg-[#252526]">
                {previewRows.length ? (
                  previewRows.map((row, index) => (
                    <tr key={index}>
                      {previewColumns.map((column) => (
                        <td key={column} className="px-4 py-3">
                          {String(row[column] ?? "")}
                        </td>
                      ))}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="px-4 py-6 text-[#8b949e]" colSpan={Math.max(previewColumns.length, 1)}>
                      还没有可显示的预览数据。
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <aside className="min-w-0 space-y-4">
        <div className="wb-card rounded-2xl p-5">
          <div className="flex items-center gap-4">
            <div className="wb-panel wb-accent rounded-xl p-3">
              <BarChart3 size={18} />
            </div>
            <div>
              <div className="wb-text-dim text-xs uppercase tracking-[0.2em]">图表预览</div>
              <div className="wb-text-strong mt-1 text-xl font-semibold">生成后的图表将显示在这里</div>
            </div>
          </div>
          <div className="wb-callout-info mt-6 rounded-2xl p-6">
            {isPreviewLoading || isGeneratingChart ? (
              <div className="flex items-center gap-3 text-sm">
                <LoaderCircle size={18} className="animate-spin" />
                {isGeneratingChart ? "正在生成图表..." : "正在读取预览数据..."}
              </div>
            ) : chartImageUrl ? (
              <div className="space-y-4">
                <img src={chartImageUrl} alt="生成后的图表预览" className="max-h-[320px] w-full rounded-2xl border border-white/10 bg-white/5 p-3 object-contain" />
                <p className="text-sm leading-7 text-[#dbe8f3]">图表文件已经生成，并回填到当前项目的图表模块。</p>
              </div>
            ) : previewRows.length ? (
              <>
                <div className="flex items-end gap-3">
                  {previewRows.slice(0, 4).map((row, index) => {
                    const numericColumns = previewColumns.filter((column) => typeof row[column] === "number" || !Number.isNaN(Number(row[column])));
                    const value = numericColumns[0] ? Number(row[numericColumns[0]]) : index + 1;
                    const height = Math.max(24, Math.min(120, value * 2));
                    return (
                      <div key={`${index}-${value}`} className="flex flex-1 flex-col items-center gap-3">
                        <div className="w-full rounded-t-2xl bg-[#7cc0ff]/80" style={{ height }} />
                        <span className="text-center text-xs text-[#e8f1f8]">{String(row[previewColumns[0]] ?? `数据 ${index + 1}`)}</span>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-5 text-sm leading-7 text-[#dbe8f3]">当前显示的是字段映射前的示意图。点击“生成图表并回填”后，这里会显示真实生成的图表图片。</p>
              </>
            ) : (
              <p className="text-sm leading-7 text-[#dbe8f3]">上传并读取数据后，这里会根据预览结果显示一个简单图形示意。</p>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
