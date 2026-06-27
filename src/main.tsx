import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { WorkbenchThemeProvider } from "@/components/workbench/WorkbenchThemeProvider";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <WorkbenchThemeProvider>
      <App />
    </WorkbenchThemeProvider>
  </StrictMode>,
);
