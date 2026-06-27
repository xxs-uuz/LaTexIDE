import { useEffect, useRef, useState } from "react";

import type { BodyChapter, BodyModule, DocumentMeta, ProjectSection } from "@/types/project";
import { previewFunctionPlot, uploadProjectFile } from "@/utils/api";
import { buildWorkspaceUrl } from "@/utils/runtime";

type InputProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  textarea?: boolean;
};

function Field({ label, value, onChange, textarea = false }: InputProps) {
  const className =
    "w-full rounded-2xl border border-[#dbcdb3] bg-[#fffcf6] px-4 py-3 text-sm text-[#342718] outline-none transition focus:border-[#7c5c36] focus:ring-2 focus:ring-[#d6bc91]";
  return (
    <label className="space-y-2">
      <span className="text-xs uppercase tracking-[0.2em] text-[#8b6a42]">{label}</span>
      {textarea ? (
        <textarea className={`${className} min-h-[132px] resize-none`} value={value} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input className={className} value={value} onChange={(event) => onChange(event.target.value)} />
      )}
    </label>
  );
}

const formulaEnvironments = ["equation", "equation*", "align", "align*", "gather", "gather*"] as const;

function normalizeFormulaEnvironment(value: unknown) {
  const environment = String(value ?? "equation").trim();
  return formulaEnvironments.includes(environment as (typeof formulaEnvironments)[number]) ? environment : "equation";
}

function buildFormulaPreview(environment: string, latex: string) {
  const content = latex.trim() || "% 在这里填写 LaTeX 公式内容";
  return `\\begin{${environment}}\n${content}\n\\end{${environment}}`;
}

type FunctionCurveDraft = {
  label: string;
  expression: string;
  color: string;
};

type FunctionPlotPreviewPayload = {
  sectionId: string;
  curvesText: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  samples: number;
  showGrid: boolean;
  title: string;
};

function normalizeCurveColor(value: string, index: number) {
  const palette = ["#8b5e3c", "#2f6eb3", "#3f8f5c", "#9b4d96", "#c0672f"];
  const color = value.trim();
  return color || palette[index % palette.length];
}

function parseFunctionCurveDrafts(value: unknown): FunctionCurveDraft[] {
  const text = String(value ?? "");
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const parts = line.split("|").map((item) => item.trim());
      if (parts.length === 1) {
        return {
          label: `曲线 ${index + 1}`,
          expression: parts[0],
          color: normalizeCurveColor("", index),
        };
      }
      if (parts.length === 2) {
        return {
          label: parts[0] || `曲线 ${index + 1}`,
          expression: parts[1],
          color: normalizeCurveColor("", index),
        };
      }
      return {
        label: parts[0] || `曲线 ${index + 1}`,
        expression: parts[1],
        color: normalizeCurveColor(parts[2] ?? "", index),
      };
    })
    .filter((item) => item.expression.trim());
}

function toFiniteNumber(value: unknown) {
  const text = String(value ?? "").trim();
  if (!text) {
    return null;
  }
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

function buildFunctionPlotPreviewPayload(section: BodyModule): {
  payload: FunctionPlotPreviewPayload | null;
  message: string;
} {
  const curvesText = String(section.data.curves_text ?? "").trim();
  if (!curvesText) {
    return { payload: null, message: "" };
  }

  const xMin = toFiniteNumber(section.data.x_min);
  const xMax = toFiniteNumber(section.data.x_max);
  const yMin = toFiniteNumber(section.data.y_min);
  const yMax = toFiniteNumber(section.data.y_max);
  const samples = toFiniteNumber(section.data.samples);

  if (xMin === null || xMax === null || yMin === null || yMax === null) {
    return { payload: null, message: "请先填写有效的坐标范围。即时预览会在范围完整后自动刷新。" };
  }
  if (xMin >= xMax || yMin >= yMax) {
    return { payload: null, message: "坐标范围无效，请保证最小值小于最大值。" };
  }
  if (samples === null || !Number.isInteger(samples) || samples <= 0) {
    return { payload: null, message: "采样点数需要是正整数。" };
  }

  return {
    payload: {
      sectionId: section.id,
      curvesText,
      xMin,
      xMax,
      yMin,
      yMax,
      samples,
      showGrid: Boolean(section.data.show_grid ?? true),
      title: String(section.title ?? ""),
    },
    message: "",
  };
}

type TopologyNode = {
  id: string;
  label: string;
  kind: string;
  x: number;
  y: number;
};

type TopologyEdge = {
  from: string;
  to: string;
  label: string;
};

const TOPOLOGY_CANVAS_WIDTH = 760;
const TOPOLOGY_CANVAS_HEIGHT = 420;
const TOPOLOGY_NODE_WIDTH = 168;
const TOPOLOGY_NODE_HEIGHT = 60;
const TOPOLOGY_NODE_KINDS = ["service", "gateway", "database", "storage", "client"] as const;

function buildDefaultTopologyPosition(index: number) {
  const columns = 3;
  const column = index % columns;
  const row = Math.floor(index / columns);
  return {
    x: 72 + column * 216,
    y: 56 + row * 118,
  };
}

function normalizeTopologyNodes(value: unknown): TopologyNode[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((item, index) => {
      if (!item || typeof item !== "object") {
        return null;
      }
      const record = item as Record<string, unknown>;
      const id = String(record.id ?? "").trim();
      if (!id) {
        return null;
      }
      const fallbackPosition = buildDefaultTopologyPosition(index);
      const parsedX = Number(record.x ?? fallbackPosition.x);
      const parsedY = Number(record.y ?? fallbackPosition.y);
      return {
        id,
        label: String(record.label ?? id).trim() || id,
        kind: String(record.kind ?? "service").trim() || "service",
        x: Number.isFinite(parsedX) ? parsedX : fallbackPosition.x,
        y: Number.isFinite(parsedY) ? parsedY : fallbackPosition.y,
      };
    })
    .filter((item): item is TopologyNode => Boolean(item));
}

function normalizeTopologyEdges(value: unknown): TopologyEdge[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((item) => {
      if (!item || typeof item !== "object") {
        return null;
      }
      const record = item as Record<string, unknown>;
      const from = String(record.from ?? "").trim();
      const to = String(record.to ?? "").trim();
      if (!from || !to) {
        return null;
      }
      return {
        from,
        to,
        label: String(record.label ?? "").trim(),
      };
    })
    .filter((item): item is TopologyEdge => Boolean(item));
}

function serializeTopologyNodes(nodes: TopologyNode[]) {
  return nodes.map((node) => `${node.id}|${node.label}|${node.kind}|${Math.round(node.x)}|${Math.round(node.y)}`).join("\n");
}

function serializeTopologyEdges(edges: TopologyEdge[]) {
  return edges.map((edge) => `${edge.from}|${edge.to}|${edge.label}`).join("\n");
}

function parseTopologyNodes(text: string): TopologyNode[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const [rawId, rawLabel, rawKind, rawX, rawY] = line.split("|").map((item) => item.trim());
      const fallbackId = `node_${index + 1}`;
      const id = rawId || fallbackId;
      const fallbackPosition = buildDefaultTopologyPosition(index);
      const x = Number(rawX);
      const y = Number(rawY);
      return {
        id,
        label: rawLabel || id,
        kind: rawKind || "service",
        x: Number.isFinite(x) ? x : fallbackPosition.x,
        y: Number.isFinite(y) ? y : fallbackPosition.y,
      };
    });
}

function parseTopologyEdges(text: string): TopologyEdge[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [rawFrom, rawTo, rawLabel] = line.split("|").map((item) => item.trim());
      return {
        from: rawFrom || "",
        to: rawTo || "",
        label: rawLabel || "",
      };
    })
    .filter((edge) => edge.from && edge.to);
}

function getTopologyNodeColor(kind: string) {
  const colorMap: Record<string, string> = {
    service: "#f6efe2",
    gateway: "#efe6ff",
    database: "#e7f5eb",
    storage: "#e7f5eb",
    client: "#e8f1ff",
  };
  return colorMap[kind] ?? "#f7f0e4";
}

function TopologyPreview({ nodes, edges }: { nodes: TopologyNode[]; edges: TopologyEdge[] }) {
  if (!nodes.length) {
    return (
      <div className="rounded-3xl border border-dashed border-[#d7c8ad] bg-[#fffaf1] px-5 py-6 text-sm leading-7 text-[#6b563b]">
        当前还没有可预览的拓扑节点。可按“`节点ID|显示名称|类型`”的格式逐行录入。
      </div>
    );
  }

  const width = TOPOLOGY_CANVAS_WIDTH;
  const height = TOPOLOGY_CANVAS_HEIGHT;
  const positions = new Map(nodes.map((node) => [node.id, { x: node.x, y: node.y }]));

  return (
    <div className="overflow-auto rounded-3xl border border-[#dbcdb3] bg-[#fffaf1] p-4">
      <div className="mb-3 text-xs uppercase tracking-[0.2em] text-[#8b6a42]">拓扑预览</div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[640px] rounded-2xl bg-white">
        {edges.map((edge, index) => {
          const from = positions.get(edge.from);
          const to = positions.get(edge.to);
          if (!from || !to) {
            return null;
          }
          const startXLine = from.x + TOPOLOGY_NODE_WIDTH / 2;
          const startYLine = from.y + TOPOLOGY_NODE_HEIGHT;
          const endXLine = to.x + TOPOLOGY_NODE_WIDTH / 2;
          const endYLine = to.y;
          const midX = (startXLine + endXLine) / 2;
          const midY = (startYLine + endYLine) / 2 - 10;
          return (
            <g key={`${edge.from}-${edge.to}-${index}`}>
              <path
                d={`M ${startXLine} ${startYLine} C ${startXLine} ${midY}, ${endXLine} ${midY}, ${endXLine} ${endYLine}`}
                fill="none"
                stroke="#8c6d45"
                strokeWidth="2"
              />
              <polygon points={`${endXLine - 5},${endYLine - 9} ${endXLine + 5},${endYLine - 9} ${endXLine},${endYLine}`} fill="#8c6d45" />
              {edge.label ? (
                <text x={midX} y={midY - 6} textAnchor="middle" fontSize="12" fill="#6d5433">
                  {edge.label}
                </text>
              ) : null}
            </g>
          );
        })}
        {nodes.map((node) => {
          const position = positions.get(node.id);
          if (!position) {
            return null;
          }
          return (
            <g key={node.id}>
              <rect
                x={position.x}
                y={position.y}
                rx="16"
                ry="16"
                width={TOPOLOGY_NODE_WIDTH}
                height={TOPOLOGY_NODE_HEIGHT}
                fill={getTopologyNodeColor(node.kind)}
                stroke="#a88454"
                strokeWidth="1.4"
              />
              <text x={position.x + TOPOLOGY_NODE_WIDTH / 2} y={position.y + 24} textAnchor="middle" fontSize="12" fill="#8b6a42">
                {node.kind}
              </text>
              <text x={position.x + TOPOLOGY_NODE_WIDTH / 2} y={position.y + 42} textAnchor="middle" fontSize="15" fill="#2f2416">
                {node.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function clampTopologyNodePosition(value: number, max: number) {
  return Math.min(Math.max(12, value), max);
}

function buildTopologyEdgeKey(edge: TopologyEdge, index: number) {
  return `${edge.from}->${edge.to}->${index}`;
}

function buildNextTopologyNodeId(nodes: TopologyNode[]) {
  let counter = nodes.length + 1;
  while (nodes.some((node) => node.id === `node_${counter}`)) {
    counter += 1;
  }
  return `node_${counter}`;
}

function TopologyCanvasEditor({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
}: {
  nodes: TopologyNode[];
  edges: TopologyEdge[];
  onNodesChange: (nodes: TopologyNode[]) => void;
  onEdgesChange: (edges: TopologyEdge[]) => void;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string>("");
  const [selectedEdgeKey, setSelectedEdgeKey] = useState<string>("");
  const [pendingLinkSourceId, setPendingLinkSourceId] = useState<string>("");
  const [draggingNodeId, setDraggingNodeId] = useState<string>("");

  useEffect(() => {
    if (selectedNodeId && !nodes.some((node) => node.id === selectedNodeId)) {
      setSelectedNodeId("");
    }
    if (selectedEdgeKey && !edges.some((edge, index) => buildTopologyEdgeKey(edge, index) === selectedEdgeKey)) {
      setSelectedEdgeKey("");
    }
    if (pendingLinkSourceId && !nodes.some((node) => node.id === pendingLinkSourceId)) {
      setPendingLinkSourceId("");
    }
  }, [nodes, edges, pendingLinkSourceId, selectedEdgeKey, selectedNodeId]);

  useEffect(() => {
    if (!draggingNodeId) {
      return;
    }

    const handleMouseMove = (event: MouseEvent) => {
      const svg = svgRef.current;
      if (!svg) {
        return;
      }
      const rect = svg.getBoundingClientRect();
      if (!rect.width || !rect.height) {
        return;
      }
      const scaleX = TOPOLOGY_CANVAS_WIDTH / rect.width;
      const scaleY = TOPOLOGY_CANVAS_HEIGHT / rect.height;
      const nextX = (event.clientX - rect.left) * scaleX - TOPOLOGY_NODE_WIDTH / 2;
      const nextY = (event.clientY - rect.top) * scaleY - TOPOLOGY_NODE_HEIGHT / 2;
      onNodesChange(
        nodes.map((node) =>
          node.id === draggingNodeId
            ? {
                ...node,
                x: clampTopologyNodePosition(nextX, TOPOLOGY_CANVAS_WIDTH - TOPOLOGY_NODE_WIDTH - 12),
                y: clampTopologyNodePosition(nextY, TOPOLOGY_CANVAS_HEIGHT - TOPOLOGY_NODE_HEIGHT - 12),
              }
            : node,
        ),
      );
    };

    const handleMouseUp = () => {
      setDraggingNodeId("");
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [draggingNodeId, nodes, onNodesChange]);

  const selectedNode = nodes.find((node) => node.id === selectedNodeId) ?? null;
  const selectedEdgeIndex = edges.findIndex((edge, index) => buildTopologyEdgeKey(edge, index) === selectedEdgeKey);
  const selectedEdge = selectedEdgeIndex >= 0 ? edges[selectedEdgeIndex] : null;

  const addNode = (x?: number, y?: number) => {
    const index = nodes.length;
    const fallback = buildDefaultTopologyPosition(index);
    const node: TopologyNode = {
      id: buildNextTopologyNodeId(nodes),
      label: `节点 ${index + 1}`,
      kind: "service",
      x: clampTopologyNodePosition(x ?? fallback.x, TOPOLOGY_CANVAS_WIDTH - TOPOLOGY_NODE_WIDTH - 12),
      y: clampTopologyNodePosition(y ?? fallback.y, TOPOLOGY_CANVAS_HEIGHT - TOPOLOGY_NODE_HEIGHT - 12),
    };
    onNodesChange([...nodes, node]);
    setSelectedNodeId(node.id);
    setSelectedEdgeKey("");
  };

  const updateSelectedNode = (payload: Partial<TopologyNode>) => {
    if (!selectedNode) {
      return;
    }
    onNodesChange(nodes.map((node) => (node.id === selectedNode.id ? { ...node, ...payload } : node)));
  };

  const removeSelectedNode = () => {
    if (!selectedNode) {
      return;
    }
    onNodesChange(nodes.filter((node) => node.id !== selectedNode.id));
    onEdgesChange(edges.filter((edge) => edge.from !== selectedNode.id && edge.to !== selectedNode.id));
    setSelectedNodeId("");
    setPendingLinkSourceId((current) => (current === selectedNode.id ? "" : current));
  };

  const removeSelectedEdge = () => {
    if (selectedEdgeIndex < 0) {
      return;
    }
    onEdgesChange(edges.filter((_, index) => index !== selectedEdgeIndex));
    setSelectedEdgeKey("");
  };

  const handleNodeClick = (nodeId: string) => {
    if (pendingLinkSourceId) {
      if (pendingLinkSourceId === nodeId) {
        setPendingLinkSourceId("");
        return;
      }
      onEdgesChange([...edges, { from: pendingLinkSourceId, to: nodeId, label: "" }]);
      setPendingLinkSourceId("");
      setSelectedEdgeKey(buildTopologyEdgeKey({ from: pendingLinkSourceId, to: nodeId, label: "" }, edges.length));
      setSelectedNodeId("");
      return;
    }
    setSelectedNodeId(nodeId);
    setSelectedEdgeKey("");
  };

  return (
    <div className="space-y-4 rounded-3xl border border-[#dbcdb3] bg-[#fffaf1] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs uppercase tracking-[0.2em] text-[#8b6a42]">可视化绘制</div>
          <div className="mt-1 text-sm text-[#6b563b]">支持新增节点、拖拽移动、点击连线和删除。双击画布空白处也可新增节点。</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => addNode()}
            className="rounded-full bg-[#6f4f2b] px-4 py-2 text-sm text-white"
          >
            新增节点
          </button>
          <button
            type="button"
            disabled={!selectedNode}
            onClick={() => setPendingLinkSourceId((current) => (current ? "" : selectedNode?.id ?? ""))}
            className="rounded-full border border-[#cbb08b] px-4 py-2 text-sm text-[#6f4f2b] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pendingLinkSourceId ? "取消连线" : "从当前节点开始连线"}
          </button>
          <button
            type="button"
            disabled={!selectedNode}
            onClick={removeSelectedNode}
            className="rounded-full border border-[#d3b08f] px-4 py-2 text-sm text-[#8a4b2f] disabled:cursor-not-allowed disabled:opacity-50"
          >
            删除节点
          </button>
          <button
            type="button"
            disabled={!selectedEdge}
            onClick={removeSelectedEdge}
            className="rounded-full border border-[#d3b08f] px-4 py-2 text-sm text-[#8a4b2f] disabled:cursor-not-allowed disabled:opacity-50"
          >
            删除连线
          </button>
        </div>
      </div>
      {pendingLinkSourceId ? (
        <div className="rounded-2xl bg-[#f7efe2] px-4 py-3 text-sm text-[#6b563b]">
          已选择起点节点 `{pendingLinkSourceId}`，请再点击一个目标节点完成连线。
        </div>
      ) : null}
      <div className="overflow-auto rounded-2xl border border-[#e4d7c2] bg-white p-3">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${TOPOLOGY_CANVAS_WIDTH} ${TOPOLOGY_CANVAS_HEIGHT}`}
          className="w-full min-w-[680px] rounded-2xl bg-[#fffdf8]"
          onDoubleClick={(event) => {
            const svg = svgRef.current;
            if (!svg || event.target !== svg) {
              return;
            }
            const rect = svg.getBoundingClientRect();
            const scaleX = TOPOLOGY_CANVAS_WIDTH / rect.width;
            const scaleY = TOPOLOGY_CANVAS_HEIGHT / rect.height;
            addNode(
              (event.clientX - rect.left) * scaleX - TOPOLOGY_NODE_WIDTH / 2,
              (event.clientY - rect.top) * scaleY - TOPOLOGY_NODE_HEIGHT / 2,
            );
          }}
        >
          <defs>
            <marker id="topology-arrowhead" markerWidth="10" markerHeight="8" refX="8" refY="4" orient="auto">
              <polygon points="0 0, 10 4, 0 8" fill="#8c6d45" />
            </marker>
          </defs>
          {edges.map((edge, index) => {
            const from = nodes.find((node) => node.id === edge.from);
            const to = nodes.find((node) => node.id === edge.to);
            if (!from || !to) {
              return null;
            }
            const edgeKey = buildTopologyEdgeKey(edge, index);
            const selected = edgeKey === selectedEdgeKey;
            const startX = from.x + TOPOLOGY_NODE_WIDTH / 2;
            const startY = from.y + TOPOLOGY_NODE_HEIGHT / 2;
            const endX = to.x + TOPOLOGY_NODE_WIDTH / 2;
            const endY = to.y + TOPOLOGY_NODE_HEIGHT / 2;
            const midX = (startX + endX) / 2;
            const midY = (startY + endY) / 2 - 10;
            return (
              <g key={edgeKey} onClick={() => {
                setSelectedEdgeKey(edgeKey);
                setSelectedNodeId("");
                setPendingLinkSourceId("");
              }}>
                <line
                  x1={startX}
                  y1={startY}
                  x2={endX}
                  y2={endY}
                  stroke={selected ? "#b05a2c" : "#8c6d45"}
                  strokeWidth={selected ? 3 : 2}
                  markerEnd="url(#topology-arrowhead)"
                />
                <line
                  x1={startX}
                  y1={startY}
                  x2={endX}
                  y2={endY}
                  stroke="transparent"
                  strokeWidth={14}
                />
                {edge.label ? (
                  <text x={midX} y={midY} textAnchor="middle" fontSize="12" fill="#6d5433">
                    {edge.label}
                  </text>
                ) : null}
              </g>
            );
          })}
          {nodes.map((node) => {
            const selected = node.id === selectedNodeId;
            const isPendingSource = node.id === pendingLinkSourceId;
            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                onMouseDown={(event) => {
                  if (pendingLinkSourceId) {
                    return;
                  }
                  if (event.button !== 0) {
                    return;
                  }
                  event.preventDefault();
                  setDraggingNodeId(node.id);
                }}
                onClick={(event) => {
                  event.stopPropagation();
                  handleNodeClick(node.id);
                }}
                className="cursor-move"
              >
                <rect
                  rx="16"
                  ry="16"
                  width={TOPOLOGY_NODE_WIDTH}
                  height={TOPOLOGY_NODE_HEIGHT}
                  fill={getTopologyNodeColor(node.kind)}
                  stroke={isPendingSource ? "#b05a2c" : selected ? "#7c5c36" : "#a88454"}
                  strokeWidth={isPendingSource || selected ? 2.6 : 1.4}
                />
                <text x={TOPOLOGY_NODE_WIDTH / 2} y="23" textAnchor="middle" fontSize="12" fill="#8b6a42">
                  {node.kind}
                </text>
                <text x={TOPOLOGY_NODE_WIDTH / 2} y="42" textAnchor="middle" fontSize="15" fill="#2f2416">
                  {node.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#e4d7c2] bg-white p-4">
          <div className="mb-3 text-xs uppercase tracking-[0.2em] text-[#8b6a42]">节点属性</div>
          {selectedNode ? (
            <div className="space-y-3">
              <Field label="节点 ID" value={selectedNode.id} onChange={() => undefined} />
              <Field label="显示名称" value={selectedNode.label} onChange={(value) => updateSelectedNode({ label: value })} />
              <label className="space-y-2">
                <span className="text-xs uppercase tracking-[0.2em] text-[#8b6a42]">节点类型</span>
                <select
                  value={selectedNode.kind}
                  onChange={(event) => updateSelectedNode({ kind: event.target.value })}
                  className="w-full rounded-2xl border border-[#dbcdb3] bg-[#fffcf6] px-4 py-3 text-sm text-[#342718] outline-none transition focus:border-[#7c5c36] focus:ring-2 focus:ring-[#d6bc91]"
                >
                  {TOPOLOGY_NODE_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {kind}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="X" value={String(Math.round(selectedNode.x))} onChange={(value) => updateSelectedNode({ x: Number(value) || 0 })} />
                <Field label="Y" value={String(Math.round(selectedNode.y))} onChange={(value) => updateSelectedNode({ y: Number(value) || 0 })} />
              </div>
            </div>
          ) : (
            <div className="text-sm leading-7 text-[#6b563b]">请先在画布中选择一个节点，再编辑其名称、类型和位置。</div>
          )}
        </div>
        <div className="rounded-2xl border border-[#e4d7c2] bg-white p-4">
          <div className="mb-3 text-xs uppercase tracking-[0.2em] text-[#8b6a42]">连线属性</div>
          {selectedEdge ? (
            <div className="space-y-3">
              <Field label="起点节点" value={selectedEdge.from} onChange={() => undefined} />
              <Field label="终点节点" value={selectedEdge.to} onChange={() => undefined} />
              <Field
                label="连线说明"
                value={selectedEdge.label}
                onChange={(value) =>
                  onEdgesChange(edges.map((edge, index) => (index === selectedEdgeIndex ? { ...edge, label: value } : edge)))
                }
              />
            </div>
          ) : (
            <div className="text-sm leading-7 text-[#6b563b]">点击画布中的连线后，可以在这里修改说明文字或删除该连线。</div>
          )}
        </div>
      </div>
    </div>
  );
}

export function CoverPanel({
  meta,
  projectId,
  onChange,
}: {
  meta: DocumentMeta;
  projectId: string;
  onChange: (payload: Partial<DocumentMeta>) => void;
}) {
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const logoPreviewUrl = meta.cover_logo_path ? buildWorkspaceUrl(meta.cover_logo_path) : "";

  const handleLogoUpload = async (file: File | null) => {
    if (!file) {
      return;
    }
    const lowerName = file.name.toLowerCase();
    const isSupportedType = file.type === "image/png" || file.type === "image/jpeg" || /\.(png|jpe?g)$/.test(lowerName);
    if (!isSupportedType) {
      setUploadMessage("仅支持上传 PNG 或 JPG 图片。");
      return;
    }

    setIsUploadingLogo(true);
    setUploadMessage("");
    try {
      const uploaded = await uploadProjectFile(projectId, file, "image");
      onChange({ cover_logo_path: uploaded.filePath });
      setUploadMessage("组织标识已上传，请记得保存草稿。");
    } catch (error) {
      setUploadMessage(error instanceof Error ? error.message : "组织标识上传失败。");
    } finally {
      setIsUploadingLogo(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[#dbcdb3] bg-[#fffaf1] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#8b6a42]">添加部门/组织标识</p>
            <p className="mt-2 text-sm leading-7 text-[#6b563b]">支持上传 PNG、JPG 文件，图片会放在封面主标题上方，并按当前封面版式进行展示。</p>
          </div>
          {meta.cover_logo_path ? (
            <button
              type="button"
              onClick={() => {
                onChange({ cover_logo_path: "" });
                setUploadMessage("已清除封面组织标识，请记得保存草稿。");
              }}
              className="rounded-full border border-[#cbb08b] px-4 py-2 text-sm text-[#6f4f2b]"
            >
              清除标识
            </button>
          ) : null}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#6f4f2b] px-4 py-2 text-sm text-white">
            {isUploadingLogo ? "上传中..." : "上传标识图片"}
            <input
              type="file"
              accept=".png,.jpg,.jpeg,image/png,image/jpeg"
              className="hidden"
              onChange={(event) => void handleLogoUpload(event.target.files?.[0] ?? null)}
            />
          </label>
          <span className="text-sm text-[#6b563b]">{meta.cover_logo_path ? "已绑定封面标识图片" : "当前未设置组织标识"}</span>
        </div>
        {uploadMessage ? <div className="mt-3 text-sm text-[#6b563b]">{uploadMessage}</div> : null}
        {logoPreviewUrl ? (
          <div className="mt-4 rounded-3xl border border-[#e4d7c2] bg-white p-6">
            <img src={logoPreviewUrl} alt="封面组织标识预览" className="mx-auto max-h-[140px] max-w-[420px] object-contain" />
          </div>
        ) : null}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Field label="报告标题" value={meta.title} onChange={(value) => onChange({ title: value })} />
        <Field label="副标题" value={meta.subtitle} onChange={(value) => onChange({ subtitle: value })} />
        <Field label="作者" value={meta.author} onChange={(value) => onChange({ author: value })} />
        <Field label="单位" value={meta.organization} onChange={(value) => onChange({ organization: value })} />
        <Field label="部门" value={meta.department} onChange={(value) => onChange({ department: value })} />
        <Field label="日期" value={meta.date} onChange={(value) => onChange({ date: value })} />
        <Field label="密级" value={meta.confidentiality} onChange={(value) => onChange({ confidentiality: value })} />
      </div>
    </div>
  );
}

export function AbstractPanel({
  meta,
  onChange,
}: {
  meta: DocumentMeta;
  onChange: (payload: Partial<DocumentMeta>) => void;
}) {
  return (
    <div className="space-y-4">
      <Field
        label="关键词"
        value={meta.keywords.join("，")}
        onChange={(value) => onChange({ keywords: value.split(/[，,]/).map((item) => item.trim()).filter(Boolean) })}
      />
      <Field label="摘要" value={meta.abstract} textarea onChange={(value) => onChange({ abstract: value })} />
    </div>
  );
}

export function TocPanel({
  includeToc,
  onToggle,
}: {
  includeToc: boolean;
  onToggle: (value: boolean) => void;
}) {
  return (
    <div className="space-y-4 rounded-3xl border border-[#dbcdb3] bg-[#f9f1e2] p-6">
      <label className="flex items-center gap-4">
        <input
          type="checkbox"
          checked={includeToc}
          onChange={(event) => onToggle(event.target.checked)}
          className="h-5 w-5 rounded border-[#c9b393] accent-[#6f4f2b]"
        />
        <span className="text-sm text-[#43311f]">自动生成目录，并在导出时插入封面后的目录页</span>
      </label>
      <p className="text-sm leading-7 text-[#6b563b]">
        研究报告和技术方案通常都需要目录。当前 MVP 中目录是全局设置，不以正文模块形式出现。
      </p>
    </div>
  );
}

export function ChapterPanel({
  chapter,
  onChange,
}: {
  chapter: BodyChapter | undefined;
  onChange: (payload: Partial<BodyChapter>) => void;
}) {
  if (!chapter) {
    return <div className="rounded-3xl border border-dashed border-[#ceb894] p-8 text-sm text-[#6b563b]">请先从左侧选择一个正文章节。</div>;
  }

  return (
    <div className="grid gap-4">
      <Field label="章节标题" value={chapter.title} onChange={(value) => onChange({ title: value })} />
      <Field label="章节说明" textarea value={chapter.notes} onChange={(value) => onChange({ notes: value })} />
      <div className="rounded-3xl border border-[#dbcdb3] bg-[#fffaf1] p-5 text-sm leading-7 text-[#6b563b]">
        当前章节包含 {chapter.modules.length} 个段落模块。章节会作为 PDF 中的一级标题，并按既定版式强制换页开始排版。
      </div>
    </div>
  );
}

export function BodyPanel({
  projectId,
  section,
  onMetaChange,
  onDataChange,
}: {
  projectId: string;
  section: BodyModule | undefined;
  onMetaChange: (payload: Partial<BodyModule>) => void;
  onDataChange: (payload: Record<string, unknown>) => void;
}) {
  const data = section?.data ?? {};
  const tableColumns = Array.isArray(data.columns) ? data.columns.map((column) => String(column)) : [];
  const tableRows = Array.isArray(data.rows) ? (data.rows as Array<Record<string, unknown>>) : [];
  const topologyNodes = normalizeTopologyNodes(data.nodes);
  const topologyEdges = normalizeTopologyEdges(data.edges);
  const formulaEnvironment = normalizeFormulaEnvironment(data.environment);
  const formulaLatex = String(data.latex ?? "");
  const functionCurves = parseFunctionCurveDrafts(data.curves_text);
  const [functionPreviewUrl, setFunctionPreviewUrl] = useState("");
  const [functionPreviewError, setFunctionPreviewError] = useState("");
  const [isFunctionPreviewLoading, setIsFunctionPreviewLoading] = useState(false);

  const requestFunctionPreview = async (payload: FunctionPlotPreviewPayload) => {
    setIsFunctionPreviewLoading(true);
    try {
      const preview = await previewFunctionPlot(projectId, payload);
      setFunctionPreviewUrl(preview.imageUrl);
      setFunctionPreviewError("");
    } catch (error) {
      setFunctionPreviewError(error instanceof Error ? error.message : "函数图像即时预览生成失败。");
    } finally {
      setIsFunctionPreviewLoading(false);
    }
  };

  useEffect(() => {
    if (!section || section.type !== "function_plot") {
      setFunctionPreviewUrl("");
      setFunctionPreviewError("");
      setIsFunctionPreviewLoading(false);
      return;
    }

    const { payload, message } = buildFunctionPlotPreviewPayload(section);
    if (!payload) {
      setIsFunctionPreviewLoading(false);
      setFunctionPreviewError(message);
      if (!message) {
        setFunctionPreviewUrl("");
      }
      return;
    }

    let active = true;
    setFunctionPreviewError("");
    setIsFunctionPreviewLoading(true);
    const timer = window.setTimeout(() => {
      void previewFunctionPlot(projectId, payload)
        .then((preview) => {
          if (!active) {
            return;
          }
          setFunctionPreviewUrl(preview.imageUrl);
          setFunctionPreviewError("");
        })
        .catch((error) => {
          if (!active) {
            return;
          }
          setFunctionPreviewError(error instanceof Error ? error.message : "函数图像即时预览生成失败。");
        })
        .finally(() => {
          if (!active) {
            return;
          }
          setIsFunctionPreviewLoading(false);
        });
    }, 450);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [projectId, section]);

  if (!section) {
    return <div className="rounded-3xl border border-dashed border-[#ceb894] p-8 text-sm text-[#6b563b]">请先从左侧选择一个正文模块。</div>;
  }

  const rows = [
    <Field key="title" label="模块标题" value={section.title} onChange={(value) => onMetaChange({ title: value })} />,
    <Field key="caption" label="图注或说明" value={section.caption} onChange={(value) => onMetaChange({ caption: value })} />,
    <Field key="style" label="模块样式" value={section.style} onChange={(value) => onMetaChange({ style: value })} />,
  ];

  if (section.type === "text" || section.type === "code") {
    rows.push(
      <Field
        key="content"
        label={section.type === "code" ? "代码内容" : "正文内容"}
        textarea
        value={String(data.content ?? "")}
        onChange={(value) => onDataChange({ content: value })}
      />,
    );
    if (section.type === "text") {
      rows.push(
        <div key="text-inline-formula-hint" className="rounded-3xl border border-[#dbcdb3] bg-[#fffaf1] px-5 py-4 text-sm leading-7 text-[#6b563b]">
          正文中如需插入行内公式，可用 {"`<f>...</f>`"} 标记公式位置，例如 {"`系统满足 <f>E = mc^2</f> 的能量关系`"}。{"`<f></f>`"}
          未闭合时会提示语法错误，无法保存或导出；占位符内部为空时不会渲染；若内部公式写错，会按普通文本输出，不会让导出流程中断。旧写法 {"`<F></F>`"} 也仍然兼容。
        </div>,
      );
    }
  }

  if (section.type === "code") {
    rows.push(
      <Field
        key="language"
        label="代码语言"
        value={String(data.language ?? "")}
        onChange={(value) => onDataChange({ language: value })}
      />,
    );
  }

  if (section.type === "formula") {
    rows.push(
      <label key="formula-environment" className="space-y-2">
        <span className="text-xs uppercase tracking-[0.2em] text-[#8b6a42]">公式环境</span>
        <select
          value={formulaEnvironment}
          onChange={(event) => onDataChange({ environment: event.target.value })}
          className="w-full rounded-2xl border border-[#dbcdb3] bg-[#fffcf6] px-4 py-3 text-sm text-[#342718] outline-none transition focus:border-[#7c5c36] focus:ring-2 focus:ring-[#d6bc91]"
        >
          <option value="equation">equation</option>
          <option value="equation*">equation*</option>
          <option value="align">align</option>
          <option value="align*">align*</option>
          <option value="gather">gather</option>
          <option value="gather*">gather*</option>
        </select>
      </label>,
      <Field
        key="formula-latex"
        label="LaTeX 公式体"
        textarea
        value={formulaLatex}
        onChange={(value) => onDataChange({ latex: value })}
      />,
      <div key="formula-hint" className="rounded-3xl border border-[#dbcdb3] bg-[#fffaf1] px-5 py-4 text-sm leading-7 text-[#6b563b]">
        这里填写的是严格 LaTeX 数学语法，只需要写公式体本身，不需要再手动写整份文档。比如 `E = mc^2`、`a^2 + b^2 = c^2`，或在 `align` 环境里写多行公式。
      </div>,
      <div key="formula-preview" className="rounded-3xl border border-[#dbcdb3] bg-[#fffaf1] p-4">
        <div className="mb-3 text-xs uppercase tracking-[0.2em] text-[#8b6a42]">导出预览结构</div>
        <pre className="overflow-auto rounded-2xl bg-white p-4 text-sm leading-7 text-[#3d2d1b]">
          <code>{buildFormulaPreview(formulaEnvironment, formulaLatex)}</code>
        </pre>
      </div>,
    );
  }

  if (section.type === "function_plot") {
    const { payload: functionPreviewPayload } = buildFunctionPlotPreviewPayload(section);
    rows.push(
      <Field
        key="function-curves"
        label="曲线列表"
        textarea
        value={String(data.curves_text ?? "")}
        onChange={(value) => onDataChange({ curves_text: value })}
      />,
      <div key="function-hint" className="rounded-3xl border border-[#dbcdb3] bg-[#fffaf1] px-5 py-4 text-sm leading-7 text-[#6b563b]">
        每行可写成 {"`标签|方程|颜色`"}，例如 {"`抛物线|y = x^2|#8b5e3c`"}、{"`单位圆|x^2 + y^2 = 1|#2f6eb3`"}、
        {"`正弦曲线|y = \\sin(x)|#3f8f5c`"}。未填写颜色时会自动分配。当前先支持 `y=...`、`x=...` 和一般方程
        {"`左式=右式`"} 三类输入。
      </div>,
      <div key="function-ranges" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Field key="function-x-min" label="横轴最小值" value={String(data.x_min ?? -10)} onChange={(value) => onDataChange({ x_min: value })} />
        <Field key="function-x-max" label="横轴最大值" value={String(data.x_max ?? 10)} onChange={(value) => onDataChange({ x_max: value })} />
        <Field key="function-y-min" label="纵轴最小值" value={String(data.y_min ?? -10)} onChange={(value) => onDataChange({ y_min: value })} />
        <Field key="function-y-max" label="纵轴最大值" value={String(data.y_max ?? 10)} onChange={(value) => onDataChange({ y_max: value })} />
        <Field key="function-samples" label="采样点数" value={String(data.samples ?? 400)} onChange={(value) => onDataChange({ samples: value })} />
        <label key="function-grid" className="flex items-center gap-3 rounded-2xl border border-[#dbcdb3] bg-[#fffcf6] px-4 py-3 text-sm text-[#342718]">
          <input
            type="checkbox"
            checked={Boolean(data.show_grid ?? true)}
            onChange={(event) => onDataChange({ show_grid: event.target.checked })}
            className="h-4 w-4 rounded border-[#c9b393] accent-[#6f4f2b]"
          />
          显示网格线
        </label>
      </div>,
      <div key="function-preview" className="rounded-3xl border border-[#dbcdb3] bg-[#fffaf1] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.2em] text-[#8b6a42]">网页即时预览</div>
            <div className="mt-1 text-sm text-[#6b563b]">停止输入后会自动刷新，也可以手动立即重绘。</div>
          </div>
          <button
            type="button"
            disabled={!functionPreviewPayload || isFunctionPreviewLoading}
            onClick={() => functionPreviewPayload && void requestFunctionPreview(functionPreviewPayload)}
            className="rounded-full border border-[#cbb08b] px-4 py-2 text-sm text-[#6f4f2b] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isFunctionPreviewLoading ? "生成中..." : "立即刷新预览"}
          </button>
        </div>
        {functionPreviewError ? (
          <div className="mb-4 rounded-2xl bg-[#fff3ef] px-4 py-3 text-sm text-[#9b3d22]">{functionPreviewError}</div>
        ) : null}
        {functionPreviewUrl ? (
          <div className="mb-4 rounded-2xl border border-[#e4d7c2] bg-white p-3">
            <img
              src={`${functionPreviewUrl}${functionPreviewUrl.includes("?") ? "&" : "?"}t=${encodeURIComponent(
                `${section.id}-${String(data.curves_text ?? "")}-${String(data.x_min ?? "")}-${String(data.x_max ?? "")}-${String(data.y_min ?? "")}-${String(data.y_max ?? "")}-${String(data.samples ?? "")}-${String(data.show_grid ?? true)}`,
              )}`}
              alt="函数图像即时预览"
              className="max-h-[380px] w-full rounded-2xl object-contain"
            />
          </div>
        ) : isFunctionPreviewLoading ? (
          <div className="mb-4 rounded-2xl border border-dashed border-[#d7c8ad] bg-white px-4 py-8 text-center text-sm text-[#6b563b]">
            正在生成函数图像预览...
          </div>
        ) : (
          <div className="mb-4 rounded-2xl border border-dashed border-[#d7c8ad] bg-white px-4 py-8 text-center text-sm text-[#6b563b]">
            填写完整的曲线与坐标范围后，这里会自动显示网页即时预览。
          </div>
        )}
        <div className="mb-3 text-xs uppercase tracking-[0.2em] text-[#8b6a42]">导出预览结构</div>
        {functionCurves.length ? (
          <div className="space-y-3">
            {functionCurves.map((curve, index) => (
              <div key={`${curve.label}-${index}`} className="rounded-2xl border border-[#eadcc5] bg-white px-4 py-3 text-sm text-[#4a3823]">
                <div className="flex items-center gap-3">
                  <span className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: curve.color }} />
                  <span className="font-medium">{curve.label}</span>
                </div>
                <div className="mt-2 font-mono text-xs leading-6 text-[#6b563b]">{curve.expression}</div>
              </div>
            ))}
            <div className="rounded-2xl border border-dashed border-[#dccdb5] bg-white px-4 py-3 text-xs leading-6 text-[#7a6547]">
              坐标范围：x [{String(data.x_min ?? -10)}, {String(data.x_max ?? 10)}]，y [{String(data.y_min ?? -10)}, {String(data.y_max ?? 10)}]，
              采样点数 {String(data.samples ?? 400)}。
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#d7c8ad] bg-white px-4 py-5 text-sm text-[#6b563b]">
            当前还没有可绘制的曲线，请先在上方填写函数或方程。
          </div>
        )}
      </div>,
    );
  }

  if (section.type === "table" || section.type === "chart" || section.type === "figure") {
    rows.push(
      <Field key="source" label="数据/素材路径" value={String(data.source ?? "")} onChange={(value) => onDataChange({ source: value })} />,
    );
  }

  if (section.type === "table") {
    rows.push(
      <Field key="sheet" label="工作表" value={String(data.sheet ?? "")} onChange={(value) => onDataChange({ sheet: value })} />,
      <Field
        key="columns"
        label="显示字段"
        value={tableColumns.join("，")}
        onChange={(value) => onDataChange({ columns: value.split(/[，,]/).map((item) => item.trim()).filter(Boolean) })}
      />,
    );
    if (tableRows.length && tableColumns.length) {
      rows.push(
        <div key="table-preview" className="overflow-hidden rounded-3xl border border-[#dbcdb3] bg-[#fffaf1]">
          <div className="border-b border-[#e7d9c4] px-4 py-3 text-xs uppercase tracking-[0.2em] text-[#8b6a42]">表格预览</div>
          <div className="overflow-auto">
            <table className="min-w-full divide-y divide-[#eadfcf] text-sm">
              <thead className="bg-[#f8f1e5] text-left text-[#6b5434]">
                <tr>
                  {tableColumns.map((column) => (
                    <th key={column} className="px-4 py-3">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2e8d8] bg-white">
                {tableRows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {tableColumns.map((column) => (
                      <td key={`${rowIndex}-${column}`} className="px-4 py-3">
                        {String(row[column] ?? "")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>,
      );
    }
  }

  if (section.type === "chart") {
    rows.push(
      <Field key="chart" label="图表类型" value={String(data.chart_type ?? "bar")} onChange={(value) => onDataChange({ chart_type: value })} />,
      <Field key="x" label="横轴字段" value={String(data.x ?? "")} onChange={(value) => onDataChange({ x: value })} />,
      <Field
        key="y"
        label="纵轴字段"
        value={Array.isArray(data.y) ? data.y.join("，") : ""}
        onChange={(value) => onDataChange({ y: value.split(/[，,]/).map((item) => item.trim()).filter(Boolean) })}
      />,
    );
    if (String(data.image_url ?? "").trim()) {
      rows.push(
        <div key="chart-preview" className="space-y-2 rounded-3xl border border-[#dbcdb3] bg-[#fffaf1] p-4">
          <span className="text-xs uppercase tracking-[0.2em] text-[#8b6a42]">图表预览</span>
          <img
            src={String(data.image_url)}
            alt="图表模块预览"
            className="max-h-[260px] w-full rounded-2xl border border-[#e4d7c2] bg-white object-contain p-3"
          />
        </div>,
      );
    }
  }

  if (section.type === "topology") {
    rows.push(
      <TopologyCanvasEditor
        key="topology-canvas"
        nodes={topologyNodes}
        edges={topologyEdges}
        onNodesChange={(nodes) =>
          onDataChange({
            ...data,
            nodes,
          })
        }
        onEdgesChange={(edges) =>
          onDataChange({
            ...data,
            edges,
          })
        }
      />,
      <Field
        key="topology-nodes"
        label="节点列表"
        textarea
        value={serializeTopologyNodes(topologyNodes)}
        onChange={(value) =>
          onDataChange({
            ...data,
            nodes: parseTopologyNodes(value),
          })
        }
      />,
      <Field
        key="topology-edges"
        label="连线列表"
        textarea
        value={serializeTopologyEdges(topologyEdges)}
        onChange={(value) =>
          onDataChange({
            ...data,
            edges: parseTopologyEdges(value),
          })
        }
      />,
      <div key="topology-hint" className="rounded-3xl border border-[#dbcdb3] bg-[#fffaf1] px-5 py-4 text-sm leading-7 text-[#6b563b]">
        节点每行格式：`节点ID|显示名称|类型|X|Y`，例如：`core|核心系统|service|80|60`。连线每行格式：`起点ID|终点ID|说明`，例如：`edge|core|主链路`。
        上方画布编辑会自动同步到这里，若需要批量微调，也可以直接改文本表单作为兜底。
      </div>,
      <TopologyPreview key="topology-preview" nodes={topologyNodes} edges={topologyEdges} />,
    );
  }

  if (section.type === "appendix") {
    rows.push(
      <Field
        key="json"
        label="结构化数据 JSON"
        textarea
        value={JSON.stringify(data, null, 2)}
        onChange={(value) => {
          try {
            onDataChange(JSON.parse(value) as Record<string, unknown>);
          } catch {
            onDataChange({ _draft: value });
          }
        }}
      />,
    );
  }

  return <div className="grid gap-4">{rows}</div>;
}

export function ReferencesPanel({
  section,
  onMetaChange,
  onDataChange,
}: {
  section: ProjectSection | undefined;
  onMetaChange: (payload: Partial<ProjectSection>) => void;
  onDataChange: (payload: Record<string, unknown>) => void;
}) {
  return (
    <div className="space-y-4">
      <Field label="引用模块标题" value={section?.title ?? "参考文献"} onChange={(value) => onMetaChange({ title: value })} />
      <Field
        label="Bib 文件路径"
        value={String(section?.data.bib_source ?? "")}
        onChange={(value) => onDataChange({ bib_source: value })}
      />
      <Field
        label="参考文献条目"
        textarea
        value={
          Array.isArray(section?.data.entries)
            ? section?.data.entries.map((item) => String(item)).join("\n")
            : String(section?.data.entries_text ?? "")
        }
        onChange={(value) =>
          onDataChange({
            entries: value
              .split(/\r?\n/)
              .map((item) => item.trim())
              .filter(Boolean),
            entries_text: value,
          })
        }
      />
      <div className="rounded-2xl bg-[#f8f1e5] px-4 py-3 text-sm leading-7 text-[#5f4d37]">
        正文中可直接写入 `[1]`、`[2]` 这类引用序号。这里每行填写一条参考文献，导出时会自动排成对应编号格式。
      </div>
      <Field
        label="引用样式"
        value={String(section?.data.style ?? "gbt7714")}
        onChange={(value) => onDataChange({ style: value })}
      />
    </div>
  );
}

export function DataSourceQuickForm({
  source,
  chartType,
  sheetName,
  sheetNames,
  onSourceChange,
  onChartTypeChange,
  onSheetNameChange,
}: {
  source: string;
  chartType: string;
  sheetName?: string;
  sheetNames?: string[];
  onSourceChange: (value: string) => void;
  onChartTypeChange: (value: string) => void;
  onSheetNameChange?: (value: string) => void;
}) {
  return (
    <div className="grid gap-4 rounded-[28px] border border-[#dacdb4] bg-white/85 p-6 shadow-[0_18px_60px_rgba(78,55,26,0.08)] md:grid-cols-2">
      <Field label="数据文件路径" value={source} onChange={onSourceChange} />
      <label className="space-y-2">
        <span className="text-xs uppercase tracking-[0.2em] text-[#8b6a42]">图表类型</span>
        <select
          value={chartType}
          onChange={(event) => onChartTypeChange(event.target.value)}
          className="w-full rounded-2xl border border-[#dbcdb3] bg-[#fffcf6] px-4 py-3 text-sm text-[#342718] outline-none transition focus:border-[#7c5c36] focus:ring-2 focus:ring-[#d6bc91]"
        >
          <option value="bar">柱状图</option>
          <option value="line">折线图</option>
          <option value="pie">饼图</option>
          <option value="scatter">散点图</option>
        </select>
      </label>
      {sheetNames?.length ? (
        <label className="space-y-2 md:col-span-2">
          <span className="text-xs uppercase tracking-[0.2em] text-[#8b6a42]">工作表</span>
          <select
            value={sheetName ?? ""}
            onChange={(event) => onSheetNameChange?.(event.target.value)}
            className="w-full rounded-2xl border border-[#dbcdb3] bg-[#fffcf6] px-4 py-3 text-sm text-[#342718] outline-none transition focus:border-[#7c5c36] focus:ring-2 focus:ring-[#d6bc91]"
          >
            {sheetNames.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
      ) : null}
    </div>
  );
}
