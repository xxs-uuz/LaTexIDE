import { type PropsWithChildren, useEffect } from "react";

import { useWorkbenchPreferences } from "@/hooks/useWorkbenchPreferences";

export function WorkbenchThemeProvider({ children }: PropsWithChildren) {
  const themeId = useWorkbenchPreferences((state) => state.themeId);

  useEffect(() => {
    document.documentElement.dataset.workbenchTheme = themeId;
    document.body.dataset.workbenchTheme = themeId;
  }, [themeId]);

  return <>{children}</>;
}
