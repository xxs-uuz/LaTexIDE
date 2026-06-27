export type WorkbenchThemeId =
  | "vscode-dark"
  | "browser-blue"
  | "visual-studio-light"
  | "midnight-ink"
  | "sakura-pink"
  | "rose-pink"
  | "forest-green"
  | "mint-white";

export type WorkbenchThemeOption = {
  id: WorkbenchThemeId;
  label: string;
  description: string;
};

export const workbenchThemeOptions: WorkbenchThemeOption[] = [
  {
    id: "vscode-dark",
    label: "VS Code 深色",
    description: "经典深灰与蓝色高亮，最接近当前 IDE 工作台风格。",
  },
  {
    id: "browser-blue",
    label: "浏览器经典蓝",
    description: "更明亮的蓝灰色系，接近传统浏览器与桌面软件配色。",
  },
  {
    id: "visual-studio-light",
    label: "Visual Studio 亮色",
    description: "浅灰与蓝色强调，适合白天环境和长时间查看。",
  },
  {
    id: "midnight-ink",
    label: "午夜墨蓝",
    description: "更柔和的深蓝底色，减少纯黑界面的单调感。",
  },
  {
    id: "sakura-pink",
    label: "樱花粉",
    description: "柔和的粉白与樱花色，适合更轻盈的桌面观感。",
  },
  {
    id: "rose-pink",
    label: "玫瑰粉",
    description: "偏暖的莓果粉色调，强调层次更明显。",
  },
  {
    id: "forest-green",
    label: "森林绿",
    description: "稳重的绿灰色系，适合长时间工作与低刺激界面。",
  },
  {
    id: "mint-white",
    label: "薄荷白绿",
    description: "白绿色的清爽界面，更接近传统浅色桌面软件。",
  },
];

export function getWorkbenchThemeOption(themeId: WorkbenchThemeId) {
  return workbenchThemeOptions.find((item) => item.id === themeId) ?? workbenchThemeOptions[0];
}
