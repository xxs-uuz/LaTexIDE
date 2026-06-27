const { contextBridge, ipcRenderer } = require("electron");

function readArgument(prefix) {
  const match = process.argv.find((item) => item.startsWith(prefix));
  return match ? match.slice(prefix.length) : "";
}

function readJsonArgument(prefix) {
  const raw = readArgument(prefix);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(decodeURIComponent(raw));
  } catch {
    return null;
  }
}

contextBridge.exposeInMainWorld("__TEXPROJECT_RUNTIME__", {
  apiBaseUrl: readArgument("--texproject-api-base="),
  workspaceBaseUrl: readArgument("--texproject-workspace-base="),
  environmentStatus: readJsonArgument("--texproject-environment-status="),
  desktop: {
    getRuntimeStatus: () => ipcRenderer.invoke("texproject:get-runtime-status"),
    refreshRuntimeStatus: () => ipcRenderer.invoke("texproject:refresh-runtime-status"),
    openExternal: (url) => ipcRenderer.invoke("texproject:open-external", url),
    openPath: (targetPath) => ipcRenderer.invoke("texproject:open-path", targetPath),
    markGuideComplete: () => ipcRenderer.invoke("texproject:mark-guide-complete"),
  },
});
