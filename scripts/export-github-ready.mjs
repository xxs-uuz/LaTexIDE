import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const destinationRoot = path.resolve(projectRoot, "..", "TexProjectGithub");

const includeEntries = [
  ".gitignore",
  ".gitattributes",
  "LICENSE",
  "README.md",
  "CHANGELOG.md",
  "package.json",
  "package-lock.json",
  "requirements.txt",
  "index.html",
  "eslint.config.js",
  "postcss.config.js",
  "tailwind.config.js",
  "tsconfig.json",
  "vite.config.ts",
  "TexProject.slnx",
  ".github",
  "src",
  "api",
  "electron",
  "public",
  "docs",
  "scripts",
  "build-resources/branding",
];

const excludeNames = new Set([
  ".git",
  ".idea",
  ".trae",
  ".vs",
  ".pytest_cache",
  "__pycache__",
  "node_modules",
  "dist",
  "desktop-debug",
  "desktop-dist",
  "desktop-packaged",
  "desktop-release",
  "ProgramPackages",
  "workspace",
  ".tmp",
  ".tmp-zeroenv-tex",
  "$tmp",
  "runtime",
]);

const excludeExtensions = new Set([
  ".pyc",
  ".pyo",
  ".blockmap",
  ".log",
]);

const excludeBasenames = new Set([
  "builder-debug.yml",
  "builder-effective-config.yaml",
  "紅楼舊事制作组.pptx",
]);

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function clearDir(dirPath) {
  fs.rmSync(dirPath, { recursive: true, force: true });
  ensureDir(dirPath);
}

function shouldSkip(entryPath) {
  const name = path.basename(entryPath);
  if (excludeNames.has(name) || excludeBasenames.has(name)) {
    return true;
  }
  const ext = path.extname(name).toLowerCase();
  return excludeExtensions.has(ext);
}

function copyRecursive(sourcePath, targetPath) {
  if (!fs.existsSync(sourcePath) || shouldSkip(sourcePath)) {
    return;
  }

  const stats = fs.statSync(sourcePath);
  if (stats.isDirectory()) {
    ensureDir(targetPath);
    for (const entry of fs.readdirSync(sourcePath)) {
      copyRecursive(path.join(sourcePath, entry), path.join(targetPath, entry));
    }
    return;
  }

  ensureDir(path.dirname(targetPath));
  fs.copyFileSync(sourcePath, targetPath);
}

function writeExportReadme() {
  const readmePath = path.join(destinationRoot, "GITHUB-EXPORT.txt");
  const content = [
    "TexProject GitHub 导出说明",
    "=========================",
    "",
    "这个目录包含当前适合上传到 GitHub 的源码与说明文件。",
    "已排除构建产物、本地工作区数据、临时文件、安装包二进制文件，以及体积较大的本地运行时目录。",
    "",
    `来源目录：${projectRoot}`,
    `生成时间：${new Date().toISOString()}`,
    "",
    "正式公开前仍建议再次确认：",
    "- 已选择并补充开源许可证",
    "- 已准备截图、更新日志和发布说明",
    "- 已确认最终仓库名称、简介和标签",
  ].join("\n");
  fs.writeFileSync(readmePath, content, "utf-8");
}

function main() {
  clearDir(destinationRoot);

  for (const entry of includeEntries) {
    const sourcePath = path.join(projectRoot, entry);
    const targetPath = path.join(destinationRoot, entry);
    copyRecursive(sourcePath, targetPath);
  }

  writeExportReadme();
  console.log(`GitHub-ready copy generated: ${destinationRoot}`);
}

main();
