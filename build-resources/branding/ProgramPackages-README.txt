TexProject 桌面版分发说明
========================

1. 安装版
   文件：TexProject-<version>-x64.exe
   用法：运行安装程序，选择安装目录，然后按照安装向导完成安装。
   结果：可按安装选项创建开始菜单和桌面快捷方式。

2. 免安装版
   文件：win-unpacked\TexProject.exe
   用法：直接运行，无需安装。
   结果：适合本地快速验证、临时运行或便携式使用。

3. 首次启动自检
   - 启动时会自动检测本机 Python 和 XeLaTeX。
   - 若未检测到 Python，会优先进入环境安装向导。
   - 若未检测到 XeLaTeX，仍可编辑项目，但 PDF 导出不可用。

4. 依赖要求
   - Python：建议 3.11 或更高版本，并已按 `requirements.txt` 安装 TexProject 后端依赖。
   - XeLaTeX：可来自 TeX Live 或 MiKTeX，也可通过 `TEXPROJECT_XELATEX_EXECUTABLE` 指向具体路径。

5. 运行数据位置
   - 工作区：位于 Electron `userData` 目录下的 `workspace/projects`。
   - 引导状态：完成环境向导后会保存在本机用户数据目录中。

6. 推荐使用方式
   - 面向正式用户分发：优先使用安装版。
   - 面向内部测试或便携运行：使用免安装版。
