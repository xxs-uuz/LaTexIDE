import { Palette } from "lucide-react";

import { getWorkbenchThemeOption, workbenchThemeOptions } from "@/components/workbench/workbenchThemes";
import { useWorkbenchPreferences } from "@/hooks/useWorkbenchPreferences";

export function WorkbenchThemePicker() {
  const themeId = useWorkbenchPreferences((state) => state.themeId);
  const setThemeId = useWorkbenchPreferences((state) => state.setThemeId);
  const activeTheme = getWorkbenchThemeOption(themeId);

  return (
    <label className="wb-theme-picker">
      <span className="wb-theme-picker-label">
        <Palette size={15} />
        <span className="hidden xl:inline">主题</span>
      </span>
      <select value={themeId} onChange={(event) => setThemeId(event.target.value as typeof themeId)} className="wb-select">
        {workbenchThemeOptions.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      <span className="wb-theme-picker-hint hidden 2xl:inline">{activeTheme.label}</span>
    </label>
  );
}
