import { create } from "zustand";

export type WorkbenchBottomTab = "problems" | "output";
export type WorkbenchOutputTone = "info" | "success" | "error";

export type WorkbenchOutputEntry = {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  tone: WorkbenchOutputTone;
};

type WorkbenchState = {
  bottomTab: WorkbenchBottomTab;
  outputEntries: WorkbenchOutputEntry[];
  setBottomTab: (tab: WorkbenchBottomTab) => void;
  writeOutput: (title: string, content: string, tone?: WorkbenchOutputTone) => void;
  clearOutput: () => void;
};

function buildOutputEntry(title: string, content: string, tone: WorkbenchOutputTone): WorkbenchOutputEntry {
  const stamp = Date.now();
  return {
    id: `${stamp}-${Math.random().toString(36).slice(2, 8)}`,
    title,
    content,
    createdAt: new Date(stamp).toISOString(),
    tone,
  };
}

export const useWorkbenchStore = create<WorkbenchState>((set) => ({
  bottomTab: "problems",
  outputEntries: [
    buildOutputEntry("输出面板", "这里会显示保存、数据处理和导出的运行结果。", "info"),
  ],
  setBottomTab: (tab) => set(() => ({ bottomTab: tab })),
  writeOutput: (title, content, tone = "info") =>
    set((state) => ({
      bottomTab: "output",
      outputEntries: [buildOutputEntry(title, content, tone), ...state.outputEntries].slice(0, 40),
    })),
  clearOutput: () =>
    set(() => ({
      outputEntries: [buildOutputEntry("输出面板", "输出记录已清空。", "info")],
      bottomTab: "output",
    })),
}));
