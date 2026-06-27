import { ChangeEvent, useEffect, useMemo, useState } from "react";
import { AlertCircle, BarChart3, DatabaseZap, FileUp, LoaderCircle, WandSparkles } from "lucide-react";

import { PageShell } from "@/components/common/PageShell";
import { DataSourceQuickForm } from "@/components/editor/EditorPanels";
import { useProjectRouteSync } from "@/hooks/useProjectRouteSync";
import { useProjectStore } from "@/hooks/useProjectStore";
import { normalizeProjectDocument } from "@/utils/projectFactory";
import { generateProjectChart, previewProjectData, saveProjectDocument, type DataPreviewResponse, uploadProjectFile } from "@/utils/api";

const EMPTY_COLUMNS: string[] = [];
const EMPTY_ROWS: Array<Record<string, unknown>> = [];

export default function DataStudioPage() {
  const projectId = useProjectRouteSync();
  const project = useProjectStore((state) => state.project);
  const setProject = useProjectStore((state) => state.setProject);
  const isProjectReady = project.projectId === projectId;
  const [form, setForm] = useState({ source: "", chartType: "bar", sheetName: "" });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<DataPreviewResponse | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isGeneratingChart, setIsGeneratingChart] = useState(false);
  const [message, setMessage] = useState<string>("");
  const [error, setError] = useState<string>("");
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
    const nextProject = normalizeProjectDocument({
      ...project,
      updatedAt: new Date().toISOString(),
      body: project.body.map((chapter) => ({
        ...chapter,
        modules: chapter.modules.map((module) =>
          module.id === moduleId
            ? (updater(module as unknown as Record<string, unknown>) as typeof module)
            : module,
        ),
      })),
    });
    return nextProject;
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
    setMessage(file ? `已选择文件：${file.name}` : "");
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setError("请先选择一个 csv 或 xlsx 文件。");
      return;
    }
    setIsUploading(true);
    setError("");
    setMessage("");
    try {
      const uploaded = await uploadProjectFile(projectId, selectedFile);
      updateForm({ source: uploaded.filePath, sheetName: "" });
      setMessage(`上传完成：${uploaded.originalName}`);
      const previewResult = await previewProjectData(projectId, uploaded.filePath);
      setPreview(previewResult);
      updateForm({ sheetName: previewResult.selectedSheet ?? "" });
      setChartImageUrl("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "上传失败。");
    } finally {
      setIsUploading(false);
    }
  };

  const handleToggleColumn = (column: string) => {
    setSelectedColumns((current) => {
      if (current.includes(column)) {
        return current.filter((item) => item !== column);
      }
      return [...current, column];
    });
  };

  const handlePreview = async (nextSheetName?: string) => {
    if (!form.source.trim()) {
      setError("请先上传文件或填写有效的数据文件路径。");
      return;
    }
    setIsPreviewLoading(true);
    setError("");
    try {
      const previewResult = await previewProjectData(projectId, form.source, nextSheetName ?? form.sheetName);
      setPreview(previewResult);
      updateForm({ sheetName: previewResult.selectedSheet ?? "" });
      setMessage("数据预览已更新。");
      setChartImageUrl("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "读取预览失败。");
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const handleGenerateChart = async () => {
    if (!form.source.trim()) {
      setError("请先上传并读取数据文件。");
      return;
    }
    if (!xField || !yField) {
      setError("请先选择横轴字段和纵轴字段。");
      return;
    }
    if (!selectedChartSectionId) {
      setError("当前项目中没有可回填的图表模块，请先到正文里新增图表模块。");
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
      setMessage(`图表已生成，并回填到模块：${chartSections.find((section) => section.id === selectedChartSectionId)?.title ?? "图表模块"}`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "生成图表失败。");
    } finally {
      setIsGeneratingChart(false);
    }
  };

  const handleBindTable = async () => {
    if (!form.source.trim()) {
      setError("请先上传并读取数据文件。");
      return;
    }
    if (!previewRows.length) {
      setError("当前没有可回填的表格数据，请先读取预览。");
      return;
    }
    if (!selectedTableSectionId) {
      setError("当前项目中没有可回填的表格模块，请先到正文里新增表格模块。");
      return;
    }
    if (!selectedColumns.length) {
      setError("请至少选择一个要展示的字段。");
      return;
    }

    setError("");
    try {
      const selectedRows = previewRows.map((row) =>
        Object.fromEntries(selectedColumns.map((column) => [column, row[column] ?? ""])),
      );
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
      setMessage(`表格已回填到模块：${tableSections.find((section) => section.id === selectedTableSectionId)?.title ?? "表格模块"}`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "回填表格模块失败。");
    }
  };

  return (
    <PageShell
      title="数据与图表工作台"
      subtitle="这里承接正文中的表格和图表模块，当前已经支持文件上传、数据预览、字段选择、表格回填、图表生成和项目模块回填。"
    >
      {!isProjectReady ? (
        <div className="rounded-[32px] border border-[#ccbea1] bg-white/82 p-8 text-sm text-[#6b563b] shadow-[0_18px_60px_rgba(78,55,26,0.08)]">
          正在加载当前项目内容...
        </div>
      ) : (
      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="space-y-6">
          <div className="rounded-[32px] border border-[#ccbea1] bg-white/82 p-6 shadow-[0_18px_60px_rgba(78,55,26,0.08)]">
            <div className="flex items-center gap-4">
              <div className="rounded-full bg-[#6f4f2b] p-3 text-white">
                <FileUp size={18} />
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-[#8b6a42]">上传步骤</p>
                <h3 className="mt-1 font-serif text-xl text-[#2f2416]">拖入或选择数据文件</h3>
              </div>
            </div>
            <div className="mt-5 space-y-4 rounded-[28px] border border-dashed border-[#cdb995] bg-[#f8f1e5] px-6 py-8">
              <input
                type="file"
                accept=".csv,.xlsx"
                onChange={handleFileChange}
                className="block w-full text-sm text-[#5d4a33] file:mr-4 file:rounded-full file:border-0 file:bg-[#6f4f2b] file:px-4 file:py-2 file:text-sm file:text-white hover:file:bg-[#51371a]"
              />
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleUpload}
                  disabled={isUploading}
                  className="rounded-full bg-[#6f4f2b] px-5 py-3 text-sm text-white transition hover:bg-[#51371a] disabled:cursor-not-allowed disabled:bg-[#9f8b6b]"
                >
                  {isUploading ? "上传中..." : "上传并读取"}
                </button>
                <button
                  type="button"
                  onClick={() => handlePreview()}
                  disabled={isPreviewLoading}
                  className="rounded-full border border-[#c8b394] px-5 py-3 text-sm text-[#5d4a33] transition hover:bg-white disabled:cursor-not-allowed disabled:text-[#9f8b6b]"
                >
                  {isPreviewLoading ? "读取中..." : "刷新预览"}
                </button>
              </div>
              <p className="text-sm leading-7 text-[#5d4a33]">{previewHint}</p>
              {message ? <p className="text-sm text-[#2f6b3e]">{message}</p> : null}
              {error ? (
                <div className="inline-flex items-center gap-2 rounded-2xl bg-[#fff0ed] px-4 py-3 text-sm text-[#9b3d22]">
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

          <div className="grid gap-4 rounded-[28px] border border-[#dacdb4] bg-white/85 p-6 shadow-[0_18px_60px_rgba(78,55,26,0.08)]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-[#8b6a42]">表格回填</p>
                <h3 className="mt-1 font-serif text-xl text-[#2f2416]">选择字段并写入表格模块</h3>
              </div>
              <button
                type="button"
                onClick={() => void handleBindTable()}
                disabled={!tableSections.length}
                className="rounded-full bg-[#6f4f2b] px-5 py-3 text-sm text-white transition hover:bg-[#51371a]"
              >
                回填表格模块
              </button>
            </div>
            <label className="space-y-2">
              <span className="text-xs uppercase tracking-[0.2em] text-[#8b6a42]">目标表格模块</span>
              <select
                value={selectedTableSectionId}
                onChange={(event) => setSelectedTableSectionId(event.target.value)}
                className="w-full rounded-2xl border border-[#dbcdb3] bg-[#fffcf6] px-4 py-3 text-sm text-[#342718] outline-none transition focus:border-[#7c5c36] focus:ring-2 focus:ring-[#d6bc91]"
              >
                {tableSections.length ? (
                  tableSections.map((section) => (
                    <option key={section.id} value={section.id}>
                      {section.title}
                    </option>
                  ))
                ) : (
                  <option value="">当前没有表格模块</option>
                )}
              </select>
            </label>
            <div className="space-y-3">
              <span className="text-xs uppercase tracking-[0.2em] text-[#8b6a42]">显示字段</span>
              <div className="flex flex-wrap gap-3">
                {previewColumns.length ? (
                  previewColumns.map((column) => (
                    <label
                      key={column}
                      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition ${
                        selectedColumns.includes(column)
                          ? "border-[#6f4f2b] bg-[#f1e4cf] text-[#4f381f]"
                          : "border-[#d8c7ac] bg-white text-[#654c2b]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedColumns.includes(column)}
                        onChange={() => handleToggleColumn(column)}
                        className="h-4 w-4 accent-[#6f4f2b]"
                      />
                      {column}
                    </label>
                  ))
                ) : (
                  <span className="text-sm text-[#7e6949]">先读取数据后再选择显示字段。</span>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-4 rounded-[28px] border border-[#dacdb4] bg-white/85 p-6 shadow-[0_18px_60px_rgba(78,55,26,0.08)] md:grid-cols-2">
            <label className="space-y-2">
              <span className="text-xs uppercase tracking-[0.2em] text-[#8b6a42]">目标图表模块</span>
              <select
                value={selectedChartSectionId}
                onChange={(event) => setSelectedChartSectionId(event.target.value)}
                className="w-full rounded-2xl border border-[#dbcdb3] bg-[#fffcf6] px-4 py-3 text-sm text-[#342718] outline-none transition focus:border-[#7c5c36] focus:ring-2 focus:ring-[#d6bc91]"
              >
                {chartSections.length ? (
                  chartSections.map((section) => (
                    <option key={section.id} value={section.id}>
                      {section.title}
                    </option>
                  ))
                ) : (
                  <option value="">当前没有图表模块</option>
                )}
              </select>
            </label>
            <label className="space-y-2">
              <span className="text-xs uppercase tracking-[0.2em] text-[#8b6a42]">横轴字段</span>
              <select
                value={xField}
                onChange={(event) => setXField(event.target.value)}
                className="w-full rounded-2xl border border-[#dbcdb3] bg-[#fffcf6] px-4 py-3 text-sm text-[#342718] outline-none transition focus:border-[#7c5c36] focus:ring-2 focus:ring-[#d6bc91]"
              >
                {previewColumns.length ? (
                  previewColumns.map((column) => (
                    <option key={column} value={column}>
                      {column}
                    </option>
                  ))
                ) : (
                  <option value="">先读取数据</option>
                )}
              </select>
            </label>
            <label className="space-y-2">
              <span className="text-xs uppercase tracking-[0.2em] text-[#8b6a42]">纵轴字段</span>
              <select
                value={yField}
                onChange={(event) => setYField(event.target.value)}
                className="w-full rounded-2xl border border-[#dbcdb3] bg-[#fffcf6] px-4 py-3 text-sm text-[#342718] outline-none transition focus:border-[#7c5c36] focus:ring-2 focus:ring-[#d6bc91]"
              >
                {previewColumns.length ? (
                  previewColumns.map((column) => (
                    <option key={column} value={column}>
                      {column}
                    </option>
                  ))
                ) : (
                  <option value="">先读取数据</option>
                )}
              </select>
            </label>
            <div className="flex items-end">
              <button
                type="button"
                onClick={() => void handleGenerateChart()}
                disabled={isGeneratingChart}
                className="w-full rounded-full bg-[#6f4f2b] px-5 py-3 text-sm text-white transition hover:bg-[#51371a] disabled:cursor-not-allowed disabled:bg-[#9f8b6b]"
              >
                {isGeneratingChart ? "生成中..." : "生成图表并回填"}
              </button>
            </div>
          </div>

          <div className="rounded-[32px] border border-[#ccbea1] bg-white/82 p-6 shadow-[0_18px_60px_rgba(78,55,26,0.08)]">
            <div className="flex items-center gap-4">
              <div className="rounded-full bg-[#6f4f2b] p-3 text-white">
                <DatabaseZap size={18} />
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-[#8b6a42]">数据预览</p>
                <h3 className="mt-1 font-serif text-xl text-[#2f2416]">字段与前几行记录</h3>
              </div>
            </div>
            <div className="mt-5 overflow-hidden rounded-3xl border border-[#e0d4be]">
              <table className="min-w-full divide-y divide-[#eadfcf] text-sm">
                <thead className="bg-[#f8f1e5] text-left text-[#6b5434]">
                  <tr>
                    {previewColumns.length ? (
                      previewColumns.map((column) => (
                        <th key={column} className="px-4 py-3">
                          {column}
                        </th>
                      ))
                    ) : (
                      <th className="px-4 py-3">尚未读取到字段</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f2e8d8] bg-white">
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
                      <td className="px-4 py-6 text-[#7e6949]" colSpan={Math.max(previewColumns.length, 1)}>
                        还没有可显示的预览数据。
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <aside className="space-y-6">
          <div className="rounded-[32px] border border-[#ccbea1] bg-white/82 p-6 shadow-[0_18px_60px_rgba(78,55,26,0.08)]">
            <div className="flex items-center gap-4">
              <div className="rounded-full bg-[#6f4f2b] p-3 text-white">
                <BarChart3 size={18} />
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-[#8b6a42]">图表预览</p>
                <h3 className="mt-1 font-serif text-xl text-[#2f2416]">生成后的图表将显示在这里</h3>
              </div>
            </div>
            <div className="mt-6 rounded-[28px] bg-[linear-gradient(135deg,_#523a1f_0%,_#79552f_48%,_#bf945e_100%)] p-6 text-[#f7efe1]">
              {isPreviewLoading || isGeneratingChart ? (
                <div className="flex items-center gap-3 text-sm">
                  <LoaderCircle size={18} className="animate-spin" />
                  {isGeneratingChart ? "正在生成图表..." : "正在读取预览数据..."}
                </div>
              ) : chartImageUrl ? (
                <div className="space-y-4">
                  <img src={chartImageUrl} alt="生成后的图表预览" className="max-h-[320px] w-full rounded-2xl border border-white/10 object-contain bg-white/5 p-3" />
                  <p className="text-sm leading-7 text-[#f8ebd7]">图表文件已经生成，并回填到当前项目的图表模块。</p>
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
                          <div className="w-full rounded-t-2xl bg-[#efd6b0]/90" style={{ height }} />
                          <span className="text-center text-xs text-[#f8ebd7]">
                            {String(row[previewColumns[0]] ?? `数据 ${index + 1}`)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <p className="mt-5 text-sm leading-7 text-[#f8ebd7]">当前显示的是字段映射前的示意图。点击“生成图表并回填”后，这里会显示真实生成的图表图片。</p>
                </>
              ) : (
                <p className="text-sm leading-7 text-[#f8ebd7]">上传并读取数据后，这里会根据预览结果显示一个简单图形示意。</p>
              )}
            </div>
          </div>

          <div className="rounded-[32px] border border-[#ccbea1] bg-white/82 p-6 shadow-[0_18px_60px_rgba(78,55,26,0.08)]">
            <div className="flex items-center gap-4">
              <div className="rounded-full bg-[#6f4f2b] p-3 text-white">
                <WandSparkles size={18} />
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-[#8b6a42]">下一步</p>
                <h3 className="mt-1 font-serif text-xl text-[#2f2416]">后续继续完善的部分</h3>
              </div>
            </div>
            <ul className="mt-5 space-y-3 text-sm leading-7 text-[#5f4d37]">
              <li>1. 支持多字段图表与更多图表类型</li>
              <li>2. 继续完善表格模块的样式和跨页能力</li>
              <li>3. 在编辑页直接展示图表与表格回填结果</li>
              <li>4. 继续接入参考文献与拓扑图导出链路</li>
            </ul>
          </div>
        </aside>
      </div>
      )}
    </PageShell>
  );
}
