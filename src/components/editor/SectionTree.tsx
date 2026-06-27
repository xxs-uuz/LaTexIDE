import { FileCode2, FileSpreadsheet, FileText, FunctionSquare, GitBranchPlus, Image, LibraryBig, Network } from "lucide-react";

import type { BodyChapter, BodyModule } from "@/types/project";

type SectionTreeProps = {
  chapters: BodyChapter[];
  selectedChapterId: string | null;
  selectedModuleId: string | null;
  onSelectChapter: (chapterId: string) => void;
  onSelectModule: (chapterId: string, moduleId: string) => void;
  variant?: "paper" | "workbench";
};

const icons: Record<BodyModule["type"], typeof FileText> = {
  text: FileText,
  table: FileSpreadsheet,
  chart: LibraryBig,
  figure: Image,
  topology: Network,
  formula: FunctionSquare,
  function_plot: FunctionSquare,
  code: FileCode2,
  appendix: GitBranchPlus,
};

export function SectionTree({
  chapters,
  selectedChapterId,
  selectedModuleId,
  onSelectChapter,
  onSelectModule,
  variant = "paper",
}: SectionTreeProps) {
  const moduleCount = chapters.reduce((total, chapter) => total + chapter.modules.length, 0);
  const isWorkbench = variant === "workbench";
  const containerClass = isWorkbench
    ? "wb-inline-card rounded-xl p-4"
    : "rounded-[28px] border border-[#ccbea1] bg-white/80 p-5 shadow-[0_18px_60px_rgba(78,55,26,0.08)]";
  const cardClass = isWorkbench
    ? "wb-subtle-card space-y-2 rounded-xl p-3"
    : "space-y-2 rounded-3xl border border-[#eadcc5] bg-[#fffdf9] p-3";
  const titleClass = isWorkbench ? "wb-text-strong mt-2 text-base font-semibold" : "mt-2 font-serif text-xl text-[#2f2416]";
  const subtitleClass = isWorkbench ? "wb-text-dim text-xs uppercase tracking-[0.22em]" : "text-xs uppercase tracking-[0.28em] text-[#8b6a42]";
  const badgeClass = isWorkbench
    ? "wb-chip rounded-full px-3 py-1 text-xs"
    : "rounded-full bg-[#f7efdf] px-3 py-1 text-xs text-[#6e502d]";

  return (
    <div className={containerClass}>
      <div className="flex items-center justify-between">
        <div>
          <p className={subtitleClass}>正文结构</p>
          <h3 className={titleClass}>章节与模块树</h3>
        </div>
        <span className={badgeClass}>{chapters.length} 章 / {moduleCount} 个模块</span>
      </div>

      <div className="mt-5 space-y-3">
        {chapters.map((chapter, index) => {
          const chapterActive = selectedChapterId === chapter.id && !selectedModuleId;
          return (
            <div key={chapter.id} className={cardClass}>
              <button
                type="button"
                onClick={() => onSelectChapter(chapter.id)}
                className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left transition ${
                  chapterActive
                    ? isWorkbench
                      ? "wb-button-primary shadow-lg"
                      : "bg-[#6f4f2b] text-white shadow-lg"
                    : isWorkbench
                      ? "wb-button"
                      : "bg-[#f7efdf] text-[#4f3d29] hover:bg-[#efe1cb]"
                }`}
              >
                <div>
                  <div className="text-sm font-medium">{chapter.title}</div>
                  <div className={`text-xs ${chapterActive ? (isWorkbench ? "" : "text-[#f4e7d3]") : isWorkbench ? "wb-text-dim" : "text-[#887053]"}`}>第 {index + 1} 章</div>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs ${chapterActive ? "bg-white/15" : isWorkbench ? "wb-chip" : "bg-white text-[#7a6241]"}`}>
                  {chapter.modules.length} 个模块
                </span>
              </button>

              <div className="space-y-2 pl-2">
                {chapter.modules.map((module, moduleIndex) => {
                  const Icon = icons[module.type];
                  const active = selectedModuleId === module.id;
                  return (
                    <button
                      key={module.id}
                      type="button"
                      onClick={() => onSelectModule(chapter.id, module.id)}
                      className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                        active
                        ? isWorkbench
                          ? "wb-button-primary border shadow-lg"
                          : "border-[#6f4f2b] bg-[#6f4f2b] text-white shadow-lg"
                        : isWorkbench
                          ? "wb-button"
                          : "border-[#e5d8c2] bg-white text-[#4f3d29] hover:border-[#bda37a] hover:bg-[#f8f1e5]"
                      }`}
                    >
                      <div className={`rounded-full p-2 ${active ? "bg-white/15" : isWorkbench ? "wb-panel" : "bg-[#f2e7d1]"}`}>
                        <Icon size={16} />
                      </div>
                      <div className="flex-1">
                        <div className="text-sm font-medium">{module.title}</div>
                        <div className={`text-xs ${active ? (isWorkbench ? "" : "text-[#f4e7d3]") : isWorkbench ? "wb-text-dim" : "text-[#887053]"}`}>
                          模块 {moduleIndex + 1} · {module.type}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
