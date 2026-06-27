# TexProject

TexProject 是一个面向中文文档生产场景的本地优先桌面工作台，结合 Electron、React、FastAPI 与 XeLaTeX，提供项目管理、结构化编辑、数据处理、图表/函数图像、拓扑图可视化和 PDF 导出能力。

当前产品方向是更接近专业 IDE 的桌面应用，而不是传统网页式表单工具。

## 特性概览

- IDE 风格工作台：活动栏、侧边栏、主编辑区、底部输出面板、状态栏。
- 本地优先项目管理：本地工作区保存、原子写入、软删除回收区。
- 文档模块化编辑：研究报告与技术方案模板、多模块内容结构。
- 数据与图形能力：表格导入、统计图表、函数图像、拓扑图绘制与导出。
- 导出链路：由本机 Python 后端与 XeLaTeX 协同完成 PDF 生成。
- 环境向导：桌面版启动时自动检测 Python 与 XeLaTeX，并引导用户修复环境。
- 桌面发布：支持 NSIS 安装版与 `win-unpacked` 免安装版。

## 技术栈

- 桌面壳：Electron
- 前端：React 18 + TypeScript + Vite + React Router + Zustand
- 后端：FastAPI
- 导出引擎：XeLaTeX

## 运行模式

TexProject 当前采用“自动检测并对接本机环境”的策略，而不是在仓库中内置完整运行时：

- Python：要求 3.11 或更高版本，并安装 `requirements.txt` 中列出的依赖。
- XeLaTeX：可来自 TeX Live 或 MiKTeX，也可通过环境变量显式指定。
- 可选环境变量：
  - `TEXPROJECT_PYTHON_EXECUTABLE`
  - `TEXPROJECT_XELATEX_EXECUTABLE`
  - `TEXPROJECT_WORKSPACE_ROOT`

## 开发启动

1. 安装前端依赖

```bash
npm install
```

2. 安装 Python 依赖

```bash
pip install -r requirements.txt
```

3. 启动前端开发服务器

```bash
npm run dev
```

4. 启动桌面调试模式

```bash
npm run desktop:dev
```

## 常用脚本

- `npm run build`：构建前端产物
- `npm run check`：执行 TypeScript 检查
- `npm run test`：执行前端测试
- `npm run desktop:build`：生成桌面目录版
- `npm run desktop:pack`：生成安装包
- `npm run desktop:ProgramPackages`：输出带时间戳目录的正式分发产物

## 目录结构

```text
src/                 React 前端工作台
electron/            Electron 主进程与 preload
api/                 FastAPI 后端与导出逻辑
docs/                项目设计说明
scripts/             打包与仓库辅助脚本
build-resources/     打包品牌资源
ProgramPackages/     桌面发行产物输出目录
```

## GitHub 上传建议

建议只上传源码、文档、品牌资源和打包脚本，不上传以下内容：

- `node_modules/`
- `dist/`、`desktop-dist/`、`desktop-release/`、`ProgramPackages/`
- `workspace/` 中的本地项目数据
- `.tmp/`、`$tmp/`、`.pytest_cache/` 等临时文件
- `build-resources/runtime/` 这类体积较大的本地运行时缓存

如果需要生成一份适合上传 GitHub 的副本，可使用仓库中的导出脚本。

## 当前状态

当前仓库已完成：

- Electron 桌面壳与 FastAPI 本地 sidecar 联动
- VS Code 风格工作台重构
- 主题系统与设置页
- Python / XeLaTeX 环境检测与首次启动向导
- 安装版与免安装版打包流程

仍建议在正式公开前继续补充：

- 代码签名
- 发布页截图
- 自动化构建与发布流程
- 更细化的使用文档与演示材料
