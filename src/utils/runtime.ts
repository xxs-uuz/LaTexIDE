export type RuntimeEnvironmentDependencyStatus = {
  detected: boolean;
  path: string;
  requirement: string;
  envVar: string;
  required: boolean;
  lastError?: string;
  downloadUrl?: string;
};

export type RuntimeEnvironmentStatus = {
  detectionMode: string;
  backendReady: boolean;
  workspaceRoot: string;
  warnings: string[];
  guideCompleted: boolean;
  python: RuntimeEnvironmentDependencyStatus;
  xelatex: RuntimeEnvironmentDependencyStatus;
};

type DesktopBridge = {
  getRuntimeStatus?: () => Promise<RuntimeEnvironmentStatus | null>;
  refreshRuntimeStatus?: () => Promise<RuntimeEnvironmentStatus | null>;
  openExternal?: (url: string) => Promise<boolean>;
  openPath?: (targetPath: string) => Promise<boolean>;
  markGuideComplete?: () => Promise<boolean>;
};

type RuntimeConfig = {
  apiBaseUrl?: string;
  workspaceBaseUrl?: string;
  environmentStatus?: RuntimeEnvironmentStatus | null;
  desktop?: DesktopBridge;
};

declare global {
  interface Window {
    __TEXPROJECT_RUNTIME__?: RuntimeConfig;
  }
}

function normalizeBaseUrl(value: string | undefined) {
  return (value ?? "").trim().replace(/\/+$/, "");
}

function ensureLeadingSlash(value: string) {
  return value.startsWith("/") ? value : `/${value}`;
}

function getRuntimeConfig(): RuntimeConfig {
  if (typeof window === "undefined") {
    return {};
  }
  return window.__TEXPROJECT_RUNTIME__ ?? {};
}

export function getRuntimeEnvironmentStatus() {
  return getRuntimeConfig().environmentStatus ?? null;
}

export function isDesktopRuntime() {
  return Boolean(getRuntimeConfig().desktop);
}

export function isBackendReady() {
  const status = getRuntimeEnvironmentStatus();
  if (!status) {
    return true;
  }
  return status.backendReady;
}

export async function refreshRuntimeEnvironmentStatus() {
  const runtime = getRuntimeConfig();
  const nextStatus = await runtime.desktop?.refreshRuntimeStatus?.();
  if (nextStatus && typeof window !== "undefined") {
    window.__TEXPROJECT_RUNTIME__ = {
      ...runtime,
      environmentStatus: nextStatus,
    };
  }
  return nextStatus ?? runtime.environmentStatus ?? null;
}

export async function openDesktopExternal(url: string) {
  return getRuntimeConfig().desktop?.openExternal?.(url) ?? false;
}

export async function openDesktopPath(targetPath: string) {
  return getRuntimeConfig().desktop?.openPath?.(targetPath) ?? false;
}

export async function markDesktopGuideComplete() {
  return getRuntimeConfig().desktop?.markGuideComplete?.() ?? false;
}

export function buildApiUrl(path: string) {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedPath = ensureLeadingSlash(path);
  const baseUrl = normalizeBaseUrl(getRuntimeConfig().apiBaseUrl);
  return baseUrl ? `${baseUrl}${normalizedPath}` : normalizedPath;
}

export function buildWorkspaceUrl(path: string) {
  if (!path) {
    return "";
  }
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const config = getRuntimeConfig();
  const baseUrl = normalizeBaseUrl(config.workspaceBaseUrl || config.apiBaseUrl);
  const normalizedPath = path.startsWith("/workspace/")
    ? path
    : path.startsWith("workspace/")
      ? `/${path}`
      : `/workspace/${path.replace(/^\/+/, "")}`;
  return baseUrl ? `${baseUrl}${normalizedPath}` : normalizedPath;
}
