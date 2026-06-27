import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync } from "node:child_process";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const apiPort = Number(process.env.TEXPROJECT_DESKTOP_API_PORT || 18423);
const devServerUrl = process.env.TEXPROJECT_DESKTOP_DEV_URL || "http://127.0.0.1:5173";

let backendProcess = null;
let frontendProcess = null;
let desktopDependencies = null;

const requiredPythonModules = ["fastapi", "uvicorn", "jinja2", "matplotlib", "openpyxl", "multipart"];

function getWorkspaceRoot() {
  return path.join(app.getPath("userData"), "workspace", "projects");
}

function getBackendCwd() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "app.asar.unpacked");
  }
  return projectRoot;
}

function getRendererEntry() {
  if (app.isPackaged) {
    return path.join(app.getAppPath(), "dist", "index.html");
  }
  return devServerUrl;
}

function getNpmCommand() {
  return process.platform === "win32" ? "npm.cmd" : "npm";
}

function fileExists(filePath) {
  return Boolean(filePath) && fs.existsSync(filePath);
}

function isInsidePath(targetPath, parentPath) {
  const relative = path.relative(parentPath, targetPath);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function normalizeCandidate(candidate) {
  return candidate.trim().replace(/^"(.*)"$/, "$1");
}

function dedupeCandidates(candidates) {
  return [...new Set(candidates.map(normalizeCandidate).filter(Boolean))];
}

function collectCommandCandidates(commandName, extraCandidates = []) {
  const candidates = [...extraCandidates];
  if (process.platform === "win32") {
    const result = spawnSync("where.exe", [commandName], {
      encoding: "utf-8",
      windowsHide: true,
      shell: false,
    });
    if (!result.error && result.status === 0) {
      candidates.push(...result.stdout.split(/\r?\n/));
    }
  } else {
    const result = spawnSync("which", ["-a", commandName], {
      encoding: "utf-8",
      windowsHide: true,
      shell: false,
    });
    if (!result.error && result.status === 0) {
      candidates.push(...result.stdout.split(/\r?\n/));
    }
  }
  return dedupeCandidates(candidates);
}

function getCommonPythonCandidates() {
  const localAppData = process.env.LOCALAPPDATA || "";
  const userProfile = process.env.USERPROFILE || "";
  return [
    process.env.TEXPROJECT_PYTHON_EXECUTABLE || "",
    "python",
    path.join(localAppData, "Programs", "Python", "Python312", "python.exe"),
    path.join(localAppData, "Programs", "Python", "Python311", "python.exe"),
    path.join(userProfile, "AppData", "Local", "Programs", "Python", "Python312", "python.exe"),
    path.join(userProfile, "AppData", "Local", "Programs", "Python", "Python311", "python.exe"),
    "C:\\Python312\\python.exe",
    "C:\\Python311\\python.exe",
    "D:\\python\\python.exe",
    "D:\\python1\\python.exe",
    "D:\\newpython\\python.exe",
  ];
}

function getCommonXeLaTeXCandidates() {
  const programFiles = process.env.ProgramFiles || "C:\\Program Files";
  const localAppData = process.env.LOCALAPPDATA || "";
  return [
    process.env.TEXPROJECT_XELATEX_EXECUTABLE || "",
    "xelatex",
    path.join(programFiles, "MiKTeX", "miktex", "bin", "x64", "xelatex.exe"),
    path.join(programFiles, "MiKTeX", "miktex", "bin", "xelatex.exe"),
    path.join(localAppData, "Programs", "MiKTeX", "miktex", "bin", "x64", "xelatex.exe"),
    "C:\\texlive\\2025\\bin\\windows\\xelatex.exe",
    "C:\\texlive\\2024\\bin\\windows\\xelatex.exe",
    "D:\\texlive\\2025\\bin\\windows\\xelatex.exe",
    "D:\\texlive\\2024\\bin\\windows\\xelatex.exe",
    "D:\\miktex\\miktex\\bin\\x64\\xelatex.exe",
  ];
}

function isIgnoredPythonCandidate(candidate) {
  if (!candidate) {
    return true;
  }
  if (/WindowsApps[\\/]+python(?:\.exe)?$/i.test(candidate)) {
    return true;
  }
  return path.isAbsolute(candidate) && isInsidePath(path.resolve(candidate), path.join(projectRoot, "build-resources"));
}

function isIgnoredXeLaTeXCandidate(candidate) {
  if (!candidate) {
    return true;
  }
  return path.isAbsolute(candidate) && isInsidePath(path.resolve(candidate), path.join(projectRoot, "build-resources"));
}

function validatePythonExecutable(candidate) {
  if (path.isAbsolute(candidate) && !fileExists(candidate)) {
    return { ok: false, reason: "路径不存在。" };
  }
  const validationCode = [
    "import sys",
    ...requiredPythonModules.map((name) => `import ${name}`),
    "print(sys.executable)",
  ].join(";");
  const result = spawnSync(candidate, ["-c", validationCode], {
    encoding: "utf-8",
    windowsHide: true,
    shell: false,
  });
  if (result.error) {
    return { ok: false, reason: result.error.message };
  }
  if (result.status !== 0) {
    return { ok: false, reason: (result.stderr || result.stdout || "校验失败。").trim() };
  }
  const resolvedPath = result.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .at(-1);
  return {
    ok: true,
    resolvedPath: resolvedPath || candidate,
  };
}

function validateXeLaTeXExecutable(candidate) {
  if (path.isAbsolute(candidate) && !fileExists(candidate)) {
    return { ok: false, reason: "路径不存在。" };
  }
  const result = spawnSync(candidate, ["--version"], {
    encoding: "utf-8",
    windowsHide: true,
    shell: false,
  });
  if (result.error) {
    return { ok: false, reason: result.error.message };
  }
  if (result.status !== 0) {
    return { ok: false, reason: (result.stderr || result.stdout || "校验失败。").trim() };
  }
  return { ok: true, resolvedPath: candidate };
}

function detectPythonExecutable() {
  const candidates = collectCommandCandidates("python", getCommonPythonCandidates()).filter((candidate) => !isIgnoredPythonCandidate(candidate));
  let lastFailure = "";
  for (const candidate of candidates) {
    const validation = validatePythonExecutable(candidate);
    if (validation.ok) {
      return {
        detected: true,
        path: validation.resolvedPath || candidate,
        lastError: "",
      };
    }
    lastFailure = validation.reason || lastFailure;
  }
  return {
    detected: false,
    path: "",
    lastError: [
      "未检测到可用的 Python 运行环境，或当前 Python 缺少 TexProject 所需依赖。",
      "请先安装 Python 3.11 或更高版本，并执行 `pip install -r requirements.txt`。",
      "也可以手动设置环境变量 `TEXPROJECT_PYTHON_EXECUTABLE` 指向可用的 python.exe。",
      lastFailure ? `最近一次校验信息：${lastFailure}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

function detectXeLaTeXExecutable() {
  const candidates = collectCommandCandidates("xelatex", getCommonXeLaTeXCandidates()).filter((candidate) => !isIgnoredXeLaTeXCandidate(candidate));
  let lastFailure = "";
  for (const candidate of candidates) {
    const validation = validateXeLaTeXExecutable(candidate);
    if (validation.ok) {
      return {
        detected: true,
        path: validation.resolvedPath || candidate,
        lastError: "",
      };
    }
    lastFailure = validation.reason || lastFailure;
  }
  return {
    detected: false,
    path: "",
    lastError: lastFailure,
  };
}

function resolveDesktopDependencies() {
  const python = detectPythonExecutable();
  const xelatex = detectXeLaTeXExecutable();
  const warnings = [];

  if (!python.detected) {
    warnings.push("当前未检测到可用的 Python，安装向导会继续引导你完成运行环境准备。");
  }

  if (!xelatex.detected) {
    warnings.push(
      [
        "未检测到可用的 XeLaTeX。",
        "你仍然可以编辑和保存项目，但 PDF 导出当前不可用。",
        "请安装 TeX Live 或 MiKTeX，并确保 `xelatex` 可执行；也可以设置 `TEXPROJECT_XELATEX_EXECUTABLE` 指向具体路径。",
      ].join("\n"),
    );
  }

  return {
    pythonExecutable: python.path,
    pythonDetected: python.detected,
    pythonError: python.lastError,
    xelatexExecutable: xelatex.path,
    xelatexDetected: xelatex.detected,
    xelatexError: xelatex.lastError,
    backendReady: python.detected,
    warnings,
  };
}

function buildEnvironmentStatus(dependencies) {
  return {
    detectionMode: "auto",
    backendReady: dependencies.backendReady,
    workspaceRoot: getWorkspaceRoot(),
    warnings: dependencies.warnings,
    guideCompleted: hasShownEnvironmentGuide(),
    python: {
      detected: dependencies.pythonDetected,
      path: dependencies.pythonExecutable,
      requirement: "Python 3.11+，并已执行 `pip install -r requirements.txt`。",
      envVar: "TEXPROJECT_PYTHON_EXECUTABLE",
      required: true,
      lastError: dependencies.pythonError,
      downloadUrl: "https://www.python.org/downloads/windows/",
    },
    xelatex: {
      detected: dependencies.xelatexDetected,
      path: dependencies.xelatexExecutable,
      requirement: "安装 TeX Live 或 MiKTeX，并确保 `xelatex` 可执行。",
      envVar: "TEXPROJECT_XELATEX_EXECUTABLE",
      required: false,
      lastError: dependencies.xelatexError,
      downloadUrl: "https://miktex.org/download",
    },
  };
}

function getEnvironmentGuideFlagPath() {
  return path.join(app.getPath("userData"), "state", "environment-guide.json");
}

function hasShownEnvironmentGuide() {
  return fs.existsSync(getEnvironmentGuideFlagPath());
}

function markEnvironmentGuideShown() {
  const flagPath = getEnvironmentGuideFlagPath();
  fs.mkdirSync(path.dirname(flagPath), { recursive: true });
  fs.writeFileSync(flagPath, JSON.stringify({ shownAt: new Date().toISOString() }, null, 2), "utf-8");
}

function formatEnvironmentSummaryLines(dependencies) {
  return [
    `Python：${dependencies.pythonExecutable || "未检测到"}`,
    `XeLaTeX：${dependencies.xelatexExecutable || "未检测到"}`,
  ];
}

function buildBackendEnv(dependencies) {
  const env = {
    ...process.env,
    TEXPROJECT_WORKSPACE_ROOT: getWorkspaceRoot(),
    PYTHONIOENCODING: "utf-8",
  };
  if (dependencies.xelatexExecutable) {
    env.TEXPROJECT_XELATEX_EXECUTABLE = dependencies.xelatexExecutable;
  }
  return env;
}

function pipeProcessLogs(label, child) {
  child.stdout?.on("data", (chunk) => {
    process.stdout.write(`[${label}] ${chunk}`);
  });
  child.stderr?.on("data", (chunk) => {
    process.stderr.write(`[${label}] ${chunk}`);
  });
}

async function waitForUrl(url, timeoutMs = 30000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        return;
      }
    } catch {
      // retry until timeout
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`等待服务超时：${url}`);
}

async function ensureFrontendDevServer() {
  try {
    await waitForUrl(devServerUrl, 1500);
    return;
  } catch {
    frontendProcess = spawn(getNpmCommand(), ["run", "dev", "--", "--host", "127.0.0.1", "--port", "5173"], {
      cwd: projectRoot,
      env: process.env,
      stdio: "pipe",
      shell: false,
    });
    pipeProcessLogs("vite", frontendProcess);
    await waitForUrl(devServerUrl, 30000);
  }
}

async function ensureBackendServer(dependencies) {
  const apiHealthUrl = `http://127.0.0.1:${apiPort}/api/health`;
  try {
    await waitForUrl(apiHealthUrl, 1500);
    return;
  } catch {
    backendProcess = spawn(
      dependencies.pythonExecutable,
      ["-m", "uvicorn", "api.main:app", "--host", "127.0.0.1", "--port", String(apiPort)],
      {
        cwd: getBackendCwd(),
        env: buildBackendEnv(dependencies),
        stdio: "pipe",
        shell: false,
      },
    );
    pipeProcessLogs("api", backendProcess);
    backendProcess.once("exit", (code) => {
      if (!app.isQuiting && code !== 0) {
        void dialog.showErrorBox(
          "TexProject 后端启动失败",
          [
            "本地 Python 后端未能成功启动。",
            `当前解释器：${dependencies.pythonExecutable}`,
            "请确认该解释器已安装 TexProject 依赖，并可执行 `python -m uvicorn api.main:app`。",
          ].join("\n"),
        );
      }
    });
    await waitForUrl(apiHealthUrl, 30000);
  }
}

function terminateChild(child) {
  if (!child || child.killed || child.exitCode !== null) {
    return;
  }
  if (process.platform === "win32") {
    spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore", shell: false });
    return;
  }
  child.kill("SIGTERM");
}

async function createMainWindow(dependencies) {
  const apiBaseUrl = `http://127.0.0.1:${apiPort}`;
  const environmentStatusArg = encodeURIComponent(JSON.stringify(buildEnvironmentStatus(dependencies)));
  const window = new BrowserWindow({
    width: 1560,
    height: 980,
    minWidth: 1280,
    minHeight: 840,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      preload: path.join(__dirname, "preload.cjs"),
      additionalArguments: [
        `--texproject-api-base=${apiBaseUrl}`,
        `--texproject-workspace-base=${apiBaseUrl}`,
        `--texproject-environment-status=${environmentStatusArg}`,
      ],
    },
  });

  if (app.isPackaged) {
    await window.loadFile(getRendererEntry());
  } else {
    await window.loadURL(getRendererEntry());
  }
}

function registerDesktopIpc() {
  ipcMain.handle("texproject:get-runtime-status", () => buildEnvironmentStatus(desktopDependencies ?? resolveDesktopDependencies()));
  ipcMain.handle("texproject:refresh-runtime-status", async () => {
    const dependencies = resolveDesktopDependencies();
    desktopDependencies = dependencies;
    if (dependencies.backendReady) {
      try {
        await ensureBackendServer(dependencies);
      } catch (error) {
        dependencies.warnings.push(error instanceof Error ? error.message : "后端服务启动失败。");
      }
    }
    return buildEnvironmentStatus(desktopDependencies);
  });
  ipcMain.handle("texproject:open-external", async (_event, url) => {
    if (typeof url !== "string" || !url.trim()) {
      return false;
    }
    await shell.openExternal(url);
    return true;
  });
  ipcMain.handle("texproject:open-path", async (_event, targetPath) => {
    if (typeof targetPath !== "string" || !targetPath.trim()) {
      return false;
    }
    fs.mkdirSync(targetPath, { recursive: true });
    const result = await shell.openPath(targetPath);
    return !result;
  });
  ipcMain.handle("texproject:mark-guide-complete", () => {
    markEnvironmentGuideShown();
    return true;
  });
}

async function bootstrap() {
  app.isQuiting = false;
  await app.whenReady();
  registerDesktopIpc();
  const dependencies = resolveDesktopDependencies();
  desktopDependencies = dependencies;
  if (!app.isPackaged) {
    await ensureFrontendDevServer();
  }
  if (dependencies.backendReady) {
    await ensureBackendServer(dependencies);
  }
  await createMainWindow(dependencies);
  if (dependencies.warnings.length > 0) {
    void dialog.showMessageBox({
      type: "warning",
      title: "TexProject 运行环境提示",
      message: [...dependencies.warnings, "", ...formatEnvironmentSummaryLines(dependencies)].join("\n"),
    });
  }
}

app.on("before-quit", () => {
  app.isQuiting = true;
  terminateChild(frontendProcess);
  terminateChild(backendProcess);
});

app.on("window-all-closed", () => {
  app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    void createMainWindow(desktopDependencies ?? resolveDesktopDependencies());
  }
});

void bootstrap().catch((error) => {
  dialog.showErrorBox("TexProject 启动失败", error instanceof Error ? error.message : "桌面应用启动失败。");
  app.quit();
});
