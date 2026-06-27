import { contextBridge } from "electron";

function readArgument(prefix) {
  const match = process.argv.find((item) => item.startsWith(prefix));
  return match ? match.slice(prefix.length) : "";
}

contextBridge.exposeInMainWorld("__TEXPROJECT_RUNTIME__", {
  apiBaseUrl: readArgument("--texproject-api-base="),
  workspaceBaseUrl: readArgument("--texproject-workspace-base="),
});
