import { ArrowLeft, Brush, FolderCog, Package, Palette, PencilRuler, Search, Settings2 } from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import { WorkbenchLayout } from "@/components/workbench/WorkbenchLayout";
import { getWorkbenchThemeOption, workbenchThemeOptions, type WorkbenchThemeId } from "@/components/workbench/workbenchThemes";
import { useWorkbenchPreferences } from "@/hooks/useWorkbenchPreferences";
import { getRuntimeEnvironmentStatus } from "@/utils/runtime";

const sections = [
  { id: "view", label: "视图", description: "主题、颜色和界面观感", icon: <Palette size={16} /> },
  { id: "editor", label: "编辑", description: "后续预留给编辑器偏好", icon: <PencilRuler size={16} /> },
  { id: "workspace", label: "工作区", description: "后续预留给项目与面板偏好", icon: <FolderCog size={16} /> },
  { id: "export", label: "导出", description: "后续预留给编译与打包偏好", icon: <Package size={16} /> },
] as const;

const sectionGroups = [
  { label: "环境", items: ["view", "editor"] as const },
  { label: "项目", items: ["workspace", "export"] as const },
] as const;

type SettingsSectionId = (typeof sections)[number]["id"];

function isSettingsSection(value: string | undefined): value is SettingsSectionId {
  return sections.some((section) => section.id === value);
}

function ThemePreview({ themeId }: { themeId: WorkbenchThemeId }) {
  return (
    <div data-workbench-theme={themeId} className="rounded-2xl border p-4" aria-hidden="true">
      <div className="wb-shell overflow-hidden rounded-xl border">
        <div className="wb-header flex items-center justify-between gap-3 border-b px-3 py-2">
          <div className="wb-text-strong text-xs">TexProject</div>
          <div className="wb-chip rounded-full px-2 py-0.5 text-[10px]">预览</div>
        </div>
        <div className="flex min-h-[110px]">
          <div className="wb-activity-bar flex w-12 flex-col items-center gap-2 border-r px-1 py-2">
            <div className="wb-panel h-7 w-7 rounded-md" />
              <div className="wb-activity-button-active h-7 w-7 rounded-md" />
          </div>
          <div className="wb-sidebar flex w-28 flex-col border-r p-2">
            <div className="wb-text-dim text-[10px] uppercase">资源</div>
            <div className="wb-subtle-card wb-text-strong mt-2 rounded-md px-2 py-1 text-[10px]">项目</div>
            <div className="wb-subtle-card wb-text-muted mt-2 rounded-md px-2 py-1 text-[10px]">设置</div>
          </div>
          <div className="wb-main min-w-0 flex-1 p-2">
            <div className="wb-card rounded-md p-2">
              <div className="wb-text-strong text-[10px]">工作台主区</div>
              <div className="wb-text-muted mt-1 text-[10px]">用于预览主题整体色调。</div>
            </div>
            <div className="wb-statusbar mt-2 rounded-md px-2 py-1 text-[10px]">状态栏</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ViewSettingsSection() {
  const navigate = useNavigate();
  const location = useLocation();
  const themeId = useWorkbenchPreferences((state) => state.themeId);
  const setThemeId = useWorkbenchPreferences((state) => state.setThemeId);
  const activeTheme = getWorkbenchThemeOption(themeId);
  const [themeQuery, setThemeQuery] = useState("");
  const environmentStatus = getRuntimeEnvironmentStatus();

  const filteredThemes = workbenchThemeOptions.filter((option) => {
    const keyword = themeQuery.trim().toLowerCase();
    if (!keyword) {
      return true;
    }
    return `${option.label} ${option.description}`.toLowerCase().includes(keyword);
  });

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="min-w-0 space-y-4">
        <div className="wb-card rounded-md p-6">
          <div className="flex items-center gap-3">
            <div className="wb-panel wb-accent rounded-xl p-3">
              <Brush size={18} />
            </div>
            <div>
              <div className="wb-text-dim text-xs uppercase tracking-[0.2em]">选项 - 视图</div>
              <div className="wb-text-strong mt-1 text-xl font-semibold">环境与主题</div>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <label className="wb-inline-card flex min-w-0 flex-1 items-center gap-3 rounded-md px-4 py-3">
              <Search size={16} className="wb-text-dim" />
              <input
                value={themeQuery}
                onChange={(event) => setThemeQuery(event.target.value)}
                placeholder="搜索主题"
                className="wb-input min-w-0 flex-1 border-0 bg-transparent text-sm"
              />
            </label>
            <div className="wb-chip rounded-full px-3 py-2 text-xs">{filteredThemes.length} 个可用主题</div>
          </div>
        </div>

        <div className="wb-card rounded-md p-6">
          <div className="wb-text-dim text-xs uppercase tracking-[0.2em]">选项组</div>
          <div className="wb-text-strong mt-2 text-lg font-semibold">环境检测</div>
          <div className="wb-text-muted mt-2 text-sm leading-7">
            TexProject 会在启动时自动检测系统里已安装的 Python 与 XeLaTeX，并优先对接可用路径。若安装了多个版本，也可以通过环境变量手动指定。
          </div>
          <div className="mt-4">
            <button
              type="button"
              onClick={() => navigate("/setup", { state: { from: location.pathname } })}
              className="wb-button rounded-full px-4 py-2 text-sm"
            >
              打开安装向导
            </button>
          </div>
          <div className="mt-5 grid gap-3">
            {environmentStatus ? (
              <>
                {[
                  { key: "python", label: "Python", status: environmentStatus.python },
                  { key: "xelatex", label: "XeLaTeX", status: environmentStatus.xelatex },
                ].map((item) => (
                  <div key={item.key} className="wb-inline-card rounded-md px-4 py-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="wb-text-strong text-sm font-semibold">{item.label}</div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs ${item.status.detected ? "wb-button-primary" : "wb-button"}`}
                      >
                        {item.status.detected ? "已检测到" : "未检测到"}
                      </span>
                    </div>
                    <div className="wb-text-muted mt-3 text-xs leading-6 break-all">
                      当前路径：{item.status.detected ? item.status.path : "当前未发现可用路径"}
                    </div>
                    <div className="wb-text-muted mt-2 text-xs leading-6">{item.status.requirement}</div>
                    <div className="wb-text-dim mt-2 text-[11px] leading-6">手动指定变量：{item.status.envVar}</div>
                  </div>
                ))}
              </>
            ) : (
              <div className="wb-inline-card wb-text-muted rounded-md px-4 py-4 text-sm leading-7">
                当前运行环境信息尚未注入。桌面版启动后会在这里展示自动检测到的 Python 与 XeLaTeX 路径。
              </div>
            )}
          </div>
        </div>

        <div className="wb-card rounded-md p-6">
          <div className="wb-text-dim text-xs uppercase tracking-[0.2em]">选项组</div>
          <div className="wb-text-strong mt-2 text-lg font-semibold">主题方案</div>
          <div className="wb-text-muted mt-2 text-sm leading-7">选择一套工作台主题。当前提供深色、亮色、粉色和绿色等预设配色方案。</div>
          <div className="mt-5 space-y-3">
            {filteredThemes.map((option) => {
              const selected = option.id === themeId;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setThemeId(option.id)}
                  className={`flex w-full items-start gap-4 rounded-md border px-4 py-4 text-left transition ${selected ? "wb-button-primary shadow-lg" : "wb-button"}`}
                >
                  <span className={`mt-1 inline-flex h-4 w-4 shrink-0 rounded-full border ${selected ? "border-white bg-white" : "border-current bg-transparent"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{option.label}</span>
                    <span className={`mt-1 block text-xs leading-6 ${selected ? "text-white/88" : "wb-text-muted"}`}>{option.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <aside className="min-w-0 space-y-4">
        <div className="wb-card rounded-md p-6">
          <div className="wb-text-dim text-xs uppercase tracking-[0.2em]">当前选项</div>
          <div className="wb-text-strong mt-2 text-lg font-semibold">{activeTheme.label}</div>
          <div className="wb-text-muted mt-2 text-sm leading-7">{activeTheme.description}</div>
        </div>
        <div className="wb-card rounded-md p-6">
          <div className="wb-text-dim text-xs uppercase tracking-[0.2em]">预览</div>
          <div className="mt-4">
            <ThemePreview themeId={themeId} />
          </div>
        </div>
        <div className="wb-card rounded-md p-6">
          <div className="wb-text-dim text-xs uppercase tracking-[0.2em]">说明</div>
          <div className="wb-text-muted mt-3 text-sm leading-7">
            视图页现在同时承载主题与环境检测说明。后续其余设置项会继续按“选项”窗口的结构补充到对应分类中。
          </div>
        </div>
      </aside>
    </div>
  );
}

function PlaceholderSettingsSection({ title, description }: { title: string; description: string }) {
  return (
    <div className="wb-card rounded-md p-6">
      <div className="wb-text-dim text-xs uppercase tracking-[0.2em]">选项预留区</div>
      <div className="wb-text-strong mt-2 text-xl font-semibold">{title}</div>
      <div className="wb-text-muted mt-3 text-sm leading-7">{description}</div>
      <div className="wb-inline-card wb-text-dim mt-5 rounded-md border border-dashed px-4 py-5 text-sm leading-7">
        当前先不实现这里的具体设置，只保留稳定的前端结构，后续可继续加入更多选项而不改导航骨架。
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams<{ section?: string }>();
  const currentSection = isSettingsSection(params.section) ? params.section : "view";
  const fromPath = typeof location.state === "object" && location.state && "from" in location.state ? String(location.state.from || "/") : "/";

  const sectionMeta = sections.find((item) => item.id === currentSection) ?? sections[0];

  const sidebar = (
    <div className="space-y-3">
      {sectionGroups.map((group) => (
        <div key={group.label} className="space-y-2">
          <div className="wb-text-dim px-2 text-[11px] uppercase tracking-[0.22em]">{group.label}</div>
          {group.items.map((sectionId) => {
            const section = sections.find((item) => item.id === sectionId)!;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => navigate(`/settings/${section.id}`, { state: { from: fromPath } })}
                className={`flex w-full items-start gap-3 rounded-md px-4 py-3 text-left transition ${
                  currentSection === section.id ? "wb-button-primary shadow-lg" : "wb-button"
                }`}
              >
                <span className="mt-0.5 shrink-0">{section.icon}</span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{section.label}</span>
                  <span className={`mt-1 block text-xs leading-6 ${currentSection === section.id ? "text-white/88" : "wb-text-muted"}`}>{section.description}</span>
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );

  return (
    <WorkbenchLayout
      title="选项"
      subtitle={`当前分组：${sectionMeta.label}`}
      activityItems={[
        { id: "home", label: "开始页", icon: <Settings2 size={20} />, onClick: () => navigate("/") },
        { id: "settings", label: "设置", icon: <Palette size={20} />, active: true, onClick: () => navigate(`/settings/${currentSection}`, { state: { from: fromPath } }) },
      ]}
      sidebarTitle="选项类别"
      sidebar={sidebar}
      toolbar={
        <button type="button" onClick={() => navigate(fromPath)} className="wb-button inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm">
          <ArrowLeft size={16} />
          返回
        </button>
      }
      statusBar={
        <>
          <span>设置</span>
          <span>{sectionMeta.label}</span>
          <span>{fromPath.startsWith("/projects/") ? "返回项目工作台" : "返回开始页"}</span>
        </>
      }
    >
      {currentSection === "view" ? (
        <ViewSettingsSection />
      ) : currentSection === "editor" ? (
        <PlaceholderSettingsSection title="编辑设置" description="这里会预留给正文编辑器、章节树、快捷键和编辑辅助等设置。" />
      ) : currentSection === "workspace" ? (
        <PlaceholderSettingsSection title="工作区设置" description="这里会预留给工作区路径、面板布局、历史记录和资源管理器偏好。" />
      ) : (
        <PlaceholderSettingsSection title="导出设置" description="这里会预留给编译方式、输出格式、导出目录和打包策略等设置。" />
      )}
    </WorkbenchLayout>
  );
}
