import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { WorkbenchThemeId } from "@/components/workbench/workbenchThemes";

type WorkbenchPreferencesState = {
  themeId: WorkbenchThemeId;
  setThemeId: (themeId: WorkbenchThemeId) => void;
};

export const useWorkbenchPreferences = create<WorkbenchPreferencesState>()(
  persist(
    (set) => ({
      themeId: "vscode-dark",
      setThemeId: (themeId) => set(() => ({ themeId })),
    }),
    {
      name: "texproject-workbench-preferences",
      version: 2,
      partialize: (state) => ({ themeId: state.themeId }),
      migrate: (persistedState) => {
        if (!persistedState || typeof persistedState !== "object") {
          return { themeId: "vscode-dark" };
        }
        const record = persistedState as Partial<WorkbenchPreferencesState>;
        return {
          themeId: record.themeId ?? "vscode-dark",
        };
      },
    },
  ),
);
