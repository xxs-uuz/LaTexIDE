import { AlertTriangle, ArrowRight, CheckCircle2, Download, FolderOpen, RefreshCw, Settings2, Wrench } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { WorkbenchLayout } from "@/components/workbench/WorkbenchLayout";
import {
  getRuntimeEnvironmentStatus,
  isDesktopRuntime,
  markDesktopGuideComplete,
  openDesktopExternal,
  openDesktopPath,
  refreshRuntimeEnvironmentStatus,
  type RuntimeEnvironmentDependencyStatus,
  type RuntimeEnvironmentStatus,
} from "@/utils/runtime";

function DependencyCard({
  title,
  status,
  recommendedUrl,
  recommendedLabel,
}: {
  title: string;
  status: RuntimeEnvironmentDependencyStatus;
  recommendedUrl: string;
  recommendedLabel: string;
}) {
  const detected = status.detected;

  return (
    <section className="wb-card rounded-2xl p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="wb-text-dim text-xs uppercase tracking-[0.22em]">运行环境</div>
          <div className="wb-text-strong mt-2 text-xl font-semibold">{title}</div>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs ${detected ? "wb-button-primary" : "wb-button-danger"}`}>
          {detected ? "已就绪" : status.required ? "必需" : "可选"}
        </span>
      </div>

      <div className="wb-text-muted mt-4 text-sm leading-7">
        {detected ? "已检测到可用路径，当前组件可以直接被工作台使用。" : status.requirement}
      </div>

      <div className="wb-inline-card mt-5 rounded-xl p-4 text-sm leading-7">
        <div className="wb-text-dim text-xs uppercase tracking-[0.18em]">当前路径</div>
        <div className="wb-text-strong mt-2 break-all">{detected ? status.path : "当前未检测到可用路径"}</div>
        {status.lastError ? <div className="wb-callout-error mt-4 rounded-xl px-4 py-3 text-xs leading-6">{status.lastError}</div> : null}
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => void openDesktopExternal(status.downloadUrl || recommendedUrl)}
          className="wb-button-primary inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"
        >
          <Download size={15} />
          {recommendedLabel}
        </button>
        <button
          type="button"
          onClick={() => void openDesktopExternal(recommendedUrl)}
          className="wb-button inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"
        >
          <Wrench size={15} />
          查看安装说明
        </button>
      </div>

      <div className="wb-text-dim mt-4 text-xs leading-6">也可以通过环境变量 `{status.envVar}` 手动指定安装路径。</div>
    </section>
  );
}

function buildChecklist(status: RuntimeEnvironmentStatus | null) {
  if (!status) {
    return [
      "当前未检测到桌面运行时注入，环境引导页仅在 Electron 桌面版中可用。",
      "如果你现在是浏览器模式，请改用桌面安装包启动。",
    ];
  }

  const items = [
    status.python.detected ? "Python 已就绪，可启动本地后端。" : "安装 Python 3.11 及以上版本，并补齐 `requirements.txt` 依赖。",
    status.xelatex.detected ? "XeLaTeX 已就绪，可用于 PDF 导出。" : "安装 MiKTeX 或 TeX Live，启用 `xelatex` 命令。",
    "如系统中存在多个版本，可使用环境变量手动指定路径。",
  ];
  return items;
}

export default function EnvironmentSetupPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<RuntimeEnvironmentStatus | null>(() => getRuntimeEnvironmentStatus());
  const [refreshing, setRefreshing] = useState(false);
  const checklist = useMemo(() => buildChecklist(status), [status]);
  const backendReady = Boolean(status?.backendReady);
  const desktopAvailable = isDesktopRuntime();

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const nextStatus = await refreshRuntimeEnvironmentStatus();
      setStatus(nextStatus);
    } finally {
      setRefreshing(false);
    }
  };

  const handleContinue = async () => {
    await markDesktopGuideComplete();
    navigate("/", { replace: true });
  };

  return (
    <WorkbenchLayout
      title="TexProject"
      subtitle="环境准备"
      activityItems={[
        { id: "setup", label: "安装向导", active: true, icon: <Wrench size={20} /> },
        { id: "settings", label: "设置", icon: <Settings2 size={20} />, onClick: () => navigate("/settings/view", { state: { from: "/setup" } }) },
      ]}
      sidebarTitle="准备步骤"
      sidebar={
        <div className="space-y-4">
          <div className="wb-inline-card rounded-2xl p-4">
            <div className="wb-text-dim text-xs uppercase tracking-[0.22em]">状态</div>
            <div className="wb-text-strong mt-3 text-lg font-semibold">{backendReady ? "核心运行环境已就绪" : "需要先完成环境安装"}</div>
            <div className="wb-text-muted mt-3 text-sm leading-7">
              {backendReady ? "可以进入工作台继续编辑项目。XeLaTeX 若缺失，仍可先进行编辑与保存。" : "当前缺少 Python 或其必需依赖，工作台会先停留在安装向导。"}
            </div>
          </div>
          <div className="wb-inline-card rounded-2xl p-4">
            <div className="wb-text-dim text-xs uppercase tracking-[0.22em]">检查清单</div>
            <div className="mt-3 space-y-3">
              {checklist.map((item) => (
                <div key={item} className="wb-text-muted flex items-start gap-3 text-sm leading-7">
                  <CheckCircle2 size={16} className="mt-1 shrink-0 wb-accent" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
          {status ? (
            <div className="wb-inline-card rounded-2xl p-4">
              <div className="wb-text-dim text-xs uppercase tracking-[0.22em]">工作区</div>
              <div className="wb-text-strong mt-3 break-all text-sm">{status.workspaceRoot}</div>
              <button
                type="button"
                onClick={() => void openDesktopPath(status.workspaceRoot)}
                className="wb-button mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"
              >
                <FolderOpen size={15} />
                打开工作区目录
              </button>
            </div>
          ) : null}
        </div>
      }
      toolbar={
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="wb-button inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw size={16} />
            {refreshing ? "检测中..." : "重新检测环境"}
          </button>
          {backendReady ? (
            <button type="button" onClick={() => void handleContinue()} className="wb-button-primary inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm">
              进入工作台
              <ArrowRight size={16} />
            </button>
          ) : null}
        </div>
      }
      statusBar={
        <>
          <span>环境准备</span>
          <span>{backendReady ? "可进入工作台" : "等待安装完成"}</span>
          <span>{desktopAvailable ? "桌面版" : "未检测到桌面 API"}</span>
        </>
      }
    >
      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="wb-card rounded-2xl p-8">
          <div className="max-w-3xl">
            <div className="wb-text-dim text-xs uppercase tracking-[0.32em]">首次启动</div>
            <h2 className="wb-text-strong mt-4 text-4xl font-semibold leading-tight">桌面运行环境准备向导</h2>
            <div className="wb-text-muted mt-5 text-sm leading-8">
              TexProject 桌面版依赖本机 Python 启动本地后端，并使用 XeLaTeX 生成 PDF。这个向导会显示当前检测结果，并提供安装入口与重试操作。
            </div>
          </div>

          {status?.warnings?.length ? (
            <div className="wb-callout rounded-2xl mt-8 flex gap-3 px-5 py-4 text-sm leading-7">
              <AlertTriangle size={18} className="mt-1 shrink-0" />
              <div className="space-y-2">
                {status.warnings.map((warning) => (
                  <div key={warning}>{warning}</div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-8 grid gap-4">
            <DependencyCard
              title="Python"
              status={
                status?.python ?? {
                  detected: false,
                  path: "",
                  requirement: "请在桌面版中查看 Python 检测状态。",
                  envVar: "TEXPROJECT_PYTHON_EXECUTABLE",
                  required: true,
                }
              }
              recommendedUrl="https://www.python.org/downloads/windows/"
              recommendedLabel="下载安装 Python"
            />
            <DependencyCard
              title="XeLaTeX"
              status={
                status?.xelatex ?? {
                  detected: false,
                  path: "",
                  requirement: "请在桌面版中查看 XeLaTeX 检测状态。",
                  envVar: "TEXPROJECT_XELATEX_EXECUTABLE",
                  required: false,
                }
              }
              recommendedUrl="https://www.tug.org/texlive/windows.html"
              recommendedLabel="下载安装 XeLaTeX 发行版"
            />
          </div>
        </section>

        <section className="space-y-6">
          <div className="wb-card rounded-2xl p-6">
            <div className="wb-text-dim text-xs uppercase tracking-[0.22em]">建议流程</div>
            <div className="wb-text-strong mt-2 text-xl font-semibold">如何完成安装</div>
            <div className="mt-4 space-y-4">
              {[
                "先安装 Python 3.11+，并确认安装时勾选加入 PATH。",
                "完成 Python 安装后重新打开 TexProject 或点击“重新检测环境”。",
                "如需导出 PDF，再安装 MiKTeX 或 TeX Live，并确保 `xelatex` 命令可用。",
                "若你已手动安装到自定义位置，可通过环境变量指定具体可执行文件。",
              ].map((item, index) => (
                <div key={item} className="wb-inline-card flex items-start gap-4 rounded-xl p-4">
                  <div className="wb-chip flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm">{index + 1}</div>
                  <div className="wb-text-muted text-sm leading-7">{item}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="wb-card rounded-2xl p-6">
            <div className="wb-text-dim text-xs uppercase tracking-[0.22em]">补充说明</div>
            <div className="wb-text-muted mt-3 text-sm leading-7">
              当前版本已经把安装准备收敛为桌面工作台的一部分。后续我可以继续把这一步再升级成更完整的安装器流程，例如安装包内增加依赖探测、下载中转和安装结果回填。
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate("/settings/view", { state: { from: "/setup" } })}
                className="wb-button inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"
              >
                <Settings2 size={16} />
                打开环境设置
              </button>
              {backendReady ? (
                <button type="button" onClick={() => void handleContinue()} className="wb-button-primary inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm">
                  继续进入开始页
                  <ArrowRight size={16} />
                </button>
              ) : null}
            </div>
          </div>
        </section>
      </div>
    </WorkbenchLayout>
  );
}
