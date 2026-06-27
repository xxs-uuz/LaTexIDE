import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const outputRootDir = path.join(projectRoot, "ProgramPackages");
const npmCli = process.env.npm_execpath || "";
const electronBuilderCli = path.join(projectRoot, "node_modules", "electron-builder", "cli.js");
const releaseReadmeTemplate = path.join(projectRoot, "build-resources", "branding", "ProgramPackages-README.txt");

function buildReleaseFolderName() {
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace("T", "-")
    .slice(0, 15);
  return `TexProject-${stamp}`;
}

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: projectRoot,
    stdio: "inherit",
    shell: false,
  });
  if (result.status !== 0) {
    throw new Error(`命令执行失败：${command} ${args.join(" ")}`);
  }
}

function safeRemove(targetPath) {
  if (!fs.existsSync(targetPath)) {
    return;
  }
  fs.rmSync(targetPath, { recursive: true, force: true });
}

function writeReleaseReadme(outputDir) {
  if (!fs.existsSync(releaseReadmeTemplate)) {
    return;
  }
  const template = fs.readFileSync(releaseReadmeTemplate, "utf-8");
  fs.writeFileSync(path.join(outputDir, "README.txt"), template, "utf-8");
}

function main() {
  fs.mkdirSync(outputRootDir, { recursive: true });
  const outputDir = path.join(outputRootDir, buildReleaseFolderName());
  fs.mkdirSync(outputDir, { recursive: true });

  if (!npmCli) {
    throw new Error("当前环境未提供 npm CLI 路径，无法继续打包。");
  }

  run(process.execPath, [npmCli, "run", "build"]);
  run(process.execPath, [electronBuilderCli, `--config.directories.output=${outputDir}`]);
  run(process.execPath, [electronBuilderCli, "--dir", `--config.directories.output=${outputDir}`]);
  writeReleaseReadme(outputDir);

  for (const entry of fs.readdirSync(outputDir, { withFileTypes: true })) {
    if (!entry.isFile()) {
      continue;
    }
    const entryPath = path.join(outputDir, entry.name);
    if (
      entry.name === "builder-debug.yml" ||
      entry.name === "builder-effective-config.yaml" ||
      entry.name.endsWith(".blockmap")
    ) {
      safeRemove(entryPath);
    }
  }
}

main();
